import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, lerp, phase, pic, puff, stampFaded } from './kit.ts';
import { LAMPS } from './perches-lamp.ts';
import { ROOFTOPS } from './perches-roof.ts';

/**
Neues in Bäumen, auf Dächern und an der Laterne. Am Baum liegt der Fuß bei `from`,
das Ende des Stamms bei `to` und die Mitte der Krone bei `at`.
*/

const SQUIRREL_COLORS = { r: '#b8582e', t: '#e0a060', d: '#6a3018', k: '#1e1a18', w: '#f0e4d0' };

const SQUIRREL_UP: readonly Sprite[] = [
  pic(
    `
    ..tt.d.d
    .ttt.rrr
    .ttttrkd
    .tttrrrr
    .ttt.rrw
    ..ttrrw.
    ...trrw.
    ....rrr.
    ....r.rr
    `,
    SQUIRREL_COLORS,
  ),
  pic(
    `
    .ttt.d.d
    .ttt.rrr
    .ttttrkd
    .tttrrrr
    ..tt.rrw
    ..ttrrw.
    ...trrw.
    ....rrr.
    ...rr.r.
    `,
    SQUIRREL_COLORS,
  ),
];

const SQUIRREL_DOWN: readonly Sprite[] = [
  pic(
    `
    ....rr.r
    ....rrr.
    ...trrw.
    ..ttrrw.
    .tttrrrw
    .ttttrkd
    .ttt.rrr
    .ttt.d.d
    ..tt....
    `,
    SQUIRREL_COLORS,
  ),
  pic(
    `
    ...rr.r.
    ....rrr.
    ...trrw.
    ..ttrrw.
    ..tt.rrw
    .tttrrrr
    .ttttrkd
    .ttt.rrr
    .ttt.d.d
    `,
    SQUIRREL_COLORS,
  ),
];

const JAY_COLORS = {
  p: '#b88a78',
  k: '#22222a',
  w: '#f2f0ea',
  b: '#3a72c8',
  l: '#8ab8f0',
  n: '#2a2a30',
  e: '#f4f4f4',
};

const JAY_PERCHED: readonly Sprite[] = [
  pic(
    `
    ...kwk...
    ..ppppp..
    ..ppkppnn
    ..pppkp..
    .ppppppp.
    .pbbbbp..
    .pbkbbp..
    kkpblbp..
    kkw.pp...
    `,
    JAY_COLORS,
  ),
  pic(
    `
    .........
    ...kwk...
    ..ppppp..
    ..ppkppnn
    ..pppkp..
    .pbbbbp..
    .pbkbbp..
    kkpblbp..
    kkw.pp...
    `,
    JAY_COLORS,
  ),
];

const JAY_FLYING: readonly Sprite[] = [
  pic(
    `
    b.......b
    lb.....bl
    .bb.kk.b.
    ..bbpwenn
    ...ppppp.
    ....kkw..
    `,
    JAY_COLORS,
  ),
  pic(
    `
    .........
    ....kk...
    .bbbpwenn
    bllbbpppb
    b..bkkwb.
    ..b..b...
    `,
    JAY_COLORS,
  ),
];

const CUCKOO_COLORS = {
  g: '#8a96a6',
  d: '#5e6a7c',
  w: '#e8e4d8',
  s: '#6a6a6e',
  y: '#e8c040',
  k: '#1e1e22',
};

const CUCKOO: readonly Sprite[] = [
  pic(
    `
    ....gg...
    ...gggk..
    ...ggyyn.
    ..gggg...
    .ggwwwg..
    .gsswsg..
    .dgwwwg..
    ddgsws...
    dd.www...
    d........
    `,
    { ...CUCKOO_COLORS, n: '#c89a30' },
  ),
  pic(
    `
    .........
    .....gg..
    ....gggk.
    ...gggyyy
    ..gggg.n.
    .ggwwwg..
    .gsswsg..
    ddgwwwg..
    dd.sws...
    d..www...
    `,
    { ...CUCKOO_COLORS, n: '#c89a30' },
  ),
];

const APPLE_COLORS = { r: '#c8302a', h: '#f08070', s: '#5a3a20', g: '#5a9a34' };

const APPLE_ROLL: readonly Sprite[] = [
  pic(
    `
    .sg.
    rhrr
    rrrr
    .rr.
    `,
    APPLE_COLORS,
  ),
  pic(
    `
    .sg.
    rrhr
    rrrr
    .rr.
    `,
    APPLE_COLORS,
  ),
  pic(
    `
    .sg.
    rrrr
    rrhr
    .rr.
    `,
    APPLE_COLORS,
  ),
  pic(
    `
    .sg.
    rrrr
    hrrr
    .rr.
    `,
    APPLE_COLORS,
  ),
];

const CAT_COLORS = { o: '#d8904a', d: '#a8642e', w: '#f2ece0', g: '#7ab040', k: '#2a2420' };

const SITTING_CAT: readonly Sprite[] = [
  pic(
    `
    .d...d.
    .ooooo.
    .ogogo.
    .oowoo.
    ..ooo..
    .ooooo.
    .owwwo.
    .odowo.
    `,
    CAT_COLORS,
  ),
  pic(
    `
    .d...d.
    .ooooo.
    .okoko.
    .oowoo.
    ..ooo..
    .ooooo.
    .owwwo.
    .odowo.
    `,
    CAT_COLORS,
  ),
];

const DORMOUSE_COLORS = { f: '#e8c8a0', e: '#e8b0a8', k: '#16120e', n: '#e08a8a', w: '#f4eee0' };

const DORMOUSE: readonly Sprite[] = [
  pic(
    `
    .ff...ff.
    fefffffef
    .fkfffkf.
    ..ffnff..
    ...fff...
    `,
    DORMOUSE_COLORS,
  ),
  pic(
    `
    .ff...ff.
    fefffffef
    .fffffff.
    ..ffnff..
    ...fff...
    `,
    DORMOUSE_COLORS,
  ),
];

const KITE = pic(
  `
  ....r....
  ...rwr...
  ..rrwrr..
  .rrrwrrr.
  wwwwwwwww
  .yyywyyy.
  ..yywyy..
  ...ywy...
  ....w....
  `,
  { r: '#d8402e', y: '#f0c030', w: '#f4ead0' },
);

const KITE_BOWS = ['#d8402e', '#3a78c8', '#f0c030', '#d8402e', '#3a78c8', '#f0c030'];

function trunkTop(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  return { x: frame.play.from.x, y: frame.play.to.y };
}

function twig(frame: HappeningFrame, x: number, y: number, reach: number): void {
  frame.surface.line(x - reach, y + 1, x + reach, y + 1, ink(frame, '#4a3327'));
  frame.surface.set(x + reach + 1, y, ink(frame, '#5a8a34'));
  frame.surface.set(x - reach - 1, y, ink(frame, '#5a8a34'));
}

function fallingLeaves(frame: HappeningFrame, count: number): void {
  const { play, surface } = frame;
  const random = dice(play, 3);
  const top = frame.play.at.y + 4;
  const leaf = ink(frame, '#6a9a3a');
  for (let index = 0; index < count; index += 1) {
    const seed = random();
    const age = (play.elapsed * 0.35 + seed * 3) % 1;
    const x = play.from.x + (seed - 0.5) * 30 + Math.sin(age * 9 + seed * 6) * 3;
    surface.blend(x, top + age * 34, leaf, 0.8 * fade(play.progress, 0.1));
  }
}

function squirrelChase(frame: HappeningFrame): void {
  const { play } = frame;
  const alpha = fade(play.progress, 0.08);
  for (const chaser of [0, 1]) {
    const run = phase(play.progress - chaser * 0.035, 0.04, 0.92);
    const angle = play.elapsed * 3.4 - chaser * 1.5;
    if (Math.cos(angle) < -0.1 || run <= 0 || run >= 1) {
      continue;
    }
    const height = Math.sin(run * Math.PI);
    const y = lerp(play.from.y - 3, play.to.y + 5, height);
    const frames = run < 0.5 ? SQUIRREL_UP : SQUIRREL_DOWN;
    stampFaded(frame, frames[beat(play, 7, 2)], play.from.x + Math.sin(angle) * 5, y, alpha);
  }
  fallingLeaves(frame, 4);
}

function acornPlace(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  const { play } = frame;
  return { x: play.from.x + play.direction * 9, y: play.to.y - 1 };
}

function jayAcorn(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const perch = acornPlace(frame);
  const face = play.direction === 1 ? -1 : 1;
  const arrival = phase(play.progress, 0, 0.2);
  const leaving = phase(play.progress, 0.78, 1);
  const isHidden = play.progress > 0.6;
  twig(frame, play.from.x + play.direction * 5, perch.y + 1, 6);
  if (arrival < 1 || leaving > 0) {
    const flight = arrival < 1 ? 1 - arrival : leaving;
    const side = arrival < 1 ? -face : face;
    const x = perch.x + side * flight * 70;
    const y = perch.y - flight * 36 + Math.sin(flight * Math.PI) * 6;
    const bird = JAY_FLYING[beat(play, 9, 2)];
    stampFaded(frame, bird, x, y, fade(play.progress, 0.08), arrival < 1 ? face : play.direction);
    if (!isHidden && arrival < 1) {
      surface.rect(x + face * 5, y - 2, 2, 2, ink(frame, '#8a5a2a'));
    }
    return;
  }
  const isPecking = play.progress > 0.5 && play.progress < 0.6 && beat(play, 6, 2) === 1;
  stampFaded(frame, JAY_PERCHED[isPecking ? 1 : 0], perch.x, perch.y, 1, face);
  if (!isHidden) {
    const acornX = perch.x + face * 5;
    surface.rect(acornX, perch.y - 6, 2, 1, ink(frame, '#5a3a20'));
    surface.rect(acornX, perch.y - 5, 2, 2, ink(frame, '#9a6a34'));
    return;
  }
  const crackX = play.from.x + play.direction * 3;
  surface.rect(crackX, perch.y - 5, 1, 3, ink(frame, '#2a1c14'));
  surface.set(crackX + play.direction, perch.y - 4, ink(frame, '#6a8a3a'));
}

function cuckooCall(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x + play.direction * 10;
  const y = lerp(play.to.y, play.at.y, 0.5) + 5;
  const cycle = play.elapsed % 3.2;
  const isCalling = cycle < 0.35 || (cycle > 0.6 && cycle < 1.2);
  twig(frame, x, y, 4);
  stampFaded(frame, CUCKOO[isCalling ? 1 : 0], x, y, fade(play.progress, 0.08), play.direction);
  if (!isCalling) {
    return;
  }
  const burst = cycle < 0.5 ? cycle / 0.35 : (cycle - 0.6) / 0.6;
  const note = rgb('#f4f8ff');
  for (let wave = 0; wave < 2; wave += 1) {
    const reach = 4 + wave * 3 + burst * 2;
    const alpha = (0.65 - wave * 0.25) * (1 - burst * 0.5);
    for (let step = -2; step <= 2; step += 1) {
      surface.blend(
        x + play.direction * (reach + 3 - Math.abs(step) * 0.6),
        y - 7 + step * 1.3,
        note,
        alpha,
      );
    }
  }
}

function appleFall(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const startX = play.at.x + (play.variant - 0.5) * 36;
  const startY = play.at.y + 8 + play.variant * 6;
  const groundY = play.from.y + 4;
  const fall = phase(play.progress, 0.18, 0.46);
  const bounce = phase(play.progress, 0.46, 0.56);
  const small = phase(play.progress, 0.56, 0.62);
  const roll = phase(play.progress, 0.62, 0.94);
  const rolled = 1 - (1 - roll) ** 2;
  const alpha = fade(play.progress, 0.06);
  const x = startX + play.direction * rolled * 20;
  let y = lerp(startY, groundY, fall * fall);
  if (bounce > 0 && bounce < 1) {
    y -= Math.sin(bounce * Math.PI) * 7;
  } else if (small > 0 && small < 1) {
    y -= Math.sin(small * Math.PI) * 2;
  }
  const isHanging = play.progress < 0.18;
  const tremble = isHanging && play.progress > 0.08 ? Math.round(Math.sin(play.elapsed * 30)) : 0;
  if (fall > 0) {
    puff(surface, x, groundY, 2.5, ink(frame, '#1c3a22'), 0.22 * fall * alpha);
  }
  const spin = Math.floor(rolled * 14) % 4;
  stampFaded(frame, APPLE_ROLL[isHanging ? 0 : spin], x + tremble, y, alpha);
  if (fall > 0.97 && bounce < 0.2) {
    for (const side of [-1, 1]) {
      surface.blend(x + side * 3, groundY - 1, ink(frame, '#cfe0a0'), 0.7);
    }
  }
}

function catInTree(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const top = trunkTop(frame);
  const side = play.direction === 1 ? -1 : 1;
  const x = top.x + side * 10;
  const y = top.y - 2;
  twig(frame, x - side * 3, y + 1, 7);
  const swish = Math.sin(play.elapsed * 2.2);
  const isBlinking = play.elapsed % 5 > 4.7;
  const tail = ink(frame, '#a8642e');
  for (let link = 0; link < 7; link += 1) {
    surface.set(x + side * 4 + swish * link * 0.45 * side, y + 1 + link, tail);
  }
  stampFaded(frame, SITTING_CAT[isBlinking ? 1 : 0], x, y, fade(play.progress, 0.08));
  const isMewing = play.elapsed % 9 > 7.5 && beat(play, 5, 2) === 0;
  if (!isMewing) {
    return;
  }
  surface.blend(x + side * 6, y - 6, rgb('#f4f8ff'), 0.6);
  surface.blend(x + side * 7, y - 7, rgb('#f4f8ff'), 0.4);
}

function dormouse(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x;
  const y = play.to.y + 12;
  const peek = Math.min(phase(play.progress, 0.08, 0.2), 1 - phase(play.progress, 0.82, 0.94));
  const hole = ink(frame, '#1c120c');
  const alpha = fade(play.progress, 0.08);
  for (let row = -6; row <= 2; row += 1) {
    for (let column = -5; column <= 5; column += 1) {
      if ((column / 5.2) ** 2 + ((row + 2) / 3.8) ** 2 <= 1) {
        surface.blend(x + column, y + row, hole, alpha);
      }
    }
  }
  surface.rect(x - 3, y - 6, 4, 1, ink(frame, '#6a4a34'));
  if (peek <= 0) {
    return;
  }
  const isBlinking = play.elapsed % 3.4 > 3.15;
  stampFaded(frame, DORMOUSE[isBlinking ? 1 : 0], x, y + 2 - peek * 2, peek);
  if (!isBlinking && peek > 0.9) {
    surface.set(x - 2, y - 2, rgb('#f8f4d8'));
    surface.set(x + 2, y - 2, rgb('#f8f4d8'));
  }
  const whisker = ink(frame, '#e8e0d0');
  const twitch = beat(play, 7, 2);
  for (const side of [-1, 1]) {
    surface.blend(x + side * 5, y - 2 + twitch, whisker, 0.7 * peek);
    surface.blend(x + side * 6, y - 1 - twitch, whisker, 0.5 * peek);
  }
  if (play.progress > 0.4 && play.progress < 0.65) {
    surface.rect(x - 1, y + 2, 2, 2, ink(frame, '#9a6a34'));
  }
}

function kiteInTree(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.1);
  const sway = Math.sin(play.elapsed * 0.9) * 1.2;
  const x = play.at.x + play.direction * 7 + sway;
  const y = play.at.y + 2 + Math.sin(play.elapsed * 1.3) * 0.8;
  const string = ink(frame, '#f0e8d0');
  for (let drop = 0; drop < 26; drop += 1) {
    surface.blend(
      x + Math.sin(drop * 0.2 + play.elapsed) * (drop / 12),
      y + 5 + drop,
      string,
      0.35 * alpha,
    );
  }
  for (const [index, color] of KITE_BOWS.entries()) {
    const wave = Math.sin(play.elapsed * 3 - index * 0.8) * (1 + index * 0.35);
    const bow = ink(frame, color);
    surface.blend(x + wave, y + 6 + index * 3, bow, alpha);
    surface.blend(x + wave + 1, y + 6 + index * 3, bow, alpha);
    surface.blend(x + wave + 0.5, y + 5 + index * 3, ink(frame, '#f4ead0'), alpha * 0.8);
  }
  stampFaded(frame, KITE, x, y + 5, alpha, Math.sin(play.elapsed * 0.9) > 0 ? 1 : -1);
}

const TREES: Readonly<Record<string, HappeningArt>> = {
  'squirrel-chase': { amid: squirrelChase },
  'jay-acorn': { amid: jayAcorn },
  cuckoo: { amid: cuckooCall },
  'apple-fall': { amid: appleFall },
  'cat-in-tree': { amid: catInTree },
  dormouse: { amid: dormouse },
  'kite-in-tree': { amid: kiteInTree },
};

export const PERCHES: Readonly<Record<string, HappeningArt>> = {
  ...TREES,
  ...ROOFTOPS,
  ...LAMPS,
};
