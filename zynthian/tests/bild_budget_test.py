#!/usr/bin/env python3
"""Budget-Test fürs Bühnenbild (Ruhebild und Bild hinter dem Pult): die echte Seite (index.html + lautenwerk.js aus dem
Repo-Wurzelordner) im echten Chrome, 800 × 480, mit der Brücke im Testmodus. Läuft nur, wenn Playwright, ein Chrome und
die Seite da sind – sonst wird er übersprungen (in der GitHub-Action holt pruefen.sh Playwright, die Seite liegt dort mit im
Checkout).

Anlass (Barden Beats 1.15): Im Bühnenbild liefen 120–170 Animationen gleichzeitig, davon gut 120 in ausgeblendeten Kulissen
(Sterne, Glühwürmchen, Wellen …), und der Bildtakt rechnete für jede einzelne die Stile neu. Chrome brauchte am PC 60–90 %
CPU; auf dem Pi nahm das den Ton-Programmen Rechenzeit.

Geprüft wird (Zahlen aus ImresZyn._test.bildtakt(), die der Bildtakt in zyn.js bei jedem Takt mitschreibt):
  * Ruhebild mit Musik: je Takt werden höchstens BEWEGT_MAX Animationen bewegt; Unsichtbares wird nicht bewegt.
  * Paint-lastige Eigenschaften (alles außer transform und opacity: filter, box-shadow, top/left, width …) höchstens
    MALEN_MAX gleichzeitig – und nie in endlosen Schleifen (die laufen sonst ununterbrochen und malen jedes Bild neu).
  * Bilder pro Sekunde (Chrome-Spur, Display::DrawAndSwap) höchstens Bildtakt + 3.
  * Sprungfreiheit: nach einem Hänger von 1,5 s rückt eine Animation in einem Takt höchstens 250 ms vor.
  * Pult ohne Bild dahinter: das verdeckte Bühnenbild wird nicht bewegt.
  * Musik aus (Ruhebild still): fast nichts wird bewegt.
Aufruf: python3 zynthian/tests/bild_budget_test.py   (BILD_ORDNER für die Bildschirmfotos, Standard /tmp/imres-bilder)"""
import importlib.util
import json
import os
import sys
import tempfile
import threading
import shutil
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
BEWEGT_MAX = 70     # gemessen 1.15: 25–50 je Takt (vorher 145–155, davon gut 120 unsichtbar)
MALEN_MAX = 6       # kurze Lichtblitze an Laute, Schellenring … (je 0,3 s); endlose Schleifen mit filter & Co.: keine
PULT_MAX = 12       # Pult ohne Bild: nur die eigenen kleinen Anzeigen des Pults (Takt-Leuchten, EQ-Balken)
STILL_MAX = 8       # Musik aus: Rauch und Glut an Ezekiel, mehr nicht
LEICHT = {"transform", "opacity", "translate", "rotate", "scale"}

try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Budget-Test übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
if not all(os.path.exists(os.path.join(WURZEL, f)) for f in ("index.html", "lautenwerk.js")):
    print("  (Seite fehlt neben zynthian/ – Budget-Test übersprungen)")
    sys.exit(0)
BILDER = os.environ.get("BILD_ORDNER", os.path.join(tempfile.gettempdir(), "imres-bilder"))
os.makedirs(BILDER, exist_ok=True)

tmp = tempfile.mkdtemp(prefix="imres-budget-")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_budget", os.path.join(ZYN, "imres-bruecke.py"))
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


def taste(name):
    rq = urllib.request.Request(basis + "/zyn/taste", data=json.dumps({"name": name, "art": "kurz"}).encode(), headers={"Content-Type": "application/json"})
    urllib.request.urlopen(rq, timeout=5).read()


PROBEN = r"""(n) => new Promise(fertig => { const l = []; const iv = setInterval(() => {
  l.push({ st: ImresZyn._test.bildtakt(), liste: ImresZyn._test.bildtaktListe() }); if (l.length >= n) { clearInterval(iv); fertig(l); } }, 250); })"""

# Sprung nach einem Hänger: eine bewegte endlose Animation merken, 1,5 s blockieren, dann den ersten Takt danach ansehen
SPRUNG = r"""() => new Promise(fertig => {
  const l = ImresZyn._test.bildtaktListe(); const i = l.findIndex(x => x.endlos); if (i < 0) { fertig({ fehlt: true }); return; }
  const a = ImresZyn._test.bildtaktAnim(i);
  const t0 = performance.now(); while (performance.now() - t0 < 1500) {}
  /* langsame Schleifen rücken nur jeden 2./3. Takt vor: auf den ersten Takt warten, in dem sie sich bewegt */
  const vorher = a.currentTime, takt = ImresZyn._test.bildtakt().takte;
  const warte = () => { const jetzt = ImresZyn._test.bildtakt().takte;
    if (a.currentTime !== vorher || jetzt > takt + 6) fertig({ name: l[i].name, ms: a.currentTime - vorher, takte: jetzt - takt }); else setTimeout(warte, 2); };
  warte(); })"""


def bilder_je_s(seite, cdp, sek=3):
    ev, fertig = [], []
    cdp.on("Tracing.dataCollected", lambda p: ev.extend(p["value"]))
    cdp.on("Tracing.tracingComplete", lambda p: fertig.append(1))
    cdp.send("Tracing.start", {"categories": "viz", "transferMode": "ReportEvents"})
    seite.wait_for_timeout(sek * 1000)
    cdp.send("Tracing.end")
    for _ in range(100):
        if fertig:
            break
        seite.wait_for_timeout(100)
    return sum(1 for e in ev if e.get("name") == "Display::DrawAndSwap") / sek


def oeffnen(br, init):
    ctx = br.new_context(viewport={"width": 800, "height": 480})
    s = ctx.new_page()
    js = []
    s.on("pageerror", lambda e: js.append(str(e)))
    s.add_init_script("try { sessionStorage.setItem('imres-logo', '1'); localStorage.setItem('imres-zp-tour-buehne', '1'); localStorage.setItem('imres-zp-sicher-stand', '1');"
                      "localStorage.setItem('imres-zyn-pult', '1'); localStorage.setItem('imres-lw-modus', 'einfach'); localStorage.setItem('imres-zyn-modus', 'buehne');"
                      "localStorage.setItem('imres-zp-ruhe', '0'); localStorage.setItem('imres-zp-bildtakt', '15'); %s } catch (_) {}" % init)
    s.goto(basis + "/zyn/start")
    s.wait_for_function("() => window.ImresZyn && ImresZyn._test && document.querySelector('.lw-buehne')", timeout=40000)
    s.wait_for_timeout(2500)
    return ctx, s, js


def auswerten(proben):
    bewegt = max(p["st"]["bewegt"] for p in proben)
    malen = []
    for p in proben:
        for a in p["liste"]:
            schwer = [x for x in a["props"] if x not in LEICHT and not x.startswith("--")]
            if schwer:
                malen.append((a["name"], a["ziel"], tuple(schwer), a["endlos"]))
    return bewegt, malen


with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – Budget-Test übersprungen: %s)" % str(e)[:120])
        sys.exit(0)

    # 1. Ruhebild mit Musik
    ctx, s, js = oeffnen(br, "")
    taste("PLAY")
    s.wait_for_timeout(4000)
    s.evaluate("() => ImresZyn._test.ruhe()")
    s.wait_for_timeout(2500)
    spielt = s.evaluate("() => { const b = document.querySelector('.lw-buehne'); return !!(b && b.classList.contains('spielt')); }")
    pruefe(spielt, "Ruhebild: die Band spielt (Bühne hat „spielt“)")
    proben = s.evaluate(PROBEN, 12)
    bewegt, malen = auswerten(proben)
    st = proben[-1]["st"]
    pruefe(0 < bewegt <= BEWEGT_MAX, "Ruhebild mit Musik: höchstens %d Animationen je Takt bewegt (%d; unsichtbar und stehend: %d, insgesamt im Takt: %d)"
           % (BEWEGT_MAX, bewegt, st["unsichtbar"], st["gesteuert"]))
    pruefe(st["unsichtbar"] >= 60, "Ausgeblendete Kulissen werden nicht bewegt (%d stehen still)" % st["unsichtbar"])
    gleichzeitig = max(sum(1 for a in p["liste"] if any(x not in LEICHT and not x.startswith("--") for x in a["props"])) for p in proben)
    pruefe(gleichzeitig <= MALEN_MAX, "Paint-lastige Eigenschaften höchstens %d gleichzeitig (%d: %s)" % (MALEN_MAX, gleichzeitig, sorted(set(m[:3] for m in malen))[:4]))
    endlos = sorted(set(m[:3] for m in malen if m[3]))
    pruefe(not endlos, "keine endlose Schleife mit Paint-lastigen Eigenschaften %s" % (endlos[:3] or ""))
    cdp = ctx.new_cdp_session(s)
    fps = bilder_je_s(s, cdp)
    pruefe(fps <= 15 + 3, "Bilder pro Sekunde im Ruhebild höchstens Bildtakt + 3 (%.1f bei 15)" % fps)
    s.screenshot(path=os.path.join(BILDER, "budget-1-ruhebild-musik.png"))
    for _ in range(10):      # gerade keine endlose Schleife im Takt (alle langsamen pausieren in diesem Takt)? kurz warten
        sprung = s.evaluate(SPRUNG)
        if not sprung.get("fehlt"):
            break
        s.wait_for_timeout(150)
    pruefe(not sprung.get("fehlt") and 0 < sprung["ms"] <= 251, "Sprungfreiheit: nach 1,5 s Hänger rückt %s in einem Schritt %s ms vor (höchstens 250)"
           % (sprung.get("name"), round(sprung.get("ms", -1))))

    # 2. Pult ohne Bild dahinter: das verdeckte Bühnenbild bleibt stehen
    taste("BACK")
    s.wait_for_timeout(2500)
    proben = s.evaluate(PROBEN, 6)
    bewegt, _ = auswerten(proben)
    endlos_buehne = sorted({a["name"] + "@" + a["ziel"] for p in proben for a in p["liste"] if a["endlos"] and a["buehne"]})
    pruefe(bewegt <= PULT_MAX, "Pult (Bühnenbild verdeckt): höchstens %d Animationen je Takt bewegt (%d)" % (PULT_MAX, bewegt))
    pruefe(not endlos_buehne, "… keine endlose Schleife des verdeckten Bühnenbilds wird bewegt %s" % (endlos_buehne[:4] or ""))

    # 3. Musik aus, Ruhebild
    taste("PLAY")
    s.wait_for_timeout(3500)
    s.evaluate("() => ImresZyn._test.ruhe()")
    s.wait_for_timeout(2500)
    proben = s.evaluate(PROBEN, 6)
    bewegt, _ = auswerten(proben)
    pruefe(bewegt <= STILL_MAX, "Ruhebild ohne Musik: höchstens %d Animationen je Takt bewegt (%d)" % (STILL_MAX, bewegt))
    s.screenshot(path=os.path.join(BILDER, "budget-2-ruhebild-still.png"))
    pruefe(not js, "keine JavaScript-Fehler %s" % (js[:2] or ""))
    ctx.close()
    br.close()
srv.shutdown()
shutil.rmtree(tmp, ignore_errors=True)
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Budget: alles grün.")
