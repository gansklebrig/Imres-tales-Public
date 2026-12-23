/* Glut und Asche · Wucht der Bosse (bosswucht.js) – NUR Zeichnen und Ton; Schaden, Trefferzonen und Zeiten bleiben unverändert

   Warum: Schlug ein Hüne beide Fäuste in den Boden, blieb der Boden liegen, als wäre nichts gewesen – der Angriff sah aus wie
   eine Geste. Hier hinterlässt jedes Glied, das schnell genug ist, eine Spur, und jedes, das den Boden trifft, einen Krater.

   1. SPUR: Eine Gestalt meldet je Bild, wo Faust, Waffe, Kralle oder Schweifspitze gerade sind – B.spur(name, x, y, radius, o).
      Aus den letzten 0,16 s wird ein zulaufendes Band; je schneller, desto deutlicher. Langsames Ausholen zieht keine Spur.
   2. EINSCHLAG: Kommt ein gemeldetes Glied aus schnellem Fall am Boden zum Stehen, oder landet der ganze Boss aus einem Sprung,
      bricht dort der Boden: glühende Risse (kühlen aus, bleiben fünf Sekunden), Platten stellen sich auf und sinken zurück,
      Brocken fliegen und prallen, Staub rollt nach beiden Seiten, eine Druckwelle läuft über den Boden; dazu Beben, Licht,
      Grollen, Staub von der Decke und schaukelnde Ketten.
      Der Zeitpunkt kommt aus der Bewegung selbst – Bild und Ton sitzen immer genau dort, wo die Faust ankommt.
   Von außen: Z.bossWucht.einschlag(x, y, kraft, { heiss, breit, leise: ohne Klang, ruhig: ohne Beben, Licht und Klang }) – kraft 0,6 (Hieb) … 2 (Drache landet).
   Stufe 0/Handheld: Risse ohne Zweige, zwei Platten, drei Brocken, zwei Staubballen. Abschalten: Z.gfx.off.bosswucht.
   Zufall: Math.random (reines Bild) – die Zufallsfolge des Spiels (Z.R) bleibt unberührt. Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.fx || !Z.bossGestalt || Z.bossWucht) return;
  const FX = Z.fx, PI = Math.PI, T = Z.TILE || 16, rnd = Math.random, eo = k => 1 - (1 - k) * (1 - k) * (1 - k), cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const aus = () => !!(Z.gfx && Z.gfx.off && Z.gfx.off.bosswucht), lean = Z.U.schlank;
  const E = []; /* laufende Einschläge */
  const zeit = { t: 0, dt: 0 };

  /* ---------- Farben des Bodens: Staubfarbe des Gebiets, daraus Stein hell/dunkel ---------- */
  const rgb = f => { let c = Z.gfx.lightRGB(f || "#8a7a70") || [138, 122, 112]; const h = Math.max(c[0], c[1], c[2]); if (h < 120) c = c.map(v => Math.min(255, Math.round(v * 120 / Math.max(20, h)) + 12)); return c; }; /* dunkler Staub wäre vor dunklem Stein unsichtbar */
  const misch = (c, k, z) => "rgb(" + c.map((v, i) => Math.round(v * k + (z || 0) * (i === 2 ? 0.8 : 1))).join(",") + ")";
  let ballen = null, ballenF = ""; (Z._cachesNeu = Z._cachesNeu || []).push(() => { ballen = null; });
  /* drei Staubballen: aus vielen weichen Tupfen, oben heller */
  function staubbild() {
    const f = Z.dustCol || "#8a7a70"; if (ballen && ballenF === f) return ballen; ballenF = f; const c = rgb(f);
    ballen = [0, 1, 2].map(() => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d");
      for (let i = 0; i < 16; i++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * 17, x = 32 + Math.cos(a) * d, y = 34 + Math.sin(a) * d * 0.8, r = 7 + rnd() * 8, h = 0.72 + (34 - y) / 60, v = g.createRadialGradient(x - r * 0.2, y - r * 0.3, 0, x, y, r), q = c.map((w, k) => Math.min(255, Math.round(w * h + (k === 2 ? 8 : 14)))).join(","); v.addColorStop(0, "rgba(" + q + ",.5)"); v.addColorStop(0.6, "rgba(" + q + ",.24)"); v.addColorStop(1, "rgba(" + q + ",0)"); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); }
      return cv;
    });
    return ballen;
  }
  const fest = (x, y) => { const lv = Z.level; if (!lv || !lv.get) return false; const v = lv.get(Math.floor(x / T), Math.floor(y / T)); return v === 1 || v === 7; };

  /* ---------- 2. EINSCHLAG ---------- */
  function risse(x, y, k, wenig) {
    const L = [];
    for (const s of [-1, 1]) {
      const len = (54 + rnd() * 40) * k, p = [[x, y + 1]]; let q = 0;
      while (q < len) { q += 7 + rnd() * 9; const px = x + s * q; if (!fest(px, y + 6)) break; p.push([px, y + 0.8 + rnd() * 2.6]); }
      if (p.length > 1) L.push({ p, w: 2.6 * Math.sqrt(k) });
      if (wenig) continue;
      for (let i = 1; i < p.length; i++) if (rnd() < 0.6) { const b = [p[i]], n = 2 + Math.floor(rnd() * 3); let bx = p[i][0], by = p[i][1]; for (let j = 0; j < n; j++) { bx += s * (rnd() * 8 - 1.5); by += 4 + rnd() * 6; if (!fest(bx, by + 2)) break; b.push([bx, by]); } if (b.length > 1) L.push({ p: b, w: 1.5 * (1 - i / p.length * 0.6) }); }
    }
    if (!wenig) for (let i = 0; i < 3; i++) { const b = [[x + (rnd() - 0.5) * 14 * k, y + 1]]; for (let j = 0; j < 4; j++) { const v = b[j]; b.push([v[0] + (rnd() - 0.5) * 9, v[1] + 4 + rnd() * 6]); } L.push({ p: b, w: 1.8 }); }
    return L;
  }
  function einschlag(x, y, kraft, o) {
    if (aus() || !Z.level) return; o = o || {}; const k = cl(kraft || 1, 0.4, 2.2), w = Z.world; let g = null;
    if (w && w.groundBelow) for (const d of [0, -14, 14, -28, 28]) { g = w.groundBelow(x + d, y - 24, 70); if (g != null) { x += d; break; } } /* steht er an einer Kante oder über einer Leiter: der nächste feste Boden reißt */
    if (g != null) y = g; else if (!fest(x, y + 4)) return;
    const wenig = lean(), st = Z.gq && Number.isFinite(Z.gq.level) ? Z.gq.level : 2, n = wenig ? 0.35 : st <= 1 ? 0.65 : 1, e = { x, y, k, t: 0, heiss: o.heiss || "#ff8a3a", b: (o.breit || 1), R: risse(x, y, k * (o.breit || 1), wenig), S: [], P: [], B: [], c: rgb(Z.dustCol) };
    for (let i = 0, m = Math.round((3 + 3 * k) * n); i < m; i++) for (const s of [-1, 1]) { const d = (8 + i * 11 + rnd() * 8) * Math.sqrt(k) * e.b; if (fest(x + s * d, y + 6)) e.P.push({ x: x + s * d, b: 9 + rnd() * 10, h: (8 + rnd() * 9) * Math.sqrt(k) * (1 - i / (m + 1.5)), a: s * (0.25 + rnd() * 0.45), v: d * 0.0009, t: 0.55 + rnd() * 0.5 }); }
    for (let i = 0, m = Math.round((6 + 7 * k) * n); i < m; i++) { const r = (1.6 + rnd() * 3.4) * Math.sqrt(k), z = 5 + Math.floor(rnd() * 2), f = []; for (let j = 0; j < z; j++) { const a = j / z * PI * 2 + rnd() * 0.5, q = r * (0.7 + rnd() * 0.5); f.push(Math.cos(a) * q, Math.sin(a) * q); } e.B.push({ x: x + (rnd() - 0.5) * 26 * e.b, y: y - 3, vx: (rnd() - 0.5) * 340 * Math.sqrt(k), vy: -(130 + rnd() * 250) * Math.sqrt(k), w: rnd() * 6, vw: (rnd() - 0.5) * 18, f, r, h: 0.55 + rnd() * 0.5, l: 1.1 + rnd() * 0.7 }); }
    for (let i = 0, m = Math.round((6 + 4 * k) * n); i < m; i++) for (const s of [-1, 1]) e.S.push({ x: x + s * (4 + i * 5) * e.b, y: y - 3 - rnd() * 4, vx: s * (70 + rnd() * 190 + i * 12) * k * e.b, vy: -(6 + rnd() * 34), r0: 6 + rnd() * 6, r1: (19 + rnd() * 19) * k, l: 0.75 + rnd() * 0.7, i: Math.floor(rnd() * 3), w: rnd() * 6 });
    if (!wenig) for (let i = 0; i < 3 + 2 * k; i++) e.S.push({ x: x + (rnd() - 0.5) * 22 * e.b, y: y - 4, vx: (rnd() - 0.5) * 50, vy: -(50 + rnd() * 120) * k, r0: 6, r1: (15 + rnd() * 13) * k, l: 0.6 + rnd() * 0.5, i: Math.floor(rnd() * 3), w: rnd() * 6 });
    E.push(e); if (E.length > (wenig ? 3 : 6)) E.shift();
    if (o.ruhig) return; /* Beben, Licht und Klang bringt der Anlass schon mit */
    FX.addShake(3.5 + 4.5 * k, 12); if (Z.lightFlash) Z.lightFlash(x, y - 18, 110 * k, e.heiss, 0.65, 0.32);
    if (Z.umwelt) { Z.umwelt.staub(x, y - 60, Math.round(4 + 5 * k), 260 * k); Z.umwelt.stoss(x, y - 60, 220 * k, 0.5 * k); }
    if (!o.leise && Z.audio) { Z.audio.play("quake", { vol: 0.32 + 0.22 * k, rate: 1.15 - 0.22 * k, x, gap: 0.12 }); Z.audio.play("rock", { vol: 0.22 + 0.1 * k, rate: 0.8, x, delay: 0.05, gap: 0.12 }); }
  }

  /* Zeit läuft mit dem Spiel: steht es (Pause, Fenster), stehen auch Staub und Brocken */
  function tick() {
    const t = Z.gfx.time || 0; if (t === zeit.t) return; const dt = Z.paused ? 0 : cl(t - zeit.t, 0, 0.05); zeit.t = t; if (!dt) return;
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i]; e.t += dt; if (e.t > 5.4 || e.lv !== undefined && e.lv !== Z.level) { E.splice(i, 1); continue; } e.lv = Z.level;
      if (e.t < 2) for (const b of e.B) { if (b.l <= 0) continue; b.l -= dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.w += b.vw * dt; if (b.vy > 0 && b.y > e.y - b.r * 0.6 && fest(b.x, e.y + 4)) { b.y = e.y - b.r * 0.6; b.vy *= -0.34; b.vx *= 0.6; b.vw *= 0.5; if (Math.abs(b.vy) < 30) { b.vy = 0; b.vw = 0; b.vx *= 0.5; } } }
      if (e.t < 1.6) { const d = Math.pow(0.03, dt); for (const s of e.S) { if (s.l <= 0) continue; s.t = (s.t || 0) + dt; s.vx *= d; s.vy = s.vy * Math.pow(0.12, dt) - 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } }
    }
  }
  const linie = (c, p) => { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.stroke(); };
  /* hinter den Figuren: Risse und aufgestellte Platten */
  function unten(c) {
    if (!E.length) return; const cam = Z.cam; c.save(); c.lineCap = "round"; c.lineJoin = "round";
    for (const e of E) {
      if (e.x < cam.x - 260 || e.x > cam.x + cam.w + 260) continue; const a = e.t < 4 ? 1 : Math.max(0, 1 - (e.t - 4) / 1.4), auf = Math.min(1, e.t / 0.09), heiss = Math.exp(-e.t * 1.5);
      for (const r of e.R) { c.globalAlpha = 0.82 * a; c.strokeStyle = "#0a0506"; c.lineWidth = r.w * auf; linie(c, r.p); }
      if (heiss > 0.03) { c.globalCompositeOperation = "lighter"; c.strokeStyle = e.heiss; for (const r of e.R) { c.globalAlpha = 0.9 * heiss; c.lineWidth = r.w * 0.5; linie(c, r.p); if (!lean()) { c.globalAlpha = 0.2 * heiss; c.lineWidth = r.w * 3; linie(c, r.p); } } c.globalCompositeOperation = "source-over"; }
      for (const p of e.P) { const q = e.t - p.v; if (q < 0 || q > p.t + 0.5) continue; const h = p.h * (q < 0.07 ? eo(q / 0.07) : q < p.t ? 1 : 1 - (q - p.t) / 0.5); c.save(); c.globalAlpha = 1; c.translate(p.x, e.y + 2 - h * 0.55); c.rotate(p.a * Math.min(1, h / p.h)); c.fillStyle = "#0c0708"; c.fillRect(-p.b / 2 - 0.8, -h * 0.5 - 0.8, p.b + 1.6, h + 2.6); c.fillStyle = misch(e.c, 0.5); c.fillRect(-p.b / 2, -h * 0.5, p.b, h + 1); c.fillStyle = misch(e.c, 0.95, 20); c.fillRect(-p.b / 2, -h * 0.5, p.b, 1.3); c.restore(); }
    }
    c.restore();
  }
  /* vor den Figuren: Druckwelle, Staub, Brocken */
  function oben(c) {
    if (!E.length) return; const cam = Z.cam, bild = staubbild(); c.save();
    for (const e of E) {
      if (e.t > 2.2 || e.x < cam.x - 300 || e.x > cam.x + cam.w + 300) continue;
      if (e.t < 0.36) { const q = e.t / 0.36, r = (14 + 150 * e.k * e.b * eo(q)); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.5 * (1 - q); c.strokeStyle = "#ffe2bc"; c.lineWidth = 3.4 * (1 - q) + 0.6; c.beginPath(); c.ellipse(e.x, e.y - 1, r, r * 0.13, 0, 0, PI * 2); c.stroke(); if (!lean()) { c.globalAlpha = 0.13 * (1 - q); c.lineWidth = 7 * (1 - q) + 1; c.beginPath(); c.ellipse(e.x, e.y, r * 0.62, r * 0.5, 0, PI, PI * 2); c.stroke(); } c.globalCompositeOperation = "source-over"; }
      for (const s of e.S) { const q = (s.t || 0) / s.l; if (q >= 1) continue; const r = s.r0 + (s.r1 - s.r0) * eo(q); c.globalAlpha = 0.8 * (1 - q * q) * Math.min(1, q * 9 + 0.35); c.drawImage(bild[s.i], s.x - r, Math.min(s.y, e.y - r * 0.42) - r, r * 2, r * 2); }
      for (const b of e.B) { if (b.l <= 0) continue; c.save(); c.globalAlpha = Math.min(1, b.l * 3); c.translate(b.x, b.y); c.rotate(b.w); c.beginPath(); c.moveTo(b.f[0], b.f[1]); for (let i = 2; i < b.f.length; i += 2) c.lineTo(b.f[i], b.f[i + 1]); c.closePath(); c.fillStyle = misch(e.c, b.h); c.fill(); c.strokeStyle = "#0a0607"; c.lineWidth = 0.8; c.stroke(); if (b.r > 2.4) { c.fillStyle = misch(e.c, b.h * 1.35, 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(b.f[0] * 0.86, b.f[1] * 0.86); c.lineTo(b.f[2] * 0.86, b.f[3] * 0.86); c.lineTo(b.f[4] * 0.86, b.f[5] * 0.86); c.closePath(); c.fill(); } c.restore(); }
    }
    c.restore();
  }

  /* ---------- 1. SPUR (Aufruf aus bossgestalt.js: B.spur) ---------- */
  function spur(B, n, x, y, r, o) {
    if (B.still || aus()) return; const S = B.S, alle = S.sp || (S.sp = {}); let s = alle[n]; const p = B.welt(x, y), dt = B.dt;
    if (!s || S.neu || Math.abs(B.f - s.f) > 0.1) { alle[n] = { q: [], x: p[0], y: p[1], f: B.f, v: 0, fall: 0, r, o: o || {}, ruhe: s ? s.ruhe : 0 }; return; } /* beim Wenden springt alles auf die andere Seite – das ist kein Hieb */
    s.r = r * B.gr; s.o = o || s.o; if (!(dt > 0)) return;
    const vx = (p[0] - s.x) / dt - (B.e.vx || 0) * 0.7, vy = (p[1] - s.y) / dt, v = Math.hypot(vx, vy); s.x = p[0]; s.y = p[1]; s.v = v; s.f = B.f; s.ruhe -= dt;
    const schlaegt = B.L.mv && B.L.ph !== "pre" && !B.tot;
    s.q.push({ x: p[0], y: p[1], t: B.t, a: schlaegt ? cl((v - 220) / 620, 0, 1) : 0 }); while (s.q.length > 16 || (s.q.length && B.t - s.q[0].t > 0.19)) s.q.shift();
    /* Einschlag: eben noch schnell abwärts, jetzt (fast) still und nah am Boden */
    if (!(s.o.boden > 0)) return; s.fall = Math.max(vy, s.fall * Math.pow(0.0006, dt));
    if (schlaegt && s.ruhe <= 0 && s.fall > 330 && vy < s.fall * 0.45 && y > -s.o.boden) { const k = (s.o.kraft || 1) * cl(s.fall / 800, 0.6, 1.25); s.ruhe = 0.24; s.fall = 0; einschlag(p[0], B.fy, k, s.o); }
  }
  /* Band durch die letzten Punkte: gerundet (auch bei wenigen Bildern je Sekunde ein Bogen), vorn breit, hinten spitz.
     krallen: n – statt eines Bandes n schmale nebeneinander (Pranken) */
  function band(q, t) {
    const P = []; for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], d = q[i + 1], g = q[Math.min(q.length - 1, i + 2)], n = q.length > 7 ? 2 : 4; for (let j = 0; j < n; j++) { const u = j / n, u2 = u * u, u3 = u2 * u, h = (x0, x1, x2, x3) => 0.5 * (2 * x1 + (x2 - x0) * u + (2 * x0 - 5 * x1 + 4 * x2 - x3) * u2 + (3 * x1 - x0 - 3 * x2 + x3) * u3); P.push({ x: h(a.x, b.x, d.x, g.x), y: h(a.y, b.y, d.y, g.y), k: 1 - (t - b.t - (d.t - b.t) * u) / 0.19, a: b.a + (d.a - b.a) * u }); } }
    const l = q[q.length - 1]; P.push({ x: l.x, y: l.y, k: 1 - (t - l.t) / 0.19, a: l.a }); return P;
  }
  function spurenZeichnen(c, B) {
    const alle = B.S.sp; if (!alle || aus()) return; const wenig = B.stufe < 1;
    for (const n in alle) {
      const s = alle[n], q = s.q; if (q.length < 2 || s.o.stumm) continue; let a = 0; for (const p of q) if (p.a > a) a = p.a; if (a < 0.05) continue;
      const P = band(q, B.t), m = s.o.krallen || 1; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha *= B.al; const g = c.globalAlpha; c.fillStyle = s.o.farbe || "#ffdcb4";
      for (let z = 0; z < m; z++) { const v = m > 1 ? (z / (m - 1) - 0.5) * 2 : 0, sch = m > 1 ? 0.24 : 1;
        for (const [breit, st] of wenig ? [[1, 0.34]] : [[1.2, 0.2], [0.66, 0.26], [0.26, 0.5]]) for (let i = 1; i < P.length; i++) {
          const p0 = P[i - 1], p1 = P[i]; if (p1.k <= 0) continue; const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy); if (l < 0.4) continue;
          const nx = -dy / l, ny = dx / l, k0 = Math.max(0, p0.k), w0 = s.r * breit * sch * k0, w1 = s.r * breit * sch * p1.k, ox = nx * v * s.r, oy = ny * v * s.r, al = st * Math.min(p0.a, p1.a) * Math.min(1, p1.k * 1.3); if (al < 0.01) continue; c.globalAlpha = Math.min(1, g * al);
          c.beginPath(); c.moveTo(p0.x + ox + nx * w0, p0.y + oy + ny * w0); c.lineTo(p1.x + ox + nx * w1, p1.y + oy + ny * w1); c.lineTo(p1.x + ox - nx * w1, p1.y + oy - ny * w1); c.lineTo(p0.x + ox - nx * w0, p0.y + oy - ny * w0); c.fill();
        } }
      c.restore();
    }
  }
  /* Landung des ganzen Bosses nach Sprung oder Sturzflug */
  function landung(B) {
    const S = B.S, e = B.e; if (B.still || aus() || !(B.dt > 0)) return;
    /* Phasenwechsel: unter dem Brüllenden reißt der Boden auf */
    if (B.wandel >= 0 && !S.wandelE && B.wandel > 0.35 && !B.luft && !B.g.schwebt) { S.wandelE = true; einschlag(B.cx, B.fy, 1.7, Object.assign({ breit: 1.9 }, B.g.wucht)); } else if (B.wandel < 0) S.wandelE = false;
    if (B.luft) { S.lf = Math.max(S.lf || 0, e.vy || 0); S.lt = (S.lt || 0) + B.dt; return; }
    if (S.lf > 210 && S.lt > 0.12 && !(e.intro > 0 && S.lt < 0.3)) { const g = B.g, br = (g.breite || e.w) * B.gr; einschlag(B.cx + (g.mitte || 0) * B.f, B.fy, cl(br / 105, 0.7, 1.7) * cl(S.lf / 520, 0.65, 1.2), Object.assign({ breit: cl(br / 90, 1, 1.9) }, g.wucht)); }
    S.lf = 0; S.lt = 0;
  }

  /* auch Ezekiels Sturzangriff und jede Explosion am Boden hinterlassen Risse – kleiner, damit die Bosse groß bleiben */
  Z.dazu("explode", function (x, y, r) { const w = Z.world, g = w && w.groundBelow ? w.groundBelow(x, y - 4, 26) : null; if (g != null) einschlag(x, g, cl((r || 40) / 90, 0.4, 0.8), { leise: true, ruhig: true }); });

  Z.dazu("drawParcours", function (c) { try { tick(); unten(c); } catch (e) { E.length = 0; console.error("bosswucht", e); } });
  const s0 = FX.drawSmears; FX.drawSmears = function (c) { try { oben(c); } catch (e) { E.length = 0; console.error("bosswucht", e); } return s0.apply(this, arguments); };
  Z.bossWucht = { einschlag, spur, spurenZeichnen, landung, laufend: E };
})();
