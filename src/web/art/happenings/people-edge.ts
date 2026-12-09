import type { Sprite } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, fade, flapBird, ink, phase, pic, shine, stampFaded, withRest } from './kit.ts';
import { PEOPLE_EDGE_LATE } from './people-edge-2.ts';
import { along, gait, isResting, stroke, walker } from './people-walk.ts';

/**
Menschen, die am Rand der Wiese vorbeikommen: Postbotin, Jogger, Hundehalter,
alter Herr, Kind mit Drachen, Eiswagen, Vogelkundlerin und Malerin. Sie sind
klein wie ferne Passanten und gehen vorüber, statt auf der Wiese zu bleiben.
*/

const SKIN = '#e8b896';

const BIKE_COLORS = {
  c: '#2e4a8a',
  s: SKIN,
  h: '#6a3a22',
  y: '#e8b830',
  b: '#7a4a2a',
  p: '#2e3a5a',
  f: '#c23a30',
  w: '#2a2a2e',
  g: '#9aa0a6',
  k: '#2a2420',
};

const BIKE: readonly Sprite[] = [
  pic(
    `
    ....cc.......
    ...ccss......
    ...hss.......
    ...yyy.......
    ..byyyss.....
    ..bbyy..ss...
    ...yyp...g...
    ...ffppf.f...
    .ww..fpfww...
    w..w..kw..w..
    w..w.f.w..w..
    .ww......ww..
    `,
    BIKE_COLORS,
  ),
  pic(
    `
    ....cc.......
    ...ccss......
    ...hss.......
    ...yyy.......
    ..byyyss.....
    ..bbyy..ss...
    ...yypp..g...
    ...ff.pf.f...
    .ww..f.pww...
    w..w..fkk.w..
    w..w...w..w..
    .ww......ww..
    `,
    BIKE_COLORS,
  ),
];

const JOGGER = walker(
  `
  .hhh.
  .www.
  .hss.
  .ttt.
  ttttt
  .ttts
  .qqq.
  `,
  { h: '#3a2a20', w: '#f2f2ee', s: SKIN, t: '#d0443a', q: '#2a3450', p: SKIN, k: '#f0f0ea' },
);

const DOG_WALKER = walker(
  `
  .bbb.
  .hss.
  ..s..
  .ggg.
  .gggs
  .ggg.
  .ppp.
  `,
  { b: '#b0402e', h: '#5a3a28', s: SKIN, g: '#4a6a4a', p: '#3a3a44' },
);

const DOG_COLORS = { d: '#a8784a', k: '#2a2018', r: '#c03030' };

const DOG: readonly Sprite[] = [
  pic(
    `
    .....dk
    d...rdd
    .ddddd.
    .d..d..
    `,
    DOG_COLORS,
  ),
  pic(
    `
    .....dk
    d...rdd
    .ddddd.
    d..d...
    `,
    DOG_COLORS,
  ),
  pic(
    `
    .......
    d......
    .dddrd.
    .d..ddk
    `,
    DOG_COLORS,
  ),
];

const GRANDPA = walker(
  `
  .nnn.
  .nnnn
  .gss.
  .bbb.
  .bbbs
  .bbb.
  .bbb.
  .ppp.
  `,
  { n: '#5a4a3a', g: '#c8c8c4', s: SKIN, b: '#8a7458', p: '#4a4038' },
);

const KID = walker(
  `
  .hhh.s
  .hss.s
  .ttts.
  .ttt..
  .rrr..
  `,
  { h: '#e0c060', s: SKIN, t: '#f0d040', r: '#d04848', p: SKIN, k: '#3a5aa0' },
);

const KITE = pic(
  `
  ..r..
  .rry.
  rryyy
  .byy.
  ..b..
  `,
  { r: '#d8403a', y: '#f0c838', b: '#3a6ad0' },
);

const VENDOR = walker(
  `
  .www.
  .hss.
  ..s..
  .www.
  .wwss
  .www.
  .ppp.
  `,
  { w: '#f4f2ea', h: '#4a3020', s: SKIN, p: '#4a5a7a' },
);

const CART = pic(
  `
  ...wpwpwp...
  ..pwpwpwpwp.
  .pwpwpwpwpwp
  ......l.....
  ......l.....
  .wwwwwwwwww.
  .mmmmmmmmmm.
  .mppmmmmppm.
  .mmmmmmmmmm.
  ..kk....kk..
  .k..k..k..k.
  ..kk....kk..
  `,
  { w: '#f8f4f0', p: '#e8889a', l: '#8a8a90', m: '#a8dcc8', k: '#3a3a40' },
);

const WATCHER_COLORS = {
  g: '#5a7a3a',
  h: '#6a4a30',
  s: SKIN,
  o: '#b0a070',
  b: '#2a2a2e',
  p: '#6a5a40',
};

const WATCHER = walker(
  `
  .ggg.
  ggggg
  .hss.
  .ooo.
  .ooos
  .ooo.
  .ppp.
  `,
  WATCHER_COLORS,
);

const WATCHER_LOOKING = walker(
  `
  .ggg.
  ggggg
  .hsbb
  .oos.
  .ooo.
  .ooo.
  .ppp.
  `,
  WATCHER_COLORS,
)[2];

const PAINTER = walker(
  `
  .rrr.
  rrrr.
  .hss.
  .lll.
  .llls
  .lll.
  .ppp.
  `,
  { r: '#a8303a', h: '#2a2024', s: SKIN, l: '#6a8ac0', p: '#3a3a48' },
);

const CANVAS = pic(
  `
  www
  wbw
  wyw
  www
  `,
  { w: '#f4eee0', b: '#3a7ac0', y: '#e0a030' },
);

function postmanBike(frame: HappeningFrame): void {
  const { play } = frame;
  const { x, y } = along(frame, play.progress, 110);
  const pedal = beat(play, 3, 2);
  stampFaded(frame, BIKE[pedal], x, y, fade(play.progress, 0.1), play.direction);
}

function jogger(frame: HappeningFrame): void {
  const { play } = frame;
  const { x, y } = along(frame, play.progress, 100);
  const step = beat(play, 5, 2);
  const bob = step === 0 ? 1 : 0;
  stampFaded(frame, JOGGER[step], x, y - bob, fade(play.progress, 0.1), play.direction);
}

function dogWalker(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const isSniffing = isResting(play.progress, 0.4, 0.6);
  const t = withRest(play.progress, 0.4, 0.6);
  const { x, y } = along(frame, t, 70);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const dogX = x + facing * 11;
  const dogFrame = isSniffing ? 2 : beat(play, 5, 2);
  const wag = isSniffing && beat(play, 4, 2) === 0 ? 1 : 0;
  stampFaded(frame, DOG[dogFrame], dogX, y, alpha, facing);
  stampFaded(frame, DOG_WALKER[gait(frame, !isSniffing, 2)], x, y, alpha, facing);
  if (wag > 0) {
    surface.blend(dogX - facing * 4, y - 3, ink(frame, '#a8784a'), alpha);
  }
  const collar = { x: dogX + facing * (isSniffing ? 1 : 0), y: y - (isSniffing ? 2 : 3) };
  stroke(frame, { x: x + facing * 3, y: y - 6 }, collar, ink(frame, '#3a2a22'), alpha, 1.5);
}

function grandpaCane(frame: HappeningFrame): void {
  const { play } = frame;
  const isPausing = isResting(play.progress, 0.45, 0.6);
  const t = withRest(play.progress, 0.45, 0.6);
  const { x, y } = along(frame, t, 40);
  const alpha = fade(play.progress, 0.1);
  const step = gait(frame, !isPausing, 1.5);
  stampFaded(frame, GRANDPA[step], x, y, alpha, play.direction);
  const hand = { x: x + play.direction * 2, y: y - 6 };
  const tip = { x: x + play.direction * (step === 0 ? 4 : 3), y };
  stroke(frame, hand, tip, ink(frame, '#3a2a1e'), alpha);
}

function kidKite(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = along(frame, play.progress, 90);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const step = beat(play, 6, 2);
  stampFaded(frame, KID[step], x, y - (step === 0 ? 1 : 0), alpha, facing);
  const kiteX = x - facing * 14 + Math.sin(play.elapsed * 1.3) * 3;
  const kiteY = y - 34 + Math.sin(play.elapsed * 0.9) * 2;
  const string = ink(frame, '#f4f0e8');
  stroke(
    frame,
    { x: x + facing * 3, y: y - 9 },
    { x: kiteX, y: kiteY - 2 },
    string,
    0.4 * alpha,
    2,
  );
  stampFaded(frame, KITE, kiteX, kiteY, alpha, facing);
  const bows = [ink(frame, '#d8403a'), ink(frame, '#f0c838'), ink(frame, '#3a6ad0')];
  for (let bow = 1; bow <= 5; bow += 1) {
    const flutter = Math.sin(play.elapsed * 4 - bow * 0.8) * bow * 0.4;
    const color = bows[bow % bows.length] ?? string;
    surface.blend(kiteX + flutter - facing * bow * 0.6, kiteY + bow * 1.5, color, alpha);
  }
}

function iceCreamCart(frame: HappeningFrame): void {
  const { play } = frame;
  const isStopped = isResting(play.progress, 0.4, 0.58);
  const t = withRest(play.progress, 0.4, 0.58);
  const { x, y } = along(frame, t, 50);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const rock = !isStopped && beat(play, 2, 2) === 0 ? 1 : 0;
  stampFaded(frame, CART, x + facing * 9, y - rock, alpha, facing);
  stampFaded(frame, VENDOR[gait(frame, !isStopped, 2)], x, y, alpha, facing);
  const ring = phase(play.progress, 0.42, 0.5);
  if (ring > 0 && ring < 1 && beat(play, 6, 2) === 0) {
    shine(frame.surface, x + facing * 3, y - 14, ink(frame, '#fff4c0'), 0.7 * alpha);
  }
}

function birdwatcher(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const isLooking = isResting(play.progress, 0.3, 0.7);
  const t = withRest(play.progress, 0.3, 0.7);
  const { x, y } = along(frame, t, 50);
  const alpha = fade(play.progress, 0.1);
  const sprite = isLooking ? WATCHER_LOOKING : WATCHER[gait(frame, true, 2)];
  stampFaded(frame, sprite, x, y, alpha, play.direction);
  const flight = phase(play.progress, 0.35, 0.68);
  if (flight <= 0 || flight >= 1) {
    return;
  }
  const birdX = x + play.direction * (40 - flight * 60);
  const birdY = y - 34 - Math.sin(flight * Math.PI) * 6;
  flapBird(surface, birdX, birdY, 2, beat(play, 5, 2) === 0, ink(frame, '#3a3a40'));
}

function painterEasel(frame: HappeningFrame): void {
  const { play } = frame;
  const { x, y } = along(frame, play.progress, 60);
  const alpha = fade(play.progress, 0.1);
  const facing = play.direction;
  const step = beat(play, 2, 2);
  const wood = ink(frame, '#a07448');
  const top = { x: x - facing * 2, y: y - 14 + step };
  const back = { x: x - facing * 8, y: y - 3 + step };
  stroke(frame, top, back, wood, alpha);
  stroke(frame, top, { x: back.x + facing * 2, y: back.y + 1 }, wood, alpha);
  stroke(
    frame,
    { x: x - facing * 5, y: y - 8 + step },
    { x: x - facing * 3, y: y - 7 + step },
    wood,
    alpha,
  );
  stampFaded(frame, PAINTER[step], x, y, alpha, facing);
  stampFaded(frame, CANVAS, x + facing * 4, y - 3, alpha, facing);
}

export const PEOPLE_EDGE: Readonly<Record<string, HappeningArt>> = {
  'postman-bike': { amid: postmanBike },
  jogger: { amid: jogger },
  'dog-walker': { amid: dogWalker },
  'grandpa-cane': { amid: grandpaCane },
  'kid-kite': { amid: kidKite },
  'ice-cream-cart': { amid: iceCreamCart },
  birdwatcher: { amid: birdwatcher },
  'painter-easel': { amid: painterEasel },
  ...PEOPLE_EDGE_LATE,
};
