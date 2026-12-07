/* Imres Tales – Rechnung der Einhör-Runde (Stimmprofil), für die Webseite.
   Gleiche Rechnung wie zynthian/sprach_profil.py auf dem Zynthian – zynthian/tests/sprach_profil_gleich_test.py prüft,
   dass beide mit denselben Proben dasselbe Profil ergeben. Wer hier etwas ändert, ändert es dort mit.
     tor        Ruhepegel und Sprechlautstärke (nur am Zynthian wirksam)
     zuordnung  „so versteht der freie Erkenner diese Stimme“ → gemeintes Stichwort (kommt auch in die Grammatik)
     schwelle   je Stichwort: ab welcher Sicherheit es bei dieser Stimme zählt
     vorsicht   Wörter, die beim freien Erzählen fälschlich auslösten: höhere Schwelle
   Dazu das Datei-Format zum Sichern und Mitnehmen (Webseite ⇄ Zynthian). */
(function (wurzel) {
  "use strict";
  const STANDARD_SCHWELLE = 0.70;
  const ALLTAG = new Set(("macht acht gegen mal nach noch auch aber alles also eben echt etwas ganz gar gehen geht gut hast hat " +
    "haben habe hier immer jetzt kann kommt lass leute machen mehr nicht nichts oder schon sehr sein sind viel wann " +
    "warum was weil wenn wer wie wieder will wir wird wo würde zwei drei vier fünf sechs sieben neun zehn heute " +
    "morgen gestern okay ja nein doch denn dann dort halt klar genau richtig danke bitte").split(" "));

  /* round() wie in Python: exakter Wert der Zahl, bei genau halb zur geraden Ziffer */
  function runden(x, n) {
    x = Number(x);
    if (!isFinite(x)) return x;
    const lang = Math.abs(x).toFixed(Math.min(100, n + 60)), punkt = lang.indexOf("."), rest = lang.slice(punkt + 1 + n);
    if (/^50*$/.test(rest)) {   /* genau halb: zur geraden letzten Ziffer */
      const unten = Number(lang.slice(0, punkt + 1 + n).replace(/\.$/, "")), schritt = Math.pow(10, -n);
      const letzte = Math.round(unten / schritt) % 2;
      const r = letzte === 0 ? unten : unten + schritt;
      return Number((x < 0 ? -r : r).toFixed(n));
    }
    return Number(x.toFixed(n));
  }
  const norm = t => String(t == null ? "" : t).split(/\s+/).filter(Boolean).join(" ");
  const sortiert = w => w.map(Number).sort((a, b) => a - b);
  function median(werte) {
    const w = sortiert(werte); if (!w.length) return null;
    const m = Math.floor(w.length / 2); return w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2;
  }
  function perzentil(werte, p) {
    const w = sortiert(werte); if (!w.length) return null;
    const k = (w.length - 1) * p, i = Math.floor(k);
    return w[i] + (w[Math.min(i + 1, w.length - 1)] - w[i]) * (k - i);
  }
  function raum(ruheDb, spracheDb) {
    let ruhe = median(ruheDb), sprache = perzentil(spracheDb, 0.8);
    if (ruhe == null) ruhe = -60.0;
    if (sprache == null) sprache = ruhe + 20;
    const tor = Math.max(ruhe + 6.0, ruhe + 0.35 * (sprache - ruhe));
    return { ruhe_db: runden(ruhe, 1), sprache_db: runden(sprache, 1), tor_db: runden(tor, 2) };
  }
  function stichwort(ziel, freie, grammatik) {
    const zuordnungen = [];
    freie.forEach(f => { f = norm(f); if (f && f !== ziel && !zuordnungen.includes(f)) zuordnungen.push(f); });
    const richtig = grammatik.filter(([t]) => norm(t) === ziel).map(([, c]) => Number(c));
    const schwelle = richtig.length ? runden(Math.min(0.9, Math.max(0.5, 0.9 * Math.min(...richtig))), 3) : null;
    return { zuordnungen, schwelle, schwach: !richtig.length };
  }
  function stoerprobe(funde) {
    const zaehl = {}; funde.forEach(([k]) => { zaehl[k] = (zaehl[k] || 0) + 1; });
    const raus = {}; Object.keys(zaehl).forEach(k => { raus[k] = runden(Math.min(0.25, 0.1 * zaehl[k]), 2); }); return raus;
  }
  const vergleichen = (ohne, mit) => mit.filter(Boolean).length >= ohne.filter(Boolean).length;
  function taugt(form, ziel, verboten, stoer) {
    const w = form.split(" ");
    if (!form || form === ziel || form.replace(/ /g, "").length < 4) return false;
    if (verboten.has(form) || w.some(x => verboten.has(x) || ALLTAG.has(x))) return false;
    return !stoer.some(t => (" " + t + " ").includes(" " + form + " "));
  }
  function profil(runde, verbotenListe) {
    runde = runde || {};
    const verbotenAlle = new Set(verbotenListe || []);
    const ohneZiel = ziel => { const v = new Set(verbotenAlle); v.delete(ziel); return v; };
    const stoer = (runde.stoer_frei || []).map(norm);
    const r = runde.raum || {}, tor = raum(r.ruhe || [], r.sprache || []);
    const zuordnung = {}, schwelle = {}, schwach = [], ohne = [], mit = [];
    const setzen = (k, v) => { if (!Object.prototype.hasOwnProperty.call(zuordnung, k)) zuordnung[k] = v; };
    (runde.woerter || []).forEach(w => {
      const ziel = norm(w.ziel); if (!ziel) return;
      const freie = w.frei || [], gram = (w.grammatik || []).map(([t, c]) => [t, c]);
      const s = stichwort(ziel, freie, gram), normf = freie.map(norm);
      s.zuordnungen.forEach(z => { if ((s.schwach || normf.filter(x => x === z).length >= 2) && taugt(z, ziel, ohneZiel(ziel), stoer)) setzen(z, ziel); });
      if (s.schwelle != null) schwelle[ziel] = s.schwelle;
      if (s.schwach) schwach.push(ziel);
      const n = Math.max(freie.length, gram.length);
      for (let i = 0; i < n; i++) {
        const [t, c] = i < gram.length ? gram[i] : ["", 0], f = i < freie.length ? norm(freie[i]) : "", richtig = norm(t) === ziel;
        ohne.push(richtig && c >= STANDARD_SCHWELLE);
        mit.push((richtig && c >= (s.schwelle != null ? s.schwelle : STANDARD_SCHWELLE)) || (f !== ziel && zuordnung[f] === ziel));
      }
    });
    (runde.saetze || []).forEach(sz => {
      const ziel = norm(sz.ziel), ok = !!sz.ok, f = norm(sz.frei);
      if (!ok && f && f !== ziel && taugt(f, ziel, ohneZiel(ziel), stoer)) setzen(f, ziel);
      ohne.push(ok); mit.push(ok || !!(f && zuordnung[f] === ziel));
    });
    const vorsicht = stoerprobe((runde.stoer || []).map(([k, c]) => [k, c]));
    const quote = l => l.length ? runden(l.filter(Boolean).length / l.length, 3) : 0.0;
    return { tor: { ruhe_db: tor.ruhe_db, sprache_db: tor.sprache_db }, zuordnung, schwelle, vorsicht,
      ergebnis: { vorher: quote(ohne), nachher: quote(mit), schwach, versuche: ohne.length }, uebernehmen: vergleichen(ohne, mit) };
  }

  /* ---------- Datei: Gelerntes sichern und mitnehmen ---------- */
  const ART = "imres-stimmprofil";
  function datei(p, name) {
    p = p || {};
    const raus = { zuordnung: p.zuordnung || {}, schwelle: p.schwelle || {}, vorsicht: p.vorsicht || {} };
    if (p.ergebnis) raus.ergebnis = p.ergebnis;
    if (p.tor) raus.tor = p.tor;
    const d = new Date(), z = n => String(n).padStart(2, "0");
    return { art: ART, version: 1, name: name || "", stand: d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + ":" + z(d.getMinutes()), profil: raus };
  }
  const zahl = (x, lo, hi) => typeof x === "number" && isFinite(x) && x >= lo && x <= hi;
  /* Text einer Datei → { ok, profil, name } oder { ok:false, fehler } (nie eine Ausnahme) */
  function ausDatei(text) {
    let j;
    try { j = JSON.parse(text); } catch (_) { return { ok: false, fehler: "keine Profil-Datei (kein JSON)" }; }
    if (!j || typeof j !== "object" || Array.isArray(j) || j.art !== ART) return { ok: false, fehler: "keine Imres-Stimmprofil-Datei" };
    if (j.version !== 1) return { ok: false, fehler: "unbekannte Version " + j.version };
    const p = j.profil;
    if (!p || typeof p !== "object" || Array.isArray(p)) return { ok: false, fehler: "Profil fehlt" };
    const raus = { zuordnung: {}, schwelle: {}, vorsicht: {} };
    for (const [k, v] of Object.entries(p.zuordnung || {})) { if (typeof v !== "string" || !norm(k) || !norm(v) || k.length > 60 || v.length > 60) return { ok: false, fehler: "Zuordnung ungültig: " + k }; raus.zuordnung[norm(k).toLowerCase()] = norm(v).toLowerCase(); }
    for (const [k, v] of Object.entries(p.schwelle || {})) { if (!zahl(v, 0, 1)) return { ok: false, fehler: "Schwelle ungültig: " + k }; raus.schwelle[norm(k)] = v; }
    for (const [k, v] of Object.entries(p.vorsicht || {})) { if (!zahl(v, 0, 0.5)) return { ok: false, fehler: "Vorsicht ungültig: " + k }; raus.vorsicht[norm(k)] = v; }
    if (p.tor != null) { if (!p.tor || !zahl(p.tor.ruhe_db, -150, 20) || !zahl(p.tor.sprache_db, -150, 20)) return { ok: false, fehler: "Pegel ungültig" }; raus.tor = { ruhe_db: p.tor.ruhe_db, sprache_db: p.tor.sprache_db }; }
    if (p.ergebnis && typeof p.ergebnis === "object") raus.ergebnis = p.ergebnis;
    return { ok: true, profil: raus, name: typeof j.name === "string" ? j.name.slice(0, 60) : "", stand: typeof j.stand === "string" ? j.stand.slice(0, 20) : "" };
  }
  /* Import in ein vorhandenes Profil: Zuordnungen vereint, Schwellen/Vorsicht/Tor aus der Datei */
  function mischen(alt, neu) {
    alt = alt || {}; neu = neu || {};
    const raus = Object.assign({}, alt, { zuordnung: Object.assign({}, alt.zuordnung || {}, neu.zuordnung || {}), schwelle: Object.assign({}, neu.schwelle || {}),
      vorsicht: Object.assign({}, neu.vorsicht || {}) });
    if (neu.tor) raus.tor = neu.tor;
    if (neu.ergebnis) raus.ergebnis = neu.ergebnis;
    return raus;
  }

  const api = { STANDARD_SCHWELLE, ALLTAG, runden, raum, stichwort, stoerprobe, vergleichen, profil, datei, ausDatei, mischen };
  if (typeof module === "object" && module.exports) module.exports = api;
  else wurzel.ImresProfil = api;
})(typeof window !== "undefined" ? window : this);
