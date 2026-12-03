import type { Rgb, Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, lerp, phase, pic, shine, stamp } from './kit.ts';

/**
Was Menschen in die Luft bringen: Ballone, Drachen, Flieger, Laternen und ein fernes Feuerwerk.
*/

const KITE: readonly Sprite[] = [
  pic(
    `
    ..r..
    .rry.
    rrryy
    .bby.
    ..b..
    `,
    { r: '#c8503c', y: '#e8c04a', b: '#3f6fa8' },
  ),
  pic(
    `
    ...r.
    ..rry
    .rryy
    bbby.
    .bb..
    `,
    { r: '#c8503c', y: '#e8c04a', b: '#3f6fa8' },
  ),
];

const PLANE = pic(
  `
  r........
  rr...w...
  rrrrrrrrw
  ...rr....
  `,
  { r: '#b8473a', w: '#d8e4ee' },
);

const SAILPLANE = pic(
  `
  .........w...........
  k.........w..........
  kwwwwwwwwwwwwwcc.....
  ............w........
  .............w.......
  `,
  { w: '#f2f2ee', k: '#c2463a', c: '#6f9cc4' },
);

const PAPER_PLANE: readonly Sprite[] = [
  pic(
    `
    w......
    gww....
    .gwwwww
    `,
    { w: '#fbfaf4', g: '#c8c6bc' },
  ),
  pic(
    `
    ...wwww
    gwwww..
    gg.....
    `,
    { w: '#fbfaf4', g: '#c8c6bc' },
  ),
];

function position(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  return pointAlong(frame.play, frame.play.progress);
}

function envelopeHalf(row: number): number {
  const t = row / 13;
  return t < 0.6 ? 6.5 * Math.sqrt(1 - ((0.6 - t) / 0.6) ** 2) : lerp(6.5, 2, (t - 0.6) / 0.4);
}

function hotAirBalloon(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = position(frame);
  const x = Math.round(at.x);
  const top = Math.round(at.y - 6 + Math.sin(play.elapsed * 0.5) * 2);
  const stripes = [ink(frame, '#c8503c'), ink(frame, '#f1e6c8'), ink(frame, '#3f78a8')];
  const light = ink(frame, '#ffffff');
  for (let row = 0; row < 14; row += 1) {
    const half = Math.round(envelopeHalf(row));
    for (let column = -half; column <= half; column += 1) {
      const band = Math.floor((column + 8) / 2.6) % 3;
      surface.set(x + column, top + row, stripes[band] ?? light);
    }
    surface.blend(x - half, top + row, light, 0.35);
  }
  const rope = ink(frame, '#6b5a44');
  surface.line(x - 2, top + 14, x - 2, top + 16, rope);
  surface.line(x + 2, top + 14, x + 2, top + 16, rope);
  surface.rect(x - 2, top + 17, 5, 3, ink(frame, '#8a6440'));
  surface.rect(x - 2, top + 17, 5, 1, ink(frame, '#a98258'));
}

function lostBalloon(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const low = 215;
  const high = scene.cloudBand.top - 20;
  const y = lerp(low, high, play.progress);
  const x = play.at.x + Math.sin(play.elapsed * 0.8) * 6 + play.progress * 40 * play.direction;
  surface.disc(x, y, 2, 3, ink(frame, '#d8443c'));
  surface.set(x - 1, y - 2, ink(frame, '#f4a49a'));
  surface.set(x, y + 4, ink(frame, '#a8302a'));
  const string = ink(frame, '#e8e2d0');
  for (let step = 0; step < 7; step += 1) {
    surface.set(x + Math.sin(play.elapsed * 3 + step * 0.9) * 0.8, y + 5 + step, string);
  }
}

function runawayKite(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = position(frame);
  const y = at.y + Math.sin(play.elapsed * 0.9) * 12;
  stamp(frame, KITE[beat(play, 1.5, 2)], at.x, y, play.direction);
  const bow = ink(frame, '#e8c04a');
  const line = ink(frame, '#d8d2c2');
  for (let knot = 1; knot <= 5; knot += 1) {
    const bx = at.x - play.direction * knot * 3;
    const by = y + knot * 2 + Math.sin(play.elapsed * 4 - knot) * 1.5;
    surface.set(bx, by, line);
    surface.rect(Math.round(bx) - 1, Math.round(by) + 1, knot % 2 === 0 ? 2 : 1, 1, bow);
  }
  for (let step = 0; step < 10; step += 1) {
    surface.set(at.x + play.direction * Math.sin(step * 0.5) * 2, y + 1 + step, line);
  }
}

function airship(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = position(frame);
  const x = Math.round(at.x);
  const y = Math.round(at.y + Math.sin(play.elapsed * 0.4) * 1.5);
  const body = ink(frame, '#c8ccd2');
  surface.disc(x, y, 14, 3, body);
  surface.rect(x - 12, y - 3, 24, 1, ink(frame, '#eef0f2'));
  surface.rect(x - 11, y + 2, 22, 1, ink(frame, '#9aa0aa'));
  const back = x - play.direction * 13;
  const fin = ink(frame, '#a8443a');
  surface.rect(back - (play.direction === 1 ? 2 : 0), y - 5, 3, 2, fin);
  surface.rect(back - (play.direction === 1 ? 2 : 0), y + 4, 3, 2, fin);
  surface.rect(x - 3, y + 4, 6, 2, ink(frame, '#6b5a44'));
  surface.set(x + play.direction * 2, y + 4, ink(frame, '#e8d8a0'));
}

function bannerPlane(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = position(frame);
  stamp(frame, PLANE, at.x, at.y + 2, play.direction);
  const rope = ink(frame, '#8a8478');
  const tail = at.x - play.direction * 5;
  surface.line(tail, at.y, tail - play.direction * 5, at.y, rope);
  const cloth = ink(frame, '#f2ead6');
  const rim = ink(frame, '#c8503c');
  for (let column = 0; column < 24; column += 1) {
    const cx = tail - play.direction * (6 + column);
    const wave = Math.round(Math.sin(play.elapsed * 5 - column * 0.5) * 0.8);
    surface.rect(Math.round(cx), Math.round(at.y) - 2 + wave, 1, 5, cloth);
    surface.set(cx, at.y - 2 + wave, rim);
    surface.set(cx, at.y + 2 + wave, rim);
    if (column % 5 === 2) {
      surface.rect(Math.round(cx), Math.round(at.y) + wave, 1, 1, rim);
    }
  }
}

function contrail(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const y = scene.cloudBand.top + 4;
  const x = lerp(play.from.x, play.to.x, play.progress);
  const white = ink(frame, '#ffffff');
  for (let back = 3; back < 320; back += 1) {
    const age = back / 320;
    const alpha = 0.85 * (1 - age) * fade(play.progress, 0.08);
    const spread = Math.floor(age * 3);
    for (let row = -spread; row <= spread; row += 1) {
      const soft = row === 0 ? 1 : 0.45;
      surface.blend(x - play.direction * back, y + row + age * 2, white, alpha * soft);
    }
  }
  surface.rect(Math.round(x) - 1, y, 3, 1, ink(frame, '#d8dee6'));
}

function sailplane(frame: HappeningFrame): void {
  const { play } = frame;
  const at = position(frame);
  stamp(frame, SAILPLANE, at.x, at.y + Math.sin(play.elapsed * 0.35) * 8, play.direction);
}

function skyLanterns(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const warm = rgb('#ffbf6a');
  const lanterns = Array.from({ length: 6 }, () => ({ start: random() * 0.3, spread: random() }));
  for (const [lantern, { start, spread }] of lanterns.entries()) {
    const rise = phase(play.progress, start, start + 0.7);
    if (rise <= 0 || rise >= 1) {
      continue;
    }
    const x = play.at.x + (spread - 0.5) * 160 + Math.sin(play.elapsed * 0.6 + lantern) * 4;
    const y = lerp(205, -10, rise);
    const glow = fade(rise, 0.1);
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      surface.blend(x + dx, y + dy, dy === 0 ? rgb('#ffe6b0') : warm, glow);
    }
    shine(surface, x, y + 3, rgb('#ffd890'), 0.5 * glow);
    shine(surface, x + 1, y + 3, rgb('#ffd890'), 0.5 * glow);
  }
}

function nightPlane(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = position(frame);
  const x = Math.round(at.x);
  const y = Math.round(at.y) - 10;
  surface.rect(x - 3, y, 7, 1, ink(frame, '#3a3e4a'));
  surface.rect(x - 1, y - 1, 2, 3, ink(frame, '#3a3e4a'));
  shine(surface, x - 1, y - 2, rgb('#ff8a7a'), 0.6);
  shine(surface, x - 1, y + 2, rgb('#8affb0'), 0.6);
  shine(surface, x - play.direction * 4, y, rgb('#fff8e8'), 0.5);
}

function satellite(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const x = lerp(play.from.x, play.to.x, play.progress);
  const y = scene.cloudBand.top + 8 + play.progress * 12;
  shine(surface, x, y, rgb('#f6f2e0'), 0.8 * fade(play.progress, 0.2));
}

function shootingStar(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const run = phase(play.progress, 0.2, 0.75);
  if (run <= 0 || run >= 1) {
    return;
  }
  const startX = play.at.x - play.direction * 45;
  const startY = play.at.y - 20;
  const headX = startX + play.direction * 90 * run;
  const headY = startY + 36 * run;
  const strength = Math.sin(run * Math.PI);
  for (let back = 0; back < 16; back += 1) {
    surface.glow(
      headX - play.direction * back * 0.92,
      headY - back * 0.37,
      rgb('#fff6d8'),
      strength * 0.85 * (1 - back / 16),
    );
  }
  shine(surface, headX, headY, rgb('#ffffff'), strength);
}

const FIREWORK_COLORS: readonly Rgb[] = [
  rgb('#ff9ab4'),
  rgb('#ffd870'),
  rgb('#7ff0d0'),
  rgb('#b8a8ff'),
];

function firework(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const random = dice(play);
  const baseY = (scene.sea?.top ?? scene.cloudBand.bottom + 50) - 24;
  const bursts = FIREWORK_COLORS.map((color) => ({
    color,
    x: play.at.x + (random() - 0.5) * 80,
    y: baseY - random() * 18,
  }));
  for (const [burst, { color, x, y }] of bursts.entries()) {
    const start = 0.05 + burst * 0.22;
    const life = phase(play.progress, start, start + 0.28);
    if (life <= 0 || life >= 1) {
      continue;
    }
    if (life < 0.2) {
      surface.glow(x, y + 16 * (1 - life / 0.2), color, 0.4);
      continue;
    }
    const open = (life - 0.2) / 0.8;
    const radius = 9 * Math.sqrt(open);
    const strength = (1 - open) ** 1.2;
    for (let ray = 0; ray < 14; ray += 1) {
      const angle = (ray / 14) * Math.PI * 2;
      for (const [reach, share] of [
        [1, 1],
        [0.75, 0.5],
      ] as const) {
        surface.glow(
          x + Math.cos(angle) * radius * reach,
          y + Math.sin(angle) * radius * reach + open * open * 4,
          color,
          strength * share,
        );
      }
    }
  }
}

function paperPlane(frame: HappeningFrame): void {
  const { play } = frame;
  const at = position(frame);
  const swoop = Math.sin(play.progress * Math.PI * 3);
  const y = at.y + swoop * 14;
  const isClimbing = Math.cos(play.progress * Math.PI * 3) < 0;
  stamp(frame, PAPER_PLANE[isClimbing ? 1 : 0], at.x, y, play.direction);
}

export const SKY_CRAFT: Readonly<Record<string, HappeningArt>> = {
  'hot-air-balloon': { behind: hotAirBalloon },
  'lost-balloon': { behind: lostBalloon },
  'runaway-kite': { behind: runawayKite },
  airship: { behind: airship },
  'banner-plane': { behind: bannerPlane },
  contrail: { behind: contrail },
  sailplane: { behind: sailplane },
  'sky-lanterns': { behind: skyLanterns },
  'night-plane': { behind: nightPlane },
  satellite: { behind: satellite },
  'shooting-star': { behind: shootingStar },
  firework: { behind: firework },
  'paper-plane': { over: paperPlane },
};
