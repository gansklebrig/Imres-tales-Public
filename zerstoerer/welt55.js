/* Ezekiel – The Destroyer · W55 Welt: Raumdetails und Leben je Gebiet (nur Darstellung, keine Spiellogik)
   Umgebungserzählung in den 14 Gebieten: kleine Dinge an Boden, Wand und Decke, die erzählen, wer hier war und was
   geschehen ist – Strichlisten der Gefangenen im Verlies, Kerzenstummel mit Wachslachen im Keller, umgestoßene Kelche in
   den Hallen, Drow-Banner mit Spinnenzeichen in der Feste der Fäden, Fischkörbe und Kuo-toa-Totems am Hafen, Taubenfedern
   und Glöckchen im Glockenturm, eingesponnene Opfer und Eiersäcke im Spinnenschlund, Schlacke mit Restglut und Werkzeug-
   tafeln in der Runenschmiede, Duergar-Clanrunen, Kettenzüge mit Gießtiegeln und Funkenregen in den Glutgassen
   (Gracklstugh), Kuo-toa-Glyphen und Leuchtalgen am schwarzen See, Giftlachen in der Sturmspitze, Buppidos Strichlisten,
   Demogorgon-Zeichen und Schleifspuren in seinen Stollen.
   – Lage einmal je Ebene aus dem Kachelraster (fester Zufall aus Ebene und Ort): nur auf freien Feldern, nie unter freiem
     Himmel, nicht auf Türen oder vorhandener Deko. Kollision und Begehbarkeit bleiben unberührt.
   – Ruhende Teile werden einmal als kleines Bild vorgezeichnet (je Art und Spielart) und nur kopiert; nur Tropfen, Funken,
     Flammen, Tauglitzern und Schwingen werden je Bild gerechnet.
   – Alles liegt hinter Figuren und Geschossen (Mittelschicht), gedämpft in Farbe und Deckkraft; Leuchtendes meldet sein
     Licht an die Lichtkarte (Z.gfx.lightGather), kleine Glutpunkte leuchten nach dem Licht.
   – Stufe 0 (Handheld): nichts davon. Stufe 1: ruhende Details. Ab Stufe 2: Leben (Tropfen, Funken, Glitzern, Schwingen),
     Licht, eine Nebelbank, Essenschein. Stufe 3: dichter, drei Nebelbänke, Rußfahnen. Abschaltbar mit Z.gfx.off.welt55 = true (zum Messen). Kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.gfx) return;
  const G = Z.gfx, T = Z.TILE || 16, TAU = Math.PI * 2;
  const lvl = () => { const q = Z.gq; if (!q) return 2; if (q.lean) return 0; if (G.off && G.off.welt55) return 0; return q.level === -1 ? 2 : q.level; };
  const hash = (a, b) => { let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

  /* ======================= kleine Zeichenhelfer ======================= */
  function el(c, x, y, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); c.fill(); }
  function ci(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill(); }
  function li(c, x1, y1, x2, y2, w, col) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function po(c, p, col) { c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }
  /* weicher Leuchtfleck (einmal je Farbe vorgezeichnet) */
  const GLOW = new Map();
  function glowSpr(col) {
    let s = GLOW.get(col); if (s) return s;
    s = document.createElement("canvas"); s.width = s.height = 32; const g = s.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, "rgba(" + col + ",1)"); gr.addColorStop(0.35, "rgba(" + col + ",.45)"); gr.addColorStop(1, "rgba(" + col + ",0)");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); GLOW.set(col, s); return s;
  }
  function glow(c, x, y, r, col, a) { if (a <= 0.01) return; c.globalAlpha = Math.min(1, a); c.drawImage(glowSpr(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

  /* ======================= RUHENDE TEILE (Ursprung: Boden und Wand = unten Mitte auf dem Boden, Decke = oben Mitte) ======================= */
  /* je Art: [Breite, Höhe, Lage ("b" Boden, "w" Wand, "d" Decke), zeichnen(c, v)] – v = Spielart 0…2 */
  const ART = {
    /* --- Keller, Verlies, Hallen, Stollen: Kerzenstummel mit Wachslachen (Flamme lebt) --- */
    wachs: [24, 14, "b", (c, v) => {
      el(c, 0, -0.6, 10 + v, 1.6, "rgba(232,220,192,.55)");
      for (const [x, h] of [[-5, 6 + v], [1, 9 - v], [6, 4]]) { c.fillStyle = "#e4d8bc"; c.fillRect(x - 1.3, -h, 2.6, h); c.fillStyle = "rgba(255,250,230,.5)"; c.fillRect(x - 1.3, -h, 0.8, h); el(c, x + 1.2, -h + 2.5, 0.8, 1.8, "#efe6cc"); li(c, x, -h, x, -h - 1.2, 0.5, "#2a2020"); }
    }],
    /* --- Hallen: umgestoßener Kelch mit Weinlache, Teller --- */
    kelch: [28, 10, "b", (c, v) => {
      el(c, 4, -0.5, 9, 1.6, "rgba(110,20,28,.7)"); el(c, 6, -0.6, 4, 0.9, "rgba(170,40,50,.5)");
      c.save(); c.translate(-4, -2.4); c.rotate(1.35); po(c, [-3, -4, 3, -4, 1.4, 0, -1.4, 0], "#c8a048"); c.fillStyle = "#a07a30"; c.fillRect(-0.5, 0, 1, 3.4); c.fillRect(-2.2, 3.2, 4.4, 1); c.restore();
      if (v !== 1) { el(c, -11, -0.8, 5, 1.2, "#b8b0a0"); el(c, -11, -1.2, 3.4, 0.6, "#d8d0c0"); el(c, -10, -1.6, 1.6, 0.6, "#8a5a3a"); }
    }],
    /* --- Wehrgang, Torhof: abgebrochene Pfeile, ein steckender --- */
    pfeile: [30, 14, "b", (c, v) => {
      for (const [x, a, l] of [[-9, 0.08, 11], [-1, -0.04, 7], [7, 0.12, 12]]) { c.save(); c.translate(x, -0.6); c.rotate(a + (v - 1) * 0.06); li(c, -l / 2, 0, l / 2, 0, 0.9, "#7a5a3a"); po(c, [l / 2, -1.2, l / 2 + 2.6, 0, l / 2, 1.2], "#5a5a58"); c.restore(); }
      li(c, 2, 0, -3, -11, 1, "#7a5a3a"); po(c, [-3, -11, -5.6, -12, -4.4, -9.6], "#c8c0b0"); po(c, [-2.6, -10.2, -4.8, -10.8, -3.6, -8.4], "#a83a2a");
    }],
    /* --- Torhof: zerbrochener Schild mit Spinnenzeichen der Feste --- */
    schild: [22, 14, "b", (c) => {
      c.save(); c.translate(0, -5); c.rotate(-0.25); po(c, [-7, -5, 7, -5, 6, 3, 0, 8, -6, 3], "#4a3a34"); po(c, [-5.6, -3.8, 5.6, -3.8, 4.8, 2.4, 0, 6.4, -4.8, 2.4], "#6a2a30");
      ci(c, 0, 0.5, 1.6, "#c8c0d0"); for (let k = 0; k < 4; k++) { li(c, -1, -0.4 + k * 0.6, -4, -2 + k * 1.6, 0.5, "#c8c0d0"); li(c, 1, -0.4 + k * 0.6, 4, -2 + k * 1.6, 0.5, "#c8c0d0"); }
      li(c, 1, -5, 3, 8, 1, "#1a1416"); c.restore(); po(c, [6, -1, 10, -1, 9, -3], "#4a3a34");
    }],
    /* --- Verlies: Strohlager mit Napf und Löffel --- */
    stroh: [34, 8, "b", (c, v) => {
      el(c, 0, -1.4, 15, 2.6, "#6a5630"); for (let k = 0; k < 22; k++) { const x = -14 + k * 1.3, a = (hash(k, v) - 0.5) * 1.2; li(c, x, -0.4, x + Math.cos(a) * 4, -1.5 - Math.abs(Math.sin(a)) * 3, 0.6, k % 3 ? "#a88a48" : "#c8a858"); }
      el(c, 12 + v, -1.6, 3.4, 1.6, "#4a3e34"); el(c, 12 + v, -2.6, 2.8, 0.7, "#2a221c"); li(c, 9, -1, 14, -3.4, 0.6, "#8a8070");
    }],
    /* --- Hafen: Fischkorb und Taurolle --- */
    fischkorb: [30, 14, "b", (c, v) => {
      po(c, [-12, -10, -2, -10, -3, 0, -11, 0], "#7a5a34"); for (let k = 0; k < 4; k++) li(c, -11.6, -8 + k * 2.2, -2.4, -8 + k * 2.2, 0.5, "#5a3e22");
      for (const [x, y, a] of [[-9, -11, 0.3], [-5, -11.6, -0.2], [-7, -12.4, 0.1]]) { c.save(); c.translate(x, y); c.rotate(a); el(c, 0, 0, 3.4, 1.3, "#a8aa98"); po(c, [-3, 0, -5, -1.4, -5, 1.4], "#8a8c7a"); c.restore(); }
      el(c, 1, -1, 3.6, 1.2, "#a8aa98"); po(c, [-2.4, -1, -4.2, -2.2, -4.2, 0.2], "#8a8c7a");
      for (let r = 6; r > 1; r -= 1.3) { c.strokeStyle = r > 3 ? "#8a6a44" : "#a07a50"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(9 + v, -2.6, r, r * 0.45, 0, 0, TAU); c.stroke(); }
    }],
    /* --- Hafen, See: Kuo-toa-Totem (Stab, Fischschädel, Netzfetzen, Muscheln) --- */
    totem: [20, 40, "b", (c, v) => {
      li(c, 0, 0, 0, -32, 2, "#5a4630"); po(c, [-3, -1, 3, -1, 2, 1, -2, 1], "#3a2e22");
      el(c, 0, -33, 5.4, 4, "#a89c86"); el(c, 0, -32, 4, 2.6, "#988c78"); ci(c, -2.2, -34, 1.6, "#1a1410"); ci(c, 2.2, -34, 1.6, "#1a1410"); ci(c, -2.2, -34, 0.6, "#c87a8a"); ci(c, 2.2, -34, 0.6, "#c87a8a");
      for (let k = 0; k < 4; k++) li(c, -2.6 + k * 1.7, -30.4, -2.6 + k * 1.7, -29, 0.6, "#c8bea8");
      po(c, [0, -37, -4, -42, -1, -38], "#a89a80"); po(c, [0, -37, 4, -42, 1, -38], "#a89a80");
      c.strokeStyle = "rgba(160,150,120,.7)"; c.lineWidth = 0.5; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-6, -26 + k * 2.4); c.lineTo(6, -24 + k * 2.4); c.stroke(); } for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-6 + k * 3, -26); c.lineTo(-5 + k * 3 + v * 0.4, -16); c.stroke(); }
      for (const [x, y] of [[-3, -20], [3, -18], [0, -13]]) { el(c, x, y, 1.6, 1.2, "#e8c8b8"); li(c, x, y - 1, x, y - 3, 0.4, "#8a7a60"); }
    }],
    /* --- Glockenturm, Wehrgang: Federn und Kot --- */
    federn: [26, 6, "b", (c, v) => {
      for (let k = 0; k < 5; k++) { const x = -10 + k * 5 + hash(k, v) * 2, a = (hash(v, k) - 0.5) * 1.6; c.save(); c.translate(x, -0.8); c.rotate(a); el(c, 0, 0, 3, 0.9, k % 2 ? "#a8a6ae" : "#d8d4d0"); li(c, -3, 0, 3.6, 0, 0.3, "#6a6870"); c.restore(); }
      for (let k = 0; k < 6; k++) ci(c, -12 + hash(k + 9, v) * 24, -0.4, 0.7, "rgba(230,226,210,.8)");
    }],
    /* --- Spinnenschlund: Eiersäcke --- */
    eiersack: [24, 14, "b", (c, v) => {
      c.strokeStyle = "rgba(220,212,228,.5)"; c.lineWidth = 0.4; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(-11 + k * 4, 0); c.lineTo(-6 + k * 2, -9); c.stroke(); }
      for (const [x, y, r] of [[-5, -5, 4.6], [2, -6, 5.4], [7, -3.4, 3.4], [-1, -2.4, 3]]) { el(c, x, y, r, r * 0.85, "#d8d0dc"); el(c, x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, "rgba(255,255,255,.5)"); ci(c, x + r * 0.2, y + r * 0.1, r * 0.35, "rgba(120,80,140," + (0.25 + v * 0.08) + ")"); }
    }],
    /* --- Schlund, Torhof: eingesponnenes Opfer (Hand ragt heraus) --- */
    opfer: [34, 12, "b", (c, v) => {
      el(c, 0, -5, 14, 5, "#9a92a2"); for (let k = -12; k < 12; k += 2.6) li(c, k, -9.4, k + 3, -0.6, 0.5, "rgba(140,128,150,.7)");
      el(c, -10, -6, 4.4, 4.4, "#a49caa"); ci(c, -11, -6.6, 0.8, "rgba(40,24,40,.6)"); ci(c, -8.6, -6.6, 0.8, "rgba(40,24,40,.6)");
      li(c, 9, -7, 15, -10 - v, 1.6, "#b89a8a"); for (let k = 0; k < 3; k++) li(c, 15, -10 - v, 17 + k * 0.4, -12 - v + k * 1.2, 0.6, "#b89a8a");
    }],
    /* --- Schmiede, Glutgassen: Schlackehaufen mit Restglut --- */
    schlacke: [26, 10, "b", (c, v) => {
      po(c, [-12, 0, -8, -5, -3, -7, 2, -8, 7, -5, 12, 0], "#2a2222"); for (let k = 0; k < 9; k++) ci(c, -9 + hash(k, v) * 18, -1.5 - hash(v, k) * 4.5, 1 + hash(k, k) * 1.4, k % 2 ? "#3e3434" : "#1e1818");
      for (let k = 0; k < 4; k++) { const x = -6 + hash(k + 3, v) * 12, y = -1.5 - hash(v + 3, k) * 3.6; ci(c, x, y, 0.9, "#c84a1a"); ci(c, x, y, 0.45, "#ffb04a"); }
    }],
    /* --- Glutgassen, Schmiede: Kohleeimer und Zange --- */
    kohle: [24, 14, "b", (c, v) => {
      po(c, [-9, -9, -1, -9, -2, 0, -8, 0], "#3a3434"); c.fillStyle = "#5a5050"; c.fillRect(-9.4, -9.6, 8.8, 1.2); c.strokeStyle = "#5a5050"; c.lineWidth = 0.7; c.beginPath(); c.arc(-5, -9, 4, Math.PI, TAU); c.stroke();
      for (let k = 0; k < 5; k++) ci(c, -7.5 + k * 1.6, -10 + (k % 2) * 0.8, 1.3, "#141010");
      li(c, 2, -0.8, 11, -4 - v, 0.9, "#4a4444"); li(c, 2, -1.4, 11, -1.6, 0.9, "#4a4444"); ci(c, 3, -1, 1.2, "#4a4444");
    }],
    /* --- Zinnen: Ascheverwehung und verkohlte Bannerstange --- */
    asche: [36, 22, "b", (c, v) => {
      el(c, 0, -0.8, 16, 2.4, "#6a6058"); el(c, -4, -1.6, 9, 1.6, "#7a7068"); for (let k = 0; k < 8; k++) ci(c, -12 + hash(k, v) * 24, -1 - hash(v, k) * 2, 0.6, "#2a2220");
      li(c, 6, 0, 10, -20, 1.4, "#2a1e1a"); po(c, [10, -20, 16, -19, 14, -15, 17, -12, 10.4, -14], "#3a1a16"); po(c, [14, -15, 17, -12, 15, -13.6], "rgba(255,120,50,.6)");
    }],
    /* --- Sturmspitze: Giftlache (Blasen leben) --- */
    giftlache: [30, 6, "b", (c, v) => {
      el(c, 0, -0.6, 13 + v, 2, "rgba(70,110,30,.85)"); el(c, -2, -0.9, 8, 1.1, "rgba(140,200,60,.55)"); el(c, 4, -1, 2.4, 0.5, "rgba(220,255,160,.5)");
      for (let k = 0; k < 4; k++) li(c, -14 + k * 9, -0.3, -12 + k * 9, -2.6 - (k % 2), 0.6, "#5a5a30");
    }],
    /* --- Stollen: Spitzhacke und erloschene Grubenlampe --- */
    spitzhacke: [30, 18, "b", (c, v) => {
      c.save(); c.translate(-3, -1); c.rotate(-0.15 - v * 0.1); li(c, -8, 0, 8, -2, 1.3, "#6a4a2c"); c.strokeStyle = "#7a7470"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, -8); c.quadraticCurveTo(9, -2, 6, 4); c.stroke(); c.restore();
      c.fillStyle = "#3a3430"; c.fillRect(8, -8, 6, 7); c.fillStyle = "rgba(200,150,80,.35)"; c.fillRect(9, -7, 4, 4.4); li(c, 11, -8, 11, -11, 0.7, "#3a3430"); c.strokeStyle = "#3a3430"; c.lineWidth = 0.6; c.beginPath(); c.arc(11, -11.6, 1.6, 0, TAU); c.stroke();
    }],
    /* --- Stollen, Verlies: Schleifspur aus Blut --- */
    blutspur: [44, 4, "b", (c, v) => {
      for (let k = 0; k < 7; k++) { const x = -20 + k * 6.4; el(c, x, -0.5, 4 - k * 0.3, 0.8, "rgba(90,16,20," + (0.7 - k * 0.07).toFixed(2) + ")"); }
      for (let k = 0; k < 5; k++) ci(c, -18 + hash(k, v) * 36, -0.6, 0.6, "rgba(120,20,24,.7)");
    }],
    /* --- See: Muscheln, Laich, Leuchtalgen --- */
    muscheln: [28, 6, "b", (c, v) => {
      for (let k = 0; k < 5; k++) { const x = -11 + k * 5.4 + hash(k, v) * 2; el(c, x, -1.2, 2.2, 1.4, k % 2 ? "#e8c8b8" : "#c8b0a0"); li(c, x, -2.4, x, -0.2, 0.3, "rgba(90,70,60,.6)"); }
      for (let k = 0; k < 9; k++) ci(c, -8 + hash(k + 4, v) * 16, -0.8 - hash(v, k + 4) * 1.4, 0.8, "rgba(150,230,190,.75)");
    }],

    /* --- Keller, Verlies, Stollen: Mauerloch, aus dem Rattenaugen schauen (Augen leben) --- */
    loch: [16, 10, "b", (c, v) => {
      c.fillStyle = "#0a0708"; c.beginPath(); c.moveTo(-6, 0); c.quadraticCurveTo(-6, -8, 0, -8.4); c.quadraticCurveTo(6, -8, 6, 0); c.fill();
      c.strokeStyle = "rgba(120,104,90,.5)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(-7, -9.4, 0, -9.6); c.quadraticCurveTo(7, -9.4, 7, 0); c.stroke();
      for (let k = 0; k < 4; k++) ci(c, -7 + k * 4.4 + v, -0.4, 0.5, "rgba(40,30,24,.8)");
    }],

    /* --- WAND --- */
    /* Spinnenschlund, Torhof: an die Wand gesponnenes Opfer (Kokon mit Gesicht, Seidenfäden zur Wand) */
    kokonwand: [24, 40, "w", (c, v) => {
      c.strokeStyle = "rgba(170,162,178,.3)"; c.lineWidth = 0.5; for (let k = 0; k < 7; k++) { const a = -Math.PI * 0.95 + k * 0.3; c.beginPath(); c.moveTo(0, -24); c.lineTo(Math.cos(a) * 12, -24 + Math.sin(a) * 15); c.stroke(); }
      el(c, 1.6, -21, 5.6, 13, "rgba(0,0,0,.35)"); el(c, 0, -22, 5, 12.5, "#7e7684"); for (let k = -34; k < -8; k += 2.4) li(c, -6, k, 6, k + 3, 0.5, "rgba(140,128,150,.7)");
      el(c, 0, -31, 3, 3.2, "#8a8290"); ci(c, -1.1, -31.6, 0.7, "rgba(30,18,30,.7)"); ci(c, 1.1, -31.6, 0.7, "rgba(30,18,30,.7)"); el(c, 0, -29.4, 1, 0.6 + v * 0.2, "rgba(40,24,40,.5)");
      if (v === 2) { li(c, 5, -20, 9, -14, 1.2, "#b89a8a"); for (let k = 0; k < 3; k++) li(c, 9, -14, 10 + k * 0.6, -12 + k * 0.4, 0.5, "#b89a8a"); }
    }],
    /* Verlies, Stollen, Keller: Strichlisten und Kritzeleien von Gefangenen */
    strichliste: [30, 22, "w", (c, v) => {
      c.strokeStyle = v === 2 ? "rgba(110,30,30,.5)" : "rgba(220,210,190,.5)"; c.lineWidth = 0.7;
      for (let g = 0; g < 3 + v; g++) { const x0 = -13 + g * 7; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x0 + k * 1.3, -20 + (g % 2)); c.lineTo(x0 + k * 1.3 + 0.3, -14 + (g % 2)); c.stroke(); } c.beginPath(); c.moveTo(x0 - 0.6, -15); c.lineTo(x0 + 4.6, -19.4); c.stroke(); }
      /* Strichmännchen hinter Gittern / Spinne */
      if (v === 1) { c.beginPath(); c.arc(-6, -9, 1.4, 0, TAU); c.moveTo(-6, -7.6); c.lineTo(-6, -4); c.moveTo(-8, -6.4); c.lineTo(-4, -6.4); c.moveTo(-6, -4); c.lineTo(-7.4, -1.6); c.moveTo(-6, -4); c.lineTo(-4.6, -1.6); c.stroke(); for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-10 + k * 2.6, -11); c.lineTo(-10 + k * 2.6, -1); c.stroke(); } }
      else { c.beginPath(); c.ellipse(6, -7, 2, 1.6, 0, 0, TAU); for (let k = 0; k < 4; k++) { c.moveTo(4.4, -7.6 + k); c.lineTo(1.4, -9.6 + k * 2); c.moveTo(7.6, -7.6 + k); c.lineTo(10.6, -9.6 + k * 2); } c.stroke(); }
    }],
    /* Keller: Kreidezeichen (Fass-Zählung), Salpeter */
    kreide: [30, 24, "w", (c, v) => {
      c.strokeStyle = "rgba(236,230,214,.6)"; c.lineWidth = 0.8;
      c.beginPath(); c.ellipse(-8, -16, 4, 5, 0, 0, TAU); c.moveTo(-12, -16); c.lineTo(-4, -16); c.stroke();
      for (let k = 0; k < 3 + v; k++) { c.beginPath(); c.moveTo(-1 + k * 2, -19); c.lineTo(-1 + k * 2, -13); c.stroke(); }
      c.beginPath(); c.moveTo(-12, -8); c.lineTo(12, -8); c.stroke(); c.beginPath(); c.moveTo(4, -6); c.lineTo(8, -2); c.moveTo(8, -6); c.lineTo(4, -2); c.stroke();
      el(c, 6, -20, 7, 3, "rgba(220,226,200,.14)");
    }],
    salpeter: [34, 30, "w", (c, v) => {
      for (let k = 0; k < 5; k++) { const x = -12 + k * 6 + hash(k, v) * 3; c.fillStyle = "rgba(20,26,18,.16)"; c.beginPath(); c.ellipse(x + 1.5, -24 + hash(k + 2, v) * 4, 2 + hash(v, k) * 1.5, 6 + hash(k + 2, v) * 8, 0, 0, TAU); c.fill(); }
      for (let k = 0; k < 18; k++) ci(c, -14 + hash(k, v + 7) * 28, -28 + hash(v + 7, k) * 14, 0.5 + hash(k, 3) * 0.6, "rgba(226,230,210,.35)");
    }],
    /* Verlies: Wandfesseln mit Ketten */
    fessel: [26, 32, "w", (c, v) => {
      for (const s of [-1, 1]) { const x = s * 8; c.fillStyle = "#2a2626"; c.fillRect(x - 2, -31, 4, 4); ci(c, x, -29, 0.8, "#5a5450");
        c.strokeStyle = "#4a4440"; c.lineWidth = 0.9; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + s * k * 0.6, -25 + k * 2.6, k % 2 ? 0.6 : 1.3, 1.5, 0, 0, TAU); c.stroke(); }
        c.lineWidth = 1.3; c.beginPath(); c.arc(x + s * 2.4, -13.4, 2.6, 0, TAU); c.stroke(); }
      el(c, 0, -0.6, 10, 1.4, "rgba(60,20,20,.35)");
    }],
    /* Feste der Fäden: Drow-Banner (Violett, Spinne in Silber) */
    drowbanner: [18, 40, "w", (c, v) => {
      c.fillStyle = "#2a2226"; c.fillRect(-9, -40, 18, 2); ci(c, -9, -39, 1.4, "#3a3236"); ci(c, 9, -39, 1.4, "#3a3236");
      po(c, [-7, -38, 7, -38, 7, -10, 0, -14 - v, -7, -10], "#3a1848"); po(c, [-7, -38, -4, -38, -4, -11, -7, -10], "rgba(20,8,26,.4)");
      c.strokeStyle = "rgba(200,196,208,.75)"; c.lineWidth = 0.6; c.strokeRect(-5.6, -36.4, 11.2, 20);
      ci(c, 0, -27, 2, "#c8c4d0"); ci(c, 0, -24.2, 1.3, "#c8c4d0"); for (let k = 0; k < 4; k++) { li(c, -1.4, -27.6 + k * 1.2, -4.6, -30 + k * 2.4, 0.5, "#c8c4d0"); li(c, 1.4, -27.6 + k * 1.2, 4.6, -30 + k * 2.4, 0.5, "#c8c4d0"); }
      li(c, 0, -36, 0, -29, 0.4, "rgba(200,196,208,.7)");
    }],
    /* Wehrgang, Torhof: Pfeile in der Mauer */
    pfeilwand: [30, 30, "w", (c, v) => {
      for (const [x, y, a] of [[-8, -24, 0.3], [2, -19, -0.2], [9, -27, 0.1]].slice(0, 2 + (v > 0 ? 1 : 0))) { li(c, x, y, x - Math.cos(a) * 10, y - Math.sin(a) * 10 - 1, 0.9, "#7a5a3a"); const ex = x - Math.cos(a) * 10, ey = y - Math.sin(a) * 10 - 1; po(c, [ex, ey, ex - 3, ey - 1.6, ex - 2, ey + 0.8], "#c8c0b0"); el(c, x, y, 1.2, 0.8, "rgba(20,14,12,.6)"); }
      for (let k = 0; k < 4; k++) li(c, -6 + k * 4, -14, -5 + k * 4 + hash(k, v) * 2, -10, 0.4, "rgba(30,22,20,.5)");
    }],
    /* Hafen: Fischernetz zum Trocknen */
    netz: [40, 30, "w", (c, v) => {
      ci(c, -16, -28, 1.2, "#5a4630"); ci(c, 16, -28, 1.2, "#5a4630");
      c.strokeStyle = "rgba(170,150,110,.75)"; c.lineWidth = 0.5;
      for (let k = 0; k <= 8; k++) { const x = -16 + k * 4; c.beginPath(); c.moveTo(x, -28 + Math.sin(k / 8 * Math.PI) * 6); c.lineTo(x * 0.9, -6 + Math.sin(k / 8 * Math.PI) * 4); c.stroke(); }
      for (let r = 0; r < 6; r++) { c.beginPath(); for (let k = 0; k <= 8; k++) { const x = -16 + k * 4, y = -28 + r * 4 + Math.sin(k / 8 * Math.PI) * (6 - r * 0.4); x === -16 ? c.moveTo(x * (1 - r * 0.02), y) : c.lineTo(x * (1 - r * 0.02), y); } c.stroke(); }
      for (const [x, y] of [[-8, -12], [4, -9], [10, -16]]) ci(c, x, y, 1.3, "#c87a3a");
      if (v) { c.save(); c.translate(-2, -15); el(c, 0, 0, 3, 1.1, "#a8aa98"); c.restore(); }
    }],
    /* See, Hafen: Kuo-toa-Glyphen (Fischauge, Wellen, Zähne) in bleichem Rosa */
    kuoglyphe: [30, 30, "w", (c, v) => {
      c.strokeStyle = "rgba(190,118,132,.38)"; c.lineWidth = 1;
      c.beginPath(); c.ellipse(0, -18, 8, 5, 0, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, -18, 2.4, 0, TAU); c.stroke(); ci(c, 0, -18, 1, "rgba(190,118,132,.5)");
      c.beginPath(); for (let k = 0; k < 7; k++) { const x = -12 + k * 4; k ? c.lineTo(x, -7 + (k % 2) * 2) : c.moveTo(x, -7); } c.stroke();
      for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-8 + k * 4, -25); c.lineTo(-6 + k * 4, -28 - v); c.lineTo(-4 + k * 4, -25); c.stroke(); }
      el(c, 0, -10, 12, 2, "rgba(70,120,90,.18)");
    }],
    /* Schmiede, Glutgassen: Werkzeugtafel (Zangen, Hämmer, Meißel) */
    werkzeug: [34, 30, "w", (c, v) => {
      c.fillStyle = "#3a2a1e"; c.fillRect(-15, -30, 30, 20); c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(-15, -12, 30, 2);
      for (let k = 0; k < 5; k++) ci(c, -12 + k * 6, -28, 0.7, "#8a8078");
      li(c, -12, -28, -13, -18, 1, "#5a5450"); li(c, -12, -28, -10.6, -18, 1, "#5a5450");
      li(c, -6, -28, -6, -17, 1, "#6a4a2c"); c.fillStyle = "#5a5450"; c.fillRect(-8.6, -19, 5.2, 3);
      li(c, 0, -28, 0, -20, 0.8, "#7a7470"); po(c, [-1, -20, 1, -20, 0, -17], "#9a948e");
      li(c, 6, -28, 6, -15, 1, "#6a4a2c"); c.fillStyle = "#4a4444"; c.fillRect(3, -17, 6, 4);
      if (v !== 2) { li(c, 12, -28, 11, -19, 1, "#5a5450"); li(c, 12, -28, 13.4, -19, 1, "#5a5450"); } else { c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(10.4, -27, 3, 9); }
    }],
    /* Glutgassen, Schmiede: Duergar-Clanrune auf Eisenplatte (Glut lebt) */
    clanrune: [22, 30, "w", (c, v) => {
      c.fillStyle = "#2a2424"; c.fillRect(-9, -30, 18, 20); c.fillStyle = "#3a3232"; c.fillRect(-9, -30, 18, 2); for (const [x, y] of [[-7, -28], [7, -28], [-7, -12], [7, -12]]) ci(c, x, y, 0.8, "#5a5050");
      c.strokeStyle = "#6a2a10"; c.lineWidth = 1.6; c.beginPath(); const R = [[[-4, -26], [0, -22], [4, -26], [4, -14], [-4, -14], [-4, -22]], [[-4, -25], [4, -15], [0, -20], [-4, -15], [4, -25]], [[0, -26], [0, -14], [-4, -18], [4, -18], [0, -22]]][v];
      R.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
    }],
    /* Ruß über Feuerstellen (Glutgassen, Schmiede, Zinnen, Hallen) */
    russ: [26, 44, "w", (c, v) => {
      for (let k = 0; k < 9; k++) { const y = -8 - k * 4, w = 3 + k * 1.1 + v; el(c, Math.sin(k * 0.7 + v) * 2.4, y, w, 3.4, "rgba(14,8,8," + (0.12 - k * 0.009).toFixed(3) + ")"); }
      for (let k = 0; k < 3; k++) li(c, -3 + k * 3, -8, -2 + k * 3 + Math.sin(k + v) * 2, -30 - k * 3, 1.4, "rgba(14,8,8,.1)");
    }],
    /* Zinnen, Sturmspitze: Krallenspuren */
    kralle: [24, 30, "w", (c, v) => {
      for (let k = 0; k < 4; k++) { const x = -6 + k * 4; c.fillStyle = "rgba(14,8,8,.6)"; c.beginPath(); c.moveTo(x, -28 + k); c.quadraticCurveTo(x + 3 + v, -18, x + 1, -8 + k * 0.5); c.lineTo(x + 2, -8 + k * 0.5); c.quadraticCurveTo(x + 4.4 + v, -18, x + 1, -28 + k); c.fill();
        c.strokeStyle = "rgba(200,180,160,.25)"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x + 1.6, -27 + k); c.quadraticCurveTo(x + 4.4 + v, -18, x + 2.2, -9 + k * 0.5); c.stroke(); }
    }],
    /* Stollen (Buppido), See: Demogorgon-Zeichen – zwei Köpfe auf gegabeltem Stamm, mit Handabdrücken */
    demogorgon: [30, 36, "w", (c, v) => {
      c.strokeStyle = "rgba(96,22,26,.5)"; c.lineWidth = 1.5; c.lineCap = "round";
      c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -18); c.lineTo(-6, -26); c.moveTo(0, -18); c.lineTo(6, -26); c.stroke();
      c.beginPath(); c.arc(-7, -28.6, 2.6, 0, TAU); c.moveTo(9.6, -28.6); c.arc(7, -28.6, 2.6, 0, TAU); c.stroke();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-3 * s, -13); c.quadraticCurveTo(-10 * s, -14, -12 * s, -8); c.stroke(); }
      c.lineCap = "butt";
      for (const [x, y] of [[-11, -20], [12, -14]].slice(0, 1 + (v > 0 ? 1 : 0))) { el(c, x, y, 2.2, 2.6, "rgba(96,20,24,.4)"); for (let k = 0; k < 4; k++) li(c, x - 1.6 + k * 1.1, y - 2, x - 2 + k * 1.3, y - 5, 0.9, "rgba(96,20,24,.36)"); }
      for (let k = 0; k < 3; k++) li(c, -1 + k, -6, -1.2 + k + hash(k, v), -1 - hash(v, k) * 3, 0.6, "rgba(110,20,24,.5)");
    }],
    /* Glockenturm: Taubennest in Mauerloch */
    nest: [20, 34, "w", (c, v) => {
      c.fillStyle = "#120e0e"; c.beginPath(); c.moveTo(-8, -20); c.lineTo(8, -20); c.lineTo(8, -30); c.quadraticCurveTo(0, -36, -8, -30); c.fill();
      el(c, 0, -21, 7, 2.4, "#6a5634"); for (let k = 0; k < 8; k++) li(c, -7 + k * 2, -20, -5 + k * 2, -23 + (k % 2), 0.6, "#8a7044");
      if (v !== 1) { el(c, -1, -23.6, 3.6, 2.6, "#8a8890"); ci(c, 2.2, -25.2, 1.6, "#9a98a0"); c.fillStyle = "#c87a60"; c.fillRect(3.4, -25.4, 1.2, 0.6); }
      else { el(c, -2, -22.6, 1.4, 1.1, "#e8e4d8"); el(c, 1, -22.6, 1.4, 1.1, "#e0dcd0"); }
      for (let k = 0; k < 6; k++) ci(c, -6 + hash(k, v) * 12, -19 + hash(v, k) * 10, 0.6, "rgba(230,226,210,.6)");
    }],
    /* Sturmspitze: giftgrünes Moos, das tropft */
    giftmoos: [30, 26, "w", (c, v) => {
      for (let k = 0; k < 7; k++) { const x = -13 + k * 4.2, h = 4 + hash(k, v) * 12; el(c, x, -24, 3, 2, "#3a5a1e"); c.fillStyle = "rgba(110,170,40,.5)"; c.fillRect(x - 0.5, -24, 1, h); ci(c, x, -24 + h, 0.9, "rgba(170,230,80,.7)"); }
    }],

    /* --- DECKE (y nach unten) --- */
    /* kleiner Tropfstein (Tropfen leben) */
    zapfen: [12, 12, "d", (c, v) => { po(c, [-4, 0, 4, 0, 0.6, 8 + v * 2, -0.4, 8 + v * 2], "rgba(40,34,36,.85)"); po(c, [-2, 0, 0, 0, 0, 6 + v * 2], "rgba(120,110,100,.25)"); }],
    /* Seidenfäden mit Tau */
    faden: [30, 40, "d", (c, v) => {
      c.strokeStyle = "rgba(220,212,228,.45)"; c.lineWidth = 0.5;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-12 + k * 7, 0); c.quadraticCurveTo(-10 + k * 7 + v, 18, -12 + k * 7 + (k % 2 ? 4 : -2), 22 + k * 4 + v * 3); c.stroke(); }
      c.beginPath(); c.moveTo(-12, 3); c.quadraticCurveTo(0, 12, 9, 3); c.stroke();
    }],
    /* Wurzeln (Keller, Sturmspitze) */
    wurzeln: [30, 26, "d", (c, v) => {
      for (let k = 0; k < 4; k++) { c.strokeStyle = k % 2 ? "#3a2a1c" : "#4a3624"; c.lineWidth = 2 - k * 0.35; c.beginPath(); c.moveTo(-10 + k * 6, 0); c.bezierCurveTo(-12 + k * 6, 8, -6 + k * 6 + v, 12, -8 + k * 7, 16 + k * 2 + v * 2); c.stroke(); }
    }]
  };

  /* lebende Arten: Lage wie oben, Zeichnen je Bild (billig) */
  const LEBT = { loch: 1, wachs: 1, schlacke: 1, giftlache: 1, zapfen: 1, faden: 1, clanrune: 1, muscheln: 1, demogorgon: 1, kettenzug: 1, gloeckchen: 1, eiersack: 1 };
  /* rein lebende Deckenteile (kein Bild) */
  const DYN = { kettenzug: [30, 70, "d"], gloeckchen: [12, 40, "d"] };

  /* ======================= Bausätze je Gebiet ======================= */
  /* b = Boden, w = Wand (Augenhöhe über dem Boden), d = Decke; je Eintrag [Art, Gewicht] */
  const KIT = {
    torhof: { b: [["pfeile", 3], ["schild", 2], ["opfer", 0.6]], w: [["drowbanner", 3], ["pfeilwand", 2], ["kokonwand", 0.6]], d: [["faden", 3]] },
    keller: { b: [["wachs", 3], ["loch", 1.6], ["blutspur", 0.4]], w: [["kreide", 3], ["salpeter", 3], ["strichliste", 1]], d: [["zapfen", 4], ["wurzeln", 2], ["faden", 1]] },
    hallen: { b: [["kelch", 3], ["wachs", 2]], w: [["drowbanner", 2], ["russ", 2]], d: [] },
    wehrgang: { b: [["pfeile", 3], ["federn", 2]], w: [["pfeilwand", 3]], d: [] },
    verlies: { b: [["stroh", 3], ["wachs", 2], ["loch", 1.4], ["blutspur", 1.2]], w: [["strichliste", 4], ["fessel", 3], ["salpeter", 2]], d: [["zapfen", 4]] },
    hafen: { b: [["fischkorb", 3], ["totem", 1.2]], w: [["netz", 3], ["kuoglyphe", 1]], d: [["zapfen", 2]] },
    glocken: { b: [["federn", 4]], w: [["nest", 3], ["drowbanner", 1]], d: [["gloeckchen", 3]] },
    schlund: { b: [["eiersack", 3], ["opfer", 2.5]], w: [["kokonwand", 3], ["drowbanner", 1]], d: [["faden", 4], ["zapfen", 1]], wd: 0.45 },
    schmiede: { b: [["schlacke", 3], ["kohle", 2]], w: [["werkzeug", 3], ["clanrune", 2], ["russ", 2]], d: [["kettenzug", 3]] },
    zinnen: { b: [["asche", 3], ["federn", 1]], w: [["kralle", 3], ["russ", 2]], d: [] },
    see: { b: [["muscheln", 3], ["totem", 2]], w: [["kuoglyphe", 4], ["salpeter", 1], ["demogorgon", 0.4]], d: [["zapfen", 4]], wd: 0.6 },
    glut: { b: [["schlacke", 3], ["kohle", 2]], w: [["clanrune", 4], ["russ", 3], ["werkzeug", 1.5]], d: [["kettenzug", 4]] },
    sturm: { b: [["giftlache", 3]], w: [["giftmoos", 3], ["kralle", 1.5]], d: [["wurzeln", 2]] },
    stollen: { b: [["spitzhacke", 2.5], ["blutspur", 2], ["wachs", 1], ["loch", 0.8]], w: [["strichliste", 3], ["demogorgon", 1.2]], d: [["zapfen", 4]], wd: 0.6 }
  };
  function wahl(list, r) { let s = 0; for (const e of list) s += e[1]; let x = r * s; for (const e of list) { x -= e[1]; if (x <= 0) return e[0]; } return list[list.length - 1][0]; }

  /* ======================= Vorgezeichnete Bilder ======================= */
  /* Wandkritzeleien liegen tief an der Wand (Kniehöhe, wie von Sitzenden geritzt), alles andere an der Wand hoch über Kopfhöhe */
  const TIEF = { strichliste: 1, kreide: 1, kuoglyphe: 1, kralle: 1 };
  const SPR = new Map(), SK = 3, GR = 1.3; /* GR: Zeichengröße der ruhenden Teile (Kachel 16) */
  function spr(kind, v) {
    const key = kind + v; let s = SPR.get(key); if (s) return s;
    const a = ART[kind]; const w = a[0], h = a[1], d = a[2] === "d";
    s = document.createElement("canvas"); s.width = (w + 8) * SK; s.height = (h + 8) * SK;
    const g = s.getContext("2d"); g.scale(SK, SK); g.translate(w / 2 + 4, d ? 4 : h + 4); g.lineCap = "butt";
    try { a[3](g, v); } catch (e) { console.warn(e); }
    /* in die Wand mischen: Wandteile deutlich dunkler und matter als Figuren, Bodenteile etwas; Kritzeleien rau wie Kreide auf Stein */
    if (a[2] !== "d") { g.globalCompositeOperation = "source-atop"; g.fillStyle = a[2] === "w" ? "rgba(22,16,14,.42)" : "rgba(22,16,14,.16)"; g.fillRect(-w, -h - 8, w * 3, h * 3); }
    if (TIEF[kind]) { g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 260; i++) { g.fillStyle = "rgba(0,0,0," + (0.35 + hash(i, v + 3) * 0.5).toFixed(2) + ")"; g.fillRect(-w / 2 - 2 + hash(i, v) * (w + 4), -h - 2 + hash(v + 9, i) * (h + 4), 0.7, 0.7); } }
    g.globalCompositeOperation = "source-over";
    s._w = w + 8; s._h = h + 8; s._ox = w / 2 + 4; s._oy = d ? 4 : h + 4;
    SPR.set(key, s); return s;
  }

  /* ======================= Lage je Ebene ======================= */
  let lvRef = null, items = [], lights = [], ausN = -1;
  function belegtSammeln(lv, W, H, belegt, belegtW) {
    /* auch Requisiten, Beute, Schilder, Lichter, Fallen und Belohnungen anderer Module freihalten (Kachel- oder Pixellage) */
    for (const k of ["props", "loot", "lights", "rewards", "feats", "traps"]) {
      const arr = lv[k]; if (!Array.isArray(arr)) continue;
      for (const d of arr) { if (!d || typeof d.x !== "number" || typeof d.y !== "number" || d.kind === "window") continue; const px0 = d.x > W + 2 || d.y > H + 2, tx = px0 ? Math.floor(d.x / T) : Math.round(d.x), ty = px0 ? Math.floor(d.y / T) : Math.round(d.y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { belegt.add((tx + dx) + "," + (ty + dy)); if (!dx) belegtW.add(tx + "," + (ty + dy)); } }
    }
  }
  function stueckeSetzen(lv, kit, W, H, get, offen, belegt, belegtW) {
    /* Stücke der Ausstattung (Gestelle, Tafeln, Wandschmuck), Opfernischen und Kampfspuren großzügig freihalten */
    try {
      const aus = Z.ausstattung ? Z.ausstattung() : []; ausN = aus.length;
      for (const p of aus) { if (!p || typeof p.x !== "number") continue; const px0 = Math.round(p.x), py0 = Math.round(p.y), hw = Math.ceil((p.w || 2) / 2) + 1;
        /* Wandstücke: Wand weit freihalten, Boden darunter nur knapp; Bodenstücke (Gestelle reichen hoch): Boden knapp, Wand darüber weit */
        for (let dy = -6; dy <= 1; dy++) for (let dx = -hw - 1; dx <= hw + 1; dx++) belegtW.add((px0 + dx) + "," + (py0 + dy));
        const fw = p.wall ? 1 : hw; for (let dy = -1; dy <= 0; dy++) for (let dx = -fw; dx <= fw; dx++) belegt.add((px0 + dx) + "," + (py0 + dy)); }
      for (const n of (Z.nischen ? Z.nischen() : []) || []) for (let dy = -4; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { belegt.add((n.x + dx) + "," + (n.y + dy)); belegtW.add((n.x + dx) + "," + (n.y + dy)); }
    } catch (e) { }
    const frei = (x, y) => get(x, y) === 0 && !belegt.has(x + "," + y);
    const freiW = (x, y) => get(x, y) === 0 && !belegtW.has(x + "," + y);
    const seed = (lv.seed | 0) ^ 0x55;
    const dicht = lvl() >= 3 ? 1.3 : 1;
    const nimm = (x, y, w) => { for (let k = -w; k <= w; k++) { belegt.add((x + k) + "," + y); belegtW.add((x + k) + "," + y); } };
    for (let y = 1; y < H - 1; y++) {
      let lastB = -99, lastW = -99, lastD = -99;
      for (let x = 1; x < W - 1; x++) {
        /* Boden: freies Feld über festem Boden, zwei Felder Luft darüber */
        if (get(x, y + 1) === 1 && get(x, y) === 0 && get(x, y - 1) === 0 && get(x - 1, y + 1) === 1 && get(x + 1, y + 1) === 1) {
          const r = hash(x * 31 + seed, y * 17);
          if (r < 0.13 * dicht && x - lastB > 5 && kit.b.length && frei(x, y) && frei(x - 1, y) && frei(x + 1, y)) {
            const k = wahl(kit.b, hash(x, y + seed)); items.push({ k: k, v: (hash(y, x + seed) * 3) | 0, x: x * T + 8, y: (y + 1) * T, l: "b", s: hash(x + 7, y) }); lastB = x; nimm(x, y, 1);
          } else if (hash(x * 7 + seed, y * 41 + 3) < 0.3 * dicht * (kit.wd || 1) && x - lastW > 6 && x - lastB > 1 && kit.w.length) {
            const k = wahl(kit.w, hash(x + seed, y));
            let ok = true;
            if (TIEF[k]) { for (let dx = -1; dx <= 1; dx++) if (!freiW(x + dx, y) || offen(x + dx, y)) ok = false; }
            else { for (let dy = 2; dy <= 5 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!freiW(x + dx, y - dy) || offen(x + dx, y - dy)) { ok = false; break; } }
            if (ok) { items.push({ k: k, v: (hash(y + 3, x + seed) * 3) | 0, x: x * T + 8, y: (y + 1) * T, l: "w", s: hash(x + 5, y) }); lastW = x; if (TIEF[k]) nimm(x, y, 1); else for (let dy = 2; dy <= 5; dy++) nimm(x, y - dy, 1); }
          }
        }
        /* Decke: freies Feld unter festem Fels, darunter mindestens drei Felder Luft */
        if (kit.d.length && get(x, y - 1) === 1 && frei(x, y) && get(x, y + 1) === 0 && get(x, y + 2) === 0 && !offen(x, y) && x - lastD > 6) {
          const r = hash(x * 13 + seed, y * 29 + 1);
          if (r < 0.11 * dicht) { const k = wahl(kit.d, hash(x + 3, y + seed)); items.push({ k: k, v: (hash(y + 9, x) * 3) | 0, x: x * T + 8, y: y * T, l: "d", s: hash(x + 11, y), lang: (get(x, y + 3) === 0 && get(x, y + 4) === 0) }); lastD = x; nimm(x, y, 1); }
        }
      }
    }
    for (const it of items) {
      const L = LICHT[it.k]; if (L) lights.push([it, L]);
    }
  }
  function bauen(lv) {
    lvRef = lv; items = []; lights = []; ausN = Z.ausstattung ? Z.ausstattung().length : -1;
    const kit = KIT[lv.biome]; if (!kit || lv.hub || lv.arena || lv.passage) return;
    const W = lv.W, H = lv.H, get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 1 : lv.get(x, y));
    const offen = (x, y) => !!(G.isOpen && G.isOpen(x, y));
    const belegt = new Set(), belegtW = new Set(); /* belegtW: engere Sperre für Wandteile (sie hängen höher als die meiste Deko) */
    for (const d of lv.decor || []) { for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) belegt.add((d.x + dx) + "," + (d.y + dy)); for (let dy = -1; dy <= 0; dy++) belegtW.add(d.x + "," + (d.y + dy)); }
    for (const d of lv.doors || []) for (let dy = -3; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { belegt.add((d.x + dx) + "," + (d.y + dy)); belegtW.add((d.x + dx) + "," + (d.y + dy)); }
    belegtSammeln(lv, W, H, belegt, belegtW);
    stueckeSetzen(lv, kit, W, H, get, offen, belegt, belegtW);
  }
  /* Licht der leuchtenden Teile: [dx, dy, Radius, Farbe, Stärke] */
  const LICHT = { schlacke: [0, -4, 46, "#ff7a2a", 0.32], clanrune: [0, -20, 40, "#ff8a3a", 0.26], giftlache: [0, -2, 40, "#9ad040", 0.22], muscheln: [0, -2, 34, "#8ae0b0", 0.2], demogorgon: [0, -18, 44, "#c0303a", 0.16], kettenzug: [0, 46, 56, "#ff8a3a", 0.3], wachs: [0, -10, 46, "#ffc070", 0.3], eiersack: [0, -6, 30, "#b07ad0", 0.12] };

  /* Lage und Größe: Boden und Decke 1,3-fach; Wand hoch = Unterkante 40 px über dem Boden (über Kopfhöhe), 1,0-fach;
     Wand tief = Kniehöhe, 0,8-fach, blasser */
  function lage(it) { if (it.l !== "w") return [it.y, GR, 1]; return TIEF[it.k] ? [it.y + 3, 0.8, 0.62] : [it.y - 40, 1, it.k === "kokonwand" ? 0.62 : 0.78]; }
  function sichtbar(cam, x, y, m) { return x > cam.x - m && x < cam.x + cam.w + m && y > cam.y - m - 40 && y < cam.y + cam.h + m + 40; }

  /* ======================= Zeichnen (Mittelschicht, hinter Figuren) ======================= */
  function zeichnen(c, cam, t) {
    const L = lvl(); if (L < 1) return; const lv = Z.level; if (!lv) return;
    if (lv !== lvRef || (Z.ausstattung && Z.ausstattung().length !== ausN)) bauen(lv); /* Ausstattung baut sich evtl. erst nach uns auf */
    if (L >= 2 && !(G.off && G.off.welt55luft)) try { fern(c, cam, t, cam.y - 40, cam.h + 80); } catch (e) { }
    if (!items.length) return;
    const leben = L >= 2;
    c.save();
    for (const it of items) {
      if (!sichtbar(cam, it.x, it.y, 60)) continue;
      const dyn = DYN[it.k];
      if (!dyn) {
        const s = spr(it.k, it.v), lg = lage(it), wy = lg[0], gr = lg[1];
        c.globalAlpha = lg[2];
        c.drawImage(s, it.x - s._ox * gr, wy - s._oy * gr, s._w * gr, s._h * gr);
        c.globalAlpha = 1;
      }
      if (leben && LEBT[it.k]) try { lebe(c, it, t); } catch (e) { }
      else if (DYN[it.k]) try { lebe(c, it, 0); } catch (e) { }
    }
    c.restore();
  }
  const STUECK_BILD = {
    wachs(c, t, x, s, y, it) {
      for (const [dx, h] of [[-5, 6 + it.v], [1, 9 - it.v], [6, 4]]) { if (dx === 6 && it.v === 2) continue; const f = 1 + 0.25 * Math.sin(t * 14 + dx + s * 9) + 0.12 * Math.sin(t * 31 + dx); const fx = x + dx + Math.sin(t * 3 + dx) * 0.3, fy = y - h - 1.2;
        c.fillStyle = "rgba(255,150,60,.9)"; c.beginPath(); c.moveTo(fx - 1, fy); c.quadraticCurveTo(fx - 0.9, fy - 2 * f, fx, fy - 3.4 * f); c.quadraticCurveTo(fx + 0.9, fy - 2 * f, fx + 1, fy); c.fill(); ci(c, fx, fy - 0.8, 0.5, "#fff0c8"); }
      /* eine Motte umkreist das Licht */
      if (s > 0.4) { const a = t * (2.2 + s) + s * 20, mx = x + Math.cos(a) * (7 + Math.sin(t * 1.3) * 2), my = y - 16 + Math.sin(a * 1.3) * 4, fl = Math.abs(Math.sin(t * 34)); el(c, mx - 1, my, 1.3, 0.5 + fl * 0.5, "rgba(232,220,192,.8)", -0.4); el(c, mx + 1, my, 1.3, 0.5 + fl * 0.5, "rgba(232,220,192,.8)", 0.4); }
    },
    loch(c, t, x, s, y) {
      /* zwei Augenpaare, die blinzeln, verschwinden und wiederkommen */
      const per = 7 + s * 6, p = (t + s * 40) % per; if (p > per * 0.55) return;
      const zu = Math.sin(t * 1.7 + s * 9) > 0.93, dx = Math.sin(t * 0.4 + s * 5) * 1.6;
      if (!zu) { c.fillStyle = "rgba(255,90,60,.95)"; c.fillRect(x - 2.2 + dx, y - 4.6, 1.1, 1.1); c.fillRect(x + 0.9 + dx, y - 4.6, 1.1, 1.1); }
    },
    schlacke(c, t, x, s, y) {
      /* ab und zu ein Funke aus der Restglut */
      const p = (t * 0.6 + s * 7) % 3; if (p < 1) { const k = p; c.fillStyle = "rgba(255,180,80," + (1 - k).toFixed(2) + ")"; c.fillRect(x - 4 + s * 8 + Math.sin(k * 6) * 2, y - 5 - k * 16, 1, 1); }
    },
    giftlache(c, t, x, s, y) {
      for (let k = 0; k < 2; k++) { const p = (t * 0.7 + k * 0.5 + s * 3) % 1.6; if (p < 1) { const bx = x - 6 + k * 9 + s * 3, r = 0.6 + p * 1.4; c.strokeStyle = "rgba(200,255,120," + (0.7 * (1 - p)).toFixed(2) + ")"; c.lineWidth = 0.5; c.beginPath(); c.arc(bx, y - 1 - r * 0.4, r, Math.PI, TAU); c.stroke(); } }
    },
    zapfen(c, t, x, s, y, it) {
      /* Tropfen: bildet sich, fällt, zerspritzt am Boden */
      const per = 2.4 + s * 2.2, p = (t + s * 11) % per, ty = y + 8 + it.v * 2;
      const wasser = it.lang; const col = Z.biome && Z.biome.bg === "lake" ? "rgba(150,230,200," : "rgba(210,220,200,";
      if (p < 1.2) ci(c, x + 0.1, ty + p * 1.2, 0.5 + p * 0.5, col + ".7)");
      else { const f = p - 1.2, dy = 0.5 * 600 * f * f; const fallH = wasser ? 70 : 40; if (dy < fallH) { c.fillStyle = col + ".75)"; c.fillRect(x - 0.4, ty + 1.4 + dy, 0.9, 2.2); } else if (f < 0.6) { const k = (dy - fallH) / 40; c.fillStyle = col + (0.6 * Math.max(0, 1 - k)).toFixed(2) + ")"; c.fillRect(x - 2 - k * 3, ty + fallH - k * 3, 0.8, 0.8); c.fillRect(x + 1.2 + k * 3, ty + fallH - k * 2.4, 0.8, 0.8); } }
    },
    faden(c, t, x, s, y, it) {
      /* Tautropfen glitzern auf den Fäden */
      for (let k = 0; k < 4; k++) { const a = 0.5 + 0.5 * Math.sin(t * 1.7 + k * 2.1 + s * 9); if (a < 0.55) continue; const fx = x - 12 + k * 7 + (k % 2 ? 2 : -1) + it.v * 0.4, fy = y + 14 + k * 2.4 + it.v; ci(c, fx, fy, 0.7, "rgba(240,236,250,.75)"); c.globalAlpha = (a - 0.55) * 2; ci(c, fx + 0.2, fy - 0.2, 0.35, "#ffffff"); c.fillStyle = "rgba(255,255,255,.6)"; c.fillRect(fx - 1.8, fy - 0.15, 3.6, 0.3); c.fillRect(fx - 0.15, fy - 1.8, 0.3, 3.6); c.globalAlpha = 1; }
    },
    clanrune(c, t, x, s, y, it) {
      const a = 0.3 + 0.2 * Math.sin(t * 1.3 + s * 6), lg = lage(it), wy = lg[0], gr = lg[1], sp = spr("clanrune", it.v);
      c.globalCompositeOperation = "lighter"; c.globalAlpha = a; c.drawImage(sp, x - sp._ox * gr, wy - sp._oy * gr, sp._w * gr, sp._h * gr); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    },
    kettenzug(c, t, x, s, y, it) {
      /* Kettenzug mit Haken; jeder zweite trägt einen Gießtiegel, der Funken streut */
      const len = it.lang ? 40 + s * 18 : 18 + s * 8, sw = Math.sin(t * 0.9 + s * 6) * 0.06 * (t ? 1 : 0);
      c.save(); c.translate(x, y); c.rotate(sw);
      c.fillStyle = "#2a2424"; c.fillRect(-4, 0, 8, 3); ci(c, 0, 5, 3.4, "#3a3232"); ci(c, 0, 5, 1.2, "#5a5050");
      c.strokeStyle = "#4a4440"; c.lineWidth = 0.9; for (let k = 0, yy = 8; yy < len; yy += 3, k++) { c.beginPath(); c.ellipse(0, yy, k % 2 ? 0.5 : 1.2, 1.6, 0, 0, TAU); c.stroke(); }
      if (it.v === 0) { c.strokeStyle = "#4a4440"; c.lineWidth = 1.4; c.beginPath(); c.arc(1.6, len + 3, 3, Math.PI * 0.9, Math.PI * 2.4); c.stroke(); }
      else { li(c, -5, len + 4, 0, len, 0.6, "#4a4440"); li(c, 5, len + 4, 0, len, 0.6, "#4a4440"); po(c, [-6, len + 4, 6, len + 4, 4.6, len + 12, -4.6, len + 12], "#3a3030"); el(c, 0, len + 4.4, 5.4, 1.2, it.v === 1 ? "#ffb04a" : "#c8501a"); }
      c.restore();
      if (it.v !== 0 && t) { for (let k = 0; k < 3; k++) { const p = (t * 0.9 + k * 0.37 + s * 5) % 2.2; if (p > 1) continue; const sx = x + Math.sin(sw) * -len + (hash(k, (t * 0.9 + s * 5) / 2.2 | 0) - 0.5) * 8 + p * (k - 1) * 6, sy = y + len + 10 + p * p * 60; c.fillStyle = "rgba(255," + (160 + k * 30) + ",70," + (1 - p).toFixed(2) + ")"; c.fillRect(sx, sy, 1, 1.4); } }
    },
    gloeckchen(c, t, x, s, y, it) {
      const len = it.lang ? 26 + s * 10 : 12 + s * 4, sw = Math.sin(t * 1.4 + s * 6) * 0.12 * (t ? 1 : 0);
      c.save(); c.translate(x, y); c.rotate(sw); li(c, 0, 0, 0, len, 0.7, "#6a5640");
      po(c, [-3, len + 6, 3, len + 6, 2, len + 1, -2, len + 1], "#a07a3a"); el(c, 0, len + 1, 2, 1.2, "#b88a44"); el(c, 0, len + 6, 3.2, 0.8, "#8a5a2a"); ci(c, Math.sin(t * 2.8) * 1.2, len + 6.4, 0.7, "#5a4020"); c.restore();
    },
    muscheln(c, t, x, s, y, it) {
      const a = 0.4 + 0.3 * Math.sin(t * 0.9 + s * 7); c.globalCompositeOperation = "lighter"; for (let k = 0; k < 4; k++) { const gx = x - 8 + hash(k + 4, it.v) * 16, gy = y - 0.8 - hash(it.v, k + 4) * 1.4; c.globalAlpha = a; ci(c, gx, gy, 0.7, "rgb(110,200,160)"); } c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    },
    demogorgon(c, t, x, s, y, it) {
      /* ein frischer Tropfen läuft langsam am Zeichen herab */
      const p = (t * 0.12 + s) % 1, wy = lage(it)[0]; c.fillStyle = "rgba(96,20,24,.4)"; c.fillRect(x - 0.4 + it.v, wy - 6 + p * 6, 0.8, 1.4);
    },
    eiersack(c, t, x, s, y) {
      /* etwas bewegt sich in einem Ei */
      const p = Math.sin(t * 2.2 + s * 9); if (p > 0.6) { c.globalAlpha = (p - 0.6) * 1.6; el(c, x + 2 + Math.sin(t * 7) * 0.8, y - 6, 1.6, 1.2, "rgba(90,50,110,.6)"); c.globalAlpha = 1; }
    }
  };
  /* Je-Bild-Anteile: Flammen, Tropfen, Glitzern, Schwingen, Blasen */
  function lebe(c, it, t) {
    const x = it.x, y = it.y, s = it.s;
    if (STUECK_BILD[it.k]) STUECK_BILD[it.k](c, t, x, s, y, it);
  }

  /* Licht: leuchtende Teile tönen die Lichtkarte (ab Stufe 1, gedimmt) */
  if (G.lightGather) G.lightGather.push(function (add, cam, t) {
    const L = lvl(); if (L < 1 || Z.level !== lvRef || !lights.length || Z.darkness > 0) return;
    for (const [it, l] of lights) {
      const lg = lage(it), lx = it.x + l[0] * lg[1], ly = lg[0] + l[1] * lg[1];
      if (!sichtbar(cam, lx, ly, 80)) continue;
      if (it.k === "kettenzug" && it.v === 0) continue;
      const f = it.k === "wachs" ? 0.85 + 0.15 * Math.sin(t * 11 + it.s * 9) : 0.8 + 0.2 * Math.sin(t * 1.3 + it.s * 6);
      add(lx, ly + (it.k === "kettenzug" ? (it.lang ? 40 + it.s * 18 : 18 + it.s * 8) - 46 : 0), l[2], l[3], l[4] * f * (L >= 2 ? 1 : 0.7), L >= 2 ? 4 : 0);
    }
  });
  /* nach dem Licht: kleine Glutpunkte bleiben im Dunkeln sichtbar (ab Stufe 2) */
  function nachLicht(c, cam, t) {
    if (lvl() < 2 || Z.level !== lvRef || !lights.length) return;
    c.save(); c.globalCompositeOperation = "lighter";
    for (const [it] of lights) {
      if (!sichtbar(cam, it.x, it.y, 40)) continue;
      const a = 0.5 + 0.3 * Math.sin(t * 1.6 + it.s * 8);
      if (it.k === "schlacke") glow(c, it.x, it.y - 3, 9, "255,120,40", 0.35 * a);
      else if (it.k === "clanrune") glow(c, it.x, lage(it)[0] - 20, 10, "255,130,50", 0.2 * a);
      else if (it.k === "kettenzug" && it.v) { const len = it.lang ? 40 + it.s * 18 : 18 + it.s * 8; glow(c, it.x, it.y + len + 5, 10, "255,150,60", 0.45 * a); }
      else if (it.k === "giftlache") glow(c, it.x, it.y - 1, 12, "150,220,60", 0.22 * a);
      else if (it.k === "muscheln") glow(c, it.x, it.y - 1, 10, "110,210,160", 0.22 * a);
    }
    c.restore();
  }

  /* ======================= Luft und Tiefe (ab Stufe 2, vor den Kacheln, hinter allen Figuren) =======================
     Treibende Nebelbänke über dem schwarzen See und im Hafen und Rußfahnen mit atmendem Essenschein in den Glutgassen und
     der Runenschmiede (mit Parallaxe, als Dunst in der Luft); lange Seidenfäden quer durch die Höhlen des Spinnenschlunds und
     glimmende Erzadern in Buppidos Stollen (fest in der Welt, nur vor freiem Hintergrund, nie über Fels).
     Lage aus Ort und Zeit, kein Speicher je Teilchen. */
  const FERN = { see: "nebel", hafen: "nebel", glut: "russ", schmiede: "russ", schlund: "seide", stollen: "erz" };
  function px(cam, X, p) { return X + cam.x * (1 - p); }
  function fels(x, y) { const lv = Z.level, tx = Math.floor(x / T), ty = Math.floor(y / T); if (!lv || tx < 0 || ty < 0 || tx >= lv.W || ty >= lv.H) return true; return lv.get(tx, ty) !== 0; }
  function fern(c, cam, t, oy, LH) {
    const L = lvl(); if (L < 2) return; const lv = Z.level; if (!lv || lv.hub || lv.arena || lv.passage) return;
    const art = FERN[lv.biome]; if (!art) return;
    const ds = G.drawScaled, m = c.getTransform(), P = 640, x0 = cam.x - 40, x1 = cam.x + cam.w + 40;
    c.save();
    if (art === "nebel") {
      const p = 0.38, n = L >= 3 ? 3 : 1, spr0 = glowSpr("196,212,190");
      for (let k = 0; k < n; k++) {
        const per = 1300, w = 620 + k * 120, h = 46 + k * 10, drift = t * (4 + k * 2.5);
        const ly = cam.y + cam.h * (0.5 + k * 0.17) + Math.sin(t * 0.13 + k) * 8;
        for (let i = Math.floor((cam.x * p - drift - w) / per) - 1; i <= Math.floor((cam.x * p + cam.w - drift + w) / per) + 1; i++) {
          const X = px(cam, i * per + drift + hash(i, k) * 400, p); if (X + w < x0 || X > x1) continue;
          c.globalAlpha = 0.07 + 0.03 * Math.sin(t * 0.21 + i + k);
          if (ds) ds(c, spr0, X, ly - h / 2, w, h, m); else c.drawImage(spr0, X, ly - h / 2, w, h);
        }
      }
    } else if (art === "russ") {
      const p = 0.22, dunkel = glowSpr("26,14,10"), glut = glowSpr("255,110,40"), basis = oy + LH * 0.72;
      for (let i = Math.floor((cam.x * p - 200) / P); i <= Math.floor((cam.x * p + cam.w + 200) / P); i++) {
        for (let j = 0; j < (L >= 3 ? 2 : 1); j++) {
          const X = px(cam, i * P + j * 330 + hash(i, j) * 180, p); if (X < x0 - 120 || X > x1 + 120) continue;
          const by = basis - hash(j, i) * LH * 0.18;
          /* Essenschein am Fuß der Fahne, atmet wie ein Blasebalg */
          c.globalAlpha = 0.14 + 0.1 * Math.max(0, Math.sin(t * 1.1 + i * 2 + j));
          if (ds) ds(c, glut, X - 60, by - 30, 120, 60, m); else c.drawImage(glut, X - 60, by - 30, 120, 60);
          if (L < 3) continue; /* Rußfahnen selbst nur auf Ultra (Füllrate) – Essenschein schon ab Stufe 2 */
          for (let k = 0; k < 5; k++) {
            const u = (t * 0.05 + k / 5 + hash(i, j + 5)) % 1, r = 14 + Math.round(u * 10) * 4;
            c.globalAlpha = 0.16 * (1 - u) * Math.min(1, u * 6);
            const sx = X + Math.sin(t * 0.3 + k + i) * 10 + u * 40, sy = by - 20 - u * LH * 0.5;
            if (ds) ds(c, dunkel, sx - r, sy - r, r * 2, r * 2, m); else c.drawImage(dunkel, sx - r, sy - r, r * 2, r * 2);
          }
        }
      }
    } else if (art === "seide") {
      const p = 1; c.lineWidth = 0.9;
      for (let i = Math.floor((cam.x * p - 400) / 40); i <= Math.floor((cam.x * p + cam.w + 200) / 40); i++) {
        if (hash(i, 77) > 0.5) continue;
        const X = px(cam, i * 40 + hash(i, 3) * 30, p), Y = Math.floor(hash(3, i) * Z.level.H) * T + 4, w = 260 + hash(i, 9) * 200, sag = 30 + hash(9, i) * 40;
        if (X + w < x0 || X > x1) continue;
        if (fels(X, Y) || fels(X + w, Y) || fels(X + w * 0.5, Y + sag * 0.5) || fels(X + w * 0.25, Y + sag * 0.4) || fels(X + w * 0.75, Y + sag * 0.4) || fels(X + w * 0.5, Y + 44 + sag * 0.5)) continue;
        for (let k = 0; k < 3; k++) {
          c.strokeStyle = "rgba(220,212,228," + (0.1 - k * 0.025).toFixed(3) + ")"; c.beginPath(); c.moveTo(X, Y + k * 14); c.quadraticCurveTo(X + w * 0.5, Y + k * 14 + sag + Math.sin(t * 0.5 + i + k) * 3, X + w, Y + k * 22 - 10); c.stroke();
          for (let d = 1; d < 4; d++) { const u = d / 4, a = 0.5 + 0.5 * Math.sin(t * 1.3 + d * 2 + i + k); if (a < 0.7) continue; const qx = X + w * u, qy = (1 - u) * (1 - u) * (Y + k * 14) + 2 * u * (1 - u) * (Y + k * 14 + sag) + u * u * (Y + k * 22 - 10); c.fillStyle = "rgba(240,236,250," + ((a - 0.7) * 2).toFixed(2) + ")"; c.fillRect(qx - 0.6, qy - 0.6, 1.2, 1.2); }
        }
      }
    } else if (art === "erz") {
      const p = 1;
      for (let i = Math.floor((cam.x * p - 100) / P); i <= Math.floor((cam.x * p + cam.w + 100) / P); i++) {
        for (let k = 0; k < 40; k++) {
          const X = px(cam, i * P + hash(i, k) * P, p), Y = Math.floor(hash(k, i) * Z.level.H) * T + 8; if (X < x0 || X > x1 || Y < cam.y - 20 || Y > cam.y + cam.h + 20 || fels(X - 8, Y) || fels(X + 8, Y) || G.isOpen && G.isOpen(Math.floor(X / T), Math.floor(Y / T))) continue;
          const a = 0.5 + 0.5 * Math.sin(t * (0.6 + hash(k + 3, i)) + k * 3 + i);
          c.strokeStyle = "rgba(90,200,150," + (0.12 + a * 0.12).toFixed(3) + ")"; c.lineWidth = 1; c.beginPath(); c.moveTo(X - 6, Y + 2); c.lineTo(X - 1, Y - 1); c.lineTo(X + 4, Y + 1); c.lineTo(X + 8, Y - 3); c.stroke();
          if (a > 0.8) { c.fillStyle = "rgba(180,255,210," + ((a - 0.8) * 3).toFixed(2) + ")"; c.fillRect(X - 0.7, Y - 1.7, 1.4, 1.4); }
        }
      }
    }
    c.restore();
  }

  /* ======================= Haken ======================= */
  function anbringen() {
    if (!Z.haken) return false;
    Z.haken.nach("drawMidLife", "w55welt", function (e, a) { try { zeichnen(a[0], a[1], a[2]); } catch (err) { console.warn("w55welt", err); } });
    Z.haken.nach("drawAfterLight", "w55welt", function (e, a) { try { nachLicht(a[0], a[1], a[4]); } catch (err) { console.warn("w55welt", err); } });
    return true;
  }
  if (!anbringen()) window.addEventListener("load", anbringen);
  /* für Tests und Messungen */
  Z.welt55 = { items: () => items.slice(),
    /* Kosten der eigenen Zeichnung je Bild (ms), auf der echten Leinwand gemessen */
    mess: n => { const cv = document.getElementById("cv"), c = cv && cv.getContext("2d"), cam = Z.cam; if (!c || !cam) return -1; const S = G.scale || 2; const t0 = performance.now();
      for (let i = 0; i < n; i++) { c.save(); c.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S); zeichnen(c, cam, i / 60); nachLicht(c, cam, i / 60); c.restore(); } c.getImageData(0, 0, 1, 1); return (performance.now() - t0) / n; },
    _probe: (g, k, x, y) => { const it = { k: k, v: 1, x: x, y: ART[k] && ART[k][2] === "d" || DYN[k] ? y - 40 : y, l: ART[k] ? ART[k][2] : "d", s: 0.3, lang: false }; if (!DYN[k]) { const s = spr(k, 1), lg = lage(it); g.drawImage(s, it.x - s._ox * lg[1], lg[0] - s._oy * lg[1], s._w * lg[1], s._h * lg[1]); } lebe(g, it, 1.3); }, arten: () => Object.keys(ART).concat(Object.keys(DYN)), neu: () => { lvRef = null; } };
})();
