import type { Point } from '../model/geometry.ts';
import type { PetKind } from '../model/pets.ts';
import { CAT_KINDS, DOG_KINDS, isCat, PET_REST, PET_SIT } from '../model/pets.ts';
import type { Scene } from '../scene/types.ts';
import { findPath, isBlocked, terrainOf } from './terrain.ts';
import type { Actor } from './troupe.ts';

/**
Hunde und Katzen. Sie gehören niemandem und melden nichts: sie ziehen
über den Schauplatz, ruhen hier, sitzen dort. Katzen gehen langsamer und
bleiben länger liegen.
*/

interface Temper {
  readonly speed: number;
  readonly restMs: number;
  readonly restSpanMs: number;
  /**
  So viele Pixel Weg liegen zwischen zwei Laufbildern.
  */
  readonly pace: number;
}

const DOG: Temper = { speed: 20, restMs: 4000, restSpanMs: 9000, pace: 3 };
const SHORT_LEGS: Temper = { speed: 15, restMs: 4000, restSpanMs: 9000, pace: 2 };
const CAT: Temper = { speed: 12, restMs: 9000, restSpanMs: 21_000, pace: 2 };

function temperOf(kind: PetKind): Temper {
  if (isCat(kind)) {
    return CAT;
  }
  return kind === 'dachshund' || kind === 'westie' ? SHORT_LEGS : DOG;
}

/**
Wo der Hund hinläuft, wenn ihn jemand krault: dicht vor die Figur, auf die Seite, in die sie schaut.
*/
export function pettingSpot(actors: readonly Actor[]): Point | undefined {
  const friend = actors.find(
    (actor) => actor.activity?.gear === 'dog' && actor.arrivedAt !== null && !actor.departed,
  );
  return friend === undefined ? undefined : { x: friend.x + friend.facing * 11, y: friend.y + 1 };
}

function pointIn(scene: Scene, random: () => number): Point | undefined {
  const area = scene.strolls[Math.floor(random() * scene.strolls.length)];
  if (area === undefined) {
    return undefined;
  }
  const point = {
    x: area.left + random() * (area.right - area.left),
    y: area.top + 4 + random() * (area.bottom - area.top),
  };
  // Liegt der Punkt im Wasser oder im Beet, gilt er nicht; beim nächsten Mal wird neu gewürfelt.
  return isBlocked(terrainOf(scene), point) ? undefined : point;
}

export class Pet {
  readonly #random: () => number;
  readonly #temper: Temper;
  /**
  Das erste Tier wartet vor der Tür; die anderen suchen sich einen freien Fleck.
  */
  readonly #isAtDoor: boolean;
  #route: Point[] = [];
  #friend: Point | undefined;
  #restUntil = 0;
  #distance = 0;
  readonly kind: PetKind;
  x = 0;
  y = 0;
  facing: 1 | -1 = 1;
  /**
  Welches der sechs Bilder gerade gilt.
  */
  frame = PET_SIT;

  constructor(kind: PetKind, scene: Scene, random: () => number, isAtDoor = true) {
    this.kind = kind;
    this.#random = random;
    this.#temper = temperOf(kind);
    this.#isAtDoor = isAtDoor;
    this.#place(scene);
  }

  #place(scene: Scene): void {
    let spot: Point | undefined;
    const attempts = this.#isAtDoor ? 0 : 12;
    for (let attempt = 0; spot === undefined && attempt < attempts; attempt += 1) {
      spot = pointIn(scene, this.#random);
    }
    this.x = spot?.x ?? scene.door.x + 24;
    this.y = spot?.y ?? scene.door.y + 14;
  }

  #settle(timeMs: number, scene: Scene): void {
    this.#route = [];
    if (timeMs < this.#restUntil) {
      return;
    }
    if (this.#restUntil === 0 || this.frame < PET_REST) {
      // Gerade angekommen: ruhen oder hinsetzen.
      this.frame = this.#random() < 0.5 ? PET_REST : PET_SIT;
      this.#restUntil = timeMs + this.#temper.restMs + this.#random() * this.#temper.restSpanMs;
      return;
    }
    const target = pointIn(scene, this.#random);
    if (target === undefined) {
      return;
    }
    this.#route = findPath(scene, this, target);
    this.frame = 0;
  }

  /**
  Jemand krault das Tier: es läuft hin und setzt sich davor. Ohne Angabe zieht es wieder seiner Wege.
  */
  #follow(friend: Point | undefined, scene: Scene): void {
    const isSame = friend?.x === this.#friend?.x && friend?.y === this.#friend?.y;
    if (isSame) {
      return;
    }
    this.#friend = friend;
    this.#route = friend === undefined ? [] : findPath(scene, this, friend);
    this.#restUntil = 0;
  }

  step(deltaSeconds: number, timeMs: number, scene: Scene, friend?: Point): void {
    this.#follow(friend, scene);
    const next = this.#route[0];
    if (next === undefined && this.#friend !== undefined) {
      this.frame = PET_SIT;
      return;
    }
    if (next === undefined) {
      this.#settle(timeMs, scene);
      return;
    }
    const dx = next.x - this.x;
    const dy = next.y - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) {
      this.#route.shift();
      return;
    }
    const stride = Math.min(distance, this.#temper.speed * deltaSeconds);
    this.x += (dx / distance) * stride;
    this.y += (dy / distance) * stride;
    this.#distance += stride;
    this.facing = dx >= 0 ? 1 : -1;
    this.frame = Math.floor(this.#distance / this.#temper.pace) % 4;
  }

  /**
  Nach einem Wechsel des Schauplatzes sucht es sich dort wieder seinen Anfang.
  */
  reset(scene: Scene): void {
    this.#place(scene);
    this.#route = [];
    this.#friend = undefined;
    this.#restUntil = 0;
    this.frame = PET_SIT;
  }
}

function pick<T>(list: readonly T[], random: () => number, fallback: T): T {
  return list[Math.floor(random() * list.length)] ?? fallback;
}

/**
Wer heute da ist: ein Hund vor der Tür (er kommt, wenn ihn jemand krault),
eine Katze und ein zweiter Hund anderer Art.
*/
export function createPets(scene: Scene, random: () => number): readonly Pet[] {
  const first = pick(DOG_KINDS, random, 'mutt');
  const others = DOG_KINDS.filter((kind) => kind !== first);
  return [
    new Pet(first, scene, random),
    new Pet(pick(CAT_KINDS, random, 'ginger-cat'), scene, random, false),
    new Pet(pick(others, random, 'collie'), scene, random, false),
  ];
}

/**
Ein Schritt für alle; nur das erste Tier folgt dem, der es krault.
*/
export function stepPets(
  pets: readonly Pet[],
  deltaSeconds: number,
  timeMs: number,
  scene: Scene,
  friend?: Point,
): void {
  for (const [index, pet] of pets.entries()) {
    pet.step(deltaSeconds, timeMs, scene, index === 0 ? friend : undefined);
  }
}
