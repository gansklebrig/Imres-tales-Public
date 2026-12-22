/* Glut und Asche · W115 Wucht: Ezekiels Treffer fühlen sich wuchtig an – NUR Zeichnen (Schaden, Trefferzonen, Zeiten unverändert)

   Bestand (nicht doppelt gebaut): figuren.js Klingenspur am Waffen-Gerüst, effekte.js Sichel je Waffe (FX.smear) und
   Material-Funken, gefuehl58 Trefferpause je Waffengewicht und Todesschlag-Zeitlupe, wucht77 Krit-Glanzstern, Schlussschlag
   und Boss-Zoom, gefahr88/farbe103 Gefahrensprache (bleibt über allem).
   Was die Kontaktbögen (vorher) zeigten: die Spuren je Waffe unterschieden sich kaum (dünne, blasse Sichel, beim Hammer nur
   etwas breiter, der Speerstoß fast unsichtbar auf dem Schaft); der Aufprall war ein kleiner Funkenregen, kaum verschieden
   zwischen Knochen, Rüstung und Geist; ein Krit änderte an der Waffe selbst nichts; eigene Pfeile/Messer flogen fast ohne Spur.
   1. Waffentypische Wischspuren (über der Sichel aus effekte.js, die dafür halb so kräftig wird):
      schwer (Hammer, Axt, Keule, Anker, Sense, Dämmerbringer, Steinfaust) = breiter Bogen mit Glut-Saum und Glutpunkten;
      schnell (Kurzschwert, Dolch, Sicheln, Säbel, Klauen, Fäuste) = zwei dünne helle Sicheln; Stich (Speer, Rapier-Stoß) =
      heller Keil mit Spitze; Schild-Stoß = kurzer goldener Druckbogen.
   2. Aufprall je Waffe und Material: Fleisch = Glutspritzer und weicher Ring; Knochen = Splitter und blasser Staub;
      Rüstung/Stein/Panzer = Funkenstriche in Schlagrichtung und harter Ring; Geist = zwei zerfasernde Schleierringe.
      Schwer = größer und breiter gefächert, schnell = klein mit Kreuzschnitt, Stich = enger Kegel mit Durchstich,
      Geschosse = klein in Flugrichtung, Gaben = wie schnell.
   3. Kritisch/Todesstoß: Waffe glüht kurz auf (Glut entlang der Klinge, Hook in figuren.js), Aufprall größer, Todesstoß mit
      Schnittblitz durch das Ziel; dazu ein dosierter Trefferstopp (mind. 0,065 s – gefuehl58 gibt oft schon mehr, dann nichts
      zusätzlich) und ein Zoom-Puls (+1,2 % / +1,6 %, 0,18 s, höchstens alle 0,6 s; Bosse: wucht77).
   4. Eigene Geschosse (Pfeil, Bolzen, Wurfmesser): weiche, runde Spur in warmem Creme/Gold – nie gezackt, nie rotorange
      gesäumt wie feindliche Geschosse (gefahr88/farbe103).
   Lesbarkeit: gezeichnet nach dem Licht, aber VOR (also unter) allen übrigen Nach-Licht-Schichten – gefahr88-Warnzeichen und
   Feindgeschosse liegen immer darüber. Jeder Effekt lebt höchstens 0,25 s. Während einer Trefferpause laufen die Effekte
   weiter (echte Zeit) – nichts steht länger als 0,25 s.
   Grafikstufe 0/Handheld: je Wischspur nur eine Fläche (ohne Glutsaum-Hof, Kern, Glutpunkte, Tempostriche), keine Geschoss-Spur,
   kein Waffen-Glühen, kein Zoom, höchstens 4 Aufpralle mit je 3 Strichen/Splittern.
   Abschalten: Grafik & Leistung → „Wuchtige Treffer“ (Z.settings.wucht115) und „Trefferstopp & Zoom bei Krit/Todesstoß“
   (Z.settings.stopp115). „Bewegung reduzieren“ des Systems oder Wackeln 0 %: kein Zoom, kein zusätzlicher Stopp.
   Online: kein Stopp/Zoom (Zeit gemeinsam); Online-Gast: nichts doppelt (keine Spielwelt).
   Prüfhilfe: Z.wucht115.stand(), Z.wucht115.probe(x, y, mat, cls, art). Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.fx || !Z.haken || Z.wucht115) return;
  const FX = Z.fx, TAU = Math.PI * 2, PI = Math.PI;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  if (Z.settings) {
    if (typeof Z.settings.wucht115 !== "boolean") Z.settings.wucht115 = true;
    if (typeof Z.settings.stopp115 !== "boolean") Z.settings.stopp115 = true;
  }
  const an = () => !Z.settings || Z.settings.wucht115 !== false;
  const stoppAn = () => an() && (!Z.settings || Z.settings.stopp115 !== false);
  let mq = null; try { mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null; } catch (_) {}
  const ruhig = () => !!(mq && mq.matches) || !!(Z.settings && Z.settings.shake === 0) || !!Z.w115ruhig;
  const low = () => !!(Z.gq && (Z.gq.lean || Z.gq.mini || Z.gq.level === 0));
  const gast = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role === "guest"); };
  const online = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role); };
  const EIGEN = { melee: 1, ranged: 1, skill: 1 };
  const stat = { spuren: 0, aufpralle: 0, krit: 0, tod: 0, glut: 0, stopp: 0, zoom: 0, geschosse: 0, ms: 0, msZ: 0, bilder: 0, msMax: 0, f: 0, maxLeben: 0, mat: {}, kl: {} };

  /* ---------- Einordnung ---------- */
  const SCHWER = { hammer: 1, axe: 1, club: 1, anchor: 1, dawn: 1, scythe: 1, stonefist: 1, zweihaender: 1, hellebarde: 1, staff: 1, kampfstab: 1 };
  const STICH = { spear: 1 };
  function klasse(a) {
    if (!a) return "schnell";
    if (a.bash) return "schild";
    const icon = a.d && a.d.icon, sm = a.def && a.def.smear;
    if (STICH[icon] || (sm && sm.stab)) return "stich";
    if (SCHWER[icon]) return "schwer";
    return "schnell";
  }
  function material(e) {
    const m = Z.matOf ? Z.matOf(e) : "flesh";
    return m === "metal" || m === "stone" || m === "shell" ? "ruestung" : m === "bone" ? "knochen" : m === "spirit" ? "geist" : "fleisch";
  }
  /* Farben (warm, kein Blau, kein Feind-Rotorange als Saum): Glut-Gold statt Rot */
  const COL = {
    creme: "#fff6e6", gold: "#ffd27a", bern: "#ffb347", glut: "#ff9a3c", hell: "#fffaf0",
    knochen: "#efe8d8", staub: "#cfc4b0", geist: "#efe2f4", geist2: "#cfa8e0"
  };

  /* ---------- Listen ---------- */
  const spuren = [], aufpr = [], blitze = [];
  let glutT = 0, glutK = 1, rnd = 1;
  const zufall = () => { rnd = (rnd * 16807) % 2147483647; return (rnd - 1) / 2147483646; };

  /* ---------- 1. Wischspuren: Ezekiels Nahkampf-Sicheln abgreifen ---------- */
  const sm0 = FX.smear;
  if (typeof sm0 === "function") FX.smear = function (o) {
    try {
      const P = Z.player, a = P && P.act;
      if (o && an() && !gast() && o.core === "#fff6e0" && a && a.type === "melee" && Math.abs(o.x - (P.x + P.w / 2)) < 40) {
        const kl = klasse(a);
        const sp = { x: o.x, y: o.y, dir: o.dir || 1, r: o.r || 20, a0: o.a0 || 0, a1: o.a1 || 0, th: o.th || 6, rot: o.rot || 0,
          t: 0, life: Math.min(0.25, (o.life || 0.14) + (kl === "schwer" ? 0.05 : 0.03)), kl: kl, step: (a.step | 0), seed: (zufall() * 1e4) | 0 };
        spuren.push(sp); if (spuren.length > 6) spuren.shift();
        stat.spuren++; stat.kl[kl] = (stat.kl[kl] || 0) + 1;
        if (!low()) o.a = (o.a || 0.85) * 0.5; /* die Grund-Sichel tritt zurück, die eigene Spur trägt */
      }
    } catch (err) { if (!stat.f++) console.error("W115", err); }
    return sm0.apply(this, arguments);
  };

  /* ---------- 2./3. Aufprall, Krit, Todesstoß ---------- */
  function aufprall(x, y, dir, mat, kl, art) {
    const lo = low();
    const o = { x: x, y: y, dir: dir || 1, mat: mat, kl: kl, art: art || "", t: 0, seed: (zufall() * 1e4) | 0,
      life: kl === "schwer" ? 0.24 : kl === "fern" ? 0.16 : 0.2,
      s: (kl === "schwer" ? 1.45 : kl === "schild" ? 1.2 : kl === "fern" ? 0.7 : kl === "stich" ? 1.05 : 0.85) * (art === "tod" ? 1.4 : art === "krit" ? 1.3 : 1) };
    if (art) o.life = Math.min(0.25, o.life + 0.03);
    aufpr.push(o); while (aufpr.length > (lo ? 4 : 12)) aufpr.shift();
    stat.aufpralle++; stat.mat[mat] = (stat.mat[mat] || 0) + 1; stat.maxLeben = Math.max(stat.maxLeben, o.life);
    if (art === "tod") { blitze.push({ x: x, y: y, dir: o.dir, t: 0, life: 0.18, r: 22 * o.s }); if (blitze.length > 4) blitze.shift(); }
    return o;
  }
  /* Trefferstopp/Zoom erst nach allen übrigen Hüllen (gefuehl58 setzt die Pause in seiner Hülle neu) → im nächsten FX.update */
  let pend = null;
  function akzent(x, y, art, boss) {
    if (!stoppAn() || ruhig() || online() || gast()) return;
    pend = { x: x, y: y, art: art, boss: boss };
  }
  Z.haken.aussen("hitEnemy", "w115-wucht", function (a, weiter) {
    const e = a[0], o = a[2] || {};
    const war = !!(e && e.dead);
    const r = weiter(a);
    try {
      if (!an() || gast() || !e || !(r > 0) || o.dot || !EIGEN[o.src] || o.self) return r;
      const P = Z.player; if (!P) return r;
      const t0 = performance.now();
      const pa = P.act;
      const kl = o.src === "ranged" ? "fern" : o.src === "skill" ? "schnell" : (pa && pa.type === "melee" ? klasse(pa) : "schnell");
      const dir = o.dir || (e.x + e.w / 2 > P.x + P.w / 2 ? 1 : -1);
      const tod = !war && !!e.dead, krit = !!o.crit;
      const art = tod ? "tod" : krit ? "krit" : "";
      /* Trefferpunkt: Körpermitte auf der Seite, von der der Schlag kommt */
      const x = e.x + e.w / 2 - dir * Math.min(e.w * 0.3, 8), y = e.y + e.h * (kl === "schwer" ? 0.5 : 0.42);
      aufprall(x, y, dir, material(e), kl, art);
      if (art) {
        if (krit) stat.krit++; if (tod) stat.tod++;
        if ((krit || tod) && o.src === "melee" && !low()) { glutT = 0.25; glutK = tod ? 1 : 0.85; stat.glut++; }
        akzent(x, y, art, !!(e.def && e.def.boss));
      }
      const d = performance.now() - t0; stat.ms += d;
    } catch (err) { if (!stat.f++) console.error("W115", err); }
    return r;
  });

  /* ---------- Zoom-Puls (CSS auf der Spielleinwand, kein Kachel-Neubau) ---------- */
  const Zm = { t: 9, dur: 0.18, amp: 0, ox: 50, oy: 50, an: false, last: -9 };
  let uhr = 0;
  function zoomStart(x, y, amp) {
    const cam = Z.cam; if (!cam || !cam.w) return;
    if (Z.wucht77 && Z.wucht77.stand && Z.wucht77.stand().zoomAktiv) return; /* Boss-Zoom läuft schon */
    if (Z.settings && Z.settings.zoom77 === false) return; /* W115b: Schalter „Zoom-Puls“ (wucht77) aus → auch hier kein Zoom */
    if (uhr - Zm.last < 0.6) return;
    Zm.last = uhr; Zm.t = 0; Zm.amp = amp * Z.shakeK();
    Zm.ox = Math.max(10, Math.min(90, (x - cam.x) / cam.w * 100)); Zm.oy = Math.max(10, Math.min(90, (y - cam.y) / cam.h * 100));
    stat.zoom++;
  }
  function zoomSetzen(d) {
    const cv = document.getElementById("cv"); if (!cv) return;
    if (Zm.t >= Zm.dur) { if (Zm.an) { cv.style.transform = ""; cv.style.transformOrigin = ""; Zm.an = false; } return; }
    Zm.t += d;
    const u = Math.min(1, Zm.t / Zm.dur), env = u < 0.2 ? u / 0.2 : Math.pow(1 - (u - 0.2) / 0.8, 2);
    cv.style.transformOrigin = Zm.ox.toFixed(1) + "% " + Zm.oy.toFixed(1) + "%";
    cv.style.transform = u >= 1 ? "" : "scale(" + (1 + Zm.amp * env).toFixed(4) + ")"; Zm.an = u < 1;
  }

  /* ---------- Fortschreiben ---------- */
  const up0 = FX.update;
  FX.update = function (dt) {
    const res = up0.apply(this, arguments);
    try {
      dt = +dt || 0;
      uhr += dt; /* FX.update bekommt die echte Bilddauer (auch in Trefferpause und Zeitlupe) */
      if (pend) {
        const p = pend; pend = null;
        if (!p.boss) {
          const hs = 0.065 * (Z.slowK ? Z.slowK() : 1);
          if (hs > 0 && (FX.hitstop || 0) < hs) { FX.hitstop = hs; stat.stopp++; }
          if (!low() && Z.shakeK && Z.shakeK() > 0) zoomStart(p.x, p.y, p.art === "tod" ? 0.016 : 0.012);
        }
      }
      /* echte Bildzeit: jeder Effekt ist nach höchstens 0,25 s weg, auch über eine Trefferpause hinweg */
      const k = dt;
      for (let i = spuren.length - 1; i >= 0; i--) { spuren[i].t += k; if (spuren[i].t >= spuren[i].life) spuren.splice(i, 1); }
      for (let i = aufpr.length - 1; i >= 0; i--) { aufpr[i].t += k; if (aufpr[i].t >= aufpr[i].life) aufpr.splice(i, 1); }
      for (let i = blitze.length - 1; i >= 0; i--) { blitze[i].t += k; if (blitze[i].t >= blitze[i].life) blitze.splice(i, 1); }
      if (glutT > 0) glutT = Math.max(0, glutT - k);
      if (Zm.t < Zm.dur || Zm.an) zoomSetzen(dt);
    } catch (err) { if (!stat.f++) console.error("W115", err); }
    return res;
  };

  /* ---------- Zeichnen ---------- */
  function sichel(c, r, th, a0, a1) {
    /* spitz zulaufende Sichel: Außenkante als Bogen, Innenkante dünnt zu beiden Enden aus */
    const n = 10; c.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + (a1 - a0) * u; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = n; i >= 0; i--) { const u = i / n, a = a0 + (a1 - a0) * u, w = th * Math.pow(Math.sin(PI * Math.min(1, u * 1.1)), 0.7); c.lineTo(Math.cos(a) * (r - w), Math.sin(a) * (r - w)); }
    c.closePath(); c.fill();
  }
  function spurZeichnen(c, s, lo) {
    const k = s.t / s.life, A = 1 - k * k, st = Math.min(3, s.step);
    const sw = s.a1 - s.a0, vorn = s.a0 + sw * Math.min(1, k * 3.2 + 0.3), hinten = s.a0 + sw * Math.max(0, k * 1.4 - 0.25);
    c.save(); c.translate(s.x, s.y); c.scale(s.dir, 1); if (s.rot) c.rotate(s.rot);
    if (s.kl === "schwer") {
      const R = s.r + st, W = Math.max(5, Math.min(10, s.th * 0.75)) + st * 0.8;
      if (!lo) { c.globalAlpha = A * 0.26; c.fillStyle = COL.glut; sichel(c, R + 2, W + 3, hinten, vorn); }
      c.globalAlpha = A * 0.45; c.fillStyle = COL.bern; sichel(c, R, W, hinten, vorn);
      if (!lo) { c.globalAlpha = A * 0.8; c.fillStyle = COL.hell; sichel(c, R - 0.5, W * 0.22, hinten + sw * 0.15, vorn); }
      /* Glut-Saum: heiße Außenkante */
      c.globalAlpha = A * 0.95; c.strokeStyle = COL.gold; c.lineWidth = 1.6; c.lineCap = "round";
      c.beginPath(); c.arc(0, 0, R + 1.2, hinten + sw * 0.1, vorn, sw < 0); c.stroke();
      if (!lo) { /* Glutpunkte lösen sich vom Saum und treiben nach außen */
        rnd = s.seed + 1;
        for (let i = 0; i < 7; i++) {
          const u = zufall(), a = s.a0 + sw * u, rr = R + 2 + k * (8 + zufall() * 10), z = 1.6 - k;
          if (a < Math.min(hinten, vorn) || a > Math.max(hinten, vorn)) continue;
          c.globalAlpha = A * 0.9; c.fillStyle = i % 2 ? COL.gold : COL.glut;
          c.beginPath(); c.arc(Math.cos(a) * rr, Math.sin(a) * rr - k * 6, Math.max(0.4, z * (0.7 + zufall() * 0.6)), 0, TAU); c.fill();
        }
      }
    } else if (s.kl === "stich" || s.kl === "schild") {
      if (s.kl === "schild") {
        const R = s.r + 6, a0 = -0.75, a1 = 0.75, g = Math.min(1, k * 4 + 0.3);
        c.globalAlpha = A * 0.5; c.fillStyle = COL.bern; sichel(c, R * g, 6, a0, a1);
        c.globalAlpha = A * 0.9; c.strokeStyle = COL.hell; c.lineWidth = 1.3; c.beginPath(); c.arc(0, 0, R * g + 0.5, a0 * 0.8, a1 * 0.8); c.stroke();
      } else {
        /* Keil: breit hinten, schießt über die Spitze hinaus nach vorn; heller Kern, Spitzenblitz und Tempostriche */
        const Lg = (s.r + 22) * Math.min(1, k * 5 + 0.45), b = s.r * 0.25 + k * s.r * 0.5, W = 5 + st * 0.8;
        if (!lo) { c.globalAlpha = A * 0.5; c.fillStyle = COL.bern; c.beginPath(); c.moveTo(b, -W); c.lineTo(Lg + 3, 0); c.lineTo(b, W); c.lineTo(b + 4, 0); c.closePath(); c.fill(); }
        c.globalAlpha = A * 0.95; c.fillStyle = COL.hell; c.beginPath(); c.moveTo(b + 6, -W * 0.3); c.lineTo(Lg + 4, 0); c.lineTo(b + 6, W * 0.3); c.closePath(); c.fill();
        const f = 3.5 * A + 1; c.globalAlpha = lo ? 0 : A; c.beginPath(); c.moveTo(Lg + 4 - f * 1.6, 0); c.lineTo(Lg + 4, -f * 0.5); c.lineTo(Lg + 4 + f * 1.6, 0); c.lineTo(Lg + 4, f * 0.5); c.closePath(); c.fill();
        if (!lo) { c.globalAlpha = A * 0.6; c.strokeStyle = COL.gold; c.lineWidth = 0.8;
          for (let i = -1; i <= 1; i += 2) { const yy = i * (W + 3), x0 = b + k * 10; c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + (Lg - b) * 0.55, yy * 0.7); c.stroke(); } }
      }
    } else {
      /* schnell: zwei dünne helle Sicheln, die zweite etwas versetzt und innen */
      const R = s.r + 1, W = Math.max(1.3, s.th * 0.3) * (1 + st * 0.15);
      c.globalAlpha = A * 0.95; c.fillStyle = COL.creme; sichel(c, R, W, hinten, vorn);
      if (!lo) { c.globalAlpha = A * 0.5; c.fillStyle = COL.gold; sichel(c, R * 0.8, W * 0.7, hinten - sw * 0.12, vorn - sw * 0.12); }
      if (!lo) { c.globalAlpha = A; c.strokeStyle = COL.hell; c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, R + 0.3, hinten + sw * 0.3, vorn, sw < 0); c.stroke(); }
    }
    c.restore();
  }
  function aufprallZeichnen(c, o, lo) {
    const k = o.t / o.life, A = 1 - k, s = o.s, d = o.dir;
    rnd = o.seed + 7;
    const kegel = o.kl === "stich" || o.kl === "fern" ? 0.35 : o.kl === "schwer" ? 1.25 : 0.8;
    c.lineCap = "round";
    if (o.mat === "ruestung") {
      /* Funkenstriche in Schlagrichtung, hell → gold */
      const n = lo ? 3 : Math.round(5 * s + (o.art ? 3 : 0));
      for (let i = 0; i < n; i++) {
        const a = (d > 0 ? 0 : PI) + (zufall() - 0.5) * 2 * kegel - 0.25 * d * zufall(), v = (16 + zufall() * 22) * s;
        const r1 = v * Math.min(1, k * 2.4 + 0.2), r0 = r1 * (0.35 + k * 0.5);
        c.globalAlpha = A; c.strokeStyle = i % 3 ? COL.gold : COL.hell; c.lineWidth = (1.3 - k * 0.6) * (o.kl === "schwer" ? 1.3 : 1);
        c.beginPath(); c.moveTo(o.x + Math.cos(a) * r0, o.y + Math.sin(a) * r0 + k * k * 10); c.lineTo(o.x + Math.cos(a) * r1, o.y + Math.sin(a) * r1 + k * k * 14); c.stroke();
      }
      c.globalAlpha = A * 0.9; c.strokeStyle = COL.hell; c.lineWidth = 1.4 * (1 - k) + 0.3;
      c.beginPath(); c.arc(o.x, o.y, (3 + k * 12) * s, 0, TAU); c.stroke();
    } else if (o.mat === "knochen") {
      const n = lo ? 3 : Math.round(4 * s + (o.art ? 2 : 0));
      for (let i = 0; i < n; i++) {
        const a = (d > 0 ? 0 : PI) + (zufall() - 0.5) * 2 * kegel - 0.6 * zufall(), v = (12 + zufall() * 16) * s, r = v * Math.min(1, k * 2 + 0.25);
        const px = o.x + Math.cos(a) * r, py = o.y + Math.sin(a) * r + k * k * 18, rot = zufall() * 6 + k * 9 * (i % 2 ? 1 : -1), l = 1.6 + zufall() * 1.6;
        c.globalAlpha = A; c.fillStyle = i % 2 ? COL.knochen : COL.staub;
        c.save(); c.translate(px, py); c.rotate(rot); c.fillRect(-l, -0.6, l * 2, 1.2); c.restore();
      }
      if (!lo) { c.globalAlpha = A * 0.35; c.fillStyle = COL.staub; c.beginPath(); c.arc(o.x + d * k * 4, o.y, (4 + k * 9) * s, 0, TAU); c.fill(); }
      c.globalAlpha = A * 0.8; c.strokeStyle = COL.knochen; c.lineWidth = 1;
      c.beginPath(); c.arc(o.x, o.y, (3 + k * 10) * s, 0, TAU); c.stroke();
    } else if (o.mat === "geist") {
      for (let j = 0; j < (lo ? 1 : 2); j++) {
        const kk = Math.max(0, k - j * 0.18), R = (4 + kk * 16) * s;
        c.globalAlpha = A * (j ? 0.5 : 0.8); c.strokeStyle = j ? COL.geist2 : COL.geist; c.lineWidth = 1.6 * (1 - kk) + 0.4;
        c.beginPath(); c.ellipse(o.x + d * kk * 5, o.y, R, R * 0.7, 0, 0.3 + kk * 2, TAU - 0.3 + kk * 2); c.stroke();
      }
      if (!lo) for (let i = 0; i < 4; i++) {
        const a = zufall() * TAU, r = (6 + k * 14) * s;
        c.globalAlpha = A * 0.7; c.strokeStyle = COL.geist; c.lineWidth = 0.8;
        c.beginPath(); c.arc(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r - k * 8, 2.5 + k * 3, a, a + 2.2); c.stroke();
      }
    } else {
      /* Fleisch: Glutspritzer im Bogen und ein weicher Ring */
      const n = lo ? 3 : Math.round(5 * s + (o.art ? 2 : 0));
      for (let i = 0; i < n; i++) {
        const a = (d > 0 ? 0 : PI) + (zufall() - 0.5) * 2 * kegel - 0.5 * zufall(), v = (12 + zufall() * 18) * s, r = v * Math.min(1, k * 2.2 + 0.2);
        c.globalAlpha = A; c.fillStyle = i % 2 ? COL.bern : COL.gold;
        c.beginPath(); c.arc(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r + k * k * 22, Math.max(0.5, (1.5 + zufall()) * (1 - k * 0.7)), 0, TAU); c.fill();
      }
      c.globalAlpha = A * 0.55; c.strokeStyle = COL.bern; c.lineWidth = 2.6 * (1 - k) + 0.4;
      c.beginPath(); c.arc(o.x, o.y, (3 + k * 11) * s, 0, TAU); c.stroke();
    }
    /* Waffen-Zeichen am Aufprall */
    if (o.kl === "schnell" && !lo) { /* Kreuzschnitt */
      const l = 7 * s * Math.min(1, k * 5 + 0.3);
      c.globalAlpha = A * 0.9; c.strokeStyle = COL.hell; c.lineWidth = 1.1 * (1 - k) + 0.3;
      c.beginPath(); c.moveTo(o.x - l, o.y - l * 0.6); c.lineTo(o.x + l, o.y + l * 0.6); c.moveTo(o.x - l, o.y + l * 0.6); c.lineTo(o.x + l, o.y - l * 0.6); c.stroke();
    } else if (o.kl === "stich" && !lo) { /* Durchstich: heller Strich durch das Ziel */
      const l = 14 * s * Math.min(1, k * 4 + 0.3);
      c.globalAlpha = A; c.strokeStyle = COL.hell; c.lineWidth = 1.4 * (1 - k) + 0.3;
      c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + d * l, o.y); c.stroke();
    } else if (o.kl === "schwer" || o.kl === "schild") { /* Druckring, flach am Trefferpunkt */
      c.globalAlpha = A * 0.7; c.strokeStyle = COL.gold; c.lineWidth = 2 * (1 - k) + 0.4;
      c.beginPath(); c.ellipse(o.x + d * 2, o.y, (6 + k * 18) * s, (3 + k * 8) * s, 0, 0, TAU); c.stroke();
    }
  }
  function blitzZeichnen(c, b) {
    const k = b.t / b.life, A = 1 - k, l = b.r * Math.min(1, k * 6 + 0.4);
    c.globalAlpha = A; c.strokeStyle = COL.hell; c.lineWidth = 2.2 * (1 - k) + 0.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(b.x - b.dir * l, b.y + l * 0.3); c.lineTo(b.x + b.dir * l, b.y - l * 0.3); c.stroke();
    c.globalAlpha = A * 0.45; c.strokeStyle = COL.gold; c.lineWidth = 3.5 * (1 - k) + 0.5;
    c.beginPath(); c.moveTo(b.x - b.dir * l * 0.7, b.y + l * 0.21); c.lineTo(b.x + b.dir * l * 0.7, b.y - l * 0.21); c.stroke();
  }
  /* 4. eigene Geschosse: weiche, runde Spur (keine Zacken, kein rotoranger Saum) */
  const GESCHOSS = { pfeil: 1, bolzen: 1, messer: 1 };
  function geschosseZeichnen(c, cam) {
    const Pj = Z.projs; if (!Pj || !Pj.length) return;
    const x0 = cam ? cam.x - 40 : -1e9, x1 = cam ? cam.x + (cam.w || 2000) + 40 : 1e9;
    let n = 0;
    for (const p of Pj) {
      if (p.owner !== "p" || p.dead || !GESCHOSS[p.kind] || p.wall) continue;
      if (p.x < x0 || p.x > x1) continue;
      const v = Math.hypot(p.vx || 0, p.vy || 0); if (v < 60) continue;
      const ux = p.vx / v, uy = p.vy / v, Lg = Math.min(26, v * 0.04) * (p.critAlways ? 1.3 : 1);
      c.globalAlpha = 0.28; c.strokeStyle = COL.gold; c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(p.x - ux * Lg, p.y - uy * Lg); c.lineTo(p.x - ux * 2, p.y - uy * 2); c.stroke();
      c.globalAlpha = 0.55; c.strokeStyle = COL.creme; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(p.x - ux * Lg * 0.6, p.y - uy * Lg * 0.6); c.lineTo(p.x - ux * 1.5, p.y - uy * 1.5); c.stroke();
      c.globalAlpha = 0.35; c.fillStyle = COL.creme; c.beginPath(); c.arc(p.x, p.y, 2.6, 0, TAU); c.fill();
      if (++n >= 24) break;
    }
    stat.geschosse = n;
  }
  function zeichnen(c, cam) {
    if (!an()) return;
    const lo = low();
    if (!spuren.length && !aufpr.length && !blitze.length && (lo || !Z.projs || !Z.projs.length)) return;
    const t0 = performance.now();
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; c.lineJoin = "round";
    for (const s of spuren) spurZeichnen(c, s, lo);
    c.globalCompositeOperation = "source-over";
    for (const o of aufpr) aufprallZeichnen(c, o, lo);
    c.globalCompositeOperation = "lighter";
    for (const b of blitze) blitzZeichnen(c, b);
    if (!lo) geschosseZeichnen(c, cam);
    c.restore(); c.globalAlpha = 1;
    const d = performance.now() - t0; stat.ms += d; stat.msZ += d; stat.bilder++; stat.msMax = Math.max(stat.msMax, d);
  }
  /* Glut-Aufleuchten der Waffe (aus figuren.js im Waffen-Raum: Griff am Ursprung, tp = [innen x,y, außen x,y]) */
  Z.w115waffe = function (c, P, tp) {
    if (!(glutT > 0) || P !== Z.player || !an() || !tp) return;
    try {
      const g = (glutT / 0.25) * glutK, pa = c.globalAlpha, po = c.globalCompositeOperation;
      c.globalCompositeOperation = "lighter"; c.lineCap = "round";
      c.globalAlpha = pa * g * 0.5; c.strokeStyle = COL.glut; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(tp[0] * 0.6, tp[1] * 0.6); c.lineTo(tp[2], tp[3]); c.stroke();
      c.globalAlpha = pa * g * 0.9; c.strokeStyle = COL.gold; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(tp[0], tp[1]); c.lineTo(tp[2], tp[3]); c.stroke();
      c.globalAlpha = pa * g; c.fillStyle = COL.hell; c.beginPath(); c.arc(tp[2], tp[3], 1.4 + g * 1.4, 0, TAU); c.fill();
      c.globalAlpha = pa; c.globalCompositeOperation = po;
    } catch (err) { if (!stat.f++) console.error("W115", err); }
  };
  /* unter allen übrigen Nach-Licht-Schichten (Haken „vor“: läuft vor der inneren Kette, gefahr88 hängt „nach“ und liegt darüber) */
  function anbringen() {
    if (typeof Z.drawAfterLight !== "function") return setTimeout(anbringen, 50);
    Z.haken.vor("drawAfterLight", "w115-wucht", function (a) { try { zeichnen(a[0], a[1] || Z.cam); } catch (err) { if (!stat.f++) console.error("W115", err); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(anbringen, 0)); else setTimeout(anbringen, 0);

  /* ---------- Schalter in „Grafik & Leistung“ ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const ZEILEN = [
    ["wucht115", ["Wuchtige Treffer (Spur und Aufprall je Waffe und Material)", "Heavy hits (trail and impact per weapon and material)"],
      ["Schwere Waffen ziehen einen breiten Glutbogen, schnelle dünne Sicheln, Stiche einen Keil; Aufprall je Fleisch, Knochen, Rüstung, Geist.", "Heavy weapons draw a wide ember arc, fast ones thin crescents, thrusts a wedge; impacts per flesh, bone, armour, spirit."]],
    ["stopp115", ["Trefferstopp & Zoom bei Krit/Todesstoß", "Hit-stop & zoom on crit/killing blow"],
      ["Kurzer Halt und leichter Zoom nur beim Kritischen und beim Todesstoß. Bei „Bewegung reduzieren“ immer aus.", "Brief pause and slight zoom only on crits and killing blows. Always off with reduced motion."]]
  ];
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.graphics !== "function") return setTimeout(menue, 60);
    const g0 = ui.graphics;
    ui.graphics = function () {
      const r = g0.apply(this, arguments);
      try {
        const m = document.getElementById("modal"); if (!m || m.querySelector("[data-w115]")) return r;
        const cap = m.querySelector("[data-cap]"), lab = cap && cap.closest("label"); if (!lab) return r;
        let vor = lab;
        for (const z of ZEILEN) {
          const el = document.createElement("label"); el.className = "schalter";
          el.innerHTML = '<input type="checkbox" data-w115="' + z[0] + '"' + (Z.settings[z[0]] !== false ? " checked" : "") + "> " + esc(L(z[1]));
          el.title = L(z[2]);
          vor.insertAdjacentElement("afterend", el); vor = el;
          el.querySelector("input").onchange = e => {
            Z.settings[z[0]] = !!e.target.checked; Z.saveSettings && Z.saveSettings();
            if (!e.target.checked) { if (z[0] === "wucht115") { spuren.length = 0; aufpr.length = 0; blitze.length = 0; glutT = 0; } pend = null; Zm.t = 9; zoomSetzen(0); }
          };
        }
      } catch (err) { console.error("W115", err); }
      return r;
    };
  }
  menue();

  Z.wucht115 = {
    stand: () => ({ an: an(), stopp: stoppAn(), ruhig: ruhig(), low: low(), spurenAktiv: spuren.length, aufpralleAktiv: aufpr.length, blitzeAktiv: blitze.length,
      glut: +glutT.toFixed(3), zoomAktiv: Zm.an, ms: +stat.ms.toFixed(2), bilder: stat.bilder, msJeBild: stat.bilder ? +(stat.ms / stat.bilder).toFixed(3) : 0, zeichnenJeBild: stat.bilder ? +(stat.msZ / stat.bilder).toFixed(3) : 0,
      msMax: +stat.msMax.toFixed(3), spuren: stat.spuren, aufpralle: stat.aufpralle, krit: stat.krit, tod: stat.tod, glutN: stat.glut, stoppN: stat.stopp,
      zoomN: stat.zoom, geschosse: stat.geschosse, maxLeben: stat.maxLeben, mat: Object.assign({}, stat.mat), kl: Object.assign({}, stat.kl), fehler: stat.f }),
    liste: () => ({ spuren: spuren.map(s => ({ kl: s.kl, life: s.life, t: s.t })), aufpralle: aufpr.map(o => ({ mat: o.mat, kl: o.kl, art: o.art, life: o.life, t: o.t })) }),
    probe: (x, y, mat, kl, art) => aufprall(x, y, 1, mat || "fleisch", kl || "schnell", art || ""),
    klasse: klasse, material: material, farben: () => Object.assign({}, COL),
    reset: () => { spuren.length = 0; aufpr.length = 0; blitze.length = 0; glutT = 0; pend = null; for (const k in stat) { if (typeof stat[k] === "number") stat[k] = 0; } stat.mat = {}; stat.kl = {}; }
  };
})();
