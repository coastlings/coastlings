import type { AgentView } from '../../protocol/world.ts';
import { displayName } from '../render/labels.ts';
import type { Story } from '../sim/story.ts';
import type { Troupe } from '../sim/troupe.ts';
import type { Answers } from './answers.ts';

/**
Antworten in der Vorschau: die Figuren stellen eine Frage mit ein paar
Möglichkeiten, wie Agenten es tun, und gehen dem nach, was man auswählt.
Dahinter steht kein Server und kein Agent — es bleibt alles im Browser.
*/
function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = make('button', text);
  node.type = 'button';
  node.className = className;
  node.addEventListener('click', onClick);
  return node;
}

export function createPreviewAnswers(
  dialog: HTMLDialogElement,
  story: Story,
  troupe: Troupe,
  onAnswered: () => void,
): Answers {
  const close = (): void => {
    dialog.close();
  };
  return {
    chipText: 'hat eine Frage',
    setNotices(): void {
      // In der Vorschau kommen die Fragen aus dem Ablauf, nicht vom Server.
    },
    hasAsk: (agentId) => story.questionFor(agentId) !== undefined,
    open(agent: AgentView): void {
      const question = story.questionFor(agent.id);
      if (question === undefined) {
        return;
      }
      const choices = question.choices.map((choice, index) =>
        button(choice.label, 'choice', () => {
          const answered = story.answer(agent.id, index, Date.now());
          if (answered !== undefined) {
            const now = performance.now();
            troupe.wish(agent.id, answered.choice.wish, now + answered.seconds * 1000, now);
          }
          close();
          onAnswered();
        }),
      );
      dialog.replaceChildren(
        make('h2', `${displayName(agent)} fragt:`),
        make('p', question.text),
        ...choices,
        button('Später', 'quiet', close),
      );
      if (!dialog.open) {
        dialog.showModal();
      }
    },
  };
}
