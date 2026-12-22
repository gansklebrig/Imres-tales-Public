/* Glut und Asche · W97 Regung: ausdrucksstärkere Gegner und Bosse – letzter Animations-Schliff (regung97.js)

   Bestand (nicht doppelt gebaut): figuren.js gibt jedem Gegner Ausholen/Schlag/Nachlauf mit Neigung, Rückstoß-Feder,
   Landefeder, Zusammenzucken beim Entdecken und Todesarten je Gestalt; W80 Umdrehen, Atmen, Zusammensacken;
   bossphasen.js Aufladen/Ausbruch mit Ringen und Aura (nur Bosse mit eigenem Phasenwechsel); gefahr88.js Ausholen-Stern
   und Telegraphe (nach dem Licht, über allem – hier nie verdeckt, Zeiten unverändert).
   Lücken aus den Kontaktbögen (test/w97/vergleich):
   1. Nahkampfschläge hatten keinen Bogen: die Klinge sprang in 1–2 Bildern nach vorn. Jetzt zieht jeder Hieb (Schlag,
      Kombo, Stoß, Sturm, Sprung, Stampfen) eine helle Wischspur mit rotorangem Saum – Bogen beim Hieb (Kombo: abwechselnd
      von oben und von unten), gerade Spur beim Stoß/Sprung/Sturm, steiler Bogen beim Stampfen; hinten dünn und blass, vorn
      hell, nach höchstens 0,2 s durchgezogen (die alte Ring-Hiebspur aus effekte.js entfällt dann). Die Spur folgt dem Trefferbereich des
      Angriffs (box) und startet erst mit dem Schlag: die Ausholen-Markierung aus gefahr88 bleibt zeitlich genau so.
   2. Ausholen ohne Spannung: zusätzlich ein Zurückweichen mit Gewicht nach hinten, im Schlag ein Vorschnellen (kurzes
      Strecken in Schlagrichtung), im Nachlauf ein Nachfedern.
   3. Fernkämpfer standen beim Spannen still: Schützen ziehen beim Spannen zurück und bekommen beim Schuss einen Rückstoß,
      Werfer holen mit dem ganzen Körper aus und werfen mit Nachschwung nach vorn.
   4. Treffer: das Weißblitzen allein – jetzt ein Zurückzucken je Gewicht (kleine Gegner fliegen fast aus dem Stand,
      Schwere wanken kaum, Bosse nur ein Ruck) mit Nachfedern.
   Bosse laufen hier nicht durch: ihre Bewegung steckt im eigenen Skelett (bossgestalt.js).
   Nur Zeichnen: Zeiten, Trefferzonen, Gegnerliste unverändert. Alles außerhalb der Gestalt (Ganzkörper-Transformation um
   die Füße, Spur danach in Weltkoordinaten) – der Sprite-Zwischenspeicher (sprite85) bleibt unberührt und korrekt.
   Handheld (Stufe 0): nur die Wischspur (eine Füllung, ohne Saum) und die Körperbewegungen, keine Funken/Aura-Teilchen.
   „Bewegung reduzieren“ oder Bildschirmwackeln aus: keine Körper-Federn, kein Zittern, kein Beben – Spur und Aura bleiben.
   Abschalten: Grafik & Leistung → „Ausdrucksstarke Gegner-Animation“ (Z.settings.regung97); folgt außerdem „Lebendige
   Figuren-Animation“ (Z.settings.regung80 aus = auch W97 aus). Prüfhilfe: Z.regung97.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.regung97) return;
  const PI = Math.PI, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.regung97 !== "boolean") Z.settings.regung97 = true;
  const an = () => !Z.settings || (Z.settings.regung97 !== false && Z.settings.regung80 !== false);
  const ruhig = Z.U.ruhig;
  const low = Z.U.schlank;
  const cl = Z.U.clamp, lp = Z.U.lerp;
  const eo = Z.U.easeOut;
  const stat = { spuren: 0, spurBilder: 0, zucken: 0, fern: 0, f: 0 };
  const letzt = { rot: 0, sx: 1, sy: 1, ox: 0, oy: 0 }; /* zuletzt angewandt (Prüfhilfe) */
  const setz = (o, r, sx, sy, ox, oy) => { o.rot = r; o.sx = sx; o.sy = sy; o.ox = ox; o.oy = oy; };

  /* Angriffsarten mit Wischspur: Form der Spur */
  const SPUR = { hit: "bogen", combo: "bogen", slam: "senk", leap: "stoss", lunge: "stoss", charge: "stoss", dive: "stoss" };
  const FERN = { shoot: "schuss", volley: "schuss", lob: "wurf", spray: "schuss" };
  const ES = new WeakMap();
  function st(e) {
    let s = ES.get(e);
    if (!s) { s = { lt: null, pf: e.flash || 0, pk: e.kbT || 0, zt: 9, zA: 0, zd: 1, sp: null, aph: "", rk: 0 }; ES.set(e, s); }
    return s;
  }
  function gewicht(e, d) {
    const sz = e.size || 1;
    if (d.heavy || sz > 1.25 || e.h >= 26) return 0.45;
    if (e.h <= 12 || sz < 0.9) return 1.25;
    return 0.85;
  }

  /* ---------- Ganzkörper-Bewegung und Ereignisse je Gegner ---------- */
  function regung(e, d, s, dt, time) {
    let rot = 0, sx = 1, sy = 1, ox = 0, oy = 0;
    const f = e.face || 1, still = ruhig(), act = e.act, a = act && act.a;
    /* 4. Treffer: neues Aufblitzen oder neuer Rückstoß → Zurückzucken je Gewicht */
    const fl = e.flash || 0, kb = e.kbT || 0;
    if ((fl > s.pf + 0.01 || kb > s.pk + 0.01) && !(e.frozenT > 0)) {
      s.zt = 0; s.zA = gewicht(e, d); s.zd = Math.abs(e.vx || 0) > 20 ? (e.vx > 0 ? 1 : -1) : -f; stat.zucken++;
    }
    s.pf = fl; s.pk = kb;
    if (s.zt < 0.4) {
      const t = s.zt, k = t < 0.04 ? t / 0.04 : Math.exp(-(t - 0.04) * 11) * Math.cos((t - 0.04) * 21);
      if (!still) { ox += s.zd * f * 2.4 * s.zA * k; rot += s.zd * 0.17 * s.zA * k; const q = Math.max(0, k); sy *= 1 - 0.09 * s.zA * q; sx *= 1 + 0.07 * s.zA * q; }
      s.zt += dt;
    }
    /* 1.–3. Angriffe gewöhnlicher Gegner */
    if (a) {
      const ph = act.phase, w = Math.min(1.2, gewicht(e, d) + 0.25);
      if (ph === "act" && s.aph !== "act") s.sp = SPUR[a.k] && a.box && !a.proj ? { t: 0, k: a.k, a: a } : null;
      if (ph === "act" && s.aph !== "act" && FERN[a.k]) { s.rk = 0; stat.fern++; }
      const p = ph === "pre" ? eo(cl(act.t / Math.max(0.01, a.pre || 0.3), 0, 1)) : 0;
      if (FERN[a.k] || a.proj) {
        const wurf = FERN[a.k] === "wurf";
        if (ph === "pre") { ox -= (wurf ? 1.2 : 1.6) * p; rot -= f * (wurf ? 0.16 : 0.06) * p; sy *= 1 + 0.03 * p; }
        else if (ph === "act" || ph === "post") {
          const u = ph === "act" ? 0 : cl(act.t / Math.max(0.01, a.post || 0.3), 0, 1);
          const r = Math.exp(-s.rk * 9);
          if (wurf) { rot += f * 0.14 * r - f * 0.16 * Math.max(0, 1 - s.rk / 0.06); ox += 1.4 * r; }
          else { ox -= 2.0 * r; rot -= f * 0.05 * r; }
          s.rk += dt; if (u >= 1) s.rk = 9;
        }
      } else if (SPUR[a.k]) {
        if (ph === "pre") { ox -= 1.1 * p * w; rot -= f * 0.05 * p * w; }
        else if (ph === "act") { const q = cl(act.t / Math.max(0.05, (a.act || 0.1) + 0.03), 0, 1); sx *= 1 + 0.09 * (1 - q) * w; ox += 1.2 * Math.sin(q * PI) * w; }
        else if (ph === "post") { const q = cl(act.t / Math.max(0.01, a.post || 0.3), 0, 1); rot += f * 0.05 * Math.sin(q * PI * 2) * (1 - q) * w; }
      }
      s.aph = ph;
    } else s.aph = "";
    if (still) { rot = 0; ox = 0; oy = 0; if (sx !== 1 || sy !== 1) { sx = lp(1, sx, 0.35); sy = lp(1, sy, 0.35); } }
    setz(letzt, rot, sx, sy, ox, oy);
    return [rot, sx, sy, ox, oy];
  }
  /* ---------- 1. Wischspur (Weltkoordinaten, nach der Gestalt) ---------- */
  function spur(c, e, d, s, dt) {
    const S = s.sp; if (!S) return;
    const a = S.a, sz = e.size || 1, sw = Math.min(0.2, Math.max(0.06, (a.act || 0.1) + 0.03)), dur = sw + 0.12; /* lange Schläge (Sprung, Sturm): Spur nach höchstens 0,2 s fertig */
    S.t += dt;
    if (S.t > dur || e.dead || e.frozenT > 0) { s.sp = null; return; }
    const act = e.act;
    const box = a.box, f = e.face || 1;
    const bx = box[0] * sz, by = box[1] * sz, bw = box[2] * sz, bh = box[3] * sz;
    const cx = e.x + e.w / 2, fy = e.y + e.h;
    const reach = Math.max(bx + bw, e.w * 0.6), my = by + bh / 2;
    const swing = cl(S.t / sw, 0, 1), fade = S.t <= dur - 0.12 ? 1 : 1 - (S.t - (dur - 0.12)) / 0.12;
    const alpha = 0.92 * fade; /* W97b: kräftiger, damit der Hieb auch auf hellem Grund lesbar bleibt */ if (alpha <= 0.02) return;
    const lo = low();
    c.save(); c.translate(cx, fy); c.scale(f, 1);
    if (S.k === "stoss") {
      /* gerader Stoß: Keil vom Körper bis zum Ende des Trefferbereichs */
      const x0 = e.w * 0.2, x1 = lp(x0 + 4, reach + 3, eo(swing)), y = my, hh = Math.max(1.6, bh * 0.22);
      const tail = lp(x0, x1 - 2, cl((S.t - 0.05) / dur, 0, 1));
      c.globalAlpha = alpha * 0.55;
      if (!lo) { c.fillStyle = "#ff8a3a"; c.beginPath(); c.moveTo(tail, y - hh * 1.5); c.lineTo(x1 + 2, y); c.lineTo(tail, y + hh * 1.5); c.closePath(); c.fill(); }
      c.globalAlpha = alpha; c.fillStyle = "#fff4e0"; c.beginPath(); c.moveTo(tail, y - hh * 0.6); c.lineTo(x1 + 1, y); c.lineTo(tail, y + hh * 0.6); c.closePath(); c.fill();
    } else {
      /* Bogen um die Schulter: Schlag von oben nach vorn-unten (Kombo: jeder zweite Hieb von unten), Stampfen senkrecht */
      let gap = a.n > 1 && a.gap ? a.gap : 0, alt = 0;
      if (gap && act && act.phase === "act") alt = Math.floor(act.t / gap) % 2;
      const pcx = e.w * 0.05, pcy = Math.min(-e.h * 0.55, my - 2);
      const R = Math.max(7, Math.min(46 * sz, Math.hypot(reach - pcx, my - pcy) + 1));
      let a0 = -PI * 0.62, a1 = PI * 0.3;
      if (S.k === "senk") { a0 = -PI * 0.55; a1 = PI * 0.48; }
      if (alt) { const t0 = a0; a0 = -t0 * 0.8; a1 = -PI * 0.45; }
      const head = lp(a0, a1, eo(swing)), tail = lp(a0, head, cl(S.t / dur, 0, 1) * 0.85 + 0.1);
      const dir = a1 > a0 ? 1 : -1, thick = Math.max(2, R * 0.27);
      /* Sichel zwischen zwei Winkeln: außen voller Radius, innen um th eingerückt (Mitte am dicksten) */
      const arcCres = (r0, th, t0, t1) => {
        c.beginPath(); c.arc(pcx, pcy, r0, t0, t1, dir < 0);
        c.arc(pcx - Math.cos((t0 + t1) / 2) * th * 0.5, pcy - Math.sin((t0 + t1) / 2) * th * 0.5, r0 - th * 0.3, t1, t0, dir > 0);
        c.closePath(); c.fill();
      };
      /* verjüngt: hinten dünn und blass, vorn (an der Klinge) dick und hell */
      const m1 = lp(tail, head, 0.45), m2 = lp(tail, head, 0.75);
      if (!lo) { c.globalAlpha = alpha * 0.62; c.fillStyle = "#ff6a24"; arcCres(R + 1.4, thick * 1.35, m1, head); }
      c.fillStyle = "#fff2dc";
      if (!lo) { c.globalAlpha = alpha * 0.3; arcCres(R, thick * 0.55, tail, m1); c.globalAlpha = alpha * 0.6; arcCres(R, thick * 0.8, m1, m2); }
      c.globalAlpha = alpha; arcCres(R, thick, m2, head);
    }
    c.restore();
    stat.spurBilder++;
  }

  Z.haken.aussen("drawEnemy", "w97-regung", function (a, weiter) {
    const c = a[0], e = a[1], time = a[2];
    if (!c || !e || !e.def || typeof time !== "number" || e.dead || !an() || !c.canvas || c.canvas.id !== "cv") {
      if (e && e.dead) ES.delete(e);
      if (e && e.def && !an()) setz(letzt, 0, 1, 1, 0, 0);
      return weiter(a);
    }
    const d = e.def;
    let s, T = null;
    try {
      s = st(e);
      const dt = s.lt == null ? 0 : cl(time - s.lt, 0, 0.1); s.lt = time;
      T = e.frozenT > 0 ? null : regung(e, d, s, dt, time);
      if (!T) setz(letzt, 0, 1, 1, 0, 0);
      s.dt = dt;
    } catch (err) { if (!stat.f++) console.error("W97", err); T = null; }
    let r;
    if (T && (T[0] || T[1] !== 1 || T[2] !== 1 || T[3] || T[4])) {
      const cx = e.x + e.w / 2, fy = e.y + e.h, piv = d.fly ? -e.h * 0.5 : 0;
      c.save(); c.translate(cx + T[3] * (e.face || 1), fy + T[4] + piv); if (T[0]) c.rotate(T[0]); c.scale(T[1], T[2]); c.translate(-cx, -fy - piv);
      try { r = weiter(a); } finally { c.restore(); }
    } else r = weiter(a);
    try { if (s && s.sp) { if (s.sp.t === 0) stat.spuren++; spur(c, e, d, s, s.dt || 0); } } catch (err) { if (!stat.f++) console.error("W97", err); if (s) s.sp = null; }
    return r;
  });

  /* ---------- Schalter in „Grafik & Leistung“ (unter „Lebendige Figuren-Animation“) ---------- */
  Z.menue.haken({ wo: "graphics", k: "w97", s: "regung97", unter: ['[data-w80]', '[data-cap]'],
    text: ["Ausdrucksstarke Gegner-Animation", "Expressive enemy animation"],
    info: ["Wischspur bei Nahkampfhieben, Ausholen und Nachschwung, Spannen und Werfen, Zurückzucken je Gewicht. Ändert nur das Bild.", "Swipe trails on melee hits, wind-up and follow-through, drawing and throwing, weight-based flinch. Only changes the picture."] });

  Z.regung97 = {
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), low: low() }, stat),
    letzt: () => Object.assign({}, letzt),
    gewicht: gewicht,
    /* effekte.js: Hiebspur-Ring überspringen, wenn hier eine Wischspur läuft */
    spurVon: e => { const a = an() && e && e.act && e.act.a; return !!(a && SPUR[a.k] && a.box && !a.proj && e.def); },
    reset: () => { for (const k in stat) stat[k] = 0; setz(letzt, 0, 1, 1, 0, 0);  }
  };
})();
