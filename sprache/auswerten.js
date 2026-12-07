/* Imres Tales – Auswertung der Sprachsteuerung, ohne Mikrofon und ohne Seite (in Node testbar).
   karteBauen: Befehle der Seite + Überleitungen + eigene Sätze → was gesprochen werden kann.
   planen:     erkannte Wörter mit Sicherheit → was ausgeführt, vorgeschlagen oder verworfen wird.
   Ausführen tut die Seite (sprache.js): planen entscheidet nur. */
(function (wurzel) {
  "use strict";
  /* Vor- und Nachwörter, die die Bedeutung des nächsten (bzw. vorigen) Stichworts umdrehen:
     „verlassen Taverne“, „ohne Regen“, „keine Tiere mehr“ → aus; „Tiere aus“, „Wölfe weg“ → aus; „dazu“, „wieder an“ → an */
  const NEG_VOR = new Set("verlassen verlasse verlässt beende beenden beendet stopp stoppe stoppen stoppt halt ohne kein keine keinen schluss genug weg".split(" "));
  const NEG_NACH = new Set("aus weg stopp raus verstummen verstummt verschwinden verschwindet beenden beendet still ruhig schluss nicht".split(" "));
  const POS_WORT = new Set("an dazu mit plus wieder starte starten startet spiel spiele spielt betreten betrete betritt zurück her".split(" "));
  const ORT = new Set(["welt", "kulisse"]);
  const EINMALIG = new Set(["geraeusch", "einschlag"]);   /* ein Klang, kein neuer Zustand: darf im Gespräch sofort kommen */
  const FENSTER = 6;            /* Schlüsselfolge: alle Wörter innerhalb von 6 Wörtern */
  const HINWEIS_MS = 15000;     /* zweiter Hinweis muss innerhalb von 15 s kommen */
  const MITTEL = 0.1;           /* „mittlere Sicherheit“: bis 0,1 über der Grenze */
  const GRENZE = { halten: { satz: 0.62, einzel: 0.70 }, dauernd: { satz: 0.72, einzel: 0.85 } };

  const norm = s => String(s).toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

  /* → { karte: Map(gesprochen → Eintrag), gesprochen: Map(gesprochen → Anzeige), folgen: [{woerter, b}], grammatik: string[] }
     Vorrang (der erste Eintrag gewinnt): angelernte Aussprache, eigene Sätze, Überleitungen, Stichwörter der Seite. */
  function karteBauen(befehle, ueberleitungen, eigene, opt) {
    opt = opt || {};
    const sprechform = opt.sprechform || (k => k), gelernt = opt.gelernt || {};
    const karte = new Map(), gesprochen = new Map(), folgen = [];
    const setze = (roh, b, anzeige) => { const k = norm(roh), g = k && sprechform(k); if (g && !karte.has(g)) { karte.set(g, b); gesprochen.set(g, anzeige || k); } };
    const eintrag = (u, eigen) => ({ text: (u.s && u.s[0]) || (u.folge && u.folge[0] && u.folge[0].join(" … ")) || "?", tun: u.tun, ueber: true, eigen: !!eigen });
    const alle = (befehle || []);
    alle.forEach(b => (gelernt[b.text] || []).forEach(a => setze(a, b, "🎓 " + norm(a))));
    const reihen = [].concat((eigene || []).map(u => [u, eintrag(u, true)]), (ueberleitungen || []).map(u => [u, eintrag(u, false)]));
    reihen.forEach(([u, b]) => (u.s || []).forEach(s => setze(s, b)));
    reihen.forEach(([u, b]) => (u.folge || []).forEach(f => {
      const ws = f.map(x => sprechform(norm(x))).filter(Boolean);
      if (ws.length === f.length) folgen.push({ woerter: ws.map(x => x.split(" ")), b });
    }));
    alle.forEach(b => (b.p || []).forEach(p => setze(p, b)));
    const woerter = new Set();
    folgen.forEach(f => f.woerter.forEach(ws => ws.forEach(x => woerter.add(x))));
    const grammatik = [...karte.keys()].concat([...woerter].filter(x => !karte.has(x)), (opt.fueller || []).filter(x => !karte.has(x) && !woerter.has(x)), ["[unk]"]);
    return { karte, gesprochen, folgen, grammatik: [...new Set(grammatik)] };
  }

  /* Ziele eines Fundes als [art, id, aus?] – für Anzeige, Tests und Ausführen */
  function ziele(f) {
    if (f.b && f.b.ueber) return (f.tun || f.b.tun).map(([a, i]) => [a, i, false]);
    return [[f.b.art || "befehl", f.b.id || f.b.text, !!f.neg]];
  }

  function planen(woerterRoh, K, kx) {
    const profil = (kx && kx.profil) || {}, zu = profil.zuordnung || {};
    const woerter = (woerterRoh || []).filter(x => x && x.word && x.word !== "[unk]").map(x => ({ word: norm(x.word), conf: x.conf == null ? 1 : x.conf })).filter(x => x.word);
    const raus = { tun: [], vorschlag: [], verworfen: [] };
    if (!woerter.length) return raus;
    const suche = k => (zu[k] != null && K.karte.get(zu[k])) || K.karte.get(k);   /* gelernt: „so höre ich dich“ → gemeint, vor dem gleichlautenden Stichwort */
    const maxL = Math.max(1, ...[...K.karte.keys(), ...Object.keys(zu)].map(k => k.split(" ").length));
    const sucheAb = i => { for (let L = Math.min(maxL, woerter.length - i); L > 0; L--) { const k = woerter.slice(i, i + L).map(x => x.word).join(" "); if (suche(k)) return L; } return 0; };
    const mittel = ws => ws.reduce((a, x) => a + x.conf, 0) / ws.length;

    /* 1. wörtlich: von vorn nach hinten jeweils die längste bekannte Wendung, Füllwörter überspringen */
    let funde = [], neg = false;
    for (let i = 0; i < woerter.length;) {
      const L = sucheAb(i), w = woerter[i].word;
      if (!L) {
        const letzt = funde[funde.length - 1];
        if (NEG_NACH.has(w) && letzt && letzt.ende === i && !letzt.neg && !(w === "nicht" && i + 1 < woerter.length && sucheAb(i + 1))) letzt.neg = true;
        else if (NEG_VOR.has(w)) neg = true;
        else if (POS_WORT.has(w)) neg = false;
        i++; continue;
      }
      if (L === 1 && NEG_VOR.has(w) && i + 1 < woerter.length && sucheAb(i + 1)) { neg = true; i++; continue; }
      const teil = woerter.slice(i, i + L), k = teil.map(x => x.word).join(" ");
      funde.push({ k, b: suche(k), neg, start: i, ende: i + L, sicher: mittel(teil) }); neg = false; i += L;
    }
    /* 2. Schlüsselfolgen („wir schlagen hier schnell unser lager auf“) für Überleitungen, die noch nicht dabei sind */
    const schon = new Set(funde.map(f => f.b));
    K.folgen.forEach(fo => {
      if (schon.has(fo.b)) return;
      const flach = [].concat(...fo.woerter);
      for (let s = 0; s < woerter.length; s++) {
        if (woerter[s].word !== flach[0]) continue;
        const pos = [s]; let j = s + 1;
        for (let q = 1; q < flach.length && j < woerter.length; j++) if (woerter[j].word === flach[q]) { pos.push(j); q++; }
        if (pos.length === flach.length && pos[pos.length - 1] - pos[0] < FENSTER) {
          funde.push({ k: flach.join(" … "), b: fo.b, neg: false, start: pos[0], ende: pos[pos.length - 1] + 1, sicher: mittel(pos.map(p => woerter[p])), folge: true });
          schon.add(fo.b); break;
        }
      }
    });
    funde.sort((a, b) => a.ende - b.ende || a.start - b.start);
    /* 3. Stichwort, das schon in einer Überleitung steckt, nicht doppelt; gleiche Funde nur einmal */
    const inUeber = new Set(); funde.filter(f => f.b.ueber).forEach(f => f.b.tun.forEach(([a, i]) => inUeber.add(a + "/" + i)));
    const gesehen = new Set();
    funde = funde.filter(f => {
      if (f.b.ueber) f.neg = false;
      else if (f.b.art && !f.neg && inUeber.has(f.b.art + "/" + f.b.id)) return false;
      const s = (f.b.ueber ? f.b.text : f.b.text) + (f.neg ? "-" : "");
      if (gesehen.has(s)) return false; gesehen.add(s); return true;
    });
    if (!funde.length) return raus;

    /* 4. Sicherheit: Grenze nach Modus, Einzelwort, Empfindlichkeit und Stimmprofil */
    const modus = kx.modus === "dauernd" ? "dauernd" : "halten";
    const einzel = funde.length === 1 && woerter.length <= 3;
    const schieb = (50 - (kx.empf == null ? 50 : kx.empf)) * 0.004;
    /* eine Schwelle aus der Einhör-Runde darf die Grenze des Modus höchstens um 0,1 senken (eine schwache Probe macht sonst alles durchlässig) */
    const grenzeVon = f => { const g = GRENZE[modus][einzel ? "einzel" : "satz"], pw = (profil.schwelle || {})[f.k];
      return (pw != null ? Math.max(pw, g - 0.1) : g) + schieb + ((profil.vorsicht || {})[f.k] || 0); };
    const gut = [];
    funde.forEach(f => {
      f.grenze = grenzeVon(f);
      if (f.sicher < f.grenze) { f.grund = "unsicher"; raus.verworfen.push(f); }
      else if (f.neg && !f.b.ueber && typeof f.b.aus !== "function") { f.grund = "nicht ausschaltbar"; raus.verworfen.push(f); }
      else gut.push(f);
    });
    /* 5. Überleitungen mit Ort in Ort-Teil und Rest teilen (der Ort kann warten müssen, der Rest nicht) */
    const vorschlagen = kx.verhalten === "vorschlagen";
    let teile = [];
    gut.forEach(f => {
      if (!f.b.ueber) { f.ort = !!(f.b.art && ORT.has(f.b.art) && !f.neg); teile.push(f); return; }
      /* beim Vorschlagen bleibt die Überleitung ganz: ein Vorschlag, ein SEL */
      if (vorschlagen) { teile.push(Object.assign({}, f, { ort: f.b.tun.some(([a]) => ORT.has(a)) })); return; }
      const o = f.b.tun.filter(([a]) => ORT.has(a)), r = f.b.tun.filter(([a]) => !ORT.has(a));
      if (o.length) teile.push(Object.assign({}, f, { tun: o, ort: true }));
      if (r.length) teile.push(Object.assign({}, f, { tun: r, ort: false }));
    });
    /* 6. mehrere Orte in einer Äußerung: der zuletzt genannte gewinnt (beim Vorschlagen bleiben alle als Auswahl) */
    if (!vorschlagen) {
      const orte = teile.filter(f => f.ort);
      orte.slice(0, -1).forEach(f => { f.grund = "späterer Ort"; raus.verworfen.push(f); });
      teile = teile.filter(f => !f.ort || f === orte[orte.length - 1]);
    }
    /* 7. ausführen oder vorschlagen */
    const hinweise = kx.offeneHinweise || new Map(), jetzt = kx.jetzt || 0;
    [...hinweise.entries()].forEach(([k, t]) => { if (jetzt - t > HINWEIS_MS) hinweise.delete(k); });
    /* „stark“ = eine Überleitung aus mehreren Wörtern: so redet man nicht zufällig. Ein einzelnes Wort fällt im Gespräch
       ständig („er liegt in Ketten“) – und Vosk meldet mit Grammatik fast immer Sicherheit 1,0, darauf ist kein Verlass. */
    const stark = f => !!(f.b.ueber && (f.folge || f.ende - f.start >= 2));
    const einmalig = f => ziele(f).every(([a]) => EINMALIG.has(a));
    const zweiter = (f, grund) => {
      const ziel = ziele(f).map(z => z[0] + "/" + z[1]).join("+");
      if (hinweise.has(ziel)) { hinweise.delete(ziel); raus.tun.push(f); }
      else { hinweise.set(ziel, jetzt); f.grund = grund; raus.vorschlag.push(f); }
    };
    teile.forEach(f => {
      if (vorschlagen) { raus.vorschlag.push(f); return; }
      /* Taste halten ist gewollt: kein Mindestabstand, kein zweiter Hinweis – das bremst nur das dauernde Zuhören */
      if (modus === "halten") { raus.tun.push(f); return; }
      if (!f.ort) {
        if (kx.zweiterHinweis && !stark(f) && !einmalig(f)) zweiter(f, "zweiter Hinweis nötig");
        else raus.tun.push(f);
        return;
      }
      if (jetzt - (kx.letzterOrtswechsel || 0) < (kx.abstandS == null ? 20 : kx.abstandS) * 1000) { f.grund = "Mindestabstand"; raus.vorschlag.push(f); return; }
      if (kx.zweiterHinweis && (!stark(f) || f.sicher < f.grenze + MITTEL)) { zweiter(f, "zweiter Hinweis nötig"); return; }
      raus.tun.push(f);
    });
    raus.vorschlag = raus.vorschlag.slice(-3);
    return raus;
  }

  const A = { karteBauen, planen, ziele, norm, NEG_VOR, NEG_NACH, POS_WORT, GRENZE };
  if (typeof module !== "undefined" && module.exports) module.exports = A;
  else wurzel.ImresAuswerten = A;
})(typeof window !== "undefined" ? window : globalThis);
