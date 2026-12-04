#!/usr/bin/env python3
"""Leistungsmessung Barden Beats am Rechner (Chromium, 800 × 480, Musik läuft) – kein Teil der Pflicht-Tests.
Je Zustand: CPU-Zeit aller Chrome-Prozesse je Sekunde, gezeichnete Bilder je Sekunde (Compositor), Malen, Rastern,
Zusammensetzen; dazu eine Phase mit Zufallseingaben wie im Dauertest. Der Rechner ist schneller als der Pi 5 –
es zählen die Verhältnisse vorher/nachher, nicht die absoluten Werte.

Vorbereitung (aus dem Repo-Wurzelordner):
  mkdir -p /tmp/bbmess && ln -sfn "$PWD" /tmp/bbmess/seite
  python3 zynthian/imres-bruecke.py --test --kein-midi --seite /tmp/bbmess/seite --zyn zynthian &
  pip install playwright psutil
Aufruf: python3 zynthian/tests/leistung_messen.py [sekunden je zustand]   (CHROME=/pfad/zu/chrome, Standard google-chrome)
Bildtakt zum Vergleich abschalten: BILDTAKT=0"""
import json, random, sys, time, urllib.request
import os
import psutil
from playwright.sync_api import sync_playwright

BASIS = "http://127.0.0.1:8790"
SEK = float(sys.argv[1]) if len(sys.argv) > 1 else 8
TASTEN = ["MIXER", "CTRL", "ZS3", "TEMPO", "PAD", "F1", "F2", "UP", "SEL", "F3", "LEFT", "DOWN", "RIGHT", "F4", "MENU", "BACK"]


def post(p, d):
    try:
        urllib.request.urlopen(urllib.request.Request(BASIS + p, json.dumps(d).encode(), {"Content-Type": "application/json"}), timeout=3).read()
    except Exception:
        pass


def taste(n, art="kurz"):
    post("/zyn/taste", {"name": n, "art": art})


def cpu():
    pids = set()
    for p in psutil.process_iter(["cmdline"]):
        try:
            if "bbmess-bench" in " ".join(p.info["cmdline"] or []):
                pids.add(p.pid)
                pids.update(k.pid for k in p.children(recursive=True))
        except psutil.Error:
            pass
    s = 0.0
    for pid in pids:
        try:
            t = psutil.Process(pid).cpu_times()
            s += t.user + t.system
        except psutil.Error:
            pass
    return s


def messen(page, cdp, name, zufall=False):
    ev, fertig = [], []
    h1 = lambda p: ev.extend(p["value"])
    h2 = lambda p: fertig.append(1)
    cdp.on("Tracing.dataCollected", h1)
    cdp.on("Tracing.tracingComplete", h2)
    cdp.send("Tracing.start", {"categories": "viz,cc,devtools.timeline", "transferMode": "ReportEvents"})
    c0, t0 = cpu(), time.time()
    while time.time() - t0 < SEK:
        if zufall:
            r = random.random()
            if r < .7:
                n = random.choice(TASTEN)
                taste(n, "kurz" if n in ("MENU", "BACK") else random.choice(["kurz", "kurz", "kurz", "mittel"]))
            else:
                post("/zyn/dreh", {"nr": random.randrange(4), "d": random.choice([-5, -1, 1, 1, 3, 12])})
            time.sleep(.7)
        else:
            time.sleep(.25)
    c1, t1 = cpu(), time.time()
    cdp.send("Tracing.end")
    while not fertig:
        page.wait_for_timeout(100)
    cdp.remove_listener("Tracing.dataCollected", h1)
    cdp.remove_listener("Tracing.tracingComplete", h2)
    dt = t1 - t0
    n = lambda k: sum(1 for e in ev if e.get("name") == k) / dt
    ms = lambda k: sum(e.get("dur", 0) for e in ev if e.get("name") == k and e.get("ph") == "X") / 1000 / dt
    erg = {"zustand": name, "cpu_ms_je_s": round((c1 - c0) / dt * 1000), "bilder_je_s": round(n("Display::DrawAndSwap"), 1),
           "hauptfaden_bilder_je_s": round(n("ProxyMain::BeginMainFrame"), 1), "malen_ms_je_s": round(ms("Paint"), 1),
           "raster_ms_je_s": round(ms("RasterTask"), 1), "zeichnen_ms_je_s": round(ms("Display::DrawAndSwap"), 1)}
    erg["laufend"] = page.evaluate("() => document.getAnimations().filter(a => a.playState === 'running').map(a => a.constructor.name + ':' + (a.animationName || a.transitionProperty || '') + '@' + String((a.effect.target && a.effect.target.className && a.effect.target.className.baseVal == null ? a.effect.target.className : a.effect.target && a.effect.target.tagName) || '').slice(0, 30)).slice(0, 8)")
    print(json.dumps(erg, ensure_ascii=False), flush=True)
    ZUST.append(name)
    return erg


ZUST = []


def main():
    random.seed(11)
    with sync_playwright() as pw:
        b = pw.chromium.launch_persistent_context("/tmp/bbmess-bench", executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=True,
                                                   viewport={"width": 800, "height": 480},
                                                   args=["--autoplay-policy=no-user-gesture-required", "--no-sandbox"])
        page = b.new_page()
        page.add_init_script('try { localStorage.setItem("imres-zp-tour-buehne", "1"); localStorage.setItem("imres-zp-ruhe", "0"); localStorage.setItem("imres-zp-bildtakt", "%s"); if (!sessionStorage.getItem("bb-x")) { sessionStorage.setItem("bb-x", "1"); localStorage.setItem("imres-zp-seite-buehne", "stimmung"); } } catch (_) {}' % os.environ.get("BILDTAKT", "15"))
        page.goto(BASIS + "/zyn/start")
        page.wait_for_timeout(15000)
        cdp = b.new_cdp_session(page)
        taste("PLAY")
        page.wait_for_timeout(6000)
        messen(page, cdp, "Beats (Lauflicht, Pads blitzen)")
        taste("ALT", "druck"); taste("PAD"); taste("ALT", "los")
        page.wait_for_timeout(3000)
        messen(page, cdp, "Stimmung (Musik läuft, Takt-Leuchten)")
        taste("ALT", "druck"); taste("PAD"); taste("ALT", "los")
        taste("CTRL")
        page.wait_for_timeout(3000)
        messen(page, cdp, "Mischer (Pegel)")
        taste("CTRL")
        page.wait_for_timeout(1500)
        page.evaluate('() => { localStorage.setItem("imres-zp-ruhe", "10"); }')
        page.wait_for_timeout(13000)
        messen(page, cdp, "Ruhebild (Bühnenbild)")
        page.evaluate('() => { localStorage.setItem("imres-zp-ruhe", "0"); }')
        taste("BACK")
        page.wait_for_timeout(2000)
        messen(page, cdp, "Zufallseingaben wie im Dauertest", True)
        b.close()


main()
