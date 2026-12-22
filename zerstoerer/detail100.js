/* Glut und Asche · W100 Detail: Gegner mit Details – Augen, nachschwingende Teile, Zerfall zu Glut und Asche, Leerlauf (detail100.js)

   Bestand (nicht doppelt gebaut): figuren.js zeichnet die Gestalten (manche mit eigenem Augenglühen VOR dem Licht – in
   dunklen Gebieten schluckt die Lichtkarte es), W80 Atmen/Umdrehen/Zusammensacken, W97 Wischspur/Ausholen/Zucken/Boss-Auftritt,
   sprite85 Sprite-Zwischenspeicher, gefahr88 Warnzeichen nach dem Licht (bleiben über allem – hier ganz innen angehängt).
   1. Glimmende Augen: Augenpunkte je Gestalt aus einer kleinen Tabelle (Ruhehaltung, lokale Einheiten, vermessen aus den
      Gestalt-Zeichnungen; Gestalten ohne Augen – Würfel, Mimik, Grimlock, Brutsack, Irrlicht – bekommen keine).
      Die Lage wird beim Zeichnen der Gestalt aus der aktuellen Leinwand-Transformation genommen (folgt Neigen, Stauchen,
      Zucken, Tod), dazu das Auf-und-Ab im Lauf und das Ducken beim Ausholen. Gezeichnet NACH dem Licht (verraten die
      Position im Dunkeln), unter allen übrigen Nach-Licht-Schichten (Nebel, Übergänge, Hinweise, gefahr88).
      Ahnungslos matt, wachsam heller, im Angriff am hellsten; blinzeln ab und zu; schlafend, versteckt, verkleidet: keine.
      Farbe je Art (kein Blau). Stufe 0: nur ein Punkt ohne Lichthof.
   2. Nachschwingende Teile: je Gegner eine einfache Feder (waagerecht + senkrecht), angestoßen durch Anfahren/Bremsen,
      Umdrehen, Sprung/Landung, Schlag (W97-Vorschnellen) und Treffer. figuren.js liest sie über Q.sw/Q.swy (W100-Zeilen):
      Goblin-Ohren, Rattenschwanz, Wolfsschwanz und -ohren, Umhangzipfel, Kobold- und Salamander-Schwanz,
      Harpyien- und Drow-Haar, Saum der Schatten, W108: Grindylow-Fangarme, Quasit-Schwanz. Nur Gestalten mit solchen Teilen rechnen die Feder. Schwingt sie sichtbar, wird
      der Gegner kurz direkt gezeichnet (nicht aus dem Sprite-Zwischenspeicher); in Ruhe und bei kleinem Rest liefert sie genau 0 –
      der Speicher bleibt gültig und wird nicht neu gebaut.
      „Bewegung reduzieren“/Wackeln aus: Ausschlag auf ein Drittel, stärker gedämpft. Stufe 0: keine.
   3. Tod: kurzes Aufglühen (die Gestalt noch einmal in Glutfarbe darüber, 0,35 s; Bosse 0,9 s und heller), danach zerbröselt
      der Körper in Glutfunken und Asche, die nach oben treiben (Bosse: dichter, länger, Glutsäule). Teilchen eigene, kleine
      Liste: Asche UNTER Beute, Geschossen, Gegnern und Warnzeichen (mit den Welt-Requisiten), Glutfunken nach dem
      Licht (glimmen im Dunkeln, decken nichts zu; gefahr88 zeichnet darüber). Stufe 0: keine Teilchen.
   4. Leerlauf: leichte Gewichtsverlagerung mit eigenem Takt je Art und je Gegner (keine Gleichtakt-Reihen) und gelegentliche
      Gesten je Art – umsehen (schmale Drehpose, Augen wandern nach hinten), Waffe zurechtrücken (Schulterzucken), schnüffeln
      (Tiere), schweben (Flieger). Klein gehalten, ohne Glühen – nie zu verwechseln mit Ausholen. Stufe 0: aus (wie W80).
   Nur Zeichnen: keine Spielwerte, Zeiten oder Trefferzonen. Kein Math.random in der Spiel-Folge (eigener Zufall).
   W100b: Augen (Punkt + Lichthof) und Glutfunken als vorgezeichnete Bildchen in Bildschirmauflösung (einmal je Farbe und
   Größe, ½-Pixel-Stufen, höchstens 400), danach nur drawImage 1:1 auf ganze Pixel – kein Verlauf, kein Mischmodus-Wechsel
   je Bild. Eigene Zeit getrennt gemessen: Z.detail100.stand().msJeBild (Gegner-Teil, Welt-Teil, Nach-Licht-Teil).
   Abschalten: Grafik & Leistung → „Gegner-Details“ (Z.settings.detail100); folgt „Lebendige Figuren-Animation“ (regung80).
   Prüfhilfe: Z.detail100.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.detail100) return;
  const PI = Math.PI, TAU = PI * 2, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.detail100 !== "boolean") Z.settings.detail100 = true;
  const an = () => !Z.settings || (Z.settings.detail100 !== false && Z.settings.regung80 !== false);
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const ruhig = () => !!(mq && mq.matches) || !!(Z.settings && Z.settings.shake === 0);
  const low = () => !!(Z.gq && (Z.gq.lean || Z.gq.level === 0));
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k;
  const stat = { augen: 0, augenBild: 0, schwing: 0, direkt: 0, zerfall: 0, teilchen: 0, gesten: 0, f: 0, bilder: 0, msLicht: 0, msGegner: 0, msWelt: 0 }; /* W100b: eigene Zeit je Abschnitt */
  /* eigener Zufall (die Spiel-Zufallsfolge bleibt unberührt) */
  let seed = 0x2f6b1d;
  const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };

  /* ---------- 1. Augen-Tabelle: Gestalt → [Farbe, [x, y], [x, y]?] (lokal, Füße bei 0, Blick +x, Ruhehaltung) ---------- */
  const EY = {
    goblin: ["#ffd23a", [3.8, -15.9]], schildgoblin: ["#ffd23a", [3.2, -16.7]], drummer: ["#ffd23a", [3.8, -16.3]],
    kobold: ["#ffc23a", [2.5, -14]], wolf: ["#ffd84a", [9.9, -11.9]], wolfrider: ["#ffd84a", [9.9, -11.9], [1.8, -21.5]],
    rat: ["#ff4a3a", [6.4, -5]], human: ["#ffb060", [3.45, -22.05]], blob: ["#ffc04a", [2.4, -5.4], [-0.2, -5.4]],
    skel: ["#c8ff8a", [2.55, -22.05], [0.3, -22.1]], zombie: ["#e0f070", [6.3, -20.7]], bloat: ["#e0f070", [4.3, -21]],
    armor: ["#ff9a3a", [3.1, -28.9]], stirge: ["#ff4a3a", [3, -6.8]], harpy: ["#ff5a3a", [2.9, -14.8]],
    mane: ["#ff8a5a", [4, -11.9], [1.85, -11.95]], kuotoa: ["#e8f08a", [4.2, -22.2]], ray: ["#ff8a4a", [7, -6]],
    crab: ["#ffb04a", [2.6, -12.6], [5, -12.6]], spider: ["#ff3a3a", [3.8, -7.8], [4.9, -7.8]],
    ettercap: ["#ff3a3a", [3.6, -22.4], [4.8, -22.4]], wraith: ["#ff8ae8", [3.25, -22.85], [0.7, -22.85]],
    duergar: ["#ff5a2a", [3.3, -18.7]], blight: ["#ff4a2a", [2.05, -17.6]], kenku: ["#ffd86a", [2.6, -21.2]],
    ghoul: ["#d8ff6a", [6.4, -19.1]], bellghost: ["#ffe8b0", [0.2, -21.4], [2, -21.4]], myconid: ["#e8ff9a", [0.8, -12], [2.2, -12]],
    drider: ["#ff5a6a", [3.75, -23.45]], rustmonster: ["#ffb04a", [7.8, -8.2]], quasit: ["#ff8a3a", [2.8, -11.4]],
    gargoyle: ["#ff8a3a", [4.2, -20.2]], grindylow: ["#e0f07a", [3.4, -14.4]], firebat: ["#ffe8a0", [1.2, -4.6]],
    salamander: ["#ffd04a", [4, -18.2]], slug: ["#e8f0a0", [8, -12], [10, -11.33]], mephit: ["#fff0b0", [2, -13]],
    w49alch: ["#ff8a3a", [2.9, -18.9]],
    /* Bosse (nur die mit klar sitzendem Kopf; die übrigen leuchten ohnehin) */
    bugbear: ["#ffd23a", [6, -29.05]], vulture: ["#ff4a3a", [8.25, -26.75]], dragon: ["#ffd84a", [19.9, -20.2]], giant: ["#ffb060", [5.3, -33.3]]
  };
  /* W108: Bosse, deren Gestalt anders aussieht als die gleichnamige Grundgestalt oder die noch keine Augen hatten
     (vermessen aus den Gestalt-Zeichnungen, Ruhehaltung; gilt nur für d.boss). Die Erzpriesterin (kuotoa) und Glasstab
     (human) sitzen schon richtig. Demogorgon bewusst ohne: demogorgon.js zeichnet ihn in der Arena selbst (nicht über diese
     Gestalt) und lässt seine Augen schon im eigenen Leuchtdurchgang nach dem Licht glühen. */
  const EYB = {
    spider: ["#ff3a3a", [4.74, -8.2], [3.69, -9.16], [2.23, -9.37]], /* Weberin: Augenkranz über dem Kopfbruststück */
    wasp: ["#ff4a3a", [8.6, -9]], /* Chasme: Facettenauge */
    druidin: ["#c8f06a", [2.85, -21.35]], /* Ilvara */
    golem: ["#ffb040", [1.9, -27.65], [3.6, -27.65]], /* Schmiedewächter: Visierschlitz */
    w49buppido: ["#ffe86a", [3.46, -19.76], [0.55, -19.9]] /* Buppido: große Glotzaugen */
  };
  /* Arten mit eigener Farbe */
  const EYDEF = { magmaHund: "#ff9a3a", glutling: "#ffb040", glutlingKlein: "#ffb040", leichenskelett: "#e8ff9a" };
  /* Gestalten, die erst „wach“ Augen zeigen */
  const NURWACH = { gargoyle: 1 };
  /* Art-Gruppen für Leerlauf-Gesten */
  const TIER = { wolf: 1, rat: 1, spider: 1, crab: 1, rustmonster: 1, slug: 1, salamander: 1, ray: 1, wolfrider: 1 };
  const SCHWEB = { stirge: 1, wraith: 1, bellghost: 1, wisp: 1, firebat: 1, mephit: 1, harpy: 1, ray: 1, sac: 1 };
  const STARR = { cube: 1, mimic: 1, sac: 1, golem: 1, armor: 1, dummy: 1, blob: 1 };
  /* Takt je Art (stabil aus dem Namen) */
  const TAKT = new Map();
  function takt(sh) { let r = TAKT.get(sh); if (r) return r; let h = 7; for (let i = 0; i < sh.length; i++) h = (h * 31 + sh.charCodeAt(i)) >>> 0; r = { f: 0.55 + (h % 97) / 97 * 0.6, g: 3.5 + ((h >>> 7) % 89) / 89 * 4 }; TAKT.set(sh, r); return r; }

  /* ---------- Zustand je Gegner ---------- */
  const ES = new WeakMap();
  function st(e) {
    let s = ES.get(e);
    if (!s) {
      s = { lt: null, vx: e.vx || 0, vy: e.vy || 0, face: e.face || 1, x: 0, v: 0, y: 0, w: 0, act: "", pf: e.flash || 0, aktiv: false,
        ph: rnd() * TAU, blink: 1 + rnd() * 4, bl: 0, gt: 1.5 + rnd() * 5, ga: null, gu: 0, tot: -1, tod: null, auge: 0 };
      ES.set(e, s);
    }
    return s;
  }
  /* ---------- 2. Feder je Gegner ---------- */
  function feder(e, d, s, dt) {
    if (dt <= 0) return;
    /* am Boden zählt die Fallgeschwindigkeit nicht (Schwerkraft-Zittern je Takt), nur Absprung und Landung */
    const boden = e.onGround !== false && !d.fly;
    const f = e.face || 1, vx = e.frozenT > 0 ? 0 : e.vx || 0, vy = e.frozenT > 0 || boden ? 0 : e.vy || 0;
    let dvx = cl((vx - s.vx) * f, -420, 420), dvy = cl(vy - s.vy, -500, 500);
    if (Math.abs(dvx) < 8) dvx = 0; if (Math.abs(dvy) < 12) dvy = 0;
    if (dvx) s.vx = vx; if (dvy || boden) s.vy = vy;
    if (f !== s.face) { s.v += 5.5; s.face = f; }
    s.v -= dvx * 0.04; s.w -= dvy * 0.011;
    const a = e.act, ph = a ? a.phase : "";
    if (ph !== s.act) { if (ph === "act") { s.v -= 3.6; s.w += 1.2; } else if (ph === "pre") s.v += 1.2; s.act = ph; }
    if ((e.flash || 0) > s.pf + 0.01) { s.v += 4; s.w -= 2; }
    s.pf = e.flash || 0;
    const sanft = ruhig(), K = 110, D = sanft ? 16 : 8.5;
    s.v += (-K * s.x - D * s.v) * dt; s.x += s.v * dt;
    s.w += (-K * 1.2 * s.y - D * s.w) * dt; s.y += s.w * dt;
    s.x = cl(s.x, -1, 1); s.y = cl(s.y, -1, 1);
    const ruhe = Math.abs(s.x) < 0.03 && Math.abs(s.v) < 0.35 && Math.abs(s.y) < 0.03 && Math.abs(s.w) < 0.35;
    if (ruhe) { s.x = s.v = s.y = s.w = 0; }
    s.aktiv = !ruhe;
  }
  const NULL2 = [0, 0];
  /* nur Gestalten, deren Zeichnung Q.sw/Q.swy liest, schwingen (alle anderen bleiben im Sprite-Zwischenspeicher) */
  const TEILE = { goblin: 1, rat: 1, wolf: 1, wolfrider: 1, kobold: 1, salamander: 1, harpy: 1, wraith: 1, grindylow: 1, quasit: 1 }; /* W108: Grindylow-Fangarme, Quasit-Schwanz */
  const TM = new WeakMap();
  function hatTeile(d) {
    let r = TM.get(d); if (r != null) return r;
    const sh = d.shape;
    r = !!TEILE[sh] || (sh === "human" && !!(d.hood || d.c === "#9a2424" || d.hat || (d.hair && d.skin === "#4a3e5e")));
    TM.set(d, r); return r;
  }
  const sichtbar = s => Math.abs(s.x) > 0.06 || Math.abs(s.y) > 0.06;
  /* figuren.js (W100-Zeile nach setQ): Ausschlag für die Gestalt; 0 auf Stufe 0, aus, in Ruhe */
  function schwing(e) {
    if (!an() || low() || !e || e.dead || !e.def || !hatTeile(e.def)) return NULL2;
    const s = ES.get(e); if (!s || !s.aktiv || !sichtbar(s)) return NULL2;
    const k = ruhig() ? 0.33 : 1;
    return [s.x * k, s.y * k];
  }

  /* ---------- 4. Leerlauf: Gewichtsverlagerung und Gesten (Ganzkörper, außerhalb der Gestalt) ---------- */
  function leerlauf(e, d, s, dt, time) {
    const sh = d.shape || "human";
    if (d.boss || STARR[sh] || e.dead || e.act || e.frozenT > 0 || e.sleep || e.hidden > 0 || e.disguise || ruhig()) { s.ga = null; s.auge = 0; return null; }
    const ruhend = Math.abs(e.vx || 0) < 15 && (e.onGround !== false || d.fly);
    if (!ruhend || (e.flash || 0) > 0 || e.kbT > 0 || (e.alertT || 0) > 0 || (e.st && e.st.stun > 0)) { s.ga = null; s.auge = 0; return null; }
    const T = takt(sh), sch = !!(SCHWEB[sh] || d.fly);
    let rot = 0, sx = 1, sy = 1, ox = 0, oy = 0;
    /* Gewichtsverlagerung: eigener Takt je Art, eigene Phase je Gegner */
    const w = Math.sin(time * T.f + s.ph);
    if (sch) oy += Math.sin(time * T.f * 1.7 + s.ph) * 0.9;
    else rot += w * 0.018;
    /* Gesten */
    s.gt -= dt;
    if (!s.ga && s.gt <= 0) {
      const arten = TIER[sh] ? ["schnueffeln", "umsehen"] : sch ? ["schweben", "umsehen"] : ["umsehen", "ruecken", "ruecken"];
      s.ga = arten[(rnd() * arten.length) | 0]; s.gu = 0; stat.gesten++;
      s.gt = T.g * (e.aware ? 1.6 : 1) * (0.7 + rnd() * 0.8);
    }
    if (s.ga) {
      const u = s.gu, f = e.face || 1;
      if (s.ga === "umsehen") { /* zweimal kurz über die Schulter: schmale Drehpose, Augen nach hinten */
        const D = 1.1; if (u > D) s.ga = null; else { const q = u < 0.15 ? u / 0.15 : u > D - 0.15 ? (D - u) / 0.15 : 1; sx *= 1 - 0.1 * q; s.auge = -q; }
      } else if (s.ga === "ruecken") { /* Waffe zurechtrücken: Schulterzucken mit Nachfedern */
        const D = 0.55; if (u > D) s.ga = null; else { const k = Math.sin(u / D * PI); sy *= 1 + 0.035 * k; sx *= 1 - 0.02 * k; rot += 0.04 * Math.sin(u / D * TAU) * (1 - u / D); }
      } else if (s.ga === "schnueffeln") { /* Nase zum Boden, zweimal */
        const D = 0.9; if (u > D) s.ga = null; else { const k = Math.sin(u / D * PI); rot += 0.07 * k * (0.7 + 0.3 * Math.sin(u * 30)); ox += 0.6 * k; s.auge = 0; }
      } else if (s.ga === "schweben") { /* kurzer Schwebe-Hub */
        const D = 1.0; if (u > D) s.ga = null; else oy -= 2 * Math.sin(u / D * PI);
      }
      s.gu += dt;
      if (!s.ga) s.auge = 0;
      void f;
    }
    return [rot, sx, sy, ox, oy];
  }

  /* ---------- 1. Augen: Lage beim Zeichnen merken, nach dem Licht zeichnen ---------- */
  const AUGEN = []; let augenFrame = -1;
  function frame() { return Z.gfx ? Z.gfx.frame : 0; }
  function augenMerken(c, e, d, s, alpha, time) {
    const sh = d.shape, E = (d.boss && EYB[sh]) || EY[sh]; if (!E) return; /* W108: Boss-Augen */
    if (e.sleep || e.disguise || e.hidden > 0 || (NURWACH[sh] && !e.revealed)) return;
    const fr = frame(); if (fr !== augenFrame) { AUGEN.length = 0; augenFrame = fr; }
    /* Helligkeit: ahnungslos matt, wachsam heller, Angriff am hellsten; Tod: aufflackern, erlöschen */
    let I = e.aware ? 0.8 : 0.5;
    const a = e.act; if (a && (a.phase === "pre" || a.phase === "act")) I = 1;
    if (d.boss) I = Math.max(I, 0.85);
    if (e.dead) { const t = s.tot >= 0 ? Math.max(0, time - s.tot) : e.deadT || 0; I = t < 0.06 ? 1.2 : Math.max(0, 1 - (t - 0.06) / 0.3); if (I <= 0) return; }
    else {
      s.blink -= s.dt || 0;
      if (s.blink <= 0) { s.bl = 0.13; s.blink = 2.5 + rnd() * 4.5; }
      if (s.bl > 0) { s.bl -= s.dt || 0; return; }
    }
    if (e.spawnT > 0) I *= 1 - e.spawnT / 0.4;
    I *= alpha;
    if (I <= 0.02) return;
    const m = c.getTransform(), sc = Math.hypot(m.a, m.b);
    /* Auf-und-Ab im Lauf, Ducken beim Ausholen, Blick beim Umsehen */
    const mv = Math.abs(e.vx || 0) > 15 && e.onGround && !e.dead;
    const ph = (e.anim || 0) * (Math.abs(e.vx || 0) / 18 + 2);
    let dy = mv ? -Math.abs(Math.sin(ph)) * 1.1 : 0;
    if (a && a.phase === "pre" && a.a) { const p = cl(a.t / Math.max(0.01, a.a.pre || 0.3), 0, 1); dy += (1 - (1 - p) * (1 - p)) * 1.2; }
    const dx = (s.auge || 0) * 1.4;
    const col = EYDEF[d.id] || (sh === "human" && d.skin === "#4a3e5e" ? "#ff6a7a" : E[0]);
    const scA = Math.min(sc, ((Z.gfx && Z.gfx.scale) || sc) * 1.8); /* W108: riesig skalierte Gestalten (Weberin ×3,1) – Augen nicht klotzig */
    for (let i = 1; i < E.length; i++) {
      const p = E[i], x = p[0] + dx, y = p[1] + dy;
      AUGEN.push(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, scA, I * (i > 1 ? 0.8 : 1), col);
    }
    stat.augen++;
  }
  /* W100b: vorgezeichnete Bildchen in Bildschirmauflösung (einmal je Farbe + Größe, danach nur drawImage 1:1, ohne
     Verläufe und ohne Mischmodus-Wechsel je Bild – im Software-Renderer ohne Grafikkarte waren Lichthöfe sonst teuer) */
  const BILD = new Map(); let bildN = 0;
  function bildchen(col, rPx, hof, hell) {
    const rb = Math.max(1, Math.round(rPx * 2) / 2), key = col + "|" + rb + "|" + (hof ? 1 : 0) + (hell ? 1 : 0);
    let g = BILD.get(key); if (g) return g;
    if (bildN > 400) { BILD.clear(); bildN = 0; } /* Obergrenze (Größenwechsel, Zoom) */
    const R = hof ? Math.ceil(rb * 7.6) : Math.ceil(rb) + 1, cv = document.createElement("canvas"); cv.width = cv.height = R * 2;
    const x = cv.getContext("2d"), n = parseInt(col.slice(1), 16), r = n >> 16 & 255, gg = n >> 8 & 255, b = n & 255, rgb = r + "," + gg + "," + b;
    if (hof) { const gr = x.createRadialGradient(R, R, 0, R, R, R); gr.addColorStop(0, "rgba(" + rgb + ",.55)"); gr.addColorStop(0.35, "rgba(" + rgb + ",.25)"); gr.addColorStop(1, "rgba(" + rgb + ",0)"); x.fillStyle = gr; x.fillRect(0, 0, R * 2, R * 2); }
    x.fillStyle = col; x.fillRect(R - rb, R - rb, rb * 2, rb * 2);
    if (hell) { x.fillStyle = "#fff6e0"; x.fillRect(R - rb * 0.5, R - rb * 0.5, rb, rb); }
    g = { cv, R }; BILD.set(key, g); bildN++; return g;
  }
  function augenZeichnen(c) {
    if (augenFrame !== frame() || !AUGEN.length) { if (pruef.an) pruef.augen = []; return; }
    const lo = low();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const W = c.canvas.width, H = c.canvas.height;
    for (let i = 0; i < AUGEN.length; i += 5) {
      const X = AUGEN[i], Y = AUGEN[i + 1], sc = AUGEN[i + 2], I = AUGEN[i + 3], col = AUGEN[i + 4];
      if (X < -20 || Y < -20 || X > W + 20 || Y > H + 20) continue;
      const B = bildchen(col, Math.max(1, sc * 0.42), !lo, !lo && I > 0.7);
      c.globalAlpha = Math.min(1, 0.55 + 0.45 * I);
      c.drawImage(B.cv, Math.round(X) - B.R, Math.round(Y) - B.R);
      stat.augenBild++;
    }
    c.restore();
    if (pruef.an) pruef.augen = AUGEN.slice();
    AUGEN.length = 0;
  }
  const pruef = { an: false, augen: [], welt: null };

  /* ---------- 3. Tod: Aufglühen und Zerbröseln ---------- */
  const GLUT = col => col; void GLUT;
  const K1 = () => "#ffd8a0", K2 = () => "#ff7a2a", K3 = () => "#c8401a";
  let STUMM = null, stummVon = null;
  function stummFx(fx) {
    if (STUMM && stummVon === fx) return STUMM;
    const o = {}; if (fx) for (const k in fx) o[k] = typeof fx[k] === "function" ? function () {} : fx[k];
    STUMM = o; stummVon = fx; return o;
  }
  function aufgluehen(c, e, d, s, fn, args) {
    const t = s.tot >= 0 ? Math.max(0, args[2] - s.tot) : e.deadT || 0, D = d.boss ? 0.9 : 0.35; /* eigene Uhr: Gefallene, die W80 nach dem Entfernen weiterzeichnet, behalten ihr deadT */
    if (t > D || low()) return;
    const u = t / D, k = u < 0.25 ? K1 : u < 0.6 ? K2 : K3;
    const a0 = c.globalAlpha;
    c.globalAlpha = a0 * (d.boss ? 0.85 : 0.7) * (1 - u * u);
    const op = c.globalCompositeOperation; c.globalCompositeOperation = "lighter";
    /* zweiter Aufruf der Gestalt: ohne Teilchen und ohne die Spiel-Zufallsfolge zu verbrauchen */
    const mr = Math.random, fx = Z.fx; Math.random = rnd; Z.fx = stummFx(fx);
    try { fn(c, e, d, k, args[0], false, args[1], 0, args[2]); } catch (err) { if (!stat.f++) console.error("W100", err); }
    finally { Math.random = mr; Z.fx = fx; }
    c.globalCompositeOperation = op; c.globalAlpha = a0;
  }
  const TEIL = []; let teilT = null;
  function zerfallStart(e, d) {
    stat.zerfall++;
    if (low()) return;
    const n = d.boss ? 90 : Math.round(cl(e.w * e.h / 8, 14, 40));
    for (let i = 0; i < n; i++) teilchen(e, d, rnd() * (d.boss ? 1.2 : 0.55));
  }
  function teilchen(e, d, verz) {
    const max = Z.gq && Z.gq.level === 1 ? 180 : 420; if (TEIL.length >= max * 8) return;
    const glut = rnd() < (d.boss ? 0.55 : 0.45);
    /* W108: Bosse zerfallen aus Rumpf und Kopf (obere ~70 %) – der Boden, auf den gleich die Beute fällt, bleibt frei */
    const x = e.x + e.w * (0.1 + rnd() * 0.8), y = e.y + e.h * (d.boss ? 0.08 + rnd() * 0.62 : 0.15 + rnd() * 0.8);
    TEIL.push(x, y, (rnd() - 0.5) * 22, -(24 + rnd() * (d.boss ? 60 : 36)), -verz, (glut ? 0.8 : 1.1) + rnd() * (d.boss ? 1.3 : 0.7), glut ? 1 : 0, (glut ? 1.1 : 1) + rnd() * (d.boss ? 1.6 : 1));
    stat.teilchen++;
  }
  /* Asche: Weltkoordinaten, mit den Welt-Requisiten (vor Beute, Geschossen, Gegnern, Spieler, Warnzeichen);
     Glutfunken: dieselbe Liste, nach dem Licht als Bildchen (glimmen im Dunkeln, decken nichts zu – gefahr88 liegt darüber) */
  let weltM = null;
  function teilchenZeichnen(c, time) {
    const dt = teilT == null ? 0 : cl(time - teilT, 0, 0.1); teilT = time;
    if (!TEIL.length) { weltM = null; return; }
    weltM = c.getTransform();
    c.save(); c.globalCompositeOperation = "source-over";
    let j = 0;
    for (let i = 0; i < TEIL.length; i += 8) {
      let x = TEIL[i], y = TEIL[i + 1], vx = TEIL[i + 2], vy = TEIL[i + 3], t = TEIL[i + 4] + dt;
      const life = TEIL[i + 5], gl = TEIL[i + 6], sz = TEIL[i + 7];
      if (t >= life) continue;
      if (t > 0) { vx += Math.sin(t * 5 + i) * 14 * dt; vy -= (gl ? 30 : 12) * dt; vy *= 1 - 0.9 * dt; x += vx * dt; y += vy * dt; }
      TEIL[j] = x; TEIL[j + 1] = y; TEIL[j + 2] = vx; TEIL[j + 3] = vy; TEIL[j + 4] = t; TEIL[j + 5] = life; TEIL[j + 6] = gl; TEIL[j + 7] = sz; j += 8;
      if (t <= 0 || gl) continue;
      const u = t / life, a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      c.globalAlpha = a * 0.6; c.fillStyle = u < 0.35 ? "#9a8a80" : "#5a504c";
      const s = sz * 1.3 * (1 - u * 0.4);
      c.fillRect(x - s / 2, y - s / 2, s, s);
    }
    TEIL.length = j;
    c.restore();
  }
  function glutZeichnen(c) {
    if (!TEIL.length || !weltM) return;
    const lo = Z.gq && Z.gq.level === 1, m = weltM, k = Math.hypot(m.a, m.b);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < TEIL.length; i += 8) {
      if (!TEIL[i + 6]) continue;
      const t = TEIL[i + 4], life = TEIL[i + 5]; if (t <= 0) continue;
      const u = t / life, a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85, s = TEIL[i + 7] * (1 - u * 0.4);
      const col = u < 0.35 ? "#ffd27a" : u < 0.7 ? "#ff8a3a" : "#c8441a";
      const x = m.a * TEIL[i] + m.c * TEIL[i + 1] + m.e, y = m.b * TEIL[i] + m.d * TEIL[i + 1] + m.f;
      const B = bildchen(col, Math.max(0.5, Math.round(s * k * 0.35 * 2) / 2), !lo, false);
      c.globalAlpha = Math.min(1, a * 0.95); c.drawImage(B.cv, Math.round(x) - B.R, Math.round(y) - B.R);
    }
    c.restore();
  }

  /* ---------- Einhängen: drawEnemy (außen: Feder, Leerlauf, Todeserkennung) ---------- */
  Z.haken.aussen("drawEnemy", "w100-detail", function (a, weiter) {
    const c = a[0], e = a[1], time = a[2];
    if (!c || !e || !e.def || typeof time !== "number" || !an() || !c.canvas || c.canvas.id !== "cv") return weiter(a);
    const d = e.def;
    let s, T = null; const t0 = performance.now();
    try {
      s = st(e);
      const dt = s.lt == null ? 0 : cl(time - s.lt, 0, 0.1); s.lt = time; s.dt = dt;
      if (e.dead) { if (s.tot < 0) { s.tot = time; zerfallStart(e, d); } }
      else if (!low()) { if (hatTeile(d)) { feder(e, d, s, dt); if (s.aktiv) stat.schwing++; } T = leerlauf(e, d, s, dt, time); } /* Stufe 0: nur Augen (wie W80: kein Atmen) */
    } catch (err) { if (!stat.f++) console.error("W100", err); T = null; }
    stat.msGegner += performance.now() - t0;
    if (T && (T[0] || T[1] !== 1 || T[2] !== 1 || T[3] || T[4])) {
      const cx = e.x + e.w / 2, fy = e.y + e.h, piv = d.fly ? -e.h * 0.5 : 0;
      c.save(); c.translate(cx + T[3] * (e.face || 1), fy + T[4] + piv); if (T[0]) c.rotate(T[0] * (e.face || 1)); c.scale(T[1], T[2]); c.translate(-cx, -fy - piv);
      try { return weiter(a); } finally { c.restore(); }
    }
    return weiter(a);
  });
  /* figuren.js (W100-Zeile nach dem Zeichnen der Gestalt, in deren Transformation): Augen merken, Aufglühen */
  function nach(c, e, d, k, fn, tA, phase, time, alpha) {
    if (!an() || !c || !c.canvas || c.canvas.id !== "cv") return;
    const t0 = performance.now();
    try {
      const s = ES.get(e); if (!s) return;
      augenMerken(c, e, d, s, alpha == null ? 1 : alpha, time);
      if (e.dead && fn) aufgluehen(c, e, d, s, fn, [tA, phase, time]);
    } catch (err) { if (!stat.f++) console.error("W100", err); }
    finally { stat.msGegner += performance.now() - t0; }
  }
  /* Sprite-Zwischenspeicher: schwingt eine Feder, direkt zeichnen (der Speicher bleibt unberührt) */
  function spriteHaken() {
    const S = Z.sprite85; if (!S || typeof S.ok !== "function") return setTimeout(spriteHaken, 60);
    if (S.ok._w100) return;
    const ok0 = S.ok;
    S.ok = function (e) {
      if (an() && e && !e.dead && e.def && hatTeile(e.def)) { const s = ES.get(e); if (s && s.aktiv && sichtbar(s)) { stat.direkt++; return false; } }
      return ok0.apply(this, arguments);
    };
    S.ok._w100 = true;
  }
  spriteHaken();
  /* Nach dem Licht: ganz innen (nach glanz75/pracht92/gefahr88 angemeldet → unter deren Schichten, vor Nebel/Übergängen) */
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function" || typeof Z.drawWorldProps !== "function") return setTimeout(anbringen, 50);
    Z.haken.vor("drawAfterLight", "w100-augen", function (a) { try { if (an()) { const t0 = performance.now(); glutZeichnen(a[0]); augenZeichnen(a[0]); stat.msLicht += performance.now() - t0; stat.bilder++; } else { AUGEN.length = 0; if (pruef.an) pruef.augen = []; } } catch (err) { if (!stat.f++) console.error("W100", err); } });
    Z.haken.nach("drawWorldProps", "w100-asche", function (r, a) { try { if (pruef.an && a[0] && a[0].getTransform) { const m = a[0].getTransform(); pruef.welt = [m.a, m.b, m.c, m.d, m.e, m.f]; } if (an()) { const t0 = performance.now(); teilchenZeichnen(a[0], typeof a[1] === "number" ? a[1] : (Z.gfx && Z.gfx.time) || 0); stat.msWelt += performance.now() - t0; } else TEIL.length = 0; } catch (err) { if (!stat.f++) console.error("W100", err); TEIL.length = 0; } });
  }
  if (document.readyState === "complete") setTimeout(anbringen, 0); else window.addEventListener("load", () => setTimeout(anbringen, 0));

  /* ---------- Schalter in „Grafik & Leistung“ (unter „Ausdrucksstarke Gegner-Animation“) ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w100]")) return r;
        const w97 = m.querySelector("[data-w97]"), w80 = m.querySelector("[data-w80]"), cap = m.querySelector("[data-cap]");
        const lab = (w97 && w97.closest("label")) || (w80 && w80.closest("label")) || (cap && cap.closest("label")); if (!lab) return r;
        const el = document.createElement("label"); el.className = "schalter";
        el.innerHTML = '<input type="checkbox" data-w100="1"' + (Z.settings.detail100 !== false ? " checked" : "") + "> " + L(["Gegner-Details", "Enemy details"]);
        el.title = L(["Glimmende Augen (verraten Gegner im Dunkeln), nachschwingende Ohren, Schwänze und Umhänge, Zerfall zu Glut und Asche, Atmen und kleine Gesten im Leerlauf. Ändert nur das Bild.",
          "Glowing eyes (give enemies away in the dark), swinging ears, tails and cloaks, crumbling into embers and ash, idle breathing and small gestures. Only changes the picture."]);
        lab.insertAdjacentElement("afterend", el);
        el.querySelector("input").onchange = ev => { Z.settings.detail100 = !!ev.target.checked; Z.saveSettings && Z.saveSettings(); };
      } catch (err) { console.error("W100", err); }
      return r;
    };
  }
  menue();

  Z.detail100 = {
    nach: nach, schwing: schwing,
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), low: low(), teile: TEIL.length / 8, bildchen: bildN,
      msJeBild: stat.bilder ? +((stat.msLicht + stat.msGegner + stat.msWelt) / stat.bilder).toFixed(3) : 0, msLichtJeBild: stat.bilder ? +(stat.msLicht / stat.bilder).toFixed(3) : 0 }, stat),
    feder: e => { const s = ES.get(e); return s ? { x: s.x, y: s.y, aktiv: s.aktiv, geste: s.ga } : null; },
    pruef: pruef, /* Tests: pruef.an = true → pruef.augen = [x, y, Maßstab, Helligkeit, Farbe, …] des letzten Bildes (Leinwand-Pixel), pruef.welt = Welt→Leinwand */
    tabelle: EY, bossTabelle: EYB, /* W108 */
    teilchen: () => TEIL.slice(), /* W108 Prüfhilfe: [x, y, vx, vy, t, Leben, Glut?, Größe, …] */
    reset: () => { for (const k in stat) stat[k] = 0; TEIL.length = 0; }
  };
})();
