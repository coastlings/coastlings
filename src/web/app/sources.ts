import type { AskNotice } from '../../protocol/asks.ts';
import type { AgentEvent } from '../../protocol/event.ts';
import type { AgentView } from '../../protocol/world.ts';
import { WorldStore } from '../../protocol/world.ts';
import type { Connection } from '../net/stream.ts';
import { openStream } from '../net/stream.ts';
import type { Troupe } from '../sim/troupe.ts';

/**
Wohin neue Agentendaten gehen: Liste, Truppe und die Aufzählung neben dem Bild.
*/
export interface AgentTarget {
  readonly agents: Map<string, AgentView>;
  readonly troupe: Troupe;
  readonly writeRoster: () => void;
  readonly setAsks: (notices: readonly AskNotice[]) => void;
  /**
  Die Uhr des Servers, wie er sie mit dem Bestand schickt.
  */
  readonly syncClock: (serverNow: number) => void;
}

/**
Liefert Ereignisse ohne Server: die zufällige Vorführung oder der feste Vorschau-Ablauf.
*/
export interface LocalSource {
  readonly title: string;
  readonly next: (now: number) => AgentEvent[];
  /**
  Läuft nach jedem Takt, etwa um den Schauplatz nachzuführen.
  */
  readonly afterTick?: (now: number) => void;
  /**
  Passt einen Agenten an, bevor ihn die Seite sieht — etwa sein Alter in der Vorschau.
  */
  readonly adjust?: (agent: AgentView, now: number) => AgentView;
}

export function runLocal(
  source: LocalSource,
  status: HTMLOutputElement,
  target: AgentTarget,
): void {
  const { agents, troupe } = target;
  const world = new WorldStore();
  status.textContent = source.title;
  const tick = (): void => {
    const now = Date.now();
    const changes = [
      ...source.next(now).flatMap((event) => world.apply(event, now)),
      ...world.tick(now),
    ];
    for (const change of changes) {
      if (change.kind === 'upsert') {
        const agent = source.adjust?.(change.agent, now) ?? change.agent;
        agents.set(agent.id, agent);
        troupe.upsert(agent, performance.now());
      } else {
        agents.delete(change.id);
        troupe.remove(change.id);
      }
    }
    if (changes.length > 0) {
      target.writeRoster();
    }
    source.afterTick?.(now);
  };
  tick();
  setInterval(tick, 500);
}

export function runStream(status: HTMLOutputElement, target: AgentTarget): void {
  const { agents, troupe } = target;
  const showConnection = (state: Connection): void => {
    status.textContent =
      state === 'verbunden' ? '' : state === 'verbinde' ? 'verbinde …' : 'getrennt';
  };
  openStream('/v1/stream', {
    onConnection: showConnection,
    onAsks(notices): void {
      target.setAsks(notices);
      target.writeRoster();
    },
    onSnapshot(list, serverNow): void {
      if (serverNow !== undefined) {
        target.syncClock(serverNow);
      }
      agents.clear();
      for (const agent of list) {
        agents.set(agent.id, agent);
      }
      troupe.replaceAll(list, performance.now());
      target.writeRoster();
    },
    onUpsert(agent): void {
      agents.set(agent.id, agent);
      troupe.upsert(agent, performance.now());
      target.writeRoster();
    },
    onRemove(id): void {
      agents.delete(id);
      troupe.remove(id);
      target.writeRoster();
    },
  });
}
