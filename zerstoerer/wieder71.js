/* Glut und Asche · W71 Wiederspielwert: Glutschwüre, Glutwert je Held und „Nächstes Ziel“ (wieder71.js)
   Bestand geprüft: Härte I–V (haerte.js, eine Leiter für alle), Pakte (abenteuer.js, acht Schalter, je +30 % Splitter),
   Tagesprüfung (abwechslung.js), Tiefe (tiefe.js), Bossrausch, Zielbuch (ziele.js), Lauf-Rückblick (rueckblick.js).
   Was fehlte: ein fein stufbares, selbst gewähltes Wagnis mit EINER Zahl, die man je Held überbieten will – und am Laufende
   ein klarer Satz „das ist als Nächstes dran“, der sofort wieder losschickt.
   1) GLUTSCHWÜRE (nach dem ersten Ende, im Fenster „Die Feste betreten“ unter den Pakten): vier stapelbare Schwüre mit Rang 0–3:
        · Kargheit    – Heilung −20 % je Rang                                   (1 Glut je Rang)
        · Glutzorn    – Gegner treffen +10 % härter je Rang                     (1 Glut je Rang)
        · Zähe Brut   – Gegner (ohne Bosse) +12 % Leben je Rang                 (1 Glut je Rang)
        · Bossgrimm   – Bosse +20/40/60 % Leben, ab Rang 2 +15/25 % Schaden,
                        Rang 3: bei halbem Leben rufen sie zwei Diener          (2 Glut je Rang)
      GLUTWERT = Schwüre + 2 je Pakt + 2 je Härtegrad. Bestwert je Held (Ezekiel, Friedrich, Barradin, Echo) zählt nur mit
      einem Ende (Sieg). Jeder Punkt über dem bisherigen Bestwert des Helden: +15 ◆ ins Lager. Fünf Erfolge (Umhänge, Titel).
   2) LAUF-RÜCKBLICK: Abschnitt „Glut“ (Glutwert, Bestwerte der vier Helden, neuer Bestwert) und „Nächstes Ziel“
      (nächste Glutwert-Stufe des Helden, „Glut der Vier“ oder die nächste Härte), Knopf „Gleich wieder los“: zurück ins Lager und sofort das
      Startfenster.
   Nicht in Tagesprüfung, Bossrausch, als Online-Gast; Barmherzigkeit setzt keinen Bestwert. Speicher: nur neu Z.meta.w71
   (alte Spielstände verlieren nichts). Schalter: Komfort → „Glutschwüre & Nächstes Ziel“ (Z.settings.w71) und Z.w71.an.
   Kein Blau. Prüfhilfe: Z.w71.{meta, glut, rang, werten, ziel, frei, SCHWUR}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.w71 || !Z.haken) return;
  const L = v => Z.L(v), A = Z.audio;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const M = () => Z.meta || {};
  const W = (Z.w71 = { an: true, stat: { heil: 0, spawn: 0, diener: 0, wert: 0 } });
  const gast = () => { const s = Z.online && Z.online.S; return !!(s && s.role === "guest" && s.playing); };
  const rausch = () => !!(Z.run && Z.run.w21rausch) || !!(Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv());
  const aus = () => !W.an || !!(Z.settings && Z.settings.w71 === false);
  const HELD = { Z: ["Ezekiel", "Ezekiel"], G: ["Friedrich", "Friedrich"], B: ["Barradin", "Barradin"], E: ["Echo", "Echo"] };
  const PAKT_P = 2, HAERTE_P = 2, LOHN = 15;
  const pc = (x, de) => (de ? String(x).replace(".", ",") : String(x)) + (de ? " %" : "%");

  const SCHWUR = {
    karg: { n: ["Kargheit", "Scarcity"], ico: "♥", pkt: 1, max: 3,
      d: r => { const v = 20 * r; return [`Heilung −${pc(v, 1)}`, `Healing −${pc(v)}`]; } },
    zorn: { n: ["Glutzorn", "Ember Wrath"], ico: "✹", pkt: 1, max: 3,
      d: r => { const v = 10 * r; return [`Gegner treffen +${pc(v, 1)} härter`, `Enemies hit +${pc(v)} harder`]; } },
    brut: { n: ["Zähe Brut", "Tough Brood"], ico: "❖", pkt: 1, max: 3,
      d: r => { const v = 12 * r; return [`Gegner +${pc(v, 1)} Leben`, `Enemies +${pc(v)} health`]; } },
    grimm: { n: ["Bossgrimm", "Boss Fury"], ico: "☠", pkt: 2, max: 3,
      d: r => {
        const hp = 20 * r, dm = [0, 0, 15, 25][r];
        return [`Bosse +${pc(hp, 1)} Leben` + (dm ? `, +${pc(dm, 1)} Schaden` : "") + (r >= 3 ? ", rufen bei halbem Leben zwei Diener" : ""),
          `Bosses +${pc(hp)} health` + (dm ? `, +${pc(dm)} damage` : "") + (r >= 3 ? ", call two minions at half health" : "")];
      } }
  };
  const IDS = Object.keys(SCHWUR);
  const STUFEN = [1, 8, 16, 24];

  /* ---------- Speicher (nur neues Feld Z.meta.w71) ---------- */
  function MW() {
    const m = M(); let w = m.w71;
    if (!w || typeof w !== "object" || Array.isArray(w)) w = m.w71 = {};
    if (!w.sel || typeof w.sel !== "object" || Array.isArray(w.sel)) w.sel = {};
    for (const k of IDS) w.sel[k] = Math.max(0, Math.min(SCHWUR[k].max, w.sel[k] | 0));
    if (!w.held || typeof w.held !== "object" || Array.isArray(w.held)) w.held = {};
    for (const h in HELD) { const x = w.held[h]; w.held[h] = x && typeof x === "object" ? { best: Math.max(0, x.best | 0), siege: Math.max(0, x.siege | 0), versuch: Math.max(0, x.versuch | 0) } : { best: 0, siege: 0, versuch: 0 }; }
    w.laeufe = Math.max(0, w.laeufe | 0); w.splitter = Math.max(0, w.splitter | 0);
    return w;
  }
  function frei() { const e = M().endings || {}; return Object.keys(e).some(k => (e[k] | 0) > 0) || (M().wins | 0) > 0; }
  const bestOf = h => (MW().held[h] || { best: 0 }).best;
  function glut(schwur, pakte, haerte) {
    let s = 0; for (const k of IDS) s += ((schwur && schwur[k]) | 0) * SCHWUR[k].pkt;
    const p = (pakte | 0) * PAKT_P, h = (haerte | 0) * HAERTE_P;
    return { sum: s + p + h, s, p, h };
  }
  const laufGlut = run => glut(run.w71 ? run.w71.schwur : null, (run.pacts || []).length, Math.max(0, Math.min(5, run.skulls | 0)));
  function rang(id) {
    const run = Z.run;
    if (aus() || !run || !run.w71 || run.w38tag || gast() || rausch()) return 0;
    return (run.w71.schwur[id] | 0);
  }
  W.meta = MW; W.frei = frei; W.rang = rang; W.SCHWUR = SCHWUR;
  W.glut = () => (Z.run && Z.run.w71 ? laufGlut(Z.run).sum : glut(MW().sel, (M().pactSel || []).length, M().skullSel | 0).sum);

  /* ---------- Laufstart ---------- */
  Z.haken.nach("startRun", "w71start", function () {
    try {
      const run = Z.run; if (!run) return;
      run.w71 = null;
      if (aus() || !frei() || gast() || rausch() || run.w38tag) return;
      const w = MW(), schwur = {}; for (const k of IDS) schwur[k] = w.sel[k] | 0;
      const hero = HELD[run.hero] ? run.hero : "Z";
      run.w71 = { held: hero, schwur, done: false, neu: null };
      const g = laufGlut(run).sum;
      run.w71.glut = g;
      w.laeufe++; if (g > w.held[hero].versuch) w.held[hero].versuch = g;
      Z.saveMeta && Z.saveMeta();
      if (g > 0) setTimeout(() => {
        if (!Z.run || Z.run !== run || !Z.ui || !Z.ui.notify) return;
        Z.ui.notify('<b class="w71-n">🔥 ' + esc(L(["Glutwert ", "Heat "])) + g + "</b><br><small>" + esc(L(HELD[hero]) + " · " + L(["Bestwert ", "best "]) + bestOf(hero)) + "</small>", { prio: 2, art: "gefahr", dauer: 3200, key: "w71" });
      }, 1800);
    } catch (e) { console.error("W71", e); }
  });

  /* ---------- Wirkungen ---------- */
  Z.haken.aussen("healPlayer", "w71karg", function (a, weiter) {
    const r = rang("karg");
    if (r && typeof a[0] === "number" && a[0] > 0) { a[0] *= 1 - 0.2 * r; W.stat.heil++; }
    return weiter(a);
  });
  Z.haken.nach("spawnEnemy", "w71gegner", function (e) {
    try {
      if (!e || !e.def || e.w71) return;
      const zo = rang("zorn"), br = rang("brut"), gr = rang("grimm");
      if (!zo && !br && !gr) return;
      e.w71 = 1; W.stat.spawn++;
      let hpF = 1, dmF = 1 + 0.1 * zo;
      if (e.def.boss) { hpF *= 1 + 0.2 * gr; dmF *= 1 + [0, 0, 0.15, 0.25][gr]; }
      else hpF *= 1 + 0.12 * br;
      if (typeof e.dmgMul === "number") e.dmgMul *= dmF; else e.dmgMul = dmF;
      if (hpF !== 1 && e.hpMax > 0) { e.hpMax = Math.round(e.hpMax * hpF); e.hp = Math.round(e.hp * hpF); }
    } catch (x) { console.error("W71", x); }
  });
  /* Bossgrimm III: bei halbem Leben zwei Diener aus dem Gebiet */
  Z.haken.nach("hitEnemy", "w71grimm", function (n, a) {
    try {
      const e = a[0];
      if (!e || !e.def || !e.def.boss || e.dead || e.w71ruf || !(e.hp < e.hpMax * 0.5) || rang("grimm") < 3) return;
      e.w71ruf = 1;
      const lv = Z.level || {}, base = (Z.ARENAS && Z.ARENAS[lv.id] && Z.ARENAS[lv.id].base) || lv.base || lv.id;
      const fo = (Z.BIOMES && Z.BIOMES[base] && Z.BIOMES[base].foes) || (Z.BIOMES && Z.BIOMES.glut && Z.BIOMES.glut.foes) || {};
      const ids = Object.keys(fo).filter(id => Z.ENEMIES[id] && !Z.ENEMIES[id].boss);
      if (!ids.length) return;
      for (let i = 0; i < 2; i++) {
        const id = ids[Math.floor(Math.random() * ids.length)];
        const d = Z.spawnEnemy(id, e.x + e.w / 2 + (i ? 46 : -46), e.y + e.h, {});
        if (d) { d.aware = true; d.sleep = false; W.stat.diener++; }
      }
      if (Z.fx && Z.fx.text) Z.fx.text(e.x + e.w / 2, e.y - 14, L(["Bossgrimm!", "Boss Fury!"]), "#ff7a3a", true);
      if (A && A.play) A.play("gong", { vol: 0.4, rate: 1.3 });
    } catch (x) { console.error("W71", x); }
  });

  /* ---------- Wertung beim Ende ---------- */
  function werten(kind) {
    const run = Z.run; if (!run || !run.w71 || run.w71.done) return null;
    if (aus() || run.w38tag || rausch() || gast()) return null;
    run.w71.done = true; run.w71.ende = kind;
    if (kind !== "sieg" || run.gnade) return null;
    const w = MW(), h = run.w71.held, H = w.held[h], g = laufGlut(run).sum;
    run.w71.glut = g; H.siege++;
    const alt = H.best;
    if (g > alt) {
      H.best = g;
      const lohn = LOHN * (g - alt);
      M().shards = (M().shards | 0) + lohn; w.splitter += lohn;
      run.w71.neu = { alt, glut: g, lohn };
      W.stat.wert++;
      setTimeout(() => { if (Z.ui && Z.ui.notify) Z.ui.notify('<b class="w71-n">🔥 ' + esc(L(["Neuer Glut-Bestwert: ", "New heat record: "])) + g + "</b><br><small>" + esc(L(HELD[h])) + " · +" + lohn + " ◆</small>", { prio: 1, art: "sieg", dauer: 4200, key: "w71b" }); }, 900);
    }
    Z.saveMeta && Z.saveMeta();
    return run.w71.neu;
  }
  W.werten = werten;
  function wireEnde() {
    const ui = Z.ui; if (!ui || !ui.ending || !ui.deathScreen) return setTimeout(wireEnde, 60);
    if (ui.ending._w71) return;
    const e0 = ui.ending;
    ui.ending = function () { const r = e0.apply(this, arguments); try { werten("sieg"); } catch (x) { console.error("W71", x); } return r; };
    ui.ending._w71 = true;
    const d0 = ui.deathScreen;
    ui.deathScreen = function (o) { try { werten(o && o.abort ? "abbruch" : "tod"); } catch (x) { console.error("W71", x); } return d0.apply(this, arguments); };
  }
  wireEnde();

  /* ---------- Erfolge ---------- */
  const maxBest = () => { const w = MW(); let b = 0; for (const h in HELD) b = Math.max(b, w.held[h].best); return b; };
  const ERF = [
    { id: "w71_glut1", c: "bosse", n: ["Erster Glutschwur", "First Ember Oath"], d: ["Ein Ende mit Glutwert 1 oder mehr erreichen.", "Reach an ending with heat 1 or more."], ok: () => maxBest() >= 1, r: { cape: "glutschwur" }, motiv: "flamme", stufe: "silber" },
    { id: "w71_glut8", c: "bosse", n: ["Glühender Eid", "Glowing Vow"], d: ["Ein Ende mit Glutwert 8 erreichen.", "Reach an ending with heat 8."], ok: () => maxBest() >= 8, p: () => [Math.min(8, maxBest()), 8], r: { titel: ["der Eidgebundene", "the Oathbound"] }, motiv: "flamme", stufe: "gold" },
    { id: "w71_glut16", c: "bosse", n: ["Aschenherz", "Ashen Heart"], d: ["Ein Ende mit Glutwert 16 erreichen.", "Reach an ending with heat 16."], ok: () => maxBest() >= 16, p: () => [Math.min(16, maxBest()), 16], r: { cape: "aschenschwur" }, motiv: "flamme", stufe: "gold" },
    { id: "w71_glut24", c: "bosse", n: ["Weißglut", "White Heat"], d: ["Ein Ende mit Glutwert 24 erreichen.", "Reach an ending with heat 24."], ok: () => maxBest() >= 24, p: () => [Math.min(24, maxBest()), 24], r: { titel: ["der Weißglühende", "the White-Hot"] }, motiv: "krone", stufe: "blut", selten: true },
    { id: "w71_vier", c: "bosse", n: ["Glut der Vier", "Heat of the Four"], d: ["Mit allen vier Helden ein Ende auf Glutwert 4 erreichen.", "Reach an ending on heat 4 with all four heroes."], ok: () => Object.keys(HELD).every(h => MW().held[h].best >= 4), p: () => [Object.keys(HELD).filter(h => MW().held[h].best >= 4).length, 4], r: { cape: "viergluten" }, motiv: "stern", stufe: "gold" }
  ];
  const CAPE = { glutschwur: [["Glutschwur", "Ember Oath"], ["#d8461a", "#3a0e08"]], aschenschwur: [["Aschenschwur", "Ash Oath"], ["#6a3a2a", "#1a0a08"]], viergluten: [["Vier Gluten", "Four Embers"], ["#e0a040", "#5a1a0a"]] };
  if (Z.CAPES) for (const k in CAPE) if (!Z.CAPES[k]) Z.CAPES[k] = { n: CAPE[k][0], c: CAPE[k][1] };
  for (const a of ERF) { a.kat = a.c; a.siegel = { motiv: a.motiv, stufe: a.stufe, band: true }; }
  if (Z.ACH) for (const a of ERF) if (!Z.ACH.some(x => x.id === a.id)) Z.ACH.push(a);

  /* ---------- Nächstes Ziel ---------- */
  function ziel(hero) {
    const out = [];
    if (!frei()) { out.push(["⚑", L(["Erreiche ein Ende – dann öffnen sich die Glutschwüre: selbst gewählte Erschwernisse, Bestwert je Held, Splitter als Lohn.", "Reach an ending – then the Ember Oaths open: self-chosen hardships, a record per hero, shards as reward."])]); }
    else {
      const h = HELD[hero] ? hero : "Z", b = bestOf(h), ach = M().ach || {};
      const st = ERF.filter(a => a.p && !ach[a.id] && a.id !== "w71_vier").map(a => a.p()[1]).find(t => t > b);
      let t = L(["Siege mit ", "Win with "]) + L(HELD[h]) + L([" auf Glutwert ", " on heat "]) + (b + 1) + L([" – Bestwert ", " – record "]) + b + ", +" + LOHN + L([" ◆ je Punkt darüber", " ◆ per point above"]);
      if (st) { const a = ERF.find(x => x.p && x.p()[1] === st); t += L([" · bei ", " · at "]) + st + ": " + (a.r.cape ? L(["Umhang „", "cape “"]) + L(Z.CAPES[a.r.cape].n) + L(["“", "”"]) : L(["Titel „", "title “"]) + L(a.r.titel) + L(["“", "”"])); }
      out.push(["🔥", t]);
      const schwach = Object.keys(HELD).filter(x => MW().held[x].best < 4 && (M().heroes || {})[x]);
      if (!ach.w71_vier && schwach.length && schwach.length < 4 && schwach.indexOf(h) < 0) out.push(["✦", L(["Glut der Vier: noch ", "Heat of the Four: still "]) + schwach.map(x => L(HELD[x])).join(", ") + L([" auf Glutwert 4", " on heat 4"])]);
    }
    /* zweite Zeile: Härte (das Zielbuch steht schon als eigene Zeile im Rückblick) */
    if (out.length < 2 && frei()) {
      const sk = Math.max(0, Math.min(5, M().skulls | 0));
      if (sk >= 1 && sk < 5) out.push(["☠", L(["Gewinne auf Härte ", "Win on Hardness "]) + sk + L([" – dann öffnet sich Härte ", " – then Hardness "]) + (sk + 1) + L([" (jeder Grad +2 Glut)", " opens (each grade +2 heat)"])]);
    }
    return out.slice(0, 2);
  }
  W.ziel = h => ziel(h || (Z.run && Z.run.hero) || M().hero || "Z").map(x => x[1]);

  /* ---------- Fenster: Startfenster ergänzen, Rückblick ergänzen ---------- */
  const pips = (r, max) => { let s = ""; for (let i = 1; i <= max; i++) s += i <= r ? "●" : "○"; return s; };
  function schwurKnopf(k) {
    const S = SCHWUR[k], r = MW().sel[k];
    return '<button class="wahl w71-s' + (r ? " an" : "") + '" data-act="w71Rang" data-arg="' + k + '"><b>' + S.ico + " " + esc(L(S.n)) + ' <i class="w71-pips">' + pips(r, S.max) + "</i></b><small>" +
      esc(r ? L(S.d(r)) + " · +" + r * S.pkt + " " + L(["Glut", "heat"]) : L(["aus – antippen: ", "off – tap: "]) + L(S.d(1))) + "</small></button>";
  }
  function startTeil(html) {
    if (!frei()) return '<h3 class="w71-h">🔥 ' + esc(L(["Glutschwüre", "Ember Oaths"])) + '</h3><p class="hinweis w71-zu">🔒 ' + esc(L(["Nach dem ersten Ende: stapelbare Schwüre, ein Glutwert je Held und Splitter für jeden neuen Bestwert.", "After your first ending: stackable oaths, a heat score per hero and shards for every new record."])) + "</p>";
    const mh = /<button class="wahl an" data-act="abHero" data-arg="([A-Z])"/.exec(html);
    const hero = mh && HELD[mh[1]] ? mh[1] : (HELD[M().hero] ? M().hero : "Z");
    const np = (html.match(/<button class="wahl an" data-act="abPact"/g) || []).length;
    return '<h3 class="w71-h" data-held="' + hero + '" data-np="' + np + '">🔥 ' + esc(L(["Glutschwüre", "Ember Oaths"])) + ' <small class="hinweis">' + kopfTxt(hero, np) + "</small></h3>" +
      '<div class="wahlen w71-wahlen">' + IDS.map(schwurKnopf).join("") + "</div>";
  }
  function kopfTxt(hero, np) {
    const g = glut(MW().sel, np, M().skullSel | 0), b = bestOf(hero);
    return L(["Glutwert ", "Heat "]) + '<b class="w71-sum">' + g.sum + "</b> <span class=\"w71-teile\">(" + esc(L(["Schwüre ", "oaths "]) + g.s + " · " + L(["Pakte ", "pacts "]) + g.p + " · " + L(["Härte ", "hardness "]) + g.h) + ")</span> · " +
      esc(L(HELD[hero]) + ": " + L(["Bestwert ", "record "]) + b) + (g.sum > b ? ' <span class="w71-mehr">+' + (g.sum - b) * LOHN + " ◆ " + esc(L(["bei Sieg", "on victory"])) + "</span>" : "");
  }
  function rbTeil(run) {
    const w = MW(), r = run.w71, hero = r ? r.held : (HELD[run.hero] ? run.hero : "Z");
    let h = '<div class="w71-rb">';
    if (r && frei()) {
      const g = laufGlut(run);
      h += '<div class="w71-kopf"><b>🔥 ' + esc(L(["Glutwert ", "Heat "])) + g.sum + "</b><small>" + esc(L(["Schwüre ", "oaths "]) + g.s + " · " + L(["Pakte ", "pacts "]) + g.p + " · " + L(["Härte ", "hardness "]) + g.h) + "</small>" +
        (r.neu ? '<em class="w71-neu">✦ ' + esc(L(["Neuer Bestwert für ", "New record for "]) + L(HELD[hero]) + "! " + r.neu.alt + " → " + r.neu.glut) + " · +" + r.neu.lohn + " ◆</em>" : r.ende === "sieg" && run.gnade ? '<em class="w71-alt">' + esc(L(["Barmherzigkeit: kein Bestwert", "Mercy: no record"])) + "</em>" : "") + "</div>";
      h += '<div class="w71-helden">' + Object.keys(HELD).map(x => '<span class="w71-held' + (x === hero ? " an" : "") + '"><i>' + esc(L(HELD[x])) + "</i><b>" + w.held[x].best + "</b></span>").join("") + "</div>";
    }
    const z = ziel(hero);
    if (z.length) h += '<div class="w71-ziel"><span>' + esc(L(["Nächstes Ziel", "Next goal"])) + "</span>" + z.map(x => "<p><i>" + x[0] + "</i> " + esc(x[1]) + "</p>").join("") + "</div>";
    return h + "</div>";
  }
  W.rbHTML = () => (Z.run ? rbTeil(Z.run) : "");

  function gleichLos() {
    let n = 0;
    const tick = () => {
      if (++n > 80) return;
      const ok = Z.level && Z.level.hub && Z.ui && !Z.ui.modalOpen && Z.ui.startRunConfirm;
      if (ok) { try { Z.ui.startRunConfirm(); } catch (e) { console.error("W71", e); } return; }
      setTimeout(tick, 100);
    };
    setTimeout(tick, 150);
  }
  W.gleichLos = gleichLos;

  function wireOpen() {
    const ui = Z.ui; if (!ui || !ui.open || !ui.actions || !ui.close) return setTimeout(wireOpen, 60);
    if (ui.open._w71) return;
    const o0 = ui.open;
    ui.open = function (html, opts) {
      try {
        if (!aus() && typeof html === "string") {
          const cls = opts && typeof opts.cls === "string" ? opts.cls : "";
          if (html.indexOf('data-act="abGo"') >= 0 && html.indexOf("w71-h") < 0) {
            const i = html.lastIndexOf('<div class="knoepfe">');
            if (i > 0) { const j = html.lastIndexOf('<p class="schaedel">', i); const at = j > 0 ? j : i; html = html.slice(0, at) + startTeil(html) + html.slice(at); arguments[0] = html; }
          } else if (cls.indexOf("rb21box") >= 0 && Z.run && html.indexOf("w71-rb") < 0) {
            const i = html.indexOf('<table class="rb21-rek"');
            if (i > 0) html = html.slice(0, i) + rbTeil(Z.run) + html.slice(i);
            const k = html.lastIndexOf('<button data-act="rb21Aus">');
            if (k > 0) html = html.slice(0, k) + '<button data-act="w71Neu" class="w71-los">⚑ ' + esc(L(["Gleich wieder los", "Straight back in"])) + "</button>" + html.slice(k);
            arguments[0] = html;
          }
        }
      } catch (e) { console.error("W71", e); }
      return o0.apply(this, arguments);
    };
    ui.open._w71 = true;
    ui.actions.w71Rang = (k, btn) => {
      if (!SCHWUR[k] || !frei()) return;
      const w = MW(); w.sel[k] = (w.sel[k] + 1) % (SCHWUR[k].max + 1); Z.saveMeta && Z.saveMeta();
      try { A && A.play && A.play(w.sel[k] ? "fire" : "click", { vol: 0.35, rate: 0.8 + 0.15 * w.sel[k] }); } catch (_) {}
      const m = document.getElementById("modal"), b = btn || (m && m.querySelector('[data-act="w71Rang"][data-arg="' + k + '"]'));
      if (b) { b.outerHTML = schwurKnopf(k); const nb = m && m.querySelector('[data-act="w71Rang"][data-arg="' + k + '"]'); if (nb) try { nb.focus({ preventScroll: true }); } catch (_) {} }
      const hd = m && m.querySelector(".w71-h"), sm = hd && hd.querySelector("small");
      if (sm) sm.innerHTML = kopfTxt(hd.getAttribute("data-held") || "Z", +hd.getAttribute("data-np") || 0);
    };
    ui.actions.w71Neu = () => { gleichLos(); ui.close(); };
  }
  wireOpen();

  /* ---------- Schalter im Komfort-Menü ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || !ui.komfort || !ui.actions) return setTimeout(menue, 60);
    if (ui.komfort._w71) return;
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="w71"]')) return r;
        const on = !(Z.settings && Z.settings.w71 === false), seg = (v, n) => '<button class="k-seg' + (String(on) === v ? " an" : "") + '" role="radio" aria-checked="' + (String(on) === v) + '" data-act="w71set" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const zeile = '<div class="k-zeile" data-k="w71"><div class="k-text"><b>' + esc(L(["Glutschwüre & Nächstes Ziel", "Ember Oaths & next goal"])) + "</b><small>" +
          esc(L(["Stapelbare Schwüre im Startfenster (nach dem ersten Ende) und der Abschnitt „Glut / Nächstes Ziel“ im Lauf-Rückblick.", "Stackable oaths in the start window (after your first ending) and the “Heat / Next goal” section in the run recap."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("true", ["an", "on"]) + seg("false", ["aus", "off"]) + "</div></div>";
        const e64 = box.querySelector('[data-k="einstieg64"]');
        if (e64) e64.insertAdjacentHTML("afterend", zeile); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile); else box.insertAdjacentHTML("beforeend", zeile); }
      } catch (e) { console.error("W71", e); }
      return r;
    };
    ui.komfort._w71 = true;
    ui.actions.w71set = (arg, btn) => {
      Z.settings.w71 = String(arg) === "true"; Z.saveSettings && Z.saveSettings();
      const w = btn && btn.closest(".k-wahl");
      if (w) w.querySelectorAll(".k-seg").forEach(x => { const an = x === btn; x.classList.toggle("an", an); x.setAttribute("aria-checked", an); });
    };
  }
  menue();

  if (Z.slots && Z.slots.onSwap) Z.slots.onSwap(() => { try { MW(); } catch (_) {} });

  /* ---------- Stil (Glut, Gold, Asche – kein Blau) ---------- */
  const css = document.createElement("style");
  css.textContent = [
    ".w71-h small b.w71-sum{color:#ffb060;font-size:1.15em}.w71-teile{opacity:.8}.w71-mehr{color:#ffd27a}",
    ".w71-wahlen .w71-s b{display:flex;gap:6px;align-items:baseline;width:100%}.w71-pips{font-style:normal;color:#ff8a3a;letter-spacing:1px;margin-left:auto;font-size:.9em}",
    ".w71-wahlen .w71-s.an{border-color:#d8642a;background:linear-gradient(#3e2214,#24120c);box-shadow:0 0 12px rgba(255,110,40,.22)}",
    ".w71-zu{opacity:.8}",
    ".w71-rb{margin-top:10px;border:1px solid #5a2e1a;border-radius:7px;background:linear-gradient(rgba(70,24,10,.35),rgba(20,10,6,.4));padding:7px 10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 14px}",
    ".w71-kopf{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;grid-column:1/-1}.w71-kopf b{color:#ffb060;font-size:var(--fs-l,18px)}.w71-kopf small{color:#c8a080}",
    ".w71-neu{font-style:normal;color:#ffd27a;font-weight:700;animation:w71glimm 1.6s ease-in-out infinite}.w71-alt{font-style:normal;color:#a89070}",
    "@keyframes w71glimm{0%,100%{text-shadow:0 0 0 rgba(255,150,60,0)}50%{text-shadow:0 0 10px rgba(255,150,60,.7)}}",
    ".w71-helden{display:flex;gap:5px;flex-wrap:wrap;align-content:flex-start}.w71-held{display:flex;flex-direction:column;align-items:center;min-width:62px;padding:2px 6px;border:1px solid #3a2a22;border-radius:5px;background:rgba(20,10,6,.5)}",
    ".w71-held i{font-style:normal;font-size:var(--fs-xs,11px);color:#c8b090}.w71-held b{color:#f0d8b0}.w71-held.an{border-color:#d8642a}.w71-held.an b{color:#ffb060}",
    ".w71-ziel span{display:block;color:#ffb060;font-size:var(--fs-s,13px);font-weight:700}.w71-ziel p{display:flex;gap:6px;align-items:baseline;margin:2px 0!important;font-size:var(--fs-s,13px);color:#f0dcb0;line-height:1.3}.w71-ziel p i{font-style:normal;color:#ff8a3a;flex:0 0 auto}",
    ".w71-rb>.w71-ziel:only-child{grid-column:1/-1}",
    ".knoepfe .w71-los{border-color:#d8642a!important;color:#ffd0a0}",
    "@media (max-aspect-ratio:1/1){.w71-rb{grid-template-columns:1fr}}",
    ".handheld .w71-rb{margin-top:5px;padding:4px 7px}.handheld .w71-kopf b{font-size:14px}.handheld .w71-held{min-width:48px;padding:1px 4px}.handheld .w71-ziel p,.handheld .w71-held i,.handheld .w71-kopf small{font-size:11px}"
  ].join("\n");
  document.head.appendChild(css);
})();
