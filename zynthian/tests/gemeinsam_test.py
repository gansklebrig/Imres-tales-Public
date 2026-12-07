#!/usr/bin/env python3
"""Test der Umstellung auf die gemeinsame Bibliothek zyngemeinsam (API 2) – ohne Zynthian.
Geprüft wird:
  * Die Brücke lädt zyngemeinsam (Ersatzkopie zyngemeinsam_ersatz/, mindestens API 2) und schreibt im Test nie in echte
    Geräte-Dateien.
  * Neue Endpunkte: /zyn/midiweg (GET bild_daten + zeilen, POST weiter), /zyn/check (GET mit Bühnen-Check, POST start und
    antwort), /zyn/zustand (Felder der Leiste), /zyn/melden, /zyn/auftritt. Unbekannte Schlüssel werden abgewiesen,
    während des Dauertests ändert nichts.
  * Thru und MIDI-Takt kommen aus dem MIDI-Weg (midiweg.thru("din","din"), midiweg.takt()); /zyn/optionen schreibt Thru
    in den MIDI-Weg, die Takt-Quelle aber NIE (nur im MIDI-Weg).
  * Auftritts-Modus: sperrt Updates, Neustart und Ausschalten; „auftritt-aus“ schaltet ihn aus.
  * Rückfall ohne Bibliothek (IMRES_OHNE_ZG=1): alle Endpunkte antworten, Leiste aus dem eigenen Stand, Takt über Optionen.
  * Tasten: ALT + TEMPO schaltet die Takt-Quelle nicht mehr um (zyn.js), REC startet/stoppt eine Aufnahme nur nach 5 s
    Halten (HalteTaste: 4,9 s löst nicht aus, 5 s löst aus), Stille liegt auf ALT + REC, System-Menü auf BACK 3 s.
  * imres-tasten.py: Meldungen des gemeinsamen Tasten-Helfers („T NAME 1|0“, „D nr schritte“) werden zu denselben
    Ereignissen wie bisher (druck, kurz/lang, los, Drehregler, Tastenbelegung), BACK 10 s meldet den Notausgang.
  * DIN-Buchse über midi.DinLeser (DinGemeinsam): Thru aus dem MIDI-Weg mit Kanal-Umschreiben, Noten und Clock kommen an,
    Lämpchen (midiweg.aktivitaet/gesendet), Buchse zu, sobald die Bühne nicht läuft.
  * imres_update.py: Git-Weg der Bibliothek, Auftritts-Sperre, Rückfall-Code 3 ohne Bibliothek.
Aufruf: python3 zynthian/tests/gemeinsam_test.py"""
import importlib.util
import json
import os
import pty
import select
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-zg-")
os.makedirs(os.path.join(tmp, "seite"))
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine-installierte-bibliothek")    # nur die Ersatzkopie zählt
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def bruecke_laden(name, optionen, ohne_zg=False):
    if ohne_zg:
        os.environ["IMRES_OHNE_ZG"] = "1"
    else:
        os.environ.pop("IMRES_OHNE_ZG", None)
    sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test", "--port", "0",
                "--optionen", optionen]
    spec = importlib.util.spec_from_file_location(name, os.path.join(ZYN, "imres-bruecke.py"))
    b = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(b)
    b.AUFTRITT_ABGESCHALTET = False                 # prüft das Verhalten im Auftritts-Modus (vorerst abgeschaltet)
    if b.zg_au is not None:
        b.zg_au.ABGESCHALTET = False
    srv = b.ThreadingHTTPServer(("127.0.0.1", 0), b.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return b, srv, "http://127.0.0.1:%d" % srv.server_address[1]


def holen(basis, pfad):
    return json.loads(urllib.request.urlopen(basis + pfad, timeout=5).read())


def schicken(basis, pfad, d):
    rq = urllib.request.Request(basis + pfad, data=json.dumps(d).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(rq, timeout=5).read())


# ---------------------------------------------------------------------------------------------------------
print("== Brücke mit gemeinsamer Bibliothek")
opt1 = os.path.join(tmp, "a", "optionen.json")
os.makedirs(os.path.dirname(opt1))
json.dump({"thruKanalEin": 2, "thruKanalAus": 6, "takt": "master"}, open(opt1, "w"))     # alter Stand von Barden Beats
B, srv, basis = bruecke_laden("bruecke_zg", opt1)
pruefe(B.zg is not None and B.zg.API_VERSION >= 2, "zyngemeinsam geladen (API %s)" % (B.zg.API_VERSION if B.zg else "–"))
pruefe(os.path.dirname(B.zg.__file__).startswith(os.path.join(ZYN, "zyngemeinsam_ersatz")), "aus der Ersatzkopie neben der Brücke")
pruefe(os.path.isfile(os.path.join(ZYN, "zyngemeinsam_ersatz", "zyngemeinsam", "VERSION")), "Ersatzkopie hat eine VERSION")
weg = os.path.join(tmp, "a", "zg-test", "midi-weg.json")
d = holen(basis, "/zyn/midiweg")
pruefe(d.get("da") is True and d["bild"]["links"] and d["bild"]["rechts"] and d["zeilen"], "GET /zyn/midiweg: bild_daten + zeilen")
pruefe(os.path.isfile(weg), "MIDI-Weg liegt im Testordner (keine echten Geräte-Dateien)")
pruefe(d["bild"]["vorne"] == "Barden Beats", "Mitte heißt „Barden Beats“")
t = B.zg_mw.thru("din", "din")
pruefe((t["kanal_rein"], t["kanal_raus"]) == (2, 6), "alte Thru-Kanäle aus optionen.json übernommen (2 → 6)")
o = holen(basis, "/zyn/optionen")
pruefe(o["thruKanalEin"] == 2 and o["thruKanalAus"] == 6, "/zyn/optionen zeigt die Thru-Kanäle aus dem MIDI-Weg")
modus0 = B.zg_mw.takt()["modus"]
pruefe(o["takt"] == B.TAKT_VON_MW[modus0], "MIDI-Takt in den Optionen = midiweg.takt() (%s → %s)" % (modus0, o["takt"]))

# Optionen: Thru geht in den MIDI-Weg, die Takt-Quelle nicht
o = schicken(basis, "/zyn/optionen", {"thruKanalEin": 1, "thruKanalAus": 5, "takt": "aus" if o["takt"] != "aus" else "master"})
t = B.zg_mw.thru("din", "din")
pruefe((t["kanal_rein"], t["kanal_raus"]) == (1, 5) and B.thru_kanaele() == (1, 5), "POST /zyn/optionen: Thru-Kanäle landen im MIDI-Weg")
pruefe(B.zg_mw.takt()["modus"] == modus0 and o["takt"] == B.TAKT_VON_MW[modus0], "POST /zyn/optionen ändert die Takt-Quelle NICHT")
o = schicken(basis, "/zyn/optionen", {"thruKanalAus": 17, "thruKanalEin": -1})
pruefe(B.zg_mw.thru("din", "din")["kanal_raus"] == 5 and o["thruKanalEin"] == 1, "ungültige Kanäle nicht übernommen")
o = schicken(basis, "/zyn/optionen", {"midiThru": False})
pruefe(B.zg_mw.thru("din", "din")["an"] is False and o["midiThru"] is False, "MIDI-Thru aus → im MIDI-Weg aus")
schicken(basis, "/zyn/optionen", {"midiThru": True})

# MIDI-Weg umstellen: nur hier die Takt-Quelle
r = schicken(basis, "/zyn/midiweg", {"was": "weiter", "schluessel": "takt"})
neu = B.zg_mw.takt()["modus"]
pruefe(r.get("ok") and neu != modus0 and r.get("stand", {}).get("da"), "POST /zyn/midiweg weiter „takt“: %s → %s" % (modus0, neu))
pruefe(B.OPT["takt"] == B.TAKT_VON_MW[neu], "OPT.takt folgt sofort (%s)" % B.OPT["takt"])
r = schicken(basis, "/zyn/midiweg", {"was": "weiter", "schluessel": "takt", "zurueck": True})
pruefe(B.zg_mw.takt()["modus"] == modus0, "zurück (Regler links) stellt wieder um")
r = schicken(basis, "/zyn/midiweg", {"was": "weiter", "schluessel": "../../etc"})
pruefe(r.get("ok") is False, "unbekannter Schlüssel abgewiesen")
k0 = B.zg_mw.lesen()["ziele"][0]["kanal"]
r = schicken(basis, "/zyn/midiweg", {"was": "weiter", "schluessel": "ziel:streichfett:kanal"})
pruefe(r.get("ok") and B.zg_mw.lesen()["ziele"][0]["kanal"] == (k0 + 1) % 17, "Kanal raus Streichfett eins weiter")

# Leiste
r = schicken(basis, "/zyn/melden", {"werte": {"spielt": True, "tempo": 128, "tonart": "D Moll", "pegel": 0.4, "unsinn": 1}})
pruefe(r.get("ok") and r.get("n") == 4, "POST /zyn/melden nimmt nur bekannte Felder")
z = holen(basis, "/zyn/zustand")
f = {x["feld"]: x for x in z["felder"]}
pruefe(z.get("da") is True and z.get("hoehe") == 52, "GET /zyn/zustand: Felder der Bibliothek, 52 px")
pruefe(f.get("start", {}).get("wert") is True and f.get("tempo", {}).get("text") == "128" and f.get("tonart", {}).get("text") == "D Moll",
       "Leiste: ▶, Tempo 128, Tonart D Moll")
pruefe(all(k in f for k in ("takt", "midi", "ton", "last", "schloss")), "Leiste: Takt, Handpan → Streichfett, Ton, Last, Schloss")
pruefe(f["schloss"]["wert"] is False, "Schloss offen (Auftritts-Modus aus)")

# Auftritts-Modus
r = schicken(basis, "/zyn/auftritt", {"an": True})
B.zg_au.warten(3)
pruefe(r.get("an") is True and holen(basis, "/zyn/auftritt").get("an") is True, "POST /zyn/auftritt an")
pruefe(os.path.exists(os.environ["ZS_AUFTRITT"]) and os.environ["ZS_AUFTRITT"].startswith(tmp), "Datei auftritt-modus (im Testordner)")
for akt in ("aktualisieren", "zurueck", "neustart", "aus"):
    r = schicken(basis, "/zyn/system", {"aktion": akt})
    pruefe(r.get("ok") is False and "Auftritts-Modus" in r.get("fehler", ""), "Auftritts-Modus sperrt „%s“" % akt)
pruefe({x["feld"]: x for x in holen(basis, "/zyn/zustand")["felder"]}["schloss"]["wert"] is True, "Leiste zeigt das Schloss")
pruefe(holen(basis, "/zyn/sperre").get("an") is True, "alter Name /zyn/sperre zeigt den Auftritts-Modus")
r = schicken(basis, "/zyn/system", {"aktion": "auftritt-aus"})
B.zg_au.warten(3)
pruefe(r.get("ok") and not holen(basis, "/zyn/auftritt").get("an") and not os.path.exists(os.environ["ZS_AUFTRITT"]), "„auftritt-aus“ schaltet ihn aus")

# Bühnen-Check
c = holen(basis, "/zyn/check")
pruefe(isinstance(c.get("buehne"), dict) and len(c["buehne"]["punkte"]) == 9, "GET /zyn/check: Bühnen-Check mit 9 Punkten")
pruefe(c["buehne"]["urteil"]["stufe"] == "offen", "vor dem Start: Urteil offen")
r = schicken(basis, "/zyn/check", {"was": "antwort", "klingt": True})
pruefe(r.get("ok") is False, "Antwort ohne wartende Testnote wird abgewiesen")
B.check_obj().warten_s = 0.6           # im Test nicht 20 s auf die Handpan warten
B.check_obj().clock_s = 0.3
B.check_obj().auftritt_am_ende = False
r = schicken(basis, "/zyn/check", {"was": "start"})
pruefe(r.get("ok") and r.get("check", {}).get("laeuft"), "POST /zyn/check start: läuft")
r2 = schicken(basis, "/zyn/check", {"was": "start"})
pruefe("schon" in r2.get("text", ""), "zweites Start während des Laufs: läuft schon")
B.check_obj().warten(30)
c = holen(basis, "/zyn/check")["buehne"]
pruefe(not c["laeuft"] and c["urteil"]["stufe"] in ("gruen", "rot") and c["urteil"]["titel"], "Check fertig: Urteil „%s“" % c["urteil"]["titel"])
p = {x["id"]: x for x in c["punkte"]}
pruefe(p["testnote"]["stufe"] == "gelb" and "kein DIN-Ausgang" in p["testnote"]["satz"], "ohne offene DIN-Buchse: Testnote nie ins Leere")
pruefe(os.path.isfile(os.environ["ZG_CHECK_LOG"]), "Ergebnis im Protokoll buehnen-check.log")

# Dauertest
B.dauertest_laeuft = lambda: True
for pfad, dd in (("/zyn/midiweg", {"was": "weiter", "schluessel": "takt"}), ("/zyn/check", {"was": "start"}), ("/zyn/auftritt", {"an": True})):
    r = schicken(basis, pfad, dd)
    pruefe(r.get("ok") is False and "Dauertest" in r.get("fehler", ""), "Dauertest: POST %s ändert nichts" % pfad)
pruefe(B.zg_mw.takt()["modus"] == modus0, "… die Takt-Quelle blieb")
B.dauertest_laeuft = lambda: False
srv.shutdown()

# ---------------------------------------------------------------------------------------------------------
print("== Rückfall ohne Bibliothek (IMRES_OHNE_ZG=1)")
opt2 = os.path.join(tmp, "b", "optionen.json")
os.makedirs(os.path.dirname(opt2))
B2, srv2, basis2 = bruecke_laden("bruecke_ohne", opt2, ohne_zg=True)
pruefe(B2.zg is None and B2.zg_mw is None, "Brücke läuft ohne zyngemeinsam")
d = holen(basis2, "/zyn/midiweg")
pruefe(d.get("da") is False and d.get("grund"), "GET /zyn/midiweg: da = false mit Grund")
pruefe(schicken(basis2, "/zyn/midiweg", {"was": "weiter", "schluessel": "takt"}).get("ok") is False, "POST /zyn/midiweg: freundlich abgewiesen")
schicken(basis2, "/zyn/melden", {"werte": {"spielt": True, "tempo": 97}})
z = holen(basis2, "/zyn/zustand")
f = {x["feld"]: x for x in z["felder"]}
pruefe(z.get("da") is False and f["start"]["wert"] is True and f["tempo"]["text"] == "97" and "takt" in f and "schloss" in f,
       "Leiste aus dem eigenen Stand (▶, 97, Takt, Schloss)")
c = holen(basis2, "/zyn/check")
pruefe(c.get("buehne") is None and "last" in c, "GET /zyn/check: alter Auftritts-Check, kein Bühnen-Check")
pruefe(schicken(basis2, "/zyn/check", {"was": "start"}).get("ok") is False, "POST /zyn/check: abgewiesen (Bibliothek fehlt)")
o = schicken(basis2, "/zyn/optionen", {"takt": "master", "thruKanalEin": 3})
pruefe(o["takt"] == "master" and o["thruKanalEin"] == 3 and B2.thru_kanaele() == (3, 0), "Optionen wie bisher (Takt im Menü, Thru-Kanäle)")
B2.AUFTRITT_DATEI = os.path.join(tmp, "b", "auftritt-modus")
schicken(basis2, "/zyn/auftritt", {"an": True})
pruefe(os.path.exists(B2.AUFTRITT_DATEI) and holen(basis2, "/zyn/auftritt")["an"], "Auftritts-Modus auch ohne Bibliothek (Datei)")
r = schicken(basis2, "/zyn/system", {"aktion": "aktualisieren"})
pruefe(r.get("ok") is False, "… und er sperrt Updates")
schicken(basis2, "/zyn/auftritt", {"an": False})
pruefe(not os.path.exists(B2.AUFTRITT_DATEI), "… aus")
pruefe(B2.BT_GEMEINSAM is False, "Bluetooth: ohne Bibliothek der alte Weg (bluetooth.py von ZynSimple)")
pruefe(B.BT_GEMEINSAM is True, "Bluetooth: mit Bibliothek python3 -m zyngemeinsam.bluetooth")
srv2.shutdown()
os.environ.pop("IMRES_OHNE_ZG", None)

# ---------------------------------------------------------------------------------------------------------
print("== zyn.js: Tasten nach der Grund-Karte")
js = open(os.path.join(ZYN, "zyn.js"), encoding="utf-8").read()
pruefe("optSetzen({ takt" not in js and "takt: [W(" not in js, "keine Taste und keine Tasten-Aktion schaltet die Takt-Quelle (ALT + TEMPO)")
pruefe('"imres-zyn-rec111"' in js and 'REC: "aufnahme"' in js and '"ALT+REC": "stille"' in js, "REC = Aufnahme, Stille auf ALT + REC (mit einmaliger Umstellung)")
pruefe("const REC_HALTEN_S = 5.0" in js and "class HalteTaste" in js and "recFunktion(name)" in js, "REC nur über HalteTaste (5 s)")
pruefe('case "MENU": if (alt) return false; zpMenue(); return true;' in js and "if (lang) systemMenue(); else zurueck();" in js,
       "System-Menü auf BACK 3 s, MENU lang = Menü")
pruefe("sperrTaste" not in js and "imres-zp-sperre\", \"0\") === \"1\"" not in js, "keine Bühnen-Sperre mehr (MENU 3 s)")
pruefe("/zyn/zustand" in js and "/zyn/melden" in js and "/zyn/midiweg" in js and '"/zyn/check", { was: "start" }' in js, "Leiste, MIDI-Weg und Bühnen-Check holen die neuen Endpunkte")
pruefe("confirm(" not in js and "prompt(" not in js, "kein Rückfrage-Dialog")
if os.system("command -v node >/dev/null 2>&1") == 0:
    probe = os.path.join(tmp, "halte_probe.js")
    teil = js[js.index("  class HalteTaste {"):js.index("  let recHalt = null;")]
    with open(probe, "w", encoding="utf-8") as fh:
        fh.write(teil + r"""
const erg = [];
for (const s of [4.9, 5.0]) {
  let n = 0; const h = new HalteTaste("REC", 5.0, () => n++);
  h.start(0); for (let t = 0; t <= s * 1000 + 1e-6; t += 100) h.schritt(t); h.schritt(s * 1000);
  erg.push(n);
}
let n2 = 0; const h2 = new HalteTaste("REC", 5.0, () => n2++); h2.start(0); h2.schritt(4900); h2.abbrechen(); h2.schritt(6000);
erg.push(n2);
let n3 = 0; const h3 = new HalteTaste("REC", 5.0, () => n3++); h3.start(0); h3.schritt(5000); h3.schritt(9000); erg.push(n3);
console.log(JSON.stringify(erg));
""")
    aus = subprocess.run(["node", probe], capture_output=True, text=True)
    pruefe(aus.stdout.strip() == "[0,1,0,1]", "HalteTaste: 4,9 s löst nicht aus, 5 s löst aus, Loslassen bricht ab, nur einmal (%s)" % (aus.stdout.strip() or aus.stderr[-200:]))
else:
    print("  (node fehlt – HalteTaste übersprungen)")

# ---------------------------------------------------------------------------------------------------------
print("== imres-tasten.py: gemeinsamer Tasten-Helfer → Brücke")
os.environ["ZS_KOMBIS"] = os.path.join(tmp, "kombis.json")
spec = importlib.util.spec_from_file_location("imres_tasten", os.path.join(ZYN, "imres-tasten.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)
T.tb.DATEI = os.path.join(tmp, "tasten.json")
raus, notaus = [], []
v = T.Verarbeiter(senden=raus.append, notaus=lambda: notaus.append(1))
v.zeile("T PLAY 1 0.0", 10.0)
v.zeile("T PLAY 0 0.1", 10.1)
pruefe([e.get("art") for e in raus if e.get("name") == "PLAY"] == ["druck", "kurz", "los"], "PLAY: druck · kurz · los")
raus.clear()
v.zeile("T REC 1 0", 20.0)
v.tick(23.0, notausgang_hier=False)
v.zeile("T REC 0 0", 25.5)
pruefe([e.get("art") for e in raus if e.get("name") == "REC"] == ["druck", "lang", "los"], "REC gehalten: druck · lang (während des Haltens) · los")
raus.clear()
v.zeile("D 2 -3", 30.0)
pruefe(raus == [{"typ": "dreh", "nr": 2, "d": -3}], "Drehregler 3 −3")
raus.clear()
v.zeile("T BACK 1 0", 40.0)
v.zeile("T BACK_LANG 1", 43.0)
v.tick(43.1, notausgang_hier=False)
v.tick(50.2, notausgang_hier=False)
v.zeile("T BACK 0 0", 51.0)
arten = [e.get("art") or e.get("typ") for e in raus]
pruefe(arten.count("lang") == 1 and "notausgang" in arten and not notaus, "BACK: einmal lang (3 s), nach 10 s Notausgang gemeldet (macht der Helfer)")
json.dump({"barden": {"REC": "STOP", "STOP": "REC"}}, open(T.tb.DATEI, "w"))
raus.clear()
v.zeile("T REC 1 0", 60.0)
v.zeile("T REC 0 0", 60.1)
pruefe([e.get("name") for e in raus if e.get("typ") == "taste"][:1] == ["STOP"], "Tastenbelegung gilt (REC ↔ STOP getauscht)")
pruefe(T.zg_laden(2) is not None and "zyngemeinsam.tasten" in " ".join(T.helfer_befehl(T.zg_laden(2))[0]), "Helfer: python3 -m zyngemeinsam.tasten")
os.environ["IMRES_OHNE_ZG"] = "1"
pruefe(T.zg_laden(2) is None, "ohne Bibliothek: eigener Weg (libzyncore direkt)")
os.environ.pop("IMRES_OHNE_ZG", None)

# ---------------------------------------------------------------------------------------------------------
print("== DIN-Buchse über midi.DinLeser (DinGemeinsam)")
sys.path.insert(0, ZYN)
import imres_midi as M  # noqa: E402
haupt, neben = pty.openpty()
pfad = os.ttyname(neben)
ereignisse, noten, ticks = [], [], []
laeuft = {"an": True}
DG = M.DinGemeinsam(B.zg_midi, B.zg_mw, ereignisse.append, lambda: laeuft["an"], pfad=pfad, alsa_pruefen=lambda: False,
                    pruef_abstand=0.2, tick=lambda: ticks.append(1), note=noten.append)
B.zg_mw.alt_setzen(din_thru=True, thru_kanal_ein=1, thru_kanal_aus=5)
DG.start()
ok = False
ende = time.monotonic() + 6
while time.monotonic() < ende and not DG.offen():
    time.sleep(0.05)
pruefe(DG.offen() and DG.stand()["status"] == "direkt", "Buchse offen (gemeinsamer Leser): %s" % DG.stand()["status"])


def lesen_alles(fd, s=0.5):
    erg, e = b"", time.monotonic() + s
    while time.monotonic() < e:
        r, _, _ = select.select([fd], [], [], 0.05)
        if r:
            erg += os.read(fd, 4096)
    return erg


os.write(haupt, bytes([0x90, 50, 100, 0xF8, 0x80, 50, 0, 0x92, 60, 90]))
raus_b = lesen_alles(haupt)
pruefe(bytes([0x94, 50, 100]) in raus_b and bytes([0x84, 50, 0]) in raus_b, "Thru Kanal 1 → 5 (Note an und aus)")
pruefe(bytes([0x92, 60, 90]) not in raus_b and bytes([0x94, 60, 90]) not in raus_b, "anderer Kanal geht nicht durch (Kanal rein = 1)")
pruefe(any(e.get("art") == "note" and e.get("note") == 50 for e in ereignisse), "Note kommt bei der Bühne an")
pruefe(len(noten) >= 1 and ticks, "Bühnen-Check sieht Note und Clock")
st = DG.stand()
pruefe(st["zuletzt"] and st["thru_n"] >= 2 and st["kanal_ein"] == 1 and st["kanal_aus"] == 5 and st["leser"] == "zyngemeinsam", "Stand für /zyn/din")
a = B.zg_mw._aktiv_alle()
pruefe("din" in a["quellen"] and "din" in a["ziele"], "Lämpchen: Aktivität am DIN-Eingang und -Ausgang")
pruefe(DG.usb_weiter(bytes([0x90, 62, 80])) and bytes([0x94, 62, 80]) in lesen_alles(haupt), "USB-Note → DIN-Ausgang, umgeschrieben auf Kanal 5")
pruefe(DG.alle_noten_aus() and bytes([0xB0, 123, 0]) in lesen_alles(haupt), "All Notes Off nach dem Umstellen")
laeuft["an"] = False
ende = time.monotonic() + 4
while time.monotonic() < ende and DG.offen():
    time.sleep(0.05)
pruefe(not DG.offen() and DG.stand()["status"] == "ruht", "Bühne läuft nicht: Buchse zu")
DG.beenden()
B.zg_mw.alt_setzen(din_thru=True, thru_kanal_ein=0, thru_kanal_aus=0)

# ---------------------------------------------------------------------------------------------------------
print("== imres_update.py: Git-Weg der Bibliothek")
daten = os.path.join(tmp, "up")
quelle = os.path.join(tmp, "quelle")
os.makedirs(quelle)
g = lambda *a, **k: subprocess.run(["git"] + list(a), capture_output=True, text=True, **k)
g("init", "-q", "-b", "main", quelle)
open(os.path.join(quelle, "a.txt"), "w").write("eins")
g("-C", quelle, "add", ".")
g("-C", quelle, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "1")
g("clone", "-q", "--depth", "1", "file://" + quelle, os.path.join(daten, "seite"))
open(os.path.join(quelle, "a.txt"), "w").write("zwei")
g("-C", quelle, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qam", "2")
umg = dict(os.environ, ZS_AUFTRITT=os.path.join(tmp, "up-auftritt"), ZG_UPDATESPERRE=os.path.join(tmp, "up-sperre"), ZS_DT_MARKE=os.path.join(tmp, "dt"))
open(umg["ZS_AUFTRITT"], "w").close()
r = subprocess.run([sys.executable, os.path.join(ZYN, "imres_update.py"), daten], capture_output=True, text=True, env=umg)
pruefe(r.returncode == 4 and "Auftritts-Modus" in r.stdout and open(os.path.join(daten, "seite", "a.txt")).read() == "eins",
       "Auftritts-Modus: kein Update (Rückgabe 4)")
os.remove(umg["ZS_AUFTRITT"])
# Herkunft auf die lokale Quelle (statt GitHub): der Git-Weg holt „origin“
g("-C", os.path.join(daten, "seite"), "remote", "set-url", "origin", "file://" + quelle)
r = subprocess.run([sys.executable, os.path.join(ZYN, "imres_update.py"), daten], capture_output=True, text=True, env=dict(umg, IMRES_ZWEIG="main"))
pruefe(r.returncode == 0 and "SCHRITT" in r.stdout and open(os.path.join(daten, "seite", "a.txt")).read() == "zwei",
       "Update über GitWeg: neue Fassung getauscht (%s)" % r.stdout.strip().splitlines()[-1:] if r.stdout.strip() else r.stderr[-200:])
pruefe(any(x.startswith("seite.alt-") for x in os.listdir(daten)), "alte Fassung bleibt als seite.alt-<Datum>")
r = subprocess.run([sys.executable, os.path.join(ZYN, "imres_update.py"), daten], capture_output=True, text=True, env=umg)
pruefe(r.returncode == 0 and "neuesten Stand" in r.stdout, "zweites Mal: schon auf dem neuesten Stand")
r = subprocess.run([sys.executable, os.path.join(ZYN, "imres_update.py"), daten], capture_output=True, text=True, env=dict(umg, IMRES_OHNE_ZG="1"))
pruefe(r.returncode == 3, "ohne Bibliothek: Rückgabe 3 → imres-modus nimmt den bisherigen Weg")
modus = open(os.path.join(ZYN, "imres-modus"), encoding="utf-8").read()
pruefe("imres_update.py" in modus and "auftritt-modus" in modus and '[ "$RC" != 3 ]' in modus, "imres-modus: Git-Weg, Auftritts-Sperre, Rückfall")

if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Gemeinsame Bibliothek: alles grün.")
