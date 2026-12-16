#!/usr/bin/env python3
"""Barden Beats: Nach jedem Update wird aufgeräumt – es bleiben die laufende und EINE vorige Fassung.

Die Regel und der Schalter („Nach Updates automatisch aufräumen“, Standard an) liegen in der gemeinsamen Bibliothek
(zyngemeinsam.update) und gelten für alle Programme. Hier wird geprüft, dass Barden Beats sie wirklich nutzt:
  • imres_update.py --behalten sagt 1 (an) bzw. 5 (aus) – das fragt imres-modus für „aufraeumen-schnell“ ab,
  • ohne Bibliothek bleibt es bei 5 (bisheriges Verhalten),
  • nach drei Updates über den Git-Weg liegt genau eine alte Fassung da, und „zurück“ holt die richtige.

Aufruf (im Repo): python3 zynthian/tests/aufraeumen_test.py   → Rückgabe 1, wenn etwas schiefging"""
import os
import subprocess
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
BIB = os.path.join(HIER, "zyngemeinsam_aktuell")          # „installierte“ Bibliothek (Kopie von ZynSimple)
tmp = tempfile.mkdtemp()
fehler = []


def pruefe(ok, text):
    print(("ok   " if ok else "FEHLER ") + text)
    if not ok:
        fehler.append(text)


def ruf(*a, **k):
    return subprocess.run(list(a), capture_output=True, text=True, **k)


umg = dict(os.environ, ZG_ZIEL=BIB, ZG_DATEN=os.path.join(tmp, "zg"), ZS_AUFTRITT=os.path.join(tmp, "auftritt"),
           ZG_UPDATESPERRE=os.path.join(tmp, "sperre.json"), IMRES_ZWEIG="main")
os.makedirs(umg["ZG_DATEN"], exist_ok=True)

# --- Schalter: an = eine vorige Fassung, aus = die letzten fünf --------------------------------------------------
r = ruf(sys.executable, os.path.join(ZYN, "imres_update.py"), "--behalten", env=umg)
pruefe(r.stdout.strip() == "1", "an (Standard): nur die vorige Fassung bleibt")
sys.path.insert(0, BIB)
from zyngemeinsam import update  # noqa: E402
os.environ.update({k: umg[k] for k in ("ZG_DATEN", "ZG_ZIEL")})
update.AUFRAEUM_EINST = os.path.join(umg["ZG_DATEN"], "update.json")
update.auto_aufraeumen_setzen(False)
r = ruf(sys.executable, os.path.join(ZYN, "imres_update.py"), "--behalten", env=umg)
pruefe(r.stdout.strip() == "5", "aus: es bleibt beim bisherigen Verhalten (die letzten 5)")
update.auto_aufraeumen_setzen(True)
r = ruf(sys.executable, os.path.join(ZYN, "imres_update.py"), "--behalten", env=dict(umg, IMRES_OHNE_ZG="1"))
pruefe(r.stdout.strip() == "5", "ohne Bibliothek: 5 (nichts geht kaputt)")
modus = open(os.path.join(ZYN, "imres-modus"), encoding="utf-8").read()
pruefe('BEHALTEN=$(python3 "$S/imres_update.py" --behalten' in modus, "imres-modus fragt die gemeinsame Einstellung ab")

# --- Ein echtes Update über den Git-Weg: eine alte Fassung bleibt ------------------------------------------------
daten = os.path.join(tmp, "imres")
quelle = os.path.join(tmp, "quelle")
os.makedirs(quelle)
g = dict(umg, GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")
ruf("git", "init", "-q", "-b", "main", quelle, env=g)
open(os.path.join(quelle, "a.txt"), "w").write("1")
ruf("git", "-C", quelle, "add", ".", env=g)
ruf("git", "-C", quelle, "commit", "-qm", "1", env=g)
ruf("git", "clone", "-q", "--depth", "1", "file://" + quelle, os.path.join(daten, "seite"), env=g)
ruf("git", "-C", os.path.join(daten, "seite"), "remote", "set-url", "origin", "file://" + quelle, env=g)
for n in ("2", "3", "4"):
    open(os.path.join(quelle, "a.txt"), "w").write(n)
    ruf("git", "-C", quelle, "commit", "-qam", n, env=g)
    r = ruf(sys.executable, os.path.join(ZYN, "imres_update.py"), daten, env=umg)
    pruefe(r.returncode == 0, f"Update auf {n} lief ({r.stdout.strip().splitlines()[-1:] or r.stderr[-150:]})")
alte = sorted(x for x in os.listdir(daten) if x.startswith("seite.alt-"))
pruefe(len(alte) == 1, f"nach drei Updates bleibt genau eine vorige Fassung ({alte})")
pruefe(open(os.path.join(daten, "seite", "a.txt")).read() == "4", "die laufende Fassung ist die neueste")
gw = update.GitWeg(os.path.join(daten, "seite"), "egal", "main", name="Barden Beats")
pruefe(gw.zurueck() and open(os.path.join(daten, "seite", "a.txt")).read() == "3",
       "„Zurück zur vorherigen Version“ holt die vorige Fassung (nicht irgendeine)")

print(("FEHLER: %d" % len(fehler)) if fehler else "Aufräumen nach Updates: alles in Ordnung")
sys.exit(1 if fehler else 0)
