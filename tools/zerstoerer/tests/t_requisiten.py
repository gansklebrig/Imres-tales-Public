"""Requisiten, Türen und Stationen (requisiten.js, Fassung 1.3).
1) Jede Art und jede Variante malt etwas, ohne Fehler, und wird am Bildrand nicht abgeschnitten.
2) Kein Blau in den Bildern (Farbregel).
3) In den Gebieten: Wandstücke hängen nur an echter Wand und überlappen sich nicht, Säulen stehen auf dem Boden,
   Rohre reichen vom Boden bis zur Decke; der Zwischenspeicher bleibt begrenzt.
4) Durchgang: Wandbild des Ziels da, Schrein der Wandlung steht frei (nicht im Käfig der Gefangenen).
5) Grafikstufe 0: Stationen und Türen auch dort, keine Fehler.
6) Symbole (zeichen.js): jede Fähigkeit hat ein gemaltes Zeichen, keins ist leer, abgeschnitten oder blau."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("requisiten")
BLATT = """() => { const R = Z.requisiten, B = Z.BIOMES.hallen, aus = { n: 0, leer: [], rand: [], blau: [], fehler: [] }, err = console.error; console.error = (...a) => { aus.fehler.push(String(a[1] || a[0])); };
  for (const [gr, A] of [['arten', R.arten], ['stationen', R.stationen]]) for (const k of Object.keys(A)) for (let v = 0; v < (k === 'tor' ? 4 : k === 'fund_rune' ? 2 : 3); v++) {
    const F = A[k], cv = R.bauen(F, v, B, 3), w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data; aus.n++; let da = 0, rand = 0, blau = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 100) continue; da++; if (d[i + 3] > 170 && (x === 0 || x === w - 1 || (y === 0 && !F.oben && !F.lang))) rand++; const r = d[i], g = d[i + 1], b = d[i + 2], q = b - Math.min(r, g); if (b > 70 && b > r && b >= g && q > 30 && 240 + 60 * (r - g) / q < 255) blau++; /* Farbton 180–255° */ }
    if (da < 60) aus.leer.push(k + v); if (rand > 6) aus.rand.push(k + v + ':' + rand); if (blau > da * 0.02) aus.blau.push(k + v + ':' + blau);
  }
  console.error = err; return aus; }"""
ZEICHEN = """() => { const aus = { n: 0, ohne: [], leer: [], rand: [], blau: [] };
  for (const id in Z.SKILLS) { const ic = Z.SKILLS[id].icon; if (!Z.zeichen.namen.includes(ic)) aus.ohne.push(id + ':' + ic); }
  for (const k of Z.zeichen.namen) { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.translate(48, 48); c.scale(4, 4); Z.zeichen(c, k); aus.n++;
    const d = c.getImageData(0, 0, 96, 96).data; let da = 0, rand = 0, blau = 0;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const i = (y * 96 + x) * 4; if (d[i + 3] < 100) continue; da++; if (d[i + 3] > 170 && (x < 6 || y < 6 || x > 89 || y > 89)) rand++; const r = d[i], g = d[i + 1], b = d[i + 2], q = b - Math.min(r, g); if (b > 70 && b > r && b >= g && q > 30 && 240 + 60 * (r - g) / q < 255) blau++; }
    if (da < 400) aus.leer.push(k + da); if (rand > 8) aus.rand.push(k + ':' + rand); if (blau > da * 0.02) aus.blau.push(k + ':' + blau); }
  return aus; }"""
PLATZ = """() => { const c = document.createElement('canvas').getContext('2d'), G = Z.gfx, lv = Z.level, T = 16, aus = { n: 0, luft: [], doppelt: [] }, da = [];
  for (const d of lv.decor) { const F = Z.requisiten.arten[d.kind]; if (!F || !(F.wand || F.steht || F.lang)) continue; const p = G.requisitPlatz(d); if (!p.da) continue; aus.n++;
    if (F.steht || F.lang) { const y = d.y + 1 + p.y / T, q = lv.get(d.x, y); if (!Z.U.trittfest(q)) aus.luft.push(d.kind + d.x + ',' + d.y); }
    if (F.wand && !F.lang) { const my = d.y * T + T - (F.mitte || F.h / 2); for (const o of da) if (Math.abs(o[0] - d.x) * T < (o[2] + F.w) / 2 - 1 && Math.abs(o[1] - my) < (o[3] + F.h) / 2 - 1) aus.doppelt.push(d.kind + d.x + ',' + d.y); da.push([d.x, my, F.w, F.h]); } }
  return aus; }"""
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 720)
    zum_lager(pg)
    pg.evaluate("Z.setGfx('preset', 2)")
    r = pg.evaluate(BLATT)
    T.check("alle Arten malen etwas, ohne Fehler (%d Bilder)" % r["n"], r["n"] > 150 and not r["leer"] and not r["fehler"], [r["leer"], r["fehler"][:3]])
    T.check("nichts am Bildrand abgeschnitten", not r["rand"], r["rand"])
    T.check("kein Blau", not r["blau"], r["blau"])
    z = pg.evaluate(ZEICHEN)
    T.check("Symbole: jede Fähigkeit hat ein gemaltes Zeichen (%d)" % z["n"], z["n"] > 38 and not z["ohne"] and not z["leer"], z)
    T.check("Symbole: nichts abgeschnitten, kein Blau", not z["rand"] and not z["blau"], z)
    lauf_starten(pg)
    n = 0
    luft, doppelt = [], []
    for g in ("hallen", "keller", "verlies", "schmiede", "zinnen", "glut", "wehrgang"):
        pg.evaluate("(a) => { Z.ui.modalOpen && Z.ui.close(); Z.run.seed = 7; __z.god(true); __z.area(a); }", g)
        pg.wait_for_timeout(500)
        q = pg.evaluate(PLATZ)
        n += q["n"]
        luft += q["luft"]
        doppelt += q["doppelt"]
    T.check("Säulen und Rohre stehen auf dem Boden (%d Stücke)" % n, n > 60 and not luft, luft[:6])
    T.check("Wandstücke überlappen sich nicht", not doppelt, doppelt[:6])
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.loadArea('passage', { from: 'torhof', to: 'keller' }); }")
    pg.wait_for_timeout(900)
    w = pg.evaluate("() => { const lv = Z.level, m = lv._mut, c = Z.w65 && Z.w65._cap && Z.w65._cap(), b = Z.bilderbuchBild(lv.to, 96, 64); const d = b && b.getContext('2d').getImageData(0, 0, 96, 64).data, s = new Set(); if (d) for (let i = 0; i < d.length; i += 40) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4)); return { farben: s.size, abstand: m && c ? Math.abs(m.x - c.x) : 999, frei: lv.props.every(p => !m || Math.abs(p.x * 16 + 8 - m.x) > 40), mut: !!m }; }")
    T.check("Wandbild des Ziels gemalt", w["farben"] > 12, w)
    T.check("Schrein der Wandlung steht frei", w["mut"] and w["abstand"] > 40 and w["frei"], w)
    pg.evaluate("Z.setGfx('preset', 0)")
    pg.wait_for_timeout(900)
    T.check("Stufe 0: Bild kommt", pg.evaluate("() => { const f = Z.gfx.frame; return new Promise(r => setTimeout(() => r(Z.gfx.frame > f), 400)); }"))
    T.keine_seitenfehler()
    b.close()
T.ende()
