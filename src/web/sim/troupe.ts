import { hashText } from '../../protocol/names.ts';
import type { AgentView } from '../../protocol/world.ts';
import type { LifeStage } from '../model/age.ts';
import { lifeStageAt, specOf } from '../model/age.ts';
import type { Area, Point, Spot } from '../model/geometry.ts';
import type { Scene } from '../scene/types.ts';
import type { Activity, Situation } from './activities.ts';
import { ACTIVITIES, activitiesFor, CHANGE_AFTER_SECONDS, situationOf } from './activities.ts';
import {
  besideParent,
  distance,
  farewellPoints,
  HELPER_REACH,
  nearness,
  parentOf,
  rankOf,
  shouldTrail,
  strollBeside,
  trailPoint,
} from './kin.ts';
import { findPath, isBlocked, isClear, terrainOf } from './terrain.ts';

/**
Die Truppe: alle Figuren auf der Wiese. Sie kennt keinen Bildschirm und
keinen Server — sie bekommt gesagt, welche Agenten es gibt, und lässt deren
Figuren Schritt für Schritt dorthin gehen, wo ihre Tätigkeit stattfindet.
*/

const WALK_SPEED = 30;
const ROAM_SPEED = 16;
/**
Helfer im Gänsemarsch gehen etwas schneller, damit sie nicht abreißen — auch die Kleinsten.
*/
const TRAIL_SPEED = 34;
const FAREWELL_MS = 1800;
const CLIMB_SPEED = 10;
const DESCEND_SPEED = 20;
const ARRIVE_DISTANCE = 0.6;
/**
Oben bleibt die Figur eine Weile, unten ruht sie kurz.
*/
const TOP_SECONDS = 14;
const GROUND_SECONDS = 4;

export interface Actor {
  readonly id: string;
  /**
  Eigener Zeitversatz in Sekunden, damit nicht alle Figuren im Takt handeln.
  */
  readonly offset: number;
  agent: AgentView;
  /**
  Wie alt die Figur aussieht; richtet sich nach der Uhr des Servers.
  */
  stage: LifeStage;
  x: number;
  y: number;
  facing: 1 | -1;
  moving: boolean;
  /**
  Bisher zurückgelegter Weg in Pixeln; bestimmt das Laufbild.
  */
  distance: number;
  /**
  Was die Figur gerade tut. `null`, während sie nach Hause geht.
  */
  activity: Activity | null;
  /**
  Für welche Lage und welchen Zeitabschnitt die Tätigkeit gewählt wurde.
  */
  chosenFor: string;
  /**
  Der Platz, den die Figur belegt oder ansteuert; beim Umherziehen keiner.
  */
  spot: Spot | null;
  /**
  Wann sie an ihrem Platz angekommen ist; `null`, solange sie unterwegs ist.
  */
  arrivedAt: number | null;
  /**
  Wie hoch sie gerade am Turm oder an der Leiter hängt.
  */
  lift: number;
  /**
  Ist am Ausgang angekommen und nicht mehr zu sehen.
  */
  departed: boolean;
  target: Point;
  /**
  Die Punkte, die auf dem Weg zum Ziel noch anzulaufen sind — um Wasser und Bauten herum.
  */
  route: Point[];
  /**
  Wohin sie gerade schaut, weil in der Welt etwas geschieht; sonst `null`.
  */
  watching: Point | null;
  /**
  Eine Tätigkeit, um die jemand ausdrücklich gebeten hat, und bis wann sie gilt.
  */
  wish: string | null;
  wishUntil: number;
  pauseUntil: number;
  /**
  Läuft als Helfer gerade hinter dem Auftraggeber her.
  */
  trailing: boolean;
  /**
  Wie weit der Abschied eines Helfers beim Auftraggeber ist.
  */
  farewell: 'none' | 'going' | 'waving' | 'done';
}

/**
Höhe am Turm in Abhängigkeit von der Zeit seit der Ankunft: hinauf, oben bleiben, hinab, kurz ruhen.
*/
export function climbHeight(secondsAtSpot: number, height: number): number {
  const up = height / CLIMB_SPEED;
  const cycle = up * 2 + TOP_SECONDS + GROUND_SECONDS;
  const elapsed = Math.max(0, secondsAtSpot - 1.5) % cycle;
  if (elapsed < up) {
    return elapsed * CLIMB_SPEED;
  }
  if (elapsed < up + TOP_SECONDS) {
    return height;
  }
  if (elapsed < up * 2 + TOP_SECONDS) {
    return height - (elapsed - up - TOP_SECONDS) * CLIMB_SPEED;
  }
  return 0;
}

function canClimbAtSpot(actor: Actor): boolean {
  return (
    actor.activity?.climb === true && actor.spot?.climb !== undefined && actor.arrivedAt !== null
  );
}

/**
So nah kommt man sich nicht: wer jemandem begegnet, weicht aus.
*/
const PERSONAL_SPACE = 9;
const SIDESTEP = Math.PI / 3.2;

/**
Steht oder geht jemand dicht vor der Figur? Wer schon fast am Ziel ist, weicht nicht mehr aus —
auf der Bank und auf der Decke sitzt man eben nebeneinander.
*/
function isSomeoneAhead(actor: Actor, others: Iterable<Actor>, dx: number, dy: number): boolean {
  if (Math.hypot(actor.target.x - actor.x, actor.target.y - actor.y) < PERSONAL_SPACE * 1.5) {
    return false;
  }
  for (const other of others) {
    const toX = other.x - actor.x;
    const toY = other.y - actor.y;
    const isNear = other !== actor && !other.departed && Math.hypot(toX, toY) < PERSONAL_SPACE;
    if (isNear && other.lift === 0 && toX * dx + toY * dy > 0) {
      return true;
    }
  }
  return false;
}

/**
Die Richtung des nächsten Schritts: geradeaus, oder — wenn jemand im Weg ist — rechts vorbei,
notfalls links. Beide weichen nach rechts aus und kommen so aneinander vorbei.
*/
export function heading(
  actor: Actor,
  others: Iterable<Actor>,
  toward: Point,
  isFree: (point: Point) => boolean,
): Point {
  const distance = Math.hypot(toward.x - actor.x, toward.y - actor.y) || 1;
  const ahead = { x: (toward.x - actor.x) / distance, y: (toward.y - actor.y) / distance };
  if (!isSomeoneAhead(actor, others, ahead.x, ahead.y)) {
    return ahead;
  }
  for (const turn of [SIDESTEP, -SIDESTEP]) {
    const side = {
      x: ahead.x * Math.cos(turn) - ahead.y * Math.sin(turn),
      y: ahead.x * Math.sin(turn) + ahead.y * Math.cos(turn),
    };
    const isOpen = [2, 4, 6].every((reach) =>
      isFree({ x: actor.x + side.x * reach, y: actor.y + side.y * reach }),
    );
    if (isOpen) {
      return side;
    }
  }
  return ahead;
}

function walk(actor: Actor, direction: Point, distance: number, deltaSeconds: number): void {
  const isRoaming = actor.spot === null && actor.agent.state !== 'gone';
  const pace = specOf(actor.stage).pace;
  const speed = actor.trailing
    ? TRAIL_SPEED * Math.max(pace, 1)
    : (isRoaming ? ROAM_SPEED : WALK_SPEED) * pace;
  const stride = Math.min(distance, speed * deltaSeconds);
  actor.x += direction.x * stride;
  actor.y += direction.y * stride;
  actor.distance += stride;
  actor.moving = true;
  actor.watching = null;
  if (Math.abs(direction.x) > 0.02) {
    actor.facing = direction.x > 0 ? 1 : -1;
  }
}

/**
Wer ruhig dasteht und die Hände frei hat, schaut hin — nicht alle, das hängt von Figur und Ereignis ab.
*/
function isFreeToLook(actor: Actor, key: string): boolean {
  return (
    !actor.moving &&
    !actor.departed &&
    actor.lift === 0 &&
    actor.arrivedAt !== null &&
    actor.activity?.gear === undefined &&
    actor.agent.state !== 'waiting' &&
    actor.farewell === 'none' &&
    hashText(actor.id + key) % 3 !== 0
  );
}

export class Troupe {
  readonly #actors = new Map<string, Actor>();
  readonly #random: () => number;
  #scene: Scene;
  #clockMs = 0;

  constructor(scene: Scene, random: () => number) {
    this.#scene = scene;
    this.#random = random;
  }

  #stageOf(agent: AgentView): LifeStage {
    return lifeStageAt(agent, Math.max(this.#clockMs, agent.lastSeen));
  }

  #choiceKey(actor: Actor, timeMs: number): string {
    const situation: Situation = situationOf(actor.agent);
    const round = Math.floor((timeMs / 1000 + actor.offset * 9) / CHANGE_AFTER_SECONDS);
    return `${situation}:${round}`;
  }

  /**
  Entscheidet, was die Figur jetzt tut und wohin sie dafür geht.
  */
  #direct(actor: Actor, timeMs: number): void {
    if (actor.agent.state === 'gone') {
      this.#goHome(actor);
      return;
    }
    if (this.#followWish(actor, timeMs)) {
      return;
    }
    const key = this.#choiceKey(actor, timeMs);
    if (key === actor.chosenFor && actor.activity !== null) {
      return;
    }
    const situation = situationOf(actor.agent);
    const round = Number(key.split(':', 2)[1] ?? 0);
    const parent = parentOf(actor, this.#actors);
    const usual = activitiesFor(situation, actor.id, round);
    const choices = parent === undefined ? usual : besideParent(usual, parent);
    for (const activity of choices) {
      if (activity.roam === true) {
        this.#take(actor, activity, null, key);
        this.#roamOn(actor, timeMs);
        return;
      }
      const free = this.#scene.places[activity.place].filter(
        (spot) =>
          !this.#isTaken(spot, actor.id) &&
          (parent === undefined || distance(spot, parent.target) <= HELPER_REACH),
      );
      const spot = this.#nearbyOne(free, actor);
      if (spot !== undefined) {
        this.#take(actor, activity, spot, key);
        this.#headFor(actor, spot);
        return;
      }
    }
    const first = choices[0];
    if (parent !== undefined && first !== undefined) {
      // Kein Platz in Reichweite: der Helfer bleibt trotzdem in der Nähe und schaut zu.
      this.#take(actor, first, null, key);
      this.#roamOn(actor, timeMs);
      return;
    }
    // Alles belegt: beim Bisherigen bleiben und es im nächsten Abschnitt wieder versuchen.
    actor.chosenFor = key;
  }

  /**
  Auf dem Heimweg. Ein Helfer geht vorher noch bei seinem Auftraggeber vorbei.
  */
  #goHome(actor: Actor): void {
    if (actor.farewell === 'going' || actor.farewell === 'waving') {
      return;
    }
    actor.spot = null;
    actor.activity = null;
    actor.arrivedAt = null;
    actor.trailing = false;
    const parent = parentOf(actor, this.#actors);
    if (parent !== undefined && actor.farewell === 'none') {
      // Sitzt der Auftraggeber so, dass niemand neben ihn treten kann, winkt der Helfer von dort, wo er steht.
      const terrain = terrainOf(this.#scene);
      const point = farewellPoints(actor, parent).find(
        (candidate) => !isBlocked(terrain, candidate),
      );
      actor.farewell = 'going';
      this.#headFor(actor, point ?? { x: actor.x, y: actor.y });
      return;
    }
    actor.farewell = 'done';
    this.#headFor(actor, this.#scene.door);
  }

  /**
  Ist der Helfer beim Auftraggeber angekommen, bleibt er kurz stehen und winkt; dann geht er.
  Liefert, ob der Abschied die Figur gerade beschäftigt.
  */
  #takeLeave(actor: Actor, timeMs: number): boolean {
    if (actor.farewell === 'going') {
      const parent = parentOf(actor, this.#actors);
      actor.farewell = 'waving';
      actor.pauseUntil = timeMs + FAREWELL_MS;
      if (parent !== undefined) {
        actor.facing = parent.x >= actor.x ? 1 : -1;
        actor.watching = { x: parent.x, y: parent.y };
      }
      return true;
    }
    if (actor.farewell === 'waving') {
      if (timeMs >= actor.pauseUntil) {
        actor.farewell = 'done';
        actor.watching = null;
        this.#headFor(actor, this.#scene.door);
      }
      return true;
    }
    return false;
  }

  /**
  Läuft ein Helfer hinter seinem Auftraggeber her? Dann zeigt der ihm den Weg: der Platz in der Reihe
  hinter ihm. Hört das Folgen auf, sucht sich der Helfer in der Nähe etwas zu tun.
  */
  #follow(actor: Actor): boolean {
    const parent = actor.agent.state === 'gone' ? undefined : parentOf(actor, this.#actors);
    if (parent === undefined || !shouldTrail(actor, parent)) {
      if (actor.trailing) {
        actor.trailing = false;
        actor.chosenFor = '';
      }
      return false;
    }
    if (!actor.trailing) {
      actor.trailing = true;
      actor.spot = null;
      actor.arrivedAt = null;
      actor.chosenFor = 'folgt';
    }
    const terrain = terrainOf(this.#scene);
    const behind = trailPoint(parent, rankOf(actor, this.#actors));
    const point = isBlocked(terrain, behind) ? { x: parent.x, y: parent.y } : behind;
    if (distance(point, actor.target) > 4) {
      actor.target = point;
      actor.route = isClear(terrain, actor, point) ? [point] : findPath(this.#scene, actor, point);
    }
    return true;
  }

  /**
  Würfelt einen Platz und bevorzugt dabei nahe: sonst wären die Figuren mehr unterwegs als bei der Sache.
  */
  #nearbyOne(spots: readonly Spot[], actor: Actor): Spot | undefined {
    const parent = parentOf(actor, this.#actors);
    const from = parent?.target ?? actor;
    const weights = spots.map((spot) => nearness(from, spot, parent !== undefined));
    let roll = this.#random() * weights.reduce((sum, weight) => sum + weight, 0);
    for (const [index, weight] of weights.entries()) {
      roll -= weight;
      if (roll <= 0) {
        return spots[index];
      }
    }
    return spots.at(-1);
  }

  #headFor(actor: Actor, point: Point): void {
    actor.target = { x: point.x, y: point.y };
    actor.route = findPath(this.#scene, actor, actor.target);
  }

  /**
  Geht einem ausdrücklichen Wunsch nach, solange er gilt und dafür ein Platz frei ist.
  Liefert, ob die Figur damit versorgt ist.
  */
  #followWish(actor: Actor, timeMs: number): boolean {
    const wished =
      actor.wish === null || timeMs >= actor.wishUntil
        ? undefined
        : ACTIVITIES.find((activity) => activity.id === actor.wish);
    if (wished === undefined) {
      actor.wish = null;
      return false;
    }
    const key = `wunsch:${wished.id}`;
    if (actor.chosenFor === key) {
      return true;
    }
    if (wished.roam === true) {
      this.#take(actor, wished, null, key);
      this.#roamOn(actor, timeMs);
      return true;
    }
    const free = this.#scene.places[wished.place].filter((spot) => !this.#isTaken(spot, actor.id));
    const spot = this.#nearbyOne(free, actor);
    if (spot === undefined) {
      actor.wish = null;
      return false;
    }
    this.#take(actor, wished, spot, key);
    this.#headFor(actor, spot);
    return true;
  }

  #take(actor: Actor, activity: Activity, spot: Spot | null, key: string): void {
    actor.activity = activity;
    actor.spot = spot;
    actor.chosenFor = key;
    actor.arrivedAt = null;
  }

  #isTaken(spot: Spot, exceptId: string): boolean {
    for (const actor of this.#actors.values()) {
      if (actor.id !== exceptId && actor.spot === spot) {
        return true;
      }
    }
    return false;
  }

  #strollPoint(actor: Actor): Point | undefined {
    const parent = parentOf(actor, this.#actors);
    if (parent !== undefined) {
      return strollBeside(parent, this.#random);
    }
    const areas: readonly Area[] = this.#scene.strolls;
    const area = areas[Math.floor(this.#random() * areas.length)];
    return area === undefined
      ? undefined
      : {
          x: area.left + this.#random() * (area.right - area.left),
          y: area.top + this.#random() * (area.bottom - area.top),
        };
  }

  #roamOn(actor: Actor, timeMs: number): void {
    const terrain = terrainOf(this.#scene);
    // Ein paar Versuche, bis der Punkt auf freiem Boden liegt; sonst bleibt die Figur stehen.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const point = this.#strollPoint(actor);
      if (point !== undefined && !isBlocked(terrain, point)) {
        this.#headFor(actor, point);
        break;
      }
    }
    actor.pauseUntil = timeMs;
  }

  #advance(actor: Actor, deltaSeconds: number, timeMs: number): void {
    if (actor.departed) {
      return;
    }
    const next = actor.route[0] ?? actor.target;
    const dx = next.x - actor.x;
    const dy = next.y - actor.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= ARRIVE_DISTANCE && actor.route.length > 1) {
      actor.route.shift();
      return;
    }
    const isAtTarget = distance <= ARRIVE_DISTANCE;
    const isClimbingHere = isAtTarget && canClimbAtSpot(actor);
    // Wer oben hängt und woanders hin soll, steigt erst hinunter.
    if (!isClimbingHere && actor.lift > 0) {
      actor.lift = Math.max(0, actor.lift - DESCEND_SPEED * deltaSeconds);
      actor.moving = false;
      return;
    }
    if (isAtTarget) {
      this.#stay(actor, timeMs, isClimbingHere);
      return;
    }
    if (timeMs < actor.pauseUntil) {
      return;
    }
    const terrain = terrainOf(this.#scene);
    const direction = heading(
      actor,
      this.#actors.values(),
      next,
      (point) => !isBlocked(terrain, point),
    );
    walk(actor, direction, distance, deltaSeconds);
    // Nach einem Schritt zur Seite stimmt der alte Weg womöglich nicht mehr: von hier aus neu suchen.
    const isOffCourse = direction.x * dx + direction.y * dy < distance * 0.999;
    if (isOffCourse && !isClear(terrain, actor, next)) {
      actor.route = findPath(this.#scene, actor, actor.target);
    }
  }

  #stay(actor: Actor, timeMs: number, isClimbingHere: boolean): void {
    actor.x = actor.target.x;
    actor.y = actor.target.y;
    if (actor.agent.state === 'gone' && this.#takeLeave(actor, timeMs)) {
      actor.moving = false;
      return;
    }
    if (actor.moving || (actor.spot !== null && actor.arrivedAt === null)) {
      actor.moving = false;
      this.#arrive(actor, timeMs);
    } else if (actor.agent.state === 'gone') {
      actor.departed = true;
    } else if (actor.spot === null && timeMs >= actor.pauseUntil) {
      this.#roamOn(actor, timeMs);
    }
    if (isClimbingHere && actor.spot?.climb !== undefined && actor.arrivedAt !== null) {
      actor.lift = climbHeight((timeMs - actor.arrivedAt) / 1000, actor.spot.climb);
    }
  }

  #arrive(actor: Actor, timeMs: number): void {
    if (actor.agent.state === 'gone') {
      actor.departed = true;
      return;
    }
    if (actor.spot !== null) {
      actor.facing = actor.spot.facing;
      actor.arrivedAt = timeMs;
      return;
    }
    // Beim Umherziehen kurz stehen bleiben, dann weiter.
    actor.pauseUntil = timeMs + 2500 + this.#random() * 4500;
  }

  /**
  In der Welt geschieht etwas: wer gerade ruhig dasteht und die Hände frei hat, schaut hin.
  Nicht alle — wer hinschaut, hängt von Figur und Ereignis ab. Ohne Angabe schauen alle wieder weg.
  */
  watch(sight?: { readonly key: string; readonly point: Point }): void {
    for (const actor of this.#actors.values()) {
      if (sight !== undefined && isFreeToLook(actor, sight.key)) {
        actor.watching = sight.point;
        actor.facing = sight.point.x >= actor.x ? 1 : -1;
      } else if (actor.watching !== null) {
        actor.watching = null;
        actor.facing = actor.spot?.facing ?? actor.facing;
      }
    }
  }

  /**
  Jemand hat die Figur um etwas Bestimmtes gebeten: sie tut es bis `untilMs`, dann wieder das Übliche.
  */
  wish(id: string, activityId: string, untilMs: number, timeMs: number): void {
    const actor = this.#actors.get(id);
    if (actor === undefined) {
      return;
    }
    actor.wish = activityId;
    actor.wishUntil = untilMs;
    actor.chosenFor = '';
    this.#direct(actor, timeMs);
  }

  /**
  Die Uhr des Servers; danach altern die Figuren. Ohne sie gilt, wann der Agent zuletzt gemeldet wurde.
  */
  setClock(serverNowMs: number): void {
    this.#clockMs = serverNowMs;
    for (const actor of this.#actors.values()) {
      actor.stage = this.#stageOf(actor.agent);
    }
  }

  get actors(): readonly Actor[] {
    return this.#actors.values().toArray();
  }

  /**
  Wechselt den Schauplatz; alle suchen sich dort neu ihren Platz.
  */
  setScene(scene: Scene, timeMs = 0): void {
    this.#scene = scene;
    for (const actor of this.#actors.values()) {
      actor.spot = null;
      actor.activity = null;
      actor.chosenFor = '';
      actor.arrivedAt = null;
      actor.lift = 0;
      actor.x = scene.door.x;
      actor.y = scene.door.y;
      actor.target = { ...scene.door };
      actor.route = [];
      this.#direct(actor, timeMs);
    }
  }

  /**
  Ersetzt den ganzen Bestand, z. B. nach dem Verbinden.
  */
  replaceAll(agents: readonly AgentView[], timeMs: number): void {
    const known = new Set(agents.map((agent) => agent.id));
    for (const id of this.#actors.keys()) {
      if (!known.has(id)) {
        this.#actors.delete(id);
      }
    }
    for (const agent of agents) {
      this.upsert(agent, timeMs);
    }
  }

  upsert(agent: AgentView, timeMs: number): void {
    const existing = this.#actors.get(agent.id);
    if (existing === undefined) {
      if (agent.state === 'gone') {
        return;
      }
      const door = this.#scene.door;
      const actor: Actor = {
        id: agent.id,
        offset: hashText(agent.id) % 17,
        agent,
        stage: this.#stageOf(agent),
        x: door.x,
        y: door.y,
        facing: 1,
        moving: false,
        distance: 0,
        activity: null,
        chosenFor: '',
        spot: null,
        arrivedAt: null,
        lift: 0,
        departed: false,
        target: { ...door },
        route: [],
        watching: null,
        wish: null,
        wishUntil: 0,
        pauseUntil: 0,
        trailing: false,
        farewell: 'none',
      };
      this.#actors.set(agent.id, actor);
      this.#direct(actor, timeMs);
      return;
    }
    existing.agent = agent;
    existing.stage = this.#stageOf(agent);
    existing.departed = false;
    if (agent.state !== 'gone') {
      existing.farewell = 'none';
    }
    this.#direct(existing, timeMs);
  }

  remove(id: string): void {
    this.#actors.delete(id);
  }

  step(deltaSeconds: number, timeMs: number): void {
    for (const actor of this.#actors.values()) {
      const isFollowing = this.#follow(actor);
      // Wer lange dasselbe tut, sucht sich nach einer Weile etwas Neues.
      const isDue = this.#choiceKey(actor, timeMs) !== actor.chosenFor;
      if (isDue && !isFollowing && actor.agent.state !== 'gone') {
        this.#direct(actor, timeMs);
      }
      this.#advance(actor, deltaSeconds, timeMs);
    }
  }
}
