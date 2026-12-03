/**
Vollbild auf Knopfdruck. Der Browser installiert die Seite nur von einer
verschlüsselten Adresse als App; im Heimnetz gibt es die meist nicht. Ins
Vollbild schalten darf sich eine Seite aber auch so — und am Handy dreht sie
sich dabei ins Querformat, wenn das Gerät es zulässt.
*/
interface LockableOrientation {
  readonly lock?: (orientation: 'landscape') => Promise<void>;
}

async function enter(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const orientation: LockableOrientation = screen.orientation;
    await orientation.lock?.('landscape');
  } catch {
    // Verweigert der Browser Vollbild oder Drehen, bleibt die Seite, wie sie ist.
  }
}

export function wireFullscreen(button: HTMLButtonElement): void {
  // Eingebettet in eine Seite derselben Herkunft entscheidet diese über das Vollbild.
  const isEmbedded = frameElement !== null;
  if (isEmbedded || !document.fullscreenEnabled) {
    return;
  }
  button.hidden = false;
  button.addEventListener('click', () => {
    if (document.fullscreenElement === null) {
      void enter();
    } else {
      void document.exitFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const isFull = document.fullscreenElement !== null;
    button.textContent = isFull ? 'Vollbild beenden' : 'Vollbild';
    button.setAttribute('aria-pressed', String(isFull));
  });
}
