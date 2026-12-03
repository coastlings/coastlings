/**
Wie aufwendig gemalt wird. „sparsam“ ist für schwache Rechner:
gröber gemalt und vom Browser vergrößert, dazu halb so viele Bilder je Sekunde.
*/
export interface Display {
  readonly maxPaintScale: number;
  readonly frameMs: number;
  /**
  Einen breiten Bildschirm immer ganz füllen, nicht nur im Vollbild — für eine Anzeige an der Wand.
  */
  readonly alwaysFills: boolean;
}

/**
Feiner als 4K-Auflösung lohnt nicht: der Speicher wächst im Quadrat, zu sehen ist es nicht mehr.
*/
const FULL = { maxPaintScale: 6, frameMs: 0 };
const FRUGAL = { maxPaintScale: 2, frameMs: 1000 / 15 };

export function displayFor(query: URLSearchParams): Display {
  const effort = query.get('anzeige') === 'sparsam' ? FRUGAL : FULL;
  return { ...effort, alwaysFills: query.has('fuellen') };
}

/**
So groß, wie der Bildschirm Bildpunkte hat — ganzzahlig, damit die Figuren scharf bleiben.
*/
export function screenScale(
  screen: { readonly width: number; readonly height: number; readonly pixelRatio: number },
  stage: { readonly width: number; readonly height: number },
): number {
  const fit = Math.min(
    (screen.width * screen.pixelRatio) / stage.width,
    (screen.height * screen.pixelRatio) / stage.height,
  );
  return Math.max(1, Math.floor(fit));
}

export interface Fit {
  readonly paintScale: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
  /**
  Die Bühne füllt den Bildschirm ganz und ragt dafür oben über ihn hinaus.
  */
  readonly isFilling: boolean;
}

export interface Screen {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  /**
  Im Vollbild soll nichts schwarz bleiben: ein breiter Bildschirm wird ganz gefüllt.
  */
  readonly wantsFill?: boolean;
}

/**
Nimmt das Fenster praktisch den ganzen Bildschirm ein? So erkennt die Seite ein Vollbild auch dann,
wenn sie eingebettet ist und der Browser es ihr nicht sagt. Etwas Luft bleibt für Aussparungen
wie die Kamera eines Handys.
*/
export function doesCoverScreen(
  viewport: { readonly width: number; readonly height: number },
  screen: { readonly width: number; readonly height: number },
): boolean {
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const isUpright = viewport.height > viewport.width;
  const across = isUpright ? short : long;
  const down = isUpright ? long : short;
  return viewport.width >= across * 0.9 && viewport.height >= down * 0.97;
}

/**
Mehr als dieser Anteil der Höhe darf beim Füllen nicht verloren gehen — sonst lieber Ränder.
*/
const MAX_CROP = 0.25;

/**
Füllt einen Bildschirm, der breiter ist als die Bühne: volle Breite, und was in der Höhe nicht passt,
fällt oben am Himmel weg. Unten stehen Figuren und Namen, dort wird nichts abgeschnitten.
*/
function fillFor(
  screen: Screen,
  stage: { readonly width: number; readonly height: number },
  display: Display,
): Fit | undefined {
  const css = screen.width / stage.width;
  const cropped = 1 - screen.height / (stage.height * css);
  const isWanted = screen.wantsFill === true || display.alwaysFills;
  if (!isWanted || cropped <= 0 || cropped > MAX_CROP) {
    return undefined;
  }
  return {
    paintScale: Math.max(1, Math.min(Math.ceil(css * screen.pixelRatio), display.maxPaintScale)),
    cssWidth: stage.width * css,
    cssHeight: stage.height * css,
    isFilling: true,
  };
}

/**
Große Bildschirme füllt die Bühne in ganzen Vielfachen, damit die Figuren scharf
bleiben. Wo das mehr als ein Zehntel der Breite verschenken würde — am Handy oder
eingebettet in eine Seite —, passt sie sich stufenlos ein.
*/
export function fitFor(
  screen: Screen,
  stage: { readonly width: number; readonly height: number },
  display: Display,
): Fit {
  const filled = fillFor(screen, stage, display);
  if (filled !== undefined) {
    return filled;
  }
  const whole = screenScale(screen, stage);
  const exact = Math.min(screen.width / stage.width, screen.height / stage.height);
  const wholeCss = whole / screen.pixelRatio;
  const isSnug = wholeCss >= exact * 0.9 && wholeCss <= exact;
  const css = isSnug ? wholeCss : exact;
  const wanted = isSnug ? whole : Math.ceil(exact * screen.pixelRatio);
  return {
    paintScale: Math.max(1, Math.min(wanted, display.maxPaintScale)),
    cssWidth: stage.width * css,
    cssHeight: stage.height * css,
    isFilling: false,
  };
}
