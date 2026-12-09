import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import {
  BALL,
  BEE,
  BUTTERFLY,
  DUCK,
  DUCKLING,
  GOAT,
  GOOSE,
  HARE,
  HEN,
  HOPPER,
  LADYBIRD,
  SHEEP,
  TORTOISE,
  WEASEL,
} from './ground-guest-sprites.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, dice, fade, ink, lerp, phase, shine, stampFaded, stride, withRest } from './kit.ts';

/**
Neue Gäste auf der Wiese: Federvieh, Krabbler und Ausreißer.
*/

/**
Schalllinien vor dem Maul, die mit jedem Ruf auseinanderwandern.
*/
function callMarks(
  frame: HappeningFrame,
  x: number,
  y: number,
  pulse: number,
  alpha: number,
): void {
  const { play, surface } = frame;
  const color = ink(frame, '#f8f4e8');
  for (let ring = 0; ring < 2; ring += 1) {
    const reach = 2 + ring * 2 + Math.round(pulse * 2);
    const strength = alpha * (1 - ring * 0.35) * (1 - pulse * 0.5);
    const px = x + play.direction * reach;
    surface.blend(px, y - 1, color, strength);
    surface.blend(px + play.direction, y, color, strength);
    surface.blend(px, y + 1, color, strength);
  }
}

function chickenRun(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = withRest(play.progress, 0.42, 0.56);
  const { x, y } = stride(frame, t, 1.2);
  const isPecking = play.progress >= 0.42 && play.progress < 0.56;
  const alpha = fade(play.progress, 0.06);
  const hop = isPecking ? 0 : Math.round(Math.abs(Math.sin(play.elapsed * 13)));
  const sprite = isPecking ? HEN[2] : HEN[beat(play, 8, 2)];
  stampFaded(frame, sprite, x, y - hop, alpha, play.direction);
  if (isPecking) {
    return;
  }
  const feather = ink(frame, '#f4ead0');
  for (let flake = 0; flake < 2; flake += 1) {
    const age = (play.elapsed * 0.9 + flake * 0.5) % 1;
    const fx = x - play.direction * (3 + age * 9);
    surface.blend(fx, y - 4 - Math.sin(age * Math.PI) * 4 + age * 5, feather, alpha * (1 - age));
  }
}

function gooseWaddle(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.5, 0.58);
  const { x, y } = stride(frame, t, 2.5);
  const alpha = fade(play.progress, 0.06);
  const callBeat = (play.elapsed * 0.45) % 1;
  const isCalling = callBeat > 0.55 || (play.progress >= 0.5 && play.progress < 0.58);
  const sway = Math.round(Math.sin(play.elapsed * 5) * 0.8);
  const sprite = isCalling ? GOOSE[2] : GOOSE[beat(play, 2.5, 2)];
  stampFaded(frame, sprite, x + sway, y, alpha, play.direction);
  if (isCalling) {
    callMarks(frame, x + play.direction * 7, y - 9, (callBeat * 6) % 1, alpha);
  }
}

function hareBoxing(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.08);
  const rhythm = play.elapsed * 3.2;
  const gap = 7;
  for (const side of [1, -1] as const) {
    const isPunching = Math.sin(rhythm + (side === 1 ? 0 : Math.PI)) > 0.4;
    const hop = Math.round(Math.max(0, Math.sin(rhythm * 0.5 + side)) * 2);
    stampFaded(frame, HARE[isPunching ? 1 : 0], x - side * gap, y - hop, alpha, side);
    if (!isPunching || Math.abs(Math.sin(rhythm)) <= 0.9) {
      continue;
    }
    const fur = ink(frame, '#e8dcc4');
    surface.blend(x, y - 8, fur, alpha);
    surface.blend(x + side * 2, y - 10, fur, alpha * 0.7);
    surface.blend(x - side, y - 11, fur, alpha * 0.5);
  }
}

function lostSheep(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.55, 0.65);
  const { x, y } = stride(frame, t, 2.5);
  const alpha = fade(play.progress, 0.06);
  const callBeat = (play.elapsed * 0.35) % 1;
  const isCalling = callBeat > 0.7;
  const bob = Math.round(Math.abs(Math.sin(play.elapsed * 3)) * 0.8);
  const sprite = isCalling ? SHEEP[2] : SHEEP[beat(play, 3, 2)];
  stampFaded(frame, sprite, x, y - bob, alpha, play.direction);
  if (isCalling) {
    callMarks(frame, x + play.direction * 8, y - 3, ((callBeat - 0.7) * 3.3) % 1, alpha);
  }
}

function goat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const t = 0.35 + play.progress * 0.3;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.06);
  const chew = (play.elapsed * 0.4) % 1;
  const isGrazing = play.progress > 0.2 && chew < 0.65;
  stampFaded(frame, GOAT[isGrazing ? 1 : 0], x, y, alpha, play.direction);
  if (isGrazing && Math.floor(play.elapsed * 6) % 2 === 0) {
    surface.blend(x + play.direction * 6, y - 1, ink(frame, '#6a9a3a'), alpha);
    surface.blend(x + play.direction * 7, y - 2, ink(frame, '#8ab84a'), alpha * 0.8);
  }
  if (!isGrazing && chew > 0.9) {
    callMarks(frame, x + play.direction * 6, y - 7, (play.elapsed * 3) % 1, alpha);
  }
}

function ladybird(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.08);
  const height = 15;
  const stem = ink(frame, '#5a8a38');
  for (let rise = 0; rise < height; rise += 1) {
    const lean = Math.round(Math.sin(rise * 0.2) * 1.2) + Math.round(rise / 7) * play.direction;
    surface.blend(x + lean, y - rise, stem, alpha);
  }
  const top =
    x + Math.round(height / 7) * play.direction + Math.round(Math.sin(height * 0.2) * 1.2);
  const climb = phase(play.progress, 0.1, 0.62);
  const flight = phase(play.progress, 0.82, 1);
  if (flight > 0) {
    const rise = flight * 26;
    const drift = flight * 20 * play.direction + Math.sin(flight * 14) * 2;
    stampFaded(
      frame,
      LADYBIRD[beat(play, 18, 2) === 0 ? 2 : 1],
      top + drift,
      y - height - rise,
      1 - flight * 0.6,
      play.direction,
    );
    return;
  }
  const rise = Math.round(climb * (height - 2));
  const lean = Math.round(Math.sin(rise * 0.2) * 1.2) + Math.round(rise / 7) * play.direction;
  stampFaded(frame, LADYBIRD[beat(play, 5, 2)], x + lean, y - rise, alpha);
}

function antTrail(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.08);
  const start = pointAlong(play, 0.3);
  const end = pointAlong(play, 0.7);
  const length = Math.max(20, Math.hypot(end.x - start.x, end.y - start.y));
  const spot = (u: number): { x: number; y: number } => ({
    x: lerp(start.x, end.x, u),
    y: lerp(start.y, end.y, u) + Math.sin(u * 9) * 2,
  });
  const earth = ink(frame, '#6a4a30');
  const crumb = ink(frame, '#e8d8a0');
  const food = spot(0);
  const nest = spot(1);
  surface.rect(nest.x - 2, nest.y - 1, 5, 2, earth);
  surface.rect(nest.x - 1, nest.y - 2, 3, 1, earth);
  surface.set(nest.x, nest.y - 1, ink(frame, '#2a1c14'));
  surface.rect(food.x - 1, food.y - 1, 3, 1, crumb);
  surface.set(food.x, food.y - 2, crumb);
  const body = ink(frame, '#2a1c18');
  const count = 16;
  for (let ant = 0; ant < count; ant += 1) {
    const isLoaded = ant % 2 === 0;
    const flow = (ant / count + (play.elapsed * 7) / length) % 1;
    const spotNow = spot(isLoaded ? 1 - flow : flow);
    const px = Math.round(spotNow.x);
    const py = Math.round(spotNow.y);
    const legs = Math.floor(play.elapsed * 8 + ant) % 2;
    surface.blend(px, py, body, alpha);
    surface.blend(px + play.direction * (isLoaded ? -1 : 1), py, body, alpha);
    surface.blend(px, py + 1, body, alpha * (legs === 0 ? 1 : 0.4));
    if (isLoaded) {
      surface.blend(px, py - 1, crumb, alpha);
    }
  }
}

function butterflyPair(frame: HappeningFrame): void {
  const { play } = frame;
  const centre = pointAlong(play, play.progress);
  const alpha = fade(play.progress, 0.05);
  const angle = play.elapsed * 2.2;
  const radius = 5 + Math.sin(play.elapsed * 0.7) * 2;
  const bob = Math.sin(play.elapsed * 1.4) * 6;
  const wings = [0, 1, 2, 1] as const;
  for (const side of [1, -1] as const) {
    const px = centre.x + Math.cos(angle) * radius * side;
    const py = centre.y + bob + Math.sin(angle) * radius * 0.6 * side;
    const flap = wings[beat(play, 9, 4) % 4] ?? 0;
    const faces = Math.sin(angle) * side > 0 ? 1 : -1;
    stampFaded(frame, BUTTERFLY[flap], px, py, alpha, faces);
  }
}

interface Waypoint {
  readonly at: number;
  readonly x: number;
  readonly y: number;
}

function bumblebee(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const alpha = fade(play.progress, 0.06);
  const random = dice(play);
  const blossoms = [0.15, 0.5, 0.85].map((along) => {
    const spot = pointAlong(play, along);
    return {
      x: spot.x,
      y: spot.y,
      color: ['#a868c8', '#e88aa8', '#f0d868'][Math.floor(random() * 3)] ?? '#a868c8',
    };
  });
  const stem = ink(frame, '#5a8a38');
  for (const blossom of blossoms) {
    for (let rise = 1; rise <= 5; rise += 1) {
      surface.blend(blossom.x, blossom.y - rise, stem, alpha);
    }
    const petal = ink(frame, blossom.color);
    surface.rect(blossom.x - 1, blossom.y - 8, 3, 3, petal);
    surface.set(blossom.x, blossom.y - 7, ink(frame, '#f8f0c0'));
  }
  const hover = (index: number): { x: number; y: number } => ({
    x: blossoms[index]?.x ?? 0,
    y: (blossoms[index]?.y ?? 0) - 10,
  });
  const first = hover(0);
  const last = hover(2);
  const route: readonly Waypoint[] = [
    { at: 0, x: first.x - play.direction * 40, y: first.y - 14 },
    { at: 0.14, ...first },
    { at: 0.32, ...first },
    { at: 0.4, ...hover(1) },
    { at: 0.6, ...hover(1) },
    { at: 0.68, ...last },
    { at: 0.84, ...last },
    { at: 1, x: last.x + play.direction * 40, y: last.y - 20 },
  ];
  const nextIndex = Math.max(
    1,
    route.findIndex((point) => point.at >= play.progress),
  );
  const from = route[nextIndex - 1] ?? route[0];
  const to = route[nextIndex] ?? route[0];
  if (from === undefined || to === undefined) {
    return;
  }
  const raw = phase(play.progress, from.at, to.at);
  const smooth = raw * raw * (3 - 2 * raw);
  const bx = lerp(from.x, to.x, smooth) + Math.sin(play.elapsed * 9);
  const by = lerp(from.y, to.y, smooth) + Math.cos(play.elapsed * 7);
  const facing = to.x === from.x ? play.direction : to.x > from.x ? 1 : -1;
  stampFaded(frame, BEE[beat(play, 26, 2)], bx, by, alpha, facing);
}

function grasshopper(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const hops = 9;
  const slot = Math.min(hops - 1e-6, play.progress * hops);
  const index = Math.floor(slot);
  const within = slot - index;
  const isJumping = within > 0.55;
  const air = phase(within, 0.55, 1);
  const t = (index + air) / hops;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.06);
  const lift = isJumping ? Math.round(Math.sin(air * Math.PI) * 14) : 0;
  surface.blend(x, y, ink(frame, '#2a3a28'), 0.35 * alpha * (1 - lift / 20));
  surface.blend(x + 1, y, ink(frame, '#2a3a28'), 0.25 * alpha * (1 - lift / 20));
  stampFaded(frame, HOPPER[isJumping ? 1 : 0], x, y - lift, alpha, play.direction);
}

function weasel(frame: HappeningFrame): void {
  const { play } = frame;
  const t = withRest(play.progress, 0.38, 0.66);
  const { x, y } = stride(frame, t, 1.4);
  const alpha = fade(play.progress, 0.05);
  const isStanding = play.progress >= 0.38 && play.progress < 0.66;
  if (isStanding) {
    const glance = Math.floor(play.elapsed * 1.6) % 2 === 0 ? 1 : -1;
    stampFaded(
      frame,
      WEASEL[2],
      x,
      y,
      alpha,
      glance === 1 ? play.direction : (-play.direction as 1 | -1),
    );
    return;
  }
  const bounds = Math.round(Math.abs(Math.sin(play.elapsed * 9)) * 1.4);
  stampFaded(frame, WEASEL[beat(play, 9, 2)], x, y - bounds, alpha, play.direction);
}

function duckWalk(frame: HappeningFrame): void {
  const { play } = frame;
  const alpha = fade(play.progress, 0.06);
  const distance = Math.abs(play.to.x - play.from.x);
  const travelled = distance * play.progress;
  const waddle = Math.round(Math.sin(play.elapsed * 5) * 0.7);
  const place = (behind: number): { x: number; y: number; step: number } => {
    const run = Math.max(0, travelled - behind);
    const across = distance === 0 ? 0 : Math.min(1, run / distance);
    return {
      x: play.from.x + play.direction * run,
      y: lerp(play.from.y, play.to.y, across),
      step: Math.floor(run / 2) % 2,
    };
  };
  const mother = place(0);
  for (let chick = 4; chick >= 1; chick -= 1) {
    const spot = place(8 + chick * 6);
    const hurry = Math.round(Math.abs(Math.sin(play.elapsed * 6 + chick)) * 0.8);
    const isOnWay = travelled > 8 + chick * 6;
    stampFaded(
      frame,
      DUCKLING[spot.step],
      spot.x,
      spot.y - hurry,
      isOnWay ? alpha : alpha * 0.8,
      play.direction,
    );
  }
  stampFaded(frame, DUCK[mother.step], mother.x + waddle, mother.y, alpha, play.direction);
}

function tortoise(frame: HappeningFrame): void {
  const { play } = frame;
  const t = 0.25 + play.progress * 0.5;
  const { x, y } = stride(frame, t, 1);
  const alpha = fade(play.progress, 0.06);
  const isHiding = play.progress > 0.48 && play.progress < 0.6;
  const sprite = isHiding ? TORTOISE[2] : TORTOISE[beat(play, 0.5, 2)];
  stampFaded(frame, sprite, x, y, alpha, play.direction);
}

function strayBall(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const eased = 1 - (1 - play.progress) ** 2;
  const { x, y } = stride(frame, eased, 1);
  const alpha = fade(play.progress, 0.06);
  const energy = (1 - play.progress) ** 2;
  const bounce = Math.round(Math.abs(Math.sin(play.elapsed * 6)) * 5 * energy);
  const spin = Math.floor(eased * Math.abs(play.to.x - play.from.x) * 0.45) % 4;
  const shadow = ink(frame, '#2a3a28');
  surface.blend(x - 1, y, shadow, 0.35 * alpha);
  surface.blend(x, y, shadow, 0.45 * alpha);
  surface.blend(x + 1, y, shadow, 0.35 * alpha);
  stampFaded(frame, BALL[(play.direction === 1 ? spin : 3 - spin) % 4], x, y - bounce, alpha);
}

function catEyes(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = play.at;
  const alpha = fade(play.progress, 0.14);
  const turn = phase(play.progress, 0.6, 0.66);
  const isBlinking = Math.abs(play.progress - 0.45) < 0.025 || Math.abs(play.progress - 0.8) < 0.02;
  const glint = 0.8 + 0.2 * Math.sin(play.elapsed * 2.2);
  const ex = Math.round(x + 5 * play.direction * turn);
  const colour = rgb('#d8ff58');
  for (const side of [-3, 3]) {
    shine(surface, ex + side, y - 6, colour, (isBlinking ? 0.25 : 0.9) * alpha * glint);
    surface.blend(ex + side, y - 6, colour, alpha * (isBlinking ? 0.5 : 1));
    if (isBlinking) {
      continue;
    }
    surface.blend(ex + side + play.direction, y - 6, colour, alpha * 0.8);
    surface.blend(ex + side, y - 7, colour, alpha * 0.45);
  }
}

export const GROUND_GUESTS: Readonly<Record<string, HappeningArt>> = {
  'chicken-run': { amid: chickenRun },
  'goose-waddle': { amid: gooseWaddle },
  'hare-boxing': { amid: hareBoxing },
  'lost-sheep': { amid: lostSheep },
  goat: { amid: goat },
  ladybird: { amid: ladybird },
  'ant-trail': { amid: antTrail },
  'butterfly-pair': { over: butterflyPair },
  bumblebee: { amid: bumblebee },
  grasshopper: { amid: grasshopper },
  weasel: { amid: weasel },
  'duck-walk': { amid: duckWalk },
  tortoise: { amid: tortoise },
  'stray-ball': { amid: strayBall },
  'cat-eyes': { amid: catEyes },
};
