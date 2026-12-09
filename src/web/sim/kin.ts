import type { Point } from '../model/geometry.ts';
import type { Activity } from './activities.ts';
import type { Actor } from './troupe.ts';

/**
Helfer und ihr Auftraggeber. Ein Unteragent ist ein Lehrling: er trägt dasselbe Gewand, sucht sich
seinen Platz in der Nähe, läuft im Gänsemarsch hinterher, wenn der Auftraggeber weiterzieht, und
verabschiedet sich bei ihm, bevor er geht.
*/

/**
So weit darf sich ein Helfer von seinem Auftraggeber entfernen, um mitzuarbeiten.
*/
export const HELPER_REACH = 56;

/**
Zieht der Auftraggeber weiter als so weit weg, laufen die Helfer hinterher.
*/
const TRAIL_START = 30;

/**
Abstand im Gänsemarsch: etwas mehr als die Armlänge, in der man einander ausweicht.
*/
const TRAIL_GAP = 11;

export function distance(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function parentOf(actor: Actor, actors: ReadonlyMap<string, Actor>): Actor | undefined {
  const id = actor.agent.parentId;
  const parent = id === null ? undefined : actors.get(id);
  return parent === undefined || parent.departed || parent.agent.state === 'gone'
    ? undefined
    : parent;
}

/**
Der wievielte Helfer desselben Auftraggebers die Figur ist; danach richtet sich ihr Platz in der Reihe.
*/
export function rankOf(actor: Actor, actors: ReadonlyMap<string, Actor>): number {
  const siblings = actors
    .values()
    .filter((other) => other.agent.parentId === actor.agent.parentId && !other.departed)
    .map((other) => other.id)
    .toArray()
    .toSorted((first, second) => first.localeCompare(second));
  return Math.max(0, siblings.indexOf(actor.id));
}

/**
Soll der Helfer gerade hinterherlaufen? Wer schon folgt, folgt weiter, bis der Auftraggeber
stehen bleibt und er bei ihm angekommen ist — sonst ginge es ständig hin und her.
*/
export function shouldTrail(helper: Actor, parent: Actor): boolean {
  if (parent.lift > 0) {
    return false;
  }
  if (helper.trailing) {
    return parent.moving || distance(helper, helper.target) > 2;
  }
  return parent.moving && distance(helper, parent.target) > TRAIL_START;
}

/**
Der Platz in der Reihe hinter dem Auftraggeber, entgegen seiner Blickrichtung.
*/
export function trailPoint(parent: Actor, rank: number): Point {
  return { x: parent.x - parent.facing * TRAIL_GAP * (rank + 1), y: parent.y + rank };
}

/**
Wo der Helfer auf Wiedersehen sagen kann: dicht neben dem Auftraggeber, zuerst auf der Seite, von der
er kommt, dann ringsum.
*/
export function farewellPoints(helper: Actor, parent: Actor): readonly Point[] {
  const side = helper.x < parent.x ? -1 : 1;
  const ring = [0, 1, 7, 2, 6, 3, 5, 4].map((step) => (step * Math.PI) / 4);
  return [9, 14].flatMap((reach) =>
    ring.map((angle) => ({
      x: parent.x + side * Math.cos(angle) * reach,
      y: parent.y + Math.sin(angle) * reach * 0.5,
    })),
  );
}

/**
Wie sehr ein Platz in der Nähe lockt. Helfer wollen deutlich dichter bei ihrem Auftraggeber sein
als andere Figuren bei sich selbst.
*/
export function nearness(from: Point, spot: Point, isHelper: boolean): number {
  const gap = distance(from, spot);
  const [base, power] = isHelper ? [8, 4] : [40, 2];
  return 1 / (base + gap) ** power;
}

/**
Helfer machen am liebsten dort mit, wo ihr Auftraggeber gerade ist: Tätigkeiten am selben Ort zuerst.
*/
export function besideParent(activities: readonly Activity[], parent: Actor): Activity[] {
  const place = parent.activity?.place;
  return activities.toSorted(
    (first, second) => Number(second.place === place) - Number(first.place === place),
  );
}

/**
Ein Punkt zum Umherziehen dicht beim Auftraggeber.
*/
export function strollBeside(parent: Actor, random: () => number): Point {
  const angle = random() * Math.PI * 2;
  const reach = 10 + random() * 10;
  return {
    x: parent.target.x + Math.cos(angle) * reach,
    y: parent.target.y + Math.sin(angle) * reach * 0.4,
  };
}
