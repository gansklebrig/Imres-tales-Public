#!/usr/bin/env node
/* Kern der Einhör-Runde (sprache/einhoeren-kern.js), gemeinsam für Zynthian und Webseite:
   Listen, Bewertung je Versuch (Stichwort, Überleitung, Störprobe) und wann ein Wort fertig ist.
   Aufruf: node zynthian/tests/einhoeren_kern_test.js */
"use strict";
const path = require("path");
const WURZEL = path.join(__dirname, "..", "..");
const A = require(path.join(WURZEL, "sprache", "auswerten.js"));
const U = require(path.join(WURZEL, "sprache", "ueberleitungen.js"));
const WS = require(path.join(WURZEL, "sprache", "wortschatz-buehne.js"));
const E = require(path.join(WURZEL, "sprache", "einhoeren-kern.js"));
let fehler = 0, n = 0;
const fall = (name, f) => { n++; try { f(); } catch (e) { fehler++; console.log("✗ " + name + ": " + e.message); } };
const gleich = (ist, soll, was) => { if (JSON.stringify(ist) !== JSON.stringify(soll)) throw new Error(was + ": " + JSON.stringify(ist) + " statt " + JSON.stringify(soll)); };
const wahr = (x, was) => { if (!x) throw new Error(was); };
const w = (satz, conf) => satz.split(" ").map(word => ({ word, conf: conf == null ? 1 : conf }));

fall("Listen: bis 80 Stichwörter ohne Doppelte, 30 Überleitungen, je Gruppe höchstens 3", () => {
  const l = E.listen(WS, U, k => k);
  wahr(l.woerter.length >= 60 && l.woerter.length <= 80, "Wörter: " + l.woerter.length);
  gleich(new Set(l.woerter).size, l.woerter.length, "doppelt");
  wahr(l.woerter.includes("stopp") && l.woerter.includes("musik aus"), "Befehlswörter fehlen");
  gleich(l.saetze.length, 30, "Sätze");
  const gr = {}; l.saetze.forEach(s => { const g = U.find(u => u.s[0] === s.text).gruppe; gr[g] = (gr[g] || 0) + 1; });
  wahr(Object.values(gr).every(x => x <= 3), "Gruppen: " + JSON.stringify(gr));
  wahr(l.saetze.every(s => Array.isArray(s.tun) && s.tun.length), "Sätze ohne Aktionen");
});
fall("Listen: Sprechform wird angewandt", () => {
  const l = E.listen(WS, U, k => k.toUpperCase());
  wahr(l.woerter.every(x => x === x.toUpperCase()), "nicht umgeformt");
});
fall("norm", () => gleich(E.norm("  Wir, schlagen!  das LAGER auf "), "wir schlagen das lager auf", "norm"));

fall("Stichwort: im Gehörten gefunden, Sicherheit gemittelt", () => {
  const v = E.wortVersuch("musik aus", { text: "äh musik aus", woerter: [{ word: "äh", conf: 1 }, { word: "musik", conf: .8 }, { word: "aus", conf: .6 }] }, { text: "Musik aus" });
  gleich(v, { ok: true, frei: "musik aus", grammatik: ["musik aus", 0.7] }, "Versuch");
});
fall("Stichwort: nicht gefunden → gehörter Text, Sicherheit 0", () => {
  const v = E.wortVersuch("taverne", { text: "[unk] regen", woerter: w("[unk] regen") }, { text: "tafern" });
  gleich(v, { ok: false, frei: "tafern", grammatik: ["unk regen", 0] }, "Versuch");
});
fall("Stichwort: gefunden, aber zu unsicher", () => {
  const v = E.wortVersuch("wald", { text: "wald", woerter: [{ word: "wald", conf: .4 }] }, { text: "" });
  gleich(v.ok, false, "ok"); gleich(v.grammatik, ["wald", 0.4], "grammatik");
});
fall("wann ein Wort fertig ist", () => {
  gleich(E.naechster([{ ok: true }]), "nochmal", "1 Versuch");
  gleich(E.naechster([{ ok: true }, { ok: true }]), "fertig", "2 gut");
  gleich(E.naechster([{ ok: false }, { ok: true }]), "fertig", "1 von 2 falsch");
  gleich(E.naechster([{ ok: false }, { ok: false }]), "deutlicher", "2 falsch");
  gleich(E.naechster([{ ok: false }, { ok: false }, { ok: false }]), "fertig", "3. Versuch");
});

const B = (p, art, id) => ({ p, text: art + " " + id, art, id, tun() {}, aus: () => {} });
const K = A.karteBauen([B(["taverne"], "welt", "taverne"), B(["wald"], "welt", "waldtag"), B(["regen"], "wetter", "regen")], U, [], {});
const s = U.find(u => u.s[0] === "wir schlagen das lager auf");
fall("Überleitung: ganze Kette erkannt", () => {
  gleich(E.satzVersuch({ text: s.s[0], tun: s.tun }, w("wir schlagen das lager auf", .9), K, A), true, "ok");
});
fall("Überleitung: Kette unvollständig", () => {
  gleich(E.satzVersuch({ text: s.s[0], tun: s.tun }, w("wir schlagen", .9), K, A), false, "ok");
});
fall("Störprobe: was fälschlich auslöst, mit Sicherheit", () => {
  const f = E.stoerFunde(w("gestern in der taverne", .8), K, A);
  gleich(f, [["in … taverne", 0.8]], "einmal je Äußerung, auch wenn die Überleitung geteilt ist");
  gleich(E.stoerFunde(w("gestern war es lustig", .9), K, A), [], "nichts");
});

console.log(fehler ? fehler + " von " + n + " Fällen falsch" : "Einhör-Kern in Ordnung: " + n + " Fälle");
process.exit(fehler ? 1 : 0);
