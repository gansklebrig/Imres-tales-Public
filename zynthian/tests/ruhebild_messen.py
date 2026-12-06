#!/usr/bin/env python3
"""Ruhebild messen (Bühnenbild und Klangwelten) – kein Teil der Pflicht-Tests, wie leistung_messen.py.

Anlass (ZynSimple 11.02, 6.12.2026): Im Mischpult sprang die Ente im Ruhebild zentimeterweit, weil sie streng nach der
Uhr lief und der X-Server immer wieder 2 s stand. Hier wird für Barden Beats gemessen, ob etwas Ähnliches passiert:
  1. Bühnenbild: je Bild die größte Verschiebung eines animierten Elements (Mitte des Rahmens), Bildabstände, CPU –
     mit zwei künstlichen Hängern von je 2 s. Erwartung: ≤ 4 px je Bild (der Bildtakt rückt nach einem Hänger höchstens
     250 ms vor). Ausnahme: Schleifen, die unsichtbar (Deckkraft 0) neu anfangen, z. B. die Rauchwolke.
  2. Klangwelten-Ruhebild (Canvas): mittlere Pixeländerung von Bild zu Bild; direkt nach einem Hänger darf keine Spitze
     kommen (seit 1.14 läuft die Animationszeit mit dem gedeckelten Bildschritt statt mit der Uhr).

Vorbereitung (aus dem Repo-Wurzelordner, wie bei leistung_messen.py):
  mkdir -p /tmp/bbmess && ln -sfn "$PWD" /tmp/bbmess/seite
  python3 zynthian/imres-bruecke.py --test --kein-midi --seite /tmp/bbmess/seite --zyn zynthian &
  pip install playwright psutil
Aufruf: python3 zynthian/tests/ruhebild_messen.py [sekunden]   (CHROME=/pfad/zu/chrome, Standard google-chrome)"""
import os
import statistics
import sys
import time
from collections import Counter

import psutil
from playwright.sync_api import sync_playwright

BASIS = "http://127.0.0.1:8790"
SEK = float(sys.argv[1]) if len(sys.argv) > 1 else 12
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
HAENGER = "setTimeout(() => { const t = performance.now(); while (performance.now() - t < 2000) {} }, 3000); " \
          "setTimeout(() => { const t = performance.now(); while (performance.now() - t < 2000) {} }, 7000);"


def cpu(merkmal):
    s = 0.0
    for p in psutil.process_iter(["cmdline"]):
        try:
            if merkmal in " ".join(p.info["cmdline"] or []):
                for q in [p] + p.children(recursive=True):
                    t = q.cpu_times()
                    s += t.user + t.system
        except psutil.Error:
            pass
    return s


MESSER = r"""
(sek) => new Promise(fertig => {
  const raf = window.__rafRoh || window.requestAnimationFrame.bind(window);
  const ergebnis = { bilder: [], spr: [], wer: [] };
  let vorher = new Map(), letzt = null, t0 = performance.now();
  function lage() {
    const m = new Map();
    for (const a of document.getAnimations()) {
      const el = a.effect && a.effect.target; if (!el || !el.getBoundingClientRect) continue;
      const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue;
      const k = el; m.set(k, [r.left + r.width / 2, r.top + r.height / 2, (el.className && el.className.baseVal != null ? el.className.baseVal : el.className) || el.tagName]);
    }
    return m;
  }
  function schritt(t) {
    const m = lage(); let groesst = 0, wer = "", anders = false;
    for (const [k, v] of m) { const a = vorher.get(k); if (!a) continue; const d = Math.max(Math.abs(v[0] - a[0]), Math.abs(v[1] - a[1])); if (d > 0.01) anders = true; if (d > groesst) { groesst = d; wer = String(v[2]).slice(0, 40); } }
    if (anders) { ergebnis.bilder.push(t); ergebnis.spr.push(groesst); ergebnis.wer.push(wer); }
    vorher = m;
    if (t - t0 < sek * 1000) raf(schritt); else fertig(ergebnis);
  }
  raf(schritt);
})
"""


MESS = r"""
(sek) => new Promise(fertig => {
  const raf = window.__rafRoh; const c = document.querySelector('.zp-weltbild'); if (!c) { fertig({fehler: 'kein Weltbild'}); return; }
  const x = c.getContext('2d'); let vor = null, t0 = performance.now(); const diffs = [], zeiten = [];
  function s(t) {
    const d = x.getImageData(0, 0, c.width, Math.floor(c.height * 0.7)).data; let sum = 0, n = 0;
    if (vor) { for (let i = 0; i < d.length; i += 16) { sum += Math.abs(d[i] - vor[i]) + Math.abs(d[i + 1] - vor[i + 1]); n++; } if (sum > 0) { diffs.push(sum / n); zeiten.push(t); } }
    vor = d.slice();
    if (t - t0 < sek * 1000) raf(s); else fertig({ diffs, zeiten });
  }
  raf(s);
})
"""


def seite(pw, modus, ordner):
    b = pw.chromium.launch_persistent_context(ordner, executable_path=CHROME, headless=True, viewport={"width": 800, "height": 480},
                                              args=["--autoplay-policy=no-user-gesture-required", "--no-sandbox"])
    page = b.new_page()
    fehler = []
    page.on("pageerror", lambda e: fehler.append(str(e)))
    page.add_init_script('window.__rafRoh = window.requestAnimationFrame.bind(window); try { localStorage.setItem("imres-zyn-modus", "%s"); '
                         'localStorage.setItem("imres-zp-tour-buehne", "1"); localStorage.setItem("imres-zp-tour-welten", "1"); '
                         'localStorage.setItem("imres-zp-ruhe", "10"); } catch (_) {}' % modus)
    page.goto(BASIS + "/zyn/start")
    page.wait_for_timeout(16000)
    return b, page, fehler


q = lambda l, p: sorted(l)[min(len(l) - 1, int(len(l) * p))]
with sync_playwright() as pw:
    b, page, fehler = seite(pw, "buehne", "/tmp/bbmess-ruhe")
    print("Bühnenbild: Ruhebild an:", page.evaluate("() => document.documentElement.classList.contains('zyn-ruhe')"),
          "· Animationen:", page.evaluate("() => document.getAnimations().length"))
    page.evaluate("() => { " + HAENGER + " }")
    c0, w0 = cpu("bbmess-ruhe"), time.time()
    e = page.evaluate(MESSER, SEK)
    c1, w1 = cpu("bbmess-ruhe"), time.time()
    b.close()
    d = [y - x for x, y in zip(e["bilder"], e["bilder"][1:])]
    i = max(range(len(e["spr"])), key=lambda k: e["spr"][k])
    print(f"  Bilder/s mit Bewegung {len(e['bilder']) / SEK:.1f} · Abstand ms Mittel {statistics.mean(d):.0f}, max {max(d):.0f} (2 Hänger à 2 s)"
          f" · Sprung je Bild Mittel {statistics.mean(e['spr']):.2f} px, p95 {q(e['spr'], .95):.2f} px, max {e['spr'][i]:.1f} px ({e['wer'][i]})"
          f" · CPU Chrome {100 * (c1 - c0) / (w1 - w0):.0f} %")
    print("  über 4 px:", Counter(w for w, x in zip(e["wer"], e["spr"]) if x > 4).most_common(8), "· JS-Fehler:", fehler[:3])
    b, page, fehler = seite(pw, "welten", "/tmp/bbmess-welten")
    page.evaluate("() => { " + HAENGER + " }")
    e = page.evaluate(MESS, SEK)
    b.close()
    if "fehler" in e:
        print("Klangwelten:", e["fehler"])
    else:
        d, z = e["diffs"], e["zeiten"]
        ab = [y - x for x, y in zip(z, z[1:])]
        nach = [d[k + 1] for k, a in enumerate(ab) if a > 1500]
        print(f"Klangwelten-Ruhebild: {len(d)} Bilder, Pixeländerung je Bild Median {statistics.median(d):.2f}, p95 {q(d, .95):.2f}, "
              f"max {max(d):.2f}; direkt nach den Hängern {[round(v, 2) for v in nach]} · JS-Fehler: {fehler[:3]}")
