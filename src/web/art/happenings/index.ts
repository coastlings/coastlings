import { GROUND_GUESTS } from './ground-guests.ts';
import { GROUND_LARGE } from './ground-large.ts';
import { GROUND_SMALL } from './ground-small.ts';
import type { HappeningArt } from './kit.ts';
import { PEOPLE_EDGE } from './people-edge.ts';
import { PEOPLE_WATER } from './people-water.ts';
import { PERCHES } from './perches.ts';
import { POND } from './pond.ts';
import { POND_GUESTS } from './pond-guests.ts';
import { ROOF } from './roof.ts';
import { SEA_BOATS } from './sea-boats.ts';
import { SEA_LIFE } from './sea-life.ts';
import { SHORE } from './shore.ts';
import { SKY_BIRDS } from './sky-birds.ts';
import { SKY_CRAFT } from './sky-craft.ts';
import { SKY_GUESTS } from './sky-guests.ts';
import { WEATHER } from './weather.ts';
import { WEATHER_GUESTS } from './weather-guests.ts';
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
  ...PEOPLE_EDGE,
  ...PEOPLE_WATER,
  ...SKY_GUESTS,
  ...GROUND_GUESTS,
  ...POND_GUESTS,
  ...PERCHES,
  ...WEATHER_GUESTS,
};
