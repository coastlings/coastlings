import { CRAFT_DRAWINGS } from './craft.ts';
import { LEISURE_DRAWINGS } from './leisure.ts';
import type { GearInput } from './pen.ts';
import { makePen } from './pen.ts';
import { SEARCH_AND_SIGNAL_DRAWINGS } from './search-and-signal.ts';
import { TROUBLE_AND_CELEBRATION_DRAWINGS } from './trouble-and-celebration.ts';

export type { GearInput } from './pen.ts';

/**
Das Zubehör zu den Tätigkeiten: Drachen, Gießkanne, Fernglas, Gitarre …
Jedes Stück ist eine kleine Zeichnung aus Rechtecken, in den Farben der
Figuren. Gezeichnet wird relativ zur Figur: `x` nach vorn in Blickrichtung,
`y` nach oben negativ, Nullpunkt an den Füßen.
*/
const DRAWINGS = {
  ...LEISURE_DRAWINGS,
  ...CRAFT_DRAWINGS,
  ...SEARCH_AND_SIGNAL_DRAWINGS,
  ...TROUBLE_AND_CELEBRATION_DRAWINGS,
};

export type GearName = keyof typeof DRAWINGS;

export const GEAR_NAMES = Object.keys(DRAWINGS) as readonly GearName[];

export function drawGear(name: GearName, input: GearInput): void {
  DRAWINGS[name](makePen(input));
}
