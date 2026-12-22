/* Glut und Asche · Herzklopfen (herzklopfen.js): macht aus Bosskämpfen etwas, vor dem man Respekt hat.
   Z.angst.w (0–1) misst, wie bedrohlich der Augenblick ist: Nähe des Bosses, eigenes Leben, seine Wut, ein schwerer Schlag, der
   gerade ausgeholt wird. Davon hängen ab:
     - Herzschlag: spielt die Musik im Takt (musik.js); ist sie aus, schlägt er hier selbst. Unter 0,45 bleibt es still.
     - dunkler Bildrand, der mit jedem Schlag kurz enger wird (nicht auf Handheld-Stufen, ruhig bei „Bewegung reduzieren“)
     - Fackeln ducken sich beim Brüllen (Z.angst.licht, gelesen in bild.js), der Boss knurrt, wenn er lauert
     - Kopftreffer: Bosse tragen den Kopf nicht umsonst so tief – wer ihn trifft, macht 20 % mehr Schaden
   Kein Blau. */
(function () {
  "use strict";
  const Z = window.Z, BG = Z && Z.bossGestalt; if (!BG || !Z.dazu || Z.angst) return;
  const cl = Z.U.clamp, A = (Z.angst = { w: 0, ziel: 0, schlag: 0, licht: 0, zaehler: { schlag: 0, knurren: 0, kopf: 0 } });
  /* wer knurrt, und wie tief */
  const LAUT = { themberchaud: ["roar", 0.42], venomfang: ["roar", 0.5], demogorgon: ["monster", 0.45], weberin: ["insect", 0.6], chasme: ["insect", 0.8], vrock: ["monster", 0.8], riese: ["monster", 0.5], bugbear: ["wolf", 0.5],
    schmiedewaechter: ["fire", 0.5], wraith: ["undead", 0.55], buppido: ["laugh", 1.1], mb_haeuptling: ["monster", 0.8], mb_dornvater: ["roots", 0.5], mb_ratten: ["rat", 0.6], mb_weberin: ["insect", 0.7] };
  function gegner() {
    const b = Z.boss; if (b && b.def && !b.dead && !Z.bossDefeated) return b;
    const P = Z.player; if (!P) return null;
    for (const e of Z.enemies || []) if ((e.nmMini || e.nmHunter) && !e.dead && e.aware && Math.abs(e.x - P.x) < 280 && Math.abs(e.y - P.y) < 160) return e;
    return null;
  }
  function bedrohung(b) {
    const P = Z.player; if (!b || !P || P.dead) return 0;
    const sz = Z.w30boss && Z.w30boss.szene ? Z.w30boss.szene() : null; if (sz) return sz.auf < 0.55 ? 0.7 : 1;
    const g = BG.nach(b), breit = g ? g.breite * (g.gr || 1) * 0.35 : b.w * 0.5, dx = Math.max(0, Math.abs(P.x + P.w / 2 - b.x - b.w / 2) - breit), dy = Math.max(0, Math.abs(P.y - b.y) - b.h) * 0.6;
    const nah = 1 - cl(Math.hypot(dx, dy) / 200, 0, 1), wund = 1 - cl(P.hp / (P.hpMax || 1), 0, 1), n = b.def.phases ? b.def.phases.length : 2, zorn = Math.max(b.wut ? 1 : 0, (b.phase || 0) / Math.max(1, n - 1));
    const m = b.mv, holt = (m && m.stage === "pre" && b.tele > 0) || (b.act && b.act.phase === "pre") ? 1 : 0;
    return cl((b.def.boss ? 0.24 : 0.12) + 0.28 * nah + 0.34 * wund * wund + 0.2 * zorn + 0.18 * holt * (0.4 + 0.6 * nah), 0, 1);
  }
  A.gegner = gegner;
  /* Die Musik meldet ihre Herzschläge (Sekunden bis zum Schlag); ohne Meldung übernimmt die eigene Uhr */
  let naechst = -1, gemeldet = 9, uhr = 0, knurr = 4, war = null, phase = 0;
  A.takt = vor => { naechst = Math.max(0, vor); gemeldet = 0; };
  A.ducken = k => { A.licht = Math.max(A.licht, k); };
  const ruhig = () => !!(Z.settings && Z.settings.shake === 0) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let rand = null, ruhe = false, ruheT = 0;
  function randBild() { const c = document.createElement("canvas"); c.width = 160; c.height = 90; const g = c.getContext("2d"), v = g.createRadialGradient(80, 45, 34, 80, 45, 92); v.addColorStop(0, "rgba(20,0,4,0)"); v.addColorStop(0.55, "rgba(20,0,4,.35)"); v.addColorStop(1, "rgba(14,0,3,1)"); g.fillStyle = v; g.fillRect(0, 0, 160, 90); return c; }
  function tick(dt) {
    const b = gegner(), P = Z.player; A.ziel = bedrohung(b); A.w += (A.ziel - A.w) * Math.min(1, dt * (A.ziel > A.w ? 3.2 : 0.9)); if (A.w < 0.004) A.w = 0;
    A.schlag = Math.max(0, A.schlag - dt * 3.4); A.licht = Math.max(0, A.licht - dt * 1.1); gemeldet += dt;
    const stark = cl((A.w - 0.45) / 0.55, 0, 1);
    if (naechst >= 0) { naechst -= dt; if (naechst <= 0) { naechst = -1; schlag(false, stark); } }
    else if (gemeldet > 2.2 && stark > 0) { uhr -= dt; if (uhr <= 0) { uhr = 60 / (58 + 70 * stark); schlag(true, stark); } }
    if (!b) { war = null; return; }
    if (b !== war) { war = b; phase = b.phase || 0; knurr = 5; }
    if ((b.phase || 0) !== phase) { phase = b.phase || 0; A.ducken(1); }
    /* lauern: tiefes Knurren in den Pausen zwischen zwei Angriffen */
    const l = LAUT[b.id]; if (l && !b.mv && !b.act && !(b.intro > 0) && !b.trans && P && !P.dead) { knurr -= dt; if (knurr <= 0) { knurr = 5 + Math.random() * 5; A.zaehler.knurren++; if (Z.audio) Z.audio.play(l[0], { x: b.x + b.w / 2, rate: l[1] * (0.94 + Math.random() * 0.12), vol: b.def.boss ? 0.26 : 0.16, gap: 1 }); } }
  }
  function schlag(ton, stark) { A.schlag = 1; A.zaehler.schlag++; if (ton && Z.audio) Z.audio.play("herz", { vol: 0.22 + 0.4 * stark, rate: 1 + 0.12 * stark, gap: 0.2 }); if (stark > 0.5 && Z.vib) Z.vib("tick");
    const l = document.getElementById("bossbar"); if (l && !l.hidden && !ruhe) { l.classList.remove("schlag"); void l.offsetWidth; l.classList.add("schlag"); } }
  let t0 = null;
  Z.dazu("drawAfterLight", function (c, cam, W, H, t) {
    const dt = t0 == null ? 0 : cl(t - t0, 0, 0.1); t0 = t; if (dt > 0 && !Z.paused) tick(dt);
    if (!(A.w > 0.12) || (Z.gq && (Z.gq.lean || Z.gq.mini || Z.gq.level === 0))) return;
    if ((ruheT -= dt) <= 0) { ruheT = 1; ruhe = ruhig(); }
    rand = rand || randBild(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = cl(0.42 * A.w * A.w + (ruhe ? 0 : 0.24 * A.schlag * A.schlag * A.w), 0, 0.62); c.drawImage(rand, 0, 0, W, H); c.restore();
  });
  /* Kopftreffer: kampf.js und geschosse.js fragen beim Treffen nach und geben o.kopf mit */
  Z.kopftreffer = (r, e) => { const g = e.def && (e.def.boss || e.nmMini || e.nmHunter) ? BG.fuer(e) : null, k = g && BG.kopfkreis(e); return !!k && r.x < k.x + k.r && r.x + r.w > k.x - k.r && r.y < k.y + k.r * 0.8 && r.y + r.h > k.y - k.r * 0.8; };
  let sagT = -9;
  Z.haken.aussen("hitEnemy", "herz-kopf", function (a, weiter) {
    const e = a[0], o = a[2]; if (!o || !o.kopf || !e || e.dead) return weiter(a);
    a[1] *= 1.2; const r = weiter(a); if (r > 0) { A.zaehler.kopf++; const k = BG.kopfkreis(e), FX = Z.fx, t = performance.now() / 1000; if (k) { FX.burst(k.x, k.y, 5, { col: ["#ffe6b0", "#ff9a5a"], sp: 150, life: 0.3, size: 1.8, kind: "spark", add: true }); if (t - sagT > 1.6) { sagT = t; FX.text(k.x, k.y - k.r - 4, Z.L(["Kopftreffer", "Head hit"]), "#ffd27a"); } } } return r;
  });
})();
