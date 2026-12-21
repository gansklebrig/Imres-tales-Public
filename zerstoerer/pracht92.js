/* W92 Pracht: letztes visuelles Upgrade von Welt und Oberfläche – bei voller Lesbarkeit.
   Grundregel: Spielfläche (Fels, Laufflächen, Stege) klar vor dem Hintergrund, Hintergrund gedämpft.
   Alles Folgende bis 6) wird einmal je Kachel-Chunk gemalt (bild.js ruft G.tileHooks92 auf ALLEN Stufen) – 0 ms je Bild:
   1) Rückwand-Dunst: „multiply“ mit getönter Biomfarbe (Helligkeit zurück, Farbton bleibt) und dünner Schleier in der
      dunklen, gesättigten Biomfarbe (Musterkontrast zurück, ohne zu vergrauen) – die Rückwand wird zur ruhigen Fläche. Stärke je Gebiet (Kerker mit matschigen Mitteltönen stärker, Lager schwächer).
   2) Schlagschatten (ab Mittel): Fels wirft einen weichen Schatten schräg nach unten auf die Rückwand.
   3) Felskörper: das Innere freiliegender Felsmassen etwas dunkler, die Randbänder bleiben hell – dunkle Masse mit
      heller Kante liest sich sofort als „fest“.
   4) Kantenlicht: Lichtlippe auf dem Laufflächen-Belag (Moos, Teppich, Asche …) mit warmem Abglanz darunter, schmales
      Randlicht an freien Flanken, dunkle Fuge an Unterkanten.
   5) Lichtkante: Kanten, die einer festen Lichtquelle zugewandt sind (Fackel, Kohlebecken, Esse, Kerze …), bekommen
      einen Saum in deren Farbe, weich nach Abstand.
   6) Saum für Gebiete ohne Belag (Glockenturm): Steinstaub, Kiesel, ab und zu eine Taubenfeder.
   7) Glimmkante (je Bild nach dem Licht, < 0,2 ms): hauchdünner warmer Strich auf jeder Lauffläche und jedem Steg –
      auch im tiefsten Dunkel sieht man, wo man landen kann.
   Einstellung: Grafik & Leistung → „Klare Spielfläche …“, Z.settings.pracht92 (Standard an; aus = Bild wie vorher).
   Einzelschalter für Prüfungen: Z.gfx.off.p92dunst / p92schatten / p92koerper / p92kante / p92licht / p92saum / p92glimm;
   p92grau = alter grauer Dunst (nur zum Vergleich).
   Prüfhilfen: Z.pracht92.kontrast() (Luminanz-Abstand Laufkante bzw. Felskörper ↔ Rückwand im aktuellen Bild),
   Z.pracht92.messen(n) (Kosten der Glimmkante), Z.pracht92.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z, G = Z && Z.gfx; if (!G) return;
  if (Z.settings && typeof Z.settings.pracht92 !== "boolean") Z.settings.pracht92 = true;
  const L = v => (Z.L ? Z.L(v) : v[0]);
  const an = () => !!(Z.settings && Z.settings.pracht92 !== false);
  const off = k => !!(G.off && G.off[k]);

  /* ---------- Stärke je Gebiet: [Dunst-Deckkraft, Dunst-Ton (> 0 Wandfarbe aufgehellt, < 0 Richtung Schwarz), Kantenlicht, Körper-Abdunklung] ---------- */
  const STAERKE = {
    torhof: [0.32, 0.04, 1, 0.26], keller: [0.4, 0.06, 1.1, 0.34], hallen: [0.34, 0.05, 1, 0.3], wehrgang: [0.3, 0.04, 1, 0.26], verlies: [0.42, 0.06, 1.15, 0.36],
    hafen: [0.32, 0.04, 1, 0.26], glocken: [0.38, 0.06, 1.1, 0.32], schlund: [0.36, 0.05, 1.1, 0.32], schmiede: [0.38, 0.05, 1.1, 0.32], zinnen: [0.32, 0.04, 1, 0.26],
    see: [0.36, 0.05, 1.1, 0.32], glut: [0.34, 0.04, 1, 0.3], sturm: [0.38, 0.06, 1.05, 0.32], stollen: [0.38, 0.05, 1.15, 0.34], lager: [0.22, 0.03, 0.8, 0.16], passage: [0.36, 0.05, 1, 0.3]
  };
  const STD = [0.34, 0.05, 1, 0.3];
  const staerke = lv => { const k = lv && (lv.arena && STAERKE[lv.arena] ? lv.arena : lv.biome); return STAERKE[k] || STD; };
  const st = { chunks: 0, ms: 0, glimm: 0 };

  /* ---------- Chunk-Haken (bild.js ruft G.tileHooks92 auf allen Stufen auf: „wall“, „rock“, „top“, „fix“) ---------- */
  /* Farbhelfer (HSL): Biomfarbe satt halten statt vergrauen; Blautöne werden ins Violette bzw. Grüne geschoben (Farbregel) */
  function hsl(hex) {
    const n = parseInt(String(hex || "#2a2224").slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sa = 0;
    if (d > 1e-6) { sa = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, sa, l];
  }
  function farbe(h, sa, l) {
    if (h > 185 && h < 255) h = h < 220 ? 160 : 275; /* kein Blau */
    sa = Math.max(0, Math.min(1, sa)); l = Math.max(0, Math.min(1, l));
    return "hsl(" + h.toFixed(0) + "," + (sa * 100).toFixed(0) + "%," + (l * 100).toFixed(0) + "%)";
  }
  /* Rückwand-Dunst: (a) „multiply“ mit einer hellen, getönten Biomfarbe – nimmt Helligkeit zurück, Farbton bleibt und wird
     eher kräftiger; (b) ein dünner Schleier in der DUNKLEN, gesättigten Biomfarbe (nicht grau) – nimmt den unruhigen
     Musterkontrast zurück, ohne die Szene zu vergrauen. */
  function dunst(H) {
    const { c, x0, y0, x1, y1, T, B, lv } = H, s = staerke(lv), w = hsl(B.wall || "#2a2224");
    if (off("p92grau")) { c.save(); c.globalAlpha = s[0]; c.fillStyle = H.lit(B.wall || "#2a2224", s[1]); c.fillRect(x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T); c.restore(); return; } /* Prüfhilfe: alter grauer Dunst (Vergleich) */
    const sat = Math.max(0.26, Math.min(0.5, w[1] * 2.2));
    const X = x0 * T, Y = y0 * T, W = (x1 - x0) * T, Hh = (y1 - y0) * T;
    c.save();
    c.globalCompositeOperation = "multiply"; c.globalAlpha = 1; c.fillStyle = farbe(w[0], sat * 0.55, 0.86 - s[0] * 0.2); c.fillRect(X, Y, W, Hh);
    c.globalCompositeOperation = "source-over"; c.globalAlpha = s[0] * 0.62; c.fillStyle = farbe(w[0], sat, Math.min(0.3, w[2] * 1.25 + s[1])); c.fillRect(X, Y, W, Hh);
    c.restore();
  }
  /* Schlagschatten des Felses auf die Rückwand (vor dem Fels gemalt – der Fels deckt seine eigene Fläche danach wieder zu) */
  function schatten(H) {
    const { c, x0, y0, x1, y1, T, sol, inLv, isWall } = H;
    c.save(); c.fillStyle = "#000";
    const lagen = [[2, 3, 0.16], [4, 6, 0.1], [6, 9, 0.06]];
    for (const [dx, dy, a] of lagen) {
      c.globalAlpha = a; c.beginPath(); let any = false;
      for (let y = y0 - 1; y < y1; y++) {
        let s = -1;
        for (let x = x0 - 1; x <= x1; x++) {
          const on = x < x1 && inLv(x, y) && sol(x, y) && (isWall(x, y + 1) || isWall(x + 1, y));
          if (on && s < 0) s = x; else if (!on && s >= 0) { c.rect(s * T + dx, y * T + dy, (x - s) * T, T); any = true; s = -1; }
        }
      }
      if (any) c.fill();
    }
    c.restore();
  }
  /* Kantenlicht nach Fels und Laufflächen-Belag */
  function kante(H) {
    const { c, x0, y0, x1, y1, T, B, sol, inLv, lv, lit, rgba } = H, k = staerke(lv)[2];
    const tl = B.tile || {}, hell = lit(tl.light || "#7a6a62", 0.32), get = lv.get;
    /* Lichtlippe in der Farbe des Belags: heller UND satt (Moos bleibt grün, Teppich rot) – bei grauem/fehlendem Belag Steinlicht */
    const tb = hsl(tl.topCol || "#000"), lippe = tb[1] > 0.15 && tb[2] > 0.06 ? farbe(tb[0], Math.min(1, tb[1] * 1.15 + 0.1), Math.min(0.62, tb[2] + 0.2)) : lit(tl.light || "#7a6a62", 0.4);
    const frei = (x, y) => inLv(x, y) && !sol(x, y) && get(x, y) !== 9;
    c.save();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!sol(x, y) || (y === 0 && lv.out)) continue;
      const px = x * T, py = y * T, aU = frei(x, y - 1), aL = frei(x - 1, y), aR = frei(x + 1, y), aD = frei(x, y + 1);
      if (!(aU || aL || aR || aD)) continue;
      if (aU) {
        /* Lichtlippe auf dem Belag (Moos, Teppich, Schnee …) und warmer Abglanz darunter */
        c.globalAlpha = 0.5 * k; c.fillStyle = lippe; c.fillRect(px, py - 0.6, T, 1.1);
        c.globalAlpha = 0.3 * k; c.fillStyle = hell; c.fillRect(px, py + 2.6, T, 1.4);
        c.globalAlpha = 0.14 * k; c.fillRect(px, py + 4, T, 3);
        c.globalAlpha = 0.07 * k; c.fillRect(px, py + 7, T, 3);
      }
      if (aL) { c.globalAlpha = 0.2 * k; c.fillStyle = hell; c.fillRect(px + 1, py + (aU ? 3 : 0), 1, T - (aU ? 3 : 0)); }
      if (aR) { c.globalAlpha = 0.12 * k; c.fillStyle = hell; c.fillRect(px + T - 2, py + (aU ? 3 : 0), 1, T - (aU ? 3 : 0)); }
      if (aD) { c.globalAlpha = 0.5; c.fillStyle = "#000"; c.fillRect(px, py + T - 1.5, T, 1.5); }
    }
    c.restore();
    void rgba;
  }
  /* Felskörper abdunkeln (Randbänder bleiben hell): dunkle Masse mit heller Kante liest sich sofort als „fest“ */
  function koerper(H) {
    const { c, x0, y0, x1, y1, T, sol, inLv, lv } = H, get = lv.get, a = staerke(lv)[3];
    if (!(a > 0)) return;
    const frei = (x, y) => inLv(x, y) && !sol(x, y) && get(x, y) !== 9;
    c.save(); c.globalAlpha = a; c.fillStyle = "#070405"; c.beginPath(); let any = false;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!sol(x, y) || (y === 0 && lv.out) || get(x, y - 1) === 9) continue;
      const px = x * T, py = y * T, l = frei(x - 1, y) ? 3 : 0, r = frei(x + 1, y) ? 2 : 0, u = frei(x, y - 1) ? 4 : 0, d = frei(x, y + 1) ? 3 : 0;
      c.rect(px + l, py + u, T - l - r, T - u - d); any = true;
    }
    if (any) c.fill();
    c.restore();
  }
  /* Lichtkante: Kanten, die einer festen Lichtquelle (Fackel, Kohlebecken, Esse, Kerze …) zugewandt sind, bekommen einen
     warmen Saum in deren Farbe – Laufflächen unter dem Licht, Flanken zur Seite, Unterkanten über dem Licht. Fällt mit
     dem Abstand weich ab. Einmal je Chunk gemalt; die Lichtkarte färbt die Stelle ohnehin hell, der Saum zeichnet die Form. */
  const LQ = { torch: [255, 150, 70, 104, -9], brazier: [255, 132, 56, 124, 4], campfire: [255, 140, 60, 160, 8], forge: [255, 118, 44, 132, 8],
    candle: [255, 210, 130, 56, 7], candelabra: [255, 204, 122, 76, -10], chandelier: [255, 200, 116, 108, 19], lantern: [255, 186, 100, 84, 17],
    greenfire: [130, 255, 120, 104, 9], crystal: [255, 150, 112, 64, 10], altar: [255, 214, 140, 84, 6] };
  function lichtkante(H) {
    const { c, x0, y0, x1, y1, T, sol, inLv, lv } = H, L0 = lv.lights; if (!L0 || !L0.length) return;
    const get = lv.get, frei = (x, y) => inLv(x, y) && !sol(x, y) && get(x, y) !== 9, kk = staerke(lv)[2];
    const X0 = x0 * T, X1 = x1 * T, Y0 = y0 * T, Y1 = y1 * T;
    c.save(); c.globalCompositeOperation = "lighter";
    for (const d of L0) {
      const q = LQ[d.kind]; if (!q) continue;
      const R = q[3], lx = d.x * T + 8, ly = d.y * T + q[4];
      if (lx + R < X0 || lx - R > X1 || ly + R < Y0 || ly - R > Y1) continue;
      const col = "rgb(" + q[0] + "," + q[1] + "," + q[2] + ")"; c.fillStyle = col;
      const ta = Math.max(x0, Math.floor((lx - R) / T)), tb = Math.min(x1 - 1, Math.floor((lx + R) / T));
      const ua = Math.max(y0, Math.floor((ly - R) / T)), ub = Math.min(y1 - 1, Math.floor((ly + R) / T));
      const w = (ex, ey) => { const dx = ex - lx, dy = ey - ly, dd = Math.sqrt(dx * dx + dy * dy); if (dd >= R) return 0; const f = 1 - dd / R; return f * f * 0.55 * kk; };
      for (let y = ua; y <= ub; y++) for (let x = ta; x <= tb; x++) {
        if (!sol(x, y) || (y === 0 && lv.out)) continue;
        const px = x * T, py = y * T;
        if (ly < py && frei(x, y - 1)) { const a = w(Math.max(px, Math.min(px + T, lx)), py); if (a > 0.01) { c.globalAlpha = a; c.fillRect(px, py - 0.4, T, 1.4); c.globalAlpha = a * 0.3; c.fillRect(px, py + 1, T, 3); } }
        if (lx < px && frei(x - 1, y)) { const a = w(px, Math.max(py, Math.min(py + T, ly))) * 0.85; if (a > 0.01) { c.globalAlpha = a; c.fillRect(px, py, 1.3, T); c.globalAlpha = a * 0.3; c.fillRect(px + 1.3, py, 2.5, T); } }
        if (lx > px + T && frei(x + 1, y)) { const a = w(px + T, Math.max(py, Math.min(py + T, ly))) * 0.85; if (a > 0.01) { c.globalAlpha = a; c.fillRect(px + T - 1.3, py, 1.3, T); c.globalAlpha = a * 0.3; c.fillRect(px + T - 3.8, py, 2.5, T); } }
        if (ly > py + T && frei(x, y + 1)) { const a = w(Math.max(px, Math.min(px + T, lx)), py + T) * 0.6; if (a > 0.01) { c.globalAlpha = a; c.fillRect(px, py + T - 1.3, T, 1.3); } }
      }
    }
    c.restore();
  }
  /* Saum für Gebiete ohne Laufflächen-Belag (Glockenturm): Steinstaub, Kiesel, ab und zu eine Taubenfeder */
  function saum(H) {
    const { c, x0, y0, x1, y1, T, B, sol, inLv, lv, lit, hash } = H, tl = B.tile || {};
    if (tl.top !== "none") return;
    const get = lv.get, frei = (x, y) => inLv(x, y) && !sol(x, y) && get(x, y) !== 9;
    const staub = lit(tl.light || "#7a6a62", 0.12), kies = lit(tl.base || "#4a4044", 0.25), kd = lit(tl.dark || "#231c20", -0.2);
    c.save();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!sol(x, y) || !frei(x, y - 1) || (y === 0 && lv.out)) continue;
      const px = x * T, py = y * T, r = hash(x * 5 + 1, y * 3 + 2);
      c.globalAlpha = 0.45; c.fillStyle = staub; c.fillRect(px, py, T, 1.2);
      c.globalAlpha = 0.9;
      for (let k = 0; k < 3; k++) { const h = hash(x * 7 + k, y * 11 + k * 3); if (h < 0.42) { const kx = px + 1 + ((h * 2.3 * T) % (T - 3)), kw = 1.4 + h * 2.2; c.fillStyle = kd; c.fillRect(kx, py - 0.6, kw, 1); c.fillStyle = kies; c.fillRect(kx + 0.2, py - 1.4, kw - 0.4, 0.9); } }
      if (r > 0.93) { c.globalAlpha = 0.8; c.fillStyle = "#e8e0d4"; c.save(); c.translate(px + 4 + (r * 97) % 8, py - 0.8); c.rotate(-0.25); c.fillRect(0, 0, 4.2, 0.8); c.fillStyle = "#a89c90"; c.fillRect(0, 0.3, 4.2, 0.25); c.restore(); }
    }
    c.restore();
  }
  function haken(k, H) {
    if (!an() || !H || !H.c) return;
    const t0 = performance.now();
    if (k === "wall") {
      if (!off("p92dunst")) dunst(H);
      if (!off("p92schatten") && H.det >= 1) schatten(H);
      st.chunks++;
    } else if (k === "rock") {
      if (!off("p92koerper")) koerper(H);
    } else if (k === "top") {
      if (!off("p92saum")) saum(H);
      if (!off("p92kante")) kante(H);
      if (!off("p92licht")) lichtkante(H);
    }
    st.ms += performance.now() - t0;
  }
  G.tileHooks92 = G.tileHooks92 || [];
  G.tileHooks92.push(haken);

  /* ---------- Glimmkante (je Bild, nach dem Licht, alle Stufen): ein hauchdünner warmer Strich auf jeder Lauffläche und
     jedem Steg – auch im tiefsten Dunkel sieht man, wo man landen kann. Läufe einmal je Level gesammelt (und nach
     Kachel-Änderungen neu), je Bild nur die sichtbaren als EIN Pfad gefüllt (Fläche winzig, < 0,2 ms). ---------- */
  let RUNS = null, runsLv = null, runsVer = -1, ver = 0;
  function laeufe() {
    const lv = Z.level; if (!lv || !lv.get) return null;
    if (RUNS && runsLv === lv && runsVer === ver) return RUNS;
    const get = lv.get, Wd = lv.W, Hd = lv.H, out = [];
    const fest = v => v === 1 || v === 7, steg = v => v === 2 || v === 8 || v === 10 || v === 11;
    for (let y = 1; y < Hd; y++) {
      let s = -1, art = 0;
      for (let x = 0; x <= Wd; x++) {
        let a = 0;
        if (x < Wd) { const v = get(x, y), o = get(x, y - 1); if (!(y === 0 && lv.out) && o !== 9 && !fest(o) && !steg(o)) a = fest(v) ? 1 : steg(v) ? 2 : 0; }
        if (a !== art) { if (art && s >= 0) out.push(s, x, y, art); s = a ? x : -1; art = a; }
      }
    }
    RUNS = out; runsLv = lv; runsVer = ver; return RUNS;
  }
  const GLIMM = { 0: 0.2, 1: 0.16, 2: 0.14, 3: 0.14 };
  function glimm(c, cam) {
    const R = laeufe(); if (!R || !R.length || !cam) return;
    const T = Z.TILE || 16, B = Z.biome || {}, lvl = (G.lq ? G.lq() : 2), d = Math.max(0, Math.min(1, B.dark == null ? 0.5 : B.dark));
    const a = (GLIMM[lvl] || 0.15) * (0.6 + 0.8 * d) * (Z.darkness > 0 ? 0.7 : 1);
    if (a <= 0.01) return;
    const x0 = cam.x / T - 1, x1 = (cam.x + cam.w) / T + 1, y0 = cam.y / T - 1, y1 = (cam.y + cam.h) / T + 1;
    c.save(); c.beginPath(); let n = 0;
    for (let i = 0; i < R.length; i += 4) {
      const y = R[i + 2]; if (y < y0 || y > y1) continue;
      const xa = R[i], xb = R[i + 1]; if (xb < x0 || xa > x1) continue;
      c.rect(xa * T + 1, y * T - 0.75, (xb - xa) * T - 2, 1); n++;
    }
    if (n) { c.globalCompositeOperation = "lighter"; c.globalAlpha = a; c.fillStyle = "#ffcf94"; c.fill(); }
    c.restore(); st.glimm = n;
  }
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function") return setTimeout(anbringen, 50);
    Z.haken.vor("drawAfterLight", "pracht92", function (a) {
      if (!an() || off("p92glimm")) return;
      try { glimm(a[0], a[1] || Z.cam); } catch (e) { if (Z.diag && Z.diag.caught) Z.diag.caught("pracht92", e); }
    });
    if (typeof Z.dirtyTiles === "function") Z.haken.nach("dirtyTiles", "pracht92", function () { ver++; });
  }
  if (document.readyState === "complete") setTimeout(anbringen, 0); else addEventListener("load", () => setTimeout(anbringen, 0));

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function neuMalen() { if (G.chunks) G.chunks.clear(); }
  function menue() {
    const ui = Z.ui; if (!ui || !ui.graphics) return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-pracht92]")) return r;
        const ref = m.querySelector("[data-glanz75]"), lab = ref && ref.closest("label");
        const html = '<label class="schalter" title="' + L(["Hintergrund gedämpft, Fels und Laufflächen mit Kantenlicht – auf allen Stufen, kostet nichts je Bild", "Muted background, rock and floors with rim light – all quality levels, free per frame"]) + '"><input type="checkbox" data-pracht92="1"' + (an() ? " checked" : "") + "> " +
          L(["Klare Spielfläche (Fels hebt sich vom Hintergrund ab)", "Clear playfield (rock stands out from the background)"]) + "</label>";
        if (lab) lab.insertAdjacentHTML("afterend", html); else { const e = m.querySelector(".einst"); if (e) e.insertAdjacentHTML("beforeend", html); }
        const cb = m.querySelector("[data-pracht92]");
        if (cb) cb.onchange = () => { Z.settings.pracht92 = !!cb.checked; Z.saveSettings && Z.saveSettings(); neuMalen(); };
      } catch (e) { console.error("pracht92", e); }
      return r;
    };
  }
  menue();

  /* ---------- Prüfhilfe: Luminanz-Abstand Laufkante/Fels ↔ Rückwand im aktuellen Bild ----------
     Für jede sichtbare Lauffläche mit zwei Reihen freier Rückwand darüber: mittlere Luma (0–255, Rec.709 auf sRGB-Werten)
     der Kante (obere 5 px), des Felskörpers (darunter) und der Wand (Kachel darüber). Ergebnis: Mediane der Abstände. */
  function kontrast() {
    const lv = Z.level, cam = Z.cam, cv = document.getElementById("cv"); if (!lv || !cam || !cv) return null;
    const c = cv.getContext("2d"), W = cv.width, H = cv.height, S = G.scale, T = Z.TILE || 16;
    const img = c.getImageData(0, 0, W, H).data;
    const isSol = (x, y) => { const v = lv.get(x, y); return v === 1 || v === 7; };
    const wand = (x, y) => x >= 0 && y >= 0 && x < lv.W && y < lv.H && lv.get(x, y) === 0 && !(G.isOpen && G.isOpen(x, y));
    const luma = (wx0, wy0, wx1, wy1) => {
      const sx0 = Math.max(0, Math.round((wx0 - cam.x) * S)), sy0 = Math.max(0, Math.round((wy0 - cam.y) * S)), sx1 = Math.min(W, Math.round((wx1 - cam.x) * S)), sy1 = Math.min(H, Math.round((wy1 - cam.y) * S));
      let s = 0, n = 0, ch = 0; for (let y = sy0; y < sy1; y += 1) for (let x = sx0; x < sx1; x += 1) { const i = (y * W + x) * 4, r = img[i], g = img[i + 1], b = img[i + 2]; s += 0.2126 * r + 0.7152 * g + 0.0722 * b; ch += Math.max(r, g, b) - Math.min(r, g, b); n++; }
      chroma = n ? ch / n : 0; return n ? s / n : null;
    };
    const tx0 = Math.max(0, Math.floor(cam.x / T)), tx1 = Math.min(lv.W - 1, Math.floor((cam.x + cam.w) / T)), ty0 = Math.max(2, Math.floor(cam.y / T) + 2), ty1 = Math.min(lv.H - 2, Math.floor((cam.y + cam.h) / T) - 1);
    let chroma = 0; const dK = [], dF = [], wl = [], kl = [], ws = [];
    const P = Z.player;
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      if (!isSol(x, y) || isSol(x, y - 1) || !wand(x, y - 1) || !wand(x, y - 2)) continue;
      if (P && Math.abs(P.x - x * T) < 30 && Math.abs(P.y - y * T) < 50) continue;
      const k = luma(x * T + 2, y * T, x * T + T - 2, y * T + 5), f = isSol(x, y + 1) ? luma(x * T + 2, y * T + 6, x * T + T - 2, y * T + T + 8) : luma(x * T + 2, y * T + 6, x * T + T - 2, y * T + T - 1);
      const w = luma(x * T + 2, (y - 2) * T + 2, x * T + T - 2, (y - 1) * T + 4); ws.push(chroma);
      if (k == null || w == null || f == null) continue;
      dK.push(k - w); dF.push(f - w); wl.push(w); kl.push(k);
    }
    const med = a => { if (!a.length) return null; const b = a.slice().sort((p, q) => p - q); return +b[b.length >> 1].toFixed(1); };
    /* Buntheit (Chroma = max − min der Farbkanäle) der Rückwand-Proben und des ganzen Bildes */
    let bs = 0, bn = 0; for (let i = 0; i < img.length; i += 4 * 13) { bs += Math.max(img[i], img[i + 1], img[i + 2]) - Math.min(img[i], img[i + 1], img[i + 2]); bn++; }
    return { n: dK.length, wandBunt: med(ws), bildBunt: +(bs / Math.max(1, bn)).toFixed(2), kante: med(dK), fels: med(dF), wand: med(wl), kanteL: med(kl), absK: med(dK.map(Math.abs)), absF: med(dF.map(Math.abs)) };
  }

  /* Prüfhilfe: Kosten der Glimmkante je Bild (mit Abgleich, damit verzögertes Zeichnen mitzählt) */
  function messen(n) {
    const cv = document.getElementById("cv"), c = cv.getContext("2d"), S = G.scale || 1, cam = Z.cam;
    c.save(); c.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S); c.getImageData(0, 0, 1, 1);
    const t = performance.now(); for (let i = 0; i < n; i++) { glimm(c, cam); c.getImageData(0, 0, 1, 1); }
    const t1 = performance.now(); for (let i = 0; i < n; i++) c.getImageData(0, 0, 1, 1);
    const ms = ((performance.now() - t1) > 0 ? (t1 - t) - (performance.now() - t1) : t1 - t) / n; c.restore();
    return { glimmMs: +ms.toFixed(3), striche: st.glimm };
  }
  Z.pracht92 = { an, kontrast, neuMalen, messen, staerke: () => staerke(Z.level).slice(), stand: () => ({ an: an(), chunks: st.chunks, ms: +st.ms.toFixed(2), glimm: st.glimm, laeufe: RUNS ? RUNS.length / 4 : 0, ver: ver, laeufeVer: runsVer }) };
})();
