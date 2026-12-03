/**
Malt ein einzelnes Bild der Wiese in eine PNG-Datei — ohne Browser.
Für Bildschirmfotos und um Änderungen an der Grafik schnell anzusehen:

  node scripts/render-frame.ts bild.png --szene wiese --zeit abend --sekunden 60

Mit `--ereignis geese-v --fortschritt 0.5` kommt genau ein Weltereignis ins Bild;
ohne diese Angabe keines, damit Vergleichsbilder gleich bleiben.

Die Figuren der Vorführung sind erst Sekunden alt; damit alle Lebensalter zu sehen sind, bekommen sie
mit `--alter gemischt` (Vorgabe) reihum ein anderes Alter. `--alter echt` lässt es, wie es ist.
*/
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';

import { createDemo } from '../src/protocol/demo.ts';
import { createRandom } from '../src/protocol/names.ts';
import type { AgentView } from '../src/protocol/world.ts';
import { WorldStore } from '../src/protocol/world.ts';
import { THEMES } from '../src/web/art/themes.ts';
import type { Painting } from '../src/web/gfx/painting.ts';
import type { DayTime } from '../src/web/model/day-time.ts';
import { DAY_TIMES } from '../src/web/model/day-time.ts';
import type { Play } from '../src/web/model/happening.ts';
import { compose, Stage } from '../src/web/render/stage.ts';
import { SCENES } from '../src/web/scene/index.ts';
import { canHappen, createPlay, findHappening, playAt } from '../src/web/sim/happenings.ts';
import { createPets, stepPets } from '../src/web/sim/pets.ts';
import { Troupe } from '../src/web/sim/troupe.ts';

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xed_b8_83_20 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xff_ff_ff_ff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/**
Kodiert ein gemaltes Bild als PNG.
*/
function toPng(painting: Painting): Buffer {
  const width = painting.pixelWidth;
  const height = painting.pixelHeight;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw.set(painting.data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', new Uint8Array()),
  ]);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    szene: { type: 'string', default: 'leuchtturm' },
    zeit: { type: 'string', default: 'tag' },
    sekunden: { type: 'string', default: '75' },
    faktor: { type: 'string', default: '4' },
    startwert: { type: 'string', default: '7' },
    namen: { type: 'string', default: 'ja' },
    ereignis: { type: 'string' },
    fortschritt: { type: 'string', default: '0.5' },
    alter: { type: 'string', default: 'gemischt' },
  },
});

const scene = SCENES.find((candidate) => candidate.id === values.szene) ?? SCENES[0];
const dayTime: DayTime = DAY_TIMES.find((candidate) => candidate === values.zeit) ?? 'tag';
const seconds = Number(values.sekunden);
const stage = new Stage(scene, THEMES[dayTime], Number(values.faktor));
const troupe = new Troupe(scene, createRandom(Number(values.startwert)));
const pets = createPets(scene, createRandom(Number(values.startwert) + 1));
const world = new WorldStore();
const demo = createDemo(Number(values.startwert), 0);

/**
Minuten, um die eine Figur älter gemacht wird: je eine für jedes Lebensalter.
*/
const AGES_MINUTES = [120, 0, 25, 3, 60, 9];
const order: string[] = [];

function aged(agent: AgentView): AgentView {
  if (values.alter === 'echt') {
    return agent;
  }
  if (!order.includes(agent.id)) {
    order.push(agent.id);
  }
  const minutes = AGES_MINUTES[order.indexOf(agent.id) % AGES_MINUTES.length] ?? 0;
  return { ...agent, firstSeen: agent.firstSeen - minutes * 60_000 };
}

// Die Vorführung im Zeitraffer durchspielen, damit die Figuren an ihren Plätzen sind.
for (let time = 0; time <= seconds * 1000; time += 100) {
  for (const event of demo.next(time)) {
    for (const change of world.apply(event, time)) {
      if (change.kind === 'upsert') {
        troupe.upsert(aged(change.agent), time);
      }
    }
  }
  for (const change of world.tick(time)) {
    if (change.kind === 'upsert') {
      troupe.upsert(aged(change.agent), time);
    } else {
      troupe.remove(change.id);
    }
  }
  troupe.setClock(time);
  troupe.step(0.1, time);
  stepPets(pets, 0.1, time, scene);
}

/**
Das gewünschte Weltereignis; es muss zu Schauplatz und Tageszeit passen.
*/
function chosenHappening(): Play | undefined {
  if (values.ereignis === undefined) {
    return undefined;
  }
  const happening = findHappening(values.ereignis);
  if (happening === undefined) {
    throw new Error(`Unbekanntes Ereignis: ${values.ereignis}`);
  }
  if (!canHappen(happening, scene, dayTime)) {
    throw new Error(`${happening.id} passt nicht zu ${scene.title} am ${THEMES[dayTime].title}.`);
  }
  const play = createPlay(happening, scene, createRandom(Number(values.startwert) + 2));
  return playAt(play, Number(values.fortschritt));
}

const happening = chosenHappening();
const frame = compose(stage, troupe.actors, {
  timeMs: seconds * 1000,
  showNames: values.namen !== 'nein',
  calm: false,
  pets,
  ...(happening !== undefined && { happening }),
});
const target = positionals[0] ?? 'coastlings.png';
writeFileSync(target, toPng(frame));
console.info(
  `${target}: ${scene.title}, ${THEMES[dayTime].title}, ${troupe.actors.length} Figuren`,
);
