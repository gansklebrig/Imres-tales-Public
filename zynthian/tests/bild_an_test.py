#!/usr/bin/env python3
"""Bild bleibt für immer an: nichts in Barden Beats schaltet das Bild ab.

Wunsch (6.12.2026): „Das Ruhebild soll niemals verschwinden.“ Geprüft wird:
  1. kiosk.sh schaltet Bildschirmschoner und DPMS aus (`xset s off -dpms s noblank`) und das Hintergrundlicht an, bevor
     Chromium startet.
  2. Kein Programmteil schaltet das Bild selbst ab (kein „dpms force off“, kein „xset s on“, kein bl_power=1 …).
  3. Das Ruhebild in zyn.js hat keine Ablaufzeit: es endet nur über zpAktiv (eine Eingabe), die Stufen von
     „Bühnenbild nach“ sind nur Startzeiten (10/30/60 s, 0 = nie).
Aufruf: python3 zynthian/tests/bild_an_test.py   → Rückgabe 1, wenn etwas schiefging"""
import os
import re
import sys

ZYN = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fehler = 0


def pruef(text, ok, info=""):
    global fehler
    print(("ok   " if ok else "FEHLER ") + text + ("" if ok else f"  ({info})"))
    fehler += 0 if ok else 1


s = open(os.path.join(ZYN, "kiosk.sh"), encoding="utf-8").read()
pruef("kiosk.sh setzt „xset s off -dpms s noblank“", "xset s off -dpms s noblank" in s)
pruef("kiosk.sh schaltet das Hintergrundlicht an", 'echo 0 > "$b"' in s and "bl_power" in s)
pruef("xset kommt vor dem Start von Chromium", s.find("xset s off") < s.find('"$BROWSER"'))

VERBOTEN = [r"dpms\s+force\s+(off|standby|suspend)", r"xset\s+s\s+on\b", r"xset\s+s\s+blank", r"xset\s+s\s+[1-9]",
            r"xset\s+\+dpms", r"echo\s+1\s*>\s*\S*bl_power", r"powersave_control\.sh\s+on", r"consoleblank=[1-9]",
            r"IdleAction=(?!ignore)", r"vcgencmd\s+display_power\s+0"]
funde = []
for wurzel, ordner, dateien in os.walk(ZYN):
    ordner[:] = [o for o in ordner if o not in ("tests", "__pycache__")]
    for n in dateien:
        if not n.endswith((".py", ".sh", ".js", ".html", ".service")) and n != "imres-modus":
            continue
        p = os.path.join(wurzel, n)
        for i, z in enumerate(open(p, encoding="utf-8", errors="ignore").read().splitlines(), 1):
            code = z.split("#", 1)[0] if n.endswith((".py", ".sh", ".service")) or n == "imres-modus" else z
            if any(re.search(v, code) for v in VERBOTEN):
                funde.append(f"{os.path.relpath(p, ZYN)}:{i}: {z.strip()[:90]}")
pruef("kein Programmteil schaltet das Bild ab", not funde, "; ".join(funde[:5]))

js = open(os.path.join(ZYN, "zyn.js"), encoding="utf-8").read()
aufrufe = [m.start() for m in re.finditer(r"zpRuheAus\(\)", js)]
definition = js.find("function zpRuheAus()")
andere = [js[max(0, a - 120):a + 12].replace("\n", " ") for a in aufrufe if a != definition + len("function ")]
pruef("Ruhebild endet nur durch eine Eingabe (zpAktiv)",
      len(andere) == 1 and "function zpAktiv" in andere[0], andere)
m = re.search(r"const RUHE_STUFEN = \[([^\]]*)\]", js)
pruef("„Bühnenbild nach“: nur Startzeiten, 0 = nie", m is not None and "0" in [x.strip() for x in m.group(1).split(",")],
      m.group(1) if m else "fehlt")

print("Bild-an-Test: alles in Ordnung" if not fehler else f"{fehler} Fehler")
sys.exit(1 if fehler else 0)
