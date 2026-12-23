/* Glut und Asche · Gegner mit Körper (gegnerplastik.js) – NUR Zeichnen

   Warum: Die Bosse haben Verläufe, Randlicht und Schattenseiten (bossgestalt.js), die gewöhnlichen Gegner waren daneben
   flach ausgemalte Bastelbögen. Statt 70 Gestalten einzeln umzumalen, bekommt jede fertige Gestalt EINEN Durchgang Licht:

   1. Schattenseite: Rücken und Füße liegen im Dunkeln (Ezekiel trägt die Glut, sie kommt von vorn).
   2. Randlicht: eine feine helle Kante oben und vorn; die Tuschelinie bleibt dunkel (color-dodge) – hebt die Gestalt vom dunklen Hintergrund ab.

   Zwei Wege, gleiches Ergebnis:
   · Zwischenspeicher (figuren.js sprBuild): der Durchgang wird in das Sprite eingebacken – danach kostet er nichts mehr.
   · Direkt (Angriff, Treffer, Tod, durchscheinend): die Gestalt entsteht auf einer Hilfsleinwand und wird als Ganzes gesetzt.
     Nebenbei decken sich dadurch halb durchsichtige Gliedmaßen nicht mehr sichtbar doppelt.
   Leuchtende Gestalten (Glutling, Geister, Irrlicht) bekommen nur einen Hauch davon – sie sind selbst die Lichtquelle.
   Abschalten: Z.gfx.off.gegnerplastik. Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.plastik) return;
  const mk = (n, lesen) => { const cv = document.createElement("canvas"); cv.width = cv.height = n; return { cv, g: cv.getContext("2d", lesen ? { willReadFrequently: true } : undefined) }; };
  let hilfe = {}; /* lesend: neben der Vermess-Leinwand der Sprites; sonst: für das direkte Zeichnen */
  (Z._cachesNeu = Z._cachesNeu || []).push(() => { hilfe = {}; });
  const leinwand = (n, W, H, lesen) => { const h = hilfe[n] || (hilfe[n] = mk(192, lesen)); if (h.cv.width < W) h.cv.width = Math.ceil(W / 64) * 64; if (h.cv.height < H) h.cv.height = Math.ceil(H / 64) * 64; return h; };
  /* wie stark: 1 = fester Körper, < 1 = leuchtet selbst oder ist durchsichtig, 0 = unberührt */
  const MASS = { wisp: 0, dummy: 0, cube: 0.45, blob: 0.55, firebat: 0.5, wraith: 0.7, bellghost: 0.6, sac: 0.8, nm_spiegel: 0.6 };
  const mass = shape => (Z.gfx && Z.gfx.off && Z.gfx.off.gegnerplastik ? 0 : MASS[shape] != null ? MASS[shape] : 1);

  /* Licht auf den Inhalt des Rechtecks (X, Y, W, H) der Leinwand g legen. m: Abbildung Gestalt → Bildpunkte, h/b: Höhe/halbe Breite der Gestalt */
  function licht(g, X, Y, W, H, m, h, b, k, lesen, hof) {
    const px = (x, y) => m.a * x + m.c * y + m.e, py = (x, y) => m.b * x + m.d * y + m.f, ps = Math.hypot(m.a, m.b), v = m.a < 0 ? -1 : 1;
    /* Kanten: Umriss minus verschobener Umriss */
    const R = leinwand(lesen ? "kL" : "k", W, H, lesen), r = R.g, kante = (dx, dy, farbe, staerke) => {
      r.setTransform(1, 0, 0, 1, 0, 0); r.globalAlpha = 1; r.globalCompositeOperation = "copy"; r.drawImage(g.canvas, X, Y, W, H, 0, 0, W, H);
      r.globalCompositeOperation = "destination-out"; r.drawImage(g.canvas, X, Y, W, H, dx, dy, W, H);
      r.globalCompositeOperation = "source-in"; r.fillStyle = farbe; r.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "color-dodge"; g.globalAlpha = staerke; g.drawImage(R.cv, 0, 0, W, H, X, Y, W, H);
    };
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    /* Randlicht zuerst: „color-dodge“ hellt nur die Farben auf – die dunkle Tuschelinie bleibt stehen. Nach unten läuft es aus. */
    let l = r.createLinearGradient(px(0, -h) - X, py(0, -h) - Y, px(0, 0) - X, py(0, 0) - Y); l.addColorStop(0, "#7c6c58"); l.addColorStop(0.55, "#5c4e3e"); l.addColorStop(1, "#1a1410");
    kante(-v * 1.1 * ps, 1.5 * ps, l, 0.95 * k);
    /* Schattenseite: ein schräger Verlauf (vorn oben hell, hinten unten dunkel) */
    const seite = (z, x, y) => { const q = z.createLinearGradient(px(b * 0.55, -h * 0.95) - x, py(b * 0.55, -h * 0.95) - y, px(-b * 0.75, h * 0.06) - x, py(-b * 0.75, h * 0.06) - y); q.addColorStop(0, "rgba(12,3,8,0)"); q.addColorStop(0.35, "rgba(12,3,8,.1)"); q.addColorStop(1, "rgba(12,3,8,.6)"); return q; };
    g.globalAlpha = k; g.globalCompositeOperation = "source-atop";
    if (hof) { /* Lichthöfe bleiben hell: als Maske dient die vierte Potenz der Deckkraft – feste Körper bleiben 1, Schein fällt auf fast 0 (sonst läge ein dunkler Hof um die Glut) */
      r.globalCompositeOperation = "copy"; r.drawImage(g.canvas, X, Y, W, H, 0, 0, W, H); r.globalCompositeOperation = "destination-in"; for (let i = 0; i < 3; i++) r.drawImage(g.canvas, X, Y, W, H, 0, 0, W, H);
      r.globalCompositeOperation = "source-in"; r.fillStyle = seite(r, X, Y); r.fillRect(0, 0, W, H); g.drawImage(R.cv, 0, 0, W, H, X, Y, W, H);
    } else { g.fillStyle = seite(g, 0, 0); g.fillRect(X, Y, W, H); }
    g.restore();
  }
  /* Direkter Weg: malen(g) zeichnet die Gestalt mit der Abbildung von c auf die Hilfsleinwand */
  let bild = -1, zahl = 0;
  function direkt(c, malen, box, h, b, k, hof, frei) {
    /* höchstens so viele je Bild (Gewühl auf schwachen Geräten): der Rest wird für dieses Bild schlicht gezeichnet */
    const G = Z.gfx, st = Z.gq && Number.isFinite(Z.gq.level) ? Z.gq.level : 2; if (!frei && !(Z.sprite85 && Z.sprite85.direkt) && G && c.canvas && c.canvas.id === "cv") { if (G.frame !== bild) { bild = G.frame; zahl = 0; } if (++zahl > (st < 1 ? 3 : st < 2 ? 5 : 9)) return false; }
    const m = c.getTransform(), al = c.globalAlpha; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [[-box.r, -box.o], [box.r, -box.o], [-box.r, box.u], [box.r, box.u]]) { const X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    /* nur, was auf der Leinwand liegt */
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(c.canvas.width, Math.ceil(x1)); y1 = Math.min(c.canvas.height, Math.ceil(y1));
    const W = x1 - x0, H = y1 - y0; if (W < 2 || H < 2) return true; if (W > 900 || H > 900) return false;
    const S = leinwand("s", W, H), g = S.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
    const n = { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e - x0, f: m.f - y0 }; g.save();
    try { g.setTransform(n.a, n.b, n.c, n.d, n.e, n.f); malen(g); } finally { g.restore(); }
    licht(g, 0, 0, W, H, n, h, b, k, false, hof);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = al; c.drawImage(S.cv, 0, 0, W, H, x0, y0, W, H); c.restore(); return true;
  }
  /* Gestalten mit großem weichem Schein */
  const HOF = { blob: 1, wraith: 1, bellghost: 1, firebat: 1, mephit: 1, ray: 1, golem: 1, kobold: 1, salamander: 1, armor: 1 }, hof = d => !!(HOF[d.shape] || d.glow || d.staff || d.glowStaff);
  /* Bewohner, Gefährten, Gefangene (Füße bei x, y): dasselbe Licht, etwas sanfter; auf Stufe 0 und Nebenleinwänden wie früher */
  function person(c, x, y, face, malen) {
    c.save(); c.translate(x, y); c.scale(face || 1, 1);
    try { if (!(Z.gq && !Z.gq.lean && Z.gq.level >= 2 && mass("human") > 0 && c.canvas && c.canvas.id === "cv") || !direkt(c, malen, { r: 26, o: 40, u: 6 }, 27, 6, 0.75, true, true)) malen(c); } finally { c.restore(); }
  }
  Z.plastik = { mass, hof, licht, direkt, person };
})();
