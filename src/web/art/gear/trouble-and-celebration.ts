import { drawBroom } from './craft.ts';
import { drawMap } from './leisure.ts';
import type { Drawing } from './pen.ts';
import {
  CREAM,
  DARK,
  fire,
  flag,
  LAMP,
  LEAF,
  LEAF_LIGHT,
  note,
  OCHRE,
  PAPER,
  PLUM,
  RUST,
  SLATE,
  steam,
  STONE,
  STONE_DARK,
  TEAL,
  TEAL_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './pen.ts';

/**
Lager, Ärger und Feiern: Kochfeuer, Glocke, Gewirr, Scherben, Kuchen, Gitarre.
*/
export const TROUBLE_AND_CELEBRATION_DRAWINGS = {
  'stacked-crates': (pen) => {
    pen.q(11, -7, 8, 7, WOOD);
    pen.q(11, -7, 8, 1, WOOD_LIGHT);
    pen.q(14, -7, 1, 7, WOOD_DARK);
    pen.q(12, -14, 8, 7, WOOD_LIGHT);
    pen.q(12, -11, 8, 1, WOOD_DARK);
    pen.q(21, -6, 7, 6, WOOD);
    pen.q(21, -3, 7, 1, WOOD_DARK);
  },
  'cooking-fire': (pen) => {
    fire(pen, 11);
    pen.line(9, 0, 14, -15, SLATE);
    pen.line(19, 0, 14, -15, SLATE);
    pen.q(11, -12, 7, 4, SLATE);
    pen.q(11, -12, 7, 1, STONE);
    steam(pen, 14, -13);
  },
  kettle: (pen) => {
    pen.q(10, -5, 6, 5, STONE);
    pen.q(10, -5, 6, 1, '#b6bcb2');
    pen.q(16, -4, 2, 1, STONE);
    pen.q(11, -7, 4, 1, SLATE);
    steam(pen, 18, -5);
    pen.q(20, -3, 3, 3, CREAM);
  },
  handbell: (pen) => {
    const swing = Math.round(Math.sin(pen.t * 9));
    pen.p(pen.hx + 1, pen.hy - 2, 1, 2, WOOD_DARK);
    pen.p(pen.hx + swing, pen.hy - 6, 3, 4, OCHRE);
    pen.p(pen.hx - 1 + swing, pen.hy - 3, 5, 1, OCHRE);
    pen.p(pen.hx + 1 - swing, pen.hy - 2, 1, 1, SLATE);
    if (Math.floor(pen.t * 3) % 2 !== 0) {
      return;
    }

    pen.p(pen.hx + 5, pen.hy - 7, 1, 2, CREAM);
    pen.p(pen.hx + 7, pen.hy - 8, 1, 4, CREAM);
  },
  placard: (pen) => {
    pen.p(pen.hx + 1, pen.hy - 8, 1, 9, WOOD_DARK);
    pen.p(pen.hx - 4, pen.hy - 18, 11, 10, CREAM);
    pen.p(pen.hx - 1, pen.hy - 16, 5, 1, RUST);
    pen.p(pen.hx + 3, pen.hy - 15, 1, 2, RUST);
    pen.p(pen.hx + 1, pen.hy - 13, 2, 1, RUST);
    pen.p(pen.hx + 1, pen.hy - 12, 1, 1, RUST);
    pen.p(pen.hx + 1, pen.hy - 10, 1, 1, RUST);
  },
  'whistle-notes': (pen) => {
    for (let index = 0; index < 2; index += 1) {
      const rise = (pen.t * 0.6 + index / 2) % 1;
      note(pen, 8 + Math.round(rise * 8), pen.hy - 1 - Math.round(rise * 12), SLATE);
    }
  },
  'swinging-lantern': (pen) => {
    const swing = Math.round(Math.sin(pen.t * 4) * 2);
    pen.p(pen.hx + 1 + swing, pen.hy + 1, 3, 5, SLATE);
    pen.p(pen.hx + 2 + swing, pen.hy + 2, 1, 3, LAMP);
    pen.glow(pen.hx + 2 + swing, pen.hy + 3, 9, 0.4);
  },
  'waving-flag': (pen) => {
    pen.p(pen.hx + 1, pen.hy - 12, 1, 13, WOOD_DARK);
    flag(pen, pen.hx + 2, pen.hy - 12, false);
  },
  tangle: (pen) => {
    pen.q(10, -5, 6, 5, OCHRE);
    pen.q(11, -4, 1, 3, WOOD_DARK);
    pen.q(13, -5, 1, 2, WOOD_DARK);
    pen.q(14, -2, 2, 1, WOOD_DARK);
    pen.line(pen.hx + 1, pen.hy, 12, -5, OCHRE);
    pen.q(16, -1, 5, 1, OCHRE);
  },
  padlock: (pen) => {
    const rattle = Math.floor(pen.t * 6) % 2;
    pen.q(12 + rattle, -14, 5, 5, STONE);
    pen.q(13 + rattle, -17, 1, 3, SLATE);
    pen.q(15 + rattle, -17, 1, 3, SLATE);
    pen.q(13 + rattle, -18, 3, 1, SLATE);
    pen.q(14 + rattle, -12, 1, 2, DARK);
  },
  'fallen-log': (pen) => {
    pen.q(9, -6, 20, 6, WOOD);
    pen.q(9, -6, 20, 1, WOOD_LIGHT);
    pen.q(9, -6, 3, 6, WOOD_LIGHT);
    pen.q(10, -4, 1, 2, WOOD_DARK);
    pen.q(18, -9, 2, 3, WOOD_DARK);
    pen.q(22, -7, 4, 1, LEAF_LIGHT);
  },
  'puzzling-map': (pen) => {
    drawMap(pen);
    pen.p(1, -32, 4, 1, RUST);
    pen.p(4, -31, 1, 2, RUST);
    pen.p(2, -29, 2, 1, RUST);
    pen.p(2, -27, 1, 1, RUST);
  },
  shards: (pen) => {
    for (const [x, y] of [
      [10, -1],
      [13, 0],
      [16, -2],
      [19, 0],
      [22, -1],
    ] as const) {
      pen.q(x, y, 2, 1, CREAM);
      pen.q(x, y - 1, 1, 1, TEAL_LIGHT);
    }
    drawBroom(pen);
  },
  'rain-cloud': (pen) => {
    pen.q(-6, -40, 20, 5, STONE_DARK);
    pen.q(-3, -43, 12, 3, STONE_DARK);
    pen.q(-4, -39, 16, 2, STONE);
    for (let drop = 0; drop < 6; drop += 1) {
      const fall = (pen.t * 1.4 + drop * 0.17) % 1;
      pen.q(-4 + drop * 3, -34 + Math.round(fall * 30), 1, 2, TEAL_LIGHT);
    }
  },
  'leaky-bucket': (pen) => {
    pen.q(11, -7, 7, 7, STONE);
    pen.q(11, -7, 7, 1, '#b6bcb2');
    for (let jet = 0; jet < 3; jet += 1) {
      const spurt = (pen.t * 2 + jet / 3) % 1;
      pen.q(18 + Math.round(spurt * 4), -5 + jet + Math.round(spurt * spurt * 4), 1, 1, TEAL_LIGHT);
    }
    pen.q(16, 0, 10, 1, TEAL_LIGHT);
  },
  'spilled-apples': (pen) => {
    pen.q(10, -5, 7, 5, WOOD);
    pen.q(16, -6, 2, 6, WOOD_LIGHT);
    for (const [x, y] of [
      [19, -1],
      [22, 0],
      [25, -2],
      [21, -3],
      [28, 0],
    ] as const) {
      pen.q(x, y - 1, 2, 2, RUST);
      pen.q(x + 1, y - 2, 1, 1, LEAF);
    }
  },
  'smoking-fire': (pen) => {
    pen.q(10, -2, 9, 2, DARK);
    pen.q(11, -3, 3, 1, WOOD_DARK);
    pen.q(15, -3, 2, 1, RUST);
    for (let puff = 0; puff < 5; puff += 1) {
      const rise = (pen.t * 0.4 + puff / 5) % 1;
      const size = 1 + Math.round(rise * 2);
      pen.q(
        13 + Math.round(Math.sin(rise * 5 + puff) * 3),
        -5 - Math.round(rise * 22),
        size,
        size,
        rise > 0.6 ? '#b6bcb2' : STONE_DARK,
      );
    }
    pen.p(pen.hx, pen.hy - 1, 4, 4, STONE);
  },
  cake: (pen) => {
    pen.q(9, -1, 10, 1, CREAM);
    pen.q(10, -5, 8, 4, PAPER);
    pen.q(10, -5, 8, 1, CREAM);
    pen.q(10, -3, 8, 1, RUST);
    pen.q(13, -8, 1, 3, OCHRE);
    pen.q(13, -9 - (Math.floor(pen.t * 5) % 2), 1, 1, RUST);
    pen.p(pen.hx + 1, pen.hy, 4, 1, STONE);
  },
  confetti: (pen) => {
    const colors = [RUST, OCHRE, TEAL, PLUM, CREAM];
    for (let piece = 0; piece < 14; piece += 1) {
      const fall = (pen.t * 0.5 + piece * 0.071) % 1;
      const x = -12 + ((piece * 7) % 28) + Math.round(Math.sin(fall * 8 + piece) * 2);
      pen.q(x, -42 + Math.round(fall * 40), 1, 2, colors[piece % colors.length] ?? RUST);
    }
  },
  guitar: (pen) => {
    pen.p(pen.hx - 5, pen.hy - 2, 7, 5, WOOD);
    pen.p(pen.hx - 4, pen.hy - 3, 5, 1, WOOD);
    pen.p(pen.hx - 3, pen.hy - 1, 2, 2, DARK);
    pen.line(pen.hx + 2, pen.hy - 1, pen.hx + 9, pen.hy - 6, WOOD_DARK);
    pen.p(pen.hx + 9, pen.hy - 7, 2, 2, WOOD_LIGHT);
    for (let index = 0; index < 2; index += 1) {
      const rise = (pen.t * 0.5 + index / 2) % 1;
      note(pen, 10 + index * 5, pen.hy - 8 - Math.round(rise * 12), SLATE);
    }
  },
  'music-notes': (pen) => {
    for (let index = 0; index < 3; index += 1) {
      const rise = (pen.t * 0.5 + index / 3) % 1;
      note(pen, -9 + index * 9, -26 - Math.round(rise * 12), index === 1 ? RUST : SLATE);
    }
  },
  campfire: (pen) => {
    fire(pen, 12);
    for (let spark = 0; spark < 2; spark += 1) {
      const rise = (pen.t * 0.8 + spark / 2) % 1;
      pen.q(14 + spark * 2, -8 - Math.round(rise * 10), 1, 1, OCHRE);
    }
  },
} satisfies Readonly<Record<string, Drawing>>;
