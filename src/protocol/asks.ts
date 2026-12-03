import { cleanText, isRecord } from './event.ts';

/**
Offene Fragen der Agenten an den Menschen: „Darf ich diesen Befehl ausführen?“
Eine Frage lebt nur im Speicher, gilt für genau eine Antwort und verfällt,
wenn niemand antwortet — dann fragt der Agent wie gewohnt in seinem Terminal.
*/
export type Verdict = 'allow' | 'deny';

export interface Ask {
  readonly id: string;
  readonly agentId: string;
  readonly tool: string;
  /**
  Die vollständige Anfrage, so wie der Agent sie stellt — nie gekürzt; was zu lang ist, wird gar
  nicht erst angenommen. Stammt vom Agenten und wird nur dem gekoppelten Gerät als Text gezeigt.
  */
  readonly text: string;
  readonly askedAt: number;
  readonly expiresAt: number;
  readonly nonce: string;
}

/**
Was jeder Zuschauer erfahren darf: dass eine Frage offen ist, nicht ihr Inhalt.
*/
export interface AskNotice {
  readonly id: string;
  readonly agentId: string;
}

export const ASK_LIMITS = {
  text: 8000,
  lines: 80,
  nonce: 64,
  tool: 60,
  agentId: 200,
  pending: 20,
  minWaitSeconds: 1,
  maxWaitSeconds: 590,
  defaultWaitSeconds: 110,
  /** So alt darf eine Frage beim Eintreffen höchstens sein. */
  freshMs: 5 * 60 * 1000,
} as const;

export interface AskRequest {
  readonly agentId: string;
  readonly tool: string;
  readonly text: string;
  readonly waitSeconds: number;
  /**
  Einmalwert des Fragenden; die Antwort wird damit unterschrieben und passt so nur zu dieser Frage.
  */
  readonly nonce: string;
  /**
  Wann die Frage gestellt wurde (Millisekunden seit 1970); eine alte lässt sich nicht wieder vorlegen.
  */
  readonly askedAt: number;
}

export type AskParseResult =
  | { readonly ok: true; readonly request: AskRequest }
  | { readonly ok: false; readonly error: string };

function waitOf(value: unknown): number {
  const seconds = typeof value === 'number' && Number.isFinite(value) ? value : NaN;
  return Number.isNaN(seconds)
    ? ASK_LIMITS.defaultWaitSeconds
    : Math.min(ASK_LIMITS.maxWaitSeconds, Math.max(ASK_LIMITS.minWaitSeconds, seconds));
}

/**
Alles, was man nicht sieht oder was Zeilen anders bricht, als es dasteht: Steuer- und Formatzeichen
(außer Zeilenumbruch und Tabulator), Unicode-Zeilen- und Absatztrenner und Buchstaben, die leer aussehen.
*/
const HIDDEN = /[^\P{C}\n\t]|[\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u{2800}\u{1D159}]/u;
/** Ein Füllzeichen, das sich mit den übrigen nicht in eine Klasse schreiben lässt. */
const FILLER = '\u{16FE4}';
/**
Leerraum, der etwas aus dem Blick schiebt: mehrere Leerzeilen oder lange Strecken von Leerzeichen
gleich welcher Art. Gezählt wird ohne Zeichen, die sich auf andere setzen — sonst ließe sich eine
Strecke mit ihnen in erlaubte Stücke teilen.
*/
const SPREAD = /\n\s*\n\s*\n|[\p{Zs}\t]{40,}/u;
const STACKED = /\p{M}{4,}/u;
/**
Schrift, die von rechts nach links läuft, stellt im Bild um, was in welcher Reihenfolge dasteht.
*/
const RIGHT_TO_LEFT =
  /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;

/**
Warum ein Text nicht zur Entscheidung vorgelegt werden darf — oder `undefined`, wenn er in Ordnung ist.
Was der Mensch sieht, muss das sein, was ausgeführt würde: nichts abgeschnitten, nichts unsichtbar,
nichts aus dem Blick geschoben. Im Zweifel fragt der Agent lieber in seinem Terminal.
*/
export function askTextProblem(text: string): string | undefined {
  if (text.trim() === '') {
    return 'Der Text ist leer.';
  }
  if (text.length > ASK_LIMITS.text) {
    return 'Der Text ist zu lang, um ihn vollständig zu zeigen.';
  }
  if (text.split('\n').length > ASK_LIMITS.lines) {
    return 'Der Text hat zu viele Zeilen.';
  }
  if (HIDDEN.test(text) || text.includes(FILLER) || STACKED.test(text)) {
    return 'Der Text enthält unsichtbare Zeichen, Steuerzeichen oder fremde Zeilenumbrüche.';
  }
  if (RIGHT_TO_LEFT.test(text)) {
    return 'Der Text enthält Schrift, die von rechts nach links läuft.';
  }
  return SPREAD.test(text.replaceAll(/\p{M}/gu, ''))
    ? 'Der Text enthält auffällig viel Leerraum.'
    : undefined;
}

export function parseAsk(input: unknown): AskParseResult {
  if (!isRecord(input)) {
    return { ok: false, error: 'Eine Frage muss ein Objekt sein.' };
  }
  const agentId = cleanText(input['agentId'], ASK_LIMITS.agentId);
  const tool = cleanText(input['tool'], ASK_LIMITS.tool);
  if (agentId === undefined || tool === undefined) {
    return { ok: false, error: 'agentId und tool fehlen.' };
  }
  const nonce = input['nonce'];
  if (typeof nonce !== 'string' || !/^[\da-f]{16,64}$/u.test(nonce)) {
    return { ok: false, error: 'nonce fehlt.' };
  }
  const askedAt = input['askedAt'];
  if (typeof askedAt !== 'number' || !Number.isFinite(askedAt)) {
    return { ok: false, error: 'askedAt fehlt.' };
  }
  const text = input['text'];
  const problem = typeof text === 'string' ? askTextProblem(text) : 'text fehlt.';
  if (typeof text !== 'string' || problem !== undefined) {
    return { ok: false, error: problem ?? 'text fehlt.' };
  }
  return {
    ok: true,
    request: { agentId, tool, text, waitSeconds: waitOf(input['waitSeconds']), nonce, askedAt },
  };
}

export function isVerdict(value: unknown): value is Verdict {
  return value === 'allow' || value === 'deny';
}

const REMEMBERED_NONCES = 500;

export class AskStore {
  readonly #asks = new Map<string, Ask>();
  readonly #nonces = new Set<string>();

  /**
  Nimmt eine Frage an; `undefined`, wenn schon zu viele offen sind, sie veraltet ist oder schon einmal
  gestellt wurde. Der Zeitstempel hält auch nach einem Neustart, wenn die Liste der Einmalwerte leer ist.
  */
  open(request: AskRequest, id: string, now: number): Ask | undefined {
    // Jede Frage gibt es nur einmal: eine mitgeschnittene lässt sich nicht noch einmal stellen.
    const isStale = Math.abs(now - request.askedAt) > ASK_LIMITS.freshMs;
    if (isStale || this.#asks.size >= ASK_LIMITS.pending || this.#nonces.has(request.nonce)) {
      return undefined;
    }
    this.#nonces.add(request.nonce);
    if (this.#nonces.size > REMEMBERED_NONCES) {
      const oldest = this.#nonces.values().next();
      if (oldest.done !== true) {
        this.#nonces.delete(oldest.value);
      }
    }
    const ask: Ask = {
      id,
      agentId: request.agentId,
      tool: request.tool,
      text: request.text,
      askedAt: now,
      expiresAt: now + request.waitSeconds * 1000,
      nonce: request.nonce,
    };
    this.#asks.set(id, ask);
    return ask;
  }

  /**
  Nimmt die Frage heraus — beantwortet, verfallen oder vom Agenten zurückgezogen. Danach gibt es sie nicht mehr.
  */
  take(id: string): Ask | undefined {
    const ask = this.#asks.get(id);
    this.#asks.delete(id);
    return ask;
  }

  list(): Ask[] {
    return this.#asks.values().toArray();
  }

  notices(): AskNotice[] {
    return this.list().map((ask) => ({ id: ask.id, agentId: ask.agentId }));
  }
}
