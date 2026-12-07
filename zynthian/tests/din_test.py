#!/usr/bin/env python3
"""Test der DIN-Buchse direkt und von MIDI-Thru (imres_midi.MidiLeser, TaktAuswerter, DinBuchse) – ohne Zynthian.
Die DIN-Buchse wird durch ein Pseudo-Terminal (pty) ersetzt: was die Handpan schicken würde, schreiben wir in die
eine Seite, was zum Streichfett ginge, lesen wir dort wieder heraus.
Geprüft wird:
  * Byte-Leser: Running Status, Realtime-Bytes mitten in Nachrichten, SysEx überspringen, System Common, Reste.
  * Auswertung: Note an (Kanal/Note/Wert), CC, Programmwechsel, Clock → Puls/Tempo, Start/Continue/Stop, Songposition.
  * Thru schreibt genau die Kanal-Nachrichten 0x80–0xEF (keine Clock, kein SysEx), abschaltbar.
  * Thru, USB-Noten und Master-Clock aus mehreren Fäden gleichzeitig: nichts doppelt, nichts ineinander.
  * Die Buchse wird geschlossen, sobald die Bühne nicht mehr läuft und beim Beenden.
  * Ohne /dev/ttyAMA0 (oder wenn ttymidi sie hat) passiert nichts.
  * MIDI-Kanäle (1.10): Thru „Kanal rein“ filtert, „Kanal raus“ schreibt um (auch USB), unter der Sperre, Stand zeigt
    die Kanäle; Umstellen lässt nichts hängen (All Notes Off); Optionen nehmen nur 1–16 (bzw. 0) an.
  * Brücke: /zyn/din antwortet; zyn.js hat die Zeilen, „Handpan führt“ ist Standard und wird einmalig umgestellt.
Aufruf: python3 zynthian/tests/din_test.py"""
import importlib.util
import json
import os
import pty
import select
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
sys.path.insert(0, ZYN)
import imres_midi as M  # noqa: E402

fehler = []


def pruefe(bed, text):
    print(("  ✓ " if bed else "  ✗ ") + text)
    if not bed:
        fehler.append(text)


def warte(bed, s=3.0):
    ende = time.monotonic() + s
    while time.monotonic() < ende:
        if bed():
            return True
        time.sleep(0.02)
    return bed()


def lesen_alles(fd, s=0.4):
    erg, ende = b"", time.monotonic() + s
    while time.monotonic() < ende:
        r, _, _ = select.select([fd], [], [], 0.05)
        if r:
            try:
                erg += os.read(fd, 4096)
            except OSError:
                break
    return erg


print("== Byte-Leser")
L = M.MidiLeser()
pruefe(L.futter(b"\x90\x3c\x64") == [b"\x90\x3c\x64"], "einfache Note")
pruefe(L.futter(b"\x3e\x50\x40\x00") == [b"\x90\x3e\x50", b"\x90\x40\x00"], "Running Status (zwei Noten ohne Statusbyte)")
L = M.MidiLeser()
pruefe(L.futter(b"\x90\x3c\xf8\x64") == [b"\xf8", b"\x90\x3c\x64"], "Clock mitten in einer Note")
pruefe(L.futter(b"\x3e") == [] and L.futter(b"\xfa\x70") == [b"\xfa", b"\x90\x3e\x70"], "Nachricht über zwei Lesevorgänge, Start dazwischen")
L = M.MidiLeser()
pruefe(L.futter(b"\xf0\x41\x10\x42\xf8\x12\xf7\xb0\x14\x7f") == [b"\xf8", b"\xb0\x14\x7f"], "SysEx übersprungen (Clock darin kommt durch)")
pruefe(L.futter(b"\xf0\x01\x02\xc1\x05") == [b"\xc1\x05"], "SysEx ohne F7, neue Nachricht beendet es")
L = M.MidiLeser()
pruefe(L.futter(b"\x90\x3c\x64\xf2\x10\x02\x3c\x64") == [b"\x90\x3c\x64", b"\xf2\x10\x02"], "System Common hebt Running Status auf")
pruefe(L.futter(b"\x12\x34") == [], "lose Datenbytes ohne Status werden verworfen")
L = M.MidiLeser()
pruefe(L.futter(b"\xc0\x05\x07\xd2\x40\xe0\x00\x40") == [b"\xc0\x05", b"\xc0\x07", b"\xd2\x40", b"\xe0\x00\x40"], "Zwei-Byte-Nachrichten mit Running Status, Pitch Bend")
pruefe(L.futter(b"\xfe\xfd\xff") == [b"\xfe", b"\xff"], "Active Sensing / Reset kommen, Undefiniertes nicht")

print("== Auswertung wie aseqdump")
ev = []
A = M.TaktAuswerter(ev.append)
for b in (b"\x90\x32\x64", b"\x90\x32\x00", b"\x80\x32\x00", b"\xb3\x14\x7f", b"\xc0\x04"):
    A.nachricht(b)
pruefe(ev == [{"typ": "midi", "art": "note", "kanal": 1, "note": 50, "wert": 100},
              {"typ": "midi", "art": "cc", "kanal": 4, "cc": 20, "wert": 127},
              {"typ": "midi", "art": "programm", "kanal": 1, "programm": 4}], "Note an (Wert 0 = aus), CC, Programmwechsel")
ev.clear()
A.nachricht(b"\xfa")
for _ in range(48):
    A.nachricht(b"\xf8")
    time.sleep(0.004)
A.nachricht(b"\xfb")
A.nachricht(b"\xfc")
A.nachricht(b"\xf2\x08\x00")
arten = [e["art"] for e in ev]
pruefe(arten[0] == "start" and arten.count("puls") == 2 and arten[-2:] == ["weiter", "stop"], "Start, zwei Pulse aus 48 Clocks, Continue, Stop")
pulse = [e for e in ev if e["art"] == "puls"]
pruefe(pulse[0]["n"] == 0 and pulse[1]["n"] == 1, "erster Puls nach Start ist Schlag 0")
pruefe(A.uhr == 8 * 6 - 1, "Songposition setzt die Uhr")
ev.clear()
roh = A.zeile(" 20:0   Note on                 1, note 62, velocity 90")
pruefe(roh == b"\x91\x3e\x5a" and ev[-1]["note"] == 62 and ev[-1]["kanal"] == 2, "aseqdump-Zeile Note on → Ereignis und Bytes")
pruefe(A.zeile(" 20:0   Note off                1, note 62, velocity 0") == b"\x81\x3e\x00", "aseqdump Note off → Bytes")
pruefe(A.zeile(" 20:0   Pitch bend              0, value 0") == b"\xe0\x00\x40", "aseqdump Pitch bend → Bytes")
pruefe(A.zeile(" 20:0   Clock") is None, "Clock gibt keine Bytes (wird nie durchgereicht)")
pruefe(M.notenname(50) == "D3" and M.notenname(60) == "C4", "Notennamen D3 / C4")

print("== DIN-Buchse über ein Pseudo-Terminal")
tmp = tempfile.mkdtemp(prefix="imres-din-")
konfig = os.path.join(tmp, "config.txt")
with open(konfig, "w") as f:
    f.write("dtoverlay=midi-uart0\n")
herr, knecht = pty.openpty()
pfad = os.ttyname(knecht)
buehne = {"an": True}
thru = {"an": True}
kan = {"ein": 0, "aus": 0}
ev = []
D = M.DinBuchse(ev.append, aktiv=lambda: buehne["an"], thru=lambda: thru["an"], pfad=pfad, konfig=konfig,
                alsa_pruefen=lambda: False, pruef_abstand=0.2, kanaele=lambda: (kan["ein"], kan["aus"]))
D.start()
pruefe(warte(lambda: D.offen()), "Buchse geöffnet (Status %s, %s)" % (D.status, D.baud))
pruefe(D.status == "direkt" and D.baud.startswith("38400"), "mit Overlay „midi-uart“: 38400 Baud")
lesen_alles(herr, 0.2)
# Handpan spielt: Note mit Running Status, Clock dazwischen, SysEx, CC, Pitch Bend
os.write(herr, b"\x90\x32\x64\xf8\x34\x50" + b"\xf0\x7e\x00\x06\x01\xf7" + b"\xb0\x14\x40\xfa\xe0\x00\x40\x80\x32\x00")
aus = lesen_alles(herr, 0.6)
pruefe(aus == b"\x90\x32\x64\x90\x34\x50\xb0\x14\x40\xe0\x00\x40\x80\x32\x00", "Thru: genau die Kanal-Nachrichten, ganz, ohne Clock/Start/SysEx (%s)" % aus.hex())
pruefe([e["art"] for e in ev] == ["note", "note", "cc", "start"] and ev[0]["kanal"] == 1 and ev[0]["note"] == 50 and ev[0]["wert"] == 100,
       "Ereignisse wie bei aseqdump: Note D3 Kanal 1, Note, CC, Start")
st = D.stand()
pruefe(st["zuletzt"] in ("CC 20", "Pitch Bend") and st["vor"] is not None and st["vor"] < 2 and st["thru_n"] == 5, "Stand: zuletzt, vor, 5 weitergeleitet (%s)" % json.dumps(st, ensure_ascii=False))
pruefe(st["clock_vor"] is not None, "Stand: Clock gesehen")

thru["an"] = False
os.write(herr, b"\x91\x40\x40")
pruefe(lesen_alles(herr, 0.4) == b"", "Thru aus: nichts geht hinaus")
pruefe(warte(lambda: ev[-1].get("note") == 64), "… die Bühne hört die Note trotzdem")
pruefe(not D.usb_weiter(b"\x90\x30\x40"), "Thru aus: auch keine USB-Noten")
thru["an"] = True
pruefe(not D.usb_weiter(b"\xf8") and lesen_alles(herr, 0.2) == b"", "USB: Clock wird nicht durchgereicht")
pruefe(D.usb_weiter(b"\x92\x30\x40") and lesen_alles(herr, 0.3) == b"\x92\x30\x40", "USB-Note → DIN-Ausgang")

print("== MIDI-Kanäle beim Thru")
pruefe(M.thru_umschreiben(b"\x90\x32\x64") == b"\x90\x32\x64", "alle / wie gekommen: unverändert")
pruefe(M.thru_umschreiben(b"\x90\x32\x64", 1, 5) == b"\x94\x32\x64", "Kanal 1 → 5: Note auf Kanal 5")
pruefe(M.thru_umschreiben(b"\x91\x32\x64", 1, 5) is None, "Kanal rein 1: Kanal 2 wird nicht weitergeleitet")
pruefe(M.thru_umschreiben(b"\xe3\x00\x40", 0, 16) == b"\xef\x00\x40" and M.thru_umschreiben(b"\xc2\x07", 3, 0) == b"\xc2\x07",
       "Pitch Bend auf 16 umgeschrieben, Programmwechsel Kanal 3 durchgelassen")
pruefe(M.thru_umschreiben(b"\xf8", 0, 5) is None, "Clock wird auch beim Umschreiben nie durchgereicht")
pruefe(M.kanaele_pruefen(lambda: (17, -1)) == (0, 0) and M.kanaele_pruefen(lambda: 1 / 0) == (0, 0) and M.kanaele_pruefen(lambda: ("3", 5)) == (3, 5),
       "kaputte Kanal-Werte → alle / wie gekommen")
kan.update(ein=1, aus=5)
n_vor = D.thru_n
os.write(herr, b"\x90\x32\x64\x91\x33\x64\x80\x32\x00\xb0\x07\x64")
aus = lesen_alles(herr, 0.5)
pruefe(aus == b"\x94\x32\x64\x84\x32\x00\xb4\x07\x64", "Handpan Kanal 1 → Streichfett Kanal 5, Kanal 2 bleibt draußen (%s)" % aus.hex())
pruefe(D.thru_n - n_vor == 3 and D.gefiltert_n >= 1, "Zähler: 3 weitergeleitet, 1 gefiltert")
pruefe(warte(lambda: any(e.get("kanal") == 2 and e.get("note") == 51 for e in ev)), "die Bühne hört Kanal 2 trotzdem")
pruefe(D.usb_weiter(b"\x90\x30\x40") and lesen_alles(herr, 0.3) == b"\x94\x30\x40", "USB-Note Kanal 1 → DIN Kanal 5")
pruefe(not D.usb_weiter(b"\x99\x24\x40") and lesen_alles(herr, 0.3) == b"", "USB-Note Kanal 10 (Kanal rein 1): nichts geht hinaus")
st = D.stand()
pruefe(st["kanal_ein"] == 1 and st["kanal_aus"] == 5, "Stand zeigt Kanal 1 → 5")
pruefe(D.alle_noten_aus() and len(lesen_alles(herr, 0.5)) == 16 * 6, "Umstellen: Haltepedal los + All Notes Off auf allen 16 Kanälen")
kan.update(ein=0, aus=0)
os.write(herr, b"\x93\x32\x64")
pruefe(lesen_alles(herr, 0.4) == b"\x93\x32\x64", "zurück auf alle / wie gekommen")

print("== Gleichzeitig: Thru + USB + Master-Clock")
takt = M.MidiTakt()
takt.din = D
gesammelt = bytearray()
lauf = {"an": True}


def sammler():
    while lauf["an"]:
        gesammelt.extend(lesen_alles(herr, 0.05))


s = threading.Thread(target=sammler, daemon=True)
s.start()
N = 300


def clock():
    for _ in range(N):
        takt.senden(M.CLOCK)


def usb():
    for i in range(N):
        D.usb_weiter(bytes([0x93, i % 128, 0x41]))


def handpan():
    for i in range(N):
        os.write(herr, bytes([0x95, i % 128, 0x42]))
        if i % 20 == 0:
            time.sleep(0.002)


fa = [threading.Thread(target=f) for f in (clock, usb, handpan)]
for t in fa:
    t.start()
for t in fa:
    t.join()
time.sleep(0.8)
lauf["an"] = False
s.join()
b = bytes(gesammelt)
# streng: jede Kanal-Nachricht steht am Stück (keine Clock dazwischen), keine losen Bytes
nachr, i, kaputt = [], 0, 0
while i < len(b):
    if b[i] == 0xF8:
        nachr.append(b"\xf8")
        i += 1
    elif b[i] in (0x93, 0x95) and i + 2 < len(b) and b[i + 1] < 0x80 and b[i + 2] < 0x80:
        nachr.append(b[i:i + 3])
        i += 3
    else:
        kaputt += 1
        i += 1
pruefe(kaputt == 0, "keine vermischten Bytes (%d kaputt)" % kaputt)
pruefe(nachr.count(b"\xf8") == N, "alle %d Clocks einmal (%d)" % (N, nachr.count(b"\xf8")))
pruefe(sorted(x[1] for x in nachr if x[0] == 0x93) == sorted(i % 128 for i in range(N)), "USB-Noten genau einmal")
pruefe(sorted(x[1] for x in nachr if x[0] == 0x95) == sorted(i % 128 for i in range(N)), "Handpan-Thru genau einmal")

print("== Schließen")
fd_alt = D.fd
buehne["an"] = False
pruefe(warte(lambda: not D.offen(), 3), "Bühne aus → Buchse zu (Status %s)" % D.status)
try:
    os.fstat(fd_alt)
    zu = False
except OSError:
    zu = True
pruefe(zu, "Datei wirklich geschlossen")
pruefe(not D.schreiben(b"\x90\x30\x40") and not D.usb_weiter(b"\x90\x30\x40"), "geschlossen: Schreiben tut nichts")
takt.senden(M.CLOCK)   # darf nicht stören
buehne["an"] = True
pruefe(warte(lambda: D.offen()), "Bühne wieder da → Buchse wieder offen")
fd_alt = D.fd
D.beenden()
D.join(3)
try:
    os.fstat(fd_alt)
    zu = False
except OSError:
    zu = True
pruefe(zu and not D.is_alive(), "beenden(): geschlossen, Faden zu Ende")

print("== Ohne DIN-Buchse")
ev2 = []
D2 = M.DinBuchse(ev2.append, aktiv=lambda: True, pfad=os.path.join(tmp, "gibts-nicht"), konfig=konfig, alsa_pruefen=lambda: False, pruef_abstand=0.1)
D2.start()
time.sleep(0.5)
pruefe(not D2.offen() and D2.status == "keine Buchse" and ev2 == [], "keine Buchse: nichts geöffnet, nichts gemeldet")
pruefe(not D2.usb_weiter(b"\x90\x30\x40") and not D2.schreiben(b"\xf8"), "keine Buchse: Schreiben tut nichts")
D2.beenden()
herr2, knecht2 = pty.openpty()
D3 = M.DinBuchse(ev2.append, aktiv=lambda: True, pfad=os.ttyname(knecht2), konfig=konfig, alsa_pruefen=lambda: True, pruef_abstand=0.1)
D3.start()
time.sleep(0.5)
pruefe(not D3.offen() and D3.status == "über ALSA", "ttymidi hat die Buchse: nicht selbst öffnen")
D3.beenden()
D4 = M.DinBuchse(ev2.append, aktiv=lambda: False, pfad=os.ttyname(knecht2), konfig=konfig, alsa_pruefen=lambda: False, pruef_abstand=0.1)
D4.start()
time.sleep(0.5)
pruefe(not D4.offen() and D4.status == "ruht", "Bühne läuft nicht: Buchse bleibt zu")
D4.beenden()
pruefe(not M.AUSSCHLUSS_EIN.search("ttymidi") and M.AUSSCHLUSS.search("ttymidi"), "ttymidi wird als Eingang mitgehört, aber nicht als Ausgang benutzt")

print("== Brücke und Oberfläche")
os.makedirs(os.path.join(tmp, "seite"), exist_ok=True)
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test", "--port", "0",
            "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
pruefe(B.OPT_STANDARD.get("midiThru") is True, "Option midiThru, Standard an")
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
j = json.loads(urllib.request.urlopen(basis + "/zyn/din", timeout=5).read())
pruefe(j.get("status") == "aus" and j.get("thru") is True and j.get("kanal_ein") == 0 and j.get("kanal_aus") == 0,
       "GET /zyn/din antwortet (ohne MIDI: aus, Kanäle alle / wie gekommen)")
std = B.OPT_STANDARD
pruefe(std.get("thruKanalEin") == 0 and std.get("thruKanalAus") == 0 and (std.get("kanalFlaeche"), std.get("kanalBass"), std.get("kanalGlocken"), std.get("kanalBordun")) == (1, 2, 3, 4),
       "Standard: Thru alle / wie gekommen, Begleitung 1–4 wie bisher")


def opt_post(d):
    rq = urllib.request.Request(basis + "/zyn/optionen", data=json.dumps(d).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(rq, timeout=5).read())


o = opt_post({"thruKanalEin": 1, "thruKanalAus": 5, "kanalFlaeche": 7, "steuerKanal": 0, "kickKanal": 11})
pruefe(o["thruKanalEin"] == 1 and o["thruKanalAus"] == 5 and o["kanalFlaeche"] == 7 and o["steuerKanal"] == 0 and o["kickKanal"] == 11, "POST /zyn/optionen: Kanäle frei 1–16")
pruefe(B.thru_kanaele() == (1, 5), "Brücke reicht (1, 5) an die DIN-Buchse")
o = opt_post({"thruKanalAus": 17, "kickKanal": 0, "kanalBass": "x", "thruKanalEin": -1})
pruefe(o["thruKanalAus"] == 5 and o["kickKanal"] == 11 and o["kanalBass"] == 2 and o["thruKanalEin"] == 1, "ungültige Kanäle werden nicht übernommen")
j = json.loads(urllib.request.urlopen(basis + "/zyn/din", timeout=5).read())
pruefe(j.get("kanal_ein") == 1 and j.get("kanal_aus") == 5, "GET /zyn/din zeigt die Thru-Kanäle")
gespeichert = json.load(open(os.path.join(tmp, "optionen.json"), encoding="utf-8"))
pruefe(gespeichert.get("thruKanalAus") == 5, "Kanäle in optionen.json gespeichert")
srv.shutdown()
js = open(os.path.join(ZYN, "zyn.js"), encoding="utf-8").read()
pruefe("const NEO_STD = { an: true," in js and "mitspielen: false" in js, "„Handpan führt“ ist Standard an, Mitspielen aus")
pruefe('"imres-zp-neo-18"' in js, "einmalige Umstellung gespeicherter Einstellungen (Merker)")
pruefe("/zyn/din" in js and "data-din-ein" in js and "data-din-thru" in js and js.count("dinZeilen(") >= 3, "Zeilen DIN-Eingang und MIDI-Thru in Handpan- und Optionen-Menü")
pruefe("midiThru: true" in js, "zyn.js kennt midiThru (Standard an)")
pruefe("KANAL_REIHE" in js and all('"%s"' % k in js for k in ("handpan", "thruKanalEin", "thruKanalAus", "steuerKanal", "kickKanal", "kanalFlaeche", "kanalBass", "kanalGlocken", "kanalBordun", "mitspieler")),
       "Liste 🎹 MIDI-Kanäle mit allen Kanal-Einstellungen")
pruefe(js.count("kanalZeilen(") >= 4 and 'kanalZeilen("o")' in js and 'kanalZeilen("n"' in js and 'kanalZeilen("b"' in js, "Kanal-Liste in Optionen, Handpan- und Begleitungs-Menü")
pruefe("Kanal 1)" not in js and "Kanal 1–3" not in js, "keine fest eingetragenen Begleitungs-Kanäle mehr in den Texten")
pruefe("thruKanalText()" in js and '" → "' in js, "Anzeige MIDI-Thru mit „Kanal 1 → 5“")
fern = open(os.path.join(ZYN, "fern.html"), encoding="utf-8").read()
pruefe("thruKanalEin" in fern and "thruKanalAus" in fern and "kanalFlaeche" in fern, "Fernbedienung kennt die Kanäle")
if os.system("command -v node >/dev/null 2>&1") == 0:
    probe = os.path.join(tmp, "kanal_probe.js")
    with open(probe, "w", encoding="utf-8") as f:
        f.write(r"""
const W = (d) => d; let OPT = { thruKanalEin: 0, thruKanalAus: 0 };
const NEO = { kanal: 0 }, MS = { kanal: 0 }; const neoMerken = () => {}, msMerken = () => {};
const optSetzen = n => Object.assign(OPT, n); const BEGL = { an: false };
""" + js[js.index("  const KANAL_EINST = {"):js.index("  function kanalWertText(")] + js[js.index("  function thruKanalText()"):js.index("  function dinThruText()")] + r"""
const erg = [];
kanalStellen("thruKanalAus", -1); erg.push(OPT.thruKanalAus);           // wie gekommen ◀ → 16
kanalStellen("thruKanalAus", 1); erg.push(OPT.thruKanalAus);            // 16 ▶ → wie gekommen (0)
kanalStellen("handpan", 1); erg.push(NEO.kanal);                        // alle → 1
kanalStellen("mitspieler", -1); erg.push(MS.kanal);                     // 1 ◀ → 16 (intern 15)
OPT.kickKanal = 16; kanalStellen("kickKanal", 1); erg.push(OPT.kickKanal); // 16 ▶ → 1 (kein „alle“)
OPT.thruKanalEin = 1; OPT.thruKanalAus = 5; erg.push(thruKanalText());
OPT.thruKanalEin = 3; OPT.thruKanalAus = 0; erg.push(thruKanalText());
console.log(JSON.stringify(erg));
""")
    import subprocess
    aus = subprocess.run(["node", probe], capture_output=True, text=True)
    pruefe(aus.stdout.strip() == json.dumps([16, 0, 1, 15, 1, " · Kanal 1 → 5", " · nur Kanal 3"], ensure_ascii=False, separators=(",", ":")),
           "Kanal-Wahl in zyn.js: rundum, „alle“ nur wo sinnvoll, Anzeige (%s)" % (aus.stdout.strip() or aus.stderr.strip()[-200:]))
else:
    print("  (node fehlt – Kanal-Wahl in zyn.js übersprungen)")

if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("DIN-Buchse und MIDI-Thru: alles grün.")
