import { createRandom } from '../../protocol/names.ts';
import { LEAF_TONES, paintFoliage } from '../art/brush.ts';
import type { Pond } from '../art/buildings.ts';
import { isInPond, paintBunting, paintLadder } from '../art/buildings.ts';
import {
  CREAM,
  GRASS_DARK,
  GRASS_DEEP,
  GRASS_LIGHT,
  paintBlanket,
  paintFlowers,
  paintGardenBed,
  paintGlitter,
  paintMeadow,
  paintShadow,
  paintSkyDome,
  paintTufts,
  paintWater,
  RUST,
  RUST_DARK,
  RUST_LIGHT,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../art/ground.ts';
import type { Stall, TownHouse } from '../art/scenery/market.ts';
import {
  BLOOMS,
  chimneyTop,
  COOL,
  GOLD,
  heap,
  ivy,
  paintClockTower,
  paintFountain,
  paintInnSign,
  paintStall,
  paintTownHouse,
  pick,
  shape,
  STONE,
  STONE_LIGHT,
  STONE_TONES,
} from '../art/scenery/market.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { FixtureName } from '../model/fixtures.ts';
import type { Point, Spot } from '../model/geometry.ts';
import type { FixturePlacement, Lamp, Scene } from './types.ts';

/**
Schauplatz: der Marktplatz eines kleinen Küstendorfs — hinten Bürgerhäuser und der Uhrturm, rechts die Brüstung über dem Meer.
*/

const COBBLE_TONES = ['#cbbba3', '#bba98f', '#d8c9ae', '#a89884', '#c4b49c', '#b3a796'].map((hex) =>
  rgb(hex),
);

/**
Wärmere und kühlere Zonen im Pflaster, damit es nicht wie ein Muster wirkt.
*/
function cobbleTone(x: number, y: number, random: () => number): Rgb {
  const zone = Math.sin(x / 47 + y / 29) * 0.5 + Math.sin(x / 23 - y / 41) * 0.5;
  const base = pick(COBBLE_TONES, random, STONE);
  return zone > 0 ? mix(base, rgb('#e8cfa2'), zone * 0.3) : mix(base, rgb('#9b9aa3'), -zone * 0.25);
}

function cobble(p: Painting, x: number, y: number, size: Point, tone: Rgb): void {
  const { x: width, y: height } = size;
  p.ellipse(x + 0.3, y + 0.4, width / 2, height / 2, COOL, 0.14, 0.5);
  p.ellipse(x, y, width / 2 - 0.2, height / 2 - 0.15, tone, 1, 0.4);
  p.ellipse(
    x - width * 0.12,
    y - height * 0.16,
    width * 0.22,
    height * 0.13,
    rgb('#fff6e2'),
    0.32,
    0.8,
  );
}

function cobbleRows(
  p: Painting,
  isPaved: (x: number, y: number) => boolean,
  top: number,
  random: () => number,
): void {
  for (let y = top; y < p.height + 3;) {
    const rowHeight = 2.1 + ((y - top) / (p.height - top)) * 2.4;
    for (let x = -3 - random() * 4; x < p.width + 4;) {
      const width = rowHeight * (1.05 + random() * 0.8);
      const cx = x + width / 2;
      const cy = y + (random() - 0.5) * rowHeight * 0.45;
      x += width + 0.1;
      if (isPaved(cx, cy)) {
        cobble(p, cx, cy, { x: width, y: rowHeight }, cobbleTone(cx, cy, random));
      }
    }
    y += rowHeight - 0.15;
  }
}

/**
Kopfsteinpflaster: unregelmäßige runde Steine in warmen Grautönen, hinten klein, vorn groß; am Rand wächst Gras hinein.
*/
function paintCobbles(p: Painting, isPaved: (x: number, y: number) => boolean, top: number): void {
  const random = createRandom(5);
  p.fill((x, y) => (isPaved(x, y) ? rgb('#a09280') : null));
  cobbleRows(p, isPaved, top, random);
  for (let index = 0; index < 30; index += 1) {
    const x = random() * p.width;
    const y = top + random() * (p.height - top);
    const isLit = random() < 0.55;
    const color = isLit ? rgb('#fff0c8') : COOL;
    p.ellipse(x, y, 30 + random() * 40, 8 + random() * 10, color, isLit ? 0.12 : 0.07, 1);
  }
  const isRim = (x: number, y: number): boolean =>
    isPaved(x, y) && !(isPaved(x - 3, y) && isPaved(x + 3, y) && isPaved(x, y + 3));
  for (let y = top; y < p.height; y += 1.3) {
    for (let x = 0; x < p.width; x += 1.3) {
      if (!isRim(x, y) || random() < 0.4) {
        continue;
      }
      const color = random() < 0.5 ? GRASS_DARK : GRASS_LIGHT;
      p.dab(x + (random() - 0.5) * 2, y, 0.9 + random() * 1.1, color, 0.85, 0.5);
    }
  }
}

/**
Ein Ring aus hellerem Pflaster um den Brunnen.
*/
function paintCobbleRing(p: Painting, pond: Pond, width: number): void {
  const random = createRandom(23);
  for (let ring = 0; ring < width; ring += 3) {
    const radiusX = pond.radiusX + 11 + ring * 1.6;
    const radiusY = pond.radiusY + 9 + ring;
    const count = Math.round(radiusX * 1.1);
    for (let step = 0; step < count; step += 1) {
      const angle = ((step + (ring % 2) * 0.5) / count) * Math.PI * 2;
      const x = pond.x + Math.cos(angle) * radiusX;
      const y = pond.y + 3 + Math.sin(angle) * radiusY;
      const size = { x: 4.4 + random(), y: 2.6 + (y - pond.y) * 0.04 };
      cobble(p, x, y, size, mix(cobbleTone(x, y, random), rgb('#efe2c8'), 0.35));
    }
  }
}

/**
Ein Weg aus hellen Sandsteinplatten, der durchs Pflaster führt.
*/
function paintLane(p: Painting, points: readonly (readonly number[])[], width: number): void {
  const random = createRandom(Math.round(width * 13 + (points[0]?.[0] ?? 0)));
  let walked = 0;
  let next = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const [fromX = 0, fromY = 0] = points[index] ?? [];
    const [toX = 0, toY = 0] = points[index + 1] ?? [];
    const length = Math.hypot(toX - fromX, toY - fromY);
    // Die Plattenreihen laufen über die Knicke hinweg gleichmäßig weiter.
    for (; next < walked + length; next += 2.6) {
      const t = (next - walked) / length;
      const y = fromY + (toY - fromY) * t;
      const half = (width / 2) * (0.6 + (y / p.height) * 0.6);
      const x = fromX + (toX - fromX) * t;
      const row = Math.round(next / 2.6) % 2 === 0 ? [-0.5, 0.5] : [-0.75, 0, 0.75];
      for (const side of row) {
        const slab = half / row.length + 0.6;
        const tone = mix(rgb('#e8d9b6'), rgb('#cdb892'), random());
        p.ellipse(x + side * half + 0.4, y + 0.6, slab, 1.6, COOL, 0.2, 0.4);
        p.ellipse(x + side * half, y, slab - 0.3, 1.4, tone, 1, 0.25);
        p.ellipse(x + side * half - slab * 0.3, y - 0.5, slab * 0.4, 0.4, WHITE, 0.35, 0.8);
      }
    }
    walked += length;
  }
}

/**
Eine niedrige Brüstung aus Bruchstein über dem Hafen, mit Deckplatten und Blumentöpfen.
*/
function paintSeaWall(p: Painting, fromX: number, toX: number, top: (x: number) => number): void {
  const random = createRandom(61);
  for (let x = fromX; x < toX; x += 1) {
    p.rect(x, top(x), 1.2, 10, rgb('#a59c90'));
  }
  for (let x = fromX; x < toX; x += 4.6) {
    p.ellipse(x + 2.3, top(x) + 3.6, 2.2, 1.3, pick(STONE_TONES, random, STONE), 1, 0.3);
    p.ellipse(x + 4.5, top(x) + 6.8, 2.2, 1.3, pick(STONE_TONES, random, STONE), 1, 0.3);
  }
  for (let x = fromX; x < toX; x += 1) {
    p.rect(x, top(x) - 1.6, 1.2, 2.6, STONE_LIGHT);
    p.rect(x, top(x) - 1.6, 1.2, 0.7, WHITE, 0.6);
    p.rect(x, top(x) + 1, 1.2, 0.8, COOL, 0.3);
    p.dab(x, top(x) + 10.4, 1.6, GRASS_DEEP, 0.2, 0.8);
  }
  for (let x = fromX + 10; x < toX; x += 46) {
    p.rect(x - 1.6, top(x) - 3.4, 3.2, 3.6, RUST_DARK);
    p.rect(x - 1.6, top(x) - 3.4, 1, 3.6, RUST_LIGHT, 0.6);
    for (let flower = 0; flower < 5; flower += 1) {
      const color = flower % 2 === 0 ? GRASS_DARK : pick(BLOOMS, random, RUST);
      p.dab(x - 2 + flower, top(x) - 4.4 - random() * 1.4, 0.9, color, 1, 0.4);
    }
  }
  ivy(p, fromX + 30, top(fromX + 30) + 10, 9, 62);
  ivy(p, fromX + 180, top(fromX + 180) + 10, 8, 63);
}

/**
Ein Fahnenmast mit Wimpel, der im Wind steht.
*/
function paintFlagpole(p: Painting, x: number, baseY: number, height: number): void {
  p.stroke(x, baseY, x, baseY - height, 1.2, rgb('#e9e4d8'));
  p.stroke(x + 0.4, baseY, x + 0.4, baseY - height, 0.4, COOL, { alpha: 0.4 });
  p.dab(x, baseY - height - 1, 1.2, GOLD);
  for (let step = 0; step < 18; step += 1) {
    const color = step % 6 < 3 ? rgb('#2c7f9c') : CREAM;
    p.rect(
      x + 1 + step,
      baseY - height + 2 + Math.sin(step / 3) * 0.9,
      1.1,
      5 - step * 0.12,
      color,
    );
  }
}

/**
Ein Handkarren mit Säcken und Kürbissen.
*/
function paintCart(p: Painting, x: number, baseY: number): void {
  paintShadow(p, x + 14, baseY + 1, 18, 3);
  p.stroke(x + 24, baseY - 9, x + 38, baseY - 4, 1, WOOD_DARK);
  for (const [dx, dy, tone] of [
    [5, 14, '#d9c49a'],
    [11, 15, '#cbb488'],
    [17, 14, '#d9c49a'],
  ] as const) {
    p.ellipse(x + dx, baseY - dy, 3.6, 4.4, rgb(tone), 1, 0.3);
    p.ellipse(x + dx - 1, baseY - dy - 1.4, 1.4, 2, WHITE, 0.3, 0.8);
    p.stroke(x + dx - 1, baseY - dy - 4, x + dx + 1, baseY - dy - 4, 0.6, WOOD_DARK);
  }
  for (const dx of [21, 24]) {
    p.dab(x + dx, baseY - 12, 2.2, rgb('#e8843a'), 1, 0.3);
    p.dab(x + dx - 0.6, baseY - 12.8, 0.8, RUST_LIGHT, 0.7, 0.6);
  }
  p.rect(x, baseY - 11, 26, 6, WOOD);
  p.rect(x, baseY - 11, 26, 0.9, WOOD_LIGHT);
  p.rect(x, baseY - 8, 26, 0.5, WOOD_DARK, 0.6);
  p.rect(x + 18, baseY - 11, 8, 6, COOL, 0.2);
  p.dab(x + 9, baseY - 4.4, 4.4, WOOD_DARK, 1, 0.2);
  p.dab(x + 9, baseY - 4.4, 3.2, WOOD, 1, 0.2);
  p.dab(x + 9, baseY - 4.4, 1, WOOD_DARK);
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = (spoke / 4) * Math.PI;
    const dx = Math.cos(angle) * 3.2;
    const dy = Math.sin(angle) * 3.2;
    p.stroke(x + 9 - dx, baseY - 4.4 - dy, x + 9 + dx, baseY - 4.4 + dy, 0.5, WOOD_DARK);
  }
  p.stroke(x + 2, baseY - 5, x + 1, baseY, 0.9, WOOD_DARK);
}

/**
Ein Kübel mit einem rund geschnittenen Bäumchen, wie sie vor den Haustüren stehen.
*/
function paintTub(p: Painting, x: number, baseY: number, seed: number): void {
  const random = createRandom(seed);
  paintShadow(p, x + 2, baseY + 0.5, 5, 1.2);
  shape(p, [x - 3.2, baseY - 6, x + 3.2, baseY - 6, x + 2.4, baseY, x - 2.4, baseY], RUST);
  p.rect(x - 3.4, baseY - 6.4, 6.8, 1.2, RUST_LIGHT);
  p.rect(x + 0.8, baseY - 5.2, 2, 5, COOL, 0.25);
  p.stroke(x, baseY - 6, x, baseY - 10, 0.7, WOOD_DARK);
  const blobs = [
    { x, y: baseY - 13, radius: 4.4 },
    { x: x - 2, y: baseY - 11, radius: 3 },
    { x: x + 2.2, y: baseY - 11.4, radius: 3 },
  ];
  paintFoliage(p, { blobs, tones: LEAF_TONES, random, grain: 0.6 });
  for (let bloom = 0; bloom < 4; bloom += 1) {
    const color = pick(BLOOMS, random, WHITE);
    p.dab(x + (random() - 0.5) * 7, baseY - 10 - random() * 6, 0.7, color, 1, 0.4);
  }
}

/**
Ein Fass mit Eisenreifen.
*/
function paintBarrel(p: Painting, x: number, baseY: number): void {
  paintShadow(p, x + 3, baseY + 0.6, 6, 1.6);
  p.ellipse(x, baseY - 5, 4.6, 5.6, WOOD, 1, 0.15);
  for (const dx of [-2.6, -0.8, 1, 2.8]) {
    p.stroke(x + dx, baseY - 10, x + dx * 1.1, baseY - 0.6, 0.35, WOOD_DARK, { alpha: 0.5 });
  }
  p.ellipse(x - 1.6, baseY - 6, 1.4, 4, WHITE, 0.2, 0.8);
  p.ellipse(x + 2, baseY - 5, 1.8, 4.4, COOL, 0.25, 0.8);
  p.rect(x - 4.2, baseY - 8.6, 8.4, 0.9, SLATE);
  p.rect(x - 4.2, baseY - 1.8, 8.4, 0.9, SLATE);
  p.ellipse(x, baseY - 10.4, 4, 1.3, WOOD_LIGHT, 1, 0.2);
  p.ellipse(x, baseY - 10.2, 3, 0.8, WOOD_DARK, 0.5, 0.4);
}

/**
Ein Weidenkorb, gehäuft voll.
*/
function paintBasket(p: Painting, x: number, baseY: number, fill: string): void {
  const random = createRandom(Math.round(x * 5 + baseY));
  paintShadow(p, x + 2, baseY + 0.4, 6, 1.4);
  heap(p, x, baseY - 5.6, [rgb(fill), mix(rgb(fill), WHITE, 0.25)], random);
  shape(p, [x - 5, baseY - 5, x + 5, baseY - 5, x + 4, baseY, x - 4, baseY], WOOD_LIGHT);
  for (let y = baseY - 4; y < baseY; y += 1.3) {
    p.stroke(x - 4.4, y, x + 4.4, y, 0.4, WOOD, { alpha: 0.8 });
  }
  p.rect(x + 1.6, baseY - 5, 3, 5, COOL, 0.2);
}

const HORIZON = 150;
const HOUSE_BASE = 206;
const WALL_FROM = 352;
const POND: Pond = { x: 318, y: 280, radiusX: 34, radiusY: 11 };

const HOUSE = { baseY: HOUSE_BASE, door: '#8a5a35', isSlate: false, hasGable: false } as const;
const HOUSES: readonly TownHouse[] = [
  {
    ...HOUSE,
    left: -6,
    width: 76,
    wall: 56,
    roof: 34,
    plaster: '#eadfc4',
    shutter: '#2c7f9c',
    hasTimber: true,
    doorAt: 10,
    windows: [30, 52],
    chimneyAt: 50,
    seed: 3,
  },
  {
    ...HOUSE,
    left: 112,
    width: 86,
    wall: 60,
    roof: 36,
    plaster: '#f3e6c2',
    shutter: '#3e7a58',
    door: '#6f4a32',
    isSlate: true,
    hasTimber: true,
    doorAt: 36,
    windows: [10, 38, 64],
    chimneyAt: 62,
    seed: 5,
  },
  {
    ...HOUSE,
    left: 216,
    width: 70,
    wall: 52,
    roof: 42,
    plaster: '#e8c39a',
    shutter: '#8c4739',
    door: '#2c7f9c',
    hasGable: true,
    hasTimber: false,
    doorAt: 8,
    windows: [30, 50],
    chimneyAt: 50,
    seed: 7,
  },
  {
    ...HOUSE,
    left: 288,
    width: 64,
    wall: 64,
    roof: 30,
    plaster: '#cfe0d6',
    shutter: '#b06a52',
    isSlate: true,
    hasTimber: false,
    doorAt: 40,
    windows: [8, 44],
    chimneyAt: 16,
    seed: 9,
  },
];

const STALLS: readonly Stall[] = [
  { left: 140, baseY: 256, width: 44, stripe: '#d06c40', goods: 'fruit' },
  { left: 384, baseY: 250, width: 46, stripe: '#d9a441', goods: 'bread' },
  { left: 470, baseY: 300, width: 48, stripe: '#4f7fb8', goods: 'fish' },
  { left: 178, baseY: 322, width: 44, stripe: '#c45a8a', goods: 'flowers' },
];

/**
Paare aus einer flachen Zahlenliste — so bleiben die vielen Koordinaten kurz.
*/
function pairs(flat: readonly number[]): [number, number][] {
  const result: [number, number][] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) {
    result.push([flat[index] ?? 0, flat[index + 1] ?? 0]);
  }
  return result;
}

/**
Plätze aus Dreiergruppen: x, y und Blickrichtung.
*/
function spots(flat: readonly number[]): Spot[] {
  const result: Spot[] = [];
  for (let index = 0; index + 2 < flat.length; index += 3) {
    const facing = flat[index + 2] === 1 ? 1 : -1;
    result.push({ x: flat[index] ?? 0, y: flat[index + 1] ?? 0, facing });
  }
  return result;
}

function place(fixture: FixtureName, flat: readonly number[]): FixturePlacement[] {
  return pairs(flat).map(([x, y]) => ({ fixture, x, y }));
}

/**
Ein Platz am Brunnenrand mit dem Punkt im Wasser, wo die Münze liegt.
*/
function atBasin(x: number, y: number, facing: 1 | -1, water: Point): Spot {
  return { x, y, facing, water };
}

const MAIN_LANE = meander(pairs([207, 213, 232, 244, 262, 296, 300, 330, 320, 359]));
const WEST_LANE = meander(pairs([0, 282, 130, 282, 244, 262]));
const EAST_LANE = meander(pairs([366, 284, 452, 262, 540, 256]));
const BEDS = pairs([558, 232, 558, 250]);
const LANTERNS = pairs([236, 256, 128, 304, 406, 302, 468, 232]);
const CART = { x: 246, y: 236 } as const;

function wallTop(x: number): number {
  return 206 + 1.2 * Math.sin(x / 37);
}

function edge(x: number): number {
  return x < WALL_FROM ? HOUSE_BASE - 7 : wallTop(x) - 1;
}

/**
Die Rasenstücke: vorn links und rechts, hinten rechts an der Brüstung und ein schmaler Streifen unter ihr.
*/
function isVerge(x: number, y: number): boolean {
  return (
    y > 286 + (x / 200) ** 2 * 70 ||
    y > 288 + ((640 - x) / 200) ** 2 * 64 ||
    ((x - 640) / 104) ** 2 + ((y - 230) / 46) ** 2 < 1 ||
    (x > WALL_FROM + 2 && y < wallTop(x) + 15)
  );
}

function isOffLimits(x: number, y: number): boolean {
  return (
    !isVerge(x, y) ||
    y < wallTop(x) + 12 ||
    BEDS.some(([bx, by]) => x > bx - 4 && x < bx + 50 && y > by - 4 && y < by + 14) ||
    (x > 526 && x < 574 && y > 310 && y < 328)
  );
}

function windowLamps(house: TownHouse): Lamp[] {
  const top = house.baseY - house.wall;
  const upper = house.windows
    .filter((_x, index) => (index + house.seed) % 2 === 0)
    .map((x) => ({ x: house.left + x + 4.8, y: top + house.wall * 0.14 + 5.5, radius: 6 }));
  const lower = house.windows
    .filter((x) => Math.abs(x - house.doorAt) >= 14)
    .map((x) => ({ x: house.left + x + 4.8, y: top + house.wall * 0.56 + 5, radius: 7 }));
  return [...upper, ...lower.map((lamp) => ({ ...lamp, ground: house.baseY + 4 }))];
}

/**
Häuser, Turm und was an ihnen hängt; alles steht an der hinteren Kante des Platzes.
*/
function paintHouseRow(p: Painting): void {
  paintClockTower(p, 92, HOUSE_BASE, { x: 30, y: 140 });
  for (const house of HOUSES) {
    paintTownHouse(p, house);
  }
  paintLadder(p, 103, HOUSE_BASE, 46);
  paintInnSign(p, 196, 172);
  for (const [x, seed] of pairs([24, 1, 142, 2, 166, 3, 246, 4, 322, 5, 346, 6])) {
    paintTub(p, x, HOUSE_BASE + 1, seed);
  }
  paintBunting(p, 64, 160, 112, 158);
  paintBunting(p, 198, 150, 290, 152);
  paintBunting(p, 352, 150, 476, 142);
}

/**
Stände, Fässer, Körbe, Karren und der Brunnen — von hinten nach vorn.
*/
function paintMarket(p: Painting): void {
  const [fruit, bread, fish, flowers] = STALLS;
  for (const [x, y] of BEDS) {
    paintGardenBed(p, x, y, 46, 10);
  }
  for (const stall of [bread, fruit]) {
    if (stall !== undefined) {
      paintStall(p, stall);
    }
  }
  paintCart(p, CART.x, CART.y);
  paintBasket(p, 128, 258, '#d8442f');
  paintBarrel(p, 191, 256);
  paintBasket(p, 436, 251, '#d39552');
  paintFountain(p, POND);
  for (const stall of [fish, flowers]) {
    if (stall !== undefined) {
      paintStall(p, stall);
    }
  }
  paintBarrel(p, 465, 300);
  paintBasket(p, 226, 323, '#f6b6d0');
  paintBlanket(p, 550, 320);
}

export const MARKET_SCENE: Scene = {
  id: 'markt',
  title: 'Marktplatz',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, HORIZON);
    paintWater(surface, theme, HORIZON, 222, 8);
    paintGlitter(surface, theme, HORIZON, 210);
    // Eine ferne Landzunge mit einem Dorf im Dunst.
    const ridge: [number, number][] = [[420, HORIZON + 1]];
    for (let x = 424; x <= 646; x += 3) {
      ridge.push([x, HORIZON - (5 + 4 * Math.sin((x - 420) / 60) + 2 * Math.sin(x / 13))]);
    }
    ridge.push([646, HORIZON + 1]);
    surface.poly(ridge, mix(theme.haze, theme.skyBottom, 0.3), 0.9);
    const far = mix(theme.haze, theme.skyTop, 0.35);
    for (const [x, width, height] of [
      [520, 5, 4],
      [527, 4, 6],
      [533, 6, 4],
      [590, 4, 5],
    ] as const) {
      surface.rect(x, HORIZON - 8 - height, width, height, far, 0.8);
    }
  },
  paintLand(surface): void {
    paintMeadow(surface, { edge, seed: 71 });
    paintCobbles(surface, (x, y) => y >= edge(x) && !isVerge(x, y), HOUSE_BASE - 8);
    paintCobbleRing(surface, POND, 7);
    paintLane(surface, MAIN_LANE, 14);
    paintLane(surface, WEST_LANE, 11);
    paintLane(surface, EAST_LANE, 11);
    for (const seed of [13, 29]) {
      paintFlowers(surface, seed, edge, isOffLimits);
      paintTufts(surface, seed + 8, edge, isOffLimits);
    }
    paintSeaWall(surface, WALL_FROM, 642, wallTop);
    paintFlagpole(surface, 476, wallTop(476) + 1, 66);
    paintHouseRow(surface);
    paintMarket(surface);
  },
  fixtures: [
    ...place('tree', [64, 314]),
    ...place('bench', [80, 330, 520, 240]),
    ...place('birch', [610, 316]),
    ...place('poplar', [614, 238]),
    ...place('lantern', LANTERNS.flat()),
    ...place('sign', [160, 346]),
    ...place('crate', [208, 262, 446, 258, 532, 302]),
    ...place('bush', [12, 304, 632, 290]),
  ],
  places: {
    bench: spots([
      66, 330, 1, 80, 330, 1, 94, 330, -1, 506, 240, 1, 520, 240, -1, 534, 240, -1,
    ]).map((spot) => ({ ...spot, seat: 5 })),
    blanket: spots([522, 321, 1, 580, 322, -1, 552, 332, -1, 562, 311, -1]),
    tree: spots([40, 316, 1, 92, 312, -1, 594, 312, 1, 626, 320, -1, 626, 246, -1]),
    bed: spots([572, 231, 1, 590, 231, -1, 572, 249, 1, 590, 249, -1]),
    // Am Uhrturm lehnt eine Leiter: wer etwas ausführt, steigt hinauf und sieht nach der Uhr.
    tower: [{ x: 103, y: 210, facing: -1, climb: 42 }],
    house: spots([
      12, 212, 1, 168, 212, -1, 230, 212, -1, 334, 212, 1, 162, 264, -1, 408, 258, -1, 494, 308, 1,
      200, 330, 1,
    ]),
    shore: [
      atBasin(318, 299, 1, { x: 318, y: 286 }),
      atBasin(290, 297, 1, { x: 300, y: 285 }),
      atBasin(348, 297, -1, { x: 338, y: 285 }),
      atBasin(274, 282, 1, { x: 290, y: 280 }),
      atBasin(362, 282, -1, { x: 346, y: 280 }),
      atBasin(290, 265, 1, { x: 300, y: 276 }),
    ],
    fence: spots([
      362, 226, 1, 452, 226, 1, 480, 226, -1, 506, 226, 1, 548, 226, -1, 600, 226, 1, 628, 226, -1,
    ]),
    open: spots([
      230, 226, 1, 346, 236, -1, 100, 262, 1, 56, 290, 1, 238, 284, -1, 392, 284, 1, 440, 318, -1,
      540, 288, -1, 150, 276, 1, 360, 330, -1, 272, 252, 1,
    ]),
    front: spots([290, 353, 1, 340, 354, -1, 250, 352, 1, 390, 355, -1, 436, 354, 1]),
    corner: spots([20, 352, 1, 92, 354, -1, 146, 356, 1, 600, 354, -1, 560, 356, 1]),
  },
  door: { x: 154, y: 212 },
  strolls: [
    { left: 20, right: 140, top: 266, bottom: 296 },
    { left: 236, right: 420, top: 312, bottom: 344 },
    { left: 444, right: 540, top: 224, bottom: 262 },
    { left: 10, right: 300, top: 211, bottom: 217 },
  ],
  lamps: [
    ...LANTERNS.map(([x, y]) => ({ x, y: y - 30, radius: 11, ground: y + 1 })),
    ...HOUSES.flatMap((house) => windowLamps(house)),
  ],
  waters: [
    {
      area: { left: 284, right: 352, top: 269, bottom: 291 },
      contains: (x, y) => isInPond(POND, x, y, -1),
    },
    {
      area: { left: WALL_FROM + 4, right: 640, top: HORIZON + 2, bottom: 206 },
      contains: (x, y) =>
        x > WALL_FROM + 4 && y >= HORIZON + 2 && y < wallTop(x) - 4 && Math.abs(x - 476) > 2,
    },
  ],
  chimneys: HOUSES.map((house) => chimneyTop(house)),
  landTop: (x) => (x < WALL_FROM ? HOUSE_BASE + 3 : wallTop(x) + 15),
  obstacles: [
    { left: 120, right: 196, top: 222, bottom: 258 },
    { left: 380, right: 440, top: 218, bottom: 252 },
    { left: 460, right: 524, top: 268, bottom: 302 },
    { left: 172, right: 232, top: 290, bottom: 324 },
    { left: 300, right: 336, top: 246, bottom: 276 },
    { left: CART.x - 4, right: CART.x + 40, top: CART.y - 20, bottom: CART.y + 2 },
    ...BEDS.map(([x, y]) => ({ left: x - 2, right: x + 48, top: y + 1, bottom: y + 12 })),
  ],
  trails: [MAIN_LANE, WEST_LANE, EAST_LANE].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 10, bottom: 52 },
  sail: { y: 178 },
  sea: { left: WALL_FROM, right: 640, top: 156, bottom: 196 },
  pond: POND,
};
