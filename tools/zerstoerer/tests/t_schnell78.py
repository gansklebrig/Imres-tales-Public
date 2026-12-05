"""W78 Schnell (schnell78.js): schneller zeichnen ohne sichtbaren Unterschied.
1) Gleiches Bild: bei angehaltener Welt, fester Zeit und fester Zufallsfolge malt das Spiel mit und ohne W78 (fast)
   dasselbe Bild – Lager und ein Gebiet, Stufe „Hoch“; höchstens 0,5 % der Pixel weichen um mehr als 8 Stufen ab.
2) Die Abkürzung greift: deckende Ebenen-Streifen ohne Alphakanal.
3) Schalter aus: keine Abkürzung mehr; Schalter in „Grafik & Leistung“ vorhanden.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("schnell78")
HELFER = """() => {
  const g0 = Z.frameGate; window.__s78stop = false;
  Z.frameGate = function () { if (window.__s78stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__s78bild = on => {
    Z.settings.schnell78 = on; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length;
    for (let i = 0; i < 25; i++) {
      let s = 777; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0 + 1 + i; G.render(c, cv.width, cv.height, 0); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    G.time = t0; return c.getImageData(0, 0, cv.width, cv.height).data;
  };
  window.__s78diff = () => {
    const A = __s78bild(false), B = __s78bild(true), A2 = __s78bild(false); let n = 0, r = 0;
    for (let i = 0; i < A.length; i += 4) { let m = 0, m2 = 0; for (let k = 0; k < 3; k++) { m = Math.max(m, Math.abs(A[i + k] - B[i + k])); m2 = Math.max(m2, Math.abs(A[i + k] - A2[i + k])); } if (m > 8) n++; if (m2 > 8) r++; }
    Z.settings.schnell78 = true; return { abw: 100 * n / (A.length / 4), rauschen: 100 * r / (A.length / 4) };
  };
}"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.schnell78 && Z.schnell78.an() && Z.settings.schnell78 === true"))
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: 2, fpsCap: 0 }); Z.applyGfx(); }")
    pg.evaluate(HELFER)
    pg.wait_for_timeout(1500)

    # ---------- 1) gleiches Bild im Lager ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s78stop = true; }")
    d = pg.evaluate("__s78diff()")
    T.check("Lager: Bild mit und ohne W78 gleich (≤ 0,5 % Pixel > 8 Stufen)", d["abw"] - d["rauschen"] <= 0.5, d)
    pg.evaluate("() => { window.__s78stop = false; }")

    # ---------- Gebiet ----------
    lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }")
    T.check("Gebiet geladen", warte(pg, "!!Z.level && Z.level.id === 'torhof'", 5000))
    pg.wait_for_timeout(4000)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s78stop = true; }")
    d2 = pg.evaluate("__s78diff()")
    T.check("Gebiet: Bild mit und ohne W78 gleich (≤ 0,5 % Pixel > 8 Stufen)", d2["abw"] - d2["rauschen"] <= 0.5, d2)
    st = pg.evaluate("Z.schnell78.stand()")
    T.check("deckende Ebenen-Streifen ohne Alphakanal", (st.get("opak") or 0) > 0, st)

    # ---------- 3) Schalter aus ----------
    pg.evaluate("() => { Z.settings.schnell78 = false; }")
    T.check("Schalter aus: keine Abkürzung", not pg.evaluate("Z.schnell78.an()") and pg.evaluate("(() => { const t = document.createElement('canvas'); t.width = t.height = 4; t.getContext('2d').fillRect(0, 0, 4, 4); return Z.schnell78.opak(t) === t; })()"))
    pg.evaluate("() => { Z.settings.schnell78 = true; window.__s78stop = false; }")
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.graphics(); }")
    T.check("Schalter in Grafik & Leistung", warte(pg, "!!document.querySelector('#modal [data-w78]') && document.querySelector('#modal [data-w78]').checked", 3000))
    pg.evaluate("() => Z.ui.modalOpen && Z.ui.close()")

    T.keine_seitenfehler()
    b.close()
T.ende()
