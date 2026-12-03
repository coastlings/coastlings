# Rahmenbedingungen

Festgelegt am 29.11.2026, vor dem ersten Code. Grundlage ist [recherche.md](recherche.md). Das
Dokument hält die Entscheidungen von damals fest; wo sie inzwischen überholt sind, steht es als
**Stand 0.3** dabei. Wie es heute gebaut ist, sagen [architektur.md](architektur.md) und
[interaktion.md](interaktion.md).

## Ziel

Auf einen Blick und nebenbei sehen, was mehrere KI-Agenten gerade tun — als ruhige Szene, die man
gern offen hat, nicht als Kontrollpult. Die eine Sache, die auffallen darf: ein Agent wartet auf mich.

## Abgrenzung

Coastlings …

- **steuert nichts.** Es nimmt Meldungen an und zeigt sie. **Stand 0.3:** Ein Rückkanal ist
  gebaut, aber ausgeschaltet, bis man ihn mit `--allow-answers` einschaltet; dann dürfen
  gekoppelte Geräte Freigaben von Claude Code erteilen oder ablehnen — nicht mehr:
  [interaktion.md](interaktion.md).
- **speichert nichts.** Kein Verlauf, keine Datenbank, keine Auswertung von Kosten oder Tokens.
- **zeigt keine Inhalte.** Keine Eingaben, keine Dateien, keine Befehle. **Stand 0.3:** Mit
  eingeschaltetem Rückkanal geht der Text einer Freigabe-Anfrage (etwa ein Befehl) an gekoppelte
  Geräte, damit dort jemand darüber entscheiden kann; alle anderen sehen nur, dass eine offen ist.
  Meldungen tragen weiterhin keine Inhalte.
- **liest keine fremden Dateien.** Sie durchsucht keine Sitzungsordner anderer Programme.

Das hält sie klein. Der „Agent Office“ von Aardvark Labs, das Vorbild aus dem Anlass dieses Projekts,
ist um Berichte, Kostenzuordnung und Pull-Request-Beobachtung auf ein Vielfaches gewachsen.

## Grundsätze

1. **Lose Kopplung über ein eigenes, werkzeugneutrales Ereignisformat.** Agenten melden sich; die
   Wiese kennt keinen von ihnen. Anpassungen an ein Werkzeug sind kleine Übersetzer in `src/adapters`.
2. **Der Absender filtert.** Ein Übersetzer liest eine feste Auswahl harmloser Felder; alles andere
   verlässt ihn nicht.
3. **Nichts vortäuschen.** Gemeldetes und Geschlossenes werden unterschieden (`certainty`). Wer
   schweigt, döst — er „arbeitet“ nicht weiter.
4. **Ruhig.** Keine Töne, kein Blinken. Bewegung dient der Auskunft oder ist leise Zierde, die sich
   mit „Bewegung reduzieren“ abschaltet.
5. **Nie allein die Farbe.** Jeder Zustand hat eine eigene Form, einen eigenen Ort und steht
   zusätzlich als Text in einer Liste für Vorleseprogramme.

## Entscheidungen

| Frage                       | Entscheidung                                                                                                                                                           | Warum                                                                                                                                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sprache                     | TypeScript für alles                                                                                                                                                   | Eine Sprache für Protokoll, Server und Seite; das Ereignisformat wird als Typ geteilt statt doppelt beschrieben. Im Browser gibt es ohnehin keine Alternative, und für einen Server dieser Größe bringt eine zweite Sprache nur eine zweite Werkzeugkette. |
| Laufzeit                    | Node ab 24, ohne Übersetzungsschritt für den Server                                                                                                                    | Node führt TypeScript direkt aus. `npm start` genügt.                                                                                                                                                                                                      |
| Abhängigkeiten zur Laufzeit | keine                                                                                                                                                                  | HTTP-Server, Prüfung der Eingaben und Zeichnen sind klein genug, um sie selbst zu schreiben. Weniger, das veralten oder angreifbar sein kann.                                                                                                              |
| Zeichnen                    | Welt: eigene Malfläche in voller Bildschirmauflösung, einmal gemalt und dann als fertige Schichten gezeichnet. Figuren: eigene Pixelfläche, ungeglättet darübergelegt. | Die Welt soll weich gemalt wirken, nicht pixelig; die Figuren sollen die Pixel-Küstenbewohner bleiben. Beides rechnet ohne Browser, lässt sich also in Tests und per Skript erzeugen. Eine Spielbibliothek ist dafür nicht nötig.                          |
| Größe                       | Welt von 640 × 360 Einheiten, gemalt mit so vielen Bildpunkten je Einheit, wie ganzzahlig auf den Bildschirm passen                                                    | Full HD (×3), WQHD (×4) und 4K (×6) werden genau gefüllt; die Figurenpixel bleiben saubere Quadrate.                                                                                                                                                       |
| Tätigkeiten                 | ein Katalog als Daten (`src/web/sim/activities.ts`), Zubehör als kleine Zeichnungen (`src/web/art/gear/`)                                                              | Eine neue Tätigkeit ist eine Zeile und höchstens ein paar Rechtecke. Tests stellen sicher, dass jedes Zubehör benutzt wird und jede Lage mehrere Tätigkeiten hat.                                                                                          |
| Annahme der Ereignisse      | `POST` mit JSON                                                                                                                                                        | Passt unmittelbar zu HTTP-Hooks; alles andere schafft ein einzeiliges `curl`.                                                                                                                                                                              |
| Weitergabe an die Seite     | Server-Sent Events                                                                                                                                                     | Der Browser muss nur zuhören. Neuverbinden ist eingebaut. **Stand 0.3:** Den Rückkanal gibt es inzwischen, aber als einzelne, abgesicherte `POST`-Anfragen gekoppelter Geräte, nicht über den Datenstrom.                                                  |
| Zustand                     | nur im Speicher, mit Verfallszeiten                                                                                                                                    | Kein Verlauf gewünscht; ein Neustart beginnt leer und füllt sich mit den nächsten Meldungen.                                                                                                                                                               |
| Erreichbarkeit              | nur `127.0.0.1`, Prüfung von `Host` und `Origin`, Kennwort wahlweise. **Stand 0.3:** auf Wunsch im Netz, dann nur mit Kennwort und nur für das eigene Netz             | Die Meldungen sind harmlos, aber niemand außerhalb soll welche einschleusen können. Heute: [SECURITY.md](../SECURITY.md).                                                                                                                                  |
| Figuren                     | kleine Küstenbewohner, im Code gezeichnet                                                                                                                              | Bau und Farben liegen im Code und werden nicht verändert.                                                                                                                                                                                                  |
| Welt                        | weich gemalt, ebenfalls im Code gezeichnet                                                                                                                             | Warmes Licht gegen kühle Schatten, Laub und Wolken aus Pinseltupfern, Lupinen, Efeu. Keine fremden Bilddateien.                                                                                                                                            |
| Prüfung                     | strenges TypeScript, ESLint `strictTypeChecked`, Prettier, Vitest, GitHub Actions                                                                                      | Von Anfang an; nachträglich streng zu werden ist teurer.                                                                                                                                                                                                   |
| Editorunterstützung         | TypeScript-Sprachserver, für VS Code und Claude Code voreingestellt                                                                                                    | `.vscode/` und `.claude/settings.json` liegen im Repository.                                                                                                                                                                                               |

## Offen

- ~~Übersetzer für weitere Werkzeuge (Codex, Copilot, Cursor).~~ **Stand 0.3:** gebaut, zusammen mit
  Gemini (`src/adapters/hooks.ts`); im Alltag erprobt ist bisher nur Claude Code.
- Erprobung des Claude-Code-Übersetzers im Alltag.
- Ob die Wiese als einzelner Befehl (`npx`) verteilt werden soll.

## Nachtrag vom 29.11.2026

Mit dem Ausbau für Netz und Verteilung sind die Festlegungen in
[architektur.md](architektur.md) fortgeschrieben: Anbindung über Hooks, CloudEvents und OpenAPI als
übernommene Standards, Start im Netz nur mit Kennwort, Verteilung als npm-Paket mit übersetztem
JavaScript.
