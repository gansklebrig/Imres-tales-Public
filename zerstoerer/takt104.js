/* Glut und Asche · W104 Takt: Hinweis-Dramaturgie – eins nach dem anderen (takt104.js)
   Befund (erster Torhof-Besuch, neuer Spielstand, 1280×800): gleichzeitig standen Zielzeile, „📖 Neu: Gefahrenzeichen“,
   Omen-Meldung, Rex-Meldung, Fundkarte, „[E] Aufheben“, Einstiegshinweis „[J] Angreifen“ und Barradins Pop-up „Jedes
   Gebiet hat einen Ausgang …“ – 8 Texte; am Handy 3–4. ebenen99.js sorgt nur dafür, dass nichts überlappt.
   Abhilfe (nur in den ersten zwei Läufen, solange noch etwas zu lernen ist):
   1) Ein Taktgeber für alle Lern-Hinweise – Einstiegshinweis (einstieg64), Erste-Male-Pop-up (klar89), Koop-Hinweis
      (koop68), „📖 Neu“ (lexikon102). Jede Quelle fragt je Bild Z.takt104.frage(quelle, id); höchstens EINER steht.
      Reihenfolge nach Bedarf: Gefahr/Gegner nah (Ausholschlag, Trank, Angriff bei nahem Gegner, Falle, Schütze) >
      Waffe aufheben > Ziel/Ausgang > Rest > „Neu“. Zwischen zwei Hinweisen ≈ 0,9 s Ruhe. Was wartet, ist unsichtbar und
      seine Zeit steht (Pop-up, „Neu“, reine Erklärungen) – nichts verfällt ungesehen. Situatives (Rang ≥ 4: Gegner holt
      aus, Gegner nah, Falle) drängelt vor; der verdrängte Hinweis kommt danach weiter.
   2) Beiläufige Meldungen (Omen, Rex-Fund, Gold, Erfolge … – Rang ≤ 2, keine Warnungen, keine Antworten auf eine
      Handlung) warten im allerersten Lauf in den ersten 60 s, solange ein Lern-Hinweis steht oder ansteht bzw. das
      Gebiet gerade betreten wird; sie kommen einzeln in den Pausen (nichts verfällt).
   3) Betreten eines Gebiets (erste Läufe): Gebietsname → kurz Ruhe → Zielzeile blendet mit kurzem Glimmen ein →
      dann der erste Hinweis für das, was gerade gebraucht wird (Waffe in Reichweite, Gegner, sonst Barradins Ziel).
   4) Wiederkehrende (ab dem 3. Lauf oder alle Hinweise erledigt), Online-Spiel und Schalter aus: alles wie vorher,
      keine Verzögerung.
   Schalter Komfort → „Hinweise nacheinander“ (Z.settings.takt104, Standard an). Keine Spielwerte. Farben: Glut/Gold.
   Barradins Chronik-Zeile (atmo56) wartet in dieser Zeit ebenso (Z.takt104.haelt()).
   Prüfhilfe: Z.takt104.{stand(), an(), frage(q,id), k89(liste), haelt(), log()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.takt104 || !Z.ui) return;
  const L = v => Z.L(v), ui = Z.ui;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  if (Z.settings && typeof Z.settings.takt104 !== "boolean") Z.settings.takt104 = true;
  const schalter = () => !Z.settings || Z.settings.takt104 !== false;
  const online = () => { const S = Z.online && Z.online.S; return !!(S && (S.playing || S.role)); };
  const runs = () => (Z.meta && +Z.meta.runs) || 0;
  const jetzt = () => performance.now();

  /* ---------- Stil ---------- */
  const st = document.createElement("style"); st.id = "t104-stil";
  st.textContent = ".t104weg{opacity:0!important;visibility:hidden!important}" +
    "body.t104zielspaet #lx102ziel .lz{opacity:0!important;transition:none}" +
    "body.t104glanz #lx102ziel .lz{box-shadow:0 0 0 1px rgba(232,160,64,.9),0 0 14px rgba(255,170,60,.55);animation:t104glimm 1.1s ease-in-out 2}" +
    "@keyframes t104glimm{0%,100%{box-shadow:0 0 0 1px rgba(232,160,64,.5),0 0 6px rgba(255,170,60,.25)}50%{box-shadow:0 0 0 1px rgba(255,200,110,1),0 0 18px rgba(255,170,60,.75)}}" +
    "@media (prefers-reduced-motion:reduce){body.t104glanz #lx102ziel .lz{animation:none}}";
  document.head.appendChild(st);

  /* ---------- Wer ist neu? ---------- */
  const IDS64 = ["aufheben", "angriff", "rolle", "sprung", "trank", "tuer"];
  const IDS89 = ["ziel", "waffe", "gegner", "fern", "falle", "truhe", "schrein", "haendler", "faeh", "schrift"];
  let offenC = { t: -1e9, v: false };
  function offen() {
    const t = jetzt(); if (t - offenC.t < 1000 && t >= offenC.t) return offenC.v;
    let v = false;
    try { const E = Z.einstieg64; if (E && E.aktiv() && IDS64.some(id => !E.erledigt(id))) v = true; } catch (_) {}
    try { const K = Z.klar89; if (!v && K && runs() < 4 && !(Z.settings && Z.settings.hinweise === "keine") && IDS89.some(id => !K.erledigt(id))) v = true; } catch (_) {}
    offenC = { t, v }; return v;
  }
  /* Taktgeber an: Schalter an, nicht online, erste zwei Läufe (Z.meta.runs zählt beim Aufbruch), noch etwas zu lernen */
  const an = () => schalter() && !online() && runs() <= 2 && offen();
  const ersterLauf = () => schalter() && !online() && runs() <= 1 && offen();

  /* ---------- Rangfolge ---------- */
  const RANG = {
    e64: { trank: 5, rolle: 5, angriff: 4, aufheben: 3, staender: 3, sprung: 2.5, doppel: 2.5, tuer: 2, faeh: 1.5, schrift: 1.5, truhe: 1.5, splitter: 1, gold: 1 },
    k89: { fern: 3.95, falle: 3.95, gegner: 3.9, waffe: 3, ziel: 2, tod: 2, faeh: 1.5, schrift: 1.5, truhe: 1.2, schrein: 1.2, haendler: 1.2 },
    k68: { rolle: 5, angriff: 4, faeh: 1.5, start: 1.4, benutzen: 1.3 },
    neu: { neu: 0.5 }
  };
  const REIHE = { e64: 0, k89: 1, k68: 2, neu: 3 }; /* bei gleichem Rang */
  function gegnerNah() {
    const P = Z.player; if (!P) return false;
    const px = P.x + P.w / 2, py = P.y + P.h / 2;
    for (const e of Z.enemies || []) if (!e.dead && !e.hidden && !e.dummy && e.aware !== false && Math.abs(e.x + (e.w || 0) / 2 - px) < 200 && Math.abs(e.y + (e.h || 0) / 2 - py) < 100) return true;
    return false;
  }
  function rang(q, id) {
    const R = RANG[q] || {}; let r = R[id] != null ? R[id] : 1;
    if (q === "e64" && id === "angriff" && !gegnerNah()) r = 1.6; /* „Probier deine Waffe aus“ – ohne Gegner nicht dringend */
    return r;
  }
  const DRINGEND = 4, PAUSE = 0.9, FRISCH = 260;

  /* ---------- Zustand ---------- */
  const S = { halter: null, wunsch: {}, pause: 0, ank: null, log: [], stat: { fragen: 0, nein: 0, vor: 0, gehalten: 0, frei: 0, wechsel: 0 } };
  function protokoll(was) { S.log.push([Math.round(jetzt()), was]); if (S.log.length > 80) S.log.shift(); }
  function frisch(q) { const w = S.wunsch[q]; return !!w && jetzt() - w.t < FRISCH; }
  function ankunftSperrt() { return !!(S.ank && S.ank.stufe !== "fertig"); }
  /* Szene im Lager (Begrüßung als Sprechblase, Chronik-Karte): Lern-Hinweise warten, bis sie vorbei ist */
  function szene() {
    if (!Z.level || !Z.level.hub) return false;
    const bu = document.getElementById("bubble"), k = document.getElementById("w65karte");
    return !!((bu && !bu.hidden) || (k && !k.hidden));
  }
  function besser(a, b) { return !b || a.r > b.r + 1e-6 || (Math.abs(a.r - b.r) < 1e-6 && REIHE[a.q] < REIHE[b.q]); }
  function entscheide(q) {
    const H = S.halter;
    if (H && !frisch(H.q)) { protokoll("ende " + H.q + ":" + H.id); S.halter = null; S.pause = PAUSE; }
    if (!S.halter) {
      const sperre = S.pause > 0 || ankunftSperrt() || szene();
      let best = null;
      for (const k in S.wunsch) {
        if (!frisch(k)) continue;
        const w = S.wunsch[k]; if (sperre && w.r < DRINGEND) continue;
        if (besser(w, best)) best = w;
      }
      if (best) { S.halter = { q: best.q, id: best.id, r: best.r, seit: jetzt() }; S.stat.wechsel++; protokoll("an " + best.q + ":" + best.id); }
    } else if (S.halter.q !== q) {
      const w = S.wunsch[q];
      if (w && ((w.r >= DRINGEND && w.r > S.halter.r + 1e-6) || (S.halter.q === "neu" && w.r >= 1))) { /* Dringendes drängelt vor; „Neu“ weicht jedem Lern-Hinweis */ protokoll("vor " + q + ":" + w.id + " > " + S.halter.q + ":" + S.halter.id); S.stat.vor++; S.halter = { q, id: w.id, r: w.r, seit: jetzt() }; }
    }
    const h = S.halter;
    if (h && h.q === q) { const w = S.wunsch[q]; h.id = w.id; h.r = w.r; return true; }
    return false;
  }
  /* Quelle q möchte Hinweis id zeigen (je Bild fragen, solange er steht oder stehen möchte) → darf er? */
  function frage(q, id) {
    if (!an()) return true;
    S.stat.fragen++;
    S.wunsch[q] = { q, id, r: rang(q, id), t: jetzt() };
    if (q === "neu" && (szene() || bannerDa())) { S.stat.nein++; return false; } /* „Neu“ nie über Gebietsname oder Begrüßung (wartet, Zeit steht) */
    const ok = entscheide(q);
    if (!ok) S.stat.nein++;
    return ok;
  }
  /* klar89: aus den Kandidaten den nach Bedarf wichtigsten wählen – null = jetzt keiner */
  function k89(liste) {
    if (!an()) return liste && liste[0] || null;
    let best = null, br = -1;
    for (const id of liste || []) { const r = rang("k89", id); if (r > br) { br = r; best = id; } }
    if (!best) return null;
    return frage("k89", best) ? best : null;
  }
  const wartet = q => !!(an() && frisch(q) && !(S.halter && S.halter.q === q));

  /* ---------- 3) Ankunft: Gebietsname → Ruhe → Ziel → erster Hinweis ---------- */
  const RUHE = 0.7, NACH_ZIEL = 1.2, ANK_MAX = 9;
  function bannerDa() {
    if (document.body.classList.contains("banner-an")) return true;
    const b = document.getElementById("banner");
    return !!(b && !b.hidden && b.classList.contains("an"));
  }
  function zielZeileDa() { const lz = document.querySelector("#lx102ziel .lz"); return !!(lz && lz.classList.contains("an") && lz.textContent.trim()); }
  function ankunftStart() {
    const lv = Z.level;
    if (!lv || lv.hub || lv.arena || lv.passage || !Z.run || !an()) { ankunftEnde(); return; } /* Bossarena (Bossleiste, Szenen) und Durchgang: keine Ankunfts-Folge */
    S.ank = { lv, t: 0, ruhe: 0, stufe: "name", glanz: 0 };
    document.body.classList.add("t104zielspaet"); document.body.classList.remove("t104glanz");
    protokoll("ankunft " + lv.id);
  }
  function ankunftEnde() {
    if (S.ank) protokoll("ankunft fertig");
    if (S.ank) S.ank.stufe = "fertig";
    document.body.classList.remove("t104zielspaet");
  }
  function ankunftTakt(dt) {
    const A = S.ank; if (!A) return;
    if (A.glanz > 0) { A.glanz -= dt; if (A.glanz <= 0) document.body.classList.remove("t104glanz"); }
    if (A.stufe === "fertig") return;
    if (A.lv !== Z.level || !an()) { ankunftEnde(); return; }
    A.t += dt;
    if (A.t > ANK_MAX) { ankunftEnde(); return; }
    const zu = !!(ui.modalOpen || ui.verdeckt || ui.choiceActive || Z.paused);
    if (A.stufe === "name") { if (zu || bannerDa()) { A.ruhe = 0; return; } A.ruhe += dt; if (A.ruhe >= RUHE) { A.stufe = "ziel"; A.ruhe = 0; document.body.classList.remove("t104zielspaet"); if (zielZeileDa()) { document.body.classList.add("t104glanz"); A.glanz = 2.4; } protokoll("ziel"); } return; }
    if (A.stufe === "ziel") { if (zu) return; A.ruhe += dt; if (A.ruhe >= (zielZeileDa() ? NACH_ZIEL : 0.2)) ankunftEnde(); }
  }
  function ladeHaken() {
    if (!Z.haken || typeof Z.loadArea !== "function") return setTimeout(ladeHaken, 60);
    Z.haken.nach("loadArea", "t104-ankunft", () => { try { S.halter = null; S.wunsch = {}; S.pause = 0; ankunftStart(); } catch (e) { console.error("takt104", e); } });
  }
  setTimeout(ladeHaken, 0);

  /* ---------- 2) Beiläufige Meldungen im allerersten Lauf ---------- */
  const MQ = []; let mGap = 0;
  const MELD_MAX_T = 60;
  function laufZeit() { return (Z.run && +Z.run.time) || 0; }
  function beilaeufig(text, o) {
    o = o || {};
    if (o.ort === "welt") return false;
    const prio = o.prio == null ? 1 : o.prio | 0;
    if (prio > 2) return false;
    if (o.art === "gefahr" || o.art === "pergament") return false;
    return true;
  }
  function haltZeit() { return ersterLauf() && !!(Z.run && Z.level && !Z.level.hub && !Z.level.arena && !Z.boss) && laufZeit() < MELD_MAX_T; }
  /* steht oder ansteht ein Lern-Hinweis („Neu“ zählt nicht), wird gerade ein Gebiet betreten oder liegt die Fundkarte offen? */
  function lernSteht() {
    if ((S.halter && S.halter.q !== "neu" && frisch(S.halter.q)) || ankunftSperrt()) return true;
    for (const q of ["e64", "k89", "k68"]) if (frisch(q)) return true;
    const c = document.getElementById("card"); return !!(c && !c.hidden);
  }
  const n0 = ui.notify;
  ui.notify = function (text, o) { // W104
    try {
      if (haltZeit() && lernSteht() && beilaeufig(text, o)) {
        const key = (o && o.key) || String(text).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
        if (!MQ.some(m => m.key === key)) { MQ.push({ key, a: [text, o], t: jetzt(), lv: Z.level }); S.stat.gehalten++; protokoll("meldung wartet: " + key.slice(0, 30)); }
        return null;
      }
    } catch (e) { console.error("takt104", e); }
    return n0.apply(this, arguments);
  };
  function meldTakt(dt) {
    if (!MQ.length) return;
    if (mGap > 0) { mGap -= dt; return; }
    if (ui.modalOpen || ui.verdeckt) return;
    if (haltZeit() && lernSteht() && jetzt() - MQ[0].t < 25000) return; /* höchstens ≈ 25 s zurückhalten */
    const box = document.getElementById("meldungen"), n = box ? box.querySelectorAll(".meldung.an").length : 0;
    if (n >= 2) return; /* nie mehr als die zwei Plätze des Meldungsbereichs (dort verfielen Wartende nach 1–4 s) */
    const m = MQ.shift();
    S.stat.frei++; protokoll("meldung frei: " + m.key.slice(0, 30));
    try { n0.apply(ui, m.a); } catch (e) { console.error("takt104", e); }
    mGap = haltZeit() ? 0.8 : 0.3;
  }

  /* ---------- Takt je Bild ---------- */
  let tPrev = 0;
  function bild() {
    const t = jetzt() / 1000, dt = Math.min(0.1, Math.max(0, tPrev ? t - tPrev : 0)); tPrev = t;
    if (!an()) {
      if (S.halter || S.ank) { S.halter = null; S.wunsch = {}; if (S.ank && S.ank.stufe !== "fertig") ankunftEnde(); }
      document.body.classList.remove("t104zielspaet");
      { const mk = document.getElementById("k89marke"); if (mk && mk.classList.contains("t104weg")) mk.classList.remove("t104weg"); }
      meldTakt(dt);
      return;
    }
    const laeuft = !(ui.modalOpen || ui.choiceActive || Z.paused || ui.verdeckt);
    if (laeuft && S.pause > 0 && !S.halter) S.pause -= dt;
    if (S.halter && !frisch(S.halter.q)) { protokoll("ende " + S.halter.q + ":" + S.halter.id); S.halter = null; S.pause = PAUSE; }
    if (laeuft) ankunftTakt(dt);
    else if (S.ank && S.ank.stufe !== "fertig") { S.ank.zu = (S.ank.zu || 0) + dt; if (S.ank.zu > 12) ankunftEnde(); } /* Szene/Fenster ohne Ende: nicht ewig festhalten */
    meldTakt(dt);
    /* steht ein Lern-Hinweis, tritt das kleine „nehmen“-Schild über (anderen) Waffen zurück – der Leuchtring bleibt */
    const mk = document.getElementById("k89marke"), kampf = !!(S.halter && S.halter.q !== "neu" && frisch(S.halter.q));
    if (mk && mk.classList.contains("t104weg") !== kampf) mk.classList.toggle("t104weg", kampf);
  }
  function haken() {
    if (!Z.haken) return setTimeout(haken, 50);
    Z.haken.nach("drawAfterLight", "t104-takt", () => { try { bild(); } catch (e) { console.error("takt104", e); } });
  }
  haken();
  /* Titel/Fenster ohne Spielbild: Meldungen trotzdem nicht festhalten */
  setInterval(() => { try { if (!Z.level || !Z.run) { if (MQ.length && !haltZeit()) meldTakt(0.4); document.body.classList.remove("t104zielspaet"); } } catch (_) {} }, 400);

  /* ---------- Einstellungen: Komfort → „Hinweise nacheinander“ ---------- */
  function menue() {
    const u = Z.ui; if (!u || !u.komfort || !u.actions) return setTimeout(menue, 60);
    const k0 = u.komfort;
    u.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="takt104"]')) return r;
        const on = schalter(), seg = (v, n) => '<button class="k-seg' + (String(on) === v ? " an" : "") + '" role="radio" aria-checked="' + (String(on) === v) + '" data-act="t104set" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const zeile = '<div class="k-zeile" data-k="takt104"><div class="k-text"><b>' + esc(L(["Hinweise nacheinander", "One hint at a time"])) + "</b><small>" +
          esc(L(["In den ersten Läufen steht immer nur ein Lern-Hinweis – der, den du gerade brauchst; Nebensächliches wartet kurz.", "In your first runs only one tutorial hint shows at a time – the one you need right now; minor messages wait briefly."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("true", ["an", "on"]) + seg("false", ["aus", "off"]) + "</div></div>";
        const vor = box.querySelector('[data-k="ebenen99"]') || box.querySelector('[data-k="klar89"]') || box.querySelector('[data-k="einstieg64"]');
        if (vor) vor.insertAdjacentHTML("afterend", zeile); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile); else box.insertAdjacentHTML("beforeend", zeile); }
      } catch (e) { console.error("takt104", e); }
      return r;
    };
    u.actions.t104set = (arg, btn) => {
      Z.settings.takt104 = String(arg) === "true"; Z.saveSettings && Z.saveSettings();
      const w = btn && btn.closest(".k-wahl");
      if (w) w.querySelectorAll(".k-seg").forEach(x => { const a = x === btn; x.classList.toggle("an", a); x.setAttribute("aria-checked", a); });
      if (!Z.settings.takt104) { S.halter = null; S.wunsch = {}; ankunftEnde(); }
    };
  }
  setTimeout(menue, 0);

  Z.takt104 = {
    an, frage, k89, wartet,
    /* beiläufige Texte (Meldungen, Barradins Chronik-Zeile) sollen jetzt warten? – nur im allerersten Lauf, erste 60 s */
    haelt: () => { try { return haltZeit() && lernSteht(); } catch (_) { return false; } },
    stand: () => ({ schalter: schalter(), an: an(), ersterLauf: ersterLauf(), halter: S.halter ? S.halter.q + ":" + S.halter.id : null, pause: +S.pause.toFixed(2),
      ankunft: S.ank ? S.ank.stufe : null, wuensche: Object.keys(S.wunsch).filter(frisch).map(q => q + ":" + S.wunsch[q].id), meldWarten: MQ.length, stat: Object.assign({}, S.stat) }),
    log: () => S.log.slice()
  };
})();
