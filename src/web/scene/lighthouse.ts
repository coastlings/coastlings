import type { Pond } from '../art/buildings.ts';
import {
  isInPond,
  paintBoat,
  paintBunting,
  paintCottage,
  paintLighthouse,
  paintPond,
} from '../art/buildings.ts';
import {
  paintBlanket,
  paintFence,
  paintFlowers,
  paintGardenBed,
  paintGlitter,
  paintMeadow,
  paintPath,
  paintSkyDome,
  paintSurf,
  paintTufts,
  paintWater,
} from '../art/ground.ts';
import { mix } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Spot } from '../model/geometry.ts';
import type { Scene } from './types.ts';

/**
Schauplatz 1: die große Wiese oben auf der Küste — links der Leuchtturm, dahinter das Meer, vorn ein Teich.
*/

const HORIZON = 120;
const TOWER = { x: 112, baseY: 218, height: 118 } as const;
const POND: Pond = { x: 486, y: 306, radiusX: 58, radiusY: 18 };

const MAIN_PATH = meander([
  [112, 220],
  [130, 238],
  [200, 262],
  [290, 300],
  [320, 359],
]);
const SIDE_PATH = meander([
  [290, 300],
  [380, 284],
  [430, 258],
  [540, 240],
]);

function edge(x: number): number {
  return 196 + 4 * Math.sin(x / 70) + 2.5 * Math.sin(x / 29 + 2) - Math.max(0, 240 - x) / 14;
}

function isOffLimits(x: number, y: number): boolean {
  return (
    isInPond(POND, x, y, 5) ||
    [...MAIN_PATH, ...SIDE_PATH].some(([px, py]) => Math.abs(px - x) < 20 && Math.abs(py - y) < 14)
  );
}

/**
Ein Platz am Zaun, von dem aus man das Meer erreicht.
*/
function atCliff(x: number, facing: 1 | -1): Spot {
  const waterX = x + facing * 46;
  return {
    x,
    y: Math.round(edge(x)) + 12,
    facing,
    water: { x: waterX, y: Math.round(edge(waterX)) - 9 },
  };
}

function atFence(x: number, facing: 1 | -1): Spot {
  return { x, y: Math.round(edge(x)) + 12, facing };
}

export const LIGHTHOUSE_SCENE: Scene = {
  id: 'leuchtturm',
  title: 'Leuchtturm',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, HORIZON);
    paintWater(surface, theme, HORIZON, 230, 3);
    paintGlitter(surface, theme, HORIZON, 200);
    // Eine ferne Landzunge am Horizont, im Dunst.
    const ridge: [number, number][] = [[356, HORIZON + 1]];
    for (let x = 360; x <= 610; x += 3) {
      ridge.push([x, HORIZON - (6 + 5 * Math.sin((x - 360) / 80) + 2.4 * Math.sin(x / 15))]);
    }
    ridge.push([614, HORIZON + 1]);
    surface.poly(ridge, mix(theme.haze, theme.skyBottom, 0.3), 0.9);
    // Auf der Landzunge: ein Dorf im Dunst und ein zweiter, ferner Leuchtturm.
    const far = mix(theme.haze, theme.skyTop, 0.35);
    for (const [x, width, height] of [
      [430, 5, 4],
      [437, 4, 6],
      [443, 6, 4],
      [452, 4, 5],
      [470, 5, 4],
    ] as const) {
      surface.rect(x, HORIZON - 9 - height, width, height, far, 0.8);
      surface.poly(
        [
          [x - 0.6, HORIZON - 9 - height],
          [x + width + 0.6, HORIZON - 9 - height],
          [x + width / 2, HORIZON - 12 - height],
        ],
        far,
        0.8,
      );
    }
    surface.rect(560, HORIZON - 22, 2.4, 14, far, 0.85);
    surface.rect(559.2, HORIZON - 24, 4, 2, far, 0.85);
    surface.dab(561.2, HORIZON - 25, 1.6, theme.orb.color, theme.lamps > 0 ? 0.9 : 0.3, 1);
  },
  paintLand(surface): void {
    paintSurf(surface, edge, 4);
    paintMeadow(surface, { edge, seed: 21 });
    paintPath(surface, MAIN_PATH, 13);
    paintPath(surface, SIDE_PATH, 9);
    paintPond(surface, POND);
    paintBoat(surface, 470, 302);
    paintFlowers(surface, 9, edge, isOffLimits);
    paintTufts(surface, 59, edge, isOffLimits);
    paintFence(surface, 262, 638, (x) => edge(x) + 7);
    paintCottage(surface, 170, 218);
    paintLighthouse(surface, TOWER.x, TOWER.baseY, TOWER.height);
    paintBunting(surface, 236, 190, 300, 213);
    paintGardenBed(surface, 36, 250, 62, 14);
    paintGardenBed(surface, 36, 274, 62, 14);
    paintBlanket(surface, 250, 320);
  },
  fixtures: [
    { fixture: 'bench', x: 360, y: 244 },
    { fixture: 'bench', x: 590, y: 292 },
    { fixture: 'lantern', x: 300, y: 246 },
    { fixture: 'well', x: 274, y: 262 },
    { fixture: 'lantern', x: 546, y: 332 },
    { fixture: 'tree', x: 586, y: 262 },
    { fixture: 'tree', x: 24, y: 358 },
    { fixture: 'birch', x: 440, y: 240 },
    { fixture: 'crate', x: 114, y: 292 },
    { fixture: 'sign', x: 330, y: 346 },
    { fixture: 'stump', x: 120, y: 342 },
    { fixture: 'rock', x: 90, y: 352 },
    { fixture: 'stump', x: 612, y: 348 },
    { fixture: 'rock', x: 404, y: 228 },
    { fixture: 'bush', x: 16, y: 240 },
    { fixture: 'poplar', x: 256, y: 226 },
    { fixture: 'poplar', x: 628, y: 250 },
    { fixture: 'poplar', x: 606, y: 232 },
    { fixture: 'bush', x: 630, y: 320 },
    { fixture: 'birch', x: 508, y: 234 },
  ],
  places: {
    bench: [
      { x: 346, y: 244, facing: 1, seat: 5 },
      { x: 360, y: 244, facing: 1, seat: 5 },
      { x: 374, y: 244, facing: -1, seat: 5 },
      { x: 576, y: 292, facing: -1, seat: 5 },
      { x: 590, y: 292, facing: -1, seat: 5 },
      { x: 604, y: 292, facing: 1, seat: 5 },
    ],
    blanket: [
      { x: 222, y: 321, facing: 1 },
      { x: 280, y: 322, facing: -1 },
      { x: 252, y: 332, facing: -1 },
      { x: 264, y: 313, facing: -1 },
    ],
    tree: [
      { x: 556, y: 266, facing: -1 },
      { x: 616, y: 268, facing: -1 },
      { x: 58, y: 354, facing: 1 },
      { x: 414, y: 244, facing: 1 },
      { x: 464, y: 246, facing: -1 },
    ],
    bed: [
      { x: 50, y: 249, facing: 1 },
      { x: 84, y: 249, facing: -1 },
      { x: 50, y: 273, facing: 1 },
      { x: 84, y: 273, facing: -1 },
    ],
    // Wer etwas ausführt, steigt am Turm hinauf und sieht nach der Lampe.
    tower: [{ x: 118, y: 219, facing: 1, climb: 106 }],
    house: [
      { x: 248, y: 221, facing: -1 },
      { x: 158, y: 222, facing: 1 },
      { x: 208, y: 223, facing: -1 },
      { x: 228, y: 225, facing: 1 },
    ],
    shore: [
      atCliff(300, 1),
      atCliff(470, 1),
      atCliff(606, -1),
      { x: 412, y: 312, facing: 1, water: { x: 448, y: 306 } },
      { x: 566, y: 318, facing: -1, water: { x: 528, y: 310 } },
      { x: 470, y: 334, facing: 1, water: { x: 496, y: 318 } },
    ],
    fence: [
      atFence(280, 1),
      atFence(336, 1),
      atFence(392, 1),
      atFence(430, -1),
      atFence(520, 1),
      atFence(560, -1),
      atFence(630, -1),
    ],
    open: [
      { x: 122, y: 302, facing: 1 },
      { x: 162, y: 330, facing: 1 },
      { x: 196, y: 296, facing: -1 },
      { x: 330, y: 264, facing: 1 },
      { x: 392, y: 268, facing: -1 },
      { x: 364, y: 320, facing: 1 },
      { x: 426, y: 346, facing: -1 },
      { x: 478, y: 262, facing: 1 },
      { x: 540, y: 256, facing: -1 },
      { x: 620, y: 334, facing: -1 },
    ],
    front: [
      { x: 290, y: 353, facing: 1 },
      { x: 360, y: 354, facing: -1 },
      { x: 250, y: 352, facing: 1 },
      { x: 396, y: 355, facing: -1 },
      { x: 212, y: 354, facing: 1 },
    ],
    corner: [
      { x: 100, y: 342, facing: 1 },
      { x: 142, y: 346, facing: -1 },
      { x: 176, y: 352, facing: 1 },
      { x: 590, y: 352, facing: 1 },
      { x: 632, y: 354, facing: -1 },
    ],
  },
  door: { x: TOWER.x, y: 220 },
  strolls: [
    { left: 270, right: 630, top: 208, bottom: 218 },
    { left: 120, right: 420, top: 264, bottom: 300 },
    { left: 330, right: 600, top: 250, bottom: 272 },
  ],
  lamps: [
    { x: TOWER.x, y: TOWER.baseY - TOWER.height - 15, radius: 17, beam: true },
    { x: 300, y: 216, radius: 11, ground: 247 },
    { x: 546, y: 302, radius: 11, ground: 333 },
    { x: 207, y: 201, radius: 7, ground: 224 },
    { x: 225, y: 201, radius: 7, ground: 224 },
  ],
  waters: [
    {
      area: { left: 0, right: 640, top: 122, bottom: 208 },
      contains: (x, y) => y >= 122 && y < edge(x) - 3,
    },
    {
      area: {
        left: POND.x - POND.radiusX,
        right: POND.x + POND.radiusX,
        top: POND.y - POND.radiusY,
        bottom: POND.y + POND.radiusY,
      },
      contains: (x, y) => isInPond(POND, x, y, -4),
    },
  ],
  chimneys: [{ x: 222, y: 157 }],
  // Rechts steht der Zaun vor der Klippe; links davon reicht die Wiese bis ans Wasser.
  landTop: (x) => edge(x) + (x >= 262 ? 9 : 4),
  obstacles: [
    { left: 96, right: 128, top: 190, bottom: 217 },
    { left: 168, right: 238, top: 186, bottom: 219 },
    { left: 34, right: 100, top: 251, bottom: 265 },
    { left: 34, right: 100, top: 275, bottom: 289 },
  ],
  trails: [MAIN_PATH, SIDE_PATH].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 12, bottom: 78 },
  sail: { y: 142 },
  sea: { left: 0, right: 640, top: 124, bottom: 168 },
  pond: POND,
};
