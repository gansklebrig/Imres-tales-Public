/* Ezekiel – The Destroyer · Grafikstufen, Fehlersammlung, Diagnose und Grafiktest
   Z.gq: aktuelle Qualitätswerte (aus Voreinstellung oder eigenen Werten).
   Z.diag: Fehlerliste, 10-s-Diagnose im laufenden Spiel und automatischer Grafiktest – Ergebnis als kopierbarer Text. */
(function () {
  "use strict";
  const Z = window.Z, L = v => Z.L(v);
  /* W22: Versionsnummer aus dem ?v= der eingebundenen Skripte (zerstoerer.html) – Fehlerberichte zeigen so den echten Stand */
  const VERSION = (() => {
    let v = "";
    try { const src = (document.currentScript && document.currentScript.src) || ""; const m = /[?&]v=([\w.-]+)/.exec(src); if (m) v = m[1]; } catch (_) {}
    if (!v) try { for (const s of document.scripts) { const m = /zerstoerer\/\w+\.js\?v=([\w.-]+)/.exec(s.src || ""); if (m) { v = m[1]; break; } } } catch (_) {}
    return "zerstoerer v=" + (v || "?") + (window.__zsPC ? " · PC" : "");
  })();
  Z.VERSION = VERSION;

  /* ======================= QUALITÄTSSTUFEN ======================= */
  const PRESETS = [
    /* Stufe 0 = Handheld: stark verschlankt (keine Bilderbuch-Ebene, kein Vordergrund, schlichte Kacheln, kaum Partikel/Wetter) */
    { n: ["Handheld (schlank)", "Handheld (lean)"], res: 0.6, part: 0.2, light: 8, weather: false, fog: false, layers: false, critters: false, vignette: false, maxPix: 1100 * 640 },
    { n: ["Mittel", "Medium"], res: 0.8, part: 0.65, light: 6, weather: true, fog: true, layers: true, critters: false, vignette: true, maxPix: 1400 * 820 },
    { n: ["Hoch", "High"], res: 1, part: 1, light: 4, weather: true, fog: true, layers: true, critters: true, vignette: true, maxPix: 1600 * 940 },
    { n: ["Ultra", "Ultra"], res: 1, part: 1, light: 3, weather: true, fog: true, layers: true, critters: true, vignette: true, maxPix: 2560 * 1440 },
    /* „Handheld minimal“ (R36S/RK3326 & Co.): wie Stufe 0 (q.level = 0), dazu kleineres Bild, noch weniger Partikel und Musik ohne Hall */
    { n: ["Handheld (minimal)", "Handheld (minimal)"], res: 0.5, part: 0.1, light: 8, weather: false, fog: false, layers: false, critters: false, vignette: false, maxPix: 900 * 540, mini: true }
  ];
  const MINI = 4;
  Z.GFX_PRESETS = PRESETS;
  const KEYS = ["res", "part", "light", "weather", "fog", "layers", "critters", "vignette", "maxPix"];
  const S = Z.settings;
  if (!S.gfx || typeof S.gfx !== "object") S.gfx = { preset: "auto", fpsCap: 0 };
  const touchDev = matchMedia && matchMedia("(pointer: coarse)").matches;
  /* Handheld-Erkennung: kleiner Bildschirm (RG353V/R36S: 640×480), ARM-Linux-Browser (Handheld-Betriebssysteme),
     wenige Kerne oder wenig Speicher → Stufe 0; 1 GB oder weniger (R36S) → „Handheld minimal“.
     autoLvl: -1 = minimal, 0…3 = Stufen */
  const scrPix = (screen.width || innerWidth) * (screen.height || innerHeight), winPix = innerWidth * innerHeight;
  const smallScr = scrPix <= 800 * 600 || (winPix > 0 && winPix <= 800 * 600);
  const ua = navigator.userAgent || "", plat = navigator.platform || "";
  const armLinux = /Linux/i.test(ua + plat) && !/Android/i.test(ua) && /aarch64|arm/i.test(ua + " " + plat);
  const cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 0;
  const weakDev = cores <= 2 || (mem && mem <= 2) || armLinux;
  const tinyDev = mem && mem <= 1;
  let autoLvl = tinyDev ? -1 : smallScr || weakDev ? 0 : touchDev || cores <= 4 ? 1 : 2;
  /* W18 PC: im PC-Programm (window.__zsPC) startet die Automatik bei der höchsten Stufe (schaltet bei Ruckeln wie gewohnt herunter) */
  if (window.__zsPC && !tinyDev) autoLvl = 3;
  const presetOf = l => (l < 0 ? PRESETS[MINI] : PRESETS[l]);
  /* W25 Leistung: autoNat = über Stufe Ultra hinaus in voller Bildschirmauflösung (UWQHD/4K), nur durch Hochstufen erreicht */
  let autoNat = false;
  try { const raw = sessionStorage.getItem("imres-zerstoerer-autolvl"), a = +raw, up = sessionStorage.getItem("imres-zerstoerer-autoup"); if (raw != null && a >= -1 && a <= 3) autoLvl = up ? a : Math.min(autoLvl, a); if (up === "nat" && autoLvl === 3) autoNat = true; } catch (_) {}
  const NAT_PIX = 3840 * 2160;
  Z.gq = {};
  Z.applyGfx = function (noResize) {
    const g = S.gfx;
    const base = g.preset === "auto" ? presetOf(autoLvl) : g.preset === "custom" ? PRESETS[2] : PRESETS[+g.preset] || PRESETS[2];
    const q = {};
    for (const k of KEYS) q[k] = g.preset === "custom" && g.c && g.c[k] != null ? g.c[k] : base[k];
    q.fpsCap = g.fpsCap || 0;
    if (g.preset === "auto" && autoLvl === 3 && autoNat) { q.maxPix = NAT_PIX; q.nativ = true; } /* W25 Leistung: Ultra nativ */
    q.level = g.preset === "auto" ? Math.max(0, autoLvl) : g.preset === "custom" ? -1 : +g.preset === MINI ? 0 : +g.preset;
    /* schlanker Handheld-Weg (Stufe 0 bzw. „Handheld minimal“): weniger Teilschritte, gedrosselte Nebenrechnungen, sparsamer Ton */
    q.lean = base === PRESETS[0] || base === PRESETS[MINI];
    q.mini = base === PRESETS[MINI];
    Z.gq = q;
    if (!noResize && Z.resize) Z.resize();
  };
  Z.gfxName = function () {
    const g = S.gfx;
    if (g.preset === "auto") return L(["Automatisch", "Automatic"]) + " (" + L(presetOf(autoLvl).n) + (autoLvl === 3 && autoNat ? L([", volle Auflösung", ", full resolution"]) : "") + ")";
    if (g.preset === "custom") return L(["Eigene", "Custom"]);
    return L((PRESETS[+g.preset] || PRESETS[2]).n);
  };
  /* eigene Werte: von der aktuellen Stufe ausgehend */
  Z.setGfx = function (k, v) {
    const g = S.gfx;
    if (k === "preset") { g.preset = v; }
    else if (k === "fpsCap") g.fpsCap = +v;
    else { if (g.preset !== "custom") { g.c = {}; for (const kk of KEYS) g.c[kk] = Z.gq[kk]; g.preset = "custom"; } g.c[k] = v; }
    Z.saveSettings(); Z.applyGfx();
  };
  Z.applyGfx(true);

  /* Automatik: läuft das Spiel zu langsam, herunterschalten (nur nach unten, kein Hin und Her).
     Prüffenster 2,5 s; bei deutlichem Ruckeln (< 30 fps) sofort auf Handheld (schlank), darunter (< 24 fps) auf minimal. */
  let autoAcc = 0, autoN = 0, autoT = 0, autoGrace = 4;
  /* W25 Leistung: Gebietswechsel = Ladespitze + Aufbau der Zwischenspeicher – das darf nicht als „Gerät zu langsam“ zählen
     (die Herabstufung gilt für die ganze Sitzung). Nach jedem Wechsel 2 s Schonfrist, Messfenster neu.
     Gleichtakt (30 fps) ohne Pendeln: scheitert das Aufheben (wieder < 50 fps, z. B. weil die Grafikkarte bremst und die
     Rechenzeit klein aussieht), wartet der nächste Versuch doppelt so lange (5, 10, 20, 40 s). */
  let autoLv = null, capLifted = false, capBack = 0, capWait = 0;
  /* W25 Leistung: Hochstufen bei klarer, anhaltender Reserve (PC mit starker Grafikkarte soll ohne Handarbeit scharf werden):
     4 Prüffenster (10 s) hintereinander mit vollem Takt und Rechenzeit < 35 % des Bildes → eine Stufe höher (2 → 3 → Ultra in
     voller Bildschirmauflösung). Nie im Bosskampf, nie in der Schonfrist nach Gebietswechsel. Nach jeder Abstufung 60 s Sperre;
     wird eine Hochstufung binnen 30 s wieder zurückgenommen (Grafikkarte schafft es doch nicht), bleibt diese Stufe die Obergrenze.
     30-Hz-Takt (Stromsparmodus, Akku-Drosselung): stabile ~33-ms-Bilder bei kleiner Rechenzeit gelten nicht als „zu langsam“
     (und es wird dann auch nicht hochgestuft – das Gerät will Strom sparen). */
  let dtSq = 0, upRun = 0, downAt = -1e9, upAt = -1e9, upCeil = 9, hz30 = false;
  const nowS = () => performance.now() / 1000;
  const natNeeded = () => { try { const d = Math.min(window.devicePixelRatio || 1, 3); return innerWidth * innerHeight * d * d > PRESETS[3].maxPix * 1.02; } catch (_) { return false; } };
  Z.gfxAutoInfo = () => ({ autoLvl, autoNat, autoGrace: +autoGrace.toFixed(2), autoT: +autoT.toFixed(2), autoN, upCeil, hz30, cap: Z.gq.autoCap || 0 }); /* W60 Prüfung: Prüfhilfe */
  Z.gfxAutoTick = function (dt, playing, raw) {
    if (!playing || document.hidden || Z.diag.busy) { autoAcc = 0; autoN = 0; autoT = 0; dtSq = 0; return; }
    /* W60 Prüfung: Schonfrist, Prüffenster und Bildrate nach echter Zeit. Vorher zählte die auf 50 ms gekappte Bilddauer:
       unter 20 fps lief die Uhr langsamer (bei 5 fps dauerte die erste Absenkung ~20 s statt ~4,5 s), und die gemessene Rate
       fiel nie unter 20 fps – „Handheld minimal“ (Schwelle 18 fps bei 30-fps-Takt) war so nie erreichbar.
       Einzelne Hänger (Tab zurück, Laden) zählen höchstens 0,25 s. */
    if (raw > dt) dt = Math.min(raw, 0.25);
    if (Z.level !== autoLv) { autoLv = Z.level; autoGrace = Math.max(autoGrace, 2); autoAcc = 0; autoN = 0; autoT = 0; dtSq = 0; upRun = 0; Z._work = 0; Z._workN = 0; }
    if (autoGrace > 0) { autoGrace -= dt; Z._work = 0; Z._workN = 0; return; } /* W25: Rechenzeit der Schonfrist (Ladespitzen) nicht mitzählen */
    autoAcc += dt; autoN++; autoT += dt; dtSq += dt * dt;
    if (autoT < 2.5) return;
    const fps = autoN / autoAcc, mDt = autoAcc / autoN, sdDt = Math.sqrt(Math.max(0, dtSq / autoN - mDt * mDt)); autoAcc = 0; autoN = 0; autoT = 0; dtSq = 0;
    const work0 = Z._workN ? Z._work / Z._workN : 0;
    /* 30-Hz-Takt: Bilder gleichmäßig 31–36 ms (Streuung < 2,5 ms) bei weniger als 9 ms Rechenzeit */
    hz30 = !Z.gq.fpsCap && !Z.gq.autoCap && mDt > 0.031 && mDt < 0.036 && sdDt < 0.0025 && work0 > 0 && work0 < 9;
    const cap = Z.gq.fpsCap || (hz30 ? 30 : 60);
    /* Handheld-Gleichtakt: schafft das Gerät keine ~50 fps, gleichmäßig 30 fps statt springender 33/50/66-ms-Bilder
       (fühlt sich ruhiger an). Nur ohne eigene Bildratengrenze; braucht ein Bild wieder deutlich weniger als 11 ms
       Rechenzeit, wird die Grenze aufgehoben. Z._work: Rechenzeit je Bild (spiel.js). */
    const work = Z._workN ? Z._work / Z._workN : 0; Z._work = 0; Z._workN = 0;
    if (Z.gq.lean && !Z.gq.fpsCap) {
      if (!Z.gq.autoCap && fps < 50) { Z.gq.autoCap = 30; if (capLifted) { capBack = Math.min(4, capBack + 1); capWait = 2.5 * (1 << capBack); } capLifted = false; }
      else if (!Z.gq.autoCap) { if (capLifted) { capLifted = false; capBack = 0; } }
      else if (work > 0 && work < 11) { if (capWait > 0) capWait -= 2.5; else { Z.gq.autoCap = 0; capLifted = true; } }
    } else Z.gq.autoCap = 0;
    if (S.gfx.preset !== "auto") return;
    let to = autoLvl, nat = autoNat;
    const tNow = nowS(), boss = !!(Z.boss && !Z.bossDefeated);
    /* W25: zuerst die volle Auflösung zurücknehmen, dann wie bisher Stufen */
    if (autoNat && fps < Math.min(48, cap * 0.8)) { nat = false; upRun = 0; }
    else if (fps < Math.min(48, cap * 0.8) && autoLvl > 0) to = fps < 30 ? 0 : autoLvl - 1;
    else if (autoLvl === 0 && fps < Math.min(24, cap * 0.6)) to = -1;
    else if (!boss && !hz30 && autoLvl >= 0 && fps >= Math.min(55, cap * 0.92) && work > 0 && work < (1000 / cap) * 0.35 && tNow - downAt > 60) {
      /* W25: Hochstufen mit Hysterese (4 Fenster in Folge) */
      if (++upRun >= 4) { upRun = 0; if (autoLvl < 3 && autoLvl + 1 <= upCeil) to = autoLvl + 1; else if (autoLvl === 3 && !autoNat && upCeil > 3 && natNeeded()) nat = true; }
    } else upRun = 0;
    if (to !== autoLvl || nat !== autoNat) {
      const up = to > autoLvl || (nat && !autoNat);
      if (!up) { downAt = tNow; upRun = 0; if (tNow - upAt < 30) upCeil = autoNat && !nat ? 3 : to; } else upAt = tNow;
      autoLvl = to; autoNat = nat && autoLvl === 3;
      try { sessionStorage.setItem("imres-zerstoerer-autolvl", autoLvl); if (up) sessionStorage.setItem("imres-zerstoerer-autoup", autoNat ? "nat" : "1"); else sessionStorage.removeItem("imres-zerstoerer-autoup"); } catch (_) {}
      Z.applyGfx(); autoGrace = 3;
      Z.toast && Z.toast(L(["Grafik automatisch angepasst: ", "Graphics adjusted automatically: "]) + "<b>" + L(presetOf(autoLvl).n) + "</b>", 2600);
      Z.diag.note("Auto-Grafik → " + presetOf(autoLvl).n[0] + " (" + fps.toFixed(0) + " fps)");
    }
  };

  /* ======================= FEHLER SAMMELN ======================= */
  const D = (Z.diag = { errors: [], notes: [], busy: false, last: "" });
  const ERRKEY = "imres-zerstoerer-fehler";
  try { const old = JSON.parse(localStorage.getItem(ERRKEY) || "[]"); if (Array.isArray(old)) D.old = old.slice(-15); } catch (_) { D.old = []; }
  const short = f => String(f || "").replace(/^.*\//, "").replace(/\?.*$/, "");
  const scene = () => { try { return (Z.run ? Z.run.area : "-") + (Z.boss && !Z.bossDefeated ? " · Boss" : ""); } catch (_) { return "?"; } };
  function addErr(msg, src, line, col, stack) {
    const t = new Date();
    const e = { t: t.toTimeString().slice(0, 8), d: t.toISOString().slice(0, 10), m: String(msg).slice(0, 220), at: short(src) + (line ? ":" + line + (col ? ":" + col : "") : ""), s: scene(), st: stack ? String(stack).split("\n").slice(1, 4).map(l => l.trim().replace(/\(?(https?:\/\/[^)]*\/)/, "(")).join(" | ").slice(0, 300) : "" };
    const prev = D.errors[D.errors.length - 1];
    if (prev && prev.m === e.m && prev.at === e.at) { prev.n = (prev.n || 1) + 1; return; }
    D.errors.push(e); if (D.errors.length > 40) D.errors.shift();
    try { const all = (D.old || []).concat(D.errors).slice(-20); localStorage.setItem(ERRKEY, JSON.stringify(all)); } catch (_) {}
    if (D.onError) D.onError(e);
  }
  addEventListener("error", ev => { if (ev && ev.message) addErr(ev.message, ev.filename, ev.lineno, ev.colno, ev.error && ev.error.stack); else if (ev && ev.target && ev.target.src) addErr("Laden fehlgeschlagen: " + short(ev.target.src), "", 0); }, true);
  addEventListener("unhandledrejection", ev => { const r = ev && ev.reason; addErr("Promise: " + (r && r.message || r), r && r.fileName, r && r.lineNumber, 0, r && r.stack); });
  const ce = console.error; console.error = function () { try { addErr("console.error: " + [...arguments].map(a => a && a.message || String(a)).join(" "), "", 0); } catch (_) {} return ce.apply(console, arguments); };
  /* W22 Geist: abgefangene Fehler im Zeichenpfad – je Ort nur einmal melden (sonst 60 Einträge je Sekunde) */
  const caughtAt = new Set();
  D.caught = (ort, err) => {
    if (caughtAt.has(ort)) return; caughtAt.add(ort);
    addErr("[" + ort + "] " + (err && err.message || err), err && err.fileName, err && err.lineNumber, 0, err && err.stack);
  };
  D.note = s => { D.notes.push(new Date().toTimeString().slice(0, 8) + " " + s); if (D.notes.length > 20) D.notes.shift(); };
  D.clearOld = () => { D.old = []; D.errors.length = 0; try { localStorage.removeItem(ERRKEY); } catch (_) {} };

  /* ======================= MESSUNG ======================= */
  const now = () => performance.now();
  const WRAP = ["updatePlayer", "updateEnemies", "updateProjs", "updateHazards", "updateAllies", "updateGadgets", "updateParcours", "updatePickups"];
  let M = null;
  function wrapAll() {
    M.orig = {};
    for (const k of WRAP) { const o = Z[k]; if (typeof o !== "function") continue; M.orig[k] = o; Z[k] = function () { const a = now(); try { return o.apply(this, arguments); } finally { M.logic += now() - a; } }; }
    const r = Z.gfx.render; M.orig.render = r; Z.gfx.render = function () { const a = now(); try { return r.apply(this, arguments); } finally { M.draw += now() - a; } };
    const uf = Z.ui && Z.ui.frame; if (uf) { M.orig.uiframe = uf; Z.ui.frame = function () { const a = now(); try { return uf.apply(this, arguments); } finally { M.uiT += now() - a; } }; }
    try { if (window.PerformanceObserver) { M.obs = new PerformanceObserver(l => { for (const e of l.getEntries()) if (M && M.longs.length < 300) { M.longs.push(e.duration); M.longAt.push([e.startTime, e.duration, M.prof ? 1 : 0, playing() ? 1 : 0]); } }); M.obs.observe({ entryTypes: ["longtask"] }); } } catch (_) { M.obs = null; }
    /* W44 Feinschliff: Ursachen langer Aufgaben zuordnen – Kachel-Chunk-Bau (bild.js schreibt Z.gfx.chunkLog), Speichern, Gebietswechsel */
    Z.gfx.chunkLog = [];
    try { const si = Storage.prototype.setItem; M.orig.setItem = si; Storage.prototype.setItem = function () { const a = now(); try { return si.apply(this, arguments); } finally { if (M && M.marks.length < 600) M.marks.push(["speichern", a, now() - a]); } }; } catch (_) {}
    const la = Z.loadArea; if (typeof la === "function") { M.orig.loadArea = la; Z.loadArea = M.laW = function () { const a = now(); try { return la.apply(this, arguments); } finally { if (M && M.marks.length < 600) M.marks.push(["gebiet", a, now() - a]); } }; }
  }
  /* lange Aufgaben nach Ursache: Abgleich (letzte 25 % – liest die Grafikkarte zurück und bremst dadurch selbst), Kachelbau, Speichern, Gebietswechsel, ohne Spiel (Pause/Menü), sonst */
  function longCauses(m) {
    const cl = (Z.gfx && Z.gfx.chunkLog) || [], out = { abgleich: 0, kacheln: 0, speichern: 0, gebiet: 0, pause: 0, sonst: 0 }, main = [];
    for (const [s, d, pf, pl] of m.longAt || []) {
      const e = s + d, hit = k => m.marks.some(x => x[0] === k && x[1] < e && x[1] + x[2] > s);
      let ch = false; for (let i = 0; i < cl.length; i += 2) if (cl[i] < e && cl[i] + cl[i + 1] > s && cl[i + 1] > 8) { ch = true; break; }
      const k = hit("gebiet") ? "gebiet" : pf ? "abgleich" : !pl ? "pause" : ch ? "kacheln" : hit("speichern") ? "speichern" : "sonst";
      out[k]++; if (k !== "abgleich" && k !== "pause") main.push(d);
    }
    let cn = 0, cms = 0, cmax = 0; for (let i = 0; i < cl.length; i += 2) { cn++; cms += cl[i + 1]; if (cl[i + 1] > cmax) cmax = cl[i + 1]; }
    return { out, main, cn, cms, cmax };
  }
  function unwrapAll() {
    if (!M || !M.orig) return;
    for (const k of WRAP) if (M.orig[k]) Z[k] = M.orig[k];
    if (M.orig.render) Z.gfx.render = M.orig.render;
    if (M.orig.uiframe) Z.ui.frame = M.orig.uiframe;
    try { if (M.orig.setItem) Storage.prototype.setItem = M.orig.setItem; } catch (_) {}
    if (M.orig.loadArea && Z.loadArea === M.laW) Z.loadArea = M.orig.loadArea;
    try { if (M.obs) M.obs.disconnect(); } catch (_) {}
    Z.prof = null;
  }
  const playing = () => !!(Z.level && !Z.paused && !(Z.ui && Z.ui.modalOpen) && !document.hidden);
  function newM(kind) { return { kind, iv: [], active: 0, logic: 0, draw: 0, uiT: 0, frames: 0, longs: [], longAt: [], marks: [], lt: 0, prof: null, t0: now(), parts: 0, partsN: 0 }; }
  function stats(iv) {
    const n = iv.length; if (!n) return { n: 0, fps: 0, low: 0, max: 0, miss: 0 };
    const sum = iv.reduce((a, b) => a + b, 0), s = iv.slice().sort((a, b) => a - b), w = Math.max(1, Math.ceil(n * 0.01));
    const worst = s.slice(n - w), hz = Math.round(1000 / Math.max(4, s[Math.floor(n * 0.1)]));
    const per = 1000 / Math.min(hz, Z.gq.fpsCap || 999);
    return { n, fps: 1000 * n / sum, low: 1000 * w / worst.reduce((a, b) => a + b, 0), max: s[n - 1], miss: iv.filter(x => x > per * 1.5).length / n * 100, hz };
  }

  /* ---------- Hinweis-Leiste während der Messung ---------- */
  let hintEl = null;
  function hint(txt) {
    if (!hintEl) { hintEl = document.createElement("div"); hintEl.id = "diagHint"; document.body.appendChild(hintEl); }
    hintEl.textContent = txt || ""; hintEl.hidden = !txt;
  }

  /* ---------- 10-Sekunden-Diagnose im laufenden Spiel ---------- */
  D.startDiag = function (ms) {
    if (D.busy) return false;
    if (!Z.level) { Z.toast(L(["Die Diagnose misst im laufenden Spiel – erst ein Gebiet betreten.", "The diagnosis measures live gameplay – enter an area first."]), 3000); return false; }
    D.busy = "diag"; M = newM("diag"); M.goal = ms || 10000; wrapAll();
    if (Z.ui && Z.ui.modalOpen) Z.ui.close();
    const loop = t => {
      if (!M || M.kind !== "diag") return;
      const ok = playing();
      if (ok && M.lt && M.prevOk) { const d = t - M.lt; if (d > 0 && d < 1000) { M.iv.push(d); M.active += d; M.parts += Z.fx.parts.length; M.partsN++; } }
      M.prevOk = ok; M.lt = t;
      /* letzte 25 %: Zeichenbereiche mit Grafikkarten-Abgleich messen */
      if (M.active > M.goal * 0.75 && !M.prof) { M.prof = {}; M.profStart = M.iv.length; Z.prof = M.prof; }
      const rest = Math.max(0, Math.ceil((M.goal - M.active) / 1000));
      hint(ok ? L(["Diagnose läuft – bitte normal weiterspielen · noch ", "Diagnosis running – please keep playing normally · "]) + rest + L([" s", " s left"]) : L(["Diagnose wartet, bis das Spiel weiterläuft …", "Diagnosis waiting for the game to resume…"]));
      if (M.active >= M.goal) { finishDiag(); return; }
      if (now() - M.t0 > 180000) { D.cancel(); Z.toast(L(["Diagnose abgebrochen – es lief zu wenig Spiel.", "Diagnosis cancelled – not enough gameplay."]), 3000); return; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return true;
  };
  D.cancel = function () { unwrapAll(); M = null; D.busy = false; hint(""); if (Z.gfx) Z.gfx.chunkLog = null; };
  function finishDiag() {
    const m = M; unwrapAll(); M = null; D.busy = false; hint("");
    const main = m.iv.slice(0, m.profStart || m.iv.length), st = stats(main), n = Math.max(1, m.iv.length);
    let lc = null; try { lc = longCauses(m); } catch (_) {} if (Z.gfx) Z.gfx.chunkLog = null;
    const r = { st, logic: m.logic / n, draw: m.draw / n, ui: m.uiT / n, longs: m.longs, lc, prof: m.prof, profN: Math.max(1, m.iv.length - (m.profStart || 0)), parts: m.partsN ? m.parts / m.partsN : 0, sec: m.active / 1000 };
    D.last = report("diag", r);
    Z.ui && Z.ui.showReport && Z.ui.showReport(D.last, L(["Diagnosebericht", "Diagnosis report"]));
  }

  /* ---------- Grafiktest: alle Stufen nacheinander, mit Effekt-Last ---------- */
  D.startBench = function () {
    if (D.busy) return false;
    if (!Z.level) { Z.toast(L(["Der Grafiktest braucht eine Szene – erst ins Lager oder ein Gebiet gehen.", "The graphics test needs a scene – enter the camp or an area first."]), 3000); return false; }
    if (Z.ui && Z.ui.modalOpen) Z.ui.close();
    const saved = JSON.parse(JSON.stringify(S.gfx)), god = Z.godMode;
    Z.godMode = true; D.busy = "bench";
    const phases = [3, 2, 1, 0], res = []; let pi = -1, ph = null;
    const next = () => {
      pi++;
      if (pi >= phases.length) {
        S.gfx = saved; Z.applyGfx(); Z.godMode = god; D.busy = false; hint("");
        D.bench = res; D.last = report("bench", { res });
        Z.ui && Z.ui.showReport && Z.ui.showReport(D.last, L(["Grafiktest", "Graphics test"]), benchPick(res));
        return;
      }
      S.gfx = { preset: phases[pi], fpsCap: 0 }; Z.applyGfx();
      /* W41 Leistung: längeres Aufwärmen (Stufenwechsel baut Sprite-/Kachel-Zwischenspeicher und Leinwände neu auf – die
         erste Stufe und der Wechsel auf die schlanken Stufen wurden sonst mit Aufbau-Spitzen bestraft) */
      ph = { lvl: phases[pi], iv: [], lt: 0, t0: now(), warm: pi === 0 ? 2200 : 1500, dur: 3600 };
    };
    next();
    const loop = t => {
      if (D.busy !== "bench") return;
      if (Z.paused && Z.ui && Z.ui.modalOpen) Z.ui.close();
      const el = now() - ph.t0;
      if (el > ph.warm && ph.lt) { const d = t - ph.lt; if (d > 0 && d < 1000) ph.iv.push(d); }
      ph.lt = t;
      /* Last wie im Kampf: Funken, Rauch, Ringe am Spieler */
      const P = Z.player;
      if (P && Math.random() < 0.6) { Z.fx.burst(P.x + P.w / 2 + (Math.random() - 0.5) * 120, P.y + (Math.random() - 0.5) * 60, 14, { col: ["#ffd27a", "#ff6a2a", "#fff"], sp: 160, life: 0.6, size: 2, kind: "spark", add: true }); Z.fx.burst(P.x + P.w / 2, P.y, 3, { col: ["#4a4040", "#6a5a50"], sp: 50, life: 1, size: 6, kind: "smoke" }); }
      hint(L(["Grafiktest · Stufe ", "Graphics test · level "]) + L(PRESETS[ph.lvl].n) + " (" + (pi + 1) + "/" + phases.length + ")" + L([" – bitte nichts drücken", " – please don't touch anything"]));
      if (el > ph.warm + ph.dur) { res.push({ lvl: ph.lvl, s: stats(ph.iv), px: (Z.canvasPx || "") }); next(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return true;
  };
  /* W41 Leistung: Empfehlung gewichtet die schlechtesten 1 % und das längste Bild stark. Vorher genügten Ø 55 fps und 1 % ≥ 38 fps –
     ein 111-Hz-Schirm mit Ultra 100 fps Ø, aber 1 % 43,8 fps und 27-ms-Bildern bekam „Ultra“ empfohlen (spürbares Ruckeln).
     Ziel jetzt: 1 % ≥ min(60, 0,8 × Bildschirm-Hz) (mind. 45), Ø ≥ min(55, 0,9 × Hz), längstes Bild ≤ 2 Bilder der Ziel-1-%-Rate.
     Schafft das keine Stufe, gewinnt die mit den besten 1 % (bei Gleichstand die schlankere). */
  function benchPick(res) {
    if (!res || !res.length) return 0;
    const hz = Math.max(30, Math.min(240, res.reduce((a, r) => Math.max(a, r.s.hz || 0), 0) || 60));
    const lowT = Math.max(45, Math.min(60, 0.8 * hz)), avgT = Math.min(55, 0.9 * hz), maxT = 2000 / lowT;
    const ok = res.filter(r => r.s.fps >= avgT && r.s.low >= lowT && r.s.max <= maxT).sort((a, b) => b.lvl - a.lvl)[0];
    if (ok) return ok.lvl;
    const best = res.slice().sort((a, b) => b.s.low - a.s.low || a.lvl - b.lvl)[0];
    return best ? best.lvl : 0;
  }

  /* ======================= BERICHT ======================= */
  function browser() {
    const u = navigator.userAgent || ""; let m, b = "";
    if ((m = u.match(/Edg\/([\d.]+)/))) b = "Edge " + m[1]; else if ((m = u.match(/OPR\/([\d.]+)/))) b = "Opera " + m[1]; else if ((m = u.match(/Firefox\/([\d.]+)/))) b = "Firefox " + m[1];
    else if ((m = u.match(/SamsungBrowser\/([\d.]+)/))) b = "Samsung Internet " + m[1]; else if ((m = u.match(/(?:Chrome|CriOS)\/([\d.]+)/))) b = "Chrome " + m[1]; else if ((m = u.match(/Version\/([\d.]+).*Safari/))) b = "Safari " + m[1]; else b = u.slice(0, 60);
    let os = ""; if ((m = u.match(/Windows NT ([\d.]+)/))) os = "Windows " + ({ "10.0": "10/11", "6.3": "8.1", "6.1": "7" }[m[1]] || m[1]); else if ((m = u.match(/Android ([\d.]+)/))) os = "Android " + m[1];
    else if (/iPhone|iPad/.test(u)) os = "iOS"; else if (/Mac OS X/.test(u)) os = "macOS"; else if (/CrOS/.test(u)) os = "ChromeOS"; else if (/Linux/.test(u)) os = "Linux";
    return [b, os].filter(Boolean).join(" · ");
  }
  function gpu() {
    try { const c = document.createElement("canvas"), g = c.getContext("webgl") || c.getContext("experimental-webgl"); if (!g) return "kein WebGL"; const e = g.getExtension("WEBGL_debug_renderer_info"); const r = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); const l = g.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); return r.slice(0, 90); } catch (e) { return "?"; }
  }
  const f1 = x => (isFinite(x) ? x : 0).toFixed(1), f0 = x => Math.round(isFinite(x) ? x : 0);
  const onoff = v => (v ? "an" : "aus");
  const PROFN = { layers: "Hintergrund", tiles: "Kacheln", decor: "Deko", misc: "Objekte/Böden", enemies: "Figuren", fx: "Effekte", light: "Licht", post: "Nachbearb." };
  function report(kind, r) {
    const q = Z.gq, P = Z.player, cv = document.getElementById("cv"), out = [];
    out.push("Glut und Asche · " + (kind === "bench" ? "Grafiktest" : "Diagnosebericht"));
    out.push(VERSION + " · " + new Date().toLocaleString("de-DE"));
    out.push("Gerät: " + browser() + " · " + (navigator.hardwareConcurrency || "?") + " Kerne" + (navigator.deviceMemory ? " · " + navigator.deviceMemory + " GB" : "") + " · " + gpu());
    out.push("Bildschirm: " + innerWidth + "×" + innerHeight + " @" + (devicePixelRatio || 1).toFixed(2) + " · Zeichenfläche " + (cv ? cv.width + "×" + cv.height : "?") + (document.fullscreenElement ? " · Vollbild" : ""));
    /* W22 Geist: Leinwand-Rücklesen (Brave-Shields & Co.), Kontextverlust, abgefangene Zeichenfehler */
    try { out.push("Leinwand: Rücklesen " + (Z.canvasLesbar ? (Z.canvasLesbar() ? "ok" : "verfälscht (Datenschutz-Schutz) – Sprites ohne Rücklesen") : "?") + (Z.ctxLost ? " · Kontext VERLOREN" : "") + (Z.gfx && Z.gfx.rErr ? " · Zeichenfehler abgefangen: " + Z.gfx.rErr + " (zuletzt " + Z.gfx.rErrOrt + ")" : "") + (Z.gfx && Z.player ? " · Spieler zuletzt gezeichnet vor " + Math.max(0, (Z.gfx.frame || 0) - (Z.gfx.pDrawn || 0)) + " Bildern" : "")); } catch (_) {}
    const pad = Z.input.lastPad ? Z.input.padName || "Controller" : "";
    out.push("Eingabe: " + (Z.input.device === "pad" ? "Controller" : Z.input.device === "touch" ? "Touch" : "Tastatur/Maus") + (pad ? " · " + pad.replace(/\s*\(.*?\)/g, "").slice(0, 50) : ""));
    out.push("Grafik: " + Z.gfxName() + " · Auflösung " + f0(q.res * 100) + " % · Partikel " + f0(q.part * 100) + " % · Licht 1/" + q.light + " · Wetter " + onoff(q.weather) + " · Nebel " + onoff(q.fog) + " · Ebenen " + onoff(q.layers) + " · Tiere " + onoff(q.critters) + " · Vignette " + onoff(q.vignette) + " · FPS-Grenze " + (q.fpsCap || "aus"));
    if (kind === "diag") {
      const s = r.st;
      let vis = 0, alive = 0; const cam = Z.cam;
      for (const e of Z.enemies) if (!e.dead) { alive++; if (e.x > cam.x - 40 && e.x < cam.x + cam.w + 40 && e.y > cam.y - 40 && e.y < cam.y + cam.h + 40) vis++; }
      out.push("Szene: " + (Z.run ? Z.run.area : "-") + (Z.level && Z.level.id ? " (" + Z.level.id + ")" : "") + (Z.boss && !Z.bossDefeated ? " · Bosskampf" : "") + " · Gegner " + alive + " (sichtbar " + vis + ") · Partikel Ø " + f0(r.parts) + " · Geschosse " + Z.projs.length + " · Objekte " + (Z.gadgets ? Z.gadgets.length : 0));
      out.push("Bildrate: Ø " + f1(s.fps) + " fps · schlechteste 1 %: " + f1(s.low) + " fps · längstes Bild " + f0(s.max) + " ms · Ruckler " + f1(s.miss) + " % · Bildschirm ~" + (s.hz || "?") + " Hz · " + f1(r.sec) + " s gemessen");
      const all = 1000 / Math.max(1, s.fps);
      out.push("Zeit je Bild: Spiel-Logik " + f1(r.logic) + " ms · Zeichnen " + f1(r.draw) + " ms · Oberfläche " + f1(r.ui) + " ms · Browser/Grafikkarte/Warten " + f1(Math.max(0, all - r.logic - r.draw - r.ui)) + " ms");
      if (r.prof) out.push("Zeichenbereiche (mit Abgleich): " + Object.entries(r.prof).map(([k, v]) => (PROFN[k] || k) + " " + f1(v / r.profN)).join(" · ") + " ms");
      out.push("Lange Aufgaben (>50 ms): " + r.longs.length + (r.longs.length ? " (max " + f0(Math.max.apply(null, r.longs)) + " ms)" : "") + (window.PerformanceObserver ? "" : " (nicht messbar)"));
      if (r.lc && r.longs.length) { const o = r.lc.out; out.push("  davon: im Spiel " + r.lc.main.length + (r.lc.main.length ? " (max " + f0(Math.max.apply(null, r.lc.main)) + " ms)" : "") + " · Grafik-Abgleich " + o.abgleich + " · Kachelbau " + o.kacheln + " · Speichern " + o.speichern + " · Gebietswechsel " + o.gebiet + " · Pause/Menü " + o.pause + " · sonst " + o.sonst); }
      if (r.lc) out.push("Kachel-Chunks gebaut: " + r.lc.cn + (r.lc.cn ? " (Ø " + f1(r.lc.cms / r.lc.cn) + " ms, max " + f0(r.lc.cmax) + " ms)" : ""));
      try { const m = performance.memory; if (m) out.push("Speicher: " + Math.round(m.usedJSHeapSize / 1048576) + " / " + Math.round(m.jsHeapSizeLimit / 1048576) + " MB"); } catch (_) {}
    } else if (kind === "bench" && Array.isArray(r.res)) {
      out.push("Ergebnis je Stufe (Ø fps / schlechteste 1 % / längstes Bild):");
      for (const x of r.res) out.push("  " + PRESETS[x.lvl].n[0].padEnd(8) + f1(x.s.fps).padStart(6) + " fps  " + f1(x.s.low).padStart(6) + " fps  " + f0(x.s.max).toString().padStart(4) + " ms");
      out.push("Empfehlung: " + PRESETS[benchPick(r.res)].n[0]);
    }
    if (P) out.push("Spieler: Leben " + f0(P.hp) + "/" + f0(P.hpMax) + " · Waffen " + ["a1", "a2", "s1", "s2"].map(s => P.slots[s] ? P.slots[s].id : "–").join(", "));
    const errs = (D.old || []).concat(D.errors);
    out.push("Fehler: " + (errs.length ? errs.length : "keine"));
    for (const e of errs.slice(-12)) out.push("  " + e.d + " " + e.t + " · " + e.m + (e.n > 1 ? " (×" + e.n + ")" : "") + (e.at ? " @ " + e.at : "") + " · " + e.s + (e.st ? "\n      " + e.st : ""));
    if (D.notes.length) out.push("Hinweise: " + D.notes.slice(-6).join(" | "));
    out.push("Einstellungen: Wackeln " + f0(S.shake * 100) + " % · Blitze " + onoff(S.flashes) + " · Zahlen " + onoff(S.showDmg) + " · Sprache " + S.lang + " · Touch " + f0(S.touchSize * 100) + " %");
    return out.join("\n");
  }
  /* Kurzbericht nur mit Fehlern und Technik (ohne Messung) */
  D.quick = () => report("quick", {});

  /* ======================= Bildratengrenze & Automatik einhängen ======================= */
  Z.frameGate = function (t) {
    const cap = Z.gq.fpsCap || Z.gq.autoCap; if (!cap) return true;
    const per = 1000 / cap;
    if (Z._lastDraw && t - Z._lastDraw < per - 1.5) return false;
    Z._lastDraw = Z._lastDraw && t - Z._lastDraw < per * 2 ? Z._lastDraw + per : t;
    return true;
  };
})();
