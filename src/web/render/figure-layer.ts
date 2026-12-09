import type { Bubbles } from '../art/bubbles.ts';
import { buildBubbles } from '../art/bubbles.ts';
import { drawGlider } from '../art/companions.ts';
import { FIGURE_FOOT_X, FIGURE_HEIGHT, FIGURE_WIDTH } from '../art/figures.ts';
import { drawText, textWidth } from '../art/font.ts';
import { drawGear } from '../art/gear.ts';
import { SHADOW } from '../art/ground.ts';
import type { HappeningArt } from '../art/happenings/index.ts';
import { HAPPENING_ART } from '../art/happenings/index.ts';
import { buildPet } from '../art/pets.ts';
import type { Theme } from '../art/themes.ts';
import type { Rgb, Sprite } from '../gfx/surface.ts';
import { rgb, Surface } from '../gfx/surface.ts';
import { headDropOf } from '../model/age.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import type { Play } from '../model/happening.ts';
import type { PetKind } from '../model/pets.ts';
import { PET_ORIGIN_X } from '../model/pets.ts';
import type { Pose } from '../model/poses.ts';
import type { Scene } from '../scene/types.ts';
import { bubbleFor, handOf, headDrop, poseFor } from '../sim/behaviour.ts';
import type { Pet } from '../sim/pets.ts';
import type { Actor } from '../sim/troupe.ts';
import { labelOf, sourceColor } from './labels.ts';
import type { Sink } from './sink.ts';
import type { Wardrobe } from './wardrobe.ts';

const SAFETY_LINE: Rgb = rgb('#c6ad72');
/**
Der Gleitschirm kommt alle knapp zwei Minuten vorbei, wie im Easteregg.
*/
const GLIDER_CYCLE_SECONDS = 110;
const CALL_RED = rgb('#e2392b');
const CALL_RIM = rgb('#7d1810');
const CALL_WHITE = rgb('#ffffff');

export interface FigureFrame {
  readonly timeMs: number;
  readonly showNames: boolean;
  readonly calm: boolean;
  /**
  Der echte Hund ist unterwegs; wer ihn krault, bekommt dann keinen gemalten dazu.
  */
  readonly pets?: readonly Pet[];
}

/**
Ist die Figur bei ihrer Tätigkeit angekommen (oder macht beim Umherziehen gerade Halt)?
*/
function isSettled(actor: Actor): boolean {
  if (actor.moving || actor.activity === null) {
    return false;
  }
  return actor.spot === null ? actor.activity.roam === true : actor.arrivedAt !== null;
}

function secondsOf(actor: Actor, frame: FigureFrame): number {
  return (frame.calm ? 0 : frame.timeMs / 1000) + actor.offset;
}

function poseOf(actor: Actor, frame: FigureFrame): Pose {
  const pose = usualPoseOf(actor, frame);
  // Wer einem Ereignis nachschaut, hebt die Hand über die Augen — aber nur aus dem Stand.
  return pose === 'stand' && actor.watching !== null ? 'look' : pose;
}

function usualPoseOf(actor: Actor, frame: FigureFrame): Pose {
  return poseFor({
    activity: actor.activity,
    moving: actor.moving,
    distance: actor.distance,
    settled: isSettled(actor),
    lift: actor.lift,
    atTop: actor.spot?.climb !== undefined && actor.lift >= actor.spot.climb,
    seconds: secondsOf(actor, frame),
  });
}

/**
Wie hoch die Füße über dem Boden sind: auf der Bank ein Stück, am Turm viel, beim Hüpfen kurz.
*/
function raiseOf(actor: Actor, pose: Pose, frame: FigureFrame): number {
  const isAtRest = isSettled(actor);
  const seat = isAtRest && headDrop(pose) === 6 ? (actor.spot?.seat ?? 0) : 0;
  const hop =
    isAtRest && actor.activity?.bounce === true && !frame.calm
      ? Math.round(Math.abs(Math.sin(frame.timeMs / 170 + actor.offset)) * 3)
      : 0;
  return Math.round(actor.lift) + seat + hop;
}

/**
Bei Nacht bleiben die Zeichen lesbar: nur halb so stark eingefärbt.
*/
function soften(factor: number): number {
  return factor * 0.35 + 0.65;
}

/**
Die Pixelfläche über der gemalten Welt: Figuren mit Zubehör, Sprechblasen und
Namen, der Hund und alles Kleine, das am Himmel und über der Wiese unterwegs ist.
Die Fläche wird zwischen den Schichten geleert und neu benutzt.
*/
export class FigureLayer {
  readonly #overlay = new Surface(STAGE_WIDTH, STAGE_HEIGHT);
  readonly #bubbles: Bubbles = buildBubbles();
  readonly #petFrames = new Map<PetKind, readonly Sprite[]>();
  readonly #wardrobe: Wardrobe;
  #dirty = false;
  #scene: Scene;
  #theme: Theme;

  constructor(wardrobe: Wardrobe, scene: Scene, theme: Theme) {
    this.#wardrobe = wardrobe;
    this.#scene = scene;
    this.#theme = theme;
  }

  /**
  Das Sicherungsseil am Turm: oben eingehängt, unten am Gurt.
  */
  #drawSafetyLine(actor: Actor): void {
    const climb = actor.spot?.climb ?? actor.lift;
    const anchorY = Math.round(actor.y - climb - 16);
    const x = Math.round(actor.x) - 4;
    const beltY = Math.round(actor.y - actor.lift) - 12 + headDropOf(actor.stage, 'climb-0');
    this.#overlay.rect(x - 4, anchorY, 10, 1, SAFETY_LINE);
    for (let y = anchorY; y <= beltY; y += 1) {
      this.#overlay.set(x, y, SAFETY_LINE);
    }
    this.#overlay.line(x, beltY, x + 4, beltY + 2, SAFETY_LINE);
  }

  /**
  Hat die Figur gerade etwas in der Hand? Dann bleibt der Gehstock weg.
  */
  #isHoldingGear(actor: Actor, frame: FigureFrame): boolean {
    const gear = actor.activity?.gear;
    const isRealDogComing = !frame.calm && gear === 'dog' && (frame.pets?.length ?? 0) > 0;
    if (isRealDogComing || gear === undefined || actor.lift > 0) {
      return false;
    }
    const isCarrying = actor.moving && actor.activity?.roam === true;
    return isCarrying || isSettled(actor);
  }

  #drawHeldGear(actor: Actor, pose: Pose, raise: number, frame: FigureFrame): void {
    const gear = actor.activity?.gear;
    if (gear === undefined || !this.#isHoldingGear(actor, frame)) {
      return;
    }
    const hand = handOf(pose, actor.stage);
    drawGear(gear, {
      surface: this.#overlay,
      x: Math.round(actor.x),
      y: Math.round(actor.y),
      facing: actor.facing,
      raise,
      handX: hand.x,
      handY: hand.y,
      seconds: secondsOf(actor, frame),
      tint: this.#theme.tint,
      ...(actor.spot?.water !== undefined && { water: actor.spot.water }),
    });
  }

  /**
  Wer auf den Menschen wartet, bekommt ein rotes Ausrufezeichen, das hüpft, und einen Ring am Boden,
  der sich ausbreitet. Es ist das Einzige im Bild, das laut sein darf — und bleibt auch nachts rot.
  */
  #drawCall(actor: Actor, x: number, head: number, frame: FigureFrame): void {
    const seconds = frame.calm ? 0 : frame.timeMs / 1000;
    const hop = Math.round(Math.abs(Math.sin(seconds * 3.8)) * 3);
    const centerY = head - 8 - hop;
    this.#overlay.disc(x, centerY, 6, 6, CALL_RIM);
    this.#overlay.disc(x, centerY, 5, 5, CALL_RED);
    this.#overlay.rect(x - 1, centerY - 3, 2, 4, CALL_WHITE);
    this.#overlay.rect(x - 1, centerY + 2, 2, 2, CALL_WHITE);
    if (frame.calm) {
      return;
    }
    const spread = (seconds * 0.7) % 1;
    const feet = Math.round(actor.y) + 1;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.14) {
      this.#overlay.blend(
        Math.round(x + Math.cos(angle) * (5 + spread * 11)),
        Math.round(feet + Math.sin(angle) * (2 + spread * 4)),
        CALL_RED,
        (1 - spread) * 0.85,
      );
    }
  }

  #drawBubble(actor: Actor, x: number, head: number, frame: FigureFrame): void {
    const kind = bubbleFor(actor.agent, frame.calm ? 0 : frame.timeMs);
    if (kind === null) {
      return;
    }
    if (kind === 'waiting') {
      this.#drawCall(actor, x, head, frame);
      return;
    }
    const tint = this.#theme.tint;
    const softTint: Rgb = [soften(tint[0]), soften(tint[1]), soften(tint[2])];
    const bubble = this.#bubbles[kind];
    this.#overlay.blit(bubble, x - Math.floor(bubble.width / 2), head - bubble.height, {
      tint: softTint,
    });
  }

  /**
  Szene und Tageszeit, nach denen sich Farbstich, Himmel und Segelboot richten.
  */
  use(scene: Scene, theme: Theme): void {
    this.#scene = scene;
    this.#theme = theme;
  }

  /**
  Gibt die Fläche an die Senke weiter, falls seit dem letzten Mal etwas darauf kam.
  */
  flush(sink: Sink): void {
    if (!this.#dirty) {
      return;
    }
    sink.pixels(this.#overlay);
    this.#overlay.clear();
    this.#dirty = false;
  }

  drawActor(actor: Actor, frame: FigureFrame): void {
    this.#dirty = true;
    const pose = poseOf(actor, frame);
    const sprite = this.#wardrobe.figureOf(actor)[pose];
    const x = Math.round(actor.x);
    const y = Math.round(actor.y);
    const isFlip = actor.facing === -1;
    const raise = raiseOf(actor, pose, frame);
    if (actor.lift > 0) {
      this.#drawSafetyLine(actor);
    }
    const left = x - (isFlip ? FIGURE_WIDTH - 1 - FIGURE_FOOT_X : FIGURE_FOOT_X);
    const top = y - raise - (FIGURE_HEIGHT - 1);
    this.#overlay.blit(sprite, left, top, { flip: isFlip, tint: this.#theme.tint });
    const cane = this.#wardrobe.caneOf(actor, pose);
    if (cane !== undefined && !this.#isHoldingGear(actor, frame)) {
      this.#overlay.blit(cane, left, top, { flip: isFlip, tint: this.#theme.tint });
    }
    this.#drawHeldGear(actor, pose, raise, frame);
  }

  drawPet(pet: Pet): void {
    this.#dirty = true;
    let frames = this.#petFrames.get(pet.kind);
    if (frames === undefined) {
      frames = buildPet(pet.kind);
      this.#petFrames.set(pet.kind, frames);
    }
    const sprite = frames[pet.frame];
    if (sprite === undefined) {
      return;
    }
    const originX = pet.facing === 1 ? PET_ORIGIN_X : sprite.width - 1 - PET_ORIGIN_X;
    this.#overlay.blit(sprite, Math.round(pet.x) - originX, Math.round(pet.y) - sprite.height, {
      flip: pet.facing === -1,
      tint: this.#theme.tint,
    });
  }

  /**
  Sprechblase über dem Kopf und, wenn gewünscht, der Name unter den Füßen.
  */
  drawSigns(actor: Actor, frame: FigureFrame): void {
    this.#dirty = true;
    const pose = poseOf(actor, frame);
    const x = Math.round(actor.x) + actor.facing * 2;
    const feet = Math.round(actor.y) - raiseOf(actor, pose, frame);
    const head = feet - (FIGURE_HEIGHT - 1) + headDrop(pose) + headDropOf(actor.stage, pose);
    this.#drawBubble(actor, x, head, frame);
    const name = labelOf(actor.agent);
    if (name === '' || !frame.showNames) {
      return;
    }
    const width = textWidth(name);
    const left = Math.round(actor.x) - Math.floor(width / 2);
    const baseline = Math.min(Math.round(actor.y) - Math.round(actor.lift) + 3, STAGE_HEIGHT - 7);
    drawText(this.#overlay, name, left, baseline, rgb(sourceColor(actor.agent.source)));
  }

  /**
  Eine Schicht des laufenden Weltereignisses, falls es dort etwas zu zeichnen hat.
  */
  drawHappening(play: Play, layer: keyof HappeningArt): void {
    const draw = HAPPENING_ART[play.happening.drawing]?.[layer];
    if (draw === undefined) {
      return;
    }
    draw({ surface: this.#overlay, play, scene: this.#scene, theme: this.#theme });
    this.#dirty = true;
  }

  drawGlider(time: number): void {
    const seconds = (time / 1000) % GLIDER_CYCLE_SECONDS;
    if (seconds < 28 || seconds >= 100) {
      return;
    }
    const progress = (seconds - 28) / 72;
    const band = this.#scene.cloudBand;
    const x = Math.round(STAGE_WIDTH + 30 - progress * (STAGE_WIDTH + 60));
    const y = Math.round(band.bottom + 12 + 14 * Math.sin(progress * Math.PI));
    drawGlider(this.#overlay, x, y, Math.sin(seconds / 2) * 1.5);
    this.#dirty = true;
  }

  /**
  Ein Segelboot, das gemächlich über das Meer zieht.
  */
  drawSail(time: number): void {
    const sail = this.#scene.sail;
    if (sail === undefined) {
      return;
    }
    const span = STAGE_WIDTH + 80;
    const x = Math.round(span - (((time / 1000) * 2.2 + 300) % span) - 40);
    const y = sail.y + Math.round(Math.sin(time / 1400) * 0.6);
    const tint = this.#theme.tint;
    const paint = (dx: number, dy: number, w: number, h: number, hex: string): void => {
      const color = rgb(hex);
      this.#overlay.rect(x + dx, y + dy, w, h, [
        color[0] * tint[0],
        color[1] * tint[1],
        color[2] * tint[2],
      ]);
    };
    paint(0, 0, 16, 3, '#98734c');
    paint(2, 3, 12, 1, '#745b3e');
    paint(8, -15, 1, 15, '#745b3e');
    for (let row = 0; row < 13; row += 1) {
      paint(9, -14 + row, Math.round(row * 0.55) + 1, 1, '#f4efdc');
      paint(7 - Math.round(row * 0.35), -12 + row, Math.round(row * 0.35) + 1, 1, '#e6e0cb');
    }
    paint(8, -17, 3, 2, '#ad5846');
    this.#dirty = true;
  }

  /**
  Zwei Möwen kreisen hoch oben.
  */
  drawGulls(time: number): void {
    if (this.#theme.lamps > 0.5) {
      return;
    }
    const seconds = time / 1000;
    const white = rgb('#f4efdc');
    for (let gull = 0; gull < 2; gull += 1) {
      const x = Math.round(
        STAGE_WIDTH * (0.3 + gull * 0.35) + Math.sin(seconds * 0.2 + gull * 3) * 70,
      );
      const y = Math.round(
        this.#scene.cloudBand.bottom + 16 + gull * 9 + Math.cos(seconds * 0.27 + gull) * 8,
      );
      const isUp = Math.floor(seconds * 2.5 + gull) % 2 === 0;
      this.#overlay.rect(x - 3, isUp ? y - 1 : y + 1, 2, 1, white);
      this.#overlay.rect(x - 1, y, 2, 1, white);
      this.#overlay.rect(x + 1, isUp ? y - 1 : y + 1, 2, 1, white);
    }
    this.#dirty = true;
  }

  /**
  Schmetterlinge am Tag; bei Dunkelheit leuchten stattdessen die gemalten Glühwürmchen.
  */
  drawButterflies(time: number): void {
    this.#dirty = true;
    if (this.#theme.lamps > 0.5) {
      return;
    }
    const seconds = time / 1000;
    for (let index = 0; index < 7; index += 1) {
      const x = 50 + index * 97 + Math.sin(seconds * 0.31 + index * 2.1) * 46;
      const y = STAGE_HEIGHT * 0.7 + (index % 4) * 22 + Math.sin(seconds * 0.47 + index) * 12;
      const wrappedX = ((x % STAGE_WIDTH) + STAGE_WIDTH) % STAGE_WIDTH;
      const isWings = Math.floor(seconds * 6 + index) % 2 === 0;
      const color = rgb(index % 2 === 0 ? '#f4efdc' : '#e6c15f');
      this.#overlay.set(wrappedX - 1, isWings ? y - 1 : y, color);
      this.#overlay.set(wrappedX + 1, isWings ? y - 1 : y, color);
      this.#overlay.set(wrappedX, y, SHADOW);
    }
  }
}
