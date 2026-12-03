import { PROTOCOL_VERSION } from './event.ts';
import { SCHEMAS, SECURITY_SCHEMES } from './openapi-schemas.ts';
import { HOOK_TOOLS } from './tools.ts';

/**
 * Die Schnittstelle als OpenAPI-3.1-Dokument mit JSON Schema 2020-12. Ein Test
 * prüft, dass jeder Weg des Servers hier steht und umgekehrt; ein anderer
 * gleicht das Schema der Ereignisse mit deren Prüfung ab.
 */

const reference = (name: keyof typeof SCHEMAS): Record<string, string> => ({
  $ref: `#/components/schemas/${name}`,
});

const problem = (description: string): Record<string, unknown> => ({
  description,
  content: { 'application/problem+json': { schema: reference('Problem') } },
});

const ERRORS = {
  '400': problem('Die Anfrage ist ungültig.'),
  '401': problem('Kennwort oder Unterschrift fehlen oder sind falsch.'),
  '403': problem(
    'Der Aufrufer ist nicht erlaubt: nicht aus dem eigenen Netz, unbekannter Name, fremde Seite oder kein gekoppeltes Gerät.',
  ),
  '404': problem('Gibt es nicht — bei den Wegen unter /v1/asks auch: der Rückkanal ist aus.'),
  '413': problem('Die Anfrage ist zu groß.'),
  '415': problem('Der Inhaltstyp wird nicht unterstützt.'),
  '429': problem('Zu viele Anfragen.'),
  '503': problem('Es hören schon zu viele Anzeigen zu.'),
} as const;

type Status = keyof typeof ERRORS;

function errors(...codes: readonly Status[]): Record<string, unknown> {
  return Object.fromEntries(codes.map((code) => [code, ERRORS[code]]));
}

const json = (description: string, schema: unknown): Record<string, unknown> => ({
  description,
  content: { 'application/json': { schema } },
});

const object = (properties: Record<string, unknown>): Record<string, unknown> => ({
  type: 'object',
  required: Object.keys(properties),
  properties,
});

const query = (name: string, description: string): Record<string, unknown> => ({
  name,
  in: 'query',
  required: false,
  schema: { type: 'string' },
  description,
});

const SIGNED_AT = query(
  't',
  'Nur bei unterschriebenen Meldungen: Zeitpunkt in Millisekunden seit 1970, Teil der Unterschrift.',
);

const REPORTING = [{}, { bearer: [] }, { proof: [] }];

const FROM_PAGE =
  'Nur aus der Seite heraus: verlangt einen Origin-Kopf mit bekanntem Namen und angemeldetes JSON.';

const EMPTY = { type: 'object', additionalProperties: false };

const EVENTS_PATH = {
  post: {
    operationId: 'reportEvents',
    summary: 'Ein Ereignis oder eine Liste von Ereignissen melden.',
    description:
      'Ohne gesetztes Kennwort ohne Anmeldung, sonst mit Bearer oder Unterschrift. Gedrosselt je Absender.',
    security: REPORTING,
    parameters: [SIGNED_AT],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            oneOf: [
              reference('AgentEvent'),
              { type: 'array', maxItems: 100, items: reference('AgentEvent') },
            ],
          },
        },
        'application/cloudevents+json': { schema: reference('CloudEvent') },
        'application/cloudevents-batch+json': {
          schema: { type: 'array', maxItems: 100, items: reference('CloudEvent') },
        },
      },
    },
    responses: {
      '202': json('Angenommen.', object({ accepted: { type: 'integer' } })),
      ...errors('400', '401', '403', '413', '415', '429'),
    },
  },
};

const HOOKS_PATH = {
  post: {
    operationId: 'reportHook',
    summary: 'Rohdaten eines Hooks; die Übersetzung geschieht im Server.',
    security: REPORTING,
    parameters: [
      { name: 'tool', in: 'path', required: true, schema: { enum: [...HOOK_TOOLS] } },
      query('event', 'Ereignisname, wenn das Werkzeug ihn nicht in den Daten mitschickt.'),
      query('session', 'Sitzungskennung, wenn sie in den Daten fehlt.'),
      SIGNED_AT,
    ],
    requestBody: {
      required: true,
      content: { 'application/json': { schema: { type: 'object' } } },
    },
    responses: {
      '200': json(
        'Verarbeitet. Die Antwort ist immer ein leeres Objekt, damit der Hook den Agenten nie beeinflusst.',
        EMPTY,
      ),
      ...errors('400', '401', '403', '404', '413', '415', '429'),
    },
  },
};

const READING = {
  '/v1/state': {
    get: {
      operationId: 'getState',
      summary: 'Momentaufnahme aller Agenten und offenen Fragen.',
      responses: {
        '200': json('Der Bestand.', {
          allOf: [reference('Snapshot'), object({ v: { const: PROTOCOL_VERSION } })],
        }),
        ...errors('403'),
      },
    },
  },
  '/v1/stream': {
    get: {
      operationId: 'streamState',
      summary: 'Server-Sent Events.',
      description:
        'Zuerst `snapshot` (Schema Snapshot), dann `upsert` (ein Agent), `remove` ({"id"}) und `asks` ({"asks": [AskNotice]}). Höchstens sechs Verbindungen je Gerät.',
      responses: {
        '200': {
          description: 'Der Datenstrom.',
          content: { 'text/event-stream': { schema: { type: 'string' } } },
        },
        ...errors('403', '503'),
      },
    },
  },
  '/v1/openapi.json': {
    get: {
      operationId: 'getOpenApi',
      summary: 'Dieses Dokument.',
      responses: {
        '200': json('OpenAPI 3.1.', { type: 'object' }),
        ...errors('403'),
      },
    },
  },
  '/healthz': {
    get: {
      operationId: 'getHealth',
      summary: 'Lebenszeichen mit Version und eingeschalteten Wegen.',
      responses: {
        '200': json(
          'Der Server läuft.',
          object({
            ok: { const: true },
            version: { type: 'string', description: 'Version des Pakets.' },
            auth: { type: 'array', items: { enum: ['bearer', 'proof'] } },
            answers: { type: 'boolean', description: 'Ist der Rückkanal eingeschaltet?' },
          }),
        ),
        ...errors('403'),
      },
    },
  },
};

const ASKING = {
  '/v1/asks/access': {
    get: {
      operationId: 'getAskAccess',
      summary: 'Ob der Rückkanal an ist und dieses Gerät gekoppelt ist.',
      responses: {
        '200': json(
          'Ohne Rückkanal immer {"enabled": false, "paired": false}.',
          object({ enabled: { type: 'boolean' }, paired: { type: 'boolean' } }),
        ),
        ...errors('403'),
      },
    },
  },
  '/v1/asks': {
    post: {
      operationId: 'ask',
      summary: 'Ein Hook fragt nach Freigabe und wartet auf die Antwort.',
      description: 'Nur mit Unterschrift; das Kennwort selbst wird hier nie angenommen.',
      security: [{ proof: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: reference('AskRequest') } },
      },
      responses: {
        '200': json('Ein gekoppeltes Gerät hat geantwortet.', reference('SignedVerdict')),
        '204': { description: 'Keine Antwort in der Frist; der Agent fragt im Terminal.' },
        ...errors('400', '401', '403', '404', '413', '415', '429'),
      },
    },
    get: {
      operationId: 'listAsks',
      summary: 'Die offenen Fragen mit Inhalt; nur für gekoppelte Geräte.',
      security: [{ device: [] }],
      responses: {
        '200': json(
          'Die offenen Fragen.',
          object({ asks: { type: 'array', items: reference('Ask') } }),
        ),
        ...errors('403', '404'),
      },
    },
  },
  '/v1/asks/pairing': {
    post: {
      operationId: 'beginPairing',
      summary: 'Ein Koppeln beginnen; der Code erscheint nur in der Ausgabe des Servers.',
      description: `${FROM_PAGE} Eine gemeinsame Drossel für alle Absender.`,
      responses: {
        '202': json('Ein neuer Code gilt zwei Minuten.', EMPTY),
        ...errors('403', '404', '415', '429'),
      },
    },
  },
  '/v1/asks/pairing/redeem': {
    post: {
      operationId: 'redeemPairing',
      summary: 'Den Code gegen einen Geräteschlüssel tauschen.',
      description: `${FROM_PAGE} Der Schlüssel kommt als Cookie coastlings_device.`,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['code'],
              properties: {
                code: { type: 'string', maxLength: 12 },
                label: { type: 'string', maxLength: 60 },
              },
            },
          },
        },
      },
      responses: {
        '200': json(
          'Gekoppelt; Set-Cookie trägt den Schlüssel.',
          object({ paired: { const: true } }),
        ),
        ...errors('400', '403', '404', '413', '415', '429'),
      },
    },
  },
  '/v1/asks/{id}/answer': {
    post: {
      operationId: 'answerAsk',
      summary: 'Eine offene Frage beantworten.',
      description: `${FROM_PAGE} Gedrosselt je Absender.`,
      security: [{ device: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', pattern: String.raw`^[\w-]{1,64}$` },
        },
      ],
      requestBody: {
        required: true,
        content: {
          'application/json': { schema: object({ verdict: { enum: ['allow', 'deny'] } }) },
        },
      },
      responses: {
        '200': json('Beantwortet.', object({ answered: { const: true } })),
        ...errors('400', '403', '404', '413', '415', '429'),
      },
    },
  },
  '/v1/asks/devices/revoke': {
    post: {
      operationId: 'revokeDevices',
      summary: 'Alle Geräte entkoppeln.',
      description: `${FROM_PAGE} Gedrosselt je Absender.`,
      security: [{ device: [] }],
      responses: {
        '200': json('Entkoppelt.', object({ revoked: { type: 'integer' } })),
        ...errors('403', '404', '415', '429'),
      },
    },
  },
};

export const OPENAPI_DOCUMENT = {
  openapi: '3.1.0',
  info: {
    title: 'Coastlings',
    version: String(PROTOCOL_VERSION),
    description: 'Agenten melden ihren Zustand; die Seite zeigt ihn als gemalte Szene.',
    license: { name: 'MIT', identifier: 'MIT' },
  },
  paths: {
    '/v1/events': EVENTS_PATH,
    '/v1/hooks/{tool}': HOOKS_PATH,
    ...READING,
    ...ASKING,
  },
  components: { securitySchemes: SECURITY_SCHEMES, schemas: SCHEMAS },
} as const;
