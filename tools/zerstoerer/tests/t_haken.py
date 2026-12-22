"""Z.haken (haken.js): Außenschichten bleiben außen und wirken je Aufruf genau einmal – auch wenn ein Modul später neu
einhüllt. Prüft die Schnittstelle selbst, den Schattenblock (begegnung38.js) und die Lager-Schichten (lager.js)."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("haken")
with sync_playwright() as p:
    b = browser_starten(p)
    pg = T.seite(b, "h")
    zum_lager(pg)
    pg.wait_for_timeout(300)
    l = pg.evaluate("Z.haken.liste()")
    namen = {x["name"]: x for x in l}
    T.check("Schattenblock als Außenschicht von hitEnemy", "w38schatten" in namen.get("hitEnemy", {}).get("schichten", []), l)
    lager = [n for n in ("newRun", "updatePlayer", "hurtPlayer", "onPlayerDeath", "hitEnemy", "spawnAlly", "onBossDown", "setupRack") if "lager" in namen.get(n, {}).get("schichten", [])]
    T.check("Lager-Schichten angemeldet (8)", len(lager) == 8, lager)
    T.check("alle Außenschichten sitzen außen", all(x["aussen"] for x in l), [x["name"] for x in l if not x["aussen"]])
    r = pg.evaluate("""() => { const out = {}; let n = 0;
      Z.__probe = function (x) { return x * 2; };
      Z.haken.aussen('__probe', 'a', function (a, weiter) { n++; a[0] += 1; return weiter(a); });
      out.eins = Z.__probe(1);                     // (1+1)*2 = 4
      const alt = Z.__probe; Z.__probe = function (x) { return alt.apply(this, arguments) + 100; };   // spätes Einhüllen
      Z.haken.pruefen(); n = 0;
      out.zwei = Z.__probe(1); out.n2 = n;         // Schicht außen, genau einmal: ((1+1)*2)+100 = 104
      Z.haken.aussen('__probe', 'a', function (a, weiter) { n++; a[0] += 2; return weiter(a); });   // gleiche id ersetzt
      n = 0; out.drei = Z.__probe(1); out.n3 = n;  // ((1+2)*2)+100 = 106
      Z.haken.nach('__probe', 'b', function (e, a) { if (out.nach === undefined) out.nach = e; });
      out.vier = Z.__probe(1);
      const innen = Z.__probe; Z.__probe = function (x) { return x > 5 ? innen(x) : innen.call(this, x) + Z.__probe(9); };  // verschachtelt: eigener Aufruf
      Z.haken.pruefen(); n = 0; out.fuenf = Z.__probe(1); out.n5 = n;
      out.liste = Z.haken.liste().find(x => x.name === '__probe');
      return out; }""")
    T.check("Schicht wirkt", r["eins"] == 4, r["eins"])
    T.check("nach spätem Einhüllen außen und genau einmal", r["zwei"] == 104 and r["n2"] == 1, (r["zwei"], r["n2"]))
    T.check("gleiche id ersetzt die Schicht", r["drei"] == 106 and r["n3"] == 1, (r["drei"], r["n3"]))
    T.check("nach() sieht das Ergebnis", r["nach"] == r["vier"] == 106, (r["nach"], r["vier"]))
    T.check("verschachtelter Aufruf durchläuft die Schichten erneut", r["fuenf"] == 106 + (11 * 2 + 100) and r["n5"] == 2, (r["fuenf"], r["n5"]))
    k = pg.evaluate("""() => { const f = [], o = {}; Z.__kette = function (x) { f.push('basis' + x); return x * 2; };
      const alt = Z.__kette; Z.dazu('__kette', x => { f.push('A' + x); return 99; }); Z.zuvor('__kette', () => { f.push('v1'); }); Z.dazu('__kette', () => { f.push('B'); }); Z.zuvor('__kette', () => { f.push('v2'); });
      o.wert = Z.__kette(3); o.folge = f.join(' '); o.tiefe = Z.kette('__kette'); f.length = 0;
      const gemerkt = Z.__kette; Z.dazu('__kette', () => { throw new Error('kaputt'); }); Z.dazu('__kette', () => { f.push('C'); });
      try { Z.__kette(1); } catch (e) { o.fehler = e.message; } o.folge2 = f.join(' '); f.length = 0; gemerkt(5); o.gemerkt = f.join(' ');
      Z.dazu('__neu', () => { f.push('neu'); }); f.length = 0; Z.__neu(); o.neu = f.join(' '); delete Z.__kette; delete Z.__neu; return o; }""")
    T.check("dazu/zuvor: Reihenfolge wie verschachtelte Hüllen, Ergebnis bleibt", k["wert"] == 6 and k["folge"] == "v2 v1 basis3 A3 B" and len(k["tiefe"]) == 1, k)
    T.check("dazu: ein kaputter Schritt reißt keinen anderen mit, der Fehler kommt an", k["fehler"] == "kaputt" and k["folge2"] == "v2 v1 basis1 A1 B C", k)
    T.check("gemerkte Fassung bekommt spätere Schritte nicht; fehlende Grundfunktion ist erlaubt", k["gemerkt"] == "v2 v1 basis5 A5 B" and k["neu"] == "neu", k)
    # Vorgänge mit Schritten (Z.vorgang): Treffer, Tod, Wunde
    v = pg.evaluate("""() => { const f = [], o = {}, V = Z.vorgang('Probe', h => { f.push('kern' + h.dmg + (h.o.x || '')); if (h.dmg < 0) throw new Error('kaputt'); return h.dmg; }, r => r > 0);
      V('A', { vor(h) { f.push('vA'); h.dmg += 1; h.o = Object.assign({}, h.o, { x: 'a' }); }, nach(r, h) { f.push('nA' + r + h.o.x); }, immer(r, h) { f.push('iA'); } });
      const ohneB = V('B', { vor(h) { f.push('vB'); if (h.stopp) return false; h.dmg *= 2; h.merk = 7; }, nach(r, h) { f.push('nB' + h.merk + (h.o.x || '-') + h.dmg); } });
      V('C', { nach() { f.push('nC'); }, immer() { f.push('iC'); } });
      o.wert = V.los({ dmg: 3, o: {} }); o.folge = f.join(' '); f.length = 0;
      o.ab = V.los({ dmg: 3, o: {}, stopp: true }); o.folgeAb = f.join(' '); f.length = 0;
      o.null = V.los({ dmg: -0.5, o: {} }); o.folge0 = f.join(' '); f.length = 0;
      try { V.los({ dmg: -5, o: {} }); } catch (e) { o.fehler = e.message; } o.folgeF = f.join(' '); f.length = 0;
      o.innen = ohneB({ dmg: 3, o: {} }); o.folgeI = f.join(' '); o.liste = V.liste();
      o.echt = [Z.treffer.liste().length, Z.tod.liste().length, Z.wunde.liste().length]; return o; }""")
    T.check("Vorgang: vor von außen nach innen, nach andersherum, eigene Angaben je Schritt", v["wert"] == 7 and v["folge"] == "vB vA kern7a nA7a iA nB7-6 nC iC", v)
    T.check("Vorgang: vor() mit false bricht ab, nur immer() der äußeren Schritte läuft", v["ab"] is None and v["folgeAb"] == "vB iC", v["folgeAb"])
    T.check("Vorgang: ohne Wirkung kein nach(), aber immer()", v["null"] == 0 and v["folge0"] == "vB vA kern0a iA iC", v["folge0"])
    T.check("Vorgang: Fehler im Kern kommt an, aufgeräumt wird trotzdem", v["fehler"] == "kaputt" and v["folgeF"] == "vB vA kern-9a iA iC", v["folgeF"])
    T.check("Vorgang: Folgetreffer nur durch die früheren Schritte", v["innen"] == 4 and v["folgeI"] == "vA kern4a nA4a iA", v["folgeI"])
    T.check("Treffer, Tod und Wunde laufen über Schrittlisten", v["echt"][0] >= 20 and v["echt"][1] >= 15 and v["echt"][2] >= 12, v["echt"])
    lauf_starten(pg)
    s = pg.evaluate("""() => { __z.god(true); Z.paused = true; const P = Z.player; Z.enemies.length = 0;
      const sh = Object.keys(Z.WEAPONS).find(k => Z.WEAPONS[k].kind === 'shield');
      const mk = s => { const e = Z.spawnEnemy('robe', P.x + 40, P.y, {}); e.hp = e.hpMax = 100000; e.face = -1; e.act = null; if (s) { e.w38schatten = true; e.w38w = sh; } return e; };
      const hit = e => { const h0 = e.hp; Z.hitEnemy(e, 100, {dir: 1}); return Math.round((h0 - e.hp) * 1000) / 1000; };
      const n = mk(false), s = mk(true), o = {};
      o.normal = hit(n); o.schatten = hit(s);
      const x = Z.hitEnemy; Z.hitEnemy = function () { return x.apply(this, arguments); };
      __z.step(2); Z.input.endFrame();
      o.normal2 = hit(n); o.schatten2 = hit(s);
      const y = Z.hitEnemy; let inner = null;
      Z.hitEnemy = function (e) { const r = y.apply(this, arguments); if (e === s && inner === null) { inner = 0; const h0 = s.hp; Z.hitEnemy(s, 100, {dir: 1}); inner = Math.round((h0 - s.hp) * 1000) / 1000; } return r; };
      __z.step(2); Z.input.endFrame();
      o.schatten3 = hit(s); o.innen = inner; return o; }""")
    T.check("Schattenschild blockt von vorn (×0,6)", abs(s["schatten"] - s["normal"] * 0.6) < 0.01, s)
    T.check("nach spätem Einhüllen weiter genau ×0,6 (kein Doppelabzug)", abs(s["schatten2"] - s["normal2"] * 0.6) < 0.01, (s["normal2"], s["schatten2"]))
    T.check("Treffer innerhalb der Kette auf denselben Schatten wird nicht erneut geblockt", s["innen"] == s["normal"] and abs(s["schatten3"] - s["normal"] * 1.6) < 0.01, (s["innen"], s["schatten3"]))
    # gleicher Samen → gleiche Karte, auch nach vielen anderen Karten (ein gewürfelter Vergleich in sort() verriet sich erst nach ~50 Karten)
    k = pg.evaluate("""() => { const h = lv => { let h = 2166136261; const m = v => { h ^= v; h = Math.imul(h, 16777619); }; for (let y = 0; y < lv.H; y++) for (let x = 0; x < lv.W; x++) m(lv.get(x, y) | 0); for (const f of (lv.feats || []).concat(lv.rewards || [])) { m(f.x | 0); m(f.y | 0); } return h >>> 0; };
      const run = Z.run; Z.run = null; const M = new Map(), anders = []; let n = 0; /* ohne Lauf: sonst zählen die schon benutzten Vorlagen mit */
      try { for (let r = 0; r < 4; r++) for (const id of ["sturm", "see", "glut", "stollen", "schmiede"]) for (let s = 1; s < 6; s++) { const a = h(Z.genLevel(id, s * 101 + 7, {})), q = id + s; n++; if (!M.has(q)) M.set(q, a); else if (M.get(q) !== a) anders.push(r + ":" + q); } } finally { Z.run = run; }
      return { n, anders: anders.slice(0, 6), wieviel: anders.length }; }""")
    T.check("gleicher Samen ergibt immer dieselbe Karte", k["n"] == 100 and not k["anders"], k)
    T.keine_seitenfehler()
    b.close()
T.ende()
