import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { printHookSnippet } from '../src/cli/snippets.ts';
import { createApp } from '../src/server/app.ts';

interface Reply {
  readonly status: number;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: string;
}

const site = { folder: '', port: 0, stop: (): Promise<void> => Promise.resolve() };

/** Ohne `fetch`, damit der Pfad unverändert beim Server ankommt — `fetch` räumt `..` vorher weg. */
function get(rawPath: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ host: '127.0.0.1', port: site.port, path: rawPath }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

beforeAll(async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'coastlings-'));
  const webRoot = path.join(folder, 'web');
  site.folder = folder;
  await mkdir(path.join(webRoot, 'assets'), { recursive: true });
  await writeFile(path.join(webRoot, 'index.html'), '<h1>Wiese</h1>');
  await writeFile(path.join(webRoot, 'assets', 'seite.js'), 'export {};');
  await writeFile(path.join(webRoot, 'daten.bin'), 'x');
  await writeFile(path.join(webRoot, 'manifest.webmanifest'), '{}');
  await writeFile(path.join(folder, 'geheim.txt'), 'nicht für draußen');

  const app = createApp({ webRoot });
  const server = createServer((incoming, response) => {
    app.handle(incoming, response);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  site.port = (server.address() as AddressInfo).port;
  site.stop = () =>
    new Promise<void>((resolve) => {
      app.close();
      server.close(() => {
        resolve();
      });
    });
});

afterAll(async () => {
  await site.stop();
  await rm(site.folder, { recursive: true, force: true });
});

describe('Seite ausliefern', () => {
  it('liefert die Startseite mit Schutzangaben und ohne Zwischenspeicherung', async () => {
    const reply = await get('/');
    expect(reply.status).toBe(200);
    expect(reply.body).toBe('<h1>Wiese</h1>');
    expect(reply.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(reply.headers['cache-control']).toBe('no-cache');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['content-security-policy']).toContain("script-src 'self'");
    expect(reply.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  it('lässt Dateien mit Prüfsumme im Namen dauerhaft zwischenspeichern', async () => {
    const reply = await get('/assets/seite.js');
    expect(reply.status).toBe(200);
    expect(reply.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(reply.headers['cache-control']).toContain('immutable');
  });

  it('liefert die Beschreibung der installierbaren App mit ihrem Typ', async () => {
    const reply = await get('/manifest.webmanifest');
    expect(reply.status).toBe(200);
    expect(reply.headers['content-type']).toBe('application/manifest+json; charset=utf-8');
  });

  it('gibt Unbekanntes als reine Daten aus', async () => {
    const reply = await get('/daten.bin');
    expect(reply.headers['content-type']).toBe('application/octet-stream');
  });

  it('meldet Fehlendes als 404 im Format für Fehlerantworten', async () => {
    const reply = await get('/gibt-es-nicht.html');
    expect(reply.status).toBe(404);
    expect(reply.headers['content-type']).toContain('application/problem+json');
  });

  it.each(['/../geheim.txt', '/%2e%2e/geheim.txt', '/assets/../../geheim.txt', '/..%2Fgeheim.txt'])(
    'gibt nichts außerhalb des Ordners heraus: %s',
    async (rawPath) => {
      const reply = await get(rawPath);
      expect(reply.status).toBe(404);
      expect(reply.body).not.toContain('nicht für draußen');
    },
  );
});

describe('Kaputte Adressen', () => {
  it('beantwortet eine unlesbare Zieladresse mit 400 statt mit einem Serverfehler', async () => {
    const reply = await get('//');
    expect([400, 404]).toContain(reply.status);
    const broken = await get('http://[');
    expect(broken.status).toBe(400);
  });

  it('beantwortet eine unlesbare Kodierung mit 404 statt mit einem Serverfehler', async () => {
    const reply = await get('/%E0%A4%A');
    expect(reply.status).toBe(404);
  });
});

describe('Hook-Einstellung ausgeben', () => {
  it('schreibt die Einstellung auf die Ausgabe und den Hinweis daneben', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(vi.fn());
    const error = vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const code = printHookSnippet(['codex', '--url', 'http://pi.local:4180///']);
    const printed = String(info.mock.calls[0]?.[0]);
    info.mockRestore();
    const hint = String(error.mock.calls[0]?.[0]);
    error.mockRestore();

    expect(code).toBe(0);
    expect(() => JSON.parse(printed) as unknown).not.toThrow();
    expect(printed).toContain('http://pi.local:4180');
    expect(printed).not.toContain('4180/"');
    expect(hint).toContain('hooks');
  });

  it('lehnt ein unbekanntes Werkzeug mit Hilfetext ab', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(vi.fn());
    const error = vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const code = printHookSnippet(['unbekannt']);
    const wasPrinted = info.mock.calls.length > 0;
    info.mockRestore();
    error.mockRestore();

    expect(code).toBe(1);
    expect(wasPrinted).toBe(false);
  });

  it('zeigt bei einem unbekannten Schalter die Hilfe statt eines Absturzes', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(vi.fn());
    const error = vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const code = printHookSnippet(['codex', '--gibtsnicht']);
    const wasPrinted = info.mock.calls.length > 0;
    const help = String(error.mock.calls[0]?.[0]);
    info.mockRestore();
    error.mockRestore();

    expect(code).toBe(1);
    expect(wasPrinted).toBe(false);
    expect(help).toContain('coastlings hooks');
  });
});
