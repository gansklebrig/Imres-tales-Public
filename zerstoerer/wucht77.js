/* Glut und Asche · W77 Wucht: Spielgefühl im Kampf – der Moment, der zählt, soll sich anders anfühlen (wucht77.js)

   Bestand (nicht doppelt gebaut): Trefferpause je Waffengewicht, Kamera-Impuls in Schlagrichtung, Todesschlag-Zeitlupe für
   einzelne Kills (gefuehl58.js), Rückstoß je Waffe (c.kb) und Taumeln über Standfestigkeit (kampf.js/gegner.js), Trefferblitz,
   Material-Funken, Schlagspuren (FX.smear), Schadenszahlen, die zusammengefasst werden und mit der Summe wachsen (Text-Verwalter
   in effekte.js), Kamera-Vorausschau in Laufrichtung (kern.js cam.update), Klang-Häufungsgrenze je Name, Tonhöhen-Streuung
   ±6 %, Gedränge-Dämpfung und Begrenzer am Ausgang (kern.js A.play).
   Lücken, die hier geschlossen werden:
   1. Schlussschlag: fällt der letzte wache Gegner einer Gruppe (mindestens 2 Kills binnen 8 s, kein anderer wacher Gegner in
      der Nähe) oder ein Elite, gibt es ein deutliches Zeitlupen-Zucken (Zeitlupe 0,22 für 0,2 s nach der Trefferpause), einen
      Glutzerfall (aufsteigende Funken und Asche), einen warmen Ring, kurzes Wegducken der Musik und einen tiefen Nachhall-Schlag.
      Bisher war der letzte Kill einer Gruppe nicht von irgendeinem anderen zu unterscheiden. Höchstens alle 1,2 s, nicht bei
      Bossen (eigene Todesfolgen), nicht online.
   2. Kritische Treffer: ein heller vierzackiger Glanzstern am Trefferpunkt mit quer laufendem Schnittstrich (0,16 s, additiv),
      die Krit-Zahl springt stärker auf. Bisher unterschied sich ein Krit nur durch Farbe/Größe der Zahl und einen kleinen Ring.
   3. Boss-Treffer: kurzer Zoom-Puls (bis +2,5 %, 0,25 s) auf den Trefferpunkt bei schweren/kritischen Treffern und beim
      Phasenwechsel-Schlag – als CSS-Transformation des Spielfelds, damit kein Kachel-Cache neu gebaut werden muss.
   Abschalten: Einstellungen → „Kampfwucht“ (Z.settings.wucht77) und „Zoom-Puls bei Boss-Treffern“ (Z.settings.zoom77).
   „Bewegung reduzieren“ des Systems: kein Zoom-Puls, keine verlängerte Zeitlupe (nur Glanz und Funken). Zeitlupe/Wackeln folgen
   wie überall Z.slowK()/Z.shakeK(). Online-Gast: hier läuft keine Spielwelt – nichts doppelt. Prüfhilfe: Z.wucht77.stand().
   Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.fx || !Z.haken || Z.wucht77) return;
  const FX = Z.fx, A = Z.audio || {}, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const S = () => Z.settings || {};
  for (const k of ["wucht77", "zoom77"]) if (Z.settings && typeof Z.settings[k] !== "boolean") Z.settings[k] = true;
  const an = () => S().wucht77 !== false;
  const ruhig = Z.U.wenigBewegung;
  const gast = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role === "guest"); };
  const online = () => { const o = Z.online && Z.online.S; return !!(o && o.playing && o.role); };
  const lowQ = Z.U.schlank;
  const EIGEN = { melee: 1, ranged: 1, skill: 1, parry: 1 };
  const stat = { schluss: 0, elite: 0, zerfall: 0, krit: 0, zoom: 0, sternMax: 0 };

  /* ---------- 1. Schlussschlag ---------- */
  const kills = []; /* Zeitpunkte (Spielzeit) der letzten eigenen Kills */
  let lastSchluss = -9, pend = null, spielZeit = 0;
  function wachNah(e, P) {
    let n = 0;
    for (const x of Z.enemies) if (x !== e && !x.dead && !(x.intro > 0) && x.aware && !x.disguise && Math.abs(x.x - P.x) < 360 && Math.abs(x.y - P.y) < 200) n++;
    return n;
  }
  function glutzerfall(e, elite) {
    const cx = e.x + e.w / 2, cy = e.y + e.h * 0.5, n = lowQ() ? 8 : 18; stat.zerfall++;
    FX.burst(cx, cy, n, { col: ["#ffb060", "#ff7a2a", "#ffe0a0"], sp: 70, ang: -Math.PI / 2, spread: 2.2, up: 40, life: 0.9, size: 1.6, g: -60, drag: 0.93, kind: "spark", add: true, jit: e.w * 0.6 });
    if (!lowQ()) FX.burst(cx, cy, 8, { col: ["#4a3a34", "#6a564a"], sp: 40, ang: -Math.PI / 2, spread: 1.6, up: 25, life: 1.1, size: 2.6, g: -40, drag: 0.92, kind: "smoke", jit: e.w * 0.5 });
    FX.ring(cx, cy, elite ? 46 : 34, "#ffc070", 0.42, 3);
    if (Z.lightFlash) Z.lightFlash(cx, cy, 70, "#ffa050", 0.5, 0.35);
  }
  Z.haken.aussen("killEnemy", "w77-wucht", function (a, weiter) {
    const e = a[0], o = a[1] || {}, war = !!(e && e.dead);
    const r = weiter(a);
    try {
      if (!an() || gast() || !e || war || !e.dead || o.self || o.dot || !EIGEN[o.src]) return r;
      if (e.def && e.def.boss) return r;
      const P = Z.player; if (!P) return r;
      kills.push(spielZeit); while (kills.length && spielZeit - kills[0] > 8) kills.shift();
      const elite = !!(e.elite || e.nmMini);
      const gruppe = kills.length >= 2 && wachNah(e, P) === 0;
      if (!(gruppe || elite) || spielZeit - lastSchluss < 1.2) return r;
      lastSchluss = spielZeit; stat.schluss++; if (elite) stat.elite++;
      glutzerfall(e, elite);
      const dir = o.dir || (e.x + e.w / 2 > P.x + P.w / 2 ? 1 : -1);
      if (FX.kick) FX.kick(dir, 0.3, elite ? 3.4 : 2.8);
      if (A.play) { A.play("hitHeavy", { x: e.x, y: e.y, vol: 0.55, rate: 0.62, vary: 0.04, gap: 0, tag: "w77" }); }
      if (Z.music && Z.music.duck && !online()) Z.music.duck(0.45, 0.45);
      if (!online() && !ruhig()) { FX.stop(0.05); pend = { f: 0.22, t: elite ? 0.24 : 0.2 }; }
    } catch (err) { if (!stat.f1) { stat.f1 = 1; console.error("W77", err); } }
    return r;
  });

  /* ---------- 2. Kritische Treffer: Glanzstern + Schnitt ---------- */
  const sterne = [];
  /* ---------- 3. Boss-Zoom-Puls ---------- */
  /* Ein gemeinsamer Zoom-Puls der Spielleinwand (CSS, kein Kachel-Neubau) für Boss-Treffer hier und Krits/Todesstöße in
     wucht115.js. zoomPuls(x, y, stärke, dauer) → true, wenn er beginnt; Schalter „Zoom-Puls“ aus beendet ihn sofort. */
  const Zm = { t: 9, dur: 0.26, amp: 0, ox: 50, oy: 50, last: -9, an: false };
  function zoomPuls(x, y, amp, dur) {
    const cam = Z.cam; if (S().zoom77 === false || ruhig() || Z.shakeK() <= 0 || Zm.an || spielZeit - Zm.last < (dur ? 0.6 : 0.7) || !cam || !cam.w) return false;
    Zm.last = spielZeit; Zm.t = 0; Zm.amp = amp * Z.shakeK(); Zm.dur = dur || 0.26;
    Zm.ox = Math.max(10, Math.min(90, (x - cam.x) / cam.w * 100)); Zm.oy = Math.max(10, Math.min(90, (y - cam.y) / cam.h * 100));
    return true;
  }
  function zoomSetzen(dtReal) {
    const cv = document.getElementById("cv"); if (!cv) return;
    if (Zm.t >= Zm.dur || S().zoom77 === false) { Zm.t = 9; if (Zm.an) { cv.style.transform = ""; cv.style.transformOrigin = ""; Zm.an = false; } return; }
    Zm.t += dtReal;
    const u = Math.min(1, Zm.t / Zm.dur), env = u < 0.15 ? u / 0.15 : Math.pow(1 - (u - 0.15) / 0.85, 2);
    cv.style.transformOrigin = Zm.ox.toFixed(1) + "% " + Zm.oy.toFixed(1) + "%";
    cv.style.transform = u >= 1 ? "" : "scale(" + (1 + Zm.amp * env).toFixed(4) + ")"; Zm.an = u < 1;
  }
  Z.zoomPuls = zoomPuls;
  Z.haken.aussen("hitEnemy", "w77-wucht", function (a, weiter) {
    const e = a[0], o = a[2] || {};
    const phase0 = e && e.phase;
    const r = weiter(a);
    try {
      if (!an() || gast() || !e || !(r > 0) || o.dot || !EIGEN[o.src]) return r;
      const cx = e.x + e.w / 2, cy = e.y + e.h * 0.45, P = Z.player;
      if (o.crit) {
        stat.krit++;
        const dir = o.dir || (P ? (cx > P.x + P.w / 2 ? 1 : -1) : 1);
        sterne.push({ x: cx, y: cy, t: 0, life: 0.16, dir: dir, r: Math.max(12, Math.min(26, e.h * 0.55)) });
        if (sterne.length > 8) sterne.shift();
        stat.sternMax = Math.max(stat.sternMax, sterne.length);
        /* die Krit-Zahl (gerade angelegt oder zusammengefasst) springt stärker auf */
        const T = FX.texts;
        for (let i = T.length - 1; i >= 0 && i >= T.length - 4; i--) { const t = T[i]; if (t.big && t.t < 0.12 && Math.abs(t.x - cx) < 30) { t._bump = Math.max(t._bump || 0, 0.22); break; } }
        if (Z.lightFlash) Z.lightFlash(cx, cy, 44, "#ffe0a0", 0.45, 0.16);
      }
      if (e.def && e.def.boss && (o.heavy || o.crit || (e.phase !== phase0 && phase0 != null) || e.dead) && zoomPuls(cx, cy, e.dead ? 0.035 : o.crit ? 0.025 : 0.018)) stat.zoom++;
    } catch (err) { if (!stat.f2) { stat.f2 = 1; console.error("W77", err); } }
    return r;
  });

  /* Zeit: Spielzeit (für Abklingzeiten) und Zeitlupe erst nach der Trefferpause; Zoom läuft in echter Zeit */
  let tReal = 0;
  const up0 = FX.update;
  FX.update = function (dt) {
    const res = up0.apply(this, arguments);
    spielZeit += dt || 0;
    if (pend && !(FX.hitstop > 0)) { FX.slowmo(pend.f, pend.t); pend = null; }
    for (let i = sterne.length - 1; i >= 0; i--) { sterne[i].t += dt || 0; if (sterne[i].t >= sterne[i].life) sterne.splice(i, 1); }
    const now = performance.now(), d = tReal ? Math.min(0.05, (now - tReal) / 1000) : 0; tReal = now;
    if (Zm.t < Zm.dur || Zm.an) zoomSetzen(d);
    return res;
  };

  /* Zeichnen der Glanzsterne: nach dem Licht (wie die Schwebetexte), additiv, warmes Weiß/Gold */
  function zeichne(c) {
    if (!sterne.length) return;
    c.save(); c.globalCompositeOperation = "lighter";
    for (const s of sterne) {
      const k = s.t / s.life, a = 1 - k, R = s.r * (0.6 + 0.6 * Math.min(1, k * 4));
      c.globalAlpha = a;
      c.fillStyle = "#fff4d8";
      /* vierzackiger Stern: zwei schmale Rauten */
      c.beginPath(); c.moveTo(s.x - R, s.y); c.lineTo(s.x, s.y - 1.6); c.lineTo(s.x + R, s.y); c.lineTo(s.x, s.y + 1.6); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(s.x, s.y - R * 0.7); c.lineTo(s.x + 1.4, s.y); c.lineTo(s.x, s.y + R * 0.7); c.lineTo(s.x - 1.4, s.y); c.closePath(); c.fill();
      c.globalAlpha = a * 0.8; c.fillStyle = "#ffc070"; c.beginPath(); c.arc(s.x, s.y, 2.6 * (1 - k * 0.5), 0, 6.283); c.fill();
      /* Schnittstrich quer durch das Ziel, in Schlagrichtung schräg */
      const L2 = s.r * 1.3 * Math.min(1, k * 5 + 0.3);
      c.globalAlpha = a * 0.9; c.strokeStyle = "#ffe6b0"; c.lineWidth = 1.6 * (1 - k * 0.6);
      c.beginPath(); c.moveTo(s.x - s.dir * L2, s.y + L2 * 0.45); c.lineTo(s.x + s.dir * L2, s.y - L2 * 0.45); c.stroke();
    }
    c.restore(); c.globalAlpha = 1;
  }
  function reg() {
    Z.dazu("drawAfterLight", function (c, cam) {
      try { if (an()) zeichne(c); } catch (err) { if (!stat.f3) { stat.f3 = 1; console.error("W77", err); } }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(reg, 0)); else setTimeout(reg, 0);

  /* ---------- Einstellungen: Abschnitt „Kampfwucht“ ---------- */
  const esc = Z.U.esc;
  const ZEILEN = [
    ["wucht77", ["Kampfwucht (Schlussschlag mit Zeitlupe und Glutzerfall, Krit-Glanz)", "Combat impact (final blow slow-mo and ember burst, crit glint)"]],
    ["zoom77", ["Zoom-Puls bei Boss-Treffern", "Zoom pulse on boss hits"]]
  ];
  Z.menue.gruppe({ cls: "w77-wucht", kopf: ["Kampfwucht", "Combat impact"], unter: ['[data-act="graphics"]'], zeilen: ZEILEN.map(z => ({ k: "w77", wert: z[0], s: z[0], text: z[1], danach: v => { if (!v) { sterne.length = 0; pend = null; Zm.t = 9; zoomSetzen(0); } } })) });

  Z.wucht77 = {
    stand: () => Object.assign({ an: an(), zoom: S().zoom77 !== false, ruhig: ruhig(), sterne: sterne.length, zoomAktiv: Zm.an, kills: kills.length }, stat),
    sterne: () => sterne.slice(),
    reset: () => { kills.length = 0; lastSchluss = -9; Zm.last = -9; for (const k in stat) if (typeof stat[k] === "number") stat[k] = 0; }
  };
})();
