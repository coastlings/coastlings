import { createRandom, hashText } from '../../protocol/names.ts';
import { buildBeam, buildGlow, buildPool, buildPuff, buildSpark } from '../art/clouds.ts';
import type { Outfit } from '../art/figures.ts';
import { hasLantern } from '../art/figures.ts';
import { buildCloudShadow, buildPetal } from '../art/light.ts';
import type { Theme } from '../art/themes.ts';
import type { Painting } from '../gfx/painting.ts';
import type { Rgb } from '../gfx/surface.ts';
import { rgb } from '../gfx/surface.ts';
import { lanternDropOf } from '../model/age.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import { gustAt } from '../model/wind.ts';
import type { Lamp, Scene } from '../scene/types.ts';
import type { Actor } from '../sim/troupe.ts';
import type { Sink } from './sink.ts';

const LAMP_LIGHT: Rgb = rgb('#ffdf9a');
const BEAM_LENGTH = 190;

/**
Die gemalten Schichten, die sich bewegen: Glitzern auf dem Wasser, Rauch,
Wolkenschatten, Blütenblätter, Lichtstaub und das Licht der Lampen. Gilt für
eine Szene, eine Tageszeit und eine Auflösung; danach wird sie neu gebaut.
*/
export class Ambience {
  readonly #glows = new Map<number, Painting>();
  readonly #pools = new Map<number, Painting>();
  readonly #scene: Scene;
  readonly #theme: Theme;
  readonly #scale: number;
  readonly #cloudShadow: Painting;
  readonly #petals: readonly Painting[];
  readonly #beam: Painting;
  readonly #glint: Painting;
  readonly #mote: Painting;
  readonly #puff: Painting;

  constructor(scene: Scene, theme: Theme, scale: number) {
    this.#scene = scene;
    this.#theme = theme;
    this.#scale = scale;
    this.#cloudShadow = buildCloudShadow(scale);
    this.#petals = ['#f6b6d0', '#ffffff', '#ffe08a'].map((hex) => buildPetal(hex, scale));
    this.#beam = buildBeam(BEAM_LENGTH, LAMP_LIGHT, scale);
    this.#glint = buildSpark(theme.waterGlint, scale);
    this.#mote = buildSpark(rgb('#fff6cf'), scale);
    this.#puff = buildPuff(theme.cloud, scale);
  }

  #glow(radius: number): Painting {
    let glow = this.#glows.get(radius);
    if (glow === undefined) {
      glow = buildGlow(radius, LAMP_LIGHT, this.#scale);
      this.#glows.set(radius, glow);
    }
    return glow;
  }

  #pool(radius: number): Painting {
    let pool = this.#pools.get(radius);
    if (pool === undefined) {
      pool = buildPool(radius, LAMP_LIGHT, this.#scale);
      this.#pools.set(radius, pool);
    }
    return pool;
  }

  #paintFireflies(seconds: number, sink: Sink): void {
    const firefly = this.#glow(3);
    for (let fly = 0; fly < 22; fly += 1) {
      const x =
        (fly * 61.3 + Math.sin(seconds * 0.23 + fly * 1.9) * 40 + STAGE_WIDTH) % STAGE_WIDTH;
      const y =
        STAGE_HEIGHT * 0.62 +
        ((fly * 29.7) % (STAGE_HEIGHT * 0.34)) +
        Math.sin(seconds * 0.37 + fly) * 10;
      const pulse = Math.max(0, Math.sin(seconds * 1.4 + fly * 1.7));
      sink.paint(firefly, x - 3, y - 3, { alpha: pulse * 0.9 });
    }
    for (let star = 0; star < 14; star += 1) {
      const twinkle = Math.max(0, Math.sin(seconds * 0.9 + star * 2.3));
      sink.paint(this.#mote, (star * 97.1) % STAGE_WIDTH, 8 + ((star * 41.7) % 90), {
        alpha: twinkle * 0.8,
        stretch: 2,
      });
    }
  }

  #paintLamp(lamp: Lamp, time: number, strength: number, sink: Sink): void {
    if (lamp.ground !== undefined) {
      const reach = lamp.radius * 3.2;
      sink.paint(this.#pool(reach), lamp.x - reach, lamp.ground - reach * 0.35, {
        alpha: strength,
      });
    }
    const radius = lamp.radius * 1.6;
    sink.paint(this.#glow(radius), lamp.x - radius, lamp.y - radius, { alpha: strength });
    if (lamp.beam !== true) {
      return;
    }
    // Der Lichtkegel dreht sich; von der Seite sieht man ihn länger und kürzer werden.
    const turn = Math.cos(time / 2600);
    // Streicht er über uns hinweg, leuchtet die Laterne kurz und weich auf.
    const toward = Math.max(0, Math.sin(time / 2600)) * (1 - Math.abs(turn));
    if (toward > 0.55) {
      const flare = lamp.radius * 2.8;
      sink.paint(this.#glow(flare), lamp.x - flare, lamp.y - flare, {
        alpha: strength * 0.75 * ((toward - 0.55) / 0.45) ** 2,
      });
    }
    const length = Math.abs(turn) * BEAM_LENGTH;
    if (length > 4) {
      sink.paint(this.#beam, lamp.x, lamp.y - this.#beam.height / 2, {
        alpha: strength,
        stretch: length,
        flip: turn < 0,
      });
    }
  }

  /**
  Lichtpunkte auf dem Wasser, die langsam wechseln.
  */
  paintGlints(time: number, sink: Sink): void {
    const phase = Math.floor(time / 900);
    const fade = 0.5 + 0.5 * Math.sin((time / 900) * Math.PI * 2);
    for (const [index, { area, contains }] of this.#scene.waters.entries()) {
      const random = createRandom(hashText(`${this.#scene.id}:${index}:${phase}`));
      const count = Math.round(((area.right - area.left) * (area.bottom - area.top)) / 420);
      for (let glint = 0; glint < count; glint += 1) {
        const x = area.left + random() * (area.right - area.left);
        const y = area.top + random() * (area.bottom - area.top);
        if (contains(x, y) && contains(x + 4, y)) {
          sink.paint(this.#glint, x, y, { alpha: 0.25 + fade * 0.5 });
        }
      }
    }
  }

  /**
  Wolkenschatten wandern langsam über das Land — mit den Wolken, nur tiefer.
  */
  paintCloudShadows(time: number, sink: Sink): void {
    if (this.#theme.lamps >= 1) {
      return;
    }
    const seconds = time / 1000;
    const span = STAGE_WIDTH + this.#cloudShadow.width;
    for (let shadow = 0; shadow < 3; shadow += 1) {
      const x = ((shadow * 310 + seconds * (6 + shadow * 1.5)) % span) - this.#cloudShadow.width;
      sink.paint(this.#cloudShadow, x, STAGE_HEIGHT * 0.56 + shadow * 34);
    }
  }

  /**
  Blütenblätter, die der Wind schräg durchs Bild trägt.
  */
  paintPetals(time: number, sink: Sink): void {
    if (this.#theme.lamps >= 1) {
      return;
    }
    const seconds = time / 1000;
    for (let petal = 0; petal < 18; petal += 1) {
      const image = this.#petals[petal % this.#petals.length];
      if (image === undefined) {
        continue;
      }
      const travel = (seconds * (9 + (petal % 4) * 2.5) + petal * 97) % (STAGE_WIDTH + 80);
      const fall = (seconds * (5 + (petal % 3) * 1.5) + petal * 53) % (STAGE_HEIGHT * 0.8);
      sink.paint(
        image,
        travel - 40 + Math.sin(seconds * 0.8 + petal) * 8 + gustAt(seconds, travel) * 14,
        STAGE_HEIGHT * 0.2 + fall,
        {
          alpha: 0.85,
        },
      );
    }
  }

  /**
  Rauch aus den Schornsteinen: Wölkchen, die aufsteigen und verwehen.
  */
  paintSmoke(time: number, sink: Sink): void {
    const seconds = time / 1000;
    for (const chimney of this.#scene.chimneys) {
      for (let puff = 0; puff < 6; puff += 1) {
        const rise = (seconds * 0.14 + puff / 6) % 1;
        const width = 6 + rise * 12;
        sink.paint(
          this.#puff,
          chimney.x -
            width / 2 +
            rise * (10 + gustAt(seconds, chimney.x) * 24) +
            Math.sin(rise * 6 + puff) * 2,
          chimney.y - 6 - rise * 38,
          { alpha: 0.7 * (1 - rise), stretch: width },
        );
      }
    }
  }

  /**
  Lichtstaub am Tag; bei Nacht Glühwürmchen über der Wiese und funkelnde Sterne.
  */
  paintMotes(time: number, sink: Sink): void {
    const seconds = time / 1000;
    if (this.#theme.lamps >= 1) {
      this.#paintFireflies(seconds, sink);
      return;
    }
    for (let mote = 0; mote < 46; mote += 1) {
      const drift = seconds * (2 + (mote % 5) * 0.6);
      const x = (mote * 53.7 + drift) % STAGE_WIDTH;
      const y =
        STAGE_HEIGHT * 0.5 +
        ((mote * 37.3) % (STAGE_HEIGHT * 0.5)) +
        Math.sin(seconds * 0.6 + mote) * 5;
      sink.paint(this.#mote, x, y, {
        alpha: 0.25 + 0.3 * Math.sin(seconds * 1.3 + mote * 2.1),
        stretch: 2,
      });
    }
  }

  /**
  Lampenlicht und Leuchtturmkegel; wer eine Laterne trägt, hat auch ihr Licht dabei.
  */
  paintLamps(
    time: number,
    actors: readonly Actor[],
    outfitOf: (actor: Actor) => Outfit,
    sink: Sink,
  ): void {
    const strength = this.#theme.lamps;
    if (strength <= 0) {
      return;
    }
    for (const lamp of this.#scene.lamps) {
      this.#paintLamp(lamp, time, strength, sink);
    }
    for (const actor of actors) {
      if (actor.departed || !hasLantern(outfitOf(actor))) {
        continue;
      }
      const top = actor.y - actor.lift - 17 + lanternDropOf(actor.stage);
      sink.paint(this.#glow(12), actor.x + actor.facing * 7 - 12, top, {
        alpha: strength * 0.9,
      });
    }
  }
}
