import type { Drawing, Pen } from './pen.ts';
import {
  CREAM,
  DARK,
  flag,
  LEAF,
  LEAF_LIGHT,
  OCHRE,
  PLUM,
  RUST,
  SLATE,
  STONE,
  STONE_DARK,
  TEAL_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './pen.ts';

export function drawBroom(pen: Pen): void {
  const sweep = Math.round(Math.sin(pen.t * 2.5) * 3);
  pen.line(pen.hx + 1, pen.hy - 5, 11 + sweep, -3, WOOD_DARK);
  pen.q(9 + sweep, -3, 5, 3, OCHRE);
  pen.q(9 + sweep, -1, 5, 1, WOOD_LIGHT);
  pen.q(16 + sweep, -1, 1, 1, '#a99a72');
}

/**
Garten und Handwerk: Gießkanne, Staffelei, Axt, Säge, Netz.
*/
export const CRAFT_DRAWINGS = {
  'plant-labels': (pen) => {
    for (let label = 0; label < 3; label += 1) {
      pen.q(9 + label * 5, -3, 1, 4, WOOD_DARK);
      pen.q(8 + label * 5, -6, 3, 3, CREAM);
    }
  },
  'watering-can': (pen) => {
    pen.p(pen.hx, pen.hy - 1, 5, 4, STONE);
    pen.p(pen.hx, pen.hy - 1, 5, 1, CREAM);
    pen.p(pen.hx + 5, pen.hy, 3, 1, STONE);
    for (let drop = 0; drop < 3; drop += 1) {
      const fall = (pen.t * 1.5 + drop / 3) % 1;
      pen.p(pen.hx + 8 + drop, pen.hy + 1 + Math.round(fall * 7), 1, 1, TEAL_LIGHT);
    }
  },
  paint: (pen) => {
    pen.q(11, -4, 5, 4, STONE);
    pen.q(11, -4, 5, 1, CREAM);
    const stroke = Math.round(Math.sin(pen.t * 3) * 2);
    pen.p(pen.hx + 2, pen.hy - 4 + stroke, 1, 4, WOOD_DARK);
    pen.p(pen.hx + 2, pen.hy - 6 + stroke, 2, 2, CREAM);
  },
  easel: (pen) => {
    pen.line(12, 0, 15, -19, WOOD_DARK);
    pen.line(19, 0, 16, -19, WOOD_DARK);
    pen.q(10, -19, 11, 10, WOOD);
    pen.q(11, -18, 9, 8, CREAM);
    const progress = Math.floor(pen.t / 3) % 5;
    if (progress > 0) {
      pen.q(11, -18, 9, 3, TEAL_LIGHT);
    }
    if (progress > 1) {
      pen.q(11, -13, 9, 3, LEAF_LIGHT);
    }
    if (progress > 2) {
      pen.q(17, -17, 2, 2, OCHRE);
    }
    if (progress > 3) {
      pen.q(13, -16, 2, 5, CREAM);
      pen.q(13, -17, 2, 1, RUST);
    }
    pen.p(pen.hx + 2, pen.hy - 1, 3, 1, WOOD_DARK);
  },
  whittling: (pen) => {
    pen.p(pen.hx - 1, pen.hy - 1, 5, 2, WOOD_LIGHT);
    pen.p(pen.hx + 3, pen.hy - 2, 2, 1, STONE);
    const fall = (pen.t * 1.2) % 1;
    pen.p(pen.hx + 4, pen.hy + 1 + Math.round(fall * 5), 1, 1, WOOD_LIGHT);
    pen.q(8, -1, 2, 1, WOOD_LIGHT);
    pen.q(12, 0, 1, 1, WOOD_LIGHT);
  },
  birdhouse: (pen) => {
    pen.q(10, -8, 8, 8, WOOD_LIGHT);
    pen.q(9, -11, 10, 3, RUST);
    pen.q(10, -12, 8, 1, RUST);
    pen.q(13, -6, 2, 2, DARK);
    pen.q(13, -3, 2, 1, WOOD_DARK);
    const strike = Math.floor(pen.t * 2.5) % 2;
    pen.p(pen.hx + 1, pen.hy - 4 + strike * 2, 1, 4, WOOD_DARK);
    pen.p(pen.hx, pen.hy - 5 + strike * 2, 3, 2, STONE);
  },
  knitting: (pen) => {
    pen.q(10, -3, 4, 3, RUST);
    pen.q(11, -3, 2, 1, '#ce7958');
    pen.line(pen.hx, pen.hy - 2, pen.hx + 4, pen.hy - 4, WOOD_LIGHT);
    pen.line(pen.hx + 4, pen.hy - 2, pen.hx, pen.hy - 4, WOOD_LIGHT);
    pen.p(pen.hx, pen.hy - 1, 4, 3 + (Math.floor(pen.t / 4) % 3), PLUM);
  },
  writing: (pen) => {
    pen.p(pen.hx - 2, pen.hy, 6, 2, CREAM);
    pen.p(pen.hx - 1, pen.hy, 2 + (Math.floor(pen.t * 1.5) % 3), 1, SLATE);
    pen.p(pen.hx + 2, pen.hy - 3, 1, 3, SLATE);
  },
  paving: (pen) => {
    const laid = 2 + (Math.floor(pen.t / 3) % 4);
    for (let slab = 0; slab < laid; slab += 1) {
      pen.q(8 + slab * 5, -1, 4, 2, STONE);
      pen.q(8 + slab * 5, -1, 4, 1, '#b6bcb2');
    }
  },
  sapling: (pen) => {
    pen.q(10, -1, 6, 2, WOOD_DARK);
    pen.q(13, -8, 1, 7, WOOD);
    pen.q(11, -10, 3, 2, LEAF_LIGHT);
    pen.q(14, -8, 2, 2, LEAF);
    pen.q(12, -7, 1, 1, LEAF_LIGHT);
    pen.line(18, 0, 21, -9, WOOD_DARK);
    pen.q(17, -1, 3, 2, STONE);
  },
  rake: (pen) => {
    const pull = Math.round(Math.sin(pen.t * 2) * 2);
    pen.line(pen.hx + 1, pen.hy - 2, 13 + pull, -1, WOOD_DARK);
    pen.q(11 + pull, -1, 6, 1, SLATE);
    for (let tooth = 0; tooth < 3; tooth += 1) {
      pen.q(11 + pull + tooth * 2, 0, 1, 1, SLATE);
    }
  },
  wreath: (pen) => {
    pen.p(pen.hx - 1, pen.hy - 5, 5, 1, LEAF);
    pen.p(pen.hx - 1, pen.hy - 1, 5, 1, LEAF_LIGHT);
    pen.p(pen.hx - 2, pen.hy - 4, 1, 3, LEAF_LIGHT);
    pen.p(pen.hx + 4, pen.hy - 4, 1, 3, LEAF);
    pen.p(pen.hx - 1, pen.hy - 5, 1, 1, RUST);
    pen.p(pen.hx + 3, pen.hy - 1, 1, 1, OCHRE);
  },
  axe: (pen) => {
    pen.p(pen.hx + 1, pen.hy - 6, 1, 7, WOOD_DARK);
    pen.p(pen.hx, pen.hy - 7, 4, 2, STONE);
    pen.q(10, -4, 7, 4, WOOD_LIGHT);
    pen.q(10, -4, 1, 4, WOOD_DARK);
    pen.q(13, -4, 1, 4, WOOD_DARK);
    pen.q(18, -2, 4, 2, WOOD);
    pen.q(19, -3, 3, 1, WOOD_LIGHT);
  },
  saw: (pen) => {
    pen.q(7, -8, 15, 2, WOOD_LIGHT);
    pen.line(9, 0, 11, -6, WOOD_DARK);
    pen.line(20, 0, 18, -6, WOOD_DARK);
    const stroke = Math.round(Math.sin(pen.t * 5) * 2);
    pen.p(pen.hx + stroke, pen.hy - 1, 7, 1, STONE);
    pen.p(pen.hx - 2 + stroke, pen.hy - 2, 2, 3, WOOD_DARK);
    pen.q(14, -5 + (Math.floor(pen.t * 4) % 4), 1, 1, WOOD_LIGHT);
  },
  wheelbarrow: (pen) => {
    pen.line(pen.hx, pen.hy, 10, -6, WOOD_DARK);
    pen.q(9, -9, 10, 5, RUST);
    pen.q(9, -9, 10, 1, '#ce7958');
    pen.q(10, -11, 7, 2, LEAF);
    pen.q(17, -4, 4, 4, SLATE);
    pen.q(18, -3, 2, 2, STONE);
    pen.q(10, -4, 1, 4, WOOD_DARK);
  },
  toolbox: (pen) => {
    pen.q(11, -5, 9, 5, RUST);
    pen.q(11, -5, 9, 1, '#ce7958');
    pen.q(13, -7, 5, 1, SLATE);
    pen.q(13, -7, 1, 2, SLATE);
    pen.q(17, -7, 1, 2, SLATE);
    const turn = Math.floor(pen.t * 2) % 2;
    pen.p(pen.hx + 1, pen.hy - 3 + turn, 1, 4, STONE);
    pen.p(pen.hx, pen.hy - 4 + turn, 3, 1, STONE);
  },
  net: (pen) => {
    for (let row = 0; row < 5; row += 1) {
      for (let column = 0; column < 9; column += 1) {
        if ((row + column) % 2 === 0) {
          pen.p(pen.hx - 3 + column, pen.hy + row, 1, 1, '#c8c3ad');
        }
      }
    }
    pen.p(pen.hx + 2, pen.hy - 2, 1, 2, WOOD_LIGHT);
  },
  broom: drawBroom,
  'carried-crate': (pen) => {
    pen.p(pen.hx - 3, pen.hy - 5, 8, 7, WOOD);
    pen.p(pen.hx - 3, pen.hy - 5, 8, 1, WOOD_LIGHT);
    pen.p(pen.hx - 3, pen.hy - 2, 8, 1, WOOD_DARK);
    pen.p(pen.hx, pen.hy - 5, 1, 7, WOOD_DARK);
  },
  rope: (pen) => {
    pen.q(10, -4, 7, 4, OCHRE);
    pen.q(10, -3, 7, 1, WOOD_DARK);
    pen.q(10, -1, 7, 1, WOOD_DARK);
    pen.q(12, -4, 3, 1, WOOD_LIGHT);
    pen.line(pen.hx + 1, pen.hy, 13, -4, OCHRE);
  },
  grindstone: (pen) => {
    pen.line(10, 0, 13, -6, WOOD_DARK);
    pen.line(18, 0, 15, -6, WOOD_DARK);
    pen.q(10, -12, 8, 8, STONE);
    pen.q(11, -11, 6, 6, STONE_DARK);
    pen.q(13 + (Math.floor(pen.t * 8) % 2), -9, 2, 2, STONE);
    for (let spark = 0; spark < 3; spark += 1) {
      const fly = (pen.t * 3 + spark / 3) % 1;
      pen.q(9 - Math.round(fly * 6), -11 - spark + Math.round(fly * 4), 1, 1, OCHRE);
    }
  },
  flagpole: (pen) => {
    pen.q(14, -40, 1, 40, SLATE);
    pen.q(13, -1, 3, 1, STONE_DARK);
    const hoisted = Math.min(1, (pen.t % 14) / 8);
    flag(pen, 15, -40 + Math.round((1 - hoisted) * 24), true);
    pen.line(pen.hx + 1, pen.hy, 14, -8 + pen.hy / 2, CREAM);
  },
} satisfies Readonly<Record<string, Drawing>>;
