import { describe, expect, it } from 'vitest';

import type { AgentView } from '../src/protocol/world.ts';
import { createServerClock } from '../src/web/app/clock.ts';
import { displayName, labelOf, sourceColor } from '../src/web/render/labels.ts';
import { actorAt, sinceText, waitingAgents } from '../src/web/sim/pick.ts';
import type { Actor } from '../src/web/sim/troupe.ts';

function agent(overrides: Partial<AgentView>): AgentView {
  return {
    id: 'a',
    name: 'Ada',
    parentId: null,
    source: 'test',
    project: null,
    state: 'idle',
    activity: null,
    label: null,
    certainty: 'reported',
    since: 0,
    lastSeen: 0,
    firstSeen: 0,
    asleep: false,
    ...overrides,
  };
}

function actor(id: string, x: number, y: number, overrides: Partial<Actor> = {}): Actor {
  return {
    id,
    offset: 0,
    agent: agent({ id }),
    stage: 'adult',
    x,
    y,
    facing: 1,
    moving: false,
    distance: 0,
    activity: null,
    chosenFor: '',
    spot: null,
    arrivedAt: 0,
    lift: 0,
    departed: false,
    target: { x, y },
    route: [],
    watching: null,
    wish: null,
    wishUntil: 0,
    pauseUntil: 0,
    trailing: false,
    farewell: 'none',
    ...overrides,
  };
}

describe('Wer wartet', () => {
  it('nennt nur, wer wirklich auf den Menschen wartet, und den am längsten Wartenden zuerst', () => {
    const waiting = waitingAgents([
      agent({ id: 'a', state: 'working' }),
      agent({ id: 'b', state: 'waiting', since: 500 }),
      agent({ id: 'c', state: 'waiting', since: 100 }),
      agent({ id: 'd', state: 'blocked' }),
      agent({ id: 'e', state: 'waiting', asleep: true }),
    ]);
    expect(waiting.map((entry) => entry.id)).toEqual(['c', 'b']);
  });
});

describe('Figur unter dem Zeiger', () => {
  const ada = actor('ada', 100, 300);

  it('trifft die Figur von den Füßen bis über den Kopf, mit etwas Spielraum', () => {
    expect(actorAt([ada], { x: 100, y: 290 })?.id).toBe('ada');
    expect(actorAt([ada], { x: 108, y: 276 })?.id).toBe('ada');
    expect(actorAt([ada], { x: 100, y: 303 })?.id).toBe('ada');
    expect(actorAt([ada], { x: 112, y: 290 })).toBeUndefined();
    expect(actorAt([ada], { x: 100, y: 268 })).toBeUndefined();
    expect(actorAt([ada], { x: 100, y: 310 })).toBeUndefined();
  });

  it('nimmt von zweien hintereinander die vordere', () => {
    const behind = actor('emil', 102, 292);
    expect(actorAt([behind, ada], { x: 101, y: 285 })?.id).toBe('ada');
  });

  it('folgt einer Figur am Turm nach oben und übergeht, wer gegangen ist', () => {
    const climber = actor('ole', 200, 220, { lift: 80 });
    expect(actorAt([climber], { x: 200, y: 130 })?.id).toBe('ole');
    expect(actorAt([climber], { x: 200, y: 215 })).toBeUndefined();
    expect(
      actorAt([actor('weg', 100, 300, { departed: true })], { x: 100, y: 290 }),
    ).toBeUndefined();
  });
});

describe('Seit wann', () => {
  it.each([
    [0, 'gerade eben'],
    [59_000, 'gerade eben'],
    [60_000, 'seit 1 Minute'],
    [5 * 60_000, 'seit 5 Minuten'],
    [60 * 60_000, 'seit 1 Stunde'],
    [3 * 60 * 60_000, 'seit 3 Stunden'],
    [-5000, 'gerade eben'],
  ])('sagt nach %i ms „%s“', (elapsed, expected) => {
    expect(sinceText(1000, 1000 + elapsed)).toBe(expected);
  });
});

describe('Uhr des Servers', () => {
  it('rechnet mit dem Abstand zur Uhr des Servers, sobald er ihn nennt', () => {
    const local = { now: 10_000 };
    const clock = createServerClock(() => local.now);
    expect(clock.now()).toBe(10_000);
    clock.sync(70_000);
    local.now = 10_500;
    expect(clock.now()).toBe(70_500);
    expect(sinceText(10_500, clock.now())).toBe('seit 1 Minute');
  });
});

describe('Name mit Projekt', () => {
  it.each([
    ['BC', 'BC Ada'],
    ['cl', 'CL Ada'],
    ['laden', 'LAD Ada'],
    ['coastlings', 'COA Ada'],
    ['Wiki', 'WIKI Ada'],
    ['  ', 'Ada'],
    [null, 'Ada'],
  ])('stellt bei Projekt %o den Namen als „%s“ dar', (project, expected) => {
    expect(displayName(agent({ project }))).toBe(expected);
  });
});

describe('Schriftfarbe nach Werkzeug', () => {
  it('gibt jedem bekannten Werkzeug eine eigene, helle Farbe und allen anderen die übliche', () => {
    const tools = ['claude-code', 'codex', 'gemini', 'copilot', 'cursor'];
    const colors = tools.map((tool) => sourceColor(tool));
    expect(new Set(colors).size).toBe(tools.length);
    expect(sourceColor('claude-code')).toBe('#f6a35c');
    for (const color of [...colors, sourceColor('vorschau')]) {
      const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) =>
        Number.parseInt(color.slice(at, at + 2), 16),
      );
      expect(0.299 * red + 0.587 * green + 0.114 * blue).toBeGreaterThan(150);
    }
    expect(sourceColor('vorschau')).toBe('#f0ecdf');
    expect(sourceColor('constructor')).toBe('#f0ecdf');
  });
});

describe('Namensschild', () => {
  it('kürzt lange Namen so, dass Schild und Schrift dieselbe Länge haben', () => {
    const helper = agent({ name: 'general-purpose', project: 'BC' });
    expect(labelOf(helper)).toBe('BC general-p');
    expect(labelOf(helper)).toHaveLength(12);
    expect(labelOf(agent({ name: 'Ole', project: 'BC' }))).toBe('BC Ole');
  });

  it('gibt Helfern kein eigenes Schild; sie stehen beim Auftraggeber', () => {
    expect(labelOf(agent({ name: 'Explore', project: 'BC', parentId: 'ole' }))).toBe('');
  });
});
