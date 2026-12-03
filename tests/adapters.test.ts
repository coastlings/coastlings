import { describe, expect, it } from 'vitest';

import { activityForTool, fromHook, projectName } from '../src/adapters/hooks.ts';
import { HOOK_TOOLS, isHookTool } from '../src/protocol/tools.ts';

const context = { now: 42, newId: (): string => 'id' };

describe('Claude Code und Codex', () => {
  const base = { session_id: 's1', cwd: '/Users/jan/Repos/laden' };

  it.each([
    ['SessionStart', 'idle'],
    ['UserPromptSubmit', 'thinking'],
    ['PostToolUse', 'thinking'],
    ['PermissionRequest', 'waiting'],
    ['Stop', 'done'],
    ['StopFailure', 'error'],
    ['SessionEnd', 'gone'],
  ])('übersetzt %s zu %s', (hook, state) => {
    for (const tool of ['claude-code', 'codex'] as const) {
      const event = fromHook(tool, { ...base, hook_event_name: hook }, context);
      expect(event).toMatchObject({ agentId: 's1', state, source: tool, project: 'laden' });
    }
  });

  it('erkennt die Art der Arbeit am Werkzeugnamen', () => {
    const event = fromHook(
      'claude-code',
      { ...base, hook_event_name: 'PreToolUse', tool_name: 'Edit' },
      context,
    );
    expect(event).toMatchObject({ state: 'working', activity: 'edit', label: 'Edit' });
  });

  it('gibt niemals Eingaben oder Werkzeugparameter weiter', () => {
    const event = fromHook(
      'claude-code',
      {
        ...base,
        hook_event_name: 'PreToolUse',
        tool_name: 'Bash',
        tool_input: { command: 'cat ~/.ssh/id_rsa' },
        prompt: 'streng geheim',
        transcript_path: '/Users/jan/.claude/geheim.jsonl',
      },
      context,
    );
    const text = JSON.stringify(event);
    expect(text).not.toContain('id_rsa');
    expect(text).not.toContain('geheim');
    expect(text).not.toContain('/Users/jan');
  });

  it('macht aus einem Unteragenten eine eigene Figur mit Auftraggeber', () => {
    const start = fromHook(
      'claude-code',
      { ...base, hook_event_name: 'SubagentStart', agent_id: 'x9', agent_type: 'Explore' },
      context,
    );
    expect(start).toMatchObject({
      agentId: 's1/x9',
      parentId: 's1',
      state: 'working',
      agentName: 'Explore',
    });
    const stop = fromHook(
      'claude-code',
      { ...base, hook_event_name: 'SubagentStop', agent_id: 'x9' },
      context,
    );
    expect(stop).toMatchObject({ agentId: 's1/x9', state: 'gone' });
  });

  it('rechnet Werkzeugaufrufe innerhalb eines Unteragenten dessen Figur zu', () => {
    const event = fromHook(
      'codex',
      { ...base, hook_event_name: 'PreToolUse', tool_name: 'Grep', agent_id: 'x9' },
      context,
    );
    expect(event).toMatchObject({ agentId: 's1/x9', parentId: 's1', activity: 'search' });
  });

  it('kennzeichnet eine Benachrichtigung als geschlossen, nicht als gemeldet', () => {
    const event = fromHook('claude-code', { ...base, hook_event_name: 'Notification' }, context);
    expect(event).toMatchObject({ state: 'waiting', certainty: 'inferred' });
  });

  it('beendet mit dem Sitzungsende die Sitzung, auch wenn ein Unteragent es meldet', () => {
    const event = fromHook(
      'claude-code',
      { ...base, hook_event_name: 'SessionEnd', agent_id: 'x9' },
      context,
    );
    expect(event).toMatchObject({ agentId: 's1', state: 'gone' });
    expect(event).not.toHaveProperty('parentId');
  });
});

describe('Copilot, Cursor und Gemini', () => {
  it('liest Copilots Felder in Binnenmajuskeln und nimmt den Ereignisnamen vom Aufruf', () => {
    const event = fromHook(
      'copilot',
      { sessionId: 'c1', toolName: 'bash', cwd: '/work/laden' },
      { ...context, eventName: 'preToolUse' },
    );
    expect(event).toMatchObject({
      agentId: 'c1',
      state: 'working',
      activity: 'shell',
      project: 'laden',
    });
    const helper = fromHook(
      'copilot',
      { sessionId: 'c1', agentId: 'h1', agentType: 'reviewer' },
      { ...context, eventName: 'subagentStart' },
    );
    expect(helper).toMatchObject({ agentId: 'c1/h1', parentId: 'c1', agentName: 'reviewer' });
    expect(
      fromHook('copilot', { sessionId: 'c1' }, { ...context, eventName: 'agentStop' }),
    ).toMatchObject({ state: 'done' });
    expect(
      fromHook('copilot', { sessionId: 'c1' }, { ...context, eventName: 'errorOccurred' }),
    ).toMatchObject({ state: 'error' });
  });

  it('liest Cursors Gesprächskennung und schließt aus dem Ereignis auf die Arbeit', () => {
    const shell = fromHook(
      'cursor',
      {
        conversation_id: 'k1',
        hook_event_name: 'beforeShellExecution',
        workspace_roots: ['/work/werkstatt'],
      },
      context,
    );
    expect(shell).toMatchObject({
      agentId: 'k1',
      state: 'working',
      activity: 'shell',
      project: 'werkstatt',
    });
    const edit = fromHook(
      'cursor',
      { conversation_id: 'k1', hook_event_name: 'afterFileEdit' },
      context,
    );
    expect(edit).toMatchObject({ state: 'thinking' });
    const helper = fromHook(
      'cursor',
      {
        conversation_id: 'k1',
        hook_event_name: 'subagentStart',
        subagent_id: 'u1',
        subagent_type: 'explore',
      },
      context,
    );
    expect(helper).toMatchObject({ agentId: 'k1/u1', parentId: 'k1' });
  });

  it('nimmt für Gemini die Sitzungskennung notfalls aus der Umgebung', () => {
    const event = fromHook(
      'gemini',
      { tool_name: 'run_shell_command' },
      { ...context, eventName: 'BeforeTool', sessionId: 'g1' },
    );
    expect(event).toMatchObject({ agentId: 'g1', state: 'working', activity: 'shell' });
    expect(
      fromHook('gemini', { session_id: 'g1', hook_event_name: 'AfterAgent' }, context),
    ).toMatchObject({ state: 'done' });
  });
});

describe('Unbrauchbares', () => {
  it.each([
    ['unbekanntes Ereignis', { session_id: 's', hook_event_name: 'ConfigChange' }],
    ['ohne Sitzung', { hook_event_name: 'Stop' }],
    ['ohne Ereignis', { session_id: 's' }],
    ['Unteragent ohne Kennung', { session_id: 's', hook_event_name: 'SubagentStart' }],
    ['kein Objekt', 'x'],
    ['Liste', []],
  ])('ignoriert: %s', (_name, payload) => {
    expect(fromHook('claude-code', payload, context)).toBeUndefined();
  });
});

describe('Hilfsfunktionen', () => {
  it('kennt genau die unterstützten Werkzeuge', () => {
    for (const tool of HOOK_TOOLS) {
      expect(isHookTool(tool)).toBe(true);
    }
    expect(isHookTool('emacs')).toBe(false);
  });

  it('behält vom Pfad nur den letzten Ordner', () => {
    expect(projectName('/Users/jan/Repos/laden/')).toBe('laden');
    expect(projectName(String.raw`C:\arbeit\werkstatt`)).toBe('werkstatt');
    expect(projectName(undefined)).toBeUndefined();
  });

  it.each([
    ['WebSearch', 'web'],
    ['google_web_search', 'web'],
    ['Grep', 'search'],
    ['Bash', 'shell'],
    ['run_shell_command', 'shell'],
    ['apply_patch', 'edit'],
    ['Write', 'edit'],
    ['Read', 'read'],
    ['view', 'read'],
    ['mcp__irgendwas__tool', 'other'],
  ])('ordnet %s als %s ein', (tool, activity) => {
    expect(activityForTool(tool)).toBe(activity);
  });
});
