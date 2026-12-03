# Recherche

Stand 29.11.2026. Zusammengetragen vor dem ersten Code, mit zwei Recherche-Durchläufen. Wo etwas
nur aus Suchergebnissen stammt und nicht an der Quelle gelesen wurde, steht es dabei.

## Anlass: „Agent Office“ von Aardvark Labs

Blogbeitrag vom 27.11.2026:
<https://aardvarklabs.blog/2026/11/27/boosting-software-development-with-ai-manage-your-agents/>,
Quelltext: <https://github.com/TMC-Global-Open-Source/Agent-Office>. Gelesen wurden Beitrag, README,
`docs/`, das gemeinsame Datenmodell, die Server-Anbindungen, das Hook-Skript und die CI-Datei; nicht
ausgeführt.

**Was es ist.** Ein lokal laufendes 3D-Büro für Agenten von GitHub Copilot. Die Figuren sitzen am
Schreibtisch, auf dem Sofa oder in der Spielecke; dazu kommen Berichte über Tokens und Laufzeiten.

**Aufbau.** TypeScript-Monorepo: Server mit Express, Socket.IO, Prisma auf SQLite und Zod; Seite mit
React, Zustand und Three.js. Die Figuren sind aus Quadern gebaut, es gibt keine Bilddateien.
Die Daten kommen in erster Linie über Copilots eigene Hooks: ein kleines Skript schickt ein
bereinigtes Ereignis an `127.0.0.1`. Der Blogbeitrag spricht von „liest lokale Daten“; tatsächlich
ist das nur der Nebenweg (Sitzungsdatenbank und VS-Code-Protokolle, beides undokumentierte Formate).

**Was daran gut ist und übernommen wurde.**

- Jeder Zustand trägt, ob er gemeldet oder nur geschlossen ist. Hier: `certainty`.
- Das Hook-Skript verwirft Eingaben und Werkzeugparameter, bevor etwas den Rechner verlässt. Hier: `src/adapters`.
- Der Server hört nur lokal.
- Das Verhalten der Figuren steckt in kleinen, reinen, geprüften Funktionen. Hier: `src/web/sim/behaviour.ts`.
- „Bewegung reduzieren“ wird beachtet.

**Was vermieden wurde.**

- Die Annahmestelle ist auf Copilot zugeschnitten (Ereignisnamen und Quellen sind fest aufgezählt). Hier ist das Format werkzeugneutral.
- „Braucht Aufmerksamkeit“ ist dort eine Vermutung aus dem Ende eines Laufs, wird im Beitrag aber als Erkennung von Blockaden beschrieben. Hier meldet der Übersetzer `waiting` nur bei einer echten Freigabeanfrage als gemeldet.
- Umfang: Datenbank, Berichte, Kostenzuordnung und Pull-Request-Beobachtung machen ein Vielfaches des eigentlichen Anzeigeteils aus.
- Installation nur für Windows.

## Vergleichbare Projekte

| Projekt                                                            | Was es zeigt                                | Woher die Daten kommen                                     | Lizenz                                    | Entkoppelt?   |
| ------------------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------- | ------------- |
| [Pixel Agents](https://github.com/pablodelucca/pixel-agents)       | Pixelbüro für Claude-Code-Sitzungen         | Hooks, ersatzweise Mitlesen der Sitzungsprotokolle         | Code MIT; Lizenz der Grafik nicht geprüft | teilweise     |
| [Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI)   | Pixelbüro mit Zonen je Zustand              | Agenten melden sich über eine schlichte REST-Schnittstelle | Code MIT, Grafik nur nicht-kommerziell    | ja            |
| [Pixel Agent Desk](https://github.com/Mgpixelart/pixel-agent-desk) | Electron-Anwendung mit Auswertungen         | Hooks von Claude Code                                      | Code MIT, Grafik nicht weitergebbar       | nein          |
| [Claw3D](https://github.com/iamlukethedev/Claw3D)                  | 3D-Büro                                     | WebSocket über eine Vermittlungsschicht                    | MIT                                       | ja            |
| AgentCraft                                                         | Echtzeitstrategie-Ansicht, auch zum Steuern | nicht geprüft                                              | nicht geprüft                             | nicht geprüft |

AgentCraft und einige Abspaltungen sind nur aus Suchergebnissen bekannt.

**Lücke.** Alle gefundenen Projekte nutzen ein Büro als Bild und sind im Kern Kontrollpulte. Eine
ruhige Szene im Freien wurde nicht gefunden. Die Suche war gründlich, aber nicht erschöpfend.

**Wiederkehrendes Problem.** Mehrere Projekte haben offenen Code, aber Grafik mit einschränkender
Lizenz; das behindert Abspaltungen. Hier ist alles selbst gezeichnet.

## Woher Ereignisse kommen können

| Werkzeug                          | Was dokumentiert ist                                                                                                                                                              | Einschätzung                                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Claude Code                       | Hooks für Sitzung, Eingabe, Werkzeugaufrufe, Freigaben, Unteragenten, Ende; Aufruf eines Befehls oder direkt per HTTP. Fehlgeschlagene HTTP-Aufrufe halten den Agenten nicht auf. | Erste Wahl. Die Liste der Ereignisse wächst häufig.                                            |
| Claude Code, OpenTelemetry        | Kennzahlen und Protokollereignisse, Inhalte nur auf ausdrücklichen Wunsch                                                                                                         | Eher für Summen als für eine Live-Anzeige.                                                     |
| OpenAI Codex                      | Hooks ähnlich wie bei Claude Code, nur als Befehl                                                                                                                                 | Braucht ein kleines Skript.                                                                    |
| GitHub Copilot                    | Hooks für die Kommandozeile und den Cloud-Agenten                                                                                                                                 | Sitzungsdateien von VS Code sind nicht als stabil dokumentiert.                                |
| Cursor                            | Hooks, nur als Befehl                                                                                                                                                             | Teile des Formats werden nicht durchgesetzt.                                                   |
| Gemini CLI                        | Hooks                                                                                                                                                                             | Wird für einen Teil der Nutzer durch ein Nachfolgeprodukt ersetzt; dessen Hooks nicht geprüft. |
| OpenTelemetry, GenAI-Konventionen | Begriffe für Agenten- und Werkzeugaufrufe                                                                                                                                         | Noch im Entwicklungsstand; als Vokabular nützlich, nicht als fester Vertrag.                   |

Die Hooks der fünf Werkzeuge laufen auf dieselbe Gestalt hinaus: Sitzungskennung, Arbeitsverzeichnis,
Ereignisname, Werkzeugname, Kennung eines Unteragenten. Ein kleiner Übersetzer je Werkzeug ist realistisch.

## Lehren für die Schnittstelle

- Ein flaches JSON-Objekt mit Version, Ereigniskennung (gegen Dubletten), Senderzeit, Quelle, Agentenkennung und Zustand; unbekannte Felder ignorieren.
- Wenige feste Zustände; die Art der Arbeit als eigene kurze Aufzählung, nie als Rohdaten.
- Verfallszeiten sind das einzige Netz unter abgestürzten Sitzungen. Unsicherheit zeigen (dösen) statt falsche Arbeit.
- Annahme per `POST`, Weitergabe an den Browser per Server-Sent Events, dazu eine Momentaufnahme.
- Nur lokal binden, `Host` und `Origin` prüfen.
- Ein Vorführbetrieb von Anfang an: zum Ansehen, für Bilder und als Prüfmaterial.

## Lehren für die Darstellung

- Für wenige Figuren genügt ein schlichtes Canvas; Rendering hinter einer schmalen Schnittstelle halten.
- Kleine innere Auflösung, ganzzahlig vergrößert, ohne Glättung.
- Feste Schrittweite für die Bewegung; bei verdecktem Fenster pausieren.
- Verhalten als Zustandsautomat mit festen Plätzen; kleine zufällige Abweichungen, damit nichts im Gleichtakt läuft.
- Grundsätze ruhiger Technik (Weiser und Brown): am Rand der Aufmerksamkeit bleiben; nur ein Signal darf sie beanspruchen.

## Die drei größten Risiken

1. **Die Quellen ändern sich.** Namen und Felder der Hooks sind in Bewegung. Übersetzer klein halten; der eigene Vertrag ist das Ereignisformat.
2. **Falscher oder veralteter Zustand.** Ohne Verfallszeiten lügt die Szene.
3. **Grafik kostet mehr als Code.** Eine stimmige Szene braucht eigene Zeichnungen.

## Nachtrag vom 29.11.2026: Anbindung, Betrieb, Interaktion

Drei weitere Recherchen vor dem Ausbau. Die Schlüsse daraus stehen in
[architektur.md](architektur.md) und [interaktion.md](interaktion.md); hier die Befunde.

### Wie Agenten angebunden werden

- **Hooks sind der Hauptweg.** Pixel Agents nutzt sie als Vorgabe; Langfuse und Arize Phoenix binden
  Claude Code ebenfalls über Hooks an. Star-Office-UI verlässt sich darauf, dass der Agent ein
  Skript aufruft — die Anzeige ändert sich dann nur, wenn er es tut.
- **Hook-Oberflächen** (aus den Dokumentationen der Hersteller): Claude Code (Befehl oder direkt per
  HTTP, Kennwort über freigegebene Umgebungsvariablen), Codex CLI, Copilot CLI und VS Code, Cursor,
  Gemini CLI — alle mit Ereignissen für Sitzung, Eingabe, Werkzeug, Freigabe, Unteragent und Ende.
  opencode und Cline haben Erweiterungen statt Befehls-Hooks; Aider hat nur eine Benachrichtigung.
- **Nicht belegt** ist, ob Claude Code HTTP-Hooks an fremde Rechner ohne weitere Freigabe zulässt;
  es gibt eine Einstellung für erlaubte Adressen, deren Schreibweise nicht nachgelesen wurde.
- **Standards:** CloudEvents 1.0.2 (CNCF, ausgereift), OTLP 1.11 (stabil, für diese Aufgabe grob),
  OpenTelemetry GenAI (Entwicklungsstand), MCP in der Fassung vom 28.07.2026 (zustandslos über
  HTTP), OpenAPI 3.2 (September 2025), RFC 9457.

### Verteilung

- Node führt TypeScript nicht aus, wenn es unter `node_modules` liegt; ein Paket muss JavaScript
  enthalten. Der schlankeste Weg ist `tsc` mit `rewriteRelativeImportExtensions`.
- Für die Veröffentlichung auf npm ist „Trusted Publishing“ über GitHub Actions der Stand der Dinge;
  damit entsteht der Herkunftsnachweis von selbst.

### Interaktion

Siehe [interaktion.md](interaktion.md). Nicht nachgeprüft wurden: die OWASP-Texte im Wortlaut, die
Eingriffsmöglichkeiten von vibe-kanban, Crystal, Conductor, AgentCraft und OpenClaw, und ob Gemini
CLI bei Freigaben auch „nachfragen“ kennt.
