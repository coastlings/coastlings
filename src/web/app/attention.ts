import type { AgentView } from '../../protocol/world.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../model/geometry.ts';
import { describe, displayName, sourceColor, stageWord } from '../render/labels.ts';
import type { Stage } from '../render/stage.ts';
import { actorAt, sinceText, waitingAgents } from '../sim/pick.ts';
import type { Actor, Troupe } from '../sim/troupe.ts';
import type { Answers } from './answers.ts';

/**
Was die Seite um das Bild herum tut, damit niemand übersehen wird: die Liste
der Wartenden am Rand, die Zahl im Titel des Fensters und das Kärtchen, das
beim Klick auf eine Figur sagt, wer das ist.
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
}

const TITLE = document.title;

function line(text: string, className: string): HTMLParagraphElement {
  const paragraph = document.createElement('p');
  paragraph.className = className;
  paragraph.textContent = text;
  return paragraph;
}

function fillCard(card: HTMLElement, actor: Actor, now: number): void {
  const { agent } = actor;
  const where = [agent.project, agent.source].filter((part) => part !== null && part !== '');
  const doing =
    actor.activity === null
      ? `${describe(agent)}.`
      : `${describe(agent)} — die Figur ${actor.activity.title}.`;
  const meta = [sinceText(agent.since, now), stageWord(actor.stage), ...where].join(' · ');
  card.replaceChildren(
    line(displayName(agent), 'card-name'),
    line(doing, 'card-doing'),
    line(meta, 'card-meta'),
  );
  card.classList.toggle('is-waiting', agent.state === 'waiting');
  const name = card.firstElementChild;
  if (name instanceof HTMLElement) {
    name.style.color = sourceColor(agent.source);
  }
}

function placeCard(card: HTMLElement, canvas: HTMLCanvasElement, actor: Actor): void {
  const box = canvas.getBoundingClientRect();
  const unit = box.width / STAGE_WIDTH;
  card.hidden = false;
  const left = box.left + actor.x * unit - card.offsetWidth / 2;
  const top = box.top + (actor.y - actor.lift - 48) * unit - card.offsetHeight;
  card.style.left = `${Math.max(4, Math.min(innerWidth - card.offsetWidth - 4, left))}px`;
  card.style.top = `${Math.max(4, top)}px`;
}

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
  const { canvas, alerts, card, troupe, agents, answers, now } = parts;
  let shownId: string | undefined;

  const show = (actor: Actor | undefined): void => {
    shownId = actor?.id;
    if (actor === undefined) {
      card.hidden = true;
      return;
    }
    fillCard(card, actor, now());
    placeCard(card, canvas, actor);
  };
  const pick = (actor: Actor | undefined): void => {
    show(actor);
    if (actor !== undefined && answers.hasAsk(actor.id)) {
      answers.open(actor.agent);
    }
  };
  const find = (id: string): Actor | undefined => troupe.actors.find((actor) => actor.id === id);

  canvas.addEventListener('click', (event) => {
    pick(actorAt(troupe.actors, stagePoint(canvas, event)));
  });
  canvas.addEventListener('mousemove', (event) => {
    const isOverFigure = actorAt(troupe.actors, stagePoint(canvas, event)) !== undefined;
    canvas.classList.toggle('is-pointing', isOverFigure);
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      show(undefined);
    }
  });
  // Die Figur läuft weiter; das Kärtchen bleibt bei ihr und verschwindet, wenn sie geht.
  setInterval(() => {
    if (shownId !== undefined && stage.scale > 0) {
      show(find(shownId));
    }
  }, 500);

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
