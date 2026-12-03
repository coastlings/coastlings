import type { Sprite } from '../../gfx/surface.ts';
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
} from './kit.ts';

/**
Leben auf dem Teich: Schwimmer mit Kielwasser, ein springender Fisch, Libellen
und Mücken, nachts ein Papierschiffchen mit Teelicht.
*/

const DUCK = pic(
  `
  ....hh..
  ....hhyy
  ....hh..
  tsssss..
  .sssss..
  `,
  { h: '#6e5640', y: '#e09040', t: '#4a3a2c', s: '#a08260' },
);

const DUCKLING = pic(
  `
  .hy
  hhh
  `,
  { h: '#d8b860', y: '#e09040' },
);

const SWAN = pic(
  `
  ......ww...
  .....wwwok.
  .....w.....
  ......w....
  ......w....
  ww...ww....
  wwwwwwww...
  .wwwwwww...
  `,
  { w: '#f6f4ec', o: '#d9783a', k: '#2a2a2a' },
);

const COOT: readonly Sprite[] = [
  pic(
    `
    ....kk.
    ....kww
    kkkkkk.
    .kkkk..
    `,
    { k: '#1e1e24', w: '#f0eee8' },
  ),
  pic(
    `
    .......
    .....kk
    kkkkkkw
    .kkkk..
    `,
    { k: '#1e1e24', w: '#f0eee8' },
  ),
];

const PAPER_BOAT = pic(
  `
  ...w...
  ..wg...
  wwwwwww
  .gwwwg.
  `,
  { w: '#fbfaf4', g: '#c8c6bc' },
);

export const FROG = pic(
  `
  .k.k
  gggg
  gllg
  `,
  { g: '#5a9a48', l: '#c8d870', k: '#1e2a18' },
);

function swimPoint(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  const at = pointAlong(frame.play, frame.play.progress);
  return { x: at.x, y: at.y + Math.round(Math.sin(frame.play.elapsed * 1.3) * 0.4) };
}

function duckFamily(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  const alpha = fade(play.progress, 0.08);
  wake(surface, x - play.direction * 3, y, play.direction, 8, foam(frame));
  stampFaded(frame, DUCK, x, y, alpha, play.direction);
  for (let chick = 1; chick <= 4; chick += 1) {
    const cx = x - play.direction * (4 + chick * 5);
    const cy = y + Math.round(Math.sin(play.elapsed * 2 + chick) * 0.6) + (chick % 2);
    stampFaded(frame, DUCKLING, cx, cy, alpha, play.direction);
    wake(surface, cx - play.direction * 2, cy, play.direction, 3, foam(frame));
  }
}

function swanGlide(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  wake(surface, x - play.direction * 4, y, play.direction, 12, foam(frame));
  stampFaded(frame, SWAN, x, y, fade(play.progress, 0.08), play.direction);
}

function coot(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  wake(surface, x - play.direction * 3, y, play.direction, 6, foam(frame));
  stampFaded(frame, COOT[beat(play, 2.5, 2)], x, y, fade(play.progress, 0.08), play.direction);
}

function fishJump(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const jump = phase(play.progress, 0.15, 0.35);
  const silver = ink(frame, '#c8d4dc');
  if (jump > 0 && jump < 1) {
    const fx = x + play.direction * (jump * 6 - 3);
    const fy = y - Math.sin(jump * Math.PI) * 6;
    const slope = jump < 0.4 ? -1 : jump > 0.6 ? 1 : 0;
    surface.set(fx, fy, silver);
    surface.set(fx - play.direction, fy - slope, silver);
    surface.set(fx + play.direction, fy + slope, ink(frame, '#8a9aa8'));
  }
  for (const [start, from] of [
    [0.15, x - play.direction * 3],
    [0.35, x + play.direction * 3],
    [0.45, x + play.direction * 3],
  ] as const) {
    const age = phase(play.progress, start, start + 0.55);
    if (age > 0 && age < 1) {
      ripple(surface, from, y, 1 + age * 8, foam(frame), 0.7 * (1 - age));
    }
  }
}

function dragonflies(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const blue = ink(frame, '#2f84c8');
  const wing = ink(frame, '#e8f4ff');
  const alpha = fade(play.progress, 0.1);
  for (let fly = 0; fly < 3; fly += 1) {
    const segment = Math.floor(play.elapsed / 2.5 + fly * 0.3);
    const within = (play.elapsed / 2.5 + fly * 0.3) % 1;
    const here = dice(play, segment * 3 + fly);
    const before = dice(play, (segment - 1) * 3 + fly);
    const dart = Math.min(1, within / 0.15);
    const x = play.at.x + lerp((before() - 0.5) * 60, (here() - 0.5) * 60, dart);
    const y = play.at.y - 6 + lerp(-before() * 10, -here() * 10, dart);
    for (let body = 0; body < 4; body += 1) {
      surface.blend(x - body, y, blue, alpha);
    }
    const isUp = Math.floor(play.elapsed * 12 + fly) % 2 === 0;
    surface.blend(x - 1, y - 1, wing, 0.7 * alpha);
    surface.blend(x - 2, isUp ? y - 1 : y + 1, wing, 0.7 * alpha);
  }
}

function paperBoat(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const { x, y } = swimPoint(frame);
  stampFaded(frame, PAPER_BOAT, x, y, fade(play.progress, 0.1), play.direction);
  ripple(surface, x, y + 1, 4, foam(frame), 0.25);
  if (theme.lamps > 0) {
    shine(surface, x, y - 3, rgb('#ffcf7a'), 0.9 * theme.lamps * fade(play.progress, 0.1));
  }
}

function otter(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  const cycle = (play.elapsed / 4.5) % 1;
  const fur = ink(frame, '#5a4232');
  const alpha = fade(play.progress, 0.08);
  if (cycle < 0.6) {
    wake(surface, x - play.direction * 2, y, play.direction, 9, foam(frame));
    surface.blend(x, y - 1, fur, alpha);
    surface.blend(x + play.direction, y - 1, fur, alpha);
    surface.blend(x - play.direction, y - 1, fur, alpha);
    surface.blend(x + play.direction, y - 2, fur, alpha);
    surface.blend(x - play.direction, y - 2, fur, alpha);
    surface.blend(x + play.direction * 2, y - 1, ink(frame, '#2a1e18'), alpha);
    return;
  }
  if (cycle < 0.8) {
    const arch = (cycle - 0.6) / 0.2;
    for (let part = 0; part < 6; part += 1) {
      const px = x - play.direction * (part - arch * 4);
      const py = y - Math.round(Math.sin(((part + arch * 3) / 6) * Math.PI) * 2);
      surface.blend(px, py, fur, alpha * (1 - arch * 0.6));
    }
    return;
  }
  ripple(surface, x, y, 1 + (cycle - 0.8) * 20, foam(frame), 0.5 * alpha);
}

function croakingFrog(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.1);
  surface.disc(x, y, 4, 1, ink(frame, '#3f7a3a'));
  surface.set(x + 3, y, ink(frame, '#2c5a2c'));
  stampFaded(frame, FROG, x, y - 1, alpha);
  const croak = (play.elapsed * 0.8) % 1;
  if (croak >= 0.4) {
    return;
  }
  const sac = ink(frame, '#f4eeb0');
  surface.blend(x, y - 1, sac, alpha);
  if (Math.sin((croak / 0.4) * Math.PI) > 0.5) {
    surface.blend(x + 1, y - 1, sac, alpha);
    surface.blend(x, y, sac, alpha);
  }
  ripple(surface, x, y + 1, 5 + croak * 8, foam(frame), 0.35 * alpha);
}

function gnatDance(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const gold = rgb('#f2dca0');
  const alpha = fade(play.progress, 0.15);
  for (let gnat = 0; gnat < 26; gnat += 1) {
    const speed = 1.5 + random() * 2;
    const x = play.at.x + (random() - 0.5) * 8 + Math.sin(play.elapsed * speed * 1.3 + gnat) * 1.5;
    const y = play.at.y - 12 + Math.sin(play.elapsed * speed + gnat * 2) * 7;
    surface.blend(x, y, gold, 0.75 * alpha);
  }
}

function grassSnake(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  const alpha = fade(play.progress, 0.08);
  wake(surface, x - play.direction * 10, y, play.direction, 6, foam(frame));
  const body = ink(frame, '#4a5a3a');
  for (let part = 0; part < 12; part += 1) {
    const wave = Math.round(Math.sin(part * 0.8 - play.elapsed * 6) * 1);
    surface.blend(x - play.direction * part, y + wave, body, alpha);
  }
  surface.blend(x + play.direction, y - 1, body, alpha);
  surface.blend(x + play.direction * 2, y - 1, ink(frame, '#2a3224'), alpha);
  surface.blend(x, y - 1, ink(frame, '#e8d050'), alpha);
}

function beaver(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = swimPoint(frame);
  const alpha = fade(play.progress, 0.08);
  wake(surface, x - play.direction * 4, y, play.direction, 14, foam(frame));
  const fur = ink(frame, '#6a4a30');
  for (let column = -3; column <= 1; column += 1) {
    surface.blend(x + play.direction * column, y - 1, fur, alpha);
  }
  surface.blend(x, y - 2, fur, alpha);
  surface.blend(x + play.direction, y - 2, fur, alpha);
  surface.blend(x + play.direction * 2, y - 1, ink(frame, '#2a1e18'), alpha);
  const stick = ink(frame, '#8a6a44');
  const leaf = ink(frame, '#5a9a48');
  for (let along = -2; along <= 5; along += 1) {
    surface.blend(
      x + play.direction * (2 + along * 0.2),
      y - 1 + Math.round(along * 0.3) - 2,
      stick,
      alpha,
    );
  }
  surface.blend(x + play.direction * 4, y - 4, leaf, alpha);
  surface.blend(x + play.direction * 3, y - 5, leaf, alpha);
  surface.blend(x + play.direction * 2, y + 2, leaf, alpha);
}

export const POND: Readonly<Record<string, HappeningArt>> = {
  'fish-jump': { amid: fishJump },
  'duck-family': { amid: duckFamily },
  'swan-glide': { amid: swanGlide },
  dragonflies: { amid: dragonflies },
  'paper-boat': { amid: paperBoat },
  coot: { amid: coot },
  otter: { amid: otter },
  'croaking-frog': { amid: croakingFrog },
  'gnat-dance': { amid: gnatDance },
  'grass-snake': { amid: grassSnake },
  beaver: { amid: beaver },
};
