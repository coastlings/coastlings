import { describe, expect, it } from 'vitest';

import { createRandom } from '../src/protocol/names.ts';
import { WorldStore } from '../src/protocol/world.ts';
import { SCENES } from '../src/web/scene/index.ts';
import { createStory, settingAt, STORY_SECONDS } from '../src/web/sim/story.ts';
import { Troupe } from '../src/web/sim/troupe.ts';

/**
Spielt die ganze Vorschau mit allen Figuren durch; das dauert, deshalb läuft es mit `npm run test:visual`.
*/
const START = 1_800_000_000_000;

describe('Vorschau-Ablauf', () => {
  it('lässt die Figuren die meiste Zeit bei der Sache sein, nicht unterwegs', () => {
    const world = new WorldStore();
    const story = createStory(START);
    let scene = SCENES[0];
    const troupe = new Troupe(scene, createRandom(5));
    let busy = 0;
    let present = 0;
    for (let tick = 0; tick < STORY_SECONDS * 2; tick += 1) {
      const now = START + tick * 500;
      const changes = [
        ...story.next(now).flatMap((event) => world.apply(event, now)),
        ...world.tick(now),
      ];
      for (const change of changes) {
        if (change.kind === 'upsert') {
          troupe.upsert(change.agent, tick * 500);
        } else {
          troupe.remove(change.id);
        }
      }
      const wanted = SCENES.find((candidate) => candidate.id === settingAt(tick / 2).sceneId);
      if (wanted !== undefined && wanted !== scene) {
        scene = wanted;
        troupe.setScene(scene, tick * 500);
      }
      for (let step = 0; step < 15; step += 1) {
        troupe.step(1 / 30, tick * 500 + step * 33);
      }
      const here = troupe.actors.filter((actor) => !actor.departed && actor.agent.state !== 'gone');
      present += here.length;
      busy += here.filter(
        (actor) => actor.arrivedAt !== null || actor.activity?.roam === true,
      ).length;
    }
    expect(busy / present).toBeGreaterThan(0.65);
  });
});
