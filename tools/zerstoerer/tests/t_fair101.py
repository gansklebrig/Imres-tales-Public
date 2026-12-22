"""W101 Fairness (fair101.js): Bugjagd „nie unfair Leben verlieren“ – unfaire Treffer und Gegnerbewegung.
1) Überblendung (echte Bildschleife, echte Zeit): ein Bolzen fliegt auf Ezekiel zu, während er durch eine Tür geht
   (ui.fade, 0,38 s Abblende, dann neues Gebiet, 0,35 s Aufblende) – kein Schaden bis das neue Bild steht; danach trifft ein
   Bolzen wieder (kein Dauerschutz). Gegenprobe Schalter aus: Treffer in der Blende (alter Fehler).
2) Planke/Leiter-Spitze (W98-Beobachtung Schlund nachgestellt): Füße 0,6–0,95 px unter der Oberkante + kleiner
   Abwärtsschub → fiel ohne Runter hindurch. Jetzt nie; Gegenprobe Schalter aus: fällt durch.
3) Gezielte Aufbauten zu den W98-Beobachtungen Torhof/Keller (nicht nachstellbar – Abdeckung): Kopfstoß in eine Deckenkerbe mit
   Treffer im selben Takt (240 Fälle), Treffer mit force in jedem Takt des Kante-Hochziehens (160 Fälle), schmale Stachelgrube
   (36 Fälle): nie im Fels, nie über 1,5 s in der Luft, Stachel-Treffer nie dichter als 1,1 s; Leiter hoch bis oben: Füße exakt.
4) Fuzzer fuzz101 (Saat fest, alle Gebiete und Arenen, echte Gegner und Treffer, Gebietswechsel mit Bolzen im Flug, Pause):
   kein Schaden in Pause/Fenster/Blende, kein Treffer kurz nach dem Gebietswechsel, kein Doppeltreffer, kein Treffer durch
   Wände, von außerhalb des Bildes oder von toten Gegnern, keine Gegner durch Fels getunnelt. Gegenprobe Schalter aus: Funde.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("fair101")
LESE = lambda n: open(os.path.join(HIER, n), encoding="utf-8").read()
RAF = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__rq = []; window.__manual = false;
  window.requestAnimationFrame = function (cb) { if (window.__manual) { window.__rq.push(cb); return 1; } return raf(cb); };
  window.__pump = function (now) { const q = window.__rq; window.__rq = []; for (const f of q) f(now); }; })();"""

# Tür-Überblendung in echter Zeit: Bolzen im Flug (30/45 px, von links/rechts), danach Bolzen 1 s nach der Ankunft
BLENDE = """async (an) => { const T = Z.TILE, res = [];
  Z.settings.fair101 = an; Z.settings.einstieg64 = false;
  const hk = (log, P) => Z.haken.nach('hurtPlayer', 't101', (r) => { if (r) log.push({ an: !!(document.getElementById('fade') || {}).classList && document.getElementById('fade').classList.contains('an'), lv: Z.level && Z.level.id, hp: P.hp }); });
  for (let rep = 0; rep < 4; rep++) {
    Z.newRun(); Z.run.seed = 900 + rep; Z.run.route = []; Z.loadArea('torhof'); Z.ui.modalOpen && Z.ui.close(); Z.paused = false; Z.godMode = false;
    let P = Z.player; const cand = __fz.candidates(Z.level).any; const st = cand[(rep * 53) % cand.length];
    P.x = st[0] * T + 2; P.y = (st[1] + 1) * T - P.h; P.vx = P.vy = 0; Z.enemies.length = 0; Z.projs.length = 0;
    await new Promise(r => setTimeout(r, 120));
    P.iframe = 0; P.hp = P.hpMax; const log = []; hk(log, P);
    Z.ui.fade(() => { Z.loadArea('keller'); Z.ui.modalOpen && Z.ui.close(); Z.enemies.length = 0; const Q = Z.player; Q.iframe = 0; Z.spawnProj('e_bolzen', Q.x + Q.w / 2 - 30, Q.y + 14, 1, { dmg: 10 }); /* Schütze am Eingang: Bolzen in der Aufblende */ });
    const d = rep % 2 ? 1 : -1; Z.spawnProj('e_bolzen', P.x + P.w / 2 - d * (rep < 2 ? 30 : 45), P.y + 14, d, { dmg: 10 });
    await new Promise(r => setTimeout(r, 520)); /* 0,38 s Abblende + Ankunft */
    P = Z.player; const ank = Z.level.id; Z.enemies.length = 0;
    const inBlende = log.length;
    for (let i = 0; i < 40 && Z.fair101.stand().schutz; i++) await new Promise(r => setTimeout(r, 25));
    P.iframe = 0; P.hp = P.hpMax;
    Z.spawnProj('e_bolzen', P.x + P.w / 2 - 30, P.y + 14, 1, { dmg: 10 }); /* Bild steht: trifft wieder */
    await new Promise(r => setTimeout(r, 300));
    Z.haken.nach('hurtPlayer', 't101', () => {});
    res.push({ rep, inBlende, danach: log.length - inBlende, ank, log });
  }
  Z.godMode = true; Z.settings.fair101 = true; return { res, stand: Z.fair101.stand() }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 960, 540, init=RAF)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(400)
    pg.evaluate(LESE("fuzz90.js")); pg.evaluate(LESE("gezielt98.js")); pg.evaluate(LESE("gezielt101.js")); pg.evaluate(LESE("fuzz101.js"))
    T.check("Modul geladen, Haken außen", pg.evaluate("!!Z.fair101 && Z.haken.liste().some(h => h.name === 'hurtPlayer' && h.schichten.indexOf('w101-blende') >= 0) && Z.haken.liste().some(h => h.name === 'moveBody' && h.schichten.indexOf('w101-planke') >= 0)"))

    # ---------- 1) Überblendung (echte Zeit) ----------
    r = pg.evaluate(BLENDE, True)
    T.check("Tür-Überblendung: kein Treffer in Ab- und Aufblende (Bolzen im Flug, 4 Fälle)", all(x["inBlende"] == 0 for x in r["res"]) and r["stand"]["geschluckt"] >= 2, r)
    T.check("nach der Aufblende trifft ein Bolzen wieder (kein Dauerschutz)", all(x["danach"] >= 1 for x in r["res"]) and not r["stand"]["schutz"], r)
    r0 = pg.evaluate(BLENDE, False)
    T.check("Gegenprobe Schalter aus: Treffer in der Blende (alter Fehler)", sum(x["inBlende"] for x in r0["res"]) >= 2, r0)

    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.paused = true; window.__manual = true"); pg.wait_for_timeout(200)
    pg.evaluate("() => { __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); Z.paused = false; }")

    # ---------- 2) Planke / Leiter-Spitze ----------
    pg.evaluate("Z.settings.fair101 = true"); r = pg.evaluate("__g101.planke()")
    T.check("Planke und Leiter-Spitze, Füße 0–0,95 px tief, Schub/Angriff/Rolle/Sprung/Treffer: nie hindurch (%d Fälle)" % r["faelle"], r["faelle"] >= 60 and r["durch"] == 0, r)
    pg.evaluate("Z.settings.fair101 = false"); r0 = pg.evaluate("__g101.planke()"); pg.evaluate("Z.settings.fair101 = true")
    T.check("Gegenprobe Schalter aus: fällt durch (alter Fehler)", r0["durch"] >= 3, r0)
    r = pg.evaluate("__g101.leiter()")
    T.check("Leiter hoch bis oben (3/4/6 Kacheln): Füße exakt auf der Spitze, nie hindurch", r["faelle"] >= 18 and r["durch"] == 0 and r["maxVersatz"] <= 0.01, r)

    # ---------- 3) Aufbauten zu Torhof/Keller ----------
    r = pg.evaluate("__g101.kerbe()")
    T.check("Kopfstoß in Deckenkerbe + Treffer im selben Takt (±2, beide Seiten, kb/kbUp/force): nie im Fels (%d Fälle)" % r["faelle"], r["faelle"] >= 200 and r["maxIn"] <= 0.5, r)
    r = pg.evaluate("__g101.kanteTreffer()")
    T.check("Kante hochziehen + force-Treffer in jedem Takt: nie im Fels (%d Fälle)" % r["faelle"], r["faelle"] >= 100 and r["gegriffen"] >= r["faelle"] * 0.8 and r["maxIn"] <= 0.5, r)
    r = pg.evaluate("__g101.grube()")
    T.check("schmale Stachelgrube: nie im Fels, nie über 1,5 s in der Luft, Stacheln nie dichter als 1,1 s", r["faelle"] >= 30 and r["maxIn"] <= 0.5 and r["maxLuft"] <= 1.5 and (r.get("minAbstand") is None or r["minAbstand"] >= 1.09) and r.get("treffer", 0) > 0, r)

    # ---------- 4) Fuzzer ----------
    ERNST = {"inPause", "nachWechsel", "doppel", "totTrifft", "durchWand", "ausserBild", "gegnerTunnel", "gegnerNaN", "exception", "beobachterFehler"}
    areas = pg.evaluate("Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS)).concat(['passage'])")
    KINDS = ["foe", "wall", "any", "low", "plat"]
    funde, info, treffer, takte, gebiet = [], [], 0, 0, 0
    for i, a in enumerate(areas):
        for j in range(2):
            c = {"area": a, "seed": 101000 + i * 7 + j, "steps": 600, "kind": KINDS[(i + j) % len(KINDS)], "hop": True, "pause": True}
            r = pg.evaluate("(c) => __f101.episode(c)", c)
            treffer += r["hits"]; takte += r["ticks"]; gebiet += r["ev"].get("gebiet", 0)
            for f in r["finds"]:
                (funde if f["t"] in ERNST else info).append((a, c["seed"], f["t"], f.get("q"), f.get("e") and f["e"][0]))
    print("  Fuzzer: %d Episoden, %d Takte, %d Treffer, %d Gebietswechsel; Hinweise (kein Fehler): %s" % (len(areas) * 2, takte, treffer, gebiet, info[:6]))
    T.check("Fuzzer: alle %d Gebiete/Arenen, echte Treffer, Gebietswechsel mit Bolzen im Flug, Pause – ohne unfaire Treffer" % len(areas), not funde and treffer >= 10 and gebiet >= 5, funde[:6])
    g = []
    for s, a in ((30001, "keller"), (30004, "verlies"), (30005, "hafen"), (30008, "schmiede")):
        r = pg.evaluate("(c) => __f101.episode(c)", {"area": a, "seed": s, "steps": 1200, "kind": "foe", "hop": True, "pause": True, "w101off": True})
        g += [f["t"] for f in r["finds"] if f["t"] in ("inPause", "nachWechsel")]
    T.check("Gegenprobe Schalter aus: Fuzzer findet Schaden in der Blende/kurz nach dem Wechsel", len(g) >= 2, g)

    pg.evaluate("Z.settings.fair101 = true; window.__manual = false; __pump(performance.now())")
    T.keine_seitenfehler()
    b.close()
T.ende()
