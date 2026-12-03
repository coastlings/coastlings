/**
Die Uhr des Servers, so gut die Seite sie kennt. Seit wann ein Agent in
seinem Zustand ist, misst der Server mit seiner Uhr; geht die des Browsers
anders, stimmte „seit 5 Minuten“ sonst nicht. Mit jedem Bestand schickt der
Server seine Zeit, und die Seite merkt sich den Abstand.
*/
export interface ServerClock {
  readonly now: () => number;
  readonly sync: (serverNow: number) => void;
}

export function createServerClock(local: () => number = Date.now): ServerClock {
  let offset = 0;
  return {
    now: () => local() + offset,
    sync(serverNow): void {
      offset = serverNow - local();
    },
  };
}
