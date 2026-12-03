import type { Sprite } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, foam, ink, lerp, phase, pic, ripple, stamp } from './kit.ts';
import { FROG } from './pond.ts';
import { HERON } from './sky-birds.ts';

/**
Am Teichufer, zwischen Gras und Wasser: der Reiher, ein Frosch, der Eisvogel und die Bachstelze.
*/

const HERON_COLORS = { g: '#7f8893', w: '#d8dce0', y: '#d9a640', l: '#5d5544', k: '#2e3238' };

const HERON_STANDING: readonly Sprite[] = [
  pic(
    `
    ...kk...
    ..wwwyyy
    ...ww...
    ....g...
    ....g...
    ...gg...
    ..gggg..
    .ggggg..
    gggggg..
    .ggggg..
    ..gg....
    ...l....
    ...l....
    ..ll....
    `,
    HERON_COLORS,
  ),
  pic(
    `
    ........
    ........
    ........
    ........
    ........
    ....kk..
    ..gwwwyy
    .gggww..
    gggggg..
    .ggggg..
    ..gg....
    ...l....
    ...l....
    ..ll....
    `,
    HERON_COLORS,
  ),
];

const KINGFISHER = pic(
  `
  .bbk
  bbb.
  .oo.
  .b..
  `,
  { b: '#2a8ac8', o: '#e07a3a', k: '#2a2a2a' },
);

const WAGTAIL: readonly Sprite[] = [
  pic(
    `
    ....kk.
    ....kwk
    kkgggg.
    ...ww..
    `,
    { k: '#1e1e22', w: '#f2f0ea', g: '#8a9098' },
  ),
  pic(
    `
    ....kk.
    ....kwk
    .kgggg.
    k..ww..
    `,
    { k: '#1e1e22', w: '#f2f0ea', g: '#8a9098' },
  ),
];

function heronLanding(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const arrive = phase(play.progress, 0, 0.25);
  const leave = phase(play.progress, 0.9, 1);
  if (arrive < 1) {
    const fx = lerp(x - play.direction * 140, x, arrive);
    const fy = lerp(y - 70, y - 6, Math.sqrt(arrive));
    stamp(frame, HERON[beat(play, 1.4, 2)], fx, fy, play.direction);
    return;
  }
  if (leave > 0) {
    stamp(
      frame,
      HERON[beat(play, 1.4, 2)],
      x + play.direction * leave * 140,
      y - 6 - leave * 70,
      play.direction,
    );
    return;
  }
  const isStabbing = play.progress > 0.55 && play.progress < 0.62;
  stamp(frame, HERON_STANDING[isStabbing ? 1 : 0], x, y, play.direction);
  ripple(surface, x, y + 1, 3, foam(frame), 0.35);
}

function frogLeap(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const leap = phase(play.progress, 0.4, 0.55);
  if (leap <= 0) {
    stamp(frame, FROG, play.from.x, play.from.y, play.direction);
    return;
  }
  if (leap < 1) {
    const x = lerp(play.from.x, play.to.x, leap);
    const y = lerp(play.from.y, play.to.y, leap) - Math.sin(leap * Math.PI) * 8;
    stamp(frame, FROG, x, y, play.direction);
    return;
  }
  const age = phase(play.progress, 0.55, 1);
  ripple(surface, play.to.x, play.to.y, 1 + age * 9, foam(frame), 0.7 * (1 - age));
  if (age <= 0.5 || age >= 0.85) {
    return;
  }
  surface.set(play.to.x, play.to.y - 1, ink(frame, '#3a6a30'));
  surface.set(play.to.x + 2, play.to.y - 1, ink(frame, '#3a6a30'));
}

function kingfisher(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const perch = { x: lerp(play.from.x, play.to.x, 0.3), y: lerp(play.from.y, play.to.y, 0.3) };
  surface.line(perch.x, perch.y, perch.x + 1, perch.y - 7, ink(frame, '#7a6a3a'));
  const dive = phase(play.progress, 0.45, 0.55);
  const under = phase(play.progress, 0.55, 0.7);
  const back = phase(play.progress, 0.7, 0.85);
  if (dive > 0 && dive < 1) {
    const x = lerp(perch.x, play.to.x, dive);
    const y = lerp(perch.y - 8, play.to.y, dive);
    surface.line(x, y, x - (play.to.x - perch.x) * 0.1, y - 2, ink(frame, '#2a8ac8'));
    return;
  }
  if (under > 0 && under < 1) {
    ripple(surface, play.to.x, play.to.y, 1 + under * 6, foam(frame), 0.7 * (1 - under));
    return;
  }
  if (back > 0 && back < 1) {
    const x = lerp(play.to.x, perch.x, back);
    const y = lerp(play.to.y - 2, perch.y - 8, back) - Math.sin(back * Math.PI) * 4;
    surface.rect(Math.round(x), Math.round(y), 2, 1, ink(frame, '#2a8ac8'));
    surface.set(x + 2, y, ink(frame, '#c8d4dc'));
    return;
  }
  stamp(frame, KINGFISHER, perch.x + 1, perch.y - 7, play.to.x > perch.x ? 1 : -1);
  if (play.progress > 0.85) {
    surface.set(perch.x + (play.to.x > perch.x ? 3 : -2), perch.y - 9, ink(frame, '#c8d4dc'));
  }
}

function wagtail(frame: HappeningFrame): void {
  const { play } = frame;
  const runs = Math.sin(play.elapsed * 0.7);
  const t = 0.15 + 0.4 * (0.5 + 0.5 * runs);
  const x = lerp(play.from.x, play.at.x, t * 2) + Math.sin(play.elapsed * 0.31) * 6;
  const y = lerp(play.from.y, play.at.y, t * 2);
  const isRunning = Math.abs(Math.cos(play.elapsed * 0.7)) > 0.5;
  const facing = Math.cos(play.elapsed * 0.7) * (play.at.x - play.from.x) >= 0 ? 1 : -1;
  stamp(frame, WAGTAIL[beat(play, isRunning ? 3 : 7, 2)], x, y, facing);
}

export const SHORE: Readonly<Record<string, HappeningArt>> = {
  'heron-landing': { amid: heronLanding },
  'frog-leap': { amid: frogLeap },
  kingfisher: { amid: kingfisher },
  wagtail: { amid: wagtail },
};
