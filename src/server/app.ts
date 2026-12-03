import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { fromHook } from '../adapters/hooks.ts';
import { unwrapCloudEvent } from '../protocol/cloudevents.ts';
import type { AgentEvent } from '../protocol/event.ts';
import { parseEvent, PROTOCOL_VERSION } from '../protocol/event.ts';
import { OPENAPI_DOCUMENT } from '../protocol/openapi.ts';
import { isHookTool } from '../protocol/tools.ts';
import type { Change, WorldOptions } from '../protocol/world.ts';
import { WorldStore } from '../protocol/world.ts';
import { isSameSecret, PROOF_SCHEME, REPORT_VALID_MS, signReport } from '../shared/proof.ts';
import { Answers, requirePage } from './answers.ts';
import type { BodyKind } from './http/body.ts';
import { bodyKind, parseJson, readText } from './http/body.ts';
import { EventStream } from './http/event-stream.ts';
import {
  hasValidToken,
  isAllowedHost,
  isAllowedOrigin,
  isForwarded,
  isLoopbackPeer,
  LOOPBACK_HOSTS,
} from './http/guard.ts';
import {
  badRequest,
  forbidden,
  HttpProblem,
  notFound,
  sendJson,
  sendProblem,
  tooLarge,
  tooManyListeners,
  tooManyRequests,
  unauthorized,
} from './http/problem.ts';
import { RateLimiter } from './http/rate-limit.ts';
import { serveFile } from './http/static-files.ts';
import type { Pairing } from './pairing.ts';
import type { Call, GuardName, HandlerName, Step } from './routes.ts';
import { findRoute } from './routes.ts';
import { VERSION } from './version.ts';

export interface AppOptions {
  /** Ordner mit der gebauten Seite; fehlt er, gibt es nur die Schnittstelle. */
  readonly webRoot?: string;
  /** Ist ein Kennwort gesetzt, müssen meldende Anfragen es mitschicken. */
  readonly token?: string;
  readonly allowedHosts?: readonly string[];
  readonly world?: Partial<WorldOptions>;
  readonly now?: () => number;
  /** Sagt, ob eine Absenderadresse zum eigenen Netz gehört; fehlt die Angabe, ist jeder willkommen. */
  readonly isLocalPeer?: (address: string) => boolean;
  /** Sagt, ob eine Absenderadresse der Rechner selbst ist; üblicherweise die Schleifenadresse. */
  readonly isSameMachine?: (address: string) => boolean;
  /** Für die Ausgabe des Servers. */
  readonly log?: (line: string) => void;
  /** Wie viele Anzeigen ein Gerät gleichzeitig offen haben darf. */
  readonly viewersPerAddress?: number;
  /** Der Rückkanal für Freigaben; ohne diese Angabe gibt es ihn nicht. */
  readonly answers?: {
    /** Mit diesem Kennwort unterschreiben Meldeprogramm und Server Frage und Antwort. */
    readonly token: string;
    readonly log: (line: string) => void;
    readonly pairing?: Pairing;
  };
}

const MAX_EVENTS_PER_REQUEST = 100;
/** Mehr unterschriebene Meldungen kommen in fünf Minuten nicht zusammen; darüber wird abgewiesen statt vergessen. */
const MAX_REMEMBERED_PROOFS = 20_000;

function unwrapAll(body: unknown, kind: BodyKind): unknown[] {
  const items: unknown[] = Array.isArray(body) ? body : [body];
  if (items.length > MAX_EVENTS_PER_REQUEST) {
    throw tooLarge(`Höchstens ${MAX_EVENTS_PER_REQUEST} Ereignisse je Anfrage.`);
  }
  if (kind === 'json') {
    return items;
  }
  return items.map((item, index) => {
    const unwrapped = unwrapCloudEvent(item);
    if (!unwrapped.ok) {
      throw badRequest(`Ereignis ${index + 1}: ${unwrapped.error}`);
    }
    return unwrapped.event;
  });
}

function fail(response: ServerResponse, error: unknown): void {
  if (response.headersSent) {
    response.end();
    return;
  }
  if (error instanceof HttpProblem) {
    sendProblem(response, error);
    return;
  }
  console.error(error);
  sendProblem(response, new HttpProblem(500, 'Interner Fehler', 'Etwas ist schiefgegangen.'));
}

/** Der Inhalt, den ein Wächter schon gelesen hat — sonst wird er jetzt gelesen. */
async function textOf(call: Call): Promise<string> {
  call.body ??= await readText(call.request);
  return call.body;
}

function unavailable(): never {
  throw notFound();
}

/** Ohne Rückkanal gibt es dessen Wege nicht; `findRoute` lässt sie dann gar nicht erst zu. */
const WITHOUT_ANSWERS = {
  guards: { askProof: unavailable, device: unavailable, pairingLimit: unavailable },
  handlers: {
    ask: unavailable,
    listAsks: unavailable,
    beginPairing: unavailable,
    redeem: unavailable,
    answer: unavailable,
    revoke: unavailable,
  },
} as const satisfies Pick<Answers, 'guards' | 'handlers'>;

/** Der Server ohne Netz: nimmt Anfragen entgegen, hält den Zustand, speist den Datenstrom. */
export class App {
  readonly #options: AppOptions;
  readonly #allowedHosts: readonly string[];
  readonly #now: () => number;
  readonly #world: WorldStore;
  readonly #stream: EventStream;
  readonly #limiter = new RateLimiter();
  readonly #answers: Answers | undefined;
  readonly #usedProofs = new Map<string, number>();
  readonly #guards: Readonly<Record<GuardName, Step>>;
  readonly #handlers: Readonly<Record<HandlerName, Step>>;
  #lastRejectedNote = -Infinity;

  constructor(options: AppOptions = {}) {
    this.#options = options;
    this.#allowedHosts = options.allowedHosts ?? LOOPBACK_HOSTS;
    this.#now = options.now ?? Date.now;
    this.#world = new WorldStore(options.world);
    this.#stream = new EventStream(options.viewersPerAddress);
    this.#answers =
      options.answers === undefined
        ? undefined
        : new Answers(
            {
              now: this.#now,
              token: options.answers.token,
              announce: (notices) => {
                this.#stream.send('asks', { asks: notices });
              },
              log: options.answers.log,
            },
            options.answers.pairing,
          );
    const answers = this.#answers ?? WITHOUT_ANSWERS;
    this.#guards = { ...this.#ownGuards(), ...answers.guards };
    this.#handlers = { ...this.#ownHandlers(), ...answers.handlers };
  }

  #ownGuards(): Readonly<Record<Exclude<GuardName, keyof Answers['guards']>, Step>> {
    return {
      rateLimit: ({ request }) => {
        if (!this.#limiter.allow(request.socket.remoteAddress ?? 'unbekannt', this.#now())) {
          throw tooManyRequests();
        }
      },
      mediaType: ({ request }) => {
        bodyKind(request.headers['content-type']);
      },
      browserMediaType: ({ request }) => {
        if (request.headers.origin !== undefined) {
          // Ein Browser muss JSON anmelden; das erzwingt eine Vorabfrage, die hier niemand beantwortet.
          bodyKind(request.headers['content-type']);
        }
      },
      knownTool: ({ params }) => {
        if (!isHookTool(params['tool'] ?? '')) {
          throw notFound();
        }
      },
      tokenOrProof: (call) => this.#checkReport(call),
      page: requirePage,
    };
  }

  #ownHandlers(): Readonly<Record<Exclude<HandlerName, keyof Answers['handlers']>, Step>> {
    return {
      postEvents: (call) => this.#postEvents(call),
      postHook: (call) => this.#postHook(call),
      getState: ({ response }) => {
        sendJson(response, 200, { v: PROTOCOL_VERSION, ...this.#snapshot() });
      },
      openStream: ({ response }) => {
        const isOpen = this.#stream.open(
          response,
          this.#snapshot(),
          // Die Antwort endet erst mit der Verbindung; die Anfrage gilt schon vorher als abgeschlossen.
          (onClose) => response.on('close', onClose),
        );
        if (!isOpen) {
          throw tooManyListeners();
        }
      },
      getOpenApi: ({ response }) => {
        sendJson(response, 200, OPENAPI_DOCUMENT);
      },
      getHealth: ({ response }) => {
        sendJson(response, 200, {
          ok: true,
          version: VERSION,
          auth: ['bearer', 'proof'],
          answers: this.#answers !== undefined,
        });
      },
      getAccess: ({ request, response }) => {
        sendJson(response, 200, {
          enabled: this.#answers !== undefined,
          paired: this.#answers?.isPaired(request) ?? false,
        });
      },
    };
  }

  /** Was Zuschauer zu Beginn bekommen; `now` ist die Uhr des Servers, damit die Seite „seit wann“ richtig rechnet. */
  #snapshot(): Record<string, unknown> {
    return {
      now: this.#now(),
      agents: this.#world.snapshot(),
      asks: this.#answers?.notices() ?? [],
    };
  }

  #publish(changes: readonly Change[]): void {
    for (const change of changes) {
      this.#stream.send(change.kind, change.kind === 'upsert' ? change.agent : { id: change.id });
    }
  }

  #guardCaller(request: IncomingMessage): void {
    const isLocal = this.#options.isLocalPeer;
    const isWelcome =
      isLocal === undefined ||
      (!isForwarded(request.headers) && isLocal(request.socket.remoteAddress ?? ''));
    if (!isWelcome) {
      throw forbidden('Coastlings ist nur aus dem eigenen Netz erreichbar.');
    }
    if (!isAllowedHost(request.headers.host, this.#allowedHosts)) {
      throw forbidden('Unter diesem Namen ist Coastlings nicht erreichbar.');
    }
    if (!isAllowedOrigin(request.headers.origin, this.#allowedHosts)) {
      throw forbidden('Anfragen von fremden Seiten werden nicht angenommen.');
    }
  }

  /**
   * Liest den Inhalt einer meldenden Anfrage und prüft, ob sie berechtigt ist. Zwei Wege: das
   * Kennwort selbst (für Programme auf demselben Rechner) oder eine Unterschrift damit — das
   * Meldeprogramm unterschreibt, damit das Kennwort nie über die Leitung geht. Ist der Rückkanal
   * eingeschaltet, zählt das Kennwort selbst nur vom eigenen Rechner aus. Die Drossel steht in der
   * Liste der Wege davor: sonst ließe sich das Kennwort unbegrenzt durchprobieren.
   */
  async #checkReport(call: Call): Promise<void> {
    const body = await textOf(call);
    const token = this.#options.token;
    if (token !== undefined && !this.#isAuthorized(call.request, call.url, body, token)) {
      throw unauthorized();
    }
  }

  #isAuthorized(request: IncomingMessage, url: URL, body: string, token: string): boolean {
    const header = request.headers.authorization ?? '';
    if (header.startsWith(`${PROOF_SCHEME} `)) {
      return this.#isSigned(header.slice(PROOF_SCHEME.length + 1), url, body, token);
    }
    const isBearerAllowed =
      this.#answers === undefined ||
      (!isForwarded(request.headers) &&
        (this.#options.isSameMachine ?? isLoopbackPeer)(request.socket.remoteAddress ?? ''));
    return isBearerAllowed && hasValidToken(header, token);
  }

  /** Eine Unterschrift gilt einmal und nur, solange sie frisch ist. */
  #isSigned(proof: string, url: URL, body: string, token: string): boolean {
    const now = this.#now();
    const age = Math.abs(now - Number(url.searchParams.get('t')));
    const isRight = isSameSecret(proof, signReport(token, `${url.pathname}${url.search}`, body));
    if (!isRight || age > REPORT_VALID_MS) {
      this.#noteRejected(
        isRight ? `Uhr weicht um ${Math.round(age / 1000)} s ab` : 'Unterschrift falsch',
      );
      return false;
    }
    for (const [seen, at] of this.#usedProofs) {
      if (now - at <= REPORT_VALID_MS) {
        break;
      }
      this.#usedProofs.delete(seen);
    }
    if (this.#usedProofs.has(proof) || this.#usedProofs.size >= MAX_REMEMBERED_PROOFS) {
      return false;
    }
    this.#usedProofs.set(proof, now);
    return true;
  }

  /** Abgewiesene Meldungen fielen sonst niemandem auf; höchstens einmal je Minute steht der Grund da. */
  #noteRejected(reason: string): void {
    const now = this.#now();
    if (!(now - this.#lastRejectedNote >= 60_000)) {
      return;
    }

    this.#lastRejectedNote = now;
    this.#options.log?.(`Meldung abgewiesen: ${reason}.`);
  }

  async #postEvents(call: Call): Promise<void> {
    const kind = bodyKind(call.request.headers['content-type']);
    const events = unwrapAll(parseJson(await textOf(call)), kind).map((item, index) => {
      const result = parseEvent(item, { now: this.#now(), newId: randomUUID });
      if (!result.ok) {
        throw badRequest(`Ereignis ${index + 1}: ${result.error}`);
      }
      return result.event;
    });
    for (const event of events) {
      this.ingest(event);
    }
    sendJson(call.response, 202, { accepted: events.length });
  }

  async #postHook(call: Call): Promise<void> {
    const { url, params } = call;
    const tool = params['tool'] ?? '';
    if (!isHookTool(tool)) {
      throw notFound();
    }
    const eventName = url.searchParams.get('event');
    const sessionId = url.searchParams.get('session');
    const event = fromHook(tool, parseJson(await textOf(call)), {
      now: this.#now(),
      newId: randomUUID,
      ...(eventName !== null && { eventName }),
      ...(sessionId !== null && { sessionId }),
    });
    if (event !== undefined) {
      this.ingest(event);
    }
    // Immer ein leeres Erfolgsobjekt: der Hook soll den Agenten nie aufhalten oder beeinflussen.
    sendJson(call.response, 200, {});
  }

  /** Erst die Herkunft, dann der Weg aus der Liste mit seinen Wächtern; alles andere ist die Seite. */
  async #route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    this.#guardCaller(request);
    if (!URL.canParse(request.url ?? '/', 'http://localhost')) {
      throw badRequest('Die Adresse der Anfrage ist nicht lesbar.');
    }
    const url = new URL(request.url ?? '/', 'http://localhost');
    const found = findRoute(request.method, url.pathname, this.#answers !== undefined);
    if (found === undefined) {
      if (request.method !== 'GET' || url.pathname.startsWith('/v1/')) {
        throw notFound();
      }
      await serveFile(this.#options.webRoot, url.pathname, response);
      return;
    }
    const call: Call = {
      request,
      response,
      url,
      params: found.params,
      body: undefined,
      device: undefined,
    };
    for (const name of found.route.guards) {
      await this.#guards[name](call);
    }
    await this.#handlers[found.route.handler](call);
  }

  handle(request: IncomingMessage, response: ServerResponse): void {
    void (async (): Promise<void> => {
      try {
        await this.#route(request, response);
      } catch (error) {
        fail(response, error);
      }
    })();
  }

  /** Nimmt ein bereits geprüftes Ereignis an (z. B. aus dem Vorführbetrieb). */
  ingest(event: AgentEvent): void {
    this.#publish(this.#world.apply(event, this.#now()));
  }

  /** Lässt die Zeit wirken; regelmäßig aufrufen. */
  tick(): void {
    this.#publish(this.#world.tick(this.#now()));
  }

  close(): void {
    this.#answers?.close();
    this.#stream.close();
  }
}

export function createApp(options: AppOptions = {}): App {
  return new App(options);
}
