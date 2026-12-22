/* W113 Schliff: offene Mängel aus der Schluss-QA von Fassung 1.1 (W109) – nur Darstellung und Bedienhinweise.
   1) Touch-Geräte: Handy/Tablet (Haupt-Zeiger grob, kein Hover, Touchpunkte, KEIN feiner Zeiger/Hover daneben) gelten von
      Anfang an als Touch – Touch-Knöpfe und Touch-Hinweise statt „Shift“/„A D laufen“ schon vor der ersten Berührung.
      Hybrid-Laptops (Maus/Trackpad + Touchschirm) bleiben bei Tastatur, bis wirklich getippt wird. Solange nur vermutet:
      erste Tastatur-, Maus- oder Controller-Eingabe stellt zurück (Knöpfe weg), wie vor W113 ohne Berührung.
      Dazu hochkant mit Touch: Musik-/Ton-Knöpfe bleiben unter der Karte (hud83 setzte sie sonst auf die Lebensleiste).
   2) Farben: „Farbsehschwäche“ (W103, Gefahrenzeichen) und der ältere „Farbenblind-Modus“ (W31, ganzes Bild) stehen jetzt
      zusammen unter Lesbarkeit: oben die Art, direkt darunter „Ganzes Bild umfärben“ (Prot./Deut./Trit., aus = nur
      Gefahrenzeichen) samt Vorschau. Beide Wahlen ziehen einander mit (Rot-Grün ↔ Prot./Deut., Blau-Gelb ↔ Trit.).
      Alte Einstellungen: wer früher nur den Farbenblind-Modus an hatte, bekommt einmalig die passende Gefahren-Palette dazu;
      nichts wird abgeschaltet.
   3) Waffenplätze: Namen nach einem Fund stehen ÜBER den Plätzen (vorher 15 px darunter: in 1920×1080 1 px über dem
      Bildrand, auf 62 px „Rostiges Kur…“ gekürzt) – bis 150 px breit, benachbarte Namen gestaffelt, am Bildrand eingerückt.
   4) Boss-Porträt zählt zur Boss-Leiste (Rechteck der Leiste schließt das überstehende Wappen ein): das Phasen-Namensband
      und Meldungen rücken unter das Porträt statt es zu berühren. Gebietstitel tritt zurück (durchscheinend), solange
      Schadenszahlen/Zurufe darüber fliegen (nicht im Bosskampf).
   5) Sprachwechsel mitten im Lauf: Bossname/-untertitel, Herausforderungstafel und ein gerade sichtbares Titelband (Gebiet,
      Phase mit Zitat) werden sofort in der neuen Sprache neu beschriftet (vorher deutsch bis zum Neuaufbau).
   6) (außerhalb: spielesaal.js-Eintrag „zerstoerer“ folgt dem Spieltext – ohne Waffe hinein, Waffen der Gefallenen am Ständer im Lager.)
   Schalter: Z.settings.schliff113 = false schaltet 1, 3, 4 und 5 ab (alter Zustand); die Farb-Zusammenlegung bleibt (nur Menü).
   Prüfhilfe: Z.schliff113.stand(). Kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.schliff113) return;
  const L = a => (Z.settings && Z.settings.lang === "en" ? a[1] : a[0]);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const an = () => !(Z.settings && Z.settings.schliff113 === false);
  const inp = Z.input, mm = q => { try { return !!(window.matchMedia && matchMedia(q).matches); } catch (_) { return false; } };
  const st = { vermutet: false, echt: false, zurueck: "", farbMig: "", namen: 0, weich: 0, sprache: 0 };

  /* ---------- 1) Touch-Gerät von Anfang an ---------- */
  function touchGeraet() {
    if (window.__zsPC) return false; /* PC-Programm */
    if (!(navigator.maxTouchPoints > 0)) return false;
    if (!mm("(pointer: coarse)") || mm("(hover: hover)")) return false;
    if (mm("(any-pointer: fine)") || mm("(any-hover: hover)")) return false; /* Hybrid-Laptop: Maus/Trackpad vorhanden */
    try { const g = navigator.getGamepads ? navigator.getGamepads() : []; for (let i = 0; g && i < g.length; i++) if (g[i] && g[i].connected) return false; } catch (_) {}
    return true;
  }
  let synth = false;
  addEventListener("touchstart", () => { if (!synth) st.echt = true; }, { passive: true, capture: true });
  function vermuten() {
    if (!an() || !Z.ui || st.echt || Z.ui.touchOn || !inp || inp.device === "pad" || !touchGeraet()) return;
    st.vermutet = true;
    synth = true;
    try { dispatchEvent(new Event("touchstart")); } catch (_) {} finally { synth = false; } /* ui.js: touchOn, Gerät „touch“, Knöpfe */
    if (!Z.ui.touchOn) { Z.ui.touchOn = true; inp.device = "touch"; }
  }
  function zuruecknehmen(warum) {
    if (!st.vermutet || st.echt || !Z.ui) return;
    st.vermutet = false; st.zurueck = warum;
    Z.ui.touchOn = false;
    const tc = document.getElementById("touch"); if (tc) tc.hidden = true;
    try { document.body.classList.remove("touchspiegel"); } catch (_) {}
  }
  addEventListener("keydown", e => { if (st.vermutet && !st.echt && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) { zuruecknehmen("taste"); if (inp.device === "touch") inp.device = "keys"; } }, true);
  addEventListener("pointerdown", e => { if (st.vermutet && !st.echt && e.pointerType === "mouse") { zuruecknehmen("maus"); if (inp.device === "touch") inp.device = "keys"; } }, true);
  setInterval(() => { if (st.vermutet && !st.echt && inp && inp.device === "pad") zuruecknehmen("pad"); }, 250);
  vermuten();

  /* ---------- 2) Farbsehschwäche + Farbenblind-Modus zusammen ---------- */
  {
    const s = Z.settings;
    if (s && !s.w113farb) { /* einmalig: alter Farbenblind-Modus → passende Gefahren-Palette dazu (nur erweitern) */
      if (s.farbe103 === 0 || s.farbe103 == null) { if (s.farbsicht === "prot" || s.farbsicht === "deut") { s.farbe103 = 1; st.farbMig = s.farbsicht; } else if (s.farbsicht === "trit") { s.farbe103 = 2; st.farbMig = "trit"; } }
      s.w113farb = 1; try { Z.saveSettings && Z.saveSettings(); } catch (_) {}
    }
  }
  const ZIEL103 = { prot: 1, deut: 1, trit: 2 };
  const markSeg = (zeile, arg) => { if (!zeile) return; zeile.querySelectorAll(".k-seg").forEach(x => { const a = x.dataset.arg === arg; x.classList.toggle("an", a); x.setAttribute("aria-checked", a); }); };
  let koppeln = false;
  function farbMenue() {
    const ui = Z.ui; if (!ui || !ui.komfort || !ui.actions || !ui.actions.f103set || !ui.actions.w31set) return setTimeout(farbMenue, 80);
    const k0 = ui.komfort;
    ui.komfort = function () {
      const r = k0.apply(this, arguments);
      try {
        const box = document.querySelector("#modal .komfort"), z1 = box && box.querySelector('[data-k="farbe103"]'), z2 = box && box.querySelector('[data-k="farbsicht"]');
        if (z1 && z2 && !z2.dataset.w113) {
          z2.dataset.w113 = "1";
          const h3 = z2.previousElementSibling, vs = z2.nextElementSibling && z2.nextElementSibling.classList.contains("w31-vorschau") ? z2.nextElementSibling : null;
          z1.parentNode.insertBefore(z2, z1.nextSibling);
          if (vs) z2.parentNode.insertBefore(vs, z2.nextSibling);
          if (h3 && h3.tagName === "H3" && (!h3.nextElementSibling || h3.nextElementSibling.tagName === "H3")) h3.remove(); /* „Farben“ ist leer geworden */
          const b2 = z2.querySelector(".k-text b"), s2 = z2.querySelector(".k-text small"), s1 = z1.querySelector(".k-text small");
          if (b2) b2.textContent = L(["Ganzes Bild umfärben", "Recolour the whole picture"]);
          if (s2) s2.textContent = L(["Früher „Farbenblind-Modus“. Zusätzlich alle Farben im Bild (Gift, Feuer, Karte, Anzeigen) für Protanopie, Deuteranopie oder Tritanopie abbilden, mit Symbolen für Gift ◆ und Feuer ▲. Folgt der Wahl darüber; „aus“ = nur die Gefahrenzeichen.",
            "Formerly 'Colour-blind mode'. Also maps every colour in the picture (poison, fire, map, HUD) for protanopia, deuteranopia or tritanopia, with symbols for poison ◆ and fire ▲. Follows the choice above; 'off' = hazard markers only."]);
          if (s1) s1.textContent = L(["Farben der Gefahrenzeichen (Geschosse, Bodenmarken, Ausholen, Fallen): Rot-Grün (Protanopie/Deuteranopie), Blau-Gelb (Tritanopie) oder Hoher Kontrast bei schwierigem Licht. Stellt „Ganzes Bild umfärben“ darunter passend mit.",
            "Hazard marker colours (projectiles, ground markers, wind-ups, traps): red-green (protanopia/deuteranopia), blue-yellow (tritanopia) or high contrast for difficult light. Sets 'Recolour the whole picture' below to match."]);
          z2.classList.add("w113-unter");
        }
      } catch (e) { console.error("schliff113", e); }
      return r;
    };
    const f0 = ui.actions.f103set, w0 = ui.actions.w31set;
    ui.actions.f103set = function (arg) {
      const r = f0.apply(this, arguments);
      if (koppeln) return r;
      try {
        const v = +arg, fs = Z.settings.farbsicht;
        const ziel = v === 1 ? (fs === "prot" || fs === "deut" ? fs : "deut") : v === 2 ? "trit" : "aus";
        if (fs !== ziel) { koppeln = true; const z2 = document.querySelector('#modal [data-k="farbsicht"]'), btn = z2 && z2.querySelector('.k-seg[data-arg="farbsicht|' + ziel + '"]'); try { ui.actions.w31set("farbsicht|" + ziel, btn); } finally { koppeln = false; } }
      } catch (e) { console.error("schliff113", e); }
      return r;
    };
    ui.actions.w31set = function (arg) {
      const r = w0.apply(this, arguments);
      if (koppeln) return r;
      try {
        const p = String(arg).split("|");
        if (p[0] === "farbsicht" && ZIEL103[p[1]] && Z.settings.farbe103 !== ZIEL103[p[1]]) {
          koppeln = true; try { Z.farbe103 && Z.farbe103.setzen(ZIEL103[p[1]]); markSeg(document.querySelector('#modal [data-k="farbe103"]'), String(ZIEL103[p[1]])); } finally { koppeln = false; }
        }
      } catch (e) { console.error("schliff113", e); }
      return r;
    };
  }
  addEventListener("load", () => setTimeout(farbMenue, 120)); /* nach farbe103.js und zugang.js (die ui.komfort selbst einhüllen) */

  /* ---------- 3) Namen über den Waffenplätzen ---------- */
  try {
    const css = document.createElement("style");
    css.textContent =
      "body.s113 #hud .slot .n{bottom:calc(100% + 11px);max-width:150px;line-height:1.25;padding:0 3px;border-radius:4px;background:rgba(14,9,11,.55)}" +
      "body.s113 #hud .slot.s113hoch .n{bottom:calc(100% + 28px)}" +
      "body.s113 #hud .slot.s113re .n{left:auto;right:-6px;transform:none}" +
      "body.s113 #hud .slot.s113li .n{left:-6px;transform:none}" +
      "body.s113 #hud .slot.s113weg .n{opacity:0}" +
      "body.s113 #hud .slot:not(.neu) .n{background:transparent}" +
      /* 1b) Touch hochkant: Musik-/Ton-Knöpfe (hud83 setzt sie mit Touch links neben die rechte Spalte – quer richtig, hochkant
             lagen sie auf der Lebensleiste) bleiben unter der Karte, über Karte/Pause-Knopf (die stehen bei 170 px) */
      "@media (orientation:portrait){body.s113.h83.h83-touch #hud .hr .ton-regler{position:static;flex-direction:row}}" +
      /* 4b) Gebietstitel tritt hinter Kampfzahlen zurück */
      "#banner{transition:opacity .8s,filter .3s}#banner.s113weich{filter:opacity(.22)}";
    document.head.appendChild(css);
  } catch (_) {}
  function namen() {
    const b = document.body; if (!b) return;
    b.classList.toggle("s113", an()); if (!an()) return;
    const sl = ["a1", "a2", "s1", "s2"].map(k => document.getElementById("slot-" + k)).filter(Boolean);
    let vor = -1, vorHoch = false, n = 0;
    const kasten = !sl.some(el => el.classList.contains("neu")) ? [] : ["card", "prompt"].map(id => document.getElementById(id)).filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
    sl.forEach((el, i) => {
      const nn = el.querySelector(".n"), zeig = el.classList.contains("neu") && nn && nn.textContent;
      if (!zeig) { el.classList.remove("s113hoch", "s113re", "s113li", "s113weg"); return; }
      n++;
      const hoch = vor >= 0 && vor === i - 1 && !vorHoch; /* Nachbar zeigt auch einen Namen: eine Zeile höher */
      el.classList.toggle("s113hoch", hoch); vor = i; vorHoch = hoch;
      el.classList.remove("s113re", "s113li");
      const r = nn.getBoundingClientRect();
      if (r.right > innerWidth - 4) el.classList.add("s113re"); else if (r.left < 4) el.classList.add("s113li");
      /* Fundkarte/Hinweis direkt darüber: Name weicht (die Karte nennt die Waffe ohnehin) */
      const r2 = nn.getBoundingClientRect();
      el.classList.toggle("s113weg", kasten.some(k => k.left < r2.right && k.right > r2.left && k.top < r2.bottom && k.bottom > r2.top));
    });
    st.namen = n;
  }
  setInterval(namen, 120);

  /* ---------- 4a) Boss-Porträt gehört zur Boss-Leiste ---------- */
  {
    const bb = document.getElementById("bossbar"), gbr = Element.prototype.getBoundingClientRect;
    if (bb) bb.getBoundingClientRect = function () {
      const r = gbr.call(this);
      if (!an() || !(r.height > 0)) return r;
      const p = this.querySelector("img.boss-portraet"); if (!p) return r;
      const q = gbr.call(p); if (!(q.height > 0)) return r;
      const cs = getComputedStyle(p); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return r;
      const l = Math.min(r.left, q.left), t = Math.min(r.top, q.top), re = Math.max(r.right, q.right), u = Math.max(r.bottom, q.bottom + 4);
      return new DOMRect(l, t, re - l, u - t);
    };
  }
  /* ---------- 4b) Gebietstitel unter Kampfzahlen durchscheinend ---------- */
  function cssJeWelt(cv) { return Z.gfx.scale / (cv.width / (parseFloat(cv.style.width) || cv.clientWidth || 1)); }
  let weichBis = 0;
  function weich() {
    const bn = document.getElementById("banner"); if (!bn) return;
    const jetzt = performance.now();
    const boss = document.body.classList.contains("bosskampf") || (Z.level && Z.level.arena) || (Z.boss && !Z.bossDefeated);
    if (!an() || !bn.classList.contains("an") || boss || !Z.fx || !Z.cam || !Z.gfx) { if (bn.classList.contains("s113weich")) bn.classList.remove("s113weich"); return; }
    const T = Z.fx.texts || [];
    let treffer = false;
    if (T.length) {
      const cv = document.getElementById("cv"); if (!cv) return;
      const k = cssJeWelt(cv), c = cv.getBoundingClientRect(), b = bn.getBoundingClientRect();
      for (let i = 0; i < T.length && !treffer; i++) {
        const t = T[i]; if (!t || t.t >= t.life) continue;
        const x = c.left + ((t._bx != null ? t._bx : t.x) + (t._ox || 0) - Z.cam.x) * k, y = c.top + (t.y + (t._oy || 0) - Z.cam.y) * k;
        const h = (t.big ? 22 : 14) * k, w = Math.max(h, String(t.txt).length * h * 0.55);
        if (x + w / 2 > b.left - 6 && x - w / 2 < b.right + 6 && y > b.top - 6 && y - h < b.bottom + 6) treffer = true;
      }
    }
    if (treffer) { weichBis = jetzt + 450; if (!bn.classList.contains("s113weich")) { bn.classList.add("s113weich"); st.weich++; } }
    else if (jetzt > weichBis && bn.classList.contains("s113weich")) bn.classList.remove("s113weich");
  }
  setInterval(weich, 90);

  /* ---------- 5) Sprachwechsel: Bossname und Herausforderungstafel neu beschriften ---------- */
  let lang = Z.settings ? Z.settings.lang : "de";
  const RW = [["Glut", "embers"], ["Schriftrolle", "scroll"], ["Segen", "blessing"], ["Splitter", "shards"], ["Heilung", "healing"],
    ["Herausforderungen", "Challenges"], ["Herausforderung", "Challenge"], ["hält", "holding"]];
  const zwei = v => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string";
  const beide = f => { const l0 = Z.settings.lang; try { Z.settings.lang = "de"; const a = f(); Z.settings.lang = "en"; return [a, f()]; } catch (_) { return null; } finally { Z.settings.lang = l0; } };
  function bandPaare() { /* Titelband: Gebiet (Name, Untertitel, Geschichte), Durchgang, Boss und Phasen */
    const out = [["Hier beginnt jeder Lauf. Mit leeren Händen.", "Every run begins here. Empty-handed."], ["Durchgang", "Passage"], ["Weiter nach: ", "Onward to: "]];
    const lv = Z.level, B = lv && Z.BIOMES ? Z.BIOMES[lv.id] || (Z.ARENAS && Z.ARENAS[lv.id] ? Z.BIOMES[Z.ARENAS[lv.id].base] : null) : null;
    if (B) for (const k in B) if (zwei(B[k])) out.push(B[k]);
    if (lv && Z.areaName) { for (const id of [lv.id, lv.to]) if (id) { const p = beide(() => Z.areaName(id)); if (p && zwei(p)) out.push(p); } }
    const e = Z.boss; if (e && e.def) { for (const k in e.def) if (zwei(e.def[k])) out.push(e.def[k]); (e.def.phases || []).forEach(ph => { for (const k in ph) if (zwei(ph[k])) out.push(ph[k]); }); }
    return out;
  }
  function paare(extra) {
    const out = RW.slice().concat(extra || []), C = Z.chState ? Z.chState() : null;
    if (C && C.list) for (const x of C.list) for (const k in x.h) {
      const v = x.h[k]; if (!Array.isArray(v) || v.length !== 2 || typeof v[0] !== "string" || typeof v[1] !== "string") continue;
      out.push([v[0].replace(/\{n\}/g, x.need), v[1].replace(/\{n\}/g, x.need)]);
    }
    return out.sort((a, b) => Math.max(b[0].length, b[1].length) - Math.max(a[0].length, a[1].length));
  }
  function uebersetzen(el, en, extra) {
    const P = paare(extra), von = en ? 0 : 1, zu = en ? 1 : 0;
    const tr = s => { let o = s; for (const p of P) if (p[von] && p[von] !== p[zu] && o.indexOf(p[von]) >= 0) o = o.split(p[von]).join(p[zu]); return o; };
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, z = 0;
    while ((n = w.nextNode())) { const a = n.nodeValue, b = tr(a); if (a !== b) { n.nodeValue = b; z++; } }
    el.querySelectorAll("[title]").forEach(e => { const a = e.getAttribute("title"), b = tr(a); if (a !== b) e.setAttribute("title", b); });
    return z;
  }
  function bossName() {
    const e = Z.boss && !Z.bossDefeated ? Z.boss : null, el = document.getElementById("bossname"); if (!e || !e.def || !el) return;
    const sm = el.querySelector("small"), t = el.firstChild;
    if (t && t.nodeType === 3) t.nodeValue = Z.L(e.def.n); else el.insertBefore(document.createTextNode(Z.L(e.def.n)), el.firstChild);
    if (sm) {
      const ph = e.def.phases && !e.def.phaseFollow ? e.def.phases : [], cur = ph[e.phase || 0], roman = ["", "II", "III", "IV", "V"][e.phase || 0] || "";
      sm.textContent = (e.phase || 0) > 0 && cur && cur.name ? "Phase " + roman + " · " + Z.L(cur.name) : Z.L(e.def.title || ["", ""]);
    }
  }
  setInterval(() => {
    const l = Z.settings ? Z.settings.lang : "de"; if (l === lang) return; lang = l;
    if (!an()) return;
    try { bossName(); } catch (e) { console.error("schliff113", e); }
    try { const hf = document.getElementById("hfzeile"); if (hf && hf.innerHTML) uebersetzen(hf, l === "en"); } catch (e) { console.error("schliff113", e); }
    try { const bn = document.getElementById("banner"); if (bn && bn.innerHTML && (bn.classList.contains("an") || +getComputedStyle(bn).opacity > 0.02)) uebersetzen(bn, l === "en", bandPaare()); } catch (e) { console.error("schliff113", e); }
    st.sprache++;
  }, 200);

  Z.schliff113 = {
    stand: () => Object.assign({ an: an(), touchGeraet: touchGeraet(), touchOn: !!(Z.ui && Z.ui.touchOn), geraet: inp ? inp.device : "" }, st),
    touchGeraet, vermuten, uebersetzen, namen, weich
  };
})();
