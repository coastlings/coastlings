import { paintBoat } from '../art/buildings.ts';
import { paintFarRange } from '../art/far.ts';
import {
  paintBlanket,
  paintFlowers,
  paintGardenBed,
  paintGlitter,
  paintMeadow,
  paintPath,
  paintSkyDome,
  paintTufts,
  paintWater,
} from '../art/ground.ts';
import type { Cutter } from '../art/scenery/harbour.ts';
import {
  cutterArea,
  mastLamp,
  paintBarrel,
  paintBoatShed,
  paintBollard,
  paintCrane,
  paintCutter,
  paintHarbourLight,
  paintLine,
  paintLobsterPots,
  paintMole,
  paintNetRack,
  paintPier,
  paintQuay,
  paintSmokehouse,
  paintThicket,
  paintUpturnedBoat,
} from '../art/scenery/harbour.ts';
import type { Painting } from '../gfx/painting.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Area, Spot } from '../model/geometry.ts';
import type { Scene } from './types.ts';

/**
Schauplatz 3: ein kleiner Fischerhafen vom Kai aus — hinten Mole und Meer, im Becken Kutter am Steg.
*/

const HORIZON = 108;
const MOLE_END = 372;
const PIER: Area = { left: 399, right: 423, top: 166, bottom: 216 };
const SHED = { left: 6, baseY: 198, width: 60 } as const;
const SMOKEHOUSE = { left: 86, baseY: 204, width: 52 } as const;
const CRANE = { x: 190, baseY: 210, height: 58 } as const;
const ROWING_BOAT = { x: 236, y: 203 } as const;
const CUTTERS: readonly Cutter[] = [
  { x: 322, waterY: 205, length: 64, hull: rgb('#ece3cc'), stripe: rgb('#2c7f9c'), bow: -1 },
  { x: 434, waterY: 197, length: 70, hull: rgb('#c4553a'), stripe: rgb('#f3e6c2'), bow: -1 },
];

const FRONT_PATH = meander([
  [360, 240],
  [356, 270],
  [346, 310],
  [340, 359],
]);
const QUAY_PATH = meander([
  [99, 210],
  [160, 224],
  [250, 228],
  [420, 228],
  [560, 234],
  [630, 238],
]);

/**
Die Kaikante: links reicht das Land weit zurück, ab der Kranecke läuft die Kante gerade.
*/
function edge(x: number): number {
  if (x <= 140) {
    return 170 + 1.5 * Math.sin(x / 23);
  }
  if (x >= 220) {
    return 214 + 0.8 * Math.sin(x / 41);
  }
  return 170 + 22 * (1 - Math.cos((Math.PI * (x - 140)) / 80));
}

function quayBottom(x: number): number {
  const yard = Math.min(1, Math.max(0, (x - 150) / 90));
  return (
    225 + 16 * yard * yard * (3 - 2 * yard) + 2.5 * Math.sin(x / 23) + 1.5 * Math.sin(x / 7 + 1)
  );
}

function moleLine(x: number): number {
  return 141 + 36 * Math.max(0, (x - MOLE_END) / 268) ** 1.3;
}

function moleFace(x: number): number {
  return 3 + (5 * (x - MOLE_END)) / 268;
}

function isInside(area: Area, x: number, y: number): boolean {
  return x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
}

const SOLIDS: readonly Area[] = [
  { left: PIER.left - 2, right: PIER.right + 2, top: PIER.top - 3, bottom: 230 },
  { left: MOLE_END - 1, right: MOLE_END + 9, top: 116, bottom: 146 },
  {
    left: ROWING_BOAT.x - 1,
    right: ROWING_BOAT.x + 23,
    top: ROWING_BOAT.y - 2,
    bottom: ROWING_BOAT.y + 7,
  },
  { left: CRANE.x + 29, right: CRANE.x + 39, top: CRANE.baseY - 50, bottom: CRANE.baseY - 8 },
  ...CUTTERS.map((cutter) => cutterArea(cutter)),
];

function isWater(x: number, y: number): boolean {
  if (y < HORIZON + 2 || y > edge(x) - 2) {
    return false;
  }
  const isOnMole = x >= MOLE_END - 5 && y >= moleLine(x) - 4 && y <= moleLine(x) + moleFace(x) + 3;
  return !isOnMole && SOLIDS.every((area) => !isInside(area, x, y));
}

function isOffLimits(x: number, y: number): boolean {
  return (
    y < quayBottom(x) + 5 ||
    (x < 90 && y > 230 && y < 276) ||
    (Math.abs(x - 262) < 24 && Math.abs(y - 306) < 8) ||
    (x > 400 && x < 460 && y > 262 && y < 284) ||
    FRONT_PATH.some(([px, py]) => Math.abs(px - x) < 14 && Math.abs(py - y) < 16)
  );
}

function atQuay(x: number, facing: 1 | -1, water?: { x: number; y: number }): Spot {
  const spot = { x, y: Math.round(edge(x)) + 5, facing };
  return water === undefined ? spot : { ...spot, water };
}

function paintBack(surface: Painting): void {
  paintThicket(surface, -6, 170, (x) => edge(Math.min(x, 140)) + 3);
  paintMole(surface, MOLE_END, moleLine, moleFace);
  paintHarbourLight(surface, MOLE_END + 4, moleLine(MOLE_END + 4) - 0.5);
  paintMeadow(surface, { edge, seed: 57 });
  paintQuay(surface, edge, quayBottom);
  paintPath(surface, FRONT_PATH, 12);
  paintFlowers(surface, 23, edge, isOffLimits);
  paintTufts(surface, 37, edge, isOffLimits);
}

function paintBoats(surface: Painting): void {
  paintPier(surface, PIER);
  for (const cutter of CUTTERS) {
    paintCutter(surface, cutter);
  }
  paintBoat(surface, ROWING_BOAT.x, ROWING_BOAT.y);
  paintLine(surface, { x: 386, y: 196 }, { x: PIER.left, y: 190 });
  paintLine(surface, { x: 434, y: 184 }, { x: PIER.right, y: 178 });
  paintLine(surface, { x: 504, y: 189 }, { x: 512, y: 213 });
  paintLine(surface, { x: ROWING_BOAT.x + 2, y: ROWING_BOAT.y + 1 }, { x: 226, y: 213 });
  for (const [x, rope] of [
    [226, true],
    [300, false],
    [394, true],
    [428, false],
    [512, true],
    [610, false],
  ] as const) {
    paintBollard(surface, x, edge(x) + 2.6, rope);
  }
}

function paintQuayside(surface: Painting): void {
  paintBoatShed(surface, SHED.left, SHED.baseY, SHED.width);
  paintSmokehouse(surface, SMOKEHOUSE.left, SMOKEHOUSE.baseY, SMOKEHOUSE.width);
  paintBarrel(surface, 146, 212);
  paintBarrel(surface, 153, 215);
  paintCrane(surface, CRANE.x, CRANE.baseY, CRANE.height);
  paintLobsterPots(surface, 440, 223);
  paintNetRack(surface, 574, 229, 52);
  paintGardenBed(surface, 22, 236, 62, 14);
  paintGardenBed(surface, 22, 260, 62, 14);
  paintBlanket(surface, 262, 306);
  paintUpturnedBoat(surface, 410, 280);
}

export const HARBOUR_SCENE: Scene = {
  id: 'hafen',
  title: 'Hafen',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, HORIZON);
    // Ferne Hügel links am Horizont, im Dunst; nach rechts laufen sie flach ins Meer aus.
    paintFarRange(surface, theme, {
      ridge: (x) => {
        const fade = Math.min(1, Math.max(0, (330 - x) / 90));
        return HORIZON - fade * Math.max(0, 9 + 6 * Math.sin(x / 50 + 1) + 2 * Math.sin(x / 13));
      },
      color: mix(theme.haze, theme.skyBottom, 0.3),
      seed: 41,
    });
    paintWater(surface, theme, HORIZON, 216, 9);
    paintGlitter(surface, theme, HORIZON, 196);
  },
  paintLand(surface): void {
    paintBack(surface);
    paintBoats(surface);
    paintQuayside(surface);
  },
  fixtures: [
    { fixture: 'bench', x: 300, y: 240 },
    { fixture: 'bench', x: 520, y: 240 },
    { fixture: 'lantern', x: 250, y: 236 },
    { fixture: 'lantern', x: 480, y: 236 },
    { fixture: 'crate', x: 380, y: 231 },
    { fixture: 'crate', x: 166, y: 226 },
    { fixture: 'poplar', x: 166, y: 206 },
    { fixture: 'tree', x: 118, y: 350 },
    { fixture: 'tree', x: 606, y: 318 },
    { fixture: 'birch', x: 176, y: 300 },
    { fixture: 'sign', x: 322, y: 346 },
    { fixture: 'bush', x: 14, y: 300 },
    { fixture: 'stump', x: 66, y: 344 },
    { fixture: 'rock', x: 420, y: 352 },
    { fixture: 'rock', x: 560, y: 262 },
  ],
  places: {
    bench: [
      { x: 286, y: 240, facing: 1, seat: 5 },
      { x: 300, y: 240, facing: 1, seat: 5 },
      { x: 314, y: 240, facing: -1, seat: 5 },
      { x: 506, y: 240, facing: 1, seat: 5 },
      { x: 520, y: 240, facing: -1, seat: 5 },
      { x: 534, y: 240, facing: -1, seat: 5 },
    ],
    blanket: [
      { x: 234, y: 307, facing: 1 },
      { x: 292, y: 308, facing: -1 },
      { x: 264, y: 318, facing: -1 },
      { x: 276, y: 299, facing: -1 },
    ],
    tree: [
      { x: 152, y: 210, facing: 1 },
      { x: 140, y: 354, facing: -1 },
      { x: 580, y: 322, facing: 1 },
      { x: 204, y: 302, facing: -1 },
      { x: 172, y: 222, facing: -1 },
    ],
    bed: [
      { x: 36, y: 235, facing: 1 },
      { x: 70, y: 235, facing: -1 },
      { x: 36, y: 259, facing: 1 },
      { x: 70, y: 259, facing: -1 },
    ],
    // Wer etwas ausführt, steigt am Ladebaum hinauf und schaut übers Becken.
    tower: [{ x: CRANE.x, y: CRANE.baseY + 3, facing: 1, climb: 40 }],
    house: [
      { x: 112, y: 208, facing: -1 },
      { x: 78, y: 206, facing: 1 },
      { x: 50, y: 202, facing: 1 },
      { x: 134, y: 209, facing: -1 },
    ],
    shore: [
      atQuay(226, -1, { x: 204, y: 199 }),
      atQuay(300, -1, { x: 280, y: 206 }),
      { x: 407, y: 176, facing: -1, water: { x: 382, y: 168 } },
      { x: 417, y: 178, facing: 1, water: { x: 442, y: 168 } },
      atQuay(532, 1, { x: 556, y: 203 }),
    ],
    fence: [
      atQuay(262, 1),
      atQuay(340, 1),
      atQuay(372, -1),
      atQuay(452, 1),
      atQuay(488, -1),
      atQuay(550, -1),
    ],
    open: [
      { x: 40, y: 290, facing: 1 },
      { x: 120, y: 230, facing: -1 },
      { x: 230, y: 262, facing: 1 },
      { x: 410, y: 252, facing: -1 },
      { x: 440, y: 290, facing: 1 },
      { x: 520, y: 272, facing: -1 },
      { x: 556, y: 300, facing: -1 },
      { x: 140, y: 314, facing: 1 },
      { x: 398, y: 326, facing: -1 },
      { x: 224, y: 338, facing: 1 },
      { x: 500, y: 334, facing: -1 },
    ],
    front: [
      { x: 300, y: 353, facing: 1 },
      { x: 380, y: 354, facing: -1 },
      { x: 262, y: 352, facing: 1 },
      { x: 444, y: 355, facing: -1 },
      { x: 228, y: 354, facing: 1 },
    ],
    corner: [
      { x: 30, y: 344, facing: 1 },
      { x: 90, y: 352, facing: -1 },
      { x: 170, y: 355, facing: 1 },
      { x: 560, y: 350, facing: 1 },
      { x: 628, y: 354, facing: -1 },
    ],
  },
  door: { x: 99, y: 208 },
  strolls: [
    { left: 200, right: 630, top: 222, bottom: 238 },
    { left: 110, right: 580, top: 262, bottom: 334 },
    { left: 96, right: 160, top: 228, bottom: 290 },
  ],
  lamps: [
    { x: 250, y: 206, radius: 11, ground: 237 },
    { x: 480, y: 206, radius: 11, ground: 237 },
    { x: MOLE_END + 4, y: 122, radius: 10 },
    {
      x: SMOKEHOUSE.left + 30.5,
      y: SMOKEHOUSE.baseY - 16.5,
      radius: 7,
      ground: SMOKEHOUSE.baseY + 3,
    },
    { x: SHED.left + SHED.width / 2, y: SHED.baseY - 34, radius: 6 },
    ...CUTTERS.map((cutter) => ({ ...mastLamp(cutter), radius: 4 })),
  ],
  waters: [
    {
      area: { left: 0, right: 640, top: HORIZON + 2, bottom: 214 },
      contains: isWater,
    },
  ],
  chimneys: [{ x: SMOKEHOUSE.left + SMOKEHOUSE.width * 0.7 + 4, y: SMOKEHOUSE.baseY - 69 }],
  landTop: (x) => (x > PIER.left + 2 && x < PIER.right - 2 ? PIER.top : edge(x)) + 4,
  obstacles: [
    { left: 0, right: 74, top: 160, bottom: 199 },
    { left: 74, right: 146, top: 160, bottom: 205 },
    { left: 140, right: 158, top: 200, bottom: 216 },
    { left: 180, right: 201, top: 186, bottom: 211 },
    { left: 424, right: 470, top: 212, bottom: 224 },
    { left: 568, right: 632, top: 212, bottom: 230 },
    { left: 404, right: 456, top: 266, bottom: 282 },
    { left: 20, right: 86, top: 237, bottom: 251 },
    { left: 20, right: 86, top: 261, bottom: 275 },
  ],
  trails: [FRONT_PATH, QUAY_PATH].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 10, bottom: 64 },
  sail: { y: 126 },
  sea: { left: 0, right: 640, top: 112, bottom: 132 },
};
