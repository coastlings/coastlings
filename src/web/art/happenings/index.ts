import { GROUND_LARGE } from './ground-large.ts';
import { GROUND_SMALL } from './ground-small.ts';
import type { HappeningArt } from './kit.ts';
import { POND } from './pond.ts';
import { ROOF } from './roof.ts';
import { SEA_BOATS } from './sea-boats.ts';
import { SEA_LIFE } from './sea-life.ts';
import { SHORE } from './shore.ts';
import { SKY_BIRDS } from './sky-birds.ts';
import { SKY_CRAFT } from './sky-craft.ts';
import { WEATHER } from './weather.ts';
import { WOODLAND } from './woodland.ts';

export type { HappeningArt } from './kit.ts';

/**
Alle Zeichnungen der Weltereignisse, nach ihrem Namen im Katalog.
*/
export const HAPPENING_ART: Readonly<Record<string, HappeningArt>> = {
  ...SKY_BIRDS,
  ...SEA_BOATS,
  ...SEA_LIFE,
  ...POND,
  ...SHORE,
  ...GROUND_LARGE,
  ...GROUND_SMALL,
  ...WOODLAND,
  ...ROOF,
  ...SKY_CRAFT,
  ...WEATHER,
};
