/**
 * Die Agentenwerkzeuge, deren Hooks der Server versteht. Steht im Protokoll,
 * weil Übersetzer, Meldeprogramm, Server und die OpenAPI-Beschreibung dieselbe
 * Liste brauchen.
 */
export const HOOK_TOOLS = ['claude-code', 'codex', 'copilot', 'cursor', 'gemini'] as const;
export type HookTool = (typeof HOOK_TOOLS)[number];

export function isHookTool(value: string): value is HookTool {
  return HOOK_TOOLS.some((tool) => tool === value);
}
