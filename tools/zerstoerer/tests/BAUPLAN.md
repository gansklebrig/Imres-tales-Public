# Glut und Asche – Bauplan des Programms

Kurze Landkarte für alle, die am Spiel weiterbauen (Menschen wie Claude). Das Spiel ist reines JavaScript ohne Bauschritt:
`zerstoerer.html` lädt rund 137 Dateien aus `zerstoerer/` in fester Reihenfolge, alle teilen sich das Objekt `window.Z`.
Zahlen in Dateinamen (`klar89.js`, `licht86.js`) sind nur die Nummer der Arbeitsrunde, in der sie entstanden – keine Fassung.

## Grundregeln

- **ES2019**: kein `??`, kein `?.` (alte Handheld-Browser). Prüfung: `node tools/zerstoerer/es2019check.js`.
- **Kein Blau** in Oberfläche und Effekten. Texte immer als Paar `[deutsch, englisch]`, Ausgabe über `Z.L(...)`.
- **Alte Spielstände** dürfen nie etwas verlieren: Felder nur ergänzen, nie umdeuten (Test `t_spielstaende.py`, `t_spielstand107.py`).
- `zerstoerer/dateien.json` erzeugt `tools/zerstoerer/manifest.py`. Vor dem Veröffentlichen `?v=` in `zerstoerer.html` erhöhen.
- Änderungen unter `tools/zerstoerer/` (außer `tests/`) lösen einen Neubau des PC-Programms aus.

## Wer macht was

| Aufgabe | Dateien |
|---|---|
| Grundlagen: Zufall, Eingabe, Ton, Partikel, Kamera, Helfer `Z.U` (Farben `rgb/mische/toene/rgba`, Lichtfleck `fleck`, `zahnrad`, `flaemmchen`, Kachelprüfungen) | `kern.js`, Listen an Spielfunktionen: `haken.js` |
| Welt bauen, Kollision, Orte | `welt.js`, Kachelabfragen `Z.world` in `kampf.js`, `parcours.js`, `ebenen.js`, `erkundung.js`, `platz.js` |
| Ezekiel: Bewegung, Schläge, Schaden | `kampf.js`, `steuerung.js`, `steuer74.js`, `kampfkunst.js`; aus Fels und Kanten halten: `bewegungsnetz.js`; sicher in der Blende: `blende.js` |
| Waffen, Fähigkeiten, Segen (Werte) | `daten.js`, `werkzeuge.js`, `waffen38.js`, `fluchkraft.js`, `runen.js`, `synergie69.js`, `ausgleich.js` (Zahlen-Feinabgleich) |
| Gaben des Wandlungsschreins | `mutationen.js` – Tafel `WIRKUNG`, je Gabe ein Block |
| Geschosse und Bodengefahren | Rechnen: `geschosse.js` · Aussehen: `gefahrenbild.js` · Warnzeichen: `gefahr88.js`, `farbe103.js` |
| Gegner | `gegner.js`, `gegner2.js`, `gegnerkunst.js`, `taktik66.js`; gemalt in `figuren.js` (Formen `glatt`, `hautfluegel`, `federfluegel`), Licht und Schatten darauf: `gegnerplastik.js`, `detail100.js`, `regung80.js`, `regung97.js` |
| Bosse | Regeln: `bosse.js`, `bossphasen.js`, `demogorgon.js` · Aussehen: `bossgestalt.js` + `bossdrachen/bestien/riesen/magier/kleine.js` · Spuren und Bodenrisse: `bosswucht.js` (nur Bild und Ton) · Spannung: `herzklopfen.js` · Szenen und Texte: `erzaehlung67.js`, Auftritt: `uebergang.js` |
| Nemesis, Zwischenbosse | `nemesis.js` |
| Requisiten, Türen, Schreine, Funde | alle Bilder in `requisiten.js` (`Z.requisiten.arten`/`stationen`), gezeichnet mit `Z.gfx.requisite(c, art, x, y, t, zustand)`; Platzwahl in `bild.js` (`platz`) |
| Symbole der Fähigkeiten | `zeichen.js` (`Z.zeichen(c, name)`, Maße ±10); Waffensymbole malt weiter `Z.drawIcon` aus den Waffenbildern; kleine Leinwand für Fenster: `Z.ui.symbolBild(icon, farbe)` |
| Bild | `bild.js`, `bilderbuch.js`, `pracht.js`, `ausstattung.js`, `stimmung105.js`, `tageszeit.js`, `wetter.js`; schneller zeichnen: `schnell78/79/84/87.js`, `sprite85.js`, `licht86.js` |
| Klang | `musik.js`, `klang.js`, `atmo56.js` |
| Ablauf eines Laufs | `spiel.js`, `uebergang.js`, `rueckweg.js`, `rueckblick.js`, `bilanz.js` |
| Lager | `lager.js`, `lagerwelt.js`, `lager65.js`, `auftraege.js`, `schmiede.js`, `weltkarte.js` |
| Oberfläche | `ui.js`, Einstellungen anmelden: `menuezeilen.js`, `hud83.js`, `ebenen99.js` (nichts verdeckt Wichtiges) |
| Hilfe für Neue | `einstieg64.js`, `klar89.js`, `lexikon102.js`, `takt104.js` (eins nach dem anderen), `schilder.js` |
| Zu zweit | `koop.js`, `koop68.js`, `online.js`, `gefaehrten93.js` |

## Häufige Erweiterungen

- **Etwas ändert Schaden, Heilung, Gegnerwerte oder geschieht bei Treffer, Tod, Verletzung**: `Z.treffer(name, {vor, nach, immer})`, `Z.tod(...)`, `Z.wunde(...)`,
  ebenso `Z.heilung(...)` und `Z.erscheinen(...)` (neuer Gegner im Gebiet).
  `vor(h, P)` darf `h.dmg`/`h.o` ändern oder mit `return false` abbrechen, `nach(ergebnis, h, P)` läuft nur, wenn es gewirkt hat, `immer` räumt auf.
  `Z.treffer.liste()` zeigt in der Konsole, wer alles mitrechnet.
- **Etwas geschieht nach/vor anderen Spielfunktionen (Laden, Pause …)**: nicht `const alt = Z.x; Z.x = …`, sondern `Z.dazu("x", fn)` (danach),
  `Z.zuvor(...)` (davor) oder `Z.haken.aussen(...)` (kann abfangen). Alles in `haken.js` erklärt.
- **Knopf oder Zeile im Pausenmenü, etwas im Todes- oder Endfenster**: `Z.fenster("pause" | "deathScreen" | "ending", name, { tor, vor, nach })`, dazu
  `Z.fenster.knopf(m, act, text, vor)` und `Z.fenster.zeile(m, art, html)`. Kein Warten auf `ui.js`, keine Merker wie `_w38`.
- **Neue Einstellung**: ein Aufruf `Z.menue.haken({...})`, `Z.menue.wahl({...})` oder `Z.menue.gruppe({...})`.
- **Neue Gabe**: Eintrag in der Liste `G` und ein Block in `WIRKUNG` (`mutationen.js`).
- **Neues Geschoss / neue Bodengefahr**: Werte in `Z.PK` bzw. `spawnHazard`, Malfunktion in `Z.geschossBild` / `Z.gefahrBild`; das Ende eines Geschosses in `ENDE_ART`.
- **Neuer Boss**: Regeln in `Z.BOSSDEF` + `extend(...)` (bossphasen.js), Gestalt mit `BG.reg(id, {...})`, Texte in `BOSS` (erzaehlung67.js: Begrüßung `b`, letzte Worte `l`, Sieg über Ezekiel `s`). Beim Malen hilft `pflege/atelier.py` (Boss groß, jede Pose); Hände, Gewänder, Fangarme gibt es fertig: `BG.klaue`, `BG.gewand`, `BG.tentakel`, `BG.kette`, Augen `BG.auge`.
- **Neue Falle**: Platzbedarf in `TRAPPLACE`/`PLATZ` (welt.js), Verhalten und Bild in `D` (fallen.js).
- **Neue Bildschicht**: in `G.render` (bild.js) eine Zeile `schicht("name", () => …)` – ein Fehler darin lässt alle anderen Schichten stehen.
- **Neue Haltung des Helden**: Schläge in `stossPose`/`schwungPose`, Leerlaufgesten in `GESTEN` (figuren.js); `ablauf(act)` liefert den Fortschritt je Phase.
- **Steckt etwas im Fels?** `Z.world.imFels(x, y, w, h, luft)`.

## Umbauen ohne Angst

1. Alten Stand daneben legen und auf einem zweiten Anschluss ausliefern (`python3 -m http.server 9260`).
2. `python3 tools/zerstoerer/tests/pflege/vergleich.py 9260 9230 2 160 torhof,see,…` – gleiche Uhr, gleicher Zufall, gleiche Eingaben:
   Zustand **und** Bild müssen in jedem Schritt übereinstimmen.
   Für Kampfregeln zusätzlich `pflege/trefferprobe.py 9260 9230 10`: rund tausend ausgewürfelte Treffer und Verletzungen mit Runen, Paarungen,
   Gaben, Eliten und Zuständen – Schaden, Leben, Zustände und alle Statistiken müssen gleich sein.
   Für Tod und Beute `pflege/todprobe.py 9260 9230` (jeder Gegner, jede Todesart), für das Zeichnen des Helden `pflege/haltungsprobe.py 9260 9230`.
3. Die passenden Tests aus `LIESMICH.md`, vor dem Veröffentlichen alle (`alle.py`).

Suchhilfen in `pflege/`: `komplex.js` (verschachteltste Funktionen), `wieder.js` (oft wiederholte Ausdrücke), `undef.js` (vergessene Namen).
