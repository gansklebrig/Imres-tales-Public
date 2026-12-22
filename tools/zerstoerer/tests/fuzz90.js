/* W90 Bewegungs-Fuzzer für t_bewegung90.py (läuft in der Seite). window.__fz.episode(cfg) → Funde (Saat + Eingabefolge reproduzierbar).
   Deterministisch: Math.random während einer Episode aus Saat (mulberry32), Eingaben aus eigener Saat. */
(function () {
  if (window.__fz) return;
  const Z = window.Z, W = Z.world, T = Z.TILE, inp = Z.input, C = Z.PC;
  const R0 = Math.random;
  let det = false, s = 1;
  const mul = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = function () { return det ? mul() : R0(); };
  const PN = performance.now.bind(performance), DN = Date.now;
  let vnow = 0;
  performance.now = function () { return det ? vnow : PN(); };
  Date.now = function () { return det ? 1766000000000 + vnow : DN(); };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ACT = ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use", "potion"];
  const solid = (tx, ty) => W.solidT(W.tile(tx, ty));
  function overlapSolid(b, ins) {
    ins = ins || 0.25;
    const x0 = Math.floor((b.x + ins) / T), x1 = Math.floor((b.x + b.w - ins) / T), y0 = Math.floor((b.y + ins) / T), y1 = Math.floor((b.y + b.h - ins) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) return [tx, ty, W.tile(tx, ty)];
    return null;
  }
  function seg(a, b, w, h) { const dx = b.x - a.x, dy = b.y - a.y, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    for (let i = 1; i < n; i++) { const k = i / n; const r = overlapSolid({ x: a.x + dx * k, y: a.y + dy * k, w, h }, 1.5); if (r) return r; } return null; }
  function sweepHit(a, b, w, h) { /* Strecke a→b: frei, wenn die gerade Linie oder einer der beiden Winkelwege (erst senkrecht/erst waagrecht) frei ist (Stufen, Kantenschub) */
    const r = seg(a, b, w, h); if (!r) return null;
    const m1 = { x: a.x, y: b.y }, m2 = { x: b.x, y: a.y };
    if (!overlapSolid(Object.assign({ w, h }, m1), 1.5) && !seg(a, m1, w, h) && !seg(m1, b, w, h)) return null;
    if (!overlapSolid(Object.assign({ w, h }, m2), 1.5) && !seg(a, m2, w, h) && !seg(m2, b, w, h)) return null;
    return r;
  }
  const fin = v => typeof v === "number" && isFinite(v);
  /* W94: absichtliches Rücksetzen (Gezeiten tideTick, Flutkammer, Stacheln, Spieler 2 neben Ezekiel): Stillstand, mittig auf einer Kachel, Sprung > 12 px – kein Durchtunneln */
  const rueck = (b, p) => b.vx === 0 && b.vy === 0 && Math.abs(((b.x + b.w / 2) % T) - T / 2) < 0.01 && (Math.abs(b.x - p.x) > 12 || Math.abs(b.y - p.y) > 12);
  function setIn(held) { /* direkt (Schrittmodus) */
    for (const a of ACT) { const v = !!held[a]; if (v && !inp.held[a]) inp.pressed[a] = true; if (!v && inp.held[a]) inp.released[a] = true; inp.held[a] = v; }
  }
  function clearIn() { for (const a of ACT) { inp.held[a] = false; inp.pressed[a] = false; inp.released[a] = false; } }

  /* ---------- Programme ---------- */
  /* Makro → Liste von [schritte, gehalten{}] */
  function macro(r, kind) {
    const d = r() < 0.5 ? "left" : "right", o = d === "left" ? "right" : "left";
    const H = (o2) => o2;
    const n = (a, b) => Math.round(a + r() * (b - a));
    switch (kind) {
      case "run": return [[n(20, 120), { [d]: 1 }]];
      case "jump": { const hold = n(1, 50); const dir = r() < 0.7 ? { [d]: 1 } : {}; return [[hold, Object.assign({ jump: 1 }, dir)], [n(10, 80), dir]]; }
      case "djump": { const t1 = n(4, 50), t2 = n(1, 40); const dir = r() < 0.7 ? { [d]: 1 } : {}; return [[t1, Object.assign({ jump: 1 }, dir)], [n(1, 30), dir], [t2, Object.assign({ jump: 1 }, dir)], [n(20, 90), dir]]; }
      case "tjump": /* dreifacher Druck: keine dritte Luftsprung erlaubt */ { const dir = { [d]: 1 }; return [[n(3, 20), Object.assign({ jump: 1 }, dir)], [n(1, 8), dir], [n(2, 10), Object.assign({ jump: 1 }, dir)], [n(1, 8), dir], [n(2, 10), Object.assign({ jump: 1 }, dir)], [n(30, 90), dir]]; }
      case "roll": return [[n(1, 4), { roll: 1, [d]: r() < 0.7 ? 1 : 0 }], [n(10, 60), { [d]: r() < 0.5 ? 1 : 0 }]];
      case "rolljump": return [[n(1, 3), { roll: 1, [d]: 1 }], [n(8, 30), { [d]: 1 }], [n(2, 30), { jump: 1, [d]: 1 }], [n(10, 60), { [d]: 1 }]];
      case "crouchroll": return [[n(20, 60), { down: 1 }], [n(1, 3), { down: 1, roll: 1, [d]: 1 }], [n(10, 50), { down: r() < 0.5 ? 1 : 0, [d]: 1 }], [n(10, 50), {}]];
      case "crawl": return [[n(30, 120), { down: 1, [d]: 1 }], [n(5, 30), { [d]: 1 }]];
      case "drop": return [[n(2, 10), { down: 1 }], [n(1, 6), { down: 1, jump: 1 }], [n(20, 80), { down: r() < 0.5 ? 1 : 0 }]];
      case "attack": { const a = r() < 0.6 ? "a1" : "a2"; const dir = r() < 0.5 ? { [d]: 1 } : {}; return [[n(1, 4), Object.assign({ [a]: 1 }, dir)], [n(3, 30), dir], [n(1, 4), Object.assign({ [a]: 1 }, dir)], [n(10, 50), dir]]; }
      case "jumpattack": return [[n(5, 30), { jump: 1, [d]: 1 }], [n(1, 3), { a1: 1, [d]: 1 }], [n(10, 50), { [d]: 1 }]];
      case "upattack": return [[n(1, 4), { up: 1, a1: 1 }], [n(10, 40), { up: r() < 0.5 ? 1 : 0 }]];
      case "plunge": return [[n(10, 40), { jump: 1, [d]: r() < 0.5 ? 1 : 0 }], [n(2, 20), {}], [n(1, 4), { down: 1, a1: 1 }], [n(30, 90), { down: r() < 0.5 ? 1 : 0 }]];
      case "climb": return [[n(30, 150), { up: 1 }], [n(1, 30), { up: 1, [d]: r() < 0.5 ? 1 : 0 }], [n(10, 60), { down: r() < 0.3 ? 1 : 0 }]];
      case "ladderjump": return [[n(20, 80), { up: 1 }], [n(1, 4), { jump: 1, [d]: r() < 0.7 ? 1 : 0, up: r() < 0.3 ? 1 : 0 }], [n(10, 60), { up: r() < 0.5 ? 1 : 0, [d]: r() < 0.5 ? 1 : 0 }]];
      case "down": return [[n(20, 120), { down: 1 }]];
      case "wallhug": return [[n(30, 120), { [d]: 1 }], [n(5, 25), { [d]: 1, jump: 1 }], [n(20, 80), { [d]: 1 }]];
      case "ledge": return [[n(8, 40), { jump: 1, [d]: 1 }], [n(10, 60), { [d]: 1 }], [n(1, 4), { jump: 1, [d]: r() < 0.5 ? 1 : 0 }], [n(10, 40), {}]];
      case "turn": { const k = []; for (let i = 0; i < n(3, 10); i++) k.push([n(2, 12), { [i % 2 ? d : o]: 1, jump: r() < 0.3 ? 1 : 0 }]); return k; }
      case "skill": return [[n(1, 4), { s1: 1, [d]: r() < 0.5 ? 1 : 0 }], [n(10, 40), {}]];
      case "idle": return [[n(10, 80), {}]];
      case "mash": { const k = []; for (let i = 0; i < n(10, 60); i++) { const hh = {}; for (const a of ["left", "right", "up", "down", "jump", "roll", "a1", "a2"]) if (r() < 0.22) hh[a] = 1; k.push([n(1, 6), hh]); } return k; }
    }
    return [[10, {}]];
  }
  const KINDS = ["run", "jump", "djump", "tjump", "roll", "rolljump", "crouchroll", "crawl", "drop", "attack", "jumpattack", "upattack", "plunge", "climb", "ladderjump", "down", "wallhug", "ledge", "turn", "skill", "idle", "mash"];
  function program(seed, steps, focus) {
    const r = rng(seed ^ 0x9e3779b9), out = [];
    let n = 0;
    while (n < steps) {
      const k = focus && r() < 0.5 ? focus[Math.floor(r() * focus.length)] : KINDS[Math.floor(r() * KINDS.length)];
      for (const [m, h] of macro(r, k)) { out.push([m, h, k]); n += m; }
    }
    return out;
  }

  /* ---------- Startpunkte ---------- */
  function candidates(lv) {
    const c = { any: [], ladder: [], plat: [], low: [], wall: [], stair: [], crumble: [], door: [], void: [], liquid: [] };
    const free = (tx, ty) => !solid(tx, ty) && !solid(tx, ty - 1);
    for (let ty = 2; ty < lv.H - 1; ty++) for (let tx = 1; tx < lv.W - 1; tx++) {
      const v = lv.get(tx, ty), below = lv.get(tx, ty + 1);
      if (v === 4) c.ladder.push([tx, ty]);
      if (!free(tx, ty)) continue;
      const stand = W.solidT(below) || W.isPlat(tx, ty + 1);
      if (!stand) { if (below === 9) c.void.push([tx, ty]); continue; }
      c.any.push([tx, ty]);
      if (below === 2 || below === 10 && false) c.plat.push([tx, ty]);
      if (below === 10) c.crumble.push([tx, ty]);
      if (below === 8 || v === 8) c.stair.push([tx, ty]);
      if (solid(tx, ty - 2) || solid(tx + 1, ty - 2) || solid(tx - 1, ty - 2)) c.low.push([tx, ty]);
      if (solid(tx + 1, ty) || solid(tx - 1, ty)) c.wall.push([tx, ty]);
      if (lv.get(tx + 1, ty + 1) === 5 || lv.get(tx - 1, ty + 1) === 5 || lv.get(tx + 1, ty + 1) === 6 || lv.get(tx + 2, ty + 1) === 9 || lv.get(tx - 2, ty + 1) === 9) c.liquid.push([tx, ty]);
    }
    for (const d of lv.doors || []) c.door.push([d.x, d.y]);
    c.mover = []; for (const m of Z.parcoursMovers || []) c.mover.push([Math.floor((m.x + m.w / 2) / T), Math.floor(m.y / T) - 1]);
    c.foe = []; for (const e of Z.enemies) if (!e.dead && !e.def.boss) { const tx = Math.floor((e.x + e.w / 2) / T), ty = Math.floor((e.y + e.h - 1) / T); for (const dx of [-5, 5, -3, 3]) if (free(tx + dx, ty) && (W.solidT(lv.get(tx + dx, ty + 1)) || W.isPlat(tx + dx, ty + 1))) { c.foe.push([tx + dx, ty]); break; } }
    if (lv.arena) { c.foe = c.foe.concat(c.any.filter((_, i) => i % 7 === 0)); }
    return c;
  }
  const FOKUS = {
    ladder: ["climb", "ladderjump", "climb", "attack", "roll", "drop"],
    plat: ["drop", "jump", "djump", "roll", "down", "plunge"],
    low: ["jump", "djump", "crouchroll", "crawl", "roll", "rolljump", "upattack", "tjump"],
    wall: ["wallhug", "ledge", "roll", "rolljump", "attack", "jumpattack", "djump"],
    stair: ["run", "turn", "jump", "roll", "attack", "down"],
    crumble: ["run", "jump", "drop", "idle", "roll"],
    door: ["climb", "run", "roll", "jump"],
    void: ["run", "jump", "djump", "roll"],
    liquid: ["run", "jump", "roll", "djump"],
    mover: ["idle", "run", "jump", "roll", "drop", "attack", "djump"],
    foe: ["attack", "jumpattack", "roll", "rolljump", "plunge", "upattack", "skill", "mash", "turn"],
    any: null
  };

  /* ---------- Episode ---------- */
  /* cfg: { area, seed, steps, kind?, start?:[tx,ty], prog?, weapons?, enemies?(bool), p2?, opts? } */
  function episode(cfg) {
    const out = { area: cfg.area, seed: cfg.seed, finds: [], steps: 0, airMax: 0, ok: true };
    const r = rng(cfg.seed);
    det = true; s = cfg.seed >>> 0; vnow = 100000;
    try {
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      Z.newRun();
      Z.run.seed = (cfg.seed * 2654435761) >>> 0; Z.run.route = [];
      if (Z.koop && Z.koop.p2 && !cfg.p2) try { Z.koop.leave(); } catch (_) {}
      if (cfg.area === "passage") Z.loadArea("passage", cfg.opts || { from: "torhof", to: "keller" });
      else Z.loadArea(cfg.area);
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      Z.godMode = true; Z.runeAll = !!cfg.runes; inp.device = cfg.touch ? "touch" : "keys";
      if (Z.settings) { Z.settings.einstieg64 = false; Z.bewegungsnetz.an.netz = cfg.w90off ? false : true; }
      const net0 = Z.bewegungsnetz ? Z.bewegungsnetz.stand().netz : 0;
      const lv = Z.level, P = Z.player;
      clearIn();
      /* Waffen */
      const WK = Object.keys(Z.WEAPONS).filter(k => k !== "faeuste" && !Z.WEAPONS[k].legendaryOnly);
      const SK = Object.keys(Z.SKILLS || {});
      P.slots.a1 = Z.makeItem(cfg.w1 || WK[Math.floor(r() * WK.length)], 0, 1);
      P.slots.a2 = r() < 0.7 ? Z.makeItem(cfg.w2 || WK[Math.floor(r() * WK.length)], 0, 1) : null;
      P.slots.s1 = SK.length && r() < 0.6 ? Z.makeItem(SK[Math.floor(r() * SK.length)], 0, 1) : null;
      if (P.slots.a1) P.slots.a1.cursed = 0; if (P.slots.a2) P.slots.a2.cursed = 0;
      if (cfg.enemies === false) Z.enemies.length = 0;
      /* Startpunkt */
      const cand = candidates(lv);
      let kind = cfg.kind || "any";
      if (!cand[kind] || !cand[kind].length) kind = "any";
      let st = cfg.start;
      if (!st && cfg.kind !== "spawn") { const L = cand[kind]; if (L.length) st = L[Math.floor(r() * L.length)]; }
      if (st) {
        if (kind === "mover") { const m = (Z.parcoursMovers || [])[0]; if (m) { P.x = m.x + m.w / 2 - P.w / 2; P.y = m.y - P.h; } }
        else { P.x = st[0] * T + T / 2 - P.w / 2; P.y = (st[1] + 1) * T - P.h; }
        P.lastSafe = { x: P.x, y: P.y };
      }
      Object.assign(P, { vx: 0, vy: 0, act: null, rollT: 0, hurtT: 0, ledge: null, climbing: false, jumpBuf: 0, buf: {} });
      if (Z.unstick) Z.unstick(P);
      out.start = [Math.floor((P.x + P.w / 2) / T), Math.floor((P.y + P.h - 1) / T)]; out.kind = kind;
      out.weap = [P.slots.a1 && P.slots.a1.id, P.slots.a2 && P.slots.a2.id, P.slots.s1 && P.slots.s1.id];
      /* Spieler 2 */
      let Q = null;
      if (cfg.p2 && Z.koop) {
        try { if (!Z.koop.p2) Z.koop.join(r() < 0.5 ? "G" : "E", { kind: "net" }); Q = Z.koop.p2; if (Q) { Q.x = P.x + 20; Q.y = P.y; Q.vx = 0; Q.vy = 0; Q.down = false; if (Z.unstick) Z.unstick(Q); } } catch (e) { out.finds.push({ t: "p2join", e: String(e) }); }
      }
      out.p2 = Q ? Q.ch : null;
      const prog = cfg.prog || program(cfg.seed, cfg.steps, FOKUS[kind]);
      const prog2 = Q ? program(cfg.seed + 77, cfg.steps, null) : null;
      const r2 = rng(cfg.seed + 5);
      out.prog = cfg.wantProg ? prog : undefined;
      /* Zustand für Invarianten */
      let prev = { x: P.x, y: P.y, w: P.w, h: P.h, vy: P.vy, g: P.onGround, lv: lv };
      let air = 0, airJ = 0, airJfirstCoy = false, sinceGround = 0, ledgeT = 0, actT = 0, crouchStuck = 0, stuckE = new Map();
      let q2prev = Q ? { x: Q.x, y: Q.y } : null, q2air = 0;
      const ring = [];
      const add = (t, extra) => { if (out.finds.length < 40) out.finds.push(Object.assign({ t, step: out.steps, area: Z.level && Z.level.id, macro: cur, p: snap(P), ring: ring.slice() }, extra || {})); };
      const snap = (b) => ({ x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: b.w, h: b.h, vx: +(+b.vx).toFixed(1), vy: +(+b.vy).toFixed(1), g: !!b.onGround, roll: +(b.rollT || 0).toFixed(3), cl: !!b.climbing, le: !!b.ledge, cr: !!b.crouch, act: b.act ? b.act.type + ":" + b.act.phase : null, tx: Math.floor((b.x + b.w / 2) / T), ty: Math.floor((b.y + b.h - 1) / T) });
      let cur = "";
      const seen = {};
      const once = (t, extra) => { if (seen[t]) return; seen[t] = 1; add(t, extra); };
      let pi = 0, pk = 0, pi2 = 0, pk2 = 0;
      const total = cfg.steps;
      for (let k = 0; k < total; k++) {
        if (Z.level !== lv) { out.areaChange = Z.level && Z.level.id; break; }
        /* Eingabe */
        while (pi < prog.length && pk >= prog[pi][0]) { pi++; pk = 0; }
        const step = prog[Math.min(pi, prog.length - 1)]; pk++;
        cur = step[2];
        setIn(step[1]);
        if (Q && prog2) {
          while (pi2 < prog2.length && pk2 >= prog2[pi2][0]) { pi2++; pk2 = 0; }
          const s2 = prog2[Math.min(pi2, prog2.length - 1)]; pk2++;
          const K = Z.koop; for (const a of ACT) { const v = !!s2[1][a]; K.pressed[a] = v && !K.held[a]; K.held[a] = v; }
        }
        /* Rückstoß (Treffer) zufällig: gegen Wände geschleudert */
        if (cfg.knock && r2() < 0.004 && !P.dead) { try { const savedG = Z.godMode; Z.godMode = false; P.iframe = 0; Z.hurtPlayer(1, { x: P.x + P.w / 2 + (r2() < 0.5 ? -10 : 10), kb: 1 }); Z.godMode = savedG; P.hp = P.hpMax; } catch (e) { once("hurtErr", { e: String(e) }); } }
        const ledge0 = P.ledge; const nz0 = Z.bewegungsnetz ? Z.bewegungsnetz.stand().netz : 0;
        __z.step(1); inp.endFrame(); vnow += 1000 / 120;
        if (Q) { const K = Z.koop; for (const a of ACT) K.pressed[a] = false; }
        out.steps++;
        ring.push([out.steps, cur, Object.keys(step[1]).filter(a => step[1][a]).join("+"), +P.x.toFixed(2), +P.y.toFixed(2), +(+P.vx).toFixed(1), +(+P.vy).toFixed(1), P.onGround ? 1 : 0, P.h, P.rollT > 0 ? 1 : 0, P.ledge ? 1 : 0, P.climbing ? 1 : 0, P.act ? P.act.type + ":" + P.act.phase : ""]); if (ring.length > 24) ring.shift();
        if (cfg.trace && out.steps >= cfg.trace[0] && out.steps <= cfg.trace[1]) { (out.tr = out.tr || []).push([out.steps, cur, JSON.stringify(step[1]), snap(P), P.ledge ? [P.ledge.x0, P.ledge.y0, P.ledge.x1, P.ledge.y1, +P.ledge.t.toFixed(3)] : null, overlapSolid(P)]); }
        if (Z.level !== lv) { out.areaChange = Z.level && Z.level.id; break; }
        if (Z.bewegungsnetz && Z.bewegungsnetz.stand().netz > nz0) once("netzSchritt", { letzt: Z.bewegungsnetz.stand().letzt, ring: !!P.ringHang, capV: P.capV, gMul: P.gMul, grap: !!P.grapple, shadow: !!P.shadowForm, mist: !!P._mist, sprint: !!P.sprintGround, plunge: !!P.plunge, wall: P.wallSide || P.wallT || null, keys: Object.keys(P).filter(k => /wall|cling|slide|hang|ring|glide|updraft|kralle/i.test(k)).map(k => k + "=" + JSON.stringify(P[k]).slice(0, 40)) });
        /* ---- Invarianten Spieler ---- */
        if (!fin(P.x) || !fin(P.y) || !fin(P.vx) || !fin(P.vy)) { add("nan"); break; }
        const inS = !P.dead && !P._mist && !P.shadowForm ? overlapSolid(P, 0.55) : null;
        if (inS) once("inSolid", { tile: inS });
        if (P.x < -2 || P.x + P.w > lv.W * T + 2 || P.y < -(lv._skyOpen ? 14 : 3) * T || P.y > lv.H * T + 60) once("outside", { W: lv.W * T, H: lv.H * T });
        const jumpT = Math.abs(P.x - prev.x) > 40 || Math.abs(P.y - prev.y) > 40 || (P.lastSafe && P.x === P.lastSafe.x && P.y === P.lastSafe.y) || rueck(P, prev); /* W94: + Rücksetzen (Gezeiten, Flutkammer) */
        if (!jumpT && !P._mist && !P.shadowForm && !prev.inS && !inS) { const sw = sweepHit(prev, P, Math.min(prev.w, P.w), Math.min(prev.h, P.h)); if (sw) once("tunnel", { tile: sw, from: [prev.x, prev.y], to: [P.x, P.y] }); }
        if (P.ledge && !ledge0) { const l = P.ledge; const o = overlapSolid({ x: l.x1, y: l.y1, w: P.w, h: P.h }); if (o) once("ledgeInWall", { l: [l.x0, l.y0, l.x1, l.y1], tile: o }); }
        if (P.ledge) { ledgeT += 1 / 120; if (ledgeT > 1.2) once("ledgeStuck"); } else ledgeT = 0;
        if (P.act) { actT += 1 / 120; if (actT > 6) once("actStuck", { a: P.act.type + ":" + P.act.phase }); } else actT = 0;
        if (P.rollT > C.ROLL + 0.001) once("rollLong");
        if (P.climbing) { const tcx = P.ladTx != null ? P.ladTx : Math.floor((P.x + P.w / 2) / T); if (!W.isLadder(tcx, Math.floor((P.y + P.h - 2) / T)) && !W.isLadder(tcx, Math.floor((P.y + P.h * 0.5) / T)) && !W.isLadder(tcx, Math.floor((P.y + 4) / T))) once("climbNoLadder"); }
        /* hockt fest, obwohl Platz zum Aufstehen ist */
        if (P.crouch && !inp.held.down && P.h !== C.H) { const ny = P.y - (C.H - P.h); if (!overlapSolid({ x: P.x, y: ny, w: P.w, h: C.H })) { crouchStuck++; if (crouchStuck > 30) once("crouchStuck"); } else crouchStuck = 0; } else crouchStuck = 0;
        /* Luftsprünge zählen */
        const grounded = P.onGround || P.climbing || P.ledge || P.ringHang || P.grapple || P.hurtT > 0 || P.dead;
        if (grounded) { air = 0; airJ = 0; sinceGround = 0; }
        else {
          air += 1 / 120; sinceGround += 1 / 120;
          if (P.vy < -250 && P.vy > -600 && prev.vy > -100 && !prev.g && P.hurtT <= 0 && !P.act) { /* ≤ −600: Sprungfeder */
            airJ++;
            if (airJ === 1) airJfirstCoy = sinceGround <= C.COYOTE + 0.02;
            const allowed = 1 + (airJfirstCoy ? 1 : 0) + (Z.extraJump ? 0 : 0);
            if (airJ > allowed && !cfg.runes && !(P.capV != null) && !P.wallKick) once("airJumpExtra", { n: airJ, sinceGround: +sinceGround.toFixed(3), coyFirst: airJfirstCoy });
          }
          if (air > out.airMax) out.airMax = air;
          if (air > 6 && !P.dead) once("endlessFall", { air });
        }
        prev = { x: P.x, y: P.y, w: P.w, h: P.h, vy: P.vy, g: P.onGround, lv, inS: !!inS };
        /* ---- Gegner ---- */
        if ((k & 3) === 0) for (const e of Z.enemies) {
          if (e.dead) continue;
          if (!fin(e.x) || !fin(e.y)) { once("enemyNaN:" + e.id, { kind: e.id }); continue; }
          if (e.y > lv.H * T + (e.def.boss ? 400 : e.ghost || e.def.ghost ? 160 : 60) || e.x < -40 || e.x > lv.W * T + 40) once("enemyOut:" + e.id, { kind: e.id, e: [e.x, e.y] });
          const ghost = e.ghost || e.def.ghost || e.def.boss || e.burrow || e.hidden > 0 || e.ceil || e.def.noBlock || e.phase || e.sub;
          if (!ghost) {
            const o = overlapSolid(e, 1.5);
            if (o) { const m = stuckE.get(e) || { n: 0 }; m.n = (m.n || 0) + 1; stuckE.set(e, m); if (m.n === 30) once("enemyInSolid:" + (e.id), { kind: e.id, e: [+e.x.toFixed(1), +e.y.toFixed(1), e.w, e.h], tile: o, ai: e.def.ai, fly: !!e.def.fly, st: e.state || e.mode, flee: e.flee || e.t66 }); }
            else { const m = stuckE.get(e); if (m) m.n = 0; }
          }
          /* festhängen: will laufen, bewegt sich aber 3 s lang nicht */
          const m = stuckE.get(e) || {}; stuckE.set(e, m);
          if (m.x == null || Math.abs(e.x - m.x) > 4 || Math.abs(e.y - m.y) > 4 || !e.aware || Math.abs(e.x - P.x) > 420 || Math.abs(e.y - P.y) > 300) { m.x = e.x; m.y = e.y; m.t = 0; }
          else { m.t = (m.t || 0) + 4 / 120; if (m.t > 6 && Math.abs(e.vx || 0) > 20 && !e.def.fly && !e.def.boss) { const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1, ftx = Math.floor(fx / T), fty = Math.floor((e.y + e.h - 1) / T); once("enemyStuck:" + e.id, { kind: e.id, e: [+e.x.toFixed(1), +e.y.toFixed(1), e.w, e.h], vx: e.vx, ai: e.def.ai, state: e.state, act: e.act && (e.act.type || e.act.k || e.act.name), hitWall: e.hitWall, g: e.onGround, front: [W.tile(ftx, fty), W.tile(ftx, fty - 1), W.tile(ftx, fty + 1)], dP: [Math.round(P.x - e.x), Math.round(P.y - e.y)], flee: e.flee || e.t66 || e.w66 || null, keys: Object.keys(e).filter(k => /flee|flucht|edge|stop|t66|w66|cliff|guard/i.test(k)) }); } }
        }
        /* ---- Spieler 2 ---- */
        if (Q && !Q.down) {
          if (!fin(Q.x) || !fin(Q.y)) { once("p2NaN"); }
          else {
            (out.r2 = out.r2 || []).push([out.steps, +Q.x.toFixed(2), +Q.y.toFixed(2), +(+Q.vx).toFixed(1), +(+Q.vy).toFixed(1), Q.onGround ? 1 : 0, Q.climbing ? 1 : 0, Q.rollT > 0 ? 1 : 0, Q.onMover ? 1 : 0, Q.act ? (Q.act.type || "?") : "", Q.hurtT > 0 ? 1 : 0, Q.bear > 0 ? 1 : 0]); if (out.r2.length > 30) out.r2.shift();
            const o = overlapSolid(Q, 0.55); if (o) once("p2InSolid", { q: snap(Q), tile: o, r2: out.r2.slice() });
            if (Q.y > lv.H * T + 60 || Q.x < -2 || Q.x + Q.w > lv.W * T + 2) once("p2Outside", { q: snap(Q) });
            const big = Math.abs(Q.x - q2prev.x) > 40 || Math.abs(Q.y - q2prev.y) > 40 || rueck(Q, q2prev); /* W94 */
            if (!big && !o && out.steps > 1) { /* W94: im ersten Schritt setzt koop.js (placeNear) Spieler 2 absichtlich neben Ezekiel – kein Durchtunneln */ const sw = sweepHit(q2prev, Q, Q.w, Q.h); if (sw) once("p2Tunnel", { tile: sw, from: [q2prev.x, q2prev.y], to: [Q.x, Q.y] }); }
            if (!Q.onGround && !Q.climbing) { q2air += 1 / 120; if (q2air > 6) once("p2EndlessFall", { q: snap(Q) }); } else q2air = 0;
            q2prev = { x: Q.x, y: Q.y };
          }
        }
      }
      out.end = snap(Z.player);
      if (Z.bewegungsnetz) { const sn = Z.bewegungsnetz.stand(); if (sn.netz > net0) out.finds.push({ t: "netz", n: sn.netz - net0, letzt: sn.letzt }); }
    } catch (e) { out.finds.push({ t: "exception", e: String(e && e.stack || e).slice(0, 600) }); }
    finally { det = false; Z.runeAll = false; inp.device = "keys"; clearIn(); if (Z.koop && Z.koop.held) for (const a of ACT) { Z.koop.held[a] = false; Z.koop.pressed[a] = false; } }
    return out;
  }

  /* ---------- Startpunkte aller Gebiete: frei, mit Boden ---------- */
  function startCheck(area, seed, opts) {
    det = true; s = seed >>> 0;
    const res = { area, seed, finds: [] };
    try {
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      if (!Z.run) Z.newRun();
      Z.run.seed = (seed * 2654435761) >>> 0; Z.run.route = [];
      if (area === "passage") Z.loadArea("passage", opts); else Z.loadArea(area);
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      const P = Z.player, lv = Z.level;
      const o = overlapSolid(P); if (o) res.finds.push({ t: "startInSolid", tile: o, p: [P.x, P.y] });
      const g = W.groundBelow(P.x + P.w / 2, P.y + P.h, 6 * T); if (g == null) res.finds.push({ t: "startNoGround", p: [P.x, P.y] });
      /* Türen: Platz davor */
      for (const d of lv.doors || []) { const b = { x: d.x * T + T / 2 - 6, y: (d.y + 1) * T - 28, w: 12, h: 28 }; const od = overlapSolid(b); if (od) res.finds.push({ t: "doorInSolid", d: [d.x, d.y, d.kind], tile: od }); }
      /* Gegner im Fels beim Aufbau */
      for (const e of Z.enemies) { if (e.dead || e.ghost || e.def.ghost || e.ceil || e.hidden > 0 || e.burrow || e.def.boss) continue; const oe = overlapSolid(e, 1.5); if (oe) res.finds.push({ t: "enemySpawnInSolid", kind: e.id, e: [e.x, e.y, e.w, e.h], tile: oe }); }
      /* ein paar Schritte stillstehen: fällt der Spieler durch? */
      clearIn(); const y0 = P.y;
      for (let k = 0; k < 120; k++) { __z.step(1); inp.endFrame(); if (Z.level !== lv) break; }
      if (Z.level === lv && P.y > y0 + 6 * T && !P.dead) res.finds.push({ t: "startFall", dy: P.y - y0 });
      if (Z.level === lv) for (const e of Z.enemies) { if (e.dead || e.ghost || e.def.ghost || e.ceil || e.hidden > 0 || e.burrow || e.def.boss) continue; const oe = overlapSolid(e, 1.5); if (oe) res.finds.push({ t: "enemyInSolidAfter1s", kind: e.id, e: [e.x, e.y, e.w, e.h], tile: oe, aware: e.aware, st: e.state }); }
      res.W = lv.W; res.H = lv.H;
    } catch (e) { res.finds.push({ t: "exception", e: String(e && e.stack || e).slice(0, 600) }); }
    finally { det = false; clearIn(); }
    return res;
  }

  window.__fz = { episode, startCheck, program, candidates, overlapSolid, rng, setDet: (v, sd) => { det = v; if (sd != null) s = sd >>> 0; } };
})();
