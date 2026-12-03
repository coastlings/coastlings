import { createHash, randomBytes, randomInt } from 'node:crypto';

import { isSameSecret } from '../shared/proof.ts';

/**
Koppeln von Geräten, die antworten dürfen. Der Code erscheint nur in der
Ausgabe des Servers — wer sie lesen kann (am Rechner selbst oder über dessen
Protokoll), darf koppeln; das ist der Anker des Vertrauens. Der Code gilt
kurz und einmal. Fehlversuche zählen über alle Codes hinweg: nach wenigen ist
das Koppeln gesperrt, bei jedem weiteren Mal doppelt so lang. Gekoppelte
Geräte stehen nur im Speicher und verfallen nach einer Woche.
*/
const CODE_TTL_MS = 2 * 60 * 1000;
const CODE_DIGITS = 8;
const MAX_FAILURES = 5;
const FIRST_LOCK_MS = 10 * 60 * 1000;
const LONGEST_LOCK_MS = 24 * 60 * 60 * 1000;
const DEVICE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DEVICES = 8;
const LABEL_LENGTH = 60;

export interface PairingOptions {
  readonly now: () => number;
  readonly newCode?: () => string;
  readonly newToken?: () => string;
}

export interface Device {
  /**
  Vom Server vergeben und nicht fälschbar: der Anfang des Fingerabdrucks des Geräteschlüssels.
  */
  readonly id: string;
  /**
  Vom Gerät selbst genannt, also nur ein Hinweis.
  */
  readonly label: string;
}

export type Redeemed =
  | { readonly ok: true; readonly token: string; readonly device: Device }
  | { readonly ok: false; readonly isLocked: boolean };

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export class Pairing {
  readonly #now: () => number;
  readonly #newCode: () => string;
  readonly #newToken: () => string;
  readonly #devices = new Map<string, { readonly label: string; readonly pairedAt: number }>();
  #code: { readonly value: string; readonly expiresAt: number } | undefined;
  #failures = 0;
  #lockedUntil = 0;
  #lockMs = FIRST_LOCK_MS;

  constructor(options: PairingOptions) {
    this.#now = options.now;
    this.#newCode =
      options.newCode ??
      ((): string => String(randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0'));
    this.#newToken = options.newToken ?? ((): string => randomBytes(32).toString('base64url'));
  }

  #fail(): Redeemed {
    this.#failures += 1;
    if (this.#failures < MAX_FAILURES) {
      return { ok: false, isLocked: false };
    }
    this.#failures = 0;
    this.#code = undefined;
    this.#lockedUntil = this.#now() + this.#lockMs;
    this.#lockMs = Math.min(LONGEST_LOCK_MS, this.#lockMs * 2);
    return { ok: false, isLocked: true };
  }

  get isLocked(): boolean {
    return this.#now() < this.#lockedUntil;
  }

  /**
  Beginnt ein Koppeln und liefert den Code für die Ausgabe des Servers; `undefined`, solange gesperrt ist.
  Ein älterer Code verfällt.
  */
  begin(): string | undefined {
    if (this.isLocked) {
      return undefined;
    }
    const value = this.#newCode();
    this.#code = { value, expiresAt: this.#now() + CODE_TTL_MS };
    return value;
  }

  /**
  Tauscht den Code gegen einen Geräteschlüssel. Jeder Fehlversuch zählt — auch ohne offenen Code.
  */
  redeem(given: string, label: string): Redeemed {
    if (this.isLocked) {
      return { ok: false, isLocked: true };
    }
    const code = this.#code;
    const isRight =
      code !== undefined && this.#now() <= code.expiresAt && isSameSecret(given.trim(), code.value);
    if (!isRight) {
      return this.#fail();
    }
    this.#code = undefined;
    this.#failures = 0;
    this.#lockMs = FIRST_LOCK_MS;
    const token = this.#newToken();
    if (this.#devices.size >= MAX_DEVICES) {
      const oldest = this.#devices.keys().next();
      if (oldest.done !== true) {
        this.#devices.delete(oldest.value);
      }
    }
    const fingerprint = digest(token);
    const named = label.trim().slice(0, LABEL_LENGTH) || 'Gerät';
    this.#devices.set(fingerprint, { label: named, pairedAt: this.#now() });
    return { ok: true, token, device: { id: fingerprint.slice(0, 8), label: named } };
  }

  /**
  Das Gerät zu diesem Schlüssel; `undefined`, wenn es nicht gekoppelt oder die Kopplung abgelaufen ist.
  */
  deviceOf(token: string | undefined): Device | undefined {
    if (token === undefined || token === '') {
      return undefined;
    }
    const fingerprint = digest(token);
    const device = this.#devices.get(fingerprint);
    if (device === undefined) {
      return undefined;
    }
    if (this.#now() - device.pairedAt > DEVICE_TTL_MS) {
      this.#devices.delete(fingerprint);
      return undefined;
    }
    return { id: fingerprint.slice(0, 8), label: device.label };
  }

  /**
  Entkoppelt alle Geräte; liefert, wie viele es waren.
  */
  revokeAll(): number {
    const count = this.#devices.size;
    this.#devices.clear();
    return count;
  }
}
