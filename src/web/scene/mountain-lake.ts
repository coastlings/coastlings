import { createRandom } from '../../protocol/names.ts';
import { paintBoat } from '../art/buildings.ts';
import {
  paintBlanket,
  paintFlowers,
  paintGardenBed,
  paintGlitter,
  paintMeadow,
  paintPath,
  paintSkyDome,
  paintTufts,
  paintWater,
  WHITE,
  WOOD_DARK,
} from '../art/ground.ts';
import type { Peak, Range } from '../art/scenery/mountain-lake.ts';
import {
  paintAlpineFlowers,
  paintAlpineHut,
  paintBoathouse,
  paintBoulder,
  paintConiferBelt,
  paintJetty,
  paintLakeShore,
  paintLookout,
  paintReeds,
  paintSplitFence,
  paintSpruce,
  paintSteppingStones,
  paintSummitCross,
  paintTrough,
  rangeShader,
  ridgeOf,
  softNoise,
} from '../art/scenery/mountain-lake.ts';
import type { Theme } from '../art/themes.ts';
import { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb, tinted } from '../gfx/surface.ts';
import { meander } from '../model/curve.ts';
import type { Spot } from '../model/geometry.ts';
import type { Scene } from './types.ts';

/**
Schauplatz 7: ein klarer Bergsee im Hochtal — hinten Schneegipfel und ein
bewaldeter Felsgrat mit Wasserfall, vorn die Alphütte, Steg und Bootshaus.
*/

const FAR_SHORE = 152;
const HUT = { left: 36, baseY: 262 } as const;
const JETTY = { x: 330, top: 184, width: 16 } as const;
const LOOKOUT = { x: 596, baseY: 262, height: 40 } as const;
const BOATHOUSE_LEFT = 258;
const BOAT = { x: 342, y: 202 } as const;
const WATERFALL_X = 548;

const FAR_PEAKS: readonly Peak[] = [
  { x: 30, y: 64, slope: 0.62 },
  { x: 150, y: 42, slope: 0.7 },
  { x: 255, y: 28, slope: 0.6 },
  { x: 365, y: 54, slope: 0.72 },
  { x: 452, y: 34, slope: 0.6 },
  { x: 575, y: 56, slope: 0.66 },
  { x: 660, y: 44, slope: 0.6 },
];
const NEAR_PEAKS: readonly Peak[] = [
  { x: -14, y: 94, slope: 0.55 },
  { x: 108, y: 104, slope: 0.6 },
  { x: 205, y: 88, slope: 0.72 },
  { x: 330, y: 114, slope: 0.5 },
  { x: 432, y: 98, slope: 0.62 },
  { x: 532, y: 82, slope: 0.85 },
  { x: 632, y: 92, slope: 0.6 },
];

const MAIN_PATH = meander([
  [54, 268],
  [74, 286],
  [140, 300],
  [226, 318],
  [284, 336],
  [300, 359],
]);
const SHORE_PATH = meander([
  [62, 270],
  [124, 264],
  [200, 264],
  [262, 252],
  [306, 244],
  [330, 236],
]);

function edge(x: number): number {
  return (
    220 + 12 * Math.exp(-(((x - 330) / 110) ** 2)) + 3 * Math.sin(x / 23) + 2 * Math.sin(x / 9 + 1)
  );
}

function isFenced(x: number): boolean {
  return x >= 404 && x <= 576;
}

/**
Steg, Bootshaus und Boot liegen im See, sind aber kein offenes Wasser.
*/
function isDry(x: number, y: number): boolean {
  return (
    (Math.abs(x - JETTY.x) <= 10 && y >= JETTY.top - 2) ||
    (x >= 254 && x <= 306 && y >= 188) ||
    (x >= BOAT.x - 2 && x <= BOAT.x + 24 && y >= BOAT.y - 2 && y <= BOAT.y + 11)
  );
}

function isOffLimits(x: number, y: number): boolean {
  const isNear = (path: readonly (readonly [number, number])[]): boolean =>
    path.some(([px, py]) => Math.abs(px - x) < 18 && Math.abs(py - y) < 12);
  return (
    isNear(MAIN_PATH) ||
    isNear(SHORE_PATH) ||
    (x > 460 && x < 540 && y > 268 && y < 322) ||
    (x > 276 && x < 326 && y > 294 && y < 312) ||
    (x < 124 && y < 276)
  );
}

function atShore(x: number, facing: 1 | -1): Spot {
  const waterX = x + facing * 36;
  return {
    x,
    y: Math.round(edge(x)) + 8,
    facing,
    water: { x: waterX, y: Math.round(edge(waterX)) - 8 },
  };
}

function atFence(x: number, facing: 1 | -1): Spot {
  return { x, y: Math.round(edge(x)) + 13, facing };
}

function tone(theme: Theme, hex: string, haze: number): Rgb {
  return mix(tinted(rgb(hex), theme.tint), theme.haze, haze);
}

function rangesFor(theme: Theme): readonly [Range, Range] {
  const far: Range = {
    peaks: FAR_PEAKS,
    base: FAR_SHORE,
    snow: 24,
    hazeAtFoot: 0.9,
    colors: {
      lit: tone(theme, '#d6d7e0', 0.34),
      shade: tone(theme, '#74809f', 0.36),
      snow: tone(theme, '#ffffff', 0.14),
      snowShade: tone(theme, '#c2d0ee', 0.26),
      haze: mix(theme.haze, theme.skyBottom, 0.5),
    },
  };
  const near: Range = {
    peaks: NEAR_PEAKS,
    base: FAR_SHORE,
    snow: 7,
    hazeAtFoot: 0.45,
    colors: {
      lit: tone(theme, '#b4a796', 0.2),
      shade: tone(theme, '#566079', 0.22),
      snow: tone(theme, '#f7f8fb', 0.08),
      snowShade: tone(theme, '#b6c4e0', 0.18),
      haze: theme.haze,
    },
  };
  return [far, near];
}

/**
Streicht mit vielen weichen Tupfern in den Farben, die dort liegen, über die Berge — das nimmt ihnen das Glatte.
*/
function brushOver(
  painting: Painting,
  shade: (x: number, y: number) => Rgb | null,
  bottom: number,
  count: number,
): void {
  const random = createRandom(count);
  for (let index = 0; index < count; index += 1) {
    const x = random() * painting.width;
    const y = random() * bottom;
    const color = shade(x + (random() - 0.5) * 3, y - random() * 2.5);
    if (color === null || shade(x, y) === null) {
      continue;
    }
    const size = 0.7 + random() * 1.3;
    painting.ellipse(x, y, size * 1.3, size * 0.8, color, 0.55, 0.6);
  }
}

/**
Ein Wasserfall, der über eine Felswand in den See stürzt; unten steigt Gischt auf.
*/
function paintWaterfall(
  painting: Painting,
  x: number,
  span: { readonly top: number; readonly bottom: number },
  colors: { readonly water: Rgb; readonly rock: Rgb },
): void {
  const { top, bottom } = span;
  const random = createRandom(Math.round(x));
  painting.ellipse(x, (top + bottom) / 2, 7, (bottom - top) / 2 + 2, colors.rock, 0.55, 0.7);
  for (let strand = 0; strand < 26; strand += 1) {
    const offset = (random() - 0.5) * 4;
    for (let y = top + random() * 6; y < bottom; y += 1.6) {
      const t = (y - top) / (bottom - top);
      const sway = offset * (1 + t * 0.9) + Math.sin(y / 5 + strand) * 0.4;
      painting.dab(x + sway, y, 0.55 + t * 0.4, colors.water, 0.18 + random() * 0.3, 0.7);
    }
  }
  painting.stroke(x - 0.6, top, x - 0.9, bottom, 0.9, WHITE, { alpha: 0.45, softness: 0.8 });
  for (let puff = 0; puff < 16; puff += 1) {
    const size = 3 + random() * 5;
    const puffX = x + (random() - 0.5) * 18;
    const puffY = bottom - random() * 7;
    painting.ellipse(puffX, puffY, size, size * 0.5, colors.water, 0.16 + random() * 0.14, 1);
  }
}

/**
Die Spiegelung: alles oberhalb der Uferlinie, gespiegelt, leicht gewellt und ins Wasser getönt.
*/
function reflectionOf(source: Painting, axis: number, water: Rgb, amount: number): Painting {
  const mirror = new Painting(source.width, source.height, source.scale);
  const axisRow = Math.round(axis * source.scale);
  const width = source.pixelWidth;
  const data = source.data;
  for (let row = axisRow; row < Math.min(source.pixelHeight, 2 * axisRow); row += 1) {
    const from = 2 * axisRow - row - 1;
    const shift = Math.round(Math.sin(row * 0.7) * source.scale * 0.7);
    for (let column = 0; column < width; column += 1) {
      const at = (from * width + Math.min(width - 1, Math.max(0, column + shift))) * 4;
      const target = (row * width + column) * 4;
      const color = mix([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0], water, amount);
      mirror.data.set([...color, data[at + 3] ?? 0], target);
    }
  }
  return mirror;
}

function forestTop(x: number): number {
  if (x > WATERFALL_X - 22 && x < WATERFALL_X + 18) {
    return FAR_SHORE + 10;
  }
  const rise = 6 + 46 * softNoise(x / 34, 5) ** 1.6 + 8 * softNoise(x / 9, 2);
  return Math.max(ridgeOf(NEAR_PEAKS, x) + 8, FAR_SHORE - rise);
}

/**
Der Hintergrund über dem See: Schneegipfel, Felsgrat mit Geröll und Wald, der Wasserfall.
*/
function paintMountains(back: Painting, theme: Theme): void {
  const [far, near] = rangesFor(theme);
  const farShade = rangeShader(far);
  const nearShade = rangeShader(near);
  const shade = (x: number, y: number): Rgb | null => nearShade(x, y) ?? farShade(x, y);
  back.fill(shade);
  brushOver(back, shade, FAR_SHORE, 26_000);
  const random = createRandom(73);
  // Geröllfelder unter den Rinnen, hell im Licht.
  for (const fanX of [178, 300, 412, 470]) {
    const top = ridgeOf(NEAR_PEAKS, fanX) + 10;
    for (let stone = 0; stone < 160; stone += 1) {
      const t = Math.sqrt(random());
      const x = fanX + (random() - 0.5) * t * 34;
      const y = top + t * (forestTop(x) - top + 4);
      back.dab(
        x,
        y,
        0.4 + random() * 0.5,
        mix(near.colors.lit, near.colors.snow, random() * 0.6),
        0.6,
        0.5,
      );
    }
  }
  // Ein Dunstschleier vor den fernen Gipfeln, ehe der nahe Grat beginnt.
  for (let index = 0; index < 9; index += 1) {
    back.ellipse(
      random() * 640,
      118 + random() * 18,
      40 + random() * 50,
      3 + random() * 3,
      theme.skyBottom,
      0.16,
      1,
    );
  }
  paintConiferBelt(back, forestTop, FAR_SHORE, [
    tone(theme, '#10302c', 0.2),
    tone(theme, '#1d4a3b', 0.24),
    tone(theme, '#2f6744', 0.26),
    tone(theme, '#5c9150', 0.3),
    tone(theme, '#a3c46a', 0.3),
  ]);
  const lip = ridgeOf(NEAR_PEAKS, WATERFALL_X) + 5;
  paintWaterfall(
    back,
    WATERFALL_X,
    { top: lip, bottom: FAR_SHORE + 1 },
    {
      water: tone(theme, '#f4fbff', 0.12),
      rock: tone(theme, '#3e4458', 0.2),
    },
  );
  back.blur(0.35);
}

function paintLake(surface: Painting, back: Painting, theme: Theme): void {
  paintWater(surface, theme, FAR_SHORE, 250, 7);
  const mirror = reflectionOf(
    back,
    FAR_SHORE + 0.4,
    mix(theme.waterFar, theme.waterNear, 0.55),
    0.42,
  );
  mirror.blur(0.7);
  surface.paste(mirror, 0, 0, { alpha: 0.78 });
  const random = createRandom(19);
  // Feine Kräuselung bricht die Spiegelung, nach vorn kräftiger.
  for (let index = 0; index < 420; index += 1) {
    const t = random();
    const y = FAR_SHORE + 2 + t * 86;
    const x = random() * 640;
    const length = 3 + random() * (4 + t * 14);
    const isLit = random() < 0.55;
    surface.stroke(
      x,
      y,
      x + length,
      y,
      0.35 + t * 0.4,
      isLit ? theme.waterGlint : theme.waterNear,
      {
        alpha: isLit ? 0.1 + t * 0.12 : 0.18,
        softness: 0.7,
      },
    );
  }
  // Das ferne Ufer: ein dunkler, unruhiger Saum mit hellen Kiesbänken davor.
  const bank = tone(theme, '#173a33', 0.3);
  const gravel = tone(theme, '#cfc6ad', 0.3);
  for (let x = 0; x < 640; x += 1) {
    const rise = 0.6 + 2.2 * softNoise(x / 13, 7);
    surface.stroke(x, FAR_SHORE + 0.6, x, FAR_SHORE - rise, 1.1, bank, { alpha: 0.85 });
    if (softNoise(x / 21, 9) > 0.62) {
      surface.dab(x, FAR_SHORE + 0.3, 0.9, gravel, 0.6, 0.6);
    }
  }
  surface.rect(0, FAR_SHORE + 1, 640, 0.5, theme.waterGlint, 0.25);
  paintGlitter(surface, theme, FAR_SHORE + 1, 236);
}

function paintShoreDetails(surface: Painting): void {
  paintLakeShore(surface, edge);
  for (const [x, count] of [
    [130, 9],
    [150, 6],
    [226, 7],
    [372, 8],
    [396, 6],
  ] as const) {
    paintReeds(surface, x, edge(x) + 2, count);
  }
  for (const [x, size] of [
    [178, 4],
    [250, 5],
    [314, 3.6],
    [386, 4.6],
    [470, 3.4],
  ] as const) {
    paintBoulder(surface, x, edge(x) + 2, size);
  }
}

function paintBuildings(surface: Painting): void {
  paintJetty(surface, JETTY.x, { top: JETTY.top, bottom: edge(JETTY.x) + 3 }, JETTY.width);
  paintBoat(surface, BOAT.x, BOAT.y);
  surface.stroke(BOAT.x + 1, BOAT.y + 1, JETTY.x + 7, BOAT.y - 4, 0.4, WOOD_DARK, { alpha: 0.8 });
  paintBoathouse(surface, BOATHOUSE_LEFT, Math.round(edge(BOATHOUSE_LEFT + 20)) + 1);
  paintSplitFence(surface, 404, 576, (x) => edge(x) + 8);
  paintSplitFence(surface, 464, 536, () => 280);
  paintGardenBed(surface, 472, 284, 54, 12);
  paintGardenBed(surface, 472, 306, 54, 12);
  paintBlanket(surface, 300, 304);
  paintTrough(surface, 6, 290);
  paintAlpineHut(surface, HUT.left, HUT.baseY);
  paintLookout(surface, LOOKOUT.x, LOOKOUT.baseY, LOOKOUT.height);
  paintSpruce(surface, 238, 238, 52);
  paintSpruce(surface, 10, 252, 68);
  paintSpruce(surface, 628, 254, 62);
  paintBoulder(surface, 380, 334, 13);
  paintSummitCross(surface, 377, 320);
}

export const MOUNTAIN_LAKE_SCENE: Scene = {
  id: 'bergsee',
  title: 'Bergsee',
  paintSky(surface, theme): void {
    paintSkyDome(surface, theme, FAR_SHORE);
    const back = new Painting(surface.width, surface.height, surface.scale);
    paintMountains(back, theme);
    surface.paste(back, 0, 0);
    paintLake(surface, back, theme);
  },
  paintLand(surface): void {
    paintMeadow(surface, { edge, seed: 57 });
    paintShoreDetails(surface);
    paintPath(surface, MAIN_PATH, 12);
    paintPath(surface, SHORE_PATH, 9);
    paintSteppingStones(surface, MAIN_PATH);
    paintSteppingStones(surface, SHORE_PATH);
    paintFlowers(surface, 23, edge, isOffLimits);
    paintAlpineFlowers(surface, edge, isOffLimits);
    paintTufts(surface, 47, edge, isOffLimits);
    paintBuildings(surface);
  },
  fixtures: [
    { fixture: 'bench', x: 200, y: 252 },
    { fixture: 'bench', x: 420, y: 296 },
    { fixture: 'lantern', x: 146, y: 276 },
    { fixture: 'lantern', x: 348, y: 246 },
    { fixture: 'sign', x: 420, y: 346 },
    { fixture: 'tree', x: 28, y: 352 },
    { fixture: 'tree', x: 630, y: 354 },
    { fixture: 'poplar', x: 140, y: 244 },
    { fixture: 'poplar', x: 160, y: 254 },
    { fixture: 'birch', x: 250, y: 352 },
    { fixture: 'rock', x: 360, y: 262 },
    { fixture: 'rock', x: 560, y: 330 },
    { fixture: 'rock', x: 120, y: 344 },
    { fixture: 'rock', x: 452, y: 248 },
    { fixture: 'stump', x: 200, y: 296 },
    { fixture: 'stump', x: 580, y: 336 },
    { fixture: 'stump', x: 540, y: 256 },
    { fixture: 'bush', x: 16, y: 326 },
    { fixture: 'crate', x: 544, y: 304 },
  ],
  places: {
    bench: [
      { x: 186, y: 252, facing: 1, seat: 5 },
      { x: 200, y: 252, facing: 1, seat: 5 },
      { x: 214, y: 252, facing: -1, seat: 5 },
      { x: 406, y: 296, facing: -1, seat: 5 },
      { x: 420, y: 296, facing: -1, seat: 5 },
      { x: 434, y: 296, facing: 1, seat: 5 },
    ],
    blanket: [
      { x: 272, y: 305, facing: 1 },
      { x: 330, y: 306, facing: -1 },
      { x: 302, y: 316, facing: -1 },
      { x: 314, y: 297, facing: -1 },
    ],
    tree: [
      { x: 124, y: 250, facing: 1 },
      { x: 176, y: 262, facing: -1 },
      { x: 46, y: 350, facing: 1 },
      { x: 234, y: 350, facing: 1 },
      { x: 604, y: 352, facing: 1 },
    ],
    bed: [
      { x: 486, y: 283, facing: 1 },
      { x: 514, y: 283, facing: -1 },
      { x: 486, y: 305, facing: 1 },
      { x: 514, y: 305, facing: -1 },
    ],
    // Wer etwas ausführt, steigt die Leiter zum Hochsitz hinauf und hält Ausschau.
    tower: [{ x: LOOKOUT.x, y: LOOKOUT.baseY + 2, facing: -1, climb: LOOKOUT.height - 2 }],
    house: [
      { x: 90, y: 268, facing: -1 },
      { x: 40, y: 268, facing: 1 },
      { x: 112, y: 272, facing: -1 },
      { x: 74, y: 274, facing: 1 },
    ],
    shore: [
      { x: JETTY.x, y: 192, facing: 1, water: { x: 356, y: 186 } },
      { x: JETTY.x, y: 208, facing: -1, water: { x: 312, y: 196 } },
      atShore(160, 1),
      atShore(210, -1),
      atShore(380, -1),
      atShore(395, 1),
    ],
    // Am Scherenzaun über dem Ufer schaut man auf den See.
    fence: [
      atFence(424, -1),
      atFence(440, 1),
      atFence(460, -1),
      atFence(480, 1),
      atFence(500, -1),
      atFence(520, 1),
    ],
    open: [
      { x: 190, y: 282, facing: 1 },
      { x: 250, y: 282, facing: -1 },
      { x: 360, y: 290, facing: 1 },
      { x: 440, y: 318, facing: -1 },
      { x: 450, y: 330, facing: 1 },
      { x: 566, y: 292, facing: -1 },
      { x: 600, y: 276, facing: -1 },
      { x: 470, y: 258, facing: 1 },
      { x: 150, y: 320, facing: 1 },
      { x: 100, y: 300, facing: -1 },
    ],
    front: [
      { x: 300, y: 353, facing: 1 },
      { x: 360, y: 354, facing: -1 },
      { x: 330, y: 352, facing: 1 },
      { x: 400, y: 355, facing: -1 },
      { x: 450, y: 354, facing: 1 },
    ],
    corner: [
      { x: 70, y: 346, facing: 1 },
      { x: 108, y: 350, facing: -1 },
      { x: 150, y: 355, facing: 1 },
      { x: 586, y: 354, facing: 1 },
      { x: 560, y: 357, facing: -1 },
    ],
  },
  door: { x: 54, y: 265 },
  strolls: [
    { left: 130, right: 420, top: 262, bottom: 292 },
    { left: 300, right: 590, top: 322, bottom: 346 },
    { left: 400, right: 570, top: 244, bottom: 268 },
  ],
  lamps: [
    { x: 146, y: 246, radius: 11, ground: 277 },
    { x: 348, y: 216, radius: 11, ground: 247 },
    { x: 76, y: 240, radius: 7, ground: 264 },
    { x: 94, y: 240, radius: 7, ground: 264 },
    { x: 54, y: 223, radius: 6 },
    { x: 73, y: 223, radius: 6 },
    { x: 92, y: 223, radius: 6 },
  ],
  waters: [
    {
      area: { left: 0, right: 640, top: FAR_SHORE + 1, bottom: 240 },
      contains: (x, y) => y >= FAR_SHORE + 2 && y < edge(x) - 2 && !isDry(x, y),
    },
  ],
  chimneys: [{ x: 87, y: 188 }],
  landTop: (x) => {
    if (Math.abs(x - JETTY.x) <= 8) {
      return JETTY.top + 4;
    }
    return edge(x) + (isFenced(x) ? 9 : 4);
  },
  obstacles: [
    { left: 22, right: 122, top: 206, bottom: 262 },
    { left: 4, right: 34, top: 276, bottom: 292 },
    { left: 252, right: 308, top: 222, bottom: 239 },
    { left: 0, right: 26, top: 200, bottom: 252 },
    { left: 612, right: 640, top: 200, bottom: 254 },
    { left: 222, right: 254, top: 210, bottom: 240 },
    { left: 576, right: 616, top: 220, bottom: 261 },
    { left: 462, right: 538, top: 270, bottom: 280 },
    { left: 470, right: 528, top: 285, bottom: 297 },
    { left: 470, right: 528, top: 307, bottom: 319 },
    { left: 364, right: 396, top: 304, bottom: 334 },
  ],
  trails: [MAIN_PATH, SHORE_PATH].map((trail) => trail.map(([x, y]) => ({ x, y }))),
  cloudBand: { top: 12, bottom: 44 },
  sail: { y: 172 },
  sea: { left: 0, right: 640, top: 156, bottom: 180 },
  isLake: true,
};
