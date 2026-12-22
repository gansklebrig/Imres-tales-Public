"""W90 Bewegung (bewegung90.js): Bugjagd bei Bewegung – Funde des Bewegungs-Fuzzers als Regressionsprüfungen.
1) Kante hochziehen (Fuzzer-Fund in Torhof/Wehrgang/Hafen/Glocken: der Körper glitt mitten in der Animation bis zu 3 px
   durch die Felsecke): auf einer Prüfstrecke Sprung gegen einen Absatz, je Schritt geprüft – nie im Fels, gleiche Dauer,
   steht danach oben. Gegenprobe mit Schalter aus: Durchgreifen messbar.
2) Sicherheitsnetz (Fuzzer-Funde Demogorgon-Arena: Tentakelgriff drückte Ezekiel 3 px in die Arenawand; See: Greifer vor
   einer Wand setzte ihn 9 px hinein): steckt er nach seinem Schritt bzw. im Griff nach dem Gegner-Update im Fels, wird er
   auf kürzestem Weg frei.
2b) Leiter aus der Hocke: klettert aufgerichtet. 2c) Spieler 2 nach Gebietswechsel: kein alter „sicherer Platz“ mehr.
1b) Kante im Augenblick, in dem die Schattengestalt endet: Ziel auf 28 px umgerechnet.
3) Sprungbahn über Bildraten (echte Bildschleife, von Hand getaktet: 144/60/30/15 Bilder/s, Handheld-Teilschritte an/aus):
   voller Sprung gleich hoch und weit, Tipp-Hüpfer gleich hoch; Tab-Wechsel mitten im Sprung: landet sauber.
4) Kojote/Eingabepuffer: kurz nach der Kante voller Sprung, später nur der Doppelsprung, danach kein weiterer Luftsprung;
   Druck kurz vor der Landung springt nach der Landung.
5) Fuzzer (Saat fest): Episoden in Gebiet, Lager, Passage und Arenen mit Spieler 2, Rückstößen, Bewegungs-Runen und Touch-Zielhilfe – keine Funde
   (nie im Fels, nie außerhalb, kein NaN, kein Durchtunneln, keine Extra-Luftsprünge, kein Endlos-Fall, Gegner nicht im Fels).
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("bewegung90")
FZ = open(os.path.join(HIER, "fuzz90.js"), encoding="utf-8").read()
RAF = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__rq = []; window.__manual = false;
  window.requestAnimationFrame = function (cb) { if (window.__manual) { window.__rq.push(cb); return 1; } return raf(cb); };
  window.__pump = function (now) { const q = window.__rq; window.__rq = []; for (const f of q) f(now); }; })();"""
# Prüfstrecke: ebener Boden, 13 Kacheln Luft, wahlweise ein Absatz (Höhe hk Kacheln) rechts
STRECKE = """([hk]) => { const T = Z.TILE, lv = Z.world.lv, P = Z.player; __z.god(true); Z.settings.einstieg64 = false;
  if (!window.__eb || window.__eb.lv !== lv) window.__eb = { lv, cx: Math.max(24, Math.min(lv.W - 25, Math.floor((P.x + P.w / 2) / T))), ty: Math.max(15, Math.min(lv.H - 3, Math.floor((P.y + P.h + 1) / T))) };
  const cx = __eb.cx, ty = __eb.ty;
  for (let tx = cx - 22; tx <= cx + 22; tx++) { const rand = Math.abs(tx - cx) === 22; lv.set(tx, ty, 1); lv.set(tx, ty + 1, 1); for (let k = 1; k <= 13; k++) lv.set(tx, ty - k, rand || k === 13 ? 1 : 0); }
  if (hk) for (let tx = cx + 2; tx <= cx + 6; tx++) for (let k = 1; k <= hk; k++) lv.set(tx, ty - k, 1);
  Z.enemies.length = 0; Z.projs.length = 0; Z.hazards.length = 0; if (Z.traps) Z.traps.length = 0; if (Z.parcoursMovers) Z.parcoursMovers.length = 0;
  Object.assign(P, { x: (hk ? cx - 1 : cx - 18) * T + T / 2 - P.w / 2, y: ty * T - P.h, h: 28, crouch: false, vx: 0, vy: 0, act: null, rollT: 0, hurtT: 0, ledge: null, climbing: false, face: 1, buf: {}, jumpBuf: 0, iframe: 0 });
  const inp = Z.input; for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
  for (let i = 0; i < 20; i++) { __z.step(1); inp.endFrame(); } return [cx, ty, P.onGround]; }"""
# Eingabeplan in Spielzeit (je Schritt 1/120 s); Spur: Kante, Durchgreifen (px), Position
KANTE = """([plan, n]) => { const P = Z.player, inp = Z.input, ev = plan.slice(); let t = 0, maxIn = 0, le = 0, leT = 0, l0 = null, inLe = 0;
  const T = Z.TILE, W = Z.world;
  const tief = () => { let m = 0; const x0 = Math.floor(P.x / T), x1 = Math.floor((P.x + P.w - 0.001) / T), y0 = Math.floor(P.y / T), y1 = Math.floor((P.y + P.h - 0.001) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (W.solidT(W.tile(tx, ty))) { const ox = Math.min(P.x + P.w, (tx + 1) * T) - Math.max(P.x, tx * T), oy = Math.min(P.y + P.h, (ty + 1) * T) - Math.max(P.y, ty * T); m = Math.max(m, Math.min(ox, oy)); } return m; };
  for (let k = 0; k < n; k++) {
    while (ev.length && ev[0][0] <= t + 1e-9) { const e = ev.shift(); if (e[2]) { if (!inp.held[e[1]]) inp.pressed[e[1]] = true; inp.held[e[1]] = true; } else { inp.held[e[1]] = false; inp.released[e[1]] = true; } }
    __z.step(1); inp.endFrame(); t += 1 / 120;
    if (P.ledge) { if (!l0) l0 = Object.assign({}, P.ledge); le++; inLe = Math.max(inLe, tief()); }
    else if (l0 && !leT) { leT = le; l0.g = P.onGround; l0.feet = P.y + P.h; }
    maxIn = Math.max(maxIn, tief());
  }
  for (const a in inp.held) inp.held[a] = false;
  return { ledge: !!l0, ticks: leT || le, maxIn: +maxIn.toFixed(2), inLedge: +inLe.toFixed(2), g: l0 ? l0.g : P.onGround, feet: l0 ? l0.feet : P.y + P.h, top: l0 ? l0.y1 + P.h : null, x: P.x }; }"""
MISS = """async ([fps, holdMs, lean, pauseAt, gapMs]) => {
  const P = Z.player, inp = Z.input, kd = (a, d) => { const c = (inp.keys[a] || [])[0]; window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  Z.gq.lean = lean; Z.paused = false; Z.ui.modalOpen && Z.ui.close();
  window.__manual = true; await new Promise(r => setTimeout(r, 80)); let now = Math.max(performance.now(), window.__vnow || 0) + 50;
  const M = window.__m90 = { on: false, minY: 1e9, land: null, air: 0, inS: 0 };
  Z.haken.nach('updatePlayer', 'w90-messung', function (_, a) { const Q = a[0]; if (!M.on || Q !== Z.player) return; M.minY = Math.min(M.minY, Q.y); if (!Q.onGround) M.air += a[1]; if (Z.bewegungsnetz.steckt(Q)) M.inS++; if (M.air > 0 && Q.onGround && !M.land) M.land = { x: Q.x, air: M.air }; });
  const dtF = 1000 / fps;
  for (let i = 0; i < 20; i++) { now += dtF; __pump(now); }
  const x0 = P.x, y0 = P.y; M.on = true; const gt0 = Z.run.time; let t = 0, paused = false, nan = false;
  kd('right', true); kd('jump', true);
  for (let f = 0; f < 3000 && !M.land; f++) {
    if (holdMs >= 0 && (Z.run.time - gt0) * 1000 >= holdMs - 0.01) kd('jump', false);
    if (pauseAt != null && !paused && t >= pauseAt) {
      paused = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur'));
      now += gapMs; __pump(now);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
      if (Z.ui.modalOpen) Z.ui.close(); Z.paused = false; kd('right', true);
    }
    now += dtF; t += dtF; __pump(now);
    if (!isFinite(P.x) || !isFinite(P.y)) nan = true;
  }
  kd('right', false); kd('jump', false); M.on = false; window.__vnow = now;
  window.__manual = false; __pump(performance.now());
  return { fps, holdMs, lean, h: +(y0 - M.minY).toFixed(2), dx: M.land ? +(M.land.x - x0).toFixed(1) : null, airMs: M.land ? +(M.land.air * 1000).toFixed(0) : null, inS: M.inS, nan, g: P.onGround };
}"""
# Sprungimpulse bei festem Ablauf zählen (Kante: Absatz links, Spieler läuft nach rechts hinunter)
KOJOTE = """([pressT, secondT, n]) => { const P = Z.player, inp = Z.input, T = Z.TILE, W = Z.world, lv = W.lv, cx = __eb.cx, ty = __eb.ty;
  for (let tx = cx - 21; tx <= cx; tx++) for (let k = 1; k <= 4; k++) lv.set(tx, ty - k, 1); /* Plateau 4 Kacheln hoch, rechts davon tief */
  Object.assign(P, { x: (cx - 2) * T, y: (ty - 4) * T - P.h, vx: 0, vy: 0, act: null, rollT: 0, buf: {}, jumpBuf: 0, airJumps: 1, coyote: 0 });
  for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
  for (let i = 0; i < 10; i++) { __z.step(1); inp.endFrame(); }
  let off = null, t = 0; const imp = [];
  let pv = P.vy;
  for (let k = 0; k < n; k++) {
    inp.held.right = true;
    if (off == null && !P.onGround) off = t;
    let pr = false;
    if (off != null) { const s = t - off; for (const pt of [pressT, secondT]) if (pt != null && s >= pt && s < pt + 1 / 120 - 1e-9) pr = true; }
    if (pr) { inp.pressed.jump = true; inp.held.jump = true; } else inp.held.jump = false;
    __z.step(1); inp.endFrame(); t += 1 / 120;
    if (P.vy < -250 && pv > -100) imp.push(Math.round(P.vy * (P.vy < -380 ? 1 : 1)));
    pv = P.vy;
    if (off != null && P.onGround && t - off > 0.1) break;
  }
  inp.held.right = false; inp.held.jump = false;
  return { imp, off: off != null }; }"""
PUFFER = """() => { const P = Z.player, inp = Z.input; for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
  /* Doppelsprung schon verbraucht, fällt; Druck 0,1 s vor der Landung */
  Object.assign(P, { y: P.y - 60, vy: 120, onGround: false, airJumps: 0, coyote: 0, jumpBuf: 0, vx: 0 });
  let land = null, t = 0, sprang = null, pressed = false;
  for (let k = 0; k < 240; k++) {
    const willLand = P.y + P.h + P.vy * 0.1 + 0.5 * 1900 * 0.01 >= __eb.ty * 16 - 0.5;
    if (!pressed && !P.onGround && willLand) { inp.pressed.jump = true; inp.held.jump = true; pressed = t; }
    __z.step(1); inp.endFrame(); t += 1 / 120;
    if (P.onGround && land == null) land = t;
    if (land != null && P.vy < -380) { sprang = t - land; break; }
  }
  inp.held.jump = false; return { pressedVor: land != null && pressed !== false ? +(land - pressed).toFixed(3) : null, sprangNach: sprang == null ? null : +sprang.toFixed(3) }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 960, 540, init=RAF)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(600)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    T.check("Modul geladen, Haken außen", pg.evaluate("!!Z.bewegungsnetz && Z.haken.liste().some(h => h.name === 'updatePlayer' && h.schichten.indexOf('bewegungsnetz') >= 0 && h.aussen)"))

    # ---------- 1) Kante hochziehen ----------
    gegriffen = 0
    for hk, plan in ((3, [[0, "right", True], [0, "jump", True], [0.08, "jump", False]]), (3, [[0, "right", True], [0.3, "jump", True], [0.38, "jump", False]]),
                     (4, [[0, "right", True], [0, "jump", True], [0.2, "jump", False]]), (4, [[0, "right", True], [0.2, "jump", True], [0.28, "jump", False]])):
        pg.evaluate("Z.bewegungsnetz.an.netz = true")
        s0 = pg.evaluate(STRECKE, [hk])
        r = pg.evaluate(KANTE, [plan, 150])
        if r["ledge"]:
            gegriffen += 1
            T.check("Kante %d Kacheln (%s): nie im Fels, gleiche Dauer, steht oben" % (hk, plan[2][0]), r["inLedge"] <= 0.5 and r["maxIn"] <= 0.5 and 17 <= r["ticks"] <= 20 and r["g"] and abs(r["feet"] - r["top"]) < 0.5, r)
            pg.evaluate("Z.bewegungsnetz.an.netz = false")
            pg.evaluate(STRECKE, [hk])
            r0 = pg.evaluate(KANTE, [plan, 150])
            pg.evaluate("Z.bewegungsnetz.an.netz = true")
            print("  vorher (Schalter aus):", r0)
    T.check("Kantengriff ausgelöst (alle vier Fälle)", gegriffen == 4, gegriffen)
    pg.evaluate("Z.bewegungsnetz.an.netz = false"); pg.evaluate(STRECKE, [4])
    r0 = pg.evaluate(KANTE, [[[0, "right", True], [0.2, "jump", True], [0.28, "jump", False]], 150])
    pg.evaluate("Z.bewegungsnetz.an.netz = true")
    T.check("Gegenprobe Schalter aus: Körper greift durch die Felsecke (alter Fehler)", r0["ledge"] and r0["inLedge"] > 0.5, r0)

    # ---------- 1b) Kante im Augenblick, in dem die Schattengestalt endet (Fuzzer-Fund Keller, Saat 5071) ----------
    SCHATTEN = """() => { const P = Z.player, inp = Z.input, T = Z.TILE, cx = __eb.cx, ty = __eb.ty, top = (ty - 4) * T, W = Z.world;
      Z.runeAll = true; for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
      Object.assign(P, { h: 12, shadowForm: true, rollT: 0, x: (cx + 2) * T - P.w - 0.5, y: top + 3, vx: 0, vy: 10, onGround: false, act: null, ledge: null, face: 1 });
      let le = false, maxIn = 0; const tief = () => Z.bewegungsnetz.steckt(P, 0.5) ? 1 : 0;
      for (let k = 0; k < 60; k++) { inp.held.right = true; __z.step(1); inp.endFrame(); if (P.ledge) le = true; maxIn = Math.max(maxIn, tief()); if (le && !P.ledge) break; }
      inp.held.right = false; Z.runeAll = false;
      return { kante: le, h: P.h, imFels: maxIn, fuesse: P.y + P.h, oben: top, g: P.onGround }; }"""
    pg.evaluate(STRECKE, [4]); r = pg.evaluate(SCHATTEN)
    T.check("Kante beim Ende der Schattengestalt: richtet sich auf, steht auf dem Absatz, nie im Fels", r["kante"] and r["h"] == 28 and r["imFels"] == 0 and abs(r["fuesse"] - r["oben"]) < 0.5, r)
    pg.evaluate("Z.bewegungsnetz.an.netz = false"); pg.evaluate(STRECKE, [4]); r0 = pg.evaluate(SCHATTEN); pg.evaluate("Z.bewegungsnetz.an.netz = true")
    T.check("Gegenprobe Schalter aus: landet 16 px tief im Absatz (alter Fehler)", r0["kante"] and r0["imFels"] == 1 and r0["fuesse"] - r0["oben"] > 10, r0)

    # ---------- 2) Sicherheitsnetz ----------
    pg.evaluate(STRECKE, [3])
    n0 = pg.evaluate("Z.bewegungsnetz.stand().netz")
    r = pg.evaluate("""() => { const P = Z.player, T = Z.TILE, cx = __eb.cx, ty = __eb.ty; const wx = (cx + 2) * T;
      Object.assign(P, { x: wx - P.w + 3, y: ty * T - P.h, vx: 0, vy: 0 }); const x0 = P.x; __z.step(1); Z.input.endFrame();
      return { steckt: Z.bewegungsnetz.steckt(P), dx: +(P.x - x0).toFixed(2), dy: +(P.y - (ty * T - P.h)).toFixed(2) }; }""")
    T.check("3 px in der Wand (wie nach dem Demogorgon-Griff): nach einem Schritt frei, kürzester Weg", not r["steckt"] and -4 <= r["dx"] < 0 and abs(r["dy"]) < 0.01, r)
    T.check("Netz zählt den Eingriff", pg.evaluate("Z.bewegungsnetz.stand().netz") == n0 + 1)
    pg.evaluate("Z.bewegungsnetz.an.netz = false")
    r = pg.evaluate("""() => { const P = Z.player, T = Z.TILE, cx = __eb.cx, ty = __eb.ty; const wx = (cx + 2) * T;
      Object.assign(P, { x: wx - P.w + 3, y: ty * T - P.h, vx: 0, vy: 0 }); __z.step(1); Z.input.endFrame(); return Z.bewegungsnetz.steckt(P); }""")
    pg.evaluate("Z.bewegungsnetz.an.netz = true")
    T.check("Gegenprobe Schalter aus: bleibt im Fels stecken", r)

    GRIFF = """() => { const P = Z.player, T = Z.TILE, cx = __eb.cx, ty = __eb.ty, wx = (cx + 2) * T; Z.enemies.length = 0;
      Object.assign(P, { x: wx - P.w + 6, y: ty * T - P.h, vx: 0, vy: 0, grabbed: { dead: false, act: {} } });
      Z.updateEnemies(1 / 120); const r = { steckt: Z.bewegungsnetz.steckt(P), dx: +(P.x - (wx - P.w + 6)).toFixed(2) }; P.grabbed = null; return r; }"""
    pg.evaluate(STRECKE, [3]); r = pg.evaluate(GRIFF)
    T.check("Gegnergriff vor der Wand (Fuzzer-Fund See): nach dem Gegner-Update frei", not r["steckt"] and -7 <= r["dx"] < 0, r)

    # ---------- 2b) Leiter aus der Hocke ----------
    LEITER = """() => { const P = Z.player, inp = Z.input, T = Z.TILE, lv = Z.world.lv, cx = __eb.cx, ty = __eb.ty;
      for (let k = 1; k <= 9; k++) lv.set(cx + 8, ty - k, 4);
      Object.assign(P, { x: (cx + 8) * T + T / 2 - P.w / 2, y: ty * T - P.h, vx: 0, vy: 0 });
      for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
      for (let k = 0; k < 20; k++) { inp.held.down = true; __z.step(1); inp.endFrame(); }
      const h0 = P.h; inp.held.down = false; inp.held.up = true; inp.pressed.up = true;
      const hs = []; for (let k = 0; k < 40; k++) { __z.step(1); inp.endFrame(); if (P.climbing) hs.push(P.h); }
      inp.held.up = false; return { h0, kletterte: hs.length, hoeheBeimKlettern: hs.slice(-1)[0], steckt: Z.bewegungsnetz.steckt(P) }; }"""
    pg.evaluate(STRECKE, [0]); r = pg.evaluate(LEITER)
    T.check("geduckt an die Leiter, dann hoch: klettert aufgerichtet (28 px), nicht im Fels", r["h0"] == 17 and r["kletterte"] > 20 and r["hoeheBeimKlettern"] == 28 and not r["steckt"], r)
    pg.evaluate("Z.bewegungsnetz.an.netz = false"); pg.evaluate(STRECKE, [0]); r0 = pg.evaluate(LEITER); pg.evaluate("Z.bewegungsnetz.an.netz = true")
    T.check("Gegenprobe Schalter aus: kletterte in Hockgestalt (alter Fehler)", r0["kletterte"] > 20 and r0["hoeheBeimKlettern"] == 17, r0)

    # ---------- 2c) Spieler 2: sicherer Platz aus dem alten Gebiet (Fuzzer-Fund Hafen/Sturm/See) ----------
    P2ALT = """() => { const K = Z.koop; if (!K.p2) K.join('G', { kind: 'net' }); const Q = K.p2;
      Q.lastSafe = { x: 20, y: 20 }; /* Platz im alten Gebiet: hier mitten im Fels */
      Z.loadArea('torhof'); Z.ui.modalOpen && Z.ui.close(); for (let k = 0; k < 3; k++) { __z.step(1); Z.input.endFrame(); }
      const P = Z.player, T = Z.TILE, lv = Z.world.lv, tx = Math.floor((Q.x + Q.w / 2) / T), ty = Math.floor((Q.y + Q.h + 1) / T);
      const tiles = []; for (let x = tx - 1; x <= tx + 1; x++) { tiles.push([x, ty - 1, lv.get(x, ty - 1)]); lv.set(x, ty - 1, 6); }
      Q.y = ty * T - Q.h; Q.vy = 0; Q.iframe = 0; for (let k = 0; k < 2; k++) { __z.step(1); Z.input.endFrame(); }
      for (const [x, y, v] of tiles) lv.set(x, y, v);
      const fels = Z.bewegungsnetz.steckt(Q, 0.5), d = Math.hypot(Q.x - P.x, Q.y - P.y);
      K.leave(); return { fels, abstand: Math.round(d), q: [Math.round(Q.x), Math.round(Q.y)] }; }"""
    r = pg.evaluate(P2ALT)
    T.check("Spieler 2 fällt kurz nach dem Gebietswechsel ins Wasser: zurück neben Ezekiel, nicht in den Fels", not r["fels"] and r["abstand"] < 60, r)
    pg.evaluate("Z.bewegungsnetz.an.netz = false"); r0 = pg.evaluate(P2ALT); pg.evaluate("Z.bewegungsnetz.an.netz = true")
    T.check("Gegenprobe Schalter aus: an den alten Platz versetzt (im Fels)", r0["fels"] or r0["abstand"] > 200, r0)
    pg.evaluate("() => { __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); }"); pg.wait_for_timeout(300); pg.evaluate("Z.ui.modalOpen && Z.ui.close()")

    # ---------- 4) Kojote / Puffer ----------
    pg.evaluate(STRECKE, [0])
    r = pg.evaluate(KOJOTE, [0.05, None, 200])
    T.check("Kojote: 0,05 s nach der Kante → voller Sprung", r["off"] and len(r["imp"]) == 1 and r["imp"][0] <= -400, r)
    pg.evaluate(STRECKE, [0])
    r = pg.evaluate(KOJOTE, [0.2, 0.45, 260])
    T.check("nach der Kojote-Zeit: nur Doppelsprung, zweiter Druck ohne Wirkung", r["off"] and len(r["imp"]) == 1 and -380 < r["imp"][0] < -300, r)
    pg.evaluate(STRECKE, [0])
    r = pg.evaluate(PUFFER)
    T.check("Druck kurz vor der Landung (Doppelsprung verbraucht) → Sprung direkt nach der Landung", r["sprangNach"] is not None and r["sprangNach"] <= 0.02 and r["pressedVor"] and r["pressedVor"] <= 0.15, r)

    # ---------- 3) Bildraten ----------
    res = {}
    for lean in (True, False):
        for hold in (-1, 0):
            for fps in (144, 60, 30, 15):
                pg.evaluate(STRECKE, [0]); r = pg.evaluate(MISS, [fps, hold, lean, None, 0]); res[(lean, hold, fps)] = r
    voll = [res[(l, -1, f)] for l in (True, False) for f in (144, 60, 30, 15)]
    tipp = [res[(l, 0, f)] for l in (True, False) for f in (144, 60, 30, 15)]
    hs = [r["h"] for r in voll]; ds = [r["dx"] for r in voll if r["dx"] is not None]
    T.check("voller Sprung: gleiche Höhe über 144/60/30/15 Bilder/s (±1 px)", len(hs) == 8 and max(hs) - min(hs) <= 1 and 55 < min(hs), hs)
    T.check("voller Sprung: gleiche Weite (±3 px)", len(ds) == 8 and max(ds) - min(ds) <= 3, ds)
    ht = [r["h"] for r in tipp]
    T.check("Tipp-Hüpfer: gleiche Höhe (±2 px)", max(ht) - min(ht) <= 2 and min(ht) > 18, ht)
    T.check("nie im Fels, kein NaN, landet", all(r["inS"] == 0 and not r["nan"] and r["g"] for r in voll + tipp))
    for fps in (60, 30):
        pg.evaluate(STRECKE, [0]); r = pg.evaluate(MISS, [fps, -1, True, 200, 5000])
        T.check("Tab-Wechsel mitten im Sprung (%d Bilder/s, 5 s weg): landet sauber" % fps, r["g"] and r["inS"] == 0 and not r["nan"] and r["dx"] is not None and r["h"] > 30, r)

    # ---------- 5) Fuzzer ----------
    pg.evaluate(FZ)
    HART = ("nan", "inSolid", "outside", "tunnel", "ledgeInWall", "ledgeStuck", "actStuck", "rollLong", "climbNoLadder", "crouchStuck",
            "airJumpExtra", "endlessFall", "p2InSolid", "p2Outside", "p2Tunnel", "p2EndlessFall", "p2NaN", "exception", "netz")
    funde, schritte = [], 0
    for i, (a, kind) in enumerate((("torhof", "wall"), ("keller", "low"), ("glocken", "ladder"), ("hafen", "plat"), ("lager", "any"),
                                   ("passage", "any"), ("labor", "foe"), ("demogorgon", "foe"), ("sturm", "foe"), ("see", "liquid"))):
        r = pg.evaluate("(c) => { Z.paused = true; const r = __fz.episode(c); Z.paused = true; return r; }",
                        {"area": a, "seed": 9000 + i, "steps": 600, "kind": kind, "p2": i % 2 == 0, "knock": True, "runes": i % 3 == 1, "touch": i % 3 == 2})
        schritte += r["steps"]
        for f in r["finds"]:
            t = f["t"].split(":")[0]
            if t in HART or t.startswith("enemyInSolid") or t.startswith("enemyOut") or t.startswith("enemyNaN"):
                f.pop("ring", None); funde.append((a, kind, f))
    T.check("Fuzzer: 10 Episoden (Gebiete, Lager, Passage, Arenen, Spieler 2, Rückstoß) ohne Funde", not funde and schritte > 4000, (schritte, funde[:3]))

    T.keine_seitenfehler()
    b.close()
T.ende()
