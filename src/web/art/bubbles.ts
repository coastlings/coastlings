import type { Rgb, Sprite } from '../gfx/surface.ts';
import { rgb, spriteFromText } from '../gfx/surface.ts';

/**
Die Sprechblasen über den Köpfen: ein kleines Zeichen sagt, was die Figur
gerade tut. Der Zustand hängt nie allein an einer Farbe — jedes Zeichen hat
seine eigene Form.
*/

export type BubbleKind =
  | 'thinking1'
  | 'thinking2'
  | 'thinking3'
  | 'waiting'
  | 'blocked'
  | 'error'
  | 'done'
  | 'asleep'
  | 'read'
  | 'edit'
  | 'shell'
  | 'search'
  | 'web'
  | 'other';

/*
Farben aus dem Gewand der Figuren: Rost für „warte auf dich“, Petrol, Oliv, Ocker.
*/
const COLORS: Readonly<Record<string, Rgb>> = {
  o: rgb('#6d7672'),
  w: rgb('#f0ecdf'),
  i: rgb('#303c48'),
  r: rgb('#ad5846'),
  y: rgb('#c69a4d'),
  g: rgb('#687253'),
  b: rgb('#427775'),
};

const FRAME = [
  '..ooooooo..',
  '.owwwwwwwo.',
  'owwwwwwwwwo',
  'owwwwwwwwwo',
  'owwwwwwwwwo',
  'owwwwwwwwwo',
  'owwwwwwwwwo',
  '.owwwwwwwo.',
  '..ooowooo..',
  '....owo....',
  '.....o.....',
];

/**
Sieben mal fünf Pixel, mittig in die Blase gesetzt.
*/
const ICONS: Readonly<Record<BubbleKind, readonly string[]>> = {
  thinking1: ['.......', '.......', '.i.....', '.......', '.......'],
  thinking2: ['.......', '.......', '.i.i...', '.......', '.......'],
  thinking3: ['.......', '.......', '.i.i.i.', '.......', '.......'],
  waiting: ['...r...', '...r...', '...r...', '.......', '...r...'],
  blocked: ['..y.y..', '..y.y..', '..y.y..', '..y.y..', '..y.y..'],
  error: ['.r...r.', '..r.r..', '...r...', '..r.r..', '.r...r.'],
  done: ['......g', '.....g.', 'g...g..', '.g.g...', '..g....'],
  asleep: ['.bbbbb.', '....b..', '...b...', '..b....', '.bbbbb.'],
  read: ['.bb.bb.', 'bwwbwwb', 'bwwbwwb', 'bwwbwwb', '.bb.bb.'],
  edit: ['.....yy', '....yy.', '...yy..', '..iy...', '.i.....'],
  shell: ['.i.....', '..i....', '...i...', '..i....', '.i..iii'],
  search: ['.iii...', 'i...i..', 'i...i..', '.iiii..', '.....i.'],
  web: ['.bbbbb.', 'b.b.b.b', 'bbbbbbb', 'b.b.b.b', '.bbbbb.'],
  other: ['...i...', '.i.i.i.', '..iii..', '.i.i.i.', '...i...'],
};

function compose(icon: readonly string[]): Sprite {
  const rows = FRAME.map((row, y) => {
    const iconRow = icon[y - 2];
    if (iconRow === undefined) {
      return row;
    }
    return Array.from(row, (character, x) => {
      const mark = iconRow[x - 2];
      return mark === undefined || mark === '.' ? character : mark;
    }).join('');
  });
  return spriteFromText(rows, COLORS);
}

export type Bubbles = Readonly<Record<BubbleKind, Sprite>>;

export function buildBubbles(): Bubbles {
  const entries = Object.entries(ICONS).map(([kind, icon]) => [kind, compose(icon)] as const);
  return Object.fromEntries(entries) as Record<BubbleKind, Sprite>;
}
