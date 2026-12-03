import type { ServerResponse } from 'node:http';

/** Fehlerantworten nach RFC 9457 („Problem Details for HTTP APIs“). */
export class HttpProblem extends Error {
  readonly status: number;
  readonly title: string;

  constructor(status: number, title: string, detail: string) {
    super(detail);
    this.status = status;
    this.title = title;
  }
}

export function badRequest(detail: string): HttpProblem {
  return new HttpProblem(400, 'Ungültige Anfrage', detail);
}

export function unauthorized(): HttpProblem {
  return new HttpProblem(401, 'Nicht angemeldet', 'Das Kennwort fehlt oder ist falsch.');
}

export function forbidden(detail: string): HttpProblem {
  return new HttpProblem(403, 'Nicht erlaubt', detail);
}

export function notFound(): HttpProblem {
  return new HttpProblem(404, 'Nicht gefunden', 'Unter dieser Adresse gibt es nichts.');
}

export function tooLarge(detail: string): HttpProblem {
  return new HttpProblem(413, 'Zu groß', detail);
}

export function unsupportedMedia(): HttpProblem {
  return new HttpProblem(
    415,
    'Falscher Inhaltstyp',
    'Erwartet wird application/json oder application/cloudevents+json.',
  );
}

export function tooManyListeners(): HttpProblem {
  return new HttpProblem(503, 'Zu viele Zuschauer', 'Es sind schon zu viele Anzeigen verbunden.');
}

export function tooManyRequests(): HttpProblem {
  return new HttpProblem(429, 'Zu viele Anfragen', 'Bitte langsamer melden.');
}

export function sendProblem(response: ServerResponse, problem: HttpProblem): void {
  const body = JSON.stringify({
    type: 'about:blank',
    title: problem.title,
    status: problem.status,
    detail: problem.message,
  });
  response.writeHead(problem.status, {
    'Content-Type': 'application/problem+json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

export function sendJson(response: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  response.end(body);
}
