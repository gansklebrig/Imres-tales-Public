#!/bin/bash
# Barden Beats (Zynthian): alle Prüfungen, die ohne Gerät gehen. Aufruf aus dem Repo: bash zynthian/tests/pruefen.sh
set -e
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
echo "== Python übersetzen"; for f in *.py tests/*.py; do python3 -c "import ast, sys; ast.parse(open(sys.argv[1], encoding=\"utf-8\").read(), sys.argv[1])" "$f"; done
echo "== Shell-Skripte"; for f in install.sh kiosk.sh ton.sh imres-modus; do bash -n "$f"; done
echo "== Sprach-Daten"; if command -v node >/dev/null; then node tests/sprache_daten_test.js; fi
echo "== Sprach-Auswertung"; if command -v node >/dev/null; then node tests/sprache_auswerten_test.js; fi
echo "== Einhör-Kern und Profil-Rechnung Webseite = Gerät"; if command -v node >/dev/null; then node tests/einhoeren_kern_test.js; fi; python3 tests/sprach_profil_gleich_test.py
echo "== Hör-Dienst (Pegel-Tor, Attrappe)"; if python3 -c "import numpy" 2>/dev/null; then python3 tests/hoeren_test.py; else echo "(numpy fehlt – übersprungen)"; fi
echo "== Sprache in der Brücke"; python3 tests/sprache_bruecke_test.py
echo "== Einhör-Runde: Profil-Rechnung"; python3 tests/sprach_profil_test.py
echo "== Zuhören einrichten (Modell entpacken, Umgebung, ohne pip)"; python3 tests/sprache_einrichten_test.py
echo "== zyn.js"; if command -v node >/dev/null; then node --check zyn.js; else echo "(node fehlt – übersprungen)"; fi
echo "== Tastenlicht: ALT in warmem Violett (176, 74, 208), nirgends das blaustichige #c040ff"; if grep -qi 'c040ff"' zyn.js || grep -qi "#c040ff !important" zyn.js || ! grep -q 'ALT_FARBE = "#b04ad0"' zyn.js; then echo "FEHLER: ALT-/Pad-Farbe ist noch blaustichig"; exit 1; fi
echo "== Ursache von Stillständen nennt die Stelle im Skript"; grep -q 'sourceCharPosition' zyn.js || { echo "FEHLER: Stelle im Skript fehlt"; exit 1; }
echo "== Bild bleibt für immer an"; python3 tests/bild_an_test.py
echo "== WLAN-Wache"; python3 tests/wlan_test.py
echo "== Ruckler-Zählung"; python3 tests/haenger_test.py
echo "== JACK-Neustart: toter Client wird nie geschlossen (SIGSEGV)"; python3 tests/jack_neustart_test.py
echo "== Auftritts-Modus vorerst abgeschaltet"; python3 tests/auftritt_aus_test.py
echo "== Seiten-Wächter (Chromium zeigt „Da ist etwas schiefgelaufen“)"; python3 tests/seiten_waechter_test.py
echo "== Bluetooth (Attrappe für ZynSimples bluetooth.py)"; python3 tests/bluetooth_test.py
echo "== DIN-Buchse direkt und MIDI-Thru"; python3 tests/din_test.py
echo "== Nach jedem Update aufräumen (eine vorige Fassung, Schalter der Bibliothek)"; python3 tests/aufraeumen_test.py
echo "== Gemeinsame Bibliothek (MIDI-Weg, Leiste, Bühnen-Check, Auftritt, REC halten, Rückfall)"; python3 tests/gemeinsam_test.py
echo "== Probe mitschreiben (nur während einer Probe und nur vorne, /zyn/probe, Zeile im Bericht, Rückfall)"; python3 tests/probe_test.py
echo "== Robustheit: kaputte Dateien und Eingaben, gleichzeitige Anfragen, volle Karte, Tasten-Helfer ohne Brücke"; python3 tests/robust_test.py
PY_BILD=python3
if [ -n "$CI" ] && ! python3 -c "import playwright" 2>/dev/null; then
  # nur in der GitHub-Action: Playwright in eine eigene Umgebung holen, Chrome ist dort schon installiert
  echo "== Playwright für die Bild-Tests holen (nur CI)"
  if python3 -m venv /tmp/imres-pw >/dev/null 2>&1 && /tmp/imres-pw/bin/pip install -q playwright >/dev/null 2>&1; then PY_BILD=/tmp/imres-pw/bin/python; else echo "(Playwright nicht installierbar – Bild-Tests werden übersprungen)"; fi
fi
echo "== Oberfläche ohne Bildschirm (nur wenn Playwright da ist)"; $PY_BILD tests/bild_test.py
echo "== Hotkeys im Menü + Zufallstest (nur wenn Playwright da ist)"; $PY_BILD tests/menue_test.py
echo "== Robustheit im Browser: Fehler im Pult, verlorenes Loslassen, Neuverbindung, Wiederanlauf, Geisterfarbe (nur wenn Playwright da ist)"; $PY_BILD tests/robust_web_test.py
echo "== Verschärfter Zufallstest: echte Seiten, alle Modi, gebremster Prozessor (nur wenn Playwright da ist)"; $PY_BILD tests/zufall_test.py
echo "== Ursache von Stillständen (nur wenn Playwright da ist)"; $PY_BILD tests/ursache_test.py
echo "== Großer Schub Brücken-Meldungen blockiert den Haupt-Faden nicht am Stück (nur wenn Playwright da ist)"; $PY_BILD tests/schub_test.py
echo "== Zuhören auf dem Gerät: Überleitungen, Vorschläge, REC halten, Menü (nur wenn Playwright da ist)"; $PY_BILD tests/sprache_web_test.py
echo "== Stimme anlernen auf der Webseite, Gelerntes als Datei (nur wenn Playwright da ist)"; $PY_BILD tests/sprache_website_test.py
echo "== Zuhören Ende zu Ende: echter Erkenner, Brücken-Absturz und Neustart (nur mit Vosk-Modell)"; $PY_BILD tests/sprache_e2e_test.py
echo "== Budget fürs Bühnenbild: Animationen je Takt, Paint-lastige Eigenschaften, Bilder/s, Sprungfreiheit (nur wenn Playwright da ist)"; $PY_BILD tests/bild_budget_test.py
echo "Alles grün."
