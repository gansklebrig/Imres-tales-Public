#!/usr/bin/env python3
"""Last je Ansicht messen (Barden Beats, seit 1.15) – kein Teil der Pflicht-Tests, wie leistung_messen.py und ruhebild_messen.py.

Misst in Chrome (800 × 480) jede Ansicht: Bühnen-Pult (still, mit Musik, mit Bühnenbild dahinter), Menü, Ruhebild der Bühne
(mit und ohne Musik), Klangwelten (Pult und Ruhebild) und Beat-Builder. Je Ansicht eine Zeile JSON:
  cpu_%        CPU-Zeit aller Chrome-Prozesse (100 % = ein Kern), ohne Spur gemessen (die Spur selbst kostet viel)
  renderer_%   davon der Seiten-Prozess
  bilder/s     gezeichnete Bilder (Display::DrawAndSwap)
  stil/layout/malen/skript_ms/s   Zeit im Hauptfaden je Sekunde (aus einer kurzen Spur, die selbst etwas aufbläht)
  anim         alle Animationen der Seite · bewegt: wie viele der Bildtakt im letzten Takt wirklich bewegt hat
  heap_MB, rss_MB   Speicher (JavaScript, Seiten-Prozess)
Der Rechner ist schneller als der Pi 5 und hat einen anderen Grafikweg – es zählen die Verhältnisse vorher/nachher.
Mit DROSSEL=4 (bis 6) bremst Chrome den Hauptfaden wie einen langsamen Prozessor (CDP Emulation.setCPUThrottlingRate);
dann zählen vor allem bilder/s und die ms-Werte, nicht cpu_%.

Vorher/nachher vergleichen: zwei Brücken auf verschiedenen Ports, die alte mit einem Auszug der alten Fassung, z. B.
  git archive <alter-stand> zynthian | tar -x -C /tmp/bbalt
  python3 /tmp/bbalt/zynthian/imres-bruecke.py --test --kein-midi --seite /tmp/bbmess/seite --zyn /tmp/bbalt/zynthian --port 8791 &
  BASIS=http://127.0.0.1:8791 TAG=alt python3 zynthian/tests/ansichten_messen.py
und abwechselnd messen (der Rechner schwankt um ±5 %).

Vorbereitung (aus dem Repo-Wurzelordner):
  mkdir -p /tmp/bbmess && ln -sfn "$PWD" /tmp/bbmess/seite
  python3 zynthian/imres-bruecke.py --test --kein-midi --seite /tmp/bbmess/seite --zyn zynthian &
  pip install playwright psutil
Aufruf: SEK=8 DROSSEL=1 NUR=Ruhebild python3 zynthian/tests/ansichten_messen.py   (CHROME=/pfad/zu/chrome)"""
import json
import os
import shutil
import time
import urllib.request

import psutil
from playwright.sync_api import sync_playwright

BASIS = os.environ.get("BASIS", "http://127.0.0.1:8790")
SEK = float(os.environ.get("SEK", "8"))
DROSSEL = float(os.environ.get("DROSSEL", "1"))
NUR = os.environ.get("NUR", "")
TAG = os.environ.get("TAG", "")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")


def post(p, d):
    try:
        urllib.request.urlopen(urllib.request.Request(BASIS + p, json.dumps(d).encode(), {"Content-Type": "application/json"}), timeout=3).read()
    except Exception:
        pass


def taste(n):
    post("/zyn/taste", {"name": n, "art": "kurz"})


def prozesse(merk):
    aus = {}
    for p in psutil.process_iter(["cmdline"]):
        try:
            if merk in " ".join(p.info["cmdline"] or []):
                for q in [p] + p.children(recursive=True):
                    aus[q.pid] = q
        except psutil.Error:
            pass
    return aus


def cpu(merk):
    s = r = 0.0
    for q in prozesse(merk).values():
        try:
            t = q.cpu_times()
            s += t.user + t.system
            if "--type=renderer" in " ".join(q.cmdline()):
                r += t.user + t.system
        except psutil.Error:
            pass
    return s, r


def rss(merk):
    m = 0
    for q in prozesse(merk).values():
        try:
            if "--type=renderer" in " ".join(q.cmdline()):
                m += q.memory_info().rss
        except psutil.Error:
            pass
    return m >> 20


ANIM = """() => ({ gesamt: document.getAnimations().length,
  bewegt: window.ImresZyn && ImresZyn._test.bildtakt ? ImresZyn._test.bildtakt().bewegt : null })"""


def messen(page, cdp, merk, name):
    if NUR and NUR not in name:
        return
    (c0, r0), t0 = cpu(merk), time.time()
    time.sleep(SEK)
    (c1, r1), t1 = cpu(merk), time.time()
    erg = {"ansicht": name, "cpu_%": round((c1 - c0) / (t1 - t0) * 100), "renderer_%": round((r1 - r0) / (t1 - t0) * 100)}
    ev, fertig = [], []
    h1 = lambda p: ev.extend(p["value"])
    h2 = lambda p: fertig.append(1)
    cdp.on("Tracing.dataCollected", h1)
    cdp.on("Tracing.tracingComplete", h2)
    cdp.send("Tracing.start", {"categories": "viz,devtools.timeline", "transferMode": "ReportEvents"})
    t0 = time.time()
    time.sleep(4)
    dt = time.time() - t0
    cdp.send("Tracing.end")
    while not fertig:
        page.wait_for_timeout(100)
    cdp.remove_listener("Tracing.dataCollected", h1)
    cdp.remove_listener("Tracing.tracingComplete", h2)
    haupt = {(e.get("pid"), e.get("tid")) for e in ev if e.get("ph") == "M" and e.get("name") == "thread_name" and (e.get("args") or {}).get("name") == "CrRendererMain"}
    ms = lambda *k: round(sum(e.get("dur", 0) for e in ev if e.get("name") in k and e.get("ph") == "X" and (e.get("pid"), e.get("tid")) in haupt) / 1000 / dt)
    a = page.evaluate(ANIM)
    heap = next((m["value"] for m in cdp.send("Performance.getMetrics")["metrics"] if m["name"] == "JSHeapUsedSize"), 0)
    erg.update({"bilder/s": round(sum(1 for e in ev if e.get("name") == "Display::DrawAndSwap") / dt, 1), "stil_ms/s": ms("UpdateLayoutTree"),
                "layout_ms/s": ms("Layout"), "malen_ms/s": ms("Paint", "PrePaint"), "skript_ms/s": ms("FunctionCall", "TimerFire", "FireAnimationFrame"),
                "anim": a["gesamt"], "bewegt": a["bewegt"], "heap_MB": round(heap / 1048576), "rss_MB": rss(merk)})
    print(json.dumps(erg, ensure_ascii=False), flush=True)


def start(pw, ordner, init):
    shutil.rmtree(ordner, ignore_errors=True)
    b = pw.chromium.launch_persistent_context(ordner, executable_path=CHROME, headless=True, viewport={"width": 800, "height": 480},
                                              args=["--autoplay-policy=no-user-gesture-required", "--no-sandbox"])
    page = b.new_page()
    fe = []
    page.on("pageerror", lambda e: fe.append(str(e)))
    # imres-zp-sicher-stand: keine Sicherung zurückspielen (sonst gilt der Stand des vorigen Laufs, z. B. Beat-Builder)
    page.add_init_script("try { if (!sessionStorage.getItem('bb-x')) { sessionStorage.setItem('bb-x','1'); %s } localStorage.setItem('imres-zp-tour-buehne','1');"
                         "localStorage.setItem('imres-zp-tour-welten','1'); localStorage.setItem('imres-zp-sicher-stand','1'); } catch (_) {}" % init)
    page.goto(BASIS + "/zyn/start")
    page.wait_for_timeout(15000)
    cdp = b.new_cdp_session(page)
    cdp.send("Performance.enable")
    if DROSSEL > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": DROSSEL})
    return b, page, cdp, fe


L = lambda k, v: "localStorage.setItem('%s','%s');" % (k, v)
with sync_playwright() as pw:
    m = "/tmp/bbm-pult" + TAG
    b, page, cdp, fe = start(pw, m, L("imres-zyn-modus", "buehne") + L("imres-zyn-pult", "1") + L("imres-lw-modus", "einfach") + L("imres-zp-ruhe", "0") + L("imres-zp-seite-buehne", "stimmung"))
    messen(page, cdp, m, "Pult Bühne still")
    taste("PLAY")
    page.wait_for_timeout(5000)
    messen(page, cdp, m, "Pult Bühne Musik")
    page.evaluate("() => { localStorage.setItem('imres-zp-bild','1'); document.documentElement.classList.add('zyn-bb'); }")
    page.wait_for_timeout(2000)
    messen(page, cdp, m, "Pult Bühne Musik + Bühnenbild dahinter")
    page.evaluate("() => { localStorage.setItem('imres-zp-bild','0'); document.documentElement.classList.remove('zyn-bb'); }")
    taste("MENU")
    page.wait_for_timeout(1500)
    messen(page, cdp, m, "Menü (Musik)")
    taste("MENU")
    page.wait_for_timeout(800)
    page.evaluate("() => ImresZyn._test.ruhe()")
    page.wait_for_timeout(3000)
    messen(page, cdp, m, "Ruhebild Bühne (Musik)")
    taste("BACK")
    page.wait_for_timeout(1000)
    taste("PLAY")
    page.wait_for_timeout(3000)
    page.evaluate("() => ImresZyn._test.ruhe()")
    page.wait_for_timeout(3000)
    messen(page, cdp, m, "Ruhebild Bühne (ohne Musik)")
    print("JS-Fehler", fe[:3])
    b.close()
    m = "/tmp/bbm-welten" + TAG
    b, page, cdp, fe = start(pw, m, L("imres-zyn-modus", "welten") + L("imres-zyn-pult", "1") + L("imres-zp-ruhe", "0"))
    messen(page, cdp, m, "Pult Klangwelten still")
    taste("F1")
    page.wait_for_timeout(4000)
    messen(page, cdp, m, "Pult Klangwelten läuft")
    page.evaluate("() => ImresZyn._test.ruhe()")
    page.wait_for_timeout(3000)
    messen(page, cdp, m, "Ruhebild Klangwelten")
    print("JS-Fehler", fe[:3])
    b.close()
    m = "/tmp/bbm-beat" + TAG
    b, page, cdp, fe = start(pw, m, L("imres-zyn-modus", "buehne") + L("imres-zyn-pult", "0") + L("imres-lw-modus", "alles"))
    messen(page, cdp, m, "Beat-Builder still")
    taste("PLAY")
    page.wait_for_timeout(4000)
    messen(page, cdp, m, "Beat-Builder Musik")
    print("JS-Fehler", fe[:3])
    b.close()
