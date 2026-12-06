#!/bin/bash
# Barden Beats (Zynthian): alle Prüfungen, die ohne Gerät gehen. Aufruf aus dem Repo: bash zynthian/tests/pruefen.sh
set -e
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
echo "== Python übersetzen"; for f in *.py tests/*.py; do python3 -c "import ast, sys; ast.parse(open(sys.argv[1], encoding=\"utf-8\").read(), sys.argv[1])" "$f"; done
echo "== Shell-Skripte"; for f in install.sh kiosk.sh ton.sh imres-modus; do bash -n "$f"; done
echo "== zyn.js"; if command -v node >/dev/null; then node --check zyn.js; else echo "(node fehlt – übersprungen)"; fi
echo "== WLAN-Wache"; python3 tests/wlan_test.py
echo "== Ruckler-Zählung"; python3 tests/haenger_test.py
echo "== Seiten-Wächter (Chromium zeigt „Da ist etwas schiefgelaufen“)"; python3 tests/seiten_waechter_test.py
echo "== Bluetooth (Attrappe für ZynSimples bluetooth.py)"; python3 tests/bluetooth_test.py
echo "== DIN-Buchse direkt und MIDI-Thru"; python3 tests/din_test.py
echo "== Gemeinsame Bibliothek (MIDI-Weg, Leiste, Bühnen-Check, Auftritt, REC halten, Rückfall)"; python3 tests/gemeinsam_test.py
echo "== Oberfläche ohne Bildschirm (nur wenn Playwright da ist)"; python3 tests/bild_test.py
echo "Alles grün."
