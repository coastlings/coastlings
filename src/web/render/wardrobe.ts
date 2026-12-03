import { buildCanes } from '../art/cane.ts';
import type { Figure, Outfit } from '../art/figures.ts';
import { buildFigure, outfitFor, OUTFITS } from '../art/figures.ts';
import type { Sprite } from '../gfx/surface.ts';
import type { Pose } from '../model/poses.ts';
import type { Actor } from '../sim/troupe.ts';

/**
Verteilt die Gewänder. Helfer tragen das ihres Auftraggebers; alle anderen
bekommen das, was gerade am seltensten zu sehen ist — und behalten es dann.
*/
export class Wardrobe {
  readonly #figures = new Map<string, Figure>();
  readonly #canes = buildCanes();
  readonly #outfits = new Map<string, Outfit>();

  #rarest(actor: Actor): Outfit {
    const worn = this.#outfits.values().toArray();
    const count = (candidate: Outfit): number => worn.filter((other) => other === candidate).length;
    const start = OUTFITS.indexOf(outfitFor(actor.id, null));
    const order = [...OUTFITS.slice(start), ...OUTFITS.slice(0, start)];
    let best = order[0] ?? 'rust';
    for (const candidate of order) {
      if (count(candidate) < count(best)) {
        best = candidate;
      }
    }
    return best;
  }

  outfitOf(actor: Actor): Outfit {
    const known = this.#outfits.get(actor.id);
    if (known !== undefined) {
      return known;
    }
    const parent = actor.agent.parentId;
    const outfit = (parent === null ? undefined : this.#outfits.get(parent)) ?? this.#rarest(actor);
    this.#outfits.set(actor.id, outfit);
    return outfit;
  }

  figureOf(actor: Actor): Figure {
    const outfit = this.outfitOf(actor);
    const key = `${outfit}/${actor.stage}`;
    let figure = this.#figures.get(key);
    if (figure === undefined) {
      figure = buildFigure(outfit, actor.stage);
      this.#figures.set(key, figure);
    }
    return figure;
  }

  /**
  Der Gehstock in dieser Haltung, falls die Figur einen braucht.
  */
  caneOf(actor: Actor, pose: Pose): Sprite | undefined {
    return actor.stage === 'elder' ? this.#canes[pose] : undefined;
  }

  /**
  Vergisst die Gewänder aller, die nicht mehr da sind.
  */
  keepOnly(actors: readonly Actor[]): void {
    for (const id of this.#outfits.keys()) {
      if (actors.every((actor) => actor.id !== id)) {
        this.#outfits.delete(id);
      }
    }
  }
}
