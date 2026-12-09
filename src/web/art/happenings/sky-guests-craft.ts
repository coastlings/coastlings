import type { Rgb, Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, lerp, phase, pic, puff, shine, stamp, stampFaded } from './kit.ts';

/**
Was sonst noch am Himmel unterwegs ist: Drachenflieger, Hubschrauber, Fallschirme,
ein Doppeldecker, und nachts Rakete, Hexe, Ufo und Komet. Alles zieht hinter dem Land.
*/

const HANG_GLIDER = pic(
  `
  .....ccccc.....
  ..ccyyyyyyycc..
  cyy....k....yyc
  ......k.k......
  .....kkhkk.....
  ......ppp......
  `,
  { c: '#d84a3a', y: '#f2d04a', k: '#3a3a40', h: '#e8b890', p: '#3a5a8a' },
);

const HELI_COLORS = { k: '#2e2e34', r: '#c8402f', w: '#a8d0e8', g: '#8a8f98' };

const HELICOPTER: readonly Sprite[] = [
  pic(
    `
    kkkkkkkkkkkkk
    .......k.....
    ......rrrr...
    k....rrrrwww.
    krrrrrrrrrww.
    k.....rrrrr..
    ......g...g..
    .....ggggggg.
    `,
    HELI_COLORS,
  ),
  pic(
    `
    ...kkkkkkk...
    .......k.....
    ......rrrr...
    .....rrrrwww.
    krrrrrrrrrww.
    ......rrrrr..
    ......g...g..
    .....ggggggg.
    `,
    HELI_COLORS,
  ),
];

function canopy(main: string, stripe: string): Sprite {
  return pic(
    `
    ..abbba..
    .abaaaba.
    abaaaaaba
    l.......l
    .l.....l.
    ..l...l..
    ...lpl...
    ....p....
    `,
    { a: main, b: stripe, l: '#d8d4cc', p: '#2e3440' },
  );
}

const CANOPIES: readonly Sprite[] = [
  canopy('#e05a3a', '#f6e27a'),
  canopy('#3a7ad0', '#f2f2ee'),
  canopy('#4ab07a', '#f2d04a'),
];

const WITCH_COLORS = { k: '#1c1622', h: '#6f8a58', y: '#8a6a3a', s: '#5a4430', p: '#4a2a5a' };

const WITCH: readonly Sprite[] = [
  pic(
    `
    ......k......
    ......kk.....
    .....kkk.....
    ....kkkkk....
    ......kh.....
    .....pkkk....
    yyy.ppkkkk...
    yyyyssssssss.
    yyy...kk.....
    `,
    WITCH_COLORS,
  ),
  pic(
    `
    .....k.......
    ......kk.....
    .....kkk.....
    ....kkkkk....
    ......kh.....
    ...ppkkkk....
    yyypp.kkkk...
    yyyyssssssss.
    yyy...kk.....
    `,
    WITCH_COLORS,
  ),
];

const UFO = pic(
  `
  ....ccc....
  ...cwccc...
  .mmmmmmmmm.
  mmmmmmmmmmm
  ..ddddddd..
  `,
  { c: '#9ae8d8', w: '#e8fff8', m: '#b8bcc8', d: '#6a6e7a' },
);

function hangGlider(frame: HappeningFrame): void {
  const { play } = frame;
  const at = pointAlong(play, play.progress);
  const turn = play.elapsed * 0.25 + play.variant * 6;
  stamp(frame, HANG_GLIDER, at.x + Math.sin(turn) * 20, at.y + Math.cos(turn * 1.3) * 6);
}

function helicopter(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = pointAlong(play, play.progress);
  const y = at.y + Math.sin(play.elapsed * 0.6) * 2;
  stamp(frame, HELICOPTER[beat(play, 14, 2)], at.x, y, play.direction);
  const tail = Math.round(at.x) - play.direction * 7;
  const top = Math.round(y);
  const rotor = ink(frame, '#2e2e34');
  if (beat(play, 10, 2) === 0) {
    surface.line(tail, top - 5, tail, top - 1, rotor);
  } else {
    surface.line(tail - 1, top - 3, tail + 1, top - 3, rotor);
  }
}

function skydivers(frame: HappeningFrame): void {
  const { play, scene } = frame;
  const random = dice(play);
  const top = scene.cloudBand.top - 6;
  const bottom = (scene.sea?.top ?? scene.cloudBand.bottom + 50) - 14;
  for (const [index, sprite] of CANOPIES.entries()) {
    const start = index * 0.08 + random() * 0.04;
    const fall = phase(play.progress, start, start + 0.82);
    if (fall <= 0 || fall >= 1) {
      continue;
    }
    const sway = Math.sin(play.elapsed * 0.9 + index * 2) * 4;
    const x = play.at.x + (index - 1) * 26 + random() * 8 + play.direction * fall * 30 + sway;
    const y = lerp(top, bottom, fall);
    stampFaded(frame, sprite, x, y, fade(fall, 0.1));
  }
}

/**
Der Doppeldecker in jeder Lage: `heading` zeigt nach vorn, oben ist links davon.
*/
function biplaneAt(frame: HappeningFrame, x: number, y: number, heading: number): void {
  const { play, surface } = frame;
  const forward = { x: Math.cos(heading), y: Math.sin(heading) };
  const up = { x: play.direction * forward.y, y: -play.direction * forward.x };
  const dot = (along: number, lift: number, color: Rgb): void => {
    surface.set(
      Math.round(x + forward.x * along + up.x * lift),
      Math.round(y + forward.y * along + up.y * lift),
      color,
    );
  };
  const body = ink(frame, '#c8402f');
  const wing = ink(frame, '#f2e6c8');
  for (let along = -5; along <= 4; along += 0.5) {
    dot(along, 0, body);
    dot(along, 1, along > 0 ? body : wing);
  }
  for (let along = -1; along <= 3; along += 0.5) {
    dot(along, 4, wing);
    dot(along, -1, wing);
  }
  for (let lift = 1; lift <= 4; lift += 0.5) {
    dot(2, lift, ink(frame, '#7a5040'));
  }
  dot(-5, 2, body);
  dot(-5, 3, body);
  const blade = beat(play, 20, 2) === 0 ? 1 : -1;
  dot(5, blade + 0.5, ink(frame, '#5a5048'));
  dot(5, blade * 2 + 0.5, ink(frame, '#5a5048'));
}

function biplaneLoop(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const radius = 18;
  const y = Math.max(play.at.y + 10, radius * 2 + 10);
  const loop = phase(play.progress, 0.38, 0.62);
  const smoke = ink(frame, '#ffffff');
  const centerY = y - radius;
  const spot = (angle: number): { x: number; y: number } => ({
    x: play.at.x + play.direction * radius * Math.sin(angle),
    y: centerY + radius * Math.cos(angle),
  });
  for (let back = 0; back < 60; back += 1) {
    const angle = loop * Math.PI * 2 - back * 0.1;
    if (angle <= 0 || loop <= 0) {
      break;
    }
    const puffAt = spot(angle);
    const age = back / 60 + phase(play.progress, 0.62, 1);
    surface.blend(puffAt.x, puffAt.y, smoke, 0.55 * Math.max(0, 1 - age));
  }
  if (loop > 0 && loop < 1) {
    const angle = loop * Math.PI * 2;
    const at = spot(angle);
    const heading = Math.atan2(-Math.sin(angle), play.direction * Math.cos(angle));
    biplaneAt(frame, at.x, at.y, heading);
    return;
  }
  const isBefore = loop <= 0;
  const t = isBefore ? phase(play.progress, 0, 0.38) : phase(play.progress, 0.62, 1);
  const x = isBefore ? lerp(play.from.x, play.at.x, t) : lerp(play.at.x, play.to.x, t);
  biplaneAt(frame, x, y, play.direction === 1 ? 0 : Math.PI);
}

function rocketLaunch(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const base = (scene.sea?.top ?? scene.cloudBand.bottom + 30) - 1;
  const climb = phase(play.progress, 0.08, 0.9);
  const path = (t: number): { x: number; y: number } => ({
    x: play.at.x + play.direction * t * t * 40,
    y: base - t ** 1.6 * 150,
  });
  const ignite = phase(play.progress, 0.01, 0.08);
  if (ignite > 0 && climb <= 0) {
    shine(surface, play.at.x, base, rgb('#ffd890'), 0.5 * ignite);
    puff(surface, play.at.x, base - 1, 3 * ignite, ink(frame, '#c8c4d0'), 0.4);
  }
  if (climb <= 0) {
    return;
  }
  const fadeOut = 1 - phase(play.progress, 0.85, 1);
  const trail = Array.from({ length: 90 }, (_, step) => ({
    point: path(climb * (1 - step / 90)),
    age: step / 90,
  }));
  for (const { point, age } of trail.toReversed()) {
    puff(
      surface,
      point.x,
      point.y,
      1.5 + age * 3,
      ink(frame, '#9a98b0'),
      0.1 * (1 - age) * fadeOut,
    );
  }
  for (const { point, age } of trail) {
    surface.glow(point.x, point.y, rgb('#ffc070'), 0.7 * (1 - age) ** 2 * fadeOut);
  }
  const head = path(climb);
  surface.rect(Math.round(head.x), Math.round(head.y) - 3, 1, 3, ink(frame, '#f2f2f6'));
  const flicker = 0.7 + beat(play, 12, 2) * 0.3;
  shine(surface, head.x, head.y + 1, rgb('#ffe0a0'), flicker * fadeOut);
}

function witchMoon(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const x = lerp(play.from.x, play.to.x, play.progress);
  const y = theme.orb.y + 3 + (x - theme.orb.x) * 0.08 + Math.sin(play.elapsed * 1.5) * 2;
  const sparkle = rgb('#fff0b0');
  for (let spark = 0; spark < 6; spark += 1) {
    const back = 8 + spark * 5;
    const twinkle = (beat(play, 6, 2) + spark) % 2 === 0 ? 0.6 : 0.3;
    surface.glow(
      x - play.direction * back,
      y - 1 + Math.sin(play.elapsed * 4 + spark) * 2,
      sparkle,
      twinkle * (1 - spark / 6),
    );
  }
  stamp(frame, WITCH[beat(play, 4, 2)], x, y + 2, play.direction);
}

function ufo(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const arrive = phase(play.progress, 0, 0.12);
  const leave = phase(play.progress, 0.8, 0.9);
  const startX = play.at.x - play.direction * 260;
  const easeIn = 1 - (1 - arrive) ** 3;
  const dart = Math.round(Math.sin(play.elapsed * 0.9) * 2) * 6;
  const x = lerp(startX, play.at.x, easeIn) + play.direction * (leave ** 2 * 400) + dart * arrive;
  const y = play.at.y + Math.sin(play.elapsed * 2.2) * 1.5 - leave * leave * 60;
  const alpha = Math.min(1, arrive * 3) * (1 - phase(play.progress, 0.86, 0.9));
  if (alpha <= 0) {
    return;
  }
  const isBeaming = play.progress > 0.35 && play.progress < 0.6;
  if (isBeaming) {
    const beam = rgb('#c8ffe8');
    for (let row = 1; row <= 16; row += 1) {
      for (let dx = -Math.floor(row / 3); dx <= Math.floor(row / 3); dx += 1) {
        surface.blend(x + dx, y + row, beam, 0.16 * (1 - row / 17) * alpha);
      }
    }
  }
  stampFaded(frame, UFO, x, y, alpha);
  const lights = [rgb('#ff7a7a'), rgb('#ffe07a'), rgb('#7affc0')];
  for (let light = 0; light < 3; light += 1) {
    const color = lights[(beat(play, 5, 3) + light) % 3] ?? lights[0];
    if (color !== undefined) {
      shine(surface, x - 3 + light * 3, y - 1, color, 0.55 * alpha);
    }
  }
}

function comet(frame: HappeningFrame): void {
  const { play, surface, scene } = frame;
  const strength = fade(play.progress, 0.2);
  const x = play.at.x + (play.progress - 0.5) * 16 * play.direction;
  const y = scene.cloudBand.top + 4 + (play.progress - 0.5) * 6;
  const dust = rgb('#fff0d0');
  const ion = rgb('#a8d0ff');
  for (let back = 1; back < 70; back += 1) {
    const age = back / 70;
    const fadeAway = strength * (1 - age) ** 1.4;
    const tailX = x - play.direction * back;
    const shimmer = 0.85 + Math.sin(play.elapsed * 2 + back * 0.4) * 0.15;
    surface.glow(tailX, y - back * 0.18, ion, 0.35 * fadeAway * shimmer);
    const spread = 1 + age * 5;
    const middle = y + back * 0.1 + age * age * 16;
    for (let row = Math.floor(-spread); row <= Math.ceil(spread); row += 1) {
      const soft = Math.max(0, 1 - (Math.abs(row) / spread) ** 2);
      surface.glow(tailX, middle + row, dust, 0.32 * fadeAway * soft);
    }
  }
  puff(surface, x, y, 2.5, dust, 0.5 * strength);
  shine(surface, x, y, rgb('#ffffff'), strength);
}

export const SKY_GUESTS_CRAFT: Readonly<Record<string, HappeningArt>> = {
  'hang-glider': { behind: hangGlider },
  helicopter: { behind: helicopter },
  skydivers: { behind: skydivers },
  'biplane-loop': { behind: biplaneLoop },
  'rocket-launch': { behind: rocketLaunch },
  'witch-moon': { behind: witchMoon },
  ufo: { behind: ufo },
  comet: { behind: comet },
};
