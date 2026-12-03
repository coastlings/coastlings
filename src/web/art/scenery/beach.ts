import { createRandom } from '../../../protocol/names.ts';
import type { Painting } from '../../gfx/painting.ts';
import type { Rgb } from '../../gfx/surface.ts';
import { mix, rgb } from '../../gfx/surface.ts';
import { paintFoliage } from '../brush.ts';
import {
  CREAM,
  paintShadow,
  RUST,
  RUST_DARK,
  SHADOW,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from '../ground.ts';

/**
Pinsel für den Strand: heller Sand mit Rippeln und Spuren, Dünen mit Strandhafer,
Brandung, Strandkörbe, Steg und Rettungsturm — aus denselben Tupfern wie die Wiese.
*/

const SAND_SUN = rgb('#fbeccb');
const SAND_LIGHT = rgb('#f1ddb0');
const SAND_MID = rgb('#e2c68f');
const SAND_SHADE = rgb('#b9a184');
const SAND_WET = rgb('#b59c78');
const SHEEN = rgb('#d9e4df');
const DUNE_DEEP = rgb('#3f6a57');
const DUNE_DARK = rgb('#6a8f5f');
const DUNE = rgb('#93ae69');
const DUNE_LIGHT = rgb('#c3cf86');
const MARRAM = rgb('#a9bf8c');
const MARRAM_TIP = rgb('#e4e7b4');
const SHALLOW = rgb('#8fdccf');
const FOAM_SHADE = rgb('#2f7f8f');
const WICKER = rgb('#dcb878');
const WICKER_DARK = rgb('#a27b4b');
const WEATHERED = rgb('#8f8170');
const WEATHERED_LIGHT = rgb('#c9bba2');
const COOL = rgb('#3b3f6b');
const SEA_BLUE = rgb('#2c7f9c');
const SIGNAL_RED = rgb('#e0483a');
const SUN_YELLOW = rgb('#ffd95e');
const BARK = rgb('#5a3a2c');
const STEEL = rgb('#c9cfd8');

type Path = readonly (readonly [number, number])[];

export interface Hill {
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
}

export interface Shoreline {
  /**
  Wo das Wasser auf den Sand trifft.
  */
  readonly shore: (x: number) => number;
  /**
  Wo das Land beginnt: Strand oder der Kamm einer Düne davor.
  */
  readonly coast: (x: number) => number;
}

function noise(x: number, y: number): number {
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

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
Ein Vieleck um einen Ursprung; die Ecken als flache Liste x, y, x, y …
*/
function shape(
  painting: Painting,
  originX: number,
  originY: number,
  offsets: readonly number[],
  color: Rgb,
  alpha = 1,
): void {
  const points: [number, number][] = [];
  for (let index = 0; index + 1 < offsets.length; index += 2) {
    points.push([originX + (offsets[index] ?? 0), originY + (offsets[index + 1] ?? 0)]);
  }
  painting.poly(points, color, alpha);
}

/**
Geht eine Strecke in festen Schritten ab und reicht Ort und Richtung weiter.
*/
function walk(
  points: Path,
  step: number,
  visit: (x: number, y: number, nx: number, ny: number) => void,
): void {
  for (const [index, from] of points.entries()) {
    const to = points[index + 1];
    if (to === undefined) {
      break;
    }
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let walked = 0; walked < length; walked += step) {
      const t = walked / length;
      visit(
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
        -(to[1] - from[1]) / length,
        (to[0] - from[0]) / length,
      );
    }
  }
}

/**
Höhe der Dünen an einer Stelle und wie sehr der Hang zur Sonne links oben zeigt.
*/
function relief(hills: readonly Hill[], x: number, y: number): readonly [number, number] {
  let height = 0;
  let light = 0;
  for (const hill of hills) {
    const dx = (x - hill.x) / hill.radiusX;
    const dy = (y - hill.y) / hill.radiusY;
    const bump = Math.exp(-(dx * dx + dy * dy));
    height += bump;
    light -= bump * ((dx / hill.radiusX) * 0.6 + (dy / hill.radiusY) * 0.8);
  }
  return [height, light * 60];
}

/**
Wie dicht an einer Stelle Gras auf der Düne steht, 0 bis 1.
*/
export function duneCover(hills: readonly Hill[], x: number, y: number): number {
  const [height] = relief(hills, x, y);
  return clamp((height + (noise(x / 22, y / 9) - 0.5) * 0.35 - 0.5) / 0.22);
}

/**
Sand und Dünen in einem Zug: Licht auf den Kuppen, kühle Mulden, nasser Saum am Wasser.
*/
export function paintBeachGround(
  painting: Painting,
  line: Shoreline,
  hills: readonly Hill[],
): void {
  painting.fill((x, y) => {
    const top = line.coast(x);
    if (y < top) {
      return null;
    }
    const [height, light] = relief(hills, x, y);
    const grain = noise(x / 22, y / 9) - 0.5;
    const depth = clamp((y - top) / 160);
    let color = mix(SAND_LIGHT, SAND_MID, clamp(depth * 0.7 + grain * 0.6));
    color = mix(color, SAND_SUN, clamp(noise(x / 60 + 4, y / 24) - 0.6) * 1.4);
    color = mix(color, light > 0 ? SAND_SUN : SAND_SHADE, clamp(Math.abs(light)));
    const wet = y - line.shore(x);
    if (wet < 12 && line.shore(x) >= top - 0.5) {
      color = mix(color, SAND_WET, clamp(1 - wet / 12) * 0.85);
      color = mix(color, SHEEN, clamp(1 - Math.abs(wet - 4) / 4) * 0.35);
    }
    const cover = clamp((height + grain * 0.35 - 0.5) / 0.22);
    if (cover <= 0) {
      return color;
    }
    const grass = mix(DUNE, DUNE_DARK, clamp(depth + grain));
    const lit = mix(grass, light > 0 ? DUNE_LIGHT : DUNE_DEEP, clamp(Math.abs(light) * 1.2));
    return mix(color, lit, cover);
  });
}

/**
Große helle und schattige Flecken und darüber Windrippel: lange, wellige Linien.
*/
function paintRipples(
  painting: Painting,
  line: Shoreline,
  isSand: (x: number, y: number) => boolean,
  random: () => number,
): void {
  for (let index = 0; index < 40; index += 1) {
    const x = random() * painting.width;
    const y = line.coast(x) + 14 + random() * (painting.height - line.coast(x));
    const isLit = random() < 0.5;
    const [radiusX, radiusY] = [16 + random() * 26, 4 + random() * 5];
    if (isSand(x, y)) {
      painting.ellipse(x, y, radiusX, radiusY, isLit ? SAND_SUN : SAND_SHADE, 0.18, 1);
    }
  }
  for (let index = 0; index < 520; index += 1) {
    const startX = random() * painting.width;
    const baseY = line.coast(startX) + 16 + random() * (painting.height - line.coast(startX));
    const length = 8 + random() * 18;
    const phase = random() * 6;
    for (let x = startX; x < startX + length; x += 0.8) {
      const y = baseY + Math.sin(x / 5 + phase) * 0.9 + (x - startX) * 0.05;
      const fade = Math.sin(((x - startX) / length) * Math.PI);
      if (!isSand(x, y)) {
        continue;
      }
      painting.dab(x, y + 0.45, 0.45, SAND_SHADE, 0.42 * fade, 0.7);
      painting.dab(x, y - 0.3, 0.36, SAND_SUN, 0.55 * fade, 0.7);
    }
  }
}

/**
Sandrippel, Muscheln und der Spülsaum aus Tang auf dem freien Sand.
*/
export function paintSandDetail(
  painting: Painting,
  line: Shoreline,
  isSand: (x: number, y: number) => boolean,
  seed: number,
): void {
  const random = createRandom(seed);
  paintRipples(painting, line, isSand, random);
  for (let x = 0; x < painting.width; x += 0.7) {
    const wave = 3 * Math.sin(x / 23) + 1.5 * Math.sin(x / 7);
    const y = line.shore(x) + 14 + wave + (random() - 0.5) * 2.4;
    if (!isSand(x, y) || noise(x / 6, 3) < 0.55 || random() < 0.4) {
      continue;
    }
    const tone = rgb(random() < 0.5 ? '#5f6a42' : '#7c6a48');
    painting.ellipse(x, y, 0.5 + random() * 1.1, 0.3 + random() * 0.4, tone, 0.55, 0.5);
  }
  for (let index = 0; index < 160; index += 1) {
    const x = random() * painting.width;
    const y = line.coast(x) + 6 + random() * (painting.height - line.coast(x));
    if (!isSand(x, y)) {
      continue;
    }
    painting.ellipse(x + 0.3, y + 0.4, 0.9, 0.4, SHADOW, 0.25, 0.8);
    painting.ellipse(x, y, 0.8, 0.5, rgb(random() < 0.6 ? '#fff6ea' : '#f2b9a6'), 0.95, 0.4);
  }
}

/**
Fußspuren entlang einer Strecke, abwechselnd links und rechts.
*/
export function paintFootprints(painting: Painting, points: Path): void {
  let side = 1;
  walk(points, 3.2, (x, y) => {
    painting.ellipse(x + side * 0.9, y, 0.75, 0.42, SAND_SHADE, 0.5, 0.5);
    painting.ellipse(x + side * 0.9 - 0.2, y - 0.3, 0.6, 0.2, SAND_SUN, 0.5, 0.7);
    side = -side;
  });
}

/**
Brandung: flaches, helles Wasser vor dem Strand, Wellenkämme mit Schaum und der dünne Saum,
der über den nassen Sand leckt.
*/
export function paintBreakers(painting: Painting, line: Shoreline): void {
  for (let x = -2; x < painting.width + 2; x += 1.5) {
    for (let rise = 1; rise < 40; rise += 2) {
      const y = line.shore(x) - rise;
      if (y < line.coast(x) - 1) {
        painting.ellipse(x, y, 2, 1.4, SHALLOW, 0.26 * (1 - rise / 40), 1);
      }
    }
  }
  const random = createRandom(23);
  for (const [rank, offset] of [4, 11, 19, 29, 41].entries()) {
    const fade = 1 - rank * 0.15;
    for (let x = -2; x < painting.width + 2; x += 0.9) {
      const swell = Math.sin(x / (13 + rank * 4) + rank) * (0.6 + rank * 0.2);
      const y = line.shore(x) - offset + swell;
      const isBroken = noise(x / (9 + rank * 3), rank * 7) < 0.28 + rank * 0.07;
      if (isBroken || y > line.coast(x) - 1.5) {
        continue;
      }
      painting.ellipse(x, y + 1.4, 1.6, 0.9, FOAM_SHADE, 0.35 * fade, 0.9);
      painting.ellipse(x, y, 1.5, 0.6 + 0.14 * (4 - rank), WHITE, 0.92 * fade, 0.6);
      const spray = 0.35 + random() * 0.4;
      if (random() < 0.35) {
        painting.dab(x + random() * 2, y - 1 - random() * 2.5, spray, WHITE, 0.55 * fade, 0.6);
      }
    }
  }
  for (let x = 0; x < painting.width; x += 0.6) {
    const shore = line.shore(x);
    if (shore < line.coast(x) - 0.5) {
      continue;
    }
    const reach = 3 + 1.8 * Math.sin(x / 17) + Math.sin(x / 5.3) * 0.7;
    painting.ellipse(x, shore + reach / 2, 1, reach / 2 + 0.4, SHALLOW, 0.3, 0.9);
    painting.ellipse(x, shore + reach, 0.8, 0.4, WHITE, 0.5 + random() * 0.3, 0.6);
    painting.dab(x, shore + 0.3, 0.6, WHITE, 0.5, 0.7);
  }
}

/**
Ein Büschel Strandhafer: lange, dünne, blaugrüne Halme, vom Wind nach rechts gebogen.
*/
function marram(
  painting: Painting,
  x: number,
  y: number,
  size: number,
  random: () => number,
): void {
  painting.ellipse(x + 1, y + 0.3, 3.6 * size, 0.9 * size, DUNE_DEEP, 0.4, 0.9);
  const blades = 6 + Math.floor(random() * 6);
  for (let blade = 0; blade < blades; blade += 1) {
    const spread = (blade / (blades - 1) - 0.5) * 2;
    const height = (5 + random() * 6) * size;
    const tipX = x + spread * 3 * size + 1.6 * size + random();
    const midX = x + spread * 1.3 * size + 0.4 * size;
    const midY = y - height * 0.55;
    const base = random() < 0.4 ? DUNE_DARK : MARRAM;
    const tip = random() < 0.5 ? MARRAM_TIP : MARRAM;
    painting.stroke(x + spread * size * 0.6, y, midX, midY, 0.5 * size, base, { alpha: 0.95 });
    painting.stroke(midX, midY, tipX, y - height, 0.36 * size, tip, { alpha: 0.95 });
  }
}

/**
Strandhafer über die Dünen gestreut, dicht auf den Kuppen, licht am Rand zum Sand.
*/
export function paintDuneGrass(
  painting: Painting,
  coast: (x: number) => number,
  cover: (x: number, y: number) => number,
  isOffLimits: (x: number, y: number) => boolean,
): void {
  const random = createRandom(41);
  const clumps: { x: number; y: number }[] = [];
  for (let index = 0; index < 1300; index += 1) {
    const x = random() * painting.width;
    const y = coast(x) + 3 + random() * (painting.height - coast(x) + 4);
    if (random() < cover(x, y) * 0.9 + 0.04 && !isOffLimits(x, y)) {
      clumps.push({ x, y });
    }
  }
  clumps.sort((first, second) => first.y - second.y);
  for (const clump of clumps) {
    marram(painting, clump.x, clump.y, 0.55 + (clump.y / painting.height) * 0.75, random);
  }
}

/**
Kartoffelrosen: dunkles, festes Laub mit rosa Blüten und ein paar roten Hagebutten.
*/
export function paintBeachRoses(painting: Painting, x: number, y: number, seed: number): void {
  const random = createRandom(seed);
  paintShadow(painting, x + 4, y + 0.6, 12, 2);
  paintFoliage(painting, {
    blobs: [
      { x: x - 5, y: y - 3, radius: 4.5 },
      { x: x + 3, y: y - 4, radius: 5 },
      { x: x + 9, y: y - 2, radius: 3.6 },
    ],
    tones: [rgb('#1f4a3f'), rgb('#2f6a4a'), rgb('#4f8a4a'), rgb('#86b85a'), rgb('#c9e07a')],
    random,
    grain: 0.7,
  });
  for (let flower = 0; flower < 9; flower += 1) {
    const fx = x - 8 + random() * 18;
    const fy = y - 7 + random() * 6;
    const isHip = random() < 0.25;
    painting.dab(fx, fy, isHip ? 0.7 : 1.15, rgb(isHip ? '#d8432f' : '#ee6f9a'), 1, 0.35);
    painting.dab(fx - 0.3, fy - 0.3, 0.4, rgb(isHip ? '#ff9a7a' : '#ffe0ea'), 0.9, 0.6);
  }
}

/**
Eine vom Wind geneigte Kiefer: rötlicher Stamm, flache, nach rechts gezogene Nadelpolster.
*/
export function paintPine(painting: Painting, x: number, baseY: number, height: number): void {
  const random = createRandom(Math.round(x));
  const at = (t: number): readonly [number, number] => [
    x + height * 0.32 * t * t,
    baseY - height * t,
  ];
  paintShadow(painting, x + height * 0.4, baseY + 1, height * 0.35, 2.4);
  for (let step = 0; step < 20; step += 1) {
    const [fromX, fromY] = at(step / 20);
    const [toX, toY] = at((step + 1) / 20);
    const width = 3.2 - (step / 20) * 2;
    painting.stroke(fromX, fromY, toX, toY, width, BARK);
    const lit = width * 0.25;
    painting.stroke(fromX - lit, fromY, toX - lit, toY, width * 0.35, rgb('#b56a45'), {
      alpha: 0.8,
    });
  }
  const blobs = [];
  for (const [t, reach] of [
    [0.55, 0.5],
    [0.72, 0.7],
    [0.86, 0.85],
    [1, 0.6],
  ] as const) {
    const [branchX, branchY] = at(t);
    painting.stroke(branchX, branchY, branchX + reach * height * 0.35, branchY - 2, 1, BARK);
    for (let puff = 0; puff < 4; puff += 1) {
      blobs.push({
        x: branchX - height * 0.1 + puff * reach * height * 0.12,
        y: branchY - 1 - random() * 2,
        radius: height * (0.08 + random() * 0.04),
      });
    }
  }
  paintFoliage(painting, {
    blobs,
    tones: [rgb('#173a36'), rgb('#23504a'), rgb('#3b6f55'), rgb('#6f9a5e'), rgb('#a9c27a')],
    random,
    grain: 0.8,
  });
}

/**
Ein Strandkorb, von vorn mit etwas Seite: Korbgeflecht, gestreiftes Futter, Markise unter der Haube.
*/
export function paintBeachChair(
  painting: Painting,
  x: number,
  y: number,
  stripe: Rgb,
  turn: 1 | -1,
): void {
  paintShadow(painting, x + 7, y + 1, 14, 2.6);
  shape(painting, x + turn * 9, y, [0, 0, turn * 4, -2, turn * 4, -22, 0, -24], WICKER_DARK);
  painting.rect(x - 9, y - 21, 18, 21, WICKER);
  painting.ellipse(x, y - 21, 9, 4.2, WICKER, 1, 0.15);
  painting.ellipse(x - 2, y - 23.2, 5, 1.2, WHITE, 0.3, 0.8);
  for (let row = y - 19; row < y; row += 1.4) {
    painting.stroke(x - 9, row, x + 9, row, 0.4, WICKER_DARK, { alpha: 0.35, softness: 0.6 });
  }
  painting.rect(x - 6.5, y - 20, 13, 11, mix(stripe, SLATE, 0.35));
  for (let column = 0; column < 13; column += 2.6) {
    painting.rect(x - 6.5 + column, y - 19, 1.3, 10, WHITE, 0.9);
    painting.rect(x - 5.2 + column, y - 19, 1.3, 10, stripe, 0.9);
  }
  painting.rect(x - 6.5, y - 20, 13, 3, SLATE, 0.35);
  painting.rect(x - 6.5, y - 10, 13, 2, mix(stripe, WHITE, 0.3));
  painting.rect(x - 6.5, y - 8, 13, 0.6, WICKER_DARK);
  for (let scallop = 0; scallop < 7; scallop += 1) {
    painting.dab(x - 6 + scallop * 2, y - 20.2, 1.05, scallop % 2 === 0 ? stripe : WHITE, 1, 0.3);
  }
  painting.rect(x - 9.5, y - 11, 3, 1.2, WICKER_DARK);
  painting.rect(x + 6.5, y - 11, 3, 1.2, WICKER_DARK);
  painting.rect(x - 7, y - 3.4, 14, 2.6, mix(WICKER, WHITE, 0.2));
  painting.rect(x - 9, y - 21, 3, 21, WHITE, 0.14);
  painting.rect(x + 5, y - 21, 4, 21, COOL, 0.18);
}

/**
Der Rettungsturm auf Stelzen: Leiter vorn links, Plattform, Häuschen und die gelb-rote Flagge.
*/
export function paintLifeguardTower(painting: Painting, x: number, baseY: number): void {
  const deck = baseY - 28;
  paintShadow(painting, x + 18, baseY + 1, 22, 3);
  for (const side of [-1, 1]) {
    const legX = x + side * 12;
    painting.stroke(legX, baseY, legX - side * 2, deck, 1.8, WOOD_DARK);
    painting.stroke(legX - 0.5, baseY, legX - 0.5 - side * 2, deck, 0.6, WOOD_LIGHT);
    painting.stroke(x - side * 11, baseY - 3, x + side * 11, deck + 3, 0.9, WOOD_DARK);
  }
  painting.rect(x - 15, deck - 2, 30, 3, WOOD);
  painting.rect(x - 15, deck - 2, 30, 0.8, WOOD_LIGHT);
  painting.rect(x - 11, deck - 17, 22, 15, CREAM);
  painting.rect(x - 11, deck - 10, 22, 3.4, RUST);
  painting.rect(x - 7, deck - 15.5, 14, 4.5, SLATE);
  painting.rect(x - 6.4, deck - 15, 13, 1.4, rgb('#9fd4e0'), 0.6);
  painting.rect(x + 4, deck - 17, 7, 15, COOL, 0.22);
  shape(painting, x, deck, [-14, -16, 14, -16, 10, -22, -10, -22], RUST_DARK);
  painting.stroke(x - 10, deck - 21.6, x + 10, deck - 21.6, 0.8, WHITE, { alpha: 0.35 });
  for (let post = -14; post <= 14; post += 4.6) {
    painting.rect(x + post - 0.3, deck - 7, 0.6, 5, WOOD_DARK);
  }
  painting.rect(x - 15, deck - 7, 30, 0.8, WOOD_DARK);
  painting.dab(x + 13, deck - 11, 2.4, RUST, 1, 0.2);
  painting.dab(x + 13, deck - 11, 1.2, CREAM, 1, 0.2);
  painting.stroke(x + 8, deck - 22, x + 8, deck - 38, 0.7, SLATE);
  shape(painting, x, deck, [8.4, -38, 17, -37, 16.5, -33.8, 8.4, -34], rgb('#f2c53d'));
  shape(painting, x, deck, [8.4, -34, 16.5, -33.8, 16, -30.6, 8.4, -30.4], SIGNAL_RED);
  painting.stroke(x - 10, baseY, x - 10, deck, 0.9, WOOD_DARK);
  painting.stroke(x - 4, baseY, x - 4, deck, 0.9, WOOD_DARK);
  for (let rung = 3; rung < 28; rung += 4.5) {
    painting.stroke(x - 10, baseY - rung, x - 4, baseY - rung, 0.8, WOOD_LIGHT);
  }
}

/**
Der Badesteg, nach hinten schmaler: Bohlen quer, Pfähle mit Schaumkranz, am Ende Leiter und Ring.
*/
export function paintJetty(
  painting: Painting,
  x: number,
  top: number,
  bottom: number,
  half: (y: number) => number,
): void {
  const deck = mix(WOOD_LIGHT, WEATHERED_LIGHT, 0.45);
  const [far, near] = [half(top), half(bottom)];
  shape(
    painting,
    x,
    top,
    [far + 1, 0, far + 4, 2, near + 4, bottom - top - 6, near + 1, bottom - top - 6],
    COOL,
    0.3,
  );
  for (let y = top + 1; y < bottom - 8; y += 7) {
    for (const side of [-1, 1]) {
      const postX = x + side * (half(y) - 0.8);
      painting.ellipse(postX, y + 4, 2, 0.6, WHITE, 0.7, 0.8);
      painting.rect(postX - 0.7, y, 1.4, 4, WOOD_DARK);
    }
  }
  for (let y = top; y < bottom; y += 1.6) {
    const width = half(y);
    painting.rect(x - width, y, width * 2, 1.7, mix(deck, WOOD, noise(y / 2, 5) * 0.6));
    painting.rect(x - width, y + 1.2, width * 2, 0.4, WOOD_DARK, 0.45);
    painting.rect(x - width, y, 1.2, 1.6, WHITE, 0.25);
    painting.rect(x + width - 1.2, y, 1.2, 1.6, COOL, 0.25);
  }
  painting.rect(x - far, top - 1.2, far * 2, 1.4, WOOD_DARK);
  for (const railX of [x + far - 3.6, x + far - 1.2]) {
    painting.stroke(railX, top + 3, railX, top - 3, 0.55, STEEL);
    painting.stroke(railX, top - 3, railX + 1, top - 4.4, 0.55, STEEL);
  }
  painting.stroke(x - far + 1.4, top + 4, x - far + 1.4, top - 6, 0.8, WOOD_DARK);
  painting.dab(x - far + 1.4, top - 4, 2, RUST, 1, 0.2);
  painting.dab(x - far + 1.4, top - 4, 1, deck, 1, 0.2);
}

/**
Ein Ruderboot, auf den Sand gezogen und leicht gekippt, mit zwei Riemen.
*/
export function paintBeachedBoat(painting: Painting, x: number, y: number): void {
  paintShadow(painting, x + 20, y + 3, 22, 3);
  const hull: [number, number][] = [];
  for (let t = 0; t <= 1; t += 0.05) {
    hull.push([x + 36 * t, y - 4 + Math.sin(t * Math.PI) * 5.5 - t * 2]);
  }
  for (let t = 1; t >= 0; t -= 0.05) {
    hull.push([x + 36 * t, y - 4 - Math.sin(t * Math.PI) * 4 - t * 2]);
  }
  painting.poly(
    hull.map(([px, py]) => [px, py + 3] as const),
    rgb('#3f84a0'),
  );
  painting.poly(hull, CREAM);
  const inner = hull.map(
    ([px, py]) => [x + 18 + (px - x - 18) * 0.88, y - 5 + (py - y + 5) * 0.7] as const,
  );
  painting.poly(inner, WOOD);
  for (const t of [0.32, 0.6]) {
    painting.stroke(x + 36 * t, y - 7.4 - t * 2, x + 36 * t, y - 1.6 - t * 2, 1.6, WOOD_LIGHT);
  }
  painting.stroke(x + 6, y - 4.6, x + 31, y - 7, 0.7, WOOD_DARK);
  painting.stroke(x + 8, y - 2, x + 34, y - 5.6, 0.7, WOOD_DARK);
  painting.rect(x + 2, y - 1, 32, 1, WHITE, 0.25);
}

/**
Ein Stück Treibholz, silbrig ausgeblichen.
*/
export function paintDriftwood(painting: Painting, x: number, y: number, length: number): void {
  const endX = x + length;
  painting.stroke(x + 0.6, y + 0.8, endX + 0.6, y + 1.8, 1.6, SHADOW, { alpha: 0.25 });
  painting.stroke(x, y, endX, y + 1, 1.5, WEATHERED);
  painting.stroke(x, y - 0.4, endX, y + 0.6, 0.5, WEATHERED_LIGHT);
  painting.stroke(x + length * 0.6, y + 0.6, x + length * 0.75, y - 2.4, 0.7, WEATHERED);
}

/**
Ein Windschutz aus gestreiftem Tuch zwischen Holzstangen.
*/
export function paintWindbreak(painting: Painting, left: number, right: number, y: number): void {
  paintShadow(painting, (left + right) / 2 + 6, y + 2, (right - left) / 2 + 4, 2.4);
  for (let from = left; from < right; from += 8) {
    const sag = (from - left) % 16 === 0 ? 0 : 1;
    for (let stripe = 0; stripe < 4; stripe += 1) {
      painting.rect(from + stripe * 2, y - 9 + sag, 2, 9, rgb(stripe % 2 ? '#fbf3e2' : '#e05a48'));
    }
    painting.rect(from, y - 9 + sag, 8, 9, sag === 0 ? WHITE : COOL, 0.12);
  }
  for (let pole = left; pole <= right; pole += 8) {
    painting.stroke(pole, y + 1, pole, y - 11, 1, WOOD_DARK);
  }
}

/**
Ein Strandtuch mit Eimer und Schaufel.
*/
export function paintTowel(painting: Painting, x: number, y: number): void {
  paintShadow(painting, x + 2, y + 3, 20, 3.4);
  shape(painting, x, y, [-16, -4, 14, -4.6, 17, 4, -14, 4.4], SEA_BLUE);
  for (let stripe = 0; stripe < 5; stripe += 1) {
    const color = stripe % 2 === 0 ? SUN_YELLOW : WHITE;
    shape(painting, x - 13 + stripe * 6, y, [0, -4.3, 2.5, -4.3, 3.3, 4.2, 0.8, 4.2], color);
  }
  shape(painting, x, y, [20, -3, 25, -3, 24, 1.6, 21, 1.6], SIGNAL_RED);
  painting.ellipse(x + 22.5, y - 3, 2.5, 0.8, rgb('#ff8f5a'), 1, 0.3);
  painting.stroke(x + 27, y + 2, x + 31, y - 4, 0.6, SEA_BLUE);
  painting.ellipse(x + 26.6, y + 2.4, 1.2, 0.8, SUN_YELLOW, 1, 0.3);
}

/**
Eine Sandburg mit drei Türmen, Graben und Fähnchen.
*/
export function paintSandcastle(painting: Painting, x: number, y: number): void {
  painting.ellipse(x, y, 13, 3.4, SAND_WET, 0.7, 0.5);
  painting.ellipse(x, y - 1, 10, 2.6, SAND_MID, 1, 0.4);
  for (const [dx, height, width] of [
    [-6, 6, 3],
    [6, 6, 3],
    [0, 10, 4],
  ] as const) {
    const [left, top] = [x + dx - width, y - 1 - height];
    painting.rect(left, top, width * 2, height, SAND_MID);
    painting.rect(left, top, width * 0.7, height, SAND_SUN, 0.8);
    painting.rect(left + width * 1.4, top, width * 0.6, height, SAND_SHADE, 0.6);
    for (let notch = 0; notch < width * 2; notch += 2) {
      painting.rect(left + notch, top - 1.4, 1.1, 1.4, SAND_LIGHT);
    }
  }
  painting.rect(x - 0.8, y - 5, 1.6, 2.4, SAND_SHADE);
  painting.stroke(x, y - 12, x, y - 17, 0.4, WOOD_DARK);
  shape(painting, x, y, [0, -17, 3.4, -16, 0, -15], SIGNAL_RED);
}

/**
Ein niedriger Dünenzaun aus verwitterten Pfählen und durchhängendem Draht.
*/
export function paintDuneFence(
  painting: Painting,
  from: number,
  to: number,
  ground: (x: number) => number,
): void {
  const random = createRandom(Math.round(from));
  const posts: (readonly [number, number])[] = [];
  for (let x = from; x <= to; x += 11) {
    posts.push([x + (random() - 0.5) * 2, ground(x)]);
  }
  for (const [index, [x, y]] of posts.entries()) {
    const [nextX, nextY] = posts[index + 1] ?? [x, y];
    for (const height of [3, 6]) {
      const [middleX, middleY] = [(x + nextX) / 2, (y + nextY) / 2 - height + 1];
      painting.stroke(x, y - height, middleX, middleY, 0.35, WEATHERED);
      painting.stroke(middleX, middleY, nextX, nextY - height, 0.35, WEATHERED);
    }
    const lean = (random() - 0.5) * 1.6;
    painting.ellipse(x + 2.5, y + 0.6, 3, 0.8, SHADOW, 0.3, 0.9);
    painting.stroke(x + 0.4, y, x + 0.4 + lean, y - 8, 1.6, WEATHERED);
    painting.stroke(x - 0.3, y, x - 0.3 + lean, y - 8, 0.5, WEATHERED_LIGHT);
  }
}

/**
Ein Bohlenweg über die Düne: Bretter quer zur Richtung, hell im Licht, mit dunklen Fugen.
*/
export function paintBoardwalk(painting: Painting, points: Path, width: number): void {
  walk(points, 1.3, (x, y, nx, ny) => {
    const half = (width / 2) * (0.75 + (y / painting.height) * 0.4);
    const [leftX, leftY, rightX, rightY] = [
      x - nx * half,
      y - ny * half,
      x + nx * half,
      y + ny * half,
    ];
    const plank = mix(WOOD_LIGHT, WEATHERED_LIGHT, noise(x / 2, y / 2) * 0.7);
    painting.stroke(leftX + 1.2, leftY + 2, rightX + 1.2, rightY + 2, 1.6, SHADOW, { alpha: 0.14 });
    painting.stroke(leftX, leftY + 0.5, rightX, rightY + 0.5, 1.5, WOOD_DARK, { alpha: 0.6 });
    painting.stroke(leftX, leftY, rightX, rightY, 1.25, plank);
    painting.dab(leftX, leftY, 0.5, WHITE, 0.25, 0.6);
  });
}

/**
Was die Hütte zum Kiosk macht: gestreifte Markise, Tresen, Rettungsring und ein Eisschild.
*/
export function paintKiosk(painting: Painting, left: number, baseY: number): void {
  shape(painting, left, baseY, [31, -28, 53, -28, 56, -21, 28, -21], WHITE);
  for (let stripe = 0; stripe < 7; stripe += 2) {
    const [from, lean] = [stripe * 3.15, (stripe - 4) * 0.7];
    const offsets = [31 + from, -28, 34 + from, -28, 34 + from + lean, -21, 31 + from + lean, -21];
    shape(painting, left, baseY, offsets, SEA_BLUE);
  }
  for (let scallop = 0; scallop < 9; scallop += 1) {
    const color = scallop % 2 === 0 ? SEA_BLUE : WHITE;
    painting.dab(left + 29.5 + scallop * 3.1, baseY - 21, 1.6, color, 1, 0.3);
  }
  painting.rect(left + 33, baseY - 12.4, 18, 2.2, WOOD_LIGHT);
  painting.rect(left + 33, baseY - 10.2, 18, 1, WOOD_DARK);
  painting.dab(left + 25, baseY - 18, 3, RUST, 1, 0.2);
  painting.dab(left + 25, baseY - 18, 1.5, WOOD, 1, 0.2);
  painting.rect(left + 54, baseY - 9, 6, 9, SLATE);
  painting.dab(left + 57, baseY - 13, 3.6, CREAM, 1, 0.2);
  shape(painting, left, baseY, [55.4, -14, 58.6, -14, 57, -10.4], WOOD_LIGHT);
  painting.dab(left + 57, baseY - 15, 1.6, rgb('#f6b6d0'), 1, 0.3);
}
