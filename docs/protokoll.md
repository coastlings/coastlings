# Ereignisprotokoll, Version 1

Das Protokoll ist der einzige Vertrag zwischen Agenten und Coastlings. Ein Ereignis sagt:
„Agent X ist jetzt in Zustand Y.“ Es enthält bewusst keine Inhalte.

Maschinenlesbar liegt die Schnittstelle als **OpenAPI 3.1** unter `/v1/openapi.json`
(`src/protocol/openapi.ts`). Was Tests sicherstellen: Die Schemata entstehen aus denselben
Konstanten wie die Prüfung im Server (Zustände, Tätigkeiten, Längen, Werkzeuge), und ein Test
gleicht Schema und Prüfung auch mit zufälligen Eingaben ab. Ein zweiter Test vergleicht die Liste
der Wege im Server (`src/server/routes.ts`) mit den Wegen im Dokument: keiner fehlt, keiner ist zu
viel. Was kein Test abgleicht, sind die Beschreibungstexte und die Liste der Statuscodes je Weg —
die sind von Hand gepflegt.

## Schnittstelle

Der Server hört auf `http://127.0.0.1:4180`; Port und Adresse sind einstellbar.

| Aufruf                         | Zweck                                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/events`              | Ein Ereignis oder eine Liste von höchstens 100 Ereignissen melden. Antwort `202` mit `{"accepted": n}`.                                                        |
| `POST /v1/hooks/{werkzeug}`    | Rohdaten eines Hooks (`claude-code`, `codex`, `copilot`, `cursor`, `gemini`); die Übersetzung geschieht im Server. Antwort immer `200` mit `{}`.               |
| `GET /v1/state`                | Momentaufnahme: `{"v": 1, "now": …, "agents": [...], "asks": [...]}`.                                                                                          |
| `GET /v1/stream`               | Datenstrom für die Seite (Server-Sent Events).                                                                                                                 |
| `GET /v1/openapi.json`         | Diese Beschreibung, maschinenlesbar.                                                                                                                           |
| `GET /healthz`                 | Lebenszeichen: `{"ok": true, "version": "0.4.0", "auth": ["bearer", "proof"], "answers": false}` — `answers` sagt, ob der Rückkanal eingeschaltet ist.         |
| `GET /v1/asks/access`          | `{"enabled": …, "paired": …}`: ob der Rückkanal an ist und ob dieses Gerät gekoppelt ist. Ohne Rückkanal immer `{"enabled": false, "paired": false}`.          |
| `POST /v1/asks`                | Nur mit Rückkanal: ein Hook fragt nach Freigabe und wartet. `200` mit unterschriebener Antwort oder `204`, wenn in der Frist niemand antwortet.                |
| `GET /v1/asks`                 | Nur mit Rückkanal, nur für gekoppelte Geräte: die offenen Fragen samt Text.                                                                                    |
| `POST /v1/asks/pairing`        | Nur mit Rückkanal, nur aus der Seite: ein Koppeln beginnen; der Code erscheint in der Ausgabe des Servers. `202` mit `{}`.                                     |
| `POST /v1/asks/pairing/redeem` | Nur mit Rückkanal, nur aus der Seite: `{"code": …, "label": …}` gegen den Geräteschlüssel tauschen (Cookie `coastlings_device`). `200` mit `{"paired": true}`. |
| `POST /v1/asks/{id}/answer`    | Nur mit Rückkanal, nur gekoppelt und aus der Seite: `{"verdict": "allow"}` oder `"deny"`. `200` mit `{"answered": true}`.                                      |
| `POST /v1/asks/devices/revoke` | Nur mit Rückkanal, nur gekoppelt und aus der Seite: alle Geräte entkoppeln. `200` mit `{"revoked": n}`.                                                        |

Ohne `--allow-answers` antworten alle Wege unter `/v1/asks` außer `access` mit `404`.

`POST /v1/hooks/{werkzeug}` liest aus der Adresse zusätzlich `event` (Ereignisname, wenn das
Werkzeug ihn nicht in den Daten mitschickt) und `session` (Sitzungskennung, wenn sie fehlt).
Unterschriebene Meldungen tragen außerdem `t`, auch an `/v1/events` (siehe Anmeldung).

Eine Anfrage darf höchstens 64 KB groß sein. Ist eines von mehreren Ereignissen ungültig, wird
keines übernommen.

## Ereignis

```json
{
  "v": 1,
  "id": "0b7f…",
  "time": "2026-11-29T08:15:00Z",
  "source": "claude-code",
  "agentId": "sitzung-42",
  "agentName": "Ada",
  "parentId": "sitzung-41",
  "state": "working",
  "activity": "edit",
  "label": "Edit",
  "project": "laden",
  "certainty": "reported"
}
```

| Feld        | Pflicht | Bedeutung                                                                                                                                                          |
| ----------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `agentId`   | ja      | Bleibende Kennung des Agenten, höchstens 128 Zeichen.                                                                                                              |
| `state`     | ja      | Siehe Zustände.                                                                                                                                                    |
| `v`         | nein    | Protokollversion. Fehlt sie, gilt 1; eine andere wird abgewiesen.                                                                                                  |
| `id`        | nein    | Eindeutig je Ereignis. Doppelt zugestellte Ereignisse werden daran erkannt. Fehlt sie, vergibt der Server eine.                                                    |
| `time`      | nein    | Zeitpunkt beim Sender, ISO 8601 oder Millisekunden seit 1970. Fehlt er, ist er unlesbar oder liegt er mehr als fünf Minuten in der Zukunft, gilt die Empfangszeit. |
| `source`    | nein    | Welches Werkzeug meldet. Vorgabe `unbekannt`.                                                                                                                      |
| `agentName` | nein    | Anzeigename, höchstens 40 Zeichen. Ohne Namen bekommt der Agent einen festen freundlichen.                                                                         |
| `parentId`  | nein    | Bei Unteragenten die Kennung des Auftraggebers.                                                                                                                    |
| `activity`  | nein    | Nur bei `working`: `read`, `edit`, `shell`, `search`, `web`, `other`.                                                                                              |
| `label`     | nein    | Kurzer harmloser Text, höchstens 80 Zeichen, etwa der Werkzeugname. Niemals Inhalte.                                                                               |
| `project`   | nein    | Kurzname des Projekts, kein Pfad.                                                                                                                                  |
| `certainty` | nein    | `reported` (Vorgabe): der Agent hat es gemeldet. `inferred`: aus Indizien geschlossen.                                                                             |

Unbekannte Felder werden ignoriert. Texte werden von Steuerzeichen befreit und gekürzt.

## CloudEvents

Wer schon [CloudEvents 1.0](https://github.com/cloudevents/spec) verschickt, kann dieselbe
Schnittstelle benutzen: mit dem Inhaltstyp `application/cloudevents+json` (einzeln) oder
`application/cloudevents-batch+json` (Liste). `id`, `source` und `time` kommen dann aus dem Umschlag,
der Zustand steht in `data`:

```json
{
  "specversion": "1.0",
  "id": "0b7f…",
  "source": "/agenten/ada",
  "type": "dev.coastlings.agent.state.v1",
  "time": "2026-11-29T08:15:00Z",
  "data": { "agentId": "sitzung-42", "state": "working", "activity": "edit" }
}
```

## Zustände

| Zustand    | Bedeutung                                              |
| ---------- | ------------------------------------------------------ |
| `idle`     | Der Agent ist da und hat nichts zu tun.                |
| `thinking` | Er überlegt oder wartet auf das Modell.                |
| `working`  | Er benutzt ein Werkzeug; `activity` sagt, welcher Art. |
| `waiting`  | Er braucht den Menschen: eine Freigabe, eine Antwort.  |
| `blocked`  | Er kommt aus anderem Grund nicht weiter.               |
| `error`    | Etwas ist fehlgeschlagen.                              |
| `done`     | Die Aufgabe ist erledigt.                              |
| `gone`     | Die Sitzung ist beendet; die Figur geht nach Hause.    |

## Datenstrom

`GET /v1/stream` folgt den Regeln für Server-Sent Events: jede Nachricht trägt eine laufende Nummer
(`id:`), der Server nennt die Wartezeit für das Neuverbinden (`retry:`) und schickt alle zwanzig
Sekunden ein Lebenszeichen. Weil der Zustand nur im Speicher liegt, beginnt jede Verbindung — auch
jede neu aufgebaute — mit dem ganzen Bestand:

| Nachricht  | Inhalt                                                                                  |
| ---------- | --------------------------------------------------------------------------------------- |
| `snapshot` | `{"now": …, "agents": [...], "asks": [...]}` — alle Agenten und alle offenen Fragen     |
| `upsert`   | ein Agent, neu oder geändert                                                            |
| `remove`   | `{"id": "..."}`                                                                         |
| `asks`     | `{"asks": [...]}` — die ganze Liste offener Fragen, sobald sie sich ändert, ohne Inhalt |

`now` ist die Uhr des Servers in Millisekunden seit 1970, wie in `GET /v1/state`. Die Zeiten der
Agenten (`since`, `lastSeen`, `firstSeen`) stammen von derselben Uhr; die Seite merkt sich den
Abstand zur eigenen und rechnet „seit wann“ damit. `firstSeen` ist der Augenblick, in dem der Server
den Agenten zum ersten Mal sah; es ändert sich danach nicht mehr, auch nicht bei einem neuen Zustand
oder beim Eindösen. Danach altert die Figur (siehe unten). Schickt ein älterer Server kein
`firstSeen`, nimmt die Seite `since`. Hören schon zu viele Anzeigen zu (mehr als 32, oder mehr als
sechs von einem Gerät), antwortet der Strom mit `503`.

## Alter der Figuren

Jede Figur kommt jung zur Welt und altert mit ihrer Sitzung, gemessen von `firstSeen` bis zur Uhr des
Servers. Die Grenzen stehen in einer Tabelle (`LIFE_STAGES` in `src/web/model/age.ts`):

| Alter der Sitzung | Die Figur ist …                                                           |
| ----------------- | ------------------------------------------------------------------------- |
| unter 2 Minuten   | ein Kleinkind: gut halb so groß, großer Kopf, ohne Rucksack, langsam      |
| unter 6 Minuten   | ein Kind: etwa drei Viertel so groß                                       |
| unter 15 Minuten  | jugendlich: fast ausgewachsen                                             |
| unter 45 Minuten  | erwachsen, wie bisher                                                     |
| unter 90 Minuten  | älter: graues Haar                                                        |
| ab 90 Minuten     | hochbetagt: weißes Haar, leicht gebeugt, mit Gehstock, deutlich langsamer |

Was die Figur tut, hängt nur vom Agenten ab, nicht vom Alter. Das Kärtchen nennt das Alter in einem
Wort neben „seit …“.

## Fehler

Fehler kommen als _Problem Details_ nach RFC 9457 mit dem Inhaltstyp `application/problem+json`:

```json
{ "type": "about:blank", "title": "Ungültige Anfrage", "status": 400, "detail": "Ereignis 2: …" }
```

| Status | Wann                                                                                   |
| ------ | -------------------------------------------------------------------------------------- |
| 400    | Kein gültiges JSON oder ein ungültiges Ereignis                                        |
| 401    | Kennwort oder Unterschrift fehlen oder sind falsch                                     |
| 403    | Nicht aus dem eigenen Netz, unbekannter Name, fremde Seite oder kein gekoppeltes Gerät |
| 404    | Unbekannte Adresse, unbekanntes Werkzeug oder Rückkanal ausgeschaltet                  |
| 413    | Mehr als 64 KB oder mehr als 100 Ereignisse                                            |
| 415    | Falscher Inhaltstyp                                                                    |
| 429    | Zu viele Anfragen von diesem Absender, zu viele offene Fragen oder Koppeln gesperrt    |
| 503    | Zu viele Zuschauer am Datenstrom                                                       |

## Was der Server daraus macht

Der Server hält den Zustand nur im Speicher (`src/protocol/world.ts`).

- **Reihenfolge:** Ein Ereignis, dessen Senderzeit vor dem zuletzt angenommenen desselben Agenten liegt, wird verworfen.
- **Funkstille:** Hooks melden keinen Absturz. Schweigt ein arbeitender oder denkender Agent drei Minuten, ein ruhender zehn, döst die Figur ein (`asleep`, `certainty: inferred`). Wer auf den Menschen wartet, döst nicht weg.
- **Fertig:** `done` wird nach 45 Sekunden zu `idle`.
- **Vergessen:** Nach fünf Minuten Schweigen geht die Figur (`--forget-after <minuten>`); wer wartet oder nicht weiterkommt, bleibt mindestens 45 Minuten. 20 Sekunden nach `gone` wird der Agent entfernt. Meldet er sich innerhalb von 45 Minuten wieder, kommt seine Figur im alten Alter zurück (`firstSeen` bleibt); gemerkt wird das nur im Speicher.
- **Obergrenze:** höchstens 40 Agenten gleichzeitig.

## Anmeldung

Ist ein Kennwort gesetzt (`COASTLINGS_TOKEN`), verlangen `POST /v1/events` und
`POST /v1/hooks/{werkzeug}` eine von zwei Anmeldungen; `POST /v1/asks` nimmt nur die zweite.

- **`Authorization: Bearer <kennwort>`** — das Kennwort selbst, für eigene Skripte. Ist der
  Rückkanal eingeschaltet, nur vom eigenen Rechner und nicht über einen Proxy.
- **`Authorization: Coastlings-Proof <hex>`** — eine Unterschrift; so meldet `coastlings-report`.
  Sie ist HMAC-SHA-256 mit dem Kennwort als Schlüssel, hexadezimal in Kleinbuchstaben, über die
  folgenden Teile, durch einen Zeilenumbruch (`\n`) verbunden:

| Wofür                       | Unterschriebene Teile                                                    | Gilt                                                         |
| --------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Meldung (`events`, `hooks`) | `coastlings/v1/report`, Pfad samt Abfrage, Inhalt                        | fünf Minuten um den Zeitpunkt `t` in der Abfrage, nur einmal |
| Frage (`POST /v1/asks`)     | `coastlings/v1/ask`, Inhalt                                              | nur einmal je `nonce`, `askedAt` höchstens fünf Minuten alt  |
| Antwort des Servers         | `coastlings/v1/verdict`, `nonce`, Kennung der Frage, `allow` oder `deny` | prüft das Meldeprogramm, bevor es die Antwort weitergibt     |

Der Pfad samt Abfrage ist genau das, was in der Anfragezeile steht, etwa
`/v1/hooks/codex?event=SessionStart&t=1800000000000`. Mit Version 0.3.0 haben die Zweckangaben
ihre heutige Form bekommen (vorher `meldung`, `frage`, `antwort`); Meldeprogramm und Server müssen
deshalb beide mindestens 0.3.0 sein.

## Absicherung

Siehe [SECURITY.md](../SECURITY.md). Kurz: ohne Angaben nur vom eigenen Rechner erreichbar, sonst
nur aus dem eigenen Netz (außer mit `--allow-remote`); im Netz nur mit Kennwort für meldende Aufrufe;
jede Anfrage muss an einen bekannten Namen gerichtet sein. Meldende Aufrufe, Fragen, Antworten und
das Entkoppeln sind je Absender gedrosselt, das Koppeln für alle gemeinsam.

## Offene Fragen (nur mit `--allow-answers`)

`GET /v1/state`, `snapshot` und das Ereignis `asks` tragen eine Liste `{ "id": …, "agentId": … }`
der offenen Fragen, ohne deren Inhalt; ohne Rückkanal ist sie leer. Den Text einer Frage bekommen
nur gekoppelte Geräte über `GET /v1/asks`. Wer wann koppeln und antworten darf, steht in
[interaktion.md](interaktion.md) und [SECURITY.md](../SECURITY.md).
