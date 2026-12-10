# Änderungen

## Unveröffentlicht

- Helfer (Unteragenten) gehen bei ihrem Auftraggeber in die Lehre: Sie tragen sein Gewand, suchen sich
  ihren Platz in seiner Nähe, laufen im Gänsemarsch hinterher, wenn er weiterzieht, und winken ihm
  zum Abschied, bevor sie gehen. Ihr Namensschild nennt nur den Namen.
- Das Kärtchen erscheint schon, wenn der Zeiger über einer Figur ruht, und bleibt nach einem Klick
  stehen. Es ist neu gestaltet: Papier, Bildnis der Figur, Zustand, zu wem sie gehört.
- „Nach Hause schicken“ auf dem Kärtchen: die Figur geht, bis ihr Agent sich wieder meldet. Nur auf
  dieser Seite, der Agent merkt davon nichts.
- Schweigende Figuren gehen schon nach fünf statt 45 Minuten (`--forget-after <minuten>`). Wer auf
  dich wartet, bleibt mindestens 45 Minuten. Kommt ein Agent innerhalb von 45 Minuten wieder, behält
  seine Figur ihr Alter.
- 100 neue Weltereignisse, darunter Passanten am Zaun, Boote, drei Eulen und Nachtwunder.
- Der Leuchtturm ist neu gemalt: runder Schaft mit Licht und Schatten, Rundbogenfenster, Galerie auf
  Konsolen, Laterne mit Linse und Kuppel. Nachts leuchtet das Wärterfenster, und die Laterne leuchtet
  weich auf, wenn der Lichtkegel herüberstreicht.
- Die Ferne ist feiner: Dörfer im Dunst mit Fensterlicht am Abend, getupfte Berge und Hügel mit
  Sonnen- und Schattenhängen, Windräder vor dem Strand.
- Gemalte Welt verfeinert: geschichtete Haufenwolken, organische Sonnenbahnen, sanfter Horizontdunst
  und perspektivisch gestaffelte Wellen, saubere Mondsichel und funkelnde Sterne; am Bergsee gehen
  Gipfel, Schattenflanken und Schneegrenze jetzt nahtlos ineinander über. Häuschen, Hütte, Teich,
  Brunnen, Bänke, Wegweiser, Laternen und Hochbeete sind mit weichen Lichtverläufen neu gemalt.
- Weboberfläche harmonisiert: Bedienleiste als ruhige Kapsel aus halbtransparentem Küstenglas mit
  eigenem Kippschalter, plastischer Signal-Chip für Wartende und Antwortfenster aus warmem Papier
  passend zum Kärtchen.

## 0.4.0

- Wind in Böen: Bäume und Sträucher wiegen sich, Rauch und Blütenblätter ziehen mit.

- Wege verlaufen geschwungen statt in geraden Stücken, mit wechselnder Breite und einwachsendem Gras.
- Blumen und Grasbüschel stehen in Flecken, dazwischen bleibt ruhiger Rasen; deutlich weniger Sträucher.
- In der Vorschau lassen sich Schauplatz und Tageszeit wählen; „Rundgang“ wechselt wie bisher von selbst.

- Fünf neue Schauplätze: Hafen, Strand, Marktplatz, Obstgarten mit Windmühle und Bergsee.
- Mehr Tiere: neben dem braunen Mischling gibt es Collie, Dackel, Westie und Berner Sennenhund sowie
  drei Katzen (rot getigert, schwarz mit weißen Pfoten, grau getigert). Immer sind zwei Hunde und
  eine Katze unterwegs; Katzen gehen langsamer und liegen länger.
- Im Obstgarten tragen auch die großen Bäume im Vordergrund Äpfel.
- Am Bergsee bleiben Delfine, Robben, Wale und große Schiffe aus.
- Hochbetagte gehen deutlicher gebeugt; im Sitzen lehnt der Stock am Knie.
- Weltereignisse am Boden suchen sich einen Fleck, der nicht hinter einer Baumkrone liegt.

- Die Figuren kommen jung zur Welt und altern mit ihrer Sitzung: Kleinkind (unter 2 Minuten), Kind
  (unter 6), jugendlich (unter 15), erwachsen (unter 45), älter mit grauem Haar (unter 90) und
  hochbetagt mit weißem Haar, leicht gebeugt und mit Gehstock. Kleinkinder und Hochbetagte gehen
  langsamer. Sprechblase, Zubehör, Laternenlicht und die Stelle zum Anklicken wandern mit.
- Das Kärtchen einer Figur nennt ihr Alter in einem Wort.
- Der Server schickt zu jedem Agenten `firstSeen`: wann er ihn zum ersten Mal sah. Ältere Server ohne
  dieses Feld gehen weiter; dann zählt das Alter ab dem jetzigen Zustand.
- Die Vorschau führt durch alle sieben Schauplätze, vom Leuchtturm bis zum Bergsee, mit Tag, Abend
  und Nacht. Fast immer sind alle Lebensalter zugleich zu sehen; Ada wächst vom Kleinkind zur
  Erwachsenen heran, Emil wird hochbetagt.
- `scripts/render-frame.ts` gibt den Figuren der Vorführung reihum verschiedene Alter
  (`--alter echt` schaltet das ab).
