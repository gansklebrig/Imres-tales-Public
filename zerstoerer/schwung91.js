/* Glut und Asche · W91 Schwung: Animationen für das Finale (schwung91.js)

   Was die Bildfolgen gezeigt haben (Kontaktbögen unter test/w91/vergleich):
   1. Barradin, Friedrich und Echo als spielbare Helden waren nur die Lager-Figuren, als Ganzes verschoben: Barradin lief
      Laute spielend wie eine Statue, Echo saß beim Laufen auf ihrem Goldsack, Beine bewegten sich nicht, im Sprung keine
      Haltung, die Waffe erschien nur im Schlag – ohne Arm, in zwei festen Winkeln. Jetzt laufen die Gefährten im vollen
      Bewegungs-Gerüst von Ezekiel (Laufzyklus mit Fußbahn, Absprung/Streckung/Landefeder, Rolle, Ausholen–Durchziehen–
      Nachschwung je Waffe mit Wischspur, Treffer-Zucken, Tod, Umhang-Physik, Blick zu Gegnern) – mit eigenem Kopf,
      eigener Kleidung und Erkennungsstück: Barradin mit Federhut und Laute auf dem Rücken, Friedrich mit Kapuze, Bart und
      Köcher, Echo mit Hörnern, Blätterranken, weißer Robe und Bernstein-Amulett. Ezekiels Glutadern, Dornen und Hornglut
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
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const ruhig = () => !!(mq && mq.matches) || !!(Z.settings && Z.settings.shake === 0);
  const low = () => !!(Z.gq && (Z.gq.lean || Z.gq.level === 0));
  const stat = { gefaehrte: 0, leerlauf: 0, aufheben: 0, lied: 0, gleiten: 0, tanz: 0, ausschau: 0, boss: 0, f: 0, ms: 0, n: 0 };

  /* ---------- Zeichenhilfen ---------- */
  function limb(c, x1, y1, x2, y2, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); }
  function poly(c, p, col) { c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }
  function ell(c, x, y, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, PI * 2); c.fill(); }
  function glowDot(c, x, y, r, col, a) {
    const pa = c.globalAlpha; c.globalAlpha = pa * a;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); c.globalAlpha = pa;
  }
  /* Augen: blinzeln, bei Treffer zusammengekniffen */
  function auge(c, P, hurt, x, y, col) {
    const bl = P && P.anim && P.anim.blink > 0, sq = hurt > 0.3 || (P && P.dead);
    if (bl || sq) limb(c, x, y + 0.45, x + 1.1, y + (sq ? 0.2 : 0.45), 0.45, col);
    else { c.fillStyle = col; c.fillRect(x, y, 1, 0.95); }
  }
  /* Pendel der Kopfbedeckung (Feder, Kapuzenzipfel) aus der Gerüst-Sekundärbewegung */
  const pend = (S, rotW, base) => base + ((S && S.hd) || 0) - (rotW || 0);

  /* ---------- Gefährten-Häute ---------- */
  const HAUT = {
    B: { id: "B", /* Barradin: Elf, Barde – Wams in Violett, Gold, Federhut, Laute auf dem Rücken */
      ez: { plate: "#6a2a6a", plate2: "#7a3478", edge: "#e5b454", leg: "#3a2a40", leg2: "#4a3450", legB: "#2a1e30", legB2: "#33263c",
        guard: "#2a1a1a", guardB: "#1e1414", belt: "#e5b454", cloth: "#6a2a6a", cloth2: "#4e1e4e", tabLine: "#e5b454",
        armF1: "#6a2a6a", armF2: "#7a3478", armB1: "#4e1e4e", armB2: "#5a2458", bracer: "#e8d8c0", bracerB: "#b8a890",
        hand: "#e8c8a8", handB: "#c8a888" },
      cape: ["#8a3a2a", "#5a2418"],
      rumpf(c, p, glowK, time, hurt, part) {
        if (part === 2) return;
        const br = Math.sin(time * 2.2) * 0.15;
        /* Laute auf dem Rücken (hinter dem Rumpf); beim Spottlied vor der Brust (nach dem Wams gezeichnet) */
        const vorn = HAUT.B.lauteVorn;
        if (!vorn) { c.save(); c.translate(-4.6, -5.2); c.rotate(-0.95 + Math.sin(time * 2.4) * 0.03); laute(c); c.restore(); }
        /* Wams */
        poly(c, [-4.2, 0.4, 3.8, 0.4, 5, -5.4, 5.2 - br, -9.6, 3.6, -12, -3.4, -12, -5, -10, -4.8, -5], EZ0().plate);
        poly(c, [-4.2, 0.4, -1.4, 0.4, -1.6, -11.8, -3.4, -12, -5, -10, -4.8, -5], "#4e1e4e");
        poly(c, [0.2, -4.6, 4.6, -5, 5.1 - br, -9.4, 3.4, -11.4, 0.6, -11.2], "#7a3478");
        /* Knopfleiste und Gurt der Laute */
        for (let i = 0; i < 3; i++) circ(c, 3.6, -4 - i * 2.6, 0.45, "#ffe08a");
        limb(c, -3.2, -11.6, 4.4, -1.6, 0.9, "#a06a30");
        /* Kragen */
        poly(c, [-2.8, -11.6, 3.6, -11.8, 2.6, -13, -2, -12.8], "#e8d8c0");
        /* Gürtel mit Goldschnalle */
        limb(c, -4.4, -0.6, 4.2, -0.8, 1.6, "#3a2230"); ell(c, 3, -0.7, 1.1, 0.9, "#e5b454"); circ(c, 3, -0.7, 0.4, "#ffe08a");
        if (vorn) { c.save(); c.translate(2.2, -5); c.rotate(-0.62 + Math.sin(time * 14) * 0.04); laute(c); c.restore(); }
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2 || part === 3) return;
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        const sk = "#e8c8a8";
        /* Haar hinten */
        poly(c, [-3.6, 1.6, -3.4, -3.2, 1.8, -3.6, 2.4, -1.6, -0.6, -2, -1.4, 3.8, -2.8, 4.2], "#e8d090");
        circ(c, 0, 0, 3.2, sk); poly(c, [2.6, -0.4, 3.9, 0.5, 2.8, 0.9], sk);
        /* Elfenohr (nach hinten spitz) */
        poly(c, [-1.4, -0.2, -4.6, -3.2, -2, 0.8], "#dcb898");
        /* Stirnhaar */
        poly(c, [-3, -2.4, -1.2, -3.6, 2.8, -3.4, 3.2, -1.8, 0.8, -2.4, -0.8, -1.4], "#e8d090");
        auge(c, P, hurt, 1.7, -0.9, "#3a2a1a");
        limb(c, 1.6, 1.7, 2.9, hurt > 0.3 ? 1.9 : 1.4, 0.5, "#a0604a");
        /* Federhut mit Krempe; Feder schwingt nach */
        poly(c, [-3.8, -3, 4.2, -3, 2.2, -6.6, -2.8, -6.2], "#4a2a5a"); limb(c, -4.6, -3, 4.8, -3, 1.1, "#3a1a4a");
        limb(c, -3.2, -4, 3, -4, 0.6, "#e5b454");
        const a = pend(S, rotW, -PI * 0.86);
        const fx = -2.2 + Math.cos(a) * 3.6, fy = -5.4 + Math.sin(a) * 3.6, gx = fx + Math.cos(a - 0.5) * 3, gy = fy + Math.sin(a - 0.5) * 3;
        c.strokeStyle = "#e04a4a"; c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(-2, -5.4); c.quadraticCurveTo(fx, fy, gx, gy); c.stroke();
        c.strokeStyle = "#ff8a6a"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-2, -5.4); c.quadraticCurveTo(fx, fy - 0.3, gx, gy); c.stroke();
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.2, 2.9, 2.3, "#7a3478", -0.2); ell(c, 0.4, -0.3, 1.8, 1.3, "#9a4a96", -0.2); limb(c, -2.2, 1.6, 2.4, 1.2, 0.5, "#e5b454"); },
      rolle(c, alpha, k) {
        poly(c, [-4.4, -4.6, 3, -7.6, 1.4, -10.6, -3.6, -9.4], "#4a2a5a"); limb(c, -5, -4.4, 4, -7.6, 1, "#3a1a4a");
        c.strokeStyle = "#e04a4a"; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-2.6, -9); c.quadraticCurveTo(-6, -12, -9, -10.6); c.stroke();
        poly(c, [2.6, -5, 6.4, -3.4, 6, -0.4, 3, -1.2], "#e8c8a8"); c.fillStyle = "#3a2a1a"; c.fillRect(4.4, -3.6, 0.9, 0.8);
      }
    },
    G: { id: "G", /* Friedrich: Waldläufer – grüne Kapuze, Bart, Lederzeug, Köcher */
      ez: { plate: "#3a5a2a", plate2: "#46683a", edge: "#6a4a2a", leg: "#3a3020", leg2: "#4a4028", legB: "#2a2418", legB2: "#332c1e",
        guard: "#6a4a2a", guardB: "#4a3420", belt: "#6a4a2a", cloth: "#3a5a2a", cloth2: "#2a4220", tabLine: "#6a4a2a",
        armF1: "#3a5a2a", armF2: "#46683a", armB1: "#2a4220", armB2: "#30482a", bracer: "#6a4a2a", bracerB: "#4a3420",
        hand: "#e0b890", handB: "#c09870" },
      cape: ["#2a4a20", "#1a3014"],
      rumpf(c, p, glowK, time, hurt, part) {
        if (part === 2) return;
        const br = Math.sin(time * 2.2) * 0.15;
        /* Köcher auf dem Rücken, Pfeile ragen über die Schulter */
        c.save(); c.translate(-4.4, -8.6); c.rotate(-0.42);
        for (let i = 0; i < 3; i++) { limb(c, -0.8 + i * 0.8, -4, -1.2 + i * 1.1, -8.4, 0.5, "#c8a070"); poly(c, [-2 + i * 1.1, -8.2, -1.2 + i * 1.1, -10, -0.4 + i * 1.1, -8.2], i === 1 ? "#c03a2a" : "#e8e0d0"); }
        poly(c, [-1.7, -4.6, 1.7, -4.6, 1.4, 4.6, -1.4, 4.6], "#5a3a22"); limb(c, -1.7, -4.2, 1.7, -4.2, 0.7, "#7a5232");
        c.restore();
        poly(c, [-4.2, 0.4, 3.8, 0.4, 5, -5.4, 5.3 - br, -9.6, 3.6, -12, -3.4, -12, -5, -10, -4.8, -5], "#3a5a2a");
        poly(c, [-4.2, 0.4, -1.4, 0.4, -1.6, -11.8, -3.4, -12, -5, -10, -4.8, -5], "#2a4220");
        poly(c, [0.2, -5, 4.6, -5.2, 5.2 - br, -9.4, 3.4, -11.4, 0.6, -11.2], "#46683a");
        /* Schnürung und Köchergurt */
        limb(c, 2.6, -10.6, 2.8, -6, 0.35, "#6a4a2a");
        limb(c, -3.4, -11.6, 4.4, -1.4, 0.9, "#6a4a2a");
        limb(c, -4.4, -0.6, 4.2, -0.8, 1.7, "#5a3a22"); ell(c, 3, -0.7, 1, 0.9, "#c8a060"); circ(c, -1.4, 0.6, 0.9, "#6a4a2a");
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2 || part === 3) return;
        /* Kapuzenzipfel als Pendel */
        const a = pend(S, rotW, PI / 2 + 0.6), a2 = a + Math.max(-0.6, Math.min(0.6, ((S && S.hdv) || 0) * 0.04));
        const x0 = -3.6, y0 = -2.2, x1 = x0 + Math.cos(a) * 2.6, y1 = y0 + Math.sin(a) * 2.6, x2 = x1 + Math.cos(a2) * 2.2, y2 = y1 + Math.sin(a2) * 2.2;
        poly(c, [-4.4, -4.4, x1 - 0.9, y1, x2, y2, x1 + 0.9, y1 + 0.6, -3, 0.4], "#1e3816");
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        const sk = "#e0b890";
        circ(c, 0, 0, 3.2, sk); poly(c, [2.6, -0.4, 3.9, 0.5, 2.8, 0.9], sk);
        poly(c, [-3.5, 1, -3.5, -3, 3, -4, 4, -1.2, 0, -1.6], "#6a4a2a");
        /* Bart */
        poly(c, [0.4, 1.4, 3.6, 1.4, 3.2, 3.4, 1.6, 3.9, 0, 3], "#7a5a3a");
        auge(c, P, hurt, 1.6, -0.6, "#2a2014");
        limb(c, 1.4, -1.5, 2.8, hurt > 0.3 ? -1.1 : -1.6, 0.4, "#4a3420");
        /* Kapuze */
        poly(c, [-5, 3, -4.2, -3.6, -1.6, -5.6, 2.4, -5.2, 4.8, -1.6, 2.6, -3, -2, -2.4, -3, 3.4], "#2a4a20");
        limb(c, -1.6, -5.4, 2.4, -5, 0.5, "#3a6a2a");
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.2, 2.8, 2.2, "#5a4028", -0.2); ell(c, 0.3, -0.3, 1.9, 1.3, "#7a5a3a", -0.2); },
      rolle(c, alpha, k) {
        poly(c, [-5, -4, -2, -8.6, 3, -8.4, 5.4, -5, 2.6, -5.6], "#2a4a20");
        poly(c, [2.6, -5, 6.4, -3.4, 6, -0.4, 3, -1.2], "#e0b890"); poly(c, [3, -1.4, 6, -0.6, 4.6, 1, 3, 0.4], "#7a5a3a");
        c.fillStyle = "#2a2014"; c.fillRect(4.4, -3.6, 0.9, 0.8);
      }
    },
    E: { id: "E", /* Echo: gehörnte Druidin – weiße Robe, Rankengürtel, Bernstein-Amulett, Hörner mit Blättern */
      ez: { plate: "#e8e0d0", plate2: "#f2ece0", edge: "#5a8a4a", leg: "#d8d0c0", leg2: "#e8e0d0", legB: "#b8b0a0", legB2: "#c8c0b0",
        guard: "#a89880", guardB: "#8a7c68", belt: "#5a8a4a", cloth: "#e8e0d0", cloth2: "#c8c0b0", tabLine: "#5a8a4a",
        armF1: "#e8e0d0", armF2: "#f2ece0", armB1: "#c0b8a8", armB2: "#ccc4b4", bracer: "#5a8a4a", bracerB: "#4a7040",
        hand: "#c8a888", handB: "#a88868" },
      cape: ["#5a7a3a", "#3a5228"],
      rumpf(c, p, glowK, time, hurt, part) {
        const pu = 0.6 + 0.4 * Math.sin(time * 2.6);
        if (part !== 2) {
          const br = Math.sin(time * 2.2) * 0.15, sw = Math.sin(time * 2.6) * 0.3 + (p && p.tab ? p.tab * 1.6 : 0);
          /* Robe mit Saum bis übers Knie */
          poly(c, [-4.6, 0, 4.2, 0, 5 + sw, 6.4, 1.6 + sw, 7.2, -1.6 + sw * 0.6, 6.8, -5.4 + sw * 0.5, 6], "#d8d0c0");
          poly(c, [-4.6, 0, -1.4, 0, -1.6 + sw * 0.6, 6.8, -5.4 + sw * 0.5, 6], "#c0b8a8");
          poly(c, [-4.2, 0.4, 3.8, 0.4, 5, -5.4, 5.2 - br, -9.6, 3.6, -12, -3.4, -12, -5, -10, -4.8, -5], "#e8e0d0");
          poly(c, [-4.2, 0.4, -1.4, 0.4, -1.6, -11.8, -3.4, -12, -5, -10, -4.8, -5], "#c8c0b0");
          /* Rankengürtel mit Blättern */
          limb(c, -4.4, -0.6, 4.2, -0.8, 1.2, "#4a7a3a");
          for (let i = 0; i < 4; i++) ell(c, -3 + i * 2.2, -0.8 + (i % 2 ? 0.6 : -0.5), 0.9, 0.55, i % 2 ? "#7ab060" : "#5a9a4a", 0.6 - i * 0.3);
          /* Ranke über der Brust */
          c.strokeStyle = "#4a7a3a"; c.lineWidth = 0.55; c.beginPath(); c.moveTo(-3, -11.6); c.quadraticCurveTo(1.6, -9, 1.4, -6.6); c.stroke();
          ell(c, -0.6, -10.2, 0.8, 0.45, "#7ab060", 0.5);
          /* Bernstein-Amulett */
          limb(c, -1.6, -11.8, 1.6, -8.4, 0.3, "#8a6a40"); limb(c, 3.6, -11.6, 1.6, -8.4, 0.3, "#8a6a40");
          circ(c, 1.6, -8, 1, "#d89a3a"); circ(c, 1.4, -8.3, 0.4, "#ffe0a0");
        }
        if (part !== 1 && glowK > 0.05) glowDot(c, 1.6, -8, 4.5, "rgba(255,200,110,.55)", glowK * pu);
      },
      kopf(c, P, glowK, time, alpha, hurt, wrath, rotW, part, S) {
        if (part === 2) return;
        c.save(); c.translate(1, -4); c.scale(1.12, 1.12);
        if (part !== 3) {
          const sk = "#c8a888";
          /* Moos-Haar hinten */
          poly(c, [-3.4, 2.6, -4, -2, -1.4, -3.6, 1.6, -3.2, -0.6, -1.4, -1.6, 3.6], "#5a7a3a");
          circ(c, 0, 0, 3.3, sk); poly(c, [2.7, -0.4, 3.9, 0.5, 2.8, 0.9], sk);
          poly(c, [-2.6, -2.2, -0.6, -3.5, 2.6, -3.2, 2.2, -2.2, 0, -2.4], "#4a6a30");
          auge(c, P, hurt, 1.5, -1, "#3a6a2a");
          limb(c, 1.2, 1.6, 2.6, hurt > 0.3 ? 1.9 : 1.6, 0.5, "#8a5a4a");
          /* Hörner mit Sprossen */
          c.strokeStyle = "#5a4a30"; c.lineWidth = 1.4; c.lineCap = "round"; c.beginPath();
          c.moveTo(-1.6, -2.6); c.quadraticCurveTo(-5.4, -5, -6.6, -9.2); c.moveTo(1.4, -2.8); c.quadraticCurveTo(4.6, -5.6, 5.8, -9.4); c.stroke();
          c.lineWidth = 0.9; c.beginPath(); c.moveTo(-4.6, -5.6); c.lineTo(-7.2, -5.8); c.moveTo(4, -6); c.lineTo(6.6, -6.4); c.stroke();
          /* Blätter an den Hörnern wiegen sich */
          const a = pend(S, rotW, 0) * 0.5 + Math.sin(time * 1.7) * 0.2;
          ell(c, -6.8, -9.6, 1.1, 0.6, "#7ab060", 0.4 + a); ell(c, 6.2, -9.8, 1, 0.55, "#5a9a4a", -0.5 + a);
          ell(c, -7.6, -6, 0.8, 0.45, "#7ab060", 0.9 + a);
        }
        if (part !== 1 && glowK > 0.05 && hurt < 0.3) glowDot(c, 2, -0.5, 2.6, "rgba(160,220,110,.45)", glowK * 0.6);
        c.restore();
      },
      schulter(c, vorn) { if (!vorn) return; ell(c, 0, 0.2, 2.6, 2, "#e8e0d0", -0.2); ell(c, -0.6, -0.8, 1.2, 0.7, "#7ab060", 0.5); ell(c, 0.8, -1, 1, 0.55, "#5a9a4a", -0.4); },
      rolle(c, alpha, k) {
        c.strokeStyle = "#5a4a30"; c.lineWidth = 1.3; c.lineCap = "round"; c.beginPath(); c.moveTo(0, -6.4); c.quadraticCurveTo(-3, -10, -2, -13.4); c.moveTo(2.6, -6); c.quadraticCurveTo(6, -8.6, 7, -12); c.stroke();
        ell(c, -2, -13.6, 1, 0.6, "#7ab060", 0.4);
        poly(c, [2.6, -5, 6.4, -3.4, 6, -0.4, 3, -1.2], "#c8a888"); c.fillStyle = "#3a6a2a"; c.fillRect(4.4, -3.6, 0.9, 0.8);
      }
    }
  };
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
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k;
  const eo = k => 1 - (1 - k) * (1 - k), eio = k => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
  const FL = 0.55; /* Dauer des Aufheben-Schwungs */
  Z.w91pose = function (T, P, time, S, WI, setH) {
    if (!an() || !P || typeof time !== "number") return;
    let s = PZ.get(P);
    const sl = P.slots || {};
    if (!s) { s = { lt: time, a1: sl.a1, a2: sl.a2, lv: Z.level, fl: 9, d: null, still: 0, glint: 0 }; PZ.set(P, s); }
    const dt = cl(time - s.lt, 0, 0.1); s.lt = time;
    const frei = !P.dead && !P.act && !(P.rollT > 0) && !P.climbing && !P.ledge && !P.grabbed && !(P.drinkT > 0);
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
    /* Gefährten-Haltungen (nur während eine Gefährten-Haut gezeichnet wird) */
    const H = Z.w91haut; if (!H) return;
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
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w91]")) return r;
        const ref = m.querySelector("[data-w80]") || m.querySelector("[data-cap]"), lab = ref && ref.closest("label"); if (!lab) return r;
        const el = document.createElement("label"); el.className = "schalter";
        el.innerHTML = '<input type="checkbox" data-w91="1"' + (an() ? " checked" : "") + "> " + L(["Gefährten voll animiert, Aufheben- und Boss-Momente", "Fully animated companions, pickup and boss moments"]);
        el.title = L(["Barradin, Friedrich und Echo laufen, springen und schlagen mit eigener Bewegung statt als Lager-Figur; eigene Gesten (Spottlied, Gleiten, Ausschau); neue Waffen werden kurz geschwungen, besiegte Bosse zerbersten in Glut. Ändert nur das Bild.",
          "Barradin, Friedrich and Echo run, jump and strike with their own motion instead of as camp figures; own gestures (mocking song, gliding, lookout); new weapons get a short flourish, defeated bosses burst into embers. Only changes the picture."]);
        lab.insertAdjacentElement("afterend", el);
        el.querySelector("input").onchange = ev => { Z.settings.schwung91 = !!ev.target.checked; Z.saveSettings && Z.saveSettings(); };
      } catch (err) { console.error("W91", err); }
      return r;
    };
  }
  menue();

  Z.schwung91 = {
    stand: () => Object.assign({ an: an(), ruhig: ruhig(), msJe: stat.n ? +(stat.ms / stat.n).toFixed(3) : 0 }, stat),
    haut: h => (HAUT[h] ? Object.keys(HAUT[h]) : null),
    hautObj: h => HAUT[h] || null, /* W93: Häute für Spieler 2 (gefaehrten93.js) */
    reset: () => { for (const k in stat) stat[k] = 0; }
  };
})();
