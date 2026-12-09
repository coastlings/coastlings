import { describe, expect, it } from 'vitest';

import { createRandom } from '../src/protocol/names.ts';
import { HAPPENING_ART } from '../src/web/art/happenings/index.ts';
import { THEMES } from '../src/web/art/themes.ts';
import { Surface } from '../src/web/gfx/surface.ts';
import type { DayTime } from '../src/web/model/day-time.ts';
import { DAY_TIMES } from '../src/web/model/day-time.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../src/web/model/geometry.ts';
import type { Happening, Play } from '../src/web/model/happening.ts';
import { pointAlong } from '../src/web/model/happening.ts';
import { compose, Stage } from '../src/web/render/stage.ts';
import { SCENES } from '../src/web/scene/index.ts';
import type { Scene } from '../src/web/scene/types.ts';
import {
  canHappen,
  createPlay,
  depthOf,
  eligibleHappenings,
  findHappening,
  HAPPENINGS,
  playAt,
  WorldLife,
} from '../src/web/sim/happenings.ts';

const [LIGHTHOUSE, MEADOW = LIGHTHOUSE] = SCENES;
const COMBINATIONS = SCENES.flatMap((scene) =>
  DAY_TIMES.map((dayTime) => [scene, dayTime] as const),
);

function happening(id: string): Happening {
  const found = findHappening(id);
  if (found === undefined) {
    throw new Error(`Ereignis ${id} fehlt im Katalog.`);
  }
  return found;
}

/**
Zeichnet alle Schichten eines Ereignisses auf eine leere Fläche und zählt, was dabei sichtbar wird.
*/
function paintedPixels(play: Play, scene: Scene, dayTime: DayTime): number {
  const surface = new Surface(STAGE_WIDTH, STAGE_HEIGHT);
  const art = HAPPENING_ART[play.happening.drawing];
  for (const layer of ['behind', 'amid', 'over'] as const) {
    art?.[layer]?.({ surface, play, scene, theme: THEMES[dayTime] });
  }
  let painted = 0;
  for (let offset = 3; offset < surface.data.length; offset += 4) {
    if ((surface.data[offset] ?? 0) > 0) {
      painted += 1;
    }
  }
  return painted;
}

interface Run {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly from: { readonly x: number; readonly y: number };
}

/**
Lässt die Welt laufen und schreibt mit, welches Ereignis wann begann und endete.
*/
function record(life: WorldLife, seconds: number): Run[] {
  const delta = 0.1;
  const runs: Run[] = [];
  let open: { id: string; startedAt: number; from: { x: number; y: number } } | null = null;
  for (let time = 0; time < seconds; time += delta) {
    life.step(delta);
    const current = life.current;
    if (open !== null && current?.happening.id !== open.id) {
      runs.push({ ...open, endedAt: time });
      open = null;
    }
    if (open === null && current !== null) {
      open = { id: current.happening.id, startedAt: time, from: current.from };
    }
  }
  return runs;
}

describe('Katalog der Weltereignisse', () => {
  it('hat genau zweihundert Einträge mit eindeutigen Kennungen', () => {
    expect(HAPPENINGS).toHaveLength(200);
    expect(new Set(HAPPENINGS.map((entry) => entry.id)).size).toBe(200);
    for (const entry of HAPPENINGS) {
      expect(entry.id).toMatch(/^[a-z]+(?:-[a-z]+)*$/u);
      expect(entry.title.length).toBeGreaterThan(10);
      expect(entry.when.length).toBeGreaterThan(0);
      expect(entry.seconds).toBeGreaterThan(0);
    }
  });

  it('hat für jedes Ereignis eine Zeichnung und keine Zeichnung ohne Ereignis', () => {
    const drawings = new Set(HAPPENINGS.map((entry) => entry.drawing));
    expect(drawings.size).toBe(200);
    for (const drawing of drawings) {
      expect(HAPPENING_ART[drawing], drawing).toBeDefined();
    }
    expect(Object.keys(HAPPENING_ART).filter((name) => !drawings.has(name))).toEqual([]);
  });

  it.each(COMBINATIONS)('bietet in %o mindestens 25 passende Ereignisse', (scene, dayTime) => {
    expect(eligibleHappenings(scene, dayTime).length).toBeGreaterThanOrEqual(25);
  });

  it('zeigt Meer nur am Leuchtturm', () => {
    expect(canHappen(happening('steamer'), LIGHTHOUSE, 'tag')).toBe(true);
    expect(canHappen(happening('steamer'), MEADOW, 'tag')).toBe(false);
    expect(canHappen(happening('shooting-star'), LIGHTHOUSE, 'tag')).toBe(false);
  });
});

describe('Zeichnungen der Weltereignisse', () => {
  const cases = HAPPENINGS.flatMap((entry) =>
    COMBINATIONS.filter(([scene, dayTime]) => canHappen(entry, scene, dayTime)).map(
      ([scene, dayTime]) => [entry.id, scene, dayTime] as const,
    ),
  );

  it.each(cases)('%s zeichnet in %o etwas, ohne zu scheitern', (id, scene, dayTime) => {
    for (const seed of [1, 2]) {
      const play = createPlay(happening(id), scene, createRandom(seed));
      expect(paintedPixels(playAt(play, 0.5), scene, dayTime)).toBeGreaterThan(0);
      expect(() => paintedPixels(playAt(play, 0), scene, dayTime)).not.toThrow();
      expect(() => paintedPixels(playAt(play, 1), scene, dayTime)).not.toThrow();
    }
  });

  it('kommt auf die Bühne, aber nicht im Ruhemodus', () => {
    const stage = new Stage(LIGHTHOUSE, THEMES.tag, 1);
    const play = playAt(createPlay(happening('hot-air-balloon'), LIGHTHOUSE, createRandom(3)), 0.5);
    const plain = compose(stage, [], { timeMs: 1000, showNames: false, calm: false });
    const lively = compose(stage, [], {
      timeMs: 1000,
      showNames: false,
      calm: false,
      happening: play,
    });
    const calm = compose(stage, [], { timeMs: 1000, showNames: false, calm: true });
    const calmWith = compose(stage, [], {
      timeMs: 1000,
      showNames: false,
      calm: true,
      happening: play,
    });
    expect(lively.data).not.toEqual(plain.data);
    expect(calmWith.data).toEqual(calm.data);
  });

  it('sortiert Ereignisse am Boden und am Baum in die Tiefe ein', () => {
    const groundPlay = createPlay(happening('hedgehog'), LIGHTHOUSE, createRandom(5));
    const stage = new Stage(LIGHTHOUSE, THEMES.nacht, 1);
    for (const id of ['hedgehog', 'squirrel-climb', 'fish-jump', 'shower-rainbow']) {
      const play = playAt(createPlay(happening(id), LIGHTHOUSE, createRandom(8)), 0.5);
      expect(() =>
        compose(stage, [], { timeMs: 0, showNames: false, calm: false, happening: play }),
      ).not.toThrow();
    }
    expect(depthOf(playAt(groundPlay, 0.5))).toBeCloseTo(pointAlong(groundPlay, 0.5).y + 0.3);
    const treePlay = createPlay(happening('woodpecker'), LIGHTHOUSE, createRandom(5));
    expect(depthOf(treePlay)).toBeGreaterThan(treePlay.from.y);
  });
});

describe('Am Rand der Wiese', () => {
  it.each(SCENES)('läuft in %o nichts hinter einem Baum entlang', (scene) => {
    const trees = scene.fixtures.filter((placement) =>
      ['tree', 'poplar', 'birch'].includes(placement.fixture),
    );
    for (let seed = 1; seed <= 60; seed += 1) {
      const play = createPlay(happening('deer'), scene, createRandom(seed));
      const left = Math.min(play.from.x, play.to.x);
      const right = Math.max(play.from.x, play.to.x);
      const covering = trees.filter(
        (tree) => tree.y > play.from.y && tree.x > left - 30 && tree.x < right + 30,
      );
      expect(covering).toEqual([]);
    }
  });
});

describe('Ablauf der Weltereignisse', () => {
  it('spielt mit demselben Startwert dieselbe Folge', () => {
    const first = record(new WorldLife(LIGHTHOUSE, 'tag', createRandom(42)), 900);
    const second = record(new WorldLife(LIGHTHOUSE, 'tag', createRandom(42)), 900);
    const other = record(new WorldLife(LIGHTHOUSE, 'tag', createRandom(43)), 900);
    expect(first.length).toBeGreaterThan(5);
    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it.each(COMBINATIONS)(
    'zeigt in %o eines nach dem anderen, mit Pausen, nur Passendes und ohne frühe Wiederholung',
    (scene, dayTime) => {
      const life = new WorldLife(scene, dayTime, createRandom(7));
      const runs = record(life, 7200);
      const eligible = new Set(eligibleHappenings(scene, dayTime).map((entry) => entry.id));
      const memory = Math.floor(eligible.size * 0.75);
      expect(runs.length).toBeGreaterThan(eligible.size);
      for (const [index, run] of runs.entries()) {
        expect(eligible.has(run.id), run.id).toBe(true);
        expect(run.endedAt - run.startedAt).toBeCloseTo(happening(run.id).seconds, 0);
        const before = runs[index - 1];
        if (before !== undefined) {
          const pause = run.startedAt - before.endedAt;
          expect(pause).toBeGreaterThanOrEqual(5.9);
          expect(pause).toBeLessThanOrEqual(20.2);
        }
        const recent = runs.slice(Math.max(0, index - memory), index).map((earlier) => earlier.id);
        expect(recent, `${run.id} kam zu früh wieder`).not.toContain(run.id);
      }
    },
  );

  it('meldet Fortschritt von 0 bis 1 und in der Pause nichts', () => {
    const life = new WorldLife(MEADOW, 'abend', createRandom(1));
    expect(life.current).toBeNull();
    const seen: number[] = [];
    for (let step = 0; step < 900 && seen.length < 40; step += 1) {
      life.step(0.25);
      const current = life.current;
      if (current === null) {
        continue;
      }
      seen.push(current.progress);
      expect(current.elapsed).toBeCloseTo(current.progress * current.happening.seconds);
    }
    expect(seen.length).toBeGreaterThan(0);
    for (const progress of seen) {
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(1);
    }
    expect(seen).toEqual(seen.toSorted((first, second) => first - second));
  });

  it('beendet ein Ereignis, das nach einem Wechsel nicht mehr passt', () => {
    const life = new WorldLife(LIGHTHOUSE, 'nacht', createRandom(11));
    let current: Play | null = null;
    for (let step = 0; step < 200_000 && current?.happening.where !== 'sea'; step += 1) {
      life.step(0.5);
      current = life.current;
    }
    expect(current?.happening.where).toBe('sea');
    life.setScene(MEADOW);
    expect(life.current).toBeNull();

    const night = new WorldLife(LIGHTHOUSE, 'nacht', createRandom(12));
    let nightly: Play | null = null;
    for (let step = 0; step < 200_000 && nightly?.happening.when.join(',') !== 'nacht'; step += 1) {
      night.step(0.5);
      nightly = night.current;
    }
    expect(nightly?.happening.when).toEqual(['nacht']);
    night.setDayTime('tag');
    expect(night.current).toBeNull();
  });

  it('behält ein Ereignis, das auch nach dem Wechsel passt', () => {
    const life = new WorldLife(LIGHTHOUSE, 'tag', createRandom(13));
    let current: Play | null = null;
    for (let step = 0; step < 200_000 && current?.happening.where !== 'sky'; step += 1) {
      life.step(0.5);
      current = life.current;
    }
    const id = current?.happening.id;
    const progress = current?.progress ?? 0;
    expect(current?.happening.when).toContain('tag');
    life.setScene(MEADOW);
    life.setDayTime('tag');
    expect(life.current?.happening.id).toBe(id);
    expect(life.current?.progress).toBeCloseTo(progress);
  });
});

describe('Tiere am Boden', () => {
  const grounded = HAPPENINGS.filter((entry) => entry.where === 'ground');

  it.each(SCENES)('bleiben in %o auf den Wegen und außerhalb des Wassers', (scene) => {
    const isOnStroll = (x: number, y: number): boolean =>
      scene.strolls.some(
        (area) => x >= area.left && x <= area.right && y >= area.top && y <= area.bottom,
      );
    const isInWater = (x: number, y: number): boolean =>
      scene.waters.some((water) => water.contains(x, y));
    for (const entry of grounded) {
      for (let seed = 0; seed < 25; seed += 1) {
        const play = createPlay(entry, scene, createRandom(seed));
        for (let progress = 0; progress <= 1; progress += 0.05) {
          const point = pointAlong(play, progress);
          expect(isOnStroll(point.x, point.y), entry.id).toBe(true);
          expect(isInWater(point.x, point.y), entry.id).toBe(false);
        }
        expect(isOnStroll(play.at.x, play.at.y), entry.id).toBe(true);
      }
    }
  });
});
