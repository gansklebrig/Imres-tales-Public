#!/usr/bin/env python3
"""Oberfläche ohne Bildschirm: zyn.js im echten Chrome (Playwright, 800 × 480) mit der echten Brücke im Testmodus
(nachgestellte Seite, Tasten über /zyn/hw wie vom Tasten-Helfer). Läuft nur, wenn Playwright und ein Chrome da sind –
sonst wird er übersprungen (in der GitHub-Action z. B.). Bildschirmfotos landen in BILD_ORDNER (Standard: /tmp/imres-bilder).
Geprüft wird:
  * „Was spielt gerade“-Leiste oben (52 px) mit Takt, Handpan → Streichfett, Ton, Last, Schloss.
  * MIDI-Weg als SVG; ein Tipp/SEL ändert nur das betroffene Teil (die übrigen Knoten bleiben dieselben – flüssig).
  * Bühnen-Check: Urteil, 9 Punkte, „Was tun“; PLAY startet nochmal.
  * ALT + TEMPO schaltet die Takt-Quelle nicht um.
  * REC: 1 s halten und loslassen startet keine Aufnahme, 5 s halten schon (genau eine Anfrage an /zyn/aufnahme).
  * Auftritts-Modus: MENU zeigt ganz oben „ausschalten“.
Aufruf: python3 zynthian/tests/bild_test.py"""
import importlib.util
import json
import os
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
    print("  (Playwright fehlt – Oberflächentest übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
BILDER = os.environ.get("BILD_ORDNER", os.path.join(tempfile.gettempdir(), "imres-bilder"))
os.makedirs(BILDER, exist_ok=True)
tmp = tempfile.mkdtemp(prefix="imres-bild-")
seite = os.path.join(tmp, "seite")
os.makedirs(seite)
with open(os.path.join(seite, "buehne.html"), "w", encoding="utf-8") as f:
    f.write("<!doctype html><html><head><meta charset='utf-8'><title>Bühne</title></head><body style='background:#0b0908'>"
            "<div id='lautenwerk'></div></body></html>")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
sys.argv = ["imres-bruecke.py", "--seite", seite, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_bild", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.aufnahme_schalten = lambda an, sp=False: {"ok": True, "an": bool(an), "datei": "", "ziel": "Test"}   # kein jack_capture im Test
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


def tippen(name, halten=0.0):
    hw(name, "druck")
    time.sleep(halten)
    hw(name, "lang" if halten >= 2 else "kurz")
    hw(name, "los")


with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – Oberflächentest übersprungen: %s)" % str(e)[:120])
        sys.exit(0)
    s = br.new_page(viewport={"width": 800, "height": 480})
    fehler_js = []
    s.on("pageerror", lambda e: fehler_js.append(str(e)))
    auf = []
    s.on("request", lambda r: auf.append(r.post_data) if r.url.endswith("/zyn/aufnahme") and r.method == "POST" else None)
    s.add_init_script("try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zp-tour-buehne','1');localStorage.setItem('imres-zp-ruhe','0')}catch(e){}")
    s.goto(basis + "/buehne.html?zyn=1")
    s.wait_for_timeout(3500)
    s.click("[data-zp-tab='stimmung']")          # die nachgestellte Seite hat keine Bühne – auf die Seite „Stimmung“
    s.wait_for_timeout(400)
    pruefe(not fehler_js, "keine JavaScript-Fehler beim Start %s" % (fehler_js[:2] or ""))
    s.screenshot(path=os.path.join(BILDER, "01-pult-mit-leiste.png"))
    leiste = s.locator(".zgl")
    pruefe(leiste.is_visible() and abs(leiste.bounding_box()["height"] - 52) < 1, "Leiste oben sichtbar, 52 px hoch")
    felder = s.eval_on_selector_all(".zgl [data-zgl]", "l => l.map(e => e.dataset.zgl)")
    pruefe(all(k in felder for k in ("start", "tempo", "takt", "midi", "ton", "last", "schloss")), "Leiste: %s" % " · ".join(felder))
    farbe = s.eval_on_selector(".zgl", "e => getComputedStyle(e).backgroundColor")
    pruefe("rgb(11, 9, 8)" in farbe, "Leiste in Glut-Farben (kein Blau)")

    # MIDI-Weg
    s.click(".zgl [data-zgl='takt']")
    s.wait_for_timeout(1500)
    pruefe(s.locator(".zgs-mw.an").is_visible() and s.locator(".zgs-mw svg [data-mw]").count() >= 8, "Tipp auf Takt öffnet den MIDI-Weg (SVG)")
    s.screenshot(path=os.path.join(BILDER, "02-midi-weg.png"))
    s.evaluate("() => { window.__mwAlt = [...document.querySelectorAll('.zgs-mw svg > *')]; }")
    modus0 = B.zg_mw.takt()["modus"]
    tippen("ALT", 0)
    hw("ALT", "druck")
    tippen("TEMPO")
    hw("ALT", "los")
    s.wait_for_timeout(600)
    pruefe(B.zg_mw.takt()["modus"] == modus0, "ALT + TEMPO schaltet die Takt-Quelle NICHT um")
    s.click(".zgs-mw svg [data-mw='takt']")
    s.wait_for_timeout(900)
    pruefe(B.zg_mw.takt()["modus"] != modus0, "Tipp auf „Takt“ im MIDI-Weg schaltet um (%s → %s)" % (modus0, B.zg_mw.takt()["modus"]))
    gleich = s.evaluate("() => { const n = [...document.querySelectorAll('.zgs-mw svg > *')]; return n.filter(x => window.__mwAlt.includes(x)).length + '/' + n.length; }")
    a, n = (int(x) for x in gleich.split("/"))
    pruefe(a >= n - 4 and a > 0, "flüssig: nur geänderte Teile neu (%s Knoten unverändert)" % gleich)
    s.screenshot(path=os.path.join(BILDER, "03-midi-weg-takt-umgestellt.png"))
    s.click(".zgs-mw svg [data-mw='takt']")
    s.click(".zgs-mw svg [data-mw='takt']")
    s.wait_for_timeout(600)
    pruefe(B.zg_mw.takt()["modus"] == modus0, "drei Tipps = wieder wie vorher")
    tippen("DOWN")
    tippen("DOWN")
    s.wait_for_timeout(300)
    pruefe(s.evaluate("() => !!document.querySelector('.zgs-mw svg [stroke=\"#ffd98a\"], .zgs-mw .zgs-fuss button.sel')"), "▼ bewegt die Auswahl (goldener Rahmen)")
    tippen("BACK")
    s.wait_for_timeout(300)
    pruefe(not s.locator(".zgs-mw.an").count(), "BACK schließt den MIDI-Weg")

    # Bühnen-Check
    B.check_obj().warten_s, B.check_obj().clock_s, B.check_obj().auftritt_am_ende = 2.0, 0.5, False
    s.click(".zgl [data-zgl='schloss']")
    s.wait_for_timeout(1200)
    pruefe(s.locator(".zgs-ck.an").is_visible() and s.locator(".ck-p").count() == 9, "Tipp aufs Schloss: Bühnen-Check mit 9 Karten")
    s.screenshot(path=os.path.join(BILDER, "04-buehnen-check-laeuft.png"))
    B.check_obj().warten(20)
    s.wait_for_timeout(2500)
    titel = s.inner_text(".ck-urteil b")
    pruefe(titel in ("Bereit", "Noch nicht bereit"), "Urteil groß: „%s“" % titel)
    pruefe(len(s.inner_text(".ck-was").strip()) > 8, "„Was tun“ in einem Satz")
    s.screenshot(path=os.path.join(BILDER, "05-buehnen-check-urteil.png"))
    tippen("PLAY")
    s.wait_for_timeout(500)
    pruefe(B.check_obj().laeuft or B.check_obj().zeit, "PLAY = nochmal")
    B.check_obj().warten(20)
    tippen("BACK")

    # REC halten
    s.wait_for_timeout(400)
    auf.clear()
    hw("REC", "druck")
    time.sleep(1.0)
    s.screenshot(path=os.path.join(BILDER, "06-rec-halten.png"))
    hw("REC", "kurz")
    hw("REC", "los")
    s.wait_for_timeout(5500)
    pruefe(not auf, "REC 1 s gehalten: keine Aufnahme")
    hw("MENU", "druck")                       # ADMIN halten, dann REC (seit 1.18 nur zusammen)
    hw("REC", "druck")
    time.sleep(5.4)
    hw("REC", "lang")
    hw("REC", "los")
    hw("MENU", "los")
    s.wait_for_timeout(800)
    pruefe(len(auf) == 1 and '"an": true' in (auf[0] or "").replace('"an":true', '"an": true'), "ADMIN + REC 5 s gehalten: genau eine Aufnahme gestartet")
    pruefe(s.locator(".zyn-menue").count() == 0, "ADMIN öffnet nach ADMIN + REC kein Menü")

    # Auftritts-Modus (vorerst abgeschaltet – hier geprüft, wie er sich verhält, wenn er wieder an geht)
    B.AUFTRITT_ABGESCHALTET = False
    if B.zg_au is not None:
        B.zg_au.ABGESCHALTET = False
    B.auftritt_setzen(True)
    s.wait_for_timeout(1500)
    tippen("MENU")
    s.wait_for_timeout(500)
    erste = s.locator(".zyn-menue .reihe button").first.inner_text()
    pruefe("Auftritts-Modus ist an" in erste, "Auftritts-Modus: MENU zeigt ganz oben „ausschalten“")
    s.screenshot(path=os.path.join(BILDER, "07-menue-auftritt.png"))
    s.click(".zyn-menue [data-zm='auftrittaus']")
    s.wait_for_timeout(800)
    pruefe(not B.auftritt_an(), "… ein Tipp schaltet ihn aus")
    pruefe(not fehler_js, "keine JavaScript-Fehler %s" % (fehler_js[:2] or ""))
    br.close()
srv.shutdown()
shutil.rmtree(tmp, ignore_errors=True)
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Oberfläche: alles grün. Bilder:", BILDER)
