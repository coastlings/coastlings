/**
Macht aus wenigen Stützpunkten einen geschwungenen Linienzug: Der Weg läuft weiter durch jeden
Stützpunkt, biegt dort aber weich ab und pendelt dazwischen leicht — so, wie Füße einen Pfad austreten.
*/
export type Line = readonly (readonly [number, number])[];

const SPACING = 10;
const SWAY = 0.045;
const MAX_SWAY = 3.2;

function spline(before: number, from: number, to: number, after: number, t: number): number {
  const slopeFrom = (to - before) / 2;
  const slopeTo = (after - from) / 2;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * from +
    (t3 - 2 * t2 + t) * slopeFrom +
    (-2 * t3 + 3 * t2) * to +
    (t3 - t2) * slopeTo
  );
}

export function meander(points: Line): [number, number][] {
  const smooth: [number, number][] = [];
  for (let index = 0; index + 1 < points.length; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    if (from === undefined || to === undefined) {
      continue;
    }
    const before = points[index - 1] ?? from;
    const after = points[index + 2] ?? to;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.round(length / SPACING));
    // Zwischen zwei Stützpunkten weicht der Pfad einmal sanft zur Seite aus, abwechselnd links und rechts.
    const sway = Math.min(MAX_SWAY, length * SWAY) * (index % 2 === 0 ? 1 : -1);
    for (let step = index === 0 ? 0 : 1; step <= steps; step += 1) {
      const t = step / steps;
      const bulge = Math.sin(Math.PI * t) * sway;
      smooth.push([
        spline(before[0], from[0], to[0], after[0], t) - ((to[1] - from[1]) / length) * bulge,
        spline(before[1], from[1], to[1], after[1], t) + ((to[0] - from[0]) / length) * bulge * 0.5,
      ]);
    }
  }
  return smooth;
}
