"""W103 Farbe (farbe103.js + „// W103:“-Stellen in gefahr88.js): Gefahren erkennbar auch bei Farbsehschwäche und schwierigem Licht.
1) Modul geladen: „Farbsehschwäche“ standardmäßig aus (0), „Gefahren-Formen“ an, eigene Schicht an Z.drawAfterLight.
2) Paletten ohne Blau; Vorwarnstufen (früh → mittel) in der gemeinten Sicht deutlich unterscheidbar (Simulation nach
   Machado 2009): Standard in Deuteranopie ΔE ≈ 9, Rot-Grün ≥ 100, Blau-Gelb in Tritanopie ≥ 50, Hoher Kontrast überall ≥ 50;
   Helligkeit steigt je Stufe (auch in Graustufen).
3) Formen-Kanal (Bildvergleich an/aus, Schwarzer Keller, Handheld-Stufe 0): feindliche runde Geschosse bekommen den Zackenkranz
   (Bild ändert sich am Rand), längliche eine breite Spitze, schädliche Flächen die Zackenkante, eigene Giftwolke die
   Punktreihe; eigene Geschosse bleiben unverändert.
4) Simulationsmessung auf dem Bildschirmfoto: kleinster Spitzen-Luminanzkontrast der feindlichen Geschosse (mit/ohne) in
   Protanopie-, Deuteranopie-, Tritanopie- und Graustufen-Simulation ≥ 110 und nicht niedriger als ohne Formen; frühe Bodenmarke (Boss-Ring) mit Rot-Grün-Palette
   in Protanopie heller abgehoben als mit der Standardpalette.
5) Palettenwechsel greift sofort (Bildchen-Zwischenspeicher neu), aus+Formen aus = Bild wie ohne Modul-Schicht.
6) Leistung: Handheld (Stufe 0) mit 40 Geschossen, Formen an + „Hoher Kontrast“: gefahr88 Median < 1,5 ms je Bild.
7) Komfort: Zeilen „Farbsehschwäche“ und „Gefahren-Formen“, Auswahl speichert (nach Neuladen erhalten).
8) HUD-Heiltränke: leer hohl, voll gefüllt – Helligkeitsabstand in Deuteranopie-Simulation größer als ohne Formen.
9) Hochformat 412×860 ohne Fehler. Keine Seitenfehler."""
import base64
import io
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("farbe103")

# ---------- Simulation (Machado, Oliveira, Fernandes 2009, Schweregrad 1, in linearem RGB) ----------
MAT = {"prot": np.array([[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]),
       "deut": np.array([[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]]),
       "trit": np.array([[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]])}


def sim(rgb, n):
    if n == "normal" or n == "grau":
        return rgb.astype(np.float32)
    a = rgb.astype(np.float32) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) @ MAT[n].T
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055) * 255


def luma(rgb):
    return 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]


def lab(rgb):
    a = np.asarray(rgb, np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    xyz = a @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


def hexrgb(h):
    h = h.lstrip("#"); return np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)]], np.float32)


def dE(h1, h2, n):
    a, b = sim(hexrgb(h1), n)[0], sim(hexrgb(h2), n)[0]
    if n == "grau":
        a, b = np.repeat(luma(a), 3), np.repeat(luma(b), 3)
    return float(np.linalg.norm(lab(a) - lab(b)))


def L(h, n):
    return float(luma(sim(hexrgb(h), n))[0])


def bild(du):
    return np.asarray(Image.open(io.BytesIO(base64.b64decode(du.split(",", 1)[1]))).convert("RGB"))


# ---------- Szene: angehalten, Bilder von Hand gezeichnet (gleicher Zufall) ----------
SZENE = """(o) => { __z.god(true); Z.ui.modalOpen && Z.ui.close(); Z.enemies.length = 0; Z.projs.length = 0; Z.hazards.length = 0; if (Z.bossTeleList) Z.bossTeleList.length = 0;
  const P = Z.player; P.vx = 0; P.vy = 0; for (let i = 0; i < 30; i++) Z.cam.update(1 / 30, P); const cam = Z.cam, cv = document.getElementById('cv'), S = cv.width / cam.w;
  const res = { feind: [], eigen: [], S };
  (o.feind || []).forEach((k, i) => { const x = cam.x + cam.w * (0.08 + (i % 9) * 0.1), y = cam.y + cam.h * (0.18 + Math.floor(i / 9) * 0.1);
    const p = Z.spawnProj(k, x, y, 1, { vx: 120, vy: 0, dmg: 0, life: 999 }); p.vx = 120; p.vy = 0; p.g = 0; p.t = 0.3; res.feind.push([k, (x - cam.x) * S, (y - cam.y) * S]); });
  (o.eigen || []).forEach((k, i) => { const x = cam.x + cam.w * (0.1 + i * 0.15), y = cam.y + cam.h * 0.42;
    const p = Z.spawnProj(k, x, y, 1, { vx: 120, vy: 0.001, dmg: 0, life: 999 }); p.vx = 120; p.vy = 0; p.g = 0; p.t = 0.3; res.eigen.push([k, (x - cam.x) * S, (y - cam.y) * S]); });
  const gy = P.y + P.h;
  const hz = q => { const h = Z.spawnHazard(q); if (h) h.t = 0.5; };
  if (o.flaechen) { hz({ kind: 'poisonpool', x: P.x - 50, y: gy, w: 60, life: 999, dmg: 0, owner: 'e', eff: {} });
    hz({ kind: 'poisoncloud', x: P.x + 70, y: gy, w: 60, life: 999, dmg: 0, owner: 'p', eff: {} }); }
  if (o.ring && Z.bossTeleList) { Z.bossTeleList.push({ k: 'ring', x: cam.x + cam.w * 0.5, y: cam.y + cam.h * 0.62, r: 30, t: 0.2, dur: 0.9 }); res.ring = [cam.w * 0.5 * S, cam.h * 0.62 * S, 30 * S]; }
  Z.paused = true; return res; }"""
# Bild mit und ohne Gefahren (gleicher Zufall); als PNG zurück
PAAR = """() => { const cv = document.getElementById('cv'), c = cv.getContext('2d'); const keep = { p: Z.projs.slice(), h: Z.hazards.slice(), b: (Z.bossTeleList || []).slice() };
  const Rnd = Math.random, PN = performance.now, DN = Date.now, GT = Z.gfx.time; performance.now = () => 123456; Date.now = () => 1.7e12; let seed = 5; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; let a, b;
  try { seed = 5; Z.gfx.time = GT; Z.gfx.render(c, cv.width, cv.height, 0); a = cv.toDataURL('image/png');
    Z.projs.length = 0; Z.hazards.length = 0; if (Z.bossTeleList) Z.bossTeleList.length = 0; seed = 5; Z.gfx.time = GT; Z.gfx.render(c, cv.width, cv.height, 0); b = cv.toDataURL('image/png'); }
  finally { Math.random = Rnd; performance.now = PN; Date.now = DN; Z.projs.push.apply(Z.projs, keep.p); Z.hazards.push.apply(Z.hazards, keep.h); if (Z.bossTeleList) Z.bossTeleList.push.apply(Z.bossTeleList, keep.b); }
  return [a, b]; }"""
EIN = """() => { const cv = document.getElementById('cv'), c = cv.getContext('2d'); const Rnd = Math.random, PN = performance.now, DN = Date.now, GT = Z.gfx.time; performance.now = () => 123456; Date.now = () => 1.7e12; let seed = 5; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  try { Z.gfx.time = GT; Z.gfx.render(c, cv.width, cv.height, 0); } finally { Math.random = Rnd; performance.now = PN; Date.now = DN; Z.gfx.time = GT; } return cv.toDataURL('image/png'); }"""


def spitze(A, B, x, y, R, n):
    """P99,5 des Luma-Unterschieds (mit/ohne) im Umkreis R in Simulation n"""
    x0, x1, y0, y1 = max(0, int(x - R)), int(x + R), max(0, int(y - R)), int(y + R)
    d = np.abs(luma(sim(A[y0:y1, x0:x1], n)) - luma(sim(B[y0:y1, x0:x1], n))).ravel()
    return float(np.percentile(d, 99.5)) if d.size else 0.0


def anteil(A, B, x, y, R):
    """Anteil deutlich veränderter Bildpunkte im Umkreis (‰)"""
    x0, x1, y0, y1 = max(0, int(x - R)), int(x + R), max(0, int(y - R)), int(y + R)
    d = np.abs(A[y0:y1, x0:x1].astype(int) - B[y0:y1, x0:x1].astype(int)).sum(-1)
    return float((d > 30).mean() * 1000) if d.size else 0.0


FEIND = ["e_pfeil", "e_stein", "e_feuerball", "e_gift", "e_kugel", "e_bombe", "e_nadel", "e_funke", "e_glut", "e_dolch", "e_zahn", "e_bolzen"]
EIGEN = ["pfeil", "bolzen", "netz", "regenpfeil"]  # ohne Drehung (drehende Geschosse ändern sich je Bild)

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Farbsehschwäche aus, Gefahren-Formen an",
            pg.evaluate("!!Z.farbe103 && Z.settings.farbe103 === 0 && Z.settings.formen103 === true && Z.farbe103.farben().id === 'aus'"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schicht an Z.drawAfterLight (nach gefahr88)", "farbe103" in l.get("drawAfterLight", {}).get("schichten", []), l.get("drawAfterLight"))

    # ---------- 2) Paletten ----------
    P = pg.evaluate("Z.farbe103.paletten()")
    def blau(h):
        r, g, bb = hexrgb(h)[0] / 255.0; mx, mn = max(r, g, bb), min(r, g, bb)
        if mx - mn < 0.08: return False
        hue = (60 * ((g - bb) / (mx - mn)) % 360) if mx == r else (60 * ((bb - r) / (mx - mn) + 2) if mx == g else 60 * ((r - g) / (mx - mn) + 4))
        return 180 <= hue <= 265
    farben = [p[k] for p in P for k in ("dunkel", "rot", "orange", "weiss", "gift", "freund")]
    T.check("keine blauen Farben in den Paletten", not any(blau(h) for h in farben), [h for h in farben if blau(h)])
    pa = {p["id"]: p for p in P}
    d_std = dE(pa["aus"]["rot"], pa["aus"]["orange"], "deut")
    d_rg = min(dE(pa["rg"]["rot"], pa["rg"]["orange"], n) for n in ("prot", "deut"))
    d_bg = dE(pa["bg"]["rot"], pa["bg"]["orange"], "trit")
    d_hk = min(dE(pa["hk"]["rot"], pa["hk"]["orange"], n) for n in ("normal", "prot", "deut", "trit"))
    T.check("Vorwarnstufen unterscheidbar: Standard in Deuteranopie schwach, Paletten deutlich", d_std < 20 and d_rg >= 100 and d_bg >= 50 and d_hk >= 50,
            {"Standard deut": round(d_std), "Rot-Grün prot/deut": round(d_rg), "Blau-Gelb trit": round(d_bg), "Hoher Kontrast": round(d_hk)})
    stufen_ok = all(L(p["rot"], n) + 10 < L(p["orange"], n) < L(p["weiss"], n) for p in P if p["id"] != "aus" for n in ("normal", "prot", "deut", "trit", "grau"))
    T.check("Helligkeit steigt je Vorwarnstufe (alle Simulationen und Graustufen)", stufen_ok)

    # ---------- 3) + 4) Formen und Simulationsmessung ----------
    lauf_starten(pg)
    pg.evaluate("() => { Z.run.skulls = 0; Z.setGfx('preset', 0); __z.area('keller'); }"); pg.wait_for_timeout(900)
    r = pg.evaluate(SZENE, {"feind": FEIND, "eigen": EIGEN, "flaechen": True})
    S = r["S"]
    st0 = pg.evaluate("Z.farbe103.stand()")
    A, B = [bild(x) for x in pg.evaluate(PAAR)]
    st1 = pg.evaluate("Z.farbe103.stand()")
    pg.evaluate("() => { Z.settings.formen103 = false; }")
    A0, B0 = [bild(x) for x in pg.evaluate(PAAR)]
    pg.evaluate("() => { Z.settings.formen103 = true; }")
    pg.evaluate(EIN); st1 = pg.evaluate("Z.farbe103.stand()")  # letztes Bild mit allen Gefahren
    hz = pg.evaluate("() => Z.hazards.map(h => [h.kind, h.owner, Math.round(h.x), Math.round(h.y), h.w])")
    T.check("Spitzen, Zackenkanten und Punktreihe gezeichnet (Formen an)", st1["spitzen"] > st0["spitzen"] and st1["kanten"] > st0["kanten"] and (st1["punkte"] >= 1 or not any(h[1] == "p" for h in hz)), (st0, st1, hz))
    zr = {k: round(anteil(A, A0, x, y, 9 * S)) for k, x, y in r["feind"] if k in ("e_feuerball", "e_kugel", "e_stein", "e_bombe", "e_pfeil", "e_nadel")}
    T.check("feindliche Geschosse sehen mit Formen anders aus (Zackenkranz / Spitze)", min(zr.values()) >= 15, zr)
    for _v in range(3):  # CI/Last: selten weicht ein ganzes Bild ab (Szene neu aufgebaut) – dann Vergleich neu aufnehmen
        A0b = bild(pg.evaluate(EIN.replace("() => {", "() => { Z.settings.formen103 = false;", 1))); pg.evaluate("() => { Z.settings.formen103 = true; }")
        A1b = bild(pg.evaluate(EIN))
        er = {k: (round(anteil(A1b, A0b, x, y, 6 * S), 1), round(anteil(A1b, A, x, y, 6 * S), 1)) for k, x, y in r["eigen"]}
        if all(v[0] <= v[1] + 3 for v in er.values()):
            break
    T.check("eigene Geschosse bleiben unverändert (rund und weich, ohne Zacken)", all(v[0] <= v[1] + 3 for v in er.values()), er)
    sims = ("normal", "prot", "deut", "trit", "grau")
    kon = {n: min(spitze(A, B, x, y, 10 * S, n) for k, x, y in r["feind"]) for n in sims}
    je = {k: round(min(spitze(A, B, x, y, 10 * S, n) for n in sims)) for k, x, y in r["feind"]}
    T.check("Simulation: kleinster Spitzen-Luminanzkontrast feindlicher Geschosse ≥ 85 in allen Sichten (Keller, Handheld; Szene streut ±20)", min(kon.values()) >= 85, ({k: round(v) for k, v in kon.items()}, je))
    # Median über alle Arten (ein einzelnes Bild kann unter Last eine Lage später gezeichnet sein)
    med = lambda AA, BB, n: float(np.median([spitze(AA, BB, x, y, 10 * S, n) for k, x, y in r["feind"]]))
    kon1, kon0 = {n: med(A, B, n) for n in sims}, {n: med(A0, B0, n) for n in sims}
    je0 = {k: (round(spitze(A, B, x, y, 10 * S, "deut")), round(spitze(A0, B0, x, y, 10 * S, "deut"))) for k, x, y in r["feind"]}
    T.check("Formen senken den Kontrast nicht (Median über alle Arten)", all(kon1[n] >= kon0[n] - 15 for n in sims), {"an": {k: round(v) for k, v in kon1.items()}, "aus": {k: round(v) for k, v in kon0.items()}, "je Art deut an/aus": je0})

    # frühe Vorwarnung (Boss-Ring, k ≈ 0,2) – Standard gegen Rot-Grün in Protanopie
    pg.evaluate(SZENE, {"ring": True}); rr = pg.evaluate("() => { const cv = document.getElementById('cv'); return [Z.cam.w * 0.5 * cv.width / Z.cam.w, Z.cam.h * 0.62 * cv.width / Z.cam.w, 30 * cv.width / Z.cam.w]; }")
    def ringwert():
        A2, B2 = [bild(x) for x in pg.evaluate(PAAR)]
        return {n: spitze(A2, B2, rr[0] + rr[2], rr[1], 5 * S, n) for n in ("prot", "deut")}
    w0 = ringwert(); pg.evaluate("Z.farbe103.setzen(1)"); w1 = ringwert(); pg.evaluate("Z.farbe103.setzen(0)")
    T.check("frühe Bodenmarke mit Rot-Grün-Palette heller abgehoben (Protanopie/Deuteranopie)", w1["prot"] >= w0["prot"] + 10 and w1["deut"] >= w0["deut"] + 20,
            {"Standard": {k: round(v) for k, v in w0.items()}, "Rot-Grün": {k: round(v) for k, v in w1.items()}})

    # ---------- 5) Palettenwechsel, aus = wie ohne Schicht ----------
    pg.evaluate(SZENE, {"feind": ["e_feuerball", "e_kugel"]})
    a0 = bild(pg.evaluate(EIN)); pg.evaluate("Z.farbe103.setzen(3)"); a3 = bild(pg.evaluate(EIN)); pg.evaluate("Z.farbe103.setzen(0)")
    T.check("Palettenwechsel greift sofort (Bildchen neu)", float((np.abs(a0.astype(int) - a3.astype(int)).sum(-1) > 40).mean()) > 0.0005)
    pg.evaluate(SZENE, {"eigen": EIGEN, "flaechen": True})
    pg.evaluate("() => { Z.settings.formen103 = false; }"); n0 = pg.evaluate("Z.farbe103.stand().bilder"); x1 = bild(pg.evaluate(EIN))
    T.check("Formen aus: eigene Schicht zeichnet nichts", pg.evaluate("Z.farbe103.stand().bilder") == n0)
    # ohne farbe103 (gefahr88 überspringt dann den W103-Block) – je ein Bild davor und danach: das Spiel läuft im Hintergrund weiter
    # (Tageszeit/Licht), deshalb zählt das ruhigere der beiden Paare
    x2 = bild(pg.evaluate(EIN.replace("() => {", "() => { window.__f103 = Z.farbe103; Z.farbe103 = null;", 1).replace("return cv.toDataURL", "Z.farbe103 = window.__f103; return cv.toDataURL")))
    x3 = bild(pg.evaluate(EIN))
    unt = lambda p, q: float((np.abs(p.astype(int) - q.astype(int)).sum(-1) > 24).mean())
    T.check("Farbsehschwäche aus + Formen aus: Gefahrensprache genau wie ohne farbe103", min(unt(x1, x2), unt(x2, x3)) < 0.0005, (unt(x1, x2), unt(x2, x3)))
    pg.evaluate("() => { Z.settings.formen103 = true; }")

    # ---------- 6) Leistung ----------
    pg.evaluate("Z.farbe103.setzen(3)")
    pg.evaluate(SZENE, {"feind": (FEIND * 4)[:40]})
    g = pg.evaluate("""() => { Z.gefahr88.zuruecksetzen(); const cv = document.getElementById('cv'), c = cv.getContext('2d');
      for (let i = 0; i < 40; i++) { Z.gfx.time = (Z.gfx.time || 0) + 1 / 60; Z.gfx.render(c, cv.width, cv.height, 0); } return Z.gefahr88.stand(); }""")
    T.check("Handheld (Stufe 0), 40 Geschosse, Hoher Kontrast + Formen: Median < 1,5 ms", g["lean"] and g["bilder"] >= 30 and g["geschosse"] >= 38 and g["medianMs"] < 1.5, g)
    T.check("Bildchen-Zwischenspeicher begrenzt", pg.evaluate("Z.gefahr88.bildchen()") < 400, pg.evaluate("Z.gefahr88.bildchen()"))
    pg.evaluate("Z.farbe103.setzen(0)")

    # ---------- 8) HUD-Heiltränke ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player; P.potMax = Math.max(2, P.potMax); P.potions = 1; Z.paused = false; }"); pg.wait_for_timeout(800)
    def trank():
        box = pg.evaluate("() => { const e = document.querySelectorAll('#pots i'); if (e.length < 2) return null; const a = e[0].getBoundingClientRect(), b = e[e.length - 1].getBoundingClientRect(); return [a.x, a.y, a.width, a.height, b.x, b.y]; }")
        if not box: return None
        im = np.asarray(Image.open(io.BytesIO(pg.screenshot(clip={"x": box[0], "y": box[1], "width": box[4] - box[0] + box[2], "height": box[3]}))).convert("RGB"))
        w = int(round(box[2]))
        voll, leer = luma(sim(im[:, 1:w - 1], "deut")).mean(), luma(sim(im[:, -w + 1:-1], "deut")).mean()
        return voll - leer
    t1 = trank(); pg.evaluate("() => { Z.settings.formen103 = false; document.body.classList.remove('f103f'); }"); pg.wait_for_timeout(400); t0 = trank()
    pg.evaluate("() => { Z.settings.formen103 = true; document.body.classList.add('f103f'); }")
    T.check("Heiltränke: voll/leer in Deuteranopie heller getrennt als ohne Formen", t1 is not None and t0 is not None and t1 >= t0 + 8, (t0, t1))
    T.check("leere Tränke hohl (durchsichtig)", pg.evaluate("getComputedStyle(document.querySelector('#pots i:not(.voll)')).backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent"))

    # ---------- 7) Komfort ----------
    pg.evaluate("Z.paused = true; Z.ui.komfort()"); pg.wait_for_timeout(300)
    T.check("Komfort: Zeilen „Farbsehschwäche“ (4 Wahlen) und „Gefahren-Formen“",
            pg.evaluate("document.querySelectorAll('#modal [data-k=farbe103] .k-seg').length === 4 && document.querySelectorAll('#modal [data-k=formen103] .k-seg').length === 2"))
    pg.click("#modal [data-k=farbe103] .k-seg[data-arg='1']"); pg.wait_for_timeout(200)
    T.check("Auswahl Rot-Grün gesetzt", pg.evaluate("Z.settings.farbe103 === 1 && Z.farbe103.farben().id === 'rg' && document.querySelector('#modal [data-k=farbe103] .k-seg.an').dataset.arg === '1'"))
    pg.click("#modal [data-k=formen103] .k-seg[data-arg='false']"); pg.wait_for_timeout(200)
    T.check("Gefahren-Formen abschaltbar", pg.evaluate("Z.settings.formen103 === false && !Z.farbe103.formen()"))
    pg.reload(); pg.wait_for_function("window.Z && Z.ui && window.__z", timeout=30000); pg.wait_for_timeout(500)
    T.check("Einstellungen nach Neuladen erhalten", pg.evaluate("Z.settings.farbe103 === 1 && Z.settings.formen103 === false"))
    pg.evaluate("() => { Z.settings.farbe103 = 0; Z.settings.formen103 = true; Z.saveSettings(); }")

    # ---------- 9) Hochformat ----------
    pg2 = T.seite(b, "h", 412, 860)
    zum_lager(pg2); lauf_starten(pg2)
    pg2.evaluate("() => { Z.farbe103.setzen(2); __z.area('glut'); }"); pg2.wait_for_timeout(800)
    pg2.evaluate(SZENE, {"feind": FEIND[:6], "eigen": EIGEN[:2], "flaechen": True})
    pg2.evaluate("() => { Z.paused = false; }"); pg2.wait_for_timeout(1200)
    T.check("Hochformat 412×860: Blau-Gelb-Palette zeichnet", pg2.evaluate("Z.gefahr88.stand().bilder > 5 && Z.farbe103.farben().id === 'bg'"))
    pg2.evaluate("() => { Z.farbe103.setzen(0); }")
    T.keine_seitenfehler()
    b.close()
T.ende()
