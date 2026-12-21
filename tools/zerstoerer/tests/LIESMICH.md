# Automatische Tests für „Ezekiel – The Destroyer“

Bei jedem Push auf `main` (und bei jedem Pull-Request) prüft GitHub das Spiel automatisch – aber nur, wenn sich etwas am
Spiel (`zerstoerer.html`, `zerstoerer/…`), am PC-Programm (`desktop-zerstoerer/…`) oder an den Werkzeugen
(`tools/zerstoerer/…`) geändert hat. Die Tests ändern nichts und veröffentlichen nichts.

## Wo sehe ich das Ergebnis?

1. Auf GitHub das Repo öffnen. Neben der letzten Commit-Nachricht (über der Dateiliste) steht ein kleines Zeichen:
   - **gelber Punkt** – die Tests laufen noch (dauert etwa 5–8 Minuten),
   - **grünes Häkchen ✓** – alles in Ordnung,
   - **rotes Kreuz ✗** – mindestens ein Test ist fehlgeschlagen.
2. Auf das Zeichen klicken → „Details“ bei **Zerstörer testen**. Alternativ oben im Repo der Reiter **Actions** →
   links **Zerstörer testen** → den obersten Lauf anklicken.
3. Im Lauf auf **testen** klicken. Die Schritte klappen auf; der rote Schritt zeigt, was schiefging. Jede Prüfung steht
   als eigene Zeile da: `OK …` oder `FEHLER …`, am Ende jeder Testdatei `ERGEBNIS a / b`.
4. Bei Fehlern gibt es unten auf der Übersichtsseite des Laufs unter **Artifacts** die Datei **testbilder** (ZIP) mit
   Bildschirmfotos des Spiels im Moment des Fehlers.

Ein rotes Kreuz verhindert nichts – die Seite wird trotzdem veröffentlicht. Es ist eine Warnung: erst nachsehen, dann
weiterarbeiten. Einen Lauf von Hand starten: Reiter **Actions** → **Zerstörer testen** → **Run workflow**.

## Was wird geprüft?

| Schritt | Datei | Was |
|---|---|---|
| Schnelltests | `schnell.py` | Syntax aller `zerstoerer/*.js` (`node --check`), ES2019 für alte Handheld-Browser (`tools/zerstoerer/es2019check.js`, z. B. kein `?.`/`??`), Update-Dateiliste (`manifest_pruefen.py`), Update-Logik des PC-Programms (`desktop-zerstoerer/test/inhalt.test.js`) |
| Browser | `t_haken.py` | Schnittstelle `Z.haken` (haken.js): Außenschichten bleiben außen und wirken genau einmal; Schattenblock, Lager-Schichten |
| Browser | `t_gesamt.py` | Titel → Lager → Lauf, sechs Gebiete laden und spielen, Pausenmenü, Bild wird gezeichnet |
| Browser | `t_werkzeuge.py` | 24 Werkzeuge und 10 Schilde in einer Testkammer |
| Browser | `t_spielstaende.py` | drei Spielstände: wechseln, kopieren, zweistufig löschen, überschreiben |
| Browser | `t_ablauf.py` | ein ganzer Lauf mit Test-Bot (`bot.js`) bis zum Ende, Tod, zurück ins Lager |
| Browser | `t_rollen.py` | Rollenwahl in drei Fenstergrößen |
| Browser | `t_online.py`, `t_online_schrein.py` | Online-Koop mit zwei Browserseiten über einen lokalen Vermittler (`peer-server.js`); Gegner-Spiegel mit derselben Nähe-Regel wie der Gastgeber, Gast-Schuss auf den Boss mit Neuaufstellung je Schuss (W68) |
| Browser | `t_fluss.py` | „Sofort neu aufbrechen“ im Todesfenster (R, Controller Y, Klick): Lauf verbucht, neuer Lauf am Torhof, gesperrt in Online/Bossrausch/Tagesprüfung/Tiefe; Boss-Lebensbalken mit Nachlauf |
| Browser | `t_lager65.py` | Lager wächst Schritt für Schritt: neuer Spielstand klein und verwaist, Story-Moment im Durchgang (Barradin), Ankunft mit Aufbau, Nundro nach dem ersten Lauf, Rückfallebene nach N Läufen, Bauplatz erst mit allen vier, alter Spielstand vollständig und verlustfrei, Online-Gast |
| Browser | `t_einstieg64.py` | Einstiegshilfen im Lauf: „Aufheben“-Hinweis an der ersten Waffe am Boden (Taste je Gerät: Tastatur, Controller, Touch-Knopf glimmt), verschwindet nach dem Aufheben, danach „Angreifen“; Trank-Hinweis, nicht im Bosskampf; Einstellung im Komfort-Menü; erster Tod erklärt, was bleibt; alter Spielstand ohne Hinweise |
| Browser | `t_erzaehlung67.py` | Erzählung: erste Begegnung je Boss als Szene (Boss-Satz, Ezekiels Wort, Barradins Randbemerkung, Welt steht, jede Taste bricht ab), zweite Begegnung nur Namensband, Nachszene und Chronikseite nach dem ersten Sieg, Barradins Chronik im Fundbuch und am Gedenkstein, Abspann nach dem ersten Ende (lang, dann kurz, abbrechbar), Filmmomente aus, alter Spielstand, Online-Gast |
| Browser | `t_taktik66.py` | Gegner-Taktik: Angriffs-Reigen (höchstens 2 Goblin-/Duergar-Nahkampfangriffe zugleich, Wartende halten Abstand, Züge wechseln), abschaltbar, Vorwarnung unverändert, Goblin-Flucht mit Hilferuf (größter Abstand während der Flucht, rennt nicht auf der Stelle – Kamerad im Weg wird übersprungen; Schläfer wacht mit Reaktionszeit), Fernkämpfer-Sprung aus der Ecke nach sichtbarem Ducken, Online-Gast rechnet nichts |
| Browser | `t_koop68.py` | Spieler 2 am selben Gerät: Hinweis am Rand mit seinen Tasten (Einstieg, Angreifen, abgehakt nach dem ersten Schuss), an Rex/Lied/Buppidos Gabe und am Gefährten im Durchgang seine Benutzen-Taste – und er löst sie selbst aus; Netz-Spieler 2 löst nichts aus; Einstellung „Einstiegshilfen“ schaltet ab |
| Browser | `t_synergie69.py` | Build-Vielfalt: Fundkarte zeigt „⟡ Passt zu deiner Ausrüstung“ (Paarung, Krit-Bedingung, Reaktion; nichts bei Unpassendem, auch englisch), Ausrüstung markiert aktive Verbindungen, „Reaktionen bereit“, Schrein-Karte, Schriftrollen-Wahl; Reaktionen Splitterbruch, Giftbrand (mit Abklingzeit), Aderlass (nur mit Krit), Gaben Zunder/Fallensteller/Hetzjagd; abschaltbar, Online-Gast rechnet nichts |
| Browser | `t_wieder71.py` | Wiederspielwert: Glutschwüre im Startfenster (gesperrt bis zum ersten Ende, Ränge zählen hoch, Glutwert = Schwüre + 2 je Pakt + 2 je Härte, englisch), Wirkungen Kargheit/Glutzorn/Zähe Brut/Bossgrimm (Diener bei halbem Leben, einmal), Sieg → Bestwert je Held und +15 ◆ je Punkt, Erfolge, Lauf-Rückblick mit Glut und „Nächstes Ziel“, „Gleich wieder los“ öffnet das Startfenster; schwächerer Sieg ohne Lohn, Tagesprüfung/Online-Gast ohne Wirkung, Schalter im Komfort-Menü, alter Spielstand verlustfrei |
| Browser | `t_qa70.py` | QA-Bugjagd W70: besiegter Boss erzeugt im Spielbericht nur einen Eintrag (vorher einer je Takt), alte aufgeblähte Berichte werden verlustfrei zusammengefasst; Barradins Chronik-Karte liegt unter Fenstern; abgeschnittener Spielstand wird als `-kaputt` gesichert (Start und Wechsel); Hinweis von Spieler 2 wandert nicht ins nächste Gebiet mit |
| Browser | `t_fluss73.py` | W73 Fluss: Betreten einer großen Arena (Themberchaud) baut Felstiefe, Mustervorlagen, sichtbare Chunks und Boss-Porträt in mehreren Bildern unter der dunklen Überblendung vor, das erste echte Bild baut höchstens einen Nachbar-Chunk, Überblendung ohne Rest-Stil, gewöhnliche Gebiete ohne Vorbau; im Querformat 860×412 warten Meldungen unsichtbar (ohne zu verfallen), solange der Einstiegshinweis „Aufheben“ darüber liegt, und kommen danach zurück |
| Browser | `t_tempo76.py` | W76 Tempo: bei offenem Fenster (Pause, Stationen, Einstellungen) und stillstehender Welt malt das Spiel nach 0,3 s höchstens ~20 Bilder/s statt jedes Bild (Akku), im Spiel/nach dem Schließen/mit Schalter aus/während der Diagnose jedes Bild, Größenwechsel in der Pause sofort neu gemalt, Schalter in „Grafik & Leistung“ gespeichert |
| Browser | `t_steuer74.py` | W74 Steuerung (spielzeit-genau, ebene Prüfstrecke): schwere Waffe – zweiter Druck im Ausholen ergibt den zweiten Schlag (Schalter aus: verfällt), Sprung im Ausholen und Rolle im Taumel werden vorgemerkt, Fähigkeit in Abklingzeit nicht; Controller-Tipp zwischen zwei Bildern zählt (ohne Feinabfrage nicht), Rolle folgt leichter Stickneigung; Nahkampf-Zielhilfe (Controller dreht zum Gegner hinten, Tastatur nicht, Touch-Ausfallschritt erreicht knapp entfernten Gegner, aus: nicht); Einstellungen „Steuergefühl“ mit drei Schaltern (412×860 und PC), gespeichert, passt in die Breite |
| Browser | `t_glanz75.py` | W75 Glanz: Stufe 0 bearbeitet kein Bild; Stufe 2 zeichnet Schein-Höfe an Lichtquellen und höchstens 14 nahe Flocken ohne Vollbild-Leuchten, Glutgassen werden mit Glanz wärmer (Rot steigt, Blau nicht); Stufe 3 zusätzlich Leuchten aus der Szene, höchstens 20 Flocken; Haken außen an `Z.drawAfterLight`; Schalter in „Grafik & Leistung“ schaltet ab und wird gespeichert |
| Browser | `t_wucht77.py` | W77 Wucht: Schlussschlag nur beim letzten wachen Gegner einer Gruppe (≥ 2 Kills) oder bei Elite – Zeitlupe ≤ 0,25 erst nach der Trefferpause, Glutzerfall, Abklingzeit 1,2 s; Krit-Glanzstern (gewöhnlicher Treffer keiner), verglimmt; Zoom-Puls bei schwerem Boss-Treffer (1,01–1,04, danach ohne Stil); Schalter „Kampfwucht“/„Zoom-Puls“ schalten ab und werden gespeichert; „Bewegung reduzieren“: keine Zeitlupe, kein Zoom; Online-Gast nichts; Schichten außen an `hitEnemy`/`killEnemy` |
| Browser | `t_schnell78.py` | W78 Schnell: bei angehaltener Welt, fester Zeit und Zufallsfolge malt das Spiel mit und ohne W78 (fast) dasselbe Bild (Lager, Torhof, Stufe Hoch; ≤ 0,5 % Pixel > 8 Stufen); deckende Ebenen-Streifen ohne Alphakanal greifen; Schalter aus → keine Abkürzung; Schalter in Grafik & Leistung |
| Browser | `t_schnell79.py` | W79 Schnell: bei angehaltener Welt, fester Zeit und Zufallsfolge malt das Spiel mit und ohne W79 (fast) dasselbe Bild (Torhof mit Himmel/ferner Ebene, Glut mit deckender Bilderbuchseite, Stufe Hoch; ≤ 0,1 % Pixel > 6 Stufen), auch bei verschobener Kamera; laufende Zeit: höchstens 15-mal je Sekunde neu gemalt; Schalter „Schneller zeichnen“ bzw. schnell79 aus und Stufe Handheld → kein Zwischenspeicher |
| Browser | `t_regung80.py` | W80 Regung: Ezekiel dreht sich über eine schmale Übergangspose (erst alte Seite, ≤ 0,15 s), im Schlag sofort; Blickrichtung und Lauf-Bahn mit/ohne W80 gleich; Goblin atmet im Stand (nicht auf Stufe 0, nicht bei Wackeln aus), Gegner-Wende aus schmaler Pose ohne Spiegeln; Gefallener Goblin verlässt die Gegnerliste zur gleichen Zeit wie ohne W80, wird danach noch gezeichnet und ist nach gut 1 s weg; Boss ohne Leiche; Schalter in Grafik & Leistung; Schichten außen an `drawPlayer`/`drawEnemy` |
| Browser | `t_stern81.py` | W81 Stern: nach dem tödlichen Treffer klingt der Trefferblitz auch am toten Gegner in Spielzeit ab (aus nach 0,15 s, Gegner dann noch in der Liste) – der gefallene Goblin wird nicht mehr bis zum Verblassen in Blitz-Weiß gezeichnet (Grafikstufe Mittel; Gegenprobe mit gesetztem Blitz erkennt das Weiß); Leiche verlässt die Liste wie bisher nach 0,6 s; lebende Gegner blitzen wie bisher |
| Browser | `t_hud83.py` | W83 HUD: Handy quer 740×360 und hochkant 412×860 mit Touch im Bosskampf – Musik-/Ton-Knöpfe liegen nicht mehr auf ▦/⏸, Bossleiste frei von Touch-/Ton-Knöpfen und Lebensbalken; Lebensbalken glüht (Puls) bei höchstens 30 % Leben; in Ruhe treten Gold/Splitter-Zeile, Minikarte, Ton-Knöpfe und Waffenleiste zurück, ein wacher Gegner holt sie sofort zurück; Zahlen tabular-nums auf dunkler Plakette; Schalter „Ruhiges HUD“ in den Einstellungen (aus = alte Darstellung) |
| Browser | `t_schnell84.py` | W84 Schnell: Hintergrund nur dort gemalt, wo er durch Mauer/Fels zu sehen ist – bei angehaltener Welt, fester Zeit und Zufallsfolge (fast) dasselbe Bild mit und ohne W84 (Torhof und Zinnen, Stufe Hoch und Mittel; ≤ 0,1 % Pixel > 6 Stufen), jedes durchsichtige Chunk-Pixel liegt im Clip, wandernde Kamera mit teilweise gemaltem Zwischenspeicher gleich (≤ 0,5 %), laufende Zeit: Clip je Bild, höchstens 8 Rechtecke; Schalter „Schneller zeichnen“ bzw. schnell84 aus → kein Clip |
| Browser | `t_licht86.py` | W86 Licht: Lichtkarte zweistufig hochskaliert, feste Überlagerungen vorgerechnet, Schein zwischengespeichert – bei angehaltener Welt, fester Zeit und Zufallsfolge (fast) dasselbe Bild mit und ohne W86 (Lager, Torhof, Zinnen; Hoch, Mittel, Handheld; auch 412×860 und 860×412; ≤ 0,3 % Pixel > 6 Stufen, keins > 24), keine Blöcke/Treppen (Kantenmaß), Schalter „Schneller zeichnen“ bzw. licht86 aus → alter Weg |
| Browser | `t_sprite85.py` | W85 Sprite: Gegner auf Hoch/Mittel aus dem Sprite-Zwischenspeicher – an bei Hoch/Mittel/Ultra, aus bei Handheld/Niedrig und mit „Schneller zeichnen“ bzw. sprite85 aus; Getümmel (24 Gegner) bei angehaltener Welt, fester Zeit und Zufallsfolge mit/ohne Sprites fast gleich (≤ 2,5 % Pixel > 8 Stufen, Hoch und Mittel), gleiche Teilchen und Zufallsfolge; Gegner-Zeichnung ≤ 75 % der Zeit; Anlauf, Blitz, Rückstoß, Erscheinen, frisch Gefallene direkt, liegende Gefallene aus dem Speicher; laufendes Getümmel ≤ 48 MB, Sprites im Einsatz; Handheld-Sprite-Weg unverändert |
| Browser | `t_schnell87.py` | W87 Schnell: Vordergrundstücke vorgerechnet, Ultra-Leuchten halb aufgelöst nur wo es beiträgt, Sichtnebel höchstens 20-mal je Sekunde, Hitzeschleier als Streifen – bei angehaltener Welt, fester Zufallsfolge und laufender Zeit (fast) dasselbe Bild mit und ohne W87 (Glut Hoch/Mittel/Handheld, Torhof Hoch/Ultra, 412×860, 860×412; ≤ 0,3 % Pixel > 6 Stufen, ≤ 0,02 % > 24), keine Treppen (Kantenmaß), Teile greifen, Schalter „Schneller zeichnen“ bzw. schnell87 aus → alter Weg |
| Browser | `t_schwung91.py` | W91 Schwung: Barradin/Friedrich/Echo im vollen Bewegungs-Gerüst (zwei Laufphasen unterscheiden sich deutlich, alte Lager-Figur gar nicht), danach Held, Farben, Sprite-Schalter und Umhang zurückgesetzt; im Lager keine Haut; Ezekiel mit/ohne W91 gleich; neue Waffe → Aufheben-Schwung ohne Ausrüstungsänderung; Barradins Tanz, Echos Gleiten; Boss-Zerbersten genau einmal; Schalter in Grafik & Leistung → alte Lager-Figur |
| Browser | `t_gefaehrten93.py` | W93 Gefährten: Spieler 2 (Friedrich/Echo) im Bewegungs-Gerüst (zwei Laufphasen unterscheiden sich deutlich, Bild anders als die alte Zeichnung), danach Haut/Farben/Sprite-Schalter/Felder zurückgesetzt; Gesten Pfeilhagel, Rex fass, Rankengriff, Heilblüte und Echos Blitz (Held Echo); Bär bleibt alte Gestalt; Doppelsprung/Landung aus onGround/vy abgeleitet (Online-Gast), Netzformat `K.serialize()` unverändert; Bildnis über `K.drawBody`; Schalter `Z.settings.schwung91` aus → alte Zeichnung; < 3 ms je Zeichnung |
| Browser | `t_pracht92.py` | W92 Pracht: Chunk-Haken `G.tileHooks92` laufen auch auf Stufe 0; Luminanz-Abstand Laufkante/Felskörper ↔ Rückwand (`Z.pracht92.kontrast()`) steigt in Verlies (Stufe 0) und Keller/Verlies (Stufe 2) gegenüber „aus“, ohne dass Bild oder Rückwand grauer werden (Buntheit); Glimmkante sammelt Läufe (neu nach `Z.dirtyTiles`), zeichnet Striche, < 1 ms je Bild; Schalter aus = Bild wie ohne Modul, an = deutlich verändert; Haken außen an `Z.drawAfterLight`; Schalter in „Grafik & Leistung“ speichert und baut die Chunks neu |
| Browser | `t_klar89.py` | W89 Klar: liegende Waffe im Lauf bekommt Leuchtring + Tastensymbol (Schalter „Klarere Hinweise“ aus → keine); Erste-Male-Pop-up „waffe“ in Barradins Stimme mit Taste fürs Gerät (Tastatur E, Touch ✋, Controller RT), wartet im Bosskampf, nur eins gleichzeitig, ≈ 4 s, einmal je Spielstand, verdeckt weder Gegner noch Ezekiel (6 Messungen); Hinweise „keine“ → kein Pop-up; Todesfenster „Verloren“/„Bleibt“, danach „Was bleibt“ im Lager; Knopf „Hinweise zurücksetzen“ leert Pop-ups, Einstiegshinweise und Lernschilder; erfahrener Spielstand ohne Pop-ups; Schild-Lupe am Handy (nicht hinter der Fundkarte), keine am PC; Englisch; keine Seitenfehler. |
| Browser | `t_gefahr88.py` | W88 Gefahr: Schicht an `Z.drawAfterLight`, Einstellung `Z.settings.gefahr88` (0/1/2, Standard 1); feindliche Geschosse aller Arten nachgezeichnet, kleinster Spitzenkontrast (Bild mit/ohne Geschosse, Schwarzer See, Stufe 0) steigt deutlich; Marken für Bodenvorwarnung, Boss-Telegraphe, Ausholen, Fallen, Feuerkante; Bodenlauf bleibt nach dem Warnband markiert; Zeichnen ändert keine Spielwerte; „aus“ = Bild wie ohne Modul, „stark“ ≠ „an“; Median < 1,5 ms je Bild (40 Geschosse, auch Handheld); Auswahl in den Einstellungen speichert; Hochformat 412×860 |

Alle Browser-Tests melden zusätzlich jeden Seitenfehler (JavaScript-Fehler) als `FEHLER`.

## Lokal ausführen

Voraussetzungen: Python 3 mit `pip install playwright` und `python -m playwright install chromium`, Node 18+.
Für ES2019 und die Online-Tests einmalig die Werkzeuge außerhalb des Repos holen:

    npm install --no-save --prefix /tmp/zs-werkzeug acorn@8 peer@1.0.2
    export ACORN_PFAD=/tmp/zs-werkzeug ZS_PEER_MODUL=/tmp/zs-werkzeug/node_modules/peer

Dann im Repo:

    python3 tools/zerstoerer/tests/schnell.py          # Schnelltests
    python3 tools/zerstoerer/tests/alle.py              # alle Browser-Tests (startet Server selbst)
    python3 tools/zerstoerer/tests/alle.py gesamt       # nur einer

Einstellungen über Umgebungsvariablen: `ZS_PORT` (Spielserver, Standard 9230), `ZS_PEER_PORT` (Vermittler, 9431),
`ZS_BILDER` (Ordner für Fehlerfotos, Standard `testbilder`), `ZS_OHNE_ONLINE=1` (Online-Tests auslassen),
`ZS_TEST_ZEIT` (Höchstdauer je Testdatei in Sekunden, Standard 300).

Hinweis: Dateien in `tools/zerstoerer/tests/` lösen keinen Neubau des PC-Programms und keine neue Dateiliste aus.
