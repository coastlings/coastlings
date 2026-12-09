import { describe, expect, it } from 'vitest';

import type { AgentView } from '../src/protocol/world.ts';
import { Homeward } from '../src/web/sim/homeward.ts';

function agent(overrides: Partial<AgentView> = {}): AgentView {
  return {
    id: 'ada',
    name: 'Ada',
    parentId: null,
    source: 'test',
    project: null,
    state: 'idle',
    activity: null,
    label: null,
    certainty: 'reported',
    since: 0,
    lastSeen: 100,
    firstSeen: 0,
    asleep: false,
    ...overrides,
  };
}

describe('Nach Hause schicken', () => {
  it('bietet es nur an, wo es etwas bewirkt', () => {
    expect(Homeward.canSend(agent())).toBe(true);
    expect(Homeward.canSend(agent({ state: 'waiting' }))).toBe(true);
    expect(Homeward.canSend(agent({ state: 'working', asleep: true }))).toBe(true);
    expect(Homeward.canSend(agent({ state: 'working' }))).toBe(false);
    expect(Homeward.canSend(agent({ state: 'thinking' }))).toBe(false);
    expect(Homeward.canSend(agent({ state: 'gone' }))).toBe(false);
  });

  it('zeigt die Figur auf dem Heimweg, bis der Agent sich wieder meldet', () => {
    const homeward = new Homeward();
    expect(homeward.send(agent()).state).toBe('gone');
    expect(homeward.view(agent({ asleep: true }))).toMatchObject({
      state: 'gone',
      certainty: 'inferred',
    });
    expect(homeward.view(agent({ lastSeen: 200, state: 'working' })).state).toBe('working');
    expect(homeward.view(agent()).state).toBe('idle');
  });

  it('vergisst, wen der Server abgeräumt hat', () => {
    const homeward = new Homeward();
    homeward.send(agent());
    homeward.forget('ada');
    expect(homeward.view(agent()).state).toBe('idle');
    expect(homeward.view(agent({ id: 'emil' })).state).toBe('idle');
  });
});
