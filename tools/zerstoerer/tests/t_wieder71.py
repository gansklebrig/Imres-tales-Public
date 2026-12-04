"""W71 Wiederspielwert (wieder71.js): Glutschwüre und „Nächstes Ziel“.
Neuer Spielstand: Startfenster zeigt die Glutschwüre gesperrt, Lauf ohne Glut. Nach dem ersten Ende: vier Schwüre mit Rang
(antippen zählt hoch, Kopfzeile rechnet Glutwert = Schwüre + 2 je Pakt + 2 je Härte live mit, bleibt beim Pakt-Umschalten),
englisch „Ember Oaths“. Lauf trägt den Glutwert; Kargheit kürzt Heilung, Glutzorn/Zähe Brut stärken Gegner, Bossgrimm
stärkt Bosse und ruft bei halbem Leben zwei Diener (einmal). Ende → Bestwert je Held, +15 ◆ je Punkt, Erfolge erfüllt;
Lauf-Rückblick mit Glut, Heldenbestwerten, „Nächstes Ziel“ und „Gleich wieder los“ (öffnet das Startfenster im Lager);
schwächerer Sieg → kein Lohn; Tagesprüfung und Online-Gast ohne Wirkung; Schalter im Komfort-Menü schaltet alles ab;
alter Spielstand verliert nichts. Schichten sitzen außen. Keine Seitenfehler."""
import json
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, warte, zum_lager

T = Pruefung("wieder71")
LS = "() => { const r = localStorage.getItem('imres-zerstoerer-s' + Z.slots.active() + '-v1'); try { return JSON.parse(r); } catch (_) { return 'kaputt'; } }"
STARTFENSTER = "() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.startRunConfirm(); return document.getElementById('modal').innerText; }"
KLICK = "(sel) => { const b = document.querySelector('#modal ' + sel); if (!b) return false; b.click(); return true; }"
SUMME = "() => { const s = document.querySelector('#modal .w71-sum'); return s ? +s.textContent : -1; }"
INS_LAGER = "(() => { if (Z.level && Z.level.hub && !Z.ui.modalOpen) return true; if (Z.ui.modalOpen && document.querySelector('#modal .rb21box')) Z.ui.close(); return false; })()"


def lauf_mit_go(pg):
    pg.evaluate(STARTFENSTER)
    pg.evaluate(KLICK, '[data-act="abGo"]')
    warte(pg, "!!Z.run && !!Z.level && !Z.level.hub", 10000)
    pg.wait_for_timeout(700)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); }")


with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "w")
    zum_lager(pg)
    T.check("Modul geladen (Z.w71 mit vier Schwüren)", pg.evaluate("!!(Z.w71 && Object.keys(Z.w71.SCHWUR).length === 4)"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schichten außen an startRun, healPlayer, spawnEnemy, hitEnemy",
            all(k in l and l[k]["aussen"] and any(s.startswith("w71") for s in l[k]["schichten"]) for k in ("startRun", "healPlayer", "spawnEnemy", "hitEnemy")),
            {k: l.get(k) for k in ("startRun", "healPlayer", "spawnEnemy", "hitEnemy")})

    # ---------- 1) Neuer Spielstand: gesperrt ----------
    txt = pg.evaluate(STARTFENSTER)
    T.check("neuer Spielstand: Glutschwüre im Startfenster gesperrt (🔒, keine Knöpfe)",
            "Glutschwüre" in txt and "🔒" in txt and pg.evaluate("document.querySelectorAll('#modal [data-act=\"w71Rang\"]').length") == 0, txt[-200:])
    lauf_mit_go(pg)
    T.check("neuer Spielstand: Lauf ohne Glut (Z.run.w71 leer)", pg.evaluate("!Z.run.w71"))
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.run = null; Z.player = Z.newPlayer(); Z.loadArea('lager'); }")
    warte(pg, "!!Z.level && Z.level.hub", 8000)

    # ---------- 2) Nach dem ersten Ende: Schwüre wählen ----------
    pg.evaluate("() => { Z.meta.endings = Object.assign({}, Z.meta.endings, { tiefe: 1 }); Z.meta.wins = Math.max(1, Z.meta.wins | 0); Z.meta.pactSel = []; Z.meta.skullSel = 0; Z.meta.hero = 'Z'; Z.saveMeta(); }")
    txt = pg.evaluate(STARTFENSTER)
    n = pg.evaluate("document.querySelectorAll('#modal [data-act=\"w71Rang\"]').length")
    T.check("nach dem ersten Ende: vier Schwur-Knöpfe, Glutwert 0", n == 4 and pg.evaluate(SUMME) == 0 and "Kargheit" in txt and "Bossgrimm" in txt, (n, txt[-300:]))
    pg.evaluate(KLICK, '[data-act="w71Rang"][data-arg="karg"]')
    pg.evaluate(KLICK, '[data-act="w71Rang"][data-arg="karg"]')
    for _ in range(3):
        pg.evaluate(KLICK, '[data-act="w71Rang"][data-arg="grimm"]')
    s1 = pg.evaluate(SUMME)
    kn = pg.evaluate("() => { const b = document.querySelector('#modal [data-act=\"w71Rang\"][data-arg=\"grimm\"]'); return b ? { an: b.classList.contains('an'), t: b.innerText } : null; }")
    T.check("Ränge zählen hoch: Kargheit 2 + Bossgrimm 3×2 = Glutwert 8, Knopf markiert mit Wirkung",
            s1 == 8 and kn and kn["an"] and "●●●" in kn["t"] and "Diener" in kn["t"] and pg.evaluate("JSON.stringify(Z.meta.w71.sel)") == json.dumps({"karg": 2, "zorn": 0, "brut": 0, "grimm": 3}, separators=(",", ":")), (s1, kn))
    pg.evaluate(KLICK, '[data-act="w71Rang"][data-arg="zorn"]')
    for _ in range(3):
        pg.evaluate(KLICK, '[data-act="w71Rang"][data-arg="zorn"]')
    T.check("Rang nach dem Höchstwert wieder 0", pg.evaluate("Z.meta.w71.sel.zorn") == 0 and pg.evaluate(SUMME) == 8)
    pg.evaluate(KLICK, '[data-act="abPact"][data-arg="glas"]')
    pg.wait_for_timeout(150)
    T.check("Pakt umgeschaltet: Abschnitt bleibt, Glutwert 8 + 2 = 10", pg.evaluate(SUMME) == 10, pg.evaluate(SUMME))
    en = pg.evaluate("() => { const a = Z.settings.lang; Z.settings.lang = 'en'; Z.ui.close(); Z.ui.startRunConfirm(); const t = document.getElementById('modal').innerText; Z.settings.lang = a; return t; }")
    T.check("englisch: „Ember Oaths“, Heat, Scarcity", "Ember Oaths" in en and "Heat" in en and "Scarcity" in en, en[-300:])
    pg.evaluate("() => { Z.meta.pactSel = ['glas']; Z.saveMeta(); }")

    # ---------- 3) Lauf mit Glut: Wirkungen ----------
    lauf_mit_go(pg)
    r = pg.evaluate("() => Z.run.w71 ? { g: Z.run.w71.glut, h: Z.run.w71.held, k: Z.run.w71.schwur.karg } : null")
    T.check("Lauf trägt Glutwert 10 (Held Ezekiel, Kargheit 2)", r and r["g"] == 10 and r["h"] == "Z" and r["k"] == 2, r)
    heil = pg.evaluate("""() => { const P = Z.player, m = () => { P.hp = 1; Z.healPlayer(20); return P.hp - 1; };
      const mit = m(); Z.w71.an = false; const ohne = m(); Z.w71.an = true; return { mit, ohne }; }""")
    T.check("Kargheit II: Heilung −40 %", heil["ohne"] > 0 and abs(heil["mit"] / heil["ohne"] - 0.6) < 0.06, heil)
    g = pg.evaluate("""() => { const P = Z.player, w = Z.run.w71.schwur; w.zorn = 2; w.brut = 3;
      const sp = () => { const e = Z.spawnEnemy('goblin', P.x + 200, P.y + P.h, {}); e.elite = false; return { hp: e.hpMax, d: e.dmgMul }; };
      const mit = sp(); Z.w71.an = false; const ohne = sp(); Z.w71.an = true; w.zorn = 0; w.brut = 0; Z.enemies.length = 0; return { mit, ohne }; }""")
    T.check("Glutzorn II / Zähe Brut III: Gegner +20 % Schaden, +36 % Leben",
            abs(g["mit"]["d"] / g["ohne"]["d"] - 1.2) < 0.02 and abs(g["mit"]["hp"] / g["ohne"]["hp"] - 1.36) < 0.03, g)
    bo = pg.evaluate("""() => { const P = Z.player;
      const sp = () => { const e = Z.spawnEnemy('glasstab', P.x + 260, P.y + P.h, { tier: Z.run.tier }); return e; };
      Z.w71.an = false; const o = sp(); const ohne = { hp: o.hpMax, d: o.dmgMul }; o.dead = true; Z.enemies.length = 0; Z.w71.an = true;
      const e = sp(); const mit = { hp: e.hpMax, d: e.dmgMul }; e.intro = 0;
      const n0 = Z.enemies.filter(x => !x.dead).length; Z.w71.stat.diener = 0;
      Z.hitEnemy(e, Math.ceil(e.hp * 0.6), { src: 'melee', wallOk: true }); const n1 = Z.enemies.filter(x => !x.dead).length;
      Z.hitEnemy(e, 5, { src: 'melee', wallOk: true }); const n2 = Z.enemies.filter(x => !x.dead).length;
      const r = { ohne, mit, n0, n1, n2, diener: Z.w71.stat.diener };
      for (const x of Z.enemies) x.dead = true; Z.enemies.length = 0; Z.boss = null; return r; }""")
    T.check("Bossgrimm III: Boss +60 % Leben, +25 % Schaden", abs(bo["mit"]["hp"] / bo["ohne"]["hp"] - 1.6) < 0.05 and abs(bo["mit"]["d"] / bo["ohne"]["d"] - 1.25) < 0.03, bo)
    T.check("Bossgrimm III: bei halbem Leben genau einmal zwei Diener", bo["diener"] == 2 and bo["n1"] - bo["n0"] == 2 and bo["n2"] == bo["n1"], bo)

    # ---------- 4) Ende: Bestwert, Lohn, Rückblick ----------
    sh0 = pg.evaluate("Z.meta.shards | 0")
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.ending('tiefe'); }")
    pg.wait_for_timeout(400)
    w = pg.evaluate("() => ({ best: Z.meta.w71.held.Z.best, siege: Z.meta.w71.held.Z.siege, neu: Z.run.w71.neu, sh: Z.meta.shards | 0 })")
    T.check("Sieg: Bestwert Ezekiel 10, +150 ◆ ins Lager", w["best"] == 10 and w["siege"] == 1 and w["neu"] and w["neu"]["lohn"] == 150 and w["sh"] - sh0 >= 150, (w, sh0))
    ach = pg.evaluate("() => ['w71_glut1', 'w71_glut8', 'w71_glut16', 'w71_vier'].map(id => { const a = Z.ACH.find(x => x.id === id); return a ? a.ok() : null; })")
    T.check("Erfolge: Glutwert 1 und 8 erfüllt, 16 und „Glut der Vier“ noch nicht", ach == [True, True, False, False], ach)
    T.check("Umhänge eingetragen (Glutschwur, Aschenschwur, Vier Gluten)", pg.evaluate("!!(Z.CAPES.glutschwur && Z.CAPES.aschenschwur && Z.CAPES.viergluten)"))
    pg.evaluate("() => { Z.ui.actions.toCamp(); }")
    T.check("Lauf-Rückblick öffnet", warte(pg, "!!document.querySelector('#modal .rb21box')", 8000))
    rb = pg.evaluate("() => { const m = document.querySelector('#modal .rb21box'); const g = m.querySelector('.w71-rb'); return { da: !!g, t: g ? g.innerText : '', knopf: !!m.querySelector('[data-act=\"w71Neu\"]'), helden: m.querySelectorAll('.w71-held').length }; }")
    T.check("Rückblick: Glutwert 10, „Neuer Bestwert“, vier Helden, „Nächstes Ziel“ mit Glutwert 11, Knopf „Gleich wieder los“",
            rb["da"] and "Glutwert 10" in rb["t"] and "Neuer Bestwert" in rb["t"] and rb["helden"] == 4 and "Nächstes Ziel" in rb["t"] and "Glutwert 11" in rb["t"] and rb["knopf"], rb)
    pg.evaluate(KLICK, '[data-act="w71Neu"]')
    T.check("„Gleich wieder los“: im Lager öffnet das Startfenster", warte(pg, "!!(Z.level && Z.level.hub && document.querySelector('#modal [data-act=\"abGo\"]'))", 12000))
    T.check("Startfenster zeigt Bestwert 10 für Ezekiel", "Bestwert 10" in pg.evaluate("document.getElementById('modal').innerText"))

    # ---------- 5) schwächerer Sieg: kein Lohn ----------
    pg.evaluate("() => { Z.meta.w71.sel = { karg: 1, zorn: 0, brut: 0, grimm: 0 }; Z.meta.pactSel = []; Z.saveMeta(); }")
    lauf_mit_go(pg)
    sh1 = pg.evaluate("Z.meta.shards | 0")
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.ending('glut'); }")
    pg.wait_for_timeout(300)
    w2 = pg.evaluate("() => ({ best: Z.meta.w71.held.Z.best, siege: Z.meta.w71.held.Z.siege, neu: Z.run.w71.neu, g: Z.run.w71.glut })")
    T.check("schwächerer Sieg (Glutwert 1): Bestwert bleibt 10, kein Glut-Lohn", w2["best"] == 10 and w2["siege"] == 2 and not w2["neu"] and w2["g"] == 1, w2)
    pg.evaluate("Z.ui.actions.toCamp()")
    warte(pg, INS_LAGER, 12000)

    # ---------- 6) Tagesprüfung, Online-Gast, Schalter ----------
    lauf_mit_go(pg)
    tg = pg.evaluate("() => { const a = Z.w71.rang('karg'); Z.run.w38tag = { d: 'x', rules: [] }; const b2 = Z.w71.rang('karg'); delete Z.run.w38tag; return [a, b2]; }")
    T.check("Tagesprüfung: Schwüre ohne Wirkung", tg == [1, 0], tg)
    ga = pg.evaluate("""() => { const S0 = Z.online && Z.online.S; if (!S0) return 'ohne'; const r0 = S0.role, p0 = S0.playing; S0.role = 'guest'; S0.playing = true;
      let r; try { r = Z.w71.rang('karg'); } finally { S0.role = r0; S0.playing = p0; } return r; }""")
    T.check("Online-Gast: Schwüre ohne Wirkung", ga == 0 or ga == "ohne", ga)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.run = null; Z.player = Z.newPlayer(); Z.loadArea('lager'); }")
    warte(pg, "!!Z.level && Z.level.hub", 8000)
    ko = pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.komfort(); return !!document.querySelector('#modal [data-k=\"w71\"]'); }")
    T.check("Komfort-Menü: Zeile „Glutschwüre & Nächstes Ziel“", ko)
    pg.evaluate(KLICK, '[data-act="w71set"][data-arg="false"]')
    T.check("Schalter aus: gespeichert (Z.settings.w71 = false)", pg.evaluate("Z.settings.w71 === false"))
    txt = pg.evaluate(STARTFENSTER)
    T.check("Schalter aus: kein Abschnitt im Startfenster", "Glutschwüre" not in txt, txt[-200:])
    lauf_mit_go(pg)
    T.check("Schalter aus: Lauf ohne Glut", pg.evaluate("!Z.run.w71 && Z.w71.rang('karg') === 0"))
    pg.evaluate("() => { Z.settings.w71 = true; Z.saveSettings(); }")

    # ---------- 7) Alter Spielstand ----------
    alt = {"v": 1, "shards": 420, "wlvl": {"kurzschwert": 2}, "luck": {}, "found": {"kurzschwert": True}, "up": {"trank": 1, "zaeh": 2, "klingen": 0, "haendler": 0},
           "skulls": 1, "skullSel": 0, "endings": {"tiefe": 1}, "runs": 9, "wins": 1, "best": {"time": 900, "kills": 30}, "seen": {},
           "intro": True, "tut": True, "forge": {}, "ach": {"k_erste": 1}, "pactSel": ["glas"]}
    pg3 = T.seite(b, "a")
    pg3.goto(URL); pg3.wait_for_function("window.Z && Z.slots", timeout=30000)
    pg3.evaluate("(s) => { localStorage.clear(); localStorage.setItem('imres-zerstoerer-slotmig', '1'); localStorage.setItem('imres-zerstoerer-slot', '1'); localStorage.setItem('imres-zerstoerer-s1-v1', s); }", json.dumps(alt))
    pg3.reload(); pg3.wait_for_function("window.Z && Z.ui && window.__z && Z.w71", timeout=30000); pg3.wait_for_timeout(500)
    pg3.click("#t-play"); warte(pg3, "!!Z.level && Z.level.hub", 10000); pg3.wait_for_timeout(600)
    pg3.evaluate("Z.ui.modalOpen && Z.ui.close()")
    txt = pg3.evaluate(STARTFENSTER)
    T.check("alter Stand mit Ende: Schwüre wählbar, Glutwert zählt den Pakt (2)", pg3.evaluate("document.querySelectorAll('#modal [data-act=\"w71Rang\"]').length") == 4 and pg3.evaluate(SUMME) == 2, txt[-200:])
    pg3.evaluate("Z.ui.close(); Z.saveMeta()")
    gs = pg3.evaluate(LS)
    verloren = [k for k in alt if k not in gs] + [k for k in ["shards", "runs", "wlvl", "up", "found", "endings", "skulls", "pactSel"] if json.dumps(gs.get(k), sort_keys=True) != json.dumps(alt[k], sort_keys=True)] + [k for k in alt["ach"] if k not in (gs.get("ach") or {})]
    T.check("alter Stand: nichts verloren", not verloren, verloren)

    T.keine_seitenfehler()
    b.close()
T.ende()
