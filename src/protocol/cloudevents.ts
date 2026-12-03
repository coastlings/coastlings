import { isRecord } from './event.ts';

/**
 * CloudEvents 1.0 als zweite, gleichwertige Verpackung für Ereignisse
 * (https://github.com/cloudevents/spec). Wer schon CloudEvents verschickt,
 * muss kein eigenes Format lernen: Kennung, Zeit und Quelle kommen aus dem
 * Umschlag, der Zustand steht in `data`.
 */
export const CLOUD_EVENT_TYPE = 'dev.coastlings.agent.state.v1';

export type Unwrapped =
  | { readonly ok: true; readonly event: Record<string, unknown> }
  | { readonly ok: false; readonly error: string };

/** Packt ein CloudEvent in die schlichte Ereignisform um; geprüft wird die danach wie jede andere. */
export function unwrapCloudEvent(input: unknown): Unwrapped {
  if (!isRecord(input)) {
    return { ok: false, error: 'Ein CloudEvent muss ein JSON-Objekt sein.' };
  }
  if (input['specversion'] !== '1.0') {
    return { ok: false, error: 'Unterstützt wird CloudEvents mit specversion "1.0".' };
  }
  if (input['type'] !== CLOUD_EVENT_TYPE) {
    return { ok: false, error: `Erwartet wird der Typ "${CLOUD_EVENT_TYPE}".` };
  }
  if (typeof input['id'] !== 'string' || typeof input['source'] !== 'string') {
    return { ok: false, error: 'Einem CloudEvent fehlen die Pflichtangaben "id" und "source".' };
  }
  const data = input['data'];
  if (!isRecord(data)) {
    return { ok: false, error: 'Das Feld "data" muss ein JSON-Objekt sein.' };
  }
  return {
    ok: true,
    event: { ...data, id: input['id'], source: input['source'], time: input['time'] },
  };
}
