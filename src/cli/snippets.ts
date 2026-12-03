import { parseArgs } from 'node:util';

import type { HookTool } from '../protocol/tools.ts';
import { HOOK_TOOLS, isHookTool } from '../protocol/tools.ts';

/**
 * Erzeugt für jedes Werkzeug die Hook-Einstellung, die es an Coastlings
 * anschließt. Claude Code ruft den Server direkt auf; die anderen starten das
 * kleine Meldeprogramm `coastlings-report`.
 */

export const HOOK_SNIPPET_HELP = [
  'Hook-Einstellungen ausgeben:',
  `  coastlings hooks <${HOOK_TOOLS.join('|')}> [--url http://rechner:4180] [--token] [--answers]`,
  '',
  '  --url     wo Coastlings läuft (Vorgabe http://127.0.0.1:4180)',
  '  --token   nur für Claude Code auf demselben Rechner: das Kennwort aus COASTLINGS_TOKEN mitschicken.',
  '            Über das Netz unterschreibt das Meldeprogramm von selbst; dort bewirkt der Schalter nichts.',
  '  --answers Freigaben über Coastlings beantworten lassen (nur claude-code; der Server',
  '            muss mit --allow-answers laufen). Dabei verlässt der Inhalt der Anfrage den Rechner.',
].join('\n');

export interface SnippetOptions {
  readonly url: string;
  readonly usesToken: boolean;
  /** Freigaben über Coastlings beantworten lassen (nur Claude Code). */
  readonly asksForAnswers?: boolean;
}

/** Die Hook-Ereignisse je Werkzeug, in dessen eigener Schreibweise. */
const EVENTS: Readonly<Record<HookTool, readonly string[]>> = {
  'claude-code': [
    'SessionStart',
    'UserPromptSubmit',
    'PreToolUse',
    'PostToolUse',
    'PostToolUseFailure',
    'PermissionRequest',
    'Notification',
    'SubagentStart',
    'SubagentStop',
    'Stop',
    'StopFailure',
    'SessionEnd',
  ],
  codex: [
    'SessionStart',
    'UserPromptSubmit',
    'PreToolUse',
    'PostToolUse',
    'PermissionRequest',
    'SubagentStart',
    'SubagentStop',
    'Stop',
    'SessionEnd',
  ],
  copilot: [
    'sessionStart',
    'userPromptSubmitted',
    'preToolUse',
    'postToolUse',
    'postToolUseFailure',
    'permissionRequest',
    'notification',
    'subagentStart',
    'subagentStop',
    'agentStop',
    'errorOccurred',
    'sessionEnd',
  ],
  cursor: [
    'sessionStart',
    'beforeSubmitPrompt',
    'preToolUse',
    'postToolUse',
    'postToolUseFailure',
    'beforeShellExecution',
    'afterFileEdit',
    'subagentStart',
    'subagentStop',
    'stop',
    'sessionEnd',
  ],
  gemini: [
    'SessionStart',
    'BeforeAgent',
    'BeforeTool',
    'AfterTool',
    'AfterAgent',
    'Notification',
    'SessionEnd',
  ],
};

/** Wohin die Einstellung beim jeweiligen Werkzeug gehört. */
export const SETTINGS_FILES: Readonly<Record<HookTool, string>> = {
  'claude-code': '~/.claude/settings.json',
  codex: '~/.codex/hooks.json',
  copilot: '~/.copilot/hooks/coastlings.json',
  cursor: '~/.cursor/hooks.json',
  gemini: '~/.gemini/settings.json',
};

function command(tool: HookTool, event: string, options: SnippetOptions): string {
  return `coastlings-report --tool ${tool} --event ${event} --url '${options.url}'`;
}

/**
 * Nur der Ursprung einer http- oder https-Adresse — nichts, was in einem
 * Befehl etwas anderes bedeuten könnte als eine Adresse.
 */
export function serverOrigin(url: string): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const parsed = new URL(url);
  const isWeb = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  return isWeb && !parsed.origin.includes("'") ? parsed.origin : undefined;
}

function isLocal(url: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
}

function entries(tool: HookTool, entry: (event: string) => unknown): Record<string, unknown> {
  return Object.fromEntries(EVENTS[tool].map((event) => [event, entry(event)]));
}

type Entries = Record<string, unknown>;

function claudeCodeEntries(options: SnippetOptions): Entries {
  // Direkt per HTTP schickte Claude Code den ganzen Hook-Inhalt; übers Netz geht deshalb das Meldeprogramm.
  if (!isLocal(options.url)) {
    return entries('claude-code', (event) => [
      {
        hooks: [{ type: 'command', command: command('claude-code', event, options), timeout: 2 }],
      },
    ]);
  }
  const handler = {
    type: 'http',
    url: `${options.url}/v1/hooks/claude-code`,
    timeout: 2,
    ...(options.usesToken && {
      headers: { Authorization: 'Bearer $COASTLINGS_TOKEN' },
      allowedEnvVars: ['COASTLINGS_TOKEN'],
    }),
  };
  return entries('claude-code', () => [{ hooks: [handler] }]);
}

const ASK_WAIT_SECONDS = 110;

/**
 * Hängt an den Freigabe-Hook einen zweiten an, der die Frage an Coastlings
 * stellt und auf die Antwort wartet. Seine Frist liegt etwas über der Wartezeit;
 * läuft sie ab, fragt Claude Code wie gewohnt im Terminal.
 */
function withAsk(hooks: Entries, options: SnippetOptions): Entries {
  if (options.asksForAnswers !== true) {
    return hooks;
  }
  const asking = {
    hooks: [
      {
        type: 'command',
        command: `coastlings-report --tool claude-code --ask --wait ${ASK_WAIT_SECONDS} --url '${options.url}'`,
        timeout: ASK_WAIT_SECONDS + 10,
      },
    ],
  };
  const reporting = Array.isArray(hooks['PermissionRequest']) ? hooks['PermissionRequest'] : [];
  return { ...hooks, PermissionRequest: [...(reporting as unknown[]), asking] };
}

export function hookSnippet(tool: HookTool, options: SnippetOptions): Record<string, unknown> {
  switch (tool) {
    case 'claude-code': {
      return { hooks: withAsk(claudeCodeEntries(options), options) };
    }
    case 'codex':
    case 'gemini': {
      return {
        hooks: entries(tool, (event) => [
          { hooks: [{ type: 'command', command: command(tool, event, options), timeout: 2 }] },
        ]),
      };
    }
    case 'copilot': {
      return {
        version: 1,
        hooks: entries(tool, (event) => [
          { type: 'command', bash: command(tool, event, options), timeoutSec: 2 },
        ]),
      };
    }
    case 'cursor': {
      return {
        version: 1,
        hooks: entries(tool, (event) => [{ command: command(tool, event, options) }]),
      };
    }
  }
}

interface SnippetArguments {
  readonly tool: string | undefined;
  readonly url: string;
  readonly usesToken: boolean;
  readonly asksForAnswers: boolean;
}

/** Unbekannte Schalter ergeben `undefined`: dann hilft die Hilfe mehr als ein Stapel von Aufrufen. */
function readSnippetArguments(argv: readonly string[]): SnippetArguments | undefined {
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        url: { type: 'string', default: 'http://127.0.0.1:4180' },
        token: { type: 'boolean', default: false },
        answers: { type: 'boolean', default: false },
      },
    });
    return {
      tool: positionals[0],
      url: values.url,
      usesToken: values.token,
      asksForAnswers: values.answers,
    };
  } catch {
    return undefined;
  }
}

/** Gibt die Einstellung aus; der Rückgabewert ist der Beendigungscode. */
export function printHookSnippet(argv: readonly string[]): number {
  const parsed = readSnippetArguments(argv);
  const tool = parsed?.tool;
  const url = parsed === undefined ? undefined : serverOrigin(parsed.url);
  if (parsed === undefined || tool === undefined || url === undefined || !isHookTool(tool)) {
    console.error(HOOK_SNIPPET_HELP);
    return 1;
  }
  const snippet = hookSnippet(tool, {
    url,
    usesToken: parsed.usesToken,
    asksForAnswers: parsed.asksForAnswers,
  });
  console.info(JSON.stringify(snippet, undefined, 2));
  console.error(
    `\nIn ${SETTINGS_FILES[tool]} übernehmen; einen vorhandenen Abschnitt "hooks" zusammenführen.`,
  );
  return 0;
}
