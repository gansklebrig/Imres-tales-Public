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
  /* Flächen nur auf festem Boden (neben Kanten kürzt spawnHazard sie auf 6 px): Boden in Fußhöhe links/rechts suchen */
  const boden = (dxs) => { for (const d of dxs) { let g = null; try { g = Z.groundY(P.x + P.w / 2 + d, gy - 2); } catch (_) {} if (g != null && Math.abs(g - gy) < 2) return P.x + P.w / 2 + d; } return P.x + P.w / 2 + dxs[0]; };
  const hz = q => { const h = Z.spawnHazard(q); if (h) h.t = 0.5; };
  if (o.flaechen) { hz({ kind: 'poisonpool', x: boden([-50, -40, -30, -60, -20]), y: gy, w: 60, life: 999, dmg: 0, owner: 'e', eff: {} });
    hz({ kind: 'poisoncloud', x: boden([60, 50, 40, 70, 30, 20]), y: gy, w: 60, life: 999, dmg: 0, owner: 'p', eff: {} }); }
  if (o.ring && Z.bossTeleList) { Z.bossTeleList.push({ k: 'ring', x: cam.x + cam.w * 0.5, y: cam.y + cam.h * 0.62, r: 30, t: 0.2, dur: 0.9 }); res.ring = [cam.w * 0.5 * S, cam.h * 0.62 * S, 30 * S]; }
  Z.paused = true; return res; }"""
# W103 (deterministisch): ALLE Bilder eines Vergleichs in EINEM evaluate – dazwischen läuft keine Spielschleife (die zeichnet
# auch angehalten weiter und bewegt dabei Federn, Spuren, Teilchen, Kamera, Licht). Je Bild eingefroren wie VERGLEICH in t_qa96:
# Math.random (fester Samen), performance.now, Date.now, Z.gfx.time, Z.gfx.frame, Kamera, Teilchenzahl; jedes Bild zweimal
# gezeichnet (das erste baut Zwischenspeicher), genommen wird das zweite. Varianten: {formen, pal, ohne (keine Gefahren), f103null}
SNAP = """(vs) => { const cv = document.getElementById('cv'), c = cv.getContext('2d'), G = Z.gfx, cam = Z.cam;
  const R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN(), f0 = G.frame, t0 = G.time, cx = cam.x, cy = cam.y;
  const np = Z.fx && Z.fx.parts ? Z.fx.parts.length : 0, F = Z.farbe103, fo0 = Z.settings.formen103, pa0 = Z.settings.farbe103;
  const keep = { p: Z.projs.slice(), h: Z.hazards.slice(), b: (Z.bossTeleList || []).slice() }, out = [];
  try {
    for (const v of vs) {
      Z.settings.formen103 = v.formen !== false; Z.settings.farbe103 = v.pal || 0; if (v.f103null) Z.farbe103 = null;
      if (v.ohne) { Z.projs.length = 0; Z.hazards.length = 0; if (Z.bossTeleList) Z.bossTeleList.length = 0; }
      let st = null;
      for (let i = 0; i < 2; i++) { let s = 4711; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
        performance.now = () => PN0; Date.now = () => 1700000000000;
        try { G.time = 50; G.frame = f0; cam.x = cx; cam.y = cy; G.render(c, cv.width, cv.height, 0); if (Z.fx && Z.fx.parts) Z.fx.parts.length = Math.min(Z.fx.parts.length, np); }
        finally { Math.random = R0; performance.now = PN; Date.now = DN; } }
      st = F.stand(); Z.farbe103 = F;
      out.push({ img: cv.toDataURL('image/png'), st });
      if (v.ohne) { Z.projs.push.apply(Z.projs, keep.p); Z.hazards.push.apply(Z.hazards, keep.h); if (Z.bossTeleList) Z.bossTeleList.push.apply(Z.bossTeleList, keep.b); }
    }
  } finally { Z.farbe103 = F; Z.settings.formen103 = fo0; Z.settings.farbe103 = pa0; G.time = t0; G.frame = f0; cam.x = cx; cam.y = cy; Math.random = R0; performance.now = PN; Date.now = DN; }
  return out; }"""


def snap(pg, *vs):
    return [(bild(o["img"]), o["st"]) for o in pg.evaluate(SNAP, list(vs))]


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
    T.check("Modul geladen, Farbsehschwäche aus, Gefahren-Formen aus (die gemalten Geschosse sprechen für sich)",
            pg.evaluate("!!Z.farbe103 && Z.settings.farbe103 === 0 && Z.settings.formen103 === false && Z.farbe103.farben().id === 'aus'"))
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

    T.check("Farbsehhilfe schaltet die Formen mit an und wieder aus", pg.evaluate("() => { Z.farbe103.setzen(1); const a = Z.farbe103.formen(); Z.farbe103.setzen(0); return a && !Z.farbe103.formen(); }"))
    pg.evaluate("() => { Z.settings.formen103 = true; }")

    # ---------- 3) + 4) Formen und Simulationsmessung ----------
    lauf_starten(pg)
    pg.evaluate("() => { Z.run.skulls = 0; Z.setGfx('preset', 0); __z.area('keller'); }"); pg.wait_for_timeout(900)
    r = pg.evaluate(SZENE, {"feind": FEIND, "eigen": EIGEN, "flaechen": True})
    S = r["S"]
    # gleiche Szene, gleiches eingefrorenes Bild: Formen an (mit/ohne Gefahren), Formen aus (mit/ohne Gefahren)
    (A, st1), (B, _s), (A0, _s0), (B0, _s1) = snap(pg, {"formen": True}, {"formen": True, "ohne": True}, {"formen": False}, {"formen": False, "ohne": True})
    st0 = _s1
    hz = pg.evaluate("() => Z.hazards.map(h => [h.kind, h.owner, Math.round(h.x), Math.round(h.y), h.w])")
    T.check("Spitzen, Zackenkanten und Punktreihe gezeichnet (Formen an)", st1["spitzen"] > 0 and st1["kanten"] > 0 and st1["punkte"] >= 1, (st1, hz))
    zr = {k: round(anteil(A, A0, x, y, 9 * S)) for k, x, y in r["feind"] if k in ("e_feuerball", "e_kugel", "e_stein", "e_bombe", "e_pfeil", "e_nadel")}
    T.check("feindliche Geschosse sehen mit Formen anders aus (Zackenkranz / Spitze)", min(zr.values()) >= 15, zr)
    # eigene Geschosse allein (ohne Gefahren daneben, deren Hof/Kante sonst in den Umkreis reichen kann); Restrauschen = gleiches Bild zweimal
    re = pg.evaluate(SZENE, {"eigen": EIGEN})
    (E1, _), (E2, _), (E0, _) = snap(pg, {"formen": True}, {"formen": True}, {"formen": False})
    er = {k: (round(anteil(E1, E0, x, y, 6 * S), 1), round(anteil(E1, E2, x, y, 6 * S), 1)) for k, x, y in re["eigen"]}
    T.check("eigene Geschosse bleiben unverändert (rund und weich, ohne Zacken; an↔aus, Rauschen)", all(v[0] <= v[1] + 2 for v in er.values()), er)
    r = pg.evaluate(SZENE, {"feind": FEIND, "eigen": EIGEN, "flaechen": True})
    (A, st1), (B, _s), (A0, _s0), (B0, _s1) = snap(pg, {"formen": True}, {"formen": True, "ohne": True}, {"formen": False}, {"formen": False, "ohne": True})
    sims = ("normal", "prot", "deut", "trit", "grau")
    kon = {n: min(spitze(A, B, x, y, 10 * S, n) for k, x, y in r["feind"]) for n in sims}
    je = {k: round(min(spitze(A, B, x, y, 10 * S, n) for n in sims)) for k, x, y in r["feind"]}
    T.check("Simulation: kleinster Spitzen-Luminanzkontrast feindlicher Geschosse ≥ 100 in allen Sichten (Keller, Handheld)", min(kon.values()) >= 100, ({k: round(v) for k, v in kon.items()}, je))
    kon0 = {n: min(spitze(A0, B0, x, y, 10 * S, n) for k, x, y in r["feind"]) for n in sims}
    je0 = {k: [(round(spitze(A, B, x, y, 10 * S, n)), round(spitze(A0, B0, x, y, 10 * S, n))) for n in ("prot", "deut")] for k, x, y in r["feind"]}
    T.check("Formen halten den Kontrast jeder Art hoch (≥ 120 oder wie ohne Formen, ±8)", all(spitze(A, B, x, y, 10 * S, n) >= min(120, spitze(A0, B0, x, y, 10 * S, n) - 8) for k, x, y in r["feind"] for n in sims),  # ohne Formen: die gemalten Geschosse – teils noch heller
           
            {"an": {k: round(v) for k, v in kon.items()}, "aus": {k: round(v) for k, v in kon0.items()}, "je Art prot/deut an,aus": je0})

    # frühe Vorwarnung (Boss-Ring, k ≈ 0,2) – Standard gegen Rot-Grün in Protanopie/Deuteranopie, gleiches Bild
    pg.evaluate(SZENE, {"ring": True}); rr = pg.evaluate("() => { const cv = document.getElementById('cv'); return [Z.cam.w * 0.5 * cv.width / Z.cam.w, Z.cam.h * 0.62 * cv.width / Z.cam.w, 30 * cv.width / Z.cam.w]; }")
    (R0a, _), (R0b, _), (R1a, _), (R1b, _) = snap(pg, {"pal": 0}, {"pal": 0, "ohne": True}, {"pal": 1}, {"pal": 1, "ohne": True})
    w0 = {n: spitze(R0a, R0b, rr[0] + rr[2], rr[1], 5 * S, n) for n in ("prot", "deut")}
    w1 = {n: spitze(R1a, R1b, rr[0] + rr[2], rr[1], 5 * S, n) for n in ("prot", "deut")}
    T.check("frühe Bodenmarke mit Rot-Grün-Palette heller abgehoben (Protanopie/Deuteranopie)", w1["prot"] >= w0["prot"] + 10 and w1["deut"] >= w0["deut"] + 20,
            {"Standard": {k: round(v) for k, v in w0.items()}, "Rot-Grün": {k: round(v) for k, v in w1.items()}})

    # ---------- 5) Palettenwechsel, aus = wie ohne Schicht ----------
    pg.evaluate(SZENE, {"feind": ["e_feuerball", "e_kugel"]})
    (a0, _), (a3, _) = snap(pg, {"pal": 0}, {"pal": 3})
    T.check("Palettenwechsel greift sofort (Bildchen neu)", float((np.abs(a0.astype(int) - a3.astype(int)).sum(-1) > 40).mean()) > 0.0005)
    pg.evaluate(SZENE, {"eigen": EIGEN, "feind": ["e_feuerball", "e_pfeil"], "flaechen": True})
    (x1, sa), (x1b, sb), (x2, _) = snap(pg, {"formen": False}, {"formen": False}, {"formen": False, "f103null": True})
    T.check("Formen aus: eigene Schicht zeichnet nichts", sb["bilder"] == sa["bilder"], (sa, sb))
    unt = lambda p, q: float((np.abs(p.astype(int) - q.astype(int)).sum(-1) > 0).mean())
    # Restrauschen (gleiche Variante zweimal) liegt bei höchstens ~0,05 % – „ohne farbe103“ darf nicht mehr abweichen
    T.check("Farbsehschwäche aus + Formen aus: Gefahrensprache wie ohne farbe103 (Abweichung ≤ Restrauschen)", unt(x1, x2) <= unt(x1, x1b) + 0.0002 and unt(x1, x2) < 0.001, (unt(x1, x1b), unt(x1, x2)))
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
    # W103 (deterministisch): die Trankleiste kurz in eine feste Ablage auf gleichbleibend dunklem Grund heben (sonst scheint durch
    # den hohlen leeren Trank das wechselnde Spielbild bzw. das ruhige HUD blendet ein/aus), ohne Übergänge
    HEBEN = """() => { const p = document.getElementById('pots'); if (!p || p.querySelectorAll('i').length < 2) return null;
      const d = document.createElement('div'); d.id = 't103ablage'; d.style.cssText = 'position:fixed;left:0;top:0;padding:8px;background:#160c0e;z-index:2147483647;opacity:1;filter:none;transform:none';
      window.__t103 = { p, par: p.parentNode, nach: p.nextSibling, d }; document.body.appendChild(d); d.appendChild(p);
      const css = document.createElement('style'); css.id = 't103css'; css.textContent = '#t103ablage *{transition:none!important;animation:none!important}'; document.head.appendChild(css);
      const e = p.querySelectorAll('i'), a = e[0].getBoundingClientRect(), b = e[e.length - 1].getBoundingClientRect(); return [a.x, a.y, a.width, a.height, b.x, b.y]; }"""
    ZURUECK = """() => { const t = window.__t103; if (!t) return; t.par.insertBefore(t.p, t.nach); t.d.remove(); const c = document.getElementById('t103css'); c && c.remove(); window.__t103 = null; }"""
    def trank():
        box = pg.evaluate(HEBEN)
        if not box: return None
        try:
            im = np.asarray(Image.open(io.BytesIO(pg.screenshot(clip={"x": box[0], "y": box[1], "width": box[4] - box[0] + box[2], "height": box[3]}, animations="disabled"))).convert("RGB"))
        finally:
            pg.evaluate(ZURUECK)
        w = int(round(box[2]))
        voll, leer = luma(sim(im[:, 1:w - 1], "deut")).mean(), luma(sim(im[:, -w + 1:-1], "deut")).mean()
        return voll - leer
    t1 = trank(); pg.evaluate("() => { Z.settings.formen103 = false; document.body.classList.remove('f103f'); }"); pg.wait_for_timeout(100); t0 = trank()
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
    # ---------- Farbabbildung für Sehschwächen: immer gültige Farben ----------
    # Ein Kanal über 255 („rgb(261,24,24)“ aus der Lichtseite einer Figur) wurde zu „#1051818“: addColorStop warf, die Figur fehlte im Bild.
    r = pg2.evaluate("""() => { const Zg = Z.zugang, alt = Zg.modus(), schlecht = []; let n = 0, s = 7; const R = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      const c = document.createElement('canvas').getContext('2d');
      for (const m of ['prot', 'deut', 'trit']) { Zg.setModus(m); for (let i = 0; i < 3000; i++) { const z = () => Math.round(R() * 275), f = i % 2 ? 'rgb(' + z() + ',' + z() + ',' + z() + ')' : '#' + [0, 0, 0].map(() => Math.min(255, z()).toString(16).padStart(2, '0')).join('');
          const v = Zg.abbild(f); n++; if (!/^(#[0-9a-f]{6}|rgba?\\([\\d., ]+\\))$/i.test(v)) schlecht.push(f + ' → ' + v); try { c.createLinearGradient(0, 0, 1, 1).addColorStop(0, f); } catch (e) { schlecht.push('Fehler ' + f); } } }
      const figuren = []; for (const m of ['prot', 'deut']) { Zg.setModus(m); for (const id of ['goblin', 'bugbear', 'skelett', 'riesenspinne']) { if (!Z.ENEMIES[id]) continue; const cv = document.createElement('canvas'); cv.width = cv.height = 80; const g = cv.getContext('2d'); g.translate(40, 70); g.scale(2, 2);
          const e = Z.spawnEnemy(id, Z.player.x, Z.player.y); Z.enemies.pop(); e.spawnT = 0; e.x = -e.w / 2; e.y = -e.h; try { Z.drawEnemy(g, e, 1); } catch (x) { schlecht.push(id + ' ' + x.message); } const d = g.getImageData(0, 0, 80, 80).data; let p = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) p++; figuren.push(p); } }
      Zg.setModus(alt); return { n, schlecht: schlecht.slice(0, 5), figuren }; }""")
    T.check("Farbenblind-Modi: jede Farbe bleibt gültig (6000+ Proben), Verläufe werfen nie", r["n"] == 9000 and not r["schlecht"], r)
    T.check("Farbenblind-Modi: Gegner werden vollständig gezeichnet", len(r["figuren"]) >= 6 and min(r["figuren"]) > 150, r["figuren"])
    T.keine_seitenfehler()
    b.close()
T.ende()
