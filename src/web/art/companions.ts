import type { Rgb, Surface } from '../gfx/surface.ts';
import { rgb } from '../gfx/surface.ts';

/**
Der Gleitschirm aus demselben Easteregg wie die Figuren. Er meldet
nichts — er macht die Wiese nur lebendig.
*/

const CANOPY_EDGE: Rgb = rgb('#a15d50');
const CANOPY_MIDDLE: Rgb = rgb('#d3c8a5');
const CANOPY_UNDER: Rgb = rgb('#597a7d');
const LINES: Rgb = rgb('#c8c3ad');

/**
Ein Gleitschirm in der Ferne: gestufte Stoffbahnen, vier Leinen, darunter der Pilot.
*/
export function drawGlider(surface: Surface, x: number, y: number, sway: number): void {
  for (let panel = 0; panel < 12; panel += 1) {
    const panelX = x - 18 + panel * 3;
    const panelY = y - 16 + Math.round(((panel - 5.5) / 5.5) ** 2 * 6.5);
    surface.rect(panelX, panelY, 3, 3, panel < 3 || panel > 8 ? CANOPY_EDGE : CANOPY_MIDDLE);
    surface.rect(panelX, panelY + 3, 3, 1, CANOPY_UNDER);
  }
  const pilotX = Math.round(x + sway);
  for (const [fromX, fromY, side] of [
    [-16, -6, -1],
    [-7, -11, -1],
    [7, -11, 1],
    [16, -6, 1],
  ] as const) {
    surface.line(x + fromX, y + fromY, pilotX + side, y + 3, LINES);
  }
  surface.rect(pilotX - 1, y + 1, 2, 2, rgb('#b99a75'));
  surface.rect(pilotX - 1, y + 1, 2, 1, rgb('#a86443'));
  surface.rect(pilotX - 2, y + 3, 3, 3, rgb('#334b5b'));
  surface.rect(pilotX - 3, y + 5, 5, 2, rgb('#283c48'));
  surface.rect(pilotX + 1, y + 6, 3, 1, rgb('#29363e'));
}
