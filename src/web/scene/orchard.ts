import { createRandom } from '../../protocol/names.ts';
import type { Blob, Tones } from '../art/brush.ts';
import { paintFoliage } from '../art/brush.ts';
import type { Pond } from '../art/buildings.ts';
import { isInPond, paintCottage, paintPond } from '../art/buildings.ts';
import {
  GRASS_DEEP,
  GRASS_LIGHT,
  paintBlanket,
  paintFlowers,
  paintGardenBed,
  paintMeadow,
  paintPath,
  paintSkyDome,
  paintTufts,
  WHITE,
} from '../art/ground.ts';
import {
  APPLE,
  brookHalf,
  HAZE,
  leafTones,
  MILL_GALLERY,
  MILL_LADDER,
  paintBarn,
  paintBeehives,
  paintBrook,
  paintDryWall,
  paintFootbridge,
  paintFruitTree,
  paintHayCart,
  paintLeaningLadder,
  paintOrchardRow,
  paintPicketFence,
  paintPicking,
  paintScarecrow,
  paintTallMeadow,
  paintWindmill,
  PEAR,
} from '../art/scenery/orchard.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Area, Point } from '../model/geometry.ts';
import type { Scene } from './types.ts';

/**
Schauplatz: ein Obstgarten am sanften Hang — hinten Felder in Streifen und eine Windmühle,
links Scheune und Bauernhaus mit Garten, rechts ein Ententeich mit Bach und Steg.
*/

type Line = readonly (readonly [number, number])[];
type Curve = (x: number) => number;
type Pair = readonly [number, number];
type Random = () => number;

const FIELDS = '#cfe08a #e8c867 #93c063 #b7a4de #efd84c #a6cb69 #dcb565'
  .split(' ')
  .map((hex) => rgb(hex));

/**
Glättet einen Linienzug (Catmull-Rom), damit der Bach sich weich windet.
*/
function smoothLine(points: readonly Pair[], steps: number): Pair[] {
  const smooth: Pair[] = [];
  for (const [index, now] of points.entries()) {
    const next = points[index + 1];
    if (next === undefined) {
      smooth.push(now);
      continue;
    }
    const was = points[index - 1] ?? now;
    const then = points[index + 2] ?? next;
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      const at = (axis: 0 | 1): number => {
        const [a, b, c, d] = [was[axis], now[axis], next[axis], then[axis]];
        const square = (2 * a - 5 * b + 4 * c - d) * t * t;
        return 0.5 * (2 * b + (c - a) * t + square + (3 * b - a - 3 * c + d) * t * t * t);
      };
      smooth.push([at(0), at(1)]);
    }
  }
  return smooth;
}

interface Fields {
  readonly top: Curve;
  readonly bottom: Curve;
}

/**
Die Naht zwischen zwei Feldstreifen; nach vorn werden die Streifen breiter.
*/
function seam(fields: Fields, band: number, x: number): number {
  const top = fields.top(x);
  const t = band / FIELDS.length;
  const wave = Math.sin(x / (52 + band * 17) + band * 1.9) * (1 + band * 0.9);
  return top + (fields.bottom(x) - top) * t ** 1.35 + wave * Math.sin(Math.PI * t);
}

function depthAt(fields: Fields, x: number, y: number): number {
  const top = fields.top(x);
  const depth = (y - top) / Math.max(1, fields.bottom(x) - top);
  return Math.min(1, Math.max(0, depth));
}

function hazeAt(fields: Fields, x: number, y: number): number {
  return 0.6 * (1 - depthAt(fields, x, y)) ** 2;
}

/**
Die Felder laufen perspektivisch auf die Bildmitte zu; so entsteht ein Flickenteppich.
*/
function spread(depth: number): number {
  return 0.45 + depth * 1.5;
}

const PATCH = 130;
const PATCH_SHIFT = 2000;

function patchColor(band: number, x: number, depth: number): Rgb {
  const patch = Math.floor(((x - 320) / spread(depth) + PATCH_SHIFT + band * 53) / PATCH);
  return FIELDS[(band * 2 + patch * 3) % FIELDS.length] ?? GRASS_LIGHT;
}

function fieldTone(fields: Fields, band: number, x: number, y: number): Rgb {
  return mix(patchColor(band, x, depthAt(fields, x, y)), HAZE, hazeAt(fields, x, y));
}

function bandAt(fields: Fields, x: number, y: number): number {
  let band = 0;
  while (band < FIELDS.length - 1 && y > seam(fields, band + 1, x)) {
    band += 1;
  }
  return band;
}

/**
Flicken aus Feldern bis zum Horizont: Weizen, Wiese, Lavendel, Raps — mit Reihen und Hecken.
*/
function paintFields(p: Painting, fields: Fields, seed: number): void {
  const random = createRandom(seed);
  p.fill((x, y) => {
    if (y < fields.top(x) || y > fields.bottom(x) + 2) {
      return null;
    }
    const tone = fieldTone(fields, bandAt(fields, x, y), x, y);
    return mix(tone, HAZE, Math.sin(x / 9 + y / 3) * 0.04);
  });
  for (let band = 0; band < FIELDS.length; band += 1) {
    paintFieldRows(p, fields, band, random);
    if (band > 0) {
      paintPatchHedges(p, fields, band, random);
    }
  }
  for (const band of [2, 4, 5, 6]) {
    paintHedgerow(p, fields, band, random);
  }
}

function paintFieldRows(p: Painting, fields: Fields, band: number, random: Random): void {
  const rows = 2 + band;
  const along = (row: number, x: number): number => {
    const from = seam(fields, band, x);
    return from + (seam(fields, band + 1, x) - from) * row;
  };
  const furrow = { alpha: 0.4, softness: 0.6 };
  for (let row = 1; row < rows; row += 1) {
    for (let x = -2; x < p.width + 2; x += 3) {
      const y = along(row / rows, x);
      const tone = mix(fieldTone(fields, band, x, y), GRASS_DEEP, 0.25);
      p.stroke(x, y, x + 3, along(row / rows, x + 3), 0.35 + band * 0.1, tone, furrow);
    }
  }
  for (let speck = 0; speck < 260 + band * 120; speck += 1) {
    const x = random() * p.width;
    const y = along(random(), x);
    const isLight = random() < 0.55;
    const tone = mix(fieldTone(fields, band, x, y), isLight ? WHITE : GRASS_DEEP, 0.3);
    p.dab(x, y, 0.4 + band * 0.12, tone, 0.7, 0.6);
  }
}

function hedgeTones(fields: Fields, band: number): Tones {
  return leafTones(hazeAt(fields, 320, seam(fields, band, 320)));
}

function paintHedgerow(p: Painting, fields: Fields, band: number, random: Random): void {
  const end = p.width - random() * 140;
  const depth = band / FIELDS.length;
  const blobs: Blob[] = [];
  for (let x = random() * 120; x < end; x += 1.6 + depth * 1.6) {
    const radius = (random() < 0.08 ? 3.6 : 1.5 + random() * 0.8) * (0.6 + depth);
    blobs.push({ x, y: seam(fields, band, x) - radius * 0.7, radius });
  }
  const tones = hedgeTones(fields, band);
  paintFoliage(p, { blobs, tones, random, grain: 0.35 + depth * 0.4, density: 1.4 });
}

/**
Hecken zwischen den Flicken, die schräg in die Tiefe laufen.
*/
function paintPatchHedges(p: Painting, fields: Fields, band: number, random: Random): void {
  for (let patch = 8; patch < 24; patch += 1) {
    if (random() > 0.4) {
      continue;
    }
    const offset = patch * PATCH - PATCH_SHIFT - band * 53;
    const blobs: Blob[] = [];
    let x = 320 + offset * spread(band / FIELDS.length);
    let y = seam(fields, band, x);
    while (y < seam(fields, band + 1, x) && x > -10 && x < p.width + 10) {
      blobs.push({ x, y: y - 1, radius: 0.9 + depthAt(fields, x, y) * 1.8 });
      y += 0.8;
      x = 320 + offset * spread(depthAt(fields, x, y));
    }
    paintFoliage(p, { blobs, tones: hedgeTones(fields, band), random, grain: 0.4, density: 1.2 });
  }
}

const HORIZON = 116;
const MILL = { x: 380, baseY: 200 } as const;
const COTTAGE = { left: 96, baseY: 232 } as const;
const POND: Pond = { x: 548, y: 312, radiusX: 50, radiusY: 15 };
const BROOK_POINTS: Line = [
  [648, 238],
  [634, 250],
  [624, 264],
  [628, 278],
  [612, 294],
  [594, 306],
];
const BROOK_WIDTH = 9;
const BROOK = smoothLine(BROOK_POINTS, 6);
const BRIDGE: Area = { left: 612, right: 640, top: 264, bottom: 279 };
const WALLS: Line = [
  [170, 288],
  [426, 508],
  [562, 600],
];

const MAIN_PATH = meander([
  [111, 238],
  [150, 262],
  [214, 294],
  [290, 318],
  [326, 359],
]);
const MILL_PATH = meander([
  [290, 318],
  [330, 280],
  [372, 238],
  [382, 204],
]);
const POND_PATH = meander([
  [330, 280],
  [420, 290],
  [488, 304],
]);

function edge(x: number): number {
  const mound = 16 * Math.exp(-(((x - MILL.x) / 46) ** 2));
  return 200 + 3 * Math.sin(x / 80) + 1.5 * Math.sin(x / 23 + 1) - mound;
}

function fieldTop(x: number): number {
  return HORIZON + 2 * Math.sin(x / 70) + 1.2 * Math.sin(x / 31 + 2);
}

function isAtWall(x: number): boolean {
  return WALLS.some(([from, to]) => x >= from && x <= to);
}

function landTop(x: number): number {
  return edge(x) + (isAtWall(x) ? 9 : 6);
}

function distanceToLine(line: Line, x: number, y: number): number {
  let best = Infinity;
  for (const [index, [fromX, fromY]] of line.entries()) {
    const to = line[index + 1];
    if (to === undefined) {
      continue;
    }
    const dx = to[0] - fromX;
    const dy = to[1] - fromY;
    const t = Math.max(0, Math.min(1, ((x - fromX) * dx + (y - fromY) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - fromX - dx * t, y - fromY - dy * t));
  }
  return best;
}

function isInside(area: Area, x: number, y: number, margin = 0): boolean {
  return (
    x >= area.left - margin &&
    x <= area.right + margin &&
    y >= area.top - margin &&
    y <= area.bottom + margin
  );
}

/**
Gleiche Breite wie beim Malen in `paintBrook`: vorn ist der Bach breiter.
*/
function isInBrook(x: number, y: number): boolean {
  return !isInside(BRIDGE, x, y) && distanceToLine(BROOK, x, y) <= brookHalf(BROOK_WIDTH, y) * 0.85;
}

/**
Gemalte Obstbäume am hinteren Rand: die Krone liegt über den Feldern, nur der Stamm steht auf der Wiese.
*/
const BACK_TREES = [
  { x: 190, radius: 16, fruit: PEAR },
  { x: 240, radius: 15, fruit: APPLE },
  { x: 478, radius: 17, fruit: APPLE },
].map((tree) => ({ ...tree, baseY: Math.round(edge(tree.x)) + 13 }));
const LADDER_TREE = { x: 304, baseY: 207, radius: 19, fruit: APPLE } as const;

const PICKINGS = [
  { x: 282, y: 209, fruit: APPLE, isCrate: true },
  { x: 326, y: 211, fruit: APPLE, isCrate: false },
  { x: 212, y: 219, fruit: PEAR, isCrate: true },
  { x: 458, y: 217, fruit: APPLE, isCrate: false },
  { x: 250, y: 300, fruit: APPLE, isCrate: false },
  { x: 222, y: 326, fruit: APPLE, isCrate: true },
  { x: 444, y: 330, fruit: PEAR, isCrate: true },
] as const;

const FRUIT_TREES = [
  { x: 204, y: 318 },
  { x: 264, y: 292 },
  { x: 462, y: 324 },
  { x: 600, y: 268 },
] as const;

const OBSTACLES: readonly Area[] = [
  { left: 2, right: 90, top: 186, bottom: 231 },
  { left: 90, right: 168, top: 186, bottom: 233 },
  { left: 294, right: 314, top: 196, bottom: 208 },
  { left: 314, right: 324, top: 198, bottom: 210 },
  { left: 356, right: 404, top: 176, bottom: 201 },
  { left: 506, right: 562, top: 182, bottom: 210 },
  { left: 8.5, right: 41.5, top: 250.5, bottom: 265.5 },
  { left: 44.5, right: 77.5, top: 250.5, bottom: 265.5 },
  { left: 8.5, right: 41.5, top: 272.5, bottom: 287.5 },
  { left: 44.5, right: 77.5, top: 272.5, bottom: 287.5 },
  { left: 2, right: 90, top: 296, bottom: 305 },
  { left: 92, right: 150, top: 274, bottom: 298 },
  ...BACK_TREES.map((tree) => ({
    left: tree.x - tree.radius,
    right: tree.x + tree.radius,
    top: 186,
    bottom: tree.baseY + 1,
  })),
  ...PICKINGS.map((item) => ({
    left: item.x - 5,
    right: item.x + 5,
    top: item.y - 8,
    bottom: item.y + 1,
  })),
];

function isOffLimits(x: number, y: number): boolean {
  return (
    isInPond(POND, x, y, 5) ||
    distanceToLine(BROOK, x, y) < 8 ||
    [MAIN_PATH, MILL_PATH, POND_PATH].some((trail) => distanceToLine(trail, x, y) < 9) ||
    OBSTACLES.some((area) => isInside(area, x, y, 2))
  );
}

function hills(
  p: Painting,
  height: (x: number) => number,
  color: readonly [number, number, number],
): void {
  const points: [number, number][] = [[-2, p.height]];
  for (let x = -2; x <= p.width + 2; x += 3) {
    points.push([x, height(x)]);
  }
  points.push([p.width + 2, p.height]);
  p.poly(points, color);
}

function isBuilt(x: number): boolean {
  return x < 172 || Math.abs(x - MILL.x) < 46;
}

/**
Hinter den Feldern: Felder, Hecken, ferne Obstbaumreihen und die Vogelscheuche.
*/
function paintBackdrop(p: Painting): void {
  paintFields(p, { top: fieldTop, bottom: edge }, 61);
  const far = (x: number): number => fieldTop(x) + (edge(x) - fieldTop(x)) * 0.62;
  paintOrchardRow(p, { line: far, spacing: 15, radius: 4.4, haze: 0.3, isGap: isBuilt }, 71);
  const near = (x: number): number => edge(x) - 1;
  const isGap = (x: number): boolean => isBuilt(x) || Math.abs(x - 420) < 14;
  paintOrchardRow(p, { line: near, spacing: 23, radius: 7.5, haze: 0.08, isGap }, 72);
  paintScarecrow(p, 420, edge(420) - 2);
}

function paintGround(p: Painting): void {
  paintMeadow(p, { edge, seed: 64 });
  paintPath(p, MAIN_PATH, 14);
  paintPath(p, MILL_PATH, 10);
  paintPath(p, POND_PATH, 9);
  paintBrook(p, BROOK, BROOK_WIDTH);
  paintPond(p, POND);
  paintFootbridge(p, 626, 271, 24);
  paintFlowers(p, 23, edge, isOffLimits);
  paintTufts(p, 67, edge, isOffLimits);
}

function paintFarm(p: Painting): void {
  for (const [from, to] of WALLS) {
    paintDryWall(p, from, to, (x) => edge(x) + 7);
  }
  paintBarn(p, 6, 230);
  paintCottage(p, COTTAGE.left, COTTAGE.baseY);
  for (const [x, y] of [
    [10, 252],
    [46, 252],
    [10, 274],
    [46, 274],
  ] as const) {
    paintGardenBed(p, x, y, 30, 12);
  }
  paintPicketFence(p, 4, 88, 304);
  paintBeehives(p, 97, 296);
}

/**
Bäume, Leiter und Ernte; die Mühle mit ihren Flügeln liegt über allem dahinter.
*/
function paintHarvest(p: Painting): void {
  const random = createRandom(83);
  for (const tree of [...BACK_TREES, LADDER_TREE]) {
    paintFruitTree(p, tree, random);
  }
  paintLeaningLadder(p, [319, 210], [309, 172]);
  paintWindmill(p, MILL.x, MILL.baseY);
  paintHayCart(p, 512, 209);
  for (const item of PICKINGS) {
    paintPicking(p, item.x, item.y, item.fruit, item.isCrate);
  }
  for (const tree of FRUIT_TREES) {
    for (let apple = 0; apple < 8; apple += 1) {
      const x = tree.x + (random() - 0.5) * 36;
      const y = tree.y + 2 + random() * 8;
      if (isOffLimits(x, y)) {
        continue;
      }
      p.dab(x, y, 0.9, random() < 0.7 ? APPLE.body : PEAR.body, 1, 0.35);
      p.dab(x - 0.3, y - 0.3, 0.35, APPLE.light, 0.8, 0.6);
    }
  }
  paintTallMeadow(p, { seed: 91, top: 318, isOffLimits });
  paintBlanket(p, 112, 324);
}

const shore = (x: number, y: number, facing: 1 | -1, water: Point) =>
  ({ x, y, facing, water }) as const;
const atWall = (x: number, facing: 1 | -1) => ({ x, y: Math.round(edge(x)) + 13, facing }) as const;

export const ORCHARD_SCENE: Scene = {
  id: 'obstgarten',
  title: 'Obstgarten',
  paintSky(p, theme): void {
    paintSkyDome(p, theme, HORIZON + 12);
    hills(
      p,
      (x) => HORIZON - 16 + 8 * Math.sin(x / 95 + 1) + 3 * Math.sin(x / 33),
      mix(theme.haze, theme.skyBottom, 0.55),
    );
    hills(
      p,
      (x) => HORIZON - 6 + 5 * Math.sin(x / 70 + 4) + 2 * Math.sin(x / 21 + 1),
      mix(theme.haze, theme.skyBottom, 0.3),
    );
    // Ein Dorf mit Kirchturm auf dem fernen Hügel, im Dunst.
    const far = mix(theme.haze, theme.skyTop, 0.3);
    for (const [x, width, height] of [
      [182, 5, 4],
      [189, 4, 5],
      [204, 6, 4],
      [212, 4, 3],
    ] as const) {
      const ground = HORIZON - 8;
      p.rect(x, ground - height, width, height + 3, far, 0.85);
      p.poly(
        [
          [x - 0.6, ground - height],
          [x + width + 0.6, ground - height],
          [x + width / 2, ground - height - 3],
        ],
        far,
        0.85,
      );
    }
    p.rect(196, HORIZON - 21, 3, 14, far, 0.9);
    p.poly(
      [
        [195.4, HORIZON - 21],
        [199.6, HORIZON - 21],
        [197.5, HORIZON - 29],
      ],
      far,
      0.9,
    );
    p.dab(197.5, HORIZON - 16, 0.7, theme.orb.color, theme.lamps > 0 ? 0.9 : 0.2, 1);
    for (let band = 0; band < 8; band += 1) {
      p.rect(0, HORIZON - 14 + band * 3, p.width, 3.4, theme.skyBottom, 0.04 + band * 0.03);
    }
  },
  paintLand(p): void {
    paintBackdrop(p);
    paintGround(p);
    paintFarm(p);
    paintHarvest(p);
  },
  fixtures: [
    ...FRUIT_TREES.map((tree) => ({ fixture: 'fruit-tree' as const, ...tree })),
    { fixture: 'poplar', x: 630, y: 222 },
    { fixture: 'birch', x: 156, y: 318 },
    { fixture: 'bench', x: 322, y: 240 },
    { fixture: 'bench', x: 396, y: 336 },
    { fixture: 'lantern', x: 330, y: 292 },
    { fixture: 'lantern', x: 496, y: 332 },
    { fixture: 'well', x: 352, y: 318 },
    { fixture: 'crate', x: 176, y: 254 },
    { fixture: 'crate', x: 566, y: 276 },
    { fixture: 'sign', x: 342, y: 348 },
    { fixture: 'bush', x: 88, y: 238 },
    { fixture: 'bush', x: 634, y: 304 },
    { fixture: 'stump', x: 150, y: 346 },
    { fixture: 'rock', x: 606, y: 344 },
  ],
  places: {
    bench: [
      { x: 308, y: 240, facing: 1, seat: 5 },
      { x: 322, y: 240, facing: 1, seat: 5 },
      { x: 336, y: 240, facing: -1, seat: 5 },
      { x: 382, y: 336, facing: 1, seat: 5 },
      { x: 396, y: 336, facing: 1, seat: 5 },
      { x: 410, y: 336, facing: -1, seat: 5 },
    ],
    blanket: [
      { x: 84, y: 325, facing: 1 },
      { x: 142, y: 326, facing: -1 },
      { x: 114, y: 336, facing: -1 },
      { x: 126, y: 317, facing: -1 },
    ],
    tree: [
      { x: 190, y: 220, facing: 1 },
      { x: 300, y: 213, facing: 1 },
      { x: 478, y: 217, facing: -1 },
      { x: 280, y: 296, facing: -1 },
      { x: 448, y: 328, facing: 1 },
      { x: 586, y: 274, facing: 1 },
    ],
    bed: [
      { x: 24, y: 249, facing: 1 },
      { x: 60, y: 249, facing: -1 },
      { x: 24, y: 271, facing: 1 },
      { x: 60, y: 271, facing: -1 },
    ],
    // Wer etwas ausführt, steigt die Leiter zum Umgang der Mühle hinauf.
    tower: [{ x: MILL.x + MILL_LADDER, y: MILL.baseY + 3, facing: -1, climb: MILL_GALLERY }],
    house: [
      { x: 128, y: 240, facing: -1 },
      { x: 152, y: 240, facing: -1 },
      { x: 100, y: 245, facing: 1 },
      { x: 46, y: 238, facing: 1 },
    ],
    shore: [
      shore(492, 312, 1, { x: 514, y: 311 }),
      shore(520, 334, 1, { x: 530, y: 321 }),
      shore(566, 335, -1, { x: 560, y: 322 }),
      shore(528, 290, 1, { x: 536, y: 303 }),
      shore(606, 322, -1, { x: 588, y: 314 }),
    ],
    // Hinten an der Mauer schaut man über die Felder, vorn am Gartenzaun in den Garten.
    fence: [
      { x: 36, y: 311, facing: -1 },
      { x: 70, y: 311, facing: 1 },
      atWall(266, -1),
      { x: 414, y: Math.round(edge(414)) + 12, facing: -1 },
      atWall(436, 1),
      atWall(500, -1),
      atWall(580, -1),
    ],
    open: [
      { x: 186, y: 228, facing: 1 },
      { x: 262, y: 228, facing: -1 },
      { x: 440, y: 230, facing: 1 },
      { x: 540, y: 228, facing: -1 },
      { x: 172, y: 300, facing: 1 },
      { x: 380, y: 300, facing: -1 },
      { x: 430, y: 304, facing: 1 },
      { x: 560, y: 252, facing: -1 },
      { x: 620, y: 330, facing: -1 },
      { x: 240, y: 330, facing: 1 },
    ],
    front: [
      { x: 300, y: 353, facing: 1 },
      { x: 378, y: 354, facing: -1 },
      { x: 262, y: 352, facing: 1 },
      { x: 420, y: 356, facing: -1 },
      { x: 224, y: 354, facing: 1 },
    ],
    corner: [
      { x: 40, y: 344, facing: 1 },
      { x: 84, y: 348, facing: -1 },
      { x: 124, y: 354, facing: 1 },
      { x: 584, y: 350, facing: 1 },
      { x: 628, y: 355, facing: -1 },
    ],
  },
  door: { x: 111, y: 238 },
  strolls: [
    { left: 176, right: 290, top: 220, bottom: 240 },
    { left: 330, right: 470, top: 296, bottom: 334 },
    { left: 420, right: 590, top: 218, bottom: 244 },
  ],
  lamps: [
    { x: 330, y: 262, radius: 11, ground: 293 },
    { x: 496, y: 302, radius: 11, ground: 333 },
    { x: COTTAGE.left + 36, y: COTTAGE.baseY - 17, radius: 7, ground: COTTAGE.baseY + 6 },
    { x: COTTAGE.left + 54, y: COTTAGE.baseY - 17, radius: 7, ground: COTTAGE.baseY + 6 },
    { x: MILL.x, y: MILL.baseY - 33, radius: 5 },
    { x: MILL.x + 5, y: MILL.baseY - 53, radius: 5 },
  ],
  waters: [
    {
      area: {
        left: POND.x - POND.radiusX,
        right: POND.x + POND.radiusX,
        top: POND.y - POND.radiusY,
        bottom: POND.y + POND.radiusY,
      },
      contains: (x, y) => isInPond(POND, x, y, -4),
    },
    {
      area: { left: 566, right: 640, top: 240, bottom: 360 },
      contains: isInBrook,
    },
  ],
  chimneys: [{ x: COTTAGE.left + 52, y: COTTAGE.baseY - 61 }],
  landTop,
  obstacles: OBSTACLES,
  trails: [MAIN_PATH, MILL_PATH, POND_PATH].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 12, bottom: 66 },
  pond: POND,
};
