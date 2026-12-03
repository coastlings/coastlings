import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, phase, pic, shine, stampFaded } from './kit.ts';

/**
Auf Dach und Schornstein und an der Laterne. Der First liegt in beiden
Schauplätzen gut elf Pixel unter der Schornsteinkrone und reicht nach links.
*/

const RIDGE_DROP = 11;

const STORK_COLORS = { w: '#f4f2ec', k: '#1e1e22', r: '#d0503a' };

const STORK: readonly Sprite[] = [
  pic(
    `
    ...ww..
    ...wwrr
    ...w...
    ..ww...
    .wwww..
    kwwwww.
    .kkkw..
    ...r...
    ...r...
    ...r...
    `,
    STORK_COLORS,
  ),
  pic(
    `
    ...r...
    ..wr...
    ..ww...
    ..ww...
    .wwww..
    kwwwww.
    .kkkw..
    ...r...
    ...r...
    ...r...
    `,
    STORK_COLORS,
  ),
];

const CAT_COLORS = { o: '#d8904a', d: '#a8642e', w: '#f2ece0', k: '#2a2420' };

const LYING_CAT: readonly Sprite[] = [
  pic(
    `
    ........d.d
    ........ooo
    ........oko
    dodododooow
    `,
    CAT_COLORS,
  ),
  pic(
    `
    d.......d.d
    .d......ooo
    ..o.....oko
    ..odododoow
    `,
    CAT_COLORS,
  ),
];

const PIGEON: readonly Sprite[] = [
  pic(
    `
    ...gg
    ...gk
    gggg.
    .r.r.
    `,
    { g: '#9aa0aa', k: '#5a6a5a', r: '#c87a6a' },
  ),
  pic(
    `
    .....
    ...gg
    gggggk
    ..rr.
    `,
    { g: '#9aa0aa', k: '#5a6a5a', r: '#c87a6a' },
  ),
];

function storkChimney(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.1);
  const twig = ink(frame, '#7a5a3a');
  surface.rect(x - 5, y - 2, 11, 2, twig);
  surface.rect(x - 4, y - 3, 9, 1, ink(frame, '#9a7a50'));
  const isClattering = play.elapsed % 6 < 1.8;
  const sprite = STORK[isClattering && beat(play, 8, 2) === 0 ? 1 : 0];
  stampFaded(frame, sprite, x, y - 3, alpha, play.direction);
}

function roofCat(frame: HappeningFrame): void {
  const { play } = frame;
  const x = play.at.x - 16;
  const y = play.at.y + RIDGE_DROP;
  const isFlicking = play.elapsed % 5 < 1;
  stampFaded(frame, LYING_CAT[isFlicking ? beat(play, 3, 2) : 0], x, y, fade(play.progress, 0.08));
}

function smokeRings(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const smoke = ink(frame, '#f0f0f0');
  for (let ring = 0; ring < 4; ring += 1) {
    const age = (play.elapsed / 3 - ring) / 2.4;
    if (age < 0 || age > 1 || play.progress > 0.92) {
      continue;
    }
    const radius = 1.5 + age * 4;
    const steps = Math.round(radius * 7);
    for (let step = 0; step < steps; step += 1) {
      const angle = (step / steps) * Math.PI * 2;
      surface.blend(
        x + Math.cos(angle) * radius + age * 6,
        y - 4 - age * 30 + Math.sin(angle) * radius * 0.45,
        smoke,
        0.85 * (1 - age),
      );
    }
  }
}

function roofPigeons(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const y = play.at.y + RIDGE_DROP;
  for (let bird = 0; bird < 3; bird += 1) {
    const home = play.at.x - 34 + bird * 9 + random() * 4;
    const walk = Math.sin(play.elapsed * 0.4 + bird * 2) * 5;
    const flutter = bird === 1 ? phase(play.progress, 0.45, 0.6) : 0;
    const lift = Math.round(Math.sin(flutter * Math.PI) * 9);
    const facing = Math.cos(play.elapsed * 0.4 + bird * 2) >= 0 ? 1 : -1;
    const isBobbing = beat(play, 4, 2) === bird % 2;
    stampFaded(
      frame,
      PIGEON[isBobbing ? 1 : 0],
      home + walk,
      y - lift,
      fade(play.progress, 0.08),
      facing,
    );
    if (flutter <= 0 || flutter >= 1) {
      continue;
    }
    surface.set(home + walk - 2, y - lift - 3 - beat(play, 10, 2), ink(frame, '#9aa0aa'));
    surface.set(home + walk + 2, y - lift - 3 - beat(play, 10, 2), ink(frame, '#9aa0aa'));
  }
}

function lampMoths(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const random = dice(play);
  const lit = rgb('#f6ecc8');
  const alpha = fade(play.progress, 0.12) * Math.max(0.5, theme.lamps);
  for (let moth = 0; moth < 5; moth += 1) {
    const speed = 1.4 + random() * 1.2;
    const t = play.elapsed * speed + moth * 1.3;
    const x = play.at.x + Math.sin(t) * (4 + random() * 4) + Math.sin(t * 2.3) * 2;
    const y = play.at.y - 4 + Math.cos(t * 1.3) * 5;
    const isOpen = beat(play, 9, 2) === moth % 2;
    surface.blend(x, y, lit, alpha);
    if (!isOpen) {
      continue;
    }
    surface.blend(x - 1, y - 1, lit, alpha * 0.8);
    surface.blend(x + 1, y - 1, lit, alpha * 0.8);
  }
  shine(surface, play.at.x, play.at.y - 4, rgb('#ffe6a8'), 0.15 * alpha);
}

export const ROOF: Readonly<Record<string, HappeningArt>> = {
  'stork-chimney': { amid: storkChimney },
  'roof-cat': { amid: roofCat },
  'smoke-rings': { amid: smokeRings },
  'roof-pigeons': { amid: roofPigeons },
  'lamp-moths': { amid: lampMoths },
};
