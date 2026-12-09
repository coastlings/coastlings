import { createRandom } from '../../protocol/names.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import type { Theme } from './themes.ts';

/**
Was weit weg liegt: klein, blass und blaustichig, ohne Kanten — Luftperspektive. Ein Dorf am
Horizont besteht aus ein paar Tupfern Wand und Dach, nachts mit winzigen warmen Fenstern.
*/

const WALLS = ['#f3e6c2', '#f0d2b0', '#e8e2d4', '#f6dcb8'].map((hex) => rgb(hex));
const ROOFS = ['#c9643d', '#9a4a3a', '#4f5f7d', '#b5553a'].map((hex) => rgb(hex));
const TREE = rgb('#2f5e4a');
const WINDOW = rgb('#ffd27a');

/**
Wie eine Farbe in der Ferne aussieht: im Dunst verblasst und im Licht der Tageszeit.
*/
function faded(theme: Theme, color: Rgb, distance: number): Rgb {
  const hazy = mix(color, theme.haze, distance);
  return [
    Math.round(hazy[0] * theme.tint[0]),
    Math.round(hazy[1] * theme.tint[1]),
    Math.round(hazy[2] * theme.tint[2]),
  ];
}

export interface FarVillage {
  readonly left: number;
  readonly right: number;
  readonly ground: number;
  readonly seed: number;
  /**
  Wo ein Kirchturm steht, wenn das Dorf einen hat.
  */
  readonly spire?: number;
}

function paintHouse(
  painting: Painting,
  theme: Theme,
  x: number,
  ground: number,
  random: () => number,
): void {
  const width = 5 + random() * 3.5;
  const height = 2.4 + random() * 1.6;
  const rise = 1.5 + random() * 1;
  const hip = random() < 0.4 ? 1.4 : 0;
  const wall = faded(theme, WALLS[Math.floor(random() * WALLS.length)] ?? WALLS[0] ?? WINDOW, 0.6);
  const roof = faded(theme, ROOFS[Math.floor(random() * ROOFS.length)] ?? ROOFS[0] ?? WINDOW, 0.55);
  painting.rect(x, ground - height, width, height + 1, wall, 0.95);
  painting.rect(x + width * 0.62, ground - height, width * 0.38, height + 1, theme.haze, 0.35);
  painting.poly(
    [
      [x - 0.5, ground - height + 0.2],
      [x + width + 0.5, ground - height + 0.2],
      [x + width / 2 + hip, ground - height - rise],
      [x + width / 2 - hip, ground - height - rise],
    ],
    roof,
    0.95,
  );
  if (theme.lamps > 0 && random() < 0.7) {
    painting.dab(
      x + width * (0.25 + random() * 0.4),
      ground - height * 0.45,
      0.45,
      WINDOW,
      theme.lamps,
      0.5,
    );
  }
}

function paintSpire(painting: Painting, theme: Theme, x: number, ground: number): void {
  const wall = faded(theme, WALLS[2] ?? WINDOW, 0.5);
  const roof = faded(theme, ROOFS[2] ?? WINDOW, 0.45);
  painting.rect(x - 1.5, ground - 13, 3, 14, wall, 0.95);
  painting.rect(x + 0.4, ground - 13, 1.1, 14, theme.haze, 0.35);
  painting.poly(
    [
      [x - 2, ground - 13],
      [x + 2, ground - 13],
      [x, ground - 21],
    ],
    roof,
    0.95,
  );
  painting.dab(x, ground - 9.5, 0.55, theme.lamps > 0 ? WINDOW : theme.haze, 0.8, 0.5);
}

/**
Ein Dorf im Dunst: Häuser in zwei Reihen, dazwischen runde Bäume, vielleicht ein Kirchturm.
*/
export function paintFarVillage(painting: Painting, theme: Theme, village: FarVillage): void {
  const random = createRandom(village.seed);
  const tree = faded(theme, TREE, 0.65);
  for (let x = village.left + 1; x < village.right - 1; x += 3 + random() * 4) {
    painting.ellipse(
      x,
      village.ground - 2.5 - random() * 2,
      2 + random() * 1.6,
      2.4,
      tree,
      0.85,
      0.5,
    );
  }
  for (let x = village.left + 2; x < village.right - 4; x += 4.5 + random() * 4) {
    paintHouse(painting, theme, x, village.ground - 1.5, random);
  }
  if (village.spire !== undefined) {
    paintSpire(painting, theme, village.spire, village.ground);
  }
  for (let x = village.left + 4; x < village.right - 6; x += 9 + random() * 8) {
    painting.ellipse(x, village.ground - 1, 2.2, 2.6, tree, 0.8, 0.5);
  }
  for (let x = village.left; x < village.right - 3; x += 6 + random() * 5) {
    paintHouse(painting, theme, x, village.ground + 0.8, random);
  }
  painting.ellipse(
    (village.left + village.right) / 2,
    village.ground - 0.5,
    (village.right - village.left) / 2 + 5,
    3.5,
    theme.haze,
    0.22,
    0.9,
  );
}

export interface FarRange {
  /**
  Die Kammlinie: wie hoch der Berg an dieser Stelle reicht.
  */
  readonly ridge: (x: number) => number;
  readonly color: Rgb;
  readonly seed: number;
}

/**
Eine Bergkette in der Ferne: Hänge zur Sonne heller, abgewandte kühler, ein heller Saum am Kamm —
alles getupft, nichts glatt.
*/
export function paintFarRange(painting: Painting, theme: Theme, range: FarRange): void {
  const { ridge, color } = range;
  const outline: [number, number][] = [[-2, painting.height]];
  for (let x = -2; x <= painting.width + 2; x += 3) {
    outline.push([x, ridge(x)]);
  }
  outline.push([painting.width + 2, painting.height]);
  painting.poly(outline, color);
  const random = createRandom(range.seed);
  const light = mix(color, theme.skyBottom, 0.5);
  const shadow = mix(color, theme.skyTop, 0.35);
  for (let index = 0; index < painting.width * 5; index += 1) {
    const x = random() * painting.width;
    const slope = ridge(x + 2) - ridge(x - 2);
    const y = ridge(x) + 1.5 + random() ** 1.6 * 34;
    const isSunny = slope < 0;
    const strength = Math.min(1, Math.abs(slope) / 2.5);
    painting.ellipse(
      x,
      y,
      2 + random() * 2.5,
      0.9 + random() * 1.2,
      isSunny ? light : shadow,
      0.08 + strength * 0.28,
      0.8,
    );
  }
  for (let x = 0; x <= painting.width; x += 1.6) {
    painting.dab(x, ridge(x) + 0.8, 1, light, 0.22, 0.8);
  }
}

/**
Ein Windrad draußen auf dem Meer: schlanker Turm, Gondel, drei Flügel — blass im Dunst.
*/
export function paintFarTurbine(
  painting: Painting,
  theme: Theme,
  x: number,
  base: number,
  turn: number,
): void {
  const color = faded(theme, rgb('#f4f4f0'), 0.45);
  const shade = faded(theme, rgb('#9aa6b4'), 0.5);
  const top = base - 24;
  painting.poly(
    [
      [x - 0.7, base],
      [x + 0.7, base],
      [x + 0.35, top],
      [x - 0.35, top],
    ],
    color,
    0.95,
  );
  painting.poly(
    [
      [x + 0.1, base],
      [x + 0.7, base],
      [x + 0.35, top],
      [x + 0.1, top],
    ],
    shade,
    0.5,
  );
  painting.ellipse(x + 0.6, top, 1.4, 0.7, color, 1, 0.3);
  for (let blade = 0; blade < 3; blade += 1) {
    const angle = turn + (blade * Math.PI * 2) / 3;
    painting.stroke(x, top, x + Math.cos(angle) * 8, top + Math.sin(angle) * 8, 0.55, color, {
      alpha: 0.95,
      softness: 0.4,
    });
  }
  painting.dab(x, top, 0.6, shade, 1, 0.3);
}
