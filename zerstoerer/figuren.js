/* Ezekiel – The Destroyer · Figuren
   Alles wird mit Vektoren gezeichnet: Ezekiel (mit Umhangphysik), Gegner, Bosse, Gefährten, Waffen und Symbole.
   Koordinaten lokal: Ursprung zwischen den Füßen, Blick nach rechts (+x), y wächst nach unten.
   Ezekiel wird über ein Posen-System gezeichnet: Jeder Zustand (Laufen, Springen, Schlag …) legt Zielwerte
   für Hüfte, Oberkörper, Füße und Hände fest; Beine und Arme folgen per Zwei-Gelenk-IK. Beim Wechsel des
   Zustands wird kurz überblendet, damit die Bewegung flüssig bleibt. */
(function () {
  "use strict";
  const Z = window.Z, U = Z.U, PI = Math.PI, TAU = PI * 2;

  /* ---------- Zeichenhilfen ---------- */
  /* Tusche: solange eine Gegner-Gestalt gezeichnet wird, bekommt jedes Glied dunkle Kontur und Schattierung wie die gemalten
     Teile der Bosse (bossgestalt.js). Nur bei festen Farben und genügend Größe – Augen, Knöpfe und Treffblitz bleiben flach.
     Stärke 1 = Gegner; darunter feinere Kontur und mildere Schatten (Ezekiel 0,5: er ist schon dunkel genug). */
  let tusche = 0; const TON = new Map();
  function ton(col) {
    let t = TON.get(col); if (t !== undefined) return t; t = null;
    if (typeof col === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(col)) {
      const h = col.length === 4 ? col.replace(/[0-9a-f]/gi, x => x + x) : col, n = parseInt(h.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255], f = (k, z, a) => "rgb(" + v.map((x, i) => Math.min(255, Math.round((x + (z[i] - x) * a) * k))).join() + ")";
      if (v[0] + v[1] + v[2] < 700) t = [f(1.02, [255, 236, 206], 0.2), f(0.5, [40, 10, 30], 0.25), f(0.2, [20, 6, 14], 0.5), f(0.74, [40, 10, 30], 0.12)]; /* Licht, Schatten, Kontur, milder Schatten */
    }
    if (TON.size > 3000) TON.clear(); TON.set(col, t); return t;
  }
  function malen(c, t, col, y0, y1, d) { /* Kontur unter die Fläche, dann Verlauf Licht → Farbe → Schatten; d = Dicke: Krallen, Zähne und Stacheln bekommen nur einen feinen Rand */
    const fein = d < 3.4; c.strokeStyle = t[2]; c.lineWidth = fein ? Math.min(1.1 * tusche, d * 0.24) : 1.1 * tusche; c.lineJoin = "round"; c.stroke();
    const g = c.createLinearGradient(0, y0, (y1 - y0) * 0.35, y1); g.addColorStop(0, t[0]); g.addColorStop(0.4, col); g.addColorStop(1, t[fein || tusche < 1 ? 3 : 1]); c.fillStyle = g; c.fill();
  }
  /* freie Pfade: Farbe steht schon in fillStyle bzw. strokeStyle, y0..y1 = Höhe der Fläche für den Verlauf */
  function flaeche(c, y0, y1) { const col = c.fillStyle, t = tusche ? ton(col) : null; if (t) malen(c, t, col, y0, y1); else c.fill(); }
  function zug(c) { const col = c.strokeStyle, w = c.lineWidth, t = tusche && w > 0.6 ? ton(col) : null; if (t) { c.strokeStyle = t[2]; c.lineWidth = w + Math.min(1.1, w * 0.5 + 0.35) * tusche; c.stroke(); c.strokeStyle = col; c.lineWidth = w; } c.stroke(); }
  function limb(c, x1, y1, x2, y2, w, col) {
    c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); const t = tusche && w > 1.1 ? ton(col) : null;
    if (!t) { c.strokeStyle = col; c.lineWidth = w; zug(c); return; }
    c.strokeStyle = t[2]; c.lineWidth = w + 1.1 * tusche; c.stroke(); c.strokeStyle = t[tusche < 1 ? 3 : 1]; c.lineWidth = w; c.stroke();
    const l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l, ny = (x2 - x1) / l, s = (ny < 0 || (ny === 0 && nx < 0) ? 1 : -1) * w * 0.14; c.strokeStyle = col; c.lineWidth = w * 0.72; c.beginPath(); c.moveTo(x1 + nx * s, y1 + ny * s); c.lineTo(x2 + nx * s, y2 + ny * s); c.stroke();
  }
  /* durchscheinende Kreise außerhalb der Gegner sind Rauch und Blasen: ohne Rand */
  function circ(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, PI * 2); const t = tusche && r > 1.2 && (tusche === 1 || c.globalAlpha > 0.6) ? ton(col) : null; if (t) malen(c, t, col, y - r, y + r); else { c.fillStyle = col; c.fill(); } }
  function poly(c, pts, col) {
    c.beginPath(); c.moveTo(pts[0], pts[1]); const n = pts.length; let x0 = pts[0], x1 = x0, y0 = pts[1], y1 = y0, f = pts[n - 2] * y0 - x0 * pts[n - 1];
    for (let i = 2; i < n; i += 2) { const x = pts[i], y = pts[i + 1]; c.lineTo(x, y); f += pts[i - 2] * y - x * pts[i - 1]; if (x < x0) x0 = x; else if (x > x1) x1 = x; if (y < y0) y0 = y; else if (y > y1) y1 = y; }
    c.closePath(); const t = tusche && x1 - x0 > 2.2 && y1 - y0 > 1.6 ? ton(col) : null; if (t) malen(c, t, col, y0, y1, Math.abs(f) / Math.max(x1 - x0, y1 - y0)); else { c.fillStyle = col; c.fill(); }
  }
  function ell(c, x, y, rx, ry, col, rot) { rx = Math.max(0.01, rx); ry = Math.max(0.01, ry); c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, PI * 2); const t = tusche && rx > 1.2 && ry > 1.1 ? ton(col) : null, h = rot ? Math.max(rx, ry) : ry; if (t) malen(c, t, col, y - h, y + h); else { c.fillStyle = col; c.fill(); } }
  /* weiche geschlossene Form durch die Punkte (gewachsenes Fleisch statt Schnittbogen); ein doppelt genannter Punkt bleibt eine Ecke */
  function glatt(c, p, col) {
    const n = p.length / 2; let x0 = p[0], x1 = x0, y0 = p[1], y1 = y0, f = 0; c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 0; i < n; i++) {
      const a = 2 * ((i + n - 1) % n), b = 2 * i, d = 2 * ((i + 1) % n), g = 2 * ((i + 2) % n), x = p[d], y = p[d + 1];
      c.bezierCurveTo(p[b] + (x - p[a]) / 6, p[b + 1] + (y - p[a + 1]) / 6, x - (p[g] - p[b]) / 6, y - (p[g + 1] - p[b + 1]) / 6, x, y);
      f += p[b] * y - x * p[b + 1]; if (x < x0) x0 = x; else if (x > x1) x1 = x; if (y < y0) y0 = y; else if (y > y1) y1 = y;
    }
    c.closePath(); const t = tusche && x1 - x0 > 2.2 && y1 - y0 > 1.6 ? ton(col) : null; if (t) malen(c, t, col, y0, y1, Math.abs(f) / Math.max(x1 - x0, y1 - y0)); else { c.fillStyle = col; c.fill(); }
  }
  /* Hautflügel: Schulter, Handgelenk, Fingerspitzen (vorn → hinten), Ansatz am Rücken; Haut spannt sich in Bögen zwischen den Fingerknochen */
  function hautfluegel(c, x, y, hx, hy, F, bx, by, haut, bein) {
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + hx) / 2, (y + hy) / 2 - 0.8, hx, hy); c.lineTo(F[0], F[1]); let y0 = Math.min(y, hy), y1 = Math.max(y, by);
    for (let i = 0; i < F.length; i += 2) { const u = i + 2 < F.length, nx = u ? F[i + 2] : bx, ny = u ? F[i + 3] : by, q = u ? 0.34 : 0.22; c.quadraticCurveTo(((F[i] + nx) / 2) * (1 - q) + hx * q, ((F[i + 1] + ny) / 2) * (1 - q) + hy * q, nx, ny); y0 = Math.min(y0, F[i + 1]); y1 = Math.max(y1, F[i + 1]); }
    c.closePath(); c.fillStyle = haut; flaeche(c, y0, y1);
    for (let i = 0; i < F.length; i += 2) { c.strokeStyle = bein; c.lineWidth = 0.5; c.lineCap = "round"; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + F[i]) / 2 + (F[i] - hx) * 0.06, (hy + F[i + 1]) / 2 - 0.7, F[i], F[i + 1]); c.stroke(); }
    limb(c, x, y, hx, hy, 1.15, bein); poly(c, [hx - 0.5, hy, hx + (hx > x ? 1.1 : -1.1), hy - 2, hx + 0.6, hy + 0.3], "#e8dcc0");
  }
  /* Federschwinge: Armknochen, darüber zwei Lagen Federn, die sich zur Spitze hin auffächern */
  function federfluegel(c, x, y, hx, hy, tx, ty, bx, by, col, dunkel) {
    const n = 7; for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) {
      const u = i / (n - 1), ax = u < 0.5 ? lp(bx, x, 0.3) + (hx - lp(bx, x, 0.3)) * u * 2 : lp(hx, tx, (u - 0.5) * 0.9), ay = u < 0.5 ? lp(by, y, 0.5) + (hy - lp(by, y, 0.5)) * u * 2 : lp(hy, ty, (u - 0.5) * 0.9);
      const w = Math.atan2(lp(by + 3 - y, ty - hy, u), lp((bx - x) * 1.5, tx - hx, u)), len = (l ? 0.62 : 1) * lp(5.4, Math.hypot(tx - hx, ty - hy) * 0.98, u), dx = Math.cos(w), dy = Math.sin(w), b = 1.15;
      poly(c, [ax - dy * b * 0.6, ay + dx * b * 0.6, ax + dx * len * 0.7 - dy * b, ay + dy * len * 0.7 + dx * b, ax + dx * len, ay + dy * len, ax + dx * len * 0.72 + dy * b, ay + dy * len * 0.72 - dx * b, ax + dy * b * 0.6, ay - dx * b * 0.6], l ? col : dunkel);
    }
    limb(c, x, y, hx, hy, 1.8, col); limb(c, hx, hy, lp(hx, tx, 0.35), lp(hy, ty, 0.35), 1.3, col);
  }
  /* Linienzug (offen) */
  function line(c, pts, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); zug(c); }
  /* Leuchten: vorgerenderte Verläufe je Farbe (deutlich schneller als jedes Mal einen Verlauf zu bauen) */
  /* Viele Aufrufer bauen die Farbe mit wechselnder Deckkraft („rgba(255,90,60,0.37)“). Früher entstand dafür
     jedes Mal eine neue Leinwand (Cache lief über) – jetzt: Farbe zerlegen, ein Sprite je Grundfarbe (Deckkraft 1),
     die Deckkraft geht über globalAlpha. Ergebnis identisch (Verlauf Farbe → transparentes Schwarz). */
  const GLOW = new Map(), PARSE = new Map();
  function parseCol(col) {
    let v = PARSE.get(col); if (v) return v;
    const m = /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/.exec(col);
    v = m ? ["rgb(" + (+m[1] | 0) + "," + (+m[2] | 0) + "," + (+m[3] | 0) + ")", Math.max(0, Math.min(1, +m[4]))] : [col, 1];
    if (PARSE.size > 4000) PARSE.clear(); PARSE.set(col, v); return v;
  }
  function baseSprite(key, col) {
    let cv = GLOW.get(key); if (cv) return cv;
    cv = Z.U.fleck(64, [[0, col], [1, "rgba(0,0,0,0)"]]);
    if (GLOW.size > 400) GLOW.clear(); GLOW.set(key, cv); return cv;
  }
  /* für andere Module (zeichnen direkt mit drawImage): Deckkraft in 1/32-Stufen eingebacken */
  function glowSprite(col) {
    const [rgb, a] = parseCol(col); if (a >= 1) return baseSprite(rgb, rgb);
    const q = Math.round(a * 32) / 32, m = /\((.*)\)/.exec(rgb)[1];
    return baseSprite(rgb + "@" + q, "rgba(" + m + "," + q + ")");
  }
  function glow(c, x, y, r, col, a) {
    if (r <= 0) return;
    const [rgb, ca] = parseCol(col); if (ca <= 0) return;
    const pa = c.globalAlpha, po = c.globalCompositeOperation;
    c.globalCompositeOperation = "lighter"; c.globalAlpha = pa * (a == null ? 1 : a) * ca;
    /* W78: Leuchtfleck in Bildschirmgröße zwischenspeichern und pixelgenau kopieren (G.drawScaled, schnell78.js) */
    if (Z.schnell78 && Z.schnell78.an() && Z.gfx && Z.gfx.drawScaled && c.canvas && c.canvas.id === "cv") Z.gfx.drawScaled(c, baseSprite(rgb, rgb), x - r, y - r, r * 2, r * 2);
    else c.drawImage(baseSprite(rgb, rgb), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = pa; c.globalCompositeOperation = po;
  }
  Z.glowSprite = glowSprite;
  /* Zwei-Glieder-Arm/Bein per Winkel; gibt Endpunkt zurück */
  function seg2(c, x, y, a1, l1, a2, l2, w, col, col2) {
    const x1 = x + Math.cos(a1) * l1, y1 = y + Math.sin(a1) * l1, x2 = x1 + Math.cos(a2) * l2, y2 = y1 + Math.sin(a2) * l2;
    limb(c, x, y, x1, y1, w, col); limb(c, x1, y1, x2, y2, w * 0.85, col2 || col);
    return [x2, y2, x1, y1];
  }
  /* Menschenkopf im Profil (Mitte 0,0, Blick +x): Schädel, Nase, Kinn, Ohr, Auge mit Braue, Mund. Haare und Hüte malt der Aufrufer darüber */
  function gesicht(c, haut, o) {
    o = o || {}; const g = o.gross || 1; c.save(); if (g !== 1) c.scale(g, g);
    glatt(c, [-3.1, -0.4, -2.6, -2.6, 0, -3.5, 2.3, -2.8, 2.9, -1.2, 3, -0.4, 4.1, 0.7, 3.1, 1.1, 3.2, 1.9, 2.6, 3.1, 1.2, 3.5, -0.6, 2.7, -2.2, 1.7], haut);
    ell(c, -0.7, 0.3, 0.75, 1.05, shade(haut, 0.86)); ell(c, 1.6, 1.3, 0.9, 0.6, "rgba(200,90,70,.18)");
    const zu = o.blinzelt; c.fillStyle = "#f4ece0"; if (!zu) { c.beginPath(); c.ellipse(1.95, -0.45, 0.85, 0.62, 0.05, 0, PI * 2); c.fill(); circ(c, 2.25, -0.4, 0.45, o.auge || "#2a1a10"); } else limb(c, 1.3, -0.4, 2.7, -0.35, 0.35, "#5a3a2a");
    limb(c, 1.1, -1.35 - (o.braue || 0), 2.8, -1.25 + (o.braue || 0) * 0.4, 0.5, o.brauenfarbe || "#4a3020"); if (o.mund !== false) limb(c, 2, 2.1, 3, 1.9 - (o.laechelt ? 0.35 : 0), 0.45, "#8a4a3a");
    c.restore();
  }
  /* angewinkelter Arm im Ärmel von der Schulter zur Hand; Ellbogen fällt nach unten hinten */
  function aermel(c, x1, y1, x2, y2, w, col, haut) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, k = Math.min(1.7, Math.max(0.5, 9.5 / l)), s = dx >= 0 ? 1 : -1, ex = x1 + dx * 0.48 - (dy / l) * s * -0.9 * k - s * 0.5 * k, ey = y1 + dy * 0.48 + Math.abs(dx / l) * 1.5 * k;
    limb(c, x1, y1, ex, ey, w * 1.45, col); limb(c, ex, ey, x2, y2, w * 1.2, col); if (haut) circ(c, x2, y2, 1.05, haut);
  }
  /* Oberkörper: Schultern, Taille, Hüfte (y0 Schulterhöhe, y1 Gürtelhöhe, b halbe Breite) mit dunkler Rückseite und Falten */
  function wams(c, y0, y1, b, col, dunkel) {
    glatt(c, [-1.6, y0 - 0.6, 1.8, y0 - 0.6, b + 0.3, y0 + 1.2, b + 0.4, y0 + 4, b - 0.7, y1 - 1.6, b, y1 + 0.4, -b, y1 + 0.4, -b + 0.5, y1 - 1.6, -b - 0.4, y0 + 4, -b - 0.2, y0 + 1.2], col);
    glatt(c, [-1.8, y0, -b + 0.2, y0 + 1.4, -b, y0 + 4.4, -b + 0.8, y1 - 1.4, -b + 0.4, y1, -1.8, y1, -2.2, (y0 + y1) / 2], dunkel); limb(c, 1.2, y0 + 2.4, 1.6, y1 - 1.2, 0.35, dunkel);
  }
  /* fn so zeichnen, dass limb/circ/poly/ell Kontur und Schattierung bekommen (0 = ausdrücklich flach) */
  function mitTusche(staerke, fn, self, a) { const v = tusche; tusche = +staerke; try { return fn.apply(self, a || []); } finally { tusche = v; } }
  Z.draw = { limb, circ, poly, ell, glow, seg2, mitTusche, glatt, hautfluegel, federfluegel, gesicht, aermel, wams };

  /* ---------- Mathe ---------- */
  const cl = Z.U.clamp;
  const lp = Z.U.lerp;
  const eo = Z.U.easeOut;
  const eio = Z.U.easeInOut;
  const eb = k => { const s = 1.6; k -= 1; return k * k * ((s + 1) * k + s) + 1; };
  /* Zwei-Gelenk-IK: Ansatz (x1,y1) → Ziel (x2,y2). bend +1 knickt nach vorn (Knie), −1 nach hinten/unten (Ellbogen).
     Liefert [Gelenk x, Gelenk y, End x, End y]; zu weite Ziele werden auf die Reichweite gekürzt. */
  function ik(x1, y1, x2, y2, l1, l2, bend) {
    let dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.02;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    if (d < 0.05) { d = 0.05; dy = 0.05; dx = 0; }
    const a = Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const b = Math.atan2(dy, dx) - a * bend;
    return [x1 + Math.cos(b) * l1, y1 + Math.sin(b) * l1, x1 + dx, y1 + dy];
  }
  /* kleines, deterministisches Rauschen (für Zittern ohne Math.random) */
  const jit = (t, s) => Math.sin(t * 61.3 + s) * Math.sin(t * 37.1 + s * 2.3);

  /* ======================= WAFFEN IN DER HAND ======================= */
  const WAFFENBILD = {
    sickles(c, col) {
      limb(c, -3, 0, 3, 0, 2.2, "#2a1a16"); limb(c, -1.6, 0, 1.6, 0, 2.5, "#5a2622"); circ(c, -3.4, 0, 1.2, "#6a5a50");
      c.lineCap = "round";
      c.strokeStyle = "#8a8280"; c.lineWidth = 2.4; c.beginPath(); c.arc(6.5, -5, 7, 0.55, 2.65); c.stroke();
      c.strokeStyle = "#e8e0d8"; c.lineWidth = 0.8; c.beginPath(); c.arc(6.5, -5, 8, 0.62, 2.45); c.stroke();
      c.strokeStyle = col; c.lineWidth = 0.6; c.beginPath(); c.arc(6.5, -5, 5.9, 0.8, 2.3); c.stroke();
      poly(c, [12.2, -1.2, 14.2, -3.4, 12.4, -0.2], "#e8e0d8");
    },
    dagger(c, col) {
      limb(c, -3, 0, 2, 0, 2, "#2a1e2a"); limb(c, -2, 0, 0, 0, 2.3, "#4a3040"); circ(c, -3.3, 0, 1, col);
      limb(c, 2, -3, 2, 3, 1.3, "#8a7a6a"); circ(c, 2, -3, 0.7, col); circ(c, 2, 3, 0.7, col);
      poly(c, [2.6, -1.6, 11, -0.8, 13.5, 0, 11, 0.8, 2.6, 1.6], "#c8c0d0"); limb(c, 3, -0.2, 11, -0.2, 0.5, "#f4f0ff");
    },
    dawn(c) {
      limb(c, -5, 0, 3, 0, 2.4, "#5a3a1a"); for (let i = -4; i < 3; i += 2) limb(c, i, -1.1, i + 1, 1.1, 0.5, "#e5b454"); circ(c, -5.4, 0, 1.6, "#ffd27a");
      poly(c, [3, -1, 2, -5, 4.5, -2.4, 4.5, 2.4, 2, 5, 3, 1], "#e5b454");
      poly(c, [4, -2.2, 26, -1.4, 30, 0, 26, 1.4, 4, 2.2], "#fff4d8"); limb(c, 5, 0, 26, 0, 0.8, "#ffd27a");
      glow(c, 16, 0, 18, "rgba(255,220,140,.55)"); circ(c, 4.5, 0, 1.1, "#ff9a3a");
    },
    hammer(c, col) {
      limb(c, -5, 0, 18, 0, 2.4, "#5a4030"); for (let i = -4; i < 6; i += 2) limb(c, i, -1.2, i + 1, 1.2, 0.5, "#2a1e16");
      poly(c, [14, -7, 24, -7, 25, -5.5, 25, 5.5, 24, 7, 14, 7, 13, 5.5, 13, -5.5], "#5e5e66"); poly(c, [14, -7, 24, -7, 25, -5.5, 13, -5.5], "#9a9aa4");
      poly(c, [24, -7, 25, -5.5, 25, 5.5, 24, 7], "#3e3e46"); limb(c, 19, -5, 19, 5, 1.2, col); circ(c, 19, 0, 1.4, col);
      glow(c, 19, 0, 6, "rgba(255,170,60,.35)");
    },
    scythe(c, col) {
      limb(c, -7, 0, 27, 0, 2, "#4a3020"); limb(c, 6, 0, 6, 3.5, 1.5, "#4a3020"); limb(c, -6, 0, -3, 0, 2.4, "#2a1a12");
      c.fillStyle = "#b8b0b8"; c.beginPath(); c.moveTo(27, 0); c.quadraticCurveTo(29, -18, 8, -23); c.quadraticCurveTo(22, -14, 24, 0); c.fill();
      c.strokeStyle = "#f0e8f0"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(24.5, -1); c.quadraticCurveTo(23, -14, 9, -22); c.stroke();
      c.strokeStyle = col; c.lineWidth = 0.8; c.beginPath(); c.moveTo(26, -2); c.quadraticCurveTo(26.5, -15, 11, -20.5); c.stroke(); circ(c, 26, 0, 1.6, "#3a2a20");
    },
    whip(c, col, ext) {
      limb(c, -3, 0, 4, 0, 2.2, "#3a2a20"); limb(c, -2, 0, 3, 0, 2.6, "#5a3a22"); circ(c, -3.4, 0, 1.2, col);
      if (!ext) { c.strokeStyle = "#8a7a6a"; c.lineWidth = 1.2; c.setLineDash([1.4, 0.8]); c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(11, 9, 6, 12); c.quadraticCurveTo(1, 14, 3, 9); c.stroke(); c.setLineDash([]); }
    },
    spear(c) {
      limb(c, -13, 0, 30, 0, 1.8, "#6a4a30"); limb(c, -13, 0, -11, 0, 2.4, "#3a2a1a"); limb(c, 27, 0, 30, 0, 2.6, "#8a3a2a");
      poly(c, [30, -4.2, 39, -1, 40, 0, 39, 1, 30, 4.2, 32.5, 0], "#d8706a"); poly(c, [30, -4.2, 39, -1, 32.5, 0], "#f0a090");
      limb(c, 30, -4, 34, -7, 1.2, "#e08a80"); limb(c, 30, 4, 33, 6, 1, "#b85a50");
    },
    axe(c) {
      limb(c, -5, 0, 17, 0, 2.2, "#5a3a20"); limb(c, -4, 0, -1, 0, 2.6, "#2a1a10");
      c.fillStyle = "#6a5e58"; c.beginPath(); c.moveTo(11.5, -1.5); c.quadraticCurveTo(21, -9, 21, -12); c.quadraticCurveTo(25, -3, 20, 8); c.quadraticCurveTo(19, 4, 11.5, 2); c.fill();
      c.strokeStyle = "#ff8a3a"; c.lineWidth = 1.1; c.beginPath(); c.moveTo(21, -11); c.quadraticCurveTo(24.5, -3, 20, 7.5); c.stroke();
      glow(c, 20, -2, 9, "rgba(255,120,40,.6)"); poly(c, [16, -1.2, 11, -3.5, 13, 0, 11, 3.5, 16, 1.2], "#4a3e3a");
    },
    club(c) {
      limb(c, -5, 0, 8, 0, 3, "#5a4030"); limb(c, -5, 0, 0, 0, 3.4, "#3a2a1a");
      poly(c, [7, -3.5, 18, -7, 27, -8, 31, -3, 29, 6, 18, 5.5, 7, 3.5], "#7a6050"); poly(c, [7, -3.5, 18, -7, 27, -8, 29, -5, 18, -4, 8, -1], "#9a7a62");
      for (const [x, y] of [[14, -5], [20, -6.6], [26, -7.6], [22, 5.2], [28, 4.6], [30, -1]]) poly(c, [x - 1, y, x, y + (y < 0 ? -2.6 : 2.6), x + 1, y], "#c8c0b0");
      circ(c, 17, -1, 1.2, "#4a3a2a"); circ(c, 24, 1.5, 1.4, "#4a3a2a");
    },
    rapier(c, col) {
      limb(c, -3, 0, 2, 0, 2, "#3a3020"); circ(c, -3.4, 0, 1.1, "#c8a060");
      c.strokeStyle = col; c.lineWidth = 1.1; c.beginPath(); c.arc(1, 0, 3.2, -1.7, 1.7); c.stroke(); limb(c, 2, -2.4, 2, 2.4, 1, "#c8a060");
      limb(c, 2, 0, 27, 0, 1.2, "#e8f0d0"); limb(c, 19, 0, 27.5, 0, 1.4, col); glow(c, 26, 0, 4, "rgba(170,230,80,.5)");
    },
    scimitar(c, col) {
      limb(c, -3, 0, 2, 0, 2, "#2a1e2a"); circ(c, -3.3, 0, 1, col); limb(c, 2, -2.2, 2, 2.2, 1.2, "#7a6a80");
      c.fillStyle = "#d8d0e8"; c.beginPath(); c.moveTo(2.4, -1.2); c.quadraticCurveTo(12, -4.5, 19, -2); c.quadraticCurveTo(13, 1, 2.4, 1.6); c.fill();
      c.strokeStyle = col; c.lineWidth = 0.6; c.beginPath(); c.moveTo(3, 0.2); c.quadraticCurveTo(12, -2.4, 17, -1.6); c.stroke();
    },
    claw(c) {
      circ(c, 0, 0, 3, "#3a3a30"); poly(c, [1.5, -2.4, 14, -1, 1.5, 0.6], "#d8c040"); poly(c, [1.5, -2.4, 14, -1, 4, -1.2], "#f0e070"); poly(c, [1, 1, 10, 4, 1, 3], "#b8a030"); circ(c, 0, 0, 1.4, "#5a5a40");
    },
    anchor(c) {
      limb(c, -3, 0, 21, 0, 2.6, "#6a5a4a"); limb(c, -3, 0, 1, 0, 3, "#3a2e24"); c.strokeStyle = "#8a7a6a"; c.lineWidth = 1.2; c.beginPath(); c.arc(-4.5, 0, 2, 0, TAU); c.stroke();
      c.strokeStyle = "#8a7a6a"; c.lineWidth = 3; c.beginPath(); c.arc(20, 0, 7, -PI / 2 - 1.1, -PI / 2 + 1.1, true); c.stroke();
      c.strokeStyle = "#a89a88"; c.lineWidth = 1; c.beginPath(); c.arc(20, 0, 8, -PI / 2 - 1, -PI / 2 + 1, true); c.stroke();
      poly(c, [13, 5.5, 12, 9, 15.5, 6.5], "#8a7a6a"); poly(c, [13, -5.5, 12, -9, 15.5, -6.5], "#8a7a6a"); limb(c, 5, -4.5, 5, 4.5, 2, "#8a7a6a");
    },
    stonefist(c) {
      circ(c, 2, 0, 5, "#6a5a4c"); circ(c, 3, -1, 3.4, "#8a7a68"); circ(c, 5, 1.5, 1.6, "#7a6a5a"); limb(c, 0, -2, 3, 1, 0.8, "#ffa040"); limb(c, 3, 1, 5.5, -1.5, 0.8, "#ffa040"); glow(c, 2, 0, 7, "rgba(255,150,60,.5)");
    },
    fist(c) {
      circ(c, 1, 0, 3.2, "#3a2e2a"); circ(c, 1.6, -0.6, 1.9, "#4a3a34"); for (let i = -1; i <= 1; i++) poly(c, [3.4, i * 1.4 - 0.5, 5.4, i * 1.4, 3.4, i * 1.4 + 0.5], "#8a7a70");
    },
    bow(c, col, ext) {
      const dr = ext || 0;
      c.strokeStyle = "#5a3a1e"; c.lineWidth = 2.2; c.lineCap = "round"; c.beginPath(); c.arc(-6, 0, 12, -1.1, 1.1); c.stroke();
      c.strokeStyle = col || "#b89a6a"; c.lineWidth = 0.8; c.beginPath(); c.arc(-6, 0, 12.6, -1.0, 1.0); c.stroke();
      limb(c, -0.5, -2, -0.5, 2, 2.8, "#3a2a1a");
      const tx = -6 + Math.cos(1.1) * 12, ty = Math.sin(1.1) * 12, sx = -6 - dr * 8;
      limb(c, tx, -ty, sx, 0, 0.6, "#e8e0d0"); limb(c, sx, 0, tx, ty, 0.6, "#e8e0d0");
      if (dr > 0.05) { limb(c, sx, 0, 8, 0, 0.9, "#c8a070"); poly(c, [8, -1.6, 11, 0, 8, 1.6], "#e8e0d8"); poly(c, [sx, -1.2, sx + 2.5, 0, sx, 1.2], "#c03a2a"); }
    },
    xbow(c, col, ext) {
      limb(c, -5, 0, 14, 0, 2.6, "#5a4030"); limb(c, -5, 1, -1, 2.5, 2.2, "#4a3020"); c.strokeStyle = "#6a5a4a"; c.lineWidth = 1.8; c.beginPath(); c.arc(10, 0, 8, -1.3, 1.3); c.stroke();
      limb(c, 4, 0, 10 + Math.cos(1.3) * 8, -Math.sin(1.3) * 8, 0.6, "#e8e0d0"); limb(c, 4, 0, 10 + Math.cos(1.3) * 8, Math.sin(1.3) * 8, 0.6, "#e8e0d0");
      if (!ext) { limb(c, 4, -0.8, 16, -0.8, 0.9, "#8a7a6a"); poly(c, [16, -2, 18.5, -0.8, 16, 0.4], "#d8d0c8"); }
    },
    knives(c) {
      poly(c, [0, -1, 9, 0, 0, 1], "#e0d8d0"); limb(c, -3, 0, 0, 0, 1.4, "#4a3a30"); poly(c, [-1, 2, 7, 3, -1, 4], "#c0b8b0"); limb(c, -3.5, 3, -1, 3, 1.2, "#4a3a30");
    },
    vial(c, col) {
      circ(c, 3, 0, 3.4, "#e8f0e0"); circ(c, 3, 0.4, 2.6, col); limb(c, 3, -3, 3, -5.4, 1.8, "#e0d8c0"); limb(c, 3, -5.2, 3, -6, 2, "#8a6a40"); circ(c, 2, -0.8, 0.7, "rgba(255,255,255,.8)"); glow(c, 3, 0, 6, "rgba(130,210,110,.5)");
    },
    staff(c, col, ext, t) {
      limb(c, -11, 0, 21, 0, 1.8, "#5a4a30"); for (let i = -8; i < 14; i += 5) limb(c, i, -1, i + 1, 1, 0.5, "#3a2a1a");
      c.strokeStyle = "#7a6440"; c.lineWidth = 1.4; c.beginPath(); c.arc(23, 0, 3.6, PI * 0.6, PI * 1.4, true); c.stroke();
      circ(c, 23, 0, 2.6, col || "#e8e070"); circ(c, 22.4, -0.7, 0.9, "#fffbe0"); glow(c, 23, 0, 9 + Math.sin(t * 6) * 1.2, "rgba(240,230,110,.6)");
    },
    web(c) { ell(c, 3, 0, 5, 3.5, "#d8d0dc"); ell(c, 2.4, -0.8, 3, 1.8, "#f0ecf4"); circ(c, 7, 0, 1.6, "#a8a0b0"); limb(c, 0, 0, -3, 2, 0.5, "#e0dce8"); },
    shield(c) {
      c.fillStyle = "#5a4a3a"; c.fillRect(-2, -12, 7, 24); c.fillStyle = "#8a7a62"; c.fillRect(-1, -11, 5, 22); limb(c, 1.5, -11, 1.5, 11, 1, "#c8a060"); limb(c, -1, -4, 4, -4, 0.8, "#6a5a48"); limb(c, -1, 4, 4, 4, 0.8, "#6a5a48"); for (const y of [-9, 0, 9]) circ(c, 3, y, 0.7, "#c8c0b0");
    },
    goldshield(c) { ell(c, 1, 0, 5, 11, "#a8701a"); ell(c, 1.5, 0, 3.8, 9.4, "#ffd27a"); ell(c, 2.2, -2, 1.4, 4, "rgba(255,255,230,.7)"); circ(c, 1.5, 0, 2, "#e0a040"); },
    thornshield(c) { ell(c, 1, 0, 5, 10, "#4a3a22"); ell(c, 1.5, 0, 3.6, 8.4, "#6a5a32"); for (let i = -8; i <= 8; i += 4) poly(c, [5, i - 1, 9, i, 5, i + 1], "#8a6a3a"); },
    _sonst(c, col, ext, t, icon) { if (Z.WICON && Z.WICON[icon]) Z.WICON[icon](c, col, t); }
  };
  WAFFENBILD.sickle = WAFFENBILD.sickles;
  /* zeichnet die Waffe am Ursprung, Griff am Ursprung, Klinge entlang +x */
  function weapon(c, icon, col, t, ext) {
    (WAFFENBILD[icon] || WAFFENBILD._sonst)(c, col, ext, t, icon);
  }
  Z.drawWeapon = weapon;
  /* Waffengattungen für die Haltung */
  const W2H = { dawn: 1, hammer: 1, scythe: 1, club: 1, anchor: 1, axe: 1, zweihaender: 1, kampfstab: 1, hellebarde: 1, spear: 1, staff: 1, eiszapfen: 1, laterne: 1 }; /* W38 Waffen: Laternenstab beidhändig */
  const DUAL = { sickles: 1, sickle: 1, scimitar: 1, fist: 1, stonefist: 1, krallen: 1 };
  const FISTS = { fist: 1, stonefist: 1, krallen: 1 };
  /* Wo liegt der zweite Griff entlang der Waffe (für die hintere Hand)? */
  const GRIP2 = { laterne: -6 /* W38 Waffen */, spear: -7, hellebarde: -7, kampfstab: -6, scythe: -5, staff: -6, eiszapfen: -6, dawn: -3, zweihaender: -3, hammer: -4, club: -3, anchor: -2, axe: -3 };

  /* ======================= EZEKIEL ======================= */
  /* Farben der Rüstung (bewusst warm: Schwarzrot, Knochen, Glut) */
  const EZ = {
    plate: "#241a1d", plate2: "#30242a", edge: "#4a3638", dark: "#160f11", leg: "#1c1416", leg2: "#241a1d",
    hood: "#8a1616", hood2: "#5e0f10", horn: "#140d0f", hornHi: "#3e2c2e", bone: "#d6c8ae", bone2: "#a89a80",
    belt: "#3a2a22", glow: "#ff6a1a", glowHi: "#ffc070", cloth: "#7a1414", cloth2: "#4e0c0e"
  };
  /* W91: Gefährten im vollen Bewegungs-Gerüst – schwung91.js setzt während des Zeichnens von Barradin/Friedrich/Echo
     Z.w91haut (Kopf, Rumpf, Schultern, Rolle) und tauscht Farben in EZ; ohne Z.w91haut zeichnet alles wie bisher */
  Z.w91EZ = EZ;
  const CAPE_N = 8, CAPE_L = 3.0;
  /* W30 Grafik: feinere Ezekiel-Animation (Landungen, Rutschen, Treffer je Richtung, Rolle, Umhang, Waffenspuren je Waffe, Leerlauf, Blick). Schalter Z.gfx.off.w30ez */
  const w30on = () => !(Z.gfx && Z.gfx.off && Z.gfx.off.w30ez);
  function capeInit(P) { P.cape = []; for (let i = 0; i < CAPE_N; i++) P.cape.push({ x: P.x + P.w / 2, y: P.y + 6 + i * CAPE_L, ox: P.x + P.w / 2, oy: P.y + 6 + i * CAPE_L }); }
  function capeWind(P, dt, pts, roll, wind, w30, damp) {
    /* Fahrtwind-Flattern (Welle läuft den Umhang hinunter) und Ruck beim Zurechtschütteln */
    const spd = Math.min(1, Math.abs(P.vx) / 160) + (P.onGround ? 0 : Math.min(0.6, Math.abs(P.vy) / 600));
    const kick = P.capeKick > 0 ? P.capeKick : 0;
    if (kick > 0) P.capeKick = Math.max(0, kick - dt * 1.4);
    for (let i = 1; i < CAPE_N; i++) {
      const p = pts[i]; const vx = (p.x - p.ox) * damp, vy = (p.y - p.oy) * damp;
      p.ox = p.x; p.oy = p.y;
      const f = i / CAPE_N;
      const flut = spd > 0.2 ? Math.sin(P.time * 17 - i * 1.1) * spd * f * 0.32 : 0;
      p.x += vx + (wind - P.face * (4 + 10 * Math.min(1, spd))) * dt * dt * 60; p.y += vy + 400 * dt * dt + flut;
      if (kick > 0) { p.x += Math.sin(P.time * 31 + i * 0.8) * kick * f * 0.9; p.y -= kick * f * 0.35; }
    }
    const bx = P.x + P.w / 2;
    for (let k = 0; k < 3; k++) for (let i = 1; i < CAPE_N; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, diff = (d - CAPE_L) / d;
      b.x -= dx * diff; b.y -= dy * diff;
      /* nicht vor den Körper schwingen */
      if (!roll && !P.dead) {
        if (P.face > 0 && b.x > bx - 1) b.x = U.lerp(b.x, bx - 1, 0.35);
        if (P.face < 0 && b.x < bx + 1) b.x = U.lerp(b.x, bx + 1, 0.35);
      }
      if (Z.world && Z.world.solidAt(b.x, b.y)) { b.y -= 1; }
      /* W30 Grafik: Biegesteifigkeit – kein Abknicken, die Welle läuft weich durch */
      if (w30 && i >= 2) { const a2 = pts[i - 2], ex = b.x - a2.x, ey = b.y - a2.y, dd = Math.hypot(ex, ey) || 1, mn = CAPE_L * 1.55; if (dd < mn) { const q = (mn - dd) / dd * 0.5; b.x += ex * q; b.y += ey * q; } }
    }
  }
  Z.capeUpdate = function (P, dt) {
    if (!P.cape || P.cape.length !== CAPE_N) capeInit(P);
    const pts = P.cape;
    const roll = P.rollT > 0;
    /* Ansatzpunkt: der Nacken der zuletzt gezeichneten Pose (sonst Näherung) */
    const A = P.capeA;
    let ax, ay;
    if (A && !roll) { ax = A.x; ay = A.y; }
    else { ax = P.x + P.w / 2 - P.face * 3; ay = P.y + (roll ? P.h - 9 : P.crouch ? 4 : 7); }
    pts[0].x = ax; pts[0].y = ay;
    /* Wind: Grundwind + Böen; Fahrtwind entsteht von selbst durch die Verlet-Trägheit */
    /* Böen draußen kräftiger als drinnen; dazu sanftes Atmen des Stoffs */
    const outside = !!(Z.level && (Z.level.out || (Z.biome && Z.biome.open)));
    const gust = (Math.sin(P.time * 2.3) * 8 + Math.sin(P.time * 5.7 + 1) * 3 + Math.sin(P.time * 0.7) * 4) * (outside ? 1 : 0.45);
    /* W11 R17: Zugluft aus Schächten (effekte.js setzt Z.zugWind im Raum des Spielers) */
    const wind = (Z.windX || 0) + gust + (Z.zugWind || 0);
    /* W11 R17: Absprung reißt den Umhang nach unten, Landung lässt ihn nachsacken und kurz aufschlagen */
    const airNow = !P.onGround;
    if (P._capeAir !== undefined && airNow !== P._capeAir) {
      const jump = airNow && P.vy < -150, land = !airNow && (P._capeVy || 0) > 250;
      if (jump || land) for (let i = 1; i < CAPE_N; i++) { const f = i / CAPE_N, q = pts[i]; if (jump) q.oy -= 2.2 * f; else { q.oy -= 1.6 * f; q.ox += P.face * 1.2 * f; } }
    }
    P._capeAir = airNow; P._capeVy = P.vy;
    const w30 = w30on(); /* W30 Grafik: träger, schwingt länger nach; beim Wenden schwingt er herum statt umzuklappen */
    const damp = w30 ? (P.onGround ? 0.93 : 0.95) : P.onGround ? 0.9 : 0.93;
    if (w30 && P._capeFace != null && P._capeFace !== P.face && !roll) for (let i = 1; i < CAPE_N; i++) { const f = i / CAPE_N; pts[i].ox += P.face * 2.4 * f; pts[i].oy += 0.8 * f; }
    P._capeFace = P.face;
    capeWind(P, dt, pts, roll, wind, w30, damp);
  };
  function drawCape(c, P, alpha, time, glowK) {
    const pts = P.cape; if (!pts) return;
    const N = pts.length, w0 = 7.6;
    const col0 = (Z.capeCol && Z.capeCol[0]) || "#8a1414", col1 = (Z.capeCol && Z.capeCol[1]) || "#4a0a0c";
    c.save(); c.globalAlpha = alpha;
    const L = CL, R = CR;
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[Math.min(N - 1, i + 1)], r0 = pts[Math.max(0, i - 1)];
      const dx = q.x - r0.x, dy = q.y - r0.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      const w = w0 * (0.5 + i / N * 0.75) * (i === 0 ? 0.8 : 1);
      L[i * 2] = p.x + nx * w * 0.5; L[i * 2 + 1] = p.y + ny * w * 0.5; R[i * 2] = p.x - nx * w * 0.5; R[i * 2 + 1] = p.y - ny * w * 0.5;
    }
    /* Grundfläche */
    const outline = () => {
      c.beginPath(); c.moveTo(L[0], L[1]);
      for (let i = 1; i < N; i++) c.lineTo(L[i * 2], L[i * 2 + 1]);
      /* ausgefranster Saum */
      const lx = L[(N - 1) * 2], ly = L[(N - 1) * 2 + 1], rx = R[(N - 1) * 2], ry = R[(N - 1) * 2 + 1];
      for (let k = 0; k <= 6; k++) { const t = k / 6; c.lineTo(lp(lx, rx, t) + Math.sin(P.time * 9 + k * 1.7) * 0.6, lp(ly, ry, t) + (k % 2 ? 2.6 + Math.sin(P.time * 7 + k) * 0.6 : -0.4)); }
      for (let i = N - 1; i >= 0; i--) c.lineTo(R[i * 2], R[i * 2 + 1]);
      c.closePath();
    };
    c.fillStyle = col1; outline(); c.fill();
    /* hellere Außenseite: schmalerer Streifen auf der Körperseite */
    c.fillStyle = col0; c.beginPath(); c.moveTo(L[0], L[1]);
    for (let i = 1; i < N; i++) c.lineTo(lp(L[i * 2], R[i * 2], 0.08), lp(L[i * 2 + 1], R[i * 2 + 1], 0.08));
    for (let i = N - 1; i >= 0; i--) c.lineTo(lp(L[i * 2], R[i * 2], 0.62 - i * 0.04), lp(L[i * 2 + 1], R[i * 2 + 1], 0.62 - i * 0.04));
    c.closePath(); c.fill();
    /* Faltenlinien (Stufe 0: weggelassen – unter einem Pixel breit) */
    if (!(Z.gq && Z.gq.lean && !Z.sprOff)) {
      c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.6; c.beginPath();
      for (let i = 2; i < N; i++) { const m = 0.35 + 0.25 * Math.sin(i * 1.9); c.moveTo(lp(L[i * 2 - 2], R[i * 2 - 2], m), lp(L[i * 2 - 1], R[i * 2 - 1], m)); c.lineTo(lp(L[i * 2], R[i * 2], m + 0.05), lp(L[i * 2 + 1], R[i * 2 + 1], m + 0.05)); }
      c.stroke();
    }
    /* W30 Grafik: Saumborte und Zeichen in der Umhangfarbe (Härte-/Erfolgs-Umhänge sehen sich so ähnlicher) */
    if (w30on() && Z.capeCol && Z.capeCol[0] && Z.capeCol[0] !== "#8a1414" && !(Z.gq && Z.gq.lean)) {
      const trim = Z.capeCol[2] || capeTrim(col0, col1);
      c.strokeStyle = trim; c.lineWidth = 0.9; c.beginPath();
      for (let k = 0; k <= 6; k++) { const t = k / 6, i0 = (N - 2) * 2, i1 = (N - 1) * 2; const x = lp(lp(L[i0], L[i1], 0.75), lp(R[i0], R[i1], 0.75), t), y = lp(lp(L[i0 + 1], L[i1 + 1], 0.75), lp(R[i0 + 1], R[i1 + 1], 0.75), t); k ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      const i = 4, mx = lp(L[i * 2], R[i * 2], 0.4), my = lp(L[i * 2 + 1], R[i * 2 + 1], 0.4);
      c.fillStyle = trim; c.beginPath(); c.moveTo(mx, my - 1.5); c.lineTo(mx + 1.1, my); c.lineTo(mx, my + 1.5); c.lineTo(mx - 1.1, my); c.closePath(); c.fill();
    }
    /* glühende Darkin-Rune auf dem Umhang */
    if (glowK > 0.05 && !Z.w91haut /* W91: nicht bei Gefährten */) {
      const i = 3, mx = lp(L[i * 2], R[i * 2], 0.45), my = lp(L[i * 2 + 1], R[i * 2 + 1], 0.45);
      const pu = (0.45 + 0.35 * Math.sin(time * 3)) * glowK;
      c.strokeStyle = "rgba(255,110,40," + pu.toFixed(3) + ")"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(mx, my - 1.6); c.lineTo(mx, my + 1.6); c.moveTo(mx - 1.2, my - 0.4); c.lineTo(mx, my + 0.6); c.lineTo(mx + 1.2, my - 0.4); c.stroke();
    }
    c.restore();
  }
  const CL = new Array(32).fill(0), CR = new Array(32).fill(0);
  /* W30 Grafik: Borte = hellere Umhangfarbe, bei hellen Umhängen die dunkle Gegenfarbe (kein Blau: Blauanteil gedeckelt) */
  const TRIM = new Map();
  function capeTrim(a, b) {
    const k = a + b; let r = TRIM.get(k); if (r) return r;
    const h = x => { const n = parseInt(String(x).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const A = h(a), B = h(b), lum = A[0] * 0.3 + A[1] * 0.59 + A[2] * 0.11;
    let c = lum > 150 ? B.map(v => v * 0.8) : A.map(v => Math.min(255, v * 1.5 + 40));
    c[2] = Math.min(c[2], Math.max(c[0], c[1]));
    r = "rgb(" + c.map(v => v | 0).join(",") + ")"; TRIM.set(k, r); return r;
  }

  /* ---------- Posen ---------- */
  /* Geblendete Pose-Werte: Hüfte (hx,hy), Rumpfneigung, Kopfneigung, Füße (relativ zu den Füßen-Ursprung),
     Hände (relativ zur jeweiligen Schulter), Zehenwinkel, Wappenrock-Schwung */
  const PK = ["hx", "hy", "lean", "head", "fFx", "fFy", "fBx", "fBy", "toeF", "toeB", "hFx", "hFy", "hBx", "hBy", "tab"];
  const PST = new WeakMap();
  function pstate(P) { let s = PST.get(P); if (!s) { s = { cur: null, from: null, key: "", bt: 0, bd: 0.1, lt: null, deadT0: null }; PST.set(P, s); } return s; }
  const TG = {}; /* Ziel-Pose (wird jedes Bild neu befüllt) */
  const WI = {}; /* Waffen-Info für das aktuelle Bild */
  const L1 = 5.2, L2 = 5.0, T1 = 6.8, T2 = 6.6; /* Ober-/Unterarm, Ober-/Unterschenkel */
  /* Hand relativ zur Schulter aus Winkeln (s: Oberarm, 0 = nach vorn, PI/2 = nach unten; e: Ellbogen relativ) */
  function setH(T, side, s, e, r) {
    const k = r == null ? 1 : r;
    T["h" + side + "x"] = (Math.cos(s) * L1 + Math.cos(s + e) * L2) * k;
    T["h" + side + "y"] = (Math.sin(s) * L1 + Math.sin(s + e) * L2) * k;
  }
  function poseBase(T) {
    T.hx = 0; T.hy = -12.8; T.lean = 0.04; T.head = 0; T.fFx = 3; T.fFy = 0; T.fBx = -3; T.fBy = 0; T.toeF = 0; T.toeB = 0; T.tab = 0;
    setH(T, "F", PI / 2 - 0.15, -0.35); setH(T, "B", PI / 2 + 0.2, -0.3);
    T.eF = -1; T.eB = -1; T.key = "idle"; T.rot = 0; T.rotY = -13; T.sx = 1; T.sy = 1; T.tuck = 0; T.blendD = 0.1;
  }
  /* Fußbahn im Lauf: Bodenkontakt (Fuß wandert unter dem Körper nach hinten), dann Schwung mit Fersenheben */
  const ST = 0.3;
  function runFoot(u, amp, out) {
    if (u < ST) { const s = u / ST; out[0] = lp(6.2, -6.2, s) * amp; out[1] = 0; out[2] = s > 0.7 ? (s - 0.7) * 1.6 : 0; }
    else {
      const s = (u - ST) / (1 - ST);
      out[0] = lp(-6.2, 6.6, eio(s)) * amp; out[1] = -Math.pow(Math.sin(PI * Math.pow(s, 0.8)), 1.1) * 5.6 * amp - (s < 0.35 ? s * 3 : 0) * amp;
      out[2] = s < 0.5 ? 0.9 - s : -0.25;
    }
    return out;
  }
  const FA = [0, 0, 0], FB = [0, 0, 0];

  function poseHaltung(T, P, time, S, A, act, speed, run) {
    /* ---- Boden / Luft: Grundhaltung ---- */
    if (P.onGround) {
      if (P.crouch) {
        T.key = "crouch"; T.hy = -7.4; T.lean = 0.42; T.head = -0.3; T.fFx = 4.4; T.fBx = -3.2; T.toeB = 0.5;
        setH(T, "F", 0.8, -0.8); setH(T, "B", 1.1, -0.5);
        if (speed > 8) { const u = (A.run * 0.9) % 1; runFoot(u, 0.45, FA); runFoot((u + 0.5) % 1, 0.45, FB); T.fFx = 2.6 + FA[0]; T.fFy = FA[1] * 0.6; T.fBx = -2 + FB[0]; T.fBy = FB[1] * 0.6; T.hy = -7.4 - Math.abs(Math.sin(u * TAU)) * 0.4; T.key = "crawl"; }
      } else if (run) {
        const amp = cl(speed / 156, 0.45, 1);
        const u = (A.run * 0.5) % 1, f = (u * 2) % 1;
        runFoot(u, amp, FA); runFoot((u + 0.5) % 1, amp, FB);
        T.key = "run"; T.fFx = FA[0] + 0.6; T.fFy = FA[1]; T.toeF = FA[2]; T.fBx = FB[0] - 0.4; T.fBy = FB[1]; T.toeB = FB[2];
        T.hy = -12.5 + Math.cos(TAU * (f - ST / 2)) * 1.0 * amp; T.hx = 0.6 * amp;
        T.lean = 0.08 + 0.18 * amp + Math.sin(TAU * f) * 0.03; T.head = -0.12 * amp;
        const sw = Math.cos(TAU * u) * 0.95 * amp;
        setH(T, "F", PI / 2 + sw, -1.35 * amp - 0.2); setH(T, "B", PI / 2 - sw, -1.35 * amp - 0.2);
        T.tab = -0.7 * amp;
      } else {
        /* Stehen: Atmen und leichte Gewichtsverlagerung */
        const br = Math.sin(A.t * 2.2), sw = Math.sin(A.t * 0.9);
        T.hx = sw * 0.35; T.hy = -12.7 + br * 0.22; T.lean = 0.05 + br * 0.012; T.head = -0.04 + Math.sin(A.t * 0.6) * 0.05;
        T.fFx = 3.2; T.fBx = -3.1; T.tab = Math.sin(A.t * 1.3) * 0.08;
        setH(T, "F", PI / 2 - 0.18 + br * 0.03, -0.4); setH(T, "B", PI / 2 + 0.22 - br * 0.03, -0.3);
        if (P.lookDown) { T.key = "look"; T.hy = -10.6; T.lean = 0.3; T.head = 0.45; T.fFx = 3.6; }
        else if (P.lookUp) { T.key = "look"; T.head = -0.45; T.lean = -0.06; }
      }
      /* Landung: Stauchung über gebeugte Knie, Füße bleiben am Boden */
      const ld = A.land || 0;
      if (ld > 0.02 && !P.crouch) {
        const k = ld * (run ? 0.55 : 1);
        T.hy += k * 5.5; T.lean += k * 0.32; T.head -= k * 0.15;
        if (!run) { T.fFx = lp(T.fFx, 4.2, k); T.fBx = lp(T.fBx, -3.8, k); setH(T, "F", lp(PI / 2 - 0.18, 0.9, k), -0.5); setH(T, "B", lp(PI / 2 + 0.2, 1.3, k), -0.2); }
      }
      /* W30 Grafik: schwere Landung – tief in die Knie, vordere Hand stützt sich am Boden ab, dann aufrichten */
      if (w30on() && !P.crouch && !act && (S.landV || 0) > 430 && S.landT < 0.42) {
        const k = 1 - eio(cl(S.landT / 0.42, 0, 1)), hv = cl((S.landV - 430) / 300, 0.4, 1) * k;
        T.key = run ? T.key : "landH"; T.blendD = 0.03;
        T.hy = lp(T.hy, -7.2, hv); T.lean = lp(T.lean, 0.62, hv); T.head = lp(T.head, 0.15, hv);
        if (!run) { T.fFx = lp(T.fFx, 5.6, hv); T.fBx = lp(T.fBx, -4.8, hv); T.toeB = lp(T.toeB, 0.9, hv); setH(T, "F", lp(PI / 2, 1.25, hv), lp(-0.4, 0.15, hv)); setH(T, "B", lp(PI / 2 + 0.2, PI / 2 + 1.3, hv), -0.4); }
      }
      /* W30 Grafik: Abbremsen beim Richtungswechsel – Füße stemmen sich, Oberkörper lehnt in die neue Richtung */
      const hd = P === Z.player && Z.input && Z.input.held, want = hd ? (hd.right ? 1 : 0) - (hd.left ? 1 : 0) : 0;
      if (w30on() && !act && !P.crouch && speed > 80 && want && Math.sign(want) !== Math.sign(P.vx)) {
        const k = cl((speed - 80) / 90, 0.3, 1), back = Math.sign(P.vx) !== Math.sign(P.face || 1); /* rutscht rückwärts zur Blickrichtung */
        T.key = "skid"; T.blendD = 0.06;
        T.hy = -11 + (1 - k) * 1.2; T.lean = back ? 0.34 * k : -0.3 * k; T.head = back ? -0.1 : 0.05; T.hx = back ? 0.9 : -0.9;
        T.fFx = back ? 3.2 : 6.4; T.fFy = 0; T.fBx = back ? -6.6 : -2.4; T.fBy = 0; T.toeF = back ? 0.2 : -0.5; T.toeB = back ? 0.7 : 0.2;
        setH(T, "F", back ? 0.6 : -0.6, -0.5); setH(T, "B", back ? -2.4 : PI - 0.4, 0.3); T.tab = back ? -0.6 : 0.6;
        if (!lowGfx() && Math.random() < (S.pdt || 0) * 26) { const fx = P.x + P.w / 2 - Math.sign(P.vx) * 3; Z.fx.p({ x: fx, y: P.y + P.h - 1, vx: P.vx * 0.3 + (Math.random() - 0.5) * 20, vy: -15 - Math.random() * 20, life: 0.35, size: 1.8, col: Z.dustCol || "#8a7a70", kind: "smoke", a: 0.55 }); if (Math.random() < 0.3) Z.fx.p({ x: fx, y: P.y + P.h - 1, vx: P.vx * 0.4, vy: -40, life: 0.2, size: 1, col: "#ffd8a0", kind: "spark", add: true, g: 300 }); }
      }
    } else {
      /* in der Luft */
      const vy = P.vy;
      T.key = "air";
      if ((P.jumpT || 0) < 0.08 && vy < -150) {
        T.key = "takeoff"; T.blendD = 0.05; T.hy = -13.6; T.lean = 0.1; T.fFx = 1.4; T.fFy = 0.8; T.fBx = -2.6; T.fBy = 1.8; T.toeF = 0.9; T.toeB = 1.0;
        setH(T, "F", -1.1, -0.4); setH(T, "B", -1.9, -0.2); T.head = -0.2;
      } else if (vy < -70) {
        T.hy = -13.2; T.lean = 0.12; T.fFx = 3.6; T.fFy = -5; T.toeF = 0.3; T.fBx = -2.2; T.fBy = 0.6; T.toeB = 0.8; T.head = -0.15;
        setH(T, "F", -0.5, -0.9); setH(T, "B", PI / 2 + 0.95, -0.5); T.tab = 0.4;
      } else if (vy < 130) {
        T.key = "apex"; T.hy = -13; T.lean = 0.1; T.fFx = 3.2; T.fFy = -4.2; T.fBx = -0.8; T.fBy = -2.6; T.toeB = 0.6;
        setH(T, "F", 0.1, -0.6); setH(T, "B", PI - 0.5, 0.3); T.tab = 0.2;
      } else {
        const k = cl((vy - 130) / 300, 0, 1);
        T.key = "fall"; T.hy = -13; T.lean = 0.06; T.fFx = 3.2; T.fFy = lp(-2.4, 0.4, k); T.fBx = -2.4; T.fBy = lp(-1.2, -0.4, k); T.toeF = -0.2; T.toeB = 0.4;
        setH(T, "F", -0.8 - k * 0.5, -0.7 + Math.sin(time * 14) * 0.15 * k); setH(T, "B", -2.3 - k * 0.3, 0.4 - Math.sin(time * 13) * 0.15 * k); T.head = -0.12 - 0.12 * k; T.tab = -0.6;
      }
      /* Doppelsprung: Salto vorwärts */
      if (P.airJumps === 0 && (P.jumpT || 0) < 0.34 && vy < 200 && !P.plunge) {
        const k = cl(P.jumpT / 0.34, 0, 1);
        T.key = "flip"; T.blendD = 0.04; T.rot = eo(k) * TAU; T.rotY = -12;
        const tk = Math.sin(k * PI);
        T.fFx = lp(T.fFx, 3, tk); T.fFy = lp(T.fFy, -7, tk); T.fBx = lp(T.fBx, 0.5, tk); T.fBy = lp(T.fBy, -6, tk);
        T.hFx = lp(T.hFx, 4, tk); T.hFy = lp(T.hFy, 6, tk); T.hBx = lp(T.hBx, 3, tk); T.hBy = lp(T.hBy, 7, tk); T.head = lp(T.head, 0.4, tk);
      }
      if (P.plunge) {
        T.key = "plunge"; T.blendD = 0.05; T.hy = -14; T.lean = 0.15; T.head = 0.35; T.fFx = 2; T.fFy = -6; T.fBx = -1.5; T.fBy = -4.5; T.toeF = 0.6; T.toeB = 0.8; T.tab = 0.8;
      }
      if (P.grapple) { T.key = "grapple"; setH(T, "F", -0.4, 0); T.lean = 0.3; }
    }
  }
  function poseWaffe(T, P, time, S, act, run) {
    /* ---- Waffen und Handlungen ---- */
    const curW = act && act.d && (act.type === "melee" || act.type === "shot" || act.type === "charge" || act.type === "shield" || act.type === "shieldDown") ? act.d : null;
    if (curW) { WI.icon = curW.icon; WI.col = curW.col; }
    if (curW && act.type === "melee" && act.def && act.def.up) poseUp(T, P, act, time);
    else if (curW && act.type === "melee" && act.bash) poseBash(T, P, act);
    else if (curW && act.type === "melee") poseMelee(T, P, act, time);
    else if (curW && act.type === "shot") poseShot(T, P, act, time);
    else if (curW && act.type === "charge") poseCharge(T, P, act, time);
    else if (curW && (act.type === "shield" || act.type === "shieldDown")) poseShield(T, P, act);
    else if (act && act.type === "skill") poseSkill(T, P, act);
    else if (!P.ledge) restWeapon(T, P, run, time);
    if (P.plunge) {
      const it = P.plungeItem, d = it ? Z.WEAPONS[it.id] : Z.WEAPONS.faeuste;
      if (d) { WI.icon = d.icon; WI.col = d.col; WI.icon2 = null; }
      setH(T, "F", 1.25, -0.2); setH(T, "B", 1.35, -0.3); WI.ang = PI / 2 - 0.05; WI.grip2 = d && W2H[d.icon] ? (GRIP2[d.icon] || -3) : null;
    }
    if (!act && !P.plunge && !P.ledge && !P.climbing) poseExtras(T, P, time, S, run);
    else { S.idleT = 0; S.gest = null; }
  }
  function poseTreffer(T, P, time, S) {
    /* ---- Treffer ---- */
    if (P.hurtT > 0 || P.grabbed) {
      const k = P.grabbed ? 0.7 + Math.sin(time * 22) * 0.3 : cl(P.hurtT / 0.2, 0, 1);
      T.key = P.grabbed ? "grabbed" : "hurt"; T.blendD = 0.03;
      if (w30on() && !P.grabbed && S.hurtDir > 0) {
        /* W30 Grafik: Treffer von hinten – nach vorn gestoßen, Kopf eingezogen, Arme fangen ab */
        T.lean = lp(T.lean, 0.62, k); T.hx += 1.8 * k; T.head = lp(T.head, 0.45, k); T.hy += 1.2 * k;
        setH(T, "F", lp(PI / 2, 0.5, k), -0.3); setH(T, "B", lp(PI / 2, -0.4, k), -0.6);
      } else {
      T.lean = lp(T.lean, -0.42, k); T.hx -= 1.8 * k; T.head = lp(T.head, -0.55, k);
      setH(T, "F", lp(PI / 2, -2.2, k), 0.5); setH(T, "B", lp(PI / 2, PI + 0.4, k), 0.3);
      }
      if (P.onGround) { T.fFx = lp(T.fFx, 4.5, k); T.fFy = lp(T.fFy, -2.8, k); T.hy += 0.8 * k; }
      WI.hurt = k;
    } else WI.hurt = 0;
  }
  /* Zielpose aus dem Spielerzustand. Liefert Waffen-Info in WI. */
  function computePose(T, P, time, S) {
    const A = P.anim, act = P.act;
    poseBase(T);
    WI.icon = null; WI.col = "#fff"; WI.ang = 0; WI.ext = 0; WI.icon2 = null; WI.ang2 = 0; WI.grip2 = null; WI.hand2Icon = null; WI.back = null; WI.glowHand = null; WI.shieldBack = null; WI.bowDraw = 0; WI.punchBack = false; WI.hand2Col = null; WI.hurt = 0; WI.flask = 0; WI.wallHands = false; WI.headTurn = 0;
    const speed = Math.abs(P.vx);
    const run = P.onGround && speed > 30 && !(act && act.phase !== "post" && act.type !== "shield" && act.type !== "charge");
    const dead = P.dead;
    /* ---- Tod ---- */
    if (dead) {
      if (S.deadT0 == null) S.deadT0 = time;
      const kd = time - S.deadT0;
      const k1 = eo(cl(kd / 0.28, 0, 1)), k2 = cl((kd - 0.28) / 0.42, 0, 1);
      T.key = "dead"; T.blendD = 0.08;
      T.hy = lp(-12.8, -6.6, k1); T.lean = lp(0.2, 0.75, k1); T.head = lp(-0.3, 0.6, k1); T.fFx = 3.5; T.fBx = -2.5; T.toeB = 0.8 * k1;
      setH(T, "F", PI / 2 - 0.5 * k1, -0.2); setH(T, "B", PI / 2 - 0.2, -0.1);
      if (k2 > 0) { const kk = eb(k2); T.rot = kk * 0.84; T.rotY = -1.5; T.hy = lp(-6.6, -5.6, k2); T.fFx = lp(3.5, 1.5, k2); T.fBx = lp(-2.5, -4, k2); setH(T, "F", lp(PI / 2 - 0.5, -0.2, k2), -0.1); setH(T, "B", lp(PI / 2 - 0.2, 0.1, k2), 0); T.head = lp(0.6, 0.2, k2); }
      return;
    }
    S.deadT0 = null;
    /* ---- Leiter ---- */
    if (P.climbing) {
      const ph = (A.climb || 0) * TAU, s = Math.sin(ph);
      T.key = "climb"; T.hy = -13.6 - s * 0.3; T.lean = -0.04; T.head = -0.25;
      T.fFx = 2.2; T.fFy = -1.5 - 3 * (0.5 + 0.5 * s); T.fBx = 1.2; T.fBy = -1.5 - 3 * (0.5 - 0.5 * s); T.toeF = 0.3; T.toeB = 0.3;
      T.hFx = 2.4; T.hFy = -5.5 + 3 * s; T.hBx = 1.6; T.hBy = -5.5 - 3 * s; T.eF = -1; T.eB = -1;
      return;
    }
    /* ---- Kante hochziehen ---- */
    if (P.ledge) {
      const l = P.ledge, k = cl(l.t / (l.dur || 0.17), 0, 1);
      const cx = P.x + P.w / 2, fy = P.y + P.h;
      const edgeX = P.face > 0 ? l.x1 - 1 : l.x1 + P.w + 1;
      const ex = (edgeX - cx) * P.face, ey = (l.y1 + P.h) - fy;
      T.key = "ledge"; T.blendD = 0.04;
      T.lean = lp(0.15, 0.45, k); T.head = -0.2 + k * 0.3; T.hy = -13.2;
      /* Hände greifen die Kante (relativ zur Schulter wird unten in der Zeichnung umgerechnet) */
      T.handAbsF = [ex + 1.5, ey]; T.handAbsB = [ex + 0.5, ey];
      if (k < 0.45) { T.fFx = 2.5; T.fFy = -1 - k * 6; T.fBx = -1; T.fBy = 0.5; T.toeF = 0.6; T.toeB = 0.8; }
      else { const kk = (k - 0.45) / 0.55; T.fFx = lp(ex - 1, 3, kk); T.fFy = lp(ey, 0, kk); T.fBx = lp(-1, -3, kk); T.fBy = lp(0, 0, kk); T.hy = lp(-9, -12.8, kk); T.lean = lp(0.5, 0.1, kk); }
      return;
    }
    poseHaltung(T, P, time, S, A, act, speed, run);
    poseWaffe(T, P, time, S, act, run);
    /* ---- Trank ---- */
    if (P.drinkT > 0) {
      const k = Math.sin(cl(1 - P.drinkT / 0.42, 0, 1) * PI);
      T.key = T.key + "|drink"; T.head = lp(T.head, -0.5, k); T.hFx = lp(T.hFx, 3, k); T.hFy = lp(T.hFy, -3.2, k); WI.flask = k;
      WI.icon = null; WI.icon2 = null;
    } else WI.flask = 0;
    poseTreffer(T, P, time, S);
  }

  /* ---- Wandkontakt und Leerlauf-Gesten ---- */
  function heldAny() { const h = Z.input && Z.input.held; if (!h) return false; for (const k in h) if (h[k]) return true; return false; }
  /* Gesten im Leerlauf: u = Fortschritt 0–1, env = weiches Ein- und Ausblenden */
  const GESTEN = {
    shoulder(T, P, u, env) {
      /* Waffe schultern (Einhänder) bzw. Zweihänder vor sich aufstützen */
      if (WI.icon && W2H[WI.icon]) {
        const tap = u > 0.35 && u < 0.5 ? Math.sin((u - 0.35) / 0.15 * PI) * 0.6 : 0; /* Waffe tippt auf den Boden */
        const hFx = lp(T.hFx, 5.6, env), hFy = lp(T.hFy, 4.4 - tap, env);
        T.hFx = hFx; T.hFy = hFy; WI.ang = angLp(WI.ang, PI / 2 - 0.12, env); WI.grip2 = lp(0, -2.5, env) || null;
        T.lean = lp(T.lean, 0.16, env); T.hx = lp(T.hx, -0.6, env); T.fBx = lp(T.fBx, -4.2, env);
      } else if (WI.icon) {
        const sw = Math.sin(u * PI * 3) * 0.08 * env;
        T.hFx = lp(T.hFx, 0.8, env); T.hFy = lp(T.hFy, -2.6, env); WI.ang = angLp(WI.ang, -2.75 + sw, env);
        setH(T, "B", lp(PI / 2 + 0.22, PI / 2 - 0.5, env), lp(-0.3, -1.6, env)); /* andere Hand in die Hüfte */
        T.lean = lp(T.lean, 0.0, env); T.head = lp(T.head, -0.12, env);
      } else { T.hFx = lp(T.hFx, 2.5, env); T.hFy = lp(T.hFy, 4.5, env); }
    },
    look(T, P, u, env) {
      /* umsehen: erst nach vorn in die Ferne, dann über die Schulter nach hinten */
      const a = u < 0.4 ? Math.sin(u / 0.4 * PI) : 0, b = u > 0.38 ? cl(Math.min((u - 0.38) / 0.12, (0.95 - u) / 0.12), 0, 1) : 0;
      T.head = lp(T.head, -0.22, a * env); T.lean = lp(T.lean, 0.0, env); T.hx += Math.sin(u * PI) * 0.4;
      WI.headTurn = eio(b); /* 0 = nach vorn, 1 = nach hinten */
      if (b > 0) { T.lean -= 0.04 * b; T.head += 0.08 * b; }
    },
    shake(T, P, u, env) {
      /* Umhang zurechtschütteln: Schultern zucken, Umhang bekommt einen Ruck */
      const s = Math.sin(u * PI * 4) * env;
      T.hy += -Math.abs(s) * 0.7; T.lean += s * 0.05; T.hx += s * 0.5;
      setH(T, "B", lp(PI / 2 + 0.22, PI / 2 + 1.1, env), -0.6 + s * 0.3);
      if (!P.capeKick || P.capeKick < 0.2) P.capeKick = 1;
    },
    inspect(T, P, u, env) {
      /* W30 Grafik: Waffe vor sich heben, drehen und die Schneide prüfen; ohne Waffe: Handschuh zurechtziehen */
      const s2 = Math.sin(u * PI * 2) * 0.35;
      if (WI.icon) { T.hFx = lp(T.hFx, 5.2, env); T.hFy = lp(T.hFy, -4.2, env); WI.ang = angLp(WI.ang, -0.6 + s2, env); T.head = lp(T.head, 0.12, env); T.lean = lp(T.lean, 0.06, env); WI.grip2 = null; setH(T, "B", lp(PI / 2 + 0.22, 0.4, env), lp(-0.3, -1.4, env)); }
      else { setH(T, "F", lp(PI / 2 - 0.18, 0.9, env), -1.2 + s2 * 0.5); setH(T, "B", lp(PI / 2 + 0.22, 0.6, env), -1.6); T.head = lp(T.head, 0.25, env); }
    },
    stretch(T, P, u, env) {
      /* W30 Grafik: Nacken kreisen, Schultern rollen */
      const a = u * TAU; T.head = lp(T.head, Math.sin(a) * 0.32, env); T.hx += Math.cos(a) * 0.4 * env; T.hy -= Math.abs(Math.sin(a)) * 0.3 * env;
      setH(T, "B", lp(PI / 2 + 0.22, PI / 2 + 0.5 + Math.sin(a + 1) * 0.2, env), -0.3);
    },
    breath(T, P, u, env) {
      /* tief durchatmen: Brust hebt sich, Kopf in den Nacken */
      const s = Math.sin(u * PI);
      T.hy -= s * 0.6 * env; T.lean = lp(T.lean, -0.04, s * env); T.head = lp(T.head, -0.3, s * env);
      setH(T, "F", lp(PI / 2 - 0.18, PI / 2 - 0.4, s * env), -0.4); setH(T, "B", lp(PI / 2 + 0.22, PI / 2 + 0.5, s * env), -0.3);
      if (WI.icon && !W2H[WI.icon]) WI.ang = Math.atan2(T.hFy, T.hFx) + 0.55;
    }
  };
  /* drückt er gerade gegen eine Wand? */
  function anWand(P) {
    const W = Z.world, h = Z.input && Z.input.held, push = h ? (h.right ? 1 : 0) - (h.left ? 1 : 0) : 0;
    if (!W || !push || push !== P.face || Math.abs(P.vx) >= 25 || P.crouch || P.hurtT > 0 || P.drinkT > 0) return false;
    const wx = P.face > 0 ? P.x + P.w + 1.5 : P.x - 1.5;
    return !!(W.solidAt(wx, P.y + P.h * 0.35) && W.solidAt(wx, P.y + P.h * 0.75));
  }
  /* am Boden: anstemmen; in der Luft: Hand und Fuß streifen die Wand */
  function wandPose(T, P, time, dt) {
    const wl = P.w / 2 + 0.6; /* Wandfläche, lokal */
    T.key = "wall"; T.blendD = 0.12;
    if (P.onGround) {
      const br = Math.sin(time * 5) * 0.25; /* angestrengtes Schieben */
      T.lean = 0.38; T.hx = -1.6; T.hy = -11.6 + br * 0.3; T.head = 0.05; T.fFx = 1.4; T.fBx = -6.2; T.toeB = 0.9; T.toeF = 0.2; T.tab = -0.3;
      T.handAbsF = [wl - 0.6, -17.2 + br * 0.4]; T.handAbsB = [wl - 0.9, -13.6 - br * 0.3]; WI.wallHands = true; if (WI.icon && !W2H[WI.icon]) WI.ang = -1.8; if (WI.icon2) WI.ang2 = -1.6;
    } else {
      const sl = cl(P.vy / 300, 0, 1);
      T.lean = 0.12; T.head = -0.15; T.fFx = wl - 2.2; T.fFy = -5; T.toeF = -0.6; T.fBx = -2; T.fBy = -1; T.toeB = 0.6;
      T.handAbsF = [wl - 0.6, -21 - sl * 1.5]; T.handAbsB = [-3, -9]; T.tab = 0.4; WI.wallHands = true; if (WI.icon && !W2H[WI.icon]) WI.ang = -1.3;
      /* Funken/Staub beim Rutschen an der Wand */
      if (P.vy > 120 && Math.random() < dt * 14 && !lowGfx()) Z.fx.p({ x: P.face > 0 ? P.x + P.w + 1 : P.x - 1, y: P.y + 5, vx: -P.face * 10, vy: -20, life: 0.4, size: 1.6, col: Z.dustCol || "#8a7a70", kind: "smoke", a: 0.6 });
    }
  }
  function poseExtras(T, P, time, S, run) {
    const dt = S.pdt || 0;
    if (anWand(P)) { wandPose(T, P, time, dt); S.idleT = 0; S.gest = null; return; }
    /* Leerlauf: nach einigen Sekunden Stillstand kleine Gesten */
    const still = P.onGround && !run && Math.abs(P.vx) < 5 && !P.crouch && !P.lookUp && !P.lookDown && !(P.hurtT > 0) && !(P.drinkT > 0) && T.key === "idle" && !heldAny();
    if (!still) { S.idleT = 0; S.gest = null; return; }
    S.idleT = (S.idleT || 0) + dt;
    if (!S.gest && S.idleT > (S.nextG || 3.4)) {
      const list = w30on() ? ["shoulder", "look", "shake", "inspect", "look", "breath", "stretch", "shoulder"] : ["shoulder", "look", "shake", "look", "shoulder", "breath"]; /* W30 Grafik: + Waffe prüfen, Nacken strecken */
      S.gi = ((S.gi == null ? -1 : S.gi) + 1) % list.length;
      S.gest = { k: list[S.gi], t: 0, d: list[S.gi] === "look" ? 3.0 : list[S.gi] === "shake" ? 1.6 : list[S.gi] === "stretch" ? 2.2 : 2.6 };
    }
    const G = S.gest; if (!G) return;
    G.t += dt;
    if (G.t >= G.d) { S.gest = null; S.idleT = 0; S.nextG = 4.5 + ((S.gi * 1.7) % 3); return; }
    const u = G.t / G.d, env = eio(cl(Math.min(u / 0.2, (1 - u) / 0.2), 0, 1));
    GESTEN[G.k](T, P, u, env);
  }

  /* Waffe in Ruhe: erste Waffe in der vorderen Hand, Schild auf dem Rücken */
  function restWeapon(T, P, run, time) {
    if (P.dead || P.climbing) return;
    const sl = P.slots || {};
    let main = null, shield = null;
    for (const s of ["a1", "a2"]) { const it = sl[s]; const d = it ? Z.WEAPONS[it.id] : null; if (!d) continue; if (d.kind === "shield") { if (!shield) shield = d; } else if (!main) main = d; }
    if (shield) WI.shieldBack = shield;
    if (!main || P.drinkT > 0) return;
    WI.icon = main.icon; WI.col = main.col;
    if (W2H[main.icon] && main.kind === "melee") {
      /* große Waffen ruhen auf der Schulter */
      const bob = run ? Math.sin(P.anim.run * PI) * 0.15 : Math.sin(P.anim.t * 2) * 0.04;
      setH(T, "F", 1.35 + bob * 0.5, -2.1); WI.ang = -2.35 + bob;
    } else if (main.icon === "bow" || main.icon === "xbow") {
      WI.ang = main.icon === "bow" ? 0.15 : Math.atan2(T.hFy, T.hFx) - 1.1;
    } else if (main.icon === "staff" || main.icon === "eiszapfen") {
      setH(T, "F", 1.0, -1.0); WI.ang = -1.45;
    } else {
      WI.ang = Math.atan2(T.hFy, T.hFx) + (run ? 0.75 : 0.55);
    }
    if (DUAL[main.icon]) { WI.icon2 = main.icon; WI.ang2 = Math.atan2(T.hBy, T.hBx) + 0.6; }
    if (!(Z.gfx.off && Z.gfx.off.haltung)) stance(T, P, main, run, time);
  }
  /* W11 R17: Haltung je Waffe in Ruhe und Lauf (nur am Boden, nicht geduckt/schauend) –
     Zweihänder: breiter, schwerer Stand und vorgebeugter Lauf; Stangenwaffen: aufrecht neben sich, im Lauf gesenkt;
     Dolche: tief, Klinge im Rückhandgriff; Rapier: En-garde mit erhobener hinterer Hand; Fäuste/Sicheln/Krallen:
     Deckung mit federndem Wippen; Bogen: Bogen gesenkt, Sehnenhand an der Hüfte; Stab: aufgestützt. */
  const POLE = { spear: 1, hellebarde: 1, kampfstab: 1, scythe: 1 };
  function stance(T, P, d, run, time) {
    if (!P.onGround || P.crouch || P.lookUp || P.lookDown || P.drinkT > 0 || (T.key !== "idle" && T.key !== "run")) return;
    const ic = d.icon, idle = T.key === "idle", br = Math.sin(time * 2.2);
    if (POLE[ic]) {
      if (idle) { setH(T, "F", 1.25, -1.5); WI.ang = -1.62 + br * 0.02; T.lean = 0.02; }
      else { setH(T, "F", 0.9, -1.1); WI.ang = -0.35; T.lean += 0.06; }
    } else if (W2H[ic] && d.kind === "melee" && ic !== "staff" && ic !== "eiszapfen") {
      if (idle) { T.fFx += 1; T.fBx -= 1; T.hy += 0.7; T.lean += 0.03; T.head = -0.05; }
      else T.lean += 0.1;
    } else if (ic === "dagger" || ic === "knives") {
      if (idle) { T.hy += 1.3; T.fFx += 0.8; T.fBx -= 0.6; T.lean += 0.12; setH(T, "F", 0.55, -1.25); setH(T, "B", 0.75, -1.6); WI.ang = 1.9 + br * 0.04; }
      else { T.lean += 0.1; WI.ang = 1.8; }
    } else if (ic === "rapier") {
      if (idle) { setH(T, "F", 0.2, -0.55); WI.ang = -0.22 + br * 0.03; setH(T, "B", -2.3, -1.1); T.fFx += 1.4; T.fBx -= 0.4; T.lean = -0.02; }
    } else if (DUAL[ic]) {
      const bob = idle ? Math.abs(Math.sin(time * 4.2)) * 0.6 : 0;
      setH(T, "F", 0.35, -1.85); setH(T, "B", 0.15, -1.95); T.hy += 0.6 + bob; T.lean += 0.08;
      if (idle) { T.fFx += 0.8; T.fBx -= 0.6; }
      WI.ang = Math.atan2(T.hFy, T.hFx) - 0.4; if (WI.icon2) WI.ang2 = Math.atan2(T.hBy, T.hBx) - 0.4;
    } else if (ic === "bow" || ic === "xbow") {
      if (idle) { setH(T, "B", PI / 2 - 0.5, -0.9); T.lean = 0.0; }
    } else if (ic === "staff" || ic === "eiszapfen") {
      if (idle) { setH(T, "F", 0.95, -0.75); WI.ang = -1.6; T.lean = 0.0; }
    } else if (d.kind === "melee") {
      if (!idle) WI.ang = Math.atan2(T.hFy, T.hFx) + 1.0;
    }
  }

  /* Ablauf eines Angriffs: Fortschritt 0–1 in Ausholen, Schlag und Nachschwung; je(a, b, c) wählt den Wert der laufenden Phase */
  function ablauf(act) {
    const def = act.def, ph = act.phase, k = dauer => cl(act.t / Math.max(0.01, dauer), 0, 1);
    return { ph, pre: ph === "pre" ? k(def.pre) : 1, act: ph === "act" ? k(def.act) : ph === "post" ? 1 : 0, post: ph === "post" ? k(def.post || 0.1) : 0, je: (a, b, c) => (ph === "pre" ? a : ph === "act" ? b : c) };
  }
  /* Stoß: Hand zurück an die Brust, dann gestreckt nach vorn; gibt den Waffenwinkel zurück */
  function stossPose(T, P, act, A) {
    const sm = act.def.smear, icon = act.d.icon, { je } = A, ang = sm.a0 * je(1, 1 - A.act, 1 - A.act) + sm.a1 * A.act;
    const reach = je(lp(0.55, 0.15, eo(A.pre)), lp(0.15, 1, eb(A.act)), lp(1, 0.75, A.post));
    T.hFx = lp(-1.5, 10.2, reach); T.hFy = lp(4.5, 0.8, reach) + ang * 6;
    T.lean = je(lp(0.05, -0.12, A.pre), lp(-0.12, 0.32, eo(A.act)), lp(0.32, 0.18, A.post));
    T.hx = je(-1 * A.pre, lp(-1, 2.2, eo(A.act)), lp(2.2, 1, A.post));
    if (P.onGround) { const st = je(0, eo(A.act), 1 - A.post * 0.4); T.fFx = lp(3.2, 7.4, st); T.fBx = lp(-3.6, -5.6, st); T.hy = lp(-12.4, -10.6, st); T.toeB = 0.5 * st; }
    if (W2H[icon]) WI.grip2 = GRIP2[icon] || -6;
    else if (icon === "rapier") setH(T, "B", -2.2, -0.9);
    else setH(T, "B", PI / 2 + 0.9, -0.6);
    WI.ext = 0;
    return ang;
  }
  /* Schwung: Arm folgt dem Waffenwinkel, der Körper lehnt sich zurück und wirft sich dann nach vorn */
  function schwungPose(T, P, act, A, time) {
    const def = act.def, sm = def.smear || { a0: -1, a1: 1 }, icon = act.d.icon, { ph, je } = A, dir = sm.a1 >= sm.a0 ? 1 : -1, heavy = !!(W2H[icon] || def.heavy), wind = sm.a0 - 0.5 * dir * (heavy ? 1.3 : 1);
    let ang = je(lp(sm.a0 + 0.25 * dir, wind, eo(A.pre)), lp(wind, sm.a1 + 0.18 * dir, eo(A.act)), lp(sm.a1 + 0.18 * dir, sm.a1 + 0.05 * dir, A.post));
    if (def.spin && ph === "act") ang = -PI + A.act * TAU;
    const reach = je(lp(8.6, 7.2, A.pre), lp(7.4, 10, eo(A.act)), lp(10, 9, A.post)), aa = cl(ang, -2.7, 2.2);
    T.hFx = Math.cos(aa) * reach; T.hFy = Math.sin(aa) * reach;
    const leanPre = (heavy ? -0.26 : -0.12) * (dir > 0 ? 1 : -0.4), leanAct = (heavy ? 0.42 : 0.26) * (dir > 0 ? 1 : 0.15);
    T.lean = je(lp(0.05, leanPre, eo(A.pre)), lp(leanPre, leanAct, eo(A.act)), lp(leanAct, 0.14, A.post));
    T.head = je(-0.1 * A.pre, 0.08, 0.08);
    T.hx = je(-1.2 * A.pre, lp(-1.2, 2, eo(A.act)), lp(2, 1, A.post));
    if (P.onGround) schrittPose(T, A, heavy, dir, time);
    if (W2H[icon]) WI.grip2 = GRIP2[icon] || -3; else zweiteHand(T, act, A, sm, dir, wind);
    if (def.spin && ph === "act") { const cs = Math.cos(A.act * TAU); T.sx = (cs < 0 ? -1 : 1) * Math.max(0.35, Math.abs(cs)); }
    if (def.dash && ph === "act") { T.lean = 0.5; T.hy = -10.2; T.fFx = 7; T.fBx = -7; T.toeB = 1; T.tab = -1; }
    return ang;
  }
  /* Ausfallschritt des Schwungs: Gewicht hinten, dann nach vorn; schwere Waffen gehen tiefer */
  function schrittPose(T, A, heavy, dir, time) {
    const { ph } = A, st = A.je(0, eo(A.act), 1 - A.post * 0.3), deep = heavy && dir > 0 ? 1 : 0.55, tief = heavy ? -11 : -12;
    T.fFx = lp(heavy ? 2.4 : 3, 7.2, st); T.fBx = lp(heavy ? -4.6 : -3.8, -5.4, st);
    T.hy = ph === "pre" ? lp(-12.6, tief, A.pre) : lp(tief, dir > 0 ? -12.6 + 3.6 * deep : -13.6, st);
    T.toeB = 0.6 * st; if (dir < 0 && ph !== "pre") T.toeF = 0.3 * st;
    if (ph === "pre" && heavy && A.pre > 0.6) T.hx += jit(time, 1) * 0.35; /* Zittern vor dem großen Schlag */
  }
  /* zweite Hand beim Schwung: Gegenfaust, zweite Klinge (folgt versetzt) oder freie Hand als Gegengewicht */
  function zweiteHand(T, act, A, sm, dir, wind) {
    const icon = act.d.icon, ungerade = (act.step || 0) % 2;
    if (FISTS[icon]) {
      if (ungerade === 1 && !act.def.heavy) { T.hBx = T.hFx + 2; T.hBy = T.hFy; setH(T, "F", 1.0, -2.2); WI.punchBack = true; T.lean += 0.08; } else setH(T, "B", 1.1, -2.1);
      WI.icon2 = icon;
    } else if (DUAL[icon]) {
      const lag = A.je(0, cl(A.act - 0.35, 0, 1) / 0.65, 1), a2 = A.ph === "pre" ? wind + 0.6 * dir : lp(wind + 0.6 * dir, sm.a1 + 0.5 * dir, eo(lag));
      T.hBx = Math.cos(a2) * 8.4 + 1.5; T.hBy = Math.sin(a2) * 8.4; WI.icon2 = icon; WI.ang2 = a2 + (ungerade ? 0.7 : -0.6);
    } else setH(T, "B", A.ph === "pre" ? PI / 2 - 0.6 : PI / 2 + 0.9, -0.7);
  }
  /* Peitsche: Arm über die Schulter zurück, dann Knall nach vorn */
  function peitschenPose(T, A) {
    if (A.ph === "pre") { const k = eo(A.pre); T.hFx = lp(4, -3.5, k); T.hFy = lp(4, -7.5, k); WI.ext = 0; return lp(0.3, -2.5, k); }
    const k = A.ph === "act" ? eo(A.act) : 1; T.hFx = lp(-3.5, 9.6, k); T.hFy = lp(-7.5, 1.2, k); WI.ext = 1; return lp(-2.5, 0.05, k);
  }
  /* Nahkampf: Ausholen (Körper spannt sich), Schlag (Ausfallschritt), Nachschwung */
  function poseMelee(T, P, act, time) {
    const stoss = !!(act.def.smear && act.def.smear.stab), A = ablauf(act);
    T.key = "melee" + (act.step || 0); T.blendD = 0.035;
    let ang = stoss ? stossPose(T, P, act, A) : schwungPose(T, P, act, A, time);
    if (act.d.icon === "whip") ang = peitschenPose(T, A);
    if (!P.onGround && !P.plunge) { T.fFx = 3.2; T.fFy = -4; T.fBx = -2.2; T.fBy = -0.5; T.toeB = 0.6; T.hy = -13; }
    WI.ang = ang;
    if (stoss && A.ph === "act") WI.ext = 0;
  }
  /* W7 Aufwärtsangriff: Ausholen (in die Knie, Waffe tief), Schlag (Körper streckt sich, Blick nach oben), Nachschwung.
     Gattungen aus kampf.js (def.cls): klinge, stich, faust, wucht, sense, stoss, peitsche, schild */
  function poseUp(T, P, act, time) {
    const d = act.d, def = act.def, icon = d.icon, cls = def.cls, two = !!W2H[icon], ph = act.phase;
    const { pre: kPre, act: kAct, post: kPost } = ablauf(act);
    const air = !P.onGround, rise = ph === "pre" ? 0 : ph === "act" ? eo(kAct) : 1 - kPost * 0.5;
    T.key = "up" + cls; T.blendD = 0.035;
    /* Körper: erst sammeln, dann nach oben strecken */
    T.lean = ph === "pre" ? lp(0.05, 0.22, eo(kPre)) : lp(0.22, -0.2, rise);
    T.head = ph === "pre" ? lp(-0.1, -0.3, kPre) : lp(-0.3, -0.62, rise);
    T.hx = ph === "pre" ? -0.6 * kPre : lp(-0.6, 0.6, rise);
    if (!air) {
      const crouch = ph === "pre" ? eo(kPre) : 1 - rise;
      T.hy = lp(-13.4, -10.6, crouch); T.fFx = lp(3.4, 4.4, crouch); T.fBx = lp(-3, -4.2, crouch); T.toeB = 0.6 * rise; T.toeF = 0.4 * rise;
    } else { T.fFx = 2.6; T.fFy = lp(-3, -1, rise); T.fBx = -1.8; T.fBy = lp(-2, 1.5, rise); T.toeB = 0.8; T.toeF = 0.5; T.hy = -13; }
    const hand = (aa, r) => { T.hFx = Math.cos(aa) * r; T.hFy = Math.sin(aa) * r; };
    let ang;
    if (cls === "stich" || cls === "stoss") {
      /* Stoß senkrecht nach oben: Hand von der Brust über den Kopf */
      const reach = ph === "pre" ? lp(0.4, 0.1, eo(kPre)) : ph === "act" ? lp(0.1, 1, eb(kAct)) : lp(1, 0.8, kPost);
      T.hFx = lp(2.5, 1.6, reach); T.hFy = lp(3, -10.2, reach); ang = -PI / 2 + lp(0.35, 0.1, reach);
      if (two) WI.grip2 = GRIP2[icon] || -6; else setH(T, "B", PI / 2 + 0.7, -0.6);
    } else if (cls === "peitsche") {
      if (ph === "pre") { T.hFx = lp(4, -2, eo(kPre)); T.hFy = lp(4, 6, eo(kPre)); ang = lp(0.3, 2.3, eo(kPre)); WI.ext = 0; }
      else { const k = ph === "act" ? eo(kAct) : 1; T.hFx = lp(-2, 2, k); T.hFy = lp(6, -9.6, k); ang = lp(2.3, -1.57, k); WI.ext = 1; }
      setH(T, "B", PI / 2 + 0.8, -0.6);
    } else if (cls === "schild") {
      const k = ph === "pre" ? 0 : ph === "act" ? eo(kAct) : 1 - kPost * 0.3;
      T.hFx = lp(5, 2.2, k); T.hFy = lp(3, -9.4, k); ang = lp(-0.1, -1.5, k);
      setH(T, "B", 0.9, -1.4);
    } else if (cls === "faust") {
      /* Aufwärtshaken: Faust tief, dann steil nach oben, andere Faust deckt */
      const k = ph === "pre" ? 0 : ph === "act" ? eb(kAct) : 1 - kPost * 0.2;
      T.hFx = lp(lp(3.5, 2, kPre), 3.6, k); T.hFy = lp(lp(3, 5, kPre), -9.6, k); ang = lp(0.5, -1.4, k);
      setH(T, "B", 1.1, -2.1); WI.icon2 = icon;
    } else {
      /* Bögen (Klinge, Wucht, Sense/Stab): von unten-vorn (bzw. hinten bei schweren Waffen) über den Kopf */
      const sm = def.smear || { a0: 0.9, a1: -2.5 }, heavy = cls === "wucht" || cls === "sense";
      const wind = heavy ? Math.min(2.6, sm.a0 + 0.7) : sm.a0 + 0.25, end = sm.a1 + 0.15;
      if (ph === "pre") ang = lp(0.6, wind, eo(kPre));
      else if (ph === "act") ang = lp(wind, end, eo(kAct));
      else ang = lp(end, end + 0.25, kPost);
      const reach = ph === "pre" ? lp(8.6, 7.4, kPre) : ph === "act" ? lp(7.4, 10, eo(kAct)) : lp(10, 9, kPost);
      hand(cl(ang, -2.7, 2.4), reach);
      if (two) WI.grip2 = GRIP2[icon] || -3;
      else if (DUAL[icon]) {
        const lag = ph === "act" ? cl(kAct - 0.35, 0, 1) / 0.65 : ph === "post" ? 1 : 0;
        const a2 = ph === "pre" ? wind + 0.4 : lp(wind + 0.4, end + 0.5, eo(lag));
        T.hBx = Math.cos(cl(a2, -2.7, 2.4)) * 8.4 + 1.5; T.hBy = Math.sin(cl(a2, -2.7, 2.4)) * 8.4; WI.icon2 = icon; WI.ang2 = a2 - 0.4;
      } else setH(T, "B", ph === "pre" ? PI / 2 - 0.4 : PI / 2 + 0.9, -0.7);
      if (ph === "pre" && heavy && kPre > 0.6) T.hx += jit(time, 1) * 0.3;
    }
    WI.ang = ang;
  }
  function poseBash(T, P, act) {
    const def = act.def, ph = act.phase;
    const k = ph === "pre" ? -cl(act.t / Math.max(0.01, def.pre), 0, 1) : ph === "act" ? 1 : 1 - cl(act.t / Math.max(0.01, def.post), 0, 1) * 0.6;
    T.key = "bash"; T.blendD = 0.03;
    const kk = Math.max(0, k);
    T.hFx = lp(3, 9, kk); T.hFy = lp(4, 3, kk); T.lean = k < 0 ? -0.15 : 0.35 * kk; T.hx = 2 * kk;
    if (P.onGround) { T.fFx = lp(3, 7, kk); T.fBx = lp(-3.5, -5.5, kk); T.hy = lp(-12, -10.8, kk); }
    setH(T, "B", PI / 2 + 0.7, -0.5); WI.ang = -0.1;
  }
  function poseShot(T, P, act, time) {
    if (act.up) return poseShotUp(T, P, act);
    const d = act.d, icon = d.icon, ph = act.phase;
    const def = act.def;
    const k = ph === "pre" ? cl(act.t / Math.max(0.01, def.pre), 0, 1) : ph === "act" ? 1 : 1 + cl(act.t / Math.max(0.01, def.post), 0, 1);
    /* k: 0..1 Ausholen, 1..2 Nachbewegung */
    T.key = "shot"; T.blendD = 0.04;
    if (P.onGround) { T.fFx = 4; T.fBx = -4; T.hy = -12.2; }
    if (icon === "bow" || icon === "xbow") {
      T.hFx = 9.6; T.hFy = -0.6; WI.ang = icon === "bow" ? -0.05 : 0;
      if (icon === "bow") { const dr = k <= 1 ? k : 0; WI.ext = dr; T.hBx = 9.6 - 6 - dr * 6 + 3; T.hBy = -1.2; if (k > 1) { T.hBx = -2 - (k - 1) * 2; T.hBy = 0; } }
      else { WI.grip2 = -4; if (k > 1) { const r = Math.sin(cl(k - 1, 0, 1) * PI); T.hFx -= r * 2; WI.ang = -0.3 * r; } }
      T.lean = -0.04; T.head = 0;
    } else if (icon === "knives" || icon === "schleuder" || icon === "web") {
      if (k <= 1) { T.hFx = lp(4, -4, eo(k)); T.hFy = lp(4, -6, eo(k)); WI.ang = lp(0.4, -2.4, eo(k)); T.lean = lp(0.05, -0.14, k); }
      else { const kk = eo(cl(k - 1, 0, 1)); T.hFx = lp(-4, 9.6, Math.min(1, kk * 2.5)); T.hFy = lp(-6, 0.4, Math.min(1, kk * 2.5)); WI.ang = 0.2; T.lean = 0.25; T.hx = 1; }
      setH(T, "B", PI / 2 + 0.8, -0.6);
      if (icon === "knives" && k > 1) WI.icon = null;
    } else if (icon === "vial") {
      if (k <= 1) { T.hFx = lp(3, -5, eo(k)); T.hFy = lp(5, 5, k); WI.ang = 2.2; T.lean = -0.1; }
      else { const kk = Math.min(1, eo(cl(k - 1, 0, 1)) * 2.2); T.hFx = lp(-5, 6, kk); T.hFy = lp(5, -7, kk); WI.ang = -0.9; T.lean = 0.18; if (k > 1.15) WI.icon = null; }
      setH(T, "B", PI / 2 + 0.6, -0.5);
    } else {
      /* Stäbe, Bücher, Zauber: nach vorn stoßen, Kugel leuchtet */
      if (k <= 1) { T.hFx = lp(4, 2, k); T.hFy = lp(3, 2, k); WI.ang = lp(-1.4, -1.0, k); T.lean = -0.06; }
      else { const kk = Math.min(1, eo(cl(k - 1, 0, 1)) * 2); T.hFx = lp(2, 9.4, kk); T.hFy = lp(2, -1.6, kk); WI.ang = lp(-1.0, -0.25, kk); T.lean = 0.2; }
      setH(T, "B", 0.2, -0.4); WI.glowHand = d.col || "#ffd27a";
      if (W2H[icon]) WI.grip2 = GRIP2[icon] || -6;
    }
  }
  /* W7: Schuss/Wurf nach oben – Arm und Waffe zeigen in den Zielwinkel (act.upAng), Würfe holen tief aus */
  function poseShotUp(T, P, act) {
    const d = act.d, icon = d.icon, ph = act.phase, def = act.def;
    const k = ph === "pre" ? cl(act.t / Math.max(0.01, def.pre), 0, 1) : ph === "act" ? 1 : 1 + cl(act.t / Math.max(0.01, def.post), 0, 1);
    const aim = act.upAng != null ? act.upAng : -1.3, ca = Math.cos(aim), sa = Math.sin(aim);
    T.key = "shotUp"; T.blendD = 0.04; T.lean = -0.12; T.head = lp(-0.3, -0.6, Math.min(1, k));
    if (P.onGround) { T.fFx = 3.8; T.fBx = -3.8; T.hy = -12.6; }
    if (icon === "bow" || icon === "xbow") {
      T.hFx = ca * 9.6; T.hFy = sa * 9.6; WI.ang = aim;
      if (icon === "bow") { T.hBx = ca * 4; T.hBy = sa * 4; WI.ext = k <= 1 ? k : 0; } else WI.grip2 = -4;
    } else if (icon === "knives" || icon === "schleuder" || icon === "web" || icon === "vial") {
      if (k <= 1) { T.hFx = lp(3, -2, eo(k)); T.hFy = lp(4, 7, eo(k)); WI.ang = lp(0.4, 2.2, eo(k)); }
      else { const kk = Math.min(1, eo(cl(k - 1, 0, 1)) * 2.5); T.hFx = lp(-2, ca * 9.6, kk); T.hFy = lp(7, sa * 9.6, kk); WI.ang = aim; if ((icon === "knives" || icon === "vial") && k > 1.1) WI.icon = null; }
      setH(T, "B", PI / 2 + 0.8, -0.6);
    } else {
      const kk = k <= 1 ? 0 : Math.min(1, eo(cl(k - 1, 0, 1)) * 2);
      T.hFx = lp(3, ca * 9.4, kk); T.hFy = lp(2, sa * 9.4, kk); WI.ang = lp(-1.0, aim, kk); WI.glowHand = d.col || "#ffd27a";
      setH(T, "B", 0.2, -0.4); if (W2H[icon]) WI.grip2 = GRIP2[icon] || -6;
    }
  }
  function poseCharge(T, P, act, time) {
    if (act.upAim && act.d.icon === "bow") {
      const ch = cl(act.charge || 0, 0, 1), aim = Z.upAngle ? Z.upAngle(P) : -1.3, ca = Math.cos(aim), sa = Math.sin(aim);
      T.key = "chargeUp"; T.blendD = 0.06; T.hFx = ca * 9.4; T.hFy = sa * 9.4; WI.ang = aim; WI.ext = ch;
      T.hBx = ca * (6.4 - ch * 6); T.hBy = sa * (6.4 - ch * 6); T.lean = -0.14; T.head = -0.5;
      if (P.onGround) { T.fFx = 4.4; T.fBx = -4.6; T.hy = -11.8; }
      return;
    }
    const ch = cl(act.charge || 0, 0, 1);
    T.key = "charge"; T.blendD = 0.06;
    T.hFx = 9.4; T.hFy = -0.8 + (ch > 0.98 ? jit(time, 2) * 0.3 : 0); WI.ang = -0.05; WI.ext = ch;
    T.hBx = 9.4 - 6 - ch * 6 + 3; T.hBy = -1.4;
    T.lean = -0.05 - ch * 0.06; T.head = -0.05;
    if (P.onGround) { T.fFx = 4.4; T.fBx = -4.6; T.hy = -11.8 - ch * 0.3; }
    if (act.d.icon !== "bow") { WI.ext = 0; T.hBx = 4; T.hBy = 0; WI.glowHand = act.d.col; }
  }
  function poseShield(T, P, act) {
    T.key = "shield"; T.blendD = 0.04;
    const down = act.type === "shieldDown";
    T.hFx = down ? 4 : 6.4; T.hFy = down ? 5 : 2.6; WI.ang = -0.08;
    T.lean = 0.12; T.head = 0.05;
    if (P.onGround) { T.fFx = 4.6; T.fBx = -4.2; T.hy = -11.2; T.toeB = 0.3; }
    setH(T, "B", 0.9, -1.4);
    const sl = P.slots || {}; for (const s of ["a1", "a2"]) { if (s === act.slot) continue; const it = sl[s]; const d = it ? Z.WEAPONS[it.id] : null; if (d && d.kind !== "shield") { WI.hand2Icon = d.icon; WI.hand2Col = d.col; } }
  }
  function poseSkill(T, P, act) {
    const k = cl(act.t / Math.max(0.01, (act.def && act.def.post) || 0.14), 0, 1);
    const e = Math.sin(Math.min(1, k * 1.4) * PI * 0.5) * (1 - k * 0.5);
    T.key = "skill"; T.blendD = 0.04;
    T.hFx = lp(3, 9, e); T.hFy = lp(4, -3, e); T.lean = lp(0.05, -0.1, e); T.head = -0.15 * e;
    setH(T, "B", PI / 2 + 0.6 * e, -0.4);
    WI.glowHand = (act.d && act.d.col) || "#ff6a3a";
    restWeaponKeepHands(P);
  }
  function restWeaponKeepHands(P) {
    const sl = P.slots || {}; for (const s of ["a1", "a2"]) { const it = sl[s]; const d = it ? Z.WEAPONS[it.id] : null; if (d && d.kind !== "shield") { WI.hand2Icon = d.icon; WI.hand2Col = d.col; return; } }
  }

  /* Überblendung zwischen Zuständen */
  /* Winkel auf kürzestem Weg überblenden */
  function angLp(a, b, k) { let d = (b - a) % TAU; if (d > PI) d -= TAU; else if (d < -PI) d += TAU; return a + d * k; }
  function blendPose(S, T, dt) {
    if (!S.cur) { S.cur = {}; for (const k of PK) S.cur[k] = T[k]; S.key = T.key; S.ww = 0; return S.cur; }
    if (S.key !== T.key) {
      if (!S.from) S.from = {};
      Object.assign(S.from, S.cur); S.bt = 0; S.bd = T.blendD || 0.1;
      const was = S.key || "", now = T.key || "";
      /* Anschluss zwischen Kombo-Schlägen: der neue Schlag holt aus der Endhaltung des alten heraus aus */
      if (now.startsWith("melee") && was.startsWith("melee")) S.bd = Math.max(S.bd, 0.075);
      /* zurück in die Ruhe nach einem Angriff: weich ausschwingen statt einrasten */
      else if ((was.startsWith("melee") || was === "shot" || was === "bash" || was === "skill") && (now === "idle" || now === "run")) S.bd = Math.max(S.bd, 0.16);
      else if (was === "wall" || now === "wall") S.bd = Math.max(S.bd, 0.12);
      else if (was === "roll") S.bd = Math.max(S.bd, 0.14); /* W30 Grafik: aus der Rolle weich aufrichten */
      /* Waffenwinkel mit überblenden (sonst springt die Klinge beim Zustandswechsel) */
      S.fromA = S.lastA; S.fromA2 = S.lastA2; S.fromIcon = S.lastIcon; S.fromIcon2 = S.lastIcon2;
      S.key = T.key; S.blending = true;
    }
    S.bt += dt;
    const w = S.blending ? 1 - cl(S.bt / S.bd, 0, 1) : 0;
    const ww = w * w * (3 - 2 * w);
    for (const k of PK) S.cur[k] = ww > 0 ? lp(T[k], S.from[k], ww) : T[k];
    if (w <= 0) S.blending = false;
    S.ww = ww;
    return S.cur;
  }

  /* ---------- Zeichnen ---------- */
  /* Rumpf-Koordinaten → Figur-Koordinaten */
  let pHx = 0, pHy = 0, pC = 1, pS = 0;
  const toF = (x, y, o) => { o[0] = pHx + x * pC - y * pS; o[1] = pHy + x * pS + y * pC; return o; };
  const SF = [0, 0], SB = [0, 0], NK = [0, 0];

  function kneeF(c, front) { poly(c, [-1.6, -1.2, 1.8, -0.8, 2.6, 0.8, 0, 1.6, -1.8, 0.6], front ? "#3a2c2e" : "#241a1c"); poly(c, [1.4, -0.4, 4, -0.6, 2.2, 0.8], front ? "#4a3a3c" : "#2a1e20"); }
  function bootF(c, front) {
    poly(c, [-1.7, -1.4, 1.2, -1.6, 3.6, 0.2, 3.9, 1.2, -1.8, 1.3], front ? "#120c0e" : "#0e090a");
    limb(c, -1.2, -1.2, 1, -1.3, 0.8, front ? "#3a2c2e" : "#241a1c");
    poly(c, [3.2, 0.2, 5, 0.6, 3.6, 1.2], front ? "#2a1e20" : "#1a1214");
  }
  const KNEE = [g => kneeF(g, false), g => kneeF(g, true)], BOOT = [g => bootF(g, false), g => bootF(g, true)];
  function drawLeg(c, hx, hy, ax, ay, toe, front, glowK, time, pps) {
    const [kx, ky, ex, ey] = ik(hx, hy, ax, ay, T1, T2, 1);
    const cT = front ? EZ.leg : EZ.legB || "#140d0f", cS = front ? EZ.leg2 : EZ.legB2 || "#1a1214"; /* W91: legB/legB2/guard nur bei Gefährten gesetzt */
    if (pps) { LP[0] = hx; LP[1] = hy; LP[2] = kx; LP[3] = ky; LP[4] = ex; LP[5] = ey; line(c, LP, front ? 3.9 : 3.7, cS); } /* Stufe 0: Ober- und Unterschenkel in einem Zug (Farben fast gleich) */
    else { limb(c, hx, hy, kx, ky, front ? 4.2 : 4, cT); limb(c, kx, ky, ex, ey, front ? 3.6 : 3.4, cS); }
    /* Beinschiene */
    const sx = lp(kx, ex, 0.35), sy = lp(ky, ey, 0.35);
    limb(c, sx, sy, lp(kx, ex, 0.85), lp(ky, ey, 0.85), front ? 2.4 : 2.2, front ? EZ.guard || "#2e2226" : EZ.guardB || "#201719");
    /* Knieschutz mit Dorn */
    if (!Z.w91haut) { /* W91: Gefährten ohne Dornen-Knieschutz */
    const ka = Math.atan2(ey - ky, ex - kx) - PI / 2;
    c.save(); c.translate(kx, ky); c.rotate(ka);
    if (!(pps && partSpr(c, "PK|" + pps + "|" + (front ? 1 : 0), 4, 6, 4, 4, pps, KNEE[front ? 1 : 0]))) kneeF(c, front);
    c.restore();
    }
    /* glühende Ader am Oberschenkel */
    if (front && glowK > 0.05 && !Z.w91haut) { const a = (0.35 + 0.3 * Math.sin(time * 4 + 1.3)) * glowK; c.strokeStyle = "rgba(255,110,40," + a.toFixed(3) + ")"; c.lineWidth = 0.55; c.beginPath(); c.moveTo(lp(hx, kx, 0.15) + 0.6, lp(hy, ky, 0.15)); c.lineTo(lp(hx, kx, 0.5) + 1.1, lp(hy, ky, 0.5)); c.lineTo(lp(hx, kx, 0.8) + 0.5, lp(hy, ky, 0.8)); c.stroke(); }
    /* Stiefel */
    c.save(); c.translate(ex, ey); c.rotate(toe);
    if (!(pps && partSpr(c, "PB|" + pps + "|" + (front ? 1 : 0), 4, 7, 4, 4, pps, BOOT[front ? 1 : 0]))) bootF(c, front);
    c.restore();
  }
  const LP = [0, 0, 0, 0, 0, 0];
  function drawArm(c, sx, sy, hx, hy, bend, front, glowK, time, pps) {
    const [ex, ey, wx, wy] = ik(sx, sy, hx, hy, L1, L2, bend);
    if (pps) { LP[0] = sx; LP[1] = sy; LP[2] = ex; LP[3] = ey; LP[4] = wx; LP[5] = wy; line(c, LP, front ? 3.15 : 2.95, front ? "#241a1d" : "#181012"); } /* Stufe 0: Ober- und Unterarm in einem Zug */
    else { limb(c, sx, sy, ex, ey, front ? 3.3 : 3.1, front ? EZ.armF1 || "#1e1618" : EZ.armB1 || "#150e10"); limb(c, ex, ey, wx, wy, front ? 3.0 : 2.8, front ? EZ.armF2 || "#2a1f22" : EZ.armB2 || "#1c1416"); }
    /* Armschiene */
    limb(c, lp(ex, wx, 0.25), lp(ey, wy, 0.25), lp(ex, wx, 0.8), lp(ey, wy, 0.8), front ? 3.5 : 3.2, front ? EZ.bracer || "#352829" : EZ.bracerB || "#211819");
    if (front && !Z.w91haut /* W91: Gefährten ohne Dornen und Glutader */) {
      /* Dornen an der Armschiene */
      const ang = Math.atan2(wy - ey, wx - ex), nx = Math.sin(ang), ny = -Math.cos(ang);
      const mx = lp(ex, wx, 0.45), my = lp(ey, wy, 0.45);
      poly(c, [mx + nx * 1.5 - Math.cos(ang) * 0.8, my + ny * 1.5 - Math.sin(ang) * 0.8, mx + nx * 3.2 - Math.cos(ang) * 1.6, my + ny * 3.2 - Math.sin(ang) * 1.6, mx + nx * 1.5 + Math.cos(ang) * 0.8, my + ny * 1.5 + Math.sin(ang) * 0.8], "#3e2e30");
      if (glowK > 0.05) { const a = (0.45 + 0.35 * Math.sin(time * 5 - 0.6)) * glowK; c.strokeStyle = "rgba(255,120,40," + a.toFixed(3) + ")"; c.lineWidth = 0.55; c.beginPath(); c.moveTo(lp(ex, wx, 0.2), lp(ey, wy, 0.2)); c.lineTo(lp(ex, wx, 0.55) - nx * 0.6, lp(ey, wy, 0.55) - ny * 0.6); c.lineTo(lp(ex, wx, 0.85), lp(ey, wy, 0.85)); c.stroke(); }
    }
    return [wx, wy, ex, ey];
  }
  function drawHand(c, x, y, front, lean) { circ(c, x, y, front ? 1.7 : 1.6, front ? EZ.hand || "#2c2022" : EZ.handB || "#1e1618"); /* W91: Handfarbe der Gefährten */ if (!lean) circ(c, x + 0.5, y - 0.4, 0.7, front ? "#4a3a3c" : "#2a1e20"); }

  function drawTorso(c, p, glowK, time, hurt, part) {
    /* lokaler Rumpf: Ursprung Hüfte, oben = −y. part: 1 = nur fester Teil (Sprite), 2 = nur glühender Kern */
    if (Z.w91haut && Z.w91haut.rumpf) return Z.w91haut.rumpf(c, p, glowK, time, hurt, part); /* W91: Gefährten-Rumpf */
    const br = Math.sin(time * 2.2) * 0.15;
    if (part !== 2) {
    /* Rückenplatte und hinterer Lendenschurz */
    poly(c, [-3.6, 0.5, -5.2, 5.5 + Math.sin(time * 3) * 0.3, -2.2, 4.6, -1, 0.5], EZ.cloth2);
    /* Rumpf */
    poly(c, [-4.2, 0, 3.8, 0, 5.2, -5.6, 5.6 - br, -9.6, 3.8, -12, -3.4, -12, -5.1, -10, -5, -5], EZ.plate);
    /* Brustpanzer mit Kante */
    poly(c, [-2.6, -5.4, 4.6, -5.8, 5.3 - br, -9.6, 3.4, -11.4, -1.8, -11.4, -3.6, -9.2], EZ.plate2);
    limb(c, 4.6, -5.8, 5.3 - br, -9.6, 0.7, EZ.edge); limb(c, -1.8, -11.4, 3.4, -11.4, 0.6, EZ.edge);
    /* Bauchschienen */
    limb(c, -3.6, -2.4, 4.2, -2.6, 0.6, "#120c0e"); limb(c, -3.8, -4.2, 4.6, -4.5, 0.6, "#120c0e");
    limb(c, -3, -3.3, 4.2, -3.5, 0.6, "#3a2c2e");
    }
    if (part !== 1) {
    /* Darkin-Kern: Riss im Brustpanzer, glüht und pulsiert */
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + 1);
    const g = glowK * (0.55 + pulse * 0.45);
    c.strokeStyle = "rgba(255," + (90 + pulse * 70 | 0) + ",40," + (0.85 * glowK).toFixed(3) + ")"; c.lineWidth = 0.75; c.lineCap = "round";
    c.beginPath(); c.moveTo(-2, -5.6); c.lineTo(0.6, -7.6); c.lineTo(3.4, -6.4); c.moveTo(0.6, -7.6); c.lineTo(1.4, -10.6); c.moveTo(0.6, -7.6); c.lineTo(-1.6, -9.6); c.stroke();
    circ(c, 0.9, -7.8, 1.15, glowK > 0.3 ? "#ff8a2a" : "#5a2a1a"); circ(c, 0.9, -7.8, 0.5, glowK > 0.3 ? "#ffe0a0" : "#6a3a2a");
    if (g > 0.05) glow(c, 0.9, -7.8, 5.5 + hurt * 3, "rgba(255,110,40,.5)", g);
    }
    if (part === 2) return;
    /* Gürtel mit Schädelschnalle */
    limb(c, -4.4, -0.6, 4.2, -0.8, 1.7, EZ.belt); limb(c, -4.2, -1.2, 4, -1.4, 0.4, "#5a4232");
    ell(c, 3.2, -0.7, 1.5, 1.4, EZ.bone); c.fillStyle = "#1a1010"; c.fillRect(3.1, -1.1, 0.6, 0.5); c.fillRect(3.9, -1.1, 0.5, 0.5);
    circ(c, -2.6, 0.2, 0.9, EZ.bone2);
  }
  /* Gürtelteile: Lederriemen mit Knochenamulett (hinten) und Beutel (Seite) – Pendel in Weltlage */
  function drawTrinkets(c, S, rot) {
    const a1 = PI / 2 + (S.b1 || 0) - rot, a2 = PI / 2 + (S.b2 || 0) - rot;
    /* Beutel an der Seite */
    const bx = -1.2, by = 0.4, ex = bx + Math.cos(a2) * 2.2, ey = by + Math.sin(a2) * 2.2;
    limb(c, bx, by, ex, ey, 0.6, "#2a1c16");
    c.save(); c.translate(ex, ey); c.rotate(a2 - PI / 2);
    ell(c, 0, 1.3, 1.4, 1.5, "#3a2418"); poly(c, [-1.4, 0.4, 1.4, 0.4, 1, 1.3, -1, 1.3], "#4e3222");
    c.restore();
    /* Riemen mit Knochenamulett hinten */
    const rx = -3.8, ry = 0.2, mx = rx + Math.cos(a1) * 2, my = ry + Math.sin(a1) * 2, kx = mx + Math.cos(a1 + (S.b1v || 0) * 0.02) * 1.8, ky = my + Math.sin(a1 + (S.b1v || 0) * 0.02) * 1.8;
    line(c, [rx, ry, mx, my, kx, ky], 0.55, "#3a2a22");
    c.save(); c.translate(kx, ky); c.rotate(a1 - PI / 2);
    poly(c, [-0.7, 0, 0.7, 0, 0.55, 1.3, 0, 2, -0.55, 1.3], EZ.bone2);
    c.restore();
  }
  function drawTabard(c, p, time, springA, lean) {
    /* vorderer Wappenrock: hängt vom Gürtel, federt der Bewegung hinterher */
    const sw = (springA != null ? springA : p.tab) + Math.sin(time * 2.6) * 0.05;
    const tx = 2.4 + Math.sin(sw) * 4.5, ty = 5 - Math.abs(sw) * 1.1;
    c.fillStyle = EZ.cloth2; c.beginPath(); c.moveTo(1, -0.4); c.lineTo(3.8, -0.5); c.quadraticCurveTo(3.6 + sw * 2, 2.6, tx + 1.1, ty); c.lineTo(tx, ty + 1); c.lineTo(tx - 1.1, ty); c.quadraticCurveTo(1.2 + sw * 2, 2.6, 1, -0.4); c.fill();
    if (!lean) { c.strokeStyle = EZ.tabLine || "#8a1a1a"; c.lineWidth = 0.6; /* W91: Saumfarbe der Gefährten */ c.beginPath(); c.moveTo(2.4, 0.2); c.quadraticCurveTo(2.4 + sw * 2.2, 2.6, tx, ty + 0.4); c.stroke(); }
  }
  function drawHead(c, P, glowK, time, alpha, hurt, wrath, rotW, part) {
    /* Kopf-Ursprung: Nacken; oben = −y. part: 1 = fester Teil (Sprite), 2 = nur Kapuzenzipfel, 3 = nur Leuchten */
    if (Z.w91haut && Z.w91haut.kopf) return Z.w91haut.kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, SECV); /* W91: Gefährten-Kopf */
    /* Kapuzenzipfel hinten: Stoffzunge, die als Pendel nachschwingt */
    if (SECV && rotW != null && (!part || part === 2)) {
      const a = PI / 2 + 0.55 + (SECV.hd || 0) - rotW, a2 = a + cl((SECV.hdv || 0) * 0.04, -0.6, 0.6);
      const x0 = -4.3, y0 = -1.5, x1 = x0 + Math.cos(a) * 2.6, y1 = y0 + Math.sin(a) * 2.6, x2 = x1 + Math.cos(a2) * 2.4, y2 = y1 + Math.sin(a2) * 2.4;
      const nx = -Math.sin(a), ny = Math.cos(a);
      poly(c, [-4.6, -3.6, x1 - nx * 1.1, y1 - ny * 1.1, x2, y2, x1 + nx * 0.9, y1 + ny * 0.9, -3.4, 0.6], EZ.hood2);
      limb(c, x1, y1, x2, y2, 0.5, "#3e0a0c");
    }
    if (part === 2) return;
    const hg = wrath ? 1 : 0;
    if (part !== 3) {
    /* Kapuze */
    poly(c, [-3.9, 1.2, -4.8, -2.8, -3.8, -6.8, -0.6, -8.6, 3, -8.1, 5.1, -5.6, 5.7, -2.4, 4.9, 0.6, 2, 1.6], EZ.hood);
    poly(c, [-3.9, 1.2, -4.8, -2.8, -3.8, -6.8, -1.6, -7.6, -2.4, -2.4, -1.4, 1.5], EZ.hood2);
    limb(c, -0.6, -8.4, 3, -7.9, 0.5, "#a82020");
    /* Hörner: schwarz, nach hinten oben gebogen, mit Rillen */
    c.fillStyle = EZ.horn;
    c.beginPath(); c.moveTo(-1.8, -7.2); c.quadraticCurveTo(-9, -9.8, -7, -16.6); c.quadraticCurveTo(-5.8, -11.8, 0.4, -8.3); c.fill();
    c.beginPath(); c.moveTo(2, -7.9); c.quadraticCurveTo(3.4, -13.6, 7.4, -16.4); c.quadraticCurveTo(4.8, -12, 4.6, -7.4); c.fill();
    c.strokeStyle = hg ? "#c02a1a" : EZ.hornHi; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(-4.6, -9.4); c.lineTo(-3.4, -8.6); c.moveTo(-6.2, -11.6); c.lineTo(-5, -11.2); c.moveTo(-6.8, -13.8); c.lineTo(-5.8, -13.6);
    c.moveTo(3, -10.6); c.lineTo(4.4, -10.4); c.moveTo(4.2, -12.8); c.lineTo(5.4, -12.8); c.stroke();
    }
    if (hg && part !== 1) { glow(c, 7, -15.6, 4, "rgba(255,60,30,.7)", alpha); glow(c, -6.8, -15.8, 4, "rgba(255,60,30,.7)", alpha); }
    if (part !== 3) {
    /* Gesichtsöffnung im Schatten */
    poly(c, [0.6, -6.3, 4.3, -5.9, 5.3, -2.5, 4.4, 0.1, 1.1, 0.6], "#0e0809");
    /* Knochenmaske */
    poly(c, [1.9, -5.3, 4.7, -4.9, 5.3, -2.5, 4.5, -0.4, 2.6, 0.1, 1.9, -1.4], EZ.bone);
    poly(c, [1.9, -1.6, 4.9, -1.4, 4.5, -0.4, 2.6, 0.1], EZ.bone2);
    c.fillStyle = "#2a1a14"; for (let i = 0; i < 3; i++) c.fillRect(2.6 + i * 0.75, -0.9, 0.35, 0.8);
    /* glühende Augen */
    }
    const blink = P.anim && P.anim.blink > 0 ? 0.25 : 1;
    const eh = (hurt > 0.3 ? 0.5 : 1) * blink;
    if (glowK > 0.02) {
      if (part !== 3) {
        c.fillStyle = "#ff6a1a"; c.fillRect(2.9, -3.9, 1.7, 1.15 * eh); c.fillRect(4.9, -3.7, 0.8, 0.95 * eh);
        c.fillStyle = "#ffd0a0"; c.fillRect(3.3, -3.7, 0.7, 0.6 * eh);
      }
      if (part !== 1) glow(c, 4, -3.3, wrath ? 8 : 6, wrath ? "rgba(255,50,30,.85)" : "rgba(255,90,30,.75)", alpha * glowK);
    } else if (part !== 3) { c.fillStyle = "#2a1410"; c.fillRect(2.9, -3.6, 1.7, 0.6); }
  }

  /* ---------- Sekundärbewegung, Waffenspur, Glanz ---------- */
  /* Waffenspitze lokal (Griff am Ursprung): [innen x,y, außen x,y] – daraus wird die Wischspur aufgespannt */
  const TIP = { sickles: [5, 0, 13, -2], sickle: [5, 0, 13, -2], dagger: [4, 0, 13.5, 0], dawn: [8, 0, 30, 0], hammer: [13, 0, 25, 0], scythe: [22, -4, 12, -21],
    whip: [4, 0, 20, 0], spear: [24, 0, 40, 0], axe: [14, 0, 23, -6], club: [10, 0, 31, -2], rapier: [11, 0, 27.5, 0], scimitar: [5, -1, 19, -2], claw: [2, 0, 14, -1],
    anchor: [8, 0, 24, 0], stonefist: [0, 0, 7, 0], fist: [0, 0, 5.5, 0], krallen: [1, 0, 12, 0], staff: [12, 0, 25, 0], eiszapfen: [8, 0, 24, 0] };
  const tipOf = icon => TIP[icon] || (W2H[icon] ? [10, 0, 28, 0] : [6, 0, 18, 0]);
  /* Spurfarbe: Waffenfarbe, bläuliche Töne werden warm umgefärbt (kein Blau im Spiel) */
  const TCOL = new Map();
  function trailCol(col) {
    let r = TCOL.get(col); if (r) return r;
    r = col;
    const m = /^#([0-9a-f]{6})$/i.exec(col || "");
    if (m) { const n = parseInt(m[1], 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255; const mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx - mn > 30) { let h = mx === R ? ((G - B) / (mx - mn)) % 6 : mx === G ? (B - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4; h *= 60; if (h < 0) h += 360; if (h > 185 && h < 255) r = "#ffd8b0"; } } else r = "#ffd8b0";
    if (TCOL.size > 100) TCOL.clear(); TCOL.set(col, r); return r;
  }
  /* gedämpfte Feder: Wert v, Tempo w, Ziel z */
  function spring(o, kv, kw, z, k, d, dt) { o[kw] += ((z - o[kv]) * k - o[kw] * d) * dt; o[kv] += o[kw] * dt; }
  /* Pendel (Gürtelteile, Kapuzenzipfel): Winkel zur Senkrechten, angetrieben von Beschleunigung und Fahrtwind */
  function pendulum(S, ka, kw, L, ax, drag, dt) {
    const a = S[ka];
    S[kw] += (-(620 / L) * Math.sin(a) - S[kw] * 7 + (ax / L) * Math.cos(a) * 0.9 + drag * Math.cos(a)) * dt; /* + = nach hinten */
    S[ka] = cl(a + S[kw] * dt, -1.6, 1.6);
  }
  function secPre(S, P, dt, time) {
    const vx = P.vx || 0, vy = P.vy || 0;
    if (S.pvx == null) { S.pvx = vx; S.pvy = vy; S.pg = !!P.onGround; S.tabA = 0; S.tabV = 0; S.b1 = 0; S.b1v = 0; S.b2 = 0; S.b2v = 0; S.hd = 0; S.hdv = 0; S.lq = 0; S.lqv = 0; S.look = 0; S.lookV = 0; S.ax = 0; S.trail = []; S.breathT = 0; }
    if (dt > 0) {
      const ax = cl((vx - S.pvx) / dt, -2500, 2500);
      S.ax = lp(S.ax, ax * P.face, 0.5);
      /* Landung: Stauchfeder mit Nachfedern; Absprung: kurzes Strecken */
      if (P.onGround && !S.pg && !P.climbing && !P.dead) S.lqv += 3 + cl(S.pvy / 520, 0, 1.2) * 13;
      /* W30 Grafik: Landung (Wucht) und Trefferrichtung merken */
      if (P.onGround && !S.pg && !P.climbing && !P.dead && !P.ledge) { S.landV = S.pvy; S.landT = 0; if (S.pvy > 430 && w30on()) w30Dust(P, S.pvy); }
      S.landT = (S.landT == null ? 9 : S.landT) + dt;
      if (P.hurtT > 0 && !(S.hurtP > 0)) S.hurtDir = Math.sign(vx || 0) * (P.face || 1) > 0 ? 1 : -1; /* +1: nach vorn gestoßen = Treffer von hinten */
      S.hurtP = P.hurtT || 0;
      if (!P.onGround && S.pg && vy < -150) S.lqv -= 6;
      spring(S, "lq", "lqv", 0, 430, 17, dt); S.lq = cl(S.lq, -0.6, 1);
      const drag = (vx * P.face) * 0.3 + (P.onGround ? 0 : -Math.abs(vy) * 0.05);
      const bob = P.onGround && Math.abs(vx) > 40 ? Math.sin((P.anim.run || 0) * TAU) * 30 : 0;
      pendulum(S, "b1", "b1v", 3.6, S.ax + bob, drag * 0.9, dt);
      pendulum(S, "b2", "b2v", 2.8, S.ax - bob * 0.7, drag * 0.7, dt);
      pendulum(S, "hd", "hdv", 4.2, S.ax * 0.8, drag * 1.2 - (Z.windX || 0) * 2 * P.face, dt);
    }
    S.pvx = vx; S.pvy = vy; S.pg = !!P.onGround;
  }
  /* nächster wacher Gegner vor Ezekiel → Kopf dreht sich hin (alle paar Bilder gesucht) */
  function lookTarget(S, P) {
    S.lf = (S.lf || 0) + 1;
    if (S.lf % 6 === 0) {
      S.le = null; let best = 1e9; const cx = P.x + P.w / 2, cy = P.y + 6;
      if (Z.enemies) for (const e of Z.enemies) {
        if (e.dead || !e.aware || e.hidden > 0) continue;
        const dx = (e.x + e.w / 2 - cx) * P.face, dy = e.y + e.h * 0.4 - cy;
        if (dx < 6 || dx > (e.def && e.def.boss && w30on() ? 300 : 130) || Math.abs(dy) > (e.def && e.def.boss && w30on() ? 140 : 70)) continue; /* W30 Grafik: Bosse auch von weiter weg im Blick */
        const d = dx + Math.abs(dy) * 1.5; if (d < best) { best = d; S.le = e; }
      }
    }
    const e = S.le; if (!e || e.dead) return 0;
    const dx = Math.max(6, (e.x + e.w / 2 - P.x - P.w / 2) * P.face), dy = e.y + e.h * 0.4 - P.y - 6;
    return cl(Math.atan2(dy, dx) * 0.6, -0.32, 0.36);
  }
  /* Waffenspur: Ring aus Abtastungen im Figurenraum (Ursprung zwischen den Füßen, Blick +x) */
  const TRAIL_MAX = 14;
  function trailPush(S, Fm, icon, time, cls) {
    const tp = tipOf(icon), tr = S.trail;
    const hx = Fm.e, hy = Fm.f;
    const ix = Fm.a * tp[0] + Fm.c * tp[1] + Fm.e, iy = Fm.b * tp[0] + Fm.d * tp[1] + Fm.f;
    const ox = Fm.a * tp[2] + Fm.c * tp[3] + Fm.e, oy = Fm.b * tp[2] + Fm.d * tp[3] + Fm.f;
    const s = { hx, hy, ia: Math.atan2(iy - hy, ix - hx), ir: Math.hypot(ix - hx, iy - hy), oa: Math.atan2(oy - hy, ox - hx), or: Math.hypot(ox - hx, oy - hy), t: time };
    const last = tr[tr.length - 1];
    /* große Sprünge zwischen zwei Bildern mit Zwischenschritten füllen (Bogen um die Hand statt gerader Kante) */
    if (last && time - last.t < 0.06) {
      let da = s.oa - last.oa; if (da > PI) da -= TAU; else if (da < -PI) da += TAU;
      const n = Math.min(5, Math.floor(Math.abs(da) / 0.22));
      for (let i = 1; i <= n; i++) { const k = i / (n + 1); tr.push({ hx: lp(last.hx, hx, k), hy: lp(last.hy, hy, k), ia: angLp(last.ia, s.ia, k), ir: lp(last.ir, s.ir, k), oa: angLp(last.oa, s.oa, k), or: lp(last.or, s.or, k), t: lp(last.t, time, k) }); }
    }
    tr.push(s); while (tr.length > TRAIL_MAX * 2) tr.shift();
    S.trCls = cls; S.trIcon = icon; /* W30 Grafik: Spurstil je Waffe */
  }
  function drawTrail(c, S, time, col, alpha) {
    const tr = S.trail, cls = S.trCls || "blade";
    const sty = w30on() ? TSTY[S.trIcon] : null; /* W30 Grafik: eigener Schwungbogen je Waffenart */
    const life = sty && sty.life ? sty.life : cls === "heavy" ? 0.15 : cls === "fist" ? 0.08 : cls === "stab" ? 0.09 : 0.11;
    while (tr.length && time - tr[0].t > life) tr.shift();
    const n = tr.length; if (n < 2) return;
    const pa = c.globalAlpha, po = c.globalCompositeOperation;
    c.globalCompositeOperation = "lighter";
    /* Außen- (Schneide) und Innenkante; die Innenkante zieht sich mit dem Alter zur Schneide hin zusammen → sichelförmig */
    const wIn = sty && sty.wIn != null ? sty.wIn : cls === "heavy" ? 0.42 : cls === "blade" ? 0.55 : cls === "stab" ? 0.75 : cls === "fist" ? 0.3 : 0.85;
    const OX = TRX, OY = TRY, IX = TRX2, IY = TRY2;
    for (let i = 0; i < n; i++) {
      const s = tr[i], u = cl(1 - (time - s.t) / life, 0, 1);
      OX[i] = s.hx + Math.cos(s.oa) * s.or; OY[i] = s.hy + Math.sin(s.oa) * s.or;
      const ix = s.hx + Math.cos(s.ia) * s.ir, iy = s.hy + Math.sin(s.ia) * s.ir, k = wIn * u * u;
      IX[i] = lp(OX[i], ix, k); IY[i] = lp(OY[i], iy, k);
    }
    /* drei Altersstufen als je eine Fläche (keine Nahtlinien zwischen Einzelvierecken) */
    const base = sty && sty.base ? sty.base : (cls === "heavy" ? 0.36 : 0.3) * (cls === "fist" ? 0.8 : 1);
    c.fillStyle = col;
    const B = 3;
    for (let b = 0; b < B; b++) {
      const i0 = Math.floor(b * (n - 1) / B), i1 = Math.min(n - 1, Math.floor((b + 1) * (n - 1) / B) + 1);
      if (i1 - i0 < 1) continue;
      c.globalAlpha = pa * base * (b + 1) / B;
      c.beginPath(); c.moveTo(OX[i0], OY[i0]);
      for (let i = i0 + 1; i <= i1; i++) c.lineTo(OX[i], OY[i]);
      for (let i = i1; i >= i0; i--) c.lineTo(IX[i], IY[i]);
      c.closePath(); c.fill();
    }
    /* heller Schneidenkern als ein Linienzug: dünn am alten Ende, kräftig an der Klinge */
    c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = cls === "heavy" ? "#ffc080" : "#fff6e6";
    const half = Math.max(0, Math.floor(n / 2) - 1);
    c.globalAlpha = pa * 0.35; c.lineWidth = cls === "heavy" ? 1 : 0.6;
    c.beginPath(); c.moveTo(OX[0], OY[0]); for (let i = 1; i <= half + 1 && i < n; i++) c.lineTo(OX[i], OY[i]); c.stroke();
    c.globalAlpha = pa * 0.8; c.lineWidth = cls === "heavy" ? 1.5 : 0.9;
    c.beginPath(); c.moveTo(OX[half], OY[half]); for (let i = half + 1; i < n; i++) c.lineTo(OX[i], OY[i]); c.stroke();
    /* W30 Grafik: Waffen mit eigener Kante (Zweihänder golden, Sense dunkelrot-violett, Hellebarde breit, Dolche scharf) */
    if (sty && sty.edge && n > 3) {
      c.strokeStyle = sty.edge; c.lineWidth = sty.ew || 1.6; c.globalAlpha = pa * (sty.ea || 0.3);
      c.beginPath(); for (let i = half; i < n; i++) { const s = tr[i], x = OX[i] + Math.cos(s.oa) * 1.4, y = OY[i] + Math.sin(s.oa) * 1.4; if (i === half) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    }
    /* Wucht-Waffen: glühender Außenrand */
    if (cls === "heavy" && !(sty && sty.edge)) {
      c.strokeStyle = "#ff5a1a"; c.lineWidth = 2.4; c.globalAlpha = pa * 0.22;
      c.beginPath(); for (let i = half; i < n; i++) { const s = tr[i], x = OX[i] + Math.cos(s.oa) * 1.1, y = OY[i] + Math.sin(s.oa) * 1.1; if (i === half) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    }
    c.globalAlpha = pa; c.globalCompositeOperation = po;
  }
  /* W30 Grafik: Spurstile je Waffe (life Sekunden, wIn Sichelbreite, base Deckkraft, edge Kantenfarbe) – kein Blau */
  const TSTY = {
    dagger: { life: 0.065, wIn: 0.28, base: 0.26 }, knives: { life: 0.065, wIn: 0.28, base: 0.26 }, rapier: { life: 0.075, wIn: 0.22, base: 0.24, edge: "#fff0d8", ew: 0.7, ea: 0.45 },
    scimitar: { life: 0.1, wIn: 0.5 }, sickles: { life: 0.09, wIn: 0.62, base: 0.26 }, sickle: { life: 0.09, wIn: 0.62, base: 0.26 }, claw: { life: 0.08, wIn: 0.4 }, krallen: { life: 0.08, wIn: 0.4 },
    dawn: { life: 0.18, wIn: 0.5, base: 0.4, edge: "#ffc040", ew: 2.6, ea: 0.3 }, zweihaender: { life: 0.18, wIn: 0.5, base: 0.4, edge: "#ffb040", ew: 2.6, ea: 0.28 },
    hammer: { life: 0.16, wIn: 0.36, base: 0.42, edge: "#ff6a1a", ew: 3, ea: 0.24 }, club: { life: 0.15, wIn: 0.4, base: 0.38 }, axe: { life: 0.15, wIn: 0.46, base: 0.38, edge: "#ff7a2a", ew: 2.2, ea: 0.24 }, anchor: { life: 0.16, wIn: 0.38, base: 0.4 },
    scythe: { life: 0.21, wIn: 0.95, base: 0.3, edge: "#b0305a", ew: 2.4, ea: 0.32 }, hellebarde: { life: 0.17, wIn: 0.72, base: 0.34, edge: "#ffd080", ew: 1.6, ea: 0.28 },
    spear: { life: 0.1, wIn: 0.85, base: 0.3 }, kampfstab: { life: 0.13, wIn: 0.6, base: 0.3 }, staff: { life: 0.13, wIn: 0.6, base: 0.28 }, whip: { life: 0.12, wIn: 0.9, base: 0.26 }
  };
  /* W30 Grafik: Staubring und Steinsplitter bei harter Landung (nicht auf Stufe 0) */
  function w30Dust(P, v) {
    if (lowGfx() || !Z.fx) return;
    const x = P.x + P.w / 2, y = P.y + P.h - 1, k = Math.min(1, (v - 430) / 300), col = Z.dustCol || "#8a7a70";
    for (const d of [-1, 1]) Z.fx.burst(x + d * 3, y, 4 + Math.round(4 * k), { col, sp: 70 + 60 * k, ang: d > 0 ? -0.25 : Math.PI + 0.25, spread: 0.5, life: 0.45, size: 2.4, kind: "smoke", g: -12 });
    Z.fx.burst(x, y, 3 + Math.round(3 * k), { col: ["#5a4a40", "#7a6a5a"], sp: 90, ang: -Math.PI / 2, spread: 1.6, life: 0.5, size: 1.4, kind: "shard", g: 600 });
    if (k > 0.5 && Z.fx.ring) Z.fx.ring(x, y, 18 + 10 * k, "rgba(200,180,150,.5)", 0.3, 1);
  }
  const TRX = new Float32Array(TRAIL_MAX * 2 + 8), TRY = new Float32Array(TRAIL_MAX * 2 + 8), TRX2 = new Float32Array(TRAIL_MAX * 2 + 8), TRY2 = new Float32Array(TRAIL_MAX * 2 + 8);
  /* Punkt aus dem aktuellen Zeichenraum in Weltkoordinaten (für Partikel an Hörnern/Mund) */
  function toWorld(c, M0inv, x, y) {
    const m = c.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f;
    return [M0inv.a * X + M0inv.c * Y + M0inv.e, M0inv.b * X + M0inv.d * Y + M0inv.f];
  }
  /* kalte Gebiete: Atemwolken */
  const COLD = { zinnen: 1, sturm: 1, wehrgang: 1, hafen: 1, see: 1 };
  function isCold() {
    const lv = Z.level; if (!lv) return false;
    if (lv.hub) return false;
    const bid = lv.biome || (lv.base) || ""; if (COLD[bid]) return true;
    const w = Z.biome && Z.biome.weather; return !!(w && (w.includes("rain") || w.includes("drizzle") || w.includes("snow")));
  }
  let SECV = null; /* Sekundärwerte für die Teilzeichner (Kopf, Rumpf) */

  /* hinterer Schulterpanzer (Rumpf-Koordinaten) */
  function backShoulder(c) { if (Z.w91haut && Z.w91haut.schulter) return Z.w91haut.schulter(c, false); /* W91 */ poly(c, [-5.6, -12.4, -2.6, -14.6, 0.6, -13, -0.6, -10.4, -4.6, -10], "#140d0f"); poly(c, [-3.6, -13.8, -6, -17.4, -1.8, -14.2], "#100a0c"); }
  const TORSO = g => { drawTorso(g, null, 1, 0, 0, 1); backShoulder(g); };
  /* vorderer Schulterpanzer (über dem Oberarm), Ursprung Schulter */
  function shoulderF(c) {
    if (Z.w91haut && Z.w91haut.schulter) return Z.w91haut.schulter(c, true); /* W91 */
    poly(c, [-1.4, -2.6, -4.6, -5.8, -0.2, -3], "#100a0c"); poly(c, [-2.8, -1.4, -6.4, -2.8, -2.6, 0], "#100a0c");
    ell(c, 0, 0.2, 3.4, 2.7, "#1a1214", -0.2);
    ell(c, 0.2, -0.3, 2.7, 2, "#2c2024", -0.2);
    c.strokeStyle = EZ.edge; c.lineWidth = 0.6; c.beginPath(); c.ellipse(0, 0.2, 3.1, 2.4, -0.2, PI * 1.05, PI * 1.85); c.stroke();
    limb(c, -2.6, 1.6, 2.6, 1.0, 0.6, "#120c0e");
  }
  /* Waffen ohne Zeitabhängigkeit dürfen auf Stufe 0 aus dem Sprite-Zwischenspeicher kommen (Bogen/Peitsche: Spannung in 1/8-Stufen) */
  const WSPR = new Set(["sickles", "sickle", "dagger", "dawn", "hammer", "scythe", "whip", "spear", "axe", "club", "rapier", "scimitar", "claw", "anchor", "stonefist", "fist", "bow", "xbow", "knives", "vial", "web", "shield", "goldshield", "thornshield"]);
  function weaponP(c, icon, col, t, ext, pps) {
    if (pps && WSPR.has(icon)) {
      const eq = Math.round((ext || 0) * 8) / 8, key = "PW|" + pps + "|" + icon + "|" + col + "|" + eq;
      if (partSpr(c, key, 20, 48, 30, 20, pps, g => weapon(g, icon, col, 0, eq))) return;
    }
    weapon(c, icon, col, t, ext);
  }

  function ezRolle(c, P, S, low, alpha, cx, fy) {
    /* ---- Rolle: zusammengerollte Kugel mit Hörnern und eingewickeltem Umhang ---- */
    if (P.rollT > 0) {
      const k = 1 - P.rollT / Z.PC.ROLL;
      P.capeA = { x: cx - P.face * 2, y: fy - 8 };
      c.save(); c.translate(cx, fy); c.scale(P.face, 1); c.globalAlpha = alpha;
      /* Wischspur */
      c.save(); c.globalAlpha = alpha * 0.35 * Math.sin(k * PI); c.strokeStyle = (Z.capeCol && Z.capeCol[0]) || "#8a1414"; c.lineWidth = 3;
      c.beginPath(); c.arc(0, -8, 9.5, PI * 0.55, PI * 1.25); c.stroke(); c.restore();
      const sq = k < 0.12 ? 1 - k * 1.2 : k > 0.88 ? 1 - (1 - k) * 0.9 : 0.88 + Math.abs(Math.sin(k * TAU * 2)) * 0.06;
      c.translate(0, -8 * sq); c.scale(1 / Math.sqrt(sq), sq); c.rotate(k * TAU);
      ell(c, 0, 0, 8.6, 7.8, "#1e1517"); ell(c, 0.6, -0.4, 6.8, 6, EZ.plate);
      /* Umhang um die Kugel gewickelt */
      c.fillStyle = (Z.capeCol && Z.capeCol[0]) || "#7a1414"; c.beginPath(); c.arc(0, 0, 9.2, 0.3, PI + 0.6); c.arc(0, 0, 6.2, PI + 0.6, 0.3, true); c.fill();
      c.strokeStyle = (Z.capeCol && Z.capeCol[1]) || "#4a0a0c"; c.lineWidth = 0.6; c.beginPath(); c.arc(0, 0, 7.8, 0.6, PI + 0.3); c.stroke();
      /* Hörner, Maske, Augenglut */
      if (Z.w91haut && Z.w91haut.rolle) Z.w91haut.rolle(c, alpha, k); else { /* W91: Gefährten-Gesicht auf der Kugel */
      poly(c, [-2.6, -6.8, -1, -13.4, 1.6, -7.2], EZ.horn); poly(c, [2.4, -6.4, 7, -11.2, 5.4, -5], EZ.horn);
      poly(c, [3, -5.4, 6.6, -3.6, 6.2, -0.6, 3.2, -1.6], EZ.bone);
      circ(c, 5, -3.4, 0.9, "#ff8a2a"); glow(c, 5, -3.4, 4, "rgba(255,110,40,.6)", alpha);
      limb(c, -2.5, 2.5, 2.2, 3.4, 1.2, "#ff6a1a"); }
      c.restore();
      /* W30 Grafik: Nachbilder hinter der Kugel (ab Stufe 1) und geduckte Haltung als Ausgangspunkt für das Aufrichten */
      if (w30on()) {
        if (!low && Math.abs(P.vx) > 40) { c.save(); for (let j = 1; j <= 2; j++) { c.globalAlpha = alpha * 0.16 / j; ell(c, cx - Math.sign(P.vx) * j * 5, fy - 8, 8, 7.4, (Z.capeCol && Z.capeCol[0]) || "#7a1414"); } c.restore(); }
        if (S.cur) { Object.assign(S.cur, { hx: 0.6, hy: -7.4, lean: 0.55, head: 0.25, fFx: 4, fFy: -0.8, fBx: -2.6, fBy: 0, toeF: 0.3, toeB: 0.8, hFx: 4.4, hFy: 4.6, hBx: 3.2, hBy: 5.4, tab: 0.6 }); S.key = "roll"; S.blending = false; }
        if (k > 0.8 && !S.rollDust && !low) { S.rollDust = 1; Z.fx.burst(cx, fy - 1, 4, { col: Z.dustCol || "#8a7a70", sp: 40, ang: -Math.PI / 2 - Math.sign(P.vx || 1) * 0.6, spread: 1.2, life: 0.35, size: 2, kind: "smoke", g: -10 }); }
        if (k < 0.5) S.rollDust = 0;
      }
      return true;
    }
    return false;
  }
  function ezLeiterhieb(P, S, dt) {
    /* W11 R45: Schwebe-Schlag von der Leiter (P.ladHov) – Beine angezogen, Fußspitzen gestreckt, statt hängender Sprungbeine */
    if (P.ladHov > 0 && !P.onGround && !P.climbing && !P.dead) { const k = Math.min(1, P.ladHov / 0.15); TG.fFy = Math.min(TG.fFy, -3.4 * k); TG.fBy = Math.min(TG.fBy, -2.2 * k); TG.fFx += 0.8 * k; TG.toeF = Math.max(TG.toeF || 0, 0.8 * k); TG.toeB = Math.max(TG.toeB || 0, 0.9 * k); }
    const T = TG;
    if (T.key === "wall" && T.handAbsF) {
      /* Wandhände relativ zur Schulter der Zielpose, damit sie mit überblendet werden */
      pHx = T.hx; pHy = T.hy; pC = Math.cos(T.lean); pS = Math.sin(T.lean);
      toF(0.6, -10.4, SF); toF(-1.8, -10.2, SB);
      T.hFx = T.handAbsF[0] - SF[0]; T.hFy = T.handAbsF[1] - SF[1]; T.hBx = T.handAbsB[0] - SB[0]; T.hBy = T.handAbsB[1] - SB[1]; T.handAbsF = null; T.handAbsB = null;
    }
    const p = blendPose(S, TG, dt);
    return { T, p };
  }
  function ezWaffenwinkel(P, S) {
    /* Waffenwinkel überblenden (gleiche Waffe vorher/nachher) */
    if (S.ww > 0) {
      if (WI.icon && S.fromIcon === WI.icon && S.fromA != null && !(P.act && P.act.def && P.act.def.spin)) WI.ang = angLp(WI.ang, S.fromA, S.ww);
      if (WI.icon2 && S.fromIcon2 === WI.icon2 && S.fromA2 != null) WI.ang2 = angLp(WI.ang2, S.fromA2, S.ww);
    }
    S.lastA = WI.ang; S.lastA2 = WI.ang2; S.lastIcon = WI.icon; S.lastIcon2 = WI.icon2;
  }
  function ezWappenrock(P, time, S, dt, wrath, p) {
    /* Wappenrock federt der Pose hinterher, Kopf dreht sich zu nahen Gegnern */
    if (dt > 0) {
      spring(S, "tabA", "tabV", p.tab - cl(S.ax / 1400, -0.7, 0.7) + (P.onGround ? 0 : cl(-P.vy / 900, -0.5, 0.5)), 160, 9, dt);
      spring(S, "look", "lookV", (P.dead || WI.headTurn > 0) ? 0 : lookTarget(S, P), 70, 13, dt);
    }
    SECV = S;
    const headA = p.head + (S.look || 0);
    pHx = p.hx; pHy = p.hy; pC = Math.cos(p.lean); pS = Math.sin(p.lean);
    const deadK = P.dead && S.deadT0 != null ? cl((time - S.deadT0 - 0.6) / 1.2, 0, 1) : 0;
    const glowK = (wrath ? 1.4 : 1) * (1 - deadK);
    return { headA, glowK };
  }
  function ezUmhang(P, cx, fy, T) {
    /* Umhang-Ansatz (Weltkoordinaten) für die Physik im nächsten Bild */
    toF(-2.2, -11.6, NK);
    {
      let nx = NK[0], ny = NK[1];
      if (T.rot) { const rc = Math.cos(T.rot), rs = Math.sin(T.rot), yy = ny - T.rotY; const x2 = nx * rc - yy * rs, y2 = nx * rs + yy * rc + T.rotY; nx = x2; ny = y2; }
      P.capeA = { x: cx + nx * P.face * T.sx, y: fy + ny * T.sy };
    }
  }
  function ezLandefeder(c, P, S, low, T) {
    /* Landefeder: Stauchen beim Aufkommen, leichtes Nachfedern; Strecken beim Absprung */
    if (Math.abs(S.lq) > 0.004 && !P.dead && !P.climbing) { const q = S.lq; c.scale(1 + q * 0.09, 1 - q * 0.11); }
    const F0 = low ? null : c.getTransform(); /* nur für die Waffenspur (nicht auf Stufe 0) */
    if (T.rot) { c.translate(0, T.rotY); c.rotate(T.rot); c.translate(0, -T.rotY); }
    if (T.sx !== 1 || T.sy !== 1) c.scale(T.sx, T.sy);
    if (P.dead && T.rot) c.translate(0, -2 * Math.min(1, T.rot / 0.84));
    return F0;
  }
  function ezHintereHand(c, P, time, S, alpha, pps, F0, bA) {
    /* hintere Hand: zweite Klinge, Bogensehne, Faust */
    if (WI.icon2 && !WI.punchBack) { c.save(); c.translate(bA[0], bA[1]); c.rotate(WI.ang2); weaponP(c, WI.icon2, WI.col, time, 0, pps);
      /* W30 Grafik: zweite Klinge (Sicheln, Krummsäbel) zieht ihre eigene Spur */
      if (F0 && w30on() && P.act && P.act.type === "melee" && P.act.phase === "act" && !FISTS[WI.icon2]) { const t0 = S.trail, c0 = S.trCls, i0 = S.trIcon; S.trail = S.trail2 || (S.trail2 = []); trailPush(S, F0.inverse().multiply(c.getTransform()), WI.icon2, time, "blade"); S.trail = t0; S.trCls = c0; S.trIcon = i0; }
      c.restore(); }
    if (F0 && S.trail2 && S.trail2.length && w30on()) { if (S.trFace !== P.face) S.trail2.length = 0; else { const t0 = S.trail, c0 = S.trCls, i0 = S.trIcon; S.trail = S.trail2; S.trCls = "blade"; S.trIcon = WI.icon2 || i0; c.save(); c.setTransform(F0); drawTrail(c, S, time, trailCol(WI.col || "#ffd8b0"), alpha * 0.8); c.restore(); S.trail = t0; S.trCls = c0; S.trIcon = i0; } }
    else if (WI.icon2 && WI.punchBack) { c.save(); c.translate(bA[0], bA[1]); c.rotate(0); weaponP(c, WI.icon2, WI.col, time, 0, pps); c.restore(); }
    if (WI.hand2Icon) { c.save(); c.translate(bA[0], bA[1]); c.rotate(Math.atan2(bA[1] - bA[3], bA[0] - bA[2]) + 0.5); weaponP(c, WI.hand2Icon, WI.hand2Col, time, 0, pps); c.restore(); }
    drawHand(c, bA[0], bA[1], false, pps > 0);
  }
  function ezTeileBild(c, time, S, T, p, glowK, pps) {
    /* Stufe 0: Rumpf samt hinterem Schulterpanzer als Sprite (überlappt Gürtelzeug und Wappenrock nicht); Gürtelanhänger entfallen (Pixelgröße) */
    const torsoSpr = pps && partSpr(c, "PT|" + pps, 8, 8, 19, 7, pps, TORSO);
    if (torsoSpr) drawTorso(c, p, glowK, time, WI.hurt, 2);
    else { drawTorso(c, p, glowK, time, WI.hurt); drawTrinkets(c, S, p.lean + (T.rot || 0)); }
    drawTabard(c, p, time, S.tabA, pps > 0);
    if (!torsoSpr) backShoulder(c);
  }
  function ezHornglut(c, P, wrath, M0inv, wantEmb) {
    /* Glut an den Hornspitzen (bei Tempo, Zorn, im Schlag) */
    if (wantEmb) { const tipH = Math.random() < 0.5 ? [7.2, -16.2] : [-6.9, -16.4]; const w = toWorld(c, M0inv, tipH[0], tipH[1]); Z.fx.p({ x: w[0], y: w[1], vx: -P.vx * 0.25 + (Math.random() - 0.5) * 12, vy: -18 - Math.random() * 16, life: 0.45, size: 1.3, col: wrath ? "#ff4a2a" : "#ff8a3a", kind: "glow", add: true }); }
  }
  function ezKopf(c, P, time, S, o) {
    const { p, T, headA, glowK, wrath, alpha, pps, M0inv, wantEmb, wantBreath } = o;
    c.save(); c.translate(1.1, -12.4); c.rotate(headA);
    if (WI.headTurn > 0) { let hs = Math.cos(WI.headTurn * PI); if (Math.abs(hs) < 0.18) hs = hs < 0 ? -0.18 : 0.18; c.translate(0.6, 0); c.scale(hs, 1); c.translate(-0.6, 0); }
    const rotW = p.lean + headA + (T.rot || 0);
    if (pps) {
      const hk = "PH|" + pps + "|" + (wrath ? 1 : 0) + (WI.hurt > 0.3 ? 1 : 0) + (P.anim && P.anim.blink > 0 ? 1 : 0) + (glowK > 0.02 ? 1 : 0);
      drawHead(c, P, glowK, time, alpha, WI.hurt, wrath, rotW, 2);
      if (!partSpr(c, hk, 11, 9, 19, 4, pps, g => drawHead(g, P, glowK, 0, 1, WI.hurt, wrath, 0, 1))) drawHead(c, P, glowK, time, alpha, WI.hurt, wrath, rotW, 1);
      drawHead(c, P, glowK, time, alpha, WI.hurt, wrath, rotW, 3);
    } else drawHead(c, P, glowK, time, alpha, WI.hurt, wrath, rotW);
    ezHornglut(c, P, wrath, M0inv, wantEmb);
    /* Atemwolke aus der Maske */
    if (wantBreath) { const w = toWorld(c, M0inv, 5.6, -1.2); for (let i = 0; i < 2; i++) Z.fx.p({ x: w[0] + P.face * i, y: w[1], vx: P.face * (10 + i * 6) + P.vx * 0.3, vy: -4 - i * 3, life: 0.9 + i * 0.3, size: 1.4 + i * 0.5, col: "#e8e2dc", kind: "smoke", a: 0.55, drag: 0.94 }); }
    c.restore();
  }
  /* Glanz beim Aufladen: Lichtpunkt wandert die Klinge entlang, voll geladen blitzt die Spitze */
  function ezLadeglanz(c, P, act, time) {
    let gl = 0;
    if (act && act.type === "charge") gl = cl(act.charge || 0, 0, 1);
    else if (act && act.type === "melee" && act.phase === "pre" && act.def && (act.def.heavy || W2H[WI.icon])) gl = cl(act.t / Math.max(0.01, act.def.pre), 0, 1);
    if (gl > 0.25 && !P.dead) {
      const tp = tipOf(WI.icon), run = (time * 3.2) % 1, gx = lp(tp[0], tp[2], run), gy = lp(tp[1], tp[3], run);
      const pa = c.globalAlpha; c.globalCompositeOperation = "lighter";
      c.globalAlpha = pa * (gl - 0.25) * 1.2 * Math.sin(run * PI); star4(c, gx, gy, 1.6 + gl, "#fff4dc", time * 4);
      if (gl > 0.92) { const pu = 0.7 + 0.3 * Math.sin(time * 30); c.globalAlpha = pa * pu; star4(c, tp[2], tp[3], 3.4 * pu + 1, "#fffaf0", 0.3); c.globalAlpha = pa; glow(c, tp[2], tp[3], 7, "rgba(255,220,150,.8)", pu); }
      c.globalAlpha = pa; c.globalCompositeOperation = "source-over";
    }
  }
  /* Waffe in der vorderen Hand, dazu Schwungspur und Ladeglanz */
  function ezWaffeVorn(c, P, time, S, o) {
    const { fA, F0, pps, act, swingOn } = o, ext = WI.ext;
    c.save(); c.translate(fA[0], fA[1]); c.rotate(WI.ang);
    weaponP(c, WI.icon, WI.col, time, WI.icon === "bow" || WI.icon === "whip" || WI.icon === "xbow" ? ext : 0, pps);
    if (Z.w115waffe) Z.w115waffe(c, P, tipOf(WI.icon)); // W115: Glut-Aufleuchten der Waffe beim Kritischen (wucht115.js)
    if (swingOn) {
      const sm = act.def && act.def.smear, cls = FISTS[WI.icon] ? "fist" : (sm && sm.stab) || WI.icon === "spear" && !(sm && !sm.stab) ? "stab" : WI.icon === "whip" ? "whip" : W2H[WI.icon] || (act.def && act.def.heavy) ? "heavy" : "blade";
      trailPush(S, F0.inverse().multiply(c.getTransform()), WI.icon, time, cls); S.trCol = WI.col;
    }
    ezLadeglanz(c, P, act, time);
    c.restore();
  }
  /* Teile von Z.drawPlayer: Deckkraft (unsichtbar, Unverwundbarkeit flackert), Hauch und Glutflug, Streckung im Sprung, Handziele, Rückenschild, Flasche, Waffenspur */
  function deckkraft(P, time) {
    const flick = P.iframe > 0 && P.hurtT <= 0 && P.rollT <= 0 && !P.ledge && Math.floor(time * 20) % 2 === 0 && P.iframe < 0.7 && P.iframe > 0.05 && !(P.act && P.act.dash);
    return P.invis > 0 ? 0.28 : flick ? 0.45 : 1;
  }
  function ezHauch(P, S, dt, low, wrath) {
    const wantEmb = !low && !P.dead && !Z.w91haut /* W91: Hornglut nur bei Ezekiel */ && (wrath || Math.abs(P.vx) > 140 || (P.act && P.act.type === "melee" && P.act.phase === "act")) && Math.random() < dt * (wrath ? 22 : 7);
    let wantBreath = false;
    if (!P.dead && dt > 0 && isCold()) { S.breathT -= dt; if (S.breathT <= 0) { wantBreath = true; S.breathT = Math.abs(P.vx) > 60 ? 0.9 : 2.3; } }
    return { wantEmb, wantBreath };
  }
  function ezStreckung(c, P) {
    if (P.onGround || P.climbing || P.ledge || P.dead) return;
    const k = cl(-P.vy / 420, -1, 1); if (k > 0.15) c.scale(1 - k * 0.06, 1 + k * 0.08); else if (k < -0.6) c.scale(1.03, 0.97);
  }
  function ezHandziele(p, T) {
    let hFx = SF[0] + p.hFx, hFy = SF[1] + p.hFy, hBx = SB[0] + p.hBx, hBy = SB[1] + p.hBy;
    if (T.handAbsF) { hFx = T.handAbsF[0]; hFy = T.handAbsF[1]; hBx = T.handAbsB[0]; hBy = T.handAbsB[1]; T.handAbsF = null; T.handAbsB = null; }
    /* zweiter Griff an Zweihändern: hintere Hand greift tiefer am Schaft */
    if (WI.grip2 != null && WI.icon) { hBx = hFx + Math.cos(WI.ang) * WI.grip2; hBy = hFy + Math.sin(WI.ang) * WI.grip2; }
    return [hFx, hFy, hBx, hBy];
  }
  function ezRueckenschild(c, p, time, pps) { const q = [0, 0]; toF(-4.4, -6.5, q); c.save(); c.translate(q[0], q[1]); c.rotate(p.lean + 0.2); c.scale(0.7, 0.7); weaponP(c, WI.shieldBack.icon, WI.shieldBack.col, time, 0, pps); c.restore(); }
  function ezTrinkflasche(c, fA, alpha) { c.save(); c.translate(fA[0], fA[1]); c.rotate(-0.6 - WI.flask * 1.2); poly(c, [-1.6, 0, 1.6, 0, 2.2, -4.6, 0.8, -5.2, -0.8, -5.2, -2.2, -4.6], "#e8d8d0"); poly(c, [-1.3, -0.4, 1.3, -0.4, 1.8, -3.4, -1.8, -3.4], "#c02a2a"); limb(c, 0, -5.2, 0, -6.4, 1.3, "#8a6a40"); glow(c, 0, -2.5, 5, "rgba(255,80,80,.5)", alpha); c.restore(); }
  function ezWaffenspur(c, P, S, time, alpha, low, F0) {
    if (S.trail && S.trail.length && (S.trFace !== P.face)) S.trail.length = 0;
    S.trFace = P.face;
    if (!low && S.trail && S.trail.length) { c.save(); c.setTransform(F0); drawTrail(c, S, time, trailCol(S.trCol || WI.col || "#ffd8b0"), alpha); c.restore(); }
  }
  Z.drawPlayer = function (c, P, time) {
    if (!P.cape) capeInit(P);
    const S = pstate(P);
    const dt = S.lt == null ? 0 : cl(time - S.lt, 0, 0.1); S.lt = time; S.pdt = dt;
    secPre(S, P, dt, time);
    const low = lowGfx();
    const alpha = deckkraft(P, time);
    const cx = P.x + P.w / 2, fy = P.y + P.h;
    const wrath = P.wrath > 0;
    /* Glut-Aura bei Darkin-Zorn */
    if (wrath) { glow(c, cx, P.y + 14, 30 + Math.sin(time * 10) * 4, "rgba(255,40,40,.45)"); if (Math.random() < 0.5) Z.fx.p({ x: cx + (Math.random() - 0.5) * 14, y: P.y + Math.random() * P.h, vx: 0, vy: -40, life: 0.5, size: 2, col: "#ff3a2a", kind: "glow", add: true }); }
    if (ezRolle(c, P, S, low, alpha, cx, fy)) return;
    /* ---- Pose bestimmen und überblenden ---- */
    computePose(TG, P, time, S);
    if (Z.w91pose) try { Z.w91pose(TG, P, time, S, WI, setH); } catch (err) { Z.w91pose = null; console.error("W91", err); } /* W91: Haltungen der Gefährten, Waffe-Aufheben-Schwung (schwung91.js) */
    const { T, p } = ezLeiterhieb(P, S, dt);
    ezWaffenwinkel(P, S);
    const { headA, glowK } = ezWappenrock(P, time, S, dt, wrath, p);
    ezUmhang(P, cx, fy, T);
    /* Umhang (in Weltkoordinaten) */
    drawCape(c, P, alpha, time, glowK);
    let M0inv = null; /* Weltmatrix nur bei Bedarf lesen (getTransform legt jedes Mal ein Objekt an) */
    /* Stufe 0: feste Teile (Rumpf, Kopf, Schulterpanzer, Waffen) aus dem Sprite-Zwischenspeicher, doppelt aufgelöst (drehen sauber);
       Gliedmaßen (IK), Umhang, Wappenrock, Pendel und alles Leuchten bleiben dynamisch */
    let pps = 0;
    if (Z.gq && Z.gq.lean && !Z.sprOff && c.canvas && c.canvas.id === "cv" && Z.gfx) { pps = Math.max(1, Math.round(Z.gfx.scale * 4) / 2); sprTick(); }
    const { wantEmb, wantBreath } = ezHauch(P, S, dt, low, wrath);
    if (wantEmb || wantBreath) M0inv = c.getTransform().inverse();
    c.save(); c.translate(cx, fy); c.scale(P.face, 1); c.globalAlpha = alpha;
    /* Streckung im Sprung, Stauchung beim Fallen (Squash & Stretch) */
    ezStreckung(c, P);
    const F0 = ezLandefeder(c, P, S, low, T);
    /* Bodenschatten */
    if (P.onGround && !P.dead) { c.save(); c.globalAlpha = alpha * 0.28; ell(c, p.hx * 0.3, 0.6, 6.5, 1.3, "#000"); c.restore(); }
    /* Schultern und Hüftgelenke */
    toF(0.6, -10.4, SF); toF(-1.8, -10.2, SB);
    const hipF = [p.hx + 0.9, p.hy], hipB = [p.hx - 0.9, p.hy];
    /* Handziele */
    const [hFx, hFy, hBx, hBy] = ezHandziele(p, T);
    /* ---- hinteres Bein, hinterer Arm ---- */
    drawLeg(c, hipB[0], hipB[1], p.fBx, p.fBy - 1.3, p.toeB, false, glowK, time, pps);
    /* Schild auf dem Rücken */
    if (WI.shieldBack && !P.dead) ezRueckenschild(c, p, time, pps);
    const bA = drawArm(c, SB[0], SB[1], hBx, hBy, T.eB, false, glowK, time, pps);
    ezHintereHand(c, P, time, S, alpha, pps, F0, bA);
    /* ---- vorderes Bein (unter dem Wappenrock) ---- */
    drawLeg(c, hipF[0], hipF[1], p.fFx, p.fFy - 1.3, p.toeF, true, glowK, time, pps);
    /* ---- Rumpf ---- */
    c.save(); c.translate(p.hx, p.hy); c.rotate(p.lean);
    ezTeileBild(c, time, S, T, p, glowK, pps);
    ezKopf(c, P, time, S, { p, T, headA, glowK, wrath, alpha, pps, M0inv, wantEmb, wantBreath });
    c.restore();
    /* ---- vorderer Arm, Waffe, Schulterpanzer ---- */
    /* Waffenspur (unter dem Arm, über dem Körper) */
    const act = P.act, swingOn = !low && act && act.type === "melee" && WI.icon && !P.dead && (act.phase === "act" || (act.phase === "post" && act.t < 0.05) || P.plunge);
    ezWaffenspur(c, P, S, time, alpha, low, F0);
    const fA = drawArm(c, SF[0], SF[1], hFx, hFy, T.eF, true, glowK, time, pps);
    if (WI.icon) ezWaffeVorn(c, P, time, S, { fA, F0, pps, act, swingOn });
    if (!swingOn && S.trail && S.trail.length && act && act.type === "melee" && act.phase === "pre") S.trail.length = 0;
    if (WI.flask > 0) ezTrinkflasche(c, fA, alpha);
    if (WI.glowHand) { glow(c, fA[0] + 1.5, fA[1], 7, "rgba(255,150,70,.6)", alpha); circ(c, fA[0] + 1.5, fA[1], 1.2, "#ffe0b0"); }
    drawHand(c, fA[0], fA[1], true, pps > 0);
    /* vorderer Schulterpanzer (über dem Oberarm) */
    c.save(); c.translate(SF[0], SF[1]); c.rotate(p.lean * 0.5 + (Math.atan2(fA[3] - SF[1], fA[2] - SF[0]) - PI / 2) * 0.3);
    if (!(pps && partSpr(c, "PS|" + pps, 8, 5, 7, 4, pps, shoulderF))) shoulderF(c);
    c.restore();
    /* Treffer: kurzes rotes Aufleuchten */
    if (WI.hurt > 0.3) glow(c, p.hx, p.hy - 8, 12, "rgba(255,40,30,.5)", alpha * WI.hurt);
    c.restore();
  };

  /* ======================= GEGNER ======================= */
  /* Q: Animationszustand des gerade gezeichneten Gegners (für alle Gestalten gleich ausgewertet)
     ph: ""/"pre"/"act"/"post", pre/act/post: Fortschritt 0..1, kind: Angriffsart, hurt: Rückstoß 0..1,
     dead: Todesfortschritt 0..1, alt: Wechselschlag bei Kombos */
  const Q = { ph: "", pre: 0, act: 0, post: 0, kind: "", hurt: 0, dead: 0, deadT: 0, alt: 0, air: false, time: 0, sw: 0, swy: 0 }; // W100: sw/swy
  /* Winkel/Wert für einen Schwung: Ruhe → ausgeholt → durchgezogen → zurück */
  function swing(rest, back, fwd) {
    if (Q.ph === "pre") return lp(rest, back, eo(Q.pre));
    if (Q.ph === "act") return lp(back, fwd, eo(Q.act));
    if (Q.ph === "post") return lp(fwd, rest, eio(Q.post));
    return rest;
  }
  /* 0 in Ruhe, steigt beim Ausholen auf 1, bleibt im Schlag, klingt danach ab */
  function charge() { return Q.ph === "pre" ? eo(Q.pre) : Q.ph === "act" ? 1 : Q.ph === "post" ? 1 - Q.post : 0; }
  /* Zittern am Ende des Ausholens */
  function shake(a) { return Q.ph === "pre" && Q.pre > 0.7 ? jit(Q.time, 3) * a * (Q.pre - 0.7) / 0.3 : 0; }
  function setQ(e, time) {
    Q.time = time; Q.ph = ""; Q.pre = Q.act = Q.post = 0; Q.kind = ""; Q.alt = 0;
    const act = e.act, d = e.def;
    if (act && act.a) {
      const a = act.a; Q.kind = a.k || ""; Q.ph = act.phase;
      if (act.phase === "pre") Q.pre = cl(act.t / Math.max(0.01, a.pre || 0.3), 0, 1);
      else if (act.phase === "act") {
        const gap = a.n > 1 && a.gap ? a.gap : 0;
        if (gap) { Q.alt = Math.floor(act.t / gap) % 2; Q.act = cl((act.t % gap) / Math.max(0.05, Math.min(gap * 0.8, (a.act || 0.1) + 0.04)), 0, 1); }
        else Q.act = cl(act.t / Math.max(0.05, (a.act || 0.1) + 0.03), 0, 1);
      } else if (act.phase === "post") Q.post = cl(act.t / Math.max(0.01, a.post || 0.3), 0, 1);
    }
    Q.hurt = e.dead ? 0 : Math.max(e.kbT > 0 ? cl(e.kbT / 0.18, 0, 1) : 0, e.stagger > 0 ? cl(e.stagger * 3, 0, 0.8) : 0);
    Q.deadT = e.dead ? e.deadT || 0 : 0; Q.dead = e.dead ? cl(Q.deadT / 0.3, 0, 1) : 0;
    Q.air = !e.onGround && !d.fly;
  }
  /* Beine mit Knie (IK): Hüfte (hx,hy), Schrittlänge, Farben; Füße stehen in Ruhe, schreiten im Lauf */
  function legs(c, k, o) {
    const hy = o.hy, len = o.len, mv = o.mv, ph = o.ph, st = o.stride || 3, lift = o.lift || 2, sp = o.spread == null ? 2 : o.spread;
    const l1 = len * 0.5, l2 = len * 0.5;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1; /* i=0 hinteres Bein */
      let fx, fy;
      if (mv) { const a = ph + (i ? PI : 0); fx = Math.sin(a) * st; fy = -Math.max(0, Math.cos(a)) * lift; }
      else { fx = (i ? sp : -sp); fy = 0; }
      if (Q.ph === "pre" && !mv) fx += (i ? -0.5 : -1.5) * eo(Q.pre) * (o.brace || 1);
      if ((Q.ph === "act" || Q.ph === "post") && !mv) fx += (i ? 2.2 : -1) * (Q.ph === "act" ? eo(Q.act) : 1 - Q.post) * (o.brace || 1);
      if (Q.air) { fx = i ? 2 : -1.5; fy = i ? -3 : -1.5; }
      const hx = (o.hx || 0) + (i ? 0.8 : -0.8);
      const [kx, ky, ax, ay] = ik(hx, hy, fx, fy - (o.ankle || 0.8), l1, l2, o.bend || 1);
      const colT = k(i ? o.colF : o.colB), colS = k(i ? (o.colF2 || o.colF) : (o.colB2 || o.colB));
      limb(c, hx, hy, kx, ky, o.w, colT); limb(c, kx, ky, ax, ay, o.w * 0.88, colS);
      if (o.foot !== false) { const fc = k(i ? (o.footF || "#1a1410") : (o.footB || "#120e0c")); poly(c, [ax - 1.2, ay - 0.6, ax + 0.8, ay - 0.9, ax + (o.toe || 2.4), ay + 0.4, ax + (o.toe || 2.4), ay + 0.9, ax - 1.2, ay + 0.9], fc); }
      if (o.knee) circ(c, kx + 0.3, ky, o.w * 0.45, k(o.knee));
    }
  }
  /* Arm per IK von der Schulter zu einem Handziel; gibt [hx,hy,ex,ey] */
  function arm(c, k, sx, sy, tx, ty, l1, l2, w, col, col2, bend) {
    const r = ik(sx, sy, tx, ty, l1, l2, bend == null ? -1 : bend);
    limb(c, sx, sy, r[0], r[1], w, k(col)); limb(c, r[0], r[1], r[2], r[3], w * 0.9, k(col2 || col));
    return [r[2], r[3], r[0], r[1]];
  }
  /* Handziel aus Winkel (0 = vorn, PI/2 = unten) und Reichweite */
  const HT = [0, 0];
  function hand(sx, sy, ang, r) { HT[0] = sx + Math.cos(ang) * r; HT[1] = sy + Math.sin(ang) * r; return HT; }
  /* Todesarten je Gestalt */
  const DEATH = { goblin: "fall", human: "fall", zombie: "fall", armor: "scatter", golem: "crumbleBig", golemBig: "crumbleBig", kuotoa: "fall", duergar: "fall", ettercap: "fall", mane: "fall", blight: "fall",
    skel: "crumble", blob: "splat", bloat: "burst", wraith: "fade", wisp: "fade", sac: "splat", rat: "flip", spider: "flip", crab: "flip", wolf: "side", wolfrider: "side",
    stirge: "drop", harpy: "drop", ray: "drop", dummy: "none" };

  /* Wie stark sich der ganze Körper beim Ausholen/Schlagen neigt */
  const LEANF = { wolf: 0.35, wolfrider: 0.35, rat: 0.3, spider: 0.25, crab: 0.3, blob: 0, bloat: 0.3, wisp: 0, sac: 0, ray: 0.3, stirge: 0.4, harpy: 0.6, wraith: 0.6, golem: 0.6, golemBig: 0.6, dummy: 0, dragon: 0.25, demogorgon: 0, wasp: 0.35, vulture: 0.5, giant: 0.7 };

  /* Animationsgedächtnis je Gegner: geglättete Geschwindigkeit (Gewicht/Neigung), Rückstoß-Feder,
     eingefrorene Zeit, Aufmerksam-Werden. Nur kleine Zahlen, kein Zeichnen. */
  const EST = new WeakMap();
  function estate(e, time) {
    let s = EST.get(e);
    if (!s) { s = { lt: time, sv: e.vx || 0, kr: 0, kv: 0, kd: 1, fz: null, fa: 0, am: 0.5, pa: e.alertT || 0, sq: 0, sqv: 0, air: !e.onGround }; EST.set(e, s); }
    const dt = cl(time - s.lt, 0, 0.05); s.lt = time; s.dt = dt;
    return s;
  }
  /* niedrige Grafikstufe („Handheld“): weniger Zusatzschmuck */
  const lowGfx = () => !!(Z.gq && (Z.gq.level === 0 || (Z.gq.level === -1 && Z.gq.part < 0.3)));
  Z.lowGfx = lowGfx;
  /* vierzackiger Stern (Betäubung, Glanz) */
  function star4(c, x, y, r, col, rot) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (rot || 0) + i * PI / 4, rr = i % 2 ? r * 0.32 : r; if (i) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  Z.draw.star4 = star4;
  /* Flammenzunge (Spitze nach oben), Höhe h, Breite w */
  function flame(c, x, y, w, h, col, sway) {
    c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y);
    c.quadraticCurveTo(x - w * 1.05, y - h * 0.55, x + sway, y - h);
    c.quadraticCurveTo(x + w * 1.05, y - h * 0.55, x + w, y);
    c.quadraticCurveTo(x, y + w * 0.7, x - w, y); c.fill();
  }
  /* Zustands-Überlagerungen in Weltkoordinaten (nach der Gestalt) */
  function statusFx(c, e, d, time, S, low) {
    const x = e.x, y = e.y, w = e.w, h = e.h, cx = x + w / 2;
    const st = e.st || {};
    /* Eis: Kristallpanzer an den Füßen und Kanten, Reif-Funkeln (kein Blau: weiß, grünlich-grau) */
    if (e.frozenT > 0) {
      const a = Math.min(1, e.frozenT * 3);
      c.save(); c.globalAlpha *= a;
      const n = Math.max(3, Math.min(7, Math.round(w / 5)));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, bx = x + u * w, hh = Math.min(h * 0.42, 3 + h * (0.12 + 0.2 * Math.abs(Math.sin(i * 2.7 + 1)))), ww = w / n * 0.62 + 0.8;
        const tilt = (u - 0.5) * 3;
        poly(c, [bx - ww, y + h + 0.5, bx - ww * 0.4 + tilt * 0.3, y + h - hh, bx + tilt, y + h - hh - ww * 0.8, bx + ww * 0.5 + tilt * 0.3, y + h - hh * 0.8, bx + ww, y + h + 0.5], i % 2 ? "rgba(236,246,242,.72)" : "rgba(214,232,226,.66)");
        limb(c, bx - ww * 0.25, y + h - 1, bx + tilt * 0.8, y + h - hh - ww * 0.5, 0.5, "rgba(255,255,255,.9)");
      }
      /* Splitterkappe oben und Reif-Linien */
      poly(c, [cx - w * 0.35, y + 2, cx - w * 0.1, y - 2.5, cx + w * 0.05, y + 1, cx + w * 0.3, y - 1.5, cx + w * 0.4, y + 2.5], "rgba(240,250,246,.7)");
      c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 0.5; c.beginPath();
      c.moveTo(x + 1, y + h * 0.3); c.lineTo(x + w * 0.3, y + h * 0.45); c.lineTo(x + w * 0.2, y + h * 0.65);
      c.moveTo(x + w - 1, y + h * 0.2); c.lineTo(x + w * 0.7, y + h * 0.4); c.stroke();
      if (!low) for (let i = 0; i < 3; i++) { const ph = (time * 0.9 + i * 0.37) % 1; if (ph < 0.35) { const s = Math.sin(ph / 0.35 * PI); star4(c, x + w * ((i * 0.37 + 0.2) % 1), y + h * ((i * 0.61 + 0.15) % 1), 2.2 * s, "rgba(255,255,255,.95)", 0.4); } }
      c.restore();
    }
    /* Brennen: Flammenzungen auf dem Körper (additiv), dunkle Rußkante */
    if (st.burn > 0 && !(e.frozenT > 0)) {
      const a = Math.min(1, st.burn * 2);
      c.save(); c.globalAlpha *= a; c.globalCompositeOperation = "lighter";
      const n = low ? 2 : Math.max(2, Math.min(5, Math.round(w / 6)));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, fx = x + w * (0.15 + u * 0.7), ph = time * 9 + i * 2.1;
        const fh = h * (0.32 + 0.12 * Math.sin(ph)) + 2, fw = 1.6 + w * 0.06, base = y + h * (0.45 + 0.35 * ((i * 0.53) % 1));
        flame(c, fx, base, fw, fh, "rgba(255,90,20,.55)", Math.sin(ph * 1.3) * 1.5);
        flame(c, fx, base, fw * 0.55, fh * 0.62, "rgba(255,210,110,.75)", Math.sin(ph * 1.3) * 1.1);
      }
      c.restore();
      glow(c, cx, y + h * 0.5, h * 0.75, "rgba(255,110,30,.35)", a);
    }
    /* Gift: aufsteigende grüne Bläschen, Tropfen, fahler Schimmer */
    if (st.poison > 0) {
      const a = Math.min(1, st.poison * 2);
      c.save(); c.globalAlpha *= a;
      const n = low ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const ph = (time * 0.8 + i * 0.29) % 1, bx = x + w * ((i * 0.41 + 0.2) % 1) + Math.sin(time * 4 + i) * 1.2, by = y + h * 0.5 - ph * (h * 0.6 + 6);
        const r = 0.8 + ((i * 7) % 3) * 0.35 + ph * 0.5;
        c.globalAlpha = a * (ph < 0.85 ? 0.9 : (1 - ph) / 0.15 * 0.9);
        c.strokeStyle = "#9ad04a"; c.lineWidth = 0.6; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.stroke();
        circ(c, bx - r * 0.35, by - r * 0.35, r * 0.3, "rgba(220,255,170,.8)");
      }
      const dp = (time * 1.3) % 1; c.globalAlpha = a * (1 - dp); circ(c, x + w * 0.6, y + h * 0.55 + dp * h * 0.45, 0.7, "#7ab03a");
      c.restore();
      glow(c, cx, y + h * 0.5, h * 0.6, "rgba(140,210,60,.28)", a * (0.7 + 0.3 * Math.sin(time * 5)));
    }
    /* Betäubung: kreisende Sterne (und bei großen Gegnern zwei Vögelchen) über dem Kopf */
    if (st.stun > 0 && !(e.frozenT > 0) && !e.dead) {
      const hy = y - 4, rx = Math.max(5, w * 0.45), ry = 2.2;
      const n = d.heavy ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = time * 5 + i * TAU / n, sx = cx + Math.cos(a) * rx, sy = hy + Math.sin(a) * ry, front = Math.sin(a) > 0;
        const sz = (front ? 2.4 : 1.7) * (0.9 + 0.1 * Math.sin(time * 12 + i));
        if (d.heavy && i % 2) {
          /* Vögelchen: zwei flatternde Bögen */
          const fl = Math.sin(time * 22 + i) * 1.1;
          c.strokeStyle = front ? "#f0e6d8" : "#a8a098"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(sx - 2.2, sy - fl); c.quadraticCurveTo(sx - 1, sy - 1.2, sx, sy); c.quadraticCurveTo(sx + 1, sy - 1.2, sx + 2.2, sy - fl); c.stroke();
        } else star4(c, sx, sy, sz, front ? "#ffe48a" : "#c8a050", a);
      }
      if (!low) glow(c, cx, hy, rx + 3, "rgba(255,220,120,.25)");
    }
  }
  /* „!“-Sprechblase beim Aufmerksam-Werden (weiß, rund – bewusst anders als die gelben Angriffs-Warnungen) */
  function alertBubble(c, x, y, u, ps) { // W85: ps (Sprite-Maßstab) neu; Form in alertBubbleForm
    const pop = u < 0.25 ? eb(u / 0.25) : 1, fade = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
    if (fade <= 0) return;
    c.save(); c.globalAlpha *= fade; c.translate(x, y - (u < 0.25 ? (1 - u / 0.25) * 3 : 0)); c.scale(pop, pop);
    // W85: Blase als Sprite (Hoch/Mittel, ps = Pixel je Einheit)
    if (ps && fade >= 0.999 && partSpr(c, "AB|" + ps, 5, 5, 9.5, 3.5, ps, g => alertBubbleForm(g))) { c.restore(); return; }
    alertBubbleForm(c);
    c.restore();
  }
  function alertBubbleForm(c) {
    c.fillStyle = "rgba(20,14,12,.85)"; c.beginPath(); c.ellipse(0, -4, 4.4, 4.8, 0, 0, TAU); c.fill();
    poly(c, [-1.6, 0, 1.2, 0, -2.4, 2.8], "rgba(20,14,12,.85)");
    c.fillStyle = "#fff4e4"; c.beginPath(); c.ellipse(0, -4, 3.6, 4, 0, 0, TAU); c.fill();
    poly(c, [-1, -0.5, 0.6, -0.5, -1.8, 1.8], "#fff4e4");
    c.fillStyle = "#c0281e"; c.fillRect(-0.7, -7, 1.4, 3.6); c.fillRect(-0.7, -2.6, 1.4, 1.3);
  }

  /* ---------- Sprite-Zwischenspeicher für Gegner-Gestalten (nur Stufe 0 / Handheld) ----------
     Die Gestalt (Gliedmaßen, Waffe, Gesicht) wird je Gegnerart × Zustand × quantisiertem Bild einmal in eine kleine
     Leinwand gezeichnet (beim ersten Bedarf, höchstens wenige je Bild) und danach nur noch per drawImage gesetzt.
     Ganzkörper-Bewegung (Ausholen-Neigung, Rückstoß, Stauchen, Tod), Blickrichtung (Spiegelung), Leuchten der
     Vorwarnung, Zustände, Glyphen und Balken bleiben dynamisch. Speicher: LRU-Obergrenze (32 MB, minimal 20 MB).
     Bilder je Zyklus: Ruhe 12 (2 s, 6 B/s), Lauf 8 je Schritt-Zyklus, Ausholen 6 (letztes = voll ausgeholt), Schlag 6, Nachlauf 4, Tod 6. */
  const SPR = new Map(), SPRBIG = new WeakMap(), DID = new WeakMap();
  let sprDid = 0, sprFrame = -1, sprMade = 0, sprScratch = null, sprSg = null;
  let rbEmpty = 0, rbFull = 0; /* W22 Geist */
  // W85: Sprite-Weg auch auf Hoch/Mittel (sprite85.js) – sprW85: dieser Aufruf nutzt ihn; sprMode: Stufe der Seiten im Speicher
  let sprW85 = false, sprMode = "", sprMs = 0; /* sprMs: Aufbauzeit in diesem Bild (Hoch/Mittel: Zeitbudget statt fester Zahl) */
  const SPRS = { hit: 0, miss: 0, fall: 0, evict: 0, scan: 0 };
  /* Sammelseiten (Atlas) in drei Größen: 128² für gewöhnliche Gestalten, 256²/512² für große. Kleine Seiten sind deutlich
     billiger – drawImage aus einer Leinwand und das Nachschreiben kosten in Chrome mit der Größe der Quell-Leinwand.
     Obergrenze 32 MB (minimal 20 MB); verdrängt wird die am längsten unbenutzte Seite. */
  const PAGES = [], CUR = {};
  let pgBytes = 0;
  const sprMaxBytes = () => (sprMode[0] === "H" && Z.sprite85 ? Z.sprite85.mb() : Z.gq && Z.gq.mini ? 20 : 32) * 1048576; // W85: eigene Obergrenze
  function defId(d) { let i = DID.get(d); if (!i) { i = ++sprDid; DID.set(d, i); } return i; }
  function pageDrop(pg) {
    for (const k of pg.keys) SPR.delete(k);
    pg.keys.length = 0; pg.gen++; pgBytes -= pg.B || pg.S * pg.S * 4; pg.cv.width = pg.cv.height = 0; SPRS.evict++; // W85: pg.B = eigene Leinwand
    const i = PAGES.indexOf(pg); if (i >= 0) PAGES.splice(i, 1);
    for (const k in CUR) if (CUR[k] === pg) CUR[k] = null;
  }
  /* W22 Geist: alle Sprite-Seiten verwerfen (Kontextverlust, verfälschtes Rücklesen, Wächter) – Neuaufbau beim nächsten Bedarf */
  (Z._cachesNeu = Z._cachesNeu || []).push(() => {
    for (const pg of PAGES.slice()) pageDrop(pg);
    SPR.clear(); SBOX.clear(); pgBytes = 0; for (const k in CUR) CUR[k] = null; sprScratch = null; sprSg = null; rbEmpty = 0;
  });
  function pageAlloc(bw, bh) {
    const pw = bw + 2, ph = bh + 2; /* 1 px Rand gegen Überblenden beim Filtern */
    // W85: große Gestalten auf Hoch/Mittel bekommen eine eigene, passgenaue Leinwand (Sammelseiten ließen dort bis zu 70 % leer),
    // kleinere teilen sich 256er-Seiten (wenige Leinwände: jede neue kostet spürbar)
    if (sprW85 && Math.max(pw, ph) > 128 && pw <= 512 && ph <= 512) {
      const w = (pw + 7) & ~7, h = (ph + 7) & ~7, B = w * h * 4;
      while (pgBytes + B > sprMaxBytes()) {
        let lru = null; for (const q of PAGES) if (q.used < sprFrame && (!lru || q.used < lru.used)) lru = q;
        if (!lru) return null;
        pageDrop(lru);
      }
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const pg = { cv, g: cv.getContext("2d"), S: 0, B, keys: [], used: sprFrame, gen: 0, x: 0, y: 0, rh: 0 }; PAGES.push(pg); pgBytes += B;
      return { pg, sx: 1, sy: 1 };
    }
    const S = sprW85 && Math.max(pw, ph) <= 128 ? 256 : Math.max(pw, ph) <= 128 ? 128 : Math.max(pw, ph) <= 256 ? 256 : 512; // W85: 256er-Seiten
    if (pw > S || ph > S) return null;
    let pg = CUR[S];
    if (pg) { if (pg.x + pw > S) { pg.x = 0; pg.y += pg.rh; pg.rh = 0; } if (pg.y + ph > S) pg = CUR[S] = null; }
    if (!pg) {
      while (pgBytes + S * S * 4 > sprMaxBytes()) {
        let lru = null; for (const q of PAGES) if (q.used < sprFrame && (!lru || q.used < lru.used)) lru = q;
        if (!lru) return null;
        pageDrop(lru);
      }
      const cv = document.createElement("canvas"); cv.width = cv.height = S;
      cv.addEventListener("contextrestored", () => { Z.cachesNeu && Z.cachesNeu("sprite-kontext"); }); /* W22 Geist: Seite nach Kontextverlust leer */
      pg = { cv, g: cv.getContext("2d"), S, keys: [], used: 0, gen: 0, x: 0, y: 0, rh: 0 }; PAGES.push(pg); pgBytes += S * S * 4; CUR[S] = pg;
    }
    const sx = pg.x + 1, sy = pg.y + 1; pg.x += pw; if (ph > pg.rh) pg.rh = ph; pg.used = sprFrame;
    return { pg, sx, sy };
  }
  /* In Zwischenleinwand zeichnen (Rahmen lokal: links L, rechts R, oben U, unten D; Maßstab ps), benutzten Bereich
     suchen und in eine Sammelseite kopieren. Rückgabe null = nicht möglich (zu groß, Fehler), {pg:null} = leer.
     edge (falls übergeben) wird gesetzt, wenn der Inhalt an den Rahmen stößt. */
  function sprMake(key, L, R, U, D, ps, draw, edge) {
    const W = Math.ceil((L + R) * ps), H = Math.ceil((U + D) * ps);
    if (W > 640 || H > 640 || W < 1 || H < 1) return null;
    if (!sprScratch) { sprScratch = document.createElement("canvas"); sprScratch.width = sprScratch.height = 160; sprSg = sprScratch.getContext("2d", { willReadFrequently: true }); }
    if (sprScratch.width < W || sprScratch.height < H) { sprScratch.width = Math.max(sprScratch.width, W); sprScratch.height = Math.max(sprScratch.height, H); }
    const g = sprSg;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
    g.save(); g.setTransform(ps, 0, 0, ps, L * ps, U * ps);
    try { draw(g, 0, 0, W, H); } catch (err) { g.restore(); return null; }
    g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    /* benutzten Bereich suchen (Deckkraft > 2/255) */
    let x0 = W, x1 = -1, y0 = H, y1 = -1, img = null; // W85: img → putImageData statt Kopie aus der Zwischenleinwand
    /* W22 Geist: verfälschtes Rücklesen (Brave-Shields & Co.) → ganzer Rahmen statt Umriss-Suche (sonst „leer“ = unsichtbar) */
    if (Z.canvasLesbar && !Z.canvasLesbar()) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
    else {
      img = g.getImageData(0, 0, W, H); const px = new Uint32Array(img.data.buffer);
      for (let y = 0; y < H; y++) {
        const o = y * W; let a = -1, b = -1;
        for (let x = 0; x < W; x++) if ((px[o + x] >>> 24) > 2) { a = x; break; }
        if (a < 0) continue;
        for (let x = W - 1; x >= a; x--) if ((px[o + x] >>> 24) > 2) { b = x; break; }
        if (y < y0) y0 = y; y1 = y; if (a < x0) x0 = a; if (b > x1) x1 = b;
      }
      /* W22 Geist: nur leere Ergebnisse, nie ein gefülltes → Rücklesen liefert offenbar Nullen (Lesetest umgangen) */
      if (x1 < 0) { if (++rbEmpty >= 30 && !rbFull && Z.canvasUnlesbar) Z.canvasUnlesbar("nur leere Sprites"); return { pg: null }; }
      rbFull++;
    }
    if (edge && (x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1)) edge.hit = true;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, slot = pageAlloc(bw, bh);
    if (!slot) return null;
    if (sprW85 && img) slot.pg.g.putImageData(img, slot.sx - x0, slot.sy - y0, x0, y0, bw, bh); /* W85: ohne Schnappschuss der ganzen Zwischenleinwand */
    else slot.pg.g.drawImage(sprScratch, x0, y0, bw, bh, slot.sx, slot.sy, bw, bh);
    slot.pg.keys.push(key);
    return { pg: slot.pg, sx: slot.sx, sy: slot.sy, sw: bw, sh: bh, x: x0 / ps - L, y: y0 / ps - U, w: bw / ps, h: bh / ps };
  }
  const EDGE = { hit: false };
  /* Gegner-Gestalt: Rahmen aus Körpergröße; stößt sie an, wird der Rahmen für diese Art vergrößert (nächster Aufbau) */
  /* Umrisse je Art × Maßstab × Zustandsgruppe: die ersten Bilder werden vermessen (Scan), danach wird direkt in die
     Sammelseite gezeichnet (Rahmen = vermessener Umriss + Rand, abgeschnitten) – kein Zurücklesen mehr.
     Schlag- und Todesbilder (Klinge/Knochen fliegen weit) werden immer vermessen. */
  const SBOX = new Map();
  function sprBuild(key, cat, fn, e, d, k, t, mv, ph, ak, time, ps, hLoc) {
    const pk = Z.plastik && k !== FLASHK ? Z.plastik.mass(d.shape) : 0; /* Licht und Schatten auf der fertigen Gestalt (gegnerplastik.js) */
    const draw = (g, X, Y, W, H) => { fn(g, e, d, k, t, mv, ph, ak, time); if (pk > 0) Z.plastik.licht(g, X, Y, W, H, g.getTransform(), hLoc, e.w / (e.size || 1) * 0.6, pk, g === sprSg, Z.plastik.hof(d)); };
    const bk = defId(d) + "|" + ps + "|" + cat; let b = SBOX.get(bk);
    if (!b || b.n < (cat[0] === "a" || cat[0] === "D" ? 1 : 3) || (sprW85 && Z.sprite85.eng)) { // W85: auf Wunsch immer vermessen (knapper Rahmen, weniger Füllfläche)
      // W85: bekannter Umriss → kleiner Messrahmen (schneller); stößt die Pose an, großer Rahmen; Abgeschnittenes nie behalten
      const w85 = sprW85 && Z.sprite85.eng;
      if (w85 && b && b.n >= 3) {
        const pad = 3 + 0.3 * Math.max(b.x1 - b.x0, b.y1 - b.y0);
        EDGE.hit = false; SPRS.scan++;
        const r = sprMake(key, pad - b.x0, b.x1 + pad, pad - b.y0, b.y1 + pad, ps, draw, EDGE);
        if (r && !EDGE.hit) { if (r.pg) { b.x0 = Math.min(b.x0, r.x); b.y0 = Math.min(b.y0, r.y); b.x1 = Math.max(b.x1, r.x + r.w); b.y1 = Math.max(b.y1, r.y + r.h); } return r; }
        if (r && r.pg && r.pg.S === 0) pageDrop(r.pg);
      }
      SPRS.scan++;
      const big = SPRBIG.get(d) || 1, s = e.size || 1;
      const R = (Math.max(hLoc * 1.6, e.w / s * 1.3, 24) + 10) * big, up = (hLoc * 1.9 + 16) * big, dn = (hLoc * 0.6 + 10) * big;
      EDGE.hit = false;
      const r = sprMake(key, R, R, up, dn, ps, draw, EDGE);
      if (EDGE.hit && big < 2.2) SPRBIG.set(d, big * 1.4);
      if (r && r.pg && !EDGE.hit) {
        if (!b) { b = { n: 0, x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h }; if (SBOX.size > 3000) SBOX.clear(); SBOX.set(bk, b); }
        b.n++; b.x0 = Math.min(b.x0, r.x); b.y0 = Math.min(b.y0, r.y); b.x1 = Math.max(b.x1, r.x + r.w); b.y1 = Math.max(b.y1, r.y + r.h);
      }
      if (w85 && EDGE.hit && big < 2.2) { if (r && r.pg && r.pg.S === 0) pageDrop(r.pg); return null; } // W85: abgeschnitten → diesmal direkt, nächstes Mal größerer Rahmen
      return r;
    }
    const pad = 2 + 0.12 * Math.max(b.x1 - b.x0, b.y1 - b.y0);
    const L = pad - b.x0, U = pad - b.y0, W = Math.ceil((b.x1 + pad + L) * ps), H = Math.ceil((b.y1 + pad + U) * ps);
    const slot = pageAlloc(W, H); if (!slot) return null;
    const g = slot.pg.g;
    g.save(); g.beginPath(); g.rect(slot.sx, slot.sy, W, H); g.clip(); g.setTransform(ps, 0, 0, ps, slot.sx + L * ps, slot.sy + U * ps);
    try { draw(g, slot.sx, slot.sy, W, H); } catch (err) { g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(slot.sx, slot.sy, W, H); return null; }
    g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    slot.pg.keys.push(key);
    return { pg: slot.pg, sx: slot.sx, sy: slot.sy, sw: W, sh: H, x: -L, y: -U, w: W / ps, h: H / ps };
  }
  /* Welche Zustände eine Gestalt überhaupt unterscheidet (aus ihrem Quelltext und aufgerufenen Gestalten);
     fremde Gestalten (Nemesis) zählen vorsichtshalber alles */
  const SDEP = new WeakMap(), SDEP85 = new WeakMap(); // W85: eigene Ablage (Hüllen werden nur auf Hoch/Mittel verfolgt)
  function shapeDeps(fn, shape) {
    const deep = sprW85, SD = deep ? SDEP85 : SDEP; // W85
    let r = SD.get(fn); if (r) return r;
    let src = ""; const seen = new Set();
    const add = f => { if (typeof f !== "function" || seen.has(f)) return; seen.add(f); const t = String(f); src += t; t.replace(/SHAPES\.(\w+)/g, (m, n) => { add(SHAPES[n]); return m; }); if (deep && f._w85) f._w85.forEach(add); /* W85: Hüllen → innere Gestalt + Zusatz */ if (f._teile) f._teile.forEach(add); };
    add(fn);
    const all = /^nm_/.test(shape || "") || !src;
    const has = re => all || re.test(src);
    r = { fx: has(/Z\.fx|Math\.random/), /* W85: fx */ vy: has(/e\.vy|e\.onGround/), aware: has(/e\.aware/), hurt: has(/Q\.hurt/), stun: has(/e\.st\b|broken/), sleep: has(/e\.sleep/), rev: has(/e\.revealed/), gr: has(/e\.grounded/), wob: has(/e\.wob/), alt: has(/Q\.alt/) };
    SD.set(fn, r); return r;
  }
  const NOK = col => col, FLASHK = () => "#fff6ea";
  /* Aufbau sofort beim ersten Bedarf (kleine Sammelseiten: Nachschreiben nach dem Lesen kostet kaum etwas) */
  function sprTick() { const fr = Z.gfx ? Z.gfx.frame : 0; if (fr !== sprFrame) { sprFrame = fr; sprMade = 0; sprMs = 0; } } // W85: sprMs
  /* Bauteil (Spieler) aus dem Zwischenspeicher setzen; false → selbst zeichnen */
  function partSpr(c, key, L, R, U, D, ps, draw) {
    const s = sprGet(key, () => sprMake(key, L, R, U, D, ps, draw));
    if (!s) return false;
    if (s.pg) c.drawImage(s.pg.cv, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
    return true;
  }
  /* Schrift (Warn-Glyphen, Elite-Namen, Zustandssymbole) als Sprite: Text zeichnen ist auf schwachen Geräten teuer.
     (x, y) wie fillText mit textAlign center und Grundlinie alphabetic. */
  function txtSpr(c, txt, font, size, fill, stroke, lw, x, y) {
    if (document.fonts && document.fonts.status !== "loaded") return false; /* sonst bliebe die Ersatzschrift im Speicher */
    const ps = Z.gfx.scale * 2, key = "T|" + ps + "|" + font + "|" + fill + "|" + (stroke || "") + "|" + txt;
    const s = sprGet(key, () => {
      if (!sprSg) { sprScratch = document.createElement("canvas"); sprScratch.width = sprScratch.height = 160; sprSg = sprScratch.getContext("2d", { willReadFrequently: true }); }
      sprSg.font = font; const tw = sprSg.measureText(txt).width;
      const w = tw + lw + 2, up = size + lw / 2 + 1, h = up + size * 0.35 + lw / 2 + 1;
      const W = Math.ceil(w * ps), H = Math.ceil(h * ps), slot = pageAlloc(W, H); if (!slot) return null;
      const g = slot.pg.g;
      g.save(); g.beginPath(); g.rect(slot.sx, slot.sy, W, H); g.clip(); g.setTransform(ps, 0, 0, ps, slot.sx + (w / 2) * ps, slot.sy + up * ps);
      g.font = font; g.textAlign = "center"; g.textBaseline = "alphabetic";
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = "round"; g.strokeText(txt, 0, 0); }
      g.fillStyle = fill; g.fillText(txt, 0, 0); g.restore();
      slot.pg.keys.push(key);
      return { pg: slot.pg, sx: slot.sx, sy: slot.sy, sw: W, sh: H, x: -w / 2, y: -up, w: W / ps, h: H / ps };
    });
    if (!s) return false;
    if (s.pg) c.drawImage(s.pg.cv, s.sx, s.sy, s.sw, s.sh, x + s.x, y + s.y, s.w, s.h);
    return true;
  }
  function sprGet(key, mk) {
    const s = SPR.get(key);
    if (s) { if (s.pg && s.pg.gen !== s.gen) SPR.delete(key); else { SPRS.hit++; if (s.pg) s.pg.used = sprFrame; return s; } }
    if (sprMade >= (sprW85 ? Z.sprite85.bau : Z.gq && Z.gq.mini ? 2 : 3) || (sprW85 && sprMs > Z.sprite85.ms)) { SPRS.fall++; return null; } // W85: eigenes Aufbau-Budget /* Aufbau-Budget je Bild erschöpft: diesmal direkt zeichnen */
    sprMade++; SPRS.miss++;
    const t0 = sprW85 ? performance.now() : 0; // W85
    let n = null; try { n = mk(); } catch (err) { n = null; }
    if (sprW85) { const dt = performance.now() - t0; sprMs += dt; SPRS.ms = (SPRS.ms || 0) + dt; } // W85
    if (!n) return null;
    if (n.pg) n.gen = n.pg.gen;
    SPR.set(key, n); return n;
  }
  /* Gestalt per Sprite zeichnen; false → Aufrufer zeichnet wie bisher. Q ist bereits gesetzt (setQ). */
  function sprShape(c, e, d, fn, k, flash, tA, moving, phase, ps, hLoc) {
    let fk, qt, qph = 0, cat;
    const q0 = Q.pre, q1 = Q.act, q2 = Q.post, q3 = Q.hurt, q4 = Q.deadT, q5 = Q.dead, q6 = Q.time, q7 = Q.alt;
    const dp = shapeDeps(fn, d.shape);
    sprTick();
    if (e.dead) { const b = Math.min(5, (Q.deadT / 0.1) | 0); fk = "D" + b; cat = fk; Q.deadT = (b + 0.5) * 0.1; Q.dead = cl(Q.deadT / 0.3, 0, 1); qt = 0; flash = false; }
    // W85: Hoch/Mittel – feinere Stufen (Ruhe: Z.sprite85.q.ruhe Bilder je 2π s, Lauf: q.lauf je Schritt-Zyklus, Zeit läuft im Schritt mit);
    // Angriffe und frisches Sterben zeichnet drawEnemy direkt (sprite85.ok)
    else if (sprW85) {
      const W = Z.sprite85.q;
      if (moving) { const nw = W.lauf, wb = ((((phase % TAU) + TAU) % TAU) / TAU * nw) | 0; qph = (wb + 0.5) * TAU / nw; qt = wb * TAU / nw; fk = "w" + wb; }
      else { const ni = W.ruhe, b = ((((tA / TAU) % 1) + 1) % 1 * ni) | 0; qt = b * TAU / ni; fk = "i" + b; }
      cat = "i";
      if (Q.hurt > 0.4 && dp.hurt) { Q.hurt = 0.8; fk += "h"; } else Q.hurt = 0;
    }
    else {
      let wb = -1;
      if (moving) { wb = ((((phase % TAU) + TAU) % TAU) / TAU * 8) | 0; if (Q.ph) wb &= 6; /* im Angriff 4 Schrittbilder */ qph = (wb + 0.5) * TAU / 8; }
      if (Q.ph === "pre") { const b = Math.min(5, (Q.pre * 6) | 0); Q.pre = (b + 1) / 6; fk = "p" + b; qt = 0.5; cat = "p" + Q.kind; }
      else if (Q.ph === "act") { const b = Math.min(5, (Q.act * 6) | 0); Q.act = (b + 0.5) / 6; if (!dp.alt) Q.alt = 0; fk = "a" + b + Q.alt; qt = 0.5; cat = "a" + b + Q.alt + Q.kind; }
      else if (Q.ph === "post") { const b = Math.min(3, (Q.post * 4) | 0); Q.post = (b + 0.5) / 4; fk = "o" + b; qt = 0.5; cat = "p" + Q.kind; }
      else if (wb >= 0) { fk = "w"; qt = wb * 0.25; cat = "i"; }
      else { const b = Q.air || Q.hurt > 0.4 ? 0 : ((tA * 6) | 0) % 12; fk = "i" + b; qt = b / 6; cat = "i"; } /* in der Luft/getroffen: Ruhe-Atmen egal */
      if (wb >= 0 && !Q.ph && (Q.air || Q.hurt > 0.4)) { wb &= 6; qph = (wb + 0.5) * TAU / 8; }
      if (wb >= 0) fk += "m" + wb;
      if (Q.ph) fk += Q.kind;
      /* Rückstoß zeigt die Ganzkörper-Feder; in der Gestalt nur „getroffen ja/nein“ (und nur, wenn die Gestalt es zeigt) */
      if (Q.hurt > 0.4 && dp.hurt) { Q.hurt = 0.8; fk += "h"; } else Q.hurt = 0;
    }
    Q.time = qt;
    const st = e.st;
    if (Q.air && !e.dead) { fk += dp.vy ? (e.vy < 0 ? "u" : "f") : "A"; cat += "A"; }
    if (dp.aware && e.aware && !Q.ph && !e.dead) fk += "w";
    if (dp.stun && ((st && st.stun > 0) || e.broken > 0)) fk += "s";
    if (dp.sleep && e.sleep) fk += "z";
    if (dp.rev && e.revealed) fk += "r";
    if (dp.gr && e.grounded) fk += "g";
    if (dp.wob && e.wob > 0) fk += "b";
    const psq = sprW85 ? Math.round(ps * 100) / 100 : Math.max(0.5, Math.round(ps * 4) / 4); // W85: genauer Maßstab (kein Nachskalieren)
    const key = (sprW85 ? sprMode + "|" : "") + defId(d) + "|" + psq + "|" + fk; // W85: Stufe im Schlüssel
    const ak = legacyAk();
    /* Treffer-Blitz: eigene Variante mit weißen Körperfarben (wie k() beim direkten Zeichnen) */
    const fkey = flash ? key + "!" : key;
    const s0 = SPR.get(fkey);
    const s = s0 && !(s0.pg && s0.pg.gen !== s0.gen) ? (SPRS.hit++, s0.pg && (s0.pg.used = sprFrame), s0) : sprGet(fkey, () => sprBuild(fkey, cat, fn, e, d, flash ? FLASHK : NOK, qt, moving, qph, ak, qt, psq, hLoc));
    Q.pre = q0; Q.act = q1; Q.post = q2; Q.hurt = q3; Q.deadT = q4; Q.dead = q5; Q.time = q6; Q.alt = q7;
    if (!s) return false;
    if (s.pg) c.drawImage(s.pg.cv, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
    // W85: Gestalten mit Funken/Staub (Z.fx, Zufall) laufen ungezeichnet mit – Teilchen und Zufallsfolge wie beim direkten Zeichnen
    if (sprW85 && dp.fx) { try { Z.sprite85.mitlauf(fn, Z.sprite85.leer(), e, d, k, tA, moving, phase, ak, Q.time); } catch (err) { } }
    return true;
  }
  Z.figSpr = { stats: () => ({ n: SPR.size, mb: +(pgBytes / 1048576).toFixed(2), pages: PAGES.length, hit: SPRS.hit, miss: SPRS.miss, scan: SPRS.scan, fall: SPRS.fall, evict: SPRS.evict, bauMs: +(SPRS.ms || 0).toFixed(1) }), // W85: bauMs
    clear: () => { SPR.clear(); while (PAGES.length) pageDrop(PAGES[0]); }, keys: () => [...SPR.keys()] };

  function eliteAura(c, e, cx, fy) {
    /* Elite-Aura */
    if (e.elite && !e.dead && !e.disguise) { glow(c, cx, e.y + e.h * 0.5, e.h * 1.1, "rgba(255,120,40,.35)"); if (Math.random() < 0.3) Z.fx.p({ x: cx + (Math.random() - 0.5) * e.w, y: fy - Math.random() * e.h, vx: 0, vy: -30, life: 0.6, size: 2, col: "#ff8a3a", kind: "glow", add: true }); }
    if (e.armorUp > 0) { c.save(); c.globalAlpha = 0.5; c.strokeStyle = "#ffd27a"; c.lineWidth = 1; c.beginPath(); c.ellipse(cx, e.y + e.h / 2, e.w * 0.9, e.h * 0.7, 0, 0, PI * 2); c.stroke(); c.restore(); }
  }
  function vorwarnglut(c, e, cx, fy, act, pre, alpha) {
    /* Vorwarnung: rotes Glühen, das kurz vor dem Schlag hell aufblitzt */
    if (pre) {
      const k2 = act.t / act.a.pre, tg = Z.enemyTg ? Z.enemyTg(act.a) : (act.a.glyph === "!!" || act.a.unblockable ? 3 : 1);
      if (tg) glow(c, cx, e.y + e.h * 0.45, e.h * (0.7 + k2 * 0.5), tg === 3 ? "rgba(255,40,30,.55)" : tg === 2 ? "rgba(255,110,30,.5)" : "rgba(255,190,70,.42)");
      if (k2 > 0.75) glow(c, cx, e.y + e.h * 0.45, e.h * 0.6, "rgba(255,255,230,.6)");
    }
    c.save(); c.globalAlpha = alpha; c.translate(cx, fy);
    const s = e.size || 1;
    return s;
  }
  function gegnerSprite(c, e, d, alpha, s, shape) {
    /* Stufe 0: Gestalt aus dem Sprite-Zwischenspeicher (Pixelmaßstab vor der Ganzkörper-Bewegung bestimmen) */
    let sprPs = 0;
    sprW85 = false; // W85
    if (Z.gq && Z.gq.lean && !Z.sprOff) { if (shape !== "dummy" && c.canvas && c.canvas.id === "cv" && Z.gfx) { if (sprMode !== "L") { if (PAGES.length) Z.figSpr.clear(); sprMode = "L"; } sprPs = Z.gfx.scale * s; } } // W85: sprMode merkt die Stufe
    // W85: Hoch/Mittel – gleicher Zwischenspeicher, eigene Schlüssel je Stufe; sprite85.ok entscheidet je Gegner (Angriff, Sterben, Sonderformen → direkt)
    else if (Z.sprite85 && Z.sprite85.an() && c.canvas && c.canvas.id === "cv" && Z.gfx) {
      const m = "H" + Z.sprite85.stufe(); if (m !== sprMode) { if (PAGES.length) Z.figSpr.clear(); sprMode = m; }
      if (shape !== "dummy" && Z.sprite85.ok(e, d, shape, Q, alpha)) { sprPs = Z.gfx.scale * s; sprW85 = true; } /* durchscheinend (Erscheinen, versteckt, verblassend): direkt – sonst deckten sich überlappende Teile anders */
    }
    else if (PAGES.length && !(Z.gq && Z.gq.lean) && !(Z.sprite85 && Z.sprite85.an())) { Z.figSpr.clear(); sprMode = ""; } /* Stufe gewechselt: Speicher freigeben (W85: nicht bei Nebenleinwänden) */
    const hLoc = e.h / s; /* Körperhöhe in lokalen Einheiten */
    return { sprPs, hLoc };
  }
  /* Lebend: Anspannen, Zuschlagen, Rückstoß, Gewicht im Lauf, Landefeder, Aufmerken, Betäubung (Verschiebung, Drehung, Stauchung des ganzen Körpers) */
  function haltungLebend(c, e, d, ES, h) {
    const { lf, piv, moving, phase, accel, frozen, time } = h;
    let rot = 0, sx = 1, sy = 1, ox = 0, oy = 0;
    if (Q.ph === "pre") { const p = eo(Q.pre); rot = -0.1 * p * lf; sy = 1 - 0.07 * p * (lf ? 1 : 0); sx = 1 + 0.05 * p * (lf ? 1 : 0); ox = -1 * p * lf + shake(0.6); }
    else if (Q.ph === "act") { const p = eo(Q.act); rot = lp(-0.1, 0.12, p) * lf; sx = lp(1.05, 1.03, p); sy = lp(0.93, 0.98, p); ox = lp(-1, 1.2, p) * lf; }
    else if (Q.ph === "post") { const p = 1 - Q.post; rot = 0.12 * p * lf; ox = 1.2 * p * lf; }
    /* Rückstoß: Federwinkel statt starrer Neigung; Körper rutscht nach hinten und wird gestaucht */
    if (Q.hurt > 0) { ox -= 1.6 * Q.hurt * ES.kd; sx *= 1 + 0.06 * Q.hurt; sy *= 1 - 0.05 * Q.hurt; }
    rot += ES.kr;
    /* Gewicht im Lauf: nach vorn lehnen, beim Bremsen/Anfahren nachgeben; schwere Gestalten stauchen bei jedem Auftritt */
    if (moving && !d.fly) {
      const spd = cl(Math.abs(e.vx) / 90, 0, 1);
      rot += 0.05 * spd * (lf || 0.4);
      const heavyW = d.heavy || (e.size || 1) > 1.25;
      const contact = Math.pow(1 - Math.abs(Math.sin(phase)), 4);
      if (heavyW) { sy *= 1 - 0.035 * contact; sx *= 1 + 0.025 * contact; }
      else oy += contact * 0.35;
    }
    if (!frozen) rot += cl(accel * e.face / 260, -1, 1) * 0.1 * (lf || 0.3) * (d.fly ? 0.6 : 1);
    if (d.fly && !frozen) rot += cl((e.vx || 0) * e.face / 400, -0.2, 0.2);
    /* Landefeder */
    if (Math.abs(ES.sq) > 0.002) { sy *= 1 + ES.sq * 0.06; sx *= 1 - ES.sq * 0.045; }
    /* Aufmerksam werden: kurzes Zusammenzucken mit Hüpfer */
    if (e.alertT > 0 && e.aware && !frozen) {
      if (e.alertT > ES.pa + 0.01) ES.am = Math.max(0.2, e.alertT);
      const u = 1 - e.alertT / ES.am;
      if (u < 0.18) { const q = u / 0.18; sy *= 1 - 0.12 * Math.sin(q * PI) ; sx *= 1 + 0.08 * Math.sin(q * PI); }
      else if (u < 0.6) { const q = (u - 0.18) / 0.42; oy -= Math.sin(q * PI) * (d.fly ? 1.5 : 2.6); rot -= Math.sin(q * PI) * 0.08 * (lf || 0.4); }
    }
    ES.pa = e.alertT || 0;
    /* Betäubt: schwankt benommen um die Füße */
    if (e.st && e.st.stun > 0 && !frozen) { rot += Math.sin(time * 6.5) * 0.11 * (lf ? Math.min(1, lf + 0.3) : 0.4); ox += Math.sin(time * 3.2) * 0.6; sy *= 1 - 0.03 * (0.5 + 0.5 * Math.sin(time * 13)); }
    if (ox || oy) c.translate(ox, oy);
    if (rot) { c.translate(0, piv); c.rotate(rot); c.translate(0, -piv); }
    if (sx !== 1 || sy !== 1) { c.translate(0, piv); c.scale(sx, sy); c.translate(0, -piv); }
  }
  /* Tod: je Todesart eine Bewegung des ganzen Körpers – kd 0…1 (Fortschritt), t Zeit seit dem Tod, h Höhe, piv Drehpunkt */
  const TODESART = {
    fall(c, kd, t, h, piv) {
      /* kippt mit Schwung um, prallt einmal kurz vom Boden ab */
      const dur = 0.3, kk = eb(cl(t / dur, 0, 1));
      const bt = (t - dur) / (dur * 0.6), bounce = bt > 0 && bt < 1 ? Math.sin(bt * PI) * (1 - bt) * 1.8 : 0;
      c.translate(-2.5 * kk, -1.6 * kk - bounce); c.rotate(-PI / 2 * 0.92 * kk + bounce * 0.05); },
    splat(c, kd, t, h, piv) { const wob = Math.sin(t * 38) * Math.exp(-t * 9) * 0.25; c.scale(1 + kd * 0.9 + wob, 1 - kd * 0.78 - wob * 0.6); },
    burst(c, kd, t, h, piv) { const kk = eo(kd), tr = Math.sin(t * 70) * (1 - kd) * 0.06; c.translate(0, -h * 0.4); c.scale(1 + kk * 0.5 + tr, 1 + kk * 0.35 - tr); c.translate(0, h * 0.4); },
    fade(c, kd, t, h, piv) { c.translate(Math.sin(t * 14) * 1.5 * kd, -8 * eo(kd)); c.scale(1 - 0.35 * kd, 1 + 0.4 * kd); c.globalAlpha *= 1 - kd * 0.6; },
    flip(c, kd, t, h, piv) { const kk = eo(kd), hop = Math.sin(cl(t / 0.3, 0, 1) * PI) * 3.5; c.translate(0, -h * 0.45 - hop); c.scale(1, lp(1, -0.85, kk)); c.translate(0, h * 0.45); },
    side(c, kd, t, h, piv) { const kk = eo(kd); c.translate(0, -1 * kk); c.scale(1, 1 - 0.35 * kk); c.rotate(0.15 * kk); },
    drop(c, kd, t, h, piv) { const tt = Math.min(t, 0.45); c.translate(0, piv + tt * tt * 160); c.rotate(tt * 6); c.translate(0, -piv); },
    sink(c, kd, t, h, piv) { c.translate(Math.sin(t * 30) * (1 - cl(t / 1.4, 0, 1)) * 1.2, eo(cl(t / 1.4, 0, 1)) * h * 0.5); },
    scatter(c, kd, t, h, piv) { const kk = eo(kd); c.rotate(-0.25 * kk + Math.sin(t * 40) * 0.04 * (1 - kd)); c.scale(1 + 0.25 * kk, 1 - 0.6 * kk); },
    crumbleBig(c, kd, t, h, piv) { c.translate(Math.sin(t * 50) * (1 - kd) * 0.8, 0); c.scale(1 + kd * 0.15, 1 - kd * 0.45); }
  };
  /* ohne Zwischenspeicher: Gestalt auf Hilfsleinwand, Licht darüber, als Ganzes setzen (gegnerplastik.js); Blitz und Nebenleinwände wie früher */
  function gestaltDirekt(c, e, d, fn, k, flash, tA, moving, phase, time, hLoc) {
    const malen = g => fn(g, e, d, k, tA, moving, phase, legacyAk(), time), pk = Z.plastik && !flash ? Z.plastik.mass(d.shape) : 0;
    if (pk > 0 && c.getTransform) {
      const b = SPRBIG.get(d) || 1, s = e.size || 1;
      if (Z.plastik.direkt(c, malen, { r: (Math.max(hLoc * 1.7, e.w / s * 1.5, 26) + 12) * b, o: (hLoc * 1.9 + 18) * b, u: (hLoc * 0.6 + 12) * b }, hLoc, e.w / s * 0.6, pk, Z.plastik.hof(d))) return;
    }
    malen(c);
  }
  Z.drawEnemy = function (c, e, time) {
    const d = e.def;
    if (e.ceil && !e.aware) { /* Spinne an der Decke: Faden */ limb(c, e.x + e.w / 2, e.y - 60, e.x + e.w / 2, e.y + 2, 0.5, "rgba(230,230,240,.5)"); }
    const flash = e.flash > 0;
    const k = col => (flash ? "#fff6ea" : col);
    const cx = e.x + e.w / 2, fy = e.y + e.h;
    const act = e.act, pre = act && act.phase === "pre";
    const ES = estate(e, time), edt = ES.dt, low = lowGfx();
    /* Einfrieren: Zeit und Bewegung bleiben stehen */
    const frozen = e.frozenT > 0 && !e.dead;
    if (frozen) { if (ES.fz == null) { ES.fz = time; ES.fa = e.anim; } time = ES.fz; } else ES.fz = null;
    setQ(e, time);
    Q.sw = 0; Q.swy = 0; if (Z.detail100 && c.canvas && c.canvas.id === "cv") { const w100 = Z.detail100.schwing(e); Q.sw = w100[0]; Q.swy = w100[1]; } // W100: nachschwingende Teile (Feder je Gegner, 0 in Ruhe/aus/Stufe 0)
    let alpha = e.hidden > 0 ? 0.12 : 1;
    if (e.spawnT > 0) alpha *= 1 - e.spawnT / 0.4;
    if (e.dead) alpha = Math.max(0, 1 - Math.max(0, e.deadT - 0.22) / 0.36);
    if (e.dead && e.w80a != null) alpha = e.w80a; /* W80: Gefallene bleiben sichtbar und verblassen später (Deckkraft aus regung80.js) */
    if (alpha <= 0.001) return;
    eliteAura(c, e, cx, fy);
    const s = vorwarnglut(c, e, cx, fy, act, pre, alpha);
    /* Bodenschatten */
    if (!d.fly && e.onGround !== false && !e.ceil && d.shape !== "sac") { c.save(); c.globalAlpha = alpha * 0.22 * (1 - Q.dead * 0.5); ell(c, 0, 0.4, Math.max(4, e.w * 0.55), 1.4 + s * 0.3, "#000"); c.restore(); }
    if (e.pile > 0 && e.st.stun > 0) { /* Knochenhaufen (steht gleich wieder auf) */ c.scale(e.face * s, s); bonePile(c, k, 1, time, e.pile < 0.5 ? (0.5 - e.pile) * 2 : 0); c.restore(); return; }
    const dead = e.dead;
    c.scale(e.face * s, s);
    const shape = d.shape;
    let { sprPs, hLoc } = gegnerSprite(c, e, d, alpha, s, shape);
    /* ---- Ganzkörper-Bewegung: Anspannen, Zuschlagen, Rückstoß ---- */
    const lf = LEANF[shape] != null ? LEANF[shape] : 1;
    const piv = d.fly ? -hLoc * 0.5 : 0;
    const moving = !frozen && Math.abs(e.vx) > 15 && e.onGround;
    const tA = frozen ? ES.fa : e.anim;
    const phase = tA * (Math.abs(e.vx) / 18 + 2);
    /* Feder für Landungen (Gegner springen/fallen auch) */
    const onG = e.onGround !== false || d.fly;
    if (onG && ES.air && !d.fly && !dead) ES.sqv -= 9;
    ES.air = !onG;
    ES.sqv += (-ES.sq * 260 - ES.sqv * 16) * edt; ES.sq += ES.sqv * edt;
    /* geglättete Geschwindigkeit → Beschleunigung → Gewichtsneigung */
    const vk = 1 - Math.exp(-edt * 7);
    const accel = frozen ? 0 : (e.vx || 0) - ES.sv; ES.sv += accel * vk;
    /* Rückstoß-Feder: zieht zum Zielwinkel, schwingt nach dem Treffer kurz über */
    let kTarget = 0;
    if (Q.hurt > 0 && !frozen) { if (e.kbT > 0 && Math.abs(e.vx) > 20) ES.kd = e.vx * e.face > 0 ? -1 : 1; kTarget = -0.26 * Q.hurt * (lf || 0.5) * ES.kd; }
    if (Math.abs(kTarget) > Math.abs(ES.kr) || kTarget * ES.kr < 0) { ES.kr = kTarget; ES.kv = 0; } /* Treffer wirkt sofort */
    ES.kv += ((kTarget - ES.kr) * 300 - ES.kv * 15) * edt; ES.kr += ES.kv * edt;
    if (dead) { const art = TODESART[DEATH[shape] || "fall"]; if (art) art(c, Q.dead, Q.deadT, hLoc, piv); }
    else haltungLebend(c, e, d, ES, { lf, piv, moving, phase, accel, frozen, time });
    const shFn = SHAPES[shape] || SHAPES.human;
    if (!(sprPs > 0 && sprShape(c, e, d, shFn, k, flash, tA, moving, phase, sprPs, hLoc))) gestaltDirekt(c, e, d, shFn, k, flash, tA, moving, phase, time, hLoc);
    if (Z.detail100) Z.detail100.nach(c, e, d, k, shFn, tA, phase, time, alpha); // W100: Augenlage merken (nach dem Licht gezeichnet), Aufglühen beim Tod
    c.restore();
    zeichen(c, e, time, ES, low, sprPs);
  };
  /* Was über und neben der Figur steht: Zustände, Aufmerken, Vorwarn-Glyphe, Zugseil, Lebensbalken, Symbole. Eigene Funktion,
     weil Zwischenbosse mit eigenem Skelett (bossgestalt.js) nur diesen Teil brauchen. */
  Z.oben = e => e.y; /* bossgestalt.js: Oberkante des Bildes bei Zwischenbossen */
  function zeichenGlyphe(c, e, sprPs, act, pre, cx, oben) {
    /* Glyphe über dem Kopf */
    const tgA = pre ? (Z.enemyTg ? Z.enemyTg(act.a) : (act.a.glyph === "!!" || act.a.unblockable ? 3 : 1)) : 0;
    if (pre && act.t > 0.05 && tgA) {
      /* W10: einheitliche Vorwarnung – Klasse 1 gelbes „!“, Klasse 2 (schwer) oranges „!!“, Klasse 3 (nicht blockbar) rotes „!!“ */
      const red = tgA >= 2, gl = red ? "!!" : "!", fc = tgA === 3 ? "#ff3a2a" : tgA === 2 ? "#ff8a2a" : "#ffd27a";
      const yy = oben - 6 - Math.sin(act.t * 20) * 1.5;
      if (!(sprPs > 0 && txtSpr(c, gl, "900 " + (red ? 13 : 11) + "px 'Alegreya Sans',sans-serif", red ? 13 : 11, fc, "rgba(0,0,0,.8)", 2.5, cx, yy))) {
        c.save(); c.font = "900 " + (red ? 13 : 11) + "px 'Alegreya Sans',sans-serif"; c.textAlign = "center";
        c.fillStyle = fc; c.strokeStyle = "rgba(0,0,0,.8)"; c.lineWidth = 2.5;
        c.strokeText(gl, cx, yy); c.fillText(gl, cx, yy); c.restore();
      }
      /* Ziellinie für Schützen */
      if (act.a.aimLine && act.aim) { c.save(); c.globalAlpha = 0.15 + 0.35 * (act.t / act.a.pre); c.strokeStyle = "#ff4a3a"; c.lineWidth = 0.6; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(cx, e.y + e.h * 0.35); c.lineTo(act.aim.x, act.aim.y); c.stroke(); c.restore(); }
    }
  }
  function zeichenZugseil(c, e, d, act, cx) {
    /* Zug-Seil (Ettercap, Folterknecht) */
    if (act && act.tether && Z.player) { const P = Z.player; c.strokeStyle = act.a.web ? "rgba(240,236,244,.8)" : act.a.tongue ? "#d86a7a" : act.a.tentacle ? d.c : "#7a6a5a"; c.lineWidth = act.a.tongue || act.a.tentacle ? 1.8 : 1; c.beginPath(); c.moveTo(cx, e.y + e.h * 0.4); c.lineTo(P.x + P.w / 2, P.y + 12); c.stroke(); }
  }
  function zeichenLeben(c, e, sprPs, d, dead, cx, oben) {
    /* Lebensbalken */
    if (!dead && (e.hp < e.hpMax || e.elite) && !e.disguise) {
      const w = Math.max(16, e.w + 4), x = cx - w / 2, y = oben - (e.elite ? 10 : 5);
      c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(x - 0.5, y - 0.5, w + 1, 3);
      c.fillStyle = e.elite ? "#ff8a3a" : "#e0545a"; c.fillRect(x, y, w * Math.max(0, e.hp / e.hpMax), 2);
      if (e.elite) {
        const lab = Z.L(Z.ELITE[e.elite] || ["Elite", "Elite"]) + " · " + Z.L(d.n); /* W35 Optik: Koop-Eliten (koop.js e.elite = true) zeigten „undefined · …“ */
        if (!(sprPs > 0 && txtSpr(c, lab, "700 6px 'Alegreya Sans',sans-serif", 6, "#ffb070", null, 0, cx, y - 2))) { c.font = "700 6px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.fillStyle = "#ffb070"; c.fillText(lab, cx, y - 2); }
      }
    }
  }
  function zeichenBetaeubt(c, e, time, sprPs, dead, cx, oben, icons) {
    /* Betäubung zeigen die kreisenden Sterne */ if (e.st.root > 0) icons.push(["⌇", "#9ad04a"]); if (e.st.weak > 0) icons.push(e.w38blind > 0 && e.st.weak <= e.w38blind + 0.05 ? ["☼", "#fff0b0"] : ["♪", "#ffc24a"]); /* W38 Waffen: vom Laternenstab geblendet → Sonne statt Note */ if (e.st.mark > 0) icons.push(["◎", "#c88a4a"]); if (e.st.fear > 0) icons.push(["?", "#ffc24a"]);
    if (icons.length && !dead) { c.font = "700 7px sans-serif"; c.textAlign = "center"; icons.forEach((ic, i) => { const ix = cx - (icons.length - 1) * 4 + i * 8 + (ic[0] === "✦" ? Math.sin(time * 8) * 2 : 0); if (!(sprPs > 0 && txtSpr(c, ic[0], "700 7px sans-serif", 7, ic[1], null, 0, ix, oben - 12))) { c.font = "700 7px sans-serif"; c.textAlign = "center"; c.fillStyle = ic[1]; c.fillText(ic[0], ix, oben - 12); } }); }
  }
  function zeichen(c, e, time, ES, low, sprPs) {
    const d = e.def, dead = e.dead, act = e.act, pre = act && act.phase === "pre", cx = e.x + e.w / 2, oben = Z.oben(e);
    /* Zustände: Eis, Feuer, Gift, Benommenheit */
    if (!dead && (e.frozenT > 0 || (e.st && (e.st.burn > 0 || e.st.poison > 0 || e.st.stun > 0)))) statusFx(c, e, d, time, ES, low);
    /* Aufmerksam geworden */
    if (e.alertT > 0 && e.aware && !dead && !pre) alertBubble(c, cx + e.face * e.w * 0.3, oben - 3, 1 - e.alertT / ES.am, sprW85 ? Math.round(Z.gfx.scale * 100) / 100 : 0); // W85
    zeichenGlyphe(c, e, sprPs, act, pre, cx, oben);
    zeichenZugseil(c, e, d, act, cx);
    zeichenLeben(c, e, sprPs, d, dead, cx, oben);
    /* Statussymbole */
    const icons = [];
    zeichenBetaeubt(c, e, time, sprPs, dead, cx, oben, icons);
  }
  Z.gegnerZeichen = (c, e, time) => zeichen(c, e, time, estate(e, time), lowGfx(), 0);
  /* alter Schwungwert (−1 Ausholen … +1 Schlag), stetig statt sprunghaft */
  function legacyAk() { return Q.ph === "pre" ? -eo(Q.pre) : Q.ph === "act" ? lp(-1, 1, eo(Q.act)) : Q.ph === "post" ? 1 - Q.post : 0; }
  /* Knochenhaufen: zerfallenes Skelett (k: 1 = liegt; rise: 0..1 setzt sich wieder zusammen) */
  function bonePile(c, k, kk, time, rise) {
    const col = k("#e2dccb"), dk = k("#a8a090");
    const r = rise || 0;
    limb(c, -7, -1, -2, -1.6 - r * 3, 1.5, col); limb(c, 1, -1, 6, -0.6, 1.5, col); limb(c, -4, -0.6, 3, -2.4 - r * 4, 1.3, dk);
    for (let i = 0; i < 3; i++) limb(c, -2 + i * 1.8, -2.4 - r * 6, -1 + i * 1.8, -0.4 - r * 6, 1, dk);
    circ(c, 3.4, -3 - r * 12 + Math.sin(time * 9) * r, 2.9, col); c.fillStyle = k("#1a1010"); c.fillRect(4, -3.8 - r * 12, 1.2, 1.2); c.fillRect(2.4, -3.8 - r * 12, 1, 1);
    if (r > 0) glow(c, 4.4, -3.4 - r * 12, 3, "rgba(160,255,140,.6)");
  }

  /* Goblinschädel: flache Stirn, Brauenwulst, Hakennase, Maul voller schiefer Zähne (Ursprung = Kopfmitte, Ohr hinten zeichnet der Aufrufer) */
  function goblinSchaedel(c, k, skin, skin2, mo, flick, auge) {
    poly(c, [0, 1, 4.6, 0.8, 4.2, 2 + mo, 0.6, 2.6 + mo], k("#240a0a"));
    glatt(c, [-2.8, 1.2, -0.6, 2.4 + mo * 0.6, 2.6, 2.2 + mo, 4.4, 1.7 + mo, 4.6, 2.7 + mo, 2.8, 3.8 + mo, 0, 3.7 + mo * 0.7, -2.4, 2.8], k(skin2));
    for (let i = 0; i < 4; i++) poly(c, [0.9 + i * 0.95, 2.4 + mo * 0.9, 1.3 + i * 0.95, 0.9 + mo * 0.6 + (i % 2) * 0.4, 1.7 + i * 0.95, 2.3 + mo * 0.9], k("#e8dcb0"));
    glatt(c, [-4.4, 0.4, -3.9, -2.2, -1.2, -3.6, 1.8, -3.3, 3.8, -2, 4.2, -0.6, 4.6, 0.8, 3, 1.4, 0.4, 1.2, -1.4, 2.4, -3.4, 2], k(skin));
    c.save(); c.rotate(flick * 0.6); glatt(c, [1.4, -2.8, 1.4, -2.8, 3.2, -5.2, 7, -7.4, 7, -7.4, 5.2, -4.2, 3, -1.6], k(skin)); limb(c, 2.8, -2.8, 5.4, -5.8, 0.6, k("#b0705e")); c.restore();
    for (let i = 0; i < 4; i++) poly(c, [1 + i * 0.95, 1, 1.4 + i * 0.95, 2.1 + (i % 2) * 0.4, 1.9 + i * 0.95, 0.9], k("#f0e8d0"));
    glatt(c, [3, -1.2, 5, -1, 7.2, 0.6, 7, 2.2, 7, 2.2, 5.8, 1.4, 4.2, 1.2, 3.2, 0.8], k(shade(skin, 0.86))); circ(c, 5.6, 1, 0.35, k("#1a2008"));
    if (auge) { ell(c, 2.2, -1.1, 1.5, 1.05, k("#141c08"), 0.25); poly(c, [1.1, -1.6, 3.4, -0.8, 2.2, -0.2], k(auge)); limb(c, 2.4, -1.2, 2.5, -0.6, 0.45, k("#1a1008")); if (!flashOf(k)) glow(c, 2.3, -0.9, 2.2, "rgba(255,220,70,.5)"); }
    limb(c, 0.4, -2.6, 3.8, -1.6, 1.1, k(shade(skin, 0.72))); limb(c, -2.4, -2, -1.2, 0.2, 0.4, k(skin2)); limb(c, -1.6, -2.2, -0.6, -0.2, 0.4, k(skin2));
  }

  /* Haltung von Arm und Waffe je Bewaffnung und Angriffsphase: a/r Winkel und Reichweite der vorderen Hand, wRot Waffenwinkel, hinten Ziel der hinteren Hand */
  function menschHaltung(e, d, t, sx, sy) {
    let back = [sx - 2.6, sy + 7];
    const W = humanWeapon(d);
    let a, r = 6.4, wRot = 0, wIcon = null, wCol = d.t, wExt = 0, two = false;
    if (W === "bow" || W === "xbow") {
      a = -0.1; r = 6.6; wIcon = W; wRot = -0.1; wCol = d.t;
      if (W === "bow") { wExt = Q.ph === "pre" ? eo(Q.pre) : 0; const fh = hand(sx, sy, a, r); back = [fh[0] - 6 - wExt * 4 + 3, fh[1] - 0.4]; }
      else { const rc = Q.ph === "act" ? Math.sin(Q.act * PI) : 0; a = -0.1 - rc * 0.4; r = 6.2 - rc; back = [sx + 2, sy + 2]; wRot = a; }
      if (!Q.ph && !e.aware) { a = 1.2; wRot = W === "bow" ? 0.2 : 1.2; back = [sx - 2.6, sy + 7]; }
    } else if (W === "staff") {
      const casting = Q.kind === "mark" || Q.kind === "shield" || Q.kind === "heal" || Q.kind === "teleport";
      a = casting ? swing(0.6, -1.5, -0.6) : swing(0.6, -1.0, -0.2); r = 5.4; wIcon = "staff"; wCol = d.glowStaff || "#e8e070";
      wRot = casting ? swing(-1.4, -1.6, -1.1) : swing(-1.4, -1.3, -0.3);
      back = casting && Q.ph ? [sx + 3 + charge() * 2, sy - 4 * charge()] : [sx - 2.2, sy + 6.6];
    } else if (W === "spear") {
      if (Q.kind === "lunge") { a = 0; r = Q.ph === "pre" ? lp(5, 1.6, eo(Q.pre)) : Q.ph === "act" ? lp(1.6, 8, eo(Q.act)) : Q.ph === "post" ? lp(8, 5, Q.post) : 5; wRot = 0; back = [sx - 4 + r * 0.4, sy + 1.6]; }
      else { a = swing(0.5, -2.2, 0.6); wRot = swing(-1.3, -0.6, 0.6); back = [sx + 0.6, sy + 3]; }
      wIcon = "spear"; wCol = "#d8706a";
    } else if (W === "chain") {
      a = swing(0.9, -1.9, 0.0); wIcon = "chain";
    } else if (W === "bottle") {
      const sip = !Q.ph ? Math.pow(Math.max(0, Math.sin(t * 0.8)), 8) : 0;
      a = Q.ph ? swing(0.8, -2.5, -0.2) : lp(0.8, -1.4, sip); r = lp(6.4, 4.6, sip); wIcon = "bottle"; wRot = Q.ph ? a : lp(-0.6, -2.6, sip);
    } else if (W === "torch") {
      a = Q.kind === "spray" ? swing(0.8, 0.4, -0.3) : swing(0.8, -2.2, 0.4); wIcon = "torch"; wRot = Q.kind === "spray" ? -1.2 : a - 2;
    } else {
      /* Nahkampf: Schwert, Krummsäbel, Streitkolben */
      const heavy = W === "mace";
      if (Q.kind === "lunge") { a = swing(0.9, 0.3, 0.05); r = Q.ph === "pre" ? lp(6.4, 3.4, eo(Q.pre)) : Q.ph === "act" ? lp(3.4, 8.2, eo(Q.act)) : Q.ph === "post" ? lp(8.2, 6.4, Q.post) : 6.4; wRot = a * 0.3; }
      else if (Q.kind === "grab") { a = swing(0.8, 0.4, -0.15); r = Q.ph === "act" ? 8.4 : 6.4; wRot = a - 0.5; back = Q.ph ? [sx + 5 + charge() * 2, sy + 1] : back; }
      else if (Q.kind === "combo" && Q.alt) { a = swing(0.9, 1.2, -1.6); wRot = a - 0.4; }
      else { a = swing(0.9, heavy ? -2.6 : -2.3, 0.65) + shake(0.1); wRot = a - (heavy ? 0.4 : 0.6); }
      if (Q.kind !== "lunge" && Q.kind !== "grab") r = Q.ph === "act" ? 7.4 : 6.4;
      wIcon = W; wCol = W === "scim" ? "#b080ff" : W === "mace" ? "#a08060" : "#c8c0b8";
      if (heavy) { two = true; }
      if (d.shield) back = [sx + 4, sy + 3]; /* Schildhand vorn */
    }
    return { a, r, wRot, wIcon, wCol, wExt, two, hinten: back };
  }
  function menschWaffe(c, k, t, fh, wIcon, wRot, wCol, wExt) {
    c.save(); c.translate(fh[0], fh[1]); c.rotate(wRot);
    if (wIcon === "chain") {
      if (Q.ph === "pre") { const sp = Q.time * 18; limb(c, 0, 0, Math.cos(sp) * 5, Math.sin(sp) * 2.5 - 2, 0.8, k("#8a7a6a")); circ(c, Math.cos(sp) * 5, Math.sin(sp) * 2.5 - 2, 1.8, k("#5a5a5a")); }
      else if (Q.ph === "act" || (Q.ph === "post" && Q.post < 0.3)) { line(c, [0, 0, 8, -1, 16, 0], 0.8, k("#8a7a6a")); poly(c, [16, -2, 19, 0, 16, 2, 17, 0], k("#8a8a90")); }
      else { const sw = Math.sin(t * 2.4) * 2; line(c, [0, 0, 1 + sw * 0.3, 4, sw, 7.5], 0.8, k("#8a7a6a")); poly(c, [sw - 1.4, 7.5, sw + 1.4, 7.5, sw, 10.6], k("#8a8a90")); }
    } else if (wIcon === "bottle") { poly(c, [0, -1.4, 5, -1.4, 6.4, -0.7, 8.4, -0.7, 8.4, 0.7, 6.4, 0.7, 5, 1.4, 0, 1.4], k("#4a7a3a")); limb(c, 1, -0.6, 4.4, -0.6, 0.5, k("#a8d890")); }
    else if (wIcon === "torch") { limb(c, -2, 0, 7, 0, 1.6, k("#5a3a22")); const fl = 1 + Math.sin(Q.time * 23) * 0.2; poly(c, [6.4, -1.8, 9.6 + fl, -0.6, 11 + fl * 2, 0, 9.6 + fl, 0.6, 6.4, 1.8], "#ff8a2a"); circ(c, 8, 0, 1.2, "#ffe08a"); glow(c, 8.4, 0, 7, "rgba(255,140,50,.6)"); }
    else if (wIcon === "sword") { limb(c, -2, 0, 2, 0, 1.6, k("#3a2a1a")); limb(c, 2, -2, 2, 2, 1, k("#8a7a62")); poly(c, [2.4, -1.2, 13, -0.6, 15, 0, 13, 0.6, 2.4, 1.2], k("#c8c0b8")); limb(c, 3, 0, 12.4, 0, 0.4, k("#e8e4e0")); }
    else if (wIcon === "mace") weapon(c, "hammer", "#a08060", t);
    else if (wIcon === "scim") { c.scale(0.8, 0.8); weapon(c, "scimitar", "#b080ff", t); }
    else weapon(c, wIcon, wCol, t, wExt);
    c.restore();
  }
  function menschKopf(c, d, k, t, mv, drunk, skin, sy0) {
    /* Kopf */
    const hY = sy0 - 3.4 + (Q.hurt ? -0.6 : 0);
    c.save(); c.translate(0.6, hY); c.rotate(-Q.hurt * 0.35 + (Q.ph === "pre" ? -0.08 : 0) + (d.bottle ? -drunk : 0));
    glatt(c, [-3.1, -0.4, -2.6, -2.6, 0, -3.5, 2.4, -2.7, 3, -1, 4.1, 0.6, 3, 1, 3, 2.2, 1.8, 3.5, -0.2, 2.9, -2.2, 1.9], k(skin)); /* Gesicht im Profil: Stirn, Nase, Kinn */
    ell(c, -0.9, 0.4, 1.2, 2, k(shade(skin)));
    const angry = Q.ph ? 1 : 0;
    if (d.hood) {
      /* Gesicht im Kapuzenschatten, nur die Augen glimmen */
      glatt(c, [0.6, -2.2, 3.7, -1.6, 4, 0.8, 3, 3.2, 0.6, 3.2, -0.4, 0.6], k("#160707"));
      limb(c, 2.2, 2, 3.3, 1.9 + angry * 0.5, 0.5, k(shade(skin, 0.6))); /* nur das Kinn fängt Licht */
      glatt(c, [-3.4, 3.2, -4.4, 0, -4, -3, -5.4, -5.4, -5.4, -5.4, -1.6, -5, 2, -4.2, 4.6, -1.8, 4.6, -1.8, 4, -0.6, 2.2, -1.9, 0.6, -0.6, 0.4, 1.8, 1, 3.8], k(d.c));
      limb(c, -2.8, -3.6, -2.4, 2, 0.5, k(shade(d.c, 0.6))); limb(c, -1.2, -4, -0.8, 1.6, 0.4, k(shade(d.c, 0.7)));
      poly(c, [1.7, -0.9, 3.5, -0.2, 2.1, 0.4], k(d.bald ? "#ff8a3a" : "#ffb060")); if (!flashOf(k)) glow(c, 2.8, -0.3, 2.2, "rgba(255,150,60,.6)");
    } else {
      c.fillStyle = k(d.skin === "#4a3e5e" ? "#ff4a4a" : "#1a1010"); c.fillRect(1.9, -0.9, 1.1, 1);
      limb(c, 1.4, -1.7 - angry * 0.2, 3.2, -1.3 + angry * 0.5, 0.5, k("#2a1a14"));
      limb(c, 2.2, 2, 3.4, 1.8 + (Q.ph === "act" ? 0.6 : 0), 0.5, k("#5a2a20"));
      if (d.skin === "#4a3e5e") { if (!flashOf(k)) glow(c, 2.4, -0.4, 2.4, "rgba(255,60,60,.6)"); poly(c, [-1.2, -1.6, -2.8, -5, -0.4, -1.4], k(skin)); }
    }
    if (d.helm) { /* Topfhelm mit Nasenschutz und Wangenklappe; darunter die Augen */
      glatt(c, [-3.6, -1, -1, -1, -0.4, 1.4, -1, 3.4, -2.8, 2.6], k("#5a5a62"));
      glatt(c, [-3.9, -1.2, -3.9, -1.2, -3.4, -3.8, -0.4, -5.4, 2.6, -4.6, 3.9, -2.4, 4, -1.3, 4, -1.3, 0, -1.7], k("#6a6a72")); poly(c, [-1.2, -5, 0.4, -7.4, 1.4, -4.9], k("#8a8a94"));
      limb(c, -4.4, -1.2, 4.4, -1.5, 0.9, k("#8a8a94")); poly(c, [2.9, -1.6, 4, -1.6, 4.3, 0.9, 3.5, 1.1], k("#7a7a84"));
      poly(c, [1.4, -0.9, 2.9, -0.5, 1.7, 0.1], k("#ffc070")); if (!flashOf(k)) glow(c, 2.2, -0.4, 1.8, "rgba(255,170,80,.45)");
    }
    if (d.tricorn) { poly(c, [-5.6, -2, 5.8, -2.2, 3.6, -4.6, 0.4, -6, -3.2, -4.8], k("#1e1a18")); poly(c, [-5.6, -2, -6.8, -3.8, -4, -3.4], k("#1e1a18")); limb(c, -5.6, -2.1, 5.8, -2.3, 0.9, k("#4a3626")); circ(c, 4.4, -3, 0.6, k("#c8a040")); limb(c, 1.4, -1.4, 3.8, 0.4, 0.5, k("#1a1410")); }
    if (d.hat) { const fl = Math.sin(t * 2) * 0.6 + (mv ? -1 : 0); poly(c, [-4.6, -2.2, 5, -2.4, 1, -4.4, -2 + fl, -9.6, -5 + fl, -8.6, -1.6, -4.2], k(d.c)); limb(c, -4.6, -2.3, 5, -2.5, 1.2, k(d.t)); circ(c, -5 + fl, -8.6, 0.9, k(d.t)); }
    if (d.hair && d.skin !== "#4a3e5e") poly(c, [-3.4, 1, -3.4, -3, 0, -4.2, 3, -3.4, 1, -2.4, -1.4, 2.6], k(d.hair));
    if (d.hair && d.skin === "#4a3e5e") poly(c, [-3.4, 1.4, -3.4, -2.8, -0.6, -4, 3.2, -3.4, 3.6, -1.8, 0.6, -2.6, -1.6, 3], k(d.hair));
    if (d.crown) poly(c, [-3, -3, -2.4, -6, -1, -4.2, 0.4, -6.6, 1.8, -4.2, 3, -6, 3.2, -3], k("#e5b454"));
    if (d.bald) { limb(c, -1.6, -2.6, 0.4, -1, 0.6, k("#ff8a3a")); limb(c, 0.4, -1, -0.8, 0.6, 0.6, k("#ff8a3a")); }
    c.restore();
  }
  function menschSchild(c, e, d, k, bob) {
    /* Schild (vorn) */
    if (d.shield) {
      const up = e.st.stun > 0 || e.broken > 0 ? 6 : 0, br = e.broken > 0;
      const sxx = 4.2 + (Q.kind === "lunge" ? charge() * 1.5 : 0);
      poly(c, [sxx, -20.5 + up - bob, sxx + 4, -19.5 + up - bob, sxx + 4.2, -8 + up - bob, sxx + 2, -5.4 + up - bob, sxx - 0.2, -6.4 + up - bob], k(br ? "#5a4a3a" : "#6a5a44"));
      poly(c, [sxx + 0.8, -19.4 + up - bob, sxx + 3.4, -18.8 + up - bob, sxx + 3.4, -8.4 + up - bob, sxx + 1.8, -6.6 + up - bob, sxx + 0.8, -7.4 + up - bob], k(br ? "#6a5a48" : "#8a7652"));
      limb(c, sxx + 2, -19 + up - bob, sxx + 2, -7 + up - bob, 0.9, k("#c8a060")); circ(c, sxx + 2, -13 + up - bob, 1, k("#d8b070"));
      if (br) limb(c, sxx + 0.6, -15 + up, sxx + 3.6, -11 + up, 0.6, k("#2a2018"));
    }
  }
  /* Gestalten (lokal, Füße bei 0, Blick +x). Signatur: (c, e, d, k, t, moving, phase, ak, time) */
  const SHAPES = {
    /* ---------- Goblins: Dolch, Bogen, Keule, Bomben ---------- */
    goblin(c, e, d, k, t, mv, ph, ak) {
      const brute = !!d.club, bow = !!d.bow, bomb = !!d.bomb;
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.1 : Math.sin(t * 3) * 0.35;
      const cr = Q.ph === "pre" ? eo(Q.pre) * 1.4 : 0;
      const hy = -6.2 + cr;
      const skin = d.c, skin2 = "#3e5a22";
      /* Köcher / Bombensack auf dem Rücken */
      if (bow) { c.save(); c.translate(-3.5, -10 - bob); c.rotate(-0.4); poly(c, [-1.6, -4, 1.6, -4, 1.4, 4, -1.4, 4], k("#5a3a22")); for (let i = 0; i < 3; i++) limb(c, -1 + i, -4, -1.4 + i * 1.2, -6.5, 0.6, k("#c8a070")); poly(c, [-1.4, -6.5, 0, -7.6, 1.4, -6.5], k("#c03a2a")); c.restore(); }
      if (bomb) { ell(c, -4.2, -8.5 - bob, 3, 3.4, k("#6a4a2a")); circ(c, -4.6, -11.4 - bob, 1.6, k("#2a2a2a")); circ(c, -3, -11.8 - bob, 1.3, k("#3a3a3a")); }
      legs(c, k, { hy, len: 6.6, mv, ph, stride: 2.6, lift: 1.8, w: 2.3, colB: skin2, colF: skin, footB: skin2, footF: skin, toe: 2.6, spread: 1.8 });
      /* Rumpf: zerlumpter Kittel */
      const ty = -9.4 - bob + cr * 0.7;
      glatt(c, [-4.6, ty + 1.6, -5, ty - 2, -2.8, ty - 4.6, 1, ty - 4.4, 4, ty - 2, 4.2, ty + 1.6, 2, ty + 3.4, -2.6, ty + 3.4], k(d.t)); for (let i = 0; i < 2; i++) limb(c, -2 + i * 3, ty - 2.6, -2.4 + i * 3.4, ty + 0.8, 0.45, k(shade(d.t, 0.6)));
      poly(c, [-4.4, ty + 1.5, -3, ty + 4.6, -1.6, ty + 3.4, 0, ty + 4.8, 1.6, ty + 3.4, 3, ty + 4.6, 4.2, ty + 1.5], k(d.t));
      limb(c, -4, ty + 1.6, 4, ty + 1.2, 1.1, k("#2a1a10")); circ(c, 2.4, ty + 1.3, 0.8, k("#c8a050"));
      if (brute) { /* Knochen-Schulterpanzer */ ell(c, 0.4, ty - 3, 3.6, 2, k("#d8ccb0")); limb(c, -2.6, ty - 3.4, 3.4, ty - 3.8, 0.6, k("#a89a80")); poly(c, [-1, ty - 4.4, -0.2, ty - 7, 1, ty - 4.6], k("#e8e0d0")); }
      /* Kopf: groß, mit langen zuckenden Ohren */
      const hx = 1.4, hY = -14.6 - bob + cr * 0.8 + (Q.hurt ? -1 : 0);
      const flick = Math.pow(Math.max(0, Math.sin(t * 1.7 + e.patrol)), 12) * 0.5 + (Q.ph === "pre" ? -0.25 : 0) + Q.hurt * 0.4 - Q.sw * 0.55 + Q.swy * 0.35; /* W100: Ohren schwingen nach */
      c.save(); c.translate(hx, hY); c.rotate(Q.hurt * -0.3 + (Q.ph === "act" ? 0.1 : 0));
      c.save(); c.rotate(-flick); poly(c, [-2.6, -1.2, -9.4, -3.8, -3, 0.8], k(skin)); poly(c, [-3, -0.6, -7.6, -2.8, -3.2, 0.2], k("#c88a7a")); c.restore();
      const mo = Q.ph === "act" || Q.ph === "pre" ? 1.6 * charge() : Q.hurt * 1.2 + (e.aware ? 0.35 : 0.1);
      goblinSchaedel(c, k, skin, skin2, mo, flick, bomb ? "" : "#ffe04a");
      if (bomb) { limb(c, -3.8, -1.9, 3.4, -1.5, 0.9, k("#5a3a22")); circ(c, 2.3, -1.3, 1.4, k("#d8a040")); circ(c, 2.4, -1.3, 0.8, k("#ffe8a0")); if (!flashOf(k)) glow(c, 2.4, -1.3, 2.2, "rgba(255,220,130,.5)"); }
      c.restore();
      /* Arme und Waffen */
      const sx = 1, sy = -11.6 - bob + cr * 0.7;
      if (bow) {
        const dr = Q.ph === "pre" ? eo(Q.pre) : Q.ph === "act" ? 1 - eo(Q.act) : 0;
        const aimA = -0.1;
        const fh = hand(sx, sy, aimA, 7.6);
        arm(c, k, sx - 2, sy + 0.5, fh[0] - 6 - dr * 4 + 3, fh[1] - 0.4, 3.6, 3.6, 1.6, skin2);
        const [hx2, hy2] = arm(c, k, sx, sy, fh[0], fh[1], 3.8, 3.8, 1.8, skin);
        c.save(); c.translate(hx2, hy2); c.rotate(aimA); weapon(c, "bow", "#c9b38a", t, dr); c.restore();
        return;
      }
      if (brute) {
        const a = swing(-0.9, -2.5, 0.85) + shake(0.08);
        const r = Q.ph === "act" ? 7.5 : 6.4;
        const h = hand(sx, sy, a, r);
        arm(c, k, sx - 1.6, sy + 0.4, h[0] - Math.cos(a) * 2.4, h[1] - Math.sin(a) * 2.4, 3.8, 3.8, 2, skin2);
        const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.8, 3.8, 2.2, skin);
        c.save(); c.translate(hx2, hy2); c.rotate(a + 0.15); c.scale(0.62, 0.62); weapon(c, "club", "#7a6050", t); c.restore();
        circ(c, hx2, hy2, 1.2, k(skin));
        return;
      }
      if (bomb) {
        const a = swing(-0.6, -2.6, -0.2);
        const h = hand(sx, sy, a, 6.4);
        arm(c, k, sx - 1.6, sy + 0.4, sx + 1, sy + 6, 3.6, 3.6, 1.6, skin2);
        const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.6, 3.6, 1.8, skin);
        if (!(Q.ph === "act" && Q.act > 0.4) && Q.ph !== "post") {
          circ(c, hx2 + 0.6, hy2 - 1.8, 2.5, k("#2a2a2a")); circ(c, hx2 - 0.1, hy2 - 2.6, 0.8, k("#5a5a5a")); limb(c, hx2 + 1.2, hy2 - 4, hx2 + 2, hy2 - 5.6, 0.6, k("#c8b090"));
          const sp = 0.6 + 0.4 * Math.sin(Q.time * 40); circ(c, hx2 + 2, hy2 - 5.8, 0.7 * sp + 0.3, "#ffd27a"); glow(c, hx2 + 2, hy2 - 5.8, 3.5, "rgba(255,190,80,.7)");
        }
        return;
      }
      /* Dolch: Stich (lunge) oder Wurf (shoot) */
      let a, r = 6;
      if (Q.kind === "lunge") { a = swing(0.9, 0.5, 0.05); r = Q.ph === "pre" ? lp(6, 3, eo(Q.pre)) : Q.ph === "act" ? lp(3, 7.6, eo(Q.act)) : Q.ph === "post" ? lp(7.6, 6, Q.post) : 6; }
      else if (Q.kind === "shoot") a = swing(0.9, -2.5, 0.1);
      else a = swing(0.9, -2.3, 0.6);
      const h = hand(sx, sy, a, r);
      arm(c, k, sx - 1.6, sy + 0.4, sx - 2.5 + (Q.ph ? -1 : 0), sy + 5.6, 3.6, 3.6, 1.6, skin2);
      const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.6, 3.6, 1.8, skin);
      if (!(Q.kind === "shoot" && (Q.ph === "act" || Q.ph === "post"))) { c.save(); c.translate(hx2, hy2); c.rotate(Q.kind === "lunge" ? a * 0.4 : a - 0.6); c.scale(0.8, 0.8); weapon(c, "dagger", "#c9b38a", t); c.restore(); }
      circ(c, hx2, hy2, 1, k(skin));
    },
    /* ---------- Menschen: Rote Roben, Wachen, Söldner, Drow, Feuerschlucker … ---------- */
    human(c, e, d, k, t, mv, ph, ak) {
      const drunk = d.bottle ? Math.sin(t * 2.1) * 0.12 + Math.sin(t * 0.7) * 0.06 : 0;
      c.rotate(drunk);
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.2 : Math.sin(t * 2) * 0.3;
      const robe = !!(d.hood || d.c === "#9a2424" || d.hat);
      const cr = Q.ph === "pre" ? eo(Q.pre) * (d.mace || d.chain ? 1.6 : 1) : 0;
      const hy = -9.6 + cr;
      const skin = d.skin || "#d9b08c";
      const metal = !!(d.helm || d.shield);
      const legCol = metal ? "#4a4a4e" : d.skin === "#4a3e5e" ? "#1a1420" : "#2a2020";
      /* Kapuzen-/Umhangzipfel hinten */
      if (robe) { const fl = Math.sin(t * 3) * 0.8 + (mv ? -1.8 : 0) + Q.sw * 3; poly(c, [-3.2, -18.5 - bob, -6.4 + fl, -7 - bob * 0.5 + Q.swy * 2, -3.6, -9 - bob * 0.3], k(shade(d.c))); } /* W100: Zipfel schwingt nach */
      if (d.hair && d.skin === "#4a3e5e") { const fl = (mv ? -2 : 0) + Math.sin(t * 2.6) * 0.6 + Q.sw * 2.5; /* W100: Haar */ poly(c, [-2.6, -24 - bob, -6.4 + fl, -16 - bob, -4.8 + fl, -13.5 - bob, -2.6, -18 - bob], k(d.hair)); }
      if (d.netBag) { const nb = -15 - bob; ell(c, -4.6, nb, 3.4, 4.2, k("#8a7a5a")); for (let i = -1; i <= 1; i++) { limb(c, -7.6, nb + i * 2, -1.8, nb + i * 2 + 0.4, 0.4, k("#5a4a32")); limb(c, -4.6 + i * 2, nb - 4, -4.4 + i * 2, nb + 4, 0.4, k("#5a4a32")); } }
      legs(c, k, { hy, len: 9.4, mv, ph, stride: 3.2, lift: 2, w: 2.7, colB: shade(legCol), colF: legCol, footB: "#1a1210", footF: "#2a1e18", toe: 2.6, knee: metal ? "#6a6a72" : null });
      /* Rumpf */
      const sy0 = -18.4 - bob + cr * 0.9;
      if (robe) {
        /* Robe mit schwingendem Saum */
        const sw = (mv ? Math.sin(ph) * 0.8 : Math.sin(t * 1.6) * 0.3) - (mv ? 0.8 : 0);
        c.beginPath(); c.moveTo(-1.8, sy0 - 1); c.quadraticCurveTo(-4.8, sy0 - 0.4, -4.8, sy0 + 3); c.quadraticCurveTo(-3.8, hy - 2, -4.8, hy + 2); c.lineTo(-6 + sw, -2.4);
        for (let i = 0; i < 6; i++) { const x = lp(-6 + sw, 5.8 + sw, (i + 0.5) / 6); c.lineTo(x, i % 2 ? -0.6 - (i === 3 ? 0.8 : 0) : -3.2); } /* zerschlissener Saum */
        c.lineTo(5.8 + sw, -2.6); c.lineTo(4.6, hy + 2); c.quadraticCurveTo(3.6, hy - 2, 4.8, sy0 + 3); c.quadraticCurveTo(4.8, sy0 - 0.4, 1.8, sy0 - 1); c.closePath(); c.fillStyle = k(d.c); flaeche(c, sy0 - 1, -0.6);
        for (const [x0, x1] of [[-3.2, -4.2], [-1.4, -1.8], [3.2, 4]]) limb(c, x0, hy - 0.4, x1 + sw, -3.4, 0.5, k(shade(d.c, 0.62))); /* Falten */
        limb(c, 1.2, sy0 + 1, 1.6 + sw * 0.6, -3, 0.8, k(d.t));
      } else {
        glatt(c, [-1.8, sy0 - 1, 1.8, sy0 - 1, 4.8, sy0 + 1, 4.9, sy0 + 4, 3.4, hy - 1.6, 4.2, hy + 0.8, -4.2, hy + 0.8, -3.4, hy - 1.6, -4.9, sy0 + 4, -4.8, sy0 + 1], k(d.c));
        limb(c, 0.8, sy0 + 1, 0.9, hy - 1.4, 0.45, k(shade(d.c, 0.6)));
        poly(c, [-4.4, hy + 0.2, 4.4, hy + 0.2, 4.8, hy + 3.4, 2.6, hy + 2.6, 0.4, hy + 3.8, -2, hy + 2.6, -4.6, hy + 3.6], k(shade(d.c)));
      }
      limb(c, -4, hy - 0.6, 4.2, hy - 0.9, 1.3, k(d.t)); circ(c, 2.8, hy - 0.8, 0.8, k("#c8a050"));
      if (metal) { /* Kettenhemd-Andeutung und Schulterplatte */ for (let i = 0; i < 3; i++) limb(c, -3, sy0 + 2 + i * 2, 3.6, sy0 + 2 + i * 2, 0.4, k("#8a8a92")); glatt(c, [-5.6, sy0 + 2.2, -4.6, sy0 - 0.8, -1, sy0 - 1.6, 1.6, sy0 - 0.6, 1.2, sy0 + 1.4, -2.4, sy0 + 2.6], k("#7a7a84")); poly(c, [-4.4, sy0 - 0.6, -5.6, sy0 - 3, -2.8, sy0 - 1.4], k("#8a8a94")); }
      if (d.mace) { /* Schläger: Lederschürze, breite Schultern */ poly(c, [-2, hy - 0.4, 3.6, hy - 0.4, 3.2, hy + 4, -1.6, hy + 4], k("#4a3a2a")); }
      if (humanWeapon(d) === "chain") { /* Folterknecht: Schürze mit Flecken, Kettenschlinge */ poly(c, [-1.6, sy0 + 3, 4, sy0 + 3, 3.6, hy + 4, -1.2, hy + 4], k("#5a4a3a")); circ(c, 1.6, hy + 1, 0.9, k("#6a1a1a")); circ(c, 2.6, sy0 + 6, 0.7, k("#6a1a1a")); }
      menschKopf(c, d, k, t, mv, drunk, skin, sy0);
      /* ---- Arme und Waffe ---- */
      const sx = 1, sy = sy0 + 1;
      const armCol = d.c, armCol2 = robe ? d.c : skin;
      const { a, r, wRot, wIcon, wCol, wExt, two, hinten } = menschHaltung(e, d, t, sx, sy); let back = hinten;
      const h = hand(sx, sy, a, r);
      if (two) back = [h[0] - Math.cos(wRot) * 2.6, h[1] - Math.sin(wRot) * 2.6];
      /* hinterer Arm */
      const bh = arm(c, k, sx - 2.2, sy + 0.2, back[0], back[1], 4, 3.8, 2.1, shade(armCol), shade(armCol2));
      circ(c, bh[0], bh[1], 1, k(shade(skin)));
      /* vorderer Arm + Waffe */
      const fh = arm(c, k, sx, sy, h[0], h[1], 4, 3.8, 2.3, armCol, armCol2);
      if (wIcon) menschWaffe(c, k, t, fh, wIcon, wRot, wCol, wExt);
      circ(c, fh[0], fh[1], 1.1, k(skin));
      menschSchild(c, e, d, k, bob);
    },
    rat(c, e, d, k, t, mv, ph, ak) {
      const b = mv ? Math.sin(ph * 1.5) : 0;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, lunge = Q.ph === "act" ? 1 - Q.act : 0;
      c.translate(0, cr * 0.8);
      /* Schwanz */
      c.strokeStyle = k(d.t); c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(-5.6, -3.6); c.quadraticCurveTo(-10, -7 + b * 2 + Math.sin(t * 4) * 1 - Q.sw * 2 + Q.swy * 1.5, -14 + Q.sw * 3, -2.6 + Math.sin(t * 3) * 0.8 - Q.sw * 3 + Q.swy * 2); zug(c); /* W100: Schwanz schwingt nach */
      c.lineWidth = 0.5; c.beginPath(); c.moveTo(-12 + Q.sw * 2, -3.6 - Q.sw * 2 + Q.swy * 1.4); c.lineTo(-15.5 + Q.sw * 3.6, -1.6 + Math.sin(t * 3) * 0.8 - Q.sw * 3.6 + Q.swy * 2.4); c.stroke();
      /* Beine */
      for (const [x, p] of [[-3.6, -b], [3, b]]) { limb(c, x, -2.4, x + p * 1.8 - 0.6, 0, 1.3, k(shade(d.c))); }
      const ry = b * 0.3 - lunge;
      for (let i = 0; i < 6; i++) poly(c, [-6 + i * 1.6, -5 - Math.sin((i + 1) / 7 * PI) * 2.4 + ry, -7.4 + i * 1.6, -6.8 - Math.sin((i + 1) / 7 * PI) * 2.8 + ry - cr * 0.6, -4.4 + i * 1.6, -5.6 - Math.sin((i + 1) / 7 * PI) * 2.2 + ry], k(shade(d.c, 0.7))); /* gesträubtes Fell */
      glatt(c, [-6.6, -3 + ry, -5.8, -6 + ry, -2.4, -7.9 + ry - cr * 0.4, 2, -7 + ry, 5, -5 + ry, 4.6, -2.2 + ry, 0, -0.9 + ry, -4.6, -1 + ry], k(d.c));
      glatt(c, [-4, -5.4 + ry, -2, -6.2 + ry, -1.2, -4.8 + ry, -3, -4 + ry], k(d.t)); for (let i = 0; i < 3; i++) limb(c, 0.6 + i * 1.1, -4.4 + ry, 0.3 + i * 1.1, -2 + ry, 0.35, k(shade(d.c, 0.65)));
      for (const [x, p] of [[-2.4, b], [3.8, -b]]) { limb(c, x, -2, x + p * 1.8 + 0.4, 0, 1.3, k(d.c)); limb(c, x + p * 1.8 + 0.4, 0, x + p * 1.8 + 1.4, 0, 0.6, k(d.t)); }
      /* Kopf */
      c.save(); c.translate(4.8 + lunge * 1.6, -4.4 - lunge * 1.2); c.rotate(Q.ph === "pre" ? -0.15 : Q.hurt * -0.4);
      const mo = Q.ph ? 1.4 * charge() : 0.3; poly(c, [1.4, 0.8, 4.2, 0.8, 3.6, 1.5 + mo, 1.4, 1.8 + mo], k("#2a0a0a")); glatt(c, [-0.8, 1.2, 1.4, 1.5 + mo * 0.7, 3.6, 1.2 + mo, 3.4, 1.9 + mo, 1, 2.4 + mo * 0.7, -0.8, 2.2], k(shade(d.c, 0.8)));
      glatt(c, [-2.4, -0.4, -1.4, -2.4, 0.8, -2.4, 3, -1, 5.4, 0, 5.2, 0.9, 2.4, 1.1, 0, 1.6, -2.2, 1.6], k(d.c)); poly(c, [3.8, 0.8, 4.1, 2.3, 4.6, 0.8], k("#f0e0a0"));
      circ(c, 5.1, 0.2, 0.7, k(d.t));
      circ(c, 1.6, -0.6, 0.65, k("#ff3a3a")); if (!flashOf(k)) glow(c, 1.6, -0.6, 2, "rgba(255,50,50,.5)");
      ell(c, -0.6, -2.4, 1.3, 1.6, k(d.t)); ell(c, -0.5, -2.3, 0.7, 1, k(shade(d.t)));
      if (Q.ph) { poly(c, [3.2, 1.2, 3.6, 2.4, 4, 1.2], k("#f0e8c8")); }
      c.strokeStyle = k("rgba(230,220,210,.6)"); c.lineWidth = 0.3; c.beginPath(); c.moveTo(4, 0.4); c.lineTo(7, -0.6); c.moveTo(4, 0.6); c.lineTo(7, 1.2); c.stroke();
      c.restore();
    },
    wolf(c, e, d, k, t, mv, ph, ak) {
      const run = mv ? ph : 0, b = mv ? Math.sin(ph) : 0;
      const leap = !e.onGround ? (e.vy < 0 ? -0.25 : 0.15) : 0;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, st = Q.ph === "act" ? 1 : 0;
      const magma = !!d.glow;
      c.rotate(leap - cr * 0.12);
      const bodyY = -8 + cr * 2 + (mv ? Math.abs(Math.cos(ph)) * -0.8 : Math.sin(t * 2.4) * 0.2);
      if (magma) glow(c, 0, bodyY, 13, "rgba(255,100,30,.4)");
      /* Schwanz */
      const tw = Math.sin(t * (Q.ph ? 2 : 5)) * 1.2 + (Q.ph === "pre" ? -2 : 0) - Q.sw * 3.5 + Q.swy * 2.5; /* W100: Schwanz schwingt nach */
      glatt(c, [-7.6, bodyY - 1.8, -10.4, bodyY - 2.6 + tw * 0.3, -13.4, bodyY - 3.4 + tw + b, -17, bodyY - 1.8 + tw, -17, bodyY - 1.8 + tw, -14.4, bodyY + 0.2 + tw * 0.8, -11, bodyY + 1 + tw * 0.3, -7.8, bodyY + 0.8], k(magma ? "#2a1a14" : d.t));
      for (let i = 0; i < 3; i++) poly(c, [-10 - i * 1.8, bodyY - 0.2 + tw * (0.2 + i * 0.25), -11.6 - i * 1.8, bodyY + 2.2 + tw * (0.3 + i * 0.25), -11.8 - i * 1.6, bodyY + tw * (0.3 + i * 0.25)], k(magma ? "#2a1a14" : shade(d.t)));
      if (magma) poly(c, [-13.6, bodyY - 3.6 + tw, -16, bodyY - 1.6 + tw, -14, bodyY - 1.2 + tw], "#ff8a2a");
      /* Beine: Gangart mit zwei Gelenken */
      const leg = (x, p, col, back) => {
        const a = run + p;
        let fx = x + (mv ? Math.sin(a) * 3.4 : 0), fy = mv ? -Math.max(0, Math.cos(a)) * 1.8 : 0;
        if (Q.ph === "pre") fx += back ? 1.4 : -1.2;
        if (!e.onGround) { fx = x + (back ? -3 : 3); fy = -2.5; }
        const [kx, ky, ax, ay] = ik(x, bodyY + 2, fx, fy - 0.4, 3.6, 4.4, back ? -1 : 1);
        limb(c, x, bodyY + 1, kx, ky, back ? 2.4 : 1.9, k(col)); limb(c, kx, ky, ax, ay, 1.3, k(col)); limb(c, ax, ay, ax + 1.2, ay + 0.3, 1, k(col));
      };
      const lc = magma ? "#2a1a14" : d.t;
      leg(-5.6, PI, shade(lc), true); leg(4.6, 0, shade(lc), false);
      /* Körper: tiefe Brust, eingezogener Bauch, Buckel mit gesträubtem Fell */
      const by = bodyY, st2 = Q.ph === "pre" ? 1.4 : e.aware ? 0.8 : 0;
      for (let i = 0; i < 7; i++) { const x = -7.4 + i * 2.2, y = by - 2.9 - (i > 2 ? (i - 2) * 0.5 : 0); poly(c, [x - 1, y + 1.4, x - 1.7, y - 1.5 - st2 - (i > 3 ? 0.8 : 0), x + 1.4, y + 1], k(magma ? "#2a1810" : shade(d.c, 0.8))); }
      glatt(c, [-9.6, by - 0.6, -8, by - 3, -3, by - 3.2, 2, by - 3.8, 5.6, by - 5.2, 8.4, by - 3.6, 8.2, by + 0.4, 6.4, by + 3.4, 3, by + 3.2, -1, by + 1.5, -5, by + 1.6, -8, by + 2.6, -9.8, by + 1.6], k(d.c));
      for (let i = 0; i < 3; i++) limb(c, 0.4 + i * 1.5, by - 0.8 + i * 0.2, 1 + i * 1.5, by + 1.6 + i * 0.3, 0.4, k(shade(d.c, 0.72))); /* Rippen zeichnen sich ab */
      for (let i = 0; i < 3; i++) poly(c, [4.4 + i * 1.3, by + 1.8, 5.4 + i * 1.1, by + 4.4 - i * 0.6, 6.4 + i * 1, by + 1.2], k(shade(d.c, 1.12)));
      if (magma) for (let i = 0; i < 3; i++) { const a = 0.5 + 0.5 * Math.sin(t * 4 + i * 2); limb(c, -6 + i * 4, bodyY - 1.5 + (i % 2), -4 + i * 4, bodyY + 1 - (i % 2), 0.7, flashOf(k) ? "#fff" : "rgba(255," + (110 + 80 * a | 0) + ",40,.9)"); }
      leg(-3.8, 0, lc, true); leg(6.2, PI, lc, false);
      /* Kopf: Schnauze, Ohren, Augen; Maul öffnet sich beim Angriff */
      const op = Q.ph === "pre" ? eo(Q.pre) * 0.4 : Q.ph === "act" ? 0.6 * (1 - Q.act * 0.5) : Q.kind === "spray" && Q.ph ? 0.6 : 0;
      const kn = Math.max(op, e.aware && !e.dead ? 0.16 : 0); /* knurrt, sobald er wach ist */
      c.save(); c.translate(7.4, bodyY - 2.2 + (mv ? b * 0.4 : 0)); c.rotate(-0.04 + cr * 0.25 - op * 0.3 - Q.hurt * 0.4);
      poly(c, [-2.2, -2.2, -5.4 + Q.sw * 1.4, -5.2 + Q.swy * 1.4, -0.4, -3], k(shade(d.t))); /* hinteres Ohr, angelegt */
      c.save(); c.translate(1.4, 0.9); c.rotate(kn); glatt(c, [-1, -0.6, -1, -0.6, 5.2, -0.5, 5.6, 0.2, 4.4, 1, 0.4, 1.7], k(shade(d.c, 0.8))); if (kn > 0.05) { for (let i = 0; i < 4; i++) poly(c, [1.4 + i * 0.95, -0.2, 1.7 + i * 0.95, -1.1, 2.2 + i * 0.95, -0.2], k("#f0e8d8")); poly(c, [4.6, -0.3, 5.1, -2, 5.5, -0.2], k("#f0e8d8")); } c.restore();
      if (kn > 0.05) poly(c, [1.2, 0.2, 6.6, 0.1, 6, 0.9 + kn * 3, 1.6, 1 + kn], k("#3a0c0c"));
      glatt(c, [-3.4, -1.4, -1.6, -3.4, 1.2, -3.5, 2.9, -2.2, 5, -1.7, 7.4, -1.5, 8, -0.6, 7, 0.3, 3.4, 0.5, 1, 1.4, -1.6, 2.8, -3.4, 1.6], k(d.c));
      if (kn > 0.05) { for (let i = 0; i < 4; i++) poly(c, [2.4 + i * 1.1, 0.2, 2.8 + i * 1.1, 1.2, 3.3 + i * 1.1, 0.2], k("#f0e8d8")); poly(c, [6, 0.1, 6.5, 2.2, 7, 0], k("#f0e8d8")); for (let i = 0; i < 3; i++) limb(c, 4 + i * 0.9, -1.3, 4.3 + i * 0.9, -0.6, 0.35, k(shade(d.c, 0.6))); }
      ell(c, 7.5, -1.3, 0.9, 0.7, k("#1a1414"));
      poly(c, [-1.6, -2.4, -3.4 + Q.sw * 1.2, -6.6 + Q.swy * 1.4, 1, -3.1], k(d.t)); /* W100: Ohren */
      poly(c, [1.4, -2.3, 3.9, -1.3, 2.2, -1], k(magma ? "#ffd27a" : "#ffe04a")); if (!flashOf(k)) glow(c, 2.7, -1.5, magma ? 4 : 2.8, magma ? "rgba(255,200,80,.8)" : "rgba(255,230,80,.55)");
      limb(c, 0.8, -2.8, 4, -1.7, 0.8, k(shade(d.c, 0.6)));
      c.restore();
      if (Q.kind === "spray" && Q.ph === "act") glow(c, 15, bodyY - 1, 7, "rgba(255,140,40,.7)");
      if (st && magma) glow(c, 0, bodyY, 10, "rgba(255,120,40,.5)");
    },
    wolfrider(c, e, d, k, t, mv, ph, ak) {
      SHAPES.wolf(c, e, { c: "#5a5048", t: "#34302c" }, k, t, mv, ph, 0);
      const b = mv ? Math.abs(Math.cos(ph)) * 0.8 : 0;
      /* Sattel */
      poly(c, [-4.4, -11.6 + b, 2.4, -11.6 + b, 3, -10 + b, -5, -10 + b], k("#6a3a1a")); limb(c, -1, -10 + b, -1.4, -5.6, 0.8, k("#3a2010"));
      c.save(); c.translate(-1.4, -10.4 + b);
      /* Reiter: kleiner Goblin, Lanze nach vorn gesenkt */
      const lean = Q.ph === "pre" ? -0.2 * eo(Q.pre) : Q.ph === "act" ? 0.35 : mv ? 0.15 : 0;
      c.rotate(lean);
      limb(c, 0, -1, 2.2, 2.4, 2, k(d.c)); limb(c, 2.2, 2.4, 1.2, 4.6, 1.8, k(d.c));
      ell(c, 0, -4.6, 3.4, 3.6, k("#5a3a22")); limb(c, -3, -3.2, 3, -3.6, 0.8, k("#2a1a10"));
      c.save(); c.translate(1, -10.2); poly(c, [-2, -1, -7.6, -3.4 - Math.sin(t * 6) * 0.6, -2.4, 0.6], k(d.c)); c.save(); c.scale(0.8, 0.8); goblinSchaedel(c, k, d.c, shade(d.c, 0.7), Q.ph ? 1.2 : 0.4, 0, "#ffe04a"); c.restore(); poly(c, [-2.8, -1.6, -2, -4.4, 2.4, -3.6, 3, -1.8], k("#6a6a72"));
      c.restore();
      const la = Q.ph === "pre" ? lp(-0.6, -1.2, eo(Q.pre)) : Q.ph === "act" ? 0.1 : Q.ph === "post" ? lp(0.1, -0.6, Q.post) : -0.6 + Math.sin(t * 2) * 0.05;
      c.save(); c.translate(2.4, -5); c.rotate(la); limb(c, -8, 0, 16, 0, 1.3, k("#6a4a30")); poly(c, [16, -1.6, 21, 0, 16, 1.6], k("#c8c0b8")); poly(c, [4, -0.6, 7, -3.4, 7, -0.6], k("#9a2a1a")); c.restore();
      limb(c, 0.6, -6, 2.6, -4.6, 1.5, k(d.c));
      c.restore();
    },
    /* ---------- Schleime: Phiolenwesen (lebende Flasche), Glutlinge ---------- */
    blob(c, e, d, k, t, mv, ph, ak) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const hop = mv ? Math.abs(Math.sin(ph * 0.8)) : 0;
      const sq = 1 + Math.sin(t * 6) * 0.06 - cr * 0.25 + hop * 0.15 + (Q.ph === "act" ? 0.2 : 0) + (!e.onGround ? 0.18 : 0);
      if (d.glow) {
        /* Glutling: Magmaklumpen mit Kruste, Glutrissen und Funken */
        glow(c, 0, -5, 15 + cr * 5, "rgba(255,110,30,.6)");
        const rx = 6.5 / Math.sqrt(sq), ry = 5 * sq;
        ell(c, 0, -ry, rx, ry, k(d.c));
        glatt(c, [-rx * 0.7, -ry * 1.3, -rx * 0.1, -ry * 1.75, rx * 0.6, -ry * 1.45, rx * 0.8, -ry * 0.8, rx * 0.3, -ry * 0.35, -rx * 0.5, -ry * 0.5], k("#ff9a3a"));
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; poly(c, [Math.cos(a) * rx * 0.9, -ry + Math.sin(a) * ry * 0.9, Math.cos(a + 0.35) * rx * 0.75, -ry + Math.sin(a + 0.35) * ry * 0.75, Math.cos(a + 0.7) * rx * 0.92, -ry + Math.sin(a + 0.7) * ry * 0.92], k("#3a1a10")); }
        const ey = -ry * 1.15, zu = Q.ph === "pre" ? 0.6 : 1, mo = Q.ph ? 1.8 : mv ? 1 : 0.5;
        for (let i = 0; i < 5; i++) { const x = -3.4 + i * 1.6, h = 2 + Math.sin(t * 9 + i * 2) * 0.8 + (i === 2 ? 1.4 : 0); poly(c, [x - 0.9, -ry * 1.8, x - 0.6, -ry * 1.9 - h, x + 1, -ry * 1.8], k(i % 2 ? d.c : d.t)); } /* Flammenkamm */
        poly(c, [1.4, ey - 0.2, 4.6, ey - 1.3, 4, ey + 0.7 * zu, 2.2, ey + 0.9 * zu], k("#2a0a04")); poly(c, [-2.6, ey - 1.3, 0.2, ey - 0.2, -0.4, ey + 0.9 * zu, -1.9, ey + 0.7 * zu], k("#2a0a04"));
        circ(c, 3.2, ey - 0.05, 0.5, k("#fff4c0")); circ(c, -1, ey - 0.05, 0.45, k("#fff4c0"));
        poly(c, [-2, ey + 1.7, -0.6, ey + 2.5, 0.6, ey + 1.8, 1.8, ey + 2.5, 3, ey + 1.7, 4, ey + 2.2, 3.4, ey + 2.4 + mo, 2.2, ey + 2.2 + mo, 1.2, ey + 2.9 + mo, 0, ey + 2.2 + mo, -1.2, ey + 2.6 + mo * 0.8], k("#2a0a04"));
        if (Math.random() < 0.12) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * e.w, y: e.y + 2, vx: 0, vy: -30, life: 0.5, size: 1.4, col: "#ffb040", kind: "glow", add: true });
        return;
      }
      /* Phiolenwesen: Glaskolben mit schwappender Flüssigkeit, Korken, Stummelbeinchen */
      const slosh = Math.sin(t * 5) * 1.2 + (mv ? Math.sin(ph) * 1.5 : 0);
      const lean = mv ? 0.12 : 0;
      c.rotate(lean + Math.sin(t * 3) * 0.04 + shake(0.08));
      limb(c, -2, -1.6, -2.6 - hop, 0, 1.1, k("#3a6a5a")); limb(c, 2, -1.6, 2.6 + hop, 0, 1.1, k("#3a6a5a"));
      const by = -5.4 * sq - 0.6, r = 5.2 / Math.sqrt(sq);
      ell(c, 0, by, r + 0.5, 5 * sq, k("rgba(220,240,230,.55)"));
      c.save(); c.beginPath(); c.ellipse(0, by, r, 4.6 * sq, 0, 0, TAU); c.clip();
      c.fillStyle = k(d.c); c.beginPath(); c.moveTo(-r - 1, by - 0.6 + slosh * 0.5); c.quadraticCurveTo(0, by - 2 - slosh, r + 1, by - 0.6 - slosh * 0.5); c.lineTo(r + 1, by + 6 * sq); c.lineTo(-r - 1, by + 6 * sq); flaeche(c, by - 2, by + 6);
      for (let i = 0; i < 3; i++) { const yy = by + 3 - ((t * 2 + i * 0.37) % 1) * 5; circ(c, -1.6 + i * 1.6, yy, 0.5, k("rgba(255,255,255,.6)")); }
      c.restore();
      poly(c, [-1.6, by - 4.4 * sq, 1.6, by - 4.4 * sq, 1.4, by - 7 * sq, -1.4, by - 7 * sq], k("rgba(220,240,230,.7)"));
      poly(c, [-1.8, by - 6.6 * sq, 1.8, by - 6.6 * sq, 1.4, by - 8.8 * sq, -1.4, by - 8.8 * sq], k("#8a6a40"));
      ell(c, -2, by - 1.6, 0.8, 2, k("rgba(255,255,255,.55)"), 0.3);
      /* Gesicht im Glas */
      const an = Q.ph === "pre" ? 1 : 0, zz = an ? Math.sin(t * 40) * 0.3 : 0; c.save(); c.translate(0.9 + zz, by + 0.4); c.scale(1, 0.75 + 0.25 * sq);
      glatt(c, [-3, -0.4, -2, -2.8, 0.6, -3.2, 2.8, -2, 3.2, 0.4, 2, 2, 1.6, 3.4, -0.6, 3.4, -1.2, 2, -2.6, 1.2], k("#d8e8c8")); /* ein kleiner Schädel in der Brühe */
      ell(c, 1.5, -0.6, 1, 1.15, k("#0c1a12"), 0.2); ell(c, -1, -0.6, 0.9, 1.1, k("#0c1a12"), -0.2); circ(c, 1.6, -0.4, 0.45, k(an ? "#ffe04a" : "#9affc0")); circ(c, -0.9, -0.4, 0.4, k(an ? "#ffe04a" : "#9affc0")); poly(c, [0.2, 1.1, 0.7, 1.1, 0.5, 0.4], k("#0c1a12"));
      for (let i = 0; i < 4; i++) limb(c, -0.6 + i * 0.7, 2, -0.6 + i * 0.7, 3.2, 0.4, k("#0c1a12")); c.restore();
      for (const s2 of [-1, 1]) limb(c, 0.9 + s2 * 3.2, by + 2.4, 0.9 + s2 * 3.9, by + 0.6 - an, 0.5, k("#d8e8c8")); /* Knochenhände am Glas */
      if (an) glow(c, 0, by, 8 + cr * 6, "rgba(160,240,190," + (0.3 + cr * 0.4).toFixed(2) + ")");
    },
    /* ---------- Skelette ---------- */
    skel(c, e, d, k, t, mv, ph, ak) {
      const bone = d.c, bone2 = d.t === "#6b5040" ? "#b8b0a0" : d.t;
      if (e.dead) { skelCrumble(c, k, Q.deadT, bone, bone2, !!d.bow); return; }
      const bob = mv ? Math.abs(Math.sin(ph)) : Math.sin(t * 2.2) * 0.25;
      const rattle = mv ? Math.sin(ph * 2) * 0.3 : 0;
      const cr = Q.ph === "pre" ? eo(Q.pre) * 0.8 : 0;
      const hy = -9.8 + cr;
      /* Beine: Knochen mit Gelenkknubbeln */
      legs(c, k, { hy, len: 9.8, mv, ph, stride: 3, lift: 2, w: 1.3, colB: bone2, colF: bone, footB: bone2, footF: bone, toe: 2.2, knee: bone });
      /* Becken */
      poly(c, [-2.6, hy - 0.6, 2.6, hy - 0.6, 1.6, hy + 1.6, -1.6, hy + 1.6], k(bone));
      circ(c, 0, hy + 0.4, 0.7, k("#1a1010"));
      /* Wirbelsäule und Rippen */
      const sy = -17.6 - bob + cr;
      for (let i = 0; i < 4; i++) circ(c, -0.4 + rattle * 0.2, lp(hy - 1, sy, i / 3), 0.75, k(bone));
      for (let i = 0; i < 3; i++) { const yy = sy + 1.4 + i * 1.8; c.strokeStyle = k(i % 2 ? bone2 : bone); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-0.4, yy); c.quadraticCurveTo(3.6, yy - 0.6, 3.2, yy + 1.2); c.stroke(); c.beginPath(); c.moveTo(-0.4, yy); c.quadraticCurveTo(-3.4, yy - 0.4, -2.8, yy + 1.2); c.stroke(); }
      limb(c, -3.2, sy, 3.2, sy, 1, k(bone));
      /* zerrissener Lumpen um die Hüfte */
      poly(c, [-3, hy - 1.6, 3, hy - 1.6, 3.4, hy + 2.6, 1.6, hy + 1.4, 0.4, hy + 3.4, -1, hy + 1.6, -3.2, hy + 2.8], k("#4a3a2a"));
      /* Schädel: Kiefer klappert beim Ausholen */
      const jaw = Q.ph === "pre" ? Math.abs(Math.sin(Q.time * 30)) * 1.2 : Q.ph === "act" ? 1.4 : Q.hurt;
      c.save(); c.translate(0.6, sy - 3.8); c.rotate(-Q.hurt * 0.4 + rattle * 0.1);
      glatt(c, [0.4, 1.2 + jaw, 3.2, 1 + jaw, 3.5, 1.9 + jaw, 2.4, 3 + jaw, 0.8, 2.7 + jaw], k(bone2)); for (let i = 0; i < 3; i++) limb(c, 1.3 + i * 0.75, 1.1 + jaw, 1.3 + i * 0.75, 1.6 + jaw, 0.35, k("#2a1c18"));
      glatt(c, [-3.2, -0.8, -2.4, -3.2, 0.4, -3.9, 2.8, -2.9, 3.3, -1.2, 3.3, 0.4, 3.4, 1.4, 1, 1.7, 0.2, 1, -1.6, 1, -2.8, 0.6], k(bone));
      for (let i = 0; i < 4; i++) limb(c, 1.1 + i * 0.7, 0.9, 1.1 + i * 0.7, 1.6, 0.32, k("#2a1c18"));
      poly(c, [1, -1.7, 3, -1, 2.8, 0.3, 1.5, 0.4], k("#140a0a")); poly(c, [-1.5, -1.6, 0, -1.2, -0.1, 0.2, -1.2, 0.1], k("#140a0a")); poly(c, [2.7, 0.5, 3.4, 0.9, 2.8, 1], k("#140a0a"));
      limb(c, 0.7, -2, 3.2, -1.2, 0.6, k(bone2)); limb(c, -0.8, -3.6, -0.2, -2.6, 0.3, k("#5a5044")); limb(c, -0.2, -2.6, -0.9, -2, 0.3, k("#5a5044"));
      if (!flashOf(k)) { circ(c, 2.1, -0.5, 0.45, "#c0ff9a"); glow(c, 2.1, -0.5, 3, "rgba(160,255,140,.6)"); circ(c, -0.6, -0.6, 0.35, "#a0e07a"); }
      c.restore();
      /* Arme und Waffe */
      const sx = 1, sy2 = sy + 0.4;
      if (d.bow) {
        const dr = Q.ph === "pre" ? eo(Q.pre) : 0;
        const fh = hand(sx, sy2, -0.12, 6.6);
        const bh = arm(c, k, sx - 2.2, sy2, Q.ph === "pre" ? fh[0] - 6 - dr * 4 + 3 : sx - 2.6, Q.ph === "pre" ? fh[1] - 0.4 : sy2 + 6.6, 3.8, 3.6, 1, bone2);
        const h2 = arm(c, k, sx, sy2, fh[0], fh[1], 3.8, 3.6, 1.1, bone);
        c.save(); c.translate(h2[0], h2[1]); c.rotate(-0.12); weapon(c, "bow", "#6b5040", t, dr); c.restore();
        return;
      }
      const lunge = Q.kind === "lunge";
      const a = lunge ? swing(0.8, 0.3, 0) : Q.kind === "lob" ? swing(0.9, -2.6, -0.4) : swing(0.9, -2.3, 0.7);
      const r = lunge ? (Q.ph === "pre" ? lp(6.4, 3.2, eo(Q.pre)) : Q.ph === "act" ? lp(3.2, 7.4, eo(Q.act)) : 6.4) : Q.ph === "act" ? 7.2 : 6.4;
      arm(c, k, sx - 2.2, sy2, sx - 2.6 + (Q.ph ? -1 : 0), sy2 + 6.4, 3.8, 3.6, 1, bone2);
      const h = hand(sx, sy2, a, r);
      const fh = arm(c, k, sx, sy2, h[0], h[1], 3.8, 3.6, 1.1, bone);
      c.save(); c.translate(fh[0], fh[1]);
      if (Q.kind === "lob" && Q.ph) { circ(c, 0, -1, 1.8, k(bone)); }
      else { c.rotate(lunge ? a * 0.3 : a - 0.7); limb(c, -1.4, 0, 2.6, 0, 1.4, k("#4a3a2a")); limb(c, 2.4, -1.8, 2.4, 1.8, 0.9, k("#6a5a48")); poly(c, [2.8, -1.1, 11, -1, 13.4, 0.3, 11, 1, 2.8, 1.1], k("#9a9282")); poly(c, [6, -1, 7, -0.2, 8, -1], k("#6a6050")); limb(c, 3.2, -0.2, 10.4, -0.3, 0.4, k("#c8c0b0")); }
      c.restore();
    },
    /* ---------- Untote: Zombie, Ertrunkener ---------- */
    zombie(c, e, d, k, t, mv, ph, ak) {
      const wet = !!d.wet;
      const l1 = mv ? Math.sin(ph * 0.7) : 0;
      const lurch = mv ? Math.abs(Math.sin(ph * 0.7)) * 1.2 : 0;
      c.rotate(0.12 + Math.sin(t * 1.4) * 0.03);
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const hy = -9.6 + cr * 0.6;
      /* ein Bein schleift nach */
      legs(c, k, { hy, len: 9.6, mv, ph: ph * 0.7, stride: 2.6, lift: 1.2, w: 2.7, colB: shade(d.t), colF: d.t, footB: shade(d.skin), footF: d.skin, toe: 2.2 });
      const sy0 = -18.6 - lurch * 0.4 + cr;
      /* zerfetztes Hemd mit freiliegenden Rippen */
      glatt(c, [-4.4, sy0 + 2.4, -2.6, sy0 - 0.9, 1.6, sy0 - 1, 4, sy0 + 1.4, 3.6, sy0 + 4.6, 4.4, hy + 0.4, 4.2, hy + 2, 0, hy + 1.4, -4, hy + 1.8, -4.6, hy - 1], k(d.skin));
      glatt(c, [0.4, sy0 + 2.6, 3.2, sy0 + 2.4, 3.6, sy0 + 5.2, 2.6, sy0 + 7.4, 0.6, sy0 + 7], k("#2a0e0e")); /* offene Brust */
      for (let i = 0; i < 4; i++) { c.strokeStyle = k("#d8d0b8"); c.lineWidth = 0.6; c.beginPath(); c.moveTo(0.3, sy0 + 3.2 + i * 1.05); c.quadraticCurveTo(2.4, sy0 + 2.6 + i * 1.05, 3.5, sy0 + 3.7 + i * 0.95); c.stroke(); }
      poly(c, [-4.8, sy0 + 1, -2.6, sy0 - 1.2, 1, sy0 - 1, 1.2, sy0 + 1.4, -0.2, sy0 + 3.2, 0.6, sy0 + 5.4, -0.6, sy0 + 7, 0.8, hy - 0.4, 4.6, hy - 0.6, 4.8, hy + 2.6, 3, hy + 1.2, 1.4, hy + 3.4, -0.4, hy + 1.4, -2.2, hy + 3.2, -3.4, hy + 1.2, -5, hy + 2.8, -4.8, hy - 2], k(d.c));
      poly(c, [-4.6, sy0 + 1.6, -2.6, sy0 - 0.6, -2.8, hy, -4.8, hy + 1], k(shade(d.c)));
      limb(c, -4.4, hy, 4.4, hy - 0.4, 1, k("#3a2a1a"));
      if (wet) { for (let i = 0; i < 3; i++) limb(c, -3 + i * 2.6, sy0 + 1, -3.4 + i * 2.6 + Math.sin(t * 2 + i) * 0.5, sy0 + 6 + i, 0.6, k("#3a6a3a")); }
      /* Kopf hängt schief, Kiefer offen */
      const jaw = Q.ph ? 1 + charge() : 0.4 + Math.sin(t * 3) * 0.3;
      c.save(); c.translate(1.4, sy0 - 3); c.rotate(0.35 - cr * 0.5 - Q.hurt * 0.5 + Math.sin(t * 1.1) * 0.08);
      poly(c, [0.6, 1, 3.4, 0.8, 3.1, 2.4 + jaw, 0.8, 2.6 + jaw], k("#1e0a0a"));
      glatt(c, [0, 1.8 + jaw * 0.8, 3, 2.2 + jaw, 2.8, 3.2 + jaw, 1, 3.4 + jaw, -1.2, 2.2], k(shade(d.skin, 0.85))); for (let i = 0; i < 3; i++) limb(c, 1.2 + i * 0.7, 2.3 + jaw, 1.2 + i * 0.7, 1.7 + jaw, 0.4, k("#d8cfa8"));
      glatt(c, [-3.2, -0.4, -2.6, -3, 0, -3.9, 2.4, -3.1, 3.3, -1.4, 3.1, 0.2, 3.5, 1.2, 2, 1.6, 0.4, 1.4, -0.8, 2.4, -2.4, 1.8], k(d.skin));
      glatt(c, [1.2, 0.2, 3.2, 0, 3.4, 1.2, 1.6, 1.5], k("#cfc6ac")); for (let i = 0; i < 4; i++) limb(c, 1.6 + i * 0.5, 0.7, 1.6 + i * 0.5, 1.5, 0.3, k("#3a2a20")); /* Wange weg, Zähne bloß */
      ell(c, 2, -0.9, 1.1, 0.95, k("#160a0a"), 0.2); ell(c, -0.4, -1, 0.9, 0.95, k("#160a0a"));
      circ(c, 2.2, -0.8, 0.5, k("#ffe04a")); if (!flashOf(k)) glow(c, 2.3, -0.8, 2.2, "rgba(255,230,80,.6)");
      poly(c, [-3.2, 0.6, -3.4, -2.4, -1.6, -4.3, 1.4, -4, 0.4, -3, -0.2, -3.2, -0.8, -1.8, -1.6, -2.6, -2, -0.4], k(wet ? "#2a4a3a" : "#2e2618")); limb(c, -2.6, -0.6, -3.4, 2.4, 0.5, k(wet ? "#2a4a3a" : "#2e2618"));
      if (wet) limb(c, -2.4, -1, -3.4, 3, 0.7, k("#3a6a3a"));
      c.restore();
      /* Arme: ausgestreckt, beim Greifen nach vorn schnellend */
      const sx = 1, sy = sy0 + 1;
      let reach = Q.kind === "grab" || Q.kind === "hit" ? swing(0.15, -0.35, 0.05) : Q.kind === "lob" ? swing(0.15, -2.4, -0.4) : 0.15;
      const rr = Q.ph === "act" ? 8.4 : Q.ph === "pre" ? lp(7.2, 5.4, eo(Q.pre)) : 7.2;
      const sw = Math.sin(t * 1.6) * 0.08;
      const bh = hand(sx - 2, sy + 0.6, reach + 0.18 + sw, rr);
      arm(c, k, sx - 2, sy + 0.6, bh[0], bh[1], 4, 4, 2, shade(d.c), shade(d.skin), 1);
      const fh = hand(sx, sy, reach - sw, rr);
      const f = arm(c, k, sx, sy, fh[0], fh[1], 4, 4, 2.1, d.c, d.skin, 1);
      for (let i = -1; i <= 1; i++) limb(c, f[0], f[1], f[0] + 1.6, f[1] + i * 0.8 + 0.4, 0.5, k(shade(d.skin)));
      if (wet && Math.random() < 0.05) Z.fx.p({ x: e.x + e.w / 2, y: e.y + 8, vx: 0, vy: 20, g: 300, life: 0.4, size: 1.2, col: "#8a9a8a", kind: "drop" });
    },
    bloat(c, e, d, k, t, mv, ph, ak) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const sw = 1 + cr * 0.3 + Math.sin(t * 4) * 0.03 + (Q.ph === "pre" ? Math.sin(Q.time * 30) * 0.03 * cr : 0);
      const l1 = mv ? Math.sin(ph * 0.6) * 2 : 0;
      limb(c, -3, -6, -3 - l1, 0, 3, k("#3a3a2a")); limb(c, 3, -6, 3 + l1, 0, 3, k("#3a3a2a"));
      ell(c, -3.4 - l1, 0, 2, 1, k("#5a6a4a")); ell(c, 3.4 + l1, 0, 2, 1, k("#5a6a4a"));
      /* aufgeblähter Bauch mit Nähten und Adern */
      ell(c, 0, -12, 9 * sw, 8.4 * sw, k(d.c));
      ell(c, 2, -11, 5.6 * sw, 4.8 * sw, k("#9aaa6a"));
      ell(c, -3, -15, 3, 2, k(shade(d.c)));
      c.strokeStyle = k("#4a3a2a"); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-1 * sw, -16 * sw); c.quadraticCurveTo(3 * sw, -12, 0, -6 * sw); c.stroke();
      for (let i = 0; i < 4; i++) limb(c, -1.4 * sw + i * 0.9, -14 * sw + i * 2.4, 1 + i * 0.9, -13.6 * sw + i * 2.4, 0.4, k("#4a3a2a"));
      const vg = 0.3 + cr * 0.7;
      c.strokeStyle = flashOf(k) ? "#fff" : "rgba(170,220,60," + vg.toFixed(2) + ")"; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(5 * sw, -15 * sw); c.lineTo(6.4 * sw, -12 * sw); c.lineTo(5.4 * sw, -9 * sw); c.moveTo(-6 * sw, -9 * sw); c.lineTo(-4 * sw, -7.4 * sw); c.stroke();
      if (Q.ph === "pre") glow(c, 0, -12, 14 * sw, "rgba(160,220,60," + (cr * 0.5).toFixed(2) + ")");
      /* Stummelarme und kleiner Kopf */
      limb(c, -7 * sw, -14, -9 * sw, -9 + Math.sin(t * 2) * 1, 1.8, k("#7a8a6a"));
      limb(c, 7 * sw, -14, 9 * sw, -10 - cr * 3, 1.8, k("#7a8a6a"));
      c.save(); c.translate(2.4, -20.6 * Math.min(1.1, sw)); c.rotate(Math.sin(t * 1.3) * 0.1);
      glatt(c, [-3.6, 2.6, -3.4, -1, -2, -3, 0.6, -3.4, 2.8, -2, 3.2, 0, 3.8, 1.6, 3.4, 3.4, 0, 3.8], k("#8a9a7a")); ell(c, 0.2, 2.9, 3.8, 1.2, k("#7a8a6a"));
      ell(c, 1.8, -0.8, 1, 0.9, k("#1a1208"), 0.3); ell(c, -0.5, -0.9, 0.8, 0.8, k("#1a1208")); circ(c, 2, -0.7, 0.5, k("#ffe04a")); if (!flashOf(k)) glow(c, 2, -0.7, 2.2, "rgba(255,230,80,.6)");
      poly(c, [0.2, 0.9, 3.4, 0.6, 3.2, 1.8 + cr, 0.6, 2 + cr], k("#24100c")); for (let i = 0; i < 3; i++) limb(c, 0.9 + i * 0.8, 0.9, 1 + i * 0.8, 1.6, 0.35, k("#d8cfa8")); poly(c, [-2.6, -1.4, -1.8, -4, 0.6, -4, 0, -3, -1.4, -2.8], k("#2e2618"));
      c.restore();
    },
    /* ---------- Belebte Rüstung: leer, Teile schweben mit Glut dazwischen ---------- */
    armor(c, e, d, k, t, mv, ph, ak) {
      const fl = Math.sin(t * 2.2) * 0.4, gap = 0.6 + Math.sin(t * 3) * 0.3 + (Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0) + Q.hurt * 1.5;
      const cr = Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0;
      const hy = -11 + cr;
      const charging = Q.kind === "charge" && (Q.ph === "act" || Q.ph === "pre");
      if (charging) c.rotate(Q.ph === "act" ? 0.25 : -0.05);
      legs(c, k, { hy, len: 11, mv, ph, stride: 3.2, lift: 1.8, w: 3.2, colB: "#4a4e56", colF: "#6a6e78", footB: "#3a3e46", footF: "#5a5e68", toe: 3, knee: "#9a9ea8" });
      /* Glut im Inneren */
      if (!flashOf(k)) glow(c, 0, -16, 9, "rgba(255,150,60," + (0.25 + 0.15 * Math.sin(t * 4)).toFixed(2) + ")");
      /* Faltenrock aus Plattenstreifen */
      for (let i = 0; i < 4; i++) poly(c, [-4.6 + i * 2.4, hy - 0.4, -2.4 + i * 2.4, hy - 0.4, -2.2 + i * 2.4, hy + 3, -4.6 + i * 2.4, hy + 3.2], k(i % 2 ? "#6a6e78" : "#5a5e68"));
      /* Brustpanzer (schwebt leicht) */
      const by = -1.4 - gap * 0.6 + fl;
      poly(c, [-5, hy - 0.6 + by, 5, hy - 0.6 + by, 6, -21 + by, 3, -22.4 + by, -3, -22.4 + by, -6, -21 + by], k(d.c));
      poly(c, [-3.6, hy - 2 + by, 4, hy - 2 + by, 4.6, -19.4 + by, -4.2, -19.4 + by], k("#9a9ea8"));
      limb(c, 0.4, -20 + by, 0.4, hy - 2.4 + by, 0.6, k("#6a6e78"));
      limb(c, -4.2, -19.4 + by, 4.6, -19.4 + by, 0.6, k("#c8ccd4"));
      circ(c, 2, -16 + by, 1.1, k(d.t));
      /* Schulterplatten */
      ell(c, -4.4, -21 + by - gap * 0.4, 2.6, 1.8, k("#5a5e68")); ell(c, 4.6, -21.2 + by - gap * 0.5, 3, 2, k("#7a7e88")); limb(c, 2.4, -22.4 + by - gap * 0.5, 6.4, -21.6 + by - gap * 0.5, 0.5, k("#c8ccd4"));
      /* Helm mit Sehschlitz und Federbusch */
      const hY = -26 + by - gap * 1.2;
      c.save(); c.translate(0.4, hY); c.rotate(-Q.hurt * 0.35 + (charging ? 0.15 : 0));
      const plume = Math.sin(t * 4) * 0.6 + (mv ? -1.4 : 0);
      poly(c, [-1, -3.4, -4 + plume, -5.4, -6.6 + plume, -3, -4.6 + plume, -2.2, -1.6, -2.6], k(d.t === "#c88a2a" ? "#8a2a1a" : d.t));
      poly(c, [-3.6, 3, -3.6, -2.4, -1.6, -3.8, 2.4, -3.8, 4, -2, 4, 3], k(d.c));
      poly(c, [-2.8, 2.6, -2.8, -2, 0, -3, 0, 2.6], k(shade(d.c)));
      c.fillStyle = k("#120c08"); c.fillRect(0.4, -1, 3.8, 1.2);
      c.fillStyle = k(d.t); c.fillRect(1.6, -0.8, 2.2, 0.8);
      if (!flashOf(k)) glow(c, 2.6, -0.4, 4 + (Q.ph ? 2 : 0), "rgba(255,170,60,.75)");
      for (let i = 0; i < 3; i++) limb(c, 1 + i * 1.1, 1, 1 + i * 1.1, 2.4, 0.4, k("#2a2a30"));
      c.restore();
      /* Schwert: großer Zweihänder */
      const a = charging ? (Q.ph === "act" ? 0.1 : -0.3) : (Q.kind === "combo" && Q.alt ? swing(0.6, 1.2, -1.5) : swing(0.6, -2.4, 0.7) + shake(0.1));
      const sx = 2, sy = -20.4 + by;
      const h = hand(sx, sy, a, Q.ph === "act" ? 7.6 : 6.6);
      /* schwebende Panzerhandschuhe statt Arme: Glut zwischen den Gliedern */
      const ex = lp(sx, h[0], 0.5), ey = lp(sy, h[1], 0.5) + 0.6;
      ell(c, ex, ey, 1.6, 1.3, k("#6a6e78"));
      if (!flashOf(k)) { circ(c, lp(sx, ex, 0.5), lp(sy, ey, 0.5), 0.6, "#ffb060"); circ(c, lp(ex, h[0], 0.5), lp(ey, h[1], 0.5), 0.6, "#ffb060"); }
      c.save(); c.translate(h[0], h[1]); c.rotate(a - 0.5);
      limb(c, -2.4, 0, 3.6, 0, 2, k("#4a3a2a")); limb(c, 3.4, -3, 3.4, 3, 1.4, k("#8a8e98")); circ(c, -2.8, 0, 1.1, k(d.t));
      poly(c, [4, -1.8, 20, -1.2, 23, 0, 20, 1.2, 4, 1.8], k("#c8c0b8")); limb(c, 5, 0, 19, 0, 0.6, k("#8a8480"));
      c.restore();
      ell(c, h[0], h[1], 1.7, 1.5, k("#7a7e88"));
    },
    /* ---------- Golem: Runenwächter, Wächter der Schmiede ---------- */
    golem(c, e, d, k, t, mv, ph, ak) {
      const l1 = mv ? Math.sin(ph * 0.7) * 2.5 : 0;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const slam = Q.kind === "slam";
      const beam = Q.kind === "beam";
      const bob = mv ? Math.abs(Math.sin(ph * 0.7)) * 0.8 : Math.sin(t * 1.4) * 0.3;
      const hy = -9 + cr * (slam ? 2 : 0.6);
      const rune = (a) => flashOf(k) ? "#fff" : "rgba(255," + (150 + 60 * a | 0) + ",60," + (0.6 + 0.4 * a).toFixed(2) + ")";
      const pul = 0.5 + 0.5 * Math.sin(t * 3) + (beam ? charge() : 0);
      if (e.dead) { golemCrumble(c, k, Q.deadT, d); return; }
      const riss = (p, w) => { c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.strokeStyle = k("#120a08"); c.lineWidth = (w || 0.8) + 0.9; c.stroke(); c.strokeStyle = rune(pul); c.lineWidth = w || 0.8; c.stroke(); };
      /* Beine: getürmte Felsen */
      for (const [x, s2, col] of [[-4.2, -1, "#33343c"], [4.2, 1, "#45464e"]]) {
        const fx = x + l1 * s2 + (Q.ph === "act" && slam ? s2 * 1.5 : 0), mx = (x + fx) / 2 + s2 * 0.6;
        poly(c, [x - 3.4, hy - 1, x + 3, hy - 1.4, mx + 3.6, hy + 3.4, mx + 1.4, hy + 5.2, mx - 3, hy + 4.4], k(col));
        poly(c, [mx - 2.8, hy + 3.8, mx + 2.6, hy + 3.4, fx + 4.2, -2.4, fx + 4.6, 0, fx - 4, 0, fx - 3.8, -2.6], k(shade(col, 0.85)));
        limb(c, fx + 1, -1.8, fx + 1.4, 0, 0.5, k("#1c1c22")); limb(c, fx + 2.8, -1.7, fx + 3.2, 0, 0.5, k("#1c1c22"));
      }
      /* Rumpf: Buckel aus Platten, vorn überhängend; die Glut bricht aus einem Spalt über dem Herzen */
      const ty = -bob + cr * (slam ? 2 : 0.5);
      poly(c, [-6.6, hy + 0.6 + ty, 5.8, hy + 0.8 + ty, 8.2, hy - 4 + ty, 10.4, -18 + ty, 8.6, -23.4 + ty, 2.4, -26.6 + ty, -4.4, -26 + ty, -10, -22.4 + ty, -11, -17 + ty, -8.4, hy - 4 + ty], k(d.c));
      poly(c, [-10, -22.4 + ty, -4.4, -26 + ty, -3, -21 + ty, -5.6, -15 + ty, -10.8, -16.4 + ty], k(shade(d.c, 0.82)));
      poly(c, [-3, -21 + ty, 2.4, -26.6 + ty, 8.6, -23.4 + ty, 9.6, -19.4 + ty, 4, -17.6 + ty], k(shade(d.c, 1.2)));
      poly(c, [-5.6, -15 + ty, -1.4, -12.4 + ty, -2.4, hy - 0.4 + ty, -6.4, hy + ty, -8.2, hy - 4 + ty], k(shade(d.c, 0.9)));
      for (let i = 0; i < 4; i++) poly(c, [-9.4 + i * 3.4, -23.2 - i * 0.9 + ty + (i > 2 ? 1.6 : 0), -9.6 + i * 3.6, -27.4 - (i % 2) * 1.6 + ty, -6.8 + i * 3.4, -24.4 - i * 0.6 + ty + (i > 2 ? 1.4 : 0)], k(shade(d.c, 0.9))); /* Felszacken auf dem Rücken */
      riss([1.6, -19.6 + ty, 0.2, -16.6 + ty, 2, -14.6 + ty, 0.6, -11.4 + ty, 2, -9.4 + ty], 1.5); riss([0.2, -16.6 + ty, -3.4, -17.4 + ty, -6, -19.6 + ty]); riss([2, -14.6 + ty, 5.4, -14 + ty, 7.4, -16 + ty]); riss([0.6, -11.4 + ty, -2.6, -10 + ty]);
      glow(c, 1.4, -15 + ty, 9 + (beam ? charge() * 8 : 0), "rgba(255,160,50,.5)");
      if (beam && Q.ph === "act") glow(c, 6, -15 + ty, 14, "rgba(255,200,90,.8)");
      /* Arme: schwere Steinfäuste; Stampfen = beide über den Kopf, dann nieder */
      let aF, aB;
      if (slam) { aF = swing(1.4, -1.7, 1.2) + shake(0.08); aB = aF + 0.15; }
      else if (beam) { aF = swing(1.4, 0.2, 0.0); aB = swing(1.6, -0.2, 0.2); }
      else { aF = swing(1.4, -1.6, 0.5); aB = 1.6 + Math.sin(t * 1.4) * 0.05; }
      for (const [sx, a, col, col2] of [[-8.6, aB, "#33343c", "#45464e"], [8.6, aF, "#45464e", "#565760"]]) {
        const syy = -21 + ty;
        const ex = sx + Math.cos(a) * 6, ey = syy + Math.sin(a) * 6;
        const hx = ex + Math.cos(a - 0.3) * 6, hy2 = ey + Math.sin(a - 0.3) * 6;
        const w1 = Math.atan2(ey - syy, ex - sx), w2 = Math.atan2(hy2 - ey, hx - ex);
        c.save(); c.translate((sx + ex) / 2, (syy + ey) / 2); c.rotate(w1); poly(c, [-3.6, -2.2, 0, -2.7, 3.8, -1.9, 3.4, 2, -0.6, 2.6, -3.8, 1.8], k(col)); c.restore();
        c.save(); c.translate((ex + hx) / 2, (ey + hy2) / 2); c.rotate(w2); poly(c, [-3.6, -2, 0.4, -3.2, 4, -2.8, 3.8, 2.8, 0, 3.2, -3.4, 1.8], k(shade(col, 1.08))); if (sx > 0) riss([-2, 0.6, 0.4, -0.6, 2.6, 0.8], 0.6);
        c.translate(5.2, 0); poly(c, [-2.4, -3.4, 1.4, -4, 4, -2.4, 4.4, 1.6, 2.4, 3.8, -2.2, 3.4], k(col2)); for (let i = 0; i < 3; i++) limb(c, 1.6, -2 + i * 2, 4, -1.9 + i * 1.8, 0.5, k(shade(col, 0.6))); c.restore();
      }
      poly(c, [5.6, -21 + ty, 6.4, -24.6 + ty, 10, -25.4 + ty, 12.6, -22.6 + ty, 12, -19.4 + ty, 8, -18.6 + ty], k(shade(d.c, 1.1)));
      /* Kopf: tief zwischen den Schultern, Brauenplatte, Glutaugen, Kiefer aus Fels */
      c.save(); c.translate(5.4, -23 + ty); c.rotate(-Q.hurt * 0.2 + (Q.ph === "pre" ? -0.12 : 0));
      const mo = Q.ph ? charge() * 1.4 : 0;
      poly(c, [-2.4, 1.4 + mo, 3.8, 1.2 + mo, 4.2, 2.8 + mo, 1.6, 4.4 + mo, -2, 3.6 + mo], k(shade(d.c, 0.8)));
      if (mo > 0.1) { poly(c, [-1.6, 1, 3.8, 0.8, 3.6, 1.6 + mo, -1.4, 1.8 + mo], k("#1c0a06")); glow(c, 2, 1.4, 3.4, "rgba(255,140,50,.7)"); }
      poly(c, [-4.4, 1.2, -4.8, -3, -2, -5.4, 2.6, -5, 4.6, -2.6, 4.8, 0.4, 2.8, 1.7, -1.6, 1.8], k(d.c));
      poly(c, [0, -1.9, 4.8, -1.2, 4.4, 0.1, 0.6, -0.1], k("#120a08"));
      poly(c, [0.9, -1.5, 2.3, -1, 1, -0.4], k(d.t)); poly(c, [3, -1, 4.3, -0.9, 3.2, -0.3], k(d.t)); glow(c, 2.4, -0.9, 4.4 + (Q.ph ? 3 : 0), "rgba(255,170,60,.85)");
      poly(c, [-0.8, -2.2, 1, -3.8, 4.6, -3, 5.4, -1.2, 2.6, -1.9], k(shade(d.c, 1.16)));
      c.restore();
    },
    stirge(c, e, d, k, t, mv, ph, ak) {
      const dive = Q.kind === "dive" && (Q.ph === "act" || Q.ph === "pre");
      const fl = dive && Q.ph === "act" ? -3 : Math.sin(t * 30) * 5;
      if (dive) c.rotate(Q.ph === "act" ? 0.5 : -0.3 * eo(Q.pre));
      hautfluegel(c, -0.6, -6.6, -4.4, -12.4 + fl, [-9.6, -13 + fl * 1.1, -11.4, -8.6 + fl * 0.7, -7.6, -5.4 + fl * 0.3], -3.4, -4.6, k(shade(d.c, 0.75)), k("#2e1414"));
      /* Beine: dünn, geknickt, Haken am Ende */
      for (let i = 0; i < 4; i++) { const x = -1.8 + i * 1.3, w = Math.sin(t * 6 + i) * 0.6, z = dive ? 2 : 0; limb(c, x, -4, x + 1.4 + z * 0.5, -2 + w * 0.4, 0.5, k("#3a2020")); limb(c, x + 1.4 + z * 0.5, -2 + w * 0.4, x + 0.2 + z, 0.8 + w, 0.4, k("#3a2020")); }
      glatt(c, [1.4, -6.6, -1.4, -7.6, -5, -6.4, -7.6, -3.4, -7.6, -1.8, -5, -1.6, -1.8, -2.6, 1, -4], k(d.c)); /* praller Hinterleib */
      glatt(c, [-2.4, -4.6, -5, -4.4, -6.8, -2.6, -4.8, -2.2, -2.4, -3.2], k(d.t)); for (let i = 0; i < 3; i++) limb(c, -2 - i * 1.6, -6.6 + i * 0.7, -2.4 - i * 1.5, -2.8 + i * 0.4, 0.4, k(shade(d.c, 0.6)));
      for (let i = 0; i < 4; i++) limb(c, -0.6 + i * 0.8, -7.2, -1.2 + i * 0.9, -8.6, 0.35, k(shade(d.c, 0.6)));
      const pr = dive ? 9 : 6 + (Q.ph === "pre" ? Q.pre * 2 : 0);
      poly(c, [3.4, -6.2, 3.8 + pr, -4.5 + (dive ? 0.6 : 0), 3.4, -4.6], k("#d8b090")); limb(c, 3.6 + pr * 0.6, -4.9, 3.8 + pr, -4.5 + (dive ? 0.6 : 0), 0.5, k("#8a1a1a"));
      glatt(c, [0.8, -7.4, 2.8, -8, 4.6, -6.6, 4.4, -5, 2.4, -4.2, 0.6, -5], k(d.c));
      circ(c, 3, -6.6, 1.15, k("#c8200e")); circ(c, 3.2, -6.9, 0.35, k("#ffd8a0")); if (!flashOf(k)) glow(c, 3, -6.6, 2.4, "rgba(255,70,40,.55)");
      hautfluegel(c, 0.6, -6.8, 4.4, -13 - fl, [10.4, -13.6 - fl * 1.1, 11, -9 - fl * 0.7, 6.4, -5.8 - fl * 0.3], -1.6, -5, k(d.c), k("#2e1414"));
    },
    harpy(c, e, d, k, t, mv, ph, ak) {
      const dive = Q.kind === "dive";
      const shoot = Q.kind === "shoot";
      const fl = shoot && Q.ph === "act" ? 8 : dive && Q.ph === "act" ? -6 : Math.sin(t * 9) * 6;
      const tilt = dive ? (Q.ph === "act" ? 0.5 : Q.ph === "pre" ? -0.35 * eo(Q.pre) : 0) : 0;
      c.rotate(tilt);
      /* hinterer Flügel */
      federfluegel(c, -0.6, -12.4, -7, -18.6 + fl * 0.8, -15.6, -14 + fl * 1.3, -2.6, -8, k(shade(d.c, 0.9)), k(shade(d.c, 0.6)));
      /* Vogelbeine mit Krallen (strecken sich beim Sturz nach vorn) */
      const talon = dive && Q.ph === "act" ? 1 : 0;
      for (const [x, col] of [[-1, shade("#a08060")], [1, "#a08060"]]) {
        const tx = x + talon * 4, ty2 = 1 - talon * 2;
        limb(c, x, -4, tx, ty2, 1.2, k(col)); for (let i = -1; i <= 1; i++) limb(c, tx, ty2, tx + 1.4, ty2 + 0.6 + i * 0.6, 0.5, k("#2a2018"));
      }
      /* Leib mit Federkleid */
      ell(c, 0, -8, 3.6, 5, k(d.c));
      for (let i = 0; i < 3; i++) poly(c, [-2.6, -6 + i * 2, 0, -4 + i * 2, 2.6, -6 + i * 2], k(shade(d.c, 1.2)));
      ell(c, 0.8, -10.6, 2.6, 2.6, k(d.skin));
      /* vorderer Flügel (Arm) */
      federfluegel(c, 1, -12.4, 7.6, -19 - fl * 0.8, 15.4, -14.6 - fl * 1.3, 2.4, -8, k(d.t), k(shade(d.t, 0.62)));
      /* Kopf mit wildem Haar */
      c.save(); c.translate(1, -14.4); c.rotate(-Q.hurt * 0.4 + (Q.ph === "pre" ? -0.15 : 0));
      const hair = Math.sin(t * 5) * 0.8 + Q.sw * 2; /* W100: Haar */
      poly(c, [-2.6, -1.6, -7 + hair, -3, -8 + hair, 0, -6 + hair, 2.4, -3, 2, -1, -3.2], k("#3a2a20"));
      glatt(c, [-2.6, -1.2, -1, -3, 1.6, -2.8, 2.8, -1.2, 3.8, 0.4, 2.8, 0.9, 2.6, 2.4, 1.2, 3.2, -0.6, 2, -2.2, 1], k(d.skin));
      poly(c, [-3, 0.2, -3, -2.6, -0.8, -4.2, 2, -3.8, 3, -2, 1.2, -2.6, 0, -1.8, -1, -2, -1.8, 0.8], k("#2e2018")); for (let i = 0; i < 3; i++) limb(c, -1.4 + i * 1.4, -3.6, -3 + i * 1.6 + hair * 0.3, -5.4, 0.6, k("#2e2018"));
      const mo = Q.ph ? 1.4 : 0.5; poly(c, [1.2, 1.1, 3, 0.9, 2.6, 1.6 + mo, 1.2, 1.7 + mo], k("#3a0c0c")); for (let i = 0; i < 2; i++) limb(c, 1.6 + i * 0.8, 1, 1.7 + i * 0.8, 1.8, 0.35, k("#f0e8d0"));
      poly(c, [0.9, -1.2, 2.7, -0.4, 1.2, 0], k("#ff3a2a")); limb(c, 0.4, -1.7, 2.9, -0.7, 0.5, k("#2e2018")); if (!flashOf(k)) glow(c, 1.7, -0.5, 2.2, "rgba(255,60,40,.55)");
      c.restore();
    },
    mane(c, e, d, k, t, mv, ph, ak) {
      const b = mv ? Math.abs(Math.sin(ph)) : Math.sin(t * 3) * 0.3;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      legs(c, k, { hy: -4.6 + cr, len: 5, mv, ph, stride: 2.4, lift: 1.6, w: 2, colB: shade(d.c), colF: d.c, footB: "#2a1418", footF: "#3a1a20", toe: 2, bend: -1 });
      /* gebückter Leib mit Wirbelhöckern */
      glatt(c, [-5, -6 - b + cr, -4.4, -10 - b + cr, -1.6, -12 - b + cr, 2, -10.6 - b + cr, 4.2, -7.4 - b + cr, 3.4, -4 - b + cr, 0, -3.2 - b + cr, -3.6, -3.6 - b + cr], k(d.c));
      glatt(c, [0.4, -9 - b + cr, 3.4, -7 - b + cr, 2.8, -4.4 - b + cr, 0.2, -3.8 - b + cr, -1.2, -6 - b + cr], k(shade(d.c, 1.2)));
      for (let i = 0; i < 3; i++) limb(c, 0.2, -7.4 + i * 1.2 - b + cr, 2.8, -7 + i * 1.1 - b + cr, 0.35, k(shade(d.c, 0.7)));
      for (let i = 0; i < 5; i++) poly(c, [-5 + i * 1.5, -8.4 - i * 0.8 - b + cr, -6 + i * 1.5, -11 - i * 0.7 - b + cr, -3.6 + i * 1.5, -9.4 - i * 0.6 - b + cr], k(shade(d.c, 0.6)));
      /* Kopf: großes Maul */
      const op = Q.ph === "pre" ? 0.5 + Math.sin(Q.time * 20) * 0.2 : Q.ph === "act" ? 1 : 0.15;
      c.save(); c.translate(2, -11 - b + cr); c.rotate(-Q.hurt * 0.4);
      poly(c, [-0.8, 0.2, 4.2, 0, 3.8, 1.6 + op * 2.2, 0, 2 + op * 1.4], k("#22060c"));
      glatt(c, [-2.6, 0.8, 0.4, 1.7 + op * 1.6, 3.9, 1.3 + op * 2.2, 3.8, 2.3 + op * 2.2, 1.4, 3.2 + op * 1.8, -1.8, 2.6 + op * 0.6], k(shade(d.c, 0.85))); for (let i = 0; i < 4; i++) limb(c, 0.8 + i * 0.85, 1.7 + op * 1.9, 1 + i * 0.85, 0.8 + op * 1.5, 0.45, k("#f0e0d0"));
      glatt(c, [-3.4, 0, -2.8, -2.6, 0, -3.4, 2.6, -2.6, 4, -1, 4.4, 0.3, 2.6, 0.6, 0.4, 0.5, -1.4, 1.4], k(d.c)); for (let i = 0; i < 5; i++) limb(c, 0.2 + i * 0.9, 0.5, 0.4 + i * 0.9, 1.3 + (i % 2) * 0.5, 0.45, k("#f0e0d0"));
      glatt(c, [-1.6, -2.4, -1.6, -2.4, -3.4, -4.4, -3, -6.8, -3, -6.8, -1.8, -4.8, 0, -3], k("#2e1418")); glatt(c, [1, -2.8, 1, -2.8, 1.4, -5, 3.4, -6, 3.4, -6, 2.8, -4.2, 2.6, -2.4], k("#2e1418"));
      poly(c, [1.1, -1.9, 3, -1, 1.4, -0.5], k(d.t)); poly(c, [-1.2, -1.8, 0.2, -1.2, -0.8, -0.6], k(d.t));
      if (!flashOf(k)) glow(c, 1.6, -0.9, 3, "rgba(255,140,90,.6)");
      c.restore();
      /* Krallenarme */
      const a = swing(0.7, -2, 0.6) + (Q.kind === "hit" && Q.alt ? 0.6 : 0);
      for (const [sx, off, col] of [[-1.2, 0.35, shade(d.c)], [1.4, 0, d.c]]) {
        const h = hand(sx, -9 - b + cr, a + off, 5.4);
        const r = arm(c, k, sx, -9 - b + cr, h[0], h[1], 3, 3, 1.4, col);
        for (let i = -1; i <= 1; i++) limb(c, r[0], r[1], r[0] + Math.cos(a + off + i * 0.4) * 2.2, r[1] + Math.sin(a + off + i * 0.4) * 2.2, 0.5, k("#e8d8c8"));
      }
    },
    kuotoa(c, e, d, k, t, mv, ph, ak) {
      const bob = mv ? Math.abs(Math.sin(ph)) : Math.sin(t * 2) * 0.4;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const hy = -9 + cr * 0.8;
      legs(c, k, { hy, len: 9.2, mv, ph, stride: 3, lift: 1.6, w: 2.4, colB: shade(d.c), colF: d.c, footB: shade(d.c, 0.8), footF: "#3a7a6a", toe: 3, bend: 1 });
      /* Rückenflosse */
      const fin = Math.sin(t * 3) * 0.6;
      poly(c, [-3.6, -20 - bob, -6.6 + fin, -17 - bob, -6 + fin, -12 - bob, -4, -10 - bob], k(d.t === "#e5b454" ? "#c08a3a" : d.t));
      for (let i = 0; i < 3; i++) limb(c, -4, -18 + i * 3 - bob, -6 + fin, -16.6 + i * 2 - bob, 0.4, k(shade(d.c)));
      /* Rumpf mit Schuppen */
      ell(c, 0, -13.4 - bob + cr * 0.6, 5, 6, k(d.c));
      ell(c, 1.2, -12.4 - bob + cr * 0.6, 3, 4.2, k("#5a9a86"));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.strokeStyle = k(shade(d.c, 0.75)); c.lineWidth = 0.4; c.beginPath(); c.arc(-2.6 + j * 2.2, -16 + i * 2 - bob + cr * 0.6, 1, 0.2, PI - 0.2); c.stroke(); }
      if (d.staff) { /* Priestergewand: Fischnetzschärpe mit Muscheln */ limb(c, -4, -18 - bob, 4, -9 - bob, 1, k("#c8b890")); for (let i = 0; i < 3; i++) circ(c, -2.6 + i * 2.6, -16 + i * 2.6 - bob, 0.8, k("#f0e0d0")); }
      /* Kopf: Fischkopf mit Glubschaugen */
      const hY = -21 - bob + cr * 0.8;
      c.save(); c.translate(1.6, hY); c.rotate(-Q.hurt * 0.35 + (Q.ph === "pre" ? -0.1 : 0));
      const gape = Q.ph ? 0.6 + charge() * 1.6 : 0.4 + Math.sin(t * 2.4) * 0.3;
      for (let i = 0; i < 4; i++) limb(c, -3.4 + i * 1.5, -2.2 - (i % 3) * 0.4, -5 + i * 1.7, -5.4 - (i === 1 || i === 2 ? 1 : 0), 0.55, k(shade(d.t, 0.7)));
      poly(c, [-3.8, -1.6, -5, -5.2, -3, -4, -3, -6.6, -1.2, -4.4, -0.4, -6.4, 0.6, -3.6, 2, -4.8, 2, -2.6], k(d.t));
      poly(c, [0.6, 0.8, 5.4, 0.2, 5, 1.8 + gape, 1.4, 2.6 + gape], k("#240810"));
      glatt(c, [-2, 1.4, 1, 1.9 + gape * 0.7, 5, 1.5 + gape, 5.3, 2.4 + gape, 3, 3.6 + gape, -0.6, 3.4 + gape * 0.5, -2.8, 2.6], k(shade(d.c, 1.12)));
      for (let i = 0; i < 4; i++) limb(c, 2 + i * 0.95, 1.9 + gape, 2.2 + i * 0.95, 0.5 + gape * 0.7, 0.35, k("#e8e8d0"));
      glatt(c, [-4.4, 0.6, -3.8, -2.4, -1, -3.8, 2, -3.2, 4.4, -1.4, 5.8, 0.2, 5.2, 0.9, 2, 0.9, 0, 1.8, -2.6, 2.6], k(d.c));
      for (let i = 0; i < 5; i++) limb(c, 1.8 + i * 0.85, 0.7, 2 + i * 0.85, 1.7 + gape * 0.4 + (i % 2) * 0.5, 0.35, k("#e8e8d0"));
      circ(c, 1.7, -1.4, 1.5, k(shade(d.c, 0.6))); circ(c, 1.8, -1.4, 1.1, k("#dfe08a")); limb(c, 1.9, -2.2, 1.9, -0.6, 0.45, k("#0c0c08")); limb(c, 0.2, -2.8, 3.2, -2, 0.7, k(shade(d.c, 0.75))); if (!flashOf(k)) glow(c, 1.8, -1.4, 2.4, "rgba(225,230,130,.45)");
      for (let i = 0; i < 3; i++) limb(c, -2.4 + i * 0.9, 0, -3 + i * 0.9, 2.2, 0.45, k(shade(d.c, 0.6)));
      if (d.crown) { poly(c, [-2.6, -3, -2, -7.4, -0.6, -4.6, 0.8, -8.4, 2.2, -4.4, 3.6, -7, 3.8, -3], k("#e8e0c0")); circ(c, 0.8, -5, 0.7, k("#c03a5a")); if (!flashOf(k)) glow(c, 0.8, -6, 6, "rgba(255,210,120,.4)"); }
      c.restore();
      limb(c, 4.4, -19.4 - bob, 7, -18.4 - bob + Math.sin(t * 3) * 0.6, 0.6, k("#f0e0d0"));
      /* Arme mit Schwimmhäuten und Waffe */
      const sx = 2, sy = -16.6 - bob + cr * 0.6;
      let a, wr;
      if (d.staff) { const cast = Q.ph && Q.kind !== "hit"; a = cast ? swing(0.6, -1.4, -0.5) : 0.6; wr = cast ? swing(-1.4, -1.6, -0.9) : -1.4; }
      else if (d.spear) { a = swing(0.4, -2.4, -0.1); wr = swing(-0.3, -0.5, -0.05); }
      else { a = Q.kind === "web" ? swing(0.5, -2.2, 0) : swing(0.5, 0.2, 0.05); wr = a * 0.3; }
      const r = Q.ph === "act" && !d.staff ? 7.6 : 6;
      const h = hand(sx, sy, a, r);
      arm(c, k, sx - 3, sy + 0.6, d.staff && Q.ph ? sx + 2 : sx - 3.4, d.staff && Q.ph ? sy - 4 : sy + 6, 4, 3.6, 1.6, shade(d.c));
      const f = arm(c, k, sx, sy, h[0], h[1], 4, 3.6, 1.8, d.c);
      c.save(); c.translate(f[0], f[1]); c.rotate(wr);
      if (d.staff) { limb(c, -10, 0, 18, 0, 1.4, k("#6a4a30")); c.strokeStyle = k("#e5b454"); c.lineWidth = 1.1; c.beginPath(); c.arc(21, 0, 3.4, PI * 0.7, PI * 1.3, true); c.stroke(); limb(c, 18, -2, 23, -3.6, 0.8, k("#e5b454")); limb(c, 18, 2, 23, 3.6, 0.8, k("#e5b454")); const g = 0.6 + charge() * 0.6; glow(c, 21, 0, 6 + g * 5, "rgba(255,230,140,.7)"); if (Q.ph === "act") { for (let i = 0; i < 2; i++) line(c, [21, 0, 24, -2 + i * 4, 26, 0 + i * 2, 29, -1 + i * 3], 0.6, "#fff4c0"); } }
      else if (Q.kind === "web" && Q.ph) { ell(c, 1, -0.6, 2, 1.6, k("#d8d0dc")); }
      else { limb(c, -10, 0, 22, 0, 1.3, k("#6a4a30")); poly(c, [22, -3, 28, -4.4, 26, 0, 28, 4.4, 22, 3], k("#d8706a")); poly(c, [22, -3, 28, -4.4, 26, 0], k("#f0a090")); }
      c.restore();
      poly(c, [f[0] - 0.8, f[1] - 1, f[0] + 1.8, f[1], f[0] - 0.4, f[1] + 1.4], k("#3a7a6a"));
    },
    ray(c, e, d, k, t, mv, ph, ak) {
      const fl = Math.sin(t * 6) * 4 + (Q.kind === "dive" && Q.ph === "act" ? -3 : 0);
      c.save(); c.globalAlpha *= 0.95;
      glow(c, 0, -5, 14, "rgba(220,220,200,.25)");
      /* Schwanz mit Stachel */
      c.strokeStyle = k(d.t); c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(-8, -5); c.quadraticCurveTo(-15, -4 + Math.sin(t * 5) * 3, -22, -5 + Math.sin(t * 5 + 1) * 3); zug(c);
      poly(c, [-21, -6 + Math.sin(t * 5 + 1) * 3, -24, -5 + Math.sin(t * 5 + 1) * 3, -21, -4 + Math.sin(t * 5 + 1) * 3], k("#e8e0d0"));
      /* Leib mit Flügelsaum (wellt sich) */
      c.fillStyle = k(d.c); c.beginPath(); c.moveTo(10, -5);
      c.quadraticCurveTo(6, -9 - fl, 2, -11 - fl); c.quadraticCurveTo(-4, -9 - fl * 0.6, -10, -6); c.lineTo(-10, -4);
      c.quadraticCurveTo(-4, -1 + fl * 0.6, 2, 1 + fl); c.quadraticCurveTo(6, -1 + fl, 10, -5); flaeche(c, -11, 1);
      glatt(c, [-9, -5, -4, -7, 2, -7.4, 6, -6.4, 8.6, -5, 6, -3.4, 0, -2.8, -5, -3.6], k(d.t));
      for (let i = 0; i < 5; i++) poly(c, [-7.4 + i * 2.6, -6.2 - i * 0.2, -8.2 + i * 2.6, -8.4 - (i % 2) * 0.8, -5.8 + i * 2.6, -6.4 - i * 0.2], k(shade(d.t, 0.8))); /* Dornen auf dem Rücken */
      for (let i = 0; i < 3; i++) limb(c, 0.4 + i * 1.3, -3.9, 1 + i * 1.3, -2.9, 0.5, k("#4a3a3a")); /* Kiemen */
      const mo = Q.ph ? 1.4 : 0.4; poly(c, [6, -3.6, 10, -4.6, 9, -3 + mo, 6.6, -2.6 + mo], k("#2a0c10")); for (let i = 0; i < 4; i++) limb(c, 6.8 + i * 0.8, -3.8 - i * 0.2, 7 + i * 0.8, -2.7 - i * 0.2, 0.35, k("#f0f0e0"));
      glatt(c, [8.4, -6.2, 8.4, -6.2, 10.6, -7.8, 12.6, -7.4, 12.6, -7.4, 11, -5.8, 9.4, -5], k(d.t));
      circ(c, 6.2, -6.4, 0.9, k("#1a0c0c")); circ(c, 6.4, -6.5, 0.5, k("#ff9a6a")); if (!flashOf(k)) glow(c, 6.4, -6.5, 2.4, "rgba(255,140,90,.55)");
      c.restore();
    },
    crab(c, e, d, k, t, mv, ph, ak) {
      const b = mv ? Math.sin(ph * 2) : 0;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      /* Beine: je Seite drei, trippeln */
      for (let i = 0; i < 3; i++) {
        const o = Math.sin(ph * 2 + i * 2) * (mv ? 1.4 : 0);
        for (const s of [-1, 1]) { const x0 = s * (2 + i * 1.6), kx = s * (6 + i * 2) + o, ky = -7.6 + Math.abs(o) * 0.3, fx = s * (7.6 + i * 2) + o * 0.6; limb(c, x0, -5, kx, ky, 1.2, k(s < 0 ? shade(d.c) : d.c)); limb(c, kx, ky, fx, 0, 1, k(s < 0 ? shade(d.c) : d.c)); }
      }
      /* Panzer */
      for (let i = 0; i < 7; i++) { const a = PI * (1.06 + i * 0.147), y0 = -6 + cr * 0.6; poly(c, [Math.cos(a - 0.12) * 8.4, y0 + Math.sin(a - 0.12) * 4.4, Math.cos(a) * 10.4, y0 + Math.sin(a) * 6.6, Math.cos(a + 0.12) * 8.4, y0 + Math.sin(a + 0.12) * 4.4], k(shade(d.c, 0.75))); }
      glatt(c, [-9.6, -6 + cr * 0.6, -7, -9.6 + cr * 0.6, -1, -11.2 + cr * 0.6, 5.6, -10.2 + cr * 0.6, 9.4, -6.8 + cr * 0.6, 7.4, -3 + cr * 0.6, 1, -1.8 + cr * 0.6, -6.6, -2.6 + cr * 0.6], k(d.c));
      glatt(c, [-6.6, -7.4 + cr * 0.6, -3, -9.8 + cr * 0.6, 2, -9.8 + cr * 0.6, 6, -7.6 + cr * 0.6, 2.4, -6 + cr * 0.6, -3, -6 + cr * 0.6], k(d.t));
      for (let i = 0; i < 4; i++) { const w = Math.sin(t * 5 + i * 1.4) * 0.4; limb(c, 5 + i * 0.8, -4 + cr * 0.6, 5.2 + i * 0.8 + w, -2 + cr * 0.6, 0.7, k(shade(d.c, 0.65))); } /* Mundwerkzeuge */
      for (let i = 0; i < 4; i++) circ(c, -4 + i * 2.6, -9.2 + cr * 0.6 + Math.abs(i - 1.5) * 0.4, 0.6, k(shade(d.c)));
      limb(c, -8, -4.6 + cr * 0.6, 8, -4.6 + cr * 0.6, 0.6, k(shade(d.c)));
      /* Stielaugen */
      const look = Math.sin(t * 1.2) * 0.4;
      for (const x of [2.6, 5]) { limb(c, x, -9 + cr * 0.6, x + look, -12.4, 0.8, k(d.c)); circ(c, x + look, -12.6, 1.1, k("#180a06")); circ(c, x + look + 0.35, -12.6, 0.55, k("#ffb84a")); if (!flashOf(k)) glow(c, x + look, -12.6, 2, "rgba(255,170,60,.5)"); }
      /* Scheren: öffnen sich beim Ausholen, schnappen im Angriff zu */
      const op = Q.ph === "pre" ? 0.3 + eo(Q.pre) * 0.7 : Q.ph === "act" ? 0.05 : 0.25 + Math.sin(t * 2) * 0.08;
      const ext = Q.ph === "act" ? 4 : Q.ph === "pre" ? -1.4 * eo(Q.pre) : 0;
      const claw = (x, y, sc, col) => {
        c.save(); c.translate(x + ext, y); c.scale(sc, sc);
        limb(c, -4, 2, 0, 0, 1.6, k(col));
        c.save(); c.rotate(-op * 0.6); glatt(c, [-0.6, 0.4, -0.4, -2.4, 2.6, -4.6, 6, -4.2, 9.4, -1, 9.4, -1, 6.4, -1.4, 4, -0.6, 1.4, 0.6], k(col)); for (let i = 0; i < 3; i++) poly(c, [3.4 + i * 1.6, -0.7 - i * 0.2, 4 + i * 1.6, 0.5 - i * 0.2, 4.8 + i * 1.6, -1 - i * 0.1], k("#f0dcc0")); c.restore();
        c.save(); c.rotate(op * 0.4); poly(c, [0, 0.4, 6, 1, 6.6, 1.8, 1, 1.8], k(shade(col))); c.restore();
        c.restore();
      };
      claw(8.6, -9.4 + cr, 1, d.c);
      claw(5.4, -6 + cr, 0.75, shade(d.c));
    },
    spider(c, e, d, k, t, mv, ph, ak) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const lunge = Q.ph === "act" ? 1 - Q.act * 0.5 : 0;
      const by = -6.6 + cr * 1.6 - lunge * 1.4 + (mv ? Math.sin(ph * 3) * 0.3 : Math.sin(t * 2) * 0.2);
      /* acht Beine mit Knie, abwechselnde Gangart */
      const legsSide = (front) => {
        for (let i = 0; i < 4; i++) {
          const o = mv ? Math.sin(ph * 1.6 + i * 1.6 + (front ? PI : 0)) : Math.sin(t * 1.5 + i) * 0.15;
          const dir = i < 2 ? 1 : -1;
          const rx = (i < 2 ? 1 + i * 1.4 : -1 - (i - 2) * 1.4);
          const fx = rx + dir * (5 + (i % 2 ? 3 : 1.6)) + o * 1.6 + (Q.ph === "pre" && i < 2 ? -1.4 * cr : 0) + (front ? 0.6 : -0.6);
          const fy = mv ? -Math.max(0, Math.cos(ph * 1.6 + i * 1.6 + (front ? PI : 0))) * 1.6 : 0;
          const kx = (rx + fx) / 2 + dir * 1.2, ky = by - 4.4 - (i % 2) * 0.8 + (front ? 0 : -0.5);
          const col = k(front ? d.t : shade(d.t, 0.75));
          limb(c, rx, by, kx, ky, 1.5, col); poly(c, [kx - 0.7, ky, kx + 0.7, ky - 0.3, lp(kx, fx, 0.5) + 0.5, lp(ky, fy, 0.5), fx, fy, lp(kx, fx, 0.5) - 0.5, lp(ky, fy, 0.5)], col);
          circ(c, kx, ky, 0.75, col); if (front) { limb(c, kx, ky, kx + dir * 0.4, ky - 1.5, 0.35, col); limb(c, lp(kx, fx, 0.4), lp(ky, fy, 0.4), lp(kx, fx, 0.4) + dir * 1.3, lp(ky, fy, 0.4) - 0.5, 0.3, col); }
        }
      };
      legsSide(false);
      /* Hinterleib mit Zeichnung */
      for (let i = 0; i < 9; i++) { const a = PI * (0.95 + i * 0.115), x = -5 + Math.cos(a) * 6.6, y = by - 0.8 + Math.sin(a) * 5; poly(c, [x - Math.sin(a) * 0.6, y + Math.cos(a) * 0.6, x + Math.cos(a - 0.35) * 2.2, y + Math.sin(a - 0.35) * 2.2, x + Math.sin(a) * 0.6, y - Math.cos(a) * 0.6], k(shade(d.c, 0.7))); } /* Borsten */
      glatt(c, [-11.6, by - 0.4, -10.4, by - 4.2, -6.6, by - 6.2, -2.6, by - 5, -0.6, by - 1.4, -2, by + 2.2, -6, by + 3.8, -10, by + 2.6], k(d.c));
      glatt(c, [-7.8, by - 3, -5.4, by - 4.2, -3.2, by - 2.8, -3.4, by - 0.8, -4.4, by - 0.2, -4.6, by + 1, -6.2, by + 1.2, -6.6, by - 0.2, -7.8, by - 1], k("#a8885a")); /* Zeichnung: ein Schädel */
      circ(c, -6.4, by - 1.9, 0.75, k(shade(d.c, 0.5))); circ(c, -4.4, by - 1.9, 0.75, k(shade(d.c, 0.5))); limb(c, -5.8, by + 0.2, -5.8, by + 1, 0.35, k(shade(d.c, 0.5))); limb(c, -5, by + 0.1, -5, by + 0.9, 0.35, k(shade(d.c, 0.5)));
      /* Kopfbruststück */
      glatt(c, [-1, by - 0.4, 0.8, by - 2.8, 3.8, by - 2.8, 6, by - 0.8, 6, by + 1.2, 4, by + 2.8, 0.8, by + 2.6], k(d.c));
      legsSide(true);
      /* Augen-Häufchen */
      for (let i = 0; i < 4; i++) circ(c, 3.6 + (i % 2) * 1.4, by - 1.4 + Math.floor(i / 2) * 1.3, i < 2 ? 0.8 : 0.5, k("#ff3030"));
      if (!flashOf(k)) glow(c, 4.4, by - 0.8, 2.4, "rgba(255,50,40,.55)");
      /* Kieferklauen: zucken, öffnen sich beim Angriff */
      const op = Q.ph ? 0.4 + charge() * 0.5 : 0.15 + Math.sin(t * 6) * 0.08;
      c.save(); c.translate(5.4, by + 1.4); c.rotate(op); poly(c, [0, -0.6, 2.4, 0.4, 1.8, 2.2, 0.6, 0.8], k("#e8d8b0")); c.restore();
      c.save(); c.translate(5, by + 1.8); c.rotate(-op * 0.5); poly(c, [0, -0.4, 2, 1.2, 0.6, 2, -0.2, 0.6], k(shade("#e8d8b0"))); c.restore();
      /* Netz-Spinndrüse beim Netzschuss */
      if ((Q.kind === "web" || Q.kind === "shoot") && Q.ph === "pre") { circ(c, -9.6, by, 1 + cr, k("#e8e4ec")); }
    },
    ettercap(c, e, d, k, t, mv, ph, ak) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const bob = mv ? Math.abs(Math.sin(ph)) * 0.8 : Math.sin(t * 2) * 0.3;
      legs(c, k, { hy: -9 + cr, len: 9.4, mv, ph, stride: 3, lift: 1.8, w: 2, colB: shade(d.c), colF: d.c, footB: "#2a1e2a", footF: "#3a2a3a", toe: 2.4, bend: -1 });
      /* Hinterleib (Spinndrüsen) und gebückter Rumpf */
      ell(c, -3.6, -10.4 - bob + cr, 3.6, 4.4, k(shade(d.c, 1.15)));
      for (let i = 0; i < 3; i++) limb(c, -5.6, -12 + i * 1.6 - bob + cr, -7, -12.6 + i * 1.8 - bob + cr, 0.5, k(d.t));
      glatt(c, [-5, -13 - bob + cr, -4.4, -17.6 - bob + cr, -1, -19.4 - bob + cr, 3, -18.2 - bob + cr, 4.8, -14.6 - bob + cr, 3, -10.6 - bob + cr, 0, -8.4 - bob + cr, -3.4, -9.6 - bob + cr], k(d.c));
      glatt(c, [-0.6, -17 - bob + cr, 3, -16.4 - bob + cr, 3.4, -13.6 - bob + cr, 1.4, -10.2 - bob + cr, -0.6, -11.6 - bob + cr], k("#6a5a6a"));
      for (let i = 0; i < 3; i++) limb(c, -1, -16 + i * 2 - bob + cr, 2.4, -15.6 + i * 2 - bob + cr, 0.4, k("#3a2a3a"));
      /* Kopf: Spinnenaugen und Mandibeln */
      c.save(); c.translate(2.2, -21 - bob + cr); c.rotate(-Q.hurt * 0.4 + cr * 0.15);
      for (let i = 0; i < 5; i++) poly(c, [-3 + i * 1.1, -2.2 - (i % 3) * 0.4, -4.8 + i * 1.3, -5 - (i % 2) * 0.8, -1.6 + i * 1.1, -2.6 - (i % 3) * 0.3], k(shade(d.c, 0.7))); /* Borstenkamm */
      glatt(c, [-3.8, 0.6, -3.6, -2, -1, -3.7, 2, -3.2, 4.2, -1.6, 4.6, 0.6, 3.4, 2.2, 1, 3, -1.8, 2.6], k(d.c)); limb(c, -1.6, -1.8, -0.4, 1.8, 0.4, k(shade(d.c, 0.6)));
      for (let i = 0; i < 4; i++) circ(c, 1.4 + (i % 2) * 1.2, -1.4 + Math.floor(i / 2) * 1.1, i < 2 ? 0.7 : 0.5, k("#ff3030"));
      if (!flashOf(k)) glow(c, 2, -1, 2.6, "rgba(255,50,40,.5)");
      const op = Q.ph ? charge() * 0.6 : Math.sin(t * 5) * 0.12;
      c.save(); c.translate(2.6, 2); c.rotate(op); poly(c, [0, -0.6, 3, 0.8, 1.4, 1.8], k(d.t)); c.restore();
      c.save(); c.translate(1.6, 2.2); c.rotate(-op); poly(c, [0, 0, 2.4, 1.6, 0.4, 2], k(shade(d.t))); c.restore();
      c.restore();
      /* lange Arme mit Sichelklauen */
      const pull = Q.kind === "pull";
      const a = pull ? swing(0.7, -2.2, 0) : (Q.alt ? swing(0.6, 1.2, -1.3) : swing(0.6, -2.2, 0.7));
      for (const [sx, off, col] of [[-1.4, 0.4, shade(d.c)], [1.6, 0, d.c]]) {
        const h = hand(sx, -17 - bob + cr, a + off, Q.ph === "act" ? 8.4 : 7);
        const r = arm(c, k, sx, -17 - bob + cr, h[0], h[1], 4.2, 4.2, 1.5, col);
        c.save(); c.translate(r[0], r[1]); c.rotate(a + off + 1); poly(c, [0, -0.8, 4, -0.2, 5, 2, 0.4, 0.8], k(d.t)); c.restore();
      }
    },
    /* ---------- Geister: Schatten, Schmiedegeist, Wraith ---------- */
    wraith(c, e, d, k, t, mv, ph, ak) {
      const fire = d.t === "#ff8a2a";
      const gl = fire ? "rgba(255,120,40,.35)" : "rgba(140,90,255,.35)";
      c.save(); c.globalAlpha *= 0.88;
      const fl = Math.sin(t * 4) * 2;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      glow(c, 0, -14, 20 + cr * 6, gl);
      /* zerfetzte Robe, Saum flattert in Fetzen */
      c.fillStyle = k(d.c); c.beginPath(); c.moveTo(-5, -20); c.quadraticCurveTo(-8 - cr, -8, -6.4 + fl, 1);
      for (let i = 0; i <= 5; i++) { const x = lp(-6.4 + fl, 6 - fl, i / 5) + Q.sw * 3 * (1 - Math.abs(i - 2.5) / 5); /* W100: Saum */ c.lineTo(x, (i % 2 ? -2.4 : 2.4) + Math.sin(t * 6 + i * 1.3) * 1.2); }
      c.quadraticCurveTo(8 + cr, -8, 5, -20); c.closePath(); flaeche(c, -20, 2);
      c.fillStyle = k(shade(d.c, 0.6)); c.beginPath(); c.moveTo(-1, -19); c.quadraticCurveTo(-2.6, -9, -1.6 + fl * 0.5, -1); c.lineTo(0.2 + fl * 0.4, -3); c.quadraticCurveTo(-0.6, -10, 0.6, -19); c.fill();
      /* Glutfunken / Schattenschleier unter dem Saum */
      if (Math.random() < 0.2 && !e.dead) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * 10, y: e.y + e.h - 2, vx: 0, vy: fire ? -30 : 10, life: 0.6, size: 1.6, col: fire ? "#ff8a2a" : "#6a4aa0", kind: fire ? "glow" : "smoke", add: fire });
      /* Kapuze und Gesicht: Dunkelheit mit Augen */
      c.save(); c.translate(0.5, -22); c.rotate(-Q.hurt * 0.4 + (Q.ph === "pre" ? -0.2 * cr : Q.ph === "act" ? 0.15 : 0));
      glatt(c, [-4.6, 3.6, -5.4, -1, -4.6, -4.6, -6.6, -7.4, -6.6, -7.4, -1.6, -6.6, 2.4, -5.6, 5.2, -2.4, 5.2, 1.4, 4, 4.2, 0, 4.8], k(d.c));
      glatt(c, [-1.6, -1.6, 0.8, -3.6, 3.8, -2.6, 4.4, 0.8, 3, 3.6, 0.4, 3.8, -1.4, 1.4], k("#05030a"));
      poly(c, [1.6, -1, 3.9, -1.7, 3.3, 0 + cr * 0.5, 2.1, 0.1 + cr * 0.5], k(d.t)); poly(c, [-0.9, -1.6, 0.9, -1, 0.5, 0.1 + cr * 0.5, -0.4, 0 + cr * 0.5], k(d.t));
      glow(c, 1.6, -0.9, 4 + cr * 3, fire ? "rgba(255,140,40,.8)" : "rgba(170,120,255,.8)");
      if (Q.ph) poly(c, [0.4, 1.4, 1.6, 1.1, 3, 1.3, 2.6, 2.4 + charge() * 1.2, 1.7, 2 + charge() * 1.4, 0.8, 2.5 + charge()], k(d.t));
      c.restore();
      /* Klauenhände: greifen beim Ausholen weit aus */
      const aa = Q.kind === "shoot" || Q.kind === "dive" || Q.kind === "spray" ? swing(-0.2, -1.4, 0.2) : swing(-0.2, -1.6, 0.4);
      for (const s of [1, -0.6]) {
        const ex = s * 7 + (s > 0 && Q.ph === "act" ? 3 : 0), ey = -14 + aa * 4;
        c.strokeStyle = k(d.c); c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(s * 3, -17); c.quadraticCurveTo(s * 6, -16 + aa * 2, ex, ey); zug(c);
        for (let f = -1; f <= 1; f++) limb(c, ex, ey, ex + s * 3, ey + f * 1.6 + 0.6, 0.6, k(d.t));
      }
      if (fire && Q.kind === "spray" && Q.ph === "act") glow(c, 10, -12, 9, "rgba(255,150,40,.8)");
      c.restore();
    },
    sac(c, e, d, k, t) {
      const p = 1 + Math.sin(t * 3) * 0.06 + (Q.ph === "pre" ? eo(Q.pre) * 0.15 : 0);
      limb(c, 0, -18, 0, -40, 0.6, "rgba(230,230,240,.5)");
      for (let i = 0; i < 4; i++) limb(c, 0, -17, -6 + i * 4, -22 - (i % 2) * 2, 0.4, "rgba(230,230,240,.35)");
      ell(c, 0, -9, 7 * p, 9 * p, k(d.c)); ell(c, 1, -8, 4.6 * p, 6.4 * p, k(d.t));
      c.strokeStyle = k("rgba(255,255,255,.35)"); c.lineWidth = 0.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, -9, 7 * p - i * 0.4, 9 * p, 0, -1.2 + i * 0.7, -0.6 + i * 0.7); c.stroke(); }
      /* zappelnde Spinnenjunge im Inneren */
      for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6 + Math.sin(t * 5 + i) * 0.8, y = -10 + Math.sin(t * 4 + i * 2) * 2.2; circ(c, x, y, 1, k("#3a2a20")); limb(c, x - 1, y, x + 1, y, 0.3, k("#3a2a20")); }
      ell(c, -2.6, -12, 1.6, 2.6, k("rgba(255,255,255,.3)"), 0.3);
    },
    wisp(c, e, d, k, t) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const r = 4 + Math.sin(t * 8) * 0.8 + cr * 1.5;
      glow(c, 0, -6, 14 + cr * 6, "rgba(255,170,60,.7)");
      /* rotierender Runenring */
      c.save(); c.translate(0, -6); c.rotate(t * 1.5);
      c.strokeStyle = k("rgba(255,200,110,.7)"); c.lineWidth = 0.6; c.beginPath(); c.arc(0, 0, 7.4, 0, TAU); c.stroke();
      for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * PI / 3); limb(c, 7.4, -1, 7.4, 1, 0.6, k(d.t)); limb(c, 6.6, 0, 8.2, -0.8, 0.5, k(d.t)); c.restore(); }
      c.restore();
      circ(c, 0, -6, r, k(d.c)); circ(c, 0, -6, r * 0.5, k(d.t));
      for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; circ(c, Math.cos(a) * 9, -6 + Math.sin(a) * 4, 1, k(d.t)); }
    },
    duergar(c, e, d, k, t, mv, ph, ak) {
      const bob = mv ? Math.abs(Math.sin(ph)) : Math.sin(t * 2) * 0.3;
      const cr = Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0;
      const hy = -7 + cr;
      legs(c, k, { hy, len: 7.2, mv, ph, stride: 2.4, lift: 1.4, w: 3.2, colB: "#22201f", colF: "#2e2a2a", footB: "#1a1414", footF: "#2a2020", toe: 2.6, knee: "#5a5a62" });
      /* gedrungener Rumpf mit Platten und Gürtel */
      const ty = -bob + cr * 0.8;
      poly(c, [-5.6, hy + 1 + ty, 5.6, hy + 1 + ty, 6.2, -15 + ty, -6.2, -15 + ty], k(d.c));
      poly(c, [-5.6, hy + 1 + ty, -2, hy + 1 + ty, -2.4, -15 + ty, -6.2, -15 + ty], k(shade(d.c)));
      poly(c, [-1.6, -14 + ty, 4.6, -14 + ty, 4.8, hy - 1 + ty, -1.4, hy - 1 + ty], k("#5a5a62"));
      for (let i = 0; i < 3; i++) limb(c, -1.2, -12 + i * 2 + ty, 4.4, -12 + i * 2 + ty, 0.4, k("#3a3a40"));
      limb(c, -5.4, hy - 0.4 + ty, 5.6, hy - 0.4 + ty, 1.4, k("#3a2a1a")); poly(c, [1.4, hy - 1.6 + ty, 3.6, hy - 1.6 + ty, 3.6, hy + 0.8 + ty, 1.4, hy + 0.8 + ty], k(d.t));
      ell(c, -4.6, -14.6 + ty, 3, 1.8, k("#4a4a52")); ell(c, 4.6, -14.6 + ty, 3, 1.8, k("#5a5a62"));
      /* Kopf: graue Haut, langer geflochtener Bart, Helm mit Kamm */
      c.save(); c.translate(0.6, -17.6 + ty); c.rotate(-Q.hurt * 0.35);
      ell(c, 0, 0, 3.6, 3.4, k(d.skin));
      poly(c, [-1.8, 1, 4.2, 0.6, 3.6, 5, 1.6, 8.6, 0.4, 5.4, -1.2, 3.4], k("#d8d8de"));
      limb(c, 1.6, 4, 1.6, 8, 0.5, k("#a8a8b0")); circ(c, 1.6, 8.4, 0.7, k("#8a6a3a"));
      poly(c, [-3.8, -0.4, -3.4, -3.8, 0, -4.8, 3.8, -4.2, 4.6, -0.8], k("#5a5a62"));
      poly(c, [-2.6, -4.4, 2, -6.6, 3.4, -4.2], k("#4a4a52"));
      limb(c, -4.4, -0.4, 5, -0.6, 1, k("#6a6a72"));
      c.fillStyle = k("#ff4a2a"); c.fillRect(2, -1.6, 1.4, 1); if (!flashOf(k)) glow(c, 2.7, -1.1, 2.4, "rgba(255,80,40,.6)");
      limb(c, 1.4, -2.4, 3.6, -2, 0.6, k("#3a3a40"));
      c.restore();
      /* Waffe */
      const sx = 2.4, sy = -13.6 + ty;
      if (d.xbow) {
        const rc = Q.ph === "act" ? Math.sin(Q.act * PI) : 0;
        const h = hand(sx, sy, -0.05 - rc * 0.4, 5.6 - rc);
        arm(c, k, sx - 3, sy + 0.4, h[0] - 3, h[1] + 0.6, 3.4, 3.4, 2.2, shade(d.c));
        const f = arm(c, k, sx, sy, h[0], h[1], 3.4, 3.4, 2.3, d.c);
        c.save(); c.translate(f[0], f[1]); c.rotate(-0.05 - rc * 0.4); weapon(c, "xbow", d.t, t, Q.ph === "post" ? 1 : 0); c.restore();
        return;
      }
      const a = swing(0.8, -2.5, 0.7) + shake(0.08);
      const h = hand(sx, sy, a, Q.ph === "act" ? 6.6 : 5.8);
      const back = [h[0] - Math.cos(a) * 2.6, h[1] - Math.sin(a) * 2.6];
      arm(c, k, sx - 3.6, sy + 0.4, back[0], back[1], 3.4, 3.4, 2.2, shade(d.c));
      const f = arm(c, k, sx, sy, h[0], h[1], 3.4, 3.4, 2.4, d.c);
      c.save(); c.translate(f[0], f[1]); c.rotate(a - 0.4); weapon(c, "axe", d.t, t); c.restore();
      circ(c, f[0], f[1], 1.2, k(d.skin));
    },
    blight(c, e, d, k, t, mv, ph, ak) {
      const vine = !!d.vine, needle = !!d.needle;
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const sway = Math.sin(t * 1.8) * 0.06;
      c.rotate(sway);
      const l1 = mv ? Math.sin(ph) * 3 : 0;
      /* Wurzelbeine */
      for (const [x, s2, col] of [[-1, -1, shade(d.c)], [1, 1, d.c]]) {
        const fx = x * 2 + l1 * s2, fy = mv ? -Math.max(0, Math.cos(ph + (s2 > 0 ? 0 : PI))) * 1.6 : 0;
        line(c, [x, -9 + cr, x + s2 * 0.6 + l1 * s2 * 0.4, -4.6 + cr * 0.5, fx, fy], 1.7, k(col));
        limb(c, fx, fy, fx + 1.6, fy + 0.2, 0.6, k(col)); limb(c, fx, fy, fx - 1.2, fy + 0.3, 0.5, k(col));
      }
      /* knorriger Stamm */
      line(c, [0, -9 + cr, -0.6, -13 + cr, 0.6, -19 + cr], 2.8, k(d.c));
      limb(c, -1, -12 + cr, 0, -15 + cr, 0.5, k(shade(d.c)));
      if (needle) for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.45, y0 = -12 - (i % 3) * 2.4 + cr; limb(c, Math.cos(a) * 1.4, y0, Math.cos(a) * 4.2 + (i % 2 ? 1 : -1), y0 + Math.sin(a) * 1.6 - 1, 0.5, k("#a8b070")); }
      /* Krone aus Zweigen */
      for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * 0.48 + Math.sin(t * 2 + i) * 0.05; const x2 = 0.6 + Math.cos(a) * 5.6, y2 = -19 + cr + Math.sin(a) * 5.6; limb(c, 0.6, -19 + cr, x2, y2, 1, k(d.c)); limb(c, x2, y2, x2 + Math.cos(a - 0.6) * 2, y2 + Math.sin(a - 0.6) * 2, 0.5, k(d.c)); if (i % 2 === 0) ell(c, x2, y2, 1.2, 0.7, k(vine ? "#4a7a2a" : "#5a6a2a"), a); }
      /* rotes Auge in einer Astgabel */
      const mo = 0.6 + (Q.ph ? charge() * 1.8 : Math.sin(t * 1.7) * 0.2);
      glatt(c, [-2.6, -18.6 + cr, -1.8, -21.4 + cr, 1.4, -22 + cr, 3.8, -20 + cr, 4, -16.6 + cr, 3, -13 + cr - mo * 0.3, 0.6, -11.6 + cr, -2, -13.4 + cr], k(d.c));
      for (let i = 0; i < 3; i++) limb(c, -1.6 + i * 0.7, -20.6 + cr + i * 0.3, -1.4 + i * 0.4, -14 + cr - i, 0.4, k(shade(d.c, 0.6))); /* Borke */
      poly(c, [1.4, -19.4 + cr, 3.7, -18.3 + cr, 3.4, -17.2 + cr, 1.8, -17.4 + cr], k("#160806")); poly(c, [-1.2, -19 + cr, 0.4, -18.2 + cr, 0.2, -17.3 + cr, -0.8, -17.4 + cr], k("#160806"));
      circ(c, 2.7, -18 + cr, 0.5 + cr * 0.2, k(d.t)); circ(c, -0.3, -18 + cr, 0.4 + cr * 0.2, k(d.t)); if (!flashOf(k)) glow(c, 2, -18 + cr, 3.4 + cr * 2, "rgba(255,50,40,.65)");
      poly(c, [-0.8, -15.6 + cr, 0.4, -15 + cr, 1.4, -15.8 + cr, 2.4, -15 + cr, 3.8, -15.8 + cr, 3.2, -14.6 + cr + mo, 2.2, -15 + cr + mo, 1.2, -14.2 + cr + mo, 0.2, -14.8 + cr + mo * 0.9], k("#160806")); /* Maul: gesplittertes Holz */
      poly(c, [2.6, -20.6 + cr, 6.4, -23.4 + cr, 3.8, -19.2 + cr], k(shade(d.c, 0.8))); poly(c, [-2, -20.4 + cr, -5, -22.6 + cr, -2.4, -18.6 + cr], k(shade(d.c, 0.7)));
      /* Astarme */
      const a = needle && Q.kind === "shoot" ? swing(0.2, -1.6, 0.0) : Q.alt ? swing(0.1, 1.1, -1.2) : swing(0.1, -1.8, 0.6);
      const ex = 0.5 + Math.cos(a) * 5, ey = -15 + cr + Math.sin(a) * 5;
      line(c, [0.5, -15 + cr, ex, ey, ex + Math.cos(a - 0.5) * 3.4, ey + Math.sin(a - 0.5) * 3.4], 1.2, k(d.c));
      for (let f = -1; f <= 1; f++) limb(c, ex + Math.cos(a - 0.5) * 3.4, ey + Math.sin(a - 0.5) * 3.4, ex + Math.cos(a - 0.5 + f * 0.5) * 5.2, ey + Math.sin(a - 0.5 + f * 0.5) * 5.2, 0.5, k(d.c));
      line(c, [0, -14 + cr, -3, -11.6 + cr + Math.sin(t * 2) * 0.5, -4.6, -9 + cr], 1, k(shade(d.c)));
      if (vine) for (let i = 0; i < 4; i++) { c.strokeStyle = k("#4a7a2a"); c.lineWidth = 1; c.beginPath(); c.moveTo(0, -12 - i * 3 + cr); c.quadraticCurveTo(6 + Math.sin(t * 2 + i) * 3 + (Q.kind === "pull" ? charge() * 5 : 0), -14 - i * 3, 9 + (Q.kind === "pull" && Q.ph === "act" ? 6 : 0), -10 - i * 3); zug(c); circ(c, 9 + (Q.kind === "pull" && Q.ph === "act" ? 6 : 0), -10 - i * 3, 0.7, k("#7aaa3a")); }
    }
  };
  SHAPES.golemBig = SHAPES.golem;
  /* Teile, die in eigenen Funktionen stehen und den Gegner (e, Q) lesen: gehören zum Quelltext, aus dem shapeDeps/sprite85 die Zustände ablesen – sonst stünde im Zwischenspeicher das falsche Bild */
  SHAPES.human._teile = [menschHaltung, menschWaffe, menschKopf, menschSchild];

  /* ======================= W10: Gestalten der neuen Gegnerarten =======================
     Nur Q (Angriffsphase), t, mv/ph, d (Art) und e.revealed/e.aware/e.vy werden gelesen – damit bleibt der
     Sprite-Zwischenspeicher (Stufe 0) gültig (shapeDeps liest die Abhängigkeiten aus dem Quelltext). */
  function gobHead(c, k, x, y, skin, skin2, tilt, paint) {
    c.save(); c.translate(x, y); c.rotate(tilt || 0);
    poly(c, [-2.6, -1.2, -8.6, -3.4, -3, 0.8], k(skin)); poly(c, [-3, -0.6, -7, -2.4, -3.2, 0.2], k("#c88a7a"));
    goblinSchaedel(c, k, skin, skin2, Q.ph ? 1.4 * charge() : 0.2, 0, "#ffe04a");
    if (paint) { limb(c, -0.4, -3.2, 0, 0.6, 0.7, k(paint)); limb(c, -1.8, -3, -1.4, 0.8, 0.7, k(paint)); }
    c.restore();
  }
  Object.assign(SHAPES, {
    /* Goblin-Trommler: Kriegstrommel vor dem Bauch, zwei Schlegel, Federschmuck */
    drummer(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.1 : Math.sin(t * 3) * 0.35, skin = d.c, skin2 = "#3e5a22";
      const cr = Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0;
      legs(c, k, { hy: -6.2 + cr, len: 6.6, mv, ph, stride: 2.4, lift: 1.6, w: 2.3, colB: skin2, colF: skin, footB: skin2, footF: skin, toe: 2.6, spread: 1.8 });
      const ty = -9.6 - bob + cr * 0.6;
      ell(c, -0.4, ty, 4.4, 4.2, k(d.t)); limb(c, -3.8, ty - 3, 4, ty + 2.6, 1, k("#c8a050"));
      gobHead(c, k, 1.2, -15 - bob + cr * 0.7, skin, skin2, Q.hurt * -0.3, "#c03a2a");
      poly(c, [-1, -18.4 - bob, -3.6, -24 - bob + Math.sin(t * 4) * 0.6, -0.2, -18.8 - bob], k("#e8c060")); poly(c, [0.4, -18.6 - bob, -0.6, -23 - bob, 1.4, -18.6 - bob], k("#c03a2a"));
      /* Trommel */
      const dx = 5.4, dy = ty + 1.2, beat = Q.kind === "drum" && Q.ph === "act" ? Math.sin(Q.act * TAU * 3) : 0;
      ell(c, dx, dy, 3.4, 4.8, k("#6a4a2a")); ell(c, dx + 2.4, dy, 1.5, 4.6, k("#e8d8b0")); ell(c, dx + 2.4, dy, 0.8, 3.4, k("#d8c8a0"));
      line(c, [dx - 2.6, dy - 4, dx - 0.6, dy + 4, dx + 1.4, dy - 4], 0.5, k("#c8a050")); limb(c, dx - 3, dy - 4.4, dx + 2.4, dy - 4.6, 0.8, k("#3a2a1a")); limb(c, dx - 3, dy + 4.4, dx + 2.4, dy + 4.6, 0.8, k("#3a2a1a"));
      /* Schlegel: Ausholen hoch, im Schlag abwechselnd auf das Fell */
      const sx = 1, sy = -11.8 - bob + cr * 0.6;
      for (let i = 0; i < 2; i++) {
        const up = Q.kind === "drum" ? (Q.ph === "pre" ? eo(Q.pre) : Q.ph === "act" ? (i ? Math.max(0, beat) : Math.max(0, -beat)) : 0) : 0;
        const a = Q.kind === "drum" ? lp(0.4, -1.6, up) : swing(0.5, -2.2, 0.9) + (i ? 0.25 : 0);
        const h = hand(sx - i * 1.4, sy + i * 0.4, a, 6);
        const [hx2, hy2] = arm(c, k, sx - i * 1.4, sy + i * 0.4, h[0], h[1], 3.4, 3.4, 1.7, i ? skin2 : skin);
        const sa = a + 0.9; limb(c, hx2, hy2, hx2 + Math.cos(sa) * 5, hy2 + Math.sin(sa) * 5, 0.9, k("#8a6a42")); circ(c, hx2 + Math.cos(sa) * 5, hy2 + Math.sin(sa) * 5, 1.2, k("#e8d8b0"));
      }
    },
    /* Goblin-Schildträger: großer Türschild mit Nägeln und Zacken vor dem Körper, nur Ohren und Augen lugen darüber */
    schildgoblin(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.1 : Math.sin(t * 3) * 0.35, skin = d.c, skin2 = "#3e5a22";
      const cr = Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0;
      legs(c, k, { hy: -6.2 + cr, len: 6.6, mv, ph, stride: 2.2, lift: 1.4, w: 2.4, colB: skin2, colF: skin, footB: skin2, footF: skin, toe: 2.6, spread: 2.2 });
      ell(c, -0.6, -9.6 - bob + cr * 0.6, 4.4, 4.2, k(d.t));
      gobHead(c, k, 0.6, -15.4 - bob + cr * 0.8, skin, skin2, Q.hurt * -0.3);
      /* Stich unter dem Schild hervor */
      const stab = Q.kind === "hit" ? (Q.ph === "pre" ? -eo(Q.pre) * 2 : Q.ph === "act" ? eo(Q.act) * 7 : Q.ph === "post" ? (1 - Q.post) * 5 : 0) : 0;
      if (Q.kind === "hit") { limb(c, 3, -6, 9 + stab, -5.4, 0.9, k("#c9b38a")); poly(c, [9 + stab, -6.2, 12 + stab, -5.4, 9 + stab, -4.6], k("#e8e0d0")); }
      /* Schild: beim Stoß nach vorn, beim Schildwall tief eingestemmt */
      const push = Q.kind === "lunge" ? (Q.ph === "pre" ? -1.6 * eo(Q.pre) : Q.ph === "act" ? 3 * eo(Q.act) : Q.ph === "post" ? 3 * (1 - Q.post) : 0) : 0;
      const wall = Q.kind === "brace" && Q.ph ? 1 : 0;
      c.save(); c.translate(4.6 + push, -9.4 - bob * 0.5 + wall * 1.6); c.rotate(Q.kind === "lunge" && Q.ph === "pre" ? -0.12 : 0.04);
      poly(c, [-2.6, -9.6, 3.6, -10.8, 4.2, 8.4, -2.2, 9.4], k("#6a4a2a")); poly(c, [-2.6, -9.6, -0.6, -10, 0, 9, -2.2, 9.4], k("#4a321c"));
      for (let i = 0; i < 3; i++) limb(c, -2.2, -6 + i * 6, 3.8, -6.6 + i * 6, 0.8, k("#3a2a18"));
      for (let i = 0; i < 4; i++) { circ(c, 2.4, -7.6 + i * 4.8, 0.5, k("#a8a090")); circ(c, -1.2, -7.4 + i * 4.8, 0.45, k("#a8a090")); }
      poly(c, [3.6, -10.8, 5.8, -13.4, 3.2, -9], k("#c8c0b0")); poly(c, [4.2, 8.4, 6.2, 10.4, 3.8, 7], k("#c8c0b0")); poly(c, [4, -1.6, 6.8, -0.6, 4, 0.6], k("#c8c0b0"));
      if (wall) { limb(c, -2, 9.2, 3, 9.6, 1, k("#2a1e14")); }
      c.restore();
      const hh = hand(1, -11.6 - bob, 0.3, 4.2); arm(c, k, 0, -11.6 - bob, hh[0] + push, hh[1], 2.6, 2.6, 1.8, skin);
    },
    /* Kobold-Laternenträger: kleiner rotbrauner Echsenkerl mit Stange und Laterne, Schwanz */
    kobold(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1 : Math.sin(t * 3.4) * 0.3, cr = Q.ph === "pre" ? eo(Q.pre) : 0, skin = d.c, dk = shade(d.c, 0.7);
      line(c, [-2.4, -6, -6 + Q.sw * 0.8, -4.6 + Math.sin(t * 3) * 0.6 - Q.sw * 1.5 + Q.swy, -8.6 + Q.sw * 1.8, -2.4 + Math.sin(t * 3 + 1) * 0.8 - Q.sw * 3 + Q.swy * 2], 1.6, k(dk)); /* W100: Schwanz */
      legs(c, k, { hy: -5.4 + cr, len: 5.6, mv, ph, stride: 2.4, lift: 1.6, w: 2, colB: dk, colF: skin, footB: dk, footF: skin, toe: 2.4, spread: 1.6 });
      const ty = -8.6 - bob + cr * 0.5;
      ell(c, -0.4, ty, 3.4, 3.6, k("#5a3a2a")); poly(c, [-3.4, ty, 3.2, ty, 2.6, ty + 3.6, -3, ty + 3.6], k("#4a2e22"));
      /* Kopf: Schnauze, kleine Hörner */
      c.save(); c.translate(1.2, -13.2 - bob + cr * 0.6); c.rotate(-Q.hurt * 0.3);
      const mo = Q.ph ? 1.3 * charge() : 0.2;
      poly(c, [0.4, 0.8, 5.4, 0.6, 5, 1.4 + mo, 0.6, 1.8 + mo], k("#26080a")); glatt(c, [-1.4, 1, 0.8, 1.5 + mo * 0.7, 5, 1.2 + mo, 4.8, 2 + mo, 1.8, 2.6 + mo, -1, 2.2], k(dk));
      glatt(c, [-3, 0.4, -2.6, -1.8, -0.4, -2.8, 1.8, -2.2, 3.4, -1, 5.8, -0.4, 6, 0.5, 3, 0.9, 0.6, 0.9, -1.4, 1.7], k(skin)); for (let i = 0; i < 4; i++) limb(c, 2 + i * 0.95, 0.7, 2.2 + i * 0.95, 1.4, 0.35, k("#f0e8d0")); circ(c, 5.5, -0.2, 0.3, k("#1a0a06"));
      glatt(c, [-1.6, -2.2, -1.6, -2.2, -4.2, -2.8, -5.8, -5, -5.8, -5, -3.2, -4.2, -0.4, -2.8], k("#d8c8a0")); for (let i = 0; i < 3; i++) poly(c, [-2.6 - i * 0.2, -0.6 + i * 0.9, -4.4, -0.8 + i * 1.1, -2.6, 0.4 + i * 0.8], k(dk));
      poly(c, [0.7, -1.4, 2.5, -0.7, 1.1, -0.1], k("#ffd23a")); limb(c, 0.4, -1.8, 2.7, -1, 0.5, k(dk)); if (!flashOf(k)) glow(c, 1.6, -0.7, 2, "rgba(255,210,70,.6)");
      c.restore();
      /* Laterne an der Stange */
      const a = Q.kind === "hit" ? swing(-0.6, -2.2, 0.9) : Q.kind === "lob" ? swing(-0.6, -2.6, -0.2) : Q.kind === "flare" ? lp(-0.6, -1.5, charge()) : -0.6 + Math.sin(t * 2) * 0.05;
      const sx = 1, sy = -10.6 - bob + cr * 0.5, h = hand(sx, sy, a, 5);
      const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 2.8, 2.8, 1.5, skin);
      const px = hx2 + Math.cos(a) * 7, py = hy2 + Math.sin(a) * 7;
      limb(c, hx2 - Math.cos(a) * 3, hy2 - Math.sin(a) * 3, px, py, 0.9, k("#6a4a2a"));
      const lx = px, ly = py + 2.8, fl = 0.8 + 0.2 * Math.sin(t * 13);
      limb(c, px, py, lx, ly - 1.6, 0.5, k("#2a2420"));
      poly(c, [lx - 1.8, ly - 1.6, lx + 1.8, ly - 1.6, lx + 1.4, ly + 2.4, lx - 1.4, ly + 2.4], k("#3a3028"));
      poly(c, [lx - 1.1, ly - 1, lx + 1.1, ly - 1, lx + 0.9, ly + 1.8, lx - 0.9, ly + 1.8], k("#ffcf6a"));
      if (!flashOf(k)) glow(c, lx, ly + 0.4, 6 + fl * 3 + (Q.kind === "flare" ? charge() * 10 : 0), "rgba(255,200,110,.6)");
      if (Q.kind === "lob" && Q.ph === "pre") circ(c, hx2 - 2, hy2 + 1, 1.3, k("#8a6a3a"));
    },
    /* Gallertwürfel: durchscheinender Würfel mit Knochen, Münzen und einem verschluckten Helm */
    cube(c, e, d, k, t, mv, ph) {
      const wob = Math.sin(t * 2.2) * 0.6 + (mv ? Math.sin(ph) * 0.5 : 0), cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const W2 = 11 + cr * 1.2 + (Q.kind === "grab" && Q.ph === "act" ? 2.5 : 0), H = 22 - cr * 1.6 + wob * 0.4;
      c.save(); c.globalAlpha *= 0.9;
      /* Inhalt */
      ell(c, -3, -6, 2.4, 1.6, k("#e8e0c8"), 0.4); limb(c, -6, -9, 1, -12, 1, k("#d8d0b8")); circ(c, 4, -4, 1.1, k("#ffd27a")); circ(c, 2.4, -3, 1, k("#e8b84a")); circ(c, 5.4, -14, 1, k("#ffd27a"));
      poly(c, [3.4, -18.6, 6.4, -19.4, 7.6, -16.6, 4.6, -15.8], k("#8a8a90"));
      c.save(); c.translate(-1 + Math.sin(t * 0.9) * 0.8, -12.5 + Math.sin(t * 0.7) * 0.8); c.rotate(Math.sin(t * 0.6) * 0.18 - 0.25); /* Gerippe treibt darin */
      glatt(c, [-2.8, -4.6, -1.6, -6.8, 0.8, -7, 2.4, -5.4, 2, -3.6, 1.2, -2.6, -0.8, -2.6, -1.4, -3.4], k("#e8e0c8")); ell(c, 1, -5, 0.75, 0.9, k("#24301a")); ell(c, -0.8, -5, 0.7, 0.85, k("#24301a")); for (let i = 0; i < 3; i++) limb(c, -0.4 + i * 0.6, -3.4, -0.4 + i * 0.6, -2.7, 0.3, k("#24301a"));
      limb(c, 0, -2, 0.4, 4, 0.8, k("#d8d0b8")); for (let i = 0; i < 3; i++) { c.strokeStyle = k("#d8d0b8"); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-2.6 + i * 0.3, i * 1.5 - 0.4); c.quadraticCurveTo(0, i * 1.5 - 2, 2.8 - i * 0.3, i * 1.5 - 0.2); c.stroke(); } line(c, [2.4, -1, 5, 1.4, 4.2, 4.4], 0.7, k("#d8d0b8")); c.restore();
      /* Körper */
      c.fillStyle = k("rgba(150,205,120,.42)"); c.beginPath(); c.moveTo(-W2, 0); c.lineTo(-W2 + wob * 0.6, -H); c.lineTo(W2 + wob * 0.6, -H - 0.6); c.lineTo(W2, 0); c.closePath(); c.fill();
      c.fillStyle = k("rgba(200,240,170,.25)"); c.fillRect(-W2 + 1.4 + wob * 0.6, -H + 1.4, W2 * 0.9, 3);
      c.strokeStyle = k("rgba(210,245,180,.65)"); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-W2, 0); c.lineTo(-W2 + wob * 0.6, -H); c.lineTo(W2 + wob * 0.6, -H - 0.6); c.lineTo(W2, 0); c.stroke();
      /* Scheinfuß */
      if (Q.kind === "hit" && Q.ph) { const r = Q.ph === "pre" ? eo(Q.pre) * 2 : Q.ph === "act" ? 4 + eo(Q.act) * 12 : (1 - Q.post) * 14; ell(c, W2 + r * 0.5, -10, r * 0.7 + 1, 2.6, k("rgba(150,205,120,.55)")); }
      c.restore();
      if (!flashOf(k)) for (let i = 0; i < 3; i++) circ(c, -6 + i * 5, -H + 4 + ((t * 6 + i * 7) % 14), 0.6, "rgba(230,255,200,.5)");
    },
    /* Mimik: getarnt eine Truhe (mit winzigem Speichelfaden als Hinweis), enthüllt mit Zähnen, Zunge und Beinchen */
    mimic(c, e, d, k, t, mv, ph) {
      const rev = !!e.revealed;
      if (!rev) {
        const br = Math.sin(t * 1.3) * 0.25;
        poly(c, [-8, 0, 8, 0, 8, -8.6 - br, -8, -8.6 - br], k("#6a4426")); ell(c, 0, -9 - br, 8, 3.4, k("#7a5030"));
        limb(c, -8, -4.4, 8, -4.4, 1.2, k("#c8a040")); limb(c, -4, 0, -4, -11.6, 1, k("#c8a040")); limb(c, 4, 0, 4, -11.6, 1, k("#c8a040"));
        poly(c, [-1.2, -9.6, 1.2, -9.6, 1.2, -7, -1.2, -7], k("#e8c860"));
        if (!flashOf(k)) { const dr = (t * 0.7) % 1; limb(c, 6.6, -8.4, 6.8, -8.4 + dr * 3, 0.4, "rgba(220,230,200,.55)"); }
        return;
      }
      const open = Q.kind === "grab" ? (Q.ph === "pre" ? eo(Q.pre) : Q.ph === "act" ? 1 - eo(Q.act) : 0) : Q.kind === "pull" && Q.ph ? 0.7 : Q.ph === "pre" ? eo(Q.pre) * 0.6 : 0.25 + Math.sin(t * 4) * 0.08;
      const hop = mv ? Math.abs(Math.sin(ph)) * 1.6 : 0;
      for (let i = 0; i < 3; i++) { const lx = -6 + i * 6, s = mv ? Math.sin(ph + i * 2) * 1.6 : 0; line(c, [lx, -3 - hop, lx + s - 1, -1.4, lx + s + 1, 0], 1.1, k("#4a2a1a")); }
      c.save(); c.translate(0, -hop);
      poly(c, [-8, -2, 8, -2, 8, -8.4, -8, -8.4], k("#6a4426")); limb(c, -8, -5, 8, -5, 1.1, k("#c8a040"));
      for (let i = 0; i < 5; i++) poly(c, [-7 + i * 3.4, -8.4, -5.6 + i * 3.4, -6.4, -4.2 + i * 3.4, -8.4], k("#f0e8d0"));
      c.save(); c.translate(-8, -8.4); c.rotate(-open * 0.9);
      poly(c, [0, 0, 16, 0, 16, -3.6, 0, -3.6], k("#7a5030")); ell(c, 8, -3.6, 8, 2.4, k("#7a5030")); limb(c, 12, 0, 12, -5.8, 1, k("#c8a040"));
      for (let i = 0; i < 5; i++) poly(c, [1 + i * 3.4, 0, 2.4 + i * 3.4, 2, 3.8 + i * 3.4, 0], k("#f0e8d0"));
      circ(c, 13.6, -2.4, 1.2, k("#ffe04a")); c.fillStyle = k("#1a0a08"); c.fillRect(13.8, -3, 0.6, 1.2);
      c.restore();
      ell(c, 0, -8.4, 7 * open, 2.2 * open, k("#5a1414"));
      if (Q.kind === "pull" && Q.ph === "pre") { const r = eo(Q.pre) * 5; line(c, [3, -8.4, 3 + r, -9 - r * 0.3, 4 + r * 1.4, -8], 1.6, k("#d86a7a")); }
      c.restore();
    },
    /* Kenku: Krähenmensch im Kapuzenmantel, langer Schnabel, Federn am Saum */
    kenku(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.2 : Math.sin(t * 3) * 0.3, cr = Q.ph === "pre" ? eo(Q.pre) * 1.2 : 0;
      const ev = Q.kind === "evade" && Q.ph === "act";
      legs(c, k, { hy: -8.6 + cr, len: 8.4, mv, ph, stride: 3, lift: 2, w: 1.6, colB: "#5a4a30", colF: "#8a7040", footB: "#5a4a30", footF: "#8a7040", toe: 3.4, spread: 2, bend: -1 });
      const sy0 = -17 - bob + cr * 0.8, sw = mv ? Math.sin(ph) * 0.8 : Math.sin(t * 1.6) * 0.3;
      poly(c, [-3.4, sy0, 3.4, sy0, 4.4, -7, 3 + sw, -5.4, 1 + sw, -7, -1 + sw, -5, -3 + sw, -6.8, -5 + sw, -5.6, -4.4, -9], k(d.c));
      poly(c, [-3.4, sy0, -0.6, sy0, -2 + sw, -6, -5 + sw, -5.6, -4.4, -9], k(shade(d.c, 0.7)));
      if (ev) poly(c, [-3, sy0 + 1, -11, sy0 - 4, -10, sy0 + 3, -4, sy0 + 5], k(shade(d.c, 0.8)));
      c.save(); c.translate(1, -20.4 - bob + cr * 0.8); c.rotate(-Q.hurt * 0.3 + (Q.ph === "pre" ? -0.15 * cr : 0));
      for (let i = 0; i < 4; i++) poly(c, [-2.6 + i * 1.3, 1.4, -3.4 + i * 1.5, 5 - (i % 2) * 0.8, -1 + i * 1.3, 2], k(i % 2 ? "#1a1418" : shade(d.c, 0.8))); /* Kehlfedern */
      const mo = Q.ph ? 1.4 * charge() : 0.15; poly(c, [2, 0.7 + mo * 0.3, 7, 1.4 + mo, 2, 2.2 + mo * 0.6], k(shade(d.t, 0.62)));
      glatt(c, [-3.8, 0.6, -3.4, -2.4, -0.8, -4.2, 2, -3.4, 3.2, -1.4, 3, 1, 1, 2.4, -2, 2.4], k(d.c)); for (let i = 0; i < 3; i++) poly(c, [-2.4 + i * 1.1, -3.4, -4.6 + i * 1.3, -5 - i * 0.3, -1.2 + i * 1.1, -3.7], k(shade(d.c, 0.75)));
      glatt(c, [1.8, -1.9, 1.8, -1.9, 5, -1.4, 8.8, 1.2, 8.8, 1.2, 5, 0.9, 1.9, 0.9], k(d.t)); limb(c, 2.6, -0.6, 3.6, -0.5, 0.4, k("#1a1008"));
      circ(c, 1.2, -1, 1, k("#120c0c")); circ(c, 1.4, -1, 0.6, k("#ffb84a")); if (!flashOf(k)) glow(c, 1.4, -1, 2, "rgba(255,180,70,.6)"); limb(c, 0.2, -2.2, 2.4, -1.5, 0.5, k("#0e0a0c"));
      c.restore();
      const sx = 1, sy = -15.6 - bob + cr * 0.7;
      const a = Q.kind === "shoot" ? swing(0.6, -2.4, 0.1) : swing(0.7, -2, 0.7);
      const h = hand(sx, sy, a, 6);
      const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.4, 3.2, 1.6, d.c);
      if (!(Q.kind === "shoot" && Q.ph === "act")) { c.save(); c.translate(hx2, hy2); c.rotate(a - 0.5); c.scale(0.75, 0.75); weapon(c, "dagger", "#c9b38a", t); c.restore(); }
      for (let f = -1; f <= 1; f++) limb(c, hx2, hy2, hx2 + 1.6, hy2 + f * 0.8, 0.4, k("#8a7040"));
    },
    /* Grimlock: grau, gebückt, augenloses Gesicht mit Narben, Steinkeule */
    grimlock(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.2 : Math.sin(t * 2.4) * 0.4, cr = Q.ph === "pre" ? eo(Q.pre) * 1.4 : 0, skin = d.c, dk = shade(skin, 0.72);
      legs(c, k, { hy: -9 + cr, len: 9, mv, ph, stride: 3.2, lift: 2, w: 2.6, colB: dk, colF: skin, footB: dk, footF: skin, toe: 3, spread: 2.2 });
      const sy0 = -17.4 - bob + cr * 0.9;
      glatt(c, [-4.6, sy0 + 2.4, -3, sy0 - 0.8, 1, sy0 - 1, 4.4, sy0 + 1, 4.8, sy0 + 4, 3.4, -10 + cr, 3.8, -8 + cr, -3.6, -8 + cr, -3.8, -11 + cr], k(skin));
      glatt(c, [0.4, sy0 + 1, 3.8, sy0 + 1.4, 3.8, sy0 + 3.6, 1, sy0 + 3.8], k(shade(skin, 1.14))); for (let i = 0; i < 3; i++) poly(c, [-4.2 + i * 0.4, sy0 + 1.4 + i * 1.8, -6 + i * 0.4, sy0 + 0.8 + i * 1.8, -4.2 + i * 0.3, sy0 + 2.8 + i * 1.7], k(dk));
      poly(c, [-4.4, -10 + cr, 4.4, -10.4 + cr, 4.6, -7 + cr, 3, -7.8 + cr, 1.8, -5.6 + cr, 0.2, -7.4 + cr, -1.6, -5.4 + cr, -2.8, -7.4 + cr, -4.4, -6 + cr], k(d.t));
      limb(c, -2, sy0 + 3, 2, sy0 + 2, 0.5, k(dk)); limb(c, -2, sy0 + 5, 2.6, sy0 + 4.4, 0.5, k(dk));
      /* Kopf vorgeschoben, lauschend geneigt; keine Augen, nur Narben */
      const lis = Q.ph ? 0 : Math.sin(t * 0.9) * 0.15;
      c.save(); c.translate(2.6, -19.4 - bob + cr); c.rotate(0.25 + lis - Q.hurt * 0.3);
      const mo = Q.ph ? 2 * charge() : 0.6;
      poly(c, [-0.4, 0.8, 4.4, 0.4, 4, 1.8 + mo, 0.2, 2.2 + mo], k("#26090a")); glatt(c, [-2.4, 1, 0, 1.9 + mo * 0.7, 4, 1.5 + mo, 4, 2.6 + mo, 1.4, 3.4 + mo, -1.8, 2.6], k(dk)); for (let i = 0; i < 4; i++) limb(c, 0.8 + i * 0.9, 1.9 + mo * 0.9, 1 + i * 0.9, 0.9 + mo * 0.7, 0.5, k("#e8e0d0"));
      poly(c, [-2, -1.2, -6, -4.6, -3.4, 0.6], k(dk)); glatt(c, [-3.8, 0, -3, -2.6, -0.4, -3.6, 2.4, -3, 4, -1.2, 4.6, 0.4, 3, 0.9, 0.6, 0.8, -1.8, 1.8], k(skin)); for (let i = 0; i < 4; i++) limb(c, 1.2 + i * 0.9, 0.7, 1.3 + i * 0.9, 1.6 + (i % 2) * 0.4, 0.45, k("#e8e0d0"));
      glatt(c, [0.4, -2, 3.2, -1.4, 3.2, -0.5, 0.8, -0.8], k(shade(skin, 1.15))); for (let i = 0; i < 3; i++) limb(c, 0.9 + i * 0.8, -2.1 + i * 0.2, 1.2 + i * 0.8, -0.5, 0.4, k(dk)); /* zugewachsene Augen */
      c.restore();
      const sx = 1, sy = -15.6 - bob + cr * 0.8;
      const a = Q.kind === "lob" ? swing(-0.8, -2.8, -0.2) : swing(-0.9, -2.6, 0.9) + shake(0.08) + (Q.alt ? 0.3 : 0);
      const h = hand(sx, sy, a, 7);
      arm(c, k, sx - 1.6, sy + 0.4, sx + 2, sy + 7, 3.8, 3.8, 2, dk);
      const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 4, 4, 2.2, skin);
      if (Q.kind === "lob" && Q.ph !== "post" && !(Q.ph === "act" && Q.act > 0.3)) circ(c, hx2, hy2 - 2, 2.6, k("#7a6a5a"));
      else { c.save(); c.translate(hx2, hy2); c.rotate(a + 0.1); limb(c, 0, 0, 7, 0, 1.2, k("#5a4a3a")); ell(c, 7.4, 0, 2.6, 2, k("#8a8070")); c.restore(); }
    },
    /* Ghul: hager, lange Krallen, vorgereckt auf allen vieren beim Sprung */
    ghoul(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 1.2 : Math.sin(t * 2.8) * 0.4, cr = Q.ph === "pre" ? eo(Q.pre) * 2 : 0, skin = d.c, dk = shade(skin, 0.7);
      const crouch = Q.kind === "leap" && (Q.ph === "pre" || Q.ph === "act") ? 1 : 0;
      legs(c, k, { hy: -8.6 + cr + crouch * 2, len: 9, mv, ph, stride: 3.6, lift: 2.2, w: 1.6, colB: dk, colF: skin, footB: dk, footF: skin, toe: 3.2, spread: 2.2 });
      c.save(); c.translate(0, -8.6 + cr); c.rotate(0.35 + crouch * 0.5);
      glatt(c, [-2.4, 0.6, -3, -2.6, -4.6, -6, -3.6, -8.8, -0.6, -9.8, 2.6, -8.6, 3.2, -6.2, 1.4, -2.8, 2.2, 0.6], k(skin)); /* Buckel, eingefallener Bauch */
      for (let i = 0; i < 4; i++) { c.strokeStyle = k(dk); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-1.6, -3.4 - i * 1.4); c.quadraticCurveTo(1.2, -4.4 - i * 1.3, 2.6 - i * 0.05, -3.2 - i * 1.3); c.stroke(); }
      for (let i = 0; i < 4; i++) poly(c, [-3.6 - (i === 2 ? 0.6 : 0), -3 - i * 1.7, -5.6 - (i === 2 ? 0.8 : 0), -4.4 - i * 1.7, -3.8, -4.6 - i * 1.6], k(dk)); /* Wirbel */
      poly(c, [-3.2, -0.4, 2.8, -0.4, 2.6, 2.8, 1, 1.8, -0.4, 3.6, -1.6, 2, -3.2, 3], k(d.t === "#c8c0a0" ? "#3e342c" : d.t));
      c.save(); c.translate(1.6, -10.6); c.rotate(-0.35 - crouch * 0.4 - Q.hurt * 0.3);
      const mo = Q.ph ? 2.6 * charge() : 0.8;
      poly(c, [-1.4, -1.4, -5.6, -4.6, -0.6, -2.6], k(dk));
      poly(c, [0.2, 0.8, 4, 0.6, 3.6, 2 + mo, 0.2, 2.2 + mo], k("#26080a"));
      if (Q.ph) { c.strokeStyle = k("#b04a5a"); c.lineWidth = 1; c.lineCap = "round"; c.beginPath(); c.moveTo(1, 1.6 + mo * 0.5); c.quadraticCurveTo(3.4, 1.4 + mo, 5.6, 2.6 + mo + Math.sin(t * 12) * 0.6); c.stroke(); }
      glatt(c, [-2.2, 1, 0, 1.8 + mo * 0.7, 3.6, 1.6 + mo, 3.6, 2.6 + mo, 1.2, 3.2 + mo, -1.4, 2.6 + mo * 0.3], k(dk)); for (let i = 0; i < 4; i++) limb(c, 0.8 + i * 0.8, 1.9 + mo * 0.9, 1 + i * 0.8, 1 + mo * 0.7, 0.4, k("#e8e0c8"));
      glatt(c, [-3.2, 0, -2.8, -2.4, -0.6, -3.6, 2, -3, 3.4, -1.2, 4.2, 0.6, 2.8, 1, 0.6, 0.9, -1.4, 1.6], k(skin)); for (let i = 0; i < 5; i++) limb(c, 0.9 + i * 0.75, 0.8, 1.1 + i * 0.75, 1.7 + (i % 2) * 0.4, 0.4, k("#e8e0c8"));
      ell(c, 1.9, -0.9, 1.3, 1, k("#120a08"), 0.35); circ(c, 2.1, -0.8, 0.55, k("#ffe8a0")); if (!flashOf(k)) glow(c, 2.1, -0.8, 2.4, "rgba(255,230,160,.65)");
      limb(c, 0.4, -2.2, 3.2, -1.3, 0.6, k(dk)); poly(c, [-0.8, -2.6, -3.6, -6.4, 0.6, -3.2], k(skin));
      c.restore(); c.restore();
      const sx = 2 + crouch * 2, sy = -14 - bob + cr + crouch * 3;
      for (const s of [0, 1]) {
        const a = (Q.kind === "combo" ? swing(0.6, -2, 0.9) + (Q.alt === s ? 0.5 : -0.4) : Q.kind === "leap" ? lp(0.6, -0.2, charge()) : 0.9) - s * 0.3;
        const h = hand(sx - s * 1.4, sy + s * 0.4, a, 7.6);
        const [hx2, hy2] = arm(c, k, sx - s * 1.4, sy + s * 0.4, h[0], h[1], 3.8, 4, 1.3, s ? dk : skin);
        for (let f = -1; f <= 1; f++) limb(c, hx2, hy2, hx2 + Math.cos(a + f * 0.35) * 2.8, hy2 + Math.sin(a + f * 0.35) * 2.8, 0.45, k("#e8e0c8"));
      }
    },
    /* Glockengeist: zerschlissener Geist, um eine bronzene Glocke geschlungen, Kette baumelt */
    bellghost(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, sw = Q.kind === "toll" ? (Q.ph === "pre" ? -0.6 * cr : Q.ph === "act" ? lp(-0.6, 0.5, eo(Q.act)) : Q.ph === "post" ? 0.5 * (1 - Q.post) : 0) : Math.sin(t * 1.8) * 0.12;
      c.save(); c.globalAlpha *= 0.85;
      glow(c, 0, -10, 16 + cr * 6, "rgba(240,220,170,.3)");
      const fl = Math.sin(t * 4) * 1.6;
      c.fillStyle = k(d.c); c.beginPath(); c.moveTo(-4, -20); c.quadraticCurveTo(-8, -10, -5 + fl, 0);
      for (let i = 0; i <= 4; i++) c.lineTo(lp(-5 + fl, 5 - fl, i / 4), (i % 2 ? -2.6 : 1.6) + Math.sin(t * 6 + i) * 0.8);
      c.quadraticCurveTo(8, -10, 4, -20); c.closePath(); flaeche(c, -20, 2);
      c.save(); c.translate(0, -21); c.rotate(-Q.hurt * 0.3);
      glatt(c, [-4, 4, -4, -1, -2.4, -4.6, 0.6, -5.6, 3.4, -3.6, 4.4, 0, 3.6, 4, 0, 5], k(d.c)); glatt(c, [-1.4, -1.8, 0.8, -3.4, 3.2, -2, 3.4, 1.4, 2.4, 4, 0.4, 4.2, -1, 1.6], k("#120c10"));
      const mo = 0.5 + (Q.ph ? charge() * 1.4 : Math.sin(t * 1.5) * 0.2); poly(c, [-0.7, -1, 0.9, -0.3, 0.6, 0.6, -0.4, 0.5], k("#ffe8b0")); poly(c, [1.5, -0.3, 3, -1, 2.8, 0.4, 1.8, 0.6], k("#ffe8b0")); ell(c, 1.2, 2.3 + mo * 0.2, 0.7, 0.6 + mo * 0.7, k("#ffe8b0")); if (!flashOf(k)) glow(c, 1.2, 0, 3.4, "rgba(255,225,160,.6)");
      c.restore();
      c.restore();
      /* Glocke (schwingt beim Schlag) */
      c.save(); c.translate(0, -16); c.rotate(sw);
      limb(c, 0, 0, 0, 2, 1, k("#5a4a3a"));
      poly(c, [-2.6, 2, 2.6, 2, 3.4, 8, 5.4, 10.4, -5.4, 10.4, -3.4, 8], k(d.t)); limb(c, -5.2, 10.2, 5.2, 10.2, 1, k(shade(d.t, 1.25))); poly(c, [-2, 3, -1, 3, -2.4, 9, -3.6, 9], k(shade(d.t, 1.3)));
      circ(c, 0, 11.4 + (Q.ph === "act" ? 0.6 : 0), 1.3, k("#5a4a3a"));
      c.restore();
      for (let i = 0; i < 4; i++) circ(c, -3 + Math.sin(t * 2 + i) * 0.6, -6 + i * 2, 0.6, k("#7a7068"));
      if (Q.kind === "toll" && Q.ph === "act" && !flashOf(k)) glow(c, 0, -8, 22, "rgba(255,230,150,.55)");
    },
    /* Myconid: Pilzwesen mit breitem Hut, Lamellen, Sporen rieseln */
    myconid(c, e, d, k, t, mv, ph) {
      const bob = mv ? Math.abs(Math.sin(ph)) * 0.8 : Math.sin(t * 1.6) * 0.4, cr = Q.ph === "pre" ? eo(Q.pre) : 0, st = d.c, cap = d.t;
      legs(c, k, { hy: -6 + cr * 0.6, len: 6, mv, ph, stride: 2, lift: 1.2, w: 3, colB: shade(st, 0.75), colF: st, footB: shade(st, 0.7), footF: shade(st, 0.85), toe: 1.8, spread: 1.8 });
      glatt(c, [-3.6, -4.6, -3, -8, -2.4, -12 - bob, -2.8, -15.6 - bob, 3.2, -15.6 - bob, 3.4, -12 - bob, 3, -8, 3.8, -4.6, 0, -3.8], k(st)); for (let i = 0; i < 3; i++) limb(c, -2 + i * 0.7, -6, -1.6 + i * 0.4, -13 - bob, 0.4, k(shade(st, 0.75)));
      for (let i = 0; i < 4; i++) poly(c, [-3.4 + i * 1.8, -5.4, -4 + i * 2, -2.6 - (i % 2), -1.8 + i * 1.8, -5], k(shade(st, 0.8))); /* Wurzelfransen */
      poly(c, [1, -13.4 - bob, 3.2, -12.6 - bob, 2.8, -11.4 - bob, 1.4, -11.5 - bob], k("#1c0c10")); poly(c, [-1.4, -13.2 - bob, 0.2, -12.5 - bob, 0, -11.5 - bob, -1, -11.6 - bob], k("#1c0c10")); circ(c, 2.2, -12.3 - bob, 0.4, k("#f0b0d0")); circ(c, -0.5, -12.3 - bob, 0.35, k("#f0b0d0"));
      if (!flashOf(k)) glow(c, 1.2, -12.3 - bob, 3, "rgba(240,150,200,.5)"); const mo = Q.ph ? charge() * 1.4 : 0.3; ell(c, 1.2, -9.8 - bob + mo * 0.3, 1.1, 0.5 + mo * 0.6, k("#1c0c10"));
      /* Hut: plustert sich beim Ausholen auf */
      const p = 1 + cr * 0.15 + (Q.kind === "spores" && Q.ph === "act" ? 0.2 : 0);
      c.save(); c.translate(0, -15.6 - bob); c.scale(p, p);
      glatt(c, [-9.4, 2.4, -8.4, -0.6, -5.4, -4.2, -0.6, -5.8, 4.8, -4.8, 8.4, -1, 9.6, 2.8, 5.6, 1.6, 0, 1.2, -5.4, 1.4], k(cap));
      for (let i = -4; i <= 4; i++) limb(c, i * 1.9, 0.9, i * 2.05, 2.3 + Math.abs(i) * 0.14, 0.5, k(shade(cap, 0.5)));
      for (let i = 0; i < 3; i++) { const u = 0.6 + 0.4 * Math.sin(t * 2 + i); limb(c, -6.4 + i * 6, 2, -6.4 + i * 6, 3 + u * 1.6, 0.5, k(shade(cap, 0.8))); } /* Schleim tropft */
      circ(c, -4, -1.6, 1.2, k("#e8d8c8")); circ(c, 2.6, -2.6, 1, k("#e8d8c8")); circ(c, 5.6, -0.6, 0.8, k("#e8d8c8"));
      c.restore();
      const a = Q.kind === "hit" ? swing(0.8, -1.8, 0.8) : Q.kind === "heal" ? lp(0.8, -1.2, charge()) : 0.9;
      const h = hand(1, -12 - bob, a, 5.4); arm(c, k, 1, -12 - bob, h[0], h[1], 2.8, 2.8, 1.8, st);
      if (!flashOf(k)) for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; circ(c, -5 + i * 5 + Math.sin(t + i) * 1, -14 + u * 12, 0.5, "rgba(230,200,210," + (0.6 * (1 - u)) + ")"); }
    },
    /* Drider: Drow-Oberkörper auf einem schwarzen Spinnenleib, Armbrust */
    drider(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, bob = mv ? Math.abs(Math.sin(ph * 1.5)) * 0.8 : Math.sin(t * 2) * 0.3;
      /* Spinnenbeine */
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        const base = -4 + i * 3, a = mv ? Math.sin(ph * 1.5 + i * 1.3 + (s > 0 ? PI : 0)) * 2 : 0;
        const kx = base + s * 6 + a, fx = base + s * 11 + a * 1.4, col = s > 0 ? "#2a2236" : "#1a1424";
        const ky = -16 - bob - (i % 2) * 1.2 + Math.abs(a) * 0.3; limb(c, base, -9 - bob, kx, ky, 1.7, k(col)); poly(c, [kx - 0.8, ky, kx + 0.8, ky - 0.4, lp(kx, fx, 0.5) + 0.6, lp(ky, 0, 0.5), fx, 0, lp(kx, fx, 0.5) - 0.6, lp(ky, 0, 0.5)], k(col)); circ(c, kx, ky, 0.9, k(col)); if (s > 0) limb(c, kx, ky, kx + s * 0.5, ky - 1.8, 0.4, k(col));
      }
      for (let i = 0; i < 8; i++) { const a = PI * (0.95 + i * 0.12), x = -8 + Math.cos(a) * 7, y = -9.6 - bob + Math.sin(a) * 5.4; poly(c, [x - Math.sin(a) * 0.7, y + Math.cos(a) * 0.7, x + Math.cos(a - 0.3) * 2.4, y + Math.sin(a - 0.3) * 2.4, x + Math.sin(a) * 0.7, y - Math.cos(a) * 0.7], k("#14101c")); }
      glatt(c, [-15.4, -9 - bob, -14, -13.4 - bob, -9.6, -15.4 - bob, -5, -14 - bob, -2, -10.4 - bob, -3.4, -6.4 - bob, -7.6, -4.6 - bob, -12.6, -5.4 - bob], k("#1e1828"));
      poly(c, [-10.6, -13.4 - bob, -8, -11 - bob, -6.4, -13 - bob, -7.4, -9.6 - bob, -6, -7 - bob, -8.4, -8.4 - bob, -10.8, -7 - bob, -9.6, -9.8 - bob], k("#8a2438")); /* Sanduhr der Spinnenkönigin */
      glatt(c, [-3, -8.4 - bob, -2, -11.6 - bob, 1.6, -12.4 - bob, 4.8, -10.6 - bob, 5, -7.4 - bob, 2, -5.8 - bob, -1.6, -6 - bob], k("#221a2e"));
      /* Drow-Oberkörper */
      const sy0 = -20 - bob + cr * 0.8;
      poly(c, [-1.4, -10 - bob, 4.6, -10 - bob, 4.2, sy0, -1, sy0], k(d.c)); limb(c, -1, sy0 + 3, 4.2, sy0 + 3, 0.6, k("#6a5a8a"));
      c.save(); c.translate(2, sy0 - 3); c.rotate(-Q.hurt * 0.3);
      poly(c, [-2.6, -2, -6.4 + Math.sin(t * 2.4) * 0.6, 6, -4, 7, -2.6, 2], k(d.hair));
      ell(c, 0, 0, 2.8, 3.1, k(d.skin)); poly(c, [-3, 1.2, -3, -2.6, -0.4, -3.6, 3, -3, 3.2, -1.6, 0.4, -2.2, -1.4, 2.6], k(d.hair));
      c.fillStyle = k("#ff4a5a"); c.fillRect(1.2, -0.8, 1.1, 0.7); c.restore();
      const sx = 3, sy = sy0 + 1.4;
      if (Q.kind === "shoot" || Q.kind === "thread") {
        const h = hand(sx, sy, -0.05, 6.4); const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.2, 3.2, 1.5, d.skin);
        if (Q.kind === "shoot") { c.save(); c.translate(hx2, hy2); weapon(c, "xbow", "#3a2a4a", t, Q.ph === "pre" ? Q.pre : 0); c.restore(); }
        else { line(c, [hx2, hy2, hx2 + 4, hy2 - 1, hx2 + 6, hy2 + 1], 0.4, k("#eee8f0")); }
      } else {
        const a = swing(0.5, -1.8, 0.8), h = hand(sx, sy, a, 6.4); const [hx2, hy2] = arm(c, k, sx, sy, h[0], h[1], 3.2, 3.2, 1.5, d.skin);
        c.save(); c.translate(hx2, hy2); c.rotate(a - 0.3); c.scale(0.8, 0.8); weapon(c, "scimitar", "#c8c0e0", t); c.restore();
      }
    },
    /* Rostmonster: insektenhaft, rostrot, gefiederte Fühler, propellerartiger Schwanz */
    rustmonster(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, bob = mv ? Math.abs(Math.sin(ph * 1.3)) * 0.8 : Math.sin(t * 2.6) * 0.3;
      for (let i = 0; i < 3; i++) for (const s of [0, 1]) { const bx = -5 + i * 5, a = mv ? Math.sin(ph * 1.3 + i * 2 + s * PI) * 1.6 : 0; line(c, [bx, -5 - bob, bx + a + (s ? 1.4 : -1), -2.6, bx + a * 1.3 + (s ? 2 : -0.6), 0], 1.1, k(s ? d.c : shade(d.c, 0.6))); }
      /* Schwanz mit Propellerflossen */
      line(c, [-6, -7 - bob, -10, -9 - bob, -12.6, -7.6 - bob], 1.6, k(shade(d.c, 0.8)));
      c.save(); c.translate(-12.8, -7.6 - bob); c.rotate(t * 9); poly(c, [0, 0, -1, -3, 1, -3], k(d.t)); poly(c, [0, 0, 1, 3, -1, 3], k(d.t)); c.restore();
      glatt(c, [-8.6, -6.4 - bob, -7, -9.8 - bob, -2, -11.4 - bob, 3.4, -10.4 - bob, 6.4, -7.6 - bob, 5.4, -4.4 - bob, 0, -3.2 - bob, -6, -3.8 - bob], k(d.c));
      for (let i = 0; i < 5; i++) { const x = -7 + i * 2.7, y = -9.4 - bob - Math.sin((i + 0.6) / 5 * PI) * 1.8; poly(c, [x - 0.4, y + 0.6, x - 1.2, y - 2.4 - cr, x + 1.8, y + 0.2], k(shade(d.c, 1.2))); c.strokeStyle = k(shade(d.c, 0.6)); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 1.8, y + 0.4); c.quadraticCurveTo(x + 2.8, -6.6 - bob, x + 1.6, -3.8 - bob); c.stroke(); }
      c.save(); c.translate(6.4, -7.4 - bob + cr); const za = Q.ph ? charge() * 0.5 : Math.sin(t * 3) * 0.08;
      for (const z of [1, -1]) { c.save(); c.translate(2, 1); c.rotate(z * (0.25 + za)); glatt(c, [0, -0.8 * z, 0, -0.8 * z, 2.6, -1.2 * z, 4.6, 0.6 * z, 4.6, 0.6 * z, 2.4, 0.3 * z, 0, 0.8 * z], k(shade(d.c, 0.62))); c.restore(); }
      glatt(c, [-3, 0, -2.2, -2.4, 0.6, -3, 3, -1.6, 3.4, 0.4, 2, 2, -0.6, 2.4], k(shade(d.c, 0.9))); circ(c, 1.5, -0.8, 1, k("#160c06")); circ(c, 1.7, -0.8, 0.5, k("#ffb050")); limb(c, 0.2, -2, 2.8, -1.4, 0.6, k(shade(d.c, 0.6))); if (!flashOf(k)) glow(c, 1.7, -0.8, 2.2, "rgba(255,170,70,.6)");
      /* Fühler: tasten, beim Ausholen weit nach vorn gestreckt */
      const reach = Q.kind === "hit" ? (Q.ph === "pre" ? -eo(Q.pre) * 2 : Q.ph === "act" ? 4 + eo(Q.act) * 6 : (1 - Q.post) * 8) : Math.sin(t * 3) * 1;
      for (const s of [-1, 1]) {
        const ex = 6 + reach, ey = -5 + s * 1.4 + Math.sin(t * 5 + s) * 0.8;
        line(c, [1, -1, 3.4 + reach * 0.4, -4 + s, ex, ey], 0.6, k("#5a2a10"));
        for (let f = 0; f < 4; f++) { const fx = lp(3, ex, f / 4), fy = lp(-3.6, ey, f / 4); limb(c, fx, fy, fx - 0.6, fy - 1.6, 0.5, k(d.t)); }
      }
      c.restore();
    },
    /* Quasit: kleiner grüner Dämon mit Fledermausflügeln, Hörnern und Giftstachel */
    quasit(c, e, d, k, t, mv, ph) {
      const dive = Q.kind === "dive" && (Q.ph === "act" || Q.ph === "pre"), fl = dive && Q.ph === "act" ? -3 : Math.sin(t * 22) * 4;
      if (dive) c.rotate(Q.ph === "act" ? 0.6 : -0.3 * eo(Q.pre));
      hautfluegel(c, -0.8, -8.8, -4.4, -14 + fl, [-9.4, -14 + fl, -10.6, -9.6 + fl * 0.6, -6.6, -6.8 + fl * 0.3], -2.4, -6.4, k(shade(d.c, 0.6)), k(shade(d.c, 0.4)));
      const qx = Q.sw * 2.2, qy = -Q.sw * 2.4 + Q.swy * 2; /* W108: Schwanz schwingt nach */
      line(c, [-2, -5, -6 + Q.sw * 0.9, -3 - Q.sw * 1.1 + Q.swy * 0.9, -7.4 + qx, -5 + Math.sin(t * 5) * 1.2 + qy], 0.8, k(d.c)); poly(c, [-7.4 + qx, -6 + qy, -9 + qx, -4.6 + qy, -7.2 + qx, -4.2 + qy], k(d.t));
      ell(c, -0.6, -6.6, 3.2, 3.6, k(d.c)); limb(c, -1, -3.6, -1.6, -0.6, 0.9, k(shade(d.c, 0.7))); limb(c, 0.8, -3.6, 1.4, -0.6, 0.9, k(d.c));
      hautfluegel(c, 0.2, -9, 4, -14.4 - fl, [9, -14.6 - fl, 10, -10.2 - fl * 0.6, 6, -7 - fl * 0.3], -1, -6.4, k(shade(d.c, 0.8)), k(shade(d.c, 0.45)));
      c.save(); c.translate(1.4, -11);
      const mo = Q.ph ? 1.4 : 0.4; poly(c, [0, 0.8, 3.2, 0.5, 2.8, 1.6 + mo, 0.2, 1.8 + mo], k("#26080a")); glatt(c, [-1.4, 1, 0.4, 1.5 + mo, 2.8, 1.3 + mo, 2.6, 2.1 + mo, 0.8, 2.6 + mo, -1, 2], k(shade(d.c, 0.8)));
      glatt(c, [-2.8, 0.2, -2.2, -2, 0, -2.8, 2.2, -1.8, 3.4, 0.4, 1.8, 0.8, 0, 0.8, -1.4, 1.6], k(d.c)); for (let i = 0; i < 4; i++) limb(c, 0.4 + i * 0.7, 0.7, 0.6 + i * 0.7, 1.4, 0.35, k("#f0e8d0"));
      glatt(c, [-1.6, -1.8, -1.6, -1.8, -3.6, -3.2, -3.4, -5.8, -3.4, -5.8, -2, -4, -0.2, -2.6], k("#d8c8a0")); glatt(c, [0.8, -2.4, 0.8, -2.4, 1.2, -4.4, 3.2, -5.4, 3.2, -5.4, 2.6, -3.6, 2, -1.9], k("#e8d8b0")); poly(c, [-2, -0.6, -4.8, -1.6, -2.2, 0.6], k(shade(d.c, 0.8)));
      poly(c, [0.7, -1.4, 2.5, -0.4, 1, 0], k(d.t)); if (!flashOf(k)) glow(c, 1.5, -0.6, 2.2, "rgba(255,140,60,.65)"); c.restore();
      const a = dive ? -0.2 : swing(0.6, -1.6, 0.6), h = hand(1.6, -7.6, a, 4); arm(c, k, 1.6, -7.6, h[0], h[1], 2.2, 2.2, 1, d.c);
    },
    /* Wasserspeier: als Statue geduckt auf einem Sockel; wach mit Steinflügeln und glühenden Augen */
    gargoyle(c, e, d, k, t, mv, ph) {
      const rev = !!e.revealed, st = d.c, dk = shade(st, 0.72), cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const fl = rev ? (Q.kind === "dive" && Q.ph === "act" ? -4 : Math.sin(t * 7) * 5) : 2;
      if (rev && Q.kind === "dive" && Q.ph) c.rotate(Q.ph === "act" ? 0.45 : -0.25 * cr);
      if (!rev) { poly(c, [-8, 0, 8, 0, 7, -3, -7, -3], k(shade(st, 0.85))); limb(c, -7, -3, 7, -3, 0.8, k(shade(st, 1.2))); c.translate(0, -3); }
      hautfluegel(c, -1.6, -12, -7, -20 + fl, [-14.6, -19 + fl * 1.1, -15.4, -13 + fl * 0.8, -11, -9.6 + fl * 0.4], -4.4, -7.6, k(dk), k(shade(st, 0.5)));
      const hy = rev ? -7 : -4.6;
      line(c, [-3, -6, -6, -3, -9, -2], 1.4, k(dk)); poly(c, [-9, -3, -11, -1, -8.6, -1], k(dk));
      legs(c, k, { hy, len: rev ? 7 : 5, mv: rev && mv, ph, stride: 2, lift: 1.4, w: 2.4, colB: dk, colF: st, footB: dk, footF: st, toe: 3, spread: 2.6, bend: -1 });
      glatt(c, [-3.4, hy + 0.8, -4.2, hy - 3, -5.4, hy - 7, -3.4, hy - 10.4, 0.6, hy - 11, 4, hy - 9, 5, hy - 6.4, 3, hy - 3, 3.6, hy + 0.8], k(st));
      for (let i = 0; i < 3; i++) limb(c, 0.2, hy - 6.4 + i * 1.9, 3.6 - i * 0.4, hy - 6 + i * 1.8, 0.5, k(dk)); limb(c, -3.4, hy - 8, -2, hy - 5.6, 0.4, k(shade(st, 0.55))); limb(c, -2, hy - 5.6, -3, hy - 3.6, 0.4, k(shade(st, 0.55))); /* Risse im Stein */
      hautfluegel(c, 0.4, -12, 5.4, -20.6 - fl, [12.6, -19.6 - fl * 1.1, 13.6, -13.6 - fl * 0.8, 8.6, -10 - fl * 0.4], 0.6, -7.6, k(st), k(shade(st, 0.55)));
      c.save(); c.translate(2.8, hy - 12.2); c.rotate(rev ? -Q.hurt * 0.3 : 0.2);
      const mo = Q.ph ? 1.8 * charge() : 0.5;
      poly(c, [0.4, 0.9, 5, 0.6, 4.4, 1.8 + mo, 0.6, 2.2 + mo], k("#1a1210")); glatt(c, [-2, 1.2, 0.4, 2 + mo * 0.7, 4.4, 1.7 + mo, 4.2, 2.8 + mo, 1.6, 3.4 + mo, -1.4, 2.8], k(dk)); for (let i = 0; i < 3; i++) limb(c, 1.6 + i, 1.9 + mo * 0.9, 1.8 + i, 1 + mo * 0.6, 0.45, k(shade(st, 1.4)));
      glatt(c, [-3.6, 0.6, -3.2, -2.4, -0.4, -3.6, 2.4, -2.8, 4, -1, 5.6, 0.4, 5.2, 1.2, 2.4, 1, 0.4, 1.2, -1.8, 2], k(st)); for (let i = 0; i < 4; i++) limb(c, 1.8 + i * 0.9, 0.9, 2 + i * 0.9, 1.9, 0.45, k(shade(st, 1.4)));
      glatt(c, [-1.8, -2.6, -1.8, -2.6, -4.4, -4, -5.4, -7, -5.4, -7, -3, -5.8, -0.4, -3.4], k(dk)); glatt(c, [0.8, -3.2, 0.8, -3.2, -0.4, -6, -1.4, -8.4, -1.4, -8.4, 1.4, -6.6, 2.4, -2.8], k(shade(st, 0.85)));
      limb(c, 0.6, -2, 3.8, -1, 0.8, k(dk));
      if (rev) { poly(c, [1.2, -1.5, 3.2, -0.7, 1.6, -0.2], k(d.t)); if (!flashOf(k)) glow(c, 2.2, -0.8, 3, "rgba(255,140,60,.75)"); } else limb(c, 1.2, -0.8, 3, -0.4, 0.5, k(shade(st, 0.5)));
      c.restore();
      const a = rev ? (Q.kind === "hit" ? swing(0.7, -1.8, 0.8) : 0.8) : 1.2, h = hand(2, hy - 8, a, 5.6);
      const [hx2, hy2] = arm(c, k, 2, hy - 8, h[0], h[1], 3, 3, 1.8, st);
      for (let f = -1; f <= 1; f++) limb(c, hx2, hy2, hx2 + Math.cos(a + f * 0.4) * 2.4, hy2 + Math.sin(a + f * 0.4) * 2.4, 0.5, k(dk));
    },
    /* Grindylow: Goblinkopf auf einem Tintenfischleib mit sechs Tentakeln */
    grindylow(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, bob = Math.sin(t * 2.4) * 0.6 + (mv ? Math.abs(Math.sin(ph)) * 0.8 : 0);
      for (let i = 0; i < 6; i++) {
        const bx = -5 + i * 2, w1 = Math.sin(t * 4 + i * 1.1 + (mv ? ph : 0)) * 2;
        const gx = Q.sw * (2.2 + (i % 3) * 0.5), gs = Q.swy * (i - 2.5) * 0.7; /* W108: Fangarme schwingen nach (hinten nach, beim Landen gespreizt) */
        line(c, [bx, -6 - bob, bx + w1 - 1.4 + gx * 0.5 + gs * 0.4, -3 + Q.swy * 0.8, bx + w1 * 1.5 + (i % 2 ? 2 : -2) + gx + gs, -Math.abs(Q.sw) * 1.4 - Math.abs(Q.swy) * 0.6], 1.4 - i * 0.05, k(i % 2 ? d.c : shade(d.c, 0.7)));
      }
      glatt(c, [-5.6, -6.4 - bob, -5, -10 - bob, -2, -12.4 - bob, 2, -12 - bob, 4.8, -9 - bob, 5.2, -6 - bob, 2, -4.4 - bob, -2.6, -4.4 - bob], k(d.c)); glatt(c, [0, -10 - bob, 3.4, -8.4 - bob, 3.4, -6 - bob, 0.4, -5.2 - bob, -1.2, -7.4 - bob], k(shade(d.c, 1.25)));
      for (let i = 0; i < 4; i++) circ(c, -4 + i * 1.5, -5.6 - bob - (i % 2) * 0.4, 0.55, k(d.t));
      c.save(); c.translate(1.6, -13.4 - bob + cr * 0.8); c.rotate(-Q.hurt * 0.3);
      const mo = Q.ph ? 2 * charge() : 0.5, hc = shade(d.c, 1.15);
      poly(c, [-2, -1.2, -7.4, -4.4, -2.4, 1], k(shade(d.c, 1.05))); poly(c, [-2.6, -1.4, -5.6, -3.4, -2.8, -0.2], k(shade(d.c, 0.7)));
      poly(c, [-0.4, 0.9, 4.6, 0.5, 4.2, 1.8 + mo, 0, 2.2 + mo], k("#1c0a0a")); glatt(c, [-2.6, 1, 0, 1.9 + mo * 0.7, 4.2, 1.6 + mo, 4, 2.7 + mo, 1.4, 3.5 + mo, -1.8, 2.8], k(shade(d.c, 0.9))); for (let i = 0; i < 4; i++) limb(c, 0.8 + i * 0.95, 1.9 + mo * 0.9, 1 + i * 0.95, 0.8 + mo * 0.7, 0.45, k("#f0e8d0"));
      glatt(c, [-3.8, 0.2, -3.2, -2.6, -0.4, -3.8, 2.6, -3, 4.2, -1.2, 4.8, 0.6, 3, 1, 0.4, 0.9, -1.8, 1.8], k(hc)); for (let i = 0; i < 5; i++) limb(c, 0.8 + i * 0.85, 0.8, 1 + i * 0.85, 1.8 + (i % 2) * 0.4, 0.45, k("#f0e8d0"));
      for (let i = 0; i < 3; i++) limb(c, -1.6 + i * 1.2, -3.6, -2.6 + i * 1.2 + Q.sw, -5.6, 0.7, k(shade(d.c, 0.6)));
      ell(c, 2.1, -1.1, 1.3, 1, k("#101408"), 0.3); circ(c, 2.3, -1, 0.65, k(d.t)); limb(c, 0.6, -2.3, 3.6, -1.6, 0.7, k(shade(d.c, 0.6))); if (!flashOf(k)) glow(c, 2.3, -1, 2.2, "rgba(210,220,110,.55)");
      c.restore();
      /* Fangarm: beim Zug/Packen weit nach vorn */
      const reach = Q.kind === "pull" || Q.kind === "grab" ? (Q.ph === "pre" ? -eo(Q.pre) * 3 : Q.ph === "act" ? 6 + eo(Q.act) * 8 : (1 - Q.post) * 10) : Q.kind === "combo" && Q.ph === "act" ? 5 : 0;
      line(c, [3, -9 - bob, 6 + reach * 0.5, -11 - bob - reach * 0.2, 8 + reach, -8 - bob + Math.sin(t * 6) * 1], 1.4, k(d.c));
      circ(c, 8 + reach, -8 - bob + Math.sin(t * 6) * 1, 1, k(d.t));
    },
    /* Glutfledermaus: kleine Fledermaus mit glühendem Leib und Glutschweif */
    firebat(c, e, d, k, t, mv, ph) {
      const dive = Q.kind === "dive" && (Q.ph === "act" || Q.ph === "pre"), fl = dive && Q.ph === "act" ? -2 : Math.sin(t * 34) * 4;
      if (dive) c.rotate(Q.ph === "act" ? 0.6 : -0.3 * eo(Q.pre));
      if (!flashOf(k)) glow(c, 0, -4, 11 + (dive ? 4 : 0), "rgba(255,120,40,.7)");
      hautfluegel(c, -0.4, -4.4, -3, -8.6 + fl, [-7, -8.4 + fl, -7.6, -5.4 + fl * 0.6, -4.6, -3.4 + fl * 0.3], -1.4, -2.8, k(d.c), k("#a04a1a"));
      hautfluegel(c, 0.4, -4.4, 3, -8.6 - fl, [7, -8.4 - fl, 7.6, -5.4 - fl * 0.6, 4.6, -3.4 - fl * 0.3], 1.4, -2.8, k("#6a2a18"), k("#ff8a3a"));
      ell(c, 0, -4, 2.6, 2.2, k("#5a2216")); ell(c, 0.4, -4.2, 1.7, 1.4, k(d.t)); ell(c, 0.4, -4.3, 0.8, 0.7, k("#ffe8a0"));
      poly(c, [-0.8, -5.6, -1.4, -7.4, -0.2, -6], k(d.c)); poly(c, [0.8, -5.6, 1.4, -7.4, 0.4, -6], k(d.c));
      circ(c, 1.2, -4.6, 0.5, k("#ffe8a0"));
      flame(c, -2, -3.4, 1, 3 + Math.sin(t * 20), k(d.t), -2);
    },
    /* Salamander: Schlangenleib, Echsenoberkörper mit Feuerkamm, Speer */
    salamander(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, sw = mv ? Math.sin(ph) : Math.sin(t * 2) * 0.4;
      const tail = Q.kind === "hit" ? (Q.ph === "pre" ? -eo(Q.pre) : Q.ph === "act" ? lp(-1, 1, eo(Q.act)) : Q.ph === "post" ? 1 - Q.post : 0) : 0;
      line(c, [2, -3, -3, -1.6 + sw * 0.6, -8, -2.4 - sw * 0.6, -12 - tail * 3, -4 + tail * 3 - (tail > 0.5 ? tail * 4 : 0)], 3.6, k(d.c));
      line(c, [-8, -2.4 - sw * 0.6, -12 - tail * 3, -4 + tail * 3 - (tail > 0.5 ? tail * 4 : 0), -14 - tail * 5 + Q.sw * 3, -7 + tail * 4 - Q.sw * 2.5 + Q.swy * 2], 2, k(shade(d.c, 0.8))); /* W100: Schwanzspitze */
      ell(c, 2, -3, 4, 3, k(d.c));
      glatt(c, [-1.6, -3, -2, -7, -2.4, -12 + cr, -0.4, -15.6 + cr, 3.4, -15.4 + cr, 5.2, -12.4 + cr, 4, -8, 4.8, -3], k(d.c)); glatt(c, [0.6, -13 + cr, 3.8, -12.6 + cr, 3.4, -8, 3.8, -4, 1, -4, 0.8, -8], k(shade(d.c, 1.25))); for (let i = 0; i < 4; i++) limb(c, 0.9, -11.6 + i * 2.1 + cr * (1 - i / 4), 3.6, -11.2 + i * 2.1 + cr * (1 - i / 4), 0.45, k(shade(d.c, 0.75)));
      for (let i = 0; i < 5; i++) flame(c, -0.6, -6 - i * 2.2 + cr, 1, 2.4 + Math.sin(t * 9 + i) * 0.8, k(d.t), -1.4);
      c.save(); c.translate(2.6, -17.4 + cr); c.rotate(-Q.hurt * 0.3);
      const mo = Q.ph ? 1.8 * charge() : 0.4;
      poly(c, [0.6, 0.8, 5.8, 0.5, 5.4, 1.4 + mo, 0.8, 2 + mo], k("#3a0e04")); if (Q.ph && !flashOf(k)) glow(c, 3.4, 1.4 + mo * 0.4, 3, "rgba(255,150,40,.8)"); glatt(c, [-1.6, 1.2, 0.8, 1.8 + mo * 0.7, 5.4, 1.4 + mo, 5.2, 2.2 + mo, 2, 3 + mo, -1.2, 2.6], k(shade(d.c, 0.75))); for (let i = 0; i < 4; i++) limb(c, 1.8 + i, 1.7 + mo * 0.9, 2 + i, 0.9 + mo * 0.6, 0.4, k("#ffe8c0"));
      glatt(c, [-3.2, 0.4, -2.8, -2.2, -0.4, -3.2, 2.2, -2.4, 4, -1, 6.2, -0.3, 6.4, 0.7, 3.4, 0.9, 0.6, 0.9, -1.6, 2], k(d.c)); for (let i = 0; i < 5; i++) limb(c, 1.8 + i * 0.95, 0.8, 2 + i * 0.95, 1.6, 0.4, k("#ffe8c0"));
      for (let i = 0; i < 3; i++) glatt(c, [-1.6 + i * 1.1, -2.4 - i * 0.1, -1.6 + i * 1.1, -2.4 - i * 0.1, -3.6 + i * 0.9, -3.6 - i * 0.6, -5.2 + i * 1, -5.2 - i, -5.2 + i * 1, -5.2 - i, -2 + i * 1.1, -4 - i * 0.5, -0.4 + i * 1.1, -2.8], k(shade(d.c, 0.6))); /* Hornkranz */
      poly(c, [0.7, -1.6, 2.7, -0.8, 1.2, -0.2], k("#ffe04a")); limb(c, 0.2, -2.1, 3, -1.1, 0.6, k(shade(d.c, 0.6))); if (!flashOf(k)) glow(c, 1.7, -0.8, 2.4, "rgba(255,220,80,.65)");
      flame(c, -1.4, -1.6, 1.2, 3.6 + Math.sin(t * 11) * 1, k(d.t), -1);
      c.restore();
      const a = Q.kind === "lunge" ? swing(0.15, 0.1, 0.02) : 0.3, r = Q.kind === "lunge" ? (Q.ph === "pre" ? lp(5, 2, eo(Q.pre)) : Q.ph === "act" ? lp(2, 8, eo(Q.act)) : Q.ph === "post" ? lp(8, 5, Q.post) : 5) : 5;
      const h = hand(2.4, -12.6 + cr, a, r); const [hx2, hy2] = arm(c, k, 2.4, -12.6 + cr, h[0], h[1], 3, 3, 1.6, d.c);
      c.save(); c.translate(hx2, hy2); c.rotate(a * 0.4); limb(c, -8, 0, 10, 0, 0.9, k("#3a2a1a")); poly(c, [10, -1.2, 14, 0, 10, 1.2], k("#ffb040")); if (!flashOf(k)) glow(c, 12, 0, 3, "rgba(255,160,60,.6)"); c.restore();
    },
    /* Säureschnecke: großes Haus, schleimiger Leib, Augenstiele; zieht sich ins Haus zurück */
    slug(c, e, d, k, t, mv, ph) {
      const sh = Q.kind === "shell" && (Q.ph === "act" || Q.ph === "pre") ? (Q.ph === "pre" ? eo(Q.pre) : 1) : 0, cr = Q.ph === "pre" ? eo(Q.pre) : 0;
      const wav = mv ? Math.sin(ph) * 0.8 : Math.sin(t * 1.4) * 0.3;
      if (sh < 0.9) {
        const ext = 1 - sh;
        c.fillStyle = k(d.c); c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-4, -4 - wav, 4 * ext, -6); c.quadraticCurveTo(12 * ext, -6 + cr, 12 * ext + 1, -1); c.lineTo(12 * ext + 2, 0); c.closePath(); flaeche(c, -6, 1);
        c.fillStyle = k(shade(d.c, 1.25)); c.fillRect(-9, -1.4, 18 * ext + 2, 1.2);
        const mo = Q.ph ? 0.6 + charge() : 0.5 + Math.sin(t * 2) * 0.15; c.save(); c.translate(11 * ext, -2.6); c.scale(ext, ext); ell(c, 0.6, 0, 1.6, 1.1 + mo, k("#2a0c10"), 0.2); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; limb(c, 0.6 + Math.cos(a) * 1.5, Math.sin(a) * (1 + mo), 0.6 + Math.cos(a) * 0.7, Math.sin(a) * (0.35 + mo * 0.4), 0.4, k("#e8e8c0")); } c.restore(); /* Raspelmaul */
        for (const s of [0, 1]) { const ex = (8.4 + s * 2.4) * ext, ey = -11 * ext - 1 + Math.sin(t * 3 + s) * 0.8 - cr; line(c, [(5.6 + s) * ext, -5, (6 + s * 1.6) * ext, -8 * ext, ex, ey], 1, k(d.c)); circ(c, ex, ey, 1.15, k("#1c1c0c")); circ(c, ex + 0.35, ey, 0.6, k("#e8ff70")); if (!flashOf(k)) glow(c, ex, ey, 2.2, "rgba(220,255,90,.5)"); }
        for (let i = 0; i < 4; i++) limb(c, -7 + i * 4 * ext, -0.4, -7 + i * 4 * ext, 1 + Math.sin(t * 2 + i) * 0.4, 0.7, k(shade(d.c, 1.25)));
        if (Q.kind === "lob" && Q.ph === "pre") { circ(c, 13.4 * ext + 1, -3.4, 1.7 * cr + 0.4, k("#d8f070")); if (!flashOf(k)) glow(c, 13.4 * ext + 1, -3.4, 3 + cr * 3, "rgba(210,255,90,.7)"); }
      }
      /* Haus mit Spirale */
      c.save(); c.translate(-2 + sh * 2, -9 + sh * 2);
      for (let i = 0; i < 8; i++) { const a = PI * (0.9 + i * 0.145); poly(c, [Math.cos(a - 0.14) * 6.8, Math.sin(a - 0.14) * 6.4, Math.cos(a) * 10.4, Math.sin(a) * 9.8, Math.cos(a + 0.14) * 6.8, Math.sin(a + 0.14) * 6.4], k(shade(d.t, 0.7))); } /* Stacheln */
      ell(c, 0, 0, 7.4, 7, k(d.t)); ell(c, 0.6, 0.4, 5, 4.6, k(shade(d.t, 1.2))); ell(c, 1, 0.6, 2.8, 2.6, k(d.t)); circ(c, 1.2, 0.8, 1, k(shade(d.t, 0.7)));
      for (let i = 0; i < 3; i++) limb(c, -6 + i * 1.4, 2 + i, -4 + i * 1.6, 5.6, 0.5, k(shade(d.t, 0.65)));
      c.restore();
      if (!flashOf(k)) for (let i = 0; i < 2; i++) circ(c, -8 + i * 9 + Math.sin(t + i) * 2, -0.6, 0.9, "rgba(200,230,90,.55)");
    },
    /* Sturm-Mephit: kleiner Luftgeist mit Fledermausflügeln, Wirbelleib und Funkenaugen */
    mephit(c, e, d, k, t, mv, ph) {
      const cr = Q.ph === "pre" ? eo(Q.pre) : 0, fl = Math.sin(t * 16) * 4;
      if (!flashOf(k)) glow(c, 0, -7, 10 + cr * 6, "rgba(230,240,190,.35)");
      hautfluegel(c, -0.6, -9, -4.6, -13.4 + fl, [-9.4, -13 + fl, -10, -9 + fl * 0.6, -6, -6.8 + fl * 0.2], -2, -6.4, k(shade(d.c, 0.75)), k(shade(d.c, 0.5)));
      for (let i = 0; i < 3; i++) { c.strokeStyle = k(i % 2 ? d.c : shade(d.c, 1.25)); c.lineWidth = 0.9; c.beginPath(); c.arc(0, -3 + i * 0.6, 3.6 - i, t * 6 + i, t * 6 + i + 4); zug(c); }
      ell(c, 0, -8, 3, 3.4, k(d.c));
      hautfluegel(c, 0.6, -9, 4.6, -14.2 - fl, [9.4, -13.8 - fl, 10, -9.6 - fl * 0.6, 6, -7 - fl * 0.2], 2, -6.4, k(d.c), k(shade(d.c, 0.55)));
      c.save(); c.translate(0.8, -12.6); glatt(c, [-2.6, 0, -2, -2, 0, -2.6, 2, -1.8, 3.2, 0.2, 2.6, 1.6, 0.6, 2.6, -1.6, 1.8], k(d.c)); glatt(c, [-1.2, -1.8, -1.2, -1.8, -3.2, -3, -3.6, -5.4, -3.6, -5.4, -1.8, -4, 0.2, -2.4], k(shade(d.c, 0.7))); poly(c, [0.8, 1, 2.8, 0.7, 2.2, 1.8], k("#1c1a14"));
      poly(c, [0.5, -1.1, 2.3, -0.3, 0.9, 0.1], k(d.t)); if (!flashOf(k)) glow(c, 1.2, -0.4, 2, "rgba(255,250,190,.7)"); c.restore();
      const a = Q.kind === "gust" ? lp(0.6, -1.4, charge()) : Q.kind === "mark" ? lp(0.6, -2.4, charge()) : 0.7, h = hand(1.6, -9, a, 4);
      arm(c, k, 1.6, -9, h[0], h[1], 2.2, 2.2, 1, d.c);
      if (Q.kind === "mark" && Q.ph === "pre" && !flashOf(k)) { star4(c, h[0], h[1] - 1, 1.6 + cr * 2, "#fffbe0", t * 6); }
      if (Q.kind === "gust" && Q.ph === "pre") for (let i = 0; i < 3; i++) limb(c, 4 + i * 2, -12 + i * 3, 8 + i * 2 + cr * 3, -12 + i * 3, 0.5, k("#e8f0d8"));
    }
  });
  Object.assign(DEATH, { drummer: "fall", schildgoblin: "fall", kobold: "fall", cube: "splat", mimic: "flip", kenku: "fall", grimlock: "fall", ghoul: "fall", bellghost: "fade", myconid: "fall", drider: "flip", rustmonster: "flip", quasit: "drop", gargoyle: "crumbleBig", grindylow: "splat", firebat: "drop", salamander: "side", slug: "splat", mephit: "fade" });
  Object.assign(LEANF, { cube: 0.1, mimic: 0.35, drider: 0.3, rustmonster: 0.3, quasit: 0.4, gargoyle: 0.5, grindylow: 0.3, firebat: 0.3, slug: 0.15, mephit: 0.3, bellghost: 0.4, myconid: 0.6 });
  /* ---------- Pracht-Zusätze der neuen Gegner (Grafik-Runde 12, ab Stufe 2, nie bei lean) ----------
     Mehr Volumen und Sekundärbewegung: Gallertwürfel mit Tiefe, Glanzkante und Tropfen; Glutfledermaus mit Glutspur;
     Mephit mit Windfäden; Glockengeist mit Schleierfahnen; Myconid mit Sporen; Salamander mit Hitzeflimmern und Glut;
     Schnecke mit Schleimglanz; Rostmonster mit Rostflocken. Telegrafie: alle neuen Arten zeigen im Anlauf einen
     pulsierenden Warnhof am Boden (warm; „!!“-Angriffe rot). */
  const R12 = () => !lowGfx() && !(Z.gq && Z.gq.lean) && !(Z.gfx && Z.gfx.off && Z.gfx.off.gegnerpracht) && (!Z.gfx || !Z.gfx.lq || Z.gfx.lq() >= 2);
  const NEU12 = ["drummer", "schildgoblin", "kobold", "cube", "mimic", "kenku", "grimlock", "ghoul", "bellghost", "myconid", "drider", "rustmonster", "quasit", "gargoyle", "grindylow", "firebat", "salamander", "slug", "mephit"];
  const EXTRA12 = {
    cube(c, e, d, k, t) { const H = 22, W2 = 11, wob = Math.sin(t * 2.2) * 0.6;
      const g = c.createLinearGradient(0, -H, 0, 0); g.addColorStop(0, "rgba(220,250,190,.10)"); g.addColorStop(1, "rgba(40,80,30,.28)"); c.fillStyle = g; c.fillRect(-W2 + 0.6, -H + 0.6, W2 * 2 - 1.2, H - 0.6);
      c.fillStyle = "rgba(255,255,240,.35)"; c.fillRect(-W2 + 1 + wob * 0.6, -H + 2, 1, H - 5); c.fillRect(-W2 + 3 + wob * 0.6, -H + 1.2, 6, 0.8);
      for (let i = 0; i < 3; i++) { const u = ((t * 0.35 + i / 3) % 1); c.fillStyle = "rgba(170,220,140," + (0.6 * (1 - u)).toFixed(2) + ")"; c.beginPath(); c.ellipse(-6 + i * 6, u * 2.5, 0.8, 0.8 + u * 1.2, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = "rgba(230,255,210,.22)"; c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 3; i++) { const y = -H + 6 + i * 5 + Math.sin(t * 1.5 + i) * 1.2; c.moveTo(-W2 + 2, y); c.quadraticCurveTo(0, y - 1.5, W2 - 2, y + 0.5); } c.stroke(); },
    firebat(c, e, d, k, t) { if (Math.random() < 0.35) Z.fx.p({ x: e.x + e.w / 2 - e.face * 3, y: e.y + e.h - 4, vx: -e.face * 10 + (Math.random() - 0.5) * 10, vy: 10 + Math.random() * 10, life: 0.5, size: 1, col: Math.random() < 0.5 ? "#ffb040" : "#ff6a1a", kind: "glow", add: true });
      c.strokeStyle = "rgba(255,180,90,.35)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(0, -4); c.lineTo(-5, -8); c.moveTo(0, -4); c.lineTo(5, -8); c.stroke(); },
    mephit(c, e, d, k, t) { c.strokeStyle = "rgba(240,245,225,.45)"; c.lineWidth = 0.5; for (let i = 0; i < 3; i++) { const a0 = t * 5 + i * 2.1; c.beginPath(); c.ellipse(0, -7, 6 + i * 1.6, 3 + i, 0.3, a0, a0 + 1.6); c.stroke(); } },
    bellghost(c, e, d, k, t) { for (let i = 0; i < 3; i++) { const sw = Math.sin(t * 2 + i * 1.7) * 2; c.fillStyle = "rgba(230,225,215," + (0.18 - i * 0.04).toFixed(2) + ")"; c.beginPath(); c.moveTo(-5 + i * 3, -6); c.quadraticCurveTo(-6 + i * 3 + sw, 2, -4 + i * 3 + sw * 1.6, 6 + i * 2); c.lineTo(-2 + i * 3, -6); c.fill(); } },
    myconid(c, e, d, k, t) { if (Math.random() < 0.12) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * 10, y: e.y + 4, vx: (Math.random() - 0.5) * 8, vy: -6 - Math.random() * 8, life: 1.6, size: 1.1, col: Math.random() < 0.5 ? "#e8c8d8" : "#d8e8b0", kind: "glow", g: -4, add: true });
      c.fillStyle = "rgba(255,240,245,.25)"; c.beginPath(); c.ellipse(-2, -19, 4, 1.2, -0.2, 0, Math.PI * 2); c.fill(); },
    salamander(c, e, d, k, t) { if (Math.random() < 0.25) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * 8, y: e.y + 2, vx: (Math.random() - 0.5) * 6, vy: -20 - Math.random() * 20, life: 0.7, size: 0.9, col: "#ffc060", kind: "glow", add: true });
    },
    slug(c, e, d, k, t) { c.fillStyle = "rgba(240,255,200,.35)"; c.beginPath(); c.ellipse(2, -4.6, 6, 0.8, -0.1, 0, Math.PI * 2); c.fill(); c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(-4.5, -12.5, 2.2, 1, -0.6, 0, Math.PI * 2); c.fill(); },
    rustmonster(c, e, d, k, t, mv) { if (mv && Math.random() < 0.2) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * e.w, y: e.y + e.h * 0.4, vx: (Math.random() - 0.5) * 20, vy: -10, life: 0.6, size: 1, col: Math.random() < 0.5 ? "#a0501e" : "#c87a3a", kind: "shard", g: 300 }); }
  };
  /* ---------- Ältere Gegner (Grafik-Runde 13, ab Stufe 2, nie lean) ----------
     Gleiche Telegrafie wie die neuen Arten (Warnhof am Boden im Anlauf) und etwas Sekundärbewegung: Skelette mit
     glimmenden Augenhöhlen und Knochenstaub, Zombies mit Fliegenschwarm, Kuo-Toa mit Wassertropfen und Glanz,
     Ratten mit zuckendem Schwanzstaub. */
  const OLD13X = {
    skel(c, e, d, k, t, mv) { c.fillStyle = "rgba(160,255,190," + (0.35 + 0.2 * Math.sin(t * 3)).toFixed(2) + ")"; c.beginPath(); c.arc(1.6, -e.h + 4.2, 1.6, 0, Math.PI * 2); c.fill(); if (mv && Math.random() < 0.15) Z.fx.p({ x: e.x + e.w / 2, y: e.y + e.h - 2, vx: (Math.random() - 0.5) * 12, vy: -8, life: 0.5, size: 1, col: "#d8d0bc", kind: "dot", g: 80 }); },
    zombie(c, e, d, k, t) { c.fillStyle = "rgba(20,16,12,.8)"; for (let i = 0; i < 4; i++) { const a = t * (4 + i) + i * 1.7, r = 6 + i * 1.5; c.fillRect(Math.cos(a) * r, -e.h + 2 + Math.sin(a * 1.3) * 3, 1, 0.8); } },
    kuotoa(c, e, d, k, t) { c.fillStyle = "rgba(230,255,240,.28)"; c.beginPath(); c.ellipse(-1.5, -e.h * 0.6, 1.2, e.h * 0.18, 0.1, 0, Math.PI * 2); c.fill(); if (Math.random() < 0.05) Z.fx.p({ x: e.x + e.w / 2 + (Math.random() - 0.5) * e.w, y: e.y + e.h * 0.5, vx: 0, vy: 10, life: 0.6, size: 1, col: "#b8e0c8", kind: "drop", g: 400 }); },
    goblin(c, e, d, k, t, mv) { const hy = -e.h + 6.5; c.fillStyle = "rgba(255,230,90," + (0.5 + 0.3 * Math.sin(t * 5)).toFixed(2) + ")"; c.beginPath(); c.arc(2.6, hy, 0.7, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(255,240,200,.25)"; c.beginPath(); c.ellipse(-1.5, hy - 1.5, 2.2, 0.8, -0.3, 0, Math.PI * 2); c.fill();
      if (mv && Math.random() < 0.12) Z.fx.p({ x: e.x + e.w / 2 - e.face * 4, y: e.y + e.h - 1, vx: -e.face * 14, vy: -10, life: 0.4, size: 1.2, col: Z.dustCol || "#8a7a70", kind: "dot", g: 80 }); },
    human(c, e, d, k, t, mv) { const sw = mv ? Math.sin(t * 9) : Math.sin(t * 1.6) * 0.5, col = d.c || "#6a2020";
      c.fillStyle = col; for (let i = 0; i < 3; i++) { const x = -4 + i * 3.2; c.beginPath(); c.moveTo(x, -3); c.lineTo(x + 2.6, -3); c.lineTo(x + 1.4 + sw * (0.8 + i * 0.3), 0.4 + (i % 2) * 0.6); c.fill(); }
      c.fillStyle = "rgba(255,230,200,.10)"; c.fillRect(-4.5, -e.h * 0.62, 1.2, e.h * 0.5);
      if (/robe|adept|kult/i.test(JSON.stringify(d.n || ""))) { const a = 0.25 + 0.2 * Math.sin(t * 2.2); c.strokeStyle = "rgba(255,190,110," + a.toFixed(2) + ")"; c.lineWidth = 0.4; c.beginPath(); c.arc(0.4, -e.h * 0.55, 1.6, 0, Math.PI * 2); c.moveTo(0.4, -e.h * 0.55 - 2.2); c.lineTo(0.4, -e.h * 0.55 + 2.2); c.stroke(); } },
    rat(c, e, d, k, t, mv) { if (mv && Math.random() < 0.12) Z.fx.p({ x: e.x + e.w / 2 - e.face * e.w * 0.5, y: e.y + e.h - 1, vx: -e.face * 10, vy: -6, life: 0.4, size: 1, col: Z.dustCol || "#8a7a70", kind: "dot", g: 60 }); }
  };
  /* Jede Gestalt bekommt dieselbe Vorwarnung am Boden (Warnhof im Anlauf) und, wo vorhanden, ihren Zusatz */
  for (const sh of Object.keys(SHAPES)) {
    const f0 = SHAPES[sh], zusatz = NEU12.includes(sh) ? EXTRA12[sh] : OLD13X[sh]; if (sh === "dummy" || typeof f0 !== "function") continue;
    SHAPES[sh] = function (c, e, d, k, t, mv, ph) {
      const on = d && R12() && !flashOf(k) && e && !e.dead;
      if (on && Q.ph === "pre" && !d.fly) { const a = 0.25 + 0.25 * Math.sin(t * 18), red = e.act && e.act.a && (e.act.a.glyph === "!!" || e.act.a.unblockable), w = Math.max(8, e.w * 0.9); c.fillStyle = red ? "rgba(255,70,50," + (a * (0.6 + Q.pre * 0.6)).toFixed(2) + ")" : "rgba(255,190,90," + (a * (0.5 + Q.pre * 0.5)).toFixed(2) + ")"; c.beginPath(); c.ellipse(0, -0.5, w * (0.7 + Q.pre * 0.5), 1.8, 0, 0, Math.PI * 2); c.fill(); }
      const r = mitTusche(1, f0, this, arguments);
      if (on && zusatz) { c.save(); try { zusatz(c, e, d, k, t, mv, ph); } catch (err) { } c.restore(); }
      return r;
    };
    SHAPES[sh]._w85 = [f0, zusatz]; // W85: Hülle → innere Gestalt (für shapeDeps)
  }
  /* Trainingspuppe im Lager */
  SHAPES.dummy = function (c, e, d, k, t) {
    const wob = Math.sin(t * 9) * (e.flash > 0 || e.wob > 0 ? 0.25 : 0.02);
    c.rotate(wob);
    limb(c, 0, 0, 0, -26, 2.6, k("#6a4a2a")); limb(c, -9, -18, 9, -18, 2.4, k("#6a4a2a"));
    ell(c, 0, -15, 6, 8, k("#b09a6a")); circ(c, 0, -27, 4.5, k("#c8b080"));
    c.strokeStyle = k("#7a6a4a"); c.lineWidth = 0.6; for (let i = -4; i <= 4; i += 2) { c.beginPath(); c.moveTo(i, -21); c.lineTo(i * 1.2, -9); c.stroke(); }
    limb(c, -6, -12, 6, -12, 1, k("#5a3a1a"));
    c.fillStyle = k("#8a1a1a"); c.fillRect(-2.5, -28, 5, 1.2); c.fillRect(-0.6, -30, 1.2, 5);
    for (let i = -1; i <= 1; i += 2) poly(c, [i * 9, -19, i * 11, -18, i * 9, -17], k("#c8b080"));
  };
  Z.SHAPES = SHAPES;

  /* ---------- Hilfen der Gestalten ---------- */
  const SHADE = new Map();
  /* Farbe abdunkeln (f<1) oder aufhellen (f>1); nur #rgb/#rrggbb, sonst unverändert */
  function shade(col, f) {
    f = f == null ? 0.72 : f;
    const key = col + f; let r = SHADE.get(key); if (r) return r;
    if (typeof col !== "string" || col[0] !== "#") return col;
    let h = col.slice(1); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16); if (isNaN(n)) return col;
    const ch = v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
    r = "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => ch(v).toString(16).padStart(2, "0")).join("");
    if (SHADE.size > 600) SHADE.clear(); SHADE.set(key, r); return r;
  }
  const flashOf = k => k("#000") !== "#000";
  function humanWeapon(d) {
    if (d.bow) return "bow"; if (d.xbow) return "xbow"; if (d.staff) return "staff"; if (d.spear) return "spear";
    if (d.bottle) return "bottle"; if (d.mace) return "mace"; if (d.scim) return "scim"; if (d.sword) return "sword"; if (d.bald) return "torch";
    if (d.chain === 1 || (d.atks && d.atks.some(a => a.k === "pull"))) return "chain"; return "sword";
  }
  /* Skelett zerfällt: Knochen fallen auseinander, Schädel kullert */
  function skelCrumble(c, k, dt, bone, bone2, bow) {
    const g = (v0, y0, tt) => Math.min(0, y0 + v0 * tt + 260 * tt * tt);
    const tt = Math.min(dt, 0.6);
    const parts = [[-2, -6, -1, -15, 1.4, 4], [2, -6, 1.6, -10, 1.4, -3], [0, -14, -2.4, -20, 1.6, 2], [-1, -17, 3, -25, 1.2, -5], [1, -12, -3.6, -12, 1.2, 6]];
    for (const [x, y, vx, vy, w, rs] of parts) {
      const px = x + vx * tt * 6, py = g(vy, y, tt);
      c.save(); c.translate(px, py - 0.6); c.rotate(rs * tt); limb(c, -2.6, 0, 2.6, 0, w, k(bone)); c.restore();
    }
    const sx = 1 + tt * 14, sy = g(-30, -21, tt) - 2.6;
    c.save(); c.translate(sx, sy); c.rotate(tt * 8); circ(c, 0, 0, 2.8, k(bone)); c.fillStyle = k("#1a1010"); c.fillRect(0.6, -0.8, 1.2, 1.2); c.fillRect(-1.2, -0.8, 1, 1); c.restore();
    if (!bow) { c.save(); c.translate(6 + tt * 6, -1); c.rotate(0.1); poly(c, [-1, -0.8, 9, -0.6, 11, 0.2, 9, 0.8, -1, 0.8], k("#9a9282")); c.restore(); }
  }
  /* Golem zerbricht in Steinblöcke, die Runenglut erlischt */
  function golemCrumble(c, k, dt, d) {
    const tt = Math.min(dt, 0.8);
    const blocks = [[-6, -20, -20, -60, 5], [6, -20, 24, -70, 5], [0, -28, 4, -90, 4], [-4, -10, -10, -20, 4], [4, -10, 12, -26, 4], [9, -18, 30, -40, 3]];
    for (const [x, y, vx, vy, r] of blocks) {
      const px = x + vx * tt, py = Math.min(-r * 0.7, y + vy * tt + 300 * tt * tt);
      c.save(); c.translate(px, py); c.rotate(vx * tt * 0.05); poly(c, [-r, -r * 0.8, r, -r, r * 1.1, r * 0.8, -r * 0.9, r], k(d.c)); poly(c, [-r, -r * 0.8, 0, -r * 0.9, -r * 0.2, r * 0.9, -r * 0.9, r], k(shade(d.c))); c.restore();
    }
    const gk = Math.max(0, 1 - dt * 2);
    if (gk > 0) glow(c, 0, -15, 12 * gk, "rgba(255,170,60,.6)");
  }

  /* ======================= GEFÄHRTEN ======================= */
  /* Rex, Friedrichs Hund, wie auf seinem Bild (rex.jpg): schwarzes Fell, weiße Blesse und Halskrause, rostbraune Backen und Läufe, Bernsteinaugen,
     Lederharnisch mit Silberanhänger. run: Laufphase (0 = steht), sit: sitzt */
  Z.drawRex = function (c, x, y, face, t, run, sit) {
    const FELL = "#3a3032", DUNKEL = "#241c1e", HELL = "#ece4d6", ROST = "#b06a2a", LEDER = "#6a4224", w = run ? run * PI : 0, b = run ? Math.sin(w) : 0, atem = Math.sin(t * (run ? 9 : 3)) * 0.25, wedel = Math.sin(t * 14) * (sit ? 1.6 : 2.2);
    c.save(); c.translate(x, y); c.scale(face, 1);
    const bein = (hx, hy, p, hinten, col) => {
      let fx = hx + (run ? Math.sin(w + p) * 3.2 : hinten ? -0.6 : 0.4), fy = run ? -Math.max(0, Math.cos(w + p)) * 1.8 : 0;
      const [kx, ky, ax, ay] = ik(hx, hy, fx, fy - 0.7, hinten ? 3 : 2.9, 3.1, hinten ? -1 : 1); limb(c, hx, hy, kx, ky, hinten ? 2.7 : 2, col); limb(c, kx, ky, ax, ay, 1.4, ROST); ell(c, ax + 0.7, ay + 0.35, 1.5, 0.75, HELL);
    };
    const hub = run ? -Math.abs(Math.cos(w)) * 0.7 : 0;
    if (sit) {
      /* sitzt: Rücken steil, Hinterlauf angewinkelt, Rute wischt über den Boden */
      glatt(c, [-5.4, -2.4, -8.6, -1.6 + wedel * 0.2, -12, -3.4 + wedel * 0.5, -13, -5 + wedel * 0.6, -13, -5 + wedel * 0.6, -10.6, -0.8 + wedel * 0.3, -6, 0], DUNKEL);
      limb(c, 2, -6, 2.4, -0.8, 1.7, "#8a5222"); ell(c, 3, -0.4, 1.5, 0.75, HELL);
      glatt(c, [-6.6, -0.6, -6.8, -4.4, -4.4, -8.6, -0.6, -12.4 - atem, 3.2, -12.6 - atem, 5, -9.4, 4, -5.4, 1.2, -2, -1.6, -0.3], FELL);
      poly(c, [0.8, -13, 5, -12.4, 6, -9.4, 5, -9.2, 5.4, -6.8, 4, -7.4, 3.6, -4.8, 2.4, -6.8, 1.2, -5.8, 0.8, -8.6], HELL); limb(c, 0.6, -9.6, 5, -7.6, 1.2, LEDER); poly(c, [3.6, -7.8, 4.6, -7.4, 4.2, -5], "#c8ccd0"); ell(c, -3.6, -3, 3.2, 2.9, FELL); ell(c, -1.8, -0.5, 2.4, 0.8, HELL);
      limb(c, 3.2, -6.4, 3.8, -0.8, 1.8, ROST); ell(c, 4.6, -0.4, 1.6, 0.8, HELL);
    } else {
      glatt(c, [-6, -8.6 + hub, -8.6, -10.4 + hub + wedel * 0.3, -11, -13.6 + wedel, -12.4, -14.6 + wedel, -12.4, -14.6 + wedel, -10, -10 + wedel * 0.5 + hub, -6.4, -6.6 + hub], DUNKEL);
      bein(-4.6, -6 + hub, PI * 0.9, true, DUNKEL); bein(3, -5.8 + hub, 0.2, false, DUNKEL);
      glatt(c, [-7.2, -6.6 + hub, -6.6, -9.6 + hub, -2.6, -10.2 + hub - atem, 1.6, -10.4 + hub, 5, -11.4 + hub, 6.4, -9 + hub, 5.2, -5.4 + hub, 2.4, -4 + hub, -1.6, -5 + hub + atem, -5, -4.8 + hub], FELL);
      glatt(c, [-6, -9 + hub, -2.4, -10 + hub, 2, -10.2 + hub, 1, -8.4 + hub, -3, -8.2 + hub], DUNKEL); poly(c, [2.4, -10.6 + hub, 6.4, -10.8 + hub, 7.4, -8 + hub, 6.2, -7.8 + hub, 6.4, -5.4 + hub, 5, -6 + hub, 4.2, -3.6 + hub, 3.2, -5.4 + hub, 2, -4.6 + hub, 1.8, -7.6 + hub], HELL); /* Halskrause */
      limb(c, 1.6, -10 + hub, 3, -5 + hub, 1.2, LEDER); limb(c, 3, -7.6 + hub, 6.2, -6.8 + hub, 1.1, LEDER); poly(c, [5, -6.6 + hub, 6, -6.4 + hub, 5.6, -4 + hub], "#c8ccd0");
      bein(-3.4, -5.8 + hub, 0, true, FELL); bein(4, -5.6 + hub, PI, false, FELL);
    }
    /* Kopf */
    const hx = sit ? 3.4 : 6.2, hy = (sit ? -15.2 + Math.sin(t * 2) * 0.3 : -13 + b * 0.5 + hub), hechelt = run || sit ? 0.5 + 0.5 * Math.sin(t * 12) : 0, zu = Math.sin(t * 1.1) > 0.985;
    c.save(); c.translate(hx, hy); c.rotate(sit ? Math.sin(t * 0.7) * 0.08 : run ? 0.08 : 0);
    glatt(c, [-3.4, 1, -1.6, 4.4, 1.6, 3.4, 0.6, 0.4], FELL); poly(c, [-2.2, 1.8, -1.6, 5, -0.4, 3.8, 0.4, 5.4, 1.4, 3.8, 2.6, 4.6, 2.4, 1.6], HELL);
    glatt(c, [-1.6, -2, -3.2, -4.8, -2.8, -7, -2.8, -7, -0.8, -5.6, 0.4, -3], DUNKEL); /* Ohr hinten */
    if (hechelt) { poly(c, [2, 1.2, 5.2, 1, 4.6, 2 + hechelt, 2.2, 2.2 + hechelt], "#3a1414"); glatt(c, [3, 1.4, 4.6, 1.3, 4.8, 3 + hechelt * 1.2, 3.8, 3.8 + hechelt * 1.3, 3.1, 2.8 + hechelt], "#d85a6a"); }
    glatt(c, [0.2, 1.4, 2.4, 1.9 + hechelt, 4.8, 1.6 + hechelt, 4.4, 2.5 + hechelt, 1.8, 2.9 + hechelt * 0.8], HELL);
    glatt(c, [-3, -0.4, -2, -2.8, 0.6, -3.5, 2.4, -2.5, 3.4, -1.2, 5.8, -0.8, 6.2, 0.4, 5.2, 1.4, 2.6, 1.5, 0, 2, -2.2, 1.4], FELL);
    glatt(c, [-1.8, 0.2, 0.4, -0.2, 2, 0.4, 2, 1.5, 0, 2, -1.8, 1.4], ROST); /* Backe */
    glatt(c, [1.6, -2.9, 2.6, -2.4, 3.6, -1.1, 5.8, -0.7, 6, 0.4, 5.2, 1.3, 3, 1.4, 2.6, 0.2, 2.6, -1], HELL); ell(c, 6, -0.7, 0.95, 0.8, "#120c0c"); /* Blesse bis zur Nase */
    glatt(c, [-1, -2.6, -1, -4.8, 0.8, -7.4, 0.8, -7.4, 2, -5.2, 1.6, -2.8], FELL); poly(c, [-0.2, -3.2, 0.7, -6, 1.1, -3.2], ROST); /* Ohr vorn, innen rostbraun */
    if (zu) limb(c, 1.2, -1.2, 2.3, -1.1, 0.4, "#120a08"); else { circ(c, 1.75, -1.15, 0.72, "#e09a34"); circ(c, 1.9, -1.15, 0.38, "#120a08"); } ell(c, 1.5, -2.3, 0.7, 0.4, ROST, 0.2);
    c.restore();
    c.restore();
  };
  Z.drawAlly = function (c, a, t) {
    if (a.kind === "rex") { Z.drawRex(c, a.x + a.w / 2, a.y + a.h, a.face, t, a.run, false); return; }
    if (a.kind === "illusion") {
      c.save(); c.globalAlpha = 0.6 + 0.2 * Math.sin(t * 8); c.translate(a.x + a.w / 2, a.y + a.h); c.scale(0.28, 0.28);
      SHAPES.demogorgon(c, a, {}, x => x, t, false, 0, 0); c.restore();
    }
  };

  /* Lager-Figuren (Barradin, Friedrich, Echo, Nundro). Köpfe der drei Gefährten: dieselben wie im Lauf (schwung91.js), damit jeder überall gleich aussieht */
  function kopfVon(c, id, t, blinzelt) {
    const H = Z.schwung91 && Z.schwung91.hautObj(id); if (!H) { gesicht(c, "#e0b890", { blinzelt }); return; }
    c.save(); c.scale(1 / 1.12, 1 / 1.12); c.translate(-1, 4); H.kopf(c, blinzelt ? { anim: { blink: 1 } } : null, 0, t, 1, 0, false, Math.sin(t * 1.3) * 0.12, 0, null); c.restore();
  }
  Z.drawNPC = function (c, id, x, y, t, face) {
    c.save(); c.translate(x, y); c.scale(face || 1, 1);
    const breathe = Math.sin(t * 2) * 0.4, blinzelt = Math.sin(t * 1.1 + (id ? id.charCodeAt(0) : 0)) > 0.985;
    c.save(); c.globalAlpha *= 0.25; ell(c, 0, 0.4, 6, 1.3, "#000"); c.restore();
    if (id === "B") { /* Barradin: Elf, Barde mit Laute, wippt im Takt */
      const beat = Math.abs(Math.sin(t * 4)) * 0.5;
      limb(c, -2, -10, -2.4, 0, 2.6, "#241d20"); limb(c, 2, -10, 2.6 + beat * 0.6, 0, 2.6, "#332a2c");
      ell(c, -2.2, -0.2, 1.8, 0.9, "#2a1a1a"); ell(c, 3, -0.2 - beat * 0.4, 1.8, 0.9, "#3a2420");
      /* Umhang */
      poly(c, [-3.6, -20 - breathe, -6.4 + Math.sin(t * 1.6) * 0.6, -6, -3, -7], "#8a3a2a");
      poly(c, [-4.2, -10, 4.2, -10, 5, -6, 2.6, -7, 0, -5.4, -2.6, -7, -5, -6], "#2e2624"); limb(c, -4.4, -6.8, -2.4, -7.4, 0.5, "#d8a648"); limb(c, 2.6, -7.4, 4.6, -6.8, 0.5, "#d8a648"); wams(c, -20 - breathe, -10.4, 4.3, "#2e2624", "#1a1412");
      for (let i = 0; i < 2; i++) { limb(c, -0.6, -17.6 + i * 2.8, 1.8, -16 + i * 2.8, 0.6, "#d8a648"); limb(c, 1.8, -16 + i * 2.8, 4, -17.4 + i * 2.8, 0.6, "#d8a648"); }
      limb(c, -4, -12, 4, -12, 1, "#e5b454"); circ(c, 1.6, -12, 0.8, "#ffe08a");
      limb(c, -1, -19.6 - breathe, 3.4, -13, 0.6, "#e5b454");
      /* Kopf */
      c.save(); c.translate(0.5, -23 - breathe); c.rotate(Math.sin(t * 4) * 0.06);
      kopfVon(c, "B", t, blinzelt);
      c.restore();
      /* Laute und spielende Hände */
      c.save(); c.translate(1.6, -15); c.rotate(-0.5);
      ell(c, 0, 0, 4.6, 3.6, "#a06a30"); ell(c, -0.4, 0, 3.6, 2.6, "#c08040"); circ(c, 0.4, 0, 1.2, "#3a2010");
      limb(c, 3, -0.8, 11, -4, 1.4, "#6a4a2a"); limb(c, 10.4, -3.8, 12, -4.6, 1.8, "#4a2a1a");
      for (let i = -1; i <= 1; i++) limb(c, -2.6, i * 0.5, 11, -4 + i * 0.3, 0.2, "rgba(255,240,200,.7)");
      c.restore();
      aermel(c, -2, -19 - breathe, 6.6, -18.6 + Math.sin(t * 1.5) * 0.6, 1.8, "#241d1b", "#e8c0a0");
      const st = Math.sin(t * 8) * 1.4;
      aermel(c, 1, -18.4 - breathe, 2.8, -13.6 + st, 1.8, "#3e332e", "#e8c0a0");
      /* schwebende Noten */
      for (let i = 0; i < 2; i++) { const p = (t * 0.5 + i * 0.5) % 1; c.save(); c.globalAlpha *= Math.sin(p * PI) * 0.8; const nx = 6 + p * 6 + Math.sin(p * 9 + i) * 1.4, ny = -18 - p * 12; circ(c, nx, ny, 0.9, "#ffd27a"); limb(c, nx + 0.8, ny, nx + 0.8, ny - 3, 0.4, "#ffd27a"); c.restore(); }
    } else if (id === "G") { /* Friedrich: Waldläufer mit Bogen, prüft einen Pfeil */
      limb(c, -2, -10, -2, 0, 3, "#3a3020"); limb(c, 2, -10, 2.4, 0, 3, "#4a4028");
      ell(c, -1.6, -0.2, 2, 0.9, "#2a1e14"); ell(c, 3, -0.2, 2, 0.9, "#3a2a1a");
      /* Köcher */
      c.save(); c.translate(-3.6, -16); c.rotate(-0.3); poly(c, [-1.4, -4, 1.4, -4, 1.2, 4, -1.2, 4], "#5a3a22"); for (let i = 0; i < 3; i++) { limb(c, -0.8 + i * 0.8, -4, -1 + i, -7, 0.5, "#c8a070"); poly(c, [-1.6 + i, -7, -1 + i, -8.4, -0.4 + i, -7], "#e8e0d0"); } c.restore();
      poly(c, [-4.3, -10, 4.3, -10, 5, -5.6, 1.6, -6.6, 0, -5.4, -2, -6.6, -4.8, -5.6], "#4a5a34"); wams(c, -20 - breathe, -10.4, 4.4, "#5e4128", "#432d1b"); for (let i = 0; i < 4; i++) limb(c, 1.6, -18 + i * 1.8, 3.2, -17.6 + i * 1.8, 0.4, "#c8a060");
      limb(c, -4, -13, 4, -13, 1, "#6a4a2a"); limb(c, -3.6, -20 - breathe, 3.6, -11, 0.8, "#33210f");
      for (let i = 0; i < 7; i++) { const x = -4.4 + i * 1.5; poly(c, [x - 1, -20.6 - breathe, x - 0.8, -17.6 - (i % 2) * 0.8 - breathe, x, -18.8 - breathe, x + 0.9, -17.4 + (i % 2) * 0.5 - breathe, x + 1.1, -20.6 - breathe], i % 2 ? "#8a7458" : "#a48c6c"); } /* Pelzkragen */
      c.save(); c.translate(0.5, -23 - breathe);
      kopfVon(c, "G", t, blinzelt);
      c.restore();
      /* Bogen in der hinteren Hand, Pfeil in der vorderen (dreht ihn prüfend) */
      c.save(); c.translate(-4, -16); weapon(c, "bow", "#7a5a30", t, 0); c.restore();
      aermel(c, -2.4, -18.8 - breathe, -4, -15, 1.8, "#3c4a30", "#e0b48c");
      const tw = Math.sin(t * 1.3) * 0.4;
      aermel(c, 1.4, -18.8 - breathe, 4.8, -15.4, 1.8, "#5a6e40", "#e0b48c");
      c.save(); c.translate(4.8, -15.4); c.rotate(-0.9 + tw); limb(c, -4, 0, 5, 0, 0.6, "#c8a070"); poly(c, [5, -1, 7, 0, 5, 1], "#d8d0c8"); poly(c, [-4, -1, -2.4, 0, -4, 1], "#c03a2a"); c.restore();
    } else if (id === "E") { /* Echo: gehörnter Druide, sitzt auf Goldsack */
      ell(c, 0, -3, 7.4, 4.2, "#6a5a3a"); ell(c, -1, -4, 5, 2.4, "#7a6a48"); limb(c, -1, -7, 1, -6, 1, "#4a3a22");
      for (const [cx2, cy2] of [[-4, -6], [3, -6.5], [5.6, -2], [-6, -1.6]]) { circ(c, cx2, cy2, 1.8, "#e5b454"); circ(c, cx2 - 0.4, cy2 - 0.4, 0.7, "#fff0a0"); }
      if (Math.sin(t * 2.3) > 0.97) glow(c, 3, -7, 4, "rgba(255,230,140,.8)");
      limb(c, -2, -6, 2, -1, 2.4, "#d8d0c0"); limb(c, 2, -6, 5, -1.4, 2.4, "#e8e0d0");
      wams(c, -17 - breathe, -6.6, 4.1, "#dcd8d0", "#b4aea2"); limb(c, -4, -7.4, 4, -7.6, 1.8, "#4a3426"); circ(c, 2.6, -7.5, 0.9, "#a89a84");
      for (let i = 0; i < 6; i++) { const x = -4 + i * 1.6; poly(c, [x - 1, -17.8 - breathe, x - 0.9, -14.6 - (i % 2) * 0.9 - breathe, x, -16 - breathe, x + 0.9, -14.4 + (i % 2) * 0.5 - breathe, x + 1.1, -17.8 - breathe], i % 2 ? "#e4e0d6" : "#f6f2ea"); } poly(c, [2.2, -14, 3, -12.8, 2.2, -11, 1.4, -12.8], "#fff6e0");
      limb(c, -3, -10, 3, -10, 1, "#5a8a4a"); for (let i = 0; i < 3; i++) ell(c, -2 + i * 2, -10, 0.9, 0.6, "#7ab060", 0.5);
      c.save(); c.translate(0.5, -20 - breathe); c.rotate(Math.sin(t * 0.8) * 0.06);
      kopfVon(c, "E", t, blinzelt);
      c.restore();
      aermel(c, -2.2, -15.6 - breathe, -5, -10, 1.8, "#beb8ac", "#d0b49c");
      c.save(); c.translate(4, -12); c.rotate(-0.6 + Math.sin(t * 1.3) * 0.1);
      limb(c, -2, 0, 3, 0, 1.8, "#e8e0d0"); circ(c, 4, 0, 1.6, "#ffd27a"); glow(c, 4, 0, 5 + Math.sin(t * 3) * 1, "rgba(255,210,120,.5)");
      c.restore();
    } else if (id === "A") { /* Nundro an der Schmiede */
      limb(c, -2.5, -7, -2.8, 0, 3.6, "#3a2a20"); limb(c, 2.5, -7, 2.8, 0, 3.6, "#3a2a20");
      ell(c, -2.6, -0.2, 2.2, 1, "#1a1410"); ell(c, 3, -0.2, 2.2, 1, "#2a2018");
      wams(c, -15 - breathe, -6.4, 5.8, "#5a4030", "#3e2a20");
      poly(c, [-4, -6, 4, -6, 4, -14, -4, -14], "#8a6a4a"); limb(c, -4, -14, -2, -16 - breathe, 0.6, "#5a3a22"); limb(c, 4, -14, 2, -16 - breathe, 0.6, "#5a3a22");
      c.save(); c.translate(0.6, -17.6 - breathe); gesicht(c, "#d8a888", { gross: 1.12, blinzelt, mund: false, braue: 0.2, brauenfarbe: "#1c1414" });
      glatt(c, [-2.6, 0.4, -0.4, 1.6, 1.6, 1.2, 4, 1.7, 4.2, 4.6, 3, 8.4, 1.6, 10.4, 0.2, 8, -2, 5], "#2a2020"); limb(c, 1.8, 4.6, 1.7, 9, 0.5, "#4a3a30"); limb(c, 0.4, 4, 0.8, 7.4, 0.4, "#4a3a30"); circ(c, 1.7, 9.6, 0.7, "#c8903a"); limb(c, 2.2, 2.5, 3.3, 2.3, 0.4, "#5a2a20");
      glatt(c, [-4.2, -0.6, -3.8, -3.2, -1.4, -4.6, 1.8, -4.5, 4, -3, 4.4, -1.4, 0, -1.9], "#3a3036"); limb(c, -4.2, -1, 4.6, -1.5, 0.8, "#54484e"); c.restore();
      const ham = Math.sin(t * 4), hit = ham > 0.92;
      c.save(); c.translate(4, -13); c.rotate(-1.6 + Math.max(0, ham) * 1.3); c.scale(0.62, 0.62); weapon(c, "hammer", "#e5a43a", t); c.restore();
      aermel(c, 1.6, -14.4 - breathe, 4, -13, 2.1, "#d8a888", "#d8a888");
      if (hit) { glow(c, 11, -6, 6, "rgba(255,170,60,.8)"); for (let i = 0; i < 4; i++) limb(c, 11, -6, 11 + Math.cos(i * 1.3 - 2) * 4, -6 + Math.sin(i * 1.3 - 2) * 4, 0.5, "#ffd27a"); }
    }
    c.restore();
  };
  /* Ezekiel, Gefährten und Lagerbewohner im selben Strich wie Gegner und Bosse, nur feiner */
  { const f = Z.drawNPC; Z.drawNPC = function (c, id, x, y, t, face) { Z.plastik.person(c, x, y, face, g => f(g, id, 0, 0, t, 1)); }; }
  for (const [n, st] of [["drawPlayer", 0.5], ["drawNPC", 0.7], ["drawRex", 0.7], ["drawAlly", 0.7]]) { const f = Z[n]; Z[n] = function () { return mitTusche(st, f, this, arguments); }; }
  /* Stufe 0: Lager-/Ereignis-Figuren und Rex aus dem Sprite-Zwischenspeicher (reine Funktionen der Zeit) */
  {
    const npc0 = Z.drawNPC, rex0 = Z.drawRex, NPCN = 48;
    const sprOk = c => Z.gq && Z.gq.lean && !Z.sprOff && c.canvas && c.canvas.id === "cv" && Z.gfx;
    Z.drawNPC = function (c, id, x, y, t, face) {
      if (sprOk(c)) {
        sprTick();
        const ps = Math.max(1, Math.round(Z.gfx.scale * 4) / 4), b = ((((t % TAU) + TAU) % TAU) / TAU * NPCN) | 0, qt = b * TAU / NPCN;
        c.save(); c.translate(x, y); c.scale(face || 1, 1);
        const ok = partSpr(c, "N|" + id + "|" + ps + "|" + b, 22, 22, 42, 8, ps, g => npc0(g, id, 0, 0, qt, 1));
        c.restore();
        if (ok) return;
      }
      return npc0.apply(this, arguments);
    };
    Z.drawRex = function (c, x, y, face, t, run, sit) {
      if (!sit && sprOk(c)) {
        sprTick();
        const ps = Math.max(1, Math.round(Z.gfx.scale * 4) / 4), rb = run ? ((((run % 2) + 2) % 2) * 4) | 0 : -1, wp = TAU / 14, wb = ((((t % wp) + wp) % wp) / wp * 6) | 0;
        c.save(); c.translate(x, y); c.scale(face, 1);
        const ok = partSpr(c, "R|" + ps + "|" + rb + "|" + wb, 16, 18, 22, 4, ps, g => rex0(g, 0, 0, 1, (wb + 0.5) * wp / 6, rb < 0 ? 0 : (rb + 0.5) / 4, false));
        c.restore();
        if (ok) return;
      }
      return rex0.apply(this, arguments);
    };
  }

  /* ======================= SYMBOLE (für HUD/Menüs) ======================= */
  Z.drawIcon = function () { return Z.draw.mitTusche(0.8, symbol, this, arguments); };
  function symbol(c, icon, x, y, size, col) {
    c.save(); c.translate(x, y); const s = (size || 14) / 18; c.scale(s, s);
    if (!Z.zeichen(c, icon)) { c.rotate(-0.78); c.translate(-8, 0); weapon(c, icon, col || "#fff", 0); }
    c.restore();
  }
})();

/* Ezekiel – The Destroyer · Ezekiel: Ausrüstung, Treffer, Heilung (W11 Runde 17)
   – Sichtbare Lauf-Ausrüstung aus den Segen: Schulterplatte (Panzer-Segen; Steinhaut = Steinplatte), Amulett an
     einer Kette, dessen Stein die Farbe des zuletzt gewählten Segens trägt (Glaskanone rot, Erholung blutrot,
     Kontrolle violett, Nutzen gold) und mit der Zahl der Segen größer wird.
   – Treffer: kurzes helles Aufblitzen (warmweiß, dann rot), dazu ein paar Funken; die Rückstoß-Pose kommt aus dem Rig.
   – Heilung: warmer, goldener Schimmer mit aufsteigenden Funken (nicht lean).
   Alles nach dem Körper gezeichnet; Schalter Z.gfx.off.ezekiel2. */
(function () {
  const Z = window.Z, TAU = Math.PI * 2;
  const KCOL = { glas: "#ff4a3a", heil: "#c0203a", cc: "#b070d0", nutz: "#ffd060", tank: "#d8c8a8" };
  const st = new WeakMap(), LAST = { P: null, S: null, time: 0 };
  Z.dazu("drawAfterLight", function (c) {
    const P = LAST.P, S = LAST.S; if (!P || !S || P !== Z.player || P.dead || (Z.gfx.off && Z.gfx.off.ezekiel2)) return;
    const cx = P.x + P.w / 2;
    if (S.hurt > 0) { const k = S.hurt / 0.28; c.save(); c.globalAlpha = 0.8 * k; Z.draw.glow(c, cx, P.y + P.h * 0.45, 14 + 8 * (1 - k), k > 0.5 ? "#fff0e0" : "#ff5a3a"); c.restore(); }
    if (S.heal > 0) { const k = S.heal / 0.9, pu = 0.6 + 0.4 * Math.sin(LAST.time * 9); c.save(); c.globalAlpha = 0.5 * k * pu; Z.draw.glow(c, cx, P.y + P.h * 0.5, 20, "#ffc870"); c.restore(); }
  });
  const lean = Z.U.schlank;
  Z.dazu("drawPlayer", function (c, P, time) {
    try { if (!(Z.gfx.off && Z.gfx.off.ezekiel2)) extras(c, P, time); } catch (e) { console.error(e); }
  });
  function extras(c, P, time) {
    let S = st.get(P); if (!S) { S = { hp: P.hp, hurt: 0, heal: 0, lt: performance.now() / 1000, hurt0: 0 }; st.set(P, S); }
    const nowR = performance.now() / 1000, dt = Math.max(0, Math.min(0.1, nowR - S.lt)); S.lt = nowR; /* Echtzeit: time läuft bei Zeitlupe/Trefferstopp anders */
    const cx = P.x + P.w / 2, lo = lean();
    if (((P.hurtT || 0) > 0 && !(S.hurt0 > 0)) || (P.hp < S.hp - 0.5 && S.hurt <= 0.05)) { S.hurt = 0.28; if (!lo) Z.fx.burst(cx, P.y + 12, 5, { col: ["#ffe8d8", "#ff6a4a"], sp: 70, life: 0.25, size: 1.6, kind: "spark", add: true }); }
    S.hurt0 = P.hurtT || 0;
    if (P.hp > S.hp + 0.5 && !P.dead) S.heal = 0.9;
    S.hp = P.hp; S.hurt = Math.max(0, S.hurt - dt); S.heal = Math.max(0, S.heal - dt);
    if (P.dead || P.invis > 0) return;
    /* Ausrüstung */
    const A = P.capeA, bl = P.bless || [];
    if (A && bl.length && !(P.rollT > 0) && !P.climbing) {
      const f = P.face || 1, nx = A.x + f * 2.5, ny = A.y;
      let tank = false, stone = false, last = null;
      for (const id of bl) { const b = Z.BLESS && Z.BLESS[id]; if (!b) continue; if (b.k === "tank") { tank = true; if (id === "steinhaut") stone = true; } else last = b.k; }
      if (tank) { /* Schulterplatte über der vorderen Schulter */
        const sx = nx + f * 0.6, sy = ny + 2.6;
        c.fillStyle = stone ? "#5e574e" : "#45404a"; c.beginPath(); c.ellipse(sx, sy, 2.8, 1.9, f * -0.3, Math.PI, TAU); c.closePath(); c.fill();
        c.fillStyle = stone ? "#8e8576" : "#8a8290"; c.beginPath(); c.ellipse(sx, sy - 0.5, 2.1, 0.9, f * -0.3, Math.PI, TAU); c.closePath(); c.fill();
        c.fillStyle = stone ? "#3a352e" : "#26222a"; c.fillRect(sx - 2.8, sy - 0.2, 5.6, 0.6);
      }
      if (last) { /* Amulett an einer Kette, Stein in Segenfarbe */
        const col = KCOL[last], ax = nx + f * 1.4, ay = ny + 6.2, rr = Math.min(1.5, 0.9 + bl.length * 0.15);
        c.strokeStyle = "#b0905a"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(nx - f * 1, ny + 1); c.quadraticCurveTo(ax - f * 0.5, ay - 1.5, ax, ay - rr); c.stroke();
        c.fillStyle = "#c8a050"; c.beginPath(); c.arc(ax, ay, rr + 0.45, 0, TAU); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(ax, ay, rr, 0, TAU); c.fill();
        c.fillStyle = "rgba(255,255,240,.8)"; c.fillRect(ax - rr * 0.5, ay - rr * 0.6, 0.7, 0.7);
        if (!lo) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.35 + 0.15 * Math.sin(time * 3); Z.draw.glow(c, ax, ay, 4, col); c.restore(); }
      }
    }
    /* Treffer-Blitz und Heil-Schimmer werden nach dem Licht gezeichnet (sonst schluckt die Dunkelheit sie) */
    LAST.P = P; LAST.S = S; LAST.time = time;
    if (S.heal > 0) {
      if (!lo && Math.random() < 0.5) Z.fx.p({ x: cx + (Math.random() - 0.5) * 14, y: P.y + P.h - Math.random() * 8, vx: 0, vy: -30 - Math.random() * 20, life: 0.7, size: 1.3, col: Math.random() < 0.5 ? "#ffe0a0" : "#ffb060", kind: "glow", add: true });
    }
  }
})();

/* Ezekiel – The Destroyer · Gemalte Porträts für Sprechblasen (W11 Runde 25)
   Z.portraet(name, text) → Bild-URL (oder null): kleines Brustbild im Pergament-Medaillon für die NSC des Lagers
   (Edda, Quirin, Sigrun, Wendel, Jori, Barradin, Alwin, Lotte, Mira), die fahrende Händlerin und den Verfluchten.
   Aussehen nach den Figuren in lager.js/figuren.js; der Gesichtsausdruck wird aus dem Satz geschätzt
   (froh, ernst, traurig, aufgeregt, fragend). Einmal gemalt, danach aus dem Zwischenspeicher. Kein Blau. */
(function () {
  const Z = window.Z; if (!Z) return;
  const LOOK = {
    edda: { skin: "#e8c09a", hair: "#8a4a22", hs: "kurz", hat: "feder", cloth: "#6a4628", cloth2: "#c8902a", scarf: 1 },
    quirin: { skin: "#e0b48e", hair: null, hs: "glatze", beard: "#ece4d4", cloth: "#5e6e26", cloth2: "#3e4a18", goggles: 1, age: 1 },
    sigrun: { skin: "#e4c0a4", hair: "#b8b4b0", hs: "zoepfe", hood: "#7a2234", cloth: "#5a1a28", rune: 1, age: 1 },
    wendel: { skin: "#d8a47e", hair: "#a8401c", hs: "kurz", beard: "#b04a20", cloth: "#7a5a36", cloth2: "#5a3e22", fur: 1, whistle: 1, broad: 1 },
    jori: { skin: "#ecc29c", hair: "#5a3a22", hs: "kurz", hat: "muetze", cloth: "#7a4e2c", cloth2: "#4a3222", soot: 1, young: 1 },
    barradin: { skin: "#ecc4a2", hair: "#b04c1e", hs: "locken", cloth: "#2a2220", cloth2: "#3e332e", ears: 1, gold: 1 },
    alwin: { skin: "#dcb898", hair: "#c8c4bc", hs: "duenn", cloth: "#2a2430", cloth2: "#4a3e30", glasses: 1, age: 2 },
    lotte: { skin: "#ecc29e", hair: "#6a3a1e", hs: "kurz", scarfHead: "#c8402a", cloth: "#b03a24", cloth2: "#efe2c4", apron: 1 },
    mira: { skin: "#e6be98", hair: "#2a1a16", hs: "lang", cloth: "#a87a32", cloth2: "#c03a5a", threads: 1 },
    haendlerin: { skin: "#d8aa82", hair: "#3a2418", hs: "lang", hood: "#4a4226", cloth: "#5a3a22", cloth2: "#c8902a", earring: 1 },
    verfluchter: { skin: "#9a8a90", hair: null, hs: "glatze", hood: "#241a24", cloth: "#1e161e", cloth2: "#3a2a3a", cursed: 1 }
  };
  const ALIAS = [["edda", "edda"], ["quirin", "quirin"], ["sigrun", "sigrun"], ["wendel", "wendel"], ["jori", "jori"], ["barradin", "barradin"], ["alwin", "alwin"], ["lotte", "lotte"], ["mira", "mira"], ["händlerin", "haendlerin"], ["trader", "haendlerin"], ["verfluch", "verfluchter"], ["cursed", "verfluchter"]];
  function who(name) { const n = String(name || "").toLowerCase(); for (const [k, v] of ALIAS) if (n.includes(k)) return v; return null; }
  function mood(txt) {
    const s = String(txt || "");
    if (/(tot|verloren|leider|allein|vermiss|tränen|grab|nie wieder|dead|lost|alone|miss|sorry|tears|…$|\.\.\.$)/i.test(s)) return "traurig";
    if (/(hinter dir|vorsicht|achtung|lauf|weg hier|wächter|behind you|watch out|run)/i.test(s) || (s.match(/!/g) || []).length >= 2) return "aufgeregt";
    if (/\?\s*["“”«»]?\s*$/.test(s) || /\?$/.test(s.trim())) return "fragend";
    if (/(danke|gern|gut|schön|freu|ha!|haha|wunderbar|perfekt|thank|good|great|glad|lovely|well done)/i.test(s) || /!/.test(s)) return "froh";
    return "ernst";
  }
  const cache = new Map();
  function paintSchultern(L, c, TAU, E, P, hx) {
    /* Schultern und Kleidung */
    const sw = L.broad ? 40 : 34;
    E(hx, 100, sw, 30, L.cloth);
    c.fillStyle = "rgba(0,0,0,.18)"; c.beginPath(); c.ellipse(hx + 10, 102, sw * 0.7, 26, 0, 0, TAU); c.fill();
    if (L.fur) for (let k = 0; k < 14; k++) { const a = Math.PI + k / 13 * Math.PI; E(hx + Math.cos(a) * (sw - 4), 80 + Math.abs(Math.sin(a)) * 2 + (k % 2) * 2, 5, 4, k % 2 ? "#a88a62" : "#8a6c48"); }
    if (L.gold) for (let k = 0; k < 3; k++) { c.strokeStyle = "#d8a648"; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 13, 74 + k * 8); c.lineTo(hx, 82 + k * 8); c.lineTo(hx + 13, 74 + k * 8); c.stroke(); }
    if (L.apron) P(L.cloth2, [hx - 12, 76, hx + 12, 76, hx + 16, 98, hx - 16, 98]);
    if (L.cloth2 && !L.apron && !L.fur) P(L.cloth2, [hx - 7, 70, hx + 7, 70, hx + 4, 98, hx - 4, 98]);
  }
  function paintHals(L, E, Ln, sk, dk, hx, hy) {
    /* Hals */
    E(hx, hy + 20, 7, 8, sk); E(hx, hy + 22, 7, 5, dk);
    if (L.scarf) { E(hx, hy + 25, 15, 6, L.cloth2); E(hx + 6, hy + 33, 5, 9, L.cloth2, 0.3); Ln("rgba(90,50,10,.5)", 1, [hx - 12, hy + 25, hx + 12, hy + 26]); }
    if (L.whistle) { Ln("#3a2a1a", 1, [hx - 9, hy + 22, hx, hy + 36, hx + 9, hy + 22]); E(hx, hy + 38, 2.6, 4, "#c8a060"); }
    if (L.threads) { Ln("#c03a5a", 1.6, [hx - 22, 92, hx - 14, 90]); Ln("#c03a5a", 1.2, [hx - 22, 95, hx - 14, 93]); }
  }
  function paintKopflicht(L, c, TAU, E, sk, hx, hy, hr) {
    /* Kopf mit Licht von oben links */
    E(hx, hy, hr, hr * 1.17, sk);
    const sh = c.createLinearGradient(hx - hr, 0, hx + hr, 0); sh.addColorStop(0.55, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(70,30,20,.28)"); c.fillStyle = sh; c.beginPath(); c.ellipse(hx, hy, hr, hr * 1.17, 0, 0, TAU); c.fill();
    E(hx - 9, hy + 7, 4, 2.6, "rgba(220,110,90,.22)"); E(hx + 9, hy + 7, 4, 2.6, "rgba(220,110,90,.22)");
    if (L.soot) { E(hx + 8, hy + 8, 4, 2.4, "rgba(40,30,30,.35)"); E(hx - 5, hy - 10, 3, 1.6, "rgba(40,30,30,.25)"); }
    if (L.cursed) { const g = c.createLinearGradient(0, hy - 20, 0, hy + 10); g.addColorStop(0, "rgba(10,4,12,.85)"); g.addColorStop(1, "rgba(10,4,12,.15)"); c.fillStyle = g; c.beginPath(); c.ellipse(hx, hy, hr, hr * 1.17, 0, 0, TAU); c.fill(); }
  }
  function paintHaare(L, E, P, Ln, hx, hy, hr) {
    /* Haar vorn */
    const H = L.hair;
    if (L.hs === "kurz") { P(H, [hx - hr - 1, hy + 2, hx - hr, hy - 10, hx - 8, hy - hr - 4, hx + 8, hy - hr - 4, hx + hr, hy - 10, hx + hr + 1, hy + 2, hx + 12, hy - 8, hx + 2, hy - 12, hx - 10, hy - 7]); }
    if (L.hs === "lang") { P(H, [hx - hr - 2, hy + 14, hx - hr - 1, hy - 10, hx - 6, hy - hr - 5, hx + 10, hy - hr - 3, hx + hr + 1, hy - 8, hx + hr + 2, hy + 14, hx + 13, hy - 4, hx + 4, hy - 13, hx - 8, hy - 11, hx - 13, hy - 2]); }
    if (L.hs === "locken") { /* wilde Locken rundum, Glanzbögen darüber */
      for (let k = 0; k < 15; k++) { const a = Math.PI * (0.86 + k * 0.0915), r = hr + 3 + (k % 3) * 2, x = hx + Math.cos(a) * r, y = hy - 5 + Math.sin(a) * r * 0.98; E(x, y, 6 - (k % 2), 5.4, H, a); E(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 2.6, 2.2, H, a); }
      for (let k = 0; k < 6; k++) E(hx - 11 + k * 4.4, hy - 13 - (k % 2) * 3, 4.4, 4, H); for (let k = 0; k < 9; k++) { const a = Math.PI * (1.05 + k * 0.11), r = hr + 3; Ln("rgba(240,150,80,.55)", 1.3, [hx + Math.cos(a) * r - 2, hy - 5 + Math.sin(a) * r + 1, hx + Math.cos(a) * r, hy - 7 + Math.sin(a) * r, hx + Math.cos(a) * r + 2.4, hy - 5.6 + Math.sin(a) * r]); }
    }
    if (L.hs === "zoepfe") { P(H, [hx - hr, hy - 2, hx - 8, hy - hr - 3, hx + 8, hy - hr - 3, hx + hr, hy - 2, hx + 6, hy - 12, hx - 6, hy - 12]); for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) E(hx + sd * (hr + 1), hy + 6 + k * 6, 3.6, 3.4, k % 2 ? "#a8a4a0" : H); }
    if (L.hs === "duenn") { P(H, [hx - hr - 1, hy + 4, hx - hr, hy - 8, hx - 11, hy - 11, hx - 12, hy + 2]); P(H, [hx + hr + 1, hy + 4, hx + hr, hy - 8, hx + 11, hy - 11, hx + 12, hy + 2]); Ln("rgba(200,196,188,.7)", 1, [hx - 6, hy - hr - 1, hx + 2, hy - hr + 1]); }
    if (L.hs === "glatze" && !L.hood) { E(hx - 5, hy - 13, 5, 2.5, "rgba(255,240,220,.35)"); }
  }
  function paintKopfbedeckung(L, c, E, P, Ln, hx, hy, hr) {
    /* Kopfbedeckung */
    if (L.hood) { c.fillStyle = L.hood; c.beginPath(); c.moveTo(hx - hr - 6, hy + 18); c.quadraticCurveTo(hx - hr - 6, hy - hr - 12, hx, hy - hr - 12); c.quadraticCurveTo(hx + hr + 6, hy - hr - 12, hx + hr + 6, hy + 18); c.lineTo(hx + hr - 1, hy + 10); c.quadraticCurveTo(hx + hr, hy - hr + 2, hx, hy - hr + 1); c.quadraticCurveTo(hx - hr, hy - hr + 2, hx - hr + 1, hy + 10); c.closePath(); c.fill();
      Ln("rgba(255,220,190,.18)", 1.2, [hx - hr - 4, hy + 10, hx - hr - 3, hy - 8, hx - 8, hy - hr - 9]); }
    if (L.hat === "feder") { P("#5a3a22", [hx - hr - 3, hy - 10, hx - 10, hy - hr - 10, hx + 12, hy - hr - 9, hx + hr + 3, hy - 9]); Ln("#3a2414", 2, [hx - hr - 3, hy - 9, hx + hr + 3, hy - 8]); c.strokeStyle = "#c83a2a"; c.lineWidth = 3; c.beginPath(); c.moveTo(hx + 8, hy - hr - 8); c.quadraticCurveTo(hx + 22, hy - hr - 18, hx + 30, hy - hr - 10); c.stroke(); }
    if (L.hat === "muetze") { E(hx, hy - hr + 1, hr + 2, 9, "#4a3a2e"); Ln("#2e241c", 2.4, [hx - hr - 2, hy - hr + 6, hx + hr + 2, hy - hr + 6]); }
    if (L.hat === "barde") { P("#4a2a5a", [hx - hr - 6, hy - 9, hx - 10, hy - hr - 12, hx + 10, hy - hr - 14, hx + hr + 5, hy - 9]); Ln("#3a1a4a", 2.6, [hx - hr - 6, hy - 9, hx + hr + 6, hy - 9]); c.strokeStyle = "#e04a4a"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(hx - 6, hy - hr - 10); c.quadraticCurveTo(hx - 20, hy - hr - 26, hx - 34, hy - hr - 20); c.stroke(); }
    if (L.scarfHead) { c.fillStyle = L.scarfHead; c.beginPath(); c.moveTo(hx - hr - 2, hy + 2); c.quadraticCurveTo(hx - hr - 2, hy - hr - 8, hx, hy - hr - 8); c.quadraticCurveTo(hx + hr + 2, hy - hr - 8, hx + hr + 2, hy + 2); c.quadraticCurveTo(hx + 2, hy - 16, hx - hr - 2, hy + 2); c.fill(); E(hx + hr, hy + 4, 4, 5, L.scarfHead); for (let k = 0; k < 4; k++) E(hx - 10 + k * 7, hy - hr - 1, 1.2, 1.2, "#efe2c4"); }
  }
  function paintBart(L, c, Ln, hx, hy, hr) {
    /* Bart */
    if (L.beard) { c.fillStyle = L.beard; c.beginPath(); c.moveTo(hx - hr + 1, hy + 2); c.quadraticCurveTo(hx - hr + 2, hy + (L.broad ? 34 : 28), hx, hy + (L.broad ? 38 : 32)); c.quadraticCurveTo(hx + hr - 2, hy + (L.broad ? 34 : 28), hx + hr - 1, hy + 2); c.quadraticCurveTo(hx + 8, hy + 10, hx, hy + 10); c.quadraticCurveTo(hx - 8, hy + 10, hx - hr + 1, hy + 2); c.fill();
      Ln("rgba(0,0,0,.18)", 1, [hx - 6, hy + 18, hx - 4, hy + 28]); Ln("rgba(0,0,0,.18)", 1, [hx + 5, hy + 18, hx + 4, hy + 28]); }
  }
  function paintBrauen(L, md, Ln, hx, ey) {
    /* Brauen */
    const bc = L.cursed ? "rgba(0,0,0,0)" : L.beard ? L.beard : L.hair || "#6a4a3a", by = ey - 5;
    const brow = (sd, inner, outer) => Ln(bc, 2, [hx + sd * 3, by + inner, hx + sd * 10, by + outer]);
    if (md === "froh") { brow(-1, -1.5, -1.5); brow(1, -1.5, -1.5); }
    else if (md === "traurig") { brow(-1, -2, 1); brow(1, -2, 1); }
    else if (md === "aufgeregt") { brow(-1, 1.2, -2.2); brow(1, 1.2, -2.2); }
    else if (md === "fragend") { brow(-1, 0, 0); brow(1, -2.5, -3.5); }
    else { brow(-1, 0, -0.5); brow(1, 0, -0.5); }
  }
  function paintMund(L, md, c, E, Ln, hx, hy) {
    /* Mund */
    const my = hy + 13;
    if (L.beard) E(hx, my, 6, 2.2, L.beard);
    if (L.cursed) Ln("rgba(20,8,20,.8)", 1.4, [hx - 4, my, hx + 4, my + 0.5]);
    else if (md === "froh") { c.fillStyle = "#7a2a22"; c.beginPath(); c.moveTo(hx - 6, my - 1); c.quadraticCurveTo(hx, my + 6, hx + 6, my - 1); c.quadraticCurveTo(hx, my + 2, hx - 6, my - 1); c.fill(); }
    else if (md === "traurig") { c.strokeStyle = "#6a2a22"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx - 5, my + 2); c.quadraticCurveTo(hx, my - 2, hx + 5, my + 2); c.stroke(); }
    else if (md === "aufgeregt") { E(hx, my + 1, 3.6, 3.2, "#4a1a16"); E(hx, my + 2.6, 2, 1, "#a04a3a"); }
    else if (md === "fragend") { E(hx + 1.5, my, 2, 1.8, "#5a2420"); }
    else Ln("#6a2a22", 1.5, [hx - 4.5, my, hx + 4.5, my]);
  }
  function paintOhrspitzen(L, c, E, P, Ln, hx, hy, hr) {
    /* Elfenohren ragen durchs Haar */
    if (L.ears) { P(L.skin, [hx - hr + 1, hy + 1, hx - 28, hy - 13, hx - hr + 1, hy + 7]); P(L.skin, [hx + hr - 1, hy + 1, hx + 28, hy - 13, hx + hr - 1, hy + 7]); Ln("rgba(120,60,40,.35)", 1, [hx - hr - 1, hy + 2, hx - 24, hy - 9]); Ln("rgba(120,60,40,.35)", 1, [hx + hr + 1, hy + 2, hx + 24, hy - 9]); }
    paintKopfbedeckung(L, c, E, P, Ln, hx, hy, hr);
    paintBart(L, c, Ln, hx, hy, hr);
  }
  function paintGesicht(L, md, c, E, Ln, hx, hy) {
    /* Gesicht je Stimmung */
    const ey = hy - 1, ex = 6.5;
    if (L.cursed) { for (const sd of [-1, 1]) { const g = c.createRadialGradient(hx + sd * ex, ey, 0, hx + sd * ex, ey, 6); g.addColorStop(0, "rgba(230,170,255,1)"); g.addColorStop(0.35, "rgba(180,80,220,.7)"); g.addColorStop(1, "rgba(120,40,160,0)"); c.fillStyle = g; c.fillRect(hx + sd * ex - 6, ey - 6, 12, 12); } }
    else if (md === "froh") { for (const sd of [-1, 1]) Ln("#2a1a14", 1.8, [hx + sd * ex - 2.6, ey + 0.6, hx + sd * ex, ey - 1.4, hx + sd * ex + 2.6, ey + 0.6]); }
    else for (const sd of [-1, 1]) { E(hx + sd * ex, ey, 2.2, md === "aufgeregt" ? 2.8 : 2.4, "#fff8ee"); E(hx + sd * ex + 0.3, ey + 0.3, 1.5, 1.7, "#2a1a14"); E(hx + sd * ex - 0.3, ey - 0.5, 0.5, 0.5, "#fff"); }
    if (L.age) { Ln("rgba(80,40,30,.3)", 0.8, [hx - ex - 4, ey + 3, hx - ex - 2, ey + 4]); Ln("rgba(80,40,30,.3)", 0.8, [hx + ex + 4, ey + 3, hx + ex + 2, ey + 4]); if (L.age > 1) Ln("rgba(80,40,30,.25)", 0.8, [hx - 6, hy - 12, hx + 6, hy - 12]); }
    paintBrauen(L, md, Ln, hx, ey);
    return { ey, ex };
  }
  function paint(L, md) {
    const S = 96, cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d"), TAU = Math.PI * 2;
    const E = (x, y, rx, ry, col, r0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, r0 || 0, 0, TAU); c.fill(); };
    const P = (col, pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
    const Ln = (col, w, pts) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
    /* Medaillon: Pergamentgrund mit warmer Vignette, Holzrand */
    c.save(); c.beginPath(); c.arc(48, 48, 44, 0, TAU); c.clip();
    const bg = c.createRadialGradient(44, 38, 6, 48, 48, 50); bg.addColorStop(0, L.cursed ? "#5a4458" : "#f4e4c0"); bg.addColorStop(0.7, L.cursed ? "#2a1e2a" : "#d8bc88"); bg.addColorStop(1, L.cursed ? "#140c14" : "#9a7a4a");
    c.fillStyle = bg; c.fillRect(0, 0, S, S);
    if (L.rune) { c.globalAlpha = 0.35; Ln("#a04a8a", 2, [74, 20, 74, 34]); Ln("#a04a8a", 2, [74, 22, 80, 27, 74, 31]); Ln("#a04a8a", 2, [18, 30, 24, 22, 24, 36]); c.globalAlpha = 1; }
    const sk = L.skin, dk = "rgba(60,30,20,.22)", hx = 48, hy = L.broad ? 46 : 44, hr = L.young ? 15.5 : 16.5;
    /* Haar hinten / Kapuze hinten */
    if (L.hood) P(L.hood, [hx - 26, 98, hx - 25, hy - 6, hx - 14, hy - 26, hx, hy - 30, hx + 14, hy - 26, hx + 25, hy - 6, hx + 26, 98]);
    if (L.hs === "lang") P(L.hair, [hx - 18, hy - 6, hx - 21, hy + 26, hx - 10, hy + 30, hx + 10, hy + 30, hx + 21, hy + 26, hx + 18, hy - 6]);
    paintSchultern(L, c, TAU, E, P, hx);
    paintHals(L, E, Ln, sk, dk, hx, hy);
    /* Ohren */
    if (L.ears) { P(sk, [hx - 15, hy - 1, hx - 27, hy - 12, hx - 16, hy + 6]); P(sk, [hx + 15, hy - 1, hx + 27, hy - 12, hx + 16, hy + 6]); }
    else { E(hx - 16, hy + 2, 3, 5, sk); E(hx + 16, hy + 2, 3, 5, sk); }
    if (L.earring) E(hx + 16, hy + 9, 1.6, 1.6, "#e8c060");
    paintKopflicht(L, c, TAU, E, sk, hx, hy, hr);
    paintHaare(L, E, P, Ln, hx, hy, hr);
    paintOhrspitzen(L, c, E, P, Ln, hx, hy, hr);
    const { ey, ex } = paintGesicht(L, md, c, E, Ln, hx, hy);
    /* Nase */
    Ln("rgba(90,40,30,.45)", 1.3, [hx + 0.5, ey + 2, hx + 2, ey + 8, hx - 1, ey + 9]);
    paintMund(L, md, c, E, Ln, hx, hy);
    /* Brille / Schutzbrille */
    if (L.glasses) { c.strokeStyle = "#3a2a1a"; c.lineWidth = 1.2; for (const sd of [-1, 1]) { c.beginPath(); c.arc(hx + sd * ex, ey, 4.2, 0, TAU); c.stroke(); } Ln("#3a2a1a", 1.2, [hx - 2.2, ey, hx + 2.2, ey]); c.fillStyle = "rgba(255,240,210,.18)"; c.fillRect(hx - ex - 3, ey - 3, 2, 2); }
    if (L.goggles) { Ln("#4a2e1a", 3, [hx - hr, hy - 9, hx + hr, hy - 9]); for (const sd of [-1, 1]) { E(hx + sd * 6, hy - 10, 5, 4.2, "#b06a2a"); E(hx + sd * 6, hy - 10, 3.2, 2.6, "#e8c890"); E(hx + sd * 6 - 1, hy - 11, 1, 0.8, "#fff"); } }
    c.restore();
    /* Rahmen: gemalter Holz-/Messingring */
    c.strokeStyle = "#5a3a1e"; c.lineWidth = 4; c.beginPath(); c.arc(48, 48, 44, 0, TAU); c.stroke();
    c.strokeStyle = "rgba(232,200,130,.7)"; c.lineWidth = 1.2; c.beginPath(); c.arc(48, 48, 41.6, Math.PI * 1.05, Math.PI * 1.75); c.stroke();
    c.strokeStyle = "rgba(30,16,8,.6)"; c.lineWidth = 1; c.beginPath(); c.arc(48, 48, 46, 0, TAU); c.stroke();
    return Z.leinwandURL ? Z.leinwandURL(cv) : cv.toDataURL(); /* W23 Browser */
  }
  Z.portraet = function (name, txt) {
    try { const id = who(name); if (!id) return null; const md = mood(txt), k = id + ":" + md; let u = cache.get(k); if (!u) { u = paint(LOOK[id], md); cache.set(k, u); } return u; }
    catch (e) { console.error(e); return null; }
  };
})();

/* Ezekiel – The Destroyer · Gegner- und Bossbilder aus den echten Figuren (W11 Runde 26)
   Z.gegnerBild(def, o) → Canvas: die Figur wird mit Z.drawEnemy in Ruhehaltung auf eine Leinwand gemalt, auf ihren
   Umriss zugeschnitten und eingepasst (Fundbuch: Gegner/Bosse). o.dunkel → nur Schattenriss (noch nicht begegnet).
   Z.bossPortraet(def) → Bild-URL: Kopf und Schultern des Bosses im Medaillon-Stil der NSC-Porträts, aber bedrohlich
   (Glutgrund, rote Vignette, dunkler Eisenring mit Dornen). Kein Blau. Ergebnisse werden zwischengespeichert. */
(function () {
  const Z = window.Z; if (!Z || !Z.drawEnemy) return;
  const raw = new Map(), cache = new Map();
  /* W60 Prüfung: die großen Rohbilder (je Gegner ~1 MB, je Boss ~2,6 MB) nur für die letzten RAW_MAX Figuren behalten. Vorher blieben
     nach einmal geöffnetem Fundbuch alle ~90 Rohbilder dauerhaft im Speicher (Dauerlauf: ~120 MB Leinwände) – auf Handhelds mit
     1 GB zu viel. Die fertigen kleinen Bilder (cache) bleiben wie bisher; fehlt ein Rohbild, wird es neu gemalt. */
  const RAW_MAX = 8;
  function render(d) {
    let r = raw.get(d); if (r) { raw.delete(d); raw.set(d, r); return r; }
    const s = d.size || 1, w = d.w || 16, h = d.h || 20, pad = 80, bg = Z.bossGestalt ? Z.bossGestalt.nach({ def: d }) : null, SC = bg ? 2.5 : 4; /* Bossgestalten (bossgestalt.js) nennen ihre wahre Größe */
    const cv = document.createElement("canvas"); cv.width = Math.ceil(((bg ? bg.breite * (bg.gr || 1) * 1.7 : w * 4) + pad) * SC); cv.height = Math.ceil(((bg ? bg.hoehe * (bg.gr || 1) * 1.25 : h * 2.2) + pad) * SC);
    const c = cv.getContext("2d");
    const e = { def: d, x: 0, y: 0, w, h, face: 1, anim: 0.3, vx: 0, vy: 0, onGround: true, st: {}, size: s, hp: d.hp || 1, hpMax: d.hp || 1, aware: true, id: "bild" + Math.random(), kind: d.id, flash: 0, act: null, tele: 0, intro: 0 };
    c.save(); c.scale(SC, SC); c.translate(cv.width / SC / 2 - w / 2, cv.height / SC - pad / 2 - h);
    const gq = Z.gq; try { if (gq) Z.gq = Object.assign({}, gq, { lean: false }); Z.drawEnemy(c, e, 1.0); } catch (err) { console.error(err); } finally { Z.gq = gq; }
    c.restore();
    /* Umriss suchen */
    const id = c.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
    for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (id[(y * cv.width + x) * 4 + 3] > 110) { /* Schein (Glühen) zählt nicht zum Umriss */ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    /* Körpersäule (ohne seitlich ragende Waffen/Stäbe): oberster Punkt = Scheitel, für das Bossporträt */
    const cxp = cv.width / 2, hw = w * SC * 0.22; let bt = cv.height;
    for (let y = 0; y < cv.height && bt === cv.height; y += 2) for (let x = Math.floor(cxp - hw); x < cxp + hw; x += 2) if (id[(y * cv.width + x) * 4 + 3] > 110) { bt = y; break; }
    /* W23 Browser: Rücklesen verfälscht (Rauschen/Weiß/Nullen) → Umriss aus der Figurgröße schätzen statt aus den Pixeln */
    if (Z.canvasLesbar && !Z.canvasLesbar()) { const fy = cv.height - pad / 2 * SC; x0 = Math.max(0, Math.floor(cxp - w * SC * 1.3)); x1 = Math.min(cv.width - 2, Math.ceil(cxp + w * SC * 1.3)); y0 = Math.max(0, Math.floor(fy - h * SC * 1.25)); y1 = Math.min(cv.height - 2, Math.ceil(fy)); bt = Math.max(0, Math.floor(fy - h * SC)); }
    r = x1 < 0 ? null : { cv, x0, y0, x1: x1 + 2, y1: y1 + 2, cx: cxp, bt, bw: w * SC, bh: h * SC };
    raw.set(d, r); if (raw.size > RAW_MAX) raw.delete(raw.keys().next().value);
    return r;
  }
  Z.gegnerBild = function (d, o) {
    o = o || {}; const W = o.w || 64, H = o.h || 64, key = (o.key || d.id || d.n && d.n[0]) + W + "x" + H + (o.dunkel ? "d" : "");
    let out = cache.get(key); if (out) return out;
    out = document.createElement("canvas"); out.width = W; out.height = H; const c = out.getContext("2d");
    const r = render(d);
    if (r) {
      const bw = r.x1 - r.x0, bh = r.y1 - r.y0, k = Math.min((W - 6) / bw, (H - 6) / bh), dw = bw * k, dh = bh * k;
      c.imageSmoothingQuality = "high";
      if (o.dunkel) { const t = document.createElement("canvas"); t.width = W; t.height = H; const tc = t.getContext("2d"); tc.drawImage(r.cv, r.x0, r.y0, bw, bh, (W - dw) / 2, H - 3 - dh, dw, dh); tc.globalCompositeOperation = "source-in"; tc.fillStyle = "rgba(96,74,70,.7)"; /* Schattenriss, auf dunklem Fenstergrund noch erkennbar */ tc.fillRect(0, 0, W, H); c.drawImage(t, 0, 0); }
      else { c.save(); c.globalAlpha = 0.3; c.fillStyle = "#000"; c.beginPath(); c.ellipse(W / 2, H - 3, dw * 0.4, 2.2, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.drawImage(r.cv, r.x0, r.y0, bw, bh, (W - dw) / 2, H - 3 - dh, dw, dh); }
    }
    /* Schein, der über den Umriss hinausreicht, weich auslaufen lassen statt an der Bildkante abzuschneiden */
    c.save(); c.globalCompositeOperation = "destination-out";
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 7, 0, 0, 0, 7, H], [W, 0, W - 7, 0, W - 7, 0, 7, H], [0, 0, 0, 7, 0, 0, W, 7]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(rx, ry, rw, rh); }
    c.restore();
    cache.set(key, out); return out;
  };
  /* Leinwand statt URL (sofort zeichenbar, z. B. im Boss-Titelband von uebergang.js) */
  Z.bossPortraet = function (d) {
    if (!d) return null; const key = "boss:" + (d.id || d.n[0]); let u = cache.get(key); if (u) return u;
    try {
      const r = render(d); if (!r) return null;
      const S = 96, cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d"), TAU = Math.PI * 2;
      c.save(); c.beginPath(); c.arc(48, 48, 44, 0, TAU); c.clip();
      const bg = c.createRadialGradient(48, 60, 4, 48, 52, 54); bg.addColorStop(0, "#8a2a14"); bg.addColorStop(0.45, "#4a120c"); bg.addColorStop(1, "#120608"); c.fillStyle = bg; c.fillRect(0, 0, S, S);
      /* Glutfunken im Grund */
      for (let i = 0; i < 14; i++) { const a = i * 2.39, rr = 16 + (i * 37 % 26); c.fillStyle = "rgba(255," + (120 + (i * 29 % 80)) + ",60," + (0.25 + (i % 3) * 0.12) + ")"; c.fillRect(48 + Math.cos(a) * rr, 50 + Math.sin(a) * rr * 0.8, 1.6, 1.6); }
      /* Kopf und Schultern: oberer Teil des Umrisses (bei breiten Gestalten etwas mehr) */
      /* Ausschnitt um Kopf und Schultern: Mitte der Körpersäule, oben am Scheitel */
      const gst = Z.bossGestalt && Z.bossGestalt.nach({ def: d }), kopf = gst ? Z.bossGestalt.bild(gst.id, 176, 176) : null;
      const side = Math.max(r.bw * 1.5, r.bh * 0.6), sx = r.cx - side / 2, sy = Math.max(0, r.bt - side * 0.1);
      if (kopf) c.drawImage(kopf, 4, 4, 88, 88); else c.drawImage(r.cv, sx, sy, side, side, 4, 8, 88, 88);
      /* Randlicht von unten (Glut) und Vignette */
      const vg = c.createRadialGradient(48, 44, 22, 48, 48, 50); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(20,0,0,.75)"); c.fillStyle = vg; c.fillRect(0, 0, S, S);
      const lo = c.createLinearGradient(0, 60, 0, 96); lo.addColorStop(0, "rgba(255,90,30,0)"); lo.addColorStop(1, "rgba(255,90,30,.28)"); c.globalCompositeOperation = "lighter"; c.fillStyle = lo; c.fillRect(0, 0, S, S); c.globalCompositeOperation = "source-over";
      c.restore();
      /* Eisenring mit Dornen */
      c.fillStyle = "#1c1416"; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2; c.beginPath(); c.moveTo(48 + Math.cos(a - 0.09) * 44, 48 + Math.sin(a - 0.09) * 44); c.lineTo(48 + Math.cos(a) * 47.5, 48 + Math.sin(a) * 47.5); c.lineTo(48 + Math.cos(a + 0.09) * 44, 48 + Math.sin(a + 0.09) * 44); c.fill(); }
      c.strokeStyle = "#2a2024"; c.lineWidth = 5; c.beginPath(); c.arc(48, 48, 44, 0, TAU); c.stroke();
      c.strokeStyle = "rgba(255,120,60,.55)"; c.lineWidth = 1.2; c.beginPath(); c.arc(48, 48, 41.4, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      c.strokeStyle = "rgba(200,170,160,.35)"; c.lineWidth = 1; c.beginPath(); c.arc(48, 48, 46.4, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
      u = Z.leinwandURL ? Z.leinwandURL(cv) : cv.toDataURL(); /* W23 Browser */ cache.set(key, u); cache.set(key + ":cv", cv); return u;
    } catch (e) { console.error(e); return null; }
  };
})();

/* Ezekiel – The Destroyer · Gemalte Siegel und Abzeichen (W11 Runde 27)
   Z.siegel(motiv, o) → Canvas 96×96 (Z.siegelURL → Bild-URL): Medaille im Stil der Porträts – geprägter Metallrand
   (o.stufe: bronze, silber, gold, blut), Grund mit Glanz, Motiv als Prägung; o.gesperrt → stumpfer Schattenriss mit
   Kette. o.band → Bandschleife unten. Motive: tod, sieg, schwert, schild, krone, schaedel, stern, karte, truhe, flamme,
   auge, feder, rune, glocke, zahnrad, pfote, faden, muenze, trank, blitz, herz, sanduhr, pfeil, tor; sonst Z.drawIcon.
   Für Laufbilanz (Tod/Sieg) und Erfolge. Kein Blau. */
(function () {
  const Z = window.Z; if (!Z) return;
  const TAU = Math.PI * 2, cache = new Map();
  const MET = { bronze: ["#f0b884", "#a8643a", "#5a2e16"], silber: ["#f4ecdc", "#a8a096", "#4e4842"], gold: ["#fff0b0", "#d8a038", "#6a4410"], blut: ["#ffb0a0", "#b0302a", "#4a0c0a"] };
  const GRUND = { bronze: ["#7a4a2a", "#3a2014"], silber: ["#5a5450", "#262220"], gold: ["#8a5a1a", "#3a2408"], blut: ["#6a1410", "#240606"] };
  const SINNBILD = {
    tod(c, P, O, L, m) {
      c.beginPath(); c.arc(0, -3, 13, Math.PI * 0.85, Math.PI * 0.15); c.lineTo(8, 12); c.lineTo(-8, 12); c.closePath(); c.fill();
      c.save(); c.globalCompositeOperation = "destination-out"; O(-5, -2, 3.8); O(5, -2, 3.8); P([0, 3, -2, 7, 2, 7]); for (const x of [-4, 0, 4]) c.fillRect(x - 0.8, 9, 1.6, 4); c.restore();
      if (m === "tod") { c.save(); c.globalCompositeOperation = "destination-out"; L(1.6, [3, -16, 0, -8, 4, -4, 1, 2]); c.restore(); }
    },
    sieg(c, P, O) {
      O(0, -2, 7); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; P([Math.cos(a - 0.12) * 9, -2 + Math.sin(a - 0.12) * 9, Math.cos(a) * 14, -2 + Math.sin(a) * 14, Math.cos(a + 0.12) * 9, -2 + Math.sin(a + 0.12) * 9]); }
      for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + sd * (0.5 + k * 0.32); c.save(); c.translate(Math.cos(a) * 17, Math.sin(a) * 17); c.rotate(a + sd * 1.2); c.beginPath(); c.ellipse(0, 0, 2.2, 4.4, 0, 0, TAU); c.fill(); c.restore(); }
    },
    schwert(c, P, O) { P([-2, 10, -2, -14, 0, -18, 2, -14, 2, 10]); c.fillRect(-8, 8, 16, 3); c.fillRect(-1.6, 11, 3.2, 6); O(0, 18, 2.4); },
    schild(c, P, O, L) {
      c.beginPath(); c.moveTo(-12, -12); c.lineTo(12, -12); c.lineTo(11, 2); c.quadraticCurveTo(8, 12, 0, 16); c.quadraticCurveTo(-8, 12, -11, 2); c.closePath(); c.fill(); c.save(); c.globalCompositeOperation = "destination-out"; L(2, [0, -9, 0, 12]); L(2, [-9, -2, 9, -2]); c.restore();
    },
    krone(c, P) { P([-14, 8, -14, -6, -7, 1, 0, -12, 7, 1, 14, -6, 14, 8]); c.fillRect(-14, 9, 28, 4); },
    stern(c) {
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6.5 : 15; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
    },
    karte(c, P, O, L) {
      P([-14, -10, -5, -13, 5, -10, 14, -13, 14, 11, 5, 14, -5, 11, -14, 14]); c.save(); c.globalCompositeOperation = "destination-out"; c.setLineDash([2.5, 2.5]); L(1.4, [-9, 6, -2, -2, 4, 2, 9, -6]); c.setLineDash([]); L(1.6, [7, -9, 11, -5]); L(1.6, [11, -9, 7, -5]); c.restore();
    },
    truhe(c) {
      c.fillRect(-14, -2, 28, 14); c.beginPath(); c.moveTo(-14, -2); c.quadraticCurveTo(0, -16, 14, -2); c.fill(); c.save(); c.globalCompositeOperation = "destination-out"; c.fillRect(-14, -3, 28, 1.6); c.fillRect(-2.5, -4, 5, 6); c.restore();
    },
    flamme(c) {
      c.beginPath(); c.moveTo(0, -17); c.quadraticCurveTo(13, -2, 9, 8); c.quadraticCurveTo(5, 15, 0, 15); c.quadraticCurveTo(-6, 15, -9, 8); c.quadraticCurveTo(-12, -2, -3, -6); c.quadraticCurveTo(-3, 0, 1, 1); c.quadraticCurveTo(4, -8, 0, -17); c.fill();
    },
    auge(c, P, O) {
      c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(0, -14, 16, 0); c.quadraticCurveTo(0, 14, -16, 0); c.fill(); c.save(); c.globalCompositeOperation = "destination-out"; O(0, 0, 6); c.restore(); O(0, 0, 3.4);
    },
    feder(c, P, O, L) { c.beginPath(); c.moveTo(-12, 15); c.quadraticCurveTo(-4, -6, 12, -16); c.quadraticCurveTo(10, 2, -9, 12); c.fill(); L(1.4, [-14, 17, -6, 8]); },
    rune(c, P, O, L) { L(3, [0, -15, 0, 15]); L(3, [0, -11, 9, -4, 0, 3]); L(3, [0, 3, -8, 11]); },
    glocke(c, P, O) {
      c.beginPath(); c.moveTo(-12, 10); c.quadraticCurveTo(-10, -12, 0, -13); c.quadraticCurveTo(10, -12, 12, 10); c.closePath(); c.fill(); c.fillRect(-14, 9, 28, 3); O(0, 15, 3); O(0, -15, 2.4);
    },
    zahnrad(c, P, O) {
      O(0, 0, 10); for (let i = 0; i < 8; i++) { c.save(); c.rotate(i / 8 * TAU); c.fillRect(-3, -15, 6, 6); c.restore(); } c.save(); c.globalCompositeOperation = "destination-out"; O(0, 0, 4); c.restore();
    },
    pfote(c) {
      c.beginPath(); c.ellipse(0, 6, 8, 7, 0, 0, TAU); c.fill(); for (const [x, y] of [[-10, -4], [-4, -10], [4, -10], [10, -4]]) { c.beginPath(); c.ellipse(x, y, 3.2, 4.2, x * 0.04, 0, TAU); c.fill(); }
    },
    faden(c) {
      c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * TAU * 2.2; c.lineTo(Math.cos(a) * (4 + u * 10), Math.sin(a) * (4 + u * 10)); } c.stroke();
    },
    muenze(c, P, O) {
      O(0, 0, 13); c.save(); c.globalCompositeOperation = "destination-out"; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.stroke(); c.font = "bold 14px serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Z", 0, 1); c.restore();
    },
    trank(c) {
      c.beginPath(); c.arc(0, 5, 11, 0, TAU); c.fill(); c.fillRect(-4, -14, 8, 10); c.fillRect(-6, -16, 12, 3); c.save(); c.globalCompositeOperation = "destination-out"; c.fillRect(-11, 2, 22, 1.6); c.restore();
    },
    blitz(c, P) { P([3, -17, -10, 2, -1, 2, -4, 17, 10, -3, 1, -3]); },
    herz(c) { c.beginPath(); c.moveTo(0, 14); c.bezierCurveTo(-18, 2, -12, -16, 0, -6); c.bezierCurveTo(12, -16, 18, 2, 0, 14); c.fill(); },
    sanduhr(c, P) { P([-10, -15, 10, -15, 1, 0, 10, 15, -10, 15, -1, 0]); c.fillRect(-12, -17, 24, 3); c.fillRect(-12, 14, 24, 3); },
    pfeil(c, P, O, L) { L(2.6, [-13, 13, 11, -11]); P([13, -13, 3, -11, 11, -3]); P([-13, 13, -14, 6, -9, 9]); P([-13, 13, -6, 14, -9, 9]); },
    tor(c) {
      c.beginPath(); c.moveTo(-13, 15); c.lineTo(-13, -2); c.quadraticCurveTo(-13, -15, 0, -15); c.quadraticCurveTo(13, -15, 13, -2); c.lineTo(13, 15); c.closePath(); c.fill(); c.save(); c.globalCompositeOperation = "destination-out"; for (const x of [-6, 0, 6]) c.fillRect(x - 1, -10, 2, 25); c.restore();
    },
    _sonst(c, P, O, L, m, ink) { if (Z.drawIcon) { c.save(); Z.drawIcon(c, m, 0, 0, 30, ink); c.restore(); } else O(0, 0, 8); }
  };
  SINNBILD.schaedel = SINNBILD.tod;
  function glyph(c, m, ink) {
    c.fillStyle = ink; c.strokeStyle = ink; c.lineCap = "round"; c.lineJoin = "round";
    const P = pts => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
    const L = (w, pts) => { c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
    const O = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    (SINNBILD[m] || SINNBILD._sonst)(c, P, O, L, m, ink);
  }
  Z.siegel = function (motiv, o) {
    o = o || {}; const st = MET[o.stufe] ? o.stufe : "gold", lock = !!o.gesperrt, key = motiv + "|" + st + "|" + (lock ? 1 : 0) + "|" + (o.band ? 1 : 0);
    let cv = cache.get(key); if (cv) return cv;
    cv = document.createElement("canvas"); cv.width = cv.height = 96; const c = cv.getContext("2d");
    const M = lock ? ["#6a5e58", "#3a322e", "#1a1614"] : MET[st], G = lock ? ["#2a2220", "#120e0c"] : GRUND[st];
    if (o.band) { for (const sd of [-1, 1]) { c.fillStyle = lock ? "#2a2020" : st === "blut" ? "#5a0e0a" : "#7a1a12"; c.beginPath(); c.moveTo(48 + sd * 6, 66); c.lineTo(48 + sd * 22, 95); c.lineTo(48 + sd * 15, 88); c.lineTo(48 + sd * 10, 95); c.lineTo(48 + sd * 2, 70); c.fill(); } }
    /* geprägter Rand mit Zacken */
    c.save(); c.translate(48, 46);
    c.fillStyle = M[2]; c.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = i % 2 ? 37 : 39.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
    const rg = c.createLinearGradient(-36, -36, 36, 36); rg.addColorStop(0, M[0]); rg.addColorStop(0.45, M[1]); rg.addColorStop(1, M[2]);
    c.fillStyle = rg; c.beginPath(); c.arc(0, 0, 35.5, 0, TAU); c.fill();
    const gg = c.createRadialGradient(-8, -10, 4, 0, 0, 30); gg.addColorStop(0, G[0]); gg.addColorStop(1, G[1]);
    c.fillStyle = gg; c.beginPath(); c.arc(0, 0, 29, 0, TAU); c.fill();
    c.strokeStyle = lock ? "rgba(0,0,0,.4)" : "rgba(0,0,0,.45)"; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 29, 0, TAU); c.stroke();
    c.strokeStyle = lock ? "rgba(140,120,110,.25)" : "rgba(255,240,210,.35)"; c.setLineDash([1.2, 2.6]); c.beginPath(); c.arc(0, 0, 32.5, 0, TAU); c.stroke(); c.setLineDash([]);
    /* Motiv: dunkle Prägekante, dann Metall */
    const g2 = document.createElement("canvas"); g2.width = g2.height = 96; const gc = g2.getContext("2d"); gc.translate(48, 46); gc.scale(1.15, 1.15); glyph(gc, motiv, "#fff");
    const tint = (col) => { const t = document.createElement("canvas"); t.width = t.height = 96; const tc = t.getContext("2d"); tc.drawImage(g2, 0, 0); tc.globalCompositeOperation = "source-in"; if (typeof col === "string") tc.fillStyle = col; else { const lg = tc.createLinearGradient(0, 20, 0, 76); lg.addColorStop(0, col[0]); lg.addColorStop(1, col[1]); tc.fillStyle = lg; } tc.fillRect(0, 0, 96, 96); return t; };
    c.restore();
    c.drawImage(tint("rgba(0,0,0,.6)"), 1.2, 1.8);
    c.drawImage(tint(lock ? ["#5a504a", "#322a26"] : [M[0], M[1]]), 0, 0);
    if (!lock) { c.globalAlpha = 0.5; c.drawImage(tint("rgba(255,250,230,.8)"), -0.8, -0.8); c.globalAlpha = 1; c.drawImage(tint([M[0], M[1]]), 0, 0); }
    /* Glanz oben links */
    if (!lock) { c.save(); c.translate(48, 46); c.globalCompositeOperation = "lighter"; const hl = c.createRadialGradient(-14, -18, 1, -14, -18, 22); hl.addColorStop(0, "rgba(255,240,210,.32)"); hl.addColorStop(1, "rgba(255,240,210,0)"); c.fillStyle = hl; c.beginPath(); c.arc(0, 0, 35, 0, TAU); c.fill(); c.restore(); }
    /* gesperrt: Kette quer */
    if (lock) { c.save(); c.translate(48, 46); c.rotate(-0.5); c.strokeStyle = "#4a423e"; c.lineWidth = 2.2; for (let x = -40; x <= 40; x += 9) { c.beginPath(); c.ellipse(x, 0, 5, x / 9 % 2 ? 1.6 : 3.2, 0, 0, TAU); c.stroke(); } c.fillStyle = "#3a322e"; c.fillRect(-6, -3, 12, 11); c.beginPath(); c.arc(0, -3, 4.5, Math.PI, 0); c.lineWidth = 2; c.stroke(); c.restore(); }
    cache.set(key, cv); return cv;
  };
  const urls = new Map();
  Z.siegelURL = function (motiv, o) { const cv = Z.siegel(motiv, o), k = cv; let u = urls.get(k); if (!u) { u = Z.leinwandURL ? Z.leinwandURL(cv) : cv.toDataURL(); /* W23 Browser */ urls.set(k, u); } return u; };
})();
