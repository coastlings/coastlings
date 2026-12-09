import type { Activity, AgentEvent, AgentState, Certainty } from './event.ts';
import { friendlyName } from './names.ts';

/** Was die Wiese über einen Agenten weiß — das, was der Browser zu sehen bekommt. */
export interface AgentView {
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly source: string;
  readonly project: string | null;
  readonly state: AgentState;
  readonly activity: Activity | null;
  readonly label: string | null;
  readonly certainty: Certainty;
  /** Seit wann der aktuelle Zustand gilt (Millisekunden seit 1970). */
  readonly since: number;
  readonly lastSeen: number;
  /** Wann der Server den Agenten zum ersten Mal sah; bleibt fest. Danach richtet sich das Alter der Figur. */
  readonly firstSeen: number;
  /** Lange nichts gehört: die Figur döst, statt Arbeit vorzutäuschen. */
  readonly asleep: boolean;
}

export type Change =
  | { readonly kind: 'upsert'; readonly agent: AgentView }
  | { readonly kind: 'remove'; readonly id: string };

export interface WorldOptions {
  /** Schweigt ein arbeitender oder denkender Agent so lange, döst die Figur ein. */
  readonly busySilenceMs: number;
  readonly restSilenceMs: number;
  /** Nach so langem Schweigen verlässt die Figur die Wiese. */
  readonly forgetAfterMs: number;
  /** Wer auf den Menschen wartet, bleibt länger: sonst ginge gerade die Figur, die ruft. */
  readonly waitingForgetAfterMs: number;
  /** `done` wird nach dieser Zeit zu `idle`. */
  readonly doneLingerMs: number;
  /** So lange bleibt ein verabschiedeter Agent sichtbar, damit die Figur hinausgehen kann. */
  readonly goneLingerMs: number;
  readonly maxAgents: number;
  readonly rememberedEventIds: number;
}

const DEFAULT_WORLD_OPTIONS: WorldOptions = {
  busySilenceMs: 3 * 60 * 1000,
  restSilenceMs: 10 * 60 * 1000,
  forgetAfterMs: 5 * 60 * 1000,
  waitingForgetAfterMs: 45 * 60 * 1000,
  doneLingerMs: 45 * 1000,
  goneLingerMs: 20 * 1000,
  maxAgents: 40,
  rememberedEventIds: 2000,
};

/**
So viele gegangene Agenten behalten ihr Alter, falls sie sich wieder melden, und so lange.
*/
const REMEMBERED_AGES = 200;
const REMEMBER_AGE_MS = 45 * 60 * 1000;

interface Agent {
  id: string;
  name: string;
  parentId: string | null;
  source: string;
  project: string | null;
  state: AgentState;
  activity: Activity | null;
  label: string | null;
  certainty: Certainty;
  since: number;
  lastSeen: number;
  readonly firstSeen: number;
  asleep: boolean;
  /** Senderzeit des letzten angenommenen Ereignisses — verspätete ältere werden verworfen. */
  lastEventTime: number;
}

function toView(agent: Agent): AgentView {
  return {
    id: agent.id,
    name: agent.name,
    parentId: agent.parentId,
    source: agent.source,
    project: agent.project,
    state: agent.state,
    activity: agent.activity,
    label: agent.label,
    certainty: agent.certainty,
    since: agent.since,
    lastSeen: agent.lastSeen,
    firstSeen: agent.firstSeen,
    asleep: agent.asleep,
  };
}

function create(event: AgentEvent, receivedAt: number, firstSeen: number): Agent {
  return {
    id: event.agentId,
    name: event.agentName ?? friendlyName(event.agentId),
    parentId: event.parentId ?? null,
    source: event.source,
    project: event.project ?? null,
    state: event.state,
    activity: event.activity ?? null,
    label: event.label ?? null,
    certainty: event.certainty,
    since: receivedAt,
    lastSeen: receivedAt,
    firstSeen,
    asleep: false,
    lastEventTime: event.time,
  };
}

function update(agent: Agent, event: AgentEvent, receivedAt: number): void {
  if (agent.state !== event.state) {
    agent.since = receivedAt;
  }
  agent.lastEventTime = event.time;
  agent.lastSeen = receivedAt;
  agent.asleep = false;
  agent.state = event.state;
  agent.activity = event.activity ?? null;
  agent.label = event.label ?? null;
  agent.certainty = event.certainty;
  agent.source = event.source;
  agent.name = event.agentName ?? agent.name;
  agent.parentId = event.parentId ?? agent.parentId;
  agent.project = event.project ?? agent.project;
}

/**
 * Der Zustand der Wiese: wer da ist und was er tut. Rein im Speicher, ohne
 * Uhr und ohne Netz — die Zeit kommt von außen herein, damit alles prüfbar bleibt.
 */
export class WorldStore {
  readonly #agents = new Map<string, Agent>();
  readonly #seenIds = new Set<string>();
  /**
  Wann ein gegangener Agent zum ersten Mal gesehen wurde: meldet er sich wieder, kommt seine Figur
  im alten Alter zurück statt als Kleinkind. Nur im Speicher und nur für die letzten paar.
  */
  readonly #firstSeen = new Map<string, { readonly firstSeen: number; readonly until: number }>();
  readonly #options: WorldOptions;

  constructor(options: Partial<WorldOptions> = {}) {
    this.#options = { ...DEFAULT_WORLD_OPTIONS, ...options };
  }

  #age(agent: Agent, now: number): Change | undefined {
    if (agent.state === 'gone') {
      if (now - agent.since < this.#options.goneLingerMs) {
        return undefined;
      }
      this.#agents.delete(agent.id);
      this.#rememberAge(agent, now);
      return { kind: 'remove', id: agent.id };
    }
    const silence = now - agent.lastSeen;
    if (silence >= this.#forgetLimit(agent.state)) {
      Object.assign(agent, {
        state: 'gone',
        certainty: 'inferred',
        activity: null,
        label: null,
        since: now,
      });
    } else if (agent.state === 'done' && now - agent.since >= this.#options.doneLingerMs) {
      Object.assign(agent, { state: 'idle', certainty: 'inferred', since: now });
    } else if (!agent.asleep && silence >= this.#silenceLimit(agent.state)) {
      Object.assign(agent, { asleep: true, certainty: 'inferred' });
    } else {
      return undefined;
    }
    return { kind: 'upsert', agent: toView(agent) };
  }

  #rememberAge(agent: Agent, now: number): void {
    this.#firstSeen.delete(agent.id);
    this.#firstSeen.set(agent.id, { firstSeen: agent.firstSeen, until: now + REMEMBER_AGE_MS });
    const oldest = this.#firstSeen.keys().next();
    if (this.#firstSeen.size > REMEMBERED_AGES && oldest.done !== true) {
      this.#firstSeen.delete(oldest.value);
    }
  }

  #forgetLimit(state: AgentState): number {
    return state === 'waiting' || state === 'blocked'
      ? Math.max(this.#options.waitingForgetAfterMs, this.#options.forgetAfterMs)
      : this.#options.forgetAfterMs;
  }

  #silenceLimit(state: AgentState): number {
    switch (state) {
      case 'thinking':
      case 'working': {
        return this.#options.busySilenceMs;
      }
      case 'idle':
      case 'done':
      case 'error': {
        return this.#options.restSilenceMs;
      }
      case 'waiting':
      case 'blocked':
      case 'gone': {
        // Wer auf den Menschen wartet, wartet wirklich — das wird nicht weggedöst.
        return Infinity;
      }
    }
  }

  /**
  Ein Unteragent gehört zum Projekt seiner Sitzung — auch wenn er in einem eigenen Arbeitsordner läuft.
  */
  #inProject(event: AgentEvent): AgentEvent {
    const parent = event.parentId === undefined ? undefined : this.#agents.get(event.parentId);
    return parent === undefined || parent.project === null
      ? event
      : { ...event, project: parent.project };
  }

  #isDuplicate(eventId: string): boolean {
    if (this.#seenIds.has(eventId)) {
      return true;
    }
    this.#seenIds.add(eventId);
    if (this.#seenIds.size > this.#options.rememberedEventIds) {
      const oldest = this.#seenIds.values().next();
      if (oldest.done !== true) {
        this.#seenIds.delete(oldest.value);
      }
    }
    return false;
  }

  snapshot(): AgentView[] {
    return Array.from(this.#agents.values(), (agent) => toView(agent));
  }

  /** Nimmt ein Ereignis an. Liefert, was sich dadurch für Zuschauer ändert. */
  apply(event: AgentEvent, receivedAt: number): Change[] {
    if (this.#isDuplicate(event.id)) {
      return [];
    }
    const existing = this.#agents.get(event.agentId);
    if (existing === undefined) {
      if (event.state === 'gone' || this.#agents.size >= this.#options.maxAgents) {
        return [];
      }
      const remembered = this.#firstSeen.get(event.agentId);
      this.#firstSeen.delete(event.agentId);
      const firstSeen =
        remembered !== undefined && receivedAt < remembered.until
          ? remembered.firstSeen
          : receivedAt;
      const created = create(this.#inProject(event), receivedAt, firstSeen);
      this.#agents.set(created.id, created);
      return [{ kind: 'upsert', agent: toView(created) }];
    }
    if (event.time < existing.lastEventTime) {
      return [];
    }
    update(existing, this.#inProject(event), receivedAt);
    return [{ kind: 'upsert', agent: toView(existing) }];
  }

  /**
   * Lässt die Zeit wirken: Fertige ruhen sich aus, Schweigende dösen ein,
   * Verschwundene gehen. Hooks melden keinen Absturz — das hier ist das Netz darunter.
   */
  tick(now: number): Change[] {
    const changes: Change[] = [];
    for (const agent of this.#agents.values()) {
      const change = this.#age(agent, now);
      if (change !== undefined) {
        changes.push(change);
      }
    }
    return changes;
  }
}
