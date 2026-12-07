#!/usr/bin/env python3
"""Test von „🎧 Bluetooth“ (Brücke /zyn/bluetooth) mit einer Attrappe für ZynSimples bluetooth.py – ohne Zynthian.
Geprüft wird:
  * fehlt bluetooth.py: Stand meldet „fehlt“, Aktionen antworten „Bluetooth: braucht ZynSimple 10.0“.
  * POST antwortet sofort, die Aktion läuft im Hintergrund; GET zeigt die laufende Aufgabe und danach das Ergebnis.
  * Eine zweite Aktion während der ersten wird abgewiesen, ungültige Adressen und Aktionen ebenso.
  * Fehler von bluetooth.py landen im Ergebnis; kaputte Antworten bringen die Brücke nicht durcheinander.
  * „einrichten“ nicht im Auftritts-Modus; /zyn/bluetooth ist für den Dauertest gesperrt (auch über HTTP).
  * Verbinden schaltet den alten Weg (Chromium direkt an die Box) ab, damit die Bühne an system:playback ankommt.
  * zyn.js hat die Seite (Einträge, Hinweis zur Verzögerung, kein confirm()).
Aufruf: python3 zynthian/tests/bluetooth_test.py"""
import importlib.util
import json
import os
import stat
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-bt-")
os.makedirs(os.path.join(tmp, "seite"))
SKRIPT = os.path.join(tmp, "bluetooth.py")
AUFRUFE = os.path.join(tmp, "aufrufe.txt")
os.environ["IMRES_BLUETOOTH"] = SKRIPT

ATTRAPPE = r'''#!/usr/bin/env python3
import json, os, sys, time
A = %r
K = os.path.join(os.path.dirname(A), "konf.json")
with open(A, "a") as f:
    f.write(" ".join(sys.argv[1:]) + "\n")
k = json.load(open(K)) if os.path.exists(K) else {"an": False, "ziel": "", "name": ""}
G = [{"mac": "AA:BB:CC:DD:EE:01", "name": "Anlage", "gekoppelt": True, "verbunden": k.get("an", False), "audio": True},
     {"mac": "AA:BB:CC:DD:EE:02", "name": "Handy", "gekoppelt": False, "verbunden": False, "audio": False}]
def stand():
    return {"da": True, "eingerichtet": False, "an": k.get("an", False), "ziel": k.get("ziel", ""), "name": k.get("name", ""),
            "verbunden": k.get("an", False), "bruecke": k.get("an", False), "geraete": G}
w = sys.argv[1]
if w == "stand": print("Lärm vorher"); print(json.dumps(stand()))
elif w == "suchen": time.sleep(0.6); print(json.dumps(stand()))
elif w == "verbinden":
    time.sleep(0.3)
    if sys.argv[2] == "AA:BB:CC:DD:EE:02": print(json.dumps({"fehler": "Koppeln ging nicht"}))
    else:
        json.dump({"an": True, "ziel": sys.argv[2], "name": "Anlage"}, open(K, "w")); print(json.dumps({"ok": True, "text": "✓ Verbunden"}))
elif w == "trennen": k["an"] = False; json.dump(k, open(K, "w")); print(json.dumps({"ok": True, "text": "✓ getrennt"}))
elif w == "einrichten": print("kaputt, kein JSON")
else: print(json.dumps({"ok": True, "text": "✓ " + w}))
''' % AUFRUFE

sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test", "--port", "0"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
B.AUFTRITT_DATEI = os.path.join(tmp, "auftritt-modus")
B.AUSGANG_DATEI = os.path.join(tmp, "ausgang")

fehler = []


def pruefe(ok, text):
    print(("✓ " if ok else "✗ ") + text)
    if not ok:
        fehler.append(text)


def warten(sek=10):
    t0 = time.time()
    while B.bt_lage["laeuft"] and time.time() - t0 < sek:
        time.sleep(0.05)
    return not B.bt_lage["laeuft"]


def aufrufe():
    try:
        with open(AUFRUFE) as f:
            return f.read().split("\n")
    except OSError:
        return []


# 1) ohne ZynSimple 10.0
st = B.bluetooth_stand()
pruefe(st.get("fehlt") is True and "ZynSimple 10.0" in st.get("fehler", ""), "ohne bluetooth.py: Stand meldet „braucht ZynSimple 10.0“")
r = B.bluetooth_aktion({"was": "suchen"})
pruefe(not r["ok"] and r["fehler"] == "Bluetooth: braucht ZynSimple 10.0", "ohne bluetooth.py: Aktion abgewiesen mit klarer Meldung")

# 2) mit Attrappe
with open(SKRIPT, "w") as f:
    f.write(ATTRAPPE)
os.chmod(SKRIPT, os.stat(SKRIPT).st_mode | stat.S_IEXEC)
B.bt_lage["zeit"] = 0
st = B.bluetooth_stand()
pruefe(not st.get("fehlt") and len(st.get("geraete", [])) == 2 and st["aufgabe"]["laeuft"] == "", "Stand mit Geräten (Lärm vor der JSON-Zeile stört nicht)")

t0 = time.time()
r = B.bluetooth_aktion({"was": "suchen"})
pruefe(r["ok"] and time.time() - t0 < 0.3, "POST antwortet sofort, Suche läuft im Hintergrund")
st = B.bluetooth_stand()
pruefe(st["aufgabe"]["laeuft"] == "suchen", "GET zeigt die laufende Aufgabe")
r2 = B.bluetooth_aktion({"was": "trennen"})
pruefe(not r2["ok"] and "beschäftigt" in r2["fehler"], "zweite Aktion während der ersten wird abgewiesen")
pruefe(warten(), "Suche wird fertig")
st = B.bluetooth_stand()
pruefe(st["aufgabe"]["ergebnis"]["ok"] and st["aufgabe"]["ergebnis"]["was"] == "suchen", "Ergebnis der Suche steht im Stand")
pruefe("suchen 8" in aufrufe(), "bluetooth.py wurde mit „suchen 8“ aufgerufen")

pruefe(not B.bluetooth_aktion({"was": "verbinden", "mac": "kaputt; rm -rf /"})["ok"], "ungültige Adresse abgewiesen")
pruefe(not B.bluetooth_aktion({"was": "dienst"})["ok"], "unbekannte Aktion abgewiesen")

# alter Weg (Chromium direkt an die Box) wird beim Verbinden abgeschaltet
with open(B.AUSGANG_DATEI, "w") as f:
    f.write("bt:AA:BB:CC:DD:EE:01")
pruefe(B.bluetooth_stand()["alterWeg"] is True, "Stand erkennt den alten Weg")
r = B.bluetooth_aktion({"was": "verbinden", "mac": "aa:bb:cc:dd:ee:01"})
pruefe(r["ok"] and warten(), "Verbinden läuft durch (Adresse in Großbuchstaben)")
st = B.bluetooth_stand()
pruefe(st["aufgabe"]["ergebnis"]["ok"] and st["an"] and st["verbunden"], "verbunden, Musik auch über Bluetooth an")
pruefe(not os.path.exists(B.AUSGANG_DATEI) and st["alterWeg"] is False, "alter Weg abgeschaltet – Bühne spielt wieder an system:playback")

r = B.bluetooth_aktion({"was": "verbinden", "mac": "AA:BB:CC:DD:EE:02"})
warten()
e = B.bluetooth_stand()["aufgabe"]["ergebnis"]
pruefe(r["ok"] and not e["ok"] and "Koppeln" in e["fehler"], "Fehler von bluetooth.py landen im Ergebnis")

# kaputte Antwort
B.bluetooth_aktion({"was": "einrichten"})
warten()
e = B.bluetooth_stand()["aufgabe"]["ergebnis"]
pruefe(not e["ok"] and "unerwartete Antwort" in e["fehler"], "kaputte Antwort wird als Fehler gemeldet")

# Auftritts-Modus
open(B.AUFTRITT_DATEI, "w").close()
r = B.bluetooth_aktion({"was": "einrichten"})
pruefe(not r["ok"] and "Auftritts-Modus" in r["fehler"], "„einrichten“ im Auftritts-Modus abgewiesen")
r = B.bluetooth_aktion({"was": "trennen"})
pruefe(r["ok"] and warten(), "Trennen geht auch im Auftritts-Modus")
os.remove(B.AUFTRITT_DATEI)

# Dauertest: über HTTP gesperrt
pruefe("/zyn/bluetooth" in B.DAUERTEST_GESPERRT, "/zyn/bluetooth steht in DAUERTEST_GESPERRT")
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = "http://127.0.0.1:%d/zyn/bluetooth" % srv.server_address[1]
B.dauertest_laeuft = lambda: True
vorher = len(aufrufe())
req = urllib.request.Request(url, data=json.dumps({"was": "trennen"}).encode(), headers={"Content-Type": "application/json"})
d = json.loads(urllib.request.urlopen(req, timeout=10).read())
pruefe(not d["ok"] and "Dauertest" in d["fehler"] and not B.bt_lage["laeuft"], "Dauertest: POST ändert nichts")
B.dauertest_laeuft = lambda: False
d = json.loads(urllib.request.urlopen(url, timeout=10).read())
pruefe("geraete" in d and "aufgabe" in d, "GET /zyn/bluetooth liefert den Stand über HTTP")
d = json.loads(urllib.request.urlopen(req, timeout=10).read())
pruefe(d["ok"] and warten(), "POST /zyn/bluetooth startet die Aktion über HTTP")
pruefe(len(aufrufe()) > vorher, "Aktion kam bei bluetooth.py an")
srv.shutdown()

# Oberfläche
with open(os.path.join(ZYN, "zyn.js"), encoding="utf-8") as f:
    js = f.read()
for t in ("🎧 Bluetooth", "/zyn/bluetooth", "🔍 ", "Geräte suchen", "Musik auch über Bluetooth", "Trennen", "Bluetooth-Ton einrichten",
          "Nochmal tippen", "Bluetooth hinkt ~0,2 s hinterher – zum Live-Spielen den Kabelausgang nehmen", "braucht ZynSimple 10.0"):
    pruefe(t in js, "zyn.js enthält „" + t + "“")
pruefe("confirm(" not in js, "zyn.js fragt nie mit confirm()")

print("Alles grün." if not fehler else "%d Fehler" % len(fehler))
sys.exit(1 if fehler else 0)
