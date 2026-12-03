import { createRandom } from '../../../protocol/names.ts';
import type { Painting } from '../../gfx/painting.ts';
import type { Rgb } from '../../gfx/surface.ts';
import { mix, rgb } from '../../gfx/surface.ts';
import type { Area, Point } from '../../model/geometry.ts';
import type { Tones } from '../brush.ts';
import { LEAF_TONES, paintFoliage } from '../brush.ts';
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
  SHADOW,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../ground.ts';

/**
Was zum Hafen gehört: Kai, Mole, Steg, Kutter, Räucherei, Bootsschuppen, Kran und Fischerkram —
gemalt mit denselben Tupfern und Farben wie die übrigen Bauten.
*/

const COOL: Rgb = rgb('#3b3f6b');
const STONE = rgb('#b9ae9c');
const STONE_LIGHT = rgb('#e3d9c4');
const STONE_DARK = rgb('#857c78');
const GROUT = rgb('#7b726c');
const SUN = rgb('#fff0c4');
const WET = rgb('#2c3d4c');
const TAR = rgb('#4a3b36');
const TAR_LIGHT = rgb('#6f5a4c');
const ROPE = rgb('#c9a46a');
const NET = rgb('#3f5f52');
const FLOAT = rgb('#f08a3c');
const BRICK = rgb('#a8553f');
const ROOF = rgb('#5b6478');
const TEAL = rgb('#3f8f7a');
const [DEEP, SHADE, LEAF, LIGHT, GLOW] = ['#173f40', '#255a48', '#3d7f50', '#74ad58', '#b4d670'];
const THICKET: Tones = [rgb(DEEP), rgb(SHADE), rgb(LEAF), rgb(LIGHT), rgb(GLOW)];
const ORIGIN: Point = { x: 0, y: 0 };

type Ground = (x: number) => number;
type Segment = readonly [fromX: number, fromY: number, toX: number, toY: number];

function line(p: Painting, segment: Segment, width: number, color: Rgb, alpha = 1): void {
  p.stroke(segment[0], segment[1], segment[2], segment[3], width, color, { alpha });
}

/**
Ein Vieleck aus einer flachen Liste von Koordinaten: x, y, x, y, …
*/
function shape(p: Painting, color: Rgb, alpha: number, xy: readonly number[], at = ORIGIN): void {
  const points: [number, number][] = [];
  for (let index = 0; index + 1 < xy.length; index += 2) {
    points.push([at.x + (xy[index] ?? 0), at.y + (xy[index + 1] ?? 0)]);
  }
  p.poly(points, color, alpha);
}

function pane(p: Painting, x: number, y: number, width: number, height: number): void {
  p.rect(x - 0.8, y - 0.8, width + 1.6, height + 1.6, SLATE);
  p.rect(x, y, width, height, LAMP);
  p.rect(x, y, width, height * 0.4, WHITE, 0.25);
  p.rect(x + width / 2 - 0.3, y, 0.6, height, SLATE);
}

/**
Bretter oder Steine leben von kurzen hellen und kühlen Strichen.
*/
function grain(p: Painting, area: Area, seed: number, amount: number): void {
  const random = createRandom(seed);
  for (let index = 0; index < amount; index += 1) {
    const x = area.left + random() * (area.right - area.left);
    const y = area.top + random() * (area.bottom - area.top);
    const isLighter = random() < 0.5;
    line(
      p,
      [x, y, x + 1 + random() * 2.5, y],
      0.5,
      isLighter ? WHITE : COOL,
      isLighter ? 0.18 : 0.14,
    );
  }
}

function ivy(p: Painting, x: number, baseY: number, height: number, seed: number): void {
  const random = createRandom(seed);
  const blobs = [];
  for (let rise = 0; rise < height; rise += 3.4) {
    const t = rise / height;
    const spread = (random() - 0.5) * (7 - t * 4);
    blobs.push({ x: x + spread, y: baseY - rise, radius: 4.4 * (1 - t) + 1.5 });
  }
  paintFoliage(p, { blobs, tones: LEAF_TONES, random, density: 1.3, grain: 0.7 });
}

/**
Weiches Licht und Schatten auf dem Pflaster, ohne über die Kante zu malen.
*/
function sunlight(x: number, y: number): number {
  return 0.5 + 0.3 * Math.sin(x / 47 + y / 19) + 0.2 * Math.sin(x / 13 - y / 7 + 2);
}

function cobble(p: Painting, at: Point, size: Point, random: () => number): void {
  const { x, y } = at;
  const [radiusX, radiusY] = [size.x, size.y];
  const light = sunlight(x, y);
  const base = mix(STONE, random() < 0.5 ? STONE_LIGHT : STONE_DARK, random() * 0.5);
  const tone = mix(mix(base, COOL, (1 - light) * 0.25), SUN, light * 0.22);
  p.ellipse(x, y, radiusX, radiusY, tone, 1, 0.3);
  p.ellipse(x - radiusX * 0.25, y - radiusY * 0.35, radiusX * 0.5, radiusY * 0.35, WHITE, 0.3, 0.8);
  p.ellipse(x + radiusX * 0.2, y + radiusY * 0.45, radiusX * 0.7, radiusY * 0.3, COOL, 0.2, 0.8);
  if (random() < 0.05) {
    p.dab(x + radiusX, y + radiusY * 0.6, 0.7, GRASS_DARK, 0.8, 0.5);
  }
}

/**
Der Kai: großes Pflaster an der Kante, nach vorn ins Gras auslaufend; vorn an der Kante Granitblöcke.
*/
export function paintQuay(p: Painting, edge: Ground, bottom: Ground): void {
  const random = createRandom(61);
  let highest = p.height;
  let lowest = 0;
  for (let x = 0; x < p.width; x += 1) {
    const top = edge(x);
    p.rect(x, top, 1.05, bottom(x) - top - 7, GROUT);
    p.rect(x, top, 1.05, 5, SHADOW, 0.2);
    highest = Math.min(highest, top);
    lowest = Math.max(lowest, bottom(x));
  }
  let row = 0;
  for (let y = highest; y < lowest; row += 1) {
    const depth = (y - highest) / (lowest - highest);
    const height = 2.1 + depth * 1.4;
    const width = 4 + depth * 2.6;
    for (let x = (row % 2) * width * 0.5 - width; x < p.width + width; x += width) {
      const cx = x + (random() - 0.5) * 0.8;
      const cy = y + height / 2;
      const isOutside = cy < edge(cx) + 3.6 || cy > bottom(cx);
      const isThinning = cy > bottom(cx) - 7 && random() < (cy - bottom(cx) + 7) / 9;
      if (isOutside || isThinning) {
        continue;
      }
      cobble(p, { x: cx, y: cy }, { x: width * (0.4 + random() * 0.08), y: height * 0.43 }, random);
    }
    y += height;
  }
  // Zwischen den Steinen am Rand wächst schon Gras.
  for (let index = 0; index < 1400; index += 1) {
    const x = random() * p.width;
    const y = bottom(x) - 9 + random() * 11;
    const color = random() < 0.5 ? GRASS_DARK : GRASS_LIGHT;
    line(p, [x, y, x + (random() - 0.5), y - 1.4 - random() * 1.8], 0.45, color, 0.85);
  }
  paintKerb(p, edge, random);
}

function paintKerb(p: Painting, edge: Ground, random: () => number): void {
  for (let x = 0; x < p.width; x += 0.8) {
    p.dab(x, edge(x) - 0.9, 1, WET, 0.55, 0.8);
  }
  for (let x = -4; x < p.width + 4;) {
    const length = 7 + random() * 6;
    const [a, b] = [x + 0.3, x + length - 0.3];
    const block = (top: number, low: number): number[] => {
      return [a, edge(a) + top, b, edge(b) + top, b, edge(b) + low, a, edge(a) + low];
    };
    shape(p, mix(STONE_LIGHT, STONE, random() * 0.7), 1, block(0, 3.2));
    shape(p, WHITE, 0.45, block(0, 0.8));
    shape(p, COOL, 0.25, block(2.5, 3.2));
    x += length;
  }
}

/**
Die Mole: eine Steinmauer, die von rechts vorn in den Hafen hinausläuft, mit Blockwurf am Fuß.
*/
export function paintMole(p: Painting, endX: number, top: Ground, face: Ground): void {
  const random = createRandom(73);
  const reach = p.width - endX;
  for (let x = endX; x < p.width + 2; x += 0.6) {
    const near = (x - endX) / reach;
    p.ellipse(x, top(x) - 1.2 - near, 1.4, 1.1, WHITE, 0.4 * random(), 0.9);
    p.rect(x, top(x) - 1 - near * 2, 0.7, 1.2 + near * 2, STONE_LIGHT);
    p.rect(x, top(x), 0.7, face(x), mix(STONE, STONE_DARK, 0.35));
  }
  for (let x = endX; x < p.width; x += 5 + random() * 4) {
    const middle = top(x) + face(x) / 2;
    line(p, [x, top(x), x, top(x) + face(x)], 0.4, GROUT, 0.6);
    line(p, [x + 2, middle, x + 7, middle], 0.35, GROUT, 0.4);
  }
  // Blockwurf und Schaum am Fuß der Mauer, vorn größer als hinten.
  for (let index = 0; index < 160; index += 1) {
    const x = endX - 3 + random() * (reach + 6);
    const y = top(x) + face(x) + random() * 1.5;
    const size = 1 + Math.max(0, (x - endX) / reach) * 1.6 + random() * 0.8;
    p.ellipse(x, y + size * 0.4, size * 1.5, size * 0.45, WHITE, 0.4, 0.9);
    p.ellipse(x, y, size, size * 0.62, mix(STONE_DARK, STONE, random()), 1, 0.35);
    p.ellipse(x - size * 0.3, y - size * 0.25, size * 0.45, size * 0.2, STONE_LIGHT, 0.8, 0.7);
  }
  p.ellipse(endX - 1, top(endX) + face(endX) / 2, 3, face(endX) / 2 + 1, STONE, 1, 0.4);
}

/**
Das kleine Molenfeuer am Kopf der Mole: weiß mit rotem Kopf, kein Turm.
*/
export function paintHarbourLight(p: Painting, x: number, baseY: number): void {
  p.ellipse(x + 4, baseY + 0.6, 6, 1.2, SHADOW, 0.35, 0.9);
  shape(p, CREAM, 1, [-3.4, 0, 3.4, 0, 2.6, -15, -2.6, -15], { x, y: baseY });
  p.rect(x + 0.8, baseY - 15, 2.4, 15, COOL, 0.3);
  p.rect(x - 2.9, baseY - 9, 5.8, 2.2, RUST);
  p.rect(x - 1, baseY - 4.4, 2, 4.4, WOOD_DARK);
  p.rect(x - 3.8, baseY - 16, 7.6, 1.2, SLATE);
  p.rect(x - 2, baseY - 20.5, 4, 4.5, RUST);
  p.rect(x - 1.3, baseY - 20, 2.6, 3, LAMP);
  shape(p, RUST_DARK, 1, [-2.8, -20.5, 2.8, -20.5, 0, -23], { x, y: baseY });
  p.dab(x - 1.6, baseY - 12, 0.6, WHITE, 0.5, 0.8);
}

/**
Ein Holzsteg von der Kaikante ins Becken: Bohlen quer, hinten schmaler, Pfähle und Schatten im Wasser.
*/
export function paintPier(p: Painting, area: Area): void {
  const { left, right, top, bottom } = area;
  const inset = (y: number): number => ((bottom - y) / (bottom - top)) * 2.5;
  const far = inset(top);
  const random = createRandom(Math.round(left));
  for (let y = top + 2; y < bottom; y += 1.2) {
    p.ellipse(right - inset(y) + 4, y + 1.5, 4.5, 1.2, SHADOW, 0.12, 0.9);
  }
  const piles: Point[] = [];
  for (let y = top + 6; y < bottom - 4; y += 8) {
    piles.push({ x: left + inset(y) - 0.8, y }, { x: right - inset(y) + 0.8, y });
  }
  for (let x = left + far + 1; x < right - far; x += 5) {
    piles.push({ x, y: top + 1 });
  }
  for (const pile of piles) {
    p.rect(pile.x - 0.75, pile.y, 1.5, 4.5, WOOD_DARK);
    line(p, [pile.x, pile.y + 5.5, pile.x, pile.y + 9], 0.9, WOOD_DARK, 0.25);
  }
  const [near, end, rim] = [left + far, right - far, top - 1.2];
  p.rect(near, top - 0.6, end - near, 2.4, WOOD_DARK);
  shape(p, WOOD_DARK, 1, [near - 1.6, top + 0.8, near, top, left, bottom, left - 1.6, bottom]);
  const deck = mix(WOOD, CREAM, 0.25);
  for (let y = rim; y < bottom; y += 2.3) {
    const from = left + inset(y);
    const span = right - inset(y) - from;
    const tone = mix(deck, random() < 0.5 ? WOOD_LIGHT : WOOD, 0.15 + random() * 0.35);
    p.rect(from, y, span, 2.3, tone);
    p.rect(from, y + 1.95, span, 0.35, WOOD_DARK, 0.45);
    p.dab(from + span * 0.22, y + 1.1, 0.25, WOOD_DARK, 0.5, 0.5);
    p.dab(from + span * 0.78, y + 1.1, 0.25, WOOD_DARK, 0.5, 0.5);
  }
  shape(p, WHITE, 0.12, [near, rim, near + 4, rim, left + 4, bottom, left, bottom]);
  shape(p, COOL, 0.18, [end - 5, rim, end, rim, right, bottom, right - 5, bottom]);
  grain(p, area, 91, (right - left) * (bottom - top) * 0.12);
  for (let y = top + 3; y < bottom - 8; y += 16) {
    for (const x of [left + inset(y) + 0.6, right - inset(y) - 0.6]) {
      p.rect(x - 1, y - 3.4, 2, 3.8, WOOD_DARK);
      p.rect(x - 1, y - 3.4, 0.8, 3.8, WOOD_LIGHT, 0.7);
      p.ellipse(x, y - 3.4, 1, 0.45, WOOD_LIGHT, 1, 0.3);
    }
  }
}

export interface Cutter {
  /**
  Linkes Ende des Rumpfs.
  */
  readonly x: number;
  readonly waterY: number;
  readonly length: number;
  readonly hull: Rgb;
  readonly stripe: Rgb;
  /**
  In welche Richtung der Bug zeigt.
  */
  readonly bow: 1 | -1;
}

/**
Wo der Kutter steht: Suchrahmen für Wasser und Glitzer.
*/
export function cutterArea(cutter: Cutter): Area {
  return {
    left: cutter.x - 1,
    right: cutter.x + cutter.length + 1,
    top: cutter.waterY - cutter.length * 0.5,
    bottom: cutter.waterY + 1.5,
  };
}

/**
Ein Kutter in seinen eigenen Maßen: `at(u)` gibt die Stelle von Heck (0) bis Bug (1), `deck(u)` die Deckhöhe.
*/
interface Hull {
  readonly cutter: Cutter;
  readonly scale: number;
  readonly at: (u: number) => number;
  readonly deck: (u: number) => number;
}

function hullOf(cutter: Cutter): Hull {
  const { x, waterY, length, bow } = cutter;
  const scale = length / 64;
  return {
    cutter,
    scale,
    at: (u) => x + (bow === 1 ? u : 1 - u) * length,
    deck: (u) => waterY - (8.5 + 4.5 * u ** 2.4 - 1.2 * Math.sin(u * Math.PI)) * scale,
  };
}

/**
Wo am Mast das Topplicht hängt — bei Nacht leuchtet es.
*/
export function mastLamp(cutter: Cutter): Point {
  const hull = hullOf(cutter);
  return { x: hull.at(0.55), y: hull.deck(0.55) - 28 * hull.scale };
}

/**
Ein Fischkutter, längsseits gesehen: bunter Rumpf mit Zierstreifen, Ruderhaus, Mast, Netze an Deck.
*/
export function paintCutter(p: Painting, cutter: Cutter): void {
  const hull = hullOf(cutter);
  const { at, deck, scale } = hull;
  const { x, waterY, length, stripe } = cutter;
  paintReflection(p, hull);
  p.ellipse(x + length / 2, waterY + 0.6, length * 0.55, 1.6 * scale, COOL, 0.35, 0.8);
  const outline: [number, number][] = [];
  for (let u = 0; u <= 1.0001; u += 0.05) {
    outline.push([at(u), deck(u)]);
  }
  outline.push([at(0.9), waterY], [at(0.06), waterY], [at(0), waterY - 3.5 * scale]);
  p.poly(outline, cutter.hull);
  for (let u = 0; u < 1; u += 0.02) {
    const sheer: Segment = [at(u), deck(u), at(u + 0.02), deck(u + 0.02)];
    const lift = 1.3 * scale;
    line(p, [sheer[0], sheer[1] + lift, sheer[2], sheer[3] + lift], 1.5 * scale, stripe);
    line(p, sheer, 0.7 * scale, WHITE, 0.6);
  }
  const bootX = Math.min(at(0.05), at(0.9));
  p.rect(bootX, waterY - 1.6 * scale, length * 0.85, 1.6 * scale, RUST_DARK, 0.85);
  p.rect(x, waterY - 5 * scale, length, 2 * scale, COOL, 0.18);
  paintWheelhouse(p, hull);
  paintRigging(p, hull);
  const random = createRandom(Math.round(x * 3));
  for (let index = 0; index < 6; index += 1) {
    const u = 0.48 + random() * 0.32;
    p.dab(at(u), deck(u) - 1.2 * scale, 1.9 * scale, NET, 0.95, 0.4);
  }
  for (const u of [0.52, 0.62, 0.74]) {
    p.dab(at(u), deck(u) - 2.6 * scale, scale, FLOAT, 1, 0.3);
  }
  for (const u of [0.3, 0.45, 0.6]) {
    p.dab(at(u), deck(u) + 3.6 * scale, 1.3 * scale, u === 0.45 ? FLOAT : WHITE, 1, 0.3);
  }
}

function paintWheelhouse(p: Painting, { at, deck, scale }: Hull): void {
  const left = Math.min(at(0.12), at(0.32));
  const width = Math.abs(at(0.32) - at(0.12));
  const top = deck(0.2) - 10 * scale;
  p.rect(left, top, width, 10 * scale, CREAM);
  p.rect(left + width * 0.7, top, width * 0.3, 10 * scale, COOL, 0.25);
  const step = (width - 2) / 3;
  for (let index = 0; index < 3; index += 1) {
    p.rect(left + 1.4 + index * step, top + 2 * scale, step - 1.2, 3 * scale, SLATE);
    p.rect(left + 1.4 + index * step, top + 2 * scale, 1, 1, WHITE, 0.5);
  }
  p.rect(left - 1.2, top - 1.6 * scale, width + 2.4, 1.8 * scale, RUST);
  p.rect(left - 1.2, top - 1.6 * scale, width + 2.4, 0.6, RUST_LIGHT);
  line(p, [left + width * 0.6, top - 1.6 * scale, left + width * 0.6, top - 5 * scale], 0.6, SLATE);
}

function paintRigging(p: Painting, { cutter, at, deck, scale }: Hull): void {
  const mastX = at(0.55);
  const foot = deck(0.55);
  const head = foot - 34 * scale;
  line(p, [mastX, foot, mastX, head], 1.3 * scale, WOOD_DARK);
  line(p, [mastX - 0.3, foot, mastX - 0.3, head], 0.5 * scale, WOOD_LIGHT, 0.8);
  const yard = head + 9 * scale;
  line(p, [mastX - 5 * scale, yard, mastX + 5 * scale, yard], 0.7, WOOD_DARK);
  line(p, [mastX, head + 10 * scale, at(0.95), deck(0.95)], 0.3, SLATE, 0.8);
  line(p, [mastX, head + 4 * scale, at(0.03), deck(0.03)], 0.3, SLATE, 0.8);
  line(p, [mastX, foot - 5 * scale, at(0.2), foot - 13 * scale], 0.9 * scale, WOOD_DARK);
  const [tack, peak, clew] = [foot - 7 * scale, head + 12 * scale, foot - 13 * scale];
  shape(p, mix(CREAM, RUST_LIGHT, 0.35), 0.95, [mastX, tack, mastX, peak, at(0.36), clew]);
  const flag = mastX - cutter.bow * 5 * scale;
  shape(p, cutter.stripe, 1, [mastX, head, flag, head + 1.5 * scale, mastX, head + 3 * scale]);
  p.dab(mastX, head + 6 * scale, 0.8, LAMP, 0.9, 0.4);
}

function paintReflection(p: Painting, { cutter, at, scale }: Hull): void {
  const { x, waterY, length } = cutter;
  const random = createRandom(Math.round(x * 5));
  for (let depth = 0.5; depth < 10 * scale; depth += 0.9) {
    const wobble = (random() - 0.5) * 2;
    const [y, fade] = [waterY + depth, 0.3 * (1 - depth / (10 * scale))];
    line(p, [x + 3 + wobble, y, x + length - 4 + wobble, y], 0.7, cutter.hull, fade);
  }
  const mastX = at(0.55);
  for (let depth = 2; depth < 22 * scale; depth += 2.2) {
    const wobble = random() - 0.5;
    const fade = 0.25 * (1 - depth / (22 * scale));
    const y = waterY + depth;
    line(p, [mastX + wobble, y, mastX - wobble, y + 1.2], 0.6, WOOD_DARK, fade);
  }
}

/**
Die Räucherei: geteertes Holz, Schieferdach, ein hoher Ziegelschornstein und Fisch an der Stange.
*/
export function paintSmokehouse(p: Painting, left: number, baseY: number, width: number): void {
  const right = left + width;
  paintShadow(p, left + width * 0.95, baseY + 3, width * 0.6, 7);
  const chimneyX = left + width * 0.7;
  p.rect(chimneyX, baseY - 66, 8, 40, BRICK);
  for (let y = baseY - 64; y < baseY - 30; y += 2.2) {
    line(p, [chimneyX, y, chimneyX + 8, y], 0.3, RUST_DARK, 0.6);
  }
  p.rect(chimneyX + 5.4, baseY - 66, 2.6, 40, COOL, 0.3);
  p.rect(chimneyX - 1.4, baseY - 68, 10.8, 2.6, SLATE);
  p.rect(left, baseY - 27, width, 28, TAR);
  for (let x = left + 3; x < right; x += 4) {
    p.rect(x, baseY - 27, 0.6, 28, TAR_LIGHT, 0.7);
  }
  grain(p, { left, right, top: baseY - 27, bottom: baseY }, 3, 70);
  p.rect(left, baseY - 27, width * 0.16, 28, WHITE, 0.12);
  p.rect(left + width * 0.72, baseY - 27, width * 0.28, 28, COOL, 0.3);
  const eave = baseY - 27;
  const ridge = baseY - 45;
  shape(p, ROOF, 1, [left - 5, eave, right + 5, eave, right - 11, ridge, left + 11, ridge]);
  for (let y = ridge + 1.5; y < eave; y += 2.6) {
    const inset = (y - ridge) * 0.9;
    line(p, [left + 11 - inset, y, right - 11 + inset, y], 0.6, WHITE, 0.18);
  }
  const shade = left + width * 0.62;
  shape(p, COOL, 0.3, [chimneyX, eave, right + 5, eave, right - 11, ridge, shade, ridge]);
  p.rect(left - 5, eave - 0.6, width + 10, 1.2, SLATE);
  p.rect(left, eave + 0.6, width, 2.4, COOL, 0.3);
  line(p, [left + 11, ridge, right - 11, ridge], 1, WHITE, 0.3);
  paintSmokehouseFront(p, left, baseY, width);
}

function paintSmokehouseFront(p: Painting, left: number, baseY: number, width: number): void {
  p.rect(left + 7, baseY - 20, 12, 21, WOOD_DARK);
  p.rect(left + 8, baseY - 19, 10, 20, rgb('#7a4f33'));
  p.rect(left + 12.8, baseY - 19, 0.5, 20, WOOD_DARK, 0.6);
  p.dab(left + 16, baseY - 9, 0.7, LAMP);
  pane(p, left + 26, baseY - 20, 9, 7);
  p.rect(left + 24.5, baseY - 12.4, 12, 1.6, WOOD);
  // Die Fischstange unter der Traufe: goldbraune Makrelen und Bücklinge.
  const poleY = baseY - 22;
  line(p, [left + 38, poleY, left + width + 3, poleY], 0.7, WOOD_DARK);
  for (let fish = 0; fish < 6; fish += 1) {
    const x = left + 40 + fish * 2.5;
    line(p, [x, poleY, x, poleY + 1.2], 0.3, SLATE);
    p.ellipse(x, poleY + 4, 0.9, 3, rgb(fish % 2 === 0 ? '#d9a441' : '#b8793a'), 1, 0.35);
    p.dab(x - 0.3, poleY + 3, 0.4, WHITE, 0.5, 0.7);
  }
  const random = createRandom(Math.round(left * 3));
  p.rect(left - 1, baseY - 4, width + 2, 5, STONE_DARK);
  for (let x = left - 1; x < left + width; x += 3 + random() * 2) {
    p.ellipse(x + 1.6, baseY - 1.5, 1.6, 1.2, mix(STONE, STONE_LIGHT, random()), 1, 0.3);
  }
  p.ellipse(left + width / 2, baseY + 1.2, width / 2 + 4, 1.8, GRASS_DEEP, 0.5, 0.8);
  ivy(p, left + 1, baseY, 20, 12);
}

/**
Der Bootsschuppen mit dem Giebel zum Kai: rot gestrichen, weiße Kanten, das Tor offen, drinnen ein Bug.
*/
export function paintBoatShed(p: Painting, left: number, baseY: number, width: number): void {
  const mid = left + width / 2;
  const right = left + width;
  const red = rgb('#b4503d');
  const origin = { x: left, y: baseY };
  paintShadow(p, left + width * 0.9, baseY + 3, width * 0.6, 7);
  shape(p, ROOF, 1, [width, -26, width + 9, -32, width / 2 + 9, -54, width / 2, -48], origin);
  const side = mix(red, COOL, 0.35);
  shape(p, side, 1, [width, -26, width + 9, -32, width + 9, -6, width, 0], origin);
  shape(p, red, 1, [0, 0, width, 0, width, -26, width / 2, -46, 0, -26], origin);
  for (let x = left + 3; x < right; x += 3.6) {
    const gable = baseY - 26 - (1 - Math.abs(x - mid) / (width / 2)) * 20;
    line(p, [x, baseY, x, gable], 0.4, RUST_DARK, 0.5);
  }
  shape(p, WHITE, 0.1, [0, 0, width / 2 - 6, 0, width / 2 - 6, -40, 0, -26], origin);
  line(p, [left - 3, baseY - 24, mid, baseY - 48], 2, CREAM);
  line(p, [right + 3, baseY - 24, mid, baseY - 48], 2, CREAM);
  grain(p, { left, right, top: baseY - 26, bottom: baseY }, 4, 60);
  p.rect(left - 0.6, baseY - 26, 1.6, 26, CREAM);
  p.rect(right - 1, baseY - 26, 1.6, 26, CREAM);
  p.rect(left + 12, baseY - 24, width - 24, 24, rgb('#2a2630'));
  const bow = { x: mid, y: baseY };
  shape(p, CREAM, 1, [-9, 0, 9, 0, 4, -12, 0, -15, -4, -12], bow);
  shape(p, rgb('#2c7f9c'), 1, [-8, -3, 8, -3, 7, -5, -7, -5], bow);
  p.rect(mid, baseY - 15, 9, 15, COOL, 0.3);
  p.rect(left + 6, baseY - 24, 6, 24, mix(red, WHITE, 0.15));
  p.rect(right - 12, baseY - 24, 6, 24, mix(red, COOL, 0.2));
  p.dab(mid, baseY - 34, 3.2, SLATE, 1, 0.2);
  p.dab(mid, baseY - 34, 2.4, LAMP, 1, 0.2);
  p.dab(mid - 0.8, baseY - 34.8, 1, WHITE, 0.5, 0.6);
  for (let step = 0; step < 24; step += 1) {
    const angle = (step / 24) * Math.PI * 2;
    const ring = step % 6 < 3 ? RUST : WHITE;
    p.dab(right - 4 + Math.cos(angle) * 2.6, baseY - 18 + Math.sin(angle) * 2.6, 1.1, ring, 1, 0.3);
  }
  p.ellipse(mid, baseY + 1, width / 2 + 4, 1.8, GRASS_DEEP, 0.5, 0.8);
}

/**
Ein hölzerner Ladebaum an der Kaiecke: Mast mit Leiter, schräger Ausleger, am Haken ein Netzbündel.
*/
export function paintCrane(p: Painting, x: number, baseY: number, height: number): void {
  const head = baseY - height;
  const tip = { x: x + 34, y: head + 10 };
  paintShadow(p, x + 10, baseY + 1, 16, 3);
  line(p, [x, baseY - 8, tip.x, tip.y], 2.2, WOOD_DARK);
  line(p, [x, baseY - 8.6, tip.x, tip.y - 0.6], 0.8, WOOD_LIGHT, 0.8);
  line(p, [x, head + 2, tip.x, tip.y], 0.4, SLATE);
  line(p, [x, head + 4, x - 16, baseY - 1], 0.4, SLATE, 0.8);
  line(p, [tip.x, tip.y, tip.x, tip.y + 24], 0.4, SLATE);
  line(p, [tip.x - 1.6, tip.y + 24, tip.x + 1.6, tip.y + 24], 0.6, SLATE);
  const random = createRandom(5);
  for (let index = 0; index < 14; index += 1) {
    const color = mix(NET, GRASS_DARK, random() * 0.5);
    p.dab(tip.x + (random() - 0.5) * 6, tip.y + 28 + random() * 6, 1.6, color, 1, 0.4);
  }
  p.dab(tip.x - 2, tip.y + 27, 1, FLOAT, 1, 0.3);
  p.dab(tip.x + 2.5, tip.y + 31, 0.9, FLOAT, 1, 0.3);
  line(p, [x, baseY, x, head], 3, WOOD_DARK);
  line(p, [x - 0.8, baseY, x - 0.8, head], 1, WOOD_LIGHT, 0.8);
  p.rect(x - 2.6, head - 1.6, 5.2, 2, SLATE);
  p.rect(x - 9, baseY - 6, 18, 6, WOOD);
  p.rect(x - 9, baseY - 6, 18, 1, WOOD_LIGHT);
  line(p, [x - 9, baseY - 1, x + 9, baseY - 5], 0.8, WOOD_DARK);
  p.ellipse(x + 6, baseY - 10, 2, 2.4, WOOD_DARK, 1, 0.3);
  p.ellipse(x + 6, baseY - 10, 1.2, 1.8, ROPE, 1, 0.3);
  for (let rung = 4; rung < height - 4; rung += 5) {
    line(p, [x - 3.4, baseY - rung, x + 3.4, baseY - rung], 0.8, WOOD_LIGHT);
  }
  line(p, [x - 3.4, baseY, x - 3.4, head + 4], 0.9, WOOD_DARK);
  line(p, [x + 3.4, baseY, x + 3.4, head + 4], 0.9, WOOD_DARK);
}

/**
Ein Gestell, auf dem Netze trocknen: Pfosten, eine Stange, darüber das Netz mit Korken.
*/
export function paintNetRack(p: Painting, left: number, baseY: number, width: number): void {
  const top = baseY - 20;
  const right = left + width;
  paintShadow(p, left + width / 2 + 5, baseY + 1, width / 2 + 4, 2.5);
  for (let x = left; x <= right; x += width / 3) {
    line(p, [x, baseY, x, top - 1], 1.6, WOOD_DARK);
    line(p, [x - 0.4, baseY, x - 0.4, top], 0.5, WOOD_LIGHT, 0.8);
  }
  line(p, [left - 2, top, right + 2, top], 1.2, WOOD);
  const hang = (x: number): number => top + 13 + 2.5 * Math.sin((x - left) / 6);
  for (let x = left - 1; x < right + 1; x += 0.5) {
    p.rect(x, top + 0.5, 0.5, hang(x) - top, NET, 0.32);
  }
  for (let x = left - 1; x < right; x += 1.8) {
    line(p, [x, top + 0.5, x + 6, hang(x + 6)], 0.25, NET, 0.7);
    line(p, [x + 6, top + 0.5, x, hang(x)], 0.25, NET, 0.7);
  }
  for (let x = left; x < right; x += 3.4) {
    p.dab(x, top + 1, 0.9, (x - left) % 6.8 < 3.4 ? FLOAT : CREAM, 1, 0.3);
    p.dab(x, hang(x), 0.6, SLATE, 0.8, 0.4);
  }
  line(p, [left - 2, top - 0.5, right + 2, top - 0.5], 0.4, WOOD_LIGHT, 0.8);
}

function lobsterPot(p: Painting, x: number, y: number): void {
  p.ellipse(x, y - 2.4, 4.2, 3, WOOD_DARK, 1, 0.2);
  p.rect(x - 4.2, y - 2.4, 8.4, 2.4, WOOD_DARK);
  p.ellipse(x, y - 2.4, 3.6, 2.5, mix(NET, WOOD, 0.5), 1, 0.3);
  for (const dx of [-2.4, 0, 2.4]) {
    line(p, [x + dx, y, x + dx * 0.8, y - 4.6], 0.5, WOOD_LIGHT);
  }
  line(p, [x - 4, y - 0.3, x + 4, y - 0.3], 0.6, WOOD_LIGHT);
  p.dab(x - 1.6, y - 4.2, 0.8, WHITE, 0.3, 0.7);
}

/**
Hummerkörbe, zu einer kleinen Pyramide gestapelt, daneben eine Boje.
*/
export function paintLobsterPots(p: Painting, x: number, baseY: number): void {
  paintShadow(p, x + 3, baseY + 0.8, 14, 2);
  const stack = [-9, 0, 0, 0, 9, 0, -4.5, 1, 4.5, 1, 0, 2];
  for (let index = 0; index + 1 < stack.length; index += 2) {
    lobsterPot(p, x + (stack[index] ?? 0), baseY - (stack[index + 1] ?? 0) * 5.2);
  }
  p.ellipse(x + 15, baseY - 3, 2.4, 3, FLOAT, 1, 0.3);
  p.rect(x + 12.6, baseY - 3.4, 4.8, 1.2, WHITE);
  line(p, [x + 15, baseY - 6, x + 15, baseY - 9], 0.5, SLATE);
}

/**
Ein Ruderboot kieloben auf zwei Böcken, frisch gestrichen; daneben Farbtopf und Pinsel.
*/
export function paintUpturnedBoat(p: Painting, x: number, baseY: number): void {
  const length = 38;
  const gunwale = (t: number): number => baseY - 7.5 - 4 * t ** 3;
  const keel = (t: number): number => baseY - 16 - 1.5 * t + 66 * Math.max(0, t - 0.8) ** 1.5;
  paintShadow(p, x + length / 2 + 4, baseY + 1, length / 2 + 6, 2.6);
  for (const dx of [7, length - 7]) {
    line(p, [x + dx - 3, baseY, x + dx, baseY - 8], 0.9, WOOD_DARK);
    line(p, [x + dx + 3, baseY, x + dx, baseY - 8], 0.9, WOOD_DARK);
  }
  const outline: [number, number][] = [];
  for (let step = 0; step <= 20; step += 1) {
    outline.push([x + (step / 20) * length, keel(step / 20)]);
  }
  for (let step = 20; step >= 0; step -= 1) {
    outline.push([x + 1 + (step / 20) * (length - 1), gunwale(step / 20)]);
  }
  p.poly(outline, TEAL);
  for (let step = 0; step < 20; step += 1) {
    const [t, next] = [step / 20, (step + 1) / 20];
    for (const lift of [0.26, 0.52, 0.75]) {
      const from = gunwale(t) - (gunwale(t) - keel(t)) * lift;
      const to = gunwale(next) - (gunwale(next) - keel(next)) * lift;
      line(p, [x + t * length, from, x + next * length, to], 0.35, SHADOW, 0.3);
    }
    line(p, [x + t * length, keel(t) + 0.4, x + next * length, keel(next) + 0.4], 0.9, WHITE, 0.3);
    line(p, [x + 1 + t * length, gunwale(t), x + 1 + next * length, gunwale(next)], 1.3, CREAM);
  }
  p.rect(x, keel(0), 1.4, gunwale(0) - keel(0), mix(TEAL, COOL, 0.4));
  p.rect(x + length + 3, baseY - 3.4, 3, 3.4, CREAM);
  p.ellipse(x + length + 4.5, baseY - 3.4, 1.5, 0.5, TEAL, 1, 0.3);
  line(p, [x + length + 5, baseY - 3.4, x + length + 7, baseY - 7], 0.5, WOOD);
}

/**
Ein Fass mit Reifen, oben offen im Licht.
*/
export function paintBarrel(p: Painting, x: number, baseY: number): void {
  p.ellipse(x + 2.5, baseY + 0.4, 5, 1.2, SHADOW, 0.35, 0.9);
  p.ellipse(x, baseY - 4.5, 3.6, 4.6, WOOD, 1, 0.2);
  p.rect(x - 3.6, baseY - 8, 7.2, 7, WOOD);
  p.rect(x + 1.2, baseY - 8.5, 2.4, 7.6, COOL, 0.25);
  p.rect(x - 3.2, baseY - 8.5, 1.4, 7.6, WHITE, 0.2);
  p.rect(x - 3.7, baseY - 7, 7.4, 0.8, SLATE);
  p.rect(x - 3.7, baseY - 2, 7.4, 0.8, SLATE);
  p.ellipse(x, baseY - 9, 3.6, 1.2, WOOD_LIGHT, 1, 0.3);
  p.ellipse(x, baseY - 9, 2.6, 0.7, WOOD_DARK, 1, 0.3);
}

/**
Ein eiserner Poller an der Kante, wahlweise mit aufgeschossener Leine.
*/
export function paintBollard(p: Painting, x: number, y: number, hasRope: boolean): void {
  p.ellipse(x + 1.5, y + 0.5, 2.8, 0.8, SHADOW, 0.4, 0.9);
  p.rect(x - 1.3, y - 3.4, 2.6, 3.4, SLATE);
  p.ellipse(x, y - 3.6, 2.1, 1, SLATE, 1, 0.2);
  p.ellipse(x - 0.5, y - 3.9, 1, 0.4, WHITE, 0.4, 0.7);
  p.rect(x - 1.1, y - 3.2, 0.7, 3, WHITE, 0.2);
  for (let ring = 0; hasRope && ring < 3; ring += 1) {
    const ringY = y - 0.4 - ring * 0.5;
    p.ellipse(x + 4.4, ringY, 3 - ring * 0.6, 1.1 - ring * 0.15, ROPE, 1, 0.5);
    p.ellipse(x + 4.4, ringY, 1.8 - ring * 0.5, 0.5, WOOD_DARK, 0.7, 0.5);
  }
}

/**
Eine Festmacherleine zum Boot, leicht durchhängend.
*/
export function paintLine(p: Painting, from: Point, to: Point): void {
  let previous: Point = from;
  for (let t = 1 / 16; t <= 1; t += 1 / 16) {
    const sag = Math.sin(t * Math.PI) * 2;
    const next = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + sag };
    line(p, [previous.x, previous.y, next.x, next.y], 0.45, ROPE);
    previous = next;
  }
}

/**
Buschwerk auf der Landzunge hinter den Häusern.
*/
export function paintThicket(p: Painting, left: number, right: number, baseY: Ground): void {
  const random = createRandom(29);
  const blobs = [];
  for (let x = left; x < right; x += 8) {
    const radius = 7 + random() * 7;
    blobs.push({ x, y: baseY(x) - radius + 4, radius });
  }
  paintFoliage(p, { blobs, tones: THICKET, random, grain: 1.2 });
}
