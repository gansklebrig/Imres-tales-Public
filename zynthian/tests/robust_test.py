#!/usr/bin/env python3
"""Robustheit von Brücke und Tasten-Helfer (seit 1.26) – ohne Gerät, ohne Browser. Auftrittsgerät: nichts davon darf die
Brücke aus dem Tritt bringen, Tasten töten oder etwas „hängen“ lassen.
  * optionen.json kaputt / leer / falsche Typen → Sicherung bzw. Standard; Schreiben atomar mit Sicherung
  * jede /zyn/-Adresse mit kaputten Eingaben (Liste statt Objekt, falsche Typen, NaN, Riesenzahlen, kaputte Länge):
    immer eine Antwort, nie ein Serverfehler; fehlende Werkzeuge (amixer, nmcli, bluetooth, pkill) stören nicht
  * viele Anfragen gleichzeitig
  * Ereignis-Strom: läuft die Warteschlange über, meldet die Brücke „verloren“; ein geschlossener Hörer wird abgeräumt
  * Aufnahme: volle Karte (kein Start, sauberes Ende mit Meldung), jack_capture stirbt, zwei Starts zugleich
  * kaputte ablauf.json / haenger.json / tasten.json / tasten-kombis.json
  * Tasten-Helfer: Brücke weg → Loslassen geht nicht still verloren („verloren“), nichts wird doppelt ausgelöst,
    aufgestaute Tastendrücke verfallen; ein abgestürzter Faden startet neu
  * Wiederanlauf nach Browser-Absturz: nur dieselbe Sitzung, nur kurz danach, nur einmal
Aufruf: python3 zynthian/tests/robust_test.py"""
import http.client
import importlib.util
import json
import os
import shutil
import sys
import tempfile
import threading
import time

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
tmp = tempfile.mkdtemp(prefix="imres-robust-")
seite = os.path.join(tmp, "seite")
os.makedirs(seite)
with open(os.path.join(seite, "index.html"), "w", encoding="utf-8") as f:
    f.write("<!doctype html><html><head></head><body>x</body></html>")
OPT = os.path.join(tmp, "optionen.json")
os.environ.update(ZG_ZIEL=os.path.join(tmp, "keine"), ZS_AUFTRITT=os.path.join(tmp, "auftritt-modus"), ZS_KOMBIS=os.path.join(tmp, "tasten-kombis.json"),
                  IMRES_SPRACHE=os.path.join(tmp, "sprache.json"), IMRES_SPRACHE_ORDNER=os.path.join(tmp, "sprache"),
                  IMRES_BLUETOOTH=os.path.join(tmp, "kein-bluetooth.py"), IMRES_ZS_WLAN_SPEICHER=os.path.join(tmp, "kein-wlan.py"))
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def bruecke_laden(name):
    sys.argv = ["imres-bruecke.py", "--seite", seite, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", OPT,
                "--aufnahmen", os.path.join(tmp, "aufnahmen")]
    spec = importlib.util.spec_from_file_location(name, os.path.join(ZYN, "imres-bruecke.py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


# ---------------------------------------------------------------------------------------------------------------
print("== optionen.json: kaputt, leer, falsche Typen, Sicherung")
with open(OPT, "w", encoding="utf-8") as f:
    f.write('{"takt": "master", "steuerKanal": 5, "noten": false')            # abgeschnitten (Stromausfall)
with open(OPT + ".sicher", "w", encoding="utf-8") as f:
    json.dump({"takt": "aus", "steuerKanal": 7, "noten": False}, f)
B = bruecke_laden("bruecke_robust_a")
pruefe(B.OPT["takt"] == "aus" and B.OPT["steuerKanal"] == 7 and B.OPT["noten"] is False and B.OPT_GELADEN["aus"] == "sicherung",
       "kaputte optionen.json → die Sicherung gilt (%s)" % B.OPT_GELADEN["aus"])
with open(OPT, "w", encoding="utf-8") as f:
    json.dump({"takt": 5, "steuerKanal": "x", "kickKanal": 99, "versatzMs": [1], "skala": {"a": 1}, "grund": "7", "noten": 0, "fremd": 1}, f)
o = B.opt_laden()
pruefe(o["takt"] == "slave" and o["steuerKanal"] == 16 and o["kickKanal"] == 10 and o["versatzMs"] == 15 and o["skala"] == "kurd",
       "falsche Typen / Bereiche in der Datei → je Wert der Standard")
pruefe(o["grund"] == 7 and o["noten"] is False and "fremd" not in o, "brauchbare Werte bleiben („7“ → 7), Fremdes fliegt raus")
for inhalt in ("", "[]", "null", "\x00\x00\x00", "{"):
    with open(OPT, "w", encoding="utf-8") as f:
        f.write(inhalt)
    os.remove(OPT + ".sicher") if os.path.exists(OPT + ".sicher") else None
    o = B.opt_laden()
    if o != B.OPT_STANDARD:
        pruefe(False, "optionen.json = %r ohne Sicherung → Standard" % inhalt)
        break
else:
    pruefe(True, "leere / unbrauchbare optionen.json ohne Sicherung → Standard")
neu = B.opt_setzen({"steuerKanal": 3, "kickKanal": 99, "skala": "gibtsnicht", "versatzMs": "abc", "noten": True})
with open(OPT, encoding="utf-8") as f:
    a = json.load(f)
with open(OPT + ".sicher", encoding="utf-8") as f:
    b = json.load(f)
pruefe(neu["steuerKanal"] == 3 and a == b == neu and not os.path.exists(OPT + ".neu"), "Setzen schreibt atomar: Datei und Sicherung gleich, kein Rest")
pruefe(neu["kickKanal"] != 99 and neu["skala"] != "gibtsnicht" and isinstance(neu["versatzMs"], int), "ungültige Werte beim Setzen werden nicht übernommen")
pruefe(B.opt_setzen(None)["steuerKanal"] == 3 and B.opt_setzen([1, 2])["steuerKanal"] == 3 and B.opt_setzen("x")["steuerKanal"] == 3, "opt_setzen mit Unsinn (None, Liste, Text) ändert nichts")
ro = os.path.join(tmp, "nur-lesen")
os.makedirs(ro)
alt_datei = B.OPT_DATEI
B.OPT_DATEI = os.path.join(ro, "gibts", "nicht", "optionen.json")
try:
    n2 = B.opt_setzen({"steuerKanal": 4})
    pruefe(n2["steuerKanal"] == 4, "Optionen nicht schreibbar (Karte voll/weg): gilt trotzdem im Speicher, keine Ausnahme")
except Exception as e:
    pruefe(False, "Optionen nicht schreibbar: Ausnahme %s" % e)
B.OPT_DATEI = alt_datei

# ---------------------------------------------------------------------------------------------------------------
print("== Brücke: kaputte Eingaben an jede Adresse, fehlende Werkzeuge")
import tastenbelegung as tb  # noqa: E402  (liegt neben der Brücke; die Brücke hat den Pfad gesetzt)
tb.DATEI = os.path.join(tmp, "tasten.json")
aufrufe = []


def kein_werkzeug(befehl, *a, **k):
    aufrufe.append(befehl[0] if isinstance(befehl, (list, tuple)) else str(befehl))
    raise FileNotFoundError(2, "fehlt", str(befehl))


class KeinProzess:
    """subprocess ohne Werkzeuge: alles, was die Brücke startet, „fehlt“"""
    def __getattr__(self, n):
        import subprocess as echt
        return kein_werkzeug if n in ("run", "Popen", "call", "check_output", "check_call") else getattr(echt, n)


B.subprocess = KeinProzess()
B.dauertest_laeuft = lambda: False
B.AUFTRITT_ABGESCHALTET = False
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
gemeldet = []
B.system_befehl = lambda aktion: gemeldet.append(aktion)
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
PORT = srv.server_address[1]


def anfrage(methode, pfad, koerper=None, kopf=None, roh=None, zeit=20):
    c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=zeit)
    try:
        daten = roh if roh is not None else (json.dumps(koerper).encode("utf-8") if koerper is not None else None)
        k = {"Content-Type": "application/json"}
        k.update(kopf or {})
        c.request(methode, pfad, body=daten, headers=k)
        r = c.getresponse()
        return r.status, r.read()
    except Exception as e:
        return -1, str(e).encode()
    finally:
        c.close()


POST = ["/zyn/spur?spur=X&sr=abc&ch=x", "/zyn/spur?sr=-5&ch=999", "/zyn/sprache", "/zyn/sprache/taste", "/zyn/sprache/einrichten", "/zyn/sprache/einhoeren",
        "/zyn/sprache/gibtsnicht", "/zyn/test/sse", "/zyn/sicherung", "/zyn/haenger", "/zyn/tasten", "/zyn/hw", "/zyn/taste", "/zyn/dreh", "/zyn/leds",
        "/zyn/zustand", "/zyn/bild-steht", "/zyn/check", "/zyn/midiweg", "/zyn/melden", "/zyn/auftritt", "/zyn/fern", "/zyn/optionen", "/zyn/noten",
        "/zyn/audio", "/zyn/netz", "/zyn/bluetooth", "/zyn/takt", "/zyn/sperre", "/zyn/katalog", "/zyn/ablauf", "/zyn/ablauf/gehe", "/zyn/spieler",
        "/zyn/aufnahme", "/zyn/grafik", "/zyn/system", "/zyn/gibtsnicht", "/"]
GET = ["/zyn/zyn.js", "/zyn/fern", "/zyn/spieler", "/zyn/qr.js", "/zyn/adresse", "/zyn/aufnahme", "/zyn/check", "/zyn/midiweg", "/zyn/zustand", "/zyn/auftritt",
       "/zyn/bluetooth", "/zyn/sperre", "/zyn/tasten", "/zyn/spielleitung", "/zyn/ablauf", "/zyn/gans.png", "/zyn/version", "/zyn/start", "/zyn/status",
       "/zyn/optionen", "/zyn/startmodus", "/zyn/midigeraete", "/zyn/din", "/zyn/last", "/zyn/haenger", "/zyn/grafik", "/zyn/update", "/zyn/diagnose",
       "/zyn/sprache", "/zyn/leds?seit=abc", "/zyn/leds?seit=0&seit=&&=", "/zyn/wiederanlauf", "/zyn/wiederanlauf?seite=%ff%00", "/", "/index.html",
       "/../../etc/passwd", "/%2e%2e/%2e%2e/etc/passwd", "/zyn/../../etc/passwd", "/gibtsnicht.html", "/zyn/imres-bruecke.py", "/index.html?" + "a" * 5000]
KOERPER = [None, [], [1, 2, 3], "text", 5, True, {}, {"an": "ja"}, {"an": None}, {"typ": "wert", "k": 5, "v": "abc"}, {"typ": "wert", "k": "master", "v": float("nan")},
           {"typ": "wert", "v": 1e400}, {"typ": "kachel", "i": "x"}, {"typ": "kachel", "i": 1e30}, {"typ": "seite", "id": ["a"]}, {"typ": "aktion", "id": {"a": 1}},
           {"name": ["BACK"], "art": {"x": 1}}, {"name": "BACK", "art": "lang"}, {"nr": "x", "d": None}, {"nr": 1e30, "d": 1e30}, {"farben": [1, 2]},
           {"farben": {"F1": None, 5: 6}}, {"seite": 5, "modus": [], "text": {}, "fern": "x"}, {"s": "abc"}, {"s": -1e99}, {"was": 5}, {"was": "start"},
           {"was": "antwort", "klingt": "x"}, {"was": "weiter", "schluessel": 5, "zurueck": "x"}, {"werte": "x"}, {"werte": {"pegel": "x", "tempo": []}},
           {"ev": [1, "x", {"n": "x", "t": None}], "alleAus": "x"}, {"ev": "x"}, {"aktion": 5}, {"aktion": "gibtsnicht"}, {"aktion": "verbinden"},
           {"aktion": "verbinden", "ssid": 5, "pw": ["x"]}, {"aktion": "suchen"}, {"aktion": "speichern", "daten": "x"}, {"aktion": "speichern", "daten": {"a": 1}, "auto": True},
           {"aktion": "laden", "name": "../../../etc/passwd"}, {"aktion": "laden", "name": 5}, {"aktion": "liste"}, {"aktion": "zuruecksetzen"},
           {"funktion": 5, "taste": []}, {"funktion": "PLAY", "taste": "STOP"}, {"bpm": "x", "laeuft": 5, "bisSchlag": "y"}, {"bpm": 1e400, "bisSchlag": float("inf")},
           {"stimmungen": [1, [1, 2], ["a", "b", "c"], [None, None, None]], "orte": "x"}, {"szenen": [1, "x", {"name": 5, "st": []}, None], "an": "x"},
           {"szenen": "x"}, {"schritt": "x"}, {"schritt": 1e30}, {"i": "x"}, {"i": -5}, {"wer": 5, "klang": [], "name": {}}, {"wer": "echo", "klang": "a:b", "name": "N"},
           {"spuren": "x"}, {"neu": "x"}, {"neu": [1, {"art": 5, "ms": "x", "info": [], "t": "y"}, {"art": "ui", "ms": float("inf"), "t": float("nan")}]},
           {"leeren": 1}, {"einstellungen": "x"}, {"einstellungen": {"empf": "x", "zuhoeren": 5, "stimme": []}}, {"was": "halten"}, {"was": "los", "verwerfen": "x"},
           {"was": "probe", "stimme": 5, "teil": [], "eintrag": "x"}, {"was": "fertig", "stimme": "stimme1", "verboten": "x"}, {"starten": "x"}, {"profil": "x"},
           {"profil": {"stimme": 5}}, {"grammatik": 5}, {"grammatik": {"woerter": "x", "saetze": [1, {"text": 5, "tun": "x"}]}}, {"optionen": []},
           {"midiThru": "x", "thruKanalEin": "x", "thruKanalAus": 99, "takt": 5}, {"a": {"b": {"c": [[[[[]]]]]}}}]
ROH = [b"", b"{", b"\xff\xfe\x00", b"null", b"[" * 5000, b'{"a":' * 3000, b'{"an": NaN}', b"0" * 70000]
server_fehler, ohne_antwort, n = [], [], 0
t0 = time.time()
for p in POST:
    for k in KOERPER:
        if p in ("/zyn/system",) and isinstance(k, dict) and k.get("aktion") in ("verbinden", "suchen"):
            continue
        st, antwort = anfrage("POST", p, k if k is not None else None, roh=b"" if k is None else None)
        n += 1
        if st == -1:
            ohne_antwort.append((p, k, antwort[:80]))
        elif st >= 500:
            server_fehler.append((p, k, antwort[:120]))
    for r in ROH:
        st, antwort = anfrage("POST", p, roh=r)
        n += 1
        if st == -1:
            ohne_antwort.append((p, r[:20], antwort[:80]))
        elif st >= 500:
            server_fehler.append((p, r[:20], antwort[:120]))
    for kopf in ({"Content-Length": "abc"}, {"Content-Length": "-5"}, {"Content-Length": "99999999999999999999"}):
        c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=10)
        try:
            c.putrequest("POST", p)
            for a, b in kopf.items():
                c.putheader(a, b)
            c.putheader("Content-Type", "application/json")
            c.endheaders()
            r = c.getresponse()
            st = r.status
            r.read()
        except Exception as e:
            st = -1
            ohne_antwort.append((p, kopf, str(e)[:80]))
        finally:
            c.close()
        n += 1
        if st >= 500:
            server_fehler.append((p, kopf, ""))
for p in GET:
    st, antwort = anfrage("GET", p)
    n += 1
    if st == -1:
        ohne_antwort.append((p, None, antwort[:80]))
    elif st >= 500:
        server_fehler.append((p, None, antwort[:120]))
    if "passwd" in p and st == 200 and b"root:" in antwort:
        pruefe(False, "Pfad aus der Seite heraus wird ausgeliefert: %s" % p)
print("    (%d Anfragen in %.1f s; „gestartete“ Werkzeuge, die es nicht gibt: %s)" % (n, time.time() - t0, sorted(set(aufrufe))[:12]))
pruefe(not ohne_antwort, "jede Anfrage bekommt eine Antwort %s" % (ohne_antwort[:3] or ""))
eind = []
for p, k, a in server_fehler:
    if p not in [x[0] for x in eind]:
        eind.append((p, k, a))
pruefe(not server_fehler, "keine Anfrage endet in einem Serverfehler (%d) %s" % (len(server_fehler), eind[:6] or ""))
pruefe(all(a in ("auftritt-aus",) or True for a in gemeldet) and "aus" not in gemeldet and "neustart" not in gemeldet,
       "kaputte Eingaben lösen keinen Systembefehl aus (%s)" % sorted(set(gemeldet)))
st, antwort = anfrage("GET", "/zyn/status")
pruefe(st == 200 and b"optionen" in antwort, "die Brücke antwortet danach normal")

print("== viele Anfragen gleichzeitig")
erg = []


def stoss(i):
    for j in range(12):
        p = [("GET", "/zyn/status", None), ("POST", "/zyn/leds", {"farben": {"F1": "#%06x" % (i * 4000 + j)}}), ("POST", "/zyn/optionen", {"versatzMs": (i + j) % 40}),
             ("GET", "/zyn/haenger", None), ("POST", "/zyn/zustand", {"seite": "buehne", "fern": {"laeuft": bool(j % 2)}}), ("POST", "/zyn/hw", {"typ": "taste", "name": "F1", "art": "druck"}),
             ("POST", "/zyn/haenger", {"neu": [{"art": "ui", "ms": 300, "t": time.time()}]}), ("POST", "/zyn/ablauf", {"szenen": [{"name": "A%d" % j}], "an": True}),
             ("POST", "/zyn/ablauf/gehe", {"schritt": 1}), ("GET", "/zyn/optionen", None)][(i + j) % 10]
        erg.append(anfrage(p[0], p[1], p[2])[0])


faeden = [threading.Thread(target=stoss, args=(i,)) for i in range(30)]
t0 = time.time()
[f.start() for f in faeden]
[f.join(60) for f in faeden]
pruefe(len(erg) == 360 and all(s == 200 for s in erg), "30 Fäden × 12 Anfragen: alle beantwortet (%d, Fehler: %s) in %.1f s" % (len(erg), sorted({s for s in erg if s != 200}), time.time() - t0))
with open(OPT, encoding="utf-8") as f:
    try:
        heil = isinstance(json.load(f), dict)
    except ValueError:
        heil = False
pruefe(heil, "optionen.json ist nach gleichzeitigem Schreiben heil")

print("== Ereignis-Strom: Überlauf meldet „verloren“, tote Hörer werden abgeräumt")
import socket  # noqa: E402
s = socket.create_connection(("127.0.0.1", PORT), timeout=10)
s.sendall(b"GET /zyn/ereignisse HTTP/1.0\r\n\r\n")
time.sleep(0.5)
with B.hoerer_lock:
    hoerer_n = len(B.hoerer)
    q = next(iter(B.hoerer)) if B.hoerer else None
pruefe(hoerer_n == 1, "ein Hörer verbunden")
# die Seite „steht“: der Sende-Faden der Brücke wird angehalten, bis 300 Ereignisse aufgelaufen sind
echt_get = q.get
bremse = threading.Event()
q.get = lambda *a, **k: (bremse.wait(20), echt_get(*a, **k))[1]
time.sleep(0.2)
B.senden({"typ": "taste", "name": "ALT", "art": "druck"})
for i in range(320):
    B.senden({"typ": "midi", "art": "note", "note": i % 128})
B.senden({"typ": "taste", "name": "ALT", "art": "los"})          # geht verloren
pruefe(q.verloren is True, "Warteschlange voll: die Brücke merkt sich den Verlust")
bremse.set()
q.get = echt_get
puffer = b""
s.settimeout(5)
try:
    while b'"verloren"' not in puffer:
        teil = s.recv(65536)
        if not teil:
            break
        puffer += teil
except socket.timeout:
    pass
pruefe(b'"typ": "verloren"' in puffer and b'"art": "los"' not in puffer, "nach dem Überlauf bekommt die Seite „verloren“ (das Loslassen fehlte ihr)")
pruefe(puffer.rfind(b'"verloren"') > puffer.rfind(b'"note"'), "… und zwar erst, wenn die Warteschlange leer ist (nichts Altes kommt danach)")
s.close()
B.senden({"typ": "x"})
for _ in range(40):
    time.sleep(0.1)
    B.senden({"typ": "x"})
    with B.hoerer_lock:
        if not B.hoerer:
            break
with B.hoerer_lock:
    pruefe(not B.hoerer, "geschlossener Hörer wird abgeräumt")

print("== Aufnahme: volle Karte, jack_capture stirbt, zwei Starts zugleich")
B.ARGS.test = False


class Prozess:
    gestartet = 0

    def __init__(self, *a, **k):
        Prozess.gestartet += 1
        self.tot = False

    def poll(self):
        return 1 if self.tot else None

    def send_signal(self, s):
        self.tot = True

    def wait(self, timeout=None):
        return 0

    def kill(self):
        self.tot = True


class Proz:
    def __getattr__(self, n):
        import subprocess as echt
        return Prozess if n == "Popen" else getattr(echt, n)


B.subprocess = Proz()
B.usb_sticks = lambda: []
B.os.sync = lambda: None
ereignisse = []
echt_senden = B.senden
B.senden = lambda e: ereignisse.append(e)
frei = [50.0]
B.frei_mb = lambda ordner: frei[0]
r = B.aufnahme_schalten(True)
pruefe(r.get("an") is False and "Speicher" in r.get("fehler", "") and Prozess.gestartet == 0, "50 MB frei: die Aufnahme startet nicht („%s“)" % r.get("fehler"))
frei[0] = 5000.0
erg2 = []
faeden = [threading.Thread(target=lambda: erg2.append(B.aufnahme_schalten(True))) for _ in range(6)]
[f.start() for f in faeden]
[f.join(20) for f in faeden]
pruefe(Prozess.gestartet == 1 and all(x.get("an") for x in erg2), "sechs Starts zugleich: genau eine Aufnahme (%d)" % Prozess.gestartet)
pruefe(B.aufnahme_wache_schritt() is None and B.aufnahme_laeuft(), "Wache: alles gut → nichts passiert")
frei[0] = 80.0
g = B.aufnahme_wache_schritt()
pruefe(bool(g) and "voll" in g and not B.aufnahme_laeuft(), "Wache: Speicher fast voll → Aufnahme sauber beendet")
pruefe(len(ereignisse) == 1 and ereignisse[0].get("typ") == "aufnahme" and ereignisse[0].get("an") is False and "voll" in ereignisse[0].get("fehler", ""),
       "… und die Seite erfährt es (REC blinkt nicht weiter)")
frei[0] = 5000.0
del ereignisse[:]
B.aufnahme_schalten(True)
B.aufnahme["proc"].tot = True                     # jack_capture ist von selbst zu Ende gegangen
g = B.aufnahme_wache_schritt()
pruefe(bool(g) and "abgebrochen" in g and ereignisse and ereignisse[0].get("an") is False and B.aufnahme["proc"] is None, "Wache: jack_capture gestorben → Stand bereinigt, Seite informiert")
pruefe(B.aufnahme_wache_schritt() is None, "… nur einmal gemeldet")
# Einzelspuren in einen Ordner, den es nicht (mehr) gibt (Stick gezogen)
B.aufnahme.update(spuren=True, ordner=os.path.join(tmp, "weg", "weg"), seit=time.time())
try:
    ok = B.spur_schreiben("Band", 48000, 2, b"\x00" * 64)
    pruefe(ok is False, "Einzelspur nicht schreibbar (Stick gezogen): False statt Ausnahme")
except Exception as e:
    pruefe(False, "Einzelspur nicht schreibbar: Ausnahme %s" % e)
B.aufnahme.update(spuren=False, ordner=None, seit=0)
B.senden = echt_senden
B.ARGS.test = True
import subprocess as _sp  # noqa: E402
B.subprocess = _sp
t0 = time.time()
c, text = B._lauf(["sleep", "30"], zeit=1)
pruefe(c == 124 and time.time() - t0 < 5, "hängendes Werkzeug: nach der Zeitgrenze Schluss (%.1f s)" % (time.time() - t0))

print("== kaputte Zustandsdateien")
for inhalt in ('{"an": "x", "szenen": "y", "jetzt": "z"}', '{"szenen": [1, null, {"name": "A"}], "jetzt": 99}', "[1,2]", "{", ""):
    with open(B.ABLAUF_DATEI, "w", encoding="utf-8") as f:
        f.write(inhalt)
    a = B.ablauf_lesen()
    st1, _ = anfrage("GET", "/zyn/ablauf")
    st2, _ = anfrage("POST", "/zyn/ablauf/gehe", {"schritt": 1})
    st3, _ = anfrage("POST", "/zyn/ablauf", {"an": True})
    if not (isinstance(a["szenen"], list) and isinstance(a["jetzt"], int) and -1 <= a["jetzt"] < max(1, len(a["szenen"])) and st1 == st2 == st3 == 200):
        pruefe(False, "ablauf.json = %r → %s, HTTP %s %s %s" % (inhalt[:30], a, st1, st2, st3))
        break
else:
    pruefe(True, "kaputte ablauf.json: Lesen, Weiterschalten und Speichern antworten normal")
with open(B.HAENGER_DATEI, "w", encoding="utf-8") as f:
    f.write('[1, "x", null, {"t": "gestern"}, {"t": 5, "art": "ui", "ms": 300}, {"art": "ui"}]')
B._hg_laden()
st, antwort = anfrage("GET", "/zyn/haenger")
pruefe(st == 200 and len(B.haenger) == 1, "kaputte Einträge in haenger.json werden übergangen (%d bleibt)" % len(B.haenger))
B.haenger_merken("ui", ms="x", info=["a"], t="y")
B.haenger_merken(5, ms=float("nan"), t=float("inf"))
st, antwort = anfrage("GET", "/zyn/haenger")
try:
    json.loads(antwort.decode("utf-8"), parse_constant=lambda x: (_ for _ in ()).throw(ValueError(x)))
    sauber = True
except ValueError:
    sauber = False
pruefe(st == 200 and sauber, "Hänger-Protokoll bleibt gültiges JSON (kein NaN/Infinity), auch bei Unsinn")
import kombis  # noqa: E402
for inhalt in ('{"barden": "x"}', '{"barden": 5}', '{"barden": [1, {"tasten": [["A"], "B"], "aktion": "x"}, {"tasten": "ALT", "aktion": 5}]}', '{"barden": {"MENU": ["x"], "PLAY": 5, "STOP": "STOP"}}', "[]", "{", "\x00"):
    for datei in (tb.DATEI, os.environ["ZS_KOMBIS"]):
        with open(datei, "w", encoding="utf-8") as f:
            f.write(inhalt)
    tb._cache.update(mt=None, t=0.0, karten={}, d={})
    try:
        if hasattr(kombis, "_cache"):
            kombis._cache.update(mt=None, t=0.0) if "t" in kombis._cache else kombis._cache.update(mt=None)
        ok = tb.funktion("barden", "PLAY") == "PLAY" and isinstance(tb.liste("barden"), list) and isinstance(kombis.laden("barden"), list)
        kombis.Erkenner("barden")
    except Exception as e:
        pruefe(False, "tasten.json / tasten-kombis.json = %r → Ausnahme %s: %s" % (inhalt[:40], type(e).__name__, e))
        break
    if not ok:
        pruefe(False, "tasten.json = %r → falsche Belegung" % inhalt[:40])
        break
else:
    pruefe(True, "kaputte tasten.json / tasten-kombis.json: Standard-Belegung, keine Ausnahme (sonst wären alle Tasten tot)")
os.remove(tb.DATEI)
tb._cache.update(mt=None, t=0.0, karten={}, d={})

print("== Wiederanlauf nach Browser-Absturz")
B.dauertest_laeuft = lambda: False
B.WIEDER.update(seite=None, laeuft=False, hg=False, zeit=0.0)
pruefe(B.wieder_anfrage("buehne", marke=1.0)["weiter"] is False, "nichts lief → kein Wiederanlauf")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True, "hg": False}})
t = B.WIEDER["zeit"]
pruefe(B.wieder_anfrage("welten", jetzt=t + 20, marke=t - 100)["weiter"] is False, "andere Seite (Moduswechsel) → nein")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True, "hg": True}})
t = B.WIEDER["zeit"]
a = B.wieder_anfrage("buehne", jetzt=t + 20, marke=t - 100)
pruefe(a == {"weiter": True, "laeuft": True, "hg": True}, "Musik + Kulisse liefen, Browser 20 s später neu da → weiter (%s)" % a)
pruefe(B.wieder_anfrage("buehne", jetzt=t + 25, marke=t - 100)["weiter"] is True, "lädt die neue Seite gleich noch einmal neu (frisches Profil): dieselbe Antwort")
pruefe(B.wieder_anfrage("buehne", jetzt=t + 80, marke=t - 100)["weiter"] is False, "… später nicht mehr (gilt einmal)")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True}})
t = B.WIEDER["zeit"]
pruefe(B.wieder_anfrage("buehne", jetzt=t + 20, marke=t + 5)["weiter"] is False, "neue Bühnen-Sitzung seitdem (Programmwechsel, Einschalten) → nein")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True}})
t = B.WIEDER["zeit"]
pruefe(B.wieder_anfrage("buehne", jetzt=t + B.WIEDER_S + 60, marke=t - 100)["weiter"] is False, "zu lange her → nein")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True}})
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": False, "hg": False}})                    # neue Seite meldet sich, hat aber noch nicht gefragt
pruefe(B.WIEDER["zeit"] > 0, "die erste (stumme) Meldung der neuen Seite löscht die Erinnerung nicht")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": False}, "gefragt": True})                # wirklich angehalten
pruefe(B.wieder_anfrage("buehne", marke=1.0)["weiter"] is False, "angehalten (STOP) und danach Absturz → bleibt still")
B.wieder_merken({"seite": "buehne", "fern": {"laeuft": True}})
B.dauertest_laeuft = lambda: True
pruefe(B.wieder_anfrage("buehne", marke=1.0)["weiter"] is False, "im Dauertest nie")
B.dauertest_laeuft = lambda: False
srv.shutdown()

# ---------------------------------------------------------------------------------------------------------------
print("== Tasten-Helfer: Brücke weg, nichts hängt, nichts doppelt")
spec = importlib.util.spec_from_file_location("imres_tasten_robust", os.path.join(ZYN, "imres-tasten.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)
uhr = [100.0]
an, antworten = [], []


def post(e):
    erg = antworten.pop(0) if antworten else "ok"
    if erg == "ok":
        an.append(e)
    return erg


S = T.Sender(post=post, uhr=lambda: uhr[0], faden=False)
S({"typ": "taste", "name": "ALT", "art": "druck"})
pruefe(S.schritt() and an == [{"typ": "taste", "name": "ALT", "art": "druck"}], "Brücke da: Ereignis kommt an")
del an[:]
antworten += ["weg", "weg", "ok"]
S({"typ": "taste", "name": "ALT", "art": "los"})
r1 = S.schritt()
uhr[0] += 0.3
r2 = S.schritt()
uhr[0] += 0.3
r3 = S.schritt()
pruefe((r1, r2, r3) == (False, False, True) and an == [{"typ": "taste", "name": "ALT", "art": "los"}], "Brücke kurz weg (0,6 s): das Loslassen wird wiederholt und kommt an – genau einmal")
del an[:]
antworten += ["weg"] * 3
S({"typ": "taste", "name": "F1", "art": "druck"})
S({"typ": "taste", "name": "F1", "art": "kurz"})
S({"typ": "taste", "name": "F1", "art": "los"})
S.schritt()
uhr[0] += 5.0                                         # Brücke 5 s weg
del antworten[:]
S({"typ": "taste", "name": "PLAY", "art": "druck"})
pruefe(S.schritt() and an == [{"typ": "verloren"}, {"typ": "taste", "name": "PLAY", "art": "druck"}],
       "Brücke lange weg: aufgestaute Tastendrücke verfallen, zuerst geht „verloren“ hinaus, dann das Neue (%s)" % [x.get("name", x["typ"]) for x in an])
del an[:]
antworten += ["unklar"]
S({"typ": "taste", "name": "STOP", "art": "kurz"})
S({"typ": "taste", "name": "STOP", "art": "los"})
S.schritt()
pruefe(an == [{"typ": "verloren"}, {"typ": "taste", "name": "STOP", "art": "los"}],
       "Zeit um (vielleicht angekommen): nicht nochmal schicken (kein doppeltes Auslösen), danach „verloren“")
del an[:]
for i in range(400):
    S({"typ": "dreh", "nr": 0, "d": 1})
pruefe(len(S.schlange) <= 300, "Schlange begrenzt (%d)" % len(S.schlange))
# der Sender blockiert die Tasten-Abfrage nicht
langsam = T.Sender(post=lambda e: (time.sleep(0.5), "ok")[1])
t0 = time.time()
for i in range(5):
    langsam({"typ": "dreh", "nr": 0, "d": 1})
pruefe(time.time() - t0 < 0.1, "langsame Brücke hält das Abfragen der Tasten nicht auf (%.0f ms für 5 Ereignisse)" % ((time.time() - t0) * 1000))
laeufe = []


def kaputt():
    laeufe.append(1)
    if len(laeufe) < 3:
        raise RuntimeError("Belegung kaputt")
    return "fertig"


echt_sleep = T.time.sleep
T.time.sleep = lambda s: None
aus = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    erg = T.immer(kaputt)
finally:
    sys.stdout.close()
    sys.stdout = aus
    T.time.sleep = echt_sleep
pruefe(erg == "fertig" and len(laeufe) == 3, "abgestürzter Faden startet neu (2 Abstürze, dann läuft er)")
v_aus = []
V = T.Verarbeiter(senden=v_aus.append, notaus=lambda: None)
V.taste("ALT", True, 1.0)
V.taste("ALT", False, 1.2)
V.tick(1.3)
pruefe([e.get("art") for e in v_aus if e.get("name") == "ALT"][-1:] == ["los"], "Verarbeiter: Drücken und Loslassen gehen als druck … los hinaus")

print("== Begleitung (Noten an den Synth): ein kaputtes Ereignis beendet den Faden nicht")
sys.path.insert(0, ZYN)
import heapq  # noqa: E402
import imres_midi  # noqa: E402
N = imres_midi.MidiNoten.__new__(imres_midi.MidiNoten)
threading.Thread.__init__(N, daemon=True)
N.heapq, N.plan, N.nr, N.lock, N.seq, N.aktiv_bis, N.verbunden, N.zuletzt, N.extern, N.extern_zeit = heapq, [], 0, threading.Condition(), None, 0, set(), 0, [], 0
gesendet = []
N.senden = lambda typ, kanal, a, b=0, ziel=None: gesendet.append((typ, kanal, int(a), int(b)))
aus = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    N.start()
    N.planen([{"k": 0, "n": 60, "v": 100, "in": 0}, {"k": 0, "n": 61, "v": "laut", "in": 10}, {"k": 0, "n": None, "v": 90, "in": 20}, {"k": 0, "cc": "x", "w": [], "in": 30},
              {"pc": {}, "in": 40}, {"k": 0, "n": 60, "v": 0, "in": 80}])
    time.sleep(0.6)
finally:
    sys.stdout.close()
    sys.stdout = aus
pruefe(N.is_alive() and (imres_midi.NOTE_AN, 0, 60, 100) in gesendet and (imres_midi.NOTE_AUS, 0, 60, 0) in gesendet,
       "Faden lebt, und der Ton bekommt nach vier kaputten Ereignissen sein „aus“ (keine hängende Note) %s" % gesendet)

shutil.rmtree(tmp, ignore_errors=True)
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Robustheit: alles grün.")
