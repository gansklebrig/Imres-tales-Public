#!/usr/bin/env node
/* Auswertung der Sprachsteuerung (sprache/auswerten.js) ohne Mikrofon: Wortlisten mit Sicherheiten → was ausgeführt,
   vorgeschlagen oder verworfen wird. Aufruf: node zynthian/tests/sprache_auswerten_test.js */
"use strict";
const path = require("path");
const WURZEL = path.join(__dirname, "..", "..");
const A = require(path.join(WURZEL, "sprache", "auswerten.js"));
const U = require(path.join(WURZEL, "sprache", "ueberleitungen.js"));
let fehler = 0, n = 0;
const fall = (name, f) => { n++; try { f(); } catch (e) { fehler++; console.log("✗ " + name + ": " + e.message); } };
const gleich = (ist, soll, was) => { if (JSON.stringify(ist) !== JSON.stringify(soll)) throw new Error(was + ": " + JSON.stringify(ist) + " statt " + JSON.stringify(soll)); };
const wahr = (x, was) => { if (!x) throw new Error(was); };

/* Befehle wie auf den Seiten: Orte mit art/id und Aus-Fassung, Geräusche ohne */
const B = (p, art, id, aus) => ({ p, text: art + " " + id, art, id, tun() {}, aus: aus ? () => {} : undefined });
const befehle = [
  B(["taverne", "wirtshaus"], "welt", "taverne", 1), B(["wald"], "welt", "waldtag", 1), B(["höhle"], "welt", "hoehle", 1), B(["küste", "meer"], "welt", "kueste", 1),
  B(["wolf"], "geraeusch", "g_wolf"), B(["kerker", "ketten", "gefangen"], "welt", "kerker", 1), B(["tiere"], "gruppe", "tiere", 1), B(["regen"], "wetter", "regen", 1), B(["gewitter"], "wetter", "gewitter", 1)
];
const eigene = [{ s: ["unser lager"], tun: [["welt", "lagerfeuer"], ["geraeusch", "g_eule"]] }, { s: ["würfelt initiative"], tun: [["stimmung", "boss"]] }];
const K = A.karteBauen(befehle, U, eigene, { gelernt: { "welt taverne": ["taferne"] } });
const w = (satz, conf) => satz.split(" ").map((word, i) => ({ word, conf: Array.isArray(conf) ? conf[i] : (conf == null ? 1 : conf) }));
const kx = (o) => Object.assign({ modus: "halten", empf: 50, verhalten: "selbst", abstandS: 20, zweiterHinweis: true, jetzt: 100000, letzterOrtswechsel: 0, offeneHinweise: new Map(), profil: {} }, o || {});
const ziele = funde => funde.flatMap(f => A.ziele(f).map(([a, i, neg]) => a + "/" + i + (neg ? "-" : "")));

fall("wörtliche Überleitung → alle Aktionen", () => {
  const r = A.planen(w("wir schlagen das lager auf", .9), K, kx());
  wahr(ziele(r.tun).includes("welt/lagerfeuer") && ziele(r.tun).includes("zeit/nacht"), "Lagerfeuer + Nacht: " + ziele(r.tun));
});
fall("Lücken-Wendung", () => {
  const r = A.planen(w("wir schlagen hier schnell unser lager auf", .9), K, kx());
  wahr(ziele(r.tun).includes("welt/lagerfeuer"), "Lagerfeuer: " + ziele(r.tun));
});
fall("Lücke zu groß (mehr als 6 Wörter) → keine Wendung", () => {
  const r = A.planen(w("das lager war damals im norden des landes sehr weit auf", .9), K, kx());
  wahr(!ziele(r.tun).includes("welt/lagerfeuer"), "nichts erwartet: " + ziele(r.tun));
});
fall("Verneinung „tiere aus“", () => gleich(ziele(A.planen(w("tiere aus", .9), K, kx()).tun), ["gruppe/tiere-"], "Tiere aus"));
fall("Mindestabstand: Ort wird Vorschlag, Geräusch daneben läuft", () => {
  const r = A.planen(w("wald und ein wolf", .95), K, kx({ modus: "dauernd", letzterOrtswechsel: 90000 }));
  gleich(ziele(r.tun), ["geraeusch/g_wolf"], "tun"); gleich(ziele(r.vorschlag), ["welt/waldtag"], "vorschlag");
});
fall("Überleitung mit Ort im Mindestabstand: Ort als Vorschlag, Rest läuft", () => {
  const r = A.planen(w("wir schlagen das lager auf", .95), K, kx({ modus: "dauernd", letzterOrtswechsel: 95000 }));
  wahr(ziele(r.vorschlag).includes("welt/lagerfeuer") && !ziele(r.tun).includes("welt/lagerfeuer") && ziele(r.tun).includes("zeit/nacht"), "tun " + ziele(r.tun) + " / vorschlag " + ziele(r.vorschlag));
});
fall("zweiter Hinweis: mittlere Sicherheit erst beim zweiten Mal", () => {
  const k = kx({ modus: "dauernd" });
  /* dauernd, Satz: Grenze 0,72; mittlere Sicherheit = bis 0,82 */
  const r1 = A.planen(w("wir gehen jetzt in den wald", [1, 1, 1, 1, 1, .78]), K, k);
  gleich(ziele(r1.tun), [], "erst nichts"); gleich(ziele(r1.vorschlag), ["welt/waldtag"], "erst Vorschlag");
  k.jetzt += 8000;
  const r2 = A.planen(w("also ab in den wald", [1, 1, 1, 1, .78]), K, k);
  gleich(ziele(r2.tun), ["welt/waldtag"], "beim zweiten Mal");
});
fall("zweiter Hinweis nach mehr als 15 s zählt nicht", () => {
  const k = kx({ modus: "dauernd" });
  A.planen(w("wir gehen jetzt in den wald", [1, 1, 1, 1, 1, .78]), K, k); k.jetzt += 16000;
  gleich(ziele(A.planen(w("also ab in den wald", [1, 1, 1, 1, .78]), K, k).tun), [], "zu spät");
});
fall("dauernd: ein einzelnes Orts-Stichwort braucht IMMER einen zweiten Hinweis (Vosk meldet fast immer Sicherheit 1,0)", () => {
  const k = kx({ modus: "dauernd" });
  const r1 = A.planen(w("er liegt in ketten", 1), K, k);
  gleich(ziele(r1.tun), [], "Nebensatz löst nicht aus"); gleich(ziele(r1.vorschlag), ["welt/kerker"], "nur Vorschlag");
  k.jetzt += 5000;
  gleich(ziele(A.planen(w("gefangen", 1), K, k).tun), ["welt/kerker"], "zweiter Hinweis innerhalb 15 s → jetzt");
});
fall("dauernd: Überleitung aus mehreren Wörtern wirkt sofort, auch bei Sicherheit 1,0", () => {
  wahr(ziele(A.planen(w("wir schlagen das lager auf", 1), K, kx({ modus: "dauernd" })).tun).includes("welt/lagerfeuer"), "sofort");
});
fall("dauernd: Überleitung aus EINEM Wort (z. B. „angriff“) braucht einen zweiten Hinweis", () => {
  const r = A.planen(w("angriff", 1), K, kx({ modus: "dauernd" }));
  gleich(r.tun.length, 0, "nichts sofort"); wahr(r.vorschlag.length === 1, "Vorschlag");
});
fall("dauernd: Geräusch-Stichwort (einmaliger Klang) wirkt sofort", () => gleich(ziele(A.planen(w("da heult ein wolf", 1), K, kx({ modus: "dauernd" })).tun), ["geraeusch/g_wolf"], "Wolf"));
fall("nur vorschlagen: nie ausführen, höchstens 3", () => {
  const r = A.planen(w("taverne wald höhle küste wolf", .95), K, kx({ verhalten: "vorschlagen" }));
  gleich(r.tun.length, 0, "tun leer"); gleich(r.vorschlag.length, 3, "drei Vorschläge");
});
fall("nur vorschlagen: eine Überleitung bleibt EIN Vorschlag (Ort und Rest zusammen)", () => {
  const r = A.planen(w("wir schlagen das lager auf", .95), K, kx({ verhalten: "vorschlagen" }));
  gleich(r.vorschlag.length, 1, "ein Vorschlag"); wahr(ziele(r.vorschlag).includes("welt/lagerfeuer") && ziele(r.vorschlag).includes("zeit/nacht"), "alles drin: " + ziele(r.vorschlag));
});
fall("Gesprächswörter mit niedriger Sicherheit lösen im Dauer-Modus nichts aus", () => {
  const r = A.planen(w("und dann war da so ein wald hinter dem haus", .55), K, kx({ modus: "dauernd" }));
  gleich(r.tun.length + r.vorschlag.length, 0, "nichts");
});
fall("Einzelwort im Dauer-Modus braucht mehr als bei Taste halten", () => {
  gleich(ziele(A.planen(w("wald", .8), K, kx({ modus: "halten" })).tun), ["welt/waldtag"], "halten 0,8 reicht");
  gleich(ziele(A.planen(w("wald", .8), K, kx({ modus: "dauernd", zweiterHinweis: false })).tun), [], "dauernd 0,8 reicht nicht");
});
fall("Empfindlichkeit 100 % senkt die Grenzen", () => gleich(ziele(A.planen(w("wald", .8), K, kx({ modus: "dauernd", empf: 100, zweiterHinweis: false })).tun), ["welt/waldtag"], "empf 100"));
fall("Taste halten: Ortswechsel trotz Mindestabstand sofort", () => gleich(ziele(A.planen(w("ab in den wald", .95), K, kx({ letzterOrtswechsel: 95000 })).tun), ["welt/waldtag"], "sofort"));
fall("zwei Orte im Satz: der letzte gewinnt", () => {
  const r = A.planen(w("wir verlassen die taverne und gehen in den wald", .95), K, kx());
  const t = ziele(r.tun), orte = t.filter(x => /^welt\/[a-z]+$/.test(x));
  gleich(orte[orte.length - 1], "welt/waldtag", "Wald zuletzt"); wahr(!t.includes("welt/strasse"), "nicht erst auf die Straße: " + t);
});
fall("Profil-Zuordnung: „taferne“ ist Taverne", () => gleich(ziele(A.planen(w("taferne", .9), K, kx()).tun), ["welt/taverne"], "gelernt"));
fall("Profil: Schwelle je Wort und Vorsicht", () => {
  gleich(ziele(A.planen(w("wald", .66), K, kx({ profil: { schwelle: { wald: .6 } } })).tun), ["welt/waldtag"], "eigene Schwelle");
  gleich(ziele(A.planen(w("wald", .9), K, kx({ profil: { vorsicht: { wald: .25 } } })).tun), [], "Vorsicht");
});
fall("gelernte Zuordnung schlägt das gleichlautende Stichwort (falsch erkannt → gemeint)", () => gleich(ziele(A.planen(w("wolf", .9), K, kx({ profil: { zuordnung: { wolf: "wald" } } })).tun), ["welt/waldtag"], "Zuordnung zuerst"));
fall("Profil-Schwelle senkt die Grenze des Modus höchstens um 0,1 (dauernd, Einzelwort: nie unter 0,75)", () => {
  const r = A.planen(w("wald", .7), K, kx({ modus: "dauernd", zweiterHinweis: false, profil: { schwelle: { wald: .5 } } }));
  gleich(r.tun.length + r.vorschlag.length, 0, "0,7 reicht nicht");
});
fall("eigener Satz schlägt gleichlautende Überleitung", () => gleich(ziele(A.planen(w("würfelt initiative", .9), K, kx()).tun), ["stimmung/boss"], "eigener Satz"));
fall("eigener Satz", () => gleich(ziele(A.planen(w("das ist unser lager", .9), K, kx()).tun), ["welt/lagerfeuer", "geraeusch/g_eule"], "eigener Satz"));
fall("Stichwort, das schon in der Überleitung steckt, läuft nicht doppelt", () => {
  const t = ziele(A.planen(w("wir betreten die höhle", .95), K, kx()).tun);
  gleich(t.filter(x => x === "welt/hoehle").length, 1, "einmal Höhle: " + t);
});
fall("Grammatik enthält Wendungen, Folge-Wörter und [unk]", () => {
  wahr(K.grammatik.includes("wir schlagen das lager auf") && K.grammatik.includes("initiative") && K.grammatik.includes("[unk]"), "Grammatik");
});

if (fehler) { console.log(fehler + " von " + n + " Fällen falsch"); process.exit(1); }
console.log("Auswertung in Ordnung: " + n + " Fälle");
