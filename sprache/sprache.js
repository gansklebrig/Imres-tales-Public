/* Imres Tales – Sprachsteuerung (offline)
   Taste gedrückt halten (Standard F9), ein Stichwort sagen („Bach“, „Taverne“, „Gewitter“ …), loslassen – die passende Kulisse,
   Welt, Szene oder das Geräusch startet. Die Erkennung läuft vollständig im Browser (Vosk, kleines deutsches Modell):
   kein Ton verlässt den Rechner. Das Modell (≈ 46 MB) wird beim ersten Einschalten geladen und danach vom Browser zwischengespeichert.
   Mit dem kleinen Windows-Helfer „Imres-Taste“ wirkt die Taste auch, wenn ein anderes Fenster vorne ist (Verbindung über ws://127.0.0.1:47321).

   Einbindung: ImresSprache.einrichten({ ort: Element, befehle: () => [{ p: ["bach", "fluss"], text: "Zusatz Bach", tun() {} }, …], ducken: an => {} })
   – ducken (freiwillig): solange zugehört wird, die eigene Musik leiser stellen, damit das Mikrofon nicht die Lautsprecher hört.

   Genauigkeit: das kleine Modell kennt nur die Wörter seines Wortschatzes (wortschatz.gz, ≈ 220 000 Wörter). Ein unbekanntes Wort
   in der Grammatik wird von Vosk stillschweigend verworfen – „Unterreich“, „Zwergenmine“ oder „Feenwald“ konnten so nie erkannt werden
   und landeten auf ähnlich klingenden Stichwörtern. Darum wird jedes unbekannte Wort in bekannte Teile zerlegt („unter reich“,
   „zwergen mine“, „feen wald“); was sich nicht zerlegen lässt, fällt aus der Grammatik, statt falsche Treffer zu erzeugen. */
(function () {
  "use strict";
  if (window.ImresSprache) return;
  const BASIS = (() => { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/sprache\.js.*$/, "") : "sprache/"; })();
  /* gemeinsame Daten und die Auswertung (auch in Node testbar): Überleitungen, großer Wortschatz, planen() */
  const DATEN = ["auswerten.js", "ueberleitungen.js", "wortschatz-buehne.js", "einhoeren-kern.js", "profil.js"];
  let datenLaeuft = null;
  function datenLaden() {
    if (window.ImresAuswerten && window.ImresUeberleitungen && window.ImresWortschatz && window.ImresEinhoeren && window.ImresProfil) return Promise.resolve();
    if (!datenLaeuft) datenLaeuft = Promise.all(DATEN.map(d => new Promise(res => { const s = document.createElement("script"); s.src = BASIS + d + "?v=2"; s.onload = res; s.onerror = res; document.head.appendChild(s); })))
      .then(() => { karte = null; });
    return datenLaeuft;
  }
  const MODELL = BASIS + "vosk-model-small-de-0.15.tar.gz", BIBLIOTHEK = BASIS + "vosk.js", WORTSCHATZ = BASIS + "wortschatz.gz", HELFER = "ws://127.0.0.1:47321";
  const EN = (() => { try { return localStorage.getItem("imres-lang") === "en"; } catch (_) { return false; } })();
  const W = (de, en) => EN ? en : de;
  const SPEICHER = "imres-sprache";
  let E = { an: false, taste: "F9", gelernt: {} };
  try { E = Object.assign(E, JSON.parse(localStorage.getItem(SPEICHER) || "{}") || {}); } catch (_) {}
  /* nach dem Neuladen immer aus: das Sprachmodell (≈ 50 MB) wird nur geladen, wenn man die Sprachsteuerung selbst einschaltet */
  E.an = false; if (!E.gelernt || typeof E.gelernt !== "object") E.gelernt = {};
  /* Stimmprofil aus der Einhör-Runde oder einer geladenen Datei (zuordnung, schwelle, vorsicht, ergebnis, stand) */
  if (!E.profil || typeof E.profil !== "object") E.profil = null;
  const merken = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(E)); } catch (_) {} };

  /* Tastennamen zum Anzeigen */
  const tastenName = c => ({ ControlRight: W("Strg rechts", "Right Ctrl"), ControlLeft: W("Strg links", "Left Ctrl"), AltRight: "Alt Gr", ShiftRight: W("Umschalt rechts", "Right Shift"),
    Pause: "Pause", ScrollLock: W("Rollen", "Scroll Lock"), Insert: W("Einfg", "Insert"), Home: "Pos1", End: W("Ende", "End"), PageUp: W("Bild ↑", "Page Up"), PageDown: W("Bild ↓", "Page Down"),
    Backquote: "^", ContextMenu: W("Menü-Taste", "Menu key"), NumpadEnter: W("Enter (Ziffernblock)", "Numpad Enter") }[c] || c.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, W("Ziffernblock ", "Numpad ")));

  let st = null; /* { ort, befehle } */
  let modell = null, modellLaedt = null, erkenner = null, grammatik = "", karte = null, wortschatz = null, gesprochen = null;
  let mikro = null; /* { strom, ctx, knoten, vorlauf: [] } */
  let sammel = [], aufnahme = [], letzterVersuch = null; /* letzterVersuch: { stuecke, gehoert } – fürs Nachlernen */
  let frei = null, aktiv = null, lernen = null; /* lernen: { text } – Anlernen: freie Erkennung ohne Grammatik */
  let knopf = false;
  let hoert = false, nachlauf = 0, wartet = null, helfer = null, helferOk = false, helferTimer = 0, tasteWaehlen = false, letzte = "", zustand = "";

  /* ---------- Anzeige ---------- */
  const css = `
.is-box{border:1px solid rgba(224,160,70,.35);border-radius:12px;padding:.6rem .75rem;margin:.5rem 0;display:grid;gap:.45rem;font-size:.92rem}
.is-zeile{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem}
.is-box button{border:1px solid rgba(224,160,70,.45);background:none;color:inherit;font:inherit;border-radius:1rem;padding:.3rem .8rem;cursor:pointer}
.is-box button[aria-pressed="true"]{background:rgba(224,160,70,.22);border-color:#e0a046}
.is-box button.warte{border-style:dashed}
.is-stand{opacity:.8;font-size:.85rem}
.is-liste{max-height:14rem;overflow:auto;font-size:.82rem;opacity:.85;columns:2;column-gap:1rem;margin:0;padding-left:1rem}
.is-liste li{break-inside:avoid}
.is-hinweis{position:fixed;left:50%;top:1rem;transform:translateX(-50%);z-index:200;background:rgba(20,16,24,.94);color:#f3e7cf;border:1px solid #e0a046;border-radius:1.4rem;
  padding:.55rem 1.1rem;font:500 1rem/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:none;transition:opacity .3s;opacity:0;max-width:90vw;text-align:center}
.is-hinweis.da{opacity:1}
.is-lernen{display:grid;gap:.4rem;padding:.5rem .6rem;border:1px dashed rgba(224,160,70,.45);border-radius:10px}
.is-lernen input{font:inherit;background:rgba(0,0,0,.25);color:inherit;border:1px solid rgba(224,160,70,.45);border-radius:.6rem;padding:.3rem .6rem;min-width:0;width:100%;box-sizing:border-box}
.is-alias{display:inline-flex;align-items:center;gap:.25rem;border:1px solid rgba(224,160,70,.35);border-radius:1rem;padding:.1rem .2rem .1rem .6rem;font-size:.82rem}
.is-box .is-alias button{padding:0 .45rem;border:0}
.is-hinweis.hoert{border-color:#c0392b}
.is-hinweis.hoert::before{content:"";display:inline-block;width:.65rem;height:.65rem;border-radius:50%;background:#e74c3c;margin-right:.5rem;vertical-align:middle;animation:is-puls 1s ease-in-out infinite}
@keyframes is-puls{50%{opacity:.25}}`;
  let hinweis = null, hinweisT = 0;
  function zeige(text, hoeren, dauer) {
    if (bruecke) { try { window.dispatchEvent(new CustomEvent("imres-sprache-zeige", { detail: { text, hoeren: !!hoeren, dauer: dauer || 2600 } })); } catch (_) {} return; }
    if (!hinweis) { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); hinweis = document.createElement("div"); hinweis.className = "is-hinweis"; hinweis.setAttribute("aria-live", "polite"); document.body.appendChild(hinweis); }
    hinweis.textContent = text; hinweis.classList.add("da"); hinweis.classList.toggle("hoert", !!hoeren);
    clearTimeout(hinweisT); if (!hoeren) hinweisT = setTimeout(() => hinweis.classList.remove("da"), dauer || 2600);
  }
  function zeichnen() {
    if (!st || !st.ort) return;
    if (bruecke) { st.ort.innerHTML = ""; return; } /* Zynthian: Bedienung über Tasten und Menü (zyn.js) */
    if (!document.getElementById("is-css")) { const s = document.createElement("style"); s.id = "is-css"; s.textContent = css; document.head.appendChild(s); }
    const helferText = !E.an ? "" : helferOk ? W("🟢 Helfer verbunden – die Taste wirkt auch in anderen Fenstern", "🟢 Helper connected – the key also works in other windows")
      : W("Ohne Helfer wirkt die Taste nur, solange diese Seite vorne ist.", "Without the helper, the key only works while this page is in front.");
    st.ort.innerHTML = '<div class="is-box">' +
      '<div class="is-zeile"><button type="button" data-is="an" aria-pressed="' + E.an + '">🎙 ' + (E.an ? W("Sprachsteuerung an", "Voice control on") : W("Sprachsteuerung aus", "Voice control off")) + "</button>" +
      (E.an ? '<button type="button" data-is="taste"' + (tasteWaehlen ? ' class="warte"' : "") + ">⌨ " + (tasteWaehlen ? W("Neue Taste drücken … (Esc: abbrechen)", "Press the new key … (Esc: cancel)") : W("Taste: ", "Key: ") + tastenName(E.taste)) + "</button>" +
        '<button type="button" data-is="liste">' + W("Stichwörter", "Keywords") + "</button>" +
        '<button type="button" data-is="lernen" aria-pressed="' + !!st.lernAuf + '">🎓 ' + W("Anlernen", "Train") + "</button>" : "") + "</div>" +
      (E.an && letzterVersuch && !st.lernAuf ? '<div class="is-zeile is-stand">' + W("Zuletzt gehört: ", "Last heard: ") + "„" + esc(letzterVersuch.gehoert || "…") + "“" +
        ' <button type="button" data-is="nachlernen">🎓 ' + W("Falsch verstanden? Richtig wäre …", "Misheard? It should be …") + "</button></div>" : "") +
      (E.an ? profilTeil() : "") +
      (st.lernAuf && E.an ? lernTeil() : "") +
      '<div class="is-stand">' + (E.an ? (zustand || "") + (letzte ? " · " + letzte : "") : W("Taste gedrückt halten, ein Stichwort oder einen ganzen Satz sagen („Wir betreten die Taverne, es regnet, dazu Hühner“), loslassen – erkannt wird offline auf diesem Rechner. Beim ersten Einschalten wird ein Sprachmodell (≈ 46 MB) geladen.",
        "Hold the key, say a keyword or a whole sentence, release – recognition runs offline on this computer. The first time, a speech model (≈ 46 MB) is loaded.")) + "</div>" +
      (E.an ? '<div class="is-stand">' + helferText + ' <a href="' + BASIS + 'helfer.html" target="_blank" rel="noopener">' + W("Windows-Helfer „Imres-Taste“", "Windows helper “Imres-Taste”") + "</a></div>" : "") +
      (st.listeAuf && E.an ? '<ul class="is-liste">' + befehlsListe().map(([p, t]) => "<li><b>" + esc(p) + "</b> – " + esc(t) + "</li>").join("") + "</ul>" : "") +
      "</div>";
  }
  function stand(t) { zustand = t; zeichnen(); }
  /* Anlernen: Befehl wählen, dann das Wort ein paar Mal sagen – was das Modell bei dieser Stimme hört, wird als eigenes Stichwort gemerkt */
  function lernTeil() {
    const befehle = alleBefehle(), wahl = lernen && lernen.text, gel = wahl ? (E.gelernt[wahl] || []) : [];
    const alleGelernt = Object.keys(E.gelernt).filter(t => (E.gelernt[t] || []).length);
    return '<div class="is-lernen"><input type="text" list="is-befehle" data-is-wahl placeholder="' + W("Befehl suchen, z. B. Kulisse Zwergenmine", "Find a command, e.g. Backdrop Dwarf mine") + '" value="' + esc(wahl || "") + '">' +
      '<datalist id="is-befehle">' + befehle.map(t => '<option value="' + esc(t) + '">').join("") + "</datalist>" +
      '<div class="is-stand">' + (wahl ? W("Jetzt ", "Now hold ") + tastenName(E.taste) + W(" halten und so sagen, wie du es im Spiel sagst – 2–3 Mal, gern auch leicht verschieden.", " and say it the way you would in play – 2–3 times, slightly differently is fine.") + (lernen.meldung ? "<br>" + lernen.meldung : "")
        : lernen && lernen.nachlernen ? W("Welcher Befehl war gemeint? Sobald du ihn wählst, wird deine letzte Aufnahme dafür gelernt.", "Which command did you mean? Once you pick it, your last recording is learned for it.")
        : W("Erst den Befehl wählen, der oft falsch erkannt wird. Danach versteht die Steuerung genau deine Aussprache.", "First pick the command that is often misheard. Afterwards voice control understands your pronunciation.")) + "</div>" +
      (gel.length ? '<div class="is-zeile">' + gel.map(a => '<span class="is-alias">🎓 ' + esc(a) + ' <button type="button" data-is-weg="' + esc(wahl + "\u0001" + a) + '" title="' + W("vergessen", "forget") + '">✕</button></span>').join("") + "</div>" : "") +
      (alleGelernt.length ? '<div class="is-stand">' + W("Angelernt: ", "Trained: ") + alleGelernt.map(t => esc(t)).join(" · ") + "</div>" : "") +
      "</div>";
  }
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function alleBefehle() { const s = new Set(); (st.befehle() || []).forEach(b => s.add(b.text)); return [...s]; }

  /* ---------- Befehle → Grammatik ---------- */
  const norm = s => String(s).toLowerCase().replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}️‍]/gu, "").replace(/[^a-zäöüß0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  /* Wörter, die das Modell nicht kennt und die sich nicht sinnvoll zerlegen lassen: gleich klingende bekannte Wörter */
  const ERSATZ = { "20": "zwanzig", niesel: "nieselregen", "rülpser": "rülpsen", schnurrende: "schnurrend", brodelnder: "brodelnde", "gerüstete": "gerüsteten",
    zzz: "schnarchen", ooooh: "oh", oooh: "oh", sakura: "kirschblüte", tss: "", wah: "", psst: "pst", shanty: "shantys", drunken: "", sailor: "seemann" };
  const zerlegtSpeicher = new Map();
  function zerlegen(w) {
    if (!wortschatz || wortschatz.has(w)) return w;
    if (w in ERSATZ) return ERSATZ[w] && (wortschatz.has(ERSATZ[w].split(" ")[0]) ? ERSATZ[w] : null);
    if (zerlegtSpeicher.has(w)) return zerlegtSpeicher.get(w);
    /* in möglichst wenige bekannte Teile (je mindestens zwei Buchstaben) zerlegen – klingt hintereinander gesprochen genauso */
    const n = w.length, best = new Array(n + 1).fill(null); best[n] = [];
    for (let i = n - 1; i >= 0; i--) for (let j = n; j >= i + 2; j--) {
      if (!best[j] || !wortschatz.has(w.slice(i, j))) continue;
      const c = [w.slice(i, j)].concat(best[j]); if (!best[i] || c.length < best[i].length) best[i] = c;
    }
    const r = best[0] && best[0].length <= 4 ? best[0].join(" ") : null;
    zerlegtSpeicher.set(w, r); return r;
  }
  /* Schreibweise → was der Erkenner liefern kann (null: nicht sprechbar) */
  function sprechform(k) {
    const teile = [];
    for (const w of k.split(" ")) { const z = zerlegen(w); if (z === null) return null; if (z) teile.push(z); }
    return teile.join(" ") || null;
  }
  /* Füllwörter: geben dem Erkenner bei ganzen Sätzen einen Platz für alles, was kein Stichwort ist –
     sonst presst er „wir gehen in die …“ in irgendein Stichwort. Sie lösen selbst nichts aus. */
  const FUELLER = "und oder aber dann denn doch noch schon jetzt gleich bald hier da dort so also ja nein nicht kein keine okay ok gut genau ich du er sie es wir ihr mich dich uns euch ihn ihm ihnen mein dein sein unser euer der die das den dem des ein eine einen einem einer eines dies diese dieser dieses jener in im an am auf aus bei von vom zu zum zur nach vor hinter über unter neben zwischen durch gegen ohne um bis seit ist sind war waren wird werden wurde hat haben hatte hatten kann können muss müssen soll sollen will wollen darf geht gehen ging kommt kommen kam sieht sehen sah steht stehen stand liegt liegen sitzt sitzen läuft laufen betritt betreten betreten öffnet öffnen schließt schließen hört hören hörte riecht spürt erreicht erreichen macht machen tut tun gibt geben nimmt nehmen findet finden sucht suchen kämpft kämpfen zieht ziehen langsam schnell plötzlich leise laut weit nah ganz sehr etwas viel viele wenig alle alles nichts helden gruppe abenteurer party leute mann frau kind wirt gast weg raum halle tür treppe straße ort stadt land zeit moment augenblick mal bitte danke also äh ähm hm naja eigentlich vielleicht wieder weiter wo wie was wer warum wann welche welcher neu alt groß klein dunkel hell kalt warm dunklen dunkle dunkler dunkles großen große großer großes kleinen kleine kleiner kleines alten alte alter altes neuen neue neuer langen lange langer kurzen kurze hohen hohe tiefen tiefe engen enge breiten breite stillen stille kalten kalte warmen warme nun endlich zusammen allein vorsichtig leise drinnen draußen oben unten hinein heraus herein hinaus hinauf hinunter vorbei sagt sagen fragt fragen antwortet ruft rufen spricht sprechen erzählt erzählen meint denkt glaubt weiß wissen merkt merken bemerkt bemerken beginnt beginnen fängt fangen endet enden passiert passieren bleibt bleiben wartet warten folgt folgen führt führen bringt bringen trägt tragen hält spielt spielen spielt nimm lass lasst mach macht gib geht los komm kommt schau seht nächste nächsten erste ersten letzte letzten andere anderen ihre ihren ihrem seine seinen seinem meine meinen deine unsere eure heute morgen abend nacht tag stunde minute".split(" ");
  /* Vor- und Nachwörter, die die Bedeutung des nächsten (bzw. vorigen) Stichworts umdrehen:
     „verlassen Taverne“, „ohne Regen“, „keine Tiere mehr“ → aus; „Tiere aus“, „Wölfe weg“ → aus; „dazu“, „wieder an“ → an */
  let K = null; /* zuletzt gebaute Karte (ImresAuswerten.karteBauen) */
  function karteBauen() {
    const A = window.ImresAuswerten;
    const fueller = wortschatz ? FUELLER.concat([...A.NEG_VOR, ...A.NEG_NACH, ...A.POS_WORT, "mehr"]).filter(w => wortschatz.has(w)) : [];
    /* Zynthian: wie der freie Erkenner diese Stimme hört (Einhör-Runde, Weiterlernen) – muss auch in die Grammatik, sonst kann es nie fallen */
    if (!bruecke && E.profil) fueller.push(...Object.keys(E.profil.zuordnung || {}));
    if (bruecke && bStand) fueller.push(...Object.keys(profilMischen(bStand.profile || {}, (bStand.einstellungen || {}).stimme || "alle").zuordnung));
    K = A.karteBauen(st.befehle() || [], window.ImresUeberleitungen || [], (st.eigene && st.eigene()) || [], { sprechform, gelernt: E.gelernt, fueller });
    karte = K.karte; gesprochen = K.gesprochen;
    const g = JSON.stringify(K.grammatik);
    if (g !== grammatik) { grammatik = g; if (erkenner) { try { erkenner.remove(); } catch (_) {} erkenner = null; } if (st.grammatik) try { st.grammatik(K.grammatik); } catch (_) {} }
  }
  function befehlsListe() {
    if (!karte) karteBauen();
    const nach = new Map();
    karte.forEach((b, p) => { if (!nach.has(b)) nach.set(b, []); nach.get(b).push(gesprochen.get(p) || p); });
    return [...nach.entries()].map(([b, ps]) => [ps.slice(0, 3).join(" / "), b.text]);
  }

  /* ---------- Modell und Mikrofon ---------- */
  function skriptLaden(src) { return new Promise((res, rej) => { if (window.Vosk) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  const gespeichert = () => { try { return localStorage.getItem("imres-sprachmodell") === MODELL; } catch (_) { return false; } };
  function modellHolen() {
    if (modell) return Promise.resolve(modell);
    if (modellLaedt) return modellLaedt;
    /* Nach dem ersten Mal liegt das Modell entpackt im Browser-Speicher dieser Seite (IndexedDB, genau eine Kopie, sie wächst nicht).
       Dann wird nichts mehr heruntergeladen – es wird nur in den Arbeitsspeicher geholt, das dauert ein paar Sekunden. */
    const da = gespeichert();
    stand(da ? W("⏳ Sprachmodell wird aus dem Speicher dieses Rechners geholt (kein Download) …", "⏳ Loading the speech model from this computer's storage (no download) …")
      : W("⏳ Sprachmodell wird geladen (≈ 46 MB, nur beim ersten Mal) …", "⏳ Loading speech model (≈ 46 MB, first time only) …"));
    modellLaedt = Promise.all([skriptLaden(BIBLIOTHEK).then(() => window.Vosk.createModel(MODELL, -1)), wortschatzHolen(), datenLaden()]).then(([m]) => { modell = m; karte = null; try { localStorage.setItem("imres-sprachmodell", MODELL); } catch (_) {} stand(W("✅ Bereit – ", "✅ Ready – ") + W("Taste ", "key ") + tastenName(E.taste) + W(" halten und sprechen", " hold and speak")); return m; })
      .catch(e => { modellLaedt = null; stand(W("⚠ Sprachmodell konnte nicht geladen werden.", "⚠ Could not load the speech model.")); throw e; });
    return modellLaedt;
  }
  /* Wortschatz des Modells (gzip; manche Server entpacken schon selbst – dann liegt gleich Text an) */
  async function wortschatzHolen() {
    if (wortschatz) return;
    try {
      const roh = new Uint8Array(await (await fetch(WORTSCHATZ)).arrayBuffer());
      let text;
      if (roh[0] === 0x1f && roh[1] === 0x8b && window.DecompressionStream) text = await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
      else text = new TextDecoder().decode(roh);
      const s = new Set(text.split("\n")); if (s.size > 1000) wortschatz = s;
    } catch (_) { /* ohne Wortschatz geht es weiter wie bisher */ }
  }
  let geduckt = false;
  function ducken(an) { if (an === geduckt || !st || typeof st.ducken !== "function") return; geduckt = an; try { st.ducken(an); } catch (_) {} }
  let mikroLaedt = null, kanal = null;
  function mikroHolen() {
    if (mikro) return Promise.resolve(mikro);
    if (!mikroLaedt) mikroLaedt = mikroOeffnen().finally(() => { mikroLaedt = null; });
    return mikroLaedt;
  }
  async function mikroOeffnen() {
    const strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    const quelle = ctx.createMediaStreamSource(strom), knoten = ctx.createScriptProcessor(4096, 1, 1), still = ctx.createGain(); still.gain.value = 0;
    const m = { strom, ctx, knoten, vorlauf: [] };
    knoten.onaudioprocess = e => {
      const d = e.inputBuffer.getChannelData(0).slice(0);
      if (kanal) { kanal.ton(d); return; }   /* Einhör-Runde: beide Erkenner hören dauernd mit */
      if (hoert || nachlauf > 0) { if (aktiv) fuettern(aktiv, d); if (aufnahme.length < 200) aufnahme.push(d); if (!hoert && --nachlauf === 0) abschliessen(); }
      else { m.vorlauf.push(d); while (m.vorlauf.length > Math.ceil(ctx.sampleRate * .45 / 4096)) m.vorlauf.shift(); }
    };
    quelle.connect(knoten); knoten.connect(still); still.connect(ctx.destination);
    mikro = m; return m;
  }
  function mikroAus() { if (!mikro) return; [erkenner, frei].forEach(r => { try { r && r.remove(); } catch (_) {} }); erkenner = frei = aktiv = null; try { mikro.strom.getTracks().forEach(t => t.stop()); mikro.ctx.close(); } catch (_) {} mikro = null; }
  /* ein frisch angelegter Erkenner braucht im Hintergrund (Worker) einen Moment – vorher gesendeter Ton ginge verloren.
     Darum wird er gepuffert und erst danach weitergereicht; das traf bisher den Wortanfang direkt nach dem Anlernen. */
  function neuerErkenner(grammatik) {
    const r = grammatik ? new modell.KaldiRecognizer(mikro.ctx.sampleRate, grammatik) : new modell.KaldiRecognizer(mikro.ctx.sampleRate);
    r._ab = Date.now() + 900; r._puffer = []; r._t = 0; r._ende = false; return r;
  }
  function puffernLeeren(r) {
    r._t = 0; const p = r._puffer; r._puffer = [];
    p.forEach(x => r.acceptWaveformFloat(x, mikro.ctx.sampleRate));
    if (r._ende) { r._ende = false; r.retrieveFinalResult(); }
  }
  function fuettern(r, d) {
    if (!r._puffer) { r.acceptWaveformFloat(d, mikro.ctx.sampleRate); return; }
    if (r._puffer.length || Date.now() < r._ab) { r._puffer.push(d); if (!r._t) r._t = setTimeout(() => puffernLeeren(r), Math.max(0, r._ab - Date.now())); }
    else r.acceptWaveformFloat(d, mikro.ctx.sampleRate);
  }
  function endeAnfordern(r) { if (r._t) r._ende = true; else r.retrieveFinalResult(); }
  /* nach Änderungen (Anlernen) gleich neu anlegen, damit er beim nächsten Drücken bereit ist */
  function vorbereiten() { if (!modell || !mikro || !st) return; try { karteBauen(); erkennerHolen(); freiHolen(); } catch (_) {} }
  function erkennerHolen() {
    if (!karte) karteBauen();
    if (!erkenner && modell && mikro) {
      erkenner = neuerErkenner(grammatik); erkenner.setWords(true);
      /* Vosk meldet ein Ergebnis auch zwischendurch, sobald eine Sprechpause erkannt wird – alles sammeln */
      erkenner.on("result", m => { if (m && m.result) sammel.push(m.result); if (wartet) wartet(); });
    }
    return erkenner;
  }
  function freiHolen() {
    if (!frei && modell && mikro) {
      frei = neuerErkenner(); frei.setWords(true);
      frei.on("result", m => { if (m && m.result) sammel.push(m.result); if (wartet) wartet(); });
    }
    return frei;
  }

  /* ---------- Drücken / Loslassen ---------- */
  async function druck() {
    if (!E.an || hoert || RUNDE) return;
    try { await modellHolen(); await mikroHolen(); } catch (_) { zeige(W("⚠ Mikrofon oder Sprachmodell nicht verfügbar", "⚠ Microphone or speech model unavailable")); return; }
    if (mikro.ctx.state === "suspended") { try { await mikro.ctx.resume(); } catch (_) {} }
    karteBauen(); const lernt = !!(lernen && lernen.text); aktiv = lernt ? freiHolen() : erkennerHolen(); if (!aktiv) return;
    if (!lernt) freiHolen(); /* fürs Nachlernen schon bereithalten */
    hoert = true; nachlauf = 0; sammel = []; ducken(true);
    /* die letzte knappe halbe Sekunde vor dem Drücken mitnehmen – oft beginnt man schon beim Drücken zu sprechen */
    aufnahme = mikro.vorlauf.slice();
    mikro.vorlauf.forEach(d => fuettern(aktiv, d)); mikro.vorlauf = [];
    zeige(lernt ? W("🎓 Hört zu – sag „", "🎓 Listening – say “") + lernen.text.replace(/^\S+ /, "") + W("“ …", "” …") : W("Hört zu …", "Listening …"), true);
  }
  function los() {
    if (!hoert) return;
    hoert = false;
    /* noch gut eine Viertelsekunde weiter zuhören, damit das Wortende nicht abgeschnitten wird */
    nachlauf = Math.max(1, Math.round(mikro.ctx.sampleRate * .3 / 4096));
  }
  /* Nachlernen: die letzte Aufnahme noch einmal frei (ohne Stichwortliste) anhören und als Wendung für den gewählten Befehl merken */
  function ausAufnahmeLernen() {
    if (!letzterVersuch || !letzterVersuch.stuecke.length || !lernen || !lernen.text || !mikro || !modell) return false;
    const r = freiHolen(); if (!r) return false;
    const stuecke = letzterVersuch.stuecke; letzterVersuch = null;
    lernen.ausAufnahme = true;
    aktiv = r; sammel = []; stuecke.forEach(d => fuettern(r, d));
    /* die ganze Aufnahme auf einmal: das Auswerten braucht etwa so lange, wie sie dauert */
    abschliessen(2000 + stuecke.reduce((a, d) => a + d.length, 0) / mikro.ctx.sampleRate * 1000);
    return true;
  }
  function abschliessen(extra) {
    const r = aktiv; if (!r) { ducken(false); return; }
    if (r !== frei) letzterVersuch = { stuecke: aufnahme, gehoert: "" };
    /* nach dem letzten Ergebnis noch kurz warten: Vosk liefert bei Sprechpausen mehrere Teilergebnisse nacheinander */
    let ruhe = 0;
    const fertig = () => { clearTimeout(zeit); clearTimeout(ruhe); wartet = null; const alle = sammel; sammel = []; ducken(false);
      (r === frei ? lernAuswerten : auswerten)({ text: alle.map(r => r.text || "").join(" "), result: [].concat(...alle.map(r => r.result || [])) }); };
    const zeit = setTimeout(fertig, 3500 + (extra || 0));
    wartet = () => { clearTimeout(ruhe); ruhe = setTimeout(fertig, 260); };
    try { endeAnfordern(r); } catch (_) {}
  }
  /* Kontext fürs Entscheiden: die Seite kann ihn liefern (Zynthian: dauernd, Empfindlichkeit, Profil …), sonst Taste halten */
  const kontextStd = { modus: "halten", empf: 50, verhalten: "selbst", abstandS: 20, zweiterHinweis: true, letzterOrtswechsel: 0, offeneHinweise: new Map(), profil: {} };
  function kontext() { const k = (st.kontext && st.kontext()) || kontextStd; if (k === kontextStd) k.profil = E.profil || {}; k.jetzt = Date.now(); if (!k.offeneHinweise) k.offeneHinweise = new Map(); return k; }
  /* einen Fund ausführen: Stichwort → sein tun/aus; Überleitung → jede Aktion über die Seite (st.aktion) oder den passenden Befehl */
  function ausfuehren(f) {
    if (!f.b.ueber) { f.neg ? f.b.aus() : f.b.tun(); return; }
    const befehle = st.befehle() || [];
    (f.tun || f.b.tun).forEach(([art, id]) => {
      if (st.aktion && st.aktion(art, id) !== false) return;
      const b = befehle.find(x => x.art === art && x.id === id); if (b) b.tun();
    });
  }
  /* lesbare Namen für Aktionen ohne eigenen Befehl; st.arten = was die Seite überhaupt kann (der Rest wird nicht angezeigt) */
  const NAMEN = { zeit: { tag: W("Tag", "day"), daemmerung: W("Dämmerung", "dusk"), nacht: W("Nacht", "night") }, gehen: { an: W("weiterziehen", "moving on"), aus: W("Rast", "rest") },
    stille: { kurz: W("Stille", "silence"), lang: W("lange Stille", "long silence") }, aus: { alles: W("alles aus", "all off"), welt: W("Ort aus", "place off"), wetter: W("Wetter aus", "weather off"), musik: W("Musik aus", "music off") },
    spannung: { friedlich: W("friedlich", "peaceful"), wachsam: W("wachsam", "alert"), unheimlich: W("unheimlich", "eerie"), bedrohlich: W("bedrohlich", "menacing") } };
  const zielText = f => f.b.ueber ? (f.tun || f.b.tun).filter(([a]) => !st.arten || st.arten.includes(a))
    .map(([a, i]) => { const b = (st.befehle() || []).find(x => x.art === a && x.id === i); if (b) return b.text; if (NAMEN[a] && NAMEN[a][i]) return NAMEN[a][i];
      const ws = window.ImresWortschatz && window.ImresWortschatz[a] && window.ImresWortschatz[a][i], roh = ws ? ws[0] : String(i).replace(/^g_/, "");
      return roh.charAt(0).toUpperCase() + roh.slice(1); }).join(" · ") || f.b.text
    : (f.neg ? (f.b.ausText || f.b.text + W(" aus", " off")) : f.b.text);
  const wortVon = f => (gesprochen.get(f.k) || f.k) + (f.neg ? W(" (aus)", " (off)") : "");
  function auswerten(r, quelle) {
    const woerter = ((r && r.result) || []).filter(w => w.word && w.word !== "[unk]"), text = norm(((r && r.text) || "").replace(/\[unk\]/g, " "));
    if (letzterVersuch) letzterVersuch.gehoert = text;
    const nachlernTipp = st.ohneNachlernTipp ? "" : W(" – „Falsch verstanden?“ im Bedienfeld lernt diese Aufnahme an", " – “Misheard?” in the panel trains this recording");
    const leise = quelle === "dauernd"; /* dauerndes Zuhören: Unverstandenes nicht anzeigen, sonst blinkt es bei jedem Gespräch */
    if (!text) { if (!leise) zeige(W("? Nicht verstanden", "? Not understood") + nachlernTipp, false, 3800); zeichnen(); return null; }
    if (!K) karteBauen();
    const kx = kontext(), p = window.ImresAuswerten.planen(woerter, K, kx);
    if (st.protokoll) try { st.protokoll(text, p); } catch (_) {}
    if (!p.tun.length && !p.vorschlag.length) {
      const uns = p.verworfen.filter(f => f.grund === "unsicher");
      if (!leise) zeige(uns.length ? W("? Unsicher: „", "? Unsure: “") + uns.map(wortVon).join(", ") + W("“ – bitte nochmal", "” – please repeat") + nachlernTipp
        : W("? „", "? “") + text + W("“ – kein Stichwort", "” – not a keyword") + nachlernTipp, false, 3800);
      zeichnen(); return p;
    }
    if (st.nurProtokoll && st.nurProtokoll()) { letzte = "🧪 " + text; zeichnen(); return p; }   /* Dauertest: nichts ausführen */
    if (p.tun.length) {
      /* fürs Weiterlernen nur ein einzelnes Stichwort merken – eine Überleitung ist ein ganzer Satz und wird nie umgelernt */
      const ortFund = p.tun.filter(f => f.ort).pop();
      if (ortFund && !ortFund.b.ueber && ortFund.b.art) letzterOrt = { k: ortFund.k, art: ortFund.b.art, id: ortFund.b.id, t: Date.now() };
      else if (ortFund) letzterOrt = null;
      /* geteilte Überleitungen (Ort + Rest) als eine Zeile zeigen */
      const zeilen = new Map(); p.tun.forEach(f => { const w = wortVon(f); zeilen.set(w, (zeilen.has(w) ? zeilen.get(w) + " · " : "") + zielText(f)); });
      const txt = [...zeilen].map(([w, z]) => w + " → " + z);
      letzte = "🎙 " + txt.join(" · ");
      zeige("✓ " + txt.join("  ·  "), false, 2600 + 900 * txt.length);
      if (p.tun.some(f => f.ort)) kx.letzterOrtswechsel = kx.jetzt;
      /* nacheinander ausführen – manche Befehle bauen die Oberfläche neu */
      p.tun.forEach((f, i) => setTimeout(() => { try { ausfuehren(f); } catch (e) { console.warn(e); } if (i === p.tun.length - 1) zeichnen(); }, i * 160));
    }
    if (p.vorschlag.length && st.vorschlag) try { st.vorschlag(p.vorschlag.map(f => ({ text: wortVon(f) + " → " + zielText(f), grund: f.grund || "", tun: () => { ausfuehren(f); if (f.ort) kx.letzterOrtswechsel = Date.now(); } }))); } catch (_) {}
    return p;
  }
  function lernAuswerten(r) {
    if (!lernen) return;
    const ausAufnahme = lernen.ausAufnahme; lernen.ausAufnahme = false;
    const text = norm(((r && r.text) || "").replace(/\[unk\]/g, " "));
    if (!text) { lernen.meldung = ausAufnahme ? W("In der letzten Aufnahme war nichts zu verstehen – sag es einfach noch einmal mit gedrückter Taste.", "Nothing usable in the last recording – just say it again while holding the key.") : W("Nichts verstanden – bitte nochmal, etwas lauter.", "Didn't catch anything – please again, a bit louder."); zeige("? " + lernen.meldung); zeichnen(); return; }
    if (!karte) karteBauen();
    const schon = karte.get(text), liste = E.gelernt[lernen.text] || [];
    if (schon && schon.text === lernen.text) lernen.meldung = W("✓ „", "✓ “") + text + W("“ – wird schon richtig erkannt.", "” – already recognized correctly.");
    else if (schon) lernen.meldung = W("⚠ Gehört: „", "⚠ Heard: “") + text + W("“ – das ist schon das Stichwort für „", "” – that is already the keyword for “") + schon.text + W("“. Nicht übernommen – etwas anders betonen oder ein anderes Wort wählen.", "”. Not saved – stress it differently or pick another word.");
    else if (text.split(" ").length > 5) lernen.meldung = W("⚠ Zu lang – bitte nur das Stichwort sagen.", "⚠ Too long – please say just the keyword.");
    else if (liste.includes(text)) lernen.meldung = W("✓ „", "✓ “") + text + W("“ – schon gelernt.", "” – already learned.");
    else {
      E.gelernt[lernen.text] = liste.concat([text]).slice(-6); merken(); karte = null; setTimeout(vorbereiten, 0);
      lernen.meldung = W("🎓 Gelernt: „", "🎓 Learned: “") + text + W("“ bedeutet jetzt „", "” now means “") + lernen.text + "“.";
    }
    zeige(lernen.meldung, false, 3500); zeichnen();
  }

  /* ---------- Tastatur auf der Seite ---------- */
  document.addEventListener("keydown", e => {
    if (tasteWaehlen) {
      e.preventDefault(); e.stopPropagation();
      if (e.code !== "Escape") { E.taste = e.code; merken(); helferTaste(); }
      tasteWaehlen = false; stand(zustand); return;
    }
    if (!E.an || e.code !== E.taste) return;
    const t = e.target, tippt = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && /^(Key|Digit|Space)/.test(e.code);
    if (tippt) return;
    e.preventDefault();
    if (!e.repeat) druck();
  }, true);
  document.addEventListener("keyup", e => { if (E.an && e.code === E.taste) { e.preventDefault(); los(); } }, true);
  window.addEventListener("blur", () => { /* Fenster verlassen, während die Taste gehalten wird: ohne Helfer kommt das Loslassen nie an */ if (hoert && !helferOk) los(); });

  /* ---------- Windows-Helfer: meldet Drücken und Loslassen auch aus anderen Fenstern ---------- */
  function helferTaste() { if (helfer && helfer.readyState === 1) helfer.send(JSON.stringify({ art: "taste", code: E.taste })); }
  function helferVerbinden() {
    clearTimeout(helferTimer);
    if (!E.an || (helfer && helfer.readyState <= 1)) return;
    let w; try { w = new WebSocket(HELFER); } catch (_) { helferTimer = setTimeout(helferVerbinden, 8000); return; }
    helfer = w;
    w.onopen = () => { helferOk = true; helferTaste(); zeichnen(); };
    w.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch (_) { return; }
      if (d.art === "druck") druck(); else if (d.art === "los") los();
      /* Taste wurde im Helfer-Fenster geändert: übernehmen */
      else if (d.art === "taste" && d.code && d.code !== E.taste) { E.taste = d.code; merken(); stand(zustand); }
    };
    w.onclose = () => { const war = helferOk; helferOk = false; helfer = null; if (war) { if (hoert) los(); zeichnen(); } helferTimer = setTimeout(helferVerbinden, 5000); };
    w.onerror = () => {};
  }

  /* ---------- Bedienfeld ---------- */
  document.addEventListener("click", e => {
    const k = e.target.closest && e.target.closest("[data-is]"); if (!k || !st || !st.ort || !st.ort.contains(k)) return;
    const a = k.dataset.is;
    if (a === "an") {
      E.an = !E.an; merken();
      if (E.an) { Promise.all([modellHolen(), mikroHolen()]).then(vorbereiten).catch(() => {}); mikroHolen().catch(() => stand(W("⚠ Kein Zugriff aufs Mikrofon – bitte im Browser erlauben.", "⚠ No microphone access – please allow it in the browser."))); helferVerbinden(); }
      else { mikroAus(); if (helfer) try { helfer.close(); } catch (_) {} clearTimeout(helferTimer); }
      zeichnen();
    } else if (a === "taste") { tasteWaehlen = !tasteWaehlen; zeichnen(); }
    else if (a === "liste") { st.listeAuf = !st.listeAuf; zeichnen(); }
    else if (a === "runde") rundeStarten();
    else if (a === "speichern") profilSpeichern();
    else if (a === "laden") { const i = st.ort.querySelector("[data-is-datei]"); if (i) i.click(); }
    else if (a === "vergessen") { E.profilVorher = E.profil; E.profil = null; merken(); karte = null; K = null; setTimeout(vorbereiten, 0); zeige("🗑 " + W("Stimmprofil vergessen – „Profil zurückholen“ macht es rückgängig", "Voice profile forgotten – “Restore profile” undoes it"), false, 4000); zeichnen(); }
    else if (a === "zurueck") { E.profil = E.profilVorher || null; E.profilVorher = null; merken(); karte = null; K = null; setTimeout(vorbereiten, 0); zeichnen(); }
    else if (a === "lernen") { st.lernAuf = !st.lernAuf; if (!st.lernAuf) lernen = null; zeichnen(); }
    else if (a === "nachlernen") { st.lernAuf = true; lernen = { text: null, meldung: "", nachlernen: true }; zeichnen(); const i = st.ort.querySelector("[data-is-wahl]"); if (i) i.focus(); }
  });

  document.addEventListener("click", e => {
    const k = e.target.closest && e.target.closest("[data-is-weg]"); if (!k) return;
    const [t, a] = k.dataset.isWeg.split("\u0001"); E.gelernt[t] = (E.gelernt[t] || []).filter(x => x !== a); if (!E.gelernt[t].length) delete E.gelernt[t];
    merken(); karte = null; setTimeout(vorbereiten, 0); if (lernen) lernen.meldung = ""; zeichnen();
  });
  /* Befehl fürs Anlernen gewählt (aus der Vorschlagsliste oder getippt) */
  document.addEventListener("change", e => {
    const el = e.target; if (!el || !el.matches || !el.matches("[data-is-wahl]")) return;
    const v = el.value.trim(), t = alleBefehle().find(x => x.toLowerCase() === v.toLowerCase());
    const nach = lernen && lernen.nachlernen;
    lernen = t ? { text: t, meldung: "" } : (nach ? { text: null, meldung: "", nachlernen: true } : null);
    if (t && nach && letzterVersuch) { lernen.meldung = W("⏳ Letzte Aufnahme wird angelernt …", "⏳ Training the last recording …"); zeichnen(); if (ausAufnahmeLernen()) return; }
    zeichnen();
  });
  /* ---------- 🎤 Stimme anlernen: Einhör-Runde am PC (seit 1.21) ----------
     Genauso gründlich wie am Zynthian: dieselben Listen, dieselbe Bewertung je Versuch (sprache/einhoeren-kern.js) und dieselbe
     Profil-Rechnung (sprache/profil.js = zynthian/sprach_profil.py). Das Mikro ist während der Runde offen, ein Erkenner mit
     Stichwörtern und einer, der frei hört, bekommen denselben Ton. Fortschritt und Profil liegen in diesem Browser. */
  const RUNDE_SPEICHER = "imres-einhoeren";
  let RUNDE = null;
  function rundeLaden() {
    let r = {}; try { r = JSON.parse(localStorage.getItem(RUNDE_SPEICHER) || "{}") || {}; } catch (_) {}
    [["woerter", []], ["saetze", []], ["stoer", []], ["stoer_frei", []]].forEach(([k, l]) => { if (!Array.isArray(r[k])) r[k] = l; });
    return r;
  }
  const rundeSichern = r => { try { localStorage.setItem(RUNDE_SPEICHER, JSON.stringify(r)); } catch (_) {} };
  /* Hör-Kanal: beide Erkenner, dauernd gefüttert; bei = ({frei, text, woerter}) · pegel = (dB) */
  async function kanalOeffnen(bei, pegel) {
    if (window.__imresKanalAttrappe) { kanal = { zu() { kanal = null; }, ton() {}, bei, pegel }; return kanal; }   /* nur Tests: ohne Mikro und Modell */
    await modellHolen(); await mikroHolen();
    if (mikro.ctx.state === "suspended") { try { await mikro.ctx.resume(); } catch (_) {} }
    karteBauen();
    const g = neuerErkenner(grammatik), f = neuerErkenner(); g.setWords(true); f.setWords(true);
    const melde = frei => m => { const r = m && m.result; if (r && norm(String(r.text || "").replace(/\[unk\]/g, " "))) bei({ frei, text: r.text, woerter: r.result || [] }); };
    g.on("result", melde(false)); f.on("result", melde(true));
    kanal = { bei, pegel, ton(d) { fuettern(g, d); fuettern(f, d); let q = 0; for (let i = 0; i < d.length; i++) q += d[i] * d[i]; pegel(10 * Math.log10(q / d.length + 1e-12)); },
      zu() { [g, f].forEach(r => { try { r.remove(); } catch (_) {} }); kanal = null; } };
    return kanal;
  }
  const RUNDE_CSS = `.is-runde{position:fixed;inset:0;z-index:2147483000;background:rgba(14,11,9,.97);color:#f3e9d8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:16px/1.4 system-ui,sans-serif;padding:24px;box-sizing:border-box}
.is-runde .kopf{font-size:14px;color:#a69a8a;text-align:center}.is-runde .balken{width:min(640px,80vw);height:6px;background:#3a2e24;border-radius:3px;overflow:hidden}.is-runde .balken b{display:block;height:100%;background:#e8b04a;width:0;transition:width .3s}
.is-runde .wort{font-size:clamp(28px,5vw,52px);font-weight:700;text-align:center;max-width:900px;line-height:1.15}.is-runde .wort.lang{font-size:clamp(18px,2.4vw,24px);font-weight:500;color:#ffd98a}
.is-runde .stand{color:#a69a8a;min-height:24px;text-align:center;max-width:900px}.is-runde .stand.ok{color:#3dd68c}.is-runde .stand.nein{color:#e5484d}
.is-runde .punkte{font-size:20px;letter-spacing:6px;min-height:24px}.is-runde .pegel{width:min(320px,60vw);height:8px;background:#3a2e24;border-radius:4px;overflow:hidden}.is-runde .pegel b{display:block;height:100%;width:0;background:#3dd68c;transition:width .08s}
.is-runde .knoepfe{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.is-runde button{min-height:46px;padding:6px 18px;border-radius:12px;border:1px solid #e8b04a;background:#221b15;color:#f3e9d8;font:600 15px system-ui;cursor:pointer}
.is-runde button small{display:block;font-size:10px;color:#a69a8a;font-weight:400}.is-runde .ergebnis{font-size:17px;text-align:center;line-height:1.6}`;
  const TEIL = [W("Mikro-Check", "Mic check"), W("Stichwörter", "Keywords"), W("Überleitungen", "Transitions"), W("Störprobe", "Noise test")];
  const LESETEXT = W("Die Gefährten verlassen am Morgen das Dorf. Der Weg führt über den Fluss in den dunklen Wald, wo sie am Abend ein Lager aufschlagen und sich am Feuer Geschichten erzählen.",
    "The companions leave the village in the morning. The road leads across the river into the dark forest, where they set up camp in the evening and tell stories by the fire.");
  const rZeit = s => s * 1000 * (window.__ehSchnell || 1);
  let rEl = null;
  const rQ = s => rEl.querySelector(s);
  function rStand(t, art) { const e = rQ(".stand"); e.textContent = t; e.className = "stand" + (art ? " " + art : ""); }
  function rZeichnen() {
    if (!RUNDE) return;
    const R = RUNDE, t = R.teil, n = t === 1 ? R.listen.woerter.length : t === 2 ? R.listen.saetze.length : 1;
    rQ(".kopf").textContent = "🎤 " + W("Stimme anlernen", "Train voice") + " · " + W("Teil ", "Part ") + Math.min(t + 1, 4) + "/4 " + (TEIL[t] || "") + (t === 1 || t === 2 ? " · " + Math.min(R.i + 1, n) + "/" + n : "");
    rQ(".balken b").style.width = Math.round((Math.min(t, 4) + (t === 1 || t === 2 ? R.i / Math.max(1, n) : R.anteil || 0)) / 4 * 100) + "%";
    rQ(".punkte").textContent = (R.takes || []).map(x => x.ok ? "●" : "○").join(" ");
    rQ(".pegel").hidden = t !== 0;
  }
  async function rundeStarten() {
    if (RUNDE || bruecke) return;
    await datenLaden();
    if (!window.ImresEinhoeren || !window.ImresProfil) { zeige(W("⚠ Anlernen gerade nicht verfügbar", "⚠ Training not available right now")); return; }
    let r = rundeLaden();
    if (r.fertig) { r = { woerter: [], saetze: [], stoer: [], stoer_frei: [] }; rundeSichern(r); }   /* eine abgeschlossene Runde: neu anfangen */
    const listen = window.__ehListen ? JSON.parse(JSON.stringify(window.__ehListen)) : window.ImresEinhoeren.listen(window.ImresWortschatz, window.ImresUeberleitungen, k => sprechform(norm(k)) || k);
    const fW = new Set(r.woerter.map(x => x.ziel)), fS = new Set(r.saetze.map(x => x.ziel));
    RUNDE = { r, listen, teil: r.check ? 1 : 0, i: 0, takes: [], anteil: 0, saetze: [], uhr: 0, warte: 0, laut: [], phase: "" };
    if (RUNDE.teil === 1) { RUNDE.i = listen.woerter.findIndex(x => !fW.has(x)); if (RUNDE.i < 0) { RUNDE.teil = 2; RUNDE.i = 0; } }
    if (RUNDE.teil === 2) { RUNDE.i = listen.saetze.findIndex(x => !fS.has(x.text)); if (RUNDE.i < 0) { RUNDE.teil = 3; RUNDE.i = 0; } }
    if (RUNDE.teil === 3 && r.stoer_fertig) RUNDE.teil = 4;
    if (!document.getElementById("is-runde-css")) { const c = document.createElement("style"); c.id = "is-runde-css"; c.textContent = RUNDE_CSS; document.head.appendChild(c); }
    rEl = document.createElement("div"); rEl.className = "is-runde"; rEl.setAttribute("role", "dialog");
    rEl.innerHTML = '<div class="kopf"></div><div class="balken"><b></b></div><div class="wort">⏳</div><div class="pegel" hidden><b></b></div><div class="stand"></div><div class="punkte"></div>' +
      '<div class="knoepfe"><button type="button" data-r="weiter">✓ ' + W("Weiter", "Next") + "<small>Enter</small></button>" +
      '<button type="button" data-r="nochmal">↺ ' + W("Nochmal", "Again") + "<small>" + W("Rücktaste", "Backspace") + "</small></button>" +
      '<button type="button" data-r="pause">⏸ ' + W("Pause", "Pause") + "<small>Esc</small></button></div>";
    document.body.appendChild(rEl);
    rStand(W("⏳ Mikrofon und Sprachmodell werden vorbereitet …", "⏳ Preparing microphone and speech model …")); rZeichnen();
    try { await kanalOeffnen(rundeSatz, rundePegel); }
    catch (_) { rundeZu(); zeige(W("⚠ Kein Mikrofon oder Sprachmodell – bitte das Mikrofon im Browser erlauben", "⚠ No microphone or speech model – please allow the microphone"), false, 5000); return; }
    if (!RUNDE) { if (kanal) kanal.zu(); return; }
    rundeTeil();
  }
  function rundePegel(db) {
    if (!RUNDE || RUNDE.teil !== 0) return;
    RUNDE.laut.push(db); const b = rQ(".pegel b"); if (b) b.style.width = Math.max(0, Math.min(100, (db + 70) * 2)) + "%";
  }
  function rundeTeil() {
    const R = RUNDE; if (!R) return;
    clearTimeout(R.uhr); R.takes = []; R.saetze = [];
    const wort = (t, lang) => { const w = rQ(".wort"); w.className = "wort" + (lang ? " lang" : ""); w.textContent = t; };
    if (R.teil === 0) {   /* Mikro-Check: vorlesen, Lautstärke sehen (am PC wird mit Taste gesprochen – ein Ruhepegel bringt hier nichts) */
      R.laut = []; R.anteil = 0; wort(LESETEXT, true);
      rStand(W("Lies das in normaler Lautstärke vor (10 s) – der Balken zeigt, ob das Mikro dich gut hört", "Read this aloud at normal volume (10 s) – the bar shows whether the mic hears you well")); rZeichnen();
      R.uhr = setTimeout(() => {
        const l = R.laut.slice().sort((a, b) => a - b), laut = l.length ? l[Math.floor(l.length * .8)] : -100;
        R.r.check = true; rundeSichern(R.r);
        if (!window.__imresKanalAttrappe && laut < -50) { rStand(W("⚠ Das Mikro hört dich sehr leise – näher ran oder lauter stellen. Weiter mit Enter.", "⚠ The mic hears you very quietly – get closer or turn it up. Continue with Enter."), "nein"); R.phase = "leise"; return; }
        R.teil = 1; R.i = 0; rundeTeil();
      }, rZeit(10));
      return;
    }
    if (R.teil === 1 || R.teil === 2) {
      const l = R.teil === 1 ? R.listen.woerter : R.listen.saetze;
      if (R.i >= l.length) { R.teil++; R.i = 0; rundeTeil(); return; }
      wort("„" + (R.teil === 1 ? l[R.i] : l[R.i].text) + "“", R.teil === 2);
      rStand(W("Sag es jetzt – deutlich, wie am Spieltisch", "Say it now – clearly, like at the table")); rZeichnen(); return;
    }
    if (R.teil === 3) {
      R.funde = []; R.frei = []; R.anteil = 0;
      wort(W("Erzähl eine Minute einfach drauflos – vom letzten Spieleabend, vom Wetter, von irgendwas. Nicht absichtlich Stichwörter sagen.",
        "Just talk for a minute – about the last game night, the weather, anything. Don't say keywords on purpose."), true);
      rStand(W("60 s – einfach reden", "60 s – just talk")); rZeichnen();
      const ab = Date.now(), tick = () => { if (!RUNDE || R.teil !== 3) return; R.anteil = Math.min(1, (Date.now() - ab) / rZeit(60)); rZeichnen();
        if (R.anteil >= 1) rundeStoerFertig(); else R.uhr = setTimeout(tick, 500); };
      R.uhr = setTimeout(tick, 500); return;
    }
    rundeErgebnis();
  }
  function rundeStoerFertig() {
    const R = RUNDE; if (!R || R.teil !== 3) return;
    R.r.stoer = (R.funde || []).slice(0, 200); R.r.stoer_frei = (R.frei || []).slice(0, 100); R.r.stoer_fertig = true; rundeSichern(R.r);
    R.teil = 4; rundeTeil();
  }
  function rundeErgebnis() {
    const R = RUNDE; if (!R) return;
    if (!K) karteBauen();
    const p = window.ImresProfil.profil({ woerter: R.r.woerter, saetze: R.r.saetze, stoer: R.r.stoer, stoer_frei: R.r.stoer_frei }, K.grammatik), e = p.ergebnis;
    if (p.uebernehmen) {
      const alt = E.profil || {};
      E.profilVorher = E.profil;
      /* wie am Zynthian: Zuordnungen kommen dazu, Schwellen und Vorsicht kommen aus der Runde; einen Pegel gibt es am PC nicht */
      E.profil = { zuordnung: Object.assign({}, alt.zuordnung || {}, p.zuordnung), schwelle: p.schwelle, vorsicht: p.vorsicht, ergebnis: e, stand: new Date().toISOString().slice(0, 16).replace("T", " ") };
      if (alt.tor) E.profil.tor = alt.tor;
      merken(); karte = null; K = null; setTimeout(vorbereiten, 0);
    }
    R.r.fertig = true; rundeSichern(R.r);
    const pr = x => Math.round((x || 0) * 100) + " %";
    R.schwach = e.schwach || []; R.phase = "ergebnis"; R.anteil = 1;
    rQ(".wort").className = "wort lang";
    rQ(".wort").innerHTML = '<div class="ergebnis">' + (p.uebernehmen ? "✅ " + W("Profil übernommen", "Profile saved") : "⚠ " + W("Profil nicht übernommen – es wäre schlechter gewesen, das bisherige bleibt", "Profile not saved – it would have been worse, the old one stays")) +
      "<br>" + W("Erkannt vorher ", "Recognised before ") + pr(e.vorher) + " → " + W("nachher ", "after ") + "<b>" + pr(e.nachher) + "</b>" +
      (R.schwach.length ? "<br>" + W("Schwach: ", "Weak: ") + esc(R.schwach.slice(0, 12).join(", ")) : "") + "</div>";
    rStand(R.schwach.length ? W("Enter = fertig · Rücktaste = schwache Wörter nochmal", "Enter = done · Backspace = weak words again") : W("Enter = fertig", "Enter = done"), "ok");
    rQ('[data-r="weiter"]').firstChild.textContent = "✓ " + W("Fertig", "Done");
    rQ('[data-r="nochmal"]').hidden = !R.schwach.length;
    rZeichnen(); zeichnen();
  }
  /* ein Ergebnis eines der beiden Erkenner */
  function rundeSatz(m) {
    const R = RUNDE; if (!R) return;
    if (R.teil === 3) {
      if (m.frei) { const t = window.ImresEinhoeren.norm(m.text); if (t) R.frei.push(t); return; }
      if (!K) karteBauen();
      const f = window.ImresEinhoeren.stoerFunde(m.woerter || [], K, window.ImresAuswerten); f.forEach(x => R.funde.push(x));
      rStand("💬 " + m.text + (f.length ? "  ⚠ " + f.map(x => x[0]).join(", ") : ""), f.length ? "nein" : ""); return;
    }
    if (R.teil !== 1 && R.teil !== 2) return;
    R.saetze.push(m); clearTimeout(R.warte);
    const beide = R.saetze.some(x => x.frei) && R.saetze.some(x => !x.frei);
    R.warte = setTimeout(rundeVersuch, beide ? 150 : 2500);
  }
  function rundeVersuch() {
    const R = RUNDE; if (!R || !R.saetze.length) return;
    const g = R.saetze.find(x => !x.frei) || { text: "", woerter: [] }, f = R.saetze.find(x => x.frei) || { text: "" }, N = window.ImresEinhoeren.norm;
    R.saetze = [];
    if (R.teil === 1) {
      const ziel = R.listen.woerter[R.i], v = window.ImresEinhoeren.wortVersuch(ziel, g, f);
      R.takes.push(v);
      rStand(v.ok ? "✓ " + W("verstanden", "understood") + (v.frei && v.frei !== ziel ? " (" + W("frei gehört: ", "free: ") + v.frei + ")" : "") : "✗ " + W("gehört: ", "heard: ") + (v.frei || N(g.text) || "…"), v.ok ? "ok" : "nein");
      rZeichnen();
      const weiter = window.ImresEinhoeren.naechster(R.takes), i = R.i;
      setTimeout(() => { if (RUNDE !== R || R.teil !== 1 || R.i !== i) return;
        if (weiter === "fertig") rundeWortFertig(); else rStand(weiter === "deutlicher" ? W("Nochmal, etwas deutlicher", "Once more, a little clearer") : W("Noch einmal sagen", "Say it once more")); }, rZeit(.9));
      return;
    }
    const s = R.listen.saetze[R.i]; if (!K) karteBauen();
    const ok = window.ImresEinhoeren.satzVersuch(s, g.woerter, K, window.ImresAuswerten);
    R.r.saetze = R.r.saetze.filter(x => x.ziel !== s.text).concat([{ ziel: s.text, ok, frei: N(f.text) }]); rundeSichern(R.r);
    R.takes = [{ ok }];
    rStand(ok ? "✓ " + W("ganze Kette erkannt", "whole chain recognised") : "✗ " + W("gehört: ", "heard: ") + (N(f.text) || N(g.text) || "…") + W(" – wird angelernt", " – will be learned"), ok ? "ok" : "nein");
    rZeichnen();
    const i = R.i; setTimeout(() => { if (RUNDE === R && R.teil === 2 && R.i === i) { R.i++; rundeTeil(); } }, rZeit(1.2));
  }
  function rundeWortFertig() {
    const R = RUNDE; if (!R || R.teil !== 1) return;
    const ziel = R.listen.woerter[R.i];
    R.r.woerter = R.r.woerter.filter(x => x.ziel !== ziel).concat([{ ziel, frei: R.takes.map(x => x.frei), grammatik: R.takes.map(x => x.grammatik) }]); rundeSichern(R.r);
    R.i++; rundeTeil();
  }
  function rundeZu(fertig) {
    const R = RUNDE; RUNDE = null; if (R) { clearTimeout(R.uhr); clearTimeout(R.warte); }
    if (kanal) kanal.zu();
    if (rEl) { rEl.remove(); rEl = null; }
    if (R) zeige("🎤 " + (fertig ? W("Einhör-Runde fertig", "Listening round done") : W("Einhör-Runde pausiert – „Stimme anlernen“ macht dort weiter", "Listening round paused – “Train voice” resumes there")));
    zeichnen();
  }
  function rundeTaste(was) {
    const R = RUNDE; if (!R) return;
    if (was === "pause") { rundeZu(false); return; }
    if (R.phase === "ergebnis") {
      if (was === "weiter") rundeZu(true);
      else if (was === "nochmal" && R.schwach.length) { R.listen.woerter = R.schwach.slice(); R.teil = 1; R.i = 0; R.phase = ""; R.r.fertig = false; rQ('[data-r="weiter"]').firstChild.textContent = "✓ " + W("Weiter", "Next"); rundeTeil(); }
      return;
    }
    if (was === "weiter") {   /* weiter (überspringen) */
      if (R.teil === 0) { clearTimeout(R.uhr); R.r.check = true; rundeSichern(R.r); R.phase = ""; R.teil = 1; R.i = 0; rundeTeil(); }
      else if (R.teil === 1) { if (R.takes.length) rundeWortFertig(); else { R.i++; rundeTeil(); } }
      else if (R.teil === 2) { R.i++; rundeTeil(); }
      else if (R.teil === 3) { clearTimeout(R.uhr); rundeStoerFertig(); }
    } else if (was === "nochmal") { R.takes = []; R.saetze = []; rundeTeil(); }
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-r]"); if (b && rEl && rEl.contains(b)) rundeTaste(b.dataset.r); });
  document.addEventListener("keydown", e => {
    if (!RUNDE) return;
    const was = e.key === "Enter" ? "weiter" : e.key === "Backspace" ? "nochmal" : e.key === "Escape" ? "pause" : null;
    if (e.code === E.taste) { e.preventDefault(); e.stopPropagation(); return; }   /* Sprechtaste: in der Runde hört das Mikro sowieso */
    if (!was) return;
    e.preventDefault(); e.stopPropagation(); if (!e.repeat) rundeTaste(was);
  }, true);

  /* ---------- Gelerntes als Datei: sichern, laden, mitnehmen (Webseite ⇄ Zynthian) ---------- */
  function gelerntesProfil() {
    /* „Falsch verstanden?“-Nachlernen gehört dazu: als Zuordnung „so hört er dich“ → Stichwort */
    const zu = {}; if (!K && st && window.ImresAuswerten) try { karteBauen(); } catch (_) {}
    (st && st.befehle ? st.befehle() || [] : []).forEach(b => (E.gelernt[b.text] || []).forEach(a => { const g = b.p && b.p[0] && sprechform(norm(b.p[0])); if (g && norm(a) !== g) zu[norm(a)] = g; }));
    const p = Object.assign({}, E.profil || {}); p.zuordnung = Object.assign(zu, (E.profil || {}).zuordnung || {});
    return p;
  }
  function profilSpeichern() {
    const d = window.ImresProfil.datei(gelerntesProfil(), W("Webseite", "Website"));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: "application/json" }));
    a.download = "imres-stimmprofil-" + d.stand.slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    zeige("💾 " + W("Gelerntes gespeichert", "Training saved"));
  }
  function profilLaden(text) {
    const j = window.ImresProfil.ausDatei(text);
    if (!j.ok) { zeige("⚠ " + j.fehler + W(" – nichts geändert", " – nothing changed"), false, 4500); return false; }
    E.profilVorher = E.profil; E.profil = window.ImresProfil.mischen(E.profil, j.profil); merken(); karte = null; K = null; setTimeout(vorbereiten, 0);
    zeige("📂 " + W("Gelerntes geladen", "Training loaded") + (j.name ? " (" + j.name + (j.stand ? ", " + j.stand : "") + ")" : "") + " · " + Object.keys(j.profil.zuordnung).length + W(" Zuordnungen", " mappings"), false, 4000);
    zeichnen(); return true;
  }
  function profilTeil() {
    const p = E.profil, e = p && p.ergebnis, n = p ? Object.keys(p.zuordnung || {}).length : 0;
    return '<div class="is-zeile"><button type="button" data-is="runde">🎤 ' + W("Stimme anlernen (ca. 12 min)", "Train voice (about 12 min)") + "</button>" +
      '<button type="button" data-is="speichern">💾 ' + W("Gelerntes speichern", "Save training") + "</button>" +
      '<button type="button" data-is="laden">📂 ' + W("Gelerntes laden", "Load training") + '</button><input type="file" accept=".json,application/json" data-is-datei hidden>' +
      (p ? '<button type="button" data-is="vergessen">🗑 ' + W("Profil vergessen", "Forget profile") + "</button>" : "") +
      (!p && E.profilVorher ? '<button type="button" data-is="zurueck">↩ ' + W("Profil zurückholen", "Restore profile") + "</button>" : "") + "</div>" +
      (p ? '<div class="is-stand">🎓 ' + W("Stimmprofil", "Voice profile") + (e ? ": " + W("erkannt ", "recognised ") + Math.round((e.vorher || 0) * 100) + " % → " + Math.round((e.nachher || 0) * 100) + " %" : "") +
        (n ? " · " + n + W(" Zuordnungen", " mappings") : "") + (p.stand ? " · " + esc(p.stand) : "") + "</div>" : "");
  }
  document.addEventListener("change", e => {
    const el = e.target; if (!el || !el.matches || !el.matches("[data-is-datei]") || !el.files || !el.files[0]) return;
    const f = el.files[0]; el.value = "";
    if (f.size > 2000000) { zeige(W("⚠ Datei zu groß – nichts geändert", "⚠ File too large – nothing changed")); return; }
    f.text().then(profilLaden, () => zeige(W("⚠ Datei nicht lesbar", "⚠ File not readable")));
  });

  /* ---------- Quelle „Brücke“ (Zynthian): erkannt wird im Hör-Dienst, hier nur ausgewertet ---------- */
  let bruecke = false, bStand = null, bModus = "dauernd", letzterOrt = null, einhoerenAn = false;
  const bKx = { offeneHinweise: new Map(), letzterOrtswechsel: 0 };
  const satzHoerer = new Set(), freiHoerer = new Set();
  const zynDa = () => document.documentElement.classList.contains("zyn") || /[?&]zyn=1/.test(location.search);
  const post = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(r => r.json()).catch(() => ({}));
  /* Stimmprofile zusammenlegen: „alle“ = jede Stimme zählt (Zuordnungen vereint, niedrigste Schwelle, größte Vorsicht) */
  function profilMischen(profile, stimme) {
    const l = stimme && stimme !== "alle" ? [profile.alle, profile[stimme]].filter(Boolean) : Object.values(profile || {});
    const raus = { zuordnung: {}, schwelle: {}, vorsicht: {} };
    l.forEach(p => {
      Object.assign(raus.zuordnung, p.zuordnung || {});
      Object.entries(p.schwelle || {}).forEach(([k, v]) => { raus.schwelle[k] = raus.schwelle[k] == null ? v : Math.min(raus.schwelle[k], v); });
      Object.entries(p.vorsicht || {}).forEach(([k, v]) => { raus.vorsicht[k] = Math.max(raus.vorsicht[k] || 0, v); });
    });
    return raus;
  }
  function brueckeKontext() {
    const e = (bStand && bStand.einstellungen) || {};
    return Object.assign(bKx, { modus: bModus, empf: e.empf == null ? 50 : e.empf, verhalten: e.verhalten || "selbst", abstandS: e.abstandS == null ? 20 : e.abstandS,
      zweiterHinweis: e.zweiterHinweis !== false, profil: profilMischen((bStand && bStand.profile) || {}, e.stimme || "alle") });
  }
  function standLaden() {
    return fetch("/zyn/sprache").then(r => r.json()).then(j => {
      bStand = j; karte = null; K = null;
      if (!window.ImresAuswerten || !st) return;
      try { karteBauen(); } catch (_) {}
      /* einmalig: was am Gerät früher im Browser angelernt wurde, als Profil „alle“ übernehmen */
      if (!j.uebernommen && Object.keys(E.gelernt).length) {
        const zu = {}; (st.befehle() || []).forEach(b => (E.gelernt[b.text] || []).forEach(a => { const g = b.p && b.p[0] && sprechform(norm(b.p[0])); if (g) zu[norm(a)] = g; }));
        post("/zyn/sprache/profil", { stimme: "alle", profil: { zuordnung: Object.assign({}, ((j.profile || {}).alle || {}).zuordnung, zu) }, uebernommen: true });
      }
    }).catch(() => {});
  }
  function brueckeAn() {
    if (bruecke || !st) return;
    bruecke = true; E.an = true;
    if (!st.kontext) st.kontext = brueckeKontext;
    if (!st.eigene) st.eigene = () => (bStand && bStand.eigene) || [];
    st.grammatik = woerter => post("/zyn/sprache/grammatik", { woerter });
    if (!st.vorschlag) st.vorschlag = liste => window.dispatchEvent(new CustomEvent("imres-sprache-vorschlag", { detail: liste }));
    if (!st.protokoll) st.protokoll = (text, p) => post("/zyn/sprache/protokoll", { eintrag: { text, quelle: bModus,
      tun: p.tun.map(f => window.ImresAuswerten.ziele(f).map(z => z[0] + "/" + z[1]).join("+")), vorschlag: p.vorschlag.map(f => window.ImresAuswerten.ziele(f).map(z => z[0] + "/" + z[1]).join("+")),
      verworfen: p.verworfen.map(f => f.k + " (" + (f.grund || "") + ")") } });
    st.ohneNachlernTipp = true;
    Promise.all([datenLaden(), wortschatzHolen()]).then(standLaden);
    zeichnen();
  }
  /* Meldungen des Hör-Dienstes (über zyn.js / SSE) */
  function vonBruecke(m) {
    if (!m || !bruecke) return;
    if (m.unterart === "stand") { standLaden(); return; }
    if (m.unterart === "test") { if (Array.isArray(m.tun) && !(st.nurProtokoll && st.nurProtokoll())) ausfuehren({ b: { ueber: true, tun: m.tun, text: "Test" } }); return; }   /* „Testen“ am Handy */
    if (m.unterart !== "satz") return;
    if (m.frei) { freiHoerer.forEach(f => { try { f(m); } catch (_) {} }); if (lernen && lernen.text) lernAuswerten({ text: m.text }); return; }
    satzHoerer.forEach(f => { try { f(m); } catch (_) {} });
    if (einhoerenAn) return;               /* in der Einhör-Runde wird nichts ausgelöst */
    bModus = m.halten ? "halten" : "dauernd";
    if (!K && window.ImresAuswerten) try { karteBauen(); } catch (_) {}
    if (!K) return;
    auswerten({ text: m.text, result: m.woerter || [] }, bModus);
  }
  /* von Hand einen anderen Ort gewählt, kurz nachdem einer gehört wurde: „so höre ich dich“ → gemeint (ab 2× fest) */
  /* derselbe Ort, auch wenn ihn die Klangwelten „welt“ und das Bühnen-Pult „kulisse“ nennen (abbild) */
  function gleicherOrt(a1, i1, a2, i2) {
    if (a1 === a2) return i1 === i2;
    const abb = ((window.ImresWortschatz || {}).abbild || {}).welt || {}, k = (a, i) => a === "welt" ? (abb[i] || [])[0] : i;
    return k(a1, i1) === k(a2, i2);
  }
  function handGewaehlt(art, id) {
    if (!bruecke || !letzterOrt || Date.now() - letzterOrt.t > 20000 || gleicherOrt(letzterOrt.art, letzterOrt.id, art, id)) { if (letzterOrt && gleicherOrt(letzterOrt.art, letzterOrt.id, art, id)) letzterOrt = null; return; }
    const b = (st.befehle() || []).find(x => x.art === art && x.id === id), g = b && b.p && b.p[0] && sprechform(norm(b.p[0]));
    if (g && g !== letzterOrt.k) post("/zyn/sprache/profil", { stimme: "alle", lernen: { gehoert: letzterOrt.k, gemeint: g } });
    letzterOrt = null;
  }
  window.ImresSprache = {
    vonBruecke, handGewaehlt,
    zurBruecke() { if (st) brueckeAn(); },
    get bruecke() { return bruecke; },
    zustand() { return { hoert, quelle: bruecke ? "bruecke" : "browser", letzter: letzte }; },
    haken(h) { if (st) Object.assign(st, h || {}); },
    /* Einhör-Runde: jeden Satz (Grammatik und frei) bekommen, nichts auslösen */
    einhoeren(an, beiSatz) { einhoerenAn = !!an; satzHoerer.clear(); freiHoerer.clear(); if (an && beiSatz) { satzHoerer.add(beiSatz); freiHoerer.add(beiSatz); } post("/zyn/sprache/taste", { was: an ? "frei_an" : "frei_aus" }); },
    karte() { if (!K && window.ImresAuswerten && st) try { karteBauen(); } catch (_) {} return K; },
    sprechform: k => sprechform(norm(k)),
    neuLaden: () => standLaden(),
    /* nach einem Neustart der Brücke (Verbindung neu): Grammatik und Stand neu schicken, ohne die Seite neu zu laden */
    grammatikSenden() { if (!bruecke) return; if (K && st.grammatik) st.grammatik(K.grammatik); standLaden(); },
    /* „Jetzige Mischung als Satz“: was gerade läuft, als Aktionen (die Seite liefert es) */
    mischung() { return (st && st.zustandHolen && st.zustandHolen()) || []; },
    satzSpeichern(texte, tun) { return post("/zyn/sprache/saetze", { neu: { s: texte, tun } }); },
    /* nur für Tests: Einhör-Runde ohne Mikrofon füttern, Profil-Datei laden, Stand lesen */
    _rundeSatz: m => { if (kanal && kanal.bei) kanal.bei(m); },
    _rundePegel: db => { if (kanal && kanal.pegel) kanal.pegel(db); },
    _profilLaden: text => profilLaden(text),
    get profil() { return E.profil; },
    gelerntesProfil: () => gelerntesProfil(),
    /* nur für Tests: einen erkannten Satz direkt auswerten, ohne Mikrofon */
    _probe(satz) { if (!st || !window.ImresAuswerten) return; if (!karte) karteBauen(); const w = String(satz).toLowerCase().split(/\s+/).filter(Boolean); auswerten({ text: w.join(" "), result: w.map(word => ({ word, conf: 1 })) }); return letzte; },
    einrichten(o) {
      st = { ort: o.ort, befehle: o.befehle, listeAuf: false, aktion: o.aktion, arten: o.arten, zustandHolen: o.zustandHolen, kontext: o.kontext, vorschlag: o.vorschlag, protokoll: o.protokoll, eigene: o.eigene, grammatik: o.grammatik, ohneNachlernTipp: o.ohneNachlernTipp };
      datenLaden();
      if (o.quelle === "bruecke" || zynDa()) { brueckeAn(); return; }
      karte = null; zeichnen();
      /* hier wird nichts geladen – erst der Knopf „Sprachsteuerung“ holt Bibliothek und Modell.
         Ausnahme: Ist die Sprachsteuerung an und das Modell schon auf dem Rechner, wird es still im Hintergrund vorbereitet,
         damit beim ersten Tastendruck nicht gewartet werden muss (kein Download, nur aus dem Speicher). */
      if (E.an && gespeichert()) { const los2 = () => modellHolen().catch(() => {}); if (window.requestIdleCallback) requestIdleCallback(los2, { timeout: 4000 }); else setTimeout(los2, 1500); }
    },
    /* wenn sich die Seite neu zeichnet: neuen Platz fürs Bedienfeld setzen, Stichwörter neu einlesen */
    ort(el) { if (st) { st.ort = el; zeichnen(); } },
    /* gleich im Anlern-Modus öffnen (einfache Ansicht): schaltet die Sprachsteuerung dafür ein */
    anlernen() {
      if (!st) return;
      if (!E.an) { E.an = true; merken(); Promise.all([modellHolen(), mikroHolen()]).then(vorbereiten).catch(() => {}); mikroHolen().catch(() => stand(W("⚠ Kein Zugriff aufs Mikrofon – bitte im Browser erlauben.", "⚠ No microphone access – please allow it in the browser."))); helferVerbinden(); }
      st.lernAuf = true; zeichnen();
    },
    neu() { karte = null; },
    get an() { return E.an; },
    /* Knopf „Halten & sprechen“ (auch am Handy): beim ersten Mal einschalten und das Modell laden, dann zuhören, solange gedrückt */
    halten() {
      if (bruecke) { post("/zyn/sprache/taste", { was: "halten" }); return; }
      knopf = true;
      if (!E.an) { E.an = true; merken(); zeichnen(); zeige(gespeichert() ? W("⏳ Sprachmodell wird vorbereitet (liegt schon auf diesem Rechner) …", "⏳ Preparing the speech model (already on this computer) …") : W("⏳ Sprachmodell wird geladen (≈ 46 MB, nur beim ersten Mal) …", "⏳ Loading the speech model (≈ 46 MB, first time only) …"), true); }
      Promise.all([modellHolen(), mikroHolen()]).then(() => { vorbereiten(); if (knopf) druck().then(() => { if (!knopf) los(); }); else zeige(W("✓ Bereit – jetzt gedrückt halten und sprechen", "✓ Ready – now hold and speak")); })
        .catch(() => zeige(W("⚠ Mikrofon oder Sprachmodell nicht verfügbar – bitte das Mikrofon im Browser erlauben.", "⚠ Microphone or speech model unavailable – please allow the microphone in your browser.")));
    },
    loslassen() { if (bruecke) { post("/zyn/sprache/taste", { was: "los" }); return; } knopf = false; los(); },
    get hoert() { return hoert; }
  };
})();
