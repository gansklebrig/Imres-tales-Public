/* Glut und Asche · W87 Schnell: restliche teure Zeichenposten tiefer umgebaut (schnell87.js)
   Befund (Software-Darstellung wie auf alten Handhelds): fast alle verbliebenen Posten kosten durch das Mischen je
   Bildschirmpixel („lighter“, „multiply“), nicht durch das Rechnen davor. Zwischenspeichern hilft nur, wo es Pixel spart.
   1) Vordergrund-Ausstattung (ausstattung.js): unbewegte Vordergrundstücke (ohne Schwingen/Drehen) einmal in ihrer
      Bildschirmgröße vorgerechnet und dann ganzzahlig gesetzt statt je Bild gefiltert vergrößert (Torhof: ein Stück
      von ~500 × 800 Pixeln). Während sich die Größe ändert (Zoom-Puls), wie vorher direkt.
   2) Leuchten auf Ultra (glanz75.js): das weiche Leuchtbild (1/8 Auflösung) wurde gefiltert auf den ganzen Bildschirm
      gezogen. Jetzt gefiltert nur auf halbe Größe, dann pixelgenau ×2 – und nur in Feldern, in denen das Leuchten
      überhaupt etwas beiträgt (sonst addiert es 0; gleiches Bild).
   3) Sichtnebel (ebenen.js): das Nebelbild (eine Kachel = ein Pixel, weichgezeichnet, geformt) höchstens 20-mal je
      Sekunde neu gerechnet; das Nachgleiten wird mit der Zahl der übersprungenen Bilder ausgeglichen (gleich schnell).
      Ausschnitt mit 3 Kacheln Rand, damit die Kamera dazwischen nicht an den Rand stößt.
   4) Hitzeschleier (optik3.js): der senkrechte additive Verlauf als einfarbige Streifen genau dort, wo sich seine 8-bit-
      Farbe ändert (gleiches Bild, ohne Verlaufsrechnung je Pixel; Zeilen ohne Beitrag entfallen).
   Gemessen und verworfen (W87): Lichtstrahlen gemeinsam bzw. je Strahl zwischengespeichert (20 Hz, Schatten je Bild
   ausgestanzt) – das additive Auftragen des Zwischenspeichers kostet je Pixel so viel wie die Verlaufsfüllung selbst;
   Farbstimmung auf Ultra als Farbtabelle (SVG-Filter 9 ms, JS 5 ms statt 5,2 ms); „multiply“ der Lichtkarte nur, wo
   sie nicht weiß ist (sie ist nirgends ganz weiß).
   Schalter: gemeinsam mit „Schneller zeichnen (gleiches Bild)“ (Z.settings.schnell78); zusätzlich schaltet
   Z.settings.schnell87 = false nur diese Stufe ab (Prüfhilfe). Einzelteile: Z.schnell87.teile.{leuchten,nebel,schleier,
   vorne} = false. Prüfhilfe: Z.schnell87.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.schnell87 || !Z.gfx) return;
  const G = Z.gfx;
  if (Z.settings && typeof Z.settings.schnell87 !== "boolean") Z.settings.schnell87 = true;
  const TEILE = { leuchten: true, nebel: true, schleier: true, vorne: true };
  const an = k => (!Z.settings || (Z.settings.schnell87 !== false && Z.settings.schnell78 !== false)) && (!k || TEILE[k] !== false);
  const st = { leuchtFelder: 0, leuchtLeer: 0, nebelNeu: 0, nebelAlt: 0, schleier: 0, vorne: 0, vorneNeu: 0, fehler: 0 };
  const HZ = 1 / 20; /* langsame Effekte höchstens 20-mal je Sekunde neu */
  const CPU = { willReadFrequently: true };
  function leinwand(w, h, cpu) {
    const cv = document.createElement("canvas"); cv.width = Math.max(1, w | 0); cv.height = Math.max(1, h | 0);
    let g = null; if (cpu) try { g = cv.getContext("2d", CPU); } catch (e) { g = null; }
    cv._g = g || cv.getContext("2d");
    return cv;
  }

  /* ---------- 2. Leuchten auf Ultra ---------- */
  let LK = null, LM = null;
  const FELD = 8; /* Leuchtbild-Pixel je Feld (8 × 8 → 64 × 64 Bildschirmpixel) */
  /* c: Einheitsmatrix, „lighter“ und globalAlpha schon gesetzt; B2: Leuchtbild (1/8) */
  function leuchten(c, B2, W, H) {
    if (!an("leuchten") || !B2 || !(W > 0 && H > 0)) return false;
    try {
      const bw = B2.width, bh = B2.height, ga = c.globalAlpha;
      /* gleicher Maßstab wie vorher: B2 deckt W×H; halbe Stufe M deckt W×H mit Faktor 2 */
      const mw = Math.ceil(W / 2), mh = Math.ceil(H / 2);
      if (!LK || LK.width !== bw || LK.height !== bh) LK = leinwand(bw, bh, true);
      if (!LM || LM.width !== mw || LM.height !== mh) LM = leinwand(mw, mh, true);
      const k = LK._g; k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = "copy"; k.drawImage(B2, 0, 0);
      const D = k.getImageData(0, 0, bw, bh).data;
      /* je Feld: trägt irgendein Pixel (samt Nachbarn – die Filterung mischt sie hinein) etwas bei? */
      const fx = Math.ceil(bw / FELD), fy = Math.ceil(bh / FELD), voll = new Uint8Array(fx * fy), lim = 0.5 / Math.max(0.001, ga);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const o = (y * bw + x) * 4, a = D[o + 3]; if (!a) continue;
        const v = Math.max(D[o], D[o + 1], D[o + 2]) * a / 255; if (v < lim) continue;
        const ax = Math.max(0, x - 1) / FELD | 0, bx = Math.min(bw - 1, x + 1) / FELD | 0, ay = Math.max(0, y - 1) / FELD | 0, by = Math.min(bh - 1, y + 1) / FELD | 0;
        for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) voll[j * fx + i] = 1;
      }
      let n = 0; for (let i = 0; i < voll.length; i++) n += voll[i];
      st.leuchtFelder = n; if (!n) { st.leuchtLeer++; return true; }
      const m = LM._g; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = "source-over"; /* „copy“ nur mit Clip – sonst löscht es die ganze Leinwand je Stück */
      m.imageSmoothingEnabled = true; m.imageSmoothingQuality = "low";
      const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
      const kx = W / bw, ky = H / bh, qx = W / 2 / bw, qy = H / 2 / bh; /* Bildschirm- bzw. M-Pixel je Leuchtbild-Pixel */
      /* erst alle Stücke in M, dann alle auf den Bildschirm (abwechselnd hieße: M je Stück neu abbilden = ganze Kopie) */
      const RU = [];
      for (let j = 0; j < fy; j++) {
        let i = 0;
        while (i < fx) {
          if (!voll[j * fx + i]) { i++; continue; }
          let e = i; while (e + 1 < fx && voll[j * fx + e + 1]) e++;
          RU.push(i, e, j); i = e + 1;
        }
      }
      /* nur diese Stücke gefiltert auf halbe Größe (gleiche Abbildung wie das ganze Bild; ein Leuchtbild-Pixel Rand, damit die
         Filterung innen dieselben Nachbarn sieht) */
      for (let r = 0; r < RU.length; r += 3) {
        const i = RU[r], e = RU[r + 1], j = RU[r + 2];
        const sx0 = Math.max(0, i * FELD - 1), sx1 = Math.min(bw, (e + 1) * FELD + 1), sy0 = Math.max(0, j * FELD - 1), sy1 = Math.min(bh, (j + 1) * FELD + 1);
        const X0 = Math.floor(i * FELD * kx / 2), X1 = Math.min(mw, Math.ceil((e + 1) * FELD * kx / 2)), Y0 = Math.floor(j * FELD * ky / 2), Y1 = Math.min(mh, Math.ceil((j + 1) * FELD * ky / 2));
        if (!(X1 > X0 && Y1 > Y0)) continue;
        /* genau das eigene Stück ersetzen (ganzzahliger Rechteck-Clip, „copy“) – Nachbarstücke bleiben unberührt */
        m.save(); m.beginPath(); m.rect(X0, Y0, X1 - X0, Y1 - Y0); m.clip(); m.globalCompositeOperation = "copy";
        m.drawImage(LK, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 * qx, sy0 * qy, (sx1 - sx0) * qx, (sy1 - sy0) * qy); m.restore();
      }
      /* dann pixelgenau ×2 auf den Bildschirm; Feldgrenzen in M-Pixeln (gerade Bildschirmpixel), Stücke überlappen nicht */
      for (let r = 0; r < RU.length; r += 3) {
        const i = RU[r], e = RU[r + 1], j = RU[r + 2];
        const X0 = Math.floor(i * FELD * kx / 2), X1 = Math.min(mw, Math.ceil((e + 1) * FELD * kx / 2)), Y0 = Math.floor(j * FELD * ky / 2), Y1 = Math.min(mh, Math.ceil((j + 1) * FELD * ky / 2));
        if (X1 > X0 && Y1 > Y0) c.drawImage(LM, X0, Y0, X1 - X0, Y1 - Y0, X0 * 2, Y0 * 2, (X1 - X0) * 2, (Y1 - Y0) * 2);
      }
      c.imageSmoothingEnabled = sm;
      return true;
    } catch (e) { st.fehler++; return false; }
  }

  /* ---------- 3. Sichtnebel: seltener neu rechnen ---------- */
  /* ebenen.js fragt: darf das letzte Nebelbild f (Kachel-Ausschnitt) für diese Kamera noch verwendet werden? */
  const NB = { t: -9, frame: -9, lv: null };
  function nebelAlt(lv, cam, f, T) {
    if (!an("nebel") || !f || NB.lv !== lv) return false;
    const t = G.time || 0;
    if (t - NB.t >= HZ || t < NB.t) return false;
    /* Ausschnitt muss die Kamera (mit einer Kachel Rand) noch abdecken */
    const x0 = Math.floor(cam.x / T) - 1, x1 = Math.ceil((cam.x + cam.w) / T) + 1, y0 = Math.floor(cam.y / T) - 1, y1 = Math.ceil((cam.y + cam.h) / T) + 1;
    if (x0 < f.x0 && f.x0 > 0) return false; if (y0 < f.y0 && f.y0 > (lv.out ? -5 : 0)) return false;
    if (x1 > f.x0 + f.w - 1 && f.x0 + f.w < lv.W) return false; if (y1 > f.y0 + f.h - 1 && f.y0 + f.h < lv.H) return false;
    st.nebelAlt++; return true;
  }
  /* beim Neurechnen: Zahl der Bilder seit dem letzten Mal (Nachgleiten ausgleichen) und Rand in Kacheln */
  function nebelNeu(lv) {
    if (!an("nebel")) { NB.lv = null; return 1; }
    const fr = G.frame || 0, n = NB.lv === lv && fr > NB.frame ? Math.min(8, fr - NB.frame) : 1;
    NB.t = G.time || 0; NB.frame = fr; NB.lv = lv; st.nebelNeu++;
    return n;
  }
  const nebelRand = () => (an("nebel") ? 3 : 1);

  /* ---------- 4. Hitzeschleier als einfarbige Streifen ---------- */
  /* additiver senkrechter Verlauf von (r0,g0,b0)·k unten (y = Hd) nach (r1,g1,b1)·0 bei y = Hd·0,55; c auf Einheitsmatrix */
  function schleier(c, Wd, Hd, c0, c1, k) {
    if (!an("schleier")) return false;
    try {
      const yA = Hd * 0.55, hh = Hd - yA; if (!(hh > 1)) return false;
      c.globalCompositeOperation = "lighter";
      const y0 = Math.max(0, Math.floor(yA)), y1 = Math.ceil(Hd);
      let last = "", ys = y0;
      const zug = (ya, yb, s) => { if (s && yb > ya) { c.fillStyle = s; c.fillRect(0, ya, Wd, yb - ya); } };
      for (let y = y0; y < y1; y++) {
        /* Mitte der Pixelzeile, Verlaufsparameter wie createLinearGradient(0, Hd, 0, yA) */
        const u = Math.max(0, Math.min(1, (Hd - (y + 0.5)) / hh)), a = k * (1 - u);
        const r = Math.round((c0[0] + (c1[0] - c0[0]) * u) * a), g = Math.round((c0[1] + (c1[1] - c0[1]) * u) * a), b = Math.round((c0[2] + (c1[2] - c0[2]) * u) * a);
        const s = r || g || b ? "rgb(" + r + "," + g + "," + b + ")" : "";
        if (s !== last) { zug(ys, y, last); last = s; ys = y; }
      }
      zug(ys, y1, last);
      st.schleier++; return true;
    } catch (e) { st.fehler++; return false; }
  }

  /* ---------- 5. Vordergrund-Ausstattung vorgerechnet ---------- */
  const VC = new Map(); /* Schlüssel → Leinwand in Bildschirmgröße; höchstens 8 */
  const VG = new Map(); /* Stück → zuletzt gesehene Größe und Bildnummer des Wechsels */
  function vorne(c, src, w, h, key) {
    if (!an("vorne") || !src) return false;
    try {
      const m = c.getTransform(); if (m.b || m.c || !m.a || !(m.d > 0)) return false;
      const dw = Math.abs(m.a) * w, dh = m.d * h, iw = Math.round(dw), ih = Math.round(dh);
      if (!(iw > 0 && ih > 0) || iw > 4096 || ih > 4096) return false;
      const sp = m.a < 0, k = key + "|" + iw + "x" + ih + (sp ? "|m" : "");
      let e = VC.get(k);
      /* Größe ändert sich gerade (Zoom-Puls, Fenstergröße): nicht je Bild neu vorrechnen, sondern wie vorher direkt */
      const fr = G.frame || 0, gr = VG.get(key);
      if (!gr || gr.k !== k) { VG.set(key, { k, f: fr }); if (gr && fr - gr.f < 30 && !e) return false; }
      if (!e || e.src !== src) {
        const cv = leinwand(iw, ih, false), g = cv._g;
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low";
        if (sp) { g.translate(iw, 0); g.scale(-1, 1); }
        g.drawImage(src, 0, 0, iw, ih);
        e = { src, cv }; VC.set(k, e); st.vorneNeu++;
        if (VC.size > 8) VC.delete(VC.keys().next().value);
      } else { VC.delete(k); VC.set(k, e); }
      const x = sp ? m.e - dw : m.e, y = m.f;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(e.cv, Math.round(x), Math.round(y)); c.restore();
      st.vorne++; return true;
    } catch (err) { st.fehler++; return false; }
  }

  Z.schnell87 = {
    an, teile: TEILE, leuchten, nebelAlt, nebelNeu, nebelRand, schleier, vorne,
    stand: () => Object.assign({ an: an(), teile: Object.assign({}, TEILE) }, st)
  };
})();
