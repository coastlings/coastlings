/**
Schreibt docs/bildsprache.md aus dem Katalog der Tätigkeiten und der
Weltereignisse — damit die Listen in der Dokumentation nie vom Code abweichen:

  node scripts/list-activities.ts
*/
import { writeFileSync } from 'node:fs';

import { THEMES } from '../src/web/art/themes.ts';
import type { Place } from '../src/web/model/places.ts';
import type { Situation } from '../src/web/sim/activities.ts';
import { ACTIVITIES, SITUATIONS } from '../src/web/sim/activities.ts';
import { HAPPENINGS, WHERE_TITLES } from '../src/web/sim/happenings.ts';

const SITUATION_TITLES: Readonly<Record<Situation, readonly [string, string]>> = {
  idle: ['Der Agent ruht', 'keine Sprechblase'],
  thinking: ['Der Agent denkt nach', 'drei Punkte'],
  read: ['Der Agent liest', 'Buch'],
  edit: ['Der Agent schreibt', 'Stift'],
  shell: ['Der Agent führt etwas aus', 'Eingabezeichen'],
  search: ['Der Agent sucht', 'Lupe'],
  web: ['Der Agent holt etwas aus dem Netz', 'Weltkugel'],
  other: ['Der Agent arbeitet an etwas anderem', 'Stern'],
  waiting: ['Der Agent wartet auf dich', 'Ausrufezeichen, hüpfend'],
  blocked: ['Der Agent kommt nicht weiter', 'Pausenzeichen'],
  error: ['Der Agent hat einen Fehler', 'Kreuz'],
  done: ['Der Agent ist fertig', 'Haken'],
  asleep: ['Der Agent meldet sich nicht mehr', 'Z'],
};

const PLACE_TITLES: Readonly<Record<Place, string>> = {
  bench: 'Bank',
  blanket: 'Picknickdecke',
  tree: 'unter einem Baum',
  bed: 'Beet',
  tower: 'Turm oder Leiter',
  house: 'am Haus',
  shore: 'Ufer',
  fence: 'Zaun oder Waldrand',
  open: 'freie Wiese',
  front: 'vorn am Wegweiser',
  corner: 'abseits',
};

const lines: string[] = [
  '# Bildsprache',
  '',
  'Erzeugt aus dem Katalog mit `node scripts/list-activities.ts` — nicht von Hand ändern.',
  '',
  'Die Figuren sind kleine Küstenbewohner, im Code gezeichnet. Was sie können:',
  'gehen, stehen, sich bücken, knien, sitzen, aus der Tasse trinken, Ausschau halten,',
  'fotografieren, klettern. Jede Tätigkeit ist eine Abfolge dieser Haltungen an einem bestimmten Ort,',
  'oft mit einem kleinen Stück Zubehör.',
  '',
  '## Wie man die Lage erkennt',
  '',
  '- **Am Ort.** Wer auf dich wartet, steht immer vorn am Wegweiser. Wer einen Fehler hat oder nicht',
  '  weiterkommt, hockt abseits. Fertige sitzen auf der Picknickdecke oder feiern auf der Wiese.',
  '- **An der Sprechblase.** Jede Lage hat ein eigenes Zeichen mit eigener Form; die Farbe allein trägt',
  '  nie die Bedeutung.',
  '- **An der Bewegung.** Nur die Sprechblase „wartet auf dich“ hüpft. Alles andere bleibt ruhig.',
  '- **Als Text.** Dieselbe Auskunft steht in einer Liste für Vorleseprogramme.',
  '',
  'Nach zweieinhalb Minuten in derselben Lage sucht sich eine Figur eine neue Tätigkeit aus derselben',
  'Gruppe. Ändert sich die Lage, wechselt sie sofort.',
  '',
  `## Die ${ACTIVITIES.length} Tätigkeiten`,
  '',
];
for (const situation of SITUATIONS) {
  const [title, bubble] = SITUATION_TITLES[situation];
  const pool = ACTIVITIES.filter((activity) => activity.situation === situation);
  lines.push(
    `### ${title}`,
    '',
    `Sprechblase: ${bubble}. ${pool.length} Tätigkeiten.`,
    '',
    '| Die Figur … | Wo |',
    '| --- | --- |',
  );
  for (const activity of pool) {
    const place = activity.roam === true ? 'zieht umher' : PLACE_TITLES[activity.place];
    lines.push(`| ${activity.title} | ${place} |`);
  }
  lines.push('');
}
lines.push(
  '## Zierde ohne Bedeutung',
  '',
  'Der Hund, der Gleitschirm, das Segelboot, Möwen, Schmetterlinge, Glühwürmchen, Rauch aus dem',
  'Schornstein und ziehende Wolken melden nichts. Sie machen die Wiese lebendig und verschwinden,',
  'wenn im Betriebssystem „Bewegung reduzieren“ eingestellt ist.',
  '',
  `## Die ${HAPPENINGS.length} Weltereignisse`,
  '',
  'Unabhängig von den Agenten geschieht immer wieder etwas Kleines in der Welt. Es läuft höchstens',
  'ein Ereignis zugleich, dazwischen sind sechs bis zwanzig Sekunden Ruhe. Gewählt wird nur, was zum',
  'Schauplatz und zur Tageszeit passt, und ein Ereignis kommt erst wieder, wenn drei Viertel der',
  'übrigen passenden dran waren. Bei „Bewegung reduzieren“ gibt es keine Ereignisse.',
  '',
  'Ein einzelnes Ereignis ansehen: `node scripts/render-frame.ts bild.png --ereignis geese-v`.',
  '',
  '| Was geschieht | Wo | Wann | Kennung |',
  '| --- | --- | --- | --- |',
  ...HAPPENINGS.map(
    (happening) =>
      `| ${happening.title} | ${WHERE_TITLES[happening.where]} | ${happening.when
        .map((dayTime) => THEMES[dayTime].title)
        .join(', ')} | \`${happening.id}\` |`,
  ),
  '',
);
writeFileSync('docs/bildsprache.md', lines.join('\n'));
console.info(
  `docs/bildsprache.md: ${ACTIVITIES.length} Tätigkeiten, ${HAPPENINGS.length} Weltereignisse`,
);
