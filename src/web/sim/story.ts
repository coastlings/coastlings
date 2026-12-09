import type { Activity, AgentEvent, AgentState } from '../../protocol/event.ts';
import type { DayTime } from '../model/day-time.ts';

/**
Die Vorschau: ein fester Ablauf von einer halben Stunde, der sich wiederholt.
Zwei Akte mit derselben Besetzung, unterwegs durch alle Schauplätze zu wechselnden
Tageszeiten. Kein Zufall: wer zuschaut, sieht immer dieselbe Geschichte.
*/
export const STORY_SECONDS = 1800;
const ACT_SECONDS = STORY_SECONDS / 2;
/**
Die Schritte dauern doppelt so lang wie in den Mustern notiert: die Figuren sollen
ankommen und bei der Sache bleiben, statt nur unterwegs zu sein.
*/
const STEP_STRETCH = 2;

export interface Setting {
  readonly sceneId: string;
  readonly dayTime: DayTime;
}

type Step = readonly [seconds: number, state: AgentState, activity?: Activity];

const PATTERNS = {
  build: [
    [6, 'thinking'],
    [18, 'working', 'edit'],
    [12, 'working', 'shell'],
    [14, 'working', 'edit'],
    [10, 'working', 'shell'],
    [14, 'done'],
  ],
  research: [
    [8, 'thinking'],
    [14, 'working', 'read'],
    [16, 'working', 'search'],
    [14, 'working', 'web'],
    [6, 'thinking'],
    [12, 'working', 'read'],
    [14, 'done'],
  ],
  stuck: [
    [6, 'thinking'],
    [10, 'working', 'shell'],
    [14, 'error'],
    [8, 'thinking'],
    [14, 'working', 'edit'],
    [10, 'working', 'shell'],
    [12, 'done'],
  ],
  ask: [
    [6, 'thinking'],
    [12, 'working', 'edit'],
    [24, 'waiting'],
    [14, 'working', 'edit'],
    [12, 'done'],
  ],
  blocked: [
    [5, 'thinking'],
    [8, 'working', 'shell'],
    [18, 'blocked'],
    [6, 'thinking'],
    [10, 'working', 'shell'],
    [12, 'done'],
  ],
  rest: [[32, 'idle']],
} as const satisfies Record<string, readonly Step[]>;

type Pattern = keyof typeof PATTERNS;

interface Shift {
  readonly id: string;
  readonly name: string;
  readonly project: string;
  /**
  Welches Werkzeug die Figur vorstellt — an der Schriftfarbe des Namens zu erkennen.
  */
  readonly tool: string;
  readonly parent?: string;
  /**
  Sekunden nach Beginn des Akts.
  */
  readonly from: number;
  readonly until: number;
  readonly work: readonly Pattern[];
  /**
  Nur in diesem Akt; sonst in beiden.
  */
  readonly act?: number;
  /**
  Wann die Figur zur Welt kam, in Sekunden des Durchlaufs, je Akt; ohne Angabe bei ihrer Ankunft.
  */
  readonly born?: readonly [first: number, second: number];
}

/**
Die Stammbesetzung kommt in beiden Akten. Ada kommt zu Beginn als Kleinkind und ist im zweiten Akt
erwachsen, Emil wird darin hochbetagt; die Helfer sind Kleinkinder und Kinder.
*/
const CAST: readonly Shift[] = [
  {
    id: 'ada',
    tool: 'claude-code',
    name: 'Ada',
    project: 'BC',
    from: 2,
    until: 860,
    work: ['build', 'ask', 'research', 'rest', 'stuck'],
    born: [0, 0],
  },
  {
    id: 'emil',
    tool: 'claude-code',
    name: 'Emil',
    project: 'BC',
    from: 9,
    until: 850,
    work: ['research', 'build', 'rest', 'blocked'],
    born: [-4300, -4300],
  },
  {
    id: 'jule',
    tool: 'codex',
    name: 'Jule',
    project: 'AF',
    from: 21,
    until: 866,
    work: ['rest', 'stuck', 'build', 'ask', 'research'],
    born: [-6200, -6200],
  },
  {
    id: 'ole',
    tool: 'gemini',
    name: 'Ole',
    project: 'CL',
    from: 64,
    until: 690,
    work: ['build', 'research', 'rest'],
    born: [-540, 564],
  },
  {
    id: 'runa',
    tool: 'copilot',
    name: 'Runa',
    project: 'CL',
    from: 118,
    until: 856,
    work: ['ask', 'rest', 'build', 'research', 'blocked'],
    born: [-1700, -1700],
  },
  {
    id: 'fenja',
    tool: 'cursor',
    name: 'Fenja',
    project: 'WEB',
    from: 492,
    until: 870,
    work: ['research', 'rest', 'build', 'rest'],
    born: [492, 992],
  },
];

const PARENTS: Readonly<Record<string, Pick<Shift, 'tool' | 'project'>>> = {
  ada: { tool: 'claude-code', project: 'BC' },
  emil: { tool: 'claude-code', project: 'BC' },
  jule: { tool: 'codex', project: 'AF' },
  runa: { tool: 'copilot', project: 'CL' },
};

type HelperPlan = readonly [
  id: string,
  act: number,
  from: number,
  until: number,
  work: Pattern,
  born?: number,
];

/**
Helfer lösen einander ab, damit fast immer ein Kleinkind und ein Kind zu sehen sind.
*/
const HELPER_PLANS: readonly HelperPlan[] = [
  ['ada/helfer-1', 0, 118, 238, 'build'],
  ['emil/helfer-1', 0, 238, 356, 'research'],
  ['jule/helfer-1', 0, 356, 494, 'build'],
  ['runa/helfer-1', 0, 360, 612, 'stuck', 250],
  ['emil/helfer-2', 0, 612, 730, 'research'],
  ['jule/helfer-2', 0, 730, 856, 'build'],
  ['ada/helfer-3', 1, 8, 128, 'build'],
  ['emil/helfer-3', 1, 128, 246, 'research'],
  ['jule/helfer-3', 1, 246, 364, 'build'],
  ['ada/helfer-4', 1, 364, 482, 'stuck'],
  ['emil/helfer-4', 1, 482, 600, 'research'],
  ['jule/helfer-4', 1, 600, 718, 'build'],
  ['ada/helfer-5', 1, 718, 836, 'research'],
  ['emil/helfer-5', 1, 836, 866, 'build'],
  ['ada/helfer-6', 1, 10, 250, 'research', 790],
  ['emil/helfer-6', 1, 250, 488, 'build', 1030],
  ['jule/helfer-6', 1, 488, 726, 'stuck', 1268],
  ['runa/helfer-2', 1, 726, 866, 'build', 1506],
];

/**
Unteragenten heißen nach ihrer Art, wie Claude Code sie meldet.
*/
const HELPER_KINDS = ['Explore', 'Plan', 'general-purpose'] as const;

function helperOf([id, act, from, until, work, born]: HelperPlan): Shift {
  const parent = id.split('/', 1)[0] ?? 'ada';
  const number = Number(id.split('-').at(-1) ?? 0);
  return {
    id,
    name: HELPER_KINDS[number % HELPER_KINDS.length] ?? 'Explore',
    parent,
    ...(PARENTS[parent] ?? { tool: 'claude-code', project: 'BC' }),
    from,
    until,
    work: [work],
    act,
    ...(born !== undefined && { born: [born, born] }),
  };
}

const SHIFTS: readonly Shift[] = [...CAST, ...HELPER_PLANS.map((plan) => helperOf(plan))];

const TOOL_NAMES: Readonly<Record<Activity, string>> = {
  read: 'Read',
  edit: 'Edit',
  shell: 'Bash',
  search: 'Grep',
  web: 'WebSearch',
  other: 'Task',
};

/**
Eine Antwortmöglichkeit: was auf dem Knopf steht, und was die Figur dann tut.
*/
interface Choice {
  readonly label: string;
  /**
  Kennung der Tätigkeit, die die Figur daraufhin aufnimmt.
  */
  readonly wish: string;
  readonly activity: Activity;
}

/**
Eine Frage an den Menschen, wie Agenten sie stellen: ein Satz und ein paar Möglichkeiten.
*/
interface Question {
  readonly text: string;
  readonly choices: readonly Choice[];
}

const QUESTIONS: readonly Question[] = [
  {
    text: 'Am Wasser gäbe es zwei Dinge zu tun. Womit soll ich anfangen?',
    choices: [
      { label: 'Angeln', wish: 'angeln', activity: 'search' },
      { label: 'Muscheln sammeln', wish: 'muscheln', activity: 'search' },
      { label: 'Erst einmal Tee kochen', wish: 'tee', activity: 'other' },
    ],
  },
  {
    text: 'Der Zaun sieht blass aus. Was soll ich tun?',
    choices: [
      { label: 'Zaun streichen', wish: 'zaun-streichen', activity: 'edit' },
      { label: 'Lieber ein Vogelhaus bauen', wish: 'vogelhaus', activity: 'edit' },
      { label: 'So lassen und ein Bild davon malen', wish: 'malen', activity: 'edit' },
    ],
  },
  {
    text: 'Ich weiß nicht, wo ich suchen soll. Hast du einen Rat?',
    choices: [
      { label: 'Mit dem Fernglas am Zaun', wish: 'fernglas', activity: 'search' },
      { label: 'Unter den Steinen', wish: 'steine-umdrehen', activity: 'search' },
      { label: 'Mit der Lupe im Gras', wish: 'lupe', activity: 'search' },
    ],
  },
  {
    text: 'Das Beet braucht Pflege. Womit fange ich an?',
    choices: [
      { label: 'Gießen', wish: 'giessen', activity: 'edit' },
      { label: 'Harken', wish: 'harken', activity: 'edit' },
      { label: 'Einen Setzling pflanzen', wish: 'setzling', activity: 'edit' },
    ],
  },
  {
    text: 'Soll ich eine Nachricht losschicken?',
    choices: [
      { label: 'Ja, mit der Brieftaube', wish: 'brieftaube', activity: 'web' },
      { label: 'Ja, als Flaschenpost', wish: 'flaschenpost', activity: 'web' },
      { label: 'Nein, erst die Post holen', wish: 'post', activity: 'web' },
    ],
  },
  {
    text: 'Ich komme gut voran. Zeit für eine Pause — was meinst du?',
    choices: [
      { label: 'Picknick', wish: 'picknick', activity: 'other' },
      { label: 'Gitarre spielen', wish: 'gitarre', activity: 'other' },
      { label: 'Einen Drachen steigen lassen', wish: 'drachen', activity: 'other' },
    ],
  },
];

interface Cue {
  /**
  Sekunden nach Beginn eines Durchlaufs.
  */
  readonly at: number;
  readonly shift: Shift;
  readonly state: AgentState;
  readonly activity?: Activity;
  /**
  Wie lange dieser Schritt dauert, in Sekunden.
  */
  readonly lasts: number;
  readonly question?: Question;
}

function stepsOf(shift: Shift, turn: number): readonly Step[] {
  return PATTERNS[shift.work[turn % shift.work.length] ?? 'rest'];
}

/**
Im zweiten Akt beginnt jede Schicht mit einer anderen Aufgabe, damit er sich
nicht wie der erste anfühlt.
*/
function cuesOf(shift: Shift, act: number): Cue[] {
  const start = act * ACT_SECONDS;
  const cues: Cue[] = [{ at: start + shift.from, shift, state: 'idle', lasts: 4 }];
  let at = shift.from + 4;
  for (let turn = act; at < shift.until; turn += 1) {
    for (const [seconds, state, activity] of stepsOf(shift, turn)) {
      if (at < shift.until) {
        cues.push({
          at: start + at,
          shift,
          state,
          lasts: seconds * STEP_STRETCH,
          ...(activity !== undefined && { activity }),
        });
      }
      at += seconds * STEP_STRETCH;
    }
  }
  cues.push({ at: start + shift.until, shift, state: 'gone', lasts: 0 });
  return cues;
}

/**
Jede Rückfrage im Ablauf bekommt reihum eine der Fragen.
*/
function withQuestions(cues: readonly Cue[]): Cue[] {
  let asked = 0;
  return cues.map((cue) => {
    if (cue.state !== 'waiting') {
      return cue;
    }
    const question = QUESTIONS[asked % QUESTIONS.length];
    asked += 1;
    return question === undefined ? cue : { ...cue, question };
  });
}

export const STORY_CUES: readonly Cue[] = withQuestions(
  [0, 1]
    .flatMap((act) =>
      SHIFTS.filter((shift) => (shift.act ?? act) === act).flatMap((shift) => cuesOf(shift, act)),
    )
    .toSorted((first, second) => first.at - second.at),
);

/**
Jeder Schauplatz bekommt rund ein Siebtel des Durchlaufs.
*/
const SETTINGS: readonly (readonly [until: number, setting: Setting])[] = [
  [257, { sceneId: 'leuchtturm', dayTime: 'tag' }],
  [514, { sceneId: 'strand', dayTime: 'tag' }],
  [771, { sceneId: 'hafen', dayTime: 'abend' }],
  [1029, { sceneId: 'markt', dayTime: 'nacht' }],
  [1286, { sceneId: 'wiese', dayTime: 'tag' }],
  [1543, { sceneId: 'obstgarten', dayTime: 'abend' }],
  [STORY_SECONDS, { sceneId: 'bergsee', dayTime: 'nacht' }],
];

export function settingAt(second: number): Setting {
  const within = ((second % STORY_SECONDS) + STORY_SECONDS) % STORY_SECONDS;
  const found = SETTINGS.find(([until]) => within < until) ?? SETTINGS[0];
  if (found === undefined) {
    throw new Error('Ablauf ohne Schauplatz');
  }
  return found[1];
}

export interface Story {
  /**
  Liefert alle Ereignisse, die bis `now` fällig geworden sind.
  */
  next(now: number): AgentEvent[];
  setting(now: number): Setting;
  /**
  Die Frage, die diese Figur gerade stellt; `undefined`, wenn sie keine hat oder sie schon beantwortet ist.
  */
  questionFor(agentId: string): Question | undefined;
  /**
  Beantwortet die offene Frage. Liefert die gewählte Möglichkeit und wie viele Sekunden die Figur
  ihr nachgehen kann, bevor der Ablauf weitergeht.
  */
  answer(agentId: string, choice: number, now: number): Answered | undefined;
  /**
  Wann die Figur zur Welt kam, auf der Uhr von `now`. Am Ende eines Durchlaufs sind alle gegangen;
  im nächsten kommen sie wieder so jung wie beim ersten Mal.
  */
  firstSeenOf(agentId: string, now: number): number | undefined;
}

interface Answered {
  readonly choice: Choice;
  readonly seconds: number;
}

function toEvent(cue: Cue, serial: string, now: number): AgentEvent {
  return {
    id: `vorschau-${serial}`,
    time: now,
    source: cue.shift.tool,
    agentId: cue.shift.id,
    agentName: cue.shift.name,
    project: cue.shift.project,
    state: cue.state,
    certainty: 'reported',
    ...(cue.shift.parent !== undefined && { parentId: cue.shift.parent }),
    ...(cue.activity !== undefined && {
      activity: cue.activity,
      label: TOOL_NAMES[cue.activity],
    }),
  };
}

/**
`startAt` ist der Zeitpunkt, an dem der Ablauf bei Sekunde `offset` einsetzt.
Wer mittendrin einsteigt, bekommt den bisherigen Durchlauf auf einen Schlag
nachgeliefert und sieht sofort den richtigen Stand.
*/
export function createStory(startAt: number, offset = 0): Story {
  const start = Number.isFinite(offset)
    ? ((offset % STORY_SECONDS) + STORY_SECONDS) % STORY_SECONDS
    : 0;
  const origin = startAt - start * 1000;
  let loop = 0;
  let index = 0;
  let answers = 0;
  const asking = new Map<string, { readonly cue: Cue; readonly until: number }>();
  const pending: AgentEvent[] = [];
  const secondsAt = (now: number): number => Math.max(0, (now - origin) / 1000);
  const play = (cue: Cue, now: number): AgentEvent => {
    asking.delete(cue.shift.id);
    if (cue.question !== undefined) {
      const until = origin + (loop * STORY_SECONDS + cue.at + cue.lasts) * 1000;
      asking.set(cue.shift.id, { cue, until });
    }
    return toEvent(cue, `${loop}-${index}`, now);
  };
  return {
    next(now: number): AgentEvent[] {
      const seconds = secondsAt(now);
      const currentLoop = Math.floor(seconds / STORY_SECONDS);
      const events = pending.splice(0);
      const playUntil = (limit: number): void => {
        for (
          let cue = STORY_CUES[index];
          cue !== undefined && cue.at <= limit;
          cue = STORY_CUES[index]
        ) {
          events.push(play(cue, now));
          index += 1;
        }
      };
      if (loop < currentLoop) {
        // Jeder Durchlauf endet damit, dass alle gegangen sind — den Rest abspielen, dann vorspringen.
        playUntil(STORY_SECONDS);
        loop = currentLoop;
        index = 0;
      }
      playUntil(seconds - loop * STORY_SECONDS);
      return events;
    },
    setting: (now: number) => settingAt(secondsAt(now)),
    questionFor: (agentId) => asking.get(agentId)?.cue.question,
    firstSeenOf(agentId, now): number | undefined {
      const shift = SHIFTS.find((candidate) => candidate.id === agentId);
      if (shift === undefined) {
        return undefined;
      }
      const seconds = secondsAt(now);
      const round = Math.floor(seconds / STORY_SECONDS);
      const act = seconds - round * STORY_SECONDS < ACT_SECONDS ? 0 : 1;
      const born = shift.born?.[act] ?? act * ACT_SECONDS + shift.from;
      return origin + (round * STORY_SECONDS + born) * 1000;
    },
    answer(agentId, choiceIndex, now): Answered | undefined {
      const open = asking.get(agentId);
      const choice = open?.cue.question?.choices[choiceIndex];
      if (open === undefined || choice === undefined) {
        return undefined;
      }
      asking.delete(agentId);
      answers += 1;
      const working: Cue = { ...open.cue, state: 'working', activity: choice.activity };
      pending.push(toEvent(working, `antwort-${answers}`, now));
      return { choice, seconds: Math.max(0, (open.until - now) / 1000) };
    },
  };
}
