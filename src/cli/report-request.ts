import { parseArgs } from 'node:util';

import { trimHookPayload } from '../adapters/hooks.ts';
import type { Verdict } from '../protocol/asks.ts';
import { ASK_LIMITS, askTextProblem } from '../protocol/asks.ts';
import { isRecord } from '../protocol/event.ts';
import { isHookTool } from '../protocol/tools.ts';
import { isSameSecret, PROOF_SCHEME, signAsk, signReport, signVerdict } from '../shared/proof.ts';

/**
 * Das Kennwort darf statt in der Umgebung auch in einer Datei stehen — Hooks erben die Umgebung
 * des Werkzeugs, und dort will man ein Kennwort nicht überall eintragen. Die Umgebung geht vor.
 */
export const TOKEN_FILE = '.config/coastlings/token';

export function withStoredToken(
  environment: Readonly<Record<string, string | undefined>>,
  readStored: () => string | undefined,
): Readonly<Record<string, string | undefined>> {
  const given = environment['COASTLINGS_TOKEN'];
  if (given !== undefined && given !== '') {
    return environment;
  }
  const stored = readStored()?.trim();
  return stored === undefined || stored === ''
    ? environment
    : { ...environment, COASTLINGS_TOKEN: stored };
}

export interface ReportRequest {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/**
 * Mit `COASTLINGS_PROJECT` heißt das Projekt so statt nach seinem Ordner — etwa „BC“ statt „laravel“.
 * Für alle Projekte auf einmal geht es mit einer Liste: Ordnername → Name, als JSON in
 * `COASTLINGS_PROJECT_NAMES` (das Meldeprogramm füllt sie aus `~/.config/coastlings/projects.json`).
 */
export const PROJECTS_FILE = '.config/coastlings/projects.json';

function projectNames(
  environment: Readonly<Record<string, string | undefined>>,
): Readonly<Record<string, string | undefined>> {
  try {
    const parsed = JSON.parse(environment['COASTLINGS_PROJECT_NAMES'] ?? '{}') as unknown;
    if (!isRecord(parsed)) {
      return {};
    }
    const names: Record<string, string> = {};
    for (const [folder, name] of Object.entries(parsed)) {
      if (typeof name === 'string') {
        names[folder] = name;
      }
    }
    return names;
  } catch {
    return {};
  }
}

/** Trägt die Liste aus der Datei ein, wenn die Umgebung keine nennt. */
export function withStoredProjects(
  environment: Readonly<Record<string, string | undefined>>,
  readStored: () => string | undefined,
): Readonly<Record<string, string | undefined>> {
  const stored = environment['COASTLINGS_PROJECT_NAMES'] === undefined ? readStored() : undefined;
  return stored === undefined ? environment : { ...environment, COASTLINGS_PROJECT_NAMES: stored };
}

function trimmed(input: string, environment: Readonly<Record<string, string | undefined>>): string {
  try {
    const kept = trimHookPayload(JSON.parse(input) as unknown);
    const folder = typeof kept['cwd'] === 'string' ? kept['cwd'] : '';
    const named = (
      environment['COASTLINGS_PROJECT'] ??
      projectNames(environment)[folder] ??
      ''
    ).trim();
    return JSON.stringify(named === '' ? kept : { ...kept, cwd: named });
  } catch {
    return '{}';
  }
}

function targetFor(base: string, tool: string): URL | undefined {
  const path = `/v1/hooks/${tool}`;
  if (!URL.canParse(path, base)) {
    return undefined;
  }
  const target = new URL(path, base);
  return target.protocol === 'http:' || target.protocol === 'https:' ? target : undefined;
}

/**
 * Baut die Anfrage; `undefined`, wenn die Angaben nicht reichen. Ist ein Kennwort bekannt, wird die
 * Meldung damit unterschrieben — mitgeschickt wird es nicht.
 */
export function buildRequest(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  input: string,
  now: number,
): ReportRequest | undefined {
  const { values } = parseArgs({
    args: [...argv],
    strict: false,
    options: {
      tool: { type: 'string' },
      event: { type: 'string' },
      url: { type: 'string' },
    },
  });
  const tool = typeof values.tool === 'string' ? values.tool : '';
  if (!isHookTool(tool)) {
    return undefined;
  }
  const base =
    (typeof values.url === 'string' ? values.url : environment['COASTLINGS_URL']) ??
    'http://127.0.0.1:4180';
  const target = targetFor(base, tool);
  if (target === undefined) {
    return undefined;
  }
  if (typeof values.event === 'string') {
    target.searchParams.set('event', values.event);
  }
  const session = environment['GEMINI_SESSION_ID'];
  if (session !== undefined && session !== '') {
    target.searchParams.set('session', session);
  }
  const token = environment['COASTLINGS_TOKEN'] ?? '';
  const body = trimmed(input, environment);
  if (token === '') {
    return { url: target.href, headers: { 'Content-Type': 'application/json' }, body };
  }
  target.searchParams.set('t', String(now));
  const proof = signReport(token, `${target.pathname}${target.search}`, body);
  return {
    url: target.href,
    headers: { 'Content-Type': 'application/json', Authorization: `${PROOF_SCHEME} ${proof}` },
    body,
  };
}

export interface AskCall extends ReportRequest {
  readonly timeoutMs: number;
  /** Zum Prüfen der Antwort: nur der echte Server kann sie mit diesem Einmalwert unterschreiben. */
  readonly nonce: string;
  readonly token: string;
}

/**
 * Diese beiden Rückfragen brauchen eine inhaltliche Antwort, kein Ja oder Nein;
 * sie bleiben im Terminal.
 */
const NOT_ASKABLE = new Set(['AskUserQuestion', 'ExitPlanMode']);

/** Die Anfrage als Text: bei Befehlen der Befehl selbst zuerst, dann alles Übrige unverändert. */
function describeInput(input: unknown): string {
  if (!isRecord(input)) {
    return JSON.stringify(input ?? null, undefined, 2);
  }
  const { command, ...rest } = input;
  const others = Object.keys(rest).length > 0 ? JSON.stringify(rest, undefined, 2) : '';
  return typeof command === 'string'
    ? [command, others].filter((part) => part !== '').join('\n\n')
    : JSON.stringify(input, undefined, 2);
}

function payloadOf(input: string): Record<string, unknown> | undefined {
  try {
    const parsed = JSON.parse(input) as unknown;
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function askTarget(base = 'http://127.0.0.1:4180'): string | undefined {
  if (!URL.canParse('/v1/asks', base)) {
    return undefined;
  }
  const target = new URL('/v1/asks', base);
  return target.protocol === 'http:' || target.protocol === 'https:' ? target.href : undefined;
}

function waitFor(given: unknown): number {
  const wanted = typeof given === 'string' ? Number(given) : NaN;
  return Number.isFinite(wanted)
    ? Math.min(ASK_LIMITS.maxWaitSeconds, Math.max(ASK_LIMITS.minWaitSeconds, wanted))
    : ASK_LIMITS.defaultWaitSeconds;
}

/**
 * Baut die Frage an Coastlings aus einem Freigabe-Hook von Claude Code;
 * `undefined`, wenn es nichts zu fragen gibt. Anders als beim Melden geht hier
 * der Inhalt der Anfrage mit — sonst könnte niemand darüber entscheiden. Das
 * Kennwort geht nicht mit: die Frage wird damit nur unterschrieben.
 */
export function buildAsk(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  input: string,
  nonce: string,
  now: number,
): AskCall | undefined {
  const { values } = parseArgs({
    args: [...argv],
    strict: false,
    options: { tool: { type: 'string' }, url: { type: 'string' }, wait: { type: 'string' } },
  });
  const payload = payloadOf(input);
  const sessionId = payload?.['session_id'];
  const toolName = payload?.['tool_name'];
  const token = environment['COASTLINGS_TOKEN'] ?? '';
  const target = askTarget(
    typeof values.url === 'string' ? values.url : environment['COASTLINGS_URL'],
  );
  const text = describeInput(payload?.['tool_input']);
  const isAskable =
    values.tool === 'claude-code' &&
    token !== '' &&
    typeof sessionId === 'string' &&
    typeof toolName === 'string' &&
    !NOT_ASKABLE.has(toolName) &&
    // Was sich nicht vollständig und unverstellt zeigen lässt, wird nicht vorgelegt.
    askTextProblem(text) === undefined;
  if (!isAskable || target === undefined) {
    return undefined;
  }
  const waitSeconds = waitFor(values.wait);
  const body = JSON.stringify({
    agentId: sessionId,
    tool: toolName,
    text,
    waitSeconds,
    nonce,
    askedAt: now,
  });
  return {
    url: target,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `${PROOF_SCHEME} ${signAsk(token, body)}`,
    },
    body,
    timeoutMs: (waitSeconds + 5) * 1000,
    nonce,
    token,
  };
}

/** Was Claude Code als Entscheidung des Hooks erwartet. */
export function hookDecision(verdict: Verdict): string {
  const decision =
    verdict === 'allow'
      ? { behavior: 'allow' }
      : { behavior: 'deny', message: 'Über Coastlings abgelehnt.' };
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PermissionRequest', decision },
  });
}

/**
 * Liest die Antwort des Servers. Als Entscheidung zählt nur, was der echte
 * Server für genau diese Frage unterschrieben hat — alles andere ist keine.
 */
export function verdictOf(call: AskCall, status: number, body: unknown): Verdict | undefined {
  if (status !== 200 || !isRecord(body)) {
    return undefined;
  }
  const { id, verdict, proof } = body;
  const isClear =
    typeof id === 'string' &&
    typeof proof === 'string' &&
    (verdict === 'allow' || verdict === 'deny') &&
    isSameSecret(proof, signVerdict(call.token, call.nonce, id, verdict));
  return isClear ? verdict : undefined;
}
