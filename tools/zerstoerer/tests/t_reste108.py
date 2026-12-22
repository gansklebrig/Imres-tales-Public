"""W108 Reste der Animations-Runde (detail100.js, figuren.js, koop.js) – nur Darstellung.
1) (Bosse haben eigene Skelette samt Augen und Zerfall: t_bosse.py)
2) Nachschwingen: Grindylow-Fangarme und Quasit-Schwanz – Treffer stößt die Feder an (direkt gezeichnet), Ausschlag
   verändert die Gestalt sichtbar (Pixelvergleich), in Ruhe genau 0.
3) Spieler 2: alte Zeichnung (Schalter „Gefährten voll animiert“ aus), Bär und Heilblüte zeichnen mit der reinen Weltlage
   (ohne Ezekiels Umdrehen/Spiegeln) – mit Schalter „Hinweise weichen aus“ (ebenen99) aus wie vorher.
4) Zerfall gewöhnlicher Gegner aus dem ganzen Körper.
5) Glasstab beim Phasenwechsel: wird in jedem Bild gezeichnet und steht im Bild (Spieler in der Nähe).
Keine Seitenfehler, keine W100-Fehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("reste108")

AUSSCHLAG = """([id, w]) => { const def = Z.ENEMIES[id]; const cv = document.createElement('canvas'); cv.id = 'cv'; cv.width = 260; cv.height = 260; const c = cv.getContext('2d');
  const sw0 = Z.detail100.schwing, ok0 = Z.sprite85.ok, so = Z.sprOff; Z.detail100.schwing = () => w; Z.sprite85.ok = () => false; Z.sprOff = true;
  const e = { x: 0, y: 0, w: def.w, h: def.h, def, face: 1, vx: 0, vy: 0, onGround: true, anim: 0, patrol: 0, st: {}, aware: true, size: 1, hp: 10, hpMax: 10, spawnT: 0, intro: 0 };
  c.setTransform(8, 0, 0, 8, 130 - def.w * 4, 230 - def.h * 8); try { Z.drawEnemy(c, e, 1.0); } finally { Z.detail100.schwing = sw0; Z.sprite85.ok = ok0; Z.sprOff = so; }
  return Array.from(c.getImageData(0, 0, 260, 260).data.filter((v, i) => i % 4 === 3)); }"""

P2 = """async ([an, alt, baer]) => {
  Z.settings.ebenen99 = an; Z.settings.schwung91 = !alt;
  const K = Z.koop, P2 = K.p2, E = Z.player, D = Z.draw, rec = { schatten: [], bluete: [] }; let M = null;
  P2.bear = baer ? 5 : 0;
  K.fx.length = 0; K.fx.push({ kind: 'bloom', x: P2.x + P2.w / 2, y: P2.y + P2.h, t: 0.5, life: 99, tick: 0 });
  Z.haken.vor('drawBeforePlayer', 't108m', a => { if (a[0] && a[0].canvas && a[0].canvas.id === 'cv') M = a[0].getTransform(); });
  const rel = c => { const t = c.getTransform(); return [t.a / M.a, t.d / M.d, t.b, t.c, t.e - M.e, t.f - M.f]; };
  const e0 = D.ell, l0 = D.limb;
  D.ell = function (c, x, y, rx, ry, col) { if (M && c.canvas && c.canvas.id === 'cv' && col === 'rgba(0,0,0,.25)') rec.schatten.push(rel(c)); return e0.apply(this, arguments); };
  D.limb = function (c, x, y, x1, y1, w, col) { if (M && c.canvas && c.canvas.id === 'cv' && col === '#5a8a3a') rec.bluete.push(rel(c)); return l0.apply(this, arguments); };
  const iv = setInterval(() => { E.face = -E.face; }, 45);
  await new Promise(r => setTimeout(r, 1500)); /* unter Last weniger Bilder */
  clearInterval(iv); D.ell = e0; D.limb = l0; Z.haken.vor('drawBeforePlayer', 't108m', () => {}); K.fx.length = 0; P2.bear = 0;
  Z.settings.ebenen99 = true; Z.settings.schwung91 = true;
  const schief = l => l.filter(x => Math.abs(x[0] - 1) > 0.01 || Math.abs(x[1] - 1) > 0.01 || Math.abs(x[2]) > 0.01 || Math.abs(x[3]) > 0.01 || Math.abs(x[4]) > 0.5 || Math.abs(x[5]) > 0.5).length;
  return { nS: rec.schatten.length, sS: schief(rec.schatten), nB: rec.bluete.length, sB: schief(rec.bluete) };
}"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.settings.einstieg64 = false; Z.loadArea('passage', { from: 'glut', to: 'themberchaud' }); }")
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', '2'); }")
    pg.evaluate("""() => { Z.paused = true; Z.enemies.length = 0; if (Z.taktik66) Z.taktik66.an = false; if (Z.allies) Z.allies.length = 0; if (Z.rex) Z.rex.off = true; const P = Z.player; P.x += 300; P.y -= 40;
      for (let i = 0; i < 400; i++) { __z.step(1); if (P.onGround && i > 5) break; } P.hp = P.hpMax = 9999; P.iframe = 999; }""")

    # ---------- 2) Nachschwingen ----------
    for gid in ("grindylow", "quasit"):
        a0 = pg.evaluate(AUSSCHLAG, [gid, [0, 0]]); a1 = pg.evaluate(AUSSCHLAG, [gid, [-1, 0]]); a2 = pg.evaluate(AUSSCHLAG, [gid, [0, 1]])
        d1 = sum(1 for x, y in zip(a0, a1) if abs(x - y) > 60); d2 = sum(1 for x, y in zip(a0, a2) if abs(x - y) > 60)
        T.check("%s: Ausschlag verändert die Gestalt sichtbar (waagerecht und senkrecht)" % gid, d1 > 60 and d2 > 30, (d1, d2))
        r = pg.evaluate("""(id) => { const P = Z.player; Z.enemies.length = 0; const e = Z.spawnEnemy(id, P.x + 70, P.y + P.h - 20); if (!e.def.fly) e.y = P.y + P.h - e.h;
          e.intro = 0; e.spawnT = 0; e.aware = true; e.alertT = 0; e.face = -1; e.cd = 99; e.hp = e.hpMax = 999; const cv = document.getElementById('cv');
          const bild = () => Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60);
          for (let i = 0; i < 4; i++) bild(); Z.detail100.reset(); const d0 = Z.detail100.stand().direkt;
          Z.hitEnemy(e, 5, { src: 'melee', dir: 1, kb: 1.4, x: e.x - 5, y: e.y + 8 }); let mx = 0;
          for (let i = 0; i < 12; i++) { bild(); const s = Z.detail100.schwing(e); mx = Math.max(mx, Math.abs(s[0]) + Math.abs(s[1])); }
          const direkt = Z.detail100.stand().direkt - d0;
          const fl = e.flash; e.flash = 0; e.kbT = 0; e.vx = 0; e.vy = 0;
          for (let i = 0; i < 300; i++) { e.vx = 0; e.vy = 0; e.flash = 0; bild(); }
          return { mx, direkt, ruhe: Z.detail100.schwing(e) }; }""", gid)
        T.check("%s: Treffer stößt die Feder an, direkt gezeichnet, danach genau 0" % gid, r["mx"] > 0.06 and r["ruhe"] == [0, 0], r)

    # ---------- 4) Zerfall ----------
    z = pg.evaluate("""() => { const P = Z.player; Z.enemies.length = 0; Z.detail100.reset(); const cv = document.getElementById('cv');
      const g = Z.spawnEnemy('goblin', P.x + 60, P.y + P.h - 20); g.y = P.y + P.h - g.h; g.intro = 0; g.spawnT = 0; g.cd = 99;
      Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); g.hp = 0; g.dead = true; g.deadT = 0; Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60);
      const G = Z.detail100.teilchen(), gy = []; for (let i = 0; i < G.length; i += 8) gy.push((G[i + 1] - g.y) / g.h);
      Z.enemies.length = 0; Z.detail100.reset(); return { gn: gy.length, gmax: Math.max.apply(null, gy) }; }""")
    T.check("gewöhnlicher Gegner zerfällt wie bisher (ganzer Körper)", z["gn"] >= 10 and z["gmax"] > 0.75, z)

    # ---------- 5) Glasstab beim Phasenwechsel ----------
    pg.evaluate("() => { __z.god(true); Z.ui.modalOpen && Z.ui.close(); Z.boss = null; Z.bossDefeated = false; Z.loadArea('labor'); }"); pg.wait_for_timeout(1200)
    ok = pg.evaluate("""() => { Z.ui.modalOpen && Z.ui.close(); Z.paused = true; const P = Z.player, T = Z.TILE; P.x = 10 * T;
      for (let i = 0; i < 400 && !Z.boss; i++) { if (P.x < 9 * T) P.x = 10 * T; __z.step(1); Z.input.endFrame(); Z.ui.modalOpen && Z.ui.close(); } window.__b = Z.boss; return !!Z.boss; }""")
    T.check("Labor: Glasstab erscheint", ok)
    if ok:
        ph = pg.evaluate("""() => { const b = __b, P = Z.player, cv = document.getElementById('cv'); b.intro = 0; let gez = 0, imBild = 0, n = 0, fehlt = [], szene = 0;
          const tick = k => { for (let i = 0; i < k; i++) { Z.ui.modalOpen && Z.ui.close(); P.hp = 9999; P.iframe = 9; __z.step(1); Z.input.endFrame(); Z.cam.update(1/60, P); } };
          tick(120); P.x = b.x - 90; P.y = b.y + b.h - P.h; P.vx = 0; tick(30);
          let alle = 0, spieler = 0; Z.haken.vor('drawEnemy', 't108g', a => { if (a[0].canvas && a[0].canvas.id === 'cv') alle++; }); const BZ = Z.bossGestalt.zaehler, bz0 = BZ.bild; Z.haken.vor('drawPlayer', 't108p', a => { if (a[0].canvas && a[0].canvas.id === 'cv') spieler++; });
          b.mv = null; b.idle = 0; b.hp = b.hpMax * (b.def.phases[1].at - 0.03);
          for (let i = 0; i < 20; i++) { tick(5); const g0 = gez, a0 = alle, s0 = spieler; Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 5 / 60); gez = BZ.bild - bz0; n++; if (spieler > s0) szene++; if (gez === g0 && spieler > s0) fehlt.push([alle - a0, spieler - s0, Z.enemies.includes(b), i, b.trans ? +b.trans.t.toFixed(2) : null, b.mv && b.mv.id, b.alpha, b.invis, b.spawnT, Math.round(b.x), Math.round(b.y)]);
            const c = Z.cam; if (b.x + b.w > c.x && b.x < c.x + c.w && b.y + b.h > c.y && b.y < c.y + c.h) imBild++; }
          Z.haken.vor('drawEnemy', 't108g', () => {}); Z.haken.vor('drawPlayer', 't108p', () => {}); return { n, szene, gez, imBild, fehlt, trans: !!b.trans || (b.phase | 0) >= 1, hidden: b.hidden || 0 }; }""")
        T.check("Glasstab im Phasenwechsel: in jedem gezeichneten Bild dabei und im Bild (die ersten 1–2 Bilder des Wechsels zeichnen die Szene gar nicht neu)", ph["trans"] and ph["szene"] >= ph["n"] - 4 and not ph["fehlt"] and ph["gez"] >= ph["szene"] and ph["imBild"] == ph["n"] and not ph["hidden"], ph)

    T.check("keine W100/W108-Fehler", pg.evaluate("Z.detail100.stand().f") == 0)

    # ---------- 3) Spieler 2 ----------
    pg2 = T.seite(b, "p2", 1280, 800)
    zum_lager(pg2); lauf_starten(pg2)
    pg2.evaluate("() => { __z.god(true); Z.enemies.length = 0; window.__in2 = {}; Z.koop.joinRemote('E'); Z.koop.setInputSource(() => window.__in2); }")
    pg2.wait_for_timeout(500); pg2.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg2.evaluate("() => { const E = Z.player, P = Z.koop.p2; P.x = E.x + 40; P.y = E.y; P.vx = 0; }"); pg2.wait_for_timeout(500)
    a0 = pg2.evaluate(P2, [False, True, False])
    T.check("ohne Ausweichen (ebenen99 aus): alte Zeichnung/Blüte erben Ezekiels Umdrehen (Messung greift)", a0["nS"] >= 4 and a0["sS"] >= 2 and a0["sB"] >= 2, a0)
    a1 = pg2.evaluate(P2, [True, True, False])
    T.check("alte Zeichnung (Gefährten voll animiert aus) und Heilblüte: nur eigene Lage", a1["nS"] >= 4 and a1["sS"] == 0 and a1["nB"] >= 4 and a1["sB"] == 0, a1)
    a2 = pg2.evaluate(P2, [True, False, True])
    T.check("Bär (auch bei voll animiert): nur eigene Lage", a2["nS"] >= 4 and a2["sS"] == 0 and a2["sB"] == 0, a2)

    T.keine_seitenfehler()
    b.close()
T.ende()
