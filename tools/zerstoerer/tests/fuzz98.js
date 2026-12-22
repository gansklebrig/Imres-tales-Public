/* W98 Bewegungs-Fuzzer 2 für t_bewegung98.py (läuft in der Seite, braucht fuzz90.js: Programme, Startpunkte, Kollisionsprüfung).
   window.__f98.episode(cfg) → Funde. Dort, wo fuzz90/fuzz94 nicht waren:
   - echte Treffer statt Gottmodus (cfg.hits): Boss-Angriffe, Schockwellen, Geschosse mit ihrem Rückstoß, dazu zufällige harte
     Rückstöße (bis zu den größten Spielwerten kb 340 / kbUp 460) gegen Wände, Decken und über Abgründe; LP werden je Schritt aufgefüllt,
   - echte Bildschleife (cfg.frame): Bilddauern 7–250 ms gemischt, Tab im Hintergrund (2–5 s), Handheld-Teilschritte an/aus,
   - Pause-Menü mitten im Sprung (Esc, einige Bilder lang offen, dann weiter) – nur im Bildschleifen-Modus wirksam,
   - Koop (cfg.p2): Spieler 2 fällt mitten im Sprung und wird wiederbelebt, Ezekiel fällt (am Boden) und steht wieder auf,
   - Gebietswechsel mitten im Sprung (cfg.hop) – Spieler 1 und 2 müssen im neuen Gebiet frei stehen.
   Invarianten werden in JEDEM Spieltakt geprüft (vor Z.updateProjs, also nach Spieler, Gegnergriffen und den Netzen von W90):
   nie im Fels, nie außerhalb, kein NaN, kein Durchtunneln (Strecke zwischen zwei Takten), kein Fall durch eine Einweg-Planke
   ohne Runter, Kante/Leiter/Hocke/Rolle nicht hängen, kein Endlos-Fall; Spieler 2 ebenso.
   Bewusste Rücksetzungen (Abgrund → letzter sicherer Platz, Gebietswechsel, Wiederbeleben neben dem Partner) sind keine Funde. */
(function () {
  if (window.__f98 || !window.__fz) return;
  const Z = window.Z, W = Z.world, T = Z.TILE, inp = Z.input, C = Z.PC, FZ = window.__fz;
  const R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now;
  let det = false, s = 1, vnow = 0, uhr = 1e6; /* uhr: Bildschleifen-Zeit, steigt über alle Episoden (sonst rechnet frame() negative Bilddauern als 0 – keine Takte) */
  const mul = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = function () { return det ? mul() : R0(); };
  performance.now = function () { return det ? vnow : PN(); };
  Date.now = function () { return det ? 1766000000000 + vnow : DN(); };
  const rng = FZ.rng, overlapSolid = FZ.overlapSolid;
  const ACT = ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use", "potion"];
  const fin = v => typeof v === "number" && isFinite(v);
  function seg(a, b, w, h) { const dx = b.x - a.x, dy = b.y - a.y, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    for (let i = 1; i < n; i++) { const k = i / n; const r = overlapSolid({ x: a.x + dx * k, y: a.y + dy * k, w, h }, 1.5); if (r) return r; } return null; }
  function sweepHit(a, b, w, h) {
    const r = seg(a, b, w, h); if (!r) return null;
    const m1 = { x: a.x, y: b.y }, m2 = { x: b.x, y: a.y };
    if (!overlapSolid(Object.assign({ w, h }, m1), 1.5) && !seg(a, m1, w, h) && !seg(m1, b, w, h)) return null;
    if (!overlapSolid(Object.assign({ w, h }, m2), 1.5) && !seg(a, m2, w, h) && !seg(m2, b, w, h)) return null;
    return r;
  }
  const rueck = (b, p) => b.vx === 0 && b.vy === 0 && Math.abs(((b.x + b.w / 2) % T) - T / 2) < 0.01 && (Math.abs(b.x - p.x) > 12 || Math.abs(b.y - p.y) > 12);
  function setIn(held) { for (const a of ACT) { const v = !!held[a]; if (v && !inp.held[a]) inp.pressed[a] = true; if (!v && inp.held[a]) inp.released[a] = true; inp.held[a] = v; } }
  /* Bildschleifen-Modus: inp.pollPad() rechnet „gehalten“ jedes Bild aus den Quellen neu (Tastatur/Pad/Touch) – direkt gesetzte
     Werte gingen verloren. Dort deshalb echte Tastendrücke (keydown/keyup mit der belegten Taste). */
  let ks = {};
  function kd(a, d) { const c = (inp.keys[a] || [])[0]; if (!c) return; window.dispatchEvent(new KeyboardEvent(d ? "keydown" : "keyup", { code: c, key: c, bubbles: true })); }
  function setKeys(held) { for (const a of ACT) { const v = !!held[a]; if (v !== !!ks[a]) { kd(a, v); ks[a] = v; } } }
  function keysLos() { for (const a of ACT) if (ks[a]) kd(a, false); ks = {}; }
  function clearIn() { for (const a of ACT) { inp.held[a] = false; inp.pressed[a] = false; inp.released[a] = false; } }
  const zust = (b) => { const o = {}; for (const k of Object.keys(b)) if (/glid|updraft|aufwind|wind|swim|water|wasser|capV|gMul|web|netz|slow|hang|grab|ladHov|plunge|wall|kralle|tide|flut/i.test(k) && b[k] != null && b[k] !== false && b[k] !== 0) o[k] = JSON.stringify(b[k]).slice(0, 60);
    const tx = Math.floor((b.x + b.w / 2) / T), ty = Math.floor((b.y + b.h) / T); o.unter = [W.tile(tx, ty - 1), W.tile(tx, ty), W.tile(tx, ty + 1)]; return o; };
  const snap = (b) => ({ x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: b.w, h: b.h, vx: +(+b.vx).toFixed(1), vy: +(+b.vy).toFixed(1), g: !!b.onGround, pl: !!b.onPlat, drop: +(b.dropT || 0).toFixed(2), roll: +(b.rollT || 0).toFixed(3), cl: !!b.climbing, le: !!b.ledge, cr: !!b.crouch, hurt: +(b.hurtT || 0).toFixed(2), act: b.act ? b.act.type + ":" + b.act.phase : null, tx: Math.floor((b.x + b.w / 2) / T), ty: Math.floor((b.y + b.h - 1) / T) });
  /* letzter Treffer (für Funde) */
  let treffer = null, taktNr = 0;
  Z.haken.vor("hurtPlayer", "f98-treffer", function (a) { if (!det) return; const o = a[1] || {}; const P = Z.player; treffer = { takt: taktNr, dmg: a[0], kb: o.kb, kbUp: o.kbUp, x: o.x, force: !!o.force, von: o.attacker ? o.attacker.id : o.proj ? "proj" : o.hazard ? "gefahr" : o.trap ? "falle" : "?", p: P ? [+P.x.toFixed(1), +P.y.toFixed(1), !!P.ledge, P.act ? P.act.type : null, !!P.grabbed] : null }; });
  /* W117: Gezeiten-Rücksetzen (erkundung.js, W43 Flut) setzt Ezekiel auf den nächsten trockenen Platz (nicht lastSafe) und läuft
     NACH Z.updateProjs – bis zur nächsten Prüfung ist er schon einen Schritt weiter (Rolle, Lauf). Bewusste Rücksetzung, kein Durchtunneln. */
  let w117flut = 0;
  if (typeof Z.achEv === "function") Z.haken.vor("achEv", "f98-w117flut", function (a) { if (a[0] === "flutNass") w117flut = 1; });
  /* Takt-Beobachter: vor jedem Z.updateProjs (einmal je Spieltakt) */
  let beob = null;
  let beobFehler = null;
  Z.haken.vor("updateProjs", "f98-takt", function () { if (beob) try { beob(); } catch (e) { beob = null; beobFehler = String(e && e.stack || e).slice(0, 400); } });
  function hidden(v) { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); if (v) window.dispatchEvent(new Event("blur")); else window.dispatchEvent(new Event("focus")); }
  function key(code) { window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })); window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })); }

  /* cfg: { area, seed, steps, kind?, frame?, lean?, hits?, pause?, p2?, p2ev?, hop?, runes?, w90off?, wantRing? } */
  function episode(cfg) {
    const out = { area: cfg.area, seed: cfg.seed, finds: [], steps: 0, ticks: 0, ev: {}, tode: 0, hops: [] };
    const ev = (k) => { out.ev[k] = (out.ev[k] || 0) + 1; };
    const r = rng(cfg.seed), r3 = rng(cfg.seed + 31);
    det = true; s = cfg.seed >>> 0; vnow = 200000;
    const frameMode = !!cfg.frame && typeof window.__pump === "function" && window.__manual; /* Treiber: __manual = true setzen und kurz warten, bis die Bildschleife in __rq hängt */
    let now = 0;
    try {
      Z.ui && Z.ui.modalOpen && Z.ui.close(); Z.paused = false;
      Z.newRun();
      Z.run.seed = (cfg.seed * 2654435761) >>> 0; Z.run.route = [];
      if (Z.koop && Z.koop.p2 && !cfg.p2) try { Z.koop.leave(); } catch (_) {}
      if (cfg.area === "passage") Z.loadArea("passage", { from: "torhof", to: "keller" }); else Z.loadArea(cfg.area);
      Z.ui && Z.ui.modalOpen && Z.ui.close();
      Z.godMode = !cfg.hits; Z.runeAll = !!cfg.runes; inp.device = "keys";
      if (Z.gq) Z.gq.lean = !!cfg.lean;
      if (Z.settings) { Z.settings.einstieg64 = false; Z.bewegungsnetz.an.netz = cfg.w90off ? false : true; if (cfg.b98 != null) Z.bewegungsnetz.an.griff = cfg.b98; }
      let lv = Z.level; const P = Z.player;
      clearIn();
      const WK = Object.keys(Z.WEAPONS).filter(k => k !== "faeuste" && !Z.WEAPONS[k].legendaryOnly);
      const SK = Object.keys(Z.SKILLS || {});
      P.slots.a1 = Z.makeItem(WK[Math.floor(r() * WK.length)], 0, 1);
      P.slots.a2 = r() < 0.7 ? Z.makeItem(WK[Math.floor(r() * WK.length)], 0, 1) : null;
      P.slots.s1 = SK.length && r() < 0.6 ? Z.makeItem(SK[Math.floor(r() * SK.length)], 0, 1) : null;
      if (P.slots.a1) P.slots.a1.cursed = 0; if (P.slots.a2) P.slots.a2.cursed = 0;
      const cand = FZ.candidates(lv);
      let kind = cfg.kind || "any";
      if (!cand[kind] || !cand[kind].length) kind = "any";
      const st = cand[kind].length ? cand[kind][Math.floor(r() * cand[kind].length)] : null;
      if (st) {
        if (kind === "mover") { const m = (Z.parcoursMovers || [])[0]; if (m) { P.x = m.x + m.w / 2 - P.w / 2; P.y = m.y - P.h; } }
        else { P.x = st[0] * T + T / 2 - P.w / 2; P.y = (st[1] + 1) * T - P.h; }
        P.lastSafe = { x: P.x, y: P.y };
      }
      Object.assign(P, { vx: 0, vy: 0, act: null, rollT: 0, hurtT: 0, ledge: null, climbing: false, jumpBuf: 0, buf: {} });
      if (Z.unstick) Z.unstick(P);
      out.start = [Math.floor((P.x + P.w / 2) / T), Math.floor((P.y + P.h - 1) / T)]; out.kind = kind;
      let Q = null; const K = Z.koop;
      if (cfg.p2 && K) {
        try { if (!K.p2) K.join(r() < 0.5 ? "G" : "E", { kind: "net" }); Q = K.p2; if (Q) { Q.x = P.x + 20; Q.y = P.y; Q.vx = 0; Q.vy = 0; Q.down = false; Q.hp = Q.hpMax; if (Z.unstick) Z.unstick(Q); } } catch (e) { out.finds.push({ t: "p2join", e: String(e) }); }
      }
      out.p2 = Q ? Q.ch : null;
      const FOK = { ladder: ["climb", "ladderjump", "drop", "roll"], plat: ["drop", "jump", "djump", "roll", "down", "plunge"], low: ["jump", "djump", "crouchroll", "roll", "rolljump", "tjump"],
        wall: ["wallhug", "ledge", "roll", "rolljump", "djump"], void: ["run", "jump", "djump", "roll"], liquid: ["run", "jump", "roll", "djump", "down"],
        mover: ["idle", "run", "jump", "roll", "drop", "djump", "idle"], foe: ["attack", "jumpattack", "roll", "rolljump", "plunge", "skill", "jump", "djump", "idle"] };
      const prog = FZ.program(cfg.seed, cfg.steps, FOK[kind] || null);
      const prog2 = Q ? FZ.program(cfg.seed + 77, cfg.steps, null) : null;
      /* ---------- Takt-Prüfung ---------- */
      let prev = null, prevQ = null, air = 0, q2air = 0, ledgeT = 0, actT = 0, crouchStuck = 0, rollT = 0, cur = "", curLv = lv, grace = 0;
      const ring = [], seen = {}; let w112void = P._voidT; /* W112 */
      const add = (t, extra) => { if (out.finds.length < 30) out.finds.push(Object.assign({ t, step: out.steps, tick: out.ticks, area: Z.level && Z.level.id, macro: cur, p: snap(P), ring: ring.slice(-14) }, extra || {})); };
      const once = (t, extra) => { if (seen[t]) return; seen[t] = 1; add(t, extra); };
      const neu = () => { prev = { x: P.x, y: P.y, w: P.w, h: P.h, g: P.onGround, pl: P.onPlat, inS: !!overlapSolid(P, 0.55) }; prevQ = Q ? { x: Q.x, y: Q.y, inS: !!overlapSolid(Q, 0.55) } : null; air = 0; q2air = 0; };
      neu();
      beob = function () {
        if (Z.player !== P) { out.fremd = (out.fremd || 0) + 1; return; }
        out.ticks++; taktNr = out.ticks;
        if (Z.level !== curLv) { curLv = Z.level; lv = Z.level; neu(); grace = 2; return; }
        if (grace > 0) { grace--; neu(); return; }
        ring.push([out.ticks, cur, +P.x.toFixed(2), +P.y.toFixed(2), +(+P.vx).toFixed(1), +(+P.vy).toFixed(1), P.onGround ? 1 : 0, P.onPlat ? 1 : 0, P.h, P.hurtT > 0 ? 1 : 0, P.koopDown ? 1 : 0, P.ledge ? "L" + [P.ledge.x0, P.ledge.y0, P.ledge.x1, P.ledge.y1].map(v => Math.round(v)).join("/") : "", P.act ? P.act.type + ":" + P.act.phase : "", P.grabbed ? "G" : "", P.climbing ? "C" : ""]); if (ring.length > 30) ring.shift();
        if (!fin(P.x) || !fin(P.y) || !fin(P.vx) || !fin(P.vy)) { once("nan"); return; }
        const frei = !P.dead && !P._mist && !P.shadowForm;
        const inS = frei ? overlapSolid(P, 0.55) : null;
        if (inS) once("inSolid", { tile: inS, zust: zust(P), treffer, safe: P.lastSafe, grab: P.grabbed ? (P.grabbed.id || "?") : null, nah: Z.enemies.filter(e => !e.dead && Math.abs(e.x - P.x) < 90 && Math.abs(e.y - P.y) < 90).map(e => [e.id, e.def.ai, +e.x.toFixed(1), +e.y.toFixed(1), e.w, e.h, e.state || e.mode || "", e.act ? (e.act.type || e.act.k || e.act.name || "") + ":" + (e.act.phase || "") : ""]) });
        if (P.x < -2 || P.x + P.w > lv.W * T + 2 || P.y < -(lv._skyOpen ? 14 : 3) * T || P.y > lv.H * T + 60) once("outside", { W: lv.W * T, H: lv.H * T });
        const w117f = w117flut > 0; w117flut = 0; /* W117 */
        const jumpT = w117f || Math.abs(P.x - prev.x) > 40 || Math.abs(P.y - prev.y) > 40 || (P.lastSafe && P.x === P.lastSafe.x && P.y === P.lastSafe.y) || rueck(P, prev);
        if (!jumpT && frei && !prev.inS && !inS) { const sw = sweepHit(prev, P, Math.min(prev.w, P.w), Math.min(prev.h, P.h)); if (sw) once("tunnel", { tile: sw, from: [prev.x, prev.y], to: [P.x, P.y] }); }
        /* Einweg-Planke: stand darauf, ist jetzt tiefer, ohne Runter/Fallen-lassen/Sturzangriff und die Planke ist noch da */
        if (prev.g && prev.pl && !jumpT && P.y + P.h > prev.y + prev.h + 3 && !(P.dropT > 0) && !P.plunge && !inp.held.down && !P.koopDown) {
          const ty = Math.round((prev.y + prev.h) / T); let still = false;
          if (P.y + P.h > ty * T + 1) /* W112: Füße stehen jetzt AUF der Planke (Stufe herab auf sie) – kein Durchfallen */
          for (let tx = Math.floor((P.x + 0.5) / T); tx <= Math.floor((P.x + P.w - 0.5) / T); tx++) if (W.isPlat(tx, ty) && W.tile(tx, ty) !== 10) still = true; /* wie moveBody: 0,5 px Einzug, an der jetzigen Stelle (Kante verlassen ist kein Fund) */
          if (still) once("platFall", { from: [prev.x, prev.y + prev.h], to: [P.x, P.y + P.h], zust: zust(P), held: Object.keys(inp.held).filter(a => inp.held[a]).join("+") });
        }
        if (P.ledge) { ledgeT += 1 / 120; if (ledgeT > 1.5) once("ledgeStuck"); } else ledgeT = 0;
        if (P.act) { actT += 1 / 120; if (actT > 8) once("actStuck", { a: P.act.type + ":" + P.act.phase }); } else actT = 0;
        if (P.rollT > 0) { rollT += 1 / 120; if (rollT > 3) once("rollLong"); } else rollT = 0;
        if (P.climbing) { const tcx = P.ladTx != null ? P.ladTx : Math.floor((P.x + P.w / 2) / T); if (!W.isLadder(tcx, Math.floor((P.y + P.h - 2) / T)) && !W.isLadder(tcx, Math.floor((P.y + P.h * 0.5) / T)) && !W.isLadder(tcx, Math.floor((P.y + 4) / T))) once("climbNoLadder"); }
        if (P.crouch && !inp.held.down && P.h !== C.H && !P.koopDown && !P.grabbed) { /* W117: gepackt (Greifer hält ihn, updatePlayer endet vorher) – Aufstehen erst nach dem Loslassen, kein Hängenbleiben */ /* W112: am Boden liegend (Koop) ist flach gewollt */ const ny = P.y - (C.H - P.h); if (!overlapSolid({ x: P.x, y: ny, w: P.w, h: C.H })) { crouchStuck++; if (crouchStuck > 60) once("crouchStuck"); } else crouchStuck = 0; } else crouchStuck = 0;
        const grounded = P.onGround || P.climbing || P.ledge || P.ringHang || P.grapple || P.dead || P.grabbed;
        const w112rs = P._voidT !== w112void; w112void = P._voidT; /* W112: Abgrund-Rücksetzung (auch Schleife an einen vom Fuzzer gesetzten Startplatz über dem Abgrund) zählt als Bodenkontakt */
        if (grounded || w112rs) air = 0; else { air += 1 / 120; if (air > 6) once("endlessFall", { air, zust: zust(P) }); }
        prev = { x: P.x, y: P.y, w: P.w, h: P.h, g: P.onGround, pl: P.onPlat, inS: !!inS };
        if (Q && K.p2 === Q) {
          if (!fin(Q.x) || !fin(Q.y)) { once("p2NaN"); return; }
          const o = overlapSolid(Q, 0.55);
          if (o) once("p2InSolid", { q: snap(Q), tile: o, down: !!Q.down });
          if (Q.y > lv.H * T + 60 || Q.x < -2 || Q.x + Q.w > lv.W * T + 2) once("p2Outside", { q: snap(Q) });
          /* koop.js placeNear: Spieler 2 absichtlich 18 px hinter Ezekiel gesetzt (Gefahr, Abgrund, Wiederbeleben) – kein Durchtunneln */
          const neben = Q.vx === 0 && Q.vy === 0 && ((Math.abs(Q.y + Q.h - (P.y + P.h)) < 0.01 && Math.abs(Math.abs(Q.x + Q.w / 2 - (P.x + P.w / 2)) - 18) < 0.01) || (Q.x === P.x && Q.y === P.y));
          const big = Math.abs(Q.x - prevQ.x) > 40 || Math.abs(Q.y - prevQ.y) > 40 || rueck(Q, prevQ) || neben;
          if (!big && !o && !prevQ.inS && out.ticks > 2) { /* erste Takte: koop.js setzt Spieler 2 absichtlich neben Ezekiel (placeNear) */ const sw = sweepHit(prevQ, Q, Q.w, Q.h); if (sw) once("p2Tunnel", { tile: sw, from: [prevQ.x, prevQ.y], to: [Q.x, Q.y], q: snap(Q) }); }
          if (!Q.onGround && !Q.climbing && !Q.down) { q2air += 1 / 120; if (q2air > 6) once("p2EndlessFall", { q: snap(Q) }); } else q2air = 0;
          prevQ = { x: Q.x, y: Q.y, inS: !!o };
        }
      };
      /* ---------- Schritte ---------- */
      let pi = 0, pk = 0, pi2 = 0, pk2 = 0, p2DownT = 0, p1DownT = 0, pauseN = 0, pauseCheck = false;
      const AREAS = Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS));
      if (frameMode) { now = uhr = Math.ceil(Math.max(uhr, window.__uhr98 || 0) / 1e5) * 1e5 + 1e5; for (let i = 0; i < 40; i++) { now += 1000 / 60; vnow = now; window.__pump(now); } neu(); } /* einschwingen: typische Bilddauer 1/60 s */
      const schritt = () => {
        if (frameMode) {
          const x = r3(); let ms = x < 0.55 ? 1000 / 60 : x < 0.7 ? 1000 / 144 : x < 0.8 ? 1000 / 30 : x < 0.9 ? 50 + r3() * 70 : x < 0.98 ? 120 + r3() * 130 : 250;
          if (cfg.bg && r3() < 0.002) { hidden(true); now += 2000 + r3() * 3000; vnow = now; window.__pump(now); hidden(false); ks = {}; if (Z.ui.modalOpen) Z.ui.close(); Z.paused = false; ev("hintergrund"); ms = 1000 / 60; }
          now += ms; vnow = now; window.__pump(now);
        } else { __z.step(1); inp.endFrame(); vnow += 1000 / 120; }
      };
      for (let k = 0; k < cfg.steps; k++) {
        if (P.dead) { out.tode++; break; }
        if (Z.ui && Z.ui.modalOpen && !pauseN) { ev("fensterZu"); Z.ui.close(); }
        while (pi < prog.length && pk >= prog[pi][0]) { pi++; pk = 0; }
        const stp = prog[Math.min(pi, prog.length - 1)]; pk++;
        cur = stp[2];
        if (!pauseN) { if (frameMode) setKeys(stp[1]); else setIn(stp[1]); } /* im Pause-Menü keine neuen Drücke (Springen/Benutzen bestätigt „Weiter“), Gehaltenes bleibt */
        if (Q && prog2 && K.p2 === Q) {
          while (pi2 < prog2.length && pk2 >= prog2[pi2][0]) { pi2++; pk2 = 0; }
          const s2 = prog2[Math.min(pi2, prog2.length - 1)]; pk2++;
          for (const a of ACT) { const v = !!s2[1][a]; K.pressed[a] = v && !K.held[a]; K.held[a] = v; }
        }
        const luft = !P.onGround && !P.climbing;
        /* echte Treffer: LP auffüllen, harte Rückstöße */
        if (cfg.hits && !P.koopDown) { P.hp = P.hpMax; if (r3() < 0.006) { const savedI = P.iframe; P.iframe = 0; Z.hurtPlayer(1, { x: P.x + P.w / 2 + (r3() < 0.5 ? -10 : 10), kb: 170 + Math.floor(r3() * 171), kbUp: Math.floor(r3() * 461), force: true }); if (P.iframe === 0) P.iframe = savedI; ev("rueckstoss"); } }
        if (Q && cfg.hits && K.p2 === Q && !Q.down) { Q.hp = Q.hpMax; if (r3() < 0.006) { K.hurt(1, { x: Q.x + Q.w / 2 + (r3() < 0.5 ? -10 : 10), kb: 170 + Math.floor(r3() * 171), kbUp: Math.floor(r3() * 461), force: true }); ev("rueckstoss2"); } }
        /* Koop: fallen und aufstehen mitten im Sprung */
        if (Q && cfg.p2ev && K.p2 === Q) {
          if (!Q.down && !P.koopDown && !Q.onGround && r3() < 0.01) { /* nicht beide zugleich: das wäre ein echter Tod (Episode endet) */ const g = Z.godMode; Z.godMode = false; K.hurt(99999, { force: true, kb: 0 }); Z.godMode = g; if (Q.down) { p2DownT = 30 + Math.floor(r3() * 200); ev("p2faellt"); } }
          else if (Q.down && --p2DownT <= 0) { K.reviveP2(); ev("p2steht"); }
          if (!P.koopDown && luft && !Q.down && r3() < 0.004) { const g = Z.godMode; Z.godMode = false; P.iframe = 0; P.hp = 1; Z.hurtPlayer(99999, { force: true, unblockable: true }); Z.godMode = g; if (P.koopDown) { p1DownT = 30 + Math.floor(r3() * 200); ev("p1faellt"); } }
          else if (P.koopDown && --p1DownT <= 0) { K.reviveP1(); ev("p1steht"); }
        }
        /* Pause mitten im Sprung (Esc, Menü bleibt einige Bilder offen) */
        if (frameMode && cfg.pause && luft && !pauseN && r3() < 0.01) { key("Escape"); pauseN = 2 + Math.floor(r3() * 40); pauseCheck = true; }
        if (pauseN > 0 && --pauseN === 0) { if (Z.ui.modalOpen) Z.ui.close(); if (Z.paused) key("Escape"); Z.paused = false; }
        /* Gebietswechsel mitten im Sprung */
        if (cfg.hop && luft && !P.koopDown && !pauseN && Z.run && Z.level && Z.level.id !== "lager" && r3() < 0.0025) { /* nur im Lauf: ohne Lauf (Lager) lädt das Spiel nie ein Gebiet */
          const to = AREAS[Math.floor(r3() * AREAS.length)];
          try { Z.loadArea(to); if (Z.ui.modalOpen) Z.ui.close(); Z.paused = false; out.hops.push(to); ev("gebiet"); } catch (e) { once("hopErr", { e: String(e) }); }
        }
        const t0 = out.ticks, pz0 = Z.paused;
        schritt();
        if (pauseCheck) { pauseCheck = false; ev(Z.paused && Z.ui.modalOpen ? "pause" : "pauseOhneWirkung"); }
        if (pauseN > 1 && pz0 && Z.paused && out.ticks > t0) once("taktInPause", { n: out.ticks - t0 });
        if (frameMode && !pauseN && Z.player === P && !Z.paused && out.ticks === t0 && !(window.__rq && window.__rq.length)) once("keinTakt");
        if (Q && K.p2 === Q) for (const a of ACT) K.pressed[a] = false;
        out.steps++;
      }
      out.end = snap(P);
      if (Q) out.endQ = snap(Q);
    } catch (e) { out.finds.push({ t: "exception", e: String(e && e.stack || e).slice(0, 600) }); }
    finally {
      if (frameMode) { uhr = Math.max(uhr, now); window.__uhr98 = Math.max(window.__uhr98 || 0, uhr); keysLos(); }
      if (beobFehler) { out.finds.push({ t: "beobachterFehler", e: beobFehler }); beobFehler = null; }
      beob = null; det = false; Z.runeAll = false; Z.godMode = true; Z.paused = true; clearIn();
      if (Z.koop && Z.koop.held) for (const a of ACT) { Z.koop.held[a] = false; Z.koop.pressed[a] = false; }
      if (!cfg.wantRing) for (const f of out.finds) delete f.ring;
    }
    return out;
  }
  window.__f98 = { episode };
})();
