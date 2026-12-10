import { Painting } from '../gfx/painting.ts';
import { rgb } from '../gfx/surface.ts';
import type { Theme } from './themes.ts';

/**
Die Lichtschicht, die zuletzt über allem liegt: warmes Licht von der
Sonnenseite, kühle Tiefe gegenüber und schräge Lichtbahnen, die durch die
Luft fallen. Sie bindet Welt und Figuren zu einem Bild zusammen.
*/
export function buildLight(theme: Theme, width: number, height: number, scale: number): Painting {
  const painting = new Painting(width, height, scale);
  const isNight = theme.lamps >= 1;
  const warm = rgb(isNight ? '#9fb6ff' : theme.lamps > 0 ? '#ffc89a' : '#fff0b8');
  const cool = rgb(isNight ? '#0a1250' : '#22486a');
  // Warme Seite links oben, kühle Tiefe rechts unten.
  painting.ellipse(
    width * 0.12,
    height * 0.2,
    width * 0.62,
    height * 0.75,
    warm,
    isNight ? 0.07 : 0.13,
    1,
  );
  painting.ellipse(
    width * 0.98,
    height * 1.02,
    width * 0.55,
    height * 0.6,
    cool,
    isNight ? 0.22 : 0.16,
    1,
  );
  painting.ellipse(width * 0.02, height * 1.05, width * 0.4, height * 0.4, cool, 0.1, 1);
  // Lichtbahnen: organisch verteilt, unterschiedlich breit und sanft auslaufend.
  const specs: readonly (readonly [number, number, number, number])[] = isNight
    ? [
        [0.08, 0.026, 0.68, 0.01],
        [0.44, 0.02, 0.56, 0.008],
      ]
    : [
        [0.03, 0.034, 0.86, 0.017],
        [0.24, 0.022, 0.72, 0.013],
        [0.52, 0.03, 0.66, 0.012],
        [0.74, 0.018, 0.54, 0.009],
      ];
  for (const [startFraction, spread, reachFraction, strength] of specs) {
    const startX = width * startFraction;
    const lean = width * 0.22;
    const reach = height * reachFraction;
    for (let step = 0; step < 72; step += 1) {
      const t = step / 72;
      const fade = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (1 - t) * (1 - t * 0.35);
      painting.ellipse(
        startX + lean * t,
        reach * t,
        width * (spread + t * 0.036),
        height * 0.055,
        warm,
        strength * fade,
        1,
      );
    }
  }
  return painting;
}

/**
Ein Wolkenschatten, der über das Land zieht.
*/
export function buildCloudShadow(scale: number): Painting {
  const painting = new Painting(220, 70, scale);
  painting.ellipse(110, 35, 108, 33, rgb('#16405a'), 0.2, 1);
  painting.ellipse(80, 30, 60, 22, rgb('#16405a'), 0.1, 1);
  return painting;
}

/**
Ein Blütenblatt, das der Wind mitnimmt.
*/
export function buildPetal(hex: string, scale: number): Painting {
  const painting = new Painting(4, 3, scale);
  painting.ellipse(2, 1.5, 1.8, 1, rgb(hex), 0.95, 0.5);
  painting.ellipse(1.5, 1.2, 0.8, 0.4, rgb('#ffffff'), 0.5, 0.8);
  return painting;
}

/**
Der Vordergrund: dunkles, unscharfes Laub an den unteren Ecken. Er rahmt das Bild wie ein Blick durch Zweige.
*/
export function buildFrame(theme: Theme, width: number, height: number, scale: number): Painting {
  const painting = new Painting(width, height, scale);
  const dark = rgb('#12382f');
  const mid = rgb('#1f5a3c');
  const lit = rgb('#5f9a48');
  const leaf = (x: number, y: number, size: number, turn: number): void => {
    const dx = Math.cos(turn) * size;
    const dy = Math.sin(turn) * size;
    painting.stroke(x - dx, y - dy, x + dx, y + dy, size * 0.9, dark, {
      alpha: 0.95,
      softness: 0.5,
    });
    painting.stroke(
      x - dx * 0.6,
      y - dy * 0.6 - size * 0.15,
      x + dx * 0.5,
      y + dy * 0.5 - size * 0.15,
      size * 0.4,
      mid,
      { alpha: 0.8, softness: 0.7 },
    );
  };
  // Unten links und rechts: große Blätter, die ins Bild ragen.
  for (let index = 0; index < 26; index += 1) {
    const t = index / 25;
    leaf(
      -6 + t * 120 + Math.sin(index * 2.3) * 10,
      height + 4 - Math.sin(t * Math.PI) * 4 - (1 - t) * 34 + Math.cos(index * 1.7) * 7,
      9 + (index % 4) * 2.5,
      -0.9 + Math.sin(index) * 0.7,
    );
    leaf(
      width + 6 - t * 104 + Math.sin(index * 1.9) * 9,
      height + 4 - (1 - t) * 30 + Math.cos(index * 2.1) * 7,
      9 + (index % 3) * 3,
      -2.2 + Math.cos(index) * 0.7,
    );
  }
  painting.blur(2.4);
  // Wo die Sonne das Laub trifft, bleibt ein weicher Lichtrand.
  for (let index = 0; index < 9; index += 1) {
    painting.ellipse(6 + index * 12, height - 26 + index * 2.4, 5, 1.6, lit, 0.22, 1);
  }
  painting.tint(theme.tint);
  return painting;
}
