import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { CLOUD_EVENT_TYPE } from '../src/protocol/cloudevents.ts';
import type { AppOptions } from '../src/server/app.ts';
import { createApp } from '../src/server/app.ts';
import { resolveConfig } from '../src/server/config.ts';
import {
  hasValidToken,
  hostName,
  isAllowedHost,
  isAllowedOrigin,
  isForwarded,
  isLocalPeer,
  isLoopbackAddress,
  isLoopbackPeer,
  LOOPBACK_HOSTS,
} from '../src/server/http/guard.ts';
import { RateLimiter } from '../src/server/http/rate-limit.ts';
import { PROOF_SCHEME, signReport } from '../src/shared/proof.ts';

const running: (() => Promise<void>)[] = [];

async function start(options: AppOptions = {}): Promise<string> {
  const app = createApp(options);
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
        server.close(() => {
          resolve();
        });
      }),
  );
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
});

function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

interface StateBody {
  readonly agents: readonly Record<string, unknown>[];
}

async function stateOf(base: string): Promise<StateBody> {
  const response = await fetch(`${base}/v1/state`);
  return (await response.json()) as StateBody;
}

interface Problem {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
}

async function problemOf(response: Response): Promise<Problem> {
  return (await response.json()) as Problem;
}

describe('Ereignisse melden', () => {
  it('nimmt ein Ereignis an und zeigt den Agenten im Zustand', async () => {
    const base = await start();
    const response = await post(`${base}/v1/events`, { agentId: 'a', state: 'thinking' });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ accepted: 1 });
    const state = await stateOf(base);
    expect(state.agents).toHaveLength(1);
    expect(state.agents[0]).toMatchObject({ id: 'a', state: 'thinking' });
  });

  it('nimmt mehrere Ereignisse auf einmal', async () => {
    const base = await start();
    const response = await post(`${base}/v1/events`, [
      { agentId: 'a', state: 'idle' },
      { agentId: 'b', state: 'working', activity: 'shell' },
    ]);
    expect(await response.json()).toEqual({ accepted: 2 });
  });

  it('nimmt CloudEvents einzeln und als Stapel', async () => {
    const base = await start();
    const event = {
      specversion: '1.0',
      id: 'e1',
      source: '/ada',
      type: CLOUD_EVENT_TYPE,
      data: { agentId: 'a', state: 'done' },
    };
    const single = await post(`${base}/v1/events`, event, {
      'Content-Type': 'application/cloudevents+json',
    });
    expect(single.status).toBe(202);
    const batch = await post(
      `${base}/v1/events`,
      [{ ...event, id: 'e2', data: { agentId: 'b', state: 'idle' } }],
      {
        'Content-Type': 'application/cloudevents-batch+json; charset=utf-8',
      },
    );
    expect(batch.status).toBe(202);
    const state = await stateOf(base);
    expect(state.agents.map((agent) => agent['id'])).toEqual(['a', 'b']);
    const wrong = await post(
      `${base}/v1/events`,
      { ...event, type: 'fremd' },
      { 'Content-Type': 'application/cloudevents+json' },
    );
    expect(wrong.status).toBe(400);
  });

  it('beschreibt Fehler nach RFC 9457 und übernimmt dann nichts', async () => {
    const base = await start();
    const bad = await post(`${base}/v1/events`, [
      { agentId: 'a', state: 'idle' },
      { agentId: 'b', state: 'tanzt' },
    ]);
    expect(bad.status).toBe(400);
    expect(bad.headers.get('content-type')).toContain('application/problem+json');
    const problem = await problemOf(bad);
    expect(problem).toMatchObject({ type: 'about:blank', status: 400 });
    expect(problem.detail).toContain('Ereignis 2');
    const state = await stateOf(base);
    expect(state.agents).toHaveLength(0);
  });

  it.each([
    ['kaputtes JSON', '{kaputt', {}, 400],
    ['zu großer Inhalt', 'x'.repeat(70_000), {}, 413],
    ['falscher Inhaltstyp', '{}', { 'Content-Type': 'text/plain' }, 415],
  ])('weist ab: %s', async (_name, body, headers, status) => {
    const base = await start();
    const response = await post(`${base}/v1/events`, body, headers);
    expect(response.status).toBe(status);
  });

  it('lehnt mehr als hundert Ereignisse in einer Anfrage ab', async () => {
    const base = await start();
    const many = Array.from({ length: 101 }, (_, index) => ({
      agentId: `a${index}`,
      state: 'idle',
    }));
    const response = await post(`${base}/v1/events`, many);
    expect(response.status).toBe(413);
  });
});

describe('Hooks', () => {
  it('übersetzt Hooks und antwortet immer mit einem leeren Objekt', async () => {
    const base = await start();
    const known = await post(`${base}/v1/hooks/claude-code`, {
      session_id: 's1',
      hook_event_name: 'PreToolUse',
      tool_name: 'Read',
      tool_input: { file_path: '/geheim' },
    });
    expect(known.status).toBe(200);
    expect(await known.json()).toEqual({});
    const unknown = await post(`${base}/v1/hooks/claude-code`, { irgend: 'was' });
    expect(await unknown.json()).toEqual({});
    const response = await fetch(`${base}/v1/state`);
    const text = await response.text();
    expect(text).toContain('"activity":"read"');
    expect(text).not.toContain('geheim');
  });

  it('nimmt Ereignisname und Sitzung auch aus der Adresse', async () => {
    const base = await start();
    await post(`${base}/v1/hooks/copilot?event=preToolUse`, { sessionId: 'c1', toolName: 'bash' });
    await post(`${base}/v1/hooks/gemini?event=BeforeTool&session=g1`, { tool_name: 'read_file' });
    const state = await stateOf(base);
    expect(state.agents.map((agent) => [agent['id'], agent['activity']])).toEqual([
      ['c1', 'shell'],
      ['g1', 'read'],
    ]);
  });

  it('kennt keine fremden Werkzeuge', async () => {
    const base = await start();
    const response = await post(`${base}/v1/hooks/emacs`, {});
    expect(response.status).toBe(404);
  });
});

describe('Absicherung', () => {
  it('verlangt das Kennwort nur fürs Melden, wenn eines gesetzt ist', async () => {
    const base = await start({ token: 'sesam-öffne-dich-1' });
    const event = { agentId: 'a', state: 'idle' };
    const none = await post(`${base}/v1/events`, event);
    expect(none.status).toBe(401);
    const wrong = await post(`${base}/v1/events`, event, { Authorization: 'Bearer falsch' });
    expect(wrong.status).toBe(401);
    const hook = await post(`${base}/v1/hooks/claude-code`, {});
    expect(hook.status).toBe(401);
    const right = await post(`${base}/v1/events`, event, {
      Authorization: 'Bearer sesam-öffne-dich-1',
    });
    expect(right.status).toBe(202);
    const read = await fetch(`${base}/v1/state`);
    expect(read.status).toBe(200);
  });

  it('lehnt Anfragen von fremden Seiten und unter fremdem Namen ab', async () => {
    const base = await start();
    const foreign = await post(
      `${base}/v1/events`,
      { agentId: 'a', state: 'idle' },
      { Origin: 'https://boese.example' },
    );
    expect(foreign.status).toBe(403);
    const strict = await start({ allowedHosts: ['coastlings.local'] });
    const renamed = await fetch(`${strict}/v1/state`);
    expect(renamed.status).toBe(403);
  });

  it('bremst, wer zu schnell meldet', () => {
    const limiter = new RateLimiter({ burst: 3, perSecond: 1, maxSenders: 2 });
    expect([1, 2, 3, 4].map(() => limiter.allow('a', 0))).toEqual([true, true, true, false]);
    expect(limiter.allow('a', 1000)).toBe(true);
    expect(limiter.allow('b', 0)).toBe(true);
    expect(limiter.allow('c', 0)).toBe(true);
    expect(limiter.allow('a', 1000)).toBe(true);
  });

  it('erkennt lokale und erlaubte Namen', () => {
    expect(hostName('Coastlings.Local:4180')).toBe('coastlings.local');
    expect(hostName('[::1]:4180')).toBe('[::1]');
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('0.0.0.0')).toBe(false);
    expect(isAllowedHost('localhost:4180', LOOPBACK_HOSTS)).toBe(true);
    expect(isAllowedHost('boese.example:4180', LOOPBACK_HOSTS)).toBe(false);
    expect(isAllowedHost(undefined, LOOPBACK_HOSTS)).toBe(false);
    expect(isAllowedOrigin(undefined, LOOPBACK_HOSTS)).toBe(true);
    expect(isAllowedOrigin('http://localhost:5180', LOOPBACK_HOSTS)).toBe(true);
    expect(isAllowedOrigin('https://boese.example', LOOPBACK_HOSTS)).toBe(false);
    expect(isAllowedOrigin('null', LOOPBACK_HOSTS)).toBe(false);
    expect(isAllowedOrigin('file:///etc', LOOPBACK_HOSTS)).toBe(false);
  });

  it('prüft das Kennwort genau', () => {
    expect(hasValidToken('Bearer sesam', 'sesam')).toBe(true);
    expect(hasValidToken('Bearer sesam!', 'sesam')).toBe(false);
    expect(hasValidToken('sesam', 'sesam')).toBe(false);
    expect(hasValidToken(undefined, 'sesam')).toBe(false);
  });
});

describe('Lesen', () => {
  it('schickt neuen Zuschauern erst den Bestand und dann jede Änderung, mit laufenden Nummern', async () => {
    const base = await start();
    await post(`${base}/v1/events`, { agentId: 'a', state: 'idle' });
    const controller = new AbortController();
    const response = await fetch(`${base}/v1/stream`, { signal: controller.signal });
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const reader = response.body?.getReader();
    if (reader === undefined) {
      throw new Error('kein Datenstrom');
    }
    const decoder = new TextDecoder();
    let received = '';
    const readUntil = async (marker: string): Promise<void> => {
      while (!received.includes(marker)) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        received += decoder.decode(value);
      }
    };
    await readUntil('event: snapshot');
    await post(`${base}/v1/events`, { agentId: 'b', state: 'waiting' });
    await readUntil('"id":"b"');
    controller.abort();
    expect(received).toMatch(/^retry: \d+\n\n/u);
    const ids = Array.from(received.matchAll(/^id: (\d+)\nevent: (\w+)/gmu), (match) => [
      Number(match[1]),
      match[2],
    ]);
    const first = Number(ids[0]?.[0]);
    expect(ids).toEqual([
      [first, 'snapshot'],
      [first + 1, 'upsert'],
    ]);
  });

  it('liefert die eigene Beschreibung als OpenAPI', async () => {
    const base = await start();
    const response = await fetch(`${base}/v1/openapi.json`);
    const document = (await response.json()) as { openapi: string };
    expect(document.openapi).toBe('3.1.0');
  });

  it('meldet Unbekanntes als nicht gefunden', async () => {
    const base = await start();
    const missing = await fetch(`${base}/v1/gibtsnicht`);
    expect(missing.status).toBe(404);
    const page = await fetch(`${base}/`);
    expect(page.status).toBe(404);
    const health = await fetch(`${base}/healthz`);
    expect(health.status).toBe(200);
    const remove = await fetch(`${base}/v1/state`, { method: 'DELETE' });
    expect(remove.status).toBe(404);
  });
});

describe('Härtung', () => {
  it('antwortet auf jeden Ereignisnamen eines Hooks mit dem leeren Objekt', async () => {
    const base = await start();
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      const response = await post(`${base}/v1/hooks/claude-code?event=${name}&session=x`, {});
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({});
    }
    const state = await stateOf(base);
    expect(state.agents).toEqual([]);
  });

  it('lässt sich von einem Medientyp namens __proto__ nicht täuschen', async () => {
    const base = await start();
    const response = await post(
      `${base}/v1/events`,
      { agentId: 'a', state: 'idle' },
      { 'Content-Type': '__proto__' },
    );
    expect(response.status).toBe(415);
  });

  it('bremst auch den, der das Kennwort durchprobiert', async () => {
    const base = await start({ token: 'sesam-öffne-dich-1' });
    const statuses = new Set<number>();
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const response = await post(`${base}/v1/events`, {}, { Authorization: 'Bearer falsch' });
      statuses.add(response.status);
    }
    expect([...statuses].toSorted((first, second) => first - second)).toEqual([401, 429]);
  });

  it('nimmt Hook-Meldungen aus einem Browser nur als JSON an', async () => {
    const base = await start();
    const origin = new URL(base).origin;
    const plain = await post(
      `${base}/v1/hooks/claude-code`,
      { session_id: 's', hook_event_name: 'SessionStart' },
      { Origin: origin, 'Content-Type': 'text/plain' },
    );
    expect(plain.status).toBe(415);
    const withoutOrigin = await post(
      `${base}/v1/hooks/claude-code`,
      { session_id: 's', hook_event_name: 'SessionStart' },
      { 'Content-Type': 'text/plain' },
    );
    expect(withoutOrigin.status).toBe(200);
  });

  it('lässt nur eine begrenzte Zahl von Zuschauern zu und gibt Plätze wieder frei', async () => {
    const base = await start({ viewersPerAddress: 100 });
    const controllers: AbortController[] = [];
    // Die Antworten festhalten: sonst räumt die Speicherbereinigung sie weg und schließt die Verbindungen.
    const held: Response[] = [];
    const open = async (): Promise<number> => {
      const controller = new AbortController();
      controllers.push(controller);
      const response = await fetch(`${base}/v1/stream`, { signal: controller.signal });
      held.push(response);
      return response.status;
    };
    const statuses: number[] = [];
    for (let viewer = 0; viewer < 33; viewer += 1) {
      statuses.push(await open());
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(32);
    expect(statuses.at(-1)).toBe(503);
    controllers[0]?.abort();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await open()).toBe(200);
    expect(held).toHaveLength(34);
    for (const controller of controllers) {
      controller.abort();
    }
  });
});

describe('Einstellungen', () => {
  it('lauscht ohne Angaben nur auf dem eigenen Rechner', () => {
    const result = resolveConfig([], {});
    expect(result).toMatchObject({
      kind: 'run',
      config: { host: '127.0.0.1', port: 4180, isDemo: false },
    });
  });

  it('startet im Netz nicht ohne Kennwort', () => {
    expect(resolveConfig(['--host', '0.0.0.0'], {}).kind).toBe('error');
    expect(resolveConfig(['--host', '::'], {}).kind).toBe('error');
    const dual = resolveConfig(['--host', '::', '--allow-host', 'wiese.local'], {
      COASTLINGS_TOKEN: 'sesam-öffne-dich-1',
    });
    expect(dual.kind === 'run' && dual.config.allowedHosts).toEqual([
      '127.0.0.1',
      'localhost',
      '[::1]',
      'wiese.local',
    ]);
    expect(resolveConfig(['--host', '0.0.0.0'], { COASTLINGS_TOKEN: 'kurz' }).kind).toBe('error');
    expect(resolveConfig([], {})).toMatchObject({ config: { forgetAfterMinutes: 5 } });
    expect(resolveConfig(['--forget-after', '20'], {})).toMatchObject({
      config: { forgetAfterMinutes: 20 },
    });
    expect(resolveConfig(['--forget-after', '0'], {}).kind).toBe('error');
    expect(resolveConfig(['--forget-after', 'bald'], {}).kind).toBe('error');
    const open = resolveConfig(['--host', '0.0.0.0', '--allow-host', 'Coastlings.local'], {
      COASTLINGS_TOKEN: 'ein-langes-kennwort',
      COASTLINGS_ALLOWED_HOSTS: '192.168.1.20, ',
    });
    expect(open).toMatchObject({ kind: 'run', config: { token: 'ein-langes-kennwort' } });
    if (open.kind === 'run') {
      expect(open.config.allowedHosts).toEqual([
        '127.0.0.1',
        'localhost',
        '[::1]',
        'coastlings.local',
        '192.168.1.20',
      ]);
    }
  });

  it('nimmt eine feste Adresse selbst in die erlaubten Namen auf', () => {
    const result = resolveConfig(['--host', '192.168.1.20', '-p', '8080', '--demo'], {
      COASTLINGS_TOKEN: 'ein-langes-kennwort',
    });
    expect(result).toMatchObject({ kind: 'run', config: { port: 8080, isDemo: true } });
    if (result.kind === 'run') {
      expect(result.config.allowedHosts).toContain('192.168.1.20');
    }
  });

  it.each([[['--port', '0']], [['--port', 'abc']], [['--port', '70000']], [['--gibtsnicht']]])(
    'weist ab: %j',
    (argv) => {
      expect(resolveConfig(argv, {}).kind).toBe('error');
    },
  );

  it('zeigt auf Wunsch die Hilfe', () => {
    expect(resolveConfig(['--help'], {}).kind).toBe('help');
  });
});

describe('Unterschriebene Meldungen', () => {
  const TOKEN = 'sesam-öffne-dich-1';
  const body = JSON.stringify({ session_id: 's1', hook_event_name: 'SessionStart' });

  function signed(base: string, path: string, token = TOKEN, text = body): Promise<Response> {
    const url = new URL(path, base);
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `${PROOF_SCHEME} ${signReport(token, `${url.pathname}${url.search}`, text)}`,
      },
      body,
    });
  }

  it('nimmt eine mit dem Kennwort unterschriebene Meldung an, ohne dass das Kennwort mitkommt', async () => {
    const clock = { now: 1_700_000_000_000 };
    const base = await start({ token: TOKEN, now: () => clock.now });
    const reply = await signed(base, `/v1/hooks/claude-code?event=SessionStart&t=${clock.now}`);
    expect(reply.status).toBe(200);
    const state = await stateOf(base);
    expect(state.agents).toHaveLength(1);
  });

  it('weist ab, was falsch unterschrieben, verändert, umgeleitet oder veraltet ist', async () => {
    const clock = { now: 1_700_000_000_000 };
    const base = await start({ token: TOKEN, now: () => clock.now });
    const path = `/v1/hooks/claude-code?event=SessionStart&t=${clock.now}`;
    const wrongKey = await signed(base, path, 'falsches-kennwort-123');
    expect(wrongKey.status).toBe(401);
    const otherBody = await signed(base, path, TOKEN, '{"session_id":"anderes"}');
    expect(otherBody.status).toBe(401);
    const url = new URL(path, base);
    const proof = signReport(TOKEN, `${url.pathname}${url.search}`, body);
    const moved = await fetch(new URL(`/v1/hooks/codex?event=SessionStart&t=${clock.now}`, base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `${PROOF_SCHEME} ${proof}` },
      body,
    });
    expect(moved.status).toBe(401);
    clock.now += 6 * 60_000;
    const stale = await signed(base, path);
    expect(stale.status).toBe(401);
    const undated = await signed(base, '/v1/hooks/claude-code?event=SessionStart');
    expect(undated.status).toBe(401);
    const state = await stateOf(base);
    expect(state.agents).toEqual([]);
  });

  it('nimmt dieselbe unterschriebene Meldung kein zweites Mal an', async () => {
    const clock = { now: 1_700_000_000_000 };
    const base = await start({ token: TOKEN, now: () => clock.now });
    const path = `/v1/hooks/claude-code?event=SessionStart&t=${clock.now}`;
    const first = await signed(base, path);
    expect(first.status).toBe(200);
    const replay = await signed(base, path);
    expect(replay.status).toBe(401);
    clock.now += 1000;
    const next = await signed(base, `/v1/hooks/claude-code?event=SessionStart&t=${clock.now}`);
    expect(next.status).toBe(200);
  });

  it('sagt in der Ausgabe, warum es Meldungen abweist — höchstens einmal je Minute', async () => {
    const clock = { now: 1_700_000_000_000 };
    const lines: string[] = [];
    const log = (line: string): void => {
      lines.push(line);
    };
    const base = await start({ token: TOKEN, now: () => clock.now, log });
    const stale = `/v1/hooks/claude-code?event=SessionStart&t=${clock.now - 400_000}`;
    await signed(base, stale);
    await signed(base, stale);
    expect(lines).toEqual(['Meldung abgewiesen: Uhr weicht um 400 s ab.']);
    clock.now += 61_000;
    await signed(
      base,
      `/v1/hooks/claude-code?event=SessionStart&t=${clock.now}`,
      'falsches-kennwort-123',
    );
    expect(lines.at(-1)).toBe('Meldung abgewiesen: Unterschrift falsch.');
  });

  it('traut dem Kennwort selbst nicht, wenn ein Proxy die Anfrage weitergereicht hat', async () => {
    const answers = { token: TOKEN, log: (): void => undefined };
    const base = await start({ token: TOKEN, answers });
    const event = { agentId: 'a', state: 'idle' };
    const direct = await post(`${base}/v1/events`, event, { Authorization: `Bearer ${TOKEN}` });
    expect(direct.status).toBe(202);
    for (const header of ['X-Forwarded-For', 'Forwarded', 'X-Real-IP']) {
      const passed = await post(`${base}/v1/events`, event, {
        Authorization: `Bearer ${TOKEN}`,
        [header]: '127.0.0.1',
      });
      expect(passed.status).toBe(401);
    }
  });

  it('nimmt das Kennwort selbst bei eingeschaltetem Rückkanal nur vom eigenen Rechner an', async () => {
    const answers = { token: TOKEN, log: (): void => undefined };
    const bearer = { Authorization: `Bearer ${TOKEN}` };
    const event = { agentId: 'a', state: 'idle' };
    const near = await start({ token: TOKEN, answers, isSameMachine: () => true });
    const fromHere = await post(`${near}/v1/events`, event, bearer);
    expect(fromHere.status).toBe(202);
    const far = await start({ token: TOKEN, answers, isSameMachine: () => false });
    const fromAfar = await post(`${far}/v1/events`, event, bearer);
    expect(fromAfar.status).toBe(401);
    const now = Date.now();
    const signedFromAfar = await signed(far, `/v1/hooks/claude-code?event=SessionStart&t=${now}`);
    expect(signedFromAfar.status).toBe(200);
    const withoutAnswers = await start({ token: TOKEN, isSameMachine: () => false });
    const plain = await post(`${withoutAnswers}/v1/events`, event, bearer);
    expect(plain.status).toBe(202);
  });
});

describe('Nur das eigene Netz', () => {
  const own = ['192.168.2.147', '2003:ea:4f0c:2300:84a:a067:27f7:eaea', 'fe80::1%en0'];

  it.each([
    ['127.0.0.1', true],
    ['::1', true],
    ['::ffff:127.0.0.1', true],
    ['192.168.2.50', true],
    ['::ffff:192.168.2.50', true],
    ['10.1.2.3', true],
    ['172.20.0.4', true],
    ['172.32.0.4', false],
    ['169.254.3.4', true],
    ['8.8.8.8', false],
    ['::ffff:8.8.8.8', false],
    ['fe80::abcd%en0', true],
    ['fd3a:6411:8d8:0:1::5', true],
    ['2003:ea:4f0c:2300:1dba:dfef:1e62:5d13', true],
    ['2003:ea:4f0c:2301:1dba:dfef:1e62:5d13', false],
    ['2a00:1450:4001:81b::200e', false],
    ['unsinn', false],
    ['', false],
    ['1:2:3:4:5:6:7:8:9', false],
    ['::', false],
    ['::2', false],
    ['::ffff:808:808', false],
    ['127.evil', false],
    ['10.1', false],
    ['0xa.0.0.1', false],
    ['010.0.0.1', false],
    ['10.0.0.1.5.6', false],
    ['10..0.1', false],
    ['::1::', false],
    ['0.0.0.0', false],
  ])('ordnet %s richtig ein', (address, expected) => {
    expect(isLocalPeer(address, own)).toBe(expected);
  });

  it('erkennt den eigenen Rechner auch in der IPv6-Hülle', () => {
    expect(isLoopbackPeer('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopbackPeer('::1')).toBe(true);
    expect(isLoopbackPeer('192.168.2.147')).toBe(false);
    expect(isLoopbackPeer('::ffff:192.168.2.147')).toBe(false);
    expect(isLoopbackPeer('127.evil')).toBe(false);
    expect(isLoopbackPeer('1270.0.0.1')).toBe(false);
  });

  it('weist jeden ab, der nicht dazugehört — auch fürs bloße Zuschauen', async () => {
    const base = await start({ isLocalPeer: () => false });
    for (const path of ['/', '/v1/state', '/v1/stream', '/healthz']) {
      const reply = await fetch(`${base}${path}`);
      expect(reply.status).toBe(403);
    }
    const event = await post(`${base}/v1/events`, { agentId: 'a', state: 'idle' });
    expect(event.status).toBe(403);
    const welcome = await start({ isLocalPeer: () => true });
    const reply = await fetch(`${welcome}/healthz`);
    expect(reply.status).toBe(200);
  });

  it('zählt die eigene Schleifen- und Verbindungsadresse nicht als Vorwahl des Netzes', () => {
    expect(isLocalPeer('::5', ['::1', 'fe80::1'])).toBe(false);
    expect(isLocalPeer('fe80::5', [])).toBe(true);
    expect(isLocalPeer('2003:ea:4f0c:2300::5', [])).toBe(false);
  });

  it('sieht eine weitergereichte Anfrage nicht als eigenes Netz an, woher sie auch zu kommen scheint', async () => {
    expect(isForwarded({ 'x-forwarded-for': '10.0.0.1' })).toBe(true);
    expect(isForwarded({ forwarded: 'for=10.0.0.1' })).toBe(true);
    expect(isForwarded({ host: 'localhost' })).toBe(false);
    const base = await start({ isLocalPeer: () => true });
    const direct = await fetch(`${base}/healthz`);
    expect(direct.status).toBe(200);
    const proxied = await fetch(`${base}/healthz`, {
      headers: { 'X-Forwarded-For': '192.168.2.5' },
    });
    expect(proxied.status).toBe(403);
    const open = await start();
    const anyone = await fetch(`${open}/healthz`, { headers: { 'X-Forwarded-For': '8.8.8.8' } });
    expect(anyone.status).toBe(200);
  });

  it('lässt ein einzelnes Gerät nicht alle Plätze für Zuschauer belegen', async () => {
    const base = await start({ viewersPerAddress: 3 });
    const controllers: AbortController[] = [];
    const held: Response[] = [];
    const statuses: number[] = [];
    for (let viewer = 0; viewer < 4; viewer += 1) {
      const controller = new AbortController();
      controllers.push(controller);
      const response = await fetch(`${base}/v1/stream`, { signal: controller.signal });
      held.push(response);
      statuses.push(response.status);
    }
    expect(statuses).toEqual([200, 200, 200, 503]);
    for (const controller of controllers) {
      controller.abort();
    }
  });

  it('ist ohne ausdrückliche Erlaubnis nur fürs eigene Netz da', () => {
    const usual = resolveConfig([], {});
    expect(usual.kind === 'run' && usual.config.allowsRemote).toBe(false);
    const open = resolveConfig(['--allow-remote'], {});
    expect(open.kind === 'run' && open.config.allowsRemote).toBe(true);
  });
});
