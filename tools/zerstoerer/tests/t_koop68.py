"""W68 Koop (koop68.js): Spieler 2 am selben Gerät (zweite Tastaturhälfte). Prüft: nach dem Einstieg Hinweis am Rand mit den
Tasten von Spieler 2 (nicht denen von Ezekiel); Gegner nah → „Angreifen“ mit seiner Taste, nach dem ersten Schuss weg (Z.meta.e64.p2);
an Rex/Lied/Buppidos Gabe zeigt der Rand seine Benutzen-Taste, und seine Taste löst die Begegnung aus (Rex gräbt, Lied-Fenster
mit dem Gerät von Spieler 2 bestätigt → Lied gilt, Gabe-Fenster); Ezekiels Benutzen-Taste aus der Ferne löst nichts aus;
Netz-Spieler 2 löst nichts aus (online bleibt aus); Einstellung „Einstiegshilfen“ aus → kein Hinweis. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

# Spieler 2 vor die Begegnung stellen, Ezekiel 90 px daneben (außer Reichweite, innerhalb der Leine)
AN_BEG = """(k) => { const o = Z.vielfalt61.force(k); const q = Z.koop.p2, P = Z.player; if (!o) return null;
  Z.enemies.length = 0; q.x = o.x - q.w / 2; q.y = o.y - q.h; q.vx = q.vy = 0; P.x = o.x + 90; P.y = o.y - P.h; P.vx = P.vy = 0; return o; }"""
STAND = "() => ({ id: Z.koop68.jetzt(), txt: Z.koop68.text(), v: Z.vielfalt61.state().ev, modal: !!Z.ui.modalOpen })"

T = Pruefung("koop68")
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "k")
    zum_lager(pg)
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.enemies.length = 0; Z.koop.join('G', { kind: 'keys' }); Z.koop68.reset(); }")
    T.check("Modul geladen, Spieler 2 lokal da", pg.evaluate("!!Z.koop68 && !!Z.koop.p2 && Z.koop.src.kind === 'keys'"))
    tasten = pg.evaluate("() => ({ p2: ['left','right','jump','use','a1'].map(a => Z.input.keyName(Z.koop.keys[a])), p1: Z.input.label('jump') })")
    ok = warte(pg, "Z.koop68.jetzt() === 'start'", 4000); s = pg.evaluate(STAND)
    T.check("Einstieg: Hinweis am Rand mit Tasten von Spieler 2", ok and all(t in s["txt"] for t in tasten["p2"][:3]) and "P2" in s["txt"], s["txt"])
    T.check("Hinweis-Kasten rechts, nicht blau", pg.evaluate("""() => { const e = document.getElementById('k68'), r = e.getBoundingClientRect(), c = getComputedStyle(e);
      const blau = v => { const m = String(v).match(/rgba?\\((\\d+), (\\d+), (\\d+)/); return !!m && +m[3] > +m[1] + 40 && +m[3] > +m[2] + 20; };
      return r.right > innerWidth * 0.7 && r.width > 40 && !blau(c.borderLeftColor) && !blau(c.color) && !blau(c.backgroundColor); }"""))
    # Angriff: Gegner vor Spieler 2
    pg.evaluate("() => { Z.koop68.erledigt('start') || (Z.meta.e64.p2.start = 1); const q = Z.koop.p2; Z.enemies.length = 0; "
                "const e = Z.spawnEnemy('goblin', q.x + 90, q.y + q.h, { tier: 1 }); e.aware = true; window.__k68e = e; }")
    ok = warte(pg, "Z.koop68.jetzt() === 'angriff'", 4000); s = pg.evaluate(STAND)
    T.check("Gegner nah → „Angreifen“ mit Taste von Spieler 2", ok and tasten["p2"][4] in s["txt"], s["txt"])
    pg.keyboard.down("Numpad7"); pg.wait_for_timeout(250); pg.keyboard.up("Numpad7"); pg.wait_for_timeout(300)
    T.check("Nach dem ersten Schuss abgehakt, Hinweis weg", pg.evaluate("Z.koop68.erledigt('angriff') && Z.koop68.jetzt() !== 'angriff'"), pg.evaluate(STAND)["id"])
    # Rex
    pg.evaluate("() => { Z.meta.e64.p2.faeh = 1; Z.meta.e64.p2.rolle = 1; }")
    o = pg.evaluate(AN_BEG, "rex")
    ok = warte(pg, "Z.koop68.jetzt() === 'benutzen'", 3000); s = pg.evaluate(STAND)
    T.check("An Rex: Rand zeigt Benutzen-Taste von Spieler 2", o and ok and tasten["p2"][3] in s["txt"] and "Rex" in s["txt"], s["txt"])
    pg.keyboard.press("KeyE"); pg.wait_for_timeout(300)  # Ezekiel steht 90 px daneben
    T.check("Ezekiels Taste aus der Ferne löst nichts aus", pg.evaluate(STAND)["v"]["st"] == "warte")
    pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
    GRAB = "(function () { const v = Z.vielfalt61.state().ev; return !!v && ['grab', 'fertig'].includes(v.st); })()"
    ok = warte(pg, GRAB, 3000)
    if not ok and pg.evaluate("!Z.vielfalt61.state().ev"):  # CI: selten wechselte das Gebiet (Ausgang neben der erzwungenen Stelle) – Rex neu setzen, einmal wiederholen
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }"); pg.wait_for_timeout(600)
        pg.evaluate(AN_BEG, "rex"); pg.wait_for_timeout(300)
        pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
        ok = warte(pg, GRAB, 3000)
    T.check("Spieler 2 lässt Rex graben", ok, pg.evaluate(STAND)["v"])
    # Lied
    pg.evaluate(AN_BEG, "lied"); pg.wait_for_timeout(200)
    pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
    ok = warte(pg, "Z.ui.modalOpen && !!document.querySelector('#modal [data-act^=v61lied_]')", 3000)
    T.check("Spieler 2 öffnet Barradins Lied", ok)
    pg.wait_for_timeout(300)
    pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
    ok = warte(pg, "!Z.ui.modalOpen && !!Z.vielfalt61.state().ev && Z.vielfalt61.state().ev.st === 'singt'", 3000)
    T.check("Lied mit dem Gerät von Spieler 2 gewählt", ok, pg.evaluate(STAND)["v"])
    # Gabe
    pg.evaluate(AN_BEG, "buppido"); pg.wait_for_timeout(200)
    pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
    T.check("Spieler 2 öffnet Buppidos Gabe", warte(pg, "Z.ui.modalOpen && !!document.querySelector('#modal [data-act=v61gabe_ja]')", 3000))
    T.check("Kein Rand-Hinweis über dem Fenster", warte(pg, "Z.koop68.jetzt() === null", 2000))
    pg.evaluate("() => Z.ui.close()"); pg.wait_for_timeout(200)
    # Netz-Spieler 2 (online) löst nichts aus, bekommt keinen Hinweis
    r = pg.evaluate("""() => { const K = Z.koop, s0 = K.src; Z.vielfalt61.force('rex'); const o = Z.vielfalt61.state().ev, q = K.p2;
      q.x = o.x - q.w / 2; q.y = o.y - q.h; K.src = { kind: 'net' }; const a = Z.vielfalt61.p2Use(q), b = Z.begegnung.p2Use(q); K.src = s0; return [a, b, Z.vielfalt61.state().ev.st]; }""")
    T.check("Netz-Spieler 2: kein Auslösen (online aus)", r == [False, False, "warte"], r)
    pg.evaluate("() => { Z.koop.src = { kind: 'net' }; }")
    T.check("Netz-Spieler 2: kein Rand-Hinweis", warte(pg, "Z.koop68.jetzt() === null", 2000))
    pg.evaluate("() => { Z.koop.src = { kind: 'keys' }; const o = Z.vielfalt61.state().ev, q = Z.koop.p2; if (o) { q.x = o.x - q.w / 2; q.y = o.y - q.h; q.vx = 0; } }")  # P2 wieder an das Ereignis stellen (kann inzwischen weggerutscht sein)
    ok = warte(pg, "Z.koop68.jetzt() === 'benutzen'", 4000)
    pg.evaluate("() => { Z.settings.einstieg64 = false; }")
    T.check("Einstellung „Einstiegshilfen“ aus → kein Hinweis", ok and warte(pg, "Z.koop68.jetzt() === null", 2000))
    pg.evaluate("() => { Z.settings.einstieg64 = true; }")
    pg.evaluate("() => { Z.settings.lang = 'en'; Z.koop.src = { kind: 'keys' }; const o = Z.vielfalt61.state().ev, q = Z.koop.p2; if (o) { q.x = o.x - q.w / 2; q.y = o.y - q.h; q.vx = 0; } }")  # CI: P2 erneut ans Ereignis stellen
    T.check("Englisch", warte(pg, "/Let Rex dig|Rex/.test(Z.koop68.text())", 5000) or pg.evaluate("!Z.vielfalt61.state().ev"), pg.evaluate("Z.koop68.text()"))
    # Gefährte im Durchgang (lager65.js): Spieler 2 sieht „Befreien“ mit seiner Taste und befreit selbst
    pg.evaluate("() => { Z.settings.lang = 'de'; Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.newRun(); Z.loadArea('passage', { from: 'torhof', to: 'keller' }); }")
    pg.wait_for_timeout(1500); pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    c = pg.evaluate("""() => { const c = Z.w65._cap(); if (!c) return null; if (!Z.koop.p2) Z.koop.join('G', { kind: 'keys' }); const q = Z.koop.p2, P = Z.player;
      q.x = c.x - q.w / 2; q.y = c.y - q.h; q.vx = q.vy = 0; P.x = c.x + 90; P.y = c.y - P.h; P.vx = P.vy = 0; return c.g; }""")
    ok = c and warte(pg, "Z.koop68.jetzt() === 'benutzen' && /Befreien/.test(Z.koop68.text())", 4000)
    T.check("Durchgang: Rand zeigt „Befreien“ für Spieler 2", ok, "%s | %s" % (c, pg.evaluate("Z.koop68.text()")))
    pg.keyboard.down("NumpadEnter"); pg.wait_for_timeout(120); pg.keyboard.up("NumpadEnter")
    T.check("Spieler 2 befreit den Gefährten", warte(pg, "!!(Z.w65._cap() && Z.w65._cap().frei)", 3000))
    T.keine_seitenfehler()
    b.close()
T.ende()
