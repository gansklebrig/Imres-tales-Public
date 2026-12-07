#!/usr/bin/env python3
"""Test: Sprache in der Brücke – Einstellungen mit Grenzen, eigene Sätze (gleichzeitig, Papierkorb, rückgängig),
Stimmprofile (Weiterlernen, Auftritts-Modus schreibt nicht), Dauertest sperrt, Hör-Dienst-Wächter (Neustart-Grenze)."""
import importlib.util
import json
import os
import sys
import tempfile
import threading

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-sprache-")
os.makedirs(os.path.join(tmp, "seite"))
os.environ["ZS_AUFTRITT"] = os.path.join(tmp, "auftritt-modus")
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # prüft das Verhalten im Auftritts-Modus (der ist vorerst abgeschaltet)
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False

fehler = []


def pruefe(ok, text):
    print(("✓ " if ok else "✗ ") + text)
    if not ok:
        fehler.append(text)


def datei():
    try:
        with open(B.SPRACHE_DATEI, encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return {}


# --- Einstellungen: Grundwerte, Grenzen, unbekannte Schlüssel ---
e = B.sprache_anfrage("/zyn/sprache", {})["einstellungen"]
pruefe(e == B.SPRACHE_STANDARD, "Grundwerte wie in der Spec (%s)" % e)
r = B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"empf": 300, "abstandS": 35, "zuhoeren": "laut", "verhalten": "vorschlagen", "boese": 1}})
pruefe(r["einstellungen"]["empf"] == 50 and r["einstellungen"]["abstandS"] == 35, "Werte außerhalb der Grenzen werden verworfen")
pruefe(r["einstellungen"]["zuhoeren"] == "dauernd" and r["einstellungen"]["verhalten"] == "vorschlagen", "nur erlaubte Auswahlwerte")
pruefe("boese" not in datei().get("einstellungen", {}), "unbekannte Schlüssel kommen nicht in die Datei")

# --- eigene Sätze: zwei gleichzeitig, beide bleiben ---
def neu(text):
    B.sprache_anfrage("/zyn/sprache/saetze", {"neu": {"s": [text], "tun": [["welt", "lagerfeuer"]]}})


fs = [threading.Thread(target=neu, args=("satz %d" % i,)) for i in range(12)]
[f.start() for f in fs]
[f.join() for f in fs]
eigene = B.sprache_anfrage("/zyn/sprache", {})["eigene"]
pruefe(len(eigene) == 12, "12 gleichzeitig gespeicherte Sätze sind alle da (%d)" % len(eigene))
pruefe(all(x.get("id") for x in eigene), "jeder Satz hat eine Kennung")
r = B.sprache_anfrage("/zyn/sprache/saetze", {"neu": {"s": ["<b>" * 80], "tun": [["welt", "x" * 50]]}})
pruefe(not r["ok"], "unsinnige Sätze werden abgelehnt")
weg = eigene[0]["id"]
B.sprache_anfrage("/zyn/sprache/saetze", {"loeschen": weg})
pruefe(len(B.sprache_anfrage("/zyn/sprache", {})["eigene"]) == 11, "Löschen nimmt den Satz heraus")
pruefe(any(x["id"] == weg for x in datei().get("papierkorb", [])), "… und legt ihn in den Papierkorb")
B.sprache_anfrage("/zyn/sprache/saetze", {"zurueck": True})
pruefe(any(x["id"] == weg for x in B.sprache_anfrage("/zyn/sprache", {})["eigene"]), "Rückgängig holt ihn zurück")

# --- Stimmprofile: Weiterlernen nebenbei (ab 2× gleich fest) ---
B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "lernen": {"gehoert": "walt", "gemeint": "wald"}})
pruefe("walt" not in B.sprache_anfrage("/zyn/sprache", {})["profile"].get("alle", {}).get("zuordnung", {}), "einmal falsch verstanden: noch keine Zuordnung")
B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "lernen": {"gehoert": "walt", "gemeint": "wald"}})
pruefe(B.sprache_anfrage("/zyn/sprache", {})["profile"]["alle"]["zuordnung"].get("walt") == "wald", "zweimal gleich: feste Zuordnung")
B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "vergessen": "walt"})
pruefe("walt" not in B.sprache_anfrage("/zyn/sprache", {})["profile"]["alle"].get("zuordnung", {}) and not any(k.startswith("walt") for k in B.sprache_anfrage("/zyn/sprache", {})["profile"]["alle"].get("zaehler", {})),
       "Gelerntes vergessen (Handy): Zuordnung und Zähler weg")
pruefe(B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "stimme1", "profil": {"tor": {"ruhe_db": "x", "sprache_db": -30}}})["ok"] is False, "Tor mit Unsinn abgelehnt (sonst stürzt der Hör-Dienst immer wieder ab)")
B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "stimme1", "profil": {"tor": {"ruhe_db": -60, "sprache_db": -30}, "schwelle": {"wald": .6}}})
pruefe(datei()["profile"]["stimme1"]["schwelle"]["wald"] == .6, "Profil aus der Einhör-Runde wird gespeichert")
pruefe(B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "boese", "profil": {}})["ok"] is False, "unbekannte Stimme abgelehnt")
# Datei vom Handy (Gelerntes laden): Unsinn wird abgelehnt, der alte Stand bleibt
for schlecht in ({"zuordnung": {"walt": 5}}, {"zuordnung": ["walt"]}, {"schwelle": {"wald": 3}}, {"schwelle": {"wald": "hoch"}}, {"vorsicht": {"wald": -1}}, {"zuordnung": {"x" * 80: "wald"}}):
    pruefe(B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "stimme1", "profil": schlecht})["ok"] is False, "Profil-Datei mit Unsinn abgelehnt (%s)" % list(schlecht.items())[0][0])
pruefe(datei()["profile"]["stimme1"]["schwelle"]["wald"] == .6, "nach abgelehnten Dateien: alter Stand unverändert")
pruefe(B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "stimme3", "profil": {"zuordnung": {"tafern": "taverne"}, "schwelle": {"taverne": .66}, "vorsicht": {"wald": .1}}})["ok"],
       "gültige Profil-Datei angenommen")
pruefe(datei()["profile"]["stimme3"]["zuordnung"] == {"tafern": "taverne"}, "Datei-Profil gespeichert")

# --- Auftritts-Modus: Profile nur im Speicher, beim Ausschalten auf die Karte ---
open(os.environ["ZS_AUFTRITT"], "w").close()
vorher = datei()
B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "stimme2", "profil": {"schwelle": {"taverne": .7}}})
pruefe("stimme2" not in datei().get("profile", {}), "im Auftritts-Modus wird das Profil nicht geschrieben")
pruefe("stimme2" in B.sprache_anfrage("/zyn/sprache", {})["profile"], "… ist aber sofort wirksam")
os.remove(os.environ["ZS_AUFTRITT"])
B.sprache_nachschreiben()
pruefe("stimme2" in datei().get("profile", {}), "nach dem Auftritts-Modus landet es auf der Karte")

# --- Dauertest sperrt Schreiben ---
B.dauertest_laeuft = lambda: True
pruefe(B.sprache_anfrage("/zyn/sprache/saetze", {"neu": {"s": ["x y"], "tun": [["welt", "taverne"]]}})["ok"] is False, "Dauertest: keine Sätze speichern")
pruefe(B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "lernen": {"gehoert": "a", "gemeint": "b"}})["ok"] is False, "Dauertest: kein Profil")
pruefe("/zyn/sprache/saetze" in B.DAUERTEST_GESPERRT and "/zyn/sprache/profil" in B.DAUERTEST_GESPERRT, "Pfade in DAUERTEST_GESPERRT")
B.dauertest_laeuft = lambda: False

# --- Protokoll: höchstens 200 Einträge ---
for i in range(230):
    B.sprache_anfrage("/zyn/sprache/protokoll", {"eintrag": {"text": "satz %d" % i, "tun": ["welt/taverne"]}})
p = B.sprache_anfrage("/zyn/sprache", {})["protokoll"]
pruefe(len(p) == 200 and p[-1]["text"] == "satz 229", "Protokoll hält die letzten 200")

# --- Wächter: Neustart nach 5 s, höchstens 3× in 5 min, dann „pausiert“ ---
B.HOEREN_BEFEHL = [sys.executable, "-c", "pass"]       # endet sofort
B.hoeren_soll = lambda: True
starts = []
alt = B.hoeren_starten
B.hoeren_starten = lambda: (starts.append(1), alt())[1]
t = 1000.0
for i in range(40):
    B.hoeren_waechter_schritt(t)
    t += 2.0
    if B.HOEREN["proc"] is not None:
        B.HOEREN["proc"].wait(5)
pruefe(len(starts) == 4, "erster Start + höchstens 3 Neustarts nach Absturz, dann Schluss (%d)" % len(starts))
pruefe(B.HOEREN["zustand"].get("fehler") == "pausiert", "Zustand „pausiert“")
B.hoeren_starten = alt
B.HOEREN.update(pausiert=False, starts=[], tot_seit=None)
B.hoeren_soll = lambda: False
B.hoeren_waechter_schritt(t)
pruefe(B.HOEREN["proc"] is None, "nicht gewollt: kein Hör-Dienst")
# geplantes An und Aus (Bühne verlassen, Zuhören aus/an, Eingang gewechselt) ist kein Absturz
B.HOEREN.update(pausiert=False, starts=[], tot_seit=None, abstuerze=[])
B.HOEREN["zustand"]["fehler"] = None
B.HOEREN_BEFEHL = [sys.executable, "-c", "import time; time.sleep(60)"]
soll = [True]
B.hoeren_soll = lambda: soll[0]
starts = []
B.hoeren_starten = lambda: (starts.append(1), alt())[1]
for i in range(8):
    soll[0] = True
    B.hoeren_waechter_schritt(t); t += 2.0
    soll[0] = False
    B.hoeren_waechter_schritt(t); t += 2.0
B.hoeren_starten = alt
pruefe(len(starts) == 8 and not B.HOEREN["pausiert"] and B.HOEREN["zustand"].get("fehler") != "pausiert", "8× geplant an/aus in 5 min: nie „pausiert“ (%d Starts)" % len(starts))

# --- Einhör-Runde: Proben sammeln (überstehen einen Abbruch), fertig → Profil ---
B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "start", "stimme": "stimme3", "neu": True})
B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "probe", "stimme": "stimme3", "teil": "raum", "eintrag": {"ruhe": [-58, -59], "sprache": [-30, -29]}})
B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "probe", "stimme": "stimme3", "teil": "woerter", "eintrag": {"ziel": "taverne", "frei": ["taferne"], "grammatik": [["", 0]]}})
pruefe(B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "probe", "stimme": "stimme3", "teil": "stoer_frei", "eintrag": ["und dann war da was", 5]})["ok"], "Störprobe: freie Sätze angenommen")
pruefe(B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "probe", "stimme": "stimme3", "teil": "raum", "eintrag": {"ruhe": ["x"], "sprache": [None]}})["ok"] is False, "unsinnige Raum-Werte: abgelehnt, kein Absturz")
B.SPRACHE_RUNDE.clear()            # wie nach einem Neustart der Brücke
r = B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "start", "stimme": "stimme3"})
pruefe(len(r.get("runde", {}).get("woerter", [])) == 1, "abgebrochene Runde wird fortgesetzt (%s)" % r.get("runde"))
r = B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "fertig", "stimme": "stimme3", "verboten": ["und", "taverne"]})
pr = datei()["profile"].get("stimme3", {})
pruefe(r["ok"] and r["uebernommen"] and pr.get("zuordnung", {}).get("taferne") == "taverne" and pr.get("tor", {}).get("ruhe_db") == -58.5, "fertig: Profil gespeichert (%s)" % pr)
pruefe(r["profil"]["ergebnis"]["versuche"] == 1, "Ergebnis kommt zurück")
open(os.environ["ZS_AUFTRITT"], "w").close()
pruefe(B.sprache_anfrage("/zyn/sprache/einhoeren", {"was": "start", "stimme": "stimme1"})["ok"] is False, "Auftritts-Modus: keine Einhör-Runde")
os.remove(os.environ["ZS_AUFTRITT"])
pruefe("/zyn/sprache/einhoeren" in B.DAUERTEST_GESPERRT, "Einhör-Runde im Dauertest gesperrt")

# --- Satz testen (Handy): schickt die Aktionen an die Seite, prüft sie vorher ---
gesendet = []
alt_senden = B.senden
B.senden = lambda e: gesendet.append(e)
r = B.sprache_anfrage("/zyn/sprache/test", {"tun": [["welt", "lagerfeuer"], ["zeit", "nacht"]]})
pruefe(r["ok"] and gesendet and gesendet[-1].get("unterart") == "test" and gesendet[-1]["tun"] == [["welt", "lagerfeuer"], ["zeit", "nacht"]], "Testen schickt die Aktionen an die Seite")
pruefe(B.sprache_anfrage("/zyn/sprache/test", {"tun": [["boese", "x"]]})["ok"] is False, "unsinnige Aktion wird nicht getestet")
B.senden = alt_senden

# --- Eingänge zum Auswählen (aus JACK; im Test über IMRES_EINGAENGE) ---
os.environ["IMRES_EINGAENGE"] = "system:capture_1,system:capture_2"
r = B.sprache_anfrage("/zyn/sprache", {})
pruefe(r.get("eingaenge") == ["system:capture_1", "system:capture_2"], "Eingänge werden angeboten (%s)" % r.get("eingaenge"))
r = B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"eingang": "system:capture_2"}})
pruefe(r["einstellungen"]["eingang"] == "system:capture_2", "Eingang wählbar")
r = B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"eingang": "boese:port"}})
pruefe(r["einstellungen"]["eingang"] == "system:capture_2", "nur angebotene Eingänge (oder leer = automatisch)")
B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"eingang": ""}})
pruefe(B.sprache_laden()["einstellungen"]["eingang"] == "", "leer = automatisch")

# --- „pausiert“ verschwindet nach 10 min von selbst (neuer Versuch) ---
B.HOEREN.update(pausiert=False, starts=[], abstuerze=[], tot_seit=None, proc=None)
B.HOEREN_BEFEHL = [sys.executable, "-c", "pass"]
B.hoeren_soll = lambda: True
t = 50000.0
for i in range(30):
    B.hoeren_waechter_schritt(t); t += 2.0
    if B.HOEREN["proc"] is not None:
        B.HOEREN["proc"].wait(5)
pruefe(B.HOEREN["pausiert"], "nach 4 Abstürzen pausiert")
B.HOEREN_BEFEHL = [sys.executable, "-c", "import time; time.sleep(30)"]
B.hoeren_waechter_schritt(t + 601)
pruefe(not B.HOEREN["pausiert"] and B.HOEREN["zustand"].get("fehler") is None and B.HOEREN["proc"] is not None, "nach 10 min: Meldung weg, neuer Versuch")
B.hoeren_beenden()
B.hoeren_soll = lambda: False
pruefe("grammatik" in B.sprache_anfrage("/zyn/sprache", {})["zustand"], "Zustand sagt, ob der Hör-Dienst eine Grammatik hat")

# --- Grammatik und Taste gehen an den Hör-Dienst (nicht blockierend, auch ohne Dienst) ---
r = B.sprache_anfrage("/zyn/sprache/grammatik", {"woerter": ["wald", "[unk]"]})
pruefe(r["ok"] and B.HOEREN["grammatik"] == ["wald", "[unk]"], "Grammatik gemerkt (für den nächsten Start)")
pruefe(B.sprache_anfrage("/zyn/sprache/taste", {"was": "halten"})["ok"], "Taste ohne laufenden Dienst: kein Fehler, kein Hänger")

if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Sprache in der Brücke in Ordnung")
