"""W88 Gefahr (gefahr88.js): Gefahren lesbar machen – nur Darstellung.
1) Modul geladen, Einstellung „Gefahren hervorheben“ standardmäßig an (1), Schicht an Z.drawAfterLight.
2) Feindliche Geschosse aller Arten: werden nach dem Licht nachgezeichnet; Spitzenkontrast (Bild mit/ohne Geschosse) steigt,
   auch für dunkle Brocken (Stein, Bombe, Zahn) und dünne Striche (Nadel, Pfeil) – kleinster Wert über alle Arten deutlich höher.
3) Vorwarnungen: Bodenmarke mit Vorwarnzeit, Boss-Telegraph (Boden, Band, Ring), Gegner im Ausholen, Fallen (Säge, Stacheln,
   Gebietsfalle im Warnzustand) bekommen Marken; wirkende Bodenflächen ihre Kante; ein Bodenlauf bleibt nach seinem Warnband
   bis zur Ankunft der Welle markiert.
4) Spielmechanik unberührt: Zeichnen (auch „stark“) ändert keine Geschoss-, Bodeneffekt- oder Gegnerwerte.
5) Stufen: aus = Bild wie ohne Modul, stark ≠ an; Handheld (Stufe 0) und „stark“ laufen; Kosten (Median) < 1,5 ms je Bild bei 40 Geschossen.
6) Einstellungen: Auswahl „Gefahren hervorheben“ (aus/an/stark) speichert.
7) Hochformat 412×860 ohne Fehler. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("gefahr88")
KINDS = ["e_pfeil", "e_bolzen", "e_feuerball", "e_phiole", "e_gift", "e_netz", "e_nadel", "e_dolch", "e_stein", "e_funke",
         "e_bombe", "e_scherbe", "e_blase", "e_feder", "e_glut", "e_kugel", "e_zahn"]
# ruhige Lage: keine Gegner, Geschosse in zwei Reihen im oberen Bildteil, Spiel angehalten (Bilder werden von Hand gezeichnet)
LAGE = """(K) => { __z.god(true); Z.ui.modalOpen && Z.ui.close(); Z.enemies.length = 0; Z.projs.length = 0; Z.hazards.length = 0;
  const P = Z.player; P.vx = 0; P.vy = 0; for (let i = 0; i < 30; i++) Z.cam.update(1 / 30, P); const cam = Z.cam;
  K.forEach((k, i) => { const x = cam.x + cam.w * (0.08 + (i % 9) * 0.1), y = cam.y + cam.h * (0.2 + Math.floor(i / 9) * 0.16);
    const p = Z.spawnProj(k, x, y, 1, { vx: 0.0001, vy: 0, dmg: 0, life: 999 }); p.g = 0; p.rot = 0.2; p.t = 0.3; if (p.k.homing) { p.vx = 0.0001; p.vy = 0; } });
  Z.paused = true; return Z.projs.length; }"""
ZEICHNE = "() => { const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 0); return Z.gefahr88.stand(); }"
# Spitzenkontrast je Geschoss: Bild mit und ohne Geschosse (gleicher Zufall), größter Helligkeits-/Farbunterschied im Umkreis
KONTRAST = """() => { const cv = document.getElementById('cv'), c = cv.getContext('2d'); const keep = Z.projs.slice(), S = cv.width / Z.cam.w;
  const Rnd = Math.random; let seed = 1; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const draw = () => { seed = 1; Z.gfx.render(c, cv.width, cv.height, 0); return c.getImageData(0, 0, cv.width, cv.height).data; };
  let a, b; try { a = draw(); Z.projs.length = 0; b = draw(); } finally { Z.projs.length = 0; Z.projs.push.apply(Z.projs, keep); Math.random = Rnd; }
  const res = {};
  for (const p of keep) { const sx = Math.round((p.x - Z.cam.x) * S), sy = Math.round((p.y - Z.cam.y) * S), R = Math.round(10 * S); let mx = 0;
    for (let y = sy - R; y <= sy + R; y++) for (let x = sx - R; x <= sx + R; x++) { if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) continue; const i = (y * cv.width + x) * 4;
      const d = Math.abs((0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) - (0.3 * b[i] + 0.59 * b[i + 1] + 0.11 * b[i + 2])) + (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 6; if (d > mx) mx = d; }
    res[p.kind] = Math.round(mx); }
  return res; }"""
# Bild als Summe (Prüfsumme) für „aus = wie ohne Modul“
# Bild merken (Name) und zwei gemerkte Bilder vergleichen: Anteil deutlich veränderter Bildpunkte in ‰
SUMME = """(n) => { const cv = document.getElementById('cv'), c = cv.getContext('2d'); const Rnd = Math.random; let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const PN = performance.now, DN = Date.now, T0 = window.__t88f || (window.__t88f = PN.call(performance)); performance.now = () => T0; Date.now = () => 1700000000000;  // Uhr anhalten: zeitbasierte Effekte anderer Module (Nebel, Augen, Treffer) zeichnen in allen Vergleichsbildern gleich
  try { Z.gfx.render(c, cv.width, cv.height, 0); } finally { Math.random = Rnd; performance.now = PN; Date.now = DN; } (window.__b88 = window.__b88 || {})[n] = c.getImageData(0, 0, cv.width, cv.height).data; return n; }"""
DIFF = """(ab) => { const a = __b88[ab[0]], b = __b88[ab[1]]; if (!a || !b || a.length !== b.length) return -1; let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return Math.round(n / (a.length / 4) * 10000) / 10; }"""
WERTE = """() => JSON.stringify({ p: Z.projs.map(p => [p.kind, p.x, p.y, p.vx, p.vy, p.r, p.life, p.t, p.dmg, p.dead || false]),
  h: Z.hazards.map(h => [h.kind, h.x, h.y, h.w, h.t, h.warn, h.life, h.dmg]), e: Z.enemies.map(e => [e.x, e.y, e.hp, e.act && e.act.phase, e.act && e.act.t, e.face]),
  t: (Z.traps || []).map(t => [t.k, t.x, t.y, t.up, t.st]), b: (Z.bossTeleList || []).map(b => [b.k, b.x, b.t]) })"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    pg.evaluate("Z.setGfx('preset', 2)")
    T.check("Modul geladen, „Gefahren hervorheben“ standardmäßig an", pg.evaluate("!!Z.gefahr88 && Z.settings.gefahr88 === 1 && Z.gefahr88.stufe() === 1"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schicht an Z.drawAfterLight (nach dem Licht)", "gefahr88" in l.get("drawAfterLight", {}).get("schichten", []), l.get("drawAfterLight"))
    lauf_starten(pg)
    pg.evaluate("() => { Z.run.skulls = 0; Z.setGfx('preset', 0); __z.area('see'); }"); pg.wait_for_timeout(600)

    # ---------- 2) Geschosse ----------
    n = pg.evaluate(LAGE, KINDS)
    st = pg.evaluate(ZEICHNE)
    T.check("alle feindlichen Geschosse im Bild nachgezeichnet", st["geschosse"] == n == len(KINDS), (st, n))
    pg.evaluate("Z.settings.gefahr88 = 0"); k0 = pg.evaluate(KONTRAST)
    pg.evaluate("Z.settings.gefahr88 = 1"); k1 = pg.evaluate(KONTRAST)
    m0, m1 = min(k0.values()), min(k1.values())
    T.check("kleinster Spitzenkontrast über alle Arten deutlich höher (Schwarzer See, Handheld-Stufe 0)", m1 >= 150 and m1 >= m0 + 50, {"aus": k0, "an": k1})
    T.check("dunkle Brocken und dünne Striche heben sich ab (Stein, Bombe, Zahn, Nadel, Pfeil ≥ 150 und höher als vorher)",
            all(k1[k] >= 150 and k1[k] > k0[k] for k in ("e_stein", "e_bombe", "e_zahn", "e_nadel", "e_pfeil")), {k: (k0[k], k1[k]) for k in ("e_stein", "e_bombe", "e_zahn", "e_nadel", "e_pfeil")})

    # ---------- 5) Stufen: aus = wie ohne Modul ----------
    pg.evaluate("Z.setGfx('preset', 2)"); pg.evaluate("Z.settings.gefahr88 = 0"); pg.evaluate(SUMME, "aus"); pg.evaluate(SUMME, "aus2")
    pg.evaluate("Z.settings.gefahr88 = 1"); pg.evaluate(SUMME, "an")
    # ohne Modul: Schicht durch eine leere ersetzen
    pg.evaluate("() => { Z.haken.nach('drawAfterLight', 'gefahr88', function () {}); }"); pg.evaluate(SUMME, "ohne")
    d_rausch, d_ohne, d_an = pg.evaluate(DIFF, ["aus", "aus2"]), pg.evaluate(DIFF, ["aus", "ohne"]), pg.evaluate(DIFF, ["aus", "an"])
    T.check("Stufe „aus“ zeichnet nichts (Bild wie ohne Modul), „an“ verändert deutlich", d_ohne <= d_rausch + 0.5 and d_an > d_ohne + 3, {"rauschen‰": d_rausch, "aus↔ohne‰": d_ohne, "aus↔an‰": d_an})
    pg.reload(); pg.wait_for_function("window.Z && Z.ui && window.__z", timeout=30000); pg.wait_for_timeout(500)
    pg.click("#t-play"); pg.wait_for_timeout(700); pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.setGfx('preset', 2)")
    lauf_starten(pg); pg.evaluate("() => { Z.run.skulls = 0; __z.area('glut'); }"); pg.wait_for_timeout(600)
    pg.evaluate(LAGE, KINDS)
    pg.evaluate("Z.settings.gefahr88 = 1"); pg.evaluate(SUMME, "an")
    pg.evaluate("Z.settings.gefahr88 = 2"); pg.evaluate(SUMME, "stark")
    T.check("Stufe „stark“ zeichnet anders als „an“ (dickere Konturen)", pg.evaluate(DIFF, ["an", "stark"]) > 1)

    # ---------- 3) Vorwarnungen, Boss-Telegraphe, Ausholen, Fallen, Flächen ----------
    pg.evaluate("Z.settings.gefahr88 = 1")
    pg.evaluate("""() => { const P = Z.player, x = P.x + P.w / 2, gy = Z.groundY(x, P.y + P.h - 4) || (P.y + P.h);
      Z.spawnHazard({ kind: 'strike', x: x + 40, y: gy, w: 30, hgt: 260, warn: 1, life: 0.3, dmg: 0, owner: 'e' }).t = 0.5;
      const f = Z.spawnHazard({ kind: 'fire', x: x - 50, y: gy, w: 40, life: 5, dmg: 0, owner: 'e' }); if (f) f.t = 0.2;
      Z.bossTele({ k: 'floor', x: x + 90, y: gy, w: 50, dur: 1 }); Z.bossTele({ k: 'band', x0: x - 120, x1: x - 70, y: gy, h: 20, dur: 1 }); Z.bossTele({ k: 'ring', x: x, y: gy - 40, r: 30, dur: 1 });
      const e = Z.spawnEnemy('goblin', x + 30, gy - 1); e.aware = true; e.spawnT = 0; e.face = -1; const a = e.def.atks.find(a => a.box);
      e.act = { a, phase: 'pre', t: a.pre * 0.5, n: 0, hit: false, fast: 1, pf: 1 };
      window.__saege = { k: 'saege', x0: x - 40, x1: x + 40, x: x - 20, y: gy - 3, dir: 1, sp: 0, rot: 0, cd: new WeakMap() }; Z.traps.push(__saege);
      window.__stachel = { k: 'stachel', x: x + 60, y: gy, cyc: 2.4, ph: 0, up: 0.25, cd: new WeakMap() }; Z.traps.push(__stachel);
      window.__gf = { k: 'ziegel', x: x - 80, ay: gy - 90, fy: gy, st: 'warn', t: 0.3, tiles: [], cd: new WeakMap() }; Z.fallen.push(__gf); }""")
    st = pg.evaluate(ZEICHNE)
    T.check("Vorwarnung (Säule) und Boss-Telegraphe (Boden, Band, Ring) markiert", st["marken"] >= 4, st)
    T.check("Gegner im Ausholen: Waffen-Aufblitzen", st["ausholen"] >= 1, st)
    T.check("Fallen markiert (Säge, Stacheln, Gebietsfalle im Warnzustand)", st["fallen"] >= 3, st)
    T.check("wirkende Bodenfläche (Feuer) mit Kante", st["flaechen"] >= 1, st)
    # Bodenlauf: Warnband mit Pfeil läuft ab, die Welle (Zonen) kommt erst danach – Reststrecke bleibt markiert
    pg.evaluate("""() => { const P = Z.player, x = P.x + P.w / 2, gy = Z.groundY(x, P.y + P.h - 4) || (P.y + P.h);
      window.__band = Z.bossTele({ k: 'band', x0: x - 150, x1: x + 150, y: gy, h: 16, dur: 0.5, arrow: 1 }); window.__gy = gy; window.__bx = x; }""")
    pg.evaluate(ZEICHNE)
    pg.evaluate("() => { __band.t = 0.5; const L = Z.bossTeleList, i = L.indexOf(__band); if (i >= 0) L.splice(i, 1); Z.spawnHazard({ kind: 'zone', x: __bx - 140, y: __gy, w: 22, hgt: 16, warn: 0, active: 0.1, life: 0.22, dmg: 0, owner: 'e' }); }")
    n1 = pg.evaluate(ZEICHNE)["nachlauf"]
    pg.evaluate("() => Z.spawnHazard({ kind: 'zone', x: __bx + 145, y: __gy, w: 22, hgt: 16, warn: 0, active: 0.1, life: 0.22, dmg: 0, owner: 'e' })")
    n2 = pg.evaluate(ZEICHNE)["nachlauf"]
    T.check("Bodenlauf: nach dem Warnband bleibt die noch nicht getroffene Strecke markiert, bis die Welle ankommt", n1 == 1 and n2 == 0, (n1, n2))
    vorher = pg.evaluate(WERTE)
    pg.evaluate("Z.settings.gefahr88 = 2"); pg.evaluate(ZEICHNE); pg.evaluate("Z.settings.gefahr88 = 1"); pg.evaluate(ZEICHNE)
    T.check("Zeichnen ändert keine Spielwerte (Geschosse, Bodeneffekte, Gegner, Fallen, Telegraphe)", pg.evaluate(WERTE) == vorher)

    # ---------- 5) Kosten ----------
    pg.evaluate("""() => { Z.settings.gefahr88 = 2; const cam = Z.cam; for (let i = 0; i < 23; i++) { const p = Z.spawnProj(i % 2 ? 'e_pfeil' : 'e_feuerball', cam.x + 40 + i * 12, cam.y + 60 + (i % 5) * 20, 1, { vx: 200, vy: 30, dmg: 0, life: 999 }); p.g = 0; } Z.gefahr88.zuruecksetzen(); }""")
    for _ in range(30): pg.evaluate(ZEICHNE)
    st = pg.evaluate("Z.gefahr88.stand()")
    T.check("Kosten bei 40 Geschossen + Marken unter 1,5 ms je Bild (Stufe stark)", st["geschosse"] >= 38 and st["medianMs"] < 1.5, st)
    pg.evaluate("Z.setGfx('preset', 0)"); pg.evaluate("Z.gefahr88.zuruecksetzen()")
    for _ in range(10): pg.evaluate(ZEICHNE)
    st = pg.evaluate("Z.gefahr88.stand()")
    T.check("Handheld (Stufe 0): läuft, billig", st["lean"] and st["bilder"] >= 10 and st["medianMs"] < 1.5, st)
    pg.evaluate("() => { const i = Z.traps.indexOf(__saege); if (i >= 0) Z.traps.splice(i, 1); const j = Z.traps.indexOf(__stachel); if (j >= 0) Z.traps.splice(j, 1); const k = Z.fallen.indexOf(__gf); if (k >= 0) Z.fallen.splice(k, 1); Z.settings.gefahr88 = 1; Z.setGfx('preset', 2); Z.paused = false; }")

    # ---------- 6) Einstellungen ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.settings(); }"); pg.wait_for_timeout(300)
    T.check("Einstellungen zeigen „Gefahren hervorheben“ (aus/an/stark)", pg.evaluate("() => { const s = document.querySelector('#modal [data-w88]'); return !!s && s.options.length === 3 && s.value === '1'; }"))
    pg.select_option("#modal [data-w88]", "2"); pg.wait_for_timeout(100)
    T.check("Auswahl „stark“ gilt und wird gespeichert", pg.evaluate("Z.settings.gefahr88 === 2 && Z.gefahr88.stufe() === 2 && /\"gefahr88\":2/.test(JSON.stringify(Z.settings))"))
    pg.select_option("#modal [data-w88]", "1"); pg.evaluate("Z.ui.close()")

    # ---------- 7) Hochformat ----------
    pg2 = T.seite(b, "h", 412, 860)
    zum_lager(pg2); lauf_starten(pg2)
    pg2.evaluate("() => { Z.run.skulls = 0; __z.area('schmiede'); }"); pg2.wait_for_timeout(500)
    pg2.evaluate(LAGE, KINDS); st = pg2.evaluate(ZEICHNE)
    T.check("Hochformat 412×860: Geschosse im Bild nachgezeichnet", st["geschosse"] >= 5 and st["aus"] == "", st)
    T.keine_seitenfehler()
    b.close()
T.ende()
