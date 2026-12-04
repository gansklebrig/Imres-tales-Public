"""W62 Fluss (fluss62.js): „Sofort neu aufbrechen“ im Todesfenster. Prüft: Knopf erscheint, R startet direkt einen neuen
Lauf am Lagertor, der alte Lauf ist ordentlich verbucht (Spielbericht, Rückblick-Zähler, Läufe-Zähler, Speicherstand
gültig), der neue Held lebt und trägt Waffen; dasselbe über „Umkehren“ per Klick; gesperrt in Online/Bossrausch/
Tagesprüfung/Tiefe; Boss-Lebensbalken mit Nachlauf. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

STAND = """() => { const raw = (() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i);
    if (/zerstoerer/.test(k) && /^\\s*\\{/.test(localStorage.getItem(k) || '') && (localStorage.getItem(k) || '').indexOf('"runs"') >= 0) return localStorage.getItem(k); } return null; })();
  let gespeichert = null; try { gespeichert = raw ? JSON.parse(raw) : null; } catch (_) { gespeichert = 'kaputt'; }
  return { runs: Z.meta.runs, bericht: Z.bericht ? Z.bericht.laeufe().length : -1, rb: Z.rueckblick ? (Z.rueckblick.meta().n | 0) : -1,
    seed: Z.run ? Z.run.seed : null, area: Z.level ? Z.level.id : null, hub: !!(Z.level && Z.level.hub), modal: !!Z.ui.modalOpen,
    dead: !!(Z.player && Z.player.dead), hp: Z.player ? Z.player.hp : 0, a1: !!(Z.player && Z.player.slots.a1), a2: !!(Z.player && Z.player.slots.a2),
    route: Z.run ? Z.run.route.join(',') : '', gesRuns: gespeichert && gespeichert !== 'kaputt' ? gespeichert.runs : gespeichert, f: Z.fluss62.stand() }; }"""

T = Pruefung("fluss")
with sync_playwright() as p:
    b = browser_starten(p)
    pg = T.seite(b, "f")
    zum_lager(pg)
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); for (let i = 0; i < 60; i++) __z.step(1); }")
    v = pg.evaluate(STAND)
    T.check("Lauf läuft", v["area"] and not v["hub"], v["area"])
    # Gesperrte Fälle (nur die Prüfung, ohne Tod)
    g = pg.evaluate("""() => { const r = {}, run = Z.run, os = Z.online && Z.online.S, role0 = os ? os.role : null;
      const n0 = Z.meta.runs; Z.meta.runs = Math.max(n0, 2);
      run.w38tag = {}; r.tag = Z.fluss62.grund(); delete run.w38tag;
      run.w38tiefe = {}; r.tiefe = Z.fluss62.grund(); delete run.w38tiefe;
      run.w21rausch = true; r.rausch = Z.fluss62.grund(); delete run.w21rausch;
      if (os) { os.role = 'guest'; r.gast = Z.fluss62.grund(); os.role = 'host'; r.host = Z.fluss62.grund(); os.role = role0; } else { r.gast = 'online'; r.host = 'online'; }
      Z.meta.runs = 1; r.erst = Z.fluss62.grund(); Z.meta.runs = Math.max(n0, 2);
      r.normal = Z.fluss62.grund(); return r; }""")
    T.check("gesperrt: Tagesprüfung, Tiefe, Bossrausch, Online (Gast und Gastgeber)",
            g["tag"] == "tagespruefung" and g["tiefe"] == "tiefe" and g["rausch"] == "bossrausch" and g["gast"] == "online" and g["host"] == "online", g)
    T.check("erster Lauf überhaupt: erst einmal ins Lager", g["erst"] == "erster Lauf", g)
    T.check("normaler Lauf erlaubt", g["normal"] == "", g)

    # Tod → Knopf → R
    pg.evaluate("() => { __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, {force: true}); }")
    da = warte(pg, "!!document.querySelector('#modal .todfenster [data-act=f62Neu]')", 8000)
    T.check("Todesfenster zeigt „Sofort neu aufbrechen“", da)
    txt = pg.evaluate("(document.querySelector('#modal [data-act=f62Neu]') || {}).textContent || ''")
    T.check("Knopftext und Tastenhinweis", "Sofort neu aufbrechen" in txt and "R" in txt, txt)
    T.check("„Ins Lager“ bleibt", pg.evaluate("!!document.querySelector('#modal .todfenster [data-act=toCamp]')"))
    vor = pg.evaluate(STAND)
    pg.wait_for_timeout(700)
    t0 = pg.evaluate("performance.now()")
    pg.keyboard.press("KeyR")
    ok = warte(pg, "!!Z.run && Z.run.seed !== %d && !!Z.level && Z.level.id === 'torhof' && !Z.ui.modalOpen" % vor["seed"], 8000)
    t1 = pg.evaluate("performance.now()")
    T.check("R startet sofort einen neuen Lauf am Lagertor", ok, pg.evaluate(STAND))
    pg.wait_for_timeout(600)
    pg.evaluate("() => { for (let i = 0; i < 30; i++) __z.step(1); }")
    n = pg.evaluate(STAND)
    print("  Dauer Taste → Torhof: %.0f ms" % (t1 - t0))
    T.check("alter Lauf im Spielbericht verbucht", n["bericht"] == v["bericht"] + 1, (v["bericht"], n["bericht"]))
    T.check("Rückblick-Bestwerte verbucht", n["rb"] == v["rb"] + 1, (v["rb"], n["rb"]))
    T.check("Läufe-Zähler +1 und gespeichert", n["runs"] == vor["runs"] + 1 and n["gesRuns"] == n["runs"], (vor["runs"], n["runs"], n["gesRuns"]))
    T.check("neuer Held lebt, voll, mit Waffen", not n["dead"] and n["hp"] > 0 and n["a1"] and n["a2"], n)
    T.check("neuer Lauf beginnt am Torhof", n["route"] == "torhof", n["route"])
    T.check("Schnellstart-Einstellung unverändert", pg.evaluate("Z.settings.schnellstart === false"))
    T.check("Neustart gezählt", n["f"]["neu"] == 1 and n["f"]["letzte"]["ok"], n["f"])

    # Umkehren (Pausenmenü) → Klick
    vor_ab = pg.evaluate(STAND)
    pg.evaluate("() => { Z.ui.actions.abort(); }")
    pg.wait_for_timeout(300)
    pg.evaluate("() => { const b = document.querySelector('#modal [data-act=confirmOk]') || document.querySelector('#modal .knoepfe button'); if (b) b.click(); }")
    da2 = warte(pg, "!!document.querySelector('#modal .todfenster [data-act=f62Neu]')", 5000)
    T.check("auch nach „Umkehren“ angeboten", da2)
    vor2 = pg.evaluate(STAND)
    pg.wait_for_timeout(700)
    pg.click("#modal [data-act=f62Neu]")
    ok2 = warte(pg, "!!Z.run && Z.run.seed !== %d && Z.level.id === 'torhof' && !Z.ui.modalOpen" % vor2["seed"], 8000)
    n2 = pg.evaluate(STAND)
    T.check("Klick startet neuen Lauf, Umkehren verbucht", ok2 and n2["bericht"] == vor_ab["bericht"] + 1 and n2["runs"] == vor2["runs"] + 1, (vor_ab["bericht"], n2["bericht"], vor2["runs"], n2["runs"]))

    # Gewohnter Weg bleibt: Tod → „Ins Lager“ → Rückblick → Lager
    pg.evaluate("() => { for (let i = 0; i < 30; i++) __z.step(1); __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, {force: true}); }")
    warte(pg, "!!document.querySelector('#modal .todfenster [data-act=toCamp]')", 8000)
    pg.evaluate("() => document.querySelector('#modal [data-act=toCamp]').click()")
    rb = warte(pg, "!!document.querySelector('#modal .rb21box')", 8000)
    T.check("„Ins Lager“ zeigt weiter den Rückblick", rb)
    pg.evaluate("() => { const b = document.querySelector('#modal .rb21box [data-act=close]'); if (b) b.click(); }")
    T.check("… und führt ins Lager", warte(pg, "!!Z.level && Z.level.hub", 8000))

    # Controller: Y – gehalten beim Erscheinen zählt nicht, erst ein frischer Druck
    pg.evaluate("""() => { window.__fp = { index: 0, id: 'Testpad (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 1,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__fp];
      window.__y = v => { window.__fp.buttons[3] = { pressed: v, value: v ? 1 : 0 }; window.__fp.timestamp++; }; }""")
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); __z.start()")
    warte(pg, "!!Z.run && Z.level && !Z.level.hub && !Z.ui.modalOpen", 8000)
    pg.evaluate("() => { for (let i = 0; i < 30; i++) __z.step(1); __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, {force: true}); window.__y(true); }")
    warte(pg, "!!document.querySelector('#modal .todfenster [data-act=f62Neu]')", 8000)
    sd = pg.evaluate("Z.run.seed")
    pg.wait_for_timeout(1000)
    T.check("gehaltenes Y löst nicht aus", pg.evaluate("Z.run && Z.run.seed === %d && !!document.querySelector('#modal [data-act=f62Neu]')" % sd))
    T.check("Hinweis zeigt Y am Controller", pg.evaluate("(document.querySelector('#modal .f62-k') || {}).textContent === 'Y'"), pg.evaluate("Z.input.device"))
    pg.evaluate("window.__y(false)"); pg.wait_for_timeout(150); pg.evaluate("window.__y(true)"); pg.wait_for_timeout(150); pg.evaluate("window.__y(false)")
    T.check("frisches Y startet neuen Lauf", warte(pg, "!!Z.run && Z.run.seed !== %d && Z.level.id === 'torhof' && !Z.ui.modalOpen" % sd, 8000))
    pg.evaluate("() => { navigator.getGamepads = () => []; }")

    # Boss-Lebensbalken: Nachlauf folgt verzögert
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); __z.start()")
    warte(pg, "!!Z.run && Z.level && !Z.level.hub", 8000)
    pg.wait_for_timeout(500)
    bb = "labor"
    pg.evaluate("() => { __z.god(true); __z.area('labor'); }")
    warte(pg, "Z.level.id === 'labor'", 8000)
    pg.wait_for_timeout(600)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 20 * 16; }")
    warte(pg, "!!Z.boss", 8000)
    warte(pg, "!!Z.boss && !(Z.boss.intro > 0) && !document.getElementById('bossbar').hidden", 15000)
    pg.wait_for_timeout(800)
    s1 = pg.evaluate("() => { const b = Z.boss; if (!b) return null; b.hp = b.hpMax * 0.4; return { sicht: !document.getElementById('bossbar').hidden }; }")
    pg.wait_for_timeout(120)
    w1 = pg.evaluate("() => { const n = document.querySelector('#bossbar .f62-nach'); return n ? parseFloat(n.style.width) : -1; }")
    pg.wait_for_timeout(2500)
    w2 = pg.evaluate("() => { const n = document.querySelector('#bossbar .f62-nach'); return n ? parseFloat(n.style.width) : -1; }")
    T.check("Boss erscheint mit Balken (" + str(bb) + ")", s1 and s1["sicht"], s1)
    T.check("Nachlauf hält erst und rutscht dann auf den Stand", w1 > 60 and 38 <= w2 <= 42, (w1, w2))
    T.check("Glut-Puls unter 25 %", pg.evaluate("() => { if (!Z.boss) return false; Z.boss.hp = Z.boss.hpMax * 0.2; return new Promise(r => setTimeout(() => r(document.getElementById('bossbar').classList.contains('f62-tief')), 200)); }"))
    T.keine_seitenfehler()
T.ende()
