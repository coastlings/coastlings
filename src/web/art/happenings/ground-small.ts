import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, phase, pic, stampFaded, stride, withRest } from './kit.ts';

/**
Kleine Tiere im Gras: Igel, Maulwurf, Schnecke, Maus, Amsel, Käfer, Kröte, Elster
und ein Reigen Glühwürmchen. Sie sind winzig und bewegen sich gemächlich.
*/

const HEDGEHOG: readonly Sprite[] = [
  pic(
    `
    ..lsls...
    .slslsl..
    slslsssbk
    ..b..b...
    `,
    { s: '#5a4434', l: '#a08a6a', b: '#c8a880', k: '#1a1614' },
  ),
  pic(
    `
    ..lsls...
    .slslsl..
    slslsssbk
    .b..b....
    `,
    { s: '#5a4434', l: '#a08a6a', b: '#c8a880', k: '#1a1614' },
  ),
];

const MOLE = pic(
  `
  .kkk.
  kkkkn
  `,
  { k: '#2a2428', n: '#e0a0a0' },
);

const SNAIL = pic(
  `
  .sss..k
  ssyss.g
  sysss.g
  ggggggg
  `,
  { s: '#a0703a', y: '#e8c870', g: '#9a9a8a', k: '#3a3a34' },
);

const MOUSE: readonly Sprite[] = [
  pic(
    `
    ..gg.
    ggggn
    `,
    { g: '#8a8078', n: '#e0a0a0' },
  ),
  pic(
    `
    ..g..
    ggggn
    `,
    { g: '#8a8078', n: '#e0a0a0' },
  ),
];

const BLACKBIRD: readonly Sprite[] = [
  pic(
    `
    ...kk.
    ..kkko
    kkkkk.
    .kkk..
    ..o...
    `,
    { k: '#1e1c20', o: '#e0902a' },
  ),
  pic(
    `
    ......
    ......
    kkkkk.
    .kkkkk
    ..o..o
    `,
    { k: '#1e1c20', o: '#e0902a' },
  ),
];

const BEETLE = pic(
  `
  .kk
  kkk
  k.k
  `,
  { k: '#1e2228' },
);

const TOAD: readonly Sprite[] = [
  pic(
    `
    .k.k.
    bbbbb
    blbbb
    `,
    { b: '#8a6a44', l: '#c8a870', k: '#2a2018' },
  ),
  pic(
    `
    ..k.k
    .bbbb
    bbbbl
    `,
    { b: '#8a6a44', l: '#c8a870', k: '#2a2018' },
  ),
];

const MAGPIE: readonly Sprite[] = [
  pic(
    `
    ......kk.
    .....kkkk
    kk..kwwk.
    .kkkwwww.
    ....kkk..
    .....k.k.
    `,
    { k: '#1a1c24', w: '#f4f2ec' },
  ),
  pic(
    `
    .........
    .........
    k.....kk.
    .kk.kwkkk
    ...kwwwwk
    ....kk.k.
    `,
    { k: '#1a1c24', w: '#f4f2ec' },
  ),
];

function hedgehog(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.35, 0.5);
  const { x, y, step } = stride(frame, t, 1.5);
  stampFaded(frame, HEDGEHOG[step], x, y, fade(play.progress, 0.06), play.direction);
}

function mole(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const grow = phase(play.progress, 0.08, 0.5);
  const alpha = fade(play.progress, 0.05);
  const earth = ink(frame, '#5a4030');
  const width = Math.round(grow * 4);
  for (let row = 0; row <= Math.round(grow * 3); row += 1) {
    const half = Math.max(0, width - row);
    for (let column = -half; column <= half; column += 1) {
      surface.blend(x + column, y - row, row === 0 ? ink(frame, '#4a3426') : earth, alpha);
    }
  }
  if (grow > 0 && grow < 1 && Math.floor(play.elapsed * 5) % 2 === 0) {
    surface.blend(x + (play.elapsed % 2 > 1 ? 3 : -3), y - 4, earth, alpha);
  }
  const peek = phase(play.progress, 0.5, 0.62) - phase(play.progress, 0.78, 0.86);
  if (peek > 0) {
    stampFaded(frame, MOLE, x, y - 3 - Math.round(peek * 1), peek, play.direction);
  }
}

function snail(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = 0.45 + play.progress * 0.1;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.1);
  const trail = ink(frame, '#e0e8f0');
  const start = stride(frame, 0.45, 1);
  const length = Math.abs(x - start.x);
  for (let back = 3; back < length + 3; back += 1) {
    surface.blend(x - play.direction * back, y, trail, 0.3 * alpha);
  }
  stampFaded(frame, SNAIL, x, y, alpha, play.direction);
}

function mouse(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const dash = (play.progress * 5) % 1;
  const t = (Math.floor(play.progress * 5) + Math.min(1, dash / 0.4)) / 5;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.08);
  stampFaded(frame, MOUSE[dash < 0.4 ? beat(play, 10, 2) : 0], x, y, alpha, play.direction);
  const tail = ink(frame, '#b8a8a0');
  surface.blend(x - play.direction * 3, y, tail, alpha);
  surface.blend(x - play.direction * 4, y - 1, tail, alpha);
  surface.blend(x - play.direction * 5, y - 1, tail, alpha);
}

function blackbirdWorm(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const pull = phase(play.progress, 0.35, 0.7);
  const isPecking = pull > 0 && pull < 1;
  const hop = phase(play.progress, 0, 0.3);
  const bx = x - play.direction * (1 - hop) * 10;
  const by = y - Math.round(Math.abs(Math.sin(hop * Math.PI * 3)) * 2);
  stampFaded(
    frame,
    BLACKBIRD[isPecking ? 1 : 0],
    bx,
    by,
    fade(play.progress, 0.06),
    play.direction,
  );
  if (isPecking) {
    const worm = ink(frame, '#d88a8a');
    const length = Math.round(pull * 4);
    for (let part = 0; part <= length; part += 1) {
      surface.set(bx + play.direction * 3, y - 1 - length + part + 1, worm);
    }
  } else if (play.progress >= 0.7 && play.progress < 0.8) {
    surface.set(bx + play.direction * 3, y - 3, ink(frame, '#d88a8a'));
  }
}

function dungBeetle(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = 0.3 + play.progress * 0.4;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.08);
  const ballX = x + play.direction * 3;
  surface.disc(ballX, y - 2, 2, 2, ink(frame, '#7a5a3a'));
  const angle = Math.floor(play.elapsed * 3) * (Math.PI / 2) * play.direction;
  surface.set(
    ballX + Math.round(Math.cos(angle)),
    y - 2 + Math.round(Math.sin(angle)),
    ink(frame, '#9a7a54'),
  );
  stampFaded(frame, BEETLE, x, y, alpha, play.direction);
}

function toad(frame: HappeningFrame): void {
  const { play } = frame;
  const crawl = (play.elapsed * 0.5) % 1;
  const t = 0.2 + play.progress * 0.6;
  const { x, y } = stride(frame, t, 1);
  const hop = crawl < 0.15 ? Math.round(Math.sin((crawl / 0.15) * Math.PI) * 2) : 0;
  stampFaded(
    frame,
    TOAD[crawl < 0.15 ? 1 : 0],
    x,
    y - hop,
    fade(play.progress, 0.08),
    play.direction,
  );
}

function magpie(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const cycle = (play.elapsed * 0.7) % 1;
  const t = withRest(play.progress, 0.55, 0.7);
  const { x, y } = stride(frame, t * 0.6 + 0.2, 1);
  const hop = cycle < 0.3 ? Math.round(Math.sin((cycle / 0.3) * Math.PI) * 3) : 0;
  const isPecking = cycle > 0.55 && cycle < 0.75;
  stampFaded(
    frame,
    MAGPIE[isPecking ? 1 : 0],
    x,
    y - hop,
    fade(play.progress, 0.06),
    play.direction,
  );
  if (play.progress > 0.62) {
    surface.set(x + play.direction * 4, y - 4 + (isPecking ? 2 : 0), ink(frame, '#f0d050'));
  }
}

function fireflyDance(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const glow = rgb('#e8ff7a');
  const alpha = fade(play.progress, 0.15);
  for (let fly = 0; fly < 12; fly += 1) {
    const speed = 0.5 + random() * 0.4;
    const angle = play.elapsed * speed + (fly / 12) * Math.PI * 2;
    const x = play.at.x + Math.sin(angle) * 14 + Math.sin(angle * 2) * 4;
    const y = play.at.y - 10 + Math.sin(angle * 2) * 6 - random() * 6;
    const pulse = 0.55 + 0.45 * Math.sin(play.elapsed * 1.7 + fly * 1.3);
    surface.glow(x, y, glow, 0.85 * pulse * alpha);
    surface.glow(x + 1, y, glow, 0.25 * pulse * alpha);
    surface.glow(x, y + 1, glow, 0.25 * pulse * alpha);
  }
}

export const GROUND_SMALL: Readonly<Record<string, HappeningArt>> = {
  hedgehog: { amid: hedgehog },
  mole: { amid: mole },
  snail: { amid: snail },
  mouse: { amid: mouse },
  'blackbird-worm': { amid: blackbirdWorm },
  'dung-beetle': { amid: dungBeetle },
  toad: { amid: toad },
  magpie: { amid: magpie },
  'firefly-dance': { amid: fireflyDance },
};
