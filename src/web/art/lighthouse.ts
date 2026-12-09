import { createRandom } from '../../protocol/names.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { paintIvy, paintTexture } from './buildings.ts';
import {
  CREAM,
  GRASS_DEEP,
  LAMP,
  paintShadow,
  RUST,
  RUST_DARK,
  RUST_LIGHT,
  SLATE,
  WHITE,
  WOOD_DARK,
} from './ground.ts';

/**
Der Leuchtturm: ein runder, sich verjüngender Schaft in Rot und Creme, unten ein Sockel aus
Feldsteinen, oben die Galerie auf Konsolen und die verglaste Laterne mit Linse und Kuppel.
Rund wirkt er, weil jede Spalte ihr eigenes Licht bekommt und die Ringe sich nach unten wölben.
*/

const COOL: Rgb = rgb('#3b3f6b');
const SUNLIT: Rgb = rgb('#fff3d6');
const STONE: Rgb = rgb('#b4aca0');
const STONE_DARK: Rgb = rgb('#7d7782');
const IRON: Rgb = rgb('#2a3247');
const IRON_LIGHT: Rgb = rgb('#56658a');
const GLASS: Rgb = rgb('#ffe7a6');
const LENS: Rgb = rgb('#f2b552');
const COPPER: Rgb = rgb('#3f6f6a');
const COPPER_LIGHT: Rgb = rgb('#7fb3a4');

const RINGS = 5;

/**
Wie ein Punkt auf einer Rundung im Licht von links oben aussieht: `across` läuft von -1 (linker
Rand) bis 1 (rechter Rand).
*/
function shade(color: Rgb, across: number): Rgb {
  const gleam = Math.exp(-(((across + 0.42) / 0.26) ** 2)) * 0.34;
  const lit = mix(color, SUNLIT, gleam + Math.max(0, -across) * 0.08);
  const cool = across < 0 ? Math.max(0, -across - 0.9) * 1.2 : across ** 1.3 * 0.5;
  return mix(lit, COOL, cool);
}

/**
Wie weit sich ein waagrechter Ring an dieser Stelle nach unten wölbt: man sieht leicht von oben.
*/
function bow(half: number, across: number): number {
  return half * 0.16 * Math.sqrt(Math.max(0, 1 - across * across));
}

interface Column {
  readonly x: number;
  readonly width: number;
  readonly across: number;
}

/**
Die Spalten eines runden Körpers mit dem halben Durchmesser `half`, je einen Bildpunkt breit.
*/
function columns(painting: Painting, x: number, half: number): Column[] {
  const width = 1 / painting.scale;
  const result: Column[] = [];
  for (let left = Math.floor((x - half) * painting.scale) / painting.scale; left < x + half;) {
    result.push({ x: left, width, across: (left + width / 2 - x) / half });
    left += width;
  }
  return result;
}

interface Shaft {
  readonly x: number;
  readonly baseY: number;
  readonly height: number;
  readonly bottom: number;
  readonly top: number;
}

function halfAt(shaft: Shaft, rise: number): number {
  return shaft.bottom - (rise / shaft.height) * (shaft.bottom - shaft.top);
}

function ringTop(shaft: Shaft, rise: number, offset: number): number {
  const half = halfAt(shaft, rise);
  return shaft.baseY - rise + bow(half, offset / half);
}

/**
Ein Ring des Schafts in einer Spalte. Am Rand, wo sich der Schaft verjüngt, endet die Spalte früher.
*/
function paintRingSlice(painting: Painting, shaft: Shaft, column: Column, ring: number): void {
  const offset = column.x + column.width / 2 - shaft.x;
  const from = (shaft.height / RINGS) * ring;
  if (Math.abs(offset) > halfAt(shaft, from)) {
    return;
  }
  const { baseY, height, bottom, top } = shaft;
  const to = (height / RINGS) * (ring + 1);
  const isCut = Math.abs(offset) > halfAt(shaft, to);
  const lowest = ring === 0 ? baseY : ringTop(shaft, from, offset);
  const highest = isCut
    ? baseY - ((bottom - Math.abs(offset)) / (bottom - top)) * height
    : ringTop(shaft, to, offset);
  const color = shade(ring % 2 === 1 ? RUST : CREAM, offset / halfAt(shaft, (from + to) / 2));
  painting.rect(column.x, highest, column.width, lowest - highest, color);
}

function paintShaft(painting: Painting, x: number, baseY: number, height: number): void {
  const shaft: Shaft = { x, baseY, height, bottom: height * 0.19, top: height * 0.12 };
  for (const column of columns(painting, x, shaft.bottom)) {
    for (let ring = 0; ring < RINGS; ring += 1) {
      paintRingSlice(painting, shaft, column, ring);
    }
  }
  // Mauerfugen folgen der Rundung.
  for (let rise = 6; rise < height - 2; rise += 5.5) {
    const span = halfAt(shaft, rise);
    for (let along = -0.94; along < 0.94; along += 0.08) {
      const fromX = x + along * span;
      const toX = x + (along + 0.08) * span;
      painting.stroke(
        fromX,
        ringTop(shaft, rise, fromX - x),
        toX,
        ringTop(shaft, rise, toX - x),
        0.35,
        COOL,
        {
          alpha: 0.1,
          softness: 0.6,
        },
      );
    }
  }
  const top = shaft.top;
  paintTexture(painting, x - top, baseY - height, top * 2, height, 5, height * 2.4);
}

function paintPlinth(painting: Painting, x: number, baseY: number, half: number): void {
  const top = baseY - 11;
  for (const column of columns(painting, x, half)) {
    const across = column.across;
    const lift = bow(half, across);
    painting.rect(
      column.x,
      top + lift,
      column.width,
      baseY - top + lift * 0.4,
      shade(STONE_DARK, across),
    );
  }
  const random = createRandom(31);
  for (let row = 0; row < 4; row += 1) {
    const y = top + 1.6 + row * 2.8;
    let along = -1 + (row % 2) * 0.07;
    while (along < 0.98) {
      const step = 0.12 + random() * 0.1;
      const mid = Math.min(0.98, along + step / 2);
      const stoneX = x + mid * half;
      const tone = mix(STONE, random() < 0.5 ? WHITE : STONE_DARK, random() * 0.35);
      painting.ellipse(
        stoneX,
        y + bow(half, mid),
        (step * half) / 2 - 0.3,
        1.2,
        shade(tone, mid),
        1,
        0.3,
      );
      along += step;
    }
  }
  painting.ellipse(x - half * 0.3, top + 0.8, half * 0.6, 0.6, WHITE, 0.3, 0.8);
}

function paintDoor(painting: Painting, x: number, baseY: number): void {
  const width = 12;
  const height = 20;
  const left = x - width / 2;
  painting.rect(left - 2.2, baseY - height - 1, width + 4.4, height + 1, STONE);
  painting.ellipse(x, baseY - height - 0.5, width / 2 + 2.2, 4.2, STONE, 1, 0.15);
  for (let stone = -2; stone <= 2; stone += 1) {
    const angle = (stone / 5) * Math.PI;
    painting.stroke(
      x + Math.sin(angle) * (width / 2 - 0.2),
      baseY - height - Math.cos(angle) * 2.2,
      x + Math.sin(angle) * (width / 2 + 2),
      baseY - height - Math.cos(angle) * 4,
      0.3,
      STONE_DARK,
      { alpha: 0.6 },
    );
  }
  painting.rect(left, baseY - height, width, height, rgb('#7a4c2d'));
  painting.ellipse(x, baseY - height, width / 2, 2.6, rgb('#7a4c2d'), 1, 0.15);
  for (const plank of [-3, 0, 3]) {
    painting.rect(x + plank - 0.2, baseY - height - 1.5, 0.4, height + 1.5, WOOD_DARK, 0.45);
  }
  painting.rect(left, baseY - height * 0.7, width, 0.8, WOOD_DARK, 0.5);
  painting.rect(left, baseY - height * 0.3, width, 0.8, WOOD_DARK, 0.5);
  painting.rect(left + width - 3.5, baseY - height, 3.5, height, COOL, 0.25);
  painting.dab(left + width - 2.6, baseY - height / 2, 0.7, LAMP);
  painting.rect(left - 2.6, baseY - 1, width + 5.2, 1.6, STONE);
  painting.rect(left - 2.6, baseY - 1, width + 5.2, 0.4, WHITE, 0.4);
}

/**
Ein schmales Rundbogenfenster in der Mauer, mit hellem Steinrahmen und Sims.
*/
function paintWindow(painting: Painting, x: number, y: number): void {
  const width = 4;
  const height = 7;
  painting.rect(x - width / 2 - 1, y, width + 2, height + 0.6, STONE);
  painting.ellipse(x, y, width / 2 + 1, 2.4, STONE, 1, 0.2);
  painting.rect(x - width / 2, y, width, height, IRON);
  painting.ellipse(x, y, width / 2, 1.8, IRON, 1, 0.2);
  painting.rect(x - width / 2 + 0.5, y + 0.6, width - 1, height - 1.2, mix(GLASS, SLATE, 0.45));
  painting.rect(x - width / 2 + 0.5, y + 0.6, (width - 1) / 2, height - 1.2, WHITE, 0.18);
  painting.rect(x - 0.2, y - 1, 0.4, height, IRON, 0.8);
  painting.rect(x - width / 2 - 1.4, y + height, width + 2.8, 1, STONE);
  painting.rect(x - width / 2 - 1.4, y + height, width + 2.8, 0.3, WHITE, 0.5);
  painting.stroke(x - 0.8, y + height + 1, x - 0.6, y + height + 9, 0.9, COOL, {
    alpha: 0.07,
    softness: 0.9,
  });
}

function paintGallery(painting: Painting, x: number, head: number, top: number): number {
  const gallery = top + 6.5;
  for (let along = -0.85; along <= 0.86; along += 0.17) {
    const bracketX = x + along * top;
    const y = head + bow(top, along);
    painting.poly(
      [
        [bracketX - 1, y - 1],
        [bracketX + 1, y - 1],
        [bracketX + 0.4, y + 4.5],
        [bracketX - 0.4, y + 4.5],
      ],
      shade(STONE, along),
    );
  }
  painting.ellipse(x, head - 0.8, gallery, 2.6, shade(STONE_DARK, 0.5), 1, 0.12);
  painting.ellipse(x, head - 1.8, gallery, 2.2, mix(STONE, STONE_DARK, 0.35), 1, 0.12);
  painting.ellipse(x - gallery * 0.3, head - 2.2, gallery * 0.55, 0.9, WHITE, 0.18, 0.8);
  return gallery;
}

/**
Geländer der Galerie. Hinten nur dünn und dunkel, vorne vor der Laterne.
*/
function paintRailing(
  painting: Painting,
  x: number,
  head: number,
  gallery: number,
  isFront: boolean,
): void {
  const rail = 8;
  const sign = isFront ? 1 : -1;
  const color = isFront ? IRON : mix(IRON, IRON_LIGHT, 0.4);
  const alpha = isFront ? 1 : 0.7;
  const railY = (along: number): number => head - 2 - rail + sign * bow(gallery, along) * 1.4;
  for (let along = -1; along <= 1.001; along += 0.125) {
    const postX = x + along * gallery * 0.98;
    const floor = head - 2 + sign * bow(gallery, along) * 1.4;
    painting.rect(postX - 0.3, railY(along), 0.6, floor - railY(along), color, alpha);
  }
  for (let along = -1; along < 1; along += 0.05) {
    const fromX = x + along * gallery;
    const toX = x + (along + 0.05) * gallery;
    painting.stroke(fromX, railY(along), toX, railY(along + 0.05), 0.75, color, {
      alpha,
      softness: 0.3,
    });
    if (isFront) {
      painting.stroke(fromX, railY(along) + 4, toX, railY(along + 0.05) + 4, 0.4, color, {
        alpha: 0.8,
        softness: 0.3,
      });
    }
  }
}

/**
Die Laterne: ein dunkler Sockelring, darüber Glas mit schrägen Sprossen, dahinter die Linse.
*/
function paintLantern(painting: Painting, x: number, head: number, room: number): number {
  const glassBottom = head - 8;
  const glassTop = head - 24;
  for (const column of columns(painting, x, room)) {
    painting.rect(column.x, glassBottom - 0.5, column.width, 6.5, shade(IRON_LIGHT, column.across));
    const glow = 1 - Math.abs(column.across) ** 2 * 0.55;
    painting.rect(column.x, glassTop, column.width, glassBottom - glassTop, mix(LENS, GLASS, glow));
  }
  // Die Fresnel-Linse: Ringe aus Glas um einen hellen Kern.
  const lensY = (glassTop + glassBottom) / 2;
  painting.ellipse(x, lensY, room * 0.5, 7, LENS, 0.85, 0.3);
  for (let ring = -5; ring <= 5; ring += 1.25) {
    const width = room * 0.5 * Math.sqrt(1 - (ring / 6.5) ** 2);
    painting.stroke(x - width, lensY + ring, x + width, lensY + ring, 0.45, WHITE, {
      alpha: 0.45,
      softness: 0.5,
    });
  }
  painting.dab(x, lensY, 2.6, WHITE, 0.95, 0.6);
  painting.dab(x, lensY, 5.5, GLASS, 0.5, 1);
  // Schräge Sprossen, wie bei echten Laternen, damit das Licht nirgends ganz verdeckt ist.
  for (let along = -1; along < 1; along += 0.4) {
    painting.stroke(x + along * room, glassBottom, x + (along + 0.4) * room, glassTop, 0.5, IRON, {
      alpha: 0.75,
      softness: 0.3,
    });
  }
  for (const along of [-0.98, -0.5, 0, 0.5, 0.98]) {
    painting.rect(x + along * room - 0.4, glassTop, 0.8, glassBottom - glassTop, IRON);
  }
  painting.rect(x - room, glassTop + 2.4, room * 0.6, glassBottom - glassTop - 5, WHITE, 0.16);
  painting.rect(x + room * 0.55, glassTop, room * 0.45, glassBottom - glassTop, COOL, 0.22);
  painting.ellipse(x, glassTop, room + 1.2, 1.6, IRON, 1, 0.15);
  painting.ellipse(x, glassBottom, room + 0.6, 1.2, IRON, 1, 0.15);
  return glassTop;
}

function paintDome(painting: Painting, x: number, base: number, room: number): void {
  const reach = room + 3;
  const rise = room * 1.05;
  for (const column of columns(painting, x, reach)) {
    const across = column.across;
    const height = rise * Math.sqrt(Math.max(0, 1 - across * across));
    painting.rect(column.x, base - height, column.width, height + 0.6, shade(RUST, across * 1.1));
  }
  for (const along of [-0.6, -0.2, 0.2, 0.6]) {
    const ribX = x + along * reach;
    const height = rise * Math.sqrt(1 - along * along);
    painting.stroke(ribX, base, x + along * reach * 0.35, base - height * 0.95, 0.35, RUST_DARK, {
      alpha: 0.5,
      softness: 0.4,
    });
  }
  painting.ellipse(
    x - reach * 0.4,
    base - rise * 0.6,
    reach * 0.22,
    rise * 0.22,
    RUST_LIGHT,
    0.5,
    0.9,
  );
  painting.ellipse(x, base, reach + 0.6, 1.4, RUST_DARK, 1, 0.15);
  const ball = base - rise - 2.4;
  painting.rect(x - 1.4, ball + 1.4, 2.8, 1.6, COPPER);
  painting.dab(x, ball, 2, COPPER, 1, 0.2);
  painting.dab(x - 0.6, ball - 0.6, 0.8, COPPER_LIGHT, 0.9, 0.5);
  painting.stroke(x, ball - 1.5, x, ball - 9, 0.5, IRON);
  painting.poly(
    [
      [x, ball - 8.6],
      [x + 4.5, ball - 7.6],
      [x + 3.4, ball - 6.6],
      [x, ball - 7],
    ],
    IRON,
  );
  painting.stroke(x - 2.2, ball - 5, x + 2.2, ball - 5, 0.35, IRON, { alpha: 0.8 });
  painting.dab(x, ball - 9.4, 0.7, LAMP);
}

/**
Der Leuchtturm; `x` ist die Mitte, `baseY` der Fuß, `height` die Höhe des Schafts.
*/
export function paintLighthouse(
  painting: Painting,
  x: number,
  baseY: number,
  height: number,
): void {
  const bottom = height * 0.19;
  const top = height * 0.12;
  paintShadow(painting, x + height * 0.36, baseY + 4, height * 0.44, 9);
  paintShaft(painting, x, baseY, height);
  paintPlinth(painting, x, baseY, bottom + 3);
  for (const part of [0.36, 0.6, 0.82]) {
    paintWindow(painting, x - 1, baseY - height * part);
  }
  painting.ellipse(x, baseY + 3, bottom + 7, 2.4, rgb('#a9a39c'), 1, 0.3);
  painting.ellipse(x, baseY + 1.5, bottom + 6, 2, GRASS_DEEP, 0.6, 0.8);
  paintDoor(painting, x, baseY);

  const head = baseY - height;
  const gallery = paintGallery(painting, x, head, top);
  paintRailing(painting, x, head, gallery, false);
  const room = top - 2;
  const glassTop = paintLantern(painting, x, head, room);
  paintDome(painting, x, glassTop - 0.6, room);
  paintRailing(painting, x, head, gallery, true);
  paintIvy(painting, x - bottom + 1, baseY, height * 0.24, 8);
  paintIvy(painting, x + bottom - 1, baseY, height * 0.14, 9);
}
