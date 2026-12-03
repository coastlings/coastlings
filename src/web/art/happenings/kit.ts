import { createRandom } from '../../../protocol/names.ts';
import type { Rgb, Sprite, Surface } from '../../gfx/surface.ts';
import { rgb, spriteFromText, tinted } from '../../gfx/surface.ts';
import type { Backdrop, Play } from '../../model/happening.ts';
import type { Theme } from '../themes.ts';

/**
Werkzeug für die Weltereignisse: kleine Bildchen aus Textzeilen, Vögel mit
Flügelschlag, Rümpfe, Ringe und Kielwasser. Alles zeichnet auf die
Pixelfläche über der gemalten Welt und nimmt den Farbstich der Tageszeit an.
*/

export interface HappeningFrame {
  readonly surface: Surface;
  readonly play: Play;
  readonly scene: Backdrop;
  readonly theme: Theme;
}

type HappeningDraw = (frame: HappeningFrame) => void;

/**
Ein Ereignis zeichnet in eine oder mehrere Schichten: hinter dem Land (Himmel
und Meer), zwischen den Dingen nach Tiefe sortiert, oder über allem.
*/
export interface HappeningArt {
  readonly behind?: HappeningDraw;
  readonly amid?: HappeningDraw;
  readonly over?: HappeningDraw;
}

export function ink(frame: HappeningFrame, hex: string): Rgb {
  return tinted(rgb(hex), frame.theme.tint);
}

/**
Ein Bildchen aus einem mehrzeiligen Text; Punkte bleiben durchsichtig.
*/
export function pic(text: string, palette: Readonly<Record<string, string>>): Sprite {
  const rows = text
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row.length > 0);
  const colors = Object.fromEntries(
    Object.entries(palette).map(([key, hex]) => [key, rgb(hex)] as const),
  );
  return spriteFromText(rows, colors);
}

/**
Setzt ein Bildchen mit dem Fußpunkt unten in der Mitte; es schaut nach rechts, gespiegelt nach links.
*/
export function stamp(
  frame: HappeningFrame,
  sprite: Sprite | undefined,
  x: number,
  y: number,
  facing: 1 | -1 = 1,
): void {
  if (sprite === undefined) {
    return;
  }
  frame.surface.blit(
    sprite,
    Math.round(x) - Math.floor(sprite.width / 2),
    Math.round(y) - sprite.height + 1,
    { flip: facing === -1, tint: frame.theme.tint },
  );
}

/**
Welches Bild einer Folge gerade dran ist, bei `rate` Bildern je Sekunde.
*/
export function beat(play: Play, rate: number, count: number): number {
  return Math.floor(play.elapsed * rate) % count;
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/**
Weich ein- und ausblenden: am Anfang und Ende je `edge` des Ablaufs.
*/
export function fade(progress: number, edge = 0.12): number {
  return Math.max(0, Math.min(1, progress / edge, (1 - progress) / edge));
}

/**
Der Zeitabschnitt `start`–`end` des Ablaufs, umgerechnet auf 0 bis 1.
*/
export function phase(progress: number, start: number, end: number): number {
  return Math.max(0, Math.min(1, (progress - start) / (end - start)));
}

/**
Würfel, der für denselben Durchgang immer dieselben Werte liefert.
*/
export function dice(play: Play, salt = 0): () => number {
  return createRandom(Math.floor(play.variant * 1_000_000) + salt * 7919);
}

/**
Ein Vogel von vorn oder hinten in der Ferne: Körper und zwei Flügel, die auf- und abschlagen.
*/
export function flapBird(
  surface: Surface,
  x: number,
  y: number,
  span: number,
  isUp: boolean,
  color: Rgb,
): void {
  const left = Math.round(x);
  const top = Math.round(y);
  surface.rect(left - 1, top, 2, 1, color);
  for (let reach = 1; reach <= span; reach += 1) {
    const lift = isUp ? -Math.ceil(reach / 2) : Math.floor(reach / span);
    surface.set(left - 1 - reach, top + lift, color);
    surface.set(left + reach, top + lift, color);
  }
}

/**
Ein Bootsrumpf von der Seite: oben breit, unten schmal, darunter ein Strich Wasserlinie.
*/
export function hull(
  surface: Surface,
  x: number,
  y: number,
  length: number,
  colors: { readonly side: Rgb; readonly keel: Rgb; readonly rim?: Rgb },
): void {
  const left = Math.round(x - length / 2);
  const top = Math.round(y);
  surface.rect(left, top, length, 1, colors.rim ?? colors.side);
  surface.rect(left + 1, top + 1, length - 2, 1, colors.side);
  surface.rect(left + 2, top + 2, length - 4, 1, colors.keel);
}

/**
Ein flacher Ring auf dem Wasser, der sich ausbreitet und dabei verblasst.
*/
export function ripple(
  surface: Surface,
  x: number,
  y: number,
  radius: number,
  color: Rgb,
  alpha: number,
): void {
  const steps = Math.max(8, Math.round(radius * 5));
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    surface.blend(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.35, color, alpha);
  }
}

/**
Kielwasser: zwei auseinanderlaufende helle Linien hinter einem Schwimmer.
*/
export function wake(
  surface: Surface,
  x: number,
  y: number,
  facing: 1 | -1,
  length: number,
  color: Rgb,
): void {
  for (let back = 1; back <= length; back += 1) {
    const alpha = 0.7 * (1 - back / (length + 1));
    const spread = Math.round(back * 0.35);
    surface.blend(x - facing * back, y - spread, color, alpha);
    surface.blend(x - facing * back, y + spread, color, alpha);
  }
}

/**
Ein weicher, runder Tupfer — für Rauch, Nebel und Dunst.
*/
export function puff(
  surface: Surface,
  x: number,
  y: number,
  radius: number,
  color: Rgb,
  alpha: number,
): void {
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const distance = Math.hypot(dx, dy) / (radius + 0.5);
      if (distance < 1) {
        surface.blend(x + dx, y + dy, color, alpha * (1 - distance * distance));
      }
    }
  }
}

/**
Ein Lichtpunkt mit zartem Schein darum.
*/
export function shine(surface: Surface, x: number, y: number, color: Rgb, strength: number): void {
  surface.glow(x, y, color, strength);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    surface.glow(x + dx, y + dy, color, strength * 0.35);
  }
}

/**
Wie `stamp`, aber durchscheinend: für alles, was aus dem Wasser auftaucht oder darin versinkt.
*/
export function stampFaded(
  frame: HappeningFrame,
  sprite: Sprite | undefined,
  x: number,
  y: number,
  alpha: number,
  facing: 1 | -1 = 1,
): void {
  if (sprite === undefined || alpha <= 0) {
    return;
  }
  const left = Math.round(x) - Math.floor(sprite.width / 2);
  const top = Math.round(y) - sprite.height + 1;
  for (let row = 0; row < sprite.height; row += 1) {
    for (let column = 0; column < sprite.width; column += 1) {
      const offset = (row * sprite.width + column) * 4;
      if ((sprite.pixels[offset + 3] ?? 0) === 0) {
        continue;
      }
      const color: Rgb = [
        sprite.pixels[offset] ?? 0,
        sprite.pixels[offset + 1] ?? 0,
        sprite.pixels[offset + 2] ?? 0,
      ];
      const targetX = left + (facing === -1 ? sprite.width - 1 - column : column);
      frame.surface.blend(targetX, top + row, tinted(color, frame.theme.tint), alpha);
    }
  }
}

/**
Das Glitzern des Wassers zur Tageszeit, für Spritzer, Ringe und Kielwasser.
*/
export function foam(frame: HappeningFrame): Rgb {
  return frame.theme.waterGlint;
}

/**
Fortschritt auf dem Weg mit einer Rast: zwischen `rest` und `resume` bleibt das Tier stehen.
*/
export function withRest(progress: number, rest: number, resume: number): number {
  const pause = resume - rest;
  const moved = progress < rest ? progress : progress < resume ? rest : progress - pause;
  return moved / (1 - pause);
}

/**
Ein Läufer auf seinem Weg über die Wiese: Ort, Blickrichtung und welches Laufbild dran ist.
*/
export function stride(
  frame: HappeningFrame,
  t: number,
  pace: number,
): { readonly x: number; readonly y: number; readonly step: number } {
  const { play } = frame;
  const x = lerp(play.from.x, play.to.x, Math.min(1, Math.max(0, t)));
  const y = lerp(play.from.y, play.to.y, Math.min(1, Math.max(0, t)));
  const travelled = Math.abs(play.to.x - play.from.x) * t;
  return { x, y, step: Math.floor(travelled / pace) % 2 };
}
