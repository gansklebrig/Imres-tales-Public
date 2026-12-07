/* Imres Tales – Kern der Einhör-Runde, gemeinsam für den Zynthian (zynthian/zyn.js) und die Webseite (sprache/sprache.js).
   Hier steht alles, was die Genauigkeit bestimmt: welche Wörter und Sätze vorgesprochen werden, wann ein Versuch zählt
   und wann ein Wort fertig ist. Die Oberflächen (Tasten und LEDs am Gerät, Maus und Tastatur am PC) bleiben getrennt.
   Gerechnet wird das Profil danach mit sprache/profil.js (Webseite) bzw. zynthian/sprach_profil.py (Gerät). */
(function (wurzel) {
  "use strict";
  const norm = t => String(t || "").toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const BEFEHLE = ["stopp", "musik aus", "alles aus", "weiterziehen", "stehen bleiben", "psst"];

  /* ~80 Stichwörter (Orte, Wetter, Tageszeiten, Stimmungen, 16 Geräusche, Befehle) und 30 Überleitungen (je Gruppe höchstens 3) */
  function listen(WS, U, sprechform) {
    WS = WS || {}; U = U || []; const sf = k => (sprechform && sprechform(k)) || k, w = [], s = [];
    const nimm = x => { const k = sf(x); if (k && !w.includes(k)) w.push(k); };
    ["welt", "wetter", "zeit", "stimmung"].forEach(a => Object.values(WS[a] || {}).forEach(l => l[0] && nimm(l[0])));
    Object.values(WS.geraeusch || {}).slice(0, 16).forEach(l => l[0] && nimm(l[0]));
    BEFEHLE.forEach(nimm);
    const gr = {};
    U.forEach(u => { if (!u.s || !u.s[0]) return; gr[u.gruppe] = (gr[u.gruppe] || 0) + 1; if (gr[u.gruppe] <= 3) s.push({ text: u.s[0], tun: u.tun }); });
    return { woerter: w.slice(0, 80), saetze: s.slice(0, 30) };
  }

  /* ein gesprochenes Stichwort: g = Stichwort-Erkenner {text, woerter:[{word,conf}]}, f = freier Erkenner {text}
     → { ok, frei, grammatik: [gehört, Sicherheit] } (so geht es in die Profil-Rechnung) */
  function wortVersuch(ziel, g, f) {
    g = g || {}; f = f || {};
    const gt = norm(g.text), zw = ziel.split(" "), teile = gt.split(" ");
    const idx = teile.findIndex((_, i, a) => a.slice(i, i + zw.length).join(" ") === ziel);
    const conf = idx < 0 ? 0 : (g.woerter || []).slice(idx, idx + zw.length).reduce((a, x) => a + (x.conf == null ? 1 : x.conf), 0) / zw.length;
    return { ok: idx >= 0 && conf >= .5, frei: norm(f.text), grammatik: [idx >= 0 ? ziel : gt, +conf.toFixed(3)] };
  }
  /* nach jedem Versuch: "nochmal" · "deutlicher" (zweimal daneben → dritter Versuch) · "fertig" */
  function naechster(takes) {
    const n = takes.length, falsch = takes.filter(x => !x.ok).length;
    if (n >= 3 || (n >= 2 && falsch < 2)) return "fertig";
    return n === 2 ? "deutlicher" : "nochmal";
  }
  const kx = modus => ({ modus, empf: 50, verhalten: "selbst", abstandS: 0, zweiterHinweis: false, jetzt: Date.now(), letzterOrtswechsel: 0, offeneHinweise: new Map(), profil: {} });
  /* Überleitung: geht die ganze Kette auf (alle Aktionen des Satzes erkannt)? */
  function satzVersuch(satz, woerter, K, A) {
    if (!A || !K) return false;
    const p = A.planen(woerter || [], K, kx("halten"));
    const getan = new Set(p.tun.flatMap(x => A.ziele(x).map(z => z[0] + "/" + z[1])));
    return satz.tun.every(([a, i]) => getan.has(a + "/" + i));
  }
  /* Störprobe: was beim freien Erzählen trotzdem auslösen würde → [Stichwort, Sicherheit] */
  function stoerFunde(woerter, K, A) {
    if (!A || !K) return [];
    const p = A.planen(woerter || [], K, kx("dauernd"));
    /* eine Überleitung mit Ort kommt geteilt (Ort-Teil, Rest) zurück – je Äußerung zählt jedes Stichwort nur einmal */
    const raus = [], schon = new Set();
    p.tun.concat(p.vorschlag).forEach(f => { if (!schon.has(f.k)) { schon.add(f.k); raus.push([f.k, f.sicher]); } });
    return raus;
  }

  const api = { norm, listen, wortVersuch, naechster, satzVersuch, stoerFunde };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else wurzel.ImresEinhoeren = api;
})(typeof window !== "undefined" ? window : globalThis);
