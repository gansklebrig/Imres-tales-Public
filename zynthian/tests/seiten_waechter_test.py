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

t = 10000.0
faelle = [
    (not B.seite_still(t, None, 0, 0), "Bühne nicht vorne → nichts tun"),
    (not B.seite_still(t, t - 30, None, 0), "gerade gestartet → Zeit zum Laden"),
    (not B.seite_still(t, t - 300, t - 2, 0), "Seite meldet sich → alles gut"),
    (B.seite_still(t, t - 300, t - 50, 0), "Seite schweigt 50 s → neu starten"),
    (B.seite_still(t, t - 100, None, 0), "Seite meldete sich nie → neu starten"),
    (not B.seite_still(t, t - 300, t - 50, t - 30), "gerade erst neu gestartet → abwarten"),
]
B.zustand["zeit"] = 0
alt_leer = B.seite_alter() is None
faelle.append((alt_leer, "ohne Meldung: Alter unbekannt"))
for ok, text in faelle:
    print(("✓ " if ok else "✗ ") + text)
sys.exit(0 if all(ok for ok, _ in faelle) else 1)
