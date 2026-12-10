import { createRandom } from '../../protocol/names.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import type { Theme } from './themes.ts';

/**
Gemeinsame Pinsel für Himmel, Wasser und Wiese: weiche Verläufe, warmes
Licht, kühle Schatten, überall kleine Striche und Tupfer statt glatter
Flächen.
*/

const GRASS = rgb('#6fa548');
export const GRASS_LIGHT = rgb('#a6c955');
const GRASS_SUN = rgb('#cfe168');
export const GRASS_DARK = rgb('#4a874e');
export const GRASS_DEEP = rgb('#2a5d49');
export const SAND = rgb('#e6d29c');
const SAND_DARK = rgb('#b89c68');
const EARTH = rgb('#6d4a33');
const EARTH_LIGHT = rgb('#93663f');
export const WOOD = rgb('#a9753f');
export const WOOD_LIGHT = rgb('#d7a262');
export const WOOD_DARK = rgb('#55392a');
export const CREAM = rgb('#f3e6c2');
export const RUST = rgb('#d06c40');
export const RUST_LIGHT = rgb('#f09a5c');
export const RUST_DARK = rgb('#8c4739');
export const SLATE = rgb('#33405a');
export const LAMP = rgb('#ffd27a');
export const SHADOW = rgb('#173c46');
export const WHITE = rgb('#ffffff');

/**
Glattes Rauschen: ein fester, weicher Zufallswert je Stelle — nimmt Flächen das Sterile.
*/
function noise(x: number, y: number): number {
  const corner = (cx: number, cy: number): number => {
    const value = Math.sin(cx * 127.1 + cy * 311.7) * 43_758.5453;
    return value - Math.floor(value);
  };
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = corner(x0, y0) + (corner(x0 + 1, y0) - corner(x0, y0)) * sx;
  const bottom = corner(x0, y0 + 1) + (corner(x0 + 1, y0 + 1) - corner(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

/**
Wie viel größer die Welt ist als die ursprüngliche Bühne von 320 × 180 — danach richtet sich, wie viel gestreut wird.
*/
function areaScale(painting: Painting): number {
  return (painting.width * painting.height) / (320 * 180);
}

function paintStars(painting: Painting, horizon: number): void {
  const random = createRandom(11);
  const starTints = [rgb('#f3efd9'), rgb('#d6e4ff'), rgb('#ffe8bf')];
  for (let index = 0; index < areaScale(painting) * 70; index += 1) {
    const bright = random();
    const x = random() * painting.width;
    const y = random() * (horizon - 10);
    const tint = starTints[Math.floor(random() * starTints.length)] ?? rgb('#f3efd9');
    const altitude = 1 - (y / Math.max(1, horizon)) * 0.55;
    painting.dab(x, y, 0.28 + bright * 0.52, tint, (0.25 + bright * 0.65) * altitude, 0.8);
    if (bright <= 0.9) {
      continue;
    }
    painting.stroke(x - 1.5, y, x + 1.5, y, 0.26, tint, {
      alpha: 0.45 * altitude,
      softness: 0.8,
    });
    painting.stroke(x, y - 1.5, x, y + 1.5, 0.26, tint, {
      alpha: 0.45 * altitude,
      softness: 0.8,
    });
  }
}

/**
Der Himmel: weicher Verlauf, Sterne bei Nacht, Sonne oder Mond mit Hof.
*/
export function paintSkyDome(painting: Painting, theme: Theme, horizon: number): void {
  painting.fill((x, y) => {
    const t = Math.min(1, y / horizon);
    const mist = t * t * 0.44 + t * 0.56 + (noise(x / 60, y / 30) - 0.5) * 0.04;
    return mix(theme.skyTop, theme.skyBottom, Math.max(0, Math.min(1, mist)));
  });
  if (theme.stars) {
    paintStars(painting, horizon);
  }
  const { color, x, y, radius } = theme.orb;
  painting.dab(x, y, radius * 5.8, color, theme.id === 'nacht' ? 0.12 : 0.16, 1);
  painting.dab(x, y, radius * 3.1, color, theme.id === 'nacht' ? 0.24 : 0.34, 1);
  painting.dab(x, y, radius * 1.45, WHITE, theme.id === 'nacht' ? 0.22 : 0.42, 0.9);
  painting.dab(x, y, radius, color, 1, 0.22);
  if (theme.id === 'nacht') {
    painting.dab(x - radius * 0.18, y + radius * 0.12, radius * 0.35, rgb('#d7d2be'), 0.22, 0.8);
    painting.dab(x + radius * 0.25, y + radius * 0.28, radius * 0.22, rgb('#c9c4b0'), 0.18, 0.8);
    painting.dab(x + radius * 0.36, y - radius * 0.2, radius * 0.82, theme.skyTop, 0.52, 0.42);
  } else {
    painting.dab(x - radius * 0.12, y - radius * 0.12, radius * 0.65, WHITE, 0.55, 0.85);
  }
}

/**
Wasser: Verlauf zum Ufer hin, feiner Dunst am Horizont und perspektivisch gestaffelte Wellen.
*/
export function paintWater(
  painting: Painting,
  theme: Theme,
  top: number,
  bottom: number,
  seed: number,
): void {
  const random = createRandom(seed);
  const span = Math.max(1, bottom - top);
  painting.fill((x, y) => {
    if (y < top || y >= bottom) {
      return null;
    }
    const t = (y - top) / span;
    const ripple = (noise(x / (18 + t * 26), y / (3.2 + t * 4.5)) - 0.5) * 0.08;
    const depth = Math.max(0, Math.min(1, Math.sqrt(t) + ripple));
    const base = mix(theme.waterFar, theme.waterNear, depth);
    const horizonMist = Math.exp(-t * 14) * 0.45;
    return mix(base, theme.skyBottom, horizonMist);
  });
  for (let index = 0; index < areaScale(painting) * 110; index += 1) {
    const t = random();
    const y = top + 2 + t * (span - 2);
    const x = random() * painting.width;
    const length = 2.5 + t * 14 + random() * (3 + t * 10);
    const isLit = random() < 0.58;
    painting.stroke(
      x,
      y,
      x + length,
      y,
      0.38 + t * 0.52,
      isLit ? theme.waterGlint : theme.waterNear,
      { alpha: (isLit ? 0.14 : 0.24) + t * 0.1, softness: 0.75 },
    );
  }
}

/**
Die Glitzerbahn unter Sonne oder Mond: viele kurze helle Striche, zum Betrachter hin breiter.
*/
export function paintGlitter(painting: Painting, theme: Theme, top: number, bottom: number): void {
  const random = createRandom(17);
  const span = Math.max(1, bottom - top);
  for (let index = 0; index < 300; index += 1) {
    const t = random();
    const y = top + 1 + t * (span - 1);
    const spread = 4 + t * t * 48 + t * 10;
    const offset = (random() - 0.5) * 2 * spread * (0.35 + random() * 0.65);
    const x = theme.orb.x + offset;
    const length = 1.2 + t * 5.8 * (0.4 + random() * 0.6);
    const center = 1 - Math.min(1, Math.abs(offset) / Math.max(1, spread));
    painting.stroke(x, y, x + length, y, 0.38 + t * 0.52, theme.orb.color, {
      alpha: (0.28 + center * 0.36) * (1 - t * 0.4),
      softness: 0.82,
    });
  }
}

/**
Die Brandung an der Küste: weiße Schaumsäume vor der Kante und ein paar
Felsen im Wasser. Gemalt wird auf die Landschicht, knapp über der Wiese.
*/
export function paintSurf(painting: Painting, edge: (x: number) => number, seed: number): void {
  const random = createRandom(seed);
  for (let x = -2; x < painting.width + 2; x += 1.6) {
    const top = edge(x);
    const swell = Math.sin(x / 11) * 1.2 + Math.sin(x / 4.3) * 0.5;
    painting.ellipse(x, top - 2.2 + swell * 0.4, 2.4, 1.3, rgb('#1f5f78'), 0.35, 0.9);
    painting.ellipse(x, top - 3.6 + swell, 2.2, 0.9, WHITE, 0.75, 0.8);
    if (random() < 0.3) {
      painting.ellipse(
        x + random() * 3,
        top - 6.5 + swell - random() * 3,
        2 + random() * 3,
        0.5,
        WHITE,
        0.35,
        0.9,
      );
    }
  }
  for (let rock = 0; rock < 7; rock += 1) {
    const x = 260 + random() * (painting.width - 280);
    const y = edge(x) - 8 - random() * 10;
    const size = 2 + random() * 3;
    painting.ellipse(x, y + size * 0.5, size * 1.7, size * 0.5, WHITE, 0.55, 0.9);
    painting.ellipse(x, y, size, size * 0.62, rgb('#4f5568'), 1, 0.3);
    painting.ellipse(
      x - size * 0.3,
      y - size * 0.25,
      size * 0.5,
      size * 0.22,
      rgb('#a9afbd'),
      0.8,
      0.7,
    );
  }
}

export interface MeadowOptions {
  /**
  Oberkante der Wiese an der Stelle x.
  */
  readonly edge: (x: number) => number;
  readonly seed: number;
}

/**
Die Wiese: sattes Grün mit sonnigen Flecken und kühlen Mulden, nach hinten
heller und dunstiger, darüber Tausende kurzer Grashalme.
*/
export function paintMeadow(painting: Painting, options: MeadowOptions): void {
  const random = createRandom(options.seed);
  const { edge } = options;
  painting.fill((x, y) => {
    const top = edge(x);
    if (y < top) {
      return null;
    }
    const depth = (y - top) / Math.max(1, painting.height - top);
    const wobble = noise(x / 34, y / 16) - 0.5;
    let color = mix(GRASS_LIGHT, GRASS, Math.min(1, depth * 1.7 + wobble * 0.5));
    if (depth > 0.55) {
      color = mix(color, GRASS_DARK, Math.min(1, (depth - 0.55) / 0.45 + wobble * 0.4));
    }
    return mix(color, GRASS_SUN, Math.max(0, noise(x / 70 + 9, y / 30) - 0.55) * 1.3);
  });
  // Große weiche Flecken: Sonne und Schatten.
  for (let index = 0; index < areaScale(painting) * 14; index += 1) {
    const x = random() * painting.width;
    const y = edge(x) + 20 + random() * (painting.height - edge(x) - 20);
    const radius = 26 + random() * 50;
    const isLit = random() < 0.55;
    painting.ellipse(
      x,
      y,
      radius,
      radius * 0.34,
      isLit ? GRASS_SUN : GRASS_DEEP,
      isLit ? 0.3 : 0.26,
      1,
    );
  }
  // Grashalme: kurze Striche, hinten fein, vorn kräftiger, mit hellen Spitzen.
  for (let index = 0; index < areaScale(painting) * 1500; index += 1) {
    const x = random() * painting.width;
    const top = edge(x);
    const y = top + 3 + random() * (painting.height - top - 3);
    const depth = (y - top) / (painting.height - top);
    const height = 1.4 + depth * 3 + random() * 1.6;
    const lean = (random() - 0.5) * 1.6;
    const tone = random();
    const color = tone < 0.4 ? GRASS_DEEP : tone < 0.75 ? GRASS_DARK : GRASS_LIGHT;
    painting.stroke(x, y, x + lean * 0.5, y - height * 0.6, 0.5, color, {
      alpha: 0.7,
      softness: 0.5,
    });
    painting.stroke(
      x + lean * 0.5,
      y - height * 0.6,
      x + lean,
      y - height,
      0.36,
      tone > 0.55 ? GRASS_SUN : GRASS_LIGHT,
      { alpha: 0.75, softness: 0.5 },
    );
  }
  // Dunst: je weiter hinten, desto heller und blasser liegt die Wiese in der Luft.
  for (let x = 0; x < painting.width; x += 5) {
    const top = edge(x + 2.5);
    for (let band = 0; band < 9; band += 1) {
      painting.ellipse(
        x + 2.5,
        top + 3 + band * 5,
        6,
        3.4,
        rgb('#e6f4e0'),
        0.2 * (1 - band / 9),
        1,
      );
    }
  }
  // Die Kante zum Wasser fängt das Licht.
  for (let x = 0; x < painting.width; x += 1.2) {
    painting.dab(x, edge(x) + 0.6, 1.1, GRASS_SUN, 0.55, 0.8);
  }
}

/**
Wo die Wiese verwildert: große zusammenhängende Flecken, dazwischen bleibt ruhiger Rasen.
Ohne solche Ruhezonen wirkt das Bild überall gleich voll.
*/
function isWild(x: number, y: number, seed: number): boolean {
  return noise(x / 110 + seed * 0.61, y / 52 + seed * 0.17) > 0.52;
}

function bunchSize(isGrowing: boolean, spread: number, random: () => number): number {
  const size = 3 + Math.floor(random() * spread);
  return isGrowing ? size : 0;
}

const PETALS = ['#ffffff', '#ffd95e', '#ff8f5a', '#f6b6d0', '#fff1a8'].map((hex) => rgb(hex));
const LUPINS = ['#8f6fd6', '#a98be6', '#6f7fe0', '#d48fd0'].map((hex) => rgb(hex));

/**
Eine Lupine: hoher Blütenstand aus vielen kleinen Blüten.
*/
function paintLupin(painting: Painting, x: number, y: number, height: number, color: Rgb): void {
  painting.stroke(x, y, x + 0.2, y - height * 0.5, 0.45, GRASS_DEEP, { alpha: 0.9 });
  painting.ellipse(x - 1, y - 0.8, 1.2, 0.5, GRASS_DARK, 0.85, 0.5);
  painting.ellipse(x + 1.1, y - 1.6, 1.2, 0.5, GRASS_DARK, 0.85, 0.5);
  const rows = Math.round(height * 1.4);
  for (let row = 0; row < rows; row += 1) {
    const t = row / rows;
    const width = 1.5 * (1 - t * 0.72);
    const cy = y - height * 0.35 - row * 0.7;
    painting.ellipse(x + 0.2, cy, width, 0.7, mix(color, rgb('#3a2f7a'), 0.25), 0.9, 0.5);
    painting.ellipse(x - 0.2, cy - 0.2, width * 0.55, 0.4, mix(color, WHITE, 0.4), 0.85, 0.6);
  }
}

/**
Blumen in losen Grüppchen und Lupinen in dichten Büscheln. `isOffLimits` hält Wege und Wasser frei.
*/
export function paintFlowers(
  painting: Painting,
  seed: number,
  edge: (x: number) => number,
  isOffLimits: (x: number, y: number) => boolean,
): void {
  const random = createRandom(seed);
  for (let group = 0; group < areaScale(painting) * 44; group += 1) {
    const centerX = 6 + random() * (painting.width - 12);
    const centerY = edge(centerX) + 10 + random() * (painting.height - edge(centerX) - 16);
    const petal = PETALS[Math.floor(random() * PETALS.length)] ?? WHITE;
    const count = bunchSize(isWild(centerX, centerY, seed), 6, random);
    for (let index = 0; index < count; index += 1) {
      const x = centerX + (random() - 0.5) * 20;
      const y = centerY + (random() - 0.5) * 8;
      if (y < edge(x) + 5 || y > painting.height - 2 || isOffLimits(x, y)) {
        continue;
      }
      painting.stroke(x, y + 1.6, x, y, 0.35, GRASS_DEEP, { alpha: 0.8 });
      painting.dab(x, y, 0.95, petal, 0.95, 0.4);
      painting.dab(x - 0.25, y - 0.25, 0.4, WHITE, 0.7, 0.7);
    }
  }
  for (let group = 0; group < areaScale(painting) * 10; group += 1) {
    const centerX = 8 + random() * (painting.width - 16);
    const centerY = edge(centerX) + 14 + random() * (painting.height - edge(centerX) - 20);
    const color = LUPINS[Math.floor(random() * LUPINS.length)] ?? rgb('#8f6fd6');
    const stems: { x: number; y: number }[] = [];
    const stemCount = bunchSize(isWild(centerX, centerY, seed), 5, random);
    for (let index = 0; index < stemCount; index += 1) {
      stems.push({ x: centerX + (random() - 0.5) * 22, y: centerY + (random() - 0.5) * 9 });
    }
    stems.sort((first, second) => first.y - second.y);
    for (const stem of stems) {
      if (
        stem.y > edge(stem.x) + 12 &&
        stem.y < painting.height - 1 &&
        !isOffLimits(stem.x, stem.y)
      ) {
        paintLupin(painting, stem.x, stem.y, 7 + random() * 6, color);
      }
    }
  }
}

function paintBlooms(
  painting: Painting,
  random: () => number,
  clump: { readonly x: number; readonly y: number },
  size: number,
): void {
  const bloom = random();
  if (bloom < 0.3) {
    // Mohn: rote Tupfer auf dünnen Stielen.
    for (let poppy = 0; poppy < 2 + Math.floor(random() * 2); poppy += 1) {
      const x = clump.x + (random() - 0.5) * 8 * size;
      const y = clump.y - (4 + random() * 4) * size;
      painting.stroke(x, clump.y, x, y, 0.3, GRASS_DEEP, { alpha: 0.9 });
      painting.dab(x, y, 1.25 * size, rgb('#ee4f37'), 1, 0.35);
      painting.dab(x - 0.3 * size, y - 0.3 * size, 0.55 * size, rgb('#ff9a7a'), 0.9, 0.6);
      painting.dab(x + 0.1, y + 0.2, 0.35 * size, rgb('#3a1f2a'), 0.9, 0.4);
    }
  } else if (bloom < 0.55) {
    // Margeriten: weißer Kranz, gelbe Mitte.
    for (let daisy = 0; daisy < 3; daisy += 1) {
      const x = clump.x + (random() - 0.5) * 9 * size;
      const y = clump.y - (2 + random() * 4) * size;
      painting.stroke(x, clump.y, x, y, 0.3, GRASS_DEEP, { alpha: 0.9 });
      painting.dab(x, y, 1.2 * size, WHITE, 1, 0.3);
      painting.dab(x, y, 0.5 * size, rgb('#ffcf3f'), 1, 0.3);
    }
  }
}

/**
Hohes Gras in Büscheln, dazwischen Mohn und Margeriten — das dichte,
verwilderte Grün, das der Wiese Tiefe gibt. Vorn größer als hinten.
*/
export function paintTufts(
  painting: Painting,
  seed: number,
  edge: (x: number) => number,
  isOffLimits: (x: number, y: number) => boolean,
): void {
  const random = createRandom(seed);
  const clumps: { x: number; y: number }[] = [];
  for (let index = 0; index < areaScale(painting) * 70; index += 1) {
    const x = random() * painting.width;
    const y = edge(x) + 10 + random() * (painting.height - edge(x) - 10);
    if (!isOffLimits(x, y) && (isWild(x, y, seed) || random() < 0.12)) {
      clumps.push({ x, y });
    }
  }
  clumps.sort((first, second) => first.y - second.y);
  for (const clump of clumps) {
    const size = 0.6 + ((clump.y - edge(clump.x)) / (painting.height - edge(clump.x))) * 0.9;
    painting.ellipse(clump.x, clump.y + 0.4, 4.4 * size, 1.2 * size, GRASS_DEEP, 0.55, 0.9);
    const blades = 7 + Math.floor(random() * 5);
    for (let blade = 0; blade < blades; blade += 1) {
      const spread = (blade / (blades - 1) - 0.5) * 2;
      const height = (5 + random() * 5) * size;
      const tipX = clump.x + spread * 3.4 * size + (random() - 0.5);
      const midX = clump.x + spread * 1.4 * size;
      const isDark = random() < 0.5;
      painting.stroke(
        clump.x + spread * size,
        clump.y,
        midX,
        clump.y - height * 0.55,
        0.7 * size,
        isDark ? GRASS_DEEP : GRASS_DARK,
        { alpha: 0.95, softness: 0.4 },
      );
      painting.stroke(
        midX,
        clump.y - height * 0.55,
        tipX,
        clump.y - height,
        0.5 * size,
        isDark ? GRASS_LIGHT : GRASS_SUN,
        { alpha: 0.95, softness: 0.4 },
      );
    }
    paintBlooms(painting, random, clump, size);
  }
}

/**
Ein ausgetretener Sandweg entlang einer Reihe von Punkten; vorn breiter als hinten.
*/
export function paintPath(
  painting: Painting,
  points: readonly (readonly [number, number])[],
  width: number,
): void {
  const random = createRandom(Math.round(width * 31 + (points[0]?.[0] ?? 0)));
  const seed = (points[0]?.[0] ?? 0) * 0.37 + width;
  const along = (paint: (x: number, y: number, half: number) => void): void => {
    let walked = 0;
    for (let index = 0; index < points.length - 1; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      if (from === undefined || to === undefined) {
        continue;
      }
      const steps = Math.hypot(to[0] - from[0], to[1] - from[1]);
      for (let step = 0; step <= steps; step += 1) {
        const t = step / Math.max(1, steps);
        const y = from[1] + (to[1] - from[1]) * t;
        // Ausgetretene Pfade sind nie gleich breit: mal eng, mal ausgelatscht.
        const worn = 0.82 + noise((walked + step) / 17 + seed, seed) * 0.4;
        paint(
          from[0] + (to[0] - from[0]) * t,
          y,
          (width / 2) * (0.6 + (y / painting.height) * 0.7) * worn,
        );
      }
      walked += steps;
    }
  };
  along((x, y, half) => {
    painting.ellipse(x, y, half + 1.6, (half + 1.6) * 0.5, SAND_DARK, 0.5, 0.7);
  });
  along((x, y, half) => {
    painting.ellipse(x, y, half, half * 0.5, SAND, 0.75, 0.6);
  });
  // Gras wächst vom Rand her in den Sand; das bricht die saubere Kante.
  along((x, y, half) => {
    if (!(random() < 0.3)) {
      return;
    }

    const side = random() < 0.5 ? -1 : 1;
    const reach = half * (0.75 + random() * 0.45);
    painting.dab(
      x + side * reach,
      y + (random() - 0.5) * half * 0.4,
      0.7 + random() * 1.1,
      random() < 0.5 ? GRASS : GRASS_DARK,
      0.55,
      0.8,
    );
  });
  along((x, y, half) => {
    if (!(random() < 0.07)) {
      return;
    }

    // Ein Kiesel am Wegrand, mit Lichtkante.
    const side = random() < 0.5 ? -1 : 1;
    const stoneX = x + side * (half + 1.4);
    const size = 0.9 + random() * 1.2;
    painting.ellipse(stoneX + 0.5, y + size * 0.4, size * 1.3, size * 0.5, SHADOW, 0.3, 0.9);
    painting.ellipse(stoneX, y, size * 1.2, size * 0.8, rgb('#7f879a'), 1, 0.3);
    painting.ellipse(
      stoneX - size * 0.3,
      y - size * 0.3,
      size * 0.6,
      size * 0.3,
      rgb('#c9cfd8'),
      0.85,
      0.7,
    );
  });
  along((x, y, half) => {
    if (random() < 0.5) {
      painting.dab(
        x + (random() - 0.5) * half * 1.6,
        y + (random() - 0.5) * half * 0.7,
        0.4 + random() * 0.5,
        random() < 0.5 ? SAND_DARK : WHITE,
        0.35,
        0.6,
      );
    }
  });
}

/**
Ein weicher, kühler Schatten am Boden.
*/
export function paintShadow(
  painting: Painting,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
): void {
  painting.ellipse(x, y, radiusX, radiusY, SHADOW, 0.36, 0.9);
}

/**
Die Picknickdecke aus dem Easteregg: kariertes Tuch, flach ins Gras gelegt, daneben Korb und Becher.
*/
export function paintBlanket(painting: Painting, x: number, y: number): void {
  paintShadow(painting, x + 3, y + 3, 22, 4);
  painting.rect(x - 18, y - 4, 38, 8, rgb('#efe2c0'));
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 6; column += 1) {
      if ((row + column) % 2 === 1) {
        painting.rect(x - 17 + column * 6, y - 4 + row * 2, 6, 2, rgb('#d9694a'));
      }
    }
  }
  painting.rect(x + 4, y - 4, 7, 5, WOOD);
  painting.rect(x + 4, y - 4, 7, 1, WOOD_LIGHT);
  painting.stroke(x + 5, y - 5, x + 7.5, y - 7, 0.6, WOOD_DARK);
  painting.stroke(x + 7.5, y - 7, x + 10, y - 5, 0.6, WOOD_DARK);
  painting.rect(x - 3, y - 3, 2, 3, WHITE);
}

/**
Ein Lattenzaun, der dem Gelände folgt.
*/
export function paintFence(
  painting: Painting,
  fromX: number,
  toX: number,
  height: (x: number) => number,
): void {
  for (let x = fromX; x < toX; x += 2) {
    painting.stroke(x, height(x) - 6.4, x + 2, height(x + 2) - 6.4, 1.5, WOOD);
    painting.stroke(x, height(x) - 7, x + 2, height(x + 2) - 7, 0.5, WOOD_LIGHT, { alpha: 0.9 });
    painting.stroke(x, height(x) - 2.6, x + 2, height(x + 2) - 2.6, 1.5, WOOD);
    painting.stroke(x, height(x) - 3.2, x + 2, height(x + 2) - 3.2, 0.5, WOOD_LIGHT, {
      alpha: 0.9,
    });
  }
  for (let x = fromX; x <= toX; x += 14) {
    const y = height(x);
    painting.ellipse(x + 3, y + 0.6, 4, 1, SHADOW, 0.3, 0.9);
    painting.stroke(x + 0.5, y, x + 0.5, y - 10, 2.2, WOOD_DARK);
    painting.stroke(x, y, x, y - 10, 1, WOOD_LIGHT);
  }
}

/**
Ein Hochbeet aus Holzbohlen mit lockerer Erde und unregelmäßig wachsenden Kräutern und Gemüse.
*/
export function paintGardenBed(
  painting: Painting,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const random = createRandom(Math.round(x * 7 + y));
  paintShadow(painting, x + width / 2 + 3, y + height + 1.4, width / 2 + 2.5, 3.4);
  painting.rect(x - 1.8, y - 1.8, width + 3.6, height + 3.6, WOOD_DARK);
  painting.rect(x - 1.8, y - 1.8, width + 3.6, 1.2, WOOD_LIGHT);
  painting.rect(x - 1.8, y - 1.8, 1.1, height + 3.6, WOOD, 0.75);
  painting.rect(x, y, width, height, EARTH);
  // Eckpfosten am Rahmen.
  for (const px of [x - 2, x + width + 0.4]) {
    for (const py of [y - 2, y + height + 0.3]) {
      painting.rect(px, py, 1.7, 1.7, WOOD);
      painting.rect(px, py, 1.7, 0.55, WOOD_LIGHT);
    }
  }
  for (let row = 3.2; row < height - 0.5; row += 4.2) {
    painting.stroke(x + 1.2, y + row, x + width - 1.2, y + row, 1, EARTH_LIGHT, {
      alpha: 0.55,
      softness: 0.65,
    });
    for (let column = 3; column < width - 2; column += 4.8) {
      const cx = x + column + (random() - 0.5) * 1.4;
      const cy = y + row - 1 + (random() - 0.5) * 0.7;
      const size = 1.2 + random() * 0.7;
      painting.ellipse(cx + 0.4, cy + 0.6, size * 1.1, size * 0.55, GRASS_DEEP, 0.65, 0.6);
      painting.dab(cx, cy, size, GRASS_DARK, 0.95, 0.42);
      painting.dab(cx - 0.4, cy - 0.5, size * 0.62, GRASS_LIGHT, 0.9, 0.5);
      painting.dab(cx - 0.6, cy - 0.8, size * 0.3, GRASS_SUN, 0.7, 0.6);
      if (random() < 0.32) {
        painting.dab(cx + 0.5, cy - 0.1, 0.65, rgb('#f0553f'), 1, 0.35);
      }
    }
  }
}
