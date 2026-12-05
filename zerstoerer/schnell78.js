/* Glut und Asche · W78 Schnell: schneller zeichnen ohne sichtbaren Unterschied (schnell78.js)
   Ziel: günstige Handys und alte Handhelds (Software-Darstellung) – gleiche Bilder, weniger Rechenzeit je Bild.
   Einstellung: Grafik & Leistung → „Schneller zeichnen (gleiches Bild)“ (Z.settings.schnell78, Standard an).
   Prüfhilfe: Z.schnell78.stand(). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.schnell78 || !Z.gfx) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings && typeof Z.settings.schnell78 !== "boolean") Z.settings.schnell78 = true;
  const an = () => !Z.settings || Z.settings.schnell78 !== false;
  const stat = {};

  /* ---------- 2. Leuchtflecken (Z.draw.glow, figuren.js) ----------
     Der 64-px-Verlaufsfleck wurde je Aufruf gefiltert auf Bildschirmgröße gezogen (Lagerfeuer, Altäre, Fackeln, Runen …).
     Jetzt über G.drawScaled (bild.js): einmal je Größe (4-%-Stufen) vergrößert, danach pixelgenau kopiert – weicher Fleck,
     Abweichung höchstens 2 % Größe, unsichtbar. Nur auf der Hauptleinwand; gedreht/gespiegelt wie bisher. */

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w78]")) return r;
        const cap = m.querySelector("[data-cap]"), lab = cap && cap.closest("label"); if (!lab) return r;
        const el = document.createElement("label"); el.className = "schalter";
        el.innerHTML = '<input type="checkbox" data-w78="1"' + (an() ? " checked" : "") + "> " +
          L(["Schneller zeichnen (gleiches Bild)", "Faster drawing (same picture)"]);
        el.title = L(["Zwischenspeicher und Abkürzungen beim Malen – das Bild bleibt gleich, schwache Geräte laufen flüssiger.", "Caches and shortcuts while drawing – the picture stays the same, weak devices run smoother."]);
        lab.insertAdjacentElement("afterend", el);
        el.querySelector("input").onchange = e => { Z.settings.schnell78 = !!e.target.checked; Z.saveSettings && Z.saveSettings(); };
      } catch (e) { console.error("schnell78", e); }
      return r;
    };
  }
  menue();

  /* ---------- 1. Deckende Ebenen-Streifen als undurchsichtige Leinwand ----------
     bild.js legt Ferne, Mittelgrund und Bilderbuchseite in Bildschirmgröße als Streifen ab. Deckt ein Streifen
     überall voll (Himmel ist eingebacken), wird er in eine Leinwand ohne Alphakanal umkopiert: dieselben Pixel,
     aber das Kopieren braucht kein Mischen mehr (in Software-Darstellung gut ein Drittel schneller). Einmal je Streifen. */
  function opak(t) {
    if (!an() || !t || t.width * t.height > 4e6) return t;
    try {
      const d = t.getContext("2d").getImageData(0, 0, t.width, t.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return t;
      const o = document.createElement("canvas"); o.width = t.width; o.height = t.height;
      const g = o.getContext("2d", { alpha: false }); g.drawImage(t, 0, 0);
      stat.opak = (stat.opak || 0) + 1; return o;
    } catch (e) { return t; }
  }

  Z.schnell78 = {
    an, opak,
    stand: () => Object.assign({ an: an() }, stat)
  };
})();
