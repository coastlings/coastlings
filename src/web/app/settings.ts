import { dayTimeForHour } from '../art/themes.ts';
import type { DayTime } from '../model/day-time.ts';
import { DAY_TIMES } from '../model/day-time.ts';
import { SCENES } from '../scene/index.ts';
import type { Scene } from '../scene/types.ts';

export type DayChoice = DayTime | 'auto';

/**
Was die Besucherin eingestellt hat; Auswahlfelder ändern es laufend.
*/
export interface Settings {
  scene: Scene;
  dayChoice: DayChoice;
}

export function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ohne Speicher gelten die Einstellungen eben nur für diesen Besuch.
  }
}

export function findScene(id: string | null): Scene {
  return SCENES.find((scene) => scene.id === id) ?? SCENES[0];
}

export function isDayChoice(value: string | null): value is DayChoice {
  return value === 'auto' || DAY_TIMES.some((dayTime) => dayTime === value);
}

export function currentDay(choice: DayChoice): DayTime {
  return choice === 'auto' ? dayTimeForHour(new Date().getHours()) : choice;
}

/**
Adresszeile vor gespeicherter Wahl, sonst die erste Szene und die Tageszeit nach der Uhr.
*/
export function loadSettings(query: URLSearchParams): Settings {
  const scene = findScene(query.get('szene') ?? stored('coastlings.szene'));
  const wantedDay = query.get('zeit') ?? stored('coastlings.zeit');
  return { scene, dayChoice: isDayChoice(wantedDay) ? wantedDay : 'auto' };
}
