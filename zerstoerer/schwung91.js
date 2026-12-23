/* Glut und Asche · W91 Schwung: Animationen für das Finale (schwung91.js)

   Was die Bildfolgen gezeigt haben (Kontaktbögen unter test/w91/vergleich):
   1. Barradin, Friedrich und Echo als spielbare Helden waren nur die Lager-Figuren, als Ganzes verschoben: Barradin lief
      Laute spielend wie eine Statue, Echo saß beim Laufen auf ihrem Goldsack, Beine bewegten sich nicht, im Sprung keine
      Haltung, die Waffe erschien nur im Schlag – ohne Arm, in zwei festen Winkeln. Jetzt laufen die Gefährten im vollen
      Bewegungs-Gerüst von Ezekiel (Laufzyklus mit Fußbahn, Absprung/Streckung/Landefeder, Rolle, Ausholen–Durchziehen–
      Nachschwung je Waffe mit Wischspur, Treffer-Zucken, Tod, Umhang-Physik, Blick zu Gegnern) – mit eigenem Kopf,
      eigener Kleidung und Erkennungsstück: nach den Bildern auf der Seite: Barradin mit kupferroten Locken und Laute auf dem
      Rücken, Friedrich mit langem Haar, Bart, Pelzkragen und Köcher, Echo mit Geweih, weißem Haar und weißer Robe. Ezekiels Glutadern, Dornen und Hornglut
      bleiben Ezekiel vorbehalten.
   2. Eigene Haltungen der Gefährten: Barradin schlägt beim Spottlied die Laute vor der Brust an (0,75 s, Waffe kurz
      weggesteckt) und tanzt bei „Inspiration“ mit der Faust in der Luft; Echo gleitet mit weit ausgebreiteten Armen und
      nachschleppenden Beinen; Friedrich hält nach 3 s Stillstand Ausschau (Hand an der Stirn).
      Leerlauf: Barradin summt (Noten steigen auf), um Echo schweben Blätter – halbtransparent, über dem Kopf.
   3. Neue Waffe in der Hand (Aufheben, Kauf, Tausch) erschien bisher ohne jede Bewegung. Jetzt reißt die Figur sie kurz
      über den Kopf, dreht sie einmal und nimmt sie mit Glanz und kleinem Ring wieder in die Ruhehaltung (0,55 s; bricht
      sofort ab, sobald man angreift, rollt, klettert – reine Zeichnung, alle Helden).
   4. Boss besiegt: zu Blitz, Zeitlupe und Seelen (Bestand) drei Glutstöße aus dem Körper (Splitter fliegen, fallen,
      verglühen) und danach 1,5 s leiser Glutregen – zur Zeit des Bossfalls gibt es keine Gefahren mehr auf dem Feld.
   Spielmechanik (Trefferzonen, Zeiten, Bewegung) unverändert – nur Zeichnen.
   Leistung: Gefährten werden ohne Teile-Zwischenspeicher gezeichnet (eigene Farben); gemessen ≈ 0,2 ms je Zeichnung auf
   Handheld (wie Ezekiel mit Zwischenspeicher). Leerlauf-Teilchen, Aufheben-Glanz und Glutstöße nicht auf Grafikstufe 0.
   Abschalten: Einstellungen → Grafik & Leistung → „Gefährten voll animiert, Aufheben- und Boss-Momente“ (Z.settings.schwung91) – dann wieder die alten
   Lager-Figuren. „Bewegung reduzieren“ des Systems oder Bildschirmwackeln aus: keine Leerlauf-Teilchen, kein Drehen der Waffe,
   kein Tanz-Hüpfen, halb so viele Glutsplitter.
   Prüfhilfe: Z.schwung91.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.schwung91) return;
  const PI = Math.PI, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.schwung91 !== "boolean") Z.settings.schwung91 = true;
  const an = () => !Z.settings || Z.settings.schwung91 !== false;
  const ruhig = Z.U.ruhig;
  const low = Z.U.schlank;
  const stat = { gefaehrte: 0, leerlauf: 0, aufheben: 0, lied: 0, gleiten: 0, tanz: 0, ausschau: 0, boss: 0, f: 0, ms: 0, n: 0 };

  /* ---------- Zeichenhilfen ---------- */
  const { limb, circ, poly, ell, glatt, gesicht } = Z.draw; /* mit Kontur und Schattierung wie Ezekiel (mitTusche um drawPlayer) */
  function glowDot(c, x, y, r, col, a) {
    const pa = c.globalAlpha; c.globalAlpha = pa * a;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); c.globalAlpha = pa;
  }
  /* Miene aus dem Zustand: blinzeln, bei Treffer zusammengekniffen */
  const miene = (P, hurt, o) => { const sq = hurt > 0.3 || !!(P && P.dead); return Object.assign({ blinzelt: sq || !!(P && P.anim && P.anim.blink > 0), braue: sq ? -0.5 : 0 }, o, sq ? { laechelt: false } : null); };
  /* Ohr eines Elfen, spitz nach hinten */
  const elfenohr = (c, haut) => glatt(c, [-0.6, 1, -0.6, 1, -1, -0.8, -2.8, -2.4, -5, -3.4, -5, -3.4, -3.4, -0.8, -1.6, 1], haut);
  /* Pendel der Kopfbedeckung (Feder, Kapuzenzipfel) aus der Gerüst-Sekundärbewegung */
  const pend = (S, rotW, base) => base + ((S && S.hd) || 0) - (rotW || 0);

  /* ---------- Gefährten-Häute ---------- */
  const HAUT = {
    B: { id: "B", /* Barradin, wie auf seinem Bild (barradin.jpg): Elf, Barde – wilde kupferrote Locken, schwarzes Leder mit Gold, Laute auf dem Rücken */
      ez: { plate: "#2e2624", plate2: "#3e332e", edge: "#d8a648", leg: "#2a2226", leg2: "#372c2e", legB: "#1e181a", legB2: "#272022",
        guard: "#4a3620", guardB: "#322416", belt: "#d8a648", cloth: "#2e2624", cloth2: "#1e1816", tabLine: "#d8a648",
        armF1: "#2e2624", armF2: "#3e332e", armB1: "#1e1816", armB2: "#28201e", bracer: "#a87a32", bracerB: "#745220",
        hand: "#e8c0a0", handB: "#c89c7c" },
      cape: ["#8a3a2a", "#5a2418"],
      rumpf(c, p, glowK, time, hurt, part) {
        if (part === 2) return;
        const br = Math.sin(time * 2.2) * 0.15;
        /* Laute auf dem Rücken (hinter dem Rumpf); beim Spottlied vor der Brust (nach dem Wams gezeichnet) */
        const vorn = HAUT.B.lauteVorn;
        if (!vorn) { c.save(); c.translate(-4.6, -5.2); c.rotate(-0.95 + Math.sin(time * 2.4) * 0.03); laute(c); c.restore(); }
        /* Lederwams: Brust vorgewölbt, goldene Winkel, Ketten */
        glatt(c, [-4.2, 0.6, -4.7, -4, -5.2, -9.4, -3.6, -12.2, 3.4, -12.2, 5.4 - br, -9.6, 5, -5, 3.9, 0.6], EZ0().plate);
        glatt(c, [-1.8, 0.4, -4, 0.4, -4.5, -4.4, -5, -9.4, -3.4, -11.9, -1.8, -11.6, -2.2, -6], "#1e1816");
        for (let i = 0; i < 3; i++) { limb(c, 0, -9.4 + i * 2.9, 2.6, -7.6 + i * 2.9, 0.6, "#d8a648"); limb(c, 2.6, -7.6 + i * 2.9, 4.9 - i * 0.3, -9.2 + i * 2.9, 0.6, "#d8a648"); }
        limb(c, 2.5, -11.4, 2.7, -1.4, 0.35, "#8a6428"); circ(c, 2.6, -8.6, 0.75, "#ffd27a");
        limb(c, -3.2, -11.6, 4.4, -1.6, 0.9, "#7a5228");
        /* Stehkragen */
        poly(c, [-3, -11.4, 3.8, -11.6, 4.2, -14, 2.2, -13, -1.6, -13.2, -3.4, -14.2], "#3e332e"); limb(c, 1, -12.2, 3.2, -11, 0.5, "#e5b454");
        /* Gürtel mit Goldschnalle */
        limb(c, -4.4, -0.6, 4.2, -0.8, 1.6, "#4a3424"); ell(c, 3, -0.7, 1.1, 0.9, "#e5b454"); circ(c, 3, -0.7, 0.4, "#ffe08a");
        if (vorn) { c.save(); c.translate(2.2, -5); c.rotate(-0.62 + Math.sin(time * 14) * 0.04); laute(c); c.restore(); }
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2 || part === 3) return;
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        const w = Math.cos(pend(S, rotW, -PI * 0.5)) * 2.4, ROT = "#a8441a", HELL = "#d0702c";
        locken(c, [[-3.4, 3.2, 1.9], [-4.4 + w * 0.3, 0.6, 2.1], [-4.6 + w * 0.5, -2.4, 2.2], [-3 + w * 0.6, -4.8, 2.3]], ROT);
        gesicht(c, "#e8c0a0", miene(P, hurt, { laechelt: true, brauenfarbe: "#8a3a16", auge: "#3a5a26" }));
        elfenohr(c, "#e2b494"); circ(c, -1.3, 1.3, 0.4, "#ffd27a");
        locken(c, [[-1.8 + w * 0.4, -3.2, 1.8], [-0.6 + w * 0.7, -5 - Math.abs(w) * 0.1, 2.1], [1.6 + w * 0.8, -4.8, 1.9], [3 + w * 0.6, -3.5, 1.4]], ROT);
        locken(c, [[-2.4 + w * 0.5, -4.4, 1.1], [0.4 + w * 0.8, -5.2, 1.2], [2.2 + w * 0.7, -4, 0.9]], HELL, true);
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.2, 2.9, 2.3, "#3e332e", -0.2); ell(c, 0.4, -0.3, 1.8, 1.3, "#5a4a40", -0.2); limb(c, -2.4, 1.5, 2.5, 1.2, 0.6, "#e5b454"); limb(c, -2, -0.9, 1.6, -1.7, 0.5, "#d8a648"); },
      rolle(c, alpha, k) {
        poly(c, [2.4, -6, 6.4, -4, 6, -0.4, 2.6, -1], "#e8c0a0"); circ(c, 4.9, -3.2, 0.55, "#2a1a10");
        locken(c, [[-3, -6.6, 2.4], [0, -8, 2.6], [3, -7, 2.2], [-4.4, -4, 2]], "#a8441a"); locken(c, [[-1, -8.4, 1.2], [2, -7.8, 1.2]], "#d0702c", true);
      }
    },
    G: { id: "G", /* Friedrich, wie auf seinem Bild (friedrich.jpg): Waldläufer – langes braunes Haar, Bart, Pelzkragen, Lederweste, grüne Ärmel, Köcher */
      ez: { plate: "#5e4128", plate2: "#745236", edge: "#c8a060", leg: "#3a3020", leg2: "#4a4028", legB: "#2a2418", legB2: "#332c1e",
        guard: "#6a4a2a", guardB: "#4a3420", belt: "#6a4a2a", cloth: "#4a5a34", cloth2: "#33402a", tabLine: "#8a6a3a",
        armF1: "#4a5c34", armF2: "#5a6e40", armB1: "#33402a", armB2: "#3c4a30", bracer: "#6a4424", bracerB: "#4a301a",
        hand: "#e0b48c", handB: "#c0946c" },
      cape: ["#2f4524", "#1e2e18"],
      rumpf(c, p, glowK, time, hurt, part) {
        if (part === 2) return;
        const br = Math.sin(time * 2.2) * 0.15;
        /* Köcher auf dem Rücken, Pfeile ragen über die Schulter */
        c.save(); c.translate(-4.4, -8.6); c.rotate(-0.42);
        for (let i = 0; i < 3; i++) { limb(c, -0.8 + i * 0.8, -4, -1.2 + i * 1.1, -8.4, 0.5, "#c8a070"); poly(c, [-2 + i * 1.1, -8.2, -1.2 + i * 1.1, -10, -0.4 + i * 1.1, -8.2], i === 1 ? "#c03a2a" : "#e8e0d0"); }
        poly(c, [-1.7, -4.6, 1.7, -4.6, 1.4, 4.6, -1.4, 4.6], "#5a3a22"); limb(c, -1.7, -4.2, 1.7, -4.2, 0.7, "#7a5232");
        c.restore();
        glatt(c, [-4.2, 0.6, -4.7, -4, -5.2, -9.4, -3.6, -12.2, 3.4, -12.2, 5.4 - br, -9.6, 5, -5, 3.9, 0.6], EZ0().plate);
        glatt(c, [-1.8, 0.4, -4, 0.4, -4.5, -4.4, -5, -9.4, -3.4, -11.9, -1.8, -11.6, -2.2, -6], "#432d1b");
        limb(c, 2.5, -10.6, 2.8, -1.6, 0.4, "#33210f"); for (let i = 0; i < 4; i++) limb(c, 1.7, -9.6 + i * 2.1, 3.5, -9.2 + i * 2.1, 0.4, "#c8a060"); /* Schnürung */
        limb(c, -3.4, -11.6, 4.4, -1.4, 1, "#33210f"); circ(c, 0.4, -6.6, 0.6, "#c8a060");
        limb(c, -4.4, -0.6, 4.2, -0.8, 1.7, "#4a2e18"); ell(c, 3, -0.7, 1, 0.9, "#c8a060"); circ(c, -1.4, 0.6, 0.9, "#6a4a2a");
        /* Pelzkragen */
        for (let i = 0; i < 7; i++) { const x = -4.6 + i * 1.6; poly(c, [x - 1.1, -12.4, x - 0.9, -9.4 - (i % 2) * 0.9, x, -10.6, x + 0.9, -9.2 + (i % 2) * 0.6, x + 1.2, -12.4], i % 2 ? "#8a7458" : "#a48c6c"); }
        glatt(c, [-5.2, -11.6, -3.6, -13.6, 0, -13.4, 3.6, -13.6, 5.2, -11.4, 3, -11.2, -3, -11.2], "#96805f");
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2 || part === 3) return;
        const w = Math.cos(pend(S, rotW, PI / 2)) * 1.8;
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        glatt(c, [-1, -3.4, -3.6, -2.4, -4.4 - w * 0.2, 1, -4.6 - w * 0.6, 4.4, -3 - w * 0.8, 6, -1 - w * 0.5, 4.8, -0.6, 1], "#5a3a20"); /* Haar bis auf die Schultern */
        gesicht(c, "#e0b48c", miene(P, hurt, { mund: false, brauenfarbe: "#4a2e18", auge: "#4a5a2a" }));
        glatt(c, [-0.8, 0.8, 0.4, 1.5, 1.8, 1.3, 3.3, 1.5, 3.1, 3.2, 1.6, 4.3, -0.4, 3.4, -1.4, 1.8], "#6e4a2a"); limb(c, 2, 2.2, 3, 2 - (hurt > 0.3 ? -0.3 : 0.2), 0.45, "#3a2010"); /* Bart */
        glatt(c, [-3.7, 1, -3.8, -2.2, -2.2, -4.2, 0.8, -4.6, 3.2, -3.2, 3.4, -1.9, 1.4, -3, -0.4, -2.2, -1.4, -0.2, -2.2, 2.8, -3.4, 3.4], "#6e4826"); limb(c, -2.8, -2.6, -2.6, 2, 0.4, "#8a5e34"); limb(c, -1, -3.8, -1.8, -0.8, 0.4, "#8a5e34");
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.2, 2.9, 2.3, "#5a3c22", -0.2); ell(c, 0.3, -0.3, 1.9, 1.3, "#7a5634", -0.2); limb(c, -2.2, 1.5, 2.4, 1.2, 0.5, "#33210f"); circ(c, 0.6, 0.2, 0.4, "#c8a060"); },
      rolle(c, alpha, k) {
        poly(c, [2.4, -6, 6.4, -4, 6, -0.4, 2.6, -1], "#e0b48c"); glatt(c, [3, -1.8, 5.8, -1.4, 5, 0.8, 3, 0.4], "#6e4a2a"); circ(c, 4.9, -3.2, 0.5, "#2a1a10");
        glatt(c, [-5.4, -3.6, -3.6, -8, 1, -9, 5, -6.6, 5.4, -4.8, 2, -5.4, -1.6, -3], "#6e4826"); for (let i = 0; i < 4; i++) poly(c, [-5 + i * 1.8, -1.6, -4.4 + i * 1.8, 1.4, -3 + i * 1.8, -1.4], "#96805f");
      }
    },
    E: { id: "E", /* Echo, wie auf seinem Bild (echo.jpg): gehörnter Druide – weißes langes Haar und Bart, dunkles Geweih, weiße Robe, Pelzkragen, Kristallanhänger */
      ez: { plate: "#dcd8d0", plate2: "#ece8e0", edge: "#8a6a3a", leg: "#c4beb2", leg2: "#d8d2c6", legB: "#a09a8e", legB2: "#b2ac9e",
        guard: "#4a3a2e", guardB: "#34281f", belt: "#4a3426", cloth: "#dcd8d0", cloth2: "#b4aea2", tabLine: "#8a6a3a",
        armF1: "#dcd8d0", armF2: "#ece8e0", armB1: "#b0aa9e", armB2: "#beb8ac", bracer: "#4a3628", bracerB: "#34261c",
        hand: "#d0b49c", handB: "#ac9078" },
      cape: ["#cfc8bc", "#a8844e"],
      rumpf(c, p, glowK, time, hurt, part) {
        const pu = 0.6 + 0.4 * Math.sin(time * 2.6);
        if (part !== 2) {
          const br = Math.sin(time * 2.2) * 0.15, sw = Math.sin(time * 2.6) * 0.3 + (p && p.tab ? p.tab * 1.6 : 0);
          /* Robe mit Saum bis übers Knie */
          glatt(c, [-4.4, -0.6, 4, -0.6, 4.8 + sw * 0.5, 3, 5.6 + sw, 7, 5.6 + sw, 7, 2.6 + sw, 6.2, 0.2 + sw * 0.8, 7.4, -2.4 + sw * 0.6, 6.4, -5.6 + sw * 0.5, 6.6, -5.6 + sw * 0.5, 6.6, -4.8, 3], "#d2cdc3");
          for (const [a, b] of [[-3, -4], [-1, -1.4], [1.8, 2.4]]) limb(c, a, 0.8, b + sw * 0.7, 5.8, 0.45, "#a8a294");
          limb(c, 3.4, 0.6, 4.6 + sw, 6, 0.5, "#8a6a3a");
          glatt(c, [-4.2, 0.6, -4.7, -4, -5.2, -9.4, -3.6, -12.2, 3.4, -12.2, 5.4 - br, -9.6, 5, -5, 3.9, 0.6], EZ0().plate);
          glatt(c, [-1.8, 0.4, -4, 0.4, -4.5, -4.4, -5, -9.4, -3.4, -11.9, -1.8, -11.6, -2.2, -6], "#b4aea2");
          c.strokeStyle = "#8a6a3a"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(3.6, -10.4); c.quadraticCurveTo(1.8, -7, 2.8, -1.6); c.stroke();
          /* breiter Ledergürtel mit Beutel, eine Ranke mit Blättern */
          limb(c, -4.4, -0.8, 4.2, -1, 2, "#4a3426"); circ(c, 2.8, -0.9, 0.95, "#a89a84"); ell(c, -2.6, 1.2, 1.1, 1.5, "#5e4430");
          for (let i = 0; i < 3; i++) ell(c, -0.8 + i * 1.2, -0.2 + (i % 2 ? 0.5 : -0.4), 0.85, 0.5, i % 2 ? "#7ab060" : "#5a9a4a", 0.6 - i * 0.3);
          /* Pelzkragen und Kristall */
          for (let i = 0; i < 7; i++) { const x = -4.8 + i * 1.65; poly(c, [x - 1.1, -12.4, x - 1, -9 - (i % 2) * 1, x, -10.4, x + 0.9, -8.8 + (i % 2) * 0.7, x + 1.2, -12.4], i % 2 ? "#e8e4da" : "#f6f2ea"); }
          glatt(c, [-5.4, -11.4, -3.6, -13.6, 0, -13.4, 3.6, -13.6, 5.4, -11.2, 3, -11, -3, -11], "#f0ece2");
          limb(c, 0, -11, 2.2, -8, 0.3, "#8a8478"); poly(c, [2.2, -8.8, 3, -7.6, 2.2, -5.8, 1.4, -7.6], "#fff6e0");
        }
        if (part !== 1 && glowK > 0.05) glowDot(c, 2.2, -7.4, 4.5, "rgba(255,236,190,.6)", glowK * pu);
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2) return;
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        if (part !== 3) {
          const w = Math.cos(pend(S, rotW, PI / 2)) * 2, a = pend(S, rotW, 0) * 0.5 + Math.sin(time * 1.7) * 0.2, HAAR = "#ddd8ce", HORN = "#3e332c";
          geweih(c, HORN, a, true);
          glatt(c, [-0.8, -3.4, -3.8, -2.4, -5 - w * 0.2, 1.4, -5.6 - w * 0.7, 5, -4.4 - w, 7.4, -4.4 - w, 7.4, -2.8 - w * 0.6, 5.6, -1.4 - w * 0.4, 6.6, -0.6, 2], "#c4beb2"); /* langes Haar */
          gesicht(c, "#d0b49c", miene(P, hurt, { mund: false, brauenfarbe: "#e6e2d8", auge: "#5a7a3a", braue: 0.1 })); elfenohr(c, "#c8a48c");
          glatt(c, [-0.8, 1, 0.6, 1.6, 2, 1.3, 3.3, 1.5, 3.2, 3.6, 2.6, 6, 1.6, 7.4, 0.8, 5.6, -0.6, 3.8, -1.4, 2], HAAR); limb(c, 1.8, 3, 1.8, 6, 0.35, "#b4aea2"); limb(c, 2.1, 2.2, 3, 2, 0.45, "#8a5a4a"); /* Bart */
          glatt(c, [-3.8, 2.4, -3.9, -1.8, -2.4, -4, 0.6, -4.4, 3, -3, 3.3, -1.8, 1, -2.8, -0.6, -1.8, -1.8, 0.6, -2.4, 3.6], HAAR); limb(c, -2.8, -2.4, -3, 2.4, 0.4, "#f4f0e8");
          geweih(c, HORN, a, false);
        }
        if (part !== 1 && glowK > 0.05 && hurt < 0.3) glowDot(c, 2, -0.5, 2.6, "rgba(160,220,110,.45)", glowK * 0.6);
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.3, 2.8, 2.2, "#dcd8d0", -0.2); for (let i = 0; i < 5; i++) poly(c, [-2.6 + i * 1.1, -1.6 + Math.abs(i - 2) * 0.3, -2.4 + i * 1.1, 0.9 + (i % 2) * 0.7, -1.2 + i * 1.1, -1.4 + Math.abs(i - 2) * 0.3], i % 2 ? "#e4e0d6" : "#f6f2ea"); },
      rolle(c, alpha, k) {
        c.save(); c.translate(1, -5); geweih(c, "#3e332c", 0, true); geweih(c, "#3e332c", 0, false); c.restore();
        poly(c, [2.4, -6, 6.4, -4, 6, -0.4, 2.6, -1], "#d0b49c"); circ(c, 4.9, -3.2, 0.5, "#2a3a1a"); glatt(c, [3, -1.6, 5.8, -1.2, 4.6, 2.4, 2.6, 1], "#ddd8ce"); glatt(c, [-5, -3, -3.4, -7.6, 1, -8.4, 4.6, -6, 2, -5.2, -1, -2.6], "#ddd8ce");
      }
    }
  };
  /* Lockenkopf aus Büscheln [x, y, r]: jedes ein kleiner Wirbel mit Spitze; ohne Rand = Glanzlichter */
  function locken(c, L, col, glanz) {
    for (const [x, y, r] of L) {
      if (glanz) { c.strokeStyle = col; c.lineWidth = 0.55; c.lineCap = "round"; c.beginPath(); c.arc(x, y, r * 0.7, PI * 0.9, PI * 1.9); c.stroke(); continue; }
      glatt(c, [x - r, y + r * 0.5, x - r * 1.2, y - r * 0.5, x - r * 0.4, y - r * 1.1, x - r * 0.5, y - r * 1.7, x - r * 0.5, y - r * 1.7, x + r * 0.6, y - r * 1.1, x + r * 1.2, y - r * 0.2, x + r * 0.6, y + r * 0.8], col);
    }
  }
  /* Geweih: zwei Stangen mit Sprossen, Blätter wiegen sich (a); hinten = die abgewandte Stange */
  function geweih(c, col, a, hinten) {
    const P = hinten ? [[1.2, -3, 4.2, -5.4, 5.6, -9.8], [3.8, -5.6, 6.8, -6.2], [5, -7.6, 7.6, -9.2]] : [[-1.4, -3, -5.2, -5, -6.6, -10], [-4.6, -5.2, -7.8, -5.4], [-6, -7.4, -8.8, -8.8], [-3.2, -4, -3.4, -7.2]];
    for (const [k, q] of P.entries()) { const w = k ? 0.85 : 1.5; if (q.length === 4) { limb(c, q[0], q[1], q[2], q[3], w, col); continue; } let x = q[0], y = q[1]; for (let i = 1; i <= 5; i++) { const u = i / 5, v = 1 - u, X = v * v * q[0] + 2 * u * v * q[2] + u * u * q[4], Y = v * v * q[1] + 2 * u * v * q[3] + u * u * q[5]; limb(c, x, y, X, Y, w * (1.1 - u * 0.4), col); x = X; y = Y; } }
    if (hinten) ell(c, 6.2, -10.2, 1, 0.55, "#5a9a4a", -0.5 + a); else { ell(c, -7, -10.4, 1.1, 0.6, "#7ab060", 0.4 + a); ell(c, -8.4, -5.6, 0.8, 0.45, "#7ab060", 0.9 + a); }
  }
  const EZ0 = () => Z.w91EZ || {};
  function laute(c) {
    limb(c, 2.4, 0, 12.4, 0, 1.3, "#6a4a2a"); limb(c, 11.6, 0, 13.6, 0, 1.8, "#4a2a1a");
    ell(c, 0, 0, 4.2, 3.2, "#8a5424"); ell(c, -0.3, 0, 3.4, 2.5, "#c08040"); circ(c, 0.6, 0, 1, "#3a2010");
    limb(c, -2.4, -0.4, 11.8, -0.4, 0.2, "rgba(255,240,200,.7)"); limb(c, -2.4, 0.4, 11.8, 0.4, 0.2, "rgba(255,240,200,.7)");
  }

  /* ---------- Gefährten ins Gerüst ---------- */
  const heldVon = P => {
    if (!an() || !P || P !== Z.player || !Z.run || !Z.level || Z.level.hub) return null;
    const h = Z.run.hero; return HAUT[h] ? h : null;
  };
  Z.haken.aussen("drawPlayer", "w91-gefaehrten", function (a, weiter) {
    const c = a[0], P = a[1], h = heldVon(P);
    if (!h || !c || !Z.w91EZ) return weiter(a);
    const H = HAUT[h], EZ = Z.w91EZ, alt = {}, run = Z.run, held0 = run.hero, spr0 = Z.sprOff, cape0 = Z.capeCol;
    const t0 = performance.now();
    for (const k in H.ez) { alt[k] = Object.prototype.hasOwnProperty.call(EZ, k) ? EZ[k] : undefined; EZ[k] = H.ez[k]; }
    const eigenerUmhang = cape0 && cape0[0] && cape0[0] !== "#8a1414";
    Z.w91haut = H; run.hero = "Z"; Z.sprOff = true; if (!eigenerUmhang) Z.capeCol = H.cape;
    let r;
    try { r = weiter(a); }
    finally {
      for (const k in alt) { if (alt[k] === undefined) delete EZ[k]; else EZ[k] = alt[k]; }
      Z.w91haut = null; run.hero = held0; Z.sprOff = spr0; Z.capeCol = cape0;
      stat.gefaehrte++; stat.ms += performance.now() - t0; stat.n++;
    }
    try { leerlauf(c, P, h, a[2]); } catch (err) { if (!stat.f++) console.error("W91", err); }
    return r;
  });
  /* Boss-Zerbersten läuft unabhängig vom Helden: jede Bildzeichnung des Spielers prüft einmal */
  Z.haken.aussen("drawPlayer", "w91-boss", function (a, weiter) {
    const r = weiter(a);
    if (a[1] === Z.player) try { bossTick(performance.now() / 1000); /* Echtzeit: die Zeitlupe des Bossfalls dehnt sonst alles */ } catch (err) { if (!stat.f++) console.error("W91", err); }
    return r;
  });

  /* ---------- Haltungen: Gefährten und Waffe-Aufheben-Schwung (über Z.w91pose aus figuren.js) ---------- */
  const PZ = new WeakMap(), TMP = {};
  const cl = Z.U.clamp, lp = Z.U.lerp;
  const eo = Z.U.easeOut, eio = Z.U.easeInOut;
  const FL = 0.55; /* Dauer des Aufheben-Schwungs */
  function waffeZeigen(T, P, WI, setH, s, sl, dt, frei) {
    /* neue Waffe in der Hand → kurzer Schwung über dem Kopf */
    if (Z.level !== s.lv || P.dead || !Z.level) { s.lv = Z.level; s.a1 = sl.a1; s.a2 = sl.a2; }
    else for (const k of ["a1", "a2"]) {
      if (sl[k] === s[k]) continue;
      s[k] = sl[k];
      const d = sl[k] && Z.WEAPONS && Z.WEAPONS[sl[k].id];
      if (d && d.icon && d.kind !== "shield") { s.fl = 0; s.d = d; s.glint = 0; stat.aufheben++; }
    }
    if (s.fl < FL) {
      if (!frei) s.fl = 9;
      else {
        const k = s.fl / FL, d = s.d;
        const hoch = k < 0.3 ? eo(k / 0.3) : k < 0.75 ? 1 : 1 - eio((k - 0.75) / 0.25);
        setH(TMP, "F", -PI / 2 + 0.3, -0.2);
        T.hFx = lp(T.hFx, TMP.hFx, hoch); T.hFy = lp(T.hFy, TMP.hFy, hoch);
        T.lean -= 0.1 * hoch; T.head -= 0.22 * hoch; T.blendD = 0.04;
        WI.icon = d.icon; WI.col = d.col || WI.col; WI.icon2 = null; WI.grip2 = null; WI.punchBack = false;
        const spin = ruhig() ? 0 : k < 0.3 ? 0 : k < 0.75 ? eio((k - 0.3) / 0.45) * PI * 2 : PI * 2;
        WI.ang = lp(WI.ang, -PI / 2 + 0.25, hoch) + spin;
        if (k >= 0.72 && !s.glint && !low() && Z.fx && Z.fx.burst) {
          s.glint = 1;
          const x = P.x + P.w / 2 + P.face * 3, y = P.y - 4;
          Z.fx.burst(x, y, 6, { col: [d.col || "#ffd27a", "#fff4dc"], sp: 55, life: 0.32, size: 1.5, kind: "spark", add: true });
          if (Z.fx.ring) Z.fx.ring(x, y, 9, "#ffe0a0", 0.25, 1);
        }
        s.fl += dt;
      }
    }
  }
  function spottPose(T, P, time, WI, setH, s, dt, frei, H) {
    /* Barradins Spottlied: Laute nach vorn, kräftig anschlagen (0,75 s Bild, der Spielzug selbst bleibt kurz) */
    if (H.id === "B") {
      const a = P.act;
      if (a && a.type === "skill" && a.it && a.it.id === "spottlied" && a !== s.liedAct) { s.liedAct = a; s.lied = 0; stat.lied++; }
      const an2 = s.lied != null && s.lied < 0.75 && !P.dead && !(P.rollT > 0) && !P.climbing && !P.ledge && !(a && a !== s.liedAct);
      H.lauteVorn = an2;
      if (an2) {
        const sch = ruhig() ? 0 : Math.sin(time * 30);
        T.hFx = 2.4 + sch * 0.9; T.hFy = 4.6 + sch * 0.5; T.hBx = 7.6; T.hBy = -0.6; T.eB = 1;
        T.head = -0.22 + (ruhig() ? 0 : Math.sin(time * 12) * 0.07); T.lean = Math.min(T.lean, 0.02); T.blendD = 0.05;
        WI.icon = null; WI.icon2 = null; WI.grip2 = null; WI.shieldBack = WI.shieldBack || null;
        s.lied += dt;
      }
    }
    const ruht = P.onGround && frei && Math.abs(P.vx) < 8 && !(P.hurtT > 0);
    s.still = ruht ? s.still + dt : 0;
    if (H.id === "E" && !P.koop /* W93: Spieler 2 gleitet nicht */ && !P.onGround && frei && P.vy > 0 && P.vy <= 75 && Z.input && Z.input.held && Z.input.held.jump) {
      /* Echo gleitet: Arme weit, Beine schleppen nach */
      T.key = "w91glide"; T.blendD = 0.12; T.lean = 0.3; T.head = -0.12; T.tab = -0.6;
      setH(T, "F", -0.35 + Math.sin(time * 5) * 0.08, 0.3); setH(T, "B", -2.5 - Math.sin(time * 5) * 0.08, -0.3);
      T.fFx = 1; T.fFy = -1.6; T.fBx = -4.4; T.fBy = -2.6; T.toeF = 0.6; T.toeB = 0.9;
      stat.gleiten++;
    } else if (H.id === "B" && P.st && P.st.dance > 0 && P.onGround && frei && Math.abs(P.vx) < 30) {
      /* Barradins Inspiration: kleiner Siegestanz, Faust in die Luft */
      const b = Math.sin(time * 8), w = ruhig() ? 0 : 1;
      T.key = "w91tanz"; T.blendD = 0.06; WI.grip2 = null; /* Zweihänder kurz einhändig: die hintere Faust ist frei */
      T.hy += -Math.abs(b) * 1.1 * w; T.lean = 0.04 + Math.sin(time * 4) * 0.12 * w; T.head = -0.15;
      setH(T, "B", -PI / 2 - 0.35 + b * 0.25 * w, -0.5);
      T.fFy = -Math.max(0, b) * 1.4 * w; T.fBy = -Math.max(0, -b) * 1.4 * w;
      stat.tanz++;
    } else if (H.id === "G" && s.still > 3) {
      /* Friedrich hält Ausschau: Hand an die Stirn, Blick in die Ferne */
      const q = (s.still - 3) % 8, k = q < 2.4 ? Math.sin(cl(q / 2.4, 0, 1) * PI) : 0;
      if (k > 0.01) {
        const kk = Math.min(1, k * 1.6);
        T.hFx = lp(T.hFx, 3.6, kk); T.hFy = lp(T.hFy, -6.6, kk); T.head = lp(T.head, -0.14, kk); T.lean = lp(T.lean, 0.0, kk);
        if (WI.icon) WI.ang = lp(WI.ang, -0.4, kk);
        stat.ausschau++;
      }
    }
  }
  Z.w91pose = function (T, P, time, S, WI, setH) {
    if (!an() || !P || typeof time !== "number") return;
    let s = PZ.get(P);
    const sl = P.slots || {};
    if (!s) { s = { lt: time, a1: sl.a1, a2: sl.a2, lv: Z.level, fl: 9, d: null, still: 0, glint: 0 }; PZ.set(P, s); }
    const dt = cl(time - s.lt, 0, 0.1); s.lt = time;
    const frei = !P.dead && !P.act && !(P.rollT > 0) && !P.climbing && !P.ledge && !P.grabbed && !(P.drinkT > 0);
    waffeZeigen(T, P, WI, setH, s, sl, dt, frei);
    /* Gefährten-Haltungen (nur während eine Gefährten-Haut gezeichnet wird) */
    const H = Z.w91haut; if (!H) return;
    spottPose(T, P, time, WI, setH, s, dt, frei, H);
  };

  /* ---------- Boss-Zerbersten: drei Glutstöße aus dem Körper, danach Glutregen ---------- */
  let bossFx = null;
  function bossTick(time) {
    const b = Z.boss;
    if (!b || !Z.bossDefeated || !an()) { if (!b || !Z.bossDefeated) bossFx = null; return; }
    if (!bossFx || bossFx.b !== b) { if (bossFx && bossFx.b === b) return; bossFx = { b, t0: time, n: 0, regen: 0 }; stat.boss++; }
    if (low() || !Z.fx || !Z.fx.burst || typeof time !== "number") return;
    const t = time - bossFx.t0, cx = b.x + b.w / 2, cy = b.y + b.h / 2, few = ruhig() ? 0.5 : 1;
    const col = [b.def && b.def.c || "#6a5a50", "#ffb050", "#ffd27a"];
    while (bossFx.n < 3 && t >= bossFx.n * 0.28) {
      const i = bossFx.n++, px = cx + (Math.random() - 0.5) * b.w * 0.6, py = cy + (Math.random() - 0.5) * b.h * 0.5;
      /* Splitter fliegen, fallen und verglühen (halbtransparent, kurz) */
      Z.fx.burst(px, py, Math.round((10 + i * 4) * few), { col, sp: 150 + i * 40, up: 60, life: 0.9, size: 3, kind: "spark", g: 420, add: true });
      if (Z.fx.ring) Z.fx.ring(px, py, 24 + i * 14, "#ffc070", 0.35, 2);
    }
    if (t > 0.6 && t < 2.2) {
      bossFx.regen += Math.max(0, Math.min(0.1, time - (bossFx.lt || time))) * 22 * few;
      while (bossFx.regen >= 1) {
        bossFx.regen--;
        Z.fx.p({ x: cx + (Math.random() - 0.5) * Math.max(80, b.w * 2), y: b.y - 30 - Math.random() * 40, vx: (Math.random() - 0.5) * 12, vy: 30 + Math.random() * 30,
          life: 1.2, size: 1.6, col: Math.random() < 0.5 ? "#ffb050" : "#ffd27a", kind: "glow", g: 40, drag: 0.98, add: true, a: 0.7 });
      }
    }
    bossFx.lt = time;
  }

  /* ---------- Leerlauf mit Charakter ---------- */
  const LL = new WeakMap();
  function leerlauf(c, P, h, time) {
    let s = LL.get(P); if (!s) { s = { still: 0, lt: time }; LL.set(P, s); }
    const dt = Math.max(0, Math.min(0.1, (time || 0) - s.lt)); s.lt = time || 0;
    const ruht = P.onGround && !P.dead && !P.act && Math.abs(P.vx) < 8 && !(P.rollT > 0) && !P.climbing && !P.ledge && !(P.hurtT > 0);
    s.still = ruht ? s.still + dt : 0;
    if (s.still < 1.6 || low() || ruhig() || typeof time !== "number") return;
    const k = Math.min(1, (s.still - 1.6) / 0.8), cx = P.x + P.w / 2, top = P.y - 2;
    stat.leerlauf++;
    c.save();
    if (h === "B") { /* summende Noten steigen auf */
      for (let i = 0; i < 2; i++) {
        const q = (time * 0.45 + i * 0.5) % 1, nx = cx + P.face * (3 + q * 7) + Math.sin(q * 8 + i) * 1.6, ny = top - 2 - q * 14;
        c.globalAlpha = k * Math.sin(q * PI) * 0.75;
        circ(c, nx, ny, 1, "#ffd27a"); limb(c, nx + 0.9, ny, nx + 0.9, ny - 3.4, 0.45, "#ffd27a"); if (i) limb(c, nx + 0.9, ny - 3.4, nx + 2.4, ny - 2.6, 0.45, "#ffd27a");
      }
    } else if (h === "E") { /* Blätter schweben um Echo */
      for (let i = 0; i < 3; i++) {
        const q = time * 0.7 + i * 2.1, r = 9 + Math.sin(q * 0.8) * 2;
        c.globalAlpha = k * (0.45 + 0.25 * Math.sin(q * 1.3));
        ell(c, cx + Math.cos(q) * r, P.y + 10 + Math.sin(q) * r * 0.45 - i * 3, 1.2, 0.6, i % 2 ? "#7ab060" : "#a8c070", q * 1.7);
      }
    }
    c.restore();
  }

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  Z.menue.haken({ wo: "graphics", k: "w91", s: "schwung91", unter: ['[data-w80]', '[data-cap]'],
    text: ["Gefährten voll animiert, Aufheben- und Boss-Momente", "Fully animated companions, pickup and boss moments"],
    info: ["Barradin, Friedrich und Echo laufen, springen und schlagen mit eigener Bewegung statt als Lager-Figur; eigene Gesten (Spottlied, Gleiten, Ausschau); neue Waffen werden kurz geschwungen, besiegte Bosse zerbersten in Glut. Ändert nur das Bild.", "Barradin, Friedrich and Echo run, jump and strike with their own motion instead of as camp figures; own gestures (mocking song, gliding, lookout); new weapons get a short flourish, defeated bosses burst into embers. Only changes the picture."] });

  Z.schwung91 = {
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), msJe: stat.n ? +(stat.ms / stat.n).toFixed(3) : 0 }, stat),
    haut: h => (HAUT[h] ? Object.keys(HAUT[h]) : null),
    hautObj: h => HAUT[h] || null, /* W93: Häute für Spieler 2 (gefaehrten93.js) */
    reset: () => { for (const k in stat) stat[k] = 0; }
  };
})();
