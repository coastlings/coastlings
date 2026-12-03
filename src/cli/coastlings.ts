#!/usr/bin/env node
import { HELP, resolveConfig } from '../server/config.ts';
import { serve } from '../server/serve.ts';
import { HOOK_SNIPPET_HELP, printHookSnippet } from './snippets.ts';

/**
 * Der Befehl `coastlings`: ohne Unterbefehl startet er den Server, mit `hooks`
 * gibt er die Hook-Einstellungen aus. Nur diese Datei kennt beide Seiten.
 */
function main(argv: readonly string[]): void {
  if (argv[0] === 'hooks') {
    process.exitCode = printHookSnippet(argv.slice(1));
    return;
  }
  const result = resolveConfig(argv, process.env);
  switch (result.kind) {
    case 'help': {
      console.info(`${HELP}\n\n${HOOK_SNIPPET_HELP}`);
      break;
    }
    case 'error': {
      console.error(result.message);
      process.exitCode = 1;
      break;
    }
    case 'run': {
      serve(result.config);
      break;
    }
  }
}

main(process.argv.slice(2));
