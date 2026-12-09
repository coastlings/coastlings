import type { Rgb, Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import {
  beat,
  dice,
  fade,
  foam,
  ink,
  lerp,
  phase,
  pic,
  ripple,
  shine,
  stampFaded,
  wake,
  withRest,
} from './kit.ts';

/**
Weitere Gäste am Teich: Molch, Bisamratte, Regenringe, Silberreiher, Ente,
Froschkonzert, Mondspiegelung und der Marienkäfer auf dem Blatt.
*/

const NEWT_COLORS = { d: '#3e3228', o: '#e8802c', k: '#14100c', l: '#2c241c' };

const NEWT: readonly Sprite[] = [
  pic(
    `
    ......dd.
    dddddddkd
    .loloolo.
    l.l...l.l
    `,
    NEWT_COLORS,
  ),
  pic(
    `
    ......dd.
    .dddddddk
    dloloolol
    .l.l.l.l.
    `,
    NEWT_COLORS,
  ),
];

const MUSKRAT = pic(
  `
  ...bbbb....
  .bbbbbbbbe.
  bbbbbbbbbbk
  .nnnnnnnnn.
  `,
  { b: '#6a4a30', k: '#1c1410', n: '#3a2a20', e: '#4a3224' },
);

const EGRET_COLORS = { w: '#f4f4ee', y: '#e8c040', k: '#1e1e1e', l: '#3a3a36', g: '#e0e0d6' };

const EGRET: readonly Sprite[] = [
  pic(
    `
    .....ww.....
    ....wwkyyy..
    .....ww.....
    .....w......
    ....ww......
    ....ww......
    ...wwww.....
    .wwwwwww....
    wwwwwwwg....
    wgwwwwg.....
    ..gggg......
    ...l........
    ...l........
    ...l........
    ..ll........
    `,
    EGRET_COLORS,
  ),
  pic(
    `
    .....ww.....
    ....wwkyyy..
    .....ww.....
    .....w......
    ....ww......
    ....ww......
    ...wwww.....
    .wwwwwww....
    wwwwwwwg....
    wgwwwwg.....
    ..gggg......
    ...l.l......
    ...l.l......
    ...l..l.....
    ..ll..ll....
    `,
    EGRET_COLORS,
  ),
  pic(
    `
    ............
    ............
    ............
    ............
    ............
    ............
    ..wwww.w....
    .wwwwwwww...
    wwwwwww.ww..
    wgwwwg...w..
    ..gggg...wk.
    ...l.....yy.
    ...l.....y..
    ...l........
    ..ll........
    `,
    EGRET_COLORS,
  ),
];

const MALLARD_COLORS = {
  h: '#2e7a5a',
  w: '#f0ece0',
  y: '#e8b83a',
  b: '#8a6a4a',
  g: '#a09a90',
  k: '#1e1e1e',
  o: '#e07a30',
};

const MALLARD = pic(
  `
  ....hhh...
  ...hhhkyy.
  ....hhh...
  ..wwbbb...
  bbbbbbbbgg
  .bbbbbbbg.
  `,
  MALLARD_COLORS,
);

const MALLARD_UPENDED: readonly Sprite[] = [
  pic(
    `
    o.....o
    .o.k.o.
    ..bkb..
    ..bbb..
    .bbbbb.
    .bgggb.
    ..ggg..
    `,
    MALLARD_COLORS,
  ),
  pic(
    `
    .o...o.
    ..o.o..
    ..bkb..
    ..bbb..
    .bbbbb.
    .bgggb.
    ..ggg..
    `,
    MALLARD_COLORS,
  ),
];

const LEAF = pic(
  `
  ..gggggg..
  .gggggggg.
  glgggggglg
  .gllllllg.
  `,
  { g: '#5a9a48', l: '#3e7a38' },
);

const LADYBIRD: readonly Sprite[] = [
  pic(
    `
    ..a.a.
    .rrrr.
    rkrrkr
    `,
    { r: '#d8382a', k: '#1a1414', a: '#2a2420' },
  ),
  pic(
    `
    .a..a.
    .rrrr.
    rkrrkr
    `,
    { r: '#d8382a', k: '#1a1414', a: '#2a2420' },
  ),
];

export function glide(
  frame: HappeningFrame,
  along = frame.play.progress,
): { x: number; y: number } {
  const at = pointAlong(frame.play, along);
  return { x: at.x, y: at.y + Math.round(Math.sin(frame.play.elapsed * 1.3) * 0.4) };
}

function newt(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const crawl = withRest(phase(play.progress, 0.05, 0.9), 0.5, 0.75);
  const t = Math.min(1, crawl) * 0.85;
  const x = lerp(play.to.x, play.from.x, t);
  const y = lerp(play.to.y, play.from.y, t);
  const isMoving = play.progress < 0.45 || play.progress > 0.7;
  const facing = play.from.x >= play.to.x ? 1 : -1;
  stampFaded(frame, NEWT[isMoving ? beat(play, 4, 2) : 0], x, y, fade(play.progress, 0.1), facing);
  if (crawl < 0.3) {
    ripple(surface, play.to.x, play.to.y, 1 + crawl * 12, foam(frame), 0.5 * (1 - crawl / 0.3));
  }
  if (!isMoving) {
    surface.blend(
      x + facing * 3,
      y - 1,
      ink(frame, '#e8802c'),
      0.6 + 0.4 * Math.sin(play.elapsed * 9),
    );
  }
}

function muskrat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = glide(frame);
  const alpha = fade(play.progress, 0.08);
  const d = play.direction;
  for (let back = 3; back <= 18; back += 1) {
    const strength = 0.7 * (1 - back / 20);
    const spread = Math.round(back * 0.3);
    surface.blend(x - d * back, y - spread, foam(frame), strength * alpha);
    surface.blend(x - d * back, y + spread, foam(frame), strength * alpha);
  }
  const tail = ink(frame, '#3a2a20');
  for (let part = 0; part < 7; part += 1) {
    const wave = Math.round(Math.sin(part * 0.9 - play.elapsed * 5));
    surface.blend(x - d * (6 + part), y - 1 + wave, tail, alpha * (1 - part / 9));
  }
  stampFaded(frame, MUSKRAT, x, y, alpha, d);
  const reed = ink(frame, '#6a9a4a');
  for (let along = 0; along < 5; along += 1) {
    surface.blend(x + d * (5 + along), y - 2 - Math.round(along * 0.4), reed, alpha);
  }
}

function rainRings(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.12);
  const span = play.to.x - play.from.x;
  for (let slot = 0; slot < 7; slot += 1) {
    const cycle = play.elapsed / 1.7 + slot * 0.29;
    const segment = Math.floor(cycle);
    const age = cycle - segment;
    const random = dice(play, segment * 7 + slot);
    const x = play.from.x + span * random();
    const y = play.from.y + random() * 8 - 4;
    if (age < 0.12) {
      const fall = age / 0.12;
      surface.blend(x, y - 9 + fall * 8, ink(frame, '#c8dcea'), 0.8 * alpha);
      surface.blend(x, y - 10 + fall * 8, ink(frame, '#c8dcea'), 0.4 * alpha);
      continue;
    }
    const grow = (age - 0.12) / 0.88;
    ripple(surface, x, y, 1 + grow * 10, foam(frame), 0.85 * (1 - grow) * alpha);
    if (grow > 0.25) {
      ripple(surface, x, y, (grow - 0.25) * 8, foam(frame), 0.6 * (1 - grow) * alpha);
    }
    if (grow < 0.2) {
      surface.blend(x, y - 1, foam(frame), 0.9 * alpha);
    }
  }
}

function egret(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const wade = withRest(phase(play.progress, 0.05, 0.95), 0.4, 0.7);
  const t = 0.55 + 0.45 * Math.min(1, wade);
  const x = lerp(play.from.x, play.to.x, t);
  const y = lerp(play.from.y, play.to.y, t);
  const facing = play.to.x >= play.from.x ? 1 : -1;
  const alpha = fade(play.progress, 0.1);
  const isStabbing = play.progress > 0.46 && play.progress < 0.56;
  const isWalking = (play.progress > 0.05 && play.progress < 0.4) || play.progress > 0.7;
  const stance = isStabbing ? 2 : isWalking ? beat(play, 1.4, 2) : 0;
  stampFaded(frame, EGRET[stance], x, y, alpha, facing);
  ripple(surface, x, y + 1, 3 + Math.sin(play.elapsed * 2), foam(frame), 0.35 * alpha);
  if (isStabbing) {
    ripple(surface, x + facing * 5, y + 1, 1 + (play.progress - 0.46) * 40, foam(frame), 0.6);
  }
  if (play.progress >= 0.56 && play.progress < 0.62) {
    surface.blend(x + facing * 4, y - 12, ink(frame, '#c8d4dc'), 0.9);
  }
}

function dabblingDuck(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = glide(frame, play.progress * 0.35 + 0.3);
  const alpha = fade(play.progress, 0.1);
  const d = play.direction;
  const cycle = (play.elapsed / 5) % 1;
  const isUpended = cycle > 0.28 && cycle < 0.7;
  if (!isUpended) {
    wake(surface, x - d * 4, y, d, 5, foam(frame));
    stampFaded(frame, MALLARD, x, y, alpha, d);
    return;
  }
  stampFaded(frame, MALLARD_UPENDED[beat(play, 5, 2)], x + d * 2, y + 1, alpha, d);
  ripple(surface, x + d * 2, y + 1, 3 + (play.elapsed % 1) * 4, foam(frame), 0.5 * alpha);
}

function frogChorus(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.12);
  const random = dice(play);
  const span = play.to.x - play.from.x;
  const skin = ink(frame, '#1e3a24');
  const eye: Rgb = rgb('#e8f08a');
  for (let frog = 0; frog < 9; frog += 1) {
    const x = Math.round(play.from.x + span * random());
    const y = Math.round(play.from.y + random() * 10 - 5);
    const period = 1.3 + random() * 1.4;
    const cycle = (play.elapsed / period + random()) % 1;
    surface.blend(x, y, skin, 0.85 * alpha);
    surface.blend(x + 1, y, skin, 0.85 * alpha);
    surface.blend(x - 1, y, skin, 0.85 * alpha);
    const isBlinking = cycle > 0.9;
    if (!isBlinking) {
      shine(surface, x - 1, y - 1, eye, 0.9 * alpha);
      shine(surface, x + 1, y - 1, eye, 0.9 * alpha);
    }
    if (cycle >= 0.3) {
      continue;
    }
    const swell = Math.sin((cycle / 0.3) * Math.PI);
    surface.blend(x, y + 1, ink(frame, '#f4eeb0'), 0.8 * swell * alpha);
    ripple(surface, x, y + 1, 2 + cycle * 18, foam(frame), 0.5 * (1 - cycle / 0.3) * alpha);
  }
}

function moonReflection(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.15);
  const glow = rgb('#f6ecb8');
  for (let row = 0; row < 12; row += 1) {
    const wobble = Math.sin(play.elapsed * 1.8 + row * 1.3) * 1.6;
    const half = Math.round(lerp(4, 1, row / 11) + Math.sin(play.elapsed * 2.4 + row) * 0.8);
    const shimmer = 0.55 + 0.35 * Math.sin(play.elapsed * 3 + row * 2.1);
    for (let column = -half; column <= half; column += 1) {
      const isGap = (column + row + Math.floor(play.elapsed * 2)) % 4 === 0;
      surface.blend(
        play.at.x + wobble + column,
        play.at.y - 6 + row,
        glow,
        (isGap ? 0.25 : shimmer) * alpha,
      );
    }
  }
  for (let spark = 0; spark < 4; spark += 1) {
    const age = (play.elapsed * 0.9 + spark * 0.25) % 1;
    const random = dice(play, Math.floor(play.elapsed * 0.9 + spark * 0.25) * 4 + spark);
    surface.blend(
      play.at.x + (random() - 0.5) * 18,
      play.at.y - 5 + random() * 11,
      glow,
      Math.sin(age * Math.PI) * 0.9 * alpha,
    );
  }
}

function leafSailor(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = glide(frame);
  const alpha = fade(play.progress, 0.1);
  wake(surface, x - play.direction * 5, y, play.direction, 7, foam(frame));
  stampFaded(frame, LEAF, x, y, alpha, play.direction);
  stampFaded(frame, LADYBIRD[beat(play, 2, 2)], x, y - 3, alpha, play.direction);
}

export const POND_GUESTS_LATE: Readonly<Record<string, HappeningArt>> = {
  newt: { amid: newt },
  muskrat: { amid: muskrat },
  'rain-rings': { amid: rainRings },
  egret: { amid: egret },
  'dabbling-duck': { amid: dabblingDuck },
  'frog-chorus': { amid: frogChorus },
  'moon-reflection': { amid: moonReflection },
  'leaf-sailor': { amid: leafSailor },
};
