"""Bossgestalten (bossgestalt.js, bossdrachen/-bestien/-riesen/-magier/-kleine.js) und Herzklopfen (herzklopfen.js):
   jeder Boss, Wächter und Zwischenboss hat ein Skelett; jede Bewegung in jeder Phase zeichnet ohne Fehler und sichtbar;
   Bildnisse; Auftritt, Phasenwechsel und Tod im Spiel; Trefferzonen am sichtbaren Kopf und Kopftreffer; Bedrohung steigt
   und fällt; Lebensbalken der Zwischenbosse steht über dem Kopf."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

ALLE = """() => { const BG = Z.bossGestalt, soll = Object.keys(Z.BOSSDEF).concat(Object.keys(Z.ENEMIES).filter(i => /^mb_/.test(i)), 'nmJaeger');
  return { fehlt: soll.filter(i => !BG.gestalten[i]), n: soll.length }; }"""
# jede Gestalt in jeder Lage auf eine Prüfleinwand: Fehler, sichtbare Fläche, Zeit
LAGEN = """(id) => { const BG = Z.bossGestalt, d = Z.BOSSDEF[id] || Z.ENEMIES[id], g = BG.gestalten[id], W = 420, H = 300;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
  const lagen = [['ruhe', {}], ['lauf', { vx: 70 }], ['luft', { onGround: false, grounded: false, vy: 80 }], ['wut', { wut: true }], ['wankt', { openT: 1 }], ['wandel', { trans: { k: 1, t: 0.6 } }], ['blitz', { flash: 0.1 }], ['tot', { dead: true, deadT: 0.4 }], ['auf', { intro: 0.9 }]];
  if (d.moves) for (const m in d.moves) for (const s of ['pre', 'act', 'post']) lagen.push([m + ':' + s, { mv: { id: m, stage: s, t: 0.2 } }]);
  else for (const a of d.atks) for (const s of ['pre', 'act', 'post']) lagen.push([(a.nm || a.k) + ':' + s, { act: { a, phase: s, t: 0.15, k: a.k } }]);
  const fehler = [], leer = [], zeit = []; const nP = d.phases ? d.phases.length : 1;
  for (let ph = 0; ph < nP; ph++) for (const [name, o] of lagen) for (const face of [1, -1]) {
    const e = Object.assign({ id, def: d, x: W / 2 - d.w / 2, y: H - 20 - d.h, w: d.w, h: d.h, vx: 0, vy: 0, face, st: {}, anim: 1, phase: ph, onGround: true, grounded: true, hp: 1, hpMax: 1, size: 1, nmMini: !d.boss }, o);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    try { for (let i = 0; i < 4; i++) { const t0 = performance.now(); c.clearRect(0, 0, W, H); BG.zeichne(c, e, 5 + ph + i * 0.05, i === 3 ? { ps: 1 } : { ps: 1 }); zeit.push(performance.now() - t0); } } catch (err) { fehler.push(name + ' P' + ph + ': ' + err.message); continue; }
    if (face === 1) { const b = c.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < b.length; i += 16) if (b[i] > 60) n++; if (n * 4 < d.w * d.h * 0.8) leer.push(name + ' P' + ph + ' ' + n * 4);
      if (name === 'ruhe') { let bl = 0; for (let i = 0; i < b.length; i += 16) if (b[i + 3] > 120 && b[i + 2] > 90 && b[i + 2] > b[i] * 1.6 && b[i + 2] > b[i + 1] * 1.25) bl++; if (bl > 40) fehler.push('blau P' + ph + ': ' + bl); } }
    const m = c.getTransform(); if (Math.abs(m.a - 1) > 1e-6 || Math.abs(m.e) > 1e-6 || c.globalAlpha !== 1 || c.globalCompositeOperation !== 'source-over') fehler.push(name + ' P' + ph + ': Leinwandzustand verändert');
  }
  zeit.sort((a, b) => a - b); return { n: lagen.length * nP, fehler: fehler.slice(0, 6), leer: leer.slice(0, 6), ms: +zeit[zeit.length >> 1].toFixed(2) }; }"""

T = Pruefung("bosse")
with sync_playwright() as p:
    b = browser_starten(p); pg = T.seite(b, "bosse", 1280, 720); zum_lager(pg)
    a = pg.evaluate(ALLE)
    T.check("jeder Boss, Wächter, Zwischenboss und der Kopfgeldjäger hat eine Gestalt", not a["fehlt"] and a["n"] >= 25, a)
    ids = pg.evaluate("Object.keys(Z.bossGestalt.gestalten).filter(i => i !== 'demogorgon')")
    langsam = []
    for i in ids:
        r = pg.evaluate(LAGEN, i); langsam.append((r["ms"], i))
        T.check("%s: %d Lagen gezeichnet, sichtbar, ohne Fehler" % (i, r["n"]), not r["fehler"] and not r["leer"], r)
    T.check("Zeichnen im Mittel unter 6 ms (Software-Zeichnen)", max(langsam)[0] < 6, sorted(langsam)[-3:])
    bi = pg.evaluate("""() => Object.keys(Z.bossGestalt.gestalten).filter(i => { const c = Z.bossGestalt.bild(i, 96, 96), k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const b = g.getImageData(0, 0, 96, 96).data; let n = 0; for (let j = 3; j < b.length; j += 4) if (b[j] > 90) n++; return n < 96 * 96 * 0.2 || !Z.bossPortraet(Z.BOSSDEF[i] || Z.ENEMIES[i]); })""")
    T.check("Bildnis jeder Gestalt füllt den Rahmen (auch Demogorgon)", not bi, bi)

    # ---------- im Spiel: Auftritt, Kampf, Kopftreffer, Phasenwechsel, Tod ----------
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.loadArea('themberchaud'); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 160; }")
    T.check("Boss erscheint", warte(pg, "!!Z.boss", 8000))
    au = pg.evaluate("""async () => { const w = [], a = []; for (let i = 0; i < 420; i++) { await new Promise(r => setTimeout(r, 60)); Z.ui.modalOpen && Z.ui.close(); const s = Z.w30boss.szene(); w.push(s ? s.auf : -1); a.push(Z.angst.w); if (!s && i > 20 && !(Z.boss.intro > 0)) break; } return { max: Math.max(...w), min: Math.min(...w.filter(v => v >= 0)), angst: Math.max(...a), intro: Z.boss.intro }; }""")
    T.check("Auftritt: vom Dunkel bis zum Brüllen", au["min"] < 0.3 and au["max"] > 0.8 and not au["intro"] > 0, au)
    T.check("Auftritt lässt das Herz klopfen", au["angst"] > 0.6, au["angst"])
    k = pg.evaluate("""() => { const e = Z.boss, K = Z.bossGestalt.kopfkreis(e), r = { x: K.x - 3, y: K.y - 3, w: 6, h: 6 }, fern = { x: e.x - 400, y: e.y - 200, w: 8, h: 8 }; e.mv = null;
      const hit = kopf => { e.openT = 0; const h = e.hp; Z.hitEnemy(e, 10, { src: 'ranged', kopf }); return h - e.hp; }; const n = [hit(false), hit(true)];
      return { ueber: K.y < e.y, trifft: Z.trifft(r, e), kopf: Z.kopftreffer(r, e), fern: Z.trifft(fern, e) || Z.kopftreffer(fern, e), n }; }""")
    T.check("Kopf hoch über dem Trefferkasten ist treffbar, daneben nicht", k["ueber"] and k["trifft"] and k["kopf"] and not k["fern"], k)
    T.check("Kopftreffer: 20 % mehr Schaden", k["n"][0] > 0 and abs(k["n"][1] / k["n"][0] - 1.2) < 0.03, k["n"])
    ph = pg.evaluate("""async () => { const e = Z.boss; e.mv = null; e.hp = e.hpMax * (e.def.phases[1].at - 0.03); let l = 0; for (let i = 0; i < 70; i++) { await new Promise(r => setTimeout(r, 50)); l = Math.max(l, Z.angst.licht); } return { phase: e.phase, licht: l }; }""")
    T.check("Phasenwechsel: die Fackeln ducken sich", ph["phase"] >= 1 and ph["licht"] > 0.5, ph)
    an = pg.evaluate("""async () => { const P = Z.player, e = Z.boss, o = {}; const warten = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 50)); };
      P.hp = P.hpMax; P.x = Math.max(40, e.x - 330); await warten(40); o.fern = Z.angst.ziel; Z.godMode = true; P.hp = P.hpMax * 0.12; P.x = e.x - 30; await warten(12); o.nah = Z.angst.ziel; const s0 = Z.angst.zaehler.schlag; await warten(50); o.schlaege = Z.angst.zaehler.schlag - s0; P.hp = P.hpMax; return o; }""")
    T.check("Bedrohung: nah und verwundet mehr als fern und gesund", an["nah"] > an["fern"] + 0.15, an)
    T.check("Herzschlag läuft", an["schlaege"] >= 1, an)
    to = pg.evaluate("""async () => { Z.boss.hp = 0; for (let i = 0; i < 110; i++) { await new Promise(r => setTimeout(r, 50)); Z.ui.modalOpen && Z.ui.close(); } return { angst: Z.angst.w, fehler: Z.bossGestalt.fehler || '' }; }""")
    T.check("nach dem Tod wird es still, kein Zeichenfehler", to["angst"] < 0.2 and not to["fehler"], to)

    # ---------- Zwischenboss: Balken und Name über dem sichtbaren Kopf ----------
    pg.evaluate("() => { Z.loadArea('torhof'); }"); pg.wait_for_timeout(700)
    z = pg.evaluate("""() => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player, e = Z.miniboss.spawn('dornvater', P.x + 90, P.y + P.h, {}); return { oben: Z.oben(e), y: e.y, normal: (() => { const g = Z.spawnEnemy('goblin', P.x + 40, P.y, {}); return Z.oben(g) === g.y; })() }; }""")
    T.check("Zwischenboss: Oberkante des Bildes über dem Trefferkasten, gewöhnliche Gegner unverändert", z["oben"] < z["y"] - 20 and z["normal"], z)
    pg.wait_for_timeout(1200)
    T.check("Zwischenboss im Spiel gezeichnet, keine Fehler", pg.evaluate("!Z.bossGestalt.fehler"), pg.evaluate("Z.bossGestalt.fehler"))

    # ---------- Wächter: Kamera, Ruhe im Kampf, Tod auf jedem Weg ----------
    pg.evaluate("() => { Z.loadArea('glut'); }"); pg.wait_for_timeout(900)
    pg.evaluate("""() => { Z.ui.modalOpen && Z.ui.close(); const lv = Z.level, P = Z.player, T = Z.TILE, c = lv.warden.cell, sp = lv.doors.find(d => d.kind === 'exit') || { x: c.x * Z.CW + 12, y: c.y * Z.CH + 10 };
      /* ein erreichbarer Stehplatz der Kammer in Türhöhe mit festem Boden (nicht über einer Leiter, sonst fällt er ein Stockwerk tiefer) */
      let best = null; const fest = (x, y) => lv.get(x, y) === 1 || lv.get(x, y) === 7;
      for (let y = c.y * Z.CH + 1; y < (c.y + 1) * Z.CH - 1; y++) for (let x = c.x * Z.CW + 2; x < (c.x + 1) * Z.CW - 2; x++) if (lv.reach[y * lv.W + x] && Z.standable(lv, x, y, 2) && fest(x, y + 1) && fest(x + 1, y + 1) && fest(x - 1, y + 1)) { const d = Math.abs(Math.abs(x - sp.x) - 4) + Math.abs(y - sp.y) * 3; if (!best || d < best.d) best = { x, y, d }; }
      P.x = best.x * T + 2; P.y = (best.y + 1) * T - P.h - 1; P.vx = P.vy = 0; if (Z.meta.w67) Z.meta.w67.bi = {}; }""")
    warte(pg, "!!Z.boss", 6000)
    for _ in range(40):  # Auftritt und Begegnungsszene durchklicken
        pg.wait_for_timeout(200); pg.keyboard.press("Enter")
        if pg.evaluate("Z.boss && !(Z.boss.intro > 0) && !!(Z.cam.lock && Z.cam.lock.raum)"): break
    pg.wait_for_timeout(1500)
    w = pg.evaluate("""() => { const B = Z.boss, g = Z.bossGestalt.fuer(B), c = Z.cam, P = Z.player; return { lock: !!(c.lock && c.lock.raum), kopf: Math.round(B.y + B.h - g.hoehe * (g.gr || 1) - c.y), fuss: Math.round(P.y + P.h - c.y), h: Math.round(c.h), kampf: Z.bosskampf(), tuer: Z.interactTarget && Z.interactTarget.type }; }""")
    T.check("Wächter, erste Begegnung: Kamera bleibt an den Raum gebunden, Kopf und Ezekiel im Bild", w["lock"] and w["kopf"] > -48 and 0 < w["fuss"] < w["h"], w)
    T.check("im Wächterkampf schweigen die verriegelten Türen", w["kampf"] and w["tuer"] != "door", w)
    # hinter Simsen ist die Sichtlinie zu – der Boss stand dann halb schwarz im Sichtnebel (ebenen.js bossSicht)
    si = pg.evaluate("""() => { const B = Z.boss, g = Z.bossGestalt.fuer(B), x = B.x + B.w / 2, y = B.y + B.h, h = g.hoehe * (g.gr || 1), c = Z.cam, o = [];
      for (const [dx, dy] of [[0, -20], [0, -h * 0.5], [30, -h * 0.75], [-45, -h * 0.4], [45, -h * 0.4]]) { const X = x + dx, Y = y + dy; if (X > c.x && X < c.x + c.w && Y > c.y && Y < c.y + c.h) o.push(+Z.sightAt(X, Y).toFixed(2)); } return o; }""")
    T.check("Wächter samt Kopf und Schultern nie im Sichtnebel", len(si) >= 3 and min(si) > 0.8, si)
    zo = pg.evaluate("""() => { const B = Z.boss, P = Z.player, y0 = B.y, o = {}, f = () => +Z.bossZoom(9, P, 445, 250).toFixed(3); f(); f();
      B.y = P.y + P.h - B.h; o.gleich = f(); B.y -= 90; o.sims = f(); B.y = P.y + P.h - B.h; o.haelt = +Z.bossZoom(0.1, P, 445, 250).toFixed(3); for (let i = 0; i < 60; i++) Z.bossZoom(0.1, P, 445, 250); o.wieder = f(); B.y -= 420; f(); f(); f(); o.stockwerk = f(); B.y = y0; f(); return o; }""")
    T.check("Bosskamera rückt zurück, wenn der Hüne auf einem Sims steht, hält kurz und kommt wieder", zo["gleich"] == 1 and 0.72 <= zo["sims"] < 0.95 and zo["haelt"] == zo["sims"] and zo["wieder"] == 1 and zo["stockwerk"] == 1, zo)
    # Wucht: Fäuste am Boden reißen ihn auf (Zeitpunkt aus der Bewegung), Schalter schaltet ab, der Zufall des Spiels bleibt unberührt
    w = pg.evaluate("""async () => { const W = Z.bossWucht, B = Z.boss, P = Z.player, o = {}, bild = () => new Promise(r => requestAnimationFrame(r)); const l = Z.cam.lock; 
      for (let i = 0; i < 240 && !(B.onGround && !B.trans); i++) await bild();
      let g = 0; const r0 = Z.R; Z.R = function () { g++; return r0.apply(this, arguments); };
      W.laufend.length = 0; W.einschlag(B.x + B.w / 2, B.y + B.h, 1.2, { leise: true }); o.riss = W.laufend.length; o.zufall = g; Z.R = r0;
      o.innen = W.laufend[0] ? W.laufend[0].R.every(r => r.p.length > 1) : false; Z.gfx.off.bosswucht = true; W.laufend.length = 0; W.einschlag(B.x, B.y + B.h, 1.2, { leise: true }); o.aus = W.laufend.length; Z.gfx.off.bosswucht = false;
      const hau = async (m, bis) => { W.laufend.length = 0; B.hp = B.hpMax; B.openT = 0; B.trans = null; P.hp = P.hpMax; P.x = B.x - 120; const d = B.def.moves[m]; B.mv = { id: m, stage: 'pre', t: 0 }; B.lastMv = m; B.tele = d.pre; d.start && d.start(B, P, B.mv); for (let i = 0; i < 200 && B.mv && B.mv.id === m && W.laufend.length < bis; i++) await bild(); return W.laufend.length; };
      o.id = B.id; o.zuege = Object.keys(B.def.moves); for (const m of o.zuege) o[m] = await hau(m, 1); o.stampfen = Math.max(...o.zuege.map(m => o[m])); W.laufend.length = 0; for (let i = 0; i < 40; i++) await bild(); o.ruhe = W.laufend.length; B.mv = null; B.idle = 9; return o; }""")
    T.check("Wucht: Stampfen reißt den Boden auf, stilles Stehen nicht; abschaltbar; ohne Zufall des Spiels", w["riss"] == 1 and w["zufall"] == 0 and w["innen"] and w["aus"] == 0 and w["stampfen"] >= 1, w)
    pg.evaluate("() => { const l = Z.cam.lock; Z.player.x = l.x - 700; Z.player.y = l.y + 300; }"); pg.wait_for_timeout(1300)
    k = pg.evaluate("() => { const c = Z.cam, P = Z.player; return [Math.round(P.x - c.x), Math.round(c.w), Math.round(P.y - c.y), Math.round(c.h)]; }")
    T.check("verlässt Ezekiel den Raum, bleibt er trotzdem im Bild", 0 < k[0] < k[1] and 0 < k[2] < k[3], k)
    d = pg.evaluate("""async () => { const e = Z.boss; e._preHit = 0; /* ein zufälliger Streifschuss (Gefährte, Lava) davor schützt sonst die Phasenschwelle */ Z.killEnemy(e, {}); for (let i = 0; i < 160 && !(i > 12 && Z.bossDefeated && Z.run.doorsOpen); i++) await new Promise(r => setTimeout(r, 50)); return { sieg: Z.bossDefeated, tueren: Z.run.doorsOpen, ruhe: Z.bossruhe() }; }""")
    T.check("fällt ein Wächter anders als durch Treffer, geht die Tür trotzdem auf; kurz ist Ruhe", d["sieg"] and d["tueren"] and d["ruhe"], d)

    # ---------- Gefahrenbild: jede Art wird gemalt, jede Farbe ohne Blau ----------
    g = pg.evaluate("""() => { const cv = document.createElement('canvas'); cv.width = 260; cv.height = 260; const c = cv.getContext('2d', { willReadFrequently: true }), F = [], n = [0, 0];
      const zaehl = name => { const b = c.getImageData(0, 0, 260, 260).data; let voll = 0, blau = 0; for (let i = 0; i < b.length; i += 4) if (b[i + 3] > 60) { voll++; if (b[i + 2] > 110 && b[i + 2] > b[i] * 1.6 && b[i + 2] > b[i + 1] * 1.25) blau++; } if (voll < 12) F.push(name + ' leer'); if (blau > voll * 0.1) F.push(name + ' blau'); };
      const ruhig = (name, f) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 260, 260); c.save(); c.translate(130, 170); try { f(); } catch (e) { F.push(name + ': ' + e.message); } c.restore(); zaehl(name); };
      for (const k in Z.PK) { const p = { kind: k, k: Z.PK[k], x: 0, y: 0, vx: 150, vy: 30, t: 0.2, life: 2, rot: 0.3, owner: k.startsWith('e_') ? 'e' : 'p', r: Z.PK[k].r }; if (!Z.geschossBild[k]) { F.push(k + ' ohne Bild'); continue; } n[0]++; if (k !== 'anker' && k !== 'w38sichel') ruhig(k, () => Z.geschossMalen(c, p, 1.3)); }
      for (const k in Z.gefahrBild) if (k !== 'sleep') for (const col of [undefined, 'rgba(190,110,255,.8)', 'rgba(150,210,90,.8)']) { n[1]++; ruhig(k, () => Z.gefahrMalen(c, { kind: k, x: 0, y: 0, w: 46, hgt: 120, life: 2, dir: 1, owner: 'e', t: 0.12, saat: 7, col }, 0.12, 1, 1.3)); }
      return { F, n }; }""")
    T.check("alle Geschosse und Gefahren haben ein gemaltes Bild (sichtbar, kein Blau)", not g["F"] and g["n"][0] > 20 and g["n"][1] >= 30, g)
    v = pg.evaluate("""() => { const h = { kind: 'fire', t: 1, life: 3 }, a = Z.gefahr88.malt(h); Z.settings.gefahr88 = 2; const b = Z.gefahr88.malt(h); Z.settings.gefahr88 = 1; return [a, b, Z.gefahr88.malt({ kind: 'poisonpool' })]; }""")
    T.check("Feuer leuchtet über der Dunkelheit (Stufe „an“), mit „stark“ kommen die Zeichen", v == [True, False, False], v)

    # ---------- Arena: der Boss tritt im Bild auf; Niederlage zeigt sein Gesicht, sein letztes Wort und den Rest seines Lebens ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); Z.loadArea('labor'); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 9 * Z.TILE; }"); warte(pg, "!!Z.boss", 6000)
    for _ in range(40):
        pg.wait_for_timeout(200); pg.keyboard.press("Enter")
        if pg.evaluate("Z.boss && !(Z.boss.intro > 0) && !Z.ui.modalOpen"): break
    pg.wait_for_timeout(1200)
    r = pg.evaluate("() => { const B = Z.boss, c = Z.cam; return [Math.round(B.x - c.x), Math.round(c.w), B.id]; }")
    T.check("Arenaboss steht nach dem Auftritt im Bild", 0 < r[0] < r[1], r)
    pg.evaluate("() => { __z.god(false); const P = Z.player, e = Z.boss; P.iframe = 0; e.hp = e.hpMax * 0.1; e.mv = { id: 'phiolen', stage: 'act', t: 0 }; Z.hurtPlayer(99999, { force: true, attacker: e, x: e.x }); }")
    warte(pg, "!!document.querySelector('#modal .w67-sieger')", 8000)
    n = pg.evaluate("""() => { const m = document.querySelector('#modal .mbox'), k = m && m.querySelector('.w67-sieger'), b = m && m.querySelector('.w67-siegerbild'), t = m && m.querySelector('.w52-tod'), x = m && m.querySelector('.k89 .k89x');
      return { wort: k && k.querySelector('blockquote').textContent, rest: k && k.querySelector('small').textContent, bild: !!b && b.width > 0, durch: t && t.textContent, gliederung: !x || getComputedStyle(x.parentNode).display }; }""")
    T.check("Todesfenster gegen einen Boss: Bild, Spruch, „nur noch 10 %“, Angriff beim Namen", n["bild"] and "Roben" in (n["wort"] or "") and "10 %" in (n["rest"] or "") and "Phiolenwurf" in (n["durch"] or ""), n)
    T.check("Kasten „Verloren/Bleibt“ ist gegliedert", n["gliederung"] in (True, "grid"), n)
    T.keine_seitenfehler(); b.close()
T.ende()
