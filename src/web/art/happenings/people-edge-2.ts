import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, phase, pic, puff, shine, stampFaded, withRest } from './kit.ts';
import { along, gait, isResting, stroke, walker } from './people-walk.ts';

/**
Noch mehr Passanten am Zaun: Laternenanzünder, Nachtwächter, ein Paar,
Schäferin mit Schafen, Kinderwagen, Wanderin und Pilzsammler.
*/

const SKIN = '#e8b896';

const LAMPLIGHTER = walker(
  `
  .kkk.
  .kkk.
  kkkkk
  .hss.
  .ccc.
  .cccs
  .ccc.
  .ppp.
  `,
  { k: '#24242a', h: '#5a4030', s: SKIN, c: '#3a5244', p: '#2e2e34' },
);

const WATCHMAN = walker(
  `
  .kkk.
  kkkkk
  .hss.
  .ccc.
  ccccs
  ccccc
  .ccc.
  `,
  { k: '#2a2420', h: '#8a8478', s: SKIN, c: '#4a3a5a', p: '#2a2a30' },
);

const LANTERN = pic(
  `
  .k.
  kyk
  kyk
  kkk
  `,
  { k: '#3a3228', y: '#ffe090' },
);

const FLAME = rgb('#ffb040');
const FLAME_TIP = rgb('#fff0b0');
const FLAME_GLOW = rgb('#ffcf78');

const HUSBAND = walker(
  `
  .hhh.
  .hss.
  ..s..
  .bbb.
  sbbb.
  .bbb.
  .ppp.
  `,
  { h: '#3a2a20', s: SKIN, b: '#4a6a9a', p: '#3a3a44' },
);

const WIFE = walker(
  `
  .hhh.
  hhss.
  h.s..
  .ddd.
  .ddds
  .dddd
  ddddd
  `,
  { h: '#a0502a', s: SKIN, d: '#e0b040', p: SKIN, k: '#7a3a2a' },
);

const SHEPHERD = walker(
  `
  .ggg.
  ghss.
  ..s..
  .rrr.
  .rrrs
  .rrr.
  .rrr.
  `,
  { g: '#c0b090', h: '#6a4428', s: SKIN, r: '#8a5a3a', p: '#4a4038' },
);

const SHEEP_COLORS = { w: '#f0ece2', k: '#2e2a28' };

const SHEEP: readonly Sprite[] = [
  pic(
    `
    .www..
    wwwwkk
    wwwwk.
    .k.k..
    `,
    SHEEP_COLORS,
  ),
  pic(
    `
    .www..
    wwwwkk
    wwwwk.
    k...k.
    `,
    SHEEP_COLORS,
  ),
  pic(
    `
    .www..
    wwwww.
    wwwwkk
    .k.kk.
    `,
    SHEEP_COLORS,
  ),
];

const PARENT = walker(
  `
  .hhh.
  .hss.
  ..s..
  .ooo.
  .ooss
  .ooo.
  .ppp.
  `,
  { h: '#2a2024', s: SKIN, o: '#c87a5a', p: '#3a4a5a' },
);

const PRAM = pic(
  `
  h.nnn....
  .hnnnn...
  ..nnnbbbb
  ..bbbbbbb
  ...bbbbb.
  ..kk..kk.
  .k..kk..k
  ..kk..kk.
  `,
  { h: '#4a4a50', n: '#2e3e6a', b: '#4a5a8a', k: '#2a2a30' },
);

const HIKER = walker(
  `
  .yy.....
  bbb.ggg.
  bbbggggg
  bbb.hss.
  bbbtttt.
  bbbtttts
  bbb.ttt.
  ....ppp.
  `,
  { y: '#d8b040', b: '#3a6a5a', g: '#a07a4a', h: '#7a4a2a', s: SKIN, t: '#c05a3a', p: '#5a5040' },
  3,
);

const PICKER_COLORS = {
  n: '#6a5a40',
  s: SKIN,
  j: '#7a5a3a',
  p: '#3a4a3a',
  w: '#b08a50',
  r: '#c84a3a',
};

const PICKER = walker(
  `
  .nnn...
  .nnnn..
  .nss...
  .jjj...
  .jjjs..
  .jjjwww
  .ppp.w.
  `,
  PICKER_COLORS,
);

const PICKER_BENT = pic(
  `
  ...nnn
  ..nnnss
  .jjjj..
  jjjjs..
  wjjj.s.
  wwppp..
  ..p.p..
  ..p.p..
  ..k.k..
  `,
  { ...PICKER_COLORS, k: '#2a2420' },
);

const MUSHROOM = pic(
  `
  rwr
  .w.
  `,
  { r: '#c84a3a', w: '#f4ecdc' },
);

function lamplighter(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = along(frame, play.progress, 55);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const step = beat(play, 2, 2);
  stampFaded(frame, LAMPLIGHTER[step], x, y, alpha, facing);
  const hand = { x: x + facing * 2, y: y - 7 };
  const tip = { x: hand.x + facing * (7 + (step === 0 ? 0 : 1)), y: hand.y - 17 };
  stroke(frame, hand, tip, ink(frame, '#6a5a44'), alpha);
  const flicker = 0.75 + 0.25 * Math.sin(play.elapsed * 9);
  puff(surface, tip.x, tip.y - 1, 3, FLAME_GLOW, 0.25 * flicker * alpha);
  surface.blend(tip.x, tip.y - 1, FLAME, alpha);
  shine(surface, tip.x, tip.y - 2, FLAME_TIP, flicker * alpha);
}

function nightWatchman(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const isListening = isResting(play.progress, 0.45, 0.6);
  const t = withRest(play.progress, 0.45, 0.6);
  const { x, y } = along(frame, t, 50);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  stroke(
    frame,
    { x: x - facing * 3, y },
    { x: x - facing * 3, y: y - 14 },
    ink(frame, '#5a4a38'),
    alpha,
  );
  stampFaded(frame, WATCHMAN[gait(frame, !isListening, 1.6)], x, y, alpha, facing);
  const swing = isListening ? 0 : Math.round(Math.sin(play.elapsed * 3.2));
  const lanternX = x + facing * 4 + swing;
  const flicker = 0.8 + 0.2 * Math.sin(play.elapsed * 7);
  puff(surface, lanternX, y - 3, 7, FLAME_GLOW, 0.22 * flicker * alpha);
  puff(surface, x + facing * 2, y + 1, 8, FLAME_GLOW, 0.1 * alpha);
  stampFaded(frame, LANTERN, lanternX, y - 1, alpha, facing);
  surface.blend(lanternX, y - 3, FLAME, alpha);
  shine(surface, lanternX, y - 4, FLAME_TIP, flicker * alpha);
}

function coupleStroll(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = along(frame, play.progress, 45);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const step = beat(play, 1.8, 2);
  const wifeX = x + facing * 6;
  stampFaded(frame, HUSBAND[step], x, y, alpha, facing);
  stampFaded(frame, WIFE[1 - step], wifeX, y, alpha, facing);
  const hand = ink(frame, SKIN);
  surface.blend(x + facing * 3, y - 5, hand, alpha);
  surface.blend(x + facing * 4, y - 5, hand, alpha);
}

function shepherdSheep(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = along(frame, play.progress, 80);
  const alpha = fade(play.progress, 0.08);
  const facing = play.direction;
  const random = dice(play, 3);
  for (let sheep = 0; sheep < 4; sheep += 1) {
    const ahead = 9 + sheep * 8 + Math.round(random() * 3);
    const isGrazing = Math.sin(play.elapsed * 0.7 + sheep * 2.1) > 0.6;
    const sprite = isGrazing ? SHEEP[2] : SHEEP[beat(play, 4, 2) ^ (sheep % 2)];
    const depth = sheep % 2 === 0 ? 0 : 2;
    stampFaded(frame, sprite, x + facing * ahead, y - depth, alpha, facing);
  }
  stampFaded(frame, SHEPHERD[beat(play, 2, 2)], x, y, alpha, facing);
  const crook = ink(frame, '#7a5a38');
  const staffX = x + facing * 4;
  stroke(frame, { x: staffX, y }, { x: staffX, y: y - 13 }, crook, alpha);
  surface.blend(staffX + facing, y - 14, crook, alpha);
  surface.blend(staffX + facing * 2, y - 13, crook, alpha);
}

function stroller(frame: HappeningFrame): void {
  const { play } = frame;
  const { x, y } = along(frame, play.progress, 50);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const rock = beat(play, 1.5, 2);
  stampFaded(frame, PRAM, x + facing * 8, y - rock, alpha, facing);
  stampFaded(frame, PARENT[beat(play, 2, 2)], x, y, alpha, facing);
}

function hiker(frame: HappeningFrame): void {
  const { play } = frame;
  const isPausing = isResting(play.progress, 0.48, 0.58);
  const t = withRest(play.progress, 0.48, 0.58);
  const { x, y } = along(frame, t, 65);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const step = gait(frame, !isPausing, 2.2);
  stampFaded(frame, HIKER[step], x, y, alpha, facing);
  const tip = { x: x + facing * (step === 0 ? 6 : 5), y };
  stroke(frame, { x: x + facing * 4, y: y - 7 }, tip, ink(frame, '#8a6a44'), alpha);
}

function mushroomPicker(frame: HappeningFrame): void {
  const { play } = frame;
  const stops = [
    [0.25, 0.4],
    [0.6, 0.75],
  ] as const;
  const stop = stops.find(([rest, resume]) => isResting(play.progress, rest, resume));
  const first = withRest(play.progress, 0.25, 0.4);
  const t = play.progress < 0.4 ? first * 0.85 : withRest(play.progress, 0.6, 0.75);
  const { x, y } = along(frame, Math.min(1, t), 60);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  for (const [rest] of stops) {
    const picked = phase(play.progress, rest + 0.08, rest + 0.1);
    const spot = along(frame, rest === 0.25 ? 0.25 * 0.85 : withRest(rest, 0.6, 0.75), 60);
    if (picked < 1) {
      stampFaded(frame, MUSHROOM, spot.x + facing * 5, spot.y, alpha * (1 - picked), facing);
    }
  }
  const sprite = stop === undefined ? PICKER[gait(frame, true, 2)] : PICKER_BENT;
  stampFaded(frame, sprite, x, y, alpha, facing);
}

export const PEOPLE_EDGE_LATE: Readonly<Record<string, HappeningArt>> = {
  lamplighter: { amid: lamplighter },
  'night-watchman': { amid: nightWatchman },
  'couple-stroll': { amid: coupleStroll },
  'shepherd-sheep': { amid: shepherdSheep },
  stroller: { amid: stroller },
  hiker: { amid: hiker },
  'mushroom-picker': { amid: mushroomPicker },
};
