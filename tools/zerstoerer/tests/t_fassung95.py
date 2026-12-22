"""W95 Fassung 1.0: Versionsanzeige der fertigen Fassung.
1) Titelbild-Fuß zeigt dezent „Fassung 1.0“ (Englisch „Version 1.0“) hinter „Ein Spiel zu Imres Tales …“; Z.FASSUNG = "1.0".
2) Abspann (erzaehlung67.js): „Gemacht mit Claude · Fassung 1.0“ (Englisch „Made with Claude · Version 1.0“).
3) Spielesaal-Eintrag (spielesaal.js): Stand 2026-12-21, Vorschau-Dateien mit Cache-Marke ?v=6, index.html lädt spielesaal.js
   mit neuer Marke; die neuen Vorschau-Dateien gibt es in den verlangten Maßen (Standbilder 1000×625).
Keine Seitenfehler.
W109: Fassung 1.1 – die Anzeige folgt Z.FASSUNG (1.x, mindestens 1.0); die genaue Nummer, Stand und Marken prüft t_fassung109.py."""
import os
import re
import struct
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, HIER

T = Pruefung("fassung95")
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "f", 1280, 720)
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z && !!document.querySelector('#title .tfoot')", timeout=30000)
    pg.wait_for_timeout(400)
    FV = pg.evaluate("Z.FASSUNG")  # W109: 1.0 → 1.1
    T.check("Z.FASSUNG ist 1.x (mindestens 1.0)", bool(re.match(r"^1\.\d+$", FV or "")), FV)
    fuss = pg.evaluate("document.querySelector('#title .tfoot').textContent")
    T.check("Titelbild-Fuß: „Fassung 1.x“ dezent hinter dem Fußtext", "Imres Tales" in fuss and fuss.strip().endswith("Fassung " + FV), fuss)
    T.check("Fassung als eigenes Stück im Fuß (gleiche Schriftfarbe wie der Fuß)",
            pg.evaluate("(() => { const s = document.querySelector('#title .tfoot .t-fassung'); return !!s && getComputedStyle(s).color === getComputedStyle(s.parentNode).color; })()"))
    pg.evaluate("() => { Z.settings.lang = 'en'; Z.ui.showTitle(); }")
    fuss_en = pg.evaluate("document.querySelector('#title .tfoot').textContent")
    T.check("Englisch: „Version 1.x“", fuss_en.strip().endswith("Version " + FV) and "Fassung" not in fuss_en, fuss_en)
    pg.evaluate("() => { Z.settings.lang = 'de'; Z.ui.showTitle(); }")

    # ---------- Abspann ----------
    pg.click("#t-play")
    pg.wait_for_function("!!Z.level", timeout=15000)
    pg.wait_for_timeout(500)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.w67.abspann(true, { lang: false }); }")
    pg.wait_for_timeout(300)
    txt = pg.evaluate("(document.querySelector('#w67abspann .w67-claude') || {}).textContent || ''")
    T.check("Abspann: „Gemacht mit Claude · Fassung 1.x“", txt.strip() == "Gemacht mit Claude · Fassung " + FV, txt)
    pg.wait_for_timeout(800); pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
    T.check("Abspann schließt per Taste", not pg.evaluate("Z.w67._abspann()"))
    pg.evaluate("() => { Z.settings.lang = 'en'; }")
    pg.evaluate("() => { try { Z.w67.abspann(true, { lang: false }); } catch (e) { console.error(e); } }")
    pg.wait_for_timeout(300)
    txt_en = pg.evaluate("(document.querySelector('#w67abspann .w67-claude') || {}).textContent || ''")
    T.check("Abspann Englisch: „Made with Claude · Version 1.x“", txt_en.strip() == "Made with Claude · Version " + FV, txt_en)
    pg.wait_for_timeout(800); pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
    pg.evaluate("() => { Z.settings.lang = 'de'; }")
    T.keine_seitenfehler()
    b.close()

# ---------- Spielesaal-Eintrag und Vorschau-Dateien ----------
if os.path.exists(os.path.join(WURZEL, "spielesaal.js")):  # im CI (Teil-Checkout) fehlen Seitendateien
    saal = open(os.path.join(WURZEL, "spielesaal.js"), encoding="utf-8").read()
    eintrag = saal[saal.index('key: "zerstoerer"'):saal.index("}", saal.index('key: "zerstoerer"'))]
    T.check("Spielesaal: Stand 2026-12-21", re.search(r'stand: "(\d{4}-\d{2}-\d{2})"', eintrag) and re.search(r'stand: "(\d{4}-\d{2}-\d{2})"', eintrag).group(1) >= "2026-12-21", eintrag[-160:])
    vs = [int(m) for m in re.findall(r"zerstoerer-(?:1\.webp|2\.webp|3\.webp|clip\.mp4)\?v=(\d+)", eintrag)]  # W109: ?v=7
    T.check("Spielesaal: Standbilder und Clip mit ?v≥6 (alle gleich)", len(vs) == 4 and min(vs) >= 6 and len(set(vs)) == 1 and "?v=5" not in eintrag, eintrag[:260])
    # W113: Text folgt dem Spiel (Einführung „Ohne Waffe. Natürlich.“, Waffenständer im Lager) – DE und EN nennen den Ständer
    T.check("Spielesaal: englischer Text nennt die Startwaffen wie der deutsche", "the rack at the camp before the gate holds only the sword, shield, bow and throwing knives" in saal and "am Ständer im Lager vor dem Tor hängen nur Schwert, Schild, Bogen und Wurfmesser" in saal and "without a weapon. Every weapon" not in saal)
    idx = open(os.path.join(WURZEL, "index.html"), encoding="utf-8").read()
    m = re.search(r"spielesaal\.js\?v=(\d{8}w\d+)", idx)
    T.check("index.html lädt spielesaal.js mit Marke 20261221w95", bool(m) and m.group(1) >= "20261221w95", m and m.group(1))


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
for n in ((1, 2, 3) if os.path.isdir(V) else ()):  # im CI-Teil-Checkout fehlt vorschau/
    T.check("Standbild zerstoerer-%d.webp 1000×625" % n, webp_mass(os.path.join(V, "zerstoerer-%d.webp" % n)) == (1000, 625), webp_mass(os.path.join(V, "zerstoerer-%d.webp" % n)))
if os.path.isdir(V):
    g_mp4, g_webm = os.path.getsize(os.path.join(V, "zerstoerer-clip.mp4")), os.path.getsize(os.path.join(V, "zerstoerer-clip.webm"))
    T.check("Clip: mp4 < 1 MB, webm < 1,3 MB", g_mp4 < 1000000 and g_webm < 1300000, (g_mp4, g_webm))
T.ende()
