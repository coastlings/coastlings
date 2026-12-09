import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import {
  beat,
  dice,
  fade,
  flapBird,
  ink,
  lerp,
  phase,
  pic,
  puff,
  stampFaded,
  withRest,
} from './kit.ts';

/**
Besucher auf dem Dach: Marder, Spatzen, Dohle, Möwe und ein Schornsteinfeger.
Der First liegt gut elf Pixel unter der Schornsteinkrone und reicht nach links;
die Krone selbst sitzt zwei Pixel links vom Fixpunkt.
*/

const RIDGE_DROP = 11;
const CHIMNEY_SHIFT = -2;

const MARTEN_COLORS = { m: '#7a5a44', t: '#4a362a', w: '#ecdcb4', n: '#2a1e18' };

const MARTEN: readonly Sprite[] = [
  pic(
    `
    ..........m.m.
    .....mmmmmmmmm
    ttttmmmmmmmwwn
    .ttmm.....mm..
    mm..........mm
    `,
    MARTEN_COLORS,
  ),
  pic(
    `
    ..........m.m.
    .....mmmmmmmmm
    tttmmmmmmmmwwn
    .tt.mm...mm...
    ...m.m..m.m...
    `,
    MARTEN_COLORS,
  ),
  pic(
    `
    ..........m.m.
    ..........mmmn
    .....mmmmmmww.
    ttttmmmmmmmm..
    .tt.mm...mm...
    ...m.m...m.m..
    `,
    MARTEN_COLORS,
  ),
];

const SPARROW_COLORS = {
  c: '#8a4a2a',
  w: '#e4d8bc',
  k: '#2a2420',
  n: '#c8a050',
  b: '#9a7a58',
  g: '#c0b8a8',
  o: '#c8887a',
};

const SPARROW: readonly Sprite[] = [
  pic(
    `
    ...cc..
    ..ccwk.
    .bbcwkn
    bbbbbg.
    .bbgg..
    ..o.o..
    `,
    SPARROW_COLORS,
  ),
  pic(
    `
    .......
    ...cc..
    ..ccwkn
    .bbcwk.
    bbbbbg.
    ..o.o..
    `,
    SPARROW_COLORS,
  ),
  pic(
    `
    bb...bb
    .bbcbb.
    ..cwkn.
    ..bbbg.
    ...gg..
    ...o.o.
    `,
    SPARROW_COLORS,
  ),
];

const JACKDAW_COLORS = { k: '#26262e', g: '#8a8e9c', w: '#dce4f4', n: '#3a3a40', o: '#4a4a50' };

const JACKDAW: readonly Sprite[] = [
  pic(
    `
    ...kk..
    ..kgkw.
    ..kkkkn
    .kkkkk.
    kkkkkk.
    kkkkk..
    kk.k...
    ...o.o.
    `,
    JACKDAW_COLORS,
  ),
  pic(
    `
    .......
    .......
    ...kk..
    ..kgkw.
    .kkkkkn
    kkkkkk.
    kkkk...
    ...o.o.
    `,
    JACKDAW_COLORS,
  ),
];

const GULL_COLORS = {
  w: '#f4f4f0',
  g: '#a8b4c4',
  k: '#22222a',
  y: '#e8b830',
  r: '#d84a30',
  o: '#d8885a',
};

const GULL: readonly Sprite[] = [
  pic(
    `
    ....ww...
    ...wwkyy.
    ...wwwwr.
    .ggwwwww.
    gggwwwww.
    kggwwww..
    kk.www...
    ...o.o...
    `,
    GULL_COLORS,
  ),
  pic(
    `
    ....ww.yy
    ...wwkyy.
    ...wwww.y
    .ggwwwww.
    gggwwwww.
    kggwwww..
    kk.www...
    ...o.o...
    `,
    GULL_COLORS,
  ),
];

const GULL_FLYING: readonly Sprite[] = [
  pic(
    `
    k...........k
    gg.........gg
    .ggg.....ggg.
    ..gggwwwggg..
    ....wwwwwkyy.
    .....wwwww...
    ......ww.....
    `,
    GULL_COLORS,
  ),
  pic(
    `
    ....wwwwwkyy.
    ...wwwwwwww..
    ..ggwwwwwgg..
    .ggg.....ggg.
    gg.........gg
    k...........k
    .............
    `,
    GULL_COLORS,
  ),
];

const SWEEP_COLORS = {
  k: '#26262c',
  s: '#e0b898',
  f: '#4a4448',
  y: '#d8b040',
  p: '#8a6a44',
  q: '#2a2a30',
};

const SWEEP_SHOWN = 9;

const SWEEP: readonly Sprite[] = [
  pic(
    `
    qqq..kkk..
    qqq..kkk.s
    .p..kkkkks
    .p...sss.k
    .p...sks.k
    .p..kkkkkk
    .p..kkykk.
    .p..kkykk.
    .p..kkkkk.
    .p...k.k..
    .p...k.k..
    .p...k.k..
    .p..kk.kk.
    `,
    SWEEP_COLORS,
  ),
  pic(
    `
    qqq..kkk..
    qqq..kkk..
    .p..kkkkk.
    .p...sss.s
    .p...sks.k
    .p..kkkkkk
    .p..kkykk.
    .p..kkykk.
    .p..kkkkk.
    .p...k.k..
    .p...k.k..
    .p...k.k..
    .p..kk.kk.
    `,
    SWEEP_COLORS,
  ),
];

function ridge(frame: HappeningFrame): number {
  return frame.play.at.y + RIDGE_DROP;
}

function rim(frame: HappeningFrame): number {
  return frame.play.at.x + CHIMNEY_SHIFT;
}

function martenRun(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const near = rim(frame) - 7;
  const far = near - 40;
  const t = withRest(play.progress, 0.45, 0.58);
  const x = lerp(play.direction === 1 ? far : near, play.direction === 1 ? near : far, t);
  const isSniffing = play.progress >= 0.45 && play.progress < 0.58;
  const sprite = MARTEN[isSniffing ? 2 : beat(play, 8, 2)];
  const alpha = fade(play.progress, 0.1);
  const y = ridge(frame);
  stampFaded(frame, sprite, x, y, alpha, play.direction);
  const head = x + play.direction * 5;
  surface.glow(head, y - (isSniffing ? 5 : 4), rgb('#f4e890'), 0.55 * alpha);
}

function squabblers(frame: HappeningFrame): readonly (readonly [number, 1 | -1])[] {
  const base = rim(frame) - 28;
  return [
    [base, 1],
    [base + 8, -1],
    [base - 13, 1],
  ];
}

function featherBurst(frame: HappeningFrame, cycle: number): void {
  const { play, surface } = frame;
  const y = ridge(frame);
  const random = dice(play);
  const middle = squabblers(frame)[0]?.[0] ?? 0;
  const seeds = Array.from({ length: 5 }, () => random());
  for (const [feather, seed] of seeds.entries()) {
    const age = (cycle - 0.1 - feather * 0.12) / 1.1;
    if (age < 0 || age > 1) {
      continue;
    }
    const color = ink(frame, feather % 2 === 0 ? '#9a7a58' : '#e4d8bc');
    surface.blend(
      middle + 4 + (seed - 0.5) * 12 * age,
      y - 8 + age * 9 - Math.sin(age * 3) * 3,
      color,
      0.9 * (1 - age),
    );
  }
}

function sparrowSquabble(frame: HappeningFrame): void {
  const { play } = frame;
  const y = ridge(frame);
  const alpha = fade(play.progress, 0.08);
  const cycle = play.elapsed % 3.4;
  const leaving = phase(play.progress, 0.82, 1);
  for (const [index, [home, facing]] of squabblers(frame).entries()) {
    const isFighter = cycle < 1.2 && index < 2;
    const jump = isFighter ? Math.abs(Math.sin(play.elapsed * 9 + index)) * 6 : 0;
    const hop =
      index === 2 && beat(play, 1.4, 3) === 0 ? Math.abs(Math.sin(play.elapsed * 7)) * 2 : 0;
    const x = home + leaving * (index - 1) * 22 + (isFighter ? facing * jump * 0.4 : 0);
    const pose = jump > 2.5 || leaving > 0 ? 2 : beat(play, 4 + index, 2);
    stampFaded(frame, SPARROW[pose], x, y - jump - hop - leaving * 30, alpha, facing);
  }
  if (leaving === 0) {
    featherBurst(frame, cycle);
  }
}

function crowFlap(frame: HappeningFrame, x: number, y: number, rate: number): void {
  const { play, surface } = frame;
  const color = ink(frame, '#26262e');
  flapBird(surface, x, y, 4, beat(play, rate, 2) === 0, color);
  surface.rect(x - 1, y + 1, 3, 2, color);
}

function soot(frame: HappeningFrame, x: number, y: number): void {
  const { play, surface } = frame;
  const rise = phase(play.progress, 0.62, 0.9);
  if (rise <= 0) {
    return;
  }
  for (let cloud = 0; cloud < 3; cloud += 1) {
    const age = (rise * 1.6 - cloud * 0.25) / 0.9;
    if (age < 0 || age > 1) {
      continue;
    }
    const spot = { x: x + 1 + cloud - age * 2, y: y - 2 - age * 16 };
    puff(surface, spot.x, spot.y, 1.6 + age * 3, ink(frame, '#3c3c42'), 0.7 * (1 - age));
  }
}

function jackdawChimney(frame: HappeningFrame): void {
  const { play } = frame;
  const x = rim(frame);
  const y = play.at.y + 1;
  const arrival = phase(play.progress, 0, 0.14);
  const leaving = phase(play.progress, 0.86, 1);
  if (arrival < 1 || leaving > 0) {
    const flight = arrival < 1 ? 1 - arrival : leaving;
    crowFlap(frame, x + (arrival < 1 ? 1 : -1) * flight * 34, y - 6 - flight * 26, 10);
    return;
  }
  const startled = phase(play.progress, 0.64, 0.74);
  if (startled > 0 && startled < 1) {
    crowFlap(frame, x, y - 5 - Math.sin(startled * Math.PI) * 6, 12);
  } else {
    const isPeering = play.progress > 0.42 && play.progress < 0.64;
    const facing = Math.sin(play.elapsed * 0.7) > 0.2 ? -1 : 1;
    stampFaded(frame, JACKDAW[isPeering ? 1 : 0], x, y, 1, facing);
  }
  soot(frame, x, y);
}

function gullCall(frame: HappeningFrame, x: number, y: number): void {
  const { play, surface } = frame;
  const note = rgb('#f4f8ff');
  for (let wave = 0; wave < 2; wave += 1) {
    for (let step = -1; step <= 1; step += 1) {
      const spot = { x: x + play.direction * (6 + wave * 3), y: y - 8 + step * 2 - wave };
      surface.blend(spot.x, spot.y - Math.abs(step) * 0.5, note, 0.6 - wave * 0.2);
    }
  }
}

function gullRoof(frame: HappeningFrame): void {
  const { play } = frame;
  const landX = rim(frame);
  const y = play.at.y + 1;
  const arrival = phase(play.progress, 0, 0.24);
  const leaving = phase(play.progress, 0.76, 1);
  const facing = play.direction;
  if (arrival < 1 || leaving > 0) {
    const flight = arrival < 1 ? 1 - arrival : leaving;
    const side = arrival < 1 ? -facing : facing;
    const isFlaring = arrival < 1 && arrival > 0.8;
    const wings = GULL_FLYING[beat(play, isFlaring ? 14 : 7, 2)];
    const x = landX + side * flight * flight * 80;
    stampFaded(frame, wings, x, y - flight * 34 - 2, fade(play.progress, 0.06), facing);
    return;
  }
  const isCalling = play.elapsed % 4 < 0.9 && beat(play, 6, 2) === 0;
  stampFaded(frame, GULL[isCalling ? 1 : 0], landX, y, 1, facing);
  if (isCalling) {
    gullCall(frame, landX, y);
  }
}

function risen(sprite: Sprite | undefined, rows: number): Sprite | undefined {
  if (sprite === undefined || rows <= 0) {
    return undefined;
  }
  const height = Math.min(rows, sprite.height);
  return { ...sprite, height, pixels: sprite.pixels.slice(0, height * sprite.width * 4) };
}

function chimneySweep(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = rim(frame) - 1;
  const rise = Math.min(phase(play.progress, 0.04, 0.2), 1 - phase(play.progress, 0.86, 1));
  const isWaving = play.progress > 0.2 && play.progress < 0.86;
  const sprite = SWEEP[isWaving ? beat(play, 2.5, 2) : 1];
  stampFaded(frame, risen(sprite, Math.round(rise * SWEEP_SHOWN)), x, play.at.y + 1, 1);
  for (let cloud = 0; cloud < 3; cloud += 1) {
    const age = (play.elapsed * 0.3 - cloud * 0.33) % 1;
    const alpha = 0.5 * (1 - age) * fade(play.progress, 0.08);
    puff(
      surface,
      x + 1 + age * 3,
      play.at.y - 4 - age * 14,
      1.5 + age * 2.5,
      ink(frame, '#4a4a50'),
      alpha,
    );
  }
}

export const ROOFTOPS: Readonly<Record<string, HappeningArt>> = {
  'marten-roof': { amid: martenRun },
  'sparrow-squabble': { amid: sparrowSquabble },
  'jackdaw-chimney': { amid: jackdawChimney },
  'gull-roof': { amid: gullRoof },
  'chimney-sweep': { amid: chimneySweep },
};
