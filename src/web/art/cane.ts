import type { Sprite } from '../gfx/surface.ts';
import { rgb, Surface } from '../gfx/surface.ts';
import { bodyRow } from '../model/age.ts';
import type { Pose } from '../model/poses.ts';
import { WALK_POSES } from '../model/poses.ts';
import { FIGURE_HEIGHT, FIGURE_WIDTH, SWING } from './figures.ts';

/**
Der Gehstock der Hochbetagten: eigene Bildchen im Feld der Figur, die über sie gelegt werden. So kann
die Bühne ihn weglassen, wenn die Hand gerade etwas anderes hält.
*/
const WOOD = rgb('#6e4f33');
const GRIP = rgb('#9a7550');
const GROUND_ROW = FIGURE_HEIGHT - 2;

function drawCane(handX: number, handTop: number, tipX: number): Sprite {
  const surface = new Surface(FIGURE_WIDTH, FIGURE_HEIGHT);
  const top = handTop + 1;
  surface.rect(handX - 1, top - 1, 2, 1, GRIP);
  const rows = GROUND_ROW - top;
  for (let row = 0; row <= rows; row += 1) {
    surface.rect(Math.round(handX + ((tipX - handX) * row) / rows), top + row, 1, 1, WOOD);
  }
  return { width: surface.width, height: surface.height, pixels: surface.data };
}

export function buildCanes(): Readonly<Partial<Record<Pose, Sprite>>> {
  const canes: Partial<Record<Pose, Sprite>> = {
    stand: drawCane(14, bodyRow('elder', 'stand', 15), 15),
  };
  for (const [step, pose] of WALK_POSES.entries()) {
    const swing = SWING[step] ?? 0;
    const bob = step === 2 || step === 6 ? -1 : 0;
    canes[pose] = drawCane(
      14 + swing,
      bodyRow('elder', pose, 16) + bob,
      15 + Math.round(swing / 2),
    );
  }
  for (const pose of ['sit', 'sip-start', 'sip'] as const) {
    canes[pose] = drawLeaningCane();
  }
  return canes;
}

/**
Im Sitzen lehnt der Stock vorn am Knie.
*/
function drawLeaningCane(): Sprite {
  const surface = new Surface(FIGURE_WIDTH, FIGURE_HEIGHT);
  surface.rect(17, 11, 2, 1, GRIP);
  for (let row = 12; row <= GROUND_ROW; row += 1) {
    surface.rect(row < 18 ? 18 : 17, row, 1, 1, WOOD);
  }
  return { width: surface.width, height: surface.height, pixels: surface.data };
}
