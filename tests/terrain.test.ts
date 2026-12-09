import { describe, expect, it } from 'vitest';

import { createRandom } from '../src/protocol/names.ts';
import type { Point } from '../src/web/model/geometry.ts';
import type { Play } from '../src/web/model/happening.ts';
import { SCENES } from '../src/web/scene/index.ts';
import type { Scene } from '../src/web/scene/types.ts';
import { ACTIVITIES } from '../src/web/sim/activities.ts';
import { createPlay, findHappening, focusOf, playAt } from '../src/web/sim/happenings.ts';
import { Pet, pettingSpot } from '../src/web/sim/pets.ts';
import { findPath, isBlocked, isClear, terrainOf } from '../src/web/sim/terrain.ts';
import type { Actor } from '../src/web/sim/troupe.ts';
import { heading, Troupe } from '../src/web/sim/troupe.ts';

/**
So weit darf der erste oder letzte Schritt über Gesperrtes führen: auf die Bank, ans Beet, vom Turm weg.
*/
const HOP = 16;

function isInWater(scene: Scene, point: Point): boolean {
  return scene.waters.some((water) => water.contains(point.x, point.y));
}

function spotsOf(scene: Scene): Point[] {
  return Object.values(scene.places)
    .flat()
    .map((spot) => ({ x: spot.x, y: spot.y }));
}

describe('Begehbarer Boden', () => {
  it.each(SCENES)('sperrt in %o Wasser, Bauten und alles oberhalb des Landes', (scene) => {
    const terrain = terrainOf(scene);
    for (const water of scene.waters) {
      const middle = {
        x: (water.area.left + water.area.right) / 2,
        y: (water.area.top + water.area.bottom) / 2,
      };
      expect(isBlocked(terrain, middle)).toBe(true);
    }
    for (const area of scene.obstacles) {
      const middle = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
      expect(isBlocked(terrain, middle)).toBe(true);
    }
    expect(isBlocked(terrain, { x: 320, y: 20 })).toBe(true);
    expect(isBlocked(terrain, { x: -5, y: 300 })).toBe(true);
    expect(isBlocked(terrain, scene.door)).toBe(false);
  });

  it.each(SCENES)('hat in %o keinen Platz im Wasser', (scene) => {
    expect(spotsOf(scene).filter((spot) => isInWater(scene, spot))).toEqual([]);
  });

  it.each(SCENES)('lässt in %o die Laufflächen überwiegend frei', (scene) => {
    const terrain = terrainOf(scene);
    for (const area of scene.strolls) {
      let free = 0;
      let all = 0;
      for (let x = area.left; x <= area.right; x += 6) {
        for (let y = area.top; y <= area.bottom; y += 6) {
          all += 1;
          free += isBlocked(terrain, { x, y }) ? 0 : 1;
        }
      }
      expect(free / all).toBeGreaterThan(0.6);
    }
  });
});

describe('Wegsuche', () => {
  it.each(SCENES)('führt in %o von der Tür zu jedem Platz, ohne Gesperrtes zu kreuzen', (scene) => {
    const terrain = terrainOf(scene);
    for (const spot of spotsOf(scene)) {
      const path = findPath(scene, scene.door, spot);
      expect(path.at(-1)).toEqual({ x: spot.x, y: spot.y });
      let from: Point = scene.door;
      for (const [index, point] of path.entries()) {
        const isEndHop = index === 0 || index === path.length - 1;
        const length = Math.hypot(point.x - from.x, point.y - from.y);
        expect(isClear(terrain, from, point) || (isEndHop && length <= HOP)).toBe(true);
        from = point;
      }
    }
  });

  it('geht um den Teich herum statt hindurch', () => {
    const scene = SCENES.find((candidate) => candidate.id === 'wiese') ?? SCENES[0];
    const pond = scene.pond;
    if (pond === undefined) {
      throw new Error('Die Wiese hat einen Teich.');
    }
    const west = { x: pond.x - pond.radiusX - 16, y: pond.y };
    const east = { x: pond.x + pond.radiusX + 16, y: pond.y };
    const path = findPath(scene, west, east);
    expect(path.length).toBeGreaterThan(1);
    let from: Point = west;
    for (const point of path) {
      for (let t = 0; t <= 1; t += 0.05) {
        const on = { x: from.x + (point.x - from.x) * t, y: from.y + (point.y - from.y) * t };
        expect(isInWater(scene, on)).toBe(false);
      }
      from = point;
    }
  });

  it.each(SCENES)(
    'nimmt in %o für weite Strecken lieber den gemalten Weg als die Wiese',
    (scene) => {
      const terrain = terrainOf(scene);
      const first = scene.trails[0]?.[0];
      const last = scene.trails[0]?.at(-1);
      if (first === undefined || last === undefined) {
        throw new Error('Jeder Schauplatz hat einen Weg.');
      }
      const from = { x: first.x, y: first.y + 2 };
      const to = { x: last.x, y: Math.min(last.y, 352) };
      let onTrail = 0;
      let total = 0;
      let previous: Point = from;
      for (const point of findPath(scene, from, to)) {
        const length = Math.hypot(point.x - previous.x, point.y - previous.y);
        for (let walked = 0; walked < length; walked += 1) {
          const t = walked / length;
          const at = {
            x: previous.x + (point.x - previous.x) * t,
            y: previous.y + (point.y - previous.y) * t,
          };
          const cell = Math.floor(at.y / 4) * 160 + Math.floor(at.x / 4);
          total += 1;
          onTrail += (terrain.cost[cell] ?? 1) < 1 ? 1 : 0;
        }
        previous = point;
      }
      expect(onTrail / total).toBeGreaterThan(0.6);
    },
  );

  it('geht geradeaus, wo nichts im Weg ist', () => {
    const scene = SCENES[0];
    const from = { x: 340, y: 264 };
    const to = { x: 386, y: 268 };
    expect(findPath(scene, from, to)).toEqual([to]);
  });
});

const PETTING = ACTIVITIES.find((activity) => activity.gear === 'dog');

function kneeling(overrides: Partial<Actor>): Actor {
  return {
    id: 'ada',
    offset: 0,
    agent: {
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
      lastSeen: 0,
      firstSeen: 0,
      asleep: false,
    },
    stage: 'adult',
    x: 392,
    y: 268,
    facing: -1,
    moving: false,
    distance: 0,
    activity: PETTING ?? null,
    chosenFor: '',
    spot: null,
    arrivedAt: 1000,
    lift: 0,
    departed: false,
    target: { x: 392, y: 268 },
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

describe('Der Hund und wer ihn krault', () => {
  const scene = SCENES[0];

  it('gibt es als Tätigkeit', () => {
    expect(PETTING?.title).toContain('Hund');
  });

  it('ruft den Hund erst, wenn die Figur angekommen ist, und auf die Seite, in die sie schaut', () => {
    expect(pettingSpot([kneeling({ arrivedAt: null })])).toBeUndefined();
    expect(pettingSpot([kneeling({ departed: true })])).toBeUndefined();
    expect(pettingSpot([kneeling({ activity: null })])).toBeUndefined();
    expect(pettingSpot([kneeling({})])).toEqual({ x: 381, y: 269 });
    expect(pettingSpot([kneeling({ facing: 1 })])).toEqual({ x: 403, y: 269 });
  });

  it('läuft hin, setzt sich davor und zieht danach wieder los', () => {
    const dog = new Pet('mutt', scene, createRandom(3));
    const friend = pettingSpot([kneeling({})]);
    let time = 0;
    for (; time < 60_000; time += 33) {
      dog.step(1 / 30, time, scene, friend);
      expect(isInWater(scene, dog)).toBe(false);
    }
    expect(Math.hypot(dog.x - 381, dog.y - 269)).toBeLessThan(1.5);
    expect(dog.frame).toBe(5);
    const waited = { x: dog.x, y: dog.y };
    let hasLeft = false;
    for (; time < 180_000; time += 33) {
      dog.step(1 / 30, time, scene);
      hasLeft ||= Math.hypot(dog.x - waited.x, dog.y - waited.y) > 20;
    }
    expect(hasLeft).toBe(true);
  });
});

function isFree(): boolean {
  return true;
}

describe('Begegnungen', () => {
  const walker = kneeling({ id: 'ada', x: 100, y: 300, target: { x: 200, y: 300 }, moving: true });

  it('geht geradeaus, wenn niemand im Weg ist', () => {
    const behind = kneeling({ id: 'emil', x: 94, y: 300 });
    const far = kneeling({ id: 'jule', x: 130, y: 300 });
    expect(heading(walker, [walker, behind, far], walker.target, isFree)).toEqual({ x: 1, y: 0 });
  });

  it('weicht nach rechts aus, wenn jemand dicht vor ihr steht', () => {
    const inTheWay = kneeling({ id: 'emil', x: 106, y: 300 });
    const turn = heading(walker, [walker, inTheWay], walker.target, isFree);
    expect(turn.x).toBeGreaterThan(0.3);
    expect(turn.y).toBeGreaterThan(0.3);
    expect(Math.hypot(turn.x, turn.y)).toBeCloseTo(1);
  });

  it('nimmt die andere Seite, wenn rechts kein Boden ist, und bleibt sonst auf Kurs', () => {
    const inTheWay = kneeling({ id: 'emil', x: 106, y: 300 });
    const leftOnly = heading(walker, [walker, inTheWay], walker.target, (point) => point.y <= 300);
    expect(leftOnly.y).toBeLessThan(-0.3);
    const nowhere = heading(walker, [walker, inTheWay], walker.target, () => false);
    expect(nowhere).toEqual({ x: 1, y: 0 });
  });

  it('weicht kurz vor dem Ziel nicht mehr aus, und nicht vor jemandem, der gegangen ist oder klettert', () => {
    const neighbour = kneeling({ id: 'emil', x: 106, y: 300 });
    const arriving = { ...walker, target: { x: 108, y: 300 } };
    expect(heading(arriving, [neighbour], arriving.target, isFree)).toEqual({ x: 1, y: 0 });
    const gone = kneeling({ id: 'emil', x: 106, y: 300, departed: true });
    const climbing = kneeling({ id: 'ole', x: 106, y: 300, lift: 20 });
    expect(heading(walker, [gone, climbing], walker.target, isFree)).toEqual({ x: 1, y: 0 });
  });
});

function halfway(id: string, scene: Scene): Play {
  const found = findHappening(id);
  if (found === undefined) {
    throw new Error(`Ereignis ${id} fehlt`);
  }
  return playAt(createPlay(found, scene, createRandom(2)), 0.5);
}

describe('Hinschauen', () => {
  const scene = SCENES[0];

  function settledTroupe(): Troupe {
    const troupe = new Troupe(scene, createRandom(4));
    for (const id of 'abcdefghijklmnopqrstuvwx') {
      troupe.upsert(
        { ...kneeling({}).agent, id, name: id, state: id === 'j' ? 'waiting' : 'idle' },
        0,
      );
    }
    for (let time = 0; time < 40_000; time += 33) {
      troupe.step(1 / 30, time);
    }
    return troupe;
  }

  it('lässt nur hinschauen, wer ruhig dasteht und die Hände frei hat, und nie alle', () => {
    const troupe = settledTroupe();
    troupe.watch({ key: 'hot-air-balloon', point: { x: 600, y: 40 } });
    const watching = troupe.actors.filter((actor) => actor.watching !== null);
    expect(watching.length).toBeGreaterThan(0);
    expect(watching.length).toBeLessThan(troupe.actors.length);
    for (const actor of watching) {
      expect(actor.moving).toBe(false);
      expect(actor.activity?.gear).toBeUndefined();
      expect(actor.agent.state).not.toBe('waiting');
      expect(actor.facing).toBe(actor.x <= 600 ? 1 : -1);
    }
  });

  it('schaut bei einem anderen Ereignis mit anderer Besetzung hin und danach wieder weg', () => {
    const troupe = settledTroupe();
    const seen = new Set<string>();
    for (const key of ['geese-v', 'steamer', 'rabbit-hop', 'firework', 'dolphins']) {
      troupe.watch({ key, point: { x: 10, y: 40 } });
      seen.add(
        troupe.actors
          .filter((actor) => actor.watching !== null)
          .map((actor) => actor.id)
          .join(','),
      );
    }
    expect(seen.size).toBeGreaterThan(1);
    troupe.watch();
    for (const actor of troupe.actors) {
      expect(actor.watching).toBeNull();
      // Wer gerade geht, schaut in Laufrichtung; nur wer steht, hat sich wieder zurückgedreht.
      if (!actor.moving) {
        expect(actor.facing).toBe(actor.spot?.facing ?? actor.facing);
      }
    }
  });

  it('weiß, wo ein Ereignis gerade zu sehen ist — und dass Wetter keinen Ort hat', () => {
    expect(focusOf(halfway('hot-air-balloon', scene))?.y).toBeLessThan(120);
    const woodpecker = halfway('woodpecker', scene);
    expect(focusOf(woodpecker)).toEqual(woodpecker.at);
    expect(focusOf(halfway('shower-rainbow', scene))).toBeUndefined();
  });
});
