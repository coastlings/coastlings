import type { Drawing } from './pen.ts';
import {
  CREAM,
  DARK,
  GLINT,
  LAMP,
  note,
  OCHRE,
  PAPER,
  PLUM,
  RUST,
  SLATE,
  STONE,
  STONE_DARK,
  TEAL,
  TEAL_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './pen.ts';

/**
Suchen und Signale: Angel, Fernglas, Lupe, Signallampe, Funkgerät.
*/
export const SEARCH_AND_SIGNAL_DRAWINGS = {
  'fishing-rod': (pen) => {
    if (pen.water === null) {
      return;
    }
    const tipX = pen.water.x - 2;
    const tipY = pen.hy - 24;
    let fromX = pen.hx + 1;
    let fromY = pen.hy + 1;
    for (let step = 1; step <= 12; step += 1) {
      const t = step / 12;
      const toX = (1 - t) ** 2 * (pen.hx + 1) + 2 * (1 - t) * t * (pen.hx + 5) + t * t * tipX;
      const toY = (1 - t) ** 2 * (pen.hy + 1) + 2 * (1 - t) * t * (pen.hy - 22) + t * t * tipY;
      pen.line(fromX, fromY, toX, toY, '#344449');
      fromX = toX;
      fromY = toY;
    }
    const bob = Math.round(Math.sin(pen.t * 1.5));
    pen.line(tipX, tipY, pen.water.x, pen.water.y + bob - 1, '#d6d3b7');
    pen.p(pen.water.x, pen.water.y + bob, 1, 1, RUST);
  },
  binoculars: (pen) => {
    pen.p(4, pen.hy - 3, 5, 3, SLATE);
    pen.p(8, pen.hy - 3, 1, 1, GLINT);
    pen.p(8, pen.hy - 1, 1, 1, TEAL_LIGHT);
  },
  'butterfly-net': (pen) => {
    pen.line(pen.hx + 1, pen.hy, pen.hx + 8, pen.hy - 12, WOOD_DARK);
    pen.p(pen.hx + 6, pen.hy - 18, 6, 1, STONE);
    pen.p(pen.hx + 6, pen.hy - 13, 6, 1, STONE);
    pen.p(pen.hx + 5, pen.hy - 17, 1, 4, STONE);
    pen.p(pen.hx + 12, pen.hy - 17, 1, 4, STONE);
    for (let mesh = 0; mesh < 6; mesh += 1) {
      pen.p(pen.hx + 6 + mesh, pen.hy - 16 + (mesh % 2), 1, 3, '#c8c3ad');
    }
  },
  spade: (pen) => {
    pen.line(pen.hx + 1, pen.hy - 3, 11, -3, WOOD_DARK);
    pen.q(10, -3, 3, 4, STONE);
    pen.q(14, -1, 5, 2, DARK);
    const heap = 1 + (Math.floor(pen.t / 3) % 3);
    pen.q(20, -heap, 6, heap + 1, WOOD_DARK);
    pen.q(21, -heap - 1, 4, 1, WOOD);
  },
  magnifier: (pen) => {
    pen.p(pen.hx + 1, pen.hy + 1, 5, 1, SLATE);
    pen.p(pen.hx + 1, pen.hy + 5, 5, 1, SLATE);
    pen.p(pen.hx, pen.hy + 2, 1, 3, SLATE);
    pen.p(pen.hx + 6, pen.hy + 2, 1, 3, SLATE);
    pen.p(pen.hx + 2, pen.hy + 2, 2, 1, GLINT);
    pen.p(pen.hx - 1, pen.hy, 2, 1, WOOD_DARK);
  },
  'turned-stones': (pen) => {
    const isLifted = Math.floor(pen.t / 4) % 2 === 0;
    pen.q(10, isLifted ? -6 : -3, 5, 3, STONE);
    pen.q(10, isLifted ? -6 : -3, 5, 1, '#b6bcb2');
    pen.q(17, -4, 6, 4, STONE_DARK);
    if (!isLifted) {
      return;
    }

    pen.q(11, -1, 3, 1, DARK);
    pen.q(12, -2, 1, 1, RUST);
  },
  mushrooms: (pen) => {
    pen.q(-12, -5, 7, 5, WOOD);
    pen.q(-12, -5, 7, 1, WOOD_LIGHT);
    pen.q(-11, -7, 2, 2, RUST);
    for (const [x, tall] of [
      [10, 2],
      [15, 3],
      [20, 2],
    ] as const) {
      pen.q(x + 1, -tall, 1, tall, CREAM);
      pen.q(x, -tall - 2, 3, 2, RUST);
      pen.q(x + 1, -tall - 2, 1, 1, CREAM);
    }
  },
  'search-lantern': (pen) => {
    pen.p(pen.hx + 1, pen.hy, 3, 5, SLATE);
    pen.p(pen.hx + 2, pen.hy + 1, 1, 3, LAMP);
    pen.glow(pen.hx + 6, pen.hy + 2, 12, 0.3);
  },
  'dowsing-rod': (pen) => {
    const dip = Math.round(Math.sin(pen.t * 1.3) * 2);
    pen.line(pen.hx + 1, pen.hy - 1, pen.hx + 5, pen.hy, WOOD_DARK);
    pen.line(pen.hx + 1, pen.hy + 1, pen.hx + 5, pen.hy, WOOD_DARK);
    pen.line(pen.hx + 5, pen.hy, pen.hx + 10, pen.hy + dip, WOOD_DARK);
  },
  shells: (pen) => {
    pen.q(-11, -5, 5, 5, STONE);
    pen.q(-11, -5, 5, 1, CREAM);
    for (const [x, color] of [
      [9, CREAM],
      [13, '#c98a72'],
      [17, CREAM],
      [20, PLUM],
    ] as const) {
      pen.q(x, -1, 2, 1, color);
      pen.q(x, 0, 1, 1, color);
    }
  },
  pigeon: (pen) => {
    const flight = (pen.t % 7) / 7;
    const x = pen.hx + 3 + Math.round(flight * 60);
    const y = pen.hy - 4 - Math.round(flight * 40);
    const isFlap = Math.floor(pen.t * 5) % 2 === 0;
    pen.p(x, y, 4, 2, STONE);
    pen.p(x + 3, y - 1, 2, 2, CREAM);
    pen.p(x + 1, isFlap ? y - 2 : y + 2, 2, 2, '#b6bcb2');
  },
  bottle: (pen) => {
    if (pen.water === null) {
      return;
    }
    const drift = Math.round((pen.t % 12) * 0.8);
    const bob = Math.round(Math.sin(pen.t * 2));
    pen.p(pen.water.x + drift, pen.water.y + bob - 2, 2, 3, TEAL_LIGHT);
    pen.p(pen.water.x + drift, pen.water.y + bob - 3, 1, 1, WOOD_DARK);
    pen.p(pen.water.x + drift - 1, pen.water.y + bob + 1, 4, 1, GLINT);
  },
  'signal-lamp': (pen) => {
    pen.p(pen.hx, pen.hy - 4, 4, 4, SLATE);
    // Kurz, kurz, lang — ein Blinkmuster wie beim Morsen.
    const beat = pen.t % 2.4;
    const isLit = beat < 0.2 || (beat > 0.4 && beat < 0.6) || (beat > 0.8 && beat < 1.6);
    if (!isLit) {
      return;
    }

    pen.p(pen.hx + 3, pen.hy - 3, 2, 2, GLINT);
    pen.glow(pen.hx + 5, pen.hy - 2, 8, 0.5);
  },
  'signal-flags': (pen) => {
    pen.p(pen.hx + 1, pen.hy - 6, 1, 7, WOOD_DARK);
    pen.p(pen.hx + 2, pen.hy - 6, 5, 2, RUST);
    pen.p(pen.hx + 2, pen.hy - 4, 5, 2, OCHRE);
    pen.p(-5, -12, 1, 6, WOOD_DARK);
    pen.p(-10, -12, 5, 2, OCHRE);
    pen.p(-10, -10, 5, 2, RUST);
  },
  mailbox: (pen) => {
    pen.q(13, -14, 1, 14, WOOD_DARK);
    pen.q(10, -19, 8, 5, RUST);
    pen.q(10, -19, 8, 1, '#ce7958');
    pen.q(18, -21, 1, 4, CREAM);
    pen.q(12, -17, 4, 1, DARK);
    pen.p(pen.hx, pen.hy - 2, 4, 3, CREAM);
    pen.p(pen.hx + 1, pen.hy - 1, 1, 1, RUST);
  },
  telescope: (pen) => {
    pen.line(11, 0, 14, -15, WOOD_DARK);
    pen.line(18, 0, 15, -15, WOOD_DARK);
    pen.line(14, 0, 14, -15, WOOD_DARK);
    pen.line(9, -15, 21, -20, SLATE);
    pen.line(9, -16, 21, -21, SLATE);
    pen.q(21, -22, 2, 3, STONE);
    pen.q(8, -16, 1, 2, OCHRE);
  },
  radio: (pen) => {
    pen.q(10, -6, 8, 6, WOOD);
    pen.q(11, -5, 3, 3, DARK);
    pen.q(15, -5, 2, 1, OCHRE);
    pen.line(17, -6, 20, -14, STONE);
    for (let wave = 0; wave < 2; wave += 1) {
      const rise = (pen.t * 0.5 + wave / 2) % 1;
      note(pen, 12 + wave * 6, -8 - Math.round(rise * 10), SLATE);
    }
  },
  'paper-boat': (pen) => {
    if (pen.water === null) {
      return;
    }
    const drift = Math.round((pen.t % 14) * 0.7);
    const x = pen.water.x + drift;
    const y = pen.water.y + Math.round(Math.sin(pen.t * 1.8) * 0.6);
    pen.p(x, y - 1, 6, 1, CREAM);
    pen.p(x + 1, y, 4, 1, PAPER);
    pen.p(x + 2, y - 4, 2, 3, CREAM);
  },
  juggling: (pen) => {
    for (const [index, color] of [RUST, OCHRE, TEAL].entries()) {
      const arc = (pen.t * 1.1 + index / 3) % 1;
      pen.p(
        pen.hx - 4 + Math.round(arc * 9),
        pen.hy - 5 - Math.round(Math.sin(arc * Math.PI) * 12),
        2,
        2,
        color,
      );
    }
  },
} satisfies Readonly<Record<string, Drawing>>;
