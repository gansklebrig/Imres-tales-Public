/* Glut und Asche · Bossgestalten Bestien (bossbestien.js): die Weberin, der Vrock, der Chasme
   Bauweise siehe bossgestalt.js. Füße bei y = 0, Blick nach +x. */
(function () {
  "use strict";
  const Z = window.Z, BG = Z && Z.bossGestalt; if (!BG) return;
  const PI = Math.PI;

  /* Laufbeine, die wirklich stehen: jeder Fuß bleibt in der Welt, bis der Körper zu weit weg ist, dann macht er einen
     Schritt. ruhe = Abstand vom Körper in Blickrichtung; paar = Takt (Beine desselben Takts heben nie zusammen mit dem anderen) */
  function stehbein(B, n, ruhe, paar, o) {
    const S = B.S, L = S.lauf || (S.lauf = {}), wz = B.e.face || 1, soll = B.cx + ruhe * B.gr * wz + (B.e.vx || 0) * 0.12; let b = L[n];
    if (!b || B.S.neu || B.still) b = L[n] = { x: soll, t: 1, von: soll, nach: soll };
    if (b.t < 1) { b.t = Math.min(1, b.t + B.dt / o.dauer); b.x = B.lp(b.von, b.nach + (soll - b.nach) * 0.6, B.eio(b.t)); if (b.t >= 1) { S.takt = 0; if (o.laut && !B.still) o.laut(b.x); } }
    else if (Math.abs(soll - b.x) > o.weite * B.gr && !(S.takt && S.takt !== paar)) { b.t = 0; b.von = b.x; b.nach = soll; S.takt = paar; }
    return [(b.x - B.cx) / B.f / B.gr, b.t < 1 ? -Math.sin(b.t * PI) * o.hub : 0];
  }

  /* =====================================================================================================
     DIE WEBERIN: ein Spinnenleib, höher als ein Haus, aus dem ein bleicher Frauenkörper wächst. Porzellanmaske mit acht
     Augen, die sich senkrecht spaltet; vier Arme ziehen Fäden, die im Dunkel über dem Bild verschwinden.
     ===================================================================================================== */
  const W = { hell: "#6a3a4c", mittel: "#341a28", dunkel: "#180a14", tief: "#0a0408", licht: "rgba(255,110,120,.42)", glut: "rgba(255,40,70,.28)", haut: "#d9c9c2", hautD: "#8a6c70", hautT: "#4a3038", auge: "#ff2438" };
  const Fl = [92, 124]; /* Bein: Schenkel, Schiene */
  function bauWeberin(M, teil) {
    const T = {};
    const borsten = (g, p, n, l, f, sd) => { const R = M.wuerfel(sd); g.strokeStyle = f; g.lineCap = "round"; for (let i = 0; i < n; i++) { const t = i / n, a = p(t), w = a[2] + (R() - 0.5) * 0.7, k = l * (0.5 + R() * 0.8); g.lineWidth = 0.7; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0] + Math.cos(w) * k * 0.6, a[1] + Math.sin(w) * k * 0.6, a[0] + Math.cos(w + 0.3) * k, a[1] + Math.sin(w + 0.3) * k); g.stroke(); } };
    /* Hinterleib: aufgebläht, mit Totenkopfzeichnung und glimmenden Spinndrüsen */
    T.leib = teil(-82, -62, 54, 58, g => {
      borsten(g, t => { const a = -PI * 0.95 + t * PI * 1.2; return [-14 + Math.cos(a) * 60, -4 + Math.sin(a) * 48, a]; }, 60, 12, "#1a0a12", 3);
      M.form(g, [[48, 2], [36, -26], [8, -48], [-28, -50], [-58, -32], [-72, -4], [-62, 26], [-34, 46], [4, 46], [34, 28]], { f: M.verlauf(g, 10, -50, -20, 48, [W.hell, W.mittel, W.dunkel, W.tief]), tief: 2, licht: W.licht, lb: 2.4, glut: W.glut, gb: 2.6, rand: 1.6, muster: () => {
        /* Totenkopf */
        g.fillStyle = "rgba(214,60,80,.5)"; g.fill(M.pfad([[-14, -38], [8, -32], [16, -14], [8, 4], [0, 10], [-4, 24], [-24, 24], [-28, 10], [-38, 2], [-44, -16], [-34, -33]]));
        g.fillStyle = "rgba(10,2,6,.92)"; g.fill(M.pfad([[-4, -18], [6, -16], [8, -6], [0, 0], [-8, -6]])); g.fill(M.pfad([[-26, -18], [-34, -14], [-34, -4], [-26, 0], [-19, -7]])); g.fill(M.pfad([[-13, 0], [-9, 8], [-16, 8]]));
        for (let i = 0; i < 5; i++) { g.fillRect(-22 + i * 4.2, 13, 1.6, 9); }
        M.linie(g, [[-14, -38], [-12, -30], [-16, -22]], 1.2, "rgba(10,2,6,.7)");
        g.strokeStyle = "rgba(6,2,4,.4)"; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(-10 + i * 1.5, 0, 66 - i * 11, 50 - i * 8, 0.1, 0.55 * PI, 1.15 * PI); g.stroke(); }
      } });
      M.horn(g, -66, 10, -78, 16, -80, 26, 9, { f: W.dunkel }); M.horn(g, -60, 22, -70, 30, -68, 40, 9, { f: W.dunkel });
    }, g => { g.globalCompositeOperation = "lighter"; for (const [w, a] of [[1.2, 0.9], [6, 0.18]]) { g.globalAlpha = a; M.riss(g, 40, 6, -2, 40, w, "#ff3a52", 9, w < 2 ? 4 : 0); M.riss(g, 30, -22, -30, -44, w, "#ff3a52", 12, w < 2 ? 3 : 0); M.riss(g, -40, 30, -70, -6, w, "#ff3a52", 15, w < 2 ? 3 : 0); } });
    /* Kopfbruststück mit Kieferklauen */
    T.brust = teil(-42, -36, 54, 48, g => {
      M.horn(g, 32, 8, 46, 16, 40, 40, 13, { f: M.verlauf(g, 30, 8, 42, 40, [W.mittel, "#120609", "#c03a4a"]), licht: "rgba(255,150,150,.5)", rand: 1.2 }); M.horn(g, 24, 12, 34, 22, 26, 42, 11, { f: M.verlauf(g, 24, 12, 28, 42, [W.dunkel, "#0c0406", "#8a2434"]), rand: 1.1 });
      M.form(g, [[-36, -2], [-28, -22], [-4, -30], [22, -26], [40, -10], [42, 6], [28, 20], [0, 26], [-26, 18]], { f: M.verlauf(g, 0, -30, 0, 26, [W.hell, W.mittel, W.dunkel]), tief: 1.3, licht: W.licht, lb: 2, glut: W.glut, gb: 2, rand: 1.5, muster: () => { g.strokeStyle = "rgba(6,2,4,.5)"; g.lineWidth = 1.8; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(-20 + i * 10, 6, -30 + i * 15, 24); g.stroke(); } } });
      borsten(g, t => [-30 + t * 66, -22 - Math.sin(t * PI) * 7, -PI / 2 + (t - 0.5)], 22, 8, "#1a0a12", 6);
    });
    /* Beine: Klingen aus Chitin */
    T.schenkel = teil(-10, -12, Fl[0] + 12, 12, g => { borsten(g, t => [8 + t * (Fl[0] - 14), -6 + t * 1.5, -PI / 2 - 0.4], 16, 7, "#1a0a12", 21); M.form(g, [[-6, 0], [2, -8], [26, -7.6], [Fl[0] - 4, -5], [Fl[0] + 7, 0], [Fl[0] - 4, 5.4], [26, 6.4], [2, 7]], { f: M.verlauf(g, 0, -8, 0, 8, [W.hell, W.mittel, W.tief]), tief: 0.6, licht: W.licht, lb: 1.5, rand: 1.3 }); M.horn(g, Fl[0] - 2, -2, Fl[0] + 6, -8, Fl[0] + 2, -11.5, 6, { f: "#a02a3c" }); });
    T.schiene = teil(-8, -13, Fl[1] + 6, 10, g => {
      for (let i = 0; i < 6; i++) { const x = 20 + i * 15; M.horn(g, x, 2, x + 4, 7, x + 9, 9, 3.4, { f: "#5a1c2a", rand: 0.6 }); }
      M.form(g, [[-5, 0], [2, -7], [22, -5.6], [70, -3.6], [Fl[1] + 2, 0.4, 1], [70, 3], [22, 4.6], [2, 6]], { f: M.verlauf(g, 0, 0, Fl[1], 0, [W.mittel, W.dunkel, "#0c0508", "#7a1c2e"]), tief: 0.45, licht: "rgba(255,120,130,.5)", lb: 1.3, rand: 1.2 }); borsten(g, t => [6 + t * 80, -5 + t * 1.5, -PI / 2 + 0.3], 18, 6, "#1a0a12", 23);
    });
    /* Oberkörper: ausgemergelt, Rippen, Mieder aus Chitin */
    T.torso = teil(-26, -62, 30, 16, g => {
      M.form(g, [[-12, 12], [-15, -4], [-10, -18], [-16, -36], [-14, -50], [-4, -56], [3, -60], [9, -55], [17, -48], [18, -34], [11, -18], [14, -2], [15, 12]], { f: M.verlauf(g, -16, 0, 18, 0, [W.hautT, W.hautD, W.haut, "#b89c98"]), tief: 1, licht: "rgba(255,240,230,.4)", lb: 1.4, rand: 1.2, muster: () => {
        g.strokeStyle = "rgba(60,24,34,.6)"; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-12, -38 + i * 5); g.quadraticCurveTo(4, -33 + i * 5.4, 15, -39 + i * 5); g.stroke(); }
        g.strokeStyle = "rgba(110,16,34,.7)"; g.lineWidth = 0.6; for (const p of [[-10, -50, -4, -30], [10, -52, 6, -34], [12, -20, 4, -6]]) M.riss(g, p[0], p[1], p[2], p[3], 0.9, "rgba(120,16,40,.75)", p[0] + 40, 3);
      } });
      /* Mieder: wächst aus dem Spinnenleib */
      M.form(g, [[-17, 14], [-17, -4], [-11, -16, 1], [-6, -8, 1], [-1, -18, 1], [3, -8, 1], [8, -17, 1], [12, -7, 1], [16, -13], [18, 0], [19, 14]], { f: M.verlauf(g, 0, -18, 0, 14, [W.hell, W.dunkel]), tief: 0.7, licht: W.licht, lb: 1.3, rand: 1.2 });
      /* Schulterdornen */
      for (const [x, y, a, b, l] of [[-14, -50, -24, -56, -25], [-12, -46, -24, -48, -26], [16, -48, 24, -54, 28]]) M.horn(g, x, y, a, b, l, y - 12, 6, { f: W.dunkel, licht: W.licht });
    });
    const arm = (l, a, b, c0) => teil(-5, -6, l + 5, 6, g => M.form(g, [[-3, 0], [2, -a], [l * 0.5, -a * 0.7], [l, -b], [l + 2.5, 0], [l, b], [l * 0.5, a * 0.75], [2, a]], { f: M.verlauf(g, 0, 0, l, 0, c0), tief: 0.35, licht: "rgba(255,236,226,.4)", lb: 0.9, rand: 1 }));
    T.oberarm = arm(34, 4, 2.8, [W.haut, W.hautD]); T.unterarm = arm(36, 3.2, 2, [W.hautD, W.hautT, "#1c0a12"]);
    /* Hand: Nadelfinger */
    T.hand = teil(-4, -12, 30, 12, g => { for (const [w, l] of [[-0.55, 20], [-0.2, 25], [0.12, 26], [0.45, 22]]) { const x = Math.cos(w) * l, y = Math.sin(w) * l; M.horn(g, 1, w * 5, x * 0.55, y * 0.55 - 3, x, y + 2, 3.2, { f: M.verlauf(g, 0, 0, x, y, ["#1c0a12", "#3a1420", "#c8a0a0"]), rand: 0.6 }); } M.form(g, [[-3, -3], [3, -4], [6, 0], [3, 4], [-3, 3]], { f: "#1c0a12", tief: 0.2, rand: 0.8 }); });
    /* Haupt: Schädel mit Fängen (hinter der Maske) und die zwei Hälften der Porzellanmaske */
    T.schlund = teil(-16, -20, 20, 24, g => { M.form(g, [[-12, -10], [-4, -18], [8, -16], [15, -6], [14, 8], [8, 18], [-2, 20], [-10, 10]], { f: M.verlauf(g, 0, -16, 0, 20, ["#3a0a14", "#8a1424", "#1a0408"]), tief: 0.8, rand: 1.2 }); for (const s of [[-2, -10, 6, 13, -1.4], [6, -10, 6, 13, 1.4]]) M.zaehne(g, 2 + s[4] * 1.2, -10, 2 + s[4] * 1.2, 16, 8, 6, s[4] > 0 ? 1 : -1, 0.1, { f: "#f2e6d2", seed: s[4] > 0 ? 4 : 6 }); });
    const maske = li => teil(-16, -24, 20, 24, g => {
      g.save(); g.beginPath(); if (li) g.rect(-20, -30, 23, 60); else g.rect(3, -30, 20, 60); g.clip();
      M.form(g, [[-13, -6], [-10, -17], [0, -22], [11, -18], [16, -7], [14, 6], [8, 17], [3, 21], [-4, 16], [-11, 6]], { f: M.verlauf(g, -14, -20, 16, 20, ["#fff6ec", "#e8d8cc", "#b09490"]), tief: 0.75, schatten: "rgba(60,20,30,.13)", licht: "#ffffff", lb: 1, rand: 1.2, muster: () => {
        M.riss(g, 11, -20, 4, 2, 0.8, "rgba(50,14,22,.85)", 31, 3); M.riss(g, -12, 4, -2, 14, 0.7, "rgba(50,14,22,.7)", 33, 2); /* Sprünge */
        g.fillStyle = "rgba(150,16,36,.8)"; g.fill(M.pfad([[-1, 10], [3, 8.8], [7, 10], [3, 12.4]])); /* gemalter Mund */
        for (const [x, y] of [[-6, -1], [9, -1.6]]) { g.fillStyle = "rgba(120,10,30,.75)"; g.fill(M.pfad([[x - 1, y + 3], [x + 1, y + 3], [x + 0.4, y + 15]])); } /* Tränen */
        g.fillStyle = "#120408"; for (const [x, y, r] of [[-6, -1, 3.3], [9.4, -1.6, 3.1], [-4, -8.6, 2.1], [8, -9, 2], [-2.4, -13.6, 1.4], [6.6, -13.8, 1.3], [-9.6, -6.4, 1.3], [12.6, -6.6, 1.2]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.72, x < 3 ? 0.25 : -0.25, 0, PI * 2); g.fill(); }
      } });
      g.restore(); g.strokeStyle = "#200a10"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(3, -21); g.lineTo(2.4, -10); g.lineTo(3.6, -2); g.lineTo(2.6, 8); g.lineTo(3, 20.6); g.stroke();
    });
    T.maskeL = maske(true); T.maskeR = maske(false);
    /* Krone: Beine einer getöteten Schwester */
    T.krone = teil(-34, -50, 40, 4, g => { for (const [x, y, a, b, u, v, w] of [[-10, -12, -30, -18, -30, -40, 5], [-7, -16, -20, -32, -14, -48, 5], [0, -19, -4, -38, 3, -49, 5.4], [7, -18, 16, -34, 19, -47, 5], [12, -13, 30, -22, 34, -38, 4.6]]) M.horn(g, x, y, a, b, u, v, w, { f: M.verlauf(g, x, y, u, v, [W.mittel, "#120609", "#c03a4a"]), licht: W.licht, rand: 1 }); M.form(g, [[-14, -8], [-8, -19], [3, -23], [13, -19], [17, -9], [10, -15], [2, -17], [-7, -13]], { f: M.verlauf(g, 0, -22, 0, -8, ["#8a3a48", W.dunkel]), tief: 0.4, licht: W.licht, lb: 1, rand: 1 }); });
    return T;
  }
  const AUGEN = [[-6, -1, 3], [9.4, -1.6, 2.8], [-4, -8.6, 1.9], [8, -9, 1.8], [-2.4, -13.6, 1.3], [6.6, -13.8, 1.2], [-9.6, -6.4, 1.2], [12.6, -6.6, 1.1]];
  const BEIN = { boden: 9, kraft: 1, heiss: "#ff3a58", farbe: "#ffb0bc" }, TALON = { boden: 0, farbe: "#ffd0b0" };
  function zeichneWeberin(c, B) {
    const T = B.g.teile, L = B.L, ph = L.ph, k = L.k, m = L.mv, u = B.u, S = B.S;
    const H = { hub: 0, neig: 0, tors: 0, spalt: B.wut ? 0.3 : 0.04, arme: 0, rate: 6, vorn: 0, hl: 0, glut: 0.35 + 0.16 * B.phase + (B.wut ? 0.3 : 0), zitt: 0, kopf: 0, spreiz: 1, ruck: 0 };
    if (/^(stampf|erdbeben|abschuetteln|hit|leap)$/.test(m)) { if (ph === "pre") { H.hub = m === "erdbeben" ? -40 * k : -16; H.vorn = 1; H.neig = -0.2; H.tors = -0.14; H.spalt = 0.5; H.arme = 1; } else if (ph === "act") { H.hub = 20; H.vorn = 0; H.neig = 0.05; H.spalt = 1; H.arme = -0.5; H.rate = 26; } }
    else if (/^(strahl)$/.test(m)) { if (ph === "pre") { H.tors = -0.3; H.spalt = 0.3 + 0.7 * k; H.arme = 0.6; H.glut = 1; H.zitt = k; } else if (ph === "act") { H.tors = 0.3; H.spalt = 1.1; H.arme = 0.2; H.glut = 1.4; H.zitt = 1; H.rate = 16; } }
    else if (/^(brut|summon)$/.test(m)) { H.hl = ph === "post" ? 0 : 1; H.hub = -8; H.zitt = ph === "post" ? 0 : 1.2; H.spalt = 0.6; H.glut = 1.1; }
    else if (/^(marionette|fadenkaefig|fadenschnitt|fadenregen|runenregen|netzfaecher|kokon|felswurf)$/.test(m)) { if (ph === "pre") { H.arme = 1.15; H.tors = -0.16; H.spalt = 0.25; H.hub = -8; H.glut = 0.7; } else if (ph === "act") { H.arme = m === "marionette" ? 0.35 + 0.4 * Math.sin(u * 9) : -0.6; H.tors = 0.22; H.spalt = 0.8; H.rate = 18; H.glut = 1; H.ruck = 1; } }
    if (B.auf < 1) { const a = B.auf, h = B.glatt(a, 0.1, 0.52), r = B.glatt(a, 0.5, 0.62) * (1 - B.glatt(a, 0.95, 1)); H.hub = 58 * (1 - h); H.tors = B.lp(0.9, -0.25, h); H.spreiz = B.lp(0.72, 1, h); H.spalt = r * 1.15; H.arme = r * 1.1; H.glut = r * 1.4; H.zitt = r * 1.6; H.rate = 9; }
    if (B.wandel >= 0) { H.hub = -30; H.spalt = 1.2; H.arme = 1.2; H.tors = -0.35; H.glut = 1.6; H.zitt = 2.2; H.vorn = 1; }
    if (B.betaeubt) { H.hub = 46; H.tors = 0.75; H.spalt = 0.5; H.arme = -1; H.spreiz = 1.16; H.glut = 0.15; H.rate = 5; }
    const tot = B.tot ? B.glatt(B.totT, 0.2, 1.1) : 0; if (B.tot) { H.hub = 62 * tot; H.tors = B.lp(-0.5, 1.15, tot); H.spalt = 1.1 * (1 - tot * 0.5); H.arme = B.lp(1.2, -1, tot); H.glut = Math.max(0, 1.3 - B.totT); H.zitt = B.totT < 0.6 ? 2.4 : 0; H.rate = 10; }
    const w = n => B.folge(n, H[n], H.rate), z = B.ruhig || B.still ? 0 : H.zitt, jit = () => (z ? (Z.R() - 0.5) * z : 0);
    const hub = B.feder("hub", H.hub, H.rate > 20 ? 220 : 70, 12), neig = B.feder("neig", H.neig, 60, 11), tors = B.feder("tors", H.tors, 60, 9), spalt = B.folge("spalt", H.spalt, H.rate * 1.6), arme = B.feder("arme", H.arme, 80, 11), hl = w("hl"), glut = B.folge("glut", H.glut, 6), spz = w("spreiz"), vorn = B.folge("vorn", H.vorn, H.rate * 1.4);
    const bob = Math.sin(u * 1.5) * 1.8 + B.gang * Math.sin(S.weg / 7) * 1.6, KX = 6 + jit(), KY = Math.min(-16, -78 + hub + bob) + jit() - B.treffer * 3;
    const co = Math.cos(neig), si = Math.sin(neig), am = (x, y) => [KX + x * co - y * si, KY + x * si + y * co];
    /* Beine: vier fern (dunkel), vier nah; stehen fest und greifen einzeln nach */
    const R = [[132, 1], [78, 2], [-74, 1], [-138, 2]];
    const beine = fern => { for (let i = 0; i < 4; i++) {
      const n = (fern ? "f" : "n") + i, hx = [26, 12, -10, -24][i], h = am(hx, fern ? -4 : 4), s = R[i][0] < 0 ? -1 : 1; let f = stehbein(B, n, (R[i][0] + (fern ? 12 : 0)) * spz, fern ? 3 - R[i][1] : R[i][1], { weite: 26, hub: 34, dauer: 0.17, laut: x => { if (Z.audio && Z.R() < 0.5) Z.audio.play("claw", { vol: 0.12, rate: 0.6, x, gap: 0.06 }); } });
      if (i === 0) { f = [f[0] + 18 * vorn, f[1] - vorn * (fern ? 74 : 96)]; } /* Vorderbeine drohend erhoben */
      if (tot > 0) f = [B.lp(f[0], h[0] + s * (26 + i * 3), tot), B.lp(f[1], h[1] + 16 - i * 3, tot)]; /* tote Spinnen ziehen die Beine an */
      const q = B.knie(h[0], h[1], f[0], f[1], Fl[0], Fl[1], s > 0 ? -1 : 1); if (i === 0) B.spur("bein" + n, q[2], q[3], 7, BEIN);
      B.glied(c, T.schenkel, Fl[0], h[0], h[1], q[0], q[1], fern); if (s > 0) B.glied(c, T.schiene, Fl[1], q[0], q[1], q[2], q[3], fern); else { c.save(); const dx = q[2] - q[0], dy = q[3] - q[1]; c.translate(q[0], q[1]); c.rotate(Math.atan2(dy, dx)); c.scale(Math.hypot(dx, dy) / Fl[1], -1); B.teil(c, T.schiene, fern); c.restore(); }
    } };
    const TB = am(20, -20), th = -0.02 + tors + neig, tc = Math.cos(th), ts = Math.sin(th), an = (x, y) => [TB[0] + x * tc - y * ts, TB[1] + x * ts + y * tc];
    /* Arme: zwei Paare, Fäden bis über den Bildrand */
    const armPaar = (fern) => { for (let i = 0; i < 2; i++) {
      const s = an(fern ? 8 : -6, i ? -38 : -48), wg = Math.sin(u * 1.7 + i * 2 + (fern ? 1 : 0)), heb = arme - (i ? 0.25 : 0), zx = s[0] + (fern ? 56 : 42) + (i ? -10 : 12) + wg * 5 + (H.ruck ? Math.sin(u * 14 + i) * 3 : 0), zy = s[1] + 14 - heb * 52 + wg * 4 + (i ? 12 : 0) + tot * 30;
      const q = B.knie(s[0], s[1], zx, zy, 34, 36, heb > 0.4 ? 1 : 1); B.glied(c, T.oberarm, 34, s[0], s[1], q[0], q[1], fern); B.glied(c, T.unterarm, 36, q[0], q[1], q[2], q[3], fern); const hw = -0.5 - heb * 0.7 + wg * 0.15; B.an(c, T.hand, q[2], q[3], hw, fern);
      if (!B.tot && !B.still && B.stufe >= 1) { c.save(); const st = c.globalAlpha; c.strokeStyle = "rgba(245,228,232,.5)"; c.lineWidth = 0.55; for (let j = 0; j < 3; j++) { const fw = hw - 0.4 + j * 0.4, fx = q[2] + Math.cos(fw) * 23, fy = q[3] + Math.sin(fw) * 23, sp = 40 * Math.sin(u * 0.8 + j + i * 2); c.globalAlpha = st * (0.35 + 0.35 * Math.abs(heb)); c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + sp * 0.3 + Math.sin(u * 6 + j) * 2 * (1 + (H.ruck || 0) * 2), fy - 120, fx + sp + (j - 1) * 30, fy - 340); c.stroke(); } c.restore(); }
    } };
    beine(true);
    /* Hinterleib */
    { const a = am(-34, -10), wb = -0.18 + hl * 0.5 + Math.sin(u * 1.3) * 0.02 + tot * -0.2; c.save(); c.translate(a[0], a[1]); c.rotate(neig + wb); c.translate(-38, -8); const at = 1 + 0.02 * Math.sin(u * 2) + (hl > 0.1 ? Math.sin(u * 22) * 0.025 * hl : 0); c.scale(at, at); B.teil(c, T.leib, false, glut * (0.7 + 0.3 * Math.sin(u * 4))); c.restore(); }
    const nurS = B.g.nurSpinne; if (!nurS) armPaar(true);
    c.save(); c.translate(KX, KY); c.rotate(neig); B.teil(c, T.brust, false); c.restore();
    if (nurS) { /* Tochter der Weberin: statt der Frau ein Kopf voller Augen, vor den Beinen */
      beine(false); const a = wachS(B), h = am(44, 2), nick = (B.L.ph === "pre" ? -0.3 : B.L.ph === "act" ? 0.35 : 0.06 * Math.sin(B.u * 2.2)) + Math.random() * (B.L.ph === "pre" && !B.still ? 0.04 : 0);
      const w = B.folge("nick", nick, 12), z = B.folge("zange", B.L.ph === "act" ? 0.7 : B.L.ph === "pre" ? 0.5 : 0.1 + 0.08 * Math.sin(B.u * 6), 16); c.save(); c.translate(h[0], h[1]); c.rotate(w);
      B.an(c, T.zange, 8, 12, 0.2 - z, true); B.teil(c, T.spkopf, false); B.an(c, T.zange, 2, 14, 0.35 + z * 0.6, false);
      B.danach(c, k => { for (const [x, y, r] of [[13, -5, 6.4], [-1, -8, 5.4], [22, 0, 3.8], [6, -17, 3.6], [-9, -15, 3.2], [16, -14, 2.6]]) { Z.draw.glow(k, x, y, r * 2.8, "rgba(255,40,50,.95)", 0.6 * a); k.globalAlpha *= a; k.fillStyle = W.auge; k.beginPath(); k.arc(x, y, r * 0.72, 0, PI * 2); k.fill(); k.fillStyle = "#ffd8c8"; k.beginPath(); k.arc(x + r * 0.2, y - r * 0.26, r * 0.22, 0, PI * 2); k.fill(); if (a > 0) k.globalAlpha /= a; } });
      c.restore(); B.merkKopf(h[0] + 10, h[1]); if (!B.still) { B.licht(h[0], h[1], 80, "#ff5060", 0.35); B.licht(-40, KY, 110, "#c03a5a", 0.25); } return;
    }
    /* Haar: Strähnen aus schwarzer Seide */
    const kp = an(3 + B.treffer * -3, -72), kw = th * 0.55 + B.cl((B.py - kp[1]) / 420, -0.1, 0.3) - B.treffer * 0.3 + Math.sin(u * 0.9) * 0.05;
    { c.save(); c.lineCap = "round"; const n = B.stufe >= 1 ? 13 : 7; for (let i = 0; i < n; i++) { const a = i / (n - 1), x0 = kp[0] - 11 + a * 7, y0 = kp[1] - 14 + a * 20, ll = 46 + 30 * Math.sin(i * 2.7), wv = Math.sin(u * 1.8 - i * 0.6) * 7 - B.v * 0.12; c.strokeStyle = i % 3 ? "#0d0509" : "#3a1622"; c.lineWidth = 3.4 - a * 1.4; c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 - 16, y0 + 4, x0 - 20 + wv * 0.5, y0 + ll * 0.6, x0 - 14 - i * 1.5 + wv, y0 + ll); c.stroke(); } c.restore(); }
    c.save(); c.translate(TB[0], TB[1]); c.rotate(th); B.teil(c, T.torso, false); c.restore();
    /* Haupt */
    c.save(); c.translate(kp[0], kp[1]); c.rotate(kw); if (z) c.translate(jit() * 0.6, jit() * 0.6);
    B.teil(c, T.schlund, false); const sp = Math.max(0, spalt);
    if (sp > 0.25) B.danach(c, g => Z.draw.glow(g, 2, 4, 10 + 14 * sp, "rgba(255,40,70,.9)", 0.5 * Math.min(1, sp)));
    c.save(); c.translate(-1, -20); c.rotate(sp * 0.36); c.translate(1 - sp * 3.4, 20); B.teil(c, T.maskeL, false); augen(c, B, AUGEN.filter(a => a[0] < 3), kp); c.restore();
    c.save(); c.translate(6, -20); c.rotate(-sp * 0.36); c.translate(-6 + sp * 3.4, 20); B.teil(c, T.maskeR, false); augen(c, B, AUGEN.filter(a => a[0] >= 3), kp); c.restore();
    B.teil(c, T.krone, false); c.restore(); B.merkKopf(kp[0] + 3, kp[1] - 4);
    beine(false); armPaar(false);
    if (B.still) return;
    B.licht(kp[0], kp[1], 90, "#ff3a52", 0.3 + 0.35 * Math.min(1, glut)); B.licht(-40, KY, 110, "#c03a5a", 0.22 + 0.2 * Math.min(1, glut));
    if (B.stufe >= 1 && !(B.tot && B.totT > 1.4)) { B.funke(5, (Z.R() - 0.5) * 220, -150 + Z.R() * 120, { vx: 6, vy: 8, life: 1.8, size: 1.1, col: "#eee0e4", kind: "dot", a: 0.5, g: 4, drag: 0.98 }); B.funke(6 * glut, -50 + (Z.R() - 0.5) * 80, KY + (Z.R() - 0.5) * 50, { vx: 0, vy: -16, life: 1, size: 1.4, col: "#ff4a62", kind: "glow", add: true, g: -14 }); }
  }
  const wachS = B => (B.tot ? Math.max(0, 1 - B.totT * 2) : 1);
  function augen(c, B, liste, kp) {
    const tot = B.tot ? Math.max(0, 1 - B.totT) : 1, dx = B.cl((B.px - kp[0]) / 200, -0.5, 0.5), dy = B.cl((B.py - kp[1]) / 200, -0.4, 0.6);
    B.danach(c, g => { liste.forEach(([x, y, r], i) => { const an = B.auf < 1 ? B.glatt(B.auf, 0.01 + (i * 2 + (x > 3 ? 1 : 0)) * 0.016, 0.03 + (i * 2 + (x > 3 ? 1 : 0)) * 0.016) : 1, zu = Math.sin(B.u * 0.8 + i * 1.7 + x) > 0.99 ? 0.2 : 1, a = tot * an; if (a <= 0) return; Z.draw.glow(g, x, y, r * 3.4, "rgba(255,30,50,.95)", 0.6 * a); g.globalAlpha *= a; g.fillStyle = W.auge; g.beginPath(); g.ellipse(x, y, r * 0.86, r * 0.62 * zu, x < 3 ? 0.25 : -0.25, 0, PI * 2); g.fill(); g.fillStyle = "#ffe4d8"; g.beginPath(); g.arc(x + dx * r * 0.5, y + dy * r * 0.4, r * 0.28 * zu, 0, PI * 2); g.fill(); g.globalAlpha /= a; }); });
  }
  BG.reg("weberin", { bau: bauWeberin, zeichne: zeichneWeberin, hoehe: 176, breite: 280, mitte: 0, wende: 0.3, kopfR: 18, zonen: [[-96, -130, -20, -50], [8, -150, 44, -84]], asche: "#ff6a80", totDauer: 4.2, stimme: 0.9, kopf: { x: 32, y: -168, r: 38 } });

  /* =====================================================================================================
     DER CHASME: eine Fliege von Pferdegröße mit einem schreienden Menschengesicht unter den Facettenaugen, ein armlanger
     Stachelrüssel, tropfender Leib. Die Flügel sind nie still – nur ein Schwirren.
     ===================================================================================================== */
  const Cf = { hell: "#6b6448", mittel: "#37331f", dunkel: "#191710", tief: "#0a0a06", licht: "rgba(230,220,140,.38)", glut: "rgba(190,200,60,.24)", haut: "#b89a84", hautD: "#6a4438" };
  function bauChasme(M, teil) {
    const T = {}, haare = (g, n, fn, l, sd) => { const R = M.wuerfel(sd); g.strokeStyle = "#0e0c08"; g.lineCap = "round"; for (let i = 0; i < n; i++) { const p = fn(i / n), w = p[2] + (R() - 0.5) * 0.8, k = l * (0.5 + R() * 0.9); g.lineWidth = 0.6; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + Math.cos(w) * k * 0.6, p[1] + Math.sin(w) * k * 0.6, p[0] + Math.cos(w + 0.25) * k, p[1] + Math.sin(w + 0.25) * k); g.stroke(); } };
    T.leib = teil(-64, -16, 14, 62, g => { /* hängender Hinterleib, Ursprung = Ansatz */
      M.horn(g, -44, 44, -56, 50, -60, 61, 8, { f: M.verlauf(g, -44, 44, -60, 60, [Cf.dunkel, "#0c0a06", "#c8b060"]), licht: "rgba(255,240,170,.4)" });
      M.form(g, [[6, -6], [-10, -12], [-32, -6], [-48, 10], [-54, 30], [-46, 48], [-30, 50], [-12, 38], [2, 20], [10, 6]], { f: M.verlauf(g, 0, -12, -30, 50, [Cf.hell, Cf.mittel, "#4a4418", Cf.dunkel]), tief: 1.4, licht: Cf.licht, lb: 1.8, glut: Cf.glut, gb: 2, rand: 1.4, muster: () => {
        for (let i = 0; i < 5; i++) { const y = -4 + i * 11; g.strokeStyle = "rgba(8,6,2,.75)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-58 + i * 2, y + 16); g.quadraticCurveTo(-26, y - 6, 14, y + 8); g.stroke(); g.strokeStyle = "rgba(220,210,130,.22)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-58 + i * 2, y + 18); g.quadraticCurveTo(-26, y - 4, 14, y + 10); g.stroke(); }
        for (const [x, y, r] of [[-20, 12, 5], [-34, 26, 6.5], [-16, 28, 4], [-40, 10, 3.6], [-28, 40, 4.4]]) { const v = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 0.4, x, y, r); v.addColorStop(0, "#f0e890"); v.addColorStop(0.5, "#a09a30"); v.addColorStop(1, "rgba(50,46,12,.2)"); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
      } });
      haare(g, 40, t => [-8 - t * 46, -12 + t * t * 34, -PI * 0.55 - t * 0.9], 8, 4);
    }, g => { g.globalCompositeOperation = "lighter"; for (const [x, y, r] of [[-20, 12, 6], [-34, 26, 8], [-16, 28, 5], [-40, 10, 5], [-28, 40, 6]]) { const v = g.createRadialGradient(x, y, 0.5, x, y, r); v.addColorStop(0, "rgba(230,240,90,.9)"); v.addColorStop(1, "rgba(180,200,40,0)"); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); } });
    T.brust = teil(-30, -34, 32, 26, g => { haare(g, 60, t => { const a = -PI * 1.05 + t * PI * 1.1; return [Math.cos(a) * 25, -3 + Math.sin(a) * 23, a]; }, 11, 8); M.form(g, [[-26, 0], [-20, -20], [0, -27], [20, -20], [28, -2], [20, 16], [0, 21], [-20, 15]], { f: M.verlauf(g, 0, -26, 0, 20, [Cf.hell, Cf.mittel, Cf.dunkel]), tief: 1.3, licht: Cf.licht, lb: 1.8, rand: 1.4, muster: () => { g.strokeStyle = "rgba(8,6,2,.6)"; g.lineWidth = 1.8; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-18 + i * 12, -26); g.quadraticCurveTo(-24 + i * 13, -4, -14 + i * 9, 20); g.stroke(); } } }); haare(g, 26, t => [-20 + t * 40, -16 + Math.sin(t * 9) * 8, -PI / 2 + (t - 0.5)], 7, 9); });
    /* Rüssel (Ursprung am Mund) */
    T.ruessel = teil(-4, -7, 62, 8, g => { M.form(g, [[-3, -3.6], [10, -4.4], [34, -2.6], [60, 0.4, 1], [34, 2.8], [10, 4.6], [-3, 4]], { f: M.verlauf(g, 0, 0, 60, 0, [Cf.hautD, "#3a2018", "#120a08", "#d8c890"]), tief: 0.4, licht: "rgba(255,230,190,.5)", lb: 1, rand: 1.1 }); for (let i = 0; i < 5; i++) { g.strokeStyle = "rgba(10,4,2,.6)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(6 + i * 7, -4); g.quadraticCurveTo(8.4 + i * 7, 0, 6 + i * 7, 4); g.stroke(); } for (const x of [30, 38, 46]) M.horn(g, x, 1.6, x - 2, 4, x - 6, 5, 2.4, { f: "#c8b070", rand: 0.5 }); });
    /* Kopf: Facettenaugen und Menschengesicht */
    T.kiefer = teil(-14, -4, 18, 20, g => { M.form(g, [[-11, -2], [0, 0], [13, -2], [12, 8], [6, 15], [-4, 14], [-10, 7]], { f: M.verlauf(g, 0, -2, 0, 15, [Cf.haut, Cf.hautD]), tief: 0.6, licht: "rgba(255,230,200,.35)", lb: 1, rand: 1.1 }); M.zaehne(g, -7, 0.6, 11, 0.2, 7, 4.4, 0, -1, { f: "#d8c890", seed: 4 }); });
    T.kopf = teil(-28, -30, 30, 18, g => {
      g.fillStyle = "#1a0406"; g.fill(M.pfad([[-8, 2], [14, 2], [15, 12], [-8, 14]]));
      M.form(g, [[-22, -4], [-18, -18], [-2, -25], [14, -20], [21, -8], [19, 3], [14, 6, 1], [2, 5], [-9, 7, 1], [-18, 7]], { f: M.verlauf(g, 0, -24, 0, 8, [Cf.hautD, Cf.haut, Cf.hautD]), tief: 0.9, licht: "rgba(255,230,200,.35)", lb: 1.3, rand: 1.3, muster: () => { for (const p of [[[4, 0], [8, -5], [15, -4]], [[2, -3], [7, -8], [16, -8]], [[-10, 3], [-4, -2], [2, 2]], [[-12, -2], [-6, -6], [0, -3]]]) M.linie(g, p, 1.1, "rgba(50,16,10,.6)"); g.fillStyle = "rgba(26,4,4,.9)"; g.beginPath(); g.ellipse(17, -3, 1.6, 1, 0.4, 0, PI * 2); g.fill(); } });
      M.zaehne(g, -7, 5.4, 14, 5.2, 8, 4.8, 0, 1, { f: "#d8c890", seed: 7 });
      for (const [x, y, rx, ry, w] of [[4, -16, 14, 10.5, -0.25], [-13, -13, 9, 8, -0.5]]) { g.save(); g.translate(x, y); g.rotate(w); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, PI * 2); const v = g.createRadialGradient(-rx * 0.3, -ry * 0.4, 1, 0, 0, rx); v.addColorStop(0, "#ff7a50"); v.addColorStop(0.45, "#b01a14"); v.addColorStop(1, "#2a0406"); g.fillStyle = v; g.fill(); g.save(); g.clip(); g.strokeStyle = "rgba(30,2,4,.6)"; g.lineWidth = 0.5; for (let a = -14; a < 15; a += 3) for (let b = -12; b < 13; b += 2.6) { g.beginPath(); g.arc(a + (Math.round(b / 2.6) % 2) * 1.5, b, 1.5, 0, PI * 2); g.stroke(); } g.restore(); g.strokeStyle = "#0a0405"; g.lineWidth = 1.3; g.stroke(); g.restore(); }
      for (const [x, y, a, b, u, v] of [[2, -24, 8, -34, 18, -29], [-6, -24, -6, -36, 4, -37]]) { g.strokeStyle = "#0e0c08"; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(a, b * 0.86, u, v * 0.86); g.stroke(); }
    });
    const bein = (l, w0, w1, haken) => teil(-4, -7, l + 7, 9, g => { haare(g, 10, t => [4 + t * (l - 8), -w0 * 0.6, -PI / 2 + 0.4], 5, 12); M.form(g, [[-3, 0], [1, -w0], [l * 0.6, -w1], [l + 2, 0], [l * 0.6, w1], [1, w0 * 0.9]], { f: M.verlauf(g, 0, -w0, 0, w0, [Cf.hell, Cf.mittel, Cf.tief]), tief: 0.35, licht: Cf.licht, lb: 0.9, rand: 1.1 }); if (haken) { M.horn(g, l - 1, 0, l + 4, 2, l + 5, 8, 4, { f: "#c0b070", rand: 0.7 }); for (let i = 0; i < 3; i++) M.horn(g, 8 + i * 8, w1, 9 + i * 8, w1 + 3, 6 + i * 8, w1 + 5, 2.4, { f: "#8a7a40", rand: 0.5 }); } });
    T.bein1 = bein(30, 3.6, 2.4); T.bein2 = bein(34, 2.8, 1.6, true);
    T.fluegel = teil(-104, -26, 6, 14, g => { const p = M.pfad([[2, 0], [-14, -12], [-56, -23], [-94, -20], [-102, -8], [-84, 4], [-44, 10], [-10, 6]]); g.fillStyle = M.verlauf(g, 0, 0, -100, 0, ["rgba(190,190,140,.34)", "rgba(210,214,160,.2)", "rgba(230,234,180,.3)"]); g.fill(p); g.save(); g.clip(p); g.strokeStyle = "rgba(20,18,8,.6)"; g.lineWidth = 0.8; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-40, -14 + i * 4, -104, -22 + i * 7); g.stroke(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-24 - i * 13, -20); g.lineTo(-20 - i * 13, 10); g.stroke(); } g.restore(); g.strokeStyle = "rgba(20,18,8,.8)"; g.lineWidth = 1.1; g.stroke(p); });
    return T;
  }
  function zeichneChasme(c, B) {
    const T = B.g.teile, L = B.L, m = L.mv, ph = L.ph, k = L.k, u = B.u, sturz = ph === "act" && Math.hypot(B.v, B.vy) > 230;
    const H = { neig: B.cl(B.v / 500, -0.3, 0.3), maul: 0.18 + 0.1 * Math.sin(u * 5), rue: 0.55, kopf: 0, zieh: 0, glut: 0.4 + 0.2 * B.phase + (B.wut ? 0.3 : 0), arm: 0, zitt: 0.5, rate: 8 };
    if (/stich|sauger|sturz/.test(m)) { if (ph === "pre") { H.neig = -0.6; H.rue = 0.1; H.maul = 0.7; H.arm = 1; H.zitt = 1.6; } else if (ph === "act") { H.neig = sturz ? B.cl(Math.atan2(B.vy, Math.abs(B.v) + 1), -0.5, 1.1) : 0.4; H.rue = -0.1; H.maul = 0.3; H.arm = -0.6; H.rate = 24; H.zieh = 1; } }
    else if (m === "summen" || m === "abschuetteln") { H.maul = 1; H.zitt = 2.4; H.glut = 1.1; H.neig = -0.25; H.rue = 0.9; }
    else if (m && ph !== "post") { H.maul = 0.9; H.neig = -0.35; H.glut = 1; H.arm = 0.8; }
    if (B.auf < 1) { const r = B.glatt(B.auf, 0.5, 0.62) * (1 - B.glatt(B.auf, 0.94, 1)); H.maul = r; H.neig = -0.3 * r; H.zitt = 1 + 2 * r; H.glut = 0.4 + r; H.arm = r; }
    if (B.wandel >= 0) { H.maul = 1; H.zitt = 3; H.glut = 1.5; H.neig = -0.4; H.arm = 1; }
    if (B.betaeubt) { H.neig = 0.55; H.maul = 0.5; H.zitt = 0.2; H.rue = 1.1; H.arm = -1; H.glut = 0.2; }
    const tot = B.tot ? B.glatt(B.totT, 0, 0.9) : 0; if (B.tot) { H.neig = 2.2 * tot; H.maul = 1; H.zitt = 0; H.rue = 1.2; H.arm = -1; H.glut = 1 - tot; H.rate = 14; }
    const z = B.ruhig || B.still ? 0 : H.zitt, jx = z ? (Z.R() - 0.5) * z : 0, jy = z ? (Z.R() - 0.5) * z : 0, neig = B.feder("neig", H.neig, 90, 12), maul = B.folge("maul", H.maul, H.rate * 1.6), rue = B.feder("rue", H.rue, 120, 13), arm = B.folge("arm", H.arm, H.rate), glut = B.folge("glut", H.glut, 6), tief = B.tot ? B.lp(0, 26, tot) : B.betaeubt ? 18 : 0;
    const MY = -B.h * 0.5 - 12 + B.folge("tief", tief, 8) + Math.sin(u * 3.3) * 3; c.translate(jx, MY + jy); c.rotate(neig);
    /* Schwirren: mehrere blasse Flügelbilder je Bild */
    const fl = hinten => { const n = B.tot ? 1 : B.betaeubt ? 2 : B.stufe >= 1 ? 4 : 2, a = c.globalAlpha; for (let i = 0; i < n; i++) { const w = B.tot || B.still ? 0.35 : Math.sin(u * 71 + i * 1.7) * 0.75 + 0.35; for (const [px, py, s, d] of [[2, -20, 1, 0], [-10, -18, 0.78, -0.35]]) { c.save(); c.translate(px, py); c.rotate(w + d + (hinten ? 0.2 : 0)); c.scale(s, s * (B.still ? 1 : 0.75 + 0.25 * Math.cos(u * 60 + i))); c.globalAlpha = a * (n > 1 ? 0.5 : 1) * (hinten ? 0.6 : 1); B.teil(c, T.fluegel, false); c.restore(); } } c.globalAlpha = a; };
    const beine = hinten => { for (let i = 0; i < 3; i++) { const sx = 12 - i * 13, sy = 13, wg = Math.sin(u * 5 + i * 1.9 + (hinten ? 1 : 0)) * 3, vor = i === 0 ? arm : 0, fx = sx + (i === 0 ? 24 + vor * 18 : i === 1 ? 4 : -22) + wg, fy = sy + 38 - vor * 40 + wg * 0.6 + (hinten ? -4 : 0), q = B.knie(sx, sy, fx, fy, 30, 34, i === 2 ? 1 : -1); B.glied(c, T.bein1, 30, sx, sy, q[0], q[1], hinten); B.glied(c, T.bein2, 34, q[0], q[1], q[2], q[3], hinten); } };
    fl(true); beine(true); B.an(c, T.leib, -14, 0, -0.1 + Math.sin(u * 2.6) * 0.07 - neig * 0.35, false, glut * (0.7 + 0.3 * Math.sin(u * 6))); B.teil(c, T.brust, false);
    const kw = B.cl(Math.atan2(B.py - MY, Math.max(30, B.px - 30)) * 0.5 - neig * 0.6, -0.5, 0.8) - B.treffer * 0.3; c.save(); c.translate(34, -8); c.rotate(kw);
    B.an(c, T.kiefer, 2, 6, maul * 0.55, false); B.an(c, T.ruessel, 16, 2, rue + 0.25, false); B.teil(c, T.kopf, false); if (maul > 0.4 && B.stufe >= 1) { c.strokeStyle = "rgba(210,220,110,.7)"; c.lineWidth = 0.8; for (const x of [-2, 7]) { c.beginPath(); c.moveTo(x, 6); c.quadraticCurveTo(x + Math.sin(u * 4 + x) * 2, 10, x - 1, 10 + 10 * maul); c.stroke(); } }
    const an = B.tot ? Math.max(0, 1 - B.totT * 1.2) : B.auf < 1 ? B.glatt(B.auf, 0.03, 0.12) : 1; B.danach(c, g => { g.globalCompositeOperation = "lighter"; Z.draw.glow(g, 3, -17, 20, "rgba(255,60,30,.9)", 0.62 * an); Z.draw.glow(g, -13, -14, 12, "rgba(255,60,30,.9)", 0.5 * an); g.globalAlpha *= an; g.fillStyle = "rgba(255,190,140,.8)"; g.beginPath(); g.ellipse(-1, -21, 3.6, 1.8, -0.4, 0, PI * 2); g.fill(); });
    c.restore(); fl(false); beine(false); B.merkKopf(36, MY - 8);
    if (B.still) return; B.licht(30, MY, 60, "#ff5030", 0.3); B.licht(-26, MY + 22, 60, "#c8d040", 0.2 + 0.2 * glut);
    if (B.stufe >= 1 && !B.tot) { for (let i = 0; i < 2; i++) { const a = Z.R() * 6.28, r = 40 + Z.R() * 30; B.funke(9, Math.cos(a) * r, MY + Math.sin(a) * r * 0.7, { vx: -Math.sin(a) * 90, vy: Math.cos(a) * 60, life: 0.5, size: 1.1, col: "#0c0a08", kind: "dot", drag: 0.97 }); } B.funke(4, -34, MY + 46, { vx: 0, vy: 20, life: 1, size: 1.8, col: "#c8d050", kind: "drop", g: 320 }); }
  }
  BG.reg("chasme", { bau: bauChasme, zeichne: zeichneChasme, hoehe: 112, breite: 150, schwebt: true, kopfR: 15, wende: 0.16, totDauer: 0, stimme: 1.25, geste: true, kopf: { x: 38, y: -46, r: 34 } });

  /* =====================================================================================================
     DER VROCK: ein Geier, der aufrecht geht. Kahler Hals, Hakenschnabel, Schwingen aus zerrupften Federn, Sporenbeulen.
     ===================================================================================================== */
  const Vf = { hell: "#6e5a4e", mittel: "#3a2c2a", dunkel: "#1c1415", tief: "#0c0809", licht: "rgba(255,190,140,.36)", haut: "#b0594a", hautD: "#5c2422", hautH: "#e09a80" };
  function bauVrock(M, teil) {
    const T = {};
    T.leib = teil(-34, -46, 36, 38, g => { /* Ursprung = Körpermitte */
      M.form(g, [[-16, 34], [-26, 16], [-28, -8], [-20, -30], [-2, -40], [16, -36], [28, -20], [26, 2], [16, 22], [6, 34]], { f: M.verlauf(g, -20, -40, 20, 34, [Vf.hell, Vf.mittel, Vf.dunkel]), tief: 1.4, licht: Vf.licht, lb: 1.8, rand: 1.4, muster: () => {
        g.fillStyle = M.verlauf(g, 0, -30, 0, 26, [Vf.hautH, Vf.haut, Vf.hautD]); g.fill(M.pfad([[8, -34], [24, -20], [24, 0], [14, 18], [4, 20], [0, 2], [2, -18]])); g.strokeStyle = "rgba(50,10,10,.55)"; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(2, -16 + i * 8); g.quadraticCurveTo(14, -10 + i * 8, 25, -17 + i * 8); g.stroke(); }
        const R = M.wuerfel(5); g.strokeStyle = "rgba(8,4,4,.6)"; g.lineWidth = 0.9; for (let i = 0; i < 46; i++) { const x = -26 + R() * 30, y = -32 + R() * 62; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 2, y + 5, x - 5, y + 8); g.stroke(); }
        for (const [x, y, r] of [[16, 4, 4.4], [9, 12, 3.4], [18, -10, 3], [10, -4, 2.4]]) { const v = g.createRadialGradient(x - 1, y - 1, 0.4, x, y, r); v.addColorStop(0, "#f0e8a0"); v.addColorStop(0.6, "#b0a040"); v.addColorStop(1, "#5a2420"); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
      } });
    }, g => { g.globalCompositeOperation = "lighter"; for (const [x, y, r] of [[16, 4, 7], [9, 12, 5], [18, -10, 5], [10, -4, 4]]) { const v = g.createRadialGradient(x, y, 0.5, x, y, r); v.addColorStop(0, "rgba(220,240,90,.9)"); v.addColorStop(1, "rgba(180,200,40,0)"); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); } });
    T.kragen = teil(-26, -16, 24, 22, g => { const R = M.wuerfel(9); for (let i = 0; i < 26; i++) { const a = -0.5 + i / 25 * 3.4, l = 12 + R() * 9; M.horn(g, Math.cos(a) * 7, Math.sin(a) * 6 - 2, Math.cos(a) * l * 0.9 - 2, Math.sin(a) * l * 0.8 - 2, Math.cos(a + 0.2) * l * 1.15 - 3, Math.sin(a + 0.2) * l - 1, 6, { f: i % 3 ? Vf.mittel : "#8a766a", rand: 0.7, licht: Vf.licht }); } });
    T.hals = teil(-7, -9, 17, 9, g => { M.form(g, [[-5, -7], [6, -6.6], [15, -5], [15, 5], [6, 6.6], [-5, 7]], { f: M.verlauf(g, 0, -7, 0, 7, [Vf.hautH, Vf.haut, Vf.hautD]), tief: 0.45, licht: "rgba(255,220,190,.35)", lb: 1, rand: 1.1, muster: () => { g.strokeStyle = "rgba(60,10,10,.6)"; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-3 + i * 4.4, -7); g.quadraticCurveTo(0 + i * 4.4, 0, -3 + i * 4.4, 7); g.stroke(); } } }); });
    T.schnabelU = teil(-8, -6, 38, 14, g => { M.form(g, [[-6, -2], [10, -1], [15, -3.4, 1], [18, 0], [23, -2.6, 1], [26, 0.6], [34, 3, 1], [22, 7], [6, 9], [-6, 6]], { f: M.verlauf(g, 0, 0, 34, 0, [Vf.hautD, "#6a5230", "#1c110a"]), tief: 0.4, licht: "rgba(255,230,170,.35)", lb: 0.9, rand: 1.2 }); });
    /* Aasgeierschädel: Haut wie nasses Leder über Knochen, ein Knochenkamm als Braue, der Schnabel gesägt und blutig */
    T.kopf = teil(-36, -34, 52, 26, g => {
      for (const [x, y, a, b, u, v, w] of [[-10, -4, -24, -4, -32, 5, 5], [-11, -8, -26, -14, -33, -9, 5.6], [-8, -12, -20, -24, -30, -22, 5.6], [-3, -14, -10, -28, -20, -31, 5], [3, -14, 2, -27, -6, -33, 4]]) M.horn(g, x, y, a, b, u, v, w, { f: M.verlauf(g, x, y, u, v, [Vf.mittel, "#120a0c"]), rand: 0.8, licht: Vf.licht });
      /* hängende Hautlappen */
      for (const [x, l, w] of [[-4, 13, 6], [2, 17, 6.4], [7, 11, 5]]) M.horn(g, x, 4, x - 2, 4 + l * 0.6, x + 1.4, 4 + l, w, { f: M.verlauf(g, 0, 4, 0, 4 + l, [Vf.haut, Vf.hautD]), rand: 0.9, w1: 2.4 });
      M.form(g, [[9, -11], [24, -13.4], [38, -7], [46, 4], [43.4, 19, 1], [37, 9], [34, 12, 1], [31, 7.4], [28, 10.4, 1], [25, 6.4], [21, 8.8, 1], [18, 5], [7, 5.4]], { f: M.verlauf(g, 8, -6, 45, 10, ["#b08844", "#6e4e22", "#1c110a"]), tief: 0.7, licht: "rgba(255,240,190,.5)", lb: 1.3, rand: 1.4, muster: () => {
        for (const q of [[[16, -10], [27, -7], [38, 1]], [[18, -4], [28, -1], [36, 6]]]) M.linie(g, q, 1, "rgba(30,14,4,.6)"); M.riss(g, 24, -12, 30, 2, 0.9, "rgba(16,6,2,.85)", 31, 3);
        const v = g.createRadialGradient(43, 14, 1, 40, 10, 15); v.addColorStop(0, "rgba(150,10,14,.9)"); v.addColorStop(1, "rgba(120,8,12,0)"); g.fillStyle = v; g.fillRect(24, -6, 24, 28);
      } });
      M.form(g, [[-14, 4], [-17, -6], [-9, -15], [5, -17], [16, -12], [19, -4], [14, 4], [3, 9], [-7, 10]], { f: M.verlauf(g, 0, -17, 0, 10, [Vf.hautH, Vf.haut, Vf.hautD]), tief: 1, licht: "rgba(255,220,190,.4)", lb: 1.4, rand: 1.5, muster: () => {
        for (const q of [[[-13, -4], [-6, -9], [0, -9]], [[-12, 1], [-6, -2], [-1, 2]], [[-7, 7], [-1, 4], [6, 6]]]) M.linie(g, q, 1.1, "rgba(60,10,10,.65)");
        const v = g.createRadialGradient(8, -4, 1, 8, -4, 11); v.addColorStop(0, "rgba(6,1,1,1)"); v.addColorStop(0.55, "rgba(8,1,1,.85)"); v.addColorStop(1, "rgba(10,2,2,0)"); g.fillStyle = v; g.fillRect(-6, -16, 26, 24);
      } });
      M.form(g, [[-6, -13], [4, -18], [15, -15], [24, -8], [25, -4.6, 1], [15, -8], [5, -10]], { f: M.verlauf(g, 0, -18, 0, -5, ["#e0ccb0", "#94785c", "#3a241c"]), tief: 0.5, licht: "rgba(255,246,224,.55)", lb: 1, rand: 1.2, muster: () => M.riss(g, 2, -17, 10, -8, 0.8, "rgba(40,16,10,.8)", 33, 2) });
      g.fillStyle = "#100604"; g.beginPath(); g.ellipse(25, -6.4, 3.2, 1.2, 0.3, 0, PI * 2); g.fill();
    });
    const gl = (l, w0, w1, haut) => teil(-6, -w0 - 2, l + 6, w0 + 2, g => M.form(g, [[-4, 0], [2, -w0], [l * 0.6, -(w0 + w1) * 0.5], [l + 3, 0], [l * 0.6, (w0 + w1) * 0.5], [2, w0]], { f: M.verlauf(g, 0, -w0, 0, w0, haut ? [Vf.hautH, Vf.haut, Vf.hautD] : [Vf.hell, Vf.mittel, Vf.dunkel]), tief: 0.45, licht: Vf.licht, lb: 1.1, rand: 1.2 }));
    T.keule = gl(24, 10, 6); T.lauf = gl(24, 4, 3, true); T.arm1 = gl(22, 5.4, 4, true); T.arm2 = gl(24, 4.4, 3, true);
    T.kralle = teil(-8, -7, 24, 18, g => { for (const [w, l] of [[-0.5, 17], [0.05, 21], [0.55, 18]]) { const x = Math.cos(w) * l, y = Math.sin(w) * l; M.horn(g, 0, w * 4, x * 0.6, y * 0.6 - 4, x, y + 5, 5.4, { f: M.verlauf(g, 0, 0, x, y, [Vf.haut, Vf.hautD, "#120808", "#d8c8a0"]), licht: "rgba(255,230,190,.4)", rand: 0.9 }); } M.horn(g, 0, 2, -5, 4, -7, 10, 4.4, { f: "#2a1412", rand: 0.8 }); });
    T.knochen = gl(46, 6, 4); T.knochen2 = gl(52, 5, 3.4);
    T.feder = [0, 1, 2].map(i => teil(-4, -9, 86, 10, g => { const l = [82, 70, 60][i], R = M.wuerfel(20 + i), p = [[0, -2.6]]; for (let k = 1; k < 7; k++) p.push([l * k / 7, -6.6 + Math.sin(k * 0.6) * 1.4 + (R() < 0.35 ? 4.6 : 0), 1]); p.push([l, 0.6, 1]); for (let k = 6; k > 0; k--) p.push([l * k / 7, 6 - k * 0.3 - (R() < 0.35 ? 4 : 0), 1]); p.push([0, 2.6]); M.form(g, p, { f: M.verlauf(g, 0, 0, l, 0, [Vf.mittel, Vf.hell, Vf.mittel, Vf.tief]), tief: 0.35, licht: Vf.licht, lb: 0.8, rand: 1, muster: () => { g.strokeStyle = "rgba(8,4,4,.5)"; g.lineWidth = 0.6; for (let x = 6; x < l; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 7, -7); g.moveTo(x, 0); g.lineTo(x + 7, 7); g.stroke(); } } }); M.linie(g, [[-2, 0], [l * 0.5, -0.6], [l * 0.95, 0.4]], 1.1, "#a8927c"); }));
    return T;
  }
  function zeichneVrock(c, B) {
    const T = B.g.teile, L = B.L, m = L.mv, ph = L.ph, u = B.u, sturz = ph === "act" && Math.hypot(B.v, B.vy) > 230, fr = B.wut ? 9.5 : 7.4, sl = Math.sin(u * fr);
    const H = { neig: 0.12 + B.cl(B.v / 600, -0.25, 0.25), f1: -2.35 - sl * 0.62, f2: 0.85 + sl * 0.35, spr: 0.17, hx: 34, hy: -44, kw: 0, maul: 0.12, arm: 0, bein: 0, glut: 0.4 + 0.2 * B.phase, rate: 18, zitt: 0 };
    if (/sturz|dive|geier/.test(m)) { if (ph === "pre") { H.neig = -0.5; H.f1 = -1.9; H.f2 = 0.3; H.arm = 1; H.maul = 0.8; H.rate = 8; } else if (ph === "act" && sturz) { H.neig = B.cl(Math.atan2(B.vy, Math.abs(B.v) + 1) + 0.2, -0.3, 1.2); H.f1 = -2.95; H.f2 = 0.2; H.spr = 0.07; H.bein = 1; H.arm = 0.6; H.maul = 0.7; } }
    else if (/schrei|sporen|manen|wirbel|abschuetteln/.test(m)) { if (ph === "pre") { H.f1 = -2.8; H.f2 = 1.5; H.neig = 0.2; H.maul = 0.2; H.hy = -34; H.rate = 7; H.glut = 1; } else if (ph === "act") { H.f1 = -1.75 - sl * 0.2; H.f2 = 0.1; H.spr = 0.24; H.neig = -0.35; H.maul = 1; H.hy = -56; H.hx = 26; H.kw = -0.7; H.zitt = 2; H.glut = 1.3; H.arm = 1; } }
    else if (/feder/.test(m)) { if (ph === "pre") { H.f1 = -1.8; H.f2 = 0.5; H.neig = -0.3; } else if (ph === "act") { H.f1 = -3.3; H.f2 = 0.2; H.neig = 0.35; H.maul = 0.7; } }
    if (B.auf < 1 && B.auf > 0.5) { const r = B.glatt(B.auf, 0.5, 0.6) * (1 - B.glatt(B.auf, 0.94, 1)); H.maul = r; H.kw = -0.6 * r; H.hy = -44 - 12 * r; H.arm = r; H.zitt = r * 1.6; if (r > 0.4) { H.f1 = -1.8 - sl * 0.2; H.f2 = 0.2; H.spr = 0.24; } }
    if (B.wandel >= 0) { H.f1 = -1.7; H.f2 = 0; H.spr = 0.25; H.maul = 1; H.kw = -0.8; H.hy = -58; H.zitt = 2.4; H.glut = 1.5; H.arm = 1; }
    if (B.betaeubt) { H.neig = 0.7; H.f1 = -3.5; H.f2 = 0.5; H.hy = -14; H.hx = 40; H.maul = 0.4; H.rate = 6; H.glut = 0.2; }
    const tot = B.tot ? B.glatt(B.totT, 0, 0.8) : 0; if (B.tot) { H.neig = 1.5 * tot; H.f1 = -2.2 - tot; H.f2 = 0.7; H.maul = 1; H.hy = B.lp(-56, -10, tot); H.rate = 9; H.glut = 1 - tot; }
    const z = B.ruhig || B.still ? 0 : H.zitt, w = n => B.folge(n, H[n], H.rate), neig = B.feder("neig", H.neig, 80, 12), f1 = w("f1"), f2 = w("f2"), spr = w("spr"), maul = B.folge("maul", H.maul, 16), arm = B.folge("arm", H.arm, 12), bein = B.folge("bein", H.bein, 12), glut = B.folge("glut", H.glut, 6), hx = w("hx"), hy = w("hy") + (z ? (Z.R() - 0.5) * z : 0);
    const MY = -B.h * 0.5 - 10 - (B.tot || B.betaeubt ? 0 : sl * 4) + B.folge("tief", B.tot ? 18 * tot : B.betaeubt ? 14 : 0, 8); c.translate(0, MY); c.rotate(neig);
    /* Schwinge: Knochen, Federfächer am Unterarm und an der Hand */
    const schwinge = hinten => { const sx = hinten ? 2 : -10, sy = hinten ? -26 : -22, a1 = f1 + (hinten ? 0.28 : 0), a2 = a1 + f2, ex = sx + Math.cos(a1) * 46, ey = sy + Math.sin(a1) * 46, bx = ex + Math.cos(a2) * 52, by = ey + Math.sin(a2) * 52, n = 11;
      for (let i = 0; i < n; i++) { const t = i / (n - 1), am = t < 0.55 ? [B.lp(sx, ex, 0.35 + t), B.lp(sy, ey, 0.35 + t)] : [B.lp(ex, bx, (t - 0.55) / 0.45), B.lp(ey, by, (t - 0.55) / 0.45)], fw = B.lp(a1 - 1.05, a2 - 0.35, t) - (1 - t) * spr * 2.2 + (t - 0.5) * spr * 5 + Math.sin(u * fr - 0.9 - t) * 0.09; B.an(c, T.feder[t > 0.6 ? 0 : t > 0.3 ? 1 : 2], am[0], am[1], fw, hinten); }
      B.glied(c, T.knochen, 46, sx, sy, ex, ey, hinten); B.glied(c, T.knochen2, 52, ex, ey, bx, by, hinten); };
    const beine = hinten => { const wg = Math.sin(u * 3 + (hinten ? 1 : 0)) * 3, q = B.knie(hinten ? 2 : -6, 22, B.lp(-8, 34, bein) + wg, B.lp(62, 48, bein), 24, 24, B.lp(1, -1, bein) > 0 ? -1 : 1); B.glied(c, T.lauf, 24, q[0], q[1], q[2], q[3], hinten); B.glied(c, T.keule, 24, hinten ? 2 : -6, 22, q[0], q[1], hinten); B.an(c, T.kralle, q[2], q[3], B.lp(1.1, 0.1, bein), hinten); B.spur("talon" + (hinten ? 1 : 0), q[2] + 6, MY + q[3] + 8, 10, TALON); };
    const armT = hinten => { const s = [hinten ? 20 : 14, -18], wg = Math.sin(u * 2.6 + (hinten ? 1.4 : 0)) * 2, q = B.knie(s[0], s[1], s[0] + B.lp(22, 34, arm) + wg, s[1] + B.lp(26, -14, arm) + wg, 22, 24, 1); B.glied(c, T.arm1, 22, s[0], s[1], q[0], q[1], hinten); B.glied(c, T.arm2, 24, q[0], q[1], q[2], q[3], hinten); B.an(c, T.kralle, q[2], q[3], B.lp(0.5, -0.5, arm), hinten, 0, 0.8); };
    schwinge(true); beine(true); armT(true); B.teil(c, T.leib, false, glut * (0.7 + 0.3 * Math.sin(u * 5)));
    /* Hals und Kopf */
    { const hw = B.cl(Math.atan2(B.py - (MY + hy), Math.max(30, B.px - hx)) * 0.6, -0.5, 0.8) + H.kw * maul - neig * 0.7 - B.treffer * 0.3, q = B.bogen(16, -30, 30, -34, hx - 14, hy + 6, hx, hy, 5); for (let i = 0; i < 5; i++) B.glied(c, T.hals, 11, q[i][0], q[i][1], q[i + 1][0], q[i + 1][1]); B.an(c, T.kragen, 13, -30, 0.1, false); c.save(); c.translate(hx, hy - 2); c.rotate(hw); B.an(c, T.schnabelU, 8, 3, maul * 0.6, false); B.teil(c, T.kopf, false);
      const an = B.tot ? Math.max(0, 1 - B.totT * 1.2) : 1; B.danach(c, g => { Z.draw.glow(g, 9, -4, 11, "rgba(255,40,16,.95)", (0.72 + 0.14 * Math.sin(u * 9)) * an); g.globalAlpha *= an; g.fillStyle = "#ff6a1c"; g.beginPath(); g.moveTo(3.4, -6.6); g.quadraticCurveTo(9, -7.2, 14.4, -2.8); g.quadraticCurveTo(8.6, -1, 3.4, -6.6); g.fill(); g.fillStyle = "#ffe8b0"; g.beginPath(); g.ellipse(9.2, -4.3, 2.2, 1, 0.38, 0, PI * 2); g.fill(); }); c.restore(); B.merkKopf(hx + 8, MY + hy); }
    beine(false); schwinge(false); armT(false);
    if (B.still) return; B.licht(hx, MY + hy, 60, "#ff5030", 0.25); B.licht(10, MY, 60, "#c8d050", 0.15 + 0.2 * glut);
    if (B.stufe >= 1 && !B.tot) { B.funke(3 + (ph === "act" ? 10 : 0), (Z.R() - 0.5) * 120, MY - 20 + (Z.R() - 0.5) * 50, { vx: (Z.R() - 0.5) * 30, vy: 10, life: 2, size: 2.8, col: Z.R() < 0.6 ? "#2a2020" : "#5a4a42", kind: "leaf", g: 12, drag: 0.98 }); B.funke(6 * glut, 14, MY + 4, { vx: 10, vy: -10, life: 1.2, size: 1.6, col: "#c8d860", kind: "glow", add: true, g: -8 }); }
  }
  BG.reg("vrock", { bau: bauVrock, zeichne: zeichneVrock, hoehe: 128, breite: 160, schwebt: true, kopfR: 13, wende: 0.2, totDauer: 0, stimme: 1.1, geste: true, kopf: { x: 42, y: -86, r: 32 } });

  BG.stehbein = stehbein;
})();
