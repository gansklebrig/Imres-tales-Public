/* W112 Regressions-Bugjagd: Prüfhilfen für t_regress112.py (Fenster mitten im Sprung, Pause↔Spiel, Fenster über Fenster, Takt104+Kampf, Koop-Tod in der Überblendung, Speichern, gemischte Eingaben) – braucht gezielt98.js (__w98) und die manuelle Bildschleife (__pump) */
window.__n112 = (() => {
  const w = __w98, T = Z.TILE, inp = Z.input, K = () => Z.koop;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const P = () => Z.player;
  const fin = v => typeof v === "number" && isFinite(v);
  const keyEv = (code, d) => window.dispatchEvent(new KeyboardEvent(d ? "keydown" : "keyup", { code, key: code, bubbles: true }));
  const pad = (i, d) => { const b = __pad.buttons[i]; b.pressed = !!d; b.value = d ? 1 : 0; };
  const padAx = (x, y) => { __pad.axes[0] = x; __pad.axes[1] = y; };
  const padAus = () => { for (const b of __pad.buttons) { b.pressed = false; b.value = 0; } __pad.axes = [0, 0, 0, 0]; };
  function pump(n, ms) { for (let i = 0; i < n; i++) w.pumpe(ms || 1000 / 60); }
  const snap = () => { const p = P(); let es = 0; for (const e of Z.enemies) if (!e.dead) es += e.x + e.y; return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, t: Z.run ? Z.run.time : 0, es: es, act: p.act ? (p.act.kind || p.act.name || p.act.w || "act") : null, roll: p.rollT > 0, g: p.onGround, aj: p.airJumps }; };
  const offen = () => !!Z.ui.modalOpen;
  const zuKnopf = () => { const m = document.getElementById("modal"); for (const q of ['[data-act="close"]', '[data-act="lx102zurueck"]', '[data-act="komfortBack"]', '[data-act="graphicsBack"]', '[data-act="controlsBack"]']) { const b = m.querySelector(q); if (b) return b; } return null; };
  const BESTAETIGT = { space: 1, enter: 1, keyj: 1, keye: 1, padA: 1, touchJump: 1, touchA1: 1, klick: 1 };
  const AKT = { space: "jump", padA: "jump", touchJump: "jump", touchA1: "a1", keyj: "a1", keye: "use", enter: "use" };
  const tief = b => w.tief(b);
  /* Schließ-Wege. halte: wie lange (Bilder) die schließende Taste nach dem Schließen gehalten bleibt */
  const SCHLIESS = {
    esc: { zu: () => keyEv("Escape", true), los: () => keyEv("Escape", false) },
    p: { zu: () => keyEv("KeyP", true), los: () => keyEv("KeyP", false) },
    space: { zu: () => keyEv("Space", true), los: () => keyEv("Space", false) },
    enter: { zu: () => keyEv("Enter", true), los: () => keyEv("Enter", false) },
    keyj: { zu: () => keyEv("KeyJ", true), los: () => keyEv("KeyJ", false) },
    keye: { zu: () => keyEv("KeyE", true), los: () => keyEv("KeyE", false) },
    padA: { zu: () => pad(0, true), los: () => pad(0, false) },
    padB: { zu: () => pad(1, true), los: () => pad(1, false) },
    padStart: { zu: () => pad(9, true), los: () => pad(9, false) },
    padX: { zu: () => pad(2, true), los: () => pad(2, false) },
    touchPause: { zu: () => { const b = document.querySelector('[data-t="pause"]'); if (b) b.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 7, pointerType: "touch", bubbles: true })); else { Z.ui.close(); } }, los: () => {} },
    touchJump: { zu: () => inp.setTouch("jump", true), los: () => inp.setTouch("jump", false) },
    touchA1: { zu: () => inp.setTouch("a1", true), los: () => inp.setTouch("a1", false) },
    klick: { zu: () => { const b = zuKnopf(); if (b) b.click(); }, los: () => {} }
  };
  const OEFFNE = {
    pause: () => Z.ui.pause(),
    lexikon: () => { Z.lexikon102.oeffnen(); },
    repariert: () => { Z._w107kaputt = { 3: { key: "imres-zerstoerer-test-kaputt", laenge: 99, neu: true, gerettet: true } }; Z.spielstand107.melden(); },
    einstellungen: () => { Z.ui.pause(); Z.ui.settings(); },
    ausruestung: () => { Z.ui.gear ? Z.ui.gear() : Z.ui.pause(); },
    stapel: () => { Z.ui.open("<h2>A</h2><div class='knoepfe'><button data-act='close'>ok</button></div>", { cls: "w112a", onClose: () => { window.__st112 = (window.__st112 || 0) + 1; } }); Z.ui.open("<h2>B</h2><div class='knoepfe'><button data-act='close'>ok</button></div>", { cls: "w112b", onClose: () => { window.__st112 = (window.__st112 || 0) + 10; } }); }
  };
  /* Ablauf: Prüfstrecke, Sprung nach rechts (Sprungtaste nur kurz), bei tAuf Fenster öffnen, offen messen, nach realer Wartezeit
     schließen, Schließtaste noch 'halte' Bilder halten, dann weiter laufen bis Landung. Gegenlauf ohne Fenster: gleiche Landung. */
  async function sprungFenster(o) {
    const geraet = o.geraet || "keys";
    const p = P(); w.strecke({}); Z.godMode = true; padAus(); __padOn = geraet === "pad" || /^pad/.test(o.zu || "");
    if (Z.koop && Z.koop.p2 && !o.koop) try { Z.koop.leave(); } catch (_) {}
    pump(8);
    const hold = { right: 1 };
    const setH = (h, skip) => { if (geraet === "pad") { padAx(h.right ? 1 : 0, 0); if (skip !== "jump") pad(0, !!h.jump); } else if (geraet === "touch") { inp.setTouch("right", !!h.right); if (skip !== "jump") inp.setTouch("jump", !!h.jump); } else { for (const [a, c] of [["right", "KeyD"], ["jump", "Space"]]) { const v = !!h[a]; if (v !== !!sk[a]) { keyEv(c, v); sk[a] = v; } } } };
    const sk = {};
    const m = { maxIn: 0, minY: p.y, nan: false, offenBewegt: 0, offenZeit: 0, offenBilder: 0, zu: null, nachAct: null, nachRoll: false, nachSprung: false, land: null, bilder: 0, pausiertOhneFenster: 0, extraLuft: 0 };
    const y0 = p.y; let t = 0, gt0 = Z.run.time, done = !o.fenster, aufT = o.tAuf == null ? 0.2 : o.tAuf;
    let warLuft = false;
    const messe = () => { const tt = Z.run.time - gt0; if (!fin(p.x) || !fin(p.y)) m.nan = true; m.maxIn = Math.max(m.maxIn, tief(p)); m.minY = Math.min(m.minY, p.y); if (!p.onGround) warLuft = true; if (warLuft && p.onGround && m.land == null && tt > 0.15) { m.land = +p.x.toFixed(1); m.landT = +tt.toFixed(3); } };
    for (let i = 0; i < 400; i++) {
      t = Z.run.time - gt0;
      setH({ right: t < 0.9 ? 1 : 0, jump: o.boden ? 0 : t < 0.12 ? 1 : 0 });
      if (!done && t >= aufT) {
        done = true; const s0 = snap();
        OEFFNE[o.fenster]();
        pump(3); const s1 = snap();
        m.offenAuf = offen();
        /* Bilder mit offenem Fenster, Eingaben weiter gedrückt */
        for (let k = 0; k < 30; k++) { pump(1); }
        const s2 = snap();
        m.offenBewegt = +(Math.abs(s2.x - s1.x) + Math.abs(s2.y - s1.y)).toFixed(3); m.offenZeit = +(s2.t - s1.t).toFixed(4); m.offenGegner = +(s2.es - s1.es).toFixed(2);
        m.offenSchritt0 = +(Math.abs(s1.x - s0.x) + Math.abs(s1.y - s0.y)).toFixed(2);
        await sleep(260); /* Schonzeit des Fensters (220 ms) */
        /* Spieler lässt Lauf-/Sprungtaste in der Pause los (realistisch) */
        setH({ right: 1, jump: 0 });
        pump(2);
        const vorZu = snap();
        const S = SCHLIESS[o.zu];
        const fokus = () => { if (BESTAETIGT[o.zu]) { const b = zuKnopf(); if (b) b.focus({ preventScroll: true }); } };
        await sleep(40); fokus(); S.zu(); pump(1); await sleep(40); pump(1);
        let n = 0; while (offen() && n < 6) { n++; S.los(); pump(1); await sleep(240); fokus(); S.zu(); pump(1); await sleep(40); pump(1); }
        m.zu = !offen(); m.zuVersuche = n;
        if (o.weiter) { /* z. B. Lexikon → Zurück → Pause → Weiter */ for (let k = 0; k < 4 && offen(); k++) { await sleep(240); keyEv("Escape", true); pump(1); keyEv("Escape", false); pump(1); } m.zu = !offen(); }
        const s3 = snap();
        for (let k = 0; k < (o.halte || 12); k++) { const tt = Z.run.time - gt0; setH({ right: tt < 0.9 ? 1 : 0, jump: 0 }, AKT[o.zu]); pump(1); messe(); const s = snap(); if (s.act && !vorZu.act) m.nachAct = s.act; if (s.roll && !vorZu.roll) m.nachRoll = true; if (vorZu.g && !s.g && s.vy < -50) m.nachSprung = true; if (!vorZu.g && s.vy < -100 && s.vy < s3.vy - 80) m.nachSprung = true; }
        S.los(); pump(1);
        m.nachZu = { paused: Z.paused, offen: offen() };
        gt0 -= 0; /* Spielzeit steht während des Fensters → t setzt nahtlos fort */
      }
      pump(1); m.bilder++;
      if (!offen() && Z.paused && !Z.ui.choiceActive) m.pausiertOhneFenster++;
      messe();
      if (m.land != null && Z.run.time - gt0 > 1.2) break;
    }
    setH({}); padAus(); inp.clearTouch(); for (const c of ["KeyD", "Space"]) keyEv(c, false); pump(2); w.leer();
    m.h = +(y0 - m.minY).toFixed(2); m.maxIn = +m.maxIn.toFixed(2);
    /* danach läuft Ezekiel noch? */
    const xa = p.x; keyEv("KeyD", true); pump(30); keyEv("KeyD", false); pump(2); m.laeuftDanach = p.x - xa > 20;
    return m;
  }
  /* sehr schnelles Wechseln Pause↔Spiel (Esc / Start / Touch-Pause), mitten im Lauf und Sprung */
  async function schnell(o) {
    const p = P(); w.strecke({}); padAus(); __padOn = true; pump(8);
    const m = { inkonsistent: 0, maxIn: 0, nan: false, bilder: 0, offenBewegt: 0 };
    keyEv("KeyD", true); keyEv("Space", true);
    let r = o.seed || 1; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    for (let i = 0; i < (o.n || 120); i++) {
      const k = rnd();
      if (k < 0.3) { keyEv("Escape", true); keyEv("Escape", false); }
      else if (k < 0.45) { pad(9, true); pump(1); pad(9, false); }
      else if (k < 0.55) { SCHLIESS.touchPause.zu(); }
      else if (k < 0.62) { keyEv("Space", false); keyEv("Space", true); }
      else if (k < 0.66) { pad(0, true); pump(1); pad(0, false); }
      const vor = snap(), war = offen();
      pump(1 + Math.floor(rnd() * 3)); m.bilder++;
      if (offen() !== Z.paused && !Z.ui.choiceActive) m.inkonsistent++;
      if (war && offen()) { const s = snap(); m.offenBewegt += Math.abs(s.x - vor.x) + Math.abs(s.y - vor.y); }
      if (!fin(p.x) || !fin(p.y)) m.nan = true; m.maxIn = Math.max(m.maxIn, tief(p));
    }
    keyEv("KeyD", false); keyEv("Space", false); padAus();
    for (let k = 0; k < 6 && offen(); k++) { await sleep(240); keyEv("Escape", true); keyEv("Escape", false); pump(2); }
    pump(60);
    const xa = p.x; keyEv("KeyA", true); pump(30); keyEv("KeyA", false); pump(2);
    m.ende = { offen: offen(), paused: Z.paused, laeuft: xa - p.x > 20, g: p.onGround };
    m.offenBewegt = +m.offenBewegt.toFixed(2); m.maxIn = +m.maxIn.toFixed(2);
    return m;
  }
  /* Fenster über Fenster: Pause → Einstellungen → Komfort → (Esc) Einstellungen → (Esc) … und eigener Stapel mit onClose,
     dann Bewegung; nichts öffnet sich nachträglich wieder */
  async function stapel() {
    const p = P(); w.strecke({}); padAus(); pump(8); const R = {};
    window.__st112 = 0;
    OEFFNE.stapel(); pump(2); await sleep(240);
    keyEv("Escape", true); keyEv("Escape", false); pump(2); await sleep(120); pump(2);
    R.eigen = { st: window.__st112, offen: offen(), paused: Z.paused, stapel: (Z.ui._w99stapel || []).length };
    Z.ui.pause(); pump(2); await sleep(240);
    Z.ui.settings(); pump(2); await sleep(240);
    if (Z.ui.komfort) { Z.ui.komfort(); pump(2); await sleep(240); }
    const kette = [];
    for (let k = 0; k < 8 && offen(); k++) { kette.push(document.querySelector("#modal .mbox") ? document.querySelector("#modal .mbox").className : "?"); keyEv("Escape", true); keyEv("Escape", false); pump(2); await sleep(240); pump(2); }
    R.kette = kette;
    await sleep(400); pump(10);
    R.danach = { offen: offen(), paused: Z.paused, stapel: (Z.ui._w99stapel || []).length };
    const xa = p.x; keyEv("KeyD", true); pump(40); keyEv("KeyD", false);
    const x1 = p.x; keyEv("Space", true); pump(10); keyEv("Space", false); pump(60);
    R.laeuft = x1 - xa > 20; R.springt = !offen();
    await sleep(500); pump(5); R.spaeterOffen = offen(); /* kein nachträglich wieder geöffnetes Fenster */
    return R;
  }
  /* Takt104 + Kampf (erster Lauf, alle Lern-Hinweise an) – Spielzeit läuft ohne Fenster immer, nie pausiert ohne Fenster */
  async function taktKampf(o) {
    const p = P(); const m = { pausiertOhneFenster: 0, zeitStand: 0, bilder: 0, fenster: 0, nan: false, maxIn: 0, hinweise: 0, quellen: {} };
    Z.meta.runs = 0; Z.settings.takt104 = true; Z.settings.einstieg64 = true; Z.settings.klar89 = true; Z.godMode = false;
    __z.area(o.area); Z.ui.modalOpen && Z.ui.close(); Z.paused = false; pump(20);
    let r = o.seed; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    const KEYS = { left: "KeyA", right: "KeyD", jump: "Space", a1: "KeyJ", a2: "KeyU", roll: "ShiftLeft", use: "KeyE", up: "KeyW", down: "KeyS", s1: "KeyQ", potion: "KeyR" };
    const held = {}; let stand = 0; m.maxStand = 0; m.cap = [Z.gq.fpsCap, Z.gq.autoCap];
    for (const e of Z.enemies) e.aware = true;
    for (let i = 0; i < (o.n || 900); i++) {
      if (i % 12 === 0) for (const a in KEYS) { const v = rnd() < ({ right: 0.4, left: 0.25, a1: 0.35, jump: 0.2 }[a] || 0.05); if (v !== !!held[a]) { keyEv(KEYS[a], v); held[a] = v; } }
      if (i % 200 === 100) { /* Gegner heranholen */ for (const e of Z.enemies) if (!e.dead && Math.abs(e.x - p.x) < 600 && rnd() < 0.3) { e.x = p.x + (rnd() < 0.5 ? -60 : 60); e.y = p.y; Z.unstick && Z.unstick(e); e.aware = true; } }
      p.hp = Math.max(p.hp, p.hpMax * 0.5);
      if (offen()) { m.fenster++; await sleep(240); Z.ui.close(); }
      const t0 = Z.run.time; const ms = rnd() < 0.1 ? 120 : 1000 / 60;
      pump(1, ms); m.bilder++;
      if (!offen() && Z.paused && !Z.ui.choiceActive) m.pausiertOhneFenster++;
      if (!offen() && !Z.paused && Z.run.time === t0 && !(p.dead || p.koopDown)) { m.zeitStand++; stand++; m.maxStand = Math.max(m.maxStand || 0, stand); } else stand = 0;
      if (!fin(p.x) || !fin(p.y)) m.nan = true; m.maxIn = Math.max(m.maxIn, tief(p));
      if (p.dead) { break; }
    }
    for (const a in KEYS) keyEv(KEYS[a], false);
    try { const s = Z.takt104.stand(); m.takt = { an: s.an, n: (s.log || []).length }; } catch (e) { m.takt = String(e); }
    try { m.log = (Z.takt104.log ? Z.takt104.log() : []).slice(-6); } catch (_) {}
    Z.godMode = true; m.maxIn = +m.maxIn.toFixed(2);
    return m;
  }
  /* Koop: Tod/Wiederbelebung während der Überblendung (ui.fade) */
  async function koopBlende(o) {
    const p = P(), R = {};
    __z.area("torhof"); Z.ui.modalOpen && Z.ui.close(); Z.paused = false; w.strecke({});
    const k = Z.koop; if (!k.p2) k.join("G", { kind: "net" }); const Q = k.p2; Object.assign(Q, { x: p.x + 30, y: p.y, vx: 0, vy: 0, down: false, hp: Q.hpMax });
    Z.godMode = false; pump(10);
    let geladen = false; const ziel = o.ziel;
    Z.ui.fade(() => { Z.loadArea(ziel); geladen = true; });
    pump(4);
    if (o.wer === "p2" || o.wer === "beide") k.hurt(99999, { force: true, kb: 0 });
    if (o.wer === "p1" || o.wer === "beide") { p.iframe = 0; p.hp = 1; Z.hurtPlayer(99999, { force: true, unblockable: true }); }
    const t0 = performance.now(); let n = 0;
    while (!geladen && performance.now() - t0 < 1500) { pump(1); n++; if (o.revive === "mitten" && n === 6) { try { if (Q.down) k.reviveP2(); if (p.koopDown) k.reviveP1(); } catch (e) { R.reviveFehler = String(e); } } await sleep(16); }
    R.geladen = geladen; R.bilderInBlende = n; R.tot = !!p.dead; R.p1down = !!p.koopDown; R.p2down = !!(Q && Q.down);
    R.fensterNachLaden = offen();
    if (offen()) { R.fenster = (document.querySelector("#modal .mbox") || {}).className; }
    await sleep(120); pump(30);
    if (!p.dead) { try { if (k.p2 && k.p2.down) k.reviveP2(); if (p.koopDown) k.reviveP1(); } catch (e) { R.reviveFehler2 = String(e); } }
    let mi1 = 0, mi2 = 0; for (let i = 0; i < 120; i++) { pump(1); if (!p.dead) mi1 = Math.max(mi1, tief(p)); if (k.p2) mi2 = Math.max(mi2, tief(k.p2)); }
    R.ort = Z.level && Z.level.id; R.p1In = +mi1.toFixed(2); R.p2In = +mi2.toFixed(2);
    R.nan = !(fin(p.x) && fin(p.y) && (!k.p2 || (fin(k.p2.x) && fin(k.p2.y))));
    R.stehen = { p1: p.onGround || p.climbing || p.dead, p2: !k.p2 || k.p2.onGround || k.p2.down || k.p2.climbing };
    R.pausiertOhneFenster = Z.paused && !offen();
    /* aufräumen */
    if (p.dead || offen()) { for (let i = 0; i < 4 && offen(); i++) { if (Z.ui.noEsc) break; Z.ui.close(); } }
    Z.godMode = true;
    return R;
  }
  /* Speichern mitten im Sprung: Bahn unverändert, Spielstand gültiges JSON */
  async function speichernSprung() {
    const base = await sprungFenster({});
    const p = P(); w.strecke({}); pump(8); const sk = {};
    const y0 = p.y; let minY = p.y, land = null, warLuft = false, gt0 = Z.run.time, ok = true;
    for (let i = 0; i < 300; i++) {
      const t = Z.run.time - gt0;
      const h = { right: t < 0.9, jump: t < 0.12 }; for (const [a, c] of [["right", "KeyD"], ["jump", "Space"]]) { if (!!h[a] !== !!sk[a]) { keyEv(c, !!h[a]); sk[a] = !!h[a]; } }
      if (i % 5 === 2) { ok = Z.saveMeta() !== false && ok; Z.saveSettings && Z.saveSettings(); }
      pump(1); minY = Math.min(minY, p.y); if (!p.onGround) warLuft = true; if (warLuft && p.onGround && land == null && t > 0.15) land = +p.x.toFixed(1);
      if (land != null && t > 1.2) break;
    }
    keyEv("KeyD", false); keyEv("Space", false); pump(2);
    let json = true; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^imres-zerstoerer/.test(k) && !/kaputt|test/.test(k)) { const v = localStorage.getItem(k); if (v && /^[\[{]/.test(v)) JSON.parse(v); } } } catch (e) { json = String(e); }
    return { base: { land: base.land, h: base.h }, mit: { land, h: +(y0 - minY).toFixed(2) }, ok, json };
  }
  /* gemischte Eingaben: Tastatur + Controller + Touch gleichzeitig, Gerätewechsel mitten im Sprung; am Ende alles los → nichts klebt */
  async function gemischt(o) {
    const p = P(); w.strecke({}); padAus(); __padOn = true; pump(8);
    let r = o.seed; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    const m = { maxIn: 0, nan: false, bilder: 0, fenster: 0 };
    const KC = { right: "KeyD", left: "KeyA", jump: "Space", a1: "KeyJ", roll: "ShiftLeft", down: "KeyS", up: "KeyW" };
    const PB = { jump: 0, roll: 1, a1: 2, down: 13, up: 12 };
    for (let i = 0; i < (o.n || 600); i++) {
      const q = rnd();
      if (q < 0.15) { const a = Object.keys(KC)[Math.floor(rnd() * 7)]; keyEv(KC[a], rnd() < 0.6); }
      else if (q < 0.3) { const a = Object.keys(PB)[Math.floor(rnd() * 5)]; pad(PB[a], rnd() < 0.6); }
      else if (q < 0.38) { padAx(rnd() < 0.5 ? (rnd() < 0.5 ? -1 : 1) : 0, rnd() < 0.2 ? 1 : 0); }
      else if (q < 0.5) { const a = ["left", "right", "jump", "a1", "roll", "down"][Math.floor(rnd() * 6)]; inp.setTouch(a, rnd() < 0.6); }
      else if (q < 0.505) { Z.ui.pause(); }
      if (offen()) { m.fenster++; await sleep(240); Z.ui.close(); }
      pump(1, rnd() < 0.1 ? 90 : 1000 / 60); m.bilder++;
      if (!fin(p.x) || !fin(p.y)) m.nan = true; m.maxIn = Math.max(m.maxIn, tief(p));
    }
    for (const a in KC) keyEv(KC[a], false); padAus(); inp.clearTouch(); pump(3);
    const kleb = Object.keys(inp.held).filter(a => inp.held[a]);
    pump(60); const x0 = p.x, y0 = p.y; pump(30);
    m.kleb = kleb; m.ruhig = Math.abs(p.x - x0) < 1 && p.onGround; m.maxIn = +m.maxIn.toFixed(2);
    __padOn = false; inp.device = "keys";
    return m;
  }
  return { sprungFenster, schnell, stapel, taktKampf, koopBlende, speichernSprung, gemischt, snap };
})();
