/* =====================================================================
   Imres Tales auf dem Zynthian (V5 / V5.1)
   ---------------------------------------------------------------------
   Wird von der Imres-Brücke an jede Seite angehängt. Aktiv nur im Kiosk
   (Adresse mit ?zyn=1 – danach für die ganze Sitzung).
   • Modi: 🌿 Klangwelten · 🎻 Bühne (Musik + Kulisse) · 🌲 nur Kulisse · 🎵 nur Musik
   • 20 Tasten, 4 Drehregler (mit Druck), RGB-LEDs, MIDI (Takt, Start/Stop, Noten, Regler)
   • Pfeile + SEL bedienen alles auf dem Bildschirm, BACK geht zurück
   ===================================================================== */
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.has("zyn")) { try { sessionStorage.setItem("imres-zyn", "1"); } catch (_) {} }
  let aktiv = false; try { aktiv = sessionStorage.getItem("imres-zyn") === "1"; } catch (_) {}
  if (!aktiv && !Q.has("zyn")) return;
  if (window.__imresZyn) return; window.__imresZyn = true;
  const MESSER = [];
  try {
    const orig = AudioNode.prototype.connect, schon = new WeakMap();
    AudioNode.prototype.connect = function (ziel, ...rest) {
      const r = orig.call(this, ziel, ...rest);
      try {
        if (typeof AudioDestinationNode !== "undefined" && ziel instanceof AudioDestinationNode && !(typeof OfflineAudioContext !== "undefined" && this.context instanceof OfflineAudioContext)) {
          let a = schon.get(this.context);
          if (!a) { a = this.context.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = .55; schon.set(this.context, a); MESSER.push(a);
            const still = this.context.createGain(); still.gain.value = 0; orig.call(a, still); orig.call(still, this.context.destination); }
          orig.call(this, a);
        }
      } catch (_) {}
      return r;
    };
  } catch (_) {}

  /* Klänge gestaffelt holen (seit 1.26): Startet eine Klangwelt, fordert die Seite in EINEM Zug alle ihre Aufnahmen an –
     gemessen 324 fetch()-Aufrufe in einem Tastendruck, die Bedienung stand dafür 0,9 s (am PC; Dauertest am Gerät:
     „EventSource.onmessage 1,9 s“). Hier gehen je Zug die ersten vier sofort hinaus (ein einzelnes Geräusch wartet nie,
     auch nicht hinter einer noch laufenden Staffel), der Rest in kleinen Scheiben von höchstens 6 ms mit Luft dazwischen –
     in derselben Reihenfolge, also die Teppiche zuerst.
     Die Seite merkt davon nichts (gleiche Zusage, gleiche Antwort). */
  const KLANG_HOLEN = { wartet: [], sofort: 0, laeuft: false, max: 0, n: 0 };
  try {
    const roh = window.fetch, KLANG = /^(?:\.?\/)?(?:amb|klang|audio)\/[^?#]+\.(?:mp3|ogg|wav|m4a|webm)$/i, K = KLANG_HOLEN;
    const pumpe = () => {
      const t0 = performance.now(); let n = 0;
      while (K.wartet.length && (n < 2 || performance.now() - t0 < 6)) { const [ich, args, ok, nein] = K.wartet.shift(); n++; try { roh.apply(ich, args).then(ok, nein); } catch (e) { nein(e); } }
      if (K.wartet.length) setTimeout(pumpe, 0); else K.laeuft = false;
    };
    if (roh) window.fetch = function (...args) {
      if (typeof args[0] !== "string" || args.length > 1 || !KLANG.test(args[0])) return roh.apply(this, args);
      K.n++;
      if (K.sofort < 4) { if (!K.sofort) setTimeout(() => { K.sofort = 0; }, 0); K.sofort++; return roh.apply(this, args); }
      return new Promise((ok, nein) => { K.wartet.push([this, args, ok, nein]); if (K.wartet.length > K.max) K.max = K.wartet.length; if (!K.laeuft) { K.laeuft = true; setTimeout(pumpe, 0); } });
    };
  } catch (_) {}

  /* Verstecktes Spiel der Webseite stilllegen (seit 1.26): spott.js (das Spott-Duell in der Taverne) fragt alle 2,6 s
     „bin ich zu sehen?“ (offsetParent) – das erzwingt jedes Mal sofort ein Layout der ganzen Seite, auch auf der Bühne, wo
     das Spiel nie zu sehen ist (Dauertest: Stillstand 3,3 s in spott.js). Dieses Skript läuft vor den nachgeladenen der
     Seite: Zeitgeber, die spott.js auf der Bühnen-Seite anmeldet, werden gar nicht erst gestartet. */
  const STILLGELEGT = { n: 0 };
  try {
    if (!/ambient\.html$/.test(location.pathname)) { const roh = window.setInterval;
      window.setInterval = function (f, ms, ...rest) {
        if (typeof f === "function" && ms >= 1000) { let wer = ""; try { wer = String(new Error().stack || ""); } catch (_) {}
          if (/\/spott\.js/.test(wer)) { STILLGELEGT.n++; return 0; } }
        return roh.call(window, f, ms, ...rest); }; }
  } catch (_) {}

  const EN = (() => { try { return localStorage.getItem("imres-lang") === "en"; } catch (_) { return false; } })();
  const W = (de, en) => EN ? en : de;
  const SEITE = /ambient\.html$/.test(location.pathname) ? "welten" : "buehne";
  /* Start-Logo: TheAlmightyGoose aus dem Heldensturm – einmal nach dem Einschalten, Antippen überspringt.
     Die Brücke legt schon beim ersten Byte einen schwarzen Vorhang und das Logo über die Seite (vorhang_html),
     damit die Startseite der Homepage nicht kurz aufblitzt. Hier wird beides wieder abgenommen. */
  (() => {
    const h = document.documentElement;
    let geladen = document.readyState === "complete", logoAus = false;
    const vorhangAuf = () => { if (geladen && logoAus) setTimeout(() => h.classList.remove("imres-vorhang"), 350); };
    window.addEventListener("load", () => { geladen = true; vorhangAuf(); });
    let zeigenLogo = false;
    try { zeigenLogo = sessionStorage.getItem("imres-logo") !== "1"; } catch (_) {}
    if (!zeigenLogo) { logoAus = true; vorhangAuf(); const e = document.getElementById("imres-logo"); if (e) e.remove(); return; }
    let el = document.getElementById("imres-logo");
    if (!el) {   /* Seite ohne Vorhang (älterer Weg): Logo selbst bauen */
      el = document.createElement("div"); el.id = "imres-logo";
      el.innerHTML = "<i></i><i></i><i></i><img src='/zyn/gans.png' alt=''><b>" + (SEITE === "welten" ? "Barden Beats · Klangwelten" : "Barden Beats") + "</b><small>TheAlmightyGoose</small>";
      (document.body || h).appendChild(el);
    }
    h.classList.add("imres-logo-frueh");
    /* das Pult baut <body> beim Start um – Logo bleibt obenauf */
    let fertig = false;
    const halten = setInterval(() => { if (fertig) return clearInterval(halten); if (!el.isConnected) (document.body || h).appendChild(el); }, 150);
    const weg = () => {
      if (fertig) return; fertig = true;
      try { sessionStorage.setItem("imres-logo", "1"); } catch (_) {}
      logoAus = true; vorhangAuf();
      const aus = () => { el.style.opacity = "0"; setTimeout(() => { el.remove(); h.classList.remove("imres-logo-frueh"); }, 550); };
      geladen ? setTimeout(aus, 300) : window.addEventListener("load", () => setTimeout(aus, 300), { once: true });
    };
    el.addEventListener("click", weg);
    el.addEventListener("touchstart", weg, { passive: true });
    setTimeout(weg, 3200);
  })();
  const lies = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

  /* ---------- Modi ---------- */
  const MODI = {
    welten: { sym: "🌿", name: W("Klangwelten", "Soundscapes"), sub: W("Reine Geräuschkulissen – ohne Musik", "Pure ambience – no music"), seite: "welten", farbe: "#3fbf6a" },
    buehne: { sym: "🎻", name: W("Bühne", "Stage"), sub: W("Musik und Kulisse zusammen", "Music and backdrop together"), seite: "buehne", farbe: "#e0a046" },
    klang: { sym: "🌲", name: W("Bühne: nur Kulisse", "Stage: backdrop only"), sub: W("Orte, Geräusche, Momente – keine Musik", "Places, sounds, moments – no music"), seite: "buehne", farbe: "#3fbf6a" },
    musik: { sym: "🎵", name: W("Bühne: nur Musik", "Stage: music only"), sub: W("Stimmungen und Band – keine Kulisse", "Moods and band – no backdrop"), seite: "buehne", farbe: "#d05a8a" }
  };
  const MODUS_REIHE = ["welten", "buehne", "klang", "musik"];
  let modus = lies("imres-zyn-modus", SEITE === "welten" ? "welten" : "buehne");
  if (!MODI[modus]) modus = SEITE === "welten" ? "welten" : "buehne";
  const ADRESSE = { welten: "/ambient.html?zyn=1", buehne: "/index.html?zyn=1#buehne" };
  /* gleiche Seite: wirklich neu laden (nur den Anker zu ändern lädt nichts) */
  const seiteLaden = ziel => { if (ziel === (/ambient\.html$/.test(location.pathname) ? "welten" : "buehne")) location.reload(); else location.replace(ADRESSE[ziel]); };
  if (MODI[modus].seite !== SEITE) { location.replace(ADRESSE[MODI[modus].seite]); return; }
  document.documentElement.classList.add("zyn", "zyn-" + SEITE, "zyn-m-" + modus); if (lies("imres-zyn-band", "0") === "1") document.documentElement.classList.add("zyn-band");

  /* ---------- Aussehen: nur das Pult, passend für 800 × 480 ---------- */
  const css = document.createElement("style");
  css.textContent = `
html.zyn { scroll-behavior: auto !important; }
/* Geister-Orchester im Bühnenbild: die Deckkraft 0,75 der ganzen Geister-Ebene steckt hier in den Farben (Füllung 0,16 → 0,12,
   Linie 0,55 → 0,41, Orgelpfeifen 0,4 → 0,3, Lichtschein × 0,75). Sieht gleich aus (Unterschied nur, wo Linie und Füllung sich
   decken: ≤ 0,02 Deckkraft), aber Chromium muss die Ebene nicht mehr in jedem Bild als eigenes Zwischenbild zusammensetzen
   (gemessen: ein Fünftel weniger Zeit fürs Zusammensetzen im Bühnenbild). */
html.zyn .lw-buehne .lw-geister { opacity: 1; fill: rgba(196,238,200,.12); stroke: rgba(208,242,210,.4125); }
html.zyn .lw-buehne .lw-geister .g-pfeifen { stroke: rgba(208,242,210,.3); }
/* Geister fahl mintgrün statt hellblau (seit 1.26, „niemals Blau“) – nur hier im Pult, die Webseite bleibt wie sie ist:
   Lichtschein der Empore, Aufblitzen des Paukers, Schein der Geister-Gäste und ihrer Namens-Chips */
html.zyn #lwb-geistlicht stop { stop-color: #c8f0cc; }
html.zyn .lw-gast.geist { filter: saturate(.5) brightness(1.25) drop-shadow(0 0 6px rgba(170,236,180,.9)); }
html.zyn .lw-gchip.geist.spielt { box-shadow: 0 0 0 1px #b4eec0, 0 0 10px rgba(170,236,180,.5); }
/* übrige blaue Bedien-Farben der Webseite (zu sehen in der alten Ansicht / im Beat-Builder und unter dem Klangwelten-Pult):
   auf dem Gerät Glut-Farben (seit 1.26) – Strophe im Ablauf grün statt blau, Schlaf-Uhr violett, Übergangs-Regler und
   Raumklang-Knopf gold, Kürzel-Hinweise gedämpft. Motive im Bühnenbild (Nachthimmel, Meer …) bleiben. */
html.zyn .lw-teil.r-s { --rf: #3dd68c; }
html.zyn .lw-uebergang input { accent-color: #e8b04a; }
html.zyn .lw-schlaf.an, html.zyn .ll-schlaf.an, html.zyn .schlaf-knopf[aria-pressed="true"] { border-color: #b04ad0; background: rgba(176,74,208,.25); }
html.zyn .raum3d-knopf[aria-pressed="true"] { border-color: #e8b04a; background: rgba(232,176,74,.28); }
html.zyn .lw-zkurz { color: #c9bba6; }
html.zyn .welt.ep .nm::after { color: #c070e0; }
html.zyn .lw-buehne .lw-geister .g-schein { opacity: calc(var(--orch, 0) * (.25 + var(--blech, 0) * .75) * .75); }
html.zyn body { overscroll-behavior: none; }
html.zyn ::-webkit-scrollbar { width: 6px; height: 6px; } html.zyn ::-webkit-scrollbar-thumb { background: rgba(224,160,70,.35); border-radius: 3px; }
/* Bühne: Kopf, Fuß und alle anderen Seiten weg */
html.zyn-buehne body > header, html.zyn-buehne body > footer, html.zyn-buehne .handyleiste, html.zyn-buehne .hl-leiste, html.zyn-buehne #kerze, html.zyn-buehne .kerze,
html.zyn-buehne main > section:not(#buehne), html.zyn-buehne #buehne .part-head, html.zyn-buehne .bereich-zurueck, html.zyn-buehne .part-back, html.zyn-buehne .zurueck-uebersicht, html.zyn-buehne .lw-rundgang-knopf { display: none !important; }
html.zyn-buehne #buehne { display: block !important; padding: 0 !important; margin: 0 !important; min-height: 0 !important; }
html.zyn-buehne #buehne > .wrap { max-width: none !important; padding: 0 6px !important; margin: 0 !important; }
html.zyn-buehne #buehne .taverne, html.zyn-buehne #lautenwerk { margin: 0 !important; padding: 4px 0 !important; border: 0 !important; box-shadow: none !important; background: none !important; }
html.zyn-buehne main { padding: 0 !important; margin: 0 !important; }
html.zyn-buehne canvas.funken, html.zyn-buehne .funken { display: none !important; }
/* Bühnenbild mit der Band ausblenden → ganze Breite fürs Pult (wieder an: localStorage imres-zyn-band = 1) */
html.zyn-buehne:not(.zyn-band) #lautenwerk.lw-pultmodus { grid-template-columns: minmax(0, 1fr) !important; }
html.zyn-buehne:not(.zyn-band) #lautenwerk.lw-pultmodus > .lw-buehne { display: none !important; }
html.zyn-buehne:not(.zyn-band) #lautenwerk.lw-pultmodus > * { grid-column: 1 !important; }
/* nur Kulisse / nur Musik: den anderen Teil ausblenden */
html.zyn-m-klang [data-etab="musik"], html.zyn-m-klang .lw-emusik, html.zyn-m-klang .lw-play, html.zyn-m-klang .lw-kleinregler:has([data-feld="master"]),
html.zyn-m-klang .lw-neubesetzen { display: none !important; }
html.zyn-m-musik [data-etab="ort"], html.zyn-m-musik .lw-ehg, html.zyn-m-musik .lw-momente, html.zyn-m-musik .lw-esteuer-hg, html.zyn-m-musik .lw-ehgaus { display: none !important; }
html.zyn-welten .zyn-osd { bottom: 92px; }
/* Klangwelten: Kopf schmal */
html.zyn-welten .kopf .unter, html.zyn-welten .kopf h1, html.zyn-welten .zurueck, html.zyn-welten #funk, html.zyn-welten .sprung, html.zyn-welten #dank, html.zyn-welten #rundgang, html.zyn-welten #offline { display: none !important; }
html.zyn-welten .wrap { padding-top: 6px !important; }
html.zyn-welten .kopf { margin: 0 !important; padding: 0 !important; min-height: 0 !important; }
html.zyn-welten .welten { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: 6px !important; }
html.zyn-welten .welt { min-height: 0 !important; padding: .45rem .55rem !important; flex-direction: row !important; align-items: center; gap: .45rem !important; }
html.zyn-welten .welt .tx { display: none !important; }
html.zyn-welten .welt .sym { font-size: 1.2rem !important; }
html.zyn-welten .welt .nm { font-size: .98rem !important; margin: 0 !important; }
html.zyn-welten h2.abschnitt small { display: none !important; }
html.zyn-welten body { padding-bottom: 90px; }
.zyn-menue .zyn-opt { max-height: 74vh; overflow: auto; padding-right: 4px; }
.zyn-menue .zyn-opt button { padding: 8px 12px; font-size: 15px; }
.zyn-menue .zyn-opt button b { color: #f2cf6a; font-weight: 700; }
.zyn-menue .zyn-ueber { grid-column: 1 / -1; color: #e8b04a; font-weight: 700; font-size: 15px; padding: 8px 4px 2px; border-bottom: 1px solid #3a2e24; }
.zyn-leiste .rec { background: #8a1010; border-color: #ff5050; animation: zynblink 1s steps(2) infinite; }
@keyframes zynblink { 50% { opacity: .45; } }
/* Fokus der Pfeiltasten */
.zyn-fokus { outline: 3px solid #f4c45a !important; outline-offset: 2px !important; box-shadow: 0 0 0 6px rgba(244,196,90,.25) !important; border-radius: 6px; }
/* Anzeige der Drehregler und Tasten */
.zyn-osd { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 2147483000; min-width: 260px; max-width: 92vw; padding: 10px 16px; border-radius: 12px;
  background: rgba(18,14,24,.94); border: 1px solid rgba(224,160,70,.6); color: #ebe2cc; font: 600 17px/1.3 system-ui, sans-serif; text-align: center; pointer-events: none;
  opacity: 0; transition: opacity .18s; box-shadow: 0 10px 30px rgba(0,0,0,.6); }
.zyn-osd.an { opacity: 1; }
/* Tasten-Echo über einem offenen Menü: was die Taste auf der Seite darunter ausgelöst hat (Farbe der Taste) */
.zyn-echo { position: fixed; left: 50%; top: 8px; transform: translate(-50%, -6px); z-index: 2147483200; display: flex; align-items: center; gap: 8px; max-width: 84vw; padding: 5px 12px 5px 6px; border-radius: 10px;
  background: rgba(24,19,15,.96); border: 2px solid var(--f, #e8b04a); color: #f3e9d8; font: 600 14px/1.2 system-ui, sans-serif; box-shadow: 0 0 14px color-mix(in srgb, var(--f, #e8b04a) 40%, transparent);
  opacity: 0; pointer-events: none; transition: opacity .15s, transform .15s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zyn-echo.an { opacity: 1; transform: translate(-50%, 0); }
.zyn-echo b { font: 800 12px/1 system-ui; color: #140e06; background: var(--f, #e8b04a); border-radius: 6px; padding: 4px 7px; flex: none; }
.zyn-echo span { overflow: hidden; text-overflow: ellipsis; }
.zyn-osd i { display: block; height: 8px; margin-top: 7px; border-radius: 4px; background: rgba(235,226,204,.15); overflow: hidden; }
.zyn-osd i b { display: block; height: 100%; background: linear-gradient(90deg, #a8701e, #f2cf6a); }
.zyn-osd small { display: block; font-weight: 400; font-size: 13px; color: #a89f8f; margin-top: 3px; }
/* Leiste oben rechts: Modus, Reglerbank, Takt */
.zyn-leiste { position: fixed; right: 6px; top: 6px; z-index: 2147482000; display: flex; gap: 6px; align-items: center; font: 600 12px/1 system-ui, sans-serif; pointer-events: none; }
.zyn-leiste span { padding: 4px 8px; border-radius: 8px; background: rgba(18,14,24,.88); border: 1px solid rgba(224,160,70,.4); color: #ebe2cc; }
.zyn-leiste .bank { cursor: pointer; pointer-events: auto; }
/* Menüs (Modus, System, Belegung) */
.zyn-menue { position: fixed; inset: 0; z-index: 2147483100; background: rgba(8,6,12,.975); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 12px; padding: 16px;
  font: 16px/1.3 system-ui, sans-serif; color: #ebe2cc; }
.zyn-menue h3 { margin: 0 0 4px; font-size: 19px; color: #e0a046; letter-spacing: .04em; }
.zyn-menue .reihe { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; width: min(760px, 100%); }
.zyn-menue .reihe.drei { grid-template-columns: repeat(3, minmax(0, 1fr)); }
/* jedes Menü scrollt, sobald es höher als der Bildschirm wird – die Auswahl wandert sichtbar mit */
.zyn-menue .reihe { max-height: calc(100vh - 92px); overflow-y: auto; overscroll-behavior: contain; padding-right: 4px; }
.zyn-menue button { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(224,160,70,.35); background: #15121a;
  color: inherit; font: 600 17px/1.2 system-ui, sans-serif; text-align: left; cursor: pointer; }
.zyn-menue button small { font-weight: 400; font-size: 13px; color: #a89f8f; }
.zyn-menue button.an { border-color: var(--f, #e0a046); background: #2a2016; }
.zyn-menue button .kbd { font: 700 11px/1 system-ui; color: #18141e; background: #e0a046; border-radius: 4px; padding: 2px 5px; margin-right: 6px; }
.zyn-menue .hinweis { font-size: 13px; color: #a89f8f; text-align: center; max-width: 720px; }
.zyn-hilfe { width: min(760px, 100%); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 18px; font-size: 13.5px; max-height: 66vh; overflow: auto; }
.zyn-hilfe div { display: flex; gap: 8px; } .zyn-hilfe b { min-width: 78px; color: #f2cf6a; }
`;
  document.head.appendChild(css);

  /* ---------- Hilfen ---------- */
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const sichtbar = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const klick = el => { if (!el) return false; try { el.click(); } catch (_) { return false; } return true; };
  /* Schnell hintereinander Gewähltes zusammenfassen: der erste Druck wirkt sofort, wer gleich weiterschaltet, bekommt
     nur noch das, wobei er stehen bleibt. Sonst rechnet die Bühne jede Zwischenstation ganz durch – und das kostet
     am Pi bis zu Sekunden. Bis 1.32 galt das nur für den Ort, seit 1.33 auch für die Stimmung. */
  const FOLGE = {};
  function knappFolge(k, fn, warte, ms) {
    const f = FOLGE[k] || (FOLGE[k] = { t: 0, id: 0 });
    const j = performance.now(), schnell = j - f.t < (ms || 900); f.t = j; clearTimeout(f.id);
    if (!schnell) { fn(); return; }
    f.id = setTimeout(fn, warte || 350);
  }
  /* einen Knopf des Pults auslösen, auch wenn er gerade nicht im Bild ist: ein kurzer Stellvertreter im Pult */
  function ortWaehlen(k) { knappFolge("ort", () => pultKlick("data-kulisse", k)); }
  function pultKlick(attr, wert) {
    const root = $("#lautenwerk"); if (!root) return false;
    const l = $$("[" + attr + '="' + wert + '"]', root);
    /* „Sichtbar?“ fragt den Browser nach Maßen und erzwingt damit mitten im Tastendruck ein volles Layout der Bühne
       (rund 2700 Elemente) – gemessen 196 ms von 1450 ms bei 24 Tastendrücken, obwohl es jeden Knopf nur einmal gibt.
       Seit 1.33 wird nur noch nachgefragt, wenn es den Knopf wirklich mehrfach gibt (volle und schmale Ansicht). */
    const echt = l.length > 1 ? l.find(sichtbar) || l[0] : l[0];
    if (echt) return klick(echt);
    const b = document.createElement("button"); b.type = "button"; b.setAttribute(attr, wert); b.hidden = true; root.appendChild(b); b.click(); b.remove(); return true;
  }
  function pultRegler(attr, wert, v) {
    const root = $("#lautenwerk"); if (!root) return;
    let el = $$("[" + attr + '="' + wert + '"]', root).find(x => x.tagName === "INPUT");
    let temp = false;
    if (!el) { el = document.createElement("input"); el.type = "range"; el.setAttribute(attr, wert); el.hidden = true; root.appendChild(el); temp = true; }
    el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    if (temp) el.remove();
  }
  const pz = () => (window.ImresPult && window.ImresPult.zustand) || null;

  /* ---------- Anzeige ---------- */
  const osd = document.createElement("div"); osd.className = "zyn-osd"; document.body.appendChild(osd);
  let osdT = 0;
  function zeige(text, anteil, unter) {
    osd.innerHTML = '<div>' + text + "</div>" + (anteil != null ? '<i><b style="width:' + Math.round(Math.max(0, Math.min(1, anteil)) * 100) + '%"></b></i>' : "") + (unter ? "<small>" + unter + "</small>" : "");
    osd.classList.add("an"); clearTimeout(osdT); osdT = setTimeout(() => osd.classList.remove("an"), 1400);
    if (typeof echoMelden === "function" && $(".zyn-menue")) echoMelden(text);
  }
  const leiste = document.createElement("div"); leiste.className = "zyn-leiste"; document.body.appendChild(leiste);
  let bank = 0, alt = false, tempoMidi = null;
  function leisteZeichnen() {
    leiste.innerHTML = "<span>" + MODI[modus].sym + " " + MODI[modus].name + "</span>" + '<span class="bank" title="MIXER">⟲ ' + (bank ? "B" : "A") + "</span>" +
      (OPT.takt === "master" ? "<span>⏱ Master" + (pz() ? " " + Math.round(pz().tempoJetzt || pz().tempo) : "") + "</span>" : tempoMidi || OPT.takt === "slave" ? "<span>⏱ " + (tempoMidi ? Math.round(tempoMidi) : "–") + (OPT.takt === "slave" ? " ⇄" : "") + "</span>" : "") +
      (OPT.tonartAn ? "<span>🎼 " + NOTEN[OPT.grund] + "</span>" : "") + (mik && !mik.laedt ? "<span>🎤</span>" : "") + (aufnahmeAn ? '<span class="rec">⏺ REC</span>' : "") + (SPR && SPR.e && SPR.e.zuhoeren !== "aus" ? '<span class="zyn-mic ' + sprMicKlasse() + '">🎙</span>' : "") + (alt ? "<span>ALT</span>" : "");
  }
  leiste.addEventListener("click", e => { if (e.target.closest(".bank")) bankWechsel(); else if (e.target.closest(".zyn-mic")) spracheMenue(); });

  /* ---------- Drehregler: zwei Bänke je Seite ---------- */
  const proz = (v, lo, hi) => (v - lo) / (hi - lo);
  const DREH_T = {};
  function drehFaktor(key, d, fein) {
    const jetzt = performance.now(), l = DREH_T[key] || { t: 0, n: 0, d: 0 };
    l.n = (jetzt - l.t < 120 && Math.sign(d) === Math.sign(l.d)) ? Math.min(l.n + 1, 40) : 0; l.t = jetzt; l.d = d; DREH_T[key] = l;
    if (!fein || !d) return 1;
    let f = l.n < 3 ? 1 : l.n < 7 ? 2 : l.n < 12 ? 4 : l.n < 20 ? 6 : 8;
    if (d < 0 && f > 1) f = Math.round(f * 1.5);
    return f;
  }
  const rasten = (v, def) => { const x = def.lo + Math.round((v - def.lo) / def.schritt) * def.schritt; return Math.max(def.lo, Math.min(def.hi, Math.round(x * 1000) / 1000)); };
  function stellRegler(def, d) {
    const f = drehFaktor(def.name, d, def.schritt && (def.hi - def.lo) / def.schritt >= 40);
    const v0 = def.lies(), v = d ? rasten(v0 + d * def.schritt * f, def) : Math.max(def.lo, Math.min(def.hi, v0));
    if (v !== v0) def.setz(v);
    zeige(def.name + " · " + (def.text ? def.text(v) : Math.round(proz(v, def.lo, def.hi) * 100) + " %"), proz(v, def.lo, def.hi), def.unter);
  }
  const zahl = (x, d) => (typeof x === "number" && isFinite(x) ? x : d);
  /* Bühne */
  const B_REGLER = [[
    { name: W("🎵 Musik", "🎵 Music"), lo: 0, hi: 10, schritt: 0.2, lies: () => zahl(pz() && pz().master, 8), setz: v => pultRegler("data-feld", "master", v) },
    { name: W("🌲 Hintergrund", "🌲 Backdrop"), lo: 0, hi: 10, schritt: 0.2, lies: () => zahl(pz() && pz().kulisseVol, 5), setz: v => pultRegler("data-feld", "kulvol", v) },
    { name: W("🔥 Wie viel los", "🔥 How busy"), lo: 0, hi: 10, schritt: 1, lies: () => zahl(pz() && pz().intensitaet, 5), setz: v => pultRegler("data-feld", "intensitaet", v) },
    { name: W("😨 Spannung", "😨 Tension"), lo: 0, hi: 100, schritt: 5, lies: () => Math.round(zahl(pz() && pz().spannung, 0) * 100), setz: v => pultRegler("data-leben", "spannung", v) }
  ], [
    { name: W("⏱ Tempo", "⏱ Tempo"), lo: 50, hi: 180, schritt: 2, lies: () => zahl(pz() && pz().tempo, 100), setz: v => { if (window.ImresPult && window.ImresPult.tempo) window.ImresPult.tempo(v); else pultRegler("data-feld", "tempo", v); }, text: v => v + " BPM" },
    { name: W("🏛 Hall", "🏛 Reverb"), lo: 0, hi: 10, schritt: 1, lies: () => zahl(pz() && pz().hall, 5), setz: v => pultRegler("data-feld", "hall", v) },
    { name: W("💥 Effekte", "💥 Effects"), lo: 0, hi: 10, schritt: 0.2, lies: () => zahl(pz() && pz().fxVol, 7), setz: v => pultRegler("data-feld", "fxvol", v) },
    { name: W("🎐 Echos Hall", "🎐 Echo reverb"), lo: 0, hi: 10, schritt: 1, lies: () => zahl(pz() && pz().echoHall, 5), setz: v => pultRegler("data-feld", "echohall", v) }
  ]];
  /* Klangwelten */
  const wRegler = (sel, name, lo, hi, schritt) => ({ name, lo, hi, schritt,
    lies: () => { const el = $(sel); return el ? +el.value : lo; },
    setz: v => { const el = $(sel); if (!el) return; el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } });
  const W_REGLER = [[
    wRegler("#gesamt", W("🔊 Lautstärke", "🔊 Volume"), 0, 100, 2),
    wRegler('[data-regler="spannung"]', W("😨 Spannung", "😨 Tension"), 0, 100, 5),
    wRegler("#ger-laut", W("🎭 Geräusche", "🎭 Sounds"), 0, 150, 2),
    wRegler("#sz-laut", W("⏳ Szenen", "⏳ Scenes"), 0, 150, 2)
  ], [
    wRegler('[data-regler="leben"]', W("🐾 Lebendigkeit", "🐾 Liveliness"), 0, 200, 5),
    wRegler('[data-regler="raum"], [data-regler="ehall"]', W("🏛 Raumhall", "🏛 Room echo"), 0, 100, 5),
    wRegler('[data-regler="wlaut"]', W("🌦 Wetter", "🌦 Weather"), 0, 150, 2),
    wRegler('[data-regler="b0"]', W("🎚 Grundschicht", "🎚 Base layer"), 0, 150, 2)
  ]];
  /* die Schieberegler im Mischpult der Klangwelten gibt es erst, wenn es offen war – einmal kurz öffnen */
  function weltenMischBereit() {
    if (SEITE !== "welten" || $("[data-regler]")) return;
    const k = $("#misch-knopf"), m = $("#misch"); if (!k || !m) return;
    const war = !m.hidden; klick(k); if (!war) setTimeout(() => { if (!m.hidden) klick(k); }, 60);
  }
  const REGLER = () => PULT ? zpRegler() : (SEITE === "welten" ? W_REGLER : B_REGLER)[bank] || B_REGLER[0];
  function bankWechsel() { bank = bank ? 0 : 1; leisteZeichnen(); weltenMischBereit(); zeige("⟲ " + W("Reglerbank ", "Knob bank ") + (bank ? "B" : "A"), null, REGLER().map(r => r.name).join(" · ")); ledsMelden(); }

  /* ---------- Plätze F1–F4: was dort liegt ---------- */
  const sichtbare = (sel, root) => $$(sel, root).filter(sichtbar);
  function platz(art, i) {
    if (art === "stimmung") { const l = sichtbare("[data-vorlage]", $("#lautenwerk")).map(e => e.dataset.vorlage).filter((x, j, a) => a.indexOf(x) === j && x !== "leer" && x !== "zufall"); return l[i] || (pz() && pz().stimmungen && pz().stimmungen[i]); }
    if (art === "kulisse") { const l = sichtbare("[data-kulisse]", $("#lautenwerk")).map(e => e.dataset.kulisse).filter((x, j, a) => a.indexOf(x) === j && x !== "keine"); return l[i] || (pz() && pz().kulissen && pz().kulissen.filter(k => k !== "keine")[i]); }
    if (art === "moment") { const l = sichtbare("[data-moment]", $("#lautenwerk")); return l[i] || null; }
    if (art === "welt") return sichtbare("[data-welt]")[i] || $$("[data-welt]")[i] || null;
    if (art === "einschlag") return sichtbare("[data-aus]")[i] || $$("[data-aus]")[i] || null;
    return null;
  }
  /* textContent statt innerText: innerText zwingt den Browser, die ganze Seite neu zu vermessen (auf dem Pi spürbar) */
  const kurzName = el => (el && (el.getAttribute("title") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)) || "";
  function waehle(art, i) {
    if (art === "stimmung") { const k = platz(art, i); if (k) { stimmungWaehlen(k); zeige("🎵 " + stimmName(k)); } return; }
    if (art === "kulisse") { const k = platz(art, i); if (k) { ortWaehlen(k); zeige("🌲 " + kulName(k)); } return; }
    const el = platz(art, i); if (el) { klick(el); zeige((art === "welt" ? "🌿 " : art === "einschlag" ? "⚡ " : "✨ ") + kurzName(el)); }
  }
  /* Stimmung wählen: wie der Ort – ein einzelner Druck wirkt sofort, schnelles Weiterblättern nur am Ende */
  function stimmungWaehlen(k) { knappFolge("stimmung", () => pultKlick("data-vorlage", k)); }
  const stimmName = k => { const el = $('[data-vorlage="' + k + '"]'); return el ? kurzName(el) : k; };
  const kulName = k => { const el = $('[data-kulisse="' + k + '"]'); return el ? kurzName(el) : k; };
  function weiter(art, schritt) {
    const z = pz();
    if (art === "stimmung") { const l = (z && z.stimmungen) || []; if (!l.length) return; const i = l.indexOf(z.stimmung); const k = l[(i + schritt + l.length) % l.length]; stimmungWaehlen(k); zeige("🎵 " + stimmName(k), null, (l.indexOf(k) + 1) + " / " + l.length); return; }
    if (art === "kulisse") { const l = ((z && z.kulissen) || []).filter(k => k !== "keine"); if (!l.length) return; const jetzt = z.kulisse === "waldnacht" ? "wald" : z.kulisse; const i = l.indexOf(jetzt); const k = l[(i + schritt + l.length) % l.length]; pultKlick("data-kulisse", k); zeige("🌲 " + kulName(k), null, (l.indexOf(k) + 1) + " / " + l.length); return; }
    if (art === "welt") { const l = $$("[data-welt]"); if (!l.length) return; const i = l.findIndex(x => x.classList.contains("an")); const el = l[(i + schritt + l.length) % l.length]; klick(el); zeige("🌿 " + kurzName(el)); }
  }

  /* ---------- Pfeiltasten: Fokus über alles, was man antippen kann ---------- */
  let fokus = null;
  const BEDIENBAR = "button, [role=button], input[type=range], select, a[href], summary, .welt, [data-vorlage], [data-kulisse], [data-zusatz], [data-sfx]";
  function kandidaten() {
    const offen = $(".zyn-menue"); const r = offen || document;
    return $$(BEDIENBAR, r).filter(el => sichtbar(el) && !el.disabled && !el.closest(".zyn-osd, .zyn-leiste") && (offen || !el.closest(".zyn-menue"))).filter(el => { const b = el.getBoundingClientRect(); return b.width > 4 && b.height > 4; });
  }
  function fokusSetzen(el, schonImBild) {
    if (fokus) fokus.classList.remove("zyn-fokus");
    if (fokusRegler && el !== fokusRegler) fokusRegler = null;
    fokus = el; if (!el) return;
    el.classList.add("zyn-fokus");
    /* scrollIntoView erzwingt sofort ein Layout der ganzen Seite (gemessen: über die Hälfte der Zeit beim Öffnen eines Menüs) –
       beim frisch gebauten Menü steht der erste Knopf ohnehin im Bild (seit 1.26) */
    if (!schonImBild) try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (_) {}
    const n = kurzName(el); if (n) zeige("➤ " + n);
  }
  function bewegen(richtung) {
    const l = kandidaten(); if (!l.length) return;
    if (!fokus || !l.includes(fokus)) { const imBild = l.find(el => { const b = el.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); fokusSetzen(imBild || l[0]); return; }
    const a = fokus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bw = Infinity;
    l.forEach(el => {
      if (el === fokus) return;
      const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, dx = bx - ax, dy = by - ay;
      const haupt = richtung === "LEFT" ? -dx : richtung === "RIGHT" ? dx : richtung === "UP" ? -dy : dy, quer = richtung === "LEFT" || richtung === "RIGHT" ? Math.abs(dy) : Math.abs(dx);
      if (haupt <= 2) return;
      const w = haupt + quer * 2.2;
      if (w < bw) { bw = w; best = el; }
    });
    if (best) fokusSetzen(best);
  }
  function auswaehlen() {
    if (!fokus || !document.contains(fokus)) { bewegen("DOWN"); return; }
    if (fokus.tagName === "INPUT" && fokus.type === "range") { const imM = !!fokus.closest(".zyn-menue"); if (fokusRegler === fokus && imM) { fokusRegler = null; zeige("✓ " + kurzName(fokus.closest("label") || fokus)); return; } zeige("⇆ " + (imM ? W("Mit Regler 1 einstellen · SEL: fertig", "Adjust with knob 1 · SEL: done") : W("Mit Drehregler 4 einstellen", "Adjust with knob 4"))); fokusRegler = fokus; return; }
    if (fokus.tagName === "SELECT") { const s = fokus; s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event("change", { bubbles: true })); zeige(s.options[s.selectedIndex].text); return; }
    klick(fokus);
  }
  let fokusRegler = null;
  function zurueck() {
    const m = $(".zyn-menue"); if (m) { menueZu(); return; }
    const d = $("dialog[open]"); if (d) { try { d.close(); } catch (_) {} return; }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    if (fokusRegler) { fokusRegler = null; return; }
    if (fokus) { fokus.classList.remove("zyn-fokus"); fokus = null; }
    scrollTo({ top: 0 });
  }

  /* ---------- Menüs ---------- */
  function menueZu() { $$(".zyn-menue").forEach(m => m.remove()); echoZu(); ledsMelden(); }

  /* ---------- Hotkeys gelten auch in Menüs (seit 1.13 – gleiche Regel wie zyngemeinsam.tasten „menue_durchreichen“) ----------
     Ist ein Menü, eine Liste, eine Optionsseite oder das System-Menü offen, gehören dem Menü NUR:
       Pfeile · SEL · BACK (kurz zurück, 3 s System-Menü, 10 s Notausgang) · MENU (kurz schließt, lang wie bisher) · Regler 1 (drehen = blättern, drücken = SEL)
     Alles andere wirkt wie auf der zuletzt benutzten Seite bzw. im Modus darunter (Bühnen-Pult, Klangwelten, Beat-Builder):
       F1–F4 und ALT + F1–F4 (Kacheln), PLAY, STOP, TEMPO, PAD, REC (5-s-Regel), MIXER (Reglerbänke), Regler 2–4 (drehen, drücken, halten+drehen).
     Ausnahme: Tasten, die nur das Fenster oder die Seite wechseln würden (nächste/vorige Seite, Mischpult, Spuren, Drumpad,
     MIDI-Weg, Bühnen-Check; in den Klangwelten ohne Pult TEMPO = Modus) tun im Menü nichts – das Menü bleibt offen. */
  const MENUE_TASTEN = ["UP", "DOWN", "LEFT", "RIGHT", "SEL", "BACK", "MENU", "DREH1"];
  const MENUE_REGLER = 0;                       /* Regler 1 (Zählung ab 0) blättert im Menü */
  const FENSTER_AKT = { seite_vor: 1, seite_zurueck: 1, beats: 1, mischer: 1, spurmix: 1, midiweg: 1, takt: 1, check: 1 };
  function fensterTaste(name) {
    if (PULT) { if (!/^(PLAY|STOP|PAD|REC|TEMPO|ZS3|CTRL)$/.test(name)) return false; if (zpSeite === "beats" && (name === "CTRL" || name === "ZS3") && BC.modBenutzt) return false; return !!FENSTER_AKT[ZB.tasten[(alt ? "ALT+" : "") + name]]; }
    return SEITE === "welten" && name === "TEMPO";
  }
  const MENUE_HINWEIS = () => W("Pfeile / Regler 1 + SEL · BACK zurück · MENU schließt – F1–F4, PLAY, STOP, TEMPO, REC, MIXER und Regler 2–4 wirken weiter auf der Seite", "arrows / knob 1 + SEL · BACK back · MENU closes – F1–F4, PLAY, STOP, TEMPO, REC, MIXER and knobs 2–4 keep working on the page");
  const menueDurchreichen = name => name !== "ALT" && !MENUE_TASTEN.includes(name) && !fensterTaste(name);
  /* Tasten-Echo im Menü: oben ein kleines Feld in der Farbe der Taste mit dem, was sie gerade auslöst (das OSD liegt unter dem Menü) */
  const echoEl = document.createElement("div"); echoEl.className = "zyn-echo"; document.body.appendChild(echoEl);
  let echoT = 0, echoBis = 0;
  function echoZeigen(taste, text, farbe) {
    if (lies("imres-zp-echo", "1") === "0" || !text) return;
    echoEl.style.setProperty("--f", farbe || "#e8b04a");
    const k = echoEl.querySelector("b"), t = echoEl.querySelector("span");
    if (k && t) { k.textContent = taste; t.textContent = text; } else echoEl.innerHTML = "<b>" + esc2(taste) + "</b><span>" + esc2(text) + "</span>";
    echoEl.classList.add("an"); echoBis = performance.now() + 1300; clearTimeout(echoT); echoT = setTimeout(echoZu, 1300);
  }
  function echoZu() { clearTimeout(echoT); echoBis = 0; echoEl.classList.remove("an"); }
  /* zeige() während eines Menüs: was die durchgereichte Taste selbst meldet, landet im Echo (Text ohne Zeichen-Auszeichnung) */
  function echoMelden(text) { if (/^➤ /.test(text)) return; const rec = !!(recHalt && recHalt.laeuft); if (!rec && performance.now() > echoBis) return; const d = document.createElement("div"); d.innerHTML = text; const tx = d.textContent.trim(), t = echoEl.querySelector("span");
    if (rec || !t) { echoZeigen("REC", tx, "#ff2020"); return; } t.textContent = tx; echoEl.classList.add("an"); echoBis = performance.now() + 1300; clearTimeout(echoT); echoT = setTimeout(echoZu, 1300); }
  const TASTE_WORT = { DREH2: W("Regler 2", "Knob 2"), DREH3: W("Regler 3", "Knob 3"), DREH4: W("Regler 4", "Knob 4") };
  /* was löst die Taste auf der Seite darunter aus? zeigt das Echo und sagt, ob sie dort etwas tut */
  function durchEcho(name) {
    const wort = (alt && name !== "MIXER" ? "ALT + " : "") + (TASTE_WORT[name] || name);
    const fm = /^F([1-4])$/.exec(name);
    if (fm && PULT && zpSeite !== "beats") { const it = zpBlattJetzt()[(alt ? 4 : 0) + +fm[1] - 1]; if (!it) return false; echoZeigen(wort, ((it.sym || "") + " " + (it.name || "")).trim(), zpDef(zpSeite).led); return true; }
    if (fm && PULT) { echoZeigen(wort, "🥁 " + W("Beat-Schritt", "Beat step"), zpDef("beats").led); return true; }
    if (fm) { const el = SEITE === "welten" ? platz(alt ? "einschlag" : "welt", +fm[1] - 1) : null; echoZeigen(wort, el ? kurzName(el) : W("Kachel ", "Tile ") + fm[1], "#ffc830"); return true; }
    if (name === "MIXER") { echoZeigen(wort, "⟲ " + W("Reglerbank", "Knob bank"), "#c88a20"); return true; }
    const dm = /^DREH([2-4])$/.exec(name);
    if (dm) { const r = REGLER()[+dm[1] - 1]; echoZeigen(wort, r ? r.name + " · " + (alt ? W("Loop", "loop") : W("Grundwert", "default")) : "", "#e8b04a"); return true; }
    if (PULT && zpSeite === "beats" && name === "REC" && !alt) { echoZeigen(wort, "⏺ " + W("Live-Aufnahme an/aus", "Live record on/off"), "#ff2020"); return true; }
    if (PULT) { const id = ZB.tasten[(alt ? "ALT+" : "") + name]; if (!id || id === "nichts") return false; echoZeigen(wort, (ZP_AKT[id] || [id])[0], aktFarbe(id)); return true; }
    const T = { PLAY: W("▶ Musik an/aus", "▶ Music on/off"), STOP: W("■ Alles aus", "■ All off"), PAD: W("⚡ Etwas passiert", "⚡ Something happens"), TEMPO: W("🎲 Neu besetzen", "🎲 Re-cast"), ZS3: W("⏭ nächste", "⏭ next"), CTRL: W("⏮ vorige", "⏮ previous"), REC: W("🤫 Stille", "🤫 Silence") };
    if (!T[name] || (name === "REC" && !alt)) return false;
    echoZeigen(wort, T[name], { PLAY: "#30d050", STOP: "#ff2020" }[name] || "#ffc830"); return true;
  }
  /* Regler 2–4 im Menü: das Echo zeigt Name und Wert */
  function drehEcho(nr) { const r = REGLER()[nr]; if (!r || !r.lies) return; let t = ""; try { t = PULT ? zpWert(r).text : (r.text ? r.text(r.lies()) : Math.round(proz(r.lies(), r.lo, r.hi) * 100) + " %"); } catch (_) {} echoZeigen(W("Regler ", "Knob ") + (nr + 1), r.name + (t ? " · " + t : ""), "#e8b04a"); }
  let menueAkt = {};
  /* Wert der markierten Zeile ändern (◀ ▶ oder Regler 4) – true, wenn die Zeile einen einstellbaren Wert hat */
  function menueStufe(st) { const f = fokus && fokus.dataset && fokus.dataset.zm && menueAkt[fokus.dataset.zm + ":stufe"]; if (!f) return false; f(st); return true; }
  function menue(html, aktionen) {
    menueZu(); menueAkt = aktionen || {};
    const m = document.createElement("div"); m.className = "zyn-menue"; m.innerHTML = html; document.body.appendChild(m);
    m.addEventListener("click", e => { const b = e.target.closest("[data-zm]"); if (!b) { if (e.target === m) menueZu(); return; }
      /* angetippt: Auswahl springt dorthin – Werte mit ◀ ▶ (oder Regler) ändern */
      if (b.tagName === "BUTTON") fokusSetzen(b);
      const f = aktionen[b.dataset.zm]; if (f) { f(); return; }
      if (aktionen[b.dataset.zm + ":stufe"] || (typeof audioAktionen !== "undefined" && audioAktionen && audioAktionen[b.dataset.zm + ":stufe"])) zeige("◀ ▶ " + W("zum Ändern", "to change"), null, (b.querySelector("span") || b).textContent.trim().slice(0, 60)); });
    const erster = m.querySelector("button.an") || m.querySelector("button"); fokusSetzen(erster, !!erster && erster === m.querySelector("button, input, select, a[href]"));
    ledsMelden();
    return m;
  }
  function modusMenue() {
    if (gesperrt()) return;
    const knopf = k => '<button type="button" data-zm="' + k + '" class="' + (k === modus ? "an" : "") + '" style="--f:' + MODI[k].farbe + '"><span>' + MODI[k].sym + " " + MODI[k].name + "</span><small>" + MODI[k].sub + "</small></button>";
    const a = {}; MODUS_REIHE.forEach(k => { a[k] = () => modusSetzen(k); });
    a.system = systemMenue; a.hilfe = hilfe; a.optionen = () => optionenMenue(); a.sprache = () => spracheMenue(); a.pult = () => { schreib("imres-zyn-pult", "1"); schreib("imres-lw-modus", "einfach"); schreib("imres-zyn-modus", "buehne"); seiteLaden("buehne"); };
    menue("<h3>" + W("Was soll klingen?", "What should play?") + '</h3><div class="reihe">' + MODUS_REIHE.map(knopf).join("") + "</div>" +
      '<div class="reihe drei"><button type="button" data-zm="optionen">🎚 ' + W("Optionen", "Options") + "<small>" + W("MIDI-Takt, Tonart, Mikrofon …", "MIDI clock, key, mic …") + '</small></button><button type="button" data-zm="sprache">🎙 ' + W("Zuhören", "Listening") + "<small>" + W("Sprache, REC halten, Stimme anlernen", "speech, hold REC, train voice") + '</small></button><button type="button" data-zm="hilfe">❔ ' + W("Tastenbelegung", "Button map") + '</button><button type="button" data-zm="system">⚙ ' + W("System", "System") + "<small>" + W("Mischpult, DJ-Pult, Updates, Aus", "Mixing desk, DJ, updates, off") + '</small></button><button type="button" data-zm="pult">🎻 ' + W("Zurück zum Pult", "Back to console") + '</button><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>" +
      '<p class="hinweis">' + MENUE_HINWEIS() + "</p>", Object.assign(a, { zu: menueZu }));
    menueArt = "modus";
  }
  let menueArt = null;
  /* läuft ein Update, das nicht hier gestartet wurde (Handy, anderes Fenster, Neustart mittendrin)? Dann den Balken auch zeigen – auch im Ruhebild */
  setInterval(() => {
    if (document.hidden || $(".zyn-update")) return;
    fetch("/zyn/update", { cache: "no-store" }).then(r => r.json()).then(j => { if (j && j.ok && !j.ende && j.alter < 30 && (j.zeilen || []).length && !$(".zyn-update")) updateVerfolgen(); }).catch(() => {});
  }, 4000);
  /* Fortschritt des Updates: eigenes Feld mit Balken, Schritt und Zeit – bleibt stehen, bis Imres neu startet oder eine Meldung kommt */
  function updateVerfolgen() {
    $$(".zyn-update").forEach(x => x.remove());
    if (!document.getElementById("zyn-update-css")) { const st = document.createElement("style"); st.id = "zyn-update-css"; st.textContent = '.zyn-update { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 2147483000; width: 520px; max-width: 92vw; padding: 18px 22px 14px; border-radius: 16px; background: #1b1422; border: 2px solid #ffc830; box-shadow: 0 10px 40px #000c; color: #f4e6cc; font-family: system-ui, sans-serif; text-align: center; visibility: visible !important; } .zyn-update * { visibility: visible !important; }\n.zyn-update h3 { margin: 0 0 12px; font-size: 20px; color: #ffc830; }\n.zu-balken { height: 18px; border-radius: 9px; background: #2c2436; overflow: hidden; }\n.zu-balken b { display: block; height: 100%; width: 2%; border-radius: 9px; background: linear-gradient(90deg, #c08020, #ffc830, #fff0c0, #ffc830); background-size: 200% 100%; animation: zuLauf 1.2s linear infinite; transition: width .2s; }\n@keyframes zuLauf { from { background-position: 200% 0; } to { background-position: 0 0; } }\n.zu-text { margin: 12px 0 2px; font-size: 16px; } .zu-klein { margin: 0; font-size: 12px; opacity: .6; }\n.zyn-update.fehler { border-color: #ff6a3a; } .zyn-update.fehler .zu-balken b { background: #ff6a3a; animation: none; }'; document.head.appendChild(st); }
    const el = document.createElement("div"); el.className = "zyn-update";
    el.innerHTML = '<h3>⬇ ' + W("Barden Beats wird aktualisiert", "Updating Barden Beats") + ' <span class="zu-pz">0 %</span></h3><div class="zu-balken"><b></b></div><p class="zu-text">' + W("Starte …", "Starting …") + '</p><p class="zu-klein"></p><div class="zu-schritte"></div>';
    if (!document.getElementById("zyn-update-css2")) { const st2 = document.createElement("style"); st2.id = "zyn-update-css2"; st2.textContent = '.zu-pz { color: #f4e6cc; font-variant-numeric: tabular-nums; margin-left: 8px; }\n.zu-schritte { display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; margin-top: 8px; }\n.zu-schritte span { font-size: 11px; padding: 3px 7px; border-radius: 10px; border: 1px solid #4a3a2a; opacity: .55; }\n.zu-schritte span.ok { opacity: 1; border-color: #6a5020; background: #2a2014; }\n.zu-schritte span.an { opacity: 1; border-color: #ffc830; color: #ffc830; }\n.zu-klein { font-variant-numeric: tabular-nums; }'; document.head.appendChild(st2); }
    const pz = el.querySelector(".zu-pz"), schritteEl = el.querySelector(".zu-schritte");
    const SCHRITTE = [W("Laden", "Download"), W("Platz", "Space"), W("Auspacken", "Unpack"), W("Tauschen", "Swap"), W("Aufräumen", "Clean"), W("Neustart", "Restart")];
    const schritteZeigen = (s) => { schritteEl.innerHTML = SCHRITTE.map((n, k) => '<span class="' + (k + 1 < s ? "ok" : (k + 1 === s ? "an" : "")) + '">' + (k + 1 < s ? "✓ " : "") + n + "</span>").join(""); };
    schritteZeigen(0);
    let details = "";
    document.body.appendChild(el);
    const balken = el.querySelector("b"), text = el.querySelector(".zu-text"), klein = el.querySelector(".zu-klein"), t0 = performance.now();
    let weg = 0, fertig = false, ziel = 2, jetzt = 2;
    const schliessen = (ms) => setTimeout(() => el.remove(), ms);
    const zeichnen = () => { jetzt += (ziel - jetzt) * .25; balken.style.width = Math.max(2, Math.min(100, jetzt)) + "%"; pz.textContent = Math.round(Math.min(100, jetzt)) + " %"; klein.textContent = details; };
    const anim = setInterval(zeichnen, 120);
    const t = setInterval(() => {
      if (fertig) return;
      if (performance.now() - t0 > 240000) { clearInterval(t); clearInterval(anim); text.textContent = "⚠ " + W("Das Update dauert ungewöhnlich lange – Internet prüfen und später noch einmal versuchen.", "The update takes unusually long."); schliessen(15000); return; }
      fetch("/zyn/update", { cache: "no-store" }).then(r => r.json()).then(j => {
        weg = 0;
        if (j.ende) { fertig = true; clearInterval(t); ziel = /neuesten|wiederhergestellt/.test(j.ende) ? 100 : jetzt; if (ziel === 100) schritteZeigen(99); text.textContent = (/neuesten|wiederhergestellt/.test(j.ende) ? "✅ " : "⚠ ") + j.ende; el.classList.toggle("fehler", !/neuesten|wiederhergestellt/.test(j.ende)); setTimeout(() => clearInterval(anim), 1500); schliessen(9000); return; }
        if (j.schritt) { ziel = Math.max(ziel, j.prozent || 0, 3); text.textContent = W("Schritt ", "Step ") + j.schritt + "/" + j.von + ": " + j.titel; schritteZeigen(j.schritt); }
        if (j.schritt === 1 && (j.geladen || j.objekte)) details = [j.geladen && W(j.geladen + " geladen", j.geladen + " loaded"), j.tempo, j.objekte && W(j.objekte + " Teile", j.objekte + " objects")].filter(Boolean).join(" · ");
        else if (j.schritt > 1) details = j.meldung || "";
        if (j.schritt === j.von) text.textContent = "🔄 " + W("Fast fertig – die Bühne startet gleich neu …", "Almost done – the stage restarts …");
      }).catch(() => { /* Brücke startet neu: das gehört am Ende dazu */ if (++weg > 1) { ziel = Math.max(ziel, 92); text.textContent = "🔄 " + W("Die Bühne startet neu …", "The stage is restarting …"); } });
    }, 1000);
  }
  /* Womit das Gerät nach dem Einschalten startet – ZynSimple entscheidet, die Brücke liest dessen Einstellung */
  let startWahl = "letztes", startWahlZeit = 0;
  const startWahlName = () => ({ letztes: W("zuletzt offenes Programm", "last open app"), imres: "Barden Beats", zynthian: W("Mischpult", "Mixing desk"), bardhero: "Bard Hero", tekk: W("Tekk-Maschine", "Tekk machine"), dj: W("DJ-Pult", "DJ deck") })[startWahl] || startWahl;
  function startWahlHolen() { if (Date.now() - startWahlZeit < 5000) return; fetch("/zyn/startmodus").then(r => r.json()).then(j => { if (j && j.wahl && j.wahl !== startWahl) { startWahl = j.wahl; if (menueArt === "system") systemMenue(); } }).catch(() => {}); }
  /* ----- 📝 Probe mitschreiben (seit 1.27): derselbe Schalter wie im Mischpult – eine Marke fürs ganze Gerät (zyngemeinsam.probe,
     höchstens 2 Stunden, kein Ton wird aufgenommen). Die Zeile im System-Menü zeigt „läuft seit …“; ohne die gemeinsame
     Bibliothek (vor ZynSimple 11.61) gibt es sie nicht. Nur der Text der einen Zeile ändert sich – das Menü baut sich nicht neu. */
  const PROBE = { da: false, an: false, seit_uhr: "", dauer: "", rest_min: 0 };
  function probeKnopf() {
    return "📝 " + W("Probe mitschreiben: ", "Log rehearsal: ") + "<b>" + (PROBE.an ? W("läuft seit ", "running since ") + esc2(PROBE.seit_uhr) + " (" + esc2(PROBE.dauer) + ")" : W("aus", "off")) + "</b><small>" +
      (PROBE.an ? W("noch höchstens ", "at most ") + PROBE.rest_min + W(" min · antippen = beenden · Bericht im Mischpult (PAD dreimal) und in der Zentrale", " min left · tap = stop · report in the mixing desk and the Zentrale")
        : W("schreibt mit, was gespielt und weitergeleitet wird – kein Ton wird aufgenommen · höchstens 2 Stunden", "logs what is played and passed on – no audio is recorded · 2 hours at most")) + "</small>";
  }
  function probeSetzen(j) {
    if (!j) return;
    PROBE.da = !!j.da; PROBE.an = !!j.an; PROBE.seit_uhr = String(j.seit_uhr || ""); PROBE.dauer = String(j.dauer || ""); PROBE.rest_min = +j.rest_min || 0;
    const b = document.getElementById("zm-probe"); if (!b) return;
    const h = probeKnopf(); if (b.dataset.stand !== h) { b.innerHTML = h; b.dataset.stand = h; }
  }
  function probeHolen() {
    fetch("/zyn/probe", { cache: "no-store" }).then(r => r.json()).then(j => { probeSetzen(j); if (j && j.an && menueArt === "system") setTimeout(() => { if (menueArt === "system" && document.getElementById("zm-probe")) probeHolen(); }, 5000); }).catch(() => {});
  }
  setTimeout(probeHolen, 2500);              /* einmal nach dem Laden: gibt es den Probe-Modus auf diesem Gerät? */
  function systemMenue() {
    startWahlHolen();
    if (SPERRE) { sperrMenue(); return; }     /* Auftritts-Modus: ganz oben steht „ausschalten“ */
    const post = aktion => fetch("/zyn/system", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aktion }) }).catch(() => {});
    menue("<h3>⚙ " + W("System", "System") + '</h3><div class="reihe">' +
      '<button type="button" data-zm="zyn">🎛 ' + W("Zum Mischpult", "To the mixing desk") + "<small>" + W("Instrumente: Handpan, Mikro, Synths, Looper (ZynSimple)", "Instruments: handpan, mic, synths, looper (ZynSimple)") + "</small></button>" +
      '<button type="button" data-zm="dj">🎧 ' + W("Zum DJ-Pult", "To the DJ deck") + "<small>" + W("Mixxx im Vollbild mit dem DDJ", "Mixxx full screen with the DDJ") + "</small></button>" +
      '<button type="button" data-zm="bh">🎸 ' + W("Bard Hero", "Bard Hero") + "<small>" + W("Rhythmusspiel mit der Keytar", "rhythm game with the keytar") + "</small></button>" +
      '<button type="button" data-zm="tekk">♬ ' + W("Tekk-Maschine", "Tekk machine") + "<small>" + W("Groovebox: Tekk, Techno, Psy · beim ersten Mal geladen", "groovebox · loaded the first time") + "</small></button>" +
      '<button type="button" data-zm="zsupd">⬇ ' + W("ZynSimple aktualisieren", "Update ZynSimple") + "<small>" + W("Mischpult und DJ-Pult – wechselt dafür ins Mischpult", "mixing desk and DJ deck – switches to the mixing desk") + "</small></button>" +
      '<button type="button" data-zm="upd">⬇ ' + W("Barden Beats aktualisieren", "Update Barden Beats") + "<small>" + W("holt die neueste Version (Internet nötig) und startet neu", "fetches the latest version (needs internet) and restarts") + "</small></button>" +
      '<button type="button" data-zm="auf" data-halten="aufnahme">' + (aufnahmeAn ? "⏹ " + W("Aufnahme beenden", "Stop recording") : "⏺ " + W("Aufnahme starten", "Start recording")) + "<small>" + (aufnahmeAn && aufSeit ? "⏺ " + zeitText((Date.now() - aufSeit) / 1000) + " · " : "") + W("5 s gedrückt halten · alles, was rauskommt – als WAV ", "hold 5 s · everything you hear – as WAV ") + (aufStick ? W("auf den USB-Stick (Ordner BardenBeats)", "to the USB stick (folder BardenBeats)") : W("in den Zynthian-Ordner „capture“ · USB-Stick stecken = dorthin", "to the Zynthian capture folder · plug a USB stick to record there")) + "</small></button>" +
      '<button type="button" data-zm="aufart">🎚 ' + W("Aufnahme als: ", "Record as: ") + "<b>" + (spurenWahl ? W("Einzelspuren", "separate tracks") : W("kompletter Mix", "full mix")) + "</b><small>" + (spurenWahl ? W("eigener Ordner: Gesamt + Band, Kulisse, Live, Effekte je als WAV", "own folder: full mix + band, ambience, live, effects as WAVs") : W("eine WAV-Datei mit allem · SEL = Einzelspuren", "one WAV with everything · SEL = separate tracks")) + "</small></button>" +
      '<button type="button" data-zm="start">🔌 ' + W("Beim Einschalten: ", "At power-on: ") + "<b>" + startWahlName() + "</b><small>" + W("SEL = umschalten · Notausgang: BACK 10 s halten = Mischpult", "SEL = change · emergency exit: hold BACK 10 s = mixer") + "</small></button>" +
      (PROBE.da ? '<button type="button" data-zm="probe" id="zm-probe">' + probeKnopf() + "</button>" : "") +
      '<button type="button" data-zm="btzs">🎧 Bluetooth<small>' + W("Musik zusätzlich an eine Box oder Anlage – der Kabelausgang spielt weiter", "music also to a speaker – the cable output keeps playing") + "</small></button>" +
      '<button type="button" data-zm="neu">🔄 ' + W("Seite neu laden", "Reload page") + "</button>" +
      '<button type="button" data-zm="gpu">🖥 ' + W("Grafikchip zum Zeichnen: ", "Draw with the GPU: ") + "<b>" + (GPU.an ? W("an (Test)", "on (test)") : W("aus", "off")) + "</b><small>" + esc2(GPU.text) + "</small></button>" +
      '<button type="button" data-zm="hg">⏱ ' + W("Hänger-Protokoll", "Hang log") + "<small>" + W("wann es gehakt hat – Ton, Bedienung, Prozessor, Hitze", "when it stuttered – audio, controls, CPU, heat") + "</small></button>" +
      '<button type="button" data-zm="diag">🩺 ' + W("Diagnose anzeigen", "Show diagnostics") + "<small>" + W("Touch, Ton, Update – zum Abfotografieren", "touch, sound, update – to take a photo") + "</small></button>" +
      '<button type="button" data-zm="zurueck">↺ ' + W("Vorige Version zurückholen", "Restore previous version") + "<small>" + W("falls nach einem Update etwas nicht stimmt (die letzten 5 werden aufgehoben)", "if an update broke something (last 5 are kept)") + "</small></button>" +
      '<button type="button" data-zm="neustart">↻ ' + W("Neu starten", "Restart") + "</button>" +
      '<button type="button" data-zm="aus">⏻ ' + W("Ausschalten", "Shut down") + "<small>" + W("Danach den Strom trennen", "Then unplug power") + "</small></button>" +
      '<button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", {
      zyn: () => { zeige("🎛 " + W("Mischpult startet …", "Mixing desk is starting …")); post("zynthian"); },
      dj: () => { zeige("🎧 " + W("DJ-Pult startet …", "DJ deck is starting …"), null, W("beim ersten Mal wird Mixxx erst installiert – Internet nötig, einige Minuten", "first time Mixxx gets installed – needs internet, a few minutes")); post("dj"); },
      upd: () => { menueZu(); zeige("⬇ " + W("Barden Beats wird aktualisiert …", "Updating Barden Beats …"), null, W("dauert bis zu einer Minute, danach startet die Bühne neu", "takes up to a minute, then the stage restarts")); post("aktualisieren"); updateVerfolgen(); },
      hg: () => haengerMenue(),
      btzs: () => btzsMenue(),
      bh: () => { zeige("🎸 " + W("Bard Hero startet …", "Bard Hero is starting …"), null, W("beim ersten Mal über das Mischpult geladen – Internet nötig", "first time loaded via the mixing desk – needs internet")); post("bardhero"); },
      tekk: () => { zeige("♬ " + W("Tekk-Maschine startet …", "Tekk machine is starting …"), null, W("beim ersten Mal über das Mischpult geladen – Internet nötig", "first time loaded via the mixing desk – needs internet")); post("tekk"); },
      zsupd: () => { zeige("⬇ " + W("Zum Mischpult – ZynSimple sucht das Update …", "To the mixing desk – ZynSimple looks for the update …")); post("zynsimple-update"); },
      gpu: () => { const an = !GPU.an; fetch("/zyn/grafik", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ an }) }).catch(() => {});
        zeige("🖥 " + (an ? W("Grafikchip an – Browser startet neu", "GPU on – browser restarts") : W("Grafikchip aus – Browser startet neu", "GPU off – browser restarts")), null, W("dauert ein paar Sekunden; falls er abstürzt, wird es von selbst zurückgenommen", "takes a few seconds; reverted automatically if it crashes")); menueZu(); },
      diag: () => { menue('<h3>🩺 Diagnose</h3><pre style="font-size:11px;line-height:1.25;white-space:pre-wrap;max-height:330px;overflow:auto;margin:0">⏳</pre><div class="reihe"><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", { zu: menueZu });
        fetch("/zyn/diagnose").then(r => r.json()).then(j => { const pre = $(".zyn-menue pre"); if (pre) pre.textContent = j.text || "–"; }).catch(() => { const pre = $(".zyn-menue pre"); if (pre) pre.textContent = W("Brücke nicht erreichbar", "bridge unreachable"); }); },
      zurueck: () => { menueZu(); zeige("↺ " + W("Vorige Version wird geholt …", "Restoring previous version …")); post("zurueck"); updateVerfolgen(); },
      auf: () => zeige("⏺ " + W("5 s gedrückt halten", "hold 5 s")),     /* starten/stoppen nur über das Halten (data-halten) */
      aufart: () => { if (aufnahmeAn) { zeige("⏺ " + W("Erst Aufnahme beenden", "Stop recording first")); return; } spurenWahl = !spurenWahl; schreib("imres-zp-spuren", spurenWahl ? "1" : "0"); systemMenue(); },
      start: () => { const l = ["letztes", "imres", "zynthian"]; startWahl = l[(l.indexOf(startWahl) + 1) % l.length]; startWahlZeit = Date.now(); post("start-" + startWahl); zeige("🔌 " + W("Beim Einschalten: ", "At power-on: ") + startWahlName()); systemMenue(); },
      auftrittaus: () => { post("auftritt-aus"); zeige("🎤 " + W("Auftritts-Modus aus – Updates sind wieder möglich", "Performance mode off – updates possible again")); menueZu(); },
      probe: () => { zgPost("/zyn/probe", { was: "umschalten" }).then(j => { if (j && j.stand) probeSetzen(j.stand); zeige("📝 " + (j && (j.text || j.fehler) || "")); }).catch(() => zeige("📝 " + W("Brücke nicht erreichbar", "bridge unreachable"))); },
      neu: () => location.reload(), neustart: () => post("neustart"), aus: () => { zeige("⏻ " + W("Fährt herunter …", "Shutting down …")); post("aus"); }, zu: menueZu });
    menueArt = "system";
    probeHolen();
    /* Auftritts-Modus an (im Mischpult eingeschaltet, gilt für alle Programme)? Dann steht ganz oben, wie man ihn ausschaltet */
    fetch("/zyn/status", { cache: "no-store" }).then(r => r.json()).then(j => {
      const r = $(".zyn-menue .reihe"); if (!j.auftritt || menueArt !== "system" || !r || r.querySelector('[data-zm="auftrittaus"]')) return;
      const b = document.createElement("button"); b.type = "button"; b.dataset.zm = "auftrittaus";
      b.innerHTML = "🎤 " + W("Auftritts-Modus ist an – ausschalten", "Performance mode is on – turn off") + "<small>" + W("solange er an ist: keine Updates", "while on: no updates") + "</small>";
      r.insertBefore(b, r.firstChild);
    }).catch(() => {});
  }
  function hilfe() {
    const z = (k, t) => "<div><b>" + k + "</b><span>" + t + "</span></div>";
    const b = SEITE === "welten" ? [
      ["F1–F4", W("Klangwelt 1–4", "Soundscape 1–4")], ["ALT + F1–F4", W("Einschlag 1–4", "Impact 1–4")], ["ZS3 / CTRL", W("nächste / vorige Klangwelt", "next / previous soundscape")],
      ["PLAY", W("Abspielen / Pause", "Play / pause")], ["STOP", W("Alles aus", "Everything off")], ["PAD", W("zufälliges Geräusch", "random sound")], ["REC", W("⏺ Aufnahme an / aus – mit ADMIN 5 s halten", "⏺ Record – hold with ADMIN 5 s")], ["ALT + REC", W("zufällige Szene", "random scene")], ["TEMPO", W("Ruhig ↔ Episch", "Calm ↔ Epic")]
    ] : [
      ["F1–F4", modus === "klang" ? W("Ort 1–4", "Place 1–4") : W("Stimmung 1–4", "Mood 1–4")], ["ALT + F1–F4", modus === "klang" ? W("Moment 1–4", "Moment 1–4") : modus === "musik" ? W("Stimmung 5–8", "Mood 5–8") : W("Ort 1–4", "Place 1–4")],
      ["ZS3", W("nächste Stimmung (ALT: vorige)", "next mood (ALT: previous)")], ["CTRL", W("nächster Ort (ALT: voriger)", "next place (ALT: previous)")],
      ["PLAY", modus === "klang" ? W("Kulisse an / aus", "Backdrop on / off") : W("Musik ▶ / ■", "Music ▶ / ■")], ["STOP", W("Alles anhalten", "Stop everything")],
      ["PAD", W("Etwas passiert (ALT: 🎙 Sprechen)", "Something happens (ALT: 🎙 speak)")], ["REC", W("⏺ Aufnahme an / aus – mit ADMIN 5 s halten", "⏺ Record – hold with ADMIN 5 s")], ["ALT + REC", W("🤫 Stille (alle halten den Atem an)", "🤫 Silence")], ["TEMPO", W("🎲 Neu besetzen", "🎲 Re-cast")]
    ];
    const allg = [["MENU", W("Modus wählen", "Choose mode")], ["BACK 3 s", W("System-Menü · 10 s: Notausgang ins Mischpult", "System menu · 10 s: emergency exit")], ["MIXER", W("Reglerbank A ↔ B", "Knob bank A ↔ B")], ["ALT", W("gedrückt halten = zweite Belegung", "hold = second layer")],
      ["◀ ▲ ▼ ▶", W("Fokus über den Bildschirm", "Move focus on screen")], ["SEL", W("Antippen", "Tap")], ["BACK", W("Zurück / schließen", "Back / close")], ["☰ " + W("im Menü", "in menus"), W("Pfeile, SEL, BACK, MENU, Regler 1 = Menü · F1–F4, PLAY, STOP, ZS3, CTRL, REC, MIXER, Regler 2–4 wirken weiter", "arrows, SEL, BACK, MENU, knob 1 = menu · the rest keeps working")],
      [W("Regler 1–4", "Knobs 1–4"), REGLER().map(r => r.name).join(" · ")], [W("Regler drücken", "Push knob"), W("1: stumm/an · 2: Kulisse/Szenen · 3/4: Mitte", "1: mute · 2: backdrop · 3/4: centre")],
      [W("Takt-Quelle", "Clock source"), W("nur im 🔀 MIDI-Weg (MENU) – liegt auf keiner Taste", "only in the 🔀 MIDI route (MENU) – on no button")], ["ALT + MENU", W("🎚 Optionen", "🎚 Options")],
      ["MIDI", W("Clock → Tempo und Schlag · Start/Stop · Noten 36–43 → F1–F4 (40–43 mit ALT) · CC 20–23 → Regler · Program Change → Stimmung · CC 119 → umschalten", "Clock → tempo and beat · Start/Stop · notes 36–43 → F1–F4 · CC 20–23 → knobs · Program Change → mood · CC 119 → switch")]];
    menue("<h3>❔ " + W("Tastenbelegung", "Button map") + " – " + MODI[modus].sym + " " + MODI[modus].name + '</h3><div class="zyn-hilfe">' + b.concat(allg).map(([k, t]) => z(k, t)).join("") + '</div><div class="reihe drei"><button type="button" data-zm="tausch">⌨ ' + W("Tasten tauschen", "Swap buttons") + '</button><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", { zu: menueZu, tausch: () => tastenTausch() });
    menueArt = "hilfe";
  }
  function modusSetzen(k) {
    menueZu(); if (!MODI[k]) return;
    const alt2 = modus; modus = k; schreib("imres-zyn-modus", k);
    if (MODI[k].seite !== SEITE) { zeige(MODI[k].sym + " " + MODI[k].name, null, W("wird geladen …", "loading …")); setTimeout(() => location.replace(ADRESSE[MODI[k].seite]), 150); return; }
    document.documentElement.classList.remove("zyn-m-" + alt2); document.documentElement.classList.add("zyn-m-" + k);
    const z = pz();
    if (k === "klang" && z && z.laeuft) musikSpielen(); /* Musik aus */
    if (k === "musik" && z && z.kulLaeuft) pultKlick("data-kulisse", "keine");
    tabPassend();
    leisteZeichnen(); ledsMelden(); zeige(MODI[k].sym + " " + MODI[k].name, null, MODI[k].sub);
  }
  /* einfache Ansicht: den passenden Reiter (Musik / Ort) zeigen */
  function tabPassend() {
    if (SEITE !== "buehne") return;
    const soll = modus === "klang" ? "ort" : modus === "musik" ? "musik" : null; if (!soll) return;
    const b = $('#lautenwerk [data-etab="' + soll + '"]'); if (b && !b.classList.contains("an") && b.getAttribute("aria-selected") !== "true") klick(b);
  }

  /* ---------- Optionen (liegen in der Brücke – gelten für Gerät, Hintergrund und Handy) ---------- */
  const SKALEN = {
    kurd: [W("Kurd (Moll)", "Kurd (minor)"), "aeolisch", [0, 2, 3, 5, 7, 8, 10]],
    celtic: ["Celtic Minor", "dorisch", [0, 2, 3, 5, 7, 10]],
    integral: ["Integral", "aeolisch", [0, 2, 3, 5, 7, 8]],
    amara: ["Amara", "dorisch", [0, 2, 3, 7, 10]],
    pygmy: ["Pygmy", "aeolisch", [0, 2, 3, 7, 8]],
    hijaz: ["Hijaz", "aeolisch", [0, 2, 3, 5, 7, 8, 11]],
    sabye: [W("Sabye (Dur)", "Sabye (major)"), "ionisch", [0, 2, 4, 5, 7, 9, 11]],
    mixo: [W("Mixolydisch", "Mixolydian"), "mixolydisch", [0, 2, 4, 5, 7, 9, 10]],
    grundton: [W("nur Grundton", "root only"), null, null]
  };
  const NOTEN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "H"];
  /* „D Kurd“ und die Töne der Skala ab dem Grundton, z. B. „D · E · F · G · A · B♭ · C“ */
  const tonartName = () => { const sk = SKALEN[OPT.skala] || SKALEN.kurd; return OPT.skala === "grundton" ? NOTEN[OPT.grund] + " (" + W("nur Grundton", "root only") + ")" : NOTEN[OPT.grund] + " " + String(sk[0]).replace(/\s*\(.*\)$/, ""); };
  const skalaToene = () => { const sk = SKALEN[OPT.skala] || SKALEN.kurd; return sk[2] ? W("Töne: ", "Notes: ") + sk[2].map(i => NOTEN[(OPT.grund + i) % 12]).join(" · ") : W("nur der Grundton ", "root only ") + NOTEN[OPT.grund]; };
  let OPT = { takt: "slave", kulisseImTakt: true, versatzMs: 15, tonartAn: false, grund: 2, skala: "kurd", mikro: false, mikroSpannung: true, mikroAusweichen: true, mikroEmpf: 50,
    kickDucken: false, kickKanal: 10, kickNote: 36, duckTiefe: 40, steuerKanal: 16, programmWechsel: true, umschaltCC: true, noten: true, regler: true, midiThru: true,
    thruKanalEin: 0, thruKanalAus: 0, kanalFlaeche: 1, kanalBass: 2, kanalGlocken: 3, kanalBordun: 4 };
  try { Object.assign(OPT, JSON.parse(sessionStorage.getItem("imres-zyn-opt") || "{}")); } catch (_) {}
  function optSetzen(neu, still) {
    Object.assign(OPT, neu); try { sessionStorage.setItem("imres-zyn-opt", JSON.stringify(OPT)); } catch (_) {}
    if (!still) fetch("/zyn/optionen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(neu) }).catch(() => {});
    optAnwenden();
  }
  let optWarte = 0;
  function optAnwenden() {
    const P = window.ImresPult;
    if (!P || !P.raster) { if (SEITE === "buehne" && optWarte++ < 60) setTimeout(optAnwenden, 500); }
    else {
      P.raster(OPT.kulisseImTakt && OPT.takt !== "aus");
      P.tonart(OPT.tonartAn ? { grund: OPT.grund, modus: SKALEN[OPT.skala] ? SKALEN[OPT.skala][1] : null } : null);
      if (OPT.takt !== "slave") P.taktFest(0); else if (tempoMidi) P.taktFest(tempoMidi);
    }
    mikroPruefen(); leisteZeichnen();
  }
  fetch("/zyn/optionen").then(r => r.json()).then(o => optSetzen(o, true)).catch(() => optAnwenden());
  const TAKT_NAME = { aus: W("aus", "off"), slave: W("Slave – folgt der Clock", "Slave – follows clock"), master: W("Master – gibt den Takt vor", "Master – sends clock") };
  function optionenMenue(fokusK) {
    if (gesperrt()) return;
    const an = v => v ? "✅ " + W("an", "on") : "⬜ " + W("aus", "off");
    const zeile = (k, titel, wert, unter) => '<button type="button" data-zm="o:' + k + '"><span>' + titel + ": <b>" + wert + "</b></span>" + (unter ? "<small>" + unter + "</small>" : "") + "</button>";
    const sk = SKALEN[OPT.skala] || SKALEN.kurd;
    const h = "<h3>🎚 " + W("Optionen", "Options") + '</h3><div class="reihe zyn-opt">' +
      (ZG_DA !== false ? zeile("takt", "⏱ MIDI-Takt", TAKT_NAME[OPT.takt], W("umstellen nur im 🔀 MIDI-Weg (antippen) – gilt in jedem Programm, nie per Taste", "change only in the 🔀 MIDI route (tap) – applies in every app, never by button"))
        : zeile("takt", "⏱ MIDI-Takt", TAKT_NAME[OPT.takt], W("Slave: Band und Kulisse folgen der TR-8S · Master: die Bühne gibt Clock aus · nur hier umstellbar, nie per Taste", "Slave: band and backdrop follow the clock · Master: the stage sends clock"))) +
      zeile("kulisseImTakt", "🎯 " + W("Kulisse im Takt", "Backdrop on the beat"), an(OPT.kulisseImTakt), W("Einzelgeräusche fallen auf den Schlag", "Single sounds land on the beat")) +
      zeile("versatzMs", "⌛ " + W("Versatz", "Offset"), OPT.versatzMs + " ms", W("Ausgleich, falls Band und Drum-Machine leicht auseinander liegen", "Compensates small timing gaps")) +
      zeile("tonartAn", "🎼 " + W("Tonart der Handpan", "Handpan key"), an(OPT.tonartAn) + " – " + tonartName(), W("Alle Stimmungen spielen in dieser Tonart", "Every mood plays in this key")) +
      zeile("grund", "· " + W("Grundton", "Root"), NOTEN[OPT.grund], W("von hier aus läuft die Skala", "the scale starts here")) +
      zeile("skala", "· " + W("Skala", "Scale"), NOTEN[OPT.grund] + " " + sk[0], skalaToene()) +
      zeile("erkennen", "👂 " + W("Tonart erkennen", "Detect key"), W("8 s zuhören", "listen 8 s"), W("Handpan anspielen – braucht das Mikrofon", "Play the handpan – needs the microphone")) +
      zeile("mikro", "🎤 " + W("Mikrofon-Eingang", "Microphone input"), an(OPT.mikro), W("Eingang des Zynthian hört der Band zu", "Zynthian input listens to the band")) +
      zeile("mikroSpannung", "· " + W("Spannung folgt Lautstärke", "Tension follows loudness"), an(OPT.mikroSpannung)) +
      zeile("mikroAusweichen", "· " + W("Kulisse weicht aus", "Backdrop makes room"), an(OPT.mikroAusweichen), W("leiser, solange ihr spielt", "quieter while you play")) +
      zeile("mikroEmpf", "· " + W("Empfindlichkeit", "Sensitivity"), OPT.mikroEmpf + " %") +
      zeile("kickDucken", "🥁 " + W("Pumpen auf die Bassdrum", "Duck on the kick"), an(OPT.kickDucken), W("MIDI-Note der Drum-Machine", "Drum machine MIDI note") + ": " + W("Kanal ", "channel ") + OPT.kickKanal + ", Note " + OPT.kickNote) +
      zeile("duckTiefe", "· " + W("Pump-Tiefe", "Duck depth"), OPT.duckTiefe + " %") +
      zeile("noten", "· " + W("Noten → F1–F4", "Notes → F1–F4"), an(OPT.noten)) + zeile("regler", "· " + W("CC 20–23 → Drehregler", "CC 20–23 → knobs"), an(OPT.regler)) +
      zeile("programmWechsel", "🔢 Program Change", an(OPT.programmWechsel), W("wählt Stimmung (im Abend-Set: dessen Stimmungen) bzw. Klangwelt", "picks mood / soundscape")) +
      zeile("umschaltCC", "🔀 " + W("Umschalten per CC 119", "Switch via CC 119"), an(OPT.umschaltCC), W("Wert unter 64 → zurück zum Mischpult", "value below 64 → back to the mixing desk")) +
      dinZeilen("o") + kanalZeilen("o") +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>";
    const zyklus = (k, l) => { const i = l.indexOf(OPT[k]); return l[(i + 1) % l.length]; };
    const a = { zu: menueZu };
    const neu = {
      takt: () => ({ takt: zyklus("takt", ["aus", "slave", "master"]) }), versatzMs: () => ({ versatzMs: zyklus("versatzMs", [0, 5, 10, 15, 20, 30, 40, 60, 80]) }),
      grund: () => ({ grund: (OPT.grund + 1) % 12, tonartAn: true }), skala: () => ({ skala: zyklus("skala", Object.keys(SKALEN)), tonartAn: true }),
      mikroEmpf: () => ({ mikroEmpf: zyklus("mikroEmpf", [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) }), 
      duckTiefe: () => ({ duckTiefe: zyklus("duckTiefe", [20, 30, 40, 50, 60, 70, 80]) })
    };
    ["takt", "kulisseImTakt", "versatzMs", "tonartAn", "grund", "skala", "mikro", "mikroSpannung", "mikroAusweichen", "mikroEmpf", "kickDucken", "duckTiefe", "noten", "regler", "programmWechsel", "umschaltCC"].forEach(k => {
      a["o:" + k] = () => { optSetzen(neu[k] ? neu[k]() : { [k]: !OPT[k] }); optionenMenue(k); };
    });
    if (ZG_DA !== false) a["o:takt"] = () => mwOeffnen();       /* Takt-Quelle: nur im MIDI-Weg (eine Einstellung für alle Programme) */
    a["o:erkennen"] = () => { menueZu(); tonartErkennen(); };
    a["o:din"] = () => { dinHolen(); optionenMenue("din"); };
    a["o:midiThru"] = () => { optSetzen({ midiThru: !OPT.midiThru }); optionenMenue("midiThru"); };
    kanalAktionen(a, "o", k => optionenMenue(k));
    const m = menue(h, a); menueArt = "optionen";
    if (fokusK) { const b = m.querySelector('[data-zm="o:' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }

  /* ---------- Mikrofon: hört der Band zu ---------- */
  let mik = null, mikPegel = 0, mikSpannungZuletzt = -1, mikSpannungZeit = 0;
  async function mikroPruefen() {
    const soll = !!OPT.mikro;
    if (soll && !mik) {
      mik = { laedt: true };
      try {
        const strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const AC = window.AudioContext || window.webkitAudioContext, c = new AC(), q = c.createMediaStreamSource(strom), an = c.createAnalyser();
        an.fftSize = 2048; q.connect(an);
        mik = { strom, c, an, puf: new Float32Array(an.fftSize), timer: setInterval(mikroTakt, 100) }; leisteZeichnen(); zeige("🎤 " + W("Mikrofon hört zu", "Microphone listening"));
        if (!OPT.mikro) mikroAus();
      } catch (err) { mik = null; zeige("🎤 " + W("Kein Mikrofon gefunden", "No microphone found"), null, String(err && err.name || "")); }
    } else if (!soll && mik && !mik.laedt) mikroAus();
  }
  function mikroAus() {
    if (!mik) return; clearInterval(mik.timer); try { mik.strom.getTracks().forEach(t => t.stop()); mik.c.close(); } catch (_) {}
    mik = null; mikPegel = 0; kulFaktor(1); leisteZeichnen();
  }
  const kulFaktor = f => { try { if (SEITE === "buehne" && window.ImresPult) window.ImresPult.kulFaktor(f); else if (window.ImresWelten) window.ImresWelten.faktor(f); } catch (_) {} };
  function mikroTakt() {
    if (!mik || !mik.an) return;
    mik.an.getFloatTimeDomainData(mik.puf); let s = 0; for (let i = 0; i < mik.puf.length; i++) s += mik.puf[i] * mik.puf[i];
    const db = 10 * Math.log10(s / mik.puf.length + 1e-12), lo = -62 + (100 - OPT.mikroEmpf) * .3, p = Math.max(0, Math.min(1, (db - lo) / 30));
    mikPegel += (p - mikPegel) * (p > mikPegel ? .3 : .04);
    if (OPT.mikroAusweichen) kulFaktor(1 - .65 * mikPegel);
    if (OPT.mikroSpannung && performance.now() - mikSpannungZeit > 1500) {
      const v = Math.round(mikPegel * 70 / 5) * 5;
      if (v !== mikSpannungZuletzt) {
        mikSpannungZuletzt = v; mikSpannungZeit = performance.now();
        if (SEITE === "buehne") pultRegler("data-leben", "spannung", v);
        else { const el = $('[data-regler="spannung"]'); if (el) { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); } }
      }
    }
  }
  /* Tonart der Handpan erkennen: 8 s lang Tonhöhen sammeln und mit den Skalen vergleichen */
  async function tonartErkennen(dauer) {
    let strom, c, an, sr;
    dauer = dauer || 8000;
    /* ist ein Eingang an (Handpan, Didgeridoo …), hören wir direkt dort zu – sonst übers Mikrofon */
    const P = window.ImresPult, ein = P && P.kanalAnalyse ? [0, 1].find(i => (P.kanal(i) || {}).an && P.kanalAnalyse(i, 16384)) : undefined;
    if (ein != null) { an = P.kanalAnalyse(ein, 16384); sr = P.abtastrate(); }
    else {
      try { strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch (_) { zeige("🎤 " + W("Kein Mikrofon gefunden", "No microphone found")); return; }
      const AC = window.AudioContext || window.webkitAudioContext; c = new AC(); sr = c.sampleRate;
      an = c.createAnalyser(); an.fftSize = 16384; an.smoothingTimeConstant = 0; c.createMediaStreamSource(strom).connect(an);
    }
    const puf = new Float32Array(an.frequencyBinCount), chroma = new Array(12).fill(0), bass = new Array(12).fill(0), hz = sr / an.fftSize;
    const ende = performance.now() + dauer;
    await new Promise(fertig => {
      const t = setInterval(() => {
        an.getFloatFrequencyData(puf); let max = -200; for (let i = 0; i < puf.length; i++) if (puf[i] > max) max = puf[i];
        if (max > -75) {
          const spitzen = [];
          for (let i = Math.ceil(45 / hz); i < Math.min(puf.length - 1, 1800 / hz); i++) {
            const d = puf[i]; if (d < max - 30 || d < puf[i - 1] || d < puf[i + 1]) continue; /* nur Spitzen */
            /* Spitze genauer: Parabel durch die drei Werte (in dB) */
            const nn = puf[i - 1] + puf[i + 1] - 2 * d, fein = nn < 0 ? i + (puf[i - 1] - puf[i + 1]) / (2 * nn) : i;
            spitzen.push([fein * hz, Math.pow(10, (d - max) / 20)]);
          }
          /* Obertöne (Oktave, Duodezime …) eines tieferen Tons nicht als eigene Töne zählen – sonst „hört“ man Quinten, die gar nicht gespielt werden */
          const grund = spitzen.filter(([f, a]) => !spitzen.some(([g, b]) => g < f * .9 && b >= a * .35 && [2, 3, 4, 5, 6].some(h => Math.abs(f / g - h) < h * .012)));
          grund.forEach(([f, a]) => { chroma[((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12] += a; });
          /* der tiefste deutliche Ton (bei der Handpan das „Ding“) – meist der Grundton */
          const tief = grund.filter(([, a]) => a > .25).sort((x, y) => x[0] - y[0])[0]; if (tief) bass[((Math.round(69 + 12 * Math.log2(tief[0] / 440)) % 12) + 12) % 12] += tief[1];
        }
        const rest = Math.ceil((ende - performance.now()) / 1000); zeige("👂 " + (ein != null ? W("Eingang ", "Input ") + (ein + 1) + ": " : "") + W("Ich höre zu … ", "Listening … ") + Math.max(0, rest) + " s", 1 - Math.max(0, ende - performance.now()) / dauer, W("Spiel ein paar Töne quer über die Handpan", "Play a few notes across the handpan"));
        if (performance.now() >= ende) { clearInterval(t); fertig(); }
      }, 100);
    });
    try { if (strom) strom.getTracks().forEach(x => x.stop()); if (c) c.close(); } catch (_) {}
    const summe = chroma.reduce((a, b) => a + b, 0); if (summe <= 0) { zeige("👂 " + W("Nichts gehört", "Heard nothing")); return; }
    let best = null; const cmax = Math.max(...chroma), bsum = bass.reduce((a, b) => a + b, 0) || 1;
    Object.keys(SKALEN).forEach(k => { const st = SKALEN[k][2]; if (!st) return;
      for (let g = 0; g < 12; g++) { let drin = 0, leer = 0; st.forEach(i => { const v = chroma[(g + i) % 12]; drin += v; if (v < cmax * .08) leer++; });
        /* passt alles hinein, fehlt kein Skalenton, und ist der Grundton laut und tief? */
        const wert = drin / summe - (summe - drin) / summe * 1.5 - leer * .15 + chroma[g] / summe * .6 + bass[g] / bsum * .5 - st.length * .005;
        if (!best || wert > best.wert) best = { k, g, wert }; } });
    optSetzen({ tonartAn: true, grund: best.g, skala: best.k });
    zeige("🎼 " + tonartName(), null, skalaToene());
  }

  /* Grundton vom Didgeridoo: 5 s die Drone anhören, den tiefsten deutlichen Ton finden – die Skala bleibt, alles andere folgt dem Grundton */
  let grundLaeuft = false;
  async function grundtonErkennen(dauer) {
    const P = window.ImresPult; if (grundLaeuft) return;
    const ein = P && P.kanalAnalyse ? [0, 1].filter(i => (P.kanal(i) || {}).an && P.kanalAnalyse(i, 16384)) : [];
    if (!ein.length) { zeige("🪵 " + W("Kein Eingang an", "No input on"), null, W("MENU → 🎤 Eingänge: Didgeridoo anstecken", "MENU → 🎤 Inputs: plug in the didgeridoo")); return; }
    grundLaeuft = true; dauer = dauer || 5000;
    const ans = ein.map(i => P.kanalAnalyse(i, 16384)), sr = P.abtastrate(), hz = sr / 16384, puf = new Float32Array(8192), stimmen = new Array(12).fill(0);
    let treffer = 0; const ende = performance.now() + dauer;
    await new Promise(fertig => { const t = setInterval(() => {
      ans.forEach(an => {
        an.getFloatFrequencyData(puf); let max = -200; for (let i = 0; i < puf.length; i++) if (puf[i] > max) max = puf[i];
        if (max < -72) return;
        /* tiefste Spitze zwischen 35 und 260 Hz, die höchstens 14 dB unter der lautesten liegt */
        for (let i = Math.ceil(35 / hz); i < 260 / hz; i++) {
          const d = puf[i]; if (d < max - 14 || d < puf[i - 1] || d < puf[i + 1]) continue;
          const nn = puf[i - 1] + puf[i + 1] - 2 * d, fein = nn < 0 ? i + (puf[i - 1] - puf[i + 1]) / (2 * nn) : i, f = fein * hz;
          stimmen[((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12] += Math.pow(10, (d - max) / 20); treffer++; break;
        }
      });
      zeige("🪵 " + W("Ich höre die Drone … ", "Listening to the drone … ") + Math.max(0, Math.ceil((ende - performance.now()) / 1000)) + " s", 1 - Math.max(0, ende - performance.now()) / dauer, W("einfach den Grundton halten", "just hold the drone"));
      if (performance.now() >= ende) { clearInterval(t); fertig(); }
    }, 100); });
    grundLaeuft = false;
    if (treffer < 8) { zeige("🪵 " + W("Kein tiefer Ton gehört", "No low note heard"), null, W("näher ans Mikro oder lauter spielen", "play closer to the mic or louder")); return; }
    const g = stimmen.indexOf(Math.max(...stimmen)), sicher = stimmen[g] / stimmen.reduce((x, y) => x + y, 0);
    const vorher = OPT.tonartAn ? OPT.grund : null;
    optSetzen({ tonartAn: true, grund: g });
    zeige("🪵 " + W("Grundton ", "Root ") + NOTEN[g] + (sicher < .5 ? " ?" : ""), null, (vorher === g ? W("passt schon", "already set") : W("Skala bleibt ", "scale stays ") + (SKALEN[OPT.skala] ? SKALEN[OPT.skala][0] : "")) + " · " + W("Stimmungen, Bordun und Bass folgen", "moods, drone and bass follow"));
    if (PULT) zpZeichnen(true);
  }

  /* ---------- Aufnahme (in der Brücke: alles, was aus den Ausgängen kommt) ---------- */
  let aufnahmeAn = false, aufSeit = 0, aufZiel = "", aufStick = false;
  const zeitText = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const aufZielText = z => z === "USB-Stick" ? "💾 " + W("auf den USB-Stick", "to the USB stick") : "🗂 " + W("in den Zynthian (capture)", "into the Zynthian (capture)");
  function aufnahmeStand(j) { if (!j) return; const war = aufnahmeAn; aufnahmeAn = !!j.an; if (j.ziel) aufZiel = j.ziel; if ("stick" in j) aufStick = !!j.stick;
    if (aufnahmeAn && (!war || !aufSeit)) aufSeit = Date.now() - (+j.dauer || 0) * 1000; if (!aufnahmeAn) aufSeit = 0; }
  /* ---------- Einzelspuren: Busse der Bühne abgreifen und als PCM an die Brücke ---------- */
  let spurenWahl = lies("imres-zp-spuren", "0") === "1";
  const SPUR = { an: false, liste: [], uhr: null, stumm: null };
  async function spurenStart() {
    if (SPUR.an || SPUR.startet) return;
    SPUR.startet = true;
    try { await spurenStartJetzt(); } finally { SPUR.startet = false; }
  }
  async function spurenStartJetzt() {
    const P = window.ImresPult, k = P && P.spurKnoten && P.spurKnoten();
    if (!k || !k.ctx || !k.ctx.audioWorklet) { zeige("⚠ " + W("Einzelspuren gehen hier nicht – nur Gesamt", "Separate tracks unavailable – full mix only")); return; }
    const ctx = k.ctx;
    if (spurenStart.ctx !== ctx) {
      const code = "class S extends AudioWorkletProcessor{constructor(){super();this.l=[];this.r=[];this.n=0}process(i){const x=i[0];let a,b;if(x&&x.length){a=x[0];b=x[1]||x[0]}else{a=b=new Float32Array(128)}this.l.push(a.slice());this.r.push(b.slice());this.n+=a.length;if(this.n>=8192){this.port.postMessage([this.l,this.r]);this.l=[];this.r=[];this.n=0}return true}}registerProcessor('imres-spur',S)";
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
      spurenStart.ctx = ctx;
    }
    SPUR.stumm = ctx.createGain(); SPUR.stumm.gain.value = 0; SPUR.stumm.connect(ctx.destination);
    SPUR.liste = ["Band", "Kulisse", "Live", "Effekte"].filter(n => k[n]).map(name => {
      const node = new AudioWorkletNode(ctx, "imres-spur", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: "explicit" });
      const sp = { name, node, quelle: k[name], puffer: [], kette: Promise.resolve(), sr: ctx.sampleRate };
      node.port.onmessage = ev => sp.puffer.push(ev.data);
      k[name].connect(node); node.connect(SPUR.stumm);
      return sp;
    });
    SPUR.an = true;
    SPUR.uhr = setInterval(() => SPUR.liste.forEach(spurSchicken), 1000);
  }
  function spurSchicken(sp) {
    if (!sp.puffer.length) return sp.kette;
    /* Stau (seit 1.26): nimmt die Brücke die Spur-Pakete nicht ab (Stick langsam, Brücke weg), wuchs die Kette ohne Grenze
       (1,5 MB je Sekunde für vier Spuren) – jetzt höchstens 8 Pakete je Spur unterwegs, der Rest dieser Sekunde entfällt */
    if ((sp.offen || 0) >= 8) { sp.puffer = []; if (!sp.stauGemeldet) { sp.stauGemeldet = true; hgMerken("info", 0, "Einzelspur " + sp.name + ": Brücke nimmt nichts ab – Lücke in der Spur"); } return sp.kette; }
    sp.offen = (sp.offen || 0) + 1;
    const teile = sp.puffer; sp.puffer = [];
    let n = 0; teile.forEach(([l]) => l.forEach(b => n += b.length));
    const pcm = new Int16Array(n * 2); let o = 0;
    teile.forEach(([l, r]) => l.forEach((bl, bi) => { const br = r[bi]; for (let q = 0; q < bl.length; q++) { const a = Math.max(-1, Math.min(1, bl[q])), b = Math.max(-1, Math.min(1, br[q])); pcm[o++] = a < 0 ? a * 32768 : a * 32767; pcm[o++] = b < 0 ? b * 32768 : b * 32767; } }));
    sp.kette = sp.kette.then(() => fetch("/zyn/spur?spur=" + sp.name + "&sr=" + Math.round(sp.sr) + "&ch=2", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: pcm.buffer })).catch(() => {}).then(() => { sp.offen = Math.max(0, (sp.offen || 1) - 1); });
    return sp.kette;
  }
  async function spurenStopp(senden) {
    if (!SPUR.an) return;
    SPUR.an = false; clearInterval(SPUR.uhr);
    SPUR.liste.forEach(sp => { try { sp.quelle.disconnect(sp.node); } catch (_) {} try { sp.node.disconnect(); } catch (_) {} });
    try { SPUR.stumm.disconnect(); } catch (_) {}
    if (senden) await Promise.all(SPUR.liste.map(spurSchicken));
    SPUR.liste = [];
  }
  async function aufnahme() {
    if (aufnahmeAn && SPUR.an) await spurenStopp(true);
    fetch("/zyn/aufnahme", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ an: !aufnahmeAn, spuren: spurenWahl }) }).then(r => r.json()).then(j => {
      const war = aufnahmeAn; aufnahmeStand(j); if (aufnahmeAn && !war) aufSeit = Date.now();
      if (aufnahmeAn && !war && j.spuren) spurenStart().catch(() => zeige("⚠ " + W("Einzelspuren gehen nicht – nur Gesamt", "Separate tracks failed – full mix only")));
      leisteZeichnen(); ledsMelden(); if (PULT) zpZeichnen(true);
      if (j.fehler) { zeige("⚠ " + j.fehler); return; }
      if (aufnahmeAn) zeige("⏺ " + W("Aufnahme läuft", "Recording"), null, aufZielText(aufZiel));
      else zeige("⏹ " + W("Gespeichert", "Saved") + (j.dauer ? " · " + zeitText(j.dauer) : ""), null, (j.ziel === "USB-Stick" ? "💾 USB-Stick · " + W("kann gleich raus", "safe to unplug") + " · " : "🗂 capture · ") + (j.spuren && j.ordner ? j.ordner.split("/").pop() + "/ · " + (j.spuren + 1) + W(" Spuren", " tracks") : (j.datei ? j.datei.split("/").pop() : "")));
    }).catch(() => zeige("⚠ " + W("Aufnahme geht nicht", "Recording failed")));
  }
  const aufnahmeHolen = () => fetch("/zyn/aufnahme").then(r => r.json()).then(j => { aufnahmeStand(j); leisteZeichnen(); }).catch(() => {});

  /* ---------- MIDI-Master: Tempo und Schlag an die Brücke ---------- */
  let masterLief = false, masterZeit = 0;
  setInterval(() => {
    if (OPT.takt !== "master" || SEITE !== "buehne" || !window.ImresPult || !window.ImresPult.takt) { masterLief = false; return; }
    const t = window.ImresPult.takt(), jetzt = performance.now();
    if (t.laeuft && t.bisSchlag == null) return; /* gerade Überleitung: kein Abgleich */
    if (t.laeuft === masterLief && jetzt - masterZeit < 1000) return;
    masterLief = t.laeuft; masterZeit = jetzt;
    fetch("/zyn/takt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t) }).catch(() => {});
  }, 50);

  /* ---------- Tasten ---------- */
  function musikSpielen() { const p = $$(".lw-play", $("#lautenwerk")).find(sichtbar) || $(".lw-play"); if (p) klick(p); }
  function allesStopp() {
    if (SEITE === "welten") { klick($("#aus-alles")); zeige("✕ " + W("Alles aus", "Everything off")); return; }
    const z = pz();
    if (z && z.laeuft) musikSpielen();
    if (z && z.kulLaeuft) pultKlick("data-aktion", "kulumschalt");
    zeige("■ " + W("Alles angehalten", "Everything stopped"));
  }
  function taste(name, art) {
    if (EH && !["REC", "STOP", "ALT"].includes(name)) { ehTaste(name, art); ledsMelden(); return; }
    if (MSATZ && !["REC", "STOP", "ALT"].includes(name)) { msTaste(name, art); return; }
    if (name === "SEL" && SPR && SPR.vorschlaege.length && !$(".zyn-menue")) { if (art === "kurz") sprVorschlagNehmen(SPR.vorschlaege.length - 1); return; }
    if (PULT && name !== "ALT") {
      if (zpWeck === name) { if (art === "los") zpWeck = null; return; }   /* die Taste, die geweckt hat, bewirkt sonst nichts */
      if (zpAktiv()) { if (art === "druck") zpWeck = name; return; }
    }
    if (name === "ERKENNEN") { tonartErkennen(); return; }
    if (zgTaste(name, art)) { ledsMelden(); return; }
    if (name === "ALT") { if (art === "druck") alt = true; else if (art === "los") alt = false; leisteZeichnen(); ledsMelden(); if (PULT && typeof panelAktiv === "function" && panelAktiv()) zpZeichnen(true); return; }
    const m = $(".zyn-menue");
    /* Drücken/Loslassen („solange gedrückt“, Regler gedrückt drehen): im Menü auch für alles, was durchgereicht wird */
    if (art === "druck" || art === "los") { if (PULT && (!m || art === "los" || menueDurchreichen(name))) zpDruckLos(name, art, !!m); return; }
    const lang = art === "lang";
    if (m) {
      /* dem Menü gehören nur Pfeile, SEL, BACK, MENU und Regler 1 – alles andere wirkt wie auf der Seite darunter */
      if (name === "BACK" || (name === "MENU" && !lang)) { menueZu(); return; }
      if ((name === "LEFT" || name === "RIGHT") && menueArt === "beleg" && fokus && fokus.dataset && /^b:/.test(fokus.dataset.zm || "")) { belegZyklus(fokus.dataset.zm.slice(2), name === "LEFT" ? -1 : 1); return; }
      if ((name === "LEFT" || name === "RIGHT") && menueStufe(name === "LEFT" ? -1 : 1)) { return; }
      if ((name === "LEFT" || name === "RIGHT") && (menueArt === "audio" || menueArt === "eingang") && fokus && fokus.dataset && audioAktionen && audioAktionen[fokus.dataset.zm + ":stufe"]) { audioAktionen[fokus.dataset.zm + ":stufe"](name === "LEFT" ? -1 : 1); return; }
      if (["UP", "DOWN", "LEFT", "RIGHT"].includes(name)) { bewegen(name); return; }
      if (name === "SEL" || name === "DREH1") { auswaehlen(); return; }
      if (name !== "MENU") { if (!menueDurchreichen(name)) return; if (!durchEcho(name)) return; }   /* Fenster-/Seiten-Tasten tun im Menü nichts */
    } else if ((MW.offen || CKS.offen) && fensterTaste(name)) return;   /* MIDI-Weg / Bühnen-Check: auch dort wechselt keine Taste das Fenster */
    if (PULT && zpTaste(name, lang)) { ledsMelden(); return; }
    /* REC = Aufnahme (nur 5 s halten, siehe zgTaste) · ALT + REC = Stille · ALT + TEMPO schaltet die Takt-Quelle NIE (nur im MIDI-Weg) */
    if (alt && name === "MENU") { optionenMenue(); return; }
    if (alt && name === "PAD" && SEITE === "buehne") { pultKlick("data-aktion", "sprechen"); zeige("🎙 " + W("Sprich jetzt …", "Speak now …")); return; }
    switch (name) {
      case "MENU": modusMenue(); return;      /* System-Menü: BACK 3 s (wie in jeder App) */
      case "MIXER": bankWechsel(); return; /* zwei Bänke: vor = zurück */
      case "UP": case "DOWN": case "LEFT": case "RIGHT": bewegen(name); return;
      case "SEL": auswaehlen(); return;
      case "BACK": if (lang) systemMenue(); else zurueck(); return;
    }
    if (SEITE === "welten") {
      if (/^F[1-4]$/.test(name)) { waehle(alt ? "einschlag" : "welt", +name[1] - 1); return; }
      if (name === "PLAY") { klick($("#spielen")); return; }
      if (name === "STOP") { allesStopp(); return; }
      if (name === "ZS3") { weiter("welt", alt ? -1 : 1); return; }
      if (name === "CTRL") { weiter("welt", -1); return; }
      if (name === "PAD") { const l = sichtbare("[data-ger]").concat(sichtbare("[data-moment]")); const el = l[Math.floor(Math.random() * l.length)] || $$("[data-ger]")[0]; if (el) { klick(el); zeige("🎭 " + kurzName(el)); } return; }
      if (name === "REC") { if (!alt) return; const l = $$("[data-szene]"); const el = l[Math.floor(Math.random() * l.length)]; if (el) { klick(el); zeige("⏳ " + kurzName(el)); } return; }   /* ALT + REC: zufällige Szene */
      if (name === "TEMPO") { const b = $$('#modus button, [data-modus], .modus button').find(x => !x.classList.contains("an")); if (b) { klick(b); zeige(kurzName(b)); } return; }
      return;
    }
    /* Bühne */
    if (/^F[1-4]$/.test(name)) {
      const i = +name[1] - 1;
      if (modus === "klang") { alt ? waehle("moment", i) : waehle("kulisse", i); return; }
      if (modus === "musik") { waehle("stimmung", alt ? i + 4 : i); return; }
      alt ? waehle("kulisse", i) : waehle("stimmung", i); return;
    }
    switch (name) {
      case "PLAY": if (modus === "klang") { pultKlick("data-aktion", "kulumschalt"); zeige("🌲 " + W("Kulisse", "Backdrop")); } else { musikSpielen(); } return;
      case "STOP": allesStopp(); return;
      case "PAD": pultKlick("data-aktion", "passiert"); zeige("⚡ " + W("Etwas passiert", "Something happens")); return;
      case "REC": if (alt) { pultKlick("data-aktion", "stille"); zeige("🤫 " + W("Stille", "Silence")); } return;   /* ALT + REC: Stille */
      case "TEMPO": if (modus === "klang") { weiter("kulisse", 1); return; } pultKlick("data-aktion", "neubesetzen"); zeige("🎲 " + W("Neu besetzen – beim nächsten Teil", "Re-cast – at the next part")); return;
      case "ZS3": if (modus === "klang") { weiter("kulisse", alt ? -1 : 1); return; } weiter("stimmung", alt ? -1 : 1); return;
      case "CTRL": if (modus === "musik") { weiter("stimmung", -1); return; } weiter("kulisse", alt ? -1 : 1); return;
    }
    const dm = /^DREH([1-4])$/.exec(name);
    if (dm) reglerDruck(+dm[1] - 1, lang);
  }
  const merkStumm = {};
  function reglerDruck(i, lang) {
    const r = REGLER()[i]; if (!r) return;
    if (i === 0) { const v = r.lies(); if (v > r.lo) { merkStumm[bank + "-" + i] = v; r.setz(r.lo); } else r.setz(merkStumm[bank + "-" + i] != null ? merkStumm[bank + "-" + i] : Math.round((r.lo + r.hi) * .7)); stellRegler(r, 0); return; }
    if (i === 1 && !lang) { if (SEITE === "buehne" && bank === 0) { pultKlick("data-aktion", "kulumschalt"); zeige("🌲 " + W("Kulisse an / aus", "Backdrop on / off")); return; } }
    const mitte = Math.round(((r.lo + r.hi) / 2) / r.schritt) * r.schritt; r.setz(i === 3 && bank === 0 && SEITE === "buehne" ? r.lo : mitte); stellRegler(r, 0);
  }
  function dreh(nr, d) {
    if (PULT && zpAktiv()) return;
    if (recHalt && recHalt.laeuft) recHaltAbbruch();
    if (MW.offen && mwDreh(nr, d)) return;
    /* nach dem Aufwecken per Drehregler: das restliche Weiterdrehen derselben Bewegung schlucken, bis kurz Pause ist */
    if (PULT && performance.now() < zpWachBis) { zpWachBis = performance.now() + 300; return; }
    const m = $(".zyn-menue");
    if (PULT && !m) tourMelde("dreh" + nr);
    /* Schieberegler, der mit SEL angewählt wurde: im Menü stellt ihn Regler 1, auf der Webseite Regler 4 */
    if (fokusRegler && document.contains(fokusRegler) && (m ? nr === MENUE_REGLER && m.contains(fokusRegler) : nr === 3)) {
      const el = fokusRegler, st = +(el.step || 1) || 1, lo = +el.min || 0, hi = +(el.max || 100);
      el.value = String(Math.max(lo, Math.min(hi, +el.value + d * st))); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
      zeige(kurzName(el.closest("label") || el) + " · " + el.value, proz(+el.value, lo, hi)); return;
    }
    /* Menü: nur Regler 1 blättert – Regler 2–4 wirken wie auf der Seite darunter (Werte im Menü: ◀ ▶) */
    if (m && nr === MENUE_REGLER) { bewegen(d > 0 ? "DOWN" : "UP"); return; }
    if (PULT) { zpDreh(nr, d); if (m) drehEcho(nr); return; }
    const r = REGLER()[nr]; if (r) stellRegler(r, d);
    if (m) drehEcho(nr);
  }

  /* ---------- MIDI ---------- */
  const steuerOk = e => !OPT.steuerKanal || e.kanal === OPT.steuerKanal;
  function midi(e) {
    const P = window.ImresPult, slave = OPT.takt === "slave";
    if (e.art === "tempo") {
      tempoMidi = e.bpm; leisteZeichnen();
      if (slave && SEITE === "buehne" && P && P.taktFest) { const z = pz(); if (z && Math.abs(Math.round(e.bpm) - z.tempo) >= 1) P.taktFest(e.bpm); else if (z) P.taktFest(z.tempo); }
      return;
    }
    if (e.art === "puls") { midiPulsZeit = performance.now(); if (e.bpm) midiPulsBpm = e.bpm; if (slave && SEITE === "buehne" && P && P.puls) P.puls(performance.now(), e.n, e.bpm || tempoMidi, OPT.versatzMs); return; }
    if (e.art === "start" || e.art === "weiter") {
      if (!slave) return;
      const z = pz(); if (SEITE === "buehne" && z && !z.laeuft && modus !== "klang") musikSpielen();
      else if (SEITE === "welten" && window.ImresWelten && !window.ImresWelten.laeuft) { const s = $("#spielen"); if (s) klick(s); }
      return;
    }
    if (e.art === "stop") { if (!slave) return; const z = pz(); if (SEITE === "buehne" && z && z.laeuft) musikSpielen(); return; }
    if (e.art === "note") {
      if ((NEO.an || NEO.lernen) && neoKanalPasst(e) && !(OPT.noten && steuerOk(e) && OPT.steuerKanal && e.note >= 36 && e.note <= 43)) { neoNote(e); return; }
      if (OPT.kickDucken && e.kanal === OPT.kickKanal && e.note === OPT.kickNote) {
        const t = (OPT.duckTiefe || 40) / 100 * Math.min(1, .5 + e.wert / 254);
        try { if (SEITE === "buehne" && P) P.ducken(t); else if (window.ImresWelten) window.ImresWelten.ducken(t); } catch (_) {}
        if (OPT.steuerKanal === OPT.kickKanal || !OPT.steuerKanal) return;
      }
      if (OPT.noten && steuerOk(e) && e.note >= 36 && e.note <= 43) { const altWar = alt; alt = e.note >= 40; taste("F" + (((e.note - 36) % 4) + 1), "kurz"); alt = altWar; }
      return;
    }
    if (e.art === "cc") {
      if (OPT.regler && steuerOk(e) && e.cc >= 20 && e.cc <= 23) { const r = REGLER()[e.cc - 20]; if (r && r.schritt) { const v = r.lo + Math.round((e.wert / 127) * (r.hi - r.lo) / r.schritt) * r.schritt; r.setz(v); stellRegler(r, 0); } }
      return;
    }
    if (e.art === "programm" && OPT.programmWechsel) {
      if (SEITE === "buehne") { const z = pz() || {}, l = z.setStimmungen || z.stimmungen || []; const k = l[e.programm % Math.max(1, l.length)]; if (k) { stimmungWaehlen(k); zeige("🎵 " + stimmName(k), null, "Program " + (e.programm + 1)); } }
      else { const l = $$("[data-welt]"); const el = l[e.programm % Math.max(1, l.length)]; if (el) { klick(el); zeige("🌿 " + kurzName(el)); } }
    }
  }

  /* ---------- LEDs ---------- */
  let ledMerk = "";
  const LED_STUFEN = [.15, .3, .5, .75, 1];
  const leistung = () => lies("imres-lw-spar", "0") === "1" ? "spar" : lies("imres-lw-leicht", "0") === "1" ? "leicht" : lies("imres-lw-mittel", "0") === "1" ? "mittel" : "voll";
  const LEISTUNG_NAME = { voll: W("voll (beste Klangqualität)", "full (best sound)"), mittel: W("mittel (voller Klang, 32 kHz – gut die Hälfte der Last)", "medium (full sound, 32 kHz)"), leicht: W("leicht (ein Hall, 32 kHz)", "light (one reverb, 32 kHz)"), spar: W("sparsam (24 kHz, weniger Ebenen)", "saver (24 kHz, fewer layers)") };
  const ledHell = () => { const v = +lies("imres-zp-hell", "1"); return LED_STUFEN.includes(v) ? v : 1; };
  const dimmHex = (h, fk) => { const n = parseInt(String(h).slice(1, 7), 16) || 0, c = x => Math.round(x * fk).toString(16).padStart(2, "0"); return "#" + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255); };
  function ledsMelden() {
    if (PULT && zpRuhe) { /* Ruhebild: nur die Flammen-Balken, schnell */
      const f = {}; zpLeds(f); const hl = ledHell(); if (hl < .999) Object.keys(f).forEach(k => { f[k] = dimmHex(f[k], hl); });
      const s = JSON.stringify(f); if (s === ledMerk) return; ledMerk = s;
      fetch("/zyn/leds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farben: f }) }).catch(() => {}); return;
    }
    const f = {}, aus = "#000000", schwach = "#2a1a06", gold = "#c88a20", hell = "#ffcf50";
    ["MENU", "MIXER", "CTRL", "ZS3", "ALT", "TEMPO", "PAD", "F1", "F2", "F3", "F4", "REC", "STOP", "PLAY", "BACK", "SEL", "UP", "DOWN", "LEFT", "RIGHT"].forEach(n => { f[n] = aus; });
    f.MENU = MODI[modus].farbe; f.MIXER = bank ? "#f0dca0" : "#c88a20"; f.ALT = alt ? "#c040c0" : "#301030";
    ["UP", "DOWN", "LEFT", "RIGHT", "SEL", "BACK"].forEach(n => { f[n] = "#303030"; });
    const z = pz(), menueOffen = !!$(".zyn-menue");
    /* Menü offen: zuerst leuchtet alles wie auf der Seite darunter (die Hotkeys wirken dort weiter), danach bekommen die Menü-Tasten ihr Licht */
    if (PULT) { /* Pult: zpLeds setzt alles */ }
    else if (SEITE === "welten") {
      const l = $$("[data-welt]"); ["F1", "F2", "F3", "F4"].forEach((n, i) => { const el = alt ? $$("[data-aus]")[i] : l[i]; f[n] = el ? (el.classList.contains("an") ? hell : alt ? "#6a2a10" : schwach) : aus; });
      const spielt = !!$(".welt.an"); f.PLAY = spielt ? "#30d050" : "#0c3010"; f.STOP = "#501010"; f.PAD = "#603010"; f.REC = "#504030"; f.ZS3 = schwach; f.CTRL = schwach; f.TEMPO = "#403010";
    } else {
      ["F1", "F2", "F3", "F4"].forEach((n, i) => {
        let k, an = false;
        if (modus === "klang" || (alt && modus === "buehne")) { k = modus === "klang" && alt ? null : platz("kulisse", i); an = !!(k && z && (z.kulisse === k || (k === "wald" && z.kulisse === "waldnacht"))); f[n] = k ? (an ? "#30ff70" : "#0a3014") : (modus === "klang" && alt ? "#402010" : aus); }
        else { k = platz("stimmung", modus === "musik" && alt ? i + 4 : i); an = !!(k && z && z.stimmung === k); f[n] = k ? (an ? hell : schwach) : aus; }
      });
      f.PLAY = z && (modus === "klang" ? z.kulLaeuft : z.laeuft) ? "#30d050" : "#0c3010"; f.STOP = "#501010"; f.PAD = "#c06010"; f.REC = "#504030"; f.TEMPO = z && z.neuBesetzen ? hell : gold; f.ZS3 = gold; f.CTRL = "#106030";
    }
    if (PULT) zpLeds(f);
    if (menueOffen) menueLeds(f);
    zgLeds(f);
    if (!(PULT && zpRuhe)) recLed(f);
    if (EH || MSATZ) ehLeds(f);
    /* nichts bleibt ganz dunkel (außer leeren Kacheln im Pult und den Balken im Ruhebild): warme Glut */
    if (!PULT) Object.keys(f).forEach(k => { if (f[k] === "#000000") f[k] = "#1a0c03"; });
    const hl = ledHell(); if (hl < .999) Object.keys(f).forEach(k => { f[k] = dimmHex(f[k], hl); });
    const s = JSON.stringify(f); if (s === ledMerk) return; ledMerk = s;
    fetch("/zyn/leds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farben: f }) }).catch(() => {});
  }
  /* Licht im Menü: Pfeile gold, SEL warmweiß, BACK kupfer, MENU gold – Kacheln, PLAY, STOP, TEMPO, REC, MIXER, ALT behalten das Licht der Seite;
     Tasten, die im Menü nichts tun (Fenster-/Seitenwechsel), glimmen nur wie Glut */
  function menueLeds(f) {
    ["UP", "DOWN", "LEFT", "RIGHT"].forEach(n => { f[n] = "#c88a20"; });
    if (menueArt === "beleg") { f.LEFT = f.RIGHT = "#ffc830"; }
    f.SEL = "#fff0c0"; f.BACK = "#ff5a18"; f.MENU = "#c88a20";
    fensterLeds(f);
  }
  function fensterLeds(f) { ["PLAY", "STOP", "PAD", "REC", "TEMPO", "ZS3", "CTRL"].forEach(n => { if (fensterTaste(n)) f[n] = "#1e0f04"; }); }
  let ledRunde = 0;
  setInterval(() => { try { if (++ledRunde % 15 === 0) ledMerk = "";   /* alle ~10 s alles neu senden: Brücke oder Tasten-Helfer können neu gestartet sein (seit 1.26) */
    ledsMelden(); } catch (_) {} }, 700);
  /* was gerade läuft – für die Fernbedienung am Handy (mit allen Reglern, Kacheln und Tasten) */
  function fernBericht() {
    const f = {};
    const nimm = (k, fn) => { try { f[k] = fn(); } catch (_) {} };
    const z = pz() || {};
    nimm("tempo", () => Math.round(z.tempoJetzt || z.tempo || 0) || null);
    nimm("laeuft", () => SEITE === "welten" ? !!$(".welt.an") : !!z.laeuft);
    nimm("hg", () => !!z.kulLaeuft);
    nimm("auto", () => ({ id: autoModus, name: AUTO_NAME[autoModus] }));
    nimm("set", () => ({ n: SET.length, i: setIndex }));
    nimm("mix", () => [...new Set(MIX_LISTE.concat(["boost"]))].filter(k => ZP_PARAM[k] && ZP_PARAM[k].schritt).map(k => { const d = ZP_PARAM[k], v = d.lies();
      return { k, name: d.name, lo: d.lo, hi: d.hi, schritt: d.schritt, v, text: d.text ? d.text(v) : d.wort ? d.wort(v) : Math.round(proz(v, d.lo, d.hi) * 100) + " %" }; }));
    if (PULT) {
      nimm("seiten", () => ZP_SEITEN.map(x => ({ id: x.id, sym: x.sym, name: x.name })));
      nimm("seite", () => zpSeite);
      nimm("blatt", () => ({ i: zpBlatt[zpSeite] || 0, n: zpListe.length }));
      nimm("kacheln", () => { const d = zpDef(zpSeite); return zpBlattJetzt().slice(0, 8).map(it => it ? { name: String(it.name || ""), sym: String(it.sym || d.sym || ""), an: !!it.an, vor: !!it.vor } : null); });
      nimm("regler", () => zpRegler().map(r => { const w = zpWert(r); return { name: r.name, text: w.text, anteil: Math.round(w.anteil * 100) / 100 }; }));
      nimm("tasten", () => { const o = {}; ["PLAY", "STOP", "PAD", "REC", "TEMPO", "ZS3", "CTRL"].forEach(k => { [k, "ALT+" + k].forEach(kk => { const id = ZB.tasten[kk]; o[kk] = id && id !== "nichts" ? { id, name: (ZP_AKT[id] || ZP_AKT.nichts)[0] } : null; }); }); return o; });
    }
    return f;
  }
  function fernMelden() {
    const z = pz(); let text = "";
    if (SEITE === "welten") { const a = $(".welt.an"); text = a ? "🌿 " + kurzName(a) : W("still", "silent"); }
    else if (z) text = (z.laeuft ? "🎵 " + stimmName(z.stimmung) : "🎵 –") + " · " + (z.kulLaeuft ? "🌲 " + kulName(z.kulisse) : "🌲 –");
    let fern = null; try { fern = fernBericht(); } catch (_) {}
    /* nur schicken, wenn sich etwas geändert hat (sonst alle 10 s ein Lebenszeichen) */
    if (!WIEDER.gefragt) return;      /* erst fragen, ob nach einem Browser-Absturz weitergespielt wird – dann melden */
    const body = JSON.stringify({ seite: SEITE, modus, text, fern, gefragt: true }), j = Date.now();
    if (body === fernLetzt && j - fernLetztT < 10000) return; fernLetzt = body; fernLetztT = j;
    fetch("/zyn/zustand", { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {});
  }
  let fernLetzt = "", fernLetztT = 0;
  /* Wiederanlauf (seit 1.26): Stürzt Chromium beim Spielen ab, startet er neu – und blieb bisher stumm, bis jemand eine
     Taste drückte. Die Brücke weiß, ob gerade Musik/Kulisse lief (nur dieselbe Bühnen-Sitzung, nur kurz danach): dann hier
     von selbst weiterspielen, sobald die Seite bereit ist. Stimmung, Ort und Klangwelt merkt sich die Seite ohnehin. */
  const WIEDER = { gefragt: false, tat: null };
  function wiederSpielen(j, versuch) {
    versuch = versuch || 0;
    const bereit = SEITE === "welten" ? !!(window.ImresWelten && $("#spielen")) : !!(window.ImresPult && pz() && $(".lw-play"));
    if (!bereit) { if (versuch < 60) setTimeout(() => wiederSpielen(j, versuch + 1), 500); return; }
    try {
      if (SEITE === "welten") { if (!window.ImresWelten.laeuft) klick($("#spielen")); }
      else { const z = pz(); if (j.laeuft && !z.laeuft) musikSpielen(); if (j.hg && !z.kulLaeuft) pultKlick("data-aktion", "kulumschalt"); }
      WIEDER.tat = { laeuft: !!j.laeuft, hg: !!j.hg };
      setTimeout(() => { fernLetzt = ""; fernMelden(); }, 200);     /* der Brücke gleich sagen, dass es wieder läuft */
      zeige("↻ " + W("Browser neu gestartet – es spielt weiter", "Browser restarted – playing on"), null, W("STOP hält an", "STOP halts"));
    } catch (err) { fehlerMerken("Wiederanlauf", err); }
  }
  fetch("/zyn/wiederanlauf?seite=" + SEITE, { cache: "no-store" }).then(r => r.json()).then(j => { WIEDER.gefragt = true; if (j && j.weiter) setTimeout(() => wiederSpielen(j), 1200); })
    .catch(() => { WIEDER.gefragt = true; });
  setTimeout(() => { WIEDER.gefragt = true; }, 5000);
  /* Bild-Wächter (seit 1.19): Kommt requestAnimationFrame nicht mehr, obwohl diese Uhr hier weiterläuft, zeichnet der
     Grafik-Teil von Chromium nicht mehr – das Bild steht, Musik und Tasten laufen weiter. Dann der Brücke melden: sie
     startet nur den Grafik-Teil neu (die Musik läuft weiter). */
  let bildWarte = 0, bildGemeldet = 0;            /* je Sekunde EIN Bild anfragen (keine Dauerschleife – kostet sonst Bilder/s) */
  setInterval(() => {
    const jetzt = performance.now();
    if (document.visibilityState !== "visible") { bildWarte = 0; return; }
    if (!bildWarte) { bildWarte = jetzt; requestAnimationFrame(() => { bildWarte = 0; }); return; }
    const steht = (jetzt - bildWarte) / 1000;
    if (steht > 5 && jetzt - bildGemeldet > 20000) {
      bildGemeldet = jetzt;
      fetch("/zyn/bild-steht", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: Math.round(steht) }) }).catch(() => {});
    }
  }, 1000);
  setInterval(fernMelden, 1500);
  /* Befehle der Fernbedienung */
  function fernBefehl(e) {
    if (e.typ === "wert") { const d = ZP_PARAM[e.k]; if (!d || !d.schritt) return; d.setz(rasten(+e.v, d)); }
    else if (e.typ === "aktion") {
      const id = e.id;
      if (HALTEN[id]) { if (SEITE === "buehne") zpHalten(id, e.art !== "los"); }
      else if (id === "stimmung_vor" || id === "stimmung_zurueck") weiter("stimmung", id === "stimmung_vor" ? 1 : -1);
      else if (id === "ort_vor" || id === "ort_zurueck") weiter("kulisse", id === "ort_vor" ? 1 : -1);
      else zpAktion(id);
    }
    else if (e.typ === "kachel") { if (PULT) zpAusloesen(+e.i); }
    else if (e.typ === "blatt") { if (PULT) zpBlaettern(+e.i); }
    else if (e.typ === "seite") { if (PULT) zpSeiteSetzen(e.id); }
    try { zpZeichnen(true); ledsMelden(); } catch (_) {}
    setTimeout(fernMelden, 250);
  }

  /* Eigene Hotkeys (Kombinationen aus bis zu 3 Tasten, Tasten + Regler): imres-tasten.py erkennt sie mit kombis.py
     und schickt {typ:"kombi", id, an} bzw. {typ:"kombi-dreh", id:"d:<Regler>", d}. Liste: tasten-aktionen.json */
  function kombiAktion(id, an) {
    if (!id) return;
    if (id === "aufnahme") { if (an) recHaltStart(); else recHaltAbbruch(); return; }   /* auch als eigener Hotkey: 5 s halten */
    if (!HALTEN[id] && !an) return;
    fernBefehl({ typ: "aktion", id: id, art: an ? "druck" : "los" });
  }
  function kombiDreh(id, schritte) {
    const k = String(id || "").replace(/^d:/, ""), d = ZP_PARAM[k];
    if (!d || !d.schritt || !schritte) return;
    const v = rasten(d.lies() + schritte * d.schritt, d);
    d.setz(v);
    zeige((d.name || k) + ": " + (d.text ? d.text(v) : d.wort ? d.wort(v) : Math.round(proz(v, d.lo, d.hi) * 100) + " %"));
    try { if (PULT) zpZeichnen(true); } catch (_) {}
  }

  /* =====================================================================
     Imres-Pult: eigene Oberfläche für 800 × 480 – nichts scrollt, alles liegt auf Tasten und Reglern.
     Seiten: 🎵 Stimmung · 🌲 Ort · ⚡ Momente · 🌿 Klangwelt. Je Seite 8 Kacheln (F1–F4, ALT + F1–F4),
     rechts die vier Drehregler mit ihrer aktuellen Belegung. Alte Ansicht: Menü → „Alte Ansicht“.
     ===================================================================== */
  const PULT = lies("imres-zyn-pult", "1") !== "0";
  /* Jeder Modus hat seine eigenen Seiten: Bühnen-Pult und Klangwelten sind getrennt (Wechsel nur über MENU → Modus) */
  const ZP_SEITEN = SEITE === "welten" ? [
    { id: "welt", sym: "🌿", name: W("Klangwelten", "Soundscapes"), seite: "welten", farbe: "#e8a49a", led: "#ff9a80" },
    { id: "szenen", sym: "⏳", name: W("Szenen", "Scenes"), seite: "welten", farbe: "#d8c088", led: "#ffe0a0" },
    { id: "raum", sym: "🧭", name: W("Raum", "Space"), seite: "welten", farbe: "#c8a0e0", led: "#e0c0ff" },
    { id: "geraeusche", sym: "🎭", name: W("Geräusche", "Sounds"), seite: "welten", farbe: "#e0703a", led: "#ff6a10" },
    { id: "einschlaege", sym: "💥", name: W("Einschläge", "Impacts"), seite: "welten", farbe: "#e04060", led: "#ff2a5a" }
  ] : [
    { id: "stimmung", sym: "🎵", name: W("Stimmung", "Mood"), seite: "buehne", farbe: "#e0a046", led: "#ffcf50" },
    { id: "ort", sym: "🌲", name: W("Ort", "Place"), seite: "buehne", farbe: "#3fbf6a", led: "#30ff70" },
    { id: "momente", sym: "⚡", name: W("Momente", "Moments"), seite: "buehne", farbe: "#e0703a", led: "#ff6a10" },
    { id: "set", sym: "🎬", name: "Set", seite: "buehne", farbe: "#d8c088", led: "#ffe0a0" },
    { id: "beats", sym: "🥁", name: "Beats", seite: "buehne", farbe: "#e0884a", led: "#ff9a40" },
    { id: "live", sym: "🔁", name: "Live", seite: "buehne", farbe: "#ff7a5a", led: "#ff9a80" }
  ];
  const zpDef = id => ZP_SEITEN.find(x => x.id === id) || ZP_SEITEN[0];
  let zpSeite = lies("imres-zp-seite-" + SEITE, ZP_SEITEN[0].id);
  if (!ZP_SEITEN.some(x => x.id === zpSeite)) zpSeite = ZP_SEITEN[0].id;
  const zpBlatt = {}; let zpZeiger = false, zpCursor = -1, zpListe = [], zpGruppen = [], zpMerk = "", zpTeile = [], zpWeltWarn = 0;
  const zpEl = PULT ? document.createElement("div") : null;
  const EMO = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[️‍⃣]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*(.*)$/u;
  const teil = (txt, sym) => { txt = String(txt || "").trim(); const m = EMO.exec(txt); return m ? [m[1], m[2] || txt] : [sym, txt]; };
  const esc2 = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  /* ===================== 🔁 Live: Handpan-Looper, Drop, Aufnahme · 📱 Spieler-Klänge · 🌙 Einschlaf-Timer ===================== */
  const LIVE_FARBE = ["#ffc830", "#ff7a5a", "#5ad08a", "#d090ff"], REC_FARBE = "#ff4a4a";
  const QUELLE_NAME = [W("IN1 + IN2", "IN1 + IN2"), W("nur IN1", "IN1 only"), W("nur IN2", "IN2 only")];
  const taktWort = n => n === 1 ? W(" Takt", " bar") : W(" Takte", " bars");
  const dropTakte = () => { const v = +lies("imres-zp-drop", "4"); return [2, 4, 8].includes(v) ? v : 4; };
  const LP = () => window.ImresPult && window.ImresPult.loop ? window.ImresPult : null;
  const LEER_Z = { s: [null, null, null, null], takte: 4, quelle: 0, versatz: null, latStd: 0, eingaenge: [false, false], laeuft: false };
  const liveZ = () => { const P = LP(); return (P && P.loop("zustand")) || LEER_Z; };
  const liveBestaetig = {};
  /* zweimal innerhalb von 2,5 s = wirklich */
  function zweimal(k, frage, unter) { const j = Date.now(); if (liveBestaetig[k] && j - liveBestaetig[k] < 2500) { delete liveBestaetig[k]; return true; } liveBestaetig[k] = j; zeige(frage, null, unter || W("zum Bestätigen noch einmal", "again to confirm")); return false; }
  function liveFehler(r) {
    if (!r || !r.fehler) return false;
    if (/Eingang/.test(r.fehler)) zeige("🎤 " + W("Kein Eingang an", "No input on"), null, W("MENU → 🎤 Eingänge: Handpan / Didgeridoo anschalten", "MENU → 🎤 Inputs: switch on handpan / didgeridoo"));
    else zeige("⚠ " + r.fehler);
    return true;
  }
  let liveLetzte = -1;
  function liveTippen(i) {
    const P = LP(); if (!P) return; const Z = liveZ(), s = Z.s[i], r = P.loop("tippen", i); liveLetzte = i;
    if (liveFehler(r)) return;
    const nm = "🔁 " + W("Schicht ", "Layer ") + (i + 1);
    if (!s) zeige("⏺ " + nm, null, (Z.laeuft ? W("nimmt ab der nächsten 1 auf · ", "records from the next 1 · ") : W("Musik steht – nimmt gleich auf · ", "music stopped – recording now · ")) + Z.takte + taktWort(Z.takte));
    else if (s.zustand === "wartet" || s.zustand === "nimmt") zeige("✕ " + nm, null, W("Aufnahme verworfen", "recording discarded"));
    else if (s.od) zeige("✕ " + nm, null, W("Overdub abgebrochen", "overdub cancelled"));
    else if (s.zustand === "pause") zeige("▶ " + nm, null, Z.laeuft ? W("läuft ab der nächsten 1 wieder – im neuen Tempo", "resumes on the next 1 – at the new tempo") : W("läuft wieder", "playing again"));
    else if (r) zeige((r.stumm ? "🔇 " : "🔊 ") + nm, null, r.stumm ? W("stumm – antippen: wieder an", "muted – tap: on again") : W("wieder zu hören", "audible again"));
    liveFrisch();
  }
  function liveLoeschen(i) { const P = LP(); if (!P || !liveZ().s[i]) return; P.loop("loeschen", i); zeige("🗑 " + W("Schicht ", "Layer ") + (i + 1) + W(" gelöscht", " deleted")); liveFrisch(); }
  /* Ziel für Overdub & Effekte: zuletzt angetippte Schicht, sonst die jüngste, die läuft */
  function liveZiel(Z) { Z = Z || liveZ(); if (liveLetzte >= 0 && Z.s[liveLetzte] && Z.s[liveLetzte].zustand === "spielt") return liveLetzte; let k = -1; Z.s.forEach((x, i) => { if (x && x.zustand === "spielt") k = i; }); return k; }
  function liveOverdub(i) {
    const P = LP(); if (!P) return; if (i == null || i < 0) { zeige("⏺ Overdub", null, W("erst eine Schicht aufnehmen", "record a layer first")); return; }
    const Z = liveZ(), r = P.loop("overdub", i); liveLetzte = i; if (liveFehler(r)) return;
    if (r && r.abgebrochen) zeige("✕ Overdub", null, W("abgebrochen", "cancelled"));
    else zeige("⏺ Overdub · " + W("Schicht ", "layer ") + (i + 1), null, (Z.laeuft ? W("ab der nächsten 1 eine Runde drüber", "one pass from the next 1") : W("gleich eine Runde drüber", "one pass now")) + " · " + W("zurück: Schicht-Effekte → ↶", "undo: layer effects → ↶"));
    liveFrisch();
  }
  /* Menü einer Schicht: Overdub, rückwärts, halb, Stotter, Filter, stumm, löschen */
  function liveSchichtMenue(i, fokusK) {
    const P = LP(), s = liveZ().s[i]; if (!P || !s) { menueZu(); return; } liveLetzte = i;
    const fx = (art, w) => { P.loop("effekt", i, { art, wert: w }); liveSchichtMenue(i, art); liveFrisch(); };
    const an = x => x ? W("an", "on") : W("aus", "off"), fT = f => !f ? W("neutral", "neutral") : f < 0 ? "🌫 " + W("dumpf ", "dark ") + Math.round(-f * 10) : "✧ " + W("dünn ", "thin ") + Math.round(f * 10);
    const zz = (id, t, w, u) => '<button type="button" data-zm="' + id + '">' + t + (w != null ? "<b>" + w + "</b>" : "") + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const a = { zu: menueZu,
      od: () => { menueZu(); liveOverdub(i); }, zurueck: () => { P.loop("odZurueck", i); zeige("↶ " + W("Letzter Overdub weg", "Last overdub undone")); liveSchichtMenue(i, "zurueck"); liveFrisch(); },
      rueck: () => fx("rueck"), halb: () => fx("halb"), stotter: () => fx("stotter"),
      filter: () => fx("filter", 0), "filter:stufe": st => fx("filter", (s.filter || 0) + st * .1),
      stumm: () => { P.loop("stumm", i); liveSchichtMenue(i, "stumm"); liveFrisch(); },
      weg: () => { if (zweimal("weg" + i, "🗑 " + W("Schicht ", "Layer ") + (i + 1) + W(" löschen?", " delete?"), W("noch einmal wählen", "select again"))) { liveLoeschen(i); menueZu(); } } };
    const geht = s.zustand === "spielt";
    const m = menue("<h3>🎛 " + W("Schicht ", "Layer ") + (i + 1) + ' <span style="color:' + LIVE_FARBE[i] + '">●</span></h3><div class="reihe zyn-opt">' +
      zz("od", s.od ? "✕ " + W("Overdub abbrechen", "Cancel overdub") : "⏺ Overdub", null, geht ? W("eine Runde drüber spielen – ab der nächsten 1, die Schicht läuft weiter", "play one pass on top – from the next 1, layer keeps playing") : W("Schicht erst weiterlaufen lassen", "resume the layer first")) +
      (s.kannZurueck ? zz("zurueck", "↶ " + W("Letzten Overdub zurück", "Undo last overdub"), null, W("Lagen: ", "passes: ") + s.lagen) : "") +
      zz("rueck", "⏪ " + W("Rückwärts: ", "Reverse: "), an(s.rueck), W("spielt die Schicht von hinten – wechselt auf dem nächsten Sechzehntel", "plays backwards – switches on the next 16th")) +
      zz("halb", "🐢 " + W("Halbe Geschwindigkeit: ", "Half speed: "), an(s.halb), W("eine Oktave tiefer, doppelt so lang – bleibt im Takt", "an octave down, twice as long – stays in time")) +
      zz("stotter", "✂ " + W("Stotter: ", "Stutter: "), an(s.stotter), W("ein Achtel wiederholt sich, bis du es wieder ausschaltest", "repeats one eighth until switched off")) +
      zz("filter", "🎚 Filter: ", fT(s.filter), W("◀ dumpf · ▶ dünn · SEL: neutral · auch Reglerbank B", "◀ dark · ▶ thin · SEL: neutral · also knob bank B")) +
      zz("stumm", (s.stumm ? "🔊 " : "🔇 ") + (s.stumm ? W("Wieder an", "Unmute") : W("Stumm", "Mute")), null, "") +
      zz("weg", "🗑 " + W("Schicht löschen", "Delete layer"), null, W("zweimal wählen", "select twice")) +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
    menueArt = "schicht"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }
  function liveDrop() {
    const P = LP(); if (!P || !P.drop) return; const t = dropTakte(), r = P.drop(t);
    if (r && r.fehler) { zeige("⚡ Drop", null, "⚠ " + r.fehler); return; }
    zeige("⚡ Drop · " + t + taktWort(t), null, W("ab der nächsten 1 wird es enger – auf der 1 danach knallt alles rein", "tightens from the next 1 – everything hits on the 1 after")); liveFrisch();
  }
  function livePauseAlle() {
    const P = LP(); if (!P) return; const Z = liveZ();
    if (Z.s.some(s => s && s.zustand === "spielt")) { P.loop("allePause"); zeige("⏸ " + W("Alle Schichten angehalten", "All layers paused"), null, W("antippen: einzeln weiter", "tap one to resume")); }
    else if (Z.s.some(s => s && s.zustand === "pause")) { Z.s.forEach((s, i) => { if (s && s.zustand === "pause") P.loop("tippen", i); }); zeige("▶ " + W("Alle Schichten weiter", "All layers resume"), null, W("ab der nächsten 1", "from the next 1")); }
    liveFrisch();
  }
  function liveInhalt() {
    const P = LP(); if (!P) return [];
    const Z = liveZ(), D = P.dropZustand ? P.dropZustand() : null, ein = Z.eingaenge.some(Boolean);
    const l = Z.s.map((s, i) => {
      const it = { key: "loop:" + i, farbe: LIVE_FARBE[i], name: W("Schicht ", "Layer ") + (i + 1), los: () => liveTippen(i) };
      if (!s) return Object.assign(it, { sym: "➕", info: ein ? W("tippen: aufnehmen", "tap: record") : "🎤 " + W("kein Eingang an", "no input on") });
      if (s.zustand === "wartet") return Object.assign(it, { sym: "⏳", vor: true, farbe: REC_FARBE, info: W("ab der 1 · noch ", "on the 1 · in ") + s.schlaegeBis });
      if (s.zustand === "nimmt") return Object.assign(it, { sym: "⏺", an: true, farbe: REC_FARBE, p: Math.round(s.fort * 100), info: W("nimmt auf ", "recording ") + Math.min(s.takte, Math.floor(s.fort * s.takte) + 1) + "/" + s.takte });
      if (s.zustand === "pause") return Object.assign(it, { sym: "⏸", info: W("tippen: weiter", "tap: resume") });
      if (s.od === "wartet") return Object.assign(it, { sym: "⏳", vor: true, farbe: REC_FARBE, p: Math.round(s.fort * 100), info: "Overdub " + W("ab der 1 · noch ", "on the 1 · in ") + s.schlaegeBis });
      if (s.od === "nimmt") return Object.assign(it, { sym: "⏺", an: true, farbe: REC_FARBE, p: Math.round(s.odFort * 100), info: "Overdub " + Math.min(s.takte * (s.halb ? 2 : 1), Math.floor(s.odFort * s.takte) + 1) + "/" + s.takte });
      const fx = (s.rueck ? "◀◀" : "") + (s.halb ? "🐢" : "") + (s.stotter ? "✂" : "") + (s.filter ? (s.filter < 0 ? "🌫" : "✧") : "") + (s.lagen > 1 ? "×" + s.lagen : "");
      return Object.assign(it, { sym: s.stumm ? "🔇" : s.stotter ? "✂" : s.rueck ? "⏪" : "🔁", an: !s.stumm, p: Math.round(s.fort * 100),
        info: s.leise ? "⚠ " + W("fast nichts drauf", "almost silent") : s.stumm ? W("stumm", "muted") : (s.tempoAnders ? "⏱ " : "") + (fx ? fx + " · " : s.takte + taktWort(s.takte) + " · ") + Math.round(s.laut * 100) + " %" });
    });
    let dropIt;
    if (D && D.bis > 0) { const ges = Math.max(.01, D.bis - D.ab), bar = ges / D.takte;
      dropIt = D.ab > 0 ? { sym: "⏳", vor: true, info: W("ab der nächsten 1", "from the next 1") }
        : { sym: "⚡", an: true, p: Math.round(Math.min(1, -D.ab / ges) * 100), info: D.bis < bar ? "💥 " + W("gleich!", "now!") : W("noch ", "") + Math.ceil(D.bis / bar) + taktWort(Math.ceil(D.bis / bar)) + W("", " to go") };
    } else dropIt = { sym: "⚡", info: dropTakte() + taktWort(dropTakte()) + W(" Anlauf", " build-up") };
    const recZeit = aufnahmeAn && aufSeit ? zeitText((Date.now() - aufSeit) / 1000) : "";
    l.push({ key: "live:takte", sym: "📏", name: W("Loop-Länge", "Loop length"), farbe: "#e0b070", info: Z.takte + taktWort(Z.takte),
        los: () => { const v = [1, 2, 4, 8], n = v[(v.indexOf(Z.takte) + 1) % 4]; LP().loop("einstellen", null, { takte: n }); zeige("📏 " + n + taktWort(n), null, W("gilt für die nächste Aufnahme", "applies to the next recording")); } },
      { key: "live:quelle", sym: "🎤", name: W("Quelle", "Source"), farbe: "#f0b070", info: ein ? QUELLE_NAME[Z.quelle] : "⚠ " + W("kein Eingang an", "no input on"),
        los: () => { if (!ein) { eingangMenue(); return; } const n = (Z.quelle + 1) % 3; LP().loop("einstellen", null, { quelle: n }); zeige("🎤 " + QUELLE_NAME[n], null, W("was der Looper aufnimmt", "what the looper records")); } },
      Object.assign({ key: "live:drop", name: "Drop", farbe: "#ff9a40", los: liveDrop }, dropIt),
      { key: "live:rec", sym: aufnahmeAn ? "⏺" : "💾", name: aufnahmeAn ? W("Aufnahme läuft", "Recording") : W("Session aufnehmen", "Record session"), farbe: REC_FARBE, an: aufnahmeAn,
        info: (aufnahmeAn ? recZeit + (aufZiel === "USB-Stick" ? " · USB" : "") : aufStick ? W("auf USB-Stick", "to USB stick") : W("in den Zynthian", "into the Zynthian")) + W(" · 5 s halten", " · hold 5 s"), halten: "aufnahme",
        los: () => zeige("⏺ " + W("Aufnahme: Kachel 5 s gedrückt halten oder ADMIN + REC 5 s halten", "Recording: hold the tile or ADMIN + REC for 5 s")) });
    const g = [{ titel: "🔁 " + W("Looper · Drop · Aufnahme", "Looper · drop · recording"), l }];
    const hat = Z.s.some(Boolean), spielt = Z.s.some(s => s && s.zustand === "spielt"), pause = Z.s.some(s => s && s.zustand === "pause");
    const ziel = liveZiel(Z), zs = ziel >= 0 ? Z.s[ziel] : null;
    g.push({ titel: "🧰 " + W("Looper-Werkzeuge", "Looper tools"), l: [
      { key: "live:od", sym: zs && zs.od ? "✕" : "⏺", name: "Overdub", farbe: REC_FARBE, an: !!(zs && zs.od === "nimmt"), vor: !!(zs && zs.od === "wartet"),
        info: zs ? (zs.od ? W("tippen: abbrechen", "tap: cancel") : W("über Schicht ", "onto layer ") + (ziel + 1)) : W("erst eine Schicht aufnehmen", "record a layer first"), los: () => liveOverdub(ziel) },
      { key: "live:schicht", sym: "🎛", name: W("Schicht-Effekte", "Layer effects"), farbe: "#ffb070", info: zs ? W("Schicht ", "layer ") + (ziel + 1) + W(" · rückwärts, halb …", " · reverse, half …") : W("F-Taste halten", "hold an F key"), los: () => ziel >= 0 ? liveSchichtMenue(ziel) : zeige("🎛 " + W("Erst eine Schicht aufnehmen", "Record a layer first")) },
      { key: "live:tonart", sym: "🎼", name: W("Tonart hören", "Detect key"), farbe: "#e0c060", info: OPT.tonartAn ? tonartName() : W("8 s Handpan spielen", "play 8 s of handpan"), los: () => tonartErkennen() },
      { key: "live:grund", sym: "🪵", name: W("Didge-Grundton", "Didge root"), farbe: "#c89060", info: W("5 s Drone spielen", "play the drone 5 s"), los: () => grundtonErkennen() },
      { key: "live:pause", sym: spielt || !pause ? "⏸" : "▶", name: spielt || !pause ? W("Alle anhalten", "Pause all") : W("Alle weiter", "Resume all"), farbe: "#e0a050", info: hat ? "" : W("noch nichts aufgenommen", "nothing recorded yet"), los: livePauseAlle },
      { key: "live:letzte", sym: "↶", name: W("Letzte weg", "Undo last"), farbe: "#d8c088", info: W("jüngste Schicht löschen", "delete newest layer"), los: () => { const P = LP(); if (P && P.loop("letzte")) zeige("↶ " + W("Letzte Schicht gelöscht", "Newest layer deleted")); else zeige("↶ " + W("Nichts zum Löschen", "Nothing to delete")); liveFrisch(); } },
      { key: "live:alle", sym: "🗑", name: W("Alle löschen", "Clear all"), farbe: "#e8462a", info: W("2× tippen", "tap twice"), los: () => { if (!hat) { zeige("🗑 " + W("Schon alles leer", "Already empty")); return; } if (zweimal("alle", "🗑 " + W("Alle Schichten löschen?", "Delete all layers?"))) { LP().loop("alleLoeschen"); zeige("🗑 " + W("Alle Schichten gelöscht", "All layers deleted")); liveFrisch(); } } },
      { key: "live:einst", sym: "⚙", name: W("Looper & Drop", "Looper & drop"), farbe: "#c8a0e0", info: W("Versatz, Drop-Länge", "offset, drop length"), los: () => liveMenue() }] });
    return g;
  }
  /* Regler auf der Live-Seite (Bank A): Lautstärke der vier Schichten · drücken: leer → aufnehmen, sonst 2× drücken = löschen */
  const LIVE_REGLER = [0, 1, 2, 3].map(i => ({ name: "🔁 " + W("Schicht ", "Layer ") + (i + 1), lo: 0, hi: 160, schritt: 5,
    lies: () => { const s = liveZ().s[i]; return s ? Math.round(s.laut * 100) : 0; },
    setz: v => { const P = LP(); if (P && liveZ().s[i]) P.loop("laut", i, v / 100); },
    text: v => { const s = liveZ().s[i]; return !s ? W("leer", "empty") : s.zustand === "wartet" || s.zustand === "nimmt" ? "⏺ REC" : s.zustand === "pause" ? "⏸ " + v + "%" : s.stumm ? "🔇 " + v + "%" : v + "%"; },
    get drucktext() { return liveZ().s[i] ? W("drücken: Effekte", "push: effects") : W("drücken: aufnehmen", "push: record"); },
    aktion: () => { const s = liveZ().s[i]; if (!s) { liveTippen(i); return; } liveSchichtMenue(i); } }));
  /* Bank B auf der Live-Seite: Filter je Schicht (links dumpf, rechts dünn) */
  const LIVE_FILTER = [0, 1, 2, 3].map(i => ({ name: "🎚 " + W("Filter ", "Filter ") + (i + 1), lo: -10, hi: 10, schritt: 1,
    lies: () => { const s = liveZ().s[i]; return s ? Math.round((s.filter || 0) * 10) : 0; },
    setz: v => { const P = LP(); if (P && liveZ().s[i]) P.loop("effekt", i, { art: "filter", wert: v / 10 }); },
    text: v => !liveZ().s[i] ? W("leer", "empty") : !v ? W("neutral", "neutral") : v < 0 ? "🌫 " + (-v) : "✧ " + v,
    drucktext: W("drücken: neutral", "push: neutral"), aktion: () => { const P = LP(); if (P && liveZ().s[i]) { P.loop("effekt", i, { art: "filter", wert: 0 }); zeige("🎚 " + W("Filter ", "Filter ") + (i + 1) + ": " + W("neutral", "neutral")); } } }));
  const liveSeite = () => SEITE === "buehne" && zpSeite === "live";
  let liveSig = "";
  function liveFrisch() { liveSig = ""; setTimeout(liveTick, 60); }
  /* 4× pro Sekunde: Fortschritt und Texte direkt nachziehen, neu gezeichnet wird nur, wenn sich etwas Grundsätzliches ändert */
  function liveTick() {
    if (!PULT || !zpEl || !liveSeite() || zpRuhe || panelAktiv()) { liveSig = ""; return; }
    const blatt = zpAufbauen(), sig = blatt.map(it => it ? [it.sym, it.name, !!it.an, !!it.vor, it.farbe, it.p != null, !!it.info].join("|") : "").join("‖") + "#" + bank;
    if (sig !== liveSig) { liveSig = sig; zpZeichnen(true); return; }
    blatt.forEach((it, i) => { const el = zpEl.querySelector('[data-zp-k="' + i + '"]'); if (!el || !it) return;
      if (it.p != null) el.style.setProperty("--p", it.p + "%");
      const t = el.querySelector(".zp-dauer"); if (t && t.textContent !== it.info) t.textContent = it.info; });
    zpMerk = ""; if (!bank) zpReglerAnzeige();
  }
  setInterval(liveTick, 250);
  function liveMenue(fokusK) {
    const P = LP(), Z = liveZ(), zz = (id, t, w, u) => '<button type="button" data-zm="' + id + '">' + t + (w != null ? "<b>" + w + "</b>" : "") + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const neu = id => () => liveMenue(id), ver = Z.versatz;
    const verStufe = st => { if (!P) return; let v = ver == null ? (st > 0 ? Z.latStd : -1) : ver + st * 5; P.loop("einstellen", null, { versatz: v < 0 ? null : Math.min(400, v) }); liveMenue("versatz"); };
    const a = { zu: menueZu,
      takte: () => { const l = [1, 2, 4, 8]; P && P.loop("einstellen", null, { takte: l[(l.indexOf(Z.takte) + 1) % 4] }); neu("takte")(); },
      "takte:stufe": st => { const l = [1, 2, 4, 8]; P && P.loop("einstellen", null, { takte: l[Math.max(0, Math.min(3, l.indexOf(Z.takte) + st))] }); neu("takte")(); },
      quelle: () => { P && P.loop("einstellen", null, { quelle: (Z.quelle + 1) % 3 }); neu("quelle")(); },
      "quelle:stufe": st => { P && P.loop("einstellen", null, { quelle: (Z.quelle + st + 3) % 3 }); neu("quelle")(); },
      versatz: () => { P && P.loop("einstellen", null, { versatz: null }); neu("versatz")(); }, "versatz:stufe": verStufe,
      drop: () => { const l = [2, 4, 8]; schreib("imres-zp-drop", String(l[(l.indexOf(dropTakte()) + 1) % 3])); neu("drop")(); },
      "drop:stufe": st => { const l = [2, 4, 8]; schreib("imres-zp-drop", String(l[Math.max(0, Math.min(2, l.indexOf(dropTakte()) + st))])); neu("drop")(); },
      eingang: () => eingangMenue(),
      alle: () => { if (zweimal("alleM", "🗑 " + W("Alle Schichten löschen?", "Delete all layers?"), W("noch einmal wählen", "select again"))) { P && P.loop("alleLoeschen"); zeige("🗑 " + W("Alle Schichten gelöscht", "All layers deleted")); } } };
    const m = menue("<h3>🔁 " + W("Looper & Drop", "Looper & drop") + '</h3><div class="reihe zyn-opt">' +
      zz("takte", "📏 " + W("Loop-Länge: ", "Loop length: "), Z.takte + taktWort(Z.takte), W("◀ ▶ · eine Schicht ist so lang; aufgenommen wird ab der nächsten 1", "◀ ▶ · one layer is this long; recording starts on the next 1")) +
      zz("quelle", "🎤 " + W("Quelle: ", "Source: "), QUELLE_NAME[Z.quelle], Z.eingaenge.some(Boolean) ? W("◀ ▶ · welcher Eingang in den Looper geht", "◀ ▶ · which input feeds the looper") : "⚠ " + W("gerade ist kein Eingang an", "no input is on right now")) +
      zz("versatz", "⏱ " + W("Versatz: ", "Offset: "), ver == null ? W("automatisch", "automatic") + " (" + Z.latStd + " ms)" : ver + " ms", W("◀ ▶ in 5 ms · klingt die Schicht zu spät: größer, zu früh: kleiner · SEL: automatisch", "◀ ▶ in 5 ms · layer late: larger, early: smaller · SEL: automatic")) +
      zz("drop", "⚡ " + W("Drop-Anlauf: ", "Drop build-up: "), dropTakte() + taktWort(dropTakte()), W("◀ ▶ · so lange wird es enger, dann knallt alles auf der 1 rein", "◀ ▶ · how long it tightens before everything hits on the 1")) +
      zz("eingang", "🎛 " + W("Eingänge einrichten", "Set up inputs"), null, W("Handpan / Didgeridoo anstecken, Gain, eigene Effekte", "plug in handpan / didgeridoo, gain, own effects")) +
      zz("alle", "🗑 " + W("Alle Schichten löschen", "Delete all layers"), null, W("zweimal wählen", "select twice")) +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
      '<p class="hinweis">' + W("Live-Reiter: Kachel tippen = aufnehmen / stumm · F-Taste halten = Schicht-Effekte · Regler = Lautstärke (Bank B: Filter)", "Live tab: tap tile = record / mute · hold F key = layer effects · knobs = level (bank B: filter)") + "</p>", a);
    menueArt = "live"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }
  /* ----- 📱 Spieler-Klänge: Helden lösen am Handy eigene Klänge aus, das Pult spielt sie in die Musik ----- */
  const HELD = { barradin: ["🎻", "Barradin"], echo: ["🦌", "Echo"], friedrich: ["🏹", "Friedrich"], ezekiel: ["🗡", "Ezekiel"], meister: ["🎲", W("Spielleitung", "Game master")], tisch: ["🍺", W("Am Tisch", "The table")] };
  const spielerAn = () => lies("imres-zp-spieler", "1") === "1";
  function spielerEreignis(e) {
    if (SEITE !== "buehne" || !spielerAn() || !window.ImresPult || !window.ImresPult.spielerKlang) return;
    const ok = window.ImresPult.spielerKlang(String(e.klang || "")); if (!ok) return;
    const h = HELD[e.wer] || ["📱", W("Spieler", "Player")];
    if (!$(".zyn-menue")) zeige(h[0] + " " + esc2(h[1]), null, "📱 " + esc2(e.name || e.klang || ""));
  }
  let qrLaden = null;
  const qrLib = () => qrLaden || (qrLaden = new Promise((ok, nein) => { if (window.qrcode) return ok(window.qrcode); const s = document.createElement("script"); s.src = "/zyn/qr.js"; s.onload = () => window.qrcode ? ok(window.qrcode) : nein(); s.onerror = () => { qrLaden = null; nein(); }; document.head.appendChild(s); }));
  function qrSvg(text) {
    const q = window.qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(), r = 2; let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += "M" + (x + r) + " " + (y + r) + "h1v1h-1z";
    return '<svg viewBox="0 0 ' + (n + 2 * r) + " " + (n + 2 * r) + '" shape-rendering="crispEdges" aria-label="QR"><rect width="100%" height="100%" fill="#fff8ea"/><path d="' + d + '" fill="#120e18"/></svg>';
  }
  function spielerMenue(fokusK) {
    const zeichne = (url, svg) => {
      const m = menue("<h3>📱 " + W("Spieler-Klänge", "Player sounds") + '</h3><div class="zyn-qr"><div class="qr">' + (svg || '<span>⏳</span>') + "</div><div><b>" + W("Handy scannen – Held wählen – loslegen", "Scan – pick your hero – play") + "</b>" +
        "<p>" + W("Jeder am Tisch bekommt acht eigene Klänge (Barradins Laute, Echos Donner, Rex bellt …). Sie kommen über das Pult und passen in Takt und Tonart.", "Everyone at the table gets eight sounds of their own. They play through the console, in time and in key.") + "</p>" +
        '<code>' + esc2(url || "…") + "</code><small>" + W("Handys müssen im selben WLAN sein wie das Pult.", "Phones must be on the same Wi-Fi as the console.") + "</small></div></div>" +
        '<div class="reihe zyn-opt"><button type="button" data-zm="an">🔊 ' + W("Spieler-Klänge: ", "Player sounds: ") + "<b>" + (spielerAn() ? W("an", "on") : W("aus", "off")) + "</b><small>" + W("aus: Handys können nichts auslösen (z. B. in ernsten Szenen)", "off: phones can’t trigger anything (e.g. serious scenes)") + "</small></button>" +
        '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>",
        { zu: menueZu, an: () => { schreib("imres-zp-spieler", spielerAn() ? "0" : "1"); spielerMenue("an"); } });
      menueArt = "spieler"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
    };
    zeichne(spielerMenue.url, spielerMenue.svg);
    if (spielerMenue.svg) return;
    Promise.all([fetch("/zyn/adresse").then(r => r.json()), qrLib()]).then(([a]) => {
      const host = a && a.ip && a.ip !== "127.0.0.1" ? a.ip : location.hostname; const url = "http://" + host + ":" + (a && a.port || location.port || 8790) + "/zyn/spieler";
      spielerMenue.url = url; spielerMenue.svg = qrSvg(url); if (menueArt === "spieler") zeichne(url, spielerMenue.svg);
    }).catch(() => { if (menueArt === "spieler") zeige("⚠ " + W("Adresse nicht gefunden – WLAN verbunden?", "Address not found – Wi-Fi connected?")); });
  }
  /* ----- 💤 Einschlaf-Timer: nach X Minuten langsam leiser und aus ----- */
  const SCHLAF = { bis: 0, dauer: 0, orig: null }, SCHLAF_STUFEN = [0, 15, 30, 45, 60, 90];
  const schlafRest = () => SCHLAF.bis ? Math.max(0, (SCHLAF.bis - Date.now()) / 1000) : 0;
  const schlafText = () => { const r = schlafRest(); return "💤 " + (r >= 60 ? Math.ceil(r / 60) + "′" : zeitText(r)); };
  const schlafRegler = () => (SEITE === "welten" ? [ZP_PARAM.w_gesamt] : [ZP_PARAM.musik, ZP_PARAM.hg]).filter(Boolean);
  function schlafZurueck() { if (SCHLAF.orig) SCHLAF.orig.forEach(([r, v]) => { try { r.setz(v); } catch (_) {} }); SCHLAF.orig = null; }
  function schlafSetzen(min) {
    schlafZurueck();
    if (!min) { SCHLAF.bis = 0; zeige("💤 " + W("Einschlaf-Timer aus", "Sleep timer off")); }
    else { SCHLAF.bis = Date.now() + min * 60000; SCHLAF.dauer = min * 60; zeige("💤 " + min + " " + W("Minuten", "minutes"), null, W("am Ende wird es langsam leiser, dann ist Ruhe", "fades out gently at the end")); }
    zpZeichnen(true); if (zpRuhe) zpRuheZeichnen();
  }
  function schlafTick() {
    if (!SCHLAF.bis) return; const rest = schlafRest(), F = Math.min(180, SCHLAF.dauer / 4);
    if (rest <= 0) {
      const orig = SCHLAF.orig; SCHLAF.bis = 0; SCHLAF.orig = null;
      allesStopp(); const P = LP(); if (P && SEITE === "buehne") P.loop("allePause");
      zeige("💤 " + W("Gute Nacht", "Good night"), null, W("alles aus – die Lautstärke ist wieder wie vorher", "all off – volume restored"));
      setTimeout(() => { if (orig) orig.forEach(([r, v]) => { try { r.setz(v); } catch (_) {} }); }, 3000);
      zpZeichnen(true); if (zpRuhe) zpRuheZeichnen(); return;
    }
    if (rest < F) { if (!SCHLAF.orig) SCHLAF.orig = schlafRegler().map(r => [r, r.lies()]); const f = Math.pow(rest / F, 1.6); SCHLAF.orig.forEach(([r, v]) => { try { r.setz(r.lo + (v - r.lo) * f); } catch (_) {} }); }
  }
  function schlafMenue() {
    const akt = SCHLAF.bis ? SCHLAF_STUFEN.reduce((b, x) => x && Math.abs(x * 60 - schlafRest()) < Math.abs(b * 60 - schlafRest()) ? x : b, 15) : 0;
    const a = { zu: menueZu }; SCHLAF_STUFEN.forEach(x => { a["s" + x] = () => { schlafSetzen(x); menueZu(); }; });
    const m = menue("<h3>💤 " + W("Einschlaf-Timer", "Sleep timer") + "</h3>" + (SCHLAF.bis ? '<p class="hinweis">' + W("läuft – noch ", "running – ") + zeitText(schlafRest()) + W("", " left") + "</p>" : "") + '<div class="reihe zyn-opt">' +
      SCHLAF_STUFEN.map(x => '<button type="button" data-zm="s' + x + '"' + (SCHLAF.bis && x === akt ? ' class="an"' : "") + ">" + (x ? "💤 " + x + " " + W("Minuten", "minutes") : "✕ " + W("Aus", "Off")) + (x ? "<small>" + W("die letzten ", "fades over the last ") + Math.round(Math.min(180, x * 15) / 60) + W(" Minuten wird es leiser", " minutes") + "</small>" : "") + "</button>").join("") +
      '<button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", a);
    menueArt = "schlaf"; return m;
  }
  /* Uhr: Aufnahmezeit und Einschlaf-Timer im Kopf und im Ruhebild */
  setInterval(() => {
    schlafTick(); if (!PULT || !zpEl) return;
    const rz = aufnahmeAn && aufSeit ? zeitText((Date.now() - aufSeit) / 1000) : "", st = SCHLAF.bis ? schlafText() : "";
    const a = zpEl.querySelector(".zp-recz"); if (a && rz && a.textContent !== rz) { a.textContent = rz; zpMerk = ""; }
    const s = zpEl.querySelector(".zp-schlaf"); if (s && st && s.textContent !== st) { s.textContent = st; zpMerk = ""; }
    if (zpRuheEl && zpRuhe) { const u = zpRuheEl.querySelector(".zr-uhr"), h = zrUhr(); if (u && u.innerHTML !== h) u.innerHTML = h; }
  }, 500);
  const zrUhr = () => (SPERRE ? "<span>🔒</span>" : "") + (aufnahmeAn ? '<span class="rec">⏺ ' + (aufSeit ? zeitText((Date.now() - aufSeit) / 1000) : "REC") + "</span>" : "") + (SCHLAF.bis ? "<span>" + schlafText() + "</span>" : "");
  /* ===================== 🔗 Gemeinsame Bibliothek (zyngemeinsam API 2): Leiste · MIDI-Weg · Bühnen-Check · REC halten =====================
     Die Daten kommen von der Brücke (/zyn/zustand, /zyn/midiweg, /zyn/check), gezeichnet wird hier – wie in der Zentrale.
     Flüssig: jedes Feld, jede Karte und jede Linie ist ein eigenes Teil; neu gezeichnet wird nur, was sich geändert hat. */
  const ZG_FARBE = { gruen: "#3dd68c", gelb: "#f5d90a", rot: "#e5484d", gold: "#e8b04a", glut: "#f2a33a", violett: "#b04ad0", matt: "#a69a8a",
    aus: "#3a2e24", orange: "#ff9000", text: "#f3e9d8", wartet: "#f5d90a", laeuft: "#e8b04a", offen: "#a69a8a" };
  const zgRgb = (c, name) => Array.isArray(c) && c.length >= 3 ? "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")" : (ZG_FARBE[name] || ZG_FARBE.matt);
  const zgPost = (u, d) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d || {}) }).then(r => r.json());
  const SVGNS = "http://www.w3.org/2000/svg";
  /* Teile setzen: [{k, h}] – nur geänderte Teile werden ersetzt, die Reihenfolge bleibt; h hat genau ein äußeres Element */
  function teileSetzen(box, teile, svg) {
    const alt = box._teile || new Map(), neu = new Map(); let vor = null;
    for (const t of teile) {
      let e = alt.get(t.k);
      if (!e || e.h !== t.h) {
        const tmp = svg ? document.createElementNS(SVGNS, "svg") : document.createElement("div"); tmp.innerHTML = t.h;
        const el = tmp.firstElementChild || document.createElement("i");
        if (e && e.el.parentNode === box) e.el.replaceWith(el);
        e = { h: t.h, el };
      }
      const soll = vor ? vor.nextSibling : box.firstChild;
      if (soll !== e.el) box.insertBefore(e.el, soll);
      neu.set(t.k, e); vor = e.el;
    }
    alt.forEach((e, k) => { if (!neu.has(k) && e.el.parentNode === box) e.el.remove(); });
    box._teile = neu;
  }
  const zgCss = document.createElement("style");
  zgCss.textContent = `
.zgl { position: fixed; left: 0; right: 0; top: 0; height: 52px; z-index: 2147481400; display: none; align-items: stretch; gap: 6px; padding: 5px 8px; box-sizing: border-box;
  background: #0b0908; border-bottom: 1px solid #3a2e24; font: 700 15px/1.1 system-ui, sans-serif; color: #f3e9d8; user-select: none; }
html.zg-leiste-an .zgl { display: flex; }
html.zyn-ruhe .zgl { display: none !important; }
html.zyn-pult.zyn-pult.zyn-pult body .zgl, html.zyn-pult.zyn-pult.zyn-pult body .zgl *, html.zyn-pult.zyn-pult.zyn-pult body .zgs, html.zyn-pult.zyn-pult.zyn-pult body .zgs * { visibility: visible !important; }
html.zyn-pult body > .zgl, html.zyn-pult body > .zgs { content-visibility: visible !important; }
html.zg-leiste-an .zp { inset: 52px 0 0 0; grid-template-rows: 40px minmax(0, 1fr) 42px; }
html.zg-leiste-an .zp-tab { padding: 4px 8px !important; font-size: 14px !important; }
.zgl button { font: inherit; color: inherit; background: #18130f; border: 1px solid #3a2e24; border-radius: 9px; padding: 0 8px; display: flex; align-items: center; gap: 6px; cursor: pointer; min-width: 0; white-space: nowrap; }
.zgl .zgl-start { width: 50px; justify-content: center; font-size: 22px; color: #a69a8a; }
.zgl .zgl-start.an { color: #3dd68c; border-color: #3dd68c; background: #12301f; }
.zgl .zgl-tempo { border: 0; background: none; font-size: 26px; color: #ffd98a; padding: 0 2px; font-variant-numeric: tabular-nums; }
.zgl .zgl-takt { flex-direction: column; justify-content: center; gap: 1px; padding: 0 9px; border-width: 2px; border-color: var(--f); color: var(--f); background: color-mix(in srgb, var(--f) 12%, #0b0908); }
.zgl .zgl-takt b { font-size: 15px; } .zgl .zgl-takt small { font-size: 11px; font-weight: 600; color: #f3e9d8; opacity: .85; }
.zgl .zgl-takt.w3 { background: #4a1416; }
.zgl .zgl-midi { font-size: 14px; } .zgl .zgl-midi i { width: 12px; height: 12px; border-radius: 50%; display: inline-block; flex: none; } .zgl .zgl-midi em { font-style: normal; color: #f2a33a; }
.zgl .zgl-midi.w3 { border-color: #e5484d; color: #e5484d; }
.zgl .zgl-tonart { border: 0; background: none; font-size: 17px; }
.zgl .zgl-ton { gap: 5px; } .zgl .zgl-ton span { display: flex; align-items: flex-end; gap: 2px; height: 24px; }
.zgl .zgl-ton span i { width: 5px; background: #3a2e24; border-radius: 1px; } .zgl .zgl-ton span i.a { background: #3dd68c; } .zgl .zgl-ton span i.g { background: #f5d90a; }
.zgl .zgl-ton.w3 { background: #e5484d; border: 2px solid #ffd98a; color: #fff; font-size: 20px; padding: 0 18px; letter-spacing: .04em; }
.zgl .zgl-last { flex-direction: column; justify-content: center; gap: 1px; border: 0; background: none; font-variant-numeric: tabular-nums; }
.zgl .zgl-last small { font-size: 11px; color: #a69a8a; } .zgl .zgl-last.w2 { color: #f5d90a; } .zgl .zgl-last.w3 { color: #e5484d; }
.zgl .zgl-schloss { width: 44px; justify-content: center; font-size: 20px; opacity: .45; } .zgl .zgl-schloss.an { opacity: 1; border: 2px solid #b04ad0; background: #2a1433; }
.zgl .zgl-meldung { border: 0; background: none; color: #e8b04a; font-size: 13px; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
.zgl .zgl-mehr { margin-left: auto; border: 0; background: none; color: #ffd98a; font-size: 22px; letter-spacing: 2px; }
.zgl .zgl-echo { box-shadow: 0 0 0 2px #e8b04a; }
/* Seiten MIDI-Weg und Bühnen-Check: eigenes Fenster unter der Leiste */
.zgs { position: fixed; left: 0; right: 0; bottom: 0; top: 0; z-index: 2147481500; display: none; flex-direction: column; box-sizing: border-box; padding: 8px 10px 6px;
  background: #0b0908; color: #f3e9d8; font: 600 14px/1.25 system-ui, sans-serif; user-select: none; }
html.zg-leiste-an .zgs { top: 52px; }
.zgs.an { display: flex; }
.zgs-kopf { display: flex; align-items: baseline; gap: 12px; } .zgs-kopf b { font-size: 21px; color: #f3e9d8; } .zgs-kopf span { color: #a69a8a; font-size: 13px; }
.zgs-kopf em { margin-left: auto; font-style: normal; color: #e8b04a; font-size: 13px; }
.zgs-svg { flex: 1; min-height: 0; width: 100%; }
.zgs-svg text { font-family: system-ui, sans-serif; font-weight: 700; }
.zgs-fuss { display: flex; gap: 6px; align-items: center; flex-wrap: nowrap; overflow: hidden; min-height: 30px; font-size: 12px; color: #a69a8a; }
.zgs-fuss button { font: inherit; font-size: 12px; color: #f3e9d8; background: #18130f; border: 1px solid #3a2e24; border-radius: 8px; padding: 4px 8px; cursor: pointer; white-space: nowrap; }
.zgs-fuss button.sel { border: 2px solid #e8b04a; color: #ffd98a; }
.zgs-fuss .tipp { margin-left: auto; white-space: nowrap; color: #e8b04a; }
.ck-urteil { display: flex; align-items: center; gap: 14px; border: 3px solid var(--f); border-radius: 14px; padding: 6px 14px; background: color-mix(in srgb, var(--f) 16%, #0b0908); }
.ck-urteil .ck-zeichen { width: 46px; height: 46px; border-radius: 50%; background: var(--f); color: #fff; display: grid; place-items: center; font-size: 28px; flex: none; }
.ck-urteil b { display: block; font-size: 28px; } .ck-urteil small { display: block; color: #f3e9d8; opacity: .85; font-size: 13px; font-weight: 600; }
.ck-urteil .ck-play { margin-left: auto; color: #e8b04a; font-size: 14px; white-space: nowrap; text-align: right; } .ck-urteil .ck-play small { color: #a69a8a; }
.ck-punkte { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 6px 0; }
.ck-p { display: grid; grid-template-columns: 34px minmax(0, 1fr); align-items: center; gap: 0 9px; border: 2px solid var(--f); border-radius: 11px; padding: 4px 9px; background: color-mix(in srgb, var(--f) 9%, #0b0908); min-height: 0; overflow: hidden; }
.ck-p .ck-zeichen { width: 32px; height: 32px; border-radius: 50%; background: var(--f); color: #0b0908; display: grid; place-items: center; font-size: 18px; grid-row: span 2; }
.ck-p b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ck-p small { font-size: 11.5px; color: #c9bba6; font-weight: 600; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.ck-p .ck-ja { grid-column: 2; display: flex; gap: 6px; margin-top: 2px; } .ck-p .ck-ja button { font: inherit; font-size: 12px; border-radius: 7px; padding: 2px 8px; cursor: pointer; }
.ck-p .ck-ja .ja { background: #12301f; color: #3dd68c; border: 1px solid #3dd68c; } .ck-p .ck-ja .nein { background: #3a1214; color: #e5484d; border: 1px solid #e5484d; }
.ck-was { border: 2px solid #e8b04a; border-radius: 12px; padding: 5px 12px; background: #1b150f; min-height: 46px; }
.ck-was small { display: block; color: #e8b04a; font-size: 11px; letter-spacing: .08em; } .ck-was div { font-size: 15px; }
.zg-halten { position: relative; } .zg-halten::after { content: ""; position: absolute; left: 0; bottom: 0; height: 3px; width: calc(var(--h, 0) * 100%); background: #e5484d; border-radius: 2px; }
`;
  document.head.appendChild(zgCss);

  /* ---------- ⏺ REC halten: eine Aufnahme startet oder stoppt NUR nach 5 s Halten (Taste, Touch, Handy) ----------
     Gleiche Namen wie in der Bibliothek (tasten.REC_HALTEN_S, tasten.HalteTaste). Loslassen oder eine andere Taste bricht ab. */
  const REC_HALTEN_S = 5.0;
  class HalteTaste {
    constructor(name, sekunden, beiFertig, beiFortschritt) { this.name = name; this.ms = sekunden * 1000; this.beiFertig = beiFertig; this.beiFortschritt = beiFortschritt; this.t0 = null; this.fertig = false; this.fortschritt = 0; this.uhr = 0; }
    get laeuft() { return this.t0 != null && !this.fertig; }
    start(jetzt) { if (this.t0 != null) return; this.t0 = jetzt != null ? jetzt : performance.now(); this.fertig = false; this.fortschritt = 0;
      if (jetzt == null) this.uhr = setInterval(() => this.schritt(performance.now()), 100); this.schritt(this.t0); }
    /* → Fortschritt 0…1; bei ≥ 1 genau einmal beiFertig() */
    schritt(jetzt) {
      if (this.t0 == null || this.fertig) return this.fortschritt;
      this.fortschritt = Math.max(0, Math.min(1, (jetzt - this.t0) / this.ms));
      if (jetzt - this.t0 >= this.ms) { this.fertig = true; clearInterval(this.uhr); try { this.beiFertig && this.beiFertig(); } catch (_) {} }
      else if (this.beiFortschritt) { try { this.beiFortschritt(this.fortschritt, (this.ms - (jetzt - this.t0)) / 1000); } catch (_) {} }
      return this.fortschritt;
    }
    abbrechen() { const war = this.laeuft; clearInterval(this.uhr); this.t0 = null; this.fortschritt = 0; return war; }
  }
  let recHalt = null;
  function recHaltStart() {
    if (recHalt && recHalt.laeuft) return;
    const an = aufnahmeAn, was = an ? W("stoppen", "stop") : W("starten", "start");
    recHalt = new HalteTaste("REC", REC_HALTEN_S, () => { recHalt = null; zgHaltAnzeige(0); aufnahme(); ledsMelden(); },
      (p, rest) => { zeige("⏺ " + W("weiter halten → Aufnahme ", "keep holding → recording ") + was + " (" + Math.ceil(rest) + " s)", p, W("loslassen = abbrechen", "release = cancel")); zgHaltAnzeige(p); ledsMelden(); });
    recHalt.start();
  }
  function recHaltAbbruch(still) {
    if (!recHalt) return;
    const war = recHalt.abbrechen(); recHalt = null; zgHaltAnzeige(0); ledsMelden();
    if (war && !still) zeige("⏺ " + W("abgebrochen – nichts passiert", "cancelled – nothing happened"), null, W("Aufnahme: ADMIN + REC 5 s halten", "recording: hold ADMIN + REC 5 s"));
  }
  const zgHaltAnzeige = p => $$("[data-halten]").forEach(el => { el.classList.toggle("zg-halten", p > 0); el.style.setProperty("--h", p); });
  /* Welche Funktion liegt gerade auf der Taste? (aufnahme → nur halten) */
  function recFunktion(name) {
    if (PULT) { if (zpSeite === "beats" && name === "REC" && !alt) return false; return ZB.tasten[(alt ? "ALT+" : "") + name] === "aufnahme"; }
    return name === "REC" && !alt;
  }
  function recLed(f) {
    if (SPR && SPR.spricht) { f.REC = "#30d050"; return; }                                         /* REC gehalten: hört zu */
    if (SPR && SPR.vorschlaege.length && !$(".zyn-menue")) f.SEL = "#ffd98a";                        /* Vorschlag sichtbar: SEL übernimmt */
    const tn = PULT ? ["PLAY", "STOP", "PAD", "REC", "TEMPO", "ZS3", "CTRL"].find(k => ZB.tasten[(alt ? "ALT+" : "") + k] === "aufnahme") : (alt ? null : "REC");
    if (!tn) return;
    const mix = (a, b, p) => "#" + [0, 2, 4].map(i => Math.round(parseInt(a.substr(1 + i, 2), 16) * (1 - p) + parseInt(b.substr(1 + i, 2), 16) * p).toString(16).padStart(2, "0")).join("");
    if (recHalt && recHalt.laeuft) f[tn] = mix("#140404", "#ff1a1a", recHalt.fortschritt);      /* füllt sich von matt zu hellem Rot */
    else if (aufnahmeAn) f[tn] = Math.floor(Date.now() / 500) % 2 ? "#ff2020" : "#501010";       /* läuft: pulsiert rot */
  }
  setInterval(() => { if ((recHalt && recHalt.laeuft) || aufnahmeAn) try { ledsMelden(); } catch (_) {} }, 250);
  /* Touch: Knöpfe mit data-halten="aufnahme" (Pult-Leiste, System-Menü) – 5 s drücken, mit Fortschritt */
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest('[data-halten="aufnahme"]'); if (b) { e.preventDefault(); recHaltStart(); } }, true);
  ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => { if (recHalt && recHalt.laeuft) recHaltAbbruch(); }, true));
  document.addEventListener("pointerout", e => { if (recHalt && recHalt.laeuft && e.target.closest && e.target.closest("[data-halten]") && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest("[data-halten]"))) recHaltAbbruch(); }, true);
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-halten]")) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* ---------- 🎤 Auftritts-Modus (ein Begriff für alle Programme; früher „Bühnen-Sperre“) ---------- */
  let ZG_DA = null;          /* gemeinsame Bibliothek da? (aus /zyn/zustand bzw. /zyn/midiweg) */
  function auftrittZeile() {
    return '<button type="button" data-zm="auftrittaus" class="zg-auftritt">🎤 ' + W("Auftritts-Modus ist an – ausschalten", "Performance mode is on – switch off") + "<small>" + W("keine Updates, nichts im Hintergrund · antippen = aus", "no updates, nothing in the background · tap = off") + "</small></button>";
  }

  /* ---------- „Was spielt gerade“-Leiste (52 px, gleiche Felder in jeder App) ---------- */
  const zgl = document.createElement("div"); zgl.className = "zgl"; document.body.appendChild(zgl);
  const ZL = { an: lies("imres-zg-leiste", "1") === "1", gemeldet: "", gemeldetZeit: 0, laeuft: false, felder: [] };
  const leisteAn = () => PULT && ZL.an;
  function leisteKlasse() { document.documentElement.classList.toggle("zg-leiste-an", leisteAn()); }
  function zglFeld(f) {
    const w = " w" + (f.wichtig || 1), farbe = ZG_FARBE[f.farbe] || zgRgb(f.rgb, "text");
    switch (f.feld) {
      case "start": return '<button type="button" data-zgl="start" class="zgl-start' + (f.wert ? " an" : "") + '">' + (f.wert ? "▶" : "■") + "</button>";
      case "tempo": return '<button type="button" data-zgl="tempo" class="zgl-tempo">' + esc2(f.text) + "</button>";
      case "takt": return '<button type="button" data-zgl="takt" class="zgl-takt' + w + '" style="--f:' + farbe + '"><b>' + esc2(f.text) + "</b>" + (f.unter ? "<small>" + esc2(f.unter) + "</small>" : "") + "</button>";
      case "midi": { const v = f.wert || {}, q = v.quelle || [], z = v.ziel || [];
        return '<button type="button" data-zgl="midi" class="zgl-midi' + w + '"><i style="background:' + (ZG_FARBE[q[1]] || zgRgb(q[2], "aus")) + '"></i>' + esc2(q[0] || "") + " <em>→</em> " + '<i style="background:' + (ZG_FARBE[z[1]] || zgRgb(z[2], "aus")) + '"></i>' + esc2(z[0] || "") + "</button>"; }
      case "tonart": return '<button type="button" data-zgl="tonart" class="zgl-tonart">' + esc2(f.text) + "</button>";
      case "ton": { if ((f.wichtig || 1) >= 3) return '<button type="button" data-zgl="ton" class="zgl-ton w3">' + esc2(f.text) + "</button>";
        const p = typeof f.wert === "number" ? f.wert : null, n = p == null ? 0 : Math.round(p * 10);
        return '<button type="button" data-zgl="ton" class="zgl-ton' + w + '"><span>' + Array.from({ length: 10 }, (_, i) => '<i class="' + (i < n ? (i >= 8 ? "g" : "a") : "") + '" style="height:' + (8 + i * 1.6) + 'px"></i>').join("") + "</span>" + esc2(f.text) + "</button>"; }
      case "last": return '<button type="button" data-zgl="last" class="zgl-last' + w + '">' + esc2(f.text) + (f.unter ? "<small>" + esc2(f.unter) + "</small>" : "") + "</button>";
      case "schloss": return '<button type="button" data-zgl="schloss" class="zgl-schloss' + (f.wert ? " an" : "") + '" title="' + W("Auftritts-Modus", "Performance mode") + '">' + (f.wert ? "🔒" : "🔓") + "</button>";
      case "meldung": return '<button type="button" data-zgl="meldung" class="zgl-meldung">' + esc2(f.text) + "</button>";
    }
    return "<i></i>";
  }
  function leisteSetzen(felder) {
    ZL.felder = felder || [];
    const teile = ZL.felder.map(f => ({ k: f.feld, h: zglFeld(f) }));
    teile.push({ k: "mehr", h: '<button type="button" data-zgl="mehr" class="zgl-mehr" title="MENU">•••</button>' });
    teileSetzen(zgl, teile);
    const s = ZL.felder.find(f => f.feld === "schloss");
    if (s && !!s.wert !== SPERRE) { SPERRE = !!s.wert; if (PULT) zpZeichnen(true); }
  }
  /* die Seite meldet, was nur sie weiß (spielt, Tempo, Tonart, Pegel) – nur Änderungen, sonst alle 4 s */
  function leisteMelden() {
    const z = pz() || {}, P = SEITE === "welten" ? (typeof WA === "function" ? WA() : null) : window.ImresPult;
    let pg = null; try { const x = P && P.pegel ? P.pegel() : null; pg = x && typeof x.gesamt === "number" ? Math.round(Math.min(1, Math.sqrt(x.gesamt) * 1.6) * 20) / 20 : null; } catch (_) {}
    const werte = { spielt: SEITE === "welten" ? !!$(".welt.an") : !!z.laeuft, tempo: SEITE === "welten" ? null : (Math.round(z.tempoJetzt || z.tempo || 0) || null),
      tonart: OPT.tonartAn ? tonartName() : null, pegel: pg };
    const s = JSON.stringify(werte), jetzt = Date.now();
    if (s === ZL.gemeldet && jetzt - ZL.gemeldetZeit < 4000) return Promise.resolve();
    ZL.gemeldet = s; ZL.gemeldetZeit = jetzt;
    return zgPost("/zyn/melden", { werte }).catch(() => {});
  }
  function leisteHolen() {
    if (ZL.laeuft || document.hidden || !leisteAn() || (PULT && zpRuhe)) return;
    ZL.laeuft = true;
    leisteMelden().then(() => fetch("/zyn/zustand", { cache: "no-store" })).then(r => r.json()).then(j => { ZG_DA = !!j.da; leisteSetzen(j.felder); })
      .catch(() => {}).finally(() => { ZL.laeuft = false; });
  }
  setInterval(leisteHolen, 1000);
  leisteKlasse();
  zgl.addEventListener("click", e => {
    const b = e.target.closest("[data-zgl]"); if (!b) return;
    const was = b.dataset.zgl;
    if (was === "takt" || was === "midi") mwOeffnen();
    else if (was === "schloss" || was === "ton" || was === "last") checkOeffnen();
    else if (was === "start") { if (PULT) zpAktion("play"); }
    else if (was === "mehr") { if (PULT) zpMenue(); else modusMenue(); }
    b.classList.add("zgl-echo"); setTimeout(() => b.classList.remove("zgl-echo"), 300);
  });

  /* ---------- 🔀 MIDI-Weg: ein Bild für alle Programme (Vorlage: mwSvg der Zentrale) ---------- */
  const MW = { el: null, svg: null, fuss: null, d: null, wahl: 0, keys: [], uhr: 0, offen: false };
  function zgSeiteBauen(klasse, html) { const el = document.createElement("div"); el.className = "zgs " + klasse; el.innerHTML = html; document.body.appendChild(el); return el; }
  function mwOeffnen() {
    if (!MW.el) {
      MW.el = zgSeiteBauen("zgs-mw", '<div class="zgs-kopf"><b>🔀 MIDI-Weg</b><span>' + W("gilt in jedem Programm · eine Einstellung für alle", "applies in every app · one setting for all") + '</span><em></em></div><svg class="zgs-svg" viewBox="0 0 800 372" preserveAspectRatio="xMidYMid meet"></svg><div class="zgs-fuss"></div>');
      MW.svg = MW.el.querySelector("svg"); MW.fuss = MW.el.querySelector(".zgs-fuss");
      MW.el.addEventListener("click", e => { const z = e.target.closest("[data-mw]"); if (!z) return; const i = MW.keys.indexOf(z.dataset.mw); if (i >= 0) MW.wahl = i; mwWeiter(z.dataset.mw, 1); });
    }
    menueZu(); ckZu(); MW.offen = true; MW.el.classList.add("an"); mwLaden(); ledsMelden();
  }
  function mwZu() { if (!MW.offen) return; MW.offen = false; clearTimeout(MW.uhr); if (MW.el) MW.el.classList.remove("an"); ledsMelden(); }
  function mwLaden() {
    clearTimeout(MW.uhr);
    if (!MW.offen) return;
    fetch("/zyn/midiweg", { cache: "no-store" }).then(r => r.json()).then(d => { MW.d = d; ZG_DA = !!d.da; mwZeichnen(); }).catch(() => {})
      .finally(() => { if (MW.offen) MW.uhr = setTimeout(mwLaden, 1000); });
  }
  function mwWeiter(schl, richtung) {
    if (!schl) return;
    zgPost("/zyn/midiweg", { was: "weiter", schluessel: schl, zurueck: richtung < 0 }).then(j => {
      if (!j.ok) { zeige("⚠ " + (j.fehler || W("ging nicht", "failed"))); return; }
      const z = (MW.d && MW.d.zeilen || []).find(x => x.schluessel === schl);
      zeige("🔀 " + (z ? z.text : schl) + ": " + j.text);
      if (j.stand) { MW.d = j.stand; mwZeichnen(); }
    }).catch(() => zeige("⚠ " + W("Brücke nicht erreichbar", "bridge unreachable")));
  }
  function mwZeichnen() {
    const d = MW.d || {};
    if (!d.da) {
      MW.keys = [];
      teileSetzen(MW.svg, [{ k: "leer", h: '<text x="400" y="170" fill="#a69a8a" font-size="18" text-anchor="middle">' + esc2(d.grund || W("lädt …", "loading …")) + "</text>" },
        { k: "leer2", h: '<text x="400" y="200" fill="#e8b04a" font-size="14" text-anchor="middle">' + W("Bis dahin: MENU → 🎚 Optionen (MIDI-Takt, MIDI-Thru, Kanäle)", "Until then: MENU → Options") + "</text>" }], true);
      teileSetzen(MW.fuss, [{ k: "tipp", h: '<span class="tipp">BACK ' + W("zurück", "back") + "</span>" }]);
      return;
    }
    const b = d.bild, W0 = 800, H = 372, top = 6, unten = H - 40, lx1 = W0 * 0.31, mx0 = W0 * 0.39, mx1 = W0 * 0.62, rx0 = W0 * 0.69, rx1 = W0 - 8;
    /* wählbar: Geräte, Linien, Ziele, Takt, dazu Zeilen ohne eigenes Bild (Takt-Gerät, Kanal rein) als Knöpfe unten */
    const imBild = new Set(b.links.map(e => e.schluessel).concat(b.linien.map(l => l.schluessel), b.rechts.map(e => e.schluessel), ["takt"]));
    const extra = (d.zeilen || []).filter(z => z.schluessel && z.art !== "titel" && !imBild.has(z.schluessel) && (z.schluessel === "takt_geraet" || /kanal_rein$/.test(z.schluessel)));
    const keys = []; b.links.forEach(e => keys.push(e.schluessel)); b.linien.forEach(l => { if (!keys.includes(l.schluessel)) keys.push(l.schluessel); }); b.rechts.forEach(e => keys.push(e.schluessel)); keys.push("takt"); extra.forEach(z => keys.push(z.schluessel));
    MW.keys = keys; if (MW.wahl >= keys.length) MW.wahl = 0;
    const sel = keys[MW.wahl], teile = [], pos = {};
    const n = Math.max(1, b.links.length), kh = Math.min(76, (unten - top - 6 * (n - 1)) / n);
    const karte = (x0, y0, x1, h, e) => {
      const s = e.schluessel === sel, gruen = e.lampe === "gruen";
      teile.push({ k: "k:" + e.id, h: '<g data-mw="' + esc2(e.schluessel) + '" style="cursor:pointer"><rect x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + h + '" rx="12" fill="#16120f" stroke="' + (s ? "#ffd98a" : gruen ? "#e8b04a" : "#2e261f") + '" stroke-width="' + (s ? 3 : 1.5) + '"/>' +
        '<circle cx="' + (x0 + 16) + '" cy="' + (y0 + 15) + '" r="7" fill="' + (e.lampe === "aus" ? "#3a2e24" : zgRgb(e.rgb, e.lampe)) + '"/>' +
        '<text x="' + (x0 + 30) + '" y="' + (y0 + 21) + '" fill="#f3e9d8" font-size="17">' + esc2(e.name) + "</text>" +
        (h > 52 ? '<text x="' + (x0 + 12) + '" y="' + (y0 + h * 0.58) + '" fill="#a69a8a" font-size="11">' + esc2(e.sub) + "</text>" : "") +
        '<text x="' + (x0 + 12) + '" y="' + (y0 + h - 9) + '" fill="#ffd98a" font-size="13">' + esc2(e.kanal_text) + "</text>" +
        '<text x="' + (x1 - 9) + '" y="' + (y0 + h - 9) + '" fill="' + (gruen ? "#3dd68c" : "#a69a8a") + '" font-size="11" text-anchor="end">' + esc2(e.aktiv) + "</text></g>" });
    };
    b.links.forEach((e, i) => { const y0 = top + i * (kh + 6); karte(8, y0, lx1, kh, e); pos[e.id] = [lx1, y0 + kh / 2]; });
    const nr = Math.max(1, b.rechts.length), rh = Math.min(84, (unten - top - 20 * (nr - 1)) / nr), ry = top + Math.max(0, (unten - top - nr * rh - 20 * (nr - 1)) / 2);
    b.rechts.forEach((e, i) => { const y0 = ry + i * (rh + 20); karte(rx0, y0, rx1, rh, e); pos[e.id] = [rx0, y0 + rh / 2]; });
    const my0 = top + (unten - top) * 0.32, my1 = top + (unten - top) * 0.74;
    let nApp = 0;
    b.linien.forEach((li, i) => {
      if (!pos[li.von] || (li.nach !== "app" && !pos[li.nach])) return;
      const [x0, y0] = pos[li.von], f = li.an ? zgRgb(li.rgb, li.farbe) : "#3a2e24", s = li.schluessel === sel, w = (li.an ? 3 : 1.5) + (s ? 2 : 0), da = li.an ? "" : ' stroke-dasharray="5,5"';
      let pts, txt = "";
      if (li.nach === "app") { const ya = Math.min(my1 - 10, my0 + 18 + nApp * 14), xm = lx1 + (mx0 - lx1) * 0.35 + nApp * 7; nApp++; pts = [[x0, y0], [xm, y0], [xm, ya], [mx0, ya]]; }
      else { const [x1, y1] = pos[li.nach], xm = rx0 - 18; pts = [[x0, y0], [xm, y0], [xm, y1], [x1, y1]];
        txt = '<text x="' + ((mx0 + mx1) / 2) + '" y="' + (y0 - 8) + '" fill="' + (li.an ? f : "#a69a8a") + '" font-size="13" text-anchor="middle">' + esc2(li.text) + "</text>"; }
      const p = pts.map(q => q.map(v => Math.round(v * 10) / 10).join(",")).join(" ");
      teile.push({ k: "l:" + i, h: '<g data-mw="' + esc2(li.schluessel) + '" style="cursor:pointer">' + txt + '<polyline points="' + p + '" fill="none" stroke="' + f + '" stroke-width="' + (w + 10) + '" stroke-opacity="0.01"/>' +
        (s ? '<polyline points="' + p + '" fill="none" stroke="#ffd98a" stroke-width="' + (w + 4) + '" stroke-opacity="0.35" pointer-events="none"/>' : "") +
        '<polyline points="' + p + '" fill="none" stroke="' + f + '" stroke-width="' + w + '"' + da + ' pointer-events="none"/></g>' });
    });
    teile.push({ k: "mitte", h: '<g><rect x="' + mx0 + '" y="' + my0 + '" width="' + (mx1 - mx0) + '" height="' + (my1 - my0) + '" rx="16" fill="#2a2014" stroke="#e8b04a" stroke-width="2"/>' +
      '<text x="' + ((mx0 + mx1) / 2) + '" y="' + (my0 + 26) + '" fill="#f3e9d8" font-size="17" text-anchor="middle">' + esc2(b.mitte.name) + "</text>" +
      b.mitte.zeilen.map((z, k) => '<text x="' + ((mx0 + mx1) / 2) + '" y="' + (my0 + 52 + k * 17) + '" fill="' + (k === 1 ? "#e8b04a" : "#a69a8a") + '" font-size="12" text-anchor="middle">' + esc2(z) + "</text>").join("") + "</g>" });
    const tk = b.takt, ft = ZG_FARBE[tk.farbe] || "#a69a8a", ts = sel === "takt";
    teile.push({ k: "takt", h: '<g data-mw="takt" style="cursor:pointer"><rect x="8" y="' + (unten + 4) + '" width="' + (W0 * 0.3 - 8) + '" height="' + (H - unten - 8) + '" rx="12" fill="#1f1915" stroke="' + (ts ? "#ffd98a" : ft) + '" stroke-width="' + (ts ? 3 : 2) + '"/>' +
      '<text x="' + (W0 * 0.155) + '" y="' + (unten + 25) + '" fill="' + ft + '" font-size="14" text-anchor="middle">' + W("Takt: ", "Clock: ") + esc2(tk.wort) + (tk.unter ? " · " + esc2(tk.unter) : "") + "</text></g>" });
    let lgX = W0 * 0.34;                                   // gemessen weiterrücken: die Einträge berühren sich nie
    const lgMess = t => { const c = lgMess.c || (lgMess.c = document.createElement("canvas").getContext("2d")); c.font = "12px system-ui, sans-serif"; return c.measureText(t).width; };
    teile.push({ k: "legende", h: "<g>" + b.legende.map((e, i) => { const x = lgX; lgX += 27 + lgMess(e.text) + 16; return '<line x1="' + x + '" y1="' + (unten + 21) + '" x2="' + (x + 22) + '" y2="' + (unten + 21) + '" stroke="' + zgRgb(e.rgb) + '" stroke-width="3"/><text x="' + (x + 27) + '" y="' + (unten + 25) + '" fill="#a69a8a" font-size="12">' + esc2(e.text) + "</text>"; }).join("") + "</g>" });
    teileSetzen(MW.svg, teile, true);
    const em = MW.el.querySelector(".zgs-kopf em"), vorne = W("vorne: ", "front: ") + b.vorne; if (em.textContent !== vorne) em.textContent = vorne;
    const ft2 = extra.map(z => ({ k: z.schluessel, h: '<button type="button" data-mw="' + esc2(z.schluessel) + '" class="' + (z.schluessel === sel ? "sel" : "") + '">' + esc2(z.text) + ": <b>" + esc2(z.wert) + "</b></button>" }));
    ft2.push({ k: "tipp", h: '<span class="tipp">' + W("Regler 1 / ▲▼ wählen · ◀▶ ändern · SEL weiter · BACK", "knob 1 / ▲▼ select · ◀▶ change · SEL next · BACK") + "</span>" });
    teileSetzen(MW.fuss, ft2);
  }
  function mwWahl(s) { if (!MW.keys.length) return; MW.wahl = (MW.wahl + s + MW.keys.length) % MW.keys.length; mwZeichnen(); const k = MW.keys[MW.wahl], z = (MW.d.zeilen || []).find(x => x.schluessel === k); zeige("➤ " + (z ? z.text + ": " + z.wert : k)); }
  /* Tasten auf der Seite MIDI-Weg – alles andere (PLAY, STOP, F1–F4, ALT …) wirkt weiter wie immer */
  function mwTaste(name, art) {
    if (art === "druck" || art === "los") return MENUE_TASTEN.includes(name);   /* wie jedes Menü: nur Pfeile, SEL, BACK, MENU, Regler 1 */
    const lang = art === "lang";
    if (name === "BACK") { if (lang) return false; mwZu(); return true; }
    if (name === "MENU") { mwZu(); if (PULT) zpMenue(); else modusMenue(); return true; }
    if (name === "UP" || name === "DOWN") { mwWahl(name === "UP" ? -1 : 1); return true; }
    if (name === "LEFT" || name === "RIGHT") { mwWeiter(MW.keys[MW.wahl], name === "LEFT" ? -1 : 1); return true; }
    if (name === "SEL" || name === "DREH1") { mwWeiter(MW.keys[MW.wahl], 1); return true; }
    return false;
  }
  function mwDreh(nr, d) { if (nr === MENUE_REGLER) { mwWahl(d > 0 ? 1 : -1); return true; } return false; }   /* Regler 2–4 wirken wie auf der Seite darunter */

  /* ---------- ✅ Bühnen-Check: ein Tipp prüft die ganze Kette, Urteil groß, ein Satz „Was tun“ ---------- */
  const CKS = { el: null, d: null, uhr: 0, offen: false };
  function checkOeffnen() {
    if (ZG_DA === false) { checkMenue(); return; }        /* ohne Bibliothek: der bisherige Auftritts-Check */
    if (!CKS.el) {
      CKS.el = zgSeiteBauen("zgs-ck", '<div class="ck-urteil" style="--f:#a69a8a"></div><div class="ck-punkte"></div><div class="ck-was"></div><div class="zgs-fuss"><span class="tipp">' +
        W("PLAY = nochmal · F1 = klingt · F2 = nicht · BACK = zurück", "PLAY = again · F1 = sounds · F2 = silent · BACK = back") + "</span></div>");
      CKS.el.addEventListener("click", e => { const b = e.target.closest("[data-ck]"); if (!b) return; const w = b.dataset.ck; if (w === "start") ckStart(); else ckAntwort(w === "ja"); });
    }
    menueZu(); mwZu(); CKS.offen = true; CKS.el.classList.add("an"); ledsMelden();
    ckLaden(true);
  }
  function ckZu() { if (!CKS.offen) return; CKS.offen = false; clearTimeout(CKS.uhr); if (CKS.el) CKS.el.classList.remove("an"); ledsMelden(); }
  function ckStart() { zgPost("/zyn/check", { was: "start" }).then(j => { if (!j.ok) { zeige("⚠ " + (j.fehler || "")); if (/Bibliothek/.test(j.fehler || "")) { ckZu(); checkMenue(); } return; } if (j.check) { CKS.d = j.check; ckZeichnen(); } ckLaden(); }).catch(() => {}); }
  function ckAntwort(klingt) { zgPost("/zyn/check", { was: "antwort", klingt }).then(j => { zeige(klingt ? "✓ " + W("klingt", "sounds") : "✗ " + W("klingt nicht", "silent"), null, j.text); if (j.check) { CKS.d = j.check; ckZeichnen(); } }).catch(() => {}); }
  function ckLaden(starten) {
    clearTimeout(CKS.uhr);
    if (!CKS.offen) return;
    fetch("/zyn/check", { cache: "no-store" }).then(r => r.json()).then(j => {
      if (!j.buehne) { ZG_DA = false; ckZu(); checkMenue(); return; }
      CKS.d = j.buehne; ckZeichnen();
      if (starten && !CKS.d.laeuft) ckStart();
    }).catch(() => {}).finally(() => { if (CKS.offen) CKS.uhr = setTimeout(ckLaden, CKS.d && CKS.d.laeuft ? 700 : 2000); });
  }
  function ckZeichnen() {
    const c = CKS.d; if (!c || !CKS.el) return;
    const u = c.urteil || {}, f = ZG_FARBE[u.stufe] || "#a69a8a", zeichen = { gruen: "✓", rot: "✗", laeuft: "…", offen: "·" }[u.stufe] || "?";
    const ue = CKS.el.querySelector(".ck-urteil");
    ue.style.setProperty("--f", f);
    teileSetzen(ue, [{ k: "z", h: '<span class="ck-zeichen">' + zeichen + "</span>" },
      { k: "t", h: "<div><b>" + esc2(u.titel || "") + "</b><small>" + esc2(u.satz || "") + "</small></div>" },
      { k: "p", h: '<div class="ck-play" data-ck="start">PLAY = ' + W("nochmal", "again") + "<small>" + W("geprüft für: Barden Beats", "checked for: Barden Beats") + (c.zeit ? " · " + esc2(c.zeit) : "") + "</small></div>" }]);
    teileSetzen(CKS.el.querySelector(".ck-punkte"), (c.punkte || []).map(p => { const pf = ZG_FARBE[p.stufe] || "#a69a8a";
      return { k: p.id, h: '<div class="ck-p" style="--f:' + pf + '"><span class="ck-zeichen">' + esc2(p.zeichen || "·") + "</span><b>" + esc2(p.titel) + "</b><small>" + esc2(p.satz || "") + "</small>" +
        (p.id === "testnote" && p.stufe === "wartet" ? '<span class="ck-ja"><button type="button" data-ck="ja" class="ja">F1 ' + W("klingt", "sounds") + '</button><button type="button" data-ck="nein" class="nein">F2 ' + W("nicht", "silent") + "</button></span>" : "") + "</div>" }; }));
    const was = u.was_tun || (u.stufe === "gruen" ? W("Alles bereit – viel Spaß!", "All set – have fun!") : u.stufe === "laeuft" ? W("Läuft – schlag die Handpan an, wenn es gelb wird.", "Running – strike the handpan when it turns yellow.") : W("PLAY drücken: prüfen", "press PLAY to check"));
    teileSetzen(CKS.el.querySelector(".ck-was"), [{ k: "w", h: "<div><small>" + W("WAS TUN", "WHAT TO DO") + "</small><div>" + esc2(was) + "</div></div>" }]);
  }
  function ckTaste(name, art) {
    if (art === "druck" || art === "los") return ["PLAY", "F1", "F2", "BACK", "MENU"].includes(name);
    if (name === "BACK") { if (art === "lang") return false; ckZu(); return true; }
    if (name === "MENU") { ckZu(); if (PULT) zpMenue(); else modusMenue(); return true; }
    if (name === "PLAY") { ckStart(); zeige("✅ " + W("Bühnen-Check läuft …", "Stage check running …")); return true; }
    if (name === "F1" || name === "F2") { if (CKS.d && CKS.d.wartet) ckAntwort(name === "F1"); return true; }
    return false;
  }
  function zgLeds(f) {
    if (MW.offen || CKS.offen) fensterLeds(f);
    if (MW.offen) { ["UP", "DOWN", "LEFT", "RIGHT"].forEach(n => { f[n] = "#c88a20"; }); f.SEL = "#fff0c0"; f.BACK = "#ff5a18"; f.MENU = "#c88a20"; }
    if (CKS.offen) { const w = CKS.d && CKS.d.wartet; f.PLAY = "#30d050"; f.F1 = w ? "#30ff70" : "#0a3014"; f.F2 = w ? "#ff2020" : "#300808"; f.F3 = f.F4 = "#000000"; f.BACK = "#ff5a18"; f.MENU = "#c88a20"; }
  }
  /* zentral vor jeder anderen Tastenwirkung: Seiten MIDI-Weg/Check und REC halten */
  /* ADMIN + REC (seit 1.18, globale Regel aller Apps): Aufnahme nur, wenn ADMIN (Taste oben links, „OPT / ADMIN“ = MENU)
     und REC zusammen 5 s gehalten werden – Reihenfolge egal. ADMIN öffnet danach kein Menü. */
  let adminUnten = false, adminBenutzt = false, recUnten = false;
  const recHinweis = () => zeige("⏺ " + W("Aufnahme: ADMIN + REC 5 s halten", "Recording: hold ADMIN + REC for 5 s"), null, W("REC allein halten = 🎙 sprechen · REC allein nimmt nie auf", "hold REC alone = 🎙 speak · REC alone never records"));
  function zgTaste(name, art) {
    if (name === "MENU") {
      if (art === "druck") {
        adminUnten = true; adminBenutzt = false;
        if (recUnten && !(recHalt && recHalt.laeuft)) { adminBenutzt = true; sprAbbruch(); recHaltStart(); return true; }
      } else if (art === "los") {
        adminUnten = false;
        if (recHalt && recHalt.laeuft) recHaltAbbruch();
        if (adminBenutzt) return true;
      } else if (adminBenutzt) { adminBenutzt = false; return true; }     /* kurz/lang nach ADMIN + REC: kein Menü */
    }
    if (recFunktion(name)) {
      if (art === "druck") { recUnten = true; if (adminUnten) { adminBenutzt = true; recHaltStart(); } else if (name === "REC" && !alt) sprStart(); }
      else if (art === "los") { recUnten = false; if (recHalt && recHalt.laeuft) recHaltAbbruch(); else if (SPR && SPR.spricht) sprEnde(); else if (!adminBenutzt) recHinweis(); }
      return true;
    }
    if (art === "druck" && recHalt && recHalt.laeuft) recHaltAbbruch();       /* eine andere Taste bricht ab */
    if (MW.offen && mwTaste(name, art)) return true;
    if (CKS.offen && ckTaste(name, art)) return true;
    return false;
  }


  /* ===================== 🎙 Zuhören: die Bühne hört zu (seit 1.20) =====================
     Erkannt wird im Hör-Dienst der Brücke (imres_hoeren.py, eigener gedrosselter Prozess), ausgewertet in sprache/sprache.js.
     Hier: Einstellungen (Menü „🎙 Zuhören“), REC halten = sprechen, 🎙 in der Leiste, Vorschläge (SEL übernimmt), Licht und Echo. */
  var SPR = { e: null, zustand: {}, hoert: false, spricht: false, sprechAb: 0, vorschlaege: [], vorschlagT: 0, eingerichtet: false, dauertest: false, versuche: 0 };
  const SPR_STIMME = { alle: W("alle Stimmen", "all voices"), stimme1: W("Stimme 1 · Barradin", "Voice 1 · Barradin"), stimme2: W("Stimme 2 · Friedrich", "Voice 2 · Friedrich"),
    stimme3: W("Stimme 3 · Echo", "Voice 3 · Echo"), stimme4: W("Stimme 4 · Ezekiel", "Voice 4 · Ezekiel") };
  const SPR_ZUHOEREN = { aus: W("aus", "off"), halten: W("nur REC halten", "only hold REC"), dauernd: W("dauernd", "always") };
  const sprPost = (url, d) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d || {}) }).then(r => r.json()).catch(() => ({}));
  (function () {
    const st = document.createElement("style");
    st.textContent = ".zyn-mic{opacity:.45}.zyn-mic.bereit{opacity:.85}.zyn-mic.hoert{opacity:1;color:#3dd68c;text-shadow:0 0 8px #3dd68c}" +
      ".zyn-mic.fehler{opacity:1;color:#e5484d}.zyn-gehoert{position:fixed;right:8px;top:30px;z-index:2147483000;max-width:46vw;font:500 12px/1.3 system-ui,sans-serif;color:#a69a8a;" +
      "background:rgba(11,9,8,.82);border-radius:8px;padding:3px 8px;opacity:0;transition:opacity .3s;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.zyn-gehoert.an{opacity:1}" +
      ".zyn-vorschlag{position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:2147483100;display:flex;flex-direction:column;gap:6px;max-width:88vw;opacity:0;pointer-events:none;transition:opacity .25s}" +
      ".zyn-vorschlag.an{opacity:1;pointer-events:auto}.zyn-vorschlag button{min-height:44px;border-radius:12px;border:1px solid #e8b04a;background:rgba(34,27,21,.96);color:#f3e9d8;" +
      "font:600 15px/1.2 system-ui,sans-serif;padding:6px 14px;text-align:left}.zyn-vorschlag button.erst{border-color:#ffd98a;box-shadow:0 0 0 1px #ffd98a inset}" +
      ".zyn-vorschlag small{display:block;font-weight:400;font-size:11px;color:#a69a8a}.zyn-spr button{min-height:44px}";
    document.head.appendChild(st);
  })();
  const sprGehoertEl = document.createElement("div"); sprGehoertEl.className = "zyn-gehoert"; document.body.appendChild(sprGehoertEl);
  const sprVorEl = document.createElement("div"); sprVorEl.className = "zyn-vorschlag"; document.body.appendChild(sprVorEl);
  let sprGehoertT = 0;
  function sprGehoert(text) {
    if (!text || !SPR.e || SPR.e.gehoertZeigen === false) return;
    sprGehoertEl.textContent = "🎙 " + text; sprGehoertEl.classList.add("an");
    clearTimeout(sprGehoertT); sprGehoertT = setTimeout(() => sprGehoertEl.classList.remove("an"), 3000);
  }
  function sprMicKlasse() {
    if (!SPR.e || SPR.e.zuhoeren === "aus") return "";
    const f = SPR.zustand && SPR.zustand.fehler;
    return f && f !== "drosselt" ? "fehler" : (SPR.hoert || SPR.spricht) ? "hoert" : SPR.eingerichtet ? "bereit" : "";
  }
  function sprLaden() {
    return fetch("/zyn/sprache", { cache: "no-store" }).then(r => r.json()).then(j => {
      if (!j || !j.einstellungen) return null;
      SPR.e = j.einstellungen; SPR.zustand = j.zustand || {}; SPR.eingerichtet = !!SPR.zustand.eingerichtet; SPR.eingaenge = j.eingaenge || [];
      sprAnschalten(); leisteZeichnen(); return j;
    }).catch(() => null);
  }
  /* die Sprachsteuerung der Seite auf den Hör-Dienst legen (Bühnen-Pult lädt sie dafür, die Klangwelten laden sie selbst) */
  function sprAnschalten() {
    if (!SPR.e || SPR.e.zuhoeren === "aus") return;
    if (window.ImresSprache && window.ImresSprache.zurBruecke) { window.ImresSprache.zurBruecke(); sprHaken(); return; }
    if (SEITE === "buehne" && window.ImresPult && window.ImresPult.spracheLaden) { window.ImresPult.spracheLaden(); setTimeout(sprHaken, 1500); return; }
    if (SPR.versuche++ < 20) setTimeout(sprAnschalten, 1500);
  }
  function sprHaken() {
    if (!window.ImresSprache || !window.ImresSprache.haken) { if (SPR.versuche++ < 20) setTimeout(sprHaken, 1000); return; }
    window.ImresSprache.haken({ nurProtokoll: () => SPR.dauertest });
  }
  function sprEreignis(e) {
    const war = sprMicKlasse();
    if (e.unterart === "zustand") { SPR.hoert = !!e.hoert; SPR.zustand = Object.assign({}, SPR.zustand, { fehler: e.fehler || null, last: e.last }); if (e.dauertest != null) SPR.dauertest = !!e.dauertest; }
    else if (e.unterart === "teil") sprGehoert(e.text + " …");
    else if (e.unterart === "satz" && !e.frei) sprGehoert(e.text);
    else if (e.unterart === "stand") sprLaden();
    else if (e.unterart === "pegel" && EH && (EH.phase === "still" || EH.phase === "lesen")) EH.pegel.push(e.db);
    if (window.ImresSprache && window.ImresSprache.vonBruecke) window.ImresSprache.vonBruecke(e);
    if (sprMicKlasse() !== war) leisteZeichnen();
  }
  /* REC halten = sprechen (Aufnahme bleibt ADMIN + REC 5 s) */
  function sprStart() {
    if (!SPR.e || SPR.e.zuhoeren === "aus") return false;
    if (!SPR.eingerichtet) { zeige("🎙 " + W("Zuhören ist noch nicht eingerichtet", "Listening is not set up yet"), null, W("MENU → 🎙 Zuhören → einrichten", "MENU → 🎙 Listening → set up")); return false; }
    SPR.spricht = true; SPR.sprechAb = performance.now();
    sprPost("/zyn/sprache/taste", { was: "halten" });
    if (SPR.e.ducken) kulFaktor(.4);
    zeige("🎙 " + W("Hört zu …", "Listening …"), null, W("REC loslassen = auswerten", "release REC = evaluate"));
    leisteZeichnen(); return true;
  }
  function sprEnde() {
    if (!SPR.spricht) return;
    const kurz = performance.now() - SPR.sprechAb < 450;
    SPR.spricht = false; if (SPR.e && SPR.e.ducken) kulFaktor(1);
    sprPost("/zyn/sprache/taste", { was: "los", verwerfen: kurz });
    if (kurz) recHinweis();
    leisteZeichnen();
  }
  function sprAbbruch() {
    if (!SPR.spricht) return;
    SPR.spricht = false; if (SPR.e && SPR.e.ducken) kulFaktor(1);
    sprPost("/zyn/sprache/taste", { was: "los", verwerfen: true }); leisteZeichnen();
  }
  /* Vorschläge („nur vorschlagen“, Mindestabstand, zweiter Hinweis): oben einblenden, SEL oder Tipp übernimmt */
  function sprVorschlagZeigen(liste) {
    SPR.vorschlaege = (liste || []).slice(-3);
    sprVorEl.innerHTML = SPR.vorschlaege.slice().reverse().map((v, i) => '<button type="button" data-spv="' + (SPR.vorschlaege.length - 1 - i) + '"' + (i === 0 ? ' class="erst"' : "") + ">💡 " + esc2(v.text) +
      "<small>" + (i === 0 ? W("SEL = übernehmen · ", "SEL = take · ") : "") + esc2(v.grund || W("Vorschlag", "suggestion")) + "</small></button>").join("");
    sprVorEl.classList.toggle("an", SPR.vorschlaege.length > 0);
    clearTimeout(SPR.vorschlagT); SPR.vorschlagT = setTimeout(sprVorschlagWeg, 12000);
    ledsMelden();
  }
  function sprVorschlagWeg() { SPR.vorschlaege = []; sprVorEl.classList.remove("an"); clearTimeout(SPR.vorschlagT); ledsMelden(); }
  function sprVorschlagNehmen(i) {
    const v = SPR.vorschlaege[i]; if (!v) return;
    sprVorschlagWeg(); try { v.tun(); } catch (_) {}
    echoZeigen("SEL", "💡 " + v.text, "#3dd68c");
  }
  sprVorEl.addEventListener("click", e => { const b = e.target.closest("[data-spv]"); if (b) sprVorschlagNehmen(+b.dataset.spv); });
  window.addEventListener("imres-sprache-vorschlag", e => sprVorschlagZeigen(e.detail));
  window.addEventListener("imres-sprache-zeige", e => { const t = e.detail && e.detail.text; if (!t || e.detail.hoeren) return; if (/^✓ /.test(t)) echoZeigen("🎙", t.slice(2), "#3dd68c"); else sprGehoert(t); });
  /* Einstellungen (eine flache Liste, SEL schaltet weiter) */
  function sprSetzen(neu, fokusK) {
    return sprPost("/zyn/sprache", { einstellungen: neu }).then(j => { if (j && j.einstellungen) SPR.e = j.einstellungen; sprAnschalten(); leisteZeichnen(); if (fokusK) spracheMenue(fokusK); });
  }
  /* „system:capture_2“ → „Eingang 2“; leer = automatisch */
  function sprEingangName(p) {
    if (!p) return W("automatisch", "automatic");
    const i = (SPR.eingaenge || []).indexOf(p);
    return i >= 0 ? W("Eingang ", "Input ") + (i + 1) : p.replace(/^system:/, "");
  }
  function spracheMenue(fokusK) {
    if (!SPR.e) { sprLaden().then(j => { if (j) spracheMenue(fokusK); else zeige("🎙 " + W("Brücke antwortet nicht", "Bridge not answering")); }); return; }
    const e = SPR.e, an = v => v ? "✅ " + W("an", "on") : "⬜ " + W("aus", "off"), z = SPR.zustand || {};
    const zeile = (k, titel, wert, unter) => '<button type="button" data-zm="s:' + k + '"><span>' + titel + (wert != null ? ": <b>" + wert + "</b>" : "") + "</span>" + (unter ? "<small>" + unter + "</small>" : "") + "</button>";
    const h = "<h3>🎙 " + W("Zuhören", "Listening") + '</h3><div class="reihe zyn-opt zyn-spr">' +
      (!SPR.eingerichtet ? zeile("einrichten", "⬇ " + W("Zuhören einrichten", "Set up listening"), null, W("Spracherkenner fürs Gerät (≈ 60 MB, einmalig, braucht Internet) – danach geht alles ohne Netz", "speech recogniser (≈ 60 MB, once, needs internet) – afterwards fully offline")) : "") +
      (z.fehler === "pausiert" ? zeile("neu", "⚠ " + W("Zuhören pausiert – neu versuchen", "Listening paused – retry"), null, W("der Hör-Dienst ist dreimal ausgestiegen; der Ton war nie betroffen", "the listener stopped three times; sound was never affected")) : "") +
      zeile("zuhoeren", "🎙 " + W("Zuhören", "Listening"), SPR_ZUHOEREN[e.zuhoeren], W("REC halten = sprechen geht immer, außer bei „aus“", "hold REC = speak works unless “off”")) +
      zeile("eingang", "🎤 " + W("Mikro-Eingang", "Mic input"), sprEingangName(e.eingang), W("SEL = nächster Eingang · automatisch = der erste", "SEL = next input · automatic = the first one")) +
      zeile("verhalten", "🤖 " + W("Bei Erkanntem", "When recognised"), e.verhalten === "vorschlagen" ? W("nur vorschlagen (SEL übernimmt)", "only suggest (SEL takes it)") : W("selbst wechseln", "switch by itself")) +
      zeile("empf", "🎚 " + W("Wechsel-Empfindlichkeit", "Switching sensitivity"), e.empf + " %", W("höher = wechselt schon bei unsicheren Wörtern", "higher = switches on less certain words")) +
      zeile("abstandS", "⏳ " + W("Mindestabstand Ortswechsel", "Minimum gap between places"), e.abstandS + " s", W("früher kommt nur ein Vorschlag (REC halten wirkt immer sofort)", "sooner only a suggestion (holding REC is always immediate)")) +
      zeile("zweiterHinweis", "✌ " + W("Unsichere Orte erst beim zweiten Hinweis", "Uncertain places only on a second hint"), an(e.zweiterHinweis)) +
      zeile("gehoertZeigen", "💬 " + W("Gehörtes anzeigen", "Show what was heard"), an(e.gehoertZeigen)) +
      zeile("ducken", "🔉 " + W("Kulisse leiser beim Sprechen (REC)", "Backdrop quieter while speaking (REC)"), an(e.ducken)) +
      zeile("stimme", "🗣 " + W("Stimmprofil", "Voice profile"), SPR_STIMME[e.stimme] || e.stimme) +
      zeile("einhoeren", "🎤 " + W("Stimme anlernen (Einhör-Runde)", "Train voice (listening round)"), null, SPERRE ? W("im Auftritts-Modus gesperrt", "locked in performance mode") : W("ca. 12 min, unterbrechbar – danach versteht die Bühne dich deutlich besser", "about 12 min, can be paused – afterwards the stage understands you much better")) +
      zeile("satz", "➕ " + W("Jetzige Mischung als Satz", "Current mix as a sentence"), null, W("REC halten und den Satz sagen – startet künftig genau das", "hold REC and say the sentence – it will start exactly this")) +
      zeile("protokoll", "📜 " + W("Gehört", "Heard"), null, W("was die Bühne zuletzt gehört und ausgelöst hat", "what the stage last heard and did")) +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>";
    const zyk = (k, l) => l[(l.indexOf(e[k]) + 1) % l.length];
    const a = { zu: menueZu,
      "s:zuhoeren": () => sprSetzen({ zuhoeren: zyk("zuhoeren", ["dauernd", "halten", "aus"]) }, "zuhoeren"),
      "s:eingang": () => { const l = [""].concat(SPR.eingaenge || []); sprSetzen({ eingang: l[(l.indexOf(e.eingang || "") + 1) % l.length] }, "eingang"); },
      "s:verhalten": () => sprSetzen({ verhalten: zyk("verhalten", ["selbst", "vorschlagen"]) }, "verhalten"),
      "s:empf": () => sprSetzen({ empf: zyk("empf", [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) }, "empf"),
      "s:abstandS": () => sprSetzen({ abstandS: zyk("abstandS", [0, 5, 10, 15, 20, 30, 45, 60, 90, 120]) }, "abstandS"),
      "s:zweiterHinweis": () => sprSetzen({ zweiterHinweis: !e.zweiterHinweis }, "zweiterHinweis"),
      "s:gehoertZeigen": () => sprSetzen({ gehoertZeigen: !e.gehoertZeigen }, "gehoertZeigen"),
      "s:ducken": () => sprSetzen({ ducken: !e.ducken }, "ducken"),
      "s:stimme": () => sprSetzen({ stimme: zyk("stimme", Object.keys(SPR_STIMME)) }, "stimme"),
      "s:neu": () => { sprPost("/zyn/sprache/taste", { was: "neu_versuchen" }).then(() => sprLaden()).then(() => spracheMenue()); },
      "s:einrichten": () => { if (typeof sprEinrichten === "function") sprEinrichten(); },
      "s:einhoeren": () => { if (SPERRE) { gesperrt(); return; } if (typeof einhoerenStarten === "function") einhoerenStarten(); },
      "s:satz": () => { if (typeof mischungAlsSatz === "function") mischungAlsSatz(); },
      "s:protokoll": () => sprProtokoll()
    };
    const m = menue(h, a); menueArt = "sprache";
    if (fokusK) { const b = m.querySelector('[data-zm="s:' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }
  /* „Zuhören einrichten“: imres-modus sprache-einrichten in der Brücke, Fortschritt im Bild (Musik spielt weiter) */
  function sprEinrichten() {
    if (SPERRE) { gesperrt(); return; }
    menueZu();
    sprPost("/zyn/sprache/einrichten", { starten: true }).then(j => {
      if (!j || !j.ok) { zeige("🎙 " + ((j && j.fehler) || W("Einrichten geht gerade nicht", "Setup not possible right now"))); return; }
      const t = setInterval(() => sprPost("/zyn/sprache/einrichten", {}).then(k => {
        if (!k || !k.ok) return;
        if (k.fertig) { clearInterval(t); SPR.eingerichtet = true; zeige("🎙 " + W("Zuhören ist eingerichtet", "Listening is set up"), 1, W("REC halten = sprechen · MENU → 🎙 Zuhören → Stimme anlernen", "hold REC = speak · MENU → 🎙 Listening → train voice")); sprLaden(); return; }
        if (!k.laeuft) { clearInterval(t); zeige("⚠ " + (k.fehler || W("Einrichten abgebrochen", "Setup stopped")), null, W("MENU → 🎙 Zuhören → nochmal einrichten", "MENU → 🎙 Listening → set up again")); return; }
        zeige("⬇ " + W("Zuhören einrichten", "Setting up listening") + " · " + (k.text || "…"), k.anteil, k.schritt ? W("Schritt ", "Step ") + k.schritt + "/" + k.von : "");
      }), 1000);
    });
  }
  function sprProtokoll() {
    fetch("/zyn/sprache", { cache: "no-store" }).then(r => r.json()).then(j => {
      const l = (j.protokoll || []).slice(-40).reverse();
      const zeile = (p, i) => '<button type="button" data-zm="p:' + i + '"><span>' + esc2(p.t || "") + " · „" + esc2(p.text || "") + "“</span><small>" +
        esc2((p.tun || []).length ? "✓ " + p.tun.join(" · ") : (p.vorschlag || []).length ? "💡 " + p.vorschlag.join(" · ") : "– " + ((p.verworfen || []).join(" · ") || W("kein Stichwort", "no keyword"))) + "</small></button>";
      menue("<h3>📜 " + W("Gehört", "Heard") + '</h3><div class="reihe zyn-opt zyn-spr">' + (l.length ? l.map(zeile).join("") : '<p class="hinweis">' + W("Noch nichts gehört.", "Nothing heard yet.") + "</p>") +
        '<button type="button" data-zm="zurueck">‹ ' + W("Zurück", "Back") + "</button></div>", { zurueck: () => spracheMenue("protokoll") });
      menueArt = "sprache-protokoll";
    }).catch(() => {});
  }
  /* Regler: „gedrückt halten + drehen“ kann sie auf jeden Regler legen; drücken = Grundwert */
  const sprRegler = (k, name, lo, hi, schritt, grund, einheit) => ({ name, lo, hi, schritt, druck: "null", drucktext: W("drücken: ", "push: ") + grund + einheit,
    lies: () => (SPR.e && SPR.e[k] != null ? SPR.e[k] : grund), text: v => Math.round(v) + einheit,
    setz: gedrosselt0(v => { if (SPR.e) SPR.e[k] = v; sprPost("/zyn/sprache", { einstellungen: { [k]: Math.round(v) } }); }, 250),
    aktion: () => { if (SPR.e) SPR.e[k] = grund; sprPost("/zyn/sprache", { einstellungen: { [k]: grund } }); zeige(name + " · " + grund + einheit); } });
  function gedrosselt0(f, ms) { let t = 0, letzt = null; return v => { letzt = v; if (t) return; t = setTimeout(() => { t = 0; f(letzt); }, ms); }; }
  setTimeout(sprLaden, 1200);


  /* ===================== 🎤 Einhör-Runde: die eigene Stimme anlernen (seit 1.20) =====================
     Vier Teile, ca. 12 min, unterbrechbar (der Stand liegt in der Brücke): 1 Raum (15 s still, 15 s vorlesen) ·
     2 Stichwörter (≈ 80, je 2×, bei Fehlschlag ein 3. Mal) · 3 Überleitungen (≈ 30, je 1×) · 4 Störprobe (60 s frei erzählen).
     Nichts wird dabei ausgelöst. Am Ende rechnet die Brücke das Profil (sprach_profil.py) und übernimmt es nur, wenn es besser ist. */
  var EH = null;
  const EH_TEIL = [W("Raum", "Room"), W("Stichwörter", "Keywords"), W("Überleitungen", "Transitions"), W("Störprobe", "Noise test")];
  const EH_TEXT = W("Die Gefährten verlassen am Morgen das Dorf. Der Weg führt über den Fluss in den dunklen Wald, wo sie am Abend ein Lager aufschlagen und sich am Feuer Geschichten erzählen.",
    "The companions leave the village in the morning. The road leads across the river into the dark forest, where they set up camp in the evening and tell stories by the fire.");
  const ehZeit = s => s * 1000 * (window.__ehSchnell || 1);
  function ehListen() {
    if (window.__ehListen) return JSON.parse(JSON.stringify(window.__ehListen));   /* nur Tests: kurze Runde */
    /* dieselben Listen wie auf der Webseite (sprache/einhoeren-kern.js) */
    return window.ImresEinhoeren.listen(window.ImresWortschatz, window.ImresUeberleitungen, k => (window.ImresSprache && window.ImresSprache.sprechform(k)) || k);
  }
  const ehEl = document.createElement("div"); ehEl.className = "zyn-einhoeren"; ehEl.hidden = true;
  ehEl.innerHTML = '<div class="eh-kopf"></div><div class="eh-balken"><b></b></div><div class="eh-wort"></div><div class="eh-stand"></div><div class="eh-punkte"></div>' +
    '<div class="eh-knoepfe"><button type="button" data-eh="weiter">✓ ' + W("Weiter", "Next") + " <small>SEL</small></button>" +
    '<button type="button" data-eh="nochmal">↺ ' + W("Nochmal", "Again") + " <small>BACK</small></button>" +
    '<button type="button" data-eh="pause">⏸ ' + W("Pause", "Pause") + " <small>ALT + BACK</small></button></div>";
  document.body.appendChild(ehEl);
  (function () {
    const st = document.createElement("style");
    st.textContent = ".zyn-einhoeren{position:fixed;inset:0;z-index:2147483300;background:rgba(11,9,8,.97);color:#f3e9d8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:system-ui,sans-serif;padding:16px}" +
      ".zyn-einhoeren[hidden]{display:none}.eh-kopf{font-size:14px;color:#a69a8a}.eh-balken{width:70%;height:6px;background:#3a2e24;border-radius:3px;overflow:hidden}.eh-balken b{display:block;height:100%;background:#e8b04a;width:0;transition:width .4s}" +
      ".eh-wort{font-size:42px;font-weight:700;text-align:center;max-width:92%;line-height:1.15}.eh-wort.lang{font-size:20px;font-weight:500;color:#ffd98a}.eh-stand{font-size:16px;color:#a69a8a;min-height:22px;text-align:center}" +
      ".eh-stand.ok{color:#3dd68c}.eh-stand.nein{color:#e5484d}.eh-punkte{font-size:20px;letter-spacing:6px;min-height:24px}.eh-knoepfe{display:flex;gap:10px}" +
      ".eh-knoepfe button{min-height:48px;padding:6px 16px;border-radius:12px;border:1px solid #e8b04a;background:#221b15;color:#f3e9d8;font:600 15px system-ui}.eh-knoepfe small{display:block;font-size:10px;color:#a69a8a}" +
      ".eh-ergebnis{font-size:15px;text-align:center;line-height:1.5}";
    document.head.appendChild(st);
  })();
  const ehQ = s => ehEl.querySelector(s);
  function ehStand(text, art) { const e = ehQ(".eh-stand"); e.textContent = text; e.className = "eh-stand" + (art ? " " + art : ""); }
  function ehZeichnen() {
    if (!EH) return;
    const t = EH.teil, n = t === 1 ? EH.listen.woerter.length : t === 2 ? EH.listen.saetze.length : 1;
    const gesamt = (t + (t === 1 || t === 2 ? EH.i / Math.max(1, n) : EH.anteil || 0)) / 4;
    ehQ(".eh-kopf").textContent = "🎤 " + W("Stimme anlernen", "Train voice") + " · " + (SPR_STIMME[EH.stimme] || EH.stimme) + " · " + W("Teil ", "Part ") + (t + 1) + "/4 " + EH_TEIL[t] +
      (t === 1 || t === 2 ? " · " + Math.min(EH.i + 1, n) + "/" + n : "");
    ehQ(".eh-balken b").style.width = Math.round(gesamt * 100) + "%";
    ehQ(".eh-punkte").textContent = (EH.takes || []).map(x => x.ok ? "●" : "○").join(" ");
  }
  const ehSprich = () => SPR.e && SPR.e.zuhoeren === "dauernd" ? W("Sag es jetzt – deutlich, wie am Spieltisch", "Say it now – clearly, like at the table") : W("REC halten und sagen", "Hold REC and say it");
  function einhoerenStarten() {
    if (!window.ImresSprache || !window.ImresSprache.bruecke || !window.ImresWortschatz || !window.ImresEinhoeren) { zeige("🎤 " + W("Sprache noch nicht bereit", "Speech not ready yet"), null, W("„Zuhören“ einschalten und kurz warten", "switch on “Listening” and wait a moment")); return; }
    const stimme = (SPR.e && SPR.e.stimme) || "alle";
    sprPost("/zyn/sprache/einhoeren", { was: "start", stimme }).then(j => {
      if (!j || !j.ok) { zeige("🎤 " + ((j && j.fehler) || W("geht gerade nicht", "not possible right now"))); return; }
      const r = j.runde || {}, listen = ehListen(), fertigW = new Set((r.woerter || []).map(x => x.ziel)), fertigS = new Set((r.saetze || []).map(x => x.ziel));
      EH = { stimme, listen, teil: 0, i: 0, takes: [], anteil: 0, pegel: [], phase: "", uhr: 0, warte: null };
      /* fortsetzen, wo die Runde aufgehört hat */
      if ((r.raum || {}).ruhe && r.raum.ruhe.length) EH.teil = 1;
      if (EH.teil === 1) { EH.i = listen.woerter.findIndex(x => !fertigW.has(x)); if (EH.i < 0) { EH.teil = 2; EH.i = 0; } }
      if (EH.teil === 2) { EH.i = listen.saetze.findIndex(x => !fertigS.has(x.text)); if (EH.i < 0) { EH.teil = 3; EH.i = 0; } }
      if (EH.teil === 3 && (r.stoer || []).length) EH.teil = 4;
      menueZu(); ehEl.hidden = false;
      window.ImresSprache.einhoeren(true, ehSatz);
      sprPost("/zyn/sprache/taste", { was: "pegel_an" });
      ehTeil();
    });
  }
  function ehTeil() {
    if (!EH) return;
    clearTimeout(EH.uhr); EH.takes = []; EH.saetze = [];
    if (EH.teil === 0) {
      EH.phase = "still"; EH.pegel = []; ehQ(".eh-wort").className = "eh-wort"; ehQ(".eh-wort").textContent = "🤫";
      ehStand(W("15 s ganz still sein – der Raum wird gemessen", "Stay quiet for 15 s – measuring the room"));
      EH.ruhe = []; EH.anteil = 0; ehZeichnen();
      EH.uhr = setTimeout(() => {
        EH.phase = "lesen"; EH.ruhe = EH.pegel; EH.pegel = []; EH.anteil = .5;
        ehQ(".eh-wort").className = "eh-wort lang"; ehQ(".eh-wort").textContent = EH_TEXT;
        ehStand(W("Jetzt in normaler Lautstärke vorlesen (15 s)", "Now read this aloud at normal volume (15 s)")); ehZeichnen();
        EH.uhr = setTimeout(() => {
          sprPost("/zyn/sprache/einhoeren", { was: "probe", stimme: EH.stimme, teil: "raum", eintrag: { ruhe: EH.ruhe, sprache: EH.pegel } });
          EH.teil = 1; EH.i = 0; ehTeil();
        }, ehZeit(15));
      }, ehZeit(15));
      return;
    }
    if (EH.teil === 1 || EH.teil === 2) {
      const l = EH.teil === 1 ? EH.listen.woerter : EH.listen.saetze;
      if (EH.i >= l.length) { EH.teil++; EH.i = 0; ehTeil(); return; }
      const ziel = EH.teil === 1 ? l[EH.i] : l[EH.i].text;
      ehQ(".eh-wort").className = EH.teil === 1 ? "eh-wort" : "eh-wort lang"; ehQ(".eh-wort").textContent = "„" + ziel + "“";
      ehStand(ehSprich()); ehZeichnen(); return;
    }
    if (EH.teil === 3) {
      EH.phase = "stoer"; EH.funde = []; EH.stoerFrei = []; EH.anteil = 0;
      ehQ(".eh-wort").className = "eh-wort lang"; ehQ(".eh-wort").textContent = W("Erzähl eine Minute einfach drauflos – vom letzten Spieleabend, vom Wetter, von irgendwas. Nicht absichtlich Stichwörter sagen.",
        "Just talk for a minute – about the last game night, the weather, anything. Don't say keywords on purpose.");
      ehStand(SPR.e && SPR.e.zuhoeren === "dauernd" ? W("60 s – einfach reden", "60 s – just talk") : W("60 s – dabei REC halten", "60 s – hold REC while talking"));
      ehZeichnen();
      const ab = Date.now(), tick = () => { if (!EH || EH.teil !== 3) return; EH.anteil = Math.min(1, (Date.now() - ab) / ehZeit(60)); ehZeichnen();
        if (EH.anteil >= 1) ehStoerFertig(); else EH.uhr = setTimeout(tick, 500); };
      EH.uhr = setTimeout(tick, 500); return;
    }
    /* fertig: Profil rechnen lassen */
    ehStand(W("⏳ Profil wird berechnet …", "⏳ Computing profile …")); ehQ(".eh-wort").textContent = "🎓";
    const verboten = ((window.ImresSprache && window.ImresSprache.karte()) || {}).grammatik || [];   /* Stichwörter und Füllwörter werden nie Zuordnung */
    sprPost("/zyn/sprache/einhoeren", { was: "fertig", stimme: EH.stimme, verboten }).then(j => {
      if (!EH) return;
      const p = (j && j.profil) || {}, e = p.ergebnis || {}, pr = x => Math.round((x || 0) * 100) + " %";
      EH.schwach = e.schwach || [];
      ehQ(".eh-wort").className = "eh-wort lang";
      ehQ(".eh-wort").innerHTML = '<div class="eh-ergebnis">' + (j && j.uebernommen ? "✅ " + W("Profil übernommen", "Profile saved") : "⚠ " + W("Profil nicht übernommen – es wäre schlechter gewesen", "Profile not saved – it would have been worse")) +
        "<br>" + W("Erkannt vorher ", "Recognised before ") + pr(e.vorher) + " → " + W("nachher ", "after ") + "<b>" + pr(e.nachher) + "</b>" +
        (EH.schwach.length ? "<br>" + W("Schwach: ", "Weak: ") + esc2(EH.schwach.slice(0, 12).join(", ")) : "") + "</div>";
      ehStand(EH.schwach.length ? W("SEL = fertig · BACK = schwache Wörter nochmal", "SEL = done · BACK = weak words again") : W("SEL = fertig", "SEL = done"), "ok");
      EH.phase = "ergebnis"; EH.anteil = 1; ehZeichnen();
    });
  }
  /* Störprobe abgeben – erst wenn beide Teile in der Brücke sind, wird das Profil gerechnet */
  function ehStoerFertig() {
    if (!EH || EH.teil !== 3) return;
    EH.teil = 4; const e = EH;
    Promise.all([sprPost("/zyn/sprache/einhoeren", { was: "probe", stimme: e.stimme, teil: "stoer_frei", eintrag: e.stoerFrei || [] }),
      sprPost("/zyn/sprache/einhoeren", { was: "probe", stimme: e.stimme, teil: "stoer", eintrag: e.funde || [] })]).then(() => { if (EH === e) ehTeil(); });
  }
  /* ein Satz vom Hör-Dienst (Grammatik- und freier Erkenner kommen getrennt) */
  function ehSatz(m) {
    if (!EH) return;
    if (EH.teil === 3) {
      if (m.frei) { const t = ehNorm(m.text); if (t) EH.stoerFrei.push(t); return; }   /* was frei erzählt wurde, wird nie Zuordnung */
      const f = window.ImresEinhoeren.stoerFunde(m.woerter || [], window.ImresSprache.karte(), window.ImresAuswerten);
      f.forEach(x => EH.funde.push(x));
      ehStand("💬 " + m.text + (f.length ? "  ⚠ " + f.map(x => x[0]).join(", ") : ""), f.length ? "nein" : "");
      return;
    }
    if (EH.teil !== 1 && EH.teil !== 2) return;
    EH.saetze.push(m);
    clearTimeout(EH.warte);
    const beide = EH.saetze.some(x => x.frei) && EH.saetze.some(x => !x.frei);
    EH.warte = setTimeout(ehTakeFertig, beide ? 150 : 2500);
  }
  const ehNorm = t => window.ImresEinhoeren.norm(t);
  function ehTakeFertig() {
    if (!EH || !EH.saetze.length) return;
    const g = EH.saetze.find(x => !x.frei) || { text: "", woerter: [] }, f = EH.saetze.find(x => x.frei) || { text: "" };
    EH.saetze = [];
    if (EH.teil === 1) {
      const ziel = EH.listen.woerter[EH.i], v = window.ImresEinhoeren.wortVersuch(ziel, g, f), ok = v.ok, gt = ehNorm(g.text);
      EH.takes.push(v);
      ehStand(ok ? "✓ " + W("verstanden", "understood") + (ehNorm(f.text) && ehNorm(f.text) !== ziel ? " (" + W("frei gehört: ", "free: ") + ehNorm(f.text) + ")" : "") : "✗ " + W("gehört: ", "heard: ") + (ehNorm(f.text) || gt || "…"), ok ? "ok" : "nein");
      ehZeichnen();
      const weiter = window.ImresEinhoeren.naechster(EH.takes);
      if (weiter === "fertig") setTimeout(ehWortFertig, ehZeit(.9));
      else if (weiter === "deutlicher") setTimeout(() => ehStand(W("Nochmal, etwas deutlicher", "Once more, a little clearer")), ehZeit(.9));
      else setTimeout(() => ehStand(W("Noch einmal sagen", "Say it once more")), ehZeit(.9));
      return;
    }
    /* Überleitung: geht die ganze Kette auf? */
    const s = EH.listen.saetze[EH.i], ok = window.ImresEinhoeren.satzVersuch(s, g.woerter, window.ImresSprache.karte(), window.ImresAuswerten);
    sprPost("/zyn/sprache/einhoeren", { was: "probe", stimme: EH.stimme, teil: "saetze", eintrag: { ziel: s.text, ok, frei: ehNorm(f.text) } });
    EH.takes = [{ ok }];
    ehStand(ok ? "✓ " + W("ganze Kette erkannt", "whole chain recognised") : "✗ " + W("gehört: ", "heard: ") + (ehNorm(f.text) || ehNorm(g.text) || "…") + W(" – wird angelernt", " – will be learned"), ok ? "ok" : "nein");
    ehZeichnen();
    setTimeout(() => { if (EH && EH.teil === 2) { EH.i++; ehTeil(); } }, ehZeit(1.2));
  }
  function ehWortFertig() {
    if (!EH || EH.teil !== 1) return;
    const ziel = EH.listen.woerter[EH.i];
    sprPost("/zyn/sprache/einhoeren", { was: "probe", stimme: EH.stimme, teil: "woerter", eintrag: { ziel, frei: EH.takes.map(x => x.frei), grammatik: EH.takes.map(x => x.grammatik) } });
    EH.i++; ehTeil();
  }
  function einhoerenPause(ende) {
    if (!EH) return;
    clearTimeout(EH.uhr); clearTimeout(EH.warte);
    EH = null; ehEl.hidden = true;
    if (window.ImresSprache && window.ImresSprache.einhoeren) window.ImresSprache.einhoeren(false);
    sprPost("/zyn/sprache/taste", { was: "pegel_aus" });
    zeige("🎤 " + (ende ? W("Einhör-Runde fertig", "Listening round done") : W("Einhör-Runde pausiert – geht später dort weiter", "Listening round paused – resumes later")));
    ledsMelden();
  }
  function ehTaste(name, art) {
    if (art !== "kurz" && art !== "lang") return;
    if (name === "BACK" && alt) { einhoerenPause(false); return; }
    if (EH.phase === "ergebnis") {
      if (name === "SEL") einhoerenPause(true);
      else if (name === "BACK" && EH.schwach.length) { EH.listen.woerter = EH.schwach.slice(); EH.teil = 1; EH.i = 0; EH.phase = ""; ehTeil(); }
      return;
    }
    if (name === "SEL") {   /* weiter (überspringen) */
      if (EH.teil === 1) { if (EH.takes.length) ehWortFertig(); else { EH.i++; ehTeil(); } }
      else if (EH.teil === 2) { EH.i++; ehTeil(); }
      else if (EH.teil === 0) { clearTimeout(EH.uhr); EH.teil = 1; EH.i = 0; ehTeil(); }
      else if (EH.teil === 3) { clearTimeout(EH.uhr); ehStoerFertig(); }
    } else if (name === "BACK") { EH.takes = []; EH.saetze = []; ehTeil(); }   /* nochmal */
  }
  function ehLeds(f) {
    Object.keys(f).forEach(k => { f[k] = "#000000"; });
    f.SEL = "#78705a"; f.BACK = "#a05a28"; f.STOP = "#501010";
    f.REC = SPR.spricht ? "#30d050" : SPR.e && SPR.e.zuhoeren !== "dauernd" ? "#0c3010" : "#000000";
  }
  ehEl.addEventListener("click", e => { const b = e.target.closest("[data-eh]"); if (b && MSATZ) { msTaste(b.dataset.eh === "weiter" ? "SEL" : "BACK", "kurz"); if (b.dataset.eh === "pause") msFertig(true); return; } if (!b || !EH) return; const w = b.dataset.eh;
    if (w === "pause") einhoerenPause(false); else ehTaste(w === "weiter" ? "SEL" : "BACK", "kurz"); });


  /* ===================== ➕ Jetzige Mischung als Satz (seit 1.20) =====================
     Was gerade läuft (Ort, Wetter, Tageszeit, Szenen, Zusätze, Stimmung …) wird zu einem eigenen Satz: zweimal sagen
     (REC halten oder einfach reden), gespeichert wird, was der freie Erkenner gehört hat. Ändern/Löschen am Handy. */
  var MSATZ = null;
  function mischungAlsSatz() {
    if (!window.ImresSprache || !window.ImresSprache.bruecke) { zeige("➕ " + W("Sprache noch nicht bereit", "Speech not ready yet")); return; }
    const tun = window.ImresSprache.mischung();
    if (!tun.length) { zeige("➕ " + W("Gerade läuft nichts, was man merken könnte", "Nothing is playing that could be stored"), null, W("erst Ort, Wetter oder Stimmung wählen", "pick a place, weather or mood first")); return; }
    menueZu();
    MSATZ = { tun, texte: [], uhr: setTimeout(() => msFertig(), ehZeit(40)) };
    ehEl.hidden = false;
    ehQ(".eh-kopf").textContent = "➕ " + W("Jetzige Mischung als Satz", "Current mix as a sentence");
    ehQ(".eh-balken b").style.width = "0%";
    ehQ(".eh-wort").className = "eh-wort lang";
    ehQ(".eh-wort").textContent = tun.map(([a, i]) => a + ": " + i).join(" · ");
    ehQ(".eh-punkte").textContent = "○ ○";
    ehStand((SPR.e && SPR.e.zuhoeren === "dauernd" ? W("Den Satz sagen", "Say the sentence") : W("REC halten und den Satz sagen", "Hold REC and say the sentence")) + " (1/2)");
    window.ImresSprache.einhoeren(true, m => {
      if (!MSATZ || !m.frei) return;
      const t = ehNorm(m.text); if (!t) return;
      MSATZ.texte.push(t);
      ehQ(".eh-punkte").textContent = MSATZ.texte.length >= 2 ? "● ●" : "● ○";
      ehQ(".eh-balken b").style.width = MSATZ.texte.length * 50 + "%";
      if (MSATZ.texte.length >= 2) msFertig(); else ehStand("„" + t + "“ – " + W("noch einmal sagen (2/2)", "say it once more (2/2)"), "ok");
    });
    ledsMelden();
  }
  function msFertig(abbruch) {
    if (!MSATZ) return;
    const m = MSATZ; MSATZ = null; clearTimeout(m.uhr);
    window.ImresSprache.einhoeren(false);
    ehEl.hidden = true; ledsMelden();
    if (abbruch) { zeige("➕ " + W("abgebrochen", "cancelled")); return; }
    const fass = [...new Set(m.texte)].slice(0, 2);
    if (!fass.length) { zeige("➕ " + W("nichts verstanden – nichts gespeichert", "nothing understood – nothing stored")); return; }
    window.ImresSprache.satzSpeichern(fass, m.tun).then(j => {
      if (j && j.ok) echoZeigen("➕", "„" + fass[0] + "“ → " + m.tun.map(([a, i]) => i).join(" · "), "#3dd68c");
      else zeige("➕ " + W("nicht gespeichert", "not stored"), null, (j && j.fehler) || "");
    });
  }
  function msTaste(name, art) {
    if (art !== "kurz" && art !== "lang") return;
    if (name === "SEL") msFertig();
    else if (name === "BACK" && alt) msFertig(true);
    else if (name === "BACK") { MSATZ.texte = []; ehQ(".eh-punkte").textContent = "○ ○"; ehQ(".eh-balken b").style.width = "0%"; ehStand(W("Nochmal von vorn (1/2)", "Again from the start (1/2)")); }
  }

  /* ===================== ✅ Auftritts-Check · 🔒 Bühnen-Sperre · 📜 Abend-Ablauf ===================== */
  let midiPulsZeit = 0, midiPulsBpm = 0;
  /* ----- 🎤 Auftritts-Modus (seit 1.11 statt der „Bühnen-Sperre“ – ein Begriff für alle Programme, Datei auftritt-modus):
     keine Updates, nichts im Hintergrund, kein Moduswechsel, kein Ausschalten aus Versehen. Ausschalten: MENU, ganz oben. ----- */
  let SPERRE = false;
  fetch("/zyn/auftritt").then(r => r.json()).then(j => { if (!!j.an !== SPERRE) { SPERRE = !!j.an; if (PULT) zpZeichnen(true); } }).catch(() => {});
  function sperreSetzen(an) {
    SPERRE = !!an; zgPost("/zyn/auftritt", { an: SPERRE }).catch(() => {}); menueZu();
    zeige(SPERRE ? "🎤 " + W("Auftritts-Modus an", "Performance mode on") : "🎤 " + W("Auftritts-Modus aus", "Performance mode off"), null, SPERRE ? W("keine Updates, nichts im Hintergrund · ausschalten: MENU, ganz oben", "no updates, nothing in the background · switch off: MENU, at the top") : W("Updates und alles andere wieder möglich", "updates and everything else possible again"));
    if (PULT) zpZeichnen(true); leisteZeichnen();
  }
  function gesperrt() { if (!SPERRE) return false; zeige("🎤 " + W("Auftritts-Modus ist an", "Performance mode is on"), null, W("ausschalten: MENU, ganz oben", "switch off: MENU, at the top")); return true; }
  function sperrMenue() {
    const zz = (id, t, u) => '<button type="button" data-zm="' + id + '">' + t + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const a = { zu: menueZu, live: () => liveMenue(), spieler: () => spielerMenue(), schlaf: () => schlafMenue(), check: () => checkOeffnen(), midiweg: () => mwOeffnen(), ab: () => { menueZu(); mxAB(); }, ablauf: () => ablaufMenue(),
      auftrittaus: () => sperreSetzen(false) };
    menue("<h3>🎤 " + W("Auftritts-Modus", "Performance mode") + '</h3><div class="reihe zyn-opt">' + auftrittZeile() +
      zz("midiweg", "🔀 MIDI-Weg", W("wer wohin spielt, Takt-Quelle, Kanäle – gilt in jedem Programm", "who plays where, clock source, channels")) +
      (SEITE === "buehne" ? zz("live", "🔁 " + W("Looper & Drop", "Looper & drop"), W("Loop-Länge, Quelle, Versatz, Drop-Anlauf", "loop length, source, offset, drop")) : "") +
      zz("ab", "🎚 " + W("Mischung A/B umschalten", "Switch mix A/B"), W("jetzt: ", "now: ") + MX_AB_NAME[mxAbAkt()]) +
      zz("check", "✅ " + W("Bühnen-Check", "Stage check"), W("ein Tipp prüft die ganze Kette: Handpan, Streichfett, Takt, Ton …", "one tap checks the whole chain")) +
      (SEITE === "buehne" ? zz("spieler", "📱 " + W("Spieler-Klänge", "Player sounds"), spielerAn() ? W("an", "on") : W("aus", "off")) : "") +
      (SEITE === "buehne" ? zz("ablauf", "📜 " + W("Abend-Ablauf", "Session flow"), ablaufStand.an ? W("an", "on") + (ablaufStand.n ? " · " + (ablaufStand.jetzt + 1) + "/" + ablaufStand.n : "") : W("aus", "off")) : "") +
      zz("schlaf", "💤 " + W("Einschlaf-Timer", "Sleep timer"), SCHLAF.bis ? schlafText() : W("aus", "off")) +
      '<button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>" +
      '<p class="hinweis">' + W("Im Auftritts-Modus zu: Updates, System-Menü, Moduswechsel, Optionen und Einstellungen. Musik, Looper, Mischer und alle Kacheln gehen normal.", "Closed in performance mode: updates, system menu, mode switch, options and settings. Music, looper, mixer and all tiles work normally.") + "</p>", a);
    menueArt = "sperre";
  }
  /* ----- ✅ Auftritts-Check ----- */
  const CK = { j: null, t: 0, in: [0, 0], inZeit: [0, 0] };
  const ckDb = v => v > 1e-5 ? Math.round(20 * Math.log10(v)) + " dB" : "−∞";
  function checkZeilen() {
    const P = window.ImresPult, z = pz() || {}, j = CK.j || {}, l = [], add = (st, sym, titel, text, akt) => l.push({ st, sym, titel, text, akt });
    /* Ton */
    let pg = null; try { pg = P && P.pegel ? P.pegel() : null; } catch (_) {}
    if (j.jack === false) add("fehl", "🔊", W("Ton", "Sound"), W("JACK läuft nicht – Zynthian neu starten", "JACK is not running – restart the Zynthian"));
    else if (SEITE === "buehne" && !z.laeuft) add("warn", "🔊", W("Ton", "Sound"), W("Musik steht – PLAY drücken, dann zeigt sich der Pegel · antippen: Testton links", "music stopped – press PLAY to see the level · tap: test tone left"), "tl");
    else if (pg && pg.gesamt > .002) add(pg.begrenzt > 6 ? "warn" : "ok", "🔊", W("Ton", "Sound"), W("kommt raus · ", "playing · ") + ckDb(pg.gesamt) + (pg.begrenzt > 6 ? W(" · Limiter bremst stark – etwas leiser", " · limiter working hard – turn down a bit") : "") + W(" · antippen: Testton", " · tap: test tone"), "tl");
    else if (pg) add("fehl", "🔊", W("Ton", "Sound"), W("Musik läuft, aber es kommt nichts raus – MENU → Audio: Ausgänge & Pegel", "music runs but nothing comes out – MENU → Audio: outputs & levels"), "tl");
    else add("warn", "🔊", W("Ton", "Sound"), W("Ton noch nicht gestartet – einmal PLAY", "sound not started yet – press PLAY once"));
    /* Eingänge */
    const ka = [0, 1].map(i => kanalHol(i) || {});
    if (!ka[0].an && !ka[1].an) add("aus", "🎤", W("Eingänge", "Inputs"), W("keine an – für Looper, Mitspieler und Tonart-Erkennung nötig · antippen: einrichten", "none on – needed for looper, ensemble and key detection · tap: set up"), "ein");
    else [0, 1].forEach(i => { if (!ka[i].an) return; const frisch = Date.now() - CK.inZeit[i] < 8000;
      add(frisch ? (CK.in[i] > .95 ? "warn" : "ok") : "warn", "🎤", "IN" + (i + 1), frisch ? W("Signal · Spitze ", "signal · peak ") + ckDb(CK.in[i]) + (CK.in[i] > .95 ? W(" · übersteuert – Gain runter", " · clipping – lower the gain") : "") : W("an, aber still – kurz anspielen", "on but silent – play something"), "ein"); });
    /* MIDI-Takt */
    const ports = (j.midi_ports || []).filter(n => !/Barden Beats|Midi Through|imres/i.test(n));
    if (OPT.takt === "slave") {
      if (performance.now() - midiPulsZeit < 2500) add("ok", "🥁", W("MIDI-Takt", "MIDI clock"), W("kommt an · ♩ ", "arriving · ♩ ") + Math.round(midiPulsBpm || tempoMidi || 0) + (ports.length ? " · " + ports[0] : ""));
      else if (CK.j && !ports.length) add("fehl", "🥁", W("MIDI-Takt", "MIDI clock"), W("kein MIDI-Gerät gefunden – Kabel / Splitter / TR-8S an?", "no MIDI device – cable / splitter / TR-8S on?"));
      else add("warn", "🥁", W("MIDI-Takt", "MIDI clock"), W("kein Takt gerade – TR-8S auf Start drücken", "no clock right now – press start on the TR-8S") + (ports.length ? " · " + W("gefunden: ", "found: ") + ports.slice(0, 2).join(", ") : ""));
    } else if (OPT.takt === "master") add(j.master === false ? "warn" : "ok", "🥁", W("MIDI-Takt", "MIDI clock"), W("das Pult gibt den Takt (Master)", "the console sends the clock (master)") + (ports.length ? " · " + ports.length + W(" Gerät(e)", " device(s)") : ""));
    else add("aus", "🥁", W("MIDI-Takt", "MIDI clock"), W("aus – das Pult läuft frei", "off – the console runs free"));
    /* Prozessor, Temperatur, Strom */
    const ls = j.last || {};
    if (ls.cpu != null || ls.temp != null) { const c = ls.kern != null ? ls.kern : ls.cpu, t = ls.temp;
      add(c > 90 || t > 80 ? "fehl" : c > 75 || t > 70 ? "warn" : "ok", "🧠", W("Prozessor", "CPU"), (c != null ? c + " %" : "") + (t != null ? " · " + Math.round(t) + " °C" : "") + (t > 70 ? W(" · Lüfter / Luft prüfen", " · check fan / airflow") : c > 75 ? W(" · viel los – Hintergrund-Animation aus?", " · busy – turn off background animation?") : "")); }
    const dr = j.drossel;
    if (dr) { if (dr.jetzt_unterspannung) add("fehl", "⚡", W("Strom", "Power"), W("Unterspannung! Netzteil zu schwach – das offizielle 27-W-Netzteil nehmen", "undervoltage! power supply too weak – use the official 27 W supply"));
      else if (dr.war_unterspannung) add("warn", "⚡", W("Strom", "Power"), W("seit dem Start mindestens einmal Unterspannung – Netzteil / Kabel prüfen", "undervoltage at least once since boot – check supply / cable"));
      else if (dr.jetzt_gedrosselt) add("warn", "⚡", W("Strom", "Power"), W("der Pi bremst gerade (Hitze?)", "the Pi is throttling (heat?)"));
      else add("ok", "⚡", W("Strom", "Power"), W("Spannung in Ordnung", "voltage OK")); }
    if (CK.j) { const x = (j.xruns || 0) + (j.haenger || 0); add(x === 0 ? "ok" : x <= 3 ? "warn" : "fehl", "〰", W("Aussetzer", "Dropouts"), x === 0 ? W("keine in den letzten 10 Minuten", "none in the last 10 minutes") : x + W(" in den letzten 10 Minuten", " in the last 10 minutes") + (j.xruns ? " (" + j.xruns + " JACK)" : "")); }
    /* WLAN, Aufnahme, Sperre */
    if (j.wlan) add(j.wlan.ssid ? (j.wlan.signal != null && j.wlan.signal < 35 ? "warn" : "ok") : "warn", "📶", "WLAN", j.wlan.ssid ? "„" + esc2(j.wlan.ssid) + "“" + (j.wlan.signal != null ? " · " + j.wlan.signal + " %" : "") + (j.ip ? " · " + j.ip : "") : W("nicht verbunden – nur für Handys nötig", "not connected – only needed for phones"));
    if (j.aufnahme) { const a = j.aufnahme, gb = a.frei_gb; add(gb != null && gb < 1 ? "fehl" : a.stick ? "ok" : "warn", "💾", W("Aufnahme", "Recording"), (a.stick ? W("USB-Stick", "USB stick") : W("kein USB-Stick – landet im Zynthian", "no USB stick – goes into the Zynthian")) + (gb != null ? " · " + gb + W(" GB frei", " GB free") + " (≈ " + Math.floor(gb * 1e9 / (48000 * 2 * 3 * 3600)) + " h)" : "")); }
    add(SPERRE ? "ok" : "warn", SPERRE ? "🔒" : "🔓", W("Auftritts-Modus", "Performance mode"), SPERRE ? W("an – keine Updates, nichts Wichtiges aus Versehen", "on – no updates, nothing important by accident") : W("aus – antippen zum Einschalten", "off – tap to switch on"), "sperre");
    return l;
  }
  function checkMenue() {
    const P = window.ImresPult;
    const holen = () => fetch("/zyn/check").then(r => r.json()).then(j => { CK.j = j; CK.t = Date.now(); }).catch(() => {});
    const zeichne = () => {
      if (CK.offen && (menueArt !== "check" || !$(".zyn-menue"))) { CK.offen = false; return; }
      const alt = $(".zyn-menue .reihe"), sc = alt ? alt.scrollTop : 0;
      const f = fokus && fokus.dataset ? fokus.dataset.zm : null, l = checkZeilen(), nf = l.filter(x => x.st === "fehl").length, nw = l.filter(x => x.st === "warn").length;
      const a = { zu: () => { CK.offen = false; clearInterval(CK.iv); menueZu(); }, tl: () => testton(-1), tr: () => testton(1), ein: () => { CK.offen = false; clearInterval(CK.iv); eingangMenue(); }, sperre: () => { CK.offen = false; clearInterval(CK.iv); sperreSetzen(!SPERRE); } };
      l.forEach((x, i) => { a["c" + i] = x.akt && a[x.akt] ? a[x.akt] : () => zeige(x.sym + " " + x.titel, null, x.text); });
      const m = menue("<h3>✅ " + W("Auftritts-Check", "Gig check") + '</h3><p class="zyn-ck-kopf ' + (nf ? "fehl" : nw ? "warn" : "ok") + '">' + (nf ? "❌ " + nf + W(" Problem(e)", " problem(s)") + (nw ? " · " + nw + W(" Hinweis(e)", " note(s)") : "") : nw ? "⚠ " + nw + W(" Hinweis(e) – sonst alles bereit", " note(s) – otherwise ready") : "✅ " + W("Alles bereit – viel Spaß!", "All set – have fun!")) + (CK.j ? "" : " · " + W("frage den Zynthian …", "asking the Zynthian …")) + "</p>" +
        '<div class="reihe zyn-ck">' + l.map((x, i) => '<button type="button" data-zm="c' + i + '" class="ck-' + x.st + '"><span>' + x.sym + " " + x.titel + "</span><small>" + x.text + "</small></button>").join("") +
        '<button type="button" data-zm="tr">🔊 ' + W("Testton rechts", "Test tone right") + "<small>" + W("2 s Piepton nur rechts", "2 s beep right only") + '</small></button><button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
      menueArt = "check"; CK.offen = true; if (f) { const b = m.querySelector('[data-zm="' + f + '"]'); if (b) fokusSetzen(b); }
      const neu = m.querySelector(".reihe"); if (neu && sc) neu.scrollTop = sc;
    };
    clearInterval(CK.iv); CK.j = null; zeichne(); holen().then(zeichne);
    let n = 0;
    CK.iv = setInterval(() => {
      if (menueArt !== "check" || !$(".zyn-menue")) { clearInterval(CK.iv); CK.offen = false; return; }
      [0, 1].forEach(i => { try { const v = P && P.kanalPegel ? P.kanalPegel(i) : 0; if (v > .004) { CK.inZeit[i] = Date.now(); CK.in[i] = Math.max(v, CK.in[i] * .9); } } catch (_) {} });
      if (++n % 15 === 0) holen().then(zeichne); else if (n % 5 === 0) zeichne();
    }, 100);
  }
  /* ----- 📜 Abend-Ablauf: die Spielleitung bereitet am Handy Szenen vor und tippt am Tisch nur „weiter“ ----- */
  let ablaufStand = { an: false, n: 0, jetzt: -1, name: "" };
  const ablaufHolen = () => fetch("/zyn/ablauf").then(r => r.json()).then(j => { ablaufStand = { an: !!j.an, n: (j.szenen || []).length, jetzt: j.jetzt, name: j.szenen && j.szenen[j.jetzt] ? j.szenen[j.jetzt].name : "" }; return j; }).catch(() => null);
  function katalogMelden() {
    const P = window.ImresPult; if (SEITE !== "buehne" || !P || !P.listen) return; let L; try { L = P.listen(); } catch (_) { return; }
    const st = (L.st || []).map(k => { const [sy, nm] = teil(L.namen.st[k] || k, "🎵"); return [k, nm, sy]; }), ort = (L.kul || []).map(k => { const [sy, nm] = teil(L.namen.kul[k] || k, "🌲"); return [k, nm, sy]; });
    fetch("/zyn/katalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stimmungen: st, orte: ort }) }).catch(() => {});
  }
  function szeneAnwenden(e) {
    const sz = e.szene || {}; ablaufStand.jetzt = e.i; ablaufStand.n = e.n; ablaufStand.name = sz.name || "";
    if (SEITE !== "buehne") { zeige("📜 " + esc2(sz.name || ""), null, W("Szenen gehen nur auf der Bühne", "scenes only work on the stage")); return; }
    const z = pz() || {};
    if (sz.st && (sz.st !== z.stimmung || !z.laeuft)) pultKlick("data-vorlage", sz.st);
    if (sz.kul === "keine") { if (z.kulLaeuft) pultKlick("data-kulisse", "keine"); }
    else if (sz.kul && (sz.kul !== z.kulisse || !z.kulLaeuft)) setTimeout(() => pultKlick("data-kulisse", sz.kul), 300);
    if (!$(".zyn-menue")) zeige("📜 " + (e.i + 1) + "/" + e.n + " · " + esc2(sz.name || ""), null, sz.notiz ? esc2(sz.notiz) : z.laeuft ? W("wechselt am Taktende", "changes at the bar end") : "");
    if (PULT) zpZeichnen(true);
  }
  function ablaufGehe(schritt) {
    fetch("/zyn/ablauf/gehe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schritt }) }).then(r => r.json())
      .then(j => { if (!j.ok) zeige("📜 " + W("Abend-Ablauf", "Session flow"), null, esc2(j.fehler || "")); }).catch(() => zeige("⚠ " + W("Brücke nicht erreichbar", "Bridge not reachable")));
  }
  function ablaufMenue(fokusK) {
    const zeichne = (url, svg) => {
      const zz = (id, t, w, u) => '<button type="button" data-zm="' + id + '">' + t + (w != null ? "<b>" + w + "</b>" : "") + (u ? "<small>" + u + "</small>" : "") + "</button>";
      const a = { zu: menueZu, an: () => fetch("/zyn/ablauf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ an: !ablaufStand.an }) }).then(() => ablaufHolen()).then(() => ablaufMenue("an")),
        weiter: () => ablaufGehe(1), zurueck: () => ablaufGehe(-1) };
      const m = menue("<h3>📜 " + W("Abend-Ablauf (Spielleitung)", "Session flow (game master)") + '</h3><div class="zyn-qr"><div class="qr">' + (svg || "<span>⏳</span>") + "</div><div><b>" + W("Szenen am Handy vorbereiten", "Prepare scenes on your phone") + "</b>" +
        "<p>" + W("Vor dem Abend am Handy eine Liste anlegen – „Hafen bei Nacht“: Stimmung Spannung, Ort Hafen … Am Tisch tippst du nur noch ▶ Weiter, das Pult wechselt Musik und Ort am Taktende.", "Build a list on your phone before the session – at the table you just tap ▶ Next, the console changes music and place on the bar end.") + "</p>" +
        "<code>" + esc2(url || "…") + "</code><small>" + W("Wer das nicht braucht, lässt es einfach aus – dann ändert sich nichts.", "Not needed? Leave it off – nothing changes.") + "</small></div></div>" +
        '<div class="reihe zyn-opt">' + zz("an", "📜 " + W("Abend-Ablauf: ", "Session flow: "), ablaufStand.an ? W("an", "on") : W("aus", "off"), ablaufStand.an ? ablaufStand.n + W(" Szenen", " scenes") + (ablaufStand.jetzt >= 0 ? " · " + W("jetzt ", "now ") + (ablaufStand.jetzt + 1) + ": " + esc2(ablaufStand.name) : "") : W("aus: das Handy kann nichts umschalten", "off: the phone can’t switch anything")) +
        (ablaufStand.an && ablaufStand.n ? zz("weiter", "▶ " + W("Nächste Szene", "Next scene")) + zz("zurueck", "◀ " + W("Vorige Szene", "Previous scene")) : "") +
        '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
      menueArt = "ablauf"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
    };
    zeichne(ablaufMenue.url, ablaufMenue.svg);
    katalogMelden();
    Promise.all([ablaufHolen(), ablaufMenue.svg ? null : fetch("/zyn/adresse").then(r => r.json()), ablaufMenue.svg ? null : qrLib()]).then(([, ad]) => {
      if (!ablaufMenue.svg) { const host = ad && ad.ip && ad.ip !== "127.0.0.1" ? ad.ip : location.hostname; ablaufMenue.url = "http://" + host + ":" + (ad && ad.port || location.port || 8790) + "/zyn/spielleitung"; ablaufMenue.svg = qrSvg(ablaufMenue.url); }
      if (menueArt === "ablauf") zeichne(ablaufMenue.url, ablaufMenue.svg);
    }).catch(() => { if (menueArt === "ablauf") zeichne(ablaufMenue.url || "http://zynthian.local:8790/zyn/spielleitung", ablaufMenue.svg); });
  }
  /* ----- was auf einer Seite liegt: Gruppen, jede beginnt auf einem neuen Blatt (8 Kacheln) ----- */
  const ZUS_GR_SYM = { wetter: "🌦", wasser: "💧", haus: "🏠", wild: "🦌", hof: "🐄", menschen: "👥", handwerk: "🔨", grusel: "👻", wesen: "🐉", duester: "🌑", behaglich: "🕯", weitere: "✨" };
  const ZUS_SYM = { regen: "🌧", starkregen: "⛈", gewitter: "🌩", sturm: "🌪", wind: "💨", laub: "🍃", schnee: "❄", bach: "🏞", wellen: "🌊", wasserfall: "💦", tropfen: "💧", blubbern: "🫧", feuer: "🔥", kessel: "🍲", uhr: "🕰", katze: "🐈", glocke: "🔔", muehle: "⚙",
    voegel: "🐦", grillen: "🦗", eule: "🦉", frosch: "🐸", wolf: "🐺", kraehe: "🐦‍⬛", moewe: "🕊", specht: "🪵", bienen: "🐝", fledermaus: "🦇", wal: "🐋", ente: "🦆", hirsch: "🦌", keiler: "🐗", greif: "🦅", schlange: "🐍",
    hund: "🐕", pferd: "🐎", kuh: "🐄", schaf: "🐑", huhn: "🐔", schwein: "🐖", esel: "🫏", ziege: "🐐", kinder: "🧒", stimmen: "🗣", markt: "🛒", hafen: "⚓", segel: "⛵", gesang: "🎶", schmiede: "⚒", axt: "🪓", hacke: "⛏",
    geist: "👻", untot: "🧟", ketten: "⛓", monster: "👹", yeti: "🦍", kriegstrommeln: "🥁", hexe: "🧙", goblin: "👺", oger: "👹", drachenbruellen: "🐉", fluegelschlag: "🪽", lindwurm: "🐲", spinne: "🕷", skelett: "💀", ghul: "🧟",
    geisterfluestern: "🌫", spuk: "🏚", geisterheulen: "👻", daemon: "😈", baer: "🐻", hyaene: "🐺", baumhirte: "🌳", golem: "🗿", feuerwesen: "🔥", seeungeheuer: "🦑", hoehlengesang: "🕳", sirene: "🧜", raubkatze: "🐆",
    fernschrei: "😱", tuerknarren: "🚪", ritualtrommel: "🪘", fluestern: "🤫", grabesdroehnen: "⚰", geisterhauch: "🌬", herzschlag: "💓", friedhof: "🪦", ruinenwind: "🏛", geisterchor: "👥", fliegenschwarm: "🪰" };
  function zpInhalt() {
    const g = [], P = window.ImresPult, z = pz() || {};
    if (SEITE === "welten" && zpSeite === "raum") return [];
    if (SEITE === "welten") {
      /* nach den Überschriften der Seite gruppiert (z. B. „Türen & Truhen“, „Wesen & Tiere“) – jede Gruppe beginnt auf einem neuen Blatt */
      const gruppiert = (sel, sym, attr, standard) => { const m = new Map();
        $$(sel).forEach(el => { const gr = el.closest(".gruppe, .weltgruppe, section, details"); const h = gr && gr.querySelector("h3, h2, summary"); let t = standard; if (h) { const hh = h.cloneNode(true); hh.querySelectorAll("small, button, .knopf").forEach(x => x.remove()); t = hh.textContent.trim().replace(/\s+/g, " ") || standard; }
          let sy, nm; const s1 = el.querySelector(".sym"), n1 = el.querySelector(".nm");
          if (s1 && n1) { sy = s1.textContent.trim(); nm = n1.textContent.trim(); } else [sy, nm] = teil((el.textContent || el.title || "").split("⏳")[0].replace(/\s+/g, " "), sym);
          if (!m.has(t)) m.set(t, []);
          const an = el.getAttribute("aria-pressed") === "true" || el.classList.contains("an"), tx = attr === "szene" ? el.querySelector(".tx") : null;
          /* Szenen: Dauer bzw. Restzeit und Fortschritt (die Kachel füllt sich, bis die Szene zu Ende ist) */
          const info = tx ? tx.textContent.replace(/^[■⏳]\s*/, "").trim() : "", pr = an && attr === "szene" ? parseFloat(el.style.getPropertyValue("--p")) : NaN;
          m.get(t).push({ key: attr + ":" + el.getAttribute("data-" + attr), sym: sy, name: nm, an, info, p: isFinite(pr) ? Math.round(pr * 2) / 2 : null, los: () => { klick(el); zeige(sy + " " + nm); } }); });
        [...m.entries()].forEach(([titel, l]) => g.push({ titel, l })); };
      if (zpSeite === "welt") gruppiert("[data-welt]", "🌿", "welt", W("Klangwelten", "Soundscapes"));
      else if (zpSeite === "szenen") gruppiert("[data-szene]", "⏳", "szene", W("Szenen", "Scenes"));
      else if (zpSeite === "geraeusche") gruppiert("[data-ger]", "🎭", "ger", W("Geräusche", "Sounds"));
      else gruppiert("[data-aus]", "💥", "aus", W("Einschläge", "Impacts"));
      return g.filter(x => x.l.length);
    }
    if (zpSeite === "beats") return g;
    if (zpSeite === "live") return liveInhalt();
    if (zpSeite === "set") {
      g.push({ titel: W("Set – deine Songs", "Set – your songs"), l: SET.map((sn, i) => ({ key: "set:" + i, sym: sn.sym || "🎬", name: (i + 1) + ". " + sn.name, an: i === setIndex, los: () => setLaden(i),
        info: [sn.werte && sn.werte.tempo ? "♩ " + Math.round(sn.werte.tempo) : "", sn.loops ? "🔁 " + sn.loops : "", sn.teile ? "🥁" : "", sn.tonart && sn.tonart.tonartAn ? "🎼 " + NOTEN[sn.tonart.grund] : "", sn.mix ? "🎚" : ""].filter(Boolean).join(" · ") }))
        .concat([{ sym: "➕", name: W("Jetzt speichern", "Save current"), los: setSpeichern }]) });
      return g;
    }
    if (!P || !P.listen) return g;
    const L = P.listen();
    if (zpSeite === "stimmung") {
      g.push({ titel: z.abendSet ? W("Spielabend", "Game night") + ": " + ((P.abendSets().find(s => s.k === z.abendSet) || {}).name || "") : W("Stimmungen", "Moods"), l: L.st.map(k => {
        const [sy, nm] = teil(L.namen.st[k] || k, "🎵");
        return { key: "st:" + k, sym: sy, name: nm, an: !!(z.laeuft && z.stimmung === k), vor: !!(z.naechste === k && z.stimmung !== k), los: () => { stimmungWaehlen(k); zeige("🎵 " + nm, null, z.laeuft ? W("wechselt am Taktende", "changes at the bar end") : ""); } };
      }) });
    } else if (zpSeite === "ort") {
      g.push({ titel: W("Orte", "Places"), l: L.kul.map(k => {
        const [sy, nm] = teil(L.namen.kul[k] || k, "🌲");
        const an = !!(z.kulLaeuft && (z.kulisse === k || (k === "wald" && z.kulisse === "waldnacht")));
        return { key: "kul:" + k, sym: sy, name: nm, an, los: () => { if (an) { pultKlick("data-kulisse", "keine"); zeige("🔇 " + W("Hintergrund aus", "Backdrop off")); } else { ortWaehlen(k); zeige("🌲 " + nm); } } };
      }) });
      /* Geräusche direkt über die Bühne schalten: erst was gerade läuft, dann was zum Ort passt, dann nach Art sortiert */
      const P = window.ImresPult, K = P && P.zusKatalog ? P.zusKatalog() : null;
      if (K) {
        const kachel = id => ({ key: "zus:" + id, sym: ZUS_SYM[id] || "✨", name: K.namen[id] || id, an: !!K.an[id],
          los: () => { const P2 = window.ImresPult, ist = !!P2.zusKatalog().an[id];
            if (!P2.zusSetzen(id, ist ? 0 : 1)) zeige("⚠ " + W("Höchstens ", "At most ") + K.max + W(" Geräusche gleichzeitig – erst eines ausschalten", " sounds at once – switch one off first"));
            else zeige((ist ? "🔇 " : (ZUS_SYM[id] || "✨") + " ") + (K.namen[id] || id), null, ist ? W("aus", "off") : W("an · Lautstärke: ZS3 auf der Ort-Seite", "on · level: ZS3 on the place page")); zpZeichnen(true); } });
        const laufen = Object.keys(K.an).filter(id => K.namen[id]);
        if (laufen.length) g.push({ titel: "🔊 " + W("Läuft gerade – antippen schaltet aus", "Playing – tap to switch off"), l: laufen.map(kachel) });
        /* Kacheln bleiben an ihrem Platz (leuchten, wenn an) – so springt nichts unter dem Finger weg */
        const pass = K.passend.slice(0, 16);
        if (pass.length) g.push({ titel: "✨ " + W("Passt zu diesem Ort", "Fits this place"), l: pass.map(kachel) });
        K.gruppen.forEach(([gid, nm, ids]) => { const l = ids.filter(id => !pass.includes(id)); if (l.length) g.push({ titel: (ZUS_GR_SYM[gid] || "") + " " + nm, l: l.map(kachel) }); });
      }
    } else {
      const mo = P.momente();
      if (mo.length) g.push({ titel: W("Momente", "Moments") + (z.kulisse && z.kulisse !== "keine" ? " · " + teil(L.namen.kul[z.kulisse] || "", "")[1] : ""), l: mo.map(m => ({ key: "mom:" + z.kulisse + ":" + m.i, sym: m.sym, name: m.name, still: !!m.still, los: () => { pultKlick("data-moment", m.i); zeige(m.sym + " " + m.name); } })) });
      g.push({ titel: W("Effekte", "Effects"), l: L.fx.map(f => { const [sy, nm] = teil(L.namen.fx[f] || f, "💥"); return { key: "fx:" + f, sym: sy, name: nm, los: () => { pultKlick("data-sfx", f); zeige(sy + " " + nm); } }; }) });
    }
    return g.filter(x => x.l.length);
  }
  /* Gruppen zu Blättern à 8 */
  let FAV = {}; try { FAV = JSON.parse(lies("imres-zp-fav", "{}")) || {}; } catch (_) { FAV = {}; }
  const favListe = () => FAV[zpSeite] || [];
  function zpAufbauen() {
    zpGruppen = zpInhalt(); zpListe = [];
    const fl = zpSeite === "set" || zpSeite === "live" ? [] : favListe();
    if (fl.length) {
      const alle = {}; zpGruppen.forEach(gr => gr.l.forEach(it => { if (it.key) alle[it.key] = it; }));
      const favs = fl.map(k => alle[k]).filter(Boolean).map(it => Object.assign({}, it, { fav: true }));
      if (favs.length) { zpGruppen.forEach(gr => { gr.l = gr.l.filter(it => !it.key || !fl.includes(it.key)); }); if (zpGruppen[0]) { zpGruppen[0].l = favs.concat(zpGruppen[0].l); zpGruppen[0].titel = "★ " + zpGruppen[0].titel; } zpGruppen = zpGruppen.filter(gr => gr.l.length); }
    }
    zpGruppen.forEach(gr => { gr.ab = zpListe.length; for (let i = 0; i < gr.l.length; i += 8) zpListe.push(gr.l.slice(i, i + 8).map(x => Object.assign({ gruppe: gr.titel }, x))); });
    const n = Math.max(1, zpListe.length); zpBlatt[zpSeite] = Math.max(0, Math.min(n - 1, zpBlatt[zpSeite] || 0));
    return zpListe[zpBlatt[zpSeite]] || [];
  }
  const zpBlattJetzt = () => zpListe[zpBlatt[zpSeite] || 0] || [];

  /* ----- Drehregler und Tasten: frei belegbar (Menü → Belegung) ----- */
  const B0 = B_REGLER[0], B1 = B_REGLER[1];
  const SP_TEXT = v => v < 15 ? W("friedlich", "peaceful") : v < 40 ? W("ruhig", "calm") : v < 70 ? W("angespannt", "tense") : W("bedrohlich", "menacing");
  const LOS_TEXT = v => v <= 2 ? W("kaum etwas", "barely") : v <= 4 ? W("ruhig", "calm") : v <= 6 ? W("normal", "normal") : v <= 8 ? W("lebhaft", "lively") : W("wild", "wild");
  const PFX = () => window.ImresPult && window.ImresPult.fxWerte ? window.ImresPult.fxWerte() : null;
  const fxDef = (k, name, lo, hi, schritt, neutral, text) => ({ name, lo, hi, schritt, neutral, text,
    lies: () => { const w = PFX(); return w && typeof w[k] === "number" ? w[k] : neutral; },
    setz: v => { if (window.ImresPult && window.ImresPult.fx) window.ImresPult.fx(k, v); } });
  /* Bühnen-Regler gedrosselt: höchstens alle paar Hundertstel ein Wert – die Bühne plant bei manchen Reglern neu */
  const gedrosselt = (def, ms) => { let wart = null, t = 0; return Object.assign({}, def, { lies: () => wart != null ? wart : def.lies(), setz: v => { wart = v; if (!t) t = setTimeout(() => { t = 0; const x = wart; wart = null; if (x != null) def.setz(x); }, ms); } }); };
  const ZP_PARAM = {
    musik: Object.assign({ druck: "stumm" }, gedrosselt(B0[0], 90)), hg: Object.assign({ druck: "hg" }, gedrosselt(B0[1], 90)), los: Object.assign({ druck: "mitte", wort: LOS_TEXT }, gedrosselt(B0[2], 350)),
    spannung: Object.assign({ druck: "friedlich", wort: SP_TEXT }, gedrosselt(B0[3], 150)), tempo: Object.assign({ druck: "mitte" }, gedrosselt(B1[0], 250)), hall: Object.assign({ druck: "mitte" }, gedrosselt(B1[1], 150)),
    fxlaut: Object.assign({ druck: "stumm" }, gedrosselt(B1[2], 90), { name: W("💥 Effekt-Lautstärke", "💥 Effect volume") }), echohall: Object.assign({ druck: "mitte" }, gedrosselt(B1[3], 150)),
    filter: Object.assign({ druck: "null" }, fxDef("filter", W("🎛 Filter", "🎛 Filter"), -100, 100, 4, 0, v => v === 0 ? W("offen", "open") : v < 0 ? W("Tiefpass ", "Low-pass ") + (-v) + " %" : W("Hochpass ", "High-pass ") + v + " %")),
    reso: Object.assign({ druck: "null" }, fxDef("reso", W("〰 Resonanz", "〰 Resonance"), 0, 100, 5, 15)),
    delay: Object.assign({ druck: "null" }, fxDef("echo", W("🔁 Delay", "🔁 Delay"), 0, 100, 4, 0)),
    rueck: Object.assign({ druck: "null" }, fxDef("rueck", W("↻ Rückkopplung", "↻ Feedback"), 0, 90, 5, 35)),
    zeit: Object.assign({ druck: "null" }, fxDef("zeit", W("⏱ Delay-Länge", "⏱ Delay time"), 0, 4, 1, 2, v => ["1/8", "1/8·", "1/4", "1/4·", "1/2"][v] || "")),
    drive: Object.assign({ druck: "null" }, fxDef("drive", W("🔥 Drive", "🔥 Drive"), 0, 100, 4, 0)),
    crush: Object.assign({ druck: "null" }, fxDef("crush", W("👾 Bitcrusher", "👾 Bitcrusher"), 0, 100, 4, 0)),
    rate: Object.assign({ druck: "null" }, fxDef("rate", W("📉 Sample-Rate", "📉 Sample rate"), 0, 100, 4, 0)),
    ring: Object.assign({ druck: "null" }, fxDef("ring", W("🔔 Ringmodulator", "🔔 Ring mod"), 0, 100, 4, 0)),
    flanger: Object.assign({ druck: "null" }, fxDef("flanger", W("🌀 Flanger", "🌀 Flanger"), 0, 100, 4, 0)),
    gate: Object.assign({ druck: "null" }, fxDef("gate", W("✂ Trance-Gate", "✂ Trance gate"), 0, 100, 4, 0)),
    wobble: Object.assign({ druck: "null" }, fxDef("wobble", W("〽 Wobble", "〽 Wobble"), 0, 100, 4, 0)),
    nichts: { name: "–", lo: 0, hi: 1, schritt: 0, lies: () => 0, setz: () => {}, druck: "", text: () => "" }
  };
  const BANKEN = ["A", "B", "FX"]; /* + IN1 / IN2, wenn Eingänge an sind (bankenNeu) */
  const FX_PARAMS = ["filter", "reso", "delay", "rueck", "zeit", "drive", "crush", "rate", "gate", "ring", "flanger", "wobble"];
  const NORMAL_PARAMS = ["musik", "hg", "los", "spannung", "tempo", "hall", "fxlaut", "echohall"];
  /* 🎙 Zuhören: Empfindlichkeit und Mindestabstand auf einen Regler legen (halten + drehen), drücken = Grundwert */
  Object.assign(ZP_PARAM, { sp_empf: sprRegler("empf", W("🎙 Empfindlichkeit", "🎙 Sensitivity"), 10, 100, 10, 50, " %"),
    sp_abstand: sprRegler("abstandS", W("🎙 Abstand Ortswechsel", "🎙 Place gap"), 0, 120, 5, 20, " s") });
  NORMAL_PARAMS.push("sp_empf", "sp_abstand");
  const BANK_FARBE = { MIX: "#ffe8b0", SPUR: "#ff9a80", A: "#ffc830", B: "#f0dca0", FX: "#ff7a20", GLITCH: "#ff2a5a", MOD: "#fff8ec" };
  const ZP_AKT = {
    play: [W("▶ Musik an/aus", "▶ Music on/off"), W("Musik", "music")], stop: [W("■ Alles aus", "■ All off"), W("aus", "off")],
    passiert: [W("⚡ Etwas passiert", "⚡ Something happens"), "⚡"], stille: [W("🤫 Stille", "🤫 Silence"), "🤫"], neubesetzen: [W("🎲 Neu besetzen", "🎲 Re-cast"), "🎲"],
    sprechen: [W("🎙 Sprechen", "🎙 Speak"), "🎙"], zuhoeren: [W("🎙 Zuhören an/aus", "🎙 Listening on/off"), "🎙"], vorschlag_weg: [W("💡 Vorschlag verwerfen", "💡 Drop suggestion"), "💡✕"],
    mischung_als_satz: [W("➕ Mischung als Satz", "➕ Mix as sentence"), "➕"], aufnahme: [W("⏺ Aufnahme an/aus (5 s halten)", "⏺ Record on/off (hold 5 s)"), "⏺ 5 s"],
    seite_vor: [W("➡ nächste Seite", "➡ next page"), W("Seite", "page")], seite_zurueck: [W("⬅ vorige Seite", "⬅ previous page"), W("◀ Seite", "◀ page")],
    bank: [W("⟲ Reglerbank wechseln", "⟲ Next knob bank"), W("Bank", "bank")], hg: [W("🌲 Hintergrund an/aus", "🌲 Backdrop on/off"), "🌲"],
    fx_aus: [W("✨ Effekte zurücksetzen", "✨ Reset effects"), W("FX aus", "FX off")],
    loop: [W("🔁 Looper: nächste Schicht aufnehmen", "🔁 Looper: record next layer"), "🔁"], overdub: [W("⏺ Overdub auf die letzte Schicht", "⏺ Overdub onto the last layer"), "⏺ OD"],
    szene_weiter: [W("📜 Nächste Szene (Abend-Ablauf)", "📜 Next scene (session flow)"), "📜 ▶"], szene_zurueck: [W("📜 Vorige Szene (Abend-Ablauf)", "📜 Previous scene"), "📜 ◀"], check: [W("✅ Bühnen-Check", "✅ Stage check"), "✅"], midiweg: [W("🔀 MIDI-Weg öffnen", "🔀 Open MIDI route"), "MIDI"], drop: [W("⚡ Drop auslösen", "⚡ Trigger drop"), "⚡ Drop"],
    filterzu: [W("🎛 Filter zu – solange gedrückt", "🎛 Filter close – while held"), W("Filter", "filter")],
    filterhoch: [W("🎛 Hochpass – solange gedrückt", "🎛 High-pass – while held"), W("Hochpass", "high-pass")],
    echowurf: [W("🔁 Echo-Wurf – solange gedrückt", "🔁 Echo throw – while held"), W("Echo-Wurf", "echo throw")],
    stotter: [W("🔂 Stotter 1/16 – solange gedrückt", "🔂 Stutter 1/16 – while held"), W("Stotter", "stutter")],
    rueckwaerts: [W("⏪ Rückwärts – solange gedrückt", "⏪ Reverse – while held"), W("Rückwärts", "reverse")],
    bandstop: [W("⏏ Tape-Stop – solange gedrückt", "⏏ Tape stop – while held"), W("Tape-Stop", "tape stop")],
    crushhalt: [W("👾 Bitcrush voll – solange gedrückt", "👾 Full crush – while held"), W("Crush", "crush")],
    tap: [W("⏱ Tap-Tempo", "⏱ Tap tempo"), "Tap"], mischer: [W("🎚 Mischpult ein/aus", "🎚 Mixer on/off"), W("Mischer", "mixer")], beats: [W("🥁 Drumpad (Beats) auf/zu", "🥁 Drum pad (beats) open/close"), W("Drums", "drums")], spurmix: [W("🎛 Spuren der Stimmung (Lautstärken)", "🎛 Mood tracks (levels)"), W("Spuren", "tracks")], autopilot: [W("🤖 Autopilot umschalten", "🤖 Toggle autopilot"), "🤖"],
    set_weiter: [W("🎬 nächster Song im Set", "🎬 next song in set"), W("Song ▶", "song ▶")], set_zurueck: [W("🎬 voriger Song im Set", "🎬 previous song in set"), W("◀ Song", "◀ song")],
    nichts: ["– " + W("nichts", "nothing") + " –", ""]
  };
  ZP_AKT.mixab = [W("🎚 Mischung A/B umschalten", "🎚 Switch mix A/B"), W("Mix A/B", "mix A/B")];
  const HALTEN = { filterzu: 1, filterhoch: 1, echowurf: 1, stotter: 1, rueckwaerts: 1, bandstop: 1, crushhalt: 1 };
  const ZP_TASTEN = ["PLAY", "STOP", "PAD", "REC", "TEMPO", "ZS3", "CTRL", "ALT+PLAY", "ALT+STOP", "ALT+PAD", "ALT+REC", "ALT+TEMPO", "ALT+ZS3", "ALT+CTRL"];
  const ZP_STANDARD = {
    regler: { "A:stimmung": ["musik", "spannung", "hg", "los"], "A:ort": ["hg", "wetter", "los", "hall"], "A:momente": ["fxlaut", "spannung", "hall", "tempo"],
      B: ["tempo", "hall", "fxlaut", "echohall"], FX: ["filter", "delay", "crush", "gate"] },
    /* Grund-Karte der gemeinsamen Bibliothek (tasten-grund.json): PLAY Start/Stop · STOP alles still · REC Aufnahme · TEMPO Tap */
    tasten: { PLAY: "play", STOP: "stop", PAD: "passiert", REC: "aufnahme", TEMPO: "tap", ZS3: "spurmix", CTRL: "mischer",
      "ALT+PLAY": "fx_aus", "ALT+STOP": "filterzu", "ALT+PAD": "beats", "ALT+REC": "stille", "ALT+TEMPO": "neubesetzen", "ALT+ZS3": "echowurf", "ALT+CTRL": "stotter" }
  };
  let ZB = JSON.parse(JSON.stringify(ZP_STANDARD));
  try { const g = JSON.parse(lies("imres-zyn-beleg", "null")); if (g && g.regler && g.tasten) { Object.assign(ZB.regler, g.regler); Object.assign(ZB.tasten, g.tasten); ZB.v = g.v || 0; } else ZB.v = 111; } catch (_) { ZB.v = 111; }
  const belegMerken = () => schreib("imres-zyn-beleg", JSON.stringify(ZB));
  /* einmalig: CTRL wird zum Mischpult-Knopf (vorher: nächste Seite – geht auch mit ALT + ▶) */
  if (lies("imres-zyn-misch1", "") !== "1") { if (ZB.tasten.CTRL === "seite_vor") ZB.tasten.CTRL = "mischer"; schreib("imres-zyn-misch1", "1"); belegMerken(); }
  if (lies("imres-zyn-beats1", "") !== "1") { if (ZB.tasten["ALT+PAD"] === "sprechen") ZB.tasten["ALT+PAD"] = "beats"; schreib("imres-zyn-beats1", "1"); belegMerken(); }
  /* 1.11: REC = Aufnahme (5 s halten), Stille auf ALT + REC (Grund-Karte); die Takt-Quelle liegt auf keiner Taste mehr */
  /* Merker steckt in der Belegung selbst (v): auch eine zurückgespielte Sicherung von vorher wird so umgestellt */
  if (!(ZB.v >= 111)) {
    if (ZB.tasten.REC === "stille" && ZB.tasten["ALT+REC"] === "aufnahme") { ZB.tasten.REC = "aufnahme"; ZB.tasten["ALT+REC"] = "stille"; }
    Object.keys(ZB.tasten).forEach(k => { if (ZB.tasten[k] === "takt") ZB.tasten[k] = k === "ALT+TEMPO" ? "neubesetzen" : "nichts"; });
    ZB.v = 111; schreib("imres-zyn-rec111", "1"); belegMerken();
  }
  Object.keys(ZB.tasten).forEach(k => { if (ZB.tasten[k] === "takt") ZB.tasten[k] = "nichts"; });   /* auch später nie */
  if (lies("imres-zyn-spur1", "") !== "1") { if (ZB.tasten.ZS3 === "seite_zurueck") ZB.tasten.ZS3 = "spurmix"; schreib("imres-zyn-spur1", "1"); belegMerken(); }
  if (lies("imres-zyn-wetter1", "") !== "1") { const o = ZB.regler["A:ort"]; if (!o || o.join() === "hg,los,spannung,hall") { ZB.regler["A:ort"] = ["hg", "wetter", "los", "hall"]; belegMerken(); } schreib("imres-zyn-wetter1", "1"); }
  let vorBeats = "stimmung";
  const bankName = () => BANKEN[bank] || "A";
  /* Mischpult (CTRL): vier Regler für die Lautstärken – drücken+drehen legt etwas anderes auf den Regler */
  let mischAn = false, spurAn = false, spurSeite = 0, reiheTipp = null;
  const MIX_STD = ["musik", "hg", "in1_laut", "fxlaut", "balance", "in2_laut", "hall", "karte_haupt"];
  const MIX_LISTE = ["musik", "hg", "fxlaut", "karte_haupt", "karte_kh", "in1_laut", "in2_laut", "in1_pegel", "in2_pegel", "hall", "echohall", "in1_hall", "in2_hall", "in1_pan", "in2_pan", "balance"];
  /* Balance statt Boost in der zweiten Reihe (Boost bleibt wählbar) */
  if (lies("imres-zyn-misch2", "") !== "1") { if (ZB.regler.MIX && ZB.regler.MIX[4] === "boost") { ZB.regler.MIX[4] = "balance"; belegMerken(); } schreib("imres-zyn-misch2", "1"); }
  /* Klangwelten haben ein eigenes Mischpult (eigene Belegung) */
  const MIXW_STD = ["w_gesamt", "w_ger", "w_sz", "w_wetter", "w_spannung", "w_leben", "w_raum", "karte_haupt"];
  const MIXW_LISTE = ["w_gesamt", "w_ger", "w_sz", "w_wetter", "w_spannung", "w_leben", "w_raum", "w_weite", "karte_haupt", "karte_kh"];
  const mixSlot = () => SEITE === "welten" ? "MIXW" : "MIX", mixStd = () => SEITE === "welten" ? MIXW_STD : MIX_STD, mixListe = () => SEITE === "welten" ? MIXW_LISTE : MIX_LISTE;
  const mixKeys = () => { const l = (ZB.regler[mixSlot()] || []).slice(), st = mixStd(); for (let i = 0; i < 8; i++) if (!l[i]) l[i] = st[i]; return l.slice(0, 8); };
  /* Regler der Klangwelten – über die Schnittstelle der Seite (window.ImresWelten) */
  const WA = () => SEITE === "welten" && window.ImresWelten && window.ImresWelten.mix ? window.ImresWelten : null;
  const wMix = () => { const a = WA(); try { return a ? a.mix() : null; } catch (_) { return null; } };
  const wPar = (name, feld, k, lo, hi, schritt, neutral) => gedrosselt({ name, lo, hi, schritt, neutral, druck: "mitte", text: v => Math.round(v) + " %",
    lies: () => { const m = wMix(); if (!m) return neutral; const f = typeof feld === "function" ? feld(m) : feld; return m[f] != null ? +m[f] : neutral; },
    setz: v => { const a = WA(), m = wMix(); if (a) a.regler(typeof k === "function" ? k(m || {}) : k, v); } }, 80);
  const wEpisch = m => !!(m && m.welt && m.welt.episch);
  Object.assign(ZP_PARAM, {
    w_gesamt: wPar(W("🔊 Lautstärke", "🔊 Volume"), "gesamt", "gesamt", 0, 100, 2, 70),
    w_ger: wPar(W("🎭 Geräusche", "🎭 Sounds"), "ger", "ger-laut", 0, 150, 2, 100),
    w_sz: wPar(W("⏳ Szenen", "⏳ Scenes"), "sz", "sz-laut", 0, 150, 2, 100),
    w_wetter: wPar(W("🌦 Wetter", "🌦 Weather"), "wlaut", "wlaut", 0, 150, 2, 100),
    w_spannung: Object.assign(wPar(W("😨 Spannung", "😨 Tension"), "spannung", "spannung", 0, 100, 5, 0), { druck: "null" }),
    w_leben: wPar(W("🐾 Lebendigkeit", "🐾 Liveliness"), "leben", "leben", 0, 200, 5, 100),
    w_raum: wPar(W("🏛 Raumhall", "🏛 Room reverb"), m => wEpisch(m) ? "ehall" : "raum", m => wEpisch(m) ? "ehall" : "raum", 0, 100, 5, 50),
    w_weite: wPar(W("🌌 Weite (episch)", "🌌 Width (epic)"), "eweite", "eweite", 0, 100, 5, 45)
  });
  ZP_PARAM.w_wetter.text = v => { const m = wMix(); return (m && !m.wetter ? W("(kein Wetter) ", "(no weather) ") : "") + Math.round(v) + " %"; };
  /* ZS3 in den Klangwelten: jede Schicht der Welt einzeln, dazu Lebendigkeit und Raum */
  const weltMerk = {};
  function weltKanaele() {
    const a = WA(), m = wMix(); if (!a || !m || !m.welt) return [];
    const l = m.betten.map((x, i) => ({ name: "🌿 " + (x.name || W("Schicht ", "Layer ") + (i + 1)), lo: 0, hi: 150, schritt: 5, neutral: 100, wBett: i,
      lies: () => { const y = wMix(); return y && y.betten[i] ? y.betten[i].v : 100; }, setz: v => a.regler("b" + i, v),
      text: v => { const y = wMix(), b = y && y.betten[i]; return (v ? Math.round(v) + " %" : W("🔇 aus", "🔇 off")) + (b && b.ruht ? W(" · ruht", " · resting") : ""); },
      aktion: () => { const y = wMix(), v = y && y.betten[i] ? y.betten[i].v : 100, k = (m.welt.id) + ":" + i; if (v > 0) { weltMerk[k] = v; a.regler("b" + i, 0); zeige("🔇 " + x.name); } else { a.regler("b" + i, weltMerk[k] || 100); zeige("🔊 " + x.name); } },
      drucktext: W("drücken: aus/an", "push: off/on") }));
    l.push(Object.assign({}, ZP_PARAM.w_leben, { aktion: () => { a.regler("leben", 100); zeige("🐾 " + W("Lebendigkeit normal", "Liveliness normal")); }, drucktext: W("drücken: normal", "push: normal") }));
    l.push(Object.assign({}, ZP_PARAM.w_raum, { aktion: () => { a.regler(wEpisch(wMix()) ? "ehall" : "raum", wEpisch(wMix()) ? 75 : 50); }, drucktext: W("drücken: normal", "push: normal") }));
    if (m.welt.episch) l.push(Object.assign({}, ZP_PARAM.w_weite, { aktion: () => a.regler("eweite", 45), drucktext: W("drücken: normal", "push: normal") }));
    l.push(Object.assign({}, ZP_PARAM.w_wetter, { aktion: () => { const y = wMix(); a.regler("wlaut", y && y.wlaut > 0 ? 0 : 100); }, drucktext: W("drücken: aus/an", "push: off/on") }));
    return l;
  }

  /* ===================== 🎚 Mischer: Pegel, Stumm, Solo, sanftes Blenden, Mischungen A/B, Balance, Obergrenzen ===================== */
  const MX = (() => { let m = {}; try { m = JSON.parse(lies("imres-zp-mx", "{}")) || {}; } catch (_) { m = {}; }
    return Object.assign({ bal: 0, stumm: {}, grenze: {}, ab: "A", A: null, B: null, blend: 2.5, db: true, solo: null, soloStumm: [] }, m); })();
  const mxMerken = () => schreib("imres-zp-mx", JSON.stringify(MX));
  const MX_FARBE = { w_gesamt: "#ffc830", w_ger: "#ff7a20", w_sz: "#e0b070", w_wetter: "#80d8c0", w_spannung: "#e04060", w_leben: "#5ad08a", w_raum: "#d090ff", w_weite: "#b890e0", musik: "#ffc830", hg: "#5ad08a", fxlaut: "#ff7a20", in1: "#ff9a80", in2: "#d090ff", mit: "#ffd890", karte: "#f0dca0", boost: "#ff5a3a", hall: "#e0b070", echohall: "#f0c890", balance: "#fff0c8" };
  const mxGruppe = k => /^in1_/.test(k) ? "in1" : /^in2_/.test(k) ? "in2" : /^mit_/.test(k) ? "mit" : /^karte_/.test(k) ? "karte" : k;
  const mxFarbe = k => MX_FARBE[mxGruppe(k)] || "#e0c890";
  /* welcher Messpunkt zu welchem Regler gehört (Hall hat keinen eigenen) */
  const MX_MESS = { w_gesamt: "gesamt", w_ger: "ger", w_sz: "sz", w_wetter: "wetter", w_spannung: "gesamt", w_leben: "gesamt", w_raum: "gesamt", w_weite: "gesamt", musik: "musik", hg: "hg", fxlaut: "fx", in1: "in1", in2: "in2", mit: "mit", karte: "gesamt", boost: "gesamt", balance: "gesamt" };
  const MX_STUMMBAR = ["w_gesamt", "w_ger", "w_sz", "w_wetter", "w_raum", "w_weite", "musik", "hg", "fxlaut", "in1_laut", "in2_laut", "mit_laut", "hall", "echohall", "in1_hall", "in2_hall", "karte_haupt", "karte_kh"];
  const MX_QUELLEN = ["w_ger", "w_sz", "w_wetter", "musik", "hg", "fxlaut", "in1_laut", "in2_laut", "mit_laut"];
  const MX_GRENZBAR = MX_STUMMBAR.concat(["boost", "w_leben", "w_spannung"]);
  /* dB je Regler – dieselben Kurven wie in der Bühne; 0 dB = Regler ganz oben */
  const db10 = v => 30 * Math.log10(v / 10);
  const db100 = (e, v) => e * 20 * Math.log10(v / 100);
  const MX_DB = { w_gesamt: v => db100(1.6, v), w_ger: v => db100(1.3, v), w_sz: v => db100(1.3, v), w_wetter: v => db100(1.3, v), musik: db10, hg: db10, fxlaut: db10, in1_laut: v => 32 * Math.log10(v / 100), in2_laut: v => 32 * Math.log10(v / 100), mit_laut: v => 30 * Math.log10(v / 100) };
  /* „Normal“-Stellung je Regler (Strich am Fader) */
  const MX_NORMAL = { w_gesamt: 70, w_ger: 100, w_sz: 100, w_wetter: 100, w_spannung: 0, w_leben: 100, w_raum: 50, w_weite: 45, musik: 8, hg: 5, fxlaut: 8, in1_laut: 80, in2_laut: 80, mit_laut: 70, hall: 5, echohall: 5, balance: 0, boost: 0, in1_pan: 0, in2_pan: 0, in1_pegel: 100, in2_pegel: 100 };
  const dbText = d => !isFinite(d) ? "−∞\u00a0dB" : Math.abs(d) < .05 ? "0\u00a0dB" : d > 0 ? "+" + d.toFixed(1).replace(".", W(",", ".")) + "\u00a0dB" : "−" + (d <= -10 ? Math.round(-d) : (-d).toFixed(1).replace(".", W(",", "."))) + "\u00a0dB";
  let mxRev = null, mxRevN = 0;
  const mxKey = r => { const n = Object.keys(ZP_PARAM).length; if (!mxRev || mxRevN !== n) { mxRev = new Map(); mxRevN = n; Object.keys(ZP_PARAM).forEach(k => mxRev.set(ZP_PARAM[k], k)); } return mxRev.get(r); };
  const mxKlemmen = (k, v) => { const g = MX.grenze[k]; return g != null ? Math.min(v, g) : v; };
  const mxEingangAus = k => /^in[12]_/.test(k) && !(kanalHol(+k[2] - 1) || {}).an;
  ZP_PARAM.balance = { name: W("⚖ Balance", "⚖ Balance"), lo: -10, hi: 10, schritt: 1, neutral: 0, druck: "null", lies: () => MX.bal, setz: v => balanceSetz(v),
    text: v => v === 0 ? W("ausgewogen", "balanced") : v < 0 ? W("mehr Musik ", "more music ") + (-v) : W("mehr Instrument ", "more instrument ") + v };
  /* Balance: dreht Musik und angesteckte Instrumente (samt Mitspielern) gegeneinander */
  function balanceSetz(v) {
    v = Math.max(-10, Math.min(10, Math.round(v))); const d = v - MX.bal; if (!d) return; MX.bal = v; mxMerken();
    const schieb = (k, f) => { const r = ZP_PARAM[k]; if (!r || MX.stumm[k] != null) return; r.setz(mxKlemmen(k, rasten(r.lies() + f * (r.hi - r.lo) / 25, r))); };
    schieb("musik", -d);
    ["in1_laut", "in2_laut", "mit_laut"].forEach(k => { if (k === "mit_laut" ? (typeof MS !== "undefined" && MS.an) : !mxEingangAus(k)) schieb(k, d); });
  }
  /* sanft auf einen Wert fahren */
  const mxBlend = {};
  function mxBlenden(k, ziel, sek, fertig) {
    const r = ZP_PARAM[k]; if (!r) return; if (mxBlend[k]) clearInterval(mxBlend[k].t); delete mxBlend[k];
    const v0 = r.lies(), schritte = Math.max(1, Math.round(sek * 1000 / 50)); let n = 0;
    if (!(sek > 0) || v0 === ziel) { r.setz(ziel); if (fertig) fertig(); zpReglerAnzeige(); return; }
    mxBlend[k] = { ziel, t: setInterval(() => { n++;
      if (n >= schritte) { clearInterval(mxBlend[k].t); delete mxBlend[k]; r.setz(ziel); if (fertig) fertig(); zpZeichnen(true); }
      else r.setz(rasten(v0 + (ziel - v0) * n / schritte, r));
      zpReglerAnzeige(); }, 50) };
  }
  const mxZiel = (k, r) => mxBlend[k] ? mxBlend[k].ziel : r.lies();
  /* stumm / wieder an – sanft (Tippen) oder sofort (Regler drücken); der Wert davor bleibt erhalten */
  function mxStumm(k, sanft) {
    const r = ZP_PARAM[k]; if (!r) return; const sek = sanft ? MX.blend : 0;
    if (MX.stumm[k] != null) {
      const ziel = mxKlemmen(k, MX.stumm[k] > r.lo ? MX.stumm[k] : MX_NORMAL[k] != null ? MX_NORMAL[k] : Math.round((r.lo + r.hi) * .7));
      delete MX.stumm[k]; MX.soloStumm = (MX.soloStumm || []).filter(x => x !== k); mxMerken(); mxBlenden(k, ziel, sek);
      zeige((sanft ? "↗ " : "🔊 ") + r.name, null, sanft ? W("blendet ein …", "fading in …") : W("wieder an", "back on"));
    } else {
      const v = mxZiel(k, r);
      if (v <= r.lo) { const ziel = mxKlemmen(k, MX_NORMAL[k] != null ? MX_NORMAL[k] : Math.round((r.lo + r.hi) * .7)); mxBlenden(k, ziel, sek); zeige((sanft ? "↗ " : "🔊 ") + r.name); }
      else { MX.stumm[k] = v; mxMerken(); mxBlenden(k, r.lo, sek); zeige((sanft ? "↘ " : "🔇 ") + r.name, null, sanft ? W("blendet aus …", "fading out …") : W("stumm", "muted")); }
    }
    zpZeichnen(true);
  }
  /* Solo: nur diesen Weg hören – die anderen Quellen werden kurz stumm, nochmal halten holt sie zurück */
  function mxSoloAus() {
    (MX.soloStumm || []).forEach(q => { if (MX.stumm[q] != null) { const z = mxKlemmen(q, MX.stumm[q]); delete MX.stumm[q]; mxBlenden(q, z, .3); } });
    MX.solo = null; MX.soloStumm = []; mxMerken();
  }
  function mxSolo(k) {
    if (!MX_QUELLEN.includes(k)) { zeige("🎧 Solo", null, SEITE === "welten" ? W("geht für Geräusche, Szenen und Wetter", "works for sounds, scenes and weather") : W("geht für Musik, Hintergrund, Effekte, IN1, IN2 und Mitspieler", "works for music, backdrop, effects, IN1, IN2 and ensemble")); return; }
    const war = MX.solo; if (war) mxSoloAus();
    if (war === k) { zeige("🎧 " + W("Solo aus", "Solo off")); zpZeichnen(true); return; }
    MX.solo = k; MX.soloStumm = [];
    MX_QUELLEN.forEach(q => { const r = ZP_PARAM[q]; if (q === k || !r || (SEITE === "welten") !== /^w_/.test(q) || MX.stumm[q] != null || mxEingangAus(q) || (q === "mit_laut" && !(typeof MS !== "undefined" && MS.an))) return; const v = mxZiel(q, r); if (v <= r.lo) return; MX.stumm[q] = v; MX.soloStumm.push(q); mxBlenden(q, r.lo, .3); });
    mxMerken(); if (MX.stumm[k] != null) mxStumm(k, false);
    zeige("🎧 Solo: " + ZP_PARAM[k].name, null, W("nochmal halten: Solo aus", "hold again: solo off")); zpZeichnen(true);
  }
  /* zwei Mischungen (A · Probe / B · Auftritt): die jetzige wird beim Umschalten gemerkt */
  /* Bühne und Klangwelten haben je ihre eigenen Mischungen A/B */
  const mxAbAkt = () => (SEITE === "welten" ? MX.wab : MX.ab) || "A", mxAbSetz = x => { if (SEITE === "welten") MX.wab = x; else MX.ab = x; }, mxAbSlot = x => (SEITE === "welten" ? "w" : "") + x;
  const MX_AB_NAME = { A: W("A · Probe", "A · rehearsal"), B: W("B · Auftritt", "B · gig") };
  const mxAbKeys = () => [...new Set(mixListe())].filter(k => ZP_PARAM[k] && ZP_PARAM[k].schritt && !/^karte_|_pegel$/.test(k) && k !== "balance" && k !== "w_spannung");
  function mxSchnapp() { const w = {}; mxAbKeys().forEach(k => { w[k] = MX.stumm[k] != null ? MX.stumm[k] : mxZiel(k, ZP_PARAM[k]); }); return { w, stumm: Object.keys(MX.stumm).filter(k => w[k] != null), bal: MX.bal }; }
  function mxAB(ziel) {
    ziel = ziel || (mxAbAkt() === "A" ? "B" : "A"); if (ziel === mxAbAkt()) { zeige("🎚 " + MX_AB_NAME[ziel], null, W("ist schon aktiv", "already active")); return; }
    if (MX.solo) mxSoloAus();
    MX[mxAbSlot(mxAbAkt())] = mxSchnapp(); const s = MX[mxAbSlot(ziel)]; mxAbSetz(ziel);
    if (s && s.w) {
      Object.keys(s.w).forEach(k => { const r = ZP_PARAM[k]; if (!r) return; const st = (s.stumm || []).includes(k); if (st) MX.stumm[k] = s.w[k]; else delete MX.stumm[k]; mxBlenden(k, st ? r.lo : mxKlemmen(k, s.w[k]), 1); });
      MX.bal = s.bal || 0; zeige("🎚 " + MX_AB_NAME[ziel], null, W("Mischung geladen", "mix loaded"));
    } else { MX[mxAbSlot(ziel)] = mxSchnapp(); zeige("🎚 " + MX_AB_NAME[ziel] + W(" angelegt", " created"), null, W("übernimmt die jetzige Mischung – ab jetzt merkt sie sich deine Änderungen", "starts from the current mix – remembers your changes from now on")); }
    mxMerken(); zpZeichnen(true); ledsMelden();
  }
  /* Pegelanzeige im Mischer */
  const mxSpitze = {}, mxClip = {};
  setInterval(() => {
    if (!panelAktiv() || zpRuhe || document.hidden || !zpEl) return; const P = SEITE === "welten" ? WA() : window.ImresPult; if (!P || !P.pegel) return;
    let p; try { p = P.pegel(); } catch (_) { return; } if (!p) return; const mi = mischAktiv(), ks = mi ? mixKeys() : [], pl = mi ? null : panelListe(), jetzt = Date.now();
    $$(".zp-mf", zpEl).forEach((el, i) => { const b = el.querySelector(".pm b"); if (!b) return; const k = ks[i], q = mi ? MX_MESS[mxGruppe(k)] : null, wb = pl && pl[i] ? pl[i].wBett : null;
      const s = q ? p[q] || 0 : wb != null ? (p.betten || [])[wb] || 0 : 0, neu = Math.max(s, (mxSpitze[i] || 0) * .8); mxSpitze[i] = neu;
      const d = neu > 1e-5 ? 20 * Math.log10(neu) : -99; const h = (100 - Math.max(0, Math.min(100, (d + 48) / 48 * 100))) / 100, hs = h.toFixed(2); if (b.dataset.h !== hs) { b.dataset.h = hs; b.style.transform = "scaleY(" + hs + ")"; }
      if ((q || wb != null) && (q === "gesamt" ? p.begrenzt > 4 : s >= .99)) mxClip[i] = jetzt; el.classList.toggle("clip", jetzt - (mxClip[i] || 0) < 1200); });
  }, 80);
  /* Einstellungen des Mischers: Anzeige, Blendzeit, Mischungen, Obergrenzen */
  function mxMenue(fokusK) {
    const zz = (id, t, w, u) => '<button type="button" data-zm="' + id + '">' + t + (w != null ? "<b>" + w + "</b>" : "") + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const neu = id => () => mxMenue(id), BL = [1, 2.5, 5];
    const gText = k => { const r = ZP_PARAM[k], g = MX.grenze[k]; if (g == null) return W("frei", "free"); return "🔒 " + W("bis ", "max ") + (MX.db && MX_DB[k] ? (g <= r.lo ? "−∞ dB" : dbText(MX_DB[k](g))) : r.text ? r.text(g) : Math.round(proz(g, r.lo, r.hi) * 100) + " %"); };
    const a = { zu: menueZu,
      db: () => { MX.db = !MX.db; mxMerken(); zpZeichnen(true); neu("db")(); },
      blend: () => { MX.blend = BL[(BL.indexOf(MX.blend) + 1) % BL.length]; mxMerken(); neu("blend")(); },
      ab: () => { mxAB(); neu("ab")(); },
      alle: () => { MX_QUELLEN.concat(["w_gesamt", "karte_haupt", "karte_kh", "boost"]).filter(k => (SEITE === "welten") === /^w_|^karte_/.test(k)).forEach(k => { const r = ZP_PARAM[k]; if (r && !mxEingangAus(k) && !(k === "mit_laut" && !(typeof MS !== "undefined" && MS.an))) MX.grenze[k] = MX.stumm[k] != null ? MX.stumm[k] : mxZiel(k, r); }); mxMerken(); zeige("🔒 " + W("Grenzen = jetzige Stellung", "Limits = current position")); neu("alle")(); },
      frei: () => { MX.grenze = {}; mxMerken(); zeige("🔓 " + W("Alle Grenzen aufgehoben", "All limits cleared")); neu("frei")(); } };
    let h = zz("db", "📏 " + W("Anzeige: ", "Display: "), MX.db ? "dB" : "%", W("dB: 0 = Regler ganz oben, −6 dB = halb so laut", "dB: 0 = knob at top, −6 dB = half as loud")) +
      zz("blend", "↘ " + W("Sanft blenden: ", "Fade time: "), String(MX.blend).replace(".", W(",", ".")) + " s", W("Tippen auf einen Kanal blendet so lange aus / ein", "tapping a channel fades out / in this long")) +
      zz("ab", "🎚 " + W("Mischung: ", "Mix: "), MX_AB_NAME[mxAbAkt()], W("umschalten (im Mischer auch mit ◀ ▶)", "switch (in the mixer also ◀ ▶)")) +
      '<p class="hinweis">🔒 ' + W("Obergrenzen – höher lässt sich der Regler nicht drehen. Antippen: jetzige Stellung / frei · ◀ ▶ verschieben", "Upper limits – the knob won't go higher. Tap: current position / free · ◀ ▶ move") + "</p>";
    MX_GRENZBAR.forEach(k => { const r = ZP_PARAM[k]; if (!r || (SEITE === "welten") !== /^w_|^karte_/.test(k) || (/^in[12]_/.test(k) && mxEingangAus(k) && MX.grenze[k] == null) || (k === "mit_laut" && !(typeof MS !== "undefined" && MS.an) && MX.grenze[k] == null)) return;
      h += zz("g:" + k, r.name + ": ", gText(k));
      a["g:" + k] = () => { if (MX.grenze[k] != null) delete MX.grenze[k]; else MX.grenze[k] = MX.stumm[k] != null ? MX.stumm[k] : mxZiel(k, r); mxMerken(); neu("g:" + k)(); };
      a["g:" + k + ":stufe"] = st => { const g = MX.grenze[k] != null ? MX.grenze[k] : r.hi; const ng = rasten(g + st * Math.max(r.schritt, (r.hi - r.lo) / 20), r); MX.grenze[k] = ng;
        const v = mxZiel(k, r); if (MX.stumm[k] == null && v > ng) mxBlenden(k, ng, .3); if (MX.stumm[k] != null && MX.stumm[k] > ng) MX.stumm[k] = ng; mxMerken(); neu("g:" + k)(); }; });
    h += zz("alle", "🔒 " + W("Alle Lautstärken: jetzige Stellung als Grenze", "All levels: current position as limit"), null, W("Musik, Hintergrund, Effekte, Instrumente, Gesamt, Boost", "music, backdrop, effects, instruments, master, boost")) + zz("frei", "🔓 " + W("Alle Grenzen aufheben", "Clear all limits"));
    const m = menue("<h3>🎚 " + W("Mischer", "Mixer") + '</h3><div class="reihe zyn-opt">' + h + '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
    menueArt = "mischer"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }
  const mischAktiv = () => mischAn && (SEITE === "buehne" || SEITE === "welten");
  const spurAktiv = () => spurAn && (SEITE === "buehne" ? !!(window.ImresPult && window.ImresPult.spurMix) : !!WA());
  const panelAktiv = () => mischAktiv() || spurAktiv();
  const panelReihe = () => (reiheTipp != null ? reiheTipp : alt) ? 1 : 0;
  function mischer(an) {
    mischAn = an == null ? !mischAn : an; if (mischAn) spurAn = false; else tourMelde("mischer-zu"); if (mischAn && typeof karteLaden === "function") karteLaden(true);
    if (mischAn) zeige("🎚 " + W("Mischpult", "Mixer") + " · " + MX_AB_NAME[mxAbAkt()], null, W("Tippen: sanft aus/an · halten: Solo · ziehen: Lautstärke · ◀ ▶: Mischung A/B", "tap: fade out/in · hold: solo · drag: level · ◀ ▶: mix A/B"));
    zpZeichnen(true); ledsMelden();
  }
  /* Spur-Fenster (ZS3): jede Spur der jetzigen Stimmung einzeln, dazu Kulisse und Begleit-Schichten */
  function spurFenster(an) {
    if (SEITE === "buehne" ? !(window.ImresPult && window.ImresPult.spurMix) : !WA()) { zeige(W("Spuren gibt es hier nicht", "No tracks here")); return; }
    spurAn = an == null ? !spurAn : an; if (spurAn) { mischAn = false; spurSeite = 0; if (SEITE === "welten") { const m = wMix(); zeige("🎛 " + (m && m.welt ? m.welt.sym + " " + m.welt.name : W("Schichten", "Layers")), null, m && m.welt ? W("Regler 1–4 · mit ALT die zweite Reihe · ◀ ▶ weitere · drücken: aus/an", "knobs 1–4 · ALT: second row · ◀ ▶ more · push: off/on") : W("erst eine Klangwelt wählen", "choose a soundscape first")); } else zeige("🎛 " + (ortFenster() ? W("Spuren des Ortes", "Place layers") : W("Spuren der Stimmung", "Mood tracks")), null, W("Regler 1–4 · mit ALT die zweite Reihe · ◀ ▶ weitere · drücken: stumm", "knobs 1–4 · ALT: second row · ◀ ▶ more · push: mute")); }
    zpZeichnen(true); ledsMelden();
  }
  const SPUR_SYM = { klopf: "✊", schelle: "🔔", bass: "🎸", melodie: "🎵", trommel: "🥁", floete: "🪈", ketten: "⛓", rex: "🐕", orch: "🎻", kap: "🎺", gast: "🎭" };
  const spurMerk = () => { try { return JSON.parse(lies("imres-zp-spurmix", "{}")) || {}; } catch (_) { return {}; } };
  /* Grundwert je Spur (vor der ersten Änderung im Spur-Fenster) – Stimmungen ohne eigene Einstellung bekommen ihn zurück */
  const spurGrund = () => { try { return JSON.parse(lies("imres-zp-spurgrund", "{}")) || {}; } catch (_) { return {}; } };
  function spurMerken(k, v, stumm) {
    const P = window.ImresPult, st = (P && P.spurMix().stimmung) || "_"; const m = spurMerk(); m[st] = m[st] || {};
    const g = spurGrund(); if (!g[k] && !m[st][k]) { const y = P.spurMix().spuren.find(z => z.id === k); if (y) { g[k] = { v: spurVorher[k] != null ? spurVorher[k] : y.vol, s: false }; schreib("imres-zp-spurgrund", JSON.stringify(g)); } }
    m[st][k] = { v, s: !!stumm }; schreib("imres-zp-spurmix", JSON.stringify(m));
  }
  const spurVorher = {};
  const ortFenster = () => zpSeite === "ort";
  const ortMerk = {};
  function ortKanaele() {
    const P = window.ImresPult; if (!P || !P.ortMix) return [];
    const m = P.ortMix(), l = [Object.assign({}, ZP_PARAM.hg, { name: "🌲 " + W("Kulisse gesamt", "Backdrop total") })];
    const prozent = v => Math.round(v * 100) + " %";
    m.schichten.forEach(x => l.push({ name: (x.i === "ev" ? "✨ " : "🌿 ") + x.name, lo: 0, hi: 20, schritt: 1,
      lies: () => Math.round(P.ortSpur(x.i) * 10), setz: v => P.ortSpur(x.i, v / 10), text: v => v ? prozent(v / 10) : W("🔇 aus", "🔇 off"),
      aktion: () => { const k = "s" + x.i, v = P.ortSpur(x.i); if (v > 0) { ortMerk[k] = v; P.ortSpur(x.i, 0); zeige("🔇 " + x.name); } else { P.ortSpur(x.i, ortMerk[k] || 1); zeige("🔊 " + x.name); } }, drucktext: W("drücken: aus/an", "push: off/on") }));
    m.zus.forEach(x => l.push({ name: "🌦 " + x.name, lo: 0, hi: 20, schritt: 1,
      lies: () => Math.round(P.zusVol(x.id) * 10), setz: v => P.zusVol(x.id, v / 10), text: v => v ? prozent(v / 10) : W("🔇 aus", "🔇 off"),
      aktion: () => { const k = "z" + x.id, v = P.zusVol(x.id); if (v > 0) { ortMerk[k] = v; P.zusVol(x.id, 0); } else P.zusVol(x.id, ortMerk[k] || 1); }, drucktext: W("drücken: aus/an", "push: off/on") }));
    return l;
  }
  function spurKanaele() {
    if (SEITE === "welten") return weltKanaele();
    if (ortFenster()) return ortKanaele();
    const P = window.ImresPult; if (!P || !P.spurMix) return [];
    const m = P.spurMix(), l = [Object.assign({}, ZP_PARAM.hg, { name: "🌲 " + W("Kulisse", "Backdrop") })];
    m.spuren.forEach(x => l.push({ name: (SPUR_SYM[x.id] || "") + " " + x.name, lo: 0, hi: 9, schritt: 1,
      lies: () => { const y = P.spurMix().spuren.find(z => z.id === x.id) || {}; return y.stumm ? 0 : y.vol; },
      setz: v => { if (spurVorher[x.id] == null) spurVorher[x.id] = P.spurVol(x.id); P.spurVol(x.id, v); spurMerken(x.id, v, false); },
      text: v => { const y = P.spurMix().spuren.find(z => z.id === x.id) || {}; return y.stumm ? W("🔇 stumm", "🔇 muted") : Math.round(v / 9 * 100) + " %"; },
      aktion: () => { const st = P.spurStumm(x.id); spurMerken(x.id, P.spurVol(x.id), st); zeige((st ? "🔇 " : "🔊 ") + x.name); }, drucktext: W("drücken: stumm", "push: mute") }));
    m.schichten.forEach(x => l.push({ name: SPUR_SYM[x.id] + " " + x.name, lo: 0, hi: 10, schritt: 1,
      lies: () => P.schicht(x.id), setz: v => P.schicht(x.id, v),
      text: v => (x.an ? "" : W("(gerade aus) ", "(off now) ")) + v * 20 + " %", aktion: () => { P.schicht(x.id, 5); }, drucktext: W("drücken: normal", "push: normal") }));
    return l;
  }
  function panelListe() {
    if (mischAktiv()) return mixKeys().map(k => ZP_PARAM[k] || ZP_PARAM.nichts);
    const k = spurKanaele(), seiten = Math.max(1, Math.ceil(k.length / 8)); spurSeite = Math.min(spurSeite, seiten - 1);
    return Array.from({ length: 8 }, (_, i) => k[spurSeite * 8 + i] || ZP_PARAM.nichts);
  }
  const spurSeiten = () => Math.max(1, Math.ceil(spurKanaele().length / 8));
  /* gespeicherte Spur-Lautstärken wieder anwenden, sobald eine Stimmung geladen wird */
  let spurLetzteSt = null;
  setInterval(() => { const P = window.ImresPult; if (!P || !P.spurMix || SEITE !== "buehne") return; const st = P.spurMix().stimmung || "_"; if (st === spurLetzteSt) return; spurLetzteSt = st;
    const m = spurMerk()[st] || {}, g = spurGrund();
    setTimeout(() => { Object.keys(g).forEach(k => { if (!m[k]) { P.spurVol(k, g[k].v); P.spurStumm(k, false); } });
      Object.keys(m).forEach(k => { P.spurVol(k, m[k].v); P.spurStumm(k, !!m[k].s); }); }, 700); }, 1000);
  function zpRegler() {
    if (panelAktiv()) { const r = panelReihe(); return panelListe().slice(r * 4, r * 4 + 4); }
    if (SEITE === "welten" && zpSeite === "raum") return RAUM_REGLER;
    if (SEITE === "welten") return W_REGLER[bank % 2].map((r, i) => Object.assign({ druck: i === 0 ? "stumm" : i === 1 ? "friedlich" : "mitte" }, r));
    if (zpSeite === "beats" && !bank) return beatsRegler();
    if (zpSeite === "beats" && bank === 1) return beatsHuelleRegler();
    if (zpSeite === "live" && SEITE === "buehne" && !bank) return LIVE_REGLER;
    if (zpSeite === "live" && SEITE === "buehne" && bank === 1) return LIVE_FILTER;
    const l = bank ? ZB.regler[bankName()] : ZB.regler["A:" + (zpSeite === "set" ? "stimmung" : zpSeite)];
    return (l || []).slice(0, 4).map(k => ZP_PARAM[k] || ZP_PARAM.nichts);
  }
  const DRUCK_TEXT = { stumm: W("drücken: stumm", "push: mute"), hg: W("drücken: an/aus", "push: on/off"), friedlich: W("drücken: friedlich", "push: peaceful"), mitte: W("drücken: Mitte", "push: centre"), null: W("drücken: neutral", "push: reset") };
  function zpWert(r) { const v = r.lies(), k = mxKey(r); let text = r.text ? r.text(v) : r.wort ? r.wort(v) : Math.round(proz(v, r.lo, r.hi) * 100) + " %";
    if (k && MX.stumm[k] != null) text = "🔇 " + W("stumm", "muted");
    else if (k === "w_wetter" && SEITE === "welten" && !(wMix() || {}).wetter) text = "☀ " + W("kein Wetter", "no weather");
    else if (k && MX.db && MX_DB[k] && !mxEingangAus(k)) text = v <= r.lo ? "−∞ dB" : dbText(MX_DB[k](v));
    return { v, anteil: Math.max(0, Math.min(1, proz(v, r.lo, r.hi))), text }; }
  /* Regler gedrückt halten und drehen: anderen Effekt (bzw. Wert) auf diesen Regler legen */
  const drehGedrueckt = {}, drehGedreht = {};
  function zpParamZyklus(nr, d) {
    if ((SEITE === "welten" && !mischAktiv()) || spurAktiv()) return;
    const slot = mischAktiv() ? mixSlot() : bank ? bankName() : "A:" + (zpSeite === "set" ? "stimmung" : zpSeite), bn = bankName(), liste = mischAktiv() ? mixListe() : bn === "MIT" ? ["mit_stufe", "mit_laut", "mit_hall", "mit_empf", "mit_okt"] : /^IN[12]$/.test(bn) ? KANAL_FELDER.map(x => bn.toLowerCase() + "_" + x[0]) : bn === "FX" ? FX_PARAMS : NORMAL_PARAMS.concat(FX_PARAMS);
    const l = (ZB.regler[slot] || (mischAktiv() ? mixStd() : ["nichts", "nichts", "nichts", "nichts"])).slice();
    if (mischAktiv()) { for (let x = 0; x < 8; x++) if (!l[x]) l[x] = mixStd()[x]; nr += panelReihe() * 4; }
    const jetzt = l[nr], i = liste.indexOf(jetzt);
    l[nr] = liste[((i < 0 ? 0 : i + (d > 0 ? 1 : -1)) + liste.length) % liste.length]; ZB.regler[slot] = l; belegMerken();
    zeige("⇄ " + W("Regler ", "Knob ") + (nr % 4 + 1) + (nr > 3 ? " (ALT)" : "") + ": " + (ZP_PARAM[l[nr]] || ZP_PARAM.nichts).name, null, W("loslassen zum Behalten", "release to keep")); zpZeichnen(true);
  }
  /* Regler-Loops: Bewegungen aufnehmen und im Takt wiederholen */
  const loopTakte = () => { const v = +lies("imres-zp-looplen", "2"); return [1, 2, 4, 8].includes(v) ? v : 2; };
  const LOOPS = {};
  const loopSchluessel = r => r.name;
  function loopUmschalten(nr) {
    const r = zpRegler()[nr]; if (!r || !r.schritt) return; const k = loopSchluessel(r);
    if (LOOPS[k]) { delete LOOPS[k]; zeige("⟳ " + r.name, null, W("Loop aus", "loop off")); }
    else { LOOPS[k] = { r, phase: "wartet", ev: [] }; zeige("⏺ " + r.name, null, W("jetzt drehen – ", "turn now – ") + loopTakte() + W(" Takte werden aufgenommen", " bars get recorded")); }
    zpZeichnen(true);
  }
  function loopMitschreiben(r, v) {
    const L = LOOPS[loopSchluessel(r)]; if (!L) return; const jetzt = performance.now();
    if (L.phase === "wartet" || L.phase === "spielt") { const z = pz() || {}, bpm = z.tempoJetzt || z.tempo || 100; L.phase = "nimmt"; L.start = jetzt; L.len = loopTakte() * 4 * 60000 / bpm; L.ev = [{ t: 0, v }]; L.letzt = v; return; }
    if (L.phase === "nimmt") L.ev.push({ t: jetzt - L.start, v });
  }
  setInterval(() => {
    const jetzt = performance.now();
    Object.keys(LOOPS).forEach(k => { const L = LOOPS[k];
      if (L.phase === "nimmt" && jetzt - L.start >= L.len) { L.phase = "spielt"; zeige("⟳ " + L.r.name, null, W("läuft im Loop – ALT + Regler drücken stoppt", "looping – ALT + push knob stops")); }
      if (L.phase !== "spielt" || !L.ev.length) return;
      const ph = (jetzt - L.start) % L.len; let v = L.ev[L.ev.length - 1].v; for (const e of L.ev) { if (e.t <= ph) v = e.v; else break; }
      if (v !== L.letzt) { L.letzt = v; try { L.r.setz(v); } catch (_) {} } });
  }, 25);
  function zpDreh(nr, d) {
    const beatsRg = zpSeite === "beats" && bank < 2 && !panelAktiv();
    if (drehGedrueckt[nr] && !beatsRg && !(liveSeite() && bank < 2 && !panelAktiv())) { drehGedreht[nr] = true; zpParamZyklus(nr, d); return; }
    const r = zpRegler()[nr]; if (!r || !r.schritt) return; const f = drehFaktor("zp" + nr + ":" + r.name, d, (r.hi - r.lo) / r.schritt >= 40);
    const mk = mxKey(r); if (mk && (MX.stumm[mk] != null || mxBlend[mk])) { if (mxBlend[mk]) { clearInterval(mxBlend[mk].t); delete mxBlend[mk]; } if (MX.stumm[mk] != null) { delete MX.stumm[mk]; MX.soloStumm = (MX.soloStumm || []).filter(x => x !== mk); mxMerken(); zpZeichnen(true); } }
    const v0 = r.lies(); let v = rasten(v0 + d * r.schritt * f, r);
    if (mk && MX.grenze[mk] != null && d > 0 && v > Math.max(MX.grenze[mk], v0)) { v = Math.max(MX.grenze[mk], v0); if (v === v0) zeige("🔒 " + r.name, null, W("Obergrenze erreicht (MENU → Einstellungen → Mischer)", "upper limit reached (MENU → settings → mixer)")); }
    if (v !== v0) r.setz(v); loopMitschreiben(r, v);
    if (beatsRg) zpZeichnen(true); else zpReglerAnzeige();
  }
  let reglerRaf = 0;
  function zpReglerAnzeige() {
    if (reglerRaf) return;
    reglerRaf = requestAnimationFrame(() => { reglerRaf = 0; const rs = zpRegler();
      $$(".zp-r", zpEl).forEach((el, i) => { const r = rs[i]; if (!r) return; const w = zpWert(r), b = el.querySelector("i b"), t = el.querySelector(".zp-rv > span"); if (b) b.style.width = Math.round(w.anteil * 100) + "%"; if (t) t.textContent = w.text; });
        const pl = panelAktiv() ? panelListe() : []; $$(".zp-mf", zpEl).forEach((el, i) => { const r = pl[i]; if (!r || r === ZP_PARAM.nichts) return; const w = zpWert(r), b = el.querySelector("i b"), t = el.querySelector("em"); if (b) b.style.height = Math.round(w.anteil * 100) + "%"; if (t) t.textContent = w.text; }); });
  }
  function zpDruck(nr) {
    if (mischAktiv()) { const k = mixKeys()[panelReihe() * 4 + nr]; if (MX_STUMMBAR.includes(k)) { mxStumm(k, false); return; } }
    const r = zpRegler()[nr]; if (r && r.aktion) { r.aktion(); zpZeichnen(true); return; } if (!r || !r.schritt) return; const k = bank + "-" + zpSeite + "-" + nr;
    if (r.druck === "stumm") { const v = r.lies(); if (v > r.lo) { merkStumm[k] = v; r.setz(r.lo); zeige("🔇 " + r.name); } else { r.setz(merkStumm[k] != null ? merkStumm[k] : Math.round((r.lo + r.hi) * .7)); zeige("🔊 " + r.name); } }
    else if (r.druck === "hg") { pultKlick("data-aktion", "kulumschalt"); zeige("🌲 " + W("Hintergrund an / aus", "Backdrop on / off")); }
    else if (r.druck === "friedlich") r.setz(r.lo);
    else if (r.druck === "null") { r.setz(r.neutral); zeige(r.name + " · " + W("neutral", "reset")); }
    else r.setz(Math.round(((r.lo + r.hi) / 2) / r.schritt) * r.schritt);
    zpZeichnen(true);
  }
  function bankWeiter(s) { const n = SEITE === "welten" ? 2 : BANKEN.length; bank = (bank + (s || 1) + n) % n; weltenMischBereit(); zeige("⟲ " + W("Reglerbank ", "Knob bank ") + (SEITE === "welten" ? (bank ? "B" : "A") : bankName()), null, zpRegler().map(r => r.name).join(" · ")); zpZeichnen(true); ledsMelden(); }
  /* Aktionen auf Tasten */
  const fxSetz = (k, v) => { if (window.ImresPult && window.ImresPult.fx) window.ImresPult.fx(k, v); };
  /* Gehaltene Effekte teilen sich EINEN Grundstand (seit 1.26): vorher merkte sich jeder Effekt beim Drücken den Stand –
     kam ein Drücken doppelt (Taste + Hotkey + Handy, verlorenes Loslassen) oder wurden zwei Filter-Effekte überlappend
     gehalten, galt der schon verstellte Stand als „vorher“ und der Filter blieb nach dem Loslassen zu. */
  const haltenMerk = {}; let haltenGrund = null;
  function haltAnwenden(id, g) {
    if (id === "stotter" || id === "rueckwaerts" || id === "bandstop") fxSetz(id, 1);
    if (id === "crushhalt") { fxSetz("crush", 85); fxSetz("rate", 45); }
    if (id === "filterzu") { fxSetz("filter", -88); fxSetz("reso", Math.max(g.reso || 0, 40)); }
    if (id === "filterhoch") { fxSetz("filter", 80); fxSetz("reso", Math.max(g.reso || 0, 35)); }
    if (id === "echowurf") { fxSetz("echo", 90); fxSetz("rueck", 72); }
  }
  function zpHalten(id, an) {
    const w = PFX(); if (!w || !HALTEN[id]) return;
    if (an) {
      if (haltenMerk[id]) return;                    /* schon gehalten: den Grundstand nicht mit dem verstellten überschreiben */
      if (!Object.keys(haltenMerk).length || !haltenGrund) haltenGrund = { filter: w.filter, reso: w.reso, echo: w.echo, rueck: w.rueck, crush: w.crush, rate: w.rate };
      haltenMerk[id] = true; haltAnwenden(id, haltenGrund);
      zeige(ZP_AKT[id][0]);
    } else {
      if (!haltenMerk[id]) return; delete haltenMerk[id];
      const m = haltenGrund || {};
      if (id === "echowurf") { fxSetz("echo", m.echo); setTimeout(() => { if (!haltenMerk.echowurf) fxSetz("rueck", m.rueck); }, 1500); }
      else if (id === "stotter" || id === "rueckwaerts" || id === "bandstop") fxSetz(id, 0);
      else if (id === "crushhalt") { fxSetz("crush", m.crush); fxSetz("rate", m.rate); }
      else { fxSetz("filter", m.filter); fxSetz("reso", m.reso); }
      Object.keys(haltenMerk).forEach(k => haltAnwenden(k, m));   /* was noch gehalten wird, gilt weiter */
    }
    zpZeichnen(true);
  }
  function zpAktion(id) {
    const z = pz();
    switch (id) {
      case "play": if (SEITE === "welten") klick($("#spielen")); else musikSpielen(); setTimeout(() => zpZeichnen(true), 150); return true;
      case "stop": allesStopp(); return true;
      case "passiert": if (SEITE === "welten") { const l = sichtbare("[data-ger]"); const el = l[Math.floor(Math.random() * l.length)] || $$("[data-ger]")[0]; if (el) { klick(el); zeige("🎭 " + kurzName(el)); } } else { pultKlick("data-aktion", "passiert"); zeige("⚡ " + W("Etwas passiert", "Something happens")); } return true;
      case "stille": if (SEITE === "welten") { const l = $$("[data-szene]"); const el = l[Math.floor(Math.random() * l.length)]; if (el) { klick(el); zeige("⏳ " + kurzName(el)); } } else { pultKlick("data-aktion", "stille"); zeige("🤫 " + W("Stille", "Silence")); } return true;
      case "neubesetzen": if (SEITE === "welten") return false; pultKlick("data-aktion", "neubesetzen"); zeige("🎲 " + W("Neu besetzen – beim nächsten Teil", "Re-cast – at the next part")); return true;
      case "sprechen": if (SEITE === "welten") return false; pultKlick("data-aktion", "sprechen"); zeige("🎙 " + W("Sprich jetzt …", "Speak now …")); return true;
      /* 🎙 Zuhören (seit 1.20) – im Dauertest nichts Dauerhaftes */
      case "zuhoeren": if (SPR.dauertest) return true; sprSetzen({ zuhoeren: SPR.e && SPR.e.zuhoeren === "aus" ? "dauernd" : "aus" }).then(() => zeige("🎙 " + W("Zuhören: ", "Listening: ") + SPR_ZUHOEREN[(SPR.e || {}).zuhoeren || "aus"])); return true;
      case "vorschlag_weg": sprVorschlagWeg(); return true;
      case "mischung_als_satz": if (SPR.dauertest) return true; mischungAlsSatz(); return true;
      case "aufnahme": zeige("⏺ " + W("Aufnahme: Taste 5 s halten", "Recording: hold the button 5 s")); return true;   /* nur über recHaltStart */
      case "takt": mwOeffnen(); return true;   /* die Takt-Quelle liegt nie auf einer Taste – nur im MIDI-Weg */
      case "midiweg": mwOeffnen(); return true;
      case "seite_vor": zpSeiteSchritt(1); return true;
      case "seite_zurueck": zpSeiteSchritt(-1); return true;
      case "bank": bankWeiter(); return true;
      case "mischer": mischer(); return true;
      case "spurmix": spurFenster(); return true;
      case "beats": if (SEITE !== "buehne") return false; mischAn = false; if (zpSeite === "beats") zpSeiteSetzen(vorBeats); else { vorBeats = zpSeite; zpSeiteSetzen("beats"); zeige("🥁 Drumpad", null, W("◀▶ Schritt · ▲▼ Spur · SEL/F1–F4 setzen · PAD spielt · ALT+PAD: zurück", "◀▶ step · ▲▼ track · SEL/F1–F4 set · PAD plays · ALT+PAD: back")); } return true;
      case "hg": if (SEITE === "welten") return false; pultKlick("data-aktion", "kulumschalt"); zeige("🌲 " + W("Hintergrund an / aus", "Backdrop on / off")); return true;
      case "fx_aus": if (SEITE === "welten") return false; ["filter", "echo", "drive", "crush", "rate", "ring", "flanger", "gate", "wobble"].forEach(k => fxSetz(k, 0)); zeige("✨ " + W("Effekte zurückgesetzt", "Effects reset")); zpZeichnen(true); return true;
      case "tap": if (SEITE === "welten") return false; tapTempo(); return true;
      case "autopilot": autoSetzen(AUTO_STUFEN[(AUTO_STUFEN.indexOf(autoModus) + 1) % AUTO_STUFEN.length]); return true;
      case "set_weiter": if (SEITE === "welten" || !SET.length) return true; setLaden(Math.min(SET.length - 1, setIndex + 1)); return true;
      case "mixab": mxAB(); return true;
      case "loop": { if (SEITE !== "buehne") return false; const Z = liveZ(), i = Z.s.findIndex(x => !x); if (Z.s.some(x => x && (x.zustand === "wartet" || x.zustand === "nimmt"))) { zeige("⏺ " + W("Nimmt gerade schon auf", "Already recording")); return true; } if (i < 0) { zeige("🔁 " + W("Alle vier Schichten belegt", "All four layers in use"), null, W("Live-Reiter: F-Taste halten löscht eine", "Live tab: hold an F key to delete one")); return true; } liveTippen(i); return true; }
      case "drop": if (SEITE !== "buehne") return false; liveDrop(); return true;
      case "overdub": if (SEITE !== "buehne") return false; liveOverdub(liveZiel()); return true;
      case "szene_weiter": if (SEITE !== "buehne") return false; ablaufGehe(1); return true;
      case "szene_zurueck": if (SEITE !== "buehne") return false; ablaufGehe(-1); return true;
      case "check": checkOeffnen(); return true;
      case "set_zurueck": if (SEITE === "welten" || !SET.length) return true; setLaden(Math.max(0, setIndex - 1)); return true;
      case "nichts": return true;
    }
    return false;
  }

  /* ----- Seiten wechseln ----- */
  function zpSeiteSetzen(id) {
    if (!ZP_SEITEN.some(x => x.id === id)) return; tourMelde("tab:" + id);
    zpSeite = id; schreib("imres-zp-seite-" + SEITE, id); zpCursor = -1; zpZeichnen(true); ledsMelden();
  }
  /* Modus wechseln: Bühnen-Pult · Klangwelten · Beat-Builder (alle Regler der Webseite) */
  function zpModus(m) {
    menueZu();
    if (m === "beat") { schreib("imres-zyn-pult", "0"); schreib("imres-lw-modus", "alles"); schreib("imres-zyn-modus", "buehne"); zeige("🥁 Beat-Builder", null, W("wird geladen …", "loading …")); setTimeout(() => seiteLaden("buehne"), 120); return; }
    schreib("imres-zyn-pult", "1"); schreib("imres-lw-modus", "einfach");
    const ziel = m === "welten" ? "welten" : "buehne"; schreib("imres-zyn-modus", ziel);
    if (ziel === SEITE) return;
    zeige(ziel === "welten" ? "🌿 " + W("Klangwelten", "Soundscapes") : "🎻 " + W("Bühnen-Pult", "Stage console"), null, W("wird geladen …", "loading …")); setTimeout(() => seiteLaden(ziel), 120);
  }
  function zpModusMenue() {
    if (gesperrt()) return;
    const k = (f, t, u, id, an) => '<button type="button" data-zm="' + id + '" class="' + (an ? "an" : "") + '"><span>' + t + "</span><small>" + u + "</small></button>";
    menue("<h3>🎭 " + W("Modus", "Mode") + '</h3><div class="reihe">' +
      k("F1", "🎻 " + W("Bühnen-Pult", "Stage console"), W("Stimmungen, Orte, Momente, Effekte – für den Spielabend", "moods, places, moments, effects"), "buehne", SEITE === "buehne") +
      k("F2", "🌿 " + W("Klangwelten", "Soundscapes"), W("reine Geräuschkulissen, Szenen, Geräusche nach Ort", "pure ambience, scenes, sounds by place"), "welten", SEITE === "welten") +
      k("F3", "🥁 Beat-Builder", W("alle Regler und Spuren (Webseite, mit Pfeilen + SEL)", "all controls and tracks (web page)"), "beat", false) +
      '<button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>" +
      '<p class="hinweis">' + W("Ein Wechsel beendet, was gerade im anderen Modus spielt.", "Switching stops what plays in the other mode.") + " " + MENUE_HINWEIS() + "</p>",
      { buehne: () => zpModus("buehne"), welten: () => zpModus("welten"), beat: () => zpModus("beat"), zu: menueZu });
    menueArt = "zpmodus";
  }
  function zpSeiteSchritt(s) { const i = ZP_SEITEN.findIndex(x => x.id === zpSeite); zpSeiteSetzen(ZP_SEITEN[(i + s + ZP_SEITEN.length) % ZP_SEITEN.length].id); }
  function zpBlaettern(s) { const n = zpListe.length; if (n < 2) return false; zpBlatt[zpSeite] = ((zpBlatt[zpSeite] || 0) + s + n) % n; zpZeichnen(true); const b = zpBlattJetzt(); zeige((b[0] && b[0].gruppe) || "", null, (zpBlatt[zpSeite] + 1) + " / " + n); return true; }
  function zpGruppeSchritt(s) {
    if (zpGruppen.length < 2) return; const bi = zpBlatt[zpSeite] || 0;
    let gi = 0; zpGruppen.forEach((g, i) => { if (g.ab <= bi) gi = i; });
    const ziel = zpGruppen[(gi + s + zpGruppen.length) % zpGruppen.length]; zpBlatt[zpSeite] = ziel.ab; zpCursor = -1; zpZeichnen(true); zeige(ziel.titel);
  }
  function zpFavUmschalten(i) {
    const it = zpBlattJetzt()[i]; if (!it || !it.key) return;
    if (zpSeite === "live") { const m = /^loop:(\d)$/.exec(it.key); if (m) { if (liveZ().s[+m[1]]) liveSchichtMenue(+m[1]); else zeige("➕ " + W("Schicht ist leer", "Layer is empty"), null, W("antippen: aufnehmen", "tap: record")); } return; }
    if (zpSeite === "set") { const nr = +String(it.key).slice(4); if (SET[nr]) setMenue(nr); return; }
    const l = favListe().slice(), j = l.indexOf(it.key);
    if (j >= 0) { l.splice(j, 1); zeige("☆ " + it.name, null, W("kein Favorit mehr", "no longer a favourite")); } else { l.push(it.key); zeige("★ " + it.name, null, W("Favorit – steht jetzt vorne", "favourite – now shown first")); }
    FAV[zpSeite] = l; schreib("imres-zp-fav", JSON.stringify(FAV)); zpBlatt[zpSeite] = 0; zpCursor = -1; zpZeichnen(true); ledsMelden();
  }
  function zpAusloesen(i) { const it = zpBlattJetzt()[i]; if (!it) return; tourMelde("kachel"); if (autoModus !== "aus" && (zpSeite === "stimmung" || zpSeite === "set")) autoPlanen("st"); try { it.los(); } catch (e) { console.warn(e); } setTimeout(() => { zpZeichnen(true); ledsMelden(); }, 120); }
  function zpCursorBewegen(r) {
    if (zpCursor < 0) { zpCursor = 0; zpZeichnen(true); return; }
    let c = zpCursor % 4, z = zpCursor >= 4 ? 1 : 0;
    if (r === "UP" || r === "DOWN") z = 1 - z;
    else if (r === "LEFT") { if (c > 0) c--; else if (zpBlaettern(-1)) c = 3; }
    else if (r === "RIGHT") { if (c < 3) c++; else if (zpBlaettern(1)) c = 0; }
    zpCursor = z * 4 + c; zpZeichnen(true);
  }

  /* ----- Tasten im Pult (true = erledigt) ----- */
  function zpTaste(name, lang) {
    if (beatsTaste(name)) return true;
    if (/^F[1-4]$/.test(name)) { if (favVerbraucht[name]) { delete favVerbraucht[name]; return true; } zpAusloesen((alt ? 4 : 0) + +name[1] - 1); return true; }
    const dm = /^DREH([1-4])$/.exec(name);
    if (dm) { const nr = +dm[1] - 1; if (drehGedreht[nr]) { drehGedreht[nr] = false; return true; } if (alt) loopUmschalten(nr); else zpDruck(nr); return true; }
    switch (name) {
      case "MENU": if (alt) return false; zpMenue(); return true;   /* System-Menü nur noch BACK 3 s */
      case "MIXER": if (mischAktiv()) { mischer(false); return true; } if (spurAktiv()) { spurFenster(false); return true; } lang ? bankWeiter(-1) : bankWeiter(); return true;
      case "LEFT": case "RIGHT": if (mischAktiv() && !alt) { mxAB(name === "LEFT" ? "A" : "B"); return true; } if (spurAktiv() && !alt) { const n = spurSeiten(); spurSeite = (spurSeite + (name === "LEFT" ? -1 : 1) + n) % n; zpZeichnen(true); zeige("🎛 " + W("Spuren ", "Tracks ") + (spurSeite + 1) + " / " + n); return true; } if (alt) { zpSeiteSchritt(name === "LEFT" ? -1 : 1); return true; } zpCursorBewegen(name); return true;
      case "UP": case "DOWN": if (alt) { zpGruppeSchritt(name === "UP" ? -1 : 1); return true; } zpCursorBewegen(name); return true;
      case "SEL": if (zpCursor < 0) zpCursorBewegen("RIGHT"); else zpAusloesen(zpCursor); return true;
      case "BACK":
        if (!lang && mischAktiv()) { mischer(false); return true; }
        if (!lang && spurAktiv()) { spurFenster(false); return true; }
        if (lang) { systemMenue(); return true; }  /* BACK 3 s halten = System-Menü, wie überall */
        if (zpCursor >= 0) { zpCursor = -1; zpZeichnen(true); } else if (zpBlatt[zpSeite]) { zpBlatt[zpSeite] = 0; zpZeichnen(true); } else zeige("↩ " + W("BACK 3 s halten: System-Menü (Mischpult, DJ-Pult, Updates, Aus)", "Hold BACK 2 s: system menu"));
        return true;
    }
    if (name === "STOP" && lang && !alt) { panik(); return true; }
    const id = ZB.tasten[(alt ? "ALT+" : "") + name];
    if (!id) return false;
    if (HALTEN[id]) return true; /* läuft über Drücken/Loslassen */
    return zpAktion(id);
  }
  /* 🚨 Panik (STOP lang): alles still und alle Effekte, Loops und gehaltenen Effekte zurück auf Anfang */
  function panik() {
    Object.keys(gehalten).forEach(k => { try { zpHalten(gehalten[k], false); } catch (_) {} delete gehalten[k]; });
    Object.keys(LOOPS).forEach(k => delete LOOPS[k]);
    if (SEITE === "buehne") { ["filter", "echo", "drive", "crush", "rate", "ring", "flanger", "gate", "wobble", "stotter", "rueckwaerts", "bandstop"].forEach(k => { try { fxSetz(k, 0); } catch (_) {} });
      if (BEGL.an) beglSenden([], true); else fetch("/zyn/noten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alleAus: true }) }).catch(() => {});
      BC.liveRec = false; }
    if (autoModus !== "aus") autoSetzen("aus");
    const z = pz() || {}; if (SEITE === "welten" || z.laeuft || z.kulLaeuft) allesStopp();
    mischAn = false; spurAn = false; menueZu();
    zeige("🚨 " + W("Panik: alles aus", "Panic: everything off"), null, W("Musik, Kulisse, Effekte, Loops, Autopilot, MIDI-Noten", "music, backdrop, effects, loops, autopilot, MIDI notes")); zpZeichnen(true); ledsMelden();
  }
  /* Drücken / Loslassen für „solange gedrückt“-Aktionen */
  const gehalten = {}, favTimer = {}, favVerbraucht = {}, mxHalt = {};
  function zpDruckLos(name, art, imMenue) {
    if (zpSeite === "beats" && name === "PAD" && !alt) { if (art === "druck") beatPad(); return; }
    if (zpSeite === "beats" && (name === "CTRL" || name === "ZS3")) { if (art === "druck") { BC.mod = name; BC.modBenutzt = false; } else BC.mod = null; ledsMelden(); return; }
    if (zpSeite === "beats" && /^F[1-4]$/.test(name)) { if (BC.pads && art === "druck" && !BC.mod && !alt) beatPad(+name[1] - 1); return; } /* keine Favoriten auf der Beats-Seite */
    const dm = /^DREH([1-4])$/.exec(name);
    if (dm) { const nr = +dm[1] - 1; clearTimeout(mxHalt[nr]);
      if (art === "druck") { drehGedrueckt[nr] = true; drehGedreht[nr] = false;
        /* im Mischer: Regler 1 s gedrückt halten (ohne Drehen) = Solo */
        if (mischAktiv()) { const k = mixKeys()[panelReihe() * 4 + nr]; mxHalt[nr] = setTimeout(() => { if (drehGedrueckt[nr] && !drehGedreht[nr]) { drehGedreht[nr] = true; mxSolo(k); } }, 1000); } }
      else { drehGedrueckt[nr] = false; setTimeout(() => { drehGedreht[nr] = false; }, 400); } return; }
    if (/^F[1-4]$/.test(name)) {
      if (art === "druck" && !imMenue) { const i = (alt ? 4 : 0) + +name[1] - 1; clearTimeout(favTimer[name]); favTimer[name] = setTimeout(() => { favVerbraucht[name] = true; zpFavUmschalten(i); }, 1500); }   /* im Menü: kein Favorit (öffnet sonst ein anderes Fenster) */
      else clearTimeout(favTimer[name]);
      return;
    }
    if (art === "druck") { const id = ZB.tasten[(alt ? "ALT+" : "") + name]; if (id && HALTEN[id] && SEITE === "buehne") { gehalten[name] = id; zpHalten(id, true); } }
    else if (gehalten[name]) { zpHalten(gehalten[name], false); delete gehalten[name]; }
  }

  /* ----- Menü ----- */
  function zpMenue() {
    if (SPERRE) { sperrMenue(); return; }
    const P = window.ImresPult, z = pz() || {};
    if (ZG_DA == null) fetch("/zyn/midiweg").then(r => r.json()).then(d => { ZG_DA = !!d.da; }).catch(() => {});
    const sets = SEITE === "buehne" && P && P.abendSets ? P.abendSets() : [];
    const akt = sets.find(s => s.k === z.abendSet);
    const k = (f, t, u, id) => '<button type="button" data-zm="' + id + '"><span>' + t + "</span>" + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const zz = (id, t, u) => '<button type="button" data-zm="' + id + '">' + t + (u ? "<small>" + u + "</small>" : "") + "</button>";
    menue("<h3>☰ " + W("Menü", "Menu") + '</h3><div class="reihe zyn-opt">' +
      k("F1", "🎭 " + W("Modus", "Mode"), (SEITE === "welten" ? "🌿 " + W("Klangwelten", "Soundscapes") : "🎻 " + W("Bühnen-Pult", "Stage console")) + " · " + W("wechseln", "switch"), "modus") +
      (sets.length ? k("F2", "🌙 " + W("Spielabend", "Game night"), akt ? akt.sym + " " + akt.name : W("keiner – alle Stimmungen", "none – all moods"), "abend") : "") +
      k("F3", "🎚 " + W("Optionen", "Options"), W("MIDI-Takt, Handpan-Tonart, Mikrofon …", "MIDI clock, key, mic …"), "optionen") +
      zz("sprache", "🎙 " + W("Zuhören: ", "Listening: ") + "<b>" + (SPR && SPR.e ? SPR_ZUHOEREN[SPR.e.zuhoeren] : "…") + "</b>", W("Sätze wie „Wir schlagen das Lager auf“ schalten Ort, Wetter, Geräusche · REC halten = sprechen", "sentences switch place, weather, sounds · hold REC = speak")) +
      k("F4", "⚙ " + W("System", "System"), W("Mischpult, DJ-Pult, Updates, Aus", "Mixing desk, DJ, updates, off"), "system") +
      zz("auto", "🤖 Autopilot: <b>" + AUTO_NAME[autoModus] + "</b>", W("wechselt selbst Stimmungen und setzt Momente", "changes moods and triggers moments by itself")) +
      zz("autowahl", "🤖 " + W("Autopilot wählt: ", "Autopilot picks: ") + "<b>" + AUTO_WAHL_NAME[autoWahl()] + "</b>", autoWahl() === "set" && !SET.length ? W("⚠ noch kein Set gespeichert – Seite „Set“: ➕", "⚠ no set saved yet") : W("ähnlich: ruhig bleibt ruhig, dunkel bleibt dunkel", "similar: calm stays calm, dark stays dark")) +
      zz("autoueb", "🤖 " + W("Autopilot-Wechsel: ", "Autopilot change: ") + "<b>" + AUTO_UEB_NAME[autoUeb()] + "</b>", W("gilt nur, wenn der Autopilot wechselt", "only for autopilot changes")) +
      (SEITE === "buehne" ? zz("begl", "🎹 " + W("Synth-Begleitung: ", "Synth accompaniment: ") + "<b>" + (BEGL.an ? W("an", "on") : W("aus", "off")) + "</b>", W("Akkorde als MIDI an Zynthian-Synths", "chords as MIDI to Zynthian synths")) : "") +
      (SEITE === "buehne" ? zz("beats", "🥁 " + W("Drumpad / Beats", "Drum pad / beats"), W("Step-Sequencer wie eine kleine TR-8S · auch: ALT + PAD oder oben der Reiter „Beats“", "step sequencer · also ALT + PAD or the Beats tab")) : "") +
      (SEITE === "buehne" ? zz("eingang", "🎤 " + W("Eingänge (Handpan, Didgeridoo …)", "Inputs (handpan, didgeridoo …)"), W("Instrumente anstecken, Gain, Lautstärke, eigene Effekte", "plug in instruments, gain, level, own effects")) : "") +
      (SEITE === "buehne" ? zz("live", "🔁 " + W("Live: Looper, Drop, Aufnahme", "Live: looper, drop, recording"), W("Handpan in Schichten loopen, Drop auf die 1, Session als WAV · auch Reiter „Live“", "loop the handpan in layers, drop on the 1, record the session · also the Live tab")) : "") +
      (SEITE === "buehne" ? zz("spieler", "📱 " + W("Spieler-Klänge: ", "Player sounds: ") + "<b>" + (spielerAn() ? W("an", "on") : W("aus", "off")) + "</b>", W("QR-Code fürs Handy – jeder Held löst eigene Klänge aus", "QR code for phones – every hero triggers their own sounds")) : "") +
      zz("check", "✅ " + W("Bühnen-Check", "Stage check"), W("ein Tipp prüft die ganze Kette: Handpan → Thru → Streichfett, Takt der TR-8S, Ton, Rechner, Speicher", "one tap checks the whole chain: handpan → thru → Streichfett, clock, sound, CPU, storage")) +
      zz("midiweg", "🔀 MIDI-Weg", W("wer wohin spielt, Takt-Quelle, Thru und Kanäle – ein Bild, gilt in jedem Programm", "who plays where, clock source, thru and channels – one picture for every app")) +
      zz("sperre", "🎤 " + W("Auftritts-Modus: ", "Performance mode: ") + "<b>" + W("aus", "off") + "</b>", W("für den Abend: keine Updates, nichts im Hintergrund, kein Moduswechsel aus Versehen – gilt für alle Programme", "for the gig: no updates, nothing in the background, no accidental mode switch")) +
      (SEITE === "buehne" ? zz("ablauf", "📜 " + W("Abend-Ablauf: ", "Session flow: ") + "<b>" + (ablaufStand.an ? W("an", "on") : W("aus", "off")) + "</b>", W("Spielleitung bereitet Szenen am Handy vor, am Tisch nur „weiter“ (wahlweise)", "game master prepares scenes on the phone (optional)")) : "") +
      zz("schlaf", "💤 " + W("Einschlaf-Timer: ", "Sleep timer: ") + "<b>" + (SCHLAF.bis ? schlafText().slice(3) : W("aus", "off")) + "</b>", W("nach einer Weile langsam leiser und aus – für Gute-Nacht-Geschichten", "fades out after a while – for bedtime stories")) +
      zz("audio", "🎚 " + W("Audio: Ausgänge & Pegel", "Audio: outputs & levels"), W("welche Buchsen, Lautstärke der Soundkarte", "which jacks, sound-card levels")) +
      zz("einst", "🛠 " + W("Einstellungen", "Settings"), W("Leistung, Licht, Bühnenbild, Belegung …", "performance, light, stage view, mapping …")) +
      '<button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>" +
      '<p class="hinweis">' + MENUE_HINWEIS() + "</p>",
      { sprache: () => spracheMenue(), check: () => checkOeffnen(), midiweg: () => mwOeffnen(), sperre: () => sperreSetzen(true), ablauf: () => ablaufMenue(), live: () => { menueZu(); mischAn = false; zpSeiteSetzen("live"); }, spieler: () => spielerMenue(), schlaf: () => schlafMenue(), modus: zpModusMenue, abend: zpAbendMenue, optionen: () => optionenMenue(), system: systemMenue, zu: menueZu, einst: () => zpEinstellungen(), begl: () => beglMenue(), eingang: () => eingangMenue(), audio: () => audioMenue(), beats: () => { menueZu(); zpAktion("beats"); },
        autoueb: () => { schreib("imres-zp-autoueb", AUTO_UEB[(AUTO_UEB.indexOf(autoUeb()) + 1) % AUTO_UEB.length]); zpMenue(); const b = $('.zyn-menue [data-zm="autoueb"]'); if (b) fokusSetzen(b); },
        autowahl: () => { schreib("imres-zp-autowahl", AUTO_WAHL[(AUTO_WAHL.indexOf(autoWahl()) + 1) % AUTO_WAHL.length]); zpMenue(); const b = $('.zyn-menue [data-zm="autowahl"]'); if (b) fokusSetzen(b); },
        auto: () => { autoSetzen(AUTO_STUFEN[(AUTO_STUFEN.indexOf(autoModus) + 1) % AUTO_STUFEN.length]); zpMenue(); const b = $('.zyn-menue [data-zm="auto"]'); if (b) fokusSetzen(b); } });
    menueArt = "zp";
  }
  /* Belegung ändern: Regler und Tasten */
  const SEITEN_NAME = { stimmung: "🎵 " + W("Stimmung", "Mood"), ort: "🌲 " + W("Ort", "Place"), momente: "⚡ " + W("Momente", "Moments") };
  function belegSlots() {
    const l = [];
    ["stimmung", "ort", "momente"].forEach(sid => [0, 1, 2, 3].forEach(i => l.push({ id: "r|A:" + sid + "|" + i, titel: SEITEN_NAME[sid] + " · " + W("Regler ", "Knob ") + (i + 1), gruppe: W("Drehregler – Bank A (je Seite)", "Knobs – bank A (per page)") })));
    BANKEN.slice(1).forEach(bk => [0, 1, 2, 3].forEach(i => l.push({ id: "r|" + bk + "|" + i, titel: W("Bank ", "Bank ") + bk + " · " + W("Regler ", "Knob ") + (i + 1), gruppe: W("Drehregler – Bank B und FX (MIXER schaltet weiter)", "Knobs – banks B and FX (MIXER cycles)") })));
    ZP_TASTEN.forEach(t => l.push({ id: "t|" + t, titel: t.replace("ALT+", "ALT + "), gruppe: W("Tasten", "Buttons") }));
    return l;
  }
  function belegWert(id) { const [art, a, b] = id.split("|"); return art === "r" ? (ZB.regler[a] || [])[+b] || "nichts" : ZB.tasten[a] || "nichts"; }
  function belegName(id) { const v = belegWert(id); return id[0] === "r" ? (ZP_PARAM[v] || ZP_PARAM.nichts).name : (ZP_AKT[v] || ZP_AKT.nichts)[0]; }
  function belegZyklus(id, s) {
    const [art, a, b] = id.split("|"), l = art === "r" ? Object.keys(ZP_PARAM).filter(k => !/^w_/.test(k)) : Object.keys(ZP_AKT), v = belegWert(id);
    const n = l[(l.indexOf(v) + s + l.length) % l.length];
    if (art === "r") { ZB.regler[a] = (ZB.regler[a] || ["nichts", "nichts", "nichts", "nichts"]).slice(); ZB.regler[a][+b] = n; } else ZB.tasten[a] = n;
    belegMerken(); belegMenue(id); zpZeichnen(true);
  }
  /* ⌨ Tasten tauschen: jede Funktion auf eine andere Taste legen (gemeinsame Datei mit ZynSimple/DJ-Pult).
     Getauscht wird immer paarweise, so bleibt jede Funktion genau einmal erreichbar; BACK bleibt BACK. */
  let tauschScharf = 0;
  function tastenTausch(wahl) {
    fetch("/zyn/tasten").then(r => r.json()).then(d => {
      const a = { zu: menueZu, zurueck: () => (wahl ? tastenTausch() : hilfe()) };
      const an = d.anzeige || {};
      let html;
      if (!wahl) {
        html = "<h3>⌨ " + W("Tasten tauschen", "Swap buttons") + '</h3><p class="hinweis">' + W("Funktion antippen → neue Taste wählen · die zwei Tasten tauschen ihre Aufgabe", "Tap a function → pick its new button · the two buttons swap") + '</p><div class="reihe">' +
          d.liste.map(r => { a["tf_" + r.funktion] = () => tastenTausch(r.funktion);
            return '<button type="button" data-zm="tf_' + r.funktion + '" class="' + (r.geaendert ? "an" : "") + '"><span>' + W("Funktion ", "Function ") + r.name + "</span><small>" + (r.geaendert ? W("liegt jetzt auf ", "now on ") + r.taste_name : W("auf der eigenen Taste", "on its own button")) + "</small></button>"; }).join("") +
          '</div><div class="reihe drei"><button type="button" data-zm="reset">↺ ' + (tauschScharf > Date.now() ? W("Wirklich alles zurück?", "Really reset all?") : W("Standard", "Default")) + '</button><button type="button" data-zm="zurueck">← ' + W("Zurück", "Back") + '</button><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>";
        a.reset = () => {
          if (tauschScharf > Date.now()) { tauschScharf = 0; fetch("/zyn/tasten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aktion: "zuruecksetzen" }) }).then(() => { zeige("⌨ " + W("Alle Tasten wie ab Werk", "All buttons reset")); tastenTausch(); }); }
          else { tauschScharf = Date.now() + 3000; tastenTausch(); }
        };
      } else {
        const k = d.karte || {};
        html = "<h3>⌨ " + W("Funktion ", "Function ") + (an[wahl] || wahl) + W(" auf welche Taste?", " on which button?") + '</h3><div class="zyn-tastenfeld" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">' +
          d.layout.flat().map(t => { if (!(t in k)) return '<button type="button" disabled style="opacity:.35"><span>' + (an[t] || t) + "</span><small>" + W("fest", "fixed") + "</small></button>";
            a["tz_" + t] = () => fetch("/zyn/tasten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ funktion: wahl, taste: t }) })
              .then(r => r.json()).then(x => { zeige("⌨ " + (an[t] || t) + " → " + (an[wahl] || wahl), null, x.ok ? W("getauscht", "swapped") : x.fehler); tastenTausch(); });
            return '<button type="button" data-zm="tz_' + t + '" class="' + (k[t] === wahl ? "an" : "") + '"><span>' + (an[t] || t) + "</span><small>" + W("jetzt: ", "now: ") + (an[k[t]] || k[t]) + "</small></button>"; }).join("") +
          '</div><div class="reihe drei"><button type="button" data-zm="zurueck">← ' + W("Zurück", "Back") + "</button></div>";
      }
      menue(html, a);
      menueArt = "tasten";
    }).catch(() => zeige("⌨ " + W("Tastenbelegung nicht erreichbar", "Button map unavailable")));
  }
  function belegMenue(fokusId) {
    let h = "<h3>🎛 " + W("Belegung ändern", "Change mapping") + '</h3><div class="reihe zyn-opt">', gr = "";
    const a = { zu: menueZu, std: () => { ZB = JSON.parse(JSON.stringify(ZP_STANDARD)); ZB.v = 111; belegMerken(); belegMenue(); zpZeichnen(true); zeige("↺ " + W("Standard-Belegung", "Default mapping")); } };
    belegSlots().forEach(sl => {
      if (sl.gruppe !== gr) { gr = sl.gruppe; h += '<p class="hinweis" style="grid-column:1/-1;margin:6px 0 0;text-align:left">' + gr + "</p>"; }
      h += '<button type="button" data-zm="b:' + sl.id + '"><span>' + sl.titel + ": <b>" + esc2(belegName(sl.id)) + "</b></span></button>";
      a["b:" + sl.id] = () => belegZyklus(sl.id, 1);
    });
    h += '<button type="button" data-zm="std">↺ ' + W("Standard wiederherstellen", "Restore defaults") + '</button><button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
      '<p class="hinweis">' + W("▲ ▼ / Drehregler: Zeile wählen · ◀ ▶ oder SEL: ändern · BACK: fertig", "▲ ▼ / knob: pick row · ◀ ▶ or SEL: change · BACK: done") + "</p>";
    const m = menue(h, a); menueArt = "beleg";
    if (fokusId) { const b = m.querySelector('[data-zm="b:' + fokusId + '"]'); if (b) fokusSetzen(b); }
  }
  function zpAbendMenue() {
    const P = window.ImresPult; if (!P || !P.abendSets) return;
    const z = pz() || {}, sets = P.abendSets(), a = { zu: menueZu };
    const b = (id, t, an) => '<button type="button" data-zm="s:' + id + '" class="' + (an ? "an" : "") + '">' + t + "</button>";
    a["s:"] = () => { P.abend(""); menueZu(); zpBlatt.stimmung = 0; zpSeiteSetzen("stimmung"); zeige("🌙 " + W("Kein Spielabend", "No game night")); };
    sets.forEach(s => { a["s:" + s.k] = () => { P.abend(s.k); menueZu(); zpBlatt.stimmung = 0; zpSeiteSetzen("stimmung"); zeige("🌙 " + s.sym + " " + s.name, null, W("passende Stimmungen und Effekte stehen vorne", "matching moods and effects come first")); }; });
    menue("<h3>🌙 " + W("Spielabend", "Game night") + '</h3><div class="reihe drei">' + b("", "— " + W("ohne", "none"), !z.abendSet) + sets.map(s => b(s.k, s.sym + " " + s.name, z.abendSet === s.k)).join("") + "</div>" +
      '<p class="hinweis">' + W("Stimmungen und Effekte des Abends liegen dann auf F1–F4 und ALT + F1–F4", "The night's moods and effects then sit on F1–F4 and ALT + F1–F4") + "</p>", a);
    menueArt = "abend";
  }
  function zpHilfe() {
    const z = (kk, t) => "<div><b>" + kk + "</b><span>" + t + "</span></div>";
    const l = [["F1–F4", W("obere Kachelreihe", "top row of tiles")], ["ALT + F1–F4", W("untere Kachelreihe", "bottom row")], ["◀ ▶", W("Kachel wählen, am Rand weiterblättern", "move, page at the edge")],
      ["ALT + ◀ ▶", W("vorige / nächste Seite", "previous / next page")], ["ALT + ▲ ▼", W("andere Gruppe (Favoriten, Wetter, Effekte …)", "other group")], ["▲ ▼ / SEL", W("Reihe wechseln / auslösen", "switch row / trigger")], ["F 1,5 s halten", W("★ Favorit an/aus – Favoriten stehen vorne", "★ favourite on/off")],
      ["ALT + PAD", W("🥁 Drumpad (Beats) auf/zu – oder oben der Reiter „Beats“", "🥁 drum pad open/close")], ["🎻 " + W("Mitspieler", "Ensemble"), W("MENU → Eingänge → Mitspieler: Bühneninstrumente spielen die Töne deiner Handpan mit · MIXER → Bank MIT: Ensemble (0 = niemand … 8 = Harfe, Gitarre, Streicher, Celli, Chor, Flöte, Glockenspiel, Kontrabass), Lautstärke, Hall, Oktave", "MENU → inputs → ensemble")], ["ZS3", W("🎛 Spuren der Stimmung: jedes Instrument einzeln, Kulisse, Orchester/Kapelle/Gäste · ALT + drehen: untere Reihe · ◀ ▶ weitere · wird je Stimmung gemerkt", "🎛 tracks of the mood")], ["STOP " + W("lang", "hold"), W("🚨 Panik: Musik, Kulisse, alle Effekte, Loops, Autopilot und MIDI-Noten aus", "🚨 panic: everything off")], ["CTRL", W("🎚 Mischpult: 4 Regler für Musik, Hintergrund, Instrument, Effekte (drücken+drehen: andere Spur)", "🎚 Mixer: 4 knobs for music, backdrop, instrument, effects")], ["MIXER", W("Reglerbank A → B → FX (→ IN1/IN2) · lang: eine Bank zurück", "Knob bank A → B → FX (→ IN1/IN2) · hold: one bank back")], [W("Regler drücken + drehen", "Push + turn knob"), W("anderen Effekt / Wert auf diesen Regler legen", "put another effect on this knob")], ["ALT + " + W("Regler drücken", "push knob"), W("⟳ Reglerbewegung aufnehmen und im Takt loopen · nochmal: Loop aus", "⟳ record knob moves and loop in time · again: off")], ["MENU", W("Menü (lang: System)", "Menu (hold: system)")], ["☰ " + W("im Menü", "in menus"), W("Pfeile, SEL, BACK, MENU und Regler 1 bedienen das Menü · F1–F4, ALT + F1–F4, PLAY, STOP, TEMPO, REC, MIXER und Regler 2–4 wirken weiter wie auf der Seite · Tasten, die nur Fenster wechseln, tun dort nichts", "arrows, SEL, BACK, MENU and knob 1 run the menu · F1–F4, PLAY, STOP, TEMPO, REC, MIXER and knobs 2–4 keep working on the page")], ["ALT + MENU", W("🎚 Optionen", "🎚 Options")], ["BACK", W("zurück · 3 s halten: System-Menü (Mischpult, DJ-Pult, Updates, Aus)", "back · hold 3 s: system menu")], ["🎤 " + W("Eingänge", "Inputs"), W("MENU → Eingänge: Eingang 1/2 an, Gain, Lautstärke · dann MIXER → Bank IN1/IN2: Lautstärke, Filter, Delay, Hall (drücken+drehen: Gain, Rückkopplung, Drive, Panorama)", "MENU → inputs · then MIXER → bank IN1/IN2")], ["🥁 Beats", W("◀▶ Schritt · ▲▼ Spur · SEL/F1–F4 setzen · Regler 3 Tonhöhe · PAD live spielen · REC live aufnehmen · ALT+◀▶ verschieben · ALT+▲/▼ Spur kopieren/einfügen · ALT+SEL leeren · ALT+F1–F4 Variation 1–4 · CTRL halten+F1–F4 Pattern in Variation kopieren · ZS3 halten+F1–F4 nur die Spur kopieren", "◀▶ step · ▲▼ track · SEL/F1–F4 set · knob 3 pitch · PAD play live · REC live record · ALT+◀▶ shift · ALT+▲/▼ copy/paste · ALT+SEL clear")], ["🎬 Set", W("Kachel = Song laden · ➕ speichert den jetzigen Klang · 1,5 s halten: ändern/verschieben/löschen", "tile = load song · ➕ saves · hold 1.5 s: edit")]]
      .concat(ZP_TASTEN.map(t => [t.replace("ALT+", "ALT + "), (ZP_AKT[ZB.tasten[t]] || ZP_AKT.nichts)[0]]));
    menue("<h3>❔ " + W("Tastenbelegung", "Button map") + '</h3><div class="zyn-hilfe">' + l.map(([x, y]) => z(x, y)).join("") + '</div><div class="reihe drei"><button type="button" data-zm="beleg">🎛 ' + W("Ändern", "Change") + '</button><button type="button" data-zm="tausch">⌨ ' + W("Tasten tauschen", "Swap buttons") + '</button><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", { zu: menueZu, beleg: () => belegMenue(), tausch: () => tastenTausch() });
    menueArt = "hilfe";
  }

  /* ===================== 🎞 Bildtakt: Bewegungen im Bild mit höchstens N Bildern pro Sekunde =====================
     Jede laufende Animation (CSS: Takt-Leuchten, Glut, Rauch …; Skript: die Figuren im Bühnenbild über element.animate) ließ Chromium 60-mal pro Sekunde
     das ganze Bild neu zusammensetzen – auf dem Pi ohne Grafikchip mit dem Prozessor. Darum hält der Bildtakt alle laufenden
     Animationen an und schiebt sie selbst weiter, alle gemeinsam im festen Takt (Standard 15 Bilder/s). Sie sehen fast gleich
     aus, laufen im Takt der Musik weiter (Phase bleibt erhalten), kosten aber nur noch einen Bruchteil. Übergänge (transition)
     bleiben unberührt, damit Tasten und Regler sofort und weich reagieren. Den Ton berührt das nicht: der läuft im Audio-Faden. */
  const BT_STUFEN = [12, 15, 24, 0];       /* 0 = voll (Browser entscheidet, meist 60 Bilder/s) */
  const bildtakt = () => { const v = +lies("imres-zp-bildtakt", "15"); return BT_STUFEN.includes(v) ? v : 15; };
  const BT = { t: 0, letzt: 0, gesteuert: new Set(), raf: 0, sichtT: 0, sicht: new WeakMap(), kette: new WeakMap(), letzte: [] };
  /* Ist ein Element zu sehen? Nicht in einem ausgeblendeten Teil (display: none, content-visibility: hidden, visibility: hidden)
     und kein Vorfahr ganz durchsichtig. Die eigene Deckkraft zählt absichtlich nicht – die verändern viele Animationen selbst
     (ein Glühwürmchen bei Deckkraft 0 muss weiterlaufen, sonst bliebe es für immer aus). checkVisibility() allein reicht nicht:
     Chromium meldet Teile eines SVG in einer Gruppe mit display: none als sichtbar (die 55 Sterne der ausgeblendeten Kulissen). */
  function btKette(el) {
    if (!el || el === document.documentElement) return true;
    let v = BT.kette.get(el); if (v !== undefined) return v;
    const cs = getComputedStyle(el);
    /* Deckkraft 0, die gerade ein- oder ausgeblendet wird (Übergang/Animation), zählt als sichtbar */
    v = cs.display !== "none" && (cs.opacity !== "0" || (el.getAnimations ? el.getAnimations().length > 0 : true)) && btKette(el.parentElement);
    BT.kette.set(el, v); return v;
  }
  function btSichtbar(el) {
    let v = BT.sicht.get(el); if (v !== undefined) return v;
    try {
      v = !el.checkVisibility || el.checkVisibility();
      if (v) { const cs = getComputedStyle(el); v = cs.display !== "none" && cs.visibility !== "hidden" && btKette(el.parentElement); }
    } catch (_) { v = true; }
    BT.sicht.set(el, v); return v;
  }
  /* Auch Zeichnen per Skript (requestAnimationFrame: Figuren der Bühne, Bilder der Klangwelten) kommt in denselben Takt:
     alle Wünsche eines Takts laufen gemeinsam in einem einzigen Bild – sonst ergäben 15 + 24 Bilder/s zusammen fast 40. */
  const rafRoh = window.requestAnimationFrame.bind(window), rafWeg = window.cancelAnimationFrame.bind(window), RQ = new Map(); let rqNr = 0;
  window.requestAnimationFrame = cb => { if (!BT.t) return rafRoh(cb); const n = --rqNr; RQ.set(n, cb); return n; };
  window.cancelAnimationFrame = n => { if (n < 0) RQ.delete(n); else rafWeg(n); };
  function btRafLeeren(t) { if (!RQ.size) return; const l = [...RQ.values()]; RQ.clear(); for (const cb of l) { try { cb(t); } catch (e) { setTimeout(() => { throw e; }); } } }
  function btFreigeben() { BT.gesteuert.forEach(a => { try { if (a.playState === "paused") a.play(); } catch (_) {} }); BT.gesteuert.clear(); if (RQ.size) rafRoh(btRafLeeren); }
  /* Takt: die Animationen rücken direkt im Zeitgeber vor; ein Bild fordert nur an, wer per Skript zeichnen will (requestAnimationFrame).
     Bewegt sich nichts (Musik aus, alles verdeckt), entsteht so gar kein Bild – vorher wurde 15-mal pro Sekunde ein leeres
     Bild zusammengesetzt. Bewegt sich etwas, plant Chromium das Bild von selbst ein. */
  function btSchritt() {
    BT.t = 0; const fps = bildtakt();
    if (!fps) { btFreigeben(); return; }
    BT.t = setTimeout(btSchritt, 1000 / fps);
    try { btTakt(); } catch (_) {}
    if (RQ.size && !BT.raf) BT.raf = rafRoh(btBild);
  }
  function btBild(t) { BT.raf = 0; btRafLeeren(t); }
  /* Langsame Schleifen der Bühne (Lichtkegel, Glut, Rauch, Sterne, Geister wiegen, Wolken, Nebel …) bewegen sich je Bild um
     weniger als 1–2 Pixel. Sie rücken nur in jedem 2. bzw. 3. Takt vor (bei 15 Bildern/s also 7,5- bzw. 5-mal pro Sekunde) – mit
     vollem Zeitschritt: die Bewegung bleibt gleich schnell und gleich weit. Alle rücken im selben Takt vor; läuft keine Musik
     (dann bewegen sich nur noch Glut und Rauch), entstehen so nur noch 5 statt 15 Bilder pro Sekunde – jedes Bild kostet das
     Zusammensetzen des ganzen Bildschirms, egal wie klein die Änderung ist. Schnelles (Flammen, Regen, Noten, Möwen, Funken,
     Publikum, Figuren) läuft weiter in jedem Takt. */
  const BT_LANGSAM = { lwspot: 3, lwnebel: 3, lwwolken: 3, lwglut: 3, lwrauch: 3, lwkristall: 3, lwfunkeln: 3, lwgluehen: 3, lwschein: 3,
    lwgeistwiegen: 2, lwwiegen3: 2, lwwind: 2, lwwelle: 2, lwwelle2: 2 };
  BT.n = 0; BT.meta = new WeakMap();
  /* Zahlen für den Budget-Test (tests/bild_budget_test.py) und die Messwerkzeuge: was der letzte Takt getan hat */
  BT.stat = { takte: 0, bewegt: 0, unsichtbar: 0, angehalten: 0, gesteuert: 0, namen: {} };
  function btMeta(a) {
    let m = BT.meta.get(a); if (m) return m;
    let ende = Infinity; try { ende = a.effect.getComputedTiming().endTime; } catch (_) {}
    m = { endlos: !isFinite(ende), teiler: (!isFinite(ende) && BT_LANGSAM[a.animationName]) || 1, offen: 0 };
    BT.meta.set(a, m); return m;
  }
  function btTakt() {
    if (!document.getAnimations) return;
    const jetzt = performance.now(), dt = BT.letzt ? Math.min(250, jetzt - BT.letzt) : 0; BT.letzt = jetzt; BT.n++;
    let liste; try { liste = document.getAnimations(); } catch (_) { return; }
    const noch = new Set(), schreiben = []; let unsichtbar = 0, angehalten = 0;
    /* Sichtbarkeit nur alle 0,4 s neu ansehen (sie ändert sich selten; ändert sich die Bühne selbst, sofort – siehe btBuehneBeobachten) */
    if (jetzt - BT.sichtT > 400) { BT.sichtT = jetzt; BT.sicht = new WeakMap(); BT.kette = new WeakMap(); btBuehneBeobachten(); }
    /* 1. nur LESEN – so rechnet Chromium die Stile höchstens einmal je Bild neu. Vorher wechselten Lesen (getComputedStyle)
       und Schreiben (currentTime) je Animation ab, und jede der 120–170 Animationen erzwang eine eigene Stil-Neuberechnung. */
    for (const a of liste) {
      if (typeof CSSTransition !== "undefined" && a instanceof CSSTransition) continue;   /* Übergänge laufen frei */
      let neu = false;
      if (!BT.gesteuert.has(a)) { if (a.playState !== "running") continue; neu = true; }
      else if (a.playState !== "paused") { BT.gesteuert.delete(a); continue; }           /* jemand anderes hat übernommen */
      noch.add(a);
      try {
        const ziel = a.effect && a.effect.target, m = btMeta(a);
        /* Unsichtbares, das endlos kreist (Sterne und Glühwürmchen ausgeblendeter Kulissen, verdecktes Bühnenbild hinter dem Pult):
           bleibt stehen, kostet so nichts und läuft weiter, sobald es zu sehen ist. Endliche Animationen laufen immer zu Ende. */
        if (ziel && m.endlos && !btSichtbar(ziel)) { unsichtbar++; if (neu) schreiben.push([a, true, null, false]); continue; }
        /* langsame Schleife: Zeit sammeln, nur jeden 2. bzw. 3. Takt vorrücken (alle gemeinsam im Takt 0, 6, 12 …) (gesammelt höchstens 250 ms – nach einem Hänger springt nichts) */
        if (m.teiler > 1) { m.offen = Math.min(250, m.offen + dt); if (BT.n % 6 % m.teiler) { if (neu) schreiben.push([a, true, null, false]); continue; } }
        /* was die Seite selbst angehalten hat (animation-play-state: paused, z. B. Musik aus), bleibt stehen */
        const ps = ziel ? getComputedStyle(ziel, a.effect.pseudoElement || null).animationPlayState : ""; if (/paused/.test(ps) && !/running/.test(ps)) { angehalten++; m.offen = 0; if (neu) schreiben.push([a, true, null, false]); continue; }
        const schritt = m.teiler > 1 ? m.offen : dt; m.offen = 0;
        const cur = (a.currentTime || 0) + schritt * (a.playbackRate || 1);
        schreiben.push([a, neu, cur, !m.endlos && cur >= a.effect.getComputedTiming().endTime]);
      } catch (_) {}
    }
    /* 2. nur SCHREIBEN */
    const st = BT.stat; st.takte++; st.bewegt = 0; st.unsichtbar = unsichtbar; st.angehalten = angehalten; st.namen = {}; BT.letzte = [];
    for (const [a, neu, cur, fertig] of schreiben) {
      if (cur != null) { st.bewegt++; BT.letzte.push(a); const nm = a.animationName || "skript"; st.namen[nm] = (st.namen[nm] || 0) + 1; }
      try {
        if (neu) { a.pause(); BT.gesteuert.add(a); }
        if (fertig) { a.finish(); BT.gesteuert.delete(a); noch.delete(a); continue; }   /* animationend wie gewohnt */
        if (cur != null) a.currentTime = cur;
      } catch (_) { noch.delete(a); }
    }
    BT.gesteuert.forEach(a => { if (!noch.has(a)) BT.gesteuert.delete(a); });   /* entfernte Elemente vergessen */
    st.gesteuert = BT.gesteuert.size;
  }
  /* Ändert die Bühne Kulisse, Instrument, Publikum oder „spielt“, die Sichtbarkeit sofort neu ansehen statt bis zu 0,4 s später */
  const btBuehneMO = window.MutationObserver ? new MutationObserver(() => { BT.sichtT = 0; }) : null;
  function btBuehneBeobachten() {
    const b = document.querySelector(".lw-buehne"); if (!btBuehneMO || b === BT.buehne) return;
    btBuehneMO.disconnect(); BT.buehne = b; if (b) btBuehneMO.observe(b, { attributes: true });
  }
  /* Neue Animationen sofort übernehmen, nicht erst beim nächsten Takt – sonst liefen z. B. die Noten, die im Bühnenbild
     aufsteigen, bis zu 1/15 s frei mit 60 Bildern/s (gemessen: aus 15 wurden so 35 Bilder/s) */
  function btNeu(a) {
    if (!BT.t || !a || BT.gesteuert.has(a) || (typeof CSSTransition !== "undefined" && a instanceof CSSTransition)) return;
    /* kein Extra-Bild anfordern: die neue Animation rückt beim nächsten Takt mit allen anderen vor (sonst wurden aus 15 Bildern/s gut 20) */
    try { if (a.playState === "running" || a.pending) { a.pause(); BT.gesteuert.add(a); } } catch (_) {}
  }
  /* Neue Elemente im Bühnenbild (aufsteigende Noten …): ihre CSS-Animationen schon vor dem ersten Bild anhalten. „animationstart“
     kommt erst nach dem ersten Bild – bis dahin liefen sie frei mit 60 Bildern/s (gemessen: aus 15 wurden so 20 Bilder/s). */
  if (window.MutationObserver) new MutationObserver(l => {
    if (!BT.t) return;
    for (const m of l) for (const n of m.addedNodes) {
      if (n.nodeType !== 1 || !n.getAnimations || !(n.closest && n.closest(".lw-buehne"))) continue;
      try { for (const a of n.getAnimations({ subtree: true })) btNeu(a); } catch (_) {}
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("animationstart", e => { try { const ziel = e.target, l = ziel.getAnimations ? ziel.getAnimations() : [];
    for (const a of l) if (a.animationName === e.animationName) btNeu(a); } catch (_) {} }, true);
  if (window.Element && Element.prototype.animate) { const roh = Element.prototype.animate;
    /* Aufblitzen des Geister-Paukers: fahl mintgrün statt hellblau (seit 1.26, nur im Pult – die Webseite bleibt) */
    const GEIST_BLAU = /#cfe6ff/gi, mint = k => (k && typeof k.filter === "string" && /#cfe6ff/i.test(k.filter) ? Object.assign({}, k, { filter: k.filter.replace(GEIST_BLAU, "#d2f2d6") }) : k);
    Element.prototype.animate = function (...x) { try { if (Array.isArray(x[0]) && this.closest && this.closest(".lw-geister")) x[0] = x[0].map(mint); } catch (_) {}
      const a = roh.apply(this, x); btNeu(a); return a; }; }
  function btStart() { if (!BT.t && bildtakt()) { BT.letzt = 0; btSchritt(); } }
  btStart();
  /* ===================== Auslastung des Pi ===================== */
  let lastInfo = null, lagMax = 0, lagT = performance.now();
  setInterval(() => { const j = performance.now(), d = j - lagT - 100; lagT = j; if (d > lagMax) lagMax = d; if (d > 250 && !document.hidden) hgMerken("ui", d); }, 100);
  /* ===================== ⏱ Hänger-Rekorder =====================
     „ui“: die Bedienung stand (Browser beschäftigt) · „ton“: der Ton im Browser kam nicht hinterher (seine Uhr lief langsamer als die echte)
     – beides geht mit Uhrzeit und Lage an die Brücke, die dazu JACK-Aussetzer, Prozessorlast, Hitze und Unterspannung festhält. */
  const HG = { neu: [], evListe: [], uhrT: 0, uhrP: 0, ab: window.__hgSofort ? 0 : performance.now() + 15000 };
  /* womit zeichnet der Browser? (Grafikchip des Pi = V3D, sonst Software auf dem Prozessor) */
  const GPU = { an: false, text: "" };
  (() => { let r = ""; try { const gl = document.createElement("canvas").getContext("webgl"), e = gl && gl.getExtension("WEBGL_debug_renderer_info"); r = gl ? String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : ""; } catch (_) {}
    const sw = !r || /swiftshader|llvmpipe|software/i.test(r);
    GPU.text = W("zeichnet gerade mit: ", "drawing with: ") + (() => { if (!r) return "?"; const t = r.replace(/^ANGLE \((.*)\)$/, "$1").split(",").map(x => x.replace(/\(.*?\)|0x[0-9a-f]+/gi, "").trim()).filter(Boolean); return (t.find(x => /v3d|videocore|swiftshader|llvmpipe|mali|intel|nvidia|geforce|radeon|apple/i.test(x)) || t[0] || "?").slice(0, 32); })() + (sw ? W(" – Prozessor", " – CPU") : W(" – Grafikchip", " – GPU"));
    fetch("/zyn/grafik").then(x => x.json()).then(j => { GPU.an = !!j.an; if (j.zurueckgenommen) GPU.text += W(" · letzter Test stürzte ab, zurückgenommen", " · last test crashed, reverted"); }).catch(() => {}); })();
  function hgLage() {
    try {
      if (SEITE === "welten") { const m = wMix(); return "Klangwelt " + (m && m.welt && m.laeuft ? m.welt.name : "still") + " · " + zpSeite + (zpRuhe ? " · Ruhebild" : ""); }
      const z = pz(); return (z ? (z.laeuft ? "Stimmung " + stimmName(z.stimmung) : "Musik aus") + (z.kulLaeuft ? " · " + kulName(z.kulisse) : "") : "") + " · " + (mischAktiv() ? "Mischer" : spurAktiv() ? "Spuren" : zpSeite) + (zpRuhe ? " · Ruhebild" : "");
    } catch (_) { return ""; }
  }
  /* Steht die Bedienung über 1 s, die Ursache dazuschreiben (seit 1.22): Chromiums „Long Animation Frames“ sagen, welches
     Skript und welche Funktion wie lange lief – oder dass fast nichts lief (dann wartete die Seite: Speicher, Grafik).
     Als „info“, damit der Dauertest den Ruckler nicht doppelt zählt. Kostet nichts, solange nichts stockt. */
  try {
    if (window.PerformanceObserver && (PerformanceObserver.supportedEntryTypes || []).includes("long-animation-frame")) {
      new PerformanceObserver(l => l.getEntries().forEach(e => {
        if (e.duration < 1000) return;
        const sk = (e.scripts || []).slice().sort((a, b) => b.duration - a.duration).slice(0, 2).map(x =>
          /* seit 1.29 dazu: die Stelle im Skript (Zeichen-Nummer – namenlose Funktionen hießen sonst nur „setTimeout“), wie viel
             davon reines Warten war (blockierender Aufruf) und wie viel erzwungenes Layout – Dauertest 13.12.2026:
             „lautenwerk.js 6513 ms“ bei 22 % Last ließ sich so nicht zuordnen */
          (x.sourceFunctionName || x.invoker || "?") + (x.sourceCharPosition >= 0 ? " @" + x.sourceCharPosition : "") +
          " (" + String(x.sourceURL || "").replace(/^.*\//, "").replace(/\?.*$/, "") + " " + Math.round(x.duration) + " ms" +
          (x.pauseDuration > 100 ? ", davon " + Math.round(x.pauseDuration) + " ms gewartet" : "") +
          (x.forcedStyleAndLayoutDuration > 100 ? ", " + Math.round(x.forcedStyleAndLayoutDuration) + " ms Layout" : "") + ")");
        const skript = (e.scripts || []).reduce((a, x) => a + x.duration, 0);
        const rest = Math.round(e.duration - skript);
        /* Was löste es aus? Bei „EventSource.onmessage“ (Taste/Regler von der Brücke) das Ereignis nennen – im Dauertest
           8.12.2026 stand dort zweimal fast 2 s, ohne dass man wusste, welche Taste (seit 1.24) */
        /* seit 1.33 aus den letzten Meldungen gesucht statt nur der jüngsten: Die Meldungen werden in Teilschritten
           abgearbeitet, der Beobachter kommt erst danach – die jüngste gehört dann oft schon zum nächsten Zug. */
        const evT = (HG.evListe || []).filter(x => x.t >= e.startTime - 20 && x.t <= e.startTime + e.duration);
        const ev = evT.length ? evT[evT.length - 1].text : "";
        hgMerken("info", e.duration, "Ursache Stillstand: " + (sk.length ? sk.join(", ") : "kein Skript") +
          (ev ? " · Ereignis: " + ev : "") +
          (rest > 500 ? " · " + rest + " ms ohne Skript (Zeichnen/Warten)" : "") + " · " + hgLage());
      })).observe({ type: "long-animation-frame", buffered: false });
    }
  } catch (_) {}
  /* Fehler im Pult (seit 1.26): jede gefangene Ausnahme, jeder ungefangene Fehler und jede unbehandelte Zurückweisung
     landet mit Ort und erster Zeile der Aufrufkette im Hänger-Protokoll (Art „fehler“) – gleiche Meldung höchstens alle 60 s,
     höchstens 40 je Sitzung. Das Pult läuft weiter. */
  const FEHLER = { zuletzt: {}, n: 0 };
  function fehlerMerken(wo, err) {
    try {
      const text = (err && err.message ? err.message : String(err)).slice(0, 90), ort = err && err.stack ? (String(err.stack).split("\n").find(z => /:\d+:\d+/.test(z)) || "").trim().replace(/^at /, "").replace(/https?:\/\/[^/]+\//g, "").slice(0, 60) : "";
      const k = wo + "|" + text, j = Date.now();
      if (FEHLER.n >= 40 || (FEHLER.zuletzt[k] && j - FEHLER.zuletzt[k] < 60000)) return;
      FEHLER.zuletzt[k] = j; FEHLER.n++;
      HG.neu.push({ t: j / 1000, art: "fehler", ms: 0, info: (wo + ": " + text + (ort ? " @ " + ort : "")).slice(0, 158) }); if (HG.neu.length > 60) HG.neu.shift();
    } catch (_) {}
  }
  window.addEventListener("error", e => { if (e && (e.error || e.message)) fehlerMerken("Skript " + String(e.filename || "").replace(/^.*\//, "").replace(/\?.*$/, "") + ":" + (e.lineno || "?"), e.error || e.message); });
  window.addEventListener("unhandledrejection", e => { fehlerMerken("Zusage", e && e.reason); });
  /* Ton-Wächter (seit 1.26): Hält Chromium den Ton-Kontext an („suspended“/„interrupted“ – etwa wenn das Ausgabegerät kurz
     weg war), obwohl die Seite sichtbar ist, wieder anstoßen und festhalten. Die Bühne selbst tat das nur beim Start. */
  let tonGemeldet = 0;
  setInterval(() => {
    if (document.hidden) return;
    MESSER.forEach(a => { const c = a.context; if (!c || c.state === "running" || c.state === "closed") return;
      try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
      if (performance.now() - tonGemeldet > 30000) { tonGemeldet = performance.now(); hgMerken("info", 0, "Ton-Kontext war „" + c.state + "“ – wieder angestoßen"); } });
  }, 3000);
  function hgMerken(art, ms, info) { if (performance.now() < HG.ab) return; HG.neu.push({ t: Date.now() / 1000, art, ms: Math.round(ms), info: info || hgLage() }); if (HG.neu.length > 60) HG.neu.shift(); }
  setInterval(() => {
    /* Uhr des Tons gegen die echte Zeit */
    const P = SEITE === "welten" ? window.ImresWelten : window.ImresPult; let u = null; try { u = P && P.uhr ? P.uhr() : null; } catch (_) {}
    const j = performance.now();
    if (u && u.an && HG.uhrP && !document.hidden) { const dp = j - HG.uhrP, da = (u.t - HG.uhrT) * 1000, weg = dp - da; if (dp < 3000 && weg > 60) hgMerken("ton", weg); }
    HG.uhrT = u ? u.t : 0; HG.uhrP = u && u.an ? j : 0;
  }, 1000);
  setInterval(() => { if (!HG.neu.length) return; const neu = HG.neu.splice(0); fetch("/zyn/haenger", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ neu }) }).catch(() => {}); }, 5000);
  const HG_ART = { xrun: ["🔊", W("Audio-Aussetzer (JACK)", "Audio dropout (JACK)")], ton: ["🎵", W("Ton im Browser stockte", "Browser audio stalled")], ui: ["🖐", W("Bedienung hing", "Controls froze")],
    kern: ["🔥", W("Prozessor voll", "CPU maxed")], pi: ["🌡", W("Pi", "Pi")], info: ["·", ""], fehler: ["⚠", W("Fehler im Pult (läuft weiter)", "Console error (still running)")] };
  function haengerMenue() {
    const zz = (id, t, u) => '<button type="button" data-zm="' + id + '">' + t + (u ? "<small>" + u + "</small>" : "") + "</button>";
    menue('<h3>⏱ ' + W("Hänger-Protokoll", "Hang log") + '</h3><div class="zyn-hg">⏳</div><div class="reihe">' + zz("neu", "🔄 " + W("Aktualisieren", "Refresh")) + zz("leeren", "🧹 " + W("Protokoll leeren", "Clear log"), W("danach neu beobachten", "then watch again")) + zz("zu", "✕ " + W("Schließen", "Close")) + "</div>",
      { zu: menueZu, neu: () => haengerMenue(), leeren: () => fetch("/zyn/haenger", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leeren: true }) }).then(() => haengerMenue()).catch(() => {}) });
    menueArt = "haenger";
    fetch("/zyn/haenger").then(r => r.json()).then(d => {
      const el = $(".zyn-menue .zyn-hg"); if (!el) return; const L = (d.alle || d.liste || []).slice().reverse(), jetzt = d.jetzt || Date.now() / 1000, sy = d.sys || {};
      const vor = t => { const s = Math.max(0, Math.round(jetzt - t)); return s < 60 ? s + " s" : s < 3600 ? Math.round(s / 60) + " min" : Math.round(s / 3600) + " h"; };
      const zaehl = a => L.filter(x => x.art === a && jetzt - x.t < 3600).length;
      let h = '<p class="hinweis">' + W("Jetzt: ", "Now: ") + (sy.kern != null ? "⚙ " + sy.kern + " % · " : "") + (sy.temp != null ? "🌡 " + sy.temp + " °C" : "") + (sy.drossel ? " · ⚠ " + esc2(sy.drossel) : "") +
        "<br>" + esc2(GPU.text) + "<br>" + W("Letzte Stunde: ", "Last hour: ") + "🔊 " + zaehl("xrun") + " · 🎵 " + zaehl("ton") + " · 🖐 " + zaehl("ui") + " · 🔥 " + zaehl("kern") + "</p>";
      h += L.length ? '<div class="zyn-hg-l">' + L.slice(0, 40).map(x => { const a = HG_ART[x.art] || ["?", x.art];
        return '<div class="' + (x.art === "info" ? "i" : "") + '"><b>' + vor(x.t) + "</b><span>" + a[0] + " " + esc2(a[1] + (x.ms != null && x.art !== "info" ? " " + x.ms + " ms" : "") + (a[1] && x.info ? " · " : "") + (x.info || "")) +
          (x.cpu != null && x.art !== "info" ? " <i>⚙" + x.cpu + "% 🌡" + (x.temp != null ? x.temp : "–") + (x.drossel ? " ⚠" + esc2(x.drossel) : "") + "</i>" : "") + "</span></div>"; }).join("") + "</div>"
        : '<p class="hinweis">' + W("Noch nichts aufgefallen. Lass die Bühne laufen – sobald es hakt, steht es hier mit Uhrzeit.", "Nothing yet. Let it play – any hiccup shows up here with its time.") + "</p>";
      el.innerHTML = h;
    }).catch(() => { const el = $(".zyn-menue .zyn-hg"); if (el) el.textContent = W("Brücke nicht erreichbar", "bridge unreachable"); });
  }
  setInterval(() => {
    if (document.hidden) return;
    fetch("/zyn/last").then(r => r.json()).then(j => { lastInfo = Object.assign(j || {}, { lag: Math.round(lagMax) }); lagMax = 0; })
      .catch(() => { lastInfo = { lag: Math.round(lagMax) }; lagMax = 0; });
  }, 2000);
  function lastAnzeige() {
    if (!lastInfo) return "";
    const c = lastInfo.kern != null ? Math.max(lastInfo.cpu || 0, lastInfo.kern) : null, farbe = c == null ? "#c8bba6" : c < 60 ? "#7fe08a" : c < 85 ? "#ffc830" : "#ff4a3a";
    let h = c != null ? '<span style="color:' + farbe + '">⚙ ' + c + " %</span>" : "";
    if (lastInfo.temp >= 70) h += ' <span style="color:' + (lastInfo.temp >= 80 ? "#ff4a3a" : "#ffc830") + '">🌡 ' + lastInfo.temp + "°</span>";
    if (lastInfo.lag > 200) h += ' <span style="color:#ff4a3a">⚠ ' + W("Ruckler", "stutter") + "</span>";
    return h ? h + " · " : "";
  }

  /* ===================== Tap-Tempo ===================== */
  let taps = [];
  function tapTempo() {
    const j = performance.now(); if (taps.length && j - taps[taps.length - 1] > 2000) taps = [];
    taps.push(j); if (taps.length > 8) taps.shift();
    if (taps.length < 4) { zeige("⏱ Tap " + taps.length + " / 4", null, W("weiter im Takt tippen", "keep tapping")); return; }
    const iv = taps.slice(1).map((t, i) => t - taps[i]), bpm = Math.round(60000 / (iv.reduce((a, b) => a + b, 0) / iv.length));
    if (bpm < 40 || bpm > 220) return;
    if (OPT.takt === "slave" && tempoMidi) { zeige("⏱ " + W("Das Tempo kommt von der TR-8S", "Tempo comes from the clock"), null, W("MIDI-Takt auf „aus“ stellen, um selbst zu tippen", "set MIDI clock to off to tap")); return; }
    const b = Math.max(50, Math.min(180, bpm)); if (window.ImresPult && window.ImresPult.tempo) window.ImresPult.tempo(b);
    zeige("⏱ " + b + " BPM", null, W("Tap-Tempo · ", "tap tempo · ") + taps.length + "×"); zpReglerAnzeige();
  }

  /* ===================== Autopilot ===================== */
  const AUTO_STUFEN = ["aus", "ruhig", "lebendig"];
  const AUTO_NAME = { aus: W("aus", "off"), ruhig: W("ruhig (Stimmung alle 4–7 min)", "calm (mood every 4–7 min)"), lebendig: W("lebendig (alle 2–4 min)", "lively (every 2–4 min)") };
  const AUTO_ZEIT = { ruhig: { st: [240, 420], mom: [100, 200] }, lebendig: { st: [120, 240], mom: [45, 100] } };
  let autoModus = AUTO_STUFEN.includes(lies("imres-zp-auto", "aus")) ? lies("imres-zp-auto", "aus") : "aus", autoSt = 0, autoMom = 0, autoSp = 0;
  function autoPlanen(art) {
    const z = AUTO_ZEIT[autoModus]; if (!z) return; const r = ([a, b]) => (a + Math.random() * (b - a)) * 1000, j = Date.now();
    if (!art || art === "st") autoSt = j + r(z.st); if (!art || art === "mom") autoMom = j + r(z.mom); if (!art || art === "sp") autoSp = j + 30000;
  }
  /* Welche Stimmung als Nächstes? „ähnlich“: eine, die thematisch, im Tempo und in der Farbe zur jetzigen passt */
  const AUTO_WAHL = ["aehnlich", "fav", "set", "frei"];
  const AUTO_WAHL_NAME = { aehnlich: W("ähnliche Stimmungen", "similar moods"), fav: W("nur Favoriten (★), passend sortiert", "favourites only (★), best match first"), set: W("das Set der Reihe nach", "the set in order"), frei: W("alle, zufällig", "all, random") };
  /* Wie der Autopilot wechselt (gilt nur für seine Wechsel) */
  const AUTO_UEB = ["fliessend", "sanft", "episch", "passend", "normal"];
  const AUTO_UEB_NAME = { fliessend: W("fließend (auf dem Phrasenende, lang und weich)", "flowing (on the phrase end, long and soft)"), normal: W("wie eingestellt", "as set"), sanft: W("unauffällig (lange, leise Überleitung)", "subtle (long, quiet bridge)"), episch: W("episch (Paukenwirbel und Becken)", "epic (timpani roll and cymbal)"), passend: W("passend: episch, wenn es dramatischer wird", "matching: epic when it gets more dramatic") };
  /* einmalig: „fließend“ wird der neue Standard */
  if (lies("imres-zp-autoueb2", "") !== "1") { const a = lies("imres-zp-autoueb", "normal"); if (a === "normal" || a === "sanft") schreib("imres-zp-autoueb", "fliessend"); schreib("imres-zp-autoueb2", "1"); }
  const autoUeb = () => AUTO_UEB.includes(lies("imres-zp-autoueb", "fliessend")) ? lies("imres-zp-autoueb", "fliessend") : "fliessend";
  const autoWahl = () => AUTO_WAHL.includes(lies("imres-zp-autowahl", "aehnlich")) ? lies("imres-zp-autowahl", "aehnlich") : "aehnlich";
  const autoZuletzt = [];
  function autoUebergang(P, von, nach) {
    if (!P.naechsterWechsel) return; let art = autoUeb();
    if (art === "passend") art = nach && P.aehnlich && P.dramatik ? (P.dramatik(nach) > P.dramatik(von) ? "episch" : "fliessend") : "fliessend";
    P.naechsterWechsel(art === "normal" ? null : art);
  }
  function autoNaechste(jetzt, P) {
    const L = P.listen(), wahl = autoWahl(), fav = (FAV.stimmung || []).map(k => k.replace(/^st:/, "")).filter(k => L.st.includes(k));
    let pool = (wahl === "fav" && fav.length >= 2 ? fav : L.st).filter(k => k !== jetzt);
    if (wahl === "frei" || !jetzt || !P.aehnlich) return pool[Math.floor(Math.random() * pool.length)];
    const frisch = pool.filter(k => !autoZuletzt.includes(k)); if (frisch.length >= 2) pool = frisch;
    const sortiert = pool.map(k => [k, P.aehnlich(jetzt, k) + Math.random() * .8]).sort((a, b) => b[1] - a[1]);
    const top = sortiert.slice(0, wahl === "fav" ? 2 : 3); return (top[Math.floor(Math.random() * top.length)] || [])[0];
  }
  function autoSetzen(m) { autoModus = m; schreib("imres-zp-auto", m); autoSt = 0; if (m !== "aus") autoPlanen(); zeige("🤖 Autopilot: " + AUTO_NAME[m]); zpZeichnen(true); }
  setInterval(() => {
    if (autoModus === "aus") return; const j = Date.now(); if (!autoSt) autoPlanen();
    if (SEITE === "buehne") {
      const z = pz() || {}, P = window.ImresPult; if (!z.laeuft || !P || !P.listen) return;
      if (j >= autoSt && autoWahl() === "set" && SET.length) { autoPlanen("st"); autoUebergang(P, z.stimmung, null); const ni = (setIndex + 1) % SET.length; setLaden(ni); zeige("🤖 🎬 " + (SET[ni] && SET[ni].name || W("Song ", "Song ") + (ni + 1)), null, "Autopilot"); }
      else if (j >= autoSt) { autoPlanen("st"); const k = autoNaechste(z.stimmung, P);
        if (k) { autoUebergang(P, z.stimmung, k); autoZuletzt.unshift(k); autoZuletzt.length = Math.min(autoZuletzt.length, 3); pultKlick("data-vorlage", k); zeige("🤖 " + teil(P.listen().namen.st[k] || k, "")[1], null, "Autopilot"); } }
      if (j >= autoMom && z.kulLaeuft) { autoPlanen("mom"); pultKlick("data-aktion", "passiert"); zeige("🤖 ⚡ " + W("Etwas passiert", "Something happens"), null, "Autopilot"); }
      if (j >= autoSp) { autoPlanen("sp"); const r = ZP_PARAM.spannung, v = r.lies(); r.setz(Math.max(0, Math.min(65, Math.round((v + (Math.random() - .5) * 20) / 5) * 5))); }
    } else if ($(".welt.an")) {
      if (j >= autoSt) { autoPlanen("st"); const l = $$("[data-szene]"), el = l[Math.floor(Math.random() * l.length)]; if (el) { klick(el); zeige("🤖 ⏳ " + kurzName(el), null, "Autopilot"); } }
      if (j >= autoMom) { autoPlanen("mom"); const l = $$("[data-ger]"), el = l[Math.floor(Math.random() * l.length)]; if (el) klick(el); }
    }
  }, 3000);

  /* ===================== Set: Schnappschüsse ===================== */
  let SET = []; try { SET = JSON.parse(lies("imres-zp-set", "[]")) || []; } catch (_) { SET = []; }
  let setIndex = -1;
  const setMerken = () => schreib("imres-zp-set", JSON.stringify(SET));
  const FX_SCHLUESSEL = ["filter", "reso", "echo", "rueck", "zeit", "drive", "crush", "rate", "ring", "flanger", "gate", "wobble"];
  function schnappschuss() {
    const z = pz() || {}, P = window.ImresPult, L = P && P.listen ? P.listen() : { namen: { st: {}, kul: {} } }, w = PFX() || {};
    const werte = {}; ["musik", "hg", "los", "spannung", "tempo", "hall", "fxlaut", "echohall"].forEach(k => { try { werte[k] = ZP_PARAM[k].lies(); } catch (_) {} });
    const fx = {}; FX_SCHLUESSEL.forEach(k => { if (typeof w[k] === "number") fx[k] = w[k]; });
    const zus = [...new Set($$('#lautenwerk [data-zusatz][aria-pressed="true"]').map(e => e.dataset.zusatz))];
    const [sy, nm] = teil(L.namen.st[z.stimmung] || "", "🎬"), kn = z.kulLaeuft && z.kulisse && z.kulisse !== "keine" ? teil(L.namen.kul[z.kulisse] || "", "")[1] : "";
    const sn = { name: (nm || teil(L.namen.st[letzteSt] || "", "")[1] || W("Stille", "Silence")) + (kn ? " · " + kn : ""), sym: sy, st: z.stimmung || letzteSt || null, laeuft: !!z.laeuft, kul: z.kulLaeuft ? z.kulisse : "keine", werte, fx, zus, abend: z.abendSet || "",
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tonart: { tonartAn: !!OPT.tonartAn, grund: OPT.grund, skala: OPT.skala } };
    if (SEITE === "buehne") { try { sn.mix = mxSchnapp(); } catch (_) {} }
    /* selbst gebaute Beats (die Stimmung ist dann „gelöst“): alle Teile mitnehmen */
    if (!z.stimmung && P && P.beatsInfo) { try { const bi = P.beatsInfo(), t = {}; Object.keys(bi.belegt || {}).forEach(k => { const d = P.beatsDaten(k); if (d) t[k] = d; }); if (Object.keys(t).length) sn.teile = t; } catch (_) {} }
    return sn;
  }
  /* Loops eines Songs liegen in IndexedDB (zu groß für localStorage) */
  const songDb = () => songDb.p || (songDb.p = new Promise((ok, nein) => { try { const r = indexedDB.open("imres-songs", 1); r.onupgradeneeded = () => r.result.createObjectStore("loops"); r.onsuccess = () => ok(r.result); r.onerror = () => { songDb.p = null; nein(r.error); }; } catch (e) { songDb.p = null; nein(e); } }));
  const idb = (art, ...x) => songDb().then(db => new Promise((ok, nein) => { const t = db.transaction("loops", art === "get" ? "readonly" : "readwrite"), r = t.objectStore("loops")[art](...x); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }));
  /* Schichten des Loopers zum Song legen (oder wegnehmen, wenn keine da sind) */
  function songLoopsMerken(sn) {
    const P = window.ImresPult, ex = P && P.loop ? P.loop("export") : null, n = ex ? ex.s.filter(Boolean).length : 0;
    sn.loops = n; if (!sn.id) sn.id = Date.now().toString(36);
    (n ? idb("put", ex, sn.id) : idb("delete", sn.id)).catch(() => { if (n) zeige("⚠ " + W("Loops konnten nicht gespeichert werden", "Loops could not be saved")); });
  }
  /* letzte echte Stimmung merken – wer Beats selbst baut, „löst“ sie, der Song soll trotzdem wissen, woher er kommt */
  let letzteSt = null; setInterval(() => { const z = pz(); if (z && z.stimmung) letzteSt = z.stimmung; }, 1000);
  function setLaden(i) {
    const s = SET[i]; if (!s) return; setIndex = i; const P = window.ImresPult, z = pz() || {};
    if ((s.abend || "") !== (z.abendSet || "") && P && P.abend) P.abend(s.abend);
    if (s.laeuft && s.st && (z.stimmung !== s.st || !z.laeuft)) pultKlick("data-vorlage", s.st); else if (!s.laeuft && z.laeuft) musikSpielen();
    const ort = () => { const z2 = pz() || {}; if (s.kul === "keine") { if (z2.kulLaeuft) pultKlick("data-kulisse", "keine"); } else if (s.kul && (z2.kulisse !== s.kul || !z2.kulLaeuft)) pultKlick("data-kulisse", s.kul); };
    setTimeout(() => {
      ort();
      Object.keys(s.werte || {}).forEach(k => { if (k === "tempo" && OPT.takt === "slave" && tempoMidi) return; const r = ZP_PARAM[k]; if (r && typeof s.werte[k] === "number") r.setz(s.werte[k]); });
      Object.keys(s.fx || {}).forEach(k => fxSetz(k, s.fx[k]));
      const soll = new Set(s.zus || []), erste = new Map(); $$("#lautenwerk [data-zusatz]").forEach(el => { if (!erste.has(el.dataset.zusatz)) erste.set(el.dataset.zusatz, el); });
      erste.forEach((el, id) => { const an = el.getAttribute("aria-pressed") === "true"; if (an !== soll.has(id)) klick(el); });
    }, 600);
    setTimeout(ort, 4500); /* nach dem Stimmungswechsel am Taktende den Ort noch einmal festigen */
    if (s.tonart && (s.tonart.tonartAn !== !!OPT.tonartAn || (s.tonart.tonartAn && (s.tonart.grund !== OPT.grund || s.tonart.skala !== OPT.skala)))) optSetzen(Object.assign({}, s.tonart));
    if (s.mix && s.mix.w && SEITE === "buehne") setTimeout(() => { if (MX.solo) mxSoloAus(); Object.keys(s.mix.w).forEach(k => { const r = ZP_PARAM[k]; if (!r || k === "tempo") return; const st = (s.mix.stumm || []).includes(k); if (st) MX.stumm[k] = s.mix.w[k]; else delete MX.stumm[k]; mxBlenden(k, st ? r.lo : mxKlemmen(k, s.mix.w[k]), 1.5); }); MX.bal = s.mix.bal || 0; mxMerken(); }, 700);
    songAnkunft(s);
    zeige("🎬 " + s.name, null, (i + 1) + " / " + SET.length + (s.loops ? " · 🔁 " + s.loops + W(" Schichten ab der 1", " layers on the 1") : "")); zpZeichnen(true);
  }
  /* wenn der Song angekommen ist (Stimmung gewechselt, Takt läuft): eigene Beats und Loops dazu – die Loops starten auf der nächsten 1 */
  let ankunftT = 0;
  function songAnkunft(s) {
    clearInterval(ankunftT); if (!s.teile && !s.loops) return;
    const P = window.ImresPult; if (!P) return; const daten = s.loops && s.id ? idb("get", s.id).catch(() => null) : Promise.resolve(null), bis = Date.now() + 30000;
    ankunftT = setInterval(() => {
      const z = pz() || {}; if (Date.now() > bis) { clearInterval(ankunftT); return; }
      if (!z.laeuft && s.laeuft) return; if (z.naechste) return; if (s.st && z.stimmung !== s.st && !(s.teile && !z.stimmung)) return;
      clearInterval(ankunftT);
      if (s.werte && s.werte.tempo && !(OPT.takt === "slave" && tempoMidi) && P.tempo) P.tempo(s.werte.tempo);
      if (s.teile) Object.keys(s.teile).forEach(t => Object.keys(s.teile[t]).forEach(sp => { try { P.beatsSpur(t, sp, s.teile[t][sp]); } catch (_) {} }));
      daten.then(d => { if (!d || !P.loop) return; const r = P.loop("laden", null, d); if (!r) return; if (z.laeuft) d.s.forEach((x, i) => { if (x) P.loop("weiter", i); }); liveFrisch(); });
    }, 200);
  }
  function setSpeichern() { SET.push(schnappschuss()); songLoopsMerken(SET[SET.length - 1]); setMerken(); setIndex = SET.length - 1; zeige("🎬 " + W("Gespeichert: ", "Saved: ") + SET[setIndex].name, null, W("1,5 s halten: ändern, verschieben, löschen", "hold 1.5 s: edit, move, delete")); zpZeichnen(true); }
  function setMenue(i) {
    const s = SET[i]; if (!s) return; const a = { zu: menueZu };
    a.neu = () => { const id = SET[i].id; SET[i] = Object.assign(schnappschuss(), id ? { id } : {}); songLoopsMerken(SET[i]); setMerken(); menueZu(); zeige("↻ " + SET[i].name); zpZeichnen(true); };
    a.vor = () => { if (i > 0) { [SET[i - 1], SET[i]] = [SET[i], SET[i - 1]]; setMerken(); } menueZu(); zpZeichnen(true); };
    a.nach = () => { if (i < SET.length - 1) { [SET[i + 1], SET[i]] = [SET[i], SET[i + 1]]; setMerken(); } menueZu(); zpZeichnen(true); };
    a.weg = () => { if (s.id) idb("delete", s.id).catch(() => {}); SET.splice(i, 1); setMerken(); if (setIndex >= SET.length) setIndex = SET.length - 1; menueZu(); zeige("✕ " + s.name, null, W("gelöscht", "deleted")); zpZeichnen(true); };
    const b = (id, t) => '<button type="button" data-zm="' + id + '">' + t + "</button>";
    menue("<h3>🎬 " + esc2(s.sym + " " + s.name) + '</h3><div class="reihe">' + b("neu", "↻ " + W("Mit dem jetzigen Klang überschreiben", "Overwrite with current sound")) + b("vor", "◀ " + W("Nach vorne", "Move earlier")) +
      b("nach", "▶ " + W("Nach hinten", "Move later")) + b("weg", "✕ " + W("Löschen", "Delete")) + b("zu", W("Schließen", "Close")) + "</div>", a);
    menueArt = "set";
  }

  /* ===================== Synth-Begleitung (MIDI an Zynthian-Ketten / externe Synths) ===================== */
  const BEGL_STD = { an: false, pad: true, bass: true, glocken: true, drone: false, gm: false, ziele: {} };
  let BEGL = Object.assign({}, BEGL_STD); try { Object.assign(BEGL, JSON.parse(lies("imres-zp-begl", "{}")) || {}); } catch (_) {}
  const beglMerken = () => schreib("imres-zp-begl", JSON.stringify(BEGL));
  /* Kanäle der Begleitung: frei wählbar unter 🎹 MIDI-Kanäle (Optionen speichern 1–16, hier 0–15 für die Brücke) */
  const kanalNr = (k, std) => { const v = +OPT[k]; return (v >= 1 && v <= 16 ? v : std) - 1; };
  const KAN = { get pad() { return kanalNr("kanalFlaeche", 1); }, get bass() { return kanalNr("kanalBass", 2); }, get glocken() { return kanalNr("kanalGlocken", 3); }, get drone() { return kanalNr("kanalBordun", 4); } };
  /* Ensembles: zu jeder Stimmungsfamilie eine passende Besetzung (General-MIDI-Programme für FluidSynth, dazu Ideen für andere Synths) */
  const ENSEMBLES = {
    taverne: { name: W("🍺 Tavernen-Kapelle", "🍺 Tavern band"), st: ["trinklied", "dorffest", "marktplatz", "kamin", "shanty", "hof"],
      pad: [21, W("Akkordeon", "Accordion")], bass: [32, W("Kontrabass gezupft", "Acoustic bass")], glocken: [15, W("Hackbrett", "Dulcimer")], drone: [109, W("Dudelsack", "Bagpipe")],
      ideen: W("setBfree: weiche Orgel als Pad · ZynAddSubFX: gezupfter Bass · Dexed: „Clavinet“ für die Glocken-Stimme", "setBfree soft organ pad · ZynAddSubFX plucked bass · Dexed clavinet") },
    abenteuer: { name: W("🗺 Abenteuer-Orchester", "🗺 Adventure orchestra"), st: ["reise", "reiter", "heldenlied", "sieg", "auenland", "pilger", "zwerge"],
      pad: [48, W("Streicher-Ensemble", "String ensemble")], bass: [43, W("Kontrabass", "Contrabass")], glocken: [46, W("Harfe", "Harp")], drone: [60, W("Waldhorn", "French horn")],
      ideen: W("Surge XT: breite Streicher-Fläche · Dexed: Harfe/Glocken · ZynAddSubFX: Horn-Pad im Grundton", "Surge XT strings · Dexed harp · ZynAddSubFX horn pad") },
    schlacht: { name: W("⚔ Schlacht-Blech", "⚔ Battle brass"), st: ["kampf", "boss", "verfolgung"],
      pad: [61, W("Blechbläser", "Brass section")], bass: [38, W("Synth-Bass", "Synth bass")], glocken: [14, W("Röhrenglocken", "Tubular bells")], drone: [47, W("Pauke", "Timpani")],
      ideen: W("OB-Xd oder Surge XT: harter Synth-Brass · ZynAddSubFX: Sub-Bass · Glocken über Dexed „Tubular Bells“", "OB-Xd/Surge brass · ZynAddSubFX sub bass · Dexed bells") },
    mystik: { name: W("👁 Mystik-Chor", "👁 Mystic choir"), st: ["spannung", "grusel", "unterreich", "ruinen"],
      pad: [52, W("Chor „Aah“", "Choir aahs")], bass: [35, W("Bundloser Bass", "Fretless bass")], glocken: [8, W("Celesta", "Celesta")], drone: [95, W("Sweep-Fläche", "Sweep pad")],
      ideen: W("Surge XT: dunkle, langsam atmende Fläche · ZynAddSubFX: tiefer Drone mit Rauschen · Dexed: Celesta", "Surge dark pad · ZynAddSubFX drone · Dexed celesta") },
    lager: { name: W("🔥 Lagerfeuer & Elben", "🔥 Campfire & elves"), st: ["rast", "klage", "elben", "fey"],
      pad: [89, W("Warme Fläche", "Warm pad")], bass: [35, W("Bundloser Bass", "Fretless bass")], glocken: [108, W("Kalimba", "Kalimba")], drone: [104, W("Sitar-Bordun", "Sitar drone")],
      ideen: W("Surge XT: warme, weiche Fläche · Kalimba/Spieluhr aus dem Soundfont · Sitar oder Tanpura-artiger Bordun – passt zur Handpan", "Surge warm pad · kalimba · sitar drone – fits the handpan") }
  };
  const ensembleVon = st => Object.keys(ENSEMBLES).find(k => ENSEMBLES[k].st.includes(st)) || "abenteuer";
  let beglPad = [], beglBass = null, beglDrone = [], beglArp = 0, beglLief = false, beglEns = "", beglPuffer = [], beglT = 0;
  /* wohin jede Stimme geht: alle Geräte, nur Zynthian, ein bestimmtes Gerät (z. B. Streichfett) oder aus */
  const beglZiel = x => { const r = x.r || Object.keys(KAN).find(y => KAN[y] === x.k); return (r && BEGL.ziele && BEGL.ziele[r]) || "alle"; };
  function beglSenden(liste, alleAus) {
    liste = liste.map(x => (x.z ? x : Object.assign({ z: beglZiel(x) }, x))).filter(x => x.z !== "aus");
    beglPuffer.push(...liste);
    if (alleAus) { fetch("/zyn/noten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alleAus: true }) }).catch(() => {}); }
    if (beglT) return;
    beglT = setTimeout(() => { beglT = 0; const j = performance.now(), l = beglPuffer.map(x => Object.assign({}, x, { in: Math.max(0, Math.round(x.t - j)) })); beglPuffer = [];
      l.forEach(x => delete x.t); if (l.length) fetch("/zyn/noten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ev: l }) }).catch(() => {}); }, 10);
  }
  const beglStaerke = () => { const sp = (pz() || {}).spannung || 0, los = (pz() || {}).intensitaet || 5; return Math.max(30, Math.min(120, Math.round(52 + sp * 38 + los * 2.5))); };
  function beglEreignis(e) {
    if (!BEGL.an) return; const t = performance.now() + e.bisMs, a = e.akkord, v = beglStaerke(), ev = [], z = pz() || {};
    beglLief = true;
    if (BEGL.gm && z.stimmung) { const en = ensembleVon(z.stimmung); if (en !== beglEns) { beglEns = en; const E = ENSEMBLES[en]; ["pad", "bass", "glocken", "drone"].forEach(r => ev.push({ r, k: KAN[r], pc: E[r][0], t: t - 30 })); } }
    if (e.art === "akkord") {
      if (BEGL.pad) { beglPad.forEach(n => ev.push({ r: "pad", k: KAN.pad, n, v: 0, t })); beglPad = [a.grund, a.terz, a.quinte]; beglPad.forEach(n => ev.push({ r: "pad", k: KAN.pad, n, v: Math.round(v * .8), t: t + 2 })); }
      if (BEGL.bass) { if (beglBass != null) ev.push({ r: "bass", k: KAN.bass, n: beglBass, v: 0, t }); beglBass = a.grund - 12; ev.push({ r: "bass", k: KAN.bass, n: beglBass, v: Math.min(127, v + 8), t: t + 2 }); }
      if (BEGL.drone) { const g = OPT.tonartAn ? 36 + OPT.grund : 36 + ((a.grund % 12) + 12) % 12, soll = [g, g + 7];
        if (beglDrone[0] !== g) { beglDrone.forEach(n => ev.push({ r: "drone", k: KAN.drone, n, v: 0, t })); beglDrone = soll; soll.forEach(n => ev.push({ r: "drone", k: KAN.drone, n, v: 60, t: t + 2 })); } }
    } else if (e.art === "schlag" && BEGL.glocken) {
      const los = z.intensitaet || 5; if (Math.random() < .25 + los * .065) {
        const toene = [a.quinte + 12, a.terz + 12, a.grund + 24, a.terz + 24], n = toene[beglArp++ % toene.length];
        ev.push({ r: "glocken", k: KAN.glocken, n, v: Math.round(v * .75), t }, { r: "glocken", k: KAN.glocken, n, v: 0, t: t + e.sd * 3000 }); }
    }
    if (ev.length) beglSenden(ev);
  }
  function beglAus() { beglPad = []; beglBass = null; beglDrone = []; beglLief = false; beglEns = ""; beglSenden([], true); }
  setInterval(() => {
    const P = window.ImresPult; if (!P || !P.midiHoerer) return;
    P.midiHoerer(BEGL.an ? beglEreignis : null);
    const z = pz() || {}; if (beglLief && (!BEGL.an || !z.laeuft)) beglAus();
  }, 700);
  function beglMenue(fokusK) {
    const an = x => x ? "✅ " + W("an", "on") : "⬜ " + W("aus", "off"), a = { zu: menueZu };
    const z = (k, t, w, u) => '<button type="button" data-zm="b:' + k + '"><span>' + t + ": <b>" + w + "</b></span>" + (u ? "<small>" + u + "</small>" : "") + "</button>";
    ["an", "pad", "bass", "glocken", "drone", "gm"].forEach(k => { a["b:" + k] = () => { BEGL[k] = !BEGL[k]; beglMerken(); if (k === "an" && !BEGL.an) beglAus(); if (k === "gm") beglEns = ""; beglMenue(k); }; });
    a["b:test"] = () => { const t = performance.now() + 50; beglSenden([[60, 64, 67].map(n => ({ r: "pad", k: KAN.pad, n, v: 90, t })), [60, 64, 67].map(n => ({ r: "pad", k: KAN.pad, n, v: 0, t: t + 900 })), [{ r: "bass", k: KAN.bass, n: 36, v: 100, t }, { r: "bass", k: KAN.bass, n: 36, v: 0, t: t + 900 }], [{ r: "glocken", k: KAN.glocken, n: 79, v: 90, t: t + 300 }, { r: "glocken", k: KAN.glocken, n: 79, v: 0, t: t + 800 }]].flat()); zeige("🎹 " + W("Testakkord auf Kanal ", "Test chord on channels ") + [KAN.pad, KAN.bass, KAN.glocken].map(x => x + 1).join(" · ")); };
    a["b:aus"] = () => { beglAus(); zeige("🔇 " + W("Alle Noten aus", "All notes off")); };
    a["b:ideen"] = beglIdeen;
    kanalAktionen(a, "b", k => beglMenue(k));
    if (!beglMenue.geraete || Date.now() - (beglMenue.geholt || 0) > 4000) { beglMenue.geraete = beglMenue.geraete || []; beglMenue.geholt = Date.now(); fetch("/zyn/midigeraete").then(r => r.json()).then(j => { beglMenue.geraete = (j.geraete || []).map(g => g.name); if (menueArt === "begl") beglMenue(fokusK); }).catch(() => {}); }
    BEGL.ziele = BEGL.ziele || {};
    const ZIEL_L = () => ["alle", "zynthian"].concat(beglMenue.geraete || []).concat(["aus"]);
    const zielName = v => v === "alle" || !v ? W("alle Geräte", "all devices") : v === "zynthian" ? W("nur Zynthian", "Zynthian only") : v === "aus" ? W("aus", "off") : v;
    const zielZeile = r => '<button type="button" data-zm="bz:' + r + '"><span>· → ' + W("geht an: ", "goes to: ") + "<b>" + esc2(zielName(BEGL.ziele[r])) + "</b></span><small>" + W("◀ ▶ / SEL: anderes Ziel", "◀ ▶ / SEL: other target") + "</small></button>";
    ["pad", "bass", "glocken", "drone"].forEach(r => {
      const weiter = st => { const l = ZIEL_L(), i = Math.max(0, l.indexOf(BEGL.ziele[r] || "alle")); BEGL.ziele[r] = l[(i + st + l.length) % l.length]; beglMerken(); beglMenue("z" + r); };
      a["bz:" + r] = () => weiter(1); a["bz:" + r + ":stufe"] = weiter;
    });
    /* Test: der Streichfett (oder ein anderes Gerät) spielt die Flächen, alles andere bleibt im Zynthian */
    a["b:streichfett"] = () => {
      const g = beglMenue.geraete || [], sf = g.find(n => /streichfett|waldorf/i.test(n)) || g[0];
      if (!sf) { zeige("⚠ " + W("Kein externes MIDI-Gerät gefunden", "No external MIDI device found"), null, W("Streichfett per USB oder MIDI-Interface anstecken", "Connect Streichfett via USB or a MIDI interface")); return; }
      Object.assign(BEGL, { an: true, pad: true }); BEGL.ziele = { pad: sf, bass: "zynthian", glocken: "zynthian", drone: "zynthian" }; beglMerken();
      zeige("🎻 " + W("Flächen → ", "Pads → ") + sf, null, W("Streichfett auf MIDI-Kanal " + (KAN.pad + 1) + " stellen · Testakkord kommt", "Set Streichfett to MIDI channel " + (KAN.pad + 1) + " · test chord coming"));
      setTimeout(() => a["b:test"](), 600); beglMenue("streichfett");
    };
    const h = "<h3>🎹 " + W("Synth-Begleitung", "Synth accompaniment") + '</h3><div class="reihe zyn-opt">' +
      z("an", "🎹 " + W("Begleitung", "Accompaniment"), an(BEGL.an), W("Die Bühne spielt ihre Akkorde als MIDI mit – in eurer Tonart, im Takt", "The stage plays its chords as MIDI – in key, in time")) +
      '<button type="button" data-zm="b:streichfett">🎻 ' + W("Test: Streichfett spielt die Flächen", "Test: Streichfett plays the pads") + "<small>" + W("Akkorde gehen nur an den Streichfett (Kanal " + (KAN.pad + 1) + "), der Rest an den Zynthian", "chords only to the Streichfett (ch. " + (KAN.pad + 1) + "), the rest to Zynthian") + "</small></button>" +
      z("pad", "· " + W("Fläche (Kanal ", "Pad (channel ") + (KAN.pad + 1) + ")", an(BEGL.pad), W("gehaltene Akkorde", "held chords")) + (BEGL.pad ? zielZeile("pad") : "") +
      z("bass", "· " + W("Bass (Kanal ", "Bass (channel ") + (KAN.bass + 1) + ")", an(BEGL.bass), W("Grundton eine Oktave tiefer", "root an octave down")) + (BEGL.bass ? zielZeile("bass") : "") +
      z("glocken", "· " + W("Glocken/Arpeggio (Kanal ", "Bells/arpeggio (channel ") + (KAN.glocken + 1) + ")", an(BEGL.glocken), W("Akkordtöne auf den Schlägen – je mehr los ist, desto mehr", "chord tones on beats – busier when busy")) + (BEGL.glocken ? zielZeile("glocken") : "") +
      z("drone", "· " + W("Bordun (Kanal ", "Drone (channel ") + (KAN.drone + 1) + ")", an(BEGL.drone), W("Grundton + Quinte der Handpan-Tonart", "root + fifth of the handpan key")) + (BEGL.drone ? zielZeile("drone") : "") +
      '<div class="zyn-ueber">🎹 ' + W("MIDI-Kanäle der Begleitung", "Accompaniment MIDI channels") + "</div>" + kanalZeilen("b", ["kanalFlaeche", "kanalBass", "kanalGlocken", "kanalBordun"], true) +
      z("gm", "🎼 " + W("Klänge je Stimmung wechseln", "Switch sounds per mood"), an(BEGL.gm), W("sendet General-MIDI-Programme (FluidSynth mit GM-Soundfont)", "sends General MIDI programs (FluidSynth GM soundfont)")) +
      '<button type="button" data-zm="b:ideen">🎻 ' + W("Ensembles & Klangideen", "Ensembles & sound ideas") + "<small>" + W("welche Synths zu welcher Stimmung passen", "which synths fit which mood") + "</small></button>" +
      '<button type="button" data-zm="b:test">🔔 ' + W("Testakkord senden", "Send test chord") + '</button><button type="button" data-zm="b:aus">🔇 ' + W("Alle Noten aus", "All notes off") + "</button>" +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
      '<p class="hinweis">' + W("Kanäle frei wählbar: MENU → 🎚 Optionen → 🎹 MIDI-Kanäle. Im Zynthian: „Zusammen mit Zynthian“ starten, Ketten auf diesen MIDI-Kanälen anlegen, „Barden Beats“ als MIDI-Eingang aktivieren. Externe Synths am USB bekommen die Noten automatisch.", "In Zynthian: start “Together with Zynthian”, create chains on MIDI ch. 1–4, enable “the stage Begleitung” as MIDI input. USB synths get the notes automatically.") + "</p>";
    const m = menue(h, a); menueArt = "begl"; if (fokusK) { const b = m.querySelector('[data-zm="b:' + fokusK + '"]') || m.querySelector('[data-zm="b:k:' + fokusK + '"]') || (fokusK[0] === "z" && m.querySelector('[data-zm="bz:' + fokusK.slice(1) + '"]')); if (b) fokusSetzen(b); }
  }
  function beglIdeen() {
    const zeile = E => "<div style=\"grid-column:1/-1\"><b style=\"min-width:0\">" + E.name + "</b></div>" +
      [["pad", "1 " + W("Fläche", "Pad")], ["bass", "2 Bass"], ["glocken", "3 " + W("Glocken", "Bells")], ["drone", "4 " + W("Bordun", "Drone")]].map(([r, t]) => "<div><b>" + t + "</b><span>" + E[r][1] + " (GM " + (E[r][0] + 1) + ")</span></div>").join("") +
      "<div style=\"grid-column:1/-1;color:#a89f8f\">" + E.ideen + "</div>";
    menue("<h3>🎻 " + W("Ensembles", "Ensembles") + '</h3><div class="zyn-hilfe">' + Object.values(ENSEMBLES).map(zeile).join("") + '</div><div class="reihe drei"><button type="button" data-zm="zu">✕ ' + W("Schließen", "Close") + "</button></div>", { zu: () => beglMenue() });
    menueArt = "hilfe";
  }

  /* ===================== Audio: Ausgänge, Pegel der Soundkarte, Eingänge ===================== */
  const audioPost = d => fetch("/zyn/audio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(r => r.json()).catch(() => ({ ok: false, fehler: W("Brücke nicht erreichbar", "bridge unreachable") }));
  function audioMenue(fokusId, daten) {
    const weiter = r => {
      if (!r || !r.ok) { zeige("⚠ " + ((r && r.fehler) || W("Audio-Info fehlt", "no audio info"))); return; }
      const a = { zu: menueZu }, paare = new Set(r.paare || ["1,2"]);
      let h = '<p class="hinweis" style="font-size:13px">' + W("Soundkarte: ", "Sound card: ") + esc2(r.karte || "?") + " · " + (r.ausgaenge || 0) + W(" Ausgangskanäle", " output channels") + '</p><div class="reihe zyn-opt">';
      for (let i = 1; i + 1 <= (r.ausgaenge || 2); i += 2) {
        const p = i + "," + (i + 1), an = paare.has(p);
        h += '<button type="button" data-zm="o:' + p + '"><span>' + (an ? "✅ " : "⬜ ") + W("Ausgang ", "Output ") + i + "/" + (i + 1) + "</span><small>" + (i === 1 ? W("Hauptausgang (bei manchen Karten auch der Kopfhörer)", "main output (on some cards also headphones)") : W("weiteres Ausgangspaar", "further output pair")) + "</small></button>";
        a["o:" + p] = () => { if (an && paare.size === 1) { zeige(W("Mindestens ein Ausgang bleibt an", "At least one output stays on")); return; } if (an) paare.delete(p); else paare.add(p); audioPost({ aktion: "ausgaenge", paare: [...paare] }).then(x => audioMenue("o:" + p, x)); };
      }
      h += '<button type="button" data-zm="mono"><span>' + (r.mono ? "✅ " : "⬜ ") + W("Mono: beide Buchsen gleich", "Mono: both jacks the same") + "</span><small>" + (r.mono ? W("an – eine Box an 1 oder 2 bekommt alles", "on – one box on 1 or 2 gets everything") : W("aus = Stereo: 1 links, 2 rechts", "off = stereo: 1 left, 2 right")) + W(" · Bild lädt kurz neu", " · screen reloads briefly") + "</small></button>";
      a.mono = () => { zeige("⏳ " + W("Ton wird umgestellt – die Bühne lädt kurz neu …", "Switching sound – the stage reloads …")); audioPost({ aktion: "mono", an: !r.mono }).then(x => audioMenue("mono", x)); };
      const P = window.ImresPult, bst = P && P.boost ? P.boost() : null;
      if (bst != null) {
        h += '<button type="button" data-zm="boost"><span>📢 ' + W("Ausgangs-Boost: ", "Output boost: ") + "<b>+" + bst + " dB</b></span><small>" + W("◀ ▶ lauter/leiser · ein Limiter schützt vor Übersteuern", "◀ ▶ louder/softer · a limiter prevents clipping") + "</small></button>";
        a["boost:stufe"] = st => { P.boost(P.boost() + st * 2); audioMenue("boost", r); };
      }
      (r.regler || []).forEach((g, i) => {
        const teile = []; if (g.p != null) teile.push("🔊 " + g.p + " %"); if (g.c != null) teile.push("🎤 " + g.c + " %"); if (g.an != null) teile.push(g.an ? W("an", "on") : W("🔇 stumm", "🔇 muted")); if (g.aufnahme != null) teile.push(g.aufnahme ? W("Aufnahme an", "capture on") : W("Aufnahme aus", "capture off"));
        h += '<button type="button" data-zm="r:' + i + '"><span>🎚 ' + esc2(g.name) + ": <b>" + teile.join(" · ") + "</b></span><small>" + (g.p != null || g.c != null ? W("◀ ▶ leiser/lauter", "◀ ▶ down/up") : "") + (g.an != null || g.aufnahme != null ? W(" · SEL: an/aus", " · SEL: on/off") : "") + "</small></button>";
        a["r:" + i] = () => { if (g.an != null || g.aufnahme != null) audioPost({ aktion: "regler", name: g.name, art: g.an == null ? "c" : "p", schalten: true }).then(x => audioMenue("r:" + i, x)); };
        a["r:" + i + ":stufe"] = s => { const art = g.p != null ? "p" : "c", v = Math.max(0, Math.min(100, (art === "p" ? g.p : g.c) + s * 5)); if (art === "p") g.p = v; else g.c = v; audioPost({ aktion: "regler", name: g.name, art, wert: v }).then(x => audioMenue("r:" + i, x)); };
      });
      [["l", -1, W("links (1)", "left (1)")], ["r", 1, W("rechts (2)", "right (2)")]].forEach(([id, pan, nm]) => {
        h += '<button type="button" data-zm="t:' + id + '"><span>🔊 ' + W("Testton ", "Test tone ") + nm + "</span><small>" + W("2 s Piepton nur auf dieser Seite", "2 s beep on this side only") + "</small></button>";
        a["t:" + id] = () => testton(pan);
      });
      h += '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
        '<p class="hinweis">' + W("Kommt aus den großen Buchsen nichts: hier den Pegel der Soundkarte prüfen (z. B. „Digital“, „Line“, „Master“) und Stummschaltung lösen.", "Nothing from the line outs? Check the card levels here and unmute.") + "</p>";
      const m = menue("<h3>🎚 " + W("Audio: Ausgänge & Pegel", "Audio: outputs & levels") + "</h3>" + h, a); menueArt = "audio"; audioAktionen = a;
      if (fokusId) { const b = m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b); }
    };
    if (daten) weiter(daten); else { menue('<h3>🎚 Audio</h3><p class="hinweis">⏳ ' + W("Lese die Soundkarte …", "Reading the sound card …") + "</p>", { zu: menueZu }); audioPost({ aktion: "info" }).then(weiter); }
  }
  let audioAktionen = null;
  function testton(pan) {
    try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
      o.frequency.value = pan < 0 ? 440 : 660; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.7, c.currentTime + .05); g.gain.setValueAtTime(.7, c.currentTime + 1.9); g.gain.linearRampToValueAtTime(0, c.currentTime + 2);
      p.pan.value = pan; o.connect(g); g.connect(p); p.connect(c.destination); o.start(); o.stop(c.currentTime + 2.05); setTimeout(() => c.close(), 2600);
      zeige("🔊 " + W("Testton ", "Test tone ") + (pan < 0 ? W("links", "left") : W("rechts", "right"))); } catch (e) { zeige("⚠ " + e.message); }
  }
  /* @@TONHOEHE-ANFANG – Tonhöhe eines Instruments (YIN, mit Feinabgleich zwischen den Abtastwerten).
     Gibt { hz, klar } zurück (klar: 0 … 1, wie eindeutig der Ton ist) oder null, wenn nichts Tonhaftes da ist. */
  /* schnelle Fourier-Transformation (in place, Länge = Zweierpotenz); inv = true rechnet zurück (ohne 1/N) */
  function fft(re, im, inv) {
    const N = re.length;
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
      for (let i = 0; i < N; i += len) { let cr = 1, ci = 0;
        for (let j = 0; j < h; j++) { const a = i + j, b = a + h, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  function tonhoehe(buf, sr, minHz, maxHz) {
    minHz = minHz || 40; maxHz = maxHz || 1600;
    const n = buf.length, tauMax = Math.min(Math.floor(sr / minHz), Math.floor(n / 2) - 2), tauMin = Math.max(2, Math.floor(sr / maxHz));
    if (tauMax <= tauMin) return null;
    let rms = 0; for (let i = 0; i < n; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / n); if (rms < 1e-4) return null;
    const W = n - tauMax - 1, d = new Float64Array(tauMax + 2);
    /* Differenzfunktion über ein festes Fenster: d(τ) = Σx² + Σx(+τ)² − 2·Σx·x(+τ); die Kreuzkorrelation schnell per FFT */
    let N = 1; while (N < n + W) N <<= 1;
    const re1 = new Float64Array(N), im1 = new Float64Array(N), re2 = new Float64Array(N), im2 = new Float64Array(N);
    for (let i = 0; i < W; i++) re1[i] = buf[i]; for (let i = 0; i < n; i++) re2[i] = buf[i];
    fft(re1, im1, false); fft(re2, im2, false);
    for (let i = 0; i < N; i++) { const a = re1[i], b = -im1[i], c = re2[i], e = im2[i]; re1[i] = a * c - b * e; im1[i] = a * e + b * c; }
    fft(re1, im1, true);
    const quad = new Float64Array(n + 1); for (let i = 0; i < n; i++) quad[i + 1] = quad[i] + buf[i] * buf[i];
    const e0 = quad[W];
    for (let tau = 1; tau <= tauMax + 1; tau++) d[tau] = Math.max(0, e0 + (quad[tau + W] - quad[tau]) - 2 * re1[tau] / N);
    /* kumulativ normiert */
    const dn = new Float32Array(tauMax + 2); dn[0] = 1; let sum = 0;
    for (let tau = 1; tau <= tauMax + 1; tau++) { sum += d[tau]; dn[tau] = sum > 0 ? d[tau] * tau / sum : 1; }
    /* erstes Tal unter der Schwelle; sonst das tiefste */
    let tau = -1; let gmin = 1; for (let t = tauMin; t <= tauMax; t++) if (dn[t] < gmin) gmin = t > 0 ? dn[t] : gmin;
    /* Schwelle: fest .12 – klingen mehrere Töne, liegt das gemeinsame (zu tiefe) Tal ganz unten; dann zählt schon ein deutliches früheres Tal */
    const SCHWELLE = Math.max(.12, Math.min(.3, gmin + .2));
    /* erstes Tal unter der Schwelle: dort das tiefste Minimum, solange die Kurve unter der Schwelle bleibt (kleine Rausch-Dellen überspringen) */
    for (let t = tauMin; t <= tauMax; t++) { if (dn[t] < SCHWELLE) { let m = t; while (t + 1 <= tauMax && dn[t + 1] < SCHWELLE) { t++; if (dn[t] < dn[m]) m = t; } tau = m; break; } }
    if (tau < 0) { let best = tauMin; for (let t = tauMin; t <= tauMax; t++) if (dn[t] < dn[best]) best = t; if (dn[best] > .35) return null; tau = best; }
    /* Feinabgleich 1: Parabel durch die drei Werte um das Tal */
    let t = tau; if (tau > 1 && tau < tauMax + 1) { const a = dn[tau - 1], b = dn[tau], c = dn[tau + 1], nn = a + c - 2 * b; if (nn > 0) t = tau + (a - c) / (2 * nn); }
    /* Feinabgleich 2: über mehrere Schwingungen hinweg vergleichen (normierte Korrelation – unempfindlich gegen
       Ausklingen und Rauschen); der Fehler teilt sich durch die Zahl der Schwingungen */
    const k = Math.max(1, Math.min(12, Math.floor((n * .5) / t))), W2 = n - Math.ceil(k * t) - Math.ceil(t * .07) - Math.ceil(k * Math.max(.6, t * .025)) - 6;
    if (W2 > 64) {
      const ncc = L => { let s = 0, e1 = 0, e2 = 0; for (let i = 0; i < W2; i++) { const a = buf[i], b = buf[i + L]; s += a * b; e1 += a * a; e2 += b * b; } return e1 > 0 && e2 > 0 ? s / Math.sqrt(e1 * e2) : 0; };
      const mitte = Math.round(k * t), weite = Math.ceil(k * Math.max(.6, t * .025)) + 1; let best = mitte, bw = -2; const werte = {};
      for (let L = Math.max(2, mitte - weite); L <= mitte + weite && L + W2 < n; L++) { const w = werte[L] = ncc(L); if (w > bw) { bw = w; best = L; } }
      if (best > mitte - weite && best < mitte + weite) {
        /* Ausgleichsparabel über eine breitere Umgebung des Gipfels – mittelt das Rauschen heraus */
        const wert = L => (werte[L] != null ? werte[L] : (werte[L] = ncc(L)));
        let m = 2; const mMax = Math.max(2, Math.round(t * .06));
        while (m < mMax && best - m - 1 >= 2 && best + m + 1 + W2 < n && wert(best - m - 1) > bw - .08 && wert(best + m + 1) > bw - .08) m++;
        let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, y0 = 0, y1 = 0, y2 = 0;
        for (let L = best - m; L <= best + m; L++) { if (L < 2 || L + W2 >= n) continue; const y = werte[L] != null ? werte[L] : ncc(L), x = L - best;
          s0++; s1 += x; s2 += x * x; s3 += x * x * x; s4 += x * x * x * x; y0 += y; y1 += x * y; y2 += x * x * y; }
        /* Normalgleichungen lösen (Cramer) */
        const det = s4 * (s2 * s0 - s1 * s1) - s3 * (s3 * s0 - s1 * s2) + s2 * (s3 * s1 - s2 * s2);
        if (Math.abs(det) > 1e-12) {
          const A = (y2 * (s2 * s0 - s1 * s1) - s3 * (y1 * s0 - s1 * y0) + s2 * (y1 * s1 - s2 * y0)) / det;
          const B = (s4 * (y1 * s0 - y0 * s1) - y2 * (s3 * s0 - s1 * s2) + s2 * (s3 * y0 - y1 * s2)) / det;
          if (A < 0) { const Lf = best - B / (2 * A); if (Math.abs(Lf / k - t) < Math.max(1, t * .026)) t = Lf / k; }
        }
      }
    }
    return { hz: sr / t, klar: Math.max(0, Math.min(1, 1 - dn[tau])) };
  }
  /* @@TONHOEHE-ENDE */

  /* 🎯 Stimmgerät für Eingang 1/2 */
  let stimmT = 0;
  function stimmgeraet(nr) {
    const P = window.ImresPult; if (!P || !P.kanalAnalyse) { zeige(W("Stimmgerät gibt es im Bühnen-Pult", "Tuner is in the stage console")); return; }
    const an = [0, 1].filter(i => (P.kanal(i) || {}).an);
    if (!an.length) { zeige("🎯 " + W("Erst einen Eingang einschalten", "Switch an input on first"), null, W("MENU → Eingänge", "MENU → inputs")); eingangMenue(); return; }
    let i = nr != null && an.includes(nr) ? nr : an[0];
    const verlauf = [], buf = new Float32Array(4096);
    const a = { zu: () => { clearInterval(stimmT); menueZu(); }, wechsel: () => { if (an.length > 1) { i = an[(an.indexOf(i) + 1) % an.length]; verlauf.length = 0; zeichnen(); } } };
    const zeichnen = () => menue('<h3>🎯 ' + W("Stimmgerät", "Tuner") + '</h3><div class="zst"><div class="zst-note">–</div><div class="zst-skala"><i></i><b></b></div><div class="zst-info">' + W("Einen Ton anspielen und klingen lassen …", "Play one note and let it ring …") + "</div></div>" +
      '<div class="reihe zyn-opt">' + (an.length > 1 ? '<button type="button" data-zm="wechsel"><span>🎤 ' + W("Eingang ", "Input ") + (i + 1) + "</span><small>" + W("antippen: anderer Eingang", "tap: other input") + "</small></button>" : "") +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
    zeichnen(); menueArt = "stimm";
    clearInterval(stimmT); stimmT = setInterval(() => {
      if (!$(".zyn-menue .zst")) { clearInterval(stimmT); return; }
      const ana = P.kanalAnalyse(i, 4096); if (!ana) return; ana.getFloatTimeDomainData(buf);
      let q = 0; for (let x = 0; x < buf.length; x++) q += buf[x] * buf[x]; const db = 10 * Math.log10(q / buf.length + 1e-12);
      const r = db > -55 ? tonhoehe(buf, P.abtastrate(), 40, 1600) : null;
      const noteEl = $(".zyn-menue .zst-note"), info = $(".zyn-menue .zst-info"), zeiger = $(".zyn-menue .zst-skala b"); if (!noteEl) return;
      if (!r || r.klar < .8) { if (verlauf.length && performance.now() - verlauf[verlauf.length - 1].t > 1500) verlauf.length = 0; if (!verlauf.length) { info.textContent = db > -55 ? W("kein klarer Ton – einen Ton einzeln anspielen", "no clear pitch – play a single note") : W("zu leise – lauter spielen oder Gain höher", "too quiet – play louder or raise gain"); } return; }
      verlauf.push({ hz: r.hz, t: performance.now() }); while (verlauf.length > 5) verlauf.shift();
      /* gleitender Median: einzelne Ausreißer springen nicht durch */
      const hz = verlauf.map(x => x.hz).sort((x, y) => x - y)[verlauf.length >> 1];
      const midi = 69 + 12 * Math.log2(hz / 440), nah = Math.round(midi), ct = Math.round((midi - nah) * 100), ton = ((nah % 12) + 12) % 12, okt = Math.floor(nah / 12) - 1;
      const inSkala = OPT.tonartAn && SKALEN[OPT.skala] && SKALEN[OPT.skala][2] ? SKALEN[OPT.skala][2].includes(((ton - OPT.grund) % 12 + 12) % 12) : null;
      noteEl.textContent = NOTEN[ton] + okt; noteEl.style.color = Math.abs(ct) <= 3 ? "#30ff70" : Math.abs(ct) <= 12 ? "#ffc830" : "#ff6a3a";
      zeiger.style.left = (50 + Math.max(-50, Math.min(50, ct))) + "%";
      info.textContent = (ct > 0 ? "+" : "") + ct + " ct · " + hz.toFixed(1) + " Hz" + (inSkala == null ? "" : inSkala ? " · ✓ " + W("in ", "in ") + tonartName() : " · ✗ " + W("nicht in ", "not in ") + tonartName());
    }, 110);
  }
  /* Eingänge 1 und 2 */
  const kanalHol = i => { const P = window.ImresPult; return P && P.kanal ? P.kanal(i) : null; };
  const kanalSetz = (i, w) => { const P = window.ImresPult; return Promise.resolve(P && P.kanal ? P.kanal(i, w) : null); };
  let pegelT = 0;
  function eingangMenue(fokusId) {
    const P = window.ImresPult; if (!P || !P.kanal) { zeige(W("Eingänge gibt es nur im Bühnen-Pult", "Inputs only in the stage console")); return; }
    if (!eingangMenue.karte) { eingangMenue.karte = []; audioPost({ aktion: "info" }).then(r => { if (r && r.ok) { eingangMenue.karte = (r.regler || []).filter(x => x.c != null); eingangMenue.geladen = true; if (menueArt === "eingang") eingangMenue(fokusId); } }); }
    const a = { zu: () => { clearInterval(pegelT); menueZu(); } };
    let h = '<div class="reihe zyn-opt">';
    [0, 1].forEach(i => {
      const k = kanalHol(i) || {};
      h += '<button type="button" data-zm="e:' + i + '"><span>' + (k.an ? "✅ " : "⬜ ") + W("Eingang ", "Input ") + (i + 1) + ' <i data-pegel="' + i + '" style="font-style:normal;font-family:monospace;color:#7fe08a"></i></span><small>' + (k.an ? W("an – Effekte: MIXER → Bank IN", "on – effects: MIXER → bank IN") + (i + 1) : W("aus – antippen zum Einschalten", "off – tap to switch on")) + (k.fehler ? " · ⚠ " + esc2(k.fehler) : "") + "</small></button>";
      a["e:" + i] = () => { kanalSetz(i, { an: !k.an }).then(x => { bankenNeu(); if (x && x.fehler) zeige("⚠ " + x.fehler); eingangMenue("e:" + i); }); };
      ["pegel", "laut", "duck"].forEach(f => {
        const nm = "IN" + (i + 1) + " " + (f === "pegel" ? W("Gain", "gain") : f === "duck" ? W("Musik weicht aus", "music ducks") : W("Lautstärke", "level"));
        const wv = k[f] != null ? k[f] : 0, dbT = f === "pegel" && wv > 0 ? " (" + (wv >= 100 ? "+" : "") + (20 * Math.log10(wv / 100)).toFixed(0) + " dB)" : "";
        h += '<button type="button" data-zm="e:' + i + ":" + f + '"><span>· ' + nm + ": <b>" + wv + " %" + dbT + "</b></span><small>" + W("◀ ▶ ändern", "◀ ▶ change") + (f === "pegel" ? W(" · bis +24 dB", " · up to +24 dB") : "") + "</small></button>";
        a["e:" + i + ":" + f + ":stufe"] = s => { const alt = ((kanalHol(i) || k)[f] || 0); const v = f === "pegel" ? (() => { let x = alt * Math.pow(10, s * 1.5 / 20); x = x >= 100 ? Math.round(x / 5) * 5 : Math.round(x); if (x === alt) x = alt + s; return Math.max(5, Math.min(1600, x)); })() : Math.max(0, Math.min(f === "duck" ? 80 : 100, alt + s * 5)); kanalSetz(i, { [f]: v }).then(() => eingangMenue("e:" + i + ":" + f)); };
      });
    });
    /* Eingangspegel der Soundkarte (vor Imres): übersteuert es schon dort, hilft der Gain in Imres nicht */
    (eingangMenue.karte || []).forEach((g, gi) => {
      h += '<button type="button" data-zm="kc:' + gi + '"><span>🎚 ' + W("Soundkarte ", "Sound card ") + esc2(g.name) + ": <b>" + g.c + " %</b></span><small>" + W("Eingangspegel vor der Bühne · ◀ ▶", "input level before the stage · ◀ ▶") + "</small></button>";
      a["kc:" + gi + ":stufe"] = st => { g.c = Math.max(0, Math.min(100, g.c + st * 5)); return audioPost({ aktion: "regler", name: g.name, art: "c", wert: g.c }).then(r => { if (r && r.ok) eingangMenue.karte = (r.regler || []).filter(x => x.c != null); eingangMenue("kc:" + gi); }); };
    });
    if (eingangMenue.karte && !eingangMenue.karte.length && eingangMenue.geladen) h += '<p class="hinweis" style="margin:4px 0">' + W("Die Soundkarte hat keinen eigenen Eingangsregler – übersteuert es an der Buchse, muss das Signal schon am Instrument, Tonabnehmer oder Vorverstärker leiser werden (oder über eine DI-Box mit Pad, z. B. −20 dB).", "The sound card has no input level control – lower the signal at the instrument, pickup or preamp (or use a DI box pad).") + "</p>";
    h += '<button type="button" data-zm="mit"><span>' + (MS.an ? "✅ " : "⬜ ") + "🎻 " + W("Mitspieler", "Ensemble follows") + (MS.an ? " – " + W("folgt Eingang ", "follows input ") + (MS.quelle + 1) : "") + "</span><small>" + W("Bühneninstrumente spielen deine Töne mit · Regler: MIXER → Bank MIT (Ensemble wie beim Streichfett)", "stage instruments play your notes · knobs: MIXER → bank MIT") + "</small></button>";
    a.mit = () => { if (!MS.an) { const an = [0, 1].filter(x => (kanalHol(x) || {}).an); if (!an.length) { zeige(W("Erst einen Eingang einschalten", "Switch an input on first")); return; } if (!an.includes(MS.quelle)) MS.quelle = an[0]; } msSchalten(); eingangMenue("mit"); };
    if (MS.an) { const anE = [0, 1].filter(x => (kanalHol(x) || {}).an);
      h += '<button type="button" data-zm="mitq"><span>· ' + W("hört auf Eingang ", "listens to input ") + (MS.quelle + 1) + "</span><small>" + W("antippen: anderer Eingang", "tap: other input") + "</small></button>";
      a.mitq = () => { if (anE.length > 1) { MS.quelle = anE[(anE.indexOf(MS.quelle) + 1) % anE.length]; msMerken(); } eingangMenue("mitq"); };
      h += '<button type="button" data-zm="mitmidi"><span>· ' + W("auch als MIDI an den Zynthian: ", "also as MIDI to Zynthian: ") + "<b>" + (MS.midi ? W("an, Kanal ", "on, channel ") + (MS.kanal + 1) : W("aus", "off")) + "</b></span><small>" + W("SEL: an/aus · ◀ ▶ Kanal", "SEL: on/off · ◀ ▶ channel") + "</small></button>";
      a.mitmidi = () => { MS.midi = !MS.midi; msMerken(); eingangMenue("mitmidi"); };
      a["mitmidi:stufe"] = st => { MS.kanal = (MS.kanal + st + 16) % 16; msMerken(); eingangMenue("mitmidi"); }; }
    h += '<button type="button" data-zm="neo"><span>' + (NEO.an ? "✅ " : "⬜ ") + "🪘 " + W("Handpan führt die Band (MIDI)", "Handpan leads the band (MIDI)") + "</span><small>" + W("Neotone & Co.: Tonart, Energie und Antworten folgen deinem Spiel", "Neotone etc.: key, energy and answers follow your playing") + "</small></button>";
    a.neo = () => neoMenue();
    h += '<button type="button" data-zm="trocken"><span>🧽 ' + W("Effekte der Eingänge aus", "Inputs: effects off") + "</span><small>" + W("Hall, Echo, Filter, Drive auf 0 – trockener Klang", "reverb, echo, filter, drive to 0 – dry sound") + "</small></button>";
    a.trocken = () => { [0, 1].forEach(x => kanalSetz(x, { hall: 0, echo: 0, filter: 0, drive: 0 })); if (MS.an && window.ImresPult.mitspieler) window.ImresPult.mitspieler({ hall: 0 }); zeige("🧽 " + W("Eingänge trocken", "Inputs dry"), null, W("Hall, Echo, Filter, Drive aus" + (MS.an ? " · Mitspieler ohne Hall" : ""), "effects off")); eingangMenue("trocken"); };
    h += '<button type="button" data-zm="stimm"><span>🎯 ' + W("Stimmgerät", "Tuner") + "</span><small>" + W("Ton, Abweichung in Cent, passt er zur Tonart?", "note, cents, fits the key?") + "</small></button>";
    h += '<button type="button" data-zm="tonart"><span>🎼 ' + W("Tonart aus dem Instrument erkennen", "Detect key from the instrument") + "</span><small>" + W("8 s quer über die Töne spielen – die Bühne spielt danach in dieser Tonart", "play across the notes for 8 s – the stage follows that key") + "</small></button>";
    a.stimm = () => { clearInterval(pegelT); stimmgeraet(); }; a.tonart = () => { clearInterval(pegelT); menueZu(); tonartErkennen(); };
    h += '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
      '<p class="hinweis ein-tipp" style="display:none;color:#ffb070">' + W("⚠ Das Signal ist schon an der Buchse zu laut – der Gain der Bühne kann das nicht mehr retten. Den Eingangspegel der Soundkarte (oben, 🎚) deutlich senken oder am Instrument/Tonabnehmer leiser stellen.", "⚠ Clipping at the jack – lower the sound card input level above or the instrument output.") + "</p>" +
      '<p class="hinweis">' + W("Instrument an Eingang 1 oder 2 anstecken. Der Ton läuft durch die Bühne (mit eigenen Effekten) – dadurch etwas Verzögerung; zum Hören über die Anlage gedacht, nicht über Kopfhörer am Instrument.", "Plug into input 1 or 2. The sound runs through the stage (own effects) – a little latency; meant for the PA, not for monitoring at the instrument.") + "</p>";
    const m = menue("<h3>🎤 " + W("Eingänge – Handpan, Didgeridoo …", "Inputs – handpan, didgeridoo …") + "</h3>" + h, a); menueArt = "eingang"; audioAktionen = a;
    if (fokusId) { const b = m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b); }
    clearInterval(pegelT); pegelT = setInterval(() => {
      if (!$(".zyn-menue") || menueArt !== "eingang") { clearInterval(pegelT); return; }
      [0, 1].forEach(i => { const el = $('[data-pegel="' + i + '"]'); if (!el) return; const v = P.kanalPegel ? P.kanalPegel(i) : 0, n = Math.round(Math.min(1, v) * 12), roh = P.kanalRoh ? P.kanalRoh(i) : null;
        el.textContent = (kanalHol(i) || {}).an ? "▕" + "█".repeat(n) + "·".repeat(12 - n) + "▏" + (roh && roh.clip ? W(" ⚠ übersteuert schon an der Buchse!", " ⚠ clipping at the jack!") : v > .95 ? " ⚠" : "") : "";
        el.style.color = (roh && roh.clip) || v > .95 ? "#ff4a3a" : v > .6 ? "#ffc830" : "#7fe08a";
        const tip = $(".zyn-menue .ein-tipp"); if (tip && roh && roh.clip) tip.style.display = "block"; });
    }, 150);
  }
  /* Reglerbänke für die Eingänge */
  const KANAL_FELDER = [["laut", W("🔊 Lautstärke", "🔊 Level"), 0, 100, 2, 80], ["pegel", W("🎤 Gain", "🎤 Gain"), 0, 1600, 20, 100], ["filter", W("🎛 Filter", "🎛 Filter"), -100, 100, 4, 0], ["echo", W("🔁 Delay", "🔁 Delay"), 0, 100, 4, 0],
    ["rueck", W("↻ Rückkopplung", "↻ Feedback"), 0, 90, 5, 35], ["hall", W("🏛 Hall", "🏛 Reverb"), 0, 100, 4, 0], ["drive", W("🔥 Drive", "🔥 Drive"), 0, 100, 4, 0], ["pan", W("↔ Panorama", "↔ Pan"), -100, 100, 5, 0], ["duck", W("⤵ Musik weicht aus", "⤵ Music ducks"), 0, 80, 5, 0]];
  [0, 1].forEach(i => KANAL_FELDER.forEach(([f, nm, lo, hi, st, neutral]) => {
    ZP_PARAM["in" + (i + 1) + "_" + f] = { name: "IN" + (i + 1) + " " + nm, lo, hi, schritt: st, neutral, druck: "null", lies: () => (kanalHol(i) || {})[f] || 0, setz: v => { kanalSetz(i, { [f]: v }); },
      text: f === "laut" || f === "pegel" ? (v => (kanalHol(i) || {}).an ? v + " %" + (f === "pegel" ? " (" + (v > 0 ? (20 * Math.log10(v / 100) >= 0 ? "+" : "") + (20 * Math.log10(v / 100)).toFixed(0) + " dB" : "−∞") + ")" : "") : W("aus (MENU)", "off (MENU)")) : f === "filter" ? (v => v === 0 ? W("offen", "open") : v < 0 ? W("Tiefpass ", "Low-pass ") + (-v) + " %" : W("Hochpass ", "High-pass ") + v + " %") : f === "pan" ? (v => v === 0 ? W("Mitte", "centre") : v < 0 ? W("links ", "left ") + (-v) : W("rechts ", "right ") + v) : null };
  }));
  /* Lautstärke-Regler der Soundkarte (dieselben wie im Zynthian unter Admin → Audio-Pegel) als Drehregler */
  const KARTE = { regler: [], geladen: 0 };
  function karteLaden(neu) { if (!neu && Date.now() - KARTE.geladen < 20000) return; KARTE.geladen = Date.now(); audioPost({ aktion: "info" }).then(r => { if (r && r.ok) { KARTE.regler = r.regler || []; zpReglerAnzeige(); } }); }
  const KH = /head|hp|kopf|phone/i;
  const karteRegler = kh => { const l = KARTE.regler.filter(g => g.p != null); return kh ? l.find(g => KH.test(g.name)) : (l.find(g => !KH.test(g.name) && /master|digital|dac|pcm|line|out|main/i.test(g.name)) || l.find(g => !KH.test(g.name)) || l[0]); };
  [["karte_haupt", false, W("🔈 Gesamt", "🔈 Master")], ["karte_kh", true, W("🎧 Kopfhörer", "🎧 Headphones")]].forEach(([id, kh, nm]) => {
    let t = 0, wart = null;
    ZP_PARAM[id] = { name: nm, lo: 0, hi: 100, schritt: 2, neutral: 70, druck: "", lies: () => { karteLaden(); const g = karteRegler(kh); return wart != null ? wart : g ? g.p : 0; },
      setz: v => { const g = karteRegler(kh); if (!g) { zeige(nm, null, W("Regler nicht gefunden – MENU → Audio", "control not found – MENU → audio")); return; } wart = v; g.p = v;
        if (!t) t = setTimeout(() => { t = 0; const x = wart; audioPost({ aktion: "regler", name: g.name, art: "p", wert: x }).then(() => { if (wart === x) wart = null; }); }, 120); },
      text: v => { const g = karteRegler(kh); return g ? v + " % · " + g.name : W("– (keiner)", "– (none)"); } };
  });
  ZP_PARAM.boost = { name: W("📢 Boost", "📢 Boost"), lo: 0, hi: 12, schritt: 1, neutral: 0, druck: "null", lies: () => { const P = window.ImresPult; return P && P.boost ? P.boost() : 0; }, setz: v => { const P = window.ImresPult; if (P && P.boost) P.boost(v); }, text: v => "+" + v + " dB" };

  /* 🎻 Mitspieler: Töne des angesteckten Instruments erkennen und von Bühneninstrumenten (und auf Wunsch per MIDI) mitspielen lassen */
  const MS = Object.assign({ an: false, quelle: 0, midi: false, kanal: 0 }, (() => { try { return JSON.parse(lies("imres-zp-mit", "{}")) || {}; } catch (_) { return {}; } })());
  /* Mitspieler und Eingänge: wie beim letzten Mal (Eingänge standardmäßig an) – nach dem Laden der Bühne wieder öffnen */
  (function eingaengeWieder(n) {
    const P = window.ImresPult; if (SEITE !== "buehne") return;
    if (!P || !P.kanal || !P.listen) { if (n < 60) setTimeout(() => eingaengeWieder(n + 1), 500); return; }
    const an = [0, 1].filter(i => (P.kanal(i) || {}).an); if (!an.length) { if (MS.an) { MS.an = false; msMerken(); } return; }
    Promise.all(an.map(i => P.kanal(i, { an: true }))).then(() => { bankenNeu(); if (MS.an) { MS.an = false; msSchalten(true); } });
  })(0);
  const msMerken = () => schreib("imres-zp-mit", JSON.stringify(MS));
  let msT = 0, msLetzt = 0, msWartet = false; const msZustand = {};
  const msPuf = new Float32Array(2048), msTon = new Float32Array(8192);
  function msZiel(midi) {
    /* in die Tonart einrasten (falls eine gewählt ist) – ein schräger Ton wird zum nächsten passenden */
    const sk = OPT.tonartAn && SKALEN[OPT.skala] && SKALEN[OPT.skala][2]; let n = Math.round(midi);
    if (sk) { let best = n, bd = 99; for (let d = -2; d <= 2; d++) { const c = n + d; if (sk.includes(((c - OPT.grund) % 12 + 12) % 12) && Math.abs(c - midi) < bd) { bd = Math.abs(c - midi); best = c; } } n = best; }
    return n;
  }

  /* ---------- DIN-Buchse und MIDI-Thru: Stand von der Brücke (/zyn/din), damit man vor dem Auftritt in 2 s sieht, ob alles fließt ---------- */
  let DIN = null;
  const vorText = s => s == null ? "" : W(" vor ", " ") + (s < 60 ? Math.round(s) + " s" : Math.round(s / 60) + " min") + W("", " ago");
  function dinEinText() {
    const d = DIN; if (!d) return W("…frage nach", "…asking");
    const st = { direkt: W("direkt", "direct"), "über ALSA": W("über ALSA (ttymidi)", "via ALSA (ttymidi)"), "keine Buchse": W("keine DIN-Buchse gefunden", "no DIN port found"),
      belegt: W("belegt – ein anderes Programm hat sie", "busy – another program has it"), "geht nicht": W("geht nicht", "not working"), ruht: W("ruht (Bühne nicht vorne)", "idle"), aus: W("aus", "off") }[d.status] || d.status;
    const z = d.zuletzt ? W("zuletzt: ", "last: ") + d.zuletzt + vorText(d.vor) : d.clock_vor != null && d.clock_vor < 3 ? W("Clock kommt an", "clock arriving") : W("noch nichts angekommen", "nothing arrived yet");
    return st + (d.status === "direkt" ? " · " + z : "");
  }
  /* „Kanal 1 → 5“, „alle → 5“, „nur Kanal 1“ – leer, wenn alles unverändert durchgeht */
  function thruKanalText() {
    const e = +OPT.thruKanalEin || 0, a = +OPT.thruKanalAus || 0;
    if (!e && !a) return "";
    if (!a) return " · " + W("nur Kanal ", "channel ") + e + W("", " only");
    return " · " + (e ? W("Kanal ", "channel ") + e : W("alle Kanäle", "all channels")) + " → " + a;
  }
  function dinThruText() {
    const d = DIN;
    if (!OPT.midiThru) return W("aus", "off");
    if (!d) return W("an", "on") + thruKanalText();
    if (d.status !== "direkt") return W("an", "on") + thruKanalText() + W(" · wartet auf die DIN-Buchse", " · waiting for the DIN port");
    return W("an", "on") + thruKanalText() + " · " + (d.thru_vor != null ? W("zuletzt weitergeleitet", "last forwarded") + vorText(d.thru_vor) : W("noch nichts angekommen", "nothing arrived yet"));
  }
  /* zwei Menüzeilen; die Werte aktualisieren sich jede Sekunde, solange das Menü offen ist */
  function dinZeilen(vor) {
    return '<button type="button" data-zm="' + vor + ':din"><span>🎹 ' + W("DIN-Eingang", "DIN input") + ': <b data-din-ein>' + dinEinText() + "</b></span><small>" + W("Handpan/Keytar per DIN-Kabel in den Zynthian", "handpan/keytar via DIN cable") + "</small></button>" +
      '<button type="button" data-zm="' + vor + ':midiThru"><span>🔁 MIDI-Thru: <b data-din-thru>' + dinThruText() + "</b></span><small>" + W("DIN-Eingang → DIN-Ausgang (z. B. Streichfett), auch Noten von USB-Geräten · SEL schaltet", "DIN in → DIN out, also notes from USB devices · SEL toggles") + "</small></button>";
  }
  function dinHolen() {
    return fetch("/zyn/din", { cache: "no-store" }).then(r => r.json()).then(j => {
      DIN = j; $$("[data-din-ein]").forEach(b => { b.textContent = dinEinText(); }); $$("[data-din-thru]").forEach(b => { b.textContent = dinThruText(); });
    }).catch(() => {});
  }
  setInterval(() => { if (!document.hidden && document.querySelector("[data-din-ein]")) dinHolen(); }, 1000);

  /* ---------- 🎹 MIDI-Kanäle: alle Kanal-Einstellungen in einer Liste, jede frei 1–16 (bzw. alle / wie gekommen) ----------
     SEL oder Antippen = nächster Kanal, ◀ ▶ / Regler = vor und zurück. Gespeichert wird sofort (Optionen in der Brücke,
     Handpan- und Mitspieler-Kanal im Gerät). Reihenfolge = Anzeige. */
  const KANAL_EINST = {
    handpan: { titel: () => "🪘 " + W("Handpan-Kanal", "Handpan channel"), lo: 0, null: () => W("alle (außer Steuerung/Drums)", "all (except control/drums)"),
      unter: () => W("auf diesem Kanal hört „Handpan führt“ zu · im Handpan-Menü auch per Anschlagen lernen", "“Handpan leads” listens here"),
      hol: () => NEO.kanal || 0, setz: v => { NEO.lernen = false; NEO.kanal = v; neoMerken(); } },
    thruKanalEin: { titel: () => "🔁 MIDI-Thru: " + W("Kanal rein", "channel in"), lo: 0, null: () => W("alle", "all"),
      unter: () => W("nur dieser Kanal geht vom DIN-Eingang (und USB) zum DIN-Ausgang", "only this channel is forwarded to DIN out") },
    thruKanalAus: { titel: () => "🔁 MIDI-Thru: " + W("Kanal raus", "channel out"), lo: 0, null: () => W("wie gekommen", "as received"),
      unter: () => W("beim Weiterleiten auf diesen Kanal umschreiben – z. B. Handpan Kanal 1 → Streichfett Kanal 5", "rewrite to this channel, e.g. handpan 1 → Streichfett 5") },
    steuerKanal: { titel: () => "🎛 " + W("Steuer-Kanal", "Control channel"), lo: 0, null: () => W("alle", "all"),
      unter: () => W("für Noten 36–43 → F1–F4, CC 20–23 → Regler, CC 119", "for notes 36–43, CC 20–23 and CC 119") },
    kickKanal: { titel: () => "🥁 " + W("Kick-Kanal (Drum-Machine)", "Kick channel (drum machine)"), lo: 1, unter: () => W("für „Pumpen auf die Bassdrum“, Note ", "for kick ducking, note ") + OPT.kickNote },
    kanalFlaeche: { titel: () => "🎹 " + W("Begleitung: Fläche", "Accompaniment: pad"), lo: 1 },
    kanalBass: { titel: () => "🎹 " + W("Begleitung: Bass", "Accompaniment: bass"), lo: 1 },
    kanalGlocken: { titel: () => "🎹 " + W("Begleitung: Glocken/Arpeggio", "Accompaniment: bells"), lo: 1 },
    kanalBordun: { titel: () => "🎹 " + W("Begleitung: Bordun", "Accompaniment: drone"), lo: 1 },
    mitspieler: { titel: () => "🎻 " + W("Mitspieler als MIDI", "Double as MIDI"), lo: 1, unter: () => W("Kanal, auf dem der Mitspieler (Eingänge) Noten an den Zynthian schickt", "channel for the mic follower notes"),
      hol: () => (MS.kanal || 0) + 1, setz: v => { MS.kanal = v - 1; msMerken(); } }
  };
  const KANAL_REIHE = ["handpan", "thruKanalEin", "thruKanalAus", "steuerKanal", "kickKanal", "kanalFlaeche", "kanalBass", "kanalGlocken", "kanalBordun", "mitspieler"];
  const kanalHolen = id => { const e = KANAL_EINST[id]; return e.hol ? e.hol() : (+OPT[id] || 0); };
  function kanalStellen(id, st) {
    const e = KANAL_EINST[id], n = 17 - e.lo, v = e.lo + ((kanalHolen(id) - e.lo + st) % n + n) % n;
    if (e.setz) e.setz(v); else optSetzen({ [id]: v });
    if (/^kanal(Flaeche|Bass|Glocken|Bordun)$/.test(id) && typeof beglAus === "function" && BEGL.an) beglAus();   /* nichts hängen lassen */
  }
  function kanalWertText(id) { const e = KANAL_EINST[id], v = kanalHolen(id); return v ? W("Kanal ", "channel ") + v : e.null ? e.null() : "–"; }
  /* die Zeilen; ohne Überschrift, wenn ohneTitel */
  function kanalZeilen(vor, ids, ohneTitel) {
    return (ohneTitel ? "" : '<div class="zyn-ueber">🎹 ' + W("MIDI-Kanäle", "MIDI channels") + "</div>") + (ids || KANAL_REIHE).map(id => {
      const e = KANAL_EINST[id], u = e.unter ? e.unter() : "";
      return '<button type="button" data-zm="' + vor + ":k:" + id + '"><span>' + e.titel() + ": <b>" + kanalWertText(id) + "</b></span><small>" + (u ? u + " · " : "") + W("SEL: nächster · ◀ ▶ wählen", "SEL: next · ◀ ▶ choose") + "</small></button>";
    }).join("");
  }
  function kanalAktionen(a, vor, neuZeichnen) {
    KANAL_REIHE.forEach(id => {
      a[vor + ":k:" + id] = () => { kanalStellen(id, 1); neuZeichnen("k:" + id); };
      a[vor + ":k:" + id + ":stufe"] = st => { kanalStellen(id, st); neuZeichnen("k:" + id); };
    });
  }
  dinHolen();

  /* ===================== 🪘 Handpan führt die Band (MIDI, z. B. Neotone) =====================
     Die digitale Handpan schickt jeden Ton als MIDI – genauer als jedes Mikrofon. Daraus:
     • Tonart: Grundton und Skala folgen dem, was du spielst (gleitet weich hinüber)
     • Energie: fester/dichter anschlagen = mehr los in der Band, sanft = ruhiger
     • Mitspielen: Bühneninstrumente doppeln deine Töne (wie der Mitspieler, nur ohne Fehlgriffe)
     • Antworten: machst du eine Pause, antwortet ein Instrument mit einer Abwandlung deiner letzten Phrase */
  /* seit 1.8 von Anfang an an: einstecken, spielen, die Band folgt (Kanal „alle“ außer Steuer-/Kick-Kanal) */
  const NEO_STD = { an: true, kanal: 0, tonart: true, energie: true, mitspielen: false, antworten: true, lernen: false };
  let NEO = Object.assign({}, NEO_STD); try { Object.assign(NEO, JSON.parse(lies("imres-zp-neo", "{}")) || {}); } catch (_) {} NEO.lernen = false;
  const neoMerken = () => schreib("imres-zp-neo", JSON.stringify(NEO));
  /* einmalige Umstellung gespeicherter Einstellungen (Merker): bei der Vorführung war „Handpan führt“ aus */
  if (lies("imres-zp-neo-18", "") !== "1") { Object.assign(NEO, { an: true, kanal: 0, tonart: true, energie: true, mitspielen: false }); neoMerken(); schreib("imres-zp-neo-18", "1"); }
  let neoNoten = [], neoTonartKand = null, neoTonartZeit = 0, neoEnergieZeit = 0, neoPhrase = [], neoAntwortBis = 0, neoGeantwortet = true, neoLetzte = 0;
  function neoKanalPasst(e) {
    if (NEO.lernen) { NEO.kanal = e.kanal; NEO.lernen = false; neoMerken(); zeige("🪘 " + W("Handpan erkannt: MIDI-Kanal ", "Handpan found: MIDI channel ") + e.kanal); if (menueArt === "neo") neoMenue("kanal"); return true; }
    if (NEO.kanal) return e.kanal === NEO.kanal;
    /* „alle“: alles außer Steuer-Kanal und Drum-Machine */
    return !(OPT.steuerKanal && e.kanal === OPT.steuerKanal) && !(OPT.kickDucken && e.kanal === OPT.kickKanal);
  }
  function neoNote(e) {
    const jetzt = performance.now(), P = window.ImresPult, z = pz() || {};
    neoNoten.push({ t: jetzt, n: e.note, v: e.wert }); neoNoten = neoNoten.filter(x => jetzt - x.t < 30000);
    if (!neoGeantwortet && jetzt - neoLetzte > 4000) neoPhrase = [];
    neoPhrase.push({ t: jetzt, n: e.note, v: e.wert }); if (neoPhrase.length > 8) neoPhrase.shift();
    neoLetzte = jetzt; neoGeantwortet = false;
    if (NEO.mitspielen && P && P.mitspielen && SEITE === "buehne") { try { P.mitspielen(msZiel(e.note), Math.max(.3, e.wert / 127)); } catch (_) {} }
    if (NEO.tonart && neoNoten.length >= 10 && jetzt - neoTonartZeit > 2500) { neoTonartZeit = jetzt; neoTonartPruefen(); }
  }
  /* Tonart aus den letzten Tönen: gleiche Bewertung wie „Tonart hören“, aber aus exakten MIDI-Tönen */
  function neoTonartPruefen() {
    const jetzt = performance.now(), chroma = new Array(12).fill(0), bass = new Array(12).fill(0);
    neoNoten.slice(-32).forEach(x => { const w = (.4 + x.v / 127) * Math.exp(-(jetzt - x.t) / 20000); chroma[x.n % 12] += w; });
    const tief = Math.min(...neoNoten.slice(-32).map(x => x.n)); neoNoten.slice(-32).forEach(x => { if (x.n <= tief + 4) bass[x.n % 12] += 1; });
    const summe = chroma.reduce((a, b) => a + b, 0); if (summe <= 0) return;
    let best = null; const cmax = Math.max(...chroma), bsum = bass.reduce((a, b) => a + b, 0) || 1;
    Object.keys(SKALEN).forEach(k => { const st = SKALEN[k][2]; if (!st) return;
      for (let g = 0; g < 12; g++) { let drin = 0, leer = 0; st.forEach(i => { const v = chroma[(g + i) % 12]; drin += v; if (v < cmax * .08) leer++; });
        const wert = drin / summe - (summe - drin) / summe * 1.5 - leer * .15 + chroma[g] / summe * .6 + bass[g] / bsum * .7 - st.length * .005;
        if (!best || wert > best.wert) best = { k, g, wert }; } });
    if (!best) return;
    const sig = best.g + ":" + best.k;
    if (OPT.tonartAn && OPT.grund === best.g && OPT.skala === best.k) { neoTonartKand = null; return; }
    /* erst wechseln, wenn es zweimal hintereinander so aussieht – sonst kippt es bei jedem Durchgangston */
    if (neoTonartKand !== sig) { neoTonartKand = sig; return; }
    neoTonartKand = null; optSetzen({ tonartAn: true, grund: best.g, skala: best.k });
    zeige("🪘 " + W("Die Band folgt: ", "The band follows: ") + tonartName(), null, skalaToene());
  }
  function neoTakt() {
    if (!NEO.an || SEITE !== "buehne") return;
    const jetzt = performance.now(), z = pz() || {}, P = window.ImresPult;
    /* Energie: Anschläge pro Sekunde und Anschlagstärke der letzten 4 s → wie viel los ist */
    if (NEO.energie && jetzt - neoEnergieZeit > 1500) {
      neoEnergieZeit = jetzt; const l = neoNoten.filter(x => jetzt - x.t < 4000);
      if (l.length >= 2) {
        const dichte = Math.min(1, l.length / 4 / 3.5), staerke = l.reduce((a, x) => a + x.v, 0) / l.length / 127;
        const soll = Math.round(2 + 8 * Math.min(1, dichte * .55 + staerke * .6)), ist = Math.round(z.intensitaet == null ? 5 : z.intensitaet);
        if (Math.abs(soll - ist) >= 1) pultRegler("data-feld", "intensitaet", ist + Math.sign(soll - ist));
      }
    }
    /* Antworten: nach einer Phrase (≥ 3 Töne) und einer Pause von gut einem Schlag spielt die Band eine Abwandlung zurück */
    const q = 60 / Math.max(50, z.tempoJetzt || z.tempo || 100) * 1000;
    if (NEO.antworten && !neoGeantwortet && z.laeuft && neoPhrase.length >= 3 && jetzt - neoLetzte > q * 1.15 && jetzt - neoLetzte < q * 3 && P && P.mitspielen) {
      neoGeantwortet = true;
      const ph = neoPhrase.slice(-5), t0 = ph[0].t, dauer = Math.min(q * 4, Math.max(q, ph[ph.length - 1].t - t0));
      const dehn = Math.min(1.5, Math.max(.6, (q * 2) / Math.max(1, dauer)));
      const art = Math.floor(Math.random() * 3), mitte = ph.reduce((a, x) => a + x.n, 0) / ph.length;
      ph.forEach((x, i) => {
        /* 0: eine Terz höher · 1: gespiegelt um die Mitte · 2: rückwärts */
        const quelle = art === 2 ? ph[ph.length - 1 - i] : x;
        const n = art === 0 ? x.n + 4 : art === 1 ? Math.round(2 * mitte - x.n) : quelle.n;
        const wann = (x.t - t0) * dehn;
        setTimeout(() => { try { P.mitspielen(msZiel(n), Math.max(.3, x.v / 127 * .8)); } catch (_) {} }, 30 + wann);
      });
      neoPhrase = [];
    }
  }
  setInterval(() => { try { neoTakt(); } catch (_) {} }, 120);
  function neoSchalten(an) {
    NEO.an = an == null ? !NEO.an : !!an; neoMerken();
    const P = window.ImresPult;
    if (NEO.an && (NEO.mitspielen || NEO.antworten) && P && P.mitspieler) { try { const m = P.mitspieler(); if (!m.stufe) P.mitspieler({ stufe: 3 }); } catch (_) {} }
    zeige(NEO.an ? "🪘 " + W("Die Handpan führt die Band", "The handpan leads the band") : "🪘 " + W("Handpan führt: aus", "Handpan leads: off"));
  }
  function neoMenue(fokusK) {
    const an = x => x ? "✅ " + W("an", "on") : "⬜ " + W("aus", "off"), a = { zu: menueZu };
    const z = (k, t, w, u) => '<button type="button" data-zm="n:' + k + '"><span>' + t + ": <b>" + w + "</b></span>" + (u ? "<small>" + u + "</small>" : "") + "</button>";
    a["n:an"] = () => { neoSchalten(); neoMenue("an"); };
    ["tonart", "energie", "mitspielen", "antworten"].forEach(k => { a["n:" + k] = () => { NEO[k] = !NEO[k]; neoMerken(); if (NEO.an) neoSchalten(true); neoMenue(k); }; });
    a["n:kanal"] = () => { NEO.lernen = true; zeige("🪘 " + W("Schlag jetzt einen Ton auf der Handpan an …", "Strike a note on the handpan now …")); neoMenue("kanal"); };
    a["n:kanal:stufe"] = st => { NEO.lernen = false; NEO.kanal = (NEO.kanal + st + 17) % 17; neoMerken(); neoMenue("kanal"); };
    a["n:din"] = () => { dinHolen(); neoMenue("din"); };
    a["n:midiThru"] = () => { optSetzen({ midiThru: !OPT.midiThru }); neoMenue("midiThru"); };
    kanalAktionen(a, "n", k => neoMenue(k));
    const zuletzt = neoNoten.length ? NOTEN[neoNoten[neoNoten.length - 1].n % 12] + " · " + Math.round((performance.now() - neoNoten[neoNoten.length - 1].t) / 1000) + " s" : W("noch nichts gehört", "nothing heard yet");
    const h = "<h3>🪘 " + W("Handpan führt die Band (MIDI)", "Handpan leads the band (MIDI)") + '</h3><div class="reihe zyn-opt">' +
      z("an", "🪘 " + W("Handpan führt", "Handpan leads"), an(NEO.an), W("Neotone o. ä. per DIN- oder USB-MIDI · zuletzt: ", "Neotone etc. via DIN or USB MIDI · last: ") + zuletzt) +
      dinZeilen("n") + kanalZeilen("n", ["thruKanalEin", "thruKanalAus"], true) +
      z("kanal", "· 🪘 " + W("Handpan-Kanal", "Handpan channel"), NEO.lernen ? W("🎯 schlag einen Ton an …", "🎯 strike a note …") : NEO.kanal ? NEO.kanal : W("alle (außer Steuerung/Drums)", "all (except control/drums)"), W("SEL: lernen (einen Ton anschlagen) · ◀ ▶ von Hand", "SEL: learn (strike a note) · ◀ ▶ manual")) +
      z("tonart", "· 🎼 " + W("Tonart folgt", "Key follows"), an(NEO.tonart), W("Grundton und Skala aus deinem Spiel – die Band gleitet hinüber", "root and scale from your playing – the band glides over")) +
      z("energie", "· 🔥 " + W("Energie folgt", "Energy follows"), an(NEO.energie), W("fest und dicht anschlagen = mehr los, sanft = ruhiger", "hard and dense = busier, soft = calmer")) +
      z("antworten", "· 💬 " + W("Antworten", "Call & response"), an(NEO.antworten), W("in deinen Pausen spielt die Band eine Abwandlung deiner Phrase zurück", "in your pauses the band plays a variation of your phrase")) +
      z("mitspielen", "· 🎻 " + W("Mitspielen", "Double"), an(NEO.mitspielen), W("Bühneninstrumente spielen jeden deiner Töne mit (Ensemble: MIXER → Bank MIT)", "stage instruments double every note")) +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>";
    const m = menue(h, a); menueArt = "neo"; if (fokusK) { const b = m.querySelector('[data-zm="n:' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }

  function msSchalten(an) {
    const P = window.ImresPult; MS.an = an == null ? !MS.an : !!an; msMerken(); clearInterval(msT); msT = 0;
    if (!MS.an || !P || !P.mitspieler) { bankenNeu(); return; }
    P.mitspieler({}); /* Klänge vorladen */
    msT = setInterval(() => {
      const ana = P.kanalAnalyse(MS.quelle, 2048); if (!ana || msWartet) return;
      ana.getFloatTimeDomainData(msPuf); const sr = P.abtastrate() || 44100, jetzt = performance.now();
      msZustand.schwelle = 2.9 - (MS.empf == null ? 50 : MS.empf) / 100 * 1.2; /* Empfindlichkeit 0 … 100 → Schwelle 2,9 … 1,7 */
      const an = anschlagSuchen(msPuf, sr, msZustand); const wann = an ? jetzt - an.abstand / sr * 1000 : -1, db = an ? an.db : -99;
      if (wann < 0 || wann - msLetzt < 90) return;
      msLetzt = wann; msWartet = true;
      /* kurz warten, bis der neue Ton klar steht, dann die Tonhöhe bestimmen */
      setTimeout(() => {
        msWartet = false; const a2 = P.kanalAnalyse(MS.quelle, 8192); if (!a2) return; a2.getFloatTimeDomainData(msTon);
        const sr2 = P.abtastrate(), idx = Math.round(msTon.length - (performance.now() - wann) / 1000 * sr2);
        const hz = neuerTon(msTon, idx, sr2); if (!hz) return;
        const n = msZiel(69 + 12 * Math.log2(hz / 440)), st = Math.max(.3, Math.min(1, (db + 48) / 40));
        P.mitspielen(n, st); msZuletzt = n;
        if (MS.midi) { const t = performance.now(), v = Math.round(40 + st * 80); beglSenden([{ k: MS.kanal, n, v, t }, { k: MS.kanal, n, v: 0, t: t + 1600 }]); }
      }, 75);
    }, 12);
    bankenNeu();
  }
  let msZuletzt = null;
  /* @@MIT-ANFANG Anschlag erkennen über „spektralen Zuwachs“: wie viel NEUER Klang (neue Frequenzen) im jüngsten Stück
     gegenüber dem davor auftaucht – so fällt ein neuer Ton auch dann auf, wenn die vorigen noch laut nachklingen.
     zustand merkt sich den gleitenden Durchschnitt; Rückgabe { abstand: Werte vom Pufferende bis zum Anschlag, db } oder null */
  function anschlagSuchen(buf, sr, zustand) {
    const n = buf.length, F = 1024, N = 1024; if (n < 2 * F) return null;
    const mag = start => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < F; i++) re[i] = buf[start + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (F - 1))); fft(re, im, false);
      const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.log(1 + 10 * Math.hypot(re[i], im[i])); return m; };
    const A = mag(n - 2 * F), B = mag(n - F), lo = Math.floor(60 / (sr / N)), hi = Math.min(N / 2, Math.ceil(5000 / (sr / N)));
    /* nur was deutlich über dem Grundrauschen liegt, zählt */
    const sortiert = Array.from(B.subarray(lo, hi)).sort((x, y) => x - y), boden = sortiert[sortiert.length >> 1] + .7;
    let flux = 0; for (let i = lo; i < hi; i++) { if (B[i] < boden) continue; const d = B[i] - Math.max(A[i], boden - .7); if (d > 0) flux += d; }
    let q = 0; for (let i = n - F; i < n; i++) q += buf[i] * buf[i]; const db = 10 * Math.log10(q / F + 1e-12);
    const z = zustand || {}; const mittel = z.mittel == null ? flux : z.mittel; z.mittel = mittel * .9 + flux * .1;
    if (db < -50 || flux < Math.max(4, mittel * (z.schwelle || 2.2))) return null;
    /* wo genau? der erste 64er-Block, dessen „Kanten“-Energie (Anschläge sind breitbandig) deutlich über den 8 Blöcken davor liegt */
    const B64 = 64, e = [], ab = n - F - 8 * B64;
    for (let s0 = ab; s0 + B64 <= n; s0 += B64) { let x = 0; for (let i = Math.max(1, s0); i < s0 + B64; i++) { const d = buf[i] - buf[i - 1]; x += d * d; } e.push(x); }
    let best = n - F, staerkste = 0;
    for (let k = 8; k < e.length; k++) { const vor = e.slice(k - 8, k).sort((x, y) => x - y)[4] + 1e-12, r = e[k] / vor; if (r > 4) { best = ab + k * B64; break; } if (r > staerkste) { staerkste = r; best = ab + k * B64; } }
    return { abstand: n - best, db };
  }
  /* Welcher Ton ist NEU dazugekommen? Spektrum nach dem Anschlag minus Spektrum davor – so stört der noch klingende vorige Ton nicht.
     Dann den Grundton dieses neuen Teils suchen und mit der genauen Tonhöhen-Messung in einem engen Bereich nachschärfen. */
  function neuerTon(buf, idx, sr) {
    const L = 2048, N = 16384; if (idx - L < 0 || idx + 64 + L > buf.length) return null;
    const spek = start => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < L; i++) re[i] = buf[start + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (L - 1))); fft(re, im, false); const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m; };
    const vor = spek(idx - L), nach = spek(idx + 64), bin = sr / N, diff = new Float64Array(N / 2);
    for (let i = 0; i < N / 2; i++) diff[i] = Math.max(0, nach[i] - vor[i] * 1.15);
    const lo = Math.floor(65 / bin), hi = Math.min(N / 2 - 2, Math.ceil(1700 / bin)); let pk = lo, pmax = 0;
    for (let i = lo; i <= hi; i++) if (diff[i] > pmax) { pmax = diff[i]; pk = i; }
    if (pmax <= 0) return null;
    /* kaum Neues im Spektrum: derselbe Ton wurde noch einmal angeschlagen – dann zählt der lauteste Ton danach */
    let nmax = 0, npk = lo; for (let i = lo; i <= hi; i++) if (nach[i] > nmax) { nmax = nach[i]; npk = i; }
    if (pmax < nmax * .1) { const f0 = npk * bin, r = tonhoehe(buf.subarray(idx + 64, Math.min(buf.length, idx + 64 + 4096)), sr, f0 * .95, f0 * 1.05); return r ? r.hz : f0; }
    const wert = f => { const x = f / bin, i = Math.round(x); let m = 0; for (let k = i - 2; k <= i + 2; k++) if (k > 0 && k < diff.length) m = Math.max(m, diff[k]); return m; };
    /* genaue Lage einer Spitze: Parabel durch die Nachbarn (logarithmisch) */
    const genau = i => { let k = i; for (let j = i - 2; j <= i + 2; j++) if (j > 0 && j < diff.length - 1 && diff[j] > diff[k]) k = j; const a = Math.log(diff[k - 1] + 1e-9), b = Math.log(diff[k] + 1e-9), c = Math.log(diff[k + 1] + 1e-9), nn = a + c - 2 * b; return (nn < 0 ? k + (a - c) / (2 * nn) : k) * bin; };
    let f = genau(pk);
    /* liegt unter der stärksten Spitze ein Grundton (1/2, 1/3), der selbst deutlich da ist, ist das der eigentliche Ton */
    /* … auch wenn er von einem noch klingenden Ton (dessen Oberton) teilweise verdeckt ist: dann ist er dort wenigstens deutlich lauter geworden */
    const spitzeIn = (arr, fq) => { const i = Math.round(fq / bin); let m = 0; for (let k = i - 2; k <= i + 2; k++) if (k > 0 && k < arr.length) m = Math.max(m, arr[k]); return m; };
    let nmax2 = 0; for (let i = lo; i <= hi; i++) if (nach[i] > nmax2) nmax2 = nach[i];
    for (const t of [3, 2]) { const g = f / t; if (g < 65) continue; const zu = spitzeIn(nach, g) / (spitzeIn(vor, g) + 1e-9);
      if (wert(g) > pmax * .2 || (zu > 1.35 && spitzeIn(nach, g) > nmax2 * .2)) { const i = Math.round(g / bin); f = wert(g) > 0 ? genau(i) : g; break; } }
    /* nachschärfen über die Obertöne: bei 2f und 3f liegen die Nachbartöne weiter auseinander – gewichteter Mittelwert */
    let sw = wert(f), sf = f * sw;
    for (const h of [2, 3]) { const fh = h * f; if (fh / bin >= diff.length - 3) break; const w = wert(fh); if (w > pmax * .15) { const g = genau(Math.round(fh / bin)) / h; if (Math.abs(1200 * Math.log2(g / f)) < 60) { sf += g * w * h; sw += w * h; } } }
    return sf / sw;
  }
  /* @@MIT-ENDE */
  const MS_NAMEN = () => { const P = window.ImresPult; return P && P.mitspieler ? P.mitspieler().lagen : []; };
  ZP_PARAM.mit_stufe = { name: W("🎻 Mitspieler-Ensemble", "🎻 Ensemble"), lo: 0, hi: 8, schritt: 1, neutral: 3, druck: "null",
    lies: () => { const P = window.ImresPult; return P && P.mitspieler ? P.mitspieler().stufe : 0; }, setz: v => { const P = window.ImresPult; if (P && P.mitspieler) P.mitspieler({ stufe: v }); },
    text: v => v ? v + " · " + (v === 1 ? "" : W("bis ", "up to ")) + (MS_NAMEN()[v - 1] || "") : W("niemand", "nobody") };
  ZP_PARAM.mit_laut = { name: W("🎻 Mitspieler laut", "🎻 Ensemble level"), lo: 0, hi: 100, schritt: 2, neutral: 70, druck: "stumm",
    lies: () => { const P = window.ImresPult; return P && P.mitspieler ? P.mitspieler().laut : 0; }, setz: v => { const P = window.ImresPult; if (P && P.mitspieler) P.mitspieler({ laut: v }); } };
  ZP_PARAM.mit_hall = { name: W("🎻 Mitspieler Hall", "🎻 Ensemble reverb"), lo: 0, hi: 100, schritt: 5, neutral: 35, druck: "null",
    lies: () => { const P = window.ImresPult; return P && P.mitspieler ? P.mitspieler().hall : 0; }, setz: v => { const P = window.ImresPult; if (P && P.mitspieler) P.mitspieler({ hall: v }); } };
  ZP_PARAM.mit_empf = { name: W("🎻 Mitspieler Empfindlichkeit", "🎻 Ensemble sensitivity"), lo: 0, hi: 100, schritt: 5, neutral: 50, druck: "null",
    lies: () => MS.empf == null ? 50 : MS.empf, setz: v => { MS.empf = v; msMerken(); }, text: v => v + " % – " + (v < 35 ? W("nur deutliche Anschläge", "only clear strokes") : v > 70 ? W("auch leise Töne (mehr Fehlgriffe)", "soft notes too (more errors)") : W("ausgewogen", "balanced")) };
  ZP_PARAM.mit_okt = { name: W("🎻 Mitspieler Oktave", "🎻 Ensemble octave"), lo: -2, hi: 2, schritt: 1, neutral: 0, druck: "null",
    lies: () => { const P = window.ImresPult; return P && P.mitspieler ? P.mitspieler().oktave || 0 : 0; }, setz: v => { const P = window.ImresPult; if (P && P.mitspieler) P.mitspieler({ oktave: v }); },
    text: v => v ? (v > 0 ? "+" : "") + v + W(" Oktave", " octave") : W("wie gespielt", "as played") };
  BANK_FARBE.MIT = "#ffd890";
  ZB.regler.MIT = ZB.regler.MIT || ["mit_stufe", "mit_laut", "mit_empf", "mit_okt"];
  MIX_LISTE.push("mit_stufe", "mit_laut");
  const WETTER_NAME = [W("☀ klar", "☀ clear"), W("💨 Wind", "💨 wind"), W("🌧 Regen", "🌧 rain"), W("⛈ Starkregen", "⛈ downpour"), W("🌩 Gewitter", "🌩 thunderstorm"), W("🌪 Unwetter", "🌪 tempest")];
  ZP_PARAM.wetter = { name: W("🌦 Wetter", "🌦 Weather"), lo: 0, hi: 5, schritt: 1, neutral: 0, druck: "null",
    lies: () => { const P = window.ImresPult; return P && P.wetter ? P.wetter() : 0; }, setz: v => { const P = window.ImresPult; if (P && P.wetter) P.wetter(v); }, text: v => WETTER_NAME[v] || "" };
  NORMAL_PARAMS.push("wetter");
  NORMAL_PARAMS.push("karte_haupt", "karte_kh", "boost"); MIX_LISTE.splice(5, 0, "boost");
  BANK_FARBE.IN1 = "#ff9a80"; BANK_FARBE.IN2 = "#d090ff";
  ZB.regler.IN1 = ZB.regler.IN1 || ["in1_laut", "in1_filter", "in1_echo", "in1_hall"];
  ZB.regler.IN2 = ZB.regler.IN2 || ["in2_laut", "in2_filter", "in2_echo", "in2_hall"];
  function bankenNeu() {
    const l = ["A", "B", "FX"]; [0, 1].forEach(i => { if ((kanalHol(i) || {}).an) l.push("IN" + (i + 1)); }); if (MS.an) l.push("MIT");
    BANKEN.length = 0; l.forEach(x => BANKEN.push(x)); if (bank >= BANKEN.length) bank = 0; zpZeichnen(true);
  }
  /* ===================== 💾 Sicherung der Einstellungen auf der SD-Karte ===================== */
  const sicherPost = d => fetch("/zyn/sicherung", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(r => r.json()).catch(() => ({ ok: false, fehler: W("Brücke nicht erreichbar", "bridge unreachable") }));
  function sicherDaten() { const d = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^imres-/.test(k) && !/^imres-zp-sicher/.test(k)) d[k] = localStorage.getItem(k); } } catch (_) {} return d; }
  let sicherLetzt = "";
  function sichern(auto) {
    const d = sicherDaten(), j = JSON.stringify(d); if (auto && j === sicherLetzt) return Promise.resolve({ ok: true, gleich: true });
    return sicherPost({ aktion: "speichern", daten: d, auto: !!auto }).then(r => { if (r.ok) { sicherLetzt = j; schreib("imres-zp-sicher-stand", String(Date.now())); } return r; });
  }
  function wiederherstellen(name) {
    return sicherPost({ aktion: "laden", name }).then(r => {
      if (!r.ok || !r.daten) { zeige("⚠ " + W("Sicherung nicht lesbar", "backup unreadable")); return false; }
      try { Object.keys(r.daten).forEach(k => { if (/^imres-/.test(k)) localStorage.setItem(k, r.daten[k]); }); localStorage.setItem("imres-zp-sicher-stand", String(Date.now())); } catch (_) {}
      zeige("💾 " + W("Einstellungen wiederhergestellt", "Settings restored"), null, W("lädt neu …", "reloading …")); setTimeout(() => location.reload(), 700); return true;
    });
  }
  /* alle 2 Minuten still sichern, wenn sich etwas geändert hat */
  setInterval(() => { if (!document.hidden) sichern(true); }, 120000);
  /* frisches Browserprofil (z. B. nach Neuinstallation): die letzte automatische Sicherung zurückholen */
  if (!lies("imres-zp-sicher-stand", "") && !sessionStorage.getItem("imres-zp-sicher-versucht")) {
    try { sessionStorage.setItem("imres-zp-sicher-versucht", "1"); } catch (_) {}
    sicherPost({ aktion: "laden", name: "auto.json" }).then(r => { if (r.ok && r.daten && Object.keys(r.daten).length > 3) wiederherstellen("auto.json"); else setTimeout(() => sichern(true), 5000); });
  } else setTimeout(() => sichern(true), 20000);
  function sicherMenue(fokusId) {
    menue('<h3>💾 ' + W("Sicherung", "Backup") + '</h3><p class="hinweis">⏳</p>', { zu: menueZu });
    sicherPost({ aktion: "liste" }).then(r => {
      const a = { zu: menueZu, jetzt: () => { sichern(false).then(x => { zeige(x.ok ? "💾 " + W("Gesichert", "Saved") : "⚠ " + (x.fehler || "")); sicherMenue("jetzt"); }); } };
      const zeit = t => new Date(t * 1000).toLocaleString(W("de-DE", "en-GB"), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      let h = '<div class="reihe zyn-opt"><button type="button" data-zm="jetzt"><span>💾 ' + W("Jetzt sichern", "Save now") + "</span><small>" + W("Belegung, Favoriten, Sets, Mischungen, Optionen", "mapping, favourites, sets, mixes, options") + "</small></button>";
      (r.liste || []).slice(0, 9).forEach((x, i) => { h += '<button type="button" data-zm="w:' + i + '"><span>↺ ' + (x.name === "auto.json" ? W("automatisch", "automatic") : W("von Hand", "manual")) + " · " + zeit(x.zeit) + "</span><small>" + W("wiederherstellen", "restore") + " · " + x.kb + " kB</small></button>"; a["w:" + i] = () => wiederherstellen(x.name); });
      h += '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + '</button></div><p class="hinweis">' + W("Die Bühne sichert alle 2 Minuten automatisch auf die SD-Karte. Nach einer Neuinstallation holt sie die letzte Sicherung von selbst zurück.", "The stage saves to the SD card every 2 minutes and restores it after a reinstall.") + "</p>";
      const m = menue("<h3>💾 " + W("Sicherung", "Backup") + "</h3>" + h, a); menueArt = "sicher"; if (fokusId) { const b = m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b); }
    });
  }
  /* ===================== WLAN & Bluetooth ===================== */
  const netzPost = d => fetch("/zyn/netz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(r => r.json()).catch(() => ({ ok: false, fehler: W("Brücke nicht erreichbar", "bridge unreachable") }));
  const warteMenue = (titel, text) => { menue("<h3>" + titel + '</h3><p class="hinweis" style="font-size:16px">⏳ ' + text + '</p><div class="reihe drei"><button type="button" data-zm="zu">✕ ' + W("Abbrechen", "Cancel") + "</button></div>", { zu: menueZu }); menueArt = "warte"; };
  function wlanMenue(suchen) {
    warteMenue("📶 WLAN", suchen ? W("Suche Netze … (bis 20 s)", "Scanning … (up to 20 s)") : W("Lese Status …", "Reading status …"));
    /* gesucht wird nur mit „Neu suchen“ – Öffnen zeigt, was der Zynthian schon kennt (Suchen kann auf dem Pi den Ton stören) */
    Promise.all([netzPost({ aktion: "wlan_status" }), netzPost({ aktion: "wlan_liste", suchen: !!suchen })]).then(([st, li]) => {
      if (!$(".zyn-menue")) return;
      const a = { zu: menueZu, neu: () => wlanMenue(true),
        wneu: () => { warteMenue("📶 WLAN", W("Verbinde mit einem gespeicherten Netz … (bis 45 s)", "Joining a saved network … (up to 45 s)")); netzPost({ aktion: "wlan_neu" }).then(r => { zeige((r.ok ? "📶 " : "⚠ ") + (r.meldung || r.fehler || "")); wlanMenue(); }); } };
      const wl = (st.wlan || [])[0], kopf = wl ? (wl.status === "connected" ? "✅ " + W("verbunden mit ", "connected to ") + "<b>" + esc2(wl.netz) + "</b>" : "⬜ " + W("nicht verbunden", "not connected")) : W("kein WLAN-Gerät gefunden", "no Wi-Fi device found");
      let h = '<p class="hinweis" style="font-size:14px">' + kopf + (st.ip ? " · IP " + esc2(st.ip) : "") + '</p><div class="reihe zyn-opt">';
      (li.netze || []).forEach((n, i) => {
        const balken = n.signal > 70 ? "▂▄▆█" : n.signal > 45 ? "▂▄▆_" : n.signal > 20 ? "▂▄__" : "▂___";
        h += '<button type="button" data-zm="n:' + i + '"><span>' + (n.an ? "✅ " : "") + esc2(n.ssid) + " " + balken + "</span><small>" + (n.schutz ? "🔒 " + esc2(n.schutz) : W("offen", "open")) + "</small></button>";
        a["n:" + i] = () => { if (n.an) return; if (n.schutz) tastatur("🔒 " + n.ssid, "", pw => wlanVerbinden(n.ssid, pw), true); else wlanVerbinden(n.ssid, ""); };
      });
      if (!(li.netze || []).length) h += '<p class="hinweis">' + esc2(li.fehler || W("keine Netze gefunden", "no networks found")) + "</p>";
      h += '<button type="button" data-zm="wneu"><span>🔁 ' + W("Jetzt neu verbinden", "Reconnect now") + "</span><small>" + W("mit einem gespeicherten Netz – sonst nur, wenn die Verbindung abreißt", "with a saved network – otherwise only when the connection drops") + "</small></button>";
      h += '<button type="button" data-zm="gesp"><span>💾 ' + W("Gespeicherte Netze", "Saved networks") + "</span><small>" + W("ansehen, einzelne vergessen", "view, forget single ones") + '</small></button><button type="button" data-zm="neu">🔄 ' + W("Neu suchen", "Scan again") + '</button><button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>";
      a.gesp = () => wlanGespeichert();
      menue("<h3>📶 WLAN</h3>" + h, a); menueArt = "wlan";
    });
  }
  /* gespeicherte WLANs: der Zynthian verbindet sich mit jedem davon von selbst, sobald es in Reichweite ist */
  function wlanGespeichert(fokusId) {
    warteMenue("💾 WLAN", W("Lese gespeicherte Netze …", "Reading saved networks …"));
    netzPost({ aktion: "wlan_gespeichert" }).then(r => {
      if (!$(".zyn-menue")) return;
      const a = { zu: menueZu, zurueck: () => wlanMenue() }; let h = '<p class="hinweis">' + (r.zynsimple ? W("Die Netze sichert der WLAN-Speicher von ZynSimple – fehlt eines nach einem Update, kommt es beim Hochfahren von selbst zurück. Antippen → noch einmal antippen zum Vergessen.", "ZynSimple's Wi-Fi store keeps these networks safe. Tap → tap again to forget.")
        : W("🔐 = Passwort zusätzlich im eigenen Speicher gesichert – geht es dem Zynthian verloren, trägt die Bühne es wieder ein, sobald die Verbindung abreißt. Antippen → noch einmal antippen zum Vergessen.", "🔐 = password also kept in our own store – restored when the connection drops. Tap → tap again to forget.")) + '</p><div class="reihe zyn-opt">';
      let wahl = null;
      (r.netze || []).forEach((n, i) => {
        h += '<button type="button" data-zm="g:' + i + '"><span>' + (n.gesichert ? "🔐 " : "📶 ") + esc2(n.name) + "</span><small>" + (n.ungueltig ? "⚠ " + W("Passwort ungültig – im WLAN-Menü neu eingeben", "password invalid – enter it again") : n.nurSpeicher ? W("wird wiederhergestellt, wenn die Verbindung abreißt", "restored when the connection drops") : n.zuletzt && !/never|nie/i.test(n.zuletzt) ? W("zuletzt: ", "last: ") + esc2(n.zuletzt) : W("gespeichert", "saved")) + "</small></button>";
        a["g:" + i] = () => { const b = $('.zyn-menue [data-zm="g:' + i + '"] small');
          if (wahl !== i) { wahl = i; $$(".zyn-menue [data-zm^='g:'] small").forEach((x, j) => { x.textContent = j === i ? W("⚠ nochmal antippen = vergessen", "⚠ tap again = forget") : W("gespeichert", "saved"); }); return; }
          netzPost({ aktion: "wlan_vergessen", name: n.name }).then(x => { zeige(x.ok ? "🗑 " + W("Vergessen: ", "Forgotten: ") + n.name : "⚠ " + (x.meldung || x.fehler || "")); wlanGespeichert(); }); };
      });
      if (!(r.netze || []).length) h += '<p class="hinweis">' + W("Noch keine Netze gespeichert.", "No saved networks yet.") + "</p>";
      h += '<button type="button" data-zm="zurueck">◀ ' + W("Zurück zur Suche", "Back to scan") + '</button><button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>";
      const m = menue("<h3>💾 " + W("Gespeicherte WLANs", "Saved Wi-Fi") + "</h3>" + h, a); menueArt = "wlan";
      if (fokusId) { const b = m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b); }
    });
  }
  function wlanVerbinden(ssid, pw) {
    warteMenue("📶 " + esc2(ssid), W("Verbinde … (bis 45 s)", "Connecting … (up to 45 s)"));
    netzPost({ aktion: "wlan_verbinden", ssid, pw }).then(r => { zeige(r.ok ? "📶 " + W("Verbunden: ", "Connected: ") + ssid : "⚠ " + W("WLAN: ", "Wi-Fi: ") + (r.meldung || r.fehler || W("hat nicht geklappt", "failed")), null, r.ok ? "" : W("Passwort prüfen", "check password")); if ($(".zyn-menue")) wlanMenue(false); });
  }
  function btMenue(suchen) {
    warteMenue("🔊 Bluetooth", suchen ? W("Suche Geräte … (10 s) – Lautsprecher in den Kopplungsmodus schalten", "Scanning (10 s) – put the speaker in pairing mode") : W("Lese Geräte …", "Reading devices …"));
    netzPost({ aktion: "bt_liste", suchen: !!suchen }).then(r => {
      if (!$(".zyn-menue")) return;
      const a = { zu: menueZu, suchen: () => btMenue(true), aus: () => { warteMenue("🔊 Bluetooth", W("Schalte zurück …", "Switching back …")); netzPost({ aktion: "bt_trennen" }).then(x => { zeige("🔊 " + (x.meldung || "")); menueZu(); }); } };
      const bt = String(r.ausgang || "").startsWith("bt:");
      let h = '<p class="hinweis" style="font-size:14px">' + W("Ton kommt jetzt aus: ", "Sound now plays through: ") + "<b>" + (bt ? "🔊 Bluetooth" : "🎛 " + W("Zynthian-Ausgänge", "Zynthian outputs")) + "</b>" + (r.install && r.install.meldung ? " · " + esc2(r.install.meldung) : "") + '</p><div class="reihe zyn-opt">';
      (r.geraete || []).forEach((g, i) => {
        h += '<button type="button" data-zm="g:' + i + '"><span>' + (g.verbunden ? "✅ " : g.audio ? "🔊 " : "📱 ") + esc2(g.name) + "</span><small>" + (g.verbunden ? W("verbunden", "connected") : g.gekoppelt ? W("gekoppelt – antippen zum Verbinden", "paired – tap to connect") : W("antippen zum Koppeln", "tap to pair")) + "</small></button>";
        a["g:" + i] = () => { warteMenue("🔊 " + esc2(g.name), W("Koppeln und verbinden … (bis 60 s)", "Pairing and connecting … (up to 60 s)")); netzPost({ aktion: "bt_verbinden", mac: g.mac }).then(x => { zeige((x.ok ? "🔊 " : "⚠ ") + (x.meldung || ""), null, x.ok ? W("die Seite lädt kurz neu", "the page reloads briefly") : ""); if (!x.ok && $(".zyn-menue")) btMenue(false); }); };
      });
      if (!(r.geraete || []).length) h += '<p class="hinweis">' + esc2(r.fehler || W("noch keine Geräte – „Suchen“ drücken", "no devices yet – press “Scan”")) + "</p>";
      h += '<button type="button" data-zm="suchen">🔍 ' + W("Geräte suchen", "Scan for devices") + "</button>" + (bt ? '<button type="button" data-zm="aus">🎛 ' + W("Zurück zu den Zynthian-Ausgängen", "Back to Zynthian outputs") + "</button>" : "") + '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
        '<p class="hinweis">' + W("Über Bluetooth kommt der Ton etwa 0,2 s später – für den Takt mit der TR-8S lieber die Kabel-Ausgänge nehmen.", "Bluetooth adds ~0.2 s delay – use the cable outputs to stay in time with the TR-8S.") + "</p>";
      menue("<h3>🔊 " + W("Bluetooth-Lautsprecher", "Bluetooth speaker") + "</h3>" + h, a); menueArt = "bt";
    });
  }
  /* 🎧 Bluetooth über ZynSimple: Musik ZUSÄTZLICH an eine Box/Anlage (der Kabelausgang spielt weiter).
     Die Brücke ruft dafür ZynSimples bluetooth.py auf; Aktionen laufen dort im Hintergrund, die Seite fragt alle 1,5 s nach. */
  let btzsWahl = "", btzsWahlZeit = 0, btzsZeichen = "", btzsUhr = 0;
  const btzsPost = d => fetch("/zyn/bluetooth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(r => r.json()).catch(() => ({ ok: false, fehler: W("Brücke nicht erreichbar", "bridge unreachable") }));
  const BTZS_TUN = { suchen: W("sucht Geräte (8 s) – Box in den Kopplungs-Modus schalten", "scanning (8 s) – put the speaker in pairing mode"), verbinden: W("koppelt und verbindet (bis 60 s)", "pairing and connecting (up to 60 s)"), trennen: W("trennt", "disconnecting"), vergessen: W("vergisst das Gerät", "forgetting the device"), an: W("schaltet Bluetooth dazu", "adding Bluetooth"), aus: W("schaltet Bluetooth ab", "removing Bluetooth"), einrichten: W("richtet Bluetooth-Ton ein (einmalig, braucht Internet, einige Minuten)", "setting up Bluetooth audio (once, needs internet, a few minutes)") };
  function btzsAktion(was, mac) {
    btzsPost({ was, mac }).then(x => { if (!x.ok) zeige("⚠ " + (x.fehler || W("geht gerade nicht", "not possible now"))); btzsMenue(fokus && fokus.dataset ? fokus.dataset.zm : null, true); });
  }
  function btzsMenue(fokusId, sofort) {
    if (!$(".zyn-menue") || menueArt !== "btzs") { btzsZeichen = ""; warteMenue("🎧 Bluetooth", W("Lese Bluetooth …", "Reading Bluetooth …")); }
    clearTimeout(btzsUhr);
    fetch("/zyn/bluetooth", { cache: "no-store" }).then(r => r.json()).catch(() => ({ fehler: W("Brücke nicht erreichbar", "bridge unreachable") })).then(st => {
      if (!$(".zyn-menue") || (menueArt !== "btzs" && menueArt !== "warte")) return;
      const auf = st.aufgabe || {}, laeuft = auf.laeuft || "", erg = auf.ergebnis;
      const zeichen = JSON.stringify([st, btzsWahl]).replace(/"seit":\d+,?/, "");
      if (laeuft || sofort !== false) btzsUhr = setTimeout(() => { if ($(".zyn-menue") && menueArt === "btzs") btzsMenue(fokus && fokus.dataset ? fokus.dataset.zm : null, false); }, laeuft ? 1500 : 6000);
      if (zeichen === btzsZeichen && menueArt === "btzs") return;   /* nichts Neues: nicht neu zeichnen (Auswahl bleibt) */
      if (btzsZeichen && erg && !laeuft && btzsZeichen.indexOf('"laeuft":"' + erg.was + '"') >= 0) zeige((erg.ok ? "🎧 " : "⚠ ") + (erg.text || erg.fehler || ""));
      btzsZeichen = zeichen;
      const a = { zu: menueZu, alt: () => btMenue(false) };
      let kopf, h = "";
      if (st.fehlt) {
        kopf = "⚠ " + W("Bluetooth: braucht ZynSimple 10.0", "Bluetooth: needs ZynSimple 10.0") + "<br><small>" + W("Im System-Menü „ZynSimple aktualisieren“ – dann geht die Musik aller Programme auch an die Box.", "Use “Update ZynSimple” in the system menu.") + "</small>";
      } else if (st.fehler && !st.geraete) {
        kopf = "⚠ " + esc2(st.fehler);
      } else {
        const ziel = st.ziel ? "<b>" + esc2(st.name || st.ziel) + "</b> " + (st.verbunden ? "✅ " + W("verbunden", "connected") : "⬜ " + W("nicht verbunden", "not connected")) : W("noch kein Gerät gewählt", "no device chosen yet");
        kopf = W("Box: ", "Speaker: ") + ziel + " · " + W("Musik auch über Bluetooth: ", "Music also via Bluetooth: ") + "<b>" + (st.an ? W("an", "on") : W("aus", "off")) + "</b>" + (st.an && st.verbunden ? (st.bruecke ? " · 🔗 " + W("Brücke läuft", "bridge running") : " · ⏳ " + W("Brücke startet …", "bridge starting …")) : "") +
          (st.grund ? "<br><small>⚠ " + esc2(st.grund) + "</small>" : "") + (st.meldung ? "<br><small>" + esc2(st.meldung) + "</small>" : "");
      }
      if (laeuft) kopf += "<br>⏳ <b>" + (BTZS_TUN[laeuft] || laeuft) + "</b>" + (auf.seit ? " · " + auf.seit + " s" : "");
      else if (erg && erg.fehler) kopf += "<br><small>⚠ " + esc2(erg.fehler) + "</small>";
      if (st.alterWeg) kopf += "<br><small>" + W("Gerade läuft noch der alte Weg (nur die Bühne direkt an die Box). „Musik auch über Bluetooth“ schaltet ihn ab.", "The old path (stage only, straight to the speaker) is active; turning this on replaces it.") + "</small>";
      h += '<p class="hinweis" style="font-size:14px">' + kopf + '</p><div class="reihe zyn-opt">';
      if (!st.fehlt) {
        h += '<button type="button" data-zm="suchen"><span>🔍 ' + W("Geräte suchen", "Scan for devices") + "</span><small>" + W("8 s – Box vorher in den Kopplungs-Modus", "8 s – put the speaker in pairing mode first") + "</small></button>";
        a.suchen = () => btzsAktion("suchen");
        if (st.an && st.verbunden) { h += '<button type="button" data-zm="trennen"><span>■ ' + W("Trennen", "Disconnect") + "</span><small>" + W("Musik nur noch über den Kabelausgang", "music only via the cable output") + "</small></button>"; a.trennen = () => btzsAktion("trennen"); }
        else if (st.ziel) { h += '<button type="button" data-zm="an"><span>▶ ' + W("Musik auch über Bluetooth", "Music also via Bluetooth") + "</span><small>" + esc2(st.name || st.ziel) + W(" – der Kabelausgang spielt weiter", " – the cable output keeps playing") + "</small></button>"; a.an = () => btzsAktion("verbinden", st.ziel); }
        if (st.eingerichtet === false) {
          if (st.auftritt) h += '<p class="hinweis">⚙ ' + W("Bluetooth-Ton ist noch nicht eingerichtet – im Auftritts-Modus wird nichts installiert.", "Bluetooth audio not set up yet – nothing is installed in performance mode.") + "</p>";
          else { h += '<button type="button" data-zm="einrichten"><span>⚙ ' + W("Bluetooth-Ton einrichten", "Set up Bluetooth audio") + "</span><small>" + W("einmalig, braucht Internet, einige Minuten – die Musik spielt weiter", "once, needs internet, a few minutes") + "</small></button>"; a.einrichten = () => btzsAktion("einrichten"); }
        }
        (st.geraete || []).forEach((g, i) => {
          const istZiel = g.mac === st.ziel;
          h += '<button type="button" data-zm="g:' + i + '"><span>' + (g.verbunden ? "✅ " : g.audio ? "🔊 " : "📱 ") + esc2(g.name || g.mac) + (istZiel ? " ⭐" : "") + "</span><small>" + (g.verbunden ? W("verbunden", "connected") + (istZiel ? "" : W(" – antippen = Musik hierhin", " – tap = music here")) : g.gekoppelt ? W("gekoppelt – antippen = verbinden", "paired – tap to connect") : W("antippen = koppeln und verbinden", "tap to pair and connect")) + "</small></button>";
          a["g:" + i] = () => btzsAktion("verbinden", g.mac);
          if (g.gekoppelt || istZiel) {
            const frage = btzsWahl === g.mac && Date.now() - btzsWahlZeit < 4000;
            h += '<button type="button" data-zm="v:' + i + '"><span>🗑 ' + esc2(g.name || g.mac) + " " + W("vergessen", "forget") + "</span><small>" + (frage ? "⚠ " + W("Nochmal tippen = wirklich vergessen", "tap again = really forget") : W("Kopplung löschen", "remove pairing")) + "</small></button>";
            a["v:" + i] = () => {
              if (btzsWahl === g.mac && Date.now() - btzsWahlZeit < 4000) { btzsWahl = ""; btzsAktion("vergessen", g.mac); return; }
              btzsWahl = g.mac; btzsWahlZeit = Date.now(); btzsMenue("v:" + i, true);
              setTimeout(() => { if (btzsWahl === g.mac && Date.now() - btzsWahlZeit >= 3900) { btzsWahl = ""; if ($(".zyn-menue") && menueArt === "btzs") btzsMenue(fokus && fokus.dataset ? fokus.dataset.zm : null, true); } }, 4000);
            };
          }
        });
        if (!(st.geraete || []).length && !laeuft) h += '<p class="hinweis">' + W("Noch keine Geräte – „Geräte suchen“ drücken.", "No devices yet – press “Scan”.") + "</p>";
      }
      h += '<button type="button" data-zm="alt"><span>🔊 ' + W("Nur die Bühne direkt an die Box (alter Weg)", "Stage only, straight to the speaker (old way)") + "</span><small>" + W("ohne ZynSimple – dann kommt aus dem Kabelausgang nichts", "without ZynSimple – the cable output goes silent") + "</small></button>";
      h += '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>" +
        '<p class="hinweis">' + W("Bluetooth hinkt ~0,2 s hinterher – zum Live-Spielen den Kabelausgang nehmen.", "Bluetooth lags ~0.2 s – use the cable output for live playing.") + "</p>";
      const m = menue("<h3>🎧 Bluetooth</h3>" + h, a); menueArt = "btzs";
      const b = fokusId && m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b);
    });
  }
  /* Bildschirm-Tastatur (Pfeile/Drehregler + SEL oder Finger) */
  function tastatur(titel, start, fertig, geheim) {
    let txt = start || "", gross = false, sicht = !geheim;
    const REIHEN = ["1234567890", "qwertzuiop", "asdfghjklü", "yxcvbnmöä", "-_.@!?#&*+"];
    const zeichnen = fokusId => {
      const a = { zu: menueZu, ok: () => { menueZu(); fertig(txt); }, del: () => { txt = txt.slice(0, -1); zeichnen("del"); }, gr: () => { gross = !gross; zeichnen("gr"); }, sp: () => { txt += " "; zeichnen("sp"); }, eye: () => { sicht = !sicht; zeichnen("eye"); } };
      let h = '<h3>' + esc2(titel) + '</h3><div style="text-align:center;font:600 20px monospace;margin:4px 0 8px;padding:6px;border:1px solid #6a5030;border-radius:8px;min-height:30px">' + esc2(sicht ? txt : "•".repeat(txt.length)) + '<span style="opacity:.5">▏</span></div><div class="zyn-tast">';
      REIHEN.forEach((r, ri) => { h += '<div class="zt-reihe">'; [...r].forEach((c, ci) => { const z = gross ? c.toUpperCase() : c, id = "t" + ri + "_" + ci; h += '<button type="button" data-zm="' + id + '">' + esc2(z) + "</button>"; a[id] = () => { txt += z; zeichnen(id); }; }); h += "</div>"; });
      h += '<div class="zt-reihe"><button type="button" data-zm="gr">⇧</button><button type="button" data-zm="sp" class="zt-breit">␣</button><button type="button" data-zm="del">⌫</button>' + (geheim ? '<button type="button" data-zm="eye">👁</button>' : "") + '<button type="button" data-zm="ok" class="zt-ok">OK</button><button type="button" data-zm="zu">✕</button></div></div>';
      const m = menue(h, a); menueArt = "tastatur"; m.classList.add("zyn-tastatur"); m.style.width = "96vw"; m.style.maxWidth = "780px";
      const b = fokusId && m.querySelector('[data-zm="' + fokusId + '"]'); if (b) fokusSetzen(b);
    };
    zeichnen("t1_0");
  }
  /* Einstellungen (selten gebraucht) */
  const uebName = n => n <= 1 ? W("sofort (auf den nächsten Takt)", "instant (next bar)") : n <= 3 ? W("weich, 1 Takt Überleitung", "smooth, 1-bar bridge") : n <= 6 ? W("weich, 2 Takte Überleitung", "smooth, 2-bar bridge") : W("sehr weich, 3 Takte Überleitung", "very smooth, 3-bar bridge");
  function zpEinstellungen(fokusK) {
    if (gesperrt()) return;
    const zz = (id, t, w, u) => '<button type="button" data-zm="' + id + '">' + t + (w != null ? "<b>" + w + "</b>" : "") + (u ? "<small>" + u + "</small>" : "") + "</button>";
    const neu = id => () => { zpEinstellungen(id); };
    const a = { zu: menueZu, hilfe: zpHilfe, sicher: () => sicherMenue(), livemen: () => liveMenue(), mischer: () => mxMenue(), tour: () => { menueZu(); tourStart(); }, ueb: () => { const P = window.ImresPult, l = [1, 2, 4, 6, 8], v = P.uebergang(); P.uebergang(l[(l.findIndex(x => x >= v) + 1) % l.length] || 1); neu("ueb")(); }, beleg: () => belegMenue(), wlan: () => wlanMenue(false), bt: () => btMenue(false), btzs: () => btzsMenue(),
      leistung: () => { const l = ["voll", "mittel", "leicht", "spar"], n = l[(l.indexOf(leistung()) + 1) % l.length]; schreib("imres-lw-mittel", n === "mittel" ? "1" : "0"); schreib("imres-lw-leicht", n === "leicht" || n === "spar" ? "1" : "0"); schreib("imres-lw-spar", n === "spar" ? "1" : "0"); schreib("imres-zp-leistung-gewaehlt", "1"); zeige("⚡ " + LEISTUNG_NAME[n], null, W("lädt neu …", "reloading …")); setTimeout(() => location.reload(), 500); },
      hell: () => { const v = LED_STUFEN[(LED_STUFEN.indexOf(ledHell()) + 1) % LED_STUFEN.length]; schreib("imres-zp-hell", String(v)); ledMerk = ""; ledsMelden(); neu("hell")(); },
      looplen: () => { const l = [1, 2, 4, 8], v = l[(l.indexOf(loopTakte()) + 1) % l.length]; schreib("imres-zp-looplen", String(v)); neu("looplen")(); },
      ruhe: () => { const v = RUHE_STUFEN[(RUHE_STUFEN.indexOf(ruheSek()) + 1) % RUHE_STUFEN.length]; schreib("imres-zp-ruhe", String(v)); neu("ruhe")(); },
      bild: () => { schreib("imres-zp-bild", bildHinten() ? "0" : "1"); document.documentElement.classList.toggle("zyn-bb", bildHinten() && SEITE === "buehne"); neu("bild")(); },
      bildtakt: () => { const v = BT_STUFEN[(BT_STUFEN.indexOf(bildtakt()) + 1) % BT_STUFEN.length]; schreib("imres-zp-bildtakt", String(v)); if (!v) btFreigeben(); else btStart(); neu("bildtakt")(); },
      echo: () => { schreib("imres-zp-echo", lies("imres-zp-echo", "1") === "0" ? "1" : "0"); neu("echo")(); },
      zgleiste: () => { ZL.an = !ZL.an; schreib("imres-zg-leiste", ZL.an ? "1" : "0"); leisteKlasse(); if (ZL.an) leisteHolen(); neu("zgleiste")(); } };
    const m = menue("<h3>🛠 " + W("Einstellungen", "Settings") + '</h3><div class="reihe zyn-opt">' +
      zz("btzs", "🎧 Bluetooth", null, W("Musik zusätzlich an eine Box oder Anlage – der Kabelausgang spielt weiter", "music also to a speaker – the cable output keeps playing")) +
      zz("wlan", "📶 WLAN", null, W("Netz wählen und verbinden (für Updates und die Handy-Fernbedienung)", "pick and join a network (updates, phone remote)")) +
      zz("leistung", "⚡ " + W("Leistung: ", "Performance: "), LEISTUNG_NAME[leistung()], W("bei Rucklern sparsamer stellen – lädt neu", "go lighter if it stutters – reloads")) +
      (SEITE === "buehne" && window.ImresPult && window.ImresPult.uebergang ? zz("ueb", "🌊 " + W("Stimmungswechsel: ", "Mood change: "), uebName(window.ImresPult.uebergang()), W("wie lange eine neue Stimmung hinüberblendet", "how long a new mood takes to blend in")) : "") +
      zz("hell", "💡 " + W("Tastenlicht: ", "Button light: "), Math.round(ledHell() * 100) + " %") +
      zz("echo", "💬 " + W("Tasten-Echo im Menü: ", "Button echo in menus: "), lies("imres-zp-echo", "1") === "0" ? W("aus", "off") : W("an", "on"), W("oben kurz, was eine Taste auf der Seite darunter auslöst", "briefly at the top: what a button triggers on the page below")) +
      zz("zgleiste", "📊 " + W("„Was spielt gerade“-Leiste: ", "“Now playing” bar: "), ZL.an ? W("an", "on") : W("aus", "off"), W("oben: Takt, Handpan → Streichfett, Ton, Last, Auftritts-Modus – wie in jeder App", "top: clock, handpan → Streichfett, sound, load, performance mode")) +
      zz("ruhe", "💤 " + W("Bühnenbild nach: ", "Stage view after: "), ruheSek() ? ruheSek() + " s" : W("nie", "never"), W("ohne Eingabe spielt die Band im Bild", "with no input the band plays on screen")) +
      zz("bild", "🖼 " + W("Bühnenbild hinter dem Pult: ", "Stage behind the console: "), bildHinten() ? W("an", "on") : W("aus", "off"), W("kostet Rechenzeit", "costs processing time")) +
      zz("bildtakt", "🎞 " + W("Bewegung im Bild: ", "Motion on screen: "), bildtakt() ? bildtakt() + W(" Bilder/s", " fps") : W("voll (60 Bilder/s)", "full (60 fps)"), W("weniger Bilder = mehr Luft für den Ton (15 empfohlen)", "fewer frames = more room for the sound (15 recommended)")) +
      (SEITE === "buehne" ? zz("livemen", "🔁 " + W("Looper & Drop", "Looper & drop"), null, W("Loop-Länge, Quelle, Versatz, Drop-Anlauf", "loop length, source, offset, drop build-up")) : "") +
      zz("looplen", "⟳ " + W("Regler-Loop: ", "Knob loop: "), loopTakte() + W(" Takte", " bars"), W("ALT + Regler drücken: aufnehmen / Loop aus", "ALT + push knob: record / loop off")) +
      zz("mischer", "🎚 " + W("Mischer", "Mixer"), null, W("dB/%, Blendzeit, Mischungen A/B, Obergrenzen", "dB/%, fade time, mixes A/B, upper limits")) +
      zz("beleg", "🎛 " + W("Belegung ändern", "Change mapping"), null, W("Drehregler, Effekte und Tasten selbst belegen", "assign knobs, effects and buttons")) +
      zz("tour", "👋 " + W("Begrüßung noch einmal", "Show the welcome again"), null, W("die kurze Einführung zum Mitmachen", "the short hands-on intro")) +
      zz("sicher", "💾 " + W("Sicherung", "Backup"), null, W("Einstellungen auf der SD-Karte sichern / zurückholen", "save / restore settings on the SD card")) +
      zz("hilfe", "❔ " + W("Tastenbelegung", "Button map"), null) +
      '<button type="button" data-zm="zu">✕ ' + W("Fertig", "Done") + "</button></div>", a);
    menueArt = "einst"; if (fokusK) { const b = m.querySelector('[data-zm="' + fokusK + '"]'); if (b) fokusSetzen(b); }
  }

  /* ===================== 🥁 Beats: Step-Sequencer der Bühne (Mini-TR-8S) ===================== */
  const BEAT_REIHE = ["trommel", "ketten", "klopf", "schelle", "bass", "melodie", "floete", "rex"];
  const BEAT_NAME = { trommel: W("Trommel", "Drum"), ketten: W("Ketten", "Chains"), klopf: W("Klopfen", "Knock"), schelle: W("Schelle", "Bell"), bass: "Bass", melodie: W("Melodie", "Melody"), floete: W("Flöte", "Flute"), rex: "Rex" };
  const BEAT_SYM = { trommel: "🥁", ketten: "⛓", klopf: "✊", schelle: "🔔", bass: "🎸", melodie: "🎵", floete: "🪈", rex: "🐕" };
  const VAR = ["A", "B", "C", "D"]; /* Variationen 1–4 = Teile A–D */
  const BC = { mod: null, modBenutzt: false, s: 0, r: 0, folgen: true, teil: "A", ton: { bass: 0, melodie: 4, floete: 3, rex: 0 }, ablage: null, liveRec: false, padSchritt: null };
  const BP = () => window.ImresPult && window.ImresPult.beatsInfo ? window.ImresPult : null;
  function beatsInfo() { const P = BP(); return P ? P.beatsInfo() : null; }
  function beatsTeil(info) { info = info || beatsInfo(); if (!info) return "A"; if (BC.folgen) BC.teil = info.teil; if (!info.ablauf.includes(BC.teil) && !BC.folgen) BC.teil = info.ablauf[0] || "A"; return BC.teil; }
  function beatsFesthalten(info) {
    if (!BC.folgen) return; BC.folgen = false; BC.teil = info.teil; const P = BP();
    if (P.beatsLoop && !info.loop) { P.beatsLoop(BC.teil); zeige("🔁 " + W("Teil ", "Part ") + BC.teil + W(" läuft jetzt als Loop", " now loops"), null, W("Regler 4 drücken: Loop aus", "push knob 4: loop off")); }
  }
  const beatSpur = info => (info.spuren.find(x => x.id === BEAT_REIHE[BC.r]) || info.spuren[0]);
  function beatUmschalten(i, spurId) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; beatsFesthalten(info); const t = beatsTeil(info), sp = info.spuren.find(x => x.id === (spurId || BEAT_REIHE[BC.r])), d = P.beatsDaten(t); if (!sp || !d) return;
    const alt = d[sp.id][i], neu = alt >= 0 ? -1 : (sp.art === "an" ? 0 : Math.min(sp.zeilen - 1, BC.ton[sp.id] || 0));
    P.beatsSetzen(t, sp.id, i, neu); if (neu >= 0 && !info.laeuft) P.beatsAnschlag(sp.id, neu); zpZeichnen(true); ledsMelden();
  }
  function beatTon(d) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; const sp = beatSpur(info); if (sp.art === "an") return; beatsFesthalten(info);
    const t = beatsTeil(info), dat = P.beatsDaten(t), alt = dat[sp.id][BC.s], basis = alt >= 0 ? alt : (BC.ton[sp.id] || 0), neu = Math.max(0, Math.min(sp.zeilen - 1, basis + d));
    BC.ton[sp.id] = neu; P.beatsSetzen(t, sp.id, BC.s, neu); if (!info.laeuft) P.beatsAnschlag(sp.id, neu); zpZeichnen(true);
  }
  function beatSpurAendern(fn, meldung) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; beatsFesthalten(info); const t = beatsTeil(info), sp = beatSpur(info), d = P.beatsDaten(t)[sp.id];
    const neu = fn(d.slice(), sp); if (neu) { P.beatsSpur(t, sp.id, neu); zeige(BEAT_SYM[sp.id] + " " + BEAT_NAME[sp.id], null, meldung); zpZeichnen(true); ledsMelden(); }
  }
  function varWechseln(n) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; const t = VAR[n];
    BC.folgen = false; BC.teil = t; P.beatsLoop(t, true);
    zeige("🔁 Variation " + (n + 1) + " (" + W("Teil ", "part ") + t + ")", null, info.laeuft ? W("wechselt auf der nächsten Eins", "switches on the next downbeat") : ""); zpZeichnen(true); ledsMelden();
  }
  function varKopieren(n, nurSpur) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; const von = beatsTeil(info), nach = VAR[n]; if (von === nach) return;
    const d = P.beatsDaten(von), sp = beatSpur(info);
    (nurSpur ? [sp.id] : Object.keys(d)).forEach(k => P.beatsSpur(nach, k, d[k]));
    zeige("📋 " + (nurSpur ? BEAT_SYM[sp.id] + " " + BEAT_NAME[sp.id] : W("Ganzes Pattern", "Whole pattern")) + " → Variation " + (n + 1), null, W("von Teil ", "from part ") + von + W(" nach ", " to ") + nach); zpZeichnen(true); ledsMelden();
  }
  function beatPad(r) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return; if (r != null) BC.r = r;
    const sp = r != null ? (info.spuren.find(x => x.id === BEAT_REIHE[r]) || beatSpur(info)) : beatSpur(info), wert = sp.art === "an" ? 0 : (BC.ton[sp.id] || 0);
    const hit = P.beatsAnschlag(sp.id, wert); padBlitz(BEAT_REIHE.indexOf(sp.id));
    if (BC.liveRec && hit && info.laeuft) { const d = P.beatsDaten(hit.teil); if (d && d[sp.id] && d[sp.id][hit.schritt] < 0) { P.beatsSetzen(hit.teil, sp.id, hit.schritt, wert); if (BC.pads) setTimeout(() => zpZeichnen(true), 30); } }
  }
  /* Pad-Ansicht: 8 Pads zum Einspielen, darunter das Raster klein – was wann spielt, antippen nimmt es raus */
  BC.pads = lies("imres-zb-pads", "1") === "1";
  const PAD_FARBE = { trommel: "#ffc830", ketten: "#f0dca0", klopf: "#ff7a20", schelle: "#fff8ec", bass: "#ff2a5a", melodie: "#30ff70", floete: "#ff9a80", rex: "#b04ad0" };
  /* Blitz: zwei Klassen im Wechsel starten die Animation neu – ohne erzwungenes Layout (void offsetWidth kostete bei jedem Schritt) */
  function padBlitz(r) { const el = zpEl && zpEl.querySelector('[data-zb-pad="' + r + '"]'); if (!el) return; const b = el.classList.contains("blitz") ? "blitz2" : "blitz"; el.classList.remove("blitz", "blitz2"); el.classList.add(b); }
  function padsUmschalten() { BC.pads = !BC.pads; schreib("imres-zb-pads", BC.pads ? "1" : "0"); zpZeichnen(true); ledsMelden(); }
  function beatsPadsHTML() {
    const info = beatsInfo(); if (!info) return "";
    const pads = BEAT_REIHE.map((id, r) => { const sp = info.spuren.find(x => x.id === id); if (!sp) return "";
      return '<div class="zb-pad' + (r === BC.r ? " cur" : "") + (sp.stumm ? " stumm" : "") + '" data-zb-pad="' + r + '" style="--p:' + PAD_FARBE[id] + '"><span>' + BEAT_SYM[id] + "</span><b>" + BEAT_NAME[id] + "</b><small>" + (r < 4 ? "F" + (r + 1) : "") + "</small></div>"; }).join("");
    return '<div class="zb-padsbox"><div class="zb-pads">' + pads + "</div>" + beatsHTML(true) + "</div>";
  }
  /* Tasten auf der Beats-Seite (true = erledigt) */
  function beatsTaste(name) {
    if (zpSeite !== "beats") return false;
    const info = beatsInfo(); if (!info) return false; const n = info.takt;
    if (/^F[1-4]$/.test(name) && BC.pads && !BC.mod && !alt) return true; /* Pads: läuft über „Drücken“ */
    if (/^F[1-4]$/.test(name)) { const f = +name[1] - 1;
      if (BC.mod) { BC.modBenutzt = true; varKopieren(f, BC.mod === "ZS3"); }
      else if (alt) varWechseln(f); else beatUmschalten(Math.floor(BC.s / 4) * 4 + f);
      return true; }
    switch (name) {
      case "CTRL": case "ZS3": if (BC.modBenutzt) { BC.modBenutzt = false; return true; } return false;
      case "LEFT": case "RIGHT":
        if (alt) { const r = name === "LEFT" ? -1 : 1; beatSpurAendern(d => d.map((_, i) => d[(i - r + d.length) % d.length]), r < 0 ? W("nach links verschoben", "shifted left") : W("nach rechts verschoben", "shifted right")); return true; }
        BC.s = (BC.s + (name === "LEFT" ? -1 : 1) + n) % n; zpZeichnen(true); ledsMelden(); return true;
      case "UP": case "DOWN":
        if (alt) {
          if (name === "UP") { const P = BP(), t = beatsTeil(info), sp = beatSpur(info); BC.ablage = P.beatsDaten(t)[sp.id].slice(); zeige("📋 " + BEAT_NAME[sp.id], null, W("kopiert – ALT + ▼ fügt ein", "copied – ALT + ▼ pastes")); }
          else if (BC.ablage) beatSpurAendern(d => d.map((_, i) => { const v = BC.ablage[i]; return v == null ? -1 : v; }), W("eingefügt", "pasted"));
          return true;
        }
        BC.r = (BC.r + (name === "UP" ? -1 : 1) + BEAT_REIHE.length) % BEAT_REIHE.length; zpZeichnen(true); ledsMelden(); return true;
      case "SEL": if (alt) beatSpurAendern(d => d.map(() => -1), W("geleert", "cleared")); else beatUmschalten(BC.s); return true;
      case "PAD": return !alt; /* läuft über „Drücken“ – ohne Verzögerung; ALT+PAD: zurück */
      case "REC": BC.liveRec = !BC.liveRec; zeige(BC.liveRec ? "⏺ " + W("Live-Aufnahme an", "Live record on") : "⏹ " + W("Live-Aufnahme aus", "Live record off"), null, BC.liveRec ? W("PAD spielt die Spur und setzt den Schritt", "PAD plays the track and sets the step") : ""); zpZeichnen(true); ledsMelden(); return true;
    }
    return false;
  }
  /* Regler auf der Beats-Seite (Bank A) */
  function beatsRegler() {
    const info = beatsInfo(); if (!info) return [];
    const sp = beatSpur(info), t = beatsTeil(info), ab = [...new Set(info.ablauf)], dat = BP().beatsDaten(t) || {};
    const wert = (dat[sp.id] || [])[BC.s];
    return [
      { name: W("↔ Schritt", "↔ Step"), lo: 0, hi: info.takt - 1, schritt: 1, lies: () => BC.s, setz: v => { BC.s = v; ledsMelden(); }, text: v => (v + 1) + " / " + info.takt, druck: "", aktion: () => beatUmschalten(BC.s), drucktext: W("drücken: setzen", "push: set") },
      { name: W("↕ Spur", "↕ Track"), lo: 0, hi: BEAT_REIHE.length - 1, schritt: 1, lies: () => BC.r, setz: v => { BC.r = v; ledsMelden(); }, text: v => BEAT_SYM[BEAT_REIHE[v]] + " " + BEAT_NAME[BEAT_REIHE[v]], aktion: () => { BP().beatsStumm(BEAT_REIHE[BC.r]); zpZeichnen(true); }, drucktext: W("drücken: stumm", "push: mute") },
      sp.art === "an" ? { name: W("🎵 Tonhöhe", "🎵 Pitch"), lo: 0, hi: 1, schritt: 0, lies: () => 0, setz: () => {}, text: () => "–", drucktext: "" }
        : { name: W("🎵 Tonhöhe", "🎵 Pitch"), lo: 0, hi: sp.zeilen - 1, schritt: 1, lies: () => wert >= 0 ? wert : (BC.ton[sp.id] || 0), setz: v => beatTon(v - (wert >= 0 ? wert : (BC.ton[sp.id] || 0))), text: v => (wert >= 0 ? "" : "(") + W("Stufe ", "step ") + (v + 1) + (wert >= 0 ? "" : ")"), aktion: () => { BP().beatsSetzen(t, sp.id, BC.s, -1); zpZeichnen(true); }, drucktext: W("drücken: löschen", "push: clear") },
      { name: W("📄 Teil", "📄 Part"), lo: 0, hi: ab.length, schritt: 1, lies: () => BC.folgen ? 0 : Math.max(0, ab.indexOf(BC.teil)) + 1,
        setz: v => { if (v === 0) BC.folgen = true; else { BC.folgen = false; BC.teil = ab[v - 1]; if (info.loop) BP().beatsLoop(BC.teil); } },
        text: v => v === 0 ? W("folgt (", "follows (") + t + ")" : W("Teil ", "part ") + ab[v - 1] + (info.loop ? " 🔁" : ""),
        aktion: () => { const P = BP(); if (info.loop) { P.beatsLoop(null); BC.folgen = true; zeige("▶ " + W("Ablauf wie vorher", "Original order")); } else { BC.folgen = false; BC.teil = t; P.beatsLoop(t); zeige("🔁 " + W("Teil ", "Part ") + t + " Loop"); } zpZeichnen(true); },
        drucktext: info.loop ? W("drücken: Loop aus", "push: loop off") : W("drücken: als Loop", "push: loop it") }
    ];
  }
  function beatsKopf() {
    const info = beatsInfo(); if (!info) return '<div class="zp-gruppe"><span>🥁 Beats</span></div>';
    const t = beatsTeil(info);
    const vars = VAR.map((p, i) => '<button type="button" class="zb-var' + (p === t ? " an" : "") + (info.naechsterLoop === p ? " vor" : "") + (info.belegt && info.belegt[p] ? " voll" : "") + '" data-zb-var="' + i + '">' + (i + 1) + "</button>").join("");
    return '<div class="zp-gruppe"><span>🥁 ' + W("Teil ", "Part ") + t + (info.loop ? " 🔁" : BC.folgen ? " · " + W("folgt", "follows") : "") + (info.stimmung ? " · " + W("Stimmung", "mood") : "") + '</span><span class="zb-vars">Var ' + vars + "</span>" +
      '<span class="zb-knoepfe"><button type="button" data-zb-rec="1" class="' + (BC.liveRec ? "an" : "") + '">⏺ ' + W("Aufnahme", "Record") + '</button><button type="button" data-zb-ansicht="1">' + (BC.pads ? "▦ " + W("Raster", "Grid") : "🥁 Pads") + "</button>" + (BC.pads && BP() && BP().padLaut ? '<button type="button" data-zb-padlaut="1">🔊 ' + Math.round(BP().padLaut() * 100) + " %</button>" : "") + "</span></div>";
  }
  /* Bank B auf der Beats-Seite: Hüllkurve und Lautstärke der gewählten Spur */
  function beatsHuelleRegler() {
    const P = BP(), info = beatsInfo(); if (!P || !info || !P.huelle) return [];
    const sp = beatSpur(info), h = () => P.huelle()[sp.id] || {}, nm = BEAT_SYM[sp.id] + " ";
    const ms = v => v >= 1000 ? (v / 1000).toFixed(1).replace(".", ",") + " s" : v + " ms";
    return [
      { name: nm + "Attack", lo: 0, hi: 800, schritt: 10, lies: () => h().a || 0, setz: v => P.huelle(sp.id, v, null), text: v => v ? ms(v) : W("sofort", "instant"), aktion: () => P.huelle(sp.id, 0, null), drucktext: W("drücken: sofort", "push: instant") },
      { name: nm + "Decay", lo: 0, hi: 3000, schritt: 25, lies: () => h().d || 0, setz: v => P.huelle(sp.id, null, v), text: v => v ? ms(v) : W("natürlich", "natural"), aktion: () => P.huelle(sp.id, null, 0), drucktext: W("drücken: natürlich", "push: natural") },
      { name: nm + W("Lautstärke", "Volume"), lo: 0, hi: 9, schritt: 1, lies: () => P.beatsVol(sp.id) || 0, setz: v => P.beatsVol(sp.id, v), text: v => Math.round(v / 9 * 100) + " %", aktion: () => { P.beatsStumm(sp.id); zpZeichnen(true); }, drucktext: W("drücken: stumm", "push: mute") },
      { name: W("🎲 Variation", "🎲 Variation"), lo: 0, hi: 10, schritt: 1, lies: () => P.beatsVariation() || 0, setz: v => P.beatsVariation(v), text: v => v ? v * 10 + " %" : W("genau", "exact"), aktion: () => P.beatsVariation(0), drucktext: W("drücken: genau", "push: exact") }
    ];
  }
  function beatsHTML(klein) {
    const P = BP(), info = beatsInfo(); if (!P || !info) return '<div class="zb-leer">⏳ ' + W("Bühne lädt …", "Stage loading …") + "</div>";
    if (BC.pads && !klein) return beatsPadsHTML();
    const t = beatsTeil(info), dat = P.beatsDaten(t) || {}, n = info.takt;
    let h = '<div class="zb' + (klein ? " klein" : "") + '" style="--n:' + n + '">';
    BEAT_REIHE.forEach((id, r) => {
      const sp = info.spuren.find(x => x.id === id); if (!sp) return; const d = dat[id] || [];
      const hk = (P.huelle && P.huelle()[id]) || {};
      h += '<button type="button" class="zb-name' + (r === BC.r ? " cur" : "") + (sp.stumm ? " stumm" : "") + '" data-zb-r="' + r + '">' + BEAT_SYM[id] + (klein ? "" : " " + BEAT_NAME[id]) + (hk.a || hk.d ? '<i class="zb-h">◢</i>' : "") + "</button>";
      for (let i = 0; i < n; i++) {
        const v = d[i], an = v >= 0, txt = an && sp.art !== "an" ? v + 1 : "";
        h += '<button type="button" class="zb-z' + (an ? " an" : "") + (i % 4 === 0 ? " eins" : "") + (r === BC.r && i === BC.s ? " cur" : "") + (sp.stumm ? " stumm" : "") + '" data-zb-r="' + r + '" data-zb-s="' + i + '" style="' + (klein ? "--f:" + PAD_FARBE[id] + ";" : "") + (an && sp.art !== "an" ? "--h:" + (.35 + .65 * v / Math.max(1, sp.zeilen - 1)) : "") + '">' + txt + "</button>";
      }
    });
    h += "</div>";
    return h;
  }
  /* Lauflicht ohne alles neu zu zeichnen */
  setInterval(() => {
    if (zpSeite !== "beats" || zpRuhe || !zpEl) return; const info = beatsInfo(); if (!info) return;
    const s = info.laeuft && beatsTeil(info) === info.teil ? info.schritt : -1;
    $$(".zb-z", zpEl).forEach(z => z.classList.toggle("kopf", +z.dataset.zbS === s));
    if (BC.pads && s >= 0 && s !== BC.letzterS) { const dat = BP().beatsDaten(info.teil) || {}; BEAT_REIHE.forEach((id, r) => { const d = dat[id]; const sp = info.spuren.find(x => x.id === id); if (d && d[s] >= 0 && sp && !sp.stumm) padBlitz(r); }); }
    BC.letzterS = s;
  }, 30);
  /* ----- Zeichnen ----- */
  function zpZeichnen(sofort) {
    if (!zpEl) return;
    const blatt = zpAufbauen(), z = pz() || {}, d = zpDef(zpSeite), n = zpListe.length, bi = zpBlatt[zpSeite] || 0;
    const L = window.ImresPult && window.ImresPult.listen ? window.ImresPult.listen() : null;
    let status;
    if (SEITE === "welten") { const a = $(".welt.an"); status = (a ? "▶ <b>" + esc2(kurzName(a.querySelector(".nm") || a)) + "</b>" : "■ " + W("still", "silent")); }
    else { const sn = z.stimmung && L ? teil(L.namen.st[z.stimmung] || z.stimmung, "")[1] : "–", kn = z.kulLaeuft && L && z.kulisse !== "keine" ? teil(L.namen.kul[z.kulisse] || z.kulisse, "")[1] : W("kein Hintergrund", "no backdrop");
      status = (z.laeuft ? "▶ <b>" + esc2(sn) + "</b>" : "■ " + esc2(sn)) + " · 🌲 " + esc2(kn) + " · ♩ " + Math.round(z.tempoJetzt || z.tempo || 0) + (OPT.takt === "slave" && tempoMidi ? " ⇄" : OPT.takt === "master" ? " ⇉" : ""); }
    status = lastAnzeige() + status + (autoModus !== "aus" ? " · 🤖" : "") + (BEGL.an && SEITE === "buehne" ? " · 🎹" : "");
    status += (OPT.tonartAn ? " · 🎼 " + esc2(tonartName()) : "") + (aufnahmeAn ? ' · <span class="rec">⏺ <span class="zp-recz">' + (aufSeit ? zeitText((Date.now() - aufSeit) / 1000) : "REC") + "</span></span>" : "") + (SCHLAF.bis ? ' · <span class="zp-schlaf">' + schlafText() + "</span>" : "") + (SEITE === "buehne" && ablaufStand.an && ablaufStand.jetzt >= 0 ? " · 📜 " + (ablaufStand.jetzt + 1) + "/" + ablaufStand.n : "") + (SPERRE ? ' · <span class="zp-sperre">🔒</span>' : "") + (alt ? ' · <span class="alt">ALT</span>' : "");
    const tabs = ZP_SEITEN.map(s => '<button type="button" class="zp-tab' + (s.id === zpSeite ? " an" : "") + '" data-zp-tab="' + s.id + '" style="--f:' + s.farbe + '"><span class="zp-sym">' + s.sym + "</span> " + s.name + "</button>").join("");
    const kach = Array.from({ length: 8 }, (_, i) => { const it = blatt[i];
      const f = '<span class="zp-f' + (i < 4 ? "" : " alt") + '">' + (i < 4 ? "" : "ALT ") + "F" + (i % 4 + 1) + "</span>";
      if (!it) return '<div class="zp-k leer">' + f + "</div>";
      return '<button type="button"' + (it.halten ? ' data-halten="' + it.halten + '"' : "") + ' class="zp-k' + (it.an ? " an" : "") + (it.vor ? " vor" : "") + (it.fav ? " fav" : "") + (i === zpCursor ? " cur" : "") + (it.p != null ? " lauf" : "") + '" data-zp-k="' + i + '" style="--k:' + kachelFarbe(it) + (it.p != null ? ";--p:" + it.p + "%" : "") + '">' + f + (it.fav ? '<span class="zp-stern">★</span>' : "") + (it.still ? '<span class="zp-still" title="' + W("mit Stille", "brings a hush") + '">🤫</span>' : "") + kachelBild(it, it.sym || d.sym) + (it.an && SEITE === "buehne" && z.laeuft ? '<span class="zp-eq"><i></i><i></i><i></i></span>' : "") + '<span class="zp-n">' + esc2(it.name) + "</span>" + (it.vor && !it.info ? '<span class="zp-v">' + W("am Taktende", "at bar end") + "</span>" : "") + (it.info ? '<span class="zp-v zp-dauer">' + esc2(it.info) + "</span>" : "") + "</button>"; }).join("");
    const gr = blatt[0] ? blatt[0].gruppe : (SEITE === "buehne" && !(window.ImresPult && window.ImresPult.listen) ? "⏳ " + W("Bühne lädt …", "Stage loading …") + " " + Math.round(performance.now() / 1000) + " s" : "");
    const kopf = '<div class="zp-gruppe"><span data-zp-gruppe="1">' + esc2(gr || d.name) + (zpGruppen.length > 1 ? ' <small>▸ ' + W("ALT + ▲ ▼: andere Gruppe", "ALT + ▲ ▼: other group") + "</small>" : "") + "</span>" + (n > 1 ? '<span class="zp-blatt"><button type="button" data-zp-blatt="-1">◀</button>' + (n <= 9 ? Array.from({ length: n }, (_, i) => "<i" + (i === bi ? ' class="an"' : "") + "></i>").join("") : "<em>" + (bi + 1) + " / " + n + "</em>") + '<button type="button" data-zp-blatt="1">▶</button></span>' : "") + "</div>";
    const bk = mischAktiv() ? "MIX" : spurAktiv() ? "SPUR" : SEITE === "welten" ? (bank ? "B" : "A") : bankName(), bf = BANK_FARBE[bk] || BANK_FARBE.A;
    const regler = zpRegler().map((r, i) => { const w = zpWert(r);
      const L = LOOPS[loopSchluessel(r)], lz = L ? (L.phase === "spielt" ? ' <em class="lp">⟳</em>' : ' <em class="rec">●</em>') : "";
      return '<div class="zp-r" data-zp-r="' + i + '"><span class="zp-rn">' + esc2(r.name) + lz + '</span><i><b style="width:' + Math.round(w.anteil * 100) + '%"></b></i><span class="zp-rv"><span>' + esc2(w.text) + "</span><small>" + mxDruckText(i, r) + "</small></span></div>"; }).join("");
    const t = (k, txt, farbe) => '<button type="button" data-zp-taste="' + k + '"' + (ZB.tasten[(alt ? "ALT+" : "") + k] === "aufnahme" && !(zpSeite === "beats" && k === "REC") ? ' data-halten="aufnahme"' : "") + ' style="--c:' + (farbe || "#e0a046") + '"><i></i><b>' + k + "</b> " + txt + "</button>";
    const kurz = k => { const id = ZB.tasten[k]; if (!id || id === "nichts") return ""; if (SEITE === "welten" && { play: "▶/❚❚", passiert: "🎭", stille: "⏳" }[id]) return t(k, { play: "▶/❚❚", passiert: "🎭", stille: "⏳" }[id], aktFarbe(id)); return t(k, (ZP_AKT[id] || ZP_AKT.nichts)[1], aktFarbe(id)); };
    const fuss = ["PLAY", "STOP", "PAD", "REC", "TEMPO", "CTRL"].map(k => zpSeite === "beats" && k === "PAD" ? t("PAD", "live", "#ff9a40") : zpSeite === "beats" && k === "REC" ? t("REC", BC.liveRec ? "⏺ LIVE" : "⏺", "#ff1a30") : zpSeite === "beats" && k === "CTRL" ? t("CTRL", W("halten: kopieren", "hold: copy"), "#ffe0a0") : kurz(k)).join("") + t("MIXER", bk, bf) + t("MENU", "☰", "#ffcf50");
    /* Vier Teile statt einer Wand aus HTML (seit 1.33): Kopf (Reiter + Status), Mitte (Kacheln/Mischer/Beats/Raum),
       Regler und Fuß. Jeder Teil ist genau ein Element – beim Tippen wird nur der Teil ersetzt, der sich geändert hat.
       Vorher wurde das ganze Pult bei jeder Kleinigkeit neu aufgebaut (rund 60 Elemente samt Tasten-Reihe), obwohl
       meist nur eine Kachel anders aussah; das ist das „Blinken“, das es nie geben soll. */
    const teile = ['<div class="zp-kopf">' + tabs + '<span class="zp-status">' + status + "</span></div>",
      (panelAktiv() ? '<div class="zp-mitte" style="--f:' + bf + '">' + mischHTML() + "</div>" : zpSeite === "beats" ? '<div class="zp-mitte" style="--f:' + d.farbe + '">' + beatsKopf() + beatsHTML() + "</div>" : zpSeite === "raum" && SEITE === "welten" ? '<div class="zp-mitte zr-m" style="--f:' + d.farbe + '">' + raumHTML() + "</div>" : '<div class="zp-mitte" style="--f:' + d.farbe + '">' + kopf + '<div class="zp-kacheln">' + kach + "</div></div>"),
      '<div class="zp-regler" style="--b:' + bf + '"><div class="zp-bank">⟲ ' + W("Bank ", "Bank ") + bk + (SEITE !== "welten" && !spurAktiv() && (mischAktiv() || !(zpSeite === "beats" && bank < 2) && !(zpSeite === "live" && bank < 2)) ? '<small>' + W("drücken+drehen ⇄", "push+turn ⇄") + "</small>" : "") + "</div>" + regler + "</div>",
      '<div class="zp-fuss">' + fuss + "</div>"];
    const html = teile.join("");
    if (html === zpMerk || (zpZeiger && !sofort)) return;
    zpMerk = html;
    if (zpTeile.length !== teile.length || zpEl.children.length !== teile.length) { zpEl.innerHTML = html; }
    else for (let i = 0; i < teile.length; i++) if (teile[i] !== zpTeile[i]) zpEl.children[i].outerHTML = teile[i];
    zpTeile = teile;
    pulsSync(true); tourKlassen();
  }
  function mxDruckText(i, r) {
    if (mischAktiv()) { const k = mixKeys()[panelReihe() * 4 + i]; if (MX_QUELLEN.includes(k)) return W("drücken: stumm · lang: Solo", "push: mute · hold: solo"); if (MX_STUMMBAR.includes(k)) return W("drücken: stumm", "push: mute"); }
    return r.drucktext || DRUCK_TEXT[r.druck] || "";
  }
  function mischHTML() {
    const rs = panelListe(), farben = ["#ffc830", "#80ffb0", "#ff9a80", "#ff7a20"], reihe = panelReihe(), sp = spurAktiv(), ks = sp ? [] : mixKeys();
    const om = sp && ortFenster() && window.ImresPult.ortMix ? window.ImresPult.ortMix() : null;
    const wm = sp && SEITE === "welten" ? wMix() : null;
    const titel = wm ? "🎛 " + (wm.welt ? wm.welt.sym + " " + wm.welt.name + (wm.laeuft ? "" : W(" (still)", " (silent)")) : W("Klangwelt – erst eine wählen", "Soundscape – choose one first")) + (spurSeiten() > 1 ? " " + (spurSeite + 1) + "/" + spurSeiten() : "") : sp ? "🎛 " + (om ? W("Ort: ", "Place: ") + teil(om.name || "", "")[1] + (om.schichten.length ? "" : W(" – kein Ort gewählt", " – no place")) : W("Stimmung", "Mood")) + (spurSeiten() > 1 ? " " + (spurSeite + 1) + "/" + spurSeiten() : "") : "🎚 " + W("Mischpult", "Mixer");
    const tipp = sp ? W("ALT + drehen: untere Reihe · ◀ ▶ mehr · drücken: stumm · ZS3: zu", "ALT + turn: lower row · ◀ ▶ more · push: mute · ZS3: close")
      : MX.solo && ZP_PARAM[MX.solo] ? "🎧 Solo: " + ZP_PARAM[MX.solo].name + " · " + W("halten: Solo aus", "hold: solo off")
      : W("tippen: sanft aus/an · halten: Solo · ziehen: Pegel · ◀ ▶ A/B", "tap: fade · hold: solo · drag: level · ◀ ▶ A/B");
    const ab = sp ? "" : '<span class="zp-ab">' + ["A", "B"].map(x => '<button type="button" data-mx-ab="' + x + '"' + (mxAbAkt() === x ? ' class="an"' : "") + ">" + MX_AB_NAME[x] + "</button>").join("") + '<button type="button" data-mx-menue="1" title="' + W("Mischer-Einstellungen", "Mixer settings") + '">⚙</button></span>';
    return '<div class="zp-gruppe"><span>' + titel + ' <small>▸ ' + tipp + '</small></span>' + ab + '</div><div class="zp-mfs zwei' + (sp ? "" : " mx") + '">' +
      rs.map((r, i) => { const w = zpWert(r), leer = r === ZP_PARAM.nichts, k = ks[i], f = k ? mxFarbe(k) : farben[i % 4];
        const st = k && MX.stumm[k] != null, so = k && MX.solo === k, g = k && MX.grenze[k] != null ? MX.grenze[k] : null, nm = k && MX_NORMAL[k] != null ? MX_NORMAL[k] : null;
        const marke = (v, kl) => v == null || leer ? "" : '<' + kl + ' style="bottom:' + (Math.max(0, Math.min(1, proz(v, r.lo, r.hi))) * 100).toFixed(1) + '%"></' + kl + ">";
        const bl = k && mxBlend[k] ? (mxBlend[k].ziel > r.lies() ? " ↗" : " ↘") : "";
        return '<div class="zp-mf' + ((i >> 2) === reihe ? " aktiv" : "") + (leer ? " leer" : "") + (st ? " stumm" : "") + (so ? " solo" : "") + '" data-zp-mf="' + i + '" style="--m:' + f + '"><span>' + (i > 3 ? "ALT " : "") + (i % 4 + 1) + (so ? " 🎧" : "") + (g != null ? " 🔒" : "") + bl + "</span>" +
          '<div class="mfb"><i class="fd"><b style="height:' + (leer ? 0 : Math.round(w.anteil * 100)) + '%"></b>' + marke(nm, "u") + marke(g, "s") + "</i>" + ((sp ? r.wBett == null : !MX_MESS[mxGruppe(k)]) || leer ? "" : '<i class="pm"><b></b></i>') + "</div>" +
          "<strong>" + esc2(leer ? "–" : r.name) + "</strong><em>" + esc2(leer ? "" : w.text) + "</em></div>"; }).join("") + "</div>";
  }
  const dimm = (h, f) => { const n = parseInt(String(h).slice(1, 7), 16) || 0, c = x => Math.round(x * f).toString(16).padStart(2, "0"); return "#" + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255); };
  const ALT_FARBE = "#b04ad0";   /* wärmeres Violett (176, 74, 208) wie im Bild – #c040ff war blaustichig (Regel: kein Blau) */
  /* Farbe einer Tasten-Aktion – dieselbe wie auf dem Bildschirm */
  function aktFarbe(id) {
    const i = ZP_SEITEN.findIndex(x => x.id === zpSeite);
    if (id === "seite_vor") return ZP_SEITEN[(i + 1) % ZP_SEITEN.length].led;
    if (id === "seite_zurueck") return ZP_SEITEN[(i + ZP_SEITEN.length - 1) % ZP_SEITEN.length].led;
    if (id === "bank") return BANK_FARBE[BANKEN[(bank + 1) % BANKEN.length]];
    if (id === "mischer") return BANK_FARBE.MIX;
    if (id === "mixab") return mxAbAkt() === "B" ? "#d090ff" : "#ffc830";
    if (id === "beats") return "#ff9a40";
    if (id === "spurmix") return "#ff9a80";
    if (id === "loop") return "#ff9a80";
    if (id === "drop") return "#ff9a40";
    return { play: "#30ff70", stop: "#ff1a30", passiert: "#ff6a10", stille: "#fff4e0", neubesetzen: "#ffc830", sprechen: "#f0dca0", zuhoeren: "#30d050", vorschlag_weg: "#ffc830", mischung_als_satz: "#3dd68c", aufnahme: "#ff1a30", takt: "#d8d0c0", hg: "#80ffb0", fx_aus: "#fff8ec",
      filterzu: BANK_FARBE.FX, filterhoch: BANK_FARBE.FX, echowurf: BANK_FARBE.FX, stotter: BANK_FARBE.GLITCH, rueckwaerts: BANK_FARBE.GLITCH, bandstop: BANK_FARBE.GLITCH, crushhalt: BANK_FARBE.GLITCH, tap: "#ffc830", autopilot: "#b04ad0", set_weiter: "#ffe0a0", set_zurueck: "#ffe0a0" }[id] || "#000000";
  }
  function aktAktiv(id) {
    const z = pz() || {};
    if (id === "play") return SEITE === "welten" ? !!$(".welt.an") : !!z.laeuft;
    if (id === "aufnahme") return aufnahmeAn;
    if (id === "mischer") return mischAktiv();
    if (id === "beats") return zpSeite === "beats";
    if (id === "spurmix") return spurAktiv();
    if (id === "neubesetzen") return !!z.neuBesetzen;
    if (id === "hg") return !!z.kulLaeuft;
    if (id === "autopilot") return autoModus !== "aus";
    if (HALTEN[id]) return Object.values(gehalten).includes(id);
    return false;
  }
  /* ----- Bühnenbild: als Hintergrund des Pults und als Ruhebild nach ein paar Sekunden ohne Eingabe ----- */
  let zpLetzte = Date.now(), zpRuhe = false, zpRuheEl = null, zpWeck = null, zpRuheHtml = "";
  const RUHE_STUFEN = [10, 30, 60, 0];
  const ruheSek = () => { const v = +lies("imres-zp-ruhe", "10"); return RUHE_STUFEN.includes(v) ? v : 10; };
  const bildHinten = () => lies("imres-zp-bild", "0") === "1";
  /* Aufwecken aus dem Ruhebild: der weckende Tipp / Dreh / Tastendruck holt nur das Pult zurück und löst nichts aus.
     Beim Touch kommen nach dem Aufwecken noch pointerup und click – die landen sonst auf der Kachel darunter. */
  let zpWachBis = 0, zpWachZeiger = false;
  function zpAktiv(zeiger) { zpLetzte = Date.now(); if (zpRuhe) { zpRuheAus(); zpWachBis = performance.now() + 700; if (zeiger) zpWachZeiger = true; return true; } return false; }
  ["pointerdown", "pointerup", "pointercancel", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "touchstart", "touchend", "touchmove"].forEach(typ => window.addEventListener(typ, e => {
    if (!zpWachZeiger && performance.now() >= zpWachBis) return;
    if (e.target === zpRuheEl && typ === "pointerdown") return;   /* der weckende Tipp selbst */
    if (typ === "pointerup" || typ === "pointercancel" || typ === "touchend") { zpWachZeiger = false; zpWachBis = Math.max(zpWachBis, performance.now() + 400); }
    if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
  }, { capture: true, passive: false }));
  /* ===================== 🧭 Raum (Klangwelten): wo steht welches Geräusch? =====================
     Draufsicht: du in der Mitte, vorn ist oben. Jede Schicht (Teppich) und jede Geräuschart der Welt steht an ihrem Platz –
     ziehen verschiebt sie, nah = lauter und klarer, fern = leiser, dumpfer und halliger. Erklingt ein Geräusch, zieht ein Ring. */
  const RM = { wahl: 0, raf: 0, zieh: null, cache: null, cacheT: 0, pegel: [], letzt: 0, schreib: 0 };
  const rmDaten = () => { const a = WA(); if (!a || !a.raum) return null; const j = performance.now(); if (j - RM.cacheT > 150) { try { RM.cache = a.raum(); } catch (_) { RM.cache = null; } RM.cacheT = j; } return RM.cache; };
  const rmListe = d => d ? d.betten.map(b => Object.assign({ typ: "b", key: b.i, farbe: WB_BAND[b.i % WB_BAND.length] }, b)).concat(d.arten.map(e => Object.assign({ typ: "e", key: e.art, farbe: "#f0c060" }, e))) : [];
  const rmAkt = () => { const l = rmListe(rmDaten()); if (!l.length) return null; RM.wahl = Math.max(0, Math.min(l.length - 1, RM.wahl)); return l[RM.wahl]; };
  function rmSetzen(it, w) { const a = WA(); if (!a || !it) return; a.raumSetzen(it.typ, it.key, w); RM.cacheT = 0; }
  const rmAz = az => { az = ((az % 360) + 360) % 360; return az > 180 ? az - 360 : az; };
  function rmRichtung(az) {
    const a = rmAz(az), n = Math.abs(a), seite = a < 0 ? W("links", "left") : W("rechts", "right");
    const t = n < 15 ? W("vorn", "front") : n > 165 ? W("hinten", "behind") : n < 60 ? seite + W(" vorn", " front") : n <= 120 ? seite : seite + W(" hinten", " behind");
    return t + " " + Math.round(Math.abs(a)) + "°";
  }
  const rmFerne = d => (d < .15 ? W("ganz nah", "very close") : d < .33 ? W("nah", "close") : d < .55 ? W("mittel", "medium") : d < .78 ? W("fern", "far") : W("weit weg", "far away")) + " · " + Math.round(1 + d * 29) + " m";
  const RAUM_REGLER = [
    { name: W("👆 Auswahl", "👆 Select"), lo: 0, get hi() { return Math.max(0, rmListe(rmDaten()).length - 1); }, schritt: 1, lies: () => RM.wahl, setz: v => { RM.wahl = Math.round(v); },
      text: () => { const it = rmAkt(); return it ? (it.typ === "e" ? it.sym + " " : "🌿 ") + it.name : W("erst eine Welt starten", "start a soundscape"); },
      aktion: () => { const it = rmAkt(); if (it) { rmSetzen(it, null); zeige("↺ " + it.name, null, W("Platz zurück auf Standard", "position back to default")); } }, drucktext: W("drücken: Standard", "push: default") },
    { name: W("🧭 Richtung", "🧭 Direction"), lo: -360, hi: 360, schritt: 5, lies: () => { const it = rmAkt(); return it ? rmAz(it.az) : 0; }, setz: v => { const it = rmAkt(); if (it) rmSetzen(it, { az: v }); },
      text: v => rmRichtung(v), aktion: () => { const it = rmAkt(), a = WA(); if (it && it.typ === "e" && a && a.raumProbe) { a.raumProbe(it.art); zeige("🔉 " + it.name, null, W("Probe von dort", "sample from there")); } else if (it) zeige("🌿 " + it.name, null, rmRichtung(it.az)); },
      drucktext: W("drücken: Probe hören", "push: listen") },
    { name: W("📏 Entfernung", "📏 Distance"), lo: 0, hi: 100, schritt: 2, lies: () => { const it = rmAkt(); return it ? Math.round(it.d * 100) : 40; }, setz: v => { const it = rmAkt(); if (it) rmSetzen(it, { d: v / 100 }); },
      text: v => rmFerne(v / 100), aktion: () => { const it = rmAkt(); if (it) rmSetzen(it, { d: .4 }); }, drucktext: W("drücken: mittel", "push: medium") },
    { get name() { const it = rmAkt(); return it && it.typ === "e" ? W("🎭 Geräusche (alle)", "🎭 Sounds (all)") : W("🔊 Lautstärke", "🔊 Volume"); }, lo: 0, hi: 150, schritt: 5,
      lies: () => { const it = rmAkt(); return it && it.typ === "b" ? it.v : ZP_PARAM.w_ger.lies(); },
      setz: v => { const it = rmAkt(), a = WA(); if (it && it.typ === "b" && a) { a.regler("b" + it.key, v); RM.cacheT = 0; } else ZP_PARAM.w_ger.setz(v); },
      text: v => Math.round(v) + " %", aktion: () => { const it = rmAkt(), a = WA(); if (it && it.typ === "b" && a) { a.regler("b" + it.key, it.v > 0 ? 0 : 100); RM.cacheT = 0; } }, drucktext: W("drücken: aus/an", "push: off/on") }
  ];
  function raumHTML() {
    return '<div class="zr-raum"><canvas id="zr-c"></canvas><div class="zr-info" id="zr-info"></div><div class="zr-tipp">' +
      W("ziehen: verschieben · tippen auf ◆: Probe · ① wählen ② Richtung ③ Entfernung ④ Lautstärke", "drag: move · tap ◆: listen · ① select ② direction ③ distance ④ volume") + "</div></div>";
  }
  function rmGeo(c) { const w = c.width, h = c.height, R = Math.min(w, h) / 2 - 18; return { cx: w / 2, cy: h / 2 + 2, R }; }
  const rmPunkt = (g, az, d) => { const rr = g.R * (.13 + .87 * d), a = az * Math.PI / 180; return [g.cx + Math.sin(a) * rr, g.cy - Math.cos(a) * rr]; };
  function rmBild(jetzt) {
    RM.raf = 0; const c = document.getElementById("zr-c");
    if (!c || SEITE !== "welten" || zpSeite !== "raum" || zpRuhe || panelAktiv() || document.hidden) return;
    RM.raf = requestAnimationFrame(rmBild); if (jetzt - RM.letzt < 40) return; RM.letzt = jetzt;
    const box = c.parentElement.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.max(50, Math.round(box.width * dpr)), ch = Math.max(50, Math.round(box.height * dpr));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const x = c.getContext("2d"), g = rmGeo(c), d = rmDaten(), l = rmListe(d), akt = l[Math.max(0, Math.min(l.length - 1, RM.wahl))], t = jetzt / 1000;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); x.save(); x.scale(1, 1);
    const bg = x.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.R * 1.1); bg.addColorStop(0, "#2a1f30"); bg.addColorStop(1, "#120d18"); x.fillStyle = bg; x.beginPath(); x.arc(g.cx, g.cy, g.R + 8, 0, 7); x.fill();
    /* Ringe: nah – mittel – fern */
    x.font = Math.round(11 * dpr) + "px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    [[.15, W("nah", "close")], [.4, W("mittel", "medium")], [.7, W("fern", "far")], [1, ""]].forEach(([dd, nm]) => { const rr = g.R * (.13 + .87 * dd); x.strokeStyle = dd === .4 ? "rgba(240,220,160,.28)" : "rgba(240,220,160,.13)"; x.setLineDash(dd === 1 ? [] : [3 * dpr, 5 * dpr]); x.lineWidth = dpr; x.beginPath(); x.arc(g.cx, g.cy, rr, 0, 7); x.stroke();
      if (nm) { x.fillStyle = "rgba(240,220,160,.38)"; x.fillText(nm, g.cx + rr * .72, g.cy + rr * .72); } });
    x.setLineDash([]); x.fillStyle = "rgba(240,220,160,.55)"; x.font = "600 " + Math.round(11 * dpr) + "px system-ui, sans-serif";
    x.fillText(W("vorn", "front"), g.cx, g.cy - g.R - 2 * dpr); x.fillText(W("hinten", "back"), g.cx, g.cy + g.R + 4 * dpr);
    x.textAlign = "left"; x.fillText(W("rechts", "right"), g.cx + g.R + 4 * dpr, g.cy); x.textAlign = "right"; x.fillText(W("links", "left"), g.cx - g.R - 4 * dpr, g.cy); x.textAlign = "center";
    /* du in der Mitte (Blick nach vorn) */
    x.fillStyle = "#f0dca0"; x.beginPath(); x.arc(g.cx, g.cy, 9 * dpr, 0, 7); x.fill(); x.beginPath(); x.moveTo(g.cx - 4 * dpr, g.cy - 8 * dpr); x.lineTo(g.cx, g.cy - 15 * dpr); x.lineTo(g.cx + 4 * dpr, g.cy - 8 * dpr); x.fill();
    x.fillRect(g.cx - 11 * dpr, g.cy - 3 * dpr, 3 * dpr, 6 * dpr); x.fillRect(g.cx + 8 * dpr, g.cy - 3 * dpr, 3 * dpr, 6 * dpr);
    if (!d) { x.fillStyle = "rgba(240,220,160,.75)"; x.font = Math.round(14 * dpr) + "px system-ui, sans-serif"; const wm0 = wMix(); x.fillText(wm0 && wm0.laeuft && wm0.welt && wm0.welt.episch ? W("Epische Welten umhüllen dich von überall – hier gibt es keine einzelnen Plätze", "Epic soundscapes surround you – no single positions here") : W("Starte eine Klangwelt – dann stehen hier ihre Geräusche", "Start a soundscape – its sounds appear here"), g.cx, g.cy + 40 * dpr); x.restore(); rmInfo(null); return; }
    /* Pegel der Schichten */
    let p = null; try { const a = WA(); p = a && a.pegel ? a.pegel() : null; } catch (_) {}
    d.betten.forEach((b, i) => { const v = p && p.betten ? p.betten[i] || 0 : 0, z = Math.max(0, Math.min(1, ((v > 1e-5 ? 20 * Math.log10(v) : -90) + 54) / 48)); RM.pegel[i] = (RM.pegel[i] || 0) + (z > (RM.pegel[i] || 0) ? .4 : .08) * (z - (RM.pegel[i] || 0)); });
    /* Linie zur Auswahl */
    if (akt) { const [ax, ay] = rmPunkt(g, akt.az, akt.d); x.strokeStyle = "rgba(255,240,200,.35)"; x.setLineDash([4 * dpr, 4 * dpr]); x.beginPath(); x.moveTo(g.cx, g.cy); x.lineTo(ax, ay); x.stroke(); x.setLineDash([]); }
    /* Ringe, wenn ein Geräusch erklingt */
    (d.zuletzt || []).forEach(e => { if (e.az == null || e.alter > 3) return; const [ex, ey] = rmPunkt(g, e.az, e.d), a = 1 - e.alter / 3; x.strokeStyle = "rgba(240,192,96," + (a * .8).toFixed(2) + ")"; x.lineWidth = 2 * dpr; x.beginPath(); x.arc(ex, ey, (8 + e.alter * 26) * dpr, 0, 7); x.stroke(); });
    x.lineWidth = dpr;
    /* Geräuscharten (◆) */
    l.forEach((it, i) => { if (it.typ !== "e") return; const [ex, ey] = rmPunkt(g, it.az, it.d), sel = it === akt, k = (sel ? 9 : 7) * dpr, frisch = (d.zuletzt || []).some(z => z.art === it.art && z.alter < .6);
      x.fillStyle = frisch ? "#fff0c0" : it.gesetzt ? "#f0c060" : "rgba(240,192,96,.45)"; const kk = sel || it.gesetzt || frisch ? k : k * .75; x.beginPath(); x.moveTo(ex, ey - kk); x.lineTo(ex + kk, ey); x.lineTo(ex, ey + kk); x.lineTo(ex - kk, ey); x.closePath(); x.fill();
      if (sel) { x.strokeStyle = "#fff4dc"; x.lineWidth = 2 * dpr; x.stroke(); x.lineWidth = dpr; }
      if (sel || frisch || it.gesetzt) { x.font = Math.round(13 * dpr) + "px system-ui, sans-serif"; x.fillStyle = "#fff"; x.fillText(it.sym, ex, ey - k - 8 * dpr); } });
    /* Schichten (●) – atmen mit ihrem Pegel */
    l.forEach((it, i) => { if (it.typ !== "b") return; const [bx, by] = rmPunkt(g, it.az, it.d), L = RM.pegel[it.key] || 0, sel = it === akt, rr = (7 + L * 11 + (sel ? 2 : 0)) * dpr, aus = it.ruht || !it.v;
      const gl = x.createRadialGradient(bx, by, 0, bx, by, rr * 2.4); gl.addColorStop(0, it.farbe + (aus ? "22" : "88")); gl.addColorStop(1, it.farbe + "00"); x.fillStyle = gl; x.beginPath(); x.arc(bx, by, rr * 2.4, 0, 7); x.fill();
      x.fillStyle = aus ? "rgba(80,70,90,.8)" : it.farbe; x.globalAlpha = aus ? .6 : .95; x.beginPath(); x.arc(bx, by, rr, 0, 7); x.fill(); x.globalAlpha = 1;
      if (sel) { x.strokeStyle = "#fff4dc"; x.lineWidth = 2.5 * dpr; x.beginPath(); x.arc(bx, by, rr + 4 * dpr, 0, 7); x.stroke(); x.lineWidth = dpr; }
      x.font = (sel ? "700 " : "500 ") + Math.round(11.5 * dpr) + "px system-ui, sans-serif"; x.fillStyle = aus ? "rgba(220,205,180,.5)" : "#f4ead4"; x.fillText(it.name + (aus ? " ⏸" : ""), bx, by + rr + 10 * dpr); });
    if (d.gehen) { x.textAlign = "left"; x.fillStyle = "rgba(240,220,160,.7)"; x.font = Math.round(11 * dpr) + "px system-ui, sans-serif"; x.fillText("🚶 " + W("Wandern an – die Schichten ziehen vorbei", "walking on – layers drift past"), 8 * dpr, ch - 10 * dpr); }
    x.restore(); rmInfo(akt);
  }
  function rmInfo(it) {
    const el = document.getElementById("zr-info"); if (!el) return;
    const h = it ? '<b>' + esc2((it.typ === "e" ? it.sym + " " : "🌿 ") + it.name) + "</b><span>" + esc2(rmRichtung(it.az)) + "</span><span>" + esc2(rmFerne(it.d)) + "</span>" + (it.gesetzt ? "" : "<small>" + (it.typ === "e" ? W("noch frei – jedes Mal ungefähr dort", "not set – roughly there each time") : W("Standardplatz", "default position")) + "</small>") : "";
    if (el.innerHTML !== h) el.innerHTML = h;
  }
  setInterval(() => { if (!RM.raf && SEITE === "welten" && zpSeite === "raum" && !zpRuhe && !panelAktiv() && document.getElementById("zr-c")) RM.raf = requestAnimationFrame(rmBild); }, 250);
  /* ziehen und tippen */
  function rmTreffer(e) {
    const c = document.getElementById("zr-c"); if (!c) return null; const r = c.getBoundingClientRect(), dpr = c.width / Math.max(1, r.width), px = (e.clientX - r.left) * dpr, py = (e.clientY - r.top) * dpr, g = rmGeo(c), l = rmListe(rmDaten());
    let best = -1, bd = 30 * dpr; l.forEach((it, i) => { const [ix, iy] = rmPunkt(g, it.az, it.d), dd = Math.hypot(ix - px, iy - py); if (dd < bd) { bd = dd; best = i; } });
    return { i: best, px, py, g };
  }
  document.addEventListener("pointerdown", e => { if (!e.target || e.target.id !== "zr-c") return; const tr = rmTreffer(e); if (!tr || tr.i < 0) return;
    RM.wahl = tr.i; RM.zieh = { i: tr.i, x: e.clientX, y: e.clientY, zieht: false }; try { e.target.setPointerCapture(e.pointerId); } catch (_) {} zpReglerAnzeige(); e.preventDefault(); }, true);
  document.addEventListener("pointermove", e => { const z = RM.zieh; if (!z) return; if (!z.zieht && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 6) return; z.zieht = true;
    const tr = rmTreffer(e); if (!tr) return; const dx = tr.px - tr.g.cx, dy = tr.py - tr.g.cy, rr = Math.hypot(dx, dy) / tr.g.R, it = rmListe(rmDaten())[z.i]; if (!it) return;
    const az = Math.atan2(dx, -dy) * 180 / Math.PI, dd = Math.max(0, Math.min(1, (rr - .13) / .87));
    it.az = az; it.d = dd; if (RM.cache) { const q = it.typ === "b" ? RM.cache.betten[it.key] : RM.cache.arten.find(a => a.art === it.key); if (q) { q.az = az; q.d = dd; q.gesetzt = true; } RM.cacheT = performance.now(); }
    const j = performance.now(); if (j - RM.schreib > 60) { RM.schreib = j; const a = WA(); if (a) a.raumSetzen(it.typ, it.key, { az, d: dd }); } }, true);
  const rmLos = e => { const z = RM.zieh; if (!z) return; RM.zieh = null; const it = rmListe(rmDaten())[z.i], a = WA();
    if (z.zieht && it && a) { a.raumSetzen(it.typ, it.key, { az: it.az, d: it.d }); RM.cacheT = 0; zeige((it.typ === "e" ? it.sym : "🌿") + " " + it.name, null, rmRichtung(it.az) + " · " + rmFerne(it.d)); }
    else if (!z.zieht && it && it.typ === "e" && a && a.raumProbe) a.raumProbe(it.art);
    zpReglerAnzeige(); };
  document.addEventListener("pointerup", rmLos, true); document.addEventListener("pointercancel", () => { RM.zieh = null; }, true);
  /* ===================== 💓 Takt-Leuchten =====================
     Die laufende Stimmungs-Kachel glimmt im Schlag, darin tanzen drei Balken, und rechts blinkt ein Punkt im Takt. Alles reine
     CSS-Animationen (Deckkraft/Größe – das macht der Grafikteil); das Skript stellt nur ab und zu Länge und Phase nach. */
  const PULS = { bd: 0, t: 0 };
  function pulsSync(neu) {
    if (!zpEl) return; let tp = null;
    if (SEITE === "buehne" && !zpRuhe) { try { tp = window.ImresPult && window.ImresPult.taktPhase ? window.ImresPult.taktPhase() : null; } catch (_) {} }
    const welt = SEITE === "welten" && !zpRuhe && !!(wMix() || {}).laeuft;
    zpEl.classList.toggle("takt", !!tp); zpEl.classList.toggle("atem", welt);
    if (!tp) { PULS.bd = 0; return; }
    const j = performance.now(), neuesTempo = Math.abs(tp.bd - PULS.bd) > .002;
    if (!neu && !neuesTempo && j - PULS.t < 6000) return;
    if (neuesTempo) zpEl.style.setProperty("--bd", tp.bd.toFixed(4) + "s");
    PULS.bd = tp.bd; PULS.t = j;
    /* Phase nachstellen: alle Takt-Animationen auf „so weit im Schlag sind wir gerade“ setzen */
    const ms = tp.ph * tp.bd * 1000;
    /* über eine negative Verzögerung statt getAnimations() – das ging jedes Mal durch alle Elemente des Pults */
    zpEl.style.setProperty("--ph", (-ms / 1000).toFixed(3) + "s");
  }
  setInterval(() => pulsSync(false), 2000);
  /* ===================== 👋 Begrüßung beim ersten Start ===================== */
  const TOUR_SCHRITTE = {
    buehne: [
      { warte: "dreh0", t: W("🎚 Dreh am <b>Regler 1</b>", "🎚 Turn <b>knob 1</b>"), u: W("Damit wird die Musik lauter oder leiser.", "That makes the music louder or softer.") },
      { warte: "kachel", t: W("👆 Tipp auf eine <b>Kachel</b>", "👆 Tap a <b>tile</b>"), u: W("Die Musik wechselt in diese Stimmung – einfach ausprobieren.", "The music changes to that mood – just try.") },
      { warte: "mischer", t: W("🎚 Drück <b>CTRL</b>", "🎚 Press <b>CTRL</b>"), u: W("Das Mischpult geht auf: Musik, Hintergrund, Instrumente fein einstellen. Nochmal CTRL schließt es.", "The mixer opens. CTRL again closes it.") },
      { warte: "wisch", t: W("↔ <b>Wisch</b> mit dem Finger zur Seite", "↔ <b>Swipe</b> sideways"), u: W("Nächste Leiste. Mit zwei Fingern (oder über die Reiter oben): Stimmung → Ort → Momente …", "Next row. Two fingers (or on the tabs): next window.") },
      { warte: null, t: W("✨ <b>Fertig!</b>", "✨ <b>Done!</b>"), u: W("MENU öffnet alles Weitere – Autopilot, Optionen, System. Viel Spaß!", "MENU opens everything else. Have fun!") }
    ],
    welten: [
      { warte: "kachel", t: W("👆 Tipp auf eine <b>Klangwelt</b>", "👆 Tap a <b>soundscape</b>"), u: W("Taverne, Wald, Küste … – sie umhüllt dich sofort.", "Tavern, forest, coast … – it surrounds you at once.") },
      { warte: "dreh0", t: W("🎚 Dreh am <b>Regler 1</b>", "🎚 Turn <b>knob 1</b>"), u: W("Damit wird sie lauter oder leiser.", "Louder or softer.") },
      { warte: "tab:raum", t: W("🧭 Tipp oben auf <b>Raum</b>", "🧭 Tap <b>Space</b> at the top"), u: W("Dort stellst du jedes Geräusch an seinen Platz – nah, fern, links, rechts.", "Place every sound around you.") },
      { warte: "mischer", t: W("🎚 Drück <b>CTRL</b>", "🎚 Press <b>CTRL</b>"), u: W("Das Mischpult der Klangwelt. Nochmal CTRL schließt es.", "The soundscape mixer. CTRL again closes it.") },
      { warte: null, t: W("✨ <b>Fertig!</b>", "✨ <b>Done!</b>"), u: W("MENU öffnet alles Weitere. Viel Spaß!", "MENU opens everything else. Have fun!") }
    ]
  };
  const TOUR = { an: false, i: 0, el: null, l: null };
  function tourKlassen() { if (!zpEl) return; [...zpEl.classList].filter(c => /^tour-/.test(c)).forEach(c => zpEl.classList.remove(c)); if (TOUR.an && TOUR.l[TOUR.i] && TOUR.l[TOUR.i].warte) zpEl.classList.add("tour-" + TOUR.l[TOUR.i].warte.replace(/[^a-z0-9]/gi, "")); }
  function tourZeichnen() {
    if (!TOUR.an) { if (TOUR.el) TOUR.el.remove(); TOUR.el = null; tourKlassen(); return; }
    if (!TOUR.el) { TOUR.el = document.createElement("div"); TOUR.el.className = "zp-tour"; document.body.appendChild(TOUR.el);
      TOUR.el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.zt === "ueber" || b.dataset.zt === "los") tourEnde(); else if (b.dataset.zt === "weiter") tourWeiter(); }); }
    const s = TOUR.l[TOUR.i], letzt = TOUR.i === TOUR.l.length - 1;
    TOUR.el.innerHTML = '<div class="zt-t">' + s.t + '</div><div class="zt-u">' + s.u + '</div><div class="zt-f"><span class="zt-p">' + TOUR.l.map((_, k) => "<i" + (k <= TOUR.i ? ' class="an"' : "") + "></i>").join("") + "</span>" +
      (letzt ? '<button type="button" class="los" data-zt="los">' + W("Los geht's", "Let's go") + "</button>" : '<button type="button" data-zt="weiter">' + W("weiter ›", "next ›") + '</button><button type="button" data-zt="ueber">' + W("Überspringen", "Skip") + "</button>") + "</div>";
    tourKlassen();
  }
  function tourStart() { const l = TOUR_SCHRITTE[SEITE]; if (!l) return; TOUR.l = l; TOUR.i = 0; TOUR.an = true; tourZeichnen(); }
  function tourWeiter() { if (!TOUR.an) return; TOUR.i++; if (TOUR.i >= TOUR.l.length) { tourEnde(); return; } tourZeichnen(); }
  function tourEnde() { TOUR.an = false; schreib("imres-zp-tour-" + SEITE, "1"); tourZeichnen(); }
  /* was gerade passiert ist – passt es zum Schritt, geht es weiter */
  function tourMelde(art) {
    if (!TOUR.an) return; const s = TOUR.l[TOUR.i]; if (!s || !s.warte) return;
    const ok = s.warte === "mischer" ? art === "mischer-zu" : s.warte === art;
    if (ok) setTimeout(tourWeiter, s.warte === "kachel" ? 900 : 350);
  }
  setTimeout(() => { if (!lies("imres-zp-tour-" + SEITE, "") && zpEl && !$(".zyn-menue") && !TOUR.an) tourStart(); }, 4000);
  /* ===================== 🎨 Kachelbilder: gezeichnete Medaillons für die Stimmungen, Farbwelten für alles andere =====================
     Jede Stimmung hat ein eigenes Linienbild (24er-Raster) und eine Farbe; alle anderen Kacheln bekommen ihr Symbol in einem
     Medaillon in einer passenden Farbwelt (nach Name/Gruppe – nie Blau). */
  const ST_BILD = {
    trinklied: ["#ffb030", '<g transform="rotate(-12 8 14)"><path d="M3.5 9h7v9.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z"/><path d="M3.5 11H2.2a1.8 1.8 0 0 0 0 3.6h1.3"/><path d="M3.5 9c0-1.8 1.4-2.8 3.5-2.8s3.5 1 3.5 2.8" class="f"/></g><g transform="rotate(12 16 14)"><path d="M13.5 9h7v9.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z"/><path d="M20.5 11h1.3a1.8 1.8 0 0 1 0 3.6h-1.3"/><path d="M13.5 9c0-1.8 1.4-2.8 3.5-2.8s3.5 1 3.5 2.8" class="f"/></g><path d="M12 2.5v2M9.5 3.5l.8 1.4M14.5 3.5l-.8 1.4"/>'],
    reise: ["#e0a050", '<path d="M3 6.5l6-2.2 6 2.2 6-2.2v13.4l-6 2.2-6-2.2-6 2.2z"/><path d="M9 4.3v13.4M15 6.5v13.4" class="d"/><path d="M5.5 15.5c2-1 2.8-3.8 5.6-3.8 2.6 0 2.8 1.9 5 1.1" stroke-dasharray="1.4 1.8"/><path d="M16.3 7.3l2.4 2.4M18.7 7.3l-2.4 2.4"/>'],
    kampf: ["#ff4a2a", '<path d="M4 4l11 11M13 17l4-4M16 16l3 3"/><circle cx="19.8" cy="19.8" r="1"/><path d="M20 4L9 15M11 17l-4-4M8 16l-3 3"/><circle cx="4.2" cy="19.8" r="1"/>'],
    spannung: ["#a8c040", '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3.4"/><ellipse cx="12" cy="12" rx="1" ry="2.6" class="v"/><path d="M12 3.2v1.6M7.2 4.4l.8 1.4M16.8 4.4l-.8 1.4" class="d"/>'],
    rast: ["#ff7a20", '<path d="M4 20.5l16-4M4 16.5l16 4"/><path d="M12 3c1 3 4.2 4.4 4.2 8.2a4.2 4.2 0 0 1-8.4 0c0-2 1-3.1 2-4.1 0 2 1 3.2 2.1 3.2 0-3-1-5.2.1-7.3z" class="f"/>'],
    sieg: ["#ffd040", '<path d="M7 4h10v4.5a5 5 0 0 1-10 0z" class="f"/><path d="M7 6H4.2a3 3 0 0 0 3.2 4.2M17 6h2.8a3 3 0 0 1-3.2 4.2"/><path d="M12 13.5V17M8.5 20.5h7M9.5 17h5v3.5h-5z"/><path d="M12 6.3l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2z" class="v"/>'],
    klage: ["#c08aa0", '<path d="M10.5 21c0-6 1.2-9.3 5-11.6"/><path d="M15.5 9.4c2.2-.3 3.9 1.3 3.5 3.5-.4 1.9-2.7 2.8-4.2 1.7-1.4-1-1.5-3.3.7-5.2z" class="f"/><path d="M11 16.2c-3.2 0-5.3-2-5.3-4.3 3.2 0 5.3 1.6 5.3 4.3z"/><path d="M18.2 18.6c.8-.6 1.9-.4 2.1.4-.8.6-1.9.4-2.1-.4zM15.8 20.6c.6-.5 1.5-.3 1.7.3-.6.5-1.5.3-1.7-.3z" class="d"/>'],
    grusel: ["#9a80c0", '<path d="M6 20.5V11a6 6 0 0 1 12 0v9.5l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z" class="f"/><circle cx="10" cy="11" r="1.1" class="v"/><circle cx="14" cy="11" r="1.1" class="v"/><ellipse cx="12" cy="14.6" rx="1.2" ry="1.5"/><path d="M3 7.5c.8-.6 1.6-.6 2.4 0M18.6 5.5c.8-.6 1.6-.6 2.4 0" class="d"/>'],
    boss: ["#e02a3a", '<path d="M7.2 13.2a4.8 4.8 0 0 1 9.6 0v2.3l-1.5 1.1V20H8.7v-3.4l-1.5-1.1z" class="f"/><path d="M9 12.6l2 .9M15 12.6l-2 .9"/><circle cx="10" cy="14.4" r="1.1" class="v"/><circle cx="14" cy="14.4" r="1.1" class="v"/><path d="M7.8 11.2C4.6 11.4 2.6 9.2 2.2 6.4c1.8.9 3.6 1.4 5.8 1.2.4.8.4 2.2-.2 3.6zM16.2 11.2c3.2.2 5.2-2 5.6-4.8-1.8.9-3.6 1.4-5.8 1.2-.4.8-.4 2.2.2 3.6z"/><path d="M10.8 20v-1.8M13.2 20v-1.8"/><path d="M12 5.2l.8-1.8.8 1.8M10.6 6.6L10 4.6M13.4 6.6l.6-2" class="d"/>'],
    verfolgung: ["#ff6a30", '<path d="M8.5 3.5c2 0 2.6 2 2.4 4.5S10 12.5 8.5 12.5 6.2 10.5 6.2 8 6.5 3.5 8.5 3.5z" class="f"/><ellipse cx="8.5" cy="15" rx="1.6" ry="1.2"/><path d="M15.5 8.5c2 0 2.6 2 2.4 4.5s-.9 4.5-2.4 4.5-2.3-2-2.3-4.5.3-4.5 2.3-4.5z" class="f"/><ellipse cx="15.5" cy="20" rx="1.6" ry="1.2"/><path d="M2 7h2.2M2 10.5h3M19.5 4h2.5M20.5 7.3h1.5" class="d"/>'],
    unterreich: ["#b060e0", '<path d="M12 9.2c-1 0-1.6.6-2 1.4C8.7 8.8 6.4 8.2 3 9.2c1.2 1 1.6 2.4 1.5 4 1.4-.8 2.8-.8 4 .3.5-.9 1.5-1.3 2.4-1 .3.9.6 1.6 1.1 2.2.5-.6.8-1.3 1.1-2.2.9-.3 1.9.1 2.4 1 1.2-1.1 2.6-1.1 4-.3-.1-1.6.3-3 1.5-4-3.4-1-5.7-.4-7 1.4-.4-.8-1-1.4-2-1.4z" class="f"/><path d="M11 9.5l-.6-1.7M13 9.5l.6-1.7"/><path d="M6 18.5l1 2 1-2M16 18l1 2 1-2M11.2 19.5l.8 1.6.8-1.6" class="d"/>'],
    ruinen: ["#d8b880", '<path d="M4.5 20.5V8.5M8.5 20.5V8.5M3.5 8.5h6M3.5 20.5h6M3 6.5l3.5-2 3.5 2"/><path d="M15 20.5v-6.8l1-1.4 1 .9 1.2-1.3v8.6M14 20.5h6"/><path d="M11.5 20.5l1.5-2.4 2 .9" class="d"/><rect x="10.5" y="17.8" width="3" height="2.7" rx=".4" class="f"/>'],
    reiter: ["#c89048", '<path d="M5 20v-8.5a7 7 0 0 1 14 0V20"/><path d="M9 20v-8.5a3 3 0 0 1 6 0V20"/><path d="M4.5 20h5M14.5 20h5"/><circle cx="7" cy="14" r=".7" class="v"/><circle cx="7" cy="17.3" r=".7" class="v"/><circle cx="17" cy="14" r=".7" class="v"/><circle cx="17" cy="17.3" r=".7" class="v"/><circle cx="8.6" cy="8.4" r=".7" class="v"/><circle cx="15.4" cy="8.4" r=".7" class="v"/>'],
    heldenlied: ["#ffb040", '<path d="M12 3l7 3v5.2c0 5-3 8-7 9.8-4-1.8-7-4.8-7-9.8V6z" class="f"/><path d="M12 7.6l1.2 2.5 2.7.3-2 1.8.6 2.7-2.5-1.3-2.5 1.3.6-2.7-2-1.8 2.7-.3z" class="v"/>'],
    kamin: ["#ff9a40", '<path d="M3 21h18M4 21V8.5h16V21M2.8 8.5h18.4V5.5H2.8z"/><path d="M8 21v-5a4 4 0 0 1 8 0v5"/><path d="M12 20.2c-1.5 0-2.3-1-2.3-2.2 0-1.4 1.3-2 1.6-3.6.8.7 1.2 1.5 1.2 2.3.4-.4.6-.9.7-1.5.8.8 1.1 1.8 1.1 2.8 0 1.2-1 2.2-2.3 2.2z" class="f"/><path d="M7 5.5V3.5h3v2" class="d"/>'],
    auenland: ["#7ad050", '<path d="M2 17.5C4.5 10.5 19.5 10.5 22 17.5"/><path d="M1.5 20.5h21"/><path d="M8.7 20.5v-2.4a3.3 3.3 0 0 1 6.6 0v2.4" class="f"/><path d="M12 14.8v5.7" class="d"/><circle cx="13.4" cy="18.4" r=".5" class="v"/><circle cx="17.8" cy="16.2" r="1"/><path d="M17.8 15.2v2M16.8 16.2h2" class="d"/><path d="M6 13.3l-.6-1.7M8.3 11.9l-.3-1.7M16.2 11.6l.3-1.7M18.6 12.8l.5-1.6"/><path d="M5 20.5c.6-1.2 1.6-1.6 2.4-1.2M19 20.5c-.5-1-1.4-1.4-2.2-1.1" class="d"/>'],
    elben: ["#c8f0b0", '<path d="M4.5 19.5C4.5 10.5 10.5 5 19 5c0 8.5-5.5 14.5-14.5 14.5z" class="f"/><path d="M4.5 19.5L15 9M9 15l-.3-3M11.6 12.4l-.2-2.6M9 15l3 .2M11.6 12.4l2.6.1" class="d"/><path d="M18.5 13.5v5M16 16h5"/><path d="M5 4.5v3M3.5 6h3" class="d"/>'],
    fey: ["#e090e0", '<path d="M4 12.2a8 6.2 0 0 1 16 0z" class="f"/><path d="M9.5 12.2v6.3a2.5 2.1 0 0 0 5 0v-6.3"/><circle cx="9" cy="9.4" r="1.1" class="v"/><circle cx="14" cy="8.2" r="1.3" class="v"/><circle cx="16.8" cy="10.8" r=".8" class="v"/><path d="M4 3.5v3M2.5 5h3M20 2.5v2.6M18.7 3.8h2.6M19.5 17v2.4M18.3 18.2h2.4" class="d"/>'],
    zwerge: ["#d07a3a", '<path d="M3.5 9C7.5 4.5 16.5 4.5 20.5 9" /><path d="M3.5 9l2-.4M20.5 9l-2-.4"/><path d="M12 6v15.5"/><rect x="10.3" y="4.8" width="3.4" height="3" rx=".5" class="f"/><path d="M9.5 21.5h5" class="d"/>'],
    dorffest: ["#ff8a70", '<path d="M2 5c6 4.2 14 4.2 20 0"/><path d="M4 6.3l3 1.1-1.7 4.1z" class="f"/><path d="M10.5 7.9h3L12 12.3z" class="f"/><path d="M17 7.4l3-1.1-1.3 5.2z" class="f"/><path d="M5 15.5l.9.9M9 18l.7-1.2M13.5 16l1.1.4M18 18.5l.4-1.2M7 20.5l1-.6M16 21l.9.5" class="d"/>'],
    marktplatz: ["#f0b830", '<path d="M3 9l2-5h14l2 5"/><path d="M3 9a2.25 2 0 0 0 4.5 0 2.25 2 0 0 0 4.5 0 2.25 2 0 0 0 4.5 0 2.25 2 0 0 0 4.5 0" class="f"/><path d="M5 11v10M19 11v10M2.5 21h19M5 16.5h14"/><circle cx="8.5" cy="15" r="1.3" class="v"/><circle cx="12" cy="15" r="1.3" class="v"/><circle cx="15.5" cy="15" r="1.3" class="v"/>'],
    hof: ["#e0b040", '<path d="M3.5 17L2.5 8l5 4 4.5-7 4.5 7 5-4-1 9z" class="f"/><path d="M4 20.5h16"/><circle cx="12" cy="13.5" r="1.1" class="v"/><circle cx="7.5" cy="14.5" r=".8" class="v"/><circle cx="16.5" cy="14.5" r=".8" class="v"/><circle cx="2.5" cy="7.5" r=".9"/><circle cx="12" cy="4.4" r=".9"/><circle cx="21.5" cy="7.5" r=".9"/>'],
    shanty: ["#52b878", '<circle cx="12" cy="4.8" r="2"/><path d="M12 6.8v14.4M8 10h8"/><path d="M4.8 14c0 4 3.2 7.2 7.2 7.2s7.2-3.2 7.2-7.2"/><path d="M3.3 15.6L4.8 13.6l1.8 1.8M20.7 15.6L19.2 13.6l-1.8 1.8"/>'],
    pilger: ["#f0e0b0", '<path d="M12 20L4 11.2a8 7.2 0 0 1 16 0z" class="f"/><path d="M12 20L8.2 6.4M12 20V5.8M12 20l3.8-13.6M12 20L5.4 9M12 20l6.6-11" class="d"/><path d="M10.2 20h3.6l-.9 1.8h-1.8z"/>']
  };
  /* Farbwelten der übrigen Kacheln – Schlagwörter aus Name, Schlüssel und Gruppe */
  const FARBWELT = [
    [/feuer|glut|schmiede|lager|kamin|flamm|esse|fackel/, "#ff7a20"], [/schlacht|krieg|kampf|hieb|klinge|schwert|duell|wucht|tod|sterben|blut|aua|schmerz|block|pfeil|bogen|armbrust|speer|schleuder|schläger|rauf|prügel|keile/, "#e8462a"],
    [/spuk|geist|grusel|fluch|gruft|kerker|düster|nacht|unheim|schrei|kette|untot|skelett|ruine/, "#9a80c0"], [/zauber|magie|labor|alchem|segen|trank|fee|feen|arkan|rune/, "#c070e0"],
    [/drache|ungeheuer|wesen|monster|riese|troll|wolf|bär|wild|tier|eule|hirsch/, "#d0603a"], [/wald|auen|elb|sumpf|natur|wiese|garten|frosch|vogel|hof|bauern|kuh|schaf|huhn|ziege/, "#6cc860"],
    [/wasser|meer|küste|see|fluss|ufer|regen|hafen|schiff|deck|unterwasser|wasserfall|bach|welle|tropf|shanty/, "#52b878"], [/tempel|pilger|kirche|bibliothek|heilig|chor|glocke|kloster|gong/, "#f0d080"],
    [/taverne|trink|bier|jubel|fest|markt|dorf|musik|tanz|würfel|leute|menschen|stadt|straße|strasse|unterwegs/, "#ffb030"], [/höhle|hoehle|mine|zwerg|stein|berg|gebirge|unterreich|fels/, "#c08a50"],
    [/wetter|donner|blitz|sturm|wind|schnee|eis|frost|nebel/, "#e8d070"], [/behaglich|kerze|warm|ruhe|schlaf/, "#ffc890"]
  ];
  const FW_REST = ["#ffc830", "#ff9a60", "#e0a050", "#d08ab0", "#a0c860", "#c8a0e0", "#f0b070"];
  function kachelFarbe(it) {
    if (it.farbe) return it.farbe;
    const k = (it.key || "") + " " + (it.name || "") + " " + (it.gruppe || ""), t = k.toLowerCase();
    const m = /^st:(\w+)/.exec(it.key || ""); if (m && ST_BILD[m[1]]) return ST_BILD[m[1]][0];
    for (const [re, f] of FARBWELT) if (re.test(t)) return f;
    let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return FW_REST[h % FW_REST.length];
  }
  function kachelBild(it, sym) {
    const m = /^st:(\w+)/.exec(it.key || ""), b = m && ST_BILD[m[1]];
    if (b) return '<span class="zp-s zp-med zp-gem"><svg viewBox="0 0 24 24" aria-hidden="true">' + b[1] + "</svg></span>";
    return '<span class="zp-s zp-med"><span class="zp-emo">' + esc2(sym) + "</span></span>";
  }
  /* ===================== 🌄 Ruhebild der Klangwelten: eine kleine lebende Landschaft je Welt =====================
     Jede Schicht der Welt ist ein Lichtband, das mit ihrem Pegel atmet; dazu Glut, Glühwürmchen, Funken, Blasen … je nach Welt
     und das Wetter darüber. Läuft nur, solange das Ruhebild zu sehen ist (30 Bilder/s, alles Statische vorgezeichnet).
     Ruhig = Stille, Bewegung = Klang (1.31): Ist die Welt still, läuft die Landschaft nur mit WB_RUHE (Teilchen treiben kaum,
     die Bänder liegen fast glatt, kein Wetter, keine Blitze); startet die Welt, wird alles in gut einer Sekunde lebendig. */
  const WB_RUHE = .12;
  const WB_TH = {
    innen: { h: ["#140a06", "#2a160a", "#3a2010"], land: "innen", lf: "#0b0604", licht: "#ffa040", lp: [.5, .6], teil: "staub", tf: "#ffd890" },
    feuer: { h: ["#0c0612", "#1e0e1e", "#3a1a10"], land: "wald", lf: "#070305", licht: "#ff6a10", lp: [.5, .9], teil: "glut", tf: "#ffb040", sterne: 1 },
    waldtag: { h: ["#3a3412", "#7a6224", "#c8923a"], land: "wald", lf: "#121c0a", licht: "#ffe080", lp: [.74, .2], teil: "pollen", tf: "#fff0b0" },
    waldnacht: { h: ["#0a0614", "#170b20", "#22132a"], land: "wald", lf: "#05030a", licht: "#f0e0b0", lp: [.78, .2], mond: 1, sterne: 1, teil: "gluehw", tf: "#d8ff60" },
    hoehle: { h: ["#060404", "#120c0a", "#1c130c"], land: "hoehle", lf: "#030202", licht: "#e0a050", lp: [.5, .55], teil: "tropfen", tf: "#d8e0b0" },
    unterreich: { h: ["#08040c", "#160a1e", "#1e0e24"], land: "hoehle", lf: "#040206", licht: "#b060e0", lp: [.5, .6], teil: "sporen", tf: "#d090ff" },
    kerker: { h: ["#080504", "#160c08", "#20120a"], land: "kerker", lf: "#040202", licht: "#ff8030", lp: [.22, .45], teil: "staub", tf: "#ffc890" },
    wasser: { h: ["#140a1a", "#3a1a26", "#8a4a28"], land: "wasser", lf: "#0a120c", licht: "#ffb050", lp: [.5, .56], teil: "nebel", tf: "#f0dca0", sterne: 1 },
    sumpf: { h: ["#0a0c08", "#161e0e", "#24301a"], land: "sumpf", lf: "#050704", licht: "#c8e070", lp: [.3, .3], mond: 1, teil: "gluehw", tf: "#b0ff70" },
    tiefe: { h: ["#0e2a1c", "#06180e", "#020a06"], land: "tiefe", lf: "#020604", licht: "#e0ffb0", lp: [.5, -.05], teil: "blase", tf: "#d0ffe0" },
    schmiede: { h: ["#120604", "#2a0e06", "#401a08"], land: "innen", lf: "#080302", licht: "#ff5010", lp: [.5, .78], teil: "funken", tf: "#ffd060" },
    magie: { h: ["#0e0616", "#200c2e", "#2e1236"], land: "innen", lf: "#06030a", licht: "#c070ff", lp: [.5, .6], teil: "sporen", tf: "#f0c0ff" },
    sakral: { h: ["#100a06", "#22160c", "#3a2614"], land: "boegen", lf: "#080503", licht: "#ffd070", lp: [.5, .35], teil: "staub", tf: "#ffe8b0" },
    dorf: { h: ["#1a0c18", "#4a2020", "#a05a28"], land: "daecher", lf: "#0e0806", licht: "#ffb050", lp: [.24, .72], teil: "pollen", tf: "#ffe0a0" },
    burg: { h: ["#0e0816", "#22122a", "#4a2620"], land: "burg", lf: "#060408", licht: "#ffe0a0", lp: [.8, .18], mond: 1, sterne: 1, teil: "staub", tf: "#f0dca0" },
    berge: { h: ["#100a18", "#2c1a2a", "#6a3a30"], land: "berge", lf: "#0a0608", licht: "#ffc080", lp: [.66, .5], sterne: 1, teil: "nebel", tf: "#f0e4d0" },
    kampf: { h: ["#120404", "#2a0a06", "#4a1408"], land: "huegel", lf: "#070202", licht: "#ff3010", lp: [.5, .82], teil: "glut", tf: "#ff8040" }
  };
  const WB_WELT = { taverne: "innen", schlaegerei: "innen", lagerfeuer: "feuer", zelt: "feuer", waldtag: "waldtag", waldnacht: "waldnacht", hoehle: "hoehle", mine: "hoehle", einsturz: "hoehle",
    unterreich: "unterreich", kerker: "kerker", kueste: "wasser", ufer: "wasser", fluss: "wasser", hafen: "wasser", schiff: "wasser", sumpf: "sumpf", unterwasser: "tiefe", schmiede: "schmiede",
    labor: "magie", zauber: "magie", schrei: "magie", bibliothek: "sakral", tempel: "sakral", chor: "sakral", glocke: "sakral", gong: "sakral", horn: "sakral", dorf: "dorf", markt: "dorf", strasse: "dorf",
    burg: "burg", gebirge: "berge", kriegsschauplatz: "kampf", duell: "kampf", einschlag: "kampf", bruellen: "kampf", donner: "kampf", wirbel: "kampf" };
  const WB_BAND = ["#ffc830", "#ff7a20", "#5ad08a", "#d090ff", "#ff9a80", "#e0b070", "#c8e070", "#f0dca0"];
  const WB = { c: null, x: null, raf: 0, letzt: 0, bg: null, bgKey: "", teile: [], wetter: [], pegel: [], gesamt: 0, blitz: 0, naechsterBlitz: 0, bolzen: null, sprites: {} };
  /* feste Zufallszahlen je Welt – die Landschaft sieht jedes Mal gleich aus */
  const wbRnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function wbSprite(farbe) {
    if (WB.sprites[farbe]) return WB.sprites[farbe];
    const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, farbe); g.addColorStop(.25, farbe + "cc"); g.addColorStop(1, farbe + "00"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return (WB.sprites[farbe] = c);
  }
  function wbHintergrund(th, id, w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), r = wbRnd([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 2147483646 + 1);
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.h[0]); g.addColorStop(.55, th.h[1]); g.addColorStop(1, th.h[2]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (th.sterne) for (let i = 0; i < 90; i++) { x.fillStyle = "rgba(255,240,210," + (.15 + r() * .5).toFixed(2) + ")"; const sx = r() * w, sy = r() * h * .55, sz = r() < .1 ? 1.6 : .9; x.fillRect(sx, sy, sz, sz); }
    if (th.mond) { const mx = th.lp[0] * w, my = th.lp[1] * h; const mg = x.createRadialGradient(mx, my, 0, mx, my, 70); mg.addColorStop(0, "rgba(255,240,200,.35)"); mg.addColorStop(1, "rgba(255,240,200,0)"); x.fillStyle = mg; x.fillRect(mx - 70, my - 70, 140, 140);
      x.fillStyle = "#f4e6c0"; x.beginPath(); x.arc(mx, my, 15, 0, 7); x.fill(); x.fillStyle = "rgba(160,140,110,.35)"; [[-5, -3, 4], [4, 5, 3], [5, -6, 2], [-3, 7, 2]].forEach(([a, b, rr]) => { x.beginPath(); x.arc(mx + a, my + b, rr, 0, 7); x.fill(); }); }
    const dunkler = (hex, f) => { const n = parseInt(hex.slice(1), 16); const k = v => Math.round(v * f).toString(16).padStart(2, "0"); return "#" + k(n >> 16) + k((n >> 8) & 255) + k(n & 255); };
    const lf = th.lf, mitte = dunkler(th.h[2], .5);
    const huegel = (y0, amp, farbe, glatt) => { x.fillStyle = farbe; x.beginPath(); x.moveTo(0, h); let y = y0; for (let px = 0; px <= w; px += 8) { y += (r() - .5) * amp; y = y0 + (y - y0) * glatt; x.lineTo(px, y); } x.lineTo(w, h); x.fill(); };
    const baum = (bx, by, bh, farbe) => { x.fillStyle = farbe; x.beginPath(); x.moveTo(bx, by - bh); for (let k = 0; k < 4; k++) { const yy = by - bh + (k + 1) * bh / 4, br = bh * (.12 + k * .08); x.lineTo(bx + br, yy); x.lineTo(bx + br * .35, yy); } x.lineTo(bx + bh * .03, by); x.lineTo(bx - bh * .03, by); for (let k = 3; k >= 0; k--) { const yy = by - bh + (k + 1) * bh / 4, br = bh * (.12 + k * .08); x.lineTo(bx - br * .35, yy); x.lineTo(bx - br, yy); } x.closePath(); x.fill(); };
    switch (th.land) {
      case "wald": case "sumpf":
        huegel(h * .72, 10, mitte, .9); for (let i = 0; i < 26; i++) baum(r() * w, h * (.74 + r() * .04), 40 + r() * 50, mitte);
        huegel(h * .86, 8, lf, .85); for (let i = 0; i < 14; i++) baum(r() * w, h * (.9 + r() * .05), 70 + r() * 90, lf);
        if (th.land === "sumpf") { x.strokeStyle = lf; x.lineWidth = 2; for (let i = 0; i < 40; i++) { const sx = r() * w, sh = 20 + r() * 40; x.beginPath(); x.moveTo(sx, h); x.quadraticCurveTo(sx + 4, h - sh * .6, sx + (r() - .5) * 14, h - sh); x.stroke(); } }
        break;
      case "berge": { const berg = (y0, hoch, farbe) => { x.fillStyle = farbe; x.beginPath(); x.moveTo(0, h); let px = 0; x.lineTo(0, y0); while (px < w) { const b = 60 + r() * 120; x.lineTo(px + b / 2, y0 - hoch * (.4 + r() * .6)); px += b; x.lineTo(px, y0 - r() * 20); } x.lineTo(w, h); x.fill(); };
        berg(h * .7, h * .32, dunkler(th.h[2], .62)); berg(h * .82, h * .22, mitte); huegel(h * .92, 6, lf, .8); break; }
      case "huegel": huegel(h * .74, 14, mitte, .9); huegel(h * .88, 10, lf, .85);
        x.strokeStyle = lf; x.lineWidth = 2; for (let i = 0; i < 9; i++) { const sx = r() * w, sy = h * (.86 + r() * .06), l = 40 + r() * 40, a = -1.2 - r() * .6; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke(); } break;
      case "wasser": huegel(h * .58, 8, mitte, .9); x.fillStyle = dunkler(th.h[2], .35); x.fillRect(0, h * .62, w, h * .38);
        if (r() < 2) { x.fillStyle = lf; x.beginPath(); x.moveTo(w * .08, h * .62); x.lineTo(w * .28, h * .62); x.lineTo(w * .25, h * .66); x.lineTo(w * .11, h * .66); x.fill(); x.fillRect(w * .175, h * .46, 2, h * .16); x.beginPath(); x.moveTo(w * .18, h * .47); x.lineTo(w * .25, h * .6); x.lineTo(w * .18, h * .6); x.fill(); } break;
      case "tiefe": for (let i = 0; i < 7; i++) { const sx = r() * w; x.fillStyle = "rgba(230,255,200,.05)"; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + 40 + r() * 60, 0); x.lineTo(sx - 60 + r() * 200, h); x.lineTo(sx - 120 + r() * 100, h); x.fill(); }
        huegel(h * .86, 14, lf, .85); x.strokeStyle = lf; x.lineWidth = 3; for (let i = 0; i < 22; i++) { const sx = r() * w, sh = 40 + r() * 90; x.beginPath(); x.moveTo(sx, h); x.bezierCurveTo(sx + 14, h - sh * .3, sx - 14, h - sh * .6, sx + (r() - .5) * 20, h - sh); x.stroke(); } break;
      case "hoehle": case "kerker":
        x.fillStyle = lf; x.beginPath(); x.moveTo(0, 0); for (let px = 0; px <= w; px += 14) x.lineTo(px, 10 + r() * 30 + (r() < .2 ? 40 + r() * 70 : 0)); x.lineTo(w, 0); x.fill();
        x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 16) x.lineTo(px, h - 14 - r() * 26 - (r() < .15 ? 30 + r() * 50 : 0)); x.lineTo(w, h); x.fill();
        if (th.land === "kerker") { x.fillStyle = lf; for (let i = 0; i < 9; i++) x.fillRect(w * .58 + i * 26, h * .1, 6, h * .8); x.fillRect(w * .56, h * .1, 26 * 9 + 6, 8); x.fillRect(w * .56, h * .88, 26 * 9 + 6, 8);
          x.fillStyle = dunkler(th.h[2], .3); x.fillRect(w * .16, h * .32, w * .12, h * .2); }
        break;
      case "innen": case "boegen": {
        x.fillStyle = lf; x.fillRect(0, h * .9, w, h * .1);
        if (th.land === "innen") { for (let i = 0; i < 4; i++) x.fillRect(w * (.04 + i * .31), 0, 16, h); x.fillRect(0, h * .08, w, 14); x.fillRect(0, h * .3, w, 8);
          x.fillStyle = dunkler(th.h[2], .22); x.beginPath(); x.moveTo(w * .4, h * .9); x.lineTo(w * .4, h * .55); x.quadraticCurveTo(w * .5, h * .42, w * .6, h * .55); x.lineTo(w * .6, h * .9); x.fill(); }
        else { for (let i = 0; i < 5; i++) { const bx = w * (i / 4), bw = w * .1; x.fillRect(bx - bw / 2, h * .25, bw, h * .7); }
          x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * .3); for (let i = 4; i >= 1; i--) { const a = w * (i / 4), b = w * ((i - 1) / 4); x.lineTo(a - w * .05, h * .3); x.quadraticCurveTo((a + b) / 2, h * .02, b + w * .05, h * .3); } x.lineTo(0, h * .3); x.fill(); }
        break; }
      case "daecher": case "burg":
        huegel(h * .8, 6, mitte, .9); x.fillStyle = lf;
        if (th.land === "burg") { const bx = w * .3, by = h * .82; x.fillRect(bx, by - h * .3, w * .4, h * .3); for (let i = 0; i < 4; i++) { const tx = bx - 20 + i * (w * .4 / 3); x.fillRect(tx, by - h * .46, 40, h * .46); for (let z = 0; z < 4; z++) x.fillRect(tx + z * 11, by - h * .5, 7, 8); }
          for (let z = 0; z < 16; z++) x.fillRect(bx + z * (w * .4 / 16), by - h * .33, 10, 8); }
        else { let px = 0; while (px < w) { const b = 50 + r() * 70, hh = 40 + r() * 60, by = h * .9; x.fillRect(px, by - hh, b - 6, hh + 20); x.beginPath(); x.moveTo(px - 6, by - hh); x.lineTo(px + (b - 6) / 2, by - hh - 30 - r() * 20); x.lineTo(px + b, by - hh); x.fill();
            if (r() < .6) { x.fillStyle = "rgba(255,190,90,.55)"; x.fillRect(px + b * .3, by - hh * .6, 9, 11); x.fillStyle = lf; } px += b + 8; } }
        x.fillRect(0, h * .92, w, h * .08); break;
    }
    return c;
  }
  function wbTeilchen(th, w, h, neu) {
    const p = neu || {}, a = th.teil, R = Math.random;
    p.l = 0; p.max = 3 + R() * 6; p.g = 2 + R() * 3;
    if (a === "glut") { p.x = w * (th.lp[0] + (R() - .5) * .5); p.y = h * (th.lp[1] + R() * .05); p.vx = (R() - .5) * 12; p.vy = -20 - R() * 40; }
    else if (a === "funken") { p.x = w * th.lp[0] + (R() - .5) * 40; p.y = h * th.lp[1]; const ang = -Math.PI / 2 + (R() - .5) * 1.6, v = 80 + R() * 160; p.vx = Math.cos(ang) * v; p.vy = Math.sin(ang) * v; p.max = .8 + R() * 1.2; p.g = 1.5 + R() * 1.5; }
    else if (a === "tropfen") { p.x = R() * w; p.y = 30 + R() * 30; p.vx = 0; p.vy = 0; p.max = 4; p.g = 1.6; }
    else if (a === "blase") { p.x = R() * w; p.y = h + 10; p.vx = 0; p.vy = -25 - R() * 40; p.g = 2 + R() * 5; p.max = 14; }
    else if (a === "nebel") { p.x = R() * w; p.y = h * (.55 + R() * .4); p.vx = 6 + R() * 10; p.vy = 0; p.g = 50 + R() * 70; p.max = 12 + R() * 10; }
    else if (a === "pollen") { p.x = R() * w; p.y = R() * h; p.vx = 6 + R() * 10; p.vy = 3 + R() * 6; p.g = 1.5 + R() * 2; p.max = 6 + R() * 6; }
    else if (a === "sporen") { p.x = R() * w; p.y = h * (.5 + R() * .5); p.vx = (R() - .5) * 6; p.vy = -6 - R() * 10; p.g = 2 + R() * 3; p.max = 6 + R() * 6; }
    else { p.x = R() * w; p.y = R() * h; p.vx = (R() - .5) * 8; p.vy = (R() - .5) * 8; p.g = a === "gluehw" ? 2.5 + R() * 2 : 1 + R() * 1.5; p.max = 4 + R() * 6; }
    p.ph = R() * 6.3; return p;
  }
  function wbStart() {
    if (SEITE !== "welten") return;
    if (!WB.c) { WB.c = document.createElement("canvas"); WB.c.className = "zp-weltbild"; document.body.appendChild(WB.c); WB.x = WB.c.getContext("2d"); }
    WB.c.style.display = "block"; WB.letzt = 0; if (!WB.raf) WB.raf = requestAnimationFrame(wbBild);
  }
  function wbStop() { if (WB.raf) cancelAnimationFrame(WB.raf); WB.raf = 0; if (WB.c) WB.c.style.display = "none"; }
  function wbBild(jetzt) {
    WB.raf = 0; if (!zpRuhe || SEITE !== "welten") { wbStop(); return; }
    WB.raf = requestAnimationFrame(wbBild);
    if (jetzt - WB.letzt < 48) return; const dt = Math.min(.1, WB.letzt ? (jetzt - WB.letzt) / 1000 : .033); WB.letzt = jetzt;
    const c = WB.c, x = WB.x, w = window.innerWidth, h = window.innerHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; WB.bgKey = ""; }
    const m = wMix() || {}, id = m.welt ? m.welt.id : "_still", th = WB_TH[WB_WELT[id]] || (m.welt && m.welt.episch ? WB_TH.kampf : WB_TH.berge);
    /* Animationszeit statt Uhrzeit: rückt je Bild höchstens dt (≤ 0,1 s) vor – nach einem Hänger springen die Lichtbänder
       nicht (früher t = Uhrzeit: nach 2 s Stillstand sprang ein lautes Band bis zu ~70 px) */
    const klingt = !!m.laeuft || WB.gesamt > .06;
    const zielLauf = klingt ? 1 : WB_RUHE; if (WB.lauf == null) WB.lauf = zielLauf;
    WB.lauf += (zielLauf - WB.lauf) * (1 - Math.exp(-dt / 1.2));          /* weicher Übergang still ↔ Klang */
    const t = WB.ta = (WB.ta || jetzt / 1000) + dt * WB.lauf;
    if (WB.bgKey !== id + w + "x" + h) { WB.bg = wbHintergrund(th, id, w, h); WB.bgKey = id + w + "x" + h; WB.teile = []; WB.th = th; }
    let p = null; try { const a = WA(); p = a && a.pegel ? a.pegel() : null; } catch (_) {}
    const lv = v => Math.max(0, Math.min(1, ((v > 1e-5 ? 20 * Math.log10(v) : -90) + 54) / 48));
    const g = p ? lv(p.gesamt) : 0; WB.gesamt += ((g > WB.gesamt ? .5 : .08)) * (g - WB.gesamt);
    const bet = (m.betten || []), n = Math.min(8, bet.length);
    for (let i = 0; i < n; i++) { const z = p && p.betten ? lv(p.betten[i] || 0) : 0; WB.pegel[i] = (WB.pegel[i] || 0) + (z > (WB.pegel[i] || 0) ? .35 : .06) * (z - (WB.pegel[i] || 0)); }
    x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.drawImage(WB.bg, 0, 0);
    /* Lichtquelle (Feuer, Mond, Kerzen …) atmet mit dem Gesamtpegel */
    const lx = th.lp[0] * w, ly = th.lp[1] * h, rad = Math.max(w, h) * (.28 + WB.gesamt * .22 + Math.sin(t * 1.7) * .015);
    x.globalCompositeOperation = "lighter"; const lg = x.createRadialGradient(lx, ly, 0, lx, ly, rad);
    lg.addColorStop(0, th.licht + "66"); lg.addColorStop(.35, th.licht + "22"); lg.addColorStop(1, th.licht + "00"); x.fillStyle = lg; x.globalAlpha = .45 + WB.gesamt * .55; x.fillRect(0, 0, w, h);
    /* die Schichten als Lichtbänder */
    for (let i = 0; i < n; i++) {
      const L = WB.pegel[i] || 0, ruht = bet[i].ruht || !bet[i].v, base = h * (.3 + i * (.4 / Math.max(1, n))), A = 3 + L * 34, k1 = .006 + i * .0013, s1 = .5 + i * .17;
      x.globalAlpha = ruht ? .06 : .1 + L * .55; x.strokeStyle = WB_BAND[i % WB_BAND.length]; x.lineWidth = 1 + L * 3.5; x.beginPath();
      for (let px = -10; px <= w + 10; px += 14) { const y = base + Math.sin(px * k1 + t * s1 + i * 1.3) * A + Math.sin(px * k1 * 2.3 - t * .8 + i) * A * .45; px < 0 ? x.moveTo(px, y) : x.lineTo(px, y); }
      x.stroke(); x.globalAlpha *= .35; x.lineWidth *= 4; x.stroke();
    }
    /* Teilchen */
    const ziel = { glut: 60, funken: 50, staub: 50, gluehw: 26, pollen: 40, tropfen: 6, blase: 26, sporen: 40, nebel: 10 }[th.teil] || 30;
    while (WB.teile.length < ziel) WB.teile.push(wbTeilchen(th, w, h));
    const spr = wbSprite(th.tf), schub = WB.lauf * (1 + WB.gesamt * 1.5), tdt = dt * WB.lauf;
    for (const q of WB.teile) {
      q.l += tdt; if (q.l > q.max || q.y < -60 || q.y > h + 60 || q.x < -120 || q.x > w + 120) { wbTeilchen(th, w, h, q); continue; }
      if (th.teil === "funken" || th.teil === "tropfen") q.vy += (th.teil === "funken" ? 120 : 260) * tdt;
      if (th.teil === "glut" || th.teil === "sporen" || th.teil === "blase") q.vx += Math.sin(t * 2 + q.ph) * 8 * tdt;
      if (th.teil === "gluehw" || th.teil === "staub") { q.vx += (Math.random() - .5) * 20 * tdt; q.vy += (Math.random() - .5) * 20 * tdt; q.vx *= .99; q.vy *= .99; }
      q.x += q.vx * dt * schub; q.y += q.vy * dt * schub;
      const leben = Math.min(1, q.l / .4, (q.max - q.l) / .8);
      let al = leben * (th.teil === "gluehw" ? Math.max(0, Math.sin(t * 2.2 + q.ph)) : th.teil === "nebel" ? .14 : .75);
      if (th.teil === "tropfen") { x.globalAlpha = .7 * leben; x.strokeStyle = th.tf; x.lineWidth = 1.4; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x, q.y - 6 - q.vy * .03); x.stroke(); continue; }
      if (th.teil === "blase") { x.globalAlpha = .45 * leben; x.strokeStyle = th.tf; x.lineWidth = 1; x.beginPath(); x.arc(q.x, q.y, q.g, 0, 7); x.stroke(); continue; }
      x.globalAlpha = al; const d = q.g * 4; x.drawImage(spr, q.x - d / 2, q.y - d / 2, d, d);
    }
    /* Wetter */
    const wt = klingt ? m.wetter : null, regen = { niesel: 40, regen: 110, gewitter: 160, sturm: 140 }[wt] || 0, schnee = wt === "schnee" ? 90 : 0, wind = wt === "wind" ? 18 : wt === "sturm" ? 10 : 0;
    const wz = regen || schnee || wind; while (WB.wetter.length < wz) WB.wetter.push({ x: Math.random() * w, y: Math.random() * h, v: .6 + Math.random() * .6 }); if (WB.wetter.length > wz) WB.wetter.length = wz;
    if (wz) {
      const schraeg = wt === "sturm" ? .55 : wt === "wind" ? 1 : .12; x.lineWidth = schnee ? 0 : 1;
      x.strokeStyle = "rgba(235,225,205,1)"; x.fillStyle = "rgba(250,245,235,1)"; x.beginPath();
      for (const q of WB.wetter) {
        if (wind && !regen) { q.x += 420 * q.v * dt; q.y += 10 * dt; if (q.x > w + 80) { q.x = -80; q.y = Math.random() * h; } x.moveTo(q.x, q.y); x.lineTo(q.x - 60 * q.v, q.y - 2); continue; }
        if (schnee) { q.y += 40 * q.v * dt; q.x += Math.sin(t + q.v * 9) * 14 * dt; if (q.y > h) { q.y = -4; q.x = Math.random() * w; } x.moveTo(q.x + 1.6 * q.v, q.y); x.arc(q.x, q.y, 1.6 * q.v, 0, 7); continue; }
        q.y += 620 * q.v * dt; q.x += 620 * q.v * schraeg * dt; if (q.y > h) { q.y = -20; q.x = Math.random() * w * 1.2 - w * .2; }
        x.moveTo(q.x, q.y); x.lineTo(q.x - 14 * schraeg, q.y - 14);
      }
      x.globalAlpha = schnee ? .75 : wind && !regen ? .12 : .28; schnee ? x.fill() : x.stroke();
    }
    /* Gewitter: ab und zu ein Blitz */
    if (wt === "gewitter" || wt === "sturm") {
      if (!WB.naechsterBlitz) WB.naechsterBlitz = t + 4 + Math.random() * 8;
      if (t > WB.naechsterBlitz) { WB.blitz = 1; WB.naechsterBlitz = t + 5 + Math.random() * 10; let bx = w * (.15 + Math.random() * .7), by = 0; WB.bolzen = [[bx, by]]; while (by < h * .6) { by += 20 + Math.random() * 30; bx += (Math.random() - .5) * 50; WB.bolzen.push([bx, by]); } }
    } else WB.naechsterBlitz = 0;
    if (WB.blitz > .02) {
      x.globalAlpha = WB.blitz * .35; x.fillStyle = "#f6ecff"; x.fillRect(0, 0, w, h);
      if (WB.bolzen && WB.blitz > .5) { x.globalAlpha = WB.blitz; x.strokeStyle = "#fff8ff"; x.lineWidth = 2.5; x.beginPath(); WB.bolzen.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }
      WB.blitz *= Math.pow(.02, dt);
    }
    x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
    /* weicher Rand unten, damit Schrift lesbar bleibt */
    const vg = x.createLinearGradient(0, h * .7, 0, h); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); x.fillStyle = vg; x.fillRect(0, h * .7, w, h * .3);
  }
  function zpRuheAn() {
    if (TOUR.an) return;
    if (zpRuhe || $(".zyn-menue")) return; zpRuhe = true; BT.sichtT = 0; document.documentElement.classList.add("zyn-ruhe"); zpRuheZeichnen(); ledsMelden(); if (SEITE === "welten") wbStart();
  }
  function zpRuheAus() { zpRuhe = false; BT.sichtT = 0; wbStop(); document.documentElement.classList.remove("zyn-ruhe"); if (zpRuheEl) zpRuheEl.innerHTML = ""; zpZeichnen(true); ledsMelden(); }
  function zpRuheZeichnen() {
    if (!zpRuheEl || !zpRuhe) return;
    const z = pz() || {}, L = window.ImresPult && window.ImresPult.listen ? window.ImresPult.listen() : null;
    let titel = "", unter = "", quellen = "";
    if (SEITE === "welten") {
      const a = $(".welt.an"); titel = a ? kurzName(a.querySelector(".nm") || a) : W("Stille", "Silence"); const sy = a && a.querySelector(".sym");
      unter = (sy ? sy.textContent : "🌿") + " " + W("Klangwelt", "Soundscape");
      quellen = $$("[data-szene][aria-pressed=true], [data-ger].an").slice(0, 8).map(el => '<span class="q"><b>' + esc2(teil((el.textContent || "").split("⏳")[0].replace(/\s+/g, " "), "")[0] || "✦") + "</b>" + esc2(teil((el.textContent || "").split("⏳")[0].replace(/\s+/g, " "), "")[1]) + "</span>").join("");
    } else {
      titel = z.laeuft && L ? teil(L.namen.st[z.stimmung] || "", "")[1] : W("Die Bühne wartet", "The stage is waiting");
      unter = z.kulLaeuft && L && z.kulisse && z.kulisse !== "keine" ? L.namen.kul[z.kulisse] || "" : W("kein Hintergrund", "no backdrop");
      const gesehen = new Set();
      quellen = $$("#lautenwerk .lw-karte .lw-kquelle").map(el => { const n = (el.getAttribute("title") || "").split(" – ")[0].trim(); if (!n || gesehen.has(n)) return ""; gesehen.add(n); const sv = el.querySelector("svg"); return '<span class="q">' + (sv ? sv.outerHTML : "") + esc2(n) + "</span>"; }).join("");
    }
    /* nur neu schreiben, wenn sich etwas geändert hat – vorher wurde die Tafel jede Sekunde neu aufgebaut (Layout + Malen) */
    const html = '<div class="zr-kopf"><div class="zr-titel">' + esc2(titel) + '</div><div class="zr-unter">' + esc2(unter) + (z.laeuft ? " · ♩ " + Math.round(z.tempoJetzt || z.tempo || 0) : "") + "</div></div>" + '<div class="zr-uhr">' + zrUhr() + "</div>" +
      (quellen ? '<div class="zr-quellen">' + quellen + "</div>" : "") + '<div class="zr-tipp">' + W("Taste, Regler oder Bildschirm – weiter geht’s", "Any button, knob or touch to continue") + "</div>";
    if (html !== zpRuheHtml || !zpRuheEl.firstChild) { zpRuheHtml = html; zpRuheEl.innerHTML = html; }
  }
  /* Tasten als 4 Spalten à 5 (unten → oben), so wie sie auf dem V5 liegen */
  const SPALTEN = [["LEFT", "BACK", "REC", "ALT", "MENU"], ["DOWN", "UP", "STOP", "TEMPO", "MIXER"], ["RIGHT", "SEL", "PLAY", "PAD", "CTRL"], ["F4", "F3", "F2", "F1", "ZS3"]];
  const FLAMME = ["#ff2a00", "#ff5a00", "#ff9000", "#ffc830", "#fff0c0"];
  const balkenSpitze = [0, 0, 0, 0], balkenWert = [0, 0, 0, 0], balkenMax = [.3, .3, .3, .3];
  let balkenDaten = null;
  function zpBalken() {
    const a = MESSER.filter(x => x.context.state === "running").pop(), t = Date.now() / 1000;
    if (!a) return [0, 1, 2, 3].map(i => .12 + .1 * Math.sin(t * 1.3 + i));
    if (!balkenDaten || balkenDaten.length !== a.frequencyBinCount) balkenDaten = new Uint8Array(a.frequencyBinCount);
    a.getByteFrequencyData(balkenDaten);
    const hz = a.context.sampleRate / a.fftSize, mittel = (lo, hi) => { let s = 0, n = 0; for (let i = Math.max(1, Math.floor(lo / hz)); i <= Math.min(balkenDaten.length - 1, Math.ceil(hi / hz)); i++) { s += balkenDaten[i]; n++; } return n ? s / n / 255 : 0; };
    const roh = [mittel(30, 160), mittel(160, 700), mittel(700, 3000), mittel(3000, 11000)];
    return roh.map((v, i) => { balkenMax[i] = Math.max(v, balkenMax[i] * .997, .08); const x = Math.max(0, Math.min(1, Math.pow(v / balkenMax[i], 1.6) * 1.05)); balkenWert[i] = x > balkenWert[i] ? x : balkenWert[i] * .82 + x * .18; balkenSpitze[i] = Math.max(balkenWert[i], balkenSpitze[i] - .035); return balkenWert[i]; });
  }
  function flammeFarbe(h, w) {
    const stufe = w * 5 - h; /* > 1: ganz an, 0..1: anglühen */
    if (stufe >= 1) return FLAMME[h];
    if (stufe > 0) return dimm(FLAMME[h], .15 + .85 * stufe);
    return h === 0 ? "#200800" : "#000000";
  }
  function zpLeds(f) {
    if (zpSeite === "beats" && !zpRuhe) {
      const P = BP(), info = beatsInfo(), d0 = zpDef("beats");
      if (P && info) { const dat = P.beatsDaten(beatsTeil(info)) || {}, sp = beatSpur(info), g = Math.floor(BC.s / 4) * 4, kopf = info.laeuft ? info.schritt : -1;
        const tj = beatsTeil(info), blink = Math.floor(Date.now() / 300) % 2 === 0;
        if (BC.mod) ["F1", "F2", "F3", "F4"].forEach((nm, k) => { f[nm] = VAR[k] === tj ? "#000000" : blink ? (BC.mod === "ZS3" ? "#fff0c0" : "#ff9a40") : "#000000"; });
        else if (alt) ["F1", "F2", "F3", "F4"].forEach((nm, k) => { const p = VAR[k]; f[nm] = p === tj ? ALT_FARBE : info.naechsterLoop === p ? (blink ? ALT_FARBE : "#000000") : info.belegt && info.belegt[p] ? dimm(ALT_FARBE, .35) : dimm(ALT_FARBE, .06); });
        else ["F1", "F2", "F3", "F4"].forEach((nm, k) => { const i = g + k, an = (dat[sp.id] || [])[i] >= 0; f[nm] = i === kopf ? "#fff4e0" : an ? d0.led : (i === BC.s ? dimm("#f4c45a", .5) : dimm(d0.led, .12)); }); }
      ["PLAY", "STOP", "TEMPO", "ZS3", "CTRL"].forEach(k => { const id = ZB.tasten[(alt ? "ALT+" : "") + k]; const c = aktFarbe(id); f[k] = aktAktiv(id) ? c : dimm(c, .38); });
      f.PAD = "#ff9a40"; f.REC = BC.liveRec ? "#ff1a30" : dimm("#ff1a30", .3); f.SEL = "#f4c45a"; f.LEFT = f.RIGHT = f.UP = f.DOWN = dimm("#fff0c0", .35);
      f.MIXER = BANK_FARBE[bankName()] || "#ffc830"; f.ALT = alt ? ALT_FARBE : dimm(ALT_FARBE, .18); f.MENU = dimm("#ffcf50", .5); f.BACK = dimm("#ff4020", .45); return;
    }
    if (zpRuhe) { const b = zpBalken(); SPALTEN.forEach((sp, c) => sp.forEach((k, h) => { f[k] = flammeFarbe(h, b[c]); })); return; }
    const d = zpDef(zpSeite), b = zpBlattJetzt(), blink = Math.floor(Date.now() / 450) % 2 === 0, i = ZP_SEITEN.findIndex(x => x.id === zpSeite);
    ["F1", "F2", "F3", "F4"].forEach((nm, k) => { const it = b[(alt ? 4 : 0) + k]; f[nm] = !it ? "#000000" : it.an ? d.led : it.vor ? (blink ? d.led : "#000000") : it.fav ? dimm(d.led, .6) : dimm(d.led, .3); });
    ["PLAY", "STOP", "PAD", "REC", "TEMPO", "ZS3", "CTRL"].forEach(k => { const id = ZB.tasten[(alt ? "ALT+" : "") + k]; if (!id || id === "nichts") { f[k] = "#000000"; return; } const c = aktFarbe(id); f[k] = aktAktiv(id) ? c : dimm(c, .38); });
    f.MIXER = BANK_FARBE[bankName()] || "#ffc830"; f.ALT = alt ? ALT_FARBE : dimm(ALT_FARBE, .18); f.MENU = dimm("#ffcf50", .5); f.BACK = dimm("#ff4020", .45);
    f.SEL = zpCursor >= 0 ? "#f4c45a" : dimm("#f4c45a", .15);
    if (alt) { f.LEFT = dimm(ZP_SEITEN[(i + ZP_SEITEN.length - 1) % ZP_SEITEN.length].led, .6); f.RIGHT = dimm(ZP_SEITEN[(i + 1) % ZP_SEITEN.length].led, .6); f.UP = f.DOWN = zpGruppen.length > 1 ? dimm("#ffffff", .3) : "#000000"; }
    else { f.LEFT = f.RIGHT = zpListe.length > 1 ? dimm("#ffffff", .3) : dimm("#ffffff", .08); f.UP = f.DOWN = dimm("#ffffff", .12); }
  }
  if (PULT) {
    if (modus === "klang" || modus === "musik") { document.documentElement.classList.remove("zyn-m-" + modus); modus = "buehne"; schreib("imres-zyn-modus", "buehne"); document.documentElement.classList.add("zyn-m-buehne"); }
    document.documentElement.classList.add("zyn-pult");
    const st = document.createElement("style");
    st.textContent = `
html.zyn-pult, html.zyn-pult body { overflow: hidden !important; }
/* Rechenzeit sparen: alles, was unter dem Pult liegt, bewegt sich nicht und wird nicht gemalt */
html.zyn-pult body *:not(.lw-buehne, .lw-buehne *, .zp, .zp *, .zp-ruhe, .zp-ruhe *, .zyn-osd, .zyn-osd *, .zyn-echo, .zyn-echo *, .zyn-menue, .zyn-menue *) { animation: none !important; transition: none !important; }
html.zyn-pult body canvas:not(.lw-buehne canvas), html.zyn-pult body video { display: none !important; }
html.zyn-pult body .zr-raum canvas#zr-c { display: block !important; }
html.zyn-pult body > *:not(.zp, .zp-ruhe, .zp-weltbild, .zyn-osd, .zyn-echo, .zyn-menue, .zyn-update, .zp-tour, #imres-logo, script, style) { content-visibility: hidden; }
html.zyn-pult.zyn-bb body > *:has(.lw-buehne), html.zyn-pult.zyn-ruhe body > *:has(.lw-buehne) { content-visibility: visible !important; } /* !important: die Regel darüber ist durch #imres-logo in :not() spezifischer */
html.zyn-pult .zyn-leiste { display: none !important; }
/* Bühnenbild: hinter dem Pult (gedimmt) und als Ruhebild */
/* alles andere der Webseite unsichtbar machen – nur die Bühne (und Pult/Ruhebild) malen */
html.zyn-pult.zyn-bb body *, html.zyn-pult.zyn-ruhe body * { visibility: hidden !important; }
html.zyn-pult.zyn-pult body .lw-buehne, html.zyn-pult.zyn-pult body .lw-buehne *,
html.zyn-pult.zyn-pult body .zp, html.zyn-pult.zyn-pult body .zp *, html.zyn-pult.zyn-pult body .zp-ruhe, html.zyn-pult.zyn-pult body .zp-ruhe *,
html.zyn-pult.zyn-pult body .zp-weltbild, html.zyn-pult.zyn-pult body .zyn-osd, html.zyn-pult.zyn-pult body .zyn-osd *, html.zyn-pult.zyn-pult body .zyn-echo, html.zyn-pult.zyn-pult body .zyn-echo *, html.zyn-pult.zyn-pult body .zyn-menue, html.zyn-pult.zyn-pult body .zyn-menue *, html.zyn-pult.zyn-pult body .zyn-update, html.zyn-pult.zyn-pult body .zyn-update *, html.zyn-pult.zyn-pult body .zp-tour, html.zyn-pult.zyn-pult body .zp-tour * { visibility: visible !important; }
html.zyn-pult.zyn-bb body::before, html.zyn-pult.zyn-bb body::after, html.zyn-pult.zyn-ruhe body::before, html.zyn-pult.zyn-ruhe body::after { display: none !important; }
html.zyn-pult.zyn-ruhe body, html.zyn-pult.zyn-bb body { background: #0d0a10 !important; }
html.zyn-pult.zyn-pult.zyn-bb #lautenwerk .lw-buehne.lw-buehne, html.zyn-pult.zyn-pult.zyn-ruhe #lautenwerk .lw-buehne.lw-buehne {
  display: block !important; position: fixed !important; left: 0 !important; top: 0 !important; right: 0 !important; bottom: 0 !important; width: auto !important; height: auto !important;
  z-index: 2147480000 !important; margin: 0 !important; border-radius: 0 !important; border: 0 !important; grid-column: auto !important; }
html.zyn-pult.zyn-bb .zp { background: rgba(14, 10, 18, .74); }
html.zyn-pult.zyn-bb .zp-kopf, html.zyn-pult.zyn-bb .zp-fuss { background: rgba(28, 22, 36, .88); }
html.zyn-pult.zyn-bb .zp-regler { background: rgba(22, 17, 29, .86); }
html.zyn-pult.zyn-bb .zp-k { background: rgba(29, 23, 38, .78) !important; }
html.zyn-ruhe .zp { opacity: 0; pointer-events: none; transition: opacity .8s; }
.zp { transition: opacity .25s; }
.zp-weltbild { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 2147482490; display: none; pointer-events: none; }
html:not(.zyn-ruhe) .zp-weltbild { display: none !important; }
html.zyn-pult.zyn-ruhe.zyn-welten body canvas.zp-weltbild { display: block !important; visibility: visible !important; opacity: 1 !important; }
.zp-ruhe { position: fixed; inset: 0; z-index: 2147482500; display: none; pointer-events: auto; color: #ebe2cc; font: 600 16px/1.2 system-ui, sans-serif; }
html.zyn-ruhe .zp-ruhe { display: block; }
.zp-ruhe .zr-kopf { position: absolute; left: 14px; top: 12px; padding: 8px 14px; border-radius: 12px; background: rgba(14, 10, 18, .55); border: 1px solid rgba(255, 200, 48, .35); }
.zp-ruhe .zr-titel { font-size: 26px; color: #ffd75a; text-shadow: 0 0 12px rgba(255, 200, 48, .45); }
.zp-ruhe .zr-unter { font-size: 15px; color: #e8dcc4; margin-top: 3px; }
.zp-ruhe .zr-quellen { position: absolute; left: 10px; right: 10px; bottom: 34px; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.zp-ruhe .q { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; background: rgba(14, 10, 18, .62); border: 1px solid rgba(240, 220, 160, .35); font-size: 14px; color: #f0e4c8; }
.zp-ruhe .q svg { width: 20px; height: 20px; color: #ffd75a; flex: none; } .zp-ruhe .q b { font-size: 18px; }
.zp-ruhe .zr-tipp { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: 12px; color: rgba(235, 226, 204, .55); }
.zp { position: fixed; inset: 0; z-index: 2147481000; background: #120e18; color: #ebe2cc; font: 600 15px/1.2 system-ui, sans-serif; display: grid; grid-template-columns: minmax(0, 1fr) 176px; grid-template-rows: 50px minmax(0, 1fr) 42px; user-select: none; -webkit-tap-highlight-color: transparent; }
.zp button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.zp-kopf { grid-column: 1 / 3; display: flex; align-items: center; gap: 4px; padding: 0 8px; background: #1c1624; border-bottom: 1px solid #3a2f48; min-width: 0; }
.zp-tab { padding: 8px 9px !important; border-radius: 9px; color: #b8a998 !important; white-space: nowrap; font-size: 15.5px !important; border: 2px solid color-mix(in srgb, var(--f) 45%, transparent) !important; }
.zp-tab .zp-sym { font-size: 18px; }
.zp-tab.an { background: linear-gradient(160deg, color-mix(in srgb, var(--f) 70%, #fff8e0) 0%, var(--f) 45%, color-mix(in srgb, var(--f) 75%, #000) 100%) !important; color: #140e06 !important; box-shadow: 0 0 10px color-mix(in srgb, var(--f) 45%, transparent); }
.zp-status { margin-left: auto; font-size: 13px; color: #c8bba6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; padding-left: 8px; }
.zp-status b { color: #f2cf6a; } .zp-status .rec { color: #ff5050; } .zp-status .alt { color: #e080e0; }
.zp-mitte { display: grid; grid-template-rows: 30px minmax(0, 1fr); padding: 4px 8px 8px; min-width: 0; min-height: 0; }
.zp-gruppe { display: flex; align-items: center; justify-content: space-between; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--f); }
.zp-blatt { display: flex; align-items: center; gap: 6px; } .zp-blatt button { padding: 0 12px !important; font-size: 20px; color: #e0d3be !important; }
.zb { display: grid; grid-template-columns: 92px repeat(var(--n), minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 3px; min-height: 0; }
.zb-name { font-size: 12.5px !important; text-align: left !important; padding: 0 4px !important; border-radius: 6px; color: #d8cbb6 !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: 1px solid transparent !important; }
.zb-name .zb-h { font-style: normal; font-size: 9px; color: #ffc830; }
.zb-name.cur { border-color: #f4c45a !important; color: #fff0c0 !important; } .zb-name.stumm { opacity: .4; text-decoration: line-through; }
.zb-z { border-radius: 5px; background: #221b2c !important; border: 1px solid #3a2f48 !important; font-size: 10px !important; color: #140e06 !important; font-weight: 800; padding: 0 !important; }
.zb-z.eins { background: #2c2338 !important; }
.zb-z.an { background: color-mix(in srgb, var(--f) calc(var(--h, 1) * 100%), #3a2a1a) !important; border-color: var(--f) !important; }
.zb-z.stumm.an { opacity: .45; }
.zb-z.kopf { box-shadow: inset 0 0 0 2px #fff4e0; }
.zb-vars { margin-left: 10px; } .zb-knoepfe { display: flex; gap: 6px; margin-left: auto; } .zb-knoepfe button { font-size: 12px !important; padding: 2px 9px !important; border-radius: 7px; border: 1px solid #5a4a3a !important; background: #241c2c !important; color: #f0dca0 !important; }
.zb-knoepfe button.an { background: #ff1a30 !important; color: #fff !important; border-color: #ff6a70 !important; animation: zpblink 1s steps(2) infinite; }
.zb-padsbox { display: grid; grid-template-rows: minmax(0, 1.25fr) minmax(0, 1fr); gap: 6px; min-height: 0; }
.zb-pads { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px; min-height: 0; }
.zb-pad { touch-action: none; user-select: none; border-radius: 12px; border: 2px solid color-mix(in srgb, var(--p) 55%, #2a2234); background: linear-gradient(160deg, color-mix(in srgb, var(--p) 22%, #1d1726), #17111e); display: grid; grid-template-columns: auto 1fr; grid-template-rows: 1fr auto; align-items: center; padding: 4px 8px; gap: 0 6px; min-height: 0; overflow: hidden; }
.zb-pad span { font-size: 26px; grid-row: 1 / 3; } .zb-pad b { font-size: 15px; color: #f4e6cc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .zb-pad small { font-size: 10px; color: var(--p); font-weight: 700; }
.zb-pad.cur { border-color: var(--p); box-shadow: 0 0 0 2px color-mix(in srgb, var(--p) 40%, transparent); }
.zb-pad.stumm { opacity: .4; }
/* Blitz nur über die Deckkraft einer Auflage: das rechnet der Grafikteil, die Kachel wird nicht neu gemalt */
.zb-pad { position: relative; } .zb-pad::after { content: ""; position: absolute; inset: -2px; border-radius: inherit; background: var(--p); box-shadow: 0 0 22px var(--p); opacity: 0; pointer-events: none; }
.zb-pad.blitz::after { animation: zbblitz .22s ease-out; } .zb-pad.blitz2::after { animation: zbblitz2 .22s ease-out; }
@keyframes zbblitz { 0% { opacity: .85; } 100% { opacity: 0; } } @keyframes zbblitz2 { 0% { opacity: .85; } 100% { opacity: 0; } }
.zb.klein { grid-template-columns: 26px repeat(var(--n), minmax(0, 1fr)); gap: 2px; }
.zb.klein .zb-name { font-size: 12px !important; padding: 0 !important; text-align: center !important; }
.zb.klein .zb-z { font-size: 0 !important; border-radius: 3px; }
.zb-z.cur { outline: 2px solid #f4c45a; outline-offset: 1px; }
.zyn-menue.zyn-tastatur { width: 96vw !important; max-width: 780px !important; }
.zyn-tast { display: flex; flex-direction: column; gap: 5px; width: 100%; }
.zt-reihe { display: flex; gap: 5px; justify-content: center; width: 100%; }
.zyn-menue .zt-reihe button { min-width: 0 !important; width: auto !important; flex: 1 1 0 !important; height: 42px; padding: 0 !important; font-size: 19px !important; text-align: center !important; justify-content: center !important; display: flex !important; align-items: center; }
.zyn-menue .zt-reihe .zt-breit { flex: 4 1 0 !important; } .zyn-menue .zt-reihe .zt-ok { flex: 2 1 0 !important; background: #3a5a20 !important; }
.zb-vars { display: flex; align-items: center; gap: 4px; color: #a99d8c; font-size: 11px; }
.zb-var { width: 26px; height: 22px; border-radius: 5px; border: 1px solid #5a4a6a !important; color: #c8bba6 !important; font-size: 13px !important; }
.zb-var.voll { border-color: #b04ad0 !important; } .zb-var.an { background: #b04ad0 !important; color: #140e06 !important; } .zb-var.vor { animation: zpblink .6s steps(2) infinite; }
.zb-leer { display: flex; align-items: center; justify-content: center; color: #c8bba6; }
.zp-blatt em { font-style: normal; font-size: 12px; color: #c8bba6; min-width: 46px; text-align: center; }
.zp-gruppe small { text-transform: none; letter-spacing: 0; color: #776d60; font-size: 10.5px; margin-left: 6px; }
.zp-blatt i { width: 7px; height: 7px; border-radius: 50%; background: #3a2f48; } .zp-blatt i.an { background: var(--f); }
.zp-kacheln { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 7px; min-height: 0; }
.zp-k { position: relative; display: flex !important; flex-direction: column; justify-content: center; align-items: center; gap: 1px; padding: 6px 6px 7px !important; border-radius: 14px; border: 2px solid #3a2f48 !important; background: radial-gradient(120% 90% at 50% 18%, #2a2134, #1a1422 70%) !important; text-align: center; min-width: 0; overflow: hidden; container-type: size; }
.zp-k.leer { border-style: dashed !important; opacity: .35; }
.zp-k .zp-f { position: absolute; top: 5px; right: 7px; font-size: 11.5px; font-weight: 700; color: #a99d8c; border: 1px solid #5a5060; border-radius: 4px; padding: 1px 5px; }
.zp-k .zp-f.alt { color: #e0a0ff; border-color: #8040b0; }
.zp-k .zp-stern { position: absolute; top: 3px; right: 40px; font-size: 16px; color: #ffd75a; }
.zp-k .zp-still { position: absolute; left: 7px; top: 5px; font-size: 15px; opacity: .9; }
.zp-k.fav { border-color: color-mix(in srgb, var(--f) 55%, #3a2f48) !important; }
.zp-k .zp-s { font-size: clamp(30px, 42cqh, 72px); line-height: 1; margin: 0; padding: 0; filter: drop-shadow(0 2px 6px rgba(0,0,0,.55)); }
.zp-k .zp-n { font-size: clamp(13px, 14cqh, 18px); font-weight: 700; line-height: 1.12; max-width: 100%; hyphens: auto; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.zp-k .zp-v { font-size: clamp(10px, 9cqh, 13px); color: var(--f); }
.zp-k.an { border-color: var(--f) !important; background: color-mix(in srgb, var(--f) 22%, #1d1726) !important; box-shadow: 0 0 14px color-mix(in srgb, var(--f) 40%, transparent); }
.zp-k.vor { border-style: dashed !important; border-color: var(--f) !important; animation: zpblink 1s steps(2) infinite; }
.zp-k.cur { outline: 3px solid #f4c45a; outline-offset: 1px; }
.zp-k.lauf { overflow: hidden; }
.zp { touch-action: pan-y; } .zp .zp-kopf { touch-action: none; }
/* Kachelbilder: Medaillon in der Farbwelt der Kachel (--k) */
.zp .zp-mitte .zp-k:not(.leer):not(.an) { background: radial-gradient(120% 95% at 50% 16%, color-mix(in srgb, var(--k, #2a2134) 17%, #241c2e), #17121f 72%) !important; border-color: color-mix(in srgb, var(--k, #3a2f48) 26%, #3a2f48) !important; }
.zp .zp-mitte .zp-k.an { background: radial-gradient(120% 95% at 50% 16%, color-mix(in srgb, var(--k) 36%, #241c2e), color-mix(in srgb, var(--k) 12%, #17121f) 75%) !important; border-color: var(--k) !important; box-shadow: 0 0 16px color-mix(in srgb, var(--k) 45%, transparent); }
.zp-k .zp-s.zp-med { width: clamp(34px, 46cqh, 74px); height: clamp(34px, 46cqh, 74px); flex: none; border-radius: 50%; display: grid; place-items: center; font-size: inherit; filter: none;
  background: radial-gradient(circle at 36% 30%, color-mix(in srgb, var(--k) 62%, #fff4dc 8%), color-mix(in srgb, var(--k) 34%, #1a1422) 72%);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--k) 60%, #fff4dc 25%), inset 0 -4px 8px rgba(0, 0, 0, .3), 0 2px 7px rgba(0, 0, 0, .45); margin-bottom: 2px; }
.zp-k .zp-med .zp-emo { font-size: clamp(19px, 26cqh, 42px); line-height: 1; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .55)); }
.zp-k .zp-med.zp-gem { background: radial-gradient(circle at 36% 28%, color-mix(in srgb, var(--k) 70%, #fff4dc 10%), color-mix(in srgb, var(--k) 30%, #120d18) 78%); }
.zp-k .zp-med svg { width: 68%; height: 68%; fill: none; stroke: #fff8ea; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
.zp-k .zp-med svg .f { fill: rgba(255, 248, 234, .2); } .zp-k .zp-med svg .v { fill: #fff8ea; stroke: none; } .zp-k .zp-med svg .d { opacity: .6; }
.zp-k.an .zp-med { box-shadow: inset 0 0 0 2px #fff4dc, 0 0 12px color-mix(in srgb, var(--k) 70%, transparent); }
/* Takt-Leuchten (nur Deckkraft/Größe – das rechnet der Grafikteil, nicht das Skript) */
.zp.takt .zp-mitte .zp-k.an::after, .zp.atem .zp-mitte .zp-k.an::after { content: ""; position: absolute; inset: -3px; border-radius: 16px; border: 2px solid var(--k, var(--f)); box-shadow: 0 0 18px var(--k, var(--f)); opacity: 0; pointer-events: none; }
.zp.takt .zp-mitte .zp-k.an::after { animation: zptglow var(--bd, .5s) ease-out var(--ph, 0s) infinite; }
.zp.atem .zp-mitte .zp-k.an::after { animation: zptatem 4.8s ease-in-out infinite; }
@keyframes zptglow { 0% { opacity: .9; } 55%, 100% { opacity: 0; } }
@keyframes zptatem { 0%, 100% { opacity: 0; } 50% { opacity: .55; } }
.zp-eq { position: absolute; left: 9px; bottom: 8px; display: flex; gap: 2px; align-items: flex-end; height: 15px; pointer-events: none; }
.zp-eq i { width: 3px; height: 15px; background: var(--k, var(--f)); border-radius: 1px; transform-origin: 50% 100%; transform: scaleY(.3); opacity: .9; }
.zp.takt .zp-eq i { animation: zpteq var(--bd, .5s) ease-out var(--ph, 0s) infinite; }
.zp.takt .zp-eq i:nth-child(2) { animation-duration: calc(var(--bd, .5s) * 2); } .zp.takt .zp-eq i:nth-child(3) { animation-duration: calc(var(--bd, .5s) / 2); }
@keyframes zpteq { 0% { transform: scaleY(1); } 75%, 100% { transform: scaleY(.25); } }
.zp.takt .zp-bank::after { content: ""; display: inline-block; width: 7px; height: 7px; margin-left: 6px; border-radius: 50%; background: #ffc830; vertical-align: middle; opacity: .15; animation: zptglow var(--bd, .5s) ease-out var(--ph, 0s) infinite; }
/* Begrüßung */
.zp-tour { position: fixed; left: 50%; bottom: 44px; transform: translateX(-50%); z-index: 2147482700; width: 470px; max-width: 94vw; background: #1d1626; border: 2px solid #ffc830; border-radius: 16px; padding: 12px 16px 10px; color: #f4ead4; font: 600 15px/1.3 system-ui, sans-serif; box-shadow: 0 10px 34px rgba(0, 0, 0, .65); }
.zp-tour b { color: #ffc830; } .zp-tour .zt-t { font-size: 18px; } .zp-tour .zt-u { color: #cbbfa8; font-size: 13.5px; margin-top: 3px; }
.zp-tour .zt-f { display: flex; align-items: center; gap: 8px; margin-top: 9px; } .zp-tour .zt-p { display: flex; gap: 5px; flex: 1; } .zp-tour .zt-p i { width: 8px; height: 8px; border-radius: 50%; background: #4a3e58; } .zp-tour .zt-p i.an { background: #ffc830; }
.zp-tour button { font: 700 13px system-ui, sans-serif; padding: 6px 12px; border-radius: 9px; border: 1px solid #5a4c68; background: #2a2134; color: #e8dcc4; } .zp-tour button.los { background: #ffc830; color: #1a1206; border-color: #ffc830; }
.zp.tour-dreh0 .zp-r[data-zp-r="0"] { outline: 3px solid #ffc830; outline-offset: -2px; border-radius: 10px; animation: zptatem 1.6s ease-in-out infinite; }
.zp.tour-kachel .zp-mitte .zp-k:not(.leer) { outline: 2px dashed color-mix(in srgb, #ffc830 70%, transparent); outline-offset: 2px; }
.zp.tour-tabraum [data-zp-tab="raum"] { outline: 3px solid #ffc830; outline-offset: 1px; }
.zyn-hg-l { max-height: 250px; overflow: auto; font-size: 12px; line-height: 1.3; }
.zyn-hg-l div { display: flex; gap: 8px; padding: 3px 2px; border-bottom: 1px solid #2c2436; } .zyn-hg-l div.i { opacity: .55; }
.zyn-hg-l b { flex: none; width: 52px; color: #ffc830; text-align: right; } .zyn-hg-l i { color: #b8a8c8; font-style: normal; font-size: 11px; }
.zp-mitte.zr-m { grid-template-rows: minmax(0, 1fr); }
.zr-raum { position: relative; height: 100%; min-height: 0; border-radius: 14px; overflow: hidden; background: #0e0a14; touch-action: none; }
.zr-raum canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.zr-info { position: absolute; left: 8px; top: 6px; display: flex; flex-direction: column; gap: 1px; max-width: 42%; pointer-events: none; font-size: 12.5px; color: #e8dcc4; background: rgba(20, 14, 26, .72); border-radius: 9px; padding: 5px 9px; }
.zr-info:empty { display: none; } .zr-info b { font-size: 14.5px; color: #fff4dc; } .zr-info small { color: #b8a8c8; font-size: 11px; }
.zr-tipp { position: absolute; right: 8px; bottom: 5px; max-width: 46%; text-align: right; font-size: 10.5px; color: #a898b8; pointer-events: none; line-height: 1.25; }
.zp-k.lauf::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: var(--p, 0%); background: linear-gradient(90deg, color-mix(in srgb, var(--k, var(--f)) 22%, transparent), color-mix(in srgb, var(--k, var(--f)) 48%, transparent)); border-right: 2px solid var(--k, var(--f)); pointer-events: none; }
.zp-k.lauf .zp-s, .zp-k.lauf .zp-n, .zp-k.lauf .zp-v { position: relative; }
.zyn-menue .zyn-ck-kopf { margin: 0 0 8px; padding: 8px 12px; border-radius: 10px; font-weight: 700; font-size: 15px; background: rgba(90, 208, 138, .14); color: #a8f0c4; }
.zyn-menue .zyn-ck-kopf.warn { background: rgba(255, 200, 48, .14); color: #ffe08a; } .zyn-menue .zyn-ck-kopf.fehl { background: rgba(255, 90, 74, .16); color: #ffb4a8; }
.zyn-menue .zyn-ck button[class*="ck-"] { border-left: 5px solid #5ad08a; } .zyn-menue .zyn-ck button.ck-warn { border-left-color: #ffc830; } .zyn-menue .zyn-ck button.ck-fehl { border-left-color: #ff5a4a; background: rgba(255, 90, 74, .1); } .zyn-menue .zyn-ck button.ck-aus { border-left-color: #6a6070; }
.zp-status .zp-sperre { color: #ffc830; }
.zp-ruhe .zr-uhr { position: absolute; right: 14px; top: 12px; display: flex; gap: 8px; font-size: 17px; }
.zp-ruhe .zr-uhr:empty { display: none; } .zp-ruhe .zr-uhr span { padding: 6px 12px; border-radius: 12px; background: rgba(14, 10, 18, .6); border: 1px solid rgba(240, 220, 160, .35); color: #f0dca0; }
.zp-ruhe .zr-uhr .rec { color: #ff6a6a; border-color: rgba(255, 74, 74, .55); }
.zp-status .zp-schlaf { color: #f0dca0; }
.zyn-menue .zyn-qr { display: flex; gap: 16px; align-items: center; margin: 4px 0 10px; text-align: left; }
.zyn-menue .zyn-qr .qr { flex: none; width: 168px; height: 168px; border-radius: 12px; overflow: hidden; background: #fff8ea; display: grid; place-items: center; box-shadow: 0 0 0 2px #ffc830, 0 0 22px rgba(255, 200, 48, .25); }
.zyn-menue .zyn-qr .qr svg { width: 100%; height: 100%; display: block; } .zyn-menue .zyn-qr .qr span { font-size: 30px; color: #120e18; }
.zyn-menue .zyn-qr b { color: #ffc830; font-size: 16px; } .zyn-menue .zyn-qr p { margin: 6px 0; font-size: 13px; color: #d8ccb4; line-height: 1.35; font-weight: 500; }
.zyn-menue .zyn-qr code { display: block; font-size: 14px; color: #fff4dc; background: #2a2134; border-radius: 8px; padding: 4px 8px; margin: 4px 0; word-break: break-all; }
.zyn-menue .zyn-qr small { color: #a89f8f; font-size: 12px; }
.zp-k .zp-dauer { color: #d8ccb4; font-weight: 600; } .zp-k.an .zp-dauer { color: #fff4dc; }
.zp-k:active { transform: scale(.97); }
@keyframes zpblink { 50% { border-color: #3a2f48 !important; } }
.zst { text-align: center; padding: 4px 0 8px; } .zst-note { font-size: 64px; font-weight: 800; line-height: 1.05; color: #f0dca0; }
.zst-skala { position: relative; height: 22px; margin: 6px 40px; border-radius: 11px; background: linear-gradient(90deg, #ff6a3a, #ffc830 38%, #30ff70 47%, #30ff70 53%, #ffc830 62%, #ff6a3a); opacity: .9; }
.zst-skala i { position: absolute; left: 50%; top: -4px; bottom: -4px; width: 2px; background: #fff8ec; } .zst-skala b { position: absolute; left: 50%; top: -6px; width: 6px; height: 34px; margin-left: -3px; border-radius: 3px; background: #fff; box-shadow: 0 0 8px #fff; transition: left .1s; }
.zst-info { font-size: 16px; color: #e8dcc0; margin-top: 6px; }
.zp-misch { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.zp-mfs { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 8px 10px 10px; min-height: 0; }
.zp-mfs.zwei { grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px 10px; padding: 4px 10px 6px; }
.zp-mfs.zwei .zp-mf { opacity: .55; padding: 3px 4px; gap: 2px; } .zp-mfs.zwei .zp-mf.aktiv { opacity: 1; border-color: var(--m); }
.zp-mfs.zwei .zp-mf.leer { opacity: .2; } .zp-mfs.zwei .zp-mf strong { font-size: 13px; } .zp-mfs.zwei .zp-mf em { font-size: 11.5px; } .zp-mfs.zwei .zp-mf i { min-height: 20px; }
.zp-mf { display: flex; flex-direction: column; align-items: center; gap: 5px; background: #1d1726; border: 2px solid color-mix(in srgb, var(--m) 45%, #2a2234); border-radius: 12px; padding: 6px 4px; min-height: 0; min-width: 0; }
.zp-mf > span { font-size: 12px; font-weight: 800; color: var(--m); }
.zp-mf i { flex: 1; width: 34px; border-radius: 8px; background: #2c2436; display: flex; align-items: flex-end; overflow: hidden; min-height: 40px; }
.zp-mf i b { display: block; width: 100%; background: linear-gradient(0deg, color-mix(in srgb, var(--m) 60%, #000), var(--m)); border-radius: 6px; }
.zp-mf .mfb { flex: 1; display: flex; gap: 4px; min-height: 0; justify-content: center; touch-action: none; }
.zp-mf .mfb i.fd { position: relative; width: 30px; }
.zp-mf .mfb i.fd u, .zp-mf .mfb i.fd s { position: absolute; left: 0; right: 0; height: 2px; margin-bottom: -1px; text-decoration: none; pointer-events: none; }
.zp-mf .mfb i.fd u { background: rgba(255, 244, 220, .55); } .zp-mf .mfb i.fd s { background: #ff4a2a; height: 3px; box-shadow: 0 0 4px #ff4a2a; }
.zp-mf .mfb i.pm { position: relative; flex: none; width: 7px; min-height: 40px; border-radius: 3px; background: linear-gradient(0deg, #3fa86a 0%, #a8c040 55%, #ffc830 78%, #ff3a2a 96%); display: block; }
.zp-mf .mfb i.pm b { position: absolute; top: 0; left: 0; right: 0; height: 100%; background: #241d2e; border-radius: 0; transform-origin: 50% 0; transform: scaleY(1); } /* scaleY statt height: kein Neu-Layout, kein Neu-Malen – nur der Grafikteil schiebt */
.zp-mfs.mx .zp-mf { touch-action: none; user-select: none; }
.zp-mfs.mx .zp-mf em { font-size: 13.5px; font-weight: 700; color: #fff4dc; }
.zp-mf.stumm { filter: grayscale(.85) brightness(.75); border-style: dashed; } .zp-mf.stumm em { color: #c8b8a0; }
.zp-mfs.zwei .zp-mf.solo, .zp-mf.solo { opacity: 1; border-color: var(--m); box-shadow: 0 0 12px color-mix(in srgb, var(--m) 70%, transparent), inset 0 0 8px color-mix(in srgb, var(--m) 35%, transparent); }
.zp-mf.clip { border-color: #ff3a2a !important; } .zp-mf.clip i.pm { box-shadow: 0 0 8px #ff3a2a; }
.zp-ab { display: flex; gap: 4px; flex: none; text-transform: none; letter-spacing: 0; }
.zp-ab button { padding: 2px 8px !important; font-size: 12px; border-radius: 6px; border: 1px solid #4a3e58 !important; background: #1d1726 !important; color: #b8ac98 !important; }
.zp-ab button.an { border-color: var(--f) !important; color: #140e06 !important; background: var(--f) !important; font-weight: 800; }
.zp-mf strong { font-size: 14px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.zp-mf em { font-style: normal; font-size: 12.5px; color: #e8dcc0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.zp-regler { border-left: 4px solid var(--b); display: grid; grid-template-rows: 22px repeat(4, minmax(0, 1fr)); grid-template-columns: minmax(0, 1fr); background: #16111d; min-height: 0; min-width: 0; overflow: hidden; }
.zp-bank small { font-weight: 600; font-size: 9.5px; letter-spacing: 0; margin-left: 6px; opacity: .75; }
.zp-rn em { font-style: normal; } .zp-rn em.lp { color: #ffd75a; } .zp-rn em.rec { color: #ff3040; animation: zpblink 1s steps(2) infinite; }
.zp-bank { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; font-weight: 700; letter-spacing: .06em; color: #140e06; background: linear-gradient(160deg, color-mix(in srgb, var(--b) 65%, #fff) 0%, var(--b) 50%, color-mix(in srgb, var(--b) 75%, #000) 100%); padding: 3px 10px; }
.zp-r { padding: 6px 10px; border-bottom: 1px solid #2a2234; display: flex; flex-direction: column; justify-content: center; gap: 5px; min-width: 0; }
.zp-rn { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .zp-rn small { color: #f0dca0; }
.zp-r i { display: block; height: 9px; border-radius: 4px; background: #2c2436; overflow: hidden; } .zp-r i b { display: block; height: 100%; background: var(--b); }
.zp-rv { display: flex; justify-content: space-between; gap: 4px; font-size: 13.5px; color: #d8cbb6; min-width: 0; }
.zp-rv > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 0 1 auto; }
.zp-rv small { font-size: 9.5px; color: #807666; align-self: end; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 0 1 auto; }
.zp-fuss { grid-column: 1 / 3; display: flex; gap: 4px; align-items: center; padding: 0 8px; background: #1c1624; border-top: 1px solid #3a2f48; overflow: hidden; }
.zp-fuss button { display: flex; align-items: center; gap: 5px; padding: 5px 7px !important; border: 1px solid color-mix(in srgb, var(--c) 55%, #3a2f48) !important; border-radius: 7px; font-size: 12.5px; white-space: nowrap; flex: 0 1 auto; min-width: 0; overflow: hidden; }
.zp-fuss button i { width: 9px; height: 9px; border-radius: 50%; background: var(--c); box-shadow: 0 0 6px var(--c); flex: none; }
.zp-fuss button b { color: #ebe2cc; }
`;
    document.head.appendChild(st);
    zpEl.className = "zp"; document.body.appendChild(zpEl);
    zpRuheEl = document.createElement("div"); zpRuheEl.className = "zp-ruhe"; document.body.appendChild(zpRuheEl);
    zpRuheEl.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); zpAktiv(true); });
    document.documentElement.classList.toggle("zyn-bb", bildHinten() && SEITE === "buehne");
    setInterval(() => { const s = ruheSek(); if (!zpRuhe && s && Date.now() - zpLetzte > s * 1000 && !$(".zyn-menue")) zpRuheAn(); if (zpRuhe) zpRuheZeichnen(); }, 1000);
    setInterval(() => { if (zpRuhe) { try { ledsMelden(); } catch (_) {} } }, 200);
    let favT = 0, favUnterdrueck = false;
    zpEl.addEventListener("pointerdown", e => { const pd = e.target.closest("[data-zb-pad]"); if (pd) { e.preventDefault(); beatPad(+pd.dataset.zbPad); $$(".zb-pad.cur", zpEl).forEach(x => x.classList.remove("cur")); pd.classList.add("cur"); } });
    zpEl.addEventListener("pointerdown", e => { zpLetzte = Date.now(); zpZeiger = true; const k = e.target.closest("[data-zp-k]"); if (!k) return; const i = +k.dataset.zpK; clearTimeout(favT); favT = setTimeout(() => { favUnterdrueck = true; zpFavUmschalten(i); }, 1500); });
    const zeigerLos = () => { zpZeiger = false; clearTimeout(favT); };
    zpEl.addEventListener("pointerup", zeigerLos); zpEl.addEventListener("pointercancel", zeigerLos); zpEl.addEventListener("pointerleave", zeigerLos);
    zpEl.addEventListener("contextmenu", e => e.preventDefault());
    /* Wischen: ein Finger über die Kacheln = nächste/vorige Leiste (wie ◀ ▶), über die Reiter oben oder mit zwei Fingern = nächstes Fenster
       (Stimmung → Ort → Momente …). Nach einem Wisch zählt das Loslassen nicht als Tippen. */
    const WI = { p: new Map(), max: 0, t0: 0, ziel: null, sperreBis: 0 };
    zpEl.addEventListener("pointerdown", e => {
      if (!WI.p.size) { WI.max = 0; WI.t0 = performance.now(); WI.ziel = e.target; }
      WI.p.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); WI.max = Math.max(WI.max, WI.p.size);
    }, true);
    zpEl.addEventListener("pointermove", e => { const q = WI.p.get(e.pointerId); if (q) { q.x = e.clientX; q.y = e.clientY; } }, true);
    const wischEnde = e => {
      const q = WI.p.get(e.pointerId); if (!q) return; WI.p.delete(e.pointerId); if (e.type === "pointercancel") { if (!WI.p.size) WI.max = 0; return; }
      q.x = e.clientX; q.y = e.clientY; WI.fertig = WI.fertig || []; WI.fertig.push(q); if (WI.p.size) return;
      const l = WI.fertig; WI.fertig = []; const zwei = WI.max >= 2, dauer = performance.now() - WI.t0;
      const dx = l.reduce((a, x) => a + (x.x - x.x0), 0) / l.length, dy = l.reduce((a, x) => a + (x.y - x.y0), 0) / l.length;
      if (Math.abs(dx) < 55 || Math.abs(dx) < 1.6 * Math.abs(dy) || dauer > 900 || $(".zyn-menue")) return;
      const z = WI.ziel && WI.ziel.closest ? WI.ziel : null, s = dx < 0 ? 1 : -1;
      if (zwei || (z && z.closest(".zp-kopf"))) { WI.sperreBis = performance.now() + 400; tourMelde("wisch"); zpSeiteSchritt(s); const d = ZP_SEITEN.find(x => x.id === zpSeite); if (d) zeige(d.sym + " " + d.name); return; }
      if (!z || panelAktiv() || zpSeite === "beats" || z.closest(".zr-raum, .zp-r, .zp-mf") || !z.closest(".zp-mitte")) return;
      WI.sperreBis = performance.now() + 400; tourMelde("wisch");
      if (!zpBlaettern(s)) zeige("↔ " + W("nur eine Leiste", "only one row"), null, W("mit zwei Fingern: nächstes Fenster", "two fingers: next window"));
    };
    zpEl.addEventListener("pointerup", wischEnde, true); zpEl.addEventListener("pointercancel", wischEnde, true);
    zpEl.addEventListener("click", e => { if (performance.now() < WI.sperreBis) { e.preventDefault(); e.stopPropagation(); } }, true);
    /* Mischer per Touch: Fader ziehen (hoch/runter), lange halten = Solo */
    let mfZug = null, mfUnterdrueck = false;
    zpEl.addEventListener("pointerdown", e => { const mf = e.target.closest("[data-zp-mf]"); if (!mf || !panelAktiv() || e.target.closest("button")) return;
      const i = +mf.dataset.zpMf, r = panelListe()[i], fd = mf.querySelector(".fd"); if (!r || r === ZP_PARAM.nichts) return;
      mfUnterdrueck = false; mfZug = { i, r, y: e.clientY, v0: r.lies(), h: fd ? fd.getBoundingClientRect().height : 100, zieht: false, k: mischAktiv() ? mixKeys()[i] : null };
      try { mf.setPointerCapture(e.pointerId); } catch (_) {}
      if (mfZug.k) mfZug.t = setTimeout(() => { if (mfZug && !mfZug.zieht) { mfUnterdrueck = true; mxSolo(mfZug.k); mfZug = null; } }, 650); });
    zpEl.addEventListener("pointermove", e => { const z = mfZug; if (!z) return; const dy = z.y - e.clientY;
      if (!z.zieht) { if (Math.abs(dy) < 8) return; z.zieht = true; clearTimeout(z.t); mfUnterdrueck = true;
        if (z.k && (MX.stumm[z.k] != null || mxBlend[z.k])) { if (mxBlend[z.k]) { clearInterval(mxBlend[z.k].t); delete mxBlend[z.k]; } delete MX.stumm[z.k]; mxMerken(); z.v0 = z.r.lies(); } }
      let v = rasten(z.v0 + dy / Math.max(40, z.h) * (z.r.hi - z.r.lo), z.r); if (z.k) v = Math.min(v, Math.max(z.v0, mxKlemmen(z.k, v)));
      if (v !== z.r.lies()) { z.r.setz(v); zpReglerAnzeige(); } });
    const mfLos = () => { if (mfZug) { clearTimeout(mfZug.t); const war = mfZug.zieht; mfZug = null; if (war) zpZeichnen(true); } };
    zpEl.addEventListener("pointerup", mfLos); zpEl.addEventListener("pointercancel", () => { mfLos(); mfUnterdrueck = false; });
    zpEl.addEventListener("click", e => {
      if (favUnterdrueck) { favUnterdrueck = false; return; }
      const tb = e.target.closest("[data-zp-tab]"); if (tb) { zpSeiteSetzen(tb.dataset.zpTab); return; }
      if (e.target.closest("[data-zb-pad]")) return;
      if (e.target.closest("[data-zb-ansicht]")) { padsUmschalten(); return; }
      if (e.target.closest("[data-zb-padlaut]")) { const P = BP(), l = [1, 1.6, 2.2, 3, .6], v = P.padLaut(); P.padLaut(l[(l.findIndex(x => x > v + .01) + l.length) % l.length] || 1); zeige("🔊 " + W("Pads ", "Pads ") + Math.round(P.padLaut() * 100) + " %", null, W("wie laut die Pads beim Einspielen klingen", "how loud the pads play")); zpZeichnen(true); return; }
      if (e.target.closest("[data-zb-rec]")) { taste("REC", "kurz"); return; }
      const zv = e.target.closest("[data-zb-var]"); if (zv) { varWechseln(+zv.dataset.zbVar); return; }
      const zb = e.target.closest("[data-zb-r]");
      if (zb) { BC.r = +zb.dataset.zbR; if (zb.dataset.zbS != null) { BC.s = +zb.dataset.zbS; beatUmschalten(BC.s); } else { const info = beatsInfo(), sp = info && beatSpur(info); if (sp) BP().beatsAnschlag(sp.id, sp.art === "an" ? 0 : (BC.ton[sp.id] || 0)); zpZeichnen(true); } return; }
      const k = e.target.closest("[data-zp-k]"); if (k) { zpCursor = -1; zpAusloesen(+k.dataset.zpK); return; }
      if (e.target.closest("[data-zp-gruppe]")) { zpGruppeSchritt(1); return; }
      const bl = e.target.closest("[data-zp-blatt]"); if (bl) { zpBlaettern(+bl.dataset.zpBlatt); return; }
      const ta = e.target.closest("[data-zp-taste]"); if (ta && ta.dataset.zpTaste === "PAD" && zpSeite === "beats" && !alt) { beatPad(); return; }
      if (ta) { taste(ta.dataset.zpTaste, "kurz"); ledsMelden(); return; }
      const mxab = e.target.closest("[data-mx-ab]"); if (mxab) { mxAB(mxab.dataset.mxAb); return; }
      if (e.target.closest("[data-mx-menue]")) { mxMenue(); return; }
      const mf = e.target.closest("[data-zp-mf]"); if (mf) { if (mfUnterdrueck) { mfUnterdrueck = false; return; } const i = +mf.dataset.zpMf;
        if (mischAktiv()) { const k = mixKeys()[i]; if (MX_STUMMBAR.includes(k)) { mxStumm(k, true); return; } }
        reiheTipp = i > 3; try { zpDruck(i % 4); } finally { reiheTipp = null; } zpZeichnen(true); return; }
      const r = e.target.closest("[data-zp-r]"); if (r) { zpDruck(+r.dataset.zpR); }
    });
    if (SEITE === "buehne") { let versuche = 0; const einfachSicher = () => {
      const fertig = window.ImresPult && $("#lautenwerk .lw-pult"); if (!fertig) { if (versuche++ < 60) setTimeout(einfachSicher, 500); return; }
      if (!$('#lautenwerk [data-etab]') && lies("imres-lw-modus", "einfach") === "alles") { schreib("imres-lw-modus", "einfach"); pultKlick("data-aktion", "modus"); }
      else if (!$('#lautenwerk [data-etab]')) { schreib("imres-lw-modus", "einfach"); if (versuche++ < 60) { setTimeout(einfachSicher, 500); return; } }
      setTimeout(() => { const b = $('#lautenwerk [data-etab="ort"]'); if (b) klick(b); }, 400);
    }; setTimeout(einfachSicher, 800); } /* Zusätze (Wetter) sind nur im Reiter „Ort“ im Pult */
    let zpFehlerEl = null;
    const zpFehler = e => { if (!zpFehlerEl) { zpFehlerEl = document.createElement("div"); zpFehlerEl.style.cssText = "position:fixed;left:8px;bottom:46px;z-index:2147482600;max-width:784px;padding:4px 8px;border-radius:6px;background:#5a0a10;color:#fff;font:12px system-ui;visibility:visible"; document.body.appendChild(zpFehlerEl); }
      zpFehlerEl.textContent = "⚠ " + (e && e.message ? e.message : e) + (e && e.stack ? " · " + String(e.stack).split("\n")[1] : ""); };
    try { zpZeichnen(true); } catch (e) { zpFehler(e); }
    setTimeout(() => { try { bankenNeu(); } catch (_) {} }, 3000);
    setInterval(() => { if (zpRuhe || document.hidden) return; try { zpZeichnen(); if (zpFehlerEl) { zpFehlerEl.remove(); zpFehlerEl = null; } } catch (e) { console.warn("zp", e); zpFehler(e); } }, 700);
    /* Musik weiter vorausplanen, damit kurze Ruckler der Oberfläche nicht hörbar werden */
    const vorlaufSetzen = () => { if (window.ImresPult && window.ImresPult.vorlauf) window.ImresPult.vorlauf(.7); else setTimeout(vorlaufSetzen, 500); }; if (SEITE === "buehne") vorlaufSetzen();
  }

  /* ---------- Verbindung zur Brücke ---------- */
  /* Der Ereignis-Strom wird bewacht (seit 1.26): Die Brücke schickt alle 15 s ein Lebenszeichen. Bleibt 50 s alles aus,
     obwohl die Verbindung „offen“ aussieht (halb tote Verbindung – EventSource merkt das von selbst nie, und dann kämen
     keine Tasten mehr an), wird neu verbunden. Nur wenn diese Brücke Lebenszeichen kennt (ältere tun es nicht). */
  const STROM = { es: null, zuletzt: 0, kenntLebt: false, neu: 0, schonOffen: false, still: 50000 };
  setInterval(() => {
    if (!STROM.es || !STROM.kenntLebt || performance.now() - STROM.zuletzt < STROM.still) return;
    STROM.neu++; hgMerken("info", 0, "Ereignis-Strom still – neu verbunden");
    try { STROM.es.close(); } catch (_) {}
    verbinden();
  }, 5000);
  function verbinden() {
    let es; try { es = new EventSource("/zyn/ereignisse"); } catch (_) { return; }
    STROM.es = es; STROM.zuletzt = performance.now();
    es.onmessage = m => { STROM.zuletzt = performance.now(); let e; try { e = JSON.parse(m.data); } catch (_) { return; }
      if (e && e.typ === "lebt") { STROM.kenntLebt = true; return; } ereignisEinreihen(e); };
    es.onerror = () => { /* EventSource verbindet sich selbst neu */ };
    es.onopen = () => {   /* neu verbunden (Brücke neu gestartet): Zuhören wieder einrichten, ohne die Seite neu zu laden */
      STROM.zuletzt = performance.now();
      if (!STROM.schonOffen) { STROM.schonOffen = true; return; }
      /* während der Lücke kann ein Loslassen verloren gegangen sein (seit 1.26): nichts bleibt gehalten */
      try { alleLos("Brücke neu verbunden"); } catch (err) { fehlerMerken("alleLos", err); }
      /* die neue Brücke weiß nichts mehr: Tastenlicht (sonst bleiben alle LEDs dunkel, bis sich etwas ändert), Stand der
         Aufnahme, Optionen und „was läuft“ neu abgleichen */
      try { ledMerk = ""; fernLetzt = ""; ledsMelden(); aufnahmeHolen(); fetch("/zyn/optionen").then(r => r.json()).then(o => optSetzen(o, true)).catch(() => {}); } catch (_) {}
      try { if (window.ImresSprache && window.ImresSprache.grammatikSenden) window.ImresSprache.grammatikSenden(); sprLaden(); } catch (_) {}
    };
  }
  /* ---------- Schlange der Brücken-Meldungen (seit 1.33) ----------
     Bis 1.32 wurde jede Meldung sofort und ganz im Rückruf des Ereignis-Stroms abgearbeitet. Kamen mehrere kurz
     hintereinander (Dauertest: Zufallstasten, Reglerfluten, Fernbedienung), lagen sie alle im selben Bild – gemessen
     am 16.12.2026: ein Bild mit fünf Rückrufen, zusammen 641 ms, der längste 358 ms; am Gerät 2775 ms
     („EventSource.onmessage @581749“, Dauertest alles-2026-12-16_104748).
     Jetzt kommt jede Meldung in eine Schlange, die in Teilschritten abgearbeitet wird: Nach dem Zeitbudget gibt der
     Haupt-Faden ab (setTimeout 0) und macht im nächsten Zug weiter – dazwischen kommen Ton, Zeichnen und Tasten dran.
     Läuft Ton im Browser, ist das Budget kleiner: Ton hat Vorrang vor dem Zeichnen.
     Was klingen muss, wartet nie: MIDI-Noten, Takt, Notausgang und „neu laden“ gehen sofort durch. */
  const SCHLANGE = { l: [], an: false, laeuft: false, budget: 40, budgetTon: 20, max: 300, uebersprungen: 0 };
  const SOFORT_TYP = { midi: 1, "neu-laden": 1, notausgang: 1, spieler: 1 };   /* Ton, Spieler-Klänge und Notausgang dürfen nie warten */
  const NUR_NEUESTE = { optionen: 1, aufnahme: 1, szene: 1, ablauf: 1, sperre: 1 };   /* Zustands-Meldungen: nur die jüngste zählt */
  const tonLaeuft = () => { try { return MESSER.some(a => a && a.context && a.context.state === "running"); } catch (_) { return false; } };
  function ereignisEinreihen(e) {
    if (!e || typeof e !== "object") return;
    /* Schon beim Einreihen merken, welche Taste gerade hereinkam: Stockt es noch im Empfang (und nicht erst beim
       Abarbeiten), soll der Bericht trotzdem sagen, wobei es stockte (seit 1.24 „Ereignis: taste F1 lang“). */
    ereignisMerken(e);
    if (SOFORT_TYP[e.typ]) { ereignis(e); return; }
    const l = SCHLANGE.l;
    /* gleichartige Zustands-Meldungen überholen einander: nur die jüngste sagt, wie es gerade steht */
    if (NUR_NEUESTE[e.typ]) { const i = l.findIndex(x => x.typ === e.typ); if (i >= 0) { l[i] = e; schlangeStarten(); return; } }
    /* Reglerdrehungen desselben Reglers zusammenfassen: zehn einzelne Schritte sind ein Schritt um zehn */
    if (e.typ === "dreh") { const z = l[l.length - 1]; if (z && z.typ === "dreh" && z.nr === e.nr && !z.fern === !e.fern) { z.d += e.d; schlangeStarten(); return; } }
    if (l.length >= SCHLANGE.max) { l.shift(); SCHLANGE.uebersprungen++; }   /* lieber eine alte Meldung verlieren als hängen */
    l.push(e); schlangeStarten();
  }
  /* Immer im nächsten Zug abarbeiten, nie im Rückruf selbst: Der Rückruf des Ereignis-Stroms darf nie rechnen, sonst
     steht genau dort wieder die Bedienung (im Bericht „EventSource.onmessage 2775 ms“, ausgelöst von einer einzigen
     Taste nach einer Pause). Die paar Millisekunden, die setTimeout kostet, merkt keine Hand. */
  function schlangeStarten() {
    if (SCHLANGE.an) return;
    SCHLANGE.an = true;
    setTimeout(schlangeLeeren, 0);
  }
  function schlangeLeeren() {
    SCHLANGE.an = false; SCHLANGE.laeuft = true;
    const ab = performance.now(), budget = tonLaeuft() ? SCHLANGE.budgetTon : SCHLANGE.budget;
    while (SCHLANGE.l.length) {
      const e = SCHLANGE.l.shift();
      try { ereignis(e); } catch (err) { fehlerMerken("Ereignis", err); }
      if (performance.now() - ab >= budget) break;   /* Teilschritt zu Ende – abgeben und im nächsten Zug weiter */
    }
    SCHLANGE.laeuft = false;
    if (SCHLANGE.l.length) schlangeStarten();
  }
  /* Welche Meldung gerade dran ist – für den Stillstands-Bericht („Ereignis: taste F1 lang“) */
  function ereignisMerken(e) {
    if (!e || e.typ === "midi") return;
    HG.ereignis = { t: performance.now(), text: [e.typ, e.name || e.id || e.nr, e.art || e.an || e.d].filter(x => x !== undefined && x !== "").join(" ") };
    HG.evListe.push(HG.ereignis); if (HG.evListe.length > 24) HG.evListe.shift();
  }
  /* Ein Ereignis der Brücke (Taste, Regler, MIDI, Fernbedienung …). Ein Fehler darin legt nie das Pult lahm: er wird gefangen
     UND ins Hänger-Protokoll geschrieben (seit 1.26 – vorher stand er nur in der Konsole, die am Gerät niemand sieht). */
  function ereignis(e) {
      if (!e || typeof e !== "object") return;
      ereignisMerken(e);
      try {
        if (e.typ === "taste") taste(e.name, e.art);
        else if (e.typ === "dreh") dreh(e.nr, e.d);
        else if (e.typ === "kombi") kombiAktion(e.id, e.an);
        else if (e.typ === "kombi-dreh") kombiDreh(e.id, e.d);
        else if (e.typ === "midi") midi(e);
        else if (e.typ === "neu-laden") location.reload();
        else if (e.typ === "optionen") optSetzen(e.optionen || {}, true);
        else if (e.typ === "notausgang") { zeige("⏏ " + W("Notausgang: zurück ins Mischpult …", "Emergency exit: back to the mixer …")); }
        else if (e.typ === "aufnahme") { const war = aufnahmeAn; aufnahmeStand(e); if (!e.an && SPUR.an) spurenStopp(true); if (e.an && e.spuren && !SPUR.an) spurenStart().catch(() => {}); if (e.an && !war) aufSeit = Date.now(); leisteZeichnen(); if (PULT) zpZeichnen(true);
          if (e.fehler) zeige("⚠ " + esc2(e.fehler), null, W("Aufnahme beendet", "recording stopped")); }
        else if (e.typ === "sprache") sprEreignis(e);
        else if (e.typ === "spieler") spielerEreignis(e);
        else if (e.typ === "szene") szeneAnwenden(e);
        else if (e.typ === "ablauf") { ablaufStand.an = !!e.an; ablaufStand.n = e.n; ablaufStand.jetzt = e.jetzt; if (PULT) zpZeichnen(true); }
        else if (e.typ === "sperre") { if (!!e.an !== SPERRE) { SPERRE = !!e.an; schreib("imres-zp-sperre", SPERRE ? "1" : "0"); if (PULT) zpZeichnen(true); } }
        else if (e.typ === "wert" || e.typ === "aktion" || e.typ === "kachel" || e.typ === "blatt" || e.typ === "seite") fernBefehl(e);
        else if (e.typ === "verloren") alleLos("Ereignisse gingen verloren");   /* Brücke: Warteschlange lief über oder der Tasten-Helfer kam nicht durch */
      } catch (err) { console.warn("zyn", err); fehlerMerken("Ereignis " + (HG.ereignis && e.typ !== "midi" ? HG.ereignis.text : "midi " + (e.art || "")), err); }
      try { if (e.typ !== "dreh") ledsMelden(); } catch (err) { fehlerMerken("LEDs", err); }
  }
  /* Nichts bleibt gehalten (seit 1.26): geht ein Loslassen verloren (Brücke startet neu, Tasten-Helfer kommt nicht durch,
     Handy der Fernbedienung weg), blieben sonst ALT, gehaltene Effekte (Stotter, Filter zu …), ADMIN + REC oder ein
     gedrückter Regler für immer „unten“. */
  function alleLos(grund) {
    const war = alt || adminUnten || recUnten || Object.keys(gehalten).length || Object.keys(haltenMerk).length || (recHalt && recHalt.laeuft);
    alt = false; adminUnten = false; adminBenutzt = false; recUnten = false; zpWeck = null;
    try { recHaltAbbruch(true); } catch (_) {}
    try { if (SPR && SPR.spricht) sprAbbruch(); } catch (_) {}
    Object.keys(gehalten).forEach(k => delete gehalten[k]);
    Object.keys(haltenMerk).forEach(id => { try { zpHalten(id, false); } catch (_) {} delete haltenMerk[id]; });
    [0, 1, 2, 3].forEach(nr => { clearTimeout(mxHalt[nr]); drehGedrueckt[nr] = false; drehGedreht[nr] = false; });
    Object.keys(favTimer).forEach(k => { clearTimeout(favTimer[k]); delete favTimer[k]; }); Object.keys(favVerbraucht).forEach(k => delete favVerbraucht[k]);
    BC.mod = null; BC.modBenutzt = false;
    if (war && grund) hgMerken("info", 0, "Gehaltenes losgelassen: " + grund);
    try { leisteZeichnen(); if (PULT && zpEl) zpZeichnen(true); ledsMelden(); } catch (_) {}
  }
  verbinden();

  /* Beat-Builder (Komplettansicht): der Knopf „🧭 Einfach“ führt zurück ins Pult */
  if (!PULT && SEITE === "buehne") document.addEventListener("click", e => {
    const b = e.target && e.target.closest && e.target.closest('#lautenwerk [data-aktion="modus"]'); if (!b) return;
    if (lies("imres-lw-modus", "einfach") !== "alles") return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    schreib("imres-zyn-pult", "1"); schreib("imres-lw-modus", "einfach"); schreib("imres-zyn-modus", "buehne");
    zeige("🎻 " + W("Bühnen-Pult", "Stage console"), null, W("wird geladen …", "loading …")); setTimeout(() => location.reload(), 120);
  }, true);

  /* zum Ausprobieren am Rechner: Tastatur wie die Tasten (F1–F4, Pfeile, Enter = SEL, Backspace = BACK, M = MENU, X = MIXER, Leertaste = PLAY) */
  addEventListener("keydown", e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== "range") return;
    const k = { F1: "F1", F2: "F2", F3: "F3", F4: "F4", ArrowUp: "UP", ArrowDown: "DOWN", ArrowLeft: "LEFT", ArrowRight: "RIGHT", Enter: "SEL", Backspace: "BACK", m: "MENU", x: "MIXER", " ": "PLAY", p: "PAD" }[e.key];
    if (!k || e.isTrusted === false) return;
    e.preventDefault(); taste(k, "kurz"); ledsMelden();
  }, true);

  /* Klangwelten: Mischpult-Regler bereitstellen; Bühne: einfache Ansicht, keine Einführung */
  setTimeout(weltenMischBereit, 1500);
  setTimeout(tabPassend, 1200);
  if (SEITE === "buehne") setTimeout(() => { const r = $("#lautenwerk"); if (r) r.scrollIntoView({ block: "start" }); }, 600);
  fetch("/zyn/status").then(r => r.json()).then(j => { aufnahmeAn = !!j.aufnahme; leisteZeichnen(); aufnahmeHolen(); }).catch(() => {});
  /* Sperre gilt auch für die Brücke (Handy-Fernbedienung, System-Befehle); Abend-Ablauf-Stand holen, Liste der Stimmungen/Orte fürs Handy */
  ablaufHolen(); setTimeout(katalogMelden, 6000); setTimeout(katalogMelden, 30000);
  leisteZeichnen(); ledsMelden();
  window.ImresZyn = { _test: { klangHolen: KLANG_HOLEN, stillgelegt: STILLGELEGT, strom: STROM, get wieder() { return WIEDER; }, ereignis, ereignisEinreihen, get schlange() { return { offen: SCHLANGE.l.length, laeuft: SCHLANGE.laeuft, uebersprungen: SCHLANGE.uebersprungen }; }, alleLos, fehlerMerken, gehalten: () => ({ alt, tasten: Object.keys(gehalten).concat(Object.keys(haltenMerk)), rec: !!(recHalt && recHalt.laeuft) || adminUnten || recUnten, regler: [0, 1, 2, 3].filter(n => drehGedrueckt[n]), fx: PFX() ? Object.assign({}, PFX()) : null }), ruhe: () => zpRuheAn(), bildtakt: () => Object.assign({ fps: bildtakt() }, BT.stat, { namen: Object.assign({}, BT.stat.namen) }),
    /* die zuletzt bewegten Animationen: Name, animierte Eigenschaften, Ziel – für den Budget-Test (Paint-lastige Eigenschaften) */
    bildtaktListe: () => (BT.letzte || []).map(a => { const p = new Set(); try { a.effect.getKeyframes().forEach(k => Object.keys(k).forEach(x => { if (!["offset", "computedOffset", "easing", "composite"].includes(x)) p.add(x); })); } catch (_) {}
      const z = a.effect && a.effect.target; let ende = Infinity; try { ende = a.effect.getComputedTiming().endTime; } catch (_) {}
      return { name: a.animationName || "skript", props: [...p], endlos: !isFinite(ende), buehne: !!(z && z.closest && z.closest(".lw-buehne")), ziel: z ? String((z.className && z.className.baseVal != null ? z.className.baseVal : z.className) || z.tagName).slice(0, 40) : "" }; }),
    bildtaktAnim: i => (BT.letzte || [])[i] || null, gruppen: () => zpInhalt().map(g => ({ titel: g.titel, items: g.l.map(x => ({ key: x.key, sym: x.sym, name: x.name })) })), tonhoehe, tonartErkennen, stimmgeraet, get opt() { return OPT; }, autoSofort(art) { if (art === "mom") autoMom = 1; else if (art === "sp") autoSp = 1; else autoSt = 1; }, autoSetzen: m => autoSetzen(m), aufnahme, get spur() { return { an: SPUR.an, n: SPUR.liste.length, wahl: spurenWahl }; }, get neo() { return NEO; }, get begl() { return BEGL; } }, messer: MESSER, taste, dreh, midi, modusSetzen, optSetzen, get modus() { return modus; }, get opt() { return Object.assign({}, OPT); } };
})();
