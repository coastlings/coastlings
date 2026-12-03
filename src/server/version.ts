import { readFileSync } from 'node:fs';

import { isRecord } from '../protocol/event.ts';

/**
 * Die Version aus `package.json`. Die Datei liegt im Quelltext wie im gebauten
 * Paket zwei Ordner über diesem Modul, so gibt es die Nummer nur an einer Stelle.
 */
function readVersion(): string {
  try {
    const manifest = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as unknown;
    return isRecord(manifest) && typeof manifest['version'] === 'string'
      ? manifest['version']
      : 'unbekannt';
  } catch {
    return 'unbekannt';
  }
}

export const VERSION = readVersion();
