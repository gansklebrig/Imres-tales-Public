#!/usr/bin/env python3
"""Test: Was der Dauertest als „Ruckler“ zählt („liste“ von /zyn/haenger), sind nur echte Ruckler – die Bedienung stand
(ui), der Ton im Browser stockte (ton), JACK-Aussetzer (xrun). Hinweise (Prozessor voll, heiß, Info-Zeilen) stehen nur
in „alle“ (für das Hänger-Protokoll im Menü). Bis 1.5 zählte der Dauertest alles: 41–46 „Ruckler“ je Runde."""
import importlib.util
import os
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-hg-")
os.makedirs(os.path.join(tmp, "seite"))
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False

for art in ("info", "kern", "kern", "pi", "ui", "ton", "xrun", "info"):
    B.haenger_merken(art, 300, "Test")
st = B.haenger_stand()
ok = [len(st["liste"]) == 3, len(st["alle"]) == 8, st["arten"].get("kern") == 2, all(e["art"] in ("ui", "ton", "xrun") for e in st["liste"])]
for b, t in zip(ok, ["„liste“ enthält nur die 3 echten Ruckler", "„alle“ enthält alle 8 Einträge", "„arten“ zählt je Art",
                     "keine Hinweise in „liste“"]):
    print(("✓ " if b else "✗ ") + t)
sys.exit(0 if all(ok) else 1)
