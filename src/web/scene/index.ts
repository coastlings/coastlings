import { BEACH_SCENE } from './beach.ts';
import { HARBOUR_SCENE } from './harbour.ts';
import { LIGHTHOUSE_SCENE } from './lighthouse.ts';
import { MARKET_SCENE } from './market.ts';
import { MEADOW_SCENE } from './meadow.ts';
import { MOUNTAIN_LAKE_SCENE } from './mountain-lake.ts';
import { ORCHARD_SCENE } from './orchard.ts';
import type { Scene } from './types.ts';

/**
Alle Schauplätze; der erste ist die Vorgabe.
*/
export const SCENES: readonly [Scene, ...Scene[]] = [
  LIGHTHOUSE_SCENE,
  MEADOW_SCENE,
  HARBOUR_SCENE,
  BEACH_SCENE,
  MARKET_SCENE,
  ORCHARD_SCENE,
  MOUNTAIN_LAKE_SCENE,
];
