"""W79 Schnell (schnell79.js): Hintergrund zwischenspeichern ohne sichtbaren Unterschied.
1) Gleiches Bild: bei angehaltener Welt, fester Zeit und Zufallsfolge malt das Spiel mit und ohne W79 (fast) dasselbe
   Bild – Torhof (Himmel + ferne Ebene + durchsichtige Bilderbuchseite) und Glutgebiet (deckende Seite), Stufe „Hoch“;
   höchstens 0,1 % der Pixel weichen um mehr als 6 Stufen ab. Die Zwischenspeicher greifen.
2) Kamera verschoben (Zeit steht): der Speicher wird nur verschoben kopiert und gleicht dem frisch gemalten Bild.
3) Laufende Zeit: neu gemalt wird höchstens 15-mal je Sekunde (bei 60 Bildern/s jedes 4. Bild).
4) Schalter: „Schneller zeichnen“ aus (Z.settings.schnell78) oder Z.settings.schnell79 aus → kein Speicher;
   Stufe Handheld → kein Speicher.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("schnell79")
HELFER = """() => {
  const g0 = Z.frameGate; window.__s79stop = false;
  Z.frameGate = function () { if (window.__s79stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__s79bild = (on, dx) => {
    Z.settings.schnell79 = on; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length, cx = Z.cam.x;
    for (let i = 0; i < 6; i++) {
      let s = 777; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0 + 1 + i; if (dx && i === 5) Z.cam.x = cx + dx; G.render(c, cv.width, cv.height, 0); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    const d = c.getImageData(0, 0, cv.width, cv.height).data; Z.cam.x = cx; G.time = t0; return d;
  };
  const cmp = (A, B) => { let n = 0; for (let i = 0; i < A.length; i += 4) { let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(A[i + k] - B[i + k])); if (m > 6) n++; } return 100 * n / (A.length / 4); };
  window.__s79diff = (dx) => {
    const A = __s79bild(false, dx), B = __s79bild(true, dx), A2 = __s79bild(false, dx);
    Z.settings.schnell79 = true; return { abw: +cmp(A, B).toFixed(4), rauschen: +cmp(A, A2).toFixed(4) };
  };
  window.__s79lauf = (n) => { const st0 = Z.schnell79.stand(); for (let i = 0; i < n; i++) Z.gfx.render(c, cv.width, cv.height, 1 / 60); const st = Z.schnell79.stand();
    return { neu: st.seiteNeu - st0.seiteNeu + st.ferneNeu - st0.ferneNeu, kopie: st.seiteKopie - st0.seiteKopie + st.ferneKopie - st0.ferneKopie }; };
}"""
HOCH = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: %d, fpsCap: 0 }); Z.applyGfx(); }"

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.schnell79 && Z.schnell79.an() && Z.settings.schnell79 === true"))
    pg.evaluate(HOCH % 2)
    pg.evaluate(HELFER)
    lauf_starten(pg)

    # ---------- 1) + 2) Torhof: Himmel, ferne Ebene, durchsichtige Seite ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }")
    T.check("Torhof geladen", warte(pg, "!!Z.level && Z.level.id === 'torhof'", 5000))
    pg.wait_for_timeout(3000)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s79stop = true; }")
    d = pg.evaluate("__s79diff(0)")
    T.check("Torhof: Bild mit und ohne W79 gleich (≤ 0,1 % Pixel > 6 Stufen)", d["abw"] - d["rauschen"] <= 0.1, d)
    st = pg.evaluate("Z.schnell79.stand()")
    T.check("Torhof: Zwischenspeicher greifen (ferne Ebene, Seite)", (st["fernePuffer"] and st["ferneKopie"] > 0 or not pg.evaluate("!!(Z.zeitHimmel && Z.zeitHimmel.ok())")) and st["seitePuffer"] and st["seiteKopie"] > 0, (st, pg.evaluate("({lvl: Z.gq && Z.gq.level, lean: Z.gq && Z.gq.lean, zeit: Z.zeit && Z.zeit.phase, nord: !!(Z.level && Z.level.aurora), uhr: new Date().toISOString()})")))
    d2 = pg.evaluate("__s79diff(9)")
    T.check("Kamera verschoben: verschobene Kopie gleicht dem frisch gemalten Bild (≤ 0,5 % Pixel > 6 Stufen)", d2["abw"] - d2["rauschen"] <= 0.5, d2)
    pg.evaluate("() => { window.__s79stop = false; }")
    pg.wait_for_timeout(200)
    pg.evaluate("() => { window.__s79stop = true; }")
    r = pg.evaluate("__s79lauf(48)")
    eb = 2 if pg.evaluate("!!(Z.zeitHimmel && Z.zeitHimmel.ok())") else 1  # ohne passenden Himmel (Polarlicht) nur die Seite zwischengespeichert
    T.check("laufende Zeit: höchstens 15-mal je Sekunde neu gemalt (je Ebene jedes 4. Bild)", r["neu"] <= eb * 13 and r["kopie"] >= eb * 34, r)

    # ---------- Glutgebiet: deckende Bilderbuchseite ----------
    pg.evaluate("() => { window.__s79stop = false; Z.ui.modalOpen && Z.ui.close(); __z.area('glut'); }")
    T.check("Glutgebiet geladen", warte(pg, "!!Z.level && Z.level.id === 'glut'", 5000))
    pg.wait_for_timeout(3000)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s79stop = true; }")
    d3 = pg.evaluate("__s79diff(0)")
    T.check("Glut: Bild mit und ohne W79 gleich (≤ 0,1 % Pixel > 6 Stufen)", d3["abw"] - d3["rauschen"] <= 0.1, d3)
    st = pg.evaluate("Z.schnell79.stand()")
    T.check("Glut: Seitenspeicher greift", st["seiteKopie"] > 0 and st["seitePuffer"], st)

    # ---------- 4) Schalter und Handheld ----------
    k0 = pg.evaluate("__s79lauf(1)")
    pg.evaluate("() => { Z.settings.schnell78 = false; }")
    k1 = pg.evaluate("__s79lauf(6)")
    pg.evaluate("() => { Z.settings.schnell78 = true; Z.settings.schnell79 = false; }")
    k2 = pg.evaluate("__s79lauf(6)")
    pg.evaluate("() => { Z.settings.schnell79 = true; }")
    T.check("„Schneller zeichnen“ aus → kein Speicher; schnell79 aus → kein Speicher", k1["neu"] + k1["kopie"] == 0 and k2["neu"] + k2["kopie"] == 0 and not pg.evaluate("Z.settings.schnell78 = false, Z.schnell79.an()"), [k0, k1, k2])
    pg.evaluate("() => { Z.settings.schnell78 = true; }")
    pg.evaluate(HOCH % 0)
    pg.wait_for_timeout(400)
    k3 = pg.evaluate("__s79lauf(6)")
    T.check("Stufe Handheld: kein Speicher", k3["neu"] + k3["kopie"] == 0, k3)
    pg.evaluate(HOCH % 2)
    pg.evaluate("() => { window.__s79stop = false; }")

    T.keine_seitenfehler()
    b.close()
T.ende()
