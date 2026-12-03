import { createRandom } from '../../protocol/names.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { rgb } from '../gfx/surface.ts';
import { LEAF_TONES, paintFoliage } from './brush.ts';
import {
  CREAM,
  GRASS_DEEP,
  LAMP,
  paintShadow,
  RUST,
  RUST_DARK,
  RUST_LIGHT,
  SAND,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './ground.ts';

/**
Die festen Bauten der Schauplätze: warm im Licht, kühl im Schatten, mit Efeu und Pinselspuren.
*/

const DOOR = rgb('#8a5a35');
const COOL: Rgb = rgb('#3b3f6b');
const POND = rgb('#63b6bf');
const POND_DEEP = rgb('#2c7f9c');
const HUT_ROOF = rgb('#5f8f52');

/**
Belebt eine Fläche mit kurzen Pinselstrichen in Hell und Dunkel.
*/
function texture(
  painting: Painting,
  left: number,
  top: number,
  width: number,
  height: number,
  seed: number,
  amount: number,
): void {
  const random = createRandom(seed);
  for (let index = 0; index < amount; index += 1) {
    const x = left + random() * width;
    const y = top + random() * height;
    const isLighter = random() < 0.5;
    painting.stroke(
      x,
      y,
      x + 1 + random() * 2.5,
      y + (random() - 0.5) * 0.4,
      0.5,
      isLighter ? WHITE : COOL,
      { alpha: isLighter ? 0.2 : 0.12, softness: 0.6 },
    );
  }
}

/**
Efeu, der an einer Mauer hochwächst.
*/
function ivy(painting: Painting, x: number, baseY: number, height: number, seed: number): void {
  const random = createRandom(seed);
  const blobs = [];
  for (let rise = 0; rise < height; rise += 3.4) {
    const t = rise / height;
    // Unten ein dichter Busch, nach oben einzelne Ranken, die sich an der Mauer verlieren.
    blobs.push({
      x: x + (random() - 0.5) * (8 - t * 4),
      y: baseY - rise,
      radius: 4.6 * (1 - t) + 1.6,
    });
  }
  paintFoliage(painting, { blobs, tones: LEAF_TONES, random, density: 1.3, grain: 0.7 });
}

/**
Ein Fenster mit warmem Licht dahinter.
*/
function windowPane(painting: Painting, x: number, y: number, width: number, height: number): void {
  painting.rect(x - 0.8, y - 0.8, width + 1.6, height + 1.6, SLATE);
  painting.rect(x, y, width, height, LAMP);
  painting.rect(x, y, width, height * 0.4, WHITE, 0.25);
  painting.rect(x + width / 2 - 0.3, y, 0.6, height, SLATE);
}

function door(painting: Painting, x: number, baseY: number, width: number, height: number): void {
  painting.rect(x - 1, baseY - height - 1, width + 2, height + 2, WOOD_DARK);
  painting.ellipse(x + width / 2, baseY - height, width / 2 + 1, 3, WOOD_DARK, 1, 0.2);
  painting.rect(x, baseY - height, width, height + 1, DOOR);
  painting.ellipse(x + width / 2, baseY - height, width / 2, 2.2, DOOR, 1, 0.2);
  painting.rect(x + width / 2 - 0.2, baseY - height, 0.5, height, WOOD_DARK, 0.5);
  painting.dab(x + width - 2.4, baseY - height / 2, 0.8, LAMP);
}

/**
Ziegelreihen: kurze helle Striche, versetzt wie Dachpfannen.
*/
function tiles(
  painting: Painting,
  left: number,
  right: number,
  top: number,
  bottom: number,
  slope: number,
): void {
  for (let y = top + 1.5; y < bottom; y += 3) {
    const inset = (bottom - y) * slope;
    for (let x = left + inset + ((y - top) % 6 < 3 ? 0 : 2.5); x < right - inset - 2; x += 5) {
      painting.stroke(x, y, x + 2.6, y, 0.8, RUST_LIGHT, { alpha: 0.55, softness: 0.6 });
    }
  }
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
  const rings = 5;
  paintShadow(painting, x + height * 0.36, baseY + 4, height * 0.44, 9);
  const half = (rise: number): number => bottom - (rise / height) * (bottom - top);
  for (let ring = 0; ring < rings; ring += 1) {
    const from = (height / rings) * ring;
    const to = (height / rings) * (ring + 1);
    painting.poly(
      [
        [x - half(from), baseY - from],
        [x + half(from), baseY - from],
        [x + half(to), baseY - to],
        [x - half(to), baseY - to],
      ],
      ring % 2 === 1 ? RUST : CREAM,
    );
  }
  // Rundung: links ein Lichtstreif, rechts die kühle Schattenseite.
  painting.poly(
    [
      [x + bottom * 0.3, baseY],
      [x + bottom, baseY],
      [x + top, baseY - height],
      [x + top * 0.3, baseY - height],
    ],
    COOL,
    0.3,
  );
  painting.poly(
    [
      [x - bottom, baseY],
      [x - bottom * 0.55, baseY],
      [x - top * 0.55, baseY - height],
      [x - top, baseY - height],
    ],
    WHITE,
    0.22,
  );
  texture(painting, x - top, baseY - height, top * 2, height, 5, height * 2.4);

  const head = baseY - height;
  const gallery = top + 6;
  painting.rect(x - gallery, head - 3, gallery * 2, 4, SLATE);
  painting.rect(x - gallery, head - 3, gallery * 2, 0.8, rgb('#5a6a8a'));
  painting.rect(x - gallery, head - 11, gallery * 2, 0.9, SLATE);
  for (let dx = -gallery; dx <= gallery; dx += 4.4) {
    painting.rect(x + dx - 0.35, head - 11, 0.7, 8, SLATE);
  }
  const room = top - 2;
  painting.rect(x - room, head - 25, room * 2, 19, SLATE);
  painting.rect(x - room + 1, head - 24, room * 2 - 2, 17, LAMP);
  painting.rect(x - room + 1, head - 24, room * 2 - 2, 6, WHITE, 0.3);
  painting.rect(x - room / 3 - 0.4, head - 24, 0.8, 17, SLATE);
  painting.rect(x + room / 3 - 0.4, head - 24, 0.8, 17, SLATE);
  painting.poly(
    [
      [x - room - 3, head - 25],
      [x + room + 3, head - 25],
      [x, head - 27 - room * 1.3],
    ],
    RUST,
  );
  painting.poly(
    [
      [x + 1, head - 25],
      [x + room + 3, head - 25],
      [x, head - 27 - room * 1.3],
    ],
    RUST_DARK,
    0.75,
  );
  painting.stroke(x, head - 27 - room * 1.3, x, head - 34 - room * 1.3, 0.9, SLATE);
  painting.dab(x, head - 35 - room * 1.3, 1.2, LAMP);

  // Mauerfugen, die der Rundung folgen, ein Steinsockel und zwei Stufen.
  for (let rise = 8; rise < height; rise += 7) {
    painting.stroke(x - half(rise), baseY - rise, x + half(rise), baseY - rise, 0.4, COOL, {
      alpha: 0.14,
      softness: 0.5,
    });
  }
  stones(painting, x - bottom - 2, baseY - 7, bottom * 2 + 4, 8, 3);
  painting.ellipse(x, baseY + 2.4, 12, 2, rgb('#b9b3a8'), 1, 0.3);
  painting.ellipse(x, baseY + 5.6, 15, 2.2, rgb('#a9a39c'), 1, 0.3);
  door(painting, x - 7, baseY, 14, 21);
  for (const part of [0.36, 0.6, 0.82]) {
    windowPane(painting, x - 2.4, baseY - height * part, 4.8, 8);
  }
  painting.ellipse(x, baseY + 1.5, bottom + 6, 2, GRASS_DEEP, 0.7, 0.8);
  ivy(painting, x - bottom + 1, baseY, height * 0.24, 8);
  ivy(painting, x + bottom - 1, baseY, height * 0.14, 9);
}

/**
Wand, Dach und Schornstein eines kleinen Hauses; die Feinheiten kommen danach.
*/
function house(
  painting: Painting,
  left: number,
  baseY: number,
  width: number,
  wall: Rgb,
  roof: Rgb,
  roofShade: Rgb,
): void {
  paintShadow(painting, left + width * 0.95, baseY + 4, width * 0.62, 8);
  painting.rect(left + width * 0.7, baseY - 59, 8, 20, rgb('#b9a79f'));
  painting.rect(left + width * 0.7 - 1.6, baseY - 61, 11.2, 3, SLATE);
  painting.rect(left, baseY - 30, width, 31, wall);
  painting.rect(left + width * 0.72, baseY - 30, width * 0.28, 31, COOL, 0.26);
  painting.rect(left, baseY - 30, width * 0.14, 31, WHITE, 0.16);
  painting.poly(
    [
      [left - 6, baseY - 30],
      [left + width + 6, baseY - 30],
      [left + width - 13, baseY - 50],
      [left + 13, baseY - 50],
    ],
    roof,
  );
  painting.poly(
    [
      [left + width * 0.7, baseY - 30],
      [left + width + 6, baseY - 30],
      [left + width - 13, baseY - 50],
      [left + width * 0.6, baseY - 50],
    ],
    roofShade,
    0.7,
  );
  painting.rect(left - 6, baseY - 30.6, width + 12, 1.2, roofShade);
  // Schatten unter der Traufe, Licht auf dem First.
  painting.rect(left, baseY - 29.4, width, 2.6, COOL, 0.28);
  painting.stroke(left + 13, baseY - 50, left + width - 13, baseY - 50, 1.1, WHITE, {
    alpha: 0.35,
    softness: 0.6,
  });
  stones(painting, left - 1, baseY - 5, width + 2, 6, Math.round(left + baseY));
}

/**
Ein Sockel aus Feldsteinen: unregelmäßige Blöcke in warmen Grautönen.
*/
function stones(
  painting: Painting,
  left: number,
  top: number,
  width: number,
  height: number,
  seed: number,
): void {
  const random = createRandom(seed);
  painting.rect(left, top, width, height, rgb('#6f6a72'));
  for (let row = 0; row < height; row += 3) {
    let x = left + (row % 6 === 0 ? 0 : -2);
    while (x < left + width) {
      const block = 3.4 + random() * 3;
      const tone = random();
      painting.ellipse(
        x + block / 2,
        top + row + 1.5,
        block / 2 - 0.3,
        1.3,
        rgb(tone < 0.4 ? '#a9a39c' : tone < 0.8 ? '#c4bcae' : '#8f8a8c'),
        1,
        0.25,
      );
      painting.ellipse(x + block / 2 - 0.5, top + row + 1, block / 4, 0.4, WHITE, 0.3, 0.8);
      x += block;
    }
  }
}

/**
Ein weiß getünchtes Fachwerkhaus mit Ziegeldach. `left`/`baseY` ist die linke untere Ecke.
*/
export function paintCottage(painting: Painting, left: number, baseY: number): void {
  house(painting, left, baseY, 66, CREAM, RUST, RUST_DARK);
  tiles(painting, left - 6, left + 72, baseY - 50, baseY - 31, 0.95);
  for (const beamX of [0, 26, 45, 65]) {
    painting.rect(left + beamX, baseY - 30, 1, 31, WOOD_DARK);
  }
  painting.rect(left, baseY - 30, 66, 1, WOOD_DARK);
  painting.stroke(left + 46, baseY - 29, left + 65, baseY - 1, 0.9, WOOD_DARK);
  texture(painting, left, baseY - 30, 66, 30, 6, 50);
  door(painting, left + 9, baseY, 12, 21);
  for (const windowX of [30, 48]) {
    windowPane(painting, left + windowX, baseY - 23, 12, 10);
    painting.rect(left + windowX - 1.5, baseY - 11.6, 15, 2.2, WOOD);
    for (let flower = 0; flower < 6; flower += 1) {
      painting.dab(
        left + windowX + flower * 2.4,
        baseY - 12.6,
        1.1,
        rgb(flower % 2 === 0 ? '#f6b6d0' : '#ffd95e'),
        1,
        0.4,
      );
    }
  }
  // Fensterläden, eine Gaube und Trittsteine vor der Tür.
  for (const windowX of [30, 48]) {
    painting.rect(left + windowX - 3.4, baseY - 23.6, 2.4, 11.2, rgb('#2c7f9c'));
    painting.rect(left + windowX + 13, baseY - 23.6, 2.4, 11.2, rgb('#2c7f9c'));
  }
  painting.poly(
    [
      [left + 22, baseY - 36],
      [left + 36, baseY - 36],
      [left + 29, baseY - 46],
    ],
    RUST_DARK,
  );
  painting.rect(left + 24, baseY - 41, 10, 6, CREAM);
  windowPane(painting, left + 26.4, baseY - 40, 5.2, 4.4);
  for (const [dx, dy] of [
    [15, 4],
    [19, 9],
    [13, 14],
  ] as const) {
    painting.ellipse(left + dx, baseY + dy, 4, 1.5, rgb('#b9b3a8'), 1, 0.35);
    painting.ellipse(left + dx - 0.8, baseY + dy - 0.4, 2, 0.6, WHITE, 0.35, 0.8);
  }
  painting.ellipse(left + 33, baseY + 1.5, 39, 2, GRASS_DEEP, 0.7, 0.8);
  ivy(painting, left + 63, baseY, 27, 10);
  // Kletterrosen im Efeu.
  const roses = createRandom(77);
  for (let rose = 0; rose < 9; rose += 1) {
    const x = left + 60 + roses() * 7;
    const y = baseY - 3 - roses() * 22;
    painting.dab(x, y, 1.1, rgb('#f27a8e'), 1, 0.35);
    painting.dab(x - 0.3, y - 0.3, 0.45, rgb('#ffd0d6'), 0.9, 0.6);
  }
}

/**
Eine Holzhütte mit grünem Dach.
*/
export function paintHut(painting: Painting, left: number, baseY: number): void {
  house(painting, left, baseY, 62, WOOD, HUT_ROOF, GRASS_DEEP);
  for (let x = left + 5; x < left + 62; x += 7) {
    painting.rect(x, baseY - 30, 0.8, 31, WOOD_DARK, 0.7);
  }
  for (let y = baseY - 47; y < baseY - 31; y += 3.4) {
    painting.stroke(
      left + 12 - (y - baseY + 50) * 0.9,
      y,
      left + 52 + (y - baseY + 50) * 0.9,
      y,
      0.6,
      rgb('#8fc257'),
      { alpha: 0.4, softness: 0.7 },
    );
  }
  texture(painting, left, baseY - 30, 62, 30, 7, 60);
  door(painting, left + 9, baseY, 13, 22);
  windowPane(painting, left + 35, baseY - 23, 14, 10);
  painting.ellipse(left + 31, baseY + 1.5, 37, 2, GRASS_DEEP, 0.7, 0.8);
  ivy(painting, left + 2, baseY, 22, 11);
}

/**
Eine Leiter, die an einer Wand lehnt.
*/
export function paintLadder(painting: Painting, x: number, baseY: number, height: number): void {
  painting.stroke(x - 4, baseY, x - 4, baseY - height, 1.1, WOOD_DARK);
  painting.stroke(x + 4, baseY, x + 4, baseY - height, 1.1, WOOD_DARK);
  for (let rung = 4; rung < height; rung += 6) {
    painting.stroke(x - 4, baseY - rung, x + 4, baseY - rung, 0.9, WOOD_LIGHT);
  }
}

export interface Pond {
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
}

export function isInPond(pond: Pond, x: number, y: number, margin: number): boolean {
  const dx = (x - pond.x) / (pond.radiusX + margin);
  const dy = (y - pond.y) / (pond.radiusY + margin);
  return dx * dx + dy * dy <= 1;
}

/**
Ein Teich mit Sandufer, Seerosen und Schilf.
*/
export function paintPond(painting: Painting, pond: Pond): void {
  const { x, y, radiusX, radiusY } = pond;
  painting.ellipse(x, y, radiusX + 5, radiusY + 4, GRASS_DEEP, 0.55, 0.5);
  painting.ellipse(x, y, radiusX + 3, radiusY + 2.6, SAND, 1, 0.25);
  painting.ellipse(x, y, radiusX, radiusY, POND, 1, 0.12);
  painting.ellipse(x, y - radiusY * 0.12, radiusX * 0.86, radiusY * 0.74, POND_DEEP, 0.85, 0.7);
  painting.ellipse(
    x - radiusX * 0.3,
    y + radiusY * 0.4,
    radiusX * 0.4,
    radiusY * 0.16,
    WHITE,
    0.2,
    1,
  );
  // Der Himmel spiegelt sich; ein paar Ringe ziehen übers Wasser.
  painting.ellipse(
    x + radiusX * 0.2,
    y - radiusY * 0.45,
    radiusX * 0.5,
    radiusY * 0.2,
    rgb('#bfe6ee'),
    0.3,
    1,
  );
  for (const [dx, dy, size] of [
    [-0.25, 0.1, 0.16],
    [0.42, 0.2, 0.11],
    [0.05, -0.3, 0.09],
  ] as const) {
    for (let step = 0; step < 40; step += 1) {
      const angle = (step / 40) * Math.PI * 2;
      painting.dab(
        x + dx * radiusX + Math.cos(angle) * radiusX * size,
        y + dy * radiusY + Math.sin(angle) * radiusY * size,
        0.35,
        WHITE,
        0.4,
        0.8,
      );
    }
  }
  for (const [dx, dy] of [
    [-0.4, -0.3],
    [0.3, 0.35],
    [0.55, -0.25],
    [-0.1, 0.45],
  ] as const) {
    const padX = x + dx * radiusX;
    const padY = y + dy * radiusY;
    painting.ellipse(padX, padY, 3.4, 1.5, rgb('#5f9450'), 1, 0.3);
    painting.ellipse(padX - 0.6, padY - 0.3, 1.8, 0.7, rgb('#8fc257'), 0.8, 0.6);
    painting.dab(padX + 0.8, padY - 0.8, 1, rgb('#f6b6d0'), 1, 0.4);
  }
  for (const dx of [-0.88, -0.82, -0.76, 0.8, 0.86]) {
    const reedX = x + dx * radiusX;
    painting.stroke(reedX, y + 2, reedX + 0.6, y - 14, 0.7, rgb('#4a874e'));
    painting.stroke(reedX + 0.6, y - 13, reedX + 0.7, y - 18, 1.5, WOOD_DARK);
  }
}

/**
Ein kleines Ruderboot auf dem Wasser.
*/
export function paintBoat(painting: Painting, x: number, y: number): void {
  painting.ellipse(x + 11, y + 6, 13, 1.6, COOL, 0.3, 0.9);
  painting.poly(
    [
      [x, y],
      [x + 22, y],
      [x + 19, y + 5.4],
      [x + 3, y + 5.4],
    ],
    WOOD,
  );
  painting.rect(x, y, 22, 1, WOOD_LIGHT);
  painting.rect(x + 3, y + 4.2, 16, 1.2, WOOD_DARK);
  painting.rect(x + 8, y - 0.8, 6, 0.9, WOOD_DARK);
}

/**
Eine Wimpelkette zwischen zwei Punkten — durchhängend, bunt.
*/
export function paintBunting(
  painting: Painting,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): void {
  const colors = [RUST, rgb('#ffd95e'), rgb('#2c7f9c'), CREAM, rgb('#b08be0')];
  const steps = Math.abs(toX - fromX);
  const at = (step: number): readonly [number, number] => {
    const t = step / Math.max(1, steps);
    return [fromX + (toX - fromX) * t, fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * 9];
  };
  for (let step = 0; step < steps; step += 1) {
    const [x, y] = at(step);
    const [nextX, nextY] = at(step + 1);
    painting.stroke(x, y, nextX, nextY, 0.5, SLATE);
  }
  for (let step = 5; step < steps; step += 9) {
    const [x, y] = at(step);
    painting.poly(
      [
        [x - 2.6, y + 0.4],
        [x + 2.6, y + 0.4],
        [x, y + 6.4],
      ],
      colors[Math.floor(step / 9) % colors.length] ?? RUST,
    );
  }
}
