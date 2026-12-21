"""W96 QA (Fassung 1.0): billigere Darstellung der heutigen Module ohne sichtbaren Unterschied.
1) gefahr88: Ausholsterne und runde Geschosse als Bildchen (Z.gfx.off.g96bild = alter Weg) – Getümmel (alle Gegner holen
   aus, 40 Geschosse), Stufe 0 und 2, angehaltene Welt, feste Zeit/Zufallsfolge: neues Bild ≈ altes (Abweichung höchstens
   wenig über dem Rauschen zweier alter Bilder); Bildchen-Zahl begrenzt; Schalter „Schneller zeichnen“ aus → alter Weg.
2) klar89: Leuchtring/Schein der Waffen am Ständer als Bildchen (Z.gfx.off.k96bild = alter Weg) – Lager mit leeren Händen,
   Stufe 0 und 2: Markierungen da, Bild ≈ alter Weg.
3) klar89: Tastensymbol folgt nach Größenwechsel sofort (zwischengespeicherte Lage der Zeichenfläche wird erneuert).
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("qa96")
# drei Bilder (alt, neu, alt) bei angehaltener Welt; zählt Bildpunkte, die neu ≠ alt, obwohl alt = alt (Rauschen herausgerechnet)
VERGLEICH = """(flag) => { const cv = document.getElementById('cv'), c = cv.getContext('2d'), G = Z.gfx; G.off = G.off || {};
  const R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN(), f0 = G.frame, t0 = G.time, np = Z.fx.parts.length;
  const bild = (aus) => { if (flag === 'g88') Z.settings.gefahr88 = aus ? 1 : 0; else G.off[flag] = aus; let d = null;
    for (let i = 0; i < 2; i++) { let s = 4711; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0; G.render(c, cv.width, cv.height, 0); Z.fx.parts.length = np; } finally { Math.random = R0; performance.now = PN; Date.now = DN; } }
    d = c.getImageData(0, 0, cv.width, cv.height).data; return d; };
  const A = bild(true), B = bild(false), A2 = bild(true); if (flag === 'g88') Z.settings.gefahr88 = 1; else G.off[flag] = false; G.time = t0;
  let n = 0, rausch = 0, gross = 0, roh = 0; const px = A.length / 4;
  for (let i = 0; i < A.length; i += 4) { let m = 0, m2 = 0; for (let k = 0; k < 3; k++) { const d = Math.abs(A[i + k] - B[i + k]); if (d > m) m = d; const d2 = Math.abs(A[i + k] - A2[i + k]); if (d2 > m2) m2 = d2; }
    if (m2 > 8) { rausch++; continue; } if (m <= 24) continue;
    /* um höchstens 1 Bildpunkt verschoben (Bildchen sitzen pixelgenau, Drehung in Stufen) zählt nicht als Abweichung */
    const x = (i >> 2) % cv.width, y = ((i >> 2) / cv.width) | 0; let tr = false;
    for (let oy = -1; oy <= 1 && !tr; oy++) for (let ox = -1; ox <= 1 && !tr; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= cv.width || yy >= cv.height) continue;
      const j = (yy * cv.width + xx) * 4; let mm = 0; for (let k = 0; k < 3; k++) { const d = Math.abs(A[j + k] - B[i + k]); if (d > mm) mm = d; } if (mm <= 24) tr = true; }
    roh++; if (!tr) { n++; if (m > 60) gross++; } }
  return { px, roh: +(100 * roh / px).toFixed(3), abw: +(100 * n / px).toFixed(3), gross: +(100 * gross / px).toFixed(3), rausch: +(100 * rausch / px).toFixed(3) }; }"""
STRESS = """() => { const P = Z.player; let n = 0; for (const e of Z.enemies) { if (e.dead || !e.def) continue; const at = (e.def.attacks || e.def.atk || [])[0] || { k: 'shoot', pre: 0.5 };
    e.act = { a: Object.assign({ pre: 0.5, k: 'lunge' }, at), phase: 'pre', t: 0.1 + (n % 5) * 0.08 }; n++; }
  for (let i = 0; i < 40; i++) Z.projs.push({ owner: 'e', x: P.x - 200 + i * 10, y: P.y - 40 - (i % 4) * 12, vx: 120, vy: 10, kind: ['e_pfeil', 'e_stein', 'e_feuer', 'e_gift'][i % 4], r: 3, k: {}, life: 99 });
  return n; }"""
ANHALTEN = """() => { const g0 = Z.frameGate; window.__q96 = true; Z.frameGate = function () { if (window.__q96) return false; return g0 ? g0.apply(this, arguments) : true; }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "pc", 1280, 800)
    zum_lager(pg)

    # ---------- 2) klar89 im Lager (leere Hände: Ständer markiert) ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player; P.slots.a1 = null; P.slots.a2 = null; const r = Z.pickups.filter(p => p.rack).sort((a, b) => a.x - b.x)[0]; if (r) P.x = r.x - 30; }")
    pg.wait_for_timeout(1500)
    for stufe in (0, 2):
        pg.evaluate("(s) => { Z.settings.gfx = Object.assign({}, Z.settings.gfx, { preset: s, fpsCap: 0 }); Z.applyGfx(); }", stufe); pg.wait_for_timeout(700)
        pg.evaluate(ANHALTEN) if stufe == 0 else pg.evaluate("() => { window.__q96 = true; }")
        m = pg.evaluate("() => { const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 0); return Z.klar89.marken(); }")
        T.check("Lager Stufe %d: Waffen am Ständer markiert" % stufe, m["n"] >= 1, m)
        v = pg.evaluate(VERGLEICH, "k96bild")
        T.check("Lager Stufe %d: Leuchtring als Bildchen ≈ alter Weg (≤ 0,15 %% Pixel > 24 Stufen, ≤ 0,02 %% > 60)" % stufe, v["abw"] <= 0.15 and v["gross"] <= 0.02, v)
        pg.evaluate("() => { window.__q96 = false; }")

    # ---------- 3) Tastensymbol nach Größenwechsel ----------
    pg.evaluate("() => { Z.settings.einstieg64 = false; Z.klar89.stand(); for (const k of ['ziel','gegner','fern','falle','truhe','schrift','schrein','haendler','faeh','waffe']) Z.meta.k89.d[k] = 1; }")
    lauf_starten(pg)
    warte(pg, "!!Z.player.onGround", 3000)
    pg.evaluate("""() => { const P = Z.player; __z.god(true); Z.klar89.still(); Z.pickups = Z.pickups.filter(p => p.kind !== 'item'); for (const e of Z.enemies) { e.x = P.x + 4000; e.y = P.y - 2000; e.aware = false; }
      const fy = P.y + P.h, cx = P.x + P.w / 2; let dx = 100; for (const c of [100, -100, 80, -80, 120, -120]) { let g = null; try { g = Z.groundY(cx + c, fy - 2); } catch (_) {} if (g != null && Math.abs(g - fy) < 2) { dx = c; break; } }
      const it = Z.makeItem('kurzschwert', 0, 1); window.__w96 = Z.spawnPickup('item', cx + dx, fy - 2, { it, vx: 0, vy: 0 }); }""")
    MARKE = """() => { const m = document.getElementById('k89marke'), cv = document.getElementById('cv'); if (!m || m.hidden) return null;
      const r = m.getBoundingClientRect(), c = cv.getBoundingClientRect(), p = window.__w96, k = Z.gfx.scale / (cv.width / (parseFloat(cv.style.width) || cv.clientWidth || 1));
      return { mx: Math.round(r.left + r.width / 2), soll: Math.round(c.left + (p.x - Z.cam.x) * k) }; }"""
    ok1 = warte(pg, "!!document.getElementById('k89marke') && !document.getElementById('k89marke').hidden", 4000)
    a = pg.evaluate(MARKE)
    T.check("Tastensymbol über der Waffe", ok1 and a and abs(a["mx"] - a["soll"]) <= 6, a)
    pg.set_viewport_size({"width": 1000, "height": 700}); pg.wait_for_timeout(700)
    a2 = pg.evaluate(MARKE)
    T.check("nach Größenwechsel: Tastensymbol folgt (Lage der Zeichenfläche neu)", a2 and abs(a2["mx"] - a2["soll"]) <= 6, a2)
    pg.set_viewport_size({"width": 1280, "height": 800}); pg.wait_for_timeout(500)

    # ---------- 1) gefahr88 im Getümmel ----------
    for stufe in (0, 2):
        pg.evaluate("(s) => { Z.ui.modalOpen && Z.ui.close(); Z.settings.gfx = Object.assign({}, Z.settings.gfx, { preset: s, fpsCap: 0 }); Z.applyGfx(); __z.god(true); __z.area('glut'); }", stufe)
        warte(pg, "Z.level && Z.level.id === 'glut'", 8000); pg.wait_for_timeout(1500)
        pg.evaluate("""() => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player, E = Z.ENEMIES; const ids = Object.keys(E).filter(k => E[k] && !E[k].boss && !E[k].dummy).slice(0, 10);
          for (let i = 0; i < 50; i++) { try { Z.spawnEnemy(ids[i % ids.length], P.x + ((i % 22) - 11) * 22, P.y - 10 - Math.floor(i / 22) * 8); } catch (e) {} } }""")
        pg.wait_for_timeout(1500)
        pg.evaluate("() => { window.__q96 = true; }")
        n = pg.evaluate(STRESS)
        pg.evaluate("() => { const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 0); }")
        st = pg.evaluate("Z.gefahr88.stand()")
        T.check("Getümmel Stufe %d: viele Ausholsterne und Geschosse im Bild" % stufe, st["ausholen"] >= 10 and st["geschosse"] >= 10, [n, st])
        v = pg.evaluate(VERGLEICH, "g96bild")
        g = pg.evaluate(VERGLEICH, "g88")  # zum Maß: was die ganze Gefahrensprache im selben Bild ausmacht
        T.check("Getümmel Stufe %d: Bildchen ≈ alter Weg (Abweichung > 60 und > 24 Stufen je ≤ 1/3 dessen, was die Gefahrensprache ausmacht; je ±1 Bildpunkt Spiel)" % stufe,
                v["abw"] <= max(0.05, g["abw"] / 3) and v["gross"] <= max(0.02, g["gross"] / 3), [v, g])
        pg.evaluate("() => { for (const e of Z.enemies) e.act = null; Z.projs.length = 0; window.__q96 = false; }")  # Probe-Ausholen wieder weg
    T.check("Bildchen-Zahl begrenzt", pg.evaluate("Z.gefahr88.bildchen()") <= 1500, pg.evaluate("Z.gefahr88.bildchen()"))
    pg.evaluate("() => { window.__q96 = true; Z.settings.schnell78 = false; }")
    v = pg.evaluate(VERGLEICH, "g96bild")
    T.check("„Schneller zeichnen“ aus → alter Weg (Bild gleich)", v["abw"] <= 0.02, v)
    pg.evaluate("() => { Z.settings.schnell78 = true; window.__q96 = false; }")

    T.keine_seitenfehler()
    b.close()
T.ende()
