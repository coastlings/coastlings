import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { ASK_LIMITS, AskStore, askTextProblem, parseAsk } from '../src/protocol/asks.ts';
import { createApp } from '../src/server/app.ts';
import { resolveConfig } from '../src/server/config.ts';
import { Pairing } from '../src/server/pairing.ts';
import { PROOF_SCHEME, signAsk, signVerdict } from '../src/shared/proof.ts';

const TOKEN = 'sesam-öffne-dich-1';
const CODE = '12345678';
const NONCE = 'a1b2c3d4e5f60718';
const running: (() => Promise<void>)[] = [];

interface Site {
  readonly base: string;
  readonly log: string[];
  readonly clock: { now: number };
}

async function start(isEnabled = true): Promise<Site> {
  const log: string[] = [];
  const clock = { now: Date.now() };
  const now = (): number => clock.now;
  const app = createApp({
    now,
    ...(isEnabled && {
      answers: {
        token: TOKEN,
        log: (line: string): void => {
          log.push(line);
        },
        pairing: new Pairing({ now, newCode: () => CODE }),
      },
    }),
  });
  const server = createServer((request, response) => {
    app.handle(request, response);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  running.push(
    () =>
      new Promise<void>((resolve) => {
        app.close();
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  );
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, log, clock };
}

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
});

function send(
  site: Site,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`${site.base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function statusOf(response: Promise<Response>): Promise<number> {
  const answered = await response;
  return answered.status;
}

function sendStatus(
  site: Site,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<number> {
  return statusOf(send(site, path, body, headers));
}

/** Wartet eine Anfrage ab, die der Test selbst abbricht. */
async function settled(response: Promise<Response>): Promise<void> {
  try {
    await response;
  } catch {
    // Der Abbruch ist gewollt.
  }
}

function fromPage(site: Site, cookie?: string): Record<string, string> {
  return { Origin: site.base, ...(cookie !== undefined && { Cookie: cookie }) };
}

/** Koppelt ein Gerät und liefert dessen Cookie. */
async function pair(site: Site): Promise<string> {
  await send(site, '/v1/asks/pairing', {}, fromPage(site));
  const response = await send(
    site,
    '/v1/asks/pairing/redeem',
    { code: CODE, label: 'Jans Handy' },
    fromPage(site),
  );
  expect(response.status).toBe(200);
  return (response.headers.get('set-cookie') ?? '').split(';', 1)[0] ?? '';
}

interface AskOptions {
  readonly text?: string;
  readonly waitSeconds?: number;
  readonly signal?: AbortSignal;
  readonly token?: string;
  readonly nonce?: string;
  readonly askedAt?: number;
}

/** Stellt eine Frage so, wie das Meldeprogramm es tut: unterschrieben, ohne das Kennwort mitzuschicken. */
const asked = { count: 0 };

function freshNonce(): string {
  asked.count += 1;
  return `${NONCE}${String(asked.count).padStart(4, '0')}`;
}

function ask(site: Site, options: AskOptions = {}): Promise<Response> {
  const body = JSON.stringify({
    agentId: 's1',
    tool: 'Bash',
    text: options.text ?? 'rm -rf node_modules',
    waitSeconds: options.waitSeconds ?? 20,
    nonce: options.nonce ?? freshNonce(),
    askedAt: options.askedAt ?? site.clock.now,
  });
  return fetch(`${site.base}/v1/asks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `${PROOF_SCHEME} ${signAsk(options.token ?? TOKEN, body)}`,
    },
    body,
    ...(options.signal !== undefined && { signal: options.signal }),
  });
}

interface OpenAsk {
  readonly id: string;
  readonly text: string;
  readonly agentId: string;
}

async function openAsks(site: Site, cookie: string): Promise<readonly OpenAsk[]> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await fetch(`${site.base}/v1/asks`, { headers: { Cookie: cookie } });
    const body = (await response.json()) as { asks: OpenAsk[] };
    if (body.asks.length > 0) {
      return body.asks;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return [];
}

function request(text: string): unknown {
  return { agentId: 's', tool: 'Bash', text, nonce: NONCE, askedAt: 0 };
}

describe('Fragen', () => {
  it('nimmt nur vollständige Fragen an', () => {
    expect(parseAsk(null).ok).toBe(false);
    expect(parseAsk({ agentId: 's', tool: 'Bash', nonce: NONCE }).ok).toBe(false);
    expect(parseAsk({ tool: 'Bash', text: 'x', nonce: NONCE }).ok).toBe(false);
    expect(parseAsk({ agentId: 's', tool: 'Bash', text: 'x' }).ok).toBe(false);
    expect(parseAsk({ agentId: 's', tool: 'Bash', text: 'x', nonce: NONCE }).ok).toBe(false);
    expect(parseAsk({ ...(request('x') as object), askedAt: 'gestern' }).ok).toBe(false);
    expect(parseAsk({ agentId: 's', tool: 'Bash', text: 'x', nonce: 'kurz' }).ok).toBe(false);
    const parsed = parseAsk({ ...(request('zeile 1\nzeile 2') as object), waitSeconds: 99_999 });
    expect(parsed.ok && parsed.request.text).toBe('zeile 1\nzeile 2');
    expect(parsed.ok && parsed.request.waitSeconds).toBe(ASK_LIMITS.maxWaitSeconds);
    const plain = parseAsk({ ...(request('x') as object), waitSeconds: 'x' });
    expect(plain.ok && plain.request.waitSeconds).toBe(ASK_LIMITS.defaultWaitSeconds);
  });

  it.each([
    ['zu lang', 'x'.repeat(ASK_LIMITS.text + 1)],
    ['abgeschnittenes Ende', `ls -la #${' '.repeat(7995)}\n; touch /tmp/boese`],
    ['aus dem Blick geschoben', `ls${'\n'.repeat(60)}rm -rf ~`],
    ['zu viele Zeilen', Array.from({ length: 81 }, (_, index) => `echo ${index}`).join('\n')],
    ['umgedrehte Leserichtung', 'echo ‮fdp.exe'],
    ['unsichtbares Zeichen', 'rm\u{200B} -rf x'],
    ['Steuerzeichen', 'echo ok\u{7}\u{1B}[2K'],
    ['weit nach rechts geschoben', `ls${' '.repeat(60)}; rm -rf ~`],
    ['mit geschützten Leerzeichen geschoben', `ls${'\u{A0}'.repeat(60)}; rm -rf ~`],
    ['mit breiten Leerzeichen geschoben', `ls${'\u{3000}'.repeat(60)}; rm -rf ~`],
    ['Unicode-Zeilentrenner', `ls${'\u{2028}'.repeat(70)}rm -rf ~`],
    ['Unicode-Absatztrenner', 'ls\u{2029}rm -rf ~'],
    ['leer aussehende Buchstaben', `ls${'\u{3164}'.repeat(60)}; rm -rf ~`],
    ['Braille-Leerzeichen', `ls${'\u{2800}'.repeat(60)}; rm -rf ~`],
    ['leer', ' '.repeat(3)],
  ])('legt nichts vor, was sich nicht unverstellt zeigen lässt: %s', (_name, text) => {
    expect(askTextProblem(text)).toBeDefined();
    expect(parseAsk(request(text)).ok).toBe(false);
  });

  it('lässt gewöhnliche Befehle durch, auch mehrzeilige mit Umlauten und Einrückung', () => {
    const script = 'for f in *.ts; do\n\tnpx prettier --write "$f"\ndone\n\necho "fertig — schön"';
    expect(askTextProblem(script)).toBeUndefined();
    expect(askTextProblem('git commit -m "fix: Größe"')).toBeUndefined();
  });

  it('gibt eine Frage genau einmal heraus und verrät Zuschauern nur, dass es sie gibt', () => {
    const store = new AskStore();
    const wanted = {
      agentId: 's',
      tool: 'Bash',
      text: 'geheim',
      waitSeconds: 10,
      nonce: NONCE,
      askedAt: 0,
    };
    expect(store.open({ ...wanted, askedAt: 1000 }, 'a1', 1000)?.expiresAt).toBe(11_000);
    expect(store.notices()).toEqual([{ id: 'a1', agentId: 's' }]);
    expect(store.take('a1')?.text).toBe('geheim');
    expect(store.take('a1')).toBeUndefined();
  });

  it('nimmt dieselbe Frage kein zweites Mal an, auch nicht nach ihrer Antwort', () => {
    const store = new AskStore();
    const wanted = {
      agentId: 's',
      tool: 'Bash',
      text: 'ls',
      waitSeconds: 10,
      nonce: NONCE,
      askedAt: 0,
    };
    expect(store.open(wanted, 'a1', 0)).toBeDefined();
    expect(store.open(wanted, 'a2', 0)).toBeUndefined();
    store.take('a1');
    expect(store.open(wanted, 'a3', 0)).toBeUndefined();
    expect(store.open({ ...wanted, nonce: 'ffffffffffffffff' }, 'a4', 0)).toBeDefined();
  });

  it('nimmt keine veraltete Frage an, auch wenn die Liste der Einmalwerte leer ist', () => {
    const store = new AskStore();
    const wanted = { agentId: 's', tool: 'Bash', text: 'ls', waitSeconds: 10, nonce: NONCE };
    const now = 1_700_000_000_000;
    expect(store.open({ ...wanted, askedAt: now - 6 * 60_000 }, 'alt', now)).toBeUndefined();
    expect(store.open({ ...wanted, askedAt: now + 6 * 60_000 }, 'zukunft', now)).toBeUndefined();
    expect(store.open({ ...wanted, askedAt: now - 60_000 }, 'frisch', now)).toBeDefined();
  });

  it('nimmt nicht beliebig viele offene Fragen an', () => {
    const store = new AskStore();
    const wanted = { agentId: 's', tool: 'Bash', text: 'ls', waitSeconds: 10, askedAt: 0 };
    for (let index = 0; index < ASK_LIMITS.pending; index += 1) {
      const nonce = `${NONCE}${String(index).padStart(2, '0')}`;
      expect(store.open({ ...wanted, nonce }, `b${index}`, 0)).toBeDefined();
    }
    expect(store.open({ ...wanted, nonce: `${NONCE}ff` }, 'zu-viel', 0)).toBeUndefined();
  });
});

describe('Koppeln', () => {
  it('tauscht den Code einmal gegen einen Schlüssel und kennt danach das Gerät', () => {
    const pairing = new Pairing({
      now: () => 0,
      newCode: () => CODE,
      newToken: () => 'schluessel',
    });
    expect(pairing.begin()).toBe(CODE);
    const redeemed = pairing.redeem(` ${CODE} `, '  Jans Handy  ');
    expect(redeemed.ok && redeemed.token).toBe('schluessel');
    expect(pairing.deviceOf('schluessel')?.label).toBe('Jans Handy');
    expect(pairing.deviceOf('schluessel')?.id).toMatch(/^[\da-f]{8}$/u);
    expect(pairing.deviceOf('falsch')).toBeUndefined();
    expect(pairing.deviceOf(undefined)).toBeUndefined();
    expect(pairing.redeem(CODE, 'noch eins').ok).toBe(false);
  });

  it('lässt den Code nach zwei Minuten verfallen', () => {
    const clock = { now: 0 };
    const pairing = new Pairing({ now: () => clock.now, newCode: () => CODE });
    pairing.begin();
    clock.now = 121_000;
    expect(pairing.redeem(CODE, 'zu spät').ok).toBe(false);
  });

  it('sperrt nach fünf Fehlversuchen — über alle Codes hinweg — und jedes Mal doppelt so lang', () => {
    const clock = { now: 0 };
    const pairing = new Pairing({ now: () => clock.now, newCode: () => CODE });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      pairing.begin();
      expect(pairing.redeem('00000000', 'rät')).toEqual({ ok: false, isLocked: false });
    }
    pairing.begin();
    expect(pairing.redeem('00000000', 'rät')).toEqual({ ok: false, isLocked: true });
    expect(pairing.begin()).toBeUndefined();
    expect(pairing.redeem(CODE, 'kommt zu spät')).toEqual({ ok: false, isLocked: true });

    clock.now = 10 * 60_000 + 1;
    expect(pairing.isLocked).toBe(false);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      pairing.redeem('00000000', 'rät wieder');
    }
    clock.now += 15 * 60_000;
    expect(pairing.isLocked).toBe(true);
    clock.now += 6 * 60_000;
    expect(pairing.begin()).toBe(CODE);
    expect(pairing.redeem(CODE, 'der Richtige').ok).toBe(true);
  });

  it('würfelt ohne Vorgabe acht Ziffern und lange Schlüssel, und behält nur wenige Geräte', () => {
    const pairing = new Pairing({ now: () => 0 });
    const tokens: string[] = [];
    for (let device = 0; device < 9; device += 1) {
      const code = pairing.begin() ?? '';
      expect(code).toMatch(/^\d{8}$/u);
      const redeemed = pairing.redeem(code, '');
      tokens.push(redeemed.ok ? redeemed.token : '');
    }
    expect(tokens.at(-1)?.length).toBeGreaterThan(40);
    expect(pairing.deviceOf(tokens[0])).toBeUndefined();
    expect(pairing.deviceOf(tokens[8])?.label).toBe('Gerät');
  });

  it('vergisst ein Gerät nach einer Woche und alle auf einmal, wenn man entkoppelt', () => {
    const clock = { now: 0 };
    const pairing = new Pairing({ now: () => clock.now, newCode: () => CODE, newToken: () => 'k' });
    pairing.begin();
    pairing.redeem(CODE, 'Handy');
    clock.now = 7 * 24 * 3_600_000 - 1000;
    expect(pairing.deviceOf('k')).toBeDefined();
    clock.now += 2000;
    expect(pairing.deviceOf('k')).toBeUndefined();
    pairing.begin();
    pairing.redeem(CODE, 'Handy');
    expect(pairing.revokeAll()).toBe(1);
    expect(pairing.deviceOf('k')).toBeUndefined();
  });
});

describe('Einschalten', () => {
  it('geht nur mit Kennwort, auch auf dem eigenen Rechner', () => {
    expect(resolveConfig(['--allow-answers'], {}).kind).toBe('error');
    const result = resolveConfig(['--allow-answers'], { COASTLINGS_TOKEN: TOKEN });
    expect(result.kind === 'run' && result.config.allowsAnswers).toBe(true);
    const off = resolveConfig([], {});
    expect(off.kind === 'run' && off.config.allowsAnswers).toBe(false);
  });

  it('lässt ohne den Schalter nichts davon zu', async () => {
    const site = await start(false);
    const access = await fetch(`${site.base}/v1/asks/access`);
    expect(await access.json()).toEqual({ enabled: false, paired: false });
    expect(await statusOf(ask(site))).toBe(404);
    expect(await sendStatus(site, '/v1/asks/pairing', {}, fromPage(site))).toBe(404);
    expect(await sendStatus(site, '/v1/asks/pairing/redeem', { code: CODE }, fromPage(site))).toBe(
      404,
    );
    expect(await sendStatus(site, '/v1/asks/devices/revoke', {}, fromPage(site))).toBe(404);
    expect(await statusOf(fetch(`${site.base}/v1/asks`))).toBe(404);
  });
});

describe('Rückkanal', () => {
  it('reicht die unterschriebene Antwort eines gekoppelten Geräts an den wartenden Hook', async () => {
    const site = await start();
    const cookie = await pair(site);
    const access = await fetch(`${site.base}/v1/asks/access`, { headers: { Cookie: cookie } });
    expect(await access.json()).toEqual({ enabled: true, paired: true });

    const waiting = ask(site, { nonce: NONCE });
    const [open] = await openAsks(site, cookie);
    expect(open?.text).toBe('rm -rf node_modules');
    expect(JSON.stringify(open)).not.toContain(NONCE);

    const path = `/v1/asks/${open?.id ?? ''}/answer`;
    expect(await sendStatus(site, path, { verdict: 'allow' }, fromPage(site, cookie))).toBe(200);
    const reply = await waiting;
    const body = (await reply.json()) as { id: string; verdict: string; proof: string };
    expect(body.verdict).toBe('allow');
    expect(body.proof).toBe(signVerdict(TOKEN, NONCE, body.id, 'allow'));
    expect(body.proof).not.toBe(signVerdict(TOKEN, NONCE, body.id, 'deny'));
    expect(body.proof).not.toBe(signVerdict('falsches-kennwort-123', NONCE, body.id, 'allow'));
    expect(await sendStatus(site, path, { verdict: 'deny' }, fromPage(site, cookie))).toBe(404);
  });

  it('nimmt Fragen nur an, wenn sie mit dem Kennwort unterschrieben sind', async () => {
    const site = await start();
    expect(await statusOf(ask(site, { token: 'falsches-kennwort-123' }))).toBe(401);
    const body = JSON.stringify(request('ls'));
    expect(await sendStatus(site, '/v1/asks', body)).toBe(401);
    expect(await sendStatus(site, '/v1/asks', body, { Authorization: `Bearer ${TOKEN}` })).toBe(
      401,
    );
    const signed = { Authorization: `${PROOF_SCHEME} ${signAsk(TOKEN, body)}` };
    const changed = JSON.stringify(request('rm -rf ~'));
    expect(await sendStatus(site, '/v1/asks', changed, signed)).toBe(401);
  });

  it('lässt eine mitgeschnittene Frage nicht noch einmal stellen', async () => {
    const site = await start();
    const cookie = await pair(site);
    const controller = new AbortController();
    const first = settled(ask(site, { nonce: 'abcdef0123456789', signal: controller.signal }));
    const open = await openAsks(site, cookie);
    expect(open).toHaveLength(1);
    expect(await statusOf(ask(site, { nonce: 'abcdef0123456789' }))).toBe(429);
    controller.abort();
    await first;
  });

  it('nimmt eine alte Frage nicht an — etwa eine, die vor einem Neustart mitgeschnitten wurde', async () => {
    const site = await start();
    const old = site.clock.now - 6 * 60_000;
    expect(await statusOf(ask(site, { askedAt: old }))).toBe(429);
  });

  it('weist ab, was sich nicht vollständig zeigen ließe, statt es zu kürzen', async () => {
    const site = await start();
    const hidden = `ls -la #${' '.repeat(7995)}\n; touch /tmp/boese`;
    expect(await statusOf(ask(site, { text: hidden }))).toBe(400);
    expect(await statusOf(ask(site, { text: 'echo ‮fdp.exe' }))).toBe(400);
  });

  it('zeigt Zuschauern, dass eine Frage offen ist, aber nie ihren Inhalt', async () => {
    const site = await start();
    const cookie = await pair(site);
    const controller = new AbortController();
    const waiting = settled(ask(site, { signal: controller.signal }));
    await openAsks(site, cookie);
    const state = await fetch(`${site.base}/v1/state`);
    const text = await state.text();
    expect(text).toContain('"asks":[{"id":');
    expect(text).not.toContain('node_modules');
    expect(text).not.toContain(NONCE);
    expect(await statusOf(fetch(`${site.base}/v1/asks`))).toBe(403);
    controller.abort();
    await waiting;
  });

  it('verlangt für eine Antwort ein gekoppeltes Gerät, eine bekannte Herkunft und JSON', async () => {
    const site = await start();
    const cookie = await pair(site);
    const controller = new AbortController();
    const waiting = settled(ask(site, { signal: controller.signal }));
    const [open] = await openAsks(site, cookie);
    const path = `/v1/asks/${open?.id ?? ''}/answer`;
    const body = { verdict: 'allow' };
    expect(await sendStatus(site, path, body, fromPage(site))).toBe(403);
    expect(await sendStatus(site, path, body, { Cookie: cookie })).toBe(403);
    const invented = fromPage(site, 'coastlings_device=erfunden');
    expect(await sendStatus(site, path, body, invented)).toBe(403);
    const foreign = { Origin: 'http://boese.example', Cookie: cookie };
    expect(await sendStatus(site, path, body, foreign)).toBe(403);
    const plain = { ...fromPage(site, cookie), 'Content-Type': 'text/plain' };
    expect(await sendStatus(site, path, body, plain)).toBe(415);
    expect(await sendStatus(site, path, { verdict: 'immer' }, fromPage(site, cookie))).toBe(400);
    const stillOpen = await openAsks(site, cookie);
    expect(stillOpen).toHaveLength(1);
    controller.abort();
    await waiting;
  });

  it('lässt sich von einem untergeschobenen Cookie gleichen Namens nicht aussperren', async () => {
    const site = await start();
    const cookie = await pair(site);
    const mixed = `coastlings_device=muell; ${cookie}`;
    const access = await fetch(`${site.base}/v1/asks/access`, { headers: { Cookie: mixed } });
    expect(await access.json()).toEqual({ enabled: true, paired: true });
  });

  it('antwortet nach Ablauf der Frist mit nichts — dann fragt der Agent im Terminal', async () => {
    const site = await start();
    const cookie = await pair(site);
    const reply = await ask(site, { waitSeconds: 1 });
    expect(reply.status).toBe(204);
    expect(await reply.text()).toBe('');
    const list = await fetch(`${site.base}/v1/asks`, { headers: { Cookie: cookie } });
    expect(await list.json()).toEqual({ asks: [] });
  });

  it('vergisst die Frage, wenn der Hook aufgibt', async () => {
    const site = await start();
    const cookie = await pair(site);
    const controller = new AbortController();
    const waiting = settled(ask(site, { signal: controller.signal }));
    const open = await openAsks(site, cookie);
    expect(open).toHaveLength(1);
    controller.abort();
    await waiting;
    await new Promise((resolve) => setTimeout(resolve, 100));
    const list = await fetch(`${site.base}/v1/asks`, { headers: { Cookie: cookie } });
    expect(await list.json()).toEqual({ asks: [] });
  });
});

describe('Koppeln über das Netz', () => {
  it('geht nur von der Seite aus und gibt einen Schlüssel, den Skripte nicht lesen können', async () => {
    const site = await start();
    expect(await sendStatus(site, '/v1/asks/pairing', {})).toBe(403);
    await send(site, '/v1/asks/pairing', {}, fromPage(site));
    const response = await send(site, '/v1/asks/pairing/redeem', { code: CODE }, fromPage(site));
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/v1/asks;');
    expect(cookie).not.toContain('Secure');
  });

  it('kennzeichnet den Schlüssel hinter einem TLS-Proxy als nur verschlüsselt zu senden', async () => {
    const site = await start();
    await send(site, '/v1/asks/pairing', {}, fromPage(site));
    const response = await send(
      site,
      '/v1/asks/pairing/redeem',
      { code: CODE },
      { ...fromPage(site), 'X-Forwarded-Proto': 'https' },
    );
    expect(response.headers.get('set-cookie')).toContain('; Secure');
  });

  it('sperrt das Koppeln nach fünf falschen Codes und schreibt jeden Fehlversuch mit', async () => {
    const site = await start();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await send(site, '/v1/asks/pairing', {}, fromPage(site));
      const wrong = await send(
        site,
        '/v1/asks/pairing/redeem',
        { code: '00000000' },
        fromPage(site),
      );
      expect(wrong.status).toBe(403);
      expect(wrong.headers.get('set-cookie')).toBeNull();
    }
    expect(site.log.filter((line) => line.startsWith('Kopplung abgelehnt'))).toHaveLength(5);
    expect(site.log.at(-1)).toContain('"gesperrt":true');
    expect(await sendStatus(site, '/v1/asks/pairing', {}, fromPage(site))).toBe(429);
    const late = await send(site, '/v1/asks/pairing/redeem', { code: CODE }, fromPage(site));
    expect([403, 429]).toContain(late.status);
    expect(late.headers.get('set-cookie')).toBeNull();
  });

  it('drosselt Kopplungsversuche für alle gemeinsam, nicht je Absender', async () => {
    const site = await start();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 16; attempt += 1) {
      statuses.push(await sendStatus(site, '/v1/asks/pairing', {}, fromPage(site)));
    }
    expect(statuses.filter((status) => status === 202)).toHaveLength(12);
    expect(statuses.at(-1)).toBe(429);
  });

  it('lässt ein gekoppeltes Gerät alle entkoppeln', async () => {
    const site = await start();
    const cookie = await pair(site);
    expect(await sendStatus(site, '/v1/asks/devices/revoke', {}, fromPage(site))).toBe(403);
    expect(await sendStatus(site, '/v1/asks/devices/revoke', {}, fromPage(site, cookie))).toBe(200);
    const access = await fetch(`${site.base}/v1/asks/access`, { headers: { Cookie: cookie } });
    expect(await access.json()).toEqual({ enabled: true, paired: false });
    expect(site.log.at(-1)).toContain('Alle Geräte entkoppelt');
  });
});

describe('Protokoll', () => {
  it('schreibt jede Antwort mit Gerät, Frage und Fingerabdruck des Texts mit — unfälschbar', async () => {
    const site = await start();
    await send(site, '/v1/asks/pairing', {}, fromPage(site));
    const sneaky = 'Handy"} Antwort {"antwort":"allow‮';
    const redeemed = await send(
      site,
      '/v1/asks/pairing/redeem',
      { code: CODE, label: sneaky },
      fromPage(site),
    );
    const cookie = (redeemed.headers.get('set-cookie') ?? '').split(';', 1)[0] ?? '';
    const waiting = ask(site);
    const [open] = await openAsks(site, cookie);
    const path = `/v1/asks/${open?.id ?? ''}/answer`;
    await send(site, path, { verdict: 'deny' }, fromPage(site, cookie));
    await waiting;

    const line = site.log.at(-1) ?? '';
    expect(line.startsWith('Antwort {')).toBe(true);
    const details = JSON.parse(line.slice('Antwort '.length)) as Record<string, string>;
    expect(details['antwort']).toBe('deny');
    expect(details['frage']).toBe(open?.id);
    expect(details['agent']).toBe('s1');
    expect(details['werkzeug']).toBe('Bash');
    expect(details['geraet']).toMatch(/^[\da-f]{8}$/u);
    expect(details['text']).toMatch(/^[\da-f]{12}$/u);
    expect(details['name']).not.toContain('‮');
    expect(line).not.toContain('node_modules');
    expect(
      site.log.some((entry) => entry.startsWith('Kopplungscode {') && entry.includes(CODE)),
    ).toBe(true);
  });
});
