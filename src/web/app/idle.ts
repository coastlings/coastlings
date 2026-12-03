/**
Die Bedienleiste verschwindet, wenn eine Weile niemand etwas anfasst, und kommt
bei der ersten Berührung oder Mausbewegung wieder. Wer auf den Menschen wartet,
bleibt davon unberührt sichtbar — das ist der Zweck der Anzeige.
*/
const HIDE_AFTER_MS = 4000;

export function hideControlsWhenIdle(body: HTMLElement, controls: HTMLElement): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wake = (): void => {
    body.classList.remove('idle');
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Solange ein Auswahlfeld offen ist oder den Fokus hat, bleibt die Leiste stehen.
      if (controls.contains(document.activeElement)) {
        wake();
        return;
      }
      body.classList.add('idle');
    }, HIDE_AFTER_MS);
  };
  for (const kind of ['pointerdown', 'pointermove', 'keydown', 'touchstart'] as const) {
    addEventListener(kind, wake, { passive: true });
  }
  wake();
}
