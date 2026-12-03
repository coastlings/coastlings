import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { OPENAPI_DOCUMENT } from '../src/protocol/openapi.ts';
import type { AppOptions } from '../src/server/app.ts';
import { createApp } from '../src/server/app.ts';
import { RateLimiter } from '../src/server/http/rate-limit.ts';
import { Pairing } from '../src/server/pairing.ts';
import { findRoute, GUARD_NAMES, ROUTES } from '../src/server/routes.ts';
import { VERSION } from '../src/server/version.ts';
import { signAsk, signReport, signVerdict } from '../src/shared/proof.ts';

const TOKEN = 'sesam-öffne-dich-1';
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
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  );
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
});

function withAnswers(now: () => number = Date.now): AppOptions {
  return {
    now,
    answers: {
      token: TOKEN,
      log: (): void => undefined,
      pairing: new Pairing({ now, newCode: () => '12345678' }),
    },
  };
}

/** Eine Adresse, unter der der Weg erreichbar ist: Platzhalter werden mit gültigen Werten gefüllt. */
function concrete(path: string): string {
  return path.replace('{tool}', 'codex').replace('{id}', 'gibt-es-nicht');
}

function sorted(list: readonly string[]): string[] {
  return list.toSorted((a, b) => a.localeCompare(b));
}

async function jsonOf(url: string): Promise<unknown> {
  const response = await fetch(url);
  return response.json();
}

function call(base: string, method: string, path: string, headers = {}): Promise<Response> {
  return fetch(`${base}${concrete(path)}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(method === 'POST' && { body: '{}' }),
  });
}

describe('Liste der Wege', () => {
  it('lässt keinen schreibenden Weg ohne Wächter über die Herkunftsprüfung hinaus', () => {
    const writing = ROUTES.filter(({ method }) => method === 'POST');
    expect(writing.length).toBeGreaterThan(5);
    for (const route of writing) {
      expect(route.guards.length, route.path).toBeGreaterThan(0);
    }
  });

  it('drosselt, bevor ein Kennwort oder eine Unterschrift geprüft wird', () => {
    for (const route of ROUTES) {
      const guards: readonly string[] = route.guards;
      const checks = guards.findIndex((name) => name === 'tokenOrProof' || name === 'askProof');
      if (checks === -1) {
        continue;
      }

      expect(guards.indexOf('rateLimit'), route.path).toBeGreaterThan(-1);
      expect(guards.indexOf('rateLimit'), route.path).toBeLessThan(checks);
    }
  });

  it('nennt nur Wächter, die es gibt, und jeden Weg nur einmal', () => {
    const keys = ROUTES.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const route of ROUTES) {
      for (const guard of route.guards) {
        expect(GUARD_NAMES).toContain(guard);
      }
    }
  });

  it('beschreibt genau die Wege in OpenAPI, die der Server bedient', () => {
    const served = ROUTES.map((route) => `${route.method.toLowerCase()} ${route.path}`);
    const described = Object.entries(OPENAPI_DOCUMENT.paths).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => `${method} ${path}`),
    );
    expect(sorted(described)).toEqual(sorted(served));
  });

  it('findet Platzhalter und lässt fremde Methoden und Adressen aus', () => {
    expect(findRoute('POST', '/v1/hooks/codex', false)?.params).toEqual({ tool: 'codex' });
    expect(findRoute('POST', '/v1/asks/a-1/answer', true)?.params).toEqual({ id: 'a-1' });
    expect(findRoute('POST', '/v1/asks/a!/answer', true)).toBeUndefined();
    expect(findRoute('POST', '/v1/asks/a-1/answer', false)).toBeUndefined();
    expect(findRoute('DELETE', '/v1/state', true)).toBeUndefined();
    expect(findRoute('GET', '/v1/openapi_json', true)).toBeUndefined();
  });
});

describe('Jeder Weg', () => {
  it('weist eine fremde Seite ab, bevor ein Wächter oder Bearbeiter drankommt', async () => {
    const base = await start({ token: TOKEN, ...withAnswers() });
    for (const route of ROUTES) {
      const response = await call(base, route.method, route.path, {
        Origin: 'http://boese.example',
      });
      expect(response.status, `${route.method} ${route.path}`).toBe(403);
    }
  });

  it('gibt es ohne --allow-answers für Fragen und Koppeln nicht', async () => {
    const base = await start({ token: TOKEN });
    const asking = ROUTES.filter((entry) => 'needsAnswers' in entry);
    expect(asking).toHaveLength(6);
    for (const route of asking) {
      const response = await call(base, route.method, route.path, { Origin: base });
      expect(response.status, `${route.method} ${route.path}`).toBe(404);
    }
    const access = await fetch(`${base}/v1/asks/access`);
    expect(await access.json()).toEqual({ enabled: false, paired: false });
  });

  it('drosselt auch Antworten und das Entkoppeln je Absender', async () => {
    for (const path of ['/v1/asks/{id}/answer', '/v1/asks/devices/revoke']) {
      // Die Uhr steht still, damit sich der Eimer nicht nachfüllt.
      const base = await start(withAnswers(() => 0));
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 125; attempt += 1) {
        const response = await call(base, 'POST', path, { Origin: base });
        statuses.push(response.status);
      }
      expect(statuses[0], path).toBe(403);
      expect(statuses.at(-1), path).toBe(429);
    }
  });
});

describe('Lebenszeichen und Uhr', () => {
  it('nennt Version, Anmeldearten und ob der Rückkanal an ist', async () => {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    expect(VERSION).toBe(manifest.version);
    const off = await start();
    expect(await jsonOf(`${off}/healthz`)).toEqual({
      ok: true,
      version: VERSION,
      auth: ['bearer', 'proof'],
      answers: false,
    });
    const on = await start(withAnswers());
    expect(await jsonOf(`${on}/healthz`)).toMatchObject({ answers: true });
  });

  it('schickt die Uhr des Servers mit dem Bestand und im Datenstrom', async () => {
    const base = await start({ now: () => 1_234_567 });
    expect(await jsonOf(`${base}/v1/state`)).toEqual({
      v: 1,
      now: 1_234_567,
      agents: [],
      asks: [],
    });
    const controller = new AbortController();
    const stream = await fetch(`${base}/v1/stream`, { signal: controller.signal });
    const reader = stream.body?.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    while (!/event: snapshot\ndata: .*\n\n/u.test(text)) {
      const chunk = await reader?.read();
      text += chunk?.value ?? '';
    }
    controller.abort();
    expect(text).toContain('"now":1234567');
  });
});

describe('Unterschriften', () => {
  it('unterschreiben mit versionierten Zweckangaben, wie in OpenAPI beschrieben', () => {
    const hmac = (message: string): string =>
      createHmac('sha256', TOKEN).update(message).digest('hex');
    expect(signReport(TOKEN, '/v1/hooks/codex?t=1', '{}')).toBe(
      hmac('coastlings/v1/report\n/v1/hooks/codex?t=1\n{}'),
    );
    expect(signAsk(TOKEN, '{}')).toBe(hmac('coastlings/v1/ask\n{}'));
    expect(signVerdict(TOKEN, 'n', 'i', 'allow')).toBe(hmac('coastlings/v1/verdict\nn\ni\nallow'));
  });
});

describe('Drossel', () => {
  it('vergisst bei vollem Speicher den Absender, der am längsten still war', () => {
    const limiter = new RateLimiter({ burst: 1, perSecond: 0, maxSenders: 2 });
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('b', 1)).toBe(true);
    // „a“ meldet sich wieder und ist damit nicht mehr der Älteste.
    expect(limiter.allow('a', 2)).toBe(false);
    expect(limiter.allow('c', 3)).toBe(true);
    expect(limiter.allow('a', 4)).toBe(false);
    expect(limiter.allow('b', 5)).toBe(true);
  });
});
