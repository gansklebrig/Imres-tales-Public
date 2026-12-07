# Bühne hört zu – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Barden Beats hört auf dem Zynthian dauerhaft (oder per REC halten) zu und schaltet aus gesprochenen Sätzen mehrere Ebenen (Ort, Wetter, Zeit, Geräusch …) zugleich, mit gründlicher Einhör-Runde und eigenen Sätzen.

**Architecture:** Neuer Python-Hör-Dienst `imres_hoeren.py` (Vosk, JACK-Eingang, Pegel-Tor) als Kindprozess der Brücke. Die Brücke reicht erkannte Sätze per SSE an die Seite. `sprache/sprache.js` wertet sie mit der vorhandenen Logik aus, erweitert um Überleitungen, Lücken-Wendungen, Empfindlichkeit, Mindestabstand, zweiten Hinweis und Vorschläge. Die Auswertung wird als reine Funktion herausgelöst, damit sie mit Node testbar ist.

**Tech Stack:** Python 3 (Brücke: nur Standardbibliothek; Hör-Dienst: vosk, numpy, JACK-Client in eigener venv), Vanilla-JS, Node 20 (Tests), Playwright (Bild-Tests, nur CI).

**Spec:** `zynthian/docs/superpowers/specs/2026-12-07-buehne-hoert-zu-design.md`

## Global Constraints

- Alles auf Deutsch: Oberfläche, Kommentare, Datei-, Funktions- und Variablennamen.
- Kein Blau, keine Rückfrage-Dialoge, keine Texteingabe am Gerät, kein neuer Untermenü-Baum, Tipp-Flächen ≥ 40 px.
- Der Ton darf nie leiden: kein Vosk im Browser auf dem Zynthian, der Hör-Dienst läuft mit `nice 15`, auf einem Kern (`os.sched_setaffinity` auf Kern 3) und mit Pegel-Tor.
- Tastenlicht nur über die vorhandenen LED-Funktionen in `zyn.js` (`ledsMelden`, Farben aus der Tabelle des Skills).
- Aufnahme bleibt ADMIN + REC 5 s. REC allein gehalten = sprechen. ALT + REC = Stille. Im Beat-Builder bleibt REC Live-Aufnahme.
- Auftritts-Modus: kein pip, kein Entpacken, Profile nur im Speicher. Dauertest: nichts ausführen, nur protokollieren.
- Speicherort: `<Ordner von OPT_DATEI>/sprache.json` und `<…>/sprache/` (Modell, venv, Protokoll).
- `zynthian/VERSION` → `1.20`, `ANLEITUNG.md` bekommt „Neu in Version 1.20“.
- Tests laufen mit `bash zynthian/tests/pruefen.sh`, ohne Gerät und ohne echtes Modell.

## Review Focus

1. **Musik am Mikro (Band spielt, Kulisse aus der Box):** Es darf nichts auslösen, solange niemand spricht. → Test in Task 2 (`gesprächswörter mit niedriger Sicherheit lösen nichts aus`) und Task 3 (Tor schließt bei gleichmäßigem Rauschen/Ton).
2. **Hör-Dienst fehlt oder stürzt dauernd ab** (vosk nicht installiert, Modell fehlt, JACK-Port weg): Die Bühne läuft normal weiter und zeigt 🎙 grau oder rot mit einem Satz, keine Schleife. → Test in Task 4 (Neustart-Grenze 3 in 5 min).
3. **REC kurz angetippt, ohne zu sprechen:** nichts passiert außer dem Hinweis, keine Aufnahme. → Test in Task 5 (Playwright).
4. **Zwei Orte im selben Satz** („wir verlassen die Taverne und gehen in den Wald“): Der letzte genannte Ort gewinnt, „verlassen“ stoppt den ersten nicht nachträglich. → Test in Task 2.
5. **Eigene Sätze von Handy und Gerät gleichzeitig gespeichert:** Keine Liste wird überschrieben, die Brücke schreibt atomar und führt zusammen. → Test in Task 4.

---

### Task 1: Überleitungen und großer Wortschatz (Daten)

**Files:**
- Create: `sprache/ueberleitungen.js`, `sprache/wortschatz-buehne.js`
- Create: `zynthian/tests/sprache_daten_test.js`
- Modify: `ambient.html:2913-2919` (`SPRACH_WELT` → aus `wortschatz-buehne.js` lesen), `lautenwerk.js` (`SPRACH_KUL` ebenso)

**Interfaces:**
- Produces:
  - `window.ImresUeberleitungen = [{ s: string[], folge?: string[][], tun: [art, id][] , gruppe: string }]`. `s` = wörtliche Fassungen (klein, ohne Satzzeichen); `folge` = Schlüsselfolgen, die innerhalb von 6 Wörtern in Reihenfolge vorkommen müssen.
  - `window.ImresWortschatz = { welt: {id: string[]}, kulisse: {id: string[]}, wetter: {id: string[]}, geraeusch: {id: string[]}, zeit: {id: string[]}, stimmung: {id: string[]} }`.
  - Beide Dateien funktionieren auch in Node (`module.exports` wenn vorhanden).
- Aktionsarten (`art`): `welt kulisse wetter zeit szene szene_aus geraeusch einschlag stimmung spannung gehen stille zusatz begleiter aus`.

- [ ] **Step 1: Test schreiben** `sprache_daten_test.js` (Node, ohne Abhängigkeiten): lädt beide Dateien und die IDs aus `ambient.html` (`WELTEN`, `WETTER`, `GERAEUSCHE`, `EINSCHLAEGE`, `SZENEN`, per Regex `id: "…"` in den jeweiligen Blöcken) und aus `lautenwerk.js` (`KUL_ZEIGEN`, `T.vorlagen`-Schlüssel). Prüfungen:
  - `ImresUeberleitungen.length >= 150`
  - jede Gruppe aus der Spec hat ≥ 8 Einträge
  - jedes `[art,id]` zeigt auf eine existierende ID der Art
  - keine Fassung kommt zweimal mit verschiedenem `tun` vor
  - jeder Ort und jedes Wetter hat ≥ 5 Wörter in `ImresWortschatz`
  - Gegenprobe: „würfelt initiative“ enthält `["stimmung","kampf"]`, „wir schlagen das lager auf“ enthält `["welt","lagerfeuer"]` und `["zeit","nacht"]`
- [ ] **Step 2:** `node zynthian/tests/sprache_daten_test.js` → FAIL (Dateien fehlen)
- [ ] **Step 3:** Daten schreiben: ≥ 150 Wendungen in den 10 Gruppen der Spec, im Ton der vorhandenen `sprachBefehle`, und die vorhandenen Listen `SPRACH_WELT` und `SPRACH_KUL` in `wortschatz-buehne.js` verlegen und je Ort auf 5–15 Wörter erweitern. `ambient.html` und `lautenwerk.js` lesen die Listen von dort (Rückfall auf ihre alten Listen, wenn die Datei fehlt).
- [ ] **Step 4:** Test → PASS. In `pruefen.sh` eintragen: `echo "== Sprach-Daten"; node tests/sprache_daten_test.js`. Achtung: `pruefen.sh` läuft aus `zynthian/`, der Sparse-Checkout in `barden-beats-test.yml` muss `sprache`, `ambient.html` und `lautenwerk.js` mit auschecken.
- [ ] **Step 5: Commit** `feat(sprache): Überleitungen und großer Wortschatz`

### Task 2: Auswertung als reine Funktion

**Files:**
- Create: `sprache/auswerten.js`
- Modify: `sprache/sprache.js:278-317` (`auswerten` ruft `ImresAuswerten.planen` und führt das Ergebnis aus)
- Test: `zynthian/tests/sprache_auswerten_test.js`

**Interfaces:**
- Consumes: Task 1 (`ImresUeberleitungen`, Befehle wie heute `{p, text, tun, aus, ausText, art?, id?}`)
- Produces:
  - `ImresAuswerten.karteBauen(befehle, ueberleitungen, eigene) -> Karte` (eigene Sätze haben Vorrang vor Überleitungen, Überleitungen vor Stichwörtern)
  - `ImresAuswerten.planen(woerter: {word, conf}[], karte, kontext) -> { tun: Fund[], vorschlag: Fund[], verworfen: Fund[], grund: string }`
  - `kontext = { modus: "dauernd"|"halten", empf: 10..100, verhalten: "selbst"|"vorschlagen", abstandS: number, zweiterHinweis: bool, jetzt: ms, letzterOrtswechsel: ms, offeneHinweise: Map, profil: {zuordnung:{gehört:gemeint}, schwelle:{wort:number}, vorsicht:{wort:number}} }`
  - `Fund = { k, b, neg, sicher, ort: bool }`; `ort` = true für `welt` und `kulisse`.
- Schwellen (Grundwerte, Empfindlichkeit 50 %):
  - halten: Satz 0,62, Einzelwort 0,70
  - dauernd: Satz 0,72, Einzelwort 0,85
  - Empfindlichkeit verschiebt alle Schwellen um `(50 − empf) × 0,004`
  - Profil-Schwelle je Wort ersetzt den Grundwert
  - `vorsicht` addiert
  - „mittlere Sicherheit“ = bis 0,1 über der Schwelle

- [ ] **Step 1: Test schreiben**, einzelne Fälle mit erwartetem Ergebnis:
  - wörtliche Überleitung → alle Aktionen in `tun`
  - Lücken-Wendung „wir schlagen hier schnell unser lager auf“ → Lagerfeuer
  - Verneinung „tiere aus“ wie heute
  - Mindestabstand: Ortswechsel 10 s nach dem letzten → `vorschlag`, Geräusch daneben → `tun`
  - zweiter Hinweis: mittlere Sicherheit einmal → `vorschlag`, gleicher Ort innerhalb 15 s nochmal → `tun`
  - `verhalten: "vorschlagen"` → nie `tun`, nur `vorschlag` (höchstens 3)
  - Review Focus 1: Gesprächswörter mit conf 0,55 im Dauer-Modus → nichts
  - Review Focus 4: „wir verlassen die taverne und gehen in den wald“ → Taverne aus, Wald an, Wald zuletzt
  - Profil-Zuordnung „taferne“ → Taverne
  - eigener Satz schlägt gleichlautende Überleitung
- [ ] **Step 2:** `node zynthian/tests/sprache_auswerten_test.js` → FAIL
- [ ] **Step 3:** `auswerten.js` schreiben. Die Logik „längste Wendung, Füllwörter, NEG_VOR/NEG_NACH/POS_WORT“ aus `sprache.js` hierher verlegen (dort nur noch Aufruf). Lücken-Wendungen: nach dem wörtlichen Durchlauf über die übrigen Wörter suchen, Fenster 6.
- [ ] **Step 4:** Test → PASS. `pruefen.sh` ergänzen. Am PC muss `sprache.js` unverändert funktionieren (Taste halten): kurz im Browser mit `ambient.html` prüfen oder die Playwright-Prüfung von Task 5 abwarten.
- [ ] **Step 5: Commit** `feat(sprache): Auswertung mit Überleitungen, Empfindlichkeit, Vorschlägen`

### Task 3: Hör-Dienst `imres_hoeren.py`

**Files:**
- Create: `zynthian/imres_hoeren.py`, `zynthian/tests/hoeren_test.py`, `zynthian/tests/daten/sprache_probe.wav` (≤ 200 kB: 2 s Stille, 1,5 s Sinus-Rauschgemisch, 2 s Stille)

**Interfaces:**
- Aufruf: `imres_hoeren.py --sock <bruecke.sock> --ein <steuer.sock> --modell <ordner> [--port <jack-port>] [--datei <wav>] [--attrappe]`
- Eingehend (Datagramm, JSON):
  - `{"art":"grammatik","woerter":[...]}`
  - `{"art":"modus","wert":"dauernd"|"halten"|"aus"}`
  - `{"art":"halten"}` / `{"art":"los"}`
  - `{"art":"frei","an":bool}`
  - `{"art":"tor","ruhe_db":float,"sprache_db":float}`
  - `{"art":"ende"}`
- Ausgehend:
  - `{"art":"teil","text"}`
  - `{"art":"satz","text","woerter":[{word,conf,start,end}],"pegel":db,"frei":bool}`
  - `{"art":"pegel","db"}` (höchstens 5× je Sekunde, nur wenn `frei` oder Einhör-Runde)
  - `{"art":"zustand","hoert":bool,"last":float,"fehler":str|null}`
- Reine, testbare Teile:
  - `herunterrechnen(block: np.ndarray, rate_ein=48000) -> np.ndarray int16 16 kHz`
  - `class Tor(vorlauf_ms=300, nachlauf_ms=600)` mit `.fuettern(block_db, jetzt) -> "zu"|"auf"|"schliesst"`
  - `pegel_db(block) -> float`
- `--attrappe`: ohne vosk; meldet je Tor-Abschnitt einen `satz` mit `text="attrappe"`.

- [ ] **Step 1: Test schreiben** `hoeren_test.py`:
  - `herunterrechnen` liefert ein Drittel der Länge
  - Tor bleibt bei Stille zu und öffnet beim Rauschabschnitt; Vorlauf und Nachlauf in Samples prüfen
  - gleichmäßiger Dauerton über 10 s → Tor schließt nach dem Lernen des gleitenden Ruhepegels wieder (Review Focus 1)
  - Prozess mit `--datei` und `--attrappe` starten: genau 1 `satz`, im Modus `halten` ohne `halten`-Befehl 0 Sätze, nach `ende` beendet er sich in < 2 s
- [ ] **Step 2:** `python3 zynthian/tests/hoeren_test.py` → FAIL
- [ ] **Step 3:** Implementieren.
  - Beim Start `os.nice(15)` und `os.sched_setaffinity(0, {3})` (wenn möglich, sonst still weiter).
  - JACK-Callback kopiert nur in einen `collections.deque` mit fester Länge. Die Arbeit läuft in einem eigenen Faden.
  - Grammatik-Wechsel baut den `KaldiRecognizer` neu.
  - `frei` führt einen zweiten Erkenner ohne Grammatik, der nur Ton bekommt, solange `frei` an ist.
  - Lastmessung über `time.process_time()`. Über 60 % länger als 30 s: nur jede zweite Äußerung auswerten und `zustand.fehler="drosselt"` melden.
- [ ] **Step 4:** Test → PASS. `pruefen.sh` ergänzen (numpy fehlt in CI? dann `pip install numpy` im Workflow-Schritt ergänzen).
- [ ] **Step 5: Commit** `feat(zynthian): Hör-Dienst mit Pegel-Tor`

### Task 4: Brücke – Hör-Dienst verwalten, Sprach-Speicher, Endpunkte

**Files:**
- Modify: `zynthian/imres-bruecke.py` (neuer Abschnitt `# ---------- Sprache ----------`, Routen in `do_GET` und `do_POST`, `DAUERTEST_GESPERRT`)
- Test: `zynthian/tests/sprache_bruecke_test.py` (Stil wie `seiten_waechter_test.py`: Brücke als Modul mit `--test --kein-midi`)

**Interfaces:**
- Consumes: Task 3 (Aufruf und Socket-Nachrichten)
- Produces (HTTP, JSON):
  - `GET /zyn/sprache` → `{einstellungen, zustand, eigene: [...], profile: {...}, protokoll: [...letzte 200]}`
  - `POST /zyn/sprache {einstellungen:{…}}` (nur bekannte Schlüssel, Bereiche aus der Spec-Tabelle)
  - `POST /zyn/sprache/grammatik {woerter}`
  - `POST /zyn/sprache/taste {was:"halten"|"los"|"frei_an"|"frei_aus"}`
  - `POST /zyn/sprache/saetze {neu|loeschen|zurueck}` (Löschen → `papierkorb` in `sprache.json`, `zurueck` holt den letzten)
  - `POST /zyn/sprache/profil {stimme, profil}`
  - `POST /zyn/sprache/protokoll {eintrag}` (die Seite meldet, was ausgeführt oder verworfen wurde)
- SSE: `{"art":"sprache", ...Nachricht vom Hör-Dienst}`
- Funktionen:
  - `sprache_laden() -> dict`
  - `sprache_speichern(aenderung: Callable[[dict], None])` (unter Sperre: lesen, ändern, in temporäre Datei schreiben, `os.replace`)
  - `hoeren_soll() -> bool` (Bühne vorne und `zuhoeren != "aus"` und Modell und venv vorhanden)
  - `hoeren_waechter()` (Faden, alle 2 s; Neustart nach 5 s, höchstens 3× in 5 min, dann `zustand.fehler="pausiert"` und Fehlerbericht über den vorhandenen Bericht-Weg)
- Einstellungsschlüssel und Grundwerte: `zuhoeren:"dauernd"`, `eingang:""`, `empf:50`, `verhalten:"selbst"`, `abstandS:20`, `zweiterHinweis:true`, `gehoertZeigen:true`, `stimme:"alle"`, `ducken:false`.
- Einmalige Übernahme: Die Seite schickt beim ersten Start ihr `localStorage["imres-sprache"].gelernt` als Profil „alle“ (`POST /zyn/sprache/profil`). Die Brücke merkt sich `uebernommen:true`.

- [ ] **Step 1: Test schreiben**:
  - Einstellungen außerhalb der Bereiche werden verworfen
  - Review Focus 5: zwei gleichzeitige `saetze.neu` aus zwei Fäden → beide vorhanden
  - Löschen und `zurueck` stellt wieder her
  - Review Focus 2: `hoeren_waechter` mit einem Fake-Befehl, der sofort endet → nach 3 Neustarts in 5 min `pausiert`, kein vierter Start
  - im Dauertest liefert `POST /zyn/sprache/saetze` `ok:false`
  - Auftritts-Modus: `sprache_speichern` für Profile schreibt nicht auf die Karte, sondern merkt im Speicher und schreibt beim Ausschalten
- [ ] **Step 2:** `python3 zynthian/tests/sprache_bruecke_test.py` → FAIL
- [ ] **Step 3:** Implementieren. Der Start läuft über `[venv/bin/python, imres_hoeren.py, …]`, `stdin`/`stdout` DEVNULL, Protokoll nach `sprache/hoeren.log` (rotiert bei 1 MB). Sockets in `/tmp/imres-hoeren-*.sock`, über `IMRES_HOEREN_SOCK` umstellbar.
- [ ] **Step 4:** Test → PASS, `pruefen.sh` ergänzen
- [ ] **Step 5: Commit** `feat(bruecke): Sprache – Hör-Dienst, Speicher, Endpunkte`

### Task 5: Seite – Quelle „Brücke“, REC halten, 🎙-Anzeige, Vorschläge, Menü „🎙 Zuhören“

**Files:**
- Modify: `sprache/sprache.js` (Option `quelle:"bruecke"`; dann kein `modellHolen`/`mikroOeffnen`, sondern SSE-Ereignisse `art:"sprache"` → `planen` → ausführen; Grammatik per POST)
- Modify: `zynthian/zyn.js`:
  - `zgTaste`/REC-Zweig: REC allein `druck` → `/zyn/sprache/taste halten`, `los` → `los`. ADMIN dazu → `los` mit `verwerfen:true`, dann wie bisher `recHaltStart`.
  - `recHinweis` nur, wenn < 0,45 s und nichts gehört
  - Statusleiste 🎙
  - Vorschlags-Leiste (SEL übernimmt, solange sichtbar)
  - Menü-Abschnitt „🎙 Zuhören“ mit den Zeilen der Spec-Tabelle
  - LEDs: REC grün `#30d050`, solange gehalten wird
  - Tasten-Echo für ausgelöste Sätze
  - zuletzt gehörter Text 3 s klein unter der Leiste (Einstellung `gehoertZeigen`)
  - „Kulisse duckt beim Sprechen“ über das vorhandene `kulFaktor` (nur, solange REC gehalten wird oder das Tor offen ist)
  - Regler „halten + drehen“: neue Belegungen „🎙 Empfindlichkeit“ und „🎙 Abstand“ in der Belegungsliste der Regler, drücken = Grundwert (50 % / 20 s)
  - neue Aktionen in `tasten-aktionen.json` (`zuhoeren`, `vorschlag_weg`, `mischung_als_satz`), Farben in der Aktionsfarben-Tabelle bei `sprechen`
- Modify: `ambient.html` und `lautenwerk.js`: Sie laden `sprache.js` auf dem Zynthian immer mit `quelle:"bruecke"` (Erkennung über `document.documentElement.classList.contains("zyn")`). Jede Seite bildet die Aktionsarten in `ImresAuswerten`-Befehlen mit `art`/`id` ab, sodass Überleitungen ihre Funktionen finden.
- Modify: `zynthian/tests/menue_test.py` (Playwright)

**Interfaces:**
- Consumes: Task 2 (`planen`, `karteBauen`), Task 4 (Endpunkte, SSE)
- Produces: `ImresSprache.zustand() -> {hoert, quelle, letzter}`, `ImresSprache.mischungAlsSatz()` (für Task 7), `ImresSprache.frei(an: bool, beiSatz: fn)` (für Task 6)

- [ ] **Step 1: Test schreiben** in `menue_test.py` (Playwright, SSE-Ereignisse über einen Test-Endpunkt einspielen, den die Brücke nur mit `--test` hat: `POST /zyn/test/sse`):
  - Ein eingespielter Satz „wir schlagen das lager auf“ mit conf 0,9 → Klangwelt Lagerfeuer läuft, Echo zeigt den Satz
  - `verhalten:"vorschlagen"` → Vorschlags-Leiste sichtbar, SEL → ausgeführt
  - Review Focus 3: REC 0,2 s antippen ohne Satz → keine Aufnahme, Hinweis
  - REC halten → `/zyn/sprache/taste` bekam `halten`, dann `los`; REC-LED grün während des Haltens
  - ADMIN + REC 5 s → Aufnahme wie bisher
  - Menü „🎙 Zuhören“: jede Zeile ändert ihren Wert per SEL und Regler
  - Zufallstest bleibt grün
- [ ] **Step 2:** Lokal `python3 zynthian/tests/menue_test.py` (mit Playwright) → FAIL
- [ ] **Step 3:** Implementieren. Zeichnen nur für geänderte Teile (Leiste, Vorschlags-Leiste als eigene Elemente, kein Neuaufbau des Pults).
- [ ] **Step 4:** Test → PASS. Zusätzlich `node --check` über alle geänderten JS-Dateien.
- [ ] **Step 5: Commit** `feat(buehne): Zuhören über den Hör-Dienst, REC halten zum Sprechen`

### Task 6: Einhör-Runde

**Files:**
- Create: `zynthian/sprach_profil.py` (reine Rechnung, von der Brücke genutzt), `zynthian/tests/sprach_profil_test.py`
- Create: `sprache/einhoeren.js` (Ablauf und Anzeige; wird von `zyn.js` bei Bedarf geladen)
- Modify: `zynthian/imres-bruecke.py`: `POST /zyn/sprache/einhoeren {was:"start"|"probe"|"fertig", …}` ruft `sprach_profil`
- Modify: `zynthian/zyn.js`: Menüzeile „🎤 Stimme anlernen“, Tasten SEL/BACK/ALT+BACK/REC in der Runde, LEDs

**Interfaces:**
- `sprach_profil.raum(ruhe_db: list[float], sprache_db: list[float]) -> {"ruhe_db","sprache_db","tor_db"}` (Tor = Ruhe + 0,35 × Abstand, mindestens Ruhe + 6 dB)
- `sprach_profil.stichwort(ziel: str, freie: list[str], grammatik: list[(str, float)]) -> {"zuordnungen": list[str], "schwelle": float|None, "schwach": bool}` (Schwelle = 0,9 × kleinste richtige Sicherheit, zwischen 0,5 und 0,9)
- `sprach_profil.stoerprobe(funde: list[(str, float)]) -> {wort: zusatz}` (Zusatz 0,1 je Fehlauslösung, höchstens 0,25)
- `sprach_profil.vergleichen(ohne: list[bool], mit: list[bool]) -> bool` (übernehmen nur, wenn `sum(mit) >= sum(ohne)`)
- Ablauf in `einhoeren.js`:
  - Teil 1: 15 s still, 15 s Vorlesetext
  - Teil 2: ca. 80 Stichwörter aus `ImresWortschatz`, je 2×, bei Fehlschlag ein 3. Mal
  - Teil 3: 30 Überleitungen, je 1×
  - Teil 4: 60 s Störprobe
  - Ergebnisblatt
  - Fortschritt nach jedem Wort per `POST /zyn/sprache/einhoeren {was:"probe"}`, so geht ein Abbruch nicht verloren
  - Stimmen 1–4 mit vergebenen Namen „Stimme 1 · Barradin“, „· Friedrich“, „· Echo“, „· Ezekiel“
- Weiterlernen nebenbei (Spec 5, letzter Punkt): in `sprache.js`. Wählt man von Hand innerhalb von 20 s einen anderen Ort, gibt es `POST /zyn/sprache/profil {stimme:"alle", lernen:{gehoert, gemeint}}`. Die Brücke zählt; ab 2× gleich wird es eine feste Zuordnung.

- [ ] **Step 1: Test schreiben** `sprach_profil_test.py`:
  - Raum: Ruhe −60 dB / Sprache −30 dB → Tor −49,5 dB
  - Raum: Ruhe −40 / Sprache −36 → Tor −34 (mindestens +6)
  - Stichwort: „taverne“ mit frei [„taferne“, „taverne“] → Zuordnung [„taferne“]
  - Stichwort: Grammatik-Sicherheiten [0,8; 0,7] → Schwelle 0,63
  - Stichwort: beide falsch → `schwach`
  - Störprobe: 3 × „wald“ → 0,25
  - Vergleichen: schlechter → False
- [ ] **Step 2:** Test → FAIL
- [ ] **Step 3:** Implementieren. In `menue_test.py` einen Lauf der Runde mit eingespielten SSE-Sätzen bis zum Ergebnisblatt ergänzen (Zufallstest: keine Sackgasse, BACK/STOP/MENU gehen).
- [ ] **Step 4:** Tests → PASS
- [ ] **Step 5: Commit** `feat(buehne): Einhör-Runde mit Stimmprofilen`

### Task 7: Eigene Sätze – am Gerät, Handy, Zentrale

**Files:**
- Modify: `sprache/sprache.js` (`mischungAlsSatz`: Zustand der Seite holen über den neuen Haken `einrichten({ zustandHolen: () => tun[] })`, 2× frei einsprechen, gleicher Wortlaut ≥ 1× → speichern)
- Modify: `ambient.html`, `lautenwerk.js` (`zustandHolen` liefern: Welt bzw. Kulisse, Wetter, Zeit, laufende Szenen, Zusätze, zuletzt gespieltes Geräusch nur, wenn es in den letzten 30 s lief)
- Modify: `zynthian/fern.html` (Tabs „Sätze“ und „Gehört“: Liste, neuer Satz mit Eingabefeld und Auswahllisten aus `GET /zyn/sprache` plus Listen der Seite, Testen über `POST /zyn/sprache/test {tun}` → SSE `art:"sprache_test"`, Löschen und Rückgängig, „daraus Satz machen“)
- Modify: `zynthian/imres-bruecke.py` (`GET /zyn/sprache/listen` liefert die IDs und Namen, die die Seite beim Start per `POST /zyn/sprache/listen` hinterlegt; `POST /zyn/sprache/test`)
- Zentrale: separates Repo `gansklebrig/zynsimple`, `dj/www/zentrale.html`: Eintrag „Sätze & Stimme“ unter Barden Beats, iframe auf `http://<ip>:8790/zyn/fern#saetze`, in `MOB_GRUPPEN` aufnehmen. Eigener Commit und eigene Versionsnummer dort, `tests/zentrale_test.py` grün.
- Test: `zynthian/tests/sprache_bruecke_test.py` erweitern, `menue_test.py` erweitern

- [ ] **Step 1: Tests schreiben**:
  - `POST /zyn/sprache/saetze {neu:{s:["unser lager"], tun:[["welt","lagerfeuer"]]}}` → in `GET` vorhanden
  - Playwright: eingespielter Satz „unser lager“ → Lagerfeuer
  - fern.html (Playwright, 390 px breit): Tab „Sätze“ sichtbar, Satz anlegen, Liste zeigt ihn, nichts scrollt seitlich, Tipp-Flächen ≥ 40 px
- [ ] **Step 2:** Tests → FAIL
- [ ] **Step 3:** Implementieren
- [ ] **Step 4:** Tests → PASS (beide Repos)
- [ ] **Step 5: Commit** (je Repo) `feat: eigene Sätze am Gerät, Handy und in der Zentrale`

### Task 8: Einrichten, Prüfen, Version, Anleitung

**Files:**
- Modify: `zynthian/install.sh`, `zynthian/imres-modus` (`einrichten`: venv `<daten>/sprache/venv --system-site-packages`, `pip install vosk numpy JACK-Client` mit `SCHRITT n/m`, Modell aus `seite/sprache/vosk-model-small-de-0.15.tar.gz` nach `<daten>/sprache/modell/` entpacken, vorher Platz prüfen (≥ 300 MB); im Auftritts-Modus überspringen; abgebrochenes Entpacken in `modell.teil` erkennen und neu beginnen. `pruefen`: vosk, Modell, letzter `hoeren.log`-Fehler)
- Modify: `zynthian/zyn.js`: Ist der Hör-Dienst noch nicht eingerichtet, zeigt die Menüzeile „🎙 Zuhören einrichten (ca. 60 MB)“, ein Tipp startet `POST /zyn/sprache/einrichten` mit Fortschritt im Bild
- Modify: `zynthian/VERSION` → `1.20`, `zynthian/ANLEITUNG.md` („Neu in Version 1.20“ ganz oben, Tastentabellen: REC halten = sprechen), `zynthian/tests/pruefen.sh`, `.github/workflows/barden-beats-test.yml` (Sparse-Checkout erweitern, numpy)
- Modify: `zynthian/tests/leistung_messen.py`: Messung des Hör-Dienstes (Ziel aus der Spec: < 3 % bei Stille, < 50 % eines Kerns beim Sprechen). Das Ergebnis wird am Gerät gelesen.

- [ ] **Step 1:** `bash -n` über die geänderten Skripte. Probelauf von `imres-modus einrichten` mit `IMRES_DATEN=$(mktemp -d)` und `IMRES_KEIN_PIP=1` (Entpack-Teil echt, pip übersprungen): Modell-Ordner entsteht, zweiter Lauf tut nichts.
- [ ] **Step 2:** `bash zynthian/tests/pruefen.sh` → „Alles grün.“
- [ ] **Step 3: Commit** `Barden Beats 1.20: Die Bühne hört zu`, frisch holen (`git pull --rebase`), Push auf `main`, `gh run list --workflow barden-beats-test.yml` grün abwarten

## Execution notes

- Die Repos ändern sich parallel: vor jedem Task `git pull --rebase`, vor dem Push nochmal.
- Was ohne Gerät nicht prüfbar ist (echte Erkennungsgüte, Last auf dem Pi, JACK-Port-Namen), steht am Ende offen in der Rückmeldung an den Nutzer.
