#!/usr/bin/env python3
"""Test: „Zuhören einrichten“ – imres-modus sprache-einrichten in einem Testordner (ohne pip): Modell wird entpackt,
die Programm-Umgebung angelegt, ein zweiter Lauf tut nichts mehr; ein halb entpacktes Modell wird erkannt und neu
entpackt; zu wenig Platz oder Auftritts-Modus brechen ab. Dazu das Auslesen des Fortschritts in der Brücke."""
import importlib.util
import os
import shutil
import subprocess
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
fehler = []


def pruefe(ok, text):
    print(("✓ " if ok else "✗ ") + text)
    if not ok:
        fehler.append(text)


if not os.path.exists(os.path.join(WURZEL, "sprache", "vosk-model-small-de-0.15.tar.gz")):
    print("(Sprachmodell nicht im Checkout – Einrichten-Test übersprungen)")
    sys.exit(0)
tmp = tempfile.mkdtemp(prefix="imres-einrichten-")
os.symlink(WURZEL, os.path.join(tmp, "seite"))
umg = dict(os.environ, IMRES_DATEN=tmp, IMRES_KEIN_PIP="1", ZS_AUFTRITT=os.path.join(tmp, "auftritt-modus"))


def lauf():
    r = subprocess.run(["bash", os.path.join(ZYN, "imres-modus"), "sprache-einrichten"], capture_output=True, text=True, env=umg, timeout=300)
    return r.returncode, r.stdout + r.stderr


rc, aus = lauf()
sp = os.path.join(tmp, "sprache")
pruefe(rc == 0 and "Fertig!" in aus, "erster Lauf endet mit „Fertig!“ (rc %s: %s)" % (rc, aus.strip().splitlines()[-1:] if aus.strip() else ""))
pruefe(all("SCHRITT %d/3" % i in aus for i in (1, 2, 3)), "Fortschritt als SCHRITT n/3")
pruefe(os.path.isfile(os.path.join(sp, "modell", ".fertig")) and os.path.isdir(os.path.join(sp, "modell", "am")), "Modell entpackt (mit Fertig-Marke)")
pruefe(os.access(os.path.join(sp, "venv", "bin", "python"), os.X_OK), "Programm-Umgebung angelegt")
marke = os.path.getmtime(os.path.join(sp, "modell", ".fertig"))
rc, aus = lauf()
pruefe(rc == 0 and os.path.getmtime(os.path.join(sp, "modell", ".fertig")) == marke, "zweiter Lauf: nichts neu entpackt")
# halb entpackt (Strom weg): ohne Fertig-Marke wird neu entpackt
os.remove(os.path.join(sp, "modell", ".fertig"))
shutil.rmtree(os.path.join(sp, "modell", "am"))
os.makedirs(os.path.join(sp, "modell.teil", "rest"))
rc, aus = lauf()
pruefe(rc == 0 and os.path.isdir(os.path.join(sp, "modell", "am")) and not os.path.exists(os.path.join(sp, "modell.teil")), "abgebrochenes Entpacken wird erkannt und neu gemacht")
open(umg["ZS_AUFTRITT"], "w").close()
rc, aus = lauf()
pruefe(rc != 0 and "Auftritts-Modus" in aus, "Auftritts-Modus: kein Einrichten")
os.remove(umg["ZS_AUFTRITT"])
umg["IMRES_MIN_FREI_MB"] = "99999999"
rc, aus = lauf()
pruefe(rc != 0 and "Platz" in aus, "zu wenig Platz: Abbruch mit Grund")

# Brücke: Fortschritt aus dem Protokoll lesen
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "leer"), "--zyn", ZYN, "--kein-midi", "--test"]
os.makedirs(os.path.join(tmp, "leer"), exist_ok=True)
spec = importlib.util.spec_from_file_location("bruecke_einr", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # prüft das Verhalten im Auftritts-Modus (der ist vorerst abgeschaltet)
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
st = B.einrichten_stand("SCHRITT 1/3 Sprachmodell entpacken\nSCHRITT 2/3 Programm-Umgebung anlegen\n", True)
pruefe(st["schritt"] == 2 and st["von"] == 3 and st["laeuft"] and "Umgebung" in st["text"] and abs(st["anteil"] - 1 / 3) < .01, "Brücke: Schritt 2/3 erkannt (%s)" % st)
st = B.einrichten_stand("SCHRITT 3/3 laden\nFertig! Zuhören ist eingerichtet.\n", False)
pruefe(st["fertig"] and not st["fehler"] and st["anteil"] == 1, "Brücke: „Fertig!“ erkannt")
st = B.einrichten_stand("SCHRITT 3/3 laden\nLaden fehlgeschlagen – kein Internet?\n", False)
pruefe(not st["fertig"] and "Internet" in st["fehler"], "Brücke: Fehler mit Grund")

if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Einrichten in Ordnung")
