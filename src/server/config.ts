import { parseArgs } from 'node:util';

import { hostName, isLoopbackAddress, LOOPBACK_HOSTS } from './http/guard.ts';

/**
 * Die Einstellungen des Servers aus Befehlszeile und Umgebung. Ohne Angaben
 * ist er nur vom eigenen Rechner aus erreichbar; wer ihn ins Netz öffnet,
 * muss ein Kennwort setzen — sonst startet er nicht.
 */
export interface Config {
  readonly host: string;
  readonly port: number;
  readonly token: string | undefined;
  /** Unter diesen Namen darf der Server angesprochen werden. */
  readonly allowedHosts: readonly string[];
  readonly isDemo: boolean;
  /** Der Rückkanal: gekoppelte Geräte dürfen Fragen der Agenten beantworten. */
  readonly allowsAnswers: boolean;
  /** Auch Absender von außerhalb des eigenen Netzes bedienen (hinter einem Proxy, über ein VPN). */
  readonly allowsRemote: boolean;
  /** Nach so vielen Minuten Schweigen geht eine Figur; wer auf den Menschen wartet, bleibt länger. */
  readonly forgetAfterMinutes: number;
}

export type ConfigResult =
  | { readonly kind: 'run'; readonly config: Config }
  | { readonly kind: 'help' }
  | { readonly kind: 'error'; readonly message: string };

const DEFAULT_PORT = 4180;
const MIN_TOKEN_LENGTH = 16;
const DEFAULT_FORGET_MINUTES = 5;
const MAX_FORGET_MINUTES = 24 * 60;

export const HELP = [
  'Coastlings — zeigt die Arbeit von KI-Agenten als ruhige, gemalte Szene.',
  '',
  '  --port, -p <n>         Port (Vorgabe 4180)',
  '  --host <adresse>       Adresse, auf der gelauscht wird (Vorgabe 127.0.0.1).',
  '                         Für das ganze Netz: "::" (IPv4 und IPv6) — dann ist ein Kennwort Pflicht.',
  '  --allow-host <name>    Zusätzlicher Name, unter dem der Server erreichbar ist,',
  '                         z. B. coastlings.local (mehrfach angebbar)',
  '  --demo                 erfundene Agenten vorführen',
  '  --forget-after <min>   nach so vielen Minuten Schweigen geht eine Figur (Vorgabe 5);',
  '                         wer auf dich wartet, bleibt mindestens 45 Minuten',
  '  --allow-remote         auch Absender von außerhalb des eigenen Netzes bedienen',
  '                         (Vorgabe: nur der Rechner selbst und das eigene Netz)',
  '  --allow-answers        gekoppelte Geräte dürfen Freigaben erteilen oder ablehnen;',
  '                         der Kopplungscode erscheint in dieser Ausgabe. Braucht COASTLINGS_TOKEN.',
  '',
  'Umgebung:',
  '  COASTLINGS_TOKEN          Kennwort für meldende Anfragen (mindestens 16 Zeichen)',
  '  COASTLINGS_ALLOWED_HOSTS  weitere erlaubte Namen, durch Komma getrennt',
].join('\n');

function parsePort(value: string | undefined): number | undefined {
  if (value === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  return Number.isSafeInteger(port) && port >= 1 && port <= 65_535 ? port : undefined;
}

function parseMinutes(value: string | undefined): number | undefined {
  if (value === undefined) {
    return DEFAULT_FORGET_MINUTES;
  }
  const minutes = Number(value);
  return Number.isFinite(minutes) && minutes >= 1 && minutes <= MAX_FORGET_MINUTES
    ? minutes
    : undefined;
}

function listHosts(host: string, extra: readonly string[]): string[] {
  const names = new Set<string>(LOOPBACK_HOSTS);
  if (host !== '0.0.0.0' && host !== '::') {
    names.add(hostName(host));
  }
  for (const name of extra) {
    const trimmed = hostName(name);
    if (trimmed !== '') {
      names.add(trimmed);
    }
  }
  return [...names];
}

export function resolveConfig(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
): ConfigResult {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        port: { type: 'string', short: 'p' },
        host: { type: 'string', default: '127.0.0.1' },
        'allow-host': { type: 'string', multiple: true, default: [] },
        demo: { type: 'boolean', default: false },
        'forget-after': { type: 'string' },
        'allow-answers': { type: 'boolean', default: false },
        'allow-remote': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }));
  } catch (error) {
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : 'Ungültige Angaben.',
    };
  }
  if (values.help) {
    return { kind: 'help' };
  }
  const port = parsePort(values.port);
  if (port === undefined) {
    return { kind: 'error', message: 'Der Port muss eine Zahl zwischen 1 und 65535 sein.' };
  }
  const forgetAfterMinutes = parseMinutes(values['forget-after']);
  if (forgetAfterMinutes === undefined) {
    return {
      kind: 'error',
      message: `--forget-after braucht eine Zahl von Minuten zwischen 1 und ${MAX_FORGET_MINUTES}.`,
    };
  }
  const token = environment['COASTLINGS_TOKEN'];
  const hasToken = token !== undefined && token !== '';
  if (hasToken && token.length < MIN_TOKEN_LENGTH) {
    return {
      kind: 'error',
      message: `COASTLINGS_TOKEN muss mindestens ${MIN_TOKEN_LENGTH} Zeichen lang sein.`,
    };
  }
  if (!hasToken && !isLoopbackAddress(values.host)) {
    return {
      kind: 'error',
      message:
        'Wer Coastlings ins Netz öffnet (--host), muss mit COASTLINGS_TOKEN ein Kennwort setzen.',
    };
  }
  if (!hasToken && values['allow-answers']) {
    return {
      kind: 'error',
      message:
        'Für --allow-answers muss COASTLINGS_TOKEN gesetzt sein: damit unterschreiben Server und Meldeprogramm Frage und Antwort.',
    };
  }
  const fromEnvironment = (environment['COASTLINGS_ALLOWED_HOSTS'] ?? '').split(',');
  return {
    kind: 'run',
    config: {
      host: values.host,
      port,
      token: hasToken ? token : undefined,
      allowedHosts: listHosts(values.host, [...values['allow-host'], ...fromEnvironment]),
      isDemo: values.demo,
      allowsAnswers: values['allow-answers'],
      allowsRemote: values['allow-remote'],
      forgetAfterMinutes,
    },
  };
}
