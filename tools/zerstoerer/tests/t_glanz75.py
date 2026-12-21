"""W75 Glanz (glanz75.js): Nachbearbeitung nur ab Grafikstufe „Hoch“.
1) Stufe 0 (Handheld): Glanz läuft nicht (kein Bild bearbeitet, keine Flocken, keine Lichthöfe).
2) Stufe 2 (Hoch): Schein-Höfe an Lichtquellen (Glutgassen), nahe Flocken (höchstens 14), kein Vollbild-Leuchten;
   die Szene wird an einer Flamme sichtbar heller/wärmer als ohne Glanz.
3) Stufe 3 (Ultra): zusätzlich Leuchten aus der Szene; Flocken höchstens 20.
4) Schalter in „Grafik & Leistung“ schaltet ab und wird gespeichert; Haken liegt außen an Z.drawAfterLight.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("glanz75")
HELL = """() => { const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const c = cv.getContext('2d'), d = c.getImageData(0, 0, cv.width, cv.height).data; let r = 0, b = 0;
  for (let i = 0; i < d.length; i += 64) { r += d[i]; b += d[i + 2]; } const n = d.length / 64; return [r / n, b / n]; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Einstellung vorhanden, Standard an", pg.evaluate("Z.settings.glanz75 === true"))
    pg.evaluate("Z.setGfx('preset', 0)")
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.loadArea('glut'); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.glanz75.zuruecksetzen(); }"); pg.wait_for_timeout(800)
    s0 = pg.evaluate("Z.glanz75.stand()")
    T.check("Stufe 0: Glanz aus, kein Bild bearbeitet", not s0["an"] and s0["bilder"] == 0 and s0["hoefe"] == 0, s0)

    pg.evaluate("Z.setGfx('preset', 2)"); pg.wait_for_timeout(1000)
    pg.evaluate("Z.glanz75.zuruecksetzen()"); pg.wait_for_timeout(800)
    # W96: unter Last schafft die Seite in 800 ms nicht immer 3 Bilder – bis 5 s auf 3 bearbeitete Bilder warten
    warte(pg, "Z.glanz75.stand().bilder >= 3 && Z.glanz75.stand().flocken > 0", 5000)
    s2 = pg.evaluate("Z.glanz75.stand()")
    T.check("Stufe 2: Glanz läuft (Bilder, Flocken ≤ 14)", s2["an"] and s2["bilder"] >= 3 and 0 < s2["flocken"] <= 14, s2)
    T.check("Stufe 2: kein Vollbild-Leuchten", s2["leuchten"] == 0, s2)
    T.check("Farbstimmung Glutgassen warm (kein Blau)", s2["stimmung"] and s2["stimmung"][0] == "#ff8040", s2["stimmung"])
    # Spieler neben ein Kohlebecken stellen: Schein-Höfe müssen gezeichnet werden, Bild wird wärmer
    pg.evaluate("""() => { const T = Z.TILE || 16, d = (Z.level.lights || []).find(l => l.kind === 'brazier' || l.kind === 'forge');
      if (d) { Z.player.x = d.x * T - 40; Z.player.y = d.y * T - 30; Z.player.vx = 0; Z.player.vy = 0; } Z.enemies.length = 0; }""")
    pg.wait_for_timeout(900)
    T.check("Schein-Höfe an Lichtquellen", pg.evaluate("Z.glanz75.stand().hoefe") > 0, pg.evaluate("Z.glanz75.stand()"))
    pg.evaluate("() => { Z.gfx.off = Z.gfx.off || {}; Z.gfx.off.glanzFlocken = true; Z.paused = true; }")
    pg.wait_for_timeout(200)
    pg.evaluate("() => { Z.settings.glanz75 = false; Z.paused = false; }"); pg.wait_for_timeout(150); pg.evaluate("Z.paused = true")
    aus = pg.evaluate(HELL)
    pg.evaluate("() => { Z.settings.glanz75 = true; Z.paused = false; }"); pg.wait_for_timeout(150); pg.evaluate("Z.paused = true")
    an = pg.evaluate(HELL)
    T.check("mit Glanz wärmer (Rot steigt mehr als Blau)", an[0] - aus[0] > an[1] - aus[1] and an[0] >= aus[0] - 0.5, (aus, an))
    pg.evaluate("() => { Z.paused = false; Z.gfx.off.glanzFlocken = false; }")

    pg.evaluate("Z.setGfx('preset', 3)"); pg.wait_for_timeout(1000)
    pg.evaluate("Z.glanz75.zuruecksetzen()"); pg.wait_for_timeout(700)
    s3 = pg.evaluate("Z.glanz75.stand()")
    T.check("Stufe 3: Leuchten aus der Szene, Flocken ≤ 20", s3["an"] and s3["leuchten"] >= 3 and s3["flocken"] <= 20, s3)
    T.check("Haken außen an drawAfterLight", pg.evaluate("Z.haken.liste().some(h => h.name === 'drawAfterLight' && h.schichten.includes('glanz75') && h.aussen)"))

    # Schalter im Menü
    pg.evaluate("() => { Z.ui.graphics(); }"); pg.wait_for_timeout(300)
    T.check("Schalter im Menü Grafik & Leistung", pg.evaluate("!!document.querySelector('#modal [data-glanz75]') && document.querySelector('#modal [data-glanz75]').checked"))
    pg.click("#modal [data-glanz75]")
    T.check("Schalter aus: gespeichert, Glanz aus", pg.evaluate("Z.settings.glanz75 === false && !Z.glanz75.an() && /glanz75\\\":false/.test(JSON.stringify(Z.settings))"))
    pg.click("#modal [data-glanz75]")
    T.check("Schalter wieder an", pg.evaluate("Z.settings.glanz75 === true"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', 'auto')")

    T.keine_seitenfehler()
    b.close()
T.ende()
