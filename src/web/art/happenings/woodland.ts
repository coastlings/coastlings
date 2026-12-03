import type { Sprite } from '../../gfx/surface.ts';
import { rgb } from '../../gfx/surface.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, lerp, phase, pic, stampFaded, stride, withRest } from './kit.ts';

/**
Am Rand der Wiese und in den Bäumen: Fuchs, Reh, Wildschweine, ein Spinnennetz;
Eichhörnchen, Specht, Eule, Nest, Rotkehlchen, Fledermaus und Raupe am Baum.
*/

const FOX_COLORS = { o: '#c8682e', d: '#8a4420', w: '#f2ece0', k: '#1e1a18' };

const FOX: readonly Sprite[] = [
  pic(
    `
    ...........k.k
    ..........ooo.
    .........oowok
    wooo...ooooo..
    ..ooooooooo...
    ...k.k...k.k..
    `,
    FOX_COLORS,
  ),
  pic(
    `
    ...........k.k
    ..........ooo.
    .........oowok
    wooo...ooooo..
    ..ooooooooo...
    ..k...k.k...k.
    `,
    FOX_COLORS,
  ),
  pic(
    `
    ..........k.k.
    ..........ooo.
    ..........owok
    .........oo...
    .......oooo...
    w.oooooooo....
    .ooo.k...k....
    `,
    FOX_COLORS,
  ),
];

const DEER_COLORS = { b: '#9a6a44', d: '#6a4a30', w: '#f2ece0', k: '#1e1a18' };

const DEER: readonly Sprite[] = [
  pic(
    `
    .........d.d
    .........bb.
    ........bbbk
    ........bb..
    ........bb..
    .bbbbbbbbb..
    wbbbbbbbbb..
    .bbbbbbbb...
    .b.b...b.b..
    .b.b...b.b..
    .k.k...k.k..
    `,
    DEER_COLORS,
  ),
  pic(
    `
    ............
    ............
    ............
    ............
    ............
    .bbbbbbbbb..
    wbbbbbbbbbb.
    .bbbbbbbb.bd
    .b.b...b.b.bb
    .b.b...b.b..k
    .k.k...k.k..
    `,
    DEER_COLORS,
  ),
];

const SOW = pic(
  `
  ..dddddd....
  .dddddddddd.
  dddddddddddn
  .dddddddd...
  ..d.d..d.d..
  `,
  { d: '#4a3e36', n: '#8a6a5a' },
);

const PIGLET = pic(
  `
  .lsls.
  lslsll
  .l..l.
  `,
  { l: '#b0885a', s: '#6a5034' },
);

const CLIMBER = pic(
  `
  .r..
  rrr.
  .rk.
  rrr.
  rrrr
  r.rr
  r...
  `,
  { r: '#b8582e', k: '#1e1a18' },
);

const WOODPECKER = pic(
  `
  .r.
  kkw
  kwk
  kkk
  .kk
  ..k
  `,
  { r: '#c8402e', k: '#1e1e22', w: '#f2f0ea' },
);

const OWL: readonly Sprite[] = [
  pic(
    `
    .b.b.
    bbbbb
    bybyb
    bbobb
    .bwb.
    .bbb.
    `,
    { b: '#7a5a3a', y: '#e8c840', o: '#c8a040', w: '#c8a880' },
  ),
  pic(
    `
    .b.b.
    bbbbb
    bdbdb
    bbobb
    .bwb.
    .bbb.
    `,
    { b: '#7a5a3a', d: '#5a4028', o: '#c8a040', w: '#c8a880' },
  ),
];

const ROBIN: readonly Sprite[] = [
  pic(
    `
    .bb.
    bbbk
    ooo.
    .b..
    `,
    { b: '#6a5a44', o: '#e0703a', k: '#2a2420' },
  ),
  pic(
    `
    .bb.k
    bbbk.
    ooo.
    .b..
    `,
    { b: '#6a5a44', o: '#e0703a', k: '#2a2420' },
  ),
];

function fox(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.45, 0.62);
  const { x, y, step } = stride(frame, t, 2);
  const isListening = play.progress >= 0.45 && play.progress < 0.62;
  stampFaded(frame, FOX[isListening ? 2 : step], x, y, fade(play.progress, 0.1), play.direction);
}

function deer(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.25, 0.75);
  const { x, y } = stride(frame, t, 2);
  const isGrazing =
    play.progress >= 0.3 && play.progress < 0.7 && Math.sin(play.elapsed * 0.6) > -0.5;
  stampFaded(frame, DEER[isGrazing ? 1 : 0], x, y, fade(play.progress, 0.12), play.direction);
}

function boarFamily(frame: HappeningFrame): void {
  const { play } = frame;
  const alpha = fade(play.progress, 0.1);
  const { x, y } = stride(frame, play.progress, 2);
  stampFaded(frame, SOW, x, y, alpha, play.direction);
  for (let piglet = 1; piglet <= 3; piglet += 1) {
    const back = stride(frame, Math.max(0, play.progress - piglet * 0.06), 2);
    const hop = Math.round(Math.abs(Math.sin(play.elapsed * 6 + piglet)) * 1);
    stampFaded(frame, PIGLET, back.x, back.y + (piglet % 2) - hop, alpha, play.direction);
  }
}

function spiderweb(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const centerX = play.at.x;
  const centerY = play.at.y - 10;
  const alpha = fade(play.progress, 0.12);
  const spun = phase(play.progress, 0, 0.4);
  const silk = ink(frame, '#e8eef4');
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = (spoke / 8) * Math.PI * 2;
    for (let reach = 1; reach <= 6; reach += 1) {
      surface.blend(
        centerX + Math.cos(angle) * reach,
        centerY + Math.sin(angle) * reach,
        silk,
        0.35 * alpha,
      );
    }
  }
  for (let turn = 0; turn < 60 * spun; turn += 1) {
    const angle = turn * 0.42;
    const reach = 1.5 + turn * 0.075;
    surface.blend(
      centerX + Math.cos(angle) * reach,
      centerY + Math.sin(angle) * reach,
      silk,
      0.3 * alpha,
    );
  }
  const random = dice(play);
  for (let drop = 0; drop < 7; drop += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 2 + random() * 4;
    const sparkle = 0.5 + 0.5 * Math.sin(play.elapsed * 0.9 + drop * 1.7);
    surface.glow(
      centerX + Math.cos(angle) * reach,
      centerY + Math.sin(angle) * reach,
      rgb('#f4f8ff'),
      0.7 * sparkle * alpha,
    );
  }
  const spider = spun < 1 ? 1.5 + spun * 4.5 : 0;
  surface.set(
    centerX + Math.cos(spun * 25) * spider,
    centerY + Math.sin(spun * 25) * spider,
    ink(frame, '#2a2420'),
  );
}

function squirrelClimb(frame: HappeningFrame): void {
  const { play } = frame;
  const run = phase(play.progress, 0, 0.2);
  const climb = phase(play.progress, 0.2, 0.8);
  const alpha = fade(play.progress, 0.06);
  if (run < 1) {
    const x = lerp(play.from.x - play.direction * 40, play.from.x, run);
    const hop = Math.round(Math.abs(Math.sin(play.elapsed * 8)) * 2);
    stampFaded(frame, CLIMBER, x, play.from.y + 4 - hop, alpha, play.direction);
    return;
  }
  const y = lerp(play.from.y, play.to.y, climb);
  const side = Math.sin(play.elapsed * 1.5) > 0 ? 1 : -1;
  stampFaded(frame, CLIMBER, play.from.x + side, y, alpha, side);
}

function woodpecker(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x + 3;
  const y = lerp(play.from.y, play.to.y, 0.65);
  const burst = (play.elapsed * 0.5) % 1;
  const isPecking = burst < 0.35 && beat(play, 10, 2) === 0;
  stampFaded(frame, WOODPECKER, x + (isPecking ? -1 : 0), y, fade(play.progress, 0.06));
  if (burst >= 0.35) {
    return;
  }
  const chip = (burst / 0.35) * 4;
  surface.set(x + 1 + chip, y - 4 + chip * chip * 0.3, ink(frame, '#a07a50'));
}

function treeOwl(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x + 7;
  const y = play.to.y - 2;
  surface.line(x - 5, y + 1, x + 4, y + 1, ink(frame, '#4a3327'));
  const isBlinking = play.elapsed % 4 < 0.3;
  stampFaded(frame, OWL[isBlinking ? 1 : 0], x, y, fade(play.progress, 0.1));
}

function nestFeeding(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x - 7;
  const y = play.to.y - 1;
  const nest = ink(frame, '#6a4a2e');
  surface.rect(x - 3, y - 1, 7, 2, nest);
  surface.rect(x - 2, y + 1, 5, 1, ink(frame, '#4a3220'));
  const visit = (play.progress * 3) % 1;
  const isHome = visit > 0.3 && visit < 0.7;
  for (let chick = -1; chick <= 1; chick += 1) {
    const lift = isHome ? Math.round(Math.abs(Math.sin(play.elapsed * 6 + chick)) * 2) : 0;
    surface.set(x + chick * 2, y - 2 - lift, ink(frame, '#8a7a5a'));
    if (isHome) {
      surface.set(x + chick * 2, y - 3 - lift, ink(frame, '#f0d040'));
    }
  }
  const away = isHome ? 0 : visit < 0.3 ? 1 - visit / 0.3 : (visit - 0.7) / 0.3;
  const bird = ink(frame, '#4a3e34');
  const bx = x + 5 + away * 30 * play.direction;
  const by = y - 4 - away * 12;
  surface.rect(Math.round(bx), Math.round(by), 3, 2, bird);
  surface.set(bx + (isHome ? -1 : 3), by, ink(frame, '#e0902a'));
  if (!isHome) {
    surface.set(bx + 1, by - 1 - beat(play, 8, 2), bird);
  }
}

function robinSong(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x + 10;
  const y = play.to.y - 1;
  surface.line(x - 4, y + 1, x + 4, y + 1, ink(frame, '#4a3327'));
  const isSinging = play.elapsed % 3 < 1.8 && beat(play, 6, 2) === 0;
  stampFaded(frame, ROBIN[isSinging ? 1 : 0], x, y, fade(play.progress, 0.08));
}

function hangingBat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x - 7;
  const y = play.to.y + 1;
  const body = ink(frame, '#2a2228');
  surface.line(x - 3, y - 1, x + 4, y - 1, ink(frame, '#4a3327'));
  const alpha = fade(play.progress, 0.1);
  const stretch = phase(play.progress, 0.45, 0.52) - phase(play.progress, 0.6, 0.67);
  for (let row = 0; row < 4; row += 1) {
    surface.blend(x, y + row, body, alpha);
    surface.blend(x + 1, y + row, body, alpha);
  }
  if (stretch > 0) {
    for (let reach = 1; reach <= Math.round(stretch * 3); reach += 1) {
      surface.blend(x - reach, y + 1 + reach, body, alpha);
      surface.blend(x + 1 + reach, y + 1 + reach, body, alpha);
    }
  }
}

function caterpillar(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = play.from.x + 9;
  const top = play.to.y - 3;
  const drop = Math.sin(play.progress * Math.PI) * 14;
  const sway = Math.sin(play.elapsed * 0.9) * 1.2;
  const thread = ink(frame, '#e8eef0');
  for (let row = 0; row < drop; row += 1) {
    surface.blend(x + sway * (row / 14), top + row, thread, 0.22);
  }
  const green = ink(frame, '#7ab040');
  const bodyX = x + sway * (drop / 14);
  surface.set(bodyX, top + drop, green);
  surface.set(bodyX + 1, top + drop + 1, green);
  surface.set(bodyX, top + drop + 1, green);
  surface.set(bodyX + (beat(play, 1.5, 2) === 0 ? 1 : -1), top + drop + 2, green);
  surface.set(bodyX, top + drop + 2, ink(frame, '#3a5a20'));
}

export const WOODLAND: Readonly<Record<string, HappeningArt>> = {
  fox: { amid: fox },
  deer: { amid: deer },
  'boar-family': { amid: boarFamily },
  spiderweb: { amid: spiderweb },
  'squirrel-climb': { amid: squirrelClimb },
  woodpecker: { amid: woodpecker },
  'tree-owl': { amid: treeOwl },
  'nest-feeding': { amid: nestFeeding },
  'robin-song': { amid: robinSong },
  'hanging-bat': { amid: hangingBat },
  caterpillar: { amid: caterpillar },
};
