import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix } from '../gfx/surface.ts';

/**
Pinselarbeit: Flächen werden nicht ausgefüllt, sondern aus vielen kleinen,
weichen Tupfern aufgebaut — erst die dunklen, dann die mittleren, zuletzt
die Lichter. So entsteht ein gemalter Eindruck aus vielen Tupfern.
*/

export interface Blob {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/**
Von dunkel nach hell: Tiefe, Schatten, Mittelton, Licht, Glanzlicht.
*/
export type Tones = readonly [Rgb, Rgb, Rgb, Rgb, Rgb];

export const LEAF_TONES: Tones = [
  [26, 66, 62],
  [40, 98, 72],
  [74, 146, 80],
  [142, 196, 88],
  [222, 236, 128],
];

export interface FoliageOptions {
  /**
  Die Ballen, aus denen die Krone besteht.
  */
  readonly blobs: readonly Blob[];
  readonly tones: Tones;
  readonly random: () => number;
  /**
  Wie dicht getupft wird; 1 ist der Normalfall.
  */
  readonly density?: number;
  /**
  Wie groß die Tupfer sind; 1 ist der Normalfall.
  */
  readonly grain?: number;
}

/**
Malt Laub (oder Wolken): jeder Ballen bekommt Tupfer, deren Ton davon
abhängt, wie sehr die Stelle zur Sonne links oben zeigt. Die Lichter sitzen
auf den zugewandten Kuppen, die Tiefe darunter.
*/
export function paintFoliage(painting: Painting, options: FoliageOptions): void {
  const { blobs, tones, random } = options;
  const density = options.density ?? 1;
  const grain = options.grain ?? 1;
  // Erst eine geschlossene dunkle Unterlage, damit nichts durchscheint.
  for (const blob of blobs) {
    painting.dab(blob.x, blob.y + blob.radius * 0.06, blob.radius, tones[0], 1, 0.3);
  }
  for (const blob of blobs) {
    const count = Math.round(blob.radius * blob.radius * 0.75 * density);
    const dabs: { x: number; y: number; light: number }[] = [];
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * blob.radius * 0.94;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance * 0.92;
      // Licht von links oben; ein wenig Zufall, damit es nicht geleckt wirkt.
      const light = (-dx * 0.6 - dy * 0.8) / blob.radius + (random() - 0.5) * 0.55;
      dabs.push({ x: blob.x + dx, y: blob.y + dy, light });
    }
    dabs.sort((first, second) => first.light - second.light);
    for (const stroke of dabs) {
      let tone = 1;
      if (stroke.light > 0.64) {
        tone = 4;
      } else if (stroke.light > 0.3) {
        tone = 3;
      } else if (stroke.light > -0.12) {
        tone = 2;
      }
      const color = mix(
        tones[tone] ?? tones[2],
        tones[Math.max(0, tone - 1)] ?? tones[0],
        random() * 0.35,
      );
      const radius = (tone === 4 ? 0.7 + random() * 0.7 : 1 + random() * 1.5) * grain;
      painting.ellipse(stroke.x, stroke.y, radius * 1.15, radius * 0.85, color, 0.92, 0.45);
    }
  }
}
