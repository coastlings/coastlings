# Architektur

Stand 29.11.2026. Dieses Dokument sagt, wie Coastlings aufgebaut ist und **warum so**. Die
Recherche dahinter steht in [recherche.md](recherche.md).

## In einem Bild

```
 Agentenwerkzeug            Coastlings-Server                 Browser
 (Claude Code, Codex, …)    (Node, keine Abhängigkeiten)       (Browser)

   Hook ──────────────────▶ POST /v1/hooks/{werkzeug} ─┐
   coastlings-report ────▶                            ├─▶ Zustand ──▶ GET /v1/stream ──▶ Bühne
   eigenes Skript ────────▶ POST /v1/events ───────────┘   im Speicher   (Server-Sent Events)
                            (JSON oder CloudEvents)

   Freigabe-Hook ────────▶ POST /v1/asks ─── wartet ◀── POST /v1/asks/{id}/answer ◀── gekoppeltes
   (nur mit --allow-answers)                                                          Gerät
```

Drei Teile, die sich nur über wenige, beschriebene Verträge kennen (alle in `/v1/openapi.json`):

- das **Ereignisformat** (Agent → Server),
- den **Datenstrom** (Server → Browser),
- **Fragen und Koppeln** unter `/v1/asks` (Hook ↔ Server ↔ gekoppeltes Gerät), nur mit
  `--allow-answers` vorhanden,
- die **Unterschriften**, mit denen Meldeprogramm und Server einander beweisen, dass sie das
  Kennwort kennen, ohne es zu senden.

## Die Entscheidungen und ihre Gründe

### 1. Agenten melden über Hooks, nicht über MCP

Naheliegend wäre ein MCP-Server mit einem Werkzeug „melde deinen Status“. Dagegen spricht, was die
Recherche zeigt:

- Bei einem MCP-Werkzeug muss **das Modell daran denken**, es aufzurufen. Vergisst es das, friert
  die Figur ein, ohne dass jemand es merkt. Jeder Aufruf kostet Tokens. Einen Absturz kann es nicht
  melden.
- **Hooks führt das Werkzeug selbst aus**, bei jedem Ereignis, ohne Zutun des Modells und ohne
  Kosten. Alle verbreiteten Werkzeuge haben sie inzwischen, mit fast gleichen Ereignissen.
- Vergleichbare Projekte, die sich auf Selbstauskunft des Agenten verlassen, zeigen nur dann etwas
  Neues, wenn der Agent gerade daran denkt. Die verbreitetsten nutzen Hooks.

MCP ist deshalb **nicht gebaut**. Es bleibt als Notlösung für Werkzeuge ohne Hooks denkbar.

### 2. Ein eigenes, kleines Ereignisformat — verpackbar in CloudEvents

Es gibt keinen Standard, der „Agent X ist jetzt in Zustand Y“ für mehrere fremde Werkzeuge
beschreibt. Geprüft und verworfen:

| Standard              | Warum nicht als Grundlage                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| OpenTelemetry (GenAI) | Die Konventionen für Agenten sind noch im Entwicklungsstand; sie kennen kein „wartet auf den Menschen“. Gut als Vokabular. |
| AG-UI                 | Ein Datenstrom vom eigenen Agenten-Backend zur eigenen Oberfläche; die Kommandozeilenwerkzeuge sprechen es nicht.          |
| A2A                   | Für Aufträge zwischen Agenten.                                                                                             |
| MCP                   | Siehe oben.                                                                                                                |

Übernommen sind die Standards für alles **um** das Format herum, damit niemand etwas Neues lernen
muss, der sie kennt:

| Standard                            | Wofür                                                            |
| ----------------------------------- | ---------------------------------------------------------------- |
| CloudEvents 1.0                     | zweite, gleichwertige Verpackung für Ereignisse                  |
| OpenAPI 3.1 mit JSON Schema 2020-12 | maschinenlesbare Beschreibung unter `/v1/openapi.json`           |
| RFC 9457 (Problem Details)          | Fehlerantworten                                                  |
| Server-Sent Events (WHATWG)         | Datenstrom zum Browser, mit Nummern, Wartezeit und Lebenszeichen |
| HMAC-SHA-256 (RFC 2104)             | Unterschrift, mit der das Meldeprogramm meldet und fragt         |
| Bearer-Token (RFC 6750)             | Anmeldung eigener Skripte auf dem eigenen Rechner                |

### 3. Übersetzen im Server, ein gemeinsames Meldeprogramm

Die Werkzeuge liefern fast dasselbe unter verschiedenen Namen. Statt fünf Übersetzern gibt es einen
(`src/adapters/hooks.ts`): Er bringt die Namen auf einen Nenner und übersetzt dann einmal.

Er läuft **im Server**, damit auf den Rechnern der Agenten nichts Kluges liegen muss. Ändert ein
Hersteller sein Format, wird der Server aktualisiert, nicht jeder Rechner.

Was die Rechner der Agenten trotzdem selbst tun: **kürzen.** `coastlings-report` schickt von den
Hook-Daten nur die Felder los, die der Übersetzer liest — Kennungen, Ereignis- und Werkzeugname, Name
des Arbeitsordners. Eingaben, Parameter und Ausgaben verlassen den Rechner nicht. Dieselbe Liste
gilt an beiden Enden (`trimHookPayload` und `fromHook` in `src/adapters/hooks.ts`); ein Test prüft,
dass Kürzen am Ergebnis nichts ändert und dass Geheimnisse nicht durchkommen. Claude Code könnte den
Server auch direkt aufrufen, schickte dann aber alles; diesen Weg gibt es deshalb nur für den eigenen
Rechner. Gefunden hat das eine unabhängige Sicherheitsdurchsicht am 29.11.2026.

### 4. Zustand im Speicher, mit Verfallszeiten

Keine Datenbank, kein Verlauf. Hooks melden keinen Absturz und kein geschlossenes Fenster; das
einzige Netz darunter sind Fristen: wer schweigt, döst ein und geht irgendwann. Der Zustand
(`src/protocol/world.ts`) bekommt die Zeit von außen gereicht und ist deshalb vollständig prüfbar.

### 5. Standardmäßig nur der eigene Rechner; im Netz nur mit Kennwort

Ein Werkzeug dieser Art, das ungeschützt im Netz lauscht, ist die häufigste Schwachstelle der
Gattung. Deshalb verweigert der Server den Start, wenn er ins Netz geöffnet wird und kein Kennwort
gesetzt ist — eine Regel im Code, kein Hinweis in der Anleitung. Einzelheiten in
[SECURITY.md](../SECURITY.md).

### 5a. Nur das eigene Netz, und jede Anfrage durch dieselbe Tür

Vor allem anderen prüft der Server bei **jeder** Anfrage — auch für die Seite selbst —, ob sie aus
dem eigenen Netz kommt (Rechner selbst, private und verbindungslokale Adressen, bei IPv6 dieselbe
Vorwahl wie der Rechner), ob sie an einen bekannten Namen gerichtet ist (`Host`) und ob eine
mitgeschickte Herkunft (`Origin`) bekannt ist. Weitergereichte Anfragen (`Forwarded`,
`X-Forwarded-For`, `X-Real-IP`) gelten nie als eigenes Netz; hinter einem Proxy braucht es
`--allow-remote`.

Danach entscheidet eine einzige Liste (`src/server/routes.ts`), welcher Weg welche Wächter braucht:
Drossel, Inhaltstyp, Kennwort oder Unterschrift, „nur aus der Seite“, gekoppeltes Gerät, die
gemeinsame Drossel fürs Koppeln. Tests prüfen, dass jeder schreibende Weg mindestens einen Wächter
hat, dass vor jeder Prüfung eines Geheimnisses gedrosselt wird, dass ohne `--allow-answers` kein Weg
zum Fragen oder Koppeln antwortet und dass die Liste genau den Wegen in OpenAPI entspricht.

### 5b. Unterschreiben statt Kennwort senden

Meldeprogramm und Server teilen ein Kennwort, schicken es aber nie: Meldungen und Fragen sind mit
HMAC-SHA-256 unterschrieben, die Antwort des Servers ebenso (`src/shared/proof.ts`). Der erste Teil
jeder Unterschrift nennt Zweck und Version (`coastlings/v1/report`, `…/ask`, `…/verdict`), damit
keine für etwas anderes gilt. Eine Meldung gilt fünf Minuten und nur einmal. Das genaue Format steht
in [protokoll.md](protokoll.md#anmeldung).

### 6. Eine Sprache, keine Laufzeitabhängigkeiten

TypeScript für Protokoll, Server und Seite: das Ereignisformat ist ein geteilter Typ statt einer
doppelten Beschreibung. Der Server kommt mit dem aus, was Node mitbringt. Damit gibt es zur Laufzeit
nichts, das veralten oder angegriffen werden kann, und das Paket bleibt klein.

### 7. Gemalte Welt und Pixelfiguren als getrennte Schichten

Die Welt wird einmal in voller Auflösung gemalt (`src/web/gfx/painting.ts`), die Figuren liegen als
Pixelfläche darüber. Die Bühne zeichnet nicht selbst, sondern reicht Schichten an eine Senke. Im
Browser ist das ein Canvas, in Tests eine Malfläche im Speicher — deshalb lässt sich ein Bild ohne
Browser erzeugen und prüfen.

### 8. Regeln im Werkzeug, nicht im Text

Was gelten soll, erzwingt eine Prüfung, die bei jeder Änderung läuft (`npm run check`):

| Regel                                                                                                                                                                                                                                      | Womit erzwungen                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schichten: Protokoll und Übersetzer kennen weder Node noch Browser; `src/shared` kennt nur das Protokoll; Server und Seite kennen einander nicht; der Server kennt `src/cli` nicht, und von `src/cli` kennt nur `coastlings.ts` den Server | ESLint (`no-restricted-imports`, verbotene globale Namen)                                                                                                                                                 |
| Schichten der Seite: `gfx` → `model` → `art` → `scene` → `sim` → `render` → `app` → `main.ts`, jede kennt nur die links von ihr; `net` kennt nur das Protokoll                                                                             | ESLint (`no-restricted-imports`)                                                                                                                                                                          |
| Strenge Typen, kein `any`                                                                                                                                                                                                                  | TypeScript `strict` und weitere Schalter; `typescript-eslint` `strictTypeChecked`                                                                                                                         |
| Überschaubare Funktionen und Dateien                                                                                                                                                                                                       | ESLint: Komplexität ≤ 15, ≤ 120 Zeilen je Funktion, ≤ 600 je Datei, ≤ 7 Parameter                                                                                                                         |
| Kein toter Code, keine ungenutzten Abhängigkeiten                                                                                                                                                                                          | knip                                                                                                                                                                                                      |
| Wenig Kommentar, kein Kommentar hinter Code                                                                                                                                                                                                | eigene Prüfung (höchstens ein Viertel je Datei), ESLint `no-inline-comments`                                                                                                                              |
| Verhalten ist getestet                                                                                                                                                                                                                     | Vitest, Projekt `unit` mit Abdeckungsgrenzen (`npm test`, Sekunden); ganze Bilder und die ganze Vorschau im Projekt `visual` (`npm run test:visual`, `*.visual.test.ts`); `npm run check` führt beide aus |
| Jeder Weg des Servers steht in OpenAPI und umgekehrt                                                                                                                                                                                       | Test                                                                                                                                                                                                      |
| Beschreibung und Umsetzung der Schnittstelle stimmen überein                                                                                                                                                                               | Test gleicht OpenAPI-Schema und Prüfung ab, auch mit zufälligen Eingaben                                                                                                                                  |
| Jede Tätigkeit hat ihr Zubehör, jedes Zubehör wird benutzt                                                                                                                                                                                 | Test                                                                                                                                                                                                      |
| Einheitliche Form                                                                                                                                                                                                                          | Prettier                                                                                                                                                                                                  |

## Aufbau des Quelltexts

```
src/protocol   Ereignisformat, Zustand, Fragen, Werkzeugliste, CloudEvents, OpenAPI — rein, ohne Node und Browser
src/adapters   Übersetzer von Hook-Daten ins Ereignisformat — rein
src/shared     was Server und Meldeprogramm beide brauchen: Unterschriften (Node)
src/server     HTTP-Server: Liste der Wege, Absicherung, Datenstrom, Rückkanal, Auslieferung der Seite
src/cli        der Befehl `coastlings`, das Meldeprogramm und der Erzeuger der Hook-Einstellungen
src/web        die Seite
  gfx/         Malfläche und Pixelfläche
  model/       gemeinsames Vokabular: Punkte, Flächen, Plätze, Haltungen, Lebensalter, Tageszeiten, Bühnengröße, Weltereignisse
  art/         Zeichnungen: Himmel, Wiese, Bauten, Figuren in jedem Alter, Gehstock, Zubehör
  scene/       Schauplätze: was wo steht
  sim/         Verhalten: Tätigkeiten, Bewegung
  render/      Bühne: was in welcher Reihenfolge übereinanderliegt; Namen und Beschriftungen
  app/         was die Seite im Browser verdrahtet: Canvas, Einstellungen, Hinweise, Antworten
  net/         die Verbindung zum Server
```

## Was bewusst nicht gebaut ist

- **Mitlesen von Sitzungsdateien** der Werkzeuge: undokumentierte Formate, die sich laufend ändern.
- **Verlauf, Auswertungen, Kosten:** daran sind vergleichbare Projekte auf ein Vielfaches gewachsen.
- **TLS im Server:** gehört in einen Proxy davor.
- **Aufträge an die Agenten** (Stufe 2 des Rückkanals): Freigaben beantworten ist gebaut, einen neuen
  Auftrag mitgeben nicht — siehe [interaktion.md](interaktion.md).

## Austauschbare Welten: Vorschlag, noch nicht gebaut

Der Wunsch: andere Grafiken oder Welten nachladen können. Heute sind Schauplätze Programmteile
(`src/web/scene`), die ihre Landschaft selbst malen. Drei Wege, mit Empfehlung:

| Weg                        | Was ein Paket enthält                                                                        | Bewertung                                                                                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Beschreibung als Daten** | eine JSON-Datei: gemalte Hintergrundbilder je Tageszeit, Plätze, Laufflächen, Wasser, Lampen | **Empfohlen.** Kein fremder Code läuft im Browser; die Datei lässt sich gegen ein Schema prüfen. So machen es Kartenformate für Spiele (etwa Tiled) seit Jahren. |
| Schauplatz als Programm    | ein JavaScript-Modul                                                                         | Am mächtigsten, aber ein fremdes Paket könnte dann alles, was die Seite kann. Nicht für Pakete aus fremder Hand.                                                 |
| Nur Farben                 | eine andere Palette je Tageszeit                                                             | Schnell gebaut, ändert aber nur die Stimmung.                                                                                                                    |

Der Preis des empfohlenen Wegs: Die Malweise der eingebauten Welten (Tupfer, weiche Schatten,
ziehende Wolkenschatten) entsteht im Programm. Ein Paket aus Daten bringt stattdessen fertige Bilder
mit; die Figuren, das Licht und die Ereignisse der Welt legen sich wie gewohnt darüber. Die
Figuren selbst bleiben in jedem Fall die Küstenbewohner.
