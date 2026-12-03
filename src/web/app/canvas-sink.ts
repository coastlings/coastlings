import type { Painting } from '../gfx/painting.ts';
import { bendAt } from '../gfx/painting.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import type { Sink } from '../render/stage.ts';

/**
Gemalte Bilder werden einmal in ein eigenes Canvas gelegt und von dort schnell gezeichnet.
*/
function cachedCanvas(): (image: Painting) => HTMLCanvasElement {
  const painted = new WeakMap<Painting, HTMLCanvasElement>();
  return (image) => {
    let ready = painted.get(image);
    if (ready === undefined) {
      ready = document.createElement('canvas');
      ready.width = image.pixelWidth;
      ready.height = image.pixelHeight;
      const pixels = new ImageData(image.pixelWidth, image.pixelHeight);
      pixels.data.set(image.data);
      ready.getContext('2d')?.putImageData(pixels, 0, 0);
      painted.set(image, ready);
    }
    return ready;
  };
}

const BANDS = 18;

/**
Ein geneigtes Bild in waagerechten Streifen: jeder Streifen rückt ein Stück weiter als der darunter.
*/
function drawLeaning(
  context: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  left: number,
  top: number,
  lean: number,
): void {
  const band = Math.ceil(source.height / BANDS);
  for (let row = 0; row < source.height; row += band) {
    const shift = Math.round(lean * bendAt(1 - (row + band / 2) / source.height));
    context.drawImage(
      source,
      0,
      row,
      source.width,
      band,
      left + shift,
      top + row,
      source.width,
      band,
    );
  }
}

export function createCanvasSink(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  scaleOf: () => number,
): Sink {
  const canvasFor = cachedCanvas();
  const figures = document.createElement('canvas');
  figures.width = STAGE_WIDTH;
  figures.height = STAGE_HEIGHT;
  const figureContext = figures.getContext('2d');
  const figurePixels = new ImageData(STAGE_WIDTH, STAGE_HEIGHT);
  return {
    paint(image, x, y, options = {}): void {
      const scale = scaleOf();
      const source = canvasFor(image);
      const width =
        options.stretch === undefined ? source.width : Math.round(options.stretch * scale);
      const left = Math.round(x * scale);
      context.globalAlpha = options.alpha ?? 1;
      context.imageSmoothingEnabled = true;
      if (options.lean !== undefined && options.lean !== 0) {
        drawLeaning(context, source, left, Math.round(y * scale), options.lean * scale);
      } else if (options.flip === true) {
        context.save();
        context.translate(left, 0);
        context.scale(-1, 1);
        context.drawImage(source, 0, Math.round(y * scale), width, source.height);
        context.restore();
      } else {
        context.drawImage(source, left, Math.round(y * scale), width, source.height);
      }
      context.globalAlpha = 1;
    },
    pixels(surface): void {
      // Die Figuren bleiben Pixel: ungeglättet vergrößert, jedes Pixel ein sauberes Quadrat.
      figurePixels.data.set(surface.data);
      figureContext?.putImageData(figurePixels, 0, 0);
      context.imageSmoothingEnabled = false;
      context.drawImage(figures, 0, 0, canvas.width, canvas.height);
    },
  };
}
