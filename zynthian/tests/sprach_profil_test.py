#!/usr/bin/env python3
"""Test: Rechnung der Einhör-Runde (sprach_profil.py) – Tor aus Raum, Zuordnungen und Schwellen je Stichwort,
Vorsicht aus der Störprobe, Schutz vor einem schlechteren Profil, und das ganze Profil aus einer Runde."""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
spec = importlib.util.spec_from_file_location("sprach_profil", os.path.join(ZYN, "sprach_profil.py"))
P = importlib.util.module_from_spec(spec)
spec.loader.exec_module(P)
fehler = []


def pruefe(ok, text):
    print(("✓ " if ok else "✗ ") + text)
    if not ok:
        fehler.append(text)


r = P.raum([-60.0], [-30.0])
pruefe(abs(r["tor_db"] + 49.5) < .01 and r["ruhe_db"] == -60 and r["sprache_db"] == -30, "Raum: Ruhe −60 / Sprache −30 → Tor −49,5 (%s)" % r)
r = P.raum([-40.0], [-36.0])
pruefe(abs(r["tor_db"] + 34) < .01, "Raum: Abstand klein → mindestens 6 dB über Ruhe (%s)" % r)
r = P.raum([-62, -61, -60, -20], [-50, -30, -29, -28, -45])
pruefe(r["ruhe_db"] == -60.5 and r["sprache_db"] <= -28, "Raum: Ruhe = Median (ein Knall stört nicht), Sprache = laute Silben (%s)" % r)

s = P.stichwort("taverne", ["taferne", "taverne"], [("taverne", .8), ("taverne", .7)])
pruefe(s["zuordnungen"] == ["taferne"], "„taferne“ wird Zuordnung (%s)" % s["zuordnungen"])
pruefe(abs(s["schwelle"] - .63) < .001, "Schwelle = 0,9 × kleinste richtige Sicherheit (%s)" % s["schwelle"])
pruefe(not s["schwach"], "zweimal erkannt: nicht schwach")
s = P.stichwort("taverne", ["kaverne", "laterne"], [("laterne", .9), ("", 0)])
pruefe(s["schwach"] and s["schwelle"] is None, "beide falsch → schwach, keine Schwelle")
s = P.stichwort("wald", ["wald"], [("wald", 1.5)])
pruefe(s["schwelle"] == .9, "Schwelle höchstens 0,9")
s = P.stichwort("wald", ["wald"], [("wald", .3)])
pruefe(s["schwelle"] == .5, "Schwelle mindestens 0,5")
s = P.stichwort("an deck", ["an deck", "and deck", "an dreck"], [("an deck", .9)])
pruefe(s["zuordnungen"] == ["and deck", "an dreck"], "mehrere Zuordnungen, ohne die richtige Form (%s)" % s["zuordnungen"])

v = P.stoerprobe([("wald", .8), ("wald", .7), ("wald", .9), ("taverne", .75)])
pruefe(v == {"wald": .25, "taverne": .1}, "Störprobe: 3× Wald → 0,25 (höchstens), 1× Taverne → 0,1 (%s)" % v)

pruefe(P.vergleichen([True, True, False], [True, False, False]) is False, "schlechter → nicht übernehmen")
pruefe(P.vergleichen([True, False], [True, True]) is True, "besser → übernehmen")

runde = {"raum": {"ruhe": [-58, -59, -57], "sprache": [-30, -28, -33]},
         "woerter": [{"ziel": "taverne", "frei": ["taferne", "taferne"], "grammatik": [["taverne", .82], ["taverne", .74]]},
                     {"ziel": "wald", "frei": ["wald", "wald"], "grammatik": [["wald", .95], ["wald", .92]]},
                     {"ziel": "höhle", "frei": ["hölle", "höhe", "hölle"], "grammatik": [["", 0], ["wolf", .6], ["", 0]]}],
         "saetze": [{"ziel": "wir schlagen das lager auf", "ok": True}, {"ziel": "würfelt initiative", "ok": False, "frei": "würfelt initiativ"}],
         "stoer": [["wald", .8]]}
pr = P.profil(runde)
pruefe(pr["tor"]["ruhe_db"] == -58 and pr["schwelle"]["taverne"] == .666, "ganzes Profil: Tor und Schwelle (%s)" % {k: pr[k] for k in ("tor", "schwelle")})
pruefe(pr["zuordnung"].get("taferne") == "taverne" and pr["zuordnung"].get("hölle") == "höhle", "ganzes Profil: Zuordnungen (%s)" % pr["zuordnung"])
pruefe(pr["vorsicht"] == {"wald": .1} and pr["ergebnis"]["schwach"] == ["höhle"], "ganzes Profil: Vorsicht und schwache Wörter (%s)" % pr["ergebnis"])
pruefe(pr["ergebnis"]["nachher"] >= pr["ergebnis"]["vorher"] and pr["uebernehmen"], "Quote nachher ≥ vorher → übernehmen (%s)" % pr["ergebnis"])
pruefe(pr["zuordnung"].get("würfelt initiativ") == "würfelt initiative", "nicht erkannte Überleitung: freie Form wird Zuordnung")

# --- Schutz vor schlechten Zuordnungen ---
r2 = {"raum": {}, "woerter": [
    {"ziel": "taverne", "frei": ["tafernen", "taverne"], "grammatik": [["taverne", .9], ["taverne", .9]]},   # erkannt, Fehlform nur 1×: unnötig
    {"ziel": "wald", "frei": ["bald", "bald"], "grammatik": [["", 0], ["", 0]]},                              # Füllwort (steht in der Grammatik)
    {"ziel": "nacht", "frei": ["macht", "macht"], "grammatik": [["", 0], ["", 0]]},                           # Alltagswort
    {"ziel": "ufer", "frei": ["uhr", "uhr"], "grammatik": [["", 0], ["", 0]]},                                # zu kurz
    {"ziel": "höhle", "frei": ["hölle", "hölle"], "grammatik": [["", 0], ["", 0]]},                           # kommt in der Störprobe vor
    {"ziel": "kerker", "frei": ["kärker", "kärker"], "grammatik": [["", 0], ["", 0]]}],                       # gut
    "saetze": [], "stoer": [], "stoer_frei": ["und dann war da diese hölle von einem abend"]}
pr2 = P.profil(r2, verboten={"bald", "und", "wald", "taverne"})
z = pr2["zuordnung"]
pruefe("tafernen" not in z, "erkanntes Wort mit einmaliger Fehlform: keine Zuordnung (%s)" % z)
pruefe("bald" not in z and "macht" not in z and "uhr" not in z, "Füll-, Alltags- und Kurzwörter werden nie Zuordnung (%s)" % z)
pruefe("hölle" not in z, "was beim freien Erzählen fiel, wird nie Zuordnung")
pruefe(z.get("kärker") == "kerker", "echte Fehlform bleibt (%s)" % z)

if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Profil-Rechnung in Ordnung")
