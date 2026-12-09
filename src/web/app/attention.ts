import type { AgentView } from '../../protocol/world.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import { displayName } from '../render/labels.ts';
import type { Stage } from '../render/stage.ts';
import { actorAt, waitingAgents } from '../sim/pick.ts';
import type { Actor, Troupe } from '../sim/troupe.ts';
import type { Answers } from './answers.ts';
import { createCard } from './card.ts';

/**
Was die Seite um das Bild herum tut, damit niemand übersehen wird: die Liste
der Wartenden am Rand, die Zahl im Titel des Fensters und das Kärtchen, das
sagt, wer eine Figur ist.
*/
export interface AttentionParts {
  readonly canvas: HTMLCanvasElement;
  readonly alerts: HTMLUListElement;
  readonly card: HTMLElement;
  readonly troupe: Troupe;
  readonly agents: ReadonlyMap<string, AgentView>;
  /**
  Hat die Figur eine offene Frage, öffnet der Klick das Fenster zum Antworten.
  */
  readonly answers: Answers;
  /**
  Die Uhr des Servers, nach der sich „seit wann“ richtet.
  */
  readonly now: () => number;
  /**
  Schickt die Figur nach Hause; der Agent selbst merkt davon nichts.
  */
  readonly sendHome: (id: string) => void;
}

const TITLE = document.title;

function stagePoint(canvas: HTMLCanvasElement, event: MouseEvent): { x: number; y: number } {
  const box = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - box.left) / box.width) * STAGE_WIDTH,
    y: ((event.clientY - box.top) / box.height) * STAGE_HEIGHT,
  };
}

export interface Attention {
  /**
  Nach jeder Änderung am Bestand aufzurufen.
  */
  readonly refresh: () => void;
}

export function watchAttention(parts: AttentionParts, stage: Stage): Attention {
  const { canvas, alerts, card, troupe, agents, answers, now, sendHome } = parts;
  const shown = createCard({ card, canvas, stage, troupe, now, sendHome });

  const pick = (actor: Actor | undefined): void => {
    shown.pin(actor);
    if (actor !== undefined && answers.hasAsk(actor.id)) {
      answers.open(actor.agent);
    }
  };
  const find = (id: string): Actor | undefined => troupe.actors.find((actor) => actor.id === id);

  canvas.addEventListener('click', (event) => {
    pick(actorAt(troupe.actors, stagePoint(canvas, event)));
  });
  canvas.addEventListener('mousemove', (event) => {
    const actor = actorAt(troupe.actors, stagePoint(canvas, event));
    canvas.classList.toggle('is-pointing', actor !== undefined);
    shown.hover(actor);
  });
  canvas.addEventListener('mouseleave', () => {
    shown.hover(undefined);
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      shown.pin(undefined);
    }
  });

  return {
    refresh(): void {
      const waiting = waitingAgents(agents.values());
      document.title = waiting.length === 0 ? TITLE : `(${waiting.length}) ${TITLE}`;
      alerts.replaceChildren(
        ...waiting.map((agent) => {
          const item = document.createElement('li');
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = answers.hasAsk(agent.id)
            ? `${displayName(agent)} ${answers.chipText}`
            : `${displayName(agent)} wartet auf dich`;
          button.addEventListener('click', () => {
            pick(find(agent.id));
          });
          item.append(button);
          return item;
        }),
      );
      alerts.hidden = waiting.length === 0;
    },
  };
}
