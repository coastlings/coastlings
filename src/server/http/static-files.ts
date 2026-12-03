import { readFile } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

import { notFound } from './problem.ts';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
} as const;

function decoded(requestPath: string): string {
  try {
    return decodeURIComponent(requestPath);
  } catch {
    throw notFound();
  }
}

export async function serveFile(
  root: string | undefined,
  requestPath: string,
  response: ServerResponse,
): Promise<void> {
  if (root === undefined) {
    throw notFound();
  }
  const relative = path.normalize(decoded(requestPath === '/' ? '/index.html' : requestPath));
  const file = path.join(root, relative);
  if (!file.startsWith(root + path.sep)) {
    throw notFound();
  }
  let content: Buffer;
  try {
    content = await readFile(file);
  } catch {
    throw notFound();
  }
  const isFingerprinted = relative.startsWith(`${path.sep}assets${path.sep}`);
  response.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Length': content.length,
    'Cache-Control': isFingerprinted ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  response.end(content);
}
