# Interaktion: Überblick und Empfehlung

Stand 29.11.2026. **Stufe 1 ist gebaut** (für Claude Code), Stufe 2 nicht. Dieses Dokument ist
der Überblick, auf dem die Entscheidung beruht: was es gibt, was sich bewährt hat, und welcher Weg
der sauberste ist. Wie Stufe 1 eingerichtet wird, steht in [anbinden.md](anbinden.md).

Der Wunsch: Eine Figur winkt, wenn ihr Agent den Menschen braucht. Man klickt sie an, sieht die
Frage und antwortet. Und man kann eine Figur anklicken und einen neuen Auftrag eintippen.

## Was die Recherche ergeben hat

**Es gibt keinen Standard, der zu einer Oberfläche neben mehreren fremden Kommandozeilenagenten
passt.** Die Protokolle, die es gibt, setzen voraus, dass die Oberfläche den Agenten selbst startet
und besitzt:

| Protokoll                   | Wofür es gedacht ist                                            | Passt es hier?                                                                       |
| --------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ACP (Agent Client Protocol) | Ein Editor startet einen Agenten als Unterprozess und führt ihn | Nur, wenn Coastlings Sitzungen selbst startet — nicht für laufende Terminalsitzungen |
| AG-UI                       | Datenstrom vom eigenen Agenten-Backend zur eigenen Oberfläche   | Als Vokabular; die Kommandozeilenwerkzeuge sprechen es nicht                         |
| A2A                         | Aufträge zwischen Agenten                                       | Nein; der Begriff `input-required` ist brauchbar                                     |
| MCP-Elicitation             | Ein MCP-Server fragt den Menschen etwas                         | Als Muster für den Dialog: annehmen, ablehnen, abbrechen                             |

**Aber jedes Werkzeug hat einen offiziellen eigenen Weg — wieder über Hooks:**

| Werkzeug    | Freigabe von außen beantworten                                                               | Neuen Auftrag einschleusen                                                       |
| ----------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Claude Code | Hook `PermissionRequest` gibt `allow` oder `deny` zurück und darf bis zu zehn Minuten warten | Hook `Stop` mit `block` und Begründung = nächster Auftrag; „Channels“ (Vorschau) |
| Codex CLI   | Hook `PermissionRequest`, nur `allow` oder `deny`                                            | Hook `Stop` mit `block`                                                          |
| Copilot CLI | Hook `permissionRequest` (30 Sekunden, danach geht es ohne Antwort weiter)                   | `agentStop` mit `block`, höchstens achtmal in Folge                              |
| Cursor      | `beforeShellExecution` mit `allow`, `deny`, `ask`                                            | `stop` mit `followup_message`                                                    |
| Gemini CLI  | `BeforeTool` mit `allow` oder `deny`                                                         | `AfterAgent` mit Ablehnung und Begründung                                        |

Zwei Befunde, die den Wunsch einschränken:

1. **„Neuen Auftrag eintippen“ ist kein Gespräch.** Ein Hook kann einem Agenten nur dann etwas
   mitgeben, wenn dieser gerade von sich aus anhält. Der Auftrag steht also in einer Warteschlange
   für den nächsten Halt. Einen wirklich ruhenden Agenten weckt fast kein Werkzeug auf.
2. **Wer antworten kann, kann Befehle freigeben.** Ein vergleichbares Projekt hatte 2026 eine
   Lücke mit der höchsten Gefahrenstufe: Fremde konnten ohne Anmeldung Befehle ausführen lassen.
   Genau diese Klasse von Fehler entsteht hier.

## Empfehlung

### Grundsätze

- **Die Wandanzeige zeigt nur.** Ein Bildschirm, den jeder im Raum berühren kann, darf nichts
  freigeben. Handeln kann man nur von einem **gekoppelten Gerät** aus.
- **Zwei getrennte Rechte:** _sehen_ (wie heute) und _handeln_ (neu, je Gerät eigens vergeben).
- **Nie von selbst freigeben, kein „immer erlauben“.** Läuft die Frist ab, fällt die Frage an das
  Terminal des Agenten zurück — nie an „ja“.
- **Jede Antwort gehört zu genau einer offenen Frage**, gilt einmal und verfällt.
- **Gezeigt wird die vollständige Anfrage**, nicht eine Zusammenfassung. Der Text stammt vom Agenten
  und ist nicht vertrauenswürdig; er wird als reiner Text dargestellt.
- **Alles wird mitgeschrieben:** wer hat wann was beantwortet.
- **Aus, solange es niemand einschaltet.**

### Stufe 1: beantworten, was der Agent fragt

Der Hook für Freigaben ruft Coastlings auf und wartet. Die Figur winkt. Auf einem gekoppelten
Gerät klickt man sie an, sieht den vollständigen Befehl und antwortet mit Erlauben oder Ablehnen.
Die Antwort geht an den wartenden Hook zurück.

Das ändert einen Grundsatz dieses Projekts: Bisher beeinflusst kein Hook den Agenten. Für diese
Stufe gilt das nur noch für die meldenden Hooks; der Freigabe-Hook ist ein eigener, ausdrücklich
eingeschalteter Weg.

Zu bauen wäre: offene Fragen im Zustand, ein Endpunkt, an dem der Hook wartet, das Koppeln von
Geräten (einmaliger Code, wie bei vergleichbaren Werkzeugen üblich), der Dialog auf der Seite, das
Mitschreiben.

### Stufe 2: einen neuen Auftrag mitgeben

Je Werkzeug über dessen Halt-Hook, ausdrücklich als „für den nächsten Halt vorgemerkt“ beschriftet.
Zusätzlich abgesichert, weil es ein Kanal für beliebige Anweisungen ist.

### Nicht bauen

- Tastendrücke in ein Terminal einspielen (tmux und Ähnliches): undokumentiert und unzuverlässig.
- Einen freien Befehlskanal.
- Regeln, die von selbst freigeben.
- Ein eigenes Protokoll, wo ein Hook genügt.

## Stufe 1, wie sie gebaut ist

Entschieden am 29.11.2026: ja, nur von gekoppelten Geräten aus, standardmäßig aus.

1. Der Server läuft mit `--allow-answers` und einem Kennwort. Ohne den Schalter nimmt er weder
   Fragen noch Kopplungen noch Antworten an.
2. In Claude Code hängt am Freigabe-Hook zusätzlich `coastlings-report --ask`. Es unterschreibt die
   Anfrage mit dem Kennwort, schickt sie an den Server und wartet bis zu 110 Sekunden.
3. Alle Zuschauer erfahren nur, **dass** eine Frage offen ist: die Figur trägt das rote
   Ausrufezeichen, am Rand steht „… fragt um Erlaubnis“. Den Inhalt bekommt nur ein gekoppeltes
   Gerät — vollständig oder gar nicht: was sich nicht ganz und unverstellt zeigen lässt, wird nicht
   vorgelegt und bleibt im Terminal.
4. Gekoppelt wird mit einem achtstelligen Code aus der Ausgabe des Servers. Er gilt zwei Minuten
   und einmal; nach fünf Fehlversuchen ist das Koppeln gesperrt. Gekoppelte Geräte stehen nur im
   Speicher und verfallen nach einer Woche oder mit einem Neustart.
5. Die Antwort — Erlauben oder Ablehnen — gilt für genau diese eine Anfrage. Es gibt kein „immer“.
   Der Server unterschreibt sie; das Meldeprogramm gibt nur eine echte Unterschrift an Claude Code weiter.
6. Antwortet niemand, gibt der Hook nichts aus, und Claude Code fragt wie gewohnt im Terminal.
7. Kopplungen, Fehlversuche und Antworten stehen mit Zeit, Adresse und Gerät in der Ausgabe des Servers.

Belegt ist die Form der Hook-Antwort (Dokumentation von Claude Code, „PermissionRequest decision
control“). **Nicht dokumentiert** ist, ob das Terminal während des Wartens gleichzeitig fragt oder
erst danach. Erprobt ist der Ablauf mit Claude Code 2.1.331 in Sitzungen ohne Terminal
(`claude -p`): Erlauben ließ den Befehl laufen, Ablehnen verhinderte ihn. Am Terminal ist er noch
nicht ausprobiert.

Eine unabhängige Sicherheitsdurchsicht am 29.11.2026 fand in der ersten Fassung zwei schwere
Lücken, bevor sie im Einsatz war: Der Kopplungscode ließ sich ohne Kennwort durchprobieren, und ein
überlanger Befehl wurde stillschweigend gekürzt, sodass man etwas freigeben konnte, dessen Ende man
nie gesehen hatte. Beides ist behoben und durch Tests gesichert, die genau diese Angriffe nachstellen.
Eine zweite Durchsicht am selben Tag bestätigte beide Korrekturen und fand eine weitere schwere
Lücke: Das Kennwort, mit dem Fragen und Antworten unterschrieben werden, ging bei gewöhnlichen
Meldungen im Klartext übers Netz, sodass ein Mithörer doch hätte fälschen können. Seitdem schickt
das Meldeprogramm es nirgends mehr mit.

Zwei Rückfragen bleiben bewusst im Terminal, weil ein Ja oder Nein nicht reicht: `AskUserQuestion`
und `ExitPlanMode`.

## Noch offen

Stufe 2 (einen neuen Auftrag mitgeben) und die anderen Werkzeuge.
