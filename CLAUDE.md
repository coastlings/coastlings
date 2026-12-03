# Coastlings — Regeln für die Arbeit an diesem Projekt

## Prüfen

- Vor jedem Commit: `npm run check` (Typen, Linter, Formatierung, toter Code, Kommentaranteil,
  Unit-Tests mit Abdeckungsgrenzen, Bildtests, Bau). CI führt dasselbe aus.
- Einzeln: `npm run typecheck`, `npm run lint`, `npm test` (Projekt `unit`, Sekunden, mit Abdeckung),
  `npm run test:visual` (Projekt `visual`: ganze Bilder und die ganze Vorschau, `*.visual.test.ts`),
  `npm run format`.
- Grafik ansehen ohne Browser: `node scripts/render-frame.ts bild.png --szene leuchtturm --zeit tag`.

## Regelsatz

- TypeScript im strengsten Modus (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- ESLint mit `strictTypeChecked` und `stylisticTypeChecked`. Keine `eslint-disable`-Kommentare, kein `any`,
  keine Typumgehung per `as unknown as`. Wenn eine Regel stört, den Code ändern, nicht die Regel.
- Nur Syntax, die Node ohne Übersetzung ausführen kann (`erasableSyntaxOnly`): keine `enum`,
  keine Parametereigenschaften. Importe mit Endung `.ts`.
- Dazu `unicorn`, `regexp`, `sonarjs` und Grenzen für Größe und Verschachtelung (siehe `eslint.config.js`).
- Wenig Kommentar: nur das Warum, nie hinter Code in derselben Zeile; höchstens ein Viertel einer Datei.
- Was gelten soll, wird als Prüfung gebaut (Linter, Test, Skript), nicht als Satz in diese Datei.
- Keine Laufzeitabhängigkeiten. Eine neue braucht eine Begründung in `docs/rahmenbedingungen.md`.

## Schichten (per ESLint erzwungen)

- `src/protocol` und `src/adapters`: rein, kein Browser, kein Node; das Protokoll kennt die Übersetzer nicht.
- `src/shared`: Node-Code, den Server und Kommandozeile beide brauchen (Unterschriften); kennt nur das Protokoll.
- `src/server`: Node, kennt weder die Seite noch `src/cli`.
- `src/cli`: Node, kennt die Seite nicht; den Server kennt nur `src/cli/coastlings.ts`, der Befehl `coastlings`.
- `src/web`: Browser, kennt Server, Kommandozeile und `src/shared` nicht. Reihenfolge:
  `gfx` → `model` → `art` → `scene` → `sim` → `render` → `app` → `main.ts`; jede Schicht kennt nur die
  links von ihr und das Protokoll, `net` nur das Protokoll. Alles unter `gfx/`, `model/`, `art/`,
  `scene/`, `sim/` und `render/` kommt ohne DOM aus, damit es sich in Tests und im Render-Skript
  ausführen lässt. Die Bühne (`render/stage.ts`) zeichnet nicht selbst, sondern reicht Schichten an
  eine Senke; das Canvas kennen nur `main.ts` und `app/` (`canvas-sink.ts`, `attention.ts`).
- Jeder Weg des Servers steht in `src/server/routes.ts` mit seinen Wächtern und in OpenAPI.

## Grundsätze

- Coastlings speichert nichts und zeigt nur Zustände. Meldende Hooks beeinflussen den Agenten nie:
  keine Ausgabe, immer Erfolg. Der Rückkanal (Stufe 1: Freigaben beantworten) ist gebaut, aber nur mit
  `--allow-answers` vorhanden und nur für gekoppelte Geräte. Dort gilt: nie von selbst freigeben, kein
  „immer“, jede Antwort für genau eine Frage, Inhalt einer Frage nur an gekoppelte Geräte, alles
  mitschreiben. Weitere Stufen erst nach Entscheidung — siehe `docs/interaktion.md`.
- Sicherheit steckt im Code, nicht in der Anleitung: im Netz kein Start ohne Kennwort.
- Keine Inhalte in Meldungen: Eingaben, Werkzeugparameter und Dateiinhalte werden beim Melden nicht
  angenommen und nicht angezeigt. Die einzige Ausnahme ist eine Freigabe-Frage bei eingeschaltetem
  Rückkanal: ihr Text geht vollständig an gekoppelte Geräte und an niemanden sonst.
- Nichts vortäuschen: was nicht gemeldet, sondern geschlossen ist, trägt `certainty: 'inferred'`.
- Ruhig bleiben: nur „wartet auf dich“ darf Aufmerksamkeit ziehen.
- Die Figuren sind kleine Küstenbewohner, im Code gezeichnet. Ihr Bau und
  ihre Farben werden nicht verändert.
- Die Welt ist gemalt und **nicht pixelig**: Sie entsteht in voller
  Bildschirmauflösung auf einer Malfläche (`src/web/gfx/painting.ts`) aus weichen Tupfern, Strichen
  und Verläufen (`src/web/art/brush.ts`). Warmes Licht von links oben, kühle blaugrüne Schatten,
  Lupinen, Efeu, weiche Schlagschatten. Flächen werden getupft, nicht ausgefüllt; keine Umrisse.
- Pixel sind nur die Figuren und was zu ihnen gehört (Zubehör, Sprechblasen, Namen, Hund, Boot,
  Gleitschirm). Sie liegen als eigene Schicht über der gemalten Welt.

## Sprache

Kommentare, Dokumentation und Texte der Oberfläche auf Deutsch; Bezeichner im Code auf Englisch.
