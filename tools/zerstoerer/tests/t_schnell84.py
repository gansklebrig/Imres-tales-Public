"""W84 Schnell (schnell84.js): Hintergrund nur dort malen, wo er durch Mauer und Fels zu sehen ist.
1) Gleiches Bild: bei angehaltener Welt, fester Zeit und Zufallsfolge malt das Spiel mit und ohne W84 (fast) dasselbe
   Bild – Torhof (Fenster, Himmel, ferne Ebene, Bilderbuchseite) und Zinnen, Stufe „Hoch“ und „Mittel“; höchstens
   0,1 % der Pixel weichen um mehr als 6 Stufen ab; der Clip greift.
2) Nichts Sichtbares fehlt: jedes nicht ganz deckende Pixel der Kachel-Chunks liegt innerhalb der Clip-Rechtecke.
3) Kamera verschoben (Zeit steht, Zwischenspeicher nur teilweise gemalt): gleiches Bild wie ohne W84 (≤ 0,5 %).
4) Laufende Zeit: Zwischenspeicher werden teilweise neu gemalt; höchstens 8 Clip-Rechtecke.
5) Schalter: „Schneller zeichnen“ aus (Z.settings.schnell78) oder Z.settings.schnell84 aus → kein Clip.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("schnell84")
HELFER = """() => {
  const g0 = Z.frameGate; window.__s84stop = false;
  Z.frameGate = function () { if (window.__s84stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__s84bild = (on, dx) => {
    Z.settings.schnell84 = on; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length, cx = Z.cam.x;
    for (let i = 0; i < 8; i++) {
      let s = 777; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0 + 1 + i; if (dx && i >= 5) Z.cam.x = cx + dx * (i - 4); G.render(c, cv.width, cv.height, 0); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    const d = c.getImageData(0, 0, cv.width, cv.height).data; Z.cam.x = cx; G.time = t0; return d;
  };
  const cmp = (A, B) => { let n = 0; for (let i = 0; i < A.length; i += 4) { let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(A[i + k] - B[i + k])); if (m > 6) n++; } return 100 * n / (A.length / 4); };
  window.__s84diff = (dx) => {
    const c0 = Z.schnell84.stand().clip;
    const A = __s84bild(false, dx), B = __s84bild(true, dx), A2 = __s84bild(false, dx);
    const clip = Z.schnell84.stand().clip - c0;
    Z.settings.schnell84 = true; return { abw: +cmp(A, B).toFixed(4), rauschen: +cmp(A, A2).toFixed(4), clip };
  };
  /* nicht ganz deckende Chunk-Pixel außerhalb der Clip-Rechtecke (Bildschirmpixel) */
  window.__s84leck = () => {
    const G = Z.gfx; Z.settings.schnell84 = true; for (let i = 0; i < 30; i++) G.render(c, cv.width, cv.height, 1 / 60);
    const W = cv.width, H = cv.height, inR = new Uint8Array(W * H), A = new Uint8Array(W * H);
    const S = G.scale, cam = Z.cam, me = Math.round(-cam.x * S), mf = Math.round(-cam.y * S), a = S * Z.TILE;
    const st = Z.schnell84.stand(), R = Z.schnell84.rechtecke() || [];
    for (const r of R) { const X0 = Math.max(0, Math.floor(a * r[0] + me) - 2), Y0 = Math.max(0, Math.floor(a * r[1] + mf) - 2), X1 = Math.min(W, Math.ceil(a * r[2] + me) + 2), Y1 = Math.min(H, Math.ceil(a * r[3] + mf) + 2);
      for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) inR[y * W + x] = 1; }
    let dev = 0;
    for (const [k, ch] of G.chunks) { if (!ch.dev) continue; dev++;
      const d = ch.cv.getContext('2d').getImageData(0, 0, ch.cv.width, ch.cv.height).data, X0 = ch.dev.gx + me, Y0 = ch.dev.gy + mf, w = ch.cv.width;
      for (let y = 0; y < ch.cv.height; y++) { const Y = Y0 + y; if (Y < 0 || Y >= H) continue; for (let x = 0; x < w; x++) { const X = X0 + x; if (X < 0 || X >= W) continue; if (d[(y * w + x) * 4 + 3] === 255) A[Y * W + X] = 1; } } }
    let leck = 0, deck = 0, drin = 0; for (let i = 0; i < W * H; i++) { if (A[i]) deck++; if (inR[i]) drin++; if (!A[i] && !inR[i]) leck++; }
    return { leck, deckt: +(100 * deck / W / H).toFixed(1), gemalt: +(100 * drin / W / H).toFixed(1), rechtecke: R.length, dev, stand: st };
  };
  window.__s84lauf = (n) => { const s0 = Z.schnell84.stand(); for (let i = 0; i < n; i++) Z.gfx.render(c, cv.width, cv.height, 1 / 60); const s = Z.schnell84.stand();
    return { clip: s.clip - s0.clip, teil: s.speicherTeil - s0.speicherTeil, nach: s.speicherNachgeholt - s0.speicherNachgeholt, rechtecke: s.rechtecke }; };
}"""
GFX = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: %d, fpsCap: 0 }); Z.applyGfx(); }"

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.schnell84 && Z.schnell84.an() && Z.settings.schnell84 === true"))
    pg.evaluate(GFX % 2)
    pg.evaluate(HELFER)
    lauf_starten(pg)

    for gebiet in ("torhof", "zinnen"):
        pg.evaluate("(a) => { window.__s84stop = false; Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area(a); }", gebiet)
        T.check("%s geladen" % gebiet, warte(pg, "!!Z.level && Z.level.id === '%s'" % gebiet, 5000))
        pg.wait_for_timeout(3000)
        for stufe, name in ((2, "Hoch"), (1, "Mittel")):
            pg.evaluate(GFX % stufe)
            pg.wait_for_timeout(300)
            pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s84stop = true; }")
            d = pg.evaluate("__s84diff(0)")
            T.check("%s/%s: Bild mit und ohne W84 gleich (≤ 0,1 %% Pixel > 6 Stufen), Clip greift" % (gebiet, name), d["abw"] - d["rauschen"] <= 0.1 and d["clip"] > 0, d)
            pg.evaluate("() => { window.__s84stop = false; }")
        pg.evaluate(GFX % 2)
        pg.wait_for_timeout(300)
        pg.evaluate("() => { window.__s84stop = true; }")
        lk = pg.evaluate("__s84leck()")
        T.check("%s: alle durchsichtigen Chunk-Pixel liegen im Clip (nichts Sichtbares fehlt), Mauer spart Fläche" % gebiet, lk["leck"] == 0 and lk["dev"] > 0 and lk["gemalt"] < 90, {k: lk[k] for k in ("leck", "deckt", "gemalt", "rechtecke", "dev")})
        d2 = pg.evaluate("__s84diff(5)")
        T.check("%s: Kamera wandert (Speicher teilweise gemalt) – gleiches Bild wie ohne W84 (≤ 0,5 %%)" % gebiet, d2["abw"] - d2["rauschen"] <= 0.5, d2)
        pg.evaluate("() => { window.__s84stop = false; }")

    pg.wait_for_timeout(200)
    pg.evaluate("() => { window.__s84stop = true; }")
    r = pg.evaluate("__s84lauf(48)")
    T.check("laufende Zeit: Clip in jedem Bild, Speicher teilweise neu gemalt, höchstens 8 Rechtecke", r["clip"] == 48 and r["teil"] >= 4 and r["rechtecke"] <= 8, r)

    # ---------- Schalter ----------
    pg.evaluate("() => { Z.settings.schnell78 = false; }")
    k1 = pg.evaluate("__s84lauf(6)")
    pg.evaluate("() => { Z.settings.schnell78 = true; Z.settings.schnell84 = false; }")
    k2 = pg.evaluate("__s84lauf(6)")
    pg.evaluate("() => { Z.settings.schnell84 = true; }")
    k3 = pg.evaluate("__s84lauf(6)")
    T.check("„Schneller zeichnen“ aus oder schnell84 aus → kein Clip; wieder an → Clip", k1["clip"] == 0 and k2["clip"] == 0 and k3["clip"] == 6, [k1, k2, k3])
    pg.evaluate("() => { window.__s84stop = false; }")

    T.keine_seitenfehler()
    b.close()
T.ende()
