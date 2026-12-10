#!/usr/bin/env python3
"""Hotkeys gelten auch in Menüs (seit 1.13): zyn.js im echten Chrome (Playwright, 800 × 480) mit der echten Brücke im Testmodus.
Die nachgestellte Seite hat eine kleine Bühne (window.ImresPult mit drei Stimmungen), damit Kacheln, PLAY und Regler etwas
bewirken, das man nachprüfen kann. Läuft nur, wenn Playwright und ein Chrome da sind – sonst übersprungen.
Geprüft wird:
  * Menü offen: Kachel F1, PLAY und Regler 3 wirken wie auf der Seite darunter – das Menü bleibt offen, das Tasten-Echo zeigt es.
  * Pfeile, Regler 1, SEL und BACK bedienen das Menü; Regler 1 drücken = SEL.
  * MENU kurz öffnet/schließt, MENU lang öffnet (auch aus dem Menü heraus) wie bisher.
  * Fenster-Tasten (CTRL = Mischpult, ZS3 = Spuren) tun im Menü nichts.
  * LEDs im Menü: Menü-Tasten in Menü-Farben, Kacheln und PLAY wie auf der Seite, Fenster-Tasten glimmen.
  * Zufallstest: tausende zufällige Tasten und Drehungen (Pult und Beat-Builder) – kein JavaScript-Fehler, keine Sackgasse.
Bildschirmfotos in BILD_ORDNER (Standard: /tmp/imres-bilder). Aufruf: python3 zynthian/tests/menue_test.py"""
import importlib.util
import json
import os
import random
import shutil
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Menü-Test übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
BILDER = os.environ.get("BILD_ORDNER", os.path.join(tempfile.gettempdir(), "imres-bilder"))
ZUFALL_N = int(os.environ.get("ZUFALL_N", "3000"))
LESBAR = None
if os.environ.get("IMRES_LESBAR"):                 # IMRES_LESBAR=bericht.json: jedes Bild auf Lesbarkeit prüfen
    sys.path.insert(0, HIER)
    import lesbar_web  # noqa: E402
    LESBAR = lesbar_web.Sammler()
os.makedirs(BILDER, exist_ok=True)
tmp = tempfile.mkdtemp(prefix="imres-menue-")
seite = os.path.join(tmp, "seite")
os.makedirs(seite)
# kleine Bühne: drei Stimmungen, PLAY-Knopf, alle Klicks und Regler landen in window.__log
BUEHNE = """<!doctype html><html><head><meta charset='utf-8'><title>Bühne</title><script>
window.__log = [];
window.ImresPult = {
  zustand: { laeuft: false, stimmung: 'a', kulisse: 'keine', master: 8, kulisseVol: 5, intensitaet: 5, spannung: 0, tempo: 100, stimmungen: ['a','b','c'], kulissen: [] },
  listen: () => ({ st: ['a','b','c'], kul: [], fx: [], namen: { st: { a: '🎵 Eins', b: '🎵 Zwei', c: '🎵 Drei' }, kul: {}, fx: {} } }),
  abendSets: () => [], momente: () => [], uebergang: () => 2
};
document.addEventListener('click', e => { const t = e.target; if (!t.closest || !t.closest('#lautenwerk')) return;
  if (t.dataset.vorlage) window.__log.push('stimmung:' + t.dataset.vorlage);
  else if (t.classList.contains('lw-play')) { window.__log.push('play'); window.ImresPult.zustand.laeuft = !window.ImresPult.zustand.laeuft; }
  else if (t.dataset.aktion) window.__log.push('aktion:' + t.dataset.aktion); }, true);
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.feld) { window.__log.push('regler:' + t.dataset.feld + '=' + t.value); if (t.dataset.feld === 'kulvol') window.ImresPult.zustand.kulisseVol = +t.value; } }, true);
</script></head><body style='background:#0b0908'><div id='lautenwerk'><button class='lw-play' type='button'>▶</button></div></body></html>"""
WELTEN = """<!doctype html><html><head><meta charset='utf-8'><title>Klangwelten</title></head><body style='background:#0b0908'>
<section class='weltgruppe'><h3>Wälder</h3><button class='welt' data-welt='wald' type='button'><span class='sym'>🌲</span><span class='nm'>Wald</span></button>
<button class='welt' data-welt='moor' type='button'><span class='sym'>🌫</span><span class='nm'>Moor</span></button></section>
<button id='spielen' type='button'>▶</button><button id='aus-alles' type='button'>✕</button>
<input id='gesamt' type='range' min='0' max='100' value='70'><input id='ger-laut' type='range' min='0' max='150' value='100'>
<div id='lautenwerk'></div></body></html>"""
for name, inhalt in (("buehne.html", BUEHNE), ("index.html", BUEHNE), ("ambient.html", WELTEN)):   # Moduswechsel im Zufallstest landen hier
    with open(os.path.join(seite, name), "w", encoding="utf-8") as f:
        f.write(inhalt)
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
sys.argv = ["imres-bruecke.py", "--seite", seite, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_menue", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
B.aufnahme_schalten = lambda an, sp=False: {"ok": True, "an": bool(an), "datei": "", "ziel": "Test"}
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def hw(name, art):
    rq = urllib.request.Request(basis + "/zyn/hw", data=json.dumps({"typ": "taste", "name": name, "art": art}).encode(),
                                headers={"Content-Type": "application/json"})
    urllib.request.urlopen(rq, timeout=5).read()


def drehen(nr, schritte):
    rq = urllib.request.Request(basis + "/zyn/hw", data=json.dumps({"typ": "dreh", "nr": nr, "d": schritte}).encode(),
                                headers={"Content-Type": "application/json"})
    urllib.request.urlopen(rq, timeout=5).read()


def tippen(name, halten=0.0):
    hw(name, "druck")
    if halten:
        time.sleep(halten)
    hw(name, "lang" if halten >= 2 else "kurz")
    hw(name, "los")


INIT = ("try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zp-tour-buehne','1');localStorage.setItem('imres-zp-ruhe','0');"
        "localStorage.setItem('imres-zyn-pult','%s');localStorage.setItem('imres-zp-seite-buehne','stimmung')}catch(e){}")

with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – Menü-Test übersprungen: %s)" % str(e)[:120])
        sys.exit(0)
    s = br.new_page(viewport={"width": 800, "height": 480})
    fehler_js = []
    s.on("pageerror", lambda e: fehler_js.append(str(e)))
    leds = []
    s.on("request", lambda r: leds.append(r.post_data) if r.url.endswith("/zyn/leds") and r.method == "POST" else None)
    s.add_init_script(INIT % "1")
    s.goto(basis + "/buehne.html?zyn=1")
    s.wait_for_timeout(3500)
    # dreht die Brücke Regler über /zyn/hw? (sonst direkt über die Seite)
    def dreh(nr, d):
        s.evaluate("([n, d]) => window.ImresZyn.dreh(n, d)", [nr, d])

    log = lambda: s.evaluate("() => window.__log.slice()")
    menue_offen = lambda: s.locator(".zyn-menue").count() > 0
    pruefe(not fehler_js, "keine JavaScript-Fehler beim Start %s" % (fehler_js[:2] or ""))
    pruefe(s.evaluate("() => document.querySelectorAll('.zp [data-zp-k], .zp .zp-k').length") > 0, "Pult mit Kacheln (Stimmungen der kleinen Bühne)")

    # ---- Menü auf: Hotkeys der Seite wirken weiter ----
    tippen("MENU")
    s.wait_for_timeout(400)
    pruefe(menue_offen(), "MENU kurz öffnet das Menü")
    pruefe(s.locator(".zyn-menue .kbd").count() == 0, "keine F-Tasten-Kürzel mehr im Menü")
    fokus0 = s.evaluate("() => (document.querySelector('.zyn-menue .zyn-fokus') || {}).dataset?.zm")
    s.evaluate("() => { window.__log.length = 0; }")
    tippen("F1")
    s.wait_for_timeout(300)
    pruefe("stimmung:a" in log(), "Menü offen: F1 löst Kachel 1 der Seite aus (%s)" % log())
    pruefe(menue_offen(), "… und das Menü bleibt offen")
    echo = s.evaluate("() => { const e = document.querySelector('.zyn-echo'); return e && e.classList.contains('an') ? e.textContent : ''; }")
    pruefe("F1" in echo and "Eins" in echo, "Tasten-Echo zeigt, was F1 ausgelöst hat: „%s“" % echo)
    farbe = s.evaluate("() => getComputedStyle(document.querySelector('.zyn-echo')).borderTopColor")
    s.screenshot(path=os.path.join(BILDER, "11-menue-f1-echo.png"))
    pruefe(farbe and "rgb(" in farbe and (lambda r, g, b: not (b > r and b > g))(*[int(x) for x in farbe[4:-1].split(",")[:3]]), "Echo-Rahmen in Tastenfarbe ohne Blau (%s)" % farbe)
    hw("ALT", "druck")
    tippen("F1")
    hw("ALT", "los")
    s.wait_for_timeout(250)
    pruefe(menue_offen(), "ALT + F1 (leere Kachel) lässt das Menü offen")
    s.evaluate("() => { window.__log.length = 0; }")
    tippen("PLAY")
    s.wait_for_timeout(300)
    pruefe("play" in log(), "Menü offen: PLAY startet die Musik")
    pruefe(menue_offen(), "… Menü bleibt offen")
    s.evaluate("() => { window.__log.length = 0; }")
    vor = s.evaluate("() => window.ImresPult.zustand.kulisseVol")
    drehen(2, 3)
    s.wait_for_timeout(500)
    l = log()
    pruefe(any(x.startswith("regler:kulvol=") for x in l), "Menü offen: Regler 3 stellt den Hintergrund wie auf der Seite (%s)" % l)
    pruefe(s.evaluate("() => window.ImresPult.zustand.kulisseVol") != vor, "… Wert hat sich geändert (%s → %s)" % (vor, s.evaluate("() => window.ImresPult.zustand.kulisseVol")))
    fokus1 = s.evaluate("() => (document.querySelector('.zyn-menue .zyn-fokus') || {}).dataset?.zm")
    pruefe(fokus1 == fokus0, "… und blättert NICHT im Menü (%s)" % fokus1)
    s.screenshot(path=os.path.join(BILDER, "12-menue-regler3-echo.png"))

    # ---- Fenster-Tasten tun im Menü nichts ----
    tippen("CTRL")
    tippen("ZS3")
    s.wait_for_timeout(300)
    pruefe(menue_offen(), "CTRL (Mischpult) und ZS3 (Spuren) lassen das Menü offen")

    # ---- REC im Menü: ADMIN + REC 5 s wie überall, Fortschritt im Echo ----
    auf = []
    s.on("request", lambda r: auf.append(r.post_data) if r.url.endswith("/zyn/aufnahme") and r.method == "POST" else None)
    tippen("REC")
    s.wait_for_timeout(300)
    pruefe(not auf and menue_offen(), "Menü offen: REC kurz startet keine Aufnahme")
    hw("REC", "druck")                        # REC allein 5,5 s: nie eine Aufnahme
    time.sleep(5.5)
    hw("REC", "lang")
    hw("REC", "los")
    s.wait_for_timeout(500)
    pruefe(not auf and menue_offen(), "REC allein 5,5 s gehalten: keine Aufnahme (nur ADMIN + REC)")
    hw("REC", "druck")
    hw("MENU", "druck")                       # ADMIN dazu (seit 1.18: Aufnahme nur mit ADMIN + REC)
    time.sleep(2.0)
    echo = s.evaluate("() => { const e = document.querySelector('.zyn-echo'); return e && e.classList.contains('an') ? e.textContent : ''; }")
    s.screenshot(path=os.path.join(BILDER, "14-menue-rec-halten.png"))
    pruefe(echo.startswith("REC") and "halten" in echo, "REC halten im Menü: Fortschritt im Echo („%s“)" % echo)
    time.sleep(3.4)
    hw("REC", "lang")
    hw("MENU", "los")
    hw("REC", "los")
    s.wait_for_timeout(800)
    pruefe(len(auf) == 1 and menue_offen(), "ADMIN + REC 5 s gehalten im Menü: genau eine Aufnahme, Menü bleibt offen")

    # ---- LEDs im Menü ----
    s.wait_for_timeout(900)
    f = json.loads(leds[-1])["farben"] if leds else {}
    pruefe(f.get("SEL") == "#fff0c0" and f.get("BACK") == "#ff5a18" and f.get("UP") == "#c88a20", "LEDs: SEL warmweiß, BACK kupfer, Pfeile gold")
    pruefe(f.get("CTRL") == "#1e0f04" and f.get("ZS3") == "#1e0f04", "LEDs: Fenster-Tasten glimmen nur (CTRL %s, ZS3 %s)" % (f.get("CTRL"), f.get("ZS3")))
    pruefe(f.get("PLAY") not in (None, "#1e0f04", "#000000") and f.get("F1") not in (None, "#1e0f04", "#000000"), "LEDs: PLAY und F1 leuchten wie auf der Seite (%s, %s)" % (f.get("PLAY"), f.get("F1")))
    pruefe(f.get("F4") == "#000000", "LEDs: leere Kachel F4 aus")
    blau = [k for k, v in f.items() if int(v[5:7], 16) > int(v[1:3], 16) + 20 and int(v[5:7], 16) > int(v[3:5], 16) + 20]
    pruefe(not blau, "LEDs: kein Blau %s" % blau)

    # ---- Menü bedienen: Pfeile, Regler 1, SEL, BACK ----
    tippen("DOWN")
    s.wait_for_timeout(150)
    f2 = s.evaluate("() => (document.querySelector('.zyn-menue .zyn-fokus') || {}).dataset?.zm")
    pruefe(f2 and f2 != fokus0, "▼ bewegt die Auswahl im Menü (%s → %s)" % (fokus0, f2))
    tippen("UP")
    dreh(0, 1)
    s.wait_for_timeout(150)
    f3 = s.evaluate("() => (document.querySelector('.zyn-menue .zyn-fokus') || {}).dataset?.zm")
    pruefe(f3 == f2, "Regler 1 blättert im Menü (%s)" % f3)
    dreh(0, -1)
    s.wait_for_timeout(100)
    pruefe(s.evaluate("() => (document.querySelector('.zyn-menue .zyn-fokus') || {}).dataset?.zm") == "modus", "Auswahl auf „Modus“")
    tippen("SEL")
    s.wait_for_timeout(300)
    pruefe("Modus" in (s.inner_text(".zyn-menue h3") if menue_offen() else ""), "SEL öffnet die Unterliste „Modus“")
    s.evaluate("() => { window.__log.length = 0; }")
    tippen("F2")
    s.wait_for_timeout(300)
    pruefe(menue_offen() and "Modus" in s.inner_text(".zyn-menue h3") and "stimmung:b" in log(), "Unterliste „Modus“: F2 wechselt NICHT den Modus, sondern spielt Kachel 2")
    tippen("BACK")
    s.wait_for_timeout(250)
    pruefe(not menue_offen(), "BACK schließt")
    tippen("MENU")
    s.wait_for_timeout(250)
    hw("DREH1", "druck")
    hw("DREH1", "kurz")
    hw("DREH1", "los")
    s.wait_for_timeout(300)
    pruefe(menue_offen() and "Modus" in s.inner_text(".zyn-menue h3"), "Regler 1 drücken = SEL")
    tippen("MENU")
    s.wait_for_timeout(250)
    pruefe(not menue_offen(), "MENU kurz schließt")
    tippen("MENU", 2.2)
    s.wait_for_timeout(300)
    pruefe(menue_offen(), "MENU lang öffnet das Menü (wie bisher)")
    tippen("MENU", 2.2)
    s.wait_for_timeout(300)
    pruefe(menue_offen(), "MENU lang im Menü: Menü bleibt (wie bisher)")
    tippen("MENU")
    s.wait_for_timeout(250)
    tippen("CTRL")
    s.wait_for_timeout(400)
    pruefe(s.locator(".zp-mf").count() > 0, "ohne Menü öffnet CTRL das Mischpult (Gegenprobe)")
    tippen("CTRL")
    s.wait_for_timeout(300)

    # ---- MIDI-Weg: nur Regler 1 gehört ihm ----
    s.evaluate("() => { window.__log.length = 0; }")
    s.click(".zgl [data-zgl='takt']")
    s.wait_for_timeout(1200)
    if s.locator(".zgs-mw.an").count():
        drehen(2, 2)
        tippen("PLAY")
        s.wait_for_timeout(500)
        l = log()
        pruefe("play" in l and any(x.startswith("regler:kulvol=") for x in l), "MIDI-Weg offen: PLAY und Regler 3 wirken auf der Seite")
        tippen("BACK")
        s.wait_for_timeout(300)
    pruefe(not fehler_js, "keine JavaScript-Fehler %s" % (fehler_js[:2] or ""))

    # ---- Zufallstest: Pult (1) und Beat-Builder (0) ----
    TASTEN = ["MENU", "MIXER", "CTRL", "ZS3", "ALT", "TEMPO", "PAD", "F1", "F2", "F3", "F4", "REC", "STOP", "PLAY", "BACK", "UP", "SEL", "LEFT", "DOWN", "RIGHT",
              "DREH1", "DREH2", "DREH3", "DREH4"]
    B.dauertest_laeuft = lambda: True        # wie im Dauertest: nichts schalten, was über die Bühne hinausgeht
    rnd = random.Random(int(os.environ.get("ZUFALL_SAAT", "13")))
    for pult in ("1", "0"):
        ctx = br.new_context(viewport={"width": 800, "height": 480})
        z = ctx.new_page()
        zf = []
        z.on("pageerror", lambda e: zf.append(str(e)))
        z.add_init_script(INIT % pult)
        z.goto(basis + "/buehne.html?zyn=1")
        z.wait_for_timeout(2500)
        neu_geladen = 0
        gesendet = 0
        while gesendet < ZUFALL_N:
            folge = []
            for _ in range(100):
                if rnd.random() < 0.25:
                    folge.append(["D", rnd.randrange(4), rnd.choice([-3, -1, 1, 2])])
                else:
                    t = rnd.choice(TASTEN)
                    if t == "BACK" and rnd.random() < 0.6:
                        t = rnd.choice(TASTEN)
                    folge.append(["T", t, rnd.choice(["kurz", "kurz", "kurz", "lang"])])
            try:
                # jede Ausnahme in taste()/dreh() fangen UND melden (bis 1.24 verschluckte der Test sie mit dem Neuladen)
                zf.extend(z.evaluate("""(f) => { const Z = window.ImresZyn, aus = []; for (const [a, x, y] of f) { try {
                    if (a === 'D') Z.dreh(x, y); else { Z.taste(x, 'druck'); Z.taste(x, y); Z.taste(x, 'los'); } }
                    catch (e) { aus.push(a + ' ' + x + ' ' + y + ': ' + (e && e.stack ? String(e.stack).split('\\n').slice(0, 2).join(' | ') : e)); } } return aus; }""", folge))
            except Exception:
                pass                       # Seite lädt gerade neu (Moduswechsel) – das ist erlaubt
            gesendet += len(folge)
            z.wait_for_timeout(30)
            if LESBAR is not None:
                try:
                    zst = z.evaluate("() => [document.querySelector('.zyn-menue') ? 'Menü' : '', "
                                     "document.querySelector('.zgs.an') ? 'Fenster' : '', document.title].filter(Boolean).join(' · ')")
                except Exception:
                    zst = ""
                LESBAR.pruefen(z, ("Pult" if pult == "1" else "Beat-Builder") + " " + zst, os.environ.get("IMRES_LESBAR_BILDER"))
            try:
                da = z.evaluate("() => !!(window.ImresZyn && window.ImresZyn.taste)")
            except Exception:
                da = False
            if not da:
                neu_geladen += 1
                z.wait_for_timeout(500)
                z.goto(basis + "/buehne.html?zyn=1")
                z.wait_for_timeout(1500)
        # keine Sackgasse: fünfmal BACK, dann ist nichts mehr offen; MENU öffnet wieder
        for _ in range(4):                 # lädt die Seite gerade neu (Moduswechsel), erst warten
            z.wait_for_timeout(800)
            try:
                if z.evaluate("() => !!(window.ImresZyn && window.ImresZyn.taste)"):
                    break
            except Exception:
                pass
            z.goto(basis + "/buehne.html?zyn=1")
            z.wait_for_timeout(1500)
        try:
            z.evaluate("() => { const Z = window.ImresZyn; Z.taste('ALT', 'los'); for (let i = 0; i < 6; i++) { Z.taste('BACK', 'druck'); Z.taste('BACK', 'kurz'); Z.taste('BACK', 'los'); } }")
            z.wait_for_timeout(300)
            leer = z.evaluate("() => !document.querySelector('.zyn-menue') && !document.querySelector('.zgs.an')")
            z.evaluate("() => { const Z = window.ImresZyn; Z.taste('MENU', 'druck'); Z.taste('MENU', 'kurz'); Z.taste('MENU', 'los'); }")
            z.wait_for_timeout(300)
            wieder = z.evaluate("() => !!document.querySelector('.zyn-menue')")
        except Exception as e:
            leer, wieder = False, False
            zf.append("Ende: " + str(e)[:100])
        name = "Pult" if pult == "1" else "Beat-Builder"
        z.screenshot(path=os.path.join(BILDER, "13-zufall-%s.png" % ("pult" if pult == "1" else "beat")))
        pruefe(not zf, "Zufallstest %s: %d Eingaben ohne JavaScript-Fehler (%d× neu geladen) %s" % (name, gesendet, neu_geladen, zf[:2] or ""))
        pruefe(leer and wieder, "Zufallstest %s: keine Sackgasse (BACK schließt alles, MENU öffnet wieder)" % name)
        ctx.close()
    br.close()
srv.shutdown()
shutil.rmtree(tmp, ignore_errors=True)
if LESBAR is not None:
    print("Lesbarkeit: %d Stellen → %s" % (len(LESBAR.bericht(os.environ["IMRES_LESBAR"])), os.environ["IMRES_LESBAR"]))
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Menü-Test: alles grün. Bilder:", BILDER)
