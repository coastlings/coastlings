import { createRandom } from '../../protocol/names.ts';
import { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import type { Blob } from './brush.ts';
import type { Theme } from './themes.ts';

interface CloudPuff extends Blob {
  readonly aspect: number;
  readonly prominence: number;
}

function buildCloudPuffs(
  width: number,
  base: number,
  size: number,
  random: () => number,
): CloudPuff[] {
  const puffs: CloudPuff[] = [];
  const count = 6 + Math.floor(random() * 3);
  for (let index = 0; index < count; index += 1) {
    const along = (index + 0.5) / count;
    const bulge = Math.sin(along * Math.PI);
    const radius = size * (0.28 + bulge * 0.44 + random() * 0.12);
    const x = size * 0.72 + along * (width - size * 1.44);
    const y = base - radius * (0.42 + bulge * 0.56);
    puffs.push({ x, y, radius, aspect: 1.16 + random() * 0.16, prominence: bulge });
    if (bulge > 0.45) {
      puffs.push({
        x: x + (random() - 0.5) * radius * 0.5,
        y: y - radius * (0.26 + random() * 0.16),
        radius: radius * (0.6 + random() * 0.14),
        aspect: 1.05 + random() * 0.1,
        prominence: Math.min(1, bulge + 0.25),
      });
    }
  }
  return puffs;
}

/**
Haufenwolken wie mit Gouache gemalt: klare, bauschige Umrisse, geschlossene Sonnenseite oben links,
kühler Schatten unten rechts und sanft auslaufende Unterkante.
*/
export function buildCloud(theme: Theme, seed: number, size: number, scale: number): Painting {
  const random = createRandom(seed);
  const width = size * 4.4;
  const height = size * 2.3;
  const painting = new Painting(width, height, scale);
  const base = height - size * 0.48;
  const puffs = buildCloudPuffs(width, base, size, random);
  const isNight = theme.lamps >= 1;
  const deep = mix(theme.cloudShade, theme.skyBottom, isNight ? 0.22 : 0.14);
  const mid = mix(theme.cloudShade, theme.cloud, 0.55);
  const crest = mix(theme.cloud, rgb('#ffffff'), isNight ? 0.18 : 0.72);
  const bounce = mix(theme.cloudShade, theme.skyBottom, 0.42);

  // Geschlossene, klar begrenzte Grundform im kühlen Wolkenschatten.
  for (const puff of puffs) {
    const rx = puff.radius * puff.aspect;
    painting.ellipse(
      puff.x + puff.radius * 0.06,
      puff.y + puff.radius * 0.1,
      rx,
      puff.radius,
      deep,
      0.96,
      0.34,
    );
  }
  // Mitteltöne verbinden die Ballen zu einem ruhigen Wolkenkörper.
  for (const puff of puffs) {
    const rx = puff.radius * puff.aspect * 0.94;
    painting.ellipse(
      puff.x - puff.radius * 0.04,
      puff.y - puff.radius * 0.05,
      rx,
      puff.radius * 0.88,
      mid,
      0.86,
      0.42,
    );
  }
  // Sonnenlicht liegt breit auf den oberen und linken Kuppen, statt einzelne Punkte zu setzen.
  for (const puff of puffs) {
    const along = puff.x / Math.max(1, width);
    const sunFace = Math.max(0.25, 1.05 - along * 0.45);
    const rx = puff.radius * puff.aspect * 0.88;
    painting.ellipse(
      puff.x - puff.radius * 0.12,
      puff.y - puff.radius * 0.16,
      rx,
      puff.radius * 0.78,
      theme.cloud,
      0.78 * sunFace + 0.16,
      0.44,
    );
    if (puff.prominence > 0.52 && along < 0.76) {
      painting.ellipse(
        puff.x - puff.radius * 0.16,
        puff.y - puff.radius * 0.24,
        rx * 0.76,
        puff.radius * 0.56,
        crest,
        isNight ? 0.26 : 0.52 * sunFace,
        0.58,
      );
    }
  }
  // Weicher Schattenstreifen am flachen Bauch und leichtes Himmelsrücklicht.
  painting.ellipse(
    width * 0.54,
    base - size * 0.06,
    width * 0.38,
    size * 0.2,
    theme.cloudShade,
    0.42,
    0.85,
  );
  painting.ellipse(width * 0.5, base - size * 0.02, width * 0.34, size * 0.14, bounce, 0.25, 0.9);
  painting.fadeBelow(base - size * 0.1, size * 0.28);
  painting.blur(0.2);
  return painting;
}

/**
Ein weicher Lichtschein für Lampen und Fenster.
*/
export function buildGlow(radius: number, color: Rgb, scale: number): Painting {
  const painting = new Painting(radius * 2, radius * 2, scale);
  painting.dab(radius, radius, radius, color, 0.55, 1);
  painting.dab(radius, radius, radius * 0.45, color, 0.5, 1);
  return painting;
}

/**
Ein Lichtfleck am Boden unter einer Lampe oder vor einem Fenster: flach, weil er auf der Wiese liegt.
*/
export function buildPool(radius: number, color: Rgb, scale: number): Painting {
  const painting = new Painting(radius * 2, radius * 0.7, scale);
  painting.ellipse(radius, radius * 0.35, radius, radius * 0.35, color, 0.42, 1);
  painting.ellipse(radius, radius * 0.35, radius * 0.5, radius * 0.18, color, 0.3, 1);
  return painting;
}

/**
Der Lichtkegel des Leuchtturms: von der Lampe aus breiter und schwächer werdend.
*/
export function buildBeam(length: number, color: Rgb, scale: number): Painting {
  const painting = new Painting(length, 34, scale);
  for (let reach = 0; reach < length; reach += 1.2) {
    const fade = 1 - reach / length;
    painting.ellipse(reach, 17, 2.4, 1.2 + reach * 0.085, color, 0.07 * fade, 1);
  }
  return painting;
}

/**
Der weiche Schatten unter einer Figur.
*/
export function buildFootShadow(color: Rgb, scale: number): Painting {
  const painting = new Painting(20, 6, scale);
  painting.ellipse(10, 3, 9.5, 2.6, color, 0.42, 0.9);
  return painting;
}

/**
Das Schildchen hinter einem Namen: dunkel, mit runden Enden.
*/
export function buildPlate(width: number, color: Rgb, scale: number): Painting {
  const painting = new Painting(width + 8, 9, scale);
  painting.rect(4, 0.6, width, 7.8, color, 0.72);
  painting.ellipse(4, 4.5, 3.6, 3.9, color, 0.72, 0.15);
  painting.ellipse(width + 4, 4.5, 3.6, 3.9, color, 0.72, 0.15);
  return painting;
}

/**
Ein winziger Lichtpunkt: Glitzern auf dem Wasser, Staub in der Sonne.
*/
export function buildSpark(color: Rgb, scale: number): Painting {
  const painting = new Painting(5, 3, scale);
  painting.ellipse(2.5, 1.5, 2.4, 0.9, color, 0.85, 0.9);
  return painting;
}

/**
Ein Rauchwölkchen.
*/
export function buildPuff(color: Rgb, scale: number): Painting {
  const painting = new Painting(12, 12, scale);
  painting.dab(6, 6, 5.6, color, 0.6, 1);
  return painting;
}
