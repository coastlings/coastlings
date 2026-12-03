import type { Ask, AskNotice, Verdict } from '../../protocol/asks.ts';
import { isRecord } from '../../protocol/event.ts';
import type { AgentView } from '../../protocol/world.ts';
import { displayName } from '../render/labels.ts';

/**
Das Fenster, in dem ein gekoppeltes Gerät eine Frage beantwortet. Die Seite
entscheidet hier nichts selbst: ob dieses Gerät antworten darf, weiß allein der
Server. Der Text einer Frage stammt vom Agenten und wird nur als Text gezeigt.
*/
interface Capability {
  enabled: boolean;
  paired: boolean;
}

export interface Answers {
  /**
  Welche Fragen offen sind, wie der Server es allen mitteilt.
  */
  readonly setNotices: (notices: readonly AskNotice[]) => void;
  readonly hasAsk: (agentId: string) => boolean;
  readonly open: (agent: AgentView) => void;
  /**
  Was am Bildrand hinter dem Namen steht, wenn die Figur etwas wissen will.
  */
  readonly chipText: string;
}

async function getJson(path: string): Promise<unknown> {
  try {
    const response = await fetch(path);
    return response.ok ? ((await response.json()) as unknown) : undefined;
  } catch {
    // Kein Server dahinter (die Vorschau): dann gibt es auch nichts zu beantworten.
    return undefined;
  }
}

async function loadCapability(capability: Capability): Promise<void> {
  const body = await getJson('/v1/asks/access');
  if (!isRecord(body)) {
    return;
  }

  capability.enabled = body['enabled'] === true;
  capability.paired = body['paired'] === true;
}

async function postJson(path: string, body: unknown): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className !== undefined) {
    node.className = className;
  }
  return node;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = make('button', text, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function deviceLabel(): string {
  const isPhone = /Android|iPhone|iPad/u.test(navigator.userAgent);
  return `${isPhone ? 'Handy' : 'Rechner'} (${navigator.language})`;
}

/**
Überschrift, vollständiger Text und der Hinweis, wie viel das ist — damit nichts unbemerkt unten herausfällt.
*/
function describeAsk(agent: AgentView, ask: Ask): HTMLElement[] {
  const lines = ask.text.split('\n').length;
  const size = `${ask.text.length} Zeichen in ${lines} ${lines === 1 ? 'Zeile' : 'Zeilen'}`;
  return [
    make('h2', `${displayName(agent)} fragt: Darf ich „${ask.tool}“ ausführen?`),
    make('pre', ask.text),
    make('p', `Vollständig gezeigt: ${size}. Die Antwort gilt nur für diese eine Anfrage.`, 'hint'),
  ];
}

function codeInput(): HTMLInputElement {
  const input = make('input', '');
  input.inputMode = 'numeric';
  input.maxLength = 8;
  input.autocomplete = 'one-time-code';
  input.setAttribute('aria-label', 'Kopplungscode');
  return input;
}

export function createAnswers(dialog: HTMLDialogElement): Answers {
  const capability: Capability = { enabled: false, paired: false };
  let notices: readonly AskNotice[] = [];
  let shown: AgentView | undefined;

  const close = (): void => {
    shown = undefined;
    dialog.close();
  };
  const fill = (...children: Node[]): void => {
    dialog.replaceChildren(...children, button('Schließen', 'quiet', close));
    if (!dialog.open) {
      dialog.showModal();
    }
  };

  const answer = async (ask: Ask, verdict: Verdict): Promise<void> => {
    const response = await postJson(`/v1/asks/${ask.id}/answer`, { verdict });
    if (response.ok) {
      close();
      return;
    }
    fill(
      make('p', 'Die Frage ist nicht mehr offen — vermutlich wurde sie im Terminal beantwortet.'),
    );
  };

  const revoke = async (): Promise<void> => {
    await postJson('/v1/asks/devices/revoke', {});
    capability.paired = false;
    close();
  };

  const showAsk = (agent: AgentView, ask: Ask): void => {
    fill(
      ...describeAsk(agent, ask),
      button('Erlauben', 'allow', () => {
        void answer(ask, 'allow');
      }),
      button('Ablehnen', 'deny', () => {
        void answer(ask, 'deny');
      }),
      button('Alle Geräte entkoppeln', 'quiet', () => {
        void revoke();
      }),
    );
  };

  const showAsks = async (agent: AgentView): Promise<void> => {
    const body = await getJson('/v1/asks');
    const asks = isRecord(body) && Array.isArray(body['asks']) ? (body['asks'] as Ask[]) : [];
    const ask = asks.find((candidate) => candidate.agentId === agent.id);
    if (ask === undefined) {
      fill(make('p', `${displayName(agent)} hat gerade keine offene Frage.`));
      return;
    }
    showAsk(agent, ask);
  };

  const redeem = async (agent: AgentView, code: string): Promise<void> => {
    const response = await postJson('/v1/asks/pairing/redeem', { code, label: deviceLabel() });
    if (!response.ok) {
      fill(make('p', 'Der Code stimmt nicht oder ist abgelaufen.'));
      return;
    }
    capability.paired = true;
    await showAsks(agent);
  };

  const showCodeEntry = async (agent: AgentView): Promise<void> => {
    const response = await postJson('/v1/asks/pairing', {});
    if (!response.ok) {
      fill(make('p', 'Koppeln ist gerade nicht möglich. Bitte gleich noch einmal versuchen.'));
      return;
    }
    const input = codeInput();
    fill(
      make('h2', 'Dieses Gerät koppeln'),
      make(
        'p',
        'Der Code steht jetzt in der Ausgabe des Coastlings-Servers. Er gilt zwei Minuten.',
      ),
      input,
      button('Koppeln', 'allow', () => {
        void redeem(agent, input.value);
      }),
    );
    input.focus();
  };

  const showPairing = (agent: AgentView): void => {
    fill(
      make('h2', `${displayName(agent)} wartet auf eine Antwort`),
      make(
        'p',
        'Antworten darf nur ein gekoppeltes Gerät. Die Anfrage wird erst danach angezeigt.',
      ),
      button('Dieses Gerät koppeln', 'allow', () => {
        void showCodeEntry(agent);
      }),
    );
  };

  void loadCapability(capability);

  dialog.addEventListener('close', () => {
    shown = undefined;
  });

  return {
    chipText: 'fragt um Erlaubnis',
    setNotices(next): void {
      notices = next;
      // Ist die gezeigte Frage erledigt — hier oder im Terminal —, geht das Fenster zu.
      if (shown !== undefined && next.every((notice) => notice.agentId !== shown?.id)) {
        close();
      }
    },
    hasAsk: (agentId) => capability.enabled && notices.some((notice) => notice.agentId === agentId),
    open(agent): void {
      shown = agent;
      if (capability.paired) {
        void showAsks(agent);
      } else {
        showPairing(agent);
      }
    },
  };
}
