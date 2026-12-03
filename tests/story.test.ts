import { describe, expect, it } from 'vitest';

import { AGENT_STATES, parseEvent } from '../src/protocol/event.ts';
import type { AgentView } from '../src/protocol/world.ts';
import { WorldStore } from '../src/protocol/world.ts';
import type { LifeStage } from '../src/web/model/age.ts';
import { lifeStageAt } from '../src/web/model/age.ts';
import { SCENES } from '../src/web/scene/index.ts';
import { ACTIVITIES } from '../src/web/sim/activities.ts';
import { createStory, settingAt, STORY_CUES, STORY_SECONDS } from '../src/web/sim/story.ts';

const START = 1_800_000_000_000;

function byName(first: string, second: string): number {
  return first.localeCompare(second);
}

function shape(events: readonly { agentId: string; state: string }[]): string[] {
  return events.map((event) => `${event.agentId}:${event.state}`);
}

function playUntil(toSecond: number): WorldStore {
  const world = new WorldStore();
  const story = createStory(START);
  for (let second = 0; second <= toSecond; second += 1) {
    const now = START + second * 1000;
    for (const event of story.next(now)) {
      world.apply(event, now);
    }
    world.tick(now);
  }
  return world;
}

describe('Vorschau-Ablauf', () => {
  it('dauert eine halbe Stunde und bleibt innerhalb davon', () => {
    expect(STORY_SECONDS).toBe(1800);
    expect(STORY_CUES.length).toBeGreaterThan(300);
    expect(STORY_CUES.every((cue) => cue.at >= 0 && cue.at < STORY_SECONDS)).toBe(true);
  });

  it('liefert nur Ereignisse, die auch der Server annähme', () => {
    const story = createStory(START);
    const events = story.next(START + STORY_SECONDS * 1000);
    expect(events.length).toBe(STORY_CUES.length);
    for (const event of events) {
      expect(parseEvent(event, { now: START, newId: () => 'x' }).ok).toBe(true);
    }
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
  });

  it('zeigt alle Lagen, damit jede Art von Tätigkeit vorkommt', () => {
    const states = new Set(STORY_CUES.map((cue) => cue.state));
    const activities = new Set(STORY_CUES.map((cue) => cue.activity));
    for (const state of AGENT_STATES) {
      expect(states).toContain(state);
    }
    for (const activity of ['read', 'edit', 'shell', 'search', 'web']) {
      expect(activities).toContain(activity);
    }
  });

  it('hat unterwegs immer Leben auf der Wiese, aber nie Gedränge', () => {
    const world = new WorldStore();
    const story = createStory(START);
    const counts: number[] = [];
    for (let second = 0; second < STORY_SECONDS; second += 1) {
      const now = START + second * 1000;
      for (const event of story.next(now)) {
        world.apply(event, now);
      }
      world.tick(now);
      if (second % ACT === 60 || (second % ACT > 60 && second % ACT < 840)) {
        counts.push(world.snapshot().filter((agent) => agent.state !== 'gone').length);
      }
    }
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...counts)).toBeLessThanOrEqual(8);
  });

  it('räumt zur Pause zwischen den Akten und zum Ende die Bühne leer', () => {
    expect(playUntil(899).snapshot()).toEqual([]);
    expect(playUntil(STORY_SECONDS - 1).snapshot()).toEqual([]);
  });

  it('wiederholt sich: der zweite Durchlauf gleicht dem ersten', () => {
    const story = createStory(START);
    const first = shape(story.next(START + (STORY_SECONDS - 1) * 1000));
    const second = shape(story.next(START + (2 * STORY_SECONDS - 1) * 1000));
    expect(second).toEqual(first);
  });

  it('holt nach langer Pause nur den laufenden Durchlauf nach', () => {
    const story = createStory(START);
    story.next(START + 100_000);
    const late = story.next(START + (5 * STORY_SECONDS + 300) * 1000);
    expect(late.length).toBeLessThan(STORY_CUES.length * 2);
    expect(late.at(-1)?.id.startsWith('vorschau-5-')).toBe(true);
  });

  it('steigt mit Versatz mittendrin ein und zeigt gleich den richtigen Stand', () => {
    const story = createStory(START, 1000);
    const world = new WorldStore();
    for (const event of story.next(START)) {
      world.apply(event, START);
    }
    expect(world.snapshot().filter((agent) => agent.state !== 'gone').length).toBeGreaterThan(2);
    expect(story.setting(START)).toEqual({ sceneId: 'markt', dayTime: 'nacht' });
  });

  it('verkraftet jeden Versatz: negativ, riesig oder unsinnig', () => {
    expect(createStory(START, -100).setting(START)).toEqual(settingAt(STORY_SECONDS - 100));
    expect(createStory(START, STORY_SECONDS * 3 + 50).setting(START)).toEqual(settingAt(50));
    for (const offset of [NaN, Infinity]) {
      const story = createStory(START, offset);
      expect(story.setting(START)).toEqual(settingAt(0));
      expect(story.next(START + 60_000).length).toBeGreaterThan(0);
    }
  });

  it('wandert durch alle Schauplätze, beginnt am Leuchtturm und zeigt alle Tageszeiten', () => {
    const shares = new Map<string, number>();
    const dayTimes = new Set<string>();
    for (let second = 0; second < STORY_SECONDS; second += 1) {
      const setting = settingAt(second);
      shares.set(setting.sceneId, (shares.get(setting.sceneId) ?? 0) + 1);
      dayTimes.add(setting.dayTime);
    }
    expect(settingAt(0).sceneId).toBe('leuchtturm');
    expect(shares.keys().toArray().toSorted(byName)).toEqual(
      SCENES.map((scene) => scene.id).toSorted(byName),
    );
    for (const seconds of shares.values()) {
      expect(seconds).toBeGreaterThanOrEqual(240);
      expect(seconds).toBeLessThanOrEqual(270);
    }
    expect(dayTimes).toEqual(new Set(['tag', 'abend', 'nacht']));
    expect(settingAt(STORY_SECONDS + 10)).toEqual(settingAt(10));
  });
});

const ACT = STORY_SECONDS / 2;

function at(second: number): number {
  return START + second * 1000;
}

describe('Fragen in der Vorschau', () => {
  const firstAsk = STORY_CUES.find((cue) => cue.question !== undefined);
  if (firstAsk === undefined) {
    throw new Error('Der Ablauf enthält keine Rückfrage.');
  }
  const asker = firstAsk.shift.id;

  it('gibt jeder Rückfrage eine Frage mit mehreren Möglichkeiten, die es als Tätigkeit gibt', () => {
    const waiting = STORY_CUES.filter((cue) => cue.state === 'waiting');
    expect(waiting.length).toBeGreaterThan(5);
    const known = new Set(ACTIVITIES.map((activity) => activity.id));
    const texts = new Set<string>();
    for (const cue of waiting) {
      expect(cue.question?.choices.length).toBeGreaterThanOrEqual(2);
      texts.add(cue.question?.text ?? '');
      const choices = cue.question?.choices ?? [];
      for (const choice of choices) {
        expect(known).toContain(choice.wish);
        expect(choice.label.length).toBeGreaterThan(2);
      }
    }
    expect(texts.size).toBeGreaterThan(3);
  });

  it('stellt die Frage, solange die Figur wartet, und nicht davor oder danach', () => {
    const story = createStory(START);
    story.next(at(firstAsk.at - 1));
    expect(story.questionFor(asker)).toBeUndefined();
    story.next(at(firstAsk.at + 1));
    expect(story.questionFor(asker)).toBe(firstAsk.question);
    story.next(at(firstAsk.at + firstAsk.lasts + 1));
    expect(story.questionFor(asker)).toBeUndefined();
  });

  it('lässt die Figur nach der Antwort gleich loslegen und nennt, wie lange sie dafür hat', () => {
    const story = createStory(START);
    story.next(at(firstAsk.at + 1));
    const answered = story.answer(asker, 1, at(firstAsk.at + 10));
    expect(answered?.choice).toBe(firstAsk.question?.choices[1]);
    expect(answered?.seconds).toBeCloseTo(firstAsk.lasts - 10);
    expect(story.questionFor(asker)).toBeUndefined();
    const [event] = story.next(at(firstAsk.at + 10.5));
    expect(event).toMatchObject({
      agentId: asker,
      state: 'working',
      activity: firstAsk.question?.choices[1]?.activity,
    });
    expect(parseEvent(event, { now: START, newId: () => 'x' }).ok).toBe(true);
  });

  it('nimmt eine Antwort nur einmal und nur auf eine offene Frage mit gültiger Wahl', () => {
    const story = createStory(START);
    expect(story.answer(asker, 0, at(1))).toBeUndefined();
    story.next(at(firstAsk.at + 1));
    expect(story.answer(asker, 99, at(firstAsk.at + 2))).toBeUndefined();
    expect(story.answer('niemand', 0, at(firstAsk.at + 2))).toBeUndefined();
    expect(story.answer(asker, 0, at(firstAsk.at + 2))).toBeDefined();
    expect(story.answer(asker, 0, at(firstAsk.at + 3))).toBeUndefined();
  });

  it('geht ohne Antwort einfach weiter wie bisher', () => {
    const untouched = createStory(START);
    const answered = createStory(START);
    answered.next(at(firstAsk.at + 1));
    answered.answer(asker, 0, at(firstAsk.at + 2));
    const shape = (story: ReturnType<typeof createStory>): string[] =>
      story
        .next(at(STORY_SECONDS - 1))
        .filter((event) => !event.id.includes('antwort'))
        .map((event) => `${event.agentId}:${event.state}`);
    const rest = shape(answered);
    expect(shape(untouched).slice(-rest.length)).toEqual(rest);
  });
});

/**
Spielt den Ablauf und meldet je Sekunde, wer in welchem Alter auf der Bühne ist.
*/
function ages(onSecond: (second: number, stages: ReadonlyMap<string, LifeStage>) => void): void {
  const story = createStory(START);
  const world = new WorldStore();
  for (let second = 0; second < STORY_SECONDS * 2; second += 1) {
    const now = at(second);
    for (const event of story.next(now)) {
      world.apply(event, now);
    }
    world.tick(now);
    const stages = new Map<string, LifeStage>();
    for (const agent of world.snapshot()) {
      const firstSeen = story.firstSeenOf(agent.id, now) ?? agent.firstSeen;
      const aged: AgentView = { ...agent, firstSeen };
      if (agent.state !== 'gone') {
        stages.set(agent.id, lifeStageAt(aged, now));
      }
    }
    onSecond(second, stages);
  }
}

describe('Alter in der Vorschau', () => {
  it('zeigt die meiste Zeit alle sechs Lebensalter zugleich', () => {
    let full = 0;
    let counted = 0;
    ages((second, stages) => {
      const within = second % ACT;
      if (within < 60 || within >= 840) {
        return;
      }
      counted += 1;
      full += new Set(stages.values()).size === 6 ? 1 : 0;
    });
    expect(full / counted).toBeGreaterThan(0.8);
  });

  it('lässt Ada als Kleinkind ankommen und Emil hochbetagt werden — in jedem Durchlauf gleich', () => {
    const seen = new Map<string, LifeStage[]>();
    ages((second, stages) => {
      for (const [id, stage] of stages) {
        const key = `${id}@${Math.floor(second / STORY_SECONDS)}`;
        const list = seen.get(key) ?? [];
        if (list.at(-1) !== stage) {
          list.push(stage);
        }
        seen.set(key, list);
      }
    });
    expect(seen.get('ada@0')).toEqual(['toddler', 'child', 'teen', 'adult']);
    expect(seen.get('emil@0')).toEqual(['senior', 'elder']);
    expect(seen.get('ada@1')).toEqual(seen.get('ada@0'));
  });

  it('kennt das Alter nur von Figuren aus dem Ablauf', () => {
    expect(createStory(START).firstSeenOf('niemand', START)).toBeUndefined();
  });
});
