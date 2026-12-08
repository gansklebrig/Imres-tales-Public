#!/usr/bin/env python3
"""Steht die Bedienung über 1 s, schreibt das Pult die Ursache ins Hänger-Protokoll (seit 1.22): welches Skript, welche
Funktion, wie lange – aus Chromiums „Long Animation Frames“. Anlass: Dauertest 7.12.2026, 5–6 s Stillstand bei fast
leerem Prozessor, ohne Hinweis, woran es lag. Echte Klangwelten-Seite mit zyn.js und der Brücke im Testmodus.
Übersprungen ohne Playwright/Chrome."""
import importlib.util
import os
import sys
import tempfile
import threading
import time

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Ursachen-Test übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
tmp = tempfile.mkdtemp(prefix="imres-ursache-")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
os.environ["IMRES_SPRACHE"] = os.path.join(tmp, "sprache.json")
sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_ursache", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


INIT = ("(function(){const ES=window.EventSource;window.__esListe=[];window.EventSource=function(u,o){const es=new ES(u,o);window.__esListe.push(es);return es;};"
        "window.EventSource.prototype=ES.prototype;})();"
        "try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zyn-modus','welten');localStorage.setItem('imres-zyn-pult','0');"
        "localStorage.setItem('imres-zp-ruhe','0');localStorage.setItem('imres-welten-tour','1')}catch(e){};window.__hgSofort=true;")
with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – übersprungen: %s)" % str(e)[:100])
        sys.exit(0)
    s = br.new_page(viewport={"width": 800, "height": 480})
    s.add_init_script(INIT)
    s.goto(basis + "/ambient.html?zyn=1")
    s.wait_for_timeout(3000)
    if not s.evaluate("PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')"):
        print("  (dieser Chrome kennt keine Long Animation Frames – übersprungen)")
        sys.exit(0)
    # eine Funktion aus einer eigenen Skript-Datei blockiert 1,2 s
    s.route("**/testlast.js", lambda r: r.fulfill(content_type="application/javascript",
            body="function schwereArbeitImTest(){ const ab = performance.now(); while (performance.now() - ab < 1200) {} }\nsetTimeout(schwereArbeitImTest, 50);\n"))
    s.add_script_tag(url=basis + "/testlast.js")
    gefunden = None
    ende = time.time() + 15
    while time.time() < ende and not gefunden:
        time.sleep(0.5)
        gefunden = next((e for e in B.haenger_stand()["alle"] if "Ursache" in (e.get("info") or "")), None)
    pruefe(gefunden is not None, "Stillstand über 1 s: Ursache im Hänger-Protokoll (%s)" % (gefunden or {}).get("info"))
    if gefunden:
        i = gefunden["info"]
        pruefe("schwereArbeitImTest" in i or "testlast.js" in i, "nennt Funktion oder Skript")
        pruefe(gefunden.get("ms") and gefunden["ms"] >= 1000, "mit Dauer (%s ms)" % gefunden.get("ms"))
        pruefe(gefunden.get("art") == "info", "zählt nicht doppelt als Ruckler (art info)")
    # Stillstand im Ereignis-Empfang (Taste von der Brücke): das Ereignis steht dabei (Dauertest 8.12.2026: 2× fast 2 s in
    # „EventSource.onmessage“, ohne dass man wusste, welche Taste) – die Last hängt die Seite hier selbst an den Empfang
    s.evaluate("""() => { window.__esListe.forEach(es => es.addEventListener('message', m => {
        if (m.data.includes('TESTLAST')) { const a = performance.now(); while (performance.now() - a < 1200) {} } })); }""")
    vorher_ev = len([e for e in B.haenger_stand()["alle"] if "Ereignis:" in (e.get("info") or "")])
    B.senden({"typ": "taste", "name": "TESTLAST", "art": "kurz"})
    ev = None
    ende = time.time() + 12
    while time.time() < ende and not ev:
        time.sleep(0.5)
        ev = [e for e in B.haenger_stand()["alle"] if "Ereignis:" in (e.get("info") or "")][vorher_ev:]
    pruefe(bool(ev) and "Ereignis: taste TESTLAST kurz" in ev[0]["info"], "Stillstand beim Empfang nennt das Ereignis (%s)" % (ev[0]["info"] if ev else None))
    # kurze Last (300 ms) wird nicht gemeldet
    vorher = len([e for e in B.haenger_stand()["alle"] if "Ursache" in (e.get("info") or "")])
    s.evaluate("() => { const ab = performance.now(); while (performance.now() - ab < 300) {} }")
    s.wait_for_timeout(6500)
    nachher = len([e for e in B.haenger_stand()["alle"] if "Ursache" in (e.get("info") or "")])
    pruefe(nachher == vorher, "kurze Last unter 1 s: keine Ursachen-Meldung")
    br.close()
srv.shutdown()
if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Ursache von Stillständen in Ordnung")
