# Agenten anbinden

Die Agentenwerkzeuge haben heute alle dasselbe Mittel, um zu sagen, was sie tun: **Hooks**. Das
Werkzeug selbst ruft bei festen Ereignissen (Sitzung beginnt, Werkzeug wird benutzt, Freigabe nötig,
fertig) einen Befehl oder eine Adresse auf. Das Modell ist daran nicht beteiligt, es kostet keine
Tokens und kann nicht vergessen werden. Deshalb ist das der Hauptweg; warum nicht MCP, steht in
[architektur.md](architektur.md).

## In drei Schritten

1. Coastlings läuft auf diesem Rechner (`npm start` oder `npm run demo`).
2. Die Hook-Einstellung für das eigene Werkzeug ausgeben lassen:

   ```sh
   coastlings hooks claude-code
   coastlings hooks codex --url http://127.0.0.1:4180 --token
   ```

3. Die Ausgabe in die genannte Datei übernehmen. Steht dort schon ein Abschnitt `hooks`, die
   Einträge zusammenführen statt ihn zu ersetzen. Die nächste Sitzung erscheint auf der Wiese.

| Werkzeug           | Einstellungsdatei                  | Wie gemeldet wird                                                                      |
| ------------------ | ---------------------------------- | -------------------------------------------------------------------------------------- |
| Claude Code        | `~/.claude/settings.json`          | auf demselben Rechner direkt (Hook vom Typ `http`), übers Netz mit `coastlings-report` |
| Codex CLI          | `~/.codex/hooks.json`              | startet `coastlings-report`                                                            |
| GitHub Copilot CLI | `~/.copilot/hooks/coastlings.json` | startet `coastlings-report`                                                            |
| Cursor             | `~/.cursor/hooks.json`             | startet `coastlings-report`                                                            |
| Gemini CLI         | `~/.gemini/settings.json`          | startet `coastlings-report`                                                            |

**Stand:** Die Übersetzung ist für alle fünf mit nachgebildeten Hook-Daten automatisch geprüft
(`tests/adapters.test.ts`). Mit laufenden Sitzungen erprobt ist bisher keines. Die Feldnamen stammen
aus den Dokumentationen der Hersteller vom November 2026; bei Gemini sind die Felder der
Standardeingabe dort nicht beschrieben und angenommen. Hook-Formate ändern sich häufig.

## Das Meldeprogramm

`coastlings-report` liest die Hook-Daten von der Standardeingabe und reicht sie weiter:

```sh
coastlings-report --tool codex --event PreToolUse --url http://127.0.0.1:4180
```

| Angabe             | Bedeutung                                                                        |
| ------------------ | -------------------------------------------------------------------------------- |
| `--tool`           | `claude-code`, `codex`, `copilot`, `cursor` oder `gemini`                        |
| `--event`          | der Ereignisname, falls das Werkzeug ihn nicht in den Daten mitschickt           |
| `--url`            | wo Coastlings läuft; ersatzweise `COASTLINGS_URL`, sonst `http://127.0.0.1:4180` |
| `COASTLINGS_TOKEN` | das Kennwort, falls der Server eines verlangt                                    |

Es schreibt nichts auf die Standardausgabe, wartet höchstens anderthalb Sekunden und endet immer
mit 0. Ein Hook, der etwas ausgibt, hängt oder fehlschlägt, könnte den Agenten beeinflussen oder
aufhalten — und die Anzeige ist das nie wert.

## Was gemeldet wird

| Ereignis des Werkzeugs               | Zustand der Figur                                                   |
| ------------------------------------ | ------------------------------------------------------------------- |
| Sitzung beginnt                      | ruht                                                                |
| Eingabe abgeschickt, Werkzeug fertig | denkt nach                                                          |
| Werkzeug beginnt                     | arbeitet; die Art ergibt sich aus dem Werkzeugnamen                 |
| Freigabe angefragt                   | wartet auf dich                                                     |
| Benachrichtigung                     | wartet auf dich — als Schluss gekennzeichnet, nicht als Meldung     |
| Lauf beendet                         | ist fertig                                                          |
| Lauf gescheitert                     | hat einen Fehler                                                    |
| Unteragent beginnt oder endet        | ein Helfer kommt zu seinem Auftraggeber oder winkt ihm zum Abschied |
| Sitzung endet                        | geht nach Hause                                                     |

## Was nicht gemeldet wird

Aus den Hook-Daten werden nur gelesen: Sitzungskennung, Ereignisname, Werkzeugname, Kennung und Art
eines Unteragenten sowie der letzte Ordnername des Arbeitsverzeichnisses. Eingaben,
Werkzeugparameter, Ausgaben und Pfade werden verworfen, bevor irgendetwas gespeichert oder
weitergereicht wird (`src/adapters/hooks.ts`).

Die Werkzeuge schicken die vollständigen Hook-Daten allerdings an die angegebene Adresse. Läuft die
Coastlings auf einem anderen Rechner, reisen sie durchs Netz, auch wenn dort nur die harmlosen
Felder gelesen werden. Wer das nicht will, lässt `coastlings-report` auf dem eigenen Rechner an
eine lokale Coastlings melden.

## Eigene Werkzeuge

Alles, was eine HTTP-Anfrage absetzen kann, meldet direkt:

```sh
curl -X POST http://127.0.0.1:4180/v1/events \
  -H 'Content-Type: application/json' \
  -d '{"agentId": "mein-agent", "state": "working", "activity": "edit"}'
```

Das Format steht in [protokoll.md](protokoll.md) und maschinenlesbar unter `/v1/openapi.json`.

## Namen mit Projekt und Farbe

Jede Figur trägt das Projekt vor dem Namen: „BC Ole“. Das Projekt ist der Name des Arbeitsordners;
kurze Namen stehen ganz da, lange werden auf drei Buchstaben gekürzt. Unteragenten zählen zum Projekt
ihrer Sitzung. Wer ein Projekt anders nennen will, trägt es auf dem Rechner des Agenten in
`~/.config/coastlings/projects.json` ein, Ordnername → Name:

```json
{ "laravel": "BC", "coastlings": "CL" }
```

Für ein einzelnes Projekt geht es auch über dessen Umgebung: `COASTLINGS_PROJECT=BC`.

Die Schriftfarbe des Namens zeigt das Werkzeug: Claude Code orange, Codex mintgrün, Gemini blau,
Copilot violett, Cursor gelb.

## Freigaben über Coastlings beantworten (Claude Code)

Ausgeschaltet, bis man es einschaltet. Dann kann man auf die Frage „Darf ich diesen Befehl
ausführen?“ von einem gekoppelten Gerät aus antworten, statt zum Terminal zu gehen.

1. Den Server mit dem Schalter starten:

   ```sh
   export COASTLINGS_TOKEN=…          # mindestens 16 Zeichen; dasselbe wie beim Agenten
   coastlings --allow-answers
   ```

   Auf dem Rechner des Agenten muss das Kennwort ebenfalls bekannt sein — in der Umgebung von
   Claude Code als `COASTLINGS_TOKEN` oder in der Datei `~/.config/coastlings/token`. Die Datei
   zählt nur, wenn außer einem selbst niemand sie lesen kann (`chmod 600`); sonst übergeht das
   Meldeprogramm sie. Ohne Kennwort fragt es nicht.

2. Die Hook-Einstellung mit dem fragenden Hook erzeugen und übernehmen:

   ```sh
   coastlings hooks claude-code --answers
   ```

3. Fragt Claude Code um Erlaubnis, trägt die Figur ein rotes Ausrufezeichen, und oben links steht
   „… fragt um Erlaubnis“. Ein Klick darauf öffnet das Fenster.
4. Beim ersten Mal das Gerät koppeln: Der achtstellige Code erscheint in der Ausgabe des Servers
   (als Dienst: `journalctl -u coastlings -f`).
5. Erlauben oder ablehnen. Die Antwort gilt nur für diese eine Anfrage.

Erprobt am 29.11.2026 mit Claude Code 2.1.331 in Sitzungen ohne Terminal (`claude -p`): Erlauben
ließ den Befehl laufen, Ablehnen verhinderte ihn. Wie sich eine Sitzung am Terminal verhält, während
der Hook wartet, ist noch nicht ausprobiert.

Antwortet binnen 110 Sekunden niemand, fragt Claude Code wie gewohnt im Terminal. Die Wandanzeige
koppelt man nicht — sie soll nur zeigen. Was dabei den Rechner verlässt und wovor das schützt, steht
in [SECURITY.md](../SECURITY.md).
