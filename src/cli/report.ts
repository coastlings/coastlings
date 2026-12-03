#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

import {
  buildAsk,
  buildRequest,
  hookDecision,
  PROJECTS_FILE,
  TOKEN_FILE,
  verdictOf,
  withStoredProjects,
  withStoredToken,
} from './report-request.ts';

/**
 * Das Meldeprogramm für Hooks, die nur Befehle starten können. Es liest die
 * Hook-Daten von der Standardeingabe und reicht davon nur weiter, was die
 * Anzeige braucht — der Rest verlässt den Rechner nicht.
 *
 * Beim Melden schreibt es nichts auf die Standardausgabe und endet immer mit 0: ein
 * Hook, der etwas ausgibt oder fehlschlägt, könnte den Agenten beeinflussen
 * oder aufhalten — und die Anzeige ist das nie wert.
 */

const SEND_TIMEOUT_MS = 1500;
const READ_TIMEOUT_MS = 1000;
const MAX_INPUT_BYTES = 64 * 1024;

function stored(file: string): string | undefined {
  try {
    return readFileSync(path.join(homedir(), file), 'utf8');
  } catch {
    return undefined;
  }
}

/** Das Kennwort gilt nur aus einer Datei, die außer einem selbst niemand lesen kann — wie bei SSH. */
function storedToken(): string | undefined {
  try {
    const isPrivate = (statSync(path.join(homedir(), TOKEN_FILE)).mode & 0o077) === 0;
    return isPrivate ? stored(TOKEN_FILE) : undefined;
  } catch {
    return undefined;
  }
}

const ENVIRONMENT = withStoredProjects(withStoredToken(process.env, storedToken), () =>
  stored(PROJECTS_FILE),
);

async function readInput(): Promise<string> {
  if (process.stdin.isTTY) {
    return '';
  }
  const chunks: Buffer[] = [];
  let size = 0;
  const timer = setTimeout(() => process.stdin.destroy(), READ_TIMEOUT_MS);
  try {
    for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > MAX_INPUT_BYTES) {
        return '';
      }
      chunks.push(chunk);
    }
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Mit `--ask` fragt das Programm, statt nur zu melden: es wartet auf die
 * Antwort eines gekoppelten Geräts und gibt sie an Claude Code weiter. Kommt
 * keine, gibt es nichts aus — dann fragt Claude Code wie gewohnt im Terminal.
 */
async function ask(input: string): Promise<void> {
  const call = buildAsk(
    process.argv.slice(2),
    ENVIRONMENT,
    input,
    randomBytes(16).toString('hex'),
    Date.now(),
  );
  if (call === undefined) {
    return;
  }
  const response = await fetch(call.url, {
    method: 'POST',
    headers: call.headers,
    body: call.body,
    redirect: 'error',
    signal: AbortSignal.timeout(call.timeoutMs),
  });
  const body = response.status === 200 ? ((await response.json()) as unknown) : undefined;
  const verdict = verdictOf(call, response.status, body);
  if (verdict !== undefined) {
    process.stdout.write(hookDecision(verdict));
  }
}

async function report(input: string): Promise<void> {
  const request = buildRequest(process.argv.slice(2), ENVIRONMENT, input, Date.now());
  if (request !== undefined) {
    await fetch(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      redirect: 'error',
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  }
}

async function main(): Promise<void> {
  try {
    const input = await readInput();
    await (process.argv.includes('--ask') ? ask(input) : report(input));
  } catch {
    // Läuft Coastlings nicht, ist das kein Fehler des Agenten.
  }
}

await main();
