# Barden Beats: Die Bühne hört zu – Planungsdokument

Stand 7.12.2026 · Repo gansklebrig/Imres-tales-Public, Ordner `zynthian/` (Barden Beats 1.19) und `sprache/`

## Absicht

Vorbild ist die Seite **Bardy** (bardy_ai): Ein Mikro hört am Spieltisch mit, und Ort und Stimmung wechseln von selbst nach dem, was Spielleiter und Spieler sagen. Die Bühne kann davon schon mehr als Bardy: Sprachsteuerung mit Vosk, mehrere Stichwörter in einem Satz, Verneinung („Tiere aus“), Nachlernen bei „Falsch verstanden?“ und viele Orte, Wetter, Szenen und Geräusche.

Bisher muss man dafür aber eine Taste halten, und der Erkenner läuft im Browser mit, also im selben Programm, das den Ton macht. Das Ziel:

- Die Bühne hört **dauerhaft** zu, sobald ein Mikro da ist. Taste halten bleibt als zweiter Weg.
- **Überleitungs-Sätze:** Ein natürlicher Satz bewegt mehrere Ebenen auf einmal, zum Beispiel Ort, Wetter, Tageszeit und ein Geräusch.
- **Gründliches Anlernen** der eigenen Stimme, damit es „auf jeden Fall gut funktioniert“.
- Eigene Sätze anlernen: per Einsprechen am Gerät, per Eintippen am Handy oder in der Zentrale.

## Ziele

1. Ein eigener **Hör-Dienst** auf dem Zynthian: Vosk in Python, gedrosselt auf einen Kern, liest den Eingang direkt aus JACK.
2. Zwei Zuhör-Arten, im Menü wählbar: **dauernd** oder **Taste halten**. Grundwert: dauernd, sobald „Mikrofon-Eingang“ an ist.
3. **Überleitungs-Bibliothek** mit mindestens 150 eingebauten Wendungen, jede mit einer Liste von Aktionen. Dazu ein deutlich größerer Wortschatz je Ort, Wetter, Geräusch und Stimmung.
4. **Einhör-Runde** (ausführlich, ca. 10–12 min, unterbrechbar, je Stimme ein Profil).
5. **Eigene Sätze** speichern, mit drei Wegen dahin:
   - am Gerät „Jetzige Mischung als Satz“
   - Fernbedienung am Handy (Tab „Sätze“)
   - Zentrale (dieselbe Seite eingebettet)
6. Wie bei Bardy:
   - Regler **Wechsel-Empfindlichkeit**
   - Schalter **selbst wechseln** / **nur vorschlagen** (Vorschlag leuchtet auf, SEL übernimmt)
   - **Mindestabstand** zwischen Ortswechseln
   - **Hör-Protokoll** (was gehört, was ausgelöst, was verworfen)
7. Gilt in beiden Modi mit Kulisse: **Bühnen-Pult** (`lautenwerk.js`, `sprachBefehle`) und **Klangwelten** (`ambient.html`, `sprachBefehle`).

## Nicht-Ziele

- Kein Internet, keine Cloud. Whisper auf dem PC mit Grafikkarte kommt höchstens später als Zusatz, nicht jetzt.
- Kein Umschulen des Vosk-Modells selbst. Angelernt werden Zuordnungen, Schwellen und Ruhepegel.
- Nicht der Bild-Kachel-/Glas-Look von Bardy. Das ist ein eigenes, späteres Thema.
- Die Webseite am PC bleibt wie sie ist. Sie kann die neue Überleitungs-Bibliothek aber gratis mitnutzen, weil die Daten gemeinsam sind.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- **Ton-Aussetzer** durch den Erkenner. Ein Abreißen des Tons ist ein absolutes No-Go.
- **Ständiges Hin- und Herspringen** durch Gespräche am Tisch („Wald“ in einem Nebensatz soll nicht sofort alles umwerfen).
- Texteingabe am Gerät, Rückfrage-Dialoge, Blau, Menü-Verschachtelung.
- Eine Einhör-Runde, nach der es schlechter erkennt als vorher.

## Rahmen

- Raspberry Pi 5, ZynthianOS Vangelis, JACK. Die Bühne ist eine Webseite im Chromium-Kiosk mit der Brücke `imres-bruecke.py` (Port 8790, nur Standardbibliothek, Ereignisse per SSE an `/zyn/ereignisse`).
- Das Modell `sprache/vosk-model-small-de-0.15.tar.gz` (46 MB) und `wortschatz.gz` liegen schon im Klon auf dem Gerät.
- Alle Regeln des Zynthian-Skills gelten:
  - Auftritts-Modus: kein Download, kein Hintergrund-Lernen; Zuhören darf bleiben.
  - Dauertest-Vertrag
  - Tastenlicht über `karte()`
  - flüssiges Zeichnen
  - Regler-Konzept
  - Tipp-Flächen ≥ 40 px
  - deutsche Namen
  - `VERSION` erhöhen, `ANLEITUNG.md` nachziehen, Tests
- Leistung:
  - Hör-Dienst mit `nice 15`, `CPUAffinity` auf einen Kern, `CPUQuota` ca. 60 %.
  - Pausiert, solange die Wache Last-Not meldet.
  - Keine Arbeit im Ton-Faden.
  - Nur Stimme wird an Vosk verfüttert (Pegel-Tor), Stille kostet fast nichts.

## Ansätze (besprochen)

- **A. Vosk im Browser der Bühne (wie heute):** am wenigsten Arbeit. Rechnet aber dauerhaft im selben Programm wie der Ton → Aussetzer-Risiko. Verworfen für dauerndes Zuhören.
- **B. Eigener Hör-Dienst neben der Bühne – gewählt.** Python-Vosk läuft gedrosselt in einem eigenen Prozess und schickt nur Text samt Wort-Sicherheiten an die Brücke. Die vorhandene Auswertung in `sprache.js` wird weiterverwendet. Hängt der Dienst, läuft der Ton weiter.
- **C. Whisper auf dem Zynthian:** versteht freie Sprache besser, aber Rechenstöße auf allen Kernen und 2–5 s Verzug. Verworfen.
- (D. Whisper auf dem PC/GPU über WLAN: später möglicher Zusatz für zuhause.)

## Aufbau

### 1. Hör-Dienst `zynthian/imres_hoeren.py`

- **Start und Ende:** Die Brücke startet ihn als Kindprozess, solange die Bühne vorne ist und Zuhören an ist. Sie beendet ihn beim Programmwechsel. Kein eigener systemd-Dienst, das ist die Entscheidung des Baumeisters (weniger Dauerläufer).
- **Eingang:** JACK-Client (Paket `JACK-Client`, wie in der Tekk-Maschine), wählbarer Capture-Port (Grundwert: der Eingang, den „Mikrofon-Eingang“ heute nutzt). 48 kHz → 16 kHz mit numpy (Tiefpass und jedes 3. Sample) in einem Ringpuffer. Der JACK-Prozess-Callback kopiert nur.
- **Pegel-Tor:** Ruhepegel aus dem Stimmprofil, sonst gleitend gemessen. Nur über dem Tor (mit 300 ms Vorlauf und 600 ms Nachlauf) geht Ton an Vosk.
- **Erkenner:** `KaldiRecognizer` mit Grammatik (Stichwörter und Wendungen + `[unk]`), `SetWords(True)`. Für Anlernen und Einhör-Runde zusätzlich ein freier Erkenner, der nur in diesen Momenten Ton bekommt.
- **Grammatik:** Die Seite schickt sie per `POST /zyn/sprache/grammatik`, die Brücke reicht sie weiter. Unbekannte Wörter werden wie heute in `sprache.js` zerlegt (diese Logik nach Python übernehmen oder die Seite schickt sie schon zerlegt; empfohlen: die Seite schickt sie zerlegt, eine einzige Quelle).
- **Ausgabe:** über einen Unix-Datagramm-Socket an die Brücke, nicht blockierend. Ereignisse:
  - `{art:"teil", text}` (Zwischenstand, nur Anzeige)
  - `{art:"satz", text, woerter:[{word,conf,start,end}], pegel}`
  - `{art:"zustand", hoert, last}`
- **Push-to-talk:** Die Brücke schickt `halten` / `los`. Im Modus „Taste halten“ fließt nur dazwischen Ton.
- **Modell:** beim ersten Start mit Fortschritt nach `imres/sprache/modell/` entpacken (auf die Karte, nicht `/tmp`). Paket `vosk` per pip mit Fortschritt nachladen, wie die anderen Pakete beim ersten Start; `imres-modus pruefen` zeigt es.
- **Robust:** Stirbt der Dienst, startet die Brücke ihn nach 5 s neu (höchstens 3× in 5 min, dann Meldung „Zuhören pausiert“ und ein Fehlerbericht). Der Ton ist nie betroffen.

### 2. Brücke `imres-bruecke.py`

- `/zyn/sprache` (GET Stand, POST Einstellungen)
- `/zyn/sprache/grammatik`, `/zyn/sprache/saetze` (GET/POST eigene Sätze), `/zyn/sprache/profil`
- Weiterleitung der Ereignisse als SSE (`art:"sprache"`)
- Speicher im Datenordner `imres/sprache.json`: Einstellungen, eigene Sätze, Stimmprofile, gelernte Zuordnungen. So teilen sich Gerät, Handy und Zentrale einen Stand. Heute liegt das Gelernte im `localStorage` (`imres-sprache`); einmalig übernehmen.
- Einträge in `DAUERTEST_GESPERRT`: Sätze und Profil schreiben. Zuhören selbst darf im Dauertest laufen, es führt dann aber nichts aus (nur Protokoll).

### 3. `sprache/sprache.js`: Quelle „Brücke“

- `ImresSprache.einrichten({ ..., quelle: "bruecke" })`: kein Vosk im Browser. Die Ergebnisse kommen über die SSE-Ereignisse und laufen durch dasselbe `auswerten()` (längste Wendung, Verneinung, Sicherheit). Auf dem Zynthian wird das immer so geladen (heute: nur am Rechner oder per Sprechen-Knopf).
- Neu in `auswerten()` für das dauernde Zuhören:
  - **Wechsel-Empfindlichkeit** (Grundwert 50 %) verschiebt die Sicherheits-Grenzen (heute fest bei 0,62 / 0,7).
  - Einzelwort im Dauerbetrieb braucht mehr als im Satz und mehr als bei Taste halten.
  - **Mindestabstand** für Ortswechsel (Grundwert 20 s). Geräusche und Einschläge sind davon ausgenommen, haben aber eine eigene Sperre von 4 s je Geräusch.
  - **Bestätigung durch Wiederholung:** Ein Ortswechsel mit mittlerer Sicherheit wird erst ausgeführt, wenn ein zweiter Hinweis innerhalb von 15 s kommt (dasselbe Wort oder eine Überleitung dahin). Bis dahin wird er als Vorschlag angezeigt.
  - **Modus „nur vorschlagen“:** Nichts wird ausgeführt. Oben erscheint eine Vorschlags-Leiste (bis zu 3 Vorschläge, 12 s sichtbar), SEL oder Antippen übernimmt.
  - **Nachrangige Sicherheit für Gesprächswörter:** Wörter, die in der Störprobe der Einhör-Runde fälschlich auslösten, bekommen eine höhere Schwelle (siehe 5).

### 4. Überleitungen `sprache/ueberleitungen.js` (gemeinsam für Webseite und Zynthian)

Datenformat, ein Eintrag je Wendung:

```js
{ s: ["wir schlagen das lager auf", "wir rasten für die nacht", "lager aufschlagen"],
  tun: [["welt","lagerfeuer"], ["zeit","nacht"], ["geraeusch","grillen"]] }
```

- **Aktionsarten:** `welt`, `kulisse`, `wetter`, `zeit`, `szene`, `szene_aus`, `geraeusch`, `einschlag`, `stimmung` (Musik-Vorlage im Bühnen-Pult), `spannung`, `gehen`, `stille`, `zusatz`, `begleiter`, `aus`.
- **Jede Seite bildet die Arten auf ihre Funktionen ab** (`ambient.html` → `weltStarten`, `wetterSetzen` …; `lautenwerk.js` → `kulWahl`, `leben.wetter` …). Was eine Seite nicht kann, lässt sie still weg.
- **Lückenhafte Wendungen:** Zusätzlich zu wörtlichen Fassungen gibt es Schlüsselfolgen wie `["lager", "auf"]`, die innerhalb von 6 Wörtern in dieser Reihenfolge vorkommen müssen. So passt auch „Wir schlagen hier schnell unser Lager auf“.
- **Mindestens 150 eingebaute Wendungen** in Gruppen:
  - Reise und Ankunft
  - Rast und Nacht
  - Wetterumschwung
  - Kampfbeginn (z. B. „Würfelt Initiative“, „Zieht eure Waffen“) und Kampfende
  - Unheimliches
  - Stadt und Taverne
  - Wasser und Schiff
  - Unterreich und Höhle
  - Magie
  - Abschied
- Dazu für jeden Ort, jedes Wetter und jedes Geräusch **5–15 weitere Wörter** (`SPRACH_WELT`, `SPRACH_KUL` und neue `SPRACH_WETTER` / `SPRACH_GERAEUSCH` werden in eine gemeinsame Datei `sprache/wortschatz-buehne.js` verlegt).
- **Vorrang beim Zerlegen:** Längste Wendung zuerst. Überleitungen gehen vor einzelnen Stichwörtern. Eigene Sätze gehen vor eingebauten.

### 5. Einhör-Runde

Start: Menü „🎤 Stimme anlernen“, Profil wählen (Stimme 1–4, die App vergibt Namen wie „Stimme 1 · Barradin“, nie Texteingabe). Gesamtdauer ca. 10–12 min, in vier Teilen, jederzeit abbrechbar, Fortschritt bleibt erhalten.

1. **Raum (30 s):** 15 s Stille, dann 15 s normal erzählen (vorgegebener Text). Daraus werden Ruhepegel, Sprechpegel und das Tor bestimmt.
2. **Stichwörter (ca. 80 Wörter, je 2×):** alle Orte, Wetter, Tageszeiten, wichtige Geräusche und Befehlswörter. Für jedes wird die Ausgabe des *freien* und des *Grammatik*-Erkenners gespeichert:
   - Abweichende freie Ausgaben werden **Zuordnungen** (wie heute „gelernt“).
   - Die Grammatik-Sicherheit ergibt eine **Schwelle je Wort** für diese Stimme.
   - Wird ein Wort zweimal nicht oder falsch erkannt, kommt es ein drittes Mal mit dem Hinweis „etwas deutlicher“. Bleibt es schwach, wird es im Ergebnis gelb markiert.
3. **Überleitungen (ca. 30 Sätze, je 1×):** in natürlichem Tempo vorgelesen. Geprüft wird, ob die ganze Kette aus Stichwörtern stimmt. Fehlende Teile werden nachgelernt.
4. **Störprobe (60 s):** frei über irgendwas reden, ohne Absicht etwas auszulösen (Vorschlag: der letzte Spieleabend). Was hier trotzdem auslöst, bekommt eine höhere Schwelle im Dauerbetrieb.

- **Ergebnisblatt:** Erkennungsquote vorher/nachher je Teil, schwache Wörter, ein Knopf „schwache Wörter nochmal“.
- **Schutz:** Werden Schwellen und Zuordnungen schlechter als ohne Profil (gemessen in Teil 2 und 3 mit beiden Ständen), wird das Profil nicht übernommen und die Bühne sagt das.
- **Bedienung:**
  - SEL = weiter oder passt
  - BACK = nochmal
  - ALT+BACK = Runde unterbrechen
  - Mit „Taste halten“ spricht man, solange REC gedrückt ist; im Dauer-Modus wartet die Runde selbst auf Sprache.
  - LEDs: SEL warmweiß, BACK kupfer, REC grün, solange gehört wird.
- **Weiterlernen nebenbei:** Wählt man innerhalb von 20 s nach einer gehörten Äußerung von Hand einen anderen Ort, wird „gehört X → gemeint Y“ als Zuordnung mit niedrigem Gewicht gemerkt. Nach zweimal gleich wird es eine feste Zuordnung.

### 6. Eigene Sätze

- **Am Gerät:** Menü oder Hotkey „Jetzige Mischung als Satz“. Die Bühne nimmt den aktuellen Zustand (Welt bzw. Kulisse, Wetter, Zeit, laufende Szenen, Zusätze; optional ein Geräusch: „+ zuletzt gespieltes Geräusch“). Man spricht den Satz 2× (freier Erkenner), gespeichert wird der erkannte Wortlaut. Im Protokoll und am Handy kann man ihn später korrigieren.
- **Fernbedienung (`fern.html`, Tab „Sätze“):**
  - Liste eigener und eingebauter Sätze
  - neuen Satz eintippen und Aktionen aus Listen wählen (Ort, Wetter, Zeit, Geräusche …)
  - Satz testen (führt aus)
  - Löschen (in den `papierkorb`, rückgängig)
  - Der Hör-Protokoll-Tab zeigt die letzten 200 Einträge mit „daraus Satz machen“.
- **Zentrale:** Die Zentrale (Repo zynsimple) bekommt unter Barden Beats einen Eintrag „Sätze & Stimme“, der die Fernbedienungs-Seite einbettet. Das ist eine kleine Änderung im zynsimple-Repo (`MOB_GRUPPEN` beachten).

### 7. Bedien- und Hotkey-Konzept

Die Änderungen an der Belegung beider Modi (Bühnen-Pult, Klangwelten):

| Taste | Wirkung |
|---|---|
| **REC halten** (Wunsch des Nutzers, 7.12.). REC allein zeigt bisher nur einen Hinweis; Aufnahme bleibt ADMIN + REC 5 s. Zuhören startet beim Drücken (kein verlorenes erstes Wort), Auswertung beim Loslassen. Kommt ADMIN dazu: Sprechen verwerfen, Aufnahme-Countdown wie bisher. ALT + REC = Stille bleibt. Im Beat-Builder bleibt REC Live-Aufnahme. LED: grün, solange gehört wird. | Taste halten zum Sprechen, auch im Dauer-Modus (dann mit niedrigeren Schwellen, weil gewollt) |
| neue Aktion `zuhoeren` (frei belegbar, Grundwert: nicht belegt) | Zuhören an/aus, LED grün = hört, matt = aus |
| SEL, solange ein Vorschlag sichtbar ist | übernehmen |
| neue Aktion `vorschlag_weg` | Vorschläge verwerfen |
| neue Aktion `mischung_als_satz` | eigenen Satz einsprechen |

- **Statusleiste:** kleines 🎙-Symbol (grün = hört, glimmend = Stimme erkannt, grau = aus, rot nur bei echtem Fehler). Antippen öffnet die Sprach-Seite. Darunter läuft 3 s lang klein der zuletzt gehörte Text (abschaltbar).
- **Sprach-Seite im Menü:** eine flache Liste unter der Überschrift „🎙 Zuhören“. Kein neues Untermenü-Baum, nur die Unterlisten Protokoll, Stimmprofile und Einhör-Runde, je eine Ebene tief.

| Einstellung | Grundwert | Bereich | Schritt |
|---|---|---|---|
| Zuhören | dauernd | aus · Taste halten · dauernd | – |
| Eingang | wie Mikrofon-Eingang | JACK-Capture-Ports | – |
| Wechsel-Empfindlichkeit | 50 % | 10–100 % | 10 |
| Verhalten | selbst wechseln | selbst wechseln · nur vorschlagen | – |
| Mindestabstand Ortswechsel | 20 s | 0–120 s | 5 |
| Zweiter Hinweis nötig | an | an/aus | – |
| Gehörtes anzeigen | an | an/aus | – |
| Stimmprofil | alle | alle · Stimme 1–4 | – |
| Kulisse duckt beim Sprechen | aus | an/aus | – |

- **Regler** (Bank „FX“ bleibt, neue Belegungsmöglichkeiten für „gedrückt halten + drehen“): Wechsel-Empfindlichkeit und Mindestabstand. Drücken = Grundwert.
- **Tasten-Echo:** Ein ausgelöster Satz erscheint kurz oben im Echo-Feld (grün, „🎙 Lager aufschlagen → Lagerfeuer · Nacht · Grillen“).

### 8. Auftritt, Dauertest, Fehler

- **Auftritts-Modus:**
  - Zuhören läuft weiter.
  - Kein Entpacken, kein pip, kein Nachlernen-Speichern im Hintergrund (nur im Speicher, beim Verlassen des Modus schreiben).
  - Einhör-Runde gesperrt mit Hinweis.
- **Dauertest:** Der Hör-Dienst läuft. Die Seite führt nichts aus und schreibt nur ins Protokoll. Das zufällige Tastendrücken trifft `zuhoeren` und `sprechen`, aber nie die Einhör-Runde oder das Satz-Speichern.
- **Fehlerbericht** (wie bei allen Apps) bei:
  - Absturz des Hör-Dienstes
  - JACK-Port fehlt
  - Modell fehlt
  - Last über 60 % auf seinem Kern länger als 30 s (er drosselt sich dann selbst: höchstens 1 von 2 Äußerungen auswerten, Meldung im Protokoll)

## Tests

- `tests/hoeren_test.py`:
  - Hör-Dienst mit einer Test-WAV statt JACK (Umgebungsvariable `IMRES_HOEREN_DATEI`)
  - prüft Grammatik-Wechsel, Pegel-Tor, Halten/Los und Neustart nach Absturz durch die Brücke
  - ohne echtes Modell mit einer Attrappe, wenn `vosk` fehlt
- `tests/sprache_auswerten_test` (Node oder Playwright, wie im Repo üblich): feste Wortlisten mit Sicherheiten → erwartete Aktionen. Abgedeckt sind Überleitungen, Lücken-Wendungen, Mindestabstand, zweiter Hinweis, Vorschlags-Modus, Verneinung, eigene Sätze vor eingebauten.
- **Datenprüfung der Überleitungen:** Jede Aktion zeigt auf etwas, das es gibt. Keine Wendung ist doppelt mit verschiedenen Zielen. Jedes Wort ist im Wortschatz oder zerlegbar.
- **Leistungsmessung** (`tests/leistung_messen.py` erweitern): Last des Hör-Dienstes bei Stille und bei Dauersprechen. Ziel: < 3 % bei Stille, < 50 % eines Kerns beim Sprechen. Keine zusätzlichen Aussetzer in der Wache über 30 min.
- **Einhör-Runde** im Zufallstest ohne Sackgasse. BACK, STOP und MENU funktionieren dort.

## Offen für den Baumeister

- Genaue Wortlisten und die 150+ Überleitungen: sorgfältig schreiben, im Stil der vorhandenen `sprachBefehle`.
- Ob der freie Erkenner dauerhaft geladen bleibt oder nur bei Bedarf (Speicher: ca. 150 MB je Erkenner-Instanz prüfen).
- Feinwerte von Tor, Vorlauf und Schwellen nach Messung.
- Englisch: wie heute nur deutsche Stichwörter.

## Später (nicht jetzt)

- Stimm-Fingerabdruck je Wort (MFCC-Muster) als zusätzlicher Fänger, falls die Zuordnungen nicht reichen. Ausprobieren, wenn nötig.
- Whisper über den PC mit Grafikkarte.
- Bild-Kacheln und Glas-Look wie bei Bardy.
- Szenen mit „erlaubten Orten und Stimmungen“ wie bei Bardy (Abend-Ablauf `szene_weiter` gibt es schon und könnte das tragen).
