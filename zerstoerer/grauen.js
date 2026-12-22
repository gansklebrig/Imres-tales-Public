/* Glut und Asche · Elite-Gegner kenntlich machen (grauen.js): dunkler Hof, Eisenkrone, Siegelring am Boden, Glutfunken und
   Aschesäule im Tod. Nur Darstellung. Bosse und Zwischenbosse haben eigene Skelette (bossgestalt.js) und brauchen nichts davon.
   Kein Blau: Farbtöne dazwischen werden zu Glut. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.haken || Z.grauen) return;
  const TAU = Math.PI * 2, R = Math.random, G = (Z.grauen = { zaehler: { bild: 0, tod: 0 } });
  const stufe = (G.stufe = () => (Z.gq && (Z.gq.lean || Z.gq.mini) ? 0 : Z.gfx && Z.gfx.lq ? Math.max(0, Z.gfx.lq()) : 2));
  const rgba = (f, a) => "rgba(" + f.join() + "," + a.toFixed(3) + ")", GLUT = [255, 120, 40];
  function farbe(d) {
    const m = /^#([0-9a-f]{6})$/i.exec(d.t || "") || /^#([0-9a-f]{6})$/i.exec(d.c || ""); if (!m) return GLUT;
    const n = parseInt(m[1], 16), f = [(n >> 16) & 255, (n >> 8) & 255, n & 255], hoch = Math.max(f[0], f[1], f[2]), tief = Math.min(f[0], f[1], f[2]);
    if (hoch - tief < 31) return [255, 200, 90]; return f[2] === hoch && f[1] > f[0] - 20 || hoch < 115 ? GLUT : f;
  }
  const HOF = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"), v = g.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, "rgba(4,2,6,1)"); v.addColorStop(0.55, "rgba(4,2,6,.55)"); v.addColorStop(1, "rgba(4,2,6,0)"); g.fillStyle = v; g.fillRect(0, 0, 64, 64); return cv; })();
  function hof(c, x, y, rx, ry, a) { const v = c.globalAlpha; c.globalAlpha = v * a; c.drawImage(HOF, x - rx, y - ry, rx * 2, ry * 2); c.globalAlpha = v; }
  function krone(c, x, y, f, lv) {
    if (lv >= 1) Z.draw.glow(c, x, y - 2, 7, rgba(f, 0.22), 1);
    c.fillStyle = "#5a4e48"; c.strokeStyle = "rgba(10,6,6,.95)"; c.lineWidth = 0.9; c.lineJoin = "miter"; c.beginPath(); c.moveTo(x - 3, y + 1.2);
    for (let i = 0; i < 3; i++) { c.lineTo(x - 3 + i * 2, y - 0.5); c.lineTo(x - 2 + i * 2, y - (i === 1 ? 4 : 2.7)); c.lineTo(x - 1 + i * 2, y - 0.5); }
    c.lineTo(x + 3, y + 1.2); c.closePath(); c.stroke(); c.fill(); c.fillStyle = "#2a2224"; c.fillRect(x - 3, y + 0.1, 6, 1.1);
    c.fillStyle = "#ff7030"; c.beginPath(); c.arc(x, y + 0.6, 0.72, 0, TAU); c.fill(); Z.draw.glow(c, x, y + 0.6, 3, "rgba(255,110,40,.7)", 1);
  }
  function siegel(c, x, y, r, t, f) {
    c.strokeStyle = rgba(f, 0.3); c.lineWidth = 0.7; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, TAU); c.stroke(); c.fillStyle = rgba(f, 0.55);
    for (let i = 0; i < 4; i++) { const a = t * 0.6 + i / 4 * TAU; c.fillRect(x + Math.cos(a) * r * 0.89 - 0.8, y + Math.sin(a) * r * 0.2 - 0.5, 1.6, 1); }
  }
  function tod(e, s, lv) {
    const FX = Z.fx, cx = e.x + e.w / 2, cy = e.y + e.h * 0.5, f = "rgb(" + s.f.join() + ")";
    if (!s.tot) { s.tot = true; s.tt = 0; G.zaehler.tod++; FX.ring(cx, cy, 60 + e.w, "rgba(20,10,10,.8)", 0.8, 4); FX.burst(cx, cy, lv >= 2 ? 26 : 12, { col: [f, "#ffe0b0", "#2a2422"], sp: 160, life: 1.1, size: 2.2, kind: "glow", add: true, g: -30, drag: 0.94 }); }
    s.tt += s.dt; if (s.tt < 1.8 && R() < (lv >= 2 ? 9 : 4) * s.dt) { const asche = R() < 0.55; FX.p({ x: e.x + R() * e.w, y: e.y + e.h * (0.15 + R() * 0.8), vx: (R() - 0.5) * 16, vy: -20 - R() * 30, life: 1.2 + R(), size: 1.2 + R() * 1.4, col: asche ? "#4a403a" : f, kind: asche ? "dot" : "glow", add: !asche, g: -14, drag: 0.96 }); }
  }
  Z.haken.aussen("drawEnemy", "w53grauen", function (a, weiter) {
    const c = a[0], e = a[1], t = a[2] || 0; if (!e || !e.elite || !e.def || e.def.boss || e.dummy || e.disguise || e.hidden > 0) return weiter(a);
    const lv = stufe(), s = e._g53 || (e._g53 = { f: farbe(e.def), t0: t, tot: false }), cx = e.x + e.w / 2, fy = e.y + e.h; s.dt = Math.max(0, Math.min(0.1, t - s.t0)); s.t0 = t;
    if (e.dead) { if (lv >= 1) tod(e, s, lv); return weiter(a); }
    c.save(); const boden = !e.def.fly && e.onGround !== false && !e.ceil;
    if (lv >= 1) { hof(c, cx, e.y + e.h * 0.5, Math.max(e.w, e.h) * 0.68 + 6, e.h * 0.6 + 6, e.act && e.act.phase === "pre" ? 0.15 : 0.24); if (boden) hof(c, cx, fy, e.w * 0.95 + 8, 3.4 + e.w * 0.05, 0.55); if (R() < (lv >= 2 ? 6 : 2.5) * s.dt) Z.fx.p({ x: e.x + R() * e.w, y: e.y + e.h * (0.3 + R() * 0.7), vx: (R() - 0.5) * 14, vy: -18 - R() * 26, life: 1 + R() * 0.8, size: 0.9 + R() * 0.9, col: R() < 0.35 ? "#ffd8a0" : "rgb(" + s.f.join() + ")", kind: "glow", g: -12, drag: 0.97, add: true }); }
    if (boden) siegel(c, cx, fy - 0.5, Math.max(e.w * 0.9, 14), t, s.f);
    c.restore(); const r = weiter(a); c.save(); krone(c, cx + (e.face || 1), e.y - 1, s.f, lv); c.restore(); G.zaehler.bild++; return r;
  });
})();
