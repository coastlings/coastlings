import { describe, expect, it } from 'vitest';

import type { AgentEvent } from '../src/protocol/event.ts';
import { WorldStore } from '../src/protocol/world.ts';

const ids = (function* (): Generator<string, never> {
  for (let counter = 1; ; counter += 1) {
    yield `e${counter}`;
  }
})();

function event(overrides: Partial<AgentEvent> = {}): AgentEvent {
  return {
    id: ids.next().value,
    time: 0,
    source: 'test',
    agentId: 'a',
    state: 'working',
    certainty: 'reported',
    ...overrides,
  };
}

const options = {
  busySilenceMs: 1000,
  restSilenceMs: 2000,
  forgetAfterMs: 5000,
  doneLingerMs: 500,
  goneLingerMs: 300,
};

describe('WorldStore', () => {
  it('legt einen Agenten an und gibt ihm einen Namen', () => {
    const world = new WorldStore();
    const changes = world.apply(event({ activity: 'edit' }), 10);
    expect(changes).toHaveLength(1);
    const agent = world.snapshot()[0];
    expect(agent).toMatchObject({ id: 'a', state: 'working', activity: 'edit', since: 10 });
    expect(agent?.name).not.toBe('');
  });

  it('verwirft doppelt zugestellte Ereignisse', () => {
    const world = new WorldStore();
    const first = event();
    expect(world.apply(first, 0)).toHaveLength(1);
    expect(world.apply(first, 5)).toHaveLength(0);
  });

  it('verwirft Ereignisse, die älter sind als das zuletzt angenommene', () => {
    const world = new WorldStore();
    world.apply(event({ time: 100, state: 'working' }), 100);
    expect(world.apply(event({ time: 50, state: 'idle' }), 110)).toHaveLength(0);
    expect(world.snapshot()[0]?.state).toBe('working');
  });

  it('setzt „seit“ nur bei einem echten Zustandswechsel neu', () => {
    const world = new WorldStore();
    world.apply(event({ time: 1 }), 100);
    world.apply(event({ time: 2 }), 200);
    expect(world.snapshot()[0]?.since).toBe(100);
    world.apply(event({ time: 3, state: 'thinking' }), 300);
    expect(world.snapshot()[0]?.since).toBe(300);
  });

  it('lässt Schweigende eindösen und markiert das als geschlossen', () => {
    const world = new WorldStore(options);
    world.apply(event(), 0);
    expect(world.tick(999)).toHaveLength(0);
    const changes = world.tick(1000);
    expect(changes).toHaveLength(1);
    expect(world.snapshot()[0]).toMatchObject({ asleep: true, certainty: 'inferred' });
  });

  it('weckt beim nächsten Ereignis wieder auf', () => {
    const world = new WorldStore(options);
    world.apply(event({ time: 1 }), 0);
    world.tick(1500);
    world.apply(event({ time: 2 }), 1600);
    expect(world.snapshot()[0]).toMatchObject({ asleep: false, certainty: 'reported' });
  });

  it('döst nicht weg, wer auf den Menschen wartet', () => {
    const world = new WorldStore(options);
    world.apply(event({ state: 'waiting' }), 0);
    expect(world.tick(4000)).toHaveLength(0);
    expect(world.snapshot()[0]?.asleep).toBe(false);
  });

  it('macht aus „fertig“ nach einer Weile „ruht“', () => {
    const world = new WorldStore(options);
    world.apply(event({ state: 'done' }), 0);
    world.tick(500);
    expect(world.snapshot()[0]).toMatchObject({ state: 'idle', certainty: 'inferred' });
  });

  it('schickt lange Verschollene nach Hause und räumt sie dann ab', () => {
    const world = new WorldStore(options);
    world.apply(event(), 0);
    world.tick(5000);
    expect(world.snapshot()[0]?.state).toBe('gone');
    expect(world.tick(5300)).toEqual([{ kind: 'remove', id: 'a' }]);
    expect(world.snapshot()).toHaveLength(0);
  });

  it('lässt Wartende länger stehen als Ruhende', () => {
    const world = new WorldStore({ ...options, waitingForgetAfterMs: 9000 });
    world.apply(event({ agentId: 'w', state: 'waiting' }), 0);
    world.apply(event({ agentId: 'r', state: 'idle' }), 0);
    world.tick(5000);
    expect(world.snapshot().map((agent) => [agent.id, agent.state])).toEqual([
      ['w', 'waiting'],
      ['r', 'gone'],
    ]);
    world.tick(9000);
    expect(world.snapshot().find((agent) => agent.id === 'w')?.state).toBe('gone');
  });

  it('erkennt Zurückgekehrte wieder: die Figur behält ihr Alter, aber nicht ewig', () => {
    const world = new WorldStore(options);
    world.apply(event({ agentId: 'z' }), 100);
    world.tick(5100);
    world.tick(5400);
    expect(world.snapshot()).toHaveLength(0);
    world.apply(event({ agentId: 'z' }), 6000);
    expect(world.snapshot()[0]).toMatchObject({ firstSeen: 100, since: 6000 });

    world.tick(11_000);
    world.tick(11_300);
    const muchLater = 11_300 + 45 * 60 * 1000;
    world.apply(event({ agentId: 'z' }), muchLater);
    expect(world.snapshot()[0]?.firstSeen).toBe(muchLater);
  });

  it('legt für ein Abschiedsereignis keinen neuen Agenten an', () => {
    const world = new WorldStore();
    expect(world.apply(event({ state: 'gone' }), 0)).toHaveLength(0);
  });

  it('nimmt nicht mehr Agenten auf als erlaubt', () => {
    const world = new WorldStore({ maxAgents: 2 });
    world.apply(event({ agentId: 'a' }), 0);
    world.apply(event({ agentId: 'b' }), 0);
    expect(world.apply(event({ agentId: 'c' }), 0)).toHaveLength(0);
    expect(world.snapshot()).toHaveLength(2);
  });

  it('vergisst alte Ereigniskennungen, damit der Speicher begrenzt bleibt', () => {
    const world = new WorldStore({ rememberedEventIds: 2 });
    const first = event({ time: 1 });
    world.apply(first, 0);
    world.apply(event({ time: 2 }), 0);
    world.apply(event({ time: 3 }), 0);
    // Die erste Kennung ist verdrängt; als altes Ereignis fällt es trotzdem an der Zeitprüfung durch.
    expect(world.apply(first, 0)).toHaveLength(0);
  });

  it('zählt einen Unteragenten zum Projekt seiner Sitzung, auch aus einem eigenen Arbeitsordner', () => {
    const world = new WorldStore();
    world.apply(event({ agentId: 's1', project: 'BC' }), 0);
    const [created] = world.apply(
      event({ agentId: 's1/h1', parentId: 's1', project: 'agent-aaa8096c' }),
      1,
    );
    expect(created?.kind === 'upsert' && created.agent.project).toBe('BC');
    const [updated] = world.apply(
      event({ agentId: 's1/h1', parentId: 's1', project: 'agent-aaa8096c', state: 'done' }),
      2,
    );
    expect(updated?.kind === 'upsert' && updated.agent.project).toBe('BC');
  });

  it('lässt einem Unteragenten sein eigenes Projekt, wenn die Sitzung unbekannt ist oder keines hat', () => {
    const world = new WorldStore();
    const [orphan] = world.apply(event({ agentId: 'x/h', parentId: 'x', project: 'eigen' }), 0);
    expect(orphan?.kind === 'upsert' && orphan.agent.project).toBe('eigen');
    world.apply(event({ agentId: 's2' }), 0);
    const [child] = world.apply(event({ agentId: 's2/h', parentId: 's2', project: 'eigen' }), 1);
    expect(child?.kind === 'upsert' && child.agent.project).toBe('eigen');
  });
});
