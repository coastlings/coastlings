import { createRandom } from '../../protocol/names.ts';
import { paintFoliage } from '../art/brush.ts';
import type { Pond } from '../art/buildings.ts';
import {
  isInPond,
  paintBoat,
  paintBunting,
  paintHut,
  paintLadder,
  paintPond,
} from '../art/buildings.ts';
import {
  paintBlanket,
  paintFlowers,
  paintGardenBed,
  paintMeadow,
  paintPath,
  paintSkyDome,
  paintTufts,
} from '../art/ground.ts';
import { mix, rgb } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Scene } from './types.ts';

/**
Schauplatz 2: eine weite Wiese im Binnenland mit großem Teich, Hütte und Bergen am Horizont.
*/

const HORIZON = 140;
const POND: Pond = { x: 230, y: 290, radiusX: 86, radiusY: 26 };

const MAIN_PATH = meander([
  [76, 228],
  [150, 238],
  [300, 246],
  [400, 282],
  [380, 359],
]);
const SIDE_PATH = meander([
  [300, 246],
  [460, 236],
  [590, 252],
]);

function edge(x: number): number {
  return 150 + 5 * Math.sin(x / 90) + 3 * Math.sin(x / 37 + 1);
}

function isOffLimits(x: number, y: number): boolean {
  return (
    isInPond(POND, x, y, 5) ||
    [...MAIN_PATH, ...SIDE_PATH].some(([px, py]) => Math.abs(px - x) < 20 && Math.abs(py - y) < 14)
  );
}

export const MEADOW_SCENE: Scene = {
  id: 'wiese',
  title: 'Wiese am Teich',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, HORIZON + 16);
    // Zwei Bergketten im Dunst, die hintere blasser.
    const range = (height: (x: number) => number): [number, number][] => {
      const points: [number, number][] = [[-2, surface.height]];
      for (let x = -2; x <= surface.width + 2; x += 3) {
        points.push([x, height(x)]);
      }
      points.push([surface.width + 2, surface.height]);
      return points;
    };
    surface.poly(
      range((x) => 60 + 24 * Math.sin(x / 76 + 1) + 12 * Math.sin(x / 26)),
      mix(theme.haze, theme.skyBottom, 0.5),
    );
    surface.poly(
      range((x) => 98 + 18 * Math.sin(x / 58 + 4) + 8 * Math.sin(x / 18 + 2)),
      theme.haze,
    );
    // Dunst im Tal.
    for (let band = 0; band < 10; band += 1) {
      surface.rect(
        0,
        HORIZON - 26 + band * 4,
        surface.width,
        4.4,
        theme.skyBottom,
        0.05 + band * 0.035,
      );
    }
  },
  paintLand(surface): void {
    // Ein Waldsaum vor der Wiese, getupft wie die Bäume im Vordergrund.
    const random = createRandom(31);
    const blobs = [];
    for (let x = -6; x < surface.width + 12; x += 11) {
      const radius = 11 + Math.floor(random() * 8);
      blobs.push({ x, y: Math.round(edge(x)) - radius + 6, radius });
    }
    paintFoliage(surface, {
      blobs,
      tones: [rgb('#173f40'), rgb('#255a48'), rgb('#3d7f50'), rgb('#74ad58'), rgb('#b4d670')],
      random,
      grain: 1.3,
    });
    paintMeadow(surface, { edge, seed: 44 });
    paintPath(surface, MAIN_PATH, 13);
    paintPath(surface, SIDE_PATH, 9);
    paintPond(surface, POND);
    paintBoat(surface, 204, 284);
    paintFlowers(surface, 15, edge, isOffLimits);
    paintTufts(surface, 65, edge, isOffLimits);
    paintHut(surface, 60, 226);
    paintLadder(surface, 132, 227, 40);
    paintBunting(surface, 122, 196, 252, 212);
    paintGardenBed(surface, 470, 300, 62, 14);
    paintGardenBed(surface, 470, 324, 62, 14);
    paintBlanket(surface, 520, 272);
  },
  fixtures: [
    { fixture: 'bench', x: 200, y: 250 },
    { fixture: 'bench', x: 590, y: 302 },
    { fixture: 'lantern', x: 252, y: 244 },
    { fixture: 'well', x: 152, y: 262 },
    { fixture: 'lantern', x: 446, y: 334 },
    { fixture: 'tree', x: 596, y: 260 },
    { fixture: 'tree', x: 30, y: 332 },
    { fixture: 'birch', x: 360, y: 232 },
    { fixture: 'crate', x: 550, y: 340 },
    { fixture: 'sign', x: 420, y: 346 },
    { fixture: 'stump', x: 90, y: 342 },
    { fixture: 'rock', x: 124, y: 352 },
    { fixture: 'stump', x: 620, y: 348 },
    { fixture: 'rock', x: 330, y: 326 },
    { fixture: 'bush', x: 16, y: 240 },
    { fixture: 'poplar', x: 470, y: 200 },
    { fixture: 'poplar', x: 494, y: 208 },
    { fixture: 'poplar', x: 20, y: 222 },
    { fixture: 'birch', x: 628, y: 330 },
    { fixture: 'bush', x: 630, y: 322 },
  ],
  places: {
    bench: [
      { x: 186, y: 250, facing: 1, seat: 5 },
      { x: 200, y: 250, facing: 1, seat: 5 },
      { x: 214, y: 250, facing: -1, seat: 5 },
      { x: 576, y: 302, facing: -1, seat: 5 },
      { x: 590, y: 302, facing: -1, seat: 5 },
      { x: 604, y: 302, facing: 1, seat: 5 },
    ],
    blanket: [
      { x: 492, y: 273, facing: 1 },
      { x: 550, y: 274, facing: -1 },
      { x: 522, y: 284, facing: -1 },
      { x: 534, y: 265, facing: -1 },
    ],
    tree: [
      { x: 566, y: 264, facing: -1 },
      { x: 624, y: 266, facing: -1 },
      { x: 56, y: 336, facing: 1 },
      { x: 334, y: 236, facing: 1 },
      { x: 386, y: 238, facing: -1 },
    ],
    bed: [
      { x: 484, y: 299, facing: 1 },
      { x: 518, y: 299, facing: -1 },
      { x: 484, y: 323, facing: 1 },
      { x: 518, y: 323, facing: -1 },
    ],
    // Hier gibt es keinen Turm: wer etwas ausführt, steigt die Leiter an der Hütte hinauf.
    tower: [{ x: 132, y: 228, facing: -1, climb: 30 }],
    house: [
      { x: 150, y: 230, facing: -1 },
      { x: 46, y: 230, facing: 1 },
      { x: 108, y: 231, facing: -1 },
      { x: 34, y: 236, facing: 1 },
    ],
    shore: [
      { x: 130, y: 296, facing: 1, water: { x: 166, y: 290 } },
      { x: 332, y: 292, facing: -1, water: { x: 296, y: 288 } },
      { x: 226, y: 328, facing: 1, water: { x: 246, y: 308 } },
      { x: 156, y: 318, facing: 1, water: { x: 186, y: 304 } },
      { x: 304, y: 318, facing: -1, water: { x: 276, y: 306 } },
    ],
    // Statt eines Zauns: der Waldrand, von dem aus man über die Wiese schaut.
    fence: [
      { x: 180, y: 176, facing: 1 },
      { x: 260, y: 174, facing: 1 },
      { x: 330, y: 172, facing: -1 },
      { x: 420, y: 176, facing: 1 },
      { x: 500, y: 174, facing: -1 },
      { x: 560, y: 178, facing: -1 },
      { x: 610, y: 180, facing: -1 },
    ],
    open: [
      { x: 120, y: 258, facing: 1 },
      { x: 60, y: 284, facing: 1 },
      { x: 350, y: 290, facing: 1 },
      { x: 340, y: 334, facing: -1 },
      { x: 440, y: 262, facing: -1 },
      { x: 430, y: 312, facing: 1 },
      { x: 566, y: 334, facing: -1 },
      { x: 300, y: 204, facing: 1 },
      { x: 400, y: 208, facing: -1 },
      { x: 200, y: 204, facing: 1 },
    ],
    front: [
      { x: 350, y: 353, facing: 1 },
      { x: 450, y: 354, facing: -1 },
      { x: 300, y: 352, facing: 1 },
      { x: 486, y: 355, facing: -1 },
      { x: 250, y: 354, facing: 1 },
    ],
    corner: [
      { x: 70, y: 344, facing: 1 },
      { x: 112, y: 348, facing: -1 },
      { x: 150, y: 354, facing: -1 },
      { x: 598, y: 352, facing: 1 },
      { x: 572, y: 356, facing: -1 },
    ],
  },
  door: { x: 76, y: 228 },
  strolls: [
    { left: 170, right: 620, top: 178, bottom: 212 },
    { left: 340, right: 450, top: 256, bottom: 330 },
    { left: 40, right: 130, top: 250, bottom: 290 },
  ],
  lamps: [
    { x: 252, y: 214, radius: 11, ground: 245 },
    { x: 446, y: 304, radius: 11, ground: 335 },
    { x: 102, y: 209, radius: 8, ground: 232 },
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
  ],
  chimneys: [{ x: 108, y: 164 }],
  landTop: (x) => edge(x) + 14,
  obstacles: [
    { left: 58, right: 128, top: 194, bottom: 227 },
    { left: 468, right: 534, top: 301, bottom: 315 },
    { left: 468, right: 534, top: 325, bottom: 339 },
  ],
  trails: [MAIN_PATH, SIDE_PATH].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 12, bottom: 56 },
  pond: POND,
};
