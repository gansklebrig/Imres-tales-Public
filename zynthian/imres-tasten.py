#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Imres-Tasten: liest im Imres-Modus die 20 Tasten und die 4 Drehregler (mit Druck)
und schickt alles an die Imres-Brücke. Setzt außerdem die RGB-LEDs der Tasten so, wie die Seite es wünscht.

Läuft nur, solange der Imres-Modus aktiv ist (wird von kiosk.sh gestartet) – im Zynthian-Modus gehören
Tasten und LEDs wieder der Zynthian-Oberfläche.

Zynthian V5 / V5.1: Tasten-Nummern wie in zynthian_envars (CUSTOM_SWITCH_01 … 20), Drehregler 0 … 3.
"""
import ctypes
import json
import os
import re
import subprocess
import sys
import threading
import time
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


def schicken(ereignis):
    try:
        req = urllib.request.Request(BRUECKE + "/zyn/hw", data=json.dumps(ereignis).encode("utf-8"),
                                     headers={"Content-Type": "application/json"}, method="POST")
        urllib.request.urlopen(req, timeout=1).read()
    except Exception:
        pass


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


def hardware():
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
    gedrueckt = {}
    notaus = set()
    erk = kombis.Erkenner("barden")
    durch = {}                      # Taste → seit wann ihr „druck“ an die Seite ging
    lang_gemeldet = set()
    benutzt = set()                 # Teil einer Hotkey-Kombination: beim Loslassen kein kurz/mittel/lang

    def ausgeben(ereignisse):
        for e in ereignisse:
            if e[0] == "taste":
                n, an = e[1], e[2]
                if an:
                    durch[n] = time.monotonic()
                    schicken({"typ": "taste", "name": n, "art": "druck"})
                    continue
                t0 = durch.pop(n, None)
                if n in benutzt or n in lang_gemeldet:
                    benutzt.discard(n)
                    lang_gemeldet.discard(n)
                else:
                    ms = (time.monotonic() - t0) * 1000 if t0 else 0
                    schicken({"typ": "taste", "name": n, "art": "lang" if ms >= (BACK_LANG_MS if n == "BACK" else LANG_MS)
                              else "mittel" if ms >= MITTEL_MS else "kurz"})
                schicken({"typ": "taste", "name": n, "art": "los"})
            elif e[0] == "benutzt":
                benutzt.add(e[1])
            elif e[0] == "aktion":
                schicken({"typ": "kombi", "id": e[1], "an": bool(e[2])})
            elif e[0] == "drehen":
                schicken({"typ": "kombi-dreh", "id": e[1], "d": int(e[2])})
            elif e[0] == "regler":
                schicken({"typ": "dreh", "nr": e[1] - 1, "d": int(e[2])})

    print("Tasten bereit:", letzter + 1, "Schalter,", npots, "Drehregler")
    while True:
        jetzt = time.monotonic()
        for idx in range(4, letzter + 1):
            name = TASTEN.get(idx - 3)
            if not name:
                continue
            t_roh = gedrueckt.get(idx)                  # Notausgang hängt an der echten BACK-Taste, nie an einer Umbelegung
            if name == "BACK" and t_roh is not None and idx not in notaus and jetzt - t_roh >= NOTAUSGANG_S:
                notaus.add(idx)
                schicken({"typ": "notausgang"})
                notausgang()
            if name in tb.TASTEN["barden"]:
                name = tb.funktion("barden", name)      # umbelegt? dann zählt die Funktion
            d = lib.get_zynswitch(idx, 20 * 1000000)
            if d == 0:
                gedrueckt[idx] = jetzt
                ausgeben(erk.druck(name, True, jetzt))
            elif d > 0:
                gedrueckt.pop(idx, None)
                notaus.discard(idx)
                ausgeben(erk.druck(name, False, jetzt))
        if erk.wartet():
            ausgeben(erk.tick(jetzt))
        # lange gehalten: schon während des Haltens melden (nur Tasten, die normal wirken)
        for n, t0 in list(durch.items()):
            if n not in lang_gemeldet and n not in benutzt and (jetzt - t0) * 1000 >= (BACK_LANG_MS if n == "BACK" else LANG_MS):
                lang_gemeldet.add(n)
                schicken({"typ": "taste", "name": n, "art": "lang"})
        for i in range(npots):
            v = lib.get_value_zynpot(i)
            if v:
                ausgeben(erk.drehen(i + 1, int(v), jetzt))
        time.sleep(0.01)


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


if __name__ == "__main__":
    teile = [threading.Thread(target=f, daemon=True) for f in (hardware, leds)]
    for t in teile:
        t.start()
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        sys.exit(0)
