import type { DayTime } from './day-time.ts';
import type { Area, Point } from './geometry.ts';

/**
Weltereignisse, wie Ablauf (`sim/happenings.ts`) und Zeichnungen (`art/happenings`) sie beide kennen.
*/

export type Where =
  'sky' | 'sea' | 'pond' | 'shore' | 'ground' | 'edge' | 'tree' | 'roof' | 'lamp' | 'everywhere';

export interface Happening {
  readonly id: string;
  readonly title: string;
  readonly where: Where;
  readonly when: readonly DayTime[];
  readonly seconds: number;
  /**
  Name der Zeichnung in `art/happenings`.
  */
  readonly drawing: string;
}

/**
Ein laufendes Ereignis mit seinen ausgewürfelten Werten.
*/
export interface Play {
  readonly happening: Happening;
  /**
  Von 0 (Beginn) bis 1 (Ende).
  */
  readonly progress: number;
  /**
  Sekunden seit Beginn; danach richten sich Flügelschlag und Schritte.
  */
  readonly elapsed: number;
  readonly direction: 1 | -1;
  /**
  Start und Ziel für alles, was sich fortbewegt.
  */
  readonly from: Point;
  readonly to: Point;
  /**
  Ein fester Punkt im Bild für alles, was an Ort und Stelle bleibt.
  */
  readonly at: Point;
  /**
  Zufallswert von 0 bis 1, aus dem die Zeichnung Kleinigkeiten ableitet.
  */
  readonly variant: number;
}

/**
Ein Punkt auf dem Weg von Start nach Ziel; `t` wird auf 0 bis 1 begrenzt.
*/
export function pointAlong(play: Play, t: number): Point {
  const clamped = Math.min(1, Math.max(0, t));
  return {
    x: play.from.x + (play.to.x - play.from.x) * clamped,
    y: play.from.y + (play.to.y - play.from.y) * clamped,
  };
}

export interface Backdrop {
  /**
  Höhe, in der Wolken und der Gleitschirm ziehen.
  */
  readonly cloudBand: { readonly top: number; readonly bottom: number };
  /**
  Offenes Meer zwischen Horizont und Küste, falls es eines gibt; dort ziehen Schiffe und springen Delfine.
  */
  readonly sea?: Area;
}
