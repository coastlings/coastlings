import { describe, expect, it } from 'vitest';

import { createRandom } from '../src/protocol/names.ts';
import { WorldStore } from '../src/protocol/world.ts';
import type { Point } from '../src/web/model/geometry.ts';
import { SCENES } from '../src/web/scene/index.ts';
import type { Scene } from '../src/web/scene/types.ts';
import { Pet, pettingSpot } from '../src/web/sim/pets.ts';
import { createStory, settingAt, STORY_SECONDS } from '../src/web/sim/story.ts';
import { isBlocked, terrainOf } from '../src/web/sim/terrain.ts';
import { Troupe } from '../src/web/sim/troupe.ts';

/**
Lässt die ganze Vorschau laufen und prüft jeden Schritt jeder Figur; das dauert, deshalb läuft es
mit `npm run test:visual`.
*/
const START = 1_800_000_000_000;
/**
So weit darf der erste oder letzte Schritt über Gesperrtes führen: auf die Bank, ans Beet, vom Turm weg.
*/
const HOP = 16;

function isInWater(scene: Scene, point: Point): boolean {
  return scene.waters.some((water) => water.contains(point.x, point.y));
}

/**
Prüft einen Augenblick: wer gerade läuft, darf weder im Wasser noch mitten in etwas Gesperrtem sein —
außer auf dem ersten oder letzten Stück, etwa von der Bank herunter.
*/
function strays(scene: Scene, troupe: Troupe, rested: Map<string, Point>): string[] {
  const found: string[] = [];
  for (const actor of troupe.actors) {
    if (!actor.moving) {
      rested.set(actor.id, { x: actor.x, y: actor.y });
      continue;
    }
    const origin = rested.get(actor.id) ?? scene.door;
    const isNearEnds =
      Math.hypot(actor.x - actor.target.x, actor.y - actor.target.y) <= HOP ||
      Math.hypot(actor.x - origin.x, actor.y - origin.y) <= HOP;
    if (isInWater(scene, actor) || (!isNearEnds && isBlocked(terrainOf(scene), actor))) {
      found.push(`${actor.id} bei ${Math.round(actor.x)}/${Math.round(actor.y)} in ${scene.id}`);
    }
  }
  return found;
}

function sceneAt(second: number): Scene {
  return SCENES.find((candidate) => candidate.id === settingAt(second).sceneId) ?? SCENES[0];
}

describe('Unterwegs in der Vorschau', () => {
  it('läuft keine Figur übers Wasser oder durch ein Haus, und der Hund auch nicht', () => {
    const world = new WorldStore();
    const story = createStory(START);
    let scene = SCENES[0];
    const troupe = new Troupe(scene, createRandom(5));
    const dog = new Pet('mutt', scene, createRandom(9));
    const rested = new Map<string, Point>();
    const found = new Set<string>();
    for (let tick = 0; tick < STORY_SECONDS * 2; tick += 1) {
      const now = START + tick * 500;
      for (const event of story.next(now)) {
        world.apply(event, now);
      }
      world.tick(now);
      troupe.replaceAll(world.snapshot(), tick * 500);
      if (sceneAt(tick / 2) !== scene) {
        scene = sceneAt(tick / 2);
        troupe.setScene(scene, tick * 500);
        dog.reset(scene);
        rested.clear();
      }
      for (let step = 0; step < 15; step += 1) {
        const time = tick * 500 + step * 33;
        troupe.step(1 / 30, time);
        dog.step(1 / 30, time, scene, pettingSpot(troupe.actors));
        if (isInWater(scene, dog)) {
          found.add(`Hund bei ${Math.round(dog.x)}/${Math.round(dog.y)}`);
        }
        for (const stray of strays(scene, troupe, rested)) {
          found.add(stray);
        }
      }
    }
    expect([...found].slice(0, 8)).toEqual([]);
  });
});
