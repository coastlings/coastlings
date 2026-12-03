import type { Rgb, Surface } from '../../gfx/surface.ts';
import { rgb, tinted } from '../../gfx/surface.ts';

export interface GearInput {
  readonly surface: Surface;
  /**
  Fußpunkt der Figur auf dem Bildschirm.
  */
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  /**
  Wie hoch die Füße über dem Boden sind (Bank, Turm).
  */
  readonly raise: number;
  /**
  Wo die Hand gerade ist, relativ zu den Füßen.
  */
  readonly handX: number;
  readonly handY: number;
  readonly seconds: number;
  readonly tint: Rgb;
  /**
  Wo das Wasser beginnt, in Bildschirmpunkten — nur an Uferplätzen.
  */
  readonly water?: { readonly x: number; readonly y: number };
}

export const WOOD = '#98734c';
export const WOOD_DARK = '#745b3e';
export const WOOD_LIGHT = '#b8946a';
export const CREAM = '#e6e0cb';
export const PAPER = '#d5c5a2';
export const RUST = '#ad5846';
export const TEAL = '#427775';
export const TEAL_LIGHT = '#6b9790';
export const SLATE = '#303c48';
export const LAMP = '#d6b063';
export const OCHRE = '#d8b46b';
export const STONE = '#8e9690';
export const STONE_DARK = '#6d7672';
export const LEAF = '#5f7049';
export const LEAF_LIGHT = '#7f8f5c';
export const PLUM = '#a18198';
export const DARK = '#283532';
export const GLINT = '#f0ecdf';

/**
Die Zeichenhilfen, die jedes Stück Zubehör bekommt.
*/
export interface Pen {
  /**
  Rechteck relativ zu den Füßen der Figur (sitzt oder hängt sie höher, wandert es mit).
  */
  readonly p: (x: number, y: number, w: number, h: number, color: string) => void;
  /**
  Rechteck relativ zum Boden unter der Figur.
  */
  readonly q: (x: number, y: number, w: number, h: number, color: string) => void;
  /**
  Linie relativ zu den Füßen.
  */
  readonly line: (x1: number, y1: number, x2: number, y2: number, color: string) => void;
  /**
  Rechteck an einer Bildschirmstelle, unabhängig von der Blickrichtung.
  */
  readonly at: (x: number, y: number, w: number, h: number, color: string) => void;
  /**
  Lichtschein relativ zu den Füßen.
  */
  readonly glow: (x: number, y: number, radius: number, strength: number) => void;
  readonly hx: number;
  readonly hy: number;
  readonly t: number;
  /**
  Das Wasser relativ zu den Füßen, falls die Figur am Ufer ist.
  */
  readonly water: { readonly x: number; readonly y: number } | null;
}

export function makePen(input: GearInput): Pen {
  const { surface, facing, tint } = input;
  const baseY = input.y - input.raise;
  const color = (hex: string): Rgb => tinted(rgb(hex), tint);
  const rect = (x: number, y: number, w: number, h: number, hex: string, floor: number): void => {
    const left = facing === 1 ? input.x + Math.round(x) : input.x - Math.round(x) - w + 1;
    surface.rect(left, floor + Math.round(y), w, h, color(hex));
  };
  return {
    p: (x, y, w, h, hex) => {
      rect(x, y, w, h, hex, baseY);
    },
    q: (x, y, w, h, hex) => {
      rect(x, y, w, h, hex, input.y);
    },
    line: (x1, y1, x2, y2, hex) => {
      surface.line(
        input.x + facing * x1,
        baseY + y1,
        input.x + facing * x2,
        baseY + y2,
        color(hex),
      );
    },
    at: (x, y, w, h, hex) => {
      surface.rect(Math.round(x), Math.round(y), w, h, color(hex));
    },
    glow: (x, y, radius, strength) => {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const distance = Math.hypot(dx, dy) / radius;
          if (distance < 1) {
            surface.glow(
              input.x + facing * x + dx,
              baseY + y + dy,
              rgb('#f3d9ac'),
              (1 - distance) ** 2 * strength,
            );
          }
        }
      }
    },
    hx: input.handX,
    hy: input.handY,
    t: input.seconds,
    water:
      input.water === undefined
        ? null
        : { x: (input.water.x - input.x) * facing, y: input.water.y - baseY },
  };
}

/**
Eine kleine Note, die aufsteigt.
*/
export function note(pen: Pen, x: number, y: number, color: string): void {
  pen.p(x + 1, y - 3, 1, 3, color);
  pen.p(x, y - 1, 2, 1, color);
}

export function fire(pen: Pen, x: number): void {
  pen.q(x - 1, -1, 9, 1, STONE_DARK);
  pen.q(x, -2, 7, 1, WOOD_DARK);
  const flicker = Math.floor(pen.t * 6) % 3;
  pen.q(x + 1, -5 - (flicker === 0 ? 1 : 0), 5, 3 + (flicker === 0 ? 1 : 0), RUST);
  pen.q(x + 2, -6 - flicker, 2, 3 + flicker, OCHRE);
  pen.q(x + 3, -4, 1, 2, GLINT);
  pen.glow(x + 3, -4, 9, 0.22);
}

export function steam(pen: Pen, x: number, y: number): void {
  for (let puff = 0; puff < 3; puff += 1) {
    const rise = (pen.t * 0.6 + puff / 3) % 1;
    pen.q(x + Math.round(Math.sin((rise + puff) * 6) * 1.5), y - Math.round(rise * 9), 1, 1, CREAM);
  }
}

export function flag(pen: Pen, x: number, y: number, isOnGround: boolean): void {
  const draw = isOnGround ? pen.q : pen.p;
  for (let column = 0; column < 8; column += 1) {
    const wave = Math.round(Math.sin(pen.t * 4 + column * 0.8));
    draw(x + column, y + wave, 1, 5, column % 4 < 2 ? RUST : CREAM);
  }
}

export type Drawing = (pen: Pen) => void;
