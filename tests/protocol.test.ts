import { Ajv2020 } from 'ajv/dist/2020.js';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CLOUD_EVENT_TYPE, unwrapCloudEvent } from '../src/protocol/cloudevents.ts';
import {
  ACTIVITIES,
  AGENT_STATES,
  CERTAINTIES,
  LIMITS,
  parseEvent,
} from '../src/protocol/event.ts';
import { OPENAPI_DOCUMENT } from '../src/protocol/openapi.ts';
import { EVENT_SCHEMA } from '../src/protocol/openapi-schemas.ts';
import { HOOK_TOOLS } from '../src/protocol/tools.ts';

const context = { now: 1_000_000, newId: (): string => 'neu' };

const ajv = new Ajv2020({ strict: false, validateFormats: false });
const isValidEvent = ajv.compile(EVENT_SCHEMA);

describe('CloudEvents', () => {
  const envelope = {
    specversion: '1.0',
    id: 'ce-1',
    source: '/agenten/ada',
    type: CLOUD_EVENT_TYPE,
    time: '1970-01-01T00:10:00Z',
    data: { agentId: 'a', state: 'working', activity: 'edit' },
  };

  it('packt den Umschlag aus und übernimmt Kennung, Quelle und Zeit', () => {
    const unwrapped = unwrapCloudEvent(envelope);
    if (!unwrapped.ok) {
      throw new Error(unwrapped.error);
    }
    const parsed = parseEvent(unwrapped.event, context);
    expect(parsed).toEqual({
      ok: true,
      event: {
        id: 'ce-1',
        time: 600_000,
        source: '/agenten/ada',
        agentId: 'a',
        state: 'working',
        activity: 'edit',
        certainty: 'reported',
      },
    });
  });

  it.each([
    ['kein Objekt', 'x'],
    ['falsche Version', { ...envelope, specversion: '0.3' }],
    ['fremder Typ', { ...envelope, type: 'com.example.other' }],
    ['ohne Kennung', { ...envelope, id: undefined }],
    ['ohne Daten', { ...envelope, data: 'x' }],
  ])('weist ab: %s', (_name, input) => {
    expect(unwrapCloudEvent(input).ok).toBe(false);
  });
});

describe('Ereignisprüfung und Schema', () => {
  const stateArbitrary = fc.constantFrom(...AGENT_STATES);
  const validEvent = fc.record(
    {
      agentId: fc.stringMatching(/^[a-z0-9]{1,40}$/u),
      state: stateArbitrary,
      agentName: fc.stringMatching(/^[A-Za-z]{1,20}$/u),
      activity: fc.constantFrom(...ACTIVITIES),
      certainty: fc.constantFrom(...CERTAINTIES),
      label: fc.stringMatching(/^[A-Za-z]{1,30}$/u),
      project: fc.stringMatching(/^[a-z]{1,20}$/u),
      time: fc.integer({ min: 1, max: 999_999 }),
    },
    { requiredKeys: ['agentId', 'state'] },
  );

  it('nimmt an, was das Schema beschreibt', () => {
    fc.assert(
      fc.property(validEvent, (input) => {
        expect(isValidEvent(input)).toBe(true);
        expect(parseEvent(input, context).ok).toBe(true);
      }),
    );
  });

  it('lehnt mit dem Schema zusammen ab, wenn Pflichtangaben fehlen oder falsch sind', () => {
    for (const input of [
      {},
      { agentId: 'a' },
      { state: 'idle' },
      { agentId: 'a', state: 'tanzt' },
      { agentId: '', state: 'idle' },
    ]) {
      expect(isValidEvent(input)).toBe(false);
      expect(parseEvent(input, context).ok).toBe(false);
    }
  });

  it('stürzt bei beliebigem Unsinn nie ab und hält immer die Längengrenzen ein', () => {
    fc.assert(
      fc.property(fc.anything(), (input) => {
        const result = parseEvent(input, context);
        if (!result.ok) {
          return;
        }

        expect(result.event.agentId.length).toBeLessThanOrEqual(LIMITS.id);
        expect((result.event.label ?? '').length).toBeLessThanOrEqual(LIMITS.label);
        expect(AGENT_STATES).toContain(result.event.state);
        expect(result.event.time).toBeLessThanOrEqual(context.now);
      }),
    );
  });

  it('entfernt Steuerzeichen aus jedem angenommenen Text', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (agentId, label) => {
        const result = parseEvent({ agentId, state: 'idle', label }, context);
        if (!result.ok) {
          return;
        }

        expect(result.event.agentId).not.toMatch(/\p{Cc}/u);
        expect(result.event.label ?? '').not.toMatch(/\p{Cc}/u);
      }),
    );
  });
});

describe('OpenAPI-Dokument', () => {
  it('ist ein gültiges OpenAPI-3.1-Gerüst mit allen Wegen der Schnittstelle', () => {
    expect(OPENAPI_DOCUMENT.openapi).toBe('3.1.0');
    expect(Object.keys(OPENAPI_DOCUMENT.paths).toSorted((a, b) => a.localeCompare(b))).toEqual([
      '/healthz',
      '/v1/asks',
      '/v1/asks/{id}/answer',
      '/v1/asks/access',
      '/v1/asks/devices/revoke',
      '/v1/asks/pairing',
      '/v1/asks/pairing/redeem',
      '/v1/events',
      '/v1/hooks/{tool}',
      '/v1/openapi.json',
      '/v1/state',
      '/v1/stream',
    ]);
  });

  it('löst jeden Verweis auf ein Schema auf', () => {
    const text = JSON.stringify(OPENAPI_DOCUMENT);
    const names = Object.keys(OPENAPI_DOCUMENT.components.schemas);
    for (const match of text.matchAll(/#\/components\/schemas\/(\w+)/gu)) {
      expect(names).toContain(match[1]);
    }
  });

  it('führt dieselben Zustände wie die Prüfung', () => {
    expect(EVENT_SCHEMA.properties.state.enum).toEqual([...AGENT_STATES]);
    expect(EVENT_SCHEMA.properties.activity.enum).toEqual([...ACTIVITIES]);
  });

  it('kennt dieselben Werkzeuge wie der Übersetzer', () => {
    expect(OPENAPI_DOCUMENT.paths['/v1/hooks/{tool}'].post.parameters).toContainEqual({
      name: 'tool',
      in: 'path',
      required: true,
      schema: { enum: [...HOOK_TOOLS] },
    });
  });

  it('beschreibt beide Arten der Anmeldung samt dem, was unterschrieben wird', () => {
    const { bearer, proof } = OPENAPI_DOCUMENT.components.securitySchemes;
    expect(bearer.scheme).toBe('bearer');
    expect(proof.scheme).toBe('Coastlings-Proof');
    for (const domain of ['coastlings/v1/report', 'coastlings/v1/ask']) {
      expect(proof.description).toContain(domain);
    }
    expect(JSON.stringify(OPENAPI_DOCUMENT)).toContain('coastlings/v1/verdict');
  });
});
