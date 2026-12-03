# Sicherheit

## Eine Schwachstelle melden

Bitte nicht als öffentliches Issue, sondern über „Report a vulnerability“ im Reiter _Security_ des
Repositories auf GitHub. Eine erste Antwort kommt in der Regel binnen einer Woche.

## Wovor Coastlings schützt

- **Standard: nur der eigene Rechner.** Der Server lauscht auf `127.0.0.1`.
- **Nur das eigene Netz.** Bedient werden der Rechner selbst und Geräte aus dem eigenen Netz:
  private und verbindungslokale Adressen, und bei IPv6 Adressen mit derselben Vorwahl wie der
  Rechner. Alle anderen bekommen auf jede Anfrage eine Absage — auch fürs Zuschauen. Das gilt
  unabhängig vom Router. Hat ein Proxy die Anfrage weitergereicht (erkennbar an `Forwarded`,
  `X-Forwarded-For` oder `X-Real-IP`), gilt sie nie als eigenes Netz: hinter einem Proxy oder über
  ein VPN braucht es `--allow-remote`, und dann entscheidet der Proxy, wer hereinkommt. Ein Proxy,
  der keinen dieser Köpfe setzt, hebelt die Beschränkung aus — das ist dann seine Einstellung.
- **Im Netz nur mit Kennwort.** Wer mit `--host` öffnet, muss `COASTLINGS_TOKEN` setzen (mindestens
  16 Zeichen), sonst startet der Server nicht. Das Kennwort wird ohne Zeitverrat verglichen.
- **Gegen umgebogene Namen (DNS-Rebinding) und fremde Seiten.** Jede Anfrage muss an einen bekannten
  Namen gerichtet sein (`Host`), und trägt sie einen `Origin`, muss auch dessen Name bekannt sein.
  Geprüft wird der Name, nicht der Port: eine andere Seite auf demselben Rechner gilt als bekannt.
  Hook-Meldungen aus einem Browser werden nur als JSON angenommen, was fremde Seiten ausschließt.
- **Gegen Überlastung.** Anfragen sind auf 64 KB und 100 Ereignisse begrenzt; höchstens 40 Agenten
  werden geführt, höchstens 32 Anzeigen hören gleichzeitig zu, höchstens 128 Verbindungen sind offen.
  Ein Gerät belegt höchstens sechs der Plätze für Anzeigen. Für meldende Anfragen, Fragen,
  Antworten und das Entkoppeln gilt je Absenderadresse eine Obergrenze — auch für solche mit
  falschem Kennwort oder Geräteschlüssel; wer viele Adressen hat, kann sie umgehen. Lesende Anfragen
  sind nicht gedrosselt.
- **Keine Inhalte.** Das Ereignisformat hat keine Felder für Eingaben, Befehle oder Dateien. Das
  Meldeprogramm schickt von den Hook-Daten nur Kennungen, Ereignis- und Werkzeugnamen und den Namen
  des Arbeitsordners los; Eingaben, Parameter, Ausgaben und Pfade verlassen den Rechner nicht. Der
  Server liest dieselbe feste Auswahl und verwirft den Rest.
- **Meldende Hooks beeinflussen den Agenten nicht.** Das Meldeprogramm schreibt nichts aus, folgt keiner
  Weiterleitung und endet immer mit 0. Der Server antwortet auf jede angenommene Hook-Meldung mit
  einem leeren Objekt, gleich welches Ereignis sie nennt; abgelehnte Anfragen (falsches Kennwort,
  zu groß, kein JSON, zu viele) bekommen eine Fehlerantwort ohne Anweisung an den Agenten.

## Der Rückkanal (nur mit `--allow-answers`)

Mit diesem Schalter dürfen gekoppelte Geräte Freigaben erteilen oder ablehnen. Das ist die einzige
Stelle, an der Coastlings einen Agenten beeinflusst, und sie ist ausgeschaltet, bis man sie
einschaltet. Der Schalter verlangt ein Kennwort (`COASTLINGS_TOKEN`), auch auf dem eigenen Rechner.

- **Das Kennwort bleibt auf den Rechnern.** Das Meldeprogramm schickt es nie mit: Meldungen, Fragen
  und Antworten werden damit unterschrieben (HMAC-SHA-256; was genau, steht in
  [docs/protokoll.md](docs/protokoll.md#anmeldung)). Eine Meldung ist samt Ziel und
  Zeitpunkt unterschrieben, gilt fünf Minuten und nur einmal; auch eine Frage gibt es nur einmal
  und nur frisch. Die Uhren von Agentenrechner und Server dürfen deshalb höchstens fünf Minuten
  auseinanderliegen — weicht eine ab, steht der Grund in der Ausgabe des Servers. Wer mithört, sich
  als Server ausgibt oder den Port besetzt, solange der Server nicht läuft, bekommt das Kennwort
  deshalb nicht zu sehen und kann keine Freigabe fälschen.
- **Das Kennwort selbst** (als `Bearer`, etwa aus einem eigenen Skript) nimmt der Server bei
  eingeschaltetem Rückkanal nur vom eigenen Rechner und nicht über einen Proxy an — damit es gar
  nicht erst übers Netz geht.
  Ohne Rückkanal nimmt er es auch übers Netz an; dann kann es mitgelesen werden, schützt aber auch
  nur vor falschen Meldungen.
- **Wer antworten darf:** nur ein Gerät, das mit einem Code aus der Ausgabe des Servers gekoppelt
  wurde. Wer diese Ausgabe lesen kann — am Rechner selbst oder über dessen Protokoll, als Dienst
  also auch jeder, der das Journal lesen darf —, darf koppeln; das ist der Anker des Vertrauens.
- **Der Code** hat acht Ziffern, gilt zwei Minuten und einmal. Fehlversuche zählen über alle Codes
  hinweg: nach fünf ist das Koppeln zehn Minuten gesperrt, danach jedes Mal doppelt so lang.
  Kopplungsversuche teilen sich eine gemeinsame Drossel, gleich von welcher Adresse.
- **Der Geräteschlüssel** ist ein Cookie mit `HttpOnly` und `SameSite=Strict`, das nur an
  `/v1/asks` geht; hinter einem TLS-Proxy zusätzlich `Secure`. Der Server bewahrt nur seinen
  Fingerabdruck auf, nur im Speicher, höchstens eine Woche. Ein gekoppeltes Gerät kann alle
  entkoppeln; ein Neustart tut dasselbe.
- **Fremde Webseiten** können weder koppeln noch antworten: beides verlangt eine bekannte Herkunft
  und angemeldetes JSON. Andere Programme hält das nicht auf — die brauchen den Geräteschlüssel.
- **Der Inhalt einer Frage** geht nur an gekoppelte Geräte. Alle anderen erfahren, dass eine offen ist.
- **Gezeigt wird alles oder nichts.** Eine Anfrage, die zu lang ist, zu viele Zeilen hat, unsichtbare
  Zeichen, fremde Zeilenumbrüche, gestapelte Zeichen oder von rechts nach links laufende Schrift
  enthält oder Text mit viel Leerraum (gleich welcher Art) aus dem Blick schiebt, wird nicht
  vorgelegt, sondern bleibt im Terminal. Gekürzt wird nie, und die Knöpfe zum Antworten stehen
  hinter dem ganzen Text, nicht daneben. Was diese Prüfung nicht leisten kann: ähnlich aussehende Buchstaben aus anderen
  Schriften erkennen. Lesen muss man die Anfrage selbst.
- **Eine Antwort** gehört zu genau einer Frage und verfällt mit ihr. Es gibt kein „immer erlauben“,
  und ohne Antwort fragt der Agent wie sonst im Terminal.
- **Mitgeschrieben** wird in der Ausgabe des Servers: jeder Kopplungscode, jede abgelehnte und jede
  gelungene Kopplung, jede Antwort — mit Zeit, Absenderadresse, einer vom Server vergebenen Kennung
  des Geräts, der Frage und einem Fingerabdruck ihres Texts. Die Angaben stehen als JSON da; ein
  selbst gewählter Gerätename kann keine Zeile fälschen.

Was man dabei in Kauf nimmt:

- Der Text der Anfrage (etwa ein Befehl) verlässt den Rechner des Agenten und reist ohne TLS im
  Klartext; wer mithört, kann ihn lesen. Fälschen kann er die Antwort nicht, solange das Kennwort
  nirgends im Klartext übers Netz gegangen ist — das Meldeprogramm tut das nie, ein eigenes Skript
  mit `Bearer` über das Netz schon.
- Der Geräteschlüssel reist ebenfalls im Klartext. Wer ihn abgreift, kann bis zu einer Woche oder bis
  zum Entkoppeln antworten. Außerhalb eines vertrauten Netzes gehört ein Proxy mit TLS davor.
- Cookies gelten je Rechnername, nicht je Port: Ein anderer Dienst unter demselben Namen bekäme den
  Schlüssel, wenn sein Browserfenster `/v1/asks` bei sich aufruft.
- Wer ein gekoppeltes Gerät in der Hand hat, kann freigeben. Die Wandanzeige koppelt man deshalb nicht.
- Die Namensprüfung (`Host`) schützt Browser vor umgebogenen Namen; wer den Server direkt anspricht,
  setzt den Namen selbst. Wer zuschauen und eine Kopplung anstoßen darf, entscheidet deshalb allein
  die Beschränkung auf das eigene Netz — mit `--allow-remote` also jeder, der den Port erreicht.
- Wer das Kennwort hat, kann die zwanzig Plätze für offene Fragen belegen, und jeder im Netz kann
  einen noch nicht eingelösten Kopplungscode entwerten oder das Koppeln sperren. In allen Fällen
  fragt der Agent dann eben im Terminal.

## Wovor sie nicht schützt

- **Mitlesen im Netz.** Es gibt kein TLS; die Meldungen reisen im Klartext. Das Kennwort reist nur
  dann mit, wenn ein eigenes Skript es als `Bearer` schickt. Außerhalb eines vertrauten Netzes gehört
  ein Proxy mit TLS davor.
- **Claude Code direkt per HTTP.** Ruft Claude Code den Server ohne Meldeprogramm auf, schickt es
  den ganzen Hook-Inhalt. Die erzeugte Einstellung nutzt diesen Weg deshalb nur für den eigenen
  Rechner; übers Netz geht immer das Meldeprogramm.
- **Mitschauen.** Die Seite und der Zustand (Namen der Agenten, Projektnamen, Werkzeugnamen) sind
  für jeden im eigenen Netz lesbar.
- **Falsche Meldungen** von jemandem, der das Kennwort hat.

## Abhängigkeiten

Zur Laufzeit gibt es keine. Entwicklungsabhängigkeiten sind über `package-lock.json` festgeschrieben.
