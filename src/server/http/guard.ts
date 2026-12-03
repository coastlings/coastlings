import { isIP } from 'node:net';

import { isSameSecret } from '../../shared/proof.ts';

/**
 * Schutz vor fremden Aufrufern. Geprüft wird, unter welchem Namen der Server
 * angesprochen wird (gegen DNS-Rebinding), von welcher Seite eine
 * Browseranfrage stammt und ob das Kennwort stimmt.
 */

export const LOOPBACK_HOSTS: readonly string[] = ['127.0.0.1', 'localhost', '[::1]'];

/** Der Name ohne Port, klein geschrieben; IPv6 bleibt in eckigen Klammern. */
export function hostName(value: string): string {
  const trimmed = value.trim().toLowerCase();
  const bracketEnd = trimmed.indexOf(']');
  return trimmed.startsWith('[') && bracketEnd > 0
    ? trimmed.slice(0, bracketEnd + 1)
    : (trimmed.split(':', 1)[0] ?? '');
}

export function isLoopbackAddress(address: string): boolean {
  return LOOPBACK_HOSTS.includes(hostName(address)) || address === '::1';
}

export function isAllowedHost(header: string | undefined, allowed: readonly string[]): boolean {
  return header !== undefined && allowed.includes(hostName(header));
}

/** Anfragen ohne Origin (curl, Hooks) sind in Ordnung; mit Origin muss er zu einem erlaubten Namen gehören. */
export function isAllowedOrigin(origin: string | undefined, allowed: readonly string[]): boolean {
  if (origin === undefined) {
    return true;
  }
  try {
    const url = new URL(origin);
    const isWeb = url.protocol === 'http:' || url.protocol === 'https:';
    return isWeb && allowed.includes(hostName(url.host));
  } catch {
    return false;
  }
}

/** Vergleicht das mitgeschickte Kennwort, ohne über die Antwortzeit etwas zu verraten. */
export function hasValidToken(authorization: string | undefined, expected: string): boolean {
  const prefix = 'Bearer ';
  return (
    authorization?.startsWith(prefix) === true &&
    isSameSecret(authorization.slice(prefix.length), expected)
  );
}

function expandV6(address: string): string[] | undefined {
  const [head = '', tail] = address.split('::', 2);
  const left = head === '' ? [] : head.split(':');
  const right = tail === undefined || tail === '' ? [] : tail.split(':');
  const missing = 8 - left.length - right.length;
  return missing < 0 || (tail === undefined && missing !== 0)
    ? undefined
    : [...left, ...Array.from({ length: missing }, () => '0'), ...right].map((part) =>
        part.padStart(4, '0').toLowerCase(),
      );
}

function isPrivateV4(address: string): boolean {
  const [first = -1, second = -1] = address.split('.').map(Number);
  return (
    first === 10 ||
    first === 127 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 169 && second === 254)
  );
}

/** Ohne Zonenangabe und ohne die IPv6-Hülle um eine IPv4-Adresse. */
function plain(address: string): string {
  const bare = address.split('%', 1)[0] ?? '';
  return bare.toLowerCase().startsWith('::ffff:') && bare.includes('.') ? bare.slice(7) : bare;
}

/** Kommt die Verbindung vom Rechner selbst? */
export function isLoopbackPeer(address: string): boolean {
  const peer = plain(address);
  return isIP(peer) !== 0 && (peer === '::1' || peer.startsWith('127.'));
}

/** Die vordere Hälfte einer öffentlichen IPv6-Adresse; für alles andere `undefined`. */
function globalPrefix(address: string): string | undefined {
  const parts = isIP(address) === 6 ? expandV6(address) : undefined;
  const first = Number.parseInt(parts?.[0] ?? '0', 16);
  return parts !== undefined && (first & 0xe0_00) === 0x20_00
    ? parts.slice(0, 4).join(':')
    : undefined;
}

/**
 * Kommt die Anfrage aus dem eigenen Netz? Als eigen gelten der Rechner selbst,
 * die privaten und verbindungslokalen Bereiche und bei IPv6 jede öffentliche
 * Adresse, die ihre vordere Hälfte mit einer eigenen teilt — so sind auch
 * Geräte dabei, die daheim eine öffentliche IPv6-Adresse tragen, aber niemand
 * von draußen. Was keine gültige Adresse ist, gehört nicht dazu.
 */
export function isLocalPeer(address: string, own: readonly string[]): boolean {
  const peer = plain(address);
  const family = isIP(peer);
  if (family === 4) {
    return isPrivateV4(peer);
  }
  const parts = family === 6 ? expandV6(peer) : undefined;
  if (parts === undefined) {
    return false;
  }
  const first = Number.parseInt(parts[0] ?? '0', 16);
  const isLinkLocal = (first & 0xff_c0) === 0xfe_80;
  const isUniqueLocal = (first & 0xfe_00) === 0xfc_00;
  const prefix = globalPrefix(peer);
  return (
    peer === '::1' ||
    isLinkLocal ||
    isUniqueLocal ||
    (prefix !== undefined && own.some((mine) => globalPrefix(plain(mine)) === prefix))
  );
}

/**
 * Hat ein Proxy die Anfrage weitergereicht? Dann sagt die Absenderadresse
 * nichts über den wirklichen Absender — er gilt weder als eigener Rechner noch
 * als eigenes Netz.
 */
export function isForwarded(headers: Readonly<Record<string, unknown>>): boolean {
  return ['forwarded', 'x-forwarded-for', 'x-real-ip'].some((name) => headers[name] !== undefined);
}
