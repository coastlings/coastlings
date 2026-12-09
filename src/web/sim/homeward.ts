import type { AgentView } from '../../protocol/world.ts';

/**
Figuren, die jemand auf dieser Seite nach Hause geschickt hat. Der Agent selbst merkt davon nichts;
nur seine Figur geht. Meldet er sich wieder, kommt sie zurück. Gemerkt wird das nur im Speicher
dieser Seite.
*/
export class Homeward {
  /**
  Darf man diese Figur nach Hause schicken? Wer gerade arbeitet, käme beim nächsten Schritt ohnehin
  zurück; das Angebot gilt deshalb nur für Ruhende, Fertige, Dösende und Wartende.
  */
  static canSend(agent: AgentView): boolean {
    const isBusy = agent.state === 'working' || agent.state === 'thinking';
    return agent.state !== 'gone' && (agent.asleep || !isBusy);
  }

  /**
  Wann der Agent sich zuletzt gemeldet hatte, als seine Figur nach Hause geschickt wurde.
  */
  readonly #sent = new Map<string, number>();

  send(agent: AgentView): AgentView {
    this.#sent.set(agent.id, agent.lastSeen);
    return away(agent);
  }

  /**
  So soll die Seite den Agenten zeigen: auf dem Heimweg, solange er sich seitdem nicht gemeldet hat.
  */
  view(agent: AgentView): AgentView {
    const lastSeen = this.#sent.get(agent.id);
    if (lastSeen === undefined) {
      return agent;
    }
    if (agent.lastSeen > lastSeen) {
      this.#sent.delete(agent.id);
      return agent;
    }
    return away(agent);
  }

  forget(id: string): void {
    this.#sent.delete(id);
  }
}

function away(agent: AgentView): AgentView {
  return { ...agent, state: 'gone', activity: null, asleep: false, certainty: 'inferred' };
}
