import type { Rgb, Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { dice, fade, ink, lerp, phase, pic, puff, shine, stampFaded } from './kit.ts';

/**
Neues Wetter und Himmelslichter: Schnee, Nieselregen, ein doppelter Regenbogen,
Wetterleuchten, Blüten, Abendrot, Sternschnuppen und alles, was sonst durch die Luft treibt.
*/

const STAGE_W = 640;
const STAGE_H = 360;

function horizonOf(frame: HappeningFrame): number {
  return frame.scene.sea?.top ?? frame.scene.cloudBand.bottom + 90;
}

function block(
  frame: HappeningFrame,
  rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
  color: Rgb,
  alpha: number,
): void {
  for (let row = 0; row < rect.h; row += 1) {
    for (let column = 0; column < rect.w; column += 1) {
      frame.surface.blend(rect.x + column, rect.y + row, color, alpha);
    }
  }
}

function snowFlurry(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const alpha = fade(play.progress, 0.18);
  const flake = ink(frame, '#ffffff');
  const shade = ink(frame, '#cfe0f6');
  for (let index = 0; index < 64; index += 1) {
    const baseX = random() * 700 - 30;
    const speed = 0.06 + random() * 0.07;
    const sway = 3 + random() * 6;
    const size = random();
    const fall = (random() + play.elapsed * speed) % 1;
    const x =
      baseX + Math.sin(play.elapsed * 0.9 + index * 1.7) * sway + play.direction * fall * 16;
    const y = fall * (STAGE_H + 24) - 12;
    if (size > 0.7) {
      block(frame, { x: x - 1, y, w: 3, h: 1 }, shade, alpha);
      block(frame, { x, y: y - 1, w: 1, h: 3 }, shade, alpha);
      surface.blend(x, y, flake, alpha);
      surface.blend(x - 1, y, flake, 0.8 * alpha);
      surface.blend(x + 1, y, flake, 0.8 * alpha);
      surface.blend(x, y - 1, flake, 0.8 * alpha);
      surface.blend(x, y + 1, flake, 0.8 * alpha);
    } else {
      surface.blend(x, y, flake, alpha);
      surface.blend(x + 1, y, flake, 0.75 * alpha);
      surface.blend(x, y + 1, shade, 0.55 * alpha);
    }
  }
}

function drizzle(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const strength = 0.9 * fade(play.progress, 0.22);
  const veil = ink(frame, '#8c9aaa');
  const drop = ink(frame, '#e4eef8');
  const random = dice(play);
  for (let y = 0; y < STAGE_H; y += 1) {
    for (let x = 0; x < STAGE_W; x += 1) {
      surface.blend(x, y, veil, 0.075 * strength);
    }
  }
  for (let index = 0; index < 260; index += 1) {
    const x = random() * 680 - 20;
    const fall = (random() + play.elapsed * 1.1) % 1;
    const y = fall * (STAGE_H + 20) - 10;
    for (let length = 0; length < 5; length += 1) {
      surface.blend(
        x - fall * 3 - length * 0.3,
        y + length,
        drop,
        strength * (0.75 - length * 0.12),
      );
    }
  }
  for (let index = 0; index < 34; index += 1) {
    const x = random() * STAGE_W;
    const y = 215 + random() * 125;
    const life = (random() + play.elapsed * 1.4) % 1;
    if (life >= 0.4) {
      continue;
    }
    const spread = Math.round(life * 6) + 1;
    surface.blend(x - spread, y, drop, 0.7 * strength * (1 - life / 0.4));
    surface.blend(x + spread, y, drop, 0.7 * strength * (1 - life / 0.4));
    surface.blend(x, y - 1, drop, 0.5 * strength * (1 - life / 0.4));
  }
}

const RAINBOW: readonly Rgb[] = [
  rgb('#e8645a'),
  rgb('#f0a050'),
  rgb('#f2e070'),
  rgb('#78c878'),
  rgb('#5aa0e0'),
  rgb('#8a78d0'),
];

function rainbowArc(
  frame: HappeningFrame,
  center: { readonly x: number; readonly y: number },
  radius: number,
  colors: readonly Rgb[],
  strength: number,
): void {
  if (strength <= 0) {
    return;
  }
  for (const [band, color] of colors.entries()) {
    const reach = radius - band * 2;
    for (let step = 0; step <= 900; step += 1) {
      const angle = Math.PI + (step / 900) * Math.PI;
      const x = center.x + Math.cos(angle) * reach;
      const y = center.y + Math.sin(angle) * reach * 0.8;
      const edge = Math.sin((step / 900) * Math.PI) ** 0.35;
      frame.surface.blend(x, y, color, strength * edge);
      frame.surface.blend(x, y + 1, color, strength * edge * 0.6);
    }
  }
}

function doubleRainbow(frame: HappeningFrame): void {
  const { play } = frame;
  const center = { x: play.at.x, y: horizonOf(frame) + 34 };
  const shimmer = 0.94 + 0.06 * Math.sin(play.elapsed * 0.8);
  const main = 0.5 * phase(play.progress, 0.04, 0.3) * fade(play.progress, 0.14) * shimmer;
  const echo = 0.28 * phase(play.progress, 0.22, 0.5) * fade(play.progress, 0.14) * shimmer;
  rainbowArc(frame, center, 116, RAINBOW, main);
  rainbowArc(frame, center, 148, RAINBOW.toReversed(), echo);
}

const FLASHES: readonly (readonly [number, number])[] = [
  [0.1, 1],
  [0.2, 0.55],
  [0.5, 0.8],
  [0.72, 0.45],
];

function flashLevel(progress: number): number {
  let level = 0;
  for (const [start, power] of FLASHES) {
    const since = progress - start;
    if (since < 0 || since >= 0.12) {
      continue;
    }
    const decay = (1 - since / 0.12) ** 2;
    const flicker = since < 0.04 ? 0.7 + 0.3 * Math.sin(since * 600) : 1;
    level = Math.max(level, power * decay * flicker);
  }
  return level;
}

/**
Ein schwacher Blitz im Innern der Wolke, der nie den Boden erreicht.
*/
function fork(frame: HappeningFrame, y: number, level: number): void {
  const { play, surface } = frame;
  let x = play.at.x - play.direction * 4;
  for (let row = 0; row < 14; row += 1) {
    x += Math.sin(row * 2.1 + play.variant * 9) * 1.4;
    surface.blend(x, y - 8 + row, rgb('#f4f0ff'), 0.5 * level);
  }
}

function heatLightning(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const level = flashLevel(play.progress);
  if (level <= 0.02) {
    return;
  }
  const band = scene.cloudBand;
  const y = lerp(band.top, band.bottom, 0.55);
  const wash = rgb('#c4ccff');
  const core = rgb('#f6f2ff');
  for (let lobe = -4; lobe <= 4; lobe += 1) {
    const x = play.at.x + lobe * 20 + Math.sin(lobe * 2.3) * 6;
    puff(surface, x, y + Math.cos(lobe * 1.7) * 6, 26 - Math.abs(lobe) * 3, wash, 0.3 * level);
  }
  puff(surface, play.at.x, y + 2, 20, core, 0.4 * level);
  if (level > 0.5) {
    fork(frame, y, level);
  }
}

function dustDevil(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = play.progress;
  const baseX = lerp(play.from.x, play.to.x, t) + Math.sin(play.elapsed * 1.3) * 5;
  const baseY = lerp(play.from.y, play.to.y, t);
  const alpha = fade(t, 0.15);
  const dust = ink(frame, '#c4a45e');
  const light = ink(frame, '#f4e6bc');
  const height = 48;
  for (let row = 0; row < height; row += 1) {
    const rise = row / height;
    const width = 2 + rise * 15;
    const lean = Math.sin(play.elapsed * 1.7 + rise * 4) * 5 * rise;
    for (let grain = 0; grain < 8; grain += 1) {
      const angle = play.elapsed * 5 + row * 0.45 + grain * (Math.PI / 4);
      const x = baseX + lean + Math.cos(angle) * width;
      const isFront = Math.sin(angle) > 0;
      const y = baseY - row + Math.sin(angle) * 1.5;
      const power = (isFront ? 0.85 : 0.55) * alpha * (1 - rise * 0.35);
      surface.blend(x, y, isFront ? light : dust, power);
      surface.blend(x + 1, y, dust, 0.6 * power);
      surface.blend(x, y - 1, dust, 0.4 * power);
    }
  }
  puff(surface, baseX, baseY, 9, dust, 0.5 * alpha);
  puff(surface, baseX - 8, baseY + 1, 5, dust, 0.3 * alpha);
  puff(surface, baseX + 8, baseY + 1, 5, dust, 0.3 * alpha);
  for (let bit = 0; bit < 7; bit += 1) {
    const angle = play.elapsed * 6 + bit * 1.3;
    const lift = (bit * 7 + play.elapsed * 14) % height;
    const color = ink(frame, bit % 2 === 0 ? '#9a7a46' : '#7aa84a');
    block(
      frame,
      { x: baseX + Math.cos(angle) * (5 + lift * 0.45), y: baseY - lift, w: 2, h: 1 },
      color,
      alpha,
    );
  }
}

const PETAL_COLORS = ['#f8bfd0', '#fde4ec', '#f4a8c0', '#ffffff'] as const;

function blossomPetals(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const alpha = fade(play.progress, 0.12);
  const deep = ink(frame, '#e083a4');
  const petals = Array.from({ length: 52 }, () => ({
    lag: random() * 0.4,
    lane: (random() - 0.5) * 140,
    height: random() * 90,
  }));
  for (const [petal, { lag, lane, height }] of petals.entries()) {
    const t = phase(play.progress, lag, lag + 0.6);
    if (t <= 0 || t >= 1) {
      continue;
    }
    const x = Math.round(lerp(play.from.x, play.to.x, t) + Math.sin(t * 7 + petal) * 7);
    const y = Math.round(play.at.y - 40 + lane * 0.6 + height * t + Math.cos(t * 5 + petal) * 6);
    const color = ink(frame, PETAL_COLORS[petal % PETAL_COLORS.length] ?? '#f8bfd0');
    const turn = Math.floor(play.elapsed * 4 + petal) % 3;
    surface.blend(x, y, color, alpha);
    surface.blend(x + 1, y, color, alpha);
    if (turn === 0) {
      surface.blend(x, y + 1, color, alpha);
      surface.blend(x + 1, y + 1, deep, 0.8 * alpha);
    } else if (turn === 1) {
      surface.blend(x + 1, y - 1, color, alpha);
      surface.blend(x + 2, y - 1, deep, 0.8 * alpha);
    } else {
      surface.blend(x, y - 1, color, alpha);
      surface.blend(x, y + 1, deep, 0.8 * alpha);
    }
  }
}

function sunsetGlow(frame: HappeningFrame): void {
  const { play, surface, scene, theme } = frame;
  const band = scene.cloudBand;
  const strength = Math.sin(Math.min(1, play.progress) * Math.PI) ** 0.6;
  const rose = rgb('#ff7f92');
  const gold = rgb('#ffc27a');
  const horizon = horizonOf(frame);
  const top = band.top - 14;
  for (let y = top; y < horizon; y += 1) {
    const share = ((y - top) / (horizon - top)) ** 1.3;
    const color = share > 0.6 ? gold : rose;
    for (let x = 0; x < STAGE_W; x += 1) {
      const sweep = 0.8 + 0.2 * Math.sin(x / 70 + play.variant * 6);
      surface.blend(x, y, color, 0.2 * strength * share * sweep);
    }
  }
  puff(surface, theme.orb.x, theme.orb.y, 54, gold, 0.3 * strength);
  puff(surface, theme.orb.x, theme.orb.y, 26, rgb('#fff0c0'), 0.3 * strength);
  for (let streak = 0; streak < 6; streak += 1) {
    const drift = play.elapsed * 1.2 * play.direction;
    const x = ((streak * 131 + play.variant * 200 + drift) % 760) - 70;
    const y = lerp(band.top - 4, band.bottom + 34, (streak * 0.37) % 1);
    const half = 34 + (streak % 3) * 14;
    for (let dy = -3; dy <= 3; dy += 1) {
      const reach = half * Math.sqrt(1 - (dy / 3.6) ** 2);
      const color = dy < 0 ? gold : rose;
      for (let dx = -reach; dx <= reach; dx += 1) {
        const edge = Math.sin((1 - Math.abs(dx) / reach) * Math.PI * 0.5);
        surface.blend(x + dx, y + dy, color, 0.6 * strength * edge * (1 - Math.abs(dy) / 5));
      }
    }
  }
}

function meteorShower(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const random = dice(play);
  const band = scene.cloudBand;
  const meteors = Array.from({ length: 9 }, (_, meteor) => ({
    start: 0.02 + meteor * 0.1 + random() * 0.03,
    x0: 70 + random() * 500,
    y0: band.top - 6 + random() * (band.bottom - band.top),
    length: 40 + random() * 40,
  }));
  for (const { start, x0, y0, length } of meteors) {
    const run = phase(play.progress, start, start + 0.14);
    if (run <= 0 || run >= 1) {
      continue;
    }
    const headX = x0 + play.direction * length * run;
    const headY = y0 + length * 0.4 * run;
    const strength = Math.sin(run * Math.PI);
    for (let back = 0; back < 16; back += 1) {
      surface.glow(
        headX - play.direction * back * 0.93,
        headY - back * 0.37,
        rgb('#fff2d0'),
        strength * 0.85 * (1 - back / 16),
      );
    }
    shine(surface, headX, headY, rgb('#ffffff'), strength);
  }
}

const CROSS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

function milkyWay(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const random = dice(play);
  const alpha = fade(play.progress, 0.3);
  const lowY = scene.cloudBand.bottom + 40;
  const start = play.direction === 1 ? 10 : 630;
  const end = play.direction === 1 ? 630 : 10;
  const haze = rgb('#c9d4ff');
  const star = rgb('#fffbe8');
  for (let step = 0; step <= 20; step += 1) {
    const t = step / 20;
    const swell = Math.sin(t * Math.PI) ** 0.5;
    puff(surface, lerp(start, end, t), lerp(lowY, 4, t), 16 + 10 * swell, haze, 0.15 * alpha);
  }
  for (let index = 0; index < 260; index += 1) {
    const t = random();
    const spread = (random() + random() + random() - 1.5) * 30;
    const x = lerp(start, end, t) + spread * 0.45;
    const y = lerp(lowY, 4, t) + spread;
    const twinkle = 0.6 + 0.4 * Math.sin(play.elapsed * (0.8 + random()) + index);
    const power = (random() > 0.88 ? 1 : 0.6) * twinkle * alpha;
    surface.blend(x, y, star, power);
    const arms = power > 0.7 ? CROSS : [];
    for (const [dx, dy] of arms) {
      surface.glow(x + dx, y + dy, star, power * 0.3);
    }
  }
}

function pollenGlitter(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const alpha = fade(play.progress, 0.2);
  const gold = rgb('#fff0a0');
  for (let mote = 0; mote < 70; mote += 1) {
    const baseX = 20 + random() * 600;
    const baseY = 120 + random() * 200;
    const pace = 0.5 + random() * 0.9;
    const x =
      baseX + Math.sin(play.elapsed * 0.35 + mote) * 9 + play.direction * play.elapsed * 1.5;
    const y =
      baseY - ((play.elapsed * 2.4 + mote * 5) % 26) + Math.cos(play.elapsed * 0.5 + mote) * 4;
    const sparkle = Math.max(0, Math.sin(play.elapsed * pace * 2.2 + mote * 2.3)) ** 3;
    surface.blend(x, y, gold, (0.3 + 0.7 * sparkle) * alpha);
    surface.blend(x + 1, y, gold, 0.3 * alpha);
    const arms = sparkle > 0.4 ? CROSS : [];
    for (const [dx, dy] of arms) {
      surface.blend(x + dx, y + dy, gold, 0.6 * sparkle * alpha);
      surface.blend(x + dx * 2, y + dy * 2, gold, 0.3 * sparkle * alpha);
    }
  }
}

const CONFETTI_COLORS = ['#e8505a', '#f4c842', '#4a8fe0', '#58b868', '#e878b8', '#ff9a40'] as const;

function confetti(frame: HappeningFrame): void {
  const { play } = frame;
  const random = dice(play);
  const alpha = fade(play.progress, 0.12);
  const pieces = Array.from({ length: 56 }, () => ({ lag: random() * 0.45, lane: random() * 140 }));
  for (const [piece, { lag, lane }] of pieces.entries()) {
    const t = phase(play.progress, lag, lag + 0.55);
    if (t <= 0 || t >= 1) {
      continue;
    }
    const color = ink(frame, CONFETTI_COLORS[piece % CONFETTI_COLORS.length] ?? '#e8505a');
    const x = lerp(play.from.x, play.to.x, t) + Math.sin(play.elapsed * 3 + piece) * 6;
    const y = play.at.y - 80 + lane * 0.5 + t * 100 + Math.sin(play.elapsed * 2 + piece * 1.7) * 4;
    const flip = Math.floor(play.elapsed * 6 + piece) % 3;
    block(frame, { x, y, w: flip === 1 ? 2 : 3 - flip, h: flip === 1 ? 3 : 2 }, color, alpha);
  }
}

function wispDance(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.18);
  const pale = rgb('#8affd0');
  const core = rgb('#eafff6');
  const lights = [
    { size: 1, offset: 0 },
    { size: 0.6, offset: 3.1 },
  ] as const;
  for (const { size, offset } of lights) {
    const wander = (back: number): readonly [number, number] => {
      const time = play.elapsed - back;
      return [
        play.at.x + Math.sin(time * 0.7 + offset) * 36 + Math.sin(time * 1.9) * 6,
        play.at.y - 8 + Math.sin(time * 1.1 + offset * 2) * 14 + Math.sin(time * 2.7) * 3,
      ];
    };
    for (let tail = 8; tail >= 1; tail -= 1) {
      const [tx, ty] = wander(tail * 0.1);
      puff(surface, tx, ty, 2.5 * size, pale, 0.3 * size * alpha * (1 - tail / 9));
    }
    const [x, y] = wander(0);
    const flicker = 0.75 + 0.25 * Math.sin(play.elapsed * 9 + offset * 5);
    puff(surface, x, y, 11 * size, pale, 0.3 * flicker * alpha);
    puff(surface, x, y, 5 * size, core, 0.5 * flicker * alpha);
    shine(surface, x, y, core, 1.2 * flicker * size * alpha);
  }
}

const FEATHER_COLORS = { w: '#fbfaf4', g: '#cfd6e2', s: '#b8ae94' };

const FEATHERS: readonly Sprite[] = [
  pic(
    `
    .......ww.
    .....wwwwg
    ...wwwwwg.
    .swwwwwg..
    sgwwwgg...
    s.ggg.....
    `,
    FEATHER_COLORS,
  ),
  pic(
    `
    ...ww...
    ..wwwg..
    ..wwwg..
    .wwwwgg.
    .wwwwgg.
    ..wwgg..
    ..wgg...
    ...s....
    ...s....
    `,
    FEATHER_COLORS,
  ),
  pic(
    `
    ..wwwwww..
    swwwwwwwwg
    .ggwwwwgg.
    ...gggg...
    `,
    FEATHER_COLORS,
  ),
];

function feather(frame: HappeningFrame): void {
  const { play } = frame;
  const landing = Math.min(335, Math.max(200, play.at.y + 20));
  const fall = phase(play.progress, 0.02, 0.88);
  const calm = 1 - fall * 0.5;
  const x = play.at.x + Math.sin(fall * 9) * 26 * calm;
  const y = landing - 150 * (1 - fall) ** 0.9;
  const sway = Math.cos(fall * 9);
  const pose = fall >= 1 ? 2 : Math.abs(sway) > 0.4 ? 0 : 1;
  stampFaded(frame, FEATHERS[pose], x, y, fade(play.progress, 0.08), sway > 0 ? 1 : -1);
}

export const WEATHER_GUESTS: Readonly<Record<string, HappeningArt>> = {
  'snow-flurry': { over: snowFlurry },
  drizzle: { over: drizzle },
  'double-rainbow': { behind: doubleRainbow },
  'heat-lightning': { behind: heatLightning },
  'dust-devil': { over: dustDevil },
  'blossom-petals': { over: blossomPetals },
  'sunset-glow': { behind: sunsetGlow },
  'meteor-shower': { behind: meteorShower },
  'milky-way': { behind: milkyWay },
  'pollen-glitter': { over: pollenGlitter },
  confetti: { over: confetti },
  'will-o-wisp': { over: wispDance },
  feather: { over: feather },
};
