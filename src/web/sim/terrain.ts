import type { FixtureName } from '../model/fixtures.ts';
import type { Point } from '../model/geometry.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import type { Scene } from '../scene/types.ts';

/**
Wo man gehen kann. Die Wiese wird in kleine Felder geteilt; gesperrt sind
Wasser, Gebäude, Beete und alles, was fest dasteht. Wege werden darauf
gesucht und danach begradigt, damit niemand im Zickzack läuft.
*/
const CELL = 4;
const COLUMNS = STAGE_WIDTH / CELL;
const ROWS = STAGE_HEIGHT / CELL;
/**
So nah am Wasser ist Schluss — sonst stünden die Füße schon drin.
*/
const WATER_MARGIN = 4;
const SIGHT_STEP = 1;
/**
Auf dem Weg geht es sich leichter als im Gras: so viel zählt dort ein Schritt.
*/
const TRAIL_COST = 0.55;
const TRAIL_HALF_WIDTH = 5;
/**
Kurze Strecken geht man geradewegs, ohne erst einen Weg zu suchen.
*/
const SHORT_WALK = 56;

/**
Wie viel Boden etwas Feststehendes belegt: halbe Breite und Tiefe hinter dem Fußpunkt.
*/
const FOOTPRINTS: Readonly<Record<FixtureName, readonly [half: number, depth: number]>> = {
  bench: [24, 6],
  well: [13, 10],
  tree: [5, 4],
  'fruit-tree': [5, 4],
  poplar: [4, 4],
  birch: [3, 3],
  bush: [10, 6],
  rock: [8, 5],
  stump: [6, 4],
  crate: [7, 6],
  sign: [3, 3],
  lantern: [2, 2],
};

export interface Terrain {
  readonly blocked: Uint8Array;
  /**
  Was ein Schritt auf dem Feld kostet: Wiese 1, Weg weniger.
  */
  readonly cost: Float32Array;
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(point.x - from.x - dx * t, point.y - from.y - dy * t);
}

function isOnTrail(scene: Scene, point: Point): boolean {
  return scene.trails.some((trail) =>
    trail.some((from, index) => {
      const to = trail[index + 1];
      return to !== undefined && distanceToSegment(point, from, to) <= TRAIL_HALF_WIDTH;
    }),
  );
}

function isInWater(scene: Scene, x: number, y: number): boolean {
  return scene.waters.some(
    (water) =>
      water.contains(x, y) ||
      water.contains(x - WATER_MARGIN, y) ||
      water.contains(x + WATER_MARGIN, y) ||
      water.contains(x, y - WATER_MARGIN) ||
      water.contains(x, y + WATER_MARGIN),
  );
}

function isBuiltOn(scene: Scene, x: number, y: number): boolean {
  const isInside = scene.obstacles.some(
    (area) => x >= area.left && x <= area.right && y >= area.top && y <= area.bottom,
  );
  return (
    isInside ||
    scene.fixtures.some((placement) => {
      const [half, depth] = FOOTPRINTS[placement.fixture];
      return Math.abs(x - placement.x) <= half && y <= placement.y + 1 && y >= placement.y - depth;
    })
  );
}

function build(scene: Scene): Terrain {
  const blocked = new Uint8Array(COLUMNS * ROWS);
  const cost = new Float32Array(COLUMNS * ROWS).fill(1);
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const x = column * CELL + CELL / 2;
      const y = row * CELL + CELL / 2;
      const isClosed = y < scene.landTop(x) || isInWater(scene, x, y) || isBuiltOn(scene, x, y);
      blocked[row * COLUMNS + column] = isClosed ? 1 : 0;
      cost[row * COLUMNS + column] = isOnTrail(scene, { x, y }) ? TRAIL_COST : 1;
    }
  }
  return { blocked, cost };
}

const TERRAINS = new WeakMap<Scene, Terrain>();

export function terrainOf(scene: Scene): Terrain {
  let terrain = TERRAINS.get(scene);
  if (terrain === undefined) {
    terrain = build(scene);
    TERRAINS.set(scene, terrain);
  }
  return terrain;
}

function cellOf(point: Point): number {
  const column = Math.min(COLUMNS - 1, Math.max(0, Math.floor(point.x / CELL)));
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor(point.y / CELL)));
  return row * COLUMNS + column;
}

function centerOf(cell: number): Point {
  return {
    x: (cell % COLUMNS) * CELL + CELL / 2,
    y: Math.floor(cell / COLUMNS) * CELL + CELL / 2,
  };
}

export function isBlocked(terrain: Terrain, point: Point): boolean {
  const isOutside = point.x < 0 || point.x >= STAGE_WIDTH || point.y < 0 || point.y >= STAGE_HEIGHT;
  return isOutside || terrain.blocked[cellOf(point)] === 1;
}

/**
Eine Figur ist breiter als ein Punkt: geprüft wird die Linie samt einem Streifen links und rechts.
*/
const BODY_HALF_WIDTH = 1.5;

function isFineAlong(from: Point, to: Point, isFine: (point: Point) => boolean): boolean {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.ceil(distance / SIGHT_STEP);
  const sideX = distance === 0 ? 0 : (-(to.y - from.y) / distance) * BODY_HALF_WIDTH;
  const sideY = distance === 0 ? 0 : ((to.x - from.x) / distance) * BODY_HALF_WIDTH;
  for (let step = 0; step <= steps; step += 1) {
    const t = steps === 0 ? 0 : step / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    const isAllFine =
      isFine({ x, y }) &&
      isFine({ x: x + sideX, y: y + sideY }) &&
      isFine({ x: x - sideX, y: y - sideY });
    if (!isAllFine) {
      return false;
    }
  }
  return true;
}

/**
Kann man in gerader Linie von hier nach dort gehen, ohne Gesperrtes zu betreten?
*/
export function isClear(terrain: Terrain, from: Point, to: Point): boolean {
  return isFineAlong(from, to, (point) => !isBlocked(terrain, point));
}

/**
Freie Bahn auf gleichem Grund: so wird ein Weg begradigt, ohne dass er die Abkürzung übers Gras nimmt.
*/
function isEven(terrain: Terrain, from: Point, to: Point): boolean {
  const ground = terrain.cost[cellOf(from)];
  return isFineAlong(
    from,
    to,
    (point) => !isBlocked(terrain, point) && terrain.cost[cellOf(point)] === ground,
  );
}

const NEIGHBOURS: readonly (readonly [column: number, row: number, cost: number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

function neighboursOf(terrain: Terrain, cell: number): (readonly [cell: number, cost: number])[] {
  const column = cell % COLUMNS;
  const row = Math.floor(cell / COLUMNS);
  const isFree = (c: number, r: number): boolean =>
    c >= 0 && c < COLUMNS && r >= 0 && r < ROWS && terrain.blocked[r * COLUMNS + c] === 0;
  const found: (readonly [number, number])[] = [];
  for (const [dc, dr, cost] of NEIGHBOURS) {
    // Schräg nur, wenn beide Nachbarfelder frei sind — sonst schnitte der Weg eine Ecke.
    if (isFree(column + dc, row + dr) && isFree(column + dc, row) && isFree(column, row + dr)) {
      found.push([(row + dr) * COLUMNS + column + dc, cost]);
    }
  }
  return found;
}

/**
Das nächste freie Feld, in Ringen nach außen gesucht.
*/
function nearestFree(terrain: Terrain, point: Point): number | undefined {
  const start = cellOf(point);
  if (terrain.blocked[start] === 0) {
    return start;
  }
  const column = start % COLUMNS;
  const row = Math.floor(start / COLUMNS);
  let best: number | undefined;
  let bestDistance = Infinity;
  for (let r = Math.max(0, row - 12); r <= Math.min(ROWS - 1, row + 12); r += 1) {
    for (let c = Math.max(0, column - 12); c <= Math.min(COLUMNS - 1, column + 12); c += 1) {
      const cell = r * COLUMNS + c;
      const center = centerOf(cell);
      const distance = Math.hypot(center.x - point.x, center.y - point.y);
      if (!(terrain.blocked[cell] === 0 && distance < bestDistance)) {
        continue;
      }

      best = cell;
      bestDistance = distance;
    }
  }
  return best;
}

function estimate(from: number, to: number): number {
  const dc = Math.abs((from % COLUMNS) - (to % COLUMNS));
  const dr = Math.abs(Math.floor(from / COLUMNS) - Math.floor(to / COLUMNS));
  return (Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr)) * TRAIL_COST;
}

/**
Kürzester Weg über freie Felder (A*). Das Raster ist klein genug, dass die
offene Liste eine einfache Liste sein darf.
*/
function search(terrain: Terrain, start: number, goal: number): number[] | undefined {
  const cost = new Float32Array(COLUMNS * ROWS).fill(Infinity);
  const cameFrom = new Int32Array(COLUMNS * ROWS).fill(-1);
  const open = new Set<number>([start]);
  cost[start] = 0;
  while (open.size > 0) {
    let current = -1;
    let lowest = Infinity;
    for (const cell of open) {
      const total = (cost[cell] ?? Infinity) + estimate(cell, goal);
      if (!(total < lowest)) {
        continue;
      }

      lowest = total;
      current = cell;
    }
    if (current === goal) {
      const path = [goal];
      for (let cell = cameFrom[goal] ?? -1; cell !== -1; cell = cameFrom[cell] ?? -1) {
        path.unshift(cell);
      }
      return path;
    }
    open.delete(current);
    for (const [next, step] of neighboursOf(terrain, current)) {
      const reached = (cost[current] ?? Infinity) + step * (terrain.cost[next] ?? 1);
      if (!(reached < (cost[next] ?? Infinity))) {
        continue;
      }

      cost[next] = reached;
      cameFrom[next] = current;
      open.add(next);
    }
  }
  return undefined;
}

/**
Der fernste Punkt ab `index`, den man von `anchor` aus geradeaus erreicht.
*/
function farthestClear(
  terrain: Terrain,
  anchor: Point,
  points: readonly Point[],
  index: number,
): number {
  for (let probe = points.length - 1; probe > index; probe -= 1) {
    const candidate = points[probe];
    if (candidate !== undefined && isEven(terrain, anchor, candidate)) {
      return probe;
    }
  }
  return index;
}

/**
Lässt Zwischenpunkte weg, zwischen denen man ohnehin geradeaus gehen kann.
*/
function straighten(terrain: Terrain, points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  let anchor = points[0];
  let index = 1;
  while (anchor !== undefined && index < points.length) {
    const reach = farthestClear(terrain, anchor, points, index);
    anchor = points[reach];
    if (anchor !== undefined) {
      kept.push(anchor);
    }
    index = reach + 1;
  }
  return kept;
}

const MAX_CUT = 8;
const MIN_CUT = 2;

function toward(from: Point, to: Point, length: number): Point {
  const distance = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: from.x + ((to.x - from.x) / distance) * length,
    y: from.y + ((to.y - from.y) / distance) * length,
  };
}

/**
Nimmt Ecken die Schärfe: wo Platz ist, wird eine Ecke durch eine kurze Schräge ersetzt.
*/
function rounded(terrain: Terrain, from: Point, points: readonly Point[]): Point[] {
  const smooth: Point[] = [];
  let before = from;
  for (const [index, corner] of points.entries()) {
    const after = points[index + 1];
    if (after === undefined) {
      smooth.push(corner);
      break;
    }
    const cut = Math.min(
      MAX_CUT,
      Math.hypot(corner.x - before.x, corner.y - before.y) / 3,
      Math.hypot(after.x - corner.x, after.y - corner.y) / 3,
    );
    const entry = toward(corner, before, cut);
    const exit = toward(corner, after, cut);
    if (cut >= MIN_CUT && isClear(terrain, entry, exit)) {
      smooth.push(entry, exit);
    } else {
      smooth.push(corner);
    }
    before = corner;
  }
  return smooth;
}

/**
Der Weg von `from` nach `to` als Folge von Punkten, die nacheinander
anzulaufen sind; der letzte ist `to` selbst. Start und Ziel dürfen auf
Gesperrtem liegen (die Bank, das Ufer): dann führt der erste oder letzte
Schritt vom nächsten freien Feld dorthin.
*/
export function findPath(scene: Scene, from: Point, to: Point): Point[] {
  const terrain = terrainOf(scene);
  const isShort = Math.hypot(to.x - from.x, to.y - from.y) <= SHORT_WALK;
  if (isShort && isClear(terrain, from, to)) {
    return [{ x: to.x, y: to.y }];
  }
  const start = nearestFree(terrain, from);
  const goal = nearestFree(terrain, to);
  const cells =
    start === undefined || goal === undefined ? undefined : search(terrain, start, goal);
  if (cells === undefined) {
    return [{ x: to.x, y: to.y }];
  }
  const end = { x: to.x, y: to.y };
  const centers = cells.map((cell) => centerOf(cell));
  // Liegt das Ziel auf freiem Boden, wird es mit begradigt — sonst bliebe am Ende ein kleiner Haken.
  return isBlocked(terrain, end)
    ? [...rounded(terrain, from, straighten(terrain, [from, ...centers])), end]
    : rounded(terrain, from, straighten(terrain, [from, ...centers, end]));
}
