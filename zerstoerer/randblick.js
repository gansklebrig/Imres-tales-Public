/* W37 Randblick – Randwarnung für Angriffe von außerhalb des Bildes.
   Setzt ein Gegner außerhalb des sichtbaren Ausschnitts zu einem Fernangriff an (Vorwarnphase „pre“) oder fliegt ein
   feindliches Geschoss von außen auf das Bild zu, erscheint am Bildrand in Richtung des Angreifers ein kleiner warmer Pfeil
   (Bernstein = Ausholen, Glutrot = Geschoss im Anflug). Gemeinsame Kamera → gilt auch im lokalen Koop.
   Stufe 0: nur die einfache Pfeilform (kein Schein, keine Partikel). Abschaltbar: Z.gfx.off.randwarn = true.
   Einhängen über Z.drawAfterLight (nach Licht, vor Übergängen/Zoom), Zeichnung in Bildschirmkoordinaten. Kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || !Z.gfx || Z.randblick) return;
  const RANGED = { shoot: 1, lob: 1, volley: 1, web: 1, beam: 1, pull: 1, spray: 1, thread: 1 };
  const marks = new Map(); /* Quelle (Gegner/Geschoss) → { x, y, a, on, k } */
  let lastN = 0;
  const off = () => !!(Z.gfx.off && Z.gfx.off.randwarn);
  /* Geschoss fliegt auf den Ausschnitt zu? (Abstand zum Rechteck nimmt ab) */
  function dRect(x, y, cm) {
    const dx = x < cm.x ? cm.x - x : x > cm.x + cm.w ? x - cm.x - cm.w : 0;
    const dy = y < cm.y ? cm.y - y : y > cm.y + cm.h ? y - cm.y - cm.h : 0;
    return Math.hypot(dx, dy);
  }
  function collect(cm) {
    const M = 4; /* Quelle gilt als „außen“, wenn ihr Mittelpunkt außerhalb des um 4 Einheiten verkleinerten Bildes liegt */
    const inView = (x, y) => x > cm.x + M && x < cm.x + cm.w - M && y > cm.y + M && y < cm.y + cm.h - M;
    for (const e of Z.enemies) {
      const ac = e.act;
      if (e.dead || !ac || ac.phase !== "pre" || !ac.a || !RANGED[ac.a.k] || e.hidden > 0 || e.disguise || e.dummy) continue;
      const x = e.x + e.w / 2, y = e.y + e.h * 0.4;
      if (inView(x, y) || dRect(x, y, cm) > 420) continue;
      put(e, x, y, 0);
    }
    for (const p of Z.projs) {
      if (p.owner !== "e" || p.dead) continue;
      if (inView(p.x, p.y)) { const m = marks.get(p); if (m) m.on = false; continue; }
      const d = dRect(p.x, p.y, cm); if (d > 300) continue;
      const d2 = dRect(p.x + p.vx * 0.05, p.y + p.vy * 0.05, cm);
      if (d2 >= d && !(p.k && p.k.homing)) continue;
      put(p, p.x, p.y, 1);
    }
  }
  function put(src, x, y, k) {
    let m = marks.get(src);
    if (!m) { m = { x, y, a: 0, on: true, k, seen: 0 }; marks.set(src, m); randKlang(x, k); }
    m.x = x; m.y = y; m.on = true; m.k = k; m.seen = lastN;
  }
  /* W39 Klang: Die Randwarnung war stumm – Ausholen ertönt in gegner.js nur im Bild (±30), Geschosse fliegen lautlos heran.
     Neuer Pfeil → leiser Warnklang zur Seite des Angreifers (Ausholen: Klinge wird gezogen, Geschoss: Luftzug), Warnklang (immer durch,
     wie R19), je Art höchstens alle 0,3 s; mit Untertiteln (zugang.js) zusätzlich „Fernangriff“ mit Richtung. Effekte-Regler/stumm gelten (A.play). */
  function randKlang(x, k) {
    try {
      const A = Z.audio, P = Z.player; if (!A || !A.ok || !A.play || !Z.cam || !P) return;
      const pan = Math.max(-0.85, Math.min(0.85, (x - (Z.cam.x + Z.cam.w / 2)) / (Z.cam.w * 0.6)));
      if (k) A.play("swing", { vol: 0.16, rate: 1.35, pan, tag: "rb1", gap: 0.3, verb: 0.15, must: true });
      else A.play("unsheathe", { vol: 0.17, rate: 1.3, pan, tag: "rb0", gap: 0.3, verb: 0.2, must: true });
      if (!k && Z.zugang && Z.zugang.untertitel && Z.settings && Z.settings.untertitel) Z.zugang.untertitel(Z.L(["Fernangriff", "Ranged attack"]), "➶", x < P.x + P.w / 2 ? -1 : 1);
    } catch (_) {}
  }
  function draw(c, cm, W, H, dt) {
    const S = Z.gfx.scale || 1, css = W / Math.max(1, window.innerWidth || W); /* Gerätepixel je CSS-Pixel */
    const lean = !Z.gq || !Z.gq.level; /* Stufe 0 (oder unbekannt): nur Form */
    const pad = 18 * css, sz = 9 * css;
    const cx = W / 2, cy = H / 2;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    const t = performance.now() / 1000;
    for (const [src, m] of marks) {
      if (m.seen !== lastN) m.on = false;
      m.a += (m.on ? 1 : -1) * dt * (m.on ? 9 : 3.5);
      if (m.a <= 0) { marks.delete(src); continue; }
      if (m.a > 1) m.a = 1;
      /* Bildschirmlage der Quelle, Strahl von der Bildmitte bis zum (eingerückten) Rand */
      const sx = (m.x - cm.x) * S, sy = (m.y - cm.y) * S;
      const vx = sx - cx, vy = sy - cy; if (!vx && !vy) continue;
      const hx = cx - pad, hy = cy - pad;
      const f = Math.min(hx / Math.max(1e-3, Math.abs(vx)), hy / Math.max(1e-3, Math.abs(vy)));
      const ex = cx + vx * f, ey = cy + vy * f, ang = Math.atan2(vy, vx);
      const pulse = m.k || (Z.settings && Z.settings.blitze === "aus") ? 1 : 0.75 + 0.25 * Math.sin(t * 14); /* Blitze aus: kein Flackern */
      const al = m.a * pulse;
      const col = m.k ? "255,110,50" : "255,190,90"; /* Geschoss: Glutrot · Ausholen: Bernstein */
      if (!lean) { /* Schein (nur Stufe ≥ 1): ein weicher Kreis */
        const g = c.createRadialGradient(ex, ey, 0, ex, ey, sz * 2.4);
        g.addColorStop(0, "rgba(" + col + "," + (0.45 * al).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + col + ",0)");
        c.fillStyle = g; c.fillRect(ex - sz * 2.4, ey - sz * 2.4, sz * 4.8, sz * 4.8);
      }
      c.translate(ex, ey); c.rotate(ang);
      c.globalAlpha = al;
      c.beginPath(); c.moveTo(sz, 0); c.lineTo(-sz * 0.7, -sz * 0.8); c.lineTo(-sz * 0.3, 0); c.lineTo(-sz * 0.7, sz * 0.8); c.closePath();
      c.fillStyle = "rgb(" + col + ")"; c.fill();
      c.lineWidth = Math.max(1, css * 1.2); c.strokeStyle = "rgba(50,16,6,.9)"; c.stroke(); /* dunkler Rand: lesbar auf hellem Grund */
      /* W39 Bedienung: Geschoss im Anflug zusätzlich an der Form erkennbar (Doppelpfeil) – Bernstein/Glutrot allein ist bei Rot-Grün-Schwäche kaum zu trennen */
      if (m.k) { c.beginPath(); c.moveTo(-sz * 0.55, 0); c.lineTo(-sz * 1.55, -sz * 0.6); c.lineTo(-sz * 1.25, 0); c.lineTo(-sz * 1.55, sz * 0.6); c.closePath(); c.fill(); c.stroke(); }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.restore();
  }
  let lastT = 0;
  Z.dazu("drawAfterLight", function (c, cam, W, H, t) {
    if (off()) { if (marks.size) marks.clear(); return; }
    try {
      const n = performance.now(), dt = Math.min(0.05, Math.max(0, (n - (lastT || n)) / 1000)); lastT = n;
      if (!Z.level || !Z.player || !Z.enemies || !Z.projs) return;
      if (!Z.paused) { lastN++; collect(Z.cam); } /* Pause: Pfeile bleiben stehen */
      if (marks.size) draw(c, Z.cam, W, H, Z.paused ? 0 : dt);
    } catch (e) { marks.clear(); if (Z.diag && Z.diag.caught) Z.diag.caught("randblick", e); }
  });
  /* ---------- Bosskamera ----------
     Die Kamera schaut zur Mitte zwischen Ezekiel und Boss, damit man sieht, wogegen man kämpft – höchstens so weit, dass
     Ezekiel gut im Bild bleibt (hochkant 44 Einheiten vom Rand, quer nie mehr als drei Zehntel der Breite versetzt), und bei
     großen Bossen so hoch, dass der Kopf nicht abgeschnitten ist. Reicht das bei Wächtern nicht, kommt Z.bossZoom dazu. Nur Einzelspieler; in Arenen ohne eigene Kamerabindung
     (Auftritt, Demogorgon), bei Wächtern zusätzlich zur Bindung an ihren Raum. Abschaltbar: Z.gfx.off.arenahoch. Weicher Versatz wie das Kamera-Atmen
     (wird vor jedem Kamerarechnen wieder abgezogen → kein Gegeneinander mit der Grundkamera). */
  const cam = Z.cam, cuA = cam && cam.update;
  /* Wächter kämpfen in einer Kammer der Karte, die Simse auf mehreren Höhen hat: Steht der Hüne oben und Ezekiel unten (oder
     umgekehrt), passen beide nicht in die 250 Einheiten Bildhöhe – dann rückt die Kamera zurück, höchstens auf 0,72 und nie so
     weit, dass Figuren auf kleinen Schirmen unleserlich werden. Zurück heran geht es erst nach zweieinhalb ruhigen Sekunden
     und langsam, sonst pumpt das Bild bei jedem Sprung. Den Zoom selbst setzt koop.js (dort liegt die Kamera der beiden Helden). */
  let zHalt = 1, zT = 0;
  Z.bossZoom = function (dt, p, breit, hoch) {
    const lv = Z.level, B = Z.boss, kampf = B && lv && !lv.arena && !p.dead && cam.lock && cam.lock.raum && (!B.dead || B.deadT < 2.2) && !(Z.gfx.off && Z.gfx.off.arenahoch);
    if (!kampf) { zHalt = 1; zT = 0; return 1; }
    const g = Z.bossGestalt && Z.bossGestalt.fuer(B), h = g ? (g.hoehe || B.h) * (g.gr || 1) : B.h, w = g ? (g.breite || B.w) * (g.gr || 1) : B.w;
    const oben = Math.min(p.y, B.y + B.h - h) - 26, unten = Math.max(p.y + p.h, B.y + B.h) + 40, seit = Math.abs(p.x + p.w / 2 - B.x - B.w / 2) + w * 0.4 + 60;
    const klein = window.innerWidth / Math.max(1, breit), min = Math.min(1, Math.max(0.72, 1.2 / klein));
    const roh = Math.min(1, hoch / (unten - oben), breit / seit), z = roh < 0.58 ? 1 : Math.max(min, roh); /* ein Stockwerk Abstand passt ohnehin nicht ins Bild: dann nah bei Ezekiel bleiben */
    if (z < zHalt) { zHalt = z; zT = 2.5; } else if ((zT -= dt) <= 0) zHalt = Math.min(z, zHalt + dt * 0.08);
    return zHalt;
  };
  if (cuA) {
    let ox = 0, oy = 0, sx = 0, sy = 0;
    cam.update = function (dt, p) {
      cam.x -= ox; cam.y -= oy; ox = oy = 0;
      const r = cuA.apply(this, arguments);
      try {
        const lv = Z.level, B = Z.boss; let wx = 0, wy = 0;
        /* im Kampf und noch, solange er stirbt (der Blick bleibt gut zwei Sekunden auf ihm) */
        const stirbt = B && (B.dead || Z.bossDefeated) && B.deadT < 2.2, kampf = B && !B.dead && !Z.bossDefeated && (lv.arena ? !cam.lock : cam.lock && cam.lock.raum);
        if (p && p === Z.player && lv && (kampf || (stirbt && !cam.lock)) && !(Z.koop && Z.koop.p2) && !(Z.gfx.off && Z.gfx.off.arenahoch) && !p.dead) {
          const hoch = cam.h > cam.w * 1.15, px = p.x + p.w / 2, lim = hoch ? Math.max(0, cam.w / 2 - 44) : cam.w * 0.3;
          wx = px + Math.max(-lim, Math.min(lim, (B.x + B.w / 2 - px) / 2)) - (cam.x + cam.w / 2);
          const g = Z.bossGestalt && Z.bossGestalt.fuer(B);
          if (g && !hoch) { const kopf = B.y + B.h - (g.hoehe || B.h) * (g.gr || 1) - cam.h * 0.16, tiefst = p.y + p.h + 34 - cam.h; wy = Math.min(0, Math.max(kopf, tiefst) - cam.y); }
        }
        const k = 1 - Math.pow(0.05, Math.min(0.1, dt || 0)); sx += (wx - sx) * k; sy += (wy - sy) * k;
        if (Math.abs(sx) > 0.3 || Math.abs(sy) > 0.3) { const x0 = cam.x, y0 = cam.y; cam.x += sx; cam.y += sy; if (cam.clamp) cam.clamp(); ox = cam.x - x0; oy = cam.y - y0; }
        else { if (!wx) sx = 0; if (!wy) sy = 0; }
      } catch (e) { ox = oy = sx = sy = 0; }
      return r;
    };
  }
  Z.randblick = { marks, n: () => marks.size };
  if (Z.ui && Z.ui.onArea) { const oa = Z.ui.onArea; Z.ui.onArea = function () { marks.clear(); return oa.apply(this, arguments); }; }
})();
