import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { fade, ink, phase, pic, stampFaded, stride, withRest } from './kit.ts';

/**
Größere Tiere auf der Wiese: Hase, Katze, Fasan, Dachs, Eichhörnchen und ein Pony.
Sie bleiben auf den Wegen der Umherziehenden und laufen nie durchs Wasser.
*/

const RABBIT_COLORS = { b: '#8a6a4c', d: '#6a4e38', w: '#f2ece0', k: '#1e1a18', n: '#d89a90' };

const RABBIT: readonly Sprite[] = [
  pic(
    `
    ....dd.
    ....bb.
    ...bbbb
    ...bbkn
    .bbbbb.
    wbbbbb.
    .dbbdd.
    `,
    RABBIT_COLORS,
  ),
  pic(
    `
    .......
    ......d
    .....bb
    ..bbbbk
    wbbbbbbn
    bd...bd
    .......
    `,
    RABBIT_COLORS,
  ),
];

const CAT_COLORS = { g: '#8a8a90', d: '#5a5a62', y: '#c8d860', n: '#d89a90' };

const CAT: readonly Sprite[] = [
  pic(
    `
    g.......d.d
    g.......ggg
    .g......gyg
    ..gdgdgggn.
    ..ggggggg..
    ..g.d..g.d.
    `,
    CAT_COLORS,
  ),
  pic(
    `
    .g......d.d
    g.......ggg
    g.......gyg
    .ggdgdgggn.
    ..ggggggg..
    ...d.g..d.g
    `,
    CAT_COLORS,
  ),
  pic(
    `
    .......d.d.
    .......ggg.
    .......gyg.
    ..g...gggn.
    .g...gggg..
    .ggggggdg..
    `,
    CAT_COLORS,
  ),
];

const PHEASANT_COLORS = {
  c: '#b86a34',
  d: '#8a4a26',
  g: '#2f5a48',
  r: '#c8402e',
  y: '#e0c080',
  w: '#f2ece0',
  l: '#6a5a44',
  t: '#a8743a',
};

const PHEASANT: readonly Sprite[] = [
  pic(
    `
    .........gr.
    .........ggy
    ........ww..
    t.....cccc..
    .tt.cccdcc..
    ...ttcccc...
    ......l.l...
    `,
    PHEASANT_COLORS,
  ),
  pic(
    `
    ............
    ........gr..
    ........ggy.
    t......ww...
    .tt.cccccc..
    ...ttcccdc..
    .....l...l..
    `,
    PHEASANT_COLORS,
  ),
];

const BADGER_COLORS = { g: '#8a8a88', d: '#4a4a4a', w: '#f0eee8', k: '#1a1a1a' };

const BADGER: readonly Sprite[] = [
  pic(
    `
    .dgggggg...
    ggggggggwkw
    gggggggwkwk
    .d..d.d..d.
    `,
    BADGER_COLORS,
  ),
  pic(
    `
    .dgggggg...
    gggggggg...
    ggggggggwkw
    ..d.d..dwkk
    `,
    BADGER_COLORS,
  ),
];

const SQUIRREL_COLORS = { r: '#b8582e', l: '#e0a070', k: '#1e1a18', n: '#7a4a2a' };

const SQUIRREL: readonly Sprite[] = [
  pic(
    `
    .rr...r.
    r..r.rr.
    r..rrrk.
    .r.rrrrn
    ..rrll..
    ...r.r..
    `,
    SQUIRREL_COLORS,
  ),
  pic(
    `
    rr....r.
    r.r..rr.
    .r.rrrk.
    ..rrrrrn
    ..rrll..
    ..r...r.
    `,
    SQUIRREL_COLORS,
  ),
];

const PONY_COLORS = { b: '#8a5a3a', m: '#3a2a20', w: '#f2ece0', k: '#2a2220', h: '#a87a54' };

const PONY: readonly Sprite[] = [
  pic(
    `
    ...........m...
    ..........mbbw.
    .........mbbbbk
    mm......mbb....
    m.bbbbbbbbh....
    .bbbbbbbbbb....
    ..bhbbbbbh.....
    ..b.b....b.b...
    ..b.b....b.b...
    ..k.k....k.k...
    `,
    PONY_COLORS,
  ),
  pic(
    `
    ...........m...
    ..........mbbw.
    .........mbbbbk
    m.......mbb....
    m.bbbbbbbbh....
    .bbbbbbbbbb....
    ..bhbbbbbh.....
    .b...b..b...b..
    .b...b..b...b..
    .k...k..k...k..
    `,
    PONY_COLORS,
  ),
  pic(
    `
    ...............
    ...............
    ...............
    mm.............
    m.bbbbbbbbm....
    .bbbbbbbbbbm...
    ..bhbbbbbhbbb..
    ..b.b....b.bbw.
    ..b.b....b..bk.
    ..k.k....k.....
    `,
    PONY_COLORS,
  ),
];

function rabbitHop(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.42, 0.62);
  const { x, y } = stride(frame, t, 1);
  const isResting = play.progress >= 0.42 && play.progress < 0.62;
  const hop = isResting ? 0 : Math.abs(Math.sin(play.elapsed * Math.PI * 1.6));
  const sprite = RABBIT[isResting || hop < 0.3 ? 0 : 1];
  stampFaded(frame, sprite, x, y - Math.round(hop * 3), fade(play.progress, 0.06), play.direction);
}

function catStroll(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.45, 0.62);
  const { x, y, step } = stride(frame, t, 3);
  const isSitting = play.progress >= 0.45 && play.progress < 0.62;
  const sprite = CAT[isSitting ? 2 : step];
  stampFaded(frame, sprite, x, y, fade(play.progress, 0.06), play.direction);
  if (frame.theme.lamps >= 1) {
    frame.surface.glow(x + play.direction * 3, y - 3, rgb('#e8ff80'), 0.5);
  }
}

function pheasant(frame: HappeningFrame): void {
  const { play } = frame;
  const { x, y, step } = stride(frame, play.progress, 2);
  stampFaded(frame, PHEASANT[step], x, y, fade(play.progress, 0.06), play.direction);
}

function badger(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.3, 0.45);
  const { x, y } = stride(frame, t, 3);
  const isSniffing =
    Math.floor(play.elapsed * 1.5) % 3 === 0 || (play.progress >= 0.3 && play.progress < 0.45);
  stampFaded(frame, BADGER[isSniffing ? 1 : 0], x, y, fade(play.progress, 0.06), play.direction);
}

function squirrelNut(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = withRest(play.progress, 0.3, 0.62);
  const { x, y, step } = stride(frame, t, 2);
  const isDigging = play.progress >= 0.3 && play.progress < 0.62;
  const hop = isDigging ? 0 : Math.round(Math.abs(Math.sin(play.elapsed * 7)) * 2);
  stampFaded(
    frame,
    SQUIRREL[isDigging ? beat2(play.elapsed) : step],
    x,
    y - hop,
    fade(play.progress, 0.06),
    play.direction,
  );
  const dig = phase(play.progress, 0.3, 0.62);
  if (dig <= 0 || dig >= 1) {
    return;
  }
  const earth = ink(frame, '#6a4a30');
  surface.rect(Math.round(x) + play.direction * 4 - 1, Math.round(y), 3, 1, earth);
  if (dig < 0.5) {
    surface.set(x + play.direction * 5, y - 1, ink(frame, '#a8783a'));
  }
  if (Math.floor(play.elapsed * 6) % 2 === 0) {
    surface.set(x - play.direction * 2, y - 2 - dig * 2, earth);
  }
}

function beat2(seconds: number): number {
  return Math.floor(seconds * 4) % 2;
}

function pony(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.38, 0.65);
  const { x, y, step } = stride(frame, t, 3);
  const isGrazing = play.progress >= 0.38 && play.progress < 0.65;
  stampFaded(frame, PONY[isGrazing ? 2 : step], x, y, fade(play.progress, 0.06), play.direction);
}

export const GROUND_LARGE: Readonly<Record<string, HappeningArt>> = {
  'rabbit-hop': { amid: rabbitHop },
  'cat-stroll': { amid: catStroll },
  pheasant: { amid: pheasant },
  badger: { amid: badger },
  'squirrel-nut': { amid: squirrelNut },
  pony: { amid: pony },
};
