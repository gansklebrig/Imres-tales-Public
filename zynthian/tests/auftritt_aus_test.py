#!/usr/bin/env python3
"""Auftritts-Modus vorerst abgeschaltet (7.12.2026, ging ständig aus Versehen an): Barden Beats schaltet ihn nicht ein,
und eine vorhandene Datei (von einem anderen Programm oder von früher) wird entfernt."""
import importlib.util
import os
import sys
import tempfile
import time

tmp = tempfile.mkdtemp(prefix="imres-auftritt-")
os.environ["ZS_AUFTRITT"] = os.path.join(tmp, "auftritt-modus")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
ZYN = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(tmp, "seite"))
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test"]
spec = importlib.util.spec_from_file_location("bruecke_auftritt", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
ok = []
B.auftritt_setzen(True)
time.sleep(0.5)
ok.append((not B.auftritt_an() and not os.path.exists(os.environ["ZS_AUFTRITT"]), "Einschalten tut nichts"))
open(os.environ["ZS_AUFTRITT"], "w").write("{}")
ok.append((not B.auftritt_an() and not os.path.exists(os.environ["ZS_AUFTRITT"]), "eine vorhandene Datei wird entfernt"))
for b, t in ok:
    print(("✓ " if b else "✗ ") + t)
sys.exit(0 if all(b for b, _ in ok) else 1)
