/* Glut und Asche · Gefahrenbild: so sehen Geschosse und Bodengefahren aus.
   Zwei Tafeln, je Art eine kleine Malfunktion – geschosse.js rechnet, hier wird nur gezeichnet:
     Z.geschossBild[art](c, p, t)            Ursprung = Mitte des Geschosses, Weltkoordinaten, ungedreht
     Z.gefahrBild[art](c, h, at, k, t)       at = Sekunden seit dem Auslösen, k = Ausblenden 1 → 0
   Feuer, Lava, Gift und Zauber teilen sich dieselben Flammenbilder (vier Farblagen aus einer Grundfarbe, wie der Odem der
   Drachen). Alles Bewegte liegt als kleine Bildfolge im Zwischenspeicher, im Spiel wird nur noch gesetzt. */
(function () {
  "use strict";
  const Z = window.Z, U = Z.U, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
  const lean = U.schlank, D = () => Z.draw;
  const hash = i => { const v = sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

  /* ---------- Farben: vier Lagen von außen (dunkel) nach innen (gleißend) ---------- */
  const FARBEN = new Map();
  const FEUER = ["#8e1a06", "#ff5a12", "#ffae30", "#fff0b8"], GIFT = ["#2c4a0e", "#76ac26", "#c4e65a", "#f4ffc4"], GOLD = ["#7a3c06", "#f09a22", "#ffd66a", "#fffbe8"];
  /* Bodenwellen bestehen aus dem, worüber sie laufen */
  const ERDE = ["#241812", "#6e543e", "#a68a68", "#ecdcc0"], WASSER = ["#0c2a22", "#2c7a62", "#86cca8", "#f4fff4"], STOFF = { glut: FEUER, schmiede: FEUER, themberchaud: FEUER, see: WASSER, erzpriesterin: WASSER, demogorgon: WASSER, kueste: WASSER };
  const wellenFarbe = p => p.owner === "e" && p.k.col === "#e5a43a" ? STOFF[Z.level && Z.level.id] || ERDE : farben(p.k.col);
  function farben(col) {
    if (!col) return FEUER; let f = FARBEN.get(col); if (f) return f;
    let v = null; if (col[0] === "#") { const n = parseInt(col.slice(1, 7), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; } else { const m = /rgba?\(([^)]*)\)/.exec(col); if (m) v = m[1].split(",").slice(0, 3).map(Number); }
    if (!v || v.some(x => !(x >= 0))) f = FEUER;
    else { const [r, g, b] = v;
      if (r > 200 && g > 70 && g < 168 && b < 110) f = FEUER; /* alles Orange brennt gleich */
      else if (r > 215 && g >= 168 && b < 175) f = GOLD;
      else { const mix = (z, a, s) => "rgb(" + v.map((x, i) => Math.round(Math.min(255, (x + (z[i] - x) * a) * s))).join() + ")"; f = [mix([60, 10, 20], 0.35, 0.5), mix(v, 0, 1), mix([255, 250, 230], 0.45, 1), mix([255, 252, 240], 0.86, 1)]; } }
    if (FARBEN.size > 200) FARBEN.clear(); FARBEN.set(col, f); return f;
  }

  /* ---------- Bildchen (w × h Welteinheiten, Ursprung ox/oy) ---------- */
  const BILD = new Map(); let bildK = 0;
  function leeren() { BILD.forEach(b => { b.cv.width = b.cv.height = 0; }); BILD.clear(); }
  (Z._cachesNeu = Z._cachesNeu || []).push(leeren);
  function bild(id, w, h, ox, oy, fn) {
    const k = U.clamp(Math.ceil((Z.gfx && Z.gfx.scale) || 3), 2, 5); if (k !== bildK) { leeren(); bildK = k; }
    let b = BILD.get(id); if (b) return b;
    if (BILD.size > 320) leeren();
    const cv = document.createElement("canvas"); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    const g = cv.getContext("2d"); g.scale(k, k); g.translate(ox, oy); fn(g);
    b = { cv, w, h, ox, oy }; BILD.set(id, b); return b;
  }
  function setze(c, b, x, y, sx, sy) { sx = sx || 1; sy = sy || Math.abs(sx); if (sx < 0) { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(b.cv, b.ox * sx, -b.oy * sy, b.w * -sx, b.h * sy); c.restore(); } else c.drawImage(b.cv, x - b.ox * sx, y - b.oy * sy, b.w * sx, b.h * sy); }

  /* ---------- Flammenzunge: 8 Bilder im Kreis, Fuß unten in der Mitte, rund 30 hoch ---------- */
  const N = 8;
  function zunge(g, w, h, sw) { g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w * 1.35, -h * 0.36, -w * 0.1 + sw * 0.3, -h * 0.5, sw, -h); g.bezierCurveTo(w * 0.25 + sw * 0.6, -h * 0.66, w * 1.35, -h * 0.4, w, 0); g.quadraticCurveTo(0, h * 0.07, -w, 0); }
  function flamme(f, i) {
    return bild("f" + f[1] + "|" + i, 24, 40, 12, 38, g => {
      const a = i / N * TAU;
      for (let l = 0; l < 4; l++) {
        const s = [1, 0.76, 0.5, 0.26][l], h = 33 * s * (0.86 + 0.14 * sin(a + l * 0.7)), w = 7.6 * s; g.fillStyle = f[l]; g.globalAlpha = l ? 1 : 0.82;
        zunge(g, w, h, 4.4 * s * sin(a + l * 0.5)); g.fill();
        if (l < 2) { g.save(); g.translate(-w * 0.62, -1); zunge(g, w * 0.5, h * (0.42 + 0.2 * sin(a * 2 + 2)), -3.4 * s + 2 * sin(a + 2)); g.fill(); g.restore(); g.save(); g.translate(w * 0.64, -1); zunge(g, w * 0.46, h * (0.5 + 0.18 * cos(a * 2)), 3 * s + 2 * sin(a + 4)); g.fill(); g.restore(); }
        if (l < 3) { const u = (i / N + 0.2 * l) % 1; g.globalAlpha *= 1 - u; g.beginPath(); g.ellipse(2.6 * sin(a + 1), -h * (0.92 + 0.26 * u), 1.5 * s, 3 * s, 0.3 * sin(a), 0, TAU); g.fill(); } /* abgerissenes Flämmchen */
      }
    });
  }
  /* Flammenreihe über die Breite w; hoch = Größe, dichte = Abstand */
  function reihe(c, f, x, y, w, hoch, t, seed) {
    const n = Math.max(1, Math.round(w / (lean() ? 12 : 9))), z = Math.floor(t * 13);
    for (let lage = lean() ? 1 : 0; lage < 2; lage++) for (let i = 0; i < n + (lage ? 0 : 1); i++) {
      const r = hash(i * 7 + lage * 31 + seed), px = x - w / 2 + (i + (lage ? 0.5 : 0)) * w / n, rand = 1 - Math.pow(Math.abs(px - x) / (w / 2 + 6), 3) * 0.5;
      const s = hoch * rand * (lage ? 0.5 + 0.35 * r : 0.75 + 0.45 * r); c.globalAlpha = c._gk * (lage ? 1 : 0.7);
      setze(c, flamme(f, (z + Math.floor(r * N)) % N), px + (r - 0.5) * 3, y + 0.5, r < 0.5 ? s : -s, s * (0.9 + 0.2 * sin(t * 9 + i * 2)));
    }
    c.globalAlpha = c._gk;
  }
  const schein = (c, x, y, r, col, a) => D().glow(c, x, y, r, col, a);
  const eigen = h => h.owner === "p" ? 0.8 : Z.boss && !Z.bossDefeated ? 1.2 : 1;
  const saat = h => h.saat || (h.saat = 1 + Math.floor(Math.random() * 900));

  /* ---------- Säule: aufschießende Glut, Lava, Zauber (nahtlose Kachel, läuft nach oben) ---------- */
  function saeule(f) {
    return bild("s" + f[1], 40, 64, 20, 64, g => {
      const rand = (y, s, d) => 13 * s + 2.2 * s * sin(y / 64 * TAU * 2 + d) + 1.5 * s * sin(y / 64 * TAU * 5 + d * 2.3) + 0.9 * sin(y / 64 * TAU * 9 + d);
      for (let l = 0; l < 4; l++) {
        const s = [1.18, 0.86, 0.52, 0.22][l]; g.fillStyle = f[l]; g.globalAlpha = l ? 0.95 : 0.6; g.beginPath();
        for (let y = 0; y <= 64; y += 2) g.lineTo(-rand(y, s, l * 1.7), -y); for (let y = 64; y >= 0; y -= 2) g.lineTo(rand(y, s, l * 1.7 + 2.4), -y); g.closePath(); g.fill();
      }
      g.globalAlpha = 0.5; for (let i = 0; i < 9; i++) { const x = (hash(i) - 0.5) * 20, y = hash(i + 20) * 64, L = 10 + 14 * hash(i + 40); g.fillStyle = f[i % 2 ? 3 : 0]; for (const o of [0, 64]) { g.beginPath(); g.ellipse(x, -y - o + 32, 0.9, L / 2, 0, 0, TAU); g.fill(); } }
    });
  }
  function saeuleSetzen(c, h, f, breit, hoch, t) {
    const b = saeule(f), sx = breit / 27, top = h.y - hoch, lauf = (t * 330) % 64;
    c.save(); c.beginPath(); c.rect(h.x - breit, top, breit * 2, hoch + 2); c.clip();
    for (let y = h.y + 64 - lauf; y > top; y -= 64) c.drawImage(b.cv, h.x - 20 * sx, y - 64, 40 * sx, 64.4);
    c.restore();
  }

  /* ---------- Gefahren am Boden ---------- */
  function feuer(c, h, at, k, t) {
    const f = h.kind === "lava" ? FEUER : farben(h.feuerCol), an = Math.min(1, at / 0.14), s = 0.62 * eigen(h) * an * (0.35 + 0.65 * k) * (h.w < 20 ? 0.72 : 1);
    c.fillStyle = "#1a0805"; c.globalAlpha = 0.45 * k; c.beginPath(); c.ellipse(h.x, h.y, h.w / 2 + 3, 2, 0, 0, TAU); c.fill(); c.globalAlpha = k; /* verbrannter Boden */
    if (!lean()) schein(c, h.x, h.y - 6, h.w * 0.5 + 16, "rgba(255,110,30,.5)", 0.7 * k);
    reihe(c, f, h.x, h.y, h.w, s, t, saat(h));
    if (Math.random() < 0.3) Z.fx.p({ x: h.x + (Math.random() - 0.5) * h.w, y: h.y - 8, vx: 0, vy: -50, life: 0.6, size: 1.5, col: "#ffb040", kind: "ember", add: true });
  }
  function lache(c, h, at, k, t) {
    const an = 1 - Math.pow(1 - Math.min(1, at / 0.25), 3), w = h.w / 2 * an, s = saat(h);
    c.fillStyle = "#1c2a0a"; c.beginPath(); c.ellipse(h.x, h.y - 0.6, w + 1.4, 3.8, 0, 0, TAU); c.fill();
    c.fillStyle = "#5e8a1e"; c.beginPath(); c.ellipse(h.x, h.y - 1, w, 3, 0, 0, TAU); c.fill(); c.fillStyle = "#8cc034"; c.beginPath(); c.ellipse(h.x - w * 0.1, h.y - 1.7, w * 0.78, 1.7, 0, 0, TAU); c.fill();
    c.fillStyle = "rgba(240,255,190,.7)"; c.beginPath(); c.ellipse(h.x - w * 0.36, h.y - 2.3, w * 0.24, 0.5, 0, 0, TAU); c.fill();
    if (!lean()) schein(c, h.x, h.y - 5, w + 10, "rgba(150,210,60,.4)", 0.6 * k);
    const n = Math.max(2, Math.round(h.w / 13)); /* Blasen steigen, platzen, spritzen */
    for (let i = 0; i < n; i++) { const u = (t * (0.7 + 0.5 * hash(i + s)) + hash(i * 3 + s)) % 1, x = h.x + (hash(i * 5 + s + Math.floor(t * 0.7 + hash(i * 3 + s))) - 0.5) * w * 1.6, r = 0.8 + 2.6 * hash(i + s * 2);
      if (u < 0.75) { const q = r * u / 0.75; c.fillStyle = "#1c2a0a"; c.beginPath(); c.arc(x, h.y - 2 - q * 0.6, q + 0.5, PI, 0); c.fill(); c.fillStyle = "#a8d848"; c.beginPath(); c.arc(x, h.y - 2 - q * 0.6, q, PI, 0); c.fill(); c.fillStyle = "#f4ffc4"; c.fillRect(x - q * 0.5, h.y - 2 - q * 1.2, 0.8, 0.8); }
      else { const q = (u - 0.75) / 0.25; c.fillStyle = "#c4e65a"; for (let j = -1; j <= 1; j++) c.fillRect(x + j * r * (0.6 + q * 1.8) - 0.4, h.y - 3 - sin(q * PI) * (5 - Math.abs(j) * 1.6), 0.9, 0.9); } }
  }
  /* Schwade: Ballen aus weichen Kugeln, oben heller als unten */
  const schwade = (f, dunkel) => bild("w" + f[1] + dunkel, 52, 44, 26, 22, g => {
    for (let l = 0; l < 2; l++) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + l, d = 9 - l * 3, x = cos(a) * d * 1.15, y = sin(a) * d * 0.75 - l * 2, r = (11 - l * 3) * (0.8 + 0.4 * hash(i + 3 + l * 9)), v = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r); g.globalAlpha = dunkel ? 0.3 : 0.26; v.addColorStop(0, f[dunkel ? 0 : l ? 2 : 1]); v.addColorStop(0.55, f[dunkel ? 0 : 1]); v.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  });
  function wolke(c, h, at, k, t) {
    const f = farben(h.wolkeCol || "#96d246"), an = Math.min(1, at / 0.4), n = lean() ? 6 : 11, s = saat(h);
    for (let i = 0; i < n; i++) { const a = t * (0.5 + 0.4 * hash(i + s)) + i * 2.4, x = h.x + cos(a) * h.w * 0.36 * an, y = h.y - 21 + sin(a * 1.3 + i) * 15, g = (0.9 + 0.25 * sin(a * 1.7)) * an * Math.max(0.75, h.w / 80); c.globalAlpha = k * (i % 3 ? 0.95 : 0.75); setze(c, schwade(f, i % 3 === 0 ? 1 : 0), x, y, g, g); }
    if (h.owner !== "p" && !lean()) { const q = 0.5 + 0.5 * sin(t * 1.6 + s); c.globalAlpha = 0.3 * k * q; c.fillStyle = "#16240a"; const x = h.x + sin(t * 0.7 + s) * h.w * 0.12, y = h.y - 27 - q * 3; /* im Dunst: ein Schädel, der kommt und geht */
      c.beginPath(); c.ellipse(x - 3.4, y, 2.4, 3, 0.2, 0, TAU); c.ellipse(x + 3.4, y, 2.4, 3, -0.2, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 1.2, y + 5.4); c.lineTo(x - 1.2, y + 5.4); c.fill(); for (let i = -2; i <= 2; i++) c.fillRect(x + i * 2 - 0.5, y + 7.4, 1, 3); }
  }
  function stacheln(c, h, at, k) {
    const e = h.owner === "p", q = U.clamp(at / 0.07, 0, 1) * U.clamp((h.life - at) / 0.2, 0, 1), s = saat(h), D0 = D(), gross = Math.max(1, h.w / 14); if (q <= 0) return;
    const zahn = (x, w, hh, lehn, col) => { const y = h.y + 1; D0.poly(c, [x - w, y, x - w * 0.5 + lehn * 0.5, y - hh * 0.55, x + lehn, y - hh, x + w * 0.42 + lehn * 0.6, y - hh * 0.6, x + w, y], col); c.fillStyle = e ? "rgba(255,170,70,.85)" : "rgba(255,240,215,.4)"; c.beginPath(); c.moveTo(x + lehn, y - hh); c.lineTo(x - w * 0.34 + lehn * 0.5, y - hh * 0.52); c.lineTo(x - w * 0.02 + lehn * 0.4, y - hh * 0.36); c.fill(); };
    D0.mitTusche(1, () => {
      for (let i = 0; i < 4; i++) { const v = i % 2 ? 1 : -1, r = hash(i + s); zahn(h.x + v * h.w * (0.32 + 0.12 * i / 3), 2.6 * gross, (9 + 7 * r) * q * gross, v * (3 + 2 * r), e ? "#6e4e38" : "#4e423c"); }
      zahn(h.x, h.w * 0.34, 30 * q * Math.min(1.5, gross), (hash(s) - 0.5) * 5, e ? "#8a6a50" : "#6a5a50");
    });
  }
  function wurzeln(c, h, at, k, t) {
    const q = U.clamp(at / 0.12, 0, 1) * U.clamp((h.life - at) / 0.25, 0, 1), s = saat(h); if (q <= 0) return;
    c.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      const r = hash(i + s), hh = (24 + 8 * r) * q, x0 = h.x + i * h.w * 0.26, v = i || (r < 0.5 ? -1 : 1), x1 = x0 - v * 5 + sin(t * 5 + i * 2) * 2, x2 = x0 + v * (3 + 5 * r) + sin(t * 6 + i) * 1.5, x3 = x2 + v * 8 * q;
      for (const [b, col] of [[4.6, "#160e08"], [3, "#3e4a1e"], [1.2, "#7a9a40"]]) { c.strokeStyle = col; c.lineWidth = b * (0.6 + 0.4 * q); c.beginPath(); c.moveTo(x0, h.y + 1); c.bezierCurveTo(x1, h.y - hh * 0.35, x1, h.y - hh * 0.8, x2, h.y - hh); c.quadraticCurveTo(x2 + v * 5 * q, h.y - hh - 4 * q, x3, h.y - hh + 3); c.stroke(); }
      c.fillStyle = "#d8c890"; for (let j = 1; j < 5; j++) { const u = j / 5, w = 1 - u, x = x0 * w * w * w + 3 * x1 * w * w * u + 3 * x1 * w * u * u + x2 * u * u * u, y = h.y - hh * (3 * 0.35 * w * w * u + 3 * 0.8 * w * u * u + u * u * u), z = j % 2 ? 1 : -1; c.beginPath(); c.moveTo(x + z, y - 1.5); c.lineTo(x + z * 5.4 * q, y - 2.8); c.lineTo(x + z, y + 1.3); c.fill(); } /* Dornen */
    }
    c.lineCap = "butt";
  }
  function atem(c, h, at, k, t) {
    if (h.nurTreffer) return; /* Drachen malen ihren Odem selbst (bossdrachen.js) */
    const f = farben(h.col || "#a8dc50"), n = lean() ? 7 : 13, auf = Math.min(1, at / 0.16);
    for (let i = 0; i < n; i++) {
      const u = (at * 2.6 + i / n) % 1, x = h.x + h.dir * u * h.w * auf, y = h.y + sin(i * 3 + t * 8) * u * 11, s = 0.5 + u * 1.15;
      c.globalAlpha = k * (1 - u * u * 0.85); c.save(); c.translate(x, y); if (h.dir < 0) c.scale(-1, 1); c.rotate(0.3 * sin(i * 5) * u); setze(c, komet(f, "ohne", (Math.floor(t * 14) + i * 3) % N), 0, 0, s, s * (0.9 + 0.5 * u)); c.restore();
      if (i % 3 === 0) { c.globalAlpha = k * 0.5 * (1 - u); setze(c, schwade(f, 1), x, y - u * 6, s, s); }
    }
    c.globalAlpha = k; schein(c, h.x + h.dir * 6, h.y, 18, f[2][0] === "#" ? f[2] : f[2].replace("rgb(", "rgba(").replace(")", ",1)"), 0.5);
  }
  /* Blitz: gezackter Strahl vom Himmel; springt alle 45 ms um, verästelt sich, schlägt am Boden als Stern ein */
  function blitz(c, h, at, k, t) {
    const q = U.clamp(1 - at / 0.3, 0, 1), hh = h.hgt || 400, f = h.col ? farben(h.col) : GOLD, s = saat(h) + Math.floor(t * 22) * 7, top = h.y - hh, n = Math.max(6, Math.round(hh / 26)); if (q <= 0) return;
    const P = []; for (let i = 0; i <= n; i++) P.push(h.x + (i === n ? 0 : (hash(i + s) - 0.5) * (12 + h.w * 0.35)), top + hh * i / n);
    c.globalCompositeOperation = "lighter"; c.globalAlpha = q * 0.3; const b = saeule(f); c.drawImage(b.cv, h.x - h.w * 0.62, top, h.w * 1.24, hh);
    c.lineCap = "round"; c.lineJoin = "round";
    const zug = (Q, w, col, a) => { c.globalAlpha = q * a; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(Q[0], Q[1]); for (let i = 2; i < Q.length; i += 2) c.lineTo(Q[i], Q[i + 1]); c.stroke(); };
    for (const [w, l, a] of [[9, 1, 0.35], [4.4, 2, 0.8], [1.8, 3, 1]]) zug(P, w, f[l], a);
    if (!lean()) for (let j = 0; j < 4; j++) { const i = 1 + Math.floor(hash(j + s * 3) * (n - 2)), v = hash(j + s) < 0.5 ? -1 : 1, x = P[i * 2], y = P[i * 2 + 1], Q = [x, y, x + v * 9, y + 8, x + v * (13 + 8 * hash(j)), y + 20 + 10 * hash(j + 9)]; zug(Q, 2.4, f[1], 0.6); zug(Q, 0.9, f[3], 0.9); }
    c.globalAlpha = q; schein(c, h.x, h.y - 4, 26 + h.w * 0.6, "rgba(255,240,200,1)", 0.9);
    c.fillStyle = f[3]; c.beginPath(); for (let i = 0; i < 14; i++) { const a = PI + i / 13 * PI, r = (i % 2 ? 5 : 15 + 9 * hash(i + s)) * (0.5 + 0.5 * q); c.lineTo(h.x + cos(a) * r * 1.3, h.y + sin(a) * r); } c.closePath(); c.fill(); c.lineCap = "butt";
  }
  /* Säule mit Ausbruch: Flammenkragen am Fuß, Krone am oberen Ende */
  function ausbruch(c, h, at, k, t) {
    if (h.col === "rgba(0,0,0,0)") return; /* Demogorgon malt seine Fangarme selbst */
    const f = farben(h.col), hh = (h.hgt || 200) * U.easeOut(Math.min(1, at / 0.09)), auf = at < 0.1 ? 1.35 - 3.5 * at : 1, breit = h.w * 1.06 * auf * (0.25 + 0.75 * Math.sqrt(k));
    c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.6 * k; schein(c, h.x, h.y - 10, h.w * 1.5 + 20, f === FEUER ? "rgba(255,120,30,.8)" : f[1].replace("rgb(", "rgba(").replace(")", ",.8)"), 0.8);
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 0.94 * k; saeuleSetzen(c, h, f, breit, hh, t);
    c._gk = k; reihe(c, f, h.x, h.y + 1, h.w * 1.5, 0.75 * (0.4 + 0.6 * k), t, saat(h));
    if (h.y - hh > (Z.cam ? Z.cam.y - 30 : -1e9)) for (let i = -1; i <= 1; i++) setze(c, flamme(f, (Math.floor(t * 13) + i + 4) % N), h.x + i * breit * 0.28, h.y - hh + 9 - (i ? 0 : 5), breit / 20 * (i ? 0.7 : 1));
    if (at < 0.12) { c.globalAlpha = 1 - at / 0.12; schein(c, h.x, h.y - 6, 40 + h.w, "rgba(255,245,215,1)", 1); }
    if (Math.random() < 0.7) Z.fx.p({ x: h.x + (Math.random() - 0.5) * h.w, y: h.y - Math.random() * 30, vx: (Math.random() - 0.5) * 160, vy: -90 - Math.random() * 160, g: 420, life: 0.7, size: 1.8, col: f[2], kind: "ember", add: true });
  }
  function einschlag(c, h, at) {
    if (at < 0.3 && Z.zonenBlitz && Z.zonenBlitz(c, h, at)) return; /* weicher Einschlag (effekte.js) */
    if (at < 0.3) { c.globalCompositeOperation = "lighter"; c.globalAlpha = 1 - at / 0.3; c.fillStyle = h.col || "#ffb040"; c.fillRect(h.x - h.w / 2, h.y - (h.hgt || 30), h.w, h.hgt || 30); }
  }
  Z.gefahrBild = {
    fire: feuer, lava: feuer, poisonpool: lache, poisoncloud: wolke, rockspike: stacheln, roots: wurzeln, breath: atem, strike: blitz, column: ausbruch, zone: einschlag,
    sleep: (c, h, at, k) => { c.globalAlpha = 0.18 * k; c.fillStyle = "#d8c040"; c.beginPath(); c.arc(h.x, h.y, h.w / 2, 0, TAU); c.fill(); }
  };
  Z.gefahrMalen = function (c, h, at, k, t) { const m = Z.gefahrBild[h.kind]; if (!m) return; c.globalAlpha = c._gk = k; m(c, h, at, k, t); };

  /* ---------- Geschosse ---------- */
  /* Komet: Kopf bei 0/0, Schweif nach links; kern = "ohne" | "glut" (gleißend) | "fels" (Brocken mit glühenden Rissen) | "seele" (dunkler Kern, Zauber) */
  function komet(f, kern, i) {
    return bild("k" + f[1] + kern + i, 56, 24, 46, 12, g => {
      const a = i / N * TAU;
      for (let l = 0; l < 3; l++) {
        const s = [1, 0.74, 0.46][l], R = 6.6 * s, L = 40 * s * (0.88 + 0.12 * sin(a + l)); g.fillStyle = f[l]; g.globalAlpha = l ? 1 : 0.8; g.beginPath(); g.arc(0, 0, R, -PI / 2, PI / 2);
        g.bezierCurveTo(-L * 0.3, R * 1.1, -L * 0.36, R * 0.5 + 2 * sin(a), -L * 0.62, R * 0.9 + 2 * sin(a + 1)); g.quadraticCurveTo(-L * 0.42, R * 0.3, -L, 2.4 * sin(a + 2) * s); g.quadraticCurveTo(-L * 0.44, -R * 0.36, -L * 0.7, -R * 0.95 + 2 * cos(a)); g.bezierCurveTo(-L * 0.4, -R * 0.6, -L * 0.3, -R * 1.15, 0, -R); g.fill();
      }
      g.globalAlpha = 1;
      if (kern === "glut") { g.fillStyle = f[3]; g.beginPath(); g.ellipse(0.4, 0, 3.6, 3.3, 0, 0, TAU); g.fill(); }
      else if (kern === "fels") { g.fillStyle = "#1c0c08"; g.beginPath(); for (let j = 0; j < 9; j++) { const w = j / 9 * TAU, r = 4.5 + 1.3 * hash(j + 5); g.lineTo(0.6 + cos(w) * r, sin(w) * r); } g.closePath(); g.fill(); g.strokeStyle = f[2]; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-3, -2); g.lineTo(-0.4, -0.6); g.lineTo(1.4, -3); g.moveTo(-0.4, -0.6); g.lineTo(0.6, 2); g.lineTo(3.6, 1.6); g.moveTo(0.6, 2); g.lineTo(-1.6, 3.6); g.stroke(); g.strokeStyle = f[3]; g.lineWidth = 1; g.beginPath(); g.arc(0.6, 0, 5.4, -0.9, 0.9); g.stroke(); }
      else if (kern === "seele") { g.fillStyle = "#160818"; g.beginPath(); g.arc(0.4, 0, 4, 0, TAU); g.fill(); g.strokeStyle = f[3]; g.lineWidth = 0.9; for (let j = 0; j < 3; j++) { const w = a + j / 3 * TAU; g.beginPath(); g.arc(0.4 + cos(w) * 1.2, sin(w) * 1.2, 3, w, w + 1.5); g.stroke(); } g.fillStyle = f[3]; g.beginPath(); g.arc(0.4, 0, 1.2, 0, TAU); g.fill(); }
    });
  }
  function fliegt(c, p, t, f, kern, s) { const v = Math.hypot(p.vx, p.vy); c.rotate(v > 12 ? Math.atan2(p.vy, p.vx) : -PI / 2); if (p.owner !== "p" && Z.boss && !Z.bossDefeated) s *= 1.15; setze(c, komet(f, kern, (Math.floor(t * 15) + Math.floor(p.x * 0.11)) % N), 0, 0, s * (0.7 + 0.3 * Math.min(1, v / 200)), s); }
  /* feste Dinge: einmal mit Kontur malen, dann drehen */
  const ding = (id, w, h, fn) => bild("d" + id, w, h, w / 2, h / 2, g => D().mitTusche(1, fn, null, [g, D()]));
  const DING = {
    stein: () => ding("stein", 26, 26, (g, d) => { d.poly(g, [-9, -4, -3, -9.4, 5, -8.4, 9.6, -2, 8.4, 5.4, 1.4, 9.4, -7, 6.4], "#7a6856"); g.fillStyle = "rgba(255,236,206,.55)"; g.beginPath(); g.moveTo(-3, -9); g.lineTo(5, -8); g.lineTo(1.4, -3); g.lineTo(-5.6, -3.4); g.fill(); g.strokeStyle = "rgba(30,14,10,.7)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(1.4, -3); g.lineTo(3, 3); g.lineTo(1.4, 9); g.moveTo(3, 3); g.lineTo(8.6, 2); g.moveTo(-5.6, -3.4); g.lineTo(-2, 2); g.lineTo(-7, 6); g.stroke(); }),
    scherbe: () => ding("scherbe", 14, 18, (g, d) => { d.poly(g, [0, -8, 2.8, 1.6, 0.6, 6.4, -3, 3], "#b4d8bc"); g.fillStyle = "#f8fff8"; g.beginPath(); g.moveTo(0, -7.4); g.lineTo(-1.6, 2); g.lineTo(0.2, 1); g.fill(); }),
    muenze: i => bild("m" + i, 12, 12, 6, 6, g => { const b = Math.max(0.16, Math.abs(cos(i / 8 * PI))); g.scale(b, 1); g.fillStyle = "#5a2e08"; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.fillStyle = "#e8a42a"; g.beginPath(); g.arc(0, 0, 4.2, 0, TAU); g.fill(); g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(-0.5, -0.6, 3.1, 0, TAU); g.fill(); g.fillStyle = "#b8741a"; g.beginPath(); g.moveTo(0, -2.4); g.lineTo(1.8, 0); g.lineTo(0, 2.4); g.lineTo(-1.8, 0); g.fill(); g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(-2.2, -2.4, 0.8, 0, TAU); g.fill(); }),
    dolch: col => ding("dolch" + col, 18, 9, (g, d) => { d.poly(g, [8, 0, 1, -2, -2, -1.7, -2, 1.7, 1, 2], col); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(6.4, 0); g.lineTo(-1, 0); g.stroke(); d.poly(g, [-3, -2.8, -1.8, -2.8, -1.8, 2.8, -3, 2.8], "#a07a3a"); d.limb(g, -6.6, 0, -3.4, 0, 1.7, "#4a3028"); }),
    pfeil: (schaft, feder, l) => ding("pfeil" + schaft + feder + l, 30, 9, (g, d) => { d.limb(g, 3 - l, 0, 3, 0, 1.3, schaft); d.poly(g, [7.4, 0, 2.2, -2.2, 3.4, 0, 2.2, 2.2], "#d8d0c8"); d.poly(g, [3.4 - l, 0, 1 - l, -2.4, 5 - l, -2.4, 7 - l, 0], feder); d.poly(g, [3.4 - l, 0, 1 - l, 2.4, 5 - l, 2.4, 7 - l, 0], feder); }),
    nadel: () => ding("nadel", 18, 7, (g, d) => { d.poly(g, [7.6, 0, -5, -1.7, -6.8, 0, -5, 1.7], "#a8b46a"); g.fillStyle = "#fbffd8"; g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -1.1); g.lineTo(-3, 0); g.fill(); }),
    feder: () => ding("feder", 22, 10, (g, d) => { d.poly(g, [9.6, 0, 3, -2.8, -5, -3.4, -8.6, 0, -5, 3.4, 3, 2.8], "#4a4650"); g.strokeStyle = "#d8ccc0"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(9, 0); g.lineTo(-9.6, 0); g.stroke(); g.strokeStyle = "rgba(20,8,16,.7)"; g.lineWidth = 0.5; g.beginPath(); for (let x = -5; x < 6; x += 2.4) { g.moveTo(x + 1.6, 0); g.lineTo(x - 1, -2.6); g.moveTo(x + 1.6, 0); g.lineTo(x - 1, 2.6); } g.stroke(); }),
    flasche: (col, bombe) => ding("fl" + col + bombe, 14, 16, (g, d) => { if (bombe) { d.circ(g, 0, 1, 4.4, col); d.poly(g, [-1.5, -5, 1.5, -5, 1.7, -2.6, -1.7, -2.6], "#8a7a68"); } else { d.poly(g, [-1.3, -5.4, 1.3, -5.4, 1.3, -2, 3.8, 1.6, 2.6, 5, -2.6, 5, -3.8, 1.6, -1.3, -2], col); d.poly(g, [-1.5, -7, 1.5, -7, 1.5, -5.2, -1.5, -5.2], "#c8a070"); } g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-1.6, 0.6, 0.8, 1.5, 0.3, 0, TAU); g.fill(); })
  };
  /* Welle am Boden: bricht in Laufrichtung */
  function brecher(f, i) {
    return bild("b" + f[1] + i, 34, 30, 17, 27, g => { const a = i / N * TAU; for (let l = 0; l < 4; l++) { const s = [1, 0.76, 0.5, 0.25][l], h = 21 * s * (0.92 + 0.08 * sin(a + l)); g.fillStyle = f[l]; g.globalAlpha = l ? 1 : 0.8; g.beginPath(); g.moveTo(-14 * s, 1); g.bezierCurveTo(-8 * s, -h * 0.3, -5 * s, -h * 0.95, 4 * s + sin(a), -h); g.quadraticCurveTo(12 * s, -h * 0.92, 12.6 * s, -h * 0.5 + sin(a + 1)); g.quadraticCurveTo(8 * s, -h * 0.72, 6 * s, -h * 0.4); g.quadraticCurveTo(7 * s, -h * 0.14, 12 * s, 1); g.closePath(); g.fill(); } });
  }
  /* Sichel: fliegende Schall-, Licht- und Glutwelle */
  function sichel(f) { return bild("i" + f[1], 34, 40, 20, 20, g => { for (let l = 0; l < 4; l++) { const s = [1, 0.8, 0.58, 0.36][l], v = l * 1.6; g.fillStyle = f[l]; g.globalAlpha = l ? 0.95 : 0.65; g.beginPath(); g.moveTo(-9 + v, -17 * s); g.quadraticCurveTo(13 + v * 0.2, -9 * s, 12, 0); g.quadraticCurveTo(13 + v * 0.2, 9 * s, -9 + v, 17 * s); g.quadraticCurveTo(3 + v * 1.5, 7 * s, 3 + v * 1.6, 0); g.quadraticCurveTo(3 + v * 1.5, -7 * s, -9 + v, -17 * s); g.fill(); } }); }
  function netz(c, p) {
    c.rotate(p.t * 3); const R = 7.5;
    for (const [w, col] of [[2, "rgba(30,14,20,.7)"], [0.8, p.k.col]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; c.moveTo(0, 0); c.lineTo(cos(a) * R, sin(a) * R); } for (const r of [0.45, 0.75, 1]) for (let i = 0; i <= 7; i++) { const a = i / 7 * TAU, b = a - TAU / 14; if (i) c.quadraticCurveTo(cos(b) * R * r * 0.78, sin(b) * R * r * 0.78, cos(a) * R * r, sin(a) * R * r); else c.moveTo(cos(a) * R * r, sin(a) * R * r); } c.stroke(); }
  }
  function blase(c, p) {
    const r = 6.4 + sin(p.t * 8) * 0.8; c.fillStyle = "rgba(20,40,28,.5)"; c.beginPath(); c.arc(0, 0, r + 0.9, 0, TAU); c.fill(); c.fillStyle = "rgba(140,200,160,.5)"; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = "#d8f4e0"; c.lineWidth = 0.9; c.beginPath(); c.arc(0, 0, r - 0.6, 0, TAU); c.stroke(); c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(-r * 0.42, -r * 0.45, 1.8, 1.1, -0.7, 0, TAU); c.fill(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(r * 0.45, r * 0.4, 0.7, 0, TAU); c.fill();
  }
  function schuss(c, p) {
    const bolzen = p.kind.indexOf("bolzen") >= 0; c.rotate(p.rot);
    if (p.critAlways) { c.globalCompositeOperation = "lighter"; schein(c, -4, 0, 9, "rgba(255,210,120,.8)", 0.8); c.globalCompositeOperation = "source-over"; }
    setze(c, DING.pfeil(p.k.col, p.kind === "pfeil" && p.critAlways ? "#ffd27a" : "#a04030", bolzen ? 11 : 14), 0, 0);
  }
  const wurf = bombe => (c, p, t) => { c.rotate(p.rot); setze(c, DING.flasche(p.k.col, bombe), 0, 0); if (p.k.fuse || p.kind === "bombe") { c.translate(0, -6); schein(c, 0, 0, 4 + 2 * sin(t * 40), "rgba(255,190,90,1)", 1); c.fillStyle = "#fff4d0"; c.fillRect(-0.6, -0.6, 1.2, 1.2); } };
  /* Bodenwelle aus Fels: Die Platten stehen fest in der Welt; läuft die Welle unter ihnen durch, schießen sie hoch, kippen nach
     vorn und sinken hinter ihr zurück – darunter glüht der Riss. Wasser bricht weiter als Welle (brecher). */
  function felswelle(c, p, f) {
    const d = p.vx < 0 ? -1 : 1, H = (p.owner === "p" ? 17 : 23) * Math.min(1, p.t * 9 + 0.3) * Math.min(1, (p.life - p.t) * 5), fuss = 6, a = Math.floor((p.x - 34) / 6.5), n = lean() ? 2 : 1, glut = f === FEUER ? "#ff7a1e" : "#e8a04a";
    c.lineJoin = "round";
    c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.5; c.fillStyle = glut; c.beginPath(); c.ellipse(-d * 6, fuss, 22, 3, 0, 0, TAU); c.fill(); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    for (let i = a; i < a + 12; i += n) {
      const x = i * 6.5 + hash(i) * 4 - p.x, q = x * d, k = q > 0 ? 1 - q / 17 : Math.exp(q / 15); if (k < 0.08) continue;
      const h = H * k * (0.62 + 0.55 * hash(i + 40)), b = 4.2 + 3 * hash(i + 9), kipp = d * (q > 0 ? 0.42 : 0.16) + (hash(i + 77) - 0.5) * 0.34;
      c.save(); c.translate(x, fuss + 1); c.rotate(kipp);
      c.fillStyle = f === FEUER ? "#3a1c12" : f[0]; c.beginPath(); c.moveTo(-b, 0); c.lineTo(-b * 0.5, -h * 0.72); c.lineTo(b * 0.12, -h); c.lineTo(b * 0.8, -h * 0.5); c.lineTo(b, 0); c.closePath(); c.strokeStyle = "#0c0606"; c.lineWidth = 1.4; c.stroke(); c.fill();
      c.fillStyle = f === FEUER ? "#7a4428" : f[1]; c.beginPath(); c.moveTo(-b * 0.86, 0); c.lineTo(-b * 0.42, -h * 0.68); c.lineTo(b * 0.1, -h * 0.94); c.lineTo(b * 0.02, 0); c.closePath(); c.fill();
      c.fillStyle = f === FEUER ? "#ffb060" : f[2]; c.beginPath(); c.moveTo(-b * 0.42, -h * 0.68); c.lineTo(b * 0.1, -h * 0.95); c.lineTo(-b * 0.02, -h * 0.6); c.closePath(); c.fill();
      c.restore();
    }
    if (!Z.paused && Math.random() < (lean() ? 0.1 : 0.4)) Z.fx.p({ x: p.x - d * (6 + Math.random() * 14), y: p.y + 2, vx: -d * 14, vy: -14 - Math.random() * 26, life: 0.6, size: 4 + Math.random() * 3, col: Z.dustCol || "#8a7a70", kind: "smoke", g: -10, drag: 0.94 });
  }
  const welle = (c, p, t) => { const f0 = wellenFarbe(p); if (p.owner === "e" && f0 !== WASSER && p.k.ground) return felswelle(c, p, f0); c.globalAlpha = Math.min(1, (p.life - p.t) * 5); const s = p.owner === "p" ? 1 : 1.2; setze(c, brecher(wellenFarbe(p), Math.floor(t * 14) % N), 0, 6, p.vx < 0 ? -s : s); };
  const schall = (c, p) => { const a = 1 - p.t / p.life, s = 0.9 + 0.25 * (1 - a); c.globalAlpha = Math.min(1, a * 1.6); setze(c, sichel(farben(p.k.col)), 0, 0, p.vx < 0 ? -s : s, s); };
  /* Wurfanker mit Kette zur Hand */
  function anker(c, p) {
    const P = Z.player; if (P) { c.strokeStyle = "#1a100c"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(P.x + P.w / 2 - p.x, P.y + 12 - p.y); c.lineTo(0, 0); c.stroke(); c.strokeStyle = "#a08c74"; c.lineWidth = 1.1; c.setLineDash([2.4, 1.4]); c.beginPath(); c.moveTo(P.x + P.w / 2 - p.x, P.y + 12 - p.y); c.lineTo(0, 0); c.stroke(); c.setLineDash([]); }
    c.rotate(p.t * 14); setze(c, ding("anker", 20, 20, (g, d) => { g.lineCap = "round"; for (const [w, col] of [[3.6, "#160e0c"], [2.2, "#9a8a7a"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 6.4); g.moveTo(-3.6, -3); g.lineTo(3.6, -3); g.moveTo(-6, 2); g.quadraticCurveTo(-4, 6.6, 0, 6.6); g.quadraticCurveTo(4, 6.6, 6, 2); g.stroke(); } d.poly(g, [-7.6, 3.4, -6, -0.6, -4, 3], "#c8b8a4"); d.poly(g, [7.6, 3.4, 6, -0.6, 4, 3], "#c8b8a4"); }), 0, 0);
  }
  Z.geschossBild = {
    pfeil: schuss, e_pfeil: schuss, bolzen: schuss, e_bolzen: schuss, regenpfeil: schuss,
    e_feder: (c, p) => { c.rotate(p.rot); setze(c, DING.feder(), 0, 0); },
    e_nadel: (c, p) => { c.rotate(p.rot); setze(c, DING.nadel(), 0, 0); },
    messer: (c, p) => { /* Wurfmesser: kurzer heller Wirbelschweif, dann die drehende Klinge */
      if (p.owner === "p") { c.globalCompositeOperation = "lighter"; c.strokeStyle = "rgba(255,235,200,.4)"; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 5.4, p.rot - 2.4, p.rot); c.stroke(); c.globalCompositeOperation = "source-over"; }
      c.rotate(p.rot); setze(c, DING.dolch(p.k.col), 0, 0); },
    e_dolch: (c, p) => { c.rotate(p.rot); setze(c, DING.dolch(p.k.col), 0, 0); },
    phiole: wurf(0), e_phiole: wurf(0), bombe: wurf(1), e_bombe: wurf(1),
    e_feuerball: (c, p, t) => fliegt(c, p, t, FEUER, "glut", 1), e_glut: (c, p, t) => fliegt(c, p, t, FEUER, "fels", 0.95), e_funke: (c, p, t) => fliegt(c, p, t, GOLD, "glut", 0.72),
    feuerkugel: (c, p, t) => fliegt(c, p, t, FEUER, "glut", 0.95), e_gift: (c, p, t) => fliegt(c, p, t, GIFT, "glut", 0.8), e_saeure: (c, p, t) => fliegt(c, p, t, GIFT, "glut", 0.7), e_kugel: (c, p, t) => fliegt(c, p, t, farben(p.k.col), "seele", 1.05),
    netz, e_netz: netz, e_blase: blase, anker,
    falle: (c, p, t) => { setze(c, ding("falle" + (p.armed ? 1 : 0), 18, 12, (g, d) => { d.limb(g, -6, 1.6, 6, 1.6, 2, "#6a6058"); for (let i = -5; i <= 5; i += 2.5) d.poly(g, [i - 1.3, 1, i, p.armed ? -4 : -1.6, i + 1.3, 1], "#c8b8a8"); }), 0, -1.6); if (p.armed) { c.fillStyle = t % 0.6 < 0.3 ? "#ff5a3a" : "#7a2a1a"; c.fillRect(-1, -1.6, 2, 1.6); } },
    lichtwelle: schall, glutsichel: schall, e_schall: schall, schockwelle: welle, e_welle: welle,
    e_stein: (c, p) => { c.rotate(p.rot); setze(c, DING.stein(), 0, 0); }, stein: (c, p) => { c.rotate(p.rot); setze(c, DING.stein(), 0, 0, 0.42); },
    eis: (c, p) => { c.rotate(Math.atan2(p.vy, p.vx) + PI / 2); setze(c, DING.scherbe(), 0, 0); },
    e_scherbe: (c, p) => { c.rotate(p.t * 6); setze(c, DING.scherbe(), 0, 0); },
    e_zahn: (c, p) => setze(c, DING.muenze(Math.floor(p.t * 18 + Math.abs(p.rot || 0) * 3) % 8), 0, 0)
  };
  /* true = diese Art hat ein gemaltes Bild */
  Z.geschossMalen = function (c, p, t) { const m = Z.geschossBild[p.kind]; if (!m) return false; m(c, p, t); return true; };
  Z.gefahrenbild = { flamme: (c, x, y, s, t, col) => setze(c, flamme(farben(col), Math.floor(t * 13) % N), x, y, s), bilder: () => BILD.size };
})();
