"""W115 Wucht (wucht115.js): Ezekiels Treffer fühlen sich wuchtig an – nur Zeichnen.
1) Einordnung: Waffenklasse (schwer/schnell/Stich/Schild) und Material (Fleisch/Knochen/Rüstung/Geist); echte Schwünge legen
   die passende Wischspur an (Hammer → schwer, Kurzschwert → schnell, Speer → Stich).
2) Aufprall je Material am Ziel, jeder Effekt lebt ≤ 0,25 s und ist danach weg.
3) Krit: Waffe glüht auf (Hook in figuren.js wird beim Zeichnen gerufen), Trefferstopp ≥ 0,06 s und Zoom-Puls (1,005–1,02),
   danach ohne Stil; Todesstoß: Schnittblitz. Gewöhnlicher Treffer: weder Stopp noch Zoom.
4) Lesbarkeit: Schicht „vor“ an drawAfterLight (unter gefahr88) – ein feindliches Geschoss sieht mit und ohne
   Aufprall darüber gleich aus; eigene Geschosse bekommen eine weiche Spur in Gold/Creme (kein Blau, kein Rotorange).
5) Handheld (Stufe 0): höchstens 4 Aufpralle, keine Geschoss-Spur, kein Zoom; Kosten je Bild im Getümmel Stufe 0/2 gemessen.
6) Schalter „Wuchtige Treffer“/„Trefferstopp & Zoom“ in Grafik & Leistung (gespeichert); „Bewegung reduzieren“: kein Zoom,
   kein Stopp, Aufprall bleibt; Online-Gast: nichts.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("wucht115")
GEGNER = """(id) => { const P = Z.player; const e = Z.spawnEnemy(id, P.x + P.w / 2 + 30, P.y + P.h, {}); e.aware = true; e.spawnT = 0; e.intro = 0; e.sleep = false;
  e.cd = 99; e.hp = e.hpMax = 99999; window.__e = e; return e.def && e.def.shape; }"""
# Zoom und Stopp über 30 echte Bilder verfolgen
VERFOLGEN = """(o) => new Promise(res => { const cv = document.getElementById('cv'); const e = __e; const s0 = Z.wucht115.stand();
  Z.fx.hitstop = 0; Z.hitEnemy(e, o.tod ? 999999 : 5, { src: 'melee', wallOk: true, dir: 1, crit: !!o.krit });
  let maxS = 1, maxHs = 0, n = 0, glut = Z.wucht115.stand().glut, blitz = Z.wucht115.stand().blitzeAktiv;
  function r() { n++; const m = /scale\\(([\\d.]+)\\)/.exec(cv.style.transform || ''); if (m) maxS = Math.max(maxS, +m[1]); maxHs = Math.max(maxHs, Z.fx.hitstop || 0);
    if (n < 30) requestAnimationFrame(r); else { const s = Z.wucht115.stand(); res({ maxS, maxHs, glut, blitz, rest: cv.style.transform, zoom: s.zoomN - s0.zoomN, stopp: s.stoppN - s0.stoppN, st: s }); } }
  requestAnimationFrame(r); })"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Schalter standardmäßig an", pg.evaluate("!!Z.wucht115 && Z.settings.wucht115 === true && Z.settings.stopp115 === true"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schicht an hitEnemy (außen gehalten) und an drawAfterLight",
            "w115-wucht" in l.get("hitEnemy", {}).get("schichten", []) and l["hitEnemy"]["aussen"] and "w115-wucht" in l.get("drawAfterLight", {}).get("schichten", []),
            {k: l.get(k) for k in ("hitEnemy", "drawAfterLight")})
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.settings.gfx.preset = 2; Z.applyGfx(); Z.enemies.length = 0; Z.wucht115.reset(); }")

    # 1) Einordnung
    kl = pg.evaluate("""() => { const k = Z.wucht115.klasse; return [k({ d: { icon: 'hammer' }, def: {} }), k({ d: { icon: 'axe' }, def: {} }), k({ d: { icon: 'dagger' }, def: {} }),
      k({ d: { icon: 'sickles' }, def: { heavy: true } }), k({ d: { icon: 'spear' }, def: {} }), k({ d: { icon: 'rapier' }, def: { smear: { stab: true } } }), k({ bash: true, d: {}, def: {} })]; }""")
    T.check("Waffenklassen: Hammer/Axt schwer, Dolch/Sicheln schnell, Speer/Rapier-Stoß Stich, Schild-Stoß", kl == ["schwer", "schwer", "schnell", "schnell", "stich", "stich", "schild"], kl)
    mats = {}
    for gid, soll in (("zombie", "fleisch"), ("skelett", "knochen"), ("ruestung", "ruestung"), ("schatten", "geist")):
        pg.evaluate("() => { Z.enemies.length = 0; }")
        pg.evaluate(GEGNER, gid)
        mats[gid] = pg.evaluate("() => { Z.wucht115.reset(); Z.hitEnemy(__e, 5, { src: 'melee', wallOk: true, dir: 1 }); const a = Z.wucht115.liste().aufpralle; return [Z.wucht115.material(__e), a.length, a[0] && a[0].mat, a[0] && a[0].life]; }")
        T.check("Material %s → %s, Aufprall angelegt (≤ 0,25 s)" % (gid, soll), mats[gid][0] == soll and mats[gid][1] == 1 and mats[gid][2] == soll and mats[gid][3] <= 0.25, mats[gid])
    T.check("Effekte sind nach 0,25 s weg", warte(pg, "Z.wucht115.stand().aufpralleAktiv === 0 && Z.wucht115.stand().spurenAktiv === 0", 1500), pg.evaluate("Z.wucht115.liste()"))
    nix = pg.evaluate("() => { const n = Z.wucht115.stand().aufpralle; Z.hitEnemy(__e, 5, { src: 'enemy', wallOk: true }); Z.hitEnemy(__e, 1, { src: 'melee', dot: true }); return Z.wucht115.stand().aufpralle - n; }")
    T.check("fremde Quellen und Dauerschaden: kein Aufprall", nix == 0, nix)

    # echte Schwünge
    pg.evaluate("() => { Z.enemies.length = 0; }")
    for wid, soll in (("kriegshammer", "schwer"), ("kurzschwert", "schnell"), ("scherenspeer", "stich")):
        pg.evaluate("(w) => { const P = Z.player; P.act = null; P.slots.a1 = Z.makeItem(w, 0, 1); Z.wucht115.reset(); Z.input.setTouch('a1', true); }", wid)
        pg.wait_for_timeout(120)
        pg.evaluate("() => Z.input.setTouch('a1', false)")
        ok = warte(pg, "(Z.wucht115.stand().kl['%s'] || 0) >= 1" % soll, 2500)
        T.check("Schwung %s: Wischspur „%s“" % (wid, soll), ok, pg.evaluate("Z.wucht115.stand().kl"))
        pg.wait_for_timeout(400)

    # 3) Krit, Todesstoß, gewöhnlicher Treffer
    pg.evaluate(GEGNER, "zombie")
    pg.wait_for_timeout(700)
    g = pg.evaluate(VERFOLGEN, {})
    T.check("gewöhnlicher Treffer: kein Zoom, kein zusätzlicher Stopp", g["maxS"] == 1 and g["zoom"] == 0 and g["stopp"] == 0, g)
    pg.wait_for_timeout(700)
    pg.evaluate("() => { const P = Z.player; P.slots.a1 = Z.makeItem('kurzschwert', 0, 1); P.act = { type: 'melee', d: Z.WEAPONS.kurzschwert, def: Object.assign({}, Z.WEAPONS.kurzschwert.combo[0], { post: 3 }), phase: 'post', t: 0, it: P.slots.a1, step: 0, hit: new Set(), slot: 'a1' }; }")
    k = pg.evaluate(VERFOLGEN, {"krit": True})
    T.check("Krit: Waffe glüht auf", k["glut"] > 0.2, k)
    T.check("Krit: Trefferstopp ≥ 0,06 s", k["maxHs"] >= 0.06 or k["stopp"] >= 1, k)
    T.check("Krit: Zoom-Puls 1,005–1,02, danach ohne Stil", 1.005 <= k["maxS"] <= 1.02 and warte(pg, "document.getElementById('cv').style.transform === ''", 1500), k)
    hook = pg.evaluate("""() => { const w = Z.w115waffe; let n = 0; Z.w115waffe = function () { n++; return w.apply(this, arguments); };
      const cv = document.getElementById('cv'); try { Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); } finally { Z.w115waffe = w; } return n; }""")
    T.check("figuren.js ruft den Waffen-Glut-Hook beim Zeichnen", hook >= 1, hook)
    pg.evaluate("() => { Z.player.act = null; }")
    pg.wait_for_timeout(700)
    t = pg.evaluate(VERFOLGEN, {"tod": True})
    T.check("Todesstoß: Schnittblitz, Zoom", t["blitz"] >= 1 and t["zoom"] == 1 and t["st"]["tod"] >= 1, t)

    # 4) Lesbarkeit: feindliches Geschoss bleibt über dem Aufprall
    l2 = pg.evaluate("Z.haken.liste().filter(x => x.name === 'drawAfterLight')[0].schichten")
    T.check("Zeichenfolge: eigene Schicht vor gefahr88/farbe103 (Haken „vor“ – Warnzeichen liegen darüber)", "w115-wucht" in l2 and "gefahr88" in l2, l2)
    LES = """(an) => { Z.settings.wucht115 = an; Z.wucht115.reset(); Z.enemies.length = 0; Z.projs.length = 0; Z.paused = true; const P = Z.player;
      const sh0 = Z.settings.shake; Z.settings.shake = 0; Z.fx.shake = 0; Z.fx.shakeX = 0; Z.fx.shakeY = 0;
      const x = P.x + P.w / 2 + 40, y = P.y + 8; const p = Z.spawnProj('e_kugel', x, y, -1, { dmg: 0 }); p.owner = 'e'; p.vx = -1; p.vy = 0;
      if (an) for (let i = 0; i < 6; i++) Z.wucht115.probe(p.x, p.y, i % 2 ? 'ruestung' : 'fleisch', 'schwer', 'tod');
      const cv = document.getElementById('cv'), c = cv.getContext('2d'); Z.gfx.render(c, cv.width, cv.height, 0); Z.gfx.render(c, cv.width, cv.height, 0); Z.settings.shake = sh0;
      const s = Z.gfx.scale, px = Math.round((p.x - Z.cam.x) * s), py = Math.round((p.y - Z.cam.y) * s);
      const d = c.getImageData(px - 1, py - 1, 3, 3).data; let sum = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
      Z.projs.length = 0; Z.paused = false; return sum.map(v => Math.round(v / 9)); }"""
    mit = pg.evaluate(LES, True); ohne = pg.evaluate(LES, False)
    pg.evaluate("() => { Z.settings.wucht115 = true; }")
    diff = max(abs(a - b2) for a, b2 in zip(mit, ohne))
    T.check("feindliches Geschoss wird vom Aufprall nicht überdeckt (Kern gleich)", diff <= 24, {"mit": mit, "ohne": ohne})
    g2 = pg.evaluate("""() => { Z.projs.length = 0; const P = Z.player; const p = Z.spawnProj('pfeil', P.x + P.w / 2 + 30, P.y + 8, 1, { dmg: 1 }); p.owner = 'p'; p.vx = 520; p.vy = 0;
      Z.paused = true; const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 0); Z.paused = false; const n = Z.wucht115.stand().geschosse; Z.projs.length = 0; return n; }""")
    T.check("eigener Pfeil: weiche Spur", g2 >= 1, g2)
    farben = pg.evaluate("Z.wucht115.farben()")
    def farbton(h):
        r, g_, b_ = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)); mx, mn = max(r, g_, b_), min(r, g_, b_)
        if mx - mn < 0.08: return None, 0
        hh = ((g_ - b_) / (mx - mn)) % 6 if mx == r else (b_ - r) / (mx - mn) + 2 if mx == g_ else (r - g_) / (mx - mn) + 4
        return hh * 60, (mx - mn) / mx
    schlecht = [(k2, v) for k2, v in farben.items() if farbton(v)[0] is not None and (180 <= farbton(v)[0] <= 260 or (farbton(v)[0] < 25 and farbton(v)[1] > 0.5))]
    T.check("Farben: kein Blau, kein Feind-Rotorange", not schlecht, schlecht or farben)

    # 5) Getümmel: Kosten je Bild Stufe 2 und Stufe 0
    TUMULT = """(stufe) => new Promise(res => { Z.settings.gfx.preset = stufe; Z.applyGfx(); Z.enemies.length = 0; Z.wucht115.reset(); const P = Z.player;
      const es = []; for (let i = 0; i < 10; i++) { const e = Z.spawnEnemy(i % 2 ? 'skelett' : 'zombie', P.x + P.w / 2 - 80 + i * 18, P.y + P.h, {}); e.aware = true; e.cd = 99; e.hp = e.hpMax = 999999; es.push(e); }
      let n = 0, maxA = 0; function r() { n++; for (let i = 0; i < 3; i++) Z.hitEnemy(es[(n * 3 + i) % es.length], 3, { src: 'melee', wallOk: true, dir: 1, crit: n % 7 === 0 });
        maxA = Math.max(maxA, Z.wucht115.stand().aufpralleAktiv);
        if (n < 90) requestAnimationFrame(r); else { const s = Z.wucht115.stand(); Z.enemies.length = 0; res({ msJeBild: s.msJeBild, msMax: s.msMax, bilder: s.bilder, maxA, low: s.low }); } }
      requestAnimationFrame(r); })"""
    s2 = pg.evaluate(TUMULT, 2)
    s0 = pg.evaluate(TUMULT, 0)
    print("    Getümmel Stufe 2:", s2, " Stufe 0:", s0, flush=True)
    T.check("Stufe 2: Getümmel ≤ 1,5 ms je Bild", s2["bilder"] > 30 and s2["msJeBild"] <= 1.5 and not s2["low"], s2)
    T.check("Stufe 0: höchstens 4 Aufpralle gleichzeitig, ≤ 0,8 ms je Bild", s0["low"] and s0["maxA"] <= 4 and s0["msJeBild"] <= 0.8, s0)
    z0 = pg.evaluate(VERFOLGEN.replace("const e = __e;", "const e = (window.__e = Z.spawnEnemy('zombie', Z.player.x + 40, Z.player.y + Z.player.h, {})); e.hp = e.hpMax = 99999;"), {"krit": True})
    T.check("Stufe 0: kein Zoom", z0["maxS"] == 1, z0)
    pg.evaluate("() => { Z.settings.gfx.preset = 2; Z.applyGfx(); Z.enemies.length = 0; }")

    # 6) Schalter
    pg.evaluate(GEGNER, "zombie")
    pg.wait_for_timeout(700)
    pg.evaluate("() => { Z.settings.stopp115 = false; }")
    a1 = pg.evaluate(VERFOLGEN, {"krit": True})
    T.check("Schalter „Trefferstopp & Zoom“ aus: kein Zoom, kein Stopp, Aufprall bleibt", a1["maxS"] == 1 and a1["stopp"] == 0 and a1["st"]["aufpralle"] >= 1, a1)
    pg.evaluate("() => { Z.settings.stopp115 = true; Z.settings.wucht115 = false; Z.wucht115.reset(); }")
    pg.wait_for_timeout(700)
    a2 = pg.evaluate(VERFOLGEN, {"krit": True})
    T.check("Schalter „Wuchtige Treffer“ aus: nichts", a2["maxS"] == 1 and a2["st"]["aufpralle"] == 0 and a2["glut"] == 0, a2)
    pg.evaluate("() => { Z.settings.wucht115 = true; }")
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.graphics(); }")
    pg.wait_for_timeout(300)
    u = pg.evaluate("() => document.querySelectorAll('#modal input[data-w115]').length")
    T.check("Grafik & Leistung: zwei Schalter", u == 2, u)
    pg.evaluate("() => { const c = document.querySelector('#modal input[data-w115=\"wucht115\"]'); c.checked = false; c.onchange({ target: c }); }")
    T.check("Schalter speichert die Einstellung", pg.evaluate("Z.settings.wucht115 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst')).wucht115 === false"))
    pg.evaluate("() => { const c = document.querySelector('#modal input[data-w115=\"wucht115\"]'); c.checked = true; c.onchange({ target: c }); Z.ui.close(); }")
    og = pg.evaluate("""() => { const S0 = Z.online && Z.online.S; if (!S0) return 'ohne'; const r0 = S0.role, p0 = S0.playing; S0.role = 'guest'; S0.playing = true;
      try { const n = Z.wucht115.stand().aufpralle; Z.hitEnemy(__e, 5, { src: 'melee', wallOk: true, crit: true, dir: 1 }); return Z.wucht115.stand().aufpralle === n; } finally { S0.role = r0; S0.playing = p0; } }""")
    T.check("Online-Gast: keine Effekte", og is True or og == "ohne", og)

    # „Bewegung reduzieren“
    pr = T.seite(b, "r", 860, 412, reduced_motion="reduce")
    zum_lager(pr); lauf_starten(pr)
    pr.evaluate("() => { __z.god(true); Z.settings.gfx.preset = 2; Z.applyGfx(); Z.enemies.length = 0; }")
    T.check("Bewegung reduzieren erkannt", pr.evaluate("Z.wucht115.stand().ruhig"))
    pr.evaluate(GEGNER, "zombie")
    pr.wait_for_timeout(700)
    r2 = pr.evaluate(VERFOLGEN, {"krit": True})
    T.check("Bewegung reduzieren: kein Zoom, kein Stopp, Aufprall bleibt", r2["maxS"] == 1 and r2["stopp"] == 0 and r2["st"]["aufpralle"] >= 1, r2)

    T.keine_seitenfehler()
    b.close()
T.ende()
