import { describe, expect, it } from 'vitest';

import { createDemo } from '../src/protocol/demo.ts';
import type { AgentEvent } from '../src/protocol/event.ts';
import { AGENT_STATES } from '../src/protocol/event.ts';
import { createRandom } from '../src/protocol/names.ts';
import type { AgentView } from '../src/protocol/world.ts';
import {
  buildFigure,
  FIGURE_HEIGHT,
  FIGURE_WIDTH,
  outfitFor,
  OUTFITS,
} from '../src/web/art/figures.ts';
import { textWidth } from '../src/web/art/font.ts';
import { drawGear, GEAR_NAMES } from '../src/web/art/gear.ts';
import { buildPet } from '../src/web/art/pets.ts';
import { dayTimeForHour, THEMES } from '../src/web/art/themes.ts';
import { Surface } from '../src/web/gfx/surface.ts';
import { DAY_TIMES } from '../src/web/model/day-time.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../src/web/model/geometry.ts';
import { CAT_KINDS, DOG_KINDS, isCat, PET_FRAMES } from '../src/web/model/pets.ts';
import { PLACES } from '../src/web/model/places.ts';
import { describe as describeAgent } from '../src/web/render/labels.ts';
import { compose, Stage } from '../src/web/render/stage.ts';
import { SCENES } from '../src/web/scene/index.ts';
import {
  ACTIVITIES,
  activitiesFor,
  beatAt,
  situationOf,
  SITUATIONS,
} from '../src/web/sim/activities.ts';
import { bubbleFor, handOf, headDrop, poseFor } from '../src/web/sim/behaviour.ts';
import { createPets, Pet, stepPets } from '../src/web/sim/pets.ts';
import { isBlocked, terrainOf } from '../src/web/sim/terrain.ts';
import { climbHeight, Troupe } from '../src/web/sim/troupe.ts';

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

/**
Lässt die Truppe eine Weile laufen.
*/
function run(troupe: Troupe, fromMs: number, toMs: number): void {
  for (let time = fromMs; time < toMs; time += 100) {
    troupe.step(0.1, time);
  }
}

function byName(first: string, second: string): number {
  return first.localeCompare(second);
}

/**
Zwei Minuten Vorführung mit festem Startwert.
*/
function playDemo(): AgentEvent[] {
  const demo = createDemo(5, 0);
  const events: AgentEvent[] = [];
  for (let time = 0; time < 120_000; time += 500) {
    events.push(...demo.next(time));
  }
  return events;
}

describe('Tätigkeiten', () => {
  it('umfasst mindestens hundert verschiedene', () => {
    expect(ACTIVITIES.length).toBeGreaterThanOrEqual(100);
    expect(new Set(ACTIVITIES.map((activity) => activity.id)).size).toBe(ACTIVITIES.length);
    expect(new Set(ACTIVITIES.map((activity) => activity.title)).size).toBe(ACTIVITIES.length);
  });

  it('hält für jede Lage mehrere bereit', () => {
    for (const situation of SITUATIONS) {
      const pool = ACTIVITIES.filter((activity) => activity.situation === situation);
      expect(pool.length, situation).toBeGreaterThanOrEqual(4);
    }
  });

  it('lässt wartende Figuren immer vorn stehen, damit man sie findet', () => {
    for (const activity of ACTIVITIES) {
      if (activity.situation !== 'waiting') {
        continue;
      }
      expect(activity.place, activity.id).toBe('front');
    }
  });

  it('benutzt jedes gezeichnete Zubehör und zeichnet jedes benutzte', () => {
    const used = new Set(ACTIVITIES.flatMap((activity) => activity.gear ?? []));
    expect([...used].toSorted(byName)).toEqual(GEAR_NAMES.toSorted(byName));
  });

  it('zeichnet jedes Zubehör in beide Blickrichtungen, ohne zu stolpern', () => {
    for (const name of GEAR_NAMES) {
      for (const facing of [1, -1] as const) {
        const surface = new Surface(160, 120);
        for (const seconds of [0, 1.3, 7.7]) {
          drawGear(name, {
            surface,
            x: 80,
            y: 100,
            facing,
            raise: 0,
            handX: 5,
            handY: -9,
            seconds,
            tint: [1, 1, 1],
            water: { x: 80 + facing * 40, y: 96 },
          });
        }
        expect(
          surface.data.some((value) => value > 0),
          `${name} ${facing}`,
        ).toBe(true);
      }
    }
  });

  it('ordnet jeden gemeldeten Zustand einer Lage zu', () => {
    for (const state of AGENT_STATES) {
      expect(SITUATIONS).toContain(situationOf(agent({ state })));
    }
    expect(situationOf(agent({ state: 'working', activity: 'web' }))).toBe('web');
    expect(situationOf(agent({ state: 'working' }))).toBe('other');
    expect(situationOf(agent({ state: 'working', activity: 'edit', asleep: true }))).toBe('asleep');
  });

  it('reiht für dieselbe Figur im selben Abschnitt immer gleich, sonst anders', () => {
    const first = activitiesFor('idle', 'a', 0).map((activity) => activity.id);
    expect(activitiesFor('idle', 'a', 0).map((activity) => activity.id)).toEqual(first);
    const orders = new Set(
      [0, 1, 2, 3, 4, 5].map((round) => activitiesFor('idle', 'a', round)[0]?.id),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('spielt die Takte einer Tätigkeit im Kreis', () => {
    const picnic = ACTIVITIES.find((activity) => activity.id === 'picknick');
    if (picnic === undefined) {
      throw new Error('Picknick fehlt');
    }
    expect(beatAt(picnic, 0)).toBe('sip-start');
    expect(beatAt(picnic, 1)).toBe('sip');
    expect(beatAt(picnic, 10)).toBe('sit');
    expect(beatAt(picnic, 17)).toBe('sip-start');
  });
});

describe('Schauplätze', () => {
  it.each(SCENES.map((scene) => [scene.title, scene] as const))(
    '%s bietet für jede Art Ort genug Plätze im Bild',
    (_title, scene) => {
      for (const place of PLACES) {
        expect(scene.places[place].length, place).toBeGreaterThanOrEqual(1);
        const spots = scene.places[place];
        for (const spot of spots) {
          expect(spot.x, place).toBeGreaterThanOrEqual(0);
          expect(spot.x, place).toBeLessThan(STAGE_WIDTH);
          expect(spot.y, place).toBeGreaterThan(0);
          expect(spot.y, place).toBeLessThan(STAGE_HEIGHT);
        }
      }
      expect(scene.places.shore.every((spot) => spot.water !== undefined)).toBe(true);
      expect(scene.places.tower.every((spot) => spot.climb !== undefined)).toBe(true);
      expect(scene.places.bench.every((spot) => spot.seat !== undefined)).toBe(true);
    },
  );

  it('haben eindeutige Kennungen', () => {
    expect(new Set(SCENES.map((scene) => scene.id)).size).toBe(SCENES.length);
  });
});

describe('Bildsprache', () => {
  const still = {
    activity: null,
    moving: false,
    distance: 0,
    settled: true,
    lift: 0,
    atTop: false,
    seconds: 5,
  };
  const walkingAt = (distance: number): string => poseFor({ ...still, moving: true, distance });

  it('hat für jeden Zustand eine Beschreibung', () => {
    for (const state of AGENT_STATES) {
      expect(describeAgent(agent({ state }))).not.toBe('');
      expect(() => bubbleFor(agent({ state }), 0)).not.toThrow();
    }
  });

  it('zeigt nur beim Ruhen und Gehen keine Sprechblase', () => {
    expect(bubbleFor(agent({ state: 'idle' }), 0)).toBeNull();
    expect(bubbleFor(agent({ state: 'gone' }), 0)).toBeNull();
    expect(bubbleFor(agent({ state: 'waiting' }), 0)).toBe('waiting');
    expect(bubbleFor(agent({ state: 'working', activity: 'web' }), 0)).toBe('web');
  });

  it('täuscht bei Funkstille keine Arbeit vor', () => {
    const silent = agent({ state: 'working', activity: 'edit', asleep: true });
    expect(bubbleFor(silent, 0)).toBe('asleep');
    expect(describeAgent(silent)).toBe('meldet sich nicht mehr');
  });

  it('wechselt das Laufbild mit dem Weg, nicht mit der Zeit', () => {
    expect(walkingAt(0)).toBe('walk-0');
    expect(walkingAt(6)).toBe('walk-4');
    expect(walkingAt(12)).toBe('walk-0');
  });

  it('zeigt am Turm das Klettern und oben den Blick zur Lampe', () => {
    expect(poseFor({ ...still, lift: 20 }).startsWith('climb-')).toBe(true);
    expect(['climb-1', 'look']).toContain(poseFor({ ...still, lift: 64, atTop: true }));
  });

  it('steht still, solange die Figur noch nicht angekommen ist', () => {
    const picnic = ACTIVITIES.find((activity) => activity.id === 'picknick') ?? null;
    expect(poseFor({ ...still, activity: picnic, settled: false })).toBe('stand');
    expect(poseFor({ ...still, activity: picnic, settled: true, seconds: 1 })).toBe('sip');
  });

  it('lässt Kopf und Hand der Haltung folgen', () => {
    expect(headDrop('stand')).toBe(0);
    expect(headDrop('sip')).toBe(6);
    expect(headDrop('kneel')).toBe(4);
    expect(handOf('stand')).toEqual({ x: 5, y: -9 });
    expect(handOf('look').y).toBeLessThan(handOf('stand').y);
  });
});

describe('Figuren', () => {
  it('baut für jedes Gewand alle Haltungen in derselben Größe', () => {
    for (const outfit of OUTFITS) {
      const figure = buildFigure(outfit);
      for (const sprite of Object.values(figure)) {
        expect([sprite.width, sprite.height]).toEqual([FIGURE_WIDTH, FIGURE_HEIGHT]);
      }
      expect(Object.keys(figure)).toHaveLength(21);
    }
  });

  it('lässt beim Gehen immer einen Fuß am Boden', () => {
    const figure = buildFigure('rust');
    for (const sprite of [figure['walk-0'], figure['walk-3'], figure['walk-6']]) {
      const bottomRow = (FIGURE_HEIGHT - 2) * FIGURE_WIDTH * 4;
      let shoePixels = 0;
      for (let x = 0; x < FIGURE_WIDTH; x += 1) {
        if ((sprite.pixels[bottomRow + x * 4 + 3] ?? 0) > 0) {
          shoePixels += 1;
        }
      }
      expect(shoePixels).toBeGreaterThanOrEqual(3);
    }
  });

  it('gibt Helfern das Gewand ihres Auftraggebers', () => {
    expect(outfitFor('sitzung/helfer', 'sitzung')).toBe(outfitFor('sitzung', null));
  });
});

describe('Truppe', () => {
  const scene = SCENES[0];

  it('führt eine wartende Figur von der Tür nach vorn', () => {
    const troupe = new Troupe(scene, createRandom(1));
    troupe.upsert(agent({ state: 'waiting' }), 0);
    run(troupe, 0, 40_000);
    const actor = troupe.actors[0];
    expect(actor?.activity?.situation).toBe('waiting');
    expect(scene.places.front).toContain(actor?.spot);
    expect(actor?.moving).toBe(false);
    expect(actor?.x).toBe(actor?.spot?.x);
  });

  it('vergibt jeden Platz nur einmal', () => {
    const troupe = new Troupe(scene, createRandom(2));
    for (let index = 0; index < 20; index += 1) {
      troupe.upsert(agent({ id: `a${index}`, state: 'idle' }), 0);
    }
    const taken = troupe.actors.flatMap((actor) => (actor.spot === null ? [] : [actor.spot]));
    expect(taken.length).toBeGreaterThan(10);
    expect(new Set(taken).size).toBe(taken.length);
  });

  it('wechselt die Tätigkeit sofort, wenn sich die Lage ändert', () => {
    const troupe = new Troupe(scene, createRandom(3));
    troupe.upsert(agent({ state: 'idle' }), 0);
    troupe.upsert(agent({ state: 'working', activity: 'search' }), 1000);
    expect(troupe.actors[0]?.activity?.situation).toBe('search');
  });

  it('sucht sich nach einer Weile etwas Neues, auch ohne neue Meldung', () => {
    const troupe = new Troupe(scene, createRandom(4));
    troupe.upsert(agent({ state: 'idle' }), 0);
    const seen = new Set<string>();
    for (let time = 0; time < 1_800_000; time += 1000) {
      troupe.step(1, time);
      const id = troupe.actors[0]?.activity?.id;
      if (id !== undefined) {
        seen.add(id);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('schickt Verabschiedete zur Tür und blendet sie dort aus', () => {
    const troupe = new Troupe(scene, createRandom(5));
    troupe.upsert(agent({ state: 'waiting' }), 0);
    run(troupe, 0, 30_000);
    troupe.upsert(agent({ state: 'gone' }), 30_000);
    run(troupe, 30_000, 90_000);
    expect(troupe.actors[0]?.departed).toBe(true);
  });

  it('steigt hinauf, bleibt oben und kommt wieder herunter', () => {
    expect(climbHeight(0, 60)).toBe(0);
    expect(climbHeight(4, 60)).toBeGreaterThan(0);
    expect(climbHeight(12, 60)).toBe(60);
    expect(climbHeight(24, 60)).toBeLessThan(60);
    expect(climbHeight(29, 60)).toBe(0);
  });

  it('lässt den Hund über die Wiese ziehen, ohne sie zu verlassen', () => {
    const dog = new Pet('mutt', scene, createRandom(6));
    const start = { x: dog.x, y: dog.y };
    let isMoved = false;
    for (let time = 0; time < 120_000; time += 100) {
      dog.step(0.1, time, scene);
      isMoved ||= Math.hypot(dog.x - start.x, dog.y - start.y) > 20;
      expect(dog.x).toBeGreaterThanOrEqual(0);
      expect(dog.x).toBeLessThan(STAGE_WIDTH);
      expect(dog.frame).toBeLessThan(6);
    }
    expect(isMoved).toBe(true);
  });

  it('bringt einen Hund, eine Katze und einen zweiten Hund anderer Art mit', () => {
    const terrain = terrainOf(scene);
    for (const seed of [1, 2, 3, 4, 5]) {
      const pets = createPets(scene, createRandom(seed));
      const kinds = pets.map((pet) => pet.kind);
      expect(kinds.map((kind) => isCat(kind))).toEqual([false, true, false]);
      expect(new Set(kinds).size).toBe(3);
      for (let time = 0; time < 90_000; time += 100) {
        stepPets(pets, 0.1, time, scene);
      }
      for (const pet of pets) {
        expect(isBlocked(terrain, pet)).toBe(false);
      }
    }
  });

  it.each([...DOG_KINDS, ...CAT_KINDS])(
    'zeichnet %s in sechs Bildern, die am Boden stehen',
    (kind) => {
      const frames = buildPet(kind);
      expect(frames).toHaveLength(PET_FRAMES);
      for (const sprite of frames) {
        const bottom = (sprite.height - 1) * sprite.width * 4;
        const row = sprite.pixels.subarray(bottom, bottom + sprite.width * 4);
        expect(row.some((value, index) => index % 4 === 3 && value > 0)).toBe(true);
      }
    },
  );
});

describe('Bühne', () => {
  it.each(SCENES.flatMap((scene) => DAY_TIMES.map((dayTime) => [scene, dayTime] as const)))(
    'malt %o zu jeder Tageszeit ein vollständiges Bild',
    (scene, dayTime) => {
      const stage = new Stage(scene, THEMES[dayTime], 1);
      const troupe = new Troupe(scene, createRandom(4));
      for (const [index, state] of AGENT_STATES.entries()) {
        troupe.upsert(agent({ id: `a${index}`, state }), 0);
      }
      run(troupe, 0, 60_000);
      const frame = compose(stage, troupe.actors, {
        timeMs: 60_000,
        showNames: true,
        calm: false,
        pets: createPets(scene, createRandom(1)),
      });
      expect([frame.pixelWidth, frame.pixelHeight]).toEqual([STAGE_WIDTH, STAGE_HEIGHT]);
      let transparent = 0;
      for (let offset = 3; offset < frame.data.length; offset += 4) {
        if ((frame.data[offset] ?? 0) < 254) {
          transparent += 1;
        }
      }
      expect(transparent).toBe(0);
    },
  );

  it('malt feiner, wenn der Bildschirm mehr Bildpunkte hat', () => {
    const stage = new Stage(SCENES[0], THEMES.tag, 2);
    const frame = compose(stage, [], { timeMs: 0, showNames: false, calm: true });
    expect([frame.pixelWidth, frame.pixelHeight]).toEqual([STAGE_WIDTH * 2, STAGE_HEIGHT * 2]);
  });

  it('steht im Ruhemodus still: zwei Zeitpunkte ergeben dasselbe Bild', () => {
    const stage = new Stage(SCENES[0], THEMES.nacht, 1);
    const first = compose(stage, [], { timeMs: 1000, showNames: false, calm: true }).data;
    const second = compose(stage, [], { timeMs: 99_000, showNames: false, calm: true }).data;
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
  });

  it('lässt die Wolken ziehen', () => {
    const stage = new Stage(SCENES[0], THEMES.tag, 1);
    const options = { showNames: false, calm: false };
    const sky = (timeMs: number): Buffer =>
      Buffer.from(compose(stage, [], { ...options, timeMs }).data.slice(0, STAGE_WIDTH * 4 * 80));
    expect(sky(0).equals(sky(4000))).toBe(false);
  });

  it('legt Figuren vor und hinter die Dinge, je nachdem, wo sie stehen', () => {
    const scene = SCENES[0];
    const stage = new Stage(scene, THEMES.tag, 1);
    const troupe = new Troupe(scene, createRandom(9));
    troupe.upsert(agent({ state: 'waiting' }), 0);
    run(troupe, 0, 40_000);
    const order: string[] = [];
    stage.render(
      troupe.actors,
      { timeMs: 40_000, showNames: false, calm: true },
      {
        paint: (image) => {
          order.push(image.width === STAGE_WIDTH ? 'welt' : 'ding');
        },
        pixels: () => {
          order.push('figuren');
        },
      },
    );
    // Wer vorn am Wegweiser steht, wird nach allen Dingen dahinter gezeichnet.
    expect(order[0]).toBe('welt');
    expect(order.lastIndexOf('figuren')).toBeGreaterThan(order.indexOf('welt', 1));
    // Ganz zuletzt liegt die Lichtschicht über allem.
    expect(order.at(-1)).toBe('welt');
    expect(order).toContain('figuren');
  });
});

describe('Kleinigkeiten', () => {
  it('richtet die Tageszeit nach der Uhr', () => {
    expect(dayTimeForHour(12)).toBe('tag');
    expect(dayTimeForHour(19)).toBe('abend');
    expect(dayTimeForHour(2)).toBe('nacht');
  });

  it('misst Textbreiten in der Pixelschrift', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('Ada')).toBe(11);
    expect(textWidth('Jörg')).toBe(15);
  });

  it('liefert in der Vorführung bei gleichem Startwert dieselbe Folge', () => {
    const first = playDemo();
    expect(first).toEqual(playDemo());
    expect(first.length).toBeGreaterThan(40);
    expect(new Set(first.map((event) => event.agentId)).size).toBeGreaterThanOrEqual(5);
  });
});

describe('Wind', () => {
  it('weht in Böen: meist fast still, manchmal kräftig, und nie außerhalb der Grenzen', async () => {
    const { gustAt, leanAt } = await import('../src/web/model/wind.ts');
    let calm = 0;
    let strong = 0;
    for (let second = 0; second < 600; second += 0.5) {
      const gust = gustAt(second, 320);
      expect(gust).toBeGreaterThanOrEqual(0);
      expect(gust).toBeLessThanOrEqual(1);
      expect(Math.abs(leanAt(second, 320))).toBeLessThanOrEqual(1.13);
      calm += gust < 0.05 ? 1 : 0;
      strong += gust > 0.6 ? 1 : 0;
    }
    expect(calm).toBeGreaterThan(400);
    expect(strong).toBeGreaterThan(20);
  });

  it('neigt ein Bild an der Krone und lässt den Fuß stehen', async () => {
    const { Painting } = await import('../src/web/gfx/painting.ts');
    const post = new Painting(1, 10, 1);
    post.rect(0, 0, 1, 10, [255, 255, 255]);
    const frame = new Painting(12, 10, 1);
    frame.paste(post, 2, 0, { lean: 4 });
    const alphaAt = (x: number, y: number): number => frame.data[(y * 12 + x) * 4 + 3] ?? 0;
    expect(alphaAt(6, 0)).toBeGreaterThan(0);
    expect(alphaAt(2, 9)).toBeGreaterThan(0);
    expect(alphaAt(2, 0)).toBe(0);
  });
});
