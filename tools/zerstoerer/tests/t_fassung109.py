"""W109 Fassung 1.1 – Schluss-QA und Schaufenster.
1) Z.FASSUNG = "1.1": Titelbild-Fuß („Fassung 1.1“ / „Version 1.1“), Querformat-Ecke (auftritt59: „Fassung 1.1 · <Ladenummer>“),
   Abspann („Gemacht mit Claude · Fassung 1.1“).
2) Kleine Funde aus dem Schluss-Rundgang:
   – Interaktions-Hinweis (#prompt) wird am Bildrand nicht mehr abgeschnitten (Handy hochkant, Lagertor „Die Feste der Fäden“).
   – Lauf-Rückblick/Kapitelende nennen den Ort mit richtigem Vorwort: „im Torhof“ statt „in Der Torhof“ (Z.areaIn aus nemesis.js).
3) Spielesaal-Eintrag: Stand 2026-12-22, Vorschau-Marken ?v=7, Neuerungen 1.1 im deutschen und englischen Text, index.html lädt
   spielesaal.js mit Marke 20261222w109; neuer Clip (640×400, 10–12,5 s, mp4 ≤ 720 KB, ohne Ton) und Standbilder 1000×625.
   Seitendateien und vorschau/ fehlen im CI-Teil-Checkout – dann werden diese Prüfungen übersprungen.
Keine Seitenfehler."""
import json
import os
import re
import shutil
import struct
import subprocess
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, HIER, warte, zum_lager

T = Pruefung("fassung109")
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
MOB = {"is_mobile": True, "has_touch": True, "device_scale_factor": 2}

with sync_playwright() as pw:
    b = browser_starten(pw)
    # ---------- 1) Fassung 1.1 ----------
    pg = T.seite(b, "q", 860, 412, **MOB)
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z && !!document.querySelector('#title .tfoot')", timeout=30000)
    pg.wait_for_timeout(600)
    T.check("Z.FASSUNG ist 1.1", pg.evaluate("Z.FASSUNG") == "1.1", pg.evaluate("Z.FASSUNG"))
    fuss = pg.evaluate("document.querySelector('#title .tfoot').textContent").strip()
    T.check("Titelbild-Fuß endet mit „Fassung 1.1“", fuss.endswith("Fassung 1.1"), fuss)
    warte(pg, "!!document.getElementById('w59fassung')", 5000)
    ecke = pg.evaluate("(document.getElementById('w59fassung') || {}).textContent || ''")
    T.check("Querformat-Ecke: „Fassung 1.1 · <Ladenummer>“", re.search(r"Fassung 1\.1( · \d+)?$", ecke.strip()) is not None, ecke)
    T.check("Querformat-Ecke liegt im Bild", pg.evaluate("(() => { const r = document.getElementById('w59fassung').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.left >= 0; })()"))
    pg.evaluate("() => { Z.settings.lang = 'en'; Z.ui.showTitle(); }")
    fuss_en = pg.evaluate("document.querySelector('#title .tfoot').textContent").strip()
    T.check("Englisch: „Version 1.1“", fuss_en.endswith("Version 1.1"), fuss_en)
    pg.evaluate("() => { Z.settings.lang = 'de'; }")
    pg.context.close()

    # ---------- 2a) Hinweis am Bildrand (Handy hochkant, Lagertor) ----------
    pg = T.seite(b, "h", 412, 860, **MOB)
    zum_lager(pg)
    pg.wait_for_timeout(600)
    x0 = pg.evaluate("Z.player.x")
    gefunden = None
    for dx in range(0, 900, 24):
        pg.evaluate("x => { const P = Z.player; P.x = x; P.vx = 0; }", x0 + dx)
        pg.wait_for_timeout(120)
        r = pg.evaluate("""() => { const p = document.getElementById('prompt'); if (!p || p.hidden) return null; const r = p.getBoundingClientRect();
          return { t: p.textContent, l: r.left, r: r.right, w: innerWidth }; }""")
        if r and "Feste" in r["t"]:
            gefunden = r
            break
    T.check("Lagertor-Hinweis erscheint", gefunden is not None, gefunden)
    if gefunden:
        pg.wait_for_timeout(300)
        r = pg.evaluate("(() => { const r = document.getElementById('prompt').getBoundingClientRect(); return { l: r.left, r: r.right, w: innerWidth }; })()")
        T.check("Lagertor-Hinweis ganz im Bild (nicht am rechten Rand abgeschnitten)", r["l"] >= 0 and r["r"] <= r["w"] + 0.5, json.dumps(r))

    # ---------- 2b) „im Torhof“ statt „in Der Torhof“ ----------
    T.check("Z.areaIn: „im Torhof“ / „in the Gate Yard“",
            pg.evaluate("Z.areaIn('torhof')") == "im Torhof" and pg.evaluate("(() => { Z.settings.lang = 'en'; const s = Z.areaIn('torhof'); Z.settings.lang = 'de'; return s; })()") == "in the Gate Yard")
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start()")
    warte(pg, "!!Z.run && !!Z.level && Z.level.id === 'torhof'", 10000)
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.iframe = 0; Z.hurtPlayer(99999, { force: true }); }")
    warte(pg, "!!document.querySelector('#modal .todfenster')", 10000)
    pg.wait_for_timeout(900)
    pg.evaluate("() => { const b = Array.from(document.querySelectorAll('#modal button')).find(x => /Lager/.test(x.textContent)); if (b) b.click(); }")
    warte(pg, "!!document.querySelector('#modal .rb21-feld.rb21-tod small') || (Z.level && Z.level.id === 'lager' && !Z.ui.modalOpen)", 10000)
    ort = pg.evaluate("(document.querySelector('#modal .rb21-feld.rb21-tod small') || {}).textContent || ''")
    if ort:
        T.check("Lauf-Rückblick: „im Torhof“", ort.strip() == "im Torhof", ort)
    else:
        print("  (Lauf-Rückblick übersprungen – abgeschaltet)")
    pg.context.close()

    # ---------- 1b) Abspann ----------
    pg = T.seite(b, "a", 1280, 720)
    zum_lager(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.w67.abspann(true, { lang: false }); }")
    pg.wait_for_timeout(300)
    txt = pg.evaluate("(document.querySelector('#w67abspann .w67-claude') || {}).textContent || ''")
    T.check("Abspann: „Gemacht mit Claude · Fassung 1.1“", txt.strip() == "Gemacht mit Claude · Fassung 1.1", txt)
    pg.wait_for_timeout(800); pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    T.keine_seitenfehler()
    b.close()

# ---------- 3) Spielesaal, index.html, Vorschau ----------
if os.path.exists(os.path.join(WURZEL, "spielesaal.js")):  # im CI (Teil-Checkout) fehlen Seitendateien
    saal = open(os.path.join(WURZEL, "spielesaal.js"), encoding="utf-8").read()
    i0 = saal.index('key: "zerstoerer"')
    eintrag = saal[i0:saal.index("}", i0)]
    m = re.search(r'stand: "(\d{4}-\d{2}-\d{2})"', eintrag)
    T.check("Spielesaal: Stand 2026-12-22", bool(m) and m.group(1) >= "2026-12-22", m and m.group(1))
    vs = [int(v) for v in re.findall(r"zerstoerer-(?:1\.webp|2\.webp|3\.webp|clip\.mp4)\?v=(\d+)", eintrag)]
    T.check("Spielesaal: Standbilder und Clip mit ?v≥7 (alle gleich)", len(vs) == 4 and min(vs) >= 7 and len(set(vs)) == 1, vs)
    T.check("Spielesaal: Neuerungen 1.1 deutsch und englisch", "Neu in Fassung 1.1" in saal and "New in version 1.1" in saal)
    idx = open(os.path.join(WURZEL, "index.html"), encoding="utf-8").read()
    m = re.search(r"spielesaal\.js\?v=(\d{8}w\d+)", idx)
    T.check("index.html lädt spielesaal.js mit Marke ≥ 20261222w109", bool(m) and m.group(1) >= "20261222w109", m and m.group(1))


def webp_mass(pfad):
    d = open(pfad, "rb").read(40)
    if d[12:16] == b"VP8 ":
        w, h = struct.unpack("<HH", d[26:30]); return w & 0x3FFF, h & 0x3FFF
    if d[12:16] == b"VP8L":
        v = struct.unpack("<I", d[21:25])[0]; return (v & 0x3FFF) + 1, ((v >> 14) & 0x3FFF) + 1
    if d[12:16] == b"VP8X":
        return 1 + int.from_bytes(d[24:27], "little"), 1 + int.from_bytes(d[27:30], "little")
    return None


V = os.path.join(WURZEL, "vorschau")
if os.path.isdir(V):  # im CI-Teil-Checkout fehlt vorschau/
    for n in (1, 2, 3):
        T.check("Standbild zerstoerer-%d.webp 1000×625" % n, webp_mass(os.path.join(V, "zerstoerer-%d.webp" % n)) == (1000, 625))
    mp4 = os.path.join(V, "zerstoerer-clip.mp4")
    T.check("Clip mp4 ≤ 720 KB", os.path.getsize(mp4) <= 720000, os.path.getsize(mp4))
    T.check("Clip webm ≤ 1 MB", os.path.getsize(os.path.join(V, "zerstoerer-clip.webm")) <= 1000000)
    if shutil.which("ffprobe"):
        for f in ("zerstoerer-clip.mp4", "zerstoerer-clip.webm"):
            out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", os.path.join(V, f)],
                                 capture_output=True, text=True).stdout
            j = json.loads(out or "{}"); st = j.get("streams", []); dur = float(j.get("format", {}).get("duration", 0))
            T.check("%s: 640×400, 10–12,5 s, ohne Ton" % f, len(st) == 1 and st[0].get("codec_type") == "video" and (st[0].get("width"), st[0].get("height")) == (640, 400) and 10 <= dur <= 12.5, (st, dur))
T.ende()
