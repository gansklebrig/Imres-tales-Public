"""W87 Schnell (schnell87.js): Vordergrundstücke vorgerechnet, Ultra-Leuchten halb aufgelöst nur wo es beiträgt,
Sichtnebel höchstens 20-mal je Sekunde, Hitzeschleier als einfarbige Streifen.
1) Gleiches Bild: angehaltene Welt, feste Zufallsfolge, Zeit läuft je Bild 1/60 s – mit und ohne W87 (fast) dasselbe Bild
   (Glut Hoch/Mittel/Handheld, Torhof Hoch und Ultra): höchstens 0,3 % der Pixel weichen um mehr als 6 Stufen ab, keins um
   mehr als 24 (außer Rauschen); keine Blöcke/Treppen (Kantenmaß an 2-px-Grenzen).
2) Die Teile greifen: Hitzeschleier (Glut), Nebel wird über 7 Bilder höchstens 3-mal neu gerechnet, Leuchten auf Ultra.
3) Vordergrundstück vorgerechnet = direkt gefiltert vergrößert (auch gespiegelt), höchstens 3 Stufen Abweichung im Mittel.
4) Kleines Hoch- und Querformat (412×860, 860×412): ebenso gleich.
5) Schalter: „Schneller zeichnen“ aus (Z.settings.schnell78) oder Z.settings.schnell87 aus → alter Weg; wieder an → neu.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("schnell87")
HELFER = """() => {
  const g0 = Z.frameGate; window.__s87stop = false;
  Z.frameGate = function () { if (window.__s87stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__s87bild = (on) => {
    Z.settings.schnell87 = on; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length;
    for (let i = 0; i < 7; i++) {
      let s = 777; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0 + i * 16.7; Date.now = () => 1700000000000 + i * 17;
      try { G.time = 50 + i / 60; G.frame = f0 + 1 + i; G.render(c, cv.width, cv.height, 1 / 60); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    const d = c.getImageData(0, 0, cv.width, cv.height).data; G.time = t0; return d;
  };
  const kante = (A, W, H) => { let g = 0, u = 0, n = 0; for (let y = 0; y < H; y += 3) for (let x = 2; x < W - 2; x += 2) { const i = (y * W + x) * 4; g += Math.abs(A[i] - A[i - 4]) + Math.abs(A[i + 1] - A[i - 3]); u += Math.abs(A[i + 4] - A[i]) + Math.abs(A[i + 5] - A[i + 1]); n++; } return (g - u) / n; };
  window.__s87diff = () => {
    const s0 = Object.assign({}, Z.schnell87.stand()); const fl0 = Z.gfx.off.glanzFlocken; Z.gfx.off.glanzFlocken = true; /* nahe Flocken ziehen frei – Rauschen */
    const A = __s87bild(false), B = __s87bild(true), A2 = __s87bild(false);
    const s1 = Z.schnell87.stand(); Z.gfx.off.glanzFlocken = fl0;
    let n = 0, mx = 0, r = 0, gross = 0;
    for (let i = 0; i < A.length; i += 4) { let m = 0, m2 = 0; for (let k = 0; k < 3; k++) { m = Math.max(m, Math.abs(A[i + k] - B[i + k])); m2 = Math.max(m2, Math.abs(A[i + k] - A2[i + k])); } if (m > 6) n++; if (m2 <= 2 && m > mx) mx = m; if (m2 <= 2 && m > 24) gross++; if (m2 > 6) r++; }
    Z.settings.schnell87 = true; const px = A.length / 4;
    return { abw: +(100 * n / px).toFixed(4), rauschen: +(100 * r / px).toFixed(4), max: mx, gross: +(100 * gross / px).toFixed(4), kanteAus: +kante(A, cv.width, cv.height).toFixed(3), kanteAn: +kante(B, cv.width, cv.height).toFixed(3),
      schleier: s1.schleier - s0.schleier, nebelNeu: s1.nebelNeu - s0.nebelNeu, nebelAlt: s1.nebelAlt - s0.nebelAlt, leuchten: (s1.leuchtFelder > 0 || s1.leuchtLeer > s0.leuchtLeer) };
  };
  window.__s87zaehl = (n) => { const s0 = Object.assign({}, Z.schnell87.stand()); const G = Z.gfx; for (let i = 0; i < n; i++) { G.time += 0.1; G.render(c, cv.width, cv.height, 1 / 60); } const s = Z.schnell87.stand(); return (s.nebelNeu - s0.nebelNeu) + (s.nebelAlt - s0.nebelAlt) + (s.schleier - s0.schleier); };
  /* Vordergrundstück: vorgerechnet gegen direkt (gleiche Transformation, auch gespiegelt) */
  window.__s87vorne = () => {
    const src = document.createElement('canvas'); src.width = 176; src.height = 286; const g = src.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 176, 286); gr.addColorStop(0, '#3a2418'); gr.addColorStop(1, '#c08850'); g.fillStyle = gr; g.fillRect(10, 10, 150, 260); g.fillStyle = '#ffd090'; g.fillRect(60, 40, 30, 80);
    const out = []; for (const sp of [false, true]) {
      const a = document.createElement('canvas'); a.width = a.height = 900; const ca = a.getContext('2d'), b = document.createElement('canvas'); b.width = b.height = 900; const cb = b.getContext('2d');
      for (const [cc, neu] of [[ca, false], [cb, true]]) { cc.fillStyle = '#201814'; cc.fillRect(0, 0, 900, 900); cc.setTransform(3.2, 0, 0, 3.2, 0, 0); cc.translate(20, 10); if (sp) { cc.translate(155, 0); cc.scale(-1, 1); } cc.globalAlpha = 0.8;
        if (!(neu && Z.schnell87.vorne(cc, src, 155, 253, 'pruef' + sp))) cc.drawImage(src, 0, 0, 155, 253); cc.setTransform(1, 0, 0, 1, 0, 0); }
      const A = ca.getImageData(0, 0, 900, 900).data, B = cb.getImageData(0, 0, 900, 900).data; let s = 0, m = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); s += d; if (d > m) m = d; }
      out.push(+(s / (A.length / 4) / 3).toFixed(3)); }
    return out;
  };
}"""
GFX = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: %d, fpsCap: 0 }); Z.applyGfx(); }"


def vergleich(pg, was):
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s87stop = true; }")
    d = pg.evaluate("__s87diff()")
    pg.evaluate("() => { window.__s87stop = false; }")
    T.check("%s: Bild mit und ohne W87 gleich (≤ 0,3 %% Pixel > 6 Stufen, ≤ 0,02 %% > 24 – jeweils über dem Rauschen)" % was, d["abw"] - d["rauschen"] <= 0.3 and d["gross"] <= 0.02, d)
    T.check("%s: keine Blöcke/Treppen (Kantenmaß höchstens 1,5 Stufen über ohne W87)" % was, d["kanteAn"] - d["kanteAus"] <= 1.5, {k: d[k] for k in ("kanteAus", "kanteAn")})
    return d


def gebiet(pg, a):
    pg.evaluate("(a) => { window.__s87stop = false; Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area(a); }", a)
    ok = warte(pg, "!!Z.level && Z.level.id === '%s'" % a, 5000)
    pg.wait_for_timeout(2500)
    return ok


with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.schnell87 && Z.schnell87.an() && Z.settings.schnell87 === true"))
    pg.evaluate(HELFER)
    v = pg.evaluate("__s87vorne()")
    T.check("Vordergrundstück vorgerechnet = direkt vergrößert (auch gespiegelt, mittlere Abweichung ≤ 3 Stufen)", all(x <= 3 for x in v) and pg.evaluate("Z.schnell87.stand().vorneNeu") >= 2, v)
    lauf_starten(pg)
    T.check("Glut geladen", gebiet(pg, "glut"))
    for stufe, name in ((2, "Hoch"), (1, "Mittel"), (0, "Handheld")):
        pg.evaluate(GFX % stufe); pg.wait_for_timeout(500)
        d = vergleich(pg, "Glut/%s" % name)
        if stufe == 2:
            T.check("Glut/Hoch: Hitzeschleier als Streifen, Nebel höchstens 3-mal in 7 Bildern neu", d["schleier"] > 0 and 0 < d["nebelNeu"] <= 3 and d["nebelAlt"] > 0, d)
    T.check("Torhof geladen", gebiet(pg, "torhof"))
    for stufe, name in ((2, "Hoch"), (3, "Ultra")):
        pg.evaluate(GFX % stufe); pg.wait_for_timeout(500)
        d = vergleich(pg, "Torhof/%s" % name)
        if stufe == 3:
            T.check("Torhof/Ultra: Leuchten über den neuen Weg", d["leuchten"], d)
    pg.evaluate(GFX % 2); pg.wait_for_timeout(300)
    T.check("Glut wieder geladen", gebiet(pg, "glut"))

    # ---------- Schalter ----------
    pg.evaluate("() => { window.__s87stop = true; }")
    pg.evaluate("() => { Z.settings.schnell78 = false; }")
    k1 = pg.evaluate("__s87zaehl(4)")
    pg.evaluate("() => { Z.settings.schnell78 = true; Z.settings.schnell87 = false; }")
    k2 = pg.evaluate("__s87zaehl(4)")
    pg.evaluate("() => { Z.settings.schnell87 = true; }")
    k3 = pg.evaluate("__s87zaehl(4)")
    T.check("„Schneller zeichnen“ aus oder schnell87 aus → alter Weg; wieder an → neuer Weg", k1 == 0 and k2 == 0 and k3 > 0, [k1, k2, k3])
    pg.evaluate("() => { window.__s87stop = false; }")
    T.keine_seitenfehler()

    # ---------- kleine Formate ----------
    for vw, vh in ((412, 860), (860, 412)):
        p2 = T.seite(b, "f%d" % vw, vw, vh)
        zum_lager(p2)
        p2.evaluate(HELFER)
        lauf_starten(p2)
        gebiet(p2, "glut")
        for stufe, name in ((2, "Hoch"), (0, "Handheld")):
            p2.evaluate(GFX % stufe); p2.wait_for_timeout(500)
            vergleich(p2, "%d×%d Glut/%s" % (vw, vh, name))
    T.keine_seitenfehler()
    b.close()
T.ende()
