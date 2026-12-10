import { createRandom } from '../../protocol/names.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { LEAF_TONES, paintFoliage } from './brush.ts';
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
const SUNLIT: Rgb = rgb('#fff3d6');
const POND = rgb('#5cb2be');
const POND_SHALLOW = rgb('#8fd0ce');
const POND_DEEP = rgb('#246e8e');
const HUT_ROOF = rgb('#5f8f52');

/**
Belebt eine Fläche mit kurzen Pinselstrichen in Hell und Dunkel.
*/
export function paintTexture(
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
export function paintIvy(
  painting: Painting,
  x: number,
  baseY: number,
  height: number,
  seed: number,
): void {
  const random = createRandom(seed);
  const blobs = [];
  for (let rise = 0; rise < height; rise += 3.4) {
    const t = rise / height;
    blobs.push({
      x: x + (random() - 0.5) * (8 - t * 4),
      y: baseY - rise,
      radius: 4.6 * (1 - t) + 1.6,
    });
  }
  paintFoliage(painting, { blobs, tones: LEAF_TONES, random, density: 1.3, grain: 0.7 });
}

/**
Ein Fenster mit tiefem Rahmen, warmem Innenlicht und zartem Scheibenglanz.
*/
function windowPane(painting: Painting, x: number, y: number, width: number, height: number): void {
  painting.rect(x - 1, y - 1, width + 2, height + 2, SLATE);
  painting.rect(x - 0.9, y + height + 0.3, width + 1.8, 0.9, SUNLIT, 0.45);
  painting.rect(x, y, width, height, mix(LAMP, rgb('#f4a64a'), 0.25));
  painting.rect(x, y, width, height * 0.42, WHITE, 0.28);
  painting.ellipse(
    x + width * 0.35,
    y + height * 0.65,
    width * 0.45,
    height * 0.38,
    SUNLIT,
    0.35,
    0.9,
  );
  painting.rect(x, y, width, 1, COOL, 0.28);
  painting.rect(x + width / 2 - 0.3, y, 0.6, height, SLATE);
  painting.rect(x, y + height * 0.48, width, 0.55, SLATE, 0.85);
}

function door(painting: Painting, x: number, baseY: number, width: number, height: number): void {
  painting.ellipse(x + width / 2, baseY + 1.2, width * 0.72, 1.5, rgb('#b6afa4'), 0.95, 0.35);
  painting.rect(x - 1.1, baseY - height - 1.1, width + 2.2, height + 2.1, WOOD_DARK);
  painting.ellipse(x + width / 2, baseY - height, width / 2 + 1.1, 3.1, WOOD_DARK, 1, 0.2);
  painting.rect(x, baseY - height, width, height + 1, DOOR);
  painting.ellipse(x + width / 2, baseY - height, width / 2, 2.3, DOOR, 1, 0.2);
  painting.rect(x, baseY - height, width * 0.25, height, WOOD_LIGHT, 0.22);
  painting.rect(x + width * 0.65, baseY - height, width * 0.35, height, COOL, 0.16);
  for (const offset of [0.33, 0.66]) {
    painting.rect(
      x + width * offset - 0.2,
      baseY - height + 0.5,
      0.45,
      height - 0.5,
      WOOD_DARK,
      0.42,
    );
  }
  painting.dab(x + width - 2.3, baseY - height * 0.46, 0.85, LAMP);
  painting.dab(x + width - 2.5, baseY - height * 0.48, 0.35, WHITE, 0.75);
}

/**
Ziegelreihen: geschuppte Dachpfannen in warmen und dunkleren Tönen.
*/
function tiles(
  painting: Painting,
  left: number,
  right: number,
  top: number,
  bottom: number,
  slope: number,
): void {
  const random = createRandom(Math.round(left * 13 + top));
  for (let y = top + 1.6; y < bottom; y += 2.8) {
    const inset = (bottom - y) * slope;
    const stagger = (y - top) % 5.6 < 2.8 ? 0 : 2.3;
    for (let x = left + inset + stagger; x < right - inset - 2; x += 4.6) {
      const shade = (x - left) / Math.max(1, right - left);
      const tone = mix(
        random() < 0.55 ? RUST_LIGHT : RUST,
        RUST_DARK,
        Math.max(0, shade - 0.45) * 0.85 + random() * 0.15,
      );
      painting.ellipse(x + 1.5, y, 2.1, 1.05, tone, 0.72, 0.45);
      painting.stroke(x, y - 0.4, x + 2.4, y - 0.4, 0.45, SUNLIT, {
        alpha: 0.28 * (1 - shade * 0.7),
        softness: 0.6,
      });
    }
  }
}

function paintChimney(painting: Painting, left: number, baseY: number): void {
  painting.rect(left, baseY - 59, 8.2, 20, rgb('#b9a79f'));
  painting.rect(left, baseY - 59, 2.2, 20, SUNLIT, 0.22);
  painting.rect(left + 5.2, baseY - 59, 3, 20, COOL, 0.24);
  for (let y = baseY - 56; y < baseY - 42; y += 3) {
    painting.stroke(left + 0.4, y, left + 7.8, y, 0.35, COOL, { alpha: 0.18, softness: 0.5 });
  }
  painting.rect(left - 1.5, baseY - 61.2, 11.2, 3, SLATE);
  painting.rect(left - 1.5, baseY - 61.2, 11.2, 0.8, SUNLIT, 0.25);
}

/**
Wand, Dach und Schornstein eines kleinen Hauses mit weichem Lichtverlauf statt harter Schattenkante.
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
  paintShadow(painting, left + width * 0.92, baseY + 4, width * 0.64, 8.5);
  paintChimney(painting, left + width * 0.7, baseY);
  const steps = Math.max(12, Math.round(width / 2));
  const slice = width / steps;
  for (let step = 0; step < steps; step += 1) {
    const t = step / (steps - 1);
    const sunlit = mix(wall, SUNLIT, Math.max(0, 0.35 - t) * 0.45);
    const color = mix(sunlit, COOL, t * t * 0.24);
    painting.rect(left + step * slice, baseY - 30, slice + 0.3, 31, color);
  }
  painting.poly(
    [
      [left - 6, baseY - 30],
      [left + width + 6, baseY - 30],
      [left + width - 13, baseY - 50],
      [left + 13, baseY - 50],
    ],
    roof,
  );
  // Sanfter Schattenverlauf zur rechten Dachseite.
  for (let band = 0; band < 6; band += 1) {
    const shift = band * 0.07;
    painting.poly(
      [
        [left + width * (0.48 + shift), baseY - 30],
        [left + width + 6, baseY - 30],
        [left + width - 13, baseY - 50],
        [left + width * (0.4 + shift), baseY - 50],
      ],
      roofShade,
      0.13,
    );
  }
  painting.rect(left - 6, baseY - 30.8, width + 12, 1.4, roofShade);
  painting.stroke(left - 5.5, baseY - 30.8, left + width * 0.6, baseY - 30.8, 0.55, SUNLIT, {
    alpha: 0.25,
    softness: 0.7,
  });
  // Weicher Traufschatten auf der Wand und warmes Licht am First.
  painting.rect(left, baseY - 29.4, width, 3.2, COOL, 0.24);
  painting.rect(left, baseY - 29.4, width, 1.2, COOL, 0.16);
  painting.stroke(left + 12.5, baseY - 50, left + width - 12.5, baseY - 50, 1.6, roofShade, {
    alpha: 0.65,
    softness: 0.4,
  });
  painting.stroke(left + 13, baseY - 50.3, left + width - 13, baseY - 50.3, 0.9, SUNLIT, {
    alpha: 0.42,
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
  paintTexture(painting, left, baseY - 30, 66, 30, 6, 50);
  door(painting, left + 9, baseY, 12, 21);
  for (const windowX of [30, 48]) {
    windowPane(painting, left + windowX, baseY - 23, 12, 10);
    painting.rect(left + windowX - 1.5, baseY - 11.6, 15, 2.3, WOOD);
    painting.rect(left + windowX - 1.5, baseY - 11.6, 15, 0.7, WOOD_LIGHT);
    for (let flower = 0; flower < 6; flower += 1) {
      const fx = left + windowX + flower * 2.3;
      painting.dab(fx, baseY - 12.1, 1.35, GRASS_DARK, 0.9, 0.45);
      painting.dab(
        fx + (flower % 2 === 0 ? -0.3 : 0.3),
        baseY - 12.9,
        1.05,
        rgb(flower % 2 === 0 ? '#f6b6d0' : '#ffd95e'),
        1,
        0.4,
      );
      painting.dab(fx - 0.3, baseY - 13.1, 0.4, WHITE, 0.65, 0.6);
    }
  }
  for (const windowX of [30, 48]) {
    for (const sx of [left + windowX - 3.5, left + windowX + 13.1]) {
      painting.rect(sx, baseY - 23.6, 2.5, 11.2, rgb('#2c7f9c'));
      painting.rect(sx, baseY - 23.6, 0.6, 11.2, rgb('#5ca8be'), 0.65);
      for (let slat = 2; slat < 10; slat += 2.2) {
        painting.rect(sx + 0.3, baseY - 23.6 + slat, 1.9, 0.45, COOL, 0.35);
      }
    }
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
  paintIvy(painting, left + 63, baseY, 27, 10);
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
  paintTexture(painting, left, baseY - 30, 62, 30, 7, 60);
  door(painting, left + 9, baseY, 13, 22);
  windowPane(painting, left + 35, baseY - 23, 14, 10);
  painting.ellipse(left + 31, baseY + 1.5, 37, 2, GRASS_DEEP, 0.7, 0.8);
  paintIvy(painting, left + 2, baseY, 22, 11);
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

function paintPondReeds(painting: Painting, pond: Pond): void {
  const { x, y, radiusX, radiusY } = pond;
  const tufts: readonly (readonly [number, number, number, number])[] = [
    [-0.9, -0.05, 13, -1.6],
    [-0.84, 0.08, 16, -0.8],
    [-0.77, 0.14, 12, 0.4],
    [0.78, 0.1, 13, -0.5],
    [0.85, -0.02, 16.5, 1.1],
    [0.91, 0.08, 11.5, 1.8],
  ];
  for (const [dx, dy, height, bend] of tufts) {
    const baseX = x + dx * radiusX;
    const baseY = y + dy * radiusY + 2;
    const midX = baseX + bend * 0.4;
    const midY = baseY - height * 0.55;
    const tipX = baseX + bend;
    const tipY = baseY - height;
    painting.stroke(baseX, baseY, midX, midY, 0.85, GRASS_DEEP, { alpha: 0.95, softness: 0.4 });
    painting.stroke(midX, midY, tipX, tipY, 0.65, GRASS_DARK, { alpha: 0.92, softness: 0.45 });
    if (height <= 12.5) {
      continue;
    }
    painting.stroke(
      tipX - bend * 0.15,
      tipY + 1.5,
      tipX + bend * 0.08,
      tipY - 3.2,
      1.65,
      WOOD_DARK,
      { alpha: 0.96, softness: 0.35 },
    );
    painting.stroke(
      tipX - bend * 0.18 - 0.3,
      tipY + 1.2,
      tipX + bend * 0.02 - 0.3,
      tipY - 2.6,
      0.55,
      WOOD_LIGHT,
      { alpha: 0.45, softness: 0.6 },
    );
  }
}

/**
Ein Teich mit moosigem Sandufer, weichen Wellenringen, Seerosen und geschwungenem Schilf.
*/
export function paintPond(painting: Painting, pond: Pond): void {
  const { x, y, radiusX, radiusY } = pond;
  const random = createRandom(Math.round(x * 11 + y));
  painting.ellipse(x, y + 0.8, radiusX + 6.5, radiusY + 5.2, GRASS_DEEP, 0.5, 0.72);
  painting.ellipse(x, y, radiusX + 3.4, radiusY + 2.8, SAND, 0.96, 0.38);
  painting.ellipse(
    x - radiusX * 0.1,
    y + radiusY * 0.14,
    radiusX + 1.8,
    radiusY + 1.4,
    GRASS_DARK,
    0.32,
    0.85,
  );
  painting.ellipse(x, y, radiusX, radiusY, POND_SHALLOW, 1, 0.18);
  painting.ellipse(x, y + radiusY * 0.02, radiusX * 0.93, radiusY * 0.88, POND, 0.95, 0.42);
  painting.ellipse(x, y - radiusY * 0.1, radiusX * 0.8, radiusY * 0.68, POND_DEEP, 0.88, 0.78);
  painting.ellipse(
    x + radiusX * 0.18,
    y - radiusY * 0.42,
    radiusX * 0.52,
    radiusY * 0.24,
    rgb('#c9ecf2'),
    0.34,
    1,
  );
  painting.ellipse(
    x - radiusX * 0.28,
    y + radiusY * 0.38,
    radiusX * 0.42,
    radiusY * 0.16,
    SUNLIT,
    0.22,
    1,
  );
  // Weiche, ineinanderliegende Ringe auf dem Wasser statt gepunkteter Kreise.
  for (const [dx, dy, size] of [
    [-0.25, 0.12, 0.22],
    [0.42, 0.22, 0.14],
    [0.06, -0.28, 0.12],
  ] as const) {
    const cx = x + dx * radiusX;
    const cy = y + dy * radiusY;
    const rx = radiusX * size;
    const ry = radiusY * size * 0.72;
    for (let step = 0; step < 32; step += 1) {
      const a0 = (step / 32) * Math.PI * 2;
      const a1 = ((step + 1) / 32) * Math.PI * 2;
      painting.stroke(
        cx + Math.cos(a0) * rx,
        cy + Math.sin(a0) * ry,
        cx + Math.cos(a1) * rx,
        cy + Math.sin(a1) * ry,
        0.42,
        WHITE,
        { alpha: 0.22, softness: 0.85 },
      );
    }
  }
  // Uferkiesel am sonnigen Rand.
  for (let pebble = 0; pebble < 7; pebble += 1) {
    const angle = 0.25 + random() * 2.5;
    const px = x + Math.cos(angle) * (radiusX + 1.5);
    const py = y + Math.sin(angle) * (radiusY + 1.2);
    const size = 1 + random() * 1.1;
    painting.ellipse(px, py, size * 1.2, size * 0.75, rgb('#9097a4'), 0.9, 0.35);
    painting.ellipse(px - size * 0.3, py - size * 0.2, size * 0.5, size * 0.28, WHITE, 0.55, 0.7);
  }
  for (const [dx, dy, hasBloom] of [
    [-0.4, -0.3, true],
    [0.3, 0.35, true],
    [0.55, -0.25, false],
    [-0.1, 0.45, true],
    [-0.5, 0.18, false],
  ] as const) {
    const padX = x + dx * radiusX;
    const padY = y + dy * radiusY;
    painting.ellipse(padX + 0.7, padY + 0.8, 3.6, 1.5, POND_DEEP, 0.45, 0.8);
    painting.ellipse(padX, padY, 3.4, 1.5, rgb('#558d4d'), 1, 0.3);
    painting.ellipse(padX - 0.6, padY - 0.3, 1.9, 0.75, GRASS_LIGHT, 0.82, 0.6);
    if (!hasBloom) {
      continue;
    }
    painting.dab(padX + 0.7, padY - 0.8, 1.1, rgb('#f6b6d0'), 1, 0.4);
    painting.dab(padX + 0.5, padY - 1, 0.5, SUNLIT, 0.85, 0.6);
  }
  paintPondReeds(painting, pond);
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
