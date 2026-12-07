#!/usr/bin/env node
/* Prüft die gemeinsamen Sprach-Daten (sprache/ueberleitungen.js, sprache/wortschatz-buehne.js):
   jedes Ziel existiert in Klangwelten (ambient.html) bzw. Bühnen-Pult (lautenwerk.js), keine Wendung zeigt doppelt auf
   Verschiedenes, genug Wendungen je Gruppe, genug Wörter je Ort und Wetter. Aufruf: node zynthian/tests/sprache_daten_test.js */
"use strict";
const fs = require("fs"), path = require("path");
const WURZEL = path.join(__dirname, "..", "..");
const lies = d => fs.readFileSync(path.join(WURZEL, d), "utf8");
let fehler = 0;
const pruefe = (ok, text) => { if (!ok) { fehler++; console.log("✗ " + text); } };

const U = require(path.join(WURZEL, "sprache", "ueberleitungen.js"));
const WS = require(path.join(WURZEL, "sprache", "wortschatz-buehne.js"));

/* IDs aus den Seiten holen */
const amb = lies("ambient.html"), lw = lies("lautenwerk.js");
const block = (s, anfang) => { const i = s.indexOf(anfang); if (i < 0) throw new Error("fehlt: " + anfang); let t = 0, j = s.indexOf("[", i);
  for (let k = j; k < s.length; k++) { if (s[k] === "[") t++; else if (s[k] === "]" && --t === 0) return s.slice(j, k + 1); } return ""; };
const ids = t => new Set([...t.matchAll(/\{ ?id: "([a-z_0-9]+)"/g)].map(m => m[1]));
const IDS = {
  /* die epischen Welten kommen per WELTEN.push( … ) dazu */
  welt: new Set([...ids(block(amb, "const WELTEN = [")), ...ids(amb.slice(amb.indexOf("WELTEN.push("), amb.indexOf("\n  );", amb.indexOf("WELTEN.push("))))]),
  wetter: ids(block(amb, "const WETTER = [")),
  geraeusch: ids(block(amb, "const GERAEUSCHE = [")),
  einschlag: ids(block(amb, "const EINSCHLAEGE = [")),
  szene: ids(block(amb, "const SZENEN = [")),
  kulisse: new Set(JSON.parse(block(lw, "const KULISSEN = ["))),
  zusatz: new Set([...lw.slice(lw.indexOf("const ZUSATZ = {"), lw.indexOf("const ZUSATZ = {") + 20000).matchAll(/\n\s{4}([a-z_]+): ?\{/g)].map(m => m[1])),
  stimmung: new Set([...lw.slice(lw.indexOf("vorlagen: {"), lw.indexOf("}", lw.indexOf("vorlagen: {"))).matchAll(/([a-z]+): "/g)].map(m => m[1])),
  zeit: new Set(["tag", "daemmerung", "nacht"]),
  spannung: new Set(["friedlich", "wachsam", "unheimlich", "bedrohlich"]),
  gehen: new Set(["an", "aus"]),
  stille: new Set(["kurz", "lang"]),
  aus: new Set(["alles", "welt", "wetter", "musik"])
};
IDS.szene_aus = IDS.szene; IDS.begleiter = IDS.zusatz;
pruefe(IDS.welt.size > 30 && IDS.kulisse.size > 25 && IDS.geraeusch.size > 60 && IDS.stimmung.size > 30, "IDs aus den Seiten gelesen (" + Object.entries(IDS).map(([k, v]) => k + " " + v.size).join(", ") + ")");

/* Überleitungen */
pruefe(Array.isArray(U) && U.length >= 150, "mindestens 150 Überleitungen (" + (U && U.length) + ")");
const GRUPPEN = ["reise", "rast", "wetter", "kampf", "unheimlich", "stadt", "wasser", "tiefe", "magie", "abschied"];
GRUPPEN.forEach(g => pruefe(U.filter(u => u.gruppe === g).length >= 8, "Gruppe " + g + " hat mindestens 8 Einträge (" + U.filter(u => u.gruppe === g).length + ")"));
const gesehen = new Map();
U.forEach((u, i) => {
  const name = (u.s && u.s[0]) || (u.folge && u.folge[0] && u.folge[0].join("…")) || "#" + i;
  pruefe(GRUPPEN.includes(u.gruppe), name + ": Gruppe bekannt (" + u.gruppe + ")");
  pruefe(Array.isArray(u.tun) && u.tun.length >= 1, name + ": hat Aktionen");
  pruefe((u.s && u.s.length) || (u.folge && u.folge.length), name + ": hat Fassungen");
  (u.tun || []).forEach(([art, id]) => pruefe(IDS[art] && IDS[art].has(id), name + ": Ziel " + art + "/" + id + " existiert"));
  (u.s || []).forEach(f => {
    pruefe(f === f.toLowerCase() && !/[.,!?;:„“"]/.test(f), name + ": Fassung klein und ohne Satzzeichen: " + f);
    const k = JSON.stringify(u.tun), alt = gesehen.get(f);
    pruefe(!alt || alt === k, "Fassung doppelt mit anderem Ziel: " + f); gesehen.set(f, k);
  });
  (u.folge || []).forEach(f => pruefe(Array.isArray(f) && f.length >= 2 && f.length <= 4, name + ": Schlüsselfolge mit 2–4 Wörtern"));
});
const finde = satz => U.find(u => (u.s || []).includes(satz));
const hat = (satz, art, id) => { const u = finde(satz); pruefe(u && u.tun.some(([a, b]) => a === art && b === id), "„" + satz + "“ → " + art + "/" + id); };
hat("würfelt initiative", "stimmung", "kampf");
hat("wir schlagen das lager auf", "welt", "lagerfeuer");
hat("wir schlagen das lager auf", "zeit", "nacht");

/* Wortschatz */
["welt", "kulisse", "wetter", "geraeusch", "zeit", "stimmung"].forEach(a => pruefe(WS[a] && typeof WS[a] === "object", "Wortschatz hat " + a));
IDS.welt.forEach(id => pruefe(WS.welt[id] && WS.welt[id].length >= 5, "Welt " + id + " hat mindestens 5 Wörter (" + (WS.welt[id] || []).length + ")"));
IDS.wetter.forEach(id => pruefe(WS.wetter[id] && WS.wetter[id].length >= 5, "Wetter " + id + " hat mindestens 5 Wörter"));
Object.keys(WS).forEach(a => { if (!IDS[a] || a === "abbild") return; Object.keys(WS[a]).forEach(id => pruefe(IDS[a].has(id), "Wortschatz " + a + "/" + id + " existiert")); });
/* Abbildung Klangwelten-Ort → Bühnen-Kulisse (Bühnen-Pult kennt andere Namen) */
pruefe(WS.abbild && WS.abbild.welt, "Abbildung welt → kulisse vorhanden");
IDS.welt.forEach(id => { const z = WS.abbild.welt[id]; pruefe(z && IDS.kulisse.has(z[0]), "Welt " + id + " hat eine Bühnen-Kulisse (" + (z && z[0]) + ")"); (z ? z.slice(1) : []).forEach(([a, b]) => pruefe(IDS[a] && IDS[a].has(b), "Abbild " + id + ": " + a + "/" + b)); });
Object.entries(WS.abbild.geraeusch || {}).forEach(([g, z]) => { pruefe(IDS.geraeusch.has(g), "Abbild Geräusch " + g + " existiert"); pruefe(IDS.zusatz.has(z), "Abbild Geräusch " + g + " → Zusatz " + z); });
Object.entries(WS.abbild.wetter || {}).forEach(([w, z]) => { pruefe(IDS.wetter.has(w), "Abbild Wetter " + w + " existiert"); pruefe(typeof z.stufe === "number" && (!z.zusatz || IDS.zusatz.has(z.zusatz)), "Abbild Wetter " + w); });

if (fehler) { console.log(fehler + " Fehler"); process.exit(1); }
console.log("Sprach-Daten in Ordnung: " + U.length + " Überleitungen");
