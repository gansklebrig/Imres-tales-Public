"""W76 Tempo (tempo76.js): Menüs und Pause stromsparend zeichnen.
Steht die Welt still, weil ein Fenster offen ist (Z.paused + Z.ui.modalOpen), wird sie nach 0,3 s Anlauf höchstens
~20-mal je Sekunde neu gemalt; im Spiel, nach dem Schließen, mit Schalter aus und während der Diagnose wie bisher jedes Bild.
Größenänderung der Leinwand im Pausemenü: sofort neu gemalt. Schalter in „Grafik & Leistung“. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, browser_starten, warte

T = Pruefung("tempo76")
RATE = """(ms) => new Promise(r => { const s0 = Z.tempo76.stand(), f0 = Z.gfx.frame || 0, t0 = performance.now();
  setTimeout(() => { const s1 = Z.tempo76.stand(), d = (performance.now() - t0) / 1000;
    r({ gemalt: (s1.gemalt - s0.gemalt) / d, gespart: s1.gespart - s0.gespart, bilder: ((Z.gfx.frame || 0) - f0) / d }); }, ms); })"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "h", 412, 860)
    zum_lager(pg)
    pg.evaluate("() => { Z.settings.gfx = { preset: 0, fpsCap: 0 }; Z.applyGfx(); }")
    pg.wait_for_timeout(600)
    st = pg.evaluate("Z.tempo76.stand()")
    T.check("Modul geladen, Hülle ganz außen, Standard an", st["an"] and st["aussen"], st)

    # 1) im Spiel: jedes Bild gemalt
    r = pg.evaluate(RATE, 1500)
    T.check("Lager im Spiel: nichts ausgelassen", r["gespart"] == 0 and r["gemalt"] > 15, r)
    voll = r["gemalt"]

    # 2) Pausemenü: gedrosselt nach Anlauf
    pg.evaluate("Z.ui.pause()"); pg.wait_for_timeout(500)
    T.check("Pause offen, Welt steht", pg.evaluate("Z.paused && Z.ui.modalOpen && Z.tempo76.stand().ruhig"))
    r = pg.evaluate(RATE, 2000)
    T.check("Pause: höchstens ~20 Bilder/s gemalt, Rest ausgelassen", r["gemalt"] <= 23 and r["gespart"] > 0, r)
    T.check("Pause: Welt wird weiter gemalt (nicht eingefroren)", r["gemalt"] >= 8 or voll < 25, r)

    # 3) Größenänderung im Pausemenü: sofort neu gemalt, Leinwand nicht leer
    g0 = pg.evaluate("Z.tempo76.stand().gemalt")
    pg.set_viewport_size({"width": 860, "height": 412})
    ok = warte(pg, "(() => { const cv = document.getElementById('cv'); return Z.tempo76.stand().gemalt > %d && cv.width > cv.height; })()" % g0, 2000)
    leer = pg.evaluate("() => { const cv = document.getElementById('cv'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = 0; for (let i = 0; i < d.length; i += 4 * 97) s += d[i] + d[i + 1] + d[i + 2]; return s === 0; }")
    T.check("Größenwechsel in der Pause: sofort neu gemalt", ok and not leer, {"leer": leer})

    # 4) Schließen: wieder volle Rate
    pg.evaluate("Z.ui.close()"); pg.wait_for_timeout(300)
    r = pg.evaluate(RATE, 1200)
    T.check("nach dem Schließen: wieder jedes Bild", r["gespart"] == 0 and not pg.evaluate("Z.tempo76.stand().ruhig"), r)

    # 5) Schalter in „Grafik & Leistung“
    pg.evaluate("Z.ui.graphics()"); pg.wait_for_timeout(300)
    T.check("Schalter in Grafik & Leistung (an)", pg.evaluate("!!document.querySelector('#modal [data-w76]') && document.querySelector('#modal [data-w76]').checked"))
    pg.click("#modal [data-w76]"); pg.wait_for_timeout(200)
    T.check("Schalter aus → Einstellung gespeichert", pg.evaluate("Z.settings.tempo76 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst') || '{}').tempo76 === false"))
    pg.wait_for_timeout(500)
    r = pg.evaluate(RATE, 1200)
    T.check("Schalter aus: Fenster offen, trotzdem jedes Bild", r["gespart"] == 0, r)
    pg.click("#modal [data-w76]"); pg.wait_for_timeout(200)
    T.check("Schalter wieder an", pg.evaluate("Z.settings.tempo76 === true"))
    pg.evaluate("Z.ui.onClose = null; Z.ui.close()"); pg.wait_for_timeout(300)

    # 6) Diagnose läuft: keine Drosselung
    pg.evaluate("Z.diag.busy = 'diag'; Z.ui.pause()"); pg.wait_for_timeout(500)
    r = pg.evaluate(RATE, 1000)
    T.check("Diagnose/Grafiktest: nicht gedrosselt", r["gespart"] == 0, r)
    pg.evaluate("Z.diag.busy = false; Z.ui.close()")

    T.keine_seitenfehler()
    b.close()
T.ende()
