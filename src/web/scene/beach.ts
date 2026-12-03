import { paintHut } from '../art/buildings.ts';
import {
  paintGardenBed,
  paintGlitter,
  paintPath,
  paintSkyDome,
  paintWater,
} from '../art/ground.ts';
import { paintFlowers } from '../art/ground.ts';
import type { Hill, Shoreline } from '../art/scenery/beach.ts';
import {
  duneCover,
  paintBeachChair,
  paintBeachedBoat,
  paintBeachGround,
  paintBeachRoses,
  paintBoardwalk,
  paintBreakers,
  paintDriftwood,
  paintDuneFence,
  paintDuneGrass,
  paintFootprints,
  paintJetty,
  paintKiosk,
  paintLifeguardTower,
  paintPine,
  paintSandcastle,
  paintSandDetail,
  paintTowel,
  paintWindbreak,
} from '../art/scenery/beach.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Area, Spot } from '../model/geometry.ts';
import type { Scene } from './types.ts';

/**
Schauplatz 4: ein Strand an der Nordsee — Meer in einer weiten Bucht, Dünen mit Strandhafer,
Strandkörbe, ein Badesteg und der Rettungsturm.
*/

const HORIZON = 116;
const HUT = { left: 26, baseY: 200 } as const;
const TOWER = { x: 520, baseY: 230 } as const;
const JETTY = { x: 306, top: 180 } as const;

function shore(x: number): number {
  return (
    178 +
    40 * Math.sin((Math.PI * (x - 10)) / 640) +
    2 * Math.sin(x / 31 + 1) +
    1.2 * Math.sin(x / 13)
  );
}

function coast(x: number): number {
  const leftDune = 166 + 3 * Math.sin(x / 20) + Math.max(0, x - 60) * 0.5;
  const rightDune = 232 - Math.max(0, x - 440) * 0.38;
  return Math.min(shore(x), leftDune, rightDune);
}

const LINE: Shoreline = { shore, coast };
const JETTY_BOTTOM = Math.round(shore(JETTY.x)) + 8;

function jettyHalf(y: number): number {
  return 6 + (4 * Math.max(0, y - JETTY.top)) / (JETTY_BOTTOM - JETTY.top);
}

function isOnJetty(x: number, y: number): boolean {
  return y >= JETTY.top - 2 && y <= JETTY_BOTTOM && Math.abs(x - JETTY.x) <= jettyHalf(y);
}

const HILLS: readonly Hill[] = [
  { x: 30, y: 196, radiusX: 90, radiusY: 34 },
  { x: 60, y: 252, radiusX: 96, radiusY: 46 },
  { x: 40, y: 330, radiusX: 120, radiusY: 60 },
  { x: 160, y: 366, radiusX: 80, radiusY: 34 },
  { x: 620, y: 200, radiusX: 80, radiusY: 34 },
  { x: 612, y: 268, radiusX: 76, radiusY: 52 },
  { x: 600, y: 345, radiusX: 110, radiusY: 50 },
  { x: 250, y: 384, radiusX: 90, radiusY: 48 },
  { x: 360, y: 388, radiusX: 80, radiusY: 50 },
  { x: 470, y: 384, radiusX: 90, radiusY: 48 },
];

const BOARDWALK: readonly (readonly [number, number])[] = [
  [42, 206],
  [72, 224],
  [120, 246],
  [180, 268],
  [238, 290],
];
const DUNE_PATH = meander([
  [238, 290],
  [288, 316],
  [316, 338],
  [322, 359],
]);
const JETTY_PATH = meander([
  [238, 290],
  [272, 262],
  [306, 236],
  [306, 186],
]);

function fenceLine(x: number): number {
  return 324 + 3 * Math.sin(x / 40);
}

/**
Gemalte Dinge, hinter denen kein Wasser glitzern darf.
*/
const COVERS: readonly Area[] = [
  { left: 18, right: 98, top: 132, bottom: 202 },
  { left: 500, right: 540, top: 156, bottom: 232 },
  { left: 104, right: 140, top: 150, bottom: 200 },
  { left: 572, right: 640, top: 130, bottom: 190 },
];

function isInSea(x: number, y: number): boolean {
  const isOpen = y >= HORIZON + 2 && y < coast(x) - 2 && !isOnJetty(x, y);
  return (
    isOpen &&
    COVERS.every((area) => x < area.left || x > area.right || y < area.top || y > area.bottom)
  );
}

function isNear(points: readonly (readonly [number, number])[], x: number, y: number): boolean {
  return points.some(([fromX, fromY], index) => {
    const [toX, toY] = points[index + 1] ?? [fromX, fromY];
    const span = Math.hypot(toX - fromX, toY - fromY) || 1;
    const t = Math.max(
      0,
      Math.min(1, ((x - fromX) * (toX - fromX) + (y - fromY) * (toY - fromY)) / span ** 2),
    );
    return Math.hypot(fromX + (toX - fromX) * t - x, fromY + (toY - fromY) * t - y) < 9;
  });
}

function isOffLimits(x: number, y: number): boolean {
  return (
    isNear(BOARDWALK, x, y) ||
    isNear(DUNE_PATH, x, y) ||
    (x > HUT.left - 8 && x < HUT.left + 72 && y < HUT.baseY + 6)
  );
}

function cover(x: number, y: number): number {
  return duneCover(HILLS, x, y);
}

/**
Ein Platz an der Wasserkante; die Angelschnur landet ein Stück seitwärts im Meer.
*/
function atWater(x: number, facing: 1 | -1): Spot {
  const waterX = x + facing * 30;
  return {
    x,
    y: Math.round(shore(x)) + 8,
    facing,
    water: { x: waterX, y: Math.round(coast(waterX)) - 9 },
  };
}

function atFence(x: number, facing: 1 | -1): Spot {
  return { x, y: Math.round(fenceLine(x)) - 12, facing };
}

const CHAIRS = [
  [396, 262, '#2c7f9c', -1],
  [422, 258, '#5f9450', -1],
  [448, 263, '#d06c40', 1],
  [474, 259, '#2c7f9c', 1],
] as const;

export const BEACH_SCENE: Scene = {
  id: 'strand',
  title: 'Strand',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, HORIZON);
    paintWater(surface, theme, HORIZON, 232, 7);
    paintGlitter(surface, theme, HORIZON, 210);
    // Eine flache Hallig im Dunst und draußen ein paar Windräder.
    const far = mix(theme.haze, theme.skyBottom, 0.3);
    surface.ellipse(220, HORIZON + 0.5, 70, 3.2, far, 0.9, 0.5);
    surface.ellipse(214, HORIZON - 1.5, 12, 3.2, far, 0.9, 0.4);
    for (const [x, width] of [
      [208, 5],
      [215, 6],
    ] as const) {
      surface.rect(x, HORIZON - 7, width, 4, mix(far, theme.skyTop, 0.25), 0.9);
      surface.poly(
        [
          [x - 0.8, HORIZON - 7],
          [x + width + 0.8, HORIZON - 7],
          [x + width / 2, HORIZON - 10],
        ],
        mix(far, theme.skyTop, 0.3),
        0.9,
      );
    }
    for (const x of [410, 432, 456, 482, 510]) {
      const top = HORIZON - 24;
      surface.stroke(x, HORIZON, x, top, 0.6, far, { alpha: 0.85 });
      for (const angle of [0.4, 2.5, 4.6]) {
        surface.stroke(x, top, x + Math.cos(angle) * 7, top + Math.sin(angle) * 7, 0.45, far, {
          alpha: 0.85,
        });
      }
    }
  },
  paintLand(surface): void {
    paintBeachGround(surface, LINE, HILLS);
    paintBreakers(surface, LINE);
    paintSandDetail(surface, LINE, (x, y) => cover(x, y) < 0.15 && !isOffLimits(x, y), 9);
    paintFootprints(surface, [
      [306, 238],
      [340, 262],
      [372, 296],
    ]);
    paintFootprints(surface, [
      [180, 232],
      [230, 236],
      [280, 240],
    ]);
    paintPath(surface, DUNE_PATH, 11);
    paintDuneGrass(surface, coast, cover, isOffLimits);
    for (const seed of [13, 14]) {
      paintFlowers(surface, seed, coast, (x, y) => cover(x, y) < 0.5 || isOffLimits(x, y));
    }
    for (const [x, y, seed] of [
      [150, 312, 1],
      [92, 330, 2],
      [548, 318, 3],
      [618, 236, 4],
      [196, 352, 5],
      [470, 352, 6],
    ] as const) {
      paintBeachRoses(surface, x, y, seed);
    }
    paintBoardwalk(surface, BOARDWALK, 9);
    paintJetty(surface, JETTY.x, JETTY.top, JETTY_BOTTOM, jettyHalf);
    paintPine(surface, 114, 194, 46);
    paintPine(surface, 590, 184, 42);
    paintPine(surface, 624, 176, 34);
    paintHut(surface, HUT.left, HUT.baseY);
    paintKiosk(surface, HUT.left, HUT.baseY);
    paintGardenBed(surface, 8, 214, 28, 10);
    paintLifeguardTower(surface, TOWER.x, TOWER.baseY);
    paintDriftwood(surface, 214, 246, 16);
    paintDriftwood(surface, 486, 236, 12);
    paintBeachedBoat(surface, 338, 236);
    for (const [x, y, stripe, turn] of CHAIRS) {
      paintBeachChair(surface, x, y, rgb(stripe), turn);
    }
    paintWindbreak(surface, 356, 404, 290);
    paintTowel(surface, 380, 302);
    paintSandcastle(surface, 452, 299);
    paintDuneFence(surface, 196, 292, fenceLine);
    paintDuneFence(surface, 342, 486, fenceLine);
  },
  fixtures: [
    { fixture: 'bench', x: 112, y: 290 },
    { fixture: 'bench', x: 592, y: 304 },
    { fixture: 'lantern', x: 152, y: 250 },
    { fixture: 'lantern', x: 290, y: 232 },
    { fixture: 'birch', x: 150, y: 214 },
    { fixture: 'birch', x: 70, y: 276 },
    { fixture: 'tree', x: 24, y: 318 },
    { fixture: 'tree', x: 604, y: 236 },
    { fixture: 'birch', x: 626, y: 280 },
    { fixture: 'crate', x: 100, y: 210 },
    { fixture: 'sign', x: 346, y: 348 },
    { fixture: 'rock', x: 262, y: 236 },
    { fixture: 'rock', x: 214, y: 342 },
    { fixture: 'bush', x: 12, y: 252 },
    { fixture: 'stump', x: 632, y: 350 },
  ],
  places: {
    bench: [
      { x: 98, y: 290, facing: 1, seat: 5 },
      { x: 112, y: 290, facing: 1, seat: 5 },
      { x: 126, y: 290, facing: -1, seat: 5 },
      { x: 578, y: 304, facing: -1, seat: 5 },
      { x: 592, y: 304, facing: -1, seat: 5 },
      { x: 606, y: 304, facing: 1, seat: 5 },
    ],
    blanket: [
      { x: 358, y: 303, facing: 1 },
      { x: 402, y: 304, facing: -1 },
      { x: 380, y: 312, facing: -1 },
      { x: 392, y: 296, facing: -1 },
    ],
    tree: [
      { x: 168, y: 218, facing: -1 },
      { x: 52, y: 280, facing: 1 },
      { x: 578, y: 240, facing: 1 },
      { x: 608, y: 284, facing: 1 },
      { x: 46, y: 322, facing: -1 },
    ],
    bed: [
      { x: 14, y: 209, facing: 1 },
      { x: 32, y: 209, facing: -1 },
      { x: 14, y: 229, facing: 1 },
      { x: 32, y: 229, facing: -1 },
    ],
    // Wer etwas ausführt, steigt die Leiter am Rettungsturm hinauf.
    tower: [{ x: 513, y: 233, facing: 1, climb: 26 }],
    house: [
      { x: 60, y: 205, facing: -1 },
      { x: 26, y: 204, facing: 1 },
      { x: 80, y: 205, facing: -1 },
      { x: 114, y: 207, facing: -1 },
    ],
    shore: [
      atWater(200, 1),
      atWater(250, -1),
      atWater(400, 1),
      atWater(440, -1),
      atWater(482, -1),
      { x: 306, y: 188, facing: -1, water: { x: 286, y: 176 } },
      { x: 306, y: 200, facing: 1, water: { x: 328, y: 188 } },
    ],
    fence: [
      atFence(214, 1),
      atFence(244, -1),
      atFence(274, 1),
      atFence(360, 1),
      atFence(392, -1),
      atFence(430, 1),
      atFence(466, -1),
    ],
    open: [
      { x: 210, y: 262, facing: 1 },
      { x: 300, y: 262, facing: 1 },
      { x: 350, y: 270, facing: -1 },
      { x: 420, y: 284, facing: 1 },
      { x: 500, y: 272, facing: -1 },
      { x: 544, y: 252, facing: -1 },
      { x: 160, y: 300, facing: 1 },
      { x: 470, y: 338, facing: -1 },
      { x: 560, y: 318, facing: -1 },
      { x: 90, y: 234, facing: 1 },
    ],
    front: [
      { x: 300, y: 353, facing: 1 },
      { x: 366, y: 354, facing: -1 },
      { x: 266, y: 352, facing: 1 },
      { x: 400, y: 355, facing: -1 },
      { x: 232, y: 354, facing: 1 },
    ],
    corner: [
      { x: 46, y: 344, facing: 1 },
      { x: 84, y: 348, facing: -1 },
      { x: 128, y: 354, facing: 1 },
      { x: 574, y: 352, facing: 1 },
      { x: 612, y: 354, facing: -1 },
    ],
  },
  door: { x: 42, y: 205 },
  strolls: [
    { left: 170, right: 370, top: 244, bottom: 282 },
    { left: 410, right: 560, top: 268, bottom: 300 },
    { left: 140, right: 520, top: 332, bottom: 344 },
  ],
  lamps: [
    { x: 152, y: 220, radius: 11, ground: 251 },
    { x: 290, y: 202, radius: 11, ground: 233 },
    { x: 68, y: 183, radius: 8, ground: 206 },
  ],
  waters: [
    {
      area: { left: 0, right: 640, top: HORIZON, bottom: 224 },
      contains: isInSea,
    },
  ],
  chimneys: [{ x: 74, y: 138 }],
  landTop: (x) => (Math.abs(x - JETTY.x) <= 10 ? JETTY.top : coast(x) + 3),
  obstacles: [
    { left: 20, right: 96, top: 150, bottom: 201 },
    { left: 5, right: 39, top: 211, bottom: 226 },
    { left: 503, right: 537, top: 190, bottom: 231 },
    { left: 328, right: 376, top: 224, bottom: 240 },
    { left: 384, right: 488, top: 232, bottom: 264 },
    { left: 354, right: 406, top: 280, bottom: 292 },
    { left: 438, right: 466, top: 286, bottom: 302 },
    { left: 194, right: 294, top: 312, bottom: 328 },
    { left: 340, right: 488, top: 312, bottom: 328 },
  ],
  trails: [
    [...BOARDWALK, ...DUNE_PATH.slice(1)].map(([x, y]) => ({ x, y })),
    JETTY_PATH.map(([x, y]) => ({ x, y })),
  ],
  cloudBand: { top: 12, bottom: 70 },
  sail: { y: 150 },
  sea: { left: 0, right: 640, top: 122, bottom: 164 },
};
