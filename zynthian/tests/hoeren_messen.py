#!/usr/bin/env python3
"""Messung: wie viel Rechenzeit kostet der Hör-Dienst? (kein Pflicht-Test – am Gerät per SSH oder am Rechner)
Spielt eine Datei in echter Geschwindigkeit ein (erst Stille, dann gesprochene Sätze) und misst die CPU-Zeit des
Prozesses je Abschnitt. Ziel (Planungsdokument 1.20): < 3 % bei Stille, < 50 % eines Kerns beim Sprechen.
Aufruf: python3 tests/hoeren_messen.py MODELL_ORDNER SPRACHE.wav [STILLE_S]
  (am Gerät: /zynthian/zynthian-my-data/imres/sprache/venv/bin/python … /zynthian/zynthian-my-data/imres/sprache/modell …)
SPRACHE.wav: Mono, 16 bit, beliebige Rate – z. B. mit dem Handy aufgenommen oder espeak-ng -v de -w probe.wav "…"."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import wave

import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
modell, sprache = sys.argv[1], sys.argv[2]
still_s = float(sys.argv[3]) if len(sys.argv) > 3 else 20
tmp = tempfile.mkdtemp(prefix="hoeren-mess-")
with wave.open(sprache, "rb") as w:
    rate = w.getframerate()
    roh = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    if w.getnchannels() > 1:
        roh = roh.reshape(-1, w.getnchannels())[:, 0]
rausch = (np.random.default_rng(1).standard_normal(int(still_s * rate)) * 20).astype(np.int16)   # leises Raumrauschen
datei = os.path.join(tmp, "mess.wav")
with wave.open(datei, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
    w.writeframes(np.concatenate([rausch, roh, rausch[: rate * 2]]).tobytes())
sprech_s = len(roh) / rate
b, e = os.path.join(tmp, "b.sock"), os.path.join(tmp, "e.sock")
s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM); s.bind(b); s.settimeout(.2)
p = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(HIER), "imres_hoeren.py"), "--sock", b, "--ein", e, "--modell", modell,
                      "--datei", datei, "--echtzeit"], stderr=subprocess.DEVNULL)


def cpu():
    with open("/proc/%d/stat" % p.pid) as f:
        t = f.read().rsplit(")", 1)[1].split()
    return (int(t[11]) + int(t[12])) / os.sysconf("SC_CLK_TCK")


while not os.path.exists(e):
    time.sleep(.05)
time.sleep(1.0)        # Modell geladen, Datei startet nach 0,3 s
c0, t0 = cpu(), time.time()
time.sleep(max(1, still_s - 1.5))
c1, t1 = cpu(), time.time()
saetze = []
ende = time.time() + sprech_s + 2.5
while time.time() < ende:
    try:
        m = json.loads(s.recv(1 << 20))
        if m.get("art") == "satz":
            saetze.append(m["text"])
    except socket.timeout:
        pass
c2, t2 = cpu(), time.time()
socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM).sendto(b'{"art":"ende"}', e)
p.wait(5)
print("Stille:   %5.1f %% eines Kerns" % (100 * (c1 - c0) / (t1 - t0)))
print("Sprechen: %5.1f %% eines Kerns (%.1f s Sprache)" % (100 * (c2 - c1) / (t2 - t1), sprech_s))
print("erkannt (ohne Grammatik):", saetze)
