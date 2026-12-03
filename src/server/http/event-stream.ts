import type { ServerResponse } from 'node:http';

/**
 * Der Datenstrom zum Browser (Server-Sent Events). Jede Nachricht trägt eine
 * laufende Nummer; neue Zuhörer bekommen zuerst den ganzen Bestand, weil der
 * Zustand nur im Speicher liegt und sich nichts nachliefern ließe.
 */
const KEEP_ALIVE_MS = 20_000;
const RETRY_MS = 3000;
/** Eine Anzeige, ein paar Browser — mehr braucht niemand, und jede Verbindung kostet Speicher. */
const MAX_LISTENERS = 32;
/** Ein Gerät braucht nicht mehr als ein paar Fenster — sonst nähme eines allen anderen die Plätze. */
const MAX_PER_ADDRESS = 6;
/** Wer so viel ungelesen liegen lässt, hört nicht mehr zu. */
const MAX_BACKLOG_BYTES = 256 * 1024;

export class EventStream {
  readonly #listeners = new Set<ServerResponse>();
  readonly #keepAlive: NodeJS.Timeout;
  readonly #perAddress: number;
  #lastId = 0;

  constructor(perAddress = MAX_PER_ADDRESS) {
    this.#perAddress = perAddress;
    this.#keepAlive = setInterval(() => {
      this.#write(': ping\n\n');
    }, KEEP_ALIVE_MS);
    this.#keepAlive.unref();
  }

  #frame(event: string, data: unknown): string {
    this.#lastId += 1;
    return `id: ${this.#lastId}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  }

  #write(text: string): void {
    for (const listener of this.#listeners) {
      listener.write(text);
      if (listener.writableLength <= MAX_BACKLOG_BYTES) {
        continue;
      }
      this.#listeners.delete(listener);
      listener.destroy();
    }
  }

  get size(): number {
    return this.#listeners.size;
  }

  /** Liefert `false`, wenn schon zu viele zuhören; dann ist nichts geschrieben. */
  open(
    response: ServerResponse,
    snapshot: unknown,
    onClose: (handler: () => void) => void,
  ): boolean {
    const address = response.socket?.remoteAddress ?? '';
    const fromSame = this.#listeners
      .values()
      .filter((listener) => listener.socket?.remoteAddress === address)
      .toArray().length;
    if (this.#listeners.size >= MAX_LISTENERS || fromSame >= this.#perAddress) {
      return false;
    }
    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.write(`retry: ${RETRY_MS}\n\n`);
    response.write(this.#frame('snapshot', snapshot));
    this.#listeners.add(response);
    onClose(() => {
      this.#listeners.delete(response);
    });
    return true;
  }

  send(event: string, data: unknown): void {
    this.#write(this.#frame(event, data));
  }

  close(): void {
    clearInterval(this.#keepAlive);
    for (const listener of this.#listeners) {
      listener.end();
    }
    this.#listeners.clear();
  }
}
