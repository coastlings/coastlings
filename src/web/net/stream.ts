import type { AskNotice } from '../../protocol/asks.ts';
import { isRecord } from '../../protocol/event.ts';
import type { AgentView } from '../../protocol/world.ts';

/**
Die Verbindung zum Server: ein Datenstrom nur in eine Richtung. Der Browser
hört zu und verbindet sich bei Abbruch selbst neu; senden muss er nie.
*/

export type Connection = 'verbinde' | 'verbunden' | 'getrennt';

export interface StreamHandlers {
  /**
  Der ganze Bestand und die Uhr des Servers, falls er sie mitschickt.
  */
  readonly onSnapshot: (agents: readonly AgentView[], serverNow: number | undefined) => void;
  readonly onUpsert: (agent: AgentView) => void;
  readonly onRemove: (id: string) => void;
  readonly onConnection: (state: Connection) => void;
  /**
  Welche Fragen offen sind — ohne ihren Inhalt.
  */
  readonly onAsks: (notices: readonly AskNotice[]) => void;
}

/**
Der Server ist die eigene Gegenstelle; geprüft wird nur, dass die Form grob stimmt.
*/
function isAgentView(value: unknown): value is AgentView {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['name'] === 'string' &&
    typeof value['state'] === 'string' &&
    typeof value['asleep'] === 'boolean'
  );
}

/**
Ein älterer Server schickt noch kein `firstSeen`; dann zählt das Alter ab dem jetzigen Zustand.
*/
function withFirstSeen(agent: AgentView): AgentView {
  const { firstSeen } = agent as Partial<AgentView>;
  return firstSeen === undefined ? { ...agent, firstSeen: agent.since } : agent;
}

function isAskNotice(value: unknown): value is AskNotice {
  return isRecord(value) && typeof value['id'] === 'string' && typeof value['agentId'] === 'string';
}

function asksOf(data: unknown): AskNotice[] {
  return isRecord(data) && Array.isArray(data['asks']) ? data['asks'].filter(isAskNotice) : [];
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function openStream(url: string, handlers: StreamHandlers): () => void {
  handlers.onConnection('verbinde');
  const source = new EventSource(url);
  source.addEventListener('open', () => {
    handlers.onConnection('verbunden');
  });
  source.addEventListener('error', () => {
    handlers.onConnection('getrennt');
  });
  source.addEventListener('snapshot', (event) => {
    const data = parse(event.data as string);
    if (isRecord(data) && Array.isArray(data['agents'])) {
      const serverNow = typeof data['now'] === 'number' ? data['now'] : undefined;
      handlers.onSnapshot(
        data['agents'].filter(isAgentView).map((agent) => withFirstSeen(agent)),
        serverNow,
      );
    }
    handlers.onAsks(asksOf(data));
  });
  source.addEventListener('upsert', (event) => {
    const data = parse(event.data as string);
    if (isAgentView(data)) {
      handlers.onUpsert(withFirstSeen(data));
    }
  });
  source.addEventListener('asks', (event) => {
    handlers.onAsks(asksOf(parse(event.data as string)));
  });
  source.addEventListener('remove', (event) => {
    const data = parse(event.data as string);
    if (isRecord(data) && typeof data['id'] === 'string') {
      handlers.onRemove(data['id']);
    }
  });
  return () => {
    source.close();
  };
}
