# Barden Beats auf dem Zynthian V5 / V5.1

Damit laufen die **Klangwelten** und **Barden Beats** (Musik + Kulisse) direkt auf dem Zynthian – ohne Laptop, ohne Internet, bedient mit den Tasten und Drehreglern des Geräts. Der Ton kommt aus den normalen Ausgängen des Zynthian.

Der normale Zynthian bleibt dabei unverändert. Du schaltest einfach zwischen **Zynthian** und **Barden Beats** hin und her.

---

## Neu in 1.33 – Tasten stehen Schlange: die Bedienung bleibt auch im Gedränge wach

- **Dauertest 16.12.2026 (2,3 h, alles-2026-12-16_104748):** Barden Beats war das einzige Programm mit Aussetzern –
  5 von 6 Ton-Aussetzern des ganzen Tests, dazu Ruckler. Der schwerste: *„08:35:51 ui (Bedienung stand) 2736 ms ·
  vollster Kern 27 % · Ursache: EventSource.onmessage @581749 (zyn.js 2775 ms) · Ereignis: taste F1 lang“.*
  Ein **einziger** Rückruf der Brücke arbeitete eine Taste komplett ab – samt Durchrechnen der Bühne – und in der Zeit
  ging nichts: kein Bild, keine weitere Taste, kein Nachschub für den Ton.
- **Jetzt stellen sich die Meldungen der Brücke an.** Der Rückruf selbst reiht nur noch ein (gemessen: 0 ms, er taucht
  in der Stillstands-Messung gar nicht mehr auf); abgearbeitet wird danach in Teilschritten. Nach 40 ms gibt der
  Haupt-Faden ab und macht im nächsten Zug weiter – **läuft Ton im Browser, schon nach 20 ms: der Ton hat Vorrang vor
  dem Zeichnen.** Was klingen muss, wartet nie: MIDI-Noten, Takt, Spieler-Klänge und der Notausgang gehen sofort durch.
- **Zusammenlaufendes wird zusammengefasst:** Zehn Schritte desselben Drehreglers sind ein Schritt um zehn; von
  gleichartigen Zustands-Meldungen (Aufnahme, Szene, Ablauf, Optionen, Auftritts-Modus) zählt nur die jüngste. Und wer
  schnell durch die **Stimmungen** blättert, bekommt – wie beim Ort schon länger – nur noch die, bei der er stehen
  bleibt, statt jede Zwischenstation ganz durchrechnen zu lassen.
- **Das Pult wird nicht mehr am Stück neu aufgebaut.** Es besteht jetzt aus vier Teilen (Reiter + Status, Mitte,
  Drehregler, Tastenreihe); ein Tipp ersetzt nur den Teil, der sich wirklich geändert hat.
- **Ein voller Layout-Lauf je Tastendruck ist weg:** Bevor ein Knopf der Bühne gedrückt wurde, fragte das Pult den
  Browser „bist du sichtbar?“ und erzwang damit mitten im Tastendruck ein Layout der ganzen Bühne (rund 2700 Elemente) –
  obwohl es jeden Knopf nur einmal gibt. Gefragt wird nur noch, wenn es den Knopf wirklich mehrfach gibt.
- **Gemessen** am PC mit sechsfach gebremstem Prozessor, 200 Zufallstasten in Bündeln zu vier über die Brücke, bei
  spielender Band: längste Blockade durch einen einzelnen Brücken-Rückruf **vorher 211 ms → jetzt höchstens 5 ms**;
  Rückrufe über 50 ms **8–11 → 0**, über 200 ms **1–2 → 0**. Das längste stehende Bild ging von **557 ms auf 342 ms**
  zurück, und in einem Bild stapeln sich nicht mehr bis zu **10** Rückrufe, sondern höchstens **4**.
- **Was noch bleibt:** Das Durchrechnen eines neuen Stücks macht die Bühne selbst (`lautenwerk.js`) in einem Zug; eine
  einzelne Stimmung oder ein Ortswechsel kostet dort weiter rund 0,2 s (am gebremsten PC). Das Pult gibt davor und
  danach ab, aber dieser eine Schritt lässt sich erst zerlegen, wenn die Bühne selbst in Teilen rechnet.
- Die Webseite imrestales.de ist davon nicht berührt – die Änderung steckt ganz in `zyn.js`, also nur am Zynthian.

## Neu in 1.32 – Bühne bleibt stehen: weniger Stillstand beim Bedienen

- **Dauertest 15./16.12.2026:** Die Bedienung stand mehrmals 1 bis 4 s. Die größte Ursache: Bei fast jeder Taste und jedem
  Ortswechsel zeichnete die Bühne ihr ganzes Bild neu (rund 2700 Elemente) – auch hinter dem Pult, wo man sie gar nicht
  sieht. Der Browser musste dafür jedes Mal Stil und Layout neu rechnen und alle Animationen neu anwerfen
  („lautenwerk.js 3852 ms, davon 3811 ms Layout“).
- **Jetzt** bleibt die Bühne beim Neuzeichnen stehen; nur ihre Merkmale (Instrument, Ort, Publikum) werden angeglichen und
  nur das Drumherum wird neu gesetzt. Gemessen am PC mit sechsfach gebremstem Prozessor bei 150 s Zufallsbedienung:
  vorher 32 Stockungen durch das Neuzeichnen, zusammen 6,7 s (längste 0,47 s) – jetzt 3, zusammen 0,4 s.
- Die Webseite imrestales.de zeichnet wie bisher; die Änderung greift nur am Zynthian.

## Neu in 1.31 – Ruhebild der Klangwelten: ruhig = Stille, Bewegung = Klang

- **Ist die Klangwelt still**, steht ihre Landschaft im Ruhebild fast still: Glut, Funken, Glühwürmchen und Nebel treiben
  nur noch ganz sacht, die Lichtbänder liegen beinahe glatt, Regen, Schnee, Wind und Blitze ruhen.
- **Läuft die Welt**, wird alles in gut einer Sekunde wieder lebendig (ohne Sprung) – so sieht man auf einen Blick, ob
  gerade etwas klingt. Gemessen: Bildänderung je Bild still etwa 0,08, mit laufender Welt etwa 0,44 (vorher in beiden
  Fällen etwa 0,44).
- Das Bühnenbild (Bühnen-Pult) machte es schon so: ohne Musik ruhen Kulisse und Publikum.
- Gleich gemacht in der Tekk-Maschine (1.50, dort mit Party und Sternschnuppen) und im Mischpult-Teich (ZynSimple 11.74).

## Neu in 1.30 – Nach jedem Update wird aufgeräumt: nur noch eine vorige Fassung

Wunsch vom 16.12.: alte Installationsdateien sollen von selbst verschwinden, „abgesehen von den letzten beiden
Versionen“.

- Nach jedem Update bleiben die laufende Fassung und **EINE** vorige (`seite.alt-<Datum>`) statt fünf.
  „Zurück zur vorherigen Version“ geht genau wie bisher.
- Der Schalter dafür liegt in der gemeinsamen Bibliothek und gilt für alle Programme: am Zynthian unter
  Einstellungen → System → „Nach Updates aufräumen“ (Grundwert an) bzw. in der Zentrale unter Updates. Aus = das
  bisherige Verhalten (die letzten 5). `imres-modus aufraeumen-schnell` fragt den Stand über
  `imres_update.py --behalten` ab; fehlt die Bibliothek, bleibt es bei 5.
- Das Laden selbst (Git-Weg der Bibliothek) läuft jetzt leise auf der Karte (`nice`/`ionice`), damit ein Update dem,
  was gerade spielt, nicht den Takt nimmt. Am 15.12. stieg die Last beim Laden von Barden Beats von 1,6 auf 6,4.
- Behoben (in der Bibliothek): Zwei Updates in derselben Sekunde bekamen fast denselben Namen für die alte Fassung –
  danach hätte „Zurück zur vorherigen Version“ die vorletzte Fassung zurückgeholt. Jetzt zählt die Änderungszeit.

## Neu in 1.29 – ALT leuchtet in warmem Violett · Stockungen nennen die Stelle im Skript

- **ALT-Taste und ALT-Belegungen (F1–F4 mit ALT, Varianten-Knöpfe, Pad „Rex“, Taste „Autopilot“)** leuchten jetzt im wärmeren Violett
  (176, 74, 208) wie im Bild. Das bisherige #c040ff war blaustichig – Regel: nirgends Blau.
- **Ursache von Stockungen genauer.** Der Dauertest vom 13.12.2026 meldete dreimal „lautenwerk.js“ mit 2,5–6,5 s
  Stillstand bei ausgeschalteter Musik und nur 14–31 % Last – also kein Rechnen, sondern Warten. Welche Stelle das
  ist, ließ sich aus „setTimeout“ nicht ablesen. Die Meldung nennt jetzt die Zeichen-Nummer im Skript („@123456“),
  wie viel der Zeit reines Warten war und wie viel erzwungenes Layout. Nach dem nächsten Dauertest ist die Stelle
  damit eindeutig. (An der Musik ändert das nichts; es kostet nur etwas, wenn die Bedienung ohnehin über 1 s stand.)

## Neu in 1.28 – 🛠 Brücke stürzt nach einem JACK-Neustart nicht mehr ab

Der Nacht-Dauertest vom 12./13.12.2026 zeigte: die Brücke (`imres-bruecke`) stürzte in 8 Stunden **9× mit
Speicherzugriffsfehler (SIGSEGV)** ab – jedes Mal kurz nach dem Wechsel DJ-Pult → Barden Beats. Das DJ-Pult läuft ohne
den Ton-Server JACK; kommt JACK zurück, legte der Hänger-Rekorder einen neuen JACK-Client an, und Python räumte dabei
den alten auf. Das Aufräumen rief `jack_client_close()` für einen Client, dessen Server längst weg war – und fasste so
den Speicher des **neuen** Ton-Servers an. Folgen in derselben Nacht: 118 JACK-Aussetzer am Stück und eine
Tekk-Maschine, die 16 s lang keinen Ton-Server fand, bis JACK neu startete.

Jetzt wird ein toter JACK-Client nie mehr geschlossen, sondern nur „begraben“ (Zeiger gelöscht, Objekt aufgehoben).
Das kostet je JACK-Neustart ein paar hundert Byte. Test: `tests/jack_neustart_test.py`.

## Neu in 1.27 – 📝 Probe mitschreiben: Barden Beats schreibt mit

Im Mischpult, im DJ-Pult und in der Zentrale gibt es den Schalter **„Probe mitschreiben“** (seit ZynSimple 11.61): bei
einer echten Probe schreibt der Zynthian mit, was gespielt und was weitergeleitet wird, und sagt danach am Gerät, wo die
Kette hakt. Jetzt schreibt auch Barden Beats mit – **solange eine Probe läuft und die Bühne vorne ist**. Es wird kein
Ton aufgenommen.

- **Schalter:** System-Menü (BACK 3 s) → **📝 Probe mitschreiben**. Ein Tipp (oder SEL) schaltet, ohne Rückfrage; die
  Zeile zeigt „aus“ oder „läuft seit 19:02 (12:40)“ und wie lange es höchstens noch läuft. Es ist derselbe Schalter wie
  im Mischpult und in der Zentrale: eine Marke fürs ganze Gerät, sie übersteht Programmwechsel und Neustart und endet
  nach höchstens 2 Stunden von selbst. Im Dauertest ist er gesperrt.
- **Was mitgeschrieben wird:** Tasten und Fernbedienung (Regler höchstens eine Zeile je Sekunde) · MIDI-Eingang je
  Anschluss und Kanal, Thru an die DIN-Buchse, Takt (Clock) und Tempo · Noten der Begleitung (Zahl) · Seitenwechsel,
  Modus und was gerade läuft (Klangwelt-Start) · spielt/steht, Tonart, Pegel-Spitze · Ereignisse von Ton- und
  Seiten-Wächter (Ton stockte, JACK-Aussetzer, Bild stand) · Fehler im Pult und in der Brücke.
- **Wo man es liest:** Mischpult → **Probe-Bericht** (PAD dreimal) und Zentrale → MIDI-Weg → Probe; ab ZynSimple 11.65
  mit einer eigenen Zeile im Klartext, z. B. „✓ Barden Beats: Handpan-Noten kamen an: 212 auf Kanal 1 · Clock von
  „usb:tr-8s“: ja, 124 BPM · weitergegeben an DIN: 212 Noten · Ton: Seite spielt über JACK, 0 Lücken, Spitze −6 dB“.
- **Kostet nichts, wenn keine Probe läuft:** Die Brücke schaut dann nur alle 5 s nach der Marke – und nur, solange die
  Bühne vorne ist. Mit Probe zählt sie im Arbeitsspeicher; geschrieben wird allein in einem eigenen Faden (höchstens
  alle 2 s eine kleine Zeile). Läuft die Probe im Mischpult und die Bühne ist nicht vorne, schreibt Barden Beats nichts.
- Ohne die gemeinsame Bibliothek ab ZynSimple 11.61 erscheint die Zeile nicht, und alles ist wie in 1.26.

Technik: `imres-bruecke.py` (`/zyn/probe`, `probe_ereignis`, `_probe_faden`), `zyn.js` (Zeile im System-Menü, nur ihr
Text ändert sich). Test: `tests/probe_test.py` gegen die Bibliothek, wie sie am Gerät installiert ist
(`tests/zyngemeinsam_aktuell`, unveränderte Kopie aus ZynSimple 11.65).

## Neu in 1.26 – 👻 Geister grünlich · Fehlersuche für die Bühne: nichts bleibt hängen, nichts legt das Pult lahm

**Farbe**
- **Geister-Orchester fahl mintgrün statt hellblau** („niemals Blau“): Füllung 196, 238, 200 · Linie 208, 242, 210 ·
  Lichtschein der Empore 200, 240, 204 – Deckkraft und Leuchten wie bisher. Dazu das Aufblitzen des Paukers und der Schein
  der Geister-Gäste. Nur im Pult auf dem Gerät; die Webseite bleibt, wie sie ist.
- **Übrige blaue Bedien-Farben** der Webseite, die auf dem Gerät zu sehen sind (alte Ansicht / Beat-Builder, Klangwelten):
  Strophe im Ablauf grün, Schlaf-Uhr violett, Übergangs-Regler und Raumklang-Knopf gold. Motive im Bühnenbild
  (Nachthimmel, Meer, Kristalle, Kleidung der Figuren) bleiben, wie sie sind.

**Bedienung steht nicht mehr so lange**
- **Klangwelt starten:** die Seite forderte in einem einzigen Tastendruck alle Aufnahmen der Welt an (gemessen 324
  Anfragen) – die Bedienung stand dafür 0,9 s am PC, am Gerät deutlich länger (Dauertest: „EventSource.onmessage 1,9 s“).
  Jetzt gehen die Anfragen gestaffelt hinaus, die Teppiche zuerst; ein einzelnes Geräusch wartet nie. Tastendruck jetzt
  gut ein Fünftel der Zeit.
- **Menü öffnen** erzwingt kein sofortiges Layout der ganzen Seite mehr (halbe Zeit).
- **Verstecktes Spott-Duell der Webseite:** sein Zeitgeber erzwang auf der Bühne alle 2,6 s ein Layout der ganzen Seite,
  obwohl das Spiel dort nie zu sehen ist (Dauertest: Stillstand 3,3 s in `spott.js`) – er läuft auf dem Gerät nicht mehr.

**Nichts bleibt hängen**
- **Verlorenes Loslassen:** Kam das Loslassen einer Taste nicht an (Brücke startet neu, Tasten-Helfer kommt nicht durch,
  die Seite stand, Handy der Fernbedienung weg), blieben ALT, ein gehaltener Effekt (Stotter, Filter zu …) oder
  ADMIN + REC für immer „unten“. Jetzt meldet die Brücke bzw. der Tasten-Helfer „verloren“, und das Pult lässt alles
  Gehaltene los – ebenso nach jeder Neuverbindung zur Brücke.
- **Gehaltene Effekte** teilen sich einen Grundstand: doppeltes Drücken (Taste + Hotkey + Handy) oder zwei
  Filter-Effekte überlappend ließen den Filter nach dem Loslassen zu.
- **Tasten-Helfer:** schickt Ereignisse in einem eigenen Faden (das Abfragen der Tasten wartete sonst bis zu 1 s auf die
  Brücke), wiederholt nur, was sicher nicht ankam (nie doppelt auslösen), aufgestaute Tastendrücke verfallen.
  Stürzt ein Faden oder der ganze Helfer ab, startet er neu – vorher waren dann alle Tasten und LEDs tot.
  Eine beschädigte Tastenbelegung oder Hotkey-Datei führt zur Standard-Belegung statt zu toten Tasten.
- **Ereignis-Strom bewacht:** Die Brücke schickt alle 15 s ein Lebenszeichen; bleibt 50 s alles aus, verbindet sich die
  Seite neu (eine halb tote Verbindung merkte sie bisher nie – dann kam keine Taste mehr an).
- **Tastenlicht** wird nach einer Neuverbindung und alle ~10 s neu gesendet (nach einem Neustart der Brücke blieben die
  LEDs dunkel, bis sich etwas änderte).

**Fehler legen nichts lahm – und stehen im Protokoll**
- Jede Ausnahme im Pult (Ereignis-Handler, Zeitgeber, unbehandelte Zusagen) wird gefangen **und** ins Hänger-Protokoll
  geschrieben (⚠ „Fehler im Pult (läuft weiter)“ mit Ort) – bisher stand sie nur in der Konsole, die am Gerät niemand sieht.
- **Brücke:** keine Anfrage bringt sie aus dem Tritt (kaputte Eingaben, falsche Typen, fehlende Werkzeuge) – jede bekommt
  eine Antwort, Fehler stehen im Protokoll. Warteschlange für Verbindungen 128 statt 5 (bei einem Schwung Anfragen wurden
  Verbindungen abgewiesen – ein Tastendruck kam dann nicht an).
- **optionen.json:** jeder Wert wird beim Laden geprüft; ist die Datei kaputt oder leer, gilt die Sicherung
  `optionen.json.sicher` (wird bei jeder Änderung mitgeschrieben, beides erst ganz auf die Karte, dann getauscht).
  Beschädigte `ablauf.json` / `haenger.json` stören nicht mehr.

**Aufnahme**
- **Volle Karte / voller Stick:** unter 300 MB frei startet keine Aufnahme (mit Meldung); wird es während der Aufnahme
  knapp (unter 120 MB), wird sie sauber beendet und gespeichert.
- Endet die Aufnahme von selbst (Ton-Server neu gestartet, Stick gezogen), merkt das Pult es: Meldung im Bild, REC blinkt
  nicht weiter. Zwei Starts zugleich (Taste + Handy) ergeben genau eine Aufnahme. Einzelspuren: nimmt die Brücke die
  Pakete nicht ab, staut sich nichts mehr im Arbeitsspeicher.

**Nach einem Absturz**
- **Browser-Absturz beim Spielen:** Chromium startet wie bisher neu – und spielt jetzt **von selbst weiter** (gleiche
  Stimmung, gleicher Ort, gleiche Klangwelt), statt stumm zu bleiben, bis jemand eine Taste drückt. Nur in derselben
  Bühnen-Sitzung und kurz danach (3 min) – nicht nach einem Programmwechsel, nicht nach dem Einschalten, nicht nach STOP.
- **Ton-Wächter:** hält Chromium den Ton-Kontext an, wird er wieder angestoßen (steht im Protokoll).
- **Begleitung (Noten an den Synth):** ein kaputtes Noten-Ereignis beendete den Sende-Faden – danach keine Begleitung
  mehr bis zum Neustart, und ein schon gesendeter Ton bekam sein „aus“ nie (hängende Note). Jetzt kostet es nur sich selbst.
- **Update (bisheriger Weg ohne Bibliothek):** brach der Tausch ab, als die Git-Verwaltung schon in `seite.neu` lag,
  ging danach kein Update mehr („Imres-Ordner nicht gefunden“) – das repariert sich jetzt beim nächsten Aufruf.

**Tests** (`bash zynthian/tests/pruefen.sh`): neuer verschärfter Zufallstest auf den echten Seiten und Modi mit
gebremstem Prozessor (`zufall_test.py`: gehaltene Ebenen, verlorenes Loslassen, MIDI, Fernbedienung, Fingertipps;
keine Ausnahme, kein Stillstand, keine Sackgasse, nichts hängt, LEDs stimmig, kein Speicherleck), `robust_test.py`
(Brücke und Tasten-Helfer mit kaputten Dateien, kaputten Eingaben, gleichzeitigen Anfragen, voller Karte) und
`robust_web_test.py` (Fehler im Pult, Neuverbindung, Wiederanlauf, Geisterfarbe, kein Blau im Pult).
## Neu in 1.25 – Kein Browser-Rauswurf mehr direkt nach einem Neustart der Brücke

- Dauertest 9.12.: dreimal „Seite schwieg ? s“ – die Brücke (Webserver der Bühne) war neu angelaufen, und der
  Seiten-Wächter zählte die Stille ab dem Start der Bühne statt ab dem Start der Brücke. So warf er Chromium Sekunden
  nach dem Neustart hinaus, bevor die Seite sich neu melden konnte (einmal danach 170 s nicht bedienbar). Jetzt hat die
  Seite nach einem Brücken-Neustart dieselbe Anlaufzeit wie beim Start der Bühne.
- Die Meldung sagt jetzt, ob die Seite eine Zeit lang schwieg oder sich seit dem Start der Brücke nie gemeldet hat.
- Bricht die Brücke hart ab, stehen die Stapel aller Fäden in ihrem Protokoll; jeder Start der Brücke steht mit PID darin.
  Der Dauertest (ZynSimple 11.56) zählt Neustarts der Brücke und zeigt ihr Protokoll.

## Neu in 1.24 – Stockung nennt auch die auslösende Taste

- Stand die Bedienung über 1 s, während eine Taste oder ein Regler vom Gerät ankam („EventSource.onmessage“), steht jetzt
  dabei, **welches Ereignis** es war (z. B. „Ereignis: taste F2 kurz“). Im Dauertest vom 8.12. stand die Bedienung so
  zweimal fast 2 s, ohne dass man sah, welche Taste das auslöste. Nur fürs Protokoll – an der Bedienung ändert sich nichts.

## Neu in 1.23 – Auftritts-Modus vorerst abgeschaltet

- Er ging ständig aus Versehen an. Bis auf Weiteres tut Einschalten nichts (hier wie im Mischpult, DJ-Pult und in der
  Tekk-Maschine); ein schon eingeschalteter wird beim nächsten Nachsehen ausgeschaltet. Updates laufen wie ohne ihn.

## Neu in 1.22 – Stockungen nennen ihre Ursache

- Steht die Bedienung länger als 1 s, schreibt das Pult dazu, **woran es lag**: welches Programmteil wie lange lief –
  oder dass fast nichts lief und die Seite gewartet hat (Speicher, Grafik). Zu sehen im Hänger-Protokoll
  (☰ → Leistung) und im Dauertest-Bericht direkt am Ruckler. Zählt nicht als zusätzlicher Ruckler.
  - Anlass: im Dauertest vom 7.12. stand die Bedienung zweimal 5–6 s, während der Prozessor fast nichts zu tun hatte.

## Neu in 1.21 – 💾 Gelerntes mitnehmen

- **Gelerntes speichern und laden:** Am Handy unter Fernbedienung → Sätze → Gehört → „🎓 Gelernt“ die Stimme wählen,
  dann „💾 Gelerntes speichern“ (eine Datei) oder „📂 Gelerntes laden“.
  - Beim Laden kommen die Zuordnungen dazu („so hört die Bühne dich“), Schwellen und Vorsicht kommen aus der Datei.
  - Eine kaputte oder fremde Datei ändert nichts und wird gemeldet.
- **Auch auf der Webseite anlernen:** Am PC gibt es im Sprach-Feld jetzt „🎤 Stimme anlernen (ca. 12 min)“ –
  dieselben Wörter, Sätze und dieselbe Rechnung wie am Zynthian.
  - Die Datei passt in beide Richtungen: am PC angelernt → auf dem Zynthian laden, und umgekehrt.
- Die Störprobe zählt einen Satz nur noch einmal, auch wenn er einen Ort und Weiteres zugleich auslöst.

## Neu in 1.20 – 🎙 Die Bühne hört zu

- **Sprechen statt tippen:** Sätze wie „Wir schlagen das Lager auf“, „Würfelt Initiative“ oder „Ein Gewitter zieht auf,
  irgendwo heult ein Wolf“ schalten Ort, Wetter, Tageszeit, Geräusche und (im Bühnen-Pult) die Stimmung auf einmal.
  - Über **150 Überleitungen** sind eingebaut (Reise, Rast, Wetter, Kampf, Unheimliches, Stadt, Wasser, Tiefe, Magie, Abschied).
  - Jeder Ort, jedes Wetter und viele Geräusche verstehen deutlich mehr Wörter als vorher.
  - Lockere Sätze gehen auch: „Wir schlagen hier schnell unser Lager auf“.
- **REC halten = sprechen.** Beim Loslassen wird ausgewertet. Die Taste leuchtet grün, solange zugehört wird.
  - Die Aufnahme bleibt **ADMIN + REC 5 s**. REC kurz antippen tut nichts.
  - ALT + REC = Stille bleibt.
  - Im Beat-Builder bleibt REC die Live-Aufnahme.
- **Dauernd zuhören:** Sobald ein Mikro dran ist, hört die Bühne auch ohne Taste zu. Erkannt wird in einem eigenen,
  gedrosselten Programm auf einem Rechenkern. Es rechnet nur, wenn jemand spricht. Fällt es aus, läuft der Ton weiter.
  Ohne Internet.
  - Damit Gespräche am Tisch nicht ständig umschalten:
    - **Wechsel-Empfindlichkeit**
    - **Mindestabstand** zwischen Ortswechseln (früher kommt nur ein Vorschlag)
    - unsichere Orte erst beim **zweiten Hinweis**
  - Ein **einzelnes Wort** („…er liegt in Ketten…“) wechselt beim dauernden Zuhören nie sofort Ort oder Stimmung.
    Dafür braucht es einen zweiten Hinweis innerhalb von 15 s oder eine ganze Überleitung. Geräusche (Wolf, Tür) kommen sofort.
  - Musik am Mikro: Was in den letzten 3 s fast immer da war (Kick, Fläche), gilt als Ruhe. Ist das Tor 8 s am Stück
    offen, ist das keine Sprache: Es schließt wieder, und der Erkenner rechnet nicht mit.
  - Ist das ganze Gerät fast voll ausgelastet, pausiert das Erkennen (🎙 rot, „Last“), bis es wieder ruhiger ist.
  - **Mikro-Eingang wählbar:** ADMIN → 🎙 Zuhören → 🎤 Mikro-Eingang, SEL schaltet weiter
    (automatisch = der erste Eingang, sonst Eingang 1, 2 …).
  - Meldungen räumen sich selbst auf: „Last“ verschwindet nach 30 s Ruhe, „pausiert“ nach 10 min von selbst
    (oder sofort mit „neu versuchen“).
  - Startet die Brücke neu (Update, Absturz), hört die Bühne von selbst wieder zu – ohne die Seite neu zu laden.
    Ein Hör-Dienst der alten Brücke beendet sich selbst; es laufen nie zwei.
  - Wahlweise **„nur vorschlagen“**: Der Vorschlag erscheint oben, SEL übernimmt.
  - Per REC gesprochene Sätze wirken immer sofort. Geht das Loslassen verloren, endet das Halten nach 30 s von selbst.
  - Neue frei belegbare Tasten-Aktionen: 🎙 Zuhören an/aus, 💡 Vorschlag verwerfen, ➕ Jetzige Mischung als Satz.
- **Stimme anlernen (Einhör-Runde, ca. 12 min, unterbrechbar)** in vier Teilen:
  1. Raum messen
  2. ca. 80 Stichwörter je zweimal
  3. 30 Überleitungen
  4. Störprobe: eine Minute frei erzählen

  Danach versteht die Bühne deine Aussprache, kennt deine Lautstärke und ist bei Wörtern vorsichtiger, die beim freien
  Erzählen fälschlich ausgelöst haben. Das Profil wird nur übernommen, wenn es besser ist. Vier Stimmen sind möglich.
  Zuordnungen entstehen nur, wo der Erkenner ein Wort wirklich nicht schafft. Füll- und Alltagswörter sowie alles,
  was beim freien Erzählen fiel, werden nie zugeordnet. Eine eigene Wort-Schwelle senkt die Grenze höchstens um 0,1.
  Zusätzlich lernt sie nebenbei: Wählst du kurz nach einem falsch verstandenen Stichwort (nicht nach einer ganzen
  Überleitung) von Hand einen anderen Ort, merkt sie sich das ab dem zweiten Mal. Am Handy unter „Gehört → Gelernt“
  lässt sich jede Zuordnung wieder vergessen.
- **Eigene Sätze:**
  - am Gerät: MENU → 🎙 Zuhören → **„Jetzige Mischung als Satz“**, dann den Satz zweimal sagen
  - am Handy (Fernbedienung, Bereich „🎙 Sätze & Gehört“) und in der Zentrale (**🎙 Sätze & Stimme**): eintippen,
    Aktionen wählen, testen, löschen (rückgängig möglich)
  - Dort steht auch, was die Bühne zuletzt gehört hat, mit „daraus Satz machen“.
- **Einmal einrichten:** MENU → 🎙 Zuhören → „⬇ Zuhören einrichten“ (≈ 60 MB, braucht einmal Internet, mit Fortschritt).
  Per SSH: `imres-modus sprache-einrichten`. `imres-modus pruefen` zeigt den Stand unter „Zuhören“.
- 🎙 in der Leiste oben:
  - grün = hört gerade
  - matt = bereit
  - rot = Problem (antippen öffnet das Menü)
- Regler: „halten + drehen“ kann **🎙 Empfindlichkeit** und **🎙 Abstand Ortswechsel** auf jeden Regler legen.
  Drücken = Grundwert (50 % / 20 s).
- **Fehler behoben:** „Es regnet“ bei schon laufendem Regen schaltete ihn in den Klangwelten aus.
- Auftritts-Modus: Zuhören läuft weiter, Einrichten und Einhör-Runde sind gesperrt, Gelerntes wird erst danach gespeichert.
  Im Dauertest wird nichts ausgeführt, nur mitgeschrieben.
- Tests:
  - `tests/hoeren_test.py`, `sprache_bruecke_test.py`, `sprach_profil_test.py`, `sprache_einrichten_test.py`
  - `sprache_daten_test.js`, `sprache_auswerten_test.js`
  - `sprache_web_test.py`: echte Klangwelten- und Pult-Seite, Handy, Einhör-Runde

## Neu in 1.19 – 🖼 Eingefrorenes Bild repariert sich selbst

- **Fehler (06.12.):** In den Klangwelten stand plötzlich das Bild. Musik, Tasten und Regler liefen weiter, aber nichts
  wurde mehr neu gezeichnet. Dann rechnet die Seite noch, nur der Grafik-Teil von Chromium zeichnet nicht mehr.
- **Jetzt:** Die Seite fragt jede Sekunde ein neues Bild an. Kommt 5 s lang keins, obwohl die Seite selbst läuft,
  startet die Brücke nur den Grafik-Teil neu. Das Bild ist nach etwa einer Sekunde wieder da, und die Musik spielt
  weiter. Hilft das dreimal in 10 Minuten nicht, startet der ganze Browser neu.
- Jeder Fall steht als „bild“ im Hänger-Protokoll und kommt mit der Diagnose mit.

## Neu in 1.18 – ⏺ Aufnahme nur mit ADMIN + REC

- **Eine Aufnahme startet oder stoppt nur noch, wenn ADMIN und REC zusammen 5 Sekunden gehalten werden.** ADMIN ist
  die Taste oben links (Aufdruck „OPT / ADMIN“, sonst MENU). Das gilt in allen Programmen gleich.
  - Die Reihenfolge ist egal. ADMIN öffnet danach kein Menü.
  - REC allein nimmt nie auf. Beim Loslassen steht dann „Aufnahme: ADMIN + REC 5 s halten“.
- Der Aufnahme-Knopf im Bild (Pult-Leiste, System-Menü) bleibt wie bisher: 5 s gedrückt halten.

## Neu in 1.17 – 🔤 Texte überlappen nicht mehr

- **Menü (MENU, Optionen, System):** der Grund ist jetzt fast undurchsichtig und die Kacheln haben eine feste Farbe –
  vorher schien das Pult durch, und seine Texte (Regler, Pegel) standen hinter den Menü-Texten.
- **Regler-Spalte rechts:** lange Werte und „drücken: stumm · lang: Solo“ liefen rechts aus dem Bild – jetzt enden sie
  mit „…“, die Spalte bleibt 176 px breit. Auch die Kopfzeile „⟲ Bank … drücken+drehen ⇄“ kürzt sich.
- **MIDI-Weg:** die Legende unten („geht weiter (Thru)“, „spielt mit“, „Takt“) wird gemessen gesetzt, die Einträge
  berühren sich nicht mehr.

Für Entwickler: `IMRES_LESBAR=bericht.json python3 zynthian/tests/menue_test.py` prüft im Zufallstest jedes Bild im echten
Chrome auf Text über Text, abgeschnittenen Text und Text außerhalb von 800 × 480 (`IMRES_LESBAR_BILDER=ordner` speichert
je Fund ein Bildschirmfoto).

## Neu in 1.16 – 🎞 Bühnenbild rechnet deutlich weniger · Ruhebild ohne Musik nur noch 5 Bilder/s

Im Bühnenbild (Ruhebild und Bild hinter dem Pult) liefen 120–170 Animationen gleichzeitig. Chrome brauchte dafür am PC
60–90 % CPU, auf dem Pi nahm das den Ton-Programmen Rechenzeit. Was sich geändert hat – das Bild sieht gleich aus:
- **Unsichtbares steht still.** Gut 120 der Animationen gehörten zu ausgeblendeten Kulissen (55 Sterne, 16 Glühwürmchen,
  Funken, Wellen, Möwen …) oder verdeckten Geistern. Der Bildtakt bewegt nur noch, was man sieht; der Rest läuft weiter,
  sobald er zu sehen ist (spätestens nach 0,4 s, bei einem Kulissenwechsel sofort). Auch das verdeckte Bühnenbild hinter dem
  Pult steht jetzt still.
- **Einmal Stile rechnen statt 150-mal.** Der Bildtakt las und schrieb je Animation abwechselnd – jede erzwang eine eigene
  Stil-Neuberechnung. Jetzt wird erst alles gelesen, dann alles geschrieben.
- **Keine leeren Bilder mehr.** Der Bildtakt fordert nur noch ein Bild an, wenn sich etwas bewegt. Neue Animationen (die
  aufsteigenden Noten) werden schon vor ihrem ersten Bild übernommen – vorher liefen sie kurz frei, aus 15 wurden 20 Bilder/s.
- **Langsame Schleifen** (Lichtkegel, Glut, Rauch, Sterne, Wolken, Nebel: 5-mal pro Sekunde; Geister und Publikum wiegen,
  Bäume im Wind, Wellen: 7,5-mal) rücken mit vollem Zeitschritt vor – gleich schnell, Schritte unter 2 Pixel. Läuft keine
  Musik, bewegen sich nur noch Glut und Rauch an Ezekiel: dann entstehen 5 statt 15 Bilder pro Sekunde.
- **Geister-Orchester:** die Deckkraft 0,75 der ganzen Geister-Ebene steckt jetzt in ihren Farben – Chromium muss die Ebene
  nicht mehr in jedem Bild als Zwischenbild zusammensetzen (ein Fünftel weniger Zeit fürs Zusammensetzen). Unterschied nur, wo
  Linie und Füllung eines Geists sich decken (≤ 0,02 Deckkraft) – nicht zu sehen.
- Die Tafel im Ruhebild (Titel, Quellen) wird nur neu geschrieben, wenn sich etwas ändert, nicht mehr jede Sekunde.
- Sprungfreiheit aus 1.14 bleibt: nach einem Hänger rückt nichts mehr als 250 ms vor.
- Gemessen am PC (Chrome 800 × 480, CPU aller Chrome-Prozesse, 100 % = ein Kern, je zwei Läufe abwechselnd alt/neu;
  darin stecken ~30 % für den Ton und das Pult selbst): **Ruhebild mit Musik 80 → 47 %** (Bilder/s 21 → 15, Stil-Neuberechnung
  178 → 21 ms/s, Skript 562 → 128 ms/s), **Bild hinter dem Pult 84 → 55 %**, **Ruhebild ohne Musik 34 → 24 %** (Bilder/s
  16 → 5), Pult mit Musik 38 → 34 %, Menü 34 → 32 %, Klangwelten und Beat-Builder unverändert (dort lief nichts davon).
  Der Anteil des Bühnenbilds selbst sinkt damit um rund 70 %. Mit 4-fach gebremstem Prozessor (wie ein langsamer Pi):
  Hauptfaden im Ruhebild 1,6 s → 0,5 s je Sekunde, er kommt also wieder hinterher.
- Wer noch mehr Luft will: MENU → Einstellungen → 🎞 Bewegung im Bild: 12 (spart im Bühnenbild noch etwa ein Fünftel).
- Neuer Pflicht-Test `tests/bild_budget_test.py` (läuft in `pruefen.sh` und in der GitHub-Action, wenn Playwright da ist):
  höchstens 70 bewegte Animationen je Takt im Ruhebild, Unsichtbares steht, höchstens 6 Paint-lastige (filter & Co.)
  gleichzeitig und keine davon endlos, höchstens Bildtakt + 3 Bilder/s, Sprungfreiheit nach 1,5 s Hänger, Pult und Ruhebild
  ohne Musik fast ohne Bewegung. Die Action läuft jetzt auch, wenn sich `lautenwerk.js` oder `index.html` ändert.
- Messwerkzeug je Ansicht: `tests/ansichten_messen.py` (CPU, Bilder/s, Stil/Layout/Malen/Skript, Animationen, Speicher;
  mit `DROSSEL=4` gebremst, Vorher/nachher-Vergleich über eine zweite Brücke – steht im Kopf der Datei).

## Neu in 1.15 – ☀ Das Bild bleibt für immer an

Nach längerer Zeit ohne Eingabe konnte das Bild schwarz werden. Die Hauptursache lag im Mischpult (das Energiesparen des
Zynthian, ab Werk nach 10 Minuten: Bildschirm, Hintergrundlicht und Prozessor herunter) – das stellt ZynSimple ab 11.03
ab. In Barden Beats schaltet `kiosk.sh` wie bisher Bildschirmschoner und DPMS aus (`xset s off -dpms s noblank`) und
jetzt zusätzlich das **Hintergrundlicht an**, falls es aus dem Mischpult heraus aus geblieben ist. Die ZynSimple-Wache
prüft jede Minute nach und schreibt eine Zeile `BILD …` ins Protokoll, falls etwas das Bild ausgeschaltet hatte. Das
Bühnenbild endet nur durch eine Eingabe; der Einschlaf-Timer (💤) macht nur den Ton leiser, nie das Bild aus.
Test: `zynthian/tests/bild_an_test.py`.

## Neu in 1.14 – 🌄 Ruhebild ohne Sprünge geprüft · Klangwelten-Bänder springen nach Hängern nicht mehr

Im Mischpult (ZynSimple 11.02) sprang die Ente im Ruhebild zentimeterweit: sie lief streng nach der Uhr, und der X-Server
stand immer wieder 2 s. Hier wurde dasselbe gemessen (Chrome 800 × 480, zwei künstliche Hänger von je 2 s):
- **Bühnenbild (nach 10 s):** nicht betroffen. ~15 Bilder/s, je Bild bewegt sich ein Element im Mittel 1,4 px, p95 1,3 px –
  auch direkt nach den Hängern (der Bildtakt rückt danach höchstens 250 ms vor). Einzige „Sprünge“: die Rauchwolke, die
  unsichtbar (Deckkraft 0) von vorn anfängt.
- **Klangwelten-Ruhebild:** die Lichtbänder liefen nach der Uhr – nach einem Hänger hätte ein lautes Band bis zu ~70 px
  gesprungen. Jetzt läuft ihre Zeit mit dem gedeckelten Bildschritt (≤ 0,1 s je Bild) wie schon die Teilchen. Gemessen:
  Pixeländerung je Bild p95 0,64 → 0,30, direkt nach einem Hänger 0,66 → 0,30 (also keine Spitze mehr).
- Messwerkzeug: `zynthian/tests/ruhebild_messen.py` (kein Pflicht-Test, wie `leistung_messen.py`).

## Neu in 1.13 – ☰ Hotkeys gelten auch in Menüs

Ist ein Menü offen – das Menü (MENU), eine Unterliste (Modus, Optionen, Einstellungen, Belegung …), das System-Menü (BACK 3 s), der MIDI-Weg oder der Bühnen-Check –, bleibt der Beat in der Hand: **Alles, was nicht dem Menü gehört, wirkt wie auf der zuletzt benutzten Seite bzw. im Modus darunter** (Bühnen-Pult, Klangwelten, Beat-Builder). Das Menü bleibt dabei offen.

| Im Menü | gehört … | was es tut |
|---|---|---|
| ▲ ▼ ◀ ▶ | dem Menü | Auswahl bewegen; ◀ ▶ ändern den Wert einer Zeile |
| SEL | dem Menü | antippen |
| **Regler 1** | dem Menü | drehen = blättern, drücken = SEL (ein Schieberegler: SEL, dann Regler 1 stellt ihn, SEL = fertig) |
| BACK | dem Menü | kurz = zurück/schließen · 3 s = System-Menü · 10 s = Notausgang (unverändert) |
| MENU | dem Menü | kurz = schließen · lang = Menü (wie bisher) |
| F1–F4, ALT + F1–F4 | der Seite | Kacheln wie im letzten Modus (im Menü kein Favorit per 1,5 s halten) |
| PLAY, STOP (lang: Panik), TEMPO, PAD | der Seite | wie im letzten Modus |
| REC | der Seite | **gehalten = 🎙 sprechen** (seit 1.20); Aufnahme nur **ADMIN + REC 5 s** (Fortschritt steht oben im Tasten-Echo) |
| MIXER | der Seite | Reglerbänke A → B → FX … |
| Regler 2–4 | der Seite | drehen, drücken (Grundwert), gedrückt drehen (umbelegen), ALT + drücken (Regler-Loop) |
| ALT | der Seite | zweite Belegung wie immer |

- **Fenster- und Seiten-Tasten tun im Menü nichts**, damit nichts versehentlich wechselt: alles, was auf CTRL/ZS3/PAD … als nächste/vorige Seite, Mischpult, Spuren, Drumpad, MIDI-Weg oder Bühnen-Check liegt (Grundbelegung: CTRL = Mischpult, ZS3 = Spuren, ALT + PAD = Drumpad). In den Klangwelten ohne Pult ist das TEMPO (Modus). Ihre LEDs glimmen im Menü nur wie Glut.
- **Bühnen-Check:** dort bleiben PLAY (= nochmal prüfen) und F1/F2 (= Testnote klingt/klingt nicht) Antworten der Prüfung; alles andere wirkt auch dort auf der Seite.
- **F1–F4 wählen im Menü keine Einträge mehr** (die kleinen F-Schilder sind weg) – auch nicht in „Modus“ und im Modus-Menü: dort spielen sie jetzt die Kacheln. Den Modus wählt man mit Pfeilen/Regler 1 + SEL.
- **Licht im Menü:** Pfeile und MENU gold, SEL warmweiß, BACK kupfer; Kacheln, PLAY, STOP, TEMPO, REC, MIXER und ALT leuchten wie auf der Seite darunter (leere Kacheln aus), Fenster-Tasten glimmen.
- **Tasten-Echo:** Oben über dem Menü erscheint gut 1 s ein kleines Feld in der Farbe der Taste mit dem, was sie ausgelöst hat („F1 · 🎵 Eins“, „PLAY · ▶ Musik an/aus“, „Regler 3 · 🌲 Hintergrund · −7,6 dB“). Tasten ohne Wirkung zeigen nichts. Abschaltbar: MENU → 🛠 Einstellungen → „Tasten-Echo im Menü“.
- **Regler im Menü:** Bisher blätterte jeder Regler und Regler 4 änderte Werte; jetzt blättert nur Regler 1, Werte ändern ◀ ▶. **MIDI-Weg:** Regler 1 / ▲ ▼ wählt, ◀ ▶ ändert, SEL oder Regler 1 drücken schaltet weiter (Regler 2 gehört jetzt wieder der Seite).
- Dieselbe Regel baut ZynSimple als `menue_durchreichen` in `zyngemeinsam.tasten`; Barden Beats wertet seine Tasten in `zyn.js` aus und hat sie dort mit gleicher Bedeutung (`MENUE_TASTEN`, `menueDurchreichen()`, `fensterTaste()`).
- Test: `tests/menue_test.py` (echter Chrome, kleine nachgestellte Bühne): F1, PLAY und Regler 3 im Menü, Pfeile/Regler 1/SEL/BACK, MENU kurz und lang, Fenster-Tasten, LEDs, Zufallstest mit je 3000 Eingaben im Pult und im Beat-Builder. In der GitHub-Action holt `tests/pruefen.sh` dafür Playwright (Chrome ist dort schon da), sodass auch `bild_test.py` dort läuft.

## Neu in 1.12 – 🩺 Seiten-Wächter: kein Hängenbleiben bei „Da ist etwas schiefgelaufen“

Stürzt in Chromium nur der Teil ab, der die Seite zeichnet, bleibt der Browser offen und zeigt „Da ist etwas schiefgelaufen“ – bisher blieb die Bühne dann einfach so stehen. Jetzt passt die Brücke auf: Die Seite meldet sich alle paar Sekunden bei ihr. Schweigt sie länger als 40 s, obwohl die Bühne vorne ist, beendet die Brücke Chromium, und die Kiosk-Schleife startet es sofort neu (nach dem Start der Bühne hat die Seite 60 s Zeit zum Laden, höchstens alle 90 s ein Neustart). Jeder Neustart steht im Hänger-Protokoll. `/zyn/status` nennt dazu `seite_alter` (seit wann die Seite schweigt) und `seite_neustarts` – darauf schaut auch der Dauertest von ZynSimple.

## Neu in 1.11 – 🔗 gemeinsame Bibliothek: MIDI-Weg · „Was spielt gerade“-Leiste · Bühnen-Check · Auftritts-Modus · REC 5 s halten

Barden Beats nutzt jetzt **zyngemeinsam** (API 2), die gemeinsame Bibliothek aller Zynthian-Apps (kommt mit ZynSimple ab 10.88). Was dort repariert wird, wirkt sofort auch hier. Eine **Ersatzkopie** liegt im Ordner `zynthian/zyngemeinsam_ersatz/` (mit `VERSION`); geladen wird immer die neuere der beiden (`zg_laden.laden(mindest_api=2, …)`). Fehlt beides oder ist es zu alt, läuft alles wie in 1.10 weiter (Rückfall) – im Protokoll der Brücke steht beim Start, welcher Weg gilt.

**🔀 MIDI-Weg – ein Bild, eine Einstellung für alle Programme** (MENU → 🔀 MIDI-Weg, oder oben in der Leiste auf „Takt“ bzw. „Handpan → Streichfett“ tippen)
- Geräte links (Handpan, Keytar, BeatStep Pro, TR-8S), Ziele rechts (Streichfett am DIN-Ausgang, Zynthian), Barden Beats in der Mitte. Linien: **Glut = geht weiter (Thru)**, **Violett = spielt mit**, **Gelb = Takt**; gestrichelt = aus. Jedes Gerät hat ein Lämpchen (grün = eben gespielt, gold = vor Kurzem, dunkel = still) mit der letzten Note.
- **Regler 1 / ▲ ▼** wählt (goldener Rahmen), **Regler 2 / ◀ ▶** ändert, **SEL oder Antippen** schaltet weiter, **BACK** zurück. Unten zusätzlich „Takt-Gerät“ und „Thru: Kanal rein“.
- Gespeichert wird sofort in `/zynthian/zynthian-my-data/midi-weg.json` – dieselbe Datei lesen Mischpult, DJ-Pult, Tekk-Maschine, Bard Hero und die Zentrale. Die alten Werte aus `optionen.json` (`thruKanalEin/Aus`) hat die Bibliothek beim ersten Start übernommen.
- **MIDI-Thru und seine Kanäle** kommen jetzt aus `midiweg.thru("din","din")`, **der MIDI-Takt** aus `midiweg.takt()` (extern = Slave · App führt = Master · aus). Die Zeilen unter MENU → 🎚 Optionen zeigen dieselben Werte; Thru-Kanäle dort umgestellt landen ebenfalls im MIDI-Weg.
- **Die Takt-Quelle wird nur noch im MIDI-Weg umgestellt** (oder in der Zentrale) – **ALT + TEMPO schaltet sie nicht mehr um** (live lief sonst die Band auseinander). ALT + TEMPO ist jetzt 🎲 Neu besetzen. Auch keine eigene Taste, kein Hotkey und nicht die Handy-Fernbedienung stellen sie um (dort nur Anzeige). Ohne Bibliothek: nur MENU → 🎚 Optionen → „MIDI-Takt“.

**📊 „Was spielt gerade“-Leiste** (oben, 52 px – dieselbe in jeder App): ▶/■ · Tempo · Takt-Quelle als Wort und Farbe („TR-8S · Takt kommt“ grün, „TR-8S? · kein Takt!“ rot, „App führt“ gold) · Handpan → Streichfett mit zwei Lämpchen · Tonart · Ton-Pegel („KEIN TON“ groß und rot, wenn er fehlt) · CPU/°C · 🔒 Auftritts-Modus · ••• = Menü. Antippen: Takt/MIDI → MIDI-Weg, Schloss/Ton/Last → Bühnen-Check. Abschaltbar: MENU → 🛠 Einstellungen → „Was spielt gerade“-Leiste. Im Ruhebild ist sie aus. Nur geänderte Felder werden neu gezeichnet.

**✅ Bühnen-Check – ein Tipp prüft die ganze Kette** (MENU → ✅ Bühnen-Check, oder Schloss in der Leiste antippen; startet sofort)
- Neun Karten: Handpan kommt an (schlag sie an – ihr Kanal wird dabei erkannt) · Testnote C3 an den Streichfett-Kanal (**F1 = klingt, F2 = nicht**) · Takt der TR-8S 3 s gezählt · Ton raus · Eingang · USB-Geräte · Rechner (CPU, °C, Strom) · Speicher (Stunden Mitschnitt) · Updates gesperrt.
- Oben das **Urteil groß** (grün „Bereit“ / rot „Noch nicht bereit“), unten **ein Satz „Was tun“**. **PLAY = nochmal**, BACK = zurück. Nicht beantwortet nach 20 s = gelb, sperrt nichts. Die Testnote geht nur raus, wenn die DIN-Buchse offen ist (nie ins Leere). Ergebnis im Protokoll der Brücke und in `buehnen-check.log`. Am Ende schaltet er den Auftritts-Modus ein.
- Ohne Bibliothek gibt es weiter den bisherigen Auftritts-Check.

**🎤 Auftritts-Modus statt „Bühnen-Sperre“** – ein Begriff für alle Programme (Datei `/zynthian/zynthian-my-data/auftritt-modus`, übersteht Neustarts)
- Einschalten: MENU → „🎤 Auftritts-Modus“, im Mischpult (⇄ Apps) oder am Ende des Bühnen-Checks. Dann: keine Updates, kein Neustart/Ausschalten, kein Moduswechsel, keine Optionen und Einstellungen aus Versehen – Musik, Looper, Mischer und alle Kacheln gehen normal.
- **Ausschalten: MENU → ganz oben „Auftritts-Modus ist an – ausschalten“** (ein Tipp). **MENU 3 s halten tut nichts mehr** (früher entsperren).

**Tasten nach der Grund-Karte der Bibliothek** (`tasten-grund.json`)

| Taste | neu | vorher |
|---|---|---|
| **REC** | 🎙 **gehalten: sprechen** (seit 1.20) · ⏺ Aufnahme nur mit ADMIN + REC 5 s | 🤫 Stille |
| ALT + REC | 🤫 **Stille** (Klangwelten: zufällige Szene) | ⏺ Aufnahme |
| **BACK 3 s** | ⚙ System-Menü (10 s: Notausgang ins Mischpult) | MENU lang |
| MENU lang | Menü (wie kurz) | System bzw. Sperre |
| ALT + TEMPO | 🎲 Neu besetzen | MIDI-Takt umschalten |

- **REC startet oder stoppt eine Aufnahme nur, wenn die Taste 5 s gehalten wird** – ein einfacher Druck nie. Beim Halten steht unten „weiter halten → Aufnahme starten/stoppen (3 s)“ mit Balken, die REC-LED füllt sich von matt zu hellem Rot. Loslassen oder eine andere Taste bricht ab, ohne dass etwas passiert. Während der Aufnahme pulsiert REC rot.
- Dasselbe für Touch und Handy: der REC-Knopf unten im Pult, die Kachel „💾 Session aufnehmen“ (Reiter 🔁 Live), „⏺ Aufnahme starten“ im System-Menü und der Aufnahme-Knopf der Fernbedienung brauchen **5 s gedrückt halten** (mit Fortschrittsbalken). Ein eigener Hotkey „Aufnahme“ (Zentrale → Tasten) ebenso.
- Eigene Belegungen wurden einmalig umgestellt (REC ↔ ALT + REC getauscht, falls noch wie früher); eine Taste mit „MIDI-Takt umschalten“ ist jetzt frei. STOP bleibt „alles aus“ (STOP lang = Panik), PAD/CTRL/ZS3/MIXER und F1–F4 behalten ihre Barden-Beats-Bedeutung (Kacheln, Mischer, Spuren, Reglerbank) – das sind die bewussten Ausnahmen von der Grund-Karte.

**Unter der Haube**
- **DIN-Buchse:** gelesen von `zyngemeinsam.midi.DinLeser` (ein Leser für alle Programme: richtige Geschwindigkeit, wartet, solange ttymidi die Buchse hat, Running Status, Thru mit Kanal-Umschreiben, „Note aus“ folgt „Note an“, Wiederöffnen). Die Lämpchen im MIDI-Weg kommen über `midiweg.aktivitaet` / `gesendet` – so sehen auch Zentrale und andere Programme, was ankommt. Ohne Bibliothek liest die Brücke wie bisher selbst (`imres_midi.DinBuchse`).
- **Tasten:** `imres-tasten.py` startet den Tasten-Helfer der Bibliothek (`python3 -m zyngemeinsam.tasten --name imres --dienst imres-buehne`, er setzt auch die LEDs und kennt den Notausgang) und übersetzt seine Meldungen mit Tastenbelegung und Hotkeys wie bisher. Rückfall: eigene Abfrage über libzyncore.
- **Update:** `imres-modus aktualisieren` nimmt den Git-Weg der Bibliothek (`update.GitWeg(seite, "gansklebrig/Imres-tales-Public", "main")`, Helfer `imres_update.py`): neue Fassung daneben, erst vollständig tauschen, alte als `seite.alt-<Datum>` (mit automatischem Aufräumen nur die letzte, sonst die letzten 5), halber Tausch repariert sich, Platz wird geprüft, **im Auftritts-Modus kein Update**. Rückfall: der bisherige Weg.
- **Bluetooth:** über `python3 -m zyngemeinsam.bluetooth` (gleiche Befehle und Antworten wie ZynSimples `bluetooth.py`, das ohne Bibliothek weiter benutzt wird).
- Neue Endpunkte der Brücke (Port 8790): `GET /zyn/midiweg` (bild_daten + zeilen) · `POST /zyn/midiweg {was: "weiter", schluessel, zurueck}` · `GET /zyn/check` (mit `buehne`) · `POST /zyn/check {was: "start" | "antwort", klingt}` · `GET /zyn/zustand` (Felder der Leiste) · `POST /zyn/melden {werte: {spielt, tempo, tonart, pegel}}` · `GET/POST /zyn/auftritt`. Während des Dauertests ändern die POSTs nichts.
- Tests: `tests/gemeinsam_test.py` (Endpunkte, Rückfall ohne Bibliothek, ALT + TEMPO, REC 4,9 s / 5 s, Tasten-Helfer, DinLeser, Git-Update) und `tests/bild_test.py` (Oberfläche im echten Chrome, wenn Playwright da ist).

---

## Neu in 1.10 – 🎹 MIDI-Kanäle frei wählbar

Alle MIDI-Kanäle stehen jetzt in **einer** Liste: **MENU → 🎚 Optionen → 🎹 MIDI-Kanäle** (ganz unten, unter den DIN-Zeilen). Jede Zeile: **SEL / Antippen = nächster Kanal, ◀ ▶ oder Drehregler = vor und zurück**. Gespeichert wird sofort.

| Zeile | Werte | wofür |
|---|---|---|
| 🪘 Handpan-Kanal | alle · 1–16 | auf diesem Kanal hört „Handpan führt die Band“ zu („alle“ = alles außer Steuer- und Kick-Kanal). Im Handpan-Menü weiter auch per Anschlagen lernen. |
| 🔁 MIDI-Thru: Kanal rein | alle · 1–16 | nur dieser Kanal geht vom DIN-Eingang (und von USB-Geräten) zum DIN-Ausgang |
| 🔁 MIDI-Thru: Kanal raus | wie gekommen · 1–16 | beim Weiterleiten auf diesen Kanal umschreiben – z. B. **Handpan Kanal 1 → Streichfett Kanal 5**, ohne am Streichfett etwas umzustellen |
| 🎛 Steuer-Kanal | alle · 1–16 | Noten 36–43 → F1–F4, CC 20–23 → Regler, CC 119 |
| 🥁 Kick-Kanal | 1–16 | Bassdrum der Drum-Machine für „Pumpen auf die Bassdrum“ |
| 🎹 Begleitung: Fläche / Bass / Glocken / Bordun | je 1–16 (Standard 1 · 2 · 3 · 4) | auf welchen Kanälen die Synth-Begleitung nach außen spielt |
| 🎻 Mitspieler als MIDI | 1–16 | Kanal der Noten, die der Mitspieler (Eingänge) an den Zynthian schickt |

- **Im Handpan-Menü** stehen direkt unter „🔁 MIDI-Thru“ auch „Kanal rein“ und „Kanal raus“, im **Begleitungs-Menü** die vier Begleitungs-Kanäle. Auch auf der Fernbedienung (Handy) unter Optionen.
- Die Thru-Zeile zeigt die Kanäle mit: „🔁 MIDI-Thru: **an · Kanal 1 → 5 · zuletzt weitergeleitet vor 2 s**“ („nur Kanal 3“, wenn nur gefiltert wird).
- Umgeschrieben wird in der Brücke, in derselben Sperre, unter der auch Clock und USB-Noten hinausgehen – nichts läuft ineinander. Noten auf anderen Kanälen hört die Bühne trotzdem (nur weitergeleitet werden sie nicht).
- **Nichts bleibt hängen:** Beim Umstellen von MIDI-Thru oder seiner Kanäle schickt die Brücke „Haltepedal los“ und „All Notes Off“ auf allen 16 Kanälen zum DIN-Ausgang (nur wenn die Buchse offen ist), beim Umstellen der Begleitungs-Kanäle gehen die Begleit-Noten aus.
- Standard wie bisher: Thru „alle → wie gekommen“, Begleitung 1–4, Steuer-Kanal 16, Kick-Kanal 10. Ungültige Werte (z. B. 17) nimmt die Brücke nicht an. Stand als JSON: `http://<IP>:8790/zyn/din` (`kanal_ein`, `kanal_aus`, `gefiltert_n`).

---

## Neu in 1.8 – 🎹 DIN-MIDI kommt an · 🔁 MIDI-Thru · 🪘 Handpan führt von Anfang an

**Was schiefging:** Die Neotone hing per DIN-Kabel am MIDI-Eingang des Zynthian, aber in Barden Beats kam nichts an, und zum Streichfett ging nichts weiter. Grund: Die DIN-Buchse des Zynthian V5 ist eine serielle Schnittstelle (`/dev/ttyAMA0`). Ins MIDI-System kommt sie nur über „ttymidi“, und das gehört zur Zynthian-Oberfläche – solange Barden Beats vorne ist, läuft es nicht. Die Bühne hörte bis 1.7 nur das MIDI-System ab (USB-Geräte), die DIN-Buchse also gar nicht.

- **DIN-Eingang direkt:** Hat das MIDI-System die Buchse nicht, öffnet die Brücke `/dev/ttyAMA0` jetzt selbst (wie die Tekk-Maschine) – nur solange die Bühne läuft, danach wird sie wieder freigegeben. Was dort ankommt, wirkt genau wie USB-MIDI: „Handpan führt die Band“, MIDI-Takt (Slave), Noten 36–43 → F1–F4, CC 20–23 → Regler, Programmwechsel, CC 119.
- **🔁 MIDI-Thru (Standard an):** Alles, was am DIN-Eingang ankommt (Noten, Regler, Programmwechsel, Pitch Bend), geht sofort unverändert zum DIN-Ausgang – also Handpan → Streichfett, ohne Umweg. Noten von USB-Geräten (z. B. Handpan per USB) gehen ebenfalls zum DIN-Ausgang. Clock und SysEx werden **nicht** durchgereicht. Ist die Bühne MIDI-Master, geht ihre Clock jetzt auch aus der DIN-Buchse. Schalter: **MENU → 🎚 Optionen → 🔁 MIDI-Thru** (oder im Handpan-Menü).
- **🪘 Handpan führt die Band ist jetzt von Anfang an an** (Kanal „alle“ außer Steuer- und Kick-Kanal, Tonart folgt, Energie folgt, Mitspielen aus). Gespeicherte Einstellungen wurden einmalig so umgestellt.
- **Vor dem Auftritt in 2 Sekunden prüfen:** Im Handpan-Menü und unter **MENU → 🎚 Optionen** (ganz unten) stehen zwei Zeilen, die sich jede Sekunde auffrischen:
  - „🎹 DIN-Eingang: **direkt · zuletzt: Note D3 vor 2 s**“ – einen Ton auf der Handpan anschlagen, die Zeile muss springen. „noch nichts angekommen“ = Kabel prüfen (MIDI OUT der Handpan → MIDI IN des Zynthian). „belegt“ = ein anderes Programm hat die Buchse. „über ALSA (ttymidi)“ = das MIDI-System hat sie, die Bühne hört sie dann darüber mit (MIDI-Thru macht dann die Bühne nicht).
  - „🔁 MIDI-Thru: **an · zuletzt weitergeleitet vor 2 s**“ – dann muss der Streichfett klingen; sonst Kabel MIDI OUT des Zynthian → MIDI IN des Streichfett und dessen Empfangskanal prüfen.
- Für Technik-Neugierige: Stand als JSON unter `http://<IP>:8790/zyn/din`. Baudrate: 38400, wenn in `/boot/firmware/config.txt` „midi-uart“ steht (das Overlay macht daraus 31250), sonst direkt 31250. Neuer Test `tests/din_test.py` (Byte-Leser, Thru, nichts doppelt oder ineinander, Buchse wird geschlossen).

---

## Neu in 1.7 – 🎧 Bluetooth: Musik zusätzlich an eine Box oder Anlage

- **MENU → 🛠 Einstellungen → 🎧 Bluetooth** (auch im System-Menü, BACK 3 s halten). Die Musik geht **zusätzlich** an einen Bluetooth-Lautsprecher oder eine Anlage – der Kabelausgang spielt weiter.
- Auf der Seite: oben der Stand (welche Box, verbunden, „Musik auch über Bluetooth“ an/aus, ob die Brücke läuft), darunter **🔍 Geräte suchen** (8 s – die Box vorher in den Kopplungs-Modus schalten), **▶ Musik auch über Bluetooth** bzw. **■ Trennen**, **⚙ Bluetooth-Ton einrichten** (nur wenn noch nötig; einmalig, braucht Internet, einige Minuten, nicht im Auftritts-Modus) und die Geräteliste: **Gerät antippen = koppeln und verbinden**, **🗑 … vergessen** → „Nochmal tippen“ = wirklich vergessen. Bedienbar mit Pfeilen/Drehregler + SEL oder mit dem Finger, BACK schließt.
- **Bluetooth hinkt ~0,2 s hinterher – zum Live-Spielen den Kabelausgang nehmen.**
- Die Arbeit macht **ZynSimple ab 10.0** (`/zynthian/zynthian-my-data/zynsimple/dj/bluetooth.py`, Pfad über die Umgebungsvariable `IMRES_BLUETOOTH` umstellbar). Fehlt es, steht dort „Bluetooth: braucht ZynSimple 10.0“ – dann im System-Menü „ZynSimple aktualisieren“.
- **So kommt der Ton der Bühne dorthin:** Chromium spielt über das ALSA-Gerät `imres` (eingerichtet von `ton.sh`, Plugin `type jack`) in die JACK-Anschlüsse `system:playback_1/2` – also nicht direkt an die Soundkarte. ZynSimples Bluetooth-Dienst spiegelt alles, was an `system:playback_1/2` hängt, auf `bluetooth:playback_1/2`. Darum kommt die Bühne ohne Umbau mit, ebenso Mischpult, DJ-Pult, Tekk-Maschine und Bard Hero.
- Der **alte Weg** („🔊 Nur die Bühne direkt an die Box“, unten auf der Seite) bleibt als Notlösung ohne ZynSimple: Dabei spielt Chromium über bluealsa direkt an die Box, an JACK vorbei – aus dem Kabelausgang kommt dann nichts, und die anderen Programme spielen nicht mit. Wer „Musik auch über Bluetooth“ einschaltet, schaltet den alten Weg automatisch ab (die Seite lädt dann kurz neu).
- Während des Dauertests ändert `/zyn/bluetooth` nichts (der Stand lässt sich weiter ansehen). Neu: Test `tests/bluetooth_test.py` mit einer Attrappe für bluetooth.py.

---

## Neu in 1.6 – WLAN sucht nur noch, wenn die Verbindung weg ist · weniger Last im Bild

**WLAN**
- Solange der Zynthian verbunden ist – per WLAN **oder** LAN-Kabel –, sucht und verbindet die Bühne nichts von selbst. Ob Netz da ist, sieht sie ohne Hilfsprogramm (kostet nichts). Bis 1.5 versuchte sie alle 30 Minuten, sich mit jedem gemerkten Netz zu verbinden, auch wenn per LAN alles lief.
- Reißt die Verbindung ab, stößt sie NetworkManager an – nach 1, 2, 5 und 10 Minuten, danach alle 30 Minuten. NetworkManager wählt dabei selbst eines seiner gespeicherten Netze; die Bühne sucht nicht selbst nach Netzen.
- Von Hand jederzeit: MENU → Einstellungen → 📶 WLAN → **🔁 Jetzt neu verbinden**. Das WLAN-Menü sucht beim Öffnen nicht mehr (zeigt, was der Zynthian schon kennt) – **🔄 Neu suchen** sucht wirklich.
- Ein ungültiges gemerktes Passwort wird **einmal** gemeldet (wlan.log, und „⚠ Passwort ungültig“ unter 💾 Gespeicherte Netze) und erst nach neuer Eingabe wieder benutzt.
- Mit ZynSimple arbeitet nur noch dessen WLAN-Speicher (sichert die Netze, spielt fehlende beim Hochfahren zurück). Der eigene Passwort-Speicher der Bühne springt nur noch ein, wenn ZynSimple fehlt – doppelt arbeitet nichts mehr.

**Bild und Last**
- **🎞 Bewegung im Bild: 15 Bilder/s** (MENU → Einstellungen, umschaltbar 12 · 15 · 24 · voll). Alle Bewegungen – Takt-Leuchten der Kacheln, Balken, Glut und Rauch, die Figuren im Bühnenbild – laufen jetzt gemeinsam in einem festen Takt statt mit 60 Bildern pro Sekunde. Sieht fast gleich aus, im Takt der Musik, lässt aber dem Ton viel mehr Luft. Der Ton selbst ist davon nicht betroffen.
- Beat-Builder: Die Pads blitzen nur noch über die Deckkraft (kein Neu-Malen der Kachel bei jedem Schritt). Mischer: Pegelbalken ohne Neu-Layout.
- Gemessen am Rechner (Chromium, 800 × 480, Musik läuft; CPU-Zeit aller Chromium-Prozesse je Sekunde, darin rund 0,17 s für den Ton): Beat-Builder 613 → 400 ms (Bilder 57 → 24/s), Stimmung 372 → 315 ms (57 → 16/s), Mischer 449 → 276 ms (59 → 13/s), Bühnenbild 1353 → 976 ms (60 → 25/s), Zufallseingaben wie im Dauertest 641 → 393 ms (57 → 28/s). Auf dem Pi zählt der Unterschied mehr, weil er alles ohne Grafikchip rechnet.
- **„Ruckler“ im Dauertest zählt jetzt nur, was man sieht oder hört:** Bedienung stand (über 0,25 s), Ton im Browser stockte, JACK-Aussetzer. Bis 1.5 zählten auch Hinweise wie „Prozessorkern voll“, „heiß“ oder Info-Zeilen mit – daher 41–46 „Ruckler“ je Runde bei 0 Ton-Aussetzern. Das Hänger-Protokoll im Menü zeigt weiter alles.

---

## Neu in 1.5 – WLAN-Wache repariert

- Passwörter mit „:“ oder „\\“ wurden beim Merken verfälscht und danach jede Minute falsch in den Zynthian zurückgeschrieben („Invalid passphrase character“, „802.1X supplicant failed“). Das konnte das WLAN dauerhaft lahmlegen. Jetzt wird richtig gelesen, ungültige Passwörter werden nie mehr eingetragen, und die Verschlüsselung wird ausdrücklich auf WPA-PSK gesetzt.
- Solange das WLAN verbunden ist, fasst die Wache nichts an (sie merkt sich nur alle 30 Minuten die Passwörter). Vorher fragte sie jede Minute alle Profile ab – das kostete spürbar Rechenzeit.
- Höchstens drei Versuche je Netz, mit 30 Minuten Pause, und nur echte Änderungen kommen ins Protokoll.

---

## 1. Einrichten (einmalig, ca. 15 Minuten)

Du brauchst: den Zynthian im Netzwerk (LAN-Kabel oder WLAN) und einen Rechner im selben Netz.

1. **Mit dem Zynthian verbinden.** Am Rechner ein Terminal öffnen (Windows: „PowerShell“, Mac: „Terminal“) und eintippen:
   ```
   ssh root@zynthian.local
   ```
   Passwort: **raspberry** (falls du es nicht geändert hast). Die Frage nach dem „fingerprint“ mit `yes` beantworten.

2. **Installieren.** Diese eine Zeile einfügen und Enter drücken:
   ```
   curl -sL https://raw.githubusercontent.com/gansklebrig/Imres-tales-Public/main/zynthian/install.sh | bash
   ```
   Das lädt Chromium und die Seite (ca. 250 MB) herunter. Am Ende steht **„Fertig!“**.

3. **Ausprobieren:**
   ```
   imres-modus imres
   ```
   Nach ein paar Sekunden erscheint die Bühne auf dem Bildschirm.

> Beim V5 wird das Bild automatisch richtig gedreht. Steht es trotzdem falsch oder trifft der Touch daneben: in `/zynthian/zynthian-my-data/imres/einstellungen.sh` eine Zeile `IMRES_DREHEN=normal` (oder `inverted`) bzw. `IMRES_TOUCH_DREHEN=normal` (oder `inverted`) eintragen und `imres-modus imres` neu ausführen.

---

## 1b. Das Pult auf dem Gerät (neu)

Der Bildschirm zeigt ein eigenes Pult für 800 × 480 – nichts scrollt, alles liegt auf Tasten und Reglern:

- **Modi (MENU → F1 Modus):** 🎻 **Bühnen-Pult** (Seiten 🎵 Stimmung · 🌲 Ort · ⚡ Momente) · 🌿 **Klangwelten** (eigene Seiten: Klangwelten · Szenen · Geräusche nach Gruppen wie „Türen & Truhen“ · Einschläge) · 🥁 **Beat-Builder** (alle Regler und Spuren der Webseite). CTRL/ZS3 blättern nur innerhalb des Modus – nichts wechselt mehr aus Versehen.
- **Oben:** die Seiten des Modus (wechseln mit **CTRL**, zurück mit **ZS3**, oder antippen) und was gerade läuft.
- **Mitte:** 8 Kacheln – **F1–F4** obere Reihe, **ALT + F1–F4** untere Reihe. Orange = läuft, gestrichelt/blinkend = kommt am Taktende. **◀ ▶** blättert weiter, **ALT + ▲ ▼** springt zur nächsten Gruppe (z. B. Wetter, Effekte, Szenen, Geräusche).
- **Wischen:** mit einem Finger links/rechts über die Kacheln = nächste/vorige Leiste (wie ◀ ▶). Mit **zwei Fingern** – oder mit einem Finger über die Reiter oben – zum nächsten Fenster (Stimmung → Ort → Momente …).
- **Kacheln:** Jede Stimmung hat ihr eigenes Bild, alle anderen Kacheln ein Medaillon in ihrer Farbwelt. Die laufende Stimmung leuchtet im Takt (mit kleinen Balken), rechts neben „Bank“ blinkt ein Punkt im Schlag; eine laufende Klangwelt atmet langsam.
- **👋 Begrüßung:** Beim ersten Start zeigt eine kurze Einführung zum Mitmachen die wichtigsten Griffe (Regler, Kachel, CTRL, Wischen). Noch einmal: MENU → Einstellungen → „Begrüßung noch einmal“.
- **Rechts:** was die vier Drehregler gerade tun – direkt neben dem echten Knopf. Drücken: siehe kleine Schrift. **MIXER** schaltet auf Reglerbank B (Tempo, Hall, Effekte, Echos Hall).
- **Unten:** PLAY Musik · STOP alles aus · PAD ⚡ Etwas passiert · REC ⏺ Aufnahme (5 s halten; ALT + REC 🤫 Stille) · TEMPO Tap-Tempo (ALT: 🎲 Neu besetzen).
- **MENU:** Spielabend, Optionen, Tastenbelegung, System (dort auch **⬇ Bühne aktualisieren** – ohne Terminal).
- **Effekte (Bank FX, MIXER zweimal):** 🎛 Filter (links Tiefpass, rechts Hochpass, Mitte offen) · 〰 Resonanz · 🔁 Delay (im Tempo) · 🔥 Drive. Weitere: ↻ Rückkopplung, ⏱ Delay-Länge. Sie liegen hinter allem – Musik, Kulisse und Effekte. Regler drücken = neutral.
- **Effekt wechseln:** einen Regler **gedrückt halten und drehen** legt einen anderen Effekt darauf – auf der FX-Bank alle: Filter, Resonanz, Delay, Rückkopplung, Delay-Länge, Drive, 👾 Bitcrusher, 📉 Sample-Rate, ✂ Trance-Gate, 🔔 Ringmodulator, 🌀 Flanger, 〽 Wobble. Bleibt gespeichert.
- **⟳ Regler-Loop:** **ALT + Regler drücken**, dann drehen – die Bewegung wird 2 Takte lang (einstellbar im MENU: 1/2/4/8) aufgenommen und danach im Takt wiederholt (⟳ am Regler). Wieder drehen nimmt neu auf, nochmal ALT + Regler drücken stoppt den Loop.
- **Zum Halten:** ALT + STOP = Filter zu · ALT + ZS3 = Echo-Wurf · ALT + CTRL = Stotter 1/16 · ALT + PLAY = alle Effekte zurück. Belegbar außerdem: ⏪ Rückwärts, ⏏ Tape-Stop, 👾 Bitcrush voll, Hochpass.
- **💤 Bühnenbild:** Nach 10 Sekunden ohne Eingabe spielt die Band auf dem Bildschirm – mit dem Hintergrund des Ortes (Wald, Taverne …), oben Stimmung, Ort und Tempo, unten die Geräusche des Ortes mit kleinem Bild. Irgendeine Taste, ein Regler oder ein Tipper holt das Pult zurück (diese erste Eingabe löst nichts aus – auch nicht, wenn der Finger länger draufbleibt oder der Regler weitergedreht wird; nach einer kurzen Pause reagiert alles wieder normal). Im Ruhebild lodern die Tasten wie ein Spektrum in 4 Balken (Bass links … Höhen rechts, Glut → Gold → Weiß). Einstellen unter MENU: „Bühnenbild nach: 10 s / 30 s / 60 s / nie“ und „Bühnenbild hinter dem Pult“ (Standard aus – kostet Rechenzeit).
- **💡 Tastenlicht (MENU):** Helligkeit der Tasten 15 / 30 / 50 / 75 / 100 %. In Menüs leuchten die Wahltasten gold, SEL warmweiß, BACK kupfer, der Rest glimmt wie Glut.
- **🥁 Beats (5. Seite im Bühnen-Pult) – die Mini-TR-8S:** alle Spuren der Bühne als Step-Sequencer (16 Schritte): Trommel, Ketten, Klopfen, Schelle, Bass, Melodie, Flöte, Rex. ◀ ▶ Schritt, ▲ ▼ Spur, SEL oder F1–F4 setzen (F1–F4 = die vier Schritte der aktuellen Vierergruppe, ALT + F1–F4 springt zur Gruppe), Regler 3 = Tonhöhe, Regler 2 drücken = Spur stumm. **PAD** spielt die gewählte Spur sofort (Fingerdrumming), mit **REC** an wird dabei der nächste Schritt gesetzt (Live-Aufnahme im Takt). ALT + ◀ ▶ verschiebt die Spur, ALT + ▲ kopiert, ALT + ▼ fügt ein, ALT + SEL leert. Sobald du etwas änderst, läuft der Teil als 🔁 Loop (Regler 4 drücken: Loop aus, drehen: anderen Teil). Effekte darauf über MIXER → FX.
  **Hüllkurve:** auf der Beats-Seite **MIXER** → Bank B: Attack (einschwingen), Decay (kürzen/ausklingen), Lautstärke der Spur, Variation (Zufall). Gilt für die gewählte Spur, bleibt gespeichert – auch für die Stimmungen. ◢◣ an der Spur = Hüllkurve aktiv; Regler drücken setzt zurück.
  **Variationen 1–4** (= Teile A–D): **ALT + F1–F4** wechselt – sauber auf der nächsten Eins (blinkt bis dahin). **CTRL halten + F1–F4** kopiert das ganze Pattern in Variation 1–4, **ZS3 halten + F1–F4** nur die gewählte Spur. Oben rechts „Var 1 2 3 4“ zum Antippen; lila umrandet = belegt.
- **🎬 Set (4. Seite im Bühnen-Pult):** ➕ speichert den jetzigen Klang als Song (Stimmung, Ort, Wetter/Zusätze, alle Regler, Effekte, Spielabend). Kachel antippen bzw. F-Taste = Song laden. 1,5 s halten: überschreiben, verschieben, löschen. „nächster/voriger Song im Set“ lässt sich auf Tasten legen.
- **⏱ Tap-Tempo:** TEMPO im Takt tippen – ab dem 4. Tippen wird das Tempo gesetzt, weiteres Tippen verfeinert es. Neu besetzen liegt jetzt auf ALT + TEMPO. Läuft die TR-8S als Taktgeber (Slave), bleibt deren Tempo.
- **🤖 Autopilot (MENU):** ruhig (Stimmung alle 4–7 min, Momente alle 2–3 min) oder lebendig (2–4 min / ~1 min); Spannung atmet leicht mit. Bevorzugt deine ★-Stimmungen. Wechselst du selbst, wartet er wieder. In den Klangwelten startet er Szenen und Geräusche.
  - **Autopilot-Wechsel „fließend“** (Standard): Der Wechsel landet immer auf einem Phrasenende. Davor klingt die alte Musik mindestens 4 Takte lang aus (Schlagwerk Instrument für Instrument, Melodie leiser, Klang wärmer), dazwischen führen gehaltene Akkorde in die neue Tonart, danach wächst das neue Stück über mehrere Takte heran. Drehst du während eines Übergangs an der Lautstärke, gilt das auch für die neue Stimmung.
- **⚙ Auslastung:** vorne in der Statuszeile – grün unter 60 %, gold bis 85 %, rot darüber; 🌡 ab 70 °C, ⚠ bei Rucklern der Oberfläche.
- **🎹 Synth-Begleitung (MENU):** Die Bühne spielt ihre Akkorde als MIDI mit – Kanal 1 Fläche, 2 Bass, 3 Glocken/Arpeggio, 4 Bordun (Grundton + Quinte der Handpan-Tonart). Mit „Klänge je Stimmung wechseln“ schaltet er General-MIDI-Programme passend zur Stimmung um (Ensembles: Tavernen-Kapelle, Abenteuer-Orchester, Schlacht-Blech, Mystik-Chor, Lagerfeuer & Elben). Im Zynthian: „Zusammen mit Zynthian“, Ketten auf Kanal 1–4 (z. B. FluidSynth mit GM-Soundfont), „Barden Beats“ als MIDI-Eingang aktivieren. Externe USB-Synths bekommen die Noten automatisch. Je Stimme lässt sich wählen, **wohin** sie geht: alle Geräte, nur Zynthian, ein bestimmtes Gerät (z. B. Streichfett) oder aus. **🎻 Test: Streichfett spielt die Flächen** stellt das mit einem Knopf ein: Flächen-Akkorde nur an den Streichfett (am Streichfett MIDI-Kanal 1 einstellen), Bass, Glocken und Bordun an den Zynthian – und spielt einen Testakkord.
- **🎧 Bluetooth & 📶 WLAN (MENU → 🛠 Einstellungen):** 🎧 Bluetooth schickt die Musik zusätzlich an eine Box oder Anlage (über ZynSimple ab 10.0, siehe „Neu in 1.7“; ca. 0,2 s Verzögerung, also nicht für den Takt mit der TR-8S). Unten auf der Seite gibt es noch den alten Weg „Nur die Bühne direkt an die Box“; „Zurück zu den Zynthian-Ausgängen“ schaltet dort zurück. WLAN: „🔄 Neu suchen“, Netz antippen, Passwort mit der Bildschirmtastatur (Finger oder Pfeile + SEL) eingeben; „🔁 Jetzt neu verbinden“ verbindet mit einem gespeicherten Netz. Solange eine Verbindung besteht (WLAN oder LAN), sucht und verbindet die Bühne nichts von selbst. Reißt sie ab, stößt sie NetworkManager nach 1, 2, 5, 10 und dann alle 30 Minuten an (er wählt selbst eines seiner gespeicherten Netze). Die Netze sichert der WLAN-Speicher von ZynSimple; ohne ZynSimple merkt sich die Bühne die Passwörter selbst (🔐 in „Gespeicherte Netze“) und trägt fehlende Profile nach einem Abriss wieder ein. Ein ungültiges gemerktes Passwort wird einmal gemeldet und erst nach neuer Eingabe wieder benutzt. Steht das WLAN im Zynthian auf „aus“, bleibt es aus (außer bei „Jetzt neu verbinden“).
- **★ Favoriten:** eine Kachel 1,5 Sekunden halten (Taste oder Finger) – sie steht dann auf ihrer Seite ganz vorne. Nochmal halten nimmt sie wieder raus.
- **ALT + ◀ ▶** wechselt die Seite, **ALT + ▲ ▼** springt zur nächsten Gruppe (z. B. Wetter, Effekte, Szenen).
- **Farben:** Jede Taste leuchtet in der Farbe dessen, was sie tut – dieselbe Farbe wie auf dem Bildschirm (Punkt in der Fußleiste, Seitenfarbe auf F1–F4, Bankfarbe auf MIXER und am Reglerfeld). CTRL leuchtet in der Farbe der nächsten Seite, ZS3 in der der vorigen. Hell = läuft gerade, gedimmt = bereit, blinkend = kommt am Taktende.
- **🎛 Belegung ändern (MENU):** jeden Drehregler (je Seite, Bank B, Bank FX) und die Tasten PLAY, STOP, PAD, REC, TEMPO, ZS3, CTRL (auch mit ALT) frei belegen. ◀ ▶ oder SEL ändert, „Standard wiederherstellen“ setzt zurück. Die Belegung bleibt gespeichert.
- **BACK 3 Sekunden halten:** System-Menü (Zynthian, DJ-Pult, Updates, Ausschalten).
- **BACK 10 Sekunden am Stück halten:** Notausgang – zurück ins Mischpult, auch wenn die Bühne hängt. Gilt genauso in DJ-Pult, Bard Hero und Tekk-Maschine.
- **Vom Zynthian zur Bühne:** in der Zynthian-Oberfläche oben rechts den kleinen **♫**-Knopf 1 Sekunde halten. Andere Ecke oder aus: in `einstellungen.sh` `IMRES_KNOPF=lo` (links oben), `ru`, `lu` oder `aus`.

Die alte Ansicht (die Webseite) gibt es weiter: MENU → „Alte Ansicht“, zurück mit MENU → „Neues Pult“.

> Die Tabellen weiter unten beschreiben die alte Ansicht.

## 1c. Tasten tauschen (neu)

MENU → ❔ Tastenbelegung → **⌨ Tasten tauschen**: Funktion antippen, dann die Taste wählen, auf der sie liegen
soll – die beiden Tasten tauschen ihre Aufgabe (ALT- und Halten-Belegung wandern mit, die LEDs auch).
„↺ Standard“ stellt alles wie ab Werk. BACK bleibt immer BACK. Dieselbe Einstellung gibt es in ZynSimple
(Einstellungen → Bedienung → Tasten belegen) – dort lassen sich auch Mischer und DJ-Pult umbelegen.

## 1d. Hotkeys – eigene Tasten-Kombinationen (neu)

Jede Funktion der Bühne (▶ Musik, Drop, Stimmung weiter, Filter zu, Stotter …) und jeder Regler (Filter, Delay,
Spannung …) lässt sich auf eine eigene Kombination legen: **bis zu drei Tasten zusammen** – die zuletzt gedrückte löst
aus, die anderen hältst du – oder **Tasten halten + Drehregler drehen**.

- Einstellen: im Mischpult unter Einstellungen → Bedienung → **Hotkeys**, Reiter „Barden Beats“ (Funktion antippen,
  dann die Tasten drücken), oder in der Zynthian-Zentrale bzw. der Zentrale-App unter **Tasten**.
- Ohne eigene Hotkeys ist alles wie bisher. BACK und STOP bleiben fest.
- Gemeinsame Datei aller Programme: `/zynthian/zynthian-my-data/tasten-kombis.json`; die Liste der Funktionen steht in
  `zynthian/tasten-aktionen.json`, der Erkenner in `zynthian/kombis.py` (Kopie aus ZynSimple).

## 2. Die vier Modi

**MENU** kurz drücken → auswählen mit **F1–F4**:

| Taste | Modus | Was klingt |
|---|---|---|
| F1 | 🌿 **Klangwelten** | Nur Geräuschkulissen (Taverne, Wald, Kerker …), keine Musik |
| F2 | 🎻 **Bühne** | Musik **und** Kulisse zusammen – das volle Programm |
| F3 | 🌲 **Bühne: nur Kulisse** | Orte, Geräusche, Momente, Spannung – keine Musik |
| F4 | 🎵 **Bühne: nur Musik** | Stimmungen und Band – keine Kulisse |

Der zuletzt gewählte Modus bleibt beim nächsten Start erhalten.

---

## 3. Tasten

**Überall gleich**

| Taste | Wirkung |
|---|---|
| MENU | Menü / Modus wählen |
| BACK 3 s | System (zurück zum Zynthian, Neustart, Ausschalten) · **10 s:** Notausgang ins Mischpult |
| MIXER | Drehregler-Bank **A ↔ B** umschalten |
| ALT | gedrückt halten = zweite Belegung der anderen Tasten |
| ALT + MENU | 🎚 Optionen |
| REC **5 s halten** | ⏺ Aufnahme an / aus (ein kurzer Druck startet oder stoppt nie eine Aufnahme) |
| Takt-Quelle | liegt auf keiner Taste – nur im 🔀 MIDI-Weg (MENU) |
| ◀ ▲ ▼ ▶ | gelber Rahmen wandert über den Bildschirm |
| SEL | das Umrahmte antippen (bei einem Schieberegler: dann mit Drehregler 4 einstellen) |
| BACK | zurück / Menü schließen |

**Bühne**

| Taste | Wirkung |
|---|---|
| F1–F4 | Stimmung 1–4 (nur Kulisse: Ort 1–4) |
| ALT + F1–F4 | Ort 1–4 (nur Musik: Stimmung 5–8 · nur Kulisse: Moment 1–4) |
| PLAY | Musik ▶/■ (nur Kulisse: Hintergrund an/aus) |
| STOP | alles anhalten |
| PAD | ⚡ Etwas passiert · mit ALT: 🎙 Sprechen (Sprachsteuerung, braucht das Mikrofon) |
| ALT + REC | 🤫 Stille – alle halten den Atem an |
| TEMPO | 🎲 Neu besetzen – an der nächsten passenden Stelle |
| ZS3 | nächste Stimmung (mit ALT: vorige) |
| CTRL | nächster Ort (mit ALT: voriger) |

Stimmungen wechseln wie im Pult weich an der nächsten passenden Stelle im Takt.

**Klangwelten**

| Taste | Wirkung |
|---|---|
| F1–F4 | Klangwelt 1–4 · mit ALT: Einschlag 1–4 |
| ZS3 / CTRL | nächste / vorige Klangwelt |
| PLAY | Abspielen / Pause |
| STOP | alles aus |
| PAD | zufälliges Geräusch |
| ALT + REC | zufällige Szene |

Die Tasten leuchten: hell = läuft gerade, gedimmt = belegt, aus = frei.

---

## 4. Drehregler

| | Regler 1 | Regler 2 | Regler 3 | Regler 4 |
|---|---|---|---|---|
| **Bühne A** | 🎵 Musik-Lautstärke | 🌲 Hintergrund | 🔥 Wie viel los | 😨 Spannung |
| **Bühne B** | ⏱ Tempo | 🏛 Hall | 💥 Effekte | 🎐 Echos Hall |
| **Klangwelten A** | 🔊 Lautstärke | 😨 Spannung | 🎭 Geräusche | ⏳ Szenen |
| **Klangwelten B** | 🐾 Lebendigkeit | 🏛 Raumhall | 🌦 Wetter | 🎚 Grundschicht |

**Regler drücken:** Regler 1 = stumm / wieder an · Regler 2 (Bühne A) = Hintergrund an/aus · sonst zurück zur Mitte (Spannung: auf friedlich).

---

## 5. MIDI (z. B. TR-8S)

Einfach per USB-MIDI anschließen – wird automatisch erkannt (auch Geräte, die später dazukommen).

### Master oder Slave – der Schalter

**MENU → 🔀 MIDI-Weg → „Takt“** (seit 1.11 nur dort – gilt in jedem Programm; ohne gemeinsame Bibliothek: MENU → 🎚 Optionen → „MIDI-Takt“). Extern = Slave, App führt = Master:

| Einstellung | Was passiert |
|---|---|
| **Slave** (Standard) | Die TR-8S gibt den Takt vor. Band **und** Kulisse folgen ihr: gleiches Tempo, die Schläge rasten auf ihre Viertel ein, Start/Stop der TR-8S startet und stoppt die Musik. Auch bei einem Stimmungswechsel bleibt das Tempo der TR-8S. |
| **Master** | Die Bühne gibt den Takt vor: sie sendet MIDI-Clock, Start und Stop an alle angeschlossenen Geräte. Die TR-8S muss dafür auf „MIDI-Clock extern“ (bzw. Sync Source = MIDI/USB) stehen. |
| **aus** | Kein Abgleich – Tempo stellst du am Drehregler (Bank B). |

**🎯 Kulisse im Takt:** Einzelgeräusche der Kulisse (Hammer, Glocke, Tropfen …) fallen dann auf den Schlag. Momente, die du selbst auslöst, kommen weiterhin sofort.

**⌛ Versatz:** Liegen Bühne und Drum-Machine hörbar ein klein wenig auseinander, hier ein paar Millisekunden einstellen.

### Was die übrigen MIDI-Befehle tun

Gesteuert wird über den **Steuer-Kanal** (Standard: Kanal 16, einstellbar, auch „alle“):

- **Noten 36–39** → wie F1–F4 · **Noten 40–43** → wie ALT + F1–F4
- **CC 20–23** → wie die Drehregler 1–4 der aktuellen Bank
- **CC 119** unter 64 → von der Bühne zurück zum Mischpult. MIDI hört Barden Beats nur mit, solange die Bühne läuft – im Mischpult und im DJ-Pult gehört MIDI allein dem jeweiligen Programm.
- **Program Change** (jeder Kanal) → Stimmung Nummer *n* (mit Abend-Set: dessen Stimmungen der Reihe nach) bzw. Klangwelt *n*. So kann ein Patternwechsel der TR-8S die Stimmung wechseln.

**🥁 Pumpen auf die Bassdrum:** Schickt die TR-8S ihre Noten raus (Bassdrum = Kanal 10, Note 36), duckt sich alles bei jedem Kick kurz weg – der Groove kommt durch. Kanal, Note und Tiefe sind einstellbar.

---

## 6. Tonart der Handpan

**MENU → 🎚 Optionen → „Tonart der Handpan“**: Grundton und Skala wählen (Kurd, Celtic Minor, Integral, Amara, Pygmy, Hijaz, Sabye, Mixolydisch oder „nur Grundton“). Ab dann spielt **jede** Stimmung in dieser Tonart – nichts klingt mehr schief gegen Handpan oder Didgeridoo. Beim Umstellen gleitet die laufende Musik weich in die neue Tonart.

**👂 Tonart erkennen:** Mikrofon an den Eingang des Zynthian, Knopf drücken, 8 Sekunden lang ein paar Töne quer über die Handpan spielen (den Ding mehrmals). Grundton und Skala werden dann von selbst eingestellt.

> Hijaz klingt am nächsten als Moll; die übermäßige Sekunde der Hijaz-Skala kennt die Bühne nicht.

### 🪘 Handpan führt die Band (Neotone per MIDI)

**MENU → 🎤 Eingänge → „🪘 Handpan führt die Band (MIDI)“**. Die Neotone schickt MIDI-Noten – die Band hört darauf:

- **Kanal:** SEL drücken = **lernen** (einfach eine Note spielen, der Kanal wird übernommen), ◀ ▶ = von Hand (0 = alle Kanäle).
- **🎼 Tonart folgt:** Die Bühne erkennt aus den letzten Tönen Grundton und Skala und wechselt mit – erst wenn das Ergebnis zweimal hintereinander gleich ist, damit sie nicht hin und her springt.
- **⚡ Energie folgt:** Spielst du dichter und lauter, wird die Band lebendiger (Intensität steigt); wirst du ruhiger, nimmt sie sich langsam zurück.
- **💬 Antworten (Call & Response):** Spielst du eine kleine Phrase und machst dann eine Pause, antwortet die Band mit einer Variation deiner letzten Töne.
- **🎻 Mitspielen (Verdoppeln):** Die Band spielt jeden deiner Töne mit (über den Mitspieler-Klang), passend in der Tonart.

Solange „Handpan führt“ an ist, lösen die Noten der Neotone keine Pads/Kulissen-Befehle mehr aus – außer auf dem Steuer-Kanal.

---

## 7. Mikrofon-Eingang

**MENU → 🎚 Optionen → „Mikrofon-Eingang“** (Standard: aus). Ein Mikrofon oder Line-Signal an den Eingang des Zynthian. Dann einzeln an- und abschaltbar:

- **Spannung folgt Lautstärke** – spielt ihr lauter, wird es spannender, im Leisen friedlicher.
- **Kulisse weicht aus** – die Kulisse wird leiser, solange ihr spielt, und kommt in den Pausen zurück.
- **Empfindlichkeit** – höher, wenn das Mikrofon weiter weg ist.

### Instrumente anstecken (Handpan, Didgeridoo …)

**Klingt es verzerrt?** Zeigt die Anzeige „⚠ übersteuert schon an der Buchse“, ist das Signal vor der Bühne zu laut: im selben Menü den Eingangspegel der Soundkarte (🎚) senken. Der Gain in der Bühne kann Verzerrung von der Buchse nicht mehr wegmachen.


**MENU → 🎤 Eingänge**: Eingang 1 und 2 getrennt einschalten, je mit **Gain** (Eingangspegel) und **Lautstärke** in der Mischung. Die Pegelanzeige wird gelb bei kräftigem, rot bei zu lautem Signal – dann Gain runter.

Sobald ein Eingang an ist, gibt es mit **MIXER** zusätzlich die Reglerbänke **IN1** / **IN2**: Lautstärke, Filter, Delay (im Tempo), Hall – mit drücken+drehen auch Gain, Rückkopplung, Drive, Panorama.

Der Ton läuft durch den Browser und kommt dadurch etwas verzögert (einige Hundertstel). Für die Anlage passt das, zum direkten Abhören am Instrument eher nicht.

### 🥁 Drumpad (Beats)

Drei Wege: oben der Reiter **🥁 Beats**, **ALT + PAD** (nochmal ALT + PAD: zurück) oder **MENU → 🥁 Drumpad / Beats**. Dort spielt PAD (auch unten auf dem Bildschirm) die gewählte Spur live.

**Pads:** Oben rechts schaltet **🥁 Pads / ▦ Raster** die Ansicht um. In der Pad-Ansicht gibt es 8 große Pads – antippen spielt das Instrument sofort (F1–F4 spielen die oberen vier). Mit **⏺ Aufnahme** (oder REC) wird bei laufendem Beat alles, was du spielst, auf den nächsten Schritt gesetzt. Darunter das kleine Raster: dort siehst du, wann welches Instrument spielt (die Pads blitzen mit), und ein Tipp auf ein Feld nimmt den Schlag wieder raus.

### 🔁 Live: Looper, Drop, Aufnahme (Reiter „Live“)

Oben der Reiter **🔁 Live** (oder MENU → 🔁 Live). Dafür muss ein Eingang an sein (MENU → 🎤 Eingänge).

- **Handpan-Looper – vier Schichten (F1–F4):** Kachel antippen = aufnehmen. Die Aufnahme beginnt auf der nächsten **1** (⏳ zählt die Schläge runter), läuft genau 1/2/4/8 Takte (⏺ füllt sich) und spielt dann nahtlos im Takt weiter (🔁). Nochmal antippen = stumm/an. Während sie wartet oder aufnimmt: antippen = verwerfen.
- **Regler 1–4** = Lautstärke der vier Schichten (bis 160 %). **Reglerbank B** (MIXER) = Filter je Schicht: links dumpf, rechts dünn, drücken = neutral.
- **Schicht-Effekte:** F-Taste halten, Kachel lange antippen oder Regler drücken öffnet das Menü einer Schicht:
  - **⏺ Overdub** – eine Runde drüber spielen, ab der nächsten 1; die Schicht läuft dabei weiter. **↶ Letzten Overdub zurück** nimmt die letzte Runde wieder weg.
  - **⏪ Rückwärts**, **🐢 Halbe Geschwindigkeit** (Oktave tiefer, doppelt so lang, bleibt im Takt), **✂ Stotter** (ein Achtel wiederholt sich) – wechseln auf dem nächsten Sechzehntel.
  - **🎚 Filter** (◀ ▶), stumm, löschen (zweimal wählen).
- **ALT F1 📏 Loop-Länge** 1/2/4/8 Takte · **ALT F2 🎤 Quelle** IN1 + IN2 / nur IN1 / nur IN2.
- **ALT F3 ⚡ Drop:** ab der nächsten 1 wird es über 4 Takte enger (Filter schließt sich, Rauschen steigt, Trommelwirbel wird dichter, Beat dünnt aus) – auf der 1 danach knallt alles wieder rein. Anlauf 2/4/8 Takte in MENU → Einstellungen → 🔁 Looper & Drop. Auch auf eine Taste legbar („⚡ Drop auslösen“, „🔁 Looper: nächste Schicht aufnehmen“).
- **ALT F4 💾 Session aufnehmen:** nimmt alles als WAV auf, siehe Abschnitt 9. Die Zeit läuft oben in der Statuszeile mit.
- **Zweites Blatt (◀ ▶):** ⏺ Overdub (auf die zuletzt angetippte Schicht) · 🎛 Schicht-Effekte · 🎼 Tonart hören · 🪵 Didge-Grundton · Alle anhalten / weiter · Letzte weg · Alle löschen (2× tippen) · Einstellungen.
- **🎼 Tonart hören:** 8 s Handpan spielen – Grundton und Skala stellen sich ein. **🪵 Didge-Grundton:** 5 s die Drone halten – nur der Grundton wird übernommen, die Skala bleibt. Stimmungen, Bordun und Bass folgen.
- Beim **Stimmungswechsel** halten die Schichten an (anderes Tempo, andere Tonart). Antippen = weiter ab der nächsten 1, im neuen Tempo angepasst (⏱).
- **Versatz:** Klingt eine Schicht etwas zu spät oder zu früh, in MENU → Einstellungen → 🔁 Looper & Drop den Versatz in 5-ms-Schritten anpassen (SEL = wieder automatisch).

### 🎬 Songs (Reiter „Set“)

**➕ Jetzt speichern** merkt sich alles, was gerade klingt: Stimmung, Tempo, Ort, Effekte, die **Mischung**, die **Tonart**, selbst gebaute **Beats** und die **Loops** (die Aufnahmen selbst). Antippen ruft den Song ab: Musik und Ort wechseln am Taktende, die Mischung blendet in 1,5 s herüber, die Loops starten auf der nächsten 1. Die Reihenfolge ist deine Setliste (halten: überschreiben, verschieben, löschen); auf eine Taste legbar: „Nächster Song“. Auf der Kachel steht, was drin ist (♩ Tempo · 🔁 Loops · 🥁 eigene Beats · 🎼 Tonart · 🎚 Mischung).

### ✅ Bühnen-Check (seit 1.11) und Auftritts-Check

**MENU → ✅ Bühnen-Check** prüft die ganze Kette mit einem Tipp (siehe „Neu in 1.11“). Ohne gemeinsame Bibliothek öffnet sich der bisherige **Auftritts-Check**: er prüft auf einen Blick, grün / gelb / rot: kommt Ton raus, haben die Eingänge Signal (übersteuert?), kommt der MIDI-Takt der TR-8S an, Prozessor und Temperatur, **Unterspannung** (zu schwaches Netzteil), Aussetzer der letzten 10 Minuten, WLAN, Platz für die Aufnahme (USB-Stick?) und ob die Bühnen-Sperre an ist. Antippen einer Zeile hilft weiter (Testton, Eingänge einrichten, Sperre an).

### 🎤 Auftritts-Modus (früher „Bühnen-Sperre“)

**MENU → 🎤 Auftritts-Modus** für den Auftritt – gilt für alle Programme: Updates, Neustart/Ausschalten, System-Menü, Moduswechsel, Optionen und Einstellungen sind dann zu – auch über die Handy-Fernbedienung. Musik, Looper, Mischer und alle Kacheln gehen normal; MENU zeigt nur noch die Live-Sachen. **Ausschalten: MENU → ganz oben „Auftritts-Modus ist an – ausschalten“.** Oben in der Leiste steht 🔒.

### 📜 Abend-Ablauf für die Spielleitung (wahlweise)

**MENU → 📜 Abend-Ablauf** zeigt einen QR-Code (Adresse: **http://zynthian.local:8790/zyn/spielleitung**). Am Handy unter **✏ Vorbereiten** die Szenen des Abends anlegen – Name, Stimmung, Ort und eine Notiz („Drei Banditen am Fenster“). Am Tisch unter **▶ Spielen** nur noch **Weiter** tippen: das Pult wechselt Musik und Ort am Taktende und zeigt die Szene kurz an, oben steht 📜 2/8. Eine Szene in der Liste antippen springt direkt dorthin. Solange der Abend-Ablauf am Pult **aus** ist, kann das Handy nichts umschalten (Vorbereiten geht trotzdem). Auf Tasten legbar: „Nächste / Vorige Szene“.

### 📱 Spieler-Klänge am Handy

**MENU → 📱 Spieler-Klänge** zeigt einen QR-Code. Jeder am Tisch scannt ihn (selbes WLAN), wählt seinen Helden – Barradin, Echo, Friedrich, Ezekiel, die Spielleitung oder „Alle am Tisch“ – und bekommt acht eigene Klänge (Lautenriff, Donner, Rex bellt, Klingenwirbel, Drache, Natürliche 20 …). Sie kommen über das Pult, Melodien passen in Takt und Tonart, und kurz erscheint, wer was ausgelöst hat. Im selben Menü lassen sich die Spieler-Klänge **ausschalten** (z. B. für ernste Szenen). Adresse ohne QR: **http://zynthian.local:8790/spieler**

### 💤 Einschlaf-Timer

**MENU → 💤 Einschlaf-Timer:** 15/30/45/60/90 Minuten. Am Ende wird es über bis zu drei Minuten langsam leiser, dann ist alles aus – die Lautstärke steht danach wieder wie vorher. Die Restzeit steht oben in der Statuszeile und im Ruhebild.

### 🌦 Wetter & Geräusche (Seite Ort)

- **Wetter-Regler** (Regler 2 auf der Ort-Seite): ☀ klar → 💨 Wind → 🌧 Regen → ⛈ Starkregen → 🌩 Gewitter → 🌪 Unwetter – ein Dreh, und das ganze Wetter wandert mit.
- **Geräusche als Kacheln** hinter den Orten (◀ ▶ blättern, ALT + ▲ ▼ springt von Gruppe zu Gruppe): zuerst **🔊 Läuft gerade**, dann **✨ Passt zu diesem Ort**, dann nach Art (Wasser, Feuer & Haus, Wildtiere, Hoftiere, Menschen, Unheimliches …). Antippen = an/aus, die Kachel leuchtet, solange es läuft.
- Lautstärke einzelner Geräusche: **ZS3** auf der Ort-Seite.

### 🎻 Mitspieler (wie der Ensemble-Regler am Streichfett)

**MENU → 🎤 Eingänge → 🎻 Mitspieler**: die Bühne hört auf deine Handpan (Eingang 1 oder 2), erkennt jeden angeschlagenen Ton und lässt Bühneninstrumente denselben Ton mitspielen – passend in die eingestellte Tonart eingerastet. **MIXER → Bank MIT**:
- **Ensemble** 0 … 8: je höher, desto mehr spielen mit – Harfe → Gitarre → Streicher → Celli → Chor → Flöte → Glockenspiel → Kontrabass
- **Lautstärke**, **Empfindlichkeit** (niedrig = nur deutliche Anschläge, hoch = auch leise Töne, dafür mehr Fehlgriffe), **Oktave** (drücken+drehen: Hall)
- Auf Wunsch gehen die Töne zusätzlich **als MIDI an den Zynthian** (Kanal wählbar) – so spielen auch deine Synths mit.

Gut zu wissen: schnelle Läufe, während viele Töne lange nachklingen, erkennt es noch nicht immer sicher. Ein Mikrofon nah an der Anlage kann die Mitspieler selbst „hören“ – Tonabnehmer oder nahes Mikro sind besser.

### 🎚 Mischpult (CTRL)

**CTRL** öffnet das Mischpult: acht Regler in zwei Reihen (obere Reihe direkt, untere mit ALT), zuerst für **Musik, Hintergrund, Instrument (IN1), Effekte**. Drücken = stumm/neutral, **drücken+drehen** legt eine andere Spur auf den Regler (z. B. IN2, Hall, Gain). Auf einen Regler lassen sich auch die Lautstärken der Soundkarte legen: **🔈 Gesamt** und **🎧 Kopfhörer** – dieselben, die der Zynthian unter Admin → Audio-Pegel hat. CTRL oder BACK schließt es. (Nächste Seite geht weiter mit ALT + ▶.)

- **Pegelbalken:** Der schmale Balken neben jedem Fader zeigt, wie laut der Kanal gerade wirklich ist. Wird der Rahmen kurz rot, übersteuert der Kanal (bei 🔈 Gesamt: der Limiter am Ende muss kräftig bremsen).
- **Stumm:** Kanal **antippen** = sanft aus- bzw. wieder einblenden (2,5 s, einstellbar). **Regler drücken** = sofort stumm / an. Der Wert davor bleibt gemerkt.
- **Solo:** Kanal **lange antippen** oder **Regler 1 s gedrückt halten** = nur diesen Kanal hören (Musik, Hintergrund, Effekte, IN1, IN2, Mitspieler). Nochmal halten = alles wie vorher.
- **Ziehen:** Mit dem Finger auf einem Kanal hoch/runter ziehen stellt die Lautstärke.
- **Mischungen A/B:** **◀ ▶** (oder die Knöpfe oben) wechselt zwischen **A · Probe** und **B · Auftritt**. Die jetzige Mischung wird dabei gemerkt, die andere blendet in 1 s herein. Auf eine Taste legbar: „🎚 Mischung A/B umschalten“.
- **⚖ Balance** (untere Reihe, ALT + Regler 1): dreht Musik und angesteckte Instrumente gegeneinander – nach rechts mehr Instrument, nach links mehr Musik. Antippen = zurück zur Mitte.
- **Anzeige:** Lautstärken in **dB** (0 dB = Regler ganz oben, −6 dB = halb so laut), der helle Strich am Fader ist die Normalstellung. Jeder Kanal hat seine Farbe.
- **🔒 Obergrenzen:** Zahnrad ⚙ im Mischer (oder MENU → Einstellungen → 🎚 Mischer): je Kanal einen Höchstwert festlegen – höher lässt sich der Regler dann nicht drehen (roter Strich am Fader). „Alle Lautstärken: jetzige Stellung als Grenze“ ist der schnelle Weg vor einem Auftritt. Dort auch: dB/% und Blendzeit.

**🧭 Raum (Klangwelten, Reiter oben):** Draufsicht auf die laufende Klangwelt – du stehst in der Mitte, vorn ist oben. Die farbigen Kreise sind die Schichten (Kaminfeuer, Wind …), sie atmen mit ihrer Lautstärke. Die kleinen Rauten sind die Geräusche, die ab und zu erklingen (Krüge, Hund, Tür …); erklingt eines, zieht ein Ring. **Ziehen** verschiebt etwas: nah = lauter und klarer, fern = leiser, dumpfer, mit mehr Hall; links/rechts/hinten wie gezeigt (mit 🎧 3D-Kopfhörern auch vorn/hinten hörbar). Raute **antippen** = Probe von dort. Regler: ① auswählen (drücken: Standardplatz), ② Richtung (drücken: Probe), ③ Entfernung, ④ Lautstärke der Schicht. Jede Welt merkt sich ihre Plätze. Nicht platzierte Geräusche kommen wie bisher jedes Mal ungefähr aus derselben Ecke.

**In den Klangwelten** gibt es das Mischpult genauso (CTRL), mit eigener Belegung und eigenen Mischungen A/B: **Lautstärke, Geräusche, Szenen, Wetter**, mit ALT **Spannung, Lebendigkeit, Raumhall, Gesamt** (Soundkarte). **ZS3** zeigt dort die Schichten der laufenden Klangwelt einzeln (Kaminfeuer, Stimmengewirr, Wind …) samt Pegelbalken, dazu Lebendigkeit, Raumhall, Weite und Wetter. Regler drücken = Schicht aus/an.

### 🎛 Spuren (ZS3)

Auf der Seite **Ort** zeigt ZS3 die Spuren des Ortes: Kulisse gesamt, jede Geräusch-Schicht einzeln (Vögel, Wind, Bach …), die Einzelgeräusche und laufende Zusätze wie Regen. Das merkt sich die Bühne je Ort. Auf allen anderen Seiten zeigt ZS3 die Spuren der Stimmung:

**ZS3** öffnet die Spuren der gerade laufenden Stimmung: Kulisse, jedes Instrument einzeln (Laute, Trommel, Flöte …) und auf der zweiten Seite Orchester, Kapelle, Gäste. Regler 1–4 = obere Reihe, **ALT gedrückt halten + drehen** = untere Reihe, **◀ ▶** = weitere Spuren, Regler drücken = stumm. Die Einstellung merkt sich die Bühne je Stimmung. ZS3 oder BACK schließt. (Vorige Seite: ALT + ◀.)

Auch im Mischpult (CTRL) gibt es so eine zweite Reihe mit ALT.

### Ausgänge & Pegel

**MENU → 🎚 Audio: Ausgänge & Pegel**: welche Ausgangspaare die Bühne bespielt (1/2, 3/4 …, wenn die Soundkarte mehr hat) und alle Lautstärke-Regler der Soundkarte (◀ ▶ leiser/lauter, SEL schaltet stumm/an). Kommt aus den großen Buchsen nichts, ist dort meist ein Regler zu leise oder stumm. Mit **🔊 Testton links / rechts** lässt sich jede Seite einzeln prüfen.

---

## 8. Bühne und Mischpult sind getrennt

Die Bühne läuft im Vollbild **statt** des Mischpults, nie daneben. (Die frühere Betriebsart „Zusammen mit Zynthian“, bei der die Bühne unsichtbar im Hintergrund weiterspielte, gibt es nicht mehr – sie wurde nicht gebraucht und kostete Rechenzeit.) Gewechselt wird über das System-Menü, „⇄ Apps“ im Mischpult oder das Handy.

---

## 9. Aufnahme

**REC 5 s halten**, Reiter **🔁 Live → 💾 Session aufnehmen** (Kachel 5 s halten, oder System-Menü, oder Handy – überall 5 s gedrückt halten): nimmt alles auf, was aus den Ausgängen kommt – die Bühne, deine Instrumente und Zynthian-Synths zusammen, als WAV (24 bit).

- **USB-Stick eingesteckt?** Dann landet die Aufnahme direkt auf dem Stick im Ordner **BardenBeats** (z. B. `BardenBeats_2026-11-12_20-15-03.wav`). Nach dem Stoppen ist alles geschrieben – der Stick kann gleich raus.
- **Ohne Stick** liegt sie im Zynthian-Ordner **capture** (Zynthian-Weboberfläche → „Audio/Captures“).

Die Laufzeit steht oben in der Statuszeile (⏺ 12:34) und im Ruhebild, die REC-Taste pulsiert rot. Beenden genauso: REC 5 s halten. Beim Stoppen zeigt das Pult Länge und Speicherort.

**🎚 Aufnahme als: kompletter Mix / Einzelspuren** (System-Menü, direkt unter „Aufnahme starten“; nur umschaltbar, solange nichts aufgenommen wird):

- **Kompletter Mix** (Standard): eine WAV-Datei mit allem.
- **Einzelspuren:** ein eigener Ordner `BardenBeats_<Datum>` mit **Gesamt.wav** (alles, auch Zynthian-Synths) und je einer Datei für **Band**, **Kulisse**, **Live** (Eingänge, Mitspieler, Looper) und **Effekte**. Zum späteren Abmischen am Computer einfach alle Dateien an den Anfang legen. Zwischen den Spuren und Gesamt.wav kann es einen Versatz von ein paar Hundertstelsekunden geben – Spuren notfalls kurz an Gesamt.wav angleichen.

---

## 10. Fernbedienung am Handy

Handy ins selbe WLAN, dann im Browser öffnen:

**http://zynthian.local:8790**

Dort gibt es alle Tasten, die Drehregler (+/−), **alle Optionen** (Master/Slave, Tonart, Mikrofon, Pumpen …), die Aufnahme und die System-Knöpfe.

---

## 11. Zwischen Zynthian und die Bühne wechseln

- **Barden Beats (Vollbild):** Handy → „Barden Beats starten“ · per SSH `imres-modus imres`
- **Nur Zynthian:** BACK 3 s → System → „Zum Mischpult“ · CC 119 unter 64 · `imres-modus zynthian`
- **Was beim Einschalten startet:** Standard ist das **zuletzt offene Programm** (Barden Beats, Mischpult, DJ-Pult, Bard Hero oder Tekk-Maschine – was zuletzt mindestens 20 s lief). Ändern: System-Menü → „🔌 Beim Einschalten“ (SEL schaltet um: zuletzt offen · Barden Beats · Mischpult) oder im Mischpult unter Einstellungen → Spielen → ⏻ · per SSH `imres-modus start-letztes` / `start-imres` / `start-zynthian`. Mit ZynSimple entscheidet ZynSimple, Barden Beats stellt nur dort um.

## 12. Aktualisieren

Mit Internet: **MENU → F4 System → ⬇ Bühne aktualisieren** (oder Fernbedienung, oder per SSH `imres-modus aktualisieren`). Danach lädt die Seite von selbst neu.

- **Sicher:** Die neue Version entsteht zuerst daneben; erst wenn sie vollständig da ist, wird in einem Schritt getauscht. Bricht das Internet oder der Strom vorher ab, bleibt die alte Version unverändert – und ein halber Tausch wird beim nächsten Start von selbst repariert. Zwei Updates gleichzeitig gehen nicht.
- **Schon aktuell?** Dann meldet das Pult „die Bühne ist schon auf dem neuesten Stand“ und lädt nichts.
- **Alte Versionen:** Die letzten 5 werden aufgehoben, ältere und Reste abgebrochener Updates werden gelöscht. **↺ Vorige Version zurückholen** (im System-Menü, oder `imres-modus zurueck`) holt die letzte zurück, falls nach einem Update etwas nicht stimmt.
- **Einstellungen** (Belegung, Favoriten, Sets, Mischungen) liegen außerdem alle 2 Minuten als Sicherung auf der SD-Karte (Einstellungen → 💾 Sicherung).

---

## Wenn etwas nicht geht

- **Ruhebild braucht viel Leistung:** MENU → F4 System → **🖥 Grafikchip zum Zeichnen** (Test). Darunter steht, womit der Browser gerade zeichnet („Prozessor“ oder „Grafikchip“). Stürzt der Browser damit ab, schaltet sich der Test von selbst wieder aus.
- **Kurze Hänger / Aussetzer:** MENU → F4 System → **⏱ Hänger-Protokoll**. Es läuft immer mit und zeigt mit Uhrzeit, *was* gehakt hat: 🔊 Audio-Aussetzer im Zynthian (JACK), 🎵 Ton im Browser kam nicht hinterher, 🖐 Bedienung hing, 🔥 Prozessor voll, 🌡 Hitze oder ⚠ Unterspannung (zu schwaches Netzteil) – jeweils mit Last, Temperatur und was gerade lief. Davon ein Foto schicken, dann lässt sich die Ursache gezielt beheben.

- **Kein Ton:** Läuft der Zynthian-Ton sonst? Die Bühne nutzt JACK (wie der Zynthian). Einmal `imres-modus zynthian`, dann wieder `imres-modus imres`.
- **Tasten reagieren nicht:** `journalctl -u imres-buehne -n 50` zeigt, was los ist. Die Fernbedienung am Handy funktioniert trotzdem.
- **Läuft nicht im Takt / hinkt hinterher:** Optionen → Versatz erhöhen (z. B. 30 ms). Bei der TR-8S prüfen, ob „Clock Out“ an ist.
- **Ruckelt / knackt:** Im Pult weniger Spuren gleichzeitig laufen lassen. Der Raspberry Pi 5 ist schnell, aber Chromium mit vielen Instrumenten + Kulisse ist viel Arbeit.
- **Alles rückgängig machen:**
  ```
  systemctl disable --now imres-bruecke imres-start; systemctl stop imres-buehne; rm -r /etc/systemd/system/imres-* /etc/systemd/system/zynthian.service.d/imres.conf; systemctl daemon-reload
  ```

## Neu in 1.9

- **DIN-Buchse nie doppelt lesen:** Läuft noch der Zynthian-Dienst „ttymidi“ (er liest die Buchse fürs Mischpult), wartet
  Barden Beats, bis ZynSimple (ab 10.6) ihn anhält – höchstens ein paar Sekunden. Zwei Leser an einer Buchse teilen sich die
  Bytes zufällig, dann kämen die Handpan-Noten zerstückelt an. Im Handpan-Menü steht solange „DIN-Eingang: wartet (ttymidi)“.
