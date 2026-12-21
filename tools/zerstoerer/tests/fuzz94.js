/* W94 Interaktions-/Kampf-/Ablauf-Fuzzer (läuft in der Seite, echte Bildschleife und echte Zeitgeber).
   window.__f94.lauf(cfg) → Promise({ funde, schritte, abdeckung }) – Aktionsfolge aus der Saat (mulberry32) reproduzierbar,
   Spielzufall ebenfalls aus der Saat (Math.random während des Laufs); Zeitgeber/Bildtakt sind echt (nicht bitgenau).
   Aktionen: Aufheben/Tauschen (auch mitten in Angriff, Rolle, Klettern, Treffer), Truhen (auch Doppeldruck), Schreine/Händler/
   Schmiede/Brunnen, Türen, Gebietswechsel mitten in Aktionen, Pause/Einstellungen/Fundbuch/Ausrüstung mitten im Sprung,
   Tod (auch in der Überblendung, bei offenem Fenster, gleichzeitig mit Boss-Tod), Koop (Beitritt, Spieler 2 am Boden,
   Wiederbeleben), Bossphasen, Fähigkeiten-Spam, Gabe/Lied (vielfalt61), „Gleich wieder los“ (fluss62), schnelles Neustarten,
   Sprach- und Grafikwechsel, Größenänderung, zufällige Fensterknöpfe (ohne Löschen/Titel/Teilen).
   Invarianten nach jedem Schritt und alle 100 ms: keine Fehler (console.error/pageerror), kein NaN, keine negativen LP, LP ≤ Max,
   Fenster schließen sich, kein Hängen (Pause ohne Fenster, Überblendung bleibt, Spielzeit steht), keine doppelte Truhe,
   Spielstand bleibt gültiges JSON, Ton nicht dauerhaft gedämpft. */
(function () {
  if (window.__f94) return;
  const Z = window.Z, inp = Z.input;
  const R0 = Math.random;
  let det = false, s = 1;
  const mul = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = function () { return det ? mul() : R0(); };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ACT = ["left", "right", "up", "down", "jump", "roll", "a1", "a2", "s1", "s2", "use", "potion"];
  const fin = v => typeof v === "number" && isFinite(v);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const T = Z.TILE;
  /* ---------- Fehler mitschneiden ---------- */
  const F = { errs: [] };
  const ce0 = console.error.bind(console);
  console.error = function () { try { F.errs.push(Array.from(arguments).map(a => String(a && a.stack || a)).join(" ").slice(0, 500)); } catch (_) {} return ce0.apply(console, arguments); };
  addEventListener("error", e => F.errs.push("pageerror " + (e.message || "") + " @ " + (e.filename || "").replace(/^.*\//, "") + ":" + e.lineno));
  addEventListener("unhandledrejection", e => F.errs.push("promise " + String(e.reason && (e.reason.stack || e.reason)).slice(0, 400)));
  /* Truhen: jede nur einmal */
  const truhen = new Set();
  let truheDoppelt = null;
  if (Z.onChestOpen) { const oc = Z.onChestOpen; Z.onChestOpen = function (p) { if (truhen.has(p)) truheDoppelt = { x: p.x, y: p.y, kind: p.kind }; truhen.add(p); return oc.apply(this, arguments); }; }
  else Z.onChestOpen = function (p) { if (truhen.has(p)) truheDoppelt = { x: p.x, y: p.y, kind: p.kind }; truhen.add(p); };

  /* Fensterprotokoll (für Funde): wer hat was geöffnet/geschlossen */
  const mlog = [];
  { const c0 = Z.ui.close, o0 = Z.ui.open; const stk = () => new Error().stack.split("\n").slice(3, 6).map(x => x.trim().replace(/^at /, "").replace(/\(?https?:[^)]*\/([\w.]+)\?v=\d+:(\d+):\d+\)?/, "$1:$2")).join(" < ");
    Z.ui.close = function () { if (Z.ui.modalOpen) { mlog.push("zu " + (document.getElementById("modal").textContent || "").slice(0, 24) + (Z.player && Z.player.dead ? " †" : "") + " | " + stk()); if (mlog.length > 12) mlog.shift(); } return c0.apply(this, arguments); };
    Z.ui.open = function (h, o) { mlog.push("auf " + String(h).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 24) + (o && o.noEsc ? " [noEsc]" : "") + (Z.ui.modalOpen ? " (über offenem)" : "") + (Z.player && Z.player.dead ? " †" : "") + " | " + stk()); if (mlog.length > 12) mlog.shift(); return o0.apply(this, arguments); }; }
  function held(h) { for (const a of ACT) { const v = !!h[a]; if (v && !inp.held[a]) inp.pressed[a] = true; if (!v && inp.held[a]) inp.released[a] = true; inp.held[a] = v; } }
  function clearIn() { for (const a of ACT) { inp.held[a] = false; inp.pressed[a] = false; inp.released[a] = false; } }
  function key(code, typ) { window.dispatchEvent(new KeyboardEvent(typ || "keydown", { code, key: code, bubbles: true })); if (!typ) window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })); }
  const modal = () => document.getElementById("modal");
  const fadeEl = () => document.getElementById("fade");
  const VERBOTEN = /l[öo]sch|delete|reset|zur[üu]cksetz|titel|title|download|export|import|teil|share|online|vollbild|fullscreen|herunterlad|pc-|slot|spielstand|save ?\d|kopier|copy|abbrech.*lauf|quit|beenden|aufgeben|give up|umkehr|turn back/i;

  /* ---------- Invarianten ---------- */
  function pruefe(st, add) {
    const P = Z.player, now = performance.now();
    if (F.errs.length) { for (const e of F.errs.splice(0)) add("fehler", { e }); }
    if (truheDoppelt) { add("truheDoppelt", truheDoppelt); truheDoppelt = null; }
    if (P) {
      for (const k of ["x", "y", "vx", "vy", "hp", "hpMax"]) if (!fin(P[k])) add("nanSpieler", { k, v: String(P[k]) });
      if (fin(P.hp) && P.hp < 0) add("lpNegativ", { hp: P.hp, dead: !!P.dead });
      if (fin(P.hp) && P.hp > P.hpMax + 0.5) add("lpUeberMax", { hp: P.hp, max: P.hpMax });
      if (P.hp <= 0 && !P.dead && !P.koopDown && Z.level) { st.null0 = st.null0 || now; if (now - st.null0 > 1500) add("nullLpLebt", { hp: P.hp }); } else st.null0 = 0;
    }
    const K = Z.koop, Q = K && K.p2;
    if (Q) { for (const k of ["x", "y", "hp"]) if (!fin(Q[k])) add("nanP2", { k }); if (fin(Q.hp) && Q.hp < 0) add("lpNegativP2", { hp: Q.hp }); }
    for (const e of Z.enemies || []) { if (e.dead) continue; if (!fin(e.x) || !fin(e.y) || !fin(e.hp)) { add("nanGegner", { id: e.id, x: e.x, y: e.y, hp: e.hp }); break; } }
    if (Z.boss && !Z.boss.dead && (!fin(Z.boss.hp) || Z.boss.hp < 0)) add("bossLp", { hp: Z.boss.hp });
    const run = Z.run;
    if (run) { for (const k of ["gold", "shards", "time"]) if (run[k] != null && !fin(run[k])) add("nanLauf", { k, v: String(run[k]) }); if (fin(run.gold) && run.gold < 0) add("goldNegativ", { g: run.gold }); }
    const M = Z.meta; if (M) for (const k of ["shards", "gold", "runs", "kills"]) if (M[k] != null && typeof M[k] === "number" && !isFinite(M[k])) add("nanMeta", { k });
    /* Hängen: Pause ohne Fenster */
    const mo = Z.ui && Z.ui.modalOpen;
    const blind = document.hidden || (Z.ui && Z.ui.choiceActive);
    if (Z.paused && !mo && Z.level && !blind) { st.p0 = st.p0 || now; if (now - st.p0 > 1500) add("pauseOhneFenster", { hub: !!Z.level.hub }); } else st.p0 = 0;
    if (mo && modal() && modal().hidden) add("fensterUnsichtbar");
    /* Überblendung hängt */
    const fe = fadeEl(); if (fe && fe.classList.contains("an")) { st.f0 = st.f0 || now; if (now - st.f0 > 5000) add("ueberblendungHaengt"); } else st.f0 = 0;
    /* Spielzeit steht, obwohl alles offen ist */
    /* Buchseite/Kamerafahrt/Sog/Boss-Auftritt halten die Welt absichtlich an (uebergang.js) – nur, wenn das ewig dauert, ist es ein Hänger */
    const ue = Z.uebergang && Z.uebergang.state ? Z.uebergang.state() : null, haelt = !!(ue && (ue.book || ue.pan != null || ue.suck || ue.climax != null)) || !!(Z.w30boss && Z.w30boss.state && (Z.w30boss.state().scene || {}).block);
    if (haelt && !mo) { st.u0 = st.u0 || now; if (now - st.u0 > 15000) add("uebergangHaengt", { ue }); } else st.u0 = 0;
    if (Z.level && P && !P.dead && !mo && !Z.paused && run && !Z.level.hub && !haelt) {
      if (st.rt == null || run !== st.run) { st.rt = run.time; st.rtT = now; st.run = run; }
      else if (run.time !== st.rt) { st.rt = run.time; st.rtT = now; }
      else if (now - st.rtT > 2500) add("zeitSteht", { zeit: run.time, diag: diag() });
    } else { st.rt = null; }
    /* tot, aber weder Todesfenster noch Rückblick/Buchseite/Überblendung: kein Weg zurück */
    const fe2 = fadeEl(), weg = mo || haelt || (fe2 && fe2.classList.contains("an"));
    if (P && P.dead && Z.level && !weg) { st.d0 = st.d0 || now; if (now - st.d0 > 6000) add("totOhneFenster", { fenster: mlog.slice(), ue }); } else st.d0 = 0;
    /* Ton dauerhaft gedämpft */
    const A = Z.audio;
    if (A && A.ctx && A.lp && Z.level && P && !P.dead && !mo && !Z.paused) { const f = A.lp.frequency.value; if (f < 4000) { st.m0 = st.m0 || now; if (now - st.m0 > 4000) add("tonGedaempft", { f: Math.round(f) }); } else st.m0 = 0; } else st.m0 = 0;
    if (Z.music && Z.music.target != null && !fin(Z.music.target)) add("musikNaN");
  }
  function diag() { const FX = Z.fx || {}; let gate = null; try { gate = Z.frameGate ? Z.frameGate(performance.now()) : null; } catch (_) {}
    return { fps: Z.fps, slow: FX.slow, hs: FX.hitstop, choice: !!(Z.ui && Z.ui.choiceActive), hidden: document.hidden, gate, tempo: Z.tempoK ? Z.tempoK() : null, gfx: Z.settings.gfx && Z.settings.gfx.preset, cap: Z.settings.gfx && Z.settings.gfx.fpsCap, lv: Z.level && Z.level.id, dead: Z.player && Z.player.dead, work: Z._workN }; }
  function speicherOk(add) {
    try { Z.saveMeta && Z.saveMeta(); Z.saveSettings && Z.saveSettings(); } catch (e) { add("speichernWirft", { e: String(e) }); }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!/^imres-zerstoerer/.test(k)) continue;
      const v = localStorage.getItem(k); if (!v || !/^[\[{"]/.test(v)) continue;
      try { JSON.parse(v); } catch (e) { add("speicherKaputt", { k, len: v.length }); }
    }
  }

  /* ---------- Aktionen ---------- */
  const imLauf = () => !!(Z.run && Z.level && !Z.level.hub); /* Truhen/Beute gibt es nur im Lauf (im Lager ist Z.run leer) */
  const AREAS = () => Object.keys(Z.BIOMES || {}).concat(Object.keys(Z.ARENAS || {}));
  const nahe = (P, dx) => ({ x: P.x + P.w / 2 + (dx || 0), y: P.y + P.h });
  function eingabe(r) {
    const d = r() < 0.5 ? "left" : "right", h = {};
    const k = Math.floor(r() * 9);
    if (k === 0) h[d] = 1;
    else if (k === 1) { h.jump = 1; if (r() < 0.6) h[d] = 1; }
    else if (k === 2) { h.roll = 1; h[d] = 1; }
    else if (k === 3) { h.a1 = 1; }
    else if (k === 4) { h.a2 = 1; if (r() < 0.5) h.jump = 1; }
    else if (k === 5) { h.up = 1; }
    else if (k === 6) { h.down = 1; if (r() < 0.4) h.jump = 1; }
    else if (k === 7) { h.s1 = r() < 0.5 ? 1 : 0; h.s2 = h.s1 ? 0 : 1; }
    else for (const a of ["left", "right", "jump", "roll", "a1", "a2", "up", "down"]) if (r() < 0.25) h[a] = 1;
    return h;
  }
  function itemZufall(r, art) {
    const W = Object.keys(Z.WEAPONS).filter(k => k !== "faeuste" && !Z.WEAPONS[k].legendaryOnly), S = Object.keys(Z.SKILLS || {});
    const L = art === "skill" ? S : art === "waffe" ? W : (r() < 0.65 ? W : S);
    const it = Z.makeItem(L[Math.floor(r() * L.length)], Z.run ? Z.run.tier : 0, 1 + Math.floor(r() * 3)); if (r() < 0.8) { it.cursed = 0; delete it.curseN; } return it;
  }
  function modalKnopf(r) {
    const m = modal(); if (!m || m.hidden) return null;
    const bs = [...m.querySelectorAll("button:not([disabled])")].filter(b => b.offsetParent !== null && !VERBOTEN.test((b.textContent || "") + " " + (b.dataset.act || "") + " " + (b.className || "")));
    if (!bs.length) return null;
    const b = bs[Math.floor(r() * bs.length)]; const lab = (b.dataset.act || b.textContent || "").trim().slice(0, 30); b.click(); return lab;
  }
  const A = {
    eingabe: r => { held(eingabe(r)); return 120 + r() * 500; },
    aufheben: r => { /* mitten in einer Aktion: Gegenstand vor die Füße, Benutzen */
      const P = Z.player; if (!imLauf()) return 50; held(eingabe(r)); const p = nahe(P, (r() - 0.5) * 10);
      Z.spawnPickup("item", p.x, p.y, { it: itemZufall(r), vx: 0, vy: 0, float: true });
      return { warte: 40 + r() * 200, dann: () => { inp.pressed.use = true; inp.held.use = true; setTimeout(() => { inp.held.use = false; }, 60); } };
    },
    tauschen: r => { /* Angebotskarte: Platz wählen per Taste */
      const k = ["a1", "a2", "s1", "s2", "use", "jump", "roll"][Math.floor(r() * 7)]; inp.pressed[k] = true; inp.held[k] = true; setTimeout(() => { inp.held[k] = false; }, 50 + r() * 300); return 100 + r() * 300;
    },
    ausruesten: r => { const P = Z.player; const sl = ["a1", "a2", "s1", "s2"][Math.floor(r() * 4)]; const it = itemZufall(r, sl[0] === "s" ? "skill" : "waffe"); if (r() < 0.15) P.slots[sl] = null; else P.slots[sl] = it; return 60; },
    truhe: r => {
      const P = Z.player; if (!imLauf()) return 50; const p = nahe(P, (r() - 0.5) * 8); const kind = r() < 0.25 ? "cursed" : "chest";
      Z.spawnPickup(kind, p.x, p.y, {}); const n = 1 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) setTimeout(() => { inp.pressed.use = true; }, i * 25);
      return 200 + r() * 400;
    },
    futter: r => { const P = Z.player; if (!imLauf()) return 50; const p = nahe(P, 0); Z.spawnPickup(r() < 0.5 ? "food" : "scroll", p.x, p.y, {}); inp.pressed.use = true; return 150 + r() * 300; },
    station: r => { if (Z.player && Z.player.dead) return 50; /* tot: nur Todesfenster */ /* echte Stationen/Leute des Gebiets: hingehen, Benutzen (Händler, Altar, Brunnen, Schmied, Lager-Leute) */
      const lv = Z.level, P = Z.player; const ps = (lv.props || []).filter(p => p.kind === "station" || p.kind === "npc"); const ob = (Z.interacts || []).filter(o => !o.off && (!o.ok || o.ok()));
      const L = ps.map(p => [p.x * T + 8, (p.y + 1) * T]).concat(ob.map(o => [o.x, o.y])); if (!L.length) return 50;
      const [x, y] = L[Math.floor(r() * L.length)]; P.x = x - P.w / 2; P.y = y - P.h; P.vx = P.vy = 0; Z.unstick && Z.unstick(P);
      return { warte: 40, dann: () => { held(r() < 0.4 ? eingabe(r) : {}); inp.pressed.use = true; } };
    },
    knopf: r => { const l = modalKnopf(r); return { warte: 80 + r() * 300, info: l }; },
    pause: r => { held(eingabe(r)); return { warte: 30 + r() * 150, dann: () => { const w = ["pause", "settings", "codex", "gear", "graphics", "controlsHelp"][Math.floor(r() * 6)]; if (Z.ui.modalOpen && w !== "pause" && w !== "gear") return; /* wie im Spiel: Untermenüs nur aus dem Pausenmenü, nie über andere Fenster */ try { Z.ui[w] && Z.ui[w](); } catch (e) { F.errs.push("ui." + w + " " + e); } } }; },
    esc: r => { key(r() < 0.7 ? "Escape" : "KeyP"); return 80 + r() * 200; },
    schliessen: r => { for (let i = 0; i < 3; i++) if (Z.ui.modalOpen && !Z.ui.noEsc) Z.ui.close(); return 60; },
    tuer: r => {
      const lv = Z.level, P = Z.player; const ds = (lv.doors || []).filter(d => d.kind === "exit"); if (!ds.length || !Z.run) return 50;
      const d = ds[Math.floor(r() * ds.length)];
      if (r() < 0.6) Z.run.doorsOpen = true;
      P.x = d.x * T + 8 - P.w / 2; P.y = (d.y + 1) * T - P.h; P.vx = 0; P.vy = 0; Z.unstick && Z.unstick(P);
      return { warte: 30, dann: () => { held(eingabe(r)); inp.pressed.use = true; } };
    },
    gebiet: r => { if (Z.player && Z.player.dead) return 50; held(eingabe(r)); const a = AREAS(); const id = a[Math.floor(r() * a.length)]; return { warte: 20 + r() * 200, dann: () => { if (!Z.run || Z.player.dead) return; if (r() < 0.5) Z.ui.fade(() => { if (Z.run && !Z.player.dead) Z.loadArea(id); }); else Z.loadArea(id); } }; },
    treffer: r => { const P = Z.player; if (P.dead) return 50; const g = Z.godMode; Z.godMode = false; P.iframe = 0; try { Z.hurtPlayer(Math.max(1, Math.round(P.hpMax * (0.05 + r() * 0.3))), { x: P.x + P.w / 2 + (r() < 0.5 ? -10 : 10), kb: 1 }); } finally { Z.godMode = g; } return 100 + r() * 300; },
    tod: r => { /* Tod: frei, mitten in Überblendung, bei offenem Fenster */
      const P = Z.player; if (P.dead || !Z.level || Z.level.hub) return 50;
      const wie = Math.floor(r() * 4);
      const stirb = () => { const Q = Z.player; if (!Q || Q.dead || !Z.level || Z.level.hub) return; Z.godMode = false; Q.iframe = 0; Q.hp = 1; Z.hurtPlayer(Q.hpMax * 3, { force: true, unblockable: true, kb: 0 }); };
      if (wie === 1) { const ds = (Z.level.doors || []).filter(d => d.kind === "exit"); if (ds.length && Z.run) { Z.run.doorsOpen = true; const d = ds[0]; P.x = d.x * T + 8 - P.w / 2; P.y = (d.y + 1) * T - P.h; Z.unstick && Z.unstick(P); setTimeout(() => { inp.pressed.use = true; setTimeout(stirb, 60 + r() * 300); }, 30); return 2600; } }
      if (wie === 2) { Z.ui.pause(); stirb(); return 2400; }
      if (wie === 3) { held({ roll: 1, right: 1 }); setTimeout(stirb, 20); return 2400; }
      stirb(); return 2300;
    },
    todWahl: r => { /* Todesfenster: Ins Lager, „Gleich wieder los“, R-Taste, Knopf zufällig */
      const P = Z.player; if (!P || !P.dead) return 50;
      const w = Math.floor(r() * 4);
      if (w === 0 && Z.fluss62) Z.fluss62.neu();
      else if (w === 1) key("KeyR");
      else if (w === 2) { const b = modal() && modal().querySelector("[data-act=toCamp]"); if (b) b.click(); }
      else modalKnopf(r);
      return 900 + r() * 900;
    },
    neustart: r => { if (Z.player && Z.player.dead) return 50; /* tot: nur Todesfenster */ /* schnelles Neustarten mitten drin */ if (Z.level && Z.level.hub || r() < 0.5) { Z.ui.close(); Z.startRun(); } else { Z.ui.close(); Z.backToCamp(); } return 900 + r() * 700; },
    koop: r => {
      const K = Z.koop; if (!K) return 50;
      if (!K.p2) { try { K.join(r() < 0.5 ? "G" : "E", { kind: "net" }); } catch (e) { F.errs.push("join " + e); } return 300; }
      const w = Math.floor(r() * 4);
      if (w === 0) { const Q = K.p2; Q.iframe = 0; try { const g = Z.godMode; Z.godMode = false; if (K.hurtP2) K.hurtP2(Q.hpMax * 3, {}); else { Q.hp = 0; } Z.godMode = g; } catch (e) { F.errs.push("p2hurt " + e); } }
      else if (w === 1) { /* Spieler 2 drückt zufällig, steht neben Ezekiel (Wiederbeleben) */ const Q = K.p2, P = Z.player; Q.x = P.x + 10; Q.y = P.y + P.h - Q.h; const k = ACT[Math.floor(r() * ACT.length)]; K.held[k] = true; K.pressed[k] = true; setTimeout(() => { K.held[k] = false; }, 100 + r() * 1500); }
      else if (w === 2 && r() < 0.3) { try { K.leave(); } catch (e) { F.errs.push("leave " + e); } }
      else { const Q = K.p2; for (const k of ["use", "a1", "s1"]) { K.held[k] = r() < 0.5; K.pressed[k] = K.held[k]; } setTimeout(() => { for (const k of ["use", "a1", "s1"]) K.held[k] = false; }, 300); }
      return 200 + r() * 600;
    },
    boss: r => { if (Z.player && Z.player.dead) return 50; /* tot: nur Todesfenster */
      const ar = Object.keys(Z.ARENAS || {}); if (!ar.length || !Z.run) return 50;
      const id = ar[Math.floor(r() * ar.length)]; Z.ui.close(); Z.loadArea(id); return 1200 + r() * 800;
    },
    bossPhase: r => { const b = Z.boss; if (!b || b.dead) return 50; const k = [0.74, 0.49, 0.24, 0.05][Math.floor(r() * 4)]; b.hp = Math.max(1, Math.min(b.hp, Math.round(b.hpMax * k))); held({ a1: 1 }); return 300 + r() * 700; },
    bossTod: r => { /* Boss stirbt – wahlweise im selben Schritt wie Ezekiel */
      const b = Z.boss; if (!b || b.dead) return 50; const P = Z.player;
      const beide = r() < 0.5;
      b.hp = 1; try { Z.hitEnemy ? Z.hitEnemy(b, 50, { x: P.x, crit: false }) : (b.hp = 0); } catch (e) { F.errs.push("hitBoss " + e); }
      if (beide && !P.dead) { Z.godMode = false; P.iframe = 0; P.hp = 1; Z.hurtPlayer(P.hpMax * 3, { force: true, unblockable: true, kb: 0 }); }
      return 2500 + r() * 1000;
    },
    faehigkeit: r => { /* Spam */
      const P = Z.player; if (!P.slots.s1 || r() < 0.4) P.slots.s1 = itemZufall(r, "skill"); if (!P.slots.s2 || r() < 0.4) P.slots.s2 = itemZufall(r, "skill");
      let n = 0; const iv = setInterval(() => { const k = n % 2 ? "s2" : "s1"; inp.pressed[k] = true; inp.held[k] = true; n++; if (n > 16) { clearInterval(iv); inp.held.s1 = inp.held.s2 = false; } }, 30);
      return 700;
    },
    gabe: r => { /* vielfalt61: Ereignis erzwingen, hingehen, benutzen */
      const V = Z.vielfalt61; if (!V || !Z.level || Z.level.hub || Z.level.arena) return 50;
      let o = null; try { o = V.force(V.ARTEN ? V.ARTEN[Math.floor(r() * V.ARTEN.length)] : undefined); } catch (e) { F.errs.push("v61 " + e); }
      if (o) { const P = Z.player; P.x = o.x - P.w / 2; P.y = o.y - P.h - 2; P.vx = P.vy = 0; Z.unstick && Z.unstick(P); setTimeout(() => { inp.pressed.use = true; }, 60); setTimeout(() => { inp.pressed.use = true; }, 400); }
      return 700 + r() * 600;
    },
    sprache: r => { Z.settings.lang = Z.settings.lang === "en" ? "de" : "en"; Z.saveSettings(); if (Z.ui.modalOpen && !Z.ui.noEsc && r() < 0.5) { Z.ui.close(); Z.ui.settings(); } return 100; },
    grafik: r => { const P = Z.GFX_PRESETS || []; const v = r() < 0.2 ? "auto" : String(Math.floor(r() * Math.max(1, P.length)) - (r() < 0.2 ? 1 : 0)); try { Z.setGfx("preset", v === "auto" ? "auto" : +v); } catch (e) { F.errs.push("gfx " + e); } return 200; },
    groesse: r => { window.dispatchEvent(new Event("resize")); if (screen.orientation) window.dispatchEvent(new Event("orientationchange")); return 100; },
    sichtbar: r => { /* Tab weg und zurück */
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("blur"));
      setTimeout(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); }, 100 + r() * 600);
      return 900;
    },
    speichern: r => { speicherOk(addG); return 50; },
    lager: r => { if (Z.player && Z.player.dead) return 50; /* tot: nur Todesfenster */ if (!Z.level || Z.level.hub) return 50; Z.ui.close(); Z.backToCamp(); return 1200; },
    aufbruch: r => { if (Z.player && Z.player.dead) return 50; /* tot: nur Todesfenster */ if (!Z.level || !Z.level.hub) return 50; Z.ui.close(); Z.startRun(); return 1200; }
  };
  let addG = () => {};
  const GEWICHT = { eingabe: 16, aufheben: 7, tauschen: 6, ausruesten: 2, truhe: 4, futter: 2, station: 7, knopf: 7, pause: 6, esc: 5, schliessen: 3, tuer: 3, gebiet: 3, treffer: 4,
    tod: 2, todWahl: 4, neustart: 1, koop: 4, boss: 1.5, bossPhase: 3, bossTod: 1.5, faehigkeit: 3, gabe: 2, sprache: 1.5, grafik: 1.5, groesse: 2, sichtbar: 1, speichern: 1.5, lager: 0.6, aufbruch: 1.5 };

  /* ---------- Lauf ---------- */
  async function lauf(cfg) {
    const r = rng(cfg.saat), out = { saat: cfg.saat, funde: [], schritte: 0, abd: {}, gebiete: {} };
    const st = {}; let cur = "", step = 0;
    const seen = {};
    const add = (t, x) => { const key = t + (x && x.e ? ":" + String(x.e).slice(0, 60) : ""); if (seen[key]) return; seen[key] = 1; if (out.funde.length < 30) out.funde.push(Object.assign({ t, schritt: step, aktion: cur, gebiet: Z.level && Z.level.id, verlauf: verlauf.slice(-8) }, x || {})); };
    addG = add;
    const verlauf = [];
    const gw = cfg.gewicht || GEWICHT, namen = Object.keys(gw).filter(k => A[k] && gw[k] > 0), sum = namen.reduce((a, k) => a + gw[k], 0);
    const wahl = () => { let x = r() * sum; for (const k of namen) { x -= gw[k]; if (x <= 0) return k; } return namen[0]; };
    det = true; s = cfg.saat >>> 0;
    const iv = setInterval(() => { try { pruefe(st, add); } catch (e) { add("pruefFehler", { e: String(e) }); } }, 100);
    try {
      if (cfg.frisch) { Z.ui.close(); if (!Z.run || Z.level && Z.level.hub) { Z.startRun(); await sleep(900); } }
      Z.godMode = !!cfg.gott;
      for (step = 0; step < cfg.n; step++) {
        cur = wahl(); out.abd[cur] = (out.abd[cur] || 0) + 1;
        if (Z.level) out.gebiete[Z.level.id] = (out.gebiete[Z.level.id] || 0) + 1;
        let w = 100, info;
        try { const res = A[cur](r); if (typeof res === "number") w = res; else if (res) { w = res.warte || 100; info = res.info; if (res.dann) { await sleep(w); res.dann(); w = 150 + r() * 300; } } }
        catch (e) { add("aktionWirft", { e: String(e && e.stack || e).slice(0, 400) }); }
        verlauf.push(cur + (info ? "(" + info + ")" : "") + "@" + (Z.level ? Z.level.id : "-") + (Z.player && Z.player.dead ? "†" : "") + (Z.ui && Z.ui.modalOpen ? "▣" : ""));
        await sleep(w);
        if (!Z.godMode && cfg.gott && Z.player && !Z.player.dead) Z.godMode = true;
        pruefe(st, add);
        out.schritte++;
        /* Fenster lassen sich immer schließen */
        if (Z.ui.modalOpen && !Z.ui.noEsc && r() < 0.25) { Z.ui.close(); await sleep(30); if (Z.ui.modalOpen && !Z.ui.noEsc) { Z.ui.close(); await sleep(120); if (Z.ui.modalOpen && !Z.ui.noEsc && modal().textContent.length && !st.q) add("schliesstNicht", { html: modal().textContent.slice(0, 120) }); } }
        /* Todesfenster bleibt nicht ewig: nach 3 Schritten selbst weiter */
        if (Z.player && Z.player.dead) { st.tot = (st.tot || 0) + 1; if (st.tot > 4) { const b = modal() && modal().querySelector("[data-act=toCamp]"); if (b) b.click(); } } else { st.tot = 0; }
        if (!Z.level && !document.getElementById("title").hidden) { add("titelbild"); break; }
        if (step % 25 === 24) speicherOk(add);
      }
      clearIn();
      /* Abschluss: alles zu → Spiel läuft weiter */
      for (let i = 0; i < 8 && Z.ui.modalOpen && !Z.ui.noEsc; i++) { Z.ui.close(); await sleep(120); }
      await sleep(1600);
      pruefe(st, add); speicherOk(add);
    } finally { clearInterval(iv); det = false; clearIn(); Z.godMode = false; }
    return out;
  }
  window.__f94 = { lauf, A, GEWICHT, pruefe, speicherOk, errs: F.errs, setDet: v => { det = v; } };
})();
