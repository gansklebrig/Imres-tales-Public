/* W105 Stimmung: jedes Gebiet bekommt seine eigene Stimmung – ohne Lesbarkeit zu verlieren.
   Alles liegt HINTER der Spielfläche (über der Rückwand, unter Fels, Stegen, Requisiten, Figuren und Geschossen) und ist
   gedämpft, entsättigt und dunkler als die Spielfläche. Kein Blau – Kälte über Weiß/Grau/Violett.
   1) Farbstimmung (alle Stufen, einmal je Kachel-Chunk über G.tileHooks105, 0 ms je Bild): die Rückwand bekommt je Gebiet einen Farbverlauf über
      die ganze Gebietshöhe im Mischmodus „color“ – Farbton und Sättigung wechseln, die HELLIGKEIT der Wand bleibt (Kontrast
      Fels/Kante ↔ Wand unverändert): Essenglut von unten in der Runenschmiede, Abendrot-Bernstein über Violett auf den Zinnen,
      kaltes Violett im Glockenturm, fauliges Grün im Verlies, Moder-Grün im Keller, Gold/Weinrot in den Burghallen …
      Auf Stufe 0 und 1 zusätzlich die Silhouetten der Ferne fest in die Rückwand gebacken (statische Ebene).
   2) Ferne je Bild: ab Stufe 1 schwebender Staub/Glut/Sporen/Asche/Funken je Gebiet (Stufe 1 halb so viele; nur über Luft);
      Stufe 2 zusätzlich Tiefenebene mit Silhouetten je Gebiet (Türme, Ketten, Zahnräder und Glocken, Essen, Masten,
      Spinnennetze, Kristalle, Wasserfälle, Bögen, Fässer, Felsgrate …) in Parallaxe, zwei Lagen langsam ziehender Nebel und
      sanft pulsierende Lichtschächte – gezeichnet in einen kleinen Puffer (Weltauflösung, ohne Glättung hochkopiert), maskiert auf freie Zellen
      (Luft/Leitern) – Fels, Stege, Stacheln und Flüssigkeiten bleiben unberührt –, dann EIN Bild auf die Leinwand.
      Danach erst Requisiten, Figuren, Geschosse: die bleiben immer vorn.
   3) Vordergrund-Rahmen (nur Stufe 2, sparsam): gelegentlich ein unscharfes dunkles Element am Bildrand (Ketten, Ranken,
      Seile, Netze) – nur in den äußeren Randstreifen, blendet in der Nähe von Spieler, Verbündeten, Gegnern und Geschossen aus.
   Einstellung: Grafik & Leistung → „Gebiets-Atmosphäre“, Z.settings.stimmung105 (Standard an; aus = Bild wie vorher).
   Einzelschalter für Prüfungen: Z.gfx.off.s105farbe / s105ferne / s105rahmen.
   Prüfhilfen: Z.stimmung105.stand(), .profil(), .messen(n) (ms je Bild für Ferne+Rahmen), .abstand() (Helligkeitsabstand
   Figuren/Geschosse ↔ Hintergrund im aktuellen Bild), .setze(an). */
(function () {
  "use strict";
  const Z = window.Z, G = Z && Z.gfx; if (!G || Z.stimmung105) return;
  if (Z.settings && typeof Z.settings.stimmung105 !== "boolean") Z.settings.stimmung105 = true;
  const L = v => (Z.L ? Z.L(v) : v[0]);
  const an = () => !!(Z.settings && Z.settings.stimmung105 !== false);
  const off = k => !!(G.off && G.off[k]);
  const stufe = () => (Z.gq && typeof Z.gq.level === "number" ? Z.gq.level : 2);
  const st = { chunks: 0, bilder: 0, ms: 0, rahmen: 0, rahmenAus: 0, teile: 0, fehler: 0 };
  const TAU = Math.PI * 2;

  /* ---------- Profile je Gebiet ----------
     h: Farbton oben/unten + Stärke (Mischmodus „color“: Farbton und Sättigung je Gebiet, Helligkeit der Wand bleibt – Kontrast unverändert),
     s: Silhouetten, sf: deren Farbe,
     sa: Deckkraft, n/na: Nebel, r/ra: Lichtschächte, p: Schwebeteilchen [Art, Farbe, Anzahl, vx, vy], f: Vordergrund-Rahmen */
  const P = {
    lager: { h: ["120,70,160", "200,110,50", 0.16], s: null, n: "100,80,120", na: 0.08, r: null, p: ["funken", "255,180,100", 14, 3, -10], f: null },
    torhof: { h: ["170,70,120", "120,60,90", 0.3], s: "tuerme", sf: "14,8,16", sa: 0.3, n: "140,85,120", na: 0.08, r: "255,200,160", ra: 0.06, p: ["staub", "210,180,160", 22, 4, -2], f: null },
    keller: { h: ["150,110,50", "95,160,55", 0.42], s: "faesser", sf: "8,8,6", sa: 0.32, n: "70,74,44", na: 0.1, r: "230,210,150", ra: 0.05, p: ["staub", "200,190,150", 20, 2, 1], f: "netz" },
    hallen: { h: ["165,115,45", "150,60,70", 0.32], s: "boegen", sf: "16,4,6", sa: 0.34, n: "100,46,46", na: 0.06, r: "255,210,150", ra: 0.07, p: ["staub", "240,200,140", 26, 2, -1], f: null },
    wehrgang: { h: ["105,60,170", "180,80,50", 0.32], s: "tuerme", sf: "10,6,16", sa: 0.3, n: "100,80,110", na: 0.09, r: null, p: ["asche", "190,180,190", 22, 14, 4], f: "fahnen" },
    verlies: { h: ["85,125,60", "115,150,50", 0.3], s: "ketten", sf: "6,8,4", sa: 0.36, n: "80,105,55", na: 0.1, r: "210,220,170", ra: 0.05, p: ["sporen", "160,200,100", 20, 1, -3], f: "ketten" },
    hafen: { h: ["125,70,150", "70,140,105", 0.32], s: "masten", sf: "10,8,14", sa: 0.3, n: "110,125,105", na: 0.13, r: "235,225,195", ra: 0.05, p: ["staub", "220,215,200", 18, 8, 1], f: "seile" },
    glocken: { h: ["150,85,215", "125,65,190", 0.24], s: "zahnraeder", sf: "12,10,16", sa: 0.32, n: "165,150,185", na: 0.08, r: "235,230,240", ra: 0.08, p: ["staub", "220,215,225", 24, 3, 2], f: "seile" },
    schlund: { h: ["120,60,170", "150,70,180", 0.28], s: "netz", sf: "14,8,20", sa: 0.3, n: "100,60,120", na: 0.09, r: null, p: ["sporen", "200,150,230", 22, 1, -4], f: "netz" },
    schmiede: { h: ["120,70,50", "235,110,30", 0.34], s: "essen", sf: "12,6,4", sa: 0.34, n: "130,70,40", na: 0.08, r: "255,150,60", ra: 0.05, p: ["glut", "255,140,50", 26, 2, -16], f: "ketten" },
    zinnen: { h: ["235,145,60", "125,60,115", 0.32], s: "zinnen", sf: "20,8,10", sa: 0.3, n: "210,120,90", na: 0.07, r: "255,170,110", ra: 0.08, p: ["asche", "200,170,160", 22, 10, 3], f: null },
    see: { h: ["60,135,100", "50,150,105", 0.38], s: "wasserfall", sf: "8,14,10", sa: 0.3, n: "70,120,90", na: 0.08, r: "180,225,190", ra: 0.03, p: ["sporen", "150,225,165", 22, 1, -2], f: "ranken" },
    glut: { h: ["150,50,30", "240,100,30", 0.3], s: "stadt", sf: "16,6,4", sa: 0.34, n: "150,56,24", na: 0.09, r: null, p: ["glut", "255,130,40", 28, 3, -18], f: "ketten" },
    sturm: { h: ["105,135,90", "85,115,70", 0.3], s: "felsen", sf: "8,10,6", sa: 0.3, n: "110,125,95", na: 0.12, r: "215,225,195", ra: 0.05, p: ["asche", "180,190,170", 24, 22, 6], f: "ranken" },
    stollen: { h: ["130,70,175", "170,80,190", 0.28], s: "kristalle", sf: "16,8,22", sa: 0.3, n: "86,54,106", na: 0.08, r: null, p: ["sporen", "215,155,240", 20, 1, -3], f: null },
    passage: { h: ["160,90,50", "205,110,40", 0.26], s: "boegen", sf: "12,6,4", sa: 0.28, n: "120,76,44", na: 0.06, r: "255,190,120", ra: 0.06, p: ["staub", "230,190,140", 18, 2, -1], f: null }
  };
  /* Bossarenen: eigene Stimmung nach Art (Demogorgon liegt HINTER den Kacheln: dort keine Ferne, nur Farbe) */
  const A = {
    labor: Object.assign({}, P.verlies, { s: "kolben", f: null }), herz: Object.assign({}, P.schlund, { f: null }),
    erzpriesterin: Object.assign({}, P.hafen, { f: null }), wachturm: Object.assign({}, P.glocken, { s: "tuerme", f: null }),
    demogorgon: Object.assign({}, P.see, { s: null, na: 0, r: null, p: null, f: null }), themberchaud: Object.assign({}, P.glut, { s: null, f: null }),
    venomfang: Object.assign({}, P.sturm, { s: null, f: null })
  };
  function profil(lv) {
    lv = lv || Z.level; if (!lv) return null;
    if (lv.arena && A[lv.arena]) return A[lv.arena];
    if (lv.hub) return P.lager;
    if (lv.passage) return P.passage;
    return P[lv.biome] || P[lv.id] || null;
  }

  /* ---------- Vorgezeichnetes: Silhouetten-Kachel (512 × 256 Pufferpunkte = 1024 × 512 Welt), Nebel, Strahl, Punkt ---------- */
  const SW = 512, SH = 256, SIL = {};
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkCv(w, h) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; }
  /* tileable: jede Form dreimal (versetzt um ±Breite) zeichnen */
  function wrap(g, fn) { for (const o of [-SW, 0, SW]) { g.save(); g.translate(o, 0); fn(); g.restore(); } }
  function silhouette(art) {
    if (SIL[art]) return SIL[art];
    const cv = mkCv(SW, SH), g = cv.getContext("2d"), R = rng(art.length * 7919 + art.charCodeAt(0) * 31);
    g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineCap = "round";
    const kette = (x, y0, y1, w) => { g.lineWidth = w; for (let y = y0; y < y1; y += w * 3.2) { g.beginPath(); g.ellipse(x, y + w * 1.6, w * 0.9, w * 1.7, 0, 0, TAU); g.stroke(); } };
    if (art === "tuerme" || art === "zinnen" || art === "stadt") {
      for (let i = 0; i < (art === "stadt" ? 14 : 7); i++) wrap(g, () => {
        const x = R() * SW, w = art === "stadt" ? 18 + R() * 30 : 16 + R() * 22, h = art === "zinnen" ? 120 + R() * 120 : art === "stadt" ? 40 + R() * 90 : 80 + R() * 140;
        g.fillRect(x, SH - h, w, h);
        if (art === "zinnen" || R() < 0.5) { g.beginPath(); g.moveTo(x - 3, SH - h); g.lineTo(x + w / 2, SH - h - w * (art === "zinnen" ? 2.2 : 1.1)); g.lineTo(x + w + 3, SH - h); g.fill(); }
        else for (let k = 0; k < 4; k++) g.fillRect(x + k * w / 3.5, SH - h - 6, w / 6, 6);
      });
      if (art === "stadt") for (let i = 0; i < 3; i++) wrap(g, () => { const x = R() * SW; g.fillRect(x, 30 + R() * 60, 8, SH); }); /* Schlote */
    } else if (art === "ketten" || art === "kolben") {
      for (let i = 0; i < 9; i++) wrap(g, () => { const x = R() * SW; kette(x, -4, 60 + R() * 190, 2 + R() * 2.4); });
      for (let i = 0; i < 3; i++) wrap(g, () => { const x = R() * SW, y = 60 + R() * 120; g.lineWidth = 3; g.beginPath(); g.moveTo(x, -4); g.quadraticCurveTo(x + 50, y, x + 110, -4); g.stroke(); });
      if (art === "kolben") for (let i = 0; i < 5; i++) wrap(g, () => { const x = R() * SW, y = 110 + R() * 110, r = 14 + R() * 18; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillRect(x - 4, y - r - 26, 8, 28); });
    } else if (art === "faesser") {
      for (let i = 0; i < 6; i++) wrap(g, () => { const x = R() * SW, n = 1 + (R() * 3 | 0), r = 16 + R() * 8; for (let k = 0; k < n; k++) for (let j = 0; j <= n - 1 - k; j++) { g.beginPath(); g.ellipse(x + j * r * 2.1 + k * r, SH - r - k * r * 1.9, r, r * 0.95, 0, 0, TAU); g.fill(); } });
      for (let i = 0; i < 4; i++) wrap(g, () => { const x = R() * SW; g.fillRect(x, 0, 16, SH); g.beginPath(); g.arc(x + 70, 70, 62, Math.PI, 0); g.lineWidth = 12; g.stroke(); });
    } else if (art === "boegen") {
      for (let i = 0; i < 4; i++) wrap(g, () => { const x = i * SW / 4 + R() * 20, w = 22; g.fillRect(x, 40, w, SH); g.fillRect(x - 6, 36, w + 12, 10); g.lineWidth = 14; g.beginPath(); g.arc(x + SW / 8 + w / 2, 60, SW / 8 - 4, Math.PI, 0); g.stroke(); });
      for (let i = 0; i < 3; i++) wrap(g, () => { const x = R() * SW; g.fillRect(x, 0, 3, 40 + R() * 40); g.beginPath(); g.arc(x + 1.5, 90, 14, 0, TAU); g.fill(); }); /* Leuchter */
    } else if (art === "masten") {
      for (let i = 0; i < 4; i++) wrap(g, () => { const x = R() * SW, h = 150 + R() * 100; g.fillRect(x, SH - h, 5, h); g.fillRect(x - 40, SH - h + 30, 85, 4); g.fillRect(x - 28, SH - h + 80, 61, 4); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 2, SH - h); g.lineTo(x + 90, SH); g.moveTo(x + 2, SH - h); g.lineTo(x - 80, SH); g.stroke(); g.beginPath(); g.ellipse(x + 2, SH + 10, 70, 22, 0, Math.PI, 0); g.fill(); });
    } else if (art === "zahnraeder") {
      for (let i = 0; i < 6; i++) wrap(g, () => { const x = R() * SW, y = 30 + R() * 190, r = 18 + R() * 40, n = 8 + (R() * 8 | 0); g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * TAU, rr = k & 1 ? r : r * 1.18; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); });
      for (let i = 0; i < 2; i++) wrap(g, () => { const x = R() * SW, y = 40 + R() * 80; g.beginPath(); g.moveTo(x - 34, y + 64); g.quadraticCurveTo(x - 30, y, x, y - 6); g.quadraticCurveTo(x + 30, y, x + 34, y + 64); g.fill(); g.fillRect(x - 2, 0, 4, y); });
    } else if (art === "netz") {
      for (let i = 0; i < 3; i++) wrap(g, () => { const x = R() * SW, y = R() * SH, rr = 60 + R() * 50; g.lineWidth = 1.4; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); g.stroke(); } for (let q = 1; q <= 5; q++) { g.beginPath(); for (let k = 0; k <= 10; k++) { const a = k / 10 * TAU, r2 = rr * q / 5.4; g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); } g.stroke(); } });
      for (let i = 0; i < 6; i++) wrap(g, () => { const x = R() * SW; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (R() - 0.5) * 40, SH); g.stroke(); });
    } else if (art === "essen") {
      for (let i = 0; i < 4; i++) wrap(g, () => { const x = R() * SW, w = 40 + R() * 30, h = 90 + R() * 60; g.beginPath(); g.moveTo(x, SH); g.lineTo(x + 6, SH - h); g.lineTo(x + w - 6, SH - h); g.lineTo(x + w, SH); g.fill(); g.fillRect(x + w / 2 - 7, 0, 14, SH - h + 4); });
      for (let i = 0; i < 3; i++) wrap(g, () => { const x = R() * SW; g.fillRect(x, SH - 30, 44, 12); g.fillRect(x + 14, SH - 18, 16, 18); }); /* Ambosse */
      for (let i = 0; i < 4; i++) wrap(g, () => { const x = R() * SW; kette(x, -4, 40 + R() * 80, 2); });
    } else if (art === "kristalle") {
      for (let i = 0; i < 12; i++) wrap(g, () => { const x = R() * SW, unten = R() < 0.6, h = 30 + R() * 70, w = 8 + R() * 14, a = (R() - 0.5) * 0.5; g.save(); g.translate(x, unten ? SH : 0); g.rotate(a + (unten ? 0 : Math.PI)); g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h * 0.75); g.lineTo(0, -h); g.lineTo(w / 2, -h * 0.75); g.lineTo(w / 2, 0); g.fill(); g.restore(); });
    } else if (art === "wasserfall") {
      for (let i = 0; i < 5; i++) wrap(g, () => { const x = R() * SW, w = 6 + R() * 12; g.globalAlpha = 0.6; g.fillRect(x, 0, w, SH); g.globalAlpha = 1; });
      for (let i = 0; i < 8; i++) wrap(g, () => { const x = R() * SW, r = 20 + R() * 40; g.beginPath(); g.ellipse(x, SH, r * 1.4, r, 0, Math.PI, 0); g.fill(); });
      for (let i = 0; i < 6; i++) wrap(g, () => { const x = R() * SW, h = 20 + R() * 60; g.beginPath(); g.moveTo(x - 8, 0); g.lineTo(x, h); g.lineTo(x + 8, 0); g.fill(); }); /* Tropfsteine */
    } else if (art === "felsen") {
      g.beginPath(); g.moveTo(-SW, SH); for (let x = -SW; x <= SW * 2; x += 16) g.lineTo(x, SH - 40 - Math.abs(Math.sin(x * 0.013) * 90) - (Math.sin(x * 0.041 + 1) + 1) * 26); g.lineTo(SW * 2, SH); g.fill();
      for (let i = 0; i < 5; i++) wrap(g, () => { const x = R() * SW, y = R() * 140; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 20, y * 0.4, x - 20, y * 0.8, x + 6, y); g.stroke(); }); /* hängende Ranken */
    }
    /* weich: verkleinert und wieder groß (unscharf, ferne Wirkung) */
    const k = mkCv(SW / 2, SH / 2); const kg = k.getContext("2d"); kg.imageSmoothingEnabled = true; kg.drawImage(cv, 0, 0, SW / 2, SH / 2);
    g.clearRect(0, 0, SW, SH); g.imageSmoothingEnabled = true; g.drawImage(k, 0, 0, SW, SH);
    return (SIL[art] = cv);
  }
  let NEBEL = null, STRAHL = null, PUNKT = null;
  function nebelSpr() {
    if (NEBEL) return NEBEL;
    const cv = mkCv(256, 128), g = cv.getContext("2d"), R = rng(4242);
    for (let i = 0; i < 26; i++) { const x = R() * 256, y = 20 + R() * 88, r = 18 + R() * 36; for (const o of [-256, 0, 256]) { const gr = g.createRadialGradient(x + o, y, 0, x + o, y, r); gr.addColorStop(0, "rgba(255,255,255,.34)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x + o - r, y - r, r * 2, r * 2); } }
    return (NEBEL = cv);
  }
  function strahlSpr() {
    if (STRAHL) return STRAHL;
    const cv = mkCv(64, 256), g = cv.getContext("2d");
    const gl = g.createLinearGradient(0, 0, 64, 0); gl.addColorStop(0, "rgba(255,255,255,0)"); gl.addColorStop(0.5, "rgba(255,255,255,1)"); gl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gl; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = "destination-in"; const gv = g.createLinearGradient(0, 0, 0, 256); gv.addColorStop(0, "rgba(0,0,0,.9)"); gv.addColorStop(0.55, "rgba(0,0,0,.45)"); gv.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gv; g.fillRect(0, 0, 64, 256);
    return (STRAHL = cv);
  }
  function punktSpr() {
    if (PUNKT) return PUNKT;
    const cv = mkCv(16, 16), g = cv.getContext("2d"), gr = g.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 16, 16); return (PUNKT = cv);
  }
  /* eingefärbte Fassung (einmal je Farbe) */
  const TON = {};
  function getoent(spr, key, rgb) {
    const k = key + "|" + rgb; if (TON[k]) return TON[k];
    const cv = mkCv(spr.width, spr.height), g = cv.getContext("2d"); g.drawImage(spr, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "rgb(" + rgb + ")"; g.fillRect(0, 0, cv.width, cv.height);
    return (TON[k] = cv);
  }

  /* ---------- 1) Farbstimmung: Chunk-Haken „wall“ (alle Stufen, vor dem Fels) ---------- */
  /* Helligkeitsverhältnis (Rec.709) nach dem Mischmodus „color“ (W3C SetLum/ClipColor) für Wandfarbe w und Farbton f bei Deckkraft a */
  function verh(wh, f, a) {
    const n = parseInt(String(wh || "#2a2224").slice(1), 16), cb = [n >> 16 & 255, n >> 8 & 255, n & 255], cs = f.split(",").map(Number);
    const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], l7 = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const d = lum(cb) - lum(cs); let r = cs.map(v => v + d); const l = lum(r), mn = Math.min.apply(null, r), mx = Math.max.apply(null, r);
    if (mn < 0) r = r.map(v => l + (v - l) * l / Math.max(1e-6, l - mn)); if (mx > 255) r = r.map(v => l + (v - l) * (255 - l) / Math.max(1e-6, mx - l));
    const misch = cb.map((v, i) => v * (1 - a) + r[i] * a); return l7(misch) / Math.max(1, l7(cb));
  }
  function korrektur(p, wh, a) {
    const r0 = verh(wh, p.h[0], a), r1 = verh(wh, p.h[1], a);
    if (Math.abs(r0 - 1) < 0.004 && Math.abs(r1 - 1) < 0.004) return null;
    const grau = v => { v = Math.max(0, Math.min(255, Math.round(v))); return "rgb(" + v + "," + v + "," + v + ")"; };
    const verl = (c, gh, f) => { const g = c.createLinearGradient(0, 0, 0, gh); g.addColorStop(0, grau(f(r0))); g.addColorStop(1, grau(f(r1))); return g; };
    /* Aufhellung doppelt ausgleichen: echte Wandpunkte sind dunkler und satter als die Biom-Wandfarbe (gemessen: Grün hellt dort stärker auf) */
    return { mul: r0 > 1 || r1 > 1 ? (c, gh) => verl(c, gh, r => 255 * Math.min(1, 1 / (1 + (r - 1) * 2.5))) : null, dodge: r0 < 1 || r1 < 1 ? (c, gh) => verl(c, gh, r => 255 * (1 - Math.min(1, r))) : null };
  }
  function wandHaken(k, H) {
    if (k !== "wall") return;
    if (!an() || off("s105farbe")) return;
    const p = profil(H.lv); if (!p) return;
    const { c, x0, y0, x1, y1, T, lv } = H, X = x0 * T, Y = y0 * T, W = (x1 - x0) * T, Hh = (y1 - y0) * T;
    c.save();
    const gh = Math.max(T * 8, lv.H * T);
    if (p.h) {
      /* in Stufen nach Abstand zur Lauffläche: direkt über dem Boden schwächer (dort liegen Kante und Figuren), unter Fels gar nicht */
      const gf = c.createLinearGradient(0, 0, 0, gh); gf.addColorStop(0, "rgb(" + p.h[0] + ")"); gf.addColorStop(1, "rgb(" + p.h[1] + ")");
      const stufeF = (x, y) => { const v = lv.get(x, y); if (v !== 0 && v !== 4 && v !== 9) return 0; const b = (yy) => { const w = lv.get(x, yy); return w === 1 || w === 7 || w === 2 || w === 8 || w === 10 || w === 11; }; return b(y + 1) ? 1 : b(y + 2) ? 2 : b(y + 3) ? 3 : 4; };
      const STK = [0, 0.1, 0.15, 0.5, 1];
      for (let k = 1; k <= 4; k++) {
        c.beginPath(); let any = false;
        for (let y = y0; y < y1; y++) { let a = -1; for (let x = x0; x <= x1; x++) { const on = x < x1 && stufeF(x, y) === k; if (on && a < 0) a = x; else if (!on && a >= 0) { c.rect(a * T, y * T, (x - a) * T, T); any = true; a = -1; } } }
          if (any) {
          c.globalCompositeOperation = "color"; c.fillStyle = gf; c.globalAlpha = p.h[2] * STK[k]; c.fill();
          /* „color“ hält die Helligkeit nach Rec.601; die Lesbarkeit wird nach Rec.709 gemessen (Grün hellt dort auf, Violett dunkelt ab).
             Ausgleich: Grauverlauf multiply (zu hell) bzw. color-dodge (zu dunkel) mit dem erwarteten Helligkeitsverhältnis an der Biom-Wandfarbe */
          const kr = korrektur(p, H.B && H.B.wall, p.h[2] * STK[k]);
          if (kr) { c.globalAlpha = 1; if (kr.mul) { c.globalCompositeOperation = "multiply"; c.fillStyle = kr.mul(c, gh); c.fill(); } if (kr.dodge) { c.globalCompositeOperation = "color-dodge"; c.fillStyle = kr.dodge(c, gh); c.fill(); } }
        }
      }
      c.globalAlpha = 1;
    }
    c.globalCompositeOperation = "source-over";
    /* statische Ebene: Silhouetten fest in die Rückwand (Stufe 0 und 1 – die Parallaxe-Ebene läuft erst ab Stufe 2) */
    if (p.s && !pufferAktiv()) {
      const spr = getoent(silhouette(p.s), "s", p.sf), tw = SW * 2, th = SH * 2;
      const zw = mkCv(Math.ceil(W / 2), Math.ceil(Hh / 2)), zg = zw.getContext("2d"); zg.scale(0.5, 0.5); zg.translate(-X, -Y);
      for (let ty = Math.floor(Y / th) * th; ty < Y + Hh; ty += th) for (let tx = Math.floor(X / tw) * tw; tx < X + W; tx += tw) zg.drawImage(spr, tx, ty, tw, th);
      /* nur weit weg von Laufflächen und Fels (wie die Parallaxe-Ebene) */
      const tm = mkCv(x1 - x0, y1 - y0), tmg = tm.getContext("2d"), ti = tmg.createImageData(x1 - x0, y1 - y0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) ti.data[((y - y0) * (x1 - x0) + x - x0) * 4 + 3] = tiefWert(lv, x, y);
      tmg.putImageData(ti, 0, 0);
      zg.setTransform(1, 0, 0, 1, 0, 0); zg.globalCompositeOperation = "destination-in"; zg.imageSmoothingEnabled = true; zg.drawImage(tm, 0, 0, zw.width, zw.height);
      c.globalAlpha = Math.min(0.55, p.sa * 1.2); c.imageSmoothingEnabled = true; c.drawImage(zw, X, Y, W, Hh);
    }
    c.restore(); st.chunks++;
  }
  (G.tileHooks105 = G.tileHooks105 || []).push(wandHaken); /* eigene Liste (bild.js ruft sie auf allen Stufen nach G.tileHooks92) – Prüfungen anderer Module, die G.tileHooks92 leeren, bleiben unberührt */

  /* ---------- Maske der freien Zellen (4 Punkte je Kachel, einmal je Gebiet / Kachel-Änderung) ---------- */
  let MASKE = null, maskeLv = null, maskeVer = -1, kachelVer = 0;
  /* Tiefmaske für die Silhouetten (dunkle Formen): nur weit weg von Laufflächen und Fels – dort stehen Figuren, dort
     liegen die Kanten, und eine dunkle Form dicht über der Kante nähme dem dunklen Felskörper den Abstand zur Wand */
  let TIEF = null;
  function tiefWert(lv, x, y) {
    const W = lv.W, H = lv.H;
    const boden = (a, b) => { if (a < 0 || b < 0 || a >= W || b >= H) return false; const v = lv.get(a, b); return v === 1 || v === 7 || v === 2 || v === 8 || v === 10 || v === 11; };
    const frei = (a, b) => { if (a < 0 || b < 0 || a >= W || b >= H) return false; const v = lv.get(a, b); return v === 0 || v === 4; };
    if (!frei(x, y)) return 0;
    let al = boden(x, y + 1) || boden(x, y + 2) || boden(x, y + 3) ? 0 : boden(x, y + 4) ? 90 : boden(x, y + 5) ? 180 : 255;
    if (al && (!frei(x - 1, y) || !frei(x + 1, y) || !frei(x, y - 1))) al = Math.min(al, 110); /* neben Fels nur schwach */
    return al;
  }
  function maske(lv) {
    if (MASKE && maskeLv === lv && maskeVer === kachelVer) return MASKE;
    const K = 4, W = lv.W, H = lv.H, cv = MASKE && MASKE.width === W * K && MASKE.height === H * K ? MASKE : mkCv(W * K, H * K), g = cv.getContext("2d");
    const img = g.createImageData(W * K, H * K), d = img.data;
    const tv = TIEF && TIEF.width === W && TIEF.height === H ? TIEF : mkCv(W, H), tg = tv.getContext("2d"), timg = tg.createImageData(W, H), td = timg.data;
    const boden = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const v = lv.get(x, y); return v === 1 || v === 7 || v === 2 || v === 8 || v === 10 || v === 11; };
    const frei = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const v = lv.get(x, y); return v === 0 || v === 4; }; /* Luft und Leitern (die Leiter wird danach darübergezeichnet); Fels, Stege, Stacheln, Lava, Wasser, Abgrund nie */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!frei(x, y)) continue;
      td[(y * W + x) * 4 + 3] = tiefWert(lv, x, y);
      /* eine Unterzelle Abstand zum Fels: weiche Kante bleibt auf der Luftseite */
      const l = frei(x - 1, y), r = frei(x + 1, y), o = frei(x, y - 1), u = frei(x, y + 1);
      /* über Laufflächen zieht sich die Ferne zurück: dort stehen Figuren, dort muss die Kante klar vor der Wand liegen */
      const b1 = boden(x, y + 1), b2 = !b1 && boden(x, y + 2), b3 = !b1 && !b2 && boden(x, y + 3), b4 = !b1 && !b2 && !b3 && boden(x, y + 4), al = b1 ? 0 : b2 ? 0 : b3 ? 90 : b4 ? 190 : 255;
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        if ((!l && i === 0) || (!r && i === K - 1) || (!o && j === 0) || (!u && j === K - 1)) continue;
        d[((y * K + j) * W * K + x * K + i) * 4 + 3] = al;
      }
    }
    g.putImageData(img, 0, 0); tg.putImageData(timg, 0, 0); TIEF = tv;
    MASKE = cv; maskeLv = lv; maskeVer = kachelVer; st.maskeNeu = (st.maskeNeu || 0) + 1; return cv;
  }
  /* Silhouetten weichen Figuren und Geschossen: weiches Loch um jede (Puffer in Weltmaß / F) */
  /* Figuren und Geschosse: EIN Durchgang mit vorgezeichnetem weichem Loch-Bildchen (destination-out), keine Verläufe je Figur */
  let LOCH = null;
  function lochSpr() {
    if (LOCH) return LOCH;
    const cv = mkCv(64, 64), g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.5, "rgba(0,0,0,.85)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (LOCH = cv);
  }
  function loecher(g, cam, F) {
    const spr = lochSpr(), W = g.canvas.width, H = g.canvas.height; let n = 0;
    g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1;
    const loch = (x, y, r) => { const X = (x - cam.x) / F, Y = (y - cam.y) / F, R = r / F; if (X < -R || Y < -R || X > W + R || Y > H + R) return; g.drawImage(spr, X - R, Y - R, R * 2, R * 2); n++; };
    const fig = (o, extra) => loch(o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, Math.max(o.w || 12, o.h || 12) / 2 + extra);
    const P = Z.player; if (P && !P.dead) fig(P, 70);
    if (Z.player2 && !Z.player2.dead) fig(Z.player2, 70);
    for (const a of Z.allies || []) fig(a, 60);
    for (const e of Z.enemies || []) if (!e.dead) fig(e, 66);
    for (const q of Z.projs || []) loch(q.x, q.y, (q.r || 4) + 37);
    g.globalCompositeOperation = "source-over"; st.loecher = n;
  }
  /* Masken-Ausschnitt in Pufferauflösung: nur neu, wenn die Kamera eine Kachelgrenze überschreitet (sonst 1:1 kopiert) */
  const MZ = {};
  function maskeZu(name, src, K, lv, cam, F, bw, bh) {
    const T = Z.TILE, tx = Math.floor(cam.x / T), ty = Math.floor(cam.y / T), cw = bw + Math.ceil(T / F) + 2, ch = bh + Math.ceil(T / F) + 2;
    let z = MZ[name];
    if (!z || z.src !== src || z.ver !== maskeVer || z.lv !== lv || z.tx !== tx || z.ty !== ty || z.cv.width !== cw || z.cv.height !== ch || z.F !== F) {
      if (!z || z.cv.width !== cw || z.cv.height !== ch) z = MZ[name] = { cv: mkCv(cw, ch) };
      const g = z.cv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "copy"; g.imageSmoothingEnabled = true;
      g.drawImage(src, tx * K, ty * K, cw * F / T * K, ch * F / T * K, 0, 0, cw, ch); g.globalCompositeOperation = "source-over";
      Object.assign(z, { src: src, ver: maskeVer, lv: lv, tx: tx, ty: ty, F: F }); st.maskeZu = (st.maskeZu || 0) + 1;
    }
    return [z.cv, Math.round((tx * T - cam.x) / F), Math.round((ty * T - cam.y) / F)];
  }
  /* vergrößerte Fassung eines Bildchens (einmal je Größe) – Zeichnen dann 1:1 statt skaliert */
  const GROSS = {};
  function gross(spr, key, w, h) {
    w = Math.round(w); h = Math.round(h); const k = key + "|" + w + "x" + h; if (GROSS[k]) return GROSS[k];
    const cv = mkCv(w, h), g = cv.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(spr, 0, 0, w, h); return (GROSS[k] = cv);
  }

  /* ---------- 2) Ferne je Bild (ab Stufe 1) ---------- */
  const ferneAktiv = () => an() && !off("s105ferne") && stufe() >= 1 && !(Z.gq && Z.gq.lean); /* Teilchen ab Stufe 1 */
  const pufferAktiv = () => ferneAktiv() && stufe() >= 2; /* Parallaxe-Ebene, Nebel, Lichtschächte: Stufe 2 */
  let PUF = null, teile = null, teileKey = "";
  function teilchen(n) {
    const key = (Z.level && Z.level.id) + "|" + n; if (teile && teileKey === key) return teile;
    const R = rng(1234 + n); teile = []; for (let i = 0; i < n; i++) teile.push({ x: R(), y: R(), z: 0.45 + R() * 0.5, ph: R() * TAU, gr: 0.6 + R() * 0.9 }); teileKey = key; return teile;
  }
  function ferne(c, cam, t) {
    const lv = Z.level, p = profil(lv); if (!lv || !p) return;
    if (!(p.s && !off("s105sil")) && !(p.na > 0 && !off("s105nebel")) && !(p.r && !off("s105strahl"))) return;
    const F = off("s105halb") ? 2 : 1, bw = Math.ceil(cam.w / F) + 2, bh = Math.ceil(cam.h / F) + 2; /* Puffer in Weltauflösung: ohne Glättung hochkopiert (halb so teuer wie geglättet), Inhalt ist ohnehin weich */
    if (!PUF || PUF.width !== bw || PUF.height !== bh) PUF = mkCv(bw, bh);
    const g = PUF.getContext("2d"); g.setTransform(2 / F, 0, 0, 2 / F, 0, 0); /* Zeichnen in Halbwelt-Maß wie bisher */ g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, bw * F, bh * F);
    const lvH = lv.H * Z.TILE;
    /* Silhouetten-Ebene (Parallaxe 0,55 waagrecht, 0,35 senkrecht), vorab auf Puffermaß vergrößert, nur in der Tiefe (Tiefmaske) */
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (p.s && !off("s105sil")) {
      const sw = SW * 2 / F, sh = SH * 2 / F, spr = gross(getoent(silhouette(p.s), "s", p.sf), "s" + p.s + p.sf, sw, sh), px = 0.55, py = 0.35;
      const ox = Math.round(-((cam.x * px / F) % sw) - sw), oyW = (cam.y - (cam.y - (lvH - cam.h) * 0.5) * py), oy = Math.round(-((oyW / F) % sh) - sh);
      g.globalAlpha = Math.min(0.6, p.sa * 1.6);
      for (let y = oy; y < bh; y += sh) for (let x = ox; x < bw; x += sw) g.drawImage(spr, x, y);
      maske(lv); const tz = maskeZu("tief", TIEF, 1, lv, cam, F, bw, bh);
      g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(tz[0], tz[1], tz[2]);
      /* außerhalb des Ausschnitts (Rand) nichts stehen lassen */
      g.globalCompositeOperation = "source-over";
    }
    /* ziehender Nebel (zwei Lagen, unterschiedlich schnell), vorab vergrößert */
    if (p.na > 0 && !off("s105nebel")) {
      for (let k = 0; k < 2; k++) {
        const sp = k ? 5 : 2.6, par = k ? 0.75 : 0.6, sc = k ? 2 : 1.4, w = Math.round(512 * sc / F), h = Math.round(256 * sc / F), spr = gross(getoent(nebelSpr(), "n", p.n), "n" + p.n, w, h);
        const x = Math.round(-(((cam.x * par / F + t * sp * 2 / F) % w) + w) % w - w), y = Math.round(((-(cam.y * par * 0.5 / F)) % h + h) % h - h);
        g.globalAlpha = Math.min(0.13, p.na * (k ? 0.75 : 0.95));
        for (let yy = y; yy < bh; yy += h) for (let xx = x; xx < bw; xx += w) g.drawImage(spr, xx, yy);
      }
    }
    g.setTransform(2 / F, 0, 0, 2 / F, 0, 0);
    /* Lichtschächte: feste Weltstellen je 560 px, Parallaxe 0,85, sanft pulsierend */
    if (p.r && p.ra > 0 && !off("s105strahl")) {
      const spr = getoent(strahlSpr(), "r", p.r), step = 560, par = 0.85, w0 = cam.x * par;
      for (let i = Math.floor((w0 - 200) / step); i * step < w0 + cam.w + 200; i++) {
        const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; if (h1 < 0.35) continue;
        const sx = (i * step + h1 * 200 - w0) / 2, a = p.ra * 0.75 * (0.7 + 0.3 * Math.sin(t * 0.35 + i * 1.7));
        g.globalAlpha = Math.max(0, a); g.setTransform(2 / F, 0, -0.32 * 2 / F, 2 / F, sx * 2 / F, -10); g.drawImage(spr, 0, 0, 28 + h1 * 30, bh * F / 2 * 0.95); g.setTransform(2 / F, 0, 0, 2 / F, 0, 0);
      }
    }
    /* Figuren und Geschosse: ein gemeinsamer Durchgang für alle Ebenen */
    g.setTransform(1, 0, 0, 1, 0, 0); loecher(g, cam, F);
    /* nur auf freie Zellen (Luft): Fels, Stege, Stacheln, Flüssigkeiten bleiben unberührt */
    const mz = maskeZu("luft", maske(lv), 4, lv, cam, F, bw, bh);
    g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(mz[0], mz[1], mz[2]);
    g.globalCompositeOperation = "source-over";
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = F === 2;
    c.drawImage(PUF, cam.x, cam.y, bw * F, bh * F);
    c.imageSmoothingEnabled = sm;
  }
  /* Schwebeteilchen direkt in Weltkoordinaten (Stufe 2 voll, Stufe 1 halb): Staub, Glut, Sporen, Asche, Funken – nur über Luft */
  function schweben(c, cam, t) {
    const lv = Z.level, p = profil(lv); if (!lv || !p || !p.p || off("s105teile")) return;
    const lvl = stufe(), n = lvl >= 2 ? p.p[2] : Math.ceil(p.p[2] / 2), TT = teilchen(n), spr = getoent(punktSpr(), "p", p.p[1]), art = p.p[0], T = Z.TILE;
    const mw = cam.w + 40, mh = cam.h + 40; let k = 0;
    /* auch die Teilchen weichen Figuren und Geschossen (wie die Löcher im Puffer) */
    const nah = [], dazu = (x, y, r) => { if (x > cam.x - r && x < cam.x + cam.w + r && y > cam.y - r && y < cam.y + cam.h + r) nah.push(x, y, r * r); };
    const fg = (o, e) => dazu(o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, Math.max(o.w || 12, o.h || 12) / 2 + e);
    if (Z.player && !Z.player.dead) fg(Z.player, 50); if (Z.player2 && !Z.player2.dead) fg(Z.player2, 50);
    for (const a of Z.allies || []) fg(a, 40); for (const e of Z.enemies || []) if (!e.dead) fg(e, 46); for (const q of Z.projs || []) dazu(q.x, q.y, (q.r || 4) + 30);
    c.save();
    for (const q of TT) {
      let x = q.x * mw + (p.p[3] * t * q.z - cam.x * q.z) * 1.0 + Math.sin(t * 0.5 + q.ph) * 10, y = q.y * mh + (p.p[4] * t * q.z - cam.y * q.z) + Math.cos(t * 0.4 + q.ph) * 7;
      x = cam.x + ((x % mw) + mw) % mw - 20; y = cam.y + ((y % mh) + mh) % mh - 20;
      const v = lv.get(Math.floor(x / T), Math.floor(y / T)); if (v !== 0 && v !== 4) continue;
      let weg = false; for (let i = 0; i < nah.length; i += 3) { const dx = x - nah[i], dy = y - nah[i + 1]; if (dx * dx + dy * dy < nah[i + 2]) { weg = true; break; } } if (weg) continue;
      let a = art === "glut" || art === "funken" ? 0.35 + 0.35 * Math.sin(t * 3 + q.ph) : art === "sporen" ? 0.3 + 0.25 * Math.sin(t * 1.3 + q.ph) : 0.3;
      a *= 0.5 + q.z * 0.5; const s = (art === "asche" ? 5 : art === "staub" ? 4 : 5.5) * q.gr * q.z;
      c.globalAlpha = Math.max(0, Math.min(0.55, a)); c.drawImage(spr, x - s / 2, y - s / 2, s, s); k++;
    }
    c.restore(); st.teile = k;
  }
  Z.nachKacheln105 = function (c, cam, t) {
    if (!ferneAktiv() || !Z.level) return;
    const t0 = performance.now(); cam = cam || Z.cam; t = t || G.time || 0;
    try { if (pufferAktiv()) ferne(c, cam, t); schweben(c, cam, t); } catch (e) { st.fehler++; if (st.fehler < 3) console.error("W105 Stimmung", e); }
    st.bilder++; st.ms = st.ms * 0.95 + (performance.now() - t0) * 0.05;
  };

  /* ---------- 3) Vordergrund-Rahmen (Stufe 2, sparsam, nie über Wichtigem) ---------- */
  const RAHMEN = {};
  function rahmenSpr(art) {
    if (RAHMEN[art]) return RAHMEN[art];
    const cv = mkCv(60, 200), g = cv.getContext("2d"), R = rng(art.length * 131 + 7);
    g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineCap = "round";
    if (art === "ketten") { g.lineWidth = 4; for (let y = -4; y < 170; y += 11) { g.beginPath(); g.ellipse(30 + Math.sin(y * 0.02) * 3, y, 4.5, 7, (y / 11) % 2 ? 0 : 0.0, 0, TAU); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.arc(30, 182, 10, 0, Math.PI * 1.2); g.stroke(); }
    else if (art === "seile") { g.lineWidth = 5; g.beginPath(); g.moveTo(26, -4); g.bezierCurveTo(34, 60, 22, 120, 30, 170); g.stroke(); g.beginPath(); g.arc(30, 178, 9, 0, TAU); g.lineWidth = 4; g.stroke(); }
    else if (art === "ranken") { for (let k = 0; k < 3; k++) { g.lineWidth = 3.4 - k; g.beginPath(); g.moveTo(20 + k * 10, -4); let x = 20 + k * 10; for (let y = 0; y < 150 + k * 20; y += 12) { x += (R() - 0.5) * 8; g.lineTo(x, y); if (R() < 0.45) { g.save(); g.translate(x, y); g.rotate(R() * 2 - 1); g.beginPath(); g.ellipse(6, 0, 7, 3, 0, 0, TAU); g.fill(); g.restore(); g.beginPath(); g.moveTo(x, y); } } g.stroke(); } }
    else if (art === "netz") { g.lineWidth = 1.6; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(60 - k * 6, 30 + k * 26); g.stroke(); } for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(q * 10, 0); g.quadraticCurveTo(q * 8, q * 12, 0, q * 30); g.stroke(); } }
    else if (art === "fahnen") { g.fillRect(26, -4, 5, 120); g.beginPath(); g.moveTo(31, 6); g.lineTo(58, 12); g.lineTo(52, 40); g.lineTo(58, 70); g.lineTo(31, 64); g.fill(); }
    const k = mkCv(20, 66), kg = k.getContext("2d"); kg.imageSmoothingEnabled = true; kg.drawImage(cv, 0, 0, 20, 66);
    g.clearRect(0, 0, 60, 200); g.imageSmoothingEnabled = true; g.drawImage(k, 0, 0, 60, 200);
    return (RAHMEN[art] = cv);
  }
  function wichtigNahe(x0, y0, x1, y1) {
    /* kleinster Abstand (Welt) eines wichtigen Objekts zum Rechteck */
    let d = 1e9; const chk = (x, y, r) => { const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1), e = Math.sqrt(dx * dx + dy * dy) - (r || 0); if (e < d) d = e; };
    const mitte = (o, r) => chk(o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, r + Math.max(o.w || 0, o.h || 0) / 2); /* Figuren: x/y = linke obere Ecke */
    const P = Z.player; if (P && !P.dead) mitte(P, 4);
    if (Z.player2 && !Z.player2.dead) mitte(Z.player2, 4);
    for (const a of Z.allies || []) mitte(a, 2);
    for (const e of Z.enemies || []) if (!e.dead) mitte(e, 4);
    for (const q of Z.projs || []) chk(q.x, q.y, (q.r || 4) + 4); /* Geschosse: x/y = Mitte */
    for (const q of Z.hazards || []) if (q.w || q.h) mitte(q, 4); else chk(q.x, q.y, (q.r || 8) + 4);
    return d;
  }
  function rahmen(c, cam) {
    const p = profil(Z.level); if (!p || !p.f || stufe() < 2 || off("s105rahmen")) return;
    const spr = rahmenSpr(p.f), step = 1300, par = 1.3, w = 60, h = Math.min(cam.h * 0.42, 200);
    const sw = w * h / 200, rand = Math.max(70, cam.w * 0.16);
    let n = 0, aus = 0; const liste = [];
    c.save();
    for (let i = Math.floor((cam.x * par - 400) / step); i * step < cam.x * par + cam.w + 400; i++) {
      const h1 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      const sx = i * step + h1 * 500 - cam.x * par; /* Bildschirm-Abstand vom linken Rand (Welt-Maß) */
      const mitte = sx + sw / 2; if (mitte < -sw || mitte > cam.w + sw) continue;
      const randAbst = Math.min(mitte, cam.w - mitte); if (randAbst > rand) continue; /* nur Randstreifen */
      let a = 0.62 * Math.max(0, Math.min(1, 1 - (randAbst - rand * 0.45) / (rand * 0.55)));
      const wx = cam.x + sx, wy = cam.y - 6, d = wichtigNahe(wx - 4, wy, wx + sw + 4, wy + h);
      a *= Math.max(0, Math.min(1, (d - 30) / 70));
      if (a < 0.02) { aus++; continue; }
      c.globalAlpha = a; c.drawImage(spr, wx, wy, sw, h); n++; liste.push([wx, wy, wx + sw, wy + h, +a.toFixed(3), +d.toFixed(1)]);
    }
    c.restore(); st.rahmen = n; st.rahmenAus = aus; st.liste = liste;
  }
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function") return setTimeout(anbringen, 50);
    Z.haken.vor("drawAfterLight", "stimmung105", function (a) {
      if (!an()) return;
      try { rahmen(a[0], a[1] || Z.cam); } catch (e) { st.fehler++; if (st.fehler < 3) console.error("W105 Rahmen", e); }
    });
    if (typeof Z.dirtyTiles === "function") Z.haken.nach("dirtyTiles", "stimmung105", function () { kachelVer++; });
  }
  if (document.readyState === "complete") setTimeout(anbringen, 0); else addEventListener("load", () => setTimeout(anbringen, 0));

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function neuMalen() { if (G.chunks) G.chunks.clear(); }
  function setze(v) { Z.settings.stimmung105 = !!v; neuMalen(); }
  function menue() {
    const ui = Z.ui; if (!ui || !ui.graphics) return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-stimmung105]")) return r;
        const ref = m.querySelector("[data-pracht92]"), lab = ref && ref.closest("label");
        const html = '<label class="schalter" title="' + L(["Jedes Gebiet mit eigener Stimmung im Hintergrund: Farbverlauf, ferne Silhouetten, Nebel, Lichtschächte, Schwebeteilchen – alles hinter der Spielfläche. Handheld: nur die statische Ebene", "Each area gets its own mood in the background: colour gradient, distant silhouettes, fog, light shafts, floating motes – all behind the playfield. Handheld: static layer only"]) + '"><input type="checkbox" data-stimmung105="1"' + (an() ? " checked" : "") + "> " +
          L(["Gebiets-Atmosphäre (Ferne, Nebel, Lichtschächte)", "Area atmosphere (distance, fog, light shafts)"]) + "</label>";
        if (lab) lab.insertAdjacentHTML("afterend", html); else { const e = m.querySelector(".einst"); if (e) e.insertAdjacentHTML("beforeend", html); }
        const cb = m.querySelector("[data-stimmung105]");
        if (cb) cb.onchange = () => { setze(cb.checked); Z.saveSettings && Z.saveSettings(); };
      } catch (e) { console.error("stimmung105", e); }
      return r;
    };
  }
  menue();

  /* ---------- Prüfhilfen ---------- */
  function messen(n) {
    const cv = document.getElementById("cv"), c = cv.getContext("2d"), S = G.scale || 1, cam = Z.cam;
    c.save(); c.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S); c.getImageData(0, 0, 1, 1);
    const t = performance.now(); for (let i = 0; i < n; i++) { Z.nachKacheln105(c, cam, G.time + i * 0.016); rahmen(c, cam); c.getImageData(0, 0, 1, 1); }
    const t1 = performance.now(); for (let i = 0; i < n; i++) c.getImageData(0, 0, 1, 1);
    const ms = Math.max(0, (t1 - t) - (performance.now() - t1)) / n; c.restore();
    return { ms: +ms.toFixed(3), stufe: stufe(), ferne: ferneAktiv() };
  }
  /* Helligkeitsabstand: mittlere Luma der Figuren (Spieler, Gegner) und Geschosse gegen einen Ring Hintergrund darum */
  function abstand() {
    const cv = document.getElementById("cv"), cam = Z.cam; if (!cv || !cam) return null;
    const c = cv.getContext("2d"), W = cv.width, H = cv.height, S = G.scale, img = c.getImageData(0, 0, W, H).data;
    const L709 = i => 0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2];
    /* mittlere Abweichung der Figur-Bildpunkte vom Hintergrundmittel (helle UND dunkle Teile zählen) */
    const abw = (wx0, wy0, wx1, wy1, m) => { const sx0 = Math.max(0, Math.round((wx0 - cam.x) * S)), sy0 = Math.max(0, Math.round((wy0 - cam.y) * S)), sx1 = Math.min(W, Math.round((wx1 - cam.x) * S)), sy1 = Math.min(H, Math.round((wy1 - cam.y) * S));
      let s = 0, n = 0; for (let y = sy0; y < sy1; y += 2) for (let x = sx0; x < sx1; x += 2) { s += Math.abs(L709((y * W + x) * 4) - m); n++; } return n ? s / n : null; };
    const lum = (wx0, wy0, wx1, wy1) => { const sx0 = Math.max(0, Math.round((wx0 - cam.x) * S)), sy0 = Math.max(0, Math.round((wy0 - cam.y) * S)), sx1 = Math.min(W, Math.round((wx1 - cam.x) * S)), sy1 = Math.min(H, Math.round((wy1 - cam.y) * S));
      let s = 0, n = 0; for (let y = sy0; y < sy1; y += 2) for (let x = sx0; x < sx1; x += 2) { const i = (y * W + x) * 4; s += 0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2]; n++; } return n ? [s, n] : null; };
    const probe = (x, y, rw, rh) => {
      const innen = lum(x - rw, y - rh, x + rw, y + rh); if (!innen) return null; /* Figur-Kasten gegen den Ring darum (Hintergrund) */
      const gross = lum(x - rw * 3, y - rh * 2.2, x + rw * 3, y + rh * 2.2); if (!gross) return null;
      const ring = (gross[0] - innen[0]) / Math.max(1, gross[1] - innen[1]); return abw(x - rw, y - rh, x + rw, y + rh, ring);
    };
    const fig = [], ges = [], P = Z.player;
    if (P) { const v = probe(P.x + P.w / 2, P.y + P.h / 2, P.w / 2, P.h / 2); if (v != null) fig.push(v); }
    for (const e of Z.enemies || []) { const ex = e.x + (e.w || 0) / 2, ey = e.y + (e.h || 0) / 2; if (!e.dead && ex > cam.x + 20 && ex < cam.x + cam.w - 20 && ey > cam.y + 20 && ey < cam.y + cam.h - 20) { const v = probe(ex, ey, Math.max(5, (e.w || 14) / 2), Math.max(6, (e.h || 20) / 2)); if (v != null) fig.push(v); } }
    for (const q of Z.projs || []) if (q.x > cam.x + 10 && q.x < cam.x + cam.w - 10 && q.y > cam.y + 10 && q.y < cam.y + cam.h - 10) { const v = probe(q.x, q.y, 3, 3); if (v != null) ges.push(v); }
    const mit = a => a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : null;
    return { figuren: mit(fig), nFig: fig.length, geschosse: mit(ges), nGes: ges.length };
  }
  Z.stimmung105 = {
    an, setze, profil: () => { const p = profil(); return p ? JSON.parse(JSON.stringify(p)) : null; }, messen, abstand, neuMalen, ferneAktiv, pufferAktiv,
    alle: () => JSON.parse(JSON.stringify({ P: P, A: A })), liste: () => (st.liste || []).slice(),
    stand: () => ({ an: an(), stufe: stufe(), ferne: ferneAktiv(), chunks: st.chunks, bilder: st.bilder, ms: +st.ms.toFixed(3), rahmen: st.rahmen, rahmenAus: st.rahmenAus, teile: st.teile, fehler: st.fehler, kachelVer, maske: !!MASKE, maskeNeu: st.maskeNeu || 0, maskeZu: st.maskeZu || 0, loecher: st.loecher || 0 }),
    _rahmen: rahmen, _wichtigNahe: wichtigNahe
  };
})();
