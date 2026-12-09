import type { AgentView } from '../../protocol/world.ts';
import type { Sprite } from '../gfx/surface.ts';
import { STAGE_WIDTH } from '../model/geometry.ts';
import { describe, displayName, sourceColor, stageWord } from '../render/labels.ts';
import type { Stage } from '../render/stage.ts';
import { Homeward } from '../sim/homeward.ts';
import { sinceText } from '../sim/pick.ts';
import type { Actor, Troupe } from '../sim/troupe.ts';

/**
Das Kärtchen zu einer Figur: wer das ist, was der Agent tut, zu wem er gehört. Es erscheint, sobald
der Zeiger über einer Figur ruht, und bleibt nach einem Klick stehen — am Handy gibt es nur den Klick.
*/
export interface CardParts {
  readonly card: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly stage: Stage;
  readonly troupe: Troupe;
  readonly now: () => number;
  readonly sendHome: (id: string) => void;
}

export interface Card {
  /**
  Zeigt das Kärtchen zu dieser Figur, solange der Zeiger dort ist.
  */
  readonly hover: (actor: Actor | undefined) => void;
  /**
  Zeigt das Kärtchen und lässt es stehen; ohne Figur verschwindet es.
  */
  readonly pin: (actor: Actor | undefined) => void;
}

const PORTRAIT_SCALE = 3;
const LINGER_MS = 260;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = '',
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = className;
  made.textContent = text;
  return made;
}

function portrait(sprite: Sprite): HTMLCanvasElement {
  const canvas = element('canvas', 'card-portrait');
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  canvas.style.width = `${sprite.width * PORTRAIT_SCALE}px`;
  canvas.style.height = `${sprite.height * PORTRAIT_SCALE}px`;
  const pixels = new ImageData(sprite.width, sprite.height);
  pixels.data.set(sprite.pixels);
  canvas.getContext('2d')?.putImageData(pixels, 0, 0);
  return canvas;
}

function helpersOf(actor: Actor, troupe: Troupe): readonly Actor[] {
  return troupe.actors.filter(
    (other) => other.agent.parentId === actor.id && !other.departed && other.agent.state !== 'gone',
  );
}

/**
Zu wem die Figur gehört: als Helfer zu ihrem Auftraggeber, als Auftraggeber zu ihren Helfern.
*/
function kinText(actor: Actor, troupe: Troupe): string | undefined {
  const parentId = actor.agent.parentId;
  if (parentId !== null) {
    const parent = troupe.actors.find((other) => other.id === parentId);
    return parent === undefined ? 'Helfer' : `hilft ${displayName(parent.agent)}`;
  }
  const names = helpersOf(actor, troupe).map((helper) => helper.agent.name);
  return names.length === 0 ? undefined : `Helfer: ${names.join(', ')}`;
}

function doingText(actor: Actor): string {
  const { agent } = actor;
  return actor.activity === null
    ? `${describe(agent)}.`
    : `${describe(agent)} — die Figur ${actor.activity.title}.`;
}

function metaText(agent: AgentView, actor: Actor, now: number): string {
  return [sinceText(agent.since, now), stageWord(actor.stage), agent.project ?? '']
    .filter((part) => part !== '')
    .join(' · ');
}

/**
Was sich am Kärtchen ändern kann. Solange das gleich bleibt, wird nichts neu gebaut — sonst
flackerte der Knopf unter dem Zeiger.
*/
function signatureOf(actor: Actor, troupe: Troupe, now: number): string {
  return [
    actor.id,
    actor.stage,
    actor.agent.state,
    actor.agent.asleep,
    actor.agent.project,
    actor.activity?.id,
    kinText(actor, troupe),
    metaText(actor.agent, actor, now),
  ].join('|');
}

function fill(parts: CardParts, actor: Actor): void {
  const { card, stage, troupe, now, sendHome } = parts;
  const { agent } = actor;
  const head = element('div', 'card-head');
  const title = element('div', 'card-title');
  const source = element('span', 'card-source', agent.source);
  source.style.color = sourceColor(agent.source);
  title.append(element('p', 'card-name', displayName(agent)), source);
  head.append(portrait(stage.portraitOf(actor)), title);

  const state = element('p', 'card-doing', doingText(actor));
  state.dataset['state'] = agent.asleep ? 'asleep' : agent.state;
  const lines: HTMLElement[] = [
    head,
    state,
    element('p', 'card-meta', metaText(agent, actor, now())),
  ];
  const kin = kinText(actor, troupe);
  if (kin !== undefined) {
    lines.push(element('p', 'card-kin', kin));
  }
  if (Homeward.canSend(agent)) {
    const button = element('button', 'card-home', 'Nach Hause schicken');
    button.type = 'button';
    button.addEventListener('click', () => {
      sendHome(actor.id);
    });
    lines.push(button);
  }
  card.replaceChildren(...lines);
  card.classList.toggle('is-waiting', agent.state === 'waiting' && !agent.asleep);
}

function place(card: HTMLElement, canvas: HTMLCanvasElement, actor: Actor): void {
  const box = canvas.getBoundingClientRect();
  const unit = box.width / STAGE_WIDTH;
  const left = box.left + actor.x * unit - card.offsetWidth / 2;
  const top = box.top + (actor.y - actor.lift - 30) * unit - card.offsetHeight;
  const isBelow = top < 4;
  card.classList.toggle('is-below', isBelow);
  const shownTop = isBelow ? box.top + (actor.y - actor.lift + 6) * unit : top;
  card.style.left = `${Math.max(4, Math.min(innerWidth - card.offsetWidth - 4, left))}px`;
  card.style.top = `${Math.max(4, shownTop)}px`;
}

export function createCard(parts: CardParts): Card {
  const { card, canvas, troupe, now } = parts;
  let shownId: string | undefined;
  let signature = '';
  let isPinned = false;
  let isOverFigure = false;
  let pointer = { x: -1, y: -1 };
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  // Wandert das Kärtchen mit seiner Figur unter dem ruhenden Zeiger weg, meldet der Browser kein
  // Verlassen; deshalb zählt, wo der Zeiger gerade ist.
  addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
  });
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = { x: -1, y: -1 };
  });
  const isPointerOnCard = (): boolean => {
    const box = card.getBoundingClientRect();
    return (
      !card.hidden &&
      pointer.x >= box.left &&
      pointer.x <= box.right &&
      pointer.y >= box.top &&
      pointer.y <= box.bottom
    );
  };
  const isWanted = (): boolean => isPinned || isOverFigure || isPointerOnCard();

  const hide = (): void => {
    shownId = undefined;
    signature = '';
    isPinned = false;
    card.hidden = true;
  };
  const show = (actor: Actor): void => {
    const next = signatureOf(actor, troupe, now());
    if (next !== signature || actor.id !== shownId) {
      fill(parts, actor);
      signature = next;
    }
    shownId = actor.id;
    card.hidden = false;
    place(card, canvas, actor);
  };
  const hideSoon = (): void => {
    if (hideTimer !== undefined) {
      return;
    }
    hideTimer = setTimeout(() => {
      hideTimer = undefined;
      if (!isWanted()) {
        hide();
      }
    }, LINGER_MS);
  };
  // Die Figur läuft weiter; das Kärtchen folgt ihr und verschwindet, wenn sie geht.
  const follow = (): void => {
    if (shownId !== undefined) {
      const actor = troupe.actors.find((candidate) => candidate.id === shownId);
      if (actor === undefined || actor.departed) {
        hide();
      } else {
        show(actor);
        if (!isWanted()) {
          hideSoon();
        }
      }
    }
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);

  return {
    hover(actor): void {
      isOverFigure = actor !== undefined;
      if (actor !== undefined && (!isPinned || actor.id === shownId)) {
        show(actor);
      }
    },
    pin(actor): void {
      if (actor === undefined) {
        hide();
        return;
      }
      show(actor);
      isPinned = true;
    },
  };
}
