/* W88 Gefahr: Gefahren lesbar machen – eine einheitliche, lernbare Gefahrensprache, NUR Darstellung (Schaden, Trefferzonen,
   Zeiten und KI-Abläufe bleiben unverändert).
   Gezeichnet NACH dem Licht (Z.drawAfterLight, ganz innen nach allen Nach-Licht-Schichten der Welt): Dunkelheit, Sichtnebel,
   Farbstimmung, Glanz-Leuchten (glanz75), Glutflocken und Funken können Gefahren nicht mehr verschlucken.
   Sprache (überall gleich, kein Blau):
     – Feindliche Geschosse: dunkler Hof (dämpft Glanz/Flocken/Funken in Geschossnähe), dunkle Kontur + grell rotoranger Rand,
       heller Kern, kurze Spur gegen die Flugrichtung. Längliche Geschosse (Pfeil, Bolzen, Nadel, Feder, Dolch) als Strich in
       Flugrichtung mit glühender Spitze; dunkle Brocken (Stein, Bombe) bekommen einen hellen Rand.
     – Vorwarnungen (Bodenmarken der Gegner, Boss-Telegraphe, Fallen kurz vor dem Auslösen): scharfe Bodenklammer ⌐¬ mit dunkler
       Unterlage, Rotorange → Weiß, je näher der Einschlag desto heller und schneller pulsierend; hohe Säulen mit Seitenkanten.
     – Wirkende Bodenflächen: gestrichelte Oberkante mit dunkler Unterlage zeigt die genaue Breite (Feuer, Lava und Odem
       leuchten selbst – dort nur in Stufe „stark“ und mit Farbsehhilfe).
     – Gegner holen aus: Waffen-Aufblitzen (Stern) am Trefferbereich, wächst während des Ausholens, wird kurz vor dem Schlag weiß.
     – Dauernde Klingen (Pendel, Säge): dunkle Kontur + roter Rand um die Klinge.
   Einstellung: Einstellungen → „Gefahren hervorheben“: aus / an (Standard) / stark (Barrierefreiheit: dickere Konturen,
   pulsierende Ränder, größere Marken). Z.settings.gefahr88 = 0 | 1 | 2.
   Leistung: nur Linien, Kreise, Rechtecke (keine Filter, keine Verläufe, kein Schatten-Weichzeichner), nur was im Bild ist,
   höchstens 80 Geschosse; auf Handheld (lean) ohne Spur und ohne Pulsring. „Bewegung reduzieren“: kein Pulsieren.
   Prüfhilfe: Z.gefahr88.stand(), Z.gefahr88.stufe(). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.gfx || Z.gefahr88) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.gefahr88 !== "number") Z.settings.gefahr88 = 1;
  const stufe = () => { const v = Z.settings ? Z.settings.gefahr88 : 1; return v === 0 || v === 2 ? v : 1; };
  /* „Bewegung reduzieren“: einmal abfragen und Änderungen mithören (matchMedia je Aufruf wäre zu teuer) */
  let ruhigMQ = null; try { ruhigMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (_) {}
  const reduziert = () => !!(ruhigMQ && ruhigMQ.matches);
  const lean = Z.U.schlank;
  const TAU = Math.PI * 2;
  /* Farben der Gefahrensprache */
  let DUNKEL = "#1a0805", ROT = "#ff4a1e", ORANGE = "#ff8a2a", WEISS = "#fff4e2"; // W103: veränderlich – farbe103.js stellt sie je „Farbsehschwäche“ um
  const ZEITEN = new Float32Array(31).fill(-1);
  const median = () => { const a = Array.prototype.filter.call(ZEITEN, v => v >= 0).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  const st = { bilder: 0, ms: 0, letzt: 0, geschosse: 0, marken: 0, ausholen: 0, flaechen: 0, klingen: 0, aus: "" };

  /* Länglich (Strich in Flugrichtung) und Länge in Weltpixeln */
  const STRICH = { e_pfeil: 11, e_bolzen: 9, e_nadel: 7, e_feder: 9, e_dolch: 6, bolzen: 18 };
  /* dunkle Geschosse: heller Rand statt nur roter */
  const DUNKELKERN = { e_stein: 1, e_bombe: 1, e_feder: 1, e_zahn: 0 };
  /* große Wellen sind schon flächig und hell – nur eine dünne dunkle Kante */
  const WELLE = { e_schall: 1, e_welle: 1 };

  /* Gemalte Geschosse und Flammen (gefahrenbild.js) sprechen für sich – dann stehen sie selbst über dem Licht statt Zeichen.
     Zeichen kommen dazu mit „stark“, „Gefahren-Formen“ oder einer Farbsehhilfe. */
  const gemaltGenug = () => stufe() === 1 && !!Z.gefahrMalen && !(Z.farbe103 && (Z.farbe103.formen() || Z.farbe103.wahl()));
  const LEUCHTET = { fire: 1, lava: 1, column: 1, strike: 1, breath: 1 }; /* brennt von selbst: gehört nicht unter die Dunkelheit */
  let K = null; /* Werte der aktuellen Stufe */
  function werte(s, lo) {
    const stark = s === 2;
    return { dk: stark ? 2.6 : 1.8, hk: stark ? 1.3 : 0.9, hof: stark ? 0.46 : 0.34, spur: !lo, puls: stark && !lo && !reduziert(), stark: stark,
      marke: stark ? 1.35 : 1, lo: lo };
  }
  const sicht = (cam, x, y, m) => x > cam.x - m && x < cam.x + cam.w + m && y > cam.y - m && y < cam.y + cam.h + m;
  const zeit = () => (Z.gfx && Z.gfx.time) || 0;

  /* ---------- Bausteine ---------- */
  /* dunkler Hof: Ring AUSSERHALB des Geschosses (dämpft Glanz, Flocken und Funken ringsum, das Geschoss selbst bleibt hell) */
  function hof(c, x, y, r) { c.globalAlpha = K.hof; c.strokeStyle = "#000"; c.lineWidth = K.hofB; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  function hofStrich(c, x0, y0, x1, y1) { c.globalAlpha = K.hof; c.strokeStyle = "#000"; c.lineWidth = K.hofB + 2.5; c.lineCap = "round"; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  function ring(c, x, y, r, rand) {
    c.globalAlpha = 0.85; c.strokeStyle = DUNKEL; c.lineWidth = K.dk; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.globalAlpha = 1; c.strokeStyle = rand || ROT; c.lineWidth = K.hk; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  }
  function pulsRing(c, x, y, r, t) {
    if (!K.puls) return;
    const u = (t * 2.2) % 1; c.globalAlpha = 0.55 * (1 - u); c.strokeStyle = ORANGE; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r + 2 + u * 6, 0, TAU); c.stroke();
  }
  /* Bodenklammer ⌐¬ über die Breite w, k = 0…1 (Nähe des Auslösens) */
  function klammer(c, x, y, w, k, t, hoch) {
    const x0 = x - w / 2, x1 = x + w / 2, m = K.marke, hh = (hoch || 6) * m;
    const pl = reduziert() ? 1 : 0.5 + 0.5 * Math.sin(t * (12 + k * 22));
    const a = Math.min(1, Math.max(K.aMin || 0, 0.45 + 0.4 * k + 0.15 * pl)); // W103: Mindestdeckkraft je Palette
    const col = k > 0.8 ? WEISS : k > 0.45 ? ORANGE : ROT;
    c.lineCap = "butt"; c.lineJoin = "miter";
    for (let L2 = 0; L2 < 2; L2++) {
      c.globalAlpha = L2 ? a : a * 0.85; c.strokeStyle = L2 ? col : DUNKEL; c.lineWidth = L2 ? K.hk + 0.3 : K.dk + 0.6;
      c.beginPath(); c.moveTo(x0, y - hh); c.lineTo(x0, y - 0.6); c.lineTo(x0 + Math.min(w * 0.3, 8 * m), y - 0.6);
      c.moveTo(x1, y - hh); c.lineTo(x1, y - 0.6); c.lineTo(x1 - Math.min(w * 0.3, 8 * m), y - 0.6); c.stroke();
    }
    /* dünne Mittellinie: die ganze Breite */
    c.globalAlpha = a * 0.7; c.strokeStyle = col; c.lineWidth = Math.max(0.7, K.px); c.beginPath(); c.moveTo(x0, y - 0.6); c.lineTo(x1, y - 0.6); c.stroke();
    if (K.puls && k > 0.1) { c.globalAlpha = 0.35 * pl; c.fillStyle = ORANGE; c.fillRect(x0, y - 2.5 * m, w, 2 * m); }
    st.marken++;
  }
  /* hohe Säule: Seitenkanten mit dunkler Unterlage */
  function kanten(c, x, y, w, hgt, k) {
    const x0 = x - w / 2, x1 = x + w / 2, a = Math.max(K.aMin || 0, 0.35 + 0.5 * k); // W103
    for (let L2 = 0; L2 < 2; L2++) {
      c.globalAlpha = a * (L2 ? 1 : 0.7); c.strokeStyle = L2 ? (k > 0.8 ? WEISS : ROT) : DUNKEL; c.lineWidth = L2 ? K.hk : K.dk;
      c.beginPath(); c.moveTo(x0, y - hgt); c.lineTo(x0, y); c.moveTo(x1, y - hgt); c.lineTo(x1, y); c.stroke();
    }
  }
  /* gestrichelte Oberkante einer wirkenden Bodenfläche */
  function flaeche(c, x0, x1, y, col, t) {
    if (x1 - x0 < 2) return;
    c.lineCap = "butt";
    c.globalAlpha = 0.6; c.strokeStyle = DUNKEL; c.lineWidth = K.dk; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
    if (K.form) Z.farbe103.zickzack(c, x0, x1, y, col || ORANGE, DUNKEL, K, t, reduziert()); else { // W103: Zackenkante statt Strichellinie (Formen-Kanal)
    c.globalAlpha = 0.9; c.strokeStyle = col || ORANGE; c.lineWidth = K.hk; if (c.setLineDash) { c.setLineDash([3, 2]); c.lineDashOffset = reduziert() ? 0 : -(t * 8) % 5; }
    c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); if (c.setLineDash) { c.setLineDash([]); c.lineDashOffset = 0; } } // W103
    /* Endmarken */
    c.globalAlpha = 0.9; c.fillStyle = col || ORANGE; c.fillRect(x0 - 0.6, y - 3, 1.2, 3); c.fillRect(x1 - 0.6, y - 3, 1.2, 3);
    st.flaechen++;
  }
  /* Aufblitzen (vierzackiger Stern) mit dunkler Kontur */
  function stern(c, x, y, r, col, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    const pfad = () => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + Math.PI / 4) * r * 0.28, Math.sin(a + Math.PI / 4) * r * 0.28); } c.closePath(); };
    pfad(); c.globalAlpha = 0.85; c.strokeStyle = DUNKEL; c.lineWidth = K.dk * 0.8; c.lineJoin = "round"; c.stroke();
    c.globalAlpha = 1; c.fillStyle = col; c.fill();
    c.restore();
  }

  // W96: Bildchen – im Getümmel (64 ausholende Gegner, 30 Geschosse) kostete die Gefahrensprache auf Handheld ~8 ms je Bild
  // (4-fach gedrosselt), fast nur Rasterzeit vieler kleiner Einzelstriche mit save/rotate je Stern. Ausholsterne und runde
  // Geschosse (Hof + Kontur + Farbring + Kern) werden jetzt einmal je Farbe/Größe/Drehstufe in ein kleines Bildchen in
  // Bildschirmauflösung gemalt und danach nur noch gesetzt (ein drawImage statt 2–4 Striche). Größe auf ½ (Sterne) bzw. ¼ Weltpixel (Ringe),
  // Sterndrehung auf 1/24 Viertelkreis gerundet – nicht sichtbar. (Ein gemeinsamer Pfad für alle war in der
  // Software-Darstellung langsamer: große Maske.) Schalter gemeinsam mit „Schneller zeichnen“ (Z.settings.schnell78),
  // Prüf-Schalter Z.gfx.off.g96bild.
  const B96 = { m: new Map(), sig: "", an: false, n: 0 };
  /* W110: Obergrenze knapp über dem gemessenen Bedarf (langes Getümmel: ≈ 360 Bildchen), Leinwände beim Verwerfen freigeben */
  const B96MAX = () => 480;
  function b96leeren() { B96.m.forEach(b => { if (b && b.cv) b.cv.width = b.cv.height = 0; }); B96.m.clear(); }
  (Z._cachesNeu = Z._cachesNeu || []).push(b96leeren); /* W110: wie die anderen Zwischenspeicher bei Kontextverlust neu (W22 Geist) */
  const bildAn = () => !!(!(Z.settings && Z.settings.schnell78 === false) && !(Z.gfx && Z.gfx.off && Z.gfx.off.g96bild));
  function bild96(c, key, R, x, y, malen) {
    const S = Math.max(0.2, (Z.gfx && Z.gfx.scale) || 1), sig = S + "|" + K.dk + "|" + K.hk + "|" + K.hofB + "|" + K.hof + "|" + (K.f103 ? K.f103.id + K.form : ""); // W103: Palette/Formen
    if (sig !== B96.sig) { b96leeren(); B96.sig = sig; }
    let b = B96.m.get(key);
    if (b) { B96.m.delete(key); B96.m.set(key, b); } /* W110: zuletzt benutzt ans Ende (Map-Reihenfolge = Alter) */
    else {
      /* W110: feste Obergrenze, das am längsten Ungenutzte geht – vorher sammelten sich bis zu 1500 Leinwände
         (je Farbe × Größe × 24 Drehstufen, ≈ 16 MB) und flogen dann alle auf einmal raus */
      while (B96.m.size >= B96MAX()) { const k0 = B96.m.keys().next().value, b0 = B96.m.get(k0); B96.m.delete(k0); if (b0 && b0.cv) b0.cv.width = b0.cv.height = 0; }
      const h = Math.ceil((R + 2) * S), cv = document.createElement("canvas"); cv.width = cv.height = h * 2;
      const g = cv.getContext("2d"); g.setTransform(S, 0, 0, S, h, h); malen(g);
      b = { cv: cv, w: h * 2 / S, h: h / S }; B96.m.set(key, b); B96.n++;
    }
    const k = S; /* auf ganze Bildpunkte gesetzt: bleibt scharf (ungerundet verwischt das Bildchen auf Handheld) */
    c.globalAlpha = 1; c.drawImage(b.cv, Math.round(x * k) / k - b.h, Math.round(y * k) / k - b.h, b.w, b.w);
  }
  function stern96(c, x, y, r, col, rot) {
    const rq = Math.max(1, Math.round(r * 2) / 2), Q = Math.PI / 2, a = (((rot || 0) % Q) + Q) % Q, aq = Math.round(a / Q * 24) % 24;
    bild96(c, "s|" + col + "|" + rq + "|" + aq, rq + K.dk, x, y, g => stern(g, 0, 0, rq, col, aq * Q / 24));
  }
  function rund96(c, x, y, kind, r) {
    const R = Math.max(r + 2.2, K.rmin), Rq = Math.round(R * 4) / 4, rk = Math.round(Math.max(0.9, r * 0.35) * 4) / 4, dkr = DUNKELKERN[kind] ? 1 : 0;
    bild96(c, "g|" + dkr + "|" + Rq + "|" + rk, Rq + 3.2 + K.hofB, x, y, g => {
      hof(g, 0, 0, Rq + 3.2); ring(g, 0, 0, Rq, dkr ? WEISS : ROT);
      if (K.form) Z.farbe103.zacken(g, 0, 0, Rq, dkr ? WEISS : ROT, DUNKEL, K); // W103: gezackter Kranz
      if (dkr) { g.globalAlpha = 0.9; g.strokeStyle = ROT; g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, Rq - K.hk, 0, TAU); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = WEISS; g.beginPath(); g.arc(0, 0, rk, 0, TAU); g.fill();
    });
  }

  /* ---------- Geschosse ---------- */
  function geschoss(c, x, y, vx, vy, kind, r, t) {
    const sp = Math.hypot(vx, vy), dx = sp > 1 ? vx / sp : 1, dy = sp > 1 ? vy / sp : 0;
    const len = STRICH[kind];
    if (len) {
      const tx = x - dx * len, ty = y - dy * len;
      hofStrich(c, tx, ty, x + dx * 2, y + dy * 2);
      if (K.spur && sp > 60) { const sl = Math.min(22, sp * 0.05); c.globalAlpha = 0.45; c.strokeStyle = ORANGE; c.lineWidth = K.hk; c.lineCap = "round"; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx - dx * sl, ty - dy * sl); c.stroke(); }
      c.lineCap = "round";
      c.globalAlpha = 0.9; c.strokeStyle = DUNKEL; c.lineWidth = K.dk + 1.2; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x + dx * 2, y + dy * 2); c.stroke();
      c.globalAlpha = 1; c.strokeStyle = WEISS; c.lineWidth = K.hk; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke();
      c.fillStyle = ROT; c.beginPath(); c.arc(x, y, 1.3 + K.hk * 0.6, 0, TAU); c.fill();
      if (K.form) Z.farbe103.spitze(c, x + dx * 1.5, y + dy * 1.5, dx, dy, ROT, DUNKEL, K); // W103: breite Spitze
      if (K.puls) pulsRing(c, x, y, 2, t);
      return;
    }
    if (WELLE[kind]) { hof(c, x, y, r + 5); return; }
    const R = Math.max(r + 2.2, K.rmin);
    if (B96.an) { // W96: Hof, Kontur, Farbring und Kern als ein Bildchen, Spur darüber
      rund96(c, x, y, kind, r);
      if (K.spur && sp > 60) { const sl = Math.min(16, sp * 0.045); c.globalAlpha = 0.4; c.strokeStyle = ORANGE; c.lineWidth = Math.max(1, r * 0.9); c.lineCap = "round"; c.beginPath(); c.moveTo(x - dx * R, y - dy * R); c.lineTo(x - dx * (R + sl), y - dy * (R + sl)); c.stroke(); }
      pulsRing(c, x, y, R, t); return;
    }
    hof(c, x, y, R + 3.2);
    if (K.spur && sp > 60) { const sl = Math.min(16, sp * 0.045); c.globalAlpha = 0.4; c.strokeStyle = ORANGE; c.lineWidth = Math.max(1, r * 0.9); c.lineCap = "round"; c.beginPath(); c.moveTo(x - dx * R, y - dy * R); c.lineTo(x - dx * (R + sl), y - dy * (R + sl)); c.stroke(); }
    ring(c, x, y, R, DUNKELKERN[kind] ? WEISS : ROT);
    if (K.form) Z.farbe103.zacken(c, x, y, R, DUNKELKERN[kind] ? WEISS : ROT, DUNKEL, K); // W103
    if (DUNKELKERN[kind]) { c.globalAlpha = 0.9; c.strokeStyle = ROT; c.lineWidth = 0.7; c.beginPath(); c.arc(x, y, R - K.hk, 0, TAU); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = WEISS; c.beginPath(); c.arc(x, y, Math.max(0.9, r * 0.35), 0, TAU); c.fill();
    pulsRing(c, x, y, R, t);
  }
  /* Stufe „an“: das gemalte Geschoss selbst (gefahrenbild.js) noch einmal über dem Licht, dahinter der dunkle Hof –
     Ringe und Kerne braucht nur, was kein eigenes Bild hat, und die Stufe „stark“ */
  function gemalt(c, p, r, t) {
    if (!K.bild || !Z.geschossMalen) return false;
    const sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, len = STRICH[p.kind];
    if (WELLE[p.kind]) { /* breit und hell genug */ } else if (len) hofStrich(c, p.x - p.vx / sp * len, p.y - p.vy / sp * len, p.x + p.vx / sp * 3, p.y + p.vy / sp * 3); else hof(c, p.x, p.y, Math.max(r + 2.2, K.rmin) + 3.2);
    c.globalAlpha = 1; c.save(); c.translate(p.x, p.y); let ok = false; try { ok = Z.geschossMalen(c, p, t); } finally { c.restore(); }
    return ok;
  }
  function geschosse(c, cam, t) {
    let n = 0;
    B96.an = bildAn(); // W96
    for (const p of Z.projs || []) {
      if (p.owner !== "e" || p.dead || n >= 80) continue;
      if (!sicht(cam, p.x, p.y, 30)) continue;
      const k = p.k || {}; if (k.trap) continue;
      if (!gemalt(c, p, k.r || p.r || 3, t)) geschoss(c, p.x, p.y, p.vx || 0, p.vy || 0, p.kind, k.r || p.r || 3, t);
      n++;
    }
    const F = Z.fallenTeile;
    if (F) {
      for (const s of F.shots || []) { if (n >= 80 || !sicht(cam, s.x, s.y, 30)) continue; geschoss(c, s.x, s.y, s.vx || 0, s.vy || 0, s.k === "bolzen" ? "bolzen" : "lava", 2.6, t); n++; }
      for (const m of F.minis || []) { if (n >= 80 || !sicht(cam, m.x, m.y, 20)) continue; if (m.k === "spinnling") { hof(c, m.x, m.y - 1.5, 5); ring(c, m.x, m.y - 1.5, 3); } else if (m.dmg) { hof(c, m.x, m.y, 4); ring(c, m.x, m.y, 2.2, WEISS); } n++; }
      for (const w of F.waves || []) { if (!sicht(cam, w.x, w.y, w.r + 20)) continue; c.globalAlpha = 0.5 * (1 - w.t / w.life); c.strokeStyle = DUNKEL; c.lineWidth = K.dk + 1; c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke(); c.globalAlpha = 0.9 * (1 - w.t / w.life); c.strokeStyle = ORANGE; c.lineWidth = K.hk; c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke(); }
    }
    st.geschosse = n;
  }

  function bossMarken(c, cam, t) {
    /* Boss-Telegraphe (bossphasen.js) */
    for (const b of Z.bossTeleList || []) {
      const k = Math.max(0, Math.min(1, b.t / (b.dur || 0.8)));
      if (b.k === "floor") { if (sicht(cam, b.x, b.y, b.w / 2 + 20)) klammer(c, b.x, b.y, b.w, k, t, 10); }
      else if (b.k === "band") { const w = b.x1 - b.x0; klammer(c, b.x0 + w / 2, b.y, w, k, t, Math.min(b.h || 20, 30)); c.globalAlpha = 0.4 + 0.4 * k; c.strokeStyle = DUNKEL; c.lineWidth = K.dk; c.beginPath(); c.moveTo(b.x0, b.y - b.h); c.lineTo(b.x1, b.y - b.h); c.stroke(); c.strokeStyle = k > 0.8 ? WEISS : ROT; c.lineWidth = K.hk; c.beginPath(); c.moveTo(b.x0, b.y - b.h); c.lineTo(b.x1, b.y - b.h); c.stroke(); }
      else if (b.k === "ring") { c.globalAlpha = Math.max(K.aMin || 0, 0.5 + 0.4 * k); /* W103 */ c.strokeStyle = DUNKEL; c.lineWidth = K.dk + 0.6; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke(); c.strokeStyle = k > 0.8 ? WEISS : ROT; c.lineWidth = K.hk + 0.3; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke(); st.marken++; }
    }
  }
  /* ---------- Bodeneffekte und Vorwarnungen ---------- */
  function bodeneffekte(c, cam, t) {
    for (const h of Z.hazards || []) {
      if (K.bild && LEUCHTET[h.kind] && h.t >= (h.warn || 0)) {
        if (h.owner !== "p") st.flaechen++;
        if (sicht(cam, h.x, h.y, (h.w || 0) + 60) || h.kind === "strike" || h.kind === "column") { const at = h.t - (h.warn || 0); c.save(); try { Z.gefahrMalen(c, h, at, Z.U.clamp((h.life - at) / 0.4, 0, 1), t); } finally { c.restore(); } }
        continue;
      }
      if (h.owner === "p") continue;
      if (!sicht(cam, h.x, h.y, (h.w || 0) / 2 + 40) && !(h.kind === "strike" || h.kind === "column")) continue;
      const w = h.w || 0;
      if (h.warn && h.t < h.warn) {
        const k = Math.max(0, Math.min(1, h.t / h.warn));
        klammer(c, h.x, h.y, w, k, t, 8);
        if (h.kind === "strike" || h.kind === "column") kanten(c, h.x, h.y, w, Math.min(h.hgt || 400, 260), k);
        continue;
      }
      const at = h.t - (h.warn || 0);
      switch (h.kind) {
        case "fire": case "lava": flaeche(c, h.x - w / 2, h.x + w / 2, h.y - 0.8, ORANGE, t); break;
        case "poisonpool": flaeche(c, h.x - w / 2, h.x + w / 2, h.y - 0.8, K.f103 ? K.f103.gift : "#c8e040", t); break; // W103
        case "poisoncloud": flaeche(c, h.x - w / 2, h.x + w / 2, h.y - 0.8, K.f103 ? K.f103.gift : "#c8e040", t); break; // W103
        case "breath": { const x0 = h.dir > 0 ? h.x : h.x - w; flaeche(c, x0, x0 + w, h.y + 14, ORANGE, t); break; }
        case "column": if (at < h.life) kanten(c, h.x, h.y, w, Math.min(h.hgt || 200, 260), 0.6); break;
        default: break;
      }
    }
    bossMarken(c, cam, t);
  }

  /* ---------- Bodenlauf (Blitzlauf, Riss, Demogorgons Welle): das Warnband (bossphasen floorSweep) endet, BEVOR die Welle
     über die ganze Strecke gelaufen ist (Abschnitte folgen im Abstand gap nach). Damit die noch nicht getroffene Strecke
     markiert bleibt, wird sie nach Ablauf des Bandes weiter gezeigt – vom Wellenkopf bis zum Ende, bis die Welle ankommt
     (höchstens 1,6 s). Nur Darstellung: Zeiten und Treffer bleiben, wie sie sind. ---------- */
  let baenderAlt = [], nachLv = null;
  const NACH = [];
  function nachlauf(c, cam, t) {
    const L2 = Z.bossTeleList || [], jetzt = zeit();
    if (nachLv !== Z.level) { nachLv = Z.level; NACH.length = 0; baenderAlt = []; }
    /* verschwundene Laufbänder (mit Pfeil = floorSweep) übernehmen */
    for (const b of baenderAlt) if (L2.indexOf(b) < 0 && b.k === "band" && b.arrow && b.t >= (b.dur || 0) - 0.1) NACH.push({ x0: b.x0, x1: b.x1, y: b.y, h: b.h || 16, dir: b.arrow > 0 ? 1 : -1, kopf: b.arrow > 0 ? b.x0 : b.x1, bis: jetzt + 1.6 });
    baenderAlt = L2.filter(b => b.k === "band" && b.arrow);
    for (let i = NACH.length - 1; i >= 0; i--) {
      const n = NACH[i];
      for (const h of Z.hazards || []) if (h.kind === "zone" && h.owner !== "p" && h.x >= n.x0 - 4 && h.x <= n.x1 + 4 && Math.abs(h.y - n.y) < 40 && h.t < 0.35) { const v = h.x + n.dir * (h.w || 20) / 2; if (n.dir > 0 ? v > n.kopf : v < n.kopf) { n.kopf = v; n.y = h.y; } }
      const rest = n.dir > 0 ? n.x1 - n.kopf : n.kopf - n.x0;
      if (rest < 6 || jetzt > n.bis || jetzt < n.bis - 5) { NACH.splice(i, 1); continue; }
      const a = n.dir > 0 ? n.kopf : n.x0, b = n.dir > 0 ? n.x1 : n.kopf;
      if (!sicht(cam, (a + b) / 2, n.y, (b - a) / 2 + 20)) continue;
      klammer(c, (a + b) / 2, n.y, b - a, 1, t, Math.min(n.h, 24));
      c.globalAlpha = 0.18; c.fillStyle = ROT; c.fillRect(a, n.y - n.h, b - a, n.h);
    }
  }

  /* ---------- Gegner holen aus ---------- */
  const FERN = { shoot: 1, lob: 1, web: 1, volley: 1 };
  /* Angriffe ohne Trefferkasten, die trotzdem treffen: Stern vorn am Körper */
  const VORN = { spray: 1, charge: 1, lunge: 1, leap: 1, dive: 1, slam: 1, beam: 1, grab: 1, pull: 1, explode: 1, gust: 1, flare: 1, spores: 1 };
  function ausholen(c, cam, t) {
    let n = 0;
    B96.an = bildAn(); // W96
    for (const e of Z.enemies || []) {
      const ac = e.act; if (!ac || ac.phase !== "pre" || e.dead || !ac.a || e.hidden > 0 || e.disguise) continue;
      if (!sicht(cam, e.x + e.w / 2, e.y + e.h / 2, 40)) continue;
      const a = ac.a, pre = Math.max(0.01, a.pre || 0.3), u = Math.max(0, Math.min(1, ac.t / pre)), cx = e.x + e.w / 2, f = e.face || 1;
      let gx, gy;
      if (a.box) { const sz = e.size || 1, bx = a.box[0] * sz, by = a.box[1] * sz, bw = a.box[2] * sz, bh = a.box[3] * sz; const hx = f > 0 ? cx + bx : cx - bx - bw; gx = f > 0 ? hx + bw * 0.6 : hx + bw * 0.4; gy = e.y + e.h + by + bh * 0.25; }
      else if (FERN[a.k] || VORN[a.k]) { gx = cx + f * e.w * 0.45; gy = e.y + e.h * (FERN[a.k] ? 0.35 : 0.45); }
      else continue;
      const spaet = (pre - ac.t) < 0.2 / Math.max(0.5, ac.pf || 1);
      const r = (2.5 + 4.5 * u) * K.marke * (e.def && e.def.boss ? 1.5 : 1);
      if (B96.an) stern96(c, gx, gy, r, spaet ? WEISS : u > 0.5 ? ORANGE : ROT, reduziert() ? 0 : t * 3); // W96: als Bildchen
      else stern(c, gx, gy, r, spaet ? WEISS : u > 0.5 ? ORANGE : ROT, reduziert() ? 0 : t * 3);
      if (K.stark && a.box) { const sz = e.size || 1, bx = a.box[0] * sz, bw = a.box[2] * sz; const hx = f > 0 ? cx + bx : cx - bx - bw; klammer(c, hx + bw / 2, e.y + e.h, bw, u, t, 5); }
      n++;
    }
    st.ausholen = n;
  }

  /* ---------- Fallen ---------- */
  const WARNST = { warn: 1, shake: 1, zittert: 1, reisst: 1, zeichen: 1, knarr: 1, pocht: 1, raise: 1 };
  const bodenUnter = (tr, x, y0) => { if (tr._g88 == null || tr._g88x !== x) { let g = null; try { g = Z.groundY(x, y0); } catch (_) {} tr._g88 = g == null ? y0 : g; tr._g88x = x; } return tr._g88; };
  function fallen(c, cam, t) {
    let n = 0;
    for (const tr of Z.traps || []) {
      const x = tr.x != null ? tr.x : tr.ax, y = tr.y != null && tr.y > 0 ? tr.y : tr.ay;
      if (x == null || !sicht(cam, x, y || 0, 260)) continue;
      switch (tr.k) {
        case "stachel": if (tr.up > 0.05) { klammer(c, tr.x, tr.y, 16, tr.up > 0.8 ? 1 : 0.35 + tr.up, t, 6); n++; } break;
        case "flamme": if (tr.state === "warn") { klammer(c, tr.x, tr.y, 16, 0.5, t, 8); n++; } else if (tr.state === "fire") { kanten(c, tr.x, tr.y, 14, 58, 0.7); n++; } break;
        case "stein": {
          if (tr.st === "shake") { const g = bodenUnter(tr, tr.x, tr.ay + 10); klammer(c, tr.x, g, 16, Math.min(1, tr.t / 0.42), t, 8); hof(c, tr.x, tr.ay + 6, 8); ring(c, tr.x, tr.ay + 6, 6); n++; }
          else if (tr.st === "fall") { const g = bodenUnter(tr, tr.x, tr.ay + 10); klammer(c, tr.x, g, 16, 1, t, 8); hof(c, tr.x, tr.y + 2, 10); ring(c, tr.x, tr.y + 2, 8, WEISS); n++; }
          break;
        }
        case "pfeil": if (tr.warn) { stern(c, tr.x + tr.dir * 3, tr.y, 4 * K.marke, ORANGE, 0); n++; } break;
        case "saege": ring(c, tr.x, tr.y, 10.5); n++; break;
        case "pendel": if (tr.bx != null) { ring(c, tr.bx, tr.by, 11.5); n++; } break;
        default: break;
      }
    }
    /* Gebietsfallen (fallen.js): Warnzustand → Klammer am Boden unter der Falle */
    for (const tr of Z.fallen || []) {
      try {
        let warnt = WARNST[tr.st] || tr.warn > 0;
        if (!warnt) continue;
        let x = tr.tx != null && tr.st === "zeichen" ? tr.tx : tr.x, y;
        if (tr.st === "zeichen" && tr.gy != null) y = tr.gy;
        else if (tr.fy != null && tr.ay != null) y = tr.fy;
        else y = tr.y != null ? tr.y : tr.ly;
        if (x == null || y == null || !sicht(cam, x, y, 80)) continue;
        if (tr.wx != null && tr.dir && tr.ly != null) { const r = Math.min(tr.range || 60, 140); klammer(c, tr.wx + tr.dir * r / 2, tr.y != null ? tr.y : tr.ly + 4, r, typeof tr.warn === "number" ? tr.warn : 0.6, t, 8); }
        else klammer(c, x, y, 26, Math.min(1, (tr.t || 0) / 0.6), t, 8);
        n++;
      } catch (_) {}
    }
    st.klingen = n;
  }

  /* ---------- Hauptschritt ---------- */
  function zeichnen(c, cam) {
    const s = stufe(); if (!s) { st.aus = "aus"; return; }
    if (!c || !cam || !Z.level || !Z.gfx) return;
    const t0 = performance.now(), t = zeit();
    K = werte(s, lean());
    const G = Z.gfx, S = G.scale || 1, FX = Z.fx || {};
    /* Mindeststärken in Bildpunkten der Zeichenfläche: kleines Bild (Handy hoch, Handheld mit 0,6-facher Auflösung) bekommt
       sonst Haarlinien, die beim Hochskalieren verschwimmen */
    const px = 1 / Math.max(0.2, S); K.px = px;
    K.dk = Math.max(K.dk, (K.stark ? 3 : 2.3) * px); K.hk = Math.max(K.hk, (K.stark ? 1.8 : 1.3) * px); K.rmin = 4.5 * px; K.hofB = Math.max(4.5, 4 * px);
    // W103: Farben und Formen-Kanal aus farbe103.js (Farbsehschwäche: andere Palette, dickere Kontur, dunklerer Hof)
    const F103 = Z.farbe103 ? Z.farbe103.farben() : null;
    if (F103) { DUNKEL = F103.dunkel; ROT = F103.rot; ORANGE = F103.orange; WEISS = F103.weiss; K.f103 = F103; K.form = Z.farbe103.formen(); K.dk += F103.dk; K.hof = Math.min(0.7, K.hof + F103.hof); K.aMin = F103.aMin; }
    K.bild = gemaltGenug();
    const ox = Math.round((-cam.x + (FX.shakeX || 0)) * S) / S, oy = Math.round((-cam.y + (FX.shakeY || 0)) * S) / S;
    c.save();
    try {
      c.setTransform(S, 0, 0, S, ox * S, oy * S);
      c.globalCompositeOperation = "source-over"; c.shadowBlur = 0; if (c.filter !== undefined && c.filter !== "none") c.filter = "none";
      st.marken = 0; st.flaechen = 0;
      bodeneffekte(c, cam, t);
      nachlauf(c, cam, t);
      fallen(c, cam, t);
      ausholen(c, cam, t);
      geschosse(c, cam, t);
    } catch (e) { if (Z.diag && Z.diag.caught) Z.diag.caught("gefahr88", e); else console.error("gefahr88", e); }
    c.restore();
    st.aus = ""; st.bilder++; st.letzt = performance.now() - t0; st.ms += st.letzt; ZEITEN[st.bilder % ZEITEN.length] = st.letzt;
  }
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function") return setTimeout(anbringen, 50);
    Z.haken.nach("drawAfterLight", "gefahr88", function (r, a) { zeichnen(a[0], a[1] || Z.cam); });
  }
  /* nach allen Modulen anbringen (wie glanz75): liegt damit innerhalb der früher angemeldeten Schichten, aber nach allen
     alten Nach-Licht-Zeichnern (Nebel, Wetter, Flackern, Glanz-Flocken) */
  if (document.readyState === "complete") setTimeout(anbringen, 0); else addEventListener("load", () => setTimeout(anbringen, 0));

  /* ---------- Einstellungen: „Gefahren hervorheben“ ---------- */
  const esc = Z.U.esc;
  Z.menue.gruppe({ cls: "w88-gefahr", unter: [".w77-wucht"], info: ["Feindliche Geschosse, Bodenmarken, Fallen und Ausholen über allen Effekten: dunkler Rand, rotoranger Saum.", "Enemy projectiles, ground markers, traps and wind-ups above all effects: dark edge, red-orange rim."],
    zeilen: [{ k: "w88", text: ["Gefahren hervorheben", "Highlight hazards"], lies: stufe, setze: v => { Z.settings.gefahr88 = v; },
      werte: [[0, ["aus", "off"]], [1, ["an", "on"]], [2, ["stark (dicke Konturen, pulsierend)", "strong (thick outlines, pulsing)"]]] }] });

  Z.gefahr88 = { malt: h => !!LEUCHTET[h.kind] && gemaltGenug(),
    stufe,
    bildchen: () => B96.m.size, // W96
    /* W110: Prüfhilfe – n verschiedene Ausholsterne als Bildchen anlegen (Größe × Drehstufe), Ergebnis: Anzahl im Speicher */
    b96probe: n => { const c = document.createElement("canvas").getContext("2d"); for (let i = 0; i < n; i++) stern96(c, 0, 0, 1 + Math.floor(i / 24) / 2, ROT, (i % 24) * Math.PI / 48); return { n: B96.m.size, max: B96MAX() }; },
    stand: () => ({ stufe: stufe(), lean: lean(), bilder: st.bilder, letztMs: +st.letzt.toFixed(3), mittelMs: st.bilder ? +(st.ms / st.bilder).toFixed(3) : 0, medianMs: +median().toFixed(3), geschosse: st.geschosse, marken: st.marken, ausholen: st.ausholen, flaechen: st.flaechen, fallen: st.klingen, nachlauf: NACH.length, aus: st.aus }),
    nachlauf: () => NACH.map(n => ({ x0: Math.round(n.x0), x1: Math.round(n.x1), y: Math.round(n.y), dir: n.dir, kopf: Math.round(n.kopf) })),
    zuruecksetzen: () => { st.bilder = 0; st.ms = 0; ZEITEN.fill(-1); }
  };
})();
