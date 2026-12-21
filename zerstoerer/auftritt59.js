/* Glut und Asche · W59 Auftritt: erster Eindruck und Oberfläche (nur Darstellung, keine Spielwerte, keine neuen Funktionen)
   1) Ladebild → Titel: sanfte Überblendung statt hartem Schnitt (Kopie des Ladebilds blendet in 0,4 s aus, nimmt keine Eingaben an).
   2) Titelbild: kurze Auftritts-Animation (Logo glimmt auf, Untertitel und Knöpfe folgen gestaffelt, insgesamt < 1,2 s);
      jede Taste, jeder Klick/Fingertipp und jeder Controller-Knopf beendet sie sofort. Knöpfe sind von Anfang an bedienbar.
      Danach atmet das Logo ganz leicht (Glutschein). Unten rechts: Spielname und Fassung (wie im Steam-Startbild).
   3) Fokus: der gewählte Knopf (Controller/Steuerkreuz/Tastatur) glimmt sichtbar nach – eigener Rand in Glut/Gold, auch
      wenn die Maus woanders schwebt (Schweben bleibt dezent).
   4) Bunte Emoji in Knöpfen, Überschriften und Meldungen (📜 🏆 🎯 🎁 📤 …) werden als einheitliche Strichzeichen in Gold
      gezeichnet. Der Text selbst bleibt unverändert im DOM (nur die Darstellung wechselt), Tests und Hüllen sehen dasselbe.
   5) Todes- und Siegfenster: würdiger Auftritt (Titel setzt sich langsam, Siegel glimmt).
   6) Titelbild: Wählen und Bestätigen klingen wie in den Fenstern (vorhandene leise Menütöne, keine neuen Dateien).
   Abschalten: Z.gfx.off.auftritt59 (alles) · „Bewegung reduzieren“ des Systems: keine Animationen, nur die ruhigen Teile.
   Prüfhilfe: Z.auftritt59.{stat, ersetze(el), introEnde()}. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.auftritt59) return;
  const AU = (Z.auftritt59 = { stat: { emoji: 0, intro: 0, introAbbruch: 0, blende: 0 } });
  const off = () => !!(Z.gfx && Z.gfx.off && Z.gfx.off.auftritt59);
  const ruhig = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Strichzeichen (24er-Raster, Linien; als Maske in Gold eingefärbt) ---------- */
  const P = {
    rolle: "M8 3h9a3 3 0 0 1 3 3v1h-4M8 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-1h-9v1a3 3 0 0 1-3 3M10 8h4M10 12h4",
    pokal: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9.5 17h5v4h-5z",
    medaille: "M8 3l2 6M16 3l-2 6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 13l1 2h2l-1.5 1.3.6 2-2.1-1.2-2.1 1.2.6-2L9 15h2z",
    ziel: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12.5v-1M12 12h.5",
    geschenk: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C10.5 3.5 7 3.8 7.6 6 8 7 12 7 12 7zM12 7c1.5-3.5 5-3.2 4.4-1-.4 1-4.4 1-4.4 1z",
    zelt: "M3 20L12 4l9 16zM12 4v16M9 20l3-6 3 6M2 20h20",
    schloss: "M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2",
    buch: "M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z",
    sichern: "M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7",
    licht: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
    pad: "M7.5 8h9a4 4 0 0 1 4 3.8l.5 4.4a2.4 2.4 0 0 1-4.2 1.8L15 16H9l-1.8 2a2.4 2.4 0 0 1-4.2-1.8l.5-4.4A4 4 0 0 1 7.5 8zM8 10.5v3M6.5 12h3M15.5 11h.01M17.5 13h.01",
    teilen: "M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
    ordner: "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z",
    rede: "M4 5h16v11H10l-5 4v-4H4z",
    schild: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    karte: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
    dolch: "M20 4l-1 5-9 9-3-3 9-9zM7 15l-3 3M5.5 13.5l5 5M4 20l1.5-1.5",
    flamme: "M12 3c.6 3.6 6 5.6 6 11a6 6 0 0 1-12 0c0-2.6 1.4-4 2-6.4 1.6 1 2.6 2.6 2.8 4.4C12 10 12.6 6.4 12 3z",
    kette: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    glocke: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
    liste: "M8 4h8v3H8zM6 5.5H5v15h14v-15h-1M8 11h8M8 15h6"
  };
  const E = { "📜": "rolle", "🏆": "pokal", "🏅": "medaille", "🎯": "ziel", "🎁": "geschenk", "🏕": "zelt", "🔒": "schloss", "📖": "buch", "💾": "sichern", "💡": "licht", "🎮": "pad", "📤": "teilen", "📂": "ordner", "💬": "rede", "🛡": "schild", "🗺": "karte", "🗡": "dolch", "🔥": "flamme", "🔗": "kette", "🔔": "glocke", "📋": "liste" };
  const RX = new RegExp("(" + Object.keys(E).join("|") + ")\\uFE0F?", "g"), TEST = new RegExp(Object.keys(E).join("|"));
  const maske = k => 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'><path d='" + P[k] + "'/></svg>") + '")';

  /* ---------- Stil ---------- */
  let css = "";
  /* Strichzeichen: Breite/Höhe 1.1em, Text bleibt im DOM, wird aber nicht gezeichnet */
  css += ".w59e{display:inline-block;width:1.12em;height:1.12em;vertical-align:-.17em;overflow:hidden;text-indent:3em;white-space:nowrap;color:transparent;" +
    "background:linear-gradient(#ffe09a,#e5b454 55%,#b9822e);-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;filter:drop-shadow(0 1px 0 rgba(0,0,0,.6));margin-right:.08em}";
  for (const k in P) css += '.w59e[data-e="' + k + '"]{-webkit-mask-image:' + maske(k) + ";mask-image:" + maske(k) + "}";
  css += ".knoepfe .gefahr .w59e,.w59e.rot{background:linear-gradient(#ff9a8a,#c23b3f)}";
  /* Fokus: eigener Glutrand für Controller/Tastatur (Schweben bleibt bei der alten, ruhigeren Optik) */
  css += "@keyframes w59fokus{0%,100%{outline-color:rgba(255,210,122,.95);outline-offset:2px}50%{outline-color:rgba(255,122,58,.95);outline-offset:3px}}" +
    "body:not(.w59aus) #modal button:focus,body:not(.w59aus) #title .tbtn button:focus,body:not(.w59aus) #title .tbtn a:focus,body:not(.w59aus) #choice button:focus,body:not(.w59aus) #modal [tabindex]:focus{outline:2px solid var(--gold2);outline-offset:2px;animation:w59fokus 1.5s ease-in-out infinite}" +
    "body:not(.w59aus) #title .tbtn button:focus{box-shadow:0 0 0 1px #000,0 0 26px rgba(255,120,60,.42),inset 0 0 18px rgba(255,150,70,.12)}";
  /* Titel: Auftritt + atmendes Logo + Fassung */
  css += "@keyframes w59logo{0%{opacity:0;transform:scale(1.06);filter:blur(6px) brightness(1.8)}55%{opacity:1;filter:blur(0) brightness(1.35)}100%{opacity:1;transform:none;filter:none}}" +
    "@keyframes w59auf{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
    "@keyframes w59zier{from{opacity:0;transform:scaleX(.2)}to{opacity:1;transform:none}}" +
    "@keyframes w59atem{0%,100%{text-shadow:0 2px 0 #1a0606,0 0 22px rgba(255,90,40,.36),0 4px 30px rgba(0,0,0,.9)}50%{text-shadow:0 2px 0 #1a0606,0 0 38px rgba(255,110,50,.6),0 0 72px rgba(255,80,30,.18),0 4px 30px rgba(0,0,0,.9)}}" +
    "#title.w59intro .ttl{animation:w59logo .9s cubic-bezier(.2,.75,.25,1) both}" +
    "#title.w59intro .tsub{animation:w59auf .5s .32s ease-out both}" +
    "#title.w59intro .tzier{animation:w59zier .6s .4s ease-out both}" +
    "#title.w59intro .tbtn>*{animation:w59auf .38s ease-out both}" +
    "#title.w59intro .tfoot,#title.w59intro .t-dl{animation:w59auf .5s .85s ease-out both}" +
    "body:not(.w59aus) #title.w59intro:not(.w59fertig) .tbtn button:focus{animation:w59auf .38s .3s ease-out both,w59fokus 1.5s .8s ease-in-out infinite}" +
    "#title.w59ruhe .ttl{animation:w59atem 5.5s ease-in-out infinite}" +
    "#title.w59fertig .ttl,#title.w59fertig .tsub,#title.w59fertig .tzier,#title.w59fertig .tbtn>*,#title.w59fertig .tfoot,#title.w59fertig .t-dl{animation:none}" +
    "#title.w59fertig.w59ruhe .ttl{animation:w59atem 5.5s ease-in-out infinite}" +
    "#w59fassung{position:absolute;right:max(14px,env(safe-area-inset-right,0px));bottom:max(10px,env(safe-area-inset-bottom,0px));z-index:2;font:600 11px/1.2 var(--fb);letter-spacing:.06em;color:rgba(211,185,134,.55);text-shadow:0 1px 2px #000;pointer-events:none;text-align:right}" +
    "#w59fassung b{font-family:var(--fd);font-weight:400;color:rgba(229,180,84,.75);letter-spacing:.04em;font-size:12px}" +
    "@media (max-height:520px),(max-width:520px){#w59fassung{font-size:10px}#w59fassung b{font-size:11px}}";
  /* Ladebild-Überblendung */
  css += "#w59blende{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;pointer-events:none;transition:opacity .42s ease-out}#w59blende.weg{opacity:0}";
  /* Tod/Sieg: würdiger Auftritt */
  css += "@keyframes w59setzen{from{opacity:0;letter-spacing:.28em;filter:blur(3px)}to{opacity:1;filter:none}}" +
    "#modal .mbox.todfenster>h2,#modal .mbox.endfenster>h2.ende:first-of-type{animation:w59setzen 1s cubic-bezier(.2,.75,.25,1) both}" +
    "#modal .mbox.todfenster .bilanz-siegel,#modal .mbox.endfenster .bilanz-siegel{filter:drop-shadow(0 0 14px rgba(255,90,50,.35))}";
  /* Klebende Knopfleiste langer Fenster: über die ganze Fensterbreite und bis an den unteren Rand (vorher schaute Inhalt
     seitlich und unterhalb der Leiste durch), Farbe wie die Samtfläche statt eines braunen Kastens */
  css += "#modal .mbox{--w59p:22px;--w59pb:18px}.klein #modal .mbox{--w59p:14px;--w59pb:12px}.handheld #modal .mbox{--w59p:16px;--w59pb:12px}" +
    "body #modal .mbox.w38-klebt>.knoepfe,body #modal .mbox.rb21box>.knoepfe,body #modal .w38-endleiste{margin-left:calc(-1 * var(--w59p));margin-right:calc(-1 * var(--w59p));padding-left:var(--w59p);padding-right:var(--w59p);" +
    "bottom:calc(-1 * var(--w59pb));margin-bottom:calc(-1 * var(--w59pb));padding-bottom:calc(6px + var(--w59pb));padding-top:14px;" +
    "background:linear-gradient(rgba(21,12,16,0),rgba(21,12,16,.97) 22px,rgba(19,11,14,1))}" +
    "body #modal .mbox.w38-klebt>.knoepfe::before,body #modal .mbox.rb21box>.knoepfe::before{content:'';position:absolute;left:12%;right:12%;top:9px;height:1px;background:linear-gradient(90deg,rgba(229,180,84,0),rgba(229,180,84,.35),rgba(229,180,84,0));pointer-events:none}";
  css += "@media (prefers-reduced-motion:reduce){#title.w59intro .ttl,#title.w59intro .tsub,#title.w59intro .tzier,#title.w59intro .tbtn>*,#title.w59intro .tfoot,#title.w59intro .t-dl,#title.w59ruhe .ttl,#modal button:focus,#title .tbtn button:focus,#modal .mbox.todfenster>h2,#modal .mbox.endfenster>h2.ende{animation:none!important}}";
  const st = document.createElement("style"); st.id = "w59stil"; st.textContent = css; document.head.appendChild(st);

  /* ---------- 4) Emoji → Strichzeichen ---------- */
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, OPTION: 1, SELECT: 1, INPUT: 1, CANVAS: 1, SVG: 1, svg: 1, TITLE: 1 };
  function ersetzeText(tn) {
    const p = tn.parentNode; if (!p || SKIP[p.nodeName] || (p.classList && p.classList.contains("w59e"))) return;
    const s = tn.nodeValue; if (!s || !TEST.test(s)) return;
    if (p.closest && p.closest("[data-w59roh],[contenteditable]")) return;
    const frag = document.createDocumentFragment(); let last = 0, m; RX.lastIndex = 0;
    while ((m = RX.exec(s))) {
      if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
      const sp = document.createElement("span"); sp.className = "w59e"; sp.dataset.e = E[m[1]]; sp.setAttribute("aria-hidden", "true"); sp.textContent = m[0];
      frag.appendChild(sp); last = m.index + m[0].length; AU.stat.emoji++;
    }
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    p.replaceChild(frag, tn);
  }
  function ersetze(root) {
    if (!root || off()) return;
    if (root.nodeType === 3) { ersetzeText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.nodeName] || !TEST.test(root.textContent || "")) return;
    const w = document.createTreeWalker(root, 4, null, false), l = []; let n;
    while ((n = w.nextNode())) if (TEST.test(n.nodeValue)) l.push(n);
    for (let i = 0; i < l.length; i++) ersetzeText(l[i]);
  }
  AU.ersetze = ersetze;
  let warte = [], geplant = false;
  function abarbeiten() { geplant = false; const l = warte; warte = []; for (let i = 0; i < l.length; i++) { try { if (l[i].isConnected !== false) ersetze(l[i]); } catch (e) { console.error("W59", e); } } }
  function beobachten() {
    if (!window.MutationObserver || !document.body) return;
    new MutationObserver(recs => {
      for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        if (r.type === "characterData") { if (TEST.test(r.target.nodeValue || "")) warte.push(r.target); continue; }
        for (let j = 0; j < r.addedNodes.length; j++) { const a = r.addedNodes[j]; if (a.nodeType === 3 ? TEST.test(a.nodeValue || "") : a.nodeType === 1 && !(a.classList && a.classList.contains("w59e"))) warte.push(a); }
      }
      if (warte.length && !geplant) { geplant = true; (window.queueMicrotask || (f => Promise.resolve().then(f)))(abarbeiten); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    ersetze(document.body);
  }

  /* ---------- 1) Ladebild → Titel überblenden ---------- */
  let blende = null;
  try {
    const l = document.getElementById("w23laden");
    if (l && !off()) {
      blende = l.cloneNode(true); blende.id = "w59blende"; blende.removeAttribute("style"); blende.setAttribute("style", l.getAttribute("style") + ";pointer-events:none"); blende.setAttribute("aria-hidden", "true");
      const ids = blende.querySelectorAll("[id]"); for (let i = 0; i < ids.length; i++) ids[i].removeAttribute("id");
      /* nur die Kulisse blendet über; Schrift, Balken und Tipp verschwinden sofort (sonst doppeltes Logo während der Überblendung) */
      const kids = blende.children; for (let i = kids.length - 1; i >= 0; i--) if (kids[i].tagName !== "svg" && kids[i].tagName !== "SVG") kids[i].remove();
    }
  } catch (e) { blende = null; }
  function blenden() {
    if (!blende || document.getElementById("w23laden")) return; /* Fehlerfall: Ladebild mit „Neu laden“ bleibt stehen */
    blende.classList.add("w59bl"); blende.style.transition = "opacity .42s ease-out"; document.body.appendChild(blende); AU.stat.blende++;
    const b = blende; blende = null;
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.opacity = "0"; }));
    setTimeout(() => { if (b.parentNode) b.parentNode.removeChild(b); }, 700);
  }

  /* ---------- 2) Titelbild-Auftritt ---------- */
  let introGelaufen = false, introT = 0, introRaf = 0;
  function introEnde(abbruch) {
    const t = document.getElementById("title"); if (!t) return;
    if (introT) { clearTimeout(introT); introT = 0; }
    if (introRaf) { cancelAnimationFrame(introRaf); introRaf = 0; }
    if (t.classList.contains("w59intro") && !t.classList.contains("w59fertig")) { t.classList.add("w59fertig"); if (abbruch) AU.stat.introAbbruch++; }
    t.classList.add("w59ruhe");
    removeEventListener("keydown", abbrechen, true); removeEventListener("pointerdown", abbrechen, true);
  }
  AU.introEnde = introEnde;
  function abbrechen() { introEnde(true); }
  function padWach() {
    introRaf = 0;
    try { const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (!p || !p.buttons) continue; for (let k = 0; k < p.buttons.length; k++) if (p.buttons[k] && p.buttons[k].pressed) { introEnde(true); return; } } } catch (_) {}
    if (introT) introRaf = requestAnimationFrame(padWach);
  }
  function fassung() {
    const t = document.getElementById("title"); if (!t || document.getElementById("w59fassung")) return;
    let v = ""; try { const s = document.querySelector('script[src*="kern.js"]'); const m = s && /[?&]v=(\d+)/.exec(s.getAttribute("src")); if (m) v = m[1]; } catch (_) {}
    const d = document.createElement("div"); d.id = "w59fassung"; d.setAttribute("aria-hidden", "true");
    const en = !!(Z.settings && Z.settings.lang === "en");
    // W96: Ecke nannte „Fassung 242“ (Ladenummer), während der Fuß „Fassung 1.0“ zeigt – im Querformat am Handy ist nur die Ecke
    //      zu sehen. Jetzt „Fassung 1.0 · 242“ (Spielfassung, Ladenummer klein dahinter).
    const fv = Z.FASSUNG ? String(Z.FASSUNG) : "";
    d.innerHTML = "<b>" + (en ? "Ember &amp; Ash" : "Glut und Asche") + "</b>" + (fv || v ? "<br>" + (en ? "Version " : "Fassung ") + (fv ? fv + (v ? ' <span style="opacity:.6">· ' + v + "</span>" : "") : v) : "");
    t.appendChild(d);
  }
  function titelGezeigt() {
    const t = document.getElementById("title"); if (!t || t.hidden || off()) return;
    fassung();
    if (introGelaufen || ruhig()) { t.classList.add("w59ruhe"); return; }
    introGelaufen = true; AU.stat.intro++;
    const kn = t.querySelectorAll(".tbtn>*"); for (let i = 0; i < kn.length; i++) kn[i].style.animationDelay = (0.42 + i * 0.06).toFixed(2) + "s";
    t.classList.remove("w59fertig"); t.classList.add("w59intro");
    addEventListener("keydown", abbrechen, true); addEventListener("pointerdown", abbrechen, true);
    introT = setTimeout(() => { introT = 0; introEnde(false); }, 1500);
    introRaf = requestAnimationFrame(padWach);
  }
  function titelHaken() {
    const ui = Z.ui; if (!ui || !ui.showTitle || ui.showTitle._w59) return;
    const st0 = ui.showTitle;
    const w = function () { const r = st0.apply(this, arguments); try { titelGezeigt(); const fa = document.getElementById("w59fassung"); if (!fa) fassung(); } catch (e) { console.error("W59", e); } return r; };
    Object.keys(st0).forEach(k => { w[k] = st0[k]; }); w._w59 = true; ui.showTitle = w;
  }

  /* ---------- 6) Titelbild-Klänge: Wählen tickt wie in den Fenstern, Bestätigen klingt (vorhandene Menütöne „ui“/„uiOk“) ---------- */
  function titelKlang() {
    const t = document.getElementById("title"), A = Z.audio; if (!t || !A || !A.play) return;
    t.addEventListener("focusin", e => {
      try { if (off() || t.hidden || !A.ok) return; const v = e.relatedTarget; if (!v || !t.contains(v) || v === e.target) return; A.play("ui", { vol: 0.12, rate: 1.5, gap: 0.03 }); } catch (_) {}
    });
    t.addEventListener("click", e => {
      try { if (off() || !A.ok) return; const b = e.target && e.target.closest ? e.target.closest(".tbtn button") : null; if (b) A.play("uiOk", { vol: 0.32, gap: 0.08 }); } catch (_) {}
    }, true);
  }

  function los() {
    if (off()) { document.body.classList.add("w59aus"); return; }
    titelHaken();
    titelKlang();
    beobachten();
    titelGezeigt();
    blenden();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", los); else los();
  /* Hüllen anderer Module (online.js, pwa.js) können ui.showTitle später ersetzen: Haken außen erneut setzen */
  setTimeout(titelHaken, 0);
})();
