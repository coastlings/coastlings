import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import {
  beat,
  dice,
  fade,
  flapBird,
  foam,
  ink,
  lerp,
  phase,
  pic,
  puff,
  ripple,
  stamp,
  stampFaded,
} from './kit.ts';

/**
Tiere im und am Meer: Delfine, ein Wal in der Ferne, eine Robbe, Seevögel und
Fische. Was taucht, blendet weich ins Wasser über.
*/

const DOLPHIN_COLORS = { g: '#5f7890', w: '#d8e0e6' };

const DOLPHIN: readonly Sprite[] = [
  pic(
    `
    .....gg
    ...gggw
    .gggw..
    gg.....
    `,
    DOLPHIN_COLORS,
  ),
  pic(
    `
    ...g...
    .ggggg.
    gwwwwgg
    .......
    `,
    DOLPHIN_COLORS,
  ),
  pic(
    `
    gg.....
    .gggw..
    ...gggw
    .....gg
    `,
    DOLPHIN_COLORS,
  ),
];

const FLUKE = pic(
  `
  g...g
  gg.gg
  ..g..
  ..g..
  `,
  { g: '#3a4656' },
);

const SEAL_COLORS = { g: '#7d7468', l: '#a89c8c', k: '#1e1a18', n: '#3a302a' };

const SEAL: readonly Sprite[] = [
  pic(
    `
    ..ggg.
    .ggggg
    .gkgkg
    .lgggn
    ..lgg.
    ..ggg.
    .gggg.
    `,
    SEAL_COLORS,
  ),
  pic(
    `
    .ggg..
    ggggg.
    kgkgg.
    nggll.
    .gll..
    .ggg..
    .gggg.
    `,
    SEAL_COLORS,
  ),
];

const CORMORANT = pic(
  `
  ....kk.
  ....k.y
  ....k..
  kkkkkk.
  .kkkk..
  `,
  { k: '#1e2228', y: '#d8a040' },
);

const GULL_FLOAT = pic(
  `
  ....ww.
  ....wwy
  kgwwww.
  .wwwww.
  `,
  { w: '#f4f2ea', g: '#a8b0ba', k: '#2a2a2e', y: '#e0b040' },
);

function dolphins(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const lead = pointAlong(play, play.progress);
  for (let index = 0; index < 3; index += 1) {
    const cycle = (play.elapsed / 2.4 + index * 0.37) % 1;
    const x = lead.x - play.direction * index * 16;
    const y = lead.y + index * 2;
    if (cycle < 0.45) {
      const air = cycle / 0.45;
      const sprite = DOLPHIN[Math.min(2, Math.floor(air * 3))];
      stamp(frame, sprite, x, y - Math.sin(air * Math.PI) * 6, play.direction);
    } else if (cycle < 0.7) {
      ripple(surface, x + play.direction * 3, y + 1, 1 + (cycle - 0.45) * 14, foam(frame), 0.5);
    } else {
      const fin = ink(frame, '#4f667e');
      surface.set(x, y - 1, fin);
      surface.rect(Math.round(x) - 1, Math.round(y), 3, 1, fin);
    }
  }
}

function whaleSpout(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const back = fade(phase(play.progress, 0.08, 0.82), 0.2);
  if (back > 0) {
    const body = ink(frame, '#3a4656');
    const shine = ink(frame, '#6a7a8c');
    for (let column = -7; column <= 7; column += 1) {
      const height = Math.round(Math.cos((column / 8) * (Math.PI / 2)) * 3);
      for (let row = 0; row < height; row += 1) {
        surface.blend(x + column, y - row, row === height - 1 ? shine : body, back);
      }
    }
    ripple(surface, x, y + 1, 9, foam(frame), 0.35 * back);
  }
  for (const start of [0.25, 0.52]) {
    const spout = phase(play.progress, start, start + 0.2);
    if (spout <= 0 || spout >= 1) {
      continue;
    }
    const height = 14 * Math.min(1, spout * 3);
    for (let drop = 0; drop < 30; drop += 1) {
      const rise = ((drop * 7) % 30) / 30;
      const side = drop % 2 === 0 ? 1 : -1;
      const spread = side * rise * rise * 4 * (0.6 + 0.4 * Math.sin(drop));
      surface.blend(
        x - 3 + spread,
        y - 3 - rise * height,
        rgb('#f4f8fa'),
        0.75 * (1 - spout * spout),
      );
    }
  }
  const dive = phase(play.progress, 0.82, 0.97);
  if (dive > 0 && dive < 1) {
    stampFaded(frame, FLUKE, x + 3, y - Math.sin(dive * Math.PI) * 3, Math.sin(dive * Math.PI));
  }
}

function sealPeek(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const rise = phase(play.progress, 0.05, 0.18) - phase(play.progress, 0.86, 0.97);
  const { x, y } = play.at;
  const look = Math.floor(play.elapsed / 3) % 2;
  stampFaded(frame, SEAL[look], x, y + Math.round((1 - rise) * 4), rise);
  const wave = (play.elapsed * 0.6) % 1;
  ripple(surface, x, y + 1, 3 + wave * 5, foam(frame), 0.5 * rise * (1 - wave));
}

function cormorant(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const random = dice(play);
  const stints: readonly (readonly [number, number])[] = [
    [0, 0.25],
    [0.38, 0.62],
    [0.74, 1],
  ];
  for (const [index, [start, end]] of stints.entries()) {
    const x = play.at.x + play.direction * (index * 26 + random() * 6);
    const y = play.at.y + random() * 4;
    const stint = phase(play.progress, start, end);
    if (stint > 0 && stint < 1) {
      stampFaded(frame, CORMORANT, x, y, fade(stint, 0.08), play.direction);
    } else if (play.progress >= end && play.progress < end + 0.08) {
      const age = (play.progress - end) / 0.08;
      ripple(surface, x, y + 1, 1 + age * 4, foam(frame), 0.6 * (1 - age));
    }
  }
}

function gullLanding(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const land = phase(play.progress, 0, 0.3);
  const lift = phase(play.progress, 0.85, 1);
  const white = ink(frame, '#f4f2ea');
  if (land < 1) {
    const x = lerp(play.at.x - play.direction * 160, play.at.x, land);
    const y = lerp(play.at.y - 50, play.at.y - 2, Math.sqrt(land));
    flapBird(surface, x, y, 3, beat(play, 3, 2) === 0, white);
    return;
  }
  if (lift > 0) {
    const x = play.at.x + play.direction * lift * 120;
    flapBird(surface, x, play.at.y - 2 - lift * lift * 60, 3, beat(play, 5, 2) === 0, white);
    if (lift < 0.2) {
      ripple(surface, play.at.x, play.at.y + 1, 2 + lift * 20, foam(frame), 0.5);
    }
    return;
  }
  const bob = Math.round(Math.sin(play.elapsed * 1.5) * 0.7);
  stamp(frame, GULL_FLOAT, play.at.x, play.at.y + bob, play.direction);
}

function fishShoal(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const center = pointAlong(play, 0.25 + play.progress * 0.5);
  const random = dice(play);
  const glint = foam(frame);
  const alpha = fade(play.progress, 0.15);
  for (let dash = 0; dash < 26; dash += 1) {
    const x = center.x + (random() - 0.5) * 50;
    const y = center.y + (random() - 0.5) * 8;
    const shimmer = 0.5 + 0.5 * Math.sin(play.elapsed * 2 + dash * 1.3);
    surface.blend(x, y, glint, 0.55 * shimmer * alpha);
    surface.blend(x + 1, y, glint, 0.35 * shimmer * alpha);
  }
  const hop = (play.elapsed * 0.9) % 1;
  if (hop >= 0.35) {
    return;
  }
  const x = center.x + (random() - 0.5) * 30 + hop * 8;
  surface.set(x, center.y - Math.sin((hop / 0.35) * Math.PI) * 3, ink(frame, '#d8e0e8'));
}

function seaGlow(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const strength = fade(play.progress, 0.25);
  const glow = rgb('#6ff0ff');
  for (let line = 0; line < 4; line += 1) {
    const y = play.at.y + line * 4 - 4;
    for (let dx = -40; dx <= 40; dx += 1) {
      const wave = Math.sin(dx / 5 + play.elapsed * 1.2 + line * 1.7);
      if (wave <= 0.55) {
        continue;
      }
      const edge = 1 - Math.abs(dx) / 41;
      surface.glow(
        play.at.x + dx,
        y + Math.round(wave),
        glow,
        ((wave - 0.55) / 0.45) * 0.55 * edge * strength,
      );
    }
  }
}

function gannetPlunge(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const high = y - 70;
  const white = ink(frame, '#f6f4ee');
  if (play.progress < 0.38) {
    const angle = play.elapsed * 1.2;
    flapBird(
      surface,
      x + Math.cos(angle) * 22,
      high + Math.sin(angle) * 5,
      3,
      beat(play, 2, 2) === 0,
      white,
    );
    surface.set(x + Math.cos(angle) * 22 - 4, high + Math.sin(angle) * 5, ink(frame, '#2a2a2e'));
    return;
  }
  const dive = phase(play.progress, 0.38, 0.48);
  if (dive < 1) {
    const headY = lerp(high, y, dive * dive);
    surface.line(x + 22 - dive * 22, headY - 4, x + 22 - dive * 22, headY, white);
    return;
  }
  const splash = phase(play.progress, 0.48, 0.7);
  if (splash < 1) {
    for (let drop = 0; drop < 12; drop += 1) {
      const angle = Math.PI * (0.15 + (drop / 11) * 0.7);
      const reach = splash * 8;
      surface.blend(
        x + Math.cos(angle) * reach * 0.6,
        y - Math.sin(angle) * reach + splash * splash * 6,
        foam(frame),
        0.8 * (1 - splash),
      );
    }
    ripple(surface, x, y + 1, 1 + splash * 6, foam(frame), 0.6 * (1 - splash));
    return;
  }
  puff(surface, x, y, 1, white, fade(phase(play.progress, 0.72, 1), 0.2));
}

export const SEA_LIFE: Readonly<Record<string, HappeningArt>> = {
  dolphins: { behind: dolphins },
  'whale-spout': { behind: whaleSpout },
  'seal-peek': { behind: sealPeek },
  cormorant: { behind: cormorant },
  'gull-landing': { behind: gullLanding },
  'fish-shoal': { behind: fishShoal },
  'sea-glow': { behind: seaGlow },
  'gannet-plunge': { behind: gannetPlunge },
};
