import type { Drawing, Pen } from './pen.ts';
import {
  CREAM,
  DARK,
  GLINT,
  LEAF,
  LEAF_LIGHT,
  OCHRE,
  PAPER,
  PLUM,
  RUST,
  SLATE,
  STONE,
  STONE_DARK,
  TEAL,
  TEAL_LIGHT,
  WOOD_DARK,
} from './pen.ts';

export function drawMap(pen: Pen): void {
  pen.p(pen.hx - 2, pen.hy - 5, 9, 6, PAPER);
  pen.p(pen.hx - 1, pen.hy - 4, 3, 2, TEAL_LIGHT);
  pen.p(pen.hx + 3, pen.hy - 2, 2, 2, LEAF_LIGHT);
  pen.p(pen.hx + 1, pen.hy - 3, 1, 1, RUST);
  pen.p(pen.hx + 4, pen.hy - 4, 1, 1, RUST);
}

/**
Spiel und Lesen: Steine hüpfen lassen, Drachen, Bücher, Karten.
*/
export const LEISURE_DRAWINGS = {
  'skipping-stones': (pen) => {
    if (pen.water === null) {
      return;
    }
    const phase = pen.t % 3.2;
    for (let hop = 0; hop < 3; hop += 1) {
      if (phase > 0.9 + hop * 0.45 && phase < 1.7 + hop * 0.45) {
        pen.p(pen.water.x + hop * 5, pen.water.y - hop, 3, 1, GLINT);
      }
    }
  },
  dog: (pen) => {
    pen.q(9, -6, 6, 6, '#9d7751');
    pen.q(13, -10, 5, 5, '#aa7f56');
    pen.q(13, -10, 2, 3, '#654c39');
    pen.q(17, -8, 1, 1, DARK);
    pen.q(7, pen.t % 0.8 < 0.4 ? -7 : -5, 2, 2, '#9d7751');
  },
  bouquet: (pen) => {
    pen.p(pen.hx, pen.hy - 2, 1, 3, LEAF);
    pen.p(pen.hx - 1, pen.hy - 4, 1, 2, RUST);
    pen.p(pen.hx, pen.hy - 5, 1, 2, OCHRE);
    pen.p(pen.hx + 1, pen.hy - 4, 1, 2, PLUM);
  },
  kite: (pen) => {
    const x = 26 + Math.round(Math.sin(pen.t * 0.7) * 4);
    const y = -66 + Math.round(Math.cos(pen.t * 0.9) * 3);
    pen.line(pen.hx, pen.hy, x + 3, y + 8, CREAM);
    for (let row = 0; row < 9; row += 1) {
      const half = row < 4 ? row : 8 - row;
      pen.p(x + 3 - half, y + row, half + 1, 1, RUST);
      pen.p(x + 4, y + row, half, 1, OCHRE);
    }
    for (let knot = 0; knot < 4; knot += 1) {
      pen.p(x + 3 + (knot % 2), y + 10 + knot * 3, 1, 2, knot % 2 === 0 ? TEAL : CREAM);
    }
  },
  ball: (pen) => {
    const height = Math.round(Math.abs(Math.sin(pen.t * 3)) * 11);
    pen.q(11, -4 - height, 4, 4, RUST);
    pen.q(11, -3 - height, 4, 1, CREAM);
  },
  bubbles: (pen) => {
    for (let bubble = 0; bubble < 5; bubble += 1) {
      const rise = (pen.t * 0.35 + bubble * 0.2) % 1;
      const x = pen.hx + 3 + bubble * 2 + Math.round(Math.sin(rise * 7 + bubble) * 2);
      pen.p(x, pen.hy - 2 - Math.round(rise * 20), 2, 2, TEAL_LIGHT);
      pen.p(x, pen.hy - 2 - Math.round(rise * 20), 1, 1, GLINT);
    }
  },
  birds: (pen) => {
    for (let bird = 0; bird < 3; bird += 1) {
      const isPecking = Math.floor(pen.t * 2 + bird) % 2 === 0;
      pen.q(10 + bird * 6, -3, 3, 2, bird === 1 ? STONE : SLATE);
      pen.q(13 + bird * 6, isPecking ? -2 : -4, 1, 1, OCHRE);
      pen.q(12 + bird * 6, isPecking ? -3 : -4, 1, 1, CREAM);
    }
  },
  notebook: (pen) => {
    pen.p(pen.hx - 2, pen.hy - 1, 5, 3, CREAM);
    pen.p(pen.hx - 1, pen.hy, 3, 1, SLATE);
    pen.p(pen.hx + 2, pen.hy - 3 + (Math.floor(pen.t * 3) % 2), 1, 3, OCHRE);
  },
  'sand-drawing': (pen) => {
    pen.line(pen.hx + 1, pen.hy, 12, -1, WOOD_DARK);
    const strokes = 2 + (Math.floor(pen.t / 2) % 6);
    for (let stroke = 0; stroke < strokes; stroke += 1) {
      pen.q(
        11 + Math.round(Math.cos(stroke * 1.1) * 4),
        1 + Math.round(Math.sin(stroke * 1.1) * 1.5),
        2,
        1,
        '#a99a72',
      );
    }
  },
  pebbles: (pen) => {
    const count = 1 + (Math.floor(pen.t / 2.5) % 4);
    for (let stone = 0; stone < count; stone += 1) {
      pen.q(9 + stone, -2 - stone * 2, 6 - stone * 2 + 1, 2, stone % 2 === 0 ? STONE : STONE_DARK);
    }
  },
  coin: (pen) => {
    const phase = (pen.t % 1.6) / 1.6;
    const y = pen.hy - 3 - Math.round(Math.sin(phase * Math.PI) * 13);
    const isEdgeOn = Math.floor(pen.t * 10) % 2 === 0;
    pen.p(pen.hx + (isEdgeOn ? 1 : 0), y, isEdgeOn ? 1 : 2, 2, OCHRE);
  },
  'grass-blade': (pen) => {
    pen.p(5, pen.hy - 9, 4, 1, LEAF_LIGHT);
  },
  book: (pen) => {
    pen.p(pen.hx - 2, pen.hy - 3, 6, 4, TEAL);
    pen.p(pen.hx - 1, pen.hy - 2, 4, 2, CREAM);
    pen.p(pen.hx + 1, pen.hy - 3, 1, 4, SLATE);
  },
  newspaper: (pen) => {
    pen.p(pen.hx - 3, pen.hy - 6, 8, 7, CREAM);
    pen.p(pen.hx - 2, pen.hy - 5, 6, 1, SLATE);
    pen.p(pen.hx - 2, pen.hy - 3, 3, 1, STONE);
    pen.p(pen.hx - 2, pen.hy - 1, 5, 1, STONE);
    pen.p(pen.hx + 2, pen.hy - 3, 2, 2, STONE_DARK);
  },
  map: drawMap,
  notice: (pen) => {
    pen.q(9, -22, 10, 9, WOOD_DARK);
    pen.q(10, -21, 8, 7, CREAM);
    pen.q(11, -20, 6, 1, SLATE);
    pen.q(11, -18, 4, 1, STONE);
    pen.q(11, -16, 5, 1, STONE);
  },
  letter: (pen) => {
    pen.p(pen.hx - 1, pen.hy - 3, 5, 4, CREAM);
    pen.p(pen.hx, pen.hy - 2, 3, 1, STONE);
    pen.p(pen.hx + 1, pen.hy, 1, 1, RUST);
  },
  tome: (pen) => {
    pen.q(8, -4, 10, 4, RUST);
    pen.q(9, -5, 8, 2, CREAM);
    pen.q(13, -5, 1, 2, STONE);
    pen.q(10 + (Math.floor(pen.t / 3) % 3), -5, 1, 1, SLATE);
  },
  blueprint: (pen) => {
    pen.q(7, -3, 14, 4, TEAL_LIGHT);
    pen.q(8, -2, 5, 1, CREAM);
    pen.q(14, -2, 1, 2, CREAM);
    pen.q(16, -3, 3, 3, CREAM);
    pen.q(6, -3, 1, 4, PAPER);
    pen.q(21, -3, 1, 4, PAPER);
  },
} satisfies Readonly<Record<string, Drawing>>;
