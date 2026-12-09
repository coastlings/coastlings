import type { AgentView } from '../../protocol/world.ts';
import type { LifeStage } from '../model/age.ts';

/**
Was neben und unter den Figuren als Text steht: Namensschild, Schriftfarbe
je Werkzeug und der kurze Satz für die Liste.
*/

const WORK_WORDS: Readonly<Record<NonNullable<AgentView['activity']>, string>> = {
  read: 'liest',
  edit: 'schreibt',
  shell: 'führt etwas aus',
  search: 'sucht',
  web: 'holt etwas aus dem Netz',
  other: 'arbeitet',
};

/**
Jedes Werkzeug hat seine Schriftfarbe, damit man am Namen sieht, wer da arbeitet. Alle sind hell
genug für das dunkle Namensschild.
*/
const SOURCE_COLORS: Readonly<Record<string, string>> = {
  'claude-code': '#f6a35c',
  codex: '#7fe0c4',
  gemini: '#8fb8ff',
  copilot: '#c9a8ff',
  cursor: '#ffe27a',
};
const PLAIN_COLOR = '#f0ecdf';

export function sourceColor(source: string): string {
  return Object.hasOwn(SOURCE_COLORS, source)
    ? (SOURCE_COLORS[source] ?? PLAIN_COLOR)
    : PLAIN_COLOR;
}

/**
Das Alter der Figur in einem Wort fürs Kärtchen; ohne „der“ oder „die“, damit es für alle passt.
*/
const STAGE_WORDS: Readonly<Record<LifeStage, string>> = {
  toddler: 'Kleinkind',
  child: 'Kind',
  teen: 'jugendlich',
  adult: 'erwachsen',
  senior: 'älter',
  elder: 'hochbetagt',
};

export function stageWord(stage: LifeStage): string {
  return STAGE_WORDS[stage];
}

const PREFIX_LENGTH = 3;

/**
Der Name mit dem Projekt davor, damit man sieht, wer wohin gehört: „BC Ole“. Kurze Projektnamen
bleiben ganz, lange werden auf ihren Anfang gekürzt.
*/
export function displayName(agent: AgentView): string {
  const project = agent.project?.trim() ?? '';
  if (project === '') {
    return agent.name;
  }
  const prefix = project.length <= PREFIX_LENGTH + 1 ? project : project.slice(0, PREFIX_LENGTH);
  return `${prefix.toUpperCase()} ${agent.name}`;
}

const LABEL_LENGTH = 12;

/**
Was unter der Figur steht: der Name mit Projekt, so lang, wie das Schild Platz bietet.
Helfer tragen kein Schild: sie stehen dicht bei ihrem Auftraggeber, und zwei Schilder überdeckten
sich; wer sie sind, sagt das Kärtchen. Schild und Schrift richten sich beide hiernach.
*/
export function labelOf(agent: AgentView): string {
  return agent.parentId === null ? displayName(agent).slice(0, LABEL_LENGTH) : '';
}

/**
Kurzer deutscher Satz für die Textliste: was der Agent tut — nicht, wie die Figur es zeigt.
*/
export function describe(agent: AgentView): string {
  if (agent.asleep) {
    return 'meldet sich nicht mehr';
  }
  switch (agent.state) {
    case 'idle': {
      return 'ruht';
    }
    case 'thinking': {
      return 'denkt nach';
    }
    case 'working': {
      return WORK_WORDS[agent.activity ?? 'other'];
    }
    case 'waiting': {
      return 'wartet auf dich';
    }
    case 'blocked': {
      return 'kommt nicht weiter';
    }
    case 'error': {
      return 'hat einen Fehler';
    }
    case 'done': {
      return 'ist fertig';
    }
    case 'gone': {
      return 'geht nach Hause';
    }
  }
}
