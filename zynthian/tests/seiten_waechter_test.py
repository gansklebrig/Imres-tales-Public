#!/usr/bin/env python3
"""Test: Der Seiten-Wächter startet Chromium neu, wenn die Bühnen-Seite schweigt (Chromium zeigt dann „Da ist etwas
schiefgelaufen“), lässt aber beim Start Zeit zum Laden und startet nicht in Dauerschleife neu."""
import importlib.util
import os
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-sw-")
os.makedirs(os.path.join(tmp, "seite"))
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False

t = 10000.0
faelle = [
    (not B.seite_still(t, None, 0, 0), "Bühne nicht vorne → nichts tun"),
    (not B.seite_still(t, t - 30, None, 0), "gerade gestartet → Zeit zum Laden"),
    (not B.seite_still(t, t - 300, t - 2, 0), "Seite meldet sich → alles gut"),
    (B.seite_still(t, t - 300, t - 50, 0), "Seite schweigt 50 s → neu starten"),
    (B.seite_still(t, t - 100, None, 0), "Seite meldete sich nie → neu starten"),
    (not B.seite_still(t, t - 300, t - 50, t - 30), "gerade erst neu gestartet → abwarten"),
    # Dauertest 9.12.2026 19:36: Brücke lief neu an, die Bühne war schon 3 min vorne → Chromium wurde sofort hinausgeworfen
    (not B.seite_still(t, t - 180, None, 0, t - 8), "Brücke eben neu gestartet → der Seite Zeit lassen, sich neu zu melden"),
    (not B.seite_still(t, t - 180, None, 0, t - 50), "Brücke 50 s alt → noch in der Anlaufzeit"),
    (B.seite_still(t, t - 180, None, 0, t - 120), "Brücke 2 min alt, Seite meldete sich nie → neu starten"),
    (B.seite_still(t, t - 300, t - 50, 0, t - 3000), "alte Brücke, Seite schweigt 50 s → neu starten"),
]
# Bild-Wächter: erst nur der Grafik-Teil, nach 3 Versuchen in 10 min der ganze Browser, nie in Dauerschleife
faelle += [
    (B.bild_entscheiden(t, [], 0) == "gpu", "Bild steht → Grafik-Teil neu"),
    (B.bild_entscheiden(t, [t - 10], 0) is None, "eben erst geholfen → abwarten"),
    (B.bild_entscheiden(t, [t - 300, t - 200, t - 100], 0) == "browser", "dreimal in 10 min → ganzer Browser neu"),
    (B.bild_entscheiden(t, [t - 900, t - 800, t - 100], 0) == "gpu", "alte Versuche zählen nicht"),
    (B.bild_entscheiden(t, [t - 300, t - 200, t - 100], t - 30) == "gpu", "Browser gerade neu → nicht nochmal"),
]
_e = B.bild_steht(12)
faelle.append((_e["getan"] == "gpu" and any(h["art"] == "bild" for h in B.haenger), "Meldung landet im Hänger-Protokoll"))
B.zustand["zeit"] = 0
alt_leer = B.seite_alter() is None
faelle.append((alt_leer, "ohne Meldung: Alter unbekannt"))
for ok, text in faelle:
    print(("✓ " if ok else "✗ ") + text)
sys.exit(0 if all(ok for ok, _ in faelle) else 1)
