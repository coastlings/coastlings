import type { Sprite } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, foam, ink, lerp, phase, pic, ripple, stampFaded, wake } from './kit.ts';
import { glide, POND_GUESTS_LATE } from './pond-guests-late.ts';

/**
Neue Gäste am und im Teich: Schildkröte, Wasserläufer, Gänse, Haubentaucher und
Seerose; die übrigen stehen in `pond-guests-late.ts`.
*/

const TURTLE_COLORS = {
  d: '#4e5a34',
  g: '#86964e',
  h: '#8ea25c',
  k: '#1e1e18',
  p: '#cdbb80',
  l: '#6a7a44',
};

const TURTLE: readonly Sprite[] = [
  pic(
    `
    ...dddd....
    ..dgdgdd.h.
    .dgdgdgddhhk
    .dddddddd.hh
    .llppppppl..
    ..l......l..
    `,
    TURTLE_COLORS,
  ),
  pic(
    `
    ...dddd....
    ..dgdgdd...
    .dgdgdgddhk.
    .dddddddhhh.
    .llppppppl..
    ..l......l..
    `,
    TURTLE_COLORS,
  ),
  pic(
    `
    ...dddd....
    ..dgdgdd...
    .dgdgdgddh.
    .dddddddd..
    .llppppppl.
    ..l......l.
    `,
    TURTLE_COLORS,
  ),
];

const GOOSE_COLORS = { g: '#9a8e7e', w: '#d6cebe', o: '#e8904a', k: '#2a2a2a' };

const GOOSE: readonly Sprite[] = [
  pic(
    `
    ....ggg......
    ....gkooo....
    ....ggg......
    ....gw.......
    ....gw.......
    ...ggw.......
    .ggggggggg...
    ggggwwwwgggg.
    .gggggggggggg
    ..ggggggggg..
    `,
    GOOSE_COLORS,
  ),
  pic(
    `
    .............
    .............
    .............
    .............
    .............
    .ggggggg.....
    ggggwwwggggg.
    .gggggggggkoo
    ..ggggggggg..
    ...ggggggg...
    `,
    GOOSE_COLORS,
  ),
];

const GREBE_COLORS = {
  c: '#b0683a',
  b: '#3a3430',
  r: '#d03a2a',
  y: '#d8b8a0',
  w: '#f2eee6',
  g: '#6aa04a',
};

const GREBE_SWIMMING = pic(
  `
  ....cc...
  ...cbbr..
  ...bwwyy.
  .bbbbww..
  bbbbbbb..
  `,
  GREBE_COLORS,
);

const GREBE_UPRIGHT: readonly Sprite[] = [
  pic(
    `
    ..cc...
    .cbbr..
    .cbbyyg
    ..bw...
    ..ww...
    .wwww..
    .wwww..
    .wwww..
    ..ww...
    ..bb...
    `,
    GREBE_COLORS,
  ),
  pic(
    `
    ..cc...
    .cbbr..
    .cbbyy.
    ..bw..g
    ..ww...
    .wwww..
    .wwww..
    .wwww..
    ..ww...
    ..bb...
    `,
    GREBE_COLORS,
  ),
];

const LILY_COLORS = { p: '#f4a8c8', w: '#fff4f8', y: '#f6d860' };

const LILY: readonly Sprite[] = [
  pic(
    `
    .p.
    ppp
    .p.
    `,
    LILY_COLORS,
  ),
  pic(
    `
    .p.p.p.
    ppwwwpp
    .ppppp.
    `,
    LILY_COLORS,
  ),
  pic(
    `
    .pp.p.pp.
    ppwwwwwpp
    .pwwyywp.
    ..ppyypp.
    `,
    LILY_COLORS,
  ),
];

function turtleSun(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.1);
  const slide = phase(play.progress, 0.86, 1);
  const x = lerp(play.at.x, play.to.x, slide);
  const y = lerp(play.at.y, play.to.y, slide);
  const rhythm = (play.elapsed / 7) % 1;
  const head = slide > 0 ? 1 : rhythm < 0.15 ? 2 : rhythm < 0.75 ? 0 : 1;
  stampFaded(frame, TURTLE[head], x, y, slide > 0 ? 1 - slide : alpha, play.direction);
  if (slide > 0) {
    ripple(surface, x, y, 1 + slide * 7, foam(frame), 0.6 * (1 - slide));
  }
}

function waterStriders(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.12);
  const body = ink(frame, '#2e2e2a');
  const leg = ink(frame, '#6a6a60');
  const span = play.to.x - play.from.x;
  for (let strider = 0; strider < 5; strider += 1) {
    const cycle = play.elapsed / 1.6 + strider * 0.37;
    const segment = Math.floor(cycle);
    const within = cycle - segment;
    const here = dice(play, segment * 5 + strider);
    const before = dice(play, (segment - 1) * 5 + strider);
    const dart = Math.min(1, within / 0.18);
    const x = play.from.x + span * lerp(before(), here(), dart);
    const y = play.from.y + lerp(before() * 6 - 3, here() * 6 - 3, dart);
    surface.blend(x, y, body, alpha);
    surface.blend(x + 1, y, body, alpha);
    surface.blend(x - 1, y - 1, leg, 0.8 * alpha);
    surface.blend(x + 2, y - 1, leg, 0.8 * alpha);
    surface.blend(x - 1, y + 1, leg, 0.8 * alpha);
    surface.blend(x + 2, y + 1, leg, 0.8 * alpha);
    if (within > 0.18 && within < 0.9) {
      ripple(surface, x + 0.5, y, 1 + (within - 0.18) * 5, foam(frame), 0.5 * (1 - within) * alpha);
    }
  }
}

function geese(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.08);
  for (const [index, gap] of [0, 15].entries()) {
    const lead = glide(frame);
    const x = lead.x - play.direction * gap;
    const y = lead.y + index * 2;
    const isDipping = (play.elapsed / 5.5 + index * 0.45) % 1 < 0.12;
    wake(surface, x - play.direction * 5, y, play.direction, 10, foam(frame));
    stampFaded(frame, GOOSE[isDipping ? 1 : 0], x, y, alpha, play.direction);
  }
}

function grebeDance(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.1);
  const meet = phase(play.progress, 0, 0.3);
  const part = phase(play.progress, 0.8, 1);
  const isDancing = play.progress >= 0.33 && play.progress < 0.78;
  const gap = lerp(lerp(40, 7, meet), 40, part);
  for (const side of [-1, 1] as const) {
    const sway = Math.sin(play.elapsed * 3.2) * 1.2 * side;
    const bx = x + side * (isDancing ? 5 : gap / 2) + (isDancing ? sway : 0);
    wake(surface, bx - side * 3, y, -side as 1 | -1, 4, foam(frame));
    if (isDancing) {
      const bob = beat(play, 2.4, 2);
      stampFaded(frame, GREBE_UPRIGHT[bob], bx, y, alpha, -side as 1 | -1);
      ripple(surface, bx, y + 1, 3 + (play.elapsed % 1) * 3, foam(frame), 0.35 * alpha);
      continue;
    }
    const facing = (part > 0 ? side : -side) as 1 | -1;
    const shake = meet < 1 && beat(play, 5, 2) === 1 ? -1 : 0;
    stampFaded(frame, GREBE_SWIMMING, bx, y + shake, alpha, facing);
  }
}

function paintPad(
  frame: HappeningFrame,
  cx: number,
  cy: number,
  size: number,
  alpha: number,
): void {
  const pad = ink(frame, '#3f8a3a');
  const rim = ink(frame, '#5aa04a');
  for (let row = -2; row <= 2; row += 1) {
    for (let column = -size; column <= size; column += 1) {
      const inside = (column / (size + 0.5)) ** 2 + (row / 2.5) ** 2;
      const isNotch = column > 0 && row === 0 && column < size;
      if (!isNotch && inside < 1) {
        frame.surface.blend(cx + column, cy + row, inside > 0.6 ? rim : pad, 0.9 * alpha);
      }
    }
  }
}

function lilyBloom(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.1);
  paintPad(frame, x, y, 7, alpha);
  paintPad(frame, x - 9, y + 2, 4, alpha);
  paintPad(frame, x + 8, y + 3, 4, alpha);
  const open = phase(play.progress, 0.12, 0.6);
  const stage = open < 0.33 ? 0 : open < 0.8 ? 1 : 2;
  stampFaded(frame, LILY[stage], x, y - 1, alpha);
  if (stage === 2) {
    ripple(surface, x, y + 1, 9 + Math.sin(play.elapsed) * 1.5, foam(frame), 0.25 * alpha);
  }
}

export const POND_GUESTS: Readonly<Record<string, HappeningArt>> = {
  'turtle-sun': { amid: turtleSun },
  'water-strider': { amid: waterStriders },
  'goose-pond': { amid: geese },
  'grebe-dance': { amid: grebeDance },
  'lily-bloom': { amid: lilyBloom },
  ...POND_GUESTS_LATE,
};
