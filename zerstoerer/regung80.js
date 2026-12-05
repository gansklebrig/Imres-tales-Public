/* Glut und Asche · W80 Regung: Figuren bewegen sich lebendiger und flüssiger (regung80.js)

   Bestand (nicht doppelt gebaut, siehe figuren.js): Posen-System mit Überblendung, Laufzyklus mit Fußbahn, Auf-und-Ab und
   Neigung je Tempo, Ausholen/Durchziehen/Nachschwung je Waffengewicht, Umhang mit Verlet-Physik, Gürtel-/Kapuzenpendel,
   Landefeder und schwere Landung mit Staub, Rutschen beim Richtungswechsel, Gegner mit Rückstoß-Feder, Landefeder,
   Gewicht im Lauf, Zusammenzucken beim Entdecken, Todesarten je Gestalt.
   Lücken, die die Bildfolgen gezeigt haben (Kontaktbögen unter test/w80/vergleich):
   1. Umdrehen war ein Spiegel-Sprung von einem Bild aufs nächste (Ezekiel und Gegner). Jetzt dreht sich die Figur in
      0,09–0,12 s über eine schmale Übergangspose (Breite geht durch ~30 %, leichtes Strecken) – Ezekiel zeigt in der
      ersten Hälfte noch die alte Seite, Gegner wachsen aus der schmalen Pose in die neue Richtung (keine Spiegelschrift
      an Elite-Namen). Im Angriff dreht Ezekiel sofort (Lesbarkeit des Schlags geht vor).
   2. Gegner standen im Leerlauf wie eingefroren (nur Bosse atmeten). Jetzt atmen alle Nicht-Bosse am Boden: ahnungslos
      langsam und tief, kampfbereit schneller und flacher; jeder Gegner mit eigener Phase (keine Gleichschritt-Reihen).
   3. Gefallene Gegner verschwanden nach 0,6 s (ab 0,22 s schon durchscheinend). Jetzt bleibt der Körper bis zum Ende der
      Todesbewegung voll sichtbar, sackt danach noch zusammen (Stauchen, leichtes Einsinken) und verblasst erst dann
      (gut 1 s). Rein Darstellung: die Gegnerliste und alle Zeiten bleiben unverändert (der Körper wird nach dem
      Entfernen hier weitergezeichnet). Nicht bei Bossen, Geistern, Platzern, Fliegern und sofort Verschwundenen.
   4. Mittlere Landungen (zwischen Hüpfer und schwerer Landung) hatten keinen Staub: jetzt zwei kleine Staubwölkchen.
   Spielmechanik (Trefferzonen, Zeiten, Gegnerliste) unverändert – nur Zeichnen.
   Leistung: je Figur ein paar Zahlen und höchstens eine Transformation; auf Grafikstufe 0 (Handheld) nur das Billigste
   (Umdrehen, Leichen ohne Zusammensacken, kein Atmen, kein Staub).
   Abschalten: Einstellungen → Grafik & Leistung → „Lebendige Figuren-Animation“ (Z.settings.regung80).
   „Bewegung reduzieren“ des Systems oder Bildschirmwackeln aus: kein Umdreh-Stauchen, kein Atmen, kein Zusammensacken.
   Prüfhilfe: Z.regung80.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.regung80) return;
  const PI = Math.PI, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.regung80 !== "boolean") Z.settings.regung80 = true;
  const an = () => !Z.settings || Z.settings.regung80 !== false;
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const ruhig = () => !!(mq && mq.matches) || !!(Z.settings && Z.settings.shake === 0);
  const low = () => !!(Z.gq && (Z.gq.lean || Z.gq.level === 0));
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k;
  const eo = k => 1 - (1 - k) * (1 - k), eio = k => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
  const letzt = { ezKx: 1, ezKy: 1, gKx: 1, gKy: 1 }; /* zuletzt angewandte Faktoren (Prüfhilfe) */
  const stat = { wendeEz: 0, wendeG: 0, atmen: 0, leichen: 0, leicheBilder: 0, staub: 0, f: 0 };

  /* ---------- 1./4. Ezekiel: Umdrehen und mittlere Landung ---------- */
  const PS = new WeakMap();
  function pz(P) { let s = PS.get(P); if (!s) { s = { face: P.face, tT: 9, tD: 0.1, lt: null, air: !P.onGround, vy: 0 }; PS.set(P, s); } return s; }
  Z.haken.aussen("drawPlayer", "w80-regung", function (a, weiter) {
    const c = a[0], P = a[1], time = a[2];
    if (!an() || !c || !P || typeof time !== "number") { if (P) PS.delete(P); if (P === Z.player) letzt.ezKx = letzt.ezKy = 1; return weiter(a); }
    let s, kx = 1, ky = 1;
    try {
      s = pz(P);
      const dt = s.lt == null ? 0 : cl(time - s.lt, 0, 0.1); s.lt = time;
      const busy = P.dead || P.rollT > 0 || P.climbing || P.ledge || (P.act && P.act.phase !== "post") || P.grabbed;
      if (P.face !== s.face) {
        if (!busy && !ruhig() && dt > 0) {
          if (s.tT < s.tD) s.tT = Math.max(0, s.tD - s.tT); /* Zurückdrehen mitten im Umdrehen: von der aktuellen Breite aus */
          else { s.tT = 0; s.tD = Math.abs(P.vx) > 60 ? 0.09 : 0.11; }
          stat.wendeEz++;
        } else s.tT = 9;
        s.face = P.face;
      }
      if (busy) s.tT = 9;
      if (s.tT < s.tD) {
        const u = cl(s.tT / s.tD, 0, 1);
        kx = u < 0.5 ? -lp(1, 0.3, eio(u * 2)) : lp(0.3, 1, eo((u - 0.5) * 2));
        ky = 1 + 0.045 * Math.sin(u * PI);
        s.tT += dt;
      }
      /* mittlere Landung: zwei Staubwölkchen (schwere Landungen haben ihren eigenen Staub in figuren.js) */
      if (!P.onGround) s.vy = P.vy || 0;
      else if (s.air && !P.dead && !P.climbing && s.vy > 250 && s.vy <= 430 && !low() && Z.fx && Z.fx.burst) {
        const x = P.x + P.w / 2, y = P.y + P.h - 1, col = Z.dustCol || "#8a7a70", k = (s.vy - 250) / 180;
        for (const d of [-1, 1]) Z.fx.burst(x + d * 3, y, 2 + Math.round(k * 2), { col, sp: 35 + 35 * k, ang: d > 0 ? -0.2 : PI + 0.2, spread: 0.45, life: 0.32, size: 1.8, kind: "smoke", g: -10 });
        stat.staub++;
      }
      s.air = !P.onGround;
    } catch (err) { if (!stat.f++) console.error("W80", err); kx = 1; ky = 1; }
    if (P === Z.player) { letzt.ezKx = kx; letzt.ezKy = ky; }
    if (kx === 1 && ky === 1) return weiter(a);
    const cx = P.x + P.w / 2, fy = P.y + P.h;
    c.save(); c.translate(cx, fy); c.scale(kx, ky); c.translate(-cx, -fy);
    try { return weiter(a); } finally { c.restore(); }
  });

  /* ---------- 1./2./3. Gegner: Umdrehen, Atmen, Leichen ---------- */
  const ES = new WeakMap();
  let eid = 0;
  function gz(e) { let s = ES.get(e); if (!s) { s = { face: e.face, tT: 9, lt: null, ph: (eid++ * 2.399) % (PI * 2) }; ES.set(e, s); } return s; }
  /* Todesarten mit liegen bleibendem Körper (Gestalten aus figuren.js DEATH) */
  const LEICHE = { goblin: 1, human: 1, zombie: 1, kuotoa: 1, duergar: 1, ettercap: 1, mane: 1, blight: 1, skel: 1, armor: 1, golem: 1, golemBig: 1, rat: 1, spider: 1, crab: 1, wolf: 1, wolfrider: 1, blob: 1, sac: 1 };
  const leichen = [], LK = new WeakMap();
  let echo = null; /* gerade als Leiche nachgezeichneter Gegner */
  const LEBEN = 0.6; /* gegner.js entfernt Tote nach 0,6 s */
  const HALT = 0.25, AUS = 0.8; /* danach: liegen bleiben, dann zusammensacken und verblassen */
  function leicheOk(e) { const d = e.def; return !!(d && !d.boss && !d.fly && LEICHE[d.shape] && !e.ceil); }
  Z.haken.aussen("drawEnemy", "w80-regung", function (a, weiter) {
    const c = a[0], e = a[1], time = a[2];
    if (!c || !e || !e.def || typeof time !== "number") return weiter(a);
    if (!an()) { if (e.w80a != null) e.w80a = null; letzt.gKx = letzt.gKy = 1; return weiter(a); }
    const d = e.def;
    let kx = 1, ky = 1, sx = 1;
    try {
      const s = gz(e);
      const dt = s.lt == null ? 0 : cl(time - s.lt, 0, 0.1); s.lt = time;
      if (e.dead) {
        /* 3. bis zum Entfernen voll sichtbar lassen; danach zeichnet die Leichen-Liste weiter */
        /* Merker in WeakMaps statt am Gegner (Online-Gast: Schnappschüsse löschen fremde Felder) */
        let lk = LK.get(e);
        if (lk === undefined) {
          lk = (e.deadT || 0) < 0.15 && leicheOk(e) && echo !== e; LK.set(e, lk);
          if (lk) { leichen.push({ e, lv: Z.level, t: 0 }); stat.leichen++; while (leichen.length > 14) leichen.shift(); }
        }
        if (lk && echo !== e) e.w80a = 1;
        return weiter(a);
      }
      const frozen = e.frozenT > 0;
      /* 1. Umdrehen: aus der schmalen Pose in die neue Richtung (nicht im Schlag, nicht eingefroren) */
      if (e.face !== s.face) {
        if (!frozen && !d.boss && !ruhig() && dt > 0 && !(e.act && e.act.phase === "act")) { s.tT = 0; stat.wendeG++; } else s.tT = 9;
        s.face = e.face;
      }
      if (s.tT < 0.12) { const u = cl(s.tT / 0.12, 0, 1); sx = lp(0.32, 1, eo(u)); ky = 1 + 0.05 * Math.sin(u * PI); s.tT += dt; }
      /* 2. Atmen im Stand (nicht auf Stufe 0) */
      if (!d.boss && !d.fly && !low() && !ruhig() && !frozen && e.onGround !== false && Math.abs(e.vx || 0) < 15 && !e.act && !(e.kbT > 0) && !e.disguise && !e.ceil && !(e.hidden > 0)) {
        const calm = !e.aware || e.sleep, w = calm ? 2.1 : 3.6, amp = calm ? 0.026 : 0.016;
        const b = Math.sin(time * w + s.ph);
        ky *= 1 + amp * b; kx *= 1 - amp * 0.45 * b;
        stat.atmen++;
      }
    } catch (err) { if (!stat.f++) console.error("W80", err); kx = ky = sx = 1; }
    kx *= sx;
    letzt.gKx = kx; letzt.gKy = ky;
    if (kx === 1 && ky === 1) return weiter(a);
    const cx = e.x + e.w / 2, fy = e.y + e.h;
    c.save(); c.translate(cx, fy); c.scale(kx, ky); c.translate(-cx, -fy);
    try { return weiter(a); } finally { c.restore(); }
  });

  /* Leichen nach dem Entfernen: hinter Ezekiel, vor dem Rest gezeichnet (Weltkoordinaten) */
  let lastT = null;
  function zeichneLeichen(c) {
    if (!leichen.length) return;
    const G = Z.gfx, time = G && typeof G.time === "number" ? G.time : performance.now() / 1000;
    const dt = lastT == null ? 0 : cl(time - lastT, 0, 0.1); lastT = time;
    if (!an()) { leichen.length = 0; return; }
    const cam = Z.cam, en = Z.enemies || [], sack = !low() && !ruhig();
    for (let i = leichen.length - 1; i >= 0; i--) {
      const L0 = leichen[i], e = L0.e;
      if (L0.lv !== Z.level) { leichen.splice(i, 1); continue; }
      if (en.indexOf(e) >= 0) continue; /* noch in der Liste: zeichnet das Spiel selbst */
      L0.t += dt;
      const k = cl((L0.t - HALT) / AUS, 0, 1);
      if (k >= 1) { leichen.splice(i, 1); continue; }
      if (cam && (e.x < cam.x - 60 || e.x > cam.x + cam.w + 60 || e.y < cam.y - 80 || e.y > cam.y + cam.h + 60)) continue;
      const keep = e.deadT, cx = e.x + e.w / 2, fy = e.y + e.h, q = eo(k);
      echo = e; e.deadT = LEBEN; e.w80a = 1 - k * k;
      c.save();
      if (sack) { c.translate(cx, fy + q * 1.2); c.scale(1 + 0.08 * q, 1 - 0.22 * q); c.translate(-cx, -fy); }
      try { Z.drawEnemy(c, e, time); stat.leicheBilder++; } catch (err) { if (!stat.f++) console.error("W80", err); leichen.splice(i, 1); }
      c.restore();
      e.deadT = keep; echo = null; e.w80a = null;
    }
  }
  function reg() {
    const bp0 = Z.drawBeforePlayer;
    Z.drawBeforePlayer = function (c) {
      try { zeichneLeichen(c); } catch (err) { if (!stat.f++) console.error("W80", err); }
      if (bp0) return bp0.apply(this, arguments);
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(reg, 0)); else setTimeout(reg, 0);

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w80]")) return r;
        const cap = m.querySelector("[data-cap]"), lab = cap && cap.closest("label"); if (!lab) return r;
        const el = document.createElement("label"); el.className = "schalter";
        el.innerHTML = '<input type="checkbox" data-w80="1"' + (an() ? " checked" : "") + "> " +
          L(["Lebendige Figuren-Animation", "Lively character animation"]);
        el.title = L(["Weiches Umdrehen, atmende Gegner, Gefallene sacken zusammen statt zu verschwinden, Staub bei mittleren Landungen. Ändert nur das Bild.",
          "Smooth turning, breathing enemies, the fallen slump instead of vanishing, dust on medium landings. Only changes the picture."]);
        lab.insertAdjacentElement("afterend", el);
        el.querySelector("input").onchange = ev => { Z.settings.regung80 = !!ev.target.checked; Z.saveSettings && Z.saveSettings(); if (!Z.settings.regung80) leichen.length = 0; };
      } catch (err) { console.error("W80", err); }
      return r;
    };
  }
  menue();

  Z.regung80 = {
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), leichenJetzt: leichen.length }, stat),
    letzt: () => Object.assign({}, letzt),
    leichen: () => leichen.map(x => ({ id: x.e.def && x.e.def.id, t: +x.t.toFixed(3) })),
    reset: () => { leichen.length = 0; for (const k in stat) stat[k] = 0; }
  };
})();
