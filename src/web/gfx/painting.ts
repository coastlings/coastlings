import type { Rgb, Surface } from './surface.ts';

export interface StrokeStyle {
  readonly alpha?: number;
  readonly softness?: number;
}

export interface PasteOptions {
  readonly alpha?: number;
  /**
  Zieht das Bild in der Breite auf so viele Welteinheiten.
  */
  readonly stretch?: number;
  /**
  Zeichnet nach links statt nach rechts.
  */
  readonly flip?: boolean;
  /**
  Neigt das Bild: die Oberkante rückt um so viele Welteinheiten nach rechts, der Fuß bleibt stehen.
  */
  readonly lean?: number;
}

/**
Wie weit eine Zeile eines geneigten Bildes mitgeht: der Fuß steht fest, die Krone schwingt am
weitesten. `height` ist 0 am Fuß und 1 an der Spitze.
*/
export function bendAt(height: number): number {
  return Math.max(0, Math.min(1, height)) ** 1.6;
}

/**
Eine Malfläche in voller Bildschirmauflösung. Anders als die Pixelfläche
der Figuren kennt sie weiche Ränder und Durchsicht: gemalt wird mit Tupfern,
Strichen und Verläufen, wie mit einem Pinsel.

Alle Angaben sind in Welteinheiten (die Welt ist 640 × 360 groß); die
Malfläche rechnet sie selbst in Bildpunkte um. So bleibt die Zeichnung
dieselbe, egal wie groß der Bildschirm ist — sie wird nur feiner.
*/
export class Painting {
  /**
  Größe in Welteinheiten.
  */
  readonly width: number;
  readonly height: number;
  /**
  Bildpunkte je Welteinheit.
  */
  readonly scale: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  /**
  RGBA, nicht vormultipliziert.
  */
  readonly data: Uint8ClampedArray;

  constructor(width: number, height: number, scale: number) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.pixelWidth = Math.ceil(width * scale);
    this.pixelHeight = Math.ceil(height * scale);
    this.data = new Uint8ClampedArray(this.pixelWidth * this.pixelHeight * 4);
  }

  /**
  Legt eine Farbe mit Deckkraft über einen Bildpunkt; der Untergrund darf durchsichtig sein.
  */
  #over(offset: number, color: Rgb, alpha: number): void {
    if (alpha <= 0) {
      return;
    }
    const data = this.data;
    const below = (data[offset + 3] ?? 0) / 255;
    const out = alpha + below * (1 - alpha);
    const keep = (below * (1 - alpha)) / out;
    const add = alpha / out;
    data[offset] = color[0] * add + (data[offset] ?? 0) * keep;
    data[offset + 1] = color[1] * add + (data[offset + 1] ?? 0) * keep;
    data[offset + 2] = color[2] * add + (data[offset + 2] ?? 0) * keep;
    data[offset + 3] = out * 255;
  }

  #overFrom(other: Painting, source: number, offset: number, alpha: number): void {
    const cover = ((other.data[source + 3] ?? 0) / 255) * alpha;
    if (cover <= 0) {
      return;
    }
    this.#over(
      offset,
      [other.data[source] ?? 0, other.data[source + 1] ?? 0, other.data[source + 2] ?? 0],
      cover,
    );
  }

  /**
  Ein Tupfer: eine Ellipse mit weichem Rand. `softness` 0 gibt eine harte
  Kante, 1 einen Schein, der von der Mitte an ausläuft.
  */
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    color: Rgb,
    alpha = 1,
    softness = 0.5,
  ): void {
    const k = this.scale;
    const cx = x * k;
    const cy = y * k;
    const rx = Math.max(0.6, radiusX * k);
    const ry = Math.max(0.6, radiusY * k);
    const left = Math.max(0, Math.floor(cx - rx));
    const right = Math.min(this.pixelWidth - 1, Math.ceil(cx + rx));
    const top = Math.max(0, Math.floor(cy - ry));
    const bottom = Math.min(this.pixelHeight - 1, Math.ceil(cy + ry));
    // Auch harte Kanten bekommen einen Bildpunkt Übergang, damit sie nicht treppen.
    const soft = Math.max(softness, 1.2 / Math.min(rx, ry));
    const solid = Math.max(0, 1 - soft);
    for (let py = top; py <= bottom; py += 1) {
      const dy = (py + 0.5 - cy) / ry;
      for (let px = left; px <= right; px += 1) {
        const dx = (px + 0.5 - cx) / rx;
        const distance = Math.hypot(dx, dy);
        if (distance >= 1) {
          continue;
        }
        let cover = 1;
        if (distance > solid) {
          const t = 1 - (distance - solid) / (1 - solid);
          cover = t * t * (3 - 2 * t);
        }
        this.#over((py * this.pixelWidth + px) * 4, color, alpha * cover);
      }
    }
  }

  dab(x: number, y: number, radius: number, color: Rgb, alpha = 1, softness = 0.5): void {
    this.ellipse(x, y, radius, radius, color, alpha, softness);
  }

  /**
  Ein Pinselstrich von einem Punkt zum anderen.
  */
  stroke(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    width: number,
    color: Rgb,
    style: StrokeStyle = {},
  ): void {
    const alpha = style.alpha ?? 1;
    const softness = style.softness ?? 0.4;
    const length = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.max(1, Math.ceil((length / Math.max(0.15, width)) * 3));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      this.dab(
        fromX + (toX - fromX) * t,
        fromY + (toY - fromY) * t,
        width / 2,
        color,
        alpha,
        softness,
      );
    }
  }

  /**
  Ein gefülltes Rechteck mit scharfen Kanten.
  */
  rect(x: number, y: number, width: number, height: number, color: Rgb, alpha = 1): void {
    const k = this.scale;
    const left = Math.max(0, Math.round(x * k));
    const right = Math.min(this.pixelWidth, Math.round((x + width) * k));
    const top = Math.max(0, Math.round(y * k));
    const bottom = Math.min(this.pixelHeight, Math.round((y + height) * k));
    for (let py = top; py < bottom; py += 1) {
      for (let px = left; px < right; px += 1) {
        this.#over((py * this.pixelWidth + px) * 4, color, alpha);
      }
    }
  }

  /**
  Ein gefülltes Vieleck, z. B. ein Dach.
  */
  poly(points: readonly (readonly [number, number])[], color: Rgb, alpha = 1): void {
    const k = this.scale;
    const scaled = points.map(([x, y]) => [x * k, y * k] as const);
    const heights = scaled.map(([, y]) => y);
    const top = Math.max(0, Math.floor(Math.min(...heights)));
    const bottom = Math.min(this.pixelHeight - 1, Math.ceil(Math.max(...heights)));
    for (let py = top; py <= bottom; py += 1) {
      const line = py + 0.5;
      const crossings: number[] = [];
      for (let index = 0; index < scaled.length; index += 1) {
        const from = scaled[index];
        const to = scaled[(index + 1) % scaled.length];
        if (from === undefined || to === undefined) {
          continue;
        }
        if (from[1] <= line !== to[1] <= line) {
          crossings.push(from[0] + ((line - from[1]) / (to[1] - from[1])) * (to[0] - from[0]));
        }
      }
      crossings.sort((first, second) => first - second);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        const from = Math.max(0, Math.round(crossings[pair] ?? 0));
        const to = Math.min(this.pixelWidth, Math.round(crossings[pair + 1] ?? 0));
        for (let px = from; px < to; px += 1) {
          this.#over((py * this.pixelWidth + px) * 4, color, alpha);
        }
      }
    }
  }

  /**
  Füllt Zeile für Zeile; die Funktion sagt für jeden Bildpunkt, welche Farbe er bekommt.
  */
  fill(shade: (x: number, y: number) => Rgb | null): void {
    const k = this.scale;
    for (let py = 0; py < this.pixelHeight; py += 1) {
      for (let px = 0; px < this.pixelWidth; px += 1) {
        const color = shade((px + 0.5) / k, (py + 0.5) / k);
        if (color === null) {
          continue;
        }
        const offset = (py * this.pixelWidth + px) * 4;
        this.data[offset] = color[0];
        this.data[offset + 1] = color[1];
        this.data[offset + 2] = color[2];
        this.data[offset + 3] = 255;
      }
    }
  }

  /**
  Weichzeichnen: nimmt den harten Formen die Schärfe, wie ein lasierender Pinsel.
  */
  blur(radius: number): void {
    const reach = Math.round(radius * this.scale);
    if (reach < 1) {
      return;
    }
    const { pixelWidth: width, pixelHeight: height, data } = this;
    // Mit vormultiplizierten Farben rechnen, sonst bluten dunkle Ränder ins Durchsichtige.
    const buffer = new Float32Array(data.length);
    for (let offset = 0; offset < data.length; offset += 4) {
      const alpha = (data[offset + 3] ?? 0) / 255;
      buffer[offset] = (data[offset] ?? 0) * alpha;
      buffer[offset + 1] = (data[offset + 1] ?? 0) * alpha;
      buffer[offset + 2] = (data[offset + 2] ?? 0) * alpha;
      buffer[offset + 3] = alpha * 255;
    }
    const pass = (
      source: Float32Array,
      target: Float32Array,
      count: number,
      stride: number,
      lines: number,
      lineStride: number,
    ): void => {
      const window = reach * 2 + 1;
      for (let line = 0; line < lines; line += 1) {
        const start = line * lineStride;
        for (let channel = 0; channel < 4; channel += 1) {
          let sum = 0;
          for (let index = -reach; index <= reach; index += 1) {
            sum += source[start + Math.min(count - 1, Math.max(0, index)) * stride + channel] ?? 0;
          }
          for (let index = 0; index < count; index += 1) {
            target[start + index * stride + channel] = sum / window;
            const leaving = Math.max(0, index - reach);
            const entering = Math.min(count - 1, index + reach + 1);
            sum +=
              (source[start + entering * stride + channel] ?? 0) -
              (source[start + leaving * stride + channel] ?? 0);
          }
        }
      }
    };
    const scratch = new Float32Array(data.length);
    pass(buffer, scratch, width, 4, height, width * 4);
    pass(scratch, buffer, height, width * 4, width, 4);
    for (let offset = 0; offset < data.length; offset += 4) {
      const alpha = (buffer[offset + 3] ?? 0) / 255;
      data[offset + 3] = alpha * 255;
      if (!(alpha > 0)) {
        continue;
      }

      data[offset] = (buffer[offset] ?? 0) / alpha;
      data[offset + 1] = (buffer[offset + 1] ?? 0) / alpha;
      data[offset + 2] = (buffer[offset + 2] ?? 0) / alpha;
    }
  }

  /**
  Färbt alles ein — der Farbstich der Tageszeit.
  */
  tint(tint: Rgb): void {
    if (tint[0] === 1 && tint[1] === 1 && tint[2] === 1) {
      return;
    }
    const data = this.data;
    for (let offset = 0; offset < data.length; offset += 4) {
      data[offset] = (data[offset] ?? 0) * tint[0];
      data[offset + 1] = (data[offset + 1] ?? 0) * tint[1];
      data[offset + 2] = (data[offset + 2] ?? 0) * tint[2];
    }
  }

  /**
  Dunkelt die Ränder leicht und kühl ab — das zieht den Blick in die Mitte.
  */
  vignette(strength: number): void {
    const { pixelWidth: width, pixelHeight: height, data } = this;
    for (let py = 0; py < height; py += 1) {
      const dy = (py - height / 2) / (height / 2);
      for (let px = 0; px < width; px += 1) {
        const dx = (px - width / 2) / (width / 2);
        const distance = Math.sqrt(dx * dx + dy * dy * 0.8);
        const dim = 1 - Math.max(0, distance - 0.6) * strength;
        const offset = (py * width + px) * 4;
        data[offset] = (data[offset] ?? 0) * dim;
        data[offset + 1] = (data[offset + 1] ?? 0) * dim;
        data[offset + 2] = (data[offset + 2] ?? 0) * (dim + (1 - dim) * 0.4);
      }
    }
  }

  /**
  Macht alles unterhalb einer Linie weich auslaufend durchsichtig (flache Wolkenunterseite).
  */
  fadeBelow(y: number, over: number): void {
    const start = y * this.scale;
    const span = Math.max(1, over * this.scale);
    for (let py = Math.max(0, Math.floor(start)); py < this.pixelHeight; py += 1) {
      const keep = Math.max(0, 1 - (py - start) / span);
      for (let px = 0; px < this.pixelWidth; px += 1) {
        const offset = (py * this.pixelWidth + px) * 4 + 3;
        this.data[offset] = (this.data[offset] ?? 0) * keep;
      }
    }
  }

  /**
  Legt eine andere Malfläche darüber. `x`/`y` ist ihre linke obere Ecke in
  Welteinheiten; `stretch` zieht sie in der Breite auf so viele Einheiten.
  */
  paste(other: Painting, x: number, y: number, options: PasteOptions = {}): void {
    const alpha = options.alpha ?? 1;
    const targetWidth =
      options.stretch === undefined ? other.pixelWidth : Math.round(options.stretch * this.scale);
    if (targetWidth < 1 || alpha <= 0) {
      return;
    }
    const left = Math.round(x * this.scale);
    const top = Math.round(y * this.scale);
    const direction = options.flip === true ? -1 : 1;
    const lean = (options.lean ?? 0) * this.scale;
    for (let row = 0; row < other.pixelHeight; row += 1) {
      const py = top + row;
      if (py < 0 || py >= this.pixelHeight) {
        continue;
      }
      const shift = Math.round(lean * bendAt(1 - row / other.pixelHeight));
      for (let column = 0; column < targetWidth; column += 1) {
        const px = left + shift + direction * column;
        if (px < 0 || px >= this.pixelWidth) {
          continue;
        }
        const sourceX = Math.min(
          other.pixelWidth - 1,
          Math.floor((column / targetWidth) * other.pixelWidth),
        );
        this.#overFrom(
          other,
          (row * other.pixelWidth + sourceX) * 4,
          (py * this.pixelWidth + px) * 4,
          alpha,
        );
      }
    }
  }

  /**
  Legt die Pixelfläche der Figuren darüber: jedes Pixel wird ein sauberes Quadrat.
  */
  pastePixels(surface: Surface): void {
    const factor = this.pixelWidth / surface.width;
    for (let py = 0; py < this.pixelHeight; py += 1) {
      const sourceY = Math.min(surface.height - 1, Math.floor(py / factor));
      for (let px = 0; px < this.pixelWidth; px += 1) {
        const source =
          (sourceY * surface.width + Math.min(surface.width - 1, Math.floor(px / factor))) * 4;
        const cover = (surface.data[source + 3] ?? 0) / 255;
        if (cover > 0) {
          this.#over(
            (py * this.pixelWidth + px) * 4,
            [
              surface.data[source] ?? 0,
              surface.data[source + 1] ?? 0,
              surface.data[source + 2] ?? 0,
            ],
            cover,
          );
        }
      }
    }
  }
}
