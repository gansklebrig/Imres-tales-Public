#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Imres-Tasten: liest im Imres-Modus die 20 Tasten und die 4 Drehregler (mit Druck)
und schickt alles an die Imres-Brücke. Setzt außerdem die RGB-LEDs der Tasten so, wie die Seite es wünscht.

Seit 1.11 über den Tasten-Helfer der gemeinsamen Bibliothek (python3 -m zyngemeinsam.tasten): er liest libzyncore,
setzt die LEDs und kennt den Notausgang; hier bleiben Tastenbelegung, eigene Hotkeys und die Übersetzung zur Brücke.
Fehlt die Bibliothek, liest dieses Skript wie bisher selbst (Rückfall).

Läuft nur, solange der Imres-Modus aktiv ist (wird von kiosk.sh gestartet) – im Zynthian-Modus gehören
Tasten und LEDs wieder der Zynthian-Oberfläche.

Zynthian V5 / V5.1: Tasten-Nummern wie in zynthian_envars (CUSTOM_SWITCH_01 … 20), Drehregler 0 … 3.
"""
import collections
import ctypes
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tastenbelegung as tb  # noqa: E402   eigene Tastenbelegung (Menü → Tastenbelegung → Tasten tauschen)
import kombis  # noqa: E402   eigene Hotkeys (Kopie aus ZynSimple dj/kombis.py) – Zentrale → Tasten · Mischpult → Hotkeys

BRUECKE = os.environ.get("IMRES_BRUECKE", "http://127.0.0.1:8790")
LIB = os.environ.get("ZYNCORE_LIB", "/zynthian/zyncoder/build/libzyncore.so")

# Tasten des V5 (CUSTOM_SWITCH_nn → Index nn+3) und die LED-Nummer derselben Taste
TASTEN = {1: "MENU", 2: "MIXER", 3: "CTRL", 4: "ZS3", 5: "ALT", 6: "TEMPO", 7: "PAD", 8: "F1", 9: "REC", 10: "STOP",
          11: "PLAY", 12: "F2", 13: "BACK", 14: "UP", 15: "SEL", 16: "F3", 17: "LEFT", 18: "DOWN", 19: "RIGHT", 20: "F4",
          21: "DREH1", 22: "DREH2", 23: "DREH3", 24: "DREH4"}
LED_NR = {"MENU": 0, "MIXER": 1, "CTRL": 2, "ZS3": 3, "F1": 4, "PAD": 5, "TEMPO": 6, "ALT": 7, "REC": 8, "STOP": 9,
          "PLAY": 10, "F2": 11, "F3": 12, "SEL": 13, "UP": 14, "BACK": 15, "LEFT": 16, "DOWN": 17, "RIGHT": 18, "F4": 19}
LANG_MS = int(os.environ.get("ZYNTHIAN_UI_SWITCH_LONG_MS", "2000") or 2000)
BACK_LANG_MS = 3000          # BACK 3 s halten = System-Menü (wie in ZynSimple und im DJ-Pult)
MITTEL_MS = int(os.environ.get("ZYNTHIAN_UI_SWITCH_BOLD_MS", "300") or 300)


def _post(ereignis):
    """→ "ok" · "weg" (Brücke nimmt nichts an: nichts ist angekommen, später nochmal) · "unklar" (Zeit um: vielleicht angekommen)"""
    try:
        req = urllib.request.Request(BRUECKE + "/zyn/hw", data=json.dumps(ereignis).encode("utf-8"),
                                     headers={"Content-Type": "application/json"}, method="POST")
        urllib.request.urlopen(req, timeout=1).read()
        return "ok"
    except urllib.error.URLError as e:
        return "weg" if isinstance(getattr(e, "reason", None), (ConnectionRefusedError, ConnectionResetError, FileNotFoundError)) else "unklar"
    except (ConnectionRefusedError, ConnectionResetError):
        return "weg"
    except Exception:
        return "unklar"


class Sender:
    """Ereignisse der Reihe nach an die Brücke – in einem eigenen Faden (seit 1.26). Vorher wartete das Abfragen der Tasten
    bei jedem Ereignis bis zu 1 s auf die Brücke, und was nicht ankam, war still verloren: Ging so ein Loslassen verloren
    (Brücke startet gerade neu), blieb ALT oder ein gehaltener Effekt für immer „unten“.
    Jetzt: Kommt etwas nicht an, wird es kurz wiederholt (nur wenn sicher nichts ankam – nie doppelt auslösen); was älter
    als VERFALL_S ist, verfällt (keine aufgestauten Tastendrücke, wenn die Brücke zurückkommt). Nach jedem Verlust geht
    als Erstes {"typ": "verloren"} hinaus: die Seite lässt dann alles Gehaltene los."""
    VERFALL_S = 1.5

    def __init__(self, post=None, uhr=None, faden=True):
        self.post = post or _post
        self.uhr = uhr or time.monotonic
        self.schlange = collections.deque()
        self.da = threading.Event()
        self.verloren = False
        self.zahl_verloren = 0
        if faden:
            threading.Thread(target=self.lauf, daemon=True, name="tasten-sender").start()

    def __call__(self, ereignis):
        if len(self.schlange) >= 300:           # die Brücke ist lange weg: das Älteste verfällt
            self.schlange.popleft()
            self._weg()
        self.schlange.append((self.uhr(), ereignis))
        self.da.set()

    def _weg(self):
        self.verloren = True
        self.zahl_verloren += 1

    def schritt(self):
        """ein Durchgang → True, wenn nichts mehr wartet"""
        while self.schlange:
            t, e = self.schlange[0]
            if self.uhr() - t > self.VERFALL_S:
                self.schlange.popleft()
                self._weg()
                continue
            if self.verloren:
                if self.post({"typ": "verloren"}) != "ok":
                    return False
                self.verloren = False
            erg = self.post(e)
            if erg == "weg":
                return False                    # sicher nicht angekommen: gleich nochmal
            self.schlange.popleft()
            if erg != "ok":
                self._weg()                     # vielleicht angekommen: nicht doppelt schicken, aber Gehaltenes lösen
        if self.verloren and self.post({"typ": "verloren"}) == "ok":
            self.verloren = False
        return not self.verloren

    def lauf(self):
        while True:
            self.da.wait(1.0)
            self.da.clear()
            try:
                while not self.schritt():
                    time.sleep(0.15)
            except Exception as e:              # nie den Sender verlieren
                print("Tasten-Sender:", e, flush=True)
                time.sleep(0.5)


_sender = None


def schicken(ereignis):
    global _sender
    if _sender is None:
        _sender = Sender()
    _sender(ereignis)


def immer(f, *a):
    """Ein Faden, der nie still stirbt (seit 1.26): wirft die Arbeit einen unerwarteten Fehler (kaputte Tastenbelegung,
    Socket weg …), steht er im Protokoll und es geht nach 1 s weiter – vorher waren dann alle Tasten oder alle LEDs
    bis zum Neustart tot, ohne jede Meldung. Kehrt die Arbeit von selbst zurück (zyncore fehlt), bleibt es dabei."""
    while True:
        try:
            return f(*a)
        except Exception:
            import traceback
            print("Tasten-Helfer: %s abgestürzt – startet neu\n%s" % (getattr(f, "__name__", "?"), traceback.format_exc(limit=4)), flush=True)
            time.sleep(1)


# ---------------------------------------------------------------------------------------------------------
# Tasten und Drehregler über die zyncore-Bibliothek des Zynthian
# ---------------------------------------------------------------------------------------------------------
NOTAUSGANG_S = 10.0                  # BACK so lange am Stück halten = zurück ins Mischpult, auch wenn die Bühne hängt


def notausgang():
    """BACK 10 s: losgelöst ins Mischpult wechseln – dieser Helfer wird dabei mit der Bühne beendet.
    zynsimple-notfall (aus ZynSimple) merkt sich außerdem das Mischpult als zuletzt offen."""
    befehl = "/usr/local/bin/zynsimple-notfall"
    cmd = [befehl, "imres"] if os.path.exists(befehl) else ["/usr/local/bin/imres-modus", "zynthian"]
    try:
        subprocess.Popen(["systemd-run", "--no-block", "--collect", "--quiet", "--unit=zynsimple-notfall-" + str(os.getpid())] + cmd,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        try:
            subprocess.Popen(cmd, start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:
            pass


class Verarbeiter:
    """Tasten und Drehregler → Ereignisse an die Brücke. Dieselbe Auswertung für beide Wege (gemeinsamer Tasten-Helfer
    der Bibliothek oder eigene Abfrage über libzyncore): Tastenbelegung (Tasten tauschen), eigene Hotkeys (kombis),
    druck/los sofort, beim Loslassen kurz/mittel/lang, „lang“ schon während des Haltens, BACK 10 s = Notausgang."""

    def __init__(self, senden=None, notaus=None):
        self.senden = senden or schicken
        self.notaus = notaus or notausgang
        self.erk = kombis.Erkenner("barden")
        self.roh = {}                   # echte Taste → seit wann gedrückt (Notausgang hängt an der echten BACK-Taste)
        self.notaus_ausgeloest = set()
        self.durch = {}                 # Funktion → seit wann ihr „druck“ an die Seite ging
        self.lang_gemeldet = set()
        self.benutzt = set()            # Teil einer Hotkey-Kombination: beim Loslassen kein kurz/mittel/lang

    def ausgeben(self, ereignisse, jetzt=None):
        jetzt = time.monotonic() if jetzt is None else jetzt
        for e in ereignisse:
            if e[0] == "taste":
                n, an = e[1], e[2]
                if an:
                    self.durch[n] = jetzt
                    self.senden({"typ": "taste", "name": n, "art": "druck"})
                    continue
                t0 = self.durch.pop(n, None)
                if n in self.benutzt or n in self.lang_gemeldet:
                    self.benutzt.discard(n)
                    self.lang_gemeldet.discard(n)
                else:
                    ms = (jetzt - t0) * 1000 if t0 else 0
                    self.senden({"typ": "taste", "name": n, "art": "lang" if ms >= (BACK_LANG_MS if n == "BACK" else LANG_MS)
                                 else "mittel" if ms >= MITTEL_MS else "kurz"})
                self.senden({"typ": "taste", "name": n, "art": "los"})
            elif e[0] == "benutzt":
                self.benutzt.add(e[1])
            elif e[0] == "aktion":
                self.senden({"typ": "kombi", "id": e[1], "an": bool(e[2])})
            elif e[0] == "drehen":
                self.senden({"typ": "kombi-dreh", "id": e[1], "d": int(e[2])})
            elif e[0] == "regler":
                self.senden({"typ": "dreh", "nr": e[1] - 1, "d": int(e[2])})

    def taste(self, echt, an, jetzt=None):
        """echt: Name der echten Taste (BACK, F1, DREH1 …), an: gedrückt/losgelassen"""
        jetzt = time.monotonic() if jetzt is None else jetzt
        if an:
            if echt in self.roh:
                return
            self.roh[echt] = jetzt
        else:
            self.roh.pop(echt, None)
            self.notaus_ausgeloest.discard(echt)
        name = tb.funktion("barden", echt) if echt in tb.TASTEN["barden"] else echt   # umbelegt? dann zählt die Funktion
        self.ausgeben(self.erk.druck(name, an, jetzt), jetzt)

    def dreh(self, nr, d, jetzt=None):
        """nr 0–3, d Schritte"""
        jetzt = time.monotonic() if jetzt is None else jetzt
        if d:
            self.ausgeben(self.erk.drehen(nr + 1, int(d), jetzt), jetzt)

    def tick(self, jetzt=None, notausgang_hier=True):
        jetzt = time.monotonic() if jetzt is None else jetzt
        t = self.roh.get("BACK")
        if t is not None and "BACK" not in self.notaus_ausgeloest and jetzt - t >= NOTAUSGANG_S:
            self.notaus_ausgeloest.add("BACK")
            self.senden({"typ": "notausgang"})
            if notausgang_hier:          # beim gemeinsamen Helfer startet er den Notausgang selbst
                self.notaus()
        if self.erk.wartet():
            self.ausgeben(self.erk.tick(jetzt), jetzt)
        # lange gehalten: schon während des Haltens melden (nur Tasten, die normal wirken)
        for n, t0 in list(self.durch.items()):
            if n not in self.lang_gemeldet and n not in self.benutzt and (jetzt - t0) * 1000 >= (BACK_LANG_MS if n == "BACK" else LANG_MS):
                self.lang_gemeldet.add(n)
                self.senden({"typ": "taste", "name": n, "art": "lang"})

    def zeile(self, text, jetzt=None):
        """eine Meldung des gemeinsamen Tasten-Helfers: „T NAME 1|0 zeit“ oder „D nr schritte“ (BACK_LANG ignoriert –
        lang zählt diese Auswertung selbst)"""
        t = text.split()
        try:
            if len(t) >= 3 and t[0] == "T" and t[1] != "BACK_LANG":
                self.taste(t[1], t[2] == "1", jetzt)
            elif len(t) >= 3 and t[0] == "D":
                self.dreh(int(t[1]), int(t[2]), jetzt)
        except (ValueError, IndexError):
            pass


def hardware():
    """eigener Weg (Rückfall ohne Bibliothek): Tasten und Drehregler direkt über libzyncore abfragen"""
    try:
        lib = ctypes.cdll.LoadLibrary(LIB)
    except OSError as e:
        print("zyncore nicht gefunden – keine Tasten:", e)
        return
    lib.get_zynswitch.restype = ctypes.c_int
    lib.get_value_zynpot.restype = ctypes.c_int32
    if not lib.init_zyncontrol():
        print("zyncontrol ließ sich nicht starten")
        return
    try:
        npots = lib.get_num_zynpots()
    except Exception:
        npots = 4
    for i in range(npots):
        try:
            lib.setup_behaviour_zynpot(i, 0)
        except Exception:
            pass
    letzter = 27
    try:
        letzter = lib.get_last_zynswitch_index()
    except Exception:
        pass
    v = Verarbeiter()
    print("Tasten bereit:", letzter + 1, "Schalter,", npots, "Drehregler")
    while True:
        jetzt = time.monotonic()
        for idx in range(4, letzter + 1):
            name = TASTEN.get(idx - 3)
            if not name:
                continue
            d = lib.get_zynswitch(idx, 20 * 1000000)
            if d == 0:
                v.taste(name, True, jetzt)
            elif d > 0:
                v.taste(name, False, jetzt)
        v.tick(jetzt)
        for i in range(npots):
            w = lib.get_value_zynpot(i)
            if w:
                v.dreh(i, int(w), jetzt)
        time.sleep(0.01)


# ---------------------------------------------------------------------------------------------------------
# Gemeinsamer Weg (seit 1.11): der Tasten-Helfer der Bibliothek liest Tasten/Regler und setzt die LEDs
#   python3 -m zyngemeinsam.tasten --app APP_SOCK --led LED_SOCK --name imres --dienst imres-buehne
# Hier bleiben nur Belegung, Hotkeys und die Übersetzung zur Brücke. BACK 10 s (Notausgang) macht der Helfer selbst.
# ---------------------------------------------------------------------------------------------------------
APP_SOCK = os.environ.get("IMRES_TASTEN_SOCK", "/tmp/imres-tasten-app.sock")
LED_SOCK = os.environ.get("IMRES_LED_SOCK", "/tmp/imres-tasten-led.sock")
ERSATZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "zyngemeinsam_ersatz")


def zg_laden(mindest_api=2):
    if os.environ.get("IMRES_OHNE_ZG"):
        return None
    import importlib
    import importlib.util
    for p in (os.path.join(os.environ.get("ZG_ZIEL", "/usr/local/lib/zyngemeinsam"), "zyngemeinsam", "zg_laden.py"),
              os.path.join(ERSATZ, "zyngemeinsam", "zg_laden.py")):
        try:
            spec = importlib.util.spec_from_file_location("zg_laden", p)
            m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(m)
            zg = m.laden(mindest_api, ERSATZ)
            if zg is not None:
                importlib.import_module("zyngemeinsam.tasten")     # muss da sein, sonst eigener Weg
                return zg
        except Exception:
            continue
    return None


def helfer_befehl(zg):
    wurzel = os.path.dirname(os.path.dirname(os.path.abspath(zg.__file__)))
    return ([sys.executable or "python3", "-m", "zyngemeinsam.tasten", "--app", APP_SOCK, "--led", LED_SOCK,
             "--name", "imres", "--dienst", "imres-buehne"], dict(os.environ, PYTHONPATH=wurzel))


def gemeinsam_tasten(zg):
    """Meldungen des Helfers empfangen (nie blockierend) und auswerten; den Helfer am Leben halten."""
    import socket
    try:
        os.remove(APP_SOCK)
    except OSError:
        pass
    s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
    s.bind(APP_SOCK)
    s.settimeout(0.01)
    v = Verarbeiter()
    proc, start = None, 0.0
    befehl, umgebung = helfer_befehl(zg)
    print("Tasten: gemeinsamer Helfer (zyngemeinsam %s)" % zg.version(), flush=True)
    fehler_zeit = 0.0
    try:
        while True:
            jetzt = time.monotonic()
            if (proc is None or proc.poll() is not None) and jetzt - start > 3:
                start = jetzt
                try:
                    proc = subprocess.Popen(befehl, env=umgebung, stdin=subprocess.DEVNULL)
                except Exception as e:
                    print("Tasten-Helfer startet nicht:", e, flush=True)
            try:
                try:
                    v.zeile(s.recv(512).decode("utf-8", "replace"), time.monotonic())
                except socket.timeout:
                    pass
                except OSError:
                    time.sleep(0.01)
                v.tick(time.monotonic(), notausgang_hier=False)
            except Exception as e:      # ein Fehler in der Auswertung (Belegung, Hotkeys) kostet nur dieses eine Ereignis
                if time.monotonic() - fehler_zeit > 10:
                    fehler_zeit = time.monotonic()
                    print("Tasten-Auswertung:", type(e).__name__, e, flush=True)
    finally:                            # nie zwei Helfer zugleich an den Tasten (immer() startet diese Funktion neu)
        try:
            s.close()
            if proc is not None and proc.poll() is None:
                proc.terminate()
        except Exception:
            pass


# ---------------------------------------------------------------------------------------------------------
# LEDs (wie die Zynthian-Oberfläche: 20 WS2812 an SPI)
# ---------------------------------------------------------------------------------------------------------
def leds():
    try:
        import board
        import neopixel_spi as neopixel
        pix = neopixel.NeoPixel_SPI(board.SPI(), 20, pixel_order=neopixel.GRB, auto_write=False, frequency=6400000)
    except Exception as e:
        print("LEDs nicht verfügbar:", e, flush=True)
        return
    nr = -1
    hell = float(os.environ.get("IMRES_LED_HELL", "0.6"))
    while True:
        try:
            with urllib.request.urlopen(BRUECKE + "/zyn/leds?seit=" + str(nr), timeout=5) as r:
                d = json.loads(r.read().decode("utf-8"))
            nr = d.get("nr", nr)
            for name, i in LED_NR.items():
                # die LED einer Taste zeigt die Farbe der Funktion, die gerade auf ihr liegt
                fkt = tb.funktion("barden", name) if name in tb.TASTEN["barden"] else name
                f = str(d.get("farben", {}).get(fkt, "#000000"))
                m = re.fullmatch(r"#?([0-9a-fA-F]{6})", f)
                v = int(m.group(1), 16) if m else 0
                r_, g_, b_ = (v >> 16) & 255, (v >> 8) & 255, v & 255
                pix[i] = (int(r_ * hell), int(g_ * hell), int(b_ * hell))
            pix.show()
            if not getattr(leds, "gemeldet", False):
                leds.gemeldet = True
                print("LEDs laufen (erste Farben gesetzt)", flush=True)
        except Exception as e:
            if getattr(leds, "letzter_fehler", "") != str(e):
                leds.letzter_fehler = str(e)
                print("LED-Fehler:", e, flush=True)
            time.sleep(1)


def farbe_hex(f):
    m = re.fullmatch(r"#?([0-9a-fA-F]{6})", str(f))
    v = int(m.group(1), 16) if m else 0
    return (v >> 16) & 255, (v >> 8) & 255, v & 255


def leds_gemeinsam(zg):
    """Farben der Seite (lange Abfrage /zyn/leds) → tasten.Licht → Helfer. Blau filtert die Bibliothek ohnehin."""
    from zyngemeinsam import tasten as zt
    licht = zt.Licht(LED_SOCK, hell=float(os.environ.get("IMRES_LED_HELL", "0.6")), gebuendelt=True)
    nr, farben = -1, {}
    while True:
        try:
            with urllib.request.urlopen(BRUECKE + "/zyn/leds?seit=" + str(nr), timeout=5) as r:
                d = json.loads(r.read().decode("utf-8"))
            nr, farben = d.get("nr", nr), d.get("farben", {}) or {}
        except Exception as e:
            if getattr(leds_gemeinsam, "letzter_fehler", "") != str(e):
                leds_gemeinsam.letzter_fehler = str(e)
                print("LED-Fehler:", e, flush=True)
            time.sleep(1)
        karte = {}
        for name in LED_NR:
            fkt = tb.funktion("barden", name) if name in tb.TASTEN["barden"] else name
            karte[name] = farbe_hex(farben.get(fkt, "#000000"))
        licht.karte(karte)          # nur Änderungen, alle 3 s alles (falls der Helfer später startete)


if __name__ == "__main__":
    zg = zg_laden(2)
    if zg is not None:
        teile = [threading.Thread(target=immer, args=(gemeinsam_tasten, zg), daemon=True),
                 threading.Thread(target=immer, args=(leds_gemeinsam, zg), daemon=True)]
    else:
        print("Tasten: eigener Weg (keine gemeinsame Bibliothek)", flush=True)
        teile = [threading.Thread(target=immer, args=(f,), daemon=True) for f in (hardware, leds)]
    for t in teile:
        t.start()
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        sys.exit(0)
