import { ASK_LIMITS } from './asks.ts';
import { CLOUD_EVENT_TYPE } from './cloudevents.ts';
import { ACTIVITIES, AGENT_STATES, CERTAINTIES, LIMITS, PROTOCOL_VERSION } from './event.ts';

/**
 * Die Schemata der OpenAPI-Beschreibung. Sie werden aus denselben Konstanten
 * gebaut wie die Prüfung im Server; ein Test gleicht beide gegeneinander ab.
 */

const text = (maxLength: number, description: string): Record<string, unknown> => ({
  type: 'string',
  minLength: 1,
  maxLength,
  description,
});

export const EVENT_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'AgentEvent',
  description: 'Ein Agent meldet seinen Zustand. Inhalte gehören nicht hinein.',
  type: 'object',
  required: ['agentId', 'state'],
  properties: {
    v: { const: PROTOCOL_VERSION, description: 'Protokollversion.' },
    id: text(LIMITS.id, 'Eindeutig je Ereignis; Dubletten werden daran erkannt.'),
    time: {
      description: 'Zeitpunkt beim Sender: ISO 8601 oder Millisekunden seit 1970.',
      oneOf: [{ type: 'string', format: 'date-time' }, { type: 'number' }],
    },
    source: text(LIMITS.source, 'Welches Werkzeug meldet, z. B. claude-code.'),
    agentId: text(LIMITS.id, 'Bleibende Kennung des Agenten.'),
    agentName: text(LIMITS.name, 'Anzeigename.'),
    parentId: text(LIMITS.id, 'Bei Unteragenten die Kennung des Auftraggebers.'),
    state: { enum: [...AGENT_STATES] },
    activity: { enum: [...ACTIVITIES], description: 'Nur bei state=working.' },
    label: text(LIMITS.label, 'Kurzer harmloser Text, etwa der Werkzeugname.'),
    project: text(LIMITS.project, 'Kurzname des Projekts, kein Pfad.'),
    certainty: { enum: [...CERTAINTIES] },
  },
  additionalProperties: true,
} as const;

const CLOUD_EVENT_SCHEMA = {
  title: 'CloudEvent',
  description: 'CloudEvents 1.0 im strukturierten JSON-Format; `data` ist ein AgentEvent.',
  type: 'object',
  required: ['specversion', 'id', 'source', 'type', 'data'],
  properties: {
    specversion: { const: '1.0' },
    id: { type: 'string', minLength: 1 },
    source: { type: 'string', minLength: 1 },
    type: { const: CLOUD_EVENT_TYPE },
    time: { type: 'string', format: 'date-time' },
    datacontenttype: { const: 'application/json' },
    data: { $ref: '#/components/schemas/AgentEvent' },
  },
} as const;

const PROBLEM_SCHEMA = {
  title: 'Problem',
  description: 'Fehlerbeschreibung nach RFC 9457.',
  type: 'object',
  required: ['type', 'title', 'status'],
  properties: {
    type: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'integer' },
    detail: { type: 'string' },
  },
} as const;

const AGENT_SCHEMA = {
  title: 'Agent',
  description: 'Was die Wiese über einen Agenten weiß.',
  type: 'object',
  required: ['id', 'name', 'state', 'certainty', 'since', 'lastSeen', 'firstSeen', 'asleep'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    parentId: { type: ['string', 'null'] },
    source: { type: 'string' },
    project: { type: ['string', 'null'] },
    state: { enum: [...AGENT_STATES] },
    activity: { enum: [...ACTIVITIES, null] },
    label: { type: ['string', 'null'] },
    certainty: { enum: [...CERTAINTIES] },
    since: { type: 'number', description: 'Uhr des Servers, Millisekunden seit 1970.' },
    lastSeen: { type: 'number', description: 'Uhr des Servers, Millisekunden seit 1970.' },
    firstSeen: {
      type: 'number',
      description:
        'Wann der Server den Agenten zum ersten Mal sah (Uhr des Servers, Millisekunden seit 1970). Ändert sich nicht mehr; danach altert die Figur.',
    },
    asleep: { type: 'boolean' },
  },
} as const;

const ASK_NOTICE_SCHEMA = {
  title: 'AskNotice',
  description: 'Dass eine Frage offen ist — ohne ihren Inhalt. Das sieht jeder Zuschauer.',
  type: 'object',
  required: ['id', 'agentId'],
  properties: { id: { type: 'string' }, agentId: { type: 'string' } },
} as const;

const SNAPSHOT_SCHEMA = {
  title: 'Snapshot',
  description:
    'Der ganze Bestand. `now` ist die Uhr des Servers (Millisekunden seit 1970); die Seite rechnet damit, seit wann ein Agent in seinem Zustand ist.',
  type: 'object',
  required: ['now', 'agents', 'asks'],
  properties: {
    now: { type: 'number' },
    agents: { type: 'array', items: { $ref: '#/components/schemas/Agent' } },
    asks: { type: 'array', items: { $ref: '#/components/schemas/AskNotice' } },
  },
} as const;

const ASK_REQUEST_SCHEMA = {
  title: 'AskRequest',
  description:
    'Eine Frage nach Freigabe. Der Text wird vollständig oder gar nicht gezeigt; was unsichtbare Zeichen, Schrift von rechts nach links oder auffällig viel Leerraum enthält, wird abgewiesen.',
  type: 'object',
  required: ['agentId', 'tool', 'text', 'nonce', 'askedAt'],
  properties: {
    agentId: text(ASK_LIMITS.agentId, 'Kennung des fragenden Agenten.'),
    tool: text(ASK_LIMITS.tool, 'Name des Werkzeugs, um das es geht.'),
    text: text(ASK_LIMITS.text, `Die vollständige Anfrage, höchstens ${ASK_LIMITS.lines} Zeilen.`),
    waitSeconds: {
      type: 'number',
      minimum: ASK_LIMITS.minWaitSeconds,
      maximum: ASK_LIMITS.maxWaitSeconds,
      default: ASK_LIMITS.defaultWaitSeconds,
      description: 'So lange wartet der Server auf eine Antwort; Werte außerhalb werden begrenzt.',
    },
    nonce: {
      type: 'string',
      pattern: '^[0-9a-f]{16,64}$',
      description: 'Einmalwert; die Antwort wird damit unterschrieben.',
    },
    askedAt: {
      type: 'number',
      description: 'Millisekunden seit 1970; älter als fünf Minuten wird abgewiesen.',
    },
  },
} as const;

const ASK_SCHEMA = {
  title: 'Ask',
  description: 'Eine offene Frage mit Inhalt; nur für gekoppelte Geräte.',
  type: 'object',
  required: ['id', 'agentId', 'tool', 'text', 'askedAt', 'expiresAt'],
  properties: {
    id: { type: 'string' },
    agentId: { type: 'string' },
    tool: { type: 'string' },
    text: { type: 'string' },
    askedAt: { type: 'number' },
    expiresAt: { type: 'number' },
  },
} as const;

const VERDICT_SCHEMA = {
  title: 'SignedVerdict',
  description: 'Die Antwort an den fragenden Hook, vom Server unterschrieben.',
  type: 'object',
  required: ['id', 'verdict', 'proof'],
  properties: {
    id: { type: 'string' },
    verdict: { enum: ['allow', 'deny'] },
    proof: {
      type: 'string',
      pattern: '^[0-9a-f]{64}$',
      description:
        'HMAC-SHA-256 mit dem Kennwort über "coastlings/v1/verdict\\n<nonce>\\n<id>\\n<verdict>", hexadezimal.',
    },
  },
} as const;

export const SCHEMAS = {
  AgentEvent: EVENT_SCHEMA,
  CloudEvent: CLOUD_EVENT_SCHEMA,
  Agent: AGENT_SCHEMA,
  AskNotice: ASK_NOTICE_SCHEMA,
  Snapshot: SNAPSHOT_SCHEMA,
  AskRequest: ASK_REQUEST_SCHEMA,
  Ask: ASK_SCHEMA,
  SignedVerdict: VERDICT_SCHEMA,
  Problem: PROBLEM_SCHEMA,
} as const;

export const SECURITY_SCHEMES = {
  bearer: {
    type: 'http',
    scheme: 'bearer',
    description:
      'Das Kennwort selbst (COASTLINGS_TOKEN), für eigene Skripte. Mit --allow-answers nur vom eigenen Rechner und nicht über einen Proxy.',
  },
  proof: {
    type: 'http',
    scheme: 'Coastlings-Proof',
    description: [
      'Authorization: Coastlings-Proof <hex> — HMAC-SHA-256 mit dem Kennwort als Schlüssel, hexadezimal klein.',
      'Unterschrieben werden die Teile, durch "\\n" verbunden.',
      'Meldung: "coastlings/v1/report", Pfad samt Abfrage (mit dem Zeitpunkt t), Inhalt — gilt fünf Minuten um t und nur einmal.',
      'Frage: "coastlings/v1/ask", Inhalt — der Inhalt trägt nonce und askedAt; jede Frage gilt nur einmal und nur frisch.',
    ].join(' '),
  },
  device: {
    type: 'apiKey',
    in: 'cookie',
    name: 'coastlings_device',
    description:
      'Geräteschlüssel aus dem Koppeln (HttpOnly, SameSite=Strict, Path=/v1/asks); gilt höchstens eine Woche.',
  },
} as const;
