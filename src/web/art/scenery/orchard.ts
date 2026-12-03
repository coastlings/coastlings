import { createRandom } from '../../../protocol/names.ts';
import type { Painting } from '../../gfx/painting.ts';
import type { Rgb } from '../../gfx/surface.ts';
import { mix, rgb } from '../../gfx/surface.ts';
import { STAGE_HEIGHT } from '../../model/geometry.ts';
import type { Blob, Tones } from '../brush.ts';
import { paintFoliage } from '../brush.ts';
import {
  CREAM,
  GRASS_DARK,
  GRASS_DEEP,
  GRASS_LIGHT,
  LAMP,
  paintShadow,
  RUST,
  RUST_DARK,
  RUST_LIGHT,
  SAND,
  SHADOW,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../ground.ts';

/**
Pinsel für den Obstgarten: Felder in Streifen, Obstbäume, Windmühle, Scheune,
Bienenstöcke, Heuwagen und Vogelscheuche — aus denselben Tupfern wie der Rest der Welt.
*/

type Curve = (x: number) => number;
type Pair = readonly [number, number];
type Random = () => number;

const hexes = (list: string): Rgb[] => list.split(' ').map((hex) => rgb(hex));

const COOL = rgb('#3b3f6b');
/**
Die Farbe des Dunstes, in dem Fernes verblasst.
*/
export const HAZE = rgb('#e2efe6');
const BARN = rgb('#b65a43');
const BARN_DARK = rgb('#7d3b33');
const ROOF = rgb('#6d7c8c');
const ROOF_SHADE = rgb('#4a5568');
const DOOR = rgb('#8a5a35');
const TRUNK = rgb('#4a3327');
const TRUNK_LIGHT = rgb('#8a6240');
const WATER = rgb('#4fa6b8');
const WATER_DEEP = rgb('#2c7f9c');
const STONES = hexes('#a9a39c #c4bcae #8f8a8c #d2cabb');
const HAY = hexes('#8a6a2e #b98f3a #e0b850 #f3d77a #fff0b0');
const LEAVES = hexes('#22503f #3a784a #67a34d #a6cd5c #e0eb92');
const HIVES = hexes('#f3c6cf #bfdde6 #f4e2a0 #cfe5b9');

function tonesOf(colors: readonly Rgb[], haze = 0): Tones {
  const at = (index: number): Rgb => mix(colors[index] ?? WHITE, HAZE, haze);
  return [at(0), at(1), at(2), at(3), at(4)];
}

/**
Laub der Obstbäume und Hecken, je nach Entfernung im Dunst verblasst.
*/
export function leafTones(haze: number): Tones {
  return tonesOf(LEAVES, haze);
}

/**
Ein Vieleck aus einer flachen Zahlenreihe x, y, x, y …
*/
function shape(p: Painting, flat: readonly number[], color: Rgb, alpha = 1): void {
  const points: Pair[] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) {
    points.push([flat[index] ?? 0, flat[index + 1] ?? 0]);
  }
  p.poly(points, color, alpha);
}

export interface Fruit {
  readonly body: Rgb;
  readonly light: Rgb;
}

export const APPLE: Fruit = { body: rgb('#d8443a'), light: rgb('#ff9a7a') };
export const PEAR: Fruit = { body: rgb('#d6cb4e'), light: rgb('#f7f1a6') };

export interface FruitTree {
  readonly x: number;
  readonly baseY: number;
  readonly radius: number;
  readonly fruit: Fruit;
  readonly haze?: number;
}

/**
Ein gemalter Obstbaum: kurzer Stamm, runde Krone, darin Äpfel oder Birnen mit Glanzlicht.
*/
export function paintFruitTree(p: Painting, tree: FruitTree, random: Random): void {
  const { x, baseY: b, radius: r } = tree;
  const haze = tree.haze ?? 0;
  const bark = mix(TRUNK, HAZE, haze);
  const trunk = b - r * 0.85;
  paintShadow(p, x + r * 0.45, b + 0.4, r * 1.05, Math.max(0.8, r * 0.2));
  p.stroke(x, b, x + 0.3, trunk - r * 0.4, r * 0.26, bark, { softness: 0.3 });
  p.stroke(x - r * 0.07, b, x - r * 0.05, trunk, r * 0.09, mix(TRUNK_LIGHT, HAZE, haze));
  p.stroke(x, trunk, x - r * 0.55, trunk - r * 0.55, r * 0.11, bark);
  p.stroke(x, trunk + r * 0.1, x + r * 0.5, trunk - r * 0.5, r * 0.11, bark);
  const cy = trunk - r * 0.85;
  const blobs: Blob[] = [
    { x: x - r * 0.5, y: cy + r * 0.2, radius: r * 0.6 },
    { x: x + r * 0.52, y: cy + r * 0.22, radius: r * 0.58 },
    { x: x + r * 0.15, y: cy - r * 0.38, radius: r * 0.64 },
    { x: x - r * 0.1, y: cy + r * 0.05, radius: r * 0.72 },
  ];
  const grain = Math.min(1, Math.max(0.4, r / 16));
  paintFoliage(p, { blobs, tones: leafTones(haze), random, grain });
  const body = mix(tree.fruit.body, HAZE, haze);
  const light = mix(tree.fruit.light, HAZE, haze);
  const size = 0.35 + r * 0.045;
  for (let fruit = 0; fruit < Math.round(r * 1.5); fruit += 1) {
    const angle = random() * Math.PI * 2;
    const distance = (0.25 + Math.sqrt(random()) * 0.7) * r;
    const fx = x + Math.cos(angle) * distance;
    const fy = cy + Math.sin(angle) * distance * 0.82 + r * 0.1;
    p.dab(fx, fy, size, body, 1, 0.35);
    p.dab(fx - size * 0.35, fy - size * 0.35, size * 0.45, light, 0.9, 0.6);
  }
}

export interface OrchardRow {
  readonly line: Curve;
  readonly spacing: number;
  readonly radius: number;
  readonly haze: number;
  readonly isGap: (x: number) => boolean;
}

/**
Eine Reihe gemalter Obstbäume entlang einer Linie, mit Lücken, wo etwas anderes steht.
*/
export function paintOrchardRow(p: Painting, row: OrchardRow, seed: number): void {
  const random = createRandom(seed);
  for (
    let x = 4 + random() * row.spacing;
    x < p.width;
    x += row.spacing * (0.85 + random() * 0.3)
  ) {
    if (row.isGap(x)) {
      continue;
    }
    const radius = row.radius * (0.85 + random() * 0.3);
    const fruit = random() < 0.65 ? APPLE : PEAR;
    paintFruitTree(p, { x, baseY: row.line(x), radius, fruit, haze: row.haze }, random);
  }
}

/**
Eine Lage Feldsteine von links nach rechts, jede mit einer kleinen Lichtkante.
*/
function stoneCourse(p: Painting, from: number, to: number, y: Curve, random: Random): void {
  let x = from;
  while (x < to) {
    const width = 2.4 + random() * 2.8;
    const middle = Math.min(to - 1, x + width / 2);
    const tone = STONES[Math.floor(random() * STONES.length)] ?? WHITE;
    p.ellipse(middle, y(middle), width / 2 + 0.15, 1.3, tone, 1, 0.3);
    p.ellipse(middle - width * 0.15, y(middle) - 0.5, width * 0.22, 0.4, WHITE, 0.35, 0.8);
    x += width;
  }
}

/**
Eine Trockenmauer aus Feldsteinen, die dem Gelände folgt; Moos und Gras in den Fugen.
*/
export function paintDryWall(p: Painting, from: number, to: number, base: Curve): void {
  const random = createRandom(from);
  for (let x = from; x < to; x += 1.5) {
    p.ellipse(x + 1.5, base(x) + 1, 2.4, 1.1, SHADOW, 0.28, 0.9);
  }
  for (let row = 0; row < 3; row += 1) {
    stoneCourse(p, from + (row % 2) * 1.6, to, (x) => base(x) - 1.4 - row * 2.1, random);
  }
  for (let tuft = 0; tuft < (to - from) / 5; tuft += 1) {
    const x = from + random() * (to - from);
    const y = base(x) - (random() < 0.5 ? 6.4 : 0.4);
    p.dab(x, y, 0.8 + random() * 0.9, random() < 0.5 ? GRASS_DARK : GRASS_LIGHT, 0.85, 0.5);
  }
}

/**
Ein weißer Lattenzaun mit spitzen Latten, wie um einen Bauerngarten.
*/
export function paintPicketFence(p: Painting, from: number, to: number, y: number): void {
  const rail = mix(CREAM, COOL, 0.25);
  p.ellipse((from + to) / 2 + 2, y + 1, (to - from) / 2 + 2, 1.4, SHADOW, 0.3, 0.9);
  p.stroke(from, y - 6.2, to, y - 6.2, 0.9, rail);
  p.stroke(from, y - 2.6, to, y - 2.6, 0.9, rail);
  for (let x = from; x <= to; x += 3) {
    p.rect(x - 0.8, y - 8, 1.6, 8, CREAM);
    p.rect(x + 0.3, y - 8, 0.5, 8, COOL, 0.22);
    shape(p, [x - 0.8, y - 8, x + 0.8, y - 8, x, y - 9.6], CREAM);
  }
}

function paintBarrel(p: Painting, x: number, b: number): void {
  p.ellipse(x + 2, b + 0.4, 4.4, 1.1, SHADOW, 0.35, 0.9);
  p.ellipse(x, b - 3.6, 3.4, 4, WOOD, 1, 0.2);
  p.rect(x - 3.3, b - 5.6, 6.6, 0.8, SLATE, 0.8);
  p.rect(x - 3.3, b - 2, 6.6, 0.8, SLATE, 0.8);
  p.ellipse(x - 1.2, b - 4.2, 0.9, 2.6, WOOD_LIGHT, 0.55, 0.8);
  p.ellipse(x, b - 7.4, 2.8, 0.8, WOOD_DARK, 1, 0.4);
}

/**
Die Mostscheune: Giebel nach vorn, rote Bretter, großes Tor, Heuluke, davor Fässer und Äpfel.
*/
export function paintBarn(p: Painting, left: number, b: number): void {
  const right = left + 70;
  const cx = left + 35;
  const eave = b - 30;
  const apex = b - 58;
  const gable = (x: number): number => eave - (35 - Math.abs(x - cx)) * ((eave - apex) / 35);
  paintShadow(p, right - 1, b + 4, 42, 8);
  shape(p, [right, b, right, eave, right + 9, eave - 6, right + 9, b - 6], BARN_DARK);
  shape(p, [cx, apex, right + 3, eave + 1, right + 12, eave - 5, cx + 9, apex - 6], ROOF_SHADE);
  shape(p, [left, b, right, b, right, eave, cx, apex, left, eave], BARN);
  for (let x = left + 3.5; x < right; x += 4.4) {
    p.stroke(x, gable(x) + 1.5, x, b, 0.45, BARN_DARK, { alpha: 0.55 });
  }
  shape(p, [left, b, left + 10, b, left + 10, gable(left + 10), left, eave], WHITE, 0.14);
  shape(p, [right - 20, b, right, b, right, eave, right - 20, gable(right - 20)], COOL, 0.2);
  p.stroke(left - 4, eave + 2.5, cx, apex - 1.5, 3.4, ROOF);
  p.stroke(cx, apex - 1.5, right + 4, eave + 2.5, 3.4, ROOF_SHADE);
  p.stroke(left - 4, eave + 1.2, cx, apex - 2.8, 0.7, WHITE, { alpha: 0.4 });
  paintBarnDoor(p, cx, b);
  p.rect(cx - 5, apex + 11, 10, 9, rgb('#3a2a24'));
  p.rect(cx - 5.8, apex + 10.2, 11.6, 0.9, WOOD_DARK);
  for (let straw = 0; straw < 14; straw += 1) {
    const sx = cx - 4.6 + straw * 0.7;
    p.stroke(sx, apex + 19, sx + Math.sin(straw * 2.1) * 1.4, apex + 21.5, 0.5, HAY[3] ?? WHITE);
  }
  p.stroke(cx, apex + 4, cx, apex + 9, 0.5, SLATE);
  p.dab(cx, apex + 3.6, 1.1, WOOD_DARK);
  p.rect(left - 1, b - 4, 72, 5, rgb('#8f8a8c'));
  stoneCourse(p, left - 1, right + 1, () => b - 1.6, createRandom(left));
  paintBarrel(p, left + 6, b + 1);
  paintBarrel(p, left + 13, b + 2);
  const heap = createRandom(left);
  for (let apple = 0; apple < 16; apple += 1) {
    const dx = (heap() - 0.5) * 9;
    const ay = b + 1 - heap() * 3 * (1 - Math.abs(dx) / 5);
    p.dab(right - 10 + dx, ay, 0.9, apple % 3 === 0 ? PEAR.body : APPLE.body, 1, 0.35);
    p.dab(right - 10.3 + dx, ay - 0.3, 0.35, WHITE, 0.6, 0.6);
  }
}

function paintBarnDoor(p: Painting, cx: number, b: number): void {
  p.rect(cx - 12, b - 23, 24, 23, WOOD_DARK);
  for (const from of [cx - 11, cx + 0.4]) {
    p.rect(from, b - 22, 10.6, 22, WOOD);
    for (let x = from + 2.4; x < from + 10; x += 2.6) {
      p.stroke(x, b - 22, x, b, 0.35, WOOD_DARK, { alpha: 0.5 });
    }
    p.stroke(from + 0.6, b - 20.5, from + 10, b - 20.5, 0.9, CREAM);
    p.stroke(from + 0.6, b - 1.5, from + 10, b - 1.5, 0.9, CREAM);
    const isLeft = from < cx;
    p.stroke(from + (isLeft ? 0.8 : 9.8), b - 2, from + (isLeft ? 9.8 : 0.8), b - 20, 0.9, CREAM);
  }
  p.rect(cx + 3.4, b - 22, 7.6, 22, COOL, 0.18);
  p.dab(cx - 1.4, b - 11, 0.6, LAMP);
}

/**
Bienenstöcke in Pastellfarben auf einem Holzbock, davor ein paar Bienen.
*/
export function paintBeehives(p: Painting, left: number, b: number): void {
  const span = HIVES.length * 12.4;
  paintShadow(p, left + 24, b + 1.5, 26, 3);
  p.rect(left - 2, b - 6, span + 4, 1.8, WOOD_DARK);
  for (let leg = left - 1; leg <= left + span; leg += 12.4) {
    p.stroke(leg, b - 5, leg - 0.4, b, 1, WOOD_DARK);
  }
  for (const [index, color] of HIVES.entries()) {
    const x = left + index * 12.4;
    const top = b - (index % 2 === 0 ? 20 : 17);
    p.rect(x, top, 10, b - 6 - top, color);
    p.rect(x, (top + b - 6) / 2, 10, 0.6, mix(color, COOL, 0.35));
    p.rect(x, top, 2.2, b - 6 - top, WHITE, 0.3);
    p.rect(x + 7.4, top, 2.6, b - 6 - top, COOL, 0.2);
    p.rect(x - 1.2, top - 2.4, 12.4, 2.6, index % 2 === 0 ? RUST : ROOF);
    p.rect(x - 1.2, top - 2.4, 12.4, 0.7, WHITE, 0.35);
    p.rect(x + 3, b - 8, 4, 0.9, SLATE);
  }
  const bees = createRandom(left + b);
  for (let bee = 0; bee < 9; bee += 1) {
    const x = left + bees() * span;
    const y = b - 10 - bees() * 18;
    p.dab(x, y, 0.55, rgb('#f2c23a'), 1, 0.3);
    p.dab(x + 0.4, y, 0.3, SLATE, 1, 0.3);
  }
}

function paintWheel(p: Painting, x: number, y: number, radius: number, tone: Rgb): void {
  const at = (angle: number): Pair => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  for (let spoke = 0; spoke < 6; spoke += 1) {
    const [sx, sy] = at((spoke / 6) * Math.PI + 0.3);
    p.stroke(2 * x - sx, 2 * y - sy, sx, sy, 0.6, tone);
  }
  for (let step = 0; step < 28; step += 1) {
    const from = (step / 28) * Math.PI * 2;
    const [fx, fy] = at(from);
    const [tx, ty] = at(from + Math.PI / 14);
    const isLit = from > Math.PI * 1.05 && from < Math.PI * 1.6;
    p.stroke(fx, fy, tx, ty, 1.2, isLit ? WOOD_LIGHT : tone);
  }
  p.dab(x, y, 1.1, WOOD_DARK);
}

/**
Ein Leiterwagen voller Heu mit großen Speichenrädern und einer Forke.
*/
export function paintHayCart(p: Painting, left: number, b: number): void {
  paintShadow(p, left + 22, b + 0.5, 26, 3);
  p.stroke(left + 30, b - 8, left + 44, b - 2.5, 1, WOOD_DARK);
  paintWheel(p, left + 24, b - 6.5, 6, mix(WOOD_DARK, COOL, 0.3));
  const random = createRandom(left);
  const blobs = [
    { x: left + 7, y: b - 15, radius: 6 },
    { x: left + 16, y: b - 18, radius: 8 },
    { x: left + 26, y: b - 15.5, radius: 6.5 },
  ];
  paintFoliage(p, { blobs, tones: tonesOf(HAY), random, grain: 0.7, density: 1.3 });
  for (let straw = 0; straw < 20; straw += 1) {
    const x = left + 2 + random() * 30;
    const y = b - 12 - random() * 12;
    p.stroke(x, y, x + (random() - 0.5) * 4, y - 1.6, 0.35, HAY[4] ?? WHITE, { alpha: 0.8 });
  }
  p.rect(left, b - 12, 33, 4.4, WOOD);
  p.rect(left, b - 12, 33, 0.9, WOOD_LIGHT);
  for (let x = left + 2; x < left + 33; x += 5) {
    p.rect(x, b - 12, 0.7, 4.4, WOOD_DARK, 0.6);
  }
  p.rect(left + 26, b - 12, 7, 4.4, COOL, 0.2);
  paintWheel(p, left + 10, b - 6, 6.4, WOOD_DARK);
  p.stroke(left + 31, b - 8.5, left + 45, b - 3, 1.1, WOOD);
  p.stroke(left - 3, b, left + 6, b - 26, 0.6, WOOD_LIGHT);
  for (const tine of [-1, 0, 1]) {
    p.stroke(left + 6 + tine * 0.8, b - 26, left + 6.6 + tine * 1.1, b - 30, 0.35, SLATE);
  }
}

/**
Eine Vogelscheuche im Feld: Pfahl, Querholz, kariertes Hemd, Strohhut, auf dem Arm eine Krähe.
*/
export function paintScarecrow(p: Painting, x: number, b: number): void {
  const shirt = rgb('#4f7fb8');
  const straw = HAY[3] ?? WHITE;
  paintShadow(p, x + 3, b + 0.3, 5, 1);
  p.stroke(x, b, x, b - 22, 1.1, WOOD_DARK);
  p.stroke(x - 8.5, b - 15, x + 8.5, b - 15.6, 1, WOOD);
  p.stroke(x - 4.5, b - 15.6, x - 8.4, b - 15, 2.6, shirt);
  p.stroke(x + 4.5, b - 15.8, x + 8.4, b - 15.6, 2.6, mix(shirt, COOL, 0.3));
  shape(p, [x - 4.6, b - 17, x + 4.6, b - 17, x + 4, b - 8, x - 4, b - 8], shirt);
  for (const offset of [-2.5, 0.3, 2.8]) {
    p.stroke(x + offset, b - 17, x + offset * 0.9, b - 8, 0.4, RUST, { alpha: 0.7 });
  }
  p.rect(x + 1.2, b - 17, 3.4, 9, COOL, 0.2);
  for (const side of [-1, 1]) {
    p.stroke(x + side * 8.6, b - 15.3, x + side * 10, b - 13.7, 0.45, straw);
    p.stroke(x + side * 2, b - 8, x + side * 2.8, b - 6.4, 0.45, straw);
  }
  p.dab(x, b - 19.6, 2.4, rgb('#e9d6a6'), 1, 0.3);
  p.dab(x - 0.8, b - 19.8, 0.35, SLATE);
  p.dab(x + 0.8, b - 19.8, 0.35, SLATE);
  p.ellipse(x, b - 21.6, 4.8, 1, HAY[2] ?? WHITE, 1, 0.3);
  p.ellipse(x, b - 23, 2.6, 1.8, straw, 1, 0.3);
  p.rect(x - 2.5, b - 22.4, 5, 0.6, RUST);
  p.ellipse(x + 7, b - 17.2, 1.4, 1, SLATE, 1, 0.3);
  p.dab(x + 8.2, b - 17.8, 0.7, SLATE);
}

/**
Frisch Gepflücktes am Boden: eine Holzkiste oder ein geflochtener Korb mit Henkel, oben voller Obst.
*/
export function paintPicking(
  p: Painting,
  x: number,
  y: number,
  fruit: Fruit,
  isCrate: boolean,
): void {
  paintShadow(p, x + 2, y + 0.3, isCrate ? 6 : 4.6, 1.3);
  if (isCrate) {
    p.rect(x - 4.5, y - 5, 9, 5, WOOD);
    p.rect(x - 4.5, y - 3, 9, 0.5, WOOD_DARK, 0.7);
    p.rect(x - 4.5, y - 5, 9, 0.7, WOOD_LIGHT);
    p.rect(x + 2, y - 5, 2.5, 5, COOL, 0.2);
  } else {
    p.stroke(x - 3, y - 4, x, y - 8, 0.5, WOOD_DARK);
    p.stroke(x, y - 8, x + 3, y - 4, 0.5, WOOD_DARK);
  }
  const count = isCrate ? 5 : 4;
  for (let index = 0; index < count; index += 1) {
    const fx = x - 3.6 + index * (7.2 / (count - 1));
    const fy = y - (isCrate ? 5.6 + (index % 2) * 0.5 : 4.4);
    p.dab(fx, fy, isCrate ? 1 : 0.9, fruit.body, 1, 0.35);
    p.dab(fx - 0.3, fy - 0.3, 0.4, fruit.light, 0.9, 0.6);
  }
  if (isCrate) {
    return;
  }

  p.ellipse(x, y - 2, 3.6, 2.2, WOOD_LIGHT, 1, 0.25);
  for (let row = 0; row < 3; row += 1) {
    p.stroke(x - 3.2, y - 3 + row * 1.1, x + 3.2, y - 3 + row * 1.1, 0.3, WOOD);
  }
  p.ellipse(x + 1.6, y - 1.8, 1.6, 1.8, COOL, 0.2, 0.7);
}

/**
Eine Leiter, schräg an eine Baumkrone gelehnt.
*/
export function paintLeaningLadder(p: Painting, foot: Pair, top: Pair): void {
  const [fx, fy] = foot;
  const [tx, ty] = top;
  const length = Math.hypot(tx - fx, ty - fy);
  const nx = (-(ty - fy) / length) * 2.6;
  const ny = ((tx - fx) / length) * 2.6;
  p.stroke(fx + nx + 2, fy + 0.4, tx + nx + 2, ty + 0.4, 1.2, SHADOW, { alpha: 0.2 });
  for (let rung = 3; rung < length - 1; rung += 4) {
    const x = fx + ((tx - fx) * rung) / length;
    const y = fy + ((ty - fy) * rung) / length;
    p.stroke(x - nx, y - ny, x + nx, y + ny, 0.7, WOOD_LIGHT);
  }
  p.stroke(fx - nx, fy - ny, tx - nx, ty - ny, 0.9, WOOD_DARK);
  p.stroke(fx + nx, fy + ny, tx + nx, ty + ny, 0.9, WOOD);
}

/**
Halbe Breite des Bachs auf der Höhe y: vorn ist er breiter.
*/
export function brookHalf(width: number, y: number): number {
  return (width / 2) * (0.45 + (y / STAGE_HEIGHT) * 0.75);
}

type Walker = (x: number, y: number, half: number, slope: number) => void;

function walkCourse(course: readonly Pair[], width: number, paint: Walker): void {
  for (const [index, [fromX, fromY]] of course.entries()) {
    const to = course[index + 1];
    if (to === undefined) {
      continue;
    }
    const steps = Math.ceil(Math.hypot(to[0] - fromX, to[1] - fromY) / 0.7);
    const slope = Math.atan2(to[1] - fromY, to[0] - fromX);
    for (let step = 0; step < steps; step += 1) {
      const y = fromY + ((to[1] - fromY) * step) / steps;
      paint(fromX + ((to[0] - fromX) * step) / steps, y, brookHalf(width, y), slope);
    }
  }
}

function brookDetail(p: Painting, at: Pair, half: number, slope: number, random: Random): void {
  const [x, y] = at;
  const roll = random();
  const side = random() < 0.5 ? -1 : 1;
  if (roll < 0.1) {
    const off = x + (random() - 0.5) * half;
    const [dx, dy] = [Math.cos(slope) * 1.8, Math.sin(slope) * 1.8];
    p.stroke(off, y, off + dx, y + dy, 0.4, WHITE, { alpha: 0.55, softness: 0.7 });
  } else if (roll < 0.16) {
    const size = 0.7 + random() * 0.8;
    const sx = x + side * (half + 1.3);
    p.ellipse(sx, y, size * 1.2, size * 0.8, rgb('#8f97a6'), 1, 0.35);
    p.ellipse(sx - 0.3, y - 0.3, size * 0.5, size * 0.3, WHITE, 0.5, 0.7);
  } else if (roll < 0.26) {
    const foot = x + side * (half + 2.4);
    const tall = 1.6 + random() * 2.6;
    p.stroke(foot, y + 0.5, foot + side * 0.6, y - tall, 0.45, GRASS_DARK);
    p.stroke(foot + 0.6, y + 0.5, foot + 1.2, y - tall * 0.7, 0.4, GRASS_LIGHT);
  }
}

/**
Ein Bach mit Kiesufer, Uferpflanzen und Wellen; `course` ist der schon geglättete Lauf.
*/
export function paintBrook(p: Painting, course: readonly Pair[], width: number): void {
  const random = createRandom(Math.round(width * 13));
  const bank = mix(SAND, WOOD, 0.25);
  const sky = rgb('#bfe6ee');
  walkCourse(course, width, (x, y, half) => {
    p.ellipse(x + 1, y + 0.8, half + 4, (half + 4) * 0.75, GRASS_DEEP, 0.1, 0.9);
  });
  walkCourse(course, width, (x, y, half) => {
    p.ellipse(x, y, half + 1.6, (half + 1.6) * 0.85, bank, 0.9, 0.55);
  });
  walkCourse(course, width, (x, y, half) => {
    p.ellipse(x, y, half, half * 0.85, WATER, 1, 0.35);
  });
  walkCourse(course, width, (x, y, half) => {
    p.ellipse(x + half * 0.2, y + 0.2, half * 0.5, half * 0.4, WATER_DEEP, 0.25, 0.9);
    p.ellipse(x - half * 0.4, y - 0.2, half * 0.25, half * 0.2, sky, 0.2, 1);
  });
  walkCourse(course, width, (x, y, half, slope) => {
    brookDetail(p, [x, y], half, slope, random);
  });
}

/**
Ein Holzsteg über den Bach, mit Geländer auf der hinteren Seite.
*/
export function paintFootbridge(p: Painting, x: number, y: number, span: number): void {
  const [left, right] = [x - span / 2, x + span / 2];
  p.ellipse(x + 1.5, y + 3.6, span / 2 + 1, 1.4, SHADOW, 0.4, 0.8);
  p.rect(left, y - 2.6, span, 5.2, WOOD);
  for (let plank = left; plank < right; plank += 2.2) {
    p.rect(plank, y - 2.6, 0.45, 5.2, WOOD_DARK, 0.6);
  }
  p.rect(left, y - 2.6, span, 0.8, WOOD_LIGHT);
  p.rect(left, y + 1.8, span, 0.8, WOOD_DARK);
  for (const post of [left + 0.6, x, right - 0.6]) {
    p.stroke(post, y - 2.4, post, y - 8.4, 0.9, WOOD_DARK);
  }
  p.stroke(left + 0.6, y - 8, right - 0.6, y - 8, 0.8, WOOD);
  p.stroke(left + 0.6, y - 8.5, right - 0.6, y - 8.5, 0.35, WOOD_LIGHT);
}

export interface Meadow {
  readonly seed: number;
  /**
  Ab hier wächst das hohe Gras.
  */
  readonly top: number;
  readonly isOffLimits: (x: number, y: number) => boolean;
}

/**
Kornblumen über die Wiese verstreut; vorn hohes, leicht wehendes Gras mit Rispen.
*/
export function paintTallMeadow(p: Painting, meadow: Meadow): void {
  const random = createRandom(meadow.seed);
  const { top } = meadow;
  const style = { alpha: 0.85, softness: 0.5 };
  for (let group = 0; group < 60; group += 1) {
    const cx = random() * p.width;
    const cy = 236 + random() * (p.height - 238);
    for (let flower = 0; flower < 3 + Math.floor(random() * 4); flower += 1) {
      const x = cx + (random() - 0.5) * 14;
      const y = cy + (random() - 0.5) * 6;
      if (meadow.isOffLimits(x, y) || y > p.height - 1) {
        continue;
      }
      p.stroke(x, y + 3, x + 0.2, y, 0.35, GRASS_DEEP, { alpha: 0.85 });
      p.dab(x, y, 1.1, rgb('#4a73d8'), 1, 0.35);
      p.dab(x - 0.3, y - 0.3, 0.5, rgb('#a9c4ff'), 0.9, 0.6);
    }
  }
  for (let blade = 0; blade < 1400; blade += 1) {
    const x = random() * p.width;
    const y = top + random() * (p.height - top);
    if (meadow.isOffLimits(x, y)) {
      continue;
    }
    const height = 4 + ((y - top) / (p.height - top)) * 6 + random() * 4;
    const lean = (random() - 0.3) * 3;
    const [midX, midY] = [x + lean * 0.4, y - height * 0.6];
    p.stroke(x, y, midX, midY, 0.55, random() < 0.5 ? GRASS_DEEP : GRASS_DARK, style);
    p.stroke(midX, midY, x + lean, y - height, 0.4, GRASS_LIGHT, style);
    if (random() < 0.05) {
      p.ellipse(x + lean, y - height, 0.5, 1.4, rgb('#d9c27a'), 0.9, 0.5);
    }
  }
}

/**
Die Höhe des Umgangs über dem Fuß — dorthin führt die Leiter.
*/
export const MILL_GALLERY = 24;
/**
So weit rechts von der Mitte lehnt die Leiter zum Umgang.
*/
export const MILL_LADDER = 14;
const MILL_BODY = 72;
const SAIL_LENGTH = 53;

/**
Eine Galerieholländer-Windmühle: Steinsockel, verbretterter Achtkant, Umgang, Haube und vier Flügel.
*/
export function paintWindmill(p: Painting, x: number, b: number): void {
  paintShadow(p, x + 30, b + 2, 34, 6);
  millBase(p, x, b);
  millBody(p, x, b);
  millGallery(p, x, b - MILL_GALLERY);
  millCap(p, x, b - MILL_BODY);
  const hub: Pair = [x, b - MILL_BODY + 1];
  for (let arm = 0; arm < 4; arm += 1) {
    millSail(p, hub, -0.62 + (arm * Math.PI) / 2, arm);
  }
  p.dab(hub[0], hub[1], 2.6, WOOD_DARK);
  p.dab(hub[0] - 0.7, hub[1] - 0.7, 1, WOOD_LIGHT);
  const ladder = x + MILL_LADDER;
  for (let rung = 3; rung < MILL_GALLERY; rung += 4.2) {
    p.stroke(ladder - 3.4, b - rung, ladder + 3.4, b - rung, 0.8, WOOD_LIGHT);
  }
  for (const rail of [ladder - 3.4, ladder + 3.4]) {
    p.stroke(rail, b + 0.5, rail, b - MILL_GALLERY - 1, 1, WOOD_DARK);
  }
}

function millBase(p: Painting, x: number, b: number): void {
  const random = createRandom(x);
  const top = b - MILL_GALLERY;
  shape(p, [x - 21, b, x + 21, b, x + 18, top, x - 18, top], rgb('#8f8a8c'));
  for (let rise = 1.4; rise < MILL_GALLERY; rise += 2.8) {
    const half = 21 - (rise / MILL_GALLERY) * 3;
    stoneCourse(p, x - half + (Math.round(rise) % 2) * 1.6, x + half, () => b - rise, random);
  }
  shape(p, [x - 21, b, x - 14, b, x - 12, top, x - 18, top], WHITE, 0.18);
  shape(p, [x + 8, b, x + 21, b, x + 18, top, x + 6, top], COOL, 0.3);
  p.rect(x - 6, b - 15, 12, 15, WOOD_DARK);
  p.ellipse(x, b - 15, 6, 3, WOOD_DARK, 1, 0.2);
  p.rect(x - 5, b - 15, 10, 15, DOOR);
  p.ellipse(x, b - 15, 5, 2.4, DOOR, 1, 0.2);
  p.rect(x - 0.2, b - 16, 0.5, 16, WOOD_DARK, 0.5);
  p.dab(x + 3, b - 7.5, 0.7, LAMP);
  p.ellipse(x, b + 1, 24, 1.8, GRASS_DEEP, 0.6, 0.8);
}

function millBody(p: Painting, x: number, b: number): void {
  const bottom = b - MILL_GALLERY;
  const top = b - MILL_BODY;
  shape(p, [x - 17, bottom, x + 17, bottom, x + 10, top, x - 10, top], rgb('#efe2c6'));
  for (const share of [-0.66, -0.33, 0, 0.33, 0.66]) {
    p.stroke(x + share * 17, bottom, x + share * 10, top, 0.45, WOOD, { alpha: 0.45 });
  }
  for (let y = bottom - 3; y > top; y -= 3) {
    const half = 10 + ((y - top) / (bottom - top)) * 7;
    p.stroke(x - half, y, x + half, y, 0.35, COOL, { alpha: 0.12 });
  }
  shape(p, [x - 17, bottom, x - 11, bottom, x - 6, top, x - 10, top], WHITE, 0.22);
  shape(p, [x + 6, bottom, x + 17, bottom, x + 10, top, x + 4, top], COOL, 0.28);
  for (const [wx, wy] of [
    [x - 2.2, b - 35.2],
    [x + 3, b - 55.2],
  ] as const) {
    p.rect(wx - 0.8, wy - 0.8, 5.6, 6.6, SLATE);
    p.rect(wx, wy, 4, 5, LAMP);
    p.rect(wx, wy, 4, 2, WHITE, 0.3);
    p.rect(wx + 1.8, wy, 0.5, 5, SLATE);
  }
}

function millGallery(p: Painting, x: number, deck: number): void {
  for (const side of [-1, 1]) {
    p.stroke(x + side * 17, deck + 6, x + side * 25, deck + 1, 0.9, WOOD_DARK);
  }
  p.rect(x - 26, deck - 1, 52, 2.6, WOOD_DARK);
  p.rect(x - 26, deck - 1, 52, 0.8, WOOD_LIGHT);
  p.rect(x - 26, deck + 1.6, 52, 1, COOL, 0.3);
  for (let post = x - 25.5; post <= x + 26; post += 4.25) {
    p.rect(post - 0.35, deck - 8, 0.7, 7, WOOD_DARK);
  }
  p.rect(x - 26, deck - 8.4, 52, 0.9, WOOD);
  p.rect(x - 26, deck - 8.6, 52, 0.35, WOOD_LIGHT);
  p.rect(x - 26, deck - 4.6, 52, 0.5, WOOD_DARK, 0.7);
}

function millCap(p: Painting, x: number, rim: number): void {
  const outline: Pair[] = [];
  for (let step = 0; step <= 20; step += 1) {
    const angle = Math.PI + (step / 20) * Math.PI;
    outline.push([x + Math.cos(angle) * 13, rim + Math.sin(angle) * 11]);
  }
  p.poly(outline, RUST);
  p.poly([...outline.filter(([px]) => px >= x + 2), [x + 2, rim]], RUST_DARK, 0.7);
  for (let row = 2; row < 10; row += 2.4) {
    const half = 13 * Math.sqrt(1 - (row / 11) ** 2);
    for (let tx = -half + 1 + (row % 4.8 < 2.4 ? 0 : 1.6); tx < half - 2; tx += 3.6) {
      p.stroke(x + tx, rim - row, x + tx + 2, rim - row, 0.55, RUST_LIGHT, { alpha: 0.5 });
    }
  }
  p.ellipse(x - 5, rim - 7, 4, 2, WHITE, 0.25, 0.9);
  p.rect(x - 14, rim - 0.6, 28, 1.8, WOOD_DARK);
  p.stroke(x, rim - 11, x, rim - 15, 0.7, SLATE);
  p.dab(x, rim - 15.6, 1, LAMP);
}

function millSail(p: Painting, hub: Pair, angle: number, arm: number): void {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const at = (along: number, across: number): Pair => [
    hub[0] + dx * along - dy * across,
    hub[1] + dy * along + dx * across,
  ];
  const [inner, outer] = [8, SAIL_LENGTH - 1];
  const cloth = arm % 2 === 0 ? CREAM : mix(CREAM, COOL, 0.18);
  p.poly([at(inner, 1.2), at(outer, 1.2), at(outer, 8.6), at(inner, 8.6)], cloth, 0.92);
  p.poly([at(inner, 5.6), at(outer, 5.6), at(outer, 8.6), at(inner, 8.6)], COOL, 0.12);
  const lath = (from: Pair, to: Pair, width: number): void => {
    p.stroke(from[0], from[1], to[0], to[1], width, WOOD_DARK, { alpha: 0.8 });
  };
  for (const across of [1.2, 4.9, 8.6]) {
    lath(at(inner, across), at(outer, across), across === 8.6 ? 0.6 : 0.4);
  }
  for (let along = inner; along <= outer; along += 3.8) {
    lath(at(along, 1.2), at(along, 8.6), 0.35);
  }
  const [tipX, tipY] = at(SAIL_LENGTH, 0);
  p.stroke(hub[0], hub[1], tipX, tipY, 1.5, WOOD_DARK);
  p.stroke(hub[0] - dy * 0.4, hub[1] + dx * 0.4, tipX, tipY, 0.45, WOOD_LIGHT, { alpha: 0.7 });
}
