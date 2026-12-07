#!/usr/bin/env python3
"""Test der WLAN-Wache der Brücke (ohne Zynthian, ohne echtes nmcli).

Ein falsches „nmcli“ im PATH schreibt jeden Aufruf in eine Liste; die Standard-Route kommt aus einer Testdatei statt
/proc/net/route. Geprüft wird:
  * Verbindung da (LAN oder WLAN): kein einziger nmcli-Aufruf, nichts im Protokoll – stundenlang.
  * Verbindung reißt ab: Versuche erst nach 1, 2, 5, 10, dann alle 30 min – nie öfter; NetworkManager wählt das Netz
    („nmcli dev connect“), kein eigenes Suchen („wifi list --rescan“) und kein „con up“ mit einzelnen Netzen.
  * Ungültiges gemerktes Passwort: genau einmal gemeldet, danach nie wieder benutzt – bis zur neuen Eingabe.
  * Mit ZynSimple-WLAN-Speicher: keine eigenen Profile anlegen, keine Passwörter abfragen.
  * „Jetzt neu verbinden“ von Hand geht jederzeit.
Aufruf: python3 zynthian/tests/wlan_test.py"""
import importlib.util
import json
import os
import stat
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-wlan-")
seite = os.path.join(tmp, "seite")
os.makedirs(seite)
bin_ = os.path.join(tmp, "bin")
os.makedirs(bin_)
AUFRUFE = os.path.join(tmp, "aufrufe.txt")
ZUSTAND = os.path.join(tmp, "wlan-zustand")      # was das falsche nmcli als Zustand des WLAN-Geräts meldet
with open(ZUSTAND, "w") as f:
    f.write("disconnected")
nmcli = os.path.join(bin_, "nmcli")
with open(nmcli, "w") as f:
    f.write("""#!/bin/sh
echo "$*" >> '%s'
case "$*" in
  "radio wifi") echo enabled ;;
  "-t -f DEVICE,TYPE,STATE dev") echo "eth0:ethernet:unavailable"; echo "wlan0:wifi:$(cat '%s')" ;;
  "-t -f NAME,TYPE con show") echo "Heimnetz:802-11-wireless"; echo "Hotspot:802-11-wireless" ;;
  *"802-11-wireless.ssid,802-11-wireless.mode"*Hotspot*) printf 'zynthian\\nap\\n' ;;
  *"802-11-wireless.ssid,802-11-wireless.mode"*) printf 'Heimnetz\\ninfrastructure\\n' ;;
  "dev connect wlan0") echo "Gerät »wlan0« erfolgreich aktiviert"; exit 0 ;;
esac
exit 0
""" % (AUFRUFE, ZUSTAND))
os.chmod(nmcli, os.stat(nmcli).st_mode | stat.S_IEXEC)
os.environ["PATH"] = bin_ + os.pathsep + os.environ.get("PATH", "")
ROUTEN = os.path.join(tmp, "route")
os.environ["IMRES_ROUTEN"] = ROUTEN
os.environ["IMRES_ZS_WLAN_SPEICHER"] = os.path.join(tmp, "gibt-es-nicht.py")

sys.argv = ["imres-bruecke.py", "--seite", seite, "--zyn", ZYN, "--kein-midi"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
B.time.sleep = lambda s: None          # „2 s warten“ beim Einschalten des Funks: im Test nicht nötig

KOPF = "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT\n"
fehler = []


def pruefe(bed, text):
    print(("✓ " if bed else "✗ ") + text)
    if not bed:
        fehler.append(text)


def route(schnitt):
    with open(ROUTEN, "w") as f:
        f.write(KOPF)
        f.write("%s\t0002A8C0\t00000000\t0001\t0\t0\t100\t00FFFFFF\t0\t0\t0\n" % (schnitt or "eth0"))   # nur das eigene Netz
        if schnitt:
            f.write("%s\t00000000\t0102A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0\n" % schnitt)        # Standard-Route


def aufrufe():
    try:
        with open(AUFRUFE) as f:
            return [z.strip() for z in f if z.strip()]
    except OSError:
        return []


def leeren():
    open(AUFRUFE, "w").close()


def log():
    try:
        with open(B.WLAN_LOG, encoding="utf-8") as f:
            return f.read()
    except OSError:
        return ""


# 1) per LAN verbunden, WLAN nicht: 6 Stunden lang nichts tun
route("eth0")
t0 = 1_000_000.0
B._wlan_pruefen(t0)                    # beim Start einmal: Passwort des aktiven Profils merken (nur ohne ZynSimple)
leeren()
for m in range(1, 6 * 60):
    B._wlan_pruefen(t0 + m * 60)
pruefe(aufrufe() == [], "LAN verbunden: 6 h ohne einen einzigen nmcli-Aufruf (vorher: alle 30 min Suchen + Verbinden)")
pruefe(B._netz_da() == "eth0", "Verbindung wird ohne nmcli aus der Routen-Tabelle erkannt (LAN)")
route("wlan0")
pruefe(B._netz_da() == "wlan0", "… und genauso über WLAN")

# 2) Verbindung reißt ab: Rückoff 1, 2, 5, 10, 30, 30 … min
B._wlan.update(da=None)
route("wlan0")
B._wlan_pruefen(t0)
route("")
leeren()
versuche = []
t = t0
while t < t0 + 3 * 3600:
    t += 60
    vorher = len([a for a in aufrufe() if a == "dev connect wlan0"])
    B._wlan_pruefen(t)
    if len([a for a in aufrufe() if a == "dev connect wlan0"]) > vorher:
        versuche.append(round((t - t0) / 60))
abst = [b - a for a, b in zip([0] + versuche, versuche)]
pruefe(versuche[:5] == [2, 4, 9, 19, 49], "Rückoff nach dem Abriss: Versuche nach %s min (Abstände %s)" % (versuche[:6], abst[:6]))
pruefe(all(x >= 30 for x in abst[5:]), "danach höchstens alle 30 min")
pruefe(not any("rescan" in a or a.startswith("con up") for a in aufrufe()),
       "kein eigenes Suchen, kein „con up“ mit einzelnen Netzen – NetworkManager wählt selbst")
pruefe("Verbindung" in log() and "nächster Versuch" in log(), "Abriss und Versuche stehen im Protokoll")

# NetworkManager verbindet gerade selbst: nicht dazwischenfunken
with open(ZUSTAND, "w") as f:
    f.write("connecting (configuring)")
leeren()
B._wlan["naechster"] = 0
B._wlan_pruefen(t + 60)
pruefe("dev connect wlan0" not in aufrufe(), "verbindet NetworkManager gerade selbst, stößt die Wache nicht dazwischen an")
with open(ZUSTAND, "w") as f:
    f.write("disconnected")

# 3) Verbindung kommt zurück: Zähler zurück, wieder Ruhe
route("wlan0")
B._wlan_pruefen(t + 120)
leeren()
for m in range(120):
    B._wlan_pruefen(t + 180 + m * 60)
pruefe(aufrufe() == [], "wieder verbunden: Ruhe")
pruefe("wieder da" in log(), "„Verbindung wieder da“ im Protokoll")

# 4) ungültiges gemerktes Passwort: genau einmal melden, nie wieder benutzen
with open(B.WLAN_DATEI, "w", encoding="utf-8") as f:
    json.dump({"TP-LINK_A521": {"pw": "kurz"}, "Vodafone-27AC": {"pw": "gutes-passwort-123"}}, f)
route("")
B._wlan.update(da=None)
leeren()
for m in range(0, 6 * 60):
    B._wlan_pruefen(t0 + 10 * 3600 + m * 60)
pruefe(log().count("ungültig: TP-LINK_A521") == 1, "ungültiges Passwort genau einmal gemeldet (vorher alle 30 min)")
pruefe(not any("TP-LINK_A521" in a for a in aufrufe()), "… und nie an NetworkManager gegeben")
pruefe(any(a.startswith("con add") and "Vodafone-27AC" in a for a in aufrufe()),
       "ohne ZynSimple: fehlendes Profil aus dem eigenen Speicher wieder angelegt")
pruefe(B._wlan_lesen()["TP-LINK_A521"].get("ungueltig") is True, "im Speicher als ungültig markiert")
B.wlan_merken("TP-LINK_A521", "neues-passwort-9")
pruefe(not B._wlan_lesen()["TP-LINK_A521"].get("ungueltig"), "neue Eingabe hebt die Sperre auf")

# 5) mit ZynSimple-WLAN-Speicher: keine eigenen Profile, keine Passwort-Abfragen
zs = os.path.join(tmp, "wlan_speicher.py")
open(zs, "w").close()
B.ZS_WLAN_SPEICHER = zs
route("")
B._wlan.update(da=None)
leeren()
for m in range(0, 3 * 60):
    B._wlan_pruefen(t0 + 20 * 3600 + m * 60)
pruefe(not any(a.startswith("con add") or a.startswith("con modify") or "-s -g" in a for a in aufrufe()),
       "mit ZynSimple: keine eigenen Profile, keine Passwörter abgefragt (das macht dessen WLAN-Speicher)")
pruefe(any(a == "dev connect wlan0" for a in aufrufe()), "… NetworkManager wird nach Abriss trotzdem mit Rückoff angestoßen")
route("eth0")
B._wlan_pruefen(t0 + 30 * 3600)
leeren()
B._wlan_pruefen(t0 + 30 * 3600 + 60)
pruefe(aufrufe() == [], "nach neuer Verbindung mit ZynSimple: kein Passwort-Übernehmen")

# 6) von Hand: jederzeit
leeren()
erg = B.netz({"aktion": "wlan_neu"})
pruefe("dev connect wlan0" in aufrufe(), "„Jetzt neu verbinden“ (Knopf) stößt NetworkManager sofort an: " + str(erg.get("meldung")))
leeren()
B.netz({"aktion": "wlan_liste"})
pruefe(any("--rescan no" in a for a in aufrufe()), "WLAN-Liste bei bestehender Verbindung ohne Suchen")
leeren()
B.netz({"aktion": "wlan_liste", "suchen": True})
pruefe(any("--rescan yes" in a for a in aufrufe()), "„Neu suchen“ sucht wirklich")

print()
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("WLAN-Wache: alles in Ordnung")
