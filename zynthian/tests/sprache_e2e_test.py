#!/usr/bin/env python3
"""Zuhören von Ende zu Ende (seit 1.20): echte Brücke als eigener Prozess, echter Hör-Dienst mit dem echten Vosk-Modell,
echte Klangwelten-Seite im Browser. Statt JACK spielt der Hör-Dienst eine gesprochene Aufnahme (espeak-ng) ab.

Geprüft:
  · die Seite schickt ihre Grammatik, der Hör-Dienst erkennt „wir schlagen das lager auf“, die Seite wechselt zum Lagerfeuer
  · die Brücke stürzt ab (SIGKILL): der verwaiste Hör-Dienst beendet sich selbst
  · die Brücke startet neu: die Seite verbindet sich von selbst, schickt die Grammatik ohne Neuladen erneut,
    der neue Hör-Dienst erkennt wieder – und es läuft nie mehr als ein Hör-Dienst
Übersprungen ohne vosk, Modell, espeak-ng, Playwright oder Chrome."""
import json
import os
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
import wave

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
MODELL = os.environ.get("IMRES_VOSK_MODELL", "/home/claude/vosktest/vosk-model-small-de-0.15")


def weg(grund):
    print("  (%s – Ende-zu-Ende-Test übersprungen)" % grund)
    sys.exit(0)


try:
    import vosk  # noqa: F401
    import numpy  # noqa: F401
except Exception:
    weg("vosk/numpy fehlt")
if not os.path.isdir(MODELL):
    weg("Vosk-Modell fehlt")
ESPEAK = next((p for p in ("/usr/bin/espeak-ng", "/usr/bin/espeak") if os.path.exists(p)), None)
if not ESPEAK:
    weg("espeak-ng fehlt")
try:
    from playwright.sync_api import sync_playwright
except Exception:
    weg("Playwright fehlt")
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)

fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


tmp = tempfile.mkdtemp(prefix="imres-e2e-")
# Zuhören „eingerichtet“: venv-Python = dieses Python, Modell = verlinkte Teile des echten Modells plus .fertig
ordner = os.path.join(tmp, "sprache")
os.makedirs(os.path.join(ordner, "venv", "bin"))
os.symlink(sys.executable, os.path.join(ordner, "venv", "bin", "python"))
os.makedirs(os.path.join(ordner, "modell"))
for n in os.listdir(MODELL):
    os.symlink(os.path.join(MODELL, n), os.path.join(ordner, "modell", n))
open(os.path.join(ordner, "modell", ".fertig"), "w").close()

# gesprochene Aufnahme: 1 s Stille, Satz, 1,5 s Stille (das Tor braucht Ruhe davor und danach)
roh = os.path.join(tmp, "roh.wav")
subprocess.run([ESPEAK, "-v", "de", "-s", "140", "-w", roh, "wir schlagen das lager auf"], check=True, capture_output=True)
aufnahme = os.path.join(tmp, "satz.wav")
with wave.open(roh) as w:
    rate, breite, kanaele, daten = w.getframerate(), w.getsampwidth(), w.getnchannels(), w.readframes(w.getnframes())
with wave.open(aufnahme, "wb") as w:
    w.setnchannels(kanaele); w.setsampwidth(breite); w.setframerate(rate)
    w.writeframes(b"\0" * int(rate * 1.0) * breite * kanaele + daten + b"\0" * int(rate * 1.5) * breite * kanaele)

s = socket.socket(); s.bind(("127.0.0.1", 0)); PORT = s.getsockname()[1]; s.close()
umg = dict(os.environ, IMRES_HOEREN_IMMER="1", IMRES_HOEREN_DATEI=aufnahme, IMRES_SPRACHE_ORDNER=ordner,
           IMRES_SPRACHE=os.path.join(tmp, "sprache.json"), IMRES_HOEREN_SOCK=os.path.join(tmp, "b.sock"),
           IMRES_HOEREN_STEUER=os.path.join(tmp, "s.sock"), ZG_ZIEL=os.path.join(tmp, "keine"))
# kein Mindestabstand, damit gleich der erste Satz wechselt
json.dump({"einstellungen": {"abstandS": 0, "zuhoeren": "dauernd"}}, open(umg["IMRES_SPRACHE"], "w"))


def bruecke():
    return subprocess.Popen([sys.executable, os.path.join(ZYN, "imres-bruecke.py"), "--seite", WURZEL, "--zyn", ZYN, "--kein-midi",
                             "--test", "--port", str(PORT), "--optionen", os.path.join(tmp, "optionen.json")],
                            env=umg, stdout=open(os.path.join(tmp, "bruecke.log"), "a"), stderr=subprocess.STDOUT)


def warten_auf(bed, s=30):
    ende = time.time() + s
    while time.time() < ende:
        try:
            if bed():
                return True
        except Exception:
            pass
        time.sleep(0.2)
    return False


def hoerdienste():
    r = subprocess.run(["pgrep", "-f", "imres_hoeren.py --sock " + umg["IMRES_HOEREN_SOCK"]], capture_output=True, text=True)
    return [int(x) for x in r.stdout.split()]


def zustand():
    return json.load(urllib.request.urlopen("http://127.0.0.1:%d/zyn/sprache" % PORT, timeout=2))


B = bruecke()
try:
    pruefe(warten_auf(lambda: zustand() is not None, 15), "Brücke läuft")
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        seite = br.new_page(viewport={"width": 800, "height": 480})
        js_fehler = []
        seite.on("pageerror", lambda e: js_fehler.append(str(e)))
        seite.add_init_script("try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zyn-modus','welten');localStorage.setItem('imres-zyn-pult','0');"
                              "localStorage.setItem('imres-zp-ruhe','0');localStorage.setItem('imres-welten-tour','1')}catch(e){}")
        seite.goto("http://127.0.0.1:%d/ambient.html?zyn=1" % PORT)
        welt = lambda: seite.evaluate("() => { try { const m = window.ImresWelten && window.ImresWelten.mix(); return m && m.welt ? m.welt.id : null; } catch (e) { return null; } }")

        pruefe(warten_auf(lambda: (zustand().get("zustand") or {}).get("grammatik"), 20), "Grammatik kommt von der Seite an")
        pruefe(warten_auf(lambda: len(hoerdienste()) == 1, 15), "genau ein Hör-Dienst läuft (%s)" % hoerdienste())
        pruefe(warten_auf(lambda: welt() == "lagerfeuer", 60), "echter Erkenner: „wir schlagen das lager auf“ → Lagerfeuer (%s)" % welt())
        prot = zustand().get("protokoll") or []
        pruefe(any("lager" in (p.get("text") or "") for p in prot), "Protokoll enthält das Gehörte (%s)" % [p.get("text") for p in prot[-3:]])

        # Absturz der Brücke: der Hör-Dienst darf nicht verwaist weiterlaufen
        alt = hoerdienste()
        B.send_signal(signal.SIGKILL); B.wait(5)
        pruefe(warten_auf(lambda: not any(p in hoerdienste() for p in alt), 10), "verwaister Hör-Dienst beendet sich nach Absturz der Brücke")

        # Neustart, die Seite bleibt offen: zurück auf eine andere Welt, damit der Wechsel sichtbar ist
        seite.evaluate("() => { try { window.ImresWelten.welt('taverne'); } catch (e) {} }")
        warten_auf(lambda: welt() == "taverne", 5)
        B = bruecke()
        pruefe(warten_auf(lambda: (zustand().get("zustand") or {}).get("grammatik"), 30), "nach Neustart: Grammatik kommt ohne Neuladen wieder an")
        pruefe(warten_auf(lambda: len(hoerdienste()) == 1, 15), "nach Neustart: genau ein Hör-Dienst (%s)" % hoerdienste())
        pruefe(warten_auf(lambda: welt() == "lagerfeuer", 60), "nach Neustart: erkennt wieder und wechselt (%s)" % welt())
        time.sleep(2)
        pruefe(len(hoerdienste()) == 1, "auch danach nie zwei Hör-Dienste (%s)" % hoerdienste())
        pruefe(not js_fehler, "keine JavaScript-Fehler " + "; ".join(js_fehler[:3]))
        br.close()
finally:
    B.terminate()
    try:
        B.wait(5)
    except subprocess.TimeoutExpired:
        B.kill()
    for p in hoerdienste():
        os.kill(p, signal.SIGKILL)

if fehler:
    print("Ende-zu-Ende: %d Fehler (Protokoll: %s)" % (len(fehler), os.path.join(tmp, "bruecke.log")))
    sys.exit(1)
print("Zuhören Ende zu Ende in Ordnung")
