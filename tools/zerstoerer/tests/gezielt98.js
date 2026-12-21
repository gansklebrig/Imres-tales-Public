/* W98 gezielte Bewegungsfälle (echte Bildschleife über __pump) */
window.__w98 = (() => {
  const T = Z.TILE, inp = Z.input, W = Z.world, C = Z.PC;
  let uhr = 5e6; /* gemeinsame Bildschleifen-Uhr mit fuzz98 (window.__uhr98): frame() rechnet rückwärts laufende Zeit als 0 */
  const vor = ms => { uhr = Math.max(uhr, window.__uhr98 || 0) + ms; window.__uhr98 = uhr; return uhr; };
  const tief = (b) => { let m = 0; const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.001) / T), y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.001) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (W.solidT(W.tile(tx, ty))) { const ox = Math.min(b.x + b.w, (tx + 1) * T) - Math.max(b.x, tx * T), oy = Math.min(b.y + b.h, (ty + 1) * T) - Math.max(b.y, ty * T); m = Math.max(m, Math.min(ox, oy)); } return m; };
  function leer() { for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; inp.released[a] = false; } }
  let ks = {};
  function kd(a, d) { const c = (inp.keys[a] || [])[0]; if (c) window.dispatchEvent(new KeyboardEvent(d ? "keydown" : "keyup", { code: c, key: c, bubbles: true })); }
  function tasten(h) { for (const a of ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use"]) { const v = !!h[a]; if (v !== !!ks[a]) { kd(a, v); ks[a] = v; } } }
  function halte(h) { for (const a of ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use"]) { const v = !!h[a]; if (v && !inp.held[a]) inp.pressed[a] = true; if (!v && inp.held[a]) inp.released[a] = true; inp.held[a] = v; } }
  /* Prüfstrecke: Boden ty, 13 Kacheln Luft, Ränder; o.plank: Planke (Kachel 2) pk Kacheln über dem Boden; o.wall: dünne Wand (1 Kachel) bei cx+wx; o.ceil: Decke ck Kacheln über dem Boden */
  function strecke(o) {
    o = o || {}; const lv = W.lv, P = Z.player; Z.godMode = true; Z.settings.einstieg64 = false; Z.paused = false; Z.ui.modalOpen && Z.ui.close();
    if (!window.__eb98 || __eb98.lv !== lv) __eb98 = { lv, cx: Math.max(24, Math.min(lv.W - 25, Math.floor((P.x + P.w / 2) / T))), ty: Math.max(15, Math.min(lv.H - 3, Math.floor((P.y + P.h + 1) / T))) };
    const cx = __eb98.cx, ty = __eb98.ty;
    for (let tx = cx - 22; tx <= cx + 22; tx++) { const rand = Math.abs(tx - cx) === 22; lv.set(tx, ty, 1); lv.set(tx, ty + 1, 1); for (let k = 1; k <= 13; k++) lv.set(tx, ty - k, rand || k === 13 ? 1 : 0); }
    if (o.plank) for (let tx = cx - 12; tx <= cx + 12; tx++) lv.set(tx, ty - o.plank, 2);
    if (o.wall) for (let k = 1; k <= 12; k++) lv.set(cx + o.wall, ty - k, 1);
    if (o.ceil) for (let tx = cx - 21; tx <= cx + 21; tx++) for (let k = o.ceil; k <= 12; k++) lv.set(tx, ty - k, 1);
    Z.enemies.length = 0; Z.projs.length = 0; Z.hazards.length = 0; if (Z.traps) Z.traps.length = 0; if (Z.parcoursMovers) Z.parcoursMovers.length = 0;
    const fy = o.plank && o.onPlank ? (ty - o.plank) * T : ty * T;
    Object.assign(P, { x: cx * T + (o.dx || 0) + T / 2 - P.w / 2, y: fy - P.h - (o.hoch || 0) * T, h: 28, crouch: false, vx: 0, vy: 0, act: null, rollT: 0, rollCd: 0, hurtT: 0, ledge: null, climbing: false, face: 1, buf: {}, jumpBuf: 0, iframe: 0, dropT: 0, lastSafe: null });
    leer(); return [cx, ty];
  }
  /* dts: "60" | "15" | "jit" (7–250 ms gemischt) | "spitze" (250 ms) */
  function dtFn(k, seed) { let a = seed >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    if (k === "60") return () => 1000 / 60; if (k === "15") return () => 1000 / 15; if (k === "spitze") return () => 250;
    return () => { const x = r(); return x < 0.4 ? 1000 / 60 : x < 0.55 ? 7 : x < 0.7 ? 33 : x < 0.85 ? 50 + r() * 70 : 120 + r() * 130; }; }
  /* lauf: gezielter Ablauf in Spielzeit; plan(t) → gehaltene Tasten; je Bild messen */
  function lauf(plan, dtk, dauer, lean, seed, jeBild) {
    const P = Z.player; Z.gq.lean = !!lean; const dt = dtFn(dtk, seed || 7);
    for (let i = 0; i < 8; i++) { __pump(vor(1000 / 60)); } /* einschwingen */
    const m = { maxIn: 0, minY: P.y, maxFeet: P.y + P.h, t: 0, nan: false, g: false, bilder: 0 };
    const gt0 = Z.run.time; let t = 0;
    while (t < dauer && m.bilder < 1500) {
      if (Z.ui.modalOpen) { Z.ui.close(); m.fenster = (m.fenster || 0) + 1; } Z.paused = false;
      tasten(plan(t)); const ms = dt(); __pump(vor(ms)); m.bilder++;
      t = Z.run.time - gt0;
      if (!isFinite(P.x) || !isFinite(P.y)) m.nan = true;
      if (!P.shadowForm && !P._mist) m.maxIn = Math.max(m.maxIn, tief(P));
      m.minY = Math.min(m.minY, P.y); m.maxFeet = Math.max(m.maxFeet, P.y + P.h);
      if (jeBild) jeBild(m, t);
    }
    tasten({}); leer(); m.g = P.onGround; m.feet = +(P.y + P.h).toFixed(2); m.x = +P.x.toFixed(2); m.maxIn = +m.maxIn.toFixed(2); m.minY = +m.minY.toFixed(2); m.maxFeet = +m.maxFeet.toFixed(2);
    return m;
  }
  function esc() { window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "Escape", key: "Escape", bubbles: true })); }
  return { strecke, lauf, tief, leer, halte, esc, pumpe: ms => { __pump(vor(ms)); }, uhr: () => uhr };
})();
