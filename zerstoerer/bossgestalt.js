/* Glut und Asche · Bossgestalten – Werkzeugkasten und einziger Zeichenweg für alle Bosse und Wächter (bossgestalt.js)

   Warum: Bosse liefen früher durch dieselben Hüllen wie jeder Goblin (Stauchen, Kippen, Aura, Randlicht, Zucken …: neun
   Schichten übereinander). Große Wesen wirkten dadurch wie Spielzeug, und niemand konnte mehr sagen, welche Schicht was tut.
   Jetzt gilt: ein Boss = eine Gestalt = ein Skelett. Z.drawEnemy verzweigt ganz außen (siehe „Einhängen“ unten).

   Aufbau einer Gestalt (bossdrachen.js, bossbestien.js …):
     BG.reg("themberchaud", { bau(M) → Teile, zeichne(c, B) , hoehe, breite, … })
   · Teile werden einmal fein gemalt (Schuppen, Narben, Randlicht) und danach nur noch bewegt (drawImage) – mehr Einzelheiten
     bei weniger Aufwand je Bild als vorher.
   · B (Bühne) enthält alles, was eine Gestalt je Bild braucht: Zeit, Angriffslage, Blick zum Spieler, Federn, Werkzeuge.
   · Leuchtendes (Augen, Glut, Rachen) zeichnet B.leucht: es liegt nach dem Lichtdurchgang über der Dunkelheit.
   Koordinaten: Weltpunkte, Füße bei y = 0, Blick nach +x. Keine Werte, Trefferflächen oder Zeiten – nur Bild. Kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.bossGestalt) return;
  const PI = Math.PI, TAU = PI * 2;
  const cl = Z.U.clamp, lp = Z.U.lerp;
  const eo = Z.U.easeOut, ei = k => k * k, eio = Z.U.easeInOut;
  const glatt = (v, a, b) => { const k = cl((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const BG = (Z.bossGestalt = { gestalten: {}, zaehler: { bild: 0, teile: 0 } });

  /* ======================= 1. MALEN (einmalig je Teil) ======================= */
  /* fester Zufall je Teil, damit Schuppen und Narben bei jedem Neuaufbau gleich sitzen */
  function wuerfel(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
  /* weiche Kurve durch Punkte (Catmull-Rom); Punkt mit drittem Wert 1 = scharfe Ecke */
  function pfad(p, offen) {
    const P = new Path2D(), n = p.length, at = i => p[offen ? cl(i, 0, n - 1) : (i + n) % n];
    P.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (offen ? n - 1 : n); i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = 1 / 6;
      const b1 = b[2] ? [b[0], b[1]] : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k], c1 = c[2] ? [c[0], c[1]] : [c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k];
      P.bezierCurveTo(b1[0], b1[1], c1[0], c1[1], c[0], c[1]);
    }
    if (!offen) P.closePath();
    return P;
  }
  const verlauf = (g, x0, y0, x1, y1, farben) => { const v = g.createLinearGradient(x0, y0, x1, y1); farben.forEach((f, i) => v.addColorStop(farben.length < 2 ? 0 : i / (farben.length - 1), f)); return v; };
  const M = {
    pfad, verlauf, wuerfel,
    /* Grundform: Verlauf, weiche Randschatten, Muster, Randlicht oben, Widerschein unten, dunkle Kontur */
    form(g, p, o) {
      const P = p instanceof Path2D ? p : pfad(p);
      g.save(); g.fillStyle = o.f; g.fill(P); g.clip(P);
      if (o.muster) { g.save(); o.muster(g); g.restore(); }
      const t = o.tief == null ? 1 : o.tief;
      if (t > 0) { g.strokeStyle = o.schatten || "rgba(6,2,4,.16)"; for (const w of [14, 10, 7, 4.5, 2.5]) { g.lineWidth = w * t; g.stroke(P); } }
      if (o.licht) { g.save(); g.translate(o.lx || 0, (o.lb || 1.5) * 0.8); g.strokeStyle = o.licht; g.lineWidth = o.lb || 1.5; g.stroke(P); g.restore(); }
      if (o.glut) { g.save(); g.translate(0, -(o.gb || 1.8) * 0.8); g.strokeStyle = o.glut; g.lineWidth = o.gb || 1.8; g.stroke(P); g.restore(); }
      g.restore();
      if (o.rand !== 0) { g.strokeStyle = o.randf || "#080305"; g.lineWidth = o.rand || 1.1; g.lineJoin = "round"; g.stroke(P); }
      return P;
    },
    /* Schuppenreihen in einem Kasten (im Zuschnitt einer Form); r = Größe, w = Drehung */
    schuppen(g, x0, y0, x1, y1, r, dunkel, hell, w, seed) {
      const R = wuerfel(seed || 7), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0) / 2 + r;
      g.save(); g.translate(cx, cy); g.rotate(w || 0); g.lineWidth = Math.max(0.35, r * 0.14); g.lineCap = "round";
      let z = 0;
      for (let y = -L; y < L; y += r * 0.82, z++) for (let x = -L + (z % 2) * r * 0.75; x < L; x += r * 1.5) {
        const s = r * (0.86 + R() * 0.24);
        g.strokeStyle = dunkel; g.beginPath(); g.arc(x, y, s, 0.12 * PI, 0.88 * PI); g.stroke();
        if (hell && R() < 0.7) { g.strokeStyle = hell; g.beginPath(); g.arc(x - s * 0.08, y - s * 0.2, s * 0.78, 0.3 * PI, 0.66 * PI); g.stroke(); }
      }
      g.restore();
    },
    /* zulaufende, gebogene Form (Horn, Kralle, Stachel, Zahn): Mittellinie als quadratische Kurve, Breite w0 → w1 */
    horn(g, x0, y0, xm, ym, x1, y1, w0, o) {
      const n = o.n || 12, L = [], R = [], w1 = o.w1 || 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t, x = u * u * x0 + 2 * u * t * xm + t * t * x1, y = u * u * y0 + 2 * u * t * ym + t * t * y1;
        let dx = 2 * u * (xm - x0) + 2 * t * (x1 - xm), dy = 2 * u * (ym - y0) + 2 * t * (y1 - ym); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const w = lp(w0, w1, Math.pow(t, o.p || 0.85)) / 2; L.push([x - dy * w, y + dx * w]); R.push([x + dy * w, y - dx * w]);
      }
      const P = new Path2D(); P.moveTo(L[0][0], L[0][1]); for (const q of L) P.lineTo(q[0], q[1]); for (let i = n; i >= 0; i--) P.lineTo(R[i][0], R[i][1]); P.closePath();
      g.save(); g.fillStyle = o.f; g.fill(P); g.clip(P);
      if (o.ringe) { g.strokeStyle = o.ringf || "rgba(0,0,0,.35)"; g.lineWidth = 0.6; for (let i = 1; i < o.ringe; i++) { const j = Math.min(n, Math.round((i / o.ringe) * n)); g.beginPath(); g.moveTo(L[j][0], L[j][1]); g.quadraticCurveTo((L[j][0] + R[j][0]) / 2 + (x1 - x0) * 0.03, (L[j][1] + R[j][1]) / 2 + (y1 - y0) * 0.03, R[j][0], R[j][1]); g.stroke(); } }
      if (o.licht) { g.strokeStyle = o.licht; g.lineWidth = Math.max(0.5, w0 * 0.16); g.translate(0, w0 * 0.1); g.stroke(P); }
      g.restore();
      if (o.rand !== 0) { g.strokeStyle = o.randf || "#080305"; g.lineWidth = o.rand || 0.8; g.lineJoin = "round"; g.stroke(P); }
    },
    /* Zahnreihe entlang einer Strecke, Spitzen in Richtung (nx, ny); unregelmäßig */
    zaehne(g, x0, y0, x1, y1, n, len, nx, ny, o) {
      const R = wuerfel((o && o.seed) || 3), dx = (x1 - x0) / n, dy = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const l = len * (0.55 + R() * 0.75) * (o && o.fang && (i === n - 1 || i === n - 3) ? 1.7 : 1), x = x0 + dx * (i + 0.5), y = y0 + dy * (i + 0.5), b = Math.hypot(dx, dy) * 0.52;
        const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
        g.beginPath(); g.moveTo(x - ux * b, y - uy * b); g.quadraticCurveTo(x - ux * b * 0.3 + nx * l * 0.5, y - uy * b * 0.3 + ny * l * 0.5, x + nx * l + ux * b * 0.2, y + ny * l + uy * b * 0.2); g.quadraticCurveTo(x + ux * b * 0.7 + nx * l * 0.4, y + uy * b * 0.7 + ny * l * 0.4, x + ux * b, y + uy * b); g.closePath();
        g.fillStyle = (o && o.f) || "#e8dcc0"; g.fill(); g.strokeStyle = "rgba(20,8,6,.8)"; g.lineWidth = 0.45; g.stroke();
      }
    },
    linie(g, p, w, f) { g.strokeStyle = f; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(pfad(p, true)); },
    /* gezackter Riss (für Glutadern): Zufallsweg von a nach b mit Seitenästen */
    riss(g, x0, y0, x1, y1, w, f, seed, aeste) {
      const R = wuerfel(seed || 5), n = 6, L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, p = [];
      for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (R() - 0.5) * L * 0.22 : 0; p.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
      g.strokeStyle = f; g.lineCap = "round"; g.lineJoin = "round";
      for (let i = 0; i < n; i++) { g.lineWidth = w * (1 - (i / n) * 0.75); g.beginPath(); g.moveTo(p[i][0], p[i][1]); g.lineTo(p[i + 1][0], p[i + 1][1]); g.stroke(); }
      for (let a = 0; a < (aeste || 0); a++) { const i = 1 + Math.floor(R() * (n - 1)), q = p[i], l = L * (0.12 + R() * 0.2), s = R() < 0.5 ? 1 : -1; g.lineWidth = w * 0.45; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + nx * l * s + (x1 - x0) * 0.06, q[1] + ny * l * s + (y1 - y0) * 0.06); g.stroke(); }
    }
  };
  BG.M = M;

  /* ---------- Teile-Zwischenspeicher ---------- */
  /* Teil: Kasten x0..x1 / y0..y1 in lokalen Punkten + Malfunktion; optional zweite Malfunktion „glut“ (leuchtende Adern,
     wird additiv mit pulsierender Stärke darübergelegt). Farbfassungen: 0 normal, 1 hinten (dunkel), 2 getroffen (hell), 3 Glut */
  function teil(x0, y0, x1, y1, mal, glut) { return { x0, y0, w: x1 - x0, h: y1 - y0, mal, glut, bild: [], ps: 0 }; }
  BG.teil = teil;
  const dichte = gr => { const s = ((Z.gfx && Z.gfx.scale) || 2) * gr, lean = Z.gq && Z.gq.lean; return cl(Math.ceil(s * (lean ? 0.75 : 1) * 2) / 2, 1, 5); };
  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function bildVon(T, fassung, ps) {
    if (T.ps !== ps) { T.bild = []; T.ps = ps; }
    let b = T.bild[fassung]; if (b) return b;
    b = leinwand(T.w * ps, T.h * ps); const g = b.getContext("2d"); BG.zaehler.teile++;
    if (fassung === 0 || fassung === 3) { g.setTransform(ps, 0, 0, ps, -T.x0 * ps, -T.y0 * ps); (fassung ? T.glut : T.mal)(g, M); }
    else { g.drawImage(bildVon(T, 0, ps), 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = fassung === 1 ? "rgba(8,3,8,.58)" : "rgba(255,236,214,.72)"; g.fillRect(0, 0, b.width, b.height); }
    T.bild[fassung] = b; return b;
  }
  /* Bilder freigeben: beim Gebietswechsel alle, nach einem Bildnis nur, was gerade niemand im Kampf braucht */
  function raeumen(g) { const lauf = o => { for (const k in o) { const t = o[k]; if (t && t.bild) { t.bild = []; t.ps = 0; } else if (Array.isArray(t)) lauf(t); } }; if (g.varianten) for (const v in g.varianten) lauf(g.varianten[v]); else if (g.teile) lauf(g.teile); }
  const entbehrlich = g => { if (!(Z.enemies || []).some(q => nach(q) === g)) raeumen(g); };
  Z.dazu("loadArea", () => { for (const id in BG.gestalten) raeumen(BG.gestalten[id]); });

  /* ======================= 2. BEWEGEN ======================= */
  /* Knie eines zweigliedrigen Beins; b = Beugerichtung */
  BG.knie = function (hx, hy, fx, fy, l1, l2, b) {
    let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 0.001; const mx = l1 + l2 - 0.01;
    if (d > mx) { fx = hx + (dx / d) * mx; fy = hy + (dy / d) * mx; dx = fx - hx; dy = fy - hy; d = mx; }
    const a = cl((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * (b || 1);
    return [hx + (dx * a - dy * h) / d, hy + (dy * a + dx * h) / d, fx, fy];
  };
  /* Kurve (kubische Bézier) → n + 1 Punkte mit Richtung */
  BG.bogen = function (x0, y0, x1, y1, x2, y2, x3, y3, n) {
    const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, f = t * t * t; o.push([a * x0 + b * x1 + d * x2 + f * x3, a * y0 + b * y1 + d * y2 + f * y3]); } return o;
  };

  const ZU = new WeakMap();
  function zustand(e, time) {
    let s = ZU.get(e); if (!s) { s = { f: {}, lt: null, weg: 0, fuss: {}, blick: e.face || 1, geb: time }; ZU.set(e, s); }
    s.dt = s.lt == null ? 0 : cl(time - s.lt, 0, 0.1); s.neu = s.lt == null; s.lt = time; return s;
  }
  BG.zustand = e => ZU.get(e);

  /* Angriffslage: ph "" | "pre" | "act" | "post", k = Fortschritt im Abschnitt, mv = Technik */
  function lage(e, d) {
    const L = { mv: "", ph: "", k: 0, lang: 0, t: 0 }, m = e.mv, md = m && d.moves && d.moves[m.id], a = e.act && e.act.a;
    if (a) { /* Zwischenbosse: gewöhnliche Angriffe (gegner.js) */
      L.mv = a.nm || a.k || ""; L.ph = e.act.phase; L.t = e.act.t; const gap = L.ph === "act" && a.n > 1 && a.gap ? a.gap : 0; B.kombo = gap ? Math.floor(L.t / gap) : 0;
      L.k = cl((gap ? L.t % gap : L.t) / Math.max(0.05, L.ph === "pre" ? a.pre || 0.3 : L.ph === "act" ? gap || a.act || 0.1 : a.post || 0.3), 0, 1); L.lang = L.k;
    }
    if (md) {
      L.mv = m.id; L.ph = m.stage; L.t = m.t;
      if (m.stage === "pre") L.k = L.lang = cl(m.t / Math.max(0.01, md.pre || 0.5), 0, 1);
      else if (m.stage === "act") { const du = m.dur != null ? m.dur : md.dur || 0.2; L.k = cl(m.t / Math.max(0.08, Math.min(du, 0.35)), 0, 1); L.lang = cl(m.t / Math.max(0.05, du), 0, 1); }
      else L.k = L.lang = cl(m.t / Math.max(0.01, md.post || 0.5), 0, 1);
    }
    return L;
  }

  /* Treffer-Aufleuchten: hell ist nur, was nahe am Treffpunkt liegt – je größer das Teil, desto schwächer. Ein Drache, der bei
     jedem Hieb von Kopf bis Schwanz weiß wird, wirkt wie Papier. Ohne Treffpunkt (Gift, Brand) glimmt die Gestalt nur schwach. */
  const BO = { x: 0, y: 0, r: 0 };
  function blitzOrt(c, e) {
    BO.r = 0; if (!e.tref) return; const m = c.getTransform(), k = Math.hypot(m.a, m.b) / B.gr || 1, x = (e.tref[0] - B.cx) * B.f / B.gr, y = (e.tref[1] - B.fy) / B.gr;
    BO.x = m.a * x + m.c * y + m.e; BO.y = m.b * x + m.d * y + m.f; BO.r = 40 * k;
  }
  function blitzStaerke(c, T) {
    if (!(BO.r > 0)) return 0.13 * B.blitz;
    const m = c.getTransform(), D = m.a * m.d - m.b * m.c; if (Math.abs(D) < 1e-9) return 0;
    const dx = BO.x - m.e, dy = BO.y - m.f, lx = (m.d * dx - m.c * dy) / D, ly = (m.a * dy - m.b * dx) / D; /* Treffpunkt in den Maßen des Teils */
    const ex = lx - cl(lx, T.x0, T.x0 + T.w), ey = ly - cl(ly, T.y0, T.y0 + T.h), k = Math.sqrt(Math.abs(D)), d = Math.hypot(ex, ey) * k / BO.r, gr = Math.max(T.w, T.h) * k / BO.r;
    return B.blitz * (0.06 + 0.56 * Math.exp(-d * d * 2.2) * Math.min(1, 1.5 / Math.max(1, gr)));
  }

  const ruhigM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  /* Leuchten nach dem Lichtdurchgang: Einträge in Bildpunkten (die Matrix der Zeichenstelle ist schon eingerechnet) */
  const LEUCHT = [];
  const B = {
    pi: PI, cl, lp, eo, ei, eio, glatt, knie: BG.knie, bogen: BG.bogen, M,
    /* Teil zeichnen: im aktuellen Koordinatensystem; hinten = dunklere Fassung; glut = Stärke der Adern 0..1 */
    teil(c, T, hinten, glut) {
      c.drawImage(bildVon(T, hinten ? 1 : 0, B.ps), T.x0, T.y0, T.w, T.h);
      if (B.blitz > 0) { const a = c.globalAlpha, k = blitzStaerke(c, T); if (k > 0.01) { c.globalAlpha = a * k; c.drawImage(bildVon(T, 2, B.ps), T.x0, T.y0, T.w, T.h); c.globalAlpha = a; } }
      if (glut > 0.02 && T.glut) { const a = c.globalAlpha; c.globalAlpha = a * Math.min(1, glut); c.globalCompositeOperation = "lighter"; c.drawImage(bildVon(T, 3, B.ps), T.x0, T.y0, T.w, T.h); c.globalCompositeOperation = "source-over"; c.globalAlpha = a; }
    },
    /* Teil an einem Punkt mit Drehung (und optionaler Größe) */
    an(c, T, x, y, w, hinten, glut, sx, sy) { c.save(); c.translate(x, y); if (w) c.rotate(w); if (sx || sy) c.scale(sx || 1, sy || sx || 1); B.teil(c, T, hinten, glut); c.restore(); },
    /* Glied zwischen zwei Gelenken: Teil ist entlang +x von 0 bis len gemalt */
    glied(c, T, len, x0, y0, x1, y1, hinten, glut) { const dx = x1 - x0, dy = y1 - y0; c.save(); c.translate(x0, y0); c.rotate(Math.atan2(dy, dx)); c.scale(Math.hypot(dx, dy) / len, 1); B.teil(c, T, hinten, glut); c.restore(); },
    /* weich nachziehen (rate je Sekunde) bzw. federnd (schwingt über) */
    folge(n, ziel, rate) { const f = B.S.f; if (f[n] == null || B.S.neu) return (f[n] = ziel); return (f[n] += (ziel - f[n]) * (1 - Math.exp(-rate * B.dt))); },
    feder(n, ziel, k, d) {
      const f = B.S.f, v = n + "'"; if (f[n] == null || B.S.neu) { f[v] = 0; return (f[n] = ziel); }
      let h = B.dt; while (h > 0) { const s = Math.min(h, 0.012); f[v] += ((ziel - f[n]) * k - f[v] * d) * s; f[n] += f[v] * s; h -= s; } return f[n];
    },
    /* Schrittfolge aus dem zurückgelegten Weg: liefert [Fußversatz, Hub]; tritt fest auf (Beben, Staub), wenn schwer > 0 */
    schritt(n, versatz, laenge, hub, schwer) {
      const S = B.S, u = (((S.weg / laenge + versatz) % 1) + 1) % 1, g = B.gang, st = 0.62; let x, y = 0;
      if (u < st) x = 0.5 - u / st; else { const k = (u - st) / (1 - st); x = -0.5 + eio(k); y = -Math.sin(k * PI) * hub; }
      const steht = u < st; if (schwer > 0 && g > 0.3 && steht && S.fuss[n] === false && !B.still) tritt(schwer, x * laenge * 0.62); S.fuss[n] = steht;
      return [x * laenge * 0.62 * g, y * g];
    },
    /* Leuchtpunkt / Leuchtform nach dem Licht. fn(c) zeichnet im selben Koordinatensystem wie jetzt */
    leucht(c, x, y, r, col, a) { if (B.still) { Z.draw.glow(c, x, y, r, col, a); return; } const m = c.getTransform(); LEUCHT.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, r: r * Math.hypot(m.a, m.b), col, a: (a == null ? 1 : a) * c.globalAlpha }); },
    danach(c, fn) { if (B.still) { c.save(); fn(c); c.restore(); return; } LEUCHT.push({ m: c.getTransform(), fn, a: c.globalAlpha }); },
    merkKopf(x, y) { B.S.kopf = B.welt(x, y); },
    /* Faust, Waffe, Kralle, Schweif melden (bosswucht.js): schnelle Bewegung zieht eine Spur, Aufprall am Boden schlägt ein.
       o: { boden: so nah über dem Boden zählt es als Aufprall, kraft, heiss, farbe, stumm: keine Spur } */
    spur(n, x, y, r, o) { if (Z.bossWucht) Z.bossWucht.spur(B, n, x, y, r, o); },
    merkQuelle(x, y) { B.S.quelle = B.welt(x, y); B.S.quelleT = B.t; }, /* woraus Zauber und Würfe kommen: Hand, Stabspitze (sonst der Kopf) */
    welt(x, y) { return [B.cx + x * B.f * B.gr, B.fy + y * B.gr]; },
    licht(x, y, r, col, a) { if (Z.addLight && !B.still) { const p = B.welt(x, y); Z.addLight(p[0], p[1], r * B.gr, col, a); } },
    funke(rate, x, y, o) { if (B.still || !Z.fx || Z.R() >= rate * B.dt) return; const p = B.welt(x, y); Z.fx.p(Object.assign({}, o, { x: p[0], y: p[1], vx: (o.vx || 0) * B.f })); }
  };
  function tritt(schwer, x) {
    const FX = Z.fx, p = B.welt(x, 0); if (!FX) return;
    FX.addShake(schwer); if (schwer >= 1.2 && Z.umwelt) { Z.umwelt.staub(p[0], p[1] - 40, schwer >= 2 ? 4 : 2, 150); Z.umwelt.stoss(p[0], p[1] - 60, 170, 0.35 * schwer); } if (Z.audio) Z.audio.play("land", { vol: 0.16 + schwer * 0.09, rate: 0.5, x: p[0], gap: 0.08 });
    if (!(Z.gq && Z.gq.lean)) FX.burst(p[0], p[1] - 1, 4, { col: Z.dustCol || "#8a7a70", sp: 46 + schwer * 10, ang: -PI / 2, spread: 2.6, life: 0.55, size: 2.6, kind: "smoke", g: -10, drag: 0.93 });
  }

  /* ======================= 3. EIN BOSS, EIN BILD ======================= */
  const schluessel = new WeakMap();
  /* Bossdefinitionen werden je Kampf kopiert (Object.create) – die Gestalt hängt an der Kennung, nicht am Objekt */
  function nach(e) {
    const d = e && e.def; if (!d) return null; const g = BG.gestalten[e.id]; if (g) return g;
    let k = schluessel.get(d); if (k === undefined) { k = ""; for (const id in BG.gestalten) { const q = Z.BOSSDEF[id] || Z.ENEMIES[id]; if (q === d || (q && Object.getPrototypeOf(d) === q)) { k = id; break; } } schluessel.set(d, k); }
    return (k && BG.gestalten[k]) || null;
  }
  const fuer = e => { const g = nach(e); return g && !g.nurBild ? g : null; }; /* nurBild: zeichnet im Kampf selbst (Demogorgon) */
  BG.fuer = fuer; BG.nach = nach;
  /* Oberkante des Bildes: Lebensbalken, Namen und Vorwarnungen stehen über dem sichtbaren Kopf, nicht über dem Trefferkasten */
  Z.oben = e => { const g = e.def && !e.def.boss && !e.dead ? fuer(e) : null; return g ? Math.min(e.y, e.y + e.h - (g.hoehe || e.h) * (g.gr || 1)) : e.y; };
  BG.reg = function (id, g) { g.id = id; BG.gestalten[id] = g; };

  function drehen(e, g, S) {
    /* Drehung: große Wesen wenden, statt umzuklappen */
    const wz = e.face || 1; S.blick = B.dt || S.neu ? (S.neu || g.wende === 0 ? wz : cl(S.blick + (wz - S.blick > 0 ? 1 : wz - S.blick < 0 ? -1 : 0) * B.dt * (2 / (g.wende || 0.22)), -1, 1)) : S.blick; if (Math.abs(S.blick - wz) < 0.02) S.blick = wz;
    const bl = Math.sin(S.blick * PI / 2); B.f = Math.abs(bl) < 0.16 ? (bl < 0 || (bl === 0 && wz < 0) ? -0.16 : 0.16) : bl;
    const vx = (e.vx || 0) / B.gr; S.weg += vx * wz * B.dt; B.gang = B.folge("gang", !B.luft && Math.abs(vx) > 8 ? 1 : 0, 9); B.v = B.folge("v", vx * wz, 8); B.vy = B.folge("vy", e.vy || 0, 8);
    return wz;
  }
  function sturz(e, still, g, d, S) {
    /* wer in der Luft stirbt, stürzt wirklich ab: Flieger und wer gerade im Sprung war */
    if (B.tot && (g.schwebt || (d.fly && !e.onGround) || e.onGround === false) && !still) { if (S.sturz == null) { const w = Z.world, gy = w && w.groundBelow ? w.groundBelow(B.cx, B.fy - 6, 420) : null; S.sturz = gy == null ? 0 : Math.max(0, gy - B.fy); } const f = Math.min(S.sturz, 460 * B.totT * B.totT); if (f >= S.sturz && !S.auf && S.sturz > 6) { S.auf = 1; if (Z.fx) { Z.fx.addShake(9); Z.fx.burst(B.cx, B.fy + f, 16, { col: Z.dustCol || "#8a7a70", sp: 150, ang: -PI / 2, spread: 2.7, life: 0.7, size: 3.4, kind: "smoke", g: 40 }); } if (Z.audio) Z.audio.play("quake", { vol: 0.5 }); } B.fy += f; }
  }
  function grundlicht(e, g, d) {
    /* Grundlicht: Bosse saufen in dunklen Räumen nicht ab */
    { const h = g.hoehe || e.h, w = g.breite || e.w, m = g.schwebt ? -e.h * 0.5 / B.gr : -h * 0.42, k = d.boss ? 0 : 46 / B.gr, f = g.lichtf || "#f0d0b0"; B.licht((g.mitte || 0) + w * 0.12, m, w * 0.5 + 44 + k, f, (d.boss ? 0.58 : 0.6) * B.al); B.licht(-w * 0.2, m, w * 0.42 + 30 + k, f, (d.boss ? 0.38 : 0.4) * B.al); }
  }
  function boden(c, e, still, g, d) {
    /* Boden: großer, weicher Schatten; fliegend kleiner und blasser */
    if (!still) hinter(c, e, g);
    c.save(); c.translate(B.cx, B.fy); c.globalAlpha *= B.al; c.scale(B.f * B.gr, B.gr);
    if (B.blitz > 0) blitzOrt(c, e);
    try { g.zeichne(c, B); } finally { c.restore(); }
    if (Z.bossWucht && !still) { Z.bossWucht.spurenZeichnen(c, B); Z.bossWucht.landung(B); }
    if (B.blitz > 0 && e.tref && !still) B.leucht(c, e.tref[0], e.tref[1], 30 + 16 * B.blitz, "#ffd9a0", 0.5 * B.blitz * B.al);
    grundlicht(e, g, d);
  }
  /* Maße, Uhr und Lage des Bosses für dieses Bild; gibt die laufende Szene zurück (Auftritt, Tod) */
  function umstaende(e, g, d, S, time, still) {
    B.e = e; B.S = S; S.zuletzt = time; B.d = d; B.dt = S.dt; B.t = time; B.still = !!still; B.gr = g.gr || 1; B.ps = still ? Math.max(1.5, (still.ps || 3) * B.gr) : dichte(B.gr); B.g = g;
    B.ruhig = !!(ruhigM && ruhigM.matches) || !!(Z.settings && Z.settings.shake === 0);
    B.stufe = Z.gq && Z.gq.lean ? 0 : Z.gfx && Z.gfx.lq ? Z.gfx.lq() : 2;
    B.cx = e.x + e.w / 2; B.fy = e.y + e.h; B.w = e.w; B.h = e.h;
    B.L = lage(e, d); B.phase = e.phase || 0; B.wut = !!e.wut; B.tot = !!e.dead; B.totT = e.dead ? e.deadT || 0 : 0;
    B.wandel = e.trans ? e.trans.t : -1; B.betaeubt = !e.dead && !e.trans && (e.openT > 0 || (e.st && e.st.stun > 0)); B.starr = !e.dead && e.frozenT > 0;
    B.intro = e.intro > 0 ? e.intro : 0; if (B.intro > 0 && !(S.introD > 0)) S.introD = B.intro; B.auf = B.intro > 0 && !S.szene ? 1 - B.intro / S.introD : 1; /* Auftritt 0 → 1 */
    const sz = Z.w30boss && Z.w30boss.szene ? Z.w30boss.szene(e) : null; if (sz) { S.szene = 1; B.auf = sz.auf; B.cx += sz.versatz.dx; B.fy += sz.versatz.dy; }
    if (B.starr) B.dt = S.dt = 0; if (!B.starr) S.uhr = (S.uhr || 0) + S.dt; B.u = still ? time : S.uhr;
    B.kombo = B.kombo || 0; B.boden = !(d.fly && !e.grounded) || e.onGround; B.luft = !!(d.fly && d.grounded && !e.grounded && !e.onGround) || (!d.fly && e.onGround === false);
    return sz;
  }
  /* wie er auf den Helden, Treffer und Atem reagiert */
  function regung(e, S, P, wz, still) {
    /* Spieler im Koordinatensystem des Bosses */
    B.px = P && !still ? (P.x + P.w / 2 - B.cx) * wz / B.gr : 90; B.py = P && !still ? (P.y + P.h * 0.4 - B.fy) / B.gr : -18;
    B.treffer = B.feder("treffer", 0, 160, 12); if (e.flash > 0 && !(S.pf > 0)) { S.f["treffer'"] = 7; } S.pf = e.flash || 0;
    B.blitz = e.flash > 0 ? Math.min(1, e.flash / 0.07) : 0;
    B.atem = Math.sin(B.u * (B.wut ? 3.1 : 1.6) + 1);
  }
  function deckkraft(e, g, S, sz) {
    let al = e.hidden > 0 ? 0.0 : 1; if (e.spawnT > 0) al *= 1 - e.spawnT / 0.4;
    if (e.dead) al *= g.totDauer === 0 ? 1 : 1 - glatt(B.totT, (g.totDauer || 2.4) * 0.62, g.totDauer || 2.4);
    if (sz) al *= sz.versatz.a;
    B.al = B.folge("al", al, e.hidden > 0 ? 14 : 30); if (S.neu) B.al = S.f.al = al;
  }
  /* Zerfall: Asche und Glut steigen auf, bevor die Gestalt vergeht */
  function zerfall(e, g, still) {
    if (B.tot && g.totDauer > 0 && !still && B.stufe >= 1 && B.totT > g.totDauer - 1.5 && B.totT < g.totDauer) for (let i = 0; i < 3; i++) B.funke(60, (Z.R() - 0.5) * (g.breite || e.w) * 0.8, -Z.R() * (g.hoehe || e.h) * 0.7, { vx: (Z.R() - 0.5) * 24, vy: -24 - Z.R() * 40, life: 1.3, size: 1.4 + Z.R() * 1.6, col: Z.R() < 0.6 ? "#4a403c" : g.asche || "#ffb060", kind: Z.R() < 0.6 ? "dot" : "glow", add: Z.R() > 0.6, g: -16, drag: 0.96 });
  }
  BG.zeichne = function (c, e, time, still) {
    const g = nach(e); if (!g) return false;
    if (g.variante) { const v = g.variante(e), l = g.varianten || (g.varianten = {}); g.teile = l[v] || (l[v] = g.bau(M, teil, g.look(e))); } /* gleiche Gestalt, andere Farben */
    if (!g.teile) g.teile = g.bau(M, teil);
    const d = e.def, S = zustand(e, time), P = Z.player;
    const sz = umstaende(e, g, d, S, time, still);
    regung(e, S, P, drehen(e, g, S), still);
    deckkraft(e, g, S, sz);
    if (B.al <= 0.004) return true;
    sturz(e, still, g, d, S);
    boden(c, e, still, g, d);
    zerfall(e, g, still);
    BG.zaehler.bild++; return true;
  };
  let hof = null;
  function hinter(c, e, g) {
    const br = (g.breite || e.w) * 0.5 * B.gr, h = (g.hoehe || e.h) * B.gr; let by = B.fy, a = 0.5;
    if (g.schwebt || B.luft) { const w = Z.world, gy = w && w.groundBelow ? w.groundBelow(B.cx, B.fy - 4, 260) : null; if (gy == null) a = 0; else { by = gy; a *= 1 - cl((gy - B.fy) / 260, 0, 0.75); } }
    c.save();
    if (B.stufe >= 1) { /* dunkler Hof: die Silhouette hebt sich vom Hintergrund ab (kleines Bild, groß gezogen) */
      if (!hof) { hof = leinwand(48, 48); const x = hof.getContext("2d"), gr = x.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, "rgba(4,1,3,.5)"); gr.addColorStop(0.55, "rgba(4,1,3,.3)"); gr.addColorStop(1, "rgba(4,1,3,0)"); x.fillStyle = gr; x.fillRect(0, 0, 48, 48); }
      const rx = br * 1.12, ry = h * 0.7; c.globalAlpha = (B.tot ? 0.4 : 1) * B.al; c.drawImage(hof, B.cx - rx, B.fy - h * 0.5 - ry, rx * 2, ry * 2);
    }
    if (a > 0) { c.globalAlpha = a * B.al; c.fillStyle = "#040203"; for (const k of [1, 0.78, 0.5]) { c.globalAlpha = a * B.al * 0.42; c.beginPath(); c.ellipse(B.cx, by, br * k, 3 + br * 0.045 * k, 0, 0, TAU); c.fill(); } }
    c.restore();
  }

  /* Blickpunkt der Kamera beim Auftritt: nah = 1 am Kopf, 0 auf der ganzen Gestalt */
  BG.blickpunkt = function (e, nah) {
    const g = fuer(e), S = ZU.get(e), gr = g.gr || 1, x = e.x + e.w / 2, y = e.y + e.h, h = (g.hoehe || e.h) * gr, k = (S && S.kopf) || (g.kopf ? [x + g.kopf.x * gr * (e.face || 1), y + g.kopf.y * gr] : [x, y - h * 0.8]);
    return [lp(x + (g.mitte || 0) * (e.face || 1), k[0], nah), lp(y - h * 0.46, k[1], nah)];
  };
  /* Trefferzonen über den Kollisionskasten hinaus: Kopf, Hals, Schultern großer Bosse sind treffbar, wo man sie sieht.
     Der Kasten selbst (Bewegung, Durchgänge) bleibt klein. zonen: [x0, y0, x1, y1] in Gestaltpunkten; kopfR: Kopf folgt dem Bild */
  Z.trifft = function (r, e) {
    if (e.hidden > 0 || !(e.def.boss || e.nmMini || e.nmHunter)) return false; const g = fuer(e); if (!g) return false;
    const gr = g.gr || 1, f = e.face || 1, cx = e.x + e.w / 2, fy = e.y + e.h, k = BG.kopfkreis(e), hit = (x0, y0, x1, y1) => r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0;
    if (k && hit(k.x - k.r, k.y - k.r * 0.8, k.x + k.r, k.y + k.r * 0.8)) return true;
    for (const z of g.zonen || []) { const a = cx + z[0] * f * gr, b = cx + z[2] * f * gr; if (hit(Math.min(a, b), fy + z[1] * gr, Math.max(a, b), fy + z[3] * gr)) return true; }
    return false;
  };
  /* Kopf, wo er zuletzt gezeichnet wurde */
  BG.kopfkreis = e => { const g = fuer(e), S = ZU.get(e); return g && g.kopfR && S && S.kopf ? { x: S.kopf[0], y: S.kopf[1], r: g.kopfR } : null; };
  /* Gezielte Geschosse starten an Hand, Stab oder Maul statt in der Körpermitte. Neu gezielt wird auf dieselbe Stelle; ganz nah
     (unter 70 px), hinter Fels oder ohne frisches Bild bleibt der alte Startpunkt – niemand wird aus dem Nichts getroffen. */
  const zielen = Z.aimProj;
  Z.aimProj = function (kind, x, y, tx, ty, o) {
    const e = Z.boss, S = e && !e.dead && e.mv && x > e.x - 4 && x < e.x + e.w + 4 && y > e.y - 4 && y < e.y + e.h ? ZU.get(e) : null, q = S && (S.quelle || S.kopf);
    if (q && Z.gfx.time - (S.quelle ? S.quelleT : S.zuletzt) < 0.2 && Math.hypot(tx - q[0], ty - q[1]) > 70 && Z.world.los(q[0], q[1], x, y)) { x = q[0]; y = q[1]; }
    return zielen.call(this, kind, x, y, tx, ty, o);
  };
  /* ---------- Bestiarium und Vorschaubilder: Gestalt in Ruhe auf eine Leinwand malen ---------- */
  BG.bild = function (id, w, h, o) {
    const g = BG.gestalten[id], d = Z.BOSSDEF[id] || Z.ENEMIES[id]; if (!g || !d) return null; o = o || {};
    const c = leinwand(w, h), x = c.getContext("2d"), k = g.kopf || { x: 0, y: -(g.hoehe || d.h) * 0.8, r: (g.hoehe || d.h) * 0.4 }, ganz = o.ganz;
    const s = ganz ? Math.min(w / ((g.breite || d.w) * 1.15), h / ((g.hoehe || d.h) * 1.12)) : Math.min(w, h) / (k.r * 2);
    const gr = g.gr || 1; x.translate(ganz ? w / 2 - (g.mitte || 0) * s : w / 2 - k.x * s, ganz ? h - 4 : h / 2 - k.y * s); x.scale(s / gr, s / gr);
    const e = Object.assign({ id, def: d, x: -d.w / 2, y: -d.h, w: d.w, h: d.h, vx: 0, vy: 0, face: 1, st: {}, anim: 1, phase: 0, onGround: !d.fly || !!d.grounded, grounded: !!d.grounded, hp: 1, hpMax: 1, size: d.size || 1 }, o.e || {});
    BG.zeichne(x, e, o.t == null ? 1.2 : o.t, { ps: Math.min(6, s / gr) }); entbehrlich(g); return c;
  };

  /* ======================= 4. EINHÄNGEN ======================= */
  /* ganz außen vor allen Gegner-Hüllen: ein Boss mit Gestalt durchläuft keine einzige davon */
  /* Gefallene liegen hinter Beute und Türen: ab 1 s nach dem Tod im Durchgang der Weltrequisiten statt bei den Gegnern */
  const liegt = e => e.dead && e.deadT > 1 && e.deadT < 98;
  Z.haken.aussen("drawEnemy", "bossgestalt", function (a, weiter) {
    const c = a[0], e = a[1], g = nach(e), echt = c.canvas && c.canvas.id === "cv";
    if (!g || (echt && g.nurBild)) return weiter(a);
    if (echt && e.def.boss && liegt(e)) return;
    BG.zeichne(c, e, a[2], echt ? false : { ps: 3 }); if (!echt) entbehrlich(g);
    if (!e.def.boss && echt) { Z.gegnerZeichen(c, e, a[2]); Z.nmSchild(c, e, a[2]); } /* Zwischenboss: Vorwarnung, Balken, Namensschild wie jeder Gegner */
  }, true);
  function haengeEin() {
    Z.dazu("drawWorldProps", function (c, t) { for (const e of Z.enemies) if (e.def.boss && liegt(e)) { c.save(); try { BG.zeichne(c, e, t); } catch (err) { if (!BG.fehler) BG.fehler = String(err); } c.restore(); } });
    Z.zuvor("drawAfterLight", function (c, cam, W, H) {
      const sz = Z.w30boss && Z.w30boss.szene ? Z.w30boss.szene() : null;
      if (sz && sz.dunkel > 0.01) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.95 * sz.dunkel; c.fillStyle = "#030102"; c.fillRect(0, 0, W, H); c.restore(); } /* Schwärze – nur die Augen leuchten darüber */
      if (LEUCHT.length) {
        c.save();
        for (const q of LEUCHT) { if (q.fn) { c.setTransform(q.m); c.globalAlpha = q.a; c.save(); try { q.fn(c); } finally { c.restore(); } } else { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; Z.draw.glow(c, q.x, q.y, q.r, q.col, q.a); } }
        c.restore(); LEUCHT.length = 0;
        if (B.deckt) { /* Feuer oder Gift über dem Helden: ihn noch einmal davor zeichnen – er darf nie verschwinden */
          B.deckt = false; for (const P of [Z.player, Z.koop && Z.koop.p2]) if (P && !P.dead) { c.save(); try { Z.drawPlayer(c, P, (Z.gfx && Z.gfx.time) || 0); } catch (err) { if (!BG.fehler) BG.fehler = String(err); } c.restore(); }
        }
      }
    });
  }
  BG.haengeEin = haengeEin;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", haengeEin); else haengeEin();
})();
