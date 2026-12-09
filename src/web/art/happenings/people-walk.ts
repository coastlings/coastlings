import type { Rgb, Sprite } from '../../gfx/surface.ts';
import type { HappeningFrame } from './kit.ts';
import { beat, lerp, pic } from './kit.ts';

/**
Werkzeug für Passanten am Rand der Wiese. Sie sind mit gut zwölf Pixeln
deutlich kleiner als die Figuren der Agenten, damit niemand sie verwechselt.
*/

const LEGS = [
  `
  .ppp.
  .p.p.
  p...p
  k...k
  `,
  `
  .ppp.
  ..p..
  ..p..
  ..kk.
  `,
];

const STAND = `
  .ppp.
  .p.p.
  .p.p.
  .k.k.
  `;

function rows(text: string, shift: number): string[] {
  return text
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row.length > 0)
    .map((row) => '.'.repeat(shift) + row);
}

/**
Ein Passant aus Oberkörper und Beinen: zwei Schrittbilder und ein Bild im Stehen.
`shift` rückt die Beine unter den Körper, wenn links noch etwas getragen wird.
*/
export function walker(
  top: string,
  palette: Readonly<Record<string, string>>,
  shift = 0,
): readonly Sprite[] {
  const upper = rows(top, 0);
  return [...LEGS, STAND].map((legs) =>
    pic([...upper, ...rows(legs, shift)].join('\n'), { k: '#2a2420', ...palette }),
  );
}

/**
Ort auf dem Weg am Zaun. Der Weg ist `span` Pixel lang und liegt mittig um den
gewürfelten Abschnitt, damit die Mitte des Ablaufs nie hinter einem Baum liegt.
*/
export function along(
  frame: HappeningFrame,
  t: number,
  span: number,
): { readonly x: number; readonly y: number } {
  const { play } = frame;
  const middle = (play.from.x + play.to.x) / 2;
  return {
    x: middle + play.direction * (t - 0.5) * span,
    y: lerp(play.from.y, play.to.y, t),
  };
}

/**
Welches Bild gerade dran ist: zwei Schritte im Wechsel oder still stehen.
*/
export function gait(frame: HappeningFrame, isMoving: boolean, rate = 2.5): number {
  return isMoving ? beat(frame.play, rate, 2) : 2;
}

/**
Ob der Fortschritt gerade in einer Rast liegt.
*/
export function isResting(progress: number, rest: number, resume: number): boolean {
  return progress >= rest && progress < resume;
}

/**
Ein dünner Strich ohne Lücken, für Leine, Stock, Stange und Drachenschnur.
`sag` lässt ihn in der Mitte durchhängen.
*/
export function stroke(
  frame: HappeningFrame,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  color: Rgb,
  alpha: number,
  sag = 0,
): void {
  const length = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  const steps = Math.max(1, Math.ceil(length));
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    frame.surface.blend(
      lerp(from.x, to.x, share),
      lerp(from.y, to.y, share) + Math.sin(share * Math.PI) * sag,
      color,
      alpha,
    );
  }
}
