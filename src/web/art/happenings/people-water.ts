import type { Rgb, Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import {
  beat,
  fade,
  foam,
  hull,
  ink,
  lerp,
  phase,
  pic,
  puff,
  ripple,
  shine,
  stamp,
  stampFaded,
  wake,
} from './kit.ts';

/**
Menschen und Boote auf dem Wasser. Die Menschen darin sind ferne Passanten:
winzig, ohne Namen, nur Kopf, Rumpf und ein Paddel oder eine Angel.
*/

const SKIN = '#e0b890';

function sailboat(sail: string, shade: string, side: string): readonly Sprite[] {
  const colors = { k: '#5a4a3a', s: sail, d: shade, h: side, r: '#f4f2ea', b: '#3a3438', f: SKIN };
  return [
    pic(
      `
      .....k...
      ....sk...
      ...ssk...
      ..sssk.d.
      .ssssk.dd
      ssssskddd
      .f...k...
      rrrrrrrrr
      .hhhhhhh.
      ..bbbbb..
      `,
      colors,
    ),
    pic(
      `
      .....k...
      ....dk...
      ...ddk...
      ..dddk.s.
      .ddddk.ss
      dddddksss
      ..f..k...
      rrrrrrrrr
      .hhhhhhh.
      ..bbbbb..
      `,
      colors,
    ),
  ];
}

const DINGHY = sailboat('#f4f0e2', '#d0c8b0', '#4f7aa8');

const RACERS: readonly (readonly Sprite[])[] = [
  sailboat('#f4f0e2', '#cfc6ae', '#e8e4da'),
  sailboat('#e8704a', '#b8503a', '#2f4a6a'),
  sailboat('#5a8ac8', '#3e6aa0', '#e8e4da'),
];

const TOY_BOAT: readonly Sprite[] = [
  pic(
    `
    ..r..
    ..kw.
    ..kww
    yyyyy
    .yyy.
    `,
    { r: '#d8443a', k: '#6a5440', w: '#fbfaf4', y: '#e0a030' },
  ),
  pic(
    `
    ...r.
    ..kw.
    ..kww
    .yyyy
    yyyy.
    `,
    { r: '#d8443a', k: '#6a5440', w: '#fbfaf4', y: '#e0a030' },
  ),
];

const SWAN_PEDALO: readonly Sprite[] = [
  pic(
    `
    ...........ww.
    ..........wwwo
    ..........w...
    ...f..f...w...
    ...c..g...w...
    .wwwwwwwwwww..
    wwwwwwwwwwww..
    .wwwwwwwwww...
    ..ppppppppp...
    `,
    { w: '#f6f4ec', o: '#d9783a', f: SKIN, c: '#d8443a', g: '#4f8a5a', p: '#b8b4a8' },
  ),
  pic(
    `
    ...........ww.
    ..........wwwo
    ..........w...
    ...f..f...w...
    ...c..g...w...
    .wwwwwwwwwww..
    wwwwwwwwwwww..
    wwwwwwwwwww...
    .ppppppppp....
    `,
    { w: '#f6f4ec', o: '#d9783a', f: SKIN, c: '#d8443a', g: '#4f8a5a', p: '#b8b4a8' },
  ),
];

const ANGLER_COLORS = {
  h: '#5a6a3a',
  f: SKIN,
  j: '#3e6a5a',
  a: '#2f5048',
  p: '#4a4a52',
  b: '#2a2a2e',
};

const ANGLER: readonly Sprite[] = [
  pic(
    `
    .hh.
    hhhh
    .ff.
    .jja
    .jja
    .jj.
    .pp.
    .pp.
    .p.p
    .b.b
    `,
    ANGLER_COLORS,
  ),
  pic(
    `
    .hh.
    hhhh
    .ff.
    .jj.
    .jja
    .jja
    .pp.
    .pp.
    .p.p
    .b.b
    `,
    ANGLER_COLORS,
  ),
];

const SEAPLANE = pic(
  `
  r.............
  rr..wwwwwwww..
  bbbbbbbbbbbg..
  .bbbbbbbbbbb..
  .....l...l....
  ..ffffffffff..
  `,
  { r: '#c8443a', w: '#c8443a', b: '#eeeae0', g: '#5a7fa8', l: '#5a5a62', f: '#9a9ea8' },
);

function afloat(frame: HappeningFrame, t = frame.play.progress): { x: number; y: number } {
  const at = pointAlong(frame.play, t);
  return { x: Math.round(at.x), y: Math.round(at.y + Math.sin(frame.play.elapsed * 1.4) * 0.5) };
}

function horizonY(frame: HappeningFrame): number {
  return (frame.scene.sea?.top ?? 124) + 4;
}

/**
Hin und her um einen festen Punkt: Lage auf der Bahn von 0 bis 1 und die Richtung, in die es gerade geht.
*/
function lanes(progress: number, laps: number): { readonly s: number; readonly heading: 1 | -1 } {
  const u = (progress * laps) % 2;
  return u < 1 ? { s: u, heading: 1 } : { s: 2 - u, heading: -1 };
}

function swimmer(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const lap = lanes(play.progress, 3);
  const heading = lap.heading === 1 ? play.direction : (-play.direction as 1 | -1);
  const x = Math.round(play.at.x + (lap.s - 0.5) * 44 * play.direction);
  const y = Math.round(play.at.y + Math.sin(play.elapsed * 2) * 0.4);
  const alpha = fade(play.progress, 0.08);
  const water = foam(frame);
  wake(surface, x - heading * 3, y, heading, 4, water);
  surface.blend(x - heading, y, ink(frame, SKIN), 0.45 * alpha);
  surface.blend(x - heading * 2, y, ink(frame, SKIN), 0.3 * alpha);
  surface.blend(x, y - 1, ink(frame, '#d8443a'), alpha);
  surface.blend(x + heading, y - 1, ink(frame, '#d8443a'), alpha);
  surface.blend(x + heading, y, ink(frame, SKIN), alpha);
  const stroke = beat(play, 2.4, 4);
  const arm = ink(frame, SKIN);
  switch (stroke) {
    case 0: {
      surface.blend(x - heading, y - 2, arm, alpha);
      break;
    }
    case 1: {
      surface.blend(x + heading, y - 3, arm, alpha);
      surface.blend(x, y - 2, arm, alpha);
      break;
    }
    case 2: {
      surface.blend(x + heading * 3, y - 1, arm, alpha);
      ripple(surface, x + heading * 3, y, 1.5, water, 0.5 * alpha);
      break;
    }
    default: {
      break;
    }
  }
  for (let kick = 0; kick < 2; kick += 1) {
    surface.blend(x - heading * (4 + kick), y - ((stroke + kick) % 2), water, 0.7 * alpha);
  }
}

function sailingDinghy(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const tack = lanes(play.progress, 5);
  const at = pointAlong(play, play.progress);
  const x = Math.round(at.x);
  const y = Math.round(at.y + (tack.s - 0.5) * 6 + Math.sin(play.elapsed * 1.4) * 0.5);
  wake(surface, x - play.direction * 5, y, play.direction, 10, foam(frame));
  stamp(frame, DINGHY[tack.heading === 1 ? 0 : 1], x, y, play.direction);
  if (beat(play, 3, 2) === 0) {
    surface.blend(x + play.direction * 5, y - 1, foam(frame), 0.7);
  }
}

function regatta(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const mark = pointAlong(play, 0.5);
  surface.rect(Math.round(mark.x), Math.round(mark.y) - 3, 2, 3, ink(frame, '#f0b030'));
  ripple(surface, mark.x + 1, mark.y + 1, 2.5, foam(frame), 0.4);
  const order = [2, 0, 1] as const;
  for (const racer of order) {
    const lead = racer * 0.035 - 0.035;
    const surge = Math.sin(play.elapsed * 0.3 + racer * 2) * 0.015;
    const t = play.progress * 1.08 - 0.04 + lead + surge;
    const at = afloat(frame, t);
    const y = at.y - 6 + racer * 5;
    wake(surface, at.x - play.direction * 5, y, play.direction, 9, foam(frame));
    stamp(frame, RACERS[racer]?.[beat(play, 0.5, 2)], at.x, y, play.direction);
  }
}

function paddleboard(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = Math.round(play.at.x + (play.progress - 0.5) * 90 * play.direction);
  const y = Math.round(play.at.y + Math.sin(play.elapsed * 1.2) * 0.5);
  const alpha = fade(play.progress, 0.08);
  wake(surface, x - play.direction * 5, y, play.direction, 7, foam(frame));
  surface.rect(x - 5, y, 10, 1, ink(frame, '#f4f2ea'));
  surface.rect(x - 4, y + 1, 8, 1, ink(frame, '#2fa0a8'));
  const sweep = Math.sin(play.elapsed * Math.PI * 0.8);
  const tipX = x + play.direction * Math.round(sweep * 3);
  surface.line(x + play.direction, y - 7, tipX, y + 1, ink(frame, '#c8a878'));
  if (sweep > 0.6) {
    ripple(surface, tipX, y + 1, 1.5, foam(frame), 0.5 * alpha);
  }
  surface.rect(x, y - 3, 1, 3, ink(frame, '#2a3440'));
  surface.rect(x, y - 6, 1, 3, ink(frame, '#e0603a'));
  surface.set(x, y - 7, ink(frame, SKIN));
}

function canoe(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = afloat(frame);
  const alpha = fade(play.progress, 0.08);
  const water = foam(frame);
  wake(surface, x - play.direction * 6, y, play.direction, 10, water);
  surface.rect(x - 6, y - 1, 12, 1, ink(frame, '#c8503c'));
  surface.rect(x - 5, y, 10, 1, ink(frame, '#9a3a2e'));
  surface.set(x + play.direction * 6, y - 2, ink(frame, '#c8503c'));
  surface.set(x - play.direction * 6, y - 2, ink(frame, '#c8503c'));
  const people = [
    { at: 3, shirt: '#f0c040', lag: 0 },
    { at: -3, shirt: '#4f7aa8', lag: Math.PI },
  ];
  for (const person of people) {
    const px = x + play.direction * person.at;
    const reach = Math.sin(play.elapsed * Math.PI * 1.2 + person.lag);
    const tipX = px - play.direction * Math.round(1 + reach * 2);
    surface.line(px + play.direction, y - 4, tipX, y + 1, ink(frame, '#c8a878'));
    if (reach > 0.7) {
      ripple(surface, tipX, y + 1, 1.5, water, 0.45 * alpha);
    }
    surface.rect(px, y - 3, 1, 2, ink(frame, person.shirt));
    surface.set(px, y - 4, ink(frame, SKIN));
  }
}

function castLine(frame: HappeningFrame, tip: { x: number; y: number }): { x: number; y: number } {
  const { play } = frame;
  const fly = phase(play.progress, 0.1, 0.18);
  const reel = phase(play.progress, 0.7, 0.78);
  const dip = play.progress > 0.6 && play.progress < 0.7 ? Math.floor(play.elapsed * 3) % 2 : 0;
  const t = Math.min(fly, 1 - reel);
  return {
    x: lerp(tip.x, play.to.x, t),
    y: lerp(tip.y, play.to.y, t) - Math.sin(t * Math.PI) * 10 * (1 - reel) + dip,
  };
}

function anglerShore(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const facing = play.to.x >= play.from.x ? 1 : -1;
  const alpha = fade(play.progress, 0.08);
  const x = Math.round(play.from.x);
  const y = Math.round(play.from.y);
  const isBending = play.progress > 0.6 && play.progress < 0.78;
  const tip = { x: x + facing * (isBending ? 8 : 6), y: y - (isBending ? 11 : 15) };
  stampFaded(frame, ANGLER[isBending ? 1 : 0], x, y, alpha, facing);
  surface.line(x + facing * 2, y - 6, tip.x, tip.y, ink(frame, '#6a5440'));
  const bobber = castLine(frame, tip);
  const line = ink(frame, '#e8e4da');
  for (let step = 1; step < 12; step += 1) {
    const t = step / 12;
    const sag = Math.sin(t * Math.PI) * 2;
    surface.blend(lerp(tip.x, bobber.x, t), lerp(tip.y, bobber.y, t) + sag, line, 0.35 * alpha);
  }
  surface.blend(Math.round(bobber.x), Math.round(bobber.y) - 1, ink(frame, '#e0443a'), alpha);
  surface.blend(Math.round(bobber.x), Math.round(bobber.y), ink(frame, '#f4f2ea'), alpha);
  if (play.progress > 0.18 && play.progress < 0.7) {
    ripple(surface, bobber.x, bobber.y + 1, 1 + (play.elapsed % 2), foam(frame), 0.4 * alpha);
  }
  if (play.progress > 0.78 && play.progress < 0.9) {
    surface.blend(tip.x, tip.y + 2, ink(frame, '#c8d0d8'), alpha);
    surface.blend(tip.x, tip.y + 3, ink(frame, '#c8d0d8'), alpha);
  }
  surface.rect(x - facing * 4, y - 2, 3, 3, ink(frame, '#7a8088'));
  if (theme.lamps > 0) {
    shine(surface, x - facing * 3, y - 4, rgb('#ffcf7a'), 0.85 * theme.lamps * alpha);
  }
}

function toySailboat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const at = pointAlong(play, play.progress);
  const x = Math.round(at.x);
  const y = Math.round(at.y);
  const alpha = fade(play.progress, 0.1);
  wake(surface, x - play.direction * 3, y, play.direction, 5, foam(frame));
  stampFaded(frame, TOY_BOAT[beat(play, 0.7, 2)], x, y, alpha, play.direction);
}

function pedalBoat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const center = pointAlong(play, 0.5);
  const reach = Math.max(10, Math.abs(play.to.x - play.from.x) * 0.35);
  const angle = play.progress * Math.PI * 2;
  const x = Math.round(center.x + Math.sin(angle) * reach * play.direction);
  const y = Math.round(center.y - Math.cos(angle) * 3 + Math.sin(play.elapsed * 1.3) * 0.4);
  const facing = Math.cos(angle) >= 0 ? play.direction : (-play.direction as 1 | -1);
  const alpha = fade(play.progress, 0.08);
  wake(surface, x - facing * 7, y, facing, 9, foam(frame));
  stampFaded(frame, SWAN_PEDALO[beat(play, 2, 2)], x, y, alpha, facing);
  if (beat(play, 2, 2) === 0) {
    surface.blend(x - facing * 7, y - 1, foam(frame), 0.6 * alpha);
  }
}

function nightFisher(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = Math.round(play.at.x + (play.progress - 0.5) * 30 * play.direction);
  const y = Math.round(play.at.y + Math.sin(play.elapsed * 1.1) * 0.5);
  const alpha = fade(play.progress, 0.1);
  const warm = rgb('#ffe0a0');
  const lampX = x + play.direction * 9;
  for (let row = 1; row < 7; row += 1) {
    const sway = Math.round(Math.sin(play.elapsed * 2 + row) * 1);
    surface.glow(lampX + sway, y + row, warm, 0.3 * alpha * (1 - row / 7));
  }
  for (let fish = 0; fish < 5; fish += 1) {
    const turn = play.elapsed * (0.9 + fish * 0.15) + fish * 1.3;
    if (Math.sin(turn * 3) > 0.2) {
      surface.glow(
        lampX + Math.cos(turn) * 5,
        y + 3 + Math.sin(turn) * 2,
        ink(frame, '#d8e8f0'),
        0.7 * alpha,
      );
    }
  }
  hull(surface, x, y - 2, 11, { side: ink(frame, '#4a3a30'), keel: ink(frame, '#2e2620') });
  surface.rect(x - play.direction, y - 4, 1, 2, ink(frame, '#3a4a5a'));
  surface.set(x - play.direction, y - 5, ink(frame, '#a8805a'));
  const pole = ink(frame, '#5a4a3a');
  surface.line(x + play.direction * 3, y - 2, lampX, y - 6, pole);
  shine(surface, lampX, y - 5, warm, alpha);
  if (Math.floor(play.elapsed / 3) % 2 === 0) {
    ripple(surface, lampX, y + 2, 2 + (play.elapsed % 3), warm, 0.35 * alpha);
  }
}

function periscope(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const rise = phase(play.progress, 0.05, 0.18) * (1 - phase(play.progress, 0.85, 0.97));
  if (rise <= 0) {
    return;
  }
  const x = Math.round(play.at.x + (play.progress - 0.5) * 36 * play.direction);
  const y = Math.round(play.at.y);
  const height = Math.round(7 * rise);
  const steel = ink(frame, '#5a5e66');
  surface.rect(x, y - height, 1, height, steel);
  surface.rect(x - 1, y - height - 1, 3, 2, steel);
  const look = Math.floor(play.progress * 8) % 4;
  const lens: Rgb = ink(frame, '#cfe0ea');
  const lensX = [x + 1, x, x - 1, x][look] ?? x;
  surface.set(lensX, y - height - 1, lens);
  wake(surface, x - play.direction, y, play.direction, 6, foam(frame));
  surface.blend(x + play.direction, y, foam(frame), 0.8);
  surface.blend(x - play.direction, y, foam(frame), 0.8);
  if (rise < 1) {
    ripple(surface, x, y + 1, 3 - rise * 2, foam(frame), 0.5);
  }
}

function seaplane(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const land = play.at;
  const approach = phase(play.progress, 0, 0.45);
  const glide = phase(play.progress, 0.45, 1);
  const heading = play.direction;
  const run = 1 - (1 - glide) ** 2;
  const x =
    glide > 0 ? land.x + heading * 60 * run : lerp(land.x - heading * 120, land.x, approach);
  const y = glide > 0 ? land.y : lerp(land.y - 48, land.y, approach ** 1.6);
  const alpha = Math.min(1, fade(play.progress, 0.06) * 2);
  if (glide > 0) {
    wake(surface, x - heading * 6, y, heading, Math.round(14 * (1 - glide)) + 3, foam(frame));
  }
  if (glide > 0 && glide < 0.2) {
    for (let drop = 0; drop < 6; drop += 1) {
      puff(surface, x - heading * (drop * 2 - 2), y - 2 - (drop % 3), 1.2, foam(frame), 0.6);
    }
  }
  stampFaded(frame, SEAPLANE, x, y, alpha, heading);
  if (glide > 0.85) {
    return;
  }
  const blade = beat(play, 12, 2);
  const noseX = Math.round(x) + heading * 5;
  surface.blend(noseX, Math.round(y) - 4 + blade * 2, ink(frame, '#3a3a40'), 0.8 * alpha);
}

function containerShip(frame: HappeningFrame): void {
  const { play, surface, theme } = frame;
  const x = Math.round(pointAlong(play, play.progress).x);
  const y = horizonY(frame);
  const back = -play.direction;
  hull(surface, x, y - 2, 46, { side: ink(frame, '#2e3a50'), keel: ink(frame, '#8a3a32') });
  surface.set(x + play.direction * 23, y - 3, ink(frame, '#2e3a50'));
  const boxes = ['#b8473a', '#3a6a9a', '#d8a040', '#4f8a5a', '#8a8a90', '#c86a3a'];
  for (let slot = 0; slot < 9; slot += 1) {
    const left = x - 14 + slot * 4 - (play.direction === 1 ? 4 : -4);
    const tall = 1 + ((slot * 7 + Math.floor(play.variant * 5)) % 3);
    for (let tier = 0; tier < tall; tier += 1) {
      const color = boxes[(slot * 3 + tier * 5) % boxes.length] ?? '#8a8a90';
      surface.rect(left, y - 4 - tier * 2, 3, 2, ink(frame, color));
    }
  }
  const bridge = x + back * 19;
  surface.rect(bridge - 2, y - 9, 5, 7, ink(frame, '#eeeae0'));
  surface.rect(bridge - 2, y - 8, 5, 1, ink(frame, '#3a4a5a'));
  surface.rect(bridge + back * 3, y - 7, 1, 5, ink(frame, '#2e3a50'));
  if (theme.lamps <= 0) {
    return;
  }
  const light = rgb('#ffe0a0');
  surface.glow(bridge - 1, y - 8, light, 0.9 * theme.lamps);
  surface.glow(bridge + 1, y - 8, light, 0.9 * theme.lamps);
  shine(surface, x + play.direction * 21, y - 6, rgb('#fff4dc'), 0.9 * theme.lamps);
  shine(surface, bridge, y - 11, rgb('#ff6a5a'), 0.7 * theme.lamps);
}

function rescueBoat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = afloat(frame);
  const heading = play.direction;
  const water = foam(frame);
  wake(surface, x - heading * 10, y, heading, 22, water);
  for (let spray = 0; spray < 3; spray += 1) {
    surface.blend(x + heading * (9 + spray), y - 1 - ((beat(play, 6, 2) + spray) % 2), water, 0.8);
  }
  hull(surface, x, y - 2, 20, {
    side: ink(frame, '#d8443a'),
    keel: ink(frame, '#2e2e34'),
    rim: ink(frame, '#f4f2ea'),
  });
  surface.rect(x - 5, y - 5, 9, 3, ink(frame, '#f4f2ea'));
  surface.rect(x - 4 + (heading === 1 ? 4 : 0), y - 4, 4, 1, ink(frame, '#3a4a5a'));
  surface.rect(x - 1, y - 7, 3, 2, ink(frame, '#d8443a'));
  surface.line(x, y - 7, x, y - 11, ink(frame, '#4a4a52'));
  surface.set(x + heading, y - 10, ink(frame, '#f0b030'));
  const drill = phase(play.progress, 0.35, 0.6);
  if (drill <= 0 || drill >= 1) {
    return;
  }
  for (let drop = 0; drop < 10; drop += 1) {
    const t = (drop + ((play.elapsed * 3) % 1)) / 10;
    const sx = x + heading * (3 + t * 14);
    const sy = y - 8 - Math.sin(t * Math.PI) * 7 + t * 6;
    surface.blend(sx, sy, water, 0.75 * (1 - t * 0.6));
  }
}

export const PEOPLE_WATER: Readonly<Record<string, HappeningArt>> = {
  swimmer: { behind: swimmer },
  'sailing-dinghy': { behind: sailingDinghy },
  regatta: { behind: regatta },
  paddleboard: { behind: paddleboard },
  'canoe-pond': { amid: canoe },
  'angler-shore': { amid: anglerShore },
  'toy-sailboat': { amid: toySailboat },
  'pedal-boat': { amid: pedalBoat },
  'night-fisher': { behind: nightFisher },
  'submarine-periscope': { behind: periscope },
  seaplane: { behind: seaplane },
  'container-ship': { behind: containerShip },
  'rescue-boat': { behind: rescueBoat },
};
