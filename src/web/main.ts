import { createDemo } from '../protocol/demo.ts';
import { createRandom } from '../protocol/names.ts';
import type { AgentView } from '../protocol/world.ts';
import { createAnswers } from './app/answers.ts';
import { watchAttention } from './app/attention.ts';
import { createCanvasSink } from './app/canvas-sink.ts';
import { createServerClock } from './app/clock.ts';
import type { Display, Fit } from './app/display.ts';
import { displayFor, doesCoverScreen, fitFor } from './app/display.ts';
import { wireFullscreen } from './app/fullscreen.ts';
import { hideControlsWhenIdle } from './app/idle.ts';
import { runLoop } from './app/loop.ts';
import { createPreviewAnswers } from './app/preview-answers.ts';
import type { Settings } from './app/settings.ts';
import {
  currentDay,
  findScene,
  isDayChoice,
  loadSettings,
  remember,
  stored,
} from './app/settings.ts';
import type { AgentTarget } from './app/sources.ts';
import type { LocalSource } from './app/sources.ts';
import { runLocal, runStream } from './app/sources.ts';
import { THEMES } from './art/themes.ts';
import { DAY_TIMES } from './model/day-time.ts';
import { STAGE_HEIGHT, STAGE_WIDTH } from './model/geometry.ts';
import { describe, displayName } from './render/labels.ts';
import { Stage } from './render/stage.ts';
import { SCENES } from './scene/index.ts';
import type { Scene } from './scene/types.ts';
import { WorldLife } from './sim/happenings.ts';
import { Homeward } from './sim/homeward.ts';
import type { Pet } from './sim/pets.ts';
import { createPets } from './sim/pets.ts';
import type { Story } from './sim/story.ts';
import { createStory } from './sim/story.ts';
import { Troupe } from './sim/troupe.ts';

interface Controls {
  readonly canvas: HTMLCanvasElement;
  readonly sceneSelect: HTMLSelectElement;
  readonly daySelect: HTMLSelectElement;
  readonly namesBox: HTMLInputElement;
  readonly status: HTMLOutputElement;
  readonly roster: HTMLUListElement;
  readonly alerts: HTMLUListElement;
  readonly card: HTMLElement;
  readonly answer: HTMLDialogElement;
  readonly fullscreen: HTMLButtonElement;
}

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.querySelector(`#${id}`);
  if (!(found instanceof type)) {
    throw new TypeError(`Element #${id} fehlt.`);
  }
  return found;
}

function findControls(): Controls {
  return {
    canvas: element('stage', HTMLCanvasElement),
    sceneSelect: element('scene', HTMLSelectElement),
    daySelect: element('daytime', HTMLSelectElement),
    namesBox: element('names', HTMLInputElement),
    status: element('status', HTMLOutputElement),
    roster: element('roster', HTMLUListElement),
    alerts: element('alerts', HTMLUListElement),
    card: element('card', HTMLElement),
    answer: element('answer', HTMLDialogElement),
    fullscreen: element('fullscreen', HTMLButtonElement),
  };
}

function fillControls(controls: Controls, settings: Settings): void {
  const { sceneSelect, daySelect, namesBox } = controls;
  for (const option of SCENES) {
    sceneSelect.add(new Option(option.title, option.id));
  }
  for (const dayTime of DAY_TIMES) {
    daySelect.add(new Option(THEMES[dayTime].title, dayTime));
  }
  sceneSelect.value = settings.scene.id;
  daySelect.value = settings.dayChoice;
  namesBox.checked = stored('coastlings.namen') !== 'nein';
}

/**
Vollbild hat viele Gesichter: die Seite selbst, als App vom Startbildschirm, oder der Rahmen, in dem
sie eingebettet ist. Den letzten Fall verrät nur die Größe des Fensters.
*/
function isFullscreen(): boolean {
  return (
    document.fullscreenElement !== null ||
    matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ||
    doesCoverScreen(
      { width: innerWidth, height: innerHeight },
      { width: screen.width, height: screen.height },
    )
  );
}

function currentFit(display: Display): Fit {
  return fitFor(
    // Am Handy zählt der sichtbare Ausschnitt: Adressleiste und Drehen ändern ihn, ohne dass das Fenster es meldet.
    {
      width: visualViewport?.width ?? innerWidth,
      height: visualViewport?.height ?? innerHeight,
      pixelRatio: devicePixelRatio,
      wantsFill: isFullscreen(),
    },
    { width: STAGE_WIDTH, height: STAGE_HEIGHT },
    display,
  );
}

interface World {
  readonly stage: Stage;
  readonly troupe: Troupe;
  readonly pets: readonly Pet[];
  readonly life: WorldLife;
}

function showScene(scene: Scene, settings: Settings, world: World): void {
  settings.scene = scene;
  world.stage.setView(scene, THEMES[currentDay(settings.dayChoice)]);
  world.troupe.setScene(scene, performance.now());
  for (const pet of world.pets) {
    pet.reset(scene);
  }
  world.life.setScene(scene);
}

function wireControls(controls: Controls, settings: Settings, world: World): void {
  const { sceneSelect, daySelect, namesBox } = controls;
  sceneSelect.addEventListener('change', () => {
    if (sceneSelect.value === TOUR) {
      return;
    }

    const scene = findScene(sceneSelect.value);
    remember('coastlings.szene', scene.id);
    showScene(scene, settings, world);
  });
  daySelect.addEventListener('change', () => {
    settings.dayChoice = isDayChoice(daySelect.value) ? daySelect.value : 'auto';
    remember('coastlings.zeit', settings.dayChoice);
  });
  namesBox.addEventListener('change', () => {
    remember('coastlings.namen', namesBox.checked ? 'ja' : 'nein');
  });
}

const TOUR = 'rundgang';

/**
Die Vorschau führt als Rundgang von Schauplatz zu Schauplatz; wer selbst einen wählt, bleibt dort.
*/
function offerTour(controls: Controls): void {
  const { sceneSelect, daySelect } = controls;
  sceneSelect.add(new Option('Rundgang', TOUR), 0);
  sceneSelect.value = TOUR;
  const auto = daySelect.options[0];
  if (auto !== undefined) {
    auto.text = 'wie im Rundgang';
  }
  daySelect.value = 'auto';
}

/**
Die Vorschau führt Schauplatz und Tageszeit selbst, solange niemand etwas anderes gewählt hat.
*/
function previewSource(
  story: Story,
  controls: Controls,
  settings: Settings,
  world: World,
): LocalSource {
  return {
    title: 'Vorschau',
    next: (now) => story.next(now),
    adjust: (agent, now) => ({
      ...agent,
      firstSeen: story.firstSeenOf(agent.id, now) ?? agent.firstSeen,
    }),
    afterTick(now): void {
      const setting = story.setting(now);
      if (controls.daySelect.value === 'auto') {
        settings.dayChoice = setting.dayTime;
      }
      if (controls.sceneSelect.value !== TOUR || setting.sceneId === settings.scene.id) {
        return;
      }

      showScene(findScene(setting.sceneId), settings, world);
    },
  };
}

function fitCanvas(canvas: HTMLCanvasElement, stage: Stage, display: Display): void {
  const fit = (): void => {
    const { paintScale, cssWidth, cssHeight, isFilling } = currentFit(display);
    document.body.classList.toggle('filling', isFilling);
    if (paintScale !== stage.scale) {
      stage.setScale(paintScale);
    }
    canvas.width = STAGE_WIDTH * paintScale;
    canvas.height = STAGE_HEIGHT * paintScale;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
  };
  fit();
  let resizing: ReturnType<typeof setTimeout> | undefined;
  const refit = (): void => {
    // Neu malen kostet einen Moment — erst, wenn das Fenster zur Ruhe gekommen ist.
    clearTimeout(resizing);
    resizing = setTimeout(fit, 250);
  };
  addEventListener('resize', refit);
  addEventListener('orientationchange', refit);
  document.addEventListener('fullscreenchange', refit);
  visualViewport?.addEventListener('resize', refit);
}

function rosterWriter(
  roster: HTMLUListElement,
  agents: ReadonlyMap<string, AgentView>,
  troupe: Troupe,
): () => void {
  return () => {
    roster.replaceChildren(
      ...agents.values().map((agent) => {
        const item = document.createElement('li');
        const activity = troupe.actors.find((actor) => actor.id === agent.id)?.activity;
        item.textContent =
          activity === undefined || activity === null
            ? `${displayName(agent)} ${describe(agent)}.`
            : `${displayName(agent)} ${describe(agent)} — die Figur ${activity.title}.`;
        return item;
      }),
    );
  };
}

function start(): void {
  const controls = findControls();
  const context = controls.canvas.getContext('2d');
  if (context === null) {
    throw new Error('Dieser Browser kann nicht zeichnen.');
  }

  const query = new URLSearchParams(location.search);
  const settings = loadSettings(query);
  const display = displayFor(query);
  const shownDay = currentDay(settings.dayChoice);
  fillControls(controls, settings);

  const stage = new Stage(settings.scene, THEMES[shownDay], currentFit(display).paintScale);
  const troupe = new Troupe(settings.scene, createRandom(Date.now() % 100_000));
  const pets = createPets(settings.scene, createRandom(Date.now() % 7919));
  const life = new WorldLife(settings.scene, shownDay, createRandom(Date.now() % 104_729));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const agents = new Map<string, AgentView>();
  const writeRoster = rosterWriter(controls.roster, agents, troupe);
  wireFullscreen(controls.fullscreen);
  hideControlsWhenIdle(document.body, element('controls', HTMLFormElement));
  const story = query.has('vorschau')
    ? createStory(Date.now(), Number(query.get('vorschau')) || 0)
    : undefined;
  const answers =
    story === undefined
      ? createAnswers(controls.answer)
      : createPreviewAnswers(controls.answer, story, troupe, () => {
          attention.refresh();
        });
  const clock = createServerClock();
  const homeward = new Homeward();
  const sendHome = (id: string): void => {
    const agent = agents.get(id);
    if (agent === undefined) {
      return;
    }
    const away = homeward.send(agent);
    agents.set(id, away);
    troupe.upsert(away, performance.now());
    writeRoster();
    attention.refresh();
  };
  const attention = watchAttention(
    {
      canvas: controls.canvas,
      alerts: controls.alerts,
      card: controls.card,
      troupe,
      agents,
      answers,
      now: clock.now,
      sendHome,
    },
    stage,
  );
  const target: AgentTarget = {
    agents,
    troupe,
    homeward,
    writeRoster(): void {
      writeRoster();
      attention.refresh();
    },
    setAsks: answers.setNotices,
    syncClock: clock.sync,
  };

  const world: World = { stage, troupe, pets, life };
  wireControls(controls, settings, world);
  fitCanvas(controls.canvas, stage, display);
  const sink = createCanvasSink(controls.canvas, context, () => stage.scale);

  if (story !== undefined) {
    document.body.classList.add('preview');
    offerTour(controls);
    runLocal(previewSource(story, controls, settings, world), controls.status, target);
  } else if (query.has('demo')) {
    const demo = createDemo(Number(query.get('demo')) || 7, Date.now());
    runLocal({ title: 'Vorführung', next: (now) => demo.next(now) }, controls.status, target);
  } else {
    runStream(controls.status, target);
  }

  runLoop({
    stage,
    troupe,
    pets,
    life,
    sink,
    calm,
    shownDay,
    frameMs: display.frameMs,
    scene: () => settings.scene,
    currentDay: () => currentDay(settings.dayChoice),
    showNames: () => controls.namesBox.checked,
    serverNow: clock.now,
  });
}

start();
