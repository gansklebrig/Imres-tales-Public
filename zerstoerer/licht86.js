/* Glut und Asche · W86 Licht: Lichtkarte und Licht-Effekte schneller (licht86.js)
   1) Hochskalieren der Lichtkarte: Die kleine Lichtkarte (1/4 … 1/8 Auflösung) wurde gefiltert auf den ganzen Bildschirm
      gezogen – in Software-Darstellung der teuerste Einzelschritt eines Bildes (bilineares Abtasten je Bildschirmpixel).
      Jetzt in zwei Schritten: gefiltert nur auf halbe Bildschirmgröße (ein Viertel der Pixel), dann pixelgenau ×2 auf den
      Bildschirm. Die Lichtkarte ist durchweg weich (Lichtflecken, Verläufe) – der Unterschied liegt unter einer Farbstufe
      bzw. in 2-px-Feldern eines ohnehin glatten Verlaufs, ohne Streifen oder Treppen.
   2) Lichtkarte und Zwischenstufe im Arbeitsspeicher (willReadFrequently): Die Karte wird jedes Bild neu gemalt und dann
      auf die (in Software laufende) Hauptleinwand gelegt. Lag sie auf der Grafikkarte bzw. dem Grafikprozess, musste sie
      jedes Bild zurückgelesen werden. Kleine Karte – in Software ohnehin billig.
   3) Feste Überlagerungen der Lichtkarte (Grundton × Umgebungslicht, Farbverlauf aus pracht.js, Vignette) einmal in
      Kartengröße vorgerechnet statt jedes Bild aus winzigen Vorlagen gefiltert vergrößert. Strahlenschatten (pracht.js):
      Clip-Maske nur so groß wie der Strahl. (Vorgemalte Strahlen-Sprites wurden gemessen: nicht schneller – verworfen.)
   4) Schein (glanz75.js): Lichthöfe in Bildschirmgröße zwischengespeichert (G.drawScaled) statt je Bild gefiltert vergrößert.
   Schalter: gemeinsam mit „Schneller zeichnen (gleiches Bild)“ (Z.settings.schnell78); zusätzlich schaltet
   Z.settings.licht86 = false nur diese Stufe ab (Prüfhilfe). Prüfhilfe: Z.licht86.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.licht86 || !Z.gfx) return;
  const G = Z.gfx;
  if (Z.settings && typeof Z.settings.licht86 !== "boolean") Z.settings.licht86 = true;
  const an = () => !Z.settings || (Z.settings.licht86 !== false && Z.settings.schnell78 !== false);
  const st = { hoch: 0, voll: 0, strahlen: 0, strahlNeu: 0, fehler: 0 };
  const CPU = { willReadFrequently: true };
  /* Leinwand im Arbeitsspeicher (Rückfall: normale Leinwand, falls der Browser die Option nicht kennt) */
  function cpuCanvas(w, h) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    let g = null; try { g = cv.getContext("2d", CPU); } catch (e) { g = null; }
    cv._g = g || cv.getContext("2d");
    return cv;
  }

  /* ---------- 1. Hochskalieren in zwei Schritten ---------- */
  let M = null;
  /* zeichnet src (deckt den ganzen Bildschirm W×H) mit dem aktuellen Mischmodus/Deckkraft von c; c steht auf Einheitsmatrix */
  function hoch(c, src, W, H) {
    if (!an() || !src || !(W > 0 && H > 0)) return false;
    /* nur lohnend, wenn die Karte deutlich kleiner ist als die halbe Bildschirmgröße */
    if (src.width * 2.5 > W || src.height * 2.5 > H) return false;
    try {
      const mw = Math.ceil(W / 2), mh = Math.ceil(H / 2);
      if (!M || M.width !== mw || M.height !== mh) M = cpuCanvas(mw, mh);
      const m = M._g;
      m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = "copy";
      m.imageSmoothingEnabled = true; m.imageSmoothingQuality = "low";
      m.drawImage(src, 0, 0, W / 2, H / 2);
      const sm = c.imageSmoothingEnabled;
      c.imageSmoothingEnabled = false;
      c.drawImage(M, 0, 0, mw, mh, 0, 0, mw * 2, mh * 2);
      c.imageSmoothingEnabled = sm;
      st.hoch++; return true;
    } catch (e) { st.fehler++; return false; }
  }

  /* ---------- 3. Feste Überlagerungen der Lichtkarte (Grundton × Umgebungslicht, Farbverlauf, Vignette) ----------
     wurden jedes Bild aus winzigen Vorlagen (32×18, 8×64, 160×90) gefiltert auf Kartengröße gezogen. Jetzt einmal je
     Vorlage/Stand/Kartengröße vorgerechnet, je Bild nur noch pixelgenau kopiert (gleiches Ergebnis bis auf Rundung). */
  const FEST = new Map();
  function fest(name, src, w, h, key, mul) {
    if (!an() || !src || !(w > 0 && h > 0)) return null;
    let e = FEST.get(name);
    if (!e || e.src !== src || e.key !== key || e.w !== w || e.h !== h || e.mul !== mul) {
      try {
        const cv = e && e.cv && e.cv.width === w && e.cv.height === h ? e.cv : cpuCanvas(w, h), g = cv._g;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "copy";
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low"; g.drawImage(src, 0, 0, w, h);
        if (mul != null) { g.globalCompositeOperation = "multiply"; g.fillStyle = "rgb(" + mul + "," + mul + "," + mul + ")"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
        e = { src, key, w, h, mul, cv }; FEST.set(name, e); st.festNeu = (st.festNeu || 0) + 1;
      } catch (err) { st.fehler++; return null; }
    }
    return e.cv;
  }
  /* Grundton der Lichtkarte (pracht.js zählt cbase._v86 hoch, wenn er neu gemalt wird) mal Umgebungslicht av */
  const grund = (base, w, h, av) => fest("grund", base, w, h, base._v86 || 0, av);

  /* ---------- 2. Lichtkarte im Arbeitsspeicher ---------- */
  function karte(w, h) { return an() ? cpuCanvas(w, h) : null; }

  Z.licht86 = {
    an, hoch, karte, fest, grund,
    stand: () => Object.assign({ an: an() }, st)
  };
})();
