# Einhör-Runde auf der Webseite + Profil-Datei – Plan

**Spec:** `zynthian/docs/superpowers/specs/2026-12-07-website-einhoeren-design.md`
Ausführung: inline (Nutzer: „bau alles am Stück“).

## Global Constraints
Deutsch überall, kein Blau, keine Rückfrage-Dialoge, Tipp-Flächen ≥ 40 px am Handy; `zynthian/VERSION` → 1.21 + ANLEITUNG „Neu in 1.21“; `bash zynthian/tests/pruefen.sh` grün; main = Update fürs Gerät.

## Review Focus
1. Mikro verweigert / kein Modell → Runde startet nicht, klare Meldung, nichts hängt.
2. Kaputte oder fremde Datei beim Import → Meldung, Profil bleibt unverändert.
3. Runde mitten abgebrochen, Seite neu geladen → setzt fort.
4. Profil „nicht übernommen“ (schlechter) → altes bleibt.
5. Gerät: Einhör-Runde verhält sich nach dem Umbau gleich (bestehender Web-Test).

## Tasks
1. `sprache/profil.js` (`ImresProfil.profil(runde, verboten)` u. a., gleiche Ergebnisse wie `sprach_profil.py`) – Test `zynthian/tests/sprach_profil_gleich_test.py` (Python ↔ Node, gemeinsame Beispiele).
2. `sprache/einhoeren-kern.js` (`ImresEinhoeren.listen(WS, U, sprechform)`, `wortVersuch(ziel, g, f)`, `satzVersuch(s, g, K, A)`, `stoerFunde(woerter, K, A)`, `naechster(takes)`, `norm`) – Node-Test; `zyn.js` nutzt ihn; `sprache_web_test.py` bleibt grün.
3. Webseite: Runde in `sprache.js` (Overlay, beide Erkenner, Mikro-Check, Fortschritt/Profil in localStorage, Profil wirkt in kontext + Grammatik) – Playwright-Test `zynthian/tests/sprache_website_test.py` mit Test-Haken statt Mikro.
4. Export/Import: Webseite (Knöpfe im Sprach-Feld), Handy-Fernbedienung (`fern.html`), gemeinsames Format in `profil.js` (`datei`, `ausDatei`) – Tests in 1, 3 und `sprache_web_test.py`.
5. VERSION 1.21, ANLEITUNG, pruefen.sh + CI-Pfade, volle Suite, main, CI.
