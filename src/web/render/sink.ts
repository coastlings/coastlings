import type { Painting, PasteOptions } from '../gfx/painting.ts';
import type { Surface } from '../gfx/surface.ts';

/**
Wohin die Schichten gehen.
*/
export interface Sink {
  /**
  Ein gemaltes Bild; `x`/`y` ist seine linke obere Ecke in Welteinheiten.
  */
  readonly paint: (image: Painting, x: number, y: number, options?: PasteOptions) => void;
  /**
  Die Pixelfläche der Figuren, auf die ganze Welt vergrößert. Sie wird danach wiederverwendet.
  */
  readonly pixels: (surface: Surface) => void;
}
