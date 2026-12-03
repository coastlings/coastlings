import { createRandom } from '../../../protocol/names.ts';
import type { Painting } from '../../gfx/painting.ts';
import type { Rgb } from '../../gfx/surface.ts';
import { mix, rgb } from '../../gfx/surface.ts';
import type { Point } from '../../model/geometry.ts';
import { LEAF_TONES, paintFoliage } from '../brush.ts';
import type { Pond } from '../buildings.ts';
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
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../ground.ts';

/**
Der Marktplatz: Bürgerhäuser, Uhrturm, Brunnen, Stände und Pflaster — aus denselben weichen Tupfern wie die Wiese.
*/

export const COOL = rgb('#3b3f6b');
export const STONE = rgb('#cfc4ae');
export const STONE_LIGHT = rgb('#e4dac6');
export const STONE_TONES = ['#c4bcae', '#a9a39c', '#b8ad9c', '#968f8b', '#d4c8b2'].map((hex) =>
  rgb(hex),
);
const SLATE_ROOF = rgb('#5d6a86');
const SLATE_ROOF_DARK = rgb('#3c4762');
const SLATE_ROOF_LIGHT = rgb('#97a4bd');
const WATER = rgb('#63b6bf');
const WATER_DEEP = rgb('#2c7f9c');
export const GOLD = rgb('#e0a83e');
const OPENING = rgb('#3a3550');
export const BLOOMS = ['#f27a8e', '#ffd95e', '#f6b6d0', '#ffffff', '#ee4f37', '#b08be0'].map(
  (hex) => rgb(hex),
);

/**
Ein Vieleck aus einer flachen Liste von Koordinaten.
*/
export function shape(p: Painting, flat: readonly number[], color: Rgb, alpha = 1): void {
  const points: [number, number][] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) {
    points.push([flat[index] ?? 0, flat[index + 1] ?? 0]);
  }
  p.poly(points, color, alpha);
}

export function pick<T>(items: readonly T[], random: () => number, fallback: T): T {
  return items[Math.floor(random() * items.length)] ?? fallback;
}

/**
Belebt eine Fläche mit kurzen Pinselstrichen in Hell und Dunkel.
*/
function texture(p: Painting, area: readonly number[], seed: number, amount: number): void {
  const [left = 0, top = 0, width = 0, height = 0] = area;
  const random = createRandom(seed);
  for (let index = 0; index < amount; index += 1) {
    const x = left + random() * width;
    const y = top + random() * height;
    const isLighter = random() < 0.5;
    const style = { alpha: isLighter ? 0.2 : 0.12, softness: 0.6 };
    p.stroke(x, y, x + 1 + random() * 2.5, y, 0.5, isLighter ? WHITE : COOL, style);
  }
}

export function ivy(p: Painting, x: number, baseY: number, height: number, seed: number): void {
  const random = createRandom(seed);
  const blobs = [];
  for (let rise = 0; rise < height; rise += 3.4) {
    const t = rise / height;
    blobs.push({ x: x + (random() - 0.5) * (8 - t * 4), y: baseY - rise, radius: 4.4 - t * 3 });
  }
  paintFoliage(p, { blobs, tones: LEAF_TONES, random, density: 1.3, grain: 0.7 });
}

/**
Ein Sprossenfenster mit warmem Licht dahinter.
*/
function pane(p: Painting, x: number, y: number, width: number, height: number): void {
  p.rect(x - 0.9, y - 0.9, width + 1.8, height + 1.8, CREAM);
  p.rect(x - 0.5, y - 0.5, width + 1, height + 1, SLATE);
  p.rect(x, y, width, height, LAMP);
  p.rect(x, y, width, height * 0.4, WHITE, 0.28);
  p.rect(x + width / 2 - 0.3, y, 0.6, height, SLATE);
  p.rect(x, y + height * 0.45, width, 0.6, SLATE);
  p.rect(x + width * 0.55, y + 0.4, width * 0.4, height * 0.3, COOL, 0.15);
}

function doorway(p: Painting, x: number, baseY: number, width: number, color: Rgb): void {
  const top = baseY - 19;
  const frame = rgb('#b9ad98');
  p.ellipse(x + width / 2, baseY + 1.2, width / 2 + 3, 1.6, rgb('#b9b3a8'), 1, 0.3);
  p.rect(x - 1.4, top, width + 2.8, 19, frame);
  p.ellipse(x + width / 2, top, width / 2 + 1.4, 3.4, frame, 1, 0.2);
  p.rect(x, top, width, 19, color);
  p.ellipse(x + width / 2, top, width / 2, 2.4, color, 1, 0.2);
  p.rect(x + width / 2 - 0.25, top - 1, 0.5, 20, WOOD_DARK, 0.5);
  p.rect(x + width * 0.6, top, width * 0.4, 19, COOL, 0.2);
  p.dab(x + width - 2.2, top + 9.5, 0.8, LAMP);
}

/**
Ein Blumenkasten unter dem Fenster, mit Geranien und Hängepflanzen.
*/
function flowerBox(p: Painting, x: number, y: number, width: number, seed: number): void {
  const random = createRandom(seed);
  p.rect(x - 1, y, width + 2, 2.4, WOOD);
  p.rect(x - 1, y, width + 2, 0.6, WOOD_LIGHT);
  for (let leaf = 0; leaf < width; leaf += 1.4) {
    const color = random() < 0.5 ? GRASS_DARK : GRASS_LIGHT;
    p.dab(x + leaf, y - 0.4 - random() * 0.8, 1, color, 0.95, 0.4);
  }
  const bloom = pick(BLOOMS.slice(0, 3), random, RUST);
  for (let flower = 0.8; flower < width; flower += 2.2) {
    p.dab(x + flower, y - 1.2 - random(), 1.05, bloom, 1, 0.35);
    p.dab(x + flower - 0.3, y - 1.6 - random() * 0.6, 0.4, WHITE, 0.6, 0.6);
  }
  p.stroke(x + 1, y + 2, x + 0.6, y + 4.6, 0.8, GRASS_DARK, { alpha: 0.9 });
  p.stroke(x + width - 1, y + 2, x + width - 0.6, y + 5.4, 0.8, GRASS_DARK, { alpha: 0.9 });
}

/**
Ein Sockel aus Feldsteinen in warmen Grautönen.
*/
function plinth(p: Painting, area: readonly number[], seed: number): void {
  const [left = 0, top = 0, width = 0, height = 0] = area;
  const random = createRandom(seed);
  p.rect(left, top, width, height, rgb('#6f6a72'));
  for (let row = 0; row < height; row += 3) {
    for (let x = left + (row % 6 === 0 ? 0 : -2); x < left + width;) {
      const block = 3.4 + random() * 3;
      const tone = pick(STONE_TONES, random, STONE);
      p.ellipse(x + block / 2, top + row + 1.5, block / 2 - 0.3, 1.3, tone, 1, 0.25);
      p.ellipse(x + block / 2 - 0.5, top + row + 1, block / 4, 0.4, WHITE, 0.3, 0.8);
      x += block;
    }
  }
}

export interface TownHouse {
  readonly left: number;
  readonly baseY: number;
  readonly width: number;
  /**
  Höhe der Mauer bis zur Traufe und Höhe des Dachs darüber.
  */
  readonly wall: number;
  readonly roof: number;
  readonly plaster: string;
  readonly shutter: string;
  readonly door: string;
  readonly isSlate: boolean;
  /**
  Giebel zur Straße statt Traufe.
  */
  readonly hasGable: boolean;
  readonly hasTimber: boolean;
  readonly doorAt: number;
  readonly windows: readonly number[];
  readonly chimneyAt: number;
  readonly seed: number;
}

/**
Oben am Schornstein, wo der Rauch aufsteigt.
*/
export function chimneyTop(house: TownHouse): Point {
  const x = house.left + house.chimneyAt + 3.5;
  const top = house.baseY - house.wall;
  if (!house.hasGable) {
    return { x, y: top - house.roof - 9 };
  }
  const slope = 1 - Math.abs(x - house.left - house.width / 2) / (house.width / 2 + 5);
  return { x, y: top - house.roof * slope - 10 };
}

function roofColors(house: TownHouse): readonly [Rgb, Rgb, Rgb] {
  return house.isSlate
    ? [SLATE_ROOF, SLATE_ROOF_DARK, SLATE_ROOF_LIGHT]
    : [RUST, RUST_DARK, RUST_LIGHT];
}

/**
Dachpfannen oder Schieferplatten: versetzte kurze Striche in Reihen.
*/
function roofRows(p: Painting, house: TownHouse, outline: (y: number) => readonly number[]): void {
  const top = house.baseY - house.wall;
  const light = roofColors(house)[2];
  const step = house.isSlate ? 2.4 : 3;
  const style = { alpha: house.isSlate ? 0.4 : 0.55, softness: 0.6 };
  for (let y = top - house.roof + 1.5; y < top - 1; y += step) {
    const [from = 0, to = 0] = outline(y);
    const shift = Math.round(y / step) % 2 === 0 ? 0 : 2.4;
    for (let x = from + shift; x < to - 2; x += house.isSlate ? 3.6 : 5) {
      p.stroke(x, y, x + 2.7, y, house.isSlate ? 0.6 : 0.8, light, style);
    }
    p.stroke(from, y + 1.1, to, y + 1.1, 0.4, COOL, { alpha: 0.12, softness: 0.8 });
  }
}

/**
Ein Walmdach, dessen Traufe zum Platz zeigt, mit einer Gaube.
*/
function eavesRoof(p: Painting, house: TownHouse): void {
  const { left, width, roof } = house;
  const right = left + width;
  const top = house.baseY - house.wall;
  const [color, shade] = roofColors(house);
  const inset = roof * 0.5;
  shape(
    p,
    [left - 5, top, right + 5, top, right - inset, top - roof, left + inset, top - roof],
    color,
  );
  shape(
    p,
    [
      left + width * 0.66,
      top,
      right + 5,
      top,
      right - inset,
      top - roof,
      left + width * 0.6,
      top - roof,
    ],
    shade,
    0.55,
  );
  roofRows(p, house, (y) => {
    const t = (top - y) / roof;
    return [left - 5 + t * (inset + 5), right + 5 - t * (inset + 5)];
  });
  p.rect(left - 5, top - 0.8, width + 10, 1.6, shade);
  const ridge = { alpha: 0.35, softness: 0.6 };
  p.stroke(left + inset, top - roof, right - inset, top - roof, 1.1, WHITE, ridge);
  const x = left + width * 0.32;
  const y = top - roof * 0.32;
  p.rect(x - 6, y - 8, 12, 9, mix(rgb(house.plaster), WHITE, 0.1));
  p.rect(x + 2, y - 8, 4, 9, COOL, 0.2);
  pane(p, x - 3, y - 6, 6, 5.4);
  shape(p, [x - 8, y - 7.6, x + 8, y - 7.6, x, y - 15], color);
  shape(p, [x, y - 7.6, x + 8, y - 7.6, x, y - 15], shade, 0.6);
}

/**
Ein Spitzgiebel zum Platz: die Giebelwand ist Mauer, das Dach zeigt sich nur als Ortgang.
*/
function gableRoof(p: Painting, house: TownHouse): void {
  const { left, width, roof } = house;
  const top = house.baseY - house.wall;
  const middle = left + width / 2;
  const [color, shade, light] = roofColors(house);
  shape(p, [left, top + 1, left + width, top + 1, middle, top - roof + 2], rgb(house.plaster));
  shape(p, [middle, top + 1, left + width, top + 1, middle, top - roof + 2], COOL, 0.18);
  texture(p, [left + 8, top - roof * 0.6, width - 16, roof * 0.6], house.seed + 3, width);
  for (const [fromX, tone] of [
    [left - 5, color],
    [left + width + 5, shade],
  ] as const) {
    for (let step = 0; step <= 1; step += 0.02) {
      const x = fromX + (middle - fromX) * step;
      const y = top + 2 - (roof + 1) * step;
      p.dab(x, y, 2.4, tone, 1, 0.2);
      p.dab(x - 0.4, y - 1.4, 0.9, tone === color ? light : SLATE_ROOF_DARK, 0.4, 0.6);
    }
  }
  p.dab(middle, top - roof + 0.5, 2, shade, 1, 0.3);
  pane(p, middle - 4, top - roof * 0.52, 8, 7);
  flowerBox(p, middle - 4.5, top - roof * 0.52 + 7.6, 9, house.seed + 5);
}

/**
Dunkles Fachwerk: Rähm, Stockwerksbalken, Pfosten und Streben.
*/
function timberFrame(p: Painting, house: TownHouse): void {
  const { left, width, wall, baseY } = house;
  const top = baseY - wall;
  const floor = top + wall * 0.5;
  for (const y of [top, floor, baseY - 6]) {
    p.rect(left, y - 0.6, width, 1.4, WOOD_DARK);
  }
  const between = house.windows.flatMap((x) => [x - 4.6, x + 14.2]);
  for (const x of [0, ...between, width - 1.2]) {
    p.rect(left + x, top, 1.2, floor - top, WOOD_DARK);
  }
  for (const x of [0, width - 1.2]) {
    p.rect(left + x, floor, 1.2, baseY - 6 - floor, WOOD_DARK);
  }
  const first = house.windows[0] ?? 0;
  p.stroke(left + 1, floor - 0.5, left + first - 5, top + 1, 1, WOOD_DARK);
  p.stroke(left + width - 1, floor - 0.5, left + width - 7, top + 1, 1, WOOD_DARK);
  p.stroke(left + 1, baseY - 6.5, left + 7, floor + 0.6, 1, WOOD_DARK);
  p.stroke(left + width - 1, baseY - 6.5, left + width - 7, floor + 0.6, 1, WOOD_DARK);
}

function windows(p: Painting, house: TownHouse): void {
  const top = house.baseY - house.wall;
  const shutter = rgb(house.shutter);
  for (const [row, offset] of [
    [0, house.wall * 0.14],
    [1, house.wall * 0.56],
  ] as const) {
    for (const x of house.windows) {
      if (row === 1 && Math.abs(x - house.doorAt) < 14) {
        continue;
      }
      const height = row === 0 ? 11 : 10;
      const at = house.left + x;
      pane(p, at, top + offset, 9.6, height);
      p.rect(at - 3.4, top + offset - 0.4, 2.6, height + 0.8, shutter);
      p.rect(at + 10.4, top + offset - 0.4, 2.6, height + 0.8, shutter);
      p.rect(at + 10.4, top + offset - 0.4, 2.6, height + 0.8, COOL, 0.2);
      if (row === 0) {
        flowerBox(p, at - 0.4, top + offset + height + 1, 10.4, house.seed + x);
      }
    }
  }
}

/**
Ein Bürgerhaus am Platz: verputzt oder Fachwerk, mit Läden, Blumenkästen, Tür und Schornstein.
*/
export function paintTownHouse(p: Painting, house: TownHouse): void {
  const { left, baseY, width, wall } = house;
  const top = baseY - wall;
  const chimney = chimneyTop(house);
  paintShadow(p, left + width * 0.92, baseY + 3, width * 0.45, 6);
  p.rect(chimney.x - 3.5, chimney.y, 7, house.roof + 4, rgb('#b9a79f'));
  p.rect(chimney.x + 0.6, chimney.y, 2.9, house.roof + 4, COOL, 0.25);
  p.rect(chimney.x - 4.8, chimney.y - 1.6, 9.6, 2.6, SLATE);
  p.rect(left, top, width, wall + 1, rgb(house.plaster));
  p.rect(left, top, width * 0.12, wall + 1, WHITE, 0.16);
  p.rect(left + width * 0.8, top, width * 0.2, wall + 1, COOL, 0.22);
  texture(p, [left, top, width, wall], house.seed, width * 1.2);
  if (house.hasTimber) {
    timberFrame(p, house);
  }
  if (house.hasGable) {
    gableRoof(p, house);
  } else {
    eavesRoof(p, house);
  }
  p.rect(left, top, width, 2.4, COOL, 0.25);
  windows(p, house);
  doorway(p, left + house.doorAt, baseY - 1, 12, rgb(house.door));
  plinth(p, [left - 1, baseY - 5, width + 2, 6], house.seed + 9);
  p.ellipse(left + width / 2, baseY + 1.2, width / 2 + 4, 1.6, COOL, 0.25, 0.8);
  if (house.seed % 3 === 0) {
    ivy(p, left + width - 3, baseY, wall * 0.6, house.seed);
  }
}

function clockFace(p: Painting, x: number, y: number, radius: number): void {
  p.dab(x + 1, y + 1, radius + 1.6, COOL, 0.3, 0.6);
  p.dab(x, y, radius + 1.4, GOLD, 1, 0.2);
  p.dab(x, y, radius, rgb('#f6efdc'), 1, 0.15);
  for (let hour = 0; hour < 12; hour += 1) {
    const angle = (hour / 12) * Math.PI * 2;
    p.dab(x + Math.sin(angle) * radius * 0.8, y - Math.cos(angle) * radius * 0.8, 0.5, SLATE);
  }
  p.stroke(x, y, x - radius * 0.45, y - radius * 0.3, 0.9, SLATE);
  p.stroke(x, y, x + radius * 0.25, y - radius * 0.7, 0.7, SLATE);
  p.dab(x - radius * 0.3, y - radius * 0.35, radius * 0.35, WHITE, 0.3, 1);
}

function spire(p: Painting, x: number, top: number, width: number, height: number): void {
  const left = x - width / 2;
  shape(p, [left - 3, top, left + width + 3, top, x, top - height], SLATE_ROOF);
  shape(p, [x, top, left + width + 3, top, x, top - height], SLATE_ROOF_DARK, 0.7);
  for (let y = top - height + 4; y < top; y += 2.6) {
    const half = ((y - top + height) / height) * (width / 2 + 3);
    const style = { alpha: 0.35, softness: 0.7 };
    p.stroke(x - half + 1, y, x + half - 1, y, 0.4, SLATE_ROOF_LIGHT, style);
  }
  p.stroke(left - 3, top - 0.4, x, top - height, 0.8, SLATE_ROOF_LIGHT, { alpha: 0.6 });
  p.stroke(x, top - height, x, top - height - 8, 0.7, SLATE);
  p.dab(x, top - height - 2, 1.4, GOLD);
  shape(p, [x - 3, top - height - 8, x + 3, top - height - 9.6, x + 2, top - height - 7], GOLD);
}

/**
Der Uhrturm des Rathauses: Bruchstein, Uhr mit goldenem Ring, Schallfenster und ein spitzer Schieferhelm.
*/
export function paintClockTower(p: Painting, x: number, baseY: number, size: Point): void {
  const { x: width, y: height } = size;
  const left = x - width / 2;
  const top = baseY - height;
  const random = createRandom(41);
  paintShadow(p, x + width * 0.7, baseY + 3, width * 0.7, 6);
  p.rect(left, top, width, height, STONE);
  for (let y = top + 2; y < baseY; y += 3.2) {
    const shift = Math.round((y - top) / 3.2) % 2 === 0 ? 0 : 2.6;
    for (let stone = left + shift; stone < left + width - 1; stone += 5.2) {
      p.ellipse(stone + 2.4, y, 2.3, 1.25, pick(STONE_TONES, random, STONE), 0.9, 0.3);
    }
  }
  for (let y = top + 2; y < baseY; y += 6.4) {
    const jog = Math.round(y / 6.4) % 2;
    p.ellipse(left + 2.4 + jog, y, 3, 2.4, STONE_LIGHT, 1, 0.25);
    p.ellipse(left + width - 2.4 - jog, y, 3, 2.4, STONE_LIGHT, 1, 0.25);
  }
  p.rect(left, top, width * 0.18, height, WHITE, 0.16);
  p.rect(left + width * 0.72, top, width * 0.28, height, COOL, 0.3);
  for (const y of [top, top + 34]) {
    p.rect(left - 2, y - 1, width + 4, 3, STONE_LIGHT);
    p.rect(left - 2, y + 1.6, width + 4, 1, COOL, 0.3);
  }
  for (const dx of [-width * 0.22, width * 0.22]) {
    p.rect(x + dx - 3, top + 8, 6, 14, OPENING);
    p.ellipse(x + dx, top + 8, 3, 2.6, OPENING, 1, 0.2);
    for (let slat = top + 10; slat < top + 22; slat += 2.4) {
      p.rect(x + dx - 3, slat, 6, 0.8, WOOD, 0.8);
    }
  }
  clockFace(p, x, top + 50, width * 0.34);
  for (const y of [top + 74, top + 100]) {
    p.rect(x - 1.6, y, 3.2, 9, OPENING);
    p.ellipse(x, y, 1.6, 1.4, OPENING, 1, 0.2);
    p.rect(x - 1.6, y + 1, 3.2, 3, LAMP, 0.8);
  }
  spire(p, x, top, width, height * 0.32);
  doorway(p, x - 6.5, baseY - 1, 13, rgb('#6f4a32'));
  plinth(p, [left - 1, baseY - 6, width + 2, 7], 43);
  ivy(p, left + 1, baseY, 30, 44);
}

/**
Ein Wirtshausschild am geschmiedeten Arm: Bierkrug auf grünem Grund.
*/
export function paintInnSign(p: Painting, x: number, y: number): void {
  p.stroke(x, y, x + 14, y, 0.9, SLATE);
  p.stroke(x, y + 5, x + 8, y, 0.6, SLATE);
  p.dab(x + 14, y, 0.9, SLATE);
  p.stroke(x + 4, y, x + 4, y + 2.4, 0.4, SLATE);
  p.stroke(x + 12, y, x + 12, y + 2.4, 0.4, SLATE);
  p.rect(x + 2, y + 2.4, 12, 9, rgb('#2f5b45'));
  p.rect(x + 2.6, y + 3, 10.8, 7.8, rgb('#3e7a58'));
  p.rect(x + 2, y + 2.4, 12, 0.8, GOLD);
  p.rect(x + 5.4, y + 4.6, 4.4, 5, GOLD);
  p.rect(x + 5.4, y + 4.2, 4.4, 1.4, CREAM);
  p.stroke(x + 10.2, y + 5.6, x + 10.4, y + 8.4, 0.8, GOLD);
}

type Goods = 'fruit' | 'bread' | 'fish' | 'flowers';

export interface Stall {
  readonly left: number;
  readonly baseY: number;
  readonly width: number;
  readonly stripe: string;
  readonly goods: Goods;
}

export function heap(
  p: Painting,
  x: number,
  y: number,
  colors: readonly Rgb[],
  random: () => number,
): void {
  for (const [index, dx] of [-4, -2, 0, 2, 4, -3, -1, 1, 3, -1, 1].entries()) {
    const row = index < 5 ? 0 : index < 9 ? 1 : 2;
    p.dab(x + dx, y - row * 1.6, 1.25, pick(colors, random, RUST), 1, 0.3);
    p.dab(x + dx - 0.4, y - row * 1.6 - 0.4, 0.45, WHITE, 0.55, 0.7);
  }
}

const FRUIT = [
  ['#d8442f', '#e8643a'],
  ['#f29a2e', '#f7b347'],
  ['#9cc54a', '#c3d65a'],
  ['#7a4f9a', '#9a6fba'],
].map((pair) => pair.map((hex) => rgb(hex)));

function fruitCrate(p: Painting, x: number, y: number, slot: number, random: () => number): void {
  p.rect(x - 5, y - 2.6, 10, 3.6, WOOD_LIGHT);
  p.rect(x - 5, y - 0.4, 10, 0.6, WOOD_DARK, 0.6);
  heap(p, x, y - 3, FRUIT[slot % FRUIT.length] ?? [], random);
}

function loaf(p: Painting, x: number, y: number, _slot: number, random: () => number): void {
  p.ellipse(x, y - 2.6, 4.4, 2.2, rgb('#b8773d'), 1, 0.3);
  p.ellipse(x - 0.8, y - 3.4, 3, 1.1, rgb('#e9b46e'), 0.9, 0.6);
  for (const cut of [-2, 0, 2]) {
    p.stroke(x + cut - 0.6, y - 3.8, x + cut + 0.6, y - 2.2, 0.4, rgb('#7b4a26'), { alpha: 0.7 });
  }
  p.stroke(x - 2 + random(), y - 3, x + 2, y - 10, 1.4, rgb('#d39552'));
  p.stroke(x - 2.3 + random(), y - 3.4, x + 1.6, y - 9.6, 0.4, rgb('#f0c98c'));
}

function fishTray(p: Painting, x: number, y: number): void {
  p.rect(x - 5.4, y - 2, 10.8, 2.4, rgb('#dfeff2'));
  for (const row of [0, 1]) {
    const fishX = x - row;
    const fishY = y - 2.4 - row * 1.8;
    p.ellipse(fishX, fishY, 3.8, 1, rgb('#9fb7c8'), 1, 0.3);
    p.ellipse(fishX, fishY - 0.4, 3.4, 0.4, rgb('#5d7790'), 0.9, 0.5);
    shape(
      p,
      [fishX + 3.4, fishY, fishX + 5.4, fishY - 1.2, fishX + 5.4, fishY + 1.2],
      rgb('#7f97aa'),
    );
    p.dab(fishX - 2.6, fishY - 0.2, 0.35, SLATE);
  }
  p.dab(x + 3.4, y - 1.6, 0.9, rgb('#ffe066'));
}

function bucket(p: Painting, x: number, y: number, slot: number, random: () => number): void {
  p.rect(x - 2.6, y - 4.4, 5.2, 4.6, rgb('#8f97a6'));
  p.rect(x - 2.6, y - 4.4, 1.4, 4.6, WHITE, 0.3);
  for (let stem = 0; stem < 7; stem += 1) {
    const tipX = x + (stem - 3) * 1.2;
    const tipY = y - 8 - random() * 3;
    p.stroke(x, y - 4, tipX, tipY, 0.35, GRASS_DEEP);
    p.dab(tipX, tipY, 1.2, BLOOMS[(slot + stem) % BLOOMS.length] ?? WHITE, 1, 0.35);
  }
}

type GoodsPainter = (p: Painting, x: number, y: number, slot: number, random: () => number) => void;

const GOODS: Readonly<Record<Goods, GoodsPainter>> = {
  fruit: fruitCrate,
  bread: loaf,
  fish: fishTray,
  flowers: bucket,
};

function paintGoods(p: Painting, stall: Stall, y: number): void {
  const random = createRandom(Math.round(stall.left * 3 + y));
  for (let slot = 0; slot < Math.floor((stall.width - 4) / 11); slot += 1) {
    GOODS[stall.goods](p, stall.left + 7 + slot * 11, y, slot, random);
  }
}

function awning(p: Painting, stall: Stall, front: number): void {
  const { left, width } = stall;
  const right = left + width;
  const back = front - 7;
  const stripe = rgb(stall.stripe);
  const count = Math.round(width / 5);
  for (let band = 0; band < count; band += 1) {
    const from = band / count;
    const to = (band + 1) / count;
    const color = band % 2 === 0 ? stripe : CREAM;
    const backFrom = left - 1 + from * (width + 2);
    const backTo = left - 1 + to * (width + 2);
    const frontFrom = left - 4 + from * (width + 8);
    const frontTo = left - 4 + to * (width + 8);
    shape(p, [backFrom, back, backTo, back, frontTo, front, frontFrom, front], color);
    p.ellipse(
      (frontFrom + frontTo) / 2,
      front,
      (frontTo - frontFrom) / 2 + 0.2,
      1.8,
      color,
      1,
      0.2,
    );
  }
  shape(
    p,
    [left + width * 0.6, back, right + 1, back, right + 4, front, left + width * 0.7, front],
    COOL,
    0.16,
  );
  p.stroke(left - 1, back, left + width * 0.5, back, 0.7, WHITE, { alpha: 0.35, softness: 0.7 });
  p.rect(left - 4, front + 1.6, width + 8, 6, COOL, 0.18);
}

/**
Ein Marktstand: Holztisch mit Tuch, Waren darauf und eine gestreifte Markise auf vier Stangen.
*/
export function paintStall(p: Painting, stall: Stall): void {
  const { left, baseY, width } = stall;
  const right = left + width;
  paintShadow(p, left + width * 0.6, baseY + 1, width * 0.62, 5);
  p.stroke(left + 2, baseY - 7, left + 2, baseY - 34, 1.2, WOOD_DARK);
  p.stroke(right - 2, baseY - 7, right - 2, baseY - 34, 1.2, WOOD_DARK);
  p.rect(left + 2, baseY - 30, width - 4, 14, rgb(stall.stripe), 0.18);
  shape(
    p,
    [left, baseY - 13, right, baseY - 13, right - 2, baseY - 17, left + 2, baseY - 17],
    WOOD_LIGHT,
  );
  p.rect(left, baseY - 13, width, 13, WOOD);
  for (let x = left + 4; x < right; x += 4.2) {
    p.rect(x, baseY - 12, 0.5, 12, WOOD_DARK, 0.5);
  }
  p.rect(left, baseY - 13, width, 6, CREAM);
  for (let x = left + 1.6; x < right; x += 3.2) {
    p.ellipse(x, baseY - 7, 1.6, 1.1, CREAM, 1, 0.2);
  }
  p.rect(left, baseY - 13, width, 0.8, rgb(stall.stripe));
  p.rect(right - width * 0.25, baseY - 13, width * 0.25, 13, COOL, 0.22);
  paintGoods(p, stall, baseY - 15);
  for (const x of [left + 0.6, right - 0.6]) {
    p.stroke(x, baseY, x, baseY - 28, 1.3, WOOD_DARK);
    p.stroke(x - 0.4, baseY, x - 0.4, baseY - 28, 0.4, WOOD_LIGHT, { alpha: 0.8 });
  }
  awning(p, stall, baseY - 27);
}

function basinWall(p: Painting, pond: Pond, random: () => number): void {
  const { x, y, radiusX, radiusY } = pond;
  p.ellipse(x, y + 3, radiusX + 9, radiusY + 7, rgb('#b3aa9b'), 1, 0.2);
  p.ellipse(x, y + 5.4, radiusX + 5.5, radiusY + 4.6, rgb('#a1978c'), 1, 0.15);
  for (let step = 0; step < 60; step += 1) {
    const angle = (step / 60) * Math.PI;
    const jointX = x + Math.cos(angle) * (radiusX + 5);
    const jointY = y + Math.sin(angle) * (radiusY + 4) + 1.5;
    if (step % 5 === 0) {
      p.stroke(jointX, jointY, jointX, jointY + 3.6, 0.4, COOL, { alpha: 0.35 });
    } else {
      p.dab(jointX, jointY + 2, 0.8, pick(STONE_TONES, random, STONE), 0.4, 0.6);
    }
  }
  p.ellipse(x + radiusX * 0.5, y + 5.4, radiusX * 0.6, radiusY + 3, COOL, 0.16, 0.8);
  p.ellipse(x, y, radiusX + 5, radiusY + 4, rgb('#ddd3bf'), 1, 0.12);
  p.ellipse(x - 4, y - 1.2, radiusX + 1, radiusY + 2, WHITE, 0.25, 0.6);
  p.ellipse(x, y, radiusX + 1.2, radiusY + 1, rgb('#8f877f'), 1, 0.2);
}

/**
Der Brunnen: ein runder Steintrog mit Wasser, in der Mitte eine Säule mit Schale, aus der es plätschert.
*/
export function paintFountain(p: Painting, pond: Pond): void {
  const { x, y, radiusX, radiusY } = pond;
  const random = createRandom(57);
  paintShadow(p, x + 8, y + 6, radiusX + 12, radiusY + 6);
  basinWall(p, pond, random);
  p.ellipse(x, y, radiusX, radiusY, WATER, 1, 0.12);
  p.ellipse(x, y - radiusY * 0.15, radiusX * 0.84, radiusY * 0.72, WATER_DEEP, 0.8, 0.7);
  p.ellipse(
    x + radiusX * 0.25,
    y - radiusY * 0.5,
    radiusX * 0.45,
    radiusY * 0.2,
    rgb('#bfe6ee'),
    0.35,
    1,
  );
  for (let coin = 0; coin < 9; coin += 1) {
    const coinX = x + (random() - 0.5) * radiusX * 1.4;
    p.dab(coinX, y + (random() - 0.2) * radiusY * 0.8, 0.55, GOLD, 0.8, 0.4);
  }
  for (const size of [0.3, 0.5]) {
    for (let step = 0; step < 48; step += 1) {
      const angle = (step / 48) * Math.PI * 2;
      const ringX = x + Math.cos(angle) * radiusX * size;
      p.dab(ringX, y + 1 + Math.sin(angle) * radiusY * size, 0.4, WHITE, 0.5, 0.8);
    }
  }
  fountainColumn(p, x, y);
}

function fountainColumn(p: Painting, x: number, y: number): void {
  const pillar = rgb('#d6ccb8');
  p.ellipse(x, y + 1, 5.4, 1.8, rgb('#8f877f'), 1, 0.3);
  p.rect(x - 3, y - 18, 6, 19, pillar);
  p.rect(x + 0.8, y - 18, 2.2, 19, COOL, 0.25);
  p.rect(x - 3, y - 18, 1.2, 19, WHITE, 0.3);
  // Wasserbögen aus der Schale ins Becken.
  for (const side of [-1, 1]) {
    for (let step = 0; step <= 24; step += 1) {
      const t = step / 24;
      p.dab(x + side * (10 + t * 9), y - 19 + t * t * 19, 0.7 + t * 0.3, rgb('#d8f1f4'), 0.55, 0.7);
    }
  }
  p.ellipse(x, y - 19, 11.5, 3.4, rgb('#b8ae9e'), 1, 0.2);
  p.ellipse(x, y - 20.4, 11, 2.6, STONE_LIGHT, 1, 0.2);
  p.ellipse(x, y - 20.6, 9, 1.8, WATER, 1, 0.3);
  p.rect(x - 1.4, y - 29, 2.8, 9, pillar);
  p.rect(x + 0.2, y - 29, 1.2, 9, COOL, 0.25);
  p.dab(x, y - 30, 2, STONE_LIGHT, 1, 0.3);
  p.dab(x - 0.6, y - 30.6, 0.8, WHITE, 0.6, 0.6);
  for (let drop = 0; drop < 12; drop += 1) {
    const angle = (drop / 12) * Math.PI;
    p.dab(x - Math.cos(angle) * 4, y - 32 - Math.sin(angle) * 3, 0.5, WHITE, 0.6, 0.6);
  }
}
