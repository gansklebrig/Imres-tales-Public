#!/usr/bin/env python3
"""Profil-Rechnung: Webseite (sprache/profil.js) und Gerät (sprach_profil.py) rechnen gleich.
Dieselben Runden laufen durch beide Fassungen, das Ergebnis muss identisch sein. Dazu das Datei-Format (Export/Import).
Übersprungen ohne node."""
import json
import os
import shutil
import subprocess
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
sys.path.insert(0, ZYN)
import sprach_profil  # noqa: E402

if not shutil.which("node"):
    print("  (node fehlt – Gleichheits-Test übersprungen)")
    sys.exit(0)

RUNDEN = [
    ({}, []),
    ({"raum": {"ruhe": [-60, -58, -61, -20], "sprache": [-30, -25, -22, -28, -24]},
      "woerter": [
          {"ziel": "taverne", "frei": ["taverne", "taverne"], "grammatik": [["taverne", 0.93], ["taverne", 0.81]]},
          {"ziel": "wald", "frei": ["walt", "walt"], "grammatik": [["wald", 0.66], ["[unk]", 0.4]]},
          {"ziel": "lagerfeuer", "frei": ["lager feuer", "lager feier", "lagerfoyer"], "grammatik": [["regen", 0.5], ["", 0], ["regen", 0.4]]},
          {"ziel": "gewitter", "frei": ["gewitter"], "grammatik": [["gewitter", 1.0]]},
          {"ziel": "nebel", "frei": ["nabel", "nabel"], "grammatik": [["nebel", 0.95], ["nebel", 0.9]]},
          {"ziel": "höhle", "frei": ["hölle", "hier"], "grammatik": [["", 0], ["", 0]]},
      ],
      "saetze": [
          {"ziel": "wir schlagen das lager auf", "ok": True, "frei": "wir schlagen das lager auf"},
          {"ziel": "würfelt initiative", "ok": False, "frei": "würfel die initiative"},
          {"ziel": "ein gewitter zieht auf", "ok": False, "frei": "ja"},
      ],
      "stoer": [["taverne", 0.8], ["taverne", 0.75], ["wald", 0.7], ["regen", 0.9], ["regen", 0.9], ["regen", 0.9]],
      "stoer_frei": ["wir waren gestern in der hölle von moria", "das war lager feier"]},
     ["taverne", "wald", "lagerfeuer", "gewitter", "nebel", "höhle", "regen", "[unk]"]),
    ({"woerter": [{"ziel": "musik aus", "frei": ["musik raus", "musik raus"], "grammatik": [["musik aus", 0.55], ["musik", 0.9]]}],
      "saetze": [{"ziel": "x", "ok": False, "frei": "x"}]}, ["musik aus"]),
]

import random  # noqa: E402
zufall = random.Random(7)
WORT = ["wald", "walt", "taverne", "tafern", "lager feuer", "regen", "hölle", "höhle", "nebel", "nabel", "musik aus", "ja", "wir", "[unk]", ""]
for _ in range(300):
    ziele = zufall.sample(["wald", "taverne", "lagerfeuer", "regen", "höhle", "nebel", "musik aus"], zufall.randint(0, 5))
    RUNDEN.append(({
        "raum": {"ruhe": [round(zufall.uniform(-80, -30), zufall.choice([0, 1, 3])) for _ in range(zufall.randint(0, 9))],
                 "sprache": [round(zufall.uniform(-50, -5), 2) for _ in range(zufall.randint(0, 9))]},
        "woerter": [{"ziel": z, "frei": [zufall.choice(WORT + [z]) for _ in range(zufall.randint(0, 3))],
                     "grammatik": [[zufall.choice(WORT + [z, z]), zufall.choice([0, 0.5, 0.55, 0.625, 0.7, 0.875, 1, round(zufall.random(), 3)])] for _ in range(zufall.randint(0, 3))]}
                    for z in ziele],
        "saetze": [{"ziel": zufall.choice(["wir rasten", "lager auf"]), "ok": zufall.random() < .5, "frei": zufall.choice(WORT + ["wir rasten hier"])} for _ in range(zufall.randint(0, 3))],
        "stoer": [[zufall.choice(WORT[:8]), 0.8] for _ in range(zufall.randint(0, 4))],
        "stoer_frei": [zufall.choice(["das war lager feuer", "die hölle", "nichts"]) for _ in range(zufall.randint(0, 2))]},
        zufall.sample(WORT, zufall.randint(0, 6))))

js = """
const P = require(process.argv[1]);
const fall = JSON.parse(require('fs').readFileSync(0, 'utf8'));
console.log(JSON.stringify(fall.map(([r, v]) => P.profil(r, v))));
"""
aus = subprocess.run(["node", "-e", js, os.path.join(os.path.dirname(ZYN), "sprache", "profil.js")], input=json.dumps(RUNDEN),
                     capture_output=True, text=True)
fehler = 0


def pruefe(ok, text):
    global fehler
    print(("  ✓ " if ok else "  ✗ ") + text)
    fehler += 0 if ok else 1


pruefe(aus.returncode == 0, "profil.js lädt in node " + aus.stderr[-300:])
if aus.returncode == 0:
    web = json.loads(aus.stdout)
    falsch = [i for i, (r, v) in enumerate(RUNDEN) if json.loads(json.dumps(sprach_profil.profil(r, verboten=v))) != web[i]]
    for i in falsch[:2]:
        print("    Runde %d:\n    py  %s\n    web %s" % (i + 1, sprach_profil.profil(RUNDEN[i][0], verboten=RUNDEN[i][1]), web[i]))
    pruefe(not falsch, "%d Runden (3 von Hand, %d zufällig) gleich gerechnet%s" % (len(RUNDEN), len(RUNDEN) - 3, " – abweichend: %s" % falsch[:10] if falsch else ""))

    # Datei-Format: hin und zurück, kaputte Dateien abgelehnt
    js2 = """
const P = require(process.argv[1]);
const p = {zuordnung: {"walt": "wald"}, schwelle: {"wald": 0.6}, vorsicht: {"regen": 0.2}, ergebnis: {vorher: .5, nachher: .8}, tor: {ruhe_db: -55, sprache_db: -25}};
const d = P.datei(p, "Test");
const z = P.ausDatei(JSON.stringify(d));
const schlecht = ["", "{}", "[1]", JSON.stringify({art: "anderes", profil: {}}), JSON.stringify({art: "imres-stimmprofil", version: 1, profil: {zuordnung: {"x": 5}}}),
  JSON.stringify({art: "imres-stimmprofil", version: 1, profil: {schwelle: {"wald": 7}}})].map(t => P.ausDatei(t));
const misch = P.mischen({zuordnung: {"a b c": "x"}, schwelle: {"y": .5}, vorsicht: {"z": .1}, tor: {ruhe_db: -50, sprache_db: -20}}, z.profil);
console.log(JSON.stringify({d, z, schlecht, misch}));
"""
    a2 = subprocess.run(["node", "-e", js2, os.path.join(os.path.dirname(ZYN), "sprache", "profil.js")], capture_output=True, text=True)
    pruefe(a2.returncode == 0, "Datei-Funktionen laufen " + a2.stderr[-300:])
    if a2.returncode == 0:
        j = json.loads(a2.stdout)
        pruefe(j["d"]["art"] == "imres-stimmprofil" and j["d"]["version"] == 1 and j["d"]["name"] == "Test" and j["d"]["stand"], "Datei hat Kennung, Version, Name, Stand")
        pruefe(j["z"]["ok"] and j["z"]["profil"]["zuordnung"] == {"walt": "wald"} and j["z"]["profil"]["tor"]["ruhe_db"] == -55, "Datei hin und zurück")
        pruefe(all(not x["ok"] and x["fehler"] for x in j["schlecht"]), "kaputte/fremde Dateien abgelehnt (%s)" % [x.get("fehler") for x in j["schlecht"]])
        m = j["misch"]
        pruefe(m["zuordnung"] == {"a b c": "x", "walt": "wald"} and m["schwelle"] == {"wald": 0.6} and m["vorsicht"] == {"regen": 0.2} and m["tor"]["ruhe_db"] == -55,
               "Import: Zuordnungen vereint, Schwellen/Vorsicht/Tor aus der Datei (%s)" % m)

if fehler:
    print("%d Fehler" % fehler)
    sys.exit(1)
print("Profil-Rechnung Webseite = Gerät")
