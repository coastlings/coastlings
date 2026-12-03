import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Beweise statt Kennwort: Meldung, Frage und Antwort werden mit dem gemeinsamen
 * Kennwort unterschrieben (HMAC-SHA-256 über die Teile, durch Zeilenumbrüche
 * verbunden); das Kennwort selbst geht nie über die Leitung. Der erste Teil nennt
 * Zweck und Version, damit eine Unterschrift nie für etwas anderes gilt.
 */
const SIGNING_DOMAINS = {
  report: 'coastlings/v1/report',
  ask: 'coastlings/v1/ask',
  verdict: 'coastlings/v1/verdict',
} as const;

export const PROOF_SCHEME = 'Coastlings-Proof';

function sign(token: string, parts: readonly string[]): string {
  return createHmac('sha256', token).update(parts.join('\n')).digest('hex');
}

/** Wie lange eine unterschriebene Meldung gilt; danach ließe sie sich nicht mehr erneut einspielen. */
export const REPORT_VALID_MS = 5 * 60 * 1000;

/**
 * Unterschreibt eine Meldung samt Ziel und Zeitpunkt: wer sie mitschneidet, kann sie weder
 * verändern noch woanders verwenden; der Server nimmt sie nur einmal und nur fünf Minuten lang an.
 */
export function signReport(token: string, target: string, body: string): string {
  return sign(token, [SIGNING_DOMAINS.report, target, body]);
}

export function signAsk(token: string, body: string): string {
  return sign(token, [SIGNING_DOMAINS.ask, body]);
}

export function signVerdict(token: string, nonce: string, id: string, verdict: string): string {
  return sign(token, [SIGNING_DOMAINS.verdict, nonce, id, verdict]);
}

/** Vergleicht zwei Geheimnisse, ohne über die Antwortzeit etwas zu verraten. */
export function isSameSecret(given: string, wanted: string): boolean {
  const first = Buffer.from(given);
  const second = Buffer.from(wanted);
  return first.length === second.length && timingSafeEqual(first, second);
}
