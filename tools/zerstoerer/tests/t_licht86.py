"""W86 Licht (licht86.js): Lichtkarte zweistufig hochskaliert, feste Überlagerungen vorgerechnet, Schein zwischengespeichert,
Clip der Strahlenschatten verkleinert.
1) Gleiches Bild: bei angehaltener Welt, fester Zeit und Zufallsfolge malt das Spiel mit und ohne W86 (fast) dasselbe Bild –
   Lager, Torhof und Zinnen, Stufe „Hoch“, „Mittel“ und „Handheld“; höchstens 0,3 % der Pixel weichen um mehr als 6 Stufen
   ab, keine um mehr als 24; der zweistufige Weg greift.
2) Keine Blöcke/Treppen: Sprung an 2-px-Grenzen höchstens 1,5 Farbstufen größer als ohne W86 (Kantenmaß).
3) Kleines Hochkant- und Querformat (412×860, 860×412): ebenso gleich.
4) Schalter: „Schneller zeichnen“ aus (Z.settings.schnell78) oder Z.settings.licht86 aus → alter Weg; wieder an → neuer Weg.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("licht86")
HELFER = """() => {
  const g0 = Z.frameGate; window.__l86stop = false;
  Z.frameGate = function () { if (window.__l86stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__l86bild = (on) => {
    Z.settings.licht86 = on; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length;
    for (let i = 0; i < 8; i++) {
      let s = 777; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0 + 1 + i; G.render(c, cv.width, cv.height, 0); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    const d = c.getImageData(0, 0, cv.width, cv.height).data; G.time = t0; return d;
  };
  /* Kantenmaß: mittlerer Sprung zwischen Nachbarpixeln an geraden Grenzen (x=2k|2k+1) minus an ungeraden – Blöcke heben ihn */
  const kante = (A, W, H) => { let g = 0, u = 0, n = 0; for (let y = 0; y < H; y += 3) for (let x = 2; x < W - 2; x += 2) { const i = (y * W + x) * 4; g += Math.abs(A[i] - A[i - 4]) + Math.abs(A[i + 1] - A[i - 3]); u += Math.abs(A[i + 4] - A[i]) + Math.abs(A[i + 5] - A[i + 1]); n++; } return (g - u) / n; };
  window.__l86diff = () => {
    const h0 = Z.licht86.stand().hoch;
    const A = __l86bild(false), B = __l86bild(true), A2 = __l86bild(false);
    const hoch = Z.licht86.stand().hoch - h0;
    let n = 0, mx = 0, r = 0;
    for (let i = 0; i < A.length; i += 4) { let m = 0, m2 = 0; for (let k = 0; k < 3; k++) { m = Math.max(m, Math.abs(A[i + k] - B[i + k])); m2 = Math.max(m2, Math.abs(A[i + k] - A2[i + k])); } if (m > 6) n++; if (m2 <= 2 && m > mx) mx = m; if (m2 > 6) r++; }
    Z.settings.licht86 = true; const px = A.length / 4;
    return { abw: +(100 * n / px).toFixed(4), rauschen: +(100 * r / px).toFixed(4), max: mx, hoch, kanteAus: +kante(A, cv.width, cv.height).toFixed(3), kanteAn: +kante(B, cv.width, cv.height).toFixed(3) };
  };
  window.__l86lauf = (n) => { const s0 = Z.licht86.stand().hoch; for (let i = 0; i < n; i++) Z.gfx.render(c, cv.width, cv.height, 1 / 60); return Z.licht86.stand().hoch - s0; };
}"""
GFX = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: %d, fpsCap: 0 }); Z.applyGfx(); }"


def vergleich(pg, was):
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__l86stop = true; }")
    d = pg.evaluate("__l86diff()")
    pg.evaluate("() => { window.__l86stop = false; }")
    T.check("%s: Bild mit und ohne W86 gleich (≤ 0,3 %% Pixel > 6 Stufen, keins > 24 außer Rauschen), zweistufig" % was, d["abw"] - d["rauschen"] <= 0.3 and (d["max"] <= 24 or d["abw"] <= max(d["rauschen"], 0.05)) and d["hoch"] > 0, d)
    T.check("%s: keine Blöcke/Treppen (Kantenmaß an 2-px-Grenzen höchstens 1,5 Stufen über ohne W86)" % was, d["kanteAn"] - d["kanteAus"] <= 1.5, {k: d[k] for k in ("kanteAus", "kanteAn")})


with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.licht86 && Z.licht86.an() && Z.settings.licht86 === true"))
    pg.evaluate(HELFER)
    for stufe, name in ((2, "Hoch"), (1, "Mittel"), (0, "Handheld")):
        pg.evaluate(GFX % stufe); pg.wait_for_timeout(600)
        vergleich(pg, "Lager/%s" % name)
    lauf_starten(pg)
    for gebiet in ("torhof", "zinnen"):
        pg.evaluate("(a) => { window.__l86stop = false; Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area(a); }", gebiet)
        T.check("%s geladen" % gebiet, warte(pg, "!!Z.level && Z.level.id === '%s'" % gebiet, 5000))
        pg.wait_for_timeout(2500)
        for stufe, name in ((2, "Hoch"), (1, "Mittel"), (0, "Handheld")):
            pg.evaluate(GFX % stufe); pg.wait_for_timeout(500)
            vergleich(pg, "%s/%s" % (gebiet, name))
    pg.evaluate(GFX % 2)

    # ---------- Schalter ----------
    pg.wait_for_timeout(200)
    pg.evaluate("() => { window.__l86stop = true; }")
    pg.evaluate("() => { Z.settings.schnell78 = false; }")
    k1 = pg.evaluate("__l86lauf(6)")
    pg.evaluate("() => { Z.settings.schnell78 = true; Z.settings.licht86 = false; }")
    k2 = pg.evaluate("__l86lauf(6)")
    pg.evaluate("() => { Z.settings.licht86 = true; }")
    k3 = pg.evaluate("__l86lauf(6)")
    T.check("„Schneller zeichnen“ aus oder licht86 aus → alter Weg; wieder an → zweistufig", k1 == 0 and k2 == 0 and k3 == 6, [k1, k2, k3])
    pg.evaluate("() => { window.__l86stop = false; }")
    T.keine_seitenfehler()

    # ---------- kleine Formate ----------
    for vw, vh in ((412, 860), (860, 412)):
        p2 = T.seite(b, "f%d" % vw, vw, vh)
        zum_lager(p2)
        p2.evaluate(HELFER)
        lauf_starten(p2)
        p2.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }")
        warte(p2, "!!Z.level && Z.level.id === 'torhof'", 5000)
        p2.wait_for_timeout(2500)
        for stufe, name in ((2, "Hoch"), (0, "Handheld")):
            p2.evaluate(GFX % stufe); p2.wait_for_timeout(500)
            vergleich(p2, "%d×%d Torhof/%s" % (vw, vh, name))
    T.keine_seitenfehler()
    b.close()
T.ende()
