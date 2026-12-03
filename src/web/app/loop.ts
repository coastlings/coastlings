import { THEMES } from '../art/themes.ts';
import type { DayTime } from '../model/day-time.ts';
import type { Sink, Stage } from '../render/stage.ts';
import type { Scene } from '../scene/types.ts';
import type { WorldLife } from '../sim/happenings.ts';
import { focusOf } from '../sim/happenings.ts';
import type { Pet } from '../sim/pets.ts';
import { pettingSpot, stepPets } from '../sim/pets.ts';
import type { Troupe } from '../sim/troupe.ts';

/**
Die Schrittweite der Simulation: fest, damit die Figuren überall gleich laufen.
*/
const STEP_MS = 1000 / 30;

export interface LoopParts {
  readonly stage: Stage;
  readonly troupe: Troupe;
  readonly pets: readonly Pet[];
  readonly life: WorldLife;
  readonly sink: Sink;
  readonly calm: MediaQueryList;
  readonly shownDay: DayTime;
  /**
  Mindestabstand zwischen zwei Bildern; 0 zeichnet nach jedem Schritt der Simulation, also 30-mal je Sekunde.
  */
  readonly frameMs: number;
  readonly scene: () => Scene;
  readonly currentDay: () => DayTime;
  readonly showNames: () => boolean;
  /**
  Die Uhr des Servers; nach ihr altern die Figuren.
  */
  readonly serverNow: () => number;
}

export function runLoop(parts: LoopParts): void {
  const { stage, troupe, pets, life, sink, calm } = parts;
  let shownDay = parts.shownDay;
  let last = performance.now();
  let owed = 0;
  let drawn = 0;
  const loop = (time: number): void => {
    requestAnimationFrame(loop);
    if (document.hidden) {
      last = time;
      return;
    }
    // Nach einer langen Pause nicht alles nachholen wollen.
    owed += Math.min(250, time - last);
    last = time;
    if (owed < STEP_MS) {
      return;
    }
    troupe.setClock(parts.serverNow());
    while (owed >= STEP_MS) {
      troupe.step(STEP_MS / 1000, time);
      if (!calm.matches) {
        stepPets(pets, STEP_MS / 1000, time, parts.scene(), pettingSpot(troupe.actors));
        life.step(STEP_MS / 1000);
      }
      owed -= STEP_MS;
    }
    if (time - drawn < parts.frameMs - 2) {
      return;
    }
    drawn = time;
    const day = parts.currentDay();
    if (day !== shownDay) {
      shownDay = day;
      stage.setTheme(THEMES[day]);
      life.setDayTime(day);
    }
    const happening = calm.matches ? null : life.current;
    const focus = happening === null ? undefined : focusOf(happening);
    troupe.watch(
      happening === null || focus === undefined
        ? undefined
        : { key: happening.happening.id, point: focus },
    );
    stage.render(
      troupe.actors,
      {
        timeMs: time,
        showNames: parts.showNames(),
        calm: calm.matches,
        pets,
        ...(happening !== null && { happening }),
      },
      sink,
    );
  };
  requestAnimationFrame(loop);
}
