"""W97 Regung (regung97.js): ausdrucksstärkere Gegner und Bosse – nur Darstellung.
1) Nahkampfhieb (Goblin „hit“): Wischspur erst ab dem Schlag (nie im Ausholen), die alte Ring-Hiebspur aus effekte.js entfällt
   dann; Ausholen lehnt nach hinten, Schlag schnellt vor. Phasen-Zeiten (Ausholen/Schlag/Nachlauf) mit/ohne W97 gleich.
2) Schütze (Goblin-Bogenschütze) zieht beim Spannen zurück, Rückstoß beim Schuss.
3) Treffer: Zurückzucken je Gewicht (Goblin deutlich stärker als Goblin-Schläger), danach wieder Ruhe.
4) Bewegung reduzieren (Wackeln aus): keine Körper-Federn; Spur bleibt.
5) Boss Themberchaud: Auftritt (ducken/aufrichten/brüllen) und Phasenwechsel (aufbäumen) werden gezeigt.
6) Sprite-Zwischenspeicher (sprite85) bleibt im Einsatz (ruhender Goblin aus dem Speicher), Stufe 0 ohne Fehler.
7) Schalter in Grafik & Leistung; aus (oder „Lebendige Figuren-Animation“ aus) → keine Spur, keine Transformation.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("regung97")
HILFE = """() => { window.__r97 = {
  tick(n) { for (let i = 0; i < n; i++) { __z.step(1); Z.input.endFrame(); const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); } },
  reset() { const P = Z.player; ['left','right','jump','roll','a1'].forEach(a => Z.input.setTouch(a, false)); P.act = null; P.vx = 0; P.vy = 0; P.face = 1; P.x = __r97.x0; P.y = __r97.y0; P.hp = P.hpMax = 999; P.iframe = 99; Z.enemies.length = 0; if (Z.projs) Z.projs.length = 0; __z.step(2); },
  gegner(id, dx) { const P = Z.player; const e = Z.spawnEnemy(id, P.x + (dx || 40), P.y + P.h - 20); e.y = P.y + P.h - e.h; e.intro = 0; e.spawnT = 0; e.aware = true; e.alertT = 0; e.cd = 9; e.face = -1; return e; }
}; }"""
# erzwungener Angriff: Phasenfolge, Spur-Zustand und Körperbewegung je Bild
ANGRIFF = """([id, ai, dx]) => { __r97.reset(); Z.regung97.reset(); const e = __r97.gegner(id, dx); window.__e = e; const P = Z.player;
  const a = e.def.atks[ai]; e.act = { a, phase: 'pre', t: 0, n: 0, hit: false, fast: 1 }; if (a.proj || a.aimLine) e.act.aim = { x: P.x + P.w / 2, y: P.y + 8 };
  const out = []; let nach = false; for (let i = 0; i < 160 && e.act && !(nach && e.act.phase === 'pre') && e.act.a === a; i++) { e.cd = 9; P.iframe = 99; P.hp = 999; __r97.tick(1); const ph = e.act && e.act.a === a && !(nach && e.act.phase === 'pre') ? e.act.phase : 'ende'; if (ph === 'post') nach = true; const l = Z.regung97.letzt();
    out.push([ph, Z.regung97.spurVon(e) ? 1 : 0, +l.rot.toFixed(4), +l.ox.toFixed(3), +l.sx.toFixed(4), Z.regung97.stand().spurBilder]); }
  return out; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.settings.einstieg64 = false; Z.loadArea('passage', { from: 'glut', to: 'themberchaud' }); }")
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', '2'); }")
    pg.evaluate(HILFE)
    pg.evaluate("""() => { Z.paused = true; Z.enemies.length = 0; if (Z.taktik66) Z.taktik66.an = false; const P = Z.player; P.x += 300; P.y -= 40;
      for (let i = 0; i < 400; i++) { __z.step(1); if (P.onGround && i > 5) break; } __r97.x0 = P.x; __r97.y0 = P.y; }""")
    T.check("Modul geladen, Schalter standardmäßig an", pg.evaluate("!!Z.regung97 && Z.regung97.stand().an === true && Z.settings.regung97 === true"))
    li = pg.evaluate("Z.haken.liste()")
    T.check("Schicht außen an drawEnemy", any(x["name"] == "drawEnemy" and "w97-regung" in x["schichten"] and x["aussen"] for x in li), li)

    # ---------- 1) Nahkampfhieb ----------
    an = pg.evaluate(ANGRIFF, ["goblin", 1, 22])
    pre = [x for x in an if x[0] == "pre"]; act = [x for x in an if x[0] == "act"]
    T.check("Hieb läuft durch (Ausholen, Schlag, Nachlauf)", len(pre) > 3 and len(act) >= 1 and any(x[0] == "post" for x in an), [x[0] for x in an][:60])
    T.check("keine Spur im Ausholen (gefahr88-Markierung bleibt allein)", all(x[5] == 0 for x in pre), pre[-3:])
    T.check("Wischspur ab dem Schlag (alter Ring entfällt)", act[0][1] == 1 and an[-1][5] > 3, (act[:2], an[-1][5]))
    T.check("Ausholen lehnt nach hinten (Goblin blickt nach links: Drehung > 0), Schlag schnellt vor", pre[-1][2] > 0.02 and pre[-1][3] < -0.5 and act[0][4] > 1.02, (pre[-1], act[0]))
    pg.evaluate("() => { Z.settings.regung97 = false; }")
    aus = pg.evaluate(ANGRIFF, ["goblin", 1, 22])
    T.check("ohne W97: gleiche Phasenfolge (Zeiten unverändert), keine Spur, keine Bewegung",
            [x[0] for x in aus] == [x[0] for x in an] and all(x[1] == 0 and x[5] == 0 for x in aus) and all(x[2] == 0 and x[3] == 0 for x in aus[1:]),
            (len(aus), len(an), aus[-1]))
    pg.evaluate("() => { Z.settings.regung97 = true; Z.settings.regung80 = false; }")
    aus80 = pg.evaluate(ANGRIFF, ["goblin", 1, 22])
    T.check("„Lebendige Figuren-Animation“ aus → W97 auch aus", all(x[1] == 0 and x[5] == 0 for x in aus80) and not pg.evaluate("Z.regung97.stand().an"), aus80[-1])
    pg.evaluate("() => { Z.settings.regung80 = true; }")

    # ---------- 2) Schütze ----------
    sch = pg.evaluate(ANGRIFF, ["goblinBogen", 0, 110])
    spre = [x for x in sch if x[0] == "pre"]; snach = [x for x in sch if x[0] in ("act", "post")]
    T.check("Schütze zieht beim Spannen zurück, Rückstoß beim Schuss", spre and spre[-1][3] < -1.2 and snach and snach[0][3] < -1.2 and pg.evaluate("Z.regung97.stand().fern") >= 1 and all(x[1] == 0 for x in sch),
            (spre[-1:] , snach[:2]))

    # ---------- 3) Treffer je Gewicht ----------
    ZUCK = """(id) => { __r97.reset(); const e = __r97.gegner(id, 40); e.hp = e.hpMax = 999; __r97.tick(4); const x0 = e.x; let m = 0; const r = [];
      Z.hitEnemy(e, 1, { src: 'melee', dir: 1, kb: 1.2, x: e.x - 5, y: e.y + 8 });
      for (let i = 0; i < 40; i++) { e.cd = 9; e.act = null; __r97.tick(1); const l = Z.regung97.letzt(); m = Math.max(m, Math.abs(l.rot)); r.push(+l.rot.toFixed(3)); }
      return { m, ende: r.slice(-3), zucken: Z.regung97.stand().zucken }; }"""
    z0 = pg.evaluate("Z.regung97.stand().zucken")
    leicht = pg.evaluate(ZUCK, "goblin"); schwer = pg.evaluate(ZUCK, "goblinSchlaeger")
    T.check("Zurückzucken je Gewicht: Goblin deutlich stärker als Schläger", leicht["m"] > 0.08 and schwer["m"] > 0.02 and leicht["m"] > schwer["m"] * 1.5 and schwer["zucken"] >= z0 + 2, (leicht, schwer))
    T.check("danach wieder Ruhe", all(abs(v) < 0.01 for v in leicht["ende"] + schwer["ende"]), (leicht["ende"], schwer["ende"]))
    # ---------- 4) Bewegung reduzieren ----------
    pg.evaluate("() => { Z.settings.shake = 0; }")
    ru = pg.evaluate(ANGRIFF, ["goblin", 1, 22])
    lz = pg.evaluate(ZUCK, "goblin")
    T.check("Wackeln aus: keine Körper-Federn, Spur bleibt", all(x[2] == 0 and x[3] == 0 for x in ru) and lz["m"] == 0 and ru[-1][5] > 0, (ru[-1], lz))
    pg.evaluate("() => { Z.settings.shake = 1; }")

    # ---------- 6) Sprite-Zwischenspeicher, Stufe 0 ----------
    sp = pg.evaluate("""() => { __r97.reset(); const e = __r97.gegner('goblin', 80); e.aware = false; const s0 = Z.sprite85.stand().ok; for (let i = 0; i < 20; i++) { e.vx = 0; e.cd = 9; e.act = null; __r97.tick(1); } return [Z.sprite85.an(), Z.sprite85.stand().ok - s0]; }""")
    T.check("ruhender Goblin weiter aus dem Sprite-Zwischenspeicher", sp[0] and sp[1] >= 15, sp)
    pg.evaluate("() => { Z.setGfx('preset', '0'); }"); warte(pg, "Z.gq && Z.gq.level === 0", 3000)
    lo = pg.evaluate(ANGRIFF, ["goblin", 1, 22])
    T.check("Stufe 0: Spur läuft (billig), keine Fehler", lo[-1][5] > 0 and pg.evaluate("Z.regung97.stand().low && Z.regung97.stand().f === 0"), lo[-1])
    pg.evaluate("() => { Z.setGfx('preset', '2'); }")

    # ---------- 5) Boss ----------
    pg.evaluate("() => { Z.regung97.reset(); Z.loadArea('themberchaud'); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }")
    pg.evaluate("() => { const P = Z.player; P.hp = P.hpMax = 9999; P.x = 160; for (let i = 0; i < 240 && !Z.boss; i++) { __z.step(1); Z.input.endFrame(); } }")
    T.check("Boss erscheint", pg.evaluate("!!Z.boss"))
    au = pg.evaluate("""() => { const out = []; for (let i = 0; i < 160; i++) { Z.ui.modalOpen && Z.ui.close(); Z.player.iframe = 99; __r97.tick(1); out.push(+Z.regung97.letztBoss().sy.toFixed(3)); } return { st: Z.regung97.stand(), min: Math.min(...out), max: Math.max(...out) }; }""")
    T.check("Boss-Auftritt: ducken und aufrichten", au["st"]["auftritt"] >= 1 and au["min"] < 0.95 and au["max"] > 1.04, au)
    ph = pg.evaluate("""() => { const b = Z.boss; b.intro = 0; b.mv = null; b.idle = 0; b.hp = b.hpMax * (b.def.phases[1].at - 0.03); let r = 0;
      for (let i = 0; i < 240; i++) { Z.ui.modalOpen && Z.ui.close(); Z.player.iframe = 99; Z.player.hp = 9999; __r97.tick(1); r = Math.max(r, Math.abs(Z.regung97.letztBoss().rot)); } return { st: Z.regung97.stand(), rot: r, phase: b.phase }; }""")
    T.check("Phasenwechsel: Boss bäumt sich auf", ph["phase"] >= 1 and ph["st"]["aufbaeumen"] >= 1 and ph["rot"] > 0.08, ph)

    # ---------- 7) Schalter ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.graphics(); }"); pg.wait_for_timeout(200)
    sw = pg.evaluate("() => { const i = document.querySelector('#modal [data-w97]'); if (!i) return null; const w80 = document.querySelector('#modal [data-w80]'); i.click(); const a = Z.settings.regung97; i.click(); return { a, b: Z.settings.regung97, nachW80: !!(w80 && w80.closest('label').nextElementSibling === i.closest('label')) }; }")
    T.check("Schalter in Grafik & Leistung (unter „Lebendige Figuren-Animation“), schaltet", sw and sw["a"] is False and sw["b"] is True and sw["nachW80"], sw)
    pg.evaluate("() => Z.ui.close && Z.ui.close()")
    T.check("keine W97-Fehler", pg.evaluate("Z.regung97.stand().f") == 0)

    T.keine_seitenfehler()
    b.close()
T.ende()
