#!/usr/bin/env python3
"""„Probe mitschreiben“ in Barden Beats (seit 1.27) – ohne Zynthian, gegen die Bibliothek, wie sie am Gerät installiert ist
(tests/zyngemeinsam_aktuell: unveränderte Kopie von ZynSimples gemeinsam/zyngemeinsam, API 2.13).
Geprüft wird:
  * ohne Probe: Tasten, Fernbedienung, MIDI, Wächter-Ereignisse hinterlassen nichts (kein Ereignis, kein Ordner) – wie bisher
  * /zyn/probe (GET Stand, POST umschalten/an/aus): derselbe gemeinsame Schalter wie im Mischpult, im Dauertest gesperrt
  * mit Probe: Tasten und Fernbedienung, Regler (gedrosselt), MIDI-Eingang und Takt, Seitenwechsel/Klangwelt, was die Seite
    meldet (spielt, Tempo, Tonart, Pegel), Ereignisse von Ton-/Seiten-Wächter, Fehler im Pult
  * die Brücke läuft immer: sie schreibt nur mit, solange die Bühne vorne ist (einmal dabei: bis zum Ende der Probe)
  * der Probe-Bericht hat die Zeile „Barden Beats: …“ im Klartext
  * zyn.js: eine Zeile im System-Menü, die nur ihren Text ändert
  * Rückfall: nur die Ersatzkopie (ohne probe) oder ohne Bibliothek → /zyn/probe sagt „nicht da“, kein Faden, alles wie bisher
Aufruf: python3 zynthian/tests/probe_test.py"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
ROLLE = sys.argv[1] if len(sys.argv) > 1 else "alles"
tmp = tempfile.mkdtemp(prefix="imres-probe-")
os.makedirs(os.path.join(tmp, "seite"))
if ROLLE == "alles":
    os.environ["ZG_ZIEL"] = os.path.join(HIER, "zyngemeinsam_aktuell")          # „installiert“ = Stand von ZynSimple
else:
    os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine-installierte-bibliothek")  # nur die Ersatzkopie (kennt probe nicht)
if ROLLE == "ohne":
    os.environ["IMRES_OHNE_ZG"] = "1"
fehler = []


def pruefe(ok, text, mehr=""):
    print(("  ✓ " if ok else "  ✗ ") + text + (("   [" + str(mehr)[:500] + "]") if mehr and not ok else ""), flush=True)
    if not ok:
        fehler.append(text)


def warten_bis(bed, zeit=8.0):
    ende = time.time() + zeit
    while time.time() < ende and not bed():
        time.sleep(0.02)
    return bool(bed())


opt = os.path.join(tmp, "a", "optionen.json")
os.makedirs(os.path.dirname(opt))
json.dump({}, open(opt, "w"))
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", opt]
spec = importlib.util.spec_from_file_location("bruecke_probe", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]


def holen(pfad):
    return json.loads(urllib.request.urlopen(basis + pfad, timeout=5).read())


def schicken(pfad, d):
    rq = urllib.request.Request(basis + pfad, data=json.dumps(d).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(rq, timeout=5).read())


def faeden():
    return [t for t in threading.enumerate() if t.name == "zg-probe"]


if ROLLE != "alles":
    wer = "nur die Ersatzkopie (ohne probe)" if ROLLE == "ersatz" else "ganz ohne Bibliothek"
    pruefe(B.zg_pr is None and not B.probe_an(), wer + ": kein Probe-Modus")
    d = holen("/zyn/probe")
    pruefe(d.get("da") is False and d.get("an") is False, wer + ": GET /zyn/probe sagt „nicht da“ (die Menüzeile erscheint nicht)")
    pruefe(schicken("/zyn/probe", {"was": "an"}).get("ok") is False, wer + ": POST /zyn/probe tut nichts")
    schicken("/zyn/hw", {"typ": "taste", "name": "PLAY", "art": "kurz"})
    schicken("/zyn/haenger", {"neu": [{"art": "fehler", "ms": 0, "info": "Test"}]})
    pruefe(not faeden() and not os.path.isdir(os.path.join(tmp, "a", "zg-test", "probe")), wer + ": kein Faden, kein Ordner – wie bisher")
    print("Probe mitschreiben (%s):" % ROLLE, "alles in Ordnung" if not fehler else "%d Fehler" % len(fehler))
    os._exit(1 if fehler else 0)

print("== Brücke mit der installierten Bibliothek (API 2.13)")
pr = B.zg_pr
pruefe(pr is not None and os.path.dirname(B.zg.__file__).startswith(os.path.join(HIER, "zyngemeinsam_aktuell")), "zyngemeinsam.probe geladen (installierte Fassung)")
pr.TAKT_AN_S, pr.TAKT_AUS_S, pr.MINUTE_S = 0.3, 0.15, 1.0          # am Gerät: 2 s mit Probe, 5 s ohne, je Minute eine Zusammenfassung
pruefe(pr.ORDNER.startswith(tmp), "die Mitschrift liegt im Testordner (keine echten Geräte-Dateien)", pr.ORDNER)
threading.Thread(target=B._probe_faden, daemon=True, name="zg-probe").start()       # (am Gerät startet ihn main())
d = holen("/zyn/probe")
pruefe(d.get("da") is True and d.get("an") is False and d.get("max_min") == 120, "GET /zyn/probe: da, aus, höchstens 120 min", d)

print("== ohne Probe: nichts wird mitgeschrieben")
schicken("/zyn/hw", {"typ": "taste", "name": "PLAY", "art": "kurz"})
schicken("/zyn/hw", {"typ": "dreh", "nr": 1, "d": 1})
schicken("/zyn/taste", {"name": "STOP"})
schicken("/zyn/fern", {"typ": "aktion", "id": "start"})
schicken("/zyn/zustand", {"seite": "index", "modus": "pult", "text": "Taverne"})
schicken("/zyn/haenger", {"neu": [{"art": "ton", "ms": 200, "info": "Ton stockte"}]})
B.usb_gesehen("usb:tr-8s", b"\xf8")
B.zg_mw.aktivitaet("din", bytes([0x90, 60, 100]))
time.sleep(0.5)
pruefe(not B.probe_an() and not pr._ereignisse and not pr._midi["ein"] and not os.path.isdir(pr.ORDNER),
       "Tasten, Fernbedienung, MIDI, Wächter: kein Ereignis, nichts gezählt, kein Ordner")

print("== Dauertest: gesperrt")
echt = B.dauertest_laeuft
B.dauertest_laeuft = lambda: True
try:
    r = schicken("/zyn/probe", {"was": "an"})
except Exception as e:
    r = {"ok": False, "fehler": str(e)}
B.dauertest_laeuft = echt
pruefe(not r.get("ok") and not pr.an(), "im Dauertest lässt sich die Probe nicht schalten", r)

print("== Probe an (System-Menü → POST /zyn/probe)")
t0 = time.perf_counter()
r = schicken("/zyn/probe", {"was": "umschalten"})
dauer = time.perf_counter() - t0
pruefe(r.get("ok") and r["stand"]["an"] and "wird mitgeschrieben" in r.get("text", ""), "einschalten: ok, Text für die Meldung (kein Dialog)", r)
pruefe(dauer < 0.5, "… kehrt sofort zurück (%.0f ms)" % (dauer * 1000))
pruefe(warten_bis(lambda: os.path.exists(pr.MARKE)) and pr.stand()["von"] == "Barden Beats", "die gemeinsame Marke liegt da (gilt fürs ganze Gerät)")
pruefe(warten_bis(lambda: B.PROBE["dabei"] and B.probe_an()), "die Brücke schreibt mit (Bühne ist vorne)")
d = holen("/zyn/probe")
pruefe(d["an"] and d["seit_uhr"] and d["dauer"] and 118 <= d["rest_min"] <= 120 and d["schreibt"], "GET /zyn/probe: läuft seit …, Rest in Minuten", d)

schicken("/zyn/hw", {"typ": "taste", "name": "PLAY", "art": "kurz"})
for _ in range(15):
    schicken("/zyn/hw", {"typ": "dreh", "nr": 2, "d": 1})
schicken("/zyn/taste", {"name": "STOP", "art": "kurz"})
schicken("/zyn/dreh", {"nr": 0, "d": -2})
schicken("/zyn/fern", {"typ": "aktion", "id": "naechste"})
schicken("/zyn/fern", {"typ": "kachel", "i": 3})
schicken("/zyn/fern", {"typ": "seite", "id": "ambient"})
schicken("/zyn/zustand", {"seite": "ambient", "modus": "klangwelten", "text": "Klangwelt: Nebelwald"})
schicken("/zyn/melden", {"werte": {"spielt": True, "tempo": 124, "tonart": "D Moll", "pegel": 0.5, "ton": True}})
for i in range(212):
    B.zg_mw.aktivitaet("din", bytes([0x90, 50 + i % 9, 90]))            # (so meldet der DinLeser der Bibliothek jede Note)
    B.zg_mw.gesendet("din", bytes([0x94, 50 + i % 9, 90]))               # … und was das Thru hinausgibt
for _ in range(48):
    B.usb_gesehen("usb:tr-8s", b"\xf8")
schicken("/zyn/haenger", {"neu": [{"art": "fehler", "ms": 0, "info": "Pult: TypeError: x is undefined @ zyn.js:123"},
                                  {"art": "ton", "ms": 180, "info": "Ton stockte"}, {"art": "ui", "ms": 900, "info": "Bild stand"}]})
B.haenger_merken("info", info="zählt nicht als Ereignis")
t0 = time.perf_counter()
for _ in range(3000):
    B.probe_ereignis("taste", "Flut")
je = (time.perf_counter() - t0) / 3000
pruefe(je < 2e-4, "eine Zeile für die Mitschrift kostet %.1f µs (nur Speicher)" % (je * 1e6))
time.sleep(2.2)

print("== die Bühne ist nicht mehr vorne (Mischpult vorn): nichts Neues mehr, aber die laufende Probe wird sauber beendet")
B.buehne_laeuft = lambda: False
warten_bis(lambda: not B.PROBE["vorn"], 3)
schicken("/zyn/taste", {"name": "REC", "art": "kurz"})
pruefe(not B.probe_an() and B.PROBE["dabei"], "nicht vorne: keine neuen Ereignisse; der Mitschreiber bleibt bis zum Ende der Probe dabei")
r = schicken("/zyn/probe", {"was": "aus"})
pruefe(r.get("ok") and "Bericht" in r.get("text", ""), "ausschalten: ok", r)
pruefe(warten_bis(lambda: [x for x in pr.liste() if not x["laeuft"]], 12), "der Bericht entsteht von selbst")
pruefe(warten_bis(lambda: not B.PROBE["dabei"], 5), "… danach ruht der Mitschreiber")
text = pr.bericht_text()
u = pr.bericht() or {}
zeile = next((x for x in u.get("programme", []) if x["titel"] == "Barden Beats"), {})
pruefe("[Barden Beats] schreibt mit" in text and "gestartet im Barden Beats" in text.splitlines()[1], "Verlauf: Barden Beats schreibt unter seinem Namen mit")
pruefe("[Barden Beats] taste: PLAY kurz" in text and "taste: Fernbedienung: STOP kurz" in text and "taste: Fernbedienung: Aktion naechste" in text
       and "taste: Fernbedienung: Kachel 3" in text and "taste: Fernbedienung: Regler 1 gedreht" in text, "Tasten und Fernbedienung als kurze Zeilen")
pruefe(text.count("taste: Regler 3 gedreht") == 1, "Regler: eine Zeile je Sekunde, nicht je Raste")
pruefe("seite: ambient · klangwelten · Klangwelt: Nebelwald" in text and "seite: Fernbedienung: Seite ambient" in text
       and "] seite = ambient" in text and "] laeuft = Klangwelt: Nebelwald" in text, "Seitenwechsel und Klangwelt-Start")
pruefe("[Barden Beats] MIDI EIN din: 212 Noten · auf Kanal 1" in text and "MIDI AUS → din: 212 Noten · auf Kanal 5" in text
       and "MIDI EIN usb:tr-8s: 0 Noten · 48 Clock-Meldungen" in text, "MIDI-Eingang, Thru und Takt (gezählt von der Bibliothek)",
       "\n".join(z for z in text.splitlines() if "MIDI" in z))
pruefe("fehler: fehler · Pult: TypeError" in text and "waechter: ton 180 ms · Ton stockte" in text and "waechter: ui 900 ms" in text
       and "zählt nicht als Ereignis" not in text, "Fehler im Pult und Ereignisse der Wächter (Ton stockte, Bild stand)")
pruefe("weitere Tasten (nur gezählt)" in text and "taste: REC" not in text, "Tastenflut gedrosselt; nichts aus der Zeit, als die Bühne nicht vorne war")
pruefe(all(k in text for k in ("] spielt = ja", "] tonart = D Moll", "] takt = ", "] ton = Seite spielt über JACK", "] clock = ", "summe_db", "tempo_bpm", "luecken=")),
       "Zustand und Messwerte: spielt, Tonart, Takt, Ton, Pegel-Spitze, Tempo, Lücken")
s_ = zeile.get("satz", "")
pruefe("Handpan-Noten kamen an: 212 auf Kanal 1" in s_ and "Clock von „usb:tr-8s“: ja, 124 BPM" in s_ and "weitergegeben an DIN: 212 Noten" in s_
       and "Ton: Seite spielt über JACK, 1 Lücken, Spitze −6 dB" in s_ and "1 Fehler: fehler · Pult: TypeError" in s_ and zeile.get("stufe") == "gelb",
       "Probe-Bericht: Zeile „Barden Beats: Handpan-Noten kamen an: 212 auf Kanal 1 · Clock …: ja, 124 BPM · … · Ton: …“", zeile)
pruefe(len(u.get("glieder", [])) == 8, "die acht Kettenglieder des Mischpults bleiben")

print("== neue Probe, während die Bühne NICHT vorne ist (z. B. im Mischpult): Barden Beats schreibt nicht mit")
pr.starten("Mischpult", warten=True)
time.sleep(1.2)
roh = open(pr._roh_pfad(pr.stand()["name"]), encoding="utf-8").read()
pruefe(not B.PROBE["dabei"] and "Barden Beats" not in roh, "keine Zeile von Barden Beats (im Bericht des Mischpults steht sie dann nicht)")
B.buehne_laeuft = lambda: True
pruefe(warten_bis(lambda: B.PROBE["dabei"], 5), "kommt die Bühne nach vorne, steigt sie von selbst ein (Probe übersteht den Programmwechsel)")
pr.beenden("Mischpult", warten=True)
warten_bis(lambda: not B.PROBE["dabei"], 8)

print("== zyn.js: Zeile im System-Menü")
js = open(os.path.join(ZYN, "zyn.js"), encoding="utf-8").read()
menue = js[js.index("function systemMenue()"):js.index("function hilfe()")]
pruefe('data-zm="probe" id="zm-probe"' in menue and "probe: () =>" in menue and 'zgPost("/zyn/probe", { was: "umschalten" })' in menue
       and "confirm(" not in menue, "System-Menü: eine Zeile „Probe mitschreiben“, ein Tipp schaltet (kein Dialog)")
pruefe("probeSetzen" in js and "b.dataset.stand !== h" in js, "… nur der Text der Zeile ändert sich (kein Neuaufbau des Menüs)")

for rolle, titel in (("ersatz", "== Rückfall: nur die Ersatzkopie"), ("ohne", "== Rückfall: ohne Bibliothek")):
    print(titel)
    r = subprocess.run([sys.executable, os.path.abspath(__file__), rolle], timeout=120)
    if r.returncode != 0:
        fehler.append("Teil „%s“ ist gescheitert" % rolle)
print("\nProbe mitschreiben:", "alles in Ordnung" if not fehler else "%d Fehler" % len(fehler))
for f_ in fehler:
    print("   ✗", f_)
os._exit(1 if fehler else 0)
