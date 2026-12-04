/* Ezekiel – The Destroyer · W61 Vielfalt: Begegnungen der Kampagne und ein Omen je Lauf (vielfalt61.js, nur angehängt)
   Bestand (Messung über 20 Läufe): Händlerin, Schrein, Brunnen, Wette, Käfig, Dieb, Fundstellen, Rätsel, Quelle in fast
   jedem Lauf; Gebietsvarianten/-lagen selten; 13 Elite-Eigenschaften; drei W38-Begegnungen (9 % je Gebiet).
   Was fehlte: Momente mit den Gefährten und dem Unterreich der Kampagne, die von Lauf zu Lauf wechseln.
   Neu – fünf Begegnungen (höchstens eine je Gebiet, nie im Torhof/Lager/Durchgang/Arena, nie zusammen mit einer
   W38-Begegnung; je Lauf jede Art höchstens einmal, solange andere noch fehlen):
     · Rex buddelt       – Friedrichs Hund scharrt in einem Seitengang. Benutzen → er gräbt Gold und oft ein Fundstück aus.
     · Barradins Lied     – Barradin sitzt mit der Laute im Seitengang. Benutzen → ein Lied wählen (gilt im Gebiet):
                            Klingenballade (+20 % Schaden), Wiegenlied der Tiefe (50 % Heilung), Spottlied (+50 % Gold).
     · Duergar-Patrouille – Fackelschein und schwere Schritte (Vorwarnung 1,8 s mit Marken am Boden), dann 3–4 Duergar.
                            Alle besiegt → Kriegskasse (Truhenfund + Gold).
     · Drow-Späher        – ein Späher entdeckt dich und flieht (20 s). Eingeholt → Elite-Beute + Splitter; sonst entkommt er.
     · Buppidos Gabe      – ein grinsendes Götzenbild. Annehmen → Elite-Beute sofort, aber nach 2,5 s (Runenring als
                            Vorwarnung) tritt „Buppidos Jäger“ heraus (Elite, zäh). Ablehnen → nichts.
   Chance je Gebiet 36 % (+Omen), Mitleid nach 2 Gebieten ohne. Messung (20 Bot-Läufe, je 4–5 Gebiete): ~1,2 je Lauf, dazu ~1 W38-Begegnung. Omen: beim Laufstart (außer Tagesprüfung/Bossrausch) mit
   40 % ein Omen – Barradin sagt es an; die passende Begegnung kommt deutlich öfter (Gewicht ×4, Chance +12 %).
   Erfolg „Kenner der Tiefe“ (alle fünf erlebt). Speicher nur erweitert: Z.meta.v61 = { seen:{}, n }.
   Online: nur der Gastgeber würfelt/entscheidet; Zustand als kurzes Gebietsfeld lv.v61 („art|x|y|zustand“), der Gast
   zeichnet daraus; markierte Gegner tragen e.v61 (Namensschild). Lieder/Gabe wählt nur der Gastgeber (Gast: Hinweis).
   Grafik: Stufe 0 ohne Schein. Kein Blau. Prüfhilfe: Z.vielfalt61.force(k), .omen(k), .state(). Schalter Z.gfx.off.v61. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.vielfalt61) return;
  const T = Z.TILE, FX = Z.fx, A = Z.audio, L = v => Z.L(v), inp = Z.input, TAU = Math.PI * 2;
  const D = Z.draw || {}, limb = D.limb, circ = D.circ, poly = D.poly, ell = D.ell, glow = D.glow;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const lo = () => !!(Z.gq && (Z.gq.level === 0 || Z.gq.lean));
  const off = () => !!(Z.gfx && Z.gfx.off && Z.gfx.off.v61);
  const gast = () => { const s = Z.online && Z.online.S; return !!(s && s.role === "guest" && s.playing); };
  const errN = {};
  const safe = (tag, fn) => { try { return fn(); } catch (e) { if (!errN[tag]) { errN[tag] = 1; console.error("W61 Vielfalt", tag, e); } } };
  const M = () => { const m = Z.meta.v61 = (Z.meta.v61 && typeof Z.meta.v61 === "object") ? Z.meta.v61 : {}; if (!m.seen || typeof m.seen !== "object") m.seen = {}; m.n = m.n | 0; return m; };
  const play = (k, o) => { try { A.play(k, o); } catch (_) {} };
  const say = (h, ms, art) => { if (Z.ui && Z.ui.notify) Z.ui.notify(h, { prio: 2, art: art || "gold", dauer: ms || 3400 }); else if (Z.toast) Z.toast(h, ms || 3400); };
  const K = () => Z.koop;
  const spieler = () => [Z.player, K() && K().p2].filter(P => P && !P.dead && !P.down);
  const tier = () => (Z.run && Z.run.tier) || 1;

  const ARTEN = ["rex", "lied", "duergar", "spaeher", "buppido"];
  const NAME = {
    rex: ["Rex buddelt", "Rex is digging"], lied: ["Barradins Lied", "Barradin's Song"], duergar: ["Duergar-Patrouille", "Duergar Patrol"],
    spaeher: ["Drow-Späher", "Drow Scout"], buppido: ["Buppidos Gabe", "Buppido's Gift"]
  };
  const OMEN = {
    duergar: { n: ["Omen: Eisenschritte", "Omen: Iron Footsteps"], d: ["Barradin: „Die Duergar marschieren heute. Ich höre ihre Stiefel in den Wänden.“", "Barradin: \"The duergar march today. I can hear their boots in the walls.\""] },
    rex: { n: ["Omen: Gute Nase", "Omen: Keen Nose"], d: ["Barradin: „Rex hat Witterung aufgenommen. Friedrich sagt, er folgt dir heute.“", "Barradin: \"Rex has caught a scent. Friedrich says he's following you today.\""] },
    lied: { n: ["Omen: Bei Stimme", "Omen: In Good Voice"], d: ["Barradin: „Ich bin heute bei Stimme. Such mich, wenn du ein Lied brauchst.“", "Barradin: \"I'm in fine voice today. Find me if you need a song.\""] },
    spaeher: { n: ["Omen: Spinnenaugen", "Omen: Spider Eyes"], d: ["Barradin: „Drow-Späher überall. Lass keinen entkommen, sonst weiß Menzoberranzan Bescheid.“", "Barradin: \"Drow scouts everywhere. Let none escape, or Menzoberranzan will know.\""] },
    buppido: { n: ["Omen: Ein Grinsen im Dunkeln", "Omen: A Grin in the Dark"], d: ["Barradin: „Buppido grinst heute aus jeder Nische. Nimm nichts, was du nicht bezahlen willst.“", "Barradin: \"Buppido is grinning from every niche today. Take nothing you aren't willing to pay for.\""] }
  };

  /* ---------- Zustand ---------- */
  const ev = () => { const lv = Z.level; return lv && lv._v61 && lv._v61.lv === lv ? lv._v61 : null; };
  function sync(o) { if (!o || !o.lv) return; o.lv.v61 = (o.k + "|" + Math.round(o.x) + "|" + Math.round(o.y) + "|" + o.st + "|" + (o.lied || "")).slice(0, 63); }
  function parse(lv) {
    if (lv && lv._v61 && lv._v61.lv === lv) return lv._v61;
    const s = lv && lv.v61; if (!s || typeof s !== "string") return null;
    if (parseMemo.s === s && parseMemo.lv === lv) return parseMemo.o; /* W61 Leistung: nicht in jedem Bild neu zerlegen */
    parseMemo.s = s; parseMemo.lv = lv; parseMemo.o = null;
    const f = s.split("|"); if (f.length < 4 || ARTEN.indexOf(f[0]) < 0) return null;
    return (parseMemo.o = { k: f[0], x: +f[1] || 0, y: +f[2] || 0, st: f[3], lied: f[4] || "", t: 0 });
  }
  const parseMemo = { s: null, lv: null, o: null };

  /* ---------- Platz ---------- */
  function spot(lv, minD, side) {
    const st = lv.start || { x: 2, y: 2 };
    for (let i = 0; i < 600; i++) {
      const x = 3 + ((Math.random() * (lv.W - 6)) | 0), y = 3 + ((Math.random() * (lv.H - 6)) | 0);
      if (!Z.standable(lv, x, y, 3) || !Z.standable(lv, x - 1, y, 3) || !Z.standable(lv, x + 1, y, 3)) continue;
      if (lv.reach && !lv.reach[y * lv.W + x]) continue;
      if (Math.abs(x - st.x) + Math.abs(y - st.y) < minD) continue;
      if ((lv.doors || []).some(o => Math.abs(o.x - x) < 5 && Math.abs(o.y - y) < 4)) continue;
      if ((lv.feats || []).some(f => Math.abs(f.x - x) <= 3 && Math.abs((f.y != null ? f.y : f.y0) - y) <= 3)) continue;
      if ((Z.abEvents || []).some(o => Math.abs(o.x - (x * T + 8)) < 90 && Math.abs(o.y - (y + 1) * T) < 60)) continue;
      if ((lv.rewards || []).some(q => Math.abs(q.x - x) <= 4 && Math.abs(q.y - y) <= 3)) continue; /* Fundstellen/Truhen: deren Benutzen hätte Vorrang */
      if (side && lv.cells && i < 420) { const c = lv.cells[Math.floor(x / Z.CW) + "," + Math.floor(y / Z.CH)]; if (c && c.kind !== "side" && c.kind !== "secret") continue; }
      return { x, y };
    }
    return null;
  }

  /* ---------- Omen beim Laufstart ---------- */
  function omenWahl() {
    const r = Z.run; if (!r || r.v61omenDone) return;
    r.v61omenDone = true;
    if (gast() || r.w38tag || (Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv())) return;
    const f = Z.v61omenErzwingen; Z.v61omenErzwingen = null;
    if (!f && Math.random() >= (Z.v61omenChance != null ? Z.v61omenChance : 0.4)) return;
    const ks = Object.keys(OMEN), k = f && OMEN[f] ? f : ks[(Math.random() * ks.length) | 0];
    r.v61omen = k;
    setTimeout(() => safe("omenAnsage", () => {
      if (!Z.run || Z.run.v61omen !== k) return;
      say("☾ <b>" + esc(L(OMEN[k].n)) + "</b><br><small>" + esc(L(OMEN[k].d)) + "</small>", 4200, "gold");
    }), 2600);
  }

  /* ---------- Einrichten ---------- */
  function setup(lv, force) {
    if (!lv) return;
    if (lv._v61 && lv._v61.lv === lv) return; /* Rückweg: Zustand bleibt am Gebiet */
    if (lv.hub || lv.arena || lv.passage || !Z.run || gast()) { if (!gast()) lv.v61 = ""; return; }
    if (lv.id === "torhof") omenWahl();
    const r = Z.run, seen = r.v61ids = r.v61ids || {};
    if ((seen[lv.id] || lv.v61Done) && !force) { lv.v61 = ""; return; }
    seen[lv.id] = 1;
    let k = force || null;
    if (!k) {
      if (lv.id === "torhof" || off() || lv.w38beg || (Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv())) { lv.v61 = ""; return; }
      r.v61since = (r.v61since | 0) + 1;
      const om = r.v61omen;
      const ch = (Z.v61Chance != null ? Z.v61Chance : 0.36) + (om ? 0.12 : 0);
      if (!(Math.random() < ch || r.v61since >= 3)) { lv.v61 = ""; return; }
      const had = r.v61had = r.v61had || {};
      let pool = ARTEN.filter(a => !had[a]); if (!pool.length) { r.v61had = {}; pool = ARTEN.slice(); }
      pool = pool.filter(a => a !== r.v61last); if (!pool.length) pool = ARTEN.filter(a => a !== r.v61last);
      const w = pool.map(a => (a === om ? 4 : 1)), sum = w.reduce((s, v) => s + v, 0);
      let x = Math.random() * sum; k = pool[pool.length - 1];
      for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x < 0) { k = pool[i]; break; } }
      if (om && k !== om && !had[om] && Math.random() < 0.15) k = om; /* Omen darf auch ein zweites Mal kommen */
    }
    const side = k === "rex" || k === "lied" || k === "buppido";
    const p = spot(lv, k === "spaeher" ? 26 : k === "duergar" ? 22 : 16, side);
    if (!p) { lv.v61 = ""; return; }
    r.v61since = 0; r.v61last = k; (r.v61had = r.v61had || {})[k] = 1;
    const o = { k, x: p.x * T + 8, y: (p.y + 1) * T, st: "warte", t: 0, lv, mine: [] };
    lv._v61 = o; lv.v61Done = true; sync(o);
    if (Z.run) Z.run.v61n = (Z.run.v61n | 0) + 1;
  }
  if (Z.haken) Z.haken.nach("loadArea", "v61setup", () => safe("setup", () => setup(Z.level)));
  else { const la0 = Z.loadArea; Z.loadArea = function () { const r = la0.apply(this, arguments); safe("setup", () => setup(Z.level)); return r; }; }

  function erlebt(k) {
    const m = M(); if (!m.seen[k]) { m.seen[k] = 1; }
    m.n++; Z.meta.events = (Z.meta.events || 0) + 1; if (Z.run) Z.run.events = (Z.run.events || 0) + 1;
    try { Z.saveMeta(); } catch (_) {}
  }
  function near(o, d, Pq) { const P = Pq || Z.player; return !!(P && !P.dead && !P.down && Math.abs(P.x + P.w / 2 - o.x) < (d || 26) && Math.abs(P.y + P.h - o.y) < 30); }
  const goldMul = () => (Z.BAL && Z.BAL.goldMul ? Z.BAL.goldMul(tier()) : 1);

  /* 1) Rex */
  function rexStart(o) {
    o.st = "grab"; o.t = 0; sync(o); play("land", { vol: 0.4, rate: 1.3 }); play("bark", { vol: 0.5 });
    FX.text(o.x, o.y - 24, L(["Wuff!", "Woof!"]), "#e8c890", true);
  }
  function rexTick(o, dt) {
    if (o.t > 1.4) {
      o.st = "fertig"; o.t = 0; sync(o);
      Z.dropGold(o.x, o.y - 8, Math.round((40 + Math.random() * 40) * goldMul()));
      if (Math.random() < 0.55) Z.dropItem(o.x, o.y - 10, { chest: true }); else Z.dropShards(o.x, o.y - 8, 25);
      FX.burst(o.x + 6, o.y - 2, 14, { col: ["#6a5440", "#8a7050", "#ffd27a"], sp: 90, up: 70, life: 0.6, size: 2, kind: "shard", g: 500 });
      say("✦ " + esc(L(["Rex hat etwas ausgegraben – und wedelt, als hätte er es selbst vergraben.", "Rex dug something up – and wags as if he had buried it himself."])), 3200);
      erlebt("rex");
    } else if (Math.random() < dt * 14) FX.p({ x: o.x + 8, y: o.y - 2, vx: 40 + Math.random() * 60, vy: -80 - Math.random() * 60, g: 500, life: 0.5, size: 1.6, col: "#6a5440", kind: "shard" });
  }

  /* 2) Barradins Lied */
  const LIEDER = {
    klinge: { n: ["Klingenballade", "Ballad of Blades"], d: ["+20 % Schaden in diesem Gebiet.", "+20% damage in this area."] },
    wiege: { n: ["Wiegenlied der Tiefe", "Lullaby of the Deep"], d: ["Heilt sofort 50 % deines Lebens.", "Heals 50% of your health at once."] },
    spott: { n: ["Spottlied", "Mocking Song"], d: ["+50 % Gold von Gegnern in diesem Gebiet.", "+50% gold from enemies in this area."] }
  };
  function liedFenster() {
    const b = (k) => '<button class="wahl" data-act="v61lied_' + k + '"><b>' + esc(L(LIEDER[k].n)) + "</b><small>" + esc(L(LIEDER[k].d)) + "</small></button>";
    Z.ui.open("<h2>" + esc(L(["Barradin stimmt die Laute", "Barradin tunes his lute"])) + "</h2><p><i>" +
      esc(L(["„Ezekiel! Du siehst aus, als bräuchtest du ein Lied. Oder drei. Eins geht.“", "\"Ezekiel! You look like you need a song. Or three. One will do.\""])) + "</i></p>" +
      '<div class="wahlen">' + b("klinge") + b("wiege") + b("spott") + "</div>", { cls: "breit" });
  }
  function liedWahl(k) {
    const o = ev(); if (!o || o.k !== "lied" || o.st !== "warte" || !LIEDER[k]) return false;
    o.st = "singt"; o.lied = k; o.t = 0; o.lv._v61lied = k; sync(o);
    play("magic", { vol: 0.45, rate: 1.3 }); play("holy", { vol: 0.35, rate: 1.2 });
    if (k === "wiege") for (const P of spieler()) { P.hp = Math.min(P.hpMax, P.hp + P.hpMax * 0.5); }
    FX.ring(o.x, o.y - 14, 46, "#ffd27a", 0.7, 3);
    say("♪ <b>" + esc(L(LIEDER[k].n)) + "</b><br><small>" + esc(L(LIEDER[k].d)) + "</small>", 3400, "gold");
    erlebt("lied"); return true;
  }
  function wire() {
    const a = Z.ui && Z.ui.actions; if (!a) return setTimeout(wire, 120);
    for (const k in LIEDER) a["v61lied_" + k] = () => { Z.ui.close(); liedWahl(k); };
    a.v61gabe_ja = () => { Z.ui.close(); gabe(true); };
    a.v61gabe_nein = () => { Z.ui.close(); gabe(false); };
  }
  wire();
  const liedHier = k => { const lv = Z.level; return !!(lv && (lv._v61lied === k || (lv.v61 && typeof lv.v61 === "string" && lv.v61.indexOf("lied|") === 0 && lv.v61.split("|")[4] === k))); };
  if (Z.haken) {
    Z.haken.aussen("hitEnemy", "v61klinge", function (a, weiter) {
      if (typeof a[1] === "number" && a[0] && !a[0].dead && liedHier("klinge") && !(a[2] && a[2].dot)) a[1] *= 1.2;
      if (a[0] && a[0].v61) a[0]._v61q = (a[2] && (a[2].src || a[2].kind)) || "?"; /* Prüfhilfe: letzte Trefferquelle markierter Gegner */
      return weiter(a);
    });
    Z.haken.aussen("dropGold", "v61spott", function (a, weiter) {
      if (typeof a[2] === "number" && liedHier("spott")) a[2] *= 1.5;
      return weiter(a);
    });
  }

  /* 3) Duergar-Patrouille */
  function patrouillePlaetze(o) {
    const lv = o.lv, out = [], tx0 = Math.floor(o.x / T), ty = Math.floor(o.y / T) - 1;
    for (const dx of [0, -3, 3, -5, 5, -7, 7, -2, 2, -9, 9, -11, 11, -4, 4]) {
      const tx = tx0 + dx; if (tx < 2 || tx > lv.W - 3) continue;
      if (out.some(q => Math.abs(q.x - (tx * T + 8)) < 2 * T)) continue;
      for (let dy = -3; dy <= 3; dy++) if (Z.standable(lv, tx, ty + dy, 2)) { out.push({ x: tx * T + 8, y: (ty + dy + 1) * T }); break; }
      if (out.length >= 3 + (tier() >= 3 ? 1 : 0)) break;
    }
    return out;
  }
  function duergarTick(o, dt) {
    if (o.st === "warte") {
      if (spieler().some(P => Math.abs(P.x + P.w / 2 - o.x) < 230 && Math.abs(P.y + P.h - o.y) < 90)) {
        o.pl = patrouillePlaetze(o); if (!o.pl.length) { o.st = "weg"; sync(o); return; }
        o.st = "warn"; o.t = 0; sync(o); play("horn", { vol: 0.5, rate: 0.8 }); play("roar", { vol: 0.25, rate: 0.6 });
        if (FX.addShake) FX.addShake(2);
        say("⚠ <b>" + esc(L(NAME.duergar)) + "</b><br><small>" + esc(L(["Schwere Stiefel, Fackelschein – sie haben dich gehört.", "Heavy boots, torchlight – they heard you."])) + "</small>", 2600, "gefahr");
      }
    } else if (o.st === "warn") {
      if (o.t >= 1.8) {
        const ids = ["duergar", "duergarArmbrust"].filter(id => Z.ENEMIES && Z.ENEMIES[id]);
        const pool = ids.length ? ids : [...new Set(Z.enemies.filter(e => !e.dead && e.def && !e.def.boss && Z.ENEMIES[e.id]).map(e => e.id))];
        o.mine = [];
        o.pl.forEach((q, i) => {
          const id = pool.length > 1 && i === o.pl.length - 1 ? pool[1] : pool[0] || "goblin";
          const e = Z.spawnEnemy(id, q.x, q.y, { tier: tier() }); if (!e) return;
          e.aware = true; e.v61 = "duergar"; e.spawnT = 0.3; o.mine.push(e); markT = -1;
          FX.burst(q.x, q.y - 10, 10, { col: ["#5a4a40", "#c8643a"], sp: 70, life: 0.5, size: 2.4, kind: "smoke" });
        });
        o.st = o.mine.length ? "kampf" : "weg"; o.t = 0; sync(o);
      }
    } else if (o.st === "kampf") {
      if (o.mine.every(e => e.dead)) {
        o.st = "frei"; sync(o);
        const x = o.x;
        Z.dropItem(x, o.y - 12, { chest: true }); Z.dropGold(x, o.y - 8, Math.round(70 * goldMul()));
        play("chest", { vol: 0.6 }); play("coin", { vol: 0.5 });
        FX.burst(x, o.y - 12, 18, { col: ["#ffd27a", "#c8643a"], sp: 100, up: 60, life: 0.7, size: 2, kind: "spark", add: true });
        say("⚒ " + esc(L(["Die Patrouille ist zerschlagen. Ihre Kriegskasse gehört dir.", "The patrol is broken. Its war chest is yours."])), 3000);
        erlebt("duergar");
      } else if (o.lv !== Z.level) o.st = "weg";
    }
  }

  /* 4) Drow-Späher */
  function spaeherTick(o, dt) {
    if (o.st === "warte") {
      if (spieler().some(P => Math.abs(P.x + P.w / 2 - o.x) < 200 && Math.abs(P.y + P.h - o.y) < 80)) {
        const id = Z.ENEMIES && Z.ENEMIES.drowSchuetze ? "drowSchuetze" : Z.ENEMIES && Z.ENEMIES.drowWache ? "drowWache" : "goblin";
        const e = Z.spawnEnemy(id, o.x, o.y, { tier: tier() }); if (!e) { o.st = "weg"; sync(o); return; }
        e.v61 = "spaeher"; e.noLoot = true; e.hpMax = e.hp = Math.round(e.hpMax * 0.9); e.def = Object.assign({}, e.def, { spd: Math.max(120, (e.def.spd || 60) * 1.6), atks: [] });
        e.aware = true; e.spawnT = 0; o.e = e; markT = -1; o.st = "flucht"; o.t = 0; o.left = 20; sync(o);
        play("shadow", { vol: 0.5 }); FX.text(o.x, o.y - 30, L(["Ein Späher!", "A scout!"]), "#e05a3a", true);
        say("◉ <b>" + esc(L(NAME.spaeher)) + "</b><br><small>" + esc(L(["Er rennt zu seiner Matrone. Hol ihn ein – 20 Sekunden.", "He's running to report. Catch him – 20 seconds."])) + "</small>", 2800, "gefahr");
      }
    } else if (o.st === "flucht") {
      const e = o.e; if (!e) { o.st = "weg"; sync(o); return; }
      if (e.dead && !spieler().some(Q => Math.abs(Q.x - e.x) < 320 && Math.abs(Q.y - e.y) < 200)) { /* fern von allen gestorben (Abgrund o. Ä.): zählt als entkommen */
        o.st = "weg"; sync(o); erlebt("spaeher");
        say(esc(L(["Der Späher ist in der Tiefe verschwunden.", "The scout vanished into the deep."])), 2600); return;
      }
      if (e.dead) {
        o.st = "frei"; sync(o);
        Z.dropItem(e.x + e.w / 2, e.y, { elite: true }); Z.dropShards(e.x + e.w / 2, e.y, 25);
        play("holy", { vol: 0.4, rate: 1.1 });
        say("✦ " + esc(L(["Der Späher meldet nichts mehr. In seinem Beutel: etwas Feines.", "The scout reports nothing anymore. In his pouch: something fine."])), 3000);
        erlebt("spaeher"); return;
      }
      e.aware = true; if (!e.st || typeof e.st !== "object") e.st = {}; e.st.fear = 1; e.cd = 9;
      /* Sackgasse: steckt er fest und ist ein Spieler nah, huscht er (Rauch, 0,35 s Vorzeichen) ein Stück weiter weg */
      if (Math.abs(e.x - (o.lx == null ? e.x + 1 : o.lx)) < 0.3) o.stuck = (o.stuck || 0) + dt; else o.stuck = 0;
      o.lx = e.x;
      const P = Z.player, nah = spieler().some(Q => Math.abs(Q.x - e.x) < 160 && Math.abs(Q.y - e.y) < 70);
      if (o.stuck > 0.5 && nah && !(o.husch > 0)) { o.husch = 0.35; FX.burst(e.x + e.w / 2, e.y + e.h / 2, 8, { col: ["#2a1a2e", "#6a3a7a"], sp: 50, life: 0.4, size: 2.4, kind: "smoke" }); }
      if (o.husch > 0) {
        o.husch -= dt;
        if (o.husch <= 0) {
          const lv = o.lv, tx0 = Math.floor((e.x + e.w / 2) / T), ty0 = Math.floor((e.y + e.h - 1) / T), away = P && P.x > e.x ? -1 : 1;
          let ziel = null;
          for (const dir of [away, -away]) { for (let d = 12; d >= 6 && !ziel; d--) for (let dy = -3; dy <= 3 && !ziel; dy++) { const tx = tx0 + dir * d, ty = ty0 + dy; if (tx > 2 && tx < lv.W - 3 && Z.standable(lv, tx, ty, 2) && (!lv.reach || lv.reach[ty * lv.W + tx]) && !spieler().some(Q => Math.abs(Q.x - tx * T) < 70)) ziel = { x: tx * T + 8 - e.w / 2, y: (ty + 1) * T - e.h }; } if (ziel) break; }
          if (ziel) { e.x = ziel.x; e.y = ziel.y; e.vx = e.vy = 0; o.stuck = 0; FX.burst(e.x + e.w / 2, e.y + e.h / 2, 12, { col: ["#2a1a2e", "#6a3a7a"], sp: 70, life: 0.5, size: 2.6, kind: "smoke" }); play("shadow", { vol: 0.4 }); }
          else o.stuck = -1.5;
        }
      }
      o.left -= dt;
      if (Math.ceil(o.left) !== Math.ceil(o.left + dt) && o.left > 0 && o.left <= 5) FX.text(e.x + e.w / 2, e.y - 12, Math.ceil(o.left) + " s", "#e05a3a");
      if (o.left <= 0 || o.lv !== Z.level) {
        FX.burst(e.x + e.w / 2, e.y + e.h / 2, 16, { col: ["#2a1a2e", "#6a3a7a"], sp: 80, life: 0.5, size: 3, kind: "smoke" });
        e.dead = true; e.deadT = 9; o.st = "weg"; sync(o);
        say(esc(L(["Der Späher ist entkommen. Irgendwo in Menzoberranzan wird jetzt dein Name notiert.", "The scout escaped. Somewhere in Menzoberranzan, your name is being written down."])), 3000, "gefahr");
        erlebt("spaeher");
      }
    }
  }

  /* 5) Buppidos Gabe */
  function gabeFenster() {
    Z.ui.open("<h2>" + esc(L(["Buppidos Götzenbild", "Buppido's Idol"])) + "</h2><p><i>" +
      esc(L(["Ein Derro-Götze mit zu vielen Zähnen. In seinen Händen liegt etwas, das glänzt. Hinter ihm: ein Schatten, der atmet.", "A derro idol with too many teeth. Something gleams in its hands. Behind it: a shadow that breathes."])) + "</i></p>" +
      '<div class="wahlen"><button class="wahl" data-act="v61gabe_ja"><b>' + esc(L(["Annehmen", "Accept"])) + "</b><small>" +
      esc(L(["Elite-Beute sofort – doch Buppidos Jäger kommt dich holen.", "Elite loot at once – but Buppido's Hunter comes for you."])) + '</small></button><button class="wahl" data-act="v61gabe_nein"><b>' +
      esc(L(["Ablehnen", "Refuse"])) + "</b><small>" + esc(L(["Manche Geschenke beißen.", "Some gifts bite."])) + "</small></button></div>", { cls: "breit" });
  }
  function gabe(ja) {
    const o = ev(); if (!o || o.k !== "buppido" || o.st !== "warte") return false;
    if (!ja) { o.st = "weg"; sync(o); say(esc(L(["Das Grinsen des Götzen wird – unmöglich – noch breiter.", "The idol's grin grows – impossibly – even wider."])), 2600); erlebt("buppido"); return true; }
    Z.dropItem(o.x, o.y - 14, { elite: true }); play("dark", { vol: 0.6 }); play("coin", { vol: 0.4 });
    const P = Z.player, side = P && P.x + P.w / 2 < o.x ? -1 : 1;
    o.jx = o.x + side * 46; o.st = "ruf"; o.t = 0; sync(o);
    say("☠ " + esc(L(["Hinter dir knackt etwas. Buppidos Jäger.", "Something cracks behind you. Buppido's Hunter."])), 2600, "gefahr");
    return true;
  }
  function buppidoTick(o) {
    if (o.st === "ruf" && o.t >= 2.5) {
      const ids = [...new Set(Z.enemies.filter(e => !e.dead && e.def && !e.def.boss && !e.def.fly && Z.ENEMIES[e.id] && e.def.ai !== "turret").map(e => e.id))];
      const id = ids.length ? ids[(Math.random() * ids.length) | 0] : "soeldner";
      const tx = Math.floor(o.jx / T), ty = Math.floor(o.y / T) - 1, x = Z.standable(o.lv, tx, ty, 2) ? o.jx : o.x;
      const e = Z.spawnEnemy(id, x, o.y, { tier: tier(), elite: true });
      if (e) { markT = -1; e.v61 = "buppido"; e.hpMax = e.hp = Math.round(e.hpMax * 1.6); e.aware = true; e.spawnT = 0.2; o.e = e; }
      FX.burst(x, o.y - 12, 20, { col: ["#3a1a1a", "#c03a3a", "#e8c890"], sp: 110, life: 0.6, size: 3, kind: "smoke" });
      play("roar", { vol: 0.4, rate: 0.9 }); o.st = e ? "kampf" : "frei"; o.t = 0; sync(o);
    } else if (o.st === "kampf") {
      if (!o.e || o.e.dead) { o.st = "frei"; sync(o); if (o.e) Z.dropShards(o.e.x + o.e.w / 2, o.e.y, 30); say(esc(L(["Der Jäger fällt. Buppido wird sich einen neuen schnitzen.", "The Hunter falls. Buppido will carve himself a new one."])), 2800); erlebt("buppido"); }
      else if (o.lv !== Z.level) o.st = "frei";
    }
  }

  /* ---------- Takt (Gastgeber/Einzelspiel) ---------- */
  function takt(dt) {
    const o = ev(); if (!o || gast() || !(dt > 0)) return;
    o.t += dt;
    const frei = !(Z.ui && (Z.ui.modalOpen || Z.ui.choiceActive));
    const use = inp.pressed && inp.pressed.use && !Z.interactTarget && frei;
    const P = Z.player;
    if (o.st === "warte" && use && P && near(o, 26)) {
      if (o.k === "rex") { inp.consume && inp.consume("use"); rexStart(o); return; }
      if (o.k === "lied") { inp.consume && inp.consume("use"); liedFenster(); return; }
      if (o.k === "buppido") { inp.consume && inp.consume("use"); gabeFenster(); return; }
    }
    if (o.k === "rex" && o.st === "grab") rexTick(o, dt);
    else if (o.k === "duergar") duergarTick(o, dt);
    else if (o.k === "spaeher") spaeherTick(o, dt);
    else if (o.k === "buppido") buppidoTick(o);
  }
  if (Z.haken) Z.haken.nach("updateEnemies", "v61takt", (r, a) => safe("takt", () => takt(a[0])));
  /* W68 Koop: Spieler 2 am selben Gerät darf Rex, Barradins Lied und Buppidos Gabe auslösen (koop68.js hängt das an
     Z.begegnung.p2Use an, wie bei den W38-Begegnungen). Online bleibt es beim Alten: Netz-Spieler 2 löst nichts aus. */
  function p2Use(P) {
    const o = ev(), k = K();
    if (!o || o.st !== "warte" || gast() || !P || !k || P !== k.p2 || !k.src || k.src.kind === "net") return false;
    if (Z.online && Z.online.S && (Z.online.S.role || Z.online.S.playing)) return false;
    if ((Z.ui && (Z.ui.modalOpen || Z.ui.choiceActive)) || !near(o, 26, P)) return false;
    if (o.k === "rex") { rexStart(o); return true; }
    if (o.k === "lied") { liedFenster(); return true; }
    if (o.k === "buppido") { gabeFenster(); return true; }
    return false;
  }

  /* ---------- Zeichnen ---------- */
  /* W61 Leistung: Schilder einmal in ein kleines Bild (3-fach aufgelöst) zeichnen und danach nur noch kopieren */
  const SCHILDBILD = new Map(), SB_K = 3;
  function schildBild(txt, px, col, bg, hoch) {
    const key = txt + "|" + px + "|" + col;
    let b = SCHILDBILD.get(key); if (b) return b;
    if (SCHILDBILD.size > 48) SCHILDBILD.clear();
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), font = "700 " + px * SB_K + "px 'Alegreya Sans',sans-serif";
    g.font = font; const w = Math.ceil(g.measureText(txt).width / SB_K) + (px > 6 ? 8 : 6);
    cv.width = w * SB_K; cv.height = hoch * SB_K;
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    g.font = font; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = col;
    g.fillText(txt, cv.width / 2, (hoch - (px > 6 ? 3 : 2)) * SB_K);
    b = { cv, w, h: hoch };
    /* erst nach geladener Schrift endgültig merken (sonst bliebe ein Bild in Ersatzschrift) */
    if (!document.fonts || document.fonts.status === "loaded") SCHILDBILD.set(key, b);
    return b;
  }
  function schild(c, o, txt) {
    if (o.st !== "warte" || !spieler().some(Pq => near(o, 64, Pq))) return;
    const k = inp.label ? inp.label("use") : ""; const s = (k ? "[" + k + "] " : "") + txt;
    const b = schildBild(s, 7, "#ffd27a", "rgba(20,8,10,.78)", 10), y0 = o.y - 40;
    c.drawImage(b.cv, o.x - b.w / 2, y0 - 7, b.w, b.h);
  }
  function drawRexHier(c, o, t) {
    const grab = o.st === "grab";
    if (Z.drawRex) Z.drawRex(c, o.x - 4, o.y, 1, t, grab ? 0.6 + 0.4 * Math.sin(t * 20) : 0, false);
    /* Erdhaufen */
    ell(c, o.x + 10, o.y - 1, 6 + (o.st === "fertig" ? 0 : 2), 2.4, "#4a3a2c"); ell(c, o.x + 9, o.y - 2, 4, 1.4, "#6a5440");
    if (o.st === "warte") { const b = Math.sin(t * 6) > 0.6; if (b) { c.save(); c.font = "700 7px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.fillStyle = "#e8c890"; c.fillText("!", o.x - 4, o.y - 20); c.restore(); } }
  }
  function drawLied(c, o, t) {
    if (Z.drawNPC) Z.drawNPC(c, "B", o.x, o.y, t, 1);
    if (o.st === "singt" || o.st === "warte") {
      const n = o.st === "singt" ? 3 : 1;
      c.save(); c.font = "700 8px serif"; c.textAlign = "center";
      for (let i = 0; i < n; i++) { const ph = (t * 0.6 + i / n) % 1; c.globalAlpha = (1 - ph) * 0.9; c.fillStyle = o.lied === "wiege" ? "#c8f070" : o.lied === "spott" ? "#ffd27a" : "#ff8a5a"; c.fillText(i % 2 ? "♫" : "♪", o.x + 8 + Math.sin(ph * 6 + i) * 6, o.y - 24 - ph * 22); }
      c.restore();
    }
  }
  function drawGoetze(c, o, t) {
    c.save(); c.translate(o.x, o.y);
    c.save(); c.globalAlpha *= 0.3; ell(c, 0, 0.5, 10, 1.6, "#000"); c.restore();
    poly(c, [-9, 0, 9, 0, 7, -5, -7, -5], "#4a3a30"); /* Sockel */
    poly(c, [-6, -5, 6, -5, 5, -20, -5, -20], "#6a5a48"); poly(c, [1, -5, 6, -5, 5, -20, 1, -20], "#5a4a3a");
    circ(c, 0, -25, 7, "#7a6a54"); circ(c, -2.4, -27, 1.4, o.st === "weg" ? "#3a2a2a" : "#e05a3a"); circ(c, 2.4, -27, 1.4, o.st === "weg" ? "#3a2a2a" : "#e05a3a");
    c.strokeStyle = "#2a1a14"; c.lineWidth = 1; c.beginPath(); c.arc(0, -24, 4.4, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    for (let i = -3; i <= 3; i++) limb(c, i * 1.1, -21.6, i * 1.1, -20.4, 0.5, "#e8dcc8"); /* Zähne */
    if (o.st === "warte") { const p = 0.5 + 0.5 * Math.sin(t * 3); circ(c, 0, -11, 2.6, "#ffd27a"); if (!lo()) glow(c, 0, -11, 8 + p * 4, "rgba(255,200,110," + (0.3 + 0.2 * p).toFixed(2) + ")"); }
    c.restore();
    if (o.st === "ruf" && o.jx != null) { /* Vorwarnung: Runenring, wo der Jäger erscheint */
      const k = Math.min(1, (o.t || 0) / 2.5); c.save(); c.strokeStyle = "rgba(224,90,58," + (0.4 + 0.5 * k).toFixed(2) + ")"; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(o.jx, o.y - 1, 14 + 6 * Math.sin(t * 8), 3.5, 0, 0, TAU); c.stroke(); c.restore();
    }
  }
  function drawWarn(c, o, t) {
    if (o.st !== "warn" || !o.pl) return;
    const b = 0.5 + 0.5 * Math.sin(t * 14);
    for (const q of o.pl) {
      c.save(); c.strokeStyle = "rgba(224,90,58," + (0.5 + 0.4 * b).toFixed(2) + ")"; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(q.x, q.y - 1, 10, 2.6, 0, 0, TAU); c.stroke();
      c.fillStyle = "rgba(224,90,58," + (0.6 + 0.4 * b).toFixed(2) + ")"; c.font = "700 9px 'Alegreya Sans',sans-serif"; c.textAlign = "center"; c.fillText("!", q.x, q.y - 8); c.restore();
      if (Z.addLight && !lo()) Z.addLight(q.x, q.y - 10, 40, "#e0703a", 0.35);
    }
  }
  const NSCHILD = { duergar: ["Duergar-Patrouille", "Duergar Patrol"], spaeher: ["Drow-Späher", "Drow Scout"], buppido: ["Buppidos Jäger", "Buppido's Hunter"] };
  /* W61 Leistung (W60-Profil: 2,6–3,8 % Eigenzeit in draw, auch ohne Begegnung): markierte Gegner nur alle 0,4 s suchen,
     ohne Begegnung im Bild und ohne markierte Gegner sofort zurück; Kamera-Prüfung vor jedem Zeichnen; Schilder als Bildchen. */
  let markiert = [], markLv = null, markT = -1;
  function markSuchen(lv) {
    const jetzt = performance.now();
    if (lv === markLv && jetzt - markT < 400) return markiert;
    markLv = lv; markT = jetzt; markiert = [];
    const es = Z.enemies; for (let i = 0; i < es.length; i++) { const e = es[i]; if (e && !e.dead && e.v61 && NSCHILD[e.v61]) markiert.push(e); }
    return markiert;
  }
  function imBild(cam, x, y, rx, ry) { return !cam || (x > cam.x - rx && x < cam.x + cam.w + rx && y > cam.y - ry && y < cam.y + (cam.h || 9999) + ry); }
  function draw(c) {
    const lv = Z.level; if (!lv) return;
    const o = parse(lv), cam = Z.cam;
    const mk = markSuchen(lv);
    const zeigO = !!(o && o.st !== "weg" && o.st !== "frei" && o.st !== "fertig" ? imBild(cam, o.x, o.y, 120, 120) : o && (o.k === "rex" || o.k === "lied" || o.k === "buppido") && o.st !== "weg" && imBild(cam, o.x, o.y, 60, 80));
    if (!zeigO && !mk.length) return;
    const t = (Z.gfx && Z.gfx.time) || 0;
    if (zeigO) {
      if (o.k === "rex") { drawRexHier(c, o, t); schild(c, o, L(["Rex rufen", "Call Rex"])); }
      else if (o.k === "lied") { drawLied(c, o, t); schild(c, o, L(["Lied wünschen", "Request a song"])); }
      else if (o.k === "buppido") { drawGoetze(c, o, t); schild(c, o, L(["Gabe ansehen", "Inspect gift"])); }
      else if (o.k === "duergar") drawWarn(c, o, t);
      if (Z.addLight && !lo() && (o.k === "lied" || o.k === "buppido")) Z.addLight(o.x, o.y - 16, 54, o.k === "lied" ? "#ffcf8a" : "#e0703a", 0.3);
    }
    /* Namensschilder markierter Gegner (auch beim Gast über die Gegnerfelder) */
    let gruppe = false; /* Patrouille: ein Schild für die ganze Gruppe */
    for (let i = 0; i < mk.length; i++) {
      const e = mk[i]; if (e.dead) continue;
      if (e.v61 === "duergar") { if (gruppe) continue; gruppe = true; }
      if (!imBild(cam, e.x, e.y, 40, 60)) continue;
      const b = schildBild(L(NSCHILD[e.v61]), 6, e.v61 === "buppido" ? "#e05a3a" : e.v61 === "spaeher" ? "#c890ff" : "#e8a060", "rgba(20,8,10,.7)", 8);
      const x = e.x + e.w / 2, y = e.y - (e.elite ? 32 : 14);
      c.drawImage(b.cv, x - b.w / 2, y - 6, b.w, b.h);
    }
  }
  if (Z.haken) Z.haken.nach("drawProjs", "v61bild", function (r, a) { try { draw(a[0]); } catch (e) { if (!errN.bild) { errN.bild = 1; console.error("W61 Vielfalt", "bild", e); } } });

  /* ---------- Pausenmenü: Omen des Laufs, Lied im Gebiet, Sammelstand ---------- */
  function pauseWire() {
    if (!Z.ui || typeof Z.ui.pause !== "function") return setTimeout(pauseWire, 150);
    if (Z.ui.pause._v61) return;
    const p0 = Z.ui.pause;
    Z.ui.pause = function () {
      const r = p0.apply(this, arguments);
      safe("pause", () => {
        const box = document.querySelector("#modal .knoepfe.senk") || document.querySelector("#modal .knoepfe");
        if (!box || document.querySelector("#modal .v61-pause") || !Z.run) return;
        const om = Z.run.v61omen, o = parse(Z.level), lied = o && o.k === "lied" && o.lied && LIEDER[o.lied];
        if (!om && !lied) return;
        let s = "";
        if (om && OMEN[om]) s += "<b>☾ " + esc(L(OMEN[om].n)) + "</b> – " + esc(L(NAME[om])) + " " + esc(L(["kommt in diesem Lauf öfter.", "appears more often this run."]));
        if (lied) s += (s ? "<br>" : "") + "<b>♪ " + esc(L(LIEDER[o.lied].n)) + "</b> – " + esc(L(LIEDER[o.lied].d));
        const n = ARTEN.filter(k => M().seen[k]).length;
        s += "<br><small>" + esc(L(["Begegnungen der Tiefe erlebt: ", "Encounters of the deep seen: "])) + n + "/" + ARTEN.length + "</small>";
        const p = document.createElement("p"); p.className = "w38-pause v61-pause"; p.innerHTML = s; box.parentNode.insertBefore(p, box);
      });
      return r;
    };
    Z.ui.pause._v61 = true;
    for (const k in p0) if (!(k in Z.ui.pause)) Z.ui.pause[k] = p0[k]; /* Merker älterer Hüllen (z. B. _w38) behalten */
  }
  if (document.readyState === "complete") setTimeout(pauseWire, 0); else window.addEventListener("load", () => setTimeout(pauseWire, 50));

  /* ---------- Erfolg ---------- */
  if (Array.isArray(Z.ACH) && !Z.ACH.some(a => a.id === "v61tiefe")) {
    Z.ACH.push({ id: "v61tiefe", n: ["Kenner der Tiefe", "Deep Lore"], d: ["Alle fünf Begegnungen der Kampagne erleben: Rex, Barradins Lied, Duergar, Drow-Späher, Buppido.", "Experience all five campaign encounters: Rex, Barradin's song, duergar, drow scout, Buppido."],
      ok: () => ARTEN.every(k => !!M().seen[k]), r: { cape: "karte" } });
  }

  /* ---------- Prüfhilfe ---------- */
  Z.vielfalt61 = {
    ARTEN, NAME, OMEN,
    force: k => { const lv = Z.level; if (!lv) return null; lv._v61 = null; lv.v61Done = false; if (Z.run && Z.run.v61ids) delete Z.run.v61ids[lv.id]; setup(lv, k); const o = ev(); return o && { k: o.k, x: o.x, y: o.y, st: o.st }; },
    omen: k => { Z.v61omenErzwingen = k; },
    state: () => { const o = ev(); return { ev: o && { k: o.k, st: o.st, x: o.x, y: o.y, lied: o.lied || "" }, lv: Z.level && Z.level.v61, omen: Z.run && Z.run.v61omen, meta: M() }; },
    lied: liedWahl, gabe,
    p2Use /* W68 Koop */
  };
})();
