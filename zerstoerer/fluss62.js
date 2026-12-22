/* Ezekiel – The Destroyer · W62 Fluss: schneller Weg zurück ins Spiel nach dem Tod, Boss-Lebensbalken mit Nachlauf (fluss62.js, nur angehängt)

   1) „Sofort neu aufbrechen“ im Todesfenster (auch nach „Umkehren“). Der Knopf ruft denselben Abschluss wie „Ins Lager“
      (ui.actions.toCamp → ganze Z.backToCamp-Kette: Spielbericht, Weltkarte, Ziele/Erfolge, Tagesgesetze, Tiefe, Speichern),
      überspringt dabei nur Darstellung: den Lauf-Rückblick (run._rbShown – seine Werte wurden schon beim Tod verbucht),
      die Kapitelseite der Lagerrückkehr (wie die Einstellung „Schnellstart“, nur für diesen einen Aufruf) und den Laufweg
      im Lager. Das Lager wird wie immer geladen (frischer Held, Lager-Haken laufen), danach startet Z.startRun() mit der
      zuletzt gewählten Ausrüstung (Held, Paket, Pakte aus Z.meta wie beim letzten Aufbruch) – alles unter einer Überblendung.
      Nicht angeboten: Online-Koop (Gast und Gastgeber – die Sitzung führt der Gastgeber über das Lager), Bossrausch,
      Tagesprüfung, Tiefe (eigene Regeln), Sieg-Fenster, erster Lauf überhaupt (dann einmal regulär ins Lager). Lokaler Koop: ja (Spieler 2 wird im Lager wie gewohnt geheilt).
      Eingabe: Tastatur R, Controller Y – erst nach 0,6 s und nach einem frischen Druck (wer beim Sterben Trank/Waffe 2
      hämmert, landet nicht versehentlich im nächsten Lauf). Touch/Maus: Knopf antippen.
   2) Boss-Lebensbalken: verzögerter Nachlauf-Balken (heller Glutstreifen, hält kurz und rutscht dann nach), sanftes
      Einblenden beim Auftritt, Glut-Puls unter 25 %. Name, Beiname, Phasenmarken und Phasennamen kommen weiter aus
      ui.js/bossphasen.js (Marken an den echten Phasengrenzen). Liest nur Z.boss.hp/hpMax – im Online-Koop beim Gast
      aus dem übertragenen Bosszustand. Kein Blau. Prüfhilfe: Z.fluss62.
   Spielwerte unverändert. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.fluss62) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const jetzt = () => performance.now();
  const ST = { neu: 0, letzte: null, blockiert: null };

  /* ======================= 1) SOFORT NEU AUFBRECHEN ======================= */
  function grund() {
    const run = Z.run, lv = Z.level;
    if (!run || !lv) return "kein Lauf";
    if (lv.hub) return "Lager";
    if (((Z.meta && Z.meta.runs) | 0) < 2) return "erster Lauf"; /* nach dem allerersten Lauf führt der Weg einmal durchs Lager (Händler, Ausbau, Geschichte) */
    const os = Z.online && Z.online.S; if (os && (os.role || os.playing)) return "online";
    if (run.w21rausch || (Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv())) return "bossrausch";
    if (run.w38tag) return "tagespruefung";
    if (run.w38tiefe) return "tiefe";
    if (typeof Z.startRun !== "function" || typeof Z.backToCamp !== "function") return "fehlt";
    return "";
  }
  let sofort = null; /* { t0 } während des Neustarts */
  function neu() {
    if (sofort) return;
    const g = grund(); if (g) { ST.blockiert = g; return; }
    const act = Z.ui && Z.ui.actions; if (!act || typeof act.toCamp !== "function") return;
    sofort = { t0: jetzt(), run: Z.run };
    try { Z.run._rbShown = true; } catch (_) {} /* Rückblick-Fenster überspringen (Werte sind beim Tod/Umkehren schon verbucht) */
    try { act.toCamp(); } catch (e) { console.error("W62 Fluss", e); sofort = null; }
  }
  /* Außenschicht um Z.backToCamp: bei „sofort“ die ganze Kette laufen lassen, nur ohne Kapitelseite, und danach gleich starten */
  function backSchicht(a, weiter) {
    const s = sofort; if (!s) return weiter(a);
    const self = this, ui = Z.ui;
    const ausfuehren = () => {
      const S = Z.settings || {}, qs = S.schnellstart, f0 = ui.fade, sv0 = Z.saveSettings;
      let gesp = false;
      S.schnellstart = true; ui.fade = fn => fn();
      if (typeof sv0 === "function") Z.saveSettings = function () { gesp = true; S.schnellstart = qs; try { return sv0.apply(this, arguments); } finally { S.schnellstart = true; } };
      let ok = false;
      try {
        weiter.call(self, a);                              /* Abschluss + Lager laden (synchron, Überblendung abgeschaltet) */
        if (Z.level && Z.level.hub && Z.player && !Z.player.dead) { Z.startRun(); ok = !!(Z.run && Z.level && !Z.level.hub); }
      } catch (e) { console.error("W62 Fluss", e); }
      finally {
        S.schnellstart = qs; ui.fade = f0; if (typeof sv0 === "function") Z.saveSettings = sv0;
        if (gesp) try { Z.saveSettings(); } catch (_) {}
      }
      ST.neu++; ST.letzte = { ms: Math.round(jetzt() - s.t0), ok: ok, area: Z.level ? Z.level.id : null };
      sofort = null;
      if (ok) setTimeout(() => { try { Z.ui.toast && Z.ui.toast(L(["Neuer Lauf – die Ballade geht weiter.", "New run – the ballad goes on."]), 1800); } catch (_) {} }, 500);
    };
    try { (ui && ui.fade ? ui.fade : f => f())(ausfuehren); } catch (e) { console.error("W62 Fluss", e); sofort = null; return weiter(a); }
  }

  /* Knopf ins Todesfenster */
  let knopf = null, scharfAb = 0, padAlt = null;
  const geraet = () => { const i = Z.input || {}; return i.device || ""; };
  function taste() { const d = geraet(); return d === "pad" ? "Y" : d === "touch" ? "" : "R"; }
  function einbauen() {
    const m = document.getElementById("modal"); if (!m) return;
    const box = m.querySelector(".todfenster"), camp = box && box.querySelector('[data-act="toCamp"]');
    if (!camp || box.querySelector('[data-act="f62Neu"]')) return;
    if (grund()) return;
    const b = document.createElement("button");
    b.dataset.act = "f62Neu"; b.className = "f62-neu"; b.type = "button";
    const k = taste();
    b.innerHTML = '<span class="f62-glut"></span>' + esc(L(["Sofort neu aufbrechen", "Set out again"])) + (k ? ' <span class="f62-k">' + esc(k) + "</span>" : "");
    b.title = L(["Lauf abschließen und gleich am Lagertor neu beginnen", "Finish the run and start again at the camp gate"]);
    camp.after(b);
    knopf = b; scharfAb = jetzt() + 600; padAlt = null;
    b.classList.add("f62-warten"); setTimeout(() => { if (knopf === b) b.classList.remove("f62-warten"); }, 600);
  }
  function offen() { return !!(knopf && knopf.isConnected && !sofort); }
  function scharf() { return offen() && jetzt() >= scharfAb && !(Z.input && Z.input.capture); }
  addEventListener("keydown", e => {
    if (e.code !== "KeyR" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !offen()) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.preventDefault(); e.stopPropagation();
    if (scharf()) neu();
  }, true);
  function padTick() {
    if (!offen()) { padAlt = null; if (knopf && !knopf.isConnected) knopf = null; /* W110: geschlossenes Todesfenster nicht festhalten (≈ 45 Elemente samt Siegelbild blieben bis zum nächsten Tod im Speicher) */ return; }
    { const k = taste(), el = knopf.querySelector(".f62-k"); if ((el ? el.textContent : "") !== k) { if (el) el.remove(); if (k) { const n = document.createElement("span"); n.className = "f62-k"; n.textContent = k; knopf.appendChild(n); } } } /* Gerät gewechselt: Tastenhinweis mitziehen */
    let ps = []; try { ps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (_) {}
    const jetztGedrueckt = {};
    for (let i = 0; i < (ps ? ps.length : 0); i++) {
      const g = ps[i]; if (!g || !g.buttons || !g.connected) continue;
      try { if (Z.koopSkipPad && Z.koopSkipPad(g)) continue; } catch (_) {}
      jetztGedrueckt[i] = !!(g.buttons[3] && g.buttons[3].pressed);
    }
    if (padAlt === null || !scharf()) { padAlt = jetztGedrueckt; return; } /* erst nach dem Scharfwerden zählt ein frischer Druck */
    for (const i in jetztGedrueckt) if (jetztGedrueckt[i] && !padAlt[i]) { padAlt = jetztGedrueckt; neu(); return; }
    padAlt = jetztGedrueckt;
  }

  /* ======================= 2) BOSS-LEBENSBALKEN ======================= */
  const BB = { nach: 1, halt: 0, boss: "", sicht: false, tief: false, el: null, t: 0 };
  function bossTick() {
    const bar = document.getElementById("bossbar"), bb = bar && bar.querySelector(".bbar"); if (!bb) return;
    if (!BB.el || !BB.el.isConnected) {
      BB.el = document.createElement("div"); BB.el.className = "f62-nach"; bb.insertBefore(BB.el, bb.firstChild);
    }
    const sicht = !bar.hidden, b = Z.boss;
    const hp = b && b.hpMax > 0 && isFinite(b.hp) ? Math.max(0, Math.min(1, b.hp / b.hpMax)) : 0;
    const t = jetzt(), dt = Math.min(0.1, Math.max(0, (t - (BB.t || t)) / 1000)); BB.t = t;
    const kennung = b ? String(b.id || (b.def && b.def.id) || "") + "|" + (Z.level ? Z.level.id : "") : ""; /* nicht die Objekt-Identität: beim Online-Gast kommt der Boss je Abgleich neu an */
    if (sicht && (!BB.sicht || kennung !== BB.boss)) { /* Auftritt oder neuer Boss: Nachlauf auf vollen Stand, sanft einblenden */
      BB.boss = kennung; BB.nach = hp; BB.halt = 0; BB.ein = (BB.ein | 0) + 1;
      bar.classList.remove("f62-ein"); void bar.offsetWidth; bar.classList.add("f62-ein");
    }
    BB.sicht = sicht; if (!sicht) return;
    if (hp >= BB.nach) { BB.nach = hp; BB.halt = 0.5; }
    else if (BB.halt > 0) BB.halt -= dt;
    else BB.nach = Math.max(hp, BB.nach - dt * Math.max(0.22, (BB.nach - hp) * 2.4));
    BB.el.style.width = (BB.nach * 100).toFixed(2) + "%";
    const tief = hp > 0 && hp <= 0.25; if (tief !== BB.tief) { BB.tief = tief; bar.classList.toggle("f62-tief", tief); }
  }

  /* ======================= Takt, Anmeldung, Stil ======================= */
  function takt() { try { padTick(); } catch (e) { console.error("W62 Fluss", e); } try { bossTick(); } catch (e) { console.error("W62 Fluss", e); } requestAnimationFrame(takt); }
  function wire() {
    const ui = Z.ui, m = document.getElementById("modal");
    if (!ui || !ui.actions || !m || !Z.haken || typeof Z.backToCamp !== "function") return setTimeout(wire, 60);
    ui.actions.f62Neu = () => { if (jetzt() >= scharfAb) neu(); };
    Z.haken.aussen("backToCamp", "w62fluss", backSchicht);
    new MutationObserver(() => { try { einbauen(); } catch (e) { console.error("W62 Fluss", e); } }).observe(m, { childList: true, subtree: true });
    requestAnimationFrame(takt);
  }
  const css = document.createElement("style");
  css.textContent = [
    ".todfenster .knoepfe .f62-neu{position:relative;overflow:hidden;background:linear-gradient(#5a2410,#3a160c);color:#ffe2b0;border-color:#c8782c;box-shadow:0 0 0 1px #000,0 0 14px rgba(255,140,50,.35)}",
    ".todfenster .knoepfe .f62-neu:hover,.todfenster .knoepfe .f62-neu:focus{background:linear-gradient(#7a3414,#4a1c0c);color:#fff0d0;border-color:#ffb060}",
    ".f62-neu .f62-glut{position:absolute;left:0;right:0;bottom:0;height:2px;background:linear-gradient(90deg,transparent,#ffb060,#ffd890,#ffb060,transparent);opacity:.8;animation:f62glut 2.4s ease-in-out infinite}",
    "@keyframes f62glut{0%,100%{opacity:.35}50%{opacity:.95}}",
    ".f62-neu .f62-k{display:inline-block;min-width:1.4em;margin-left:6px;padding:0 5px;border:1px solid #c8a060;border-radius:4px;background:rgba(0,0,0,.35);color:#ffd890;font:700 .85em var(--fb,sans-serif);line-height:1.4;transition:opacity .3s}",
    ".f62-neu.f62-warten .f62-k{opacity:.35}",
    "#bossbar .bbar .f62-nach{position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(#fff0c8,#ffc870 50%,#c8782c);opacity:.85;pointer-events:none}",
    "#bossbar #bossfill{position:relative;z-index:1}",
    "#bossbar .bbar .phmark{z-index:2}",
    "#bossbar.f62-ein #bossname,#bossbar.f62-ein .bbar{animation:f62ein .7s cubic-bezier(.2,.8,.3,1) both}",
    "#bossbar.f62-ein .bbar{animation-delay:.12s}",
    "@keyframes f62ein{0%{opacity:0;transform:translateY(-8px);filter:brightness(2.2)}60%{opacity:1;filter:brightness(1.3)}100%{opacity:1;transform:none;filter:none}}",
    "#bossbar.f62-tief .bbar{animation:f62tief 1.1s ease-in-out infinite}",
    "@keyframes f62tief{0%,100%{box-shadow:0 0 0 1px var(--eisen3,#3a2a22),0 0 0 2px #000,0 2px 8px rgba(0,0,0,.6),inset 0 2px 4px rgba(0,0,0,.7)}50%{box-shadow:0 0 0 1px #c8782c,0 0 0 2px #000,0 0 14px rgba(255,120,40,.65),inset 0 2px 4px rgba(0,0,0,.7)}}",
    "@media (prefers-reduced-motion:reduce){#bossbar.f62-ein #bossname,#bossbar.f62-ein .bbar,#bossbar.f62-tief .bbar,.f62-neu .f62-glut{animation:none}}"
  ].join("\n");
  document.head.appendChild(css);
  wire();

  Z.fluss62 = { neu: neu, grund: grund, stand: () => ({ neu: ST.neu, letzte: ST.letzte, blockiert: ST.blockiert, knopf: offen(), scharf: scharf(), nach: BB.nach, ein: BB.ein | 0 }) };
})();
