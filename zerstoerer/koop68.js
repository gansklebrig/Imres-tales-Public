/* Glut und Asche · W68 Koop: Spieler 2 am selben Gerät bekommt eigene Hinweise und darf Begegnungen auslösen (koop68.js)
   Befund: Die Einstiegshinweise (einstieg64.js) gelten nur für Ezekiel (Spieler 1) und zeigen dessen Tasten. Spieler 2
   (zweiter Controller oder zweite Tastaturhälfte) erfuhr nie, welche Taste bei ihm angreift, ausweicht oder benutzt.
   Die W61-Begegnungen Rex, Barradins Lied und Buppidos Gabe reagierten nur auf Ezekiels Benutzen-Taste.
   Hier, klein und nur lokal:
     · Hinweis am Rand (rechts unten, in der Farbe der Figur) mit den Tasten von Spieler 2 – höchstens einer zugleich:
       start (laufen/springen, nach dem Einstieg), angriff (Gegner nah), rolle (Gegner holt in der Nähe aus),
       faeh (erste Fähigkeit, Gegner nah) – je Spielstand nur, bis Spieler 2 die Aktion einmal ausgeführt hat
       (Z.meta.e64.p2) – und benutzen (Spieler 2 steht an etwas Benutzbarem: Begegnung, Gefährte im Durchgang, Hebel …;
       zeigt dann die Beschriftung mit seiner Taste, so lange er davorsteht).
     · Spieler 2 löst Rex/Lied/Gabe aus: Z.begegnung.p2Use (koop.js ruft es bei seinem Benutzen) fragt danach auch
       Z.vielfalt61.p2Use; Lied und Gabe öffnen das Fenster, das Spieler 2 mit seinem Gerät bedient (W39 menuP2).
   Online (Gastgeber wie Gast) bleibt alles hier aus – dort gilt weiter der Abgleich aus online.js/begegnung38.js.
   Einstellung „Einstiegshilfen“ (Z.settings.einstieg64) schaltet die Hinweise mit ab. Kein Blau.
   Prüfhilfe: Z.koop68.{jetzt(), erledigt(id), reset()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.koop68 || !Z.koop) return;
  const K = Z.koop, inp = Z.input, L = v => Z.L(v);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  /* ---------- Spieler 2 löst W61-Begegnungen aus (wie W38) ---------- */
  function verdrahten() {
    const B = Z.begegnung;
    if (!B || typeof B.p2Use !== "function") return setTimeout(verdrahten, 200);
    if (B.p2Use._k68) return;
    const b0 = B.p2Use;
    const h = function (P) {
      if (b0.apply(this, arguments)) return true;
      const V = Z.vielfalt61;
      try { return !!(V && typeof V.p2Use === "function" && V.p2Use(P)); } catch (e) { console.error("W68 Koop", e); return false; }
    };
    h._k68 = true; B.p2Use = h;
  }
  verdrahten();

  /* ---------- Zustand ---------- */
  const online = () => { const S = Z.online && Z.online.S; return !!(S && (S.playing || S.role)); };
  const lokal = () => !!(K.p2 && K.src && K.src.kind !== "net" && !K.choose && !online());
  const eingeschaltet = () => !Z.settings || Z.settings.einstieg64 !== false;
  function ST() {
    const m = Z.meta || (Z.meta = {});
    let s = m.e64; if (!s || typeof s !== "object" || Array.isArray(s)) s = m.e64 = {};
    if (!s.p2 || typeof s.p2 !== "object" || Array.isArray(s.p2)) s.p2 = {};
    return s.p2;
  }
  const erledigt = id => !!ST()[id];
  function abhaken(id) { const s = ST(); if (s[id]) return; s[id] = 1; try { Z.saveMeta && Z.saveMeta(); } catch (_) {} }

  /* ---------- Tasten von Spieler 2 ---------- */
  function taste(a) {
    try {
      if (K.src && K.src.kind === "pad") return inp.padButtonName(inp.padOf(a));
      const c = K.keys && K.keys[a]; return c ? inp.keyName(c) : "–";
    } catch (_) { return a; }
  }
  const kappe = a => '<span class="k68k">' + esc(taste(a)) + "</span>";

  /* ---------- Beobachtung ---------- */
  const nahe = (P, x, y, rx, ry) => Math.abs(P.x + P.w / 2 - x) < rx && Math.abs(P.y + P.h / 2 - y) < ry;
  const istVor = e => (e.act && e.act.phase === "pre") || e.tele > 0 || (e.mv && e.mv.stage === "pre");
  const gegner = () => (Z.enemies || []).filter(e => !e.dead && !e.hidden && !e.dummy && !(e.def && e.def.boss));
  const bossKampf = () => !!(Z.boss && !Z.bossDefeated);
  const imLauf = () => !!(Z.run && Z.level && !Z.level.hub);
  let seitJoin = 0, lastP2 = null, cur = null, curT = 0, el = null;

  /* Etwas Benutzbares vor Spieler 2: Beschriftung oder null */
  function benutzbar(P) {
    const fuss = (x, y, r) => Math.abs(P.x + P.w / 2 - x) < r && Math.abs(P.y + P.h - y) < 30;
    try {
      const V = Z.vielfalt61, o = V && V.state && V.state().ev;
      if (o && o.st === "warte" && fuss(o.x, o.y, 26)) {
        if (o.k === "rex") return L(["Rex buddeln lassen", "Let Rex dig"]);
        if (o.k === "lied") return L(["Barradin um ein Lied bitten", "Ask Barradin for a song"]);
        if (o.k === "buppido") return L(["Buppidos Götzenbild", "Buppido's idol"]);
      }
    } catch (_) {}
    try {
      const B = Z.begegnung, o = B && B.ev && B.ev();
      if (o && o.lv === Z.level && o.st === "warte" && fuss(o.x, o.y, 26)) return L((B.NAME && B.NAME[o.k]) || ["Benutzen", "Use"]);
    } catch (_) {}
    /* frei platzierte Dinge (Gefährte im Durchgang, Hebel, Schrein …): das nächste, wie die Benutzen-Suche in spiel.js */
    let best = null, bd = 1e9;
    for (const o of Z.interacts || []) {
      try {
        if (o.off || (o.ok && !o.ok()) || typeof o.label !== "function") continue;
        const d = Math.abs(P.x + P.w / 2 - o.x);
        if (d < (o.r || 26) && Math.abs(P.y + P.h - o.y) < 34 && d < bd) { bd = d; best = o; }
      } catch (_) {}
    }
    try { const t = best && best.label(); if (t) return String(t); } catch (_) {}
    return null;
  }

  function waehlen(P) {
    const c = [];
    if (!P || P.down || P.dead) return null;
    const ch = (K.CH && K.CH[P.ch]) || null;
    const nah = gegner().find(e => e.aware !== false && nahe(P, e.x + e.w / 2, e.y + e.h / 2, 190, 90));
    if (imLauf() && !erledigt("rolle")) {
      const e = gegner().find(e => istVor(e) && e.aware !== false && nahe(P, e.x + e.w / 2, e.y + e.h / 2, 120, 70));
      if (e) c.push({ id: "rolle", t: kappe("roll") + " " + esc(L(["Ausweichen", "Dodge"])), u: L(["Während der Rolle trifft dich nichts.", "Nothing hits you mid-roll."]) });
    }
    if (imLauf() && !erledigt("angriff") && nah) c.push({ id: "angriff", t: kappe("a1") + " " + esc(L(["Angreifen", "Attack"])), u: ch && ch.ab ? L(ch.ab.a1) : "" });
    const b = benutzbar(P);
    if (b) c.push({ id: "benutzen", t: kappe("use") + " " + esc(b), u: "", immer: true });
    if (imLauf() && !erledigt("faeh") && nah && P.cd && !(P.cd.s1 > 0)) c.push({ id: "faeh", t: kappe("s1") + " " + esc(ch && ch.ab ? L(ch.ab.s1) : L(["Fähigkeit", "Skill"])), u: L(["Lädt sich danach von selbst wieder auf.", "Recharges on its own afterwards."]) });
    if (!erledigt("start") && seitJoin < 9) c.push({ id: "start", t: kappe("left") + kappe("right") + " " + esc(L(["Laufen", "Move"])) + " · " + kappe("jump") + " " + esc(L(["Springen", "Jump"])), u: L(["Spieler 2 – deine Tasten. Benutzen: ", "Player 2 – your keys. Use: "]) + taste("use") });
    return c[0] || null;
  }

  /* Ausgeführt? (Zustand von Spieler 2, nicht Tasten – die verbraucht koop.js schon im selben Schritt) */
  function pruefen(P) {
    if (!P) return;
    if (P.rollT > 0) abhaken("rolle");
    if (P.act && ["bow", "shot", "whip", "stab", "claw"].indexOf(P.act.type) >= 0) abhaken("angriff");
    if (P.cd && (P.cd.s1 > 0 || P.cd.s2 > 0)) abhaken("faeh");
    if (!erledigt("start") && (seitJoin > 8 || (!P.onGround && Math.abs(P.vx) > 20))) abhaken("start");
  }

  /* ---------- Anzeige ---------- */
  const CSS = "#k68{position:fixed;right:14px;bottom:24%;z-index:12;pointer-events:none;max-width:min(46vw,360px);padding:6px 12px 7px 10px;border-radius:7px;" +
    "background:linear-gradient(rgba(40,22,18,.94),rgba(20,11,12,.94));border:1px solid #7a5a32;border-left:4px solid var(--k68c,#7ab050);" +
    "box-shadow:0 0 0 1px rgba(0,0,0,.7),0 6px 18px rgba(0,0,0,.5);color:#f4e6c8;font:700 clamp(13px,1.3vw,17px)/1.25 'Alegreya Sans','Trebuchet MS',sans-serif;" +
    "opacity:0;transition:opacity .22s;text-align:left}" +
    "#k68.an{opacity:1}" +
    "#k68 .k68w{display:block;font-size:.72em;font-weight:800;letter-spacing:.04em;color:var(--k68c,#7ab050);margin-bottom:2px}" +
    "#k68 small{display:block;margin-top:2px;font-weight:500;font-size:.78em;color:#d8c4a0}" +
    "#k68 .k68k{display:inline-block;min-width:1.6em;text-align:center;padding:0 6px;margin-right:2px;border-radius:5px;background:linear-gradient(#3a2a1e,#1e140e);" +
    "border:1px solid #e8b860;box-shadow:inset 0 -2px 0 rgba(0,0,0,.5);color:#ffe2a0;font:800 .92em/1.35 'Alegreya Sans',sans-serif}";
  function box() {
    if (el) return el;
    if (!document.getElementById("k68-stil")) { const st = document.createElement("style"); st.id = "k68-stil"; st.textContent = CSS; document.head.appendChild(st); }
    el = document.createElement("div"); el.id = "k68"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.appendChild(el);
    return el;
  }
  function zeigen(h, P) {
    const e = box(), ch = (K.CH && P && K.CH[P.ch]) || null;
    const html = '<span class="k68w">P2 · ' + esc(ch ? ch.n : "") + "</span>" + h.t + (h.u ? "<small>" + esc(h.u) + "</small>" : "");
    if (e._h !== html) { e.innerHTML = html; e._h = html; }
    if (ch) e.style.setProperty("--k68c", ch.col);
    if (!e.classList.contains("an")) e.classList.add("an");
  }
  function aus() { if (el && el.classList.contains("an")) el.classList.remove("an"); cur = null; curT = 0; }

  let taktAt = 0, lastLv = null; /* W70 */
  /* läuft das Spiel nicht weiter (Titel, Pause ohne Spieltakt), verschwindet der Hinweis von selbst */
  setInterval(() => { if (cur && performance.now() - taktAt > 400) aus(); }, 250);
  function takt(dt) {
    taktAt = performance.now();
    const P = K.p2;
    if (P !== lastP2) { lastP2 = P; seitJoin = 0; aus(); }
    /* W70: neues Gebiet → alter Hinweis (z. B. „Gedenkstein“ aus dem Lager) nicht in die nächste Karte mitnehmen */
    if (Z.level !== lastLv) { lastLv = Z.level; aus(); }
    if (!P || !lokal() || !eingeschaltet()) { aus(); return; }
    seitJoin += dt;
    pruefen(P);
    const ui = Z.ui;
    if (Z.paused || (ui && (ui.modalOpen || ui.choiceActive)) || bossKampf() || !Z.level) { aus(); return; }
    const h = waehlen(P);
    /* kurz stehen lassen, damit nichts flackert (außer die Aktion ist erledigt) */
    if (cur && h && h.id !== cur.id && curT < 1.2 && (cur.immer || !erledigt(cur.id))) { curT += dt; return; }
    if (!h) { if (cur && curT < 0.6 && cur.immer) { curT += dt; return; } aus(); return; }
    if (!cur || cur.id !== h.id) { cur = h; curT = 0; } else { cur = h; curT += dt; }
    if (Z.takt104 && !Z.takt104.frage("k68", h.id)) { if (el && el.classList.contains("an")) el.classList.remove("an"); return; } // W104: ein anderer Lern-Hinweis steht – kurz warten
    zeigen(h, P);
  }
  if (Z.haken) Z.haken.nach("updatePlayer", "k68-koop", (r, a) => { try { if (a[0] === Z.player) takt(Math.min(0.1, +a[1] || 0)); } catch (e) { console.error("W68 Koop", e); } });

  Z.koop68 = {
    jetzt: () => (cur && el && el.classList.contains("an") ? cur.id : null),
    text: () => (el && el.classList.contains("an") ? el.textContent : ""),
    erledigt, reset: () => { const m = Z.meta && Z.meta.e64; if (m) m.p2 = {}; seitJoin = 0; aus(); }
  };
})();
