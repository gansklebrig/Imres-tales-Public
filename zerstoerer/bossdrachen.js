/* Glut und Asche · Bossgestalt Drache (bossdrachen.js): Themberchaud und Venomfang

   Ein Skelett, zwei Tiere: Themberchaud ist schwer und fett vom Gold, Schmelzglut leuchtet durch die Bauchplatten;
   Venomfang ist hager, mit Stirnkamm und langem Hals, Gift schimmert unter den Schuppen.
   Hals und Schwanz sind Kurven aus einzeln gemalten Gliedern, die Beine greifen den Boden (Knie werden gerechnet), die
   Flughaut spannt sich zwischen den Fingern. Der Kopf verfolgt den Spieler. Jede Technik hat Ausholen, Schlag und Nachlauf
   am ganzen Körper: wer den Drachen liest, weiß, was kommt (Glut im Hals = Odem, Pranke hoch = Klauen, Schwinge hoch = Sturm). */
(function () {
  "use strict";
  const Z = window.Z, BG = Z && Z.bossGestalt; if (!BG) return;
  const PI = Math.PI, G2 = PI / 180;

  /* Flügelstellungen: Oberarm, Unterarm, vier Finger (Grad, 0 = vorn, −90 = oben, 180 = hinten), Spannweite */
  const FL = {
    an: [-140, -28, 176, 170, 163, 152, 0.72], /* angelegt */
    droh: [-138, -46, -164, 178, 160, 140, 0.92], /* halb gehoben: Drohung */
    hoch: [-116, -62, -122, -146, -168, 170, 1.02], /* ganz oben */
    tief: [-168, 158, 132, 118, 104, 92, 1.0], /* durchgeschlagen */
    weit: [-150, -30, -172, 172, 152, 128, 1.1], /* gleiten */
    sturz: [-158, -160, 178, 172, 166, 160, 0.9] /* an den Leib gerissen */
  };
  const mische = (a, b, k) => a.map((v, i) => { let d = b[i] - v; if (i < 6) { while (d > 180) d -= 360; while (d < -180) d += 360; } return v + d * k; });

  function drache(id, F) {
    const f = F.farben;
    /* Wucht (bosswucht.js): Pranken schlagen ein, Schweif und Rachen ziehen Spuren */
    const W = { pranke: { boden: 20, kraft: 1.4, heiss: f.licht2, farbe: "#ffe0b8", krallen: 3 }, schweif: { boden: 0, farbe: "#ffe0b8" }, maul: { boden: 0, farbe: f.licht2 } };
    const TEILE = {
      /* ---------- Rumpf: Ursprung = Mitte, steht F.stand über dem Boden ---------- */
      bau(M, teil) {
        const T = {}, S = F.leib;
        const leib = M.pfad(S.umriss);
        T.leib = teil(-92, -62, 78, 58, g => {
          M.form(g, leib, { f: M.verlauf(g, 0, -48, 0, 46, [f.hell, f.mittel, f.dunkel, f.tief]), tief: 1.5, licht: f.licht, lb: 2.2, glut: f.unterlicht, gb: 2.4, rand: 1.5,
            muster: () => {
              M.schuppen(g, -84, -50, 72, 50, 5.4, "rgba(10,2,2,.5)", f.schuppe, 0.12, 11);
              /* Muskelwülste an Schulter und Keule, Rippenbögen */
              for (const [x, y, r, a] of [[34, -14, 27, 0.5], [-46, -8, 28, 0.45]]) { const v = g.createRadialGradient(x - 6, y - 12, 2, x, y, r); v.addColorStop(0, f.schuppe); v.addColorStop(0.6, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(5,1,2,.4)"); g.globalAlpha = a; g.fillStyle = v; g.beginPath(); g.ellipse(x, y, r, r * 1.05, 0.2, 0, PI * 2); g.fill(); g.globalAlpha = 1; }
              g.strokeStyle = "rgba(6,1,2,.34)"; g.lineWidth = 2.2; g.lineCap = "round"; for (let i = 0; i < 5; i++) { const x = 16 - i * 11; g.beginPath(); g.moveTo(x, -20 + i); g.quadraticCurveTo(x - 11, 4, x - 4, 24); g.stroke(); }
              /* Bauchplatten */
              const P = S.bauch; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], w = S.platte * (1 - Math.abs(i / (P.length - 1) - 0.4) * 0.5); g.beginPath(); g.moveTo(a[0], a[1] + 6); g.quadraticCurveTo(a[0] - 3, a[1] - w * 0.6, a[0] - 7, a[1] - w); g.lineTo(b[0] - 5, b[1] - w * 0.92); g.quadraticCurveTo(b[0] - 1, b[1] - w * 0.5, b[0], b[1] + 6); g.closePath(); g.fillStyle = M.verlauf(g, 0, a[1] - w, 0, a[1] + 3, [f.platteD, f.platte, f.platteH]); g.fill(); g.strokeStyle = "rgba(12,3,2,.75)"; g.lineWidth = 1; g.stroke(); g.strokeStyle = "rgba(255,240,200,.16)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(a[0] - 3, a[1] - 1); g.quadraticCurveTo(a[0] - 5, a[1] - w * 0.5, a[0] - 8, a[1] - w + 1.5); g.stroke(); }
              F.schmuck && F.schmuck(g, M);
              /* alte Wunden */
              for (const n of [[-20, -30, 6, -16, 1.2], [-28, -24, -4, -10, 0.9], [22, -34, 40, -20, 1.1]]) { M.linie(g, [[n[0], n[1]], [(n[0] + n[2]) / 2 + 2, (n[1] + n[3]) / 2 - 1], [n[2], n[3]]], n[4] + 1.3, "rgba(8,2,2,.6)"); M.linie(g, [[n[0], n[1]], [(n[0] + n[2]) / 2 + 2, (n[1] + n[3]) / 2 - 1], [n[2], n[3]]], n[4], f.narbe); }
            } });
          /* Rückenstacheln */
          for (const [x, y, l] of S.stachel) M.horn(g, x, y + 4, x - l * 0.25, y - l * 0.6, x - l * 0.75, y - l, l * 0.52, { f: M.verlauf(g, x, y, x - l * 0.6, y - l, [f.dunkel, f.horn, f.hornH]), licht: "rgba(255,230,190,.25)" });
        }, g => { /* Glutadern */
          g.globalCompositeOperation = "lighter"; const P = S.bauch;
          for (let i = 0; i < P.length; i++) { const a = P[i], w = S.platte; g.strokeStyle = f.ader; g.globalAlpha = 0.85; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1] + 2); g.quadraticCurveTo(a[0] - 3, a[1] - w * 0.6, a[0] - 7, a[1] - w + 1); g.stroke(); g.globalAlpha = 0.16; g.lineWidth = 6; g.stroke(); }
          g.globalAlpha = 0.9; M.riss(g, 52, -4, 18, -26, 1.8, f.ader, 21, 3); M.riss(g, 6, 14, -26, -18, 1.5, f.ader, 22, 3); M.riss(g, -36, 12, -62, -14, 1.4, f.ader, 23, 2);
          g.globalAlpha = 0.14; M.riss(g, 52, -4, 18, -26, 8, f.ader, 21, 0); M.riss(g, 6, 14, -26, -18, 7, f.ader, 22, 0);
        });
        /* ---------- Halsglieder (von der Schulter zum Kopf), entlang +x gemalt ---------- */
        const glied = (l, w0, w1, st, sb, platte) => teil(-w0 * 0.42, -w0 * 0.5 - st - 3, l + w1 * 0.42, w0 * 0.62 + 2, g => {
          const p = M.pfad([[-w0 * 0.34, 0], [-w0 * 0.1, -w0 * 0.5], [l * 0.6, -(w0 + w1) * 0.25], [l + w1 * 0.3, -w1 * 0.34], [l + w1 * 0.36, w1 * 0.1], [l + w1 * 0.1, w1 * 0.5], [l * 0.4, (w0 + w1) * 0.26], [-w0 * 0.12, w0 * 0.5]]);
          if (st) M.horn(g, l * 0.5, -w0 * 0.38, l * 0.1, -w0 * 0.5 - st * 0.55, -l * 0.35, -w0 * 0.46 - st, sb, { f: M.verlauf(g, 0, -w0 * 0.4, 0, -w0 * 0.4 - st, [f.dunkel, f.horn, f.hornH]), licht: "rgba(255,230,190,.22)" });
          M.form(g, p, { f: M.verlauf(g, 0, -w0 * 0.5, 0, w0 * 0.5, [f.hell, f.mittel, f.dunkel]), tief: 0.6, licht: f.licht, lb: 1.5, rand: 1.1, muster: () => {
            M.schuppen(g, -w0 * 0.4, -w0 * 0.5, l + w1 * 0.4, w0 * 0.3, Math.max(2.4, w0 * 0.13), "rgba(10,2,2,.5)", f.schuppe, 0.1, 31 + Math.round(l + w0));
            if (platte) { for (let i = 0; i < 2; i++) { const x = -w0 * 0.2 + i * l * 0.62, b = l * 0.6; g.beginPath(); g.moveTo(x, w0 * 0.16); g.lineTo(x + b, w0 * 0.14); g.lineTo(x + b + 1, w0 * 0.6); g.lineTo(x - 1, w0 * 0.6); g.closePath(); g.fillStyle = M.verlauf(g, 0, w0 * 0.12, 0, w0 * 0.5, [f.platteD, f.platte, f.platteH]); g.fill(); g.strokeStyle = "rgba(12,3,2,.75)"; g.lineWidth = 0.9; g.stroke(); } }
          } });
        }, g => { g.globalCompositeOperation = "lighter"; g.strokeStyle = f.ader; for (const [w, a] of [[1.3, 0.9], [5, 0.16]]) { g.lineWidth = w; g.globalAlpha = a; for (let i = 0; i < 2; i++) { const x = -w0 * 0.2 + i * l * 0.62; g.beginPath(); g.moveTo(x, w0 * 0.16); g.lineTo(x - 0.5, w0 * 0.46); g.stroke(); } } });
        T.hals = []; const nH = F.hals.n; for (let i = 0; i < nH; i++) { const k = i / (nH - 1), w = F.hals.w0 + (F.hals.w1 - F.hals.w0) * Math.pow(k, 0.7), w2 = F.hals.w0 + (F.hals.w1 - F.hals.w0) * Math.pow(Math.min(1, (i + 1) / (nH - 1)), 0.7); T.hals.push(glied(F.hals.l / nH, w, w2, 13 - k * 4, 8, true)); }
        T.schwanz = []; const nS = F.schwanz.n; for (let i = 0; i < nS; i++) { const k = i / nS, w = F.schwanz.w0 * Math.pow(1 - k, 0.85) + 3.4, w2 = F.schwanz.w0 * Math.pow(1 - (i + 1) / nS, 0.85) + 3.4; T.schwanz.push(glied(F.schwanz.l / nS, w, w2, i % 2 ? 0 : 10 * (1 - k) + 4, 7 * (1 - k * 0.5), false)); }
        T.schweif = teil(-4, -17, 34, 17, g => { F.schweif(g, M, f); });
        /* ---------- Kopf: Ursprung = Genick, Schnauze nach +x ---------- */
        const K = F.kopf;
        T.kiefer = teil(-12, -8, 56, 22, g => {
          M.zaehne(g, 12, 0.6, 43, -0.8, 8, 6.4, 0.06, -1, { f: f.zahn, seed: 5, fang: true });
          M.form(g, [[-8, -2], [4, -3], [18, 0.4], [34, -0.4], [44, -3, 1], [47, 1], [42, 7], [28, 9], [12, 11], [0, 11], [-9, 5]], { f: M.verlauf(g, 0, -4, 0, 12, [f.mittel, f.dunkel, f.platteD]), tief: 0.6, licht: f.licht, lb: 1, glut: f.unterlicht, gb: 1.2, rand: 1.2, muster: () => M.schuppen(g, -8, -4, 46, 12, 2.8, "rgba(10,2,2,.5)", f.schuppe, 0.1, 41) });
          for (const [x, y, l] of [[4, 9, 10], [14, 9.4, 8], [24, 8, 6], [40, 5, 7]]) M.horn(g, x, y, x - l * 0.2, y + l * 0.5, x - l * 0.8, y + l, l * 0.42, { f: f.horn });
        });
        T.rachen = teil(-6, -8, 50, 16, g => { const p = M.pfad([[-4, 2], [6, -5], [30, -4], [46, -3], [42, 6], [20, 9], [2, 10]]); g.fillStyle = M.verlauf(g, 0, 0, 46, 0, ["#2a0406", "#5a0c0c", "#1a0204"]); g.fill(p); M.form(g, [[2, 6], [16, 3], [30, 2.4], [40, 3.4], [30, 6.4], [14, 8]], { f: "#7a1a20", tief: 0.3, rand: 0.6 }); });
        T.kopf = teil(-64, -52, 66, 20, g => {
          for (const h of K.hoerner) M.horn(g, h[0], h[1], h[2], h[3], h[4], h[5], h[6], { f: M.verlauf(g, h[0], h[1], h[4], h[5], [f.hornD, f.horn, f.hornH]), ringe: h[7] || 0, licht: "rgba(255,236,200,.35)", rand: 1.1 });
          K.kamm && K.kamm(g, M, f);
          M.form(g, K.schaedel, { f: M.verlauf(g, 0, -22, 0, 10, [f.hell, f.mittel, f.dunkel]), tief: 0.85, licht: f.licht, lb: 1.7, rand: 1.4, muster: () => {
            M.schuppen(g, -12, -24, 60, 12, 3.2, "rgba(10,2,2,.5)", f.schuppe, 0.06, 51);
            /* Augenhöhle, Wangenknochen, Nasenrücken */
            const v = g.createRadialGradient(18, -9, 1, 18, -9, 12); v.addColorStop(0, "rgba(4,0,2,.95)"); v.addColorStop(0.55, "rgba(6,1,2,.6)"); v.addColorStop(1, "rgba(6,1,2,0)"); g.fillStyle = v; g.fillRect(2, -24, 34, 30);
            M.linie(g, [[-6, 2], [8, -1], [22, 1], [40, -1.5]], 1.6, "rgba(8,2,2,.55)"); M.linie(g, [[-5, 1], [8, -2.2], [22, -0.2], [40, -2.8]], 0.9, f.schuppe);
            M.linie(g, [[30, -11], [42, -9], [53, -6]], 1.3, "rgba(8,2,2,.4)");
          } });
          /* Nüstern, Lippenrand, Zähne */
          g.fillStyle = "#050102"; g.beginPath(); g.ellipse(51, -5.6, 2.8, 1.5, -0.5, 0, PI * 2); g.fill(); M.linie(g, [[48, -7.6], [51.5, -8.4], [54, -6.4]], 1, f.schuppe);
          M.zaehne(g, 13, 5.4, 55, 2.2, 11, 7.2, 0.04, 1, { f: f.zahn, seed: 8, fang: true });
          M.linie(g, [[8, 7], [20, 4.6], [38, 3], [54, 1.6]], 1.6, "rgba(10,2,2,.9)"); M.linie(g, [[8, 6], [20, 3.8], [38, 2], [53, 0.8]], 0.7, f.licht);
          /* Brauenwulst: zorniger Schatten über dem Auge */
          M.form(g, [[3, -15.5], [14, -17], [26, -13], [33, -8, 1], [24, -10.6], [12, -13.2]], { f: M.verlauf(g, 0, -17, 0, -9, [f.mittel, f.tief]), tief: 0, licht: f.licht, lb: 0.8, rand: 0.9 });
          for (const h of K.stacheln) M.horn(g, h[0], h[1], h[2], h[3], h[4], h[5], h[6], { f: M.verlauf(g, h[0], h[1], h[4], h[5], [f.hornD, f.horn, f.hornH]), licht: "rgba(255,236,200,.25)" });
        });
        /* ---------- Beine ---------- */
        T.schenkel = teil(-20, -24, F.bein[0] + 14, 24, g => M.form(g, [[-14, -4], [-4, -19], [14, -18], [F.bein[0] - 6, -10], [F.bein[0] + 7, -4], [F.bein[0] + 6, 6], [F.bein[0] - 8, 11], [10, 19], [-6, 16]], { f: M.verlauf(g, 0, -18, 0, 18, [f.hell, f.mittel, f.dunkel]), tief: 0.9, licht: f.licht, lb: 1.7, rand: 1.4, muster: () => M.schuppen(g, -16, -20, F.bein[0] + 8, 20, 4.2, "rgba(10,2,2,.5)", f.schuppe, 1.5, 61) }));
        T.schiene = teil(-12, -16, F.bein[1] + 10, 14, g => { M.horn(g, 0, 7, -7, 9, -11, 6, 7, { f: f.horn }); M.form(g, [[-8, -3], [0, -9.6], [14, -7.6], [F.bein[1], -5], [F.bein[1] + 6, 0], [F.bein[1], 5.4], [12, 7.6], [-3, 8.6]], { f: M.verlauf(g, 0, -9, 0, 9, [f.hell, f.mittel, f.dunkel]), tief: 0.6, licht: f.licht, lb: 1.3, rand: 1.3, muster: () => M.schuppen(g, -8, -10, F.bein[1] + 6, 9, 3, "rgba(10,2,2,.5)", f.schuppe, 1.5, 62) }); });
        T.pranke = teil(-14, -13, 30, 7, g => {
          for (const [x, l] of [[-6, 9], [6, 14], [12, 16], [17, 15]]) M.horn(g, x, -2.6, x + l * 0.65, -5.4, x + l * 0.9, 3.6, 5, { f: M.verlauf(g, x, 0, x + l, 3, [f.hornD, f.horn, f.hornH]), licht: "rgba(255,236,200,.4)", rand: 0.9 });
          M.form(g, [[-10, -2], [-6, -9.6], [4, -10.6], [14, -7], [20, -2.6], [18, 1], [6, 1.8], [-8, 1.8]], { f: M.verlauf(g, 0, -10, 0, 2, [f.mittel, f.dunkel]), tief: 0.5, licht: f.licht, lb: 1.2, rand: 1.2, muster: () => { M.schuppen(g, -10, -11, 20, 3, 2.8, "rgba(10,2,2,.5)", f.schuppe, 0, 63); for (const x of [2, 8, 14]) M.linie(g, [[x - 2, -9], [x + 1, -4], [x + 2, 1]], 0.9, "rgba(8,2,2,.6)"); } });
        });
        /* ---------- Flügelknochen ---------- */
        const kn = (l, w0, w1, dorn) => teil(-w0, -w0 - 2, l + w1 + (dorn ? 12 : 2), w0 + 2, g => { M.form(g, [[-w0 * 0.7, 0], [0, -w0 * 0.72], [l * 0.35, -w0 * 0.46], [l * 0.9, -w1 * 0.55], [l + w1 * 0.5, 0], [l * 0.9, w1 * 0.55], [l * 0.35, w0 * 0.5], [0, w0 * 0.7]], { f: M.verlauf(g, 0, -w0, 0, w0, [f.hell, f.mittel, f.dunkel]), tief: 0.45, licht: f.licht, lb: 1.2, rand: 1.1, muster: () => M.schuppen(g, -w0, -w0, l, w0, 3, "rgba(10,2,2,.45)", f.schuppe, 0.4, 71) }); if (dorn) M.horn(g, l, -1, l + 6, -4, l + 11, 0, 5, { f: f.hornH, rand: 0.9 }); });
        T.oberarm = kn(F.fl[0], 14, 9); T.unterarm = kn(F.fl[1], 10, 7, true);
        return T;
      }
    };

    /* ---------- Flügel: Knochen gemalt, Haut je Bild gespannt ---------- */
    function fluegel(c, B, T, sx, sy, P, hinten) {
      const L0 = F.fl[0], L1 = F.fl[1], sp = P[6], pt = (x, y, w, l) => [x + Math.cos(w * G2) * l, y + Math.sin(w * G2) * l];
      const el = pt(sx, sy, P[0], L0), hd = pt(el[0], el[1], P[1], L1), fi = []; for (let i = 0; i < 4; i++) { const p = pt(hd[0], hd[1], P[2 + i], F.finger[i] * sp); if (!B.luft && p[1] > -3) p[1] = -3 - i; fi.push(p); } if (!B.luft && hd[1] > -8) hd[1] = -8;
      const an = [sx - (hinten ? 30 : 40), sy + (hinten ? 16 : 24)]; /* hinterer Ansatz am Leib */
      const haut = new Path2D(); haut.moveTo(hd[0], hd[1]); haut.lineTo(fi[0][0], fi[0][1]);
      const buch = (a, b, t) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; haut.quadraticCurveTo(lerp(mx, hd[0], t), lerp(my, hd[1], t), b[0], b[1]); };
      const lerp = Z.U.lerp;
      buch(fi[0], fi[1], 0.3); buch(fi[1], fi[2], 0.3); buch(fi[2], fi[3], 0.28); buch(fi[3], an, 0.24); haut.lineTo(el[0], el[1]); haut.closePath();
      const R = Math.max(40, Math.hypot(fi[1][0] - hd[0], fi[1][1] - hd[1])), v = c.createRadialGradient(hd[0], hd[1], 6, hd[0], hd[1], R);
      const H = hinten ? F.hautH : F.haut; v.addColorStop(0, H[0]); v.addColorStop(0.55, H[1]); v.addColorStop(1, H[2]);
      c.fillStyle = v; c.fill(haut);
      if (B.stufe >= 1) {
        c.save(); c.clip(haut);
        /* Adern, zerrissener Saum, Widerschein von unten */
        c.strokeStyle = hinten ? "rgba(0,0,0,.3)" : F.hautAder; c.lineWidth = 0.8;
        for (let i = 0; i < 3; i++) for (let k = 1; k < 4; k++) { const a = fi[i], b = fi[i + 1], t = k / 4, ex = lerp(a[0], b[0], t), ey = lerp(a[1], b[1], t); c.beginPath(); c.moveTo(lerp(hd[0], ex, 0.12), lerp(hd[1], ey, 0.12)); c.quadraticCurveTo(lerp(hd[0], ex, 0.5) + 3, lerp(hd[1], ey, 0.5) + 5, lerp(hd[0], ex, 0.86), lerp(hd[1], ey, 0.86)); c.stroke(); }
        if (!hinten) { c.strokeStyle = F.saum; c.lineWidth = 5; c.globalAlpha *= 0.35; c.stroke(haut); c.globalAlpha /= 0.35; }
        c.restore();
        /* Löcher und Risse in der Haut: Himmel scheint durch */
        c.fillStyle = hinten ? "rgba(6,2,4,.55)" : "rgba(6,2,4,.8)"; for (const [i, u, w, r] of F.loecher) { const a = fi[i], b = fi[i + 1], ex = lerp(a[0], b[0], w), ey = lerp(a[1], b[1], w), x = lerp(hd[0], ex, u), y = lerp(hd[1], ey, u); c.beginPath(); c.ellipse(x, y, r * 1.9, r * 0.8, Math.atan2(ey - hd[1], ex - hd[0]), 0, PI * 2); c.fill(); }
      }
      c.strokeStyle = "rgba(6,1,3,.85)"; c.lineWidth = 1.2; c.lineJoin = "round"; c.stroke(haut);
      /* Finger: zulaufend, mit Kralle */
      for (let i = 0; i < 4; i++) { const p = fi[i], dx = p[0] - hd[0], dy = p[1] - hd[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = hd[0] + dx * 0.5 - nx * l * 0.05, my = hd[1] + dy * 0.5 - ny * l * 0.05; for (const [w, col] of [[3.4, "#080305"], [2.3, hinten ? F.knochenH : F.knochen]]) { c.fillStyle = col; c.beginPath(); c.moveTo(hd[0] + nx * w, hd[1] + ny * w); c.quadraticCurveTo(mx + nx * w * 0.7, my + ny * w * 0.7, p[0] + dx / l * 5, p[1] + dy / l * 5); c.quadraticCurveTo(mx - nx * w * 0.7, my - ny * w * 0.7, hd[0] - nx * w, hd[1] - ny * w); c.fill(); } }
      B.glied(c, T.oberarm, L0, sx, sy, el[0], el[1], hinten); B.glied(c, T.unterarm, L1, el[0], el[1], hd[0], hd[1], hinten);
    }

    /* ---------- Haltung: Ziele aus Lage, danach weich nachgeführt ---------- */
    function haltung(B) {
      const { L, u, atem } = B, H = {
        kx: F.ruhe[0] + Math.sin(u * 0.9) * 5, ky: F.ruhe[1] + Math.sin(u * 1.3) * 4, kw: 0, maul: 0.1 + 0.05 * atem, glut: 0.32 + 0.12 * Math.sin(u * 2.2), hub: 0, neig: 0, vorn: 0, hinten: 0, fl: "droh", fl2: "an", flk: 0.62 + 0.1 * atem, rate: 5,
        sx: F.schwanz.ziel[0], sy: F.schwanz.ziel[1], peit: 1, pranke: 0, prankeX: 0, zitter: 0, blick: 1
      };
      /* der Kopf hängt über dem Spieler und beugt sich zu ihm herab */
      const nah = B.cl((190 - Math.abs(B.px)) / 150, 0, 1), vor = B.px > 0; if (!L.ph && vor) { H.kx += nah * 10; H.ky += nah * 16 + B.cl((B.py + 40) * 0.25, -34, 0); }
      H.kw = Math.atan2(B.py - H.ky, B.cl(B.px, 60, 400) - H.kx) * 0.62;
      if (B.gang > 0.2) { H.neig += 0.02; H.ky += Math.sin(B.S.weg / 9) * 2.4; }
      const m = L.mv, ph = L.ph, k = L.k, stufeZorn = B.wut ? 1 : 0; H.glut += B.phase * 0.14 + stufeZorn * 0.25; H.maul += stufeZorn * 0.16;
      if (B.luft) { /* Flug: Beine angezogen, Schwingen schlagen */
        const w = Math.sin(u * 7.2); H.fl = w > 0 ? "hoch" : "tief"; H.fl2 = "weit"; H.flk = Math.abs(w); H.rate = 16; H.hub = -10 - w * 7; H.neig = -0.12 + B.cl(B.v / 900, -0.1, 0.2); H.kx = F.ruhe[0] + 26; H.ky = F.ruhe[1] + 26 + w * 4; H.kw = Math.atan2(B.py - H.ky, B.cl(B.px, 50, 400) - H.kx) * 0.8; H.vorn = 1; H.hinten = 1; H.sx = -186; H.sy = -58 + w * 16; H.peit = 1.6;
      }
      if (/^(odem|giftatem)$/.test(m)) {
        if (ph === "pre") { H.kx = 34; H.ky = F.ruhe[1] - 20; H.kw = -0.42; H.maul = 0.12 + 0.35 * k; H.glut = 0.5 + 1.1 * k; H.neig = -0.13; H.fl = "hoch"; H.flk = 0.75; H.zitter = k > 0.6 ? 1.6 : 0; H.rate = 6; H.blick = 0; }
        else if (ph === "act") { H.kx = F.maulX - 46; H.ky = -40; H.kw = 0.16 + Math.sin(u * 5) * 0.04; H.maul = 1; H.glut = 1.5; H.neig = 0.07; H.fl = "weit"; H.flk = 0.9; H.zitter = 1.3; H.rate = 15; H.blick = 0; }
        else { H.maul = 0.5 * (1 - k); H.ky += 40 * (1 - k); H.glut = 0.7; }
      } else if (/^(klauen)$/.test(m)) {
        /* bäumt sich auf und schlägt abwechselnd mit beiden Vorderpranken zu – jeder Hieb kommt von oben und trifft den Boden */
        if (ph === "pre") { H.neig = -0.34; H.hub = -16; H.pranke = 1.75; H.prankeX = 4; H.pranke2 = 0.7; H.prankeX2 = -4; H.kx -= 20; H.ky -= 20; H.maul = 0.45 + 0.3 * k; H.fl = "hoch"; H.flk = 0.8; H.rate = 8; }
        else if (ph === "act") { const w = (L.t % F.klaueT) / F.klaueT, nah = Math.floor(L.t / F.klaueT) % 2 === 0, ab = w < 0.5; H.neig = ab ? 0.09 : -0.08; H[nah ? "pranke" : "pranke2"] = ab ? 0 : 0.5; H[nah ? "prankeX" : "prankeX2"] = ab ? 50 : 34; H[nah ? "pranke2" : "pranke"] = ab ? 1.2 : 1.6; H[nah ? "prankeX2" : "prankeX"] = 10; H.kx += 22; H.ky += ab ? 40 : 18; H.maul = 0.95; H.rate = 26; }
        else { H.prankeX = 14 * (1 - k); H.ky += 16; }
      } else if (/^(schwanz|schwanzfeger|goldlawine)$/.test(m)) {
        if (ph === "pre") { H.sx = -120; H.sy = -150; H.neig = 0.07; H.ky += 22; H.peit = 2; H.rate = 7; H.maul = 0.3; }
        else if (ph === "act") { H.sx = m === "schwanzfeger" ? 60 - 260 * k : -190; H.sy = m === "schwanzfeger" ? -14 : -6; H.neig = -0.05; H.rate = 26; H.maul = 0.6; }
      } else if (/^(fluegel|abschuetteln|flammenkreis)$/.test(m)) {
        if (ph === "pre") { H.fl = "hoch"; H.flk = 1; H.neig = -0.17; H.hub = -8; H.ky -= 12; H.maul = 0.3; H.rate = 6; if (m === "flammenkreis") H.glut = 0.6 + k; }
        else if (ph === "act") { const w = Math.sin(L.t * 15); H.fl = w > 0 ? "hoch" : "tief"; H.fl2 = "weit"; H.flk = Math.abs(w); H.rate = 24; H.neig = -0.08 + w * 0.05; H.maul = 0.8; H.ky += 10; }
      } else if (/^(muenzregen|geysire|feuersturm|giftregen|glutmeteore|saeurefontaene|hortschmelze|nebelhinterhalt)$/.test(m) && ph !== "post") {
        /* Brüllen zum Himmel */
        const g = ph === "pre" ? k : 1; H.kx = 56; H.ky = F.ruhe[1] - 26; H.kw = -0.75 * g; H.maul = ph === "act" ? 1 : 0.3 + 0.3 * k; H.glut = 0.6 + 0.7 * g; H.neig += -0.12; H.blick = 0; H.zitter = ph === "act" ? 1 : 0; H.rate = 7; if (!B.luft) { H.fl = "hoch"; H.flk = 0.85; }
      } else if (/^(sturzflug|abflug|kronensturz)$/.test(m) && ph === "act" && B.luft && Math.hypot(B.v, B.vy) > 260) {
        /* Sturz: ein Speer aus Fleisch */
        H.fl = "sturz"; H.fl2 = "weit"; H.flk = 0.92; H.neig = B.cl(Math.atan2(B.vy, Math.abs(B.v) + 40) * 0.6, -0.4, 0.75); H.hub = 0; H.kx = F.ruhe[0] + 44; H.ky = -56; H.kw = 0.2; H.maul = 0.9; H.glut = 1.2; H.vorn = 0.4; H.pranke = 0.4; H.prankeX = 34; H.sx = -196; H.sy = -96; H.rate = 14; H.blick = 0;
      }
      if (B.auf < 1) { /* Auftritt: erst nur Augen, dann hebt sich ein Berg, zuletzt das Brüllen */
        const a = B.auf, h = B.glatt(a, 0.12, 0.5), r = B.glatt(a, 0.5, 0.62) * (1 - B.glatt(a, 0.94, 1)); H.hub = 26 * (1 - h); H.kx = B.lp(108, 58, h); H.ky = B.lp(-18, F.ruhe[1] - 22, h); H.kw = B.lp(0.05, -0.5, r); H.maul = r; H.fl = h < 0.6 ? "an" : "hoch"; H.fl2 = "an"; H.flk = h < 0.6 ? 1 : B.glatt(a, 0.4, 0.6); H.glut = 0.2 + 1.2 * r; H.zitter = r * 2.2; H.neig = -0.14 * r; H.rate = 9; H.blick = 0;
      }
      if (B.wandel >= 0) { const a = B.cl(B.wandel / 0.5, 0, 1); H.kx = 52; H.ky = F.ruhe[1] - 30 * a; H.kw = -0.8 * a; H.maul = a; H.fl = "hoch"; H.flk = 1; H.glut = 1.6; H.zitter = 2.6; H.neig = -0.2 * a; H.rate = 7; H.blick = 0; }
      if (B.betaeubt) { H.hub = 20; H.kx = 112; H.ky = -16 + 2 * atem; H.kw = 0.08; H.maul = 0.42 + 0.1 * atem; H.fl = "tief"; H.fl2 = "an"; H.flk = 0.45; H.glut = 0.25; H.neig = 0.05; H.rate = 5; H.vorn = 0; H.pranke = 0; H.blick = 0; H.peit = 0.3; }
      if (B.tot) { const a = B.totT; H.hub = 34 * B.glatt(a, 0.25, 0.9); H.kx = B.lp(64, 118, B.glatt(a, 0.5, 1.15)); H.ky = B.lp(F.ruhe[1] - 26, -9, B.ei(B.cl((a - 0.45) / 0.7, 0, 1))); H.kw = B.lp(-0.9, 0.12, B.glatt(a, 0.5, 1.1)); H.maul = a < 0.7 ? 1 : 0.5; H.fl = "tief"; H.fl2 = "hoch"; H.flk = B.glatt(a, 0.3, 1.2); H.glut = Math.max(0, 1.4 - a); H.zitter = a < 0.5 ? 2.5 : 0; H.neig = 0.08; H.peit = 0.2; H.rate = 9; H.blick = 0; H.sy = -6; H.vorn = 0; H.hinten = 0; }
      H.kx -= B.treffer * 12; H.kw -= B.treffer * 0.22;
      return H;
    }

    function zeichne(c, B) {
      const T = B.g.teile, H = haltung(B), z = B.ruhig ? 0 : H.zitter, R = B.still ? 0 : 1;
      const w = n => B.folge(n, H[n], H.rate), jit = () => (z && R ? (Z.R() - 0.5) * z : 0);
      const kx = w("kx") + jit(), ky = w("ky") + jit(), kw = B.feder("kw", H.kw, 90, 15), maul = B.folge("maul", H.maul, H.rate * 2.2), glut = B.folge("glut", H.glut, 6), hub = B.feder("hub", H.hub, 60, 11), neig = B.feder("neig", H.neig, 70, 13);
      const vorn = B.folge("vorn", H.vorn, 8), hint = B.folge("hinten", H.hinten, 8), pr = B.folge("pranke", H.pranke, H.rate * 1.3), prx = B.folge("prankeX", H.prankeX, H.rate * 1.3), pr2 = B.folge("pranke2", H.pranke2 || 0, H.rate * 1.3), prx2 = B.folge("prankeX2", H.prankeX2 || 0, H.rate * 1.3);
      const Zf = mische(FL[H.fl2], FL[H.fl], H.flk), P = B.S.fl || (B.S.fl = Zf.slice()); { const k = B.S.neu ? 1 : 1 - Math.exp(-H.rate * 1.1 * B.dt), q = mische(P, Zf, k); for (let i = 0; i < 7; i++) P[i] = q[i]; }
      const sxz = w("sx"), syz = w("sy");
      const bob = B.gang > 0.05 ? Math.abs(Math.sin(B.S.weg / F.schritt * PI * 2)) * 2.6 * B.gang : B.atem * 1.3, mx = 0, my = -F.stand + hub + bob, co = Math.cos(neig), si = Math.sin(neig);
      const am = (x, y) => [mx + x * co - y * si, my + x * si + y * co]; /* Punkt am Rumpf → Gestalt */
      const SCH = am(F.schulterF[0], F.schulterF[1]), HB = am(F.halsan[0], F.halsan[1]), SB = am(F.schwanzan[0], F.schwanzan[1]), VS = am(F.vorn[0], F.vorn[1]), HS = am(F.hinten[0], F.hinten[1]);
      /* Beine: Ziele am Boden bzw. angezogen im Flug */
      const bein = (n, S, vs, hoch, hinten, b, extraX, extraY) => {
        const s = B.schritt(n, vs, F.schritt, 13, hinten ? 0 : F.wucht), dx = b > 0 ? 6 : -5; let fx = S[0] + dx + s[0] + (extraX || 0) + (hinten ? 13 : 0), fy = -6 + s[1] + (extraY || 0) - (hinten ? 2 : 0);
        fx = B.lp(fx, S[0] + (b > 0 ? 6 : -26), hoch); fy = B.lp(fy, S[1] + (b > 0 ? 40 : 34), hoch);
        const q = B.knie(S[0], S[1], fx, fy, F.bein[0], F.bein[1], b);
        B.glied(c, T.schiene, F.bein[1], q[0], q[1], q[2], q[3], hinten); B.glied(c, T.schenkel, F.bein[0], S[0], S[1], q[0], q[1], hinten);
        B.an(c, T.pranke, q[2], q[3] + 4, B.lp(0, 0.7, hoch) + (extraY ? B.lp(0, -0.5, Math.min(1, -extraY / 40)) : 0), hinten); if (hoch < 0.3) B.spur("pranke" + n, q[2] + 8, q[3] + 6, 11, W.pranke);
      };
      /* --- hinten: ferner Flügel, ferne Beine, Schwanz --- */
      const PF = P.slice(); PF[0] += 9; PF[1] += 7; for (let i = 2; i < 6; i++) PF[i] += 7; PF[6] *= 0.94;
      fluegel(c, B, T, SCH[0] + 13, SCH[1] - 3, PF, true);
      bein("hf", [HS[0] + 4, HS[1] - 2], 0.5, hint, true, 1); bein("vf", [VS[0] + 5, VS[1] - 2], 0.25, vorn, true, -1, prx2, -pr2 * 46);
      /* Schwanz: Kurve mit laufender Welle */
      { const n = F.schwanz.n, q = B.bogen(SB[0], SB[1], SB[0] - 52 * co, SB[1] - 52 * si + 26, (SB[0] + sxz) / 2 - 20, Math.min(-7, syz * 0.4 - 4), sxz, syz, n); for (let i = 1; i <= n; i++) { const a = (i / n) * (i / n) * 9 * H.peit; q[i][0] += Math.cos(B.u * 1.9 - i * 0.5) * a * 0.5; q[i][1] = Math.min(-3.5, q[i][1] + Math.sin(B.u * 2.1 - i * 0.55) * a); }
        const e = q[n], v = q[n - 1]; B.an(c, T.schweif, e[0], e[1], Math.atan2(e[1] - v[1], e[0] - v[0])); B.spur("schweif", e[0], e[1], 9, W.schweif); for (let i = n - 1; i >= 0; i--) { c.save(); c.scale(1, 1); const a = q[i], b = q[i + 1]; glied(c, B, T.schwanz[i], F.schwanz.l / n, a, b, true, glut * 0.4); c.restore(); } }
      /* --- Mitte: Rumpf --- */
      bein("hn", HS, 0, hint, false, 1);
      c.save(); c.translate(mx, my); c.rotate(neig); c.scale(1 + B.atem * 0.008, 1 + B.atem * 0.012); B.teil(c, T.leib, false, glut * (0.75 + 0.25 * Math.sin(B.u * 3.4))); c.restore();
      /* Hals: Glieder vom Ansatz zum Kopf, S-förmig */
      const hr = F.halsw + neig, n = F.hals.n, hl = F.hals.l, gx = kx - Math.cos(kw) * 4, gy = ky - Math.sin(kw) * 4;
      const q = B.bogen(HB[0], HB[1], HB[0] + Math.cos(hr) * hl * 0.5, HB[1] + Math.sin(hr) * hl * 0.5, gx - Math.cos(kw) * hl * 0.36, gy - Math.sin(kw) * hl * 0.36 - 4, gx, gy, n);
      for (let i = 0; i < n; i++) { const wv = glut * (0.6 + 0.6 * Math.max(0, Math.sin(B.u * 5 - i * 0.7))) * (H.glut > 0.9 ? 1.15 : 0.7); glied(c, B, T.hals[i], hl / n, q[i], q[i + 1], false, wv); }
      kopf(c, B, T, kx, ky, kw, maul, glut); B.merkKopf(kx + Math.cos(kw) * 24, ky + Math.sin(kw) * 24 - 8); if (!/^(odem|giftatem)$/.test(B.L.mv)) B.spur("maul", kx + Math.cos(kw) * 46, ky + Math.sin(kw) * 46, 15, W.maul);
      /* --- vorn: nahes Vorderbein, naher Flügel --- */
      fluegel(c, B, T, SCH[0], SCH[1], P, false);
      bein("vn", VS, 0.75, vorn, false, -1, prx, -pr * 46);
      nebenher(c, B, H, kx, ky, kw, maul, glut);
    }
    /* Kettenglied: von a nach b, leicht überlappend; spiegelt nicht, wenn die Kette nach hinten läuft */
    function glied(c, B, Tl, len, a, b, rueck, gl) { const dx = b[0] - a[0], dy = b[1] - a[1]; c.save(); c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); c.scale(Math.max(0.5, Math.hypot(dx, dy) / len), rueck ? -1 : 1); B.teil(c, Tl, false, gl); c.restore(); }

    function kopf(c, B, T, x, y, w, maul, glut) {
      c.save(); c.translate(x, y); c.rotate(w - maul * 0.16); c.scale(F.kopfG, F.kopfG);
      const auf = maul * 0.62;
      c.save(); c.translate(2, 3); c.rotate(auf * 0.5); B.teil(c, T.rachen, false); c.restore();
      if (glut > 0.55 && maul > 0.1) { const a = Math.min(1, (glut - 0.4) * maul); B.danach(c, k => { k.globalCompositeOperation = "lighter"; Z.draw.glow(k, 16, 6, 13 + 16 * a, f.glutS, 0.75 * a); }); }
      c.save(); c.translate(1, 5); c.rotate(auf); B.teil(c, T.kiefer, false); c.restore();
      /* Geiferfäden zwischen den Zähnen */
      if (maul > 0.35 && B.stufe >= 1) { c.strokeStyle = f.geifer; c.lineWidth = 0.7; for (const [u, v] of [[24, 0.9], [38, 0.7]]) { const yy = Math.sin(auf) * u; c.beginPath(); c.moveTo(u, 7); c.quadraticCurveTo(u - 2 + Math.sin(B.u * 3 + u) * 1.4, 7 + yy * 0.6, u - 3, 5 + yy * v); c.stroke(); } }
      B.teil(c, T.kopf, false);
      /* Auge: Schlitz, der den Spieler verfolgt; glüht nach dem Licht */
      if (!B.tot || B.totT < 1.1) {
        const lid = B.auf < 1 ? B.glatt(B.auf, 0.02, 0.12) : B.betaeubt ? 0.35 : Math.sin(B.u * 0.9) > 0.997 ? 0.15 : 1, zorn = B.wut || B.wandel >= 0 || B.auf < 1 ? 1.5 : 1, a = B.tot ? Math.max(0, 1 - B.totT) : 1, da = B.cl((B.py - y) * 0.02, -1, 1);
        B.danach(c, k => {
          Z.draw.glow(k, 20.5, -8.6, 11 * zorn, f.augeS, 0.62 * a * lid);
          k.fillStyle = f.auge; k.beginPath(); k.moveTo(14.4, -9.4); k.quadraticCurveTo(20, -8.8 - 3.4 * lid, 26.4, -6.6); k.quadraticCurveTo(20, -8.8 + 3 * lid, 14.4, -9.4); k.globalAlpha *= a; k.fill();
          k.fillStyle = f.augeH; k.beginPath(); k.ellipse(20.6, -8.5, 2.9, 1.9 * lid, 0.2, 0, PI * 2); k.fill(); k.fillStyle = "#0a0204"; k.beginPath(); k.ellipse(21 + da * 0.3, -8.4 + da * 0.5, 0.8, 2.3 * lid, 0.1, 0, PI * 2); k.fill();
        });
      }
      c.restore();
    }
    /* Odem: gezackte Flammenzungen in drei Lagen vom Maul bis zum Ende der Gefahrenfläche, darüber Glut */
    function odem(c, B, x, y, len, st) {
      const u = B.u, gy = -1, H = 50, n = 7, form = (k, amp, sp) => {
        const L = len * k * st, h = H * (0.45 + 0.55 * k), P = new Path2D(), rand = p => B.lp(y, gy - h * 0.42, Math.min(1, p * 1.5)) - (6 + (h * 0.6 - 6) * Math.pow(p, 0.7)); P.moveTo(x, y - 7 * k);
        for (let i = 0; i < n; i++) { /* jede Zunge leckt nach vorn oben und fällt zurück */ const a = i / n, b = (i + 1) / n, z = 0.75 + 0.45 * Math.sin(u * sp + i * 2.4 + k * 4), xa = x + L * a, xb = x + L * b, sx = xb + 15 * z * b, sy = rand(b) - (5 + 12 * b) * z * amp; P.bezierCurveTo(xa + (xb - xa) * 0.4, rand(a) + 1, sx - 13, sy + 9, sx, sy); P.quadraticCurveTo(sx - 9, sy + 9, xb - 2, rand(b) + 5 + 3 * z); }
        for (let i = 0; i < 3; i++) { const yy = gy - h * 0.6 + (i + 0.6) * h * 0.24, z = 20 + 13 * Math.sin(u * sp * 0.9 + i * 2.1 + k * 3); P.quadraticCurveTo(x + L + z * 0.5, yy - 5, x + L + z, yy); P.quadraticCurveTo(x + L + z * 0.3, yy + 1, x + L - 7, yy + h * 0.13); }
        P.lineTo(x + L * 0.97, gy); P.lineTo(x + Math.min(L, 40), gy); P.quadraticCurveTo(x + 14, gy - 2, x, y + 7 * k); P.closePath(); return P; };
      B.danach(c, k => {
        k.globalAlpha *= 0.5; k.fillStyle = F.odem[0]; k.fill(form(1, 1, 13)); k.fillStyle = F.odem[1]; k.fill(form(0.84, 0.8, 17)); k.globalAlpha *= 1.25; k.fillStyle = F.odem[2]; k.fill(form(0.55, 0.55, 22));
        k.globalCompositeOperation = "lighter"; for (let i = 0; i < (B.stufe >= 2 ? 12 : 5); i++) { const p = (u * 1.9 + i / 12) % 1, q = Math.sin(i * 7.3 + u * 9) * 8 * p; Z.draw.glow(k, x + len * st * p, B.lp(y, gy - 18, Math.min(1, p * 1.6)) + q, 10 + 26 * p, p < 0.3 ? f.augeH : f.glutS, 0.34 * (1 - p * 0.7)); }
      });
      B.deckt = !B.still; for (let i = 0; i < 4; i++) B.licht(x + len * st * (i + 0.5) / 4, -20, 74, f.licht2, 0.62);
      B.funke(70, x + Z.R() * len * st, -10 - Z.R() * 40, { vx: 90 + Z.R() * 120, vy: -30 - Z.R() * 60, life: 0.7, size: 1.8, col: f.funke, kind: "ember", add: true, g: F.fall, drag: 0.97 });
    }
    /* Rauch aus den Nüstern, Geifer, Licht auf den Boden, Funken aus den Adern */
    function nebenher(c, B, H, kx, ky, kw, maul, glut) {
      if (/^(odem|giftatem)$/.test(B.L.mv) && (B.L.ph === "act" && ky > -84 || B.L.ph === "post" && B.L.k < 0.15)) odem(c, B, kx + Math.cos(kw + 0.1) * 46 * F.kopfG, ky + Math.sin(kw + 0.1) * 46 * F.kopfG + 3, F.maulX - 20 + F.odemW - (kx + 46), B.L.ph === "act" ? B.eo(B.cl(B.L.t / 0.26, 0.15, 1)) : 1 - B.L.k / 0.15);
      if (B.still) return; const nx = kx + Math.cos(kw) * 54 * F.kopfG, ny = ky + Math.sin(kw) * 54 * F.kopfG - 4, mx = kx + Math.cos(kw + 0.2) * 40, my = ky + Math.sin(kw + 0.2) * 40 + 4;
      B.licht(20, -F.stand + 14, 120, f.licht2, 0.16 + 0.2 * Math.min(1.5, glut)); B.licht(mx, my, 60 + 50 * maul * glut, f.licht2, 0.2 + 0.5 * maul * Math.min(1, glut));
      if (B.tot && B.totT > 1.2) return;
      if (B.stufe >= 1) {
        B.funke(9 + 12 * maul, nx, ny, { vx: 14 + maul * 20, vy: -8, life: 1.0, size: 2.6 + maul * 1.6, col: F.rauch, kind: "smoke", a: 0.4, g: -26, drag: 0.95 });
        B.funke(5 + 16 * Math.max(0, glut - 0.4) + 22 * maul * Math.max(0, glut - 0.6), mx, my, { vx: 30 + 60 * maul, vy: (Z.R() - 0.5) * 40, life: 0.7, size: 1.5, col: f.funke, kind: "ember", add: true, g: F.fall, drag: 0.96 });
        B.funke(4 + 8 * B.phase, (Z.R() - 0.5) * 110, -F.stand + 20 + (Z.R() - 0.5) * 50, { vx: 0, vy: -22, life: 0.9, size: 1.4, col: f.funke, kind: "ember", add: true, g: -16 });
      }
      if (H.fl2 === "weit" && !B.luft === false && B.S.f["hub'"] > 40) B.funke(26, (Z.R() - 0.5) * 160, -4, { vx: (Z.R() - 0.5) * 160, vy: -14, life: 0.7, size: 3.4, col: Z.dustCol || "#8a7a70", kind: "smoke", a: 0.5, drag: 0.93 });
    }
    BG.reg(id, { wucht: { heiss: f.licht2 }, bau: TEILE.bau, zeichne, hoehe: F.hoehe, breite: F.breite, mitte: 6, wende: 0.34, totDauer: 0, kopfR: 26, zonen: [[-60, -104, 60, -70]], kopf: { x: F.ruhe[0] + 16, y: F.ruhe[1] + 12, r: 46 } });
  }

  /* ======================= Die beiden Tiere ======================= */
  drache("themberchaud", {
    stand: 62, kopfG: 1.24, hoehe: 176, breite: 210, schritt: 62, wucht: 2.6, klaueT: 0.25, maulX: 138, odemW: 190, odem: ["#a01e08", "#ff6a14", "#ffd86a"], ruhe: [80, -128], fall: -30, rauch: "#3a2c2a",
    farben: { hell: "#a8321c", mittel: "#6e1810", dunkel: "#360a0a", tief: "#1c0506", licht: "rgba(255,150,90,.42)", unterlicht: "rgba(255,120,30,.4)", schuppe: "rgba(255,130,80,.24)", narbe: "#c86a50", platte: "#a8662c", platteD: "#4a2010", platteH: "#e0a050",
      horn: "#5c4636", hornD: "#1c1210", hornH: "#c8ac84", zahn: "#efe2c4", ader: "#ff9a30", auge: "#ffb020", augeH: "#fff2b0", augeS: "rgba(255,130,20,.95)", glutS: "rgba(255,130,30,.95)", geifer: "rgba(255,190,110,.6)", funke: "#ffa040", licht2: "#ff8a30" },
    haut: ["#4a0e0c", "#7a1c12", "#a83a18"], hautH: ["#220608", "#360a0a", "#4c1210"], hautAder: "rgba(30,4,4,.5)", saum: "#ff8a3a", knochen: "#7a2016", knochenH: "#2c0a0a", loecher: [[0, 0.72, 0.5, 5], [1, 0.8, 0.35, 4], [1, 0.55, 0.7, 2.6], [2, 0.84, 0.6, 5]],
    leib: {
      umriss: [[60, -24], [44, -41], [18, -48], [-14, -42], [-44, -41], [-68, -26], [-86, -8], [-84, 8], [-64, 26], [-36, 42], [0, 48], [32, 43], [56, 26], [70, 2]],
      bauch: [[68, 6], [62, 18], [53, 29], [42, 38], [29, 44], [15, 48], [0, 49], [-15, 48], [-30, 44], [-44, 37]], platte: 25,
      stachel: [[34, -43, 17], [18, -47, 20], [0, -46, 21], [-18, -42, 20], [-36, -42, 17], [-54, -35, 14], [-70, -23, 11]]
    },
    /* Goldmünzen, die im Bauch festgewachsen sind */
    schmuck: (g, M) => { const R = M.wuerfel(77); for (let i = 0; i < 26; i++) { const x = 58 - i * 4.2 + R() * 5, y = 30 + Math.sin(i * 0.24 + 0.3) * 13 - R() * 9, r = 1.8 + R() * 1.2; g.fillStyle = "#6a4210"; g.beginPath(); g.ellipse(x, y + 0.5, r, r * 0.8, R(), 0, PI * 2); g.fill(); g.fillStyle = "#f0bc48"; g.beginPath(); g.ellipse(x, y, r, r * 0.76, R(), 0, PI * 2); g.fill(); g.fillStyle = "rgba(255,250,210,.8)"; g.fillRect(x - r * 0.4, y - r * 0.4, r * 0.6, 0.6); } },
    hals: { n: 9, l: 92, w0: 43, w1: 24 }, halsan: [46, -16], halsw: -0.95, schwanz: { n: 12, l: 132, w0: 33, ziel: [-170, -30] }, schwanzan: [-72, -4],
    schweif: (g, M, f) => { M.horn(g, 2, -2, 10, -12, 20, -14, 8, { f: f.horn, licht: "rgba(255,230,190,.3)" }); M.horn(g, 2, 2, 10, 12, 20, 14, 8, { f: f.horn, licht: "rgba(255,230,190,.2)" }); M.horn(g, -2, 0, 16, -2, 32, 1, 10, { f: M.verlauf(g, 0, 0, 30, 0, [f.hornD, f.horn, f.hornH]), licht: "rgba(255,230,190,.4)" }); },
    kopf: {
      schaedel: [[-10, 4], [-12, -8], [-4, -18], [10, -22], [24, -17], [34, -11.4], [45, -10], [54, -8.6], [59, -3], [57, 2.6, 1], [40, 3.6], [22, 5.4], [10, 9], [0, 11]],
      hoerner: [[-2, -10, -26, -14, -46, -40, 10, 8], [2, -17, -22, -28, -34, -50, 11, 9], [-8, 0, -28, 0, -42, -14, 7, 5]],
      stacheln: [[-4, 6, -14, 10, -24, 6, 6], [10, 7, 2, 14, -8, 14, 5], [28, -15, 30, -22, 25, -26, 5], [46, -9, 49, -14, 45, -18, 4]]
    },
    schulterF: [22, -38], vorn: [36, 6], hinten: [-44, 2], bein: [38, 34], fl: [58, 70], finger: [150, 158, 138, 108]
  });

  drache("venomfang", {
    stand: 60, kopfG: 1.16, hoehe: 176, breite: 210, schritt: 66, wucht: 1.8, klaueT: 0.2, maulX: 136, odemW: 180, odem: ["#2e5a10", "#86c22a", "#e2f590"], ruhe: [82, -134], fall: 60, rauch: "#4a5a2a",
    farben: { hell: "#4e7c34", mittel: "#234a24", dunkel: "#0e2412", tief: "#06120a", licht: "rgba(214,240,130,.4)", unterlicht: "rgba(170,220,60,.22)", schuppe: "rgba(190,230,110,.2)", narbe: "#8aa860", platte: "#7c8a44", platteD: "#2c3a18", platteH: "#bcc878",
      horn: "#4e4a34", hornD: "#14140c", hornH: "#c8c49a", zahn: "#ece6c8", ader: "#b8e83a", auge: "#d8f040", augeH: "#fbffd0", augeS: "rgba(190,240,50,.95)", glutS: "rgba(170,230,50,.95)", geifer: "rgba(190,240,90,.75)", funke: "#b8e84a", licht2: "#a8d840" },
    haut: ["#1a3a1c", "#2e5a26", "#6a8a34"], hautH: ["#0a180c", "#122812", "#1e3a1a"], hautAder: "rgba(6,20,6,.5)", saum: "#c8e850", knochen: "#2e5a2a", knochenH: "#10240f", loecher: [[0, 0.8, 0.4, 7], [0, 0.6, 0.65, 3], [1, 0.76, 0.5, 6], [2, 0.7, 0.4, 4], [2, 0.88, 0.7, 5]],
    leib: { /* hager: hohe Schulter, eingefallene Flanke, Rippen */
      umriss: [[58, -20], [42, -38], [18, -45], [-12, -36], [-42, -35], [-66, -22], [-84, -6], [-82, 6], [-62, 18], [-36, 20], [-8, 24], [22, 34], [50, 26], [66, 4]],
      bauch: [[64, 6], [58, 17], [48, 26], [36, 32], [22, 34], [7, 30], [-8, 25], [-24, 22], [-40, 20]], platte: 17,
      stachel: [[34, -40, 21], [20, -44, 25], [4, -42, 25], [-12, -37, 22], [-28, -35, 19], [-44, -33, 16], [-60, -26, 13]]
    },
    hals: { n: 10, l: 104, w0: 33, w1: 18 }, halsan: [45, -14], halsw: -1.05, schwanz: { n: 13, l: 146, w0: 25, ziel: [-184, -40] }, schwanzan: [-72, -3],
    schweif: (g, M, f) => { M.form(g, [[-2, 0], [8, -13], [16, -6], [32, 0, 1], [16, 6], [8, 13]], { f: M.verlauf(g, 0, -12, 0, 12, [f.hell, f.dunkel]), tief: 0.4, licht: f.licht, lb: 1.2 }); },
    kopf: {
      schaedel: [[-9, 3], [-11, -6], [-4, -15], [10, -19], [24, -14.6], [36, -9.4], [48, -8.6], [57, -7], [61, -2], [58, 2.4, 1], [40, 3], [22, 5], [10, 8], [0, 9]],
      hoerner: [[0, -15, -26, -18, -52, -34, 8, 9], [-6, -4, -30, -2, -50, -14, 6, 6]],
      stacheln: [[-4, 5, -14, 8, -23, 4, 5], [10, 6, 2, 12, -7, 11, 4], [52, -7, 57, -16, 51, -22, 6]],
      /* Kamm: aufgestellte Haut zwischen Stacheln, vom Scheitel den Nacken hinab */
      kamm: (g, M, f) => { const s = [[22, -15, 26, -30], [12, -18, 10, -40], [2, -16, -8, -44], [-6, -11, -26, -42], [-9, -4, -38, -30]]; const P = new Path2D(); P.moveTo(24, -14); for (let i = 0; i < s.length; i++) { const a = s[i]; if (i) { const b = s[i - 1]; P.quadraticCurveTo((a[2] + b[2]) / 2 + 3, (a[3] + b[3]) / 2 + 9, a[2], a[3]); } else P.lineTo(a[2], a[3]); } P.lineTo(-9, 0); P.closePath(); g.fillStyle = M.verlauf(g, 0, -10, 0, -44, ["#1a3a1c", "#4a7a2a", "#a8c040"]); g.fill(P); g.strokeStyle = "#0a1408"; g.lineWidth = 1; g.stroke(P); for (const a of s) M.horn(g, a[0], a[1], (a[0] + a[2]) / 2 + 2, (a[1] + a[3]) / 2, a[2], a[3], 3.4, { f: f.horn, rand: 0.6 }); }
    },
    schulterF: [22, -36], vorn: [36, 2], hinten: [-44, 0], bein: [37, 34], fl: [60, 74], finger: [162, 164, 140, 106]
  });
})();
