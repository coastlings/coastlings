import { rgb } from '../../gfx/surface.ts';
import { pointAlong } from '../../model/happening.ts';
import type { HappeningArt, HappeningFrame } from './kit.ts';
import { beat, fade, flapBird, foam, hull, ink, puff, ripple, shine, wake } from './kit.ts';

/**
Was auf dem Meer fährt. Alles zieht hinter der Küste vorbei; was nah am
Horizont fährt, ist klein und blass, was näher kommt, etwas größer.
*/

function waterline(frame: HappeningFrame): { readonly x: number; readonly y: number } {
  const at = pointAlong(frame.play, frame.play.progress);
  return { x: Math.round(at.x), y: Math.round(at.y + Math.sin(frame.play.elapsed * 1.4) * 0.5) };
}

function horizonY(frame: HappeningFrame): number {
  return (frame.scene.sea?.top ?? 124) + 4;
}

function steamer(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = Math.round(pointAlong(play, play.progress).x);
  const y = horizonY(frame);
  const back = -play.direction;
  hull(surface, x, y - 2, 16, { side: ink(frame, '#3a3e48'), keel: ink(frame, '#a8443a') });
  surface.rect(x - 5, y - 4, 9, 2, ink(frame, '#eeeae0'));
  surface.rect(x + back * 1, y - 7, 2, 3, ink(frame, '#b8473a'));
  surface.rect(x + back * 1, y - 7, 2, 1, ink(frame, '#2a2a2e'));
  const smoke = ink(frame, '#c4c4c8');
  for (let cloud = 0; cloud < 9; cloud += 1) {
    const drift = (cloud + (play.elapsed % 1)) * 4;
    puff(
      surface,
      x + back * (1 + drift),
      y - 9 - drift * 0.35,
      0.8 + drift * 0.08,
      smoke,
      0.8 * (1 - cloud / 9),
    );
  }
}

function rowingBoat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  wake(surface, x - play.direction * 5, y, play.direction, 10, foam(frame));
  hull(surface, x, y - 2, 10, { side: ink(frame, '#9a6a44'), keel: ink(frame, '#6e4a30') });
  surface.rect(x - 1, y - 5, 2, 3, ink(frame, '#4f7aa8'));
  surface.set(x, y - 6, ink(frame, '#e0b890'));
  const stroke = Math.sin(play.elapsed * 2.2);
  const oar = ink(frame, '#c8a878');
  for (const side of [-1, 1] as const) {
    const tipX = x + side * 6 + stroke * 2;
    surface.line(x, y - 3, tipX, y + 1, oar);
    if (stroke > 0.6) {
      ripple(surface, tipX, y + 1, 1.5, foam(frame), 0.5);
    }
  }
}

function fishingCutter(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  wake(surface, x - play.direction * 9, y, play.direction, 16, foam(frame));
  hull(surface, x, y - 2, 18, {
    side: ink(frame, '#2f5a8a'),
    keel: ink(frame, '#a8443a'),
    rim: ink(frame, '#e8e4da'),
  });
  surface.rect(x + play.direction * 2 - 2, y - 6, 5, 4, ink(frame, '#eeeae0'));
  surface.set(x + play.direction * 3, y - 5, ink(frame, '#5a7fa8'));
  const mast = ink(frame, '#5a4a3a');
  surface.line(x - play.direction * 3, y - 3, x - play.direction * 3, y - 13, mast);
  surface.line(x - play.direction * 3, y - 12, x - play.direction * 9, y - 3, mast);
  const white = ink(frame, '#f4f2ea');
  for (let gull = 0; gull < 3; gull += 1) {
    const t = play.elapsed * 0.8 + gull * 2.1;
    flapBird(
      surface,
      x - play.direction * (10 + gull * 7) + Math.sin(t) * 4,
      y - 16 - gull * 3 + Math.cos(t * 1.3) * 3,
      2,
      Math.floor(play.elapsed * 3 + gull) % 2 === 0,
      white,
    );
  }
}

function lanternBoat(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  wake(surface, x - play.direction * 4, y, play.direction, 8, foam(frame));
  hull(surface, x, y - 2, 9, { side: ink(frame, '#5a4434'), keel: ink(frame, '#3e3026') });
  surface.rect(x - 1, y - 5, 1, 3, ink(frame, '#3a3438'));
  const poleX = x + play.direction * 3;
  surface.line(poleX, y - 2, poleX, y - 7, ink(frame, '#4a3a2e'));
  const warm = rgb('#ffcf7a');
  shine(surface, poleX, y - 8, warm, 0.95);
  for (let row = 1; row < 7; row += 1) {
    const sway = Math.round(Math.sin(play.elapsed * 2 + row) * 1);
    surface.glow(poleX + sway, y + row, warm, 0.35 * (1 - row / 7));
  }
}

function kayak(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  wake(surface, x - play.direction * 5, y, play.direction, 9, foam(frame));
  surface.rect(x - 5, y - 1, 10, 1, ink(frame, '#e0b030'));
  surface.rect(x - 4, y, 8, 1, ink(frame, '#b88a20'));
  surface.rect(x, y - 3, 1, 2, ink(frame, '#c8503c'));
  surface.set(x, y - 4, ink(frame, '#e0b890'));
  const swing = Math.sin(play.elapsed * 3) > 0 ? 1 : -1;
  surface.line(x - 3, y - 2 - swing, x + 3, y - 2 + swing, ink(frame, '#d8d4c8'));
  surface.set(x - 3 * swing, y, foam(frame));
}

function windsurfer(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  const back = -play.direction;
  wake(surface, x + back * 4, y, play.direction, 12, foam(frame));
  surface.rect(x - 4, y, 9, 1, ink(frame, '#f4f2ea'));
  const front = ink(frame, '#2fa0a8');
  const rear = ink(frame, '#f0a040');
  for (let row = 0; row < 11; row += 1) {
    const mastX = x + play.direction * Math.round((10 - row) * 0.2);
    const width = Math.round(Math.sin((row / 10) * Math.PI * 0.85) * 6) + 1;
    for (let column = 0; column < width; column += 1) {
      surface.set(mastX + back * column, y - 12 + row, column < width / 2 ? front : rear);
    }
    surface.set(mastX, y - 12 + row, ink(frame, '#f4f2ea'));
  }
  surface.rect(x + play.direction * 2, y - 4, 1, 4, ink(frame, '#2a3440'));
  surface.set(x + play.direction * 2, y - 5, ink(frame, '#e0b890'));
  for (let drop = 0; drop < 3; drop += 1) {
    surface.blend(
      x + back * (5 + drop * 2),
      y - 1 - ((beat(play, 4, 2) + drop) % 2),
      foam(frame),
      0.6,
    );
  }
}

function tallShip(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = Math.round(pointAlong(play, play.progress).x);
  const y = horizonY(frame) + 1;
  hull(surface, x, y - 2, 22, { side: ink(frame, '#4a3428'), keel: ink(frame, '#2e2420') });
  surface.line(
    x + play.direction * 11,
    y - 2,
    x + play.direction * 15,
    y - 5,
    ink(frame, '#4a3428'),
  );
  const mast = ink(frame, '#3e2e24');
  const sail = ink(frame, '#efe6d0');
  const shade = ink(frame, '#cfc4aa');
  for (const offset of [-7, 0, 7]) {
    const mx = x + offset;
    const height = offset === 0 ? 17 : 14;
    surface.line(mx, y - 2, mx, y - 2 - height, mast);
    for (let tier = 0; tier < 3; tier += 1) {
      const width = 6 - tier;
      const top = y - 5 - tier * 4 - (offset === 0 ? 1 : 0);
      surface.rect(mx - Math.floor(width / 2), top - 2, width, 3, sail);
      surface.rect(mx - Math.floor(width / 2), top, width, 1, shade);
    }
  }
  surface.rect(x, y - 21, 2, 1, ink(frame, '#b8473a'));
}

function ferry(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const { x, y } = waterline(frame);
  wake(surface, x - play.direction * 15, y, play.direction, 18, foam(frame));
  surface.rect(x - 15, y - 3, 30, 2, ink(frame, '#e8e8ec'));
  surface.rect(x - 14, y - 1, 28, 1, ink(frame, '#2a3a6a'));
  surface.rect(x - 10, y - 6, 20, 3, ink(frame, '#e8e8ec'));
  surface.rect(x - 6, y - 8, 12, 2, ink(frame, '#dcdce2'));
  surface.rect(x - play.direction * 2, y - 11, 3, 3, ink(frame, '#2a3a6a'));
  const window = rgb('#ffd98a');
  for (let column = -12; column <= 12; column += 3) {
    surface.glow(x + column, y - 2, window, 0.9);
  }
  for (let column = -8; column <= 8; column += 2) {
    surface.glow(x + column, y - 5, window, 0.9);
  }
  for (let row = 1; row < 6; row += 1) {
    surface.glow(x - 6 + (row % 2) * 4, y + row, window, 0.25 * (1 - row / 6));
  }
}

function messageBottle(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const x = Math.round(play.at.x + (play.progress - 0.5) * 70 * play.direction);
  const y = Math.round(play.at.y + Math.sin(play.elapsed * 1.6));
  const alpha = fade(play.progress, 0.1);
  const glass = ink(frame, '#3f8a5a');
  const tilt = Math.sin(play.elapsed * 1.6) > 0 ? 0 : 1;
  for (let column = 0; column < 4; column += 1) {
    surface.blend(x + column, y - 1 + (column < 2 ? tilt : 0), glass, alpha);
    surface.blend(x + column, y + (column < 2 ? tilt : 0), glass, alpha * 0.8);
  }
  surface.blend(x + 4, y - 1, ink(frame, '#3f8a5a'), alpha);
  surface.blend(x + 5, y - 1, ink(frame, '#b89060'), alpha);
  surface.blend(x + 1, y - 1 + tilt, ink(frame, '#efe6c8'), alpha);
  if (Math.floor(play.elapsed / 2) % 2 === 0) {
    ripple(surface, x + 2, y + 1, 2 + (play.elapsed % 2) * 2, foam(frame), 0.4 * alpha);
  }
}

function fogBank(frame: HappeningFrame): void {
  const { play, surface } = frame;
  const center = pointAlong(play, play.progress);
  const mist = ink(frame, '#ffffff');
  for (let lobe = 0; lobe < 18; lobe += 1) {
    const dx = (lobe - 9) * 13;
    const lift = Math.sin(lobe * 1.7 + play.elapsed * 0.2) * 3;
    puff(surface, center.x + dx, center.y - 4 + lift, 11 + (lobe % 3) * 3, mist, 0.45);
  }
}

export const SEA_BOATS: Readonly<Record<string, HappeningArt>> = {
  steamer: { behind: steamer },
  'rowing-boat': { behind: rowingBoat },
  'fishing-cutter': { behind: fishingCutter },
  'lantern-boat': { behind: lanternBoat },
  kayak: { behind: kayak },
  windsurfer: { behind: windsurfer },
  'tall-ship': { behind: tallShip },
  ferry: { behind: ferry },
  'message-bottle': { behind: messageBottle },
  'fog-bank': { behind: fogBank },
};
