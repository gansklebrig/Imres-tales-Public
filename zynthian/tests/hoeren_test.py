#!/usr/bin/env python3
"""Test: Hör-Dienst (imres_hoeren.py) ohne JACK und ohne Sprachmodell – Herunterrechnen, Pegel-Tor (Vorlauf, Nachlauf,
Dauerton schließt wieder), und der Prozess mit Test-Datei und Attrappe (Sätze, Taste halten, Ende)."""
import importlib.util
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
ZYN = os.path.dirname(HIER)
spec = importlib.util.spec_from_file_location("hoeren", os.path.join(ZYN, "imres_hoeren.py"))
H = importlib.util.module_from_spec(spec)
spec.loader.exec_module(H)

fehler = []


def pruefe(ok, text):
    print(("✓ " if ok else "✗ ") + text)
    if not ok:
        fehler.append(text)


RATE = 16000
BLOCK = 1600   # 100 ms


def stille(s, db=-70.0):
    a = 10 ** (db / 20) * np.sqrt(2)
    return (np.random.default_rng(1).standard_normal(int(s * RATE)) * a / 3).astype(np.float32)


def rauschen(s, db=-25.0):
    t = np.arange(int(s * RATE)) / RATE
    a = 10 ** (db / 20) * np.sqrt(2)
    # Sprach-ähnlich: Grundton mit Obertönen, Lautstärke schwankt wie Silben (4 Hz)
    x = np.sin(2 * np.pi * 180 * t) + .5 * np.sin(2 * np.pi * 360 * t) + .3 * np.random.default_rng(2).standard_normal(len(t))
    return (x * a * (.6 + .4 * np.sin(2 * np.pi * 4 * t) ** 2) / 1.2).astype(np.float32)


def bloecke(x):
    return [x[i:i + BLOCK] for i in range(0, len(x) - BLOCK + 1, BLOCK)]


# --- Herunterrechnen 48 kHz → 16 kHz ---
x48 = np.sin(2 * np.pi * 440 * np.arange(4800) / 48000).astype(np.float32)
y = H.herunterrechnen(x48, 48000)
pruefe(len(y) == 1600 and y.dtype == np.int16, "herunterrechnen: 4800 → 1600 Samples int16")
pruefe(abs(int(np.max(np.abs(y))) - 32767) < 3000, "herunterrechnen: Pegel bleibt erhalten")
pruefe(H.pegel_db(np.zeros(1600, np.float32)) < -90, "pegel_db: Stille sehr leise")

# --- Pegel-Tor: Stille zu, Sprache auf, Vorlauf 300 ms, Nachlauf 600 ms ---
tor = H.Tor()
raus = []
signal = np.concatenate([stille(2), rauschen(1.5), stille(2)])
zustaende = []
for i, b in enumerate(bloecke(signal)):
    teile, ende = tor.fuettern(b, i * .1)
    raus.append(sum(len(t) for t in teile))
    zustaende.append((tor.offen, ende))
erster = next(i for i, n in enumerate(raus) if n)
pruefe(all(n == 0 for n in raus[:15]), "Tor bleibt bei Stille zu")
pruefe(erster in (20, 21), "Tor öffnet mit dem Rauschen (Block %d)" % erster)
pruefe(raus[erster] >= 4 * BLOCK, "beim Öffnen kommen 300 ms Vorlauf mit (%d Samples)" % raus[erster])
enden = [i for i, (_, e) in enumerate(zustaende) if e]
pruefe(len(enden) == 1, "genau ein Abschnitt-Ende (%s)" % enden)
pruefe(enden and 40 <= enden[0] <= 43, "Nachlauf ca. 600 ms nach dem Rauschen (Block %s)" % enden)
pruefe(sum(raus) < len(signal) * .6, "Stille davor/danach geht nicht an den Erkenner")

# --- Dauerton (Kulisse, Synth) schließt das Tor wieder ---
tor = H.Tor()
for i, b in enumerate(bloecke(stille(2))):
    tor.fuettern(b, i * .1)
ton = (np.sin(2 * np.pi * 220 * np.arange(12 * RATE) / RATE) * .05).astype(np.float32)
offen = [tor.fuettern(b, 2 + i * .1) and tor.offen for i, b in enumerate(bloecke(ton))]
pruefe(any(offen[:10]), "Dauerton öffnet erst")
pruefe(not any(offen[-15:]), "nach gut 10 s gleichem Ton ist das Tor wieder zu")

# --- rhythmische Musik (Kick alle 500 ms über einer Fläche): das Tor darf nicht dauernd offen stehen ---
def musik(sek):
    t = np.arange(int(sek * RATE)) / RATE
    flaeche = .04 * (np.sin(2 * np.pi * 110 * t) + .6 * np.sin(2 * np.pi * 165 * t) + .4 * np.sin(2 * np.pi * 220.5 * t))
    kick = np.zeros_like(t)
    for k0 in np.arange(0, sek, .5):
        i0 = int(k0 * RATE); n = int(.12 * RATE)
        if i0 + n <= len(t):
            kick[i0:i0 + n] = .6 * np.sin(2 * np.pi * 55 * t[:n]) * np.exp(-t[:n] * 30)
    return (flaeche + kick).astype(np.float32)


tor = H.Tor()
for i, b in enumerate(bloecke(stille(2))):
    tor.fuettern(b, i * .1)
durch = []
for i, b in enumerate(bloecke(musik(40))):
    teile, _ = tor.fuettern(b, 2 + i * .1)
    durch.append(sum(len(x) for x in teile))
nach10 = durch[100:]
anteil = sum(1 for x in nach10 if x) / len(nach10)
pruefe(anteil < .3, "Band spielt (Kick + Fläche): nach 10 s gehen höchstens 30 %% der Blöcke an den Erkenner (%.0f %%)" % (anteil * 100))
for i, b in enumerate(bloecke(stille(4))):
    tor.fuettern(b, 42 + i * .1)
auf = [bool(tor.fuettern(b, 46 + i * .1)[0]) for i, b in enumerate(bloecke(rauschen(1.5)))]
pruefe(any(auf[:5]), "nach der Musik (4 s Pause) öffnet Sprache das Tor wieder")

# --- zwei Sätze mit 2 s Pause: beide werden gehört (Sprache zählt nicht als „Ruhe“) ---
tor = H.Tor()
enden = 0
for i, b in enumerate(bloecke(np.concatenate([stille(2), rauschen(1.5), stille(2), rauschen(1.5), stille(2)]))):
    enden += tor.fuettern(b, i * .1)[1]
pruefe(enden == 2, "zwei Sätze mit 2 s Pause → zwei Abschnitte (%d)" % enden)

# --- Profil: festes Tor aus der Einhör-Runde ---
tor = H.Tor()
tor.setzen(-60.0, -30.0)
pruefe(abs(tor.ruhe_db + 60) < .1 and tor.abstand_db >= 6, "Tor aus dem Profil übernommen")

# --- Last-Not: bei voller Systemlast pausiert das Erkennen (mit Abstand beim Wiedereinschalten) ---
lw = H.Lastwache(kerne=4)
pruefe(not lw.pruefen(1.0), "normale Last: läuft")
pruefe(lw.pruefen(3.8), "Last über 90 %% aller Kerne: pausiert")
pruefe(lw.pruefen(3.0), "… bleibt pausiert, bis es deutlich ruhiger ist")
pruefe(not lw.pruefen(2.5), "unter 70 %%: läuft wieder")

# --- der Prozess: Test-Datei, Attrappe, Taste halten, Ende ---
tmp = tempfile.mkdtemp(prefix="imres-hoeren-")
datei = os.path.join(tmp, "probe.wav")
with wave.open(datei, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(48000)
    s48 = np.repeat(signal, 3)
    w.writeframes((np.clip(s48, -1, 1) * 32767).astype(np.int16).tobytes())


LAEUFE = [0]


def lauf(modus, befehle=(), warte=4.0):
    LAEUFE[0] += 1
    raus_sock = os.path.join(tmp, "b-%d.sock" % LAEUFE[0])
    ein_sock = os.path.join(tmp, "e-%d.sock" % LAEUFE[0])
    s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
    s.bind(raus_sock)
    s.settimeout(.2)
    p = subprocess.Popen([sys.executable, os.path.join(ZYN, "imres_hoeren.py"), "--sock", raus_sock, "--ein", ein_sock,
                          "--datei", datei, "--attrappe", "--modus", modus], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    ende = time.time() + warte
    meldungen = []
    gesendet = False
    while time.time() < ende:
        try:
            meldungen.append(json.loads(s.recv(65536).decode()))
        except socket.timeout:
            pass
        if not gesendet and os.path.exists(ein_sock):
            for b in befehle:
                if b.get("art") == "_warte":
                    time.sleep(b["s"])
                    continue
                socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM).sendto(json.dumps(b).encode(), ein_sock)
                time.sleep(.05)
            gesendet = True
    t0 = time.time()
    socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM).sendto(b'{"art":"ende"}', ein_sock)
    try:
        p.wait(3)
    except subprocess.TimeoutExpired:
        p.kill()
    dauer = time.time() - t0
    s.close()
    return [m for m in meldungen if m.get("art") == "satz"], dauer, p.returncode, meldungen


saetze, dauer, rc, alle = lauf("dauernd")
pruefe(len(saetze) == 1 and saetze[0]["text"] == "attrappe", "dauernd: genau ein Satz aus der Test-Datei (%d)" % len(saetze))
pruefe(dauer < 2 and rc == 0, "nach „ende“ beendet er sich in < 2 s (%.1f s, rc %s)" % (dauer, rc))
pruefe(any(m.get("art") == "zustand" for m in alle), "meldet seinen Zustand")
os.environ["IMRES_LAST_FEST"] = "9"
saetze_last, _, _, alle_last = lauf("dauernd")
del os.environ["IMRES_LAST_FEST"]
pruefe(not saetze_last and any(m.get("art") == "zustand" and m.get("fehler") == "Last" for m in alle_last), "Prozess bei Überlast: kein Satz, Zustand „Last“")
saetze, _, _, _ = lauf("halten")
pruefe(len(saetze) == 0, "Taste halten: ohne „halten“ kein Satz")
saetze, _, _, _ = lauf("halten", [{"art": "halten"}], warte=1.5)
saetze2, _, _, _ = lauf("halten", [{"art": "halten"}, {"art": "_warte", "s": 2.2}, {"art": "los"}], warte=4)
pruefe(len(saetze2) >= 1 and saetze2[0].get("halten") is True, "Taste halten + los: Satz kommt, als gewollt markiert")

os.environ["IMRES_HALTEN_MAX"] = "1.5"
saetze3, _, _, _ = lauf("halten", [{"art": "halten"}], warte=4)
del os.environ["IMRES_HALTEN_MAX"]
pruefe(len(saetze3) >= 1, "„los“ verloren: Halten endet nach der Höchstdauer von selbst (%d Sätze)" % len(saetze3))

# --- „drosselt“ verschwindet, sobald die Last 30 s lang wieder normal ist ---
import argparse
dn = H.Dienst(argparse.Namespace(sock=os.path.join(tmp, "d-b.sock"), ein=os.path.join(tmp, "d-e.sock"), modus="dauernd", modell="", attrappe=True, echtzeit=False))
for i in range(35):
    dn.lastmessen(1.0, .9, jetzt=float(i))
pruefe(dn.drosseln and dn.fehler == "drosselt", "über 30 s volle Last: drosselt")
for i in range(35, 70):
    dn.lastmessen(1.0, .1, jetzt=float(i))
pruefe(not dn.drosseln and dn.fehler is None, "30 s wieder ruhig: Meldung verschwindet von selbst")

# --- Brücke weg (abgestürzt, neu gestartet): der Hör-Dienst beendet sich selbst ---
pidd = os.path.join(tmp, "waise.pid")
subprocess.Popen(["bash", "-c", "%s %s --sock %s --ein %s --datei %s --attrappe & echo $! > %s; sleep .5" % (
    sys.executable, os.path.join(ZYN, "imres_hoeren.py"), os.path.join(tmp, "w-b.sock"), os.path.join(tmp, "w-e.sock"), datei, pidd)]).wait()
waise = int(open(pidd).read())
time.sleep(4.5)
lebt = os.path.exists("/proc/%d" % waise) and "zombie" not in open("/proc/%d/status" % waise).read().lower()
pruefe(not lebt, "ohne Brücke (Eltern weg) beendet er sich in wenigen Sekunden")
if lebt:
    os.kill(waise, 9)

if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Hör-Dienst in Ordnung")
