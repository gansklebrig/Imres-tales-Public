/* Glut und Asche · W93 Gefährten: Spieler 2 im vollen Bewegungs-Gerüst, Gesten für Gaben (gefaehrten93.js)

   Was die Bildfolgen gezeigt haben (Kontaktbögen unter test/w93/vergleich):
   1. Spieler 2 im Koop (am selben Gerät wie online) war noch die alte Lager-Zeichnung: Friedrich sprang mit starren
      Beinen, rollte als grüner Ball, hielt den Bogen über der Schulter; Echo glitt mit unbewegter Robe, die Peitsche
      erschien ohne Ausholen. Jetzt zeichnet sich Spieler 2 mit derselben Gestalt wie Barradin/Friedrich/Echo als Held
      (W91: eigener Kopf, Kleidung, Erkennungsstück) im Bewegungs-Gerüst von Ezekiel: Laufzyklus, Absprung, Salto beim
      Doppelsprung, Landefeder, Rolle (Friedrich; Echo bleibt der Fuchs), Treffer-Zucken, zu Boden gehen und Aufstehen,
      Umhang-Physik, Blick zu Gegnern, Umdrehen (W80).
      Friedrich: Bogen in der Hand, Spannen mit wachsender Sehne in Zielrichtung (Gegner/oben/unten wie der Schuss),
      Schuss mit Nachbewegung, Jagdmesser als Stoß mit Wischspur (Bogen wandert in die andere Hand).
      Echo: Stab in Ruhe, Dornenpeitsche mit Ausholen über die Schulter, Knall und Kombo (der dritte Schlag schwer);
      Bärengestalt bleibt der Bär.
      Spieler-2-Kennung: „P2“ über dem Kopf wie bisher, dazu ein feiner Bodenring in der Figurenfarbe (grün/gold).
   2. Gaben ohne eigene Geste bekommen Aufbau und Auslösen (der Spielzug selbst bleibt sofort, nur das Bild):
      Echos „Echos Blitz“ (Held Echo): beide Hände über dem Kopf sammeln knisternde Funken, dann stößt sie den Arm nach
      vorn – Lichtblitz an der Hand. Spieler 2 Friedrich: „Rex, fass!“ (ausholen, zeigen), „Pfeilhagel“ (Bogen steil nach
      oben spannen und loslassen). Spieler 2 Echo: „Rankengriff“ (Arme hoch, Hände auf den Boden schlagen, Blätter),
      „Heilblüte“ (niederknien, Hände schöpfen, rosa Schimmer).
   Online: Netzwerk-Datenformat unverändert – der Gast leitet Sprung/Doppelsprung, Landung, Blinzeln und Gesten aus den
   vorhandenen Feldern (onGround, vy, cd, act) ab; Handlungszeiten laufen zwischen zwei Schnappschüssen weiter.
   Spielmechanik (Trefferzonen, Zeiten, Bewegung) unverändert – nur Zeichnen.
   Abschalten: gemeinsam mit „Gefährten voll animiert, Aufheben- und Boss-Momente“ (Z.settings.schwung91) – dann wieder die
   alten Zeichnungen. Funken nicht auf Grafikstufe 0; „Bewegung reduzieren“ halbiert sie. Prüfhilfe: Z.gefaehrten93.stand().
   Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.gefaehrten93 || !Z.koop) return;
  const K = Z.koop, PI = Math.PI;
  const an = () => !Z.settings || Z.settings.schwung91 !== false;
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const ruhig = () => !!(mq && mq.matches) || !!(Z.settings && Z.settings.shake === 0);
  const low = () => !!(Z.gq && (Z.gq.lean || Z.gq.level === 0));
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k;
  const eo = k => 1 - (1 - k) * (1 - k), eio = k => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
  const stat = { p2: 0, ms: 0, n: 0, portraet: 0, alt: 0, gesten: 0, blitz: 0, funken: 0, f: 0, geste: {} };
  const fehler = e => { if (!stat.f++) console.error("W93", e); };
  const haut = id => (Z.schwung91 && Z.schwung91.hautObj ? Z.schwung91.hautObj(id) : null);
  const gast = () => { const S = Z.online && Z.online.S; return !!(S && S.role === "guest"); };

  /* Waffen von Spieler 2 als Bild (nur icon/col/kind werden gelesen) */
  const BOGEN = { icon: "bow", col: "#b08a58", kind: "ranged" };
  const MESSER = { icon: "dagger", col: "#d8d0c8", kind: "melee" };
  const PEITSCHE = { icon: "whip", col: "#7ab050", kind: "melee" };
  const STAB = () => { const d = Z.WEAPONS && Z.WEAPONS.blitzstab; return d ? d.col : "#e8e070"; };
  const RUHE = { G: "jagdbogen", E: "blitzstab" }; /* Ruhewaffe über restWeapon/stance (Bogen gesenkt, Stab aufgestützt) */
  const DEF_SCHUSS = { pre: 0.001, act: 0.001, post: 0.16 };
  const DEF_STICH = { pre: 0.06, act: 0.1, post: 0.14, smear: { stab: true, a0: 0.05, a1: 0 } };
  const DEF_PEIT = n => ({ pre: 0.09, act: 0.11, post: n === 3 ? 0.2 : 0.1, heavy: n === 3, smear: n === 2 ? { a0: 1, a1: -0.8 } : { a0: -1.2, a1: 0.9 } });
  const PEIT = [null, DEF_PEIT(1), DEF_PEIT(2), DEF_PEIT(3)];

  /* ---------- abgeleiteter Zustand je Figur (gilt auch beim Online-Gast) ---------- */
  const DS = new WeakMap();
  function zust(P) {
    let d = DS.get(P);
    if (!d) {
      d = { lt: null, dt: 0, clock: 0, og: !!P.onGround, pvy: P.vy || 0, air: 0, jumps: 0, land: 0, blink: 0, bt: 1.5 + Math.random() * 2,
        anim: { t: 0, run: 0, land: 0, blink: 0, climb: 0, swing: 0 }, slots: null, wuid: null, cd: null, g: null, ak: "", at: 0, aw: 0, ac: 0, aim: 0 };
      DS.set(P, d);
    }
    return d;
  }
  function tick(d, P, time) {
    const dt = d.lt == null || typeof time !== "number" ? 0 : cl(time - d.lt, 0, 0.1);
    d.lt = typeof time === "number" ? time : d.lt; d.dt = dt; d.clock += dt;
    const og = !!P.onGround, vy = P.vy || 0;
    if (!og && !P.climbing) {
      if (d.og) { d.air = 0; d.jumps = vy < -150 ? 1 : 0; }
      else { d.air += dt; if (vy < -150 && vy < d.pvy - 220) { d.jumps++; d.air = 0; } } /* Doppelsprung: plötzlicher Schub nach oben */
    } else {
      if (!d.og && d.pvy > 120 && !P.climbing) d.land = Math.max(d.land, Math.min(1, d.pvy / 500));
      d.jumps = 0; d.air = 0;
    }
    d.og = og; d.pvy = vy;
    d.land = Math.max(0, d.land - dt * 5);
    d.bt -= dt; if (d.bt <= 0) { d.blink = 0.12; d.bt = 2.2 + Math.random() * 3.2; } d.blink -= dt;
    const A = d.anim, pa = P.anim || {};
    A.t = d.clock; A.run = (pa.run || 0) * 9 / 26; /* Spieler 2 zählt den Laufzyklus 26/9-mal schneller als Ezekiel */
    A.land = d.land; A.blink = d.blink; A.climb = pa.climb || 0;
    /* Waffe aufgehoben (P.waffe neu) → eigenes Ruhestück neu → kurzer Schwung über dem Kopf (W91) */
    const uid = P.waffe ? P.waffe.uid || P.waffe.id : null;
    if (!d.slots || uid !== d.wuid) { const neu = { a1: { id: RUHE[P.ch] || "jagdbogen", aff: [] } }; if (d.slots && uid) d.slots = neu; else d.slots = d.slots || neu; d.wuid = uid; }
  }
  /* Handlungszeit: beim Gast zwischen zwei Schnappschüssen weiterlaufen lassen */
  function aktZeit(d, a) {
    if (!gast()) return [a.t || 0, a.charge || 0];
    const key = a.type + "|" + (a.n || 0);
    const at = a.t || 0;
    if (d.ak !== key || at !== d.at) { d.ak = key; d.at = at; d.aw = d.clock; d.ac = a.charge || 0; } /* neuer Schnappschuss-Wert */
    const e = d.clock - d.aw;
    return [Math.min(a.dur || 9, d.at + e), a.type === "bow" ? Math.min(0.75, d.ac + e) : 0];
  }
  function phase(def, t) {
    if (t < def.pre) return ["pre", t];
    if (t < def.pre + def.act) return ["act", t - def.pre];
    return ["post", t - def.pre - def.act];
  }
  function bildAkt(P, d) {
    const a = P.act; if (!a) return null;
    const q = aktZeit(d, a), t = q[0];
    if (a.type === "bow") return { type: "charge", d: BOGEN, charge: cl(q[1] / 0.75, 0, 1), t, phase: "act", w93: 1 };
    if (a.type === "shot") return { type: "shot", d: BOGEN, def: DEF_SCHUSS, phase: "post", t, w93: 1 };
    if (a.type === "stab") { const p = phase(DEF_STICH, t); return { type: "melee", d: MESSER, def: DEF_STICH, phase: p[0], t: p[1], step: 0, w93: 1 }; }
    if (a.type === "whip") { const n = cl(a.n || 1, 1, 3), def = PEIT[n], p = phase(def, t); return { type: "melee", d: PEITSCHE, def, phase: p[0], t: p[1], step: n, w93: 1 }; }
    return null;
  }
  /* Zielrichtung wie der Schuss von Spieler 2 (oben/unten gehalten, sonst nächster Gegner vorn) */
  function zielWinkel(P) {
    const h = K.held || {};
    if (h.up && !gast()) return -PI / 4;
    if (h.down && !P.onGround && !gast()) return PI / 5;
    if (Z.settings && Z.settings.autoAim === false) return 0;
    let best = null, bd = 330; const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
    for (const e of Z.enemies || []) {
      if (e.dead || (e.dummy && !(Z.level && Z.level.hub)) || e.hidden > 0 || e.intro > 0 || (e.disguise && !e.revealed)) continue;
      const dx = e.x + e.w / 2 - cx, dy = e.y + e.h / 2 - cy;
      if (Math.sign(dx) !== P.face && Math.abs(dx) > 8) continue;
      const dd = Math.hypot(dx, dy); if (dd < bd) { bd = dd; best = e; }
    }
    if (!best) return 0;
    const a = Math.atan2(best.y + best.h * 0.4 - (P.y + 9), Math.abs(best.x + best.w / 2 - cx));
    return Math.abs(a) < 0.55 ? a : 0;
  }

  /* ---------- Gesten ---------- */
  const GESTE = { G: { s1: ["rex", 0.6], s2: ["hagel", 0.72] }, E: { s1: ["ranke", 0.62], s2: ["bluete", 0.85] } };
  function gestenErkennen(d, P) {
    const cd = P.cd || {};
    if (!d.cd) { d.cd = { s1: cd.s1 || 0, s2: cd.s2 || 0 }; return; }
    for (const k of ["s1", "s2"]) {
      const v = cd[k] || 0;
      if (v > 0.3 && v > d.cd[k] + 0.25 && GESTE[P.ch] && GESTE[P.ch][k] && !P.down) {
        const g = GESTE[P.ch][k]; d.g = { id: g[0], D: g[1], t: 0, fx: 0 }; stat.gesten++; stat.geste[g[0]] = (stat.geste[g[0]] || 0) + 1;
      }
      d.cd[k] = v;
    }
    if (d.g) { d.g.t += d.dt; if (d.g.t > d.g.D || P.act || P.rollT > 0 || P.climbing || P.hurtT > 0 || P.down || P.bear > 0) d.g = null; }
  }
  /* Gewicht: schnell rein, halten, weich aus */
  const huelle = (t, rein, halt, D) => (t < rein ? eo(t / rein) : t < halt ? 1 : 1 - eio(cl((t - halt) / Math.max(0.01, D - halt), 0, 1)));
  const TMP = {};
  function handZu(T, setH, side, s, e, w) { setH(TMP, side, s, e); T["h" + side + "x"] = lp(T["h" + side + "x"], TMP["h" + side + "x"], w); T["h" + side + "y"] = lp(T["h" + side + "y"], TMP["h" + side + "y"], w); }
  function funken(x, y, n, col, sp, life) {
    if (low() || !Z.fx || !Z.fx.burst) return;
    const m = ruhig() ? Math.ceil(n / 2) : n; stat.funken += m;
    Z.fx.burst(x, y, m, { col, sp, life: life || 0.3, size: 1.4, kind: "spark", add: true });
  }

  function poseP2(T, P, time, S, WI, setH, d) {
    const a = P.act;
    /* Bogen in Zielrichtung: Hände um die Schulter drehen */
    if (a && (a.type === "bow" || a.type === "shot")) {
      if (a.type === "bow") d.aim = lp(d.aim, zielWinkel(P), 0.35);
      const ang = d.aim;
      if (Math.abs(ang) > 0.03) {
        const c = Math.cos(ang), s = Math.sin(ang);
        let x = T.hFx, y = T.hFy; T.hFx = x * c - y * s; T.hFy = x * s + y * c;
        x = T.hBx; y = T.hBy; T.hBx = x * c - y * s; T.hBy = x * s + y * c;
        WI.ang += ang; T.head += ang * 0.6; T.lean += ang < 0 ? ang * 0.15 : 0;
      }
    }
    if (a && a.type === "stab") { WI.hand2Icon = "bow"; WI.hand2Col = BOGEN.col; }
    if (a && a.type === "whip") { WI.hand2Icon = "staff"; WI.hand2Col = STAB(); }
    /* Wiederbeleben: kniet, Hand zum Gefährten */
    if (P.kneel && !P.down) { T.hFx = lp(T.hFx, 7.4, 0.8); T.hFy = lp(T.hFy, 7.6, 0.8); T.head = lp(T.head, 0.35, 0.8); if (WI.icon) { WI.hand2Icon = WI.icon; WI.hand2Col = WI.col; WI.icon = null; } }
    const g = d.g; if (!g) return;
    const t = g.t, D = g.D, cx = P.x + P.w / 2, f = P.face || 1;
    if (g.id === "rex") {
      /* ausholen (Arm hoch nach hinten), dann zeigen */
      const w = huelle(t, 0.05, 0.4, D);
      const k1 = eo(cl(t / 0.1, 0, 1)), k2 = eo(cl((t - 0.1) / 0.08, 0, 1));
      const sA = lp(lp(PI / 2, -PI / 2 - 0.5, k1), -0.22, k2), eA = lp(-0.6, -0.06, k2);
      handZu(T, setH, "F", sA, eA, w); handZu(T, setH, "B", PI / 2 + 0.5, -0.9, w);
      T.lean = lp(T.lean, lp(-0.08, 0.2, k2), w); T.head = lp(T.head, -0.12, w); T.hx += 0.9 * k2 * w;
      if (w > 0.3) { WI.hand2Icon = "bow"; WI.hand2Col = BOGEN.col; WI.icon = null; WI.icon2 = null; WI.grip2 = null; }
      WI.headTurn = 0;
    } else if (g.id === "hagel") {
      /* Bogen steil nach oben, spannen, loslassen */
      const w = huelle(t, 0.06, 0.48, D), aim = -1.15, ca = Math.cos(aim), sa = Math.sin(aim);
      const ext = t < 0.14 ? eo(t / 0.14) : 0, kick = t >= 0.14 ? Math.max(0, 1 - (t - 0.14) / 0.12) : 0;
      T.hFx = lp(T.hFx, ca * (9.4 - kick * 1.4), w); T.hFy = lp(T.hFy, sa * (9.4 - kick * 1.4), w);
      T.hBx = lp(T.hBx, ca * (6.4 - ext * 6) - kick * 2.2, w); T.hBy = lp(T.hBy, sa * (6.4 - ext * 6) + kick * 0.6, w);
      T.lean = lp(T.lean, -0.14 - kick * 0.08, w); T.head = lp(T.head, -0.55, w);
      if (P.onGround) { T.fFx = lp(T.fFx, 4.4, w); T.fBx = lp(T.fBx, -4.6, w); T.hy = lp(T.hy, -11.8, w); }
      if (w > 0.2) { WI.icon = "bow"; WI.col = BOGEN.col; WI.ang = aim; WI.ext = ext; WI.icon2 = null; WI.grip2 = null; WI.hand2Icon = null; }
      if (t >= 0.14 && !(g.fx & 1)) { g.fx |= 1; funken(cx + f * (2 + ca * 16), P.y + 8 + sa * 16, 7, ["#ffe08a", "#fff4dc"], 70, 0.3); }
    } else if (g.id === "ranke") {
      /* Arme hoch – Hände auf den Boden schlagen */
      const w = huelle(t, 0.05, 0.42, D);
      const k1 = eo(cl(t / 0.1, 0, 1)), k2 = eo(cl((t - 0.1) / 0.08, 0, 1));
      handZu(T, setH, "F", lp(lp(PI / 2, -2.2, k1), 1.0, k2), lp(-0.3, -0.1, k2), w);
      handZu(T, setH, "B", lp(lp(PI / 2, -2.5, k1), 1.25, k2), lp(-0.3, -0.2, k2), w);
      T.lean = lp(T.lean, lp(-0.12 * k1, 0.52, k2), w); T.head = lp(T.head, lp(-0.25, 0.3, k2), w);
      if (P.onGround) { T.hy = lp(T.hy, lp(-13.2, -8.4, k2), w); T.fFx = lp(T.fFx, lp(3.2, 5, k2), w); T.fBx = lp(T.fBx, lp(-3, -4, k2), w); T.toeB = lp(T.toeB, 0.6 * k2, w); }
      if (w > 0.3) { WI.icon = null; WI.icon2 = null; WI.grip2 = null; WI.hand2Icon = null; }
      if (t >= 0.17 && !(g.fx & 1)) { g.fx |= 1; funken(cx + f * 8, P.y + P.h - 1, 8, ["#5a8a3a", "#8fd36b", "#c8e090"], 60, 0.35); }
    } else if (g.id === "bluete") {
      /* niederknien, Hände schöpfen, rosa Schimmer */
      const w = huelle(t, 0.1, 0.6, D), k = eo(cl(t / 0.16, 0, 1));
      T.key = "w93bluete"; T.blendD = 0.08;
      if (P.onGround) { T.hy = lp(T.hy, -7.6, w * k); T.fFx = lp(T.fFx, 4.6, w); T.fBx = lp(T.fBx, -3.4, w); T.toeB = lp(T.toeB, 0.7, w); }
      T.lean = lp(T.lean, 0.36, w * k); T.head = lp(T.head, 0.38, w * k);
      handZu(T, setH, "F", 1.05, -1.0, w * k); handZu(T, setH, "B", 1.25, -0.3, w * k);
      if (w > 0.3) { WI.icon = null; WI.icon2 = null; WI.grip2 = null; WI.hand2Icon = "staff"; WI.hand2Col = STAB(); WI.glowHand = "#ffb0d0"; }
      if (t >= 0.16 && !(g.fx & 1)) { g.fx |= 1; funken(cx + f * 6, P.y + P.h - 4, 7, ["#ffb0d0", "#ff90b8", "#fff0a0"], 40, 0.45); }
    }
    if (g.id !== "bluete") T.key = "w93" + g.id;
    T.blendD = Math.min(T.blendD || 0.1, 0.05);
  }

  /* Echos Blitz (Held Echo): Funken über dem Kopf sammeln, Arm nach vorn stoßen */
  const BL = new WeakMap(), BLD = 0.46;
  function blitz(T, P, time, S, WI, setH) {
    let b = BL.get(P); if (!b) { b = { act: null, t: 9, lt: time }; BL.set(P, b); }
    const dt = cl(time - b.lt, 0, 0.1); b.lt = time;
    const a = P.act;
    if (a && a.type === "skill" && a.it && a.it.id === "echoblitz" && a !== b.act) { b.act = a; b.t = 0; b.fx = 0; stat.blitz++; }
    if (b.t >= BLD) return;
    if (P.dead || P.rollT > 0 || P.climbing || P.ledge || P.hurtT > 0 || (a && a !== b.act)) { b.t = 9; return; }
    const t = b.t; b.t += dt;
    const w = huelle(t, 0.03, 0.3, BLD), k1 = eo(cl(t / 0.08, 0, 1)), k2 = eo(cl((t - 0.08) / 0.07, 0, 1));
    /* Aufbau: Hände zusammen über die Stirn; Auslösen: vordere Hand stößt nach vorn, hintere schwingt zurück */
    handZu(T, setH, "F", lp(lp(PI / 2, -1.95, k1), -0.08, k2), lp(lp(-0.3, -1.3, k1), 0, k2), w);
    handZu(T, setH, "B", lp(lp(PI / 2, -2.15, k1), 2.5, k2), lp(lp(-0.3, -1.2, k1), -0.2, k2), w);
    T.lean = lp(T.lean, lp(-0.14 * k1, 0.24, k2), w); T.head = lp(T.head, lp(-0.32 * k1, -0.04, k2), w); T.hx += 1.1 * k2 * w;
    if (P.onGround) { T.fFx = lp(T.fFx, lp(3, 5.4, k2), w); T.fBx = lp(T.fBx, lp(-3, -4, k2), w); T.toeB = lp(T.toeB, 0.5 * k2, w); }
    if (w > 0.35) {
      if (WI.icon && !WI.hand2Icon) { WI.hand2Icon = WI.icon; WI.hand2Col = WI.col; }
      WI.icon = null; WI.icon2 = null; WI.grip2 = null; WI.glowHand = "#f0e060";
    }
    T.key = "w93blitz"; T.blendD = 0.04;
    const cx = P.x + P.w / 2, f = P.face || 1;
    if (t < 0.08 && !low() && Z.fx && Z.fx.p && Math.random() < (ruhig() ? 0.4 : 0.8)) {
      stat.funken++;
      Z.fx.p({ x: cx + f * 3 + (Math.random() - 0.5) * 5, y: P.y - 3 + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 50, life: 0.16, size: 1.2, col: Math.random() < 0.5 ? "#f0e060" : "#fff4c0", kind: "spark", add: true });
    }
    if (t >= 0.08 && !b.fx) { b.fx = 1; funken(cx + f * 12, P.y + 8, 6, ["#f0e060", "#fff4c0"], 80, 0.22); if (!low() && Z.fx && Z.fx.ring) Z.fx.ring(cx + f * 12, P.y + 8, 8, "#f0e060", 0.2, 1); }
  }

  /* Haltungs-Haken (nach W91): Spieler 2 und Echos Blitz */
  let CUR = null;
  function poseHaken() {
    const o = Z.w91pose; if (!o || o._w93) return;
    const h = function (T, P, time, S, WI, setH) {
      const r = o.apply(this, arguments);
      try {
        if (!an()) return r;
        if (CUR && CUR.P === P) poseP2(T, P, time, S, WI, setH, CUR.d);
        else if (Z.w91haut && Z.w91haut.id === "E" && P === Z.player && typeof time === "number") blitz(T, P, time, S, WI, setH);
      } catch (e) { fehler(e); }
      return r;
    };
    h._w93 = true; Z.w91pose = h;
  }
  poseHaken();

  /* ---------- Spieler 2 zeichnen ---------- */
  const FELDER = ["anim", "act", "time", "jumpT", "airJumps", "dead", "crouch", "slots"];
  function zeichne(c, P, t, portrait) {
    if (!an() || !P || !Z.w91EZ || !Z.drawPlayer || !Z.w91pose) return false;
    const H = haut(P.ch); if (!H) return false;
    if (P.bear > 0 || (P.ch === "E" && P.rollT > 0)) { stat.alt++; return false; } /* Bär und Fuchs bleiben eigene Gestalten */
    poseHaken();
    const d = zust(P); tick(d, P, t); gestenErkennen(d, P);
    const EZ = Z.w91EZ, alt = {}, sv = {};
    for (const k of FELDER) sv[k] = P[k];
    const haut0 = Z.w91haut, spr0 = Z.sprOff, cape0 = Z.capeCol;
    const t0 = performance.now();
    for (const k in H.ez) { alt[k] = Object.prototype.hasOwnProperty.call(EZ, k) ? EZ[k] : undefined; EZ[k] = H.ez[k]; }
    const lv0 = H.lauteVorn;
    Z.w91haut = H; Z.sprOff = true; Z.capeCol = H.cape;
    try {
      P.act = bildAkt(P, d); P.anim = d.anim; P.time = d.clock; P.jumpT = d.air; P.airJumps = d.jumps >= 2 ? 0 : 1;
      P.dead = !!P.down; P.crouch = !!(P.kneel && P.onGround && !P.down); P.slots = d.slots;
      CUR = { P, d };
      if (Z.capeUpdate) {
        if (!P.cape) for (let i = 0; i < 30; i++) Z.capeUpdate(P, 1 / 120); /* frischer Umhang (Bildnis): erst ausschwingen lassen */
        else if (d.dt > 0) { const n = cl(Math.round(d.dt * 120), 1, 12); for (let i = 0; i < n; i++) Z.capeUpdate(P, d.dt / n); } /* wie Ezekiel: Umhang in 1/120-s-Schritten */
      }
      Z.drawPlayer(c, P, t);
    } finally {
      CUR = null;
      for (const k of FELDER) P[k] = sv[k];
      for (const k in alt) { if (alt[k] === undefined) delete EZ[k]; else EZ[k] = alt[k]; }
      Z.w91haut = haut0; Z.sprOff = spr0; Z.capeCol = cape0; H.lauteVorn = lv0;
      const ms = performance.now() - t0;
      if (!portrait) { stat.p2++; stat.ms += ms; stat.n++; }
    }
    return true;
  }
  /* im Spiel: koop.js ruft K.w93zeichne aus drawP2 (Weltkoordinaten) */
  K.w93zeichne = function (c, P, t) {
    let ok = false;
    try { ok = zeichne(c, P, t, false); } catch (e) { fehler(e); return false; }
    if (ok && !P.down) try { /* Spieler-2-Kennung am Boden: feiner Ring in der Figurenfarbe */
      const col = (K.CH && K.CH[P.ch] && K.CH[P.ch].col) || "#e8c060", cx = P.x + P.w / 2, fy = P.y + P.h;
      if (P.onGround) { c.save(); c.globalAlpha *= 0.5; c.strokeStyle = col; c.lineWidth = 0.8; c.beginPath(); c.ellipse(cx, fy + 0.4, 7.5, 1.9, 0, 0, PI * 2); c.stroke(); c.restore(); }
    } catch (e) { fehler(e); }
    return ok;
  };
  /* Bildnisse (Figurenwahl Spieler 2, Online-Lobby): Füße im Ursprung */
  const db0 = K.drawBody;
  if (typeof db0 === "function") K.drawBody = function (c, P, t, id) {
    if (an() && P && !P.down) {
      const x0 = P.x, y0 = P.y, ch0 = P.ch, F = Z.fx, keep = {};
      let ok = false;
      try {
        P.ch = id === "E" ? "E" : "G"; P.x = -P.w / 2; P.y = -P.h;
        if (F) for (const k of ["p", "burst", "ring"]) { keep[k] = F[k]; F[k] = function () {}; } /* keine Funken in die Spielwelt */
        ok = zeichne(c, P, t, true);
      } catch (e) { fehler(e); ok = false; }
      finally { P.x = x0; P.y = y0; if (!ok) P.ch = ch0; if (F) for (const k in keep) F[k] = keep[k]; }
      if (ok) { stat.portraet++; return; }
    }
    return db0.apply(this, arguments);
  };

  Z.gefaehrten93 = {
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), msJe: stat.n ? +(stat.ms / stat.n).toFixed(3) : 0 }, stat, { geste: Object.assign({}, stat.geste) }),
    zustand: P => { const d = P && DS.get(P); return d ? { jumps: d.jumps, air: +d.air.toFixed(3), land: +d.land.toFixed(3), geste: d.g ? d.g.id : null, aim: +d.aim.toFixed(3) } : null; },
    reset: () => { for (const k in stat) stat[k] = k === "geste" ? {} : 0; }
  };
})();
