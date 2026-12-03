import { describe, expect, it } from 'vitest';

import { AGENT_STATES } from '../src/protocol/event.ts';
import { createRandom } from '../src/protocol/names.ts';
import type { AgentView } from '../src/protocol/world.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../src/web/model/geometry.ts';
import { PET_SIT } from '../src/web/model/pets.ts';
import { SCENES } from '../src/web/scene/index.ts';
import type { Scene } from '../src/web/scene/types.ts';
import { Pet, pettingSpot } from '../src/web/sim/pets.ts';
import { Troupe } from '../src/web/sim/troupe.ts';

/**
Kurze Läufe der Truppe; die lange Probe über die ganze Vorschau steht in `terrain.visual.test.ts`.
*/
const [LIGHTHOUSE, MEADOW = LIGHTHOUSE] = SCENES;

function agent(
  id: string,
  state: AgentView['state'],
  activity: AgentView['activity'] = null,
): AgentView {
  return {
    id,
    name: id,
    parentId: null,
    source: 'test',
    project: null,
    state,
    activity,
    label: null,
    certainty: 'reported',
    since: 0,
    lastSeen: 0,
    firstSeen: 0,
    asleep: false,
  };
}

function crowd(): AgentView[] {
  return AGENT_STATES.filter((state) => state !== 'gone').flatMap((state) =>
    [0, 1, 2].map((index) =>
      agent(`${state}-${index}`, state, state === 'working' ? 'edit' : null),
    ),
  );
}

function run(troupe: Troupe, dog: Pet, scene: Scene, fromMs: number, toMs: number): void {
  for (let time = fromMs; time < toMs; time += 100) {
    troupe.step(0.1, time);
    dog.step(0.1, time, scene, pettingSpot(troupe.actors));
  }
}

describe('Truppe unterwegs', () => {
  it('bleibt auf der Bühne, zieht umher, hält an und wechselt den Schauplatz', () => {
    const troupe = new Troupe(LIGHTHOUSE, createRandom(11));
    const dog = new Pet('mutt', LIGHTHOUSE, createRandom(12));
    troupe.replaceAll(crowd(), 0);
    run(troupe, dog, LIGHTHOUSE, 0, 240_000);
    expect(troupe.actors.some((actor) => actor.arrivedAt !== null)).toBe(true);

    troupe.setScene(MEADOW, 240_000);
    dog.reset(MEADOW);
    expect(dog.frame).toBe(PET_SIT);
    for (const actor of troupe.actors) {
      expect(actor.lift).toBe(0);
    }
    run(troupe, dog, MEADOW, 240_000, 480_000);
    for (const actor of troupe.actors) {
      expect(Number.isFinite(actor.x) && Number.isFinite(actor.y)).toBe(true);
      expect(actor.x).toBeGreaterThanOrEqual(0);
      expect(actor.x).toBeLessThan(STAGE_WIDTH);
      expect(actor.y).toBeLessThan(STAGE_HEIGHT);
    }
  });

  it('vergisst beim Ersetzen, wen der Bestand nicht mehr nennt', () => {
    const troupe = new Troupe(LIGHTHOUSE, createRandom(3));
    troupe.replaceAll(crowd(), 0);
    troupe.replaceAll([agent('neu', 'idle')], 1000);
    expect(troupe.actors.map((actor) => actor.id)).toEqual(['neu']);
    troupe.upsert(agent('weg', 'gone'), 2000);
    expect(troupe.actors.map((actor) => actor.id)).toEqual(['neu']);
  });
});

function settle(troupe: Troupe, from: number, until: number): void {
  for (let time = from; time < until; time += 33) {
    troupe.step(1 / 30, time);
  }
}

describe('Ein ausdrücklicher Wunsch', () => {
  it('lässt die Figur genau das tun, worum man sie gebeten hat, und danach wieder das Übliche', () => {
    const troupe = new Troupe(LIGHTHOUSE, createRandom(3));
    troupe.upsert(agent('ada', 'waiting'), 0);
    settle(troupe, 0, 20_000);
    expect(troupe.actors[0]?.activity?.place).toBe('front');
    troupe.wish('ada', 'angeln', 80_000, 20_000);
    settle(troupe, 20_000, 70_000);
    const fishing = troupe.actors[0];
    expect(fishing?.activity?.id).toBe('angeln');
    expect(fishing?.arrivedAt).not.toBeNull();
    expect(LIGHTHOUSE.places.shore).toContain(fishing?.spot);
    settle(troupe, 70_000, 120_000);
    expect(troupe.actors[0]?.activity?.id).not.toBe('angeln');
    expect(troupe.actors[0]?.wish).toBeNull();
  });

  it('übergeht einen Wunsch, den es nicht gibt, und einen an eine unbekannte Figur', () => {
    const troupe = new Troupe(LIGHTHOUSE, createRandom(3));
    troupe.upsert(agent('ada', 'idle'), 0);
    troupe.wish('niemand', 'angeln', 50_000, 0);
    troupe.wish('ada', 'gibt-es-nicht', 50_000, 0);
    settle(troupe, 0, 5000);
    expect(troupe.actors[0]?.wish).toBeNull();
    expect(troupe.actors[0]?.activity).not.toBeNull();
  });

  it('lässt auch einem Wunsch zum Umherziehen nachgehen', () => {
    const troupe = new Troupe(MEADOW, createRandom(3));
    troupe.upsert(agent('ada', 'idle'), 0);
    troupe.wish('ada', 'drachen', 60_000, 0);
    settle(troupe, 0, 10_000);
    expect(troupe.actors[0]?.activity?.id).toBe('drachen');
  });
});
