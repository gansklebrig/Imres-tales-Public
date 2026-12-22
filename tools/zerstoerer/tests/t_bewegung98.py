"""W98 Bewegung (bewegung98.js): dritte Bugjagd „Falschbewegungen und falsche Sprünge“ – dort, wo fuzz90/fuzz94 nicht waren.
1) Demogorgon-Griff am Boden (Fuzzer-Fund, 35 von 891 Episoden in der Arena): griff die Tentakelspitze knapp über dem
   Boden zu, setzte der Griff Ezekiel bis zu 11 px in den Arenaboden (zu tief für das W90-Netz). Jetzt nie im Fels,
   Hebebahn unverändert. Gegenprobe Schalter aus: steckt im Boden.
2) Gezielte Fälle in der echten Bildschleife (60 Bilder/s, 15 Bilder/s Handheld, gemischt 7–250 ms mit/ohne Handheld,
   durchweg 250 ms): Tipp-Sprung auf einer Einweg-Planke landet wieder auf ihr, Fall aus 9 Kacheln landet auf der Planke
   (nie hindurch), Rolle gegen eine dünne Wand (1 Kachel) bleibt davor, harter Rückstoß (kb 340 / kbUp 460) unter
   niedriger Decke neben einer Wand – nie im Fels, kein NaN.
3) Unten + Sprung auf der Planke (gleichzeitig, kurz nacheinander): fällt hindurch und landet unten.
4) Pause-Menü (Esc) mitten im Sprung: dieselbe Landestelle und Sprunghöhe wie ohne Pause.
5) Koop: Spieler 2 fällt mitten im Sprung (liegt am Boden, nicht im Fels) und steht wieder auf; Ezekiel fällt mitten im
   Sprung (am Boden) – nie im Fels; Gebietswechsel mitten im Sprung in jedes Gebiet und jede Arena: beide frei, stehen.
6) Fuzzer fuzz98 (Saat fest): alle Gebiete, Arenen, Lager, Passage mit echten Treffern; Koop mit Fallen/Aufstehen und
   Gebietswechseln; echte Bildschleife mit Bildraten-Spitzen, Hintergrund und Pause – keine Funde.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("bewegung98")
FZ90 = open(os.path.join(HIER, "fuzz90.js"), encoding="utf-8").read()
FZ98 = open(os.path.join(HIER, "fuzz98.js"), encoding="utf-8").read()
GZ = open(os.path.join(HIER, "gezielt98.js"), encoding="utf-8").read()
RAF = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__rq = []; window.__manual = false;
  window.requestAnimationFrame = function (cb) { if (window.__manual) { window.__rq.push(cb); return 1; } return raf(cb); };
  window.__pump = function (now) { const q = window.__rq; window.__rq = []; for (const f of q) f(now); }; })();"""

# Demogorgon-Griff: Arena laden, Boss wecken, Tentakel packt mit der Spitze 2 px über dem Boden zu
GRIFF = """() => { const T = Z.TILE, W = Z.world, P = Z.player; Z.ui.modalOpen && Z.ui.close(); Z.godMode = true; Z.loadArea('demogorgon'); Z.ui.modalOpen && Z.ui.close();
  const lv = Z.level; P.x = 14 * T; P.y = 0; P.vx = P.vy = 0; Z.unstick(P);
  for (let i = 0; i < 400 && !(Z.boss && Z.boss.dg); i++) { __z.step(1); Z.input.endFrame(); }
  const b = Z.boss, d = b && b.dg; if (!d) return { boss: false };
  /* fester Stand auf dem Arenaboden suchen */
  let fx = null, fy = null; for (let tx = 6; tx < lv.W - 6 && fx == null; tx++) for (let ty = 2; ty < lv.H - 1; ty++) { if (!W.solidT(lv.get(tx, ty)) && !W.solidT(lv.get(tx, ty - 1)) && !W.solidT(lv.get(tx + 1, ty)) && W.solidT(lv.get(tx, ty + 1)) && W.solidT(lv.get(tx + 1, ty + 1)) && Math.abs(tx * T - d.bx) > 90) { fx = tx; fy = ty; break; } }
  Object.assign(P, { x: fx * T + 2, y: (fy + 1) * T - P.h, vx: 0, vy: 0, iframe: 0, act: null, rollT: 0 });
  for (let i = 0; i < 3; i++) { __z.step(1); Z.input.endFrame(); }
  const boden = (fy + 1) * T, a = d.arms[0], px = P.x + P.w / 2, ty0 = boden - 2;
  for (let i = 0; i < a.n; i++) { a.p[i * 2] = px; a.p[i * 2 + 1] = ty0; } a.mode = 'hold'; a.tx = px; a.ty = ty0; a.busy = true;
  d.held = { arm: a, t: 0, dur: 1.35, mash: 0, x0: px, y0: ty0, dir: px < d.bx ? -1 : 1, tx: px };
  const n0 = Z.bewegungsnetz.stand().griff; let maxIn = 0, n = 0, y0 = P.y, minY = P.y, haltT = 0;
  const tief = __w98.tief;
  for (let i = 0; i < 240; i++) { __z.step(1); Z.input.endFrame(); if (d.held) { n++; haltT = d.held.t; maxIn = Math.max(maxIn, tief(P)); minY = Math.min(minY, P.y); } }
  return { boss: true, gehalten: n, maxIn: +maxIn.toFixed(2), gehoben: Math.round(y0 - minY), eingriffe: Z.bewegungsnetz.stand().griff - n0, frei: !d.held, imFels: +tief(P).toFixed(2) }; }"""

S1 = """() => { const R = {}, w = __w98, P = Z.player, T = Z.TILE;
 __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); Z.paused = false;
 for (const [dk, lean] of [["60", false], ["15", true], ["jit", false], ["jit", true], ["spitze", false]]) {
   const k = dk + (lean ? "L" : "");
   let [cx, ty] = w.strecke({ plank: 4, onPlank: true }); const top = (ty - 4) * T;
   R["Planke-Sprung " + k] = Object.assign(w.lauf(t => t < 0.12 ? { jump: 1 } : {}, dk, 1.4, lean, 3), { soll: top });
   [cx, ty] = w.strecke({ plank: 3, hoch: 9 });
   R["Fall auf Planke " + k] = Object.assign(w.lauf(t => ({}), dk, 1.6, lean, 5), { soll: (ty - 3) * T });
   [cx, ty] = w.strecke({ wall: 2, dx: -16 });
   R["Rolle an dünne Wand " + k] = Object.assign(w.lauf(t => ({ right: 1, roll: (t % 0.5) < 0.06 ? 1 : 0 }), dk, 2.0, lean, 6), { soll: ty * T, wand: (cx + 2) * T });
   [cx, ty] = w.strecke({ ceil: 3, wall: 3 }); const hz = {};
   R["Rückstoß unter Decke " + k] = Object.assign(w.lauf(t => { for (const tt of [0.1, 0.7]) if (t >= tt && !hz[tt]) { hz[tt] = 1; Z.godMode = false; P.iframe = 0; P.hp = P.hpMax; Z.hurtPlayer(1, { x: P.x - 5, kb: 340, kbUp: 460, force: true }); Z.godMode = true; } return { right: 1, jump: (t % 0.4) < 0.1 ? 1 : 0 }; }, dk, 1.6, lean, 8), { soll: ty * T, wand: (cx + 3) * T });
 }
 return R; }"""

DROP = """([vor, frame]) => { const w = __w98, P = Z.player, T = Z.TILE, inp = Z.input;
  const [cx, ty] = w.strecke({ plank: 4, onPlank: true });
  if (frame) { const m = w.lauf(t => ({ down: 1, jump: t >= vor / 120 && t < vor / 120 + 0.05 ? 1 : 0 }), "60", 1.0, false, 2); return { feet: m.feet, boden: ty * T, maxIn: m.maxIn }; }
  for (let i = 0; i < 5; i++) { __z.step(1); inp.endFrame(); }
  for (let i = 0; i < 90; i++) { w.halte({ down: 1, jump: i >= vor && i < vor + 6 ? 1 : 0 }); __z.step(1); inp.endFrame(); }
  w.leer(); for (let i = 0; i < 60; i++) { __z.step(1); inp.endFrame(); }
  return { feet: P.y + P.h, boden: ty * T, maxIn: w.tief(P) }; }"""

PAUSE = """([pauseAt, dk]) => { const w = __w98, P = Z.player, T = Z.TILE; const [cx, ty] = w.strecke({}); let done = false, sah = false;
  const m = w.lauf(t => { if (pauseAt != null && !done && t >= pauseAt) { done = true; w.esc(); w.pumpe(16.7); sah = Z.paused && Z.ui.modalOpen; for (let i = 0; i < 40; i++) w.pumpe(16.7); Z.ui.modalOpen && Z.ui.close(); Z.paused = false; }
    return { right: 1, jump: t < 0.35 ? 1 : 0 }; }, dk, 1.0, false, 4, (mm, t) => { if (P.onGround && t > 0.15 && mm.land == null) mm.land = +P.x.toFixed(1); });
  return { land: m.land, h: +(ty * T - P.h - m.minY).toFixed(2), maxIn: m.maxIn, pause: sah }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 960, 540, init=RAF)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(400)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.paused = true; window.__manual = true"); pg.wait_for_timeout(200)
    pg.evaluate(GZ); pg.evaluate(FZ90); pg.evaluate(FZ98)
    T.check("Modul geladen, Haken außen", pg.evaluate("!!Z.bewegungsnetz && Z.haken.liste().some(h => h.name === 'updatePlayer' && h.schichten.indexOf('bewegungsnetz') >= 0)"))
    T.check("Bildschleife von Hand getaktet", pg.evaluate("__rq.length > 0"))

    # ---------- 1) Demogorgon-Griff ----------
    pg.evaluate("Z.bewegungsnetz.an.griff = true"); r = pg.evaluate(GRIFF)
    T.check("Demogorgon-Griff am Boden: nie im Fels, wird angehoben, endet", r.get("boss") and r["gehalten"] > 100 and r["maxIn"] <= 0.5 and r["gehoben"] > 60 and r["eingriffe"] >= 1 and r["frei"] and r["imFels"] <= 0.5, r)
    pg.evaluate("Z.bewegungsnetz.an.griff = false"); r0 = pg.evaluate(GRIFF); pg.evaluate("Z.bewegungsnetz.an.griff = true")
    T.check("Gegenprobe Schalter aus: steckt im Boden (alter Fehler)", r0.get("boss") and r0["maxIn"] > 5, r0)

    # ---------- 2) gezielte Fälle in der Bildschleife ----------
    pg.evaluate("() => { __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); }")
    R = pg.evaluate(S1)
    for k, m in R.items():
        ok = m["maxIn"] <= 0.5 and not m["nan"] and m["g"]
        if k.startswith("Planke-Sprung") or k.startswith("Fall auf Planke"):
            ok = ok and abs(m["feet"] - m["soll"]) < 0.5 and m["maxFeet"] <= m["soll"] + 0.5
        elif k.startswith("Rolle"):
            ok = ok and m["x"] + 12 <= m["wand"] + 0.01 and abs(m["feet"] - m["soll"]) < 0.5
        else:
            ok = ok and m["x"] + 12 <= m["wand"] + 0.01
        T.check(k + ": nie im Fels, nie durch Planke/Wand, landet", ok, m)

    # ---------- 3) Unten + Sprung ----------
    for vor in (0, 1, 3, 10):
        r = pg.evaluate(DROP, [vor, False])
        T.check("Unten + Sprung (Sprung %d Takte nach Unten): fällt durch die Planke, landet unten" % vor, abs(r["feet"] - r["boden"]) < 0.5 and r["maxIn"] <= 0.5, r)
    r = pg.evaluate(DROP, [0, True])
    T.check("Unten + Sprung gleichzeitig (Bildschleife, echte Tasten): fällt durch", abs(r["feet"] - r["boden"]) < 0.5 and r["maxIn"] <= 0.5, r)

    # ---------- 4) Pause mitten im Sprung ----------
    for dk in ("60", "jit"):
        pg.evaluate(PAUSE, [None, dk]); r0 = pg.evaluate(PAUSE, [None, dk]); r1 = pg.evaluate(PAUSE, [0.25, dk])
        T.check("Pause-Menü mitten im Sprung (%s): gleiche Landestelle und Höhe" % dk, r1["pause"] and r0["land"] is not None and r1["land"] is not None and abs(r0["land"] - r1["land"]) <= 3 and abs(r0["h"] - r1["h"]) <= 1.5 and r1["maxIn"] <= 0.5, (r0, r1))

    # ---------- 5) Koop ----------
    S2 = open(os.path.join(HIER, "gezielt98.js"), encoding="utf-8").read()  # (Helfer schon geladen)
    KOOP = """() => { const R = {}, w = __w98, P = Z.player, T = Z.TILE, K = Z.koop, inp = Z.input;
     __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); Z.paused = false;
     let [cx, ty] = w.strecke({});
     if (!K.p2) K.join('G', { kind: 'net' }); const Q = K.p2; Object.assign(Q, { x: P.x + 30, y: P.y, vx: 0, vy: 0, down: false, hp: Q.hpMax });
     Z.godMode = false; P.hp = P.hpMax; let mq = 0, qy = null;
     for (let i = 0; i < 200; i++) { K.set('jump', i < 20); if (i === 25) { qy = Q.y; K.hurt(99999, { force: true, kb: 0 }); } P.hp = P.hpMax; __z.step(1); inp.endFrame(); K.pressed.jump = false; if (i > 25) mq = Math.max(mq, w.tief(Q)); }
     R.p2faellt = { luft: qy < ty * T - Q.h - 10, down: Q.down, feet: Q.y + Q.h, boden: ty * T, maxIn: mq };
     K.reviveP2(); for (let i = 0; i < 30; i++) { __z.step(1); inp.endFrame(); }
     R.p2steht = { down: Q.down, g: Q.onGround, feet: Q.y + Q.h, boden: ty * T, inS: w.tief(Q) };
     [cx, ty] = w.strecke({}); Q.x = P.x - 40; Q.y = P.y; P.hp = P.hpMax; let mp = 0, py = null;
     for (let i = 0; i < 200; i++) { w.halte({ jump: i < 20 }); if (i === 25) { py = P.y; P.iframe = 0; P.hp = 1; Z.hurtPlayer(99999, { force: true, unblockable: true }); if (!P.koopDown) Z.onPlayerDeath({}); } __z.step(1); inp.endFrame(); if (i > 25) mp = Math.max(mp, w.tief(P)); }
     R.p1faellt = { luft: py < ty * T - P.h - 10, down: !!P.koopDown, tot: !!P.dead, feet: P.y + P.h, boden: ty * T, maxIn: mp };
     K.reviveP1(); Z.godMode = true; w.leer();
     const hop = {};
     for (const to of Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS))) {
       __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); w.strecke({}); Object.assign(Q, { x: P.x + 20, y: P.y, vx: 0, vy: 0, down: false, hp: Q.hpMax });
       w.halte({ jump: 1 }); K.set('jump', true);
       for (let i = 0; i < 12; i++) { __z.step(1); inp.endFrame(); K.pressed.jump = false; }
       const luft = !P.onGround && !Q.onGround;
       Z.loadArea(to); Z.ui.modalOpen && Z.ui.close(); Z.paused = false;
       let mi = 0, mq2 = 0; for (let i = 0; i < 150; i++) { if (i === 6) { w.halte({}); K.set('jump', false); } __z.step(1); inp.endFrame(); K.pressed.jump = false; mi = Math.max(mi, w.tief(P)); mq2 = Math.max(mq2, w.tief(Q)); }
       hop[to] = { luft, p1: +mi.toFixed(2), p2: +mq2.toFixed(2), g1: P.onGround || P.climbing, g2: Q.onGround || Q.climbing };
     }
     R.hop = hop; K.leave(); Z.godMode = true; w.leer();
     return R; }"""
    R = pg.evaluate(KOOP)
    r = R["p2faellt"]; T.check("Spieler 2 fällt mitten im Sprung: liegt am Boden, nie im Fels", r["luft"] and r["down"] and abs(r["feet"] - r["boden"]) < 0.5 and r["maxIn"] <= 0.5, r)
    r = R["p2steht"]; T.check("Spieler 2 steht wieder auf: steht, nicht im Fels", not r["down"] and r["g"] and r["inS"] <= 0.5, r)
    r = R["p1faellt"]; T.check("Ezekiel fällt mitten im Sprung (Koop): am Boden, nie im Fels", r["luft"] and r["down"] and not r["tot"] and abs(r["feet"] - r["boden"]) < 0.5 and r["maxIn"] <= 0.5, r)
    schlecht = {k: v for k, v in R["hop"].items() if not (v["luft"] and v["p1"] <= 0.5 and v["p2"] <= 0.5 and v["g1"] and v["g2"])}
    T.check("Gebietswechsel mitten im Sprung in alle %d Gebiete/Arenen: beide frei und stehen" % len(R["hop"]), len(R["hop"]) >= 20 and not schlecht, schlecht)

    # ---------- 6) Fuzzer ----------
    funde, schritte, takte = [], 0, 0
    areas = pg.evaluate("Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS)).concat(['lager','passage'])")
    KINDS = ["foe", "wall", "plat", "low", "ladder", "mover", "void", "liquid", "any"]
    plan = []
    for i, a in enumerate(areas):
        plan.append({"area": a, "seed": 98000 + i, "steps": 500, "kind": KINDS[i % len(KINDS)], "hits": True, "runes": i % 3 == 1})
        plan.append({"area": a, "seed": 98100 + i, "steps": 400, "kind": KINDS[(i + 4) % len(KINDS)], "hits": True, "p2": True, "p2ev": True, "hop": True})
    for i, a in enumerate(("torhof", "keller", "see", "glut", "demogorgon", "erzpriesterin", "herz", "lager")):
        plan.append({"area": a, "seed": 98200 + i, "steps": 300, "kind": KINDS[i % len(KINDS)], "hits": True, "frame": True, "pause": True, "bg": True, "lean": i % 2 == 1})
    for c in plan:
        r = pg.evaluate("(c) => __f98.episode(c)", c)
        schritte += r["steps"]; takte += r["ticks"]
        if r["ticks"] < r["steps"] * ((1.0 if c.get("lean") else 1.5) if c.get("frame") else 0.98): print("  wenige Takte", c["area"], c["seed"], r["steps"], r["ticks"], r.get("fremd"), r.get("tode"), r.get("ev"))
        for f in r["finds"]:
            funde.append((c["area"], c["seed"], f["t"], f.get("tick")))
    print("  Fuzzer: %d Episoden, %d Schritte, %d Takte" % (len(plan), schritte, takte))
    T.check("Fuzzer: %d Episoden (alle Gebiete/Arenen, Treffer, Koop, Gebietswechsel, Bildschleife) ohne Funde" % len(plan), not funde and takte > schritte, funde[:5])

    pg.evaluate("window.__manual = false; __pump(performance.now())")
    T.keine_seitenfehler()
    b.close()
T.ende()
