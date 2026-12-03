/**
 * Begrenzt, wie schnell ein Absender melden darf: ein Eimer je Absender, der
 * sich stetig füllt und mit jeder Anfrage um eins leert.
 */
export interface RateLimitOptions {
  readonly burst: number;
  readonly perSecond: number;
  readonly maxSenders: number;
}

const DEFAULT_RATE_LIMIT: RateLimitOptions = { burst: 120, perSecond: 40, maxSenders: 500 };

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class RateLimiter {
  readonly #buckets = new Map<string, Bucket>();
  readonly #options: RateLimitOptions;

  constructor(options: RateLimitOptions = DEFAULT_RATE_LIMIT) {
    this.#options = options;
  }

  /**
   * Der Eimer des Absenders, ans Ende der Reihe gestellt: vorn steht so immer der, der am längsten
   * nichts geschickt hat, und nur er wird vergessen, wenn kein Platz mehr ist.
   */
  #take(sender: string, now: number): Bucket {
    const known = this.#buckets.get(sender);
    this.#buckets.delete(sender);
    if (known === undefined && this.#buckets.size >= this.#options.maxSenders) {
      const idlest = this.#buckets.keys().next();
      if (idlest.done !== true) {
        this.#buckets.delete(idlest.value);
      }
    }
    const bucket: Bucket = known ?? { tokens: this.#options.burst, updatedAt: now };
    this.#buckets.set(sender, bucket);
    return bucket;
  }

  allow(sender: string, now: number): boolean {
    const bucket = this.#take(sender, now);
    const refill = ((now - bucket.updatedAt) / 1000) * this.#options.perSecond;
    bucket.tokens = Math.min(this.#options.burst, bucket.tokens + refill);
    bucket.updatedAt = now;
    if (bucket.tokens < 1) {
      return false;
    }
    bucket.tokens -= 1;
    return true;
  }
}
