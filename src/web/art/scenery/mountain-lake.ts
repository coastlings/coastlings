import { createRandom } from '../../../protocol/names.ts';
import type { Painting } from '../../gfx/painting.ts';
import type { Rgb } from '../../gfx/surface.ts';
import { mix, rgb } from '../../gfx/surface.ts';
import type { Tones } from '../brush.ts';
import { paintLadder } from '../buildings.ts';
import {
  GRASS_DARK,
  GRASS_DEEP,
  GRASS_LIGHT,
  LAMP,
  paintShadow,
  SHADOW,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../ground.ts';

/**
Pinsel für den Bergsee: Gebirge, Bergwald, Wasserfall, Spiegelung, die Alphütte und was am Ufer steht.
*/

const COOL = rgb('#3b3f6b');
const LOG = rgb('#9a673b');
const LOG_DARK = rgb('#5e3b25');
const LOG_LIGHT = rgb('#c99258');
const SHINGLE = rgb('#7d6c5f');
const SHINGLE_LIGHT = rgb('#b3a493');
const SHINGLE_DARK = rgb('#4b3e37');
const STONE = rgb('#8f8d92');
const STONE_LIGHT = rgb('#cfccc6');
const STONE_DARK = rgb('#5a5a66');
const WEATHERED = rgb('#8c7863');
const WEATHERED_LIGHT = rgb('#c2ab88');
const SHUTTER = rgb('#3f7a52');
const BARK = rgb('#4a3327');
const GERANIUMS = ['#e8433a', '#f2607a', '#ff8a6a', '#d42f4f'].map((hex) => rgb(hex));
const SPRUCE: Tones = [
  rgb('#12332f'),
  rgb('#1d4a3b'),
  rgb('#2f6744'),
  rgb('#5c9150'),
  rgb('#a3c46a'),
];

/**
Ein Vieleck aus einer flachen Liste von Koordinaten: x, y, x, y …
*/
function shape(painting: Painting, flat: readonly number[], color: Rgb, alpha = 1): void {
  const points: [number, number][] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) {
    points.push([flat[index] ?? 0, flat[index + 1] ?? 0]);
  }
  painting.poly(points, color, alpha);
}

/**
Weiches Rauschen zwischen 0 und 1: nimmt Fels und Schnee das Glatte.
*/
export function softNoise(x: number, y: number): number {
  const corner = (cx: number, cy: number): number => {
    const value = Math.sin(cx * 127.1 + cy * 311.7) * 43_758.5453;
    return value - Math.floor(value);
  };
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const sx = (x - x0) * (x - x0) * (3 - 2 * (x - x0));
  const sy = (y - y0) * (y - y0) * (3 - 2 * (y - y0));
  const top = corner(x0, y0) + (corner(x0 + 1, y0) - corner(x0, y0)) * sx;
  const bottom = corner(x0, y0 + 1) + (corner(x0 + 1, y0 + 1) - corner(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

export interface Peak {
  readonly x: number;
  readonly y: number;
  /**
  Wie steil die Flanken abfallen: Höhenverlust je Einheit zur Seite.
  */
  readonly slope: number;
}

export interface Range {
  readonly peaks: readonly Peak[];
  readonly base: number;
  readonly colors: {
    readonly lit: Rgb;
    readonly shade: Rgb;
    readonly snow: Rgb;
    readonly snowShade: Rgb;
    readonly haze: Rgb;
  };
  /**
  Wie weit der Schnee von den Gipfeln herabreicht.
  */
  readonly snow: number;
  /**
  Wie stark der Fuß im Dunst verschwindet, 0 bis 1.
  */
  readonly hazeAtFoot: number;
}

function baseRidge(peaks: readonly Peak[], x: number): number {
  let best = Infinity;
  for (const peak of peaks) {
    best = Math.min(best, peak.y + Math.abs(x - peak.x) * peak.slope);
  }
  return best;
}

export function ridgeOf(peaks: readonly Peak[], x: number): number {
  if (peaks.length === 0) {
    return Infinity;
  }
  const jag = 1.4 * Math.sin(x / 4.7) + 0.8 * Math.sin(x / 1.9 + 1.1) + 2.2 * softNoise(x / 11, 3);
  return baseRidge(peaks, x) + jag;
}

function blendPeakFields(
  peaks: readonly Peak[],
  x: number,
  y: number,
  snowDepth: number,
  gully: number,
): { readonly light: number; readonly snowLine: number } {
  const best = baseRidge(peaks, x);
  const driftX = x + (softNoise(x / 19, y / 22) - 0.5) * 3.5;
  const snowSpread =
    snowDepth * (0.72 + softNoise(x / 8, 4.3) * 0.48) + Math.max(0, gully - 0.52) * snowDepth * 2.1;
  let weightSum = 0;
  let lightSum = 0;
  let snowSum = 0;
  for (const peak of peaks) {
    const height = peak.y + Math.abs(driftX - peak.x) * peak.slope;
    const weight = Math.exp(-Math.max(0, height - best) / 11);
    const spine = peak.x + (y - peak.y) * 0.2 + (softNoise(y / 10, peak.x * 0.13) - 0.5) * 11;
    weightSum += weight;
    lightSum += Math.min(1, Math.max(0, (spine - x) / 6 + 0.5)) * weight;
    snowSum += (peak.y + snowSpread) * weight;
  }
  const safeWeight = Math.max(1e-6, weightSum);
  return { light: lightSum / safeWeight, snowLine: snowSum / safeWeight };
}

/**
Ein Gebirgszug als Farbe je Stelle: Licht von links, weich übergehende Grate ohne senkrechte
Nähte, Rinnen, in denen der Schnee tiefer herabzieht, und Dunst am Fuß.
*/
export function rangeShader(range: Range): (x: number, y: number) => Rgb | null {
  const { colors, peaks } = range;
  return (x, y) => {
    const ridge = ridgeOf(peaks, x);
    if (peaks.length === 0 || y > range.base + 2 || y < ridge) {
      return null;
    }
    const gully = softNoise(x / 3.4 + y / 7, y / 28);
    const { light, snowLine } = blendPeakFields(peaks, x, y, range.snow, gully);
    let color = mix(colors.shade, colors.lit, light);
    color = mix(color, colors.shade, Math.max(0, gully - 0.6) * 1.25);
    color = mix(color, WHITE, (softNoise(x / 5.5, y / 2.6) - 0.5) * 0.14);
    if (y < snowLine + 2.5) {
      const snow = mix(colors.snowShade, colors.snow, light);
      const melt = Math.min(1, Math.max(0, (y - snowLine + 2.5) / 5));
      color = mix(snow, color, melt);
    }
    const foot = Math.max(0, (y - (range.base - 48)) / 48);
    return mix(color, colors.haze, foot * foot * range.hazeAtFoot);
  };
}

/**
Bergwald: Reihen kleiner, dunkler Fichten, die einen Hang hinaufsteigen; oben lichtet er sich.
*/
export function paintConiferBelt(
  painting: Painting,
  top: (x: number) => number,
  base: number,
  tones: Tones,
): void {
  const random = createRandom(29);
  for (let y = 60; y <= base + 2; y += 1.7) {
    for (let x = -4 + random() * 3; x < painting.width + 4; x += 2.2 + random() * 2.4) {
      const forestTop = top(x);
      const into = Math.max(-99, y - forestTop);
      const gap = into < 0 ? 0.9 : into < 7 ? 0.45 : 0.1;
      if (into < -16 || random() < gap) {
        continue;
      }
      const height = 4.5 + (Math.max(0, into) / Math.max(8, base - forestTop)) * 4 + random() * 2;
      const half = height * 0.32;
      const depth = Math.min(1, Math.max(0, into) / 26);
      const body = mix(tones[1], tones[0], depth * 0.6 + random() * 0.3);
      shape(painting, [x, y - height, x + half, y, x - half, y], body);
      const lit = mix(tones[2], tones[3], random() * 0.5);
      shape(painting, [x, y - height, x - half * 0.15, y - 0.5, x - half, y], lit, 0.75);
    }
  }
}

/**
Eine Fichte: dunkle, hängende Etagen, links oben im Licht, mit hellen Triebspitzen.
*/
export function paintSpruce(painting: Painting, x: number, baseY: number, height: number): void {
  const random = createRandom(Math.round(x + baseY));
  paintShadow(painting, x + height * 0.22, baseY + 1, height * 0.3, 3);
  painting.stroke(x, baseY, x, baseY - height * 0.3, height * 0.05, BARK);
  const tiers = Math.round(height / 6);
  for (let tier = 0; tier < tiers; tier += 1) {
    const t = (tier + 1) / tiers;
    const y = baseY - height + t * height * 0.88;
    const half = height * 0.05 + t * height * 0.24;
    const peak = y - height * 0.13;
    const outline = [x, peak];
    for (let step = 0; step <= 8; step += 1) {
      const droop = random() * 1.4 - Math.sin((step / 8) * Math.PI) * 1.2;
      outline.push(x + half - (step / 8) * half * 2, y + droop);
    }
    shape(painting, outline, SPRUCE[0]);
    shape(painting, [x, peak, x - half, y + 0.6, x - half * 0.2, y + 0.3], SPRUCE[2], 0.85);
    for (let tip = 0; tip < 3 + tier; tip += 1) {
      painting.dab(x - half * random(), y - random() * height * 0.1, 0.7, SPRUCE[3], 0.7, 0.5);
    }
    painting.dab(x - half * 0.8, y, 0.6, SPRUCE[4], 0.8, 0.5);
    painting.dab(x + half * 0.7, y + 0.4, 0.9, SPRUCE[1], 0.8, 0.5);
  }
}

function masonry(painting: Painting, left: number, top: number, width: number): void {
  const random = createRandom(left);
  painting.rect(left, top, width, 14, STONE_DARK);
  for (let row = 0; row < 14; row += 3.2) {
    let x = left + (Math.round(row) % 2 === 0 ? 0 : -1.8);
    while (x < left + width) {
      const block = 3 + random() * 3.4;
      const tone = random();
      const color = tone < 0.4 ? STONE : tone < 0.8 ? STONE_LIGHT : rgb('#a49b8e');
      const cx = Math.min(x + block / 2, left + width - 1.6);
      painting.ellipse(cx, top + row + 1.6, block / 2 - 0.3, 1.35, color, 1, 0.25);
      painting.ellipse(cx - 0.6, top + row + 1, block / 4, 0.4, WHITE, 0.3, 0.8);
      x += block;
    }
  }
  painting.rect(left + width * 0.72, top, width * 0.28, 14, COOL, 0.22);
}

function hutWindow(painting: Painting, x: number, y: number, width: number): void {
  painting.rect(x - 3, y - 0.6, 2.6, 8.2, SHUTTER);
  painting.rect(x + width + 0.4, y - 0.6, 2.6, 8.2, SHUTTER);
  painting.rect(x - 2.6, y + 3.4, 1.8, 0.5, WHITE, 0.4);
  painting.rect(x + width + 0.8, y + 3.4, 1.8, 0.5, WHITE, 0.4);
  painting.rect(x - 0.8, y - 0.8, width + 1.6, 8.6, LOG_DARK);
  painting.rect(x, y, width, 7, LAMP);
  painting.rect(x, y, width, 2.8, WHITE, 0.25);
  painting.rect(x + width / 2 - 0.3, y, 0.6, 7, LOG_DARK);
  painting.rect(x, y + 3.2, width, 0.6, LOG_DARK);
}

function flowerBox(painting: Painting, left: number, y: number, width: number): void {
  const random = createRandom(left);
  painting.rect(left, y, width, 3, LOG_DARK);
  painting.rect(left, y, width, 0.8, LOG_LIGHT, 0.8);
  for (let x = left + 1; x < left + width - 0.5; x += 1.3) {
    painting.dab(x, y - 0.6 + random() * 0.8, 1.2, GRASS_DARK, 0.95, 0.4);
    if (random() < 0.5) {
      painting.stroke(x, y + 2, x + random() - 0.5, y + 4 + random() * 3, 0.6, GRASS_DARK);
    }
  }
  for (let x = left + 0.8; x < left + width - 0.5; x += 1.6) {
    const color = GERANIUMS[Math.floor(random() * GERANIUMS.length)] ?? WHITE;
    painting.dab(x + random() * 0.6, y - 1.3 - random() * 1.2, 0.95, color, 1, 0.35);
    painting.dab(x - 0.2, y - 1.8 - random(), 0.4, WHITE, 0.5, 0.6);
  }
}

function logWall(painting: Painting, left: number, top: number, width: number): void {
  painting.rect(left, top, width, 32, LOG);
  for (let y = top + 2.6; y < top + 32; y += 2.6) {
    painting.stroke(left, y, left + width, y, 0.5, LOG_DARK, { alpha: 0.75, softness: 0.4 });
    painting.stroke(left, y + 0.6, left + width, y + 0.6, 0.35, LOG_LIGHT, { alpha: 0.4 });
  }
  painting.rect(left, top, width * 0.12, 32, WHITE, 0.12);
  painting.rect(left + width * 0.74, top, width * 0.26, 32, COOL, 0.26);
}

function woodpile(painting: Painting, left: number, baseY: number): void {
  const random = createRandom(left);
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const x = left + 1.6 + column * 2.6 + (row % 2) * 1.2;
      const y = baseY - 1.6 - row * 2.5;
      painting.dab(x, y, 1.35, LOG_DARK, 1, 0.2);
      painting.dab(x - 0.15, y - 0.1, 1, mix(WOOD_LIGHT, LOG_LIGHT, random()), 1, 0.3);
      painting.dab(x, y, 0.3, LOG, 0.8, 0.5);
    }
  }
}

function roofStones(painting: Painting, left: number, right: number, y: number): void {
  const random = createRandom(Math.round(left + y));
  for (let x = left; x < right; x += 6 + random() * 5) {
    const size = 1.3 + random() * 1.1;
    painting.ellipse(x + 0.8, y + 0.6, size * 1.3, size * 0.5, SHADOW, 0.35, 0.8);
    painting.ellipse(x, y, size * 1.2, size * 0.8, STONE, 1, 0.3);
    painting.ellipse(x - size * 0.3, y - size * 0.3, size * 0.6, size * 0.3, STONE_LIGHT, 0.9, 0.6);
  }
}

function hutRoof(painting: Painting, left: number, width: number, eave: number): void {
  const ridge = eave - 18;
  const right = left + width;
  shape(painting, [left - 13, eave, right + 13, eave, right + 3, ridge, left - 3, ridge], SHINGLE);
  for (let y = ridge + 1.6; y < eave; y += 2.2) {
    const inset = ((eave - y) / (eave - ridge)) * 10;
    const offset = (y - ridge) % 4.4 < 2.2 ? 0 : 1.6;
    for (let x = left - 12 + inset + offset; x < right + 12 - inset; x += 3.2) {
      painting.stroke(x, y, x + 2, y, 0.7, SHINGLE_LIGHT, { alpha: 0.45, softness: 0.6 });
    }
  }
  const shadeFrom = left + width * 0.68;
  shape(
    painting,
    [shadeFrom, eave, right + 13, eave, right + 3, ridge, shadeFrom - 4, ridge],
    SHINGLE_DARK,
    0.45,
  );
  painting.rect(left - 13, eave - 0.6, width + 26, 1.6, SHINGLE_DARK);
  painting.stroke(left - 3, ridge, right + 3, ridge, 1.2, SHINGLE_LIGHT, { alpha: 0.7 });
  roofStones(painting, left - 4, right + 6, eave - 4);
  roofStones(painting, left + 2, right, ridge + 7);
  const chimney = left + width * 0.66;
  painting.rect(chimney, ridge - 8, 7, 13, STONE);
  painting.rect(chimney + 4.6, ridge - 8, 2.4, 13, COOL, 0.3);
  painting.rect(chimney - 1, ridge - 9.6, 9, 2, SLATE);
}

/**
Die Alphütte: Steinsockel, Blockbau, Balkon mit Geranien und ein flaches
Schindeldach mit weitem Überstand, beschwert mit Steinen. `left`/`baseY` ist die linke untere Ecke der Mauer.
*/
export function paintAlpineHut(painting: Painting, left: number, baseY: number): void {
  const width = 72;
  const eave = baseY - 46;
  paintShadow(painting, left + width * 0.92, baseY + 4, width * 0.62, 8);
  masonry(painting, left, baseY - 14, width);
  logWall(painting, left, eave, width);
  painting.rect(left + 12, baseY - 19, 12, 19, LOG_DARK);
  painting.rect(left + 13, baseY - 18, 10, 18, rgb('#7a4a2c'));
  painting.rect(left + 17.8, baseY - 18, 0.5, 18, LOG_DARK, 0.6);
  painting.stroke(left + 13.5, baseY - 14, left + 22.5, baseY - 17, 0.5, LOG_DARK, { alpha: 0.5 });
  painting.stroke(left + 13.5, baseY - 6, left + 22.5, baseY - 9, 0.5, LOG_DARK, { alpha: 0.5 });
  painting.dab(left + 21, baseY - 9, 0.7, LAMP);
  hutWindow(painting, left + 36, baseY - 25, 8);
  hutWindow(painting, left + 54, baseY - 25, 8);
  for (const windowX of [14, 33, 52]) {
    hutWindow(painting, left + windowX, eave + 4, 7);
  }
  // Der Balkon läuft über die ganze Front; seine Geranien hängen über die Brüstung.
  painting.rect(left - 3, baseY - 30, width + 6, 2.4, LOG_DARK);
  painting.rect(left - 3, baseY - 30, width + 6, 0.8, LOG_LIGHT);
  painting.rect(left - 3, baseY - 27.6, width + 6, 1.2, COOL, 0.35);
  for (let x = left - 2; x <= left + width + 2; x += 2.4) {
    painting.rect(x, baseY - 37, 1.1, 7, LOG_LIGHT);
    painting.rect(x + 0.7, baseY - 37, 0.4, 7, LOG_DARK, 0.6);
  }
  painting.rect(left - 3, baseY - 38, width + 6, 1.6, LOG_DARK);
  painting.rect(left - 3, baseY - 38, width + 6, 0.6, LOG_LIGHT);
  flowerBox(painting, left - 1, baseY - 36.4, 24);
  flowerBox(painting, left + 26, baseY - 36.4, 20);
  flowerBox(painting, left + 49, baseY - 36.4, 22);
  painting.rect(left, eave, width, 3, COOL, 0.35);
  hutRoof(painting, left, width, eave);
  woodpile(painting, left + width + 1, baseY);
  painting.ellipse(left + width / 2, baseY + 1.5, width / 2 + 4, 2, GRASS_DEEP, 0.7, 0.8);
}

/**
Das Bootshaus am Ufer: halb auf Pfählen im Wasser, mit Giebeldach aus Schindeln.
*/
export function paintBoathouse(painting: Painting, left: number, waterY: number): void {
  const width = 40;
  const middle = left + width / 2;
  painting.ellipse(middle, waterY + 3, width / 2 + 4, 2.4, COOL, 0.3, 0.9);
  for (const x of [left + 2, left + 14, left + 26, left + 38]) {
    painting.stroke(x, waterY - 4, x, waterY + 4, 1.6, WOOD_DARK);
    painting.stroke(x, waterY + 4, x + 0.3, waterY + 7, 1, WOOD_DARK, { alpha: 0.35 });
  }
  painting.rect(left, waterY - 22, width, 18, WEATHERED);
  for (let x = left + 2.2; x < left + width; x += 2.6) {
    painting.rect(x, waterY - 22, 0.5, 18, WOOD_DARK, 0.55);
  }
  painting.rect(left, waterY - 22, width * 0.15, 18, WHITE, 0.14);
  painting.rect(left + width * 0.7, waterY - 22, width * 0.3, 18, COOL, 0.28);
  painting.rect(left + 15, waterY - 16, 10, 12, WOOD_DARK);
  painting.rect(left + 16, waterY - 15, 8, 11, rgb('#3a2a22'));
  painting.rect(left - 1, waterY - 4.6, width + 2, 1.4, WOOD_DARK);
  const eave = waterY - 21;
  const apex = waterY - 38;
  shape(painting, [left - 6, eave, middle, apex, left + width + 6, eave], SHINGLE);
  shape(painting, [middle, apex, left + width + 6, eave, middle + 3, eave], SHINGLE_DARK, 0.5);
  for (let y = apex + 3; y < eave; y += 2.4) {
    const half = ((y - apex) / 17) * (width / 2 + 6) - 1;
    painting.stroke(middle - half, y, middle + half, y, 0.5, SHINGLE_LIGHT, { alpha: 0.4 });
  }
  painting.stroke(left - 6, eave, middle, apex, 1.1, WOOD_LIGHT);
  painting.stroke(middle, apex, left + width + 6, eave, 1.1, WOOD_DARK);
  painting.rect(left + 4, eave + 1, width - 8, 2, COOL, 0.3);
}

/**
Ein Steg, der vom Ufer in den See hinausführt; nach hinten schmaler, Pfähle im Wasser.
*/
export function paintJetty(
  painting: Painting,
  x: number,
  span: { readonly top: number; readonly bottom: number },
  width: number,
): void {
  const { top, bottom } = span;
  const halfAt = (y: number): number => (width / 2) * (0.62 + ((y - top) / (bottom - top)) * 0.38);
  for (let y = top + 3; y <= bottom; y += 8) {
    for (const side of [-1, 1]) {
      const postX = x + side * (halfAt(y) + 0.4);
      painting.stroke(postX, y - 3, postX, y + 3.4, 1.3, WOOD_DARK);
      painting.ellipse(postX, y + 3.6, 1.8, 0.5, WHITE, 0.45, 0.8);
      painting.stroke(postX, y + 4.2, postX + 0.3, y + 7.4, 0.9, WOOD_DARK, { alpha: 0.28 });
    }
  }
  const far = halfAt(top);
  const near = halfAt(bottom);
  shape(painting, [x - far, top, x + far, top, x + near, bottom, x - near, bottom], WOOD);
  for (let y = top + 1.2; y < bottom; y += 1.9) {
    const half = halfAt(y);
    painting.stroke(x - half, y, x + half, y, 0.3, WOOD_DARK, { alpha: 0.22, softness: 0.6 });
    painting.stroke(x - half, y + 0.5, x + half * 0.2, y + 0.5, 0.3, WOOD_LIGHT, { alpha: 0.4 });
  }
  const shadeFar = x + far * 0.3;
  const shadeNear = x + near * 0.3;
  shape(painting, [shadeFar, top, x + far, top, x + near, bottom, shadeNear, bottom], COOL, 0.16);
  painting.stroke(x - far, top, x - near, bottom, 0.7, WOOD_LIGHT, { alpha: 0.85 });
  painting.stroke(x + far, top, x + near, bottom, 0.9, WOOD_DARK);
  painting.rect(x - far, top + 0.4, far * 2, 0.9, WOOD_DARK);
  for (const side of [-1, 1]) {
    painting.stroke(x + side * far, top + 1, x + side * far, top - 4, 1.5, WOOD_DARK);
    painting.dab(x + side * far - 0.3, top - 4.3, 0.9, WOOD_LIGHT);
  }
}

/**
Ein Hochsitz auf vier Stelzen, mit Kanzel, Pultdach und Leiter in der Mitte.
*/
export function paintLookout(painting: Painting, x: number, baseY: number, height: number): void {
  const deck = baseY - height;
  paintShadow(painting, x + 10, baseY + 2, 24, 4);
  painting.stroke(x - 11, baseY - 5, x - 10, deck, 1.4, WEATHERED);
  painting.stroke(x + 11, baseY - 5, x + 10, deck, 1.4, WEATHERED);
  painting.stroke(x - 15, baseY, x + 11, deck + 6, 0.9, WEATHERED_LIGHT, { alpha: 0.9 });
  painting.stroke(x + 15, baseY, x - 11, deck + 6, 0.9, WEATHERED, { alpha: 0.9 });
  for (const side of [-1, 1]) {
    painting.stroke(x + side * 15, baseY, x + side * 13, deck, 2, WOOD_DARK);
    painting.stroke(x + side * 15 - 0.6, baseY, x + side * 13 - 0.6, deck, 0.6, WEATHERED_LIGHT);
  }
  painting.rect(x - 17, deck - 1, 34, 3, WOOD_DARK);
  painting.rect(x - 17, deck - 1, 34, 0.8, WOOD_LIGHT);
  painting.rect(x - 15, deck - 19, 30, 18, WEATHERED);
  for (let boardX = x - 13.4; boardX < x + 15; boardX += 2.4) {
    painting.rect(boardX, deck - 19, 0.5, 18, WOOD_DARK, 0.5);
  }
  painting.rect(x - 15, deck - 19, 4, 18, WHITE, 0.12);
  painting.rect(x + 6, deck - 19, 9, 18, COOL, 0.28);
  painting.rect(x - 11, deck - 15, 22, 5, rgb('#2b2420'));
  painting.rect(x - 11, deck - 10.4, 22, 0.8, WOOD_LIGHT);
  shape(
    painting,
    [x - 19, deck - 17, x + 19, deck - 21, x + 18, deck - 26, x - 18, deck - 23],
    SHINGLE,
  );
  painting.stroke(x - 19, deck - 17, x + 19, deck - 21, 1, SHINGLE_DARK);
  painting.stroke(x - 18, deck - 23, x + 18, deck - 26, 0.7, SHINGLE_LIGHT, { alpha: 0.8 });
  paintLadder(painting, x, baseY, height + 1);
}

/**
Ein Scherenzaun, wie man ihn auf Almen findet: gekreuzte Stangen, darin liegend eine Querstange.
*/
export function paintSplitFence(
  painting: Painting,
  fromX: number,
  toX: number,
  height: (x: number) => number,
): void {
  for (let x = fromX; x <= toX; x += 8) {
    const y = height(x);
    painting.ellipse(x + 3, y + 0.6, 4, 1, SHADOW, 0.3, 0.9);
    painting.stroke(x - 3, y, x + 3, y - 11, 1.1, WEATHERED);
    painting.stroke(x + 3, y, x - 3, y - 11, 1.1, WOOD_DARK);
    painting.stroke(x - 3.3, y - 0.4, x + 2.7, y - 11.2, 0.4, WEATHERED_LIGHT, { alpha: 0.8 });
  }
  for (let x = fromX; x < toX; x += 2) {
    const y = height(x) - 7.4;
    const next = height(x + 2) - 7.4;
    painting.stroke(x, y, x + 2, next, 1.3, WEATHERED);
    painting.stroke(x, y - 0.5, x + 2, next - 0.5, 0.45, WEATHERED_LIGHT, { alpha: 0.85 });
  }
}

/**
Ein Brunnentrog aus einem ausgehöhlten Stamm; ein Holzrohr am Pfosten speist ihn.
*/
export function paintTrough(painting: Painting, x: number, y: number): void {
  paintShadow(painting, x + 15, y + 3, 17, 2.6);
  painting.stroke(x + 2, y + 1, x + 2, y - 16, 3, WOOD_DARK);
  painting.stroke(x + 1.4, y, x + 1.4, y - 16, 0.8, WOOD_LIGHT, { alpha: 0.8 });
  painting.stroke(x + 2, y - 13, x + 9, y - 12, 1.2, WOOD);
  for (let drop = 0; drop < 8; drop += 1) {
    const dropX = x + 9.6 + Math.sin(drop) * 0.3;
    painting.dab(dropX, y - 11.4 + drop * 1.1, 0.45, rgb('#d8f1f4'), 0.8, 0.6);
  }
  painting.ellipse(x + 14, y, 13, 3.6, WOOD_DARK, 1, 0.3);
  painting.ellipse(x + 14, y - 1.6, 12.4, 2.4, WOOD, 1, 0.3);
  painting.ellipse(x + 14, y - 1.8, 11, 1.7, rgb('#4f9fb0'), 1, 0.4);
  painting.ellipse(x + 12, y - 2.2, 6, 0.7, rgb('#bfe6ee'), 0.7, 0.8);
  painting.ellipse(x + 9.8, y - 1.6, 1.6, 0.6, WHITE, 0.8, 0.6);
  painting.stroke(x + 3, y + 0.4, x + 25, y + 0.4, 0.6, WOOD_LIGHT, { alpha: 0.5 });
  painting.dab(x + 22, y + 1.5, 1.6, GRASS_DARK, 0.8, 0.6);
  painting.dab(x + 5, y + 1.6, 1.4, rgb('#7fae4a'), 0.8, 0.6);
}

/**
Ein Felsbrocken mit Flechten und Moos; `y` ist der Fuß.
*/
export function paintBoulder(painting: Painting, x: number, y: number, size: number): void {
  const random = createRandom(Math.round(x * 3 + size));
  paintShadow(painting, x + size * 0.6, y, size * 1.4, size * 0.32);
  painting.ellipse(x, y - size * 0.55, size * 1.05, size * 0.62, STONE_DARK, 1, 0.2);
  for (let facet = 0; facet < 8; facet += 1) {
    const fx = x + (random() - 0.62) * size * 1.1;
    const fy = y - size * (0.5 + random() * 0.45);
    const light = Math.max(0, Math.min(1, 0.35 + (x - fx) / size + (y - size * 0.7 - fy) / size));
    const radius = size * (0.3 + random() * 0.3);
    painting.ellipse(fx, fy, radius, radius * 0.62, mix(STONE, STONE_LIGHT, light), 0.9, 0.45);
  }
  painting.ellipse(x + size * 0.45, y - size * 0.4, size * 0.6, size * 0.45, COOL, 0.25, 0.8);
  for (let spot = 0; spot < 4; spot += 1) {
    const lichen = rgb(random() < 0.5 ? '#c8c56a' : '#d9904a');
    const spotX = x + (random() - 0.5) * size * 1.2;
    painting.dab(spotX, y - size * (0.3 + random() * 0.6), size * 0.08 + 0.4, lichen, 0.75, 0.6);
  }
  painting.ellipse(x, y - 0.4, size * 1.05, size * 0.14, GRASS_DEEP, 0.75, 0.7);
}

/**
Ein Gipfelkreuz aus Holz auf einem Steinmann.
*/
export function paintSummitCross(painting: Painting, x: number, baseY: number): void {
  for (const radius of [3.4, 2.6, 1.8]) {
    const y = baseY - (3.4 - radius) * 3;
    painting.ellipse(x, y, radius, radius * 0.6, STONE, 1, 0.3);
    painting.ellipse(x - radius * 0.3, y - 0.5, radius * 0.5, 0.5, STONE_LIGHT, 0.8, 0.6);
  }
  painting.stroke(x, baseY - 5, x, baseY - 20, 1.4, WOOD_DARK);
  painting.stroke(x - 0.4, baseY - 5, x - 0.4, baseY - 20, 0.5, WOOD_LIGHT);
  painting.stroke(x - 5, baseY - 16, x + 5, baseY - 16, 1.3, WOOD_DARK);
  painting.stroke(x - 5, baseY - 16.4, x + 5, baseY - 16.4, 0.4, WOOD_LIGHT);
  painting.dab(x, baseY - 16, 0.6, rgb('#e8c25a'));
}

/**
Schilf am Ufer: hohe Halme mit Kolben, unten ein dunkler Saum.
*/
export function paintReeds(painting: Painting, x: number, y: number, count: number): void {
  const random = createRandom(Math.round(x));
  painting.ellipse(x, y, count * 1.2, 1.4, GRASS_DEEP, 0.7, 0.8);
  for (let reed = 0; reed < count; reed += 1) {
    const reedX = x + (random() - 0.5) * count * 2.2;
    const height = 9 + random() * 8;
    const lean = (random() - 0.5) * 3;
    const stem = random() < 0.5 ? GRASS_DARK : rgb('#7c9a48');
    painting.stroke(reedX, y, reedX + lean, y - height, 0.6, stem);
    if (random() < 0.45) {
      const headX = reedX + lean * 0.9;
      painting.stroke(headX, y - height + 1, headX, y - height + 4.4, 1.4, WOOD_DARK);
    } else {
      painting.stroke(reedX, y - 2, reedX + lean * 2, y - height * 0.6, 0.5, GRASS_LIGHT);
    }
  }
}

/**
Der Saum am Seeufer: nasser Kies, Kiesel mit Lichtkante und eine helle Kräuselung im Wasser davor.
*/
export function paintLakeShore(painting: Painting, edge: (x: number) => number): void {
  const random = createRandom(12);
  for (let x = -2; x < painting.width + 2; x += 0.9) {
    const y = edge(x);
    painting.dab(x, y + 1.2, 2.4, rgb('#9a8d72'), 0.7, 0.6);
    painting.dab(x, y + 0.2, 1.2, rgb('#5f5a52'), 0.55, 0.7);
    painting.ellipse(x, y - 1.6 + Math.sin(x / 7) * 0.4, 1.6, 0.4, WHITE, 0.4, 0.8);
    if (random() < 0.55) {
      continue;
    }
    const size = 0.5 + random() * 1.1;
    const pebbleY = y + 0.8 + random() * 4.6;
    const color = mix(STONE, STONE_LIGHT, random());
    painting.ellipse(x + 0.3, pebbleY + size * 0.4, size * 1.2, size * 0.45, SHADOW, 0.3, 0.9);
    painting.ellipse(x, pebbleY, size * 1.1, size * 0.75, color, 1, 0.35);
  }
}

function gentian(painting: Painting, x: number, y: number, size: number): void {
  painting.ellipse(x - 0.9, y, 1, 0.4, GRASS_DARK, 0.9, 0.5);
  painting.ellipse(x, y - 1.6 * size, 0.9 * size, 1.5 * size, rgb('#2440c8'), 1, 0.35);
  painting.dab(x - 0.2, y - 2.6 * size, 0.55 * size, rgb('#6f8cff'), 0.9, 0.5);
}

function alpineRose(painting: Painting, random: () => number, x: number, y: number): void {
  painting.dab(x, y - 1, 1.8, GRASS_DEEP, 0.9, 0.4);
  painting.dab(x - 0.5, y - 1.6, 1.1, GRASS_DARK, 0.9, 0.5);
  for (let bloom = 0; bloom < 3; bloom += 1) {
    const color = rgb(random() < 0.5 ? '#e0457a' : '#f27fa2');
    painting.dab(x + (random() - 0.5) * 3, y - 1.6 - random() * 1.6, 0.65, color, 1, 0.35);
  }
}

function edelweiss(painting: Painting, x: number, y: number, size: number): void {
  const head = y - 2.6 * size;
  painting.stroke(x, y, x, head, 0.35, rgb('#8fa58a'));
  for (let petal = 0; petal < 6; petal += 1) {
    const angle = (petal / 6) * Math.PI * 2;
    const petalX = x + Math.cos(angle) * 0.9 * size;
    painting.dab(petalX, head + Math.sin(angle) * 0.7 * size, 0.55 * size, rgb('#eef0ea'), 1, 0.4);
  }
  painting.dab(x, head, 0.4 * size, rgb('#e8dc8a'), 1, 0.4);
}

/**
Alpenblumen: Enzian in tiefem Blau, Alpenrosen-Polster und silbrige Edelweiß-Sterne.
*/
export function paintAlpineFlowers(
  painting: Painting,
  edge: (x: number) => number,
  isOffLimits: (x: number, y: number) => boolean,
): void {
  const random = createRandom(31);
  for (let group = 0; group < 120; group += 1) {
    const centerX = 4 + random() * (painting.width - 8);
    const top = edge(centerX);
    const centerY = top + 10 + random() * (painting.height - top - 12);
    const kind = random();
    const size = 0.7 + ((centerY - top) / (painting.height - top)) * 0.6;
    for (let index = 0; index < 3 + Math.floor(random() * 5); index += 1) {
      const x = centerX + (random() - 0.5) * 14;
      const y = centerY + (random() - 0.5) * 6;
      if (isOffLimits(x, y) || y > painting.height - 1) {
        continue;
      }
      if (kind < 0.45) {
        gentian(painting, x, y, size);
      } else if (kind < 0.75) {
        alpineRose(painting, random, x, y);
      } else {
        edelweiss(painting, x, y, size);
      }
    }
  }
}

/**
Flache Trittsteine auf einem Weg.
*/
export function paintSteppingStones(
  painting: Painting,
  points: readonly (readonly [number, number])[],
): void {
  const random = createRandom(points.length * 7 + (points[0]?.[0] ?? 0));
  for (const [index, from] of points.entries()) {
    const to = points[index + 1];
    if (to === undefined) {
      continue;
    }
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let walked = 3; walked < length; walked += 7 + random() * 4) {
      const t = walked / length;
      const x = from[0] + (to[0] - from[0]) * t + (random() - 0.5) * 4;
      const y = from[1] + (to[1] - from[1]) * t + (random() - 0.5) * 2;
      const size = 1.6 + (y / painting.height) * 1.6 + random() * 0.8;
      const color = mix(STONE, STONE_LIGHT, random() * 0.6);
      painting.ellipse(x + 0.4, y + 0.5, size * 1.2, size * 0.5, SHADOW, 0.25, 0.9);
      painting.ellipse(x, y, size * 1.15, size * 0.55, color, 0.95, 0.35);
      painting.ellipse(x - size * 0.3, y - size * 0.15, size * 0.5, size * 0.2, WHITE, 0.3, 0.8);
    }
  }
}
