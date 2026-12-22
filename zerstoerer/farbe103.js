/* W103 Farbe: Gefahren erkennbar auch bei Farbsehschwäche und schwierigem Licht – NUR Darstellung (Schaden, Trefferzonen,
   Zeiten und KI bleiben unverändert). Baut auf der Gefahrensprache aus gefahr88.js auf (dort nur kleine „// W103:“-Stellen).
   1) Formen-Kanal (Standard an, Schalter „Gefahren-Formen“ in Komfort): Gefahr ist nie nur Farbe.
      – Feindliche runde Geschosse: gezackter Kranz (10 kleine Zacken) statt glattem Ring – eigene Geschosse bleiben rund und weich.
      – Feindliche längliche Geschosse (Pfeil, Bolzen, Nadel, Feder, Dolch): breite Pfeilspitze mit dunkler Kontur statt nur
        eines roten Punkts (der in Rot-Grün-Sicht fast schwarz wird; eigene Pfeile sahen dann gleich aus).
      – Schädliche Bodenflächen (Feuer, Lava, Gift, Atem): Zackenkante ^^^ statt Strichellinie.
      – Eigene, für Ezekiel harmlose Flächen (eigene Giftwolke, eigenes Feuer, Wurzeln): sanfte Punktreihe ··· an der Oberkante.
      – HUD-Heiltränke: leer = hohler Umriss, voll = gefüllt mit hellem Glanz (vorher nur Rot gegen Dunkelrot).
   2) Einstellung „Farbsehschwäche“ (Komfort): aus (Standard) / Rot-Grün / Blau-Gelb / Hoher Kontrast. Stellt die Farben der
      Gefahrensprache um (kein Blau): Vorwarnstufen Magenta → Gelb → Weiß (Rot-Grün, Hoher Kontrast) bzw. Rot → Bernstein → Weiß
      (Blau-Gelb), schwarze Kontur; „Hoher Kontrast“ zusätzlich dickere Kontur und dunklerer Hof. Gewählt mit der Simulation
      nach Machado 2009: benachbarte Vorwarnstufen in der jeweils gemeinten Sicht ΔE ≥ 58 (vorher 9 in Deuteranopie), Helligkeit steigt je Stufe.
   Leistung: Zacken liegen im Bildchen-Zwischenspeicher von gefahr88 (Schlüssel enthält Palette und Formen), Spitze und
   Zackenkante sind je ein Pfad; Punktreihe nur für eigene Flächen im Bild.
   Prüfhilfe: Z.farbe103.stand(), Z.farbe103.setzen(n), Z.farbe103.farben(). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.farbe103) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  if (Z.settings && typeof Z.settings.farbe103 !== "number") Z.settings.farbe103 = 0;
  if (Z.settings && typeof Z.settings.formen103 !== "boolean") Z.settings.formen103 = true;
  const TAU = Math.PI * 2;
  /* Paletten: dunkel = Kontur, rot = frühe Vorwarnung/Rand, orange = mittlere, weiss = gleich, gift = Giftkante,
     freund = harmlose eigene Flächen, dk = Zusatz zur Konturstärke, hof = Zusatz zum dunklen Hof,
     aMin = Mindestdeckkraft der Vorwarnmarken (frühe Stufe sonst zu schwach) */
  const PAL = [
    { id: "aus", dunkel: "#1a0805", rot: "#ff4a1e", orange: "#ff8a2a", weiss: "#fff4e2", gift: "#c8e040", freund: "#ffeec0", dk: 0, hof: 0, aMin: 0 },
    { id: "rg", dunkel: "#000000", rot: "#ff66e6", orange: "#ffd21e", weiss: "#ffffff", gift: "#ffd21e", freund: "#fff6dc", dk: 0.3, hof: 0.06, aMin: 0.75 },
    { id: "bg", dunkel: "#000000", rot: "#ff3048", orange: "#ffc000", weiss: "#ffffff", gift: "#ffc000", freund: "#fff6dc", dk: 0.3, hof: 0.06, aMin: 0.75 },
    { id: "hk", dunkel: "#000000", rot: "#ff66d0", orange: "#ffee00", weiss: "#ffffff", gift: "#ffee00", freund: "#ffffff", dk: 0.9, hof: 0.16, aMin: 0.9 }
  ];
  const NAMEN = [["aus", "off"], ["Rot-Grün", "Red-green"], ["Blau-Gelb", "Blue-yellow"], ["Hoher Kontrast", "High contrast"]];
  const wahl = () => { const v = Z.settings ? Z.settings.farbe103 : 0; return v === 1 || v === 2 || v === 3 ? v : 0; };
  const formen = () => !(Z.settings && Z.settings.formen103 === false);
  const farben = () => PAL[wahl()];
  const st = { zacken: 0, spitzen: 0, kanten: 0, punkte: 0, bilder: 0 };

  /* ---------- Formen (von gefahr88 aufgerufen; c ist schon in Weltkoordinaten) ---------- */
  /* gezackter Kranz um ein rundes Geschoss: dunkle Unterlage, darüber die Randfarbe */
  function zacken(c, x, y, R, col, dunkel, K) {
    const n = 10, z = Math.max(1.3, R * 0.22);
    c.beginPath();
    for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? R + 0.2 : R + z; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
    c.lineJoin = "miter"; c.miterLimit = 4;
    c.globalAlpha = 0.9; c.strokeStyle = dunkel; c.lineWidth = K.dk; c.stroke();
    c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = Math.max(0.8, K.hk * 0.85); c.stroke();
    st.zacken++;
  }
  /* breite Pfeilspitze in Flugrichtung (dx, dy) an der Spitze (x, y) */
  function spitze(c, x, y, dx, dy, col, dunkel, K) {
    const s = 2.6 + K.hk, nx = -dy, ny = dx;
    c.beginPath(); c.moveTo(x + dx * s * 1.3, y + dy * s * 1.3); c.lineTo(x - dx * s * 0.7 + nx * s, y - dy * s * 0.7 + ny * s);
    c.lineTo(x - dx * s * 0.3, y - dy * s * 0.3); c.lineTo(x - dx * s * 0.7 - nx * s, y - dy * s * 0.7 - ny * s); c.closePath();
    c.lineJoin = "miter"; c.globalAlpha = 0.95; c.strokeStyle = dunkel; c.lineWidth = K.dk; c.stroke();
    c.globalAlpha = 1; c.fillStyle = col; c.fill();
    st.spitzen++;
  }
  /* Zackenkante einer schädlichen Fläche (Zähne nach oben), Ablauf langsam seitwärts */
  function zickzack(c, x0, x1, y, col, dunkel, K, t, ruhig) {
    const p = 6, h = 3 * (K.marke || 1), off = ruhig ? 0 : (t * 6) % p;
    c.beginPath(); c.moveTo(x0, y);
    for (let x = x0 - off; x < x1; x += p) {
      const xm = x + p / 2; if (xm <= x0 + 0.5 || xm >= x1 - 0.5) continue;
      c.lineTo(Math.max(x0, x), y); c.lineTo(xm, y - h); c.lineTo(Math.min(x1, x + p), y);
    }
    c.lineTo(x1, y);
    c.lineJoin = "miter"; c.lineCap = "butt";
    c.globalAlpha = 0.65; c.strokeStyle = dunkel; c.lineWidth = K.dk; c.stroke();
    c.globalAlpha = 0.95; c.strokeStyle = col; c.lineWidth = K.hk; c.stroke();
    st.kanten++;
  }

  /* ---------- eigene, harmlose Flächen: sanfte Punktreihe (eigene Schicht nach gefahr88) ---------- */
  const FREUND = { poisoncloud: 1, poisonpool: 1, fire: 1, roots: 1 };
  function freundlich(c, cam) {
    if (!formen() || !Z.hazards || !Z.hazards.length) return;
    const g88 = Z.gefahr88 && Z.gefahr88.stufe ? Z.gefahr88.stufe() : 1; if (!g88) return;
    const G = Z.gfx, S = (G && G.scale) || 1, FX = Z.fx || {}, f = farben(), px = 1 / Math.max(0.2, S);
    let n = 0;
    c.save();
    try {
      const ox = Math.round((-cam.x + (FX.shakeX || 0)) * S) / S, oy = Math.round((-cam.y + (FX.shakeY || 0)) * S) / S;
      c.setTransform(S, 0, 0, S, ox * S, oy * S); c.globalCompositeOperation = "source-over"; c.shadowBlur = 0;
      const r = Math.max(1.1, 1.3 * px), rd = r + Math.max(0.7, px);
      for (const h of Z.hazards) {
        if (h.owner !== "p" || !FREUND[h.kind] || (h.warn && h.t < h.warn) || n > 12) continue;
        const w = h.w || 0; if (w < 2) continue; /* W103: auch schmale Flächen (spawnHazard kürzt sie neben Kanten auf 6 px) bekommen einen Punkt */
        if (h.x + w / 2 < cam.x - 10 || h.x - w / 2 > cam.x + cam.w + 10 || h.y < cam.y - 20 || h.y > cam.y + cam.h + 60) continue;
        const y = h.y - 2.5, x0 = w >= 8 ? h.x - w / 2 + 3 : h.x, x1 = w >= 8 ? h.x + w / 2 - 3 : h.x, step = 7;
        c.globalAlpha = 0.35; c.fillStyle = "#000"; c.beginPath();
        for (let x = x0; x <= x1 + 0.1; x += step) { c.moveTo(x + rd, y); c.arc(x, y, rd, 0, TAU); }
        c.fill();
        c.globalAlpha = 0.7; c.fillStyle = f.freund; c.beginPath();
        for (let x = x0; x <= x1 + 0.1; x += step) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
        c.fill(); n++;
      }
    } catch (e) { if (Z.diag && Z.diag.caught) Z.diag.caught("farbe103", e); else console.error("farbe103", e); }
    c.restore();
    st.punkte = n; st.bilder++;
  }
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function" || !Z.gefahr88) return setTimeout(anbringen, 60);
    Z.haken.nach("drawAfterLight", "farbe103", function (r, a) { const cam = a[1] || Z.cam; if (a[0] && cam && Z.level) freundlich(a[0], cam); });
  }
  if (document.readyState === "complete") setTimeout(anbringen, 30); else addEventListener("load", () => setTimeout(anbringen, 30));

  /* ---------- HUD: Heiltränke nicht nur über Farbe – leer = hohler Umriss, voll = gefüllt mit hellem Glanz oben
     (vorher: voll rot, leer dunkelrot – in Rot-Grün-Sicht beide dunkel-oliv, Helligkeitsabstand klein) ---------- */
  try {
    const css = document.createElement("style");
    css.textContent = "body.f103f #pots i{background:transparent;border:1px solid rgba(255,226,200,.75);box-shadow:inset 0 0 0 1px rgba(0,0,0,.7)}" +
      "body.f103f #pots i.voll{background:linear-gradient(#ffb4a4,#b82232);border-color:#000;box-shadow:inset 0 2px 0 rgba(255,255,255,.85),0 0 6px rgba(255,80,80,.45)}";
    document.head.appendChild(css);
  } catch (_) {}
  const klasse = () => { try { document.body && document.body.classList.toggle("f103f", formen()); } catch (_) {} };
  klasse(); addEventListener("load", klasse); setInterval(klasse, 1500);

  /* ---------- Einstellungen: Komfort → „Farbsehschwäche“ und „Gefahren-Formen“ ---------- */
  function setzen(n) { Z.settings.farbe103 = n === 1 || n === 2 || n === 3 ? n : 0; Z.saveSettings && Z.saveSettings(); }
  function menue() {
    const ui = Z.ui; if (!ui || !ui.komfort || !ui.actions) return setTimeout(menue, 60);
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="farbe103"]')) return r;
        const v = wahl(), fo = formen();
        const seg = (act, val, an, n) => '<button class="k-seg' + (an ? " an" : "") + '" role="radio" aria-checked="' + an + '" data-act="' + act + '" data-arg="' + val + '">' + esc(L(n)) + "</button>";
        const zeile1 = '<div class="k-zeile" data-k="farbe103"><div class="k-text"><b>' + esc(L(["Farbsehschwäche", "Colour vision"])) + "</b><small>" +
          esc(L(["Farben der Gefahrenzeichen (Geschosse, Bodenmarken, Ausholen, Fallen) gut unterscheidbar: Rot-Grün (Protanopie/Deuteranopie), Blau-Gelb (Tritanopie) oder Hoher Kontrast bei schwierigem Licht.",
            "Hazard colours (projectiles, ground markers, wind-ups, traps) easy to tell apart: red-green (protanopia/deuteranopia), blue-yellow (tritanopia) or high contrast for difficult light."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + NAMEN.map((n, i) => seg("f103set", i, v === i, n)).join("") + "</div></div>";
        const zeile2 = '<div class="k-zeile" data-k="formen103"><div class="k-text"><b>' + esc(L(["Gefahren-Formen", "Hazard shapes"])) + "</b><small>" +
          esc(L(["Gefahr nie nur über Farbe: feindliche Geschosse gezackt bzw. mit breiter Spitze, schädliche Flächen mit Zackenkante, eigene harmlose Flächen mit Punkten.",
            "Danger never by colour alone: enemy projectiles spiked or with a broad tip, harmful areas with a jagged edge, your own harmless areas dotted."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("f103form", "true", fo, ["an", "on"]) + seg("f103form", "false", !fo, ["aus", "off"]) + "</div></div>";
        const vor = box.querySelector('[data-k="kontrast"]') || box.querySelector('[data-k="blitze"]'); /* unter „Lesbarkeit“ neben Gefahren-Kontrast */
        if (vor) vor.insertAdjacentHTML("afterend", zeile1 + zeile2); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile1 + zeile2); else box.insertAdjacentHTML("beforeend", zeile1 + zeile2); }
      } catch (e) { console.error("farbe103", e); }
      return r;
    };
    const markieren = btn => { const w = btn && btn.closest(".k-wahl"); if (w) w.querySelectorAll(".k-seg").forEach(x => { const a = x === btn; x.classList.toggle("an", a); x.setAttribute("aria-checked", a); }); };
    ui.actions.f103set = (arg, btn) => { setzen(+arg); markieren(btn); };
    ui.actions.f103form = (arg, btn) => { Z.settings.formen103 = String(arg) === "true"; Z.saveSettings && Z.saveSettings(); markieren(btn); klasse(); };
  }
  setTimeout(menue, 0);

  Z.farbe103 = {
    farben, formen, wahl, setzen, zacken, spitze, zickzack,
    sig: () => farben().id + (formen() ? "f" : ""),
    paletten: () => PAL.map(p => Object.assign({}, p)),
    stand: () => Object.assign({ wahl: wahl(), palette: farben().id, formen: formen() }, st)
  };
})();
