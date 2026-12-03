import type { AgentView } from '../../protocol/world.ts';
import type { BubbleKind } from '../art/bubbles.ts';
import type { LifeStage } from '../model/age.ts';
import { bodyRow } from '../model/age.ts';
import type { Pose } from '../model/poses.ts';
import { CLIMB_POSES, WALK_POSES } from '../model/poses.ts';
import type { Activity } from './activities.ts';
import { beatAt } from './activities.ts';

/**
Die Übersetzung von „was meldet der Agent“ in „wie sieht die Figur aus“.
Reine Funktionen ohne Zustand. Was die Figur tut, steht im Katalog der
Tätigkeiten (`activities.ts`); hier wird daraus die Haltung im Augenblick.
*/

/**
Das Zeichen in der Sprechblase; `null`, wenn die Figur nichts zu melden hat.
*/
export function bubbleFor(agent: AgentView, timeMs: number): BubbleKind | null {
  if (agent.state === 'gone') {
    return null;
  }
  if (agent.asleep) {
    return 'asleep';
  }
  switch (agent.state) {
    case 'idle': {
      return null;
    }
    case 'thinking': {
      const step = Math.floor(timeMs / 500) % 3;
      return step === 0 ? 'thinking1' : step === 1 ? 'thinking2' : 'thinking3';
    }
    case 'working': {
      return agent.activity ?? 'other';
    }
    case 'waiting': {
      return 'waiting';
    }
    case 'blocked': {
      return 'blocked';
    }
    case 'error': {
      return 'error';
    }
    case 'done': {
      return 'done';
    }
  }
}

export interface PoseInput {
  /**
  Was die Figur gerade tut; `null` auf dem Heimweg.
  */
  readonly activity: Activity | null;
  readonly moving: boolean;
  /**
  Zurückgelegter Weg in Pixeln — bestimmt das Laufbild, damit die Füße nicht rutschen.
  */
  readonly distance: number;
  /**
  Ist sie an ihrem Platz angekommen (oder macht beim Umherziehen gerade Halt)?
  */
  readonly settled: boolean;
  /**
  Wie hoch die Figur gerade hängt, in Pixeln.
  */
  readonly lift: number;
  /**
  Ist sie oben angekommen?
  */
  readonly atTop: boolean;
  /**
  Sekunden, um einen eigenen Versatz je Figur verschoben, damit nicht alle im Takt handeln.
  */
  readonly seconds: number;
}

/**
Ein Schritt ist zwölf Pixel lang und hat acht Bilder.
*/
const STRIDE_PIXELS = 12;

function pick<T>(list: readonly T[], index: number, fallback: T): T {
  return list[((index % list.length) + list.length) % list.length] ?? fallback;
}

export function poseFor(input: PoseInput): Pose {
  if (input.lift > 0) {
    if (input.atTop) {
      return input.seconds % 5 < 2 ? 'climb-1' : 'look';
    }
    return pick(CLIMB_POSES, Math.floor(input.lift / 4), 'climb-0');
  }
  if (input.moving) {
    return pick(WALK_POSES, Math.floor((input.distance / STRIDE_PIXELS) * 8), 'walk-0');
  }
  if (input.activity === null || !input.settled) {
    return 'stand';
  }
  return beatAt(input.activity, input.seconds);
}

/**
Wie weit der Kopf in einer Haltung absinkt — dort setzt die Sprechblase an.
*/
export function headDrop(pose: Pose): number {
  if (pose === 'sit' || pose === 'sip' || pose === 'sip-start') {
    return 6;
  }
  if (pose === 'kneel') {
    return 4;
  }
  return pose === 'bend' ? 2 : 0;
}

/**
Wo die Hand in einer Haltung ist, relativ zu den Füßen: nach vorn und nach oben (negativ).
*/
export function handOf(
  pose: Pose,
  stage: LifeStage = 'adult',
): { readonly x: number; readonly y: number } {
  let height = 15;
  if (pose === 'sip' || pose === 'look' || pose === 'photo') {
    height = 7;
  } else if (pose === 'sip-start' || pose === 'camera-ready') {
    height = 11;
  }
  return { x: 5, y: bodyRow(stage, pose, height) + headDrop(pose) - 24 };
}
