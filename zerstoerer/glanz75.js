/* W75 Glanz: mehr Stimmung für Screenshots und Clips – nur Darstellung, nur ab Grafikstufe „Hoch“ (2).
   Auf Stufe 0/Handheld, „Handheld minimal“ und „Mittel“ läuft hier nichts (kein Zusatzaufwand, Bild unverändert).
   Stufe 2 (Hoch) – billig, keine Vollbild-Durchgänge auf der Szene:
   1) Schein: weiche, warme, additive Lichthöfe an Fackeln, Kerzen, Laternen, Kohlebecken, Essen, Lagerfeuer, Feuer-Gefahren,
      leuchtenden Geschossen und Lava-Oberflächen (vorgemalte Sprites, höchstens 60 je Bild, flackern mit dem Licht).
   2) Lichtkarte: Farbstimmung je Gebiet (Glut, Gold, Asche, Ocker; See olivgrün statt kalt – kein Blau) und mehr
      Licht-Schatten-Kontrast, beides in der 1/4-Lichtkarte (Karte mit sich selbst multipliziert).
   3) Nahe Flocken: wenige große, unscharfe Funken/Ascheflocken/Staub/Sporen direkt vor der Kamera (Tiefenschärfe-Eindruck),
      je nach Gebiet; höchstens 14 (Ultra 20), ziehen schneller als die Welt (Parallaxe).
   4) Figuren heben sich ab: Gegner im Bild bekommen einen schwachen warmen Lichthof in der Lichtkarte, der Held einen etwas
      helleren – dunkle Silhouetten lösen sich vom dunklen Fels.
   Stufe 3 (Ultra) zusätzlich echte Vollbild-Nachbearbeitung: Kontrast-Bogen („overlay“ der Szene mit sich selbst), warmer
   „soft-light“-Farbton und Leuchten (Bloom) aus der Szene (Helligkeit hoch 4 als Schwelle, warm getönt, zweifach weich).
   Einstellung: Grafik & Leistung → „Glanz …“, Z.settings.glanz75 (Standard an). Einzelschalter für Prüfungen:
   Z.gfx.off.glanzSchein / glanzTon / glanzTiefe / glanzFlocken / glanzHof / glanzFarbe / glanzLeuchten.
   „Bewegung reduzieren“ (prefers-reduced-motion): keine Flocken. Prüfhilfe: Z.glanz75.stand(), Z.glanz75.messen(ctx, n). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.gfx) return;
  if (Z.settings && typeof Z.settings.glanz75 !== "boolean") Z.settings.glanz75 = true;
  const L = v => (Z.L ? Z.L(v) : v[0]);
  const reduziert = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  /* Stufe wie bild.js (eigene Werte: Ebenen an → 2) */
  const stufe = () => { const q = Z.gq; if (!q || !Number.isFinite(q.level)) return 2; return q.level < 0 ? (q.layers === false ? 1 : 2) : q.level; };
  const an = () => !!(Z.settings && Z.settings.glanz75 !== false && stufe() >= 2 && !(Z.gq && (Z.gq.lean || Z.gq.mini)));
  const off = k => !!(Z.gfx.off && Z.gfx.off[k]);

  /* ---------- Farbstimmung je Gebiet: [soft-light-Farbe, Stärke, Leuchtstärke, Flockenart] ---------- */
  const STIMMUNG = {
    lager: ["#ffb070", 0.20, 0.85, "glut"], torhof: ["#e89a7a", 0.20, 0.9, "staub"], keller: ["#e0a060", 0.24, 1, "staub"],
    hallen: ["#f0a868", 0.22, 1, "staub"], wehrgang: ["#e8a080", 0.18, 0.9, "asche"], verlies: ["#c89a68", 0.22, 1, "staub"],
    hafen: ["#d8b080", 0.18, 0.9, "asche"], glocken: ["#e8b078", 0.2, 1, "staub"], schlund: ["#ff8a4a", 0.26, 1.15, "glut"],
    schmiede: ["#ff9850", 0.26, 1.1, "glut"], zinnen: ["#e89878", 0.18, 0.9, "asche"], see: ["#c8c080", 0.20, 1, "sporen"],
    glut: ["#ff8040", 0.28, 1.2, "glut"], sturm: ["#d8a888", 0.18, 0.95, "asche"], stollen: ["#e0a868", 0.22, 1, "sporen"]
  };
  const STD = ["#e8a070", 0.2, 1, "staub"];
  const stimmung = lv => { const k = lv && (lv.arena && STIMMUNG[lv.arena] ? lv.arena : lv.biome); return STIMMUNG[k] || STD; };

  const mk = (w, h) => { const cv = document.createElement("canvas"); cv.width = Math.max(1, w | 0); cv.height = Math.max(1, h | 0); return cv; };
  let A = null, B2 = null, C3 = null; /* Leuchten: A = Schwelle (1/4), B2 = eng (1/8), C3 = weit (1/16) */
  let filterOk = null;
  const st = { hoefe: 0, bilder: 0, ms: 0, letzt: 0, flocken: 0, aus: "", leuchten: 0 };

  function leuchten(c, W, H, k) {
    const aw = Math.max(16, Math.round(W / 4)), ah = Math.max(9, Math.round(H / 4));
    if (!A || A.width !== aw || A.height !== ah) { A = mk(aw, ah); B2 = mk(aw / 2, ah / 2); C3 = mk(aw / 4, ah / 4); }
    const a = A.getContext("2d"), b = B2.getContext("2d"), d = C3.getContext("2d");
    if (filterOk === null) filterOk = typeof a.filter === "string";
    a.globalAlpha = 1; a.imageSmoothingEnabled = true; a.imageSmoothingQuality = "low";
    a.globalCompositeOperation = "copy"; a.drawImage(c.canvas, 0, 0, aw, ah);
    /* Schwelle: x² und noch einmal → x⁴ (dunkle und mittlere Töne fallen weg) */
    a.globalCompositeOperation = "multiply"; a.drawImage(A, 0, 0); a.drawImage(A, 0, 0);
    /* warm tönen, Blau heraus */
    a.fillStyle = "#ffd29a"; a.fillRect(0, 0, aw, ah);
    a.globalCompositeOperation = "source-over";
    /* eng (1/8) und weit (1/16) weichzeichnen, weit auf eng addieren → EIN Vollbild-Auftrag */
    b.globalCompositeOperation = "copy"; b.imageSmoothingEnabled = true; b.globalAlpha = 1;
    if (filterOk) b.filter = "blur(1.5px)";
    b.drawImage(A, 0, 0, B2.width, B2.height); if (filterOk) b.filter = "none";
    d.globalCompositeOperation = "copy"; d.imageSmoothingEnabled = true; d.globalAlpha = 1;
    if (filterOk) d.filter = "blur(2.5px)";
    d.drawImage(B2, 0, 0, C3.width, C3.height); if (filterOk) d.filter = "none";
    b.globalAlpha = 0.7; b.globalCompositeOperation = "copy"; b.drawImage(B2, 0, 0);
    b.globalAlpha = 1; b.globalCompositeOperation = "lighter"; b.drawImage(C3, 0, 0, B2.width, B2.height); b.drawImage(C3, 0, 0, B2.width, B2.height);
    b.globalCompositeOperation = "source-over";
    c.globalCompositeOperation = "lighter"; c.imageSmoothingEnabled = true;
    c.globalAlpha = Math.min(1, 0.6 * k); if (!(Z.schnell87 && Z.schnell87.leuchten(c, B2, W, H))) c.drawImage(B2, 0, 0, W, H); /* W87: halbe Stufe, pixelgenau ×2, nur Felder mit Beitrag (schnell87.js) */
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }

  /* ---------- Schein (Stufe 2): weiche, additive Lichthöfe an bekannten Lichtquellen in Weltlage – kostet nur die Fläche
     der Höfe (kein Vollbild-Durchgang wie das Leuchten auf Ultra) ---------- */
  const HOF = { torch: [30, 0.42, -6], candle: [13, 0.38, 2], lantern: [24, 0.4, 6], chandelier: [40, 0.36, 6], brazier: [44, 0.46, 0], forge: [54, 0.46, 0],
    campfire: [60, 0.5, 0], greenfire: [34, 0.34, 0], altar: [30, 0.3, 0], mushroom: [18, 0.3, 4], candelabra: [18, 0.36, 0], crystal: [16, 0.26, 4], rune: [12, 0.22, 4] };
  const KAND = [];
  let SCH = null, SCH_G = null, SCH_L = null;
  function scheinSpr() {
    if (SCH) return;
    const mkR = (stops) => { const cv = mk(64, 64), g = cv.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [o, col] of stops) r.addColorStop(o, col); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return cv; };
    SCH = mkR([[0, "rgba(255,214,150,.95)"], [0.16, "rgba(255,170,80,.6)"], [0.45, "rgba(235,110,30,.2)"], [1, "rgba(180,60,10,0)"]]);
    SCH_G = mkR([[0, "rgba(220,255,150,.85)"], [0.2, "rgba(170,230,90,.45)"], [0.5, "rgba(110,170,40,.15)"], [1, "rgba(70,120,20,0)"]]);
    /* Lava: breiter, flacher Schein (horizontal gestreckt) */
    const cv = mk(64, 32), g = cv.getContext("2d"), r = g.createLinearGradient(0, 0, 0, 32);
    r.addColorStop(0, "rgba(255,120,30,0)"); r.addColorStop(0.55, "rgba(255,140,50,.5)"); r.addColorStop(0.7, "rgba(255,190,90,.6)"); r.addColorStop(1, "rgba(255,120,30,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 32); g.globalCompositeOperation = "destination-in";
    const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(0.12, "#000"); h.addColorStop(0.88, "#000"); h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h; g.fillRect(0, 0, 64, 32); SCH_L = cv;
  }
  function schein(c, cam, k) {
    const lv = Z.level, T = Z.TILE || 16, t = Z.gfx.time || 0, G0 = Z.gfx; scheinSpr(); /* W86: G0 für drawScaled */
    /* Kandidaten sammeln, bei zu vielen die dem Helden nächsten (Kosten = Fläche; Hoch höchstens 22, Ultra 50) */
    const ultra = stufe() >= 3, MAX = ultra ? 50 : 22, rk = ultra ? 1 : 0.85, P = Z.player, px = P ? P.x : cam.x + cam.w / 2, py = P ? P.y : cam.y + cam.h / 2;
    KAND.length = 0;
    const hof = (spr, x, y, r, a) => { r *= rk; if (x + r < cam.x || x - r > cam.x + cam.w || y + r < cam.y || y - r > cam.y + cam.h) return; KAND.push({ spr, x, y, r, a, d: Math.abs(x - px) + Math.abs(y - py) }); };
    for (const d of lv.lights || []) {
      const h = HOF[d.kind]; if (!h) continue;
      const f = 1 + Math.sin(t * 9 + d.x) * 0.07 + Math.sin(t * 23 + d.y) * 0.05;
      hof(d.kind === "greenfire" || d.kind === "mushroom" || d.kind === "crystal" ? SCH_G : SCH, d.x * T + 8, d.y * T + h[2], h[0] * f, h[1]);
    }
    for (const hz of Z.hazards || []) if (hz.kind === "fire" || hz.kind === "column" || hz.kind === "breath") hof(SCH, hz.x, hz.y - 10, 40, 0.4);
    for (const p of Z.projs || []) if ((p.k && p.k.glow) || p.kind === "e_feuerball") hof(SCH, p.x, p.y, 22, 0.5);
    for (const e of Z.enemies || []) if (!e.dead && e.def && (e.def.glow || e.def.shape === "wisp")) hof(SCH, e.x + e.w / 2, e.y + e.h / 2, 26 + e.h * 0.3, 0.3);
    if (KAND.length > MAX) KAND.sort((u, v) => u.d - v.d);
    let n = 0;
    c.globalCompositeOperation = "lighter";
    /* W86: Höfe in Bildschirmgröße zwischengespeichert pixelgenau kopieren statt je Bild gefiltert vergrößern (licht86.js) */
    const ds86 = Z.licht86 && Z.licht86.an() && G0.drawScaled ? G0.drawScaled : null, m86 = ds86 ? c.getTransform() : null;
    for (let i = 0; i < KAND.length && n < MAX; i++, n++) { const q = KAND[i]; c.globalAlpha = Math.min(1, q.a * k); if (ds86) ds86(c, q.spr, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2, m86); else c.drawImage(q.spr, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
    const x0 = cam.x - 40, x1 = cam.x + cam.w + 40, y0 = cam.y - 40, y1 = cam.y + cam.h + 40;
    /* Lava-Oberflächen (bild.js sammelt die sichtbaren Spannen in Z.gfx.lava) */
    const G = Z.gfx, LA = G.lava;
    if (LA && G.lavaN) for (let i = 0; i < G.lavaN && n < MAX + 8; i += 3) {
      const xa = LA[i] * T - 12, xb = (LA[i + 1] + 1) * T + 12, y = LA[i + 2] * T;
      if (xb < x0 || xa > x1 || y < y0 || y > y1) continue; n++;
      c.globalAlpha = Math.min(1, (0.5 + 0.08 * Math.sin(t * 2.3 + LA[i])) * k); if (ds86) ds86(c, SCH_L, xa, y - 26, xb - xa, 40, m86); else c.drawImage(SCH_L, xa, y - 26, xb - xa, 40); /* W86 */
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    st.hoefe = n;
  }

  function farbe(c, W, H, s) {
    /* Kontrast-Bogen: Bild mit sich selbst als „overlay“ (schwach) – Mitteltöne kräftiger */
    if (!off("glanzKontrast")) { c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.16; c.drawImage(c.canvas, 0, 0, W, H); }
    if (!off("glanzTon")) { c.globalCompositeOperation = "soft-light"; c.globalAlpha = s[1]; c.fillStyle = s[0]; c.fillRect(0, 0, W, H); }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }

  /* ---------- nahe Flocken ---------- */
  const SPR = {};
  function sprite(art) {
    if (SPR[art]) return SPR[art];
    const s = mk(64, 64), g = s.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const F = { glut: [[0, "rgba(255,236,190,1)"], [0.18, "rgba(255,170,70,.85)"], [0.5, "rgba(230,90,20,.28)"], [1, "rgba(160,40,0,0)"]],
      asche: [[0, "rgba(210,196,180,.75)"], [0.45, "rgba(170,156,140,.35)"], [1, "rgba(120,108,96,0)"]],
      staub: [[0, "rgba(255,226,180,.6)"], [0.4, "rgba(230,190,140,.25)"], [1, "rgba(200,150,100,0)"]],
      sporen: [[0, "rgba(230,240,170,.75)"], [0.35, "rgba(190,210,110,.3)"], [1, "rgba(150,170,60,0)"]] }[art] || [[0, "#fff"], [1, "rgba(255,255,255,0)"]];
    for (const [o, col] of F) r.addColorStop(o, col);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (SPR[art] = s);
  }
  const FL = []; let flLv = null, flCam = null, flT = 0;
  function flocken(c, W, H, s, dt, cam) {
    const art = s[3], max = stufe() >= 3 ? 20 : 14, lv = Z.level;
    if (flLv !== lv) { FL.length = 0; flLv = lv; flCam = null; }
    const sc = Math.max(0.5, Math.min(3, H / 720));
    const dx = flCam ? cam.x - flCam.x : 0, dy = flCam ? cam.y - flCam.y : 0;
    flCam = flCam || {}; flCam.x = cam.x; flCam.y = cam.y;
    const camS = W / Math.max(1, cam.w);
    flT += dt;
    const frisch = !FL.length;
    while (FL.length < max) {
      const near = Math.random();
      FL.push({ x: Math.random() * W, y: frisch ? Math.random() * H : (art === "glut" ? H + 40 : -40 + Math.random() * H * 0.2), z: 1.3 + near * 1.1,
        r: (art === "glut" ? 6 + near * 16 : 4 + near * 11) * sc, vx: (Math.random() - 0.5) * 30 * sc, vy: (art === "glut" ? -(20 + Math.random() * 40) : 10 + Math.random() * 22) * sc,
        ph: Math.random() * 6.28, a: (art === "glut" ? 0.3 : 0.14) + Math.random() * (art === "glut" ? 0.35 : 0.2), t: 0 });
      if (FL.length >= max) break;
    }
    c.globalCompositeOperation = art === "glut" || art === "sporen" ? "lighter" : "source-over";
    const spr = sprite(art);
    for (let i = FL.length - 1; i >= 0; i--) {
      const f = FL[i]; f.t += dt;
      /* nah = zieht schneller als die Welt an der Kamera vorbei */
      f.x += f.vx * dt + Math.sin(f.t * 1.3 + f.ph) * 14 * sc * dt - dx * camS * (f.z - 1);
      f.y += f.vy * dt - dy * camS * (f.z - 1) * 0.6;
      if (f.y < -80 || f.y > H + 80 || f.x < -80 || f.x > W + 80) { FL.splice(i, 1); continue; }
      const blink = art === "glut" ? 0.75 + 0.25 * Math.sin(f.t * 7 + f.ph) : 1, ein = Math.min(1, f.t * 1.5);
      c.globalAlpha = f.a * blink * ein; c.drawImage(spr, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    st.flocken = FL.length;
  }

  /* ---------- Hauptschritt: nach dem Licht, vor anderen Nach-Licht-Zeichnern (Schadenszahlen u. a. bleiben scharf) ---------- */
  let tPrev = null;
  function schritt(c, cam, W, H) {
    if (!an()) { st.aus = "stufe/aus"; FL.length = 0; tPrev = null; return; }
    const lv = Z.level; if (!lv || !c || !c.canvas || !(W > 0 && H > 0)) return;
    const t0 = performance.now(), gt = Z.gfx.time || 0, dt = tPrev == null ? 0 : Math.max(0, Math.min(0.1, gt - tPrev)); tPrev = gt;
    const s = stimmung(lv), ultra = stufe() >= 3;
    try { if (!off("glanzSchein")) schein(c, cam || Z.cam, s[2]); } catch (e) { c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; if (Z.diag && Z.diag.caught) Z.diag.caught("glanz75-schein", e); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    try {
      /* Ultra: echte Vollbild-Nachbearbeitung (Kontrast, Farbton, Leuchten aus der Szene) */
      if (ultra && !off("glanzFarbe")) farbe(c, W, H, s);
      if (ultra && !off("glanzLeuchten")) { leuchten(c, W, H, s[2] * 0.8); st.leuchten++; }
      if (!off("glanzFlocken") && !reduziert() && !(Z.darkness > 0)) flocken(c, W, H, s, dt, cam || Z.cam); else FL.length = 0;
    } catch (e) { if (Z.diag && Z.diag.caught) Z.diag.caught("glanz75", e); }
    c.restore();
    st.aus = ""; st.bilder++; st.letzt = performance.now() - t0; st.ms += st.letzt;
  }
  function anbringen() {
    if (!Z.haken || typeof Z.drawAfterLight !== "function") return setTimeout(anbringen, 50);
    Z.haken.vor("drawAfterLight", "glanz75", function (a) { schritt(a[0], a[1], a[2], a[3]); });
  }
  /* nach allen Modulen anbringen (Z.drawAfterLight wird von vielen nacheinander eingehüllt) */
  if (document.readyState === "complete") setTimeout(anbringen, 0); else addEventListener("load", () => setTimeout(anbringen, 0));

  /* ---------- Lichtkarte (Stufe 2 und 3, kostet fast nichts – 1/4 Auflösung): Farbstimmung des Gebiets und etwas mehr
     Licht-Schatten-Kontrast (Karte mit sich selbst multipliziert: Lichtkreise bleiben hell, Zwischenräume werden satter) ---------- */
  function lichtTon(l, X0, Y0, sx, sy, LW, LH) {
    if (!an() || off("color")) return; /* nur die Lichtkarte mit „multiply“ (Stufe ≥ 1, bild.js mulPass) */
    const s = stimmung(Z.level);
    l.globalCompositeOperation = "multiply";
    if (!off("glanzTiefe") && !(Z.darkness > 0)) { l.globalAlpha = 0.28; l.drawImage(l.canvas, 0, 0); }
    if (!off("glanzTon")) { l.globalAlpha = Math.min(0.5, s[1] * 1.3); l.fillStyle = s[0]; l.fillRect(0, 0, LW || l.canvas.width, LH || l.canvas.height); }
    l.globalAlpha = 1; l.globalCompositeOperation = "source-over";
  }
  if (Z.gfx.lightOver) Z.gfx.lightOver.unshift(lichtTon); /* vor Sichtnebel und Vignette */

  /* ---------- Figuren heben sich ab: warmer Lichthof in der Lichtkarte ---------- */
  const le0 = Z.lightExtra;
  Z.lightExtra = function (hole) {
    if (le0) le0.apply(this, arguments);
    if (!an() || off("glanzHof")) return;
    const cam = Z.cam; if (!cam) return;
    let n = 0;
    for (const e of Z.enemies || []) {
      if (e.dead || e.hidden > 0 || (e.def && e.def.boss) || n > 24) continue;
      if (e.x + e.w < cam.x - 20 || e.x > cam.x + cam.w + 20 || e.y + e.h < cam.y - 20 || e.y > cam.y + cam.h + 20) continue;
      hole(e.x + e.w / 2, e.y + e.h * 0.45, 22 + e.h * 0.55, 0.3, "#ffb878"); n++;
    }
    const P = Z.player; if (P && !P.dead) hole(P.x + P.w / 2, P.y + P.h * 0.45, 40, 0.32, "#ffc890");
  };

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || !ui.graphics) return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-glanz75]")) return r;
        const vig = m.querySelector('[data-gq="vignette"]'), lab = vig && vig.closest("label");
        const html = '<label class="schalter" title="' + L(["Nur ab Qualität „Hoch“", "Only from quality “High”"]) + '"><input type="checkbox" data-glanz75="1"' + (Z.settings.glanz75 !== false ? " checked" : "") + "> " +
          L(["Glanz (Leuchten, Farbstimmung, Glutflocken – ab „Hoch“)", "Glow (bloom, colour grading, embers – from “High”)"]) + "</label>";
        if (lab) lab.insertAdjacentHTML("afterend", html); else { const e = m.querySelector(".einst"); if (e) e.insertAdjacentHTML("beforeend", html); }
        const cb = m.querySelector("[data-glanz75]");
        if (cb) cb.onchange = () => { Z.settings.glanz75 = !!cb.checked; Z.saveSettings && Z.saveSettings(); };
      } catch (e) { console.error("glanz75", e); }
      return r;
    };
  }
  menue();

  Z.glanz75 = {
    an,
    stand: () => ({ an: an(), stufe: stufe(), bilder: st.bilder, letztMs: +st.letzt.toFixed(3), mittelMs: st.bilder ? +(st.ms / st.bilder).toFixed(3) : 0, flocken: st.flocken, leuchten: st.leuchten, hoefe: st.hoefe, aus: st.aus, filter: filterOk,
      stimmung: Z.level ? stimmung(Z.level).slice() : null }),
    /* Prüfhilfe: Kosten je Teil auf einem Prüfbild (mit Abgleich, damit verzögertes Zeichnen mitzählt) */
    messen: (c, n) => { const W = c.canvas.width, H = c.canvas.height, s = stimmung(Z.level), o = {}, flush = () => c.getImageData(0, 0, 1, 1);
      const teil = (k, f) => { flush(); const t = performance.now(); for (let i = 0; i < n; i++) { f(); flush(); } o[k] = +((performance.now() - t) / n).toFixed(2); };
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      teil("leer", () => {}); teil("kontrast", () => { c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.16; c.drawImage(c.canvas, 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; });
      teil("ton", () => { c.globalCompositeOperation = "soft-light"; c.globalAlpha = s[1]; c.fillStyle = s[0]; c.fillRect(0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; });
      teil("leuchten", () => leuchten(c, W, H, s[2]));
      const G = Z.gfx; if (G.lc) teil("lichtTon", () => lichtTon(G.lc, 0, 0, 1, 1, G.light.width, G.light.height));
      c.restore(); c.save(); const sc = G.scale || 1; c.setTransform(sc, 0, 0, sc, -Z.cam.x * sc, -Z.cam.y * sc); teil("schein", () => schein(c, Z.cam, s[2])); c.setTransform(1, 0, 0, 1, 0, 0); teil("flocken", () => flocken(c, W, H, s, 0.016, Z.cam));
      c.restore(); return o; },
    zuruecksetzen: () => { st.bilder = 0; st.ms = 0; st.leuchten = 0; }
  };
})();
