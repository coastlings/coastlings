import type { Activity, AgentEvent, AgentState, Certainty } from '../protocol/event.ts';
import { cleanText, isRecord } from '../protocol/event.ts';
import type { HookTool } from '../protocol/tools.ts';

/**
 * Übersetzt Hook-Aufrufe der verbreiteten Agentenwerkzeuge in Ereignisse der
 * Wiese. Die Werkzeuge liefern fast dasselbe unter verschiedenen Namen; hier
 * werden die Namen vereinheitlicht und danach einmal übersetzt.
 *
 * Gelesen wird nur eine feste Auswahl harmloser Felder. Eingaben,
 * Werkzeugparameter und Ausgaben werden nie angefasst — was hier nicht steht,
 * verlässt den Übersetzer nicht.
 */

export interface HookContext {
  readonly now: number;
  readonly newId: () => string;
  /** Der Ereignisname, wenn das Werkzeug ihn nicht in den Daten mitschickt. */
  readonly eventName?: string;
  /** Die Sitzungskennung aus der Umgebung, wenn sie in den Daten fehlt. */
  readonly sessionId?: string;
}

type Moment =
  | 'start'
  | 'prompt'
  | 'toolStart'
  | 'toolEnd'
  | 'permission'
  | 'notice'
  | 'helperStart'
  | 'helperStop'
  | 'stop'
  | 'failure'
  | 'end';

/** Die Ereignisnamen aller Werkzeuge, klein und ohne Trennzeichen, auf einen gemeinsamen Nenner gebracht. */
const MOMENTS: Readonly<Record<string, Moment>> = {
  sessionstart: 'start',
  userpromptsubmit: 'prompt',
  userpromptsubmitted: 'prompt',
  beforesubmitprompt: 'prompt',
  beforeagent: 'prompt',
  precompact: 'prompt',
  precompress: 'prompt',
  pretooluse: 'toolStart',
  beforetool: 'toolStart',
  beforeshellexecution: 'toolStart',
  beforemcpexecution: 'toolStart',
  beforereadfile: 'toolStart',
  posttooluse: 'toolEnd',
  posttoolusefailure: 'toolEnd',
  aftertool: 'toolEnd',
  afterfileedit: 'toolEnd',
  aftershellexecution: 'toolEnd',
  permissionrequest: 'permission',
  notification: 'notice',
  subagentstart: 'helperStart',
  subagentstop: 'helperStop',
  stop: 'stop',
  agentstop: 'stop',
  afteragent: 'stop',
  stopfailure: 'failure',
  erroroccurred: 'failure',
  sessionend: 'end',
};

const OUTCOMES: Readonly<Record<Moment, readonly [AgentState, Certainty]>> = {
  start: ['idle', 'reported'],
  prompt: ['thinking', 'reported'],
  toolStart: ['working', 'reported'],
  toolEnd: ['thinking', 'reported'],
  permission: ['waiting', 'reported'],
  // Eine Benachrichtigung heißt meist „schau mal her“, sagt aber nicht sicher, dass gewartet wird.
  notice: ['waiting', 'inferred'],
  helperStart: ['working', 'reported'],
  helperStop: ['gone', 'reported'],
  stop: ['done', 'reported'],
  failure: ['error', 'reported'],
  end: ['gone', 'reported'],
};

/** Ereignisse, die selbst schon sagen, welche Art Arbeit beginnt. */
const IMPLIED_ACTIVITIES: Readonly<Record<string, Activity>> = {
  beforeshellexecution: 'shell',
  beforereadfile: 'read',
};

/** Stichworte im Werkzeugnamen, in dieser Reihenfolge geprüft: „web_search“ ist Netz, nicht Suche. */
const ACTIVITY_HINTS: readonly (readonly [Activity, readonly string[]])[] = [
  ['web', ['web', 'fetch', 'http', 'browser', 'url']],
  ['search', ['grep', 'glob', 'search', 'find', 'list', 'ls']],
  ['shell', ['bash', 'shell', 'exec', 'command', 'terminal', 'run']],
  ['edit', ['edit', 'write', 'patch', 'replace', 'create', 'delete', 'rename']],
  ['read', ['read', 'view', 'cat', 'open']],
];

export function activityForTool(toolName: string): Activity {
  const lowered = toolName.toLowerCase();
  const match = ACTIVITY_HINTS.find(([, hints]) => hints.some((hint) => lowered.includes(hint)));
  return match === undefined ? 'other' : match[0];
}

/** Aus `/home/jan/projekte/laden` wird `laden`: der Pfad bleibt beim Absender. */
export function projectName(directory: unknown): string | undefined {
  const full = cleanText(directory, 400);
  if (full === undefined) {
    return undefined;
  }
  const parts = full.split(/[/\\]+/u).filter((part) => part !== '');
  return cleanText(parts.at(-1), 40);
}

function firstText(
  payload: Record<string, unknown>,
  keys: readonly string[],
  maxLength: number,
): string | undefined {
  for (const key of keys) {
    const value = cleanText(payload[key], maxLength);
    if (value !== undefined) {
      return value;
    }
  }
  return undefined;
}

function directoryOf(payload: Record<string, unknown>): unknown {
  const roots = payload['workspace_roots'];
  return payload['cwd'] ?? (Array.isArray(roots) ? (roots as unknown[])[0] : undefined);
}

const SESSION_KEYS = ['session_id', 'sessionId', 'conversation_id'] as const;
const EVENT_KEYS = ['hook_event_name', 'hookEventName'] as const;
const TOOL_KEYS = ['tool_name', 'toolName'] as const;
const HELPER_ID_KEYS = ['agent_id', 'agentId', 'subagent_id'] as const;
const HELPER_TYPE_KEYS = ['agent_type', 'agentType', 'subagent_type'] as const;
const KEPT_KEYS = [
  ...SESSION_KEYS,
  ...EVENT_KEYS,
  ...TOOL_KEYS,
  ...HELPER_ID_KEYS,
  ...HELPER_TYPE_KEYS,
] as const;

/**
 * Was vom Hook überhaupt gebraucht wird, und sonst nichts: Eingaben,
 * Werkzeugparameter und Ausgaben bleiben auf dem Rechner des Agenten. Vom
 * Arbeitsordner geht nur der Name mit, nicht der Pfad.
 */
export function trimHookPayload(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) {
    return {};
  }
  const kept: Record<string, unknown> = {};
  for (const key of KEPT_KEYS) {
    if (typeof payload[key] === 'string') {
      kept[key] = payload[key];
    }
  }
  const project = projectName(directoryOf(payload));
  return project === undefined ? kept : { ...kept, cwd: project };
}

interface Reading {
  readonly sessionId: string;
  readonly eventKey: string;
  readonly toolName: string | undefined;
  readonly helperId: string | undefined;
  readonly helperType: string | undefined;
  readonly project: string | undefined;
}

function read(payload: Record<string, unknown>, context: HookContext): Reading | undefined {
  const sessionId = firstText(payload, SESSION_KEYS, 100) ?? cleanText(context.sessionId, 100);
  const eventName = firstText(payload, EVENT_KEYS, 60) ?? context.eventName;
  if (sessionId === undefined || eventName === undefined) {
    return undefined;
  }
  return {
    sessionId,
    eventKey: eventName.toLowerCase().replaceAll(/[^a-z]/gu, ''),
    toolName: firstText(payload, TOOL_KEYS, 60),
    helperId: firstText(payload, HELPER_ID_KEYS, 100),
    helperType: firstText(payload, HELPER_TYPE_KEYS, 40),
    project: projectName(directoryOf(payload)),
  };
}

function work(reading: Reading): Pick<AgentEvent, 'activity' | 'label'> {
  const implied = Object.hasOwn(IMPLIED_ACTIVITIES, reading.eventKey)
    ? IMPLIED_ACTIVITIES[reading.eventKey]
    : undefined;
  return reading.toolName === undefined
    ? { activity: implied ?? 'other' }
    : { activity: implied ?? activityForTool(reading.toolName), label: reading.toolName };
}

/** Zu welcher Figur ein Ereignis gehört: zur Sitzung oder zu einem ihrer Unteragenten. */
function identityOf(reading: Reading, moment: Moment): Pick<AgentEvent, 'agentId' | 'parentId'> {
  // Läuft der Hook innerhalb eines Unteragenten, gilt er dessen Figur — außer das Sitzungsende.
  return moment === 'end' || reading.helperId === undefined
    ? { agentId: reading.sessionId }
    : { agentId: `${reading.sessionId}/${reading.helperId}`, parentId: reading.sessionId };
}

function detailsOf(reading: Reading, moment: Moment, state: AgentState): Partial<AgentEvent> {
  const isHelperEvent = moment === 'helperStart' || moment === 'helperStop';
  if (isHelperEvent) {
    return {
      ...(reading.helperType !== undefined && { agentName: reading.helperType }),
      ...(state === 'working' && { activity: 'other' as const }),
    };
  }
  return state === 'working' ? work(reading) : {};
}

/** Liefert `undefined` für Hook-Ereignisse, die für die Wiese nichts bedeuten. */
export function fromHook(
  tool: HookTool,
  payload: unknown,
  context: HookContext,
): AgentEvent | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const reading = read(payload, context);
  const moment =
    reading !== undefined && Object.hasOwn(MOMENTS, reading.eventKey)
      ? MOMENTS[reading.eventKey]
      : undefined;
  if (reading === undefined || moment === undefined) {
    return undefined;
  }
  const isHelperEvent = moment === 'helperStart' || moment === 'helperStop';
  if (isHelperEvent && reading.helperId === undefined) {
    return undefined;
  }
  const [state, certainty] = OUTCOMES[moment];
  return {
    id: context.newId(),
    time: context.now,
    source: tool,
    ...identityOf(reading, moment),
    state,
    certainty,
    ...detailsOf(reading, moment, state),
    ...(reading.project !== undefined && { project: reading.project }),
  };
}
