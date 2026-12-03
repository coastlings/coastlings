/**
Eine kleine Pixelfläche im Speicher. Die ganze Szene wird hier Pixel für
Pixel zusammengesetzt und erst am Ende als ein Bild in den Browser gegeben.
Das hält die Kanten scharf und macht das Zeichnen ohne Browser prüfbar.
*/

export type Rgb = readonly [red: number, green: number, blue: number];

/**
Ein fertiges Bildchen mit Transparenz, z. B. eine Figur oder eine Bank.
*/
export interface Sprite {
  readonly width: number;
  readonly height: number;
  /**
  RGBA, zeilenweise.
  */
  readonly pixels: Uint8ClampedArray;
}

export interface BlitOptions {
  /**
  Waagerecht spiegeln (Figur schaut nach links).
  */
  readonly flip?: boolean;
  /**
  Farbstich je Kanal, 1 = unverändert. Für Abend und Nacht.
  */
  readonly tint?: Rgb;
}

export function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

export function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const t = Math.min(1, Math.max(0, amount));
  return [
    Math.round(from[0] + (to[0] - from[0]) * t),
    Math.round(from[1] + (to[1] - from[1]) * t),
    Math.round(from[2] + (to[2] - from[2]) * t),
  ];
}

export function tinted(color: Rgb, tint: Rgb): Rgb {
  return [
    Math.round(color[0] * tint[0]),
    Math.round(color[1] * tint[1]),
    Math.round(color[2] * tint[2]),
  ];
}

export class Surface {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  #inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  clear(): void {
    this.data.fill(0);
  }

  copyFrom(other: Surface): void {
    this.data.set(other.data);
  }

  set(x: number, y: number, color: Rgb): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (!this.#inside(px, py)) {
      return;
    }
    const offset = (py * this.width + px) * 4;
    this.data[offset] = color[0];
    this.data[offset + 1] = color[1];
    this.data[offset + 2] = color[2];
    this.data[offset + 3] = 255;
  }

  /**
  Legt eine Farbe mit Deckkraft darüber; der Untergrund darf durchsichtig sein. `alpha` von 0 bis 1.
  */
  blend(x: number, y: number, color: Rgb, alpha: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (!this.#inside(px, py) || alpha <= 0) {
      return;
    }
    const offset = (py * this.width + px) * 4;
    const a = Math.min(1, alpha);
    const below = (this.data[offset + 3] ?? 0) / 255;
    const out = a + below * (1 - a);
    for (let channel = 0; channel < 3; channel += 1) {
      this.data[offset + channel] =
        ((color[channel] ?? 0) * a + (this.data[offset + channel] ?? 0) * below * (1 - a)) / out;
    }
    this.data[offset + 3] = out * 255;
  }

  /**
  Ein Lichtschein: legt die Farbe zart darüber.
  */
  glow(x: number, y: number, color: Rgb, strength: number): void {
    this.blend(x, y, color, Math.min(0.85, strength));
  }

  isOpaque(x: number, y: number): boolean {
    return this.#inside(x, y) && (this.data[(y * this.width + x) * 4 + 3] ?? 0) > 0;
  }

  rect(x: number, y: number, width: number, height: number, color: Rgb): void {
    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        this.set(x + column, y + row, color);
      }
    }
  }

  /**
  Gefüllte Ellipse um einen Mittelpunkt.
  */
  disc(centerX: number, centerY: number, radiusX: number, radiusY: number, color: Rgb): void {
    for (let dy = -radiusY; dy <= radiusY; dy += 1) {
      for (let dx = -radiusX; dx <= radiusX; dx += 1) {
        const nx = dx / (radiusX + 0.5);
        const ny = dy / (radiusY + 0.5);
        if (nx * nx + ny * ny <= 1) {
          this.set(centerX + dx, centerY + dy, color);
        }
      }
    }
  }

  /**
  Gerade Linie, ein Pixel breit.
  */
  line(fromX: number, fromY: number, toX: number, toY: number, color: Rgb): void {
    const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY), 1);
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      this.set(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t, color);
    }
  }

  /**
  Zeichnet ein Bildchen; `x`/`y` ist die linke obere Ecke.
  */
  blit(sprite: Sprite, x: number, y: number, options: BlitOptions = {}): void {
    const left = Math.round(x);
    const top = Math.round(y);
    const tint = options.tint;
    for (let row = 0; row < sprite.height; row += 1) {
      for (let column = 0; column < sprite.width; column += 1) {
        const source = (row * sprite.width + column) * 4;
        if ((sprite.pixels[source + 3] ?? 0) === 0) {
          continue;
        }
        const targetX = left + (options.flip === true ? sprite.width - 1 - column : column);
        const targetY = top + row;
        if (!this.#inside(targetX, targetY)) {
          continue;
        }
        const target = (targetY * this.width + targetX) * 4;
        for (let channel = 0; channel < 3; channel += 1) {
          const value = sprite.pixels[source + channel] ?? 0;
          this.data[target + channel] = tint === undefined ? value : value * (tint[channel] ?? 1);
        }
        this.data[target + 3] = 255;
      }
    }
  }

  /**
  Legt eine ganze Fläche darüber; durchsichtige Stellen bleiben frei.
  */
  overlay(other: Surface, tint?: Rgb): void {
    this.blit({ width: other.width, height: other.height, pixels: other.data }, 0, 0, {
      ...(tint !== undefined && { tint }),
    });
  }
}

/**
Baut ein Bildchen aus Textzeilen: jedes Zeichen ist ein Pixel, die Tabelle
sagt, welche Farbe es bekommt. Zeichen ohne Eintrag (üblich: Punkt) bleiben durchsichtig.
*/
export function spriteFromText(
  rows: readonly string[],
  colors: Readonly<Record<string, Rgb>>,
): Sprite {
  const height = rows.length;
  const width = Math.max(0, ...rows.map((row) => row.length));
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (const [y, row] of rows.entries()) {
    let x = -1;
    for (const character of row) {
      x += 1;
      const color = colors[character];
      if (color === undefined) {
        continue;
      }
      const offset = (y * width + x) * 4;
      pixels[offset] = color[0];
      pixels[offset + 1] = color[1];
      pixels[offset + 2] = color[2];
      pixels[offset + 3] = 255;
    }
  }
  return { width, height, pixels };
}
