import type { Activity, AgentEvent, AgentState } from './event.ts';
import { createRandom } from './names.ts';

/**
Vorführbetrieb: ein paar erfundene Agenten, die so tun, als würden sie
arbeiten. Dient zum Ansehen, für Bildschirmfotos und als Prüfmaterial —
mit gleichem Startwert kommt immer dieselbe Folge heraus.
*/

interface DemoAgent {
  readonly id: string;
  readonly name: string;
  readonly project: string;
  readonly parentId?: string;
  state: AgentState;
  /**
  Wann der nächste Zustandswechsel fällig ist.
  */
  nextAt: number;
  /**
  Unteragenten verabschieden sich nach einer Weile.
  */
  leavesAt?: number;
}

const CAST = [
  { id: 'demo-ada', name: 'Ada', project: 'BC' },
  { id: 'demo-emil', name: 'Emil', project: 'BC' },
  { id: 'demo-jule', name: 'Jule', project: 'AF' },
  { id: 'demo-ole', name: 'Ole', project: 'CL' },
  { id: 'demo-runa', name: 'Runa', project: 'CL' },
] as const;

const ACTIVITY_LABELS: readonly (readonly [Activity, string])[] = [
  ['read', 'Read'],
  ['edit', 'Edit'],
  ['edit', 'Write'],
  ['shell', 'Bash'],
  ['search', 'Grep'],
  ['web', 'WebSearch'],
];

/**
Wohin es von einem Zustand aus weitergeht, mit Gewichten — grob einem echten Arbeitstag nachempfunden.
*/
const TRANSITIONS: Readonly<Record<AgentState, readonly (readonly [AgentState, number])[]>> = {
  idle: [
    ['thinking', 5],
    ['idle', 2],
  ],
  thinking: [
    ['working', 8],
    ['waiting', 1],
    ['done', 1],
  ],
  working: [
    ['thinking', 6],
    ['working', 4],
    ['waiting', 1],
    ['error', 0.4],
    ['done', 1.5],
  ],
  waiting: [['thinking', 1]],
  blocked: [['thinking', 1]],
  error: [['thinking', 1]],
  done: [['idle', 1]],
  gone: [['gone', 1]],
};

/**
Wie lange ein Zustand ungefähr dauert: [mindestens, höchstens] in Millisekunden.
*/
const DURATIONS: Readonly<Record<AgentState, readonly [number, number]>> = {
  idle: [8000, 26_000],
  thinking: [3000, 9000],
  working: [4000, 14_000],
  waiting: [9000, 22_000],
  blocked: [9000, 20_000],
  error: [6000, 12_000],
  done: [8000, 16_000],
  gone: [1000, 1000],
};

export interface Demo {
  /**
  Liefert alle Ereignisse, die bis `now` fällig geworden sind.
  */
  next(now: number): AgentEvent[];
}

export function createDemo(seed: number, startAt: number): Demo {
  const random = createRandom(seed);
  const agents: DemoAgent[] = [];
  let counter = 0;
  let nextHelperAt = startAt + 20_000;

  const between = (range: readonly [number, number]): number =>
    range[0] + random() * (range[1] - range[0]);

  const pick = <T>(options: readonly (readonly [T, number])[]): T => {
    const total = options.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = random() * total;
    for (const [value, weight] of options) {
      roll -= weight;
      if (roll <= 0) {
        return value;
      }
    }
    const last = options.at(-1);
    if (last === undefined) {
      throw new Error('Auswahl ohne Möglichkeiten');
    }
    return last[0];
  };

  const emit = (agent: DemoAgent, now: number): AgentEvent => {
    counter += 1;
    const work =
      agent.state === 'working' ? pick(ACTIVITY_LABELS.map((entry) => [entry, 1])) : null;
    return {
      id: `demo-${counter}`,
      time: now,
      source: 'vorführung',
      agentId: agent.id,
      agentName: agent.name,
      project: agent.project,
      state: agent.state,
      certainty: 'reported',
      ...(agent.parentId !== undefined && { parentId: agent.parentId }),
      ...(work !== null && { activity: work[0], label: work[1] }),
    };
  };

  return {
    next(now: number): AgentEvent[] {
      const events: AgentEvent[] = [];
      // Die Stammbesetzung trifft nach und nach ein, nicht alle auf einen Schlag.
      const expected = Math.min(CAST.length, 1 + Math.floor((now - startAt) / 2500));
      while (agents.filter((agent) => agent.parentId === undefined).length < expected) {
        const role = CAST[agents.filter((agent) => agent.parentId === undefined).length];
        if (role === undefined) {
          break;
        }
        const agent: DemoAgent = { ...role, state: 'idle', nextAt: now + between([2000, 9000]) };
        agents.push(agent);
        events.push(emit(agent, now));
      }
      // Ab und zu holt sich jemand Hilfe: ein Unteragent kommt, arbeitet und geht wieder.
      if (now >= nextHelperAt) {
        nextHelperAt = now + between([25_000, 60_000]);
        const parents = agents.filter((agent) => agent.parentId === undefined);
        const parent = parents[Math.floor(random() * parents.length)];
        const helpers = agents.filter((agent) => agent.parentId !== undefined).length;
        if (parent !== undefined && helpers < 3) {
          counter += 1;
          const helper: DemoAgent = {
            id: `${parent.id}/helfer-${counter}`,
            name: 'Helfer',
            project: parent.project,
            parentId: parent.id,
            state: 'working',
            nextAt: now + between(DURATIONS.working),
            leavesAt: now + between([20_000, 45_000]),
          };
          agents.push(helper);
          events.push(emit(helper, now));
        }
      }
      const staying: DemoAgent[] = [];
      for (const agent of agents) {
        if (agent.leavesAt !== undefined && now >= agent.leavesAt) {
          agent.state = 'gone';
          events.push(emit(agent, now));
          continue;
        }
        staying.push(agent);
        if (!(now >= agent.nextAt)) {
          continue;
        }

        agent.state = pick(TRANSITIONS[agent.state]);
        agent.nextAt = now + between(DURATIONS[agent.state]);
        events.push(emit(agent, now));
      }
      agents.splice(0, agents.length, ...staying);
      return events;
    },
  };
}
