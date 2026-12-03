import type { Pond } from '../art/buildings.ts';
import type { Theme } from '../art/themes.ts';
import type { Painting } from '../gfx/painting.ts';
import type { FixtureName } from '../model/fixtures.ts';
import type { Area, Point, Spot } from '../model/geometry.ts';
import type { Backdrop } from '../model/happening.ts';
import type { Place } from '../model/places.ts';

export interface FixturePlacement extends Point {
  readonly fixture: FixtureName;
}

export interface Lamp extends Point {
  readonly radius: number;
  /**
  Auf dieser Höhe liegt der Boden, auf den das Licht fällt; ohne Angabe gibt es keinen Lichtfleck.
  */
  readonly ground?: number;
  /**
  Der Leuchtturm wirft zusätzlich einen wandernden Lichtkegel.
  */
  readonly beam?: boolean;
}

export interface Scene extends Backdrop {
  readonly id: string;
  readonly title: string;
  /**
  Himmel und Wasser — direkt in den Farben der Tageszeit.
  */
  readonly paintSky: (painting: Painting, theme: Theme) => void;
  /**
  Land und alles Feste darauf — in Tagfarben auf durchsichtigem Grund; der Farbstich kommt später darüber.
  */
  readonly paintLand: (painting: Painting) => void;
  readonly fixtures: readonly FixturePlacement[];
  readonly places: Readonly<Record<Place, readonly Spot[]>>;
  /**
  Hier kommen die Figuren heraus und gehen wieder hinein.
  */
  readonly door: Point;
  /**
  Wo Umherziehende und der Hund unterwegs sind.
  */
  readonly strolls: readonly Area[];
  readonly lamps: readonly Lamp[];
  /**
  Wasser, auf dem es glitzert: Suchrahmen und die genaue Zugehörigkeit je Pixel.
  */
  readonly waters: readonly {
    readonly area: Area;
    readonly contains: (x: number, y: number) => boolean;
  }[];
  readonly chimneys: readonly Point[];
  /**
  Oberhalb dieser Linie ist kein Boden mehr: Meer, Klippe oder Wald.
  */
  readonly landTop: (x: number) => number;
  /**
  Gemalte Bauten und Beete, durch die niemand hindurchgeht.
  */
  readonly obstacles: readonly Area[];
  /**
  Die gemalten Wege als Linienzüge; wer weit geht, nimmt sie lieber als die Wiese.
  */
  readonly trails: readonly (readonly Point[])[];
  /**
  Auf dieser Höhe zieht ein Segelboot übers Wasser, falls es eines gibt.
  */
  readonly sail?: { readonly y: number };
  readonly isLake?: boolean;
  /**
  Der Teich als Ellipse, für alles, was darauf schwimmt oder an seinem Ufer sitzt.
  */
  readonly pond?: Pond;
}
