import type { Sprite } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, ink, lerp, phase, pic, stamp } from './kit.ts';

/**
Vögel, die am Himmel zu Gast sind: Seeadler, Möwen, Storch, Mauersegler und Wellensittiche.
Sie ziehen hinter dem Land, damit Bäume und Leuchtturm sie verdecken können.
*/

const EAGLE_COLORS = { b: '#4a3426', l: '#6e5038', k: '#2a1e18', h: '#dccbaa', w: '#f4f0e6' };

const EAGLE: readonly Sprite[] = [
  pic(
    `
    ..........hhh..........
    kk.k......lhl......k.kk
    .kkbbbbbbbbbbbbbbbbbkk.
    ..kbbbbbbblllbbbbbbbk..
    .........bbbbb.........
    ..........www..........
    .........wwwww.........
    `,
    EAGLE_COLORS,
  ),
  pic(
    `
    ..........hhh..........
    ..........lhl..........
    ...bbbbbbbbbbbbbbbbb...
    .kkbbbbbbblllbbbbbbbkk.
    kk.k.....bbbbb.....k.kk
    ..........www..........
    .........wwwww.........
    `,
    EAGLE_COLORS,
  ),
];

const GULL_COLORS = { w: '#f8f8f4', g: '#b4bcc6', k: '#2a2a2e', y: '#e8c040' };

const GULL: readonly Sprite[] = [
  pic(
    `
    ..kgg......
    ....ggg....
    .....ggg.w.
    wwwwwwwwwwy
    ..wwwww....
    ...........
    ...........
    `,
    GULL_COLORS,
  ),
  pic(
    `
    ...........
    ...........
    .........w.
    wwwwwwwwwwy
    ..wwgggg...
    ....ggg....
    .....gk....
    `,
    GULL_COLORS,
  ),
];

const STORK_COLORS = { w: '#f6f4ee', k: '#1e1e22', r: '#d0503a' };

const STORK: readonly Sprite[] = [
  pic(
    `
    .....kk..............
    ......kwww...........
    .......kwww..........
    ........kwww.........
    rrrrrr.wwwwwwwwwwwwrr
    .......wwwwwww.......
    .....................
    .....................
    .....................
    .....................
    `,
    STORK_COLORS,
  ),
  pic(
    `
    .....................
    .....................
    .....................
    .....................
    rrrrrr.wwwwwwwwwwwwrr
    .......wwwwwww.......
    ........wwwk.........
    .......wwwk..........
    ......wwk............
    .....kk..............
    `,
    STORK_COLORS,
  ),
];

const SWIFT: readonly Sprite[] = [
  pic(
    `
    kk.....kk
    ..kk.kk..
    ....k....
    ...k.k...
    `,
    { k: '#2a2a30' },
  ),
  pic(
    `
    .........
    kkkk.kkkk
    ....k....
    ...k.k...
    `,
    { k: '#2a2a30' },
  ),
];

function budgie(body: string, head: string, wing: string): readonly Sprite[] {
  const colors = { c: body, h: head, k: wing };
  return [
    pic(
      `
      ..k...
      ..kk.h
      ccccch
      c.....
      `,
      colors,
    ),
    pic(
      `
      ......
      .....h
      ccccch
      c.kk..
      `,
      colors,
    ),
  ];
}

const BUDGIES: readonly (readonly Sprite[])[] = [
  budgie('#6cc04a', '#f2e05a', '#3a5a30'),
  budgie('#5a9ad8', '#f2f2ee', '#2e4a6a'),
  budgie('#f2d84a', '#f8f0a0', '#9a8a3a'),
  budgie('#6cc04a', '#f2e05a', '#3a5a30'),
  budgie('#9ad0e8', '#f2f2ee', '#4a6a7a'),
];

function eagle(frame: HappeningFrame): void {
  const { play, scene } = frame;
  const angle = play.elapsed * 0.32 * play.direction + play.variant * 6;
  const drift = (play.progress - 0.5) * 120 * play.direction;
  const x = play.at.x + drift + Math.cos(angle) * 44;
  const y = scene.cloudBand.top + 14 + Math.sin(angle) * 9;
  const isFlapping = (play.elapsed + play.variant * 10) % 9 < 1.2;
  stamp(frame, EAGLE[isFlapping ? beat(play, 2.4, 2) : 0], x, y);
}

function gullSquabble(frame: HappeningFrame): void {
  const { play } = frame;
  const center = pointAlong(play, play.progress);
  const swap = phase(play.progress, 0.46, 0.6);
  const chase = Math.sin(play.elapsed * 1.6) * 3;
  const beaks = [0, 1].map((index) => {
    const isFirst = index === 0;
    const lead = isFirst ? lerp(10, -8 + chase, swap) : lerp(-8 + chase, 10, swap);
    const dive = isFirst ? 0 : Math.sin(swap * Math.PI) * 6;
    const x = center.x + play.direction * lead;
    const y = center.y + Math.sin(play.elapsed * (1.3 + index * 0.8)) * 3 + dive;
    const isChasing = isFirst ? swap > 0.5 : swap < 0.5;
    stamp(frame, GULL[(beat(play, isChasing ? 5 : 3.5, 2) + index) % 2], x, y, play.direction);
    return { x: x + play.direction * 5, y: y - 3 };
  });
  const [first, second] = beaks;
  if (first === undefined || second === undefined) {
    return;
  }
  const sag = Math.sin(swap * Math.PI) * 5;
  fish(frame, lerp(first.x, second.x, swap), lerp(first.y, second.y, swap) + sag);
}

function fish(frame: HappeningFrame, x: number, y: number): void {
  const { surface } = frame;
  const silver = ink(frame, '#a8bccc');
  surface.set(x, y, silver);
  surface.set(x, y + 1, silver);
  surface.set(x, y + 2, ink(frame, '#7890a4'));
  surface.set(x - 1, y + 3, silver);
  surface.set(x + 1, y + 3, silver);
}

function storkFlight(frame: HappeningFrame): void {
  const { play } = frame;
  const at = pointAlong(play, play.progress);
  const isFlapping = (play.elapsed + play.variant * 7) % 8 < 2.4;
  const sprite = STORK[isFlapping ? beat(play, 1.6, 2) : 0];
  stamp(frame, sprite, at.x, at.y + Math.sin(play.elapsed * 0.4) * 3, play.direction);
}

function swifts(frame: HappeningFrame): void {
  const { play } = frame;
  const center = pointAlong(play, play.progress);
  const random = dice(play);
  for (let index = 0; index < 6; index += 1) {
    const speed = 2.6 + random() * 1.4;
    const swoop = play.elapsed * speed + index * 1.1;
    const x = center.x - play.direction * index * 9 + Math.sin(swoop) * 18;
    const y = center.y + Math.sin(swoop * 2) * 7 + Math.cos(swoop * 0.7) * 5;
    stamp(frame, SWIFT[(beat(play, 12, 2) + index) % 2], x, y);
  }
}

function budgies(frame: HappeningFrame): void {
  const { play } = frame;
  const center = pointAlong(play, play.progress);
  for (const [index, sprites] of BUDGIES.entries()) {
    const t = play.elapsed * 2.2 + index * 1.7;
    const x = center.x - play.direction * (index * 8 + Math.sin(t * 0.8) * 4);
    const y = center.y + Math.sin(t) * 4 + ((index * 5) % 9) - 4;
    stamp(frame, sprites[(beat(play, 11, 2) + index) % 2], x, y, play.direction);
  }
}

export const SKY_GUESTS_BIRDS: Readonly<Record<string, HappeningArt>> = {
  eagle: { behind: eagle },
  'gull-squabble': { behind: gullSquabble },
  'stork-flight': { behind: storkFlight },
  swifts: { behind: swifts },
  budgies: { behind: budgies },
};
