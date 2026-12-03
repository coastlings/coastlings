import type { IncomingMessage } from 'node:http';

import { badRequest, tooLarge, unsupportedMedia } from './problem.ts';

const MAX_BODY_BYTES = 64 * 1024;

export type BodyKind = 'json' | 'cloudevent' | 'cloudevent-batch';

const BODY_KINDS: Readonly<Record<string, BodyKind>> = {
  'application/json': 'json',
  'application/cloudevents+json': 'cloudevent',
  'application/cloudevents-batch+json': 'cloudevent-batch',
};

export function bodyKind(contentType = ''): BodyKind {
  const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  const kind = Object.hasOwn(BODY_KINDS, mediaType) ? BODY_KINDS[mediaType] : undefined;
  if (kind === undefined) {
    throw unsupportedMedia();
  }
  return kind;
}

export async function readText(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer | string>) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw tooLarge(`Eine Anfrage darf höchstens ${MAX_BODY_BYTES} Bytes groß sein.`);
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw badRequest('Die Anfrage enthält kein gültiges JSON.');
  }
}
