/**
Der Wind kommt in Böen von links übers Bild: meist ist es fast still, dann zieht ein Stoß durch,
der erst die Bäume links erfasst und einen Augenblick später die rechts.
*/

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
Wie stark es an dieser Stelle gerade weht: 0 ist Windstille, 1 eine kräftige Böe.
*/
export function gustAt(seconds: number, x: number): number {
  const swell =
    0.6 * Math.sin(seconds * 0.21 - x * 0.006) + 0.4 * Math.sin(seconds * 0.083 - x * 0.003 + 1.7);
  return clamp(swell * 1.4) ** 2;
}

/**
Wie weit sich etwas Biegsames gerade neigt: in der Böe nach rechts gedrückt und zitternd,
dazwischen ein kaum merkliches Wiegen. Etwa zwischen −0,12 und 1.
*/
export function leanAt(seconds: number, x: number): number {
  const gust = gustAt(seconds, x);
  return (
    gust * (0.75 + 0.25 * Math.sin(seconds * 2.6 - x * 0.05)) +
    0.12 * Math.sin(seconds * 0.9 + x * 0.03)
  );
}
