/**
 * Hält das Verhältnis von Kommentar zu Code im Rahmen: Der Code soll sich
 * selbst erklären; Kommentare sagen nur, warum etwas so ist. Schlägt fehl,
 * wenn eine Datei zu mehr als einem Viertel aus Kommentar besteht.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LIMIT = 0.25;
const MIN_LINES = 30;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => path.join(directory, name));
}

const DELIMITER = /^(?:\/\*+|\*+\/)$/u;

function isCommentText(line: string, isInsideBlock: boolean): boolean {
  const isOpening = line.startsWith('//') || line.startsWith('/*');
  return !DELIMITER.test(line) && (isInsideBlock || isOpening);
}

/**
 * Gezählt wird der Text der Kommentare, nicht ihre Klammern: ein Satz bleibt
 * eine Zeile, gleich in welcher Schreibweise er dasteht.
 */
function commentShare(file: string): { readonly share: number; readonly lines: number } {
  const lines = readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  let comments = 0;
  let code = 0;
  let isInsideBlock = false;
  for (const line of lines) {
    if (isCommentText(line, isInsideBlock)) {
      comments += 1;
    } else if (!DELIMITER.test(line)) {
      code += 1;
    }
    if (line.startsWith('/*')) {
      isInsideBlock = true;
    }
    if (line.endsWith('*/')) {
      isInsideBlock = false;
    }
  }
  const total = comments + code;
  return { share: comments / Math.max(1, total), lines: total };
}

const offenders = sourceFiles('src')
  .map((file) => ({ file, ...commentShare(file) }))
  .filter(({ share, lines }) => lines >= MIN_LINES && share > LIMIT);

for (const { file, share } of offenders) {
  console.error(`${file}: ${Math.round(share * 100)} % Kommentar (erlaubt ${LIMIT * 100} %)`);
}
if (offenders.length > 0) {
  process.exitCode = 1;
} else {
  console.info('Kommentaranteil in Ordnung.');
}
