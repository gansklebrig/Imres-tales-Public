/* Glut und Asche · W64 Einstieg: Führung im Lauf für Neulinge (einstieg64.js)
   Befund (neuer Spielstand, 1280×720 und Handy 412×915): Die gemalten Lernschilder (schilder.js) stehen an festen Stellen
   und erklären Tasten, bevor man sie braucht. Im Torhof liegt die erste Waffe am Boden klein und dunkel (schwache
   Lichtsäule) – dass man sie mit der Benutzen-Taste nimmt, sagt nur der kleine „[E] Nehmen“-Hinweis direkt am Gegenstand.
   Angriff, Ausweichrolle, Heiltrank, Fähigkeit, Schriftrolle, Tür/Hebel und „was bleibt nach dem Tod“ erklärt im Lauf
   niemand im Moment des Bedarfs.
   Hier: genau EIN kontextbezogener Hinweis, wenn er gebraucht wird, mit der Taste fürs aktuelle Gerät
     Tastatur: gemalte Taste aus der Belegung · Controller: runder Knopf mit Knopfname · Touch: Knopfname, und der
     Touch-Knopf selbst glimmt in Glut.
   Hinweise: staender (Lager, leere Hände am Waffenständer) · aufheben (erste Waffe/Fähigkeit am Boden; Schimmer + Pfeil
     am Gegenstand) · angriff (nach dem ersten Aufheben bzw. Gegner nah) · rolle (erster Ausholschlag in der Nähe, kurze
     Zeitlupe) · sprung (Stufe/Lücke vor dir) · doppel (in der Luft an einer hohen Kante) · trank (Leben < 50 % und
     Trank da) · faeh (erste Fähigkeit in der Hand) · schrift (Schriftrolle der Macht) · truhe · tuer (Ausgang/Hebel) ·
     splitter, gold (kurze Erklärung beim ersten Fund) · Tod (ein Absatz im ersten Todesfenster: was verloren geht,
     was bleibt).
   Regeln: jeder Hinweis nur, bis die Aktion einmal ausgeführt wurde (je Spielstand, Z.meta.e64.d) · nie mehr als
     einer gleichzeitig · nicht im Bosskampf, nicht bei offenen Fenstern/Auswahl, nicht über Bannern · im Online-Koop (Gastgeber und Gast) ganz aus · Einstellung „Einstiegshilfen“
     (Komfort & Barrierefreiheit → Lernen, Z.settings.einstieg64) · automatisch aus, sobald ein Spielstand mehr als
     zwei Läufe hinter sich hat.
   Stil wie W59 Auftritt: dunkles Eisen, Gold und Glut, kein Blau.
   Prüfhilfe: Z.einstieg64.{aktiv(), jetzt(), erledigt(id), stand(), reset()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.einstieg64) return;
  const L = v => Z.L(v), inp = Z.input, T = Z.TILE || 16;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const ruhig = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Zustand je Spielstand ---------- */
  function ST() {
    const m = Z.meta || (Z.meta = {});
    let s = m.e64; if (!s || typeof s !== "object" || Array.isArray(s)) s = m.e64 = {};
    if (!s.d || typeof s.d !== "object") s.d = {};
    return s;
  }
  const erledigt = id => !!ST().d[id];
  function abhaken(id) {
    const s = ST(); if (s.d[id]) return;
    s.d[id] = 1;
    try { Z.saveMeta && Z.saveMeta(); } catch (_) {}
  }
  if (Z.settings && typeof Z.settings.einstieg64 !== "boolean") Z.settings.einstieg64 = true;
  const eingeschaltet = () => !Z.settings || Z.settings.einstieg64 !== false;
  const imLauf = () => !!(Z.run && Z.level && !Z.level.hub);
  /* abgeschlossene Läufe: Z.meta.runs zählt beim Aufbruch hoch */
  const fertigeLaeufe = () => { const r = (Z.meta && +Z.meta.runs) || 0; return imLauf() ? Math.max(0, r - 1) : r; };
  /* Online-Koop (Gastgeber wie Gast): ganz aus – keine Zeitlupe, keine Hinweise, kein Neuwurf, keine Arbeit je Bild */
  const online = () => { const S = Z.online && Z.online.S; return !!(S && (S.playing || S.role)); };
  const aktiv = () => eingeschaltet() && fertigeLaeufe() <= 2 && !online();

  /* ---------- Taste fürs aktuelle Gerät ---------- */
  const TOUCHNAME = { a1: ["Waffe 1", "Weapon 1"], a2: ["Waffe 2", "Weapon 2"], jump: ["Sprung", "Jump"], roll: ["Rolle", "Roll"], potion: ["Trank", "Potion"], use: ["✋", "✋"], s1: ["F1", "F1"], s2: ["F2", "F2"] };
  function geraet() {
    if (inp.device === "pad") return "pad";
    if (inp.device === "touch" || (Z.ui && Z.ui.touchOn)) return "touch";
    return "keys";
  }
  function tastenName(a, g) {
    try {
      if (g === "touch") return L(TOUCHNAME[a] || [a, a]);
      const n = inp.label(a);
      return n && n !== "–" ? n : a;
    } catch (_) { return a; }
  }
  function kappe(a, g) {
    const n = tastenName(a, g);
    return '<span class="e64k e64k-' + g + '" data-a="' + a + '">' + (g === "pad" ? '<i class="e64pad" aria-hidden="true"></i>' : "") + esc(n) + "</span>";
  }

  /* ---------- Hinweise ---------- */
  /* jeder Hinweis: a = Aktion(en) für Taste und Touch-Glimmen, t = [de,en] mit {k}, u = Unterzeile, ziel = Weltpunkt oder null */
  const TX = {
    staender: { t: ["{k} Waffe aufheben", "{k} Pick up a weapon"], u: ["Am Ständer liegen deine Startwaffen – nimm eine mit.", "Your starting weapons wait on the rack – take one."] },
    aufheben: { t: ["{k} Aufheben", "{k} Pick up"], u: ["Was am Boden glänzt, gehört dir – einfach nehmen.", "Whatever glints on the ground is yours – just take it."] },
    angriff: { t: ["{k} Angreifen", "{k} Attack"], u: ["Schlag zu, bevor er zuschlägt.", "Strike before it strikes you."], u0: ["Probier deine Waffe aus.", "Try out your weapon."] },
    rolle: { t: ["{k} Ausweichen", "{k} Dodge"], u: ["Rolle durch den Schlag – während der Rolle trifft dich nichts.", "Roll through the blow – nothing hits you mid-roll."] },
    sprung: { t: ["{k} Springen", "{k} Jump"], u: ["In der Luft noch einmal drücken: Doppelsprung.", "Press again in mid-air: double jump."] },
    doppel: { t: ["{k} in der Luft: Doppelsprung", "{k} in mid-air: double jump"], u: ["Zu hoch? Im Sprung noch einmal springen.", "Too high? Jump again while airborne."] },
    trank: { t: ["{k} Heiltrank trinken", "{k} Drink a potion"], u: ["Die roten Fläschchen oben links sind deine Tränke.", "The red flasks at the top left are your potions."] },
    faeh: { t: ["{k} Fähigkeit einsetzen", "{k} Use skill"], u: ["Danach lädt sie sich von selbst wieder auf.", "It recharges on its own afterwards."] },
    schrift: { t: ["{k} Schriftrolle lesen", "{k} Read the scroll"], u: ["Schriftrollen der Macht machen dich für diesen Lauf stärker.", "Scrolls of power make you stronger for this run."] },
    truhe: { t: ["{k} Truhe öffnen", "{k} Open chest"], u: ["Truhen geben Gold und manchmal Waffen.", "Chests hold gold and sometimes weapons."] },
    tuer: { t: ["{k} {was}", "{k} {was}"], u: ["Ausgänge führen tiefer in die Feste.", "Exits lead deeper into the keep."], uo: ["Benutzen – manches öffnet einen Weg.", "Use it – some things open a way."] },
    splitter: { t: ["◆ Seelensplitter", "◆ Soul shards"], u: ["Am nächsten Durchgang trägt sie Nundros Rabe ins Lager. Stirbst du vorher, sind sie weg.", "At the next passage Nundro's raven carries them to camp. Die before that and they're gone."] },
    gold: { t: ["● Gold", "● Gold"], u: ["Gilt nur für diesen Lauf – gib es bei Händlern aus.", "Only lasts this run – spend it at merchants."] }
  };
  const INFO = { splitter: 6.5, gold: 5 }; /* reine Erklärungen: nach so vielen Sekunden erledigt */

  /* ---------- Beobachtung (Spielzeit) ---------- */
  const B = { nachSperre: 0, seit: {}, drueck: 0, richt: 0, anzT: 0, nachAufheben: 0, slowDone: false, pot: -1, faehSeit: 0, cur: null, curT: 0, pause: 0, gone: {} };
  /* gedrückt: gehalten, in diesem Schritt gedrückt, im Puffer des Helden oder schon verbraucht (Benutzen wird vor dem
     Spieler-Schritt von der Interaktion verbraucht – inp.consume merkt es sich hier kurz) */
  const gedr = {};
  { const c0 = inp.consume; if (typeof c0 === "function" && !c0._e64) { const c1 = function (a) { try { if (inp.pressed && inp.pressed[a]) { gedr[a] = 3; if (a === "use") benutzt(); } } catch (_) {} return c0.apply(this, arguments); }; c1._e64 = true; inp.consume = c1; } }
  /* Benutzen am Ziel des Hinweises: Tür/Schriftrolle/Truhe sind damit erledigt (danach folgt oft ein Fenster) */
  function benutzt() { const h = B.cur, it = Z.interactTarget; if (!h || !it || !aktiv()) return; if (h.id === "tuer" || ((h.id === "schrift" || h.id === "truhe") && it.type === "pickup" && it.p === h.ziel)) abhaken(h.id); }
  const held = a => { const P = Z.player; return !!((inp.held && inp.held[a]) || (inp.pressed && inp.pressed[a]) || gedr[a] > 0 || (P && P.buf && P.buf[a] > 0)); };
  const nahe = (P, x, y, rx, ry) => Math.abs(P.x + P.w / 2 - x) < rx && Math.abs(P.y + P.h / 2 - y) < ry;
  const istVor = e => (e.act && e.act.phase === "pre") || e.tele > 0 || (e.mv && e.mv.stage === "pre");
  const lebendigeGegner = () => (Z.enemies || []).filter(e => !e.dead && !e.hidden && !e.dummy && !(e.def && e.def.boss));
  function bossKampf() { return !!(Z.boss && !Z.bossDefeated) || document.body.classList.contains("bosskampf"); }
  function gesperrt() {
    const ui = Z.ui, P = Z.player;
    return !P || P.dead || !Z.level || Z.paused || !!(ui && (ui.modalOpen || ui.choiceActive)) || bossKampf();
  }
  const waffeSlot = P => (P.slots.a1 ? "a1" : P.slots.a2 ? "a2" : null);

  /* Kandidaten in fester Reihenfolge (wichtigstes zuerst) */
  function waehlen(P) {
    const lv = Z.level, hub = !!lv.hub, c = [];
    const it = Z.interactTarget;
    /* Trank */
    if (!erledigt("trank") && !hub && P.potions > 0 && P.hp < P.hpMax * 0.5) c.push({ id: "trank", a: "potion" });
    /* Ausholschlag in der Nähe */
    if (!erledigt("rolle") && !hub) {
      const e = lebendigeGegner().find(e => istVor(e) && e.aware !== false && nahe(P, e.x + e.w / 2, e.y + e.h / 2, 120, 70));
      if (e) c.push({ id: "rolle", a: "roll", gegner: e });
    }
    /* Angriff */
    const ws = waffeSlot(P);
    if (!erledigt("angriff") && ws) {
      const e = !hub && lebendigeGegner().find(e => e.aware !== false && nahe(P, e.x + e.w / 2, e.y + e.h / 2, 190, 90));
      if (e) c.push({ id: "angriff", a: ws, gegner: e });
      else if (B.nachAufheben > 0) c.push({ id: "angriff", a: ws, ohne: true });
    }
    /* Aufheben am Ständer (Lager, leere Hände) */
    if (hub && !erledigt("staender") && !P.slots.a1 && !P.slots.a2) {
      const ps = (Z.pickups || []).filter(p => p.kind === "item" && p.rack && nahe(P, p.x, p.y, 150, 80));
      if (ps.length) { ps.sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x)); c.push({ id: "staender", a: "use", ziel: ps[0], zielP: true }); }
    }
    /* Aufheben am Boden (im Lauf) */
    if (!hub && !erledigt("aufheben")) {
      const ps = (Z.pickups || []).filter(p => p.kind === "item" && !p.rack && !p.held && !(p.it && p.it.cursed) && nahe(P, p.x, p.y, 220, 110)); /* nie zu einem verfluchten Fund lotsen */
      if (ps.length) { ps.sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)); c.push({ id: "aufheben", a: "use", ziel: ps[0], zielP: true }); }
    }
    /* Fähigkeit */
    if (!erledigt("faeh") && !hub) { const s = P.slots.s1 ? "s1" : P.slots.s2 ? "s2" : null; if (s) c.push({ id: "faeh", a: s }); }
    /* Interaktionen */
    if (it && hub && it.type === "door" && it.d.kind === "gate" && !erledigt("tuer") && (P.slots.a1 || P.slots.a2)) c.push({ id: "tuer", a: "use", tuer: it });
    if (it && !hub) {
      if (it.type === "pickup" && it.p.kind === "scroll" && !erledigt("schrift")) c.push({ id: "schrift", a: "use", ziel: it.p, zielP: true });
      else if (it.type === "pickup" && (it.p.kind === "chest" || it.p.kind === "cursed") && !it.p.open && !erledigt("truhe")) c.push({ id: "truhe", a: "use", ziel: it.p, zielP: true });
      else if ((it.type === "door" || it.type === "obj") && !erledigt("tuer")) c.push({ id: "tuer", a: "use", tuer: it });
    }
    /* Schriftrolle schon von Weitem */
    if (!hub && !erledigt("schrift")) {
      const s = (Z.pickups || []).find(p => p.kind === "scroll" && nahe(P, p.x, p.y, 200, 100));
      if (s) c.push({ id: "schrift", a: "use", ziel: s, zielP: true });
    }
    /* Sprung / Doppelsprung */
    if (!hub && B.richt) {
      if (!erledigt("sprung") && P.onGround && B.drueck > 0.35 && (stufe(P, B.richt) || luecke(P, B.richt))) c.push({ id: "sprung", a: "jump" });
      else if (erledigt("sprung") && !erledigt("doppel") && !P.onGround && !P.climbing && B.drueck > 0.25 && P.vy > -60 && hoheKante(P, B.richt)) c.push({ id: "doppel", a: "jump" });
    }
    /* reine Erklärungen */
    if (!hub && !erledigt("splitter") && P.shards > 0) c.push({ id: "splitter", info: true });
    if (!hub && !erledigt("gold") && P.gold > 0 && !lebendigeGegner().some(e => e.aware && nahe(P, e.x, e.y, 220, 120))) c.push({ id: "gold", info: true });
    return c[0] || null;
  }
  /* Welt: Stufe vor den Füßen (1–4 Kacheln hoch), Lücke vor den Füßen (≥ 3 Kacheln tief), hohe Kante in der Luft */
  const W = () => Z.world;
  const fest = (x, y) => { const w = W(); return !!(w && w.solidAt && w.solidAt(x, y)); };
  const traegt = (x, y) => { const w = W(); if (!w) return true; const tx = Math.floor(x / T), ty = Math.floor(y / T); return w.solidT(w.tile(tx, ty)) || (w.isPlat && w.isPlat(tx, ty)); };
  function stufe(P, d) {
    const fx = d > 0 ? P.x + P.w + 4 : P.x - 4, fy = P.y + P.h - 4;
    if (!fest(fx, fy)) return false;
    for (let k = 1; k <= 4; k++) if (!fest(fx, fy - k * T)) return true;
    return false;
  }
  function luecke(P, d) {
    const fx = d > 0 ? P.x + P.w + T * 0.8 : P.x - T * 0.8, fy = P.y + P.h + 2;
    for (let k = 0; k < 3; k++) if (traegt(fx, fy + k * T)) return false;
    /* jenseits der Lücke gibt es Boden in ähnlicher Höhe (sonst ist es nur ein Abstieg) */
    for (let k = 2; k <= 6; k++) { const x2 = fx + d * k * T; if (traegt(x2, fy) || traegt(x2, fy - T)) return true; }
    return false;
  }
  function hoheKante(P, d) {
    const fx = d > 0 ? P.x + P.w + 3 : P.x - 3;
    if (!fest(fx, P.y + P.h - 4) && !fest(fx, P.y + 4)) return false;
    for (let k = 1; k <= 5; k++) if (!fest(fx, P.y - k * T)) return true;
    return false;
  }

  /* ---------- Erledigt-Erkennung ---------- */
  function pruefeErledigt(P, dt) {
    const h = B.cur;
    if (held("a1") || held("a2")) { if (h && h.id === "angriff" || B.nachAufheben > 0 || lebendigeGegner().some(e => nahe(P, e.x, e.y, 220, 110))) abhaken("angriff"); }
    if ((held("roll") || P.rollT > 0) && (h && h.id === "rolle")) abhaken("rolle");
    if (held("roll") && P.rollT > 0 && lebendigeGegner().some(e => istVor(e) && nahe(P, e.x, e.y, 160, 90))) abhaken("rolle");
    if (held("jump") || (!P.onGround && P.vy < -60 && !P.climbing)) { if (h && h.id === "sprung") abhaken("sprung"); if (h && h.id === "doppel" && !P.onGround && held("jump")) abhaken("doppel"); }
    if ((held("s1") || held("s2")) && (P.slots.s1 || P.slots.s2)) abhaken("faeh");
    if (B.pot >= 0 && P.potions < B.pot) abhaken("trank");
    B.pot = P.potions;
    if (h && h.id === "tuer" && (held("use") || (held("up") && h.tuer.type === "door") || B.lv !== Z.level)) abhaken("tuer");
    B.lv = Z.level;
    if (h && h.id === "truhe" && h.ziel && h.ziel.open) abhaken("truhe");
    if (h && h.id === "schrift" && h.ziel && (Z.pickups || []).indexOf(h.ziel) < 0) abhaken("schrift");
    if (h && h.info && (Z.takt104 && Z.takt104.an() ? B.sichtT || 0 : B.curT) >= INFO[h.id]) abhaken(h.id); // W104: reine Erklärungen zählen nur sichtbare Zeit
  }

  /* Takt: nach dem Spieler-Schritt (nur der lokale Held) */
  function takt(P, dt) {
    if (!P || P !== Z.player || !(dt > 0)) return;
    if (!aktiv()) { B.cur = null; return; }
    const r = held("right") ? 1 : held("left") ? -1 : 0;
    if (r && r === B.richt) B.drueck += dt; else { B.richt = r; B.drueck = 0; }
    if (B.nachAufheben > 0) B.nachAufheben -= dt;
    /* in Fenstern/Auswahl (J/U wählt dort die Hand) und kurz danach zählen Tasten nicht als Aktion */
    const zu = gesperrt();
    if (zu) B.nachSperre = 0.3; else if (B.nachSperre > 0) B.nachSperre -= dt;
    if (!zu && !(B.nachSperre > 0)) pruefeErledigt(P, dt); else B.pot = P.potions;
    for (const a in gedr) if (gedr[a] > 0) gedr[a]--;
    if (B.pause > 0) B.pause -= dt;
    if (zu) { B.cur = null; return; }
    let neu = waehlen(P);
    if (neu && B.pause > 0 && neu.id !== "trank" && neu.id !== "rolle") neu = null; /* kurze Atempause nach einem erledigten Hinweis – Dringendes ausgenommen */
    const alt = B.cur;
    /* Wechsel nur, wenn der alte erledigt oder weg ist oder mindestens 1,2 s stand (kein Flackern) */
    if (alt && neu && alt.id !== neu.id && !erledigt(alt.id) && B.curT < 1.2 && waehlenNoch(alt, P)) { B.curT += dt; return; }
    if (neu && alt && neu.id === alt.id) { Object.assign(alt, neu); B.curT += dt; }
    else { if (alt && !neu) B.pause = erledigt(alt.id) ? 0.8 : 0; B.cur = neu; B.curT = 0; B.sichtT = 0; if (neu) B.anzT++; } // W104: sichtT
    if (B.cur && el && el.classList.contains("an")) B.sichtT = (B.sichtT || 0) + dt; // W104: Zeit, die der Hinweis wirklich zu sehen war
    /* einmalige kurze Zeitlupe beim ersten Ausholschlag */
    if (B.cur && B.cur.id === "rolle" && !B.slowDone) { B.slowDone = true; try { if (Z.fx && Z.fx.slowmo && !online()) Z.fx.slowmo(0.4, 0.32); } catch (_) {} }
  }
  function waehlenNoch(h, P) { const n = waehlen(P); return !!n && n.id === h.id; }

  /* ---------- Hooks ---------- */
  function haken() {
    if (!Z.haken) return setTimeout(haken, 50);
    Z.haken.nach("updatePlayer", "e64-einstieg", (r, a) => { try { takt(a[0], +a[1] || 0); } catch (e) { console.error("einstieg64", e); } });
    Z.haken.nach("drawAfterLight", "e64-einstieg", (r, a) => { try { zeichne(a[0], a[4]); } catch (e) { console.error("einstieg64", e); } });
    Z.haken.nach("onPlaced", "e64-einstieg", (r, a) => {
      try { const p = a[2]; if (p && p.rack) abhaken("staender"); else abhaken("aufheben"); if (!erledigt("angriff")) B.nachAufheben = 6; } catch (_) {}
    });
  }
  haken();

  /* Neulingsschutz: im allerersten Lauf eines neuen Spielstands liegt im Torhof nichts Verfluchtes am Boden (ein verfluchter
     Erstfund tötet bei jedem Treffer). Gewürfelt wird dann neu (höchstens 6×, danach bleibt es beim Wurf); verfluchte Truhen bleiben verflucht. */
  function schutz() {
    if (!Z.haken || typeof Z.rollItem !== "function") return setTimeout(schutz, 60);
    Z.haken.aussen("rollItem", "e64-neuling", function (a, weiter) {
      let it = weiter(a);
      try {
        const o = a[0] || {}, run = Z.run;
        if (it && it.cursed && !o.cursedChest && run && run.route && run.route.length <= 1 && ((Z.meta && +Z.meta.runs) || 0) <= 1 && aktiv()) {
          for (let n = 0; n < 6 && it && it.cursed; n++) it = weiter(a);
        }
      } catch (_) {}
      return it;
    });
  }
  setTimeout(schutz, 0);

  /* ---------- Darstellung ---------- */
  const CSS = "#e64{position:fixed;left:0;top:0;z-index:12;pointer-events:none;max-width:min(88vw,460px);padding:7px 14px 8px 10px;border-radius:7px;" +
    "background:linear-gradient(rgba(40,22,18,.95),rgba(20,11,12,.95));border:1px solid #7a5a32;border-top-color:#c89a4a;" +
    "box-shadow:0 0 0 1px rgba(0,0,0,.7),0 6px 20px rgba(0,0,0,.55),0 0 18px rgba(255,140,40,.28);color:#f4e6c8;" +
    "font:700 clamp(15px,1.5vw,19px)/1.25 'Alegreya Sans','Trebuchet MS',sans-serif;text-align:left;opacity:0;transition:opacity .22s;white-space:normal}" +
    "#e64.an{opacity:1;animation:e64atem 1.6s ease-in-out infinite}" +
    "#e64 .e64z{display:flex;align-items:center;gap:8px;flex-wrap:wrap}" +
    "#e64 small{display:block;margin-top:3px;font-weight:500;font-size:.78em;color:#d8c4a0}" +
    "#e64 .e64k{display:inline-flex;align-items:center;gap:4px;min-width:1.7em;justify-content:center;padding:1px 8px;border-radius:5px;" +
    "background:linear-gradient(#3a2a1e,#1e140e);border:1px solid #e8b860;box-shadow:inset 0 -2px 0 rgba(0,0,0,.5),0 0 10px rgba(255,160,60,.45);color:#ffe2a0;font:800 .95em/1.35 'Alegreya Sans',sans-serif}" +
    "#e64 .e64k-pad{border-radius:999px;padding:1px 10px}" +
    "#e64 .e64k-touch{border-radius:999px;background:radial-gradient(#5a2a12,#2a140c);border-color:#ff9a3a}" +
    "#e64 .e64pad{display:inline-block;width:1.05em;height:.7em;border:2px solid #ffd27a;border-radius:.35em;opacity:.85}" +
    "#e64:after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-7px;border:7px solid transparent;border-bottom:0;border-top-color:#c89a4a}" +
    "#e64.frei:after{display:none}" +
    "#e64.unten:after{bottom:auto;top:-7px;border:7px solid transparent;border-top:0;border-bottom-color:#c89a4a}" +
    "#touch .tb.e64leucht{box-shadow:0 0 0 3px #ffb347,0 0 20px 6px rgba(255,130,30,.75)!important;opacity:1!important;animation:e64knopf 1s ease-in-out infinite}" +
    "body.e64-prompt #prompt{visibility:hidden}" +
    "@keyframes e64atem{0%,100%{box-shadow:0 0 0 1px rgba(0,0,0,.7),0 6px 20px rgba(0,0,0,.55),0 0 14px rgba(255,140,40,.22)}50%{box-shadow:0 0 0 1px rgba(0,0,0,.7),0 6px 20px rgba(0,0,0,.55),0 0 26px rgba(255,160,60,.5)}}" +
    "@keyframes e64knopf{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}" +
    "@media (max-width:520px),(max-height:440px){#e64{max-width:min(78vw,330px);padding:4px 9px 5px 6px;font-size:14px;border-radius:6px}#e64 .e64z{gap:6px}#e64 small{font-size:.74em;margin-top:1px}#e64 .e64k{padding:0 6px}}" +
    "@media (prefers-reduced-motion:reduce){#e64.an,#touch .tb.e64leucht{animation:none}}" +
    ".e64-tod{margin:8px auto 4px;max-width:520px;padding:8px 12px;border-left:3px solid #ff8a2a;background:rgba(60,26,14,.45);color:#f0dcb8;font-size:.95em;text-align:left}" +
    ".e64-tod b{color:#ffd27a}";
  let el = null, leuchtEl = null;
  function dom() {
    if (el) return el;
    const st = document.createElement("style"); st.id = "e64-stil"; st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement("div"); el.id = "e64"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    return el;
  }
  function zielPunkt(h) {
    if (h.ziel) return [h.ziel.x, h.ziel.y - (h.ziel.rack ? 44 : 34)];
    if (h.tuer) { const t = h.tuer; if (t.type === "door") return [t.d.x * T + 8, (t.d.y + 1) * T - 48]; return [t.o.x, t.o.y - (t.o.h || 30) - 16]; }
    return null;
  }
  function weltZuBild(x, y) {
    const cv = document.getElementById("cv"); if (!cv || !Z.cam || !Z.gfx) return null;
    const k = Z.gfx.scale / (cv.width / (parseFloat(cv.style.width) || cv.clientWidth || 1)), r = cv.getBoundingClientRect();
    return [r.left + (x - Z.cam.x) * k, r.top + (y - Z.cam.y) * k, r];
  }
  function text(h, g) {
    const d = TX[h.id]; if (!d) return "";
    const k = h.a ? kappe(h.a, g) : "";
    let t = L(d.t), u = L(d.u);
    if (h.id === "angriff" && h.ohne) u = L(d.u0);
    if (h.id === "aufheben" && h.ziel && h.ziel.it && h.ziel.it.type === "weapon" && Z.player.slots.a1 && Z.player.slots.a2) u = L(["Beide Hände voll? Danach wählst du, welche Waffe du ablegst.", "Both hands full? You'll then choose which weapon to drop."]);
    if (h.id === "tuer") {
      const o = h.tuer; let was = "";
      try { was = o.type === "door" ? (o.d.kind === "gate" ? L(["Feste betreten", "Enter the keep"]) : L(["Hindurchgehen", "Go through"])) : (o.o.label ? o.o.label() : L(["Benutzen", "Use"])); } catch (_) { was = L(["Benutzen", "Use"]); }
      t = esc(t).replace("{was}", esc(was)); if (o.type !== "door") u = L(d.uo);
    } else t = esc(t);
    return '<div class="e64z">' + t.replace("{k}", k) + "</div><small>" + esc(u) + "</small>";
  }
  let zeigt = null, zeigtSig = "";
  function leuchte(a) {
    const id = a && geraet() === "touch" ? "t-" + a : null, neu = id ? document.getElementById(id) : null;
    if (leuchtEl === neu) return;
    if (leuchtEl) leuchtEl.classList.remove("e64leucht");
    leuchtEl = neu; if (neu) neu.classList.add("e64leucht");
  }
  function verstecken() {
    if (el && el.classList.contains("an")) el.classList.remove("an");
    zeigt = null; leuchte(null); document.body.classList.remove("e64-prompt");
  }
  /* W65 Lager: Begrüßung („… Leer.“, Chronik-Karte) und Ankünfte nicht überdecken – erst danach einblenden */
  function lagerBeschaeftigt() {
    if (!Z.level || !Z.level.hub) return false;
    try {
      const k = document.getElementById("w65karte"); if (k && !k.hidden) return true;
      const bu = document.getElementById("bubble"); if (bu && !bu.hidden) return true;
      const b = Z.w65 && Z.w65._besuch ? Z.w65._besuch() : null, m = Z.meta && Z.meta.w65;
      if (b && b.lv === Z.level && (b.gruss || b.an || (b.wait > 0 && m && !m.alt && b.t < 14))) return true;
    } catch (_) {}
    return false;
  }
  /* gemaltes Lernschild „Waffenständer“ (schilder.js) im Bild? Dann nicht doppeln – nur Schimmer und Pfeil */
  function staenderSchildImBild() {
    try {
      const l = Z.schilder && Z.schilder.liste ? Z.schilder.liste() : null, s = l && l.find(x => x.id === "staender"), c = Z.cam;
      if (!s || !s.rect || !c) return false;
      const r = s.rect; return r[2] > c.x + 8 && r[0] < c.x + c.w - 8 && r[3] > c.y + 8 && r[1] < c.y + c.h - 8;
    } catch (_) { return false; }
  }
  /* Zeichnen nach dem Licht (Weltkoordinaten) + Schild im DOM nachführen */
  function zeichne(c, t) {
    const h = B.cur;
    if (!h || !aktiv() || gesperrt() || erledigt(h.id) || lagerBeschaeftigt()) { if (zeigt) verstecken(); return; }
    const g = geraet(), e = dom();
    const sig = h.id + "|" + g + "|" + (Z.settings && Z.settings.lang) + "|" + (h.a ? tastenName(h.a, g) : "") + "|" + (h.ohne ? 1 : 0) + "|" + (Z.player.slots.a1 && Z.player.slots.a2 ? 2 : 1) + "|" + (h.tuer ? (h.tuer.d ? h.tuer.d.kind : "o") : "");
    if (sig !== zeigtSig) { zeigtSig = sig; e.innerHTML = text(h, g); }
    zeigt = h;
    leuchte(h.a || null);
    /* Schimmer und Pfeil am Gegenstand */
    if (h.ziel && c) {
      const p = h.ziel, ru = ruhig(), pu = ru ? 0.6 : 0.5 + 0.5 * Math.sin((t || 0) * 5.2), y0 = p.y - (p.rack ? 12 : 7);
      c.save();
      c.globalCompositeOperation = "lighter";
      const gr = c.createRadialGradient(p.x, y0, 2, p.x, y0, 26 + pu * 6);
      gr.addColorStop(0, "rgba(255,226,150," + (0.42 + 0.2 * pu) + ")"); gr.addColorStop(0.5, "rgba(255,150,50," + (0.22 + 0.12 * pu) + ")"); gr.addColorStop(1, "rgba(200,60,10,0)");
      c.fillStyle = gr; c.beginPath(); c.arc(p.x, y0, 32 + pu * 6, 0, 6.283); c.fill();
      c.globalCompositeOperation = "source-over";
      c.strokeStyle = "rgba(255,210,122," + (0.55 + 0.35 * pu) + ")"; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(p.x, p.y - 1, 13 + pu * 3, 4 + pu, 0, 0, 6.283); c.stroke();
      /* Pfeil darüber */
      const ay = p.y - (p.rack ? 34 : 26) - (ru ? 0 : Math.abs(Math.sin((t || 0) * 3.4)) * 5);
      c.fillStyle = "#ffd27a"; c.strokeStyle = "rgba(30,14,8,.9)"; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(p.x, ay + 7); c.lineTo(p.x - 6, ay); c.lineTo(p.x - 2.2, ay); c.lineTo(p.x - 2.2, ay - 6); c.lineTo(p.x + 2.2, ay - 6); c.lineTo(p.x + 2.2, ay); c.lineTo(p.x + 6, ay); c.closePath(); c.stroke(); c.fill();
      c.restore();
    }
    if (h.id === "staender" && staenderSchildImBild()) { if (e.classList.contains("an")) e.classList.remove("an"); document.body.classList.remove("e64-prompt"); B.nurSchimmer = true; return; }
    B.nurSchimmer = false;
    if (Z.takt104 && !Z.takt104.frage("e64", h.id)) { if (e.classList.contains("an")) e.classList.remove("an"); leuchte(null); document.body.classList.remove("e64-prompt"); return; } // W104: anderer Lern-Hinweis steht – unsichtbar warten (Schimmer am Gegenstand bleibt)
    /* Lage des Schilds: Ziel-Hinweise über (sonst unter) dem Gegenstand, alle anderen unter (sonst über) dem Helden –
       jeweils die erste Lage, die weder Fundkarte, Waffenleiste, Chronik, Meldung noch Gebietsband verdeckt */
    const P = Z.player, zp = zielPunkt(h), bw = e.offsetWidth || 220, bh = e.offsetHeight || 50;
    const kand = [];
    if (zp) {
      const o = weltZuBild(zp[0], zp[1] - (h.ziel ? 14 : 0)), u = h.ziel ? weltZuBild(h.ziel.x, h.ziel.y + 8) : null;
      if (o) kand.push([o[0], o[1] - bh - 8, "", o[2]]);
      if (u) kand.push([u[0], u[1] + 10, "unten", u[2]]);
    } else {
      const u = weltZuBild(P.x + P.w / 2, P.y + P.h + 22), o = weltZuBild(P.x + P.w / 2, P.y - 30);
      if (u) kand.push([u[0], u[1], "frei", u[2]]);
      if (o) kand.push([o[0], o[1] - bh, "frei", o[2]]);
    }
    if (!kand.length) return;
    const hind = [];
    for (const q of ["#card", "#hud .hb", "#w56-chronik", "#toast", "#banner", "#k89" /* W89: Erste-Male-Pop-up (klar89.js) nicht überdecken */]) {
      const n = document.querySelector(q); if (!n || n.hidden) continue;
      if (q === "#banner" && !document.body.classList.contains("banner-an")) continue;
      if ((q === "#w56-chronik" || q === "#k89") && !n.classList.contains("an")) continue;
      const rr = n.getBoundingClientRect(); if (rr.width > 0 && rr.height > 0) hind.push(rr);
    }
    let wahl = null;
    for (const k of kand) {
      const r = k[3], top = Math.max(r.top, 0) + 40, bot = Math.min(r.bottom, innerHeight) - 4;
      const x = Math.max(6, Math.min(innerWidth - bw - 6, k[0] - bw / 2)), y = Math.max(top, Math.min(bot - bh, k[1]));
      const frei = !hind.some(q => x < q.right && x + bw > q.left && y < q.bottom && y + bh > q.top);
      if (!wahl) wahl = [x, y, k[2]];
      if (frei) { wahl = [x, y, k[2]]; break; }
    }
    e.classList.toggle("unten", wahl[2] === "unten");
    e.classList.toggle("frei", wahl[2] === "frei");
    e.style.transform = "translate(" + Math.round(wahl[0]) + "px," + Math.round(wahl[1]) + "px)";
    if (!e.classList.contains("an")) e.classList.add("an");
    /* der große Hinweis ersetzt das kleine „[E] Nehmen“ am selben Gegenstand */
    const it = Z.interactTarget, same = !!(it && ((it.type === "pickup" && it.p === h.ziel) || h.tuer === it || (h.tuer && it.type === h.tuer.type && (it.d || it.o) === (h.tuer.d || h.tuer.o))));
    document.body.classList.toggle("e64-prompt", same);
  }

  /* ---------- erster Tod: was bleibt? ---------- */
  function todWrap() {
    const ui = Z.ui; if (!ui || !ui.deathScreen) return setTimeout(todWrap, 80);
    const ds0 = ui.deathScreen;
    ui.deathScreen = function (o) {
      const r = ds0.apply(this, arguments);
      try {
        if (!(o && o.abort) && aktiv() && !erledigt("tod") && !(Z.run && (Z.run.w21rausch || Z.run.w38tag))) {
          const m = document.querySelector("#modal"), kopf = m && (m.querySelector(".unter") || m.querySelector("h2"));
          if (kopf && !m.querySelector(".e64-tod")) {
            const d = document.createElement("p"); d.className = "e64-tod";
            d.innerHTML = L(["<b>Der Tod gehört dazu.</b> Verloren sind Gold, Glut, Schriftrollen und alles, was du in diesem Lauf gefunden hast – auch Seelensplitter, die noch nicht abgeliefert waren. <b>Es bleibt:</b> jeder Seelensplitter ◆, den Nundros Rabe an einem Durchgang schon ins Lager getragen hat, und dein Fundbuch. Im Lager schärft Nundro damit deine Waffen – so wird jeder Lauf ein Stück leichter.",
              "<b>Death is part of it.</b> You lose gold, embers, scrolls and everything you found this run – including soul shards not yet delivered. <b>You keep:</b> every soul shard ◆ Nundro's raven already carried to camp at a passage, and your ledger. At camp Nundro sharpens your weapons with them – every run gets a little easier."]);
            kopf.insertAdjacentElement("afterend", d);
            abhaken("tod");
          }
        }
      } catch (e) { console.error("einstieg64", e); }
      return r;
    };
  }
  setTimeout(todWrap, 0);

  /* ---------- Einstellung „Einstiegshilfen“ (Komfort & Barrierefreiheit → Lernen) ---------- */
  function menue() {
    const ui = Z.ui; if (!ui || !ui.komfort || !ui.actions) return setTimeout(menue, 60);
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"); if (!box || box.querySelector('[data-k="einstieg64"]')) return r;
        const on = eingeschaltet(), seg = (v, n) => '<button class="k-seg' + (String(on) === v ? " an" : "") + '" role="radio" aria-checked="' + (String(on) === v) + '" data-act="e64set" data-arg="' + v + '">' + esc(L(n)) + "</button>";
        const zeile = '<div class="k-zeile" data-k="einstieg64"><div class="k-text"><b>' + esc(L(["Einstiegshilfen im Lauf", "Beginner hints in runs"])) + "</b><small>" +
          esc(L(["Zeigt in den ersten Läufen im richtigen Moment die passende Taste: aufheben, angreifen, ausweichen, springen, Trank … Jeder Hinweis verschwindet, sobald du es einmal gemacht hast.", "In your first runs, shows the right button at the right moment: pick up, attack, dodge, jump, potion … Each hint disappears once you've done it."])) +
          '</small></div><div class="k-wahl" role="radiogroup">' + seg("true", ["an", "on"]) + seg("false", ["aus", "off"]) + "</div></div>";
        const lt = box.querySelector('[data-k="lerntipps"]');
        if (lt) lt.insertAdjacentHTML("afterend", zeile); else { const a = box.querySelector(".k-schnell"); if (a) a.insertAdjacentHTML("beforebegin", zeile); else box.insertAdjacentHTML("beforeend", zeile); }
      } catch (e) { console.error("einstieg64", e); }
      return r;
    };
    ui.actions.e64set = (arg, btn) => {
      Z.settings.einstieg64 = String(arg) === "true"; Z.saveSettings && Z.saveSettings();
      const w = btn && btn.closest(".k-wahl");
      if (w) w.querySelectorAll(".k-seg").forEach(x => { const an = x === btn; x.classList.toggle("an", an); x.setAttribute("aria-checked", an); });
      if (!Z.settings.einstieg64) { B.cur = null; verstecken(); }
    };
  }
  menue();

  Z.einstieg64 = {
    aktiv, erledigt, abhaken,
    jetzt: () => (B.cur && aktiv() ? B.cur.id : null),
    sichtbar: () => !!(el && el.classList.contains("an")),
    nurSchimmer: () => !!(B.cur && B.nurSchimmer),
    text: () => (el && el.classList.contains("an") ? el.textContent : ""),
    stand: () => ({ an: eingeschaltet(), aktiv: aktiv(), laeufe: fertigeLaeufe(), d: Object.assign({}, ST().d), cur: B.cur ? B.cur.id : null, sichtbar: !!(el && el.classList.contains("an")), geraet: geraet(), leuchtet: leuchtEl ? leuchtEl.id : null }),
    reset: () => { ST().d = {}; B.cur = null; B.slowDone = false; B.pause = 0; }
  };
})();
