/* Glut und Asche · W79 Schnell: Hintergrund zwischenspeichern (schnell79.js)
   Ziel: weniger Rechenzeit je Bild auf Stufe Mittel/Hoch, ohne sichtbaren Unterschied.
   Schalter: gemeinsam mit „Schneller zeichnen (gleiches Bild)“ in Grafik & Leistung (Z.settings.schnell78);
   zusätzlich schaltet Z.settings.schnell79 = false nur diese Stufe ab (Prüfhilfe). Prüfhilfe: Z.schnell79.stand().
   Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.schnell79 || !Z.gfx) return;
  const G = Z.gfx;
  if (Z.settings && typeof Z.settings.schnell79 !== "boolean") Z.settings.schnell79 = true;
  const an = () => !Z.settings || (Z.settings.schnell79 !== false && Z.settings.schnell78 !== false);

  /* ---------- Gemeinsamer Zwischenspeicher einer Parallaxe-Ebene ----------
     Eine Ebene (samt ihrer Belebung) bewegt sich auf dem Bildschirm als Ganzes: um die Parallaxe-Verschiebung ihres
     Ursprungs (wx, wy in Weltkoordinaten). Sie wird in eine Leinwand mit Rand (Bildschirm + 48 px je Seite) gemalt –
     höchstens 15-mal je Sekunde (Ultra 30-mal) – und dazwischen ganzzahlig verschoben kopiert, genau wie bild.js die
     Ebenen bisher auf ganze Pixel gerundet kopiert. Neu gemalt wird außerdem bei Zoom, Größenwechsel, neuer Ebene,
     zurückspringender Zeit und wenn die Verschiebung den Rand aufbraucht. Gedreht, Stufe 0 oder fremde
     Zeichenzustände: wie bisher (Rückgabe false). */
  const RAND = 48;
  function puffer(P, c, t, wx, wy, key, deckt, malen) {
    if (!c || !c.canvas || c.canvas.id !== "cv" || !Z.gq || !(Z.gq.level >= 1) || Z.gq.lean) return false;
    const m = c.getTransform(), a = m.a;
    if (m.b || m.c || Math.abs(m.d - a) > 1e-6 || !(a > 0)) return false;
    if (c.globalAlpha !== 1 || c.globalCompositeOperation !== "source-over") return false;
    const cw = c.canvas.width, ch = c.canvas.height, W = cw + 2 * RAND, H = ch + 2 * RAND;
    if (W * H > 4.2e6) return false; /* sehr große Leinwand (Ultra in voller 4K-Auflösung): Speicher sparen, wie bisher */
    /* Zoom ändert sich gerade (Boss-Treffer, Übergänge): wie bisher zeichnen, erst bei ruhigem Maßstab speichern */
    if (a !== P.aLast) { P.aLast = a; return false; }
    const PX = a * wx + m.e, PY = a * wy + m.f;
    const rate = Z.gq.level >= 3 ? 1 / 30 : 1 / 15;
    let neu = !P.cv || P.w !== W || P.h !== H || P.a !== a || P.deckt !== deckt || P.lv !== Z.level || P.key.length !== key.length || key.some((k, i) => k !== P.key[i]);
    let sx = 0, sy = 0;
    if (!neu) {
      sx = Math.round(PX) - Math.round(P.PX); sy = Math.round(PY) - Math.round(P.PY);
      if (Math.abs(sx) > RAND - 3 || Math.abs(sy) > RAND - 3 || t < P.t || (t >= P.due - 1e-4 && !Z.schnell79.halten)) neu = true; /* halten: Prüfhilfe (nur kopieren) */
      /* W84: nur teilweise gemalt (schnell84.js) – reicht der gemalte Bereich für das, was jetzt durchscheinen kann? sonst neu */
      if (!neu && P.reg84 && !(Z.schnell84 && Z.schnell84.reicht(P.reg84, Z.schnell84.bereich(), RAND - sx, RAND - sy, cw, ch))) { neu = true; if (Z.schnell84) Z.schnell84.nachgeholt(); }
    }
    if (neu) {
      if (!P.cv || P.w !== W || P.h !== H || P.deckt !== deckt) {
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        P.cv = cv; P.g = cv.getContext("2d", { alpha: !deckt }); P.w = W; P.h = H; P.deckt = deckt;
      }
      const g = P.g;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if (!deckt) g.clearRect(0, 0, W, H);
      g.imageSmoothingEnabled = c.imageSmoothingEnabled;
      g.setTransform(a, 0, 0, a, m.e + RAND, m.f + RAND);
      /* sichtbarer Bereich in Weltkoordinaten: Bildschirm + Rand */
      const V = { x: (-RAND - m.e) / a, y: (-RAND - m.f) / a, w: W / a, h: H / a };
      /* W84: liegt ein Clip (Mauer verdeckt den Rest), nur dort (plus Rand) neu malen (schnell84.js) */
      g.setTransform(1, 0, 0, 1, 0, 0); P.reg84 = Z.schnell84 && Z.schnell84.an() ? Z.schnell84.speicherClip(g, RAND, RAND, W, H) : null; g.setTransform(a, 0, 0, a, m.e + RAND, m.f + RAND);
      try { malen(g, V); } finally { if (P.reg84) g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; } /* W84: restore */
      /* versetzt: die zweite Ebene wird eine halbe Periode früher neu gemalt (keine gemeinsamen Spitzen) */
      P.due = t + rate * (P.cv && P.neu === 0 ? 1 - P.phase : 1);
      P.a = a; P.lv = Z.level; P.key = key; P.PX = PX; P.PY = PY; P.t = t; sx = 0; sy = 0;
      P.neu++;
    } else P.kopie++;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(P.cv, RAND - sx, RAND - sy, cw, ch, 0, 0, cw, ch);
    c.setTransform(m);
    return true;
  }
  const mk = phase => ({ cv: null, key: [], neu: 0, kopie: 0, phase: phase || 0, due: 0, aLast: NaN });

  /* ---------- 1. Bilderbuchseite samt Belebung (bilderbuch.js) ----------
     Bisher je Bild: Seite kopieren und darüber die Belebung malen (Laternen, über das Land ziehende Wolkenschatten
     unter einem Clip – oft mehr als zwei Bildschirmflächen –, Figuren, Lichtbahnen, Wasser …): 4–15 ms. Deckt die Seite
     den Ausschnitt, ist der Speicher undurchsichtig; sonst durchsichtig (darunter Himmel/ferne Ebene wie bisher). */
  const SP = mk();
  function seite(c, cam, t, drawPage, lage) {
    if (!an()) return false;
    const L = lage(cam); if (!L) return false;
    const deckt = !!(Z.bilderbuchCovers && Z.bilderbuchCovers());
    return puffer(SP, c, t, L.ox, L.py, [L.page, L.o], deckt, (g, V) => drawPage(g, cam, t, V));
  }

  /* ---------- 2. Himmel: Grund, ferne Ebene und Sternenhimmel (bild.js + tageszeit.js) ----------
     Bisher je Bild: Himmelsgrund füllen, ferne Ebene kopieren, dann Sterne, Sternschnuppen, ferne Wolkenbänder und
     Wolkendecke je Kachel unter einem Clip entlang der Bergkette (Clips sind in Software-Darstellung teuer). Alles
     davon hat dieselbe Parallaxe → ein undurchsichtiger Speicher. Morgennebel und nahe Wolken bleiben je Bild. */
  const FP = mk(0.5);
  function ferne(c, cam, ox, oy, src, malen) {
    if (!an() || !Z.zeitHimmel || !Z.zeitHimmel.ok()) return false;
    const r = puffer(FP, c, G.time, ox, oy, [src, Z.zeitHimmel.schluessel()], true, malen);
    if (r) Z.schnell79.himmelBild = G.frame;
    return r;
  }

  Z.schnell79 = {
    an, seite, ferne, himmelBild: -1, halten: false,
    leeren: () => { SP.cv = null; FP.cv = null; },
    stand: () => ({ an: an(), seiteNeu: SP.neu, seiteKopie: SP.kopie, seitePuffer: SP.cv ? SP.w + "x" + SP.h + (SP.deckt ? " deckend" : " durchsichtig") : null,
      ferneNeu: FP.neu, ferneKopie: FP.kopie, fernePuffer: FP.cv ? FP.w + "x" + FP.h : null })
  };
})();
