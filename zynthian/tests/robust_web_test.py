#!/usr/bin/env python3
"""Robustheit des Pults im echten Chrome (seit 1.26) – zyn.js mit der Brücke im Testmodus, nachgestellte kleine Bühne.
  * Ein Fehler in einem Ereignis-Handler, in einem Zeitgeber oder eine unbehandelte Zurückweisung legt das Pult nicht
    lahm und steht danach im Hänger-Protokoll (Art „fehler“).
  * Verlorenes Loslassen: „verloren“ von der Brücke und eine Neuverbindung des Ereignis-Stroms lassen ALT, ADMIN + REC und
    gehaltene Effekte los; danach leuchten die Tasten wieder (alles neu gesendet).
  * Gehaltene Effekte: doppeltes Drücken und überlappende Filter-Effekte hinterlassen den Filter wie vorher.
  * Aufnahme bricht in der Brücke ab → REC-Anzeige aus, Meldung im Bild.
  * Browser-Absturz beim Spielen: die neue Seite spielt von selbst weiter – nach STOP bleibt sie still.
  * Geister im Bühnenbild (echte Seite): fahles Mintgrün, kein Blau – und im ganzen Pult keine blaue Farbe.
Übersprungen ohne Playwright/Chrome. Aufruf: python3 zynthian/tests/robust_web_test.py"""
import colorsys
import importlib.util
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def blau(r, g, b):
    """Blau im Sinn der Regel „niemals Blau“: Farbton zwischen Türkis und Blauviolett, sichtbar gesättigt und hell.
    Violett (ALT-Taste, 285°) und warmes Grau zählen nicht."""
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 170 <= h * 360 <= 262 and s >= 0.2 and v >= 0.16


def farben(text):
    for m in re.finditer(r"#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)", text):
        if m.group(1):
            h = m.group(1)
            h = "".join(c * 2 for c in h) if len(h) == 3 else h
            yield m.group(0), (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
        else:
            yield m.group(0), (int(m.group(2)), int(m.group(3)), int(m.group(4)))


print("== Kein Blau im Pult (alle Farben in zyn.js, Fernbedienung, Spieler-, Ablauf- und Startseite)")
for datei in ("zyn.js", "fern.html", "spieler.html", "ablauf.html", "start.html"):
    with open(os.path.join(ZYN, datei), encoding="utf-8") as f:
        funde = sorted({name for name, rgb in farben(f.read()) if blau(*rgb)})
    pruefe(not funde, "%s: keine blaue Farbe %s" % (datei, funde[:8] or ""))

try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Rest übersprungen)")
    sys.exit(1 if fehler else 0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
BILDER = os.environ.get("BILD_ORDNER", os.path.join(tempfile.gettempdir(), "imres-bilder"))
os.makedirs(BILDER, exist_ok=True)
ECHT = all(os.path.exists(os.path.join(WURZEL, f)) for f in ("index.html", "lautenwerk.js"))
tmp = tempfile.mkdtemp(prefix="imres-robustweb-")
seite = os.path.join(tmp, "seite")
os.makedirs(seite)
BUEHNE = """<!doctype html><html><head><meta charset='utf-8'><title>Bühne</title><script>
window.__fx = { filter: 12, reso: 5, echo: 20, rueck: 30, crush: 0, rate: 0, stotter: 0, rueckwaerts: 0, bandstop: 0 };
window.ImresPult = {
  zustand: { laeuft: false, kulLaeuft: false, stimmung: 'a', kulisse: 'keine', master: 8, kulisseVol: 5, intensitaet: 5, spannung: 0, tempo: 100, stimmungen: ['a','b','c'], kulissen: [] },
  listen: () => ({ st: ['a','b','c'], kul: [], fx: [], namen: { st: { a: '🎵 Eins', b: '🎵 Zwei', c: '🎵 Drei' }, kul: {}, fx: {} } }),
  abendSets: () => [], momente: () => [], uebergang: () => 2,
  fxWerte: () => Object.assign({}, window.__fx), fx: (k, v) => { window.__fx[k] = v; }
};
document.addEventListener('click', e => { const t = e.target; if (t.classList && t.classList.contains('lw-play')) window.ImresPult.zustand.laeuft = !window.ImresPult.zustand.laeuft; }, true);
</script></head><body style='background:#0b0908'><div id='lautenwerk'><button class='lw-play' type='button'>▶</button></div></body></html>"""
for name in ("buehne.html", "index.html"):
    with open(os.path.join(seite, name), "w", encoding="utf-8") as f:
        f.write(BUEHNE)
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
os.environ["IMRES_SPRACHE"] = os.path.join(tmp, "sprache.json")
sys.argv = ["imres-bruecke.py", "--seite", seite, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_robustweb", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.dauertest_laeuft = lambda: False
B.aufnahme_schalten = lambda an, sp=False: {"ok": True, "an": bool(an), "datei": "", "ziel": "Test"}
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]


def hw(e):
    rq = urllib.request.Request(basis + "/zyn/hw", data=json.dumps(e).encode(), headers={"Content-Type": "application/json"})
    urllib.request.urlopen(rq, timeout=5).read()


def holen(pfad):
    with urllib.request.urlopen(basis + pfad, timeout=5) as r:
        return json.loads(r.read().decode("utf-8"))


INIT = ("window.__hgSofort = true; try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zp-tour-buehne','1');localStorage.setItem('imres-zp-ruhe','0');"
        "localStorage.setItem('imres-zyn-pult','1');localStorage.setItem('imres-zp-seite-buehne','stimmung')}catch(e){}")
GEHALTEN = "() => window.ImresZyn._test.gehalten()"

with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – übersprungen: %s)" % str(e)[:120])
        sys.exit(1 if fehler else 0)
    ctx = br.new_context(viewport={"width": 800, "height": 480})
    s = ctx.new_page()
    seitenfehler = []
    s.on("pageerror", lambda e: seitenfehler.append(str(e)))
    leds = []
    s.on("request", lambda r: leds.append(time.time()) if r.url.endswith("/zyn/leds") and r.method == "POST" else None)
    s.add_init_script(INIT)
    s.goto(basis + "/buehne.html?zyn=1")
    s.wait_for_function("() => !!(window.ImresZyn && window.ImresZyn._test && document.querySelector('.zp'))", timeout=20000)
    s.wait_for_timeout(2500)

    print("== Ein Fehler legt das Pult nicht lahm und steht im Protokoll")
    s.evaluate("""() => { window.__echt = window.ImresPult.zustand;
        Object.defineProperty(window.ImresPult, 'zustand', { configurable: true, get() { throw new Error('Bühne kaputt (Test)'); } }); }""")
    hw({"typ": "taste", "name": "PLAY", "art": "druck"})
    hw({"typ": "taste", "name": "PLAY", "art": "kurz"})
    hw({"typ": "taste", "name": "PLAY", "art": "los"})
    hw({"typ": "dreh", "nr": 2, "d": 1})
    s.wait_for_timeout(500)
    s.evaluate("""() => { Object.defineProperty(window.ImresPult, 'zustand', { configurable: true, writable: true, value: window.__echt });
        setTimeout(() => { throw new Error('Zeitgeber kaputt (Test)'); }, 0); Promise.reject(new Error('Zusage kaputt (Test)')); }""")
    s.wait_for_timeout(300)
    hw({"typ": "taste", "name": "MENU", "art": "druck"})
    hw({"typ": "taste", "name": "MENU", "art": "kurz"})
    hw({"typ": "taste", "name": "MENU", "art": "los"})
    s.wait_for_timeout(500)
    pruefe(s.locator(".zyn-menue").count() > 0, "nach Fehlern in Handlern: ADMIN öffnet das Menü – das Pult lebt")
    hw({"typ": "taste", "name": "BACK", "art": "druck"})
    hw({"typ": "taste", "name": "BACK", "art": "kurz"})
    hw({"typ": "taste", "name": "BACK", "art": "los"})
    s.wait_for_timeout(5600)                         # das Protokoll geht alle 5 s an die Brücke
    alle = [e for e in holen("/zyn/haenger")["alle"] if e.get("art") == "fehler"]
    texte = " | ".join(e.get("info", "") for e in alle)
    pruefe("Bühne kaputt" in texte and "Ereignis" in texte, "Fehler im Ereignis-Handler steht im Hänger-Protokoll (%s)" % texte[:160])
    pruefe("Zeitgeber kaputt" in texte, "ungefangener Fehler (Zeitgeber) steht im Protokoll")
    pruefe("Zusage kaputt" in texte, "unbehandelte Zurückweisung steht im Protokoll")
    pruefe(not [e for e in holen("/zyn/haenger")["liste"] if e.get("art") == "fehler"], "… zählt aber nicht als Ruckler (Dauertest)")
    n_vorher = len(alle)
    for _ in range(30):
        s.evaluate("() => window.ImresZyn._test.fehlerMerken('Test', new Error('immer derselbe'))")
    s.wait_for_timeout(5600)
    n_dazu = len([e for e in holen("/zyn/haenger")["alle"] if e.get("art") == "fehler"]) - n_vorher
    pruefe(n_dazu == 1, "derselbe Fehler 30× hintereinander: ein Eintrag (%d)" % n_dazu)

    print("== Verlorenes Loslassen: nichts bleibt hängen")
    hw({"typ": "taste", "name": "ALT", "art": "druck"})
    s.wait_for_timeout(300)
    pruefe(s.evaluate(GEHALTEN)["alt"] is True, "ALT gedrückt (Gegenprobe)")
    hw({"typ": "verloren"})
    s.wait_for_timeout(300)
    pruefe(s.evaluate(GEHALTEN)["alt"] is False, "„verloren“ von der Brücke: ALT ist wieder frei")
    hw({"typ": "taste", "name": "REC", "art": "druck"})
    hw({"typ": "taste", "name": "MENU", "art": "druck"})
    s.wait_for_timeout(400)
    pruefe(s.evaluate(GEHALTEN)["rec"] is True, "ADMIN + REC gehalten: Aufnahme-Halten läuft (Gegenprobe)")
    hw({"typ": "verloren"})
    s.wait_for_timeout(5600)
    pruefe(s.evaluate(GEHALTEN)["rec"] is False and not holen("/zyn/aufnahme")["an"], "„verloren“: Halten abgebrochen, auch nach 5 s keine Aufnahme")
    # gehaltene Effekte (über die Fernbedienung – derselbe Weg wie Taste und Hotkey)
    fx = lambda: s.evaluate("() => Object.assign({}, window.__fx)")
    hw({"typ": "aktion", "id": "filterzu", "art": "druck"})
    s.wait_for_timeout(200)
    pruefe(fx()["filter"] == -88, "Filter zu gehalten (Gegenprobe: %s)" % fx()["filter"])
    hw({"typ": "aktion", "id": "filterzu", "art": "druck"})          # doppelt (Taste + Handy, verlorenes Loslassen)
    hw({"typ": "aktion", "id": "filterzu", "art": "los"})
    s.wait_for_timeout(200)
    pruefe(fx()["filter"] == 12 and fx()["reso"] == 5, "doppelt gedrückt, einmal losgelassen: Filter wie vorher (%s / %s)" % (fx()["filter"], fx()["reso"]))
    hw({"typ": "aktion", "id": "filterzu", "art": "druck"})
    hw({"typ": "aktion", "id": "filterhoch", "art": "druck"})
    hw({"typ": "aktion", "id": "filterzu", "art": "los"})
    s.wait_for_timeout(200)
    pruefe(fx()["filter"] == 80, "zwei Filter-Effekte überlappend: der noch gehaltene gilt weiter (%s)" % fx()["filter"])
    hw({"typ": "aktion", "id": "filterhoch", "art": "los"})
    s.wait_for_timeout(200)
    pruefe(fx()["filter"] == 12 and fx()["reso"] == 5, "… und nach dem Loslassen beider steht der Filter wie vorher (%s / %s)" % (fx()["filter"], fx()["reso"]))
    hw({"typ": "aktion", "id": "stotter", "art": "druck"})
    hw({"typ": "aktion", "id": "crushhalt", "art": "druck"})
    s.wait_for_timeout(200)
    pruefe(fx()["stotter"] == 1 and fx()["crush"] == 85 and len(s.evaluate(GEHALTEN)["tasten"]) == 2, "Stotter + Crush gehalten (Gegenprobe)")
    hw({"typ": "verloren"})
    s.wait_for_timeout(300)
    f = fx()
    pruefe(f["stotter"] == 0 and f["crush"] == 0 and f["rate"] == 0 and not s.evaluate(GEHALTEN)["tasten"], "„verloren“: gehaltene Effekte sind aus (Stotter %s, Crush %s)" % (f["stotter"], f["crush"]))

    print("== Brücke neu verbunden: alles los, Tastenlicht neu")
    hw({"typ": "taste", "name": "ALT", "art": "druck"})
    hw({"typ": "aktion", "id": "stotter", "art": "druck"})
    s.wait_for_timeout(1200)
    with B.leds_lock:
        B.leds["farben"] = {}                        # wie nach einem Neustart der Brücke: sie weiß keine Farben mehr
    t_ab = time.time()
    with B.hoerer_lock:
        for q in list(B.hoerer):
            q.put(None)                              # der Ereignis-Strom reißt ab (EventSource verbindet sich neu)
    s.wait_for_function("() => !window.ImresZyn._test.gehalten().alt", timeout=15000)
    s.wait_for_timeout(1500)
    g = s.evaluate(GEHALTEN)
    pruefe(g["alt"] is False and not g["tasten"] and fx()["stotter"] == 0, "nach der Neuverbindung: ALT und gehaltener Effekt los")
    with B.leds_lock:
        farben_da = dict(B.leds["farben"])
    pruefe(len(farben_da) >= 20 and any(t > t_ab for t in leds), "… und die Tasten leuchten wieder (%d Farben neu gesendet)" % len(farben_da))
    hw({"typ": "taste", "name": "MENU", "art": "druck"})
    hw({"typ": "taste", "name": "MENU", "art": "kurz"})
    hw({"typ": "taste", "name": "MENU", "art": "los"})
    s.wait_for_timeout(500)
    pruefe(s.locator(".zyn-menue").count() > 0, "… und Tasten kommen über die neue Verbindung an")
    hw({"typ": "taste", "name": "BACK", "art": "kurz"})
    # halb tote Verbindung: die Brücke schickt nichts mehr (auch kein Lebenszeichen), die Verbindung bleibt aber offen
    B.LEBT_S = 0.5
    with B.hoerer_lock:
        for q in list(B.hoerer):
            q.put(None)
    s.wait_for_function("() => window.ImresZyn._test.strom.kenntLebt === true", timeout=15000)
    pruefe(True, "Lebenszeichen der Brücke kommt an")
    with B.hoerer_lock:
        alte = list(B.hoerer)
        B.hoerer.clear()                             # der Sende-Faden lebt, bekommt aber nichts mehr
    B.LEBT_S = 3600
    for q in alte:
        q.put('{"typ": "x"}')                        # weckt den Faden: ab jetzt wartet er „ewig“
    s.evaluate("() => { window.ImresZyn._test.strom.still = 4000; }")
    hw({"typ": "taste", "name": "ALT", "art": "druck"})   # kommt nicht mehr an
    try:
        s.wait_for_function("() => window.ImresZyn._test.strom.neu >= 1", timeout=20000)
        neu = True
    except Exception:
        neu = False
    pruefe(neu, "stiller Ereignis-Strom (halb tote Verbindung): die Seite verbindet sich selbst neu")
    B.LEBT_S = 15
    s.wait_for_timeout(800)
    hw({"typ": "taste", "name": "MENU", "art": "druck"})
    hw({"typ": "taste", "name": "MENU", "art": "kurz"})
    hw({"typ": "taste", "name": "MENU", "art": "los"})
    s.wait_for_timeout(500)
    pruefe(s.locator(".zyn-menue").count() > 0, "… und danach kommen Tasten wieder an")
    hw({"typ": "taste", "name": "BACK", "art": "kurz"})
    with B.leds_lock:
        B.leds["farben"] = {}
    s.wait_for_timeout(12500)
    with B.leds_lock:
        farben_da = dict(B.leds["farben"])
    pruefe(len(farben_da) >= 20, "Tastenlicht wird auch ohne Änderung alle ~10 s neu gesendet (Helfer/Brücke neu gestartet)")

    print("== Aufnahme bricht in der Brücke ab")
    B.senden({"typ": "aufnahme", "an": True, "datei": "x.wav", "ziel": "Zynthian", "spuren": False})
    s.wait_for_timeout(400)
    B.senden({"typ": "aufnahme", "an": False, "datei": "x.wav", "ziel": "Zynthian", "spuren": False, "fehler": "Speicher fast voll (80 MB frei) – Aufnahme beendet und <b>gespeichert</b>"})
    s.wait_for_timeout(400)
    osd = s.evaluate("() => { const o = document.querySelector('.zyn-osd'); return o ? [o.classList.contains('an'), o.textContent, o.querySelectorAll('b').length] : null; }")
    pruefe(bool(osd) and osd[0] and "Speicher fast voll" in osd[1], "Meldung im Bild: „%s“" % (osd[1][:70] if osd else ""))
    pruefe(bool(osd) and "<b>" in osd[1], "… Text der Brücke wird nicht als HTML gedeutet")
    s.screenshot(path=os.path.join(BILDER, "40-aufnahme-abgebrochen.png"))

    print("== Browser-Absturz beim Spielen: die neue Seite spielt weiter")
    hw({"typ": "taste", "name": "PLAY", "art": "druck"})
    hw({"typ": "taste", "name": "PLAY", "art": "kurz"})
    hw({"typ": "taste", "name": "PLAY", "art": "los"})
    s.wait_for_timeout(2500)
    pruefe(s.evaluate("() => window.ImresPult.zustand.laeuft") is True and B.WIEDER["laeuft"] is True, "Musik läuft, die Brücke weiß es")
    ctx.close()                                       # „Absturz“: der ganze Browser-Kontext ist weg (nichts gespeichert)
    time.sleep(1.0)
    ctx = br.new_context(viewport={"width": 800, "height": 480})
    s = ctx.new_page()
    s.on("pageerror", lambda e: seitenfehler.append(str(e)))
    s.add_init_script(INIT)
    s.goto(basis + "/buehne.html?zyn=1")
    try:
        s.wait_for_function("() => window.ImresPult && window.ImresPult.zustand.laeuft === true", timeout=15000)
        weiter = True
    except Exception:
        weiter = False
    pruefe(weiter, "neue Seite nach dem Absturz: die Musik läuft von selbst wieder")
    s.wait_for_timeout(300)
    s.screenshot(path=os.path.join(BILDER, "41-wiederanlauf.png"))
    pruefe(any(e.get("art") == "info" and "spielt weiter" in e.get("info", "") for e in holen("/zyn/haenger")["alle"]), "… und es steht im Protokoll")
    hw({"typ": "taste", "name": "PLAY", "art": "druck"})   # anhalten
    hw({"typ": "taste", "name": "PLAY", "art": "kurz"})
    hw({"typ": "taste", "name": "PLAY", "art": "los"})
    s.wait_for_timeout(2500)
    pruefe(s.evaluate("() => window.ImresPult.zustand.laeuft") is False and not B.WIEDER["zeit"], "angehalten: die Brücke vergisst es")
    ctx.close()
    ctx = br.new_context(viewport={"width": 800, "height": 480})
    s = ctx.new_page()
    s.on("pageerror", lambda e: seitenfehler.append(str(e)))
    s.add_init_script(INIT)
    s.goto(basis + "/buehne.html?zyn=1")
    s.wait_for_function("() => !!(window.ImresZyn && window.ImresZyn._test && document.querySelector('.zp'))", timeout=20000)
    s.wait_for_timeout(4000)
    pruefe(s.evaluate("() => window.ImresPult.zustand.laeuft") is False, "Absturz nach dem Anhalten: die neue Seite bleibt still")
    pruefe(not seitenfehler or all("(Test)" in x for x in seitenfehler), "keine JavaScript-Fehler außer den absichtlichen %s" % ([x for x in seitenfehler if "(Test)" not in x][:2] or ""))
    ctx.close()
    srv.shutdown()

    if ECHT:
        print("== Geister im Bühnenbild (echte Seite): fahles Mintgrün statt Hellblau")
        sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen2.json")]
        spec = importlib.util.spec_from_file_location("bruecke_robustweb2", os.path.join(ZYN, "imres-bruecke.py"))
        B2 = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(B2)
        srv2 = B2.ThreadingHTTPServer(("127.0.0.1", 0), B2.Handler)
        threading.Thread(target=srv2.serve_forever, daemon=True).start()
        basis2 = "http://127.0.0.1:%d" % srv2.server_address[1]
        ctx = br.new_context(viewport={"width": 800, "height": 480})
        ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
        s = ctx.new_page()
        seitenfehler2 = []
        s.on("pageerror", lambda e: seitenfehler2.append(str(e)[:200]))
        s.add_init_script(INIT + ";try{localStorage.setItem('imres-zp-bild','1')}catch(e){}")
        s.goto(basis2 + "/index.html?zyn=1#buehne")
        s.wait_for_function("() => !!(window.ImresZyn && window.ImresZyn._test && document.querySelector('.lw-geister'))", timeout=30000)
        s.wait_for_timeout(2000)
        s.evaluate("() => window.ImresZyn._test.ruhe()")
        s.add_style_tag(content=".lw-geister .g-streicher, .lw-geister .g-pauke, .lw-geister .g-blech, .lw-geister .g-neu, .lw-geister .g-schein { opacity: 1 !important; }")
        s.wait_for_timeout(1500)
        w = s.evaluate("""() => { const g = document.querySelector('.lw-geister'), c = getComputedStyle(g), st = document.querySelector('#lwb-geistlicht stop'),
            pf = g.querySelector('.g-pfeifen'), p = g.querySelector('.g-pauke'), ga = document.querySelector('.lw-gast.geist');
            const a = p.animate([{ opacity: 1, filter: 'drop-shadow(0 0 6px #cfe6ff)' }, { opacity: '', filter: 'none' }], { duration: 500 });
            const blitz = JSON.stringify(a.effect.getKeyframes().map(k => k.filter)); a.cancel();
            return { fill: c.fill, stroke: c.stroke, deck: c.opacity, schein: st ? getComputedStyle(st).stopColor : '', pfeifen: pf ? getComputedStyle(pf).stroke : '',
                     blitz, gast: ga ? getComputedStyle(ga).filter : '' }; }""")
        s.screenshot(path=os.path.join(BILDER, "42-geister-mintgruen.png"))
        zahlen = lambda t: [float(x) for x in re.findall(r"[\d.]+", t)]
        for name in ("fill", "stroke", "schein", "pfeifen"):
            z = zahlen(w[name])
            r, g, b = z[:3] if len(z) >= 3 else (0, 0, 255)
            pruefe(g > r and g > b and not blau(int(r), int(g), int(b)), "Geister %s: grünlich, kein Blau (%s)" % (name, w[name]))
        z = zahlen(w["fill"]) + [1]
        z2 = zahlen(w["stroke"]) + [1]
        pruefe(abs(z[3] - .12) < .011 and abs(z2[3] - .4125) < .011 and float(w["deck"]) == 1, "Deckkraft wie bisher (Füllung %s, Linie %s, Ebene %s)" % (z[3], z2[3], w["deck"]))
        fb = [rgb for t in (w["blitz"], w["gast"]) for _, rgb in farben(t)]
        pruefe(bool(fb) and not any(blau(*x) for x in fb) and "207, 230, 255" not in w["blitz"], "Aufblitzen des Paukers und Schein der Geister-Gäste: kein Blau (%s · %s)" % (w["blitz"][:70], w["gast"][:80]))
        pruefe(s.evaluate("() => window.ImresZyn._test.stillgelegt.n") >= 1 and not seitenfehler2,
               "verstecktes Spott-Duell: sein Dauer-Zeitgeber (erzwang alle 2,6 s ein Layout) läuft auf der Bühne nicht %s" % (seitenfehler2[:2] or ""))
        ctx.close()
        srv2.shutdown()
    else:
        print("  (echte Seite fehlt neben zynthian/ – Geister-Prüfung übersprungen)")
    br.close()
shutil.rmtree(tmp, ignore_errors=True)
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Robustheit im Browser: alles grün. Bilder:", BILDER)
