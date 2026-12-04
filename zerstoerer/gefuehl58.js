/* W58 Gefühl: Spielgefühl im Kampf und in der Bewegung (nur Darstellung und Trefferpause – keine Werte, keine Regeln)

   Bestand (W1–W57) bleibt: Trefferblitz, Material-Funken, Stauchen der Gegner, Krit-Standbild-Ring, Seelenfunken, Killketten,
   Landestaub, Sprungwölkchen, Laufstaub, Schmerzrand, Kamera-Vorausschau, Koyote-Zeit, Sprungpuffer, Kantenkorrektur,
   Rolle bricht Angriffe ab. Dazu kommt hier:
   1. Trefferpause je Waffengewicht: statt zwei Stufen (leicht/schwer) richtet sich die Pause nach der Dauer des Schlags
      (Ausholen + Treffen + Nachlauf) – Fäuste/Dolche kurz und knackig, Hämmer satt; Kombo-Abschluss und Krit legen etwas
      drauf, mehrere Ziele auf einmal ebenso. Höchstens 0,12 s (Online: höchstens wie bisher 0,085 s).
   2. Kamera-Impuls in Schlagrichtung (FX.kick): kurzer gerichteter Stoß, der weich zurückfedert, statt Zufallswackeln bei
      eigenen Nahkampftreffern (Zufallswackeln bleibt für schwere Treffer klein dabei). Auch beim Getroffenwerden (in
      Rückstoßrichtung), bei Geschoss-Treffern (klein, in Flugrichtung) und bei harter Landung (nach unten).
      Folgt „Wackeln %“ (0 % = aus).
   3. Todesschlag-Akzent: der Schlag, der einen Gegner fällt, hält kurz an, danach ~60 ms Zeitlupe (zusammen ≤ ~0,12 s),
      höchstens alle 0,45 s, nicht im Gedränge (> 3 wache Gegner nah), nicht bei Bossen (eigene Todesfolgen), nicht online.
      Folgt „Zeitlupe“ (aus = keine Pause, keine Zeitlupe).
   4. Richtungswechsel-Staub: wer aus vollem Lauf umdreht, stemmt sich in den Boden – Staub spritzt in die alte Laufrichtung.
   (Ein Rand bei wenig Leben war geplant, gibt es aber schon: roter Rand unter 30 % in bild.js – daher hier nicht.)
   Grafikstufe 0: weniger Staubteilchen. Online-Gast: hier läuft keine Spielwelt – Treffer kommen als
   Ereignisse vom Gastgeber, also auch keine doppelten Effekte. Schalter für Messungen: Z.g58aus = true. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.fx || !Z.haken || Z.g58) return;
  const FX = Z.fx;
  const G = (Z.g58 = { stats: { hs: 0, kick: 0, kill: 0, skid: 0 } });
  const aus = () => !!Z.g58aus;
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const lowQ = () => !!(Z.gq && (Z.gq.lean || Z.gq.level === 0));
  const online = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role); };
  const gast = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role === "guest"); };

  /* ---------- 2. Kamera-Impuls ---------- */
  const K = { x: 0, y: 0, t: 1, dur: 0.16, ax: 0, ay: 0 };
  FX.kick = function (dx, dy, amp) {
    if (aus()) return;
    const k = Z.shakeK ? Z.shakeK() : 1; if (k <= 0 || !(amp > 0)) return;
    const l = Math.hypot(dx || 0, dy || 0) || 1;
    /* stärkerer Stoß überschreibt, schwächerer addiert sich nur, wenn der alte schon abklingt */
    const cur = K.t < K.dur ? Math.hypot(K.ax, K.ay) * env(K.t) : 0;
    if (amp * k < cur * 0.8) return;
    K.ax = (dx || 0) / l * Math.min(5, amp) * k; K.ay = (dy || 0) / l * Math.min(5, amp) * k; K.t = 0; K.dur = 0.13 + Math.min(0.08, amp * 0.015);
    G.stats.kick++;
  };
  /* schnell hin (25 ms), gedämpft zurück mit leichtem Überschwingen */
  function env(t) { if (t < 0.025) return t / 0.025; const u = (t - 0.025) / Math.max(0.05, K.dur - 0.025); return u >= 1 ? 0 : Math.cos(u * Math.PI * 1.25) * (1 - u) * (1 - u); }
  let pendSlow = null;
  const up0 = FX.update;
  FX.update = function (dt) {
    const r = up0.apply(this, arguments);
    if (K.t < K.dur) { K.t += dt; const e = env(Math.min(K.t, K.dur)); FX.shakeX += K.ax * e; FX.shakeY += K.ay * e; }
    /* 3. Zeitlupe erst nach der Trefferpause (sonst liefe sie während des Standbilds ab) */
    if (pendSlow && !(FX.hitstop > 0)) { if (!(FX.slow > 0)) FX.slowmo(pendSlow.f, pendSlow.t); pendSlow = null; }
    return r;
  };

  /* ---------- 1. Trefferpause je Waffengewicht ---------- */
  function gewicht(P) {
    const a = P && P.act, c = a && a.def; if (!c) return 0.35;
    const d = (+c.pre || 0) + (+c.act || 0) + (+c.post || 0);
    return cl((d - 0.2) / 0.45, 0, 1);
  }
  Z.haken.aussen("hitEnemy", "w58-gefuehl", function (a, weiter) {
    const e = a[0], o = a[2] || {};
    const eigen = o.src === "melee" && !o.dot && !o.fx && !aus() && !gast();
    const hs0 = FX.hitstop || 0, sh0 = FX.shake || 0;
    G.killHs = 0;
    const r = weiter(a);
    /* Fernkampf-Geschosse mit Flugrichtung: nur kleiner Stoß in Flugrichtung, Pause bleibt wie im Kern */
    if (!eigen && o.src === "ranged" && o.dir && !o.dot && !aus() && !gast() && r > 0 && e) {
      if (!o.heavy && !o.crit) FX.shake = Math.max(sh0, Math.min(FX.shake, 0.7));
      FX.kick(o.dir, 0.15, o.crit ? 1.6 : 0.7);
    }
    if (!eigen || !(r > 0) || !e) return r;
    const P = Z.player, w = gewicht(P), heavy = !!o.heavy, crit = !!o.crit;
    const n = P && P.act && P.act.hitCountNow || 1;
    let hs = 0.036 + 0.034 * w + (heavy ? 0.024 : 0) + (crit ? 0.018 : 0) + (n >= 3 ? 0.01 : 0);
    hs = Math.min(online() ? 0.085 : 0.12, hs);
    /* eigene Abstufung ersetzt die feste Pause des Kerns; ein Todesschlag (killHs, schon durch FX.stop skaliert) bleibt erhalten */
    if (!(e.dead && e.def && e.def.boss)) { FX.hitstop = Math.max(hs0, G.killHs || 0); FX.stop(hs); }
    G.killHs = 0;
    G.stats.hs = +(FX.hitstop || 0).toFixed(3);
    /* Zufallswackeln bei leichten Treffern klein halten – der gerichtete Stoß trägt den Treffer */
    if (!heavy && !crit) FX.shake = Math.max(sh0, Math.min(FX.shake, 0.7));
    else FX.shake = Math.max(sh0, Math.min(FX.shake, 2.2));
    const dir = o.dir || (P ? (e.x + e.w / 2 > P.x + P.w / 2 ? 1 : -1) : 1);
    const up = P && P.act && P.act.def && P.act.def.up;
    FX.kick(up ? 0 : dir, up ? -1 : 0.18, 1.1 + 1.6 * w + (heavy ? 1.1 : 0) + (crit ? 0.8 : 0));
    return r;
  });

  /* ---------- 3. Todesschlag ---------- */
  let lastKillAt = 0;
  Z.haken.aussen("killEnemy", "w58-gefuehl", function (a, weiter) {
    const e = a[0], o = a[1] || {}, war = !!(e && e.dead);
    const r = weiter(a);
    if (aus() || gast() || !e || war || !e.dead || o.self || o.dot) return r;
    if (!(o.src === "melee" || o.src === "ranged" || o.src === "skill")) return r;
    if (e.def && e.def.boss) return r;
    const P = Z.player; if (!P) return r;
    const now = performance.now();
    const dir = o.dir || (e.x + e.w / 2 > P.x + P.w / 2 ? 1 : -1);
    FX.kick(dir, 0.25, 2.4 + (e.elite ? 1 : 0));
    if (now - lastKillAt < 450) return r;
    let nah = 0;
    for (const x of Z.enemies) if (!x.dead && x !== e && x.aware && Math.abs(x.x - P.x) < 220 && Math.abs(x.y - P.y) < 140) nah++;
    if (nah > 3 || online()) return r;
    lastKillAt = now; G.stats.kill++;
    FX.stop(o.src === "melee" ? 0.06 : 0.04); G.killHs = FX.hitstop || 0;
    pendSlow = { f: 0.3, t: e.elite ? 0.07 : 0.055 };
    return r;
  });

  /* ---------- 4. Richtungswechsel-Staub, 2c. harte Landung ---------- */
  const PS = new WeakMap();
  Z.haken.aussen("updatePlayer", "w58-gefuehl", function (a, weiter) {
    const P = a[0], vy0 = P ? P.vy : 0, g0 = P ? !!P.onGround : true;
    const r = weiter(a);
    if (!P || aus() || P.dead || gast()) return r;
    let s = PS.get(P); if (!s) { s = { skid: 0, cd: 0, hp: P.hp, hurt: 0 }; PS.set(P, s); }
    const dt = +a[1] || 0; s.cd -= dt;
    /* 2b. Getroffen werden: Stoß in Rückstoßrichtung. Erkannt am Lebensverlust mit neu beginnendem Treffer-Taumeln –
       bewusst nicht als Hülle um Z.hurtPlayer (Koop tauscht diese Funktion für Spieler 2 kurzzeitig aus). */
    const hurt = P.hurtT > 0;
    if (hurt && !s.hurt && P.hp < s.hp) {
      const d = Math.sign(P.vx || 0) || -(P.face || 1);
      FX.kick(d, 0.35, 2.2 + Math.min(1.8, (s.hp - P.hp) / Math.max(1, P.hpMax) * 12));
    }
    s.hurt = hurt; s.hp = P.hp;
    const skid = P.onGround && !P.climbing && !(P.rollT > 0) && Math.abs(P.vx) > 95 && Math.sign(P.vx) !== Math.sign(P.face || 1);
    if (skid && !s.skid && s.cd <= 0) {
      s.cd = 0.25; G.stats.skid++;
      const fx0 = P.x + P.w / 2 + Math.sign(P.vx) * 4, fy = P.y + P.h - 1, col = Z.dustCol || "#8a7a70", n = lowQ() ? 3 : 7;
      FX.burst(fx0, fy, n, { col: [col, "#a89a8a"], sp: 70 + Math.abs(P.vx) * 0.25, ang: Math.sign(P.vx) > 0 ? -0.5 : Math.PI + 0.5, spread: 0.9, life: 0.38, size: 2.2, kind: "smoke", g: -30, drag: 0.9 });
      if (!lowQ()) FX.burst(fx0, fy, 4, { col: [col], sp: 90, ang: Math.sign(P.vx) > 0 ? -0.25 : Math.PI + 0.25, spread: 0.6, life: 0.25, size: 1.2, g: 500, drag: 0.94 });
    }
    s.skid = skid;
    /* harte Landung: kleiner Stoß nach unten (Staub und Stauchen gibt es schon) */
    if (P.onGround && !g0 && vy0 > 420 && P === Z.player) FX.kick(0, 1, cl((vy0 - 380) / 160, 0.6, 2.4));
    return r;
  });
})();
