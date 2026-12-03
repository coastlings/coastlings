import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Device } from './pairing.ts';

/**
 * Alle Wege der Schnittstelle an einer Stelle: wer welchen Weg nehmen darf,
 * steht hier als Liste benannter Wächter, die der Reihe nach prüfen, bevor
 * der Bearbeiter drankommt. Vor allen Wächtern prüft der Server bei jeder
 * Anfrage — auch für die Seite selbst —, ob sie aus dem eigenen Netz kommt und
 * an einen bekannten Namen gerichtet ist.
 */

export interface Call {
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
  readonly params: Readonly<Record<string, string>>;
  /** Der Inhalt, sobald ein Wächter ihn zum Prüfen einer Unterschrift gelesen hat. */
  body: string | undefined;
  /** Das gekoppelte Gerät, sobald der Wächter es erkannt hat. */
  device: Device | undefined;
}

export type Step = (call: Call) => Promise<void> | void;

export const GUARD_NAMES = [
  'rateLimit',
  'mediaType',
  'browserMediaType',
  'knownTool',
  'tokenOrProof',
  'askProof',
  'page',
  'device',
  'pairingLimit',
] as const;
export type GuardName = (typeof GUARD_NAMES)[number];

interface Route {
  readonly method: 'GET' | 'POST';
  /** In der Schreibweise von OpenAPI; `{name}` steht für einen Teil der Adresse. */
  readonly path: string;
  readonly guards: readonly GuardName[];
  readonly handler: string;
  /** Gibt es nur, wenn der Rückkanal eingeschaltet ist. */
  readonly needsAnswers?: true;
}

export const ROUTES = [
  {
    method: 'POST',
    path: '/v1/events',
    guards: ['mediaType', 'rateLimit', 'tokenOrProof'],
    handler: 'postEvents',
  },
  {
    method: 'POST',
    path: '/v1/hooks/{tool}',
    guards: ['browserMediaType', 'knownTool', 'rateLimit', 'tokenOrProof'],
    handler: 'postHook',
  },
  { method: 'GET', path: '/v1/state', guards: [], handler: 'getState' },
  { method: 'GET', path: '/v1/stream', guards: [], handler: 'openStream' },
  { method: 'GET', path: '/v1/openapi.json', guards: [], handler: 'getOpenApi' },
  { method: 'GET', path: '/healthz', guards: [], handler: 'getHealth' },
  { method: 'GET', path: '/v1/asks/access', guards: [], handler: 'getAccess' },
  {
    method: 'POST',
    path: '/v1/asks',
    guards: ['rateLimit', 'mediaType', 'askProof'],
    handler: 'ask',
    needsAnswers: true,
  },
  { method: 'GET', path: '/v1/asks', guards: ['device'], handler: 'listAsks', needsAnswers: true },
  {
    method: 'POST',
    path: '/v1/asks/pairing',
    guards: ['page', 'pairingLimit'],
    handler: 'beginPairing',
    needsAnswers: true,
  },
  {
    method: 'POST',
    path: '/v1/asks/pairing/redeem',
    guards: ['page', 'pairingLimit'],
    handler: 'redeem',
    needsAnswers: true,
  },
  {
    method: 'POST',
    path: '/v1/asks/{id}/answer',
    guards: ['rateLimit', 'page', 'device'],
    handler: 'answer',
    needsAnswers: true,
  },
  {
    method: 'POST',
    path: '/v1/asks/devices/revoke',
    guards: ['rateLimit', 'page', 'device'],
    handler: 'revoke',
    needsAnswers: true,
  },
] as const satisfies readonly Route[];

export type HandlerName = (typeof ROUTES)[number]['handler'];

/** Was ein Platzhalter in der Adresse fassen darf; ohne Angabe ein Abschnitt zwischen zwei `/`. */
const PARAMETERS: Readonly<Record<string, string>> = {
  // Der Rest der Adresse, auch leer: ob das Werkzeug bekannt ist, sagt der Wächter `knownTool`.
  tool: '.*',
  id: String.raw`[\w-]{1,64}`,
};

function escaped(text: string): string {
  return text.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`);
}

function compile(path: string): RegExp {
  const source = path
    .split(/(\{\w+\})/u)
    .map((part) => {
      const name = /^\{(\w+)\}$/u.exec(part)?.[1];
      if (name === undefined) {
        return escaped(part);
      }
      const pattern = Object.hasOwn(PARAMETERS, name) ? PARAMETERS[name] : undefined;
      return `(?<${name}>${pattern ?? '[^/]+'})`;
    })
    .join('');
  return new RegExp(`^${source}$`, 'u');
}

const COMPILED = ROUTES.map((route) => ({ route, pattern: compile(route.path) }));

export interface Match {
  readonly route: (typeof ROUTES)[number];
  readonly params: Readonly<Record<string, string>>;
}

/** Der erste passende Weg; `undefined`, wenn es keinen gibt oder er ohne Rückkanal fehlt. */
export function findRoute(
  method: string | undefined,
  pathname: string,
  hasAnswers: boolean,
): Match | undefined {
  for (const { route, pattern } of COMPILED) {
    const isActive = hasAnswers || !('needsAnswers' in route);
    const found = isActive && route.method === method ? pattern.exec(pathname) : null;
    if (found !== null) {
      return { route, params: { ...found.groups } };
    }
  }
  return undefined;
}
