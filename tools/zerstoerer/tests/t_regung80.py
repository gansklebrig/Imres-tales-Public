"""W80 Regung (regung80.js): lebendigere Figuren-Animation – nur Darstellung.
1) Ezekiel dreht sich über eine schmale Übergangspose (Breite geht durch die Mitte, zuerst alte Seite), nach ≤ 0,15 s wieder voll;
   im Schlag sofort. Blickrichtung (P.face) und Lauf-Bahn sind mit und ohne W80 genau gleich.
2) Gegner im Stand atmen (eigene Phase), nicht auf Stufe 0 und nicht bei „Bewegung reduzieren“ (Wackeln aus); Wende eines Gegners
   wächst aus der schmalen Pose in die neue Richtung.
3) Ein gefallener Goblin wird zur gleichen Zeit aus der Gegnerliste entfernt wie ohne W80, bleibt bis dahin voll sichtbar und wird
   danach noch gezeichnet (sackt zusammen, verblasst), dann ist er weg. Bosse: keine Leiche.
4) Schalter in Grafik & Leistung, aus → keine Transformation, keine Leichen. Schichten außen an drawPlayer/drawEnemy.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("regung80")
HILFE = """() => { window.__r80 = {
  tick(n) { for (let i = 0; i < n; i++) { __z.step(2); Z.input.endFrame(); const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); } },
  reset() { const P = Z.player; ['left','right','jump','roll','a1'].forEach(a => Z.input.setTouch(a, false)); P.act = null; P.vx = 0; P.vy = 0; P.face = 1; P.x = __r80.x0; P.y = __r80.y0; P.hp = P.hpMax = 999; Z.enemies.length = 0; __z.step(4); }
}; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.settings.einstieg64 = false; Z.loadArea('passage', { from: 'glut', to: 'themberchaud' }); }")
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', '2'); }")
    pg.evaluate(HILFE)
    pg.evaluate("""() => { Z.paused = true; Z.enemies.length = 0; const P = Z.player; P.x += 300; P.y -= 40;
      for (let i = 0; i < 400; i++) { __z.step(1); if (P.onGround && i > 5) break; } __r80.x0 = P.x; __r80.y0 = P.y; }""")
    T.check("Modul geladen, Schalter standardmäßig an", pg.evaluate("!!Z.regung80 && Z.regung80.stand().an === true"))
    li = pg.evaluate("Z.haken.liste()")
    T.check("Schichten außen an drawPlayer und drawEnemy",
            all(any(x["name"] == n and "w80-regung" in x["schichten"] and x["aussen"] for x in li) for n in ("drawPlayer", "drawEnemy")), li)

    # ---------- 1) Ezekiel: Umdrehen ----------
    WENDE = """() => { __r80.reset(); Z.input.setTouch('right', true); __r80.tick(20); const out = [];
      Z.input.setTouch('right', false); Z.input.setTouch('left', true);
      for (let i = 0; i < 16; i++) { __r80.tick(1); const l = Z.regung80.letzt(); out.push([Z.player.face, +l.ezKx.toFixed(3), Math.round(Z.player.x * 100) / 100]); }
      Z.input.setTouch('left', false); return out; }"""
    w = pg.evaluate(WENDE)
    kx = [x[1] for x in w]
    T.check("Blickrichtung wechselt sofort (Spiel unverändert)", w[0][0] == -1 and all(x[0] == -1 for x in w), w[:3])
    T.check("Übergangspose: erst alte Seite (negativ), Breite durch die Mitte, dann neue Seite", min(kx) < -0.25 and any(0.25 <= v < 0.95 for v in kx) and kx[0] < 0, kx)
    T.check("nach ≤ 0,15 s wieder volle Breite", all(v == 1 for v in kx[10:]), kx)
    pg.evaluate("() => { Z.settings.regung80 = false; }")
    w0 = pg.evaluate(WENDE)
    T.check("ohne W80: keine Übergangspose", all(x[1] == 1 for x in w0), [x[1] for x in w0][:6])
    T.check("Lauf-Bahn und Blickrichtung mit/ohne W80 gleich", [(x[0], x[2]) for x in w] == [(x[0], x[2]) for x in w0], (w[-1], w0[-1]))
    pg.evaluate("() => { Z.settings.regung80 = true; }")
    sofort = pg.evaluate("""() => { __r80.reset(); const P = Z.player; P.slots.a1 = Z.makeItem('sicheln', 0, 1); Z.input.setTouch('a1', true); __r80.tick(2);
      Z.input.setTouch('a1', false); const war = !!P.act; P.face = -1; __r80.tick(1); const r = [war, !!P.act, Z.regung80.letzt().ezKx]; __r80.tick(30); return r; }""")
    T.check("im Schlag: Umdrehen ohne Übergang", sofort[0] and sofort[2] == 1, sofort)

    # ---------- 2) Gegner: Atmen, Wende ----------
    ATMEN = """() => { __r80.reset(); const P = Z.player; const e = Z.spawnEnemy('goblin', P.x + 90, P.y + P.h - 20); e.y = P.y + P.h - e.h; e.intro = 0; e.spawnT = 0; P.x -= 100;
      const ky = []; for (let i = 0; i < 110; i++) { e.aware = false; e.vx = 0; e.cd = 9; e.act = null; e.kbT = 0; e.onGround = true; __r80.tick(1); ky.push(Z.regung80.letzt().gKy); } window.__g = e; return ky; }"""
    ky = pg.evaluate(ATMEN)[14:]  # erste Bilder: Spawn-Wende
    for _ in range(3):  # KI-Zufall (Goblin gerade in Bewegung/Aktion): mit frischem Goblin wiederholen
        if max(ky) - min(ky) > 0.02: break
        ky = pg.evaluate(ATMEN)[14:]
    T.check("Goblin atmet im Stand (sichtbar, aber klein)", max(ky) - min(ky) > 0.02 and max(abs(v - 1) for v in ky) < 0.06, (min(ky), max(ky)))
    wg = pg.evaluate("""() => { const e = __g, P = Z.player; const t66 = Z.taktik66 && Z.taktik66.an; if (Z.taktik66) Z.taktik66.an = false; /* Gruppentaktik (Kreisen/Lauern) dreht Wartende sonst weg */ e.aware = true; P.iframe = 99; P.x = e.x - 70; for (let i = 0; i < 10; i++) { e.cd = 9; e.act = null; __r80.tick(1); }
      const f0 = e.face; P.x = e.x + 70; e.face = -f0; /* Wende erzwingen: ob die KI sich in diesem Moment umdreht, hängt vom Zufall ab – geprüft wird die Darstellung */ const kx = []; for (let i = 0; i < 16; i++) { e.cd = 9; e.act = null; e.face = -f0; __r80.tick(1); kx.push(+Z.regung80.letzt().gKx.toFixed(3)); } if (Z.taktik66) Z.taktik66.an = t66; return e.face !== f0 ? kx : ['keine Wende', f0, e.face, {dead: e.dead, drin: Z.enemies.indexOf(e), hp: e.hp, og: e.onGround, vx: e.vx, act: e.act && e.act.phase, aware: e.aware, sleep: e.sleep, x: Math.round(e.x), px: Math.round(P.x), flieh: e._t66 && e._t66.flieh, frozen: e.frozenT, kb: e.kbT, typ: e.type || e.id}]; }""")
    for _ in range(3):  # Zufall der KI (z. B. Gegner gerade abgelenkt): mit frischem Goblin wiederholen
        if wg and wg[0] != "keine Wende": break
        pg.evaluate(ATMEN)
        wg = pg.evaluate("""() => { const e = __g, P = Z.player; const t66 = Z.taktik66 && Z.taktik66.an; if (Z.taktik66) Z.taktik66.an = false; /* Gruppentaktik (Kreisen/Lauern) dreht Wartende sonst weg */ e.aware = true; P.iframe = 99; P.x = e.x - 70; for (let i = 0; i < 10; i++) { e.cd = 9; e.act = null; __r80.tick(1); }
      const f0 = e.face; P.x = e.x + 70; e.face = -f0; /* Wende erzwingen: ob die KI sich in diesem Moment umdreht, hängt vom Zufall ab – geprüft wird die Darstellung */ const kx = []; for (let i = 0; i < 16; i++) { e.cd = 9; e.act = null; e.face = -f0; __r80.tick(1); kx.push(+Z.regung80.letzt().gKx.toFixed(3)); } if (Z.taktik66) Z.taktik66.an = t66; return e.face !== f0 ? kx : ['keine Wende', f0, e.face, {dead: e.dead, drin: Z.enemies.indexOf(e), hp: e.hp, og: e.onGround, vx: e.vx, act: e.act && e.act.phase, aware: e.aware, sleep: e.sleep, x: Math.round(e.x), px: Math.round(P.x), flieh: e._t66 && e._t66.flieh, frozen: e.frozenT, kb: e.kbT, typ: e.type || e.id}]; }""")
    T.check("Gegner-Wende: aus schmaler Pose (≥ 0,3, nie gespiegelt) zurück auf volle Breite", all(isinstance(v, float) or isinstance(v, int) for v in wg) and 0.3 <= min(wg) < 0.6 and wg[-1] > 0.97, wg)
    pg.evaluate("() => { Z.settings.shake = 0; }")
    ky2 = pg.evaluate(ATMEN)
    T.check("Bewegung reduzieren (Wackeln aus): kein Atmen", all(v == 1 for v in ky2), (min(ky2), max(ky2)))
    pg.evaluate("() => { Z.settings.shake = 1; Z.setGfx('preset', '0'); }"); warte(pg, 'Z.gq && Z.gq.level === 0', 3000)
    a0 = pg.evaluate("Z.regung80.stand().atmen")
    ky3 = pg.evaluate(ATMEN)
    a1 = pg.evaluate("Z.regung80.stand().atmen")
    T.check("Stufe 0 (Handheld): kein Atmen", a1 == a0, (min(ky3), max(ky3), pg.evaluate("({lvl: Z.gq && Z.gq.level, lean: Z.gq && Z.gq.lean, preset: Z.settings.gfx && Z.settings.gfx.preset, shake: Z.settings.shake})")))
    pg.evaluate("() => { Z.setGfx('preset', '2'); }")

    # ---------- 3) Leichen ----------
    TOD = """() => { __r80.reset(); Z.regung80.reset(); const P = Z.player; const e = Z.spawnEnemy('goblin', P.x + 40, P.y + P.h - 20); e.y = P.y + P.h - e.h; e.intro = 0; e.spawnT = 0; e.cd = 9;
      __r80.tick(2); e.hp = 0.01; Z.hitEnemy(e, 50, { src: 'melee', dir: 1, x: e.x, y: e.y + 6 }); let weg = -1; const l = [];
      for (let i = 0; i < 120; i++) { __r80.tick(1); if (weg < 0 && Z.enemies.indexOf(e) < 0) weg = i; l.push([Z.regung80.leichen().length, Z.regung80.stand().leicheBilder]); }
      return { dead: e.dead, weg, l, w80a: e.w80a }; }"""
    r = pg.evaluate(TOD)
    T.check("Goblin gefallen und nach ~0,6 s aus der Liste", r["dead"] and 30 <= r["weg"] <= 45, r["weg"])
    l = r["l"]
    T.check("danach noch gezeichnet (Leiche)", l[r["weg"] + 5][0] == 1 and l[r["weg"] + 20][1] > l[r["weg"] + 2][1], l[r["weg"]:r["weg"] + 6])
    T.check("Leiche nach gut 1 s weg", l[-1][0] == 0, l[-5:])
    pg.evaluate("() => { Z.settings.regung80 = false; }")
    r0 = pg.evaluate(TOD)
    T.check("Entfernen aus der Gegnerliste gleich wie ohne W80", r0["weg"] == r["weg"], (r0["weg"], r["weg"]))
    T.check("ohne W80: keine Leiche, keine Deckkraft von außen", all(x[0] == 0 for x in r0["l"]) and r0["w80a"] is None, r0["l"][-1])
    pg.evaluate("() => { Z.settings.regung80 = true; }")
    boss = pg.evaluate("""() => { Z.regung80.reset(); const e = { def: { boss: true, shape: 'goblin', id: 'x' }, dead: true, deadT: 0, x: Z.player.x, y: Z.player.y, w: 10, h: 16, face: 1, st: {} };
      try { Z.drawEnemy(document.getElementById('cv').getContext('2d'), e, Z.gfx.time); } catch (_) {} return Z.regung80.leichen().length; }""")
    T.check("Boss: keine Leiche", boss == 0, boss)

    # ---------- 4) Schalter ----------
    pg.evaluate("() => { Z.paused = false; Z.ui.graphics(); }")
    pg.wait_for_timeout(300)
    T.check("Schalter in Grafik & Leistung", pg.evaluate("!!document.querySelector('#modal [data-w80]') && document.querySelector('#modal [data-w80]').checked"))
    pg.evaluate("() => { const i = document.querySelector('#modal [data-w80]'); i.checked = false; i.onchange({ target: i }); }")
    T.check("Schalter aus → gespeichert", pg.evaluate("Z.settings.regung80 === false"))
    pg.evaluate("() => { Z.settings.regung80 = true; Z.ui.close && Z.ui.close(); }")
    T.keine_seitenfehler()
    b.close()
T.ende()
