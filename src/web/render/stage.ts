import { createRandom, hashText } from '../../protocol/names.ts';
import { buildCloud, buildFootShadow, buildPlate } from '../art/clouds.ts';
import type { Fixtures } from '../art/fixtures.ts';
import { buildFixtures } from '../art/fixtures.ts';
import { textWidth } from '../art/font.ts';
import { paintShadow, SHADOW } from '../art/ground.ts';
import { buildFrame, buildLight } from '../art/light.ts';
import type { Theme } from '../art/themes.ts';
import { Painting } from '../gfx/painting.ts';
import type { Sprite } from '../gfx/surface.ts';
import { rgb } from '../gfx/surface.ts';
import type { FixtureName } from '../model/fixtures.ts';
import { FIXTURE_NAMES } from '../model/fixtures.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import type { Play } from '../model/happening.ts';
import { isCat } from '../model/pets.ts';
import { leanAt } from '../model/wind.ts';
import type { FixturePlacement, Scene } from '../scene/types.ts';
import { depthOf } from '../sim/happenings.ts';
import type { Pet } from '../sim/pets.ts';
import type { Actor } from '../sim/troupe.ts';
import { Ambience } from './ambience.ts';
import { FigureLayer } from './figure-layer.ts';
import { labelOf } from './labels.ts';
import type { Sink } from './sink.ts';
import { Wardrobe } from './wardrobe.ts';

export type { Sink } from './sink.ts';

/**
Die Bühne legt fest, was in welcher Reihenfolge übereinanderliegt: die
gemalte Welt in voller Auflösung und darüber die Pixel-Figuren mit ihrem
Zubehör. Sie zeichnet nicht selbst auf den Bildschirm, sondern reicht
Schicht für Schicht an eine Senke weiter — im Browser ist das ein Canvas,
im Test und im Skript eine Malfläche im Speicher.
*/

export interface FrameOptions {
  readonly timeMs: number;
  readonly showNames: boolean;
  /**
  Ruhemodus: keine Zierbewegung (für „Bewegung reduzieren“).
  */
  readonly calm: boolean;
  /**
  Der Hund, wenn er mit auf die Wiese soll.
  */
  readonly pets?: readonly Pet[];
  /**
  Das laufende Weltereignis, falls gerade eines dran ist.
  */
  readonly happening?: Play;
}

interface Drawable {
  readonly depth: number;
  readonly fixture?: {
    readonly image: Painting;
    readonly x: number;
    readonly y: number;
    readonly lean: number;
  };
  readonly draw?: () => void;
}

interface Cloud {
  readonly image: Painting;
  readonly offset: number;
  readonly height: number;
  readonly speed: number;
}

const TREES: ReadonlySet<FixtureName> = new Set(['tree', 'fruit-tree', 'poplar', 'birch']);

/**
Unter Bäumen fällt das Licht in Flecken durchs Laub.
*/
function paintDapples(
  land: Painting,
  dapple: () => number,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
): void {
  for (let fleck = 0; fleck < 16; fleck += 1) {
    const angle = dapple() * Math.PI * 2;
    const reach = Math.sqrt(dapple()) * 0.8;
    land.ellipse(
      centerX + Math.cos(angle) * radiusX * reach,
      centerY + Math.sin(angle) * radiusY * reach,
      1.6 + dapple() * 2.2,
      0.6 + dapple() * 0.6,
      rgb('#d6ea70'),
      0.4,
      0.9,
    );
  }
}

/**
Jedes Ding wirft einen weichen, kühlen Schatten nach rechts — die Sonne steht links oben.
*/
function paintFixtureShadows(
  land: Painting,
  scene: Scene,
  fixtures: Fixtures,
  dapple: () => number,
): void {
  for (const placement of scene.fixtures) {
    const image = fixtures[placement.fixture];
    const isLeafy = TREES.has(placement.fixture);
    const radiusX = image.width * (isLeafy ? 0.52 : 0.46);
    const radiusY = Math.max(2.5, image.width * (isLeafy ? 0.13 : 0.09));
    const centerX = placement.x + image.width * (isLeafy ? 0.3 : 0.2);
    paintShadow(land, centerX, placement.y + 1, radiusX, radiusY);
    if (isLeafy) {
      paintDapples(land, dapple, centerX, placement.y + 1, radiusX, radiusY);
    }
  }
}

/**
Wie weit die Krone in einer kräftigen Böe ausschlägt, in Welteinheiten. Was hier fehlt, steht still.
*/
const SWAY: Partial<Record<FixtureName, number>> = {
  tree: 2.2,
  'fruit-tree': 2,
  poplar: 3.2,
  birch: 2.6,
  bush: 0.8,
};

function fixtureDrawable(
  placement: FixturePlacement,
  fixtures: Fixtures,
  seconds: number | undefined,
): Drawable {
  const image = fixtures[placement.fixture];
  const sway = SWAY[placement.fixture];
  const lean =
    sway === undefined || seconds === undefined ? 0 : sway * leanAt(seconds, placement.x);
  return {
    depth: placement.y,
    fixture: { image, x: placement.x - image.width / 2, y: placement.y - image.height, lean },
  };
}

export class Stage {
  readonly #plates = new Map<number, Painting>();
  readonly #wardrobe = new Wardrobe();
  readonly #layer: FigureLayer;
  #scene: Scene;
  #theme: Theme;
  #scale: number;
  #sky: Painting;
  #land: Painting;
  #fixtures: Fixtures;
  #clouds: readonly Cloud[] = [];
  #light: Painting;
  #footShadow: Painting;
  #frame: Painting;
  #ambience: Ambience;

  constructor(scene: Scene, theme: Theme, scale: number) {
    this.#scene = scene;
    this.#theme = theme;
    this.#scale = scale;
    this.#layer = new FigureLayer(this.#wardrobe, scene, theme);
    // Platzhalter; #repaint füllt alles.
    this.#sky = new Painting(1, 1, 1);
    this.#land = this.#sky;
    this.#light = this.#sky;
    this.#footShadow = this.#sky;
    this.#frame = this.#sky;
    this.#fixtures = buildFixtures(1);
    this.#ambience = new Ambience(scene, theme, 1);
    this.#repaint();
  }

  /**
  Malt die festen Teile neu; das passiert nur beim Wechsel von Schauplatz, Tageszeit oder Größe.
  */
  #repaint(): void {
    const scale = this.#scale;
    const theme = this.#theme;
    this.#layer.use(this.#scene, theme);
    this.#sky = new Painting(STAGE_WIDTH, STAGE_HEIGHT, scale);
    this.#scene.paintSky(this.#sky, theme);
    this.#sky.vignette(0.4);

    this.#fixtures = buildFixtures(scale);
    const land = new Painting(STAGE_WIDTH, STAGE_HEIGHT, scale);
    this.#scene.paintLand(land);
    const dapple = createRandom(hashText(`${this.#scene.id}:schatten`));
    paintFixtureShadows(land, this.#scene, this.#fixtures, dapple);
    land.vignette(0.4);
    land.tint(theme.tint);
    this.#land = land;
    for (const name of FIXTURE_NAMES) {
      this.#fixtures[name].tint(theme.tint);
    }

    const random = createRandom(hashText(this.#scene.id));
    const band = this.#scene.cloudBand;
    this.#clouds = Array.from({ length: 7 }, (_, index) => ({
      image: buildCloud(theme, 40 + index, 13 + random() * 15, scale),
      offset: random() * (STAGE_WIDTH + 260),
      height: band.top + random() * (band.bottom - band.top),
      // Zwischen fünf und elf Einheiten je Sekunde: man sieht sie ziehen, ohne dass es unruhig wird.
      speed: 5 + random() * 6,
    }));
    this.#light = buildLight(theme, STAGE_WIDTH, STAGE_HEIGHT, scale);
    this.#frame = buildFrame(theme, STAGE_WIDTH, STAGE_HEIGHT, scale);
    this.#plates.clear();
    this.#footShadow = buildFootShadow(SHADOW, scale);
    this.#ambience = new Ambience(this.#scene, theme, scale);
  }

  #plate(width: number): Painting {
    let plate = this.#plates.get(width);
    if (plate === undefined) {
      plate = buildPlate(width, rgb('#12303a'), this.#scale);
      this.#plates.set(width, plate);
    }
    return plate;
  }

  #paintSky(time: number, happening: Play | undefined, isCalm: boolean, sink: Sink): void {
    sink.paint(this.#sky, 0, 0);
    for (const cloud of this.#clouds) {
      const span = STAGE_WIDTH + cloud.image.width + 60;
      const x = ((cloud.offset + (time / 1000) * cloud.speed) % span) - cloud.image.width;
      sink.paint(cloud.image, x, cloud.height);
    }
    if (isCalm) {
      return;
    }
    this.#layer.drawSail(time);
    if (this.#theme.lamps < 1) {
      this.#layer.drawGlider(time);
    }
    this.#layer.drawGulls(time);
    if (happening !== undefined) {
      this.#layer.drawHappening(happening, 'behind');
    }
    this.#layer.flush(sink);
  }

  #paintGround(time: number, isCalm: boolean, sink: Sink): void {
    sink.paint(this.#land, 0, 0);
    this.#ambience.paintGlints(time, sink);
    this.#ambience.paintCloudShadows(time, sink);
    if (!isCalm) {
      this.#ambience.paintSmoke(time, sink);
    }
  }

  /**
  Weiche Schatten unter allen, die auf der Wiese stehen.
  */
  #paintFootShadows(actors: readonly Actor[], pets: readonly Pet[], sink: Sink): void {
    for (const actor of actors) {
      if (!actor.departed && actor.lift <= 0) {
        sink.paint(this.#footShadow, actor.x - 9, actor.y - 2.6);
      }
    }
    for (const pet of pets) {
      const width = isCat(pet.kind) ? 12 : 18;
      sink.paint(this.#footShadow, pet.x - width / 2, pet.y - 2.6, { stretch: width });
    }
  }

  #drawables(actors: readonly Actor[], options: FrameOptions): Drawable[] {
    const drawables = this.#scene.fixtures.map((placement) =>
      fixtureDrawable(placement, this.#fixtures, options.calm ? undefined : options.timeMs / 1000),
    );
    for (const actor of actors) {
      if (!actor.departed) {
        drawables.push({
          depth: actor.y + 0.5,
          draw: () => {
            this.#layer.drawActor(actor, options);
          },
        });
      }
    }
    const happening = options.calm ? undefined : options.happening;
    if (happening !== undefined) {
      drawables.push({
        depth: depthOf(happening),
        draw: () => {
          this.#layer.drawHappening(happening, 'amid');
        },
      });
    }
    const pets = options.pets ?? [];
    for (const pet of pets) {
      drawables.push({
        depth: pet.y + 0.25,
        draw: () => {
          this.#layer.drawPet(pet);
        },
      });
    }
    return drawables;
  }

  /**
  Figuren, Hund und Dinge von hinten nach vorn, damit sie sich richtig verdecken.
  */
  #paintByDepth(actors: readonly Actor[], options: FrameOptions, sink: Sink): void {
    const drawables = this.#drawables(actors, options);
    this.#wardrobe.keepOnly(actors);
    drawables.sort((first, second) => first.depth - second.depth);
    for (const drawable of drawables) {
      if (drawable.fixture === undefined) {
        drawable.draw?.();
        continue;
      }
      // Erst die Figuren zeigen, die dahinter stehen, dann das Ding darüberlegen.
      this.#layer.flush(sink);
      sink.paint(drawable.fixture.image, drawable.fixture.x, drawable.fixture.y, {
        lean: drawable.fixture.lean,
      });
    }
  }

  /**
  Erst die Namensschildchen malen, darauf Sprechblasen und Schrift.
  */
  #paintSigns(actors: readonly Actor[], options: FrameOptions, sink: Sink): void {
    const present = actors.filter((actor) => !actor.departed);
    if (options.showNames) {
      for (const actor of present) {
        const label = labelOf(actor.agent);
        if (label === '') {
          continue;
        }
        const width = textWidth(label);
        const feet = Math.round(actor.y) - Math.round(actor.lift);
        sink.paint(
          this.#plate(width),
          Math.round(actor.x) - Math.floor(width / 2) - 4.5,
          Math.min(feet + 3, STAGE_HEIGHT - 7) - 2,
        );
      }
    }
    for (const actor of present) {
      this.#layer.drawSigns(actor, options);
    }
    this.#layer.flush(sink);
  }

  #paintAir(time: number, actors: readonly Actor[], isCalm: boolean, sink: Sink): void {
    if (!isCalm) {
      this.#ambience.paintMotes(time, sink);
      this.#ambience.paintPetals(time, sink);
    }
    sink.paint(this.#frame, 0, 0);
    sink.paint(this.#light, 0, 0);
    this.#ambience.paintLamps(time, actors, (actor) => this.#wardrobe.outfitOf(actor), sink);
  }

  get scale(): number {
    return this.#scale;
  }

  /**
  Schauplatz und Tageszeit in einem Zug: neu gemalt wird höchstens einmal, und nur bei Änderung.
  */
  /**
  Die Figur stehend, für das Kärtchen: dasselbe Gewand, dasselbe Alter wie auf der Wiese.
  */
  portraitOf(actor: Actor): Sprite {
    return this.#wardrobe.figureOf(actor).stand;
  }

  setView(scene: Scene, theme: Theme): void {
    if (scene === this.#scene && theme === this.#theme) {
      return;
    }
    this.#scene = scene;
    this.#theme = theme;
    this.#repaint();
  }

  setScene(scene: Scene): void {
    this.setView(scene, this.#theme);
  }

  setTheme(theme: Theme): void {
    this.setView(this.#scene, theme);
  }

  /**
  Wie fein gemalt wird: Bildpunkte je Welteinheit.
  */
  setScale(scale: number): void {
    if (scale === this.#scale) {
      return;
    }
    this.#scale = scale;
    this.#repaint();
  }

  /**
  Reicht ein vollständiges Bild Schicht für Schicht an die Senke.
  */
  render(actors: readonly Actor[], options: FrameOptions, sink: Sink): void {
    const time = options.calm ? 0 : options.timeMs;
    const happening = options.calm ? undefined : options.happening;
    this.#paintSky(time, happening, options.calm, sink);
    this.#paintGround(time, options.calm, sink);
    this.#paintFootShadows(actors, options.pets ?? [], sink);
    this.#paintByDepth(actors, options, sink);
    if (!options.calm) {
      this.#layer.drawButterflies(time);
    }
    if (happening !== undefined) {
      this.#layer.drawHappening(happening, 'over');
    }
    this.#layer.flush(sink);
    this.#paintSigns(actors, options, sink);
    this.#paintAir(time, actors, options.calm, sink);
  }
}

/**
Setzt ein Bild im Speicher zusammen — für Tests und das Skript, das Bilder schreibt.
*/
export function compose(stage: Stage, actors: readonly Actor[], options: FrameOptions): Painting {
  const frame = new Painting(STAGE_WIDTH, STAGE_HEIGHT, stage.scale);
  stage.render(actors, options, {
    paint: (image, x, y, paste) => {
      frame.paste(image, x, y, paste);
    },
    pixels: (surface) => {
      frame.pastePixels(surface);
    },
  });
  return frame;
}
