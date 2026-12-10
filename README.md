# Coastlings

Eine ruhige Pixelszene, in der kleine Figuren zeigen, woran deine KI-Agenten gerade arbeiten.
Wer nachdenkt, geht am Zaun auf und ab. Wer schreibt, gärtnert am Beet. Wer sucht, angelt.
Und wer auf dich wartet, kommt nach vorn zum Wegweiser.

![Leuchtturm am Tag](docs/bilder/leuchtturm-tag.png)

Die Figuren sind kleine Küstenbewohner, im Code gezeichnet: klare Flächen, wenige Farben.
Die Welt drumherum ist weich gemalt: warmes Licht, kühle Schatten, geschichtete Haufenwolken,
fein schattierte Bauten und Laub aus vielen kleinen Pinseltupfern. Bedienleiste, Kärtchen und
Antwortfenster nehmen denselben ruhigen Ton aus Küstenglas und warmem Papier auf.

**Stand:** 0.4.0. Die Szene läuft, der Server nimmt Meldungen von fünf Agentenwerkzeugen an, und
Freigaben von Claude Code lassen sich auf Wunsch von einem gekoppelten Gerät aus beantworten; alles
ist automatisch geprüft. Die Übersetzer sind in echten Sitzungen der Werkzeuge noch nicht erprobt.

## Ansehen

Voraussetzung ist Node.js ab Version 24.

```sh
npm install
npm run build
npm run demo
```

Dann <http://127.0.0.1:4180> öffnen. `npm run demo` führt fünf erfundene Agenten vor;
`npm start` startet leer und wartet auf echte Ereignisse.

Oben rechts lassen sich Schauplatz (Leuchtturm, Wiese am Teich, Hafen, Strand, Marktplatz, Obstgarten, Bergsee), Tageszeit und Namen umstellen.
Ohne Auswahl richtet sich die Tageszeit nach deiner Uhr.

Die Welt wird in der vollen Auflösung des Bildschirms gemalt und füllt Full HD, WQHD und 4K jeweils
genau; im Vollbild (F11) bleibt kein Rand. Pixelig sind nur die Figuren und ihr Zubehör. Am Handy
und eingebettet in eine andere Seite passt sich das Bild stufenlos ein.

Zwischen den Figuren lebt die Welt von selbst: Hundert Ereignisse spielen nacheinander ab, passend
zu Schauplatz und Tageszeit — Gänse ziehen vorbei, ein Dampfer am Horizont, ein Igel in der Nacht.

Ohne Server und ohne Agenten läuft die **Vorschau**: `?vorschau` in der Adresse spielt einen festen
Ablauf von einer halben Stunde, der durch alle sieben Schauplätze und alle Tageszeiten führt und dann
von vorn beginnt. Dort sind fast immer alle Lebensalter zugleich zu sehen: Die Figuren kommen als
Kleinkind zur Welt und altern mit ihrer Sitzung bis ins hohe Alter mit weißem Haar und Gehstock.

| Abend an der Wiese                             | Nacht am Leuchtturm                                       | Bergsee am Tag                                 |
| ---------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------- |
| ![Wiese am Abend](docs/bilder/wiese-abend.png) | ![Leuchtturm bei Nacht](docs/bilder/leuchtturm-nacht.png) | ![Bergsee am Tag](docs/bilder/bergsee-tag.png) |

## Agenten anbinden

Die Werkzeuge melden über ihre **Hooks**: Das Werkzeug selbst ruft die Wiese bei jedem Schritt auf,
ohne dass das Modell daran denken muss und ohne Kosten. Die passende Einstellung gibt der Server aus:

```sh
npx coastlings hooks claude-code     # ebenso: codex, copilot, cursor, gemini
```

Schritt für Schritt steht das in [docs/anbinden.md](docs/anbinden.md). Eigene Skripte melden direkt:

```sh
curl -X POST http://127.0.0.1:4180/v1/events \
  -H 'Content-Type: application/json' \
  -d '{"agentId": "mein-agent", "agentName": "Ada", "state": "working", "activity": "edit"}'
```

Pflicht sind nur `agentId` und `state`. Das Format steht in [docs/protokoll.md](docs/protokoll.md)
und maschinenlesbar unter `/v1/openapi.json`; CloudEvents werden ebenfalls angenommen.

## Was die Figuren tun

Jede Figur wählt passend zur Lage ihres Agenten eine von gut hundert Tätigkeiten. Der Ort und die
Sprechblase bleiben je Lage dieselben, damit man sie wiedererkennt; nur das Wie wechselt.

| Der Agent …                              | Die Figur zum Beispiel …                                                                       | Wo                |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------- |
| ruht                                     | trinkt etwas auf der Bank, lässt einen Drachen steigen, krault den Hund                        | überall           |
| denkt nach                               | geht auf und ab, stapelt Kiesel, zählt die Wolken                                              | Zaun, Wiese, Ufer |
| liest                                    | liest unter dem Baum, studiert eine Karte                                                      | Baum, Bank        |
| schreibt                                 | gärtnert, malt an der Staffelei, streicht den Zaun                                             | Beet, Wiese       |
| führt etwas aus                          | steigt den Leuchtturm hinauf, hackt Holz, schiebt die Schubkarre                               | Turm, Haus        |
| sucht                                    | angelt, gräbt, sucht mit dem Fernglas den Horizont ab                                          | Ufer, Zaun        |
| holt etwas aus dem Netz                  | fotografiert, schickt eine Brieftaube los, gibt Lichtzeichen                                   | Zaun, Ufer        |
| **wartet auf dich**                      | winkt, läutet, hält ein Schild hoch — immer **vorn am Wegweiser**; nur diese Sprechblase hüpft | vorn              |
| hat einen Fehler oder kommt nicht weiter | steht unter einer Regenwolke, kämpft mit einem Knoten                                          | abseits           |
| ist fertig                               | macht Picknick, spielt Gitarre, tanzt                                                          | Decke, Wiese      |
| meldet sich lange nicht                  | döst — die Wiese täuscht keine Arbeit vor                                                      | Bank, Baum        |

Die vollständige Liste steht in [docs/bildsprache.md](docs/bildsprache.md).

## Aufbau

```
src/protocol   Ereignisformat, Zustand der Wiese, Fragen, OpenAPI — ohne Browser, ohne Node
src/adapters   Übersetzer von Hook-Daten ins Ereignisformat
src/shared     Unterschriften, die Server und Meldeprogramm beide brauchen
src/server     HTTP-Server: nimmt Ereignisse an, sichert ab, reicht sie an Zuschauer weiter
src/cli        der Befehl coastlings, das Meldeprogramm und der Erzeuger der Hook-Einstellungen
src/web        die Seite: Figuren, Schauplätze, Zeichnen
```

Keine Laufzeitabhängigkeiten, keine Datenbank, nichts auf der Platte. Die Schnittstelle steht
vollständig unter `/v1/openapi.json`. Warum es so gebaut ist, steht
in [docs/architektur.md](docs/architektur.md); die Vorarbeit in [docs/recherche.md](docs/recherche.md).
Wer auf dich wartet, trägt ein rotes Ausrufezeichen und steht am Bildrand; fährt man über eine Figur,
zeigt ein Kärtchen, wer sie ist, und bietet an, sie nach Hause zu schicken. Helfer (Unteragenten)
bleiben bei ihrem Auftraggeber. Wer fünf Minuten schweigt, geht (`--forget-after <minuten>`). Freigaben von Claude Code lassen sich von einem gekoppelten Gerät aus beantworten
(ausgeschaltet, bis man es einschaltet): [docs/anbinden.md](docs/anbinden.md), Hintergrund in
[docs/interaktion.md](docs/interaktion.md).

## Entwickeln

```sh
npm run dev      # Server mit Vorführung und Vite mit Neuladen: http://127.0.0.1:5180
npm test         # Unit-Tests mit Abdeckung, in Sekunden
npm run check    # Typen, Linter, Form, toter Code, Kommentaranteil, Tests mit Abdeckung, Bildtests, Bau
```

Ein Bild ohne Browser erzeugen, etwa nach Änderungen an der Grafik:

```sh
node scripts/render-frame.ts bild.png --szene wiese --zeit abend --sekunden 90
```

## Lizenz

[MIT](LICENSE). Grafik und Figuren sind selbst gezeichnet; es sind keine fremden Bilddateien enthalten.
