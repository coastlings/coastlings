import { describe, expect, it } from 'vitest';

import { parseEvent } from '../src/protocol/event.ts';

const context = { now: 1_000_000, newId: (): string => 'neu' };

describe('parseEvent', () => {
  it('kommt mit dem Nötigsten aus und füllt den Rest auf', () => {
    const result = parseEvent({ agentId: 'a', state: 'thinking' }, context);
    expect(result).toEqual({
      ok: true,
      event: {
        id: 'neu',
        time: 1_000_000,
        source: 'unbekannt',
        agentId: 'a',
        state: 'thinking',
        certainty: 'reported',
      },
    });
  });

  it('übernimmt alle bekannten Felder', () => {
    const result = parseEvent(
      {
        v: 1,
        id: 'e1',
        time: '1970-01-01T00:10:00.000Z',
        source: 'claude-code',
        agentId: 'a',
        agentName: 'Ada',
        parentId: 'p',
        state: 'working',
        activity: 'edit',
        label: 'Edit',
        project: 'laden',
        certainty: 'inferred',
      },
      context,
    );
    expect(result.ok && result.event).toEqual({
      id: 'e1',
      time: 600_000,
      source: 'claude-code',
      agentId: 'a',
      agentName: 'Ada',
      parentId: 'p',
      state: 'working',
      activity: 'edit',
      label: 'Edit',
      project: 'laden',
      certainty: 'inferred',
    });
  });

  it.each([
    ['kein Objekt', 'text'],
    ['Liste', []],
    ['ohne agentId', { state: 'idle' }],
    ['leere agentId', { agentId: ' '.repeat(3), state: 'idle' }],
    ['unbekannter Zustand', { agentId: 'a', state: 'tanzt' }],
    ['fremde Version', { v: 2, agentId: 'a', state: 'idle' }],
  ])('weist ab: %s', (_name, input) => {
    expect(parseEvent(input, context).ok).toBe(false);
  });

  it('ignoriert unbekannte Felder und nimmt eine Tätigkeit nur beim Arbeiten an', () => {
    const result = parseEvent(
      { agentId: 'a', state: 'idle', activity: 'edit', prompt: 'geheim', toolInput: { x: 1 } },
      context,
    );
    expect(result.ok && result.event).toEqual({
      id: 'neu',
      time: 1_000_000,
      source: 'unbekannt',
      agentId: 'a',
      state: 'idle',
      certainty: 'reported',
    });
  });

  it('säubert und kürzt Texte', () => {
    const result = parseEvent(
      { agentId: 'a', state: 'working', label: `  Zeile\n\tzwei ${'x'.repeat(200)}` },
      context,
    );
    expect(result.ok && result.event.label).toMatch(/^Zeile zwei x+$/u);
    expect(result.ok && result.event.label?.length).toBe(80);
  });

  it('traut keiner Uhr, die weit vorgeht oder Unsinn meldet', () => {
    const future = parseEvent({ agentId: 'a', state: 'idle', time: 9_000_000 }, context);
    const junk = parseEvent({ agentId: 'a', state: 'idle', time: 'gestern' }, context);
    expect(future.ok && future.event.time).toBe(1_000_000);
    expect(junk.ok && junk.event.time).toBe(1_000_000);
  });

  it('lässt keinen Agenten sein eigener Auftraggeber sein', () => {
    const result = parseEvent({ agentId: 'a', parentId: 'a', state: 'idle' }, context);
    expect(result.ok && 'parentId' in result.event).toBe(false);
  });
});
