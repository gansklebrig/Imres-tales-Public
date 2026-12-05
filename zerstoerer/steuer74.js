/* Glut und Asche · W74 Steuerung: präziser, reaktionsschneller, verzeihender (steuer74.js)
   Gemessen vorher (Playwright, echte Tastatur-/Controller-Ereignisse, mess.py im Arbeitsordner):
   - Schwere Waffen (Riesenkeule: Ausholen 0,3 s + Schlag 0,12 s): ein zweiter Druck 120 ms nach dem ersten verfiel
     (Puffer 0,22 s lief während des Ausholens ab) → nur 1 von 2 Schlägen.
   - Sprung während des Ausholens gedrückt: verfiel (Sprungpuffer 0,15 s).
   - Rolle im Treffer-Taumel gedrückt (≥ 0,15 s vor dessen Ende): verfiel (Rollenpuffer 0,14 s).
   - Controller am schwachen Gerät (20 fps): ein kurzer Tipp (25 ms) zwischen zwei Bildern ging in 3 von 8 Fällen verloren.
   - Stick leicht geneigt (0,3 < Totzone 0,35) + Rolle: Rolle ging in die alte Blickrichtung statt zum Stick.
   Abhilfe (alles über Z.haken / inp.pollPad, kampf.js und kern.js bleiben unberührt):
   1) Eingaben vormerken (Z.settings.puffer74): Angriff/Fähigkeit, Sprung und Rolle, die während einer eigenen Aktion
      (Ausholen/Schlag/frühes Nachlaufen), im Taumel, beim Trinken, an der Kante oder kurz vor Rollenende gedrückt werden,
      bleiben gemerkt, bis die Aktion sie zulässt (höchstens 0,5 s / Sprung 0,4 s / Rolle 0,45 s) – je Taste ein Druck,
      kein Stapeln. Fähigkeiten in der Abklingzeit werden NICHT vorgemerkt (sonst lösten sie unerwartet später aus).
      Schild und Spannbogen (Halten-Waffen) bleiben unverändert. Rolle bricht Angriffs-Nachlauf/-Ausholen wie bisher ab.
   2) Controller-Feinabfrage (Z.settings.pad74): zwischen zwei Bildern wird der Controller alle 6 ms abgefragt – nur solange
      ein Controller verbunden ist und das Spiel läuft (keine Pause, kein Fenster, Tab sichtbar), sonst steht der Zeitgeber; ein Knopf,
      der dazwischen gedrückt (und schon wieder losgelassen) wurde, zählt als Druck im nächsten Bild – unabhängig von der
      Bildrate. Rolle mit leicht geneigtem Stick (ab 0,18, waagrecht überwiegend) rollt in Stick-Richtung.
   3) Nahkampf-Zielhilfe (Z.settings.ziel74, nur Touch/Controller, keine Richtung gedrückt): Schlag dreht zum nächsten
      Gegner, wenn vorn keiner in Reichweite ist, er aber hinter einem steht (bis 96 px); steht der Gegner vorn knapp
      außerhalb der Reichweite (bis 30 px), macht der Schlag einen etwas längeren Ausfallschritt (am Boden, ohne Wand).
   Einstellungen: Einstellungen → Abschnitt „Steuergefühl“ (drei Schalter, Standard an). Prüfhilfe: Z.steuer74.stand().
   Farbregel: kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.steuer74 || !Z.input || !Z.haken) return;
  const inp = Z.input, L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const S = () => Z.settings || {};
  for (const k of ["puffer74", "pad74", "ziel74"]) if (Z.settings && typeof Z.settings[k] !== "boolean") Z.settings[k] = true;
  const an = k => S()[k] !== false;
  const stat = { gehalten: 0, gehaltenAusgefuehrt: 0, padFang: 0, stickRolle: 0, drehen: 0, ausfall: 0 };

  /* ---------- 1) Eingaben vormerken ---------- */
  const MAXA = 0.5, MAXJ = 0.4, MAXR = 0.45;
  const HALTEN = { shield: 1, charge: 1, shieldDown: 1 };
  const holdWaffe = (P, s) => { const it = P.slots && P.slots[s]; const d = it ? Z.WEAPONS[it.id] : null; return !!(d && (d.kind === "shield" || (d.kind === "ranged" && d.shoot && d.shoot.charge))); };
  /* eigene Aktion blockiert gerade einen neuen Angriff/Fähigkeit in Platz s? */
  function aktBlock(P, s) {
    const a = P.act; if (!a || HALTEN[a.type]) return false;
    if (a.phase === "pre" || a.phase === "act") return true;
    if (a.phase === "post" && a.slot === s && a.def && a.t <= (a.def.post || 0.1) * 0.25) return true;
    return false;
  }
  function vorher(P, dt) {
    const st = P._w74 || (P._w74 = { age: {}, j: 0, r: 0, rollWar: false, act: null });
    if (!an("puffer74") || !P.buf || P.dead) return st;
    const zustand = P.hurtT > 0 || P.drinkT > 0 || !!P.ledge || !!P.grabbed;
    for (const s of ["a1", "a2", "s1", "s2"]) {
      if (inp.pressed[s]) { st.age[s] = 0; continue; }
      if (!(P.buf[s] > 0)) continue;
      st.age[s] = (st.age[s] || 0) + dt;
      if (st.age[s] > MAXA || holdWaffe(P, s)) continue;
      const block = zustand || aktBlock(P, s);
      /* Fähigkeit in Abklingzeit: nicht vormerken */
      if (s[0] === "s" && P.cd && P.cd[s] > 0 && !block) continue;
      if (block) { P.buf[s] += dt; stat.gehalten++; st.mark = true; }
    }
    if (inp.pressed.jump) st.j = 0;
    else if (P.jumpBuf > 0) {
      st.j += dt;
      const a = P.act, blockJ = P.hurtT > 0 || P.diveRec > 0 || !!(a && !HALTEN[a.type] && a.phase !== "post");
      if (blockJ && st.j <= MAXJ && !P.climbing) { P.jumpBuf += dt; stat.gehalten++; st.mark = true; }
    }
    if (inp.pressed.roll) st.r = 0;
    else if (P.buf.roll > 0) {
      st.r += dt;
      const a = P.act, blockR = P.hurtT > 0 || !!P.ledge || (P.rollT > 0 && P.rollT < 0.2) || P.rollCd > 0 || !!(a && a.dash && a.phase === "act");
      if (blockR && st.r <= MAXR) { P.buf.roll += dt; stat.gehalten++; st.mark = true; }
    }
    return st;
  }

  /* ---------- 2) Controller: Stick-Neigung für die Rollrichtung ---------- */
  function stickX() {
    const p = inp.lastPad; if (!p || inp.device !== "pad" || !p.axes) return 0;
    try { const g = navigator.getGamepads && navigator.getGamepads()[p.index]; const q = g && g.connected ? g : p; const ax = +q.axes[0] || 0, ay = +q.axes[1] || 0;
      return Math.abs(ax) >= 0.18 && Math.abs(ax) > Math.abs(ay) * 0.5 ? (ax > 0 ? 1 : -1) : 0; } catch (_) { return 0; }
  }

  /* ---------- 3) Nahkampf-Zielhilfe ---------- */
  function los(P, e) { try { const w = Z.world; return !w || !w.los || w.los(P.x + P.w / 2, P.y + 10, e.x + e.w / 2, e.y + e.h / 2); } catch (_) { return true; } }
  function zielhilfe(P) {
    const a = P.act; if (!a || a.type !== "melee" || a.bash || a.fromLadder || !a.def || !a.def.box || a.def.spin || a.def.up) return (stat.letzt = "art");
    if (inp.held.left || inp.held.right) return (stat.letzt = "richtung");
    if (!(inp.device === "pad" || inp.device === "touch")) return (stat.letzt = "geraet");
    const box = a.def.box, cx = P.x + P.w / 2, fy = P.y + P.h;
    const reach = box[0] + box[2]; /* Vorderkante des Treffers ab Körpermitte */
    let vorn = null, vd = 1e9, hinten = null, hd = 1e9;
    for (const e of Z.enemies || []) {
      if (!e || e.dead || e.hidden || e.ghost) continue;
      const ecx = e.x + e.w / 2, dy = (e.y + e.h / 2) - (fy - box[3] / 2);
      if (Math.abs(dy) > Math.max(30, box[3] / 2 + e.h / 2)) continue;
      const dx = ecx - cx, side = dx >= 0 ? 1 : -1, gap = Math.abs(dx) - e.w / 2; /* Abstand Mitte → nahe Kante des Gegners */
      if (side === P.face) { if (gap < vd && gap <= reach + 30 && los(P, e)) { vd = gap; vorn = e; } }
      else if (gap < hd && gap <= 96 && los(P, e)) { hd = gap; hinten = e; }
    }
    if ((!vorn || vd > reach) && hinten && (!vorn || hd + 10 < vd)) {
      P.face = -P.face; stat.drehen++; vorn = hinten; vd = hd;
    }
    if (vorn && vd > reach - 2 && vd <= reach + 30 && P.onGround && !a.def.dash) {
      const extra = Math.min(26, vd - reach + 6);
      /* Ausfallschritt (kampf.js: 0,09 s, in den letzten 0,08 s linear auslaufend ≈ 0,05 s × Tempo); der Treffer prüft nur
         im Schlag (oft 0,06–0,08 s) → Strecke soll schon nach ~0,035 s geschafft sein: Tempo um extra/0,035 erhöhen */
      const lunge = (a.def.lunge || 0) + extra / 0.035;
      a.def = Object.assign({}, a.def, { lunge: Math.min(720, lunge) }); a.w74 = extra; stat.ausfall++;
    }
    stat.letzt = "ok:" + (vorn ? Math.round(vd) : "-") + "/" + Math.round(reach) + (P.onGround ? "" : ":luft");
  }

  Z.haken.aussen("updatePlayer", "w74-steuer", function (a, weiter) {
    const P = a[0], dt = +a[1] || 0;
    if (!P || P !== Z.player || P.dead) return weiter(a);
    let st = null, roll0 = P.rollT > 0, act0 = P.act;
    try { st = vorher(P, dt); } catch (e) { console.error("W74", e); }
    const r = weiter(a);
    try {
      /* Rolle gestartet, keine Richtung gedrückt, Stick leicht geneigt → in Stick-Richtung */
      if (!roll0 && P.rollT > 0 && an("pad74") && !inp.held.left && !inp.held.right) {
        const d = stickX();
        if (d && d !== P.rollDir) { P.rollDir = d; P.face = d; if (P.vx) P.vx = Math.abs(P.vx) * d; stat.stickRolle++; }
      }
      if (P.act && P.act !== act0 && an("ziel74")) zielhilfe(P);
      if (st && st.mark && P.act && P.act !== act0) { stat.gehaltenAusgefuehrt++; st.mark = false; }
    } catch (e) { console.error("W74", e); }
    return r;
  });

  /* ---------- 2) Controller-Feinabfrage zwischen den Bildern ---------- */
  const SPIEL = ["jump", "roll", "a1", "a2", "s1", "s2", "use", "potion"];
  let prevB = [], fang = {};
  const padDown = (p, i) => { const b = p && p.buttons && p.buttons[i]; return !!b && (b.pressed || b.value > 0.45); };
  function findPad() {
    try { const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of ps) if (g && g.connected && !(Z.koopSkipPad && Z.koopSkipPad(g))) return g; } catch (_) {}
    return null;
  }
  /* Takt nur, solange er gebraucht wird: Controller verbunden, Spiel läuft (keine Pause, kein Fenster, Tab sichtbar).
     Sonst steht der Zeitgeber (keine Weckungen, kein Akkuverbrauch); inp.pollPad startet ihn im nächsten Bild wieder. */
  let tim = null;
  const gebraucht = () => an("pad74") && !!inp.lastPad && !!Z.level && !Z.paused && !document.hidden && !(Z.ui && (Z.ui.modalOpen || Z.ui.choiceActive)) && !inp.capture;
  const stopp = () => { if (tim) { clearInterval(tim); tim = null; } prevB = []; };
  function takt() { if (!gebraucht() || !findPad()) { stopp(); return; } if (!tim) { const p = findPad(); prevB = p ? p.buttons.map((_, i) => padDown(p, i)) : []; tim = setInterval(feinAbfrage, 6); } }
  function feinAbfrage() {
    if (!gebraucht()) { stopp(); return; }
    const p = findPad(); if (!p) { stopp(); return; }
    const ruhe = !!(inp.capture || (Z.ui && (Z.ui.modalOpen || Z.ui.choiceActive)));
    const now = p.buttons.map((_, i) => padDown(p, i));
    if (!ruhe) for (const act of SPIEL) for (const b of [inp.pad[act], inp.pad2[act]]) if (b != null && now[b] && !prevB[b]) fang[act] = true;
    prevB = now;
  }
  addEventListener("gamepaddisconnected", () => { if (!findPad()) stopp(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopp(); });
  const poll0 = inp.pollPad;
  if (typeof poll0 === "function") inp.pollPad = function () {
    const r = poll0.apply(this, arguments);
    try {
      if (tim) feinAbfrage(); else prevB = [];
      takt();
      const ruhe = !!(inp.capture || (Z.ui && (Z.ui.modalOpen || Z.ui.choiceActive)));
      for (const act in fang) { if (fang[act] && !ruhe && !inp.pressed[act]) { inp.pressed[act] = true; inp.device = "pad"; stat.padFang++; } }
      fang = {};
    } catch (e) { console.error("W74", e); }
    return r;
  };

  /* ---------- Einstellungen: Abschnitt „Steuergefühl“ ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ZEILEN = [
    ["puffer74", ["Eingaben vormerken (Angriff, Sprung, Rolle während Schlag oder Taumel)", "Input buffer (attack, jump, roll during swings or stagger)"]],
    ["ziel74", ["Nahkampf-Zielhilfe (Touch/Controller: zum Gegner drehen, kurzer Ausfallschritt)", "Melee aim assist (touch/controller: turn to enemy, short lunge)"]],
    ["pad74", ["Controller-Feinabfrage (kurze Tipps auch bei wenig fps, Rolle folgt leichter Stickneigung)", "Precise controller polling (short taps at low fps, roll follows slight stick tilt)"]]
  ];
  function menue() {
    const ui = Z.ui; if (!ui || typeof ui.settings !== "function") return setTimeout(menue, 60);
    const s0 = ui.settings;
    ui.settings = function () {
      const r = s0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .einst"); if (!box || box.querySelector(".w74-steuer")) return r;
        const html = '<div class="w74-steuer"><b class="w74-kopf">' + esc(L(["Steuergefühl", "Control feel"])) + "</b>" + ZEILEN.map(z => '<label class="schalter"><input type="checkbox" data-w74="' + z[0] + '"' + (an(z[0]) ? " checked" : "") + "> " + esc(L(z[1])) + "</label>").join("") + "</div>";
        const aim = box.querySelector('[data-set="autoAim"]'), ziel = aim && aim.closest("label");
        if (ziel) ziel.insertAdjacentHTML("beforebegin", html); else box.insertAdjacentHTML("beforeend", html);
        box.querySelectorAll("[data-w74]").forEach(c => { c.onchange = () => { Z.settings[c.dataset.w74] = c.checked; Z.saveSettings && Z.saveSettings(); }; });
      } catch (e) { console.error("W74", e); }
      return r;
    };
  }
  menue();
  try { const st = document.createElement("style"); st.textContent = ".w74-steuer{display:flex;flex-direction:column;gap:.15em;margin:.35em 0;padding:.35em .5em;border-left:2px solid #b8742a;background:rgba(80,40,20,.18)} .w74-steuer .w74-kopf{font-size:.9em;color:#e8b070;letter-spacing:.04em}"; document.head.appendChild(st); } catch (_) {}

  Z.steuer74 = {
    stand: () => Object.assign({ puffer: an("puffer74"), pad: an("pad74"), ziel: an("ziel74") }, stat),
    zielhilfe: zielhilfe,
    fein: () => { if (gebraucht()) { if (!tim) tim = setInterval(feinAbfrage, 6); feinAbfrage(); } }, /* Prüfhilfe: Feinabfrage sofort ausführen */
    taktAktiv: () => !!tim
  };
})();
