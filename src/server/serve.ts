import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDemo } from '../protocol/demo.ts';
import { createApp } from './app.ts';
import type { Config } from './config.ts';
import { isLocalPeer } from './http/guard.ts';

const WEB_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'web');

const ADDRESS_REFRESH_MS = 30_000;
const addresses = { list: [] as string[], readAt: -Infinity };

/**
 * Die eigenen Adressen ändern sich (WLAN, neue IPv6-Vorwahl), deshalb werden sie alle halbe Minute
 * neu gelesen. Lässt das System das nicht zu, bleibt es bei den privaten Bereichen.
 */
function ownAddresses(): readonly string[] {
  if (Date.now() - addresses.readAt < ADDRESS_REFRESH_MS) {
    return addresses.list;
  }
  addresses.readAt = Date.now();
  try {
    addresses.list = Object.values(networkInterfaces())
      .flat()
      .map((entry) => entry?.address ?? '')
      .filter((address) => address !== '');
  } catch {
    addresses.list = [];
  }
  return addresses.list;
}

function log(line: string): void {
  console.info(`[${new Date().toISOString()}] ${line}`);
}

/** Startet den Server mit diesen Einstellungen; er läuft, bis SIGINT oder SIGTERM kommt. */
export function serve(config: Config): void {
  const hasWebRoot = existsSync(WEB_ROOT);
  const app = createApp({
    allowedHosts: config.allowedHosts,
    world: { forgetAfterMs: config.forgetAfterMinutes * 60_000 },
    ...(hasWebRoot && { webRoot: WEB_ROOT }),
    log,
    ...(config.token !== undefined && { token: config.token }),
    ...(!config.allowsRemote && {
      isLocalPeer: (address: string): boolean => isLocalPeer(address, ownAddresses()),
    }),
    ...(config.allowsAnswers &&
      config.token !== undefined && {
        answers: {
          token: config.token,
          log,
        },
      }),
  });
  const server = createServer((request, response) => {
    app.handle(request, response);
  });
  server.maxConnections = 128;
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  const ticker = setInterval(() => {
    app.tick();
  }, 1000);

  let demoTimer: NodeJS.Timeout | undefined;
  if (config.isDemo) {
    const demo = createDemo(Date.now() % 100_000, Date.now());
    demoTimer = setInterval(() => {
      for (const event of demo.next(Date.now())) {
        app.ingest(event);
      }
    }, 500);
  }

  const shutdown = (): void => {
    clearInterval(ticker);
    clearInterval(demoTimer);
    app.close();
    server.close();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  server.listen(config.port, config.host, () => {
    console.info(
      `Coastlings läuft auf http://${config.host.includes(':') ? `[${config.host}]` : config.host}:${config.port}${config.isDemo ? ' (Vorführung)' : ''}`,
    );
    console.info(`Erreichbar unter den Namen: ${config.allowedHosts.join(', ')}`);
    if (config.token === undefined) {
      console.info('Kein Kennwort gesetzt: jeder auf diesem Rechner darf melden.');
    }
    if (config.allowsAnswers) {
      console.info('Antworten sind eingeschaltet: gekoppelte Geräte dürfen Freigaben erteilen.');
    }
    if (!hasWebRoot) {
      console.info('Die Seite ist noch nicht gebaut: "npm run build" ausführen.');
    }
  });
}
