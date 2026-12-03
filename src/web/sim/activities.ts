import { hashText } from '../../protocol/names.ts';
import type { AgentView } from '../../protocol/world.ts';
import type { GearName } from '../art/gear.ts';
import type { Place } from '../model/places.ts';
import type { Pose } from '../model/poses.ts';

/**
Der Katalog der Tätigkeiten. Jede Figur wählt passend zu dem, was ihr Agent
gerade tut, eine davon aus — so sieht die Wiese nie zweimal gleich aus, und
trotzdem erkennt man auf einen Blick, was los ist: Ort und Sprechblase
bleiben je Lage dieselben, nur das Wie wechselt.
*/

/**
Die Lage eines Agenten, auf die es für die Figur ankommt.
*/
export type Situation =
  | 'idle'
  | 'thinking'
  | 'read'
  | 'edit'
  | 'shell'
  | 'search'
  | 'web'
  | 'other'
  | 'waiting'
  | 'blocked'
  | 'error'
  | 'done'
  | 'asleep';

export const SITUATIONS: readonly Situation[] = [
  'idle',
  'thinking',
  'read',
  'edit',
  'shell',
  'search',
  'web',
  'other',
  'waiting',
  'blocked',
  'error',
  'done',
  'asleep',
];

/**
Ein Takt: diese Haltung für so viele Sekunden. Die Takte laufen im Kreis.
*/
type Beat = readonly [pose: Pose, seconds: number];

export interface Activity {
  readonly id: string;
  /**
  Was die Figur tut, als Satzende: „Ada …“.
  */
  readonly title: string;
  readonly situation: Situation;
  readonly place: Place;
  readonly beats: readonly Beat[];
  readonly gear?: GearName;
  /**
  Die Figur bleibt nicht am Platz, sondern zieht über die Wiese.
  */
  readonly roam?: boolean;
  /**
  Die Figur steigt am Platz hinauf (Turm, Leiter).
  */
  readonly climb?: boolean;
  /**
  Die Figur hüpft dabei.
  */
  readonly bounce?: boolean;
}

const SIT: readonly Beat[] = [['sit', 10]];
const STAND: readonly Beat[] = [['stand', 10]];
const KNEEL: readonly Beat[] = [['kneel', 10]];
/**
Sitzen mit Tasse, wie die Picknickgäste im Easteregg.
*/
const SIP: readonly Beat[] = [
  ['sip-start', 0.45],
  ['sip', 1.85],
  ['sip-start', 0.45],
  ['sit', 14.25],
];
const WATCH: readonly Beat[] = [
  ['look', 3],
  ['stand', 10],
];
const WATCH_OFTEN: readonly Beat[] = [
  ['look', 2.4],
  ['stand', 1.6],
];
/**
Arbeit am Boden: meist kniend, nur ab und zu einmal aufstehen und sich strecken.
Wer ständig auf und ab geht, sieht aus, als mache er Kniebeugen.
*/
const TEND: readonly Beat[] = [
  ['kneel', 16],
  ['bend', 0.8],
  ['stand', 4],
  ['bend', 0.8],
];
/**
Arbeit im Stehen, bei der man sich hin und wieder bückt.
*/
const STOOP: readonly Beat[] = [
  ['stand', 7],
  ['bend', 2.5],
];
const SHOOT: readonly Beat[] = [
  ['camera-ready', 1],
  ['photo', 3],
  ['camera-ready', 1],
  ['stand', 6],
];
const HOLD: readonly Beat[] = [['camera-ready', 10]];
const RAISE: readonly Beat[] = [['look', 10]];
const SWING: readonly Beat[] = [
  ['look', 0.9],
  ['bend', 0.7],
  ['stand', 2.4],
];
const WAVE: readonly Beat[] = [
  ['look', 0.5],
  ['sip-start', 0.5],
];

type Entry = readonly [
  id: string,
  title: string,
  place: Place,
  beats: readonly Beat[],
  gear?: GearName | undefined,
  flag?: 'roam' | 'climb' | 'bounce',
];

const CATALOGUE: Readonly<Record<Situation, readonly Entry[]>> = {
  idle: [
    ['bank-tasse', 'sitzt auf der Bank und trinkt etwas', 'bench', SIP],
    ['bank-aussicht', 'sitzt auf der Bank und schaut aufs Wasser', 'bench', SIT],
    ['wolken', 'schaut den Wolken nach', 'open', SIT],
    ['steine-springen', 'lässt Steine übers Wasser springen', 'shore', STOOP, 'skipping-stones'],
    ['hund', 'krault den Hund', 'open', KNEEL, 'dog'],
    ['blumen', 'pflückt Blumen', 'open', TEND, 'bouquet'],
    ['drachen', 'lässt einen Drachen steigen', 'open', RAISE, 'kite'],
    ['ball', 'spielt mit einem Ball', 'open', STOOP, 'ball'],
    ['seifenblasen', 'macht Seifenblasen', 'open', [['sip', 10]], 'bubbles'],
    ['voegel', 'füttert die Vögel', 'fence', STOOP, 'birds'],
  ],
  thinking: [
    ['auf-und-ab', 'geht auf und ab', 'open', WATCH, undefined, 'roam'],
    ['ausschau', 'hält Ausschau', 'fence', WATCH],
    ['am-zaun', 'steht am Zaun und denkt nach', 'fence', STAND],
    ['runde', 'dreht eine Runde über die Wiese', 'open', STAND, undefined, 'roam'],
    ['notizbuch', 'kritzelt in ein Notizbuch', 'tree', SIT, 'notebook'],
    [
      'sandzeichnung',
      'zeichnet mit einem Stock in den Sand',
      'open',
      [['bend', 10]],
      'sand-drawing',
    ],
    ['kiesel', 'stapelt Kiesel', 'shore', KNEEL, 'pebbles'],
    ['muenze', 'wirft eine Münze', 'open', [['sip-start', 10]], 'coin'],
    ['wolken-zaehlen', 'zählt die Wolken', 'open', RAISE],
    ['grashalm', 'kaut auf einem Grashalm', 'bench', SIT, 'grass-blade'],
  ],
  read: [
    ['buch', 'liest unter dem Baum', 'tree', SIT, 'book'],
    ['zeitung', 'liest Zeitung auf der Bank', 'bench', SIT, 'newspaper'],
    ['karte', 'studiert eine Karte', 'open', HOLD, 'map'],
    ['aushang', 'liest den Aushang am Haus', 'house', WATCH, 'notice'],
    ['brief-lesen', 'liest einen Brief', 'bench', SIT, 'letter'],
    ['waelzer', 'blättert in einem dicken Wälzer', 'tree', KNEEL, 'tome'],
    ['plan', 'entrollt einen Plan', 'open', KNEEL, 'blueprint'],
    ['beetschilder', 'liest die Schilder im Beet', 'bed', [['bend', 10]], 'plant-labels'],
  ],
  edit: [
    ['gaertnern', 'gärtnert am Beet', 'bed', TEND],
    ['giessen', 'gießt die Pflanzen', 'bed', STOOP, 'watering-can'],
    ['zaun-streichen', 'streicht den Zaun', 'fence', STOOP, 'paint'],
    ['malen', 'malt an der Staffelei', 'open', HOLD, 'easel'],
    ['schnitzen', 'schnitzt an einem Stück Holz', 'tree', SIT, 'whittling'],
    ['vogelhaus', 'zimmert ein Vogelhaus', 'house', TEND, 'birdhouse'],
    ['stricken', 'strickt', 'bench', SIT, 'knitting'],
    ['brief-schreiben', 'schreibt einen Brief', 'bench', SIT, 'writing'],
    ['wegplatten', 'setzt Wegplatten', 'open', TEND, 'paving'],
    ['setzling', 'pflanzt einen Setzling', 'open', TEND, 'sapling'],
    ['harken', 'harkt das Beet', 'bed', STAND, 'rake'],
    ['kranz', 'bindet einen Kranz', 'tree', SIT, 'wreath'],
  ],
  shell: [
    ['turm', 'steigt hinauf und sieht nach dem Rechten', 'tower', STAND, undefined, 'climb'],
    ['holz-hacken', 'hackt Holz', 'corner', SWING, 'axe'],
    ['saegen', 'sägt ein Brett', 'house', [['bend', 10]], 'saw'],
    ['schubkarre', 'schiebt die Schubkarre', 'open', STAND, 'wheelbarrow', 'roam'],
    ['tuer', 'repariert die Tür', 'house', KNEEL, 'toolbox'],
    ['netz', 'flickt ein Netz', 'shore', SIT, 'net'],
    ['fegen', 'fegt den Weg', 'open', STAND, 'broom'],
    ['kisten', 'trägt Kisten', 'open', HOLD, 'carried-crate', 'roam'],
    ['seil', 'wickelt ein Seil auf', 'shore', KNEEL, 'rope'],
    ['schleifen', 'schleift Werkzeug', 'house', [['bend', 10]], 'grindstone'],
    ['fahne-aufziehen', 'zieht die Fahne auf', 'open', WAVE, 'flagpole'],
  ],
  search: [
    ['angeln', 'angelt', 'shore', SIT, 'fishing-rod'],
    ['fernglas', 'sucht mit dem Fernglas den Horizont ab', 'fence', RAISE, 'binoculars'],
    ['kescher', 'ist mit dem Kescher unterwegs', 'open', RAISE, 'butterfly-net', 'roam'],
    ['graben', 'gräbt nach etwas', 'open', STOOP, 'spade'],
    ['lupe', 'sucht mit der Lupe im Gras', 'open', KNEEL, 'magnifier'],
    ['steine-umdrehen', 'schaut unter die Steine', 'corner', TEND, 'turned-stones'],
    ['pilze', 'sammelt Pilze', 'tree', TEND, 'mushrooms'],
    [
      'laterne-suchen',
      'leuchtet mit der Laterne ins Gebüsch',
      'corner',
      [['bend', 10]],
      'search-lantern',
    ],
    ['wuenschelrute', 'geht mit der Wünschelrute', 'open', HOLD, 'dowsing-rod', 'roam'],
    ['muscheln', 'sammelt Muscheln am Ufer', 'shore', TEND, 'shells'],
  ],
  web: [
    ['fotografieren', 'fotografiert', 'fence', SHOOT],
    ['brieftaube', 'schickt eine Brieftaube los', 'open', RAISE, 'pigeon'],
    ['flaschenpost', 'wirft eine Flaschenpost ins Wasser', 'shore', STOOP, 'bottle'],
    ['lichtzeichen', 'gibt Lichtzeichen', 'fence', RAISE, 'signal-lamp'],
    ['flaggen', 'winkt mit Signalflaggen', 'fence', WAVE, 'signal-flags'],
    ['post', 'holt die Post', 'house', STOOP, 'mailbox'],
    ['fernrohr', 'schaut durchs Fernrohr', 'fence', HOLD, 'telescope'],
    ['radio', 'lauscht am Radio', 'bench', SIT, 'radio'],
    ['papierboot', 'setzt ein Papierboot aus', 'shore', KNEEL, 'paper-boat'],
  ],
  other: [
    ['werkeln', 'werkelt am Haus', 'house', TEND, 'toolbox'],
    ['jonglieren', 'jongliert', 'open', HOLD, 'juggling'],
    [
      'dehnen',
      'macht Dehnübungen',
      'open',
      [
        ['look', 2],
        ['bend', 2],
        ['stand', 1],
      ],
    ],
    ['kisten-sortieren', 'sortiert Kisten', 'house', STOOP, 'stacked-crates'],
    ['suppe', 'kocht Suppe über dem Feuer', 'corner', TEND, 'cooking-fire'],
    ['tee', 'kocht Tee', 'blanket', KNEEL, 'kettle'],
  ],
  waiting: [
    ['warten-ausschau', 'wartet auf dich und hält Ausschau', 'front', WATCH_OFTEN],
    ['winken', 'winkt dir', 'front', WAVE],
    ['glocke', 'läutet nach dir', 'front', WAVE, 'handbell'],
    ['schild', 'hält ein Schild hoch', 'front', RAISE, 'placard'],
    ['pfeifen', 'pfeift nach dir', 'front', [['sip', 10]], 'whistle-notes'],
    ['laterne-schwenken', 'schwenkt die Laterne', 'front', WAVE, 'swinging-lantern'],
    ['huepfen', 'hüpft auf der Stelle', 'front', WATCH_OFTEN, undefined, 'bounce'],
    ['fahne', 'schwenkt eine Fahne', 'front', RAISE, 'waving-flag'],
  ],
  blocked: [
    ['stumpf', 'sitzt da und wartet ab', 'corner', SIT],
    ['knoten', 'kämpft mit einem Knoten', 'corner', KNEEL, 'tangle'],
    ['schloss', 'rüttelt an einem Schloss', 'house', [['bend', 10]], 'padlock'],
    ['baumstamm', 'steht vor einem umgestürzten Stamm', 'corner', WATCH, 'fallen-log'],
    ['ratlos', 'dreht ratlos die Karte', 'corner', HOLD, 'puzzling-map'],
    ['daeumchen', 'dreht Däumchen', 'corner', SIT, 'pebbles'],
  ],
  error: [
    ['bedrueckt', 'hockt bedrückt da', 'corner', KNEEL],
    ['scherben', 'kehrt Scherben zusammen', 'corner', STOOP, 'shards'],
    ['regenwolke', 'steht unter einer Regenwolke', 'corner', STAND, 'rain-cloud'],
    ['eimer', 'flickt einen undichten Eimer', 'corner', KNEEL, 'leaky-bucket'],
    ['aepfel', 'sammelt verstreute Äpfel auf', 'corner', TEND, 'spilled-apples'],
    ['qualm', 'löscht ein qualmendes Feuer', 'corner', STOOP, 'smoking-fire'],
  ],
  done: [
    ['picknick', 'macht Picknick', 'blanket', SIP],
    ['kuchen', 'schneidet den Kuchen an', 'blanket', KNEEL, 'cake'],
    ['jubeln', 'freut sich', 'open', WAVE, 'confetti', 'bounce'],
    ['gitarre', 'spielt Gitarre', 'blanket', SIT, 'guitar'],
    [
      'tanzen',
      'tanzt',
      'open',
      [
        ['walk-1', 0.4],
        ['walk-5', 0.4],
      ],
      'music-notes',
      'bounce',
    ],
    ['aussicht', 'genießt die Aussicht', 'bench', SIP],
    ['fahne-hissen', 'hisst die Fahne', 'open', RAISE, 'flagpole'],
  ],
  asleep: [
    ['doesen-bank', 'döst auf der Bank', 'bench', SIT],
    ['doesen-baum', 'döst unter dem Baum', 'tree', SIT],
    ['doesen-decke', 'döst auf der Decke', 'blanket', SIT],
    ['doesen-feuer', 'döst am Feuer', 'corner', SIT, 'campfire'],
  ],
};

function toActivity(situation: Situation, entry: Entry): Activity {
  const [id, title, place, beats, gear, flag] = entry;
  return {
    id,
    title,
    situation,
    place,
    beats,
    ...(gear !== undefined && { gear }),
    ...(flag === 'roam' && { roam: true }),
    ...(flag === 'climb' && { climb: true }),
    ...(flag === 'bounce' && { bounce: true }),
  };
}

export const ACTIVITIES: readonly Activity[] = SITUATIONS.flatMap((situation) =>
  CATALOGUE[situation].map((entry) => toActivity(situation, entry)),
);

export function situationOf(agent: AgentView): Situation {
  if (agent.asleep) {
    return 'asleep';
  }
  switch (agent.state) {
    case 'working': {
      return agent.activity ?? 'other';
    }
    case 'gone': {
      return 'idle';
    }
    case 'idle':
    case 'thinking':
    case 'waiting':
    case 'blocked':
    case 'error':
    case 'done': {
      return agent.state;
    }
  }
}

/**
Nach so vielen Sekunden in derselben Lage sucht sich die Figur etwas Neues.
*/
export const CHANGE_AFTER_SECONDS = 150;

/**
Die Tätigkeiten für eine Lage, in einer Reihenfolge, die für jede Figur und
jeden Abschnitt anders, aber immer dieselbe ist — die erste, für die ein
Platz frei ist, wird genommen.
*/
export function activitiesFor(situation: Situation, agentId: string, round: number): Activity[] {
  const pool = ACTIVITIES.filter((activity) => activity.situation === situation);
  const start = hashText(`${agentId}:${situation}:${round}`) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)];
}

/**
Welche Haltung eine Tätigkeit zu einem Zeitpunkt zeigt.
*/
export function beatAt(activity: Activity, seconds: number): Pose {
  const total = activity.beats.reduce((sum, [, length]) => sum + length, 0);
  let remaining = ((seconds % total) + total) % total;
  for (const [pose, length] of activity.beats) {
    if (remaining < length) {
      return pose;
    }
    remaining -= length;
  }
  return activity.beats[0]?.[0] ?? 'stand';
}
