import type { Rgb } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { dice, fade, ink, lerp, phase, puff, shine } from './kit.ts';

/**
Wetter und Licht: ein Schauer mit Regenbogen, Wind, Nebel, Sonnenstrahlen und
die stillen Erscheinungen der Nacht. Alles bleibt zart und blendet weich ein und aus.
*/

const RAINBOW: readonly Rgb[] = [
  rgb('#e8645a'),
  rgb('#f0a050'),
  rgb('#f2e070'),
  rgb('#78c878'),
  rgb('#5aa0e0'),
  rgb('#8a78d0'),
];

function horizonOf(frame: HappeningFrame): number {
  return frame.scene.sea?.top ?? frame.scene.cloudBand.bottom + 90;
}

function rainbow(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const strength = 0.32 * phase(play.progress, 0.45, 0.6) * fade(play.progress, 0.15);
  if (strength <= 0) {
    return;
  }
  const centerX = play.at.x;
  const centerY = horizonOf(frame) + 30;
  for (const [band, color] of RAINBOW.entries()) {
    const radius = 112 - band * 1.6;
    for (let step = 0; step <= 360; step += 1) {
      const angle = Math.PI + (step / 360) * Math.PI;
      surface.blend(
        centerX + Math.cos(angle) * radius,
        centerY + Math.sin(angle) * radius * 0.82,
        color,
        strength,
      );
    }
  }
}

function rain(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const strength = 0.6 * fade(phase(play.progress, 0, 0.6), 0.2);
  if (strength <= 0) {
    return;
  }
  const veil = ink(frame, '#8a96a4');
  for (let y = 0; y < 360; y += 1) {
    for (let x = 0; x < 640; x += 1) {
      surface.blend(x, y, veil, 0.1 * strength);
    }
  }
  const random = dice(play);
  const drop = ink(frame, '#e4eef6');
  for (let index = 0; index < 320; index += 1) {
    const x = random() * 680 - 20;
    const fall = (random() + play.elapsed * 1.6) % 1;
    const y = fall * 380 - 10;
    for (let length = 0; length < 5; length += 1) {
      surface.blend(x - fall * 6 - length * 0.4, y + length, drop, strength * (1 - length * 0.15));
    }
  }
}

const LEAF_COLORS = ['#d88a3a', '#c8603a', '#e8c048', '#7aa84a'] as const;

function leafGust(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const air = ink(frame, '#ffffff');
  for (let streak = 0; streak < 4; streak += 1) {
    const t = phase(play.progress, streak * 0.08, streak * 0.08 + 0.7);
    const x = lerp(play.from.x, play.to.x, t);
    const y = play.from.y - 30 + streak * 18;
    for (let along = 0; along < 22; along += 1) {
      surface.blend(
        x - play.direction * along,
        y + Math.sin(along / 3.5 + streak) * 1.5,
        air,
        0.6 * Math.sin((along / 22) * Math.PI) * fade(t, 0.2),
      );
    }
  }
  for (let leaf = 0; leaf < 24; leaf += 1) {
    const lag = random() * 0.35;
    const t = phase(play.progress, lag, lag + 0.65);
    const x = Math.round(lerp(play.from.x, play.to.x, t));
    const y = Math.round(play.from.y + (random() - 0.5) * 70 + Math.sin(t * 9 + leaf) * 8 - t * 20);
    const color = ink(frame, LEAF_COLORS[leaf % LEAF_COLORS.length] ?? '#d88a3a');
    const vein = ink(frame, '#6a3a1e');
    const turn = Math.floor(play.elapsed * 5 + leaf) % 3;
    if (turn === 0) {
      surface.rect(x - 1, y, 3, 1, color);
      surface.set(x, y + 1, color);
      surface.set(x + 2, y - 1, vein);
    } else if (turn === 1) {
      surface.rect(x, y - 1, 1, 3, color);
      surface.set(x + 1, y, color);
      surface.set(x - 1, y + 2, vein);
    } else {
      surface.rect(x, y, 2, 2, color);
      surface.set(x + 2, y + 2, vein);
    }
  }
}

function dandelionSeeds(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const white = ink(frame, '#fbf8ee');
  const stem = ink(frame, '#c8c0a8');
  for (let seed = 0; seed < 12; seed += 1) {
    const lag = random() * 0.3;
    const t = phase(play.progress, lag, lag + 0.7);
    const x = lerp(play.from.x, play.to.x, t) + (random() - 0.5) * 60;
    const y = play.from.y + (random() - 0.5) * 50 - t * 50 + Math.sin(play.elapsed + seed) * 4;
    surface.set(x, y, white);
    surface.set(x - 1, y - 1, white);
    surface.set(x + 1, y - 1, white);
    surface.set(x, y - 1, white);
    surface.set(x, y + 1, stem);
  }
}

function soapBubbles(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const rim = ink(frame, '#e8f6ff');
  const tint = ink(frame, '#f0c8f0');
  const bubbles = Array.from({ length: 9 }, () => ({
    lag: random() * 0.4,
    radius: 2 + Math.floor(random() * 3),
    spread: random() - 0.5,
  }));
  for (const [bubble, { lag, radius, spread }] of bubbles.entries()) {
    const life = phase(play.progress, lag, lag + 0.6);
    if (life <= 0 || life >= 1) {
      continue;
    }
    const x = lerp(play.from.x, play.to.x, life * 0.6 + lag * 0.4) + spread * 50;
    const y = play.from.y - 10 - life * 40 + Math.sin(play.elapsed * 1.3 + bubble) * 5;
    const steps = radius * 8;
    for (let step = 0; step < steps; step += 1) {
      const angle = (step / steps) * Math.PI * 2;
      surface.blend(
        x + Math.cos(angle) * radius,
        y + Math.sin(angle) * radius,
        step < steps / 2 ? rim : tint,
        0.55 * fade(life, 0.15),
      );
    }
    surface.blend(x - radius / 2, y - radius / 2, rim, 0.9 * fade(life, 0.15));
  }
}

function groundFog(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const mist = ink(frame, '#e8eef2');
  const strength = 0.2 * fade(play.progress, 0.25);
  for (let wisp = 0; wisp < 14; wisp += 1) {
    const x = ((random() * 760 + play.elapsed * play.direction * 6) % 760) - 60;
    const y = 200 + random() * 140;
    for (let lobe = 0; lobe < 4; lobe += 1) {
      puff(surface, x + lobe * 12, y + Math.sin(lobe) * 2, 9 + lobe * 2, mist, strength);
    }
  }
}

function sunbeams(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const strength = 0.2 * fade(play.progress, 0.3);
  const light = rgb('#fff4c8');
  const sun = theme.orb;
  for (let ray = 0; ray < 6; ray += 1) {
    const angle = 1.9 + ray * 0.22 + Math.sin(play.elapsed * 0.1 + ray) * 0.03;
    for (let along = sun.radius + 4; along < 240; along += 1) {
      const width = 1 + Math.floor(along / 60);
      for (let side = 0; side < width; side += 1) {
        surface.blend(
          sun.x + Math.cos(angle) * along - Math.sin(angle) * side,
          sun.y + Math.sin(angle) * along + Math.cos(angle) * side,
          light,
          strength * (1 - along / 240),
        );
      }
    }
  }
}

function moonHalo(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const moon = theme.orb;
  const strength = 0.3 * fade(play.progress, 0.3);
  for (const [extra, share] of [
    [10, 0.6],
    [11, 1],
    [12, 0.6],
    [6, 0.25],
  ] as const) {
    const radius = moon.radius + extra;
    const steps = Math.round(radius * 7);
    for (let step = 0; step < steps; step += 1) {
      const angle = (step / steps) * Math.PI * 2;
      surface.blend(
        moon.x + Math.cos(angle) * radius,
        moon.y + Math.sin(angle) * radius,
        rgb('#e8ecff'),
        strength * share,
      );
    }
  }
}

function aurora(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const strength = 0.32 * fade(play.progress, 0.25);
  const green = rgb('#7af0b0');
  const violet = rgb('#b48cf0');
  const t = play.elapsed;
  for (let x = 0; x < 640; x += 1) {
    const top =
      scene.cloudBand.top + 6 + 9 * Math.sin(x / 47 + t * 0.25) + 5 * Math.sin(x / 13 - t * 0.4);
    const length = 26 + 10 * Math.sin(x / 31 + t * 0.3);
    const ripple = 0.6 + 0.4 * Math.sin(x / 9 + t * 0.8);
    for (let row = 0; row < length; row += 1) {
      const share = row / length;
      surface.blend(x, top + row, share < 0.25 ? violet : green, strength * ripple * (1 - share));
    }
  }
}

function moonCloud(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const moon = theme.orb;
  const x = lerp(moon.x - 90 * play.direction, moon.x + 90 * play.direction, play.progress);
  const strength = 0.9 * fade(play.progress, 0.2);
  const body = theme.cloudShade;
  for (const [dx, dy, radius] of [
    [-14, 3, 7],
    [-5, -1, 9],
    [6, 1, 8],
    [15, 4, 6],
    [0, 5, 7],
  ] as const) {
    puff(surface, x + dx, moon.y + 4 + dy, radius, body, strength);
  }
}

/**
Die sieben Sterne des Großen Wagens, als Versatz vom Mittelpunkt.
*/
const DIPPER: readonly (readonly [number, number])[] = [
  [-26, 4],
  [-16, 2],
  [-7, 4],
  [2, 8],
  [3, 16],
  [17, 17],
  [18, 7],
];

function bigDipper(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const strength = fade(play.progress, 0.3);
  const y = scene.cloudBand.top + 8;
  const star = rgb('#fffbe8');
  for (const [index, [dx, dy]] of DIPPER.entries()) {
    const twinkle = 0.8 + 0.2 * Math.sin(play.elapsed * 1.2 + index * 2);
    shine(surface, play.at.x + dx, y + dy, star, strength * twinkle);
    const next = DIPPER[index + 1];
    if (next === undefined || index === 6) {
      continue;
    }
    for (let step = 1; step < 6; step += 1) {
      surface.blend(
        play.at.x + lerp(dx, next[0], step / 6),
        y + lerp(dy, next[1], step / 6),
        star,
        0.08 * strength,
      );
    }
  }
}

export const WEATHER: Readonly<Record<string, HappeningArt>> = {
  'shower-rainbow': { behind: rainbow, over: rain },
  'leaf-gust': { over: leafGust },
  'dandelion-seeds': { over: dandelionSeeds },
  'soap-bubbles': { over: soapBubbles },
  'ground-fog': { over: groundFog },
  sunbeams: { behind: sunbeams },
  'moon-halo': { behind: moonHalo },
  aurora: { behind: aurora },
  'moon-cloud': { behind: moonCloud },
  'big-dipper': { behind: bigDipper },
};
