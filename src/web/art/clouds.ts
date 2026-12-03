import { createRandom } from '../../protocol/names.ts';
import { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { mix, rgb } from '../gfx/surface.ts';
import type { Blob } from './brush.ts';
import { paintFoliage } from './brush.ts';
import type { Theme } from './themes.ts';

/**
Haufenwolken, getupft wie die Bäume: oben hell im Licht, unten im kühlen Schatten, mit flacher Unterseite.
*/
export function buildCloud(theme: Theme, seed: number, size: number, scale: number): Painting {
  const random = createRandom(seed);
  const width = size * 4.4;
  const height = size * 2.3;
  const painting = new Painting(width, height, scale);
  const base = height - size * 0.5;
  const blobs: Blob[] = [];
  const count = 5 + Math.floor(random() * 3);
  for (let index = 0; index < count; index += 1) {
    const along = (index + 0.5) / count;
    // In der Mitte türmt sie sich auf, an den Rändern läuft sie flach aus.
    const bulge = Math.sin(along * Math.PI);
    const radius = size * (0.34 + bulge * 0.42 + random() * 0.12);
    blobs.push({
      x: size * 0.7 + along * (width - size * 1.4),
      y: base - radius * (0.5 + bulge * 0.5),
      radius,
    });
  }
  paintFoliage(painting, {
    blobs,
    tones: [
      mix(theme.cloudShade, theme.skyBottom, 0.2),
      theme.cloudShade,
      mix(theme.cloudShade, theme.cloud, 0.55),
      theme.cloud,
      // Bei Nacht leuchten die Kuppen nur schwach im Mondlicht.
      mix(theme.cloud, rgb('#ffffff'), theme.lamps >= 1 ? 0.18 : 0.7),
    ],
    random,
    density: 0.7,
    grain: 2.2,
  });
  painting.fadeBelow(base - size * 0.12, size * 0.3);
  painting.blur(0.35);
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
