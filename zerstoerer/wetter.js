/* Ezekiel – The Destroyer · Wetter und Lichtereignisse
   Jeder Besuch eines Gebiets hat seine eigene Stimmung:
   draußen klare Mondnacht, Nieselregen, Platzregen mit Pfützen und Spritzern, Gewitter mit Blitzen,
   die die Türme am Horizont aufleuchten lassen, rollende Nebelbänke, Sturmböen voller Laub;
   drinnen Erdstöße, bei denen Staub von der Decke rieselt, Glockenschläge, ein kalter Luftzug,
   der alle Kerzen flackern lässt, Leuchtalgenblüte im See, Sporenstürme im Schlund, Glutregen in der Schmiede.
   Dazu Licht: Mondlicht bricht in Strahlen durch die Wolken, Wetterleuchten in der Ferne. */
(function () {
  "use strict";
  const Z = window.Z, FX = Z.fx, A = Z.audio, L = v => Z.L(v), T = Z.TILE;
  const MOODS = {
    torhof: [["klar", 3], ["niesel", 2], ["regen", 2], ["gewitter", 1], ["nebel", 2], ["boeen", 1]],
    wehrgang: [["klar", 2], ["regen", 2], ["gewitter", 2], ["boeen", 3], ["nebel", 1]],
    hafen: [["niesel", 3], ["regen", 2], ["gewitter", 1], ["nebel", 3]],
    zinnen: [["klar", 2], ["boeen", 3], ["gewitter", 2], ["nebel", 1]],
    sturm: [["gewitter", 4], ["regen", 2], ["boeen", 2]],
    keller: [["still", 2], ["beben", 2], ["zug", 2]],
    hallen: [["still", 2], ["zug", 3], ["beben", 1]],
    verlies: [["still", 2], ["beben", 2], ["zug", 1]],
    glocken: [["glocke", 4], ["zug", 1], ["beben", 1]],
    schmiede: [["glutregen", 3], ["beben", 2], ["still", 1]],
    glut: [["glutregen", 3], ["beben", 1], ["still", 1]],
    see: [["algen", 3], ["still", 1], ["beben", 1]],
    schlund: [["sporen", 3], ["still", 1], ["beben", 1]]
  };
  const NAMES = {
    klar: ["Klare Mondnacht", "Clear moonlit night"], niesel: ["Nieselregen", "Drizzle"], regen: ["Platzregen", "Downpour"], gewitter: ["Ein Gewitter zieht auf", "A storm is coming"],
    nebel: ["Nebelbänke", "Fog banks"], boeen: ["Sturmböen", "Gusts"], still: null, beben: ["Die Mauern beben", "The walls tremble"], zug: ["Ein kalter Luftzug", "A cold draught"],
    glocke: ["Die Glocken schlagen", "The bells are tolling"], glutregen: ["Glutregen", "Ember rain"], algen: ["Leuchtalgenblüte", "Glowing bloom"], sporen: ["Sporensturm", "Spore storm"]
  };
  let W = null; /* aktuelles Wetter */
  const baseWeather = new Map();
  function setup(lv) {
    const B = Z.biome; W = null;
    if (!lv || !B || lv.hub) return;
    if (!baseWeather.has(B)) baseWeather.set(B, (B.weather || []).slice());
    B.weather = baseWeather.get(B).slice();
    const list = MOODS[lv.biome]; if (!list) return;
    let sum = 0; for (const [, w] of list) sum += w;
    let r = Math.random() * sum, mood = list[0][0];
    for (const [m, w] of list) { r -= w; if (r <= 0) { mood = m; break; } }
    W = { mood, t: 0, ev: 6 + Math.random() * 8, bolts: [], fogs: [], shafts: [], dim: 0, splash: 0 };
    const add = k => { if (!B.weather.includes(k)) B.weather.push(k); };
    if (mood === "niesel") add("drizzle");
    if (mood === "regen" || mood === "gewitter") add("rain");
    if (mood === "boeen") { add("wind"); add("leaves"); }
    if (mood === "nebel" || mood === "gewitter") for (let i = 0; i < 4; i++) W.fogs.push({ x: Math.random(), y: 0.55 + Math.random() * 0.4, s: 0.6 + Math.random() * 0.8, v: (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.01) });
    if (mood === "glutregen") add("embers");
    if (mood === "algen") add("fireflies");
    if (mood === "sporen") add("spores");
    const nm = NAMES[mood]; if (nm) setTimeout(() => { if (W && W.mood === mood) if (Z.ui && Z.ui.notify) Z.ui.notify(L(nm), { prio: 0, key: "wetter", dauer: 2000 }); else Z.toast && Z.toast("<small>" + L(nm) + "</small>", 1800); /* Stimmung: leiseste Stufe, entfällt bei „Hinweise: wenige/keine“ */ }, 1900);
  }
  const load0 = Z.loadArea;
  Z.loadArea = function () { const r = load0.apply(this, arguments); try { setup(Z.level); } catch (e) { console.error(e); } return r; };
  (Z.rueckHooks = Z.rueckHooks || []).push({ id: "wetter", save: () => ({ W, w: Z.biome ? Z.biome.weather : null }), load: s => { W = s.W; if (Z.biome && s.w) Z.biome.weather = s.w; } }); /* W14 Rückweg-Gnade (rueckweg.js): Gebietszustand merken/einsetzen */

  /* ---------- Ereignisse ---------- */
  function lightning() {
    const cam = Z.cam;
    Z.flashLight = 0.95; FX.flashScreen("#e8e0ff", 0.18);
    A.play("thunder", { vol: 0.55, delay: 0.25 + Math.random() * 0.6 });
    const x = cam.x + cam.w * (0.1 + Math.random() * 0.8);
    const pts = [[x, cam.y - 10]]; let yy = cam.y - 10, xx = x;
    while (yy < cam.y + cam.h * (0.45 + Math.random() * 0.3)) { yy += 10 + Math.random() * 18; xx += (Math.random() - 0.5) * 26; pts.push([xx, yy]); }
    const branch = []; const bi = Math.min(pts.length - 1, 2 + (Math.random() * Math.max(0, pts.length - 3) | 0)); /* W99: niedrige Kamera (Handy quer) gab nur 2 Blitzpunkte – pts[2] fehlte (Seitenfehler) */ let bx = pts[bi][0], by = pts[bi][1]; branch.push([bx, by]); for (let k = 0; k < 4; k++) { bx += (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 12); by += 10 + Math.random() * 10; branch.push([bx, by]); }
    W.bolts.push({ pts, branch, t: 0, life: 0.35, px: cam.x, py: cam.y });
  }
  function quake() {
    FX.addShake(5); A.play("quake", { vol: 0.5 }); Z.input.rumble && Z.input.rumble(0.3, 400);
    const cam = Z.cam, lv = Z.level;
    for (let i = 0; i < 40; i++) {
      const x = cam.x + Math.random() * cam.w, tx = Math.floor(x / T);
      for (let ty = Math.floor(cam.y / T); ty < Math.floor((cam.y + cam.h) / T); ty++) {
        const v = lv.get(tx, ty), below = lv.get(tx, ty + 1);
        if ((v === 1 || v === 7) && below === 0) { FX.p({ x, y: (ty + 1) * T, vx: (Math.random() - 0.5) * 10, vy: 20 + Math.random() * 40, g: 300, life: 1.4, size: 1 + Math.random() * 1.5, col: Z.dustCol || "#8a7a70", kind: Math.random() < 0.3 ? "shard" : "dot" }); break; }
      }
    }
    for (const e of Z.enemies) if (!e.dead && e.sleep && Math.random() < 0.3 && Z.leben) Z.leben.wake(e, false);
  }
  function bell() {
    A.play("gong", { vol: 0.45, rate: 0.6 + Math.random() * 0.2 }); A.play("bell", { vol: 0.35, delay: 0.1 });
    const P = Z.player; if (P) for (let k = 0; k < 3; k++) setTimeout(() => FX.ring(P.x + P.w / 2, P.y, 60 + k * 50, "rgba(255,220,150,.5)", 0.9, 1), k * 180);
    FX.addShake(1.5);
  }
  function draught() { A.play("roar", { vol: 0.12, rate: 0.5 }); W.dim = 2.2; Z.windX = 40; }

  const tick0 = Z.ebenenTick;
  Z.ebenenTick = function (dt) {
    if (tick0) tick0(dt);
    if (!W || !Z.level) return;
    W.t += dt; W.ev -= dt;
    const m = W.mood;
    if (W.ev <= 0) {
      if (m === "gewitter") { W.ev = 4 + Math.random() * 8; lightning(); }
      else if (m === "regen" || m === "boeen") { W.ev = 14 + Math.random() * 14; if (Math.random() < 0.4) { Z.flashLight = 0.4; A.play("thunder", { vol: 0.2, delay: 0.8 }); } }
      else if (m === "klar") { W.ev = 12 + Math.random() * 12; W.shafts.push({ t: 0, life: 7, x: Math.random(), a: -0.35 - Math.random() * 0.3, n: 3 + (Math.random() * 3 | 0) }); }
      else if (m === "beben") { W.ev = 18 + Math.random() * 20; quake(); }
      else if (m === "glocke") { W.ev = 20 + Math.random() * 16; bell(); }
      else if (m === "zug") { W.ev = 16 + Math.random() * 14; draught(); }
      else if (m === "algen") { W.ev = 10; for (let i = 0; i < 30; i++) { const cam = Z.cam; FX.p({ x: cam.x + Math.random() * cam.w, y: cam.y + cam.h * (0.5 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 8, vy: -6 - Math.random() * 8, life: 6, size: 2, col: Math.random() < 0.5 ? "#8affc0" : "#c0ff8a", kind: "glow", add: true }); } }
      else W.ev = 20;
    }
    if (W.dim > 0) { W.dim -= dt; if (W.dim <= 0) Z.windX = 0; }
    for (const b of W.bolts) b.t += dt; W.bolts = W.bolts.filter(b => b.t < b.life);
    for (const s of W.shafts) s.t += dt; W.shafts = W.shafts.filter(s => s.t < s.life);
    for (const f of W.fogs) f.x = (f.x + f.v * dt + 1.5) % 1.5 - 0.25;
    /* Regen: Spritzer auf Böden unter freiem Himmel */
    if ((m === "regen" || m === "gewitter" || m === "niesel") && Z.gfx.sky && (!Z.gq || Z.gq.level >= 1)) {
      const lv = Z.level, cam = Z.cam, n = (m === "niesel" ? 10 : 40) * dt;
      W.splash += n;
      while (W.splash > 1) {
        W.splash--;
        const x = cam.x + Math.random() * cam.w, tx = Math.floor(x / T);
        for (let ty = Math.max(0, Math.floor(cam.y / T)); ty < Math.floor((cam.y + cam.h) / T) + 1; ty++) {
          const v = lv.get(tx, ty + 1);
          if (lv.get(tx, ty) === 0 && (v === 1 || v === 2 || v === 7) && Z.gfx.sky[ty * lv.W + tx]) {
            const gy = (ty + 1) * T;
            for (let k = 0; k < 3; k++) FX.p({ x, y: gy - 1, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 50, g: 500, life: 0.3, size: 0.9, col: "rgba(222,214,206,.7)", kind: "dot" }); /* R41: warmgrau statt kühl */
            break;
          }
        }
      }
    }
  };

  /* ---------- Zeichnen ---------- */
  /* Blitze in der Ferne, vor der Bilderbuch-Kulisse */
  const life0 = Z.drawBackLife;
  Z.drawBackLife = function (c, cam, t, B, oy, LH) {
    if (life0) life0.apply(this, arguments);
    if (!W) return;
    for (const b of W.bolts) {
      const u = b.t / b.life, a = u < 0.15 ? 1 : (1 - u) * (Math.sin(b.t * 60) > 0 ? 1 : 0.5);
      c.save(); c.translate(cam.x - b.px, cam.y - b.py); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
      for (const [lw, al, col] of [[7, 0.18, "#c8b0ff"], [3, 0.6, "#e8e0ff"], [1.2, 1, "#ffffff"]]) {
        c.globalAlpha = a * al; c.strokeStyle = col; c.lineWidth = lw;
        for (const pts of [b.pts, b.branch]) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
      }
      /* der ganze Himmel leuchtet kurz auf */
      c.globalAlpha = a * 0.22 * (Z.flashK ? Z.flashK() : 1); c.fillStyle = "#d8d0ff"; c.fillRect(b.px, b.py, cam.w, cam.h);
      c.restore();
    }
    if (W.mood === "gewitter" && Math.random() < 0.004) { W.bolts.push({ pts: [[cam.x + Math.random() * cam.w, cam.y + cam.h * 0.3], [cam.x + Math.random() * cam.w, cam.y + cam.h * 0.33]], branch: [], t: 0, life: 0.2, px: cam.x, py: cam.y }); }
  };
  /* Nebelbänke, Mondlichtstrahlen, gedimmtes Licht */
  const al0 = Z.drawAfterLight;
  Z.drawAfterLight = function (c, cam, W2, H2, t) {
    if (al0) al0.apply(this, arguments);
    if (!W) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    /* W11 R36: Nebelbänke jetzt VOR dem Licht (Z.drawParcours unten) – nach dem Licht lagen sie als hellgraue Platten
       über dunklen Wand- und Leerraumflächen (Zinnen, Hafen, Torhof) */
    for (const s of W.shafts) {
      const u = s.t / s.life, a = Math.sin(u * Math.PI) * 0.16;
      c.globalCompositeOperation = "lighter";
      for (let k = 0; k < s.n; k++) {
        const x0 = (s.x + k * 0.09) * W2, w = 30 + k * 14;
        const g = c.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, "rgba(220,215,240," + a + ")"); g.addColorStop(1, "rgba(220,215,240,0)");
        c.fillStyle = g; c.beginPath(); c.moveTo(x0, -10); c.lineTo(x0 + w, -10); c.lineTo(x0 + w + H2 * Math.tan(-s.a), H2); c.lineTo(x0 + H2 * Math.tan(-s.a) - w * 0.5, H2); c.closePath(); c.fill();
      }
      c.globalCompositeOperation = "source-over";
    }
    if (W.dim > 0) { const a = Math.min(1, W.dim / 0.6) * 0.3 * (0.6 + 0.4 * Math.sin(t * 23)); c.fillStyle = "rgba(4,2,8," + a + ")"; c.fillRect(0, 0, W2, H2); }
    if ((W.mood === "regen" || W.mood === "gewitter") && rainFrame !== Z.gfx.frame) { c.fillStyle = RAIN_TINT; c.fillRect(0, 0, W2, H2); }
    c.restore();
  };
  /* Regendüster: lieber in der Lichtkarte (kein eigener Vollbild-Durchgang); leicht violettgrau, kein Blau */
  const RAIN_TINT = "rgba(44,38,50,.08)";
  let rainFrame = -1, blob = null;
  if (Z.gfx.lightOver) Z.gfx.lightOver.push(function (l, X0, Y0, sx, sy, LW, LH) {
    if (!W || !(W.mood === "regen" || W.mood === "gewitter")) return;
    l.fillStyle = RAIN_TINT; l.fillRect(0, 0, LW, LH); rainFrame = Z.gfx.frame;
  });
  const dpF = Z.drawParcours;
  Z.drawParcours = function (c, t) {
    if (dpF) dpF.apply(this, arguments);
    if (!W || !W.fogs.length || (Z.gq && Z.gq.level === 0)) return; /* Handheld: keine Nebelbänke */
    const W2 = c.canvas.width, H2 = c.canvas.height;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.7; /* R39: im Himmel (Hafen) wirkten die Bänke als helle Flecken – flacher und schwächer */
    for (const f of W.fogs) { const x = f.x * W2 * 1.4 - W2 * 0.2, y = f.y * H2, w = W2 * 0.85 * f.s, h = H2 * 0.15 * f.s; c.drawImage(fogBlob(), x - w * 0.5, y - h * 0.5, w, h); }
    c.restore();
  };
  /* R41 Sturm: Gischt – vom Wind über die Oberkanten freistehender Felsblöcke gerissene Sprühfahnen (Stufe ≥ 1, nicht lean).
     Ecken einmal je Gebiet gesammelt; je Bild nur die sichtbaren, deterministisch nach Zeit. Schalter Z.gfx.off.gischt. */
  let gCache = null;
  const dpG = Z.drawParcours;
  Z.drawParcours = function (c, t) {
    if (dpG) dpG.apply(this, arguments);
    const lv = Z.level; if (!lv || lv.biome !== "sturm" || (Z.gfx.off && Z.gfx.off.gischt) || !Z.gq || Z.gq.level < 1 || Z.gq.lean || Z.gq.mini || !Z.gfx.sky) return;
    if (!gCache || gCache.lv !== lv) { const out = [], sol = (x, y) => { const v = lv.get(x, y); return v === 1 || v === 7; }, sk = Z.gfx.sky;
      for (let y = 2; y < lv.H; y++) for (let x = 1; x < lv.W - 1; x++) { if (!sol(x, y) || sol(x, y - 1) || !sk[(y - 1) * lv.W + x]) continue; const l = !sol(x - 1, y), r = !sol(x + 1, y); if (l) out.push(x * T, y * T, -1); if (r) out.push(x * T + T, y * T, 1); }
      gCache = { lv, p: out }; }
    const cam = Z.cam, P = gCache.p, wind = (Z.windX || 0) / 40, tt = Z.time || performance.now() / 1000; let n = 0;
    c.save();
    for (let i = 0; i < P.length && n < 40; i += 3) {
      const x = P[i], y = P[i + 1], sd = P[i + 2]; if (x < cam.x - 40 || x > cam.x + cam.w + 40 || y < cam.y - 30 || y > cam.y + cam.h + 30) continue; n++;
      const h0 = Math.abs(Math.sin(x * 0.131 + y * 0.071)) % 1, dir = sd * 0.6 + wind + 0.4;
      for (let k = 0; k < 4; k++) { const u = ((tt * (0.45 + h0 * 0.2) + k / 4 + h0) % 1 + 1) % 1, a = Math.sin(u * Math.PI) * 0.32, rw = 4 + u * 12, rh = 1.6 + u * 3.5;
        c.globalAlpha = a; c.drawImage(sprayBlob(), x + dir * u * 30 + Math.sin(tt * 2 + k) * 1.5 - rw, y - 2 - u * 9 - Math.sin(u * 3 + h0) * 2 - rh, rw * 2, rh * 2); }
      c.globalAlpha = 1;
      if (((tt * 3 + h0 * 7) % 1) < 0.25) { c.fillStyle = "rgba(240,234,244,.35)"; c.fillRect(x + dir * 6 * h0, y - 3 - h0 * 4, 1, 1); }
    }
    c.restore();
  };
  let sprayC = null;
  function sprayBlob() { if (sprayC) return sprayC; sprayC = document.createElement("canvas"); sprayC.width = sprayC.height = 32; const g = sprayC.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(232,226,240,.9)"); gr.addColorStop(0.5, "rgba(232,226,240,.35)"); gr.addColorStop(1, "rgba(232,226,240,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return sprayC; }
  function fogBlob() {
    if (blob) return blob;
    blob = document.createElement("canvas"); blob.width = blob.height = 64; const g = blob.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(170,160,180,.22)"); gr.addColorStop(1, "rgba(170,160,180,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return blob;
  }
  Z.wetter = () => W;
  Z.wetterForce = m => { if (!W) return; W.mood = m; W.ev = 0.1; };
})();
