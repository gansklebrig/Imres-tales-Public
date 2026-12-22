"""Gaben (mutationen.js, Tafel WIRKUNG): jede Gabe des Wandlungsschreins hat einen Block, und jede Schadensgabe wirkt so stark, wie ihr Text sagt.
Je Gabe zwei gleiche Treffer mit gleichem Zufall, einmal ohne, einmal mit der Gabe in ihrer Bedingung → Verhältnis der Schäden. Dazu Deckel (alle zusammen
höchstens ×2), Schutz (Letzter Stand, Panzerhaut), Siegeslohn (Kraftquell, Schrecken), Zeitgeber (Schwung, Ausweichkunst) und Spieler 2 mit eigenen Gaben."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

TREFFER = """([gaben, o, vor]) => { const P = Z.player, T = Z.TILE; const R0 = Math.random; const einmal = mit => { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    Z.enemies.length = 0; P.mut = mit ? gaben.slice() : []; P.mutS = {}; P.hp = P.hpMax; P.iframe = 0; const e = Z.spawnEnemy('goblin', P.x + 40, P.y + P.h, {}); e.elite = false; e.hp = e.hpMax = 9000; e.aware = true; P.onGround = true; P.climbing = false;
    const S = P.mutS; (new Function('P', 'e', 'S', 'Z', vor || ''))(P, e, S, Z); const h = e.hp; Z.hitEnemy(e, 100, Object.assign({ src: 'melee', dir: 1 }, o || {})); return h - e.hp; };
  try { const ohne = einmal(false), mit = einmal(true); return +(mit / ohne).toFixed(3); } finally { Math.random = R0; P.mut = []; P.mutS = {}; } }"""

T = Pruefung("gaben")
with sync_playwright() as pw:
    b = browser_starten(pw); pg = T.seite(b, "g", 960, 540); zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.paused = true; }")
    ohne = pg.evaluate("Z.mut.liste.map(g => g.id).filter(id => !Z.mut.wirkung[id] && !(Z.syn69 && ['zunder', 'alchemie', 'fallensteller', 'hetzjagd'].includes(id)))")
    T.check("jede Gabe hat einen Wirkungsblock", not ohne, ohne)
    faelle = [("henker", {}, "e.hp = 2000", 1.6), ("henker", {}, "", 1.0), ("ruhm", {}, "S.ruhm = 10", 1.3), ("blutzoll", {}, "S.zoll = 50", 1.3), ("gegenstoss", {}, "S.konter = 1", 2.0),
              ("kettenstoss", {}, "e.kbT = 0.2", 1.6), ("scharfschuetze", {"src": "ranged"}, "e.x = P.x + 200", 1.35), ("scharfschuetze", {}, "e.x = P.x + 200", 1.0), ("markierung", {}, "e._mutMark = 1e9", 1.4),
              ("koecher", {"src": "ranged", "it": 1}, "S.koecher = 3", 1.3), ("luftjaeger", {}, "P.onGround = false", 1.3), ("schwung", {}, "S.schwung = 1", 1.4), ("windlaeufer", {}, "S.wind = 1e9", 1.25),
              ("goldrausch", {}, "S.gold = 12", 1.18), ("wutstau", {}, "S.wut = 50", 1.5)]
    falsch = []
    for g, o, vor, soll in faelle:
        if o.get("it"): o = {"src": "ranged"}; vor += "; e._x = 0"
        r = pg.evaluate(TREFFER.replace("Object.assign({ src: 'melee', dir: 1 }, o || {})", "Object.assign({ src: 'melee', dir: 1 }, o || {}, o && o.src === 'ranged' ? { it: P.slots.a1 } : {})"), [[g], o, vor])
        if abs(r - soll) > 0.03: falsch.append((g, vor, r, soll))
    T.check("Schadensgaben wirken wie beschrieben (%d Fälle)" % len(faelle), not falsch, falsch)
    r = pg.evaluate(TREFFER, [["henker", "gegenstoss", "luftjaeger"], {}, "e.hp = 2000; S.konter = 1; P.onGround = false"])
    T.check("zusammen höchstens ×2", abs(r - 2) < 0.03, r)
    s = pg.evaluate("""() => { const P = Z.player, F = m => { Z.godMode = false; P.mut = m; P.mutS = {}; P.iframe = 0; P.st = {}; P.act = null; }; const nimm = () => { P.iframe = 0; const h = P.hp; Z.hurtPlayer(10, { x: P.x + 5 }); return h - P.hp; };
      F([]); P.hp = P.hpMax * 0.2; const a = nimm(); F(['letzterstand']); P.hp = P.hpMax * 0.2; const b = nimm(); F(['panzerhaut']); P.hp = P.hpMax; P.mutS.schild = 500; const c = nimm(), rest = P.mutS.schild; Z.godMode = true; P.hp = P.hpMax; P.mut = []; return { a, b, c, rest }; }""")
    T.check("Letzter Stand −40 % Schaden, Panzerhaut fängt alles ab", s["a"] > 0 and abs(s["b"] / s["a"] - 0.6) < 0.11 and s["c"] == 0 and 480 <= s["rest"] < 500, s)
    k = pg.evaluate("""() => { const P = Z.player; Z.enemies.length = 0; P.mut = ['kraftquell', 'schrecken']; P.mutS = {}; P.cd = { s1: 5, s2: 0.4 }; const a = Z.spawnEnemy('goblin', P.x + 40, P.y + P.h, {}), n = Z.spawnEnemy('goblin', P.x + 80, P.y + P.h, {}); n.hp = n.hpMax = 9000; n.elite = false; a.hp = 1; Z.hitEnemy(a, 50, { src: 'melee', dir: 1 });
      const r = { tot: a.dead || a.hp <= 0, cd: P.cd, furcht: n.st.fear || 0 }; P.mut = []; return r; }""")
    T.check("Kill: Kraftquell kürzt beide Abklingzeiten, Schrecken trifft den Nachbarn", k["tot"] and k["cd"]["s1"] == 4 and k["cd"]["s2"] == 0 and k["furcht"] >= 1.4, k)
    z = pg.evaluate("""() => { const P = Z.player; P.mut = ['schwung', 'ausweichkunst']; P.mutS = {}; P.act = null; P.cd = { s1: 5, s2: 5 }; P.st.adrenalin = 0; for (let i = 0; i < 50; i++) { P.onGround = true; P.vx = 150; Z.updatePickups(1 / 60); } const schwung = P.mutS.schwung; P.st.adrenalin = 3; Z.updatePickups(1 / 60); Z.updatePickups(1 / 60); const cd = P.cd.s1; P.vx = 0; P.st.adrenalin = 0; P.mut = []; return { schwung, cd }; }""")
    T.check("Zeitgeber: Schwung nach 0,7 s Lauf bereit, perfekte Rolle kürzt einmal um 2 s", z["schwung"] == 1 and abs(z["cd"] - 3) < 0.01, z)
    q = pg.evaluate("""() => { const K = Z.koop, P = Z.player; if (!K.p2) K.join('G', { kind: 'net' }); const Q = K.p2; P.mut = []; Q.mut = ['henker']; Q.mutS = {}; Z.enemies.length = 0; const e = Z.spawnEnemy('goblin', P.x + 40, P.y + P.h, {}); e.elite = false; const f = (src) => { e.hpMax = 9000; e.hp = 2000; Z.hitEnemy(e, 100, { src, dir: 1, noCrit: true }); return 2000 - e.hp; };
      const koop = f('koop'), eins = f('melee'); K.leave(); return { koop, eins }; }""")
    T.check("Spieler 2 nutzt seine eigenen Gaben, Ezekiel nicht", q["koop"] > 0 and q["eins"] > 0 and pg.evaluate("Z.player.mut.length === 0"), q)
    T.keine_seitenfehler(); b.close()
T.ende()
