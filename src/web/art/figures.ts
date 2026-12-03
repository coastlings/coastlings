import { hashText } from '../../protocol/names.ts';
import type { Sprite } from '../gfx/surface.ts';
import { rgb, Surface } from '../gfx/surface.ts';
import type { LifeStage } from '../model/age.ts';
import { bodyRow, lanternDropOf } from '../model/age.ts';
import type { Pose } from '../model/poses.ts';
import { POSES } from '../model/poses.ts';

/**
Kleine Küstenbewohner, im Code gezeichnet. Bau und Farben liegen fest,
Pixel für Pixel: Mantel mit Lichtkante, Schal, Rucksack, acht Laufbilder
mit stehendem Standfuß.

Alles Weitere in der Wiese richtet sich nach diesen Figuren: gedeckte
Farben, flache Flächen, keine dunklen Umrisse.
*/

export type Outfit = 'rust' | 'teal' | 'olive' | 'plum' | 'sun' | 'maintenance' | 'rain' | 'fog';

export const OUTFITS: readonly Outfit[] = [
  'rust',
  'teal',
  'olive',
  'plum',
  'sun',
  'maintenance',
  'rain',
  'fog',
];

interface Palette {
  readonly skin: string;
  readonly shade: string;
  readonly hair: string;
  readonly coat: string;
  readonly light: string;
  readonly trousers: string;
  readonly scarf: string;
  readonly pack?: string;
  readonly beanie?: string;
  readonly cap?: string;
  readonly hood?: boolean;
  readonly lantern?: boolean;
}

const PALETTES: Readonly<Record<Outfit, Palette>> = {
  rust: {
    skin: '#c58f68',
    shade: '#94614c',
    hair: '#322a2a',
    coat: '#ad5846',
    light: '#ce7958',
    trousers: '#303c48',
    scarf: '#d8b46b',
    pack: '#64725a',
  },
  teal: {
    skin: '#dfb791',
    shade: '#b88264',
    hair: '#624638',
    coat: '#427775',
    light: '#6b9790',
    trousers: '#4a4854',
    scarf: '#d6a24d',
    pack: '#a46d48',
    beanie: '#c69a4d',
  },
  olive: {
    skin: '#b98361',
    shade: '#89583f',
    hair: '#303132',
    coat: '#687253',
    light: '#8e9870',
    trousers: '#49494a',
    scarf: '#b36b4a',
    pack: '#9b7955',
  },
  plum: {
    skin: '#deb18c',
    shade: '#a47a61',
    hair: '#453b37',
    coat: '#776078',
    light: '#a18198',
    trousers: '#384751',
    scarf: '#c7b485',
    pack: '#57716d',
    beanie: '#6c8990',
  },
  sun: {
    skin: '#c99f7d',
    shade: '#987359',
    hair: '#79736b',
    coat: '#b8aa88',
    light: '#d8c9a3',
    trousers: '#344351',
    scarf: '#aa4d3d',
    cap: '#293c4a',
  },
  maintenance: {
    skin: '#c99f7d',
    shade: '#987359',
    hair: '#79736b',
    coat: '#697b80',
    light: '#97a6a2',
    trousers: '#344351',
    scarf: '#ba6d42',
    cap: '#c79b4a',
  },
  rain: {
    skin: '#c99f7d',
    shade: '#987359',
    hair: '#79736b',
    coat: '#bd963d',
    light: '#e2bc55',
    trousers: '#354858',
    scarf: '#b9ae88',
    hood: true,
  },
  fog: {
    skin: '#c99f7d',
    shade: '#987359',
    hair: '#79736b',
    coat: '#445565',
    light: '#687b87',
    trousers: '#323c45',
    scarf: '#c89848',
    cap: '#293c4a',
    lantern: true,
  },
};

/**
Die Figur steht in einem Feld von 20 × 25 Pixeln; die Füße stehen bei x = 8 auf der untersten Zeile.
*/
export const FIGURE_WIDTH = 20;
export const FIGURE_HEIGHT = 25;
export const FIGURE_FOOT_X = 8;

/**
Mit dem Alter wird das Haar grau und zuletzt weiß — auch das, was unter Mütze und Kappe hervorschaut.
*/
const AGED_HAIR: Partial<Record<LifeStage, string>> = { senior: '#a9a59c', elder: '#ebe7dc' };

function paletteFor(outfit: Outfit, stage: LifeStage): Palette {
  const palette = PALETTES[outfit];
  const hair = AGED_HAIR[stage];
  return hair === undefined ? palette : { ...palette, hair };
}

export const SWING = [-2, -1, 0, 1, 2, 1, 0, -1] as const;
const STRIDE = [3, 2, 0, -2, -3, -2, 0, 2] as const;
const LIFT = [0, 0, 0, 0, 0, 1, 2, 1] as const;

function at(list: readonly number[], index: number): number {
  return list[index] ?? 0;
}

interface PoseContext {
  readonly surface: Surface;
  readonly palette: Palette;
  readonly outfit: Outfit;
  readonly stage: LifeStage;
  readonly pose: Pose;
  /**
  Wohin eine Zeilenkante der erwachsenen Figur in diesem Alter rückt.
  */
  readonly row: (edge: number) => number;
  readonly stoop: number;
  readonly isSitting: boolean;
  readonly isCrouching: boolean;
  readonly isWalking: boolean;
  readonly isClimbing: boolean;
  readonly step: number;
  readonly climbStep: number;
  readonly swing: number;
  readonly bob: number;
  /**
  Oberkörper und Kopf sinken beim Sitzen und Knien um so viele Pixel ab.
  */
  readonly lower: number;
}

function sinkFor(pose: Pose, isSitting: boolean, bob: number): number {
  if (isSitting) {
    return 6;
  }
  if (pose === 'kneel') {
    return 4;
  }
  if (pose === 'bend') {
    return 2;
  }
  return bob;
}

function poseContext(outfit: Outfit, pose: Pose, stage: LifeStage): PoseContext {
  const isSitting = pose === 'sit' || pose === 'sip-start' || pose === 'sip';
  const isWalking = pose.startsWith('walk-');
  const isClimbing = pose.startsWith('climb-');
  const frame = Number(pose.slice(-1));
  const step = isWalking ? frame : 0;
  const bob = isWalking && (step === 2 || step === 6) ? -1 : 0;
  return {
    surface: new Surface(FIGURE_WIDTH, FIGURE_HEIGHT),
    palette: paletteFor(outfit, stage),
    outfit,
    stage,
    pose,
    row: (edge) => bodyRow(stage, pose, edge),
    stoop: stage === 'elder' ? 2 : 0,
    isSitting,
    isCrouching: pose === 'bend' || pose === 'kneel',
    isWalking,
    isClimbing,
    step,
    climbStep: isClimbing ? frame : 0,
    swing: isWalking ? at(SWING, step) : 0,
    bob,
    lower: sinkFor(pose, isSitting, bob),
  };
}

function fill(
  c: PoseContext,
  x: number,
  top: number,
  bottom: number,
  w: number,
  color: string,
): void {
  const start = Math.min(top, bottom - 1);
  c.surface.rect(x, start, w, bottom - start, rgb(color));
}

function px(c: PoseContext, x: number, y: number, w: number, h: number, color: string): void {
  fill(c, x, c.row(y), c.row(y + h), w, color);
}

/**
Ein Arm oder Bein: eine Kette aus 2 × 2 Pixeln von einem Punkt zum anderen.
*/
function chain(
  c: PoseContext,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let index = 0; index <= steps; index += 1) {
    c.surface.rect(
      Math.round(x1 + ((x2 - x1) * index) / steps),
      Math.round(y1 + ((y2 - y1) * index) / steps),
      2,
      2,
      rgb(color),
    );
  }
}

/**
Ein Glied wird an der Unterkante seiner Pixel verschoben, damit der Fuß auf dem Boden bleibt.
*/
function limb(c: PoseContext, x1: number, y1: number, x2: number, y2: number, color: string): void {
  chain(c, x1, c.row(y1 + 2) - 2, x2, c.row(y2 + 2) - 2, color);
}

/**
Der Kopf beugt sich im hohen Alter nach vorn.
*/
const HEAD_BOTTOM = 9;

function upper(c: PoseContext, x: number, y: number, w: number, h: number, color: string): void {
  const shift = y < HEAD_BOTTOM ? c.stoop : 0;
  fill(c, x + shift, c.row(y) + c.lower, c.row(y + h) + c.lower, w, color);
}

function upperLimb(
  c: PoseContext,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
): void {
  chain(c, x1, c.row(y1 + 2) - 2 + c.lower, x2, c.row(y2 + 2) - 2 + c.lower, color);
}

function drawPack(c: PoseContext): void {
  const { pack } = c.palette;
  if (pack === undefined || c.isSitting || c.stage === 'toddler') {
    return;
  }
  upper(c, 2, 10, 4, 7, pack);
  upper(c, 2, 12, 1, 4, '#39453e');
  upper(c, 3, 10, 2, 1, '#bdad82');
}

function drawHead(c: PoseContext): void {
  const p = c.palette;
  upper(c, 5, 3, 7, 5, p.hair);
  upper(c, 7, 4, 5, 5, p.skin);
  upper(c, 11, 5, 2, 2, p.skin);
  upper(c, 7, 7, 2, 2, p.shade);
  upper(c, 11, 5, 1, 1, '#30312d');
  upper(c, 6, 3, 6, 1, p.hair);
  if (c.outfit !== 'rust') {
    return;
  }
  upper(c, 5, 2, 4, 2, p.hair);
  upper(c, 4, 4, 2, 3, p.hair);
  upper(c, 10, 5, 3, 1, '#384340');
}

function drawHeadwear(c: PoseContext): void {
  const p = c.palette;
  if (p.beanie !== undefined) {
    upper(c, 6, 1, 5, 2, p.beanie);
    upper(c, 5, 3, 7, 2, p.beanie);
    upper(c, 5, 4, 7, 1, '#e0ba70');
  }
  if (p.cap !== undefined) {
    upper(c, 5, 2, 7, 2, p.cap);
    upper(c, 8, 4, 6, 1, p.cap);
    upper(c, 10, 2, 1, 1, '#b5a77d');
    upper(c, 9, 8, 3, 1, '#b6afa0');
  }
  if (p.hood !== true) {
    return;
  }
  upper(c, 5, 2, 7, 2, p.light);
  upper(c, 4, 4, 3, 6, p.coat);
  upper(c, 5, 3, 1, 5, p.light);
  if (AGED_HAIR[c.stage] !== undefined) {
    upper(c, 7, 4, 2, 1, p.hair);
  }
}

function drawBackArm(c: PoseContext): void {
  const p = c.palette;
  if (c.isClimbing) {
    const hand = at([3, 5, 7, 5], c.climbStep);
    upperLimb(c, 5, 10, 4, hand, p.coat);
    upper(c, 4, hand - 1, 2, 2, p.skin);
  } else if (c.isWalking) {
    upperLimb(c, 5, 10, 4 - c.swing, 14, p.coat);
    upper(c, 4 - c.swing, 15, 2, 2, p.shade);
  }
}

function drawTorso(c: PoseContext): void {
  const p = c.palette;
  upper(c, 5, 9, 7, c.isSitting || c.isCrouching ? 6 : 8, p.coat);
  upper(c, 6, 10, 2, c.isSitting ? 4 : 6, p.light);
  upper(c, 11, 10, 1, 6, p.shade);
  upper(c, 7, 9, 5, 1, p.scarf);
  upper(c, 9, 10, 2, 3, p.scarf);
  if (c.stoop > 0) {
    upper(c, 12, 9, c.stoop, 2, p.coat);
    upper(c, 12, 9, c.stoop, 1, p.scarf);
    upper(c, 4, 10, 1, 3, p.coat);
  }
  if (c.outfit !== 'maintenance') {
    return;
  }
  upper(c, 5, 15, 7, 2, '#b76639');
  upper(c, 7, 16, 2, 3, '#dba34b');
}

function handHeight(pose: Pose): number {
  if (pose === 'sip' || pose === 'look' || pose === 'photo') {
    return 7;
  }
  if (pose === 'sip-start' || pose === 'camera-ready') {
    return 11;
  }
  return 15;
}

function drawHeldItem(c: PoseContext, handY: number): void {
  const { pose } = c;
  if (pose === 'sip' || pose === 'sip-start') {
    upper(c, 13, handY - 1, 2, 3, '#d7d1b6');
    return;
  }
  if (pose === 'look') {
    upper(c, 11, 5, 4, 1, c.palette.skin);
    return;
  }
  if (pose !== 'photo' && pose !== 'camera-ready') {
    return;
  }
  upper(c, 12, handY - 2, 5, 3, '#303c45');
  upper(c, 16, handY - 1, 2, 2, '#20313b');
  upper(c, 14, handY - 2, 1, 1, '#a2b7b8');
}

function drawStillFrontArm(c: PoseContext): void {
  const p = c.palette;
  const { pose } = c;
  const handY = handHeight(pose);
  upperLimb(c, 11, 10, 12, handY, p.coat);
  upper(c, 12, handY, 2, 2, p.skin);
  drawHeldItem(c, handY);
}

function drawFrontArm(c: PoseContext): void {
  const p = c.palette;
  if (c.isClimbing) {
    const hand = at([7, 5, 3, 5], c.climbStep);
    upperLimb(c, 11, 10, 12, hand, p.coat);
    upper(c, 12, hand - 1, 2, 2, p.skin);
  } else if (c.isWalking) {
    const elbow = 12 + Math.round(c.swing / 2);
    upperLimb(c, 11, 10, elbow, 13, p.coat);
    upperLimb(c, elbow, 13, 12 + c.swing, 15, p.coat);
    upper(c, 12 + c.swing, 16, 2, 2, p.skin);
  } else {
    drawStillFrontArm(c);
  }
}

function drawSittingLegs(c: PoseContext): void {
  const { trousers } = c.palette;
  px(c, 5, 20, 8, 3, trousers);
  px(c, 11, 19, 3, 3, trousers);
  px(c, 12, 22, 4, 2, '#293135');
}

function drawClimbingLegs(c: PoseContext): void {
  const { trousers } = c.palette;
  const leftFoot = at([23, 21, 20, 21], c.climbStep);
  const rightFoot = at([20, 21, 23, 21], c.climbStep);
  limb(c, 7, 18, 4, leftFoot - 4, trousers);
  limb(c, 4, leftFoot - 4, 5, leftFoot, trousers);
  limb(c, 10, 18, 13, rightFoot - 4, trousers);
  limb(c, 13, rightFoot - 4, 12, rightFoot, trousers);
  px(c, 4, leftFoot, 4, 1, '#242e34');
  px(c, 11, rightFoot, 4, 1, '#242e34');
}

function drawCrouchingLegs(c: PoseContext): void {
  const { trousers } = c.palette;
  limb(c, 6, 17 + c.lower, 11, 20, trousers);
  limb(c, 11, 20, 9, 22, trousers);
  px(c, 8, 23, 5, 1, '#242e34');
}

function drawLeg(c: PoseContext, leg: number, offset: number): void {
  const isFront = leg === 1;
  const phase = (c.step + offset) % 8;
  const standingStride = isFront ? 1 : -1;
  const stride = c.isWalking ? at(STRIDE, phase) : standingStride;
  const lift = c.isWalking ? at(LIFT, phase) : 0;
  const hip = isFront ? 9 : 7;
  const foot = hip + stride;
  const knee = hip + Math.round(stride / 2) + (lift > 0 ? 1 : 0);
  const color = isFront ? c.palette.trousers : '#2d3740';
  limb(c, hip, 18 + c.bob, knee, 20 - lift, color);
  limb(c, knee, 20 - lift, foot, 22 - lift, color);
  px(c, foot, 23 - lift, 3, 1, '#242e34');
}

function drawLegs(c: PoseContext): void {
  if (c.isSitting) {
    drawSittingLegs(c);
  } else if (c.isClimbing) {
    drawClimbingLegs(c);
  } else if (c.isCrouching) {
    drawCrouchingLegs(c);
  } else {
    px(c, 5, 17 + c.bob, 7, 2, c.palette.trousers);
    for (const [leg, offset] of [0, 4].entries()) {
      drawLeg(c, leg, offset);
    }
  }
}

function drawLantern(c: PoseContext): void {
  if (c.palette.lantern !== true) {
    return;
  }
  const shift = c.isWalking ? c.swing : 0;
  const drop = lanternDropOf(c.stage);
  const paint = (x: number, y: number, w: number, h: number, color: string): void => {
    c.surface.rect(x + shift, y + drop, w, h, rgb(color));
  };
  paint(14, 17, 3, 4, '#d6b063');
  paint(15, 18, 1, 2, '#fff0b1');
  paint(14, 16, 3, 1, '#343e43');
  paint(14, 21, 3, 1, '#343e43');
}

function buildPose(outfit: Outfit, pose: Pose, stage: LifeStage): Sprite {
  const c = poseContext(outfit, pose, stage);
  drawPack(c);
  drawHead(c);
  drawHeadwear(c);
  drawBackArm(c);
  drawTorso(c);
  drawFrontArm(c);
  drawLegs(c);
  drawLantern(c);
  const { surface } = c;
  return { width: surface.width, height: surface.height, pixels: surface.data };
}

export type Figure = Readonly<Record<Pose, Sprite>>;

export function buildFigure(outfit: Outfit, stage: LifeStage = 'adult'): Figure {
  return Object.fromEntries(POSES.map((pose) => [pose, buildPose(outfit, pose, stage)])) as Record<
    Pose,
    Sprite
  >;
}

/**
Jeder Agent bekommt dauerhaft dasselbe Gewand; Helfer tragen das ihres Auftraggebers.
*/
export function outfitFor(agentId: string, parentId: string | null): Outfit {
  return OUTFITS[hashText(parentId ?? agentId) % OUTFITS.length] ?? 'rust';
}

export function hasLantern(outfit: Outfit): boolean {
  return PALETTES[outfit].lantern === true;
}
