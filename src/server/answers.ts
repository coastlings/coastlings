import { createHash, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import type { Ask, AskNotice, Verdict } from '../protocol/asks.ts';
import { AskStore, isVerdict, parseAsk } from '../protocol/asks.ts';
import { cleanText, isRecord } from '../protocol/event.ts';
import { isSameSecret, PROOF_SCHEME, signAsk, signVerdict } from '../shared/proof.ts';
import { bodyKind, parseJson, readText } from './http/body.ts';
import {
  badRequest,
  forbidden,
  notFound,
  sendJson,
  tooManyRequests,
  unauthorized,
} from './http/problem.ts';
import { RateLimiter } from './http/rate-limit.ts';
import type { Device } from './pairing.ts';
import { Pairing } from './pairing.ts';
import type { Call, GuardName, HandlerName, Step } from './routes.ts';

/**
 * Der Rückkanal, Stufe 1: ein Agent fragt, ob er etwas tun darf, und ein
 * gekoppeltes Gerät antwortet. Ausgeschaltet, bis der Server ausdrücklich
 * damit gestartet wird. Der Inhalt einer Frage geht nur an gekoppelte Geräte;
 * alle anderen erfahren nur, dass eine Frage offen ist.
 */
const COOKIE = 'coastlings_device';
const COOKIE_SECONDS = 7 * 24 * 60 * 60;

export interface AnswersHost {
  readonly now: () => number;
  /** Das gemeinsame Kennwort: Fragen und Antworten werden damit unterschrieben. */
  readonly token: string;
  /** Sagt allen Zuschauern, welche Fragen offen sind — ohne deren Inhalt. */
  readonly announce: (notices: readonly AskNotice[]) => void;
  /** Für die Ausgabe des Servers: Kopplungscode und Protokoll. */
  readonly log: (line: string) => void;
}

function cookiesOf(request: IncomingMessage): string[] {
  const parts = (request.headers.cookie ?? '').split(';');
  return parts
    .map((part) => part.trim().split('='))
    .filter(([name]) => name === COOKIE)
    .map(([, ...value]) => value.join('='));
}

/**
 * Hält fremde Webseiten draußen: eine Herkunft muss dabei sein (die der
 * Server schon geprüft hat), und angemeldetes JSON zwingt den Browser zu
 * einer Vorabfrage, die hier niemand beantwortet. Andere Programme hält das
 * nicht auf — die brauchen den Geräteschlüssel.
 */
export function requirePage({ request }: Call): void {
  if (request.headers.origin === undefined) {
    throw forbidden('Das geht nur aus dem Browser heraus.');
  }
  bodyKind(request.headers['content-type']);
}

function addressOf(request: IncomingMessage): string {
  return request.socket.remoteAddress ?? 'unbekannt';
}

/** Eine Zeile fürs Protokoll; die Angaben stehen als JSON da, damit nichts sie fälschen kann. */
function entry(what: string, details: Record<string, unknown>): string {
  return `${what} ${JSON.stringify(details)}`;
}

function fingerprint(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 12);
}

/** Der Inhalt, den ein Wächter schon gelesen hat — sonst wird er jetzt gelesen. */
async function textOf(call: Call): Promise<string> {
  call.body ??= await readText(call.request);
  return call.body;
}

/** Das Gerät, das der Wächter `device` erkannt hat; ohne ihn gibt es keines. */
function deviceOf(call: Call): Device {
  if (call.device === undefined) {
    throw forbidden('Dieses Gerät ist nicht gekoppelt.');
  }
  return call.device;
}

type AnswerGuard = Extract<GuardName, 'askProof' | 'device' | 'pairingLimit'>;
type AnswerHandler = Extract<
  HandlerName,
  'ask' | 'listAsks' | 'beginPairing' | 'redeem' | 'answer' | 'revoke'
>;

export class Answers {
  readonly #host: AnswersHost;
  readonly #pairing: Pairing;
  readonly #asks = new AskStore();
  readonly #waiting = new Map<string, (verdict: Verdict | undefined) => void>();
  /** Ein Eimer für alle: wer koppeln will, teilt ihn sich mit jedem anderen Absender. */
  readonly #pairingLimit = new RateLimiter({ burst: 12, perSecond: 0.1, maxSenders: 1 });

  readonly guards: Readonly<Record<AnswerGuard, Step>> = {
    askProof: (call) => this.#checkAsk(call),
    device: (call) => {
      call.device = this.#device(call.request);
    },
    pairingLimit: () => {
      if (!this.#pairingLimit.allow('alle', this.#host.now())) {
        throw tooManyRequests();
      }
    },
  };

  readonly handlers: Readonly<Record<AnswerHandler, Step>> = {
    ask: (call) => this.#ask(call),
    listAsks: (call) => {
      this.#list(call);
    },
    beginPairing: (call) => {
      this.#beginPairing(call);
    },
    redeem: (call) => this.#redeem(call),
    answer: (call) => this.#answer(call),
    revoke: (call) => {
      this.#revoke(call);
    },
  };

  constructor(host: AnswersHost, pairing = new Pairing({ now: host.now })) {
    this.#host = host;
    this.#pairing = pairing;
  }

  #deviceOf(request: IncomingMessage): Device | undefined {
    for (const value of cookiesOf(request)) {
      const device = this.#pairing.deviceOf(value);
      if (device !== undefined) {
        return device;
      }
    }
    return undefined;
  }

  #device(request: IncomingMessage): Device {
    const device = this.#deviceOf(request);
    if (device === undefined) {
      throw forbidden('Dieses Gerät ist nicht gekoppelt.');
    }
    return device;
  }

  #settle(id: string, verdict: Verdict | undefined): Ask | undefined {
    const ask = this.#asks.take(id);
    const waiting = this.#waiting.get(id);
    this.#waiting.delete(id);
    if (ask !== undefined) {
      this.#host.announce(this.#asks.notices());
    }
    waiting?.(verdict);
    return ask;
  }

  /** Nur wer das Kennwort hat, kann eine Frage unterschreiben — das Kennwort selbst kommt nie mit. */
  async #checkAsk(call: Call): Promise<void> {
    const [scheme, proof] = (call.request.headers.authorization ?? '').split(' ', 2);
    const body = await textOf(call);
    const isSigned =
      scheme === PROOF_SCHEME &&
      proof !== undefined &&
      isSameSecret(proof, signAsk(this.#host.token, body));
    if (!isSigned) {
      throw unauthorized();
    }
  }

  /** Der Hook stellt die Frage und wartet hier auf die Antwort. */
  async #ask(call: Call): Promise<void> {
    const { response } = call;
    const parsed = parseAsk(parseJson(await textOf(call)));
    if (!parsed.ok) {
      throw badRequest(parsed.error);
    }
    const ask = this.#asks.open(parsed.request, randomUUID(), this.#host.now());
    if (ask === undefined) {
      throw tooManyRequests();
    }
    this.#host.announce(this.#asks.notices());
    const verdict = await new Promise<Verdict | undefined>((resolve) => {
      this.#waiting.set(ask.id, resolve);
      const timer = setTimeout(() => {
        this.#settle(ask.id, undefined);
      }, ask.expiresAt - ask.askedAt);
      timer.unref();
      // Gibt der Agent auf oder antwortet der Mensch im Terminal, ist die Frage erledigt.
      response.on('close', () => {
        clearTimeout(timer);
        this.#settle(ask.id, undefined);
      });
    });
    if (response.destroyed) {
      return;
    }
    if (verdict === undefined) {
      response.writeHead(204, { 'Cache-Control': 'no-store' });
      response.end();
      return;
    }
    const proof = signVerdict(this.#host.token, ask.nonce, ask.id, verdict);
    sendJson(response, 200, { id: ask.id, verdict, proof });
  }

  #list({ response }: Call): void {
    const asks = this.#asks.list().map(({ id, agentId, tool, text, askedAt, expiresAt }) => ({
      id,
      agentId,
      tool,
      text,
      askedAt,
      expiresAt,
    }));
    sendJson(response, 200, { asks });
  }

  #beginPairing({ request, response }: Call): void {
    const code = this.#pairing.begin();
    if (code === undefined) {
      throw tooManyRequests();
    }
    this.#host.log(entry('Kopplungscode', { code, gilt: 'zwei Minuten', von: addressOf(request) }));
    sendJson(response, 202, {});
  }

  async #redeem(call: Call): Promise<void> {
    const { request, response } = call;
    const body = parseJson(await textOf(call));
    const code = isRecord(body) ? cleanText(body['code'], 12) : undefined;
    const label = (isRecord(body) ? cleanText(body['label'], 60) : undefined) ?? 'Gerät';
    const redeemed = this.#pairing.redeem(code ?? '', label);
    if (!redeemed.ok) {
      this.#host.log(
        entry('Kopplung abgelehnt', { von: addressOf(request), gesperrt: redeemed.isLocked }),
      );
      throw forbidden('Der Code stimmt nicht oder ist abgelaufen.');
    }
    this.#host.log(
      entry('Gerät gekoppelt', {
        geraet: redeemed.device.id,
        name: redeemed.device.label,
        von: addressOf(request),
      }),
    );
    const isBehindTls = request.headers['x-forwarded-proto'] === 'https';
    response.setHeader(
      'Set-Cookie',
      `${COOKIE}=${redeemed.token}; HttpOnly; SameSite=Strict; Path=/v1/asks; Max-Age=${COOKIE_SECONDS}${isBehindTls ? '; Secure' : ''}`,
    );
    sendJson(response, 200, { paired: true });
  }

  async #answer(call: Call): Promise<void> {
    const { request, response } = call;
    const device = deviceOf(call);
    const body = parseJson(await textOf(call));
    const verdict = isRecord(body) ? body['verdict'] : undefined;
    if (!isVerdict(verdict)) {
      throw badRequest('verdict muss allow oder deny sein.');
    }
    const ask = this.#settle(call.params['id'] ?? '', verdict);
    if (ask === undefined) {
      throw notFound();
    }
    this.#host.log(
      entry('Antwort', {
        antwort: verdict,
        geraet: device.id,
        name: device.label,
        frage: ask.id,
        agent: ask.agentId,
        werkzeug: ask.tool,
        text: fingerprint(ask.text),
        von: addressOf(request),
      }),
    );
    sendJson(response, 200, { answered: true });
  }

  #revoke(call: Call): void {
    const device = deviceOf(call);
    const count = this.#pairing.revokeAll();
    this.#host.log(entry('Alle Geräte entkoppelt', { geraet: device.id, anzahl: count }));
    sendJson(call.response, 200, { revoked: count });
  }

  /** Ob die Anfrage von einem gekoppelten Gerät kommt; für `GET /v1/asks/access`. */
  isPaired(request: IncomingMessage): boolean {
    return this.#deviceOf(request) !== undefined;
  }

  notices(): AskNotice[] {
    return this.#asks.notices();
  }

  close(): void {
    for (const id of this.#waiting.keys()) {
      this.#settle(id, undefined);
    }
  }
}
