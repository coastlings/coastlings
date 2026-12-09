import type { Sprite, Surface } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, phase, pic, puff, shine, stampFaded } from './kit.ts';

/**
An der Laterne: Der Kopf sitzt bei `at`, das Glas reicht von drei Pixeln darüber bis vier darunter.
*/

const BAT_COLOR = { k: '#1e1a26' };

const BAT: readonly Sprite[] = [
  pic(
    `
    k.......k
    kk.....kk
    .kkk.kkk.
    ..kkkkk..
    ...k.k...
    `,
    BAT_COLOR,
  ),
  pic(
    `
    ...k.k...
    ..kkkkk..
    .kkkkkkk.
    kk.kkk.kk
    k.......k
    `,
    BAT_COLOR,
  ),
];

function thread(
  surface: Surface,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  color: readonly [number, number, number],
  alpha: number,
): void {
  const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y)));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    surface.blend(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, color, alpha);
  }
}

function lampLevel(frame: HappeningFrame): number {
  const { play } = frame;
  const { progress } = play;
  if (progress < 0.18 || progress > 0.74) {
    return 1;
  }
  if (progress > 0.44 && progress < 0.5) {
    return 0.05;
  }
  if (progress >= 0.5) {
    const settled = phase(progress, 0.5, 0.62);
    return settled < 1 ? settled * 1.35 : 1.35 - phase(progress, 0.62, 0.74) * 0.35;
  }
  const slot = Math.floor(play.elapsed * 13);
  return dice(play, slot)() < 0.5 ? 0.2 : 1;
}

function lampFlicker(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const level = lampLevel(frame);
  const dark = Math.max(0, 1 - level);
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.04);
  if (dark > 0) {
    const night = ink(frame, '#1a1e30');
    for (let row = -3; row <= 4; row += 1) {
      for (let column = -2; column <= 2; column += 1) {
        surface.blend(x + column, y + row, night, dark * 0.9 * alpha);
      }
    }
    puff(surface, x, y + 1, 13, night, dark * 0.3 * alpha);
  }
  const warmth = Math.min(1, level) * fade(play.progress, 0.12);
  for (let row = -2; row <= 3; row += 1) {
    surface.blend(x, y + row, rgb('#fff2c8'), 0.45 * warmth);
    surface.blend(x - 1, y + row, rgb('#fff2c8'), 0.2 * warmth);
    surface.blend(x + 1, y + row, rgb('#fff2c8'), 0.2 * warmth);
  }
  shine(surface, x, y + 1, rgb('#ffe6a8'), 0.1 * warmth);
  if (level > 1) {
    const surge = level - 1;
    surface.rect(x - 1, y - 2, 3, 6, ink(frame, '#fff2c8'));
    shine(surface, x, y + 1, rgb('#ffe6a8'), Math.min(0.8, surge * 1.6) * alpha);
  }
  const isCrackling = dark > 0.3 && beat(play, 18, 2) === 0;
  if (!isCrackling) {
    return;
  }
  surface.set(x + 3, y - 7, rgb('#fff0a0'));
  surface.set(x - 3, y - 6, rgb('#ffd878'));
}

const WEB_RADIUS = 7;

function webSpot(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  return { x: frame.play.at.x + 9, y: frame.play.at.y + 7 };
}

function drawWeb(
  frame: HappeningFrame,
  built: { spokes: number; turns: number },
  alpha: number,
): void {
  const { play, surface } = frame;
  const center = webSpot(frame);
  const silk = ink(frame, '#fff2d4');
  const quiver = phase(play.progress, 0.8, 0.9) * (1 - phase(play.progress, 0.9, 0.95));
  const shake = Math.sin(play.elapsed * 40) * quiver * 0.6;
  thread(surface, { x: play.at.x + 3, y: play.at.y + 3 }, center, silk, 0.4 * alpha);
  for (let spoke = 0; spoke < Math.min(8, built.spokes); spoke += 1) {
    const angle = (spoke / 8) * Math.PI * 2 + 0.2;
    thread(
      surface,
      center,
      {
        x: center.x + Math.cos(angle) * (WEB_RADIUS + shake),
        y: center.y + Math.sin(angle) * WEB_RADIUS,
      },
      silk,
      0.42 * alpha,
    );
  }
  for (let turn = 0; turn < built.turns; turn += 1) {
    const angle = turn * 0.42 + 0.2;
    const reach = 1.8 + turn * 0.085 + shake * 0.3;
    surface.blend(
      center.x + Math.cos(angle) * reach,
      center.y + Math.sin(angle) * reach,
      silk,
      0.5 * alpha,
    );
  }
  const random = dice(play, 2);
  for (let drop = 0; drop < 6; drop += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 2 + random() * (WEB_RADIUS - 2);
    const glint = 0.5 + 0.5 * Math.sin(play.elapsed * 1.1 + drop * 1.9);
    if (built.turns * 0.085 + 1.8 > reach) {
      surface.glow(
        center.x + Math.cos(angle) * reach,
        center.y + Math.sin(angle) * reach,
        rgb('#fff6dc'),
        0.8 * glint * alpha,
      );
    }
  }
}

function spiderSpot(frame: HappeningFrame, spun: number): { x: number; y: number } {
  const { play } = frame;
  const center = webSpot(frame);
  const descent = phase(play.progress, 0.02, 0.12);
  if (descent < 1) {
    const top = { x: play.at.x + 4, y: play.at.y - 5 };
    return {
      x: top.x + (center.x - top.x) * descent,
      y: top.y + (center.y - WEB_RADIUS - top.y) * descent,
    };
  }
  if (spun < 1) {
    const turn = spun * 60;
    const reach = 1.8 + turn * 0.085;
    return {
      x: center.x + Math.cos(turn * 0.42 + 0.2) * reach,
      y: center.y + Math.sin(turn * 0.42 + 0.2) * reach,
    };
  }
  const hunt = phase(play.progress, 0.84, 0.88) - phase(play.progress, 0.9, 0.95);
  return { x: center.x + hunt * 4, y: center.y - hunt * 2 };
}

function lampSpider(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.08);
  const spokes = Math.ceil(phase(play.progress, 0.12, 0.3) * 8);
  const spun = phase(play.progress, 0.3, 0.75);
  drawWeb(frame, { spokes, turns: spun * 60 }, alpha);
  const spot = spiderSpot(frame, spun);
  if (play.progress < 0.12) {
    thread(
      surface,
      { x: play.at.x + 4, y: play.at.y - 5 },
      spot,
      ink(frame, '#fff2d4'),
      0.5 * alpha,
    );
  }
  const body = ink(frame, '#1e1a1c');
  const wiggle = beat(play, 6, 2);
  surface.rect(spot.x, spot.y, 2, 2, body);
  for (const [dx, dy] of [
    [-1, -1 + wiggle],
    [2, -1 + wiggle],
    [-1, 2 - wiggle],
    [2, 2 - wiggle],
  ] as const) {
    surface.blend(spot.x + dx, spot.y + dy, body, 0.9 * alpha);
  }
  if (play.progress <= 0.78 || play.progress >= 0.9) {
    return;
  }
  const center = webSpot(frame);
  surface.set(center.x + 4 + beat(play, 20, 2), center.y - 3, ink(frame, '#2a2a30'));
}

const MOTHS = 5;

function mothAt(frame: HappeningFrame, index: number, time: number): { x: number; y: number } {
  const { x, y } = frame.play.at;
  const radius = 5 + index * 1.3;
  const speed = 1.5 + index * 0.35;
  return {
    x: x + Math.cos(time * speed + index * 1.7) * radius,
    y: y + 1 + Math.sin(time * speed * 1.2 + index) * radius * 0.7,
  };
}

function batAt(frame: HappeningFrame, time: number): { x: number; y: number } {
  const { x, y } = frame.play.at;
  return { x: x + Math.sin(time * 0.95) * 18, y: y + 1 + Math.sin(time * 1.7 + 1) * 9 };
}

function caughtAt(frame: HappeningFrame, index: number): number | undefined {
  for (let time = 1; time < frame.play.elapsed; time += 0.06) {
    const bat = batAt(frame, time);
    const moth = mothAt(frame, index, time);
    if (Math.hypot(bat.x - moth.x, bat.y - moth.y) < 3.2) {
      return time;
    }
  }
  return undefined;
}

function drawMoth(frame: HappeningFrame, index: number, alpha: number): void {
  const { play, surface } = frame;
  const lit = rgb('#f6ecc8');
  const caught = caughtAt(frame, index);
  const spot = mothAt(frame, index, caught ?? play.elapsed);
  if (caught !== undefined) {
    if (play.elapsed - caught < 0.2) {
      surface.glow(spot.x, spot.y, lit, 0.8 * alpha);
    }
    return;
  }
  surface.blend(spot.x, spot.y, lit, alpha);
  if (beat(play, 9, 2) !== index % 2) {
    return;
  }
  surface.blend(spot.x - 1, spot.y - 1, lit, alpha * 0.7);
  surface.blend(spot.x + 1, spot.y - 1, lit, alpha * 0.7);
}

function lampBat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.08);
  shine(surface, play.at.x, play.at.y + 1, rgb('#ffe6a8'), 0.12 * alpha);
  for (let moth = 0; moth < MOTHS; moth += 1) {
    drawMoth(frame, moth, alpha);
  }
  const bat = batAt(frame, play.elapsed);
  const ahead = batAt(frame, play.elapsed + 0.1);
  stampFaded(frame, BAT[beat(play, 11, 2)], bat.x, bat.y + 2, alpha, ahead.x >= bat.x ? 1 : -1);
}

export const LAMPS: Readonly<Record<string, HappeningArt>> = {
  'lamp-flicker': { amid: lampFlicker },
  'lamp-spider': { amid: lampSpider },
  'lamp-bat': { amid: lampBat },
};
