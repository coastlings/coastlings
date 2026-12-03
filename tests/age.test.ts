import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import type { AgentEvent } from '../src/protocol/event.ts';
import { createRandom } from '../src/protocol/names.ts';
import type { AgentView } from '../src/protocol/world.ts';
import { WorldStore } from '../src/protocol/world.ts';
import { buildCanes } from '../src/web/art/cane.ts';
import type { Outfit } from '../src/web/art/figures.ts';
import { buildFigure, FIGURE_HEIGHT, FIGURE_WIDTH, OUTFITS } from '../src/web/art/figures.ts';
import type { Sprite } from '../src/web/gfx/surface.ts';
import type { LifeStage } from '../src/web/model/age.ts';
import {
  bodyRow,
  headDropOf,
  lanternDropOf,
  LIFE_STAGES,
  lifeStageAt,
  lifeStageOf,
  specOf,
} from '../src/web/model/age.ts';
import { POSES, WALK_POSES } from '../src/web/model/poses.ts';
import { describe as describeAgent, stageWord } from '../src/web/render/labels.ts';
import { Wardrobe } from '../src/web/render/wardrobe.ts';
import { SCENES } from '../src/web/scene/index.ts';
import { handOf } from '../src/web/sim/behaviour.ts';
import { actorAt } from '../src/web/sim/pick.ts';
import { Troupe } from '../src/web/sim/troupe.ts';

const MINUTE = 60_000;
const STAGES: readonly LifeStage[] = LIFE_STAGES.map((spec) => spec.stage);

function agent(overrides: Partial<AgentView> = {}): AgentView {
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

function alpha(sprite: Sprite, x: number, y: number): number {
  return sprite.pixels[(y * sprite.width + x) * 4 + 3] ?? 0;
}

function isRowUsed(sprite: Sprite, y: number): boolean {
  return Array.from({ length: sprite.width }, (_, x) => alpha(sprite, x, y)).some((a) => a > 0);
}

function opaqueRows(sprite: Sprite): number[] {
  return Array.from({ length: sprite.height }, (_, y) => y).filter((y) => isRowUsed(sprite, y));
}

function heightOf(stage: LifeStage): number {
  const rows = opaqueRows(buildFigure('olive', stage).stand);
  return (rows.at(-1) ?? 0) - (rows[0] ?? 0) + 1;
}

function event(id: string, state: AgentEvent['state'], time: number): AgentEvent {
  return { id, time, source: 'test', agentId: 'a', state, certainty: 'reported' };
}

function colorsOf(sprite: Sprite): Set<string> {
  const colors = new Set<string>();
  for (let index = 0; index < sprite.pixels.length; index += 4) {
    if ((sprite.pixels[index + 3] ?? 0) > 0) {
      colors.add([...sprite.pixels.subarray(index, index + 3)].join(','));
    }
  }
  return colors;
}

/**
So sahen die Figuren aus, bevor sie altern konnten; Erwachsene müssen Pixel für Pixel gleich bleiben.
*/
const ADULT_HASHES: Readonly<Record<Outfit, string>> = {
  rust: 'e923f2d73e10623e',
  teal: 'e0ec4cee5d493ddb',
  olive: '734170896610f4f7',
  plum: '07e9ee352533765d',
  sun: '4c5d8a154a6862bd',
  maintenance: '17bc179e9b6fc237',
  rain: '9f844f899c47f1dc',
  fog: 'f80aae92d84341ee',
};

describe('Lebensalter', () => {
  it.each([
    [0, 'toddler'],
    [2 * MINUTE - 1, 'toddler'],
    [2 * MINUTE, 'child'],
    [6 * MINUTE, 'teen'],
    [15 * MINUTE, 'adult'],
    [45 * MINUTE, 'senior'],
    [90 * MINUTE - 1, 'senior'],
    [90 * MINUTE, 'elder'],
    [30 * 24 * 60 * MINUTE, 'elder'],
  ] as const)('ist nach %i ms %s', (age, stage) => {
    expect(lifeStageOf(age)).toBe(stage);
  });

  it('zählt ab dem ersten Mal, nicht ab dem letzten Zustandswechsel', () => {
    const seen = agent({ firstSeen: 1000, since: 50 * MINUTE });
    expect(lifeStageAt(seen, 1000 + 20 * MINUTE)).toBe('adult');
  });

  it('lässt Kleinkinder und Hochbetagte langsamer gehen, alle anderen gleich schnell', () => {
    expect(specOf('toddler').pace).toBe(0.75);
    expect(specOf('elder').pace).toBe(0.6);
    expect(
      ['child', 'teen', 'adult', 'senior'].map((stage) => specOf(stage as LifeStage).pace),
    ).toEqual([1, 1, 1, 1]);
  });
});

describe('Bau nach Alter', () => {
  it('lässt Erwachsene unverändert und die Füße aller auf dem Boden', () => {
    for (const pose of POSES) {
      for (let edge = 0; edge <= FIGURE_HEIGHT; edge += 1) {
        expect(bodyRow('adult', pose, edge)).toBe(edge);
        expect(bodyRow('senior', pose, edge)).toBe(edge);
      }
      for (const stage of STAGES) {
        expect(bodyRow(stage, pose, FIGURE_HEIGHT - 1)).toBe(FIGURE_HEIGHT - 1);
        for (let edge = 1; edge <= FIGURE_HEIGHT; edge += 1) {
          expect(bodyRow(stage, pose, edge)).toBeGreaterThanOrEqual(bodyRow(stage, pose, edge - 1));
        }
      }
    }
  });

  it('senkt den Kopf umso mehr, je kleiner die Figur ist, und bei Hochbetagten ein wenig', () => {
    const drops = STAGES.map((stage) => headDropOf(stage, 'stand'));
    expect(drops).toEqual([8, 5, 2, 0, 0, 1]);
    expect(headDropOf('toddler', 'sit')).toBeLessThan(headDropOf('toddler', 'stand'));
    expect(headDropOf('toddler', 'sit')).toBeGreaterThan(0);
  });

  it('lässt die Hand mit der Figur sinken und die Laterne nie unter den Boden', () => {
    expect(handOf('stand', 'toddler').y).toBeGreaterThan(handOf('stand').y);
    expect(handOf('sip', 'child').y).toBeGreaterThan(handOf('sip').y);
    expect(handOf('stand', 'adult')).toEqual(handOf('stand'));
    for (const stage of STAGES) {
      expect(lanternDropOf(stage)).toBeLessThanOrEqual(2);
      expect(lanternDropOf(stage)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('Figuren nach Alter', () => {
  it('zeichnet Erwachsene Pixel für Pixel wie bisher', () => {
    for (const outfit of OUTFITS) {
      const figure = buildFigure(outfit, 'adult');
      const hash = createHash('sha256');
      for (const pose of POSES) {
        hash.update(figure[pose].pixels);
      }
      expect(hash.digest('hex').slice(0, 16)).toBe(ADULT_HASHES[outfit]);
    }
  });

  it('macht Kleine deutlich kleiner: etwa 60, 75 und 90 Prozent', () => {
    const height = heightOf;
    const adult = height('adult');
    expect(height('toddler') / adult).toBeCloseTo(0.6, 1);
    expect(height('child') / adult).toBeCloseTo(0.75, 1);
    expect(height('teen') / adult).toBeCloseTo(0.9, 1);
    expect(height('elder')).toBe(adult - 1);
  });

  it('behält Größe und Boden in jedem Alter und jeder Haltung: nichts ragt unter die Füße', () => {
    for (const stage of STAGES) {
      for (const outfit of OUTFITS) {
        const figure = buildFigure(outfit, stage);
        const adult = buildFigure(outfit);
        for (const pose of POSES) {
          const sprite = figure[pose];
          expect([sprite.width, sprite.height]).toEqual([FIGURE_WIDTH, FIGURE_HEIGHT]);
          const lowest = opaqueRows(sprite).at(-1) ?? 0;
          expect(lowest).toBeLessThanOrEqual(
            Math.max(opaqueRows(adult[pose]).at(-1) ?? 0, FIGURE_HEIGHT - 2),
          );
          if (pose === 'stand' || pose.startsWith('walk-')) {
            expect(lowest).toBe(FIGURE_HEIGHT - 2);
          }
        }
      }
    }
  });

  it('lässt beim Gehen auch Kleine immer mit einem Fuß am Boden', () => {
    for (const stage of STAGES) {
      const figure = buildFigure('rust', stage);
      for (const pose of WALK_POSES) {
        let shoe = 0;
        for (let x = 0; x < FIGURE_WIDTH; x += 1) {
          shoe += alpha(figure[pose], x, FIGURE_HEIGHT - 2) > 0 ? 1 : 0;
        }
        expect(shoe).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('macht das Haar im Alter grau und dann weiß, auch unter der Kappe', () => {
    for (const outfit of ['olive', 'sun'] as const) {
      const adult = colorsOf(buildFigure(outfit, 'adult').stand);
      const senior = colorsOf(buildFigure(outfit, 'senior').stand);
      const elder = colorsOf(buildFigure(outfit, 'elder').stand);
      expect(senior).toContain('169,165,156');
      expect(elder).toContain('235,231,220');
      expect(adult).not.toContain('235,231,220');
    }
  });

  it('nimmt Kleinkindern den Rucksack ab', () => {
    expect(colorsOf(buildFigure('rust', 'adult').stand)).toContain('100,114,90');
    expect(colorsOf(buildFigure('rust', 'toddler').stand)).not.toContain('100,114,90');
  });

  it('gibt Hochbetagten einen Stock, der im Stehen, Gehen und Sitzen bis zum Boden reicht', () => {
    const canes = buildCanes();
    for (const pose of ['stand', 'sit', 'sip', ...WALK_POSES] as const) {
      const cane = canes[pose];
      expect(cane).toBeDefined();
      if (cane !== undefined) {
        expect(opaqueRows(cane).at(-1)).toBe(FIGURE_HEIGHT - 2);
      }
    }
    expect(canes['climb-0']).toBeUndefined();
  });
});

describe('Alternde Figuren auf der Bühne', () => {
  const [scene] = SCENES;

  it('altert mit der Uhr des Servers und nennt das Alter fürs Kärtchen', () => {
    const troupe = new Troupe(scene, createRandom(1));
    troupe.upsert(agent({ firstSeen: 0, lastSeen: 30_000 }), 0);
    const [actor] = troupe.actors;
    expect(actor?.stage).toBe('toddler');
    troupe.setClock(50 * MINUTE);
    expect(actor?.stage).toBe('senior');
    expect(stageWord('senior')).toBe('älter');
    expect(STAGES.map((stage) => stageWord(stage))).toEqual([
      'Kleinkind',
      'Kind',
      'jugendlich',
      'erwachsen',
      'älter',
      'hochbetagt',
    ]);
    expect(describeAgent(agent())).toBe('ruht');
  });

  it('lässt Hochbetagte und Kleinkinder langsamer laufen, gleich weit bei gleicher Zeit', () => {
    const walked = (firstSeen: number): number => {
      const troupe = new Troupe(scene, createRandom(9));
      troupe.upsert(agent({ state: 'waiting', firstSeen, lastSeen: 100 * MINUTE }), 0);
      troupe.setClock(100 * MINUTE);
      for (let time = 0; time < 8000; time += 100) {
        troupe.step(0.1, time);
      }
      return troupe.actors[0]?.distance ?? 0;
    };
    const adult = walked(100 * MINUTE - 20 * MINUTE);
    expect(walked(0) / adult).toBeCloseTo(0.6, 1);
    expect(walked(100 * MINUTE) / adult).toBeCloseTo(0.75, 1);
  });

  it('trifft Kleine nur, wo sie auch sind', () => {
    const troupe = new Troupe(scene, createRandom(2));
    troupe.upsert(agent({ firstSeen: 0, lastSeen: 0 }), 0);
    const [actor] = troupe.actors;
    if (actor === undefined) {
      throw new Error('Keine Figur');
    }
    expect(actorAt(troupe.actors, { x: actor.x, y: actor.y - 15 })).toBe(actor);
    expect(actorAt(troupe.actors, { x: actor.x, y: actor.y - 25 })).toBeUndefined();
  });

  it('baut jede Figur je Gewand und Alter nur einmal', () => {
    const wardrobe = new Wardrobe();
    const troupe = new Troupe(scene, createRandom(3));
    troupe.upsert(agent({ firstSeen: 0, lastSeen: 0 }), 0);
    const [actor] = troupe.actors;
    if (actor === undefined) {
      throw new Error('Keine Figur');
    }
    const young = wardrobe.figureOf(actor);
    expect(wardrobe.figureOf(actor)).toBe(young);
    expect(wardrobe.caneOf(actor, 'stand')).toBeUndefined();
    troupe.setClock(100 * MINUTE);
    expect(wardrobe.figureOf(actor)).not.toBe(young);
    expect(wardrobe.caneOf(actor, 'stand')).toBeDefined();
  });
});

describe('Erstes Erscheinen', () => {
  it('merkt sich, wann der Agent zuerst kam — auch über Zustandswechsel und Dösen hinweg', () => {
    const world = new WorldStore({ busySilenceMs: 1000 });
    world.apply(event('e1', 'working', 0), 10);
    world.apply(event('e2', 'thinking', 1), 500);
    world.apply(event('e3', 'working', 2), 900);
    world.tick(5000);
    const [seen] = world.snapshot();
    expect(seen).toMatchObject({ firstSeen: 10, since: 900, lastSeen: 900, asleep: true });
  });
});
