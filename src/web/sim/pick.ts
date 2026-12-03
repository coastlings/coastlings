import type { AgentView } from '../../protocol/world.ts';
import { headDropOf } from '../model/age.ts';
import type { Point } from '../model/geometry.ts';
import type { Actor } from './troupe.ts';

/**
Wer wartet auf den Menschen — und welche Figur ist unter dem Zeiger?
Beides braucht die Seite, um das Warten unübersehbar zu machen.
*/
const HALF_WIDTH = 9;
const HEIGHT = 27;

export function waitingAgents(agents: Iterable<AgentView>): AgentView[] {
  return [...agents]
    .filter((agent) => agent.state === 'waiting' && !agent.asleep)
    .toSorted((first, second) => first.since - second.since);
}

/**
Die Figur an dieser Stelle der Bühne; bei mehreren die vorderste. Der Kasten ist
etwas großzügiger als die Figur, damit man sie auch am Handy trifft.
*/
export function actorAt(actors: readonly Actor[], point: Point): Actor | undefined {
  return actors
    .filter((actor) => {
      const feet = actor.y - actor.lift;
      const isInside =
        Math.abs(point.x - actor.x) <= HALF_WIDTH &&
        point.y <= feet + 4 &&
        point.y >= feet - HEIGHT + headDropOf(actor.stage, 'stand');
      return isInside && !actor.departed;
    })
    .toSorted((first, second) => second.y - first.y)[0];
}

export function sinceText(sinceMs: number, nowMs: number): string {
  const minutes = Math.floor(Math.max(0, nowMs - sinceMs) / 60_000);
  if (minutes < 1) {
    return 'gerade eben';
  }
  if (minutes < 60) {
    return minutes === 1 ? 'seit 1 Minute' : `seit ${minutes} Minuten`;
  }
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? 'seit 1 Stunde' : `seit ${hours} Stunden`;
}
