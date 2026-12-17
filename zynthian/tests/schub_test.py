#!/usr/bin/env python3
"""Ein großer Schub Brücken-Meldungen darf den Haupt-Faden nicht mehr am Stück blockieren (seit 1.33).

Anlass: Dauertest alles-2026-12-16_104748 (2,3 h, Barden Beats 1.31) – „Ruckler 08:35:51 ui (Bedienung stand) 2736 ms …
Ursache: EventSource.onmessage @581749 (zyn.js 2775 ms)“. Ein einziger Rückruf des Ereignis-Stroms arbeitete eine
Meldung komplett ab, samt Durchrechnen der Bühne. Jetzt reiht der Rückruf nur ein; abgearbeitet wird in Teilschritten.

Geprüft wird mit Chromiums „Long Animation Frames“ – derselben Quelle, aus der auch der Gerätebericht die Ursache nimmt:
  1. Der Rückruf „EventSource.onmessage“ selbst bleibt unter der Schwelle (er reiht nur noch ein).
  2. Keine Meldung geht verloren – alle kommen an, die Schlange läuft leer.
  3. Reglerdrehungen desselben Reglers werden zusammengefasst (zehn Schritte = ein Schritt um zehn).
  4. Abgearbeitet wird in mehreren Zügen, nicht in einem.
Der Prozessor wird dabei sechsfach gebremst (wie in den anderen Bild-Tests), damit der Rechner nicht alles wegsteckt.
Übersprungen ohne Playwright/Chrome.
"""
import importlib.util
import os
import sys
import tempfile
import threading
import time

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
SCHWELLE_MS = 50          # so lange darf ein einzelner Rückruf des Ereignis-Stroms höchstens arbeiten
SCHUB = 60                # so viele Meldungen auf einen Schlag

try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Schub-Test übersprungen)")
    sys.exit(0)

CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
tmp = tempfile.mkdtemp(prefix="imres-schub-")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
os.environ["IMRES_SPRACHE"] = os.path.join(tmp, "sprache.json")
sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_schub", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def L(k, v):
    return "localStorage.setItem('%s','%s');" % (k, v)


VOR = ("try{" + L("imres-zyn-modus", "buehne") + L("imres-zyn-pult", "1") + L("imres-lw-modus", "einfach")
       + L("imres-zp-ruhe", "0") + L("imres-zp-seite-buehne", "stimmung") + L("imres-zp-tour-buehne", "1")
       + L("imres-zp-sicher-stand", "1") + L("imres-lw-intro", "1") + L("imres-lw-rundgang", "1") + "}catch(e){}")

# zählt die Meldungen, die wirklich am Pult ankommen, und sammelt die langen Bilder
HAKEN = """() => {
  window.__an = 0; window.__L = [];
  ImresZyn._test.strom.es.addEventListener('message', m => { if (m.data.indexOf('"lebt"') < 0) window.__an++; });
  new PerformanceObserver(l => l.getEntries().forEach(e => (e.scripts || []).forEach(x =>
    window.__L.push({ms: Math.round(x.duration), inv: String(x.invoker || ''), pos: x.sourceCharPosition,
                     url: String(x.sourceURL || '').replace(/^.*\\//, '').replace(/\\?.*$/, '')})))).observe({type: 'long-animation-frame', buffered: false});
}"""

with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME \
            else pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    except Exception as e:
        print("  (kein Chrome startbar – übersprungen: %s)" % str(e)[:100])
        sys.exit(0)
    seite = br.new_page(viewport={"width": 800, "height": 480})
    seitenfehler = []
    seite.on("pageerror", lambda e: seitenfehler.append(str(e)[:160]))
    seite.add_init_script(VOR)
    seite.goto(basis + "/index.html?zyn=1#buehne")
    seite.wait_for_timeout(9000)
    if not seite.evaluate("() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')"):
        print("  (dieser Chrome kennt keine Long Animation Frames – übersprungen)")
        sys.exit(0)
    if not seite.evaluate("() => !!(window.ImresZyn && ImresZyn._test && ImresZyn._test.strom && ImresZyn._test.strom.es)"):
        print("  (Pult kam nicht hoch – übersprungen)")
        sys.exit(0)
    if not seite.evaluate("() => typeof ImresZyn._test.ereignisEinreihen === 'function'"):
        pruefe(False, "der Ereignis-Strom reiht ein, statt sofort alles zu tun (ereignisEinreihen fehlt)")
        print("FEHLER: %d" % len(fehler))
        sys.exit(1)
    pruefe(True, "der Ereignis-Strom reiht ein, statt sofort alles zu tun")
    # die Band spielt – dann ist die Bühne beschäftigt, wie im Dauertest
    B.senden({"typ": "taste", "name": "PLAY", "art": "kurz"})
    seite.wait_for_timeout(4000)
    cdp = seite.context.new_cdp_session(seite)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    seite.wait_for_timeout(1500)
    seite.evaluate(HAKEN)

    # ---- der Schub: Tasten, Regler und Zustands-Meldungen auf einen Schlag ----
    tasten = ["F1", "F2", "F3", "F4", "PAD", "TEMPO", "ZS3", "CTRL", "MIXER", "LEFT", "RIGHT", "UP", "DOWN", "SEL"]
    geschickt = 0
    for i in range(SCHUB):
        if i % 5 == 4:
            B.senden({"typ": "dreh", "nr": 1, "d": 1})
        else:
            B.senden({"typ": "taste", "name": tasten[i % len(tasten)], "art": "kurz"})
        geschickt += 1
    # warten, bis die Schlange leer ist (höchstens 30 s)
    ende = time.time() + 30
    while time.time() < ende:
        seite.wait_for_timeout(250)
        if seite.evaluate("() => ImresZyn._test.schlange.offen") == 0:
            break
    seite.wait_for_timeout(2500)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})

    stand = seite.evaluate("() => ImresZyn._test.schlange")
    lang = seite.evaluate("() => window.__L")
    angekommen = seite.evaluate("() => window.__an")
    strom = [x for x in lang if "EventSource" in x["inv"]]
    laengster = max([x["ms"] for x in strom], default=0)

    pruefe(angekommen >= geschickt, "alle %d Meldungen kamen an (%d)" % (geschickt, angekommen))
    pruefe(stand["offen"] == 0, "die Schlange läuft leer (offen: %s)" % stand["offen"])
    pruefe(stand["uebersprungen"] == 0, "nichts musste verworfen werden")
    pruefe(laengster <= SCHWELLE_MS,
           "längster Rückruf des Ereignis-Stroms höchstens %d ms (%d ms, %d lange gemessen)" % (SCHWELLE_MS, laengster, len(strom)))
    pruefe(not any(x["ms"] >= 1000 for x in lang),
           "kein Skript blockiert eine Sekunde am Stück (längstes %d ms)" % max([x["ms"] for x in lang], default=0))

    # Zusammenfassen: zwölf Drehungen desselben Reglers auf einen Schlag dürfen nicht zwölf Durchgänge kosten.
    # Die erste wird sofort erledigt, die elf anderen fallen zu einer zusammen – in der Schlange steht danach höchstens eine.
    offen = seite.evaluate("""() => { for (let i = 0; i < 12; i++) ImresZyn._test.ereignisEinreihen({typ: 'dreh', nr: 3, d: 1});
        return ImresZyn._test.schlange.offen; }""")
    pruefe(offen <= 1, "zwölf Drehungen desselben Reglers werden zusammengefasst (offen: %s statt 11)" % offen)
    # Zustands-Meldungen überholen einander: nur die jüngste zählt
    offen2 = seite.evaluate("""() => { for (let i = 0; i < 8; i++) ImresZyn._test.ereignisEinreihen({typ: 'ablauf', an: true, n: 3, jetzt: i});
        return ImresZyn._test.schlange.offen; }""")
    pruefe(offen2 <= 2, "acht Zustands-Meldungen derselben Art werden zu einer (offen: %s)" % offen2)
    seite.wait_for_timeout(1500)
    pruefe(seite.evaluate("() => ImresZyn._test.schlange.offen") == 0, "auch eine Reglerflut läuft leer")

    pruefe(not seitenfehler, "keine JavaScript-Fehler im Pult (%s)" % (seitenfehler[:1] or ""))
    br.close()

srv.shutdown()
if fehler:
    print("FEHLER: %d" % len(fehler))
    sys.exit(1)
print("Großer Schub blockiert den Haupt-Faden nicht mehr am Stück.")
