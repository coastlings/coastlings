import type { Rgb, Surface } from '../gfx/surface.ts';

/**
Eine winzige Schrift, drei Pixel breit und fünf hoch — für die Namen unter den Figuren.
*/

const GLYPHS: Readonly<Record<string, string>> = {
  A: '.#.#.#####.##.#',
  B: '##.#.###.#.###.',
  C: '.###..#..#...##',
  D: '##.#.##.##.###.',
  E: '####..##.#..###',
  F: '####..##.#..#..',
  G: '.###..#.##.#.##',
  H: '#.##.#####.##.#',
  I: '###.#..#..#.###',
  J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#',
  L: '#..#..#..#..###',
  M: '#.########.##.#',
  N: '##.#.##.##.##.#',
  O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..',
  Q: '.#.#.##.#.#...#',
  R: '##.#.###.#.##.#',
  S: '.###...#...###.',
  T: '###.#..#..#..#.',
  U: '#.##.##.##.####',
  V: '#.##.##.##.#.#.',
  W: '#.##.########.#',
  X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.',
  Z: '###..#.#.#..###',
  '0': '####.##.##.####',
  '1': '.#.##..#..#.###',
  '2': '##...#.#.#..###',
  '3': '##...#.#...###.',
  '4': '#.##.####..#..#',
  '5': '####..##...###.',
  '6': '.###..####.####',
  '7': '###..#.#..#..#.',
  '8': '####.#####.####',
  '9': '####.####..###.',
  '-': '......###......',
  '.': '.............#.',
};

const FOLD: Readonly<Record<string, string>> = { Ä: 'A', Ö: 'O', Ü: 'U', ß: 'S' };

function normalise(text: string): string {
  return Array.from(text.toUpperCase(), (character) => FOLD[character] ?? character).join('');
}

export function textWidth(text: string): number {
  return Math.max(0, normalise(text).length * 4 - 1);
}

/**
Schreibt Text; `x`/`y` ist die linke obere Ecke. Unbekannte Zeichen werden zur Lücke.
*/
export function drawText(surface: Surface, text: string, x: number, y: number, color: Rgb): void {
  let index = -1;
  for (const character of normalise(text)) {
    index += 1;
    const glyph = GLYPHS[character];
    if (glyph === undefined) {
      continue;
    }
    for (let pixel = 0; pixel < 15; pixel += 1) {
      if (glyph[pixel] === '#') {
        surface.set(x + index * 4 + (pixel % 3), y + Math.floor(pixel / 3), color);
      }
    }
  }
}
