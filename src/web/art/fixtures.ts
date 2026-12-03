import { createRandom } from '../../protocol/names.ts';
import { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import type { FixtureName } from '../model/fixtures.ts';
import { LEAF_TONES, paintFoliage } from './brush.ts';
import {
  CREAM,
  GRASS_DARK,
  GRASS_LIGHT,
  LAMP,
  RUST,
  SLATE,
  WHITE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './ground.ts';

/**
Die Dinge auf der Wiese, zwischen denen die Figuren herumlaufen. Jedes Ding
ist ein eigenes gemaltes Bildchen mit Fußpunkt unten in der Mitte, damit
Figuren davor und dahinter richtig verdeckt werden.
*/

const STONE = rgb('#8f97a6');
const STONE_DARK = rgb('#5f6880');
const STONE_LIGHT = rgb('#c9cfd8');

/**
Eine Holzbank, auf der drei Figuren Platz haben.
*/
function bench(scale: number): Painting {
  const p = new Painting(46, 20, scale);
  p.rect(3, 2, 2, 17, WOOD_DARK);
  p.rect(41, 2, 2, 17, WOOD_DARK);
  for (const y of [3, 7]) {
    p.rect(1, y, 44, 3, WOOD);
    p.rect(1, y, 44, 0.8, WOOD_LIGHT);
    p.rect(1, y + 2.4, 44, 0.6, WOOD_DARK, 0.5);
  }
  p.rect(0, 11, 46, 3.4, WOOD_LIGHT);
  p.rect(0, 13.4, 46, 1.6, WOOD);
  p.rect(0, 11, 46, 0.7, rgb('#f0c98c'));
  p.rect(4, 15, 2, 5, WOOD_DARK);
  p.rect(40, 15, 2, 5, WOOD_DARK);
  return p;
}

/**
Ein Baum mit getupfter Krone: viele Laubballen, links oben im Licht, rechts unten im Schatten.
*/
function tree(scale: number, fruit?: Rgb): Painting {
  const p = new Painting(92, 108, scale);
  const random = createRandom(7);
  // Stamm: dunkel, mit heller Kante zur Sonne, Wurzelansatz und zwei Ästen.
  p.stroke(46.5, 106, 46.5, 60, 9, rgb('#4a3327'), { alpha: 1, softness: 0.25 });
  p.stroke(44, 105, 44.5, 62, 3, rgb('#8a6240'), { alpha: 0.9, softness: 0.5 });
  p.ellipse(46.5, 105.5, 9, 2.2, rgb('#4a3327'), 1, 0.4);
  p.stroke(47, 76, 60, 58, 3, rgb('#4a3327'));
  p.stroke(45, 80, 30, 62, 3, rgb('#4a3327'));
  paintFoliage(p, {
    blobs: [
      { x: 67, y: 53, radius: 17 },
      { x: 24, y: 51, radius: 16 },
      { x: 46, y: 57, radius: 19 },
      { x: 61, y: 35, radius: 18 },
      { x: 30, y: 33, radius: 18 },
      { x: 46, y: 21, radius: 17 },
      { x: 44, y: 41, radius: 20 },
    ],
    tones: LEAF_TONES,
    random,
  });
  if (fruit !== undefined) {
    paintFruit(p, fruit, random);
  }
  return p;
}

/**
Früchte in der Krone: kleine runde Tupfer mit einem Lichtpunkt, zum Rand hin seltener.
*/
function paintFruit(p: Painting, fruit: Rgb, random: () => number): void {
  for (let count = 0; count < 26; count += 1) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    const x = 46 + Math.cos(angle) * reach * 34;
    const y = 40 + Math.sin(angle) * reach * 27;
    p.dab(x, y, 1.9, mix(fruit, rgb('#5a1f1c'), 0.25));
    p.dab(x - 0.4, y - 0.5, 1.2, fruit);
    p.dab(x - 0.7, y - 0.8, 0.5, rgb('#ffd9b0'), 0.8);
  }
}

/**
Eine Pappel: hoch und schmal, wie eine grüne Flamme.
*/
function poplar(scale: number): Painting {
  const p = new Painting(44, 128, scale);
  const random = createRandom(21);
  p.stroke(22, 126, 22, 78, 5, rgb('#4a3327'), { alpha: 1, softness: 0.25 });
  p.stroke(20.6, 125, 20.8, 82, 1.6, rgb('#8a6240'), { alpha: 0.9, softness: 0.5 });
  p.ellipse(22, 126, 6, 1.6, rgb('#4a3327'), 1, 0.4);
  const blobs = [];
  for (let rise = 0; rise < 11; rise += 1) {
    const t = rise / 10;
    // Unten schlank, im unteren Drittel am breitesten, oben spitz.
    const girth = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI);
    blobs.push({
      x: 22 + (random() - 0.5) * 5,
      y: 96 - rise * 8.4,
      radius: 6 + girth * 9,
    });
  }
  paintFoliage(p, { blobs, tones: LEAF_TONES, random, density: 1.1, grain: 0.9 });
  return p;
}

/**
Eine Birke: heller Stamm mit dunklen Marken, lichte gelbgrüne Krone.
*/
function birch(scale: number): Painting {
  const p = new Painting(70, 100, scale);
  const random = createRandom(33);
  p.stroke(35, 98, 34, 46, 4.4, rgb('#e9e4d6'), { alpha: 1, softness: 0.25 });
  p.stroke(36.4, 98, 35.4, 48, 1.4, rgb('#b6b3ad'), { alpha: 0.8, softness: 0.5 });
  for (let mark = 0; mark < 9; mark += 1) {
    p.stroke(33.4, 94 - mark * 5.4, 36.2, 93.4 - mark * 5.4, 0.9, rgb('#3b3537'), {
      alpha: 0.85,
      softness: 0.4,
    });
  }
  p.stroke(35, 62, 46, 48, 1.6, rgb('#d8d2c2'));
  p.stroke(34.4, 66, 23, 52, 1.6, rgb('#d8d2c2'));
  paintFoliage(p, {
    blobs: [
      { x: 48, y: 44, radius: 12 },
      { x: 22, y: 46, radius: 12 },
      { x: 36, y: 40, radius: 14 },
      { x: 44, y: 26, radius: 12 },
      { x: 27, y: 26, radius: 12 },
      { x: 36, y: 15, radius: 11 },
    ],
    tones: [rgb('#2f6a4a'), rgb('#4f9450'), rgb('#86c058'), rgb('#c2e06a'), rgb('#eef49a')],
    random,
    density: 0.85,
    grain: 0.8,
  });
  return p;
}

function bush(scale: number): Painting {
  const p = new Painting(36, 24, scale);
  const random = createRandom(13);
  paintFoliage(p, {
    blobs: [
      { x: 24, y: 14, radius: 8 },
      { x: 11, y: 15, radius: 8 },
      { x: 18, y: 10.5, radius: 9 },
    ],
    tones: LEAF_TONES,
    random,
    density: 1.2,
    grain: 0.8,
  });
  for (const [x, y] of [
    [8, 11],
    [20, 7],
    [27, 13],
    [14, 16],
    [23, 18],
  ] as const) {
    p.dab(x, y, 1.2, rgb('#f6b6d0'), 1, 0.4);
    p.dab(x - 0.3, y - 0.3, 0.5, WHITE, 0.8, 0.6);
  }
  return p;
}

/**
Ein gemauerter Brunnen mit Schindeldach und Eimer.
*/
function well(scale: number): Painting {
  const p = new Painting(34, 44, scale);
  const random = createRandom(51);
  p.rect(5, 12, 1.8, 22, WOOD_DARK);
  p.rect(27, 12, 1.8, 22, WOOD_DARK);
  p.poly(
    [
      [1, 14],
      [33, 14],
      [24, 2],
      [10, 2],
    ],
    RUST,
  );
  p.poly(
    [
      [19, 14],
      [33, 14],
      [24, 2],
      [18, 2],
    ],
    rgb('#8c4739'),
    0.7,
  );
  for (let row = 0; row < 4; row += 1) {
    p.stroke(3 + row * 2.2, 12 - row * 3, 31 - row * 2.2, 12 - row * 3, 0.5, rgb('#f09a5c'), {
      alpha: 0.5,
      softness: 0.6,
    });
  }
  p.rect(6, 16, 22, 1.2, WOOD);
  p.stroke(17, 17, 17, 25, 0.5, rgb('#d8cba8'));
  p.rect(15, 25, 4, 4, WOOD);
  p.rect(15, 25, 4, 1, WOOD_LIGHT);
  p.ellipse(17, 42, 15, 2.4, STONE_DARK, 1, 0.3);
  p.rect(3, 31, 28, 11, rgb('#77727c'));
  for (let row = 0; row < 4; row += 1) {
    for (let x = 3 + (row % 2) * 2; x < 31; x += 4.6) {
      const tone = random();
      p.ellipse(x + 2, 32.6 + row * 2.8, 2, 1.2, rgb(tone < 0.5 ? '#b3ada4' : '#cfc7b9'), 1, 0.25);
    }
  }
  p.ellipse(17, 31, 14, 2.6, rgb('#cfc7b9'), 1, 0.2);
  p.ellipse(17, 31, 11, 1.7, rgb('#1f3a4a'), 1, 0.3);
  p.rect(23, 31, 8, 11, rgb('#3b3f6b'), 0.25);
  return p;
}

/**
Der Wegweiser vorn: hier stellen sich Figuren hin, die auf dich warten.
*/
function sign(scale: number): Painting {
  const p = new Painting(24, 28, scale);
  p.rect(10.5, 5, 2.2, 23, WOOD_DARK);
  p.rect(10.5, 5, 0.8, 23, WOOD_LIGHT, 0.7);
  p.poly(
    [
      [1, 3],
      [19, 3],
      [23, 6],
      [19, 9],
      [1, 9],
    ],
    WOOD,
  );
  p.rect(1, 3, 18, 0.8, WOOD_LIGHT);
  p.rect(4, 5, 11, 0.7, WOOD_DARK, 0.8);
  p.rect(4, 6.8, 7, 0.7, WOOD_DARK, 0.8);
  p.poly(
    [
      [22, 13],
      [5, 13],
      [1, 16],
      [5, 19],
      [22, 19],
    ],
    WOOD_LIGHT,
  );
  p.rect(8, 15.6, 10, 0.7, WOOD_DARK, 0.8);
  return p;
}

function stump(scale: number): Painting {
  const p = new Painting(18, 13, scale);
  p.rect(2, 4, 14, 8, WOOD_DARK);
  p.rect(2.5, 4, 5, 8, WOOD, 0.9);
  p.ellipse(9, 12, 9, 1.6, WOOD_DARK, 1, 0.3);
  p.ellipse(9, 4, 7.2, 2.6, WOOD_LIGHT, 1, 0.2);
  p.ellipse(9, 4, 4.6, 1.6, WOOD, 0.8, 0.3);
  p.ellipse(9, 4, 2, 0.7, WOOD_DARK, 0.7, 0.4);
  return p;
}

function rock(scale: number): Painting {
  const p = new Painting(24, 14, scale);
  p.ellipse(12, 9, 11, 4.6, STONE_DARK, 1, 0.25);
  p.ellipse(10.5, 7.6, 8.6, 4.4, STONE, 1, 0.4);
  p.ellipse(8, 5.6, 4.4, 1.8, STONE_LIGHT, 0.85, 0.7);
  p.ellipse(16, 11, 4, 1.4, rgb('#4a874e'), 0.7, 0.7);
  return p;
}

function lantern(scale: number): Painting {
  const p = new Painting(11, 36, scale);
  p.rect(5, 10, 1.2, 24, SLATE);
  p.ellipse(5.6, 34.4, 3.4, 1.2, SLATE, 1, 0.3);
  p.rect(2.6, 2.4, 6, 7.6, SLATE);
  p.rect(3.6, 3.4, 4, 5.6, LAMP);
  p.rect(1.6, 1.4, 8, 1.2, SLATE);
  p.poly(
    [
      [3.6, 1.4],
      [5.6, 0],
      [7.6, 1.4],
    ],
    SLATE,
  );
  return p;
}

/**
Eine Kiste mit Werkzeug und einer Gießkanne — das Zubehör am Beet.
*/
function crate(scale: number): Painting {
  const p = new Painting(24, 15, scale);
  p.rect(0, 5, 13, 9, WOOD);
  p.rect(0, 5, 13, 1, WOOD_LIGHT);
  p.rect(0, 9, 13, 0.8, WOOD_DARK);
  p.rect(6, 5, 0.8, 9, WOOD_DARK);
  p.stroke(3.5, 6, 3.5, 1, 0.8, WOOD_DARK);
  p.rect(2.4, 0.4, 2.4, 1.8, STONE);
  p.stroke(9.5, 6, 9.5, 2.4, 0.7, GRASS_DARK);
  p.dab(9.5, 1.6, 1.6, GRASS_LIGHT, 1, 0.4);
  p.rect(15, 8, 6.4, 6, STONE_DARK);
  p.rect(15, 8, 6.4, 1, STONE_LIGHT);
  p.stroke(21.4, 9.6, 23.4, 8.4, 0.9, STONE_DARK);
  p.stroke(16, 7.4, 20, 7.4, 0.7, STONE);
  p.dab(18, 11, 0.6, RUST);
  p.dab(17, 12, 0.5, CREAM);
  return p;
}

export type Fixtures = Readonly<Record<FixtureName, Painting>>;

export function buildFixtures(scale: number): Fixtures {
  return {
    bench: bench(scale),
    tree: tree(scale),
    'fruit-tree': tree(scale, rgb('#c8402f')),
    poplar: poplar(scale),
    birch: birch(scale),
    bush: bush(scale),
    well: well(scale),
    sign: sign(scale),
    stump: stump(scale),
    rock: rock(scale),
    lantern: lantern(scale),
    crate: crate(scale),
  };
}
