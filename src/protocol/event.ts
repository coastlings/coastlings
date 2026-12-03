/**
 * Das Ereignisprotokoll — der einzige Vertrag zwischen Agenten und der Wiese.
 *
 * Ein Ereignis sagt: „Agent X ist jetzt in Zustand Y.“ Es enthält bewusst
 * keine Eingaben, keine Werkzeugparameter und keine Dateiinhalte. Unbekannte
 * Felder werden ignoriert, damit ältere und neuere Sender nebeneinander
 * funktionieren.
 */

export const PROTOCOL_VERSION = 1;

export const AGENT_STATES = [
  'idle',
  'thinking',
  'working',
  'waiting',
  'blocked',
  'error',
  'done',
  'gone',
] as const;
export type AgentState = (typeof AGENT_STATES)[number];

export const ACTIVITIES = ['read', 'edit', 'shell', 'search', 'web', 'other'] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** `reported`: der Agent hat es selbst gemeldet. `inferred`: aus Schweigen oder Indizien geschlossen. */
export const CERTAINTIES = ['reported', 'inferred'] as const;
export type Certainty = (typeof CERTAINTIES)[number];

export const LIMITS = { id: 128, source: 40, name: 40, label: 80, project: 40 } as const;

export interface AgentEvent {
  readonly id: string;
  /** Zeitpunkt beim Sender, Millisekunden seit 1970. */
  readonly time: number;
  readonly source: string;
  readonly agentId: string;
  readonly state: AgentState;
  readonly certainty: Certainty;
  readonly agentName?: string;
  readonly parentId?: string;
  readonly activity?: Activity;
  /** Kurzer, harmloser Text, z. B. der Werkzeugname. Niemals Inhalte. */
  readonly label?: string;
  /** Kurzname des Projekts, kein Pfad. */
  readonly project?: string;
}

export type ParseResult =
  | { readonly ok: true; readonly event: AgentEvent }
  | { readonly ok: false; readonly error: string };

export interface ParseContext {
  /** Empfangszeit; ersetzt eine fehlende oder unbrauchbare Senderzeit. */
  readonly now: number;
  readonly newId: () => string;
}

/** Senderuhren dürfen etwas vorgehen, aber nicht beliebig weit in der Zukunft liegen. */
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Steuerzeichen entfernen, Leerraum zusammenziehen, kürzen. Leere Texte gelten als nicht gesetzt. */
export function cleanText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value
    .replaceAll(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
  return cleaned === '' ? undefined : cleaned;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

function parseTime(value: unknown, now: number): number {
  let time = NaN;
  if (typeof value === 'number') {
    time = value;
  } else if (typeof value === 'string') {
    time = Date.parse(value);
  }
  return !Number.isFinite(time) || time <= 0 || time > now + MAX_CLOCK_SKEW_MS
    ? now
    : Math.min(time, now);
}

type Optional = Pick<AgentEvent, 'agentName' | 'parentId' | 'activity' | 'label' | 'project'>;

function optionalFields(
  input: Record<string, unknown>,
  agentId: string,
  state: AgentState,
): Optional {
  const agentName = cleanText(input['agentName'], LIMITS.name);
  const parentId = cleanText(input['parentId'], LIMITS.id);
  const activity = state === 'working' ? oneOf(input['activity'], ACTIVITIES) : undefined;
  const label = cleanText(input['label'], LIMITS.label);
  const project = cleanText(input['project'], LIMITS.project);
  return {
    ...(agentName !== undefined && { agentName }),
    ...(parentId !== undefined && parentId !== agentId && { parentId }),
    ...(activity !== undefined && { activity }),
    ...(label !== undefined && { label }),
    ...(project !== undefined && { project }),
  };
}

/**
 * Prüft ein Ereignis in Wire-Form. Pflicht sind nur `agentId` und `state`;
 * alles andere hat einen Vorgabewert, damit ein einzelner `curl`-Aufruf genügt.
 */
export function parseEvent(input: unknown, context: ParseContext): ParseResult {
  if (!isRecord(input)) {
    return { ok: false, error: 'Ein Ereignis muss ein JSON-Objekt sein.' };
  }
  const version = input['v'];
  if (version !== undefined && version !== PROTOCOL_VERSION) {
    return {
      ok: false,
      error: `Unbekannte Protokollversion; unterstützt wird v=${PROTOCOL_VERSION}.`,
    };
  }
  const agentId = cleanText(input['agentId'], LIMITS.id);
  if (agentId === undefined) {
    return { ok: false, error: 'Feld "agentId" fehlt oder ist leer.' };
  }
  const state = oneOf(input['state'], AGENT_STATES);
  if (state === undefined) {
    return { ok: false, error: `Feld "state" muss eines von ${AGENT_STATES.join(', ')} sein.` };
  }
  return {
    ok: true,
    event: {
      id: cleanText(input['id'], LIMITS.id) ?? context.newId(),
      time: parseTime(input['time'], context.now),
      source: cleanText(input['source'], LIMITS.source) ?? 'unbekannt',
      agentId,
      state,
      certainty: oneOf(input['certainty'], CERTAINTIES) ?? 'reported',
      ...optionalFields(input, agentId, state),
    },
  };
}
