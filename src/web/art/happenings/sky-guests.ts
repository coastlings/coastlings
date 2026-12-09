import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import {
  beat,
  fade,
  ink,
  lerp,
  phase,
  pic,
  puff,
  shine,
  stamp,
  stampFaded,
  withRest,
} from './kit.ts';
import { SKY_GUESTS_BIRDS } from './sky-guests-birds.ts';
import { SKY_GUESTS_CRAFT } from './sky-guests-craft.ts';

/**
Neue Gäste am Himmel: Eulen, Greife, Flieger und Nachtwunder. Die Eulen
stehen hier, Vögel und Flieger in den beiden Nachbardateien.
*/

const BARN = {
  g: '#dcab62',
  G: '#8f6434',
  w: '#f8f3e8',
  r: '#b0733f',
  s: '#9a8a7c',
  k: '#1c120e',
  b: '#e8d2b0',
  e: '#a8805a',
  y: '#b0a090',
};

const BARN_FLIGHT: readonly Sprite[] = [
  pic(
    `
    ......gG.......
    .....gggG......
    .....ggggG.....
    ......gggg..gg.
    ...Gwwgggggggwr
    ..Gwwwwwwwgwkwb
    ....wwwwwwwgwww
    .......ww..gg..
    ...............
    ...............
    `,
    BARN,
  ),
  pic(
    `
    ...............
    ...............
    ...............
    .....GGGGGG.gg.
    ...Ggggggggggwr
    ..Gwwwwwwwgwkwb
    ....wwwwwwwgwww
    .......ww..gg..
    ...............
    ...............
    `,
    BARN,
  ),
  pic(
    `
    ...............
    ...............
    ...............
    ...........gg..
    ...Gwwwwwwwggwr
    ..Gwwwgggggggkb
    ....wgggggGgwww
    .....gggG...gg.
    ....gggG.......
    ....GG.........
    `,
    BARN,
  ),
];

const BARN_HEADS: Readonly<Record<'front' | 'side' | 'blink', Sprite>> = {
  front: pic(
    `
    .gg.gg.
    grwgwrg
    rwwwwwr
    rkwwwkr
    .rwbwr.
    ..rwr..
    `,
    BARN,
  ),
  side: pic(
    `
    .ggg.gg.
    ggrwwgwr
    ggrwwwwr
    ggrwkwkr
    .ggrwbwr
    ..ggrwr.
    `,
    BARN,
  ),
  blink: pic(
    `
    .gg.gg.
    grwgwrg
    rwwwwwr
    rewwwer
    .rwbwr.
    ..rwr..
    `,
    BARN,
  ),
};

const BARN_BODY: readonly Sprite[] = [
  pic(
    `
    gGwwwGg
    gGwswGg
    gGwwwGg
    .Gwswg.
    ..y.y..
    `,
    BARN,
  ),
  pic(
    `
    ggGwwwGgg
    ggGwswGgg
    .gGwwwGg.
    ..Gwswg..
    ...y.y...
    `,
    BARN,
  ),
];

const BARN_MANTLE = pic(
  `
  gG...........Gg
  ggG.Grrwrr.Ggg.
  gggGgwwswwgGggg
  .gggGwwwwwGggg.
  ..ggggGwswGgg..
  ....gGGGGGg....
  `,
  BARN,
);

const LITTLE = {
  b: '#7d5c3e',
  d: '#5a412c',
  w: '#efe6d2',
  p: '#e6d8bc',
  o: '#d8c08a',
  y: '#f2c93a',
  k: '#1e1612',
  f: '#9a8a70',
};

type Gaze = 'left' | 'front' | 'right' | 'blink';

const LITTLE_HEADS: Readonly<Record<Gaze, Sprite>> = {
  front: pic(
    `
    ..bbbbb..
    .bwbwbwb.
    bpppbpppb
    byyybyyyb
    bykybykyb
    .bppoppb.
    `,
    LITTLE,
  ),
  left: pic(
    `
    ..bbbbb..
    .bwbwbwb.
    bpppbpppb
    byyybyyyb
    bkyybkyyb
    .bppoppb.
    `,
    LITTLE,
  ),
  right: pic(
    `
    ..bbbbb..
    .bwbwbwb.
    bpppbpppb
    byyybyyyb
    byykbyykb
    .bppoppb.
    `,
    LITTLE,
  ),
  blink: pic(
    `
    ..bbbbb..
    .bwbwbwb.
    bpppbpppb
    bdddbdddb
    byyybyyyb
    .bppoppb.
    `,
    LITTLE,
  ),
};

const LITTLE_BODY = pic(
  `
  bbwpppwbb
  bwbpwpbwb
  dbpwpwpbd
  .dbpppbd.
  ..f...f..
  `,
  LITTLE,
);

const LITTLE_FLIGHT: readonly Sprite[] = [
  pic(
    `
    ..bd.....
    ..bbd....
    ...bbd.bb
    .dbbbbbyb
    ..bpwpbbo
    ....pp...
    `,
    LITTLE,
  ),
  pic(
    `
    .........
    .........
    .......bb
    .dbbbbbyb
    ..bbbbbbo
    ...bbd...
    ..bd.....
    `,
    LITTLE,
  ),
];

const RIDGE_DROP = 11;

function headGaze(play: HappeningFrame['play'], period: number): 'left' | 'front' | 'right' {
  const slot = Math.floor(play.elapsed / period + play.variant * 7) % 6;
  return slot === 1 || slot === 2 ? 'right' : slot === 4 ? 'left' : 'front';
}

function isBlinking(play: HappeningFrame['play'], every: number): boolean {
  return (play.elapsed + play.variant * every) % every < 0.22;
}

/**
Ankommen, sitzen, abfliegen: wie weit der Vogel gerade vom Sitzplatz entfernt ist.
*/
function arrival(progress: number, land: number, leave: number): number {
  if (progress < land) {
    return 1 - progress / land;
  }
  return progress > leave ? (progress - leave) / (1 - leave) : 0;
}

function barnOwlSitting(frame: HappeningFrame, x: number, y: number, alpha: number): void {
  const { play } = frame;
  const isRuffling = (play.elapsed + play.variant * 9) % 11 < 0.6;
  const body = BARN_BODY[isRuffling ? 1 : 0];
  stampFaded(frame, body, x, y, alpha);
  const gaze = isBlinking(play, 4.3) ? 'blink' : headGaze(play, 2.6);
  const head = gaze === 'left' || gaze === 'right' ? BARN_HEADS.side : BARN_HEADS[gaze];
  const tilt = Math.sin(play.elapsed * 0.7) > 0.93 ? 1 : 0;
  stampFaded(
    frame,
    head,
    x + (gaze === 'left' ? -1 : 0),
    y - 4 + tilt,
    alpha,
    gaze === 'left' ? -1 : 1,
  );
}

function barnOwlRoof(frame: HappeningFrame): void {
  const { play } = frame;
  const seatX = play.at.x - 12;
  const seatY = play.at.y + RIDGE_DROP;
  const away = arrival(play.progress, 0.1, 0.9);
  if (away <= 0) {
    barnOwlSitting(frame, seatX, seatY, 1);
    return;
  }
  const side = play.progress < 0.5 ? -play.direction : play.direction;
  const x = seatX + side * away * 120;
  const y = seatY - 3 - Math.sin(away * Math.PI * 0.5) * 40;
  const wing = away < 0.15 ? 0 : beat(play, 3.2, 2);
  stampFaded(frame, BARN_FLIGHT[wing], x, y, fade(1 - away, 0.15) * 0.9 + 0.1, play.direction);
}

/**
Wie hoch die jagende Eule über dem Gras ist und was sie gerade tut.
*/
function huntPose(progress: number): {
  readonly height: number;
  readonly pose: 'fly' | 'hover' | 'drop' | 'ground';
} {
  if (progress < 0.42) {
    return { height: 22, pose: 'fly' };
  }
  if (progress < 0.5) {
    return { height: 22 + Math.sin(phase(progress, 0.42, 0.5) * Math.PI) * 3, pose: 'hover' };
  }
  if (progress < 0.56) {
    const drop = phase(progress, 0.5, 0.56);
    return { height: 22 * (1 - drop * drop), pose: 'drop' };
  }
  if (progress < 0.7) {
    return { height: 0, pose: 'ground' };
  }
  const lift = phase(progress, 0.7, 0.82);
  return { height: 22 * Math.sqrt(lift) + phase(progress, 0.82, 1) * 10, pose: 'fly' };
}

function grassFlick(frame: HappeningFrame, x: number, y: number, strength: number): void {
  const { surface } = frame;
  const blade = ink(frame, '#5d8a4a');
  for (let index = 0; index < 6; index += 1) {
    const dx = (index - 2.5) * 3;
    const lean = Math.sign(dx);
    const tall = 2 + (index % 3);
    for (let step = 0; step < tall; step += 1) {
      surface.blend(
        x + dx + lean * step * 0.6,
        y - step,
        blade,
        strength * (1 - step / (tall + 1)),
      );
    }
  }
}

function owlHunt(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = withRest(play.progress, 0.42, 0.7);
  const x = lerp(play.from.x, play.to.x, t);
  const ground = lerp(play.from.y, play.to.y, t);
  const { height, pose } = huntPose(play.progress);
  const alpha = fade(play.progress, 0.08);
  puff(
    surface,
    x,
    ground + 1,
    4 + height * 0.08,
    ink(frame, '#1e2a24'),
    0.18 * alpha * (1 - height / 40),
  );
  if (pose === 'ground') {
    const settle = phase(play.progress, 0.56, 0.6);
    grassFlick(frame, x, ground + 1, 0.8 * (1 - settle * 0.6));
    stampFaded(frame, BARN_MANTLE, x, ground, alpha);
    const gaze = isBlinking(play, 2.5) ? 'blink' : headGaze(play, 0.7);
    const head = gaze === 'front' || gaze === 'blink' ? BARN_HEADS[gaze] : BARN_HEADS.side;
    stampFaded(frame, head, x, ground - 4, alpha, gaze === 'left' ? -1 : 1);
    return;
  }
  const flutter = pose === 'hover' ? beat(play, 7, 2) : pose === 'drop' ? 2 : glideBeat(play);
  stampFaded(frame, BARN_FLIGHT[flutter], x, ground - height, alpha, play.direction);
}

/**
Eulen schlagen ein paarmal tief und gleiten dann lautlos.
*/
function glideBeat(play: HappeningFrame['play']): number {
  const cycle = (play.elapsed * 1.1) % 3;
  return cycle < 1.4 ? beat(play, 2.6, 2) : 1;
}

function littleOwlSitting(frame: HappeningFrame, x: number, y: number): void {
  const { play, surface, theme } = frame;
  const mothAngle = play.elapsed * 1.7;
  const mothX = x + Math.sin(mothAngle) * 9 + Math.sin(mothAngle * 2.3) * 2;
  const mothY = y + 7 + Math.cos(mothAngle * 1.3) * 3;
  const lit = rgb('#f6ecc8');
  const mothAlpha = 0.9 * Math.max(0.4, theme.lamps);
  surface.blend(mothX, mothY, lit, mothAlpha);
  if (beat(play, 9, 2) === 0) {
    surface.blend(mothX - 1, mothY - 1, lit, mothAlpha * 0.8);
    surface.blend(mothX + 1, mothY - 1, lit, mothAlpha * 0.8);
  }
  const look = mothX - x;
  const gaze: Gaze = isBlinking(play, 3.7)
    ? 'blink'
    : look > 3
      ? 'right'
      : look < -3
        ? 'left'
        : 'front';
  const isCurious = (play.elapsed + play.variant * 5) % 7 < 1.2;
  const bob = isCurious ? Math.round(Math.abs(Math.sin(play.elapsed * 9)) * 2) : 0;
  stamp(frame, LITTLE_BODY, x, y);
  stamp(frame, LITTLE_HEADS[gaze], x, y - 5 + bob - (isCurious ? 1 : 0));
  shine(surface, x, y - 1, rgb('#ffd890'), 0.12 * theme.lamps);
  if (gaze === 'blink') {
    return;
  }
  const eyeY = y - 6 + bob - (isCurious ? 1 : 0);
  surface.glow(x - 2, eyeY, rgb('#ffe9a0'), 0.3 * theme.lamps);
  surface.glow(x + 2, eyeY, rgb('#ffe9a0'), 0.3 * theme.lamps);
}

function owlLamp(frame: HappeningFrame): void {
  const { play } = frame;
  const seatX = play.at.x;
  const seatY = play.at.y - 5;
  const away = arrival(play.progress, 0.14, 0.88);
  if (away <= 0) {
    littleOwlSitting(frame, seatX, seatY);
    return;
  }
  const isLeaving = play.progress > 0.5;
  const side = isLeaving ? play.direction : -play.direction;
  const x = seatX + side * away * 90;
  const y =
    seatY -
    2 -
    Math.sin(away * Math.PI * 0.5) * 34 +
    Math.sin(play.elapsed * 9) * (away < 0.2 ? 1 : 0);
  const wing = LITTLE_FLIGHT[beat(play, away < 0.2 ? 10 : 5, 2)];
  stampFaded(frame, wing, x, y, fade(1 - away, 0.15) * 0.9 + 0.1, play.direction);
}

export const SKY_GUESTS: Readonly<Record<string, HappeningArt>> = {
  'owl-hunt': { amid: owlHunt },
  'barn-owl-roof': { amid: barnOwlRoof },
  'owl-lamp': { amid: owlLamp },
  ...SKY_GUESTS_BIRDS,
  ...SKY_GUESTS_CRAFT,
};
