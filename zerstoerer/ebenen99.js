/* Glut und Asche · W99 Ebenen: nichts liegt über etwas Wichtigem (ebenen99.js)
   Befund (Messung aller Hinweis-Ebenen in 412×860, 860×412, 1280×800, 1920×1080; Bilder unter test/w99):
   - Viele Module legen ihre Texte selbst ab (Fundkarte, Einstiegshinweis, Erste-Male-Pop-up, Sprechblase, Chronik,
     Koop-Hinweis, Meldungen, Gebiets-/Boss-Titelkarte) und weichen nur einem Teil der anderen aus. Ergebnis:
     Hochformat – die Fundkarte lag über dem zurückgetretenen Pop-up und reichte über den Touch-Knopf „Karte“, das
     zurückgetretene Pop-up stand blass unter der Lebensleiste; Querformat – „Aufheben“ mitten auf der Fundkarte, das
     Pop-up halb über „Rolle“; überall – Einstiegshinweis, Sprechblase und Boss-Titelkarte übereinander.
   - Spieler 2 wurde innerhalb von Ezekiels Zeichnung gemalt (koop.js zeichnet ihn aus Ezekiels drawPlayer heraus) und
     erbte so dessen Verzerrungen: Umdrehen (W80, bis zur Spiegelung), Größe im Stollen, Treppenversatz.
   Abhilfe – eine zentrale Regel statt vieler Einzelflicken:
   1) Rangfolge (wichtig zuerst): Touch-Knöpfe und HUD (fest, werden nie verdeckt) · Gebiets-/Boss-Titelkarte ·
      Fundkarte · „[E] Aufheben“ · Einstiegshinweis · Erste-Male-Pop-up · Koop-Hinweis · Sprechblase · Lagerkarte ·
      Meldungen · Chronikzeile · Schild-Lupe · Aufheben-Marke · Weltmeldungen. Jede Ebene bleibt, wo ihr Modul sie hinlegt; schneidet sie
      etwas Wichtigeres, rückt sie um das kleinste Stück daneben (CSS-Eigenschaft translate – die Lage der Module bleibt
      unberührt), sonst tritt sie unsichtbar zurück, bis Platz ist (Erste-Male-Pop-up: die Zeit steht solange).
      Ein schon zurückgetretenes Pop-up (blass) über anderem: ganz weg statt blass darunter.
   2) Gefahr in Heldennähe: liegt ein Text über Ezekiel oder über einem Gegner, Geschoss, einer Falle oder Gefahrfläche nahe
      bei ihm, wird er durchscheinend.
   3) Spieler 2 (und Rex) zeichnen mit der reinen Weltlage (vor Ezekiel gemerkt) – nur ihre eigenen Verzerrungen.
   4) Fenster über Fenster: das Schließen-Versprechen (onClose) des unteren Fensters geht nicht mehr verloren (ui.js, W99).
   Nur Lage und Darstellung, keine Spielwerte. Schalter Z.settings.ebenen99 (Komfort → „Hinweise weichen aus“).
   Prüfhilfe: Z.ebenen99.{stand(), ebenen(), jetzt()}. Farben: keine (nur Lage/Deckkraft). */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.ebenen99) return;
  const L = v => Z.L(v);
  const esc = Z.U.esc;
  if (Z.settings && typeof Z.settings.ebenen99 !== "boolean") Z.settings.ebenen99 = true;
  const an = () => !Z.settings || Z.settings.ebenen99 !== false;
  const kannSchieben = !!(window.CSS && CSS.supports && CSS.supports("translate", "1px 1px"));

  /* ---------- Stil ---------- */
  const st = document.createElement("style"); st.id = "e99-stil";
  st.textContent = ".e99weg{opacity:0!important;visibility:hidden!important}" +
    ".e99durch{opacity:.3!important}";
  document.head.appendChild(st);

  /* Rangfolge: [Schlüssel, Auswahl, Rang, Art]  fest = bleibt liegen, ist Hindernis · karte = weicht nur Knöpfen/HUD/Titelkarte ·
     text = weicht allem Wichtigeren · meld = Meldungen (bleiben im Meldungsbereich beim HUD, treten über Wichtigerem zurück) ·
     klein = tritt nur zurück */
  const EB = [
    ["banner", "#banner", 100, "fest"],
    ["card", "#card", 90, "karte"],
    ["prompt", "#prompt", 88, "fest"],
    ["e64", "#e64", 80, "text"],
    ["k89", "#k89", 75, "text"],
    ["k68", "#k68", 74, "text"],
    ["bubble", "#bubble", 70, "text"],
    ["lagerkarte", "#w65karte", 65, "text"],
    ["meldungen", "#meldungen", 50, "meld"],
    ["chronik", "#w56-chronik", 40, "text"],
    ["lupe", "#k89lupe", 35, "klein"],
    ["marke", "#k89marke", 30, "klein"],
    ["ziel102", "#lx102ziel", 20, "klein"] // W102: Zielzeile (lexikon102.js) unter den Vorräten – tritt hinter allem anderen zurück
  ];
  const ZU = {}; /* Schlüssel → { el, dx, dy, weg, durch, frei (Zeitpunkt seit frei), bis } */
  const stat = { laeufe: 0, verschoben: 0, weg: 0, durch: 0, ms: 0, p2: 0 };
  const schneidet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b });
  const schieb = (r, dx, dy) => R(r.left + dx, r.top + dy, r.right + dx, r.bottom + dy);

  function aktiv(k, el) {
    if (!el || el.hidden || !el.isConnected) return false;
    if (k === "banner") return (el.classList.contains("an") && document.body.classList.contains("banner-an")) || +getComputedStyle(el).opacity > 0.05; /* auch beim Ausblenden (0,8 s) – dort legten sich Pop-ups schon darüber */ // W99b: bis fast unsichtbar (CI: Einstiegshinweis lag über der ausblendenden Titelkarte, Deckkraft 0,1–0,15)
    if (k === "e64" || k === "k89" || k === "k68" || k === "chronik" || k === "lagerkarte" || k === "lupe") return el.classList.contains("an");
    if (k === "meldungen") return el.children.length > 0 && !el.classList.contains("w73warte");
    return true;
  }
  /* sichtbar genug, um zu stören? (Deckkraft der Kette; transitions zählen mit) */
  function deck(el) {
    let o = 1, n = el;
    while (n && n.nodeType === 1 && n !== document.body) {
      const cs = getComputedStyle(n);
      if (cs.display === "none") return 0;
      if (n !== el || !n.classList.contains("e99weg")) o *= +cs.opacity;
      n = n.parentElement;
    }
    return o;
  }

  /* ---------- feste Hindernisse: Touch-Knöpfe, HUD (zwischengespeichert) ---------- */
  const FEST = { r: null, t: 0 };
  addEventListener("resize", () => { FEST.r = null; for (const k in ZU) frei(ZU[k]); /* andere Fenstergröße = anderes --hud */ });
  addEventListener("orientationchange", () => { FEST.r = null; });
  function fest(jetzt) {
    const er = Z.nmBannerOrt ? Z.nmBannerOrt() : null; /* Tafel „Seltenes Ereignis“ (nemesis.js, im Bild gemalt) */
    if (FEST.r && FEST.er === !!er && jetzt - FEST.t < 400 && jetzt >= FEST.t) return FEST.r;
    const out = er ? [{ k: "ereignis", r: R(er.left - 3, er.top - 3, er.right + 3, er.bottom + 3) }] : [];
    FEST.er = !!er;
    document.querySelectorAll("#touch .tb").forEach(n => {
      if (!n.offsetParent) return; const q = n.getBoundingClientRect(); if (q.width > 0 && q.height > 0) out.push({ k: "touch:" + n.id, r: R(q.left - 3, q.top - 3, q.right + 3, q.bottom + 3) });
    });
    const hud = document.getElementById("hud");
    if (hud && !hud.hidden) document.querySelectorAll("#hpbar, #hud .res, #bless, #area, #minimap, #hud .hb .slot, #bossbar, #koop-hl, #fsbtn, #tonplatz").forEach(n => {
      if (!n.offsetParent || n.hidden) return; const q = n.getBoundingClientRect(); if (q.width > 2 && q.height > 2) out.push({ k: "hud:" + (n.id || n.className), r: R(q.left, q.top, q.right, q.bottom) });
    });
    FEST.r = out; FEST.t = jetzt; return out;
  }

  /* ---------- Gefahr in Heldennähe (Bildschirm) ---------- */
  function gefahrNah() {
    try {
      if (!Z.klar89 || !Z.klar89.gefahren || !Z.player || !Z.level) return null;
      const g = Z.klar89.gefahren(); if (!g.length) return null;
      const p = g[0], cx = (p.left + p.right) / 2, cy = (p.top + p.bottom) / 2, k = Math.max(innerWidth, innerHeight);
      const rad = Math.max(140, k * 0.2), nah = [];
      for (let i = 1; i < g.length; i++) { const q = g[i], qx = (q.left + q.right) / 2, qy = (q.top + q.bottom) / 2; if (Math.hypot(qx - cx, qy - cy) < rad) nah.push(q); }
      return { held: p, nah };
    } catch (_) { return null; }
  }
  /* Anteil des Helden-Rechtecks, den r verdeckt */
  function heldAnteil(r, p) {
    if (!p) return 0;
    const w = Math.min(r.right, p.right) - Math.max(r.left, p.left), h = Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top);
    return w > 0 && h > 0 ? (w * h) / Math.max(1, (p.right - p.left) * (p.bottom - p.top)) : 0;
  }

  /* ---------- Ausweichen: kleinste Verschiebung, die frei ist ---------- */
  function ausweichen(b, hind, maxX, maxY) {
    const m = 4, W = innerWidth, H = innerHeight;
    const imBild = r => r.left >= m && r.top >= m && r.right <= W - m && r.bottom <= H - m;
    const frei = r => imBild(r) && !hind.some(h => schneidet(h, r));
    let best = null, bestK = 1e9;
    const pruef = (dx, dy) => {
      if (Math.abs(dx) > maxX || Math.abs(dy) > maxY) return;
      const k = Math.abs(dx) * 1.25 + Math.abs(dy);
      if (k >= bestK) return;
      if (frei(schieb(b, dx, dy))) { best = [dx, dy]; bestK = k; }
    };
    const kand = (r, dx0, dy0) => {
      const out = [];
      for (const h of hind) {
        if (!schneidet(h, r)) continue;
        out.push([dx0, dy0 + h.bottom + 6 - r.top], [dx0, dy0 + h.top - 6 - r.bottom], [dx0 + h.right + 6 - r.left, dy0], [dx0 + h.left - 6 - r.right, dy0]);
      }
      /* Bildrand */
      if (r.left < m) out.push([dx0 + m - r.left, dy0]); if (r.right > W - m) out.push([dx0 + W - m - r.right, dy0]);
      if (r.top < m) out.push([dx0, dy0 + m - r.top]); if (r.bottom > H - m) out.push([dx0, dy0 + H - m - r.bottom]);
      return out;
    };
    const erste = kand(b, 0, 0);
    for (const [dx, dy] of erste) pruef(dx, dy);
    if (!best) for (const [dx, dy] of erste) { /* zweite Stufe: vom ersten Versuch aus weiter */
      if (Math.abs(dx) > maxX || Math.abs(dy) > maxY) continue;
      for (const [dx2, dy2] of kand(schieb(b, dx, dy), dx, dy)) pruef(dx2, dy2);
    }
    return best;
  }

  function setze(z, dx, dy) {
    dx = Math.round(dx); dy = Math.round(dy);
    if (z.dx === dx && z.dy === dy) return;
    z.dx = dx; z.dy = dy;
    /* gemessen wird in Bildschirmpunkten, „translate“ zählt aber in den Maßen des Elements: Karte und Sprechblase tragen das
       CSS-zoom der Anzeige (--hud, auf kleinen Schirmen 0,7). Ohne Umrechnung lag die Karte daneben, der nächste Lauf rechnete
       mit einem falschen eigenen Platz – und schob sie zurück, immer im Wechsel. */
    const f = z.el.currentCSSZoom || +getComputedStyle(z.el).zoom || 1;
    z.el.style.translate = dx || dy ? (dx / f).toFixed(2) + "px " + (dy / f).toFixed(2) + "px" : "";
  }
  function klasse(z, k, v) { if (z.el.classList.contains(k) !== v) z.el.classList.toggle(k, v); }
  function frei(z) { if (!z.el) return; setze(z, 0, 0); klasse(z, "e99weg", false); klasse(z, "e99durch", false); z.weg = z.durch = false; z.seit = 0; }
  function allesFrei() { for (const k in ZU) frei(ZU[k]); if (Z.ui) Z.ui.w99warte = false; document.querySelectorAll(".weltmeldung.e99weg").forEach(el => el.classList.remove("e99weg")); }

  function schnell106() { // W106
    if (Z.gfx && Z.gfx.off && Z.gfx.off.e106) return false;
    // W106b: Grund steht in stat.nicht106 („zu:<Ebene>“ = noch verschoben/zurückgetreten – der volle Lauf gibt sie frei, sobald sie weg ist)
    for (const k in ZU) { const z = ZU[k]; if (z.dx || z.dy || z.weg || z.durch) { stat.nicht106 = "zu:" + k; return false; } }
    for (const e of EB) { if (e[3] === "fest") continue; const el = document.querySelector(e[1]); if (el && aktiv(e[0], el)) { stat.nicht106 = e[0]; return false; } }
    if (document.querySelector(".weltmeldung")) { stat.nicht106 = "welt"; return false; }
    return true;
  }
  let letzt = 0, warAn = true, geplant = false;
  function weltmeldungen(jetzt, t0, platz, trifft, titelWeg) {
    /* Weltmeldungen („Geheimnis 1/7“, Fallen-Hinweis …): kurze Zeilen an der Welt – über Wichtigerem treten sie zurück */
    document.querySelectorAll(".weltmeldung").forEach(el => {
      const q = el.getBoundingClientRect(), w = q.width > 1 && trifft(platz, R(q.left, q.top, q.right, q.bottom));
      if (el.classList.contains("e99weg") !== w) { el.classList.toggle("e99weg", w); if (w) stat.weg++; }
    });
    { const zm = ZU.meldungen; let mw = !!(zm && zm.weg);
      // W99b: höchstens 4 s am Stück warten – liegt dauerhaft Wichtigeres im Meldungsbereich, verfallen sie wie früher (sonst blieben sie ewig)
      if (mw) { if (!zm.wartet0) zm.wartet0 = jetzt; if (jetzt - zm.wartet0 > 4000) mw = false; } else if (zm) zm.wartet0 = 0;
      if (Z.ui && !!Z.ui.w99warte !== mw) Z.ui.w99warte = mw; } /* Meldungen warten, solange sie zurückstehen */
    /* Titelkarte: blendet sie schon aus („an“ ist weg), bleibt sie zurückgetreten. Sonst schaukelte es sich auf: ausgeblendet zählt
       sie nicht mehr als Hindernis → kommt zurück → zählt wieder → tritt zurück … */
    { const z = ZU.banner; if (z && z.el && z.weg && !(z.el.classList.contains("an") && document.body.classList.contains("banner-an"))) titelWeg = true;
      if (z && z.el && z.weg !== titelWeg) { z.weg = titelWeg; klasse(z, "e99weg", titelWeg); if (titelWeg) stat.weg++; } }
    stat.ms += performance.now() - t0;
  }
  const trifft = (L0, r) => L0.some(h => schneidet(h, r));
  /* wohin mit dem Text? [dx, dy]; [0, 0] = eigener Platz; null = nirgends (tritt zurück). hind = harte, weich = weiche Hindernisse */
  function platzWahl(z, basis, rang, hind, weich, jetzt) {
    let wahl = null;
    const hw = hind.concat(weich);
    const alt = (z.dx || z.dy) ? schieb(basis, z.dx, z.dy) : null;
    if (!trifft(hw, basis)) {
      /* zurück an den eigenen Platz erst nach kurzer Ruhe (kein Hin und Her, wenn der Held läuft) */
      if (alt && !trifft(hw, alt)) { if (!z.null0) z.null0 = jetzt; wahl = jetzt - z.null0 > 300 ? [0, 0] : [z.dx, z.dy]; }
      else wahl = [0, 0];
    } else {
      z.null0 = 0;
      if (alt && !trifft(hw, alt)) wahl = [z.dx, z.dy];
      else wahl = ausweichen(basis, hw, innerWidth * 0.6, innerHeight * 0.45);
      if (!wahl && rang < 60) { /* Nebensächliches (Meldungen, Chronik) legt sich nie über den Helden: tritt zurück */ }
      else if (!wahl) { /* kein Platz neben Held und Gefahr: nur noch Wichtigerem ausweichen, dann durchscheinend */
        if (!trifft(hind, basis)) wahl = [0, 0];
        else if (alt && !trifft(hind, alt)) wahl = [z.dx, z.dy];
        else wahl = ausweichen(basis, hind, innerWidth * 0.6, innerHeight * 0.45);
      }
    }
    return wahl;
  }
  /* Gefahr in Heldennähe darunter (oder ein guter Teil des Helden): durchscheinend */
  function ueberdeckt(lage, gefN, held) {
    return trifft(gefN, lage) || heldAnteil(lage, held) > 0.35 || (held && schneidet(lage, R(held.left + 3, held.top + 3, held.right - 3, held.bottom - 3))) /* W99d: jede echte Überdeckung des Helden (CI Hochformat: Pop-up nach dem Ausweichen halb über Ezekiel, voll deckend) */;
  }
  function lauf(jetzt) {
    const t0 = performance.now();
    stat.laeufe++;
    // W106: Schnellweg – keine bewegliche Ebene sichtbar, nichts verschoben/zurückgetreten, keine Weltmeldung: dann gibt es nichts
    //       abzulegen (Ergebnis wie der volle Lauf), und HUD-/Touch-Lagen, Deckkraft und Gefahren müssen nicht gelesen werden
    if (schnell106()) { stat.nicht106 = ""; /* W106b: Grund zurücksetzen – sonst blieb der letzte Grund stehen und sah wie „Schnellweg nie wieder“ aus */ const zm = ZU.meldungen; if (zm) zm.wartet0 = 0; if (Z.ui && Z.ui.w99warte) Z.ui.w99warte = false; stat.schnell106 = (stat.schnell106 || 0) + 1; stat.ms += performance.now() - t0; return; }
    const fe = fest(jetzt), hart = fe.filter(x => x.k[0] === "t").map(x => x.r), hartN = hart.length; /* Touch-Knöpfe zuerst */
    for (const x of fe) if (x.k[0] !== "t") hart.push(x.r);
    const G = gefahrNah(), held = G ? G.held : null, gefN = G ? G.nah : [];
    const weich = (held ? [held] : []).concat(gefN); /* weiche Hindernisse: lieber daneben, notfalls durchscheinend darüber */
    const platz = hart.slice(); /* alles, was schon liegt */
    const knopf = hart.slice(0, hartN), titel = [];
    let titelWeg = false;
    for (const [k, sel, rang, art] of EB) {
      const el = document.querySelector(sel);
      let z = ZU[k];
      if (!z || z.el !== el) { if (z && z.el) frei(z); z = ZU[k] = { el, dx: 0, dy: 0, weg: false, durch: false, seit: 0, null0: 0, art }; }
      if (!el) continue;
      if (!aktiv(k, el)) { if (z.dx || z.dy || z.weg || z.durch) frei(z); continue; }
      const q = el.getBoundingClientRect();
      if (q.width < 2 || q.height < 2) continue;
      const basis = R(q.left - z.dx, q.top - z.dy, q.right - z.dx, q.bottom - z.dy);
      if (art === "fest") { platz.push(basis); if (k === "banner") titel.push(basis); continue; }
      const o = deck(el);
      if (o < 0.04 && !z.weg) { if (z.dx || z.dy || z.durch) frei(z); continue; } /* unsichtbar (wartet, ausgeblendet): stört nichts */
      /* Fundkarte weicht nur Knöpfen, HUD und Titelkarte; Meldungen gehören zum HUD (nur Knöpfe und Texte zählen) */
      const hind = art === "karte" ? hart.concat(titel) : art === "meld" ? knopf.concat(platz.slice(hart.length)) : platz;
      /* blasses, zurückgetretenes Pop-up (klar89), Meldungen, kleine Marken: nicht verschieben – über anderem ganz weg */
      const nurWeg = (k === "k89" && el.classList.contains("zurueck")) || art === "klein" || art === "meld" || !kannSchieben;
      let wahl = null, weg = false;
      const blass = k === "k89" && el.classList.contains("zurueck");
      if (nurWeg) { if (!trifft(hind, basis) && !(blass && trifft(weich, basis))) wahl = [0, 0]; } /* blasser Text über dem Helden: nur Rauschen */
      else wahl = platzWahl(z, basis, rang, hind, weich, jetzt);
      if (!wahl && art === "karte") { /* die Fundkarte verschwindet nie: notfalls nur den Touch-Knöpfen ausweichen, sonst bleibt sie */
        wahl = !trifft(knopf, basis) ? [0, 0] : ausweichen(basis, knopf, innerWidth * 0.6, innerHeight * 0.45) || [0, 0];
        if (trifft(titel, schieb(basis, wahl[0], wahl[1]))) titelWeg = true; /* dann tritt der Gebietsname zurück (er kommt ja nur kurz) */
      }
      if (!wahl) weg = true;
      /* aus dem Versteck erst nach kurzer Ruhe zurück (kein Flackern an der Grenze) */
      if (!weg && z.weg) { if (!z.seit) z.seit = jetzt; if (jetzt - z.seit < 250) weg = true; } else z.seit = 0;
      if (weg) {
        if (!z.weg) { stat.weg++; z.weg = true; }
        klasse(z, "e99weg", true); klasse(z, "e99durch", false); z.durch = false;
        continue;
      }
      if (z.weg) { z.weg = false; klasse(z, "e99weg", false); }
      if ((wahl[0] || wahl[1]) && (wahl[0] !== z.dx || wahl[1] !== z.dy)) stat.verschoben++;
      setze(z, wahl[0], wahl[1]); if (!z.dx && !z.dy) z.null0 = 0;
      const lage = schieb(basis, wahl[0], wahl[1]);
      platz.push(lage);
      const durch = ueberdeckt(lage, gefN, held);
      if (durch && !z.durch) stat.durch++;
      z.durch = durch; klasse(z, "e99durch", durch);
    }
    weltmeldungen(jetzt, t0, platz, trifft, titelWeg);
  }
  // W99c: billige Kennung (ohne Layout): Klassen und hidden aller Ebenen + body.banner-an
  let sigAlt = "", schub = 0, mikro = false;
  function sig99c() {
    let t = document.body.classList.contains("banner-an") ? "B" : "b";
    for (const e of EB) { const el = document.querySelector(e[1]), z = ZU[e[0]]; t += el && ((z && (z.dx || z.dy)) || e[0] === "banner") ? el.style.transform : ""; /* W99d: auch die Titelkarte selbst – frei.js schiebt sie unter neue Meldungen (nur per style, ohne Klassenwechsel) */ /* W99d: verschobene Ebene, die ihr Modul neu ablegt (Kamera, Neuplatzierung): sofort nachziehen – sonst lag die alte Verschiebung bis zu einem Takt falsch (CI: Sprechblase über der Titelkarte) */
      t += el ? (el.hidden ? "h" : "s") + el.className.replace(/\s*e99\w+/g, "") + /* eigene Klassen nicht – sonst schaukelt es sich auf */ (e[3] === "meld" ? el.children.length : "") + "|" : "-|"; }
    return t;
  }
  // W99d: Die Titelkarte ändert Lage/Zustand auch außerhalb des Zeichen-Takts (frei.js schiebt sie per Zeitgeber unter neue
  //       Meldungen, ui.js nimmt „an“ per Zeitgeber weg, body.banner-an kippt im Meldungs-Takt). Bis zum nächsten Bild lag dann
  //       eine schon ausgewichene Ebene (CI: Sprechblase) auf ihr. Ein MutationObserver nur auf Titelkarte und body (keine
  //       Unterbäume – billig) prüft sofort als Mikroaufgabe, noch bevor jemand misst oder malt.
  function beobachten99d() {
    const bn = document.getElementById("banner"); if (!bn || !window.MutationObserver) return;
    const mo = new MutationObserver(() => {
      if (!an() || !Z.level || mikro) return;
      const sg = sig99c(); if (sg === sigAlt) return;
      sigAlt = sg; schub = 4;
      try { letzt = performance.now(); lauf(letzt); } catch (e) { console.error("ebenen99", e); }
      mo.takeRecords(); /* eigene Änderungen (e99weg an der Titelkarte) nicht noch einmal melden lassen: Mikroaufgaben laufen vor dem
        nächsten Bild – hebt ein Lauf den vorigen wieder auf, käme nie wieder eines (Spiel eingefroren, etwa jeder 60. Laufbeginn auf 640×360) */
    });
    mo.observe(bn, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
    mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", beobachten99d); else beobachten99d();
  function takt() {
    const jetzt = performance.now();
    if (!an() || !Z.level) { if (warAn) { allesFrei(); warAn = false; } return; }
    warAn = true;
    // W99c: Erscheint/verschwindet eine Ebene oder beginnt die Titelkarte auszublenden (Klassen, hidden, body.banner-an), legen die
    //       Module im selben Bild neu ab (der Einstiegshinweis sprang beim Ausblenden der Titelkarte genau auf sie). Dann sofort nach
    //       allen Zeichen-Haken dieses Bildes prüfen (Mikroaufgabe, noch vor dem Malen) und die nächsten 4 Bilder ebenso –
    //       sonst blieb bis zu einem Takt (70 ms + Bild) die alte Verschiebung stehen. Ruhige Bilder: wie bisher nach dem Bild.
    const sig = sig99c();
    if (sig !== sigAlt) { sigAlt = sig; schub = 4; }
    if (schub > 0 && !mikro) {
      schub--; mikro = true;
      Promise.resolve().then(() => { mikro = false; if (!an() || !Z.level) return; letzt = performance.now(); try { lauf(letzt); } catch (e) { console.error("ebenen99", e); } });
      return;
    }
    if (geplant || (jetzt - letzt < 70 && jetzt >= letzt)) return; /* ≈ 14-mal je Sekunde reicht (Ebenen blenden ohnehin weich ein) */
    letzt = jetzt; geplant = true;
    /* gleich nach dem Bild messen: dann ist das Layout frisch und das Lesen der Lagen kostet fast nichts (im Bild selbst
       erzwänge es ein zusätzliches Layout, nachdem die Module ihre Lagen geschrieben haben) */
    setTimeout(() => { geplant = false; if (!an() || !Z.level) return; try { lauf(performance.now()); } catch (e) { console.error("ebenen99", e); } }, 0);
  }

  /* ---------- Spieler 2: reine Weltlage ---------- */
  let M = null, imEz = false;
  function p2Haken() {
    if (!Z.haken) return setTimeout(p2Haken, 50);
    if (typeof Z.drawBeforePlayer !== "function") Z.drawBeforePlayer = function () {};
    Z.haken.vor("drawBeforePlayer", "e99-welt", a => {
      const c = a[0]; imEz = false;
      if (c && c.canvas && c.canvas.id === "cv" && c.getTransform && an() && Z.koop && Z.koop.p2) { M = c.getTransform(); imEz = true; }
    });
    if (typeof Z.drawPlayer === "function") Z.haken.nach("drawPlayer", "e99-p2", (r, a) => { if (a[1] === Z.player) imEz = false; });
    if (typeof Z.drawAfterLight === "function") Z.haken.nach("drawAfterLight", "e99-ebenen", () => { imEz = false; takt(); });
    else setTimeout(p2Haken, 100);
  }
  /* zeichnet fn mit der reinen Weltlage, wenn gerade aus Ezekiels Zeichnung heraus gemalt wird */
  function rein(fn) {
    return function (c) {
      if (!imEz || !M || !an() || !c || !c.canvas || c.canvas.id !== "cv") return fn.apply(this, arguments);
      c.save(); stat.p2++;
      try { c.setTransform(M); return fn.apply(this, arguments); } finally { c.restore(); }
    };
  }
  function p2Huellen() {
    const K = Z.koop; if (!K) return;
    if (typeof K.w93zeichne === "function" && !K.w93zeichne._e99) { const h = rein(K.w93zeichne); h._e99 = true; K.w93zeichne = h; }
    if (typeof Z.drawRex === "function" && !Z.drawRex._e99) { const h = rein(Z.drawRex); h._e99 = true; Z.drawRex = h; }
  }
  p2Haken();
  setTimeout(p2Huellen, 0); window.addEventListener("load", () => setTimeout(p2Huellen, 50));
  setInterval(p2Huellen, 2000); /* spätere Hüllen (figuren.js setzt drawRex nach) bleiben innen */

  /* ---------- Einstellungen: Komfort → „Hinweise weichen aus“ ---------- */
  Z.menue.wahl({ k: "ebenen99", act: "e99set", s: "ebenen99", unter: ['[data-k="klar89"]', '[data-k="einstieg64"]'],
    text: ["Hinweise weichen aus", "Hints make way"],
    info: ["Hinweise, Karten und Sprechblasen legen sich nie über Touch-Knöpfe, Anzeigen oder wichtigere Texte und werden über nahen Gefahren durchscheinend.", "Hints, cards and speech bubbles never cover touch buttons, the HUD or more important text, and turn see-through over nearby danger."],
    danach: v => { if (!v) allesFrei(); } });

  Z.ebenen99 = {
    stand: () => Object.assign({ an: an(), schieben: kannSchieben, msJe: stat.laeufe ? +(stat.ms / stat.laeufe).toFixed(3) : 0 }, stat),
    /* gemeldete Lage aller Ebenen (Bildschirm-px, nach dem Ausweichen) */
    ebenen: () => EB.map(([k, sel, rang]) => {
      const z = ZU[k], el = document.querySelector(sel); if (!el || !aktiv(k, el)) return null;
      const q = el.getBoundingClientRect();
      return { k, rang, l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), dx: z ? z.dx : 0, dy: z ? z.dy : 0, weg: !!(z && z.weg), durch: !!(z && z.durch) };
    }).filter(Boolean),
    jetzt: () => { FEST.r = null; if (an() && Z.level) lauf(performance.now()); },
    p2Lage: () => (M ? [M.a, M.b, M.c, M.d, M.e, M.f] : null)
  };
})();
