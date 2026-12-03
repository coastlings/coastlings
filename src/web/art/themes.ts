import type { Rgb } from '../gfx/surface.ts';
import { rgb } from '../gfx/surface.ts';
import type { DayTime } from '../model/day-time.ts';

export interface Theme {
  readonly id: DayTime;
  readonly title: string;
  readonly skyTop: Rgb;
  readonly skyBottom: Rgb;
  readonly waterFar: Rgb;
  readonly waterNear: Rgb;
  readonly waterGlint: Rgb;
  readonly cloud: Rgb;
  readonly cloudShade: Rgb;
  readonly haze: Rgb;
  /**
  Sonne oder Mond: Farbe, Mittelpunkt und Radius.
  */
  readonly orb: {
    readonly color: Rgb;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
  };
  readonly stars: boolean;
  /**
  Farbstich für Land, Dinge und Figuren.
  */
  readonly tint: Rgb;
  /**
  Wie stark Lampen leuchten, 0 bis 1.
  */
  readonly lamps: number;
}

/**
Licht und Farben einer gemalten Landschaft: warmes Sonnenlicht,
kühle blaugrüne Schatten, große Haufenwolken; abends Rosa und Violett,
nachts tiefes Blau mit warm leuchtenden Fenstern.
*/
export const THEMES: Readonly<Record<DayTime, Theme>> = {
  tag: {
    id: 'tag',
    title: 'Tag',
    skyTop: rgb('#4f9fdc'),
    skyBottom: rgb('#dcf0ee'),
    waterFar: rgb('#86c9d2'),
    waterNear: rgb('#2c7f9c'),
    waterGlint: rgb('#ffffff'),
    cloud: rgb('#ffffff'),
    cloudShade: rgb('#c6d5ef'),
    haze: rgb('#a9d2d6'),
    orb: { color: rgb('#fff6cf'), x: 520, y: 40, radius: 13 },
    stars: false,
    tint: [1, 1, 1],
    lamps: 0,
  },
  abend: {
    id: 'abend',
    title: 'Abend',
    skyTop: rgb('#6a4fa6'),
    skyBottom: rgb('#f9ab7f'),
    waterFar: rgb('#f0a488'),
    waterNear: rgb('#5a4a92'),
    waterGlint: rgb('#ffe3b8'),
    cloud: rgb('#ffcfc4'),
    cloudShade: rgb('#c582b4'),
    haze: rgb('#b97aa6'),
    orb: { color: rgb('#ffe0a6'), x: 470, y: 100, radius: 16 },
    stars: false,
    tint: [1, 0.8, 0.8],
    lamps: 0.8,
  },
  nacht: {
    id: 'nacht',
    title: 'Nacht',
    skyTop: rgb('#0a1658'),
    skyBottom: rgb('#2b41ab'),
    waterFar: rgb('#2a3fa0'),
    waterNear: rgb('#101f6b'),
    waterGlint: rgb('#b9c9ff'),
    cloud: rgb('#3349ad'),
    cloudShade: rgb('#22368f'),
    haze: rgb('#1e2f8c'),
    orb: { color: rgb('#f3efd9'), x: 520, y: 42, radius: 11 },
    stars: true,
    tint: [0.36, 0.45, 0.95],
    lamps: 1,
  },
};

/**
Richtet sich nach der Uhr des Betrachters.
*/
export function dayTimeForHour(hour: number): DayTime {
  if (hour >= 7 && hour < 17) {
    return 'tag';
  }
  if (hour >= 17 && hour < 21) {
    return 'abend';
  }
  if (hour >= 5 && hour < 7) {
    return 'abend';
  }
  return 'nacht';
}
