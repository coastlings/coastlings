import type { Sprite } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, flapBird, ink, phase, pic, stamp } from './kit.ts';

/**
Vögel am Himmel. Sie ziehen hinter dem Land vorbei, damit Leuchtturm, Bäume
und Waldsaum sie verdecken, wo sie davor stehen.
*/

const CRANE_COLORS = { g: '#9aa0a6', l: '#3c3a38', k: '#26262a', r: '#c2493c' };

const CRANE: readonly Sprite[] = [
  pic(
    `
    .....kk............
    ......kggg.........
    .......gggg........
    ........gggg.......
    lllllgggggggggggkkr
    .....ggggggg.......
    ...................
    ...................
    ...................
    ...................
    `,
    CRANE_COLORS,
  ),
  pic(
    `
    ...................
    ...................
    ...................
    ...................
    lllllgggggggggggkkr
    .....ggggggg.......
    ......gggg.........
    .....ggg...........
    ....kgg............
    ...kk..............
    `,
    CRANE_COLORS,
  ),
];

const HERON_COLORS = { g: '#7f8893', w: '#c9cdd2', y: '#d9a640', l: '#5d5544', k: '#3c4048' };

export const HERON: readonly Sprite[] = [
  pic(
    `
    ...kk............
    ....kggg.........
    .....gggg........
    ......gggg.ww....
    lllgggggggwwwyyy.
    ...gggggggg......
    .................
    .................
    .................
    .................
    `,
    HERON_COLORS,
  ),
  pic(
    `
    .................
    .................
    .................
    ...........ww....
    lllgggggggwwwyyy.
    ...gggggggg......
    ....gggg.........
    ...ggg...........
    ..kgg............
    .kk..............
    `,
    HERON_COLORS,
  ),
];

const SWAN_COLORS = { w: '#f6f4ec', s: '#d8d6ce', o: '#d9783a', k: '#2a2a2a' };

const SWAN: readonly Sprite[] = [
  pic(
    `
    .....ww............
    ......wwww.........
    .......wwww........
    ........wwww.......
    .sswwwwwwwwwwwwwwok
    ..sswwwwwww........
    ...................
    ...................
    ...................
    `,
    SWAN_COLORS,
  ),
  pic(
    `
    ...................
    ...................
    ...................
    ...................
    .sswwwwwwwwwwwwwwok
    ..sswwwwwww........
    ......wwww.........
    .....www...........
    ....ww.............
    `,
    SWAN_COLORS,
  ),
];

const SWALLOW_COLORS = { k: '#25324f', w: '#e8e2d4' };

const SWALLOW: readonly Sprite[] = [
  pic(
    `
    k.......k
    .kk...kk.
    ...kkk...
    ....k....
    ...k.k...
    `,
    SWALLOW_COLORS,
  ),
  pic(
    `
    .........
    kkk...kkk
    ...kkk...
    ....k....
    ...k.k...
    `,
    SWALLOW_COLORS,
  ),
];

const KESTREL_COLORS = { r: '#b06a3a', g: '#7d8794', k: '#2e2a28' };

const KESTREL: readonly Sprite[] = [
  pic(
    `
    r.....r
    rr...rr
    .rrgrr.
    ...r...
    ..rrr..
    ..kkk..
    `,
    KESTREL_COLORS,
  ),
  pic(
    `
    .......
    .......
    rrrgrrr
    r..r..r
    ..rrr..
    ..kkk..
    `,
    KESTREL_COLORS,
  ),
];

const DUCK: readonly Sprite[] = [
  pic(
    `
    ..bb....
    ...bb...
    bbbbbbgy
    ........
    ........
    `,
    { b: '#7a6650', g: '#2f6e4a', y: '#e0b040' },
  ),
  pic(
    `
    ........
    ........
    bbbbbbgy
    ...bb...
    ..bb....
    `,
    { b: '#7a6650', g: '#2f6e4a', y: '#e0b040' },
  ),
];

const BUZZARD = pic(
  `
  k...............k
  kbb...........bbk
  .bbbbw.....wbbbb.
  ...bbbbbbbbbbb...
  .....wbbbbbw.....
  .......bbb.......
  ......bbbbb......
  `,
  { b: '#6b4e36', w: '#c9b48e', k: '#3a2a20' },
);

const BAT: readonly Sprite[] = [
  pic(
    `
    k.....k
    kk.k.kk
    ..kkk..
    `,
    { k: '#2a2228' },
  ),
  pic(
    `
    ...k...
    .kkkkk.
    k..k..k
    `,
    { k: '#2a2228' },
  ),
];

const OWL: readonly Sprite[] = [
  pic(
    `
    ............
    .....oo.....
    ....owwo....
    bbbbowwobbbb
    .bbbbbbbbbb.
    ....bbbb....
    .....bb.....
    `,
    { o: '#e2c48e', w: '#ffffff', b: '#dcc49a' },
  ),
  pic(
    `
    b..........b
    bb...oo...bb
    .bb.owwo.bb.
    ..bbowwobb..
    ....bbbb....
    ....bbbb....
    .....bb.....
    `,
    { o: '#e2c48e', w: '#ffffff', b: '#dcc49a' },
  ),
];

function position(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  return pointAlong(frame.play, frame.play.progress);
}

function geese(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const lead = position(frame);
  const color = ink(frame, '#4f4a44');
  for (let index = 0; index < 9; index += 1) {
    const rank = Math.ceil(index / 2);
    const side = index % 2 === 0 ? 1 : -1;
    const wobble = Math.sin(play.elapsed * 1.3 + index) * 0.6;
    const isUp = beat(play, 2.6, 2) === (index + rank) % 2;
    flapBird(
      surface,
      lead.x - play.direction * rank * 9,
      lead.y + side * rank * 5 + wobble,
      2,
      isUp,
      color,
    );
  }
}

function swallows(frame: HappeningFrame): void {
  const { play } = frame;
  const center = position(frame);
  for (let index = 0; index < 4; index += 1) {
    const swoop = play.elapsed * 2.4 + index * 1.7;
    const x = center.x - play.direction * index * 16 + Math.sin(swoop * 1.3) * 10;
    const y = center.y + Math.sin(swoop) * 12;
    stamp(frame, SWALLOW[(beat(play, 6, 2) + index) % 2], x, y, play.direction);
  }
}

function sideFlyers(
  frame: HappeningFrame,
  sprites: readonly Sprite[],
  count: number,
  rate: number,
  spacing = 22,
): void {
  const { play } = frame;
  const lead = position(frame);
  for (let index = 0; index < count; index += 1) {
    const x = lead.x - play.direction * index * spacing;
    const y = lead.y + index * (spacing / 5) + Math.sin(play.elapsed * 1.1 + index) * 1.5;
    stamp(frame, sprites[(beat(play, rate, 2) + index) % 2], x, y, play.direction);
  }
}

function buzzard(frame: HappeningFrame): void {
  const { play } = frame;
  const angle = play.elapsed * 0.45 * play.direction;
  const drift = (play.progress - 0.5) * 160 * play.direction;
  stamp(
    frame,
    BUZZARD,
    play.at.x + drift + Math.cos(angle) * 36,
    play.at.y + 6 + Math.sin(angle) * 10,
  );
}

function starlings(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const center = position(frame);
  const random = dice(play);
  const color = ink(frame, '#2a2430');
  const t = play.elapsed;
  const stretchX = 24 + Math.sin(t * 0.5) * 10;
  const stretchY = 9 + Math.cos(t * 0.37) * 5;
  const shear = Math.sin(t * 0.29) * 0.8;
  for (let bird = 0; bird < 140; bird += 1) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    const swirl = Math.sin(t * 1.4 + bird * 0.3) * 0.15;
    const dx = Math.cos(angle + swirl) * reach;
    const dy = Math.sin(angle + swirl) * reach;
    surface.set(center.x + dx * stretchX + dy * shear * stretchY, center.y + dy * stretchY, color);
  }
}

function bats(frame: HappeningFrame): void {
  const { play } = frame;
  const center = position(frame);
  for (let index = 0; index < 4; index += 1) {
    const t = play.elapsed + index * 1.9;
    const x = center.x - play.direction * index * 22 + Math.sin(t * 2.3) * 12;
    const y = center.y + 10 + Math.sin(t * 3.1) * 8 + Math.cos(t * 1.7) * 6;
    stamp(frame, BAT[beat(play, 9, 2) ^ (index % 2)], x, y);
  }
}

function owl(frame: HappeningFrame): void {
  const { play } = frame;
  const at = position(frame);
  const flap = Math.floor(play.elapsed * 1.6) % 4 === 0 ? 1 : 0;
  stamp(frame, OWL[flap], at.x, at.y + 18 + Math.sin(play.progress * Math.PI * 2) * 6);
}

function crows(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const lead = position(frame);
  const random = dice(play);
  const color = ink(frame, '#1e1c22');
  for (let index = 0; index < 8; index += 1) {
    const lag = index * 13 + random() * 9;
    const bob = Math.sin(play.elapsed * 1.7 + index * 2) * 3;
    const isUp = Math.floor(play.elapsed * (2 + (index % 3) * 0.4) + index) % 2 === 0;
    flapBird(
      surface,
      lead.x - play.direction * lag,
      lead.y + (random() - 0.5) * 14 + bob,
      3,
      isUp,
      color,
    );
  }
}

function lark(frame: HappeningFrame): void {
  const { play, scene, surface } = frame;
  const low = scene.cloudBand.bottom + 34;
  const high = scene.cloudBand.top + 14;
  const rise = phase(play.progress, 0, 0.6);
  const fall = phase(play.progress, 0.88, 1);
  const y = low + (high - low) * rise + (low - high) * fall * fall;
  const hover = Math.sin(play.elapsed * 3) * 1.2;
  const isUp = beat(play, fall > 0 ? 2 : 11, 2) === 0;
  flapBird(surface, play.at.x + hover, y, 2, isUp, ink(frame, '#7a6248'));
}

function kestrel(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const arrive = phase(play.progress, 0, 0.25);
  const stoop = phase(play.progress, 0.78, 1);
  const startX = play.at.x - play.direction * 200;
  const x = startX + (play.at.x - startX) * arrive + play.direction * stoop * 40;
  const y = play.at.y + 10 + stoop * stoop * 70 + Math.sin(play.elapsed * 2) * 0.5;
  if (arrive >= 1 && stoop <= 0) {
    stamp(frame, KESTREL[beat(play, 12, 2)], x, y + 3);
    return;
  }
  flapBird(surface, x, y, stoop > 0 ? 1 : 3, beat(play, 4, 2) === 0, ink(frame, '#b06a3a'));
}

export const SKY_BIRDS: Readonly<Record<string, HappeningArt>> = {
  'geese-v': { behind: geese },
  swallows: { behind: swallows },
  cranes: {
    behind: (frame) => {
      sideFlyers(frame, CRANE, 2, 1.4);
    },
  },
  'buzzard-circle': { behind: buzzard },
  'starling-murmuration': { behind: starlings },
  bats: { behind: bats },
  'owl-flight': { behind: owl },
  'crows-home': { behind: crows },
  lark: { behind: lark },
  'kestrel-hover': { behind: kestrel },
  'duck-line': {
    behind: (frame) => {
      sideFlyers(frame, DUCK, 5, 6, 11);
    },
  },
  'heron-flight': {
    behind: (frame) => {
      sideFlyers(frame, HERON, 1, 1.2);
    },
  },
  'swans-flight': {
    behind: (frame) => {
      sideFlyers(frame, SWAN, 2, 1.6);
    },
  },
};
