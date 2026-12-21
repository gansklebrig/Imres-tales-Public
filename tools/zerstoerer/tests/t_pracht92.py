"""W92 Pracht (pracht92.js): klare Spielfläche – Rückwand-Dunst, Felskörper dunkler, Kantenlicht, Schlagschatten
(einmal je Kachel-Chunk, alle Stufen) und Glimmkante auf Laufflächen/Stegen (je Bild, nach dem Licht).
1) Einstellung vorhanden, Standard an; Chunk-Haken G.tileHooks92 laufen auch auf Stufe 0 (Handheld).
2) Kontrast (Luminanz-Abstand Laufkante ↔ Rückwand und Felskörper ↔ Rückwand, Z.pracht92.kontrast()) steigt in Kerkergebieten
   auf Stufe 0 und Stufe 2 gegenüber „aus“ (gleiches Bild, gleicher Level); die Szene wird dabei nicht grauer
   (Buntheit = max − min der Farbkanäle, im ganzen Bild und auf der Rückwand).
3) Glimmkante: Läufe gesammelt, sichtbare Striche gezeichnet, Kosten je Bild klein; Kachel-Änderung sammelt neu.
4) Aus = Bild wie ohne Modul (Haken und Glimmkante greifen nicht).
5) Schalter in „Grafik & Leistung“ schaltet ab, speichert und baut die Chunks neu; Haken außen an drawAfterLight.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("pracht92")
FRZ = """() => { if (window.__p92frz) return; window.__p92frz = 1; const g0 = Z.frameGate; window.__p92stop = false;
  Z.frameGate = function (t) { if (window.__p92stop) return false; return g0 ? g0.apply(this, arguments) : true; }; }"""
BILD = """(on) => { Z.settings.pracht92 = on; Z.gfx.chunks.clear(); const cv = document.getElementById('cv'), c = cv.getContext('2d');
  const R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = window.__p92pn || (window.__p92pn = PN()), G = Z.gfx, t0 = G.time;
  let s = 4711; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  performance.now = () => PN0; Date.now = () => 1700000000000;
  try { for (let i = 0; i < 4; i++) { G.time = 50; G.render(c, cv.width, cv.height, 0); } } finally { Math.random = R0; performance.now = PN; Date.now = DN; G.time = t0; }
  return Z.pracht92.kontrast(); }"""
SNAP = """(k) => { const cv = document.getElementById('cv'); window['__p92' + k] = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.slice(); }"""
# Anteil der Bildpunkte (in %), die sich um mehr als 6 (Summe RGB) unterscheiden
DIFF = """(ab) => { const a = window['__p92' + ab[0]], b = window['__p92' + ab[1]]; let n = 0, m = 0;
  for (let i = 0; i < a.length; i += 4) { m++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; } return +(100 * n / m).toFixed(3); }"""


def gebiet(pg, gid):
    pg.evaluate("(a) => { __z.area(a); Z.ui.modalOpen && Z.ui.close(); __z.god(true); }", gid)
    pg.wait_for_timeout(500)
    pg.evaluate("Z.uebergang && Z.uebergang.skip()"); pg.wait_for_timeout(1200)
    pg.evaluate("Z.uebergang && Z.uebergang.skip()"); pg.wait_for_timeout(500)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); window.__p92stop = true")


def vergleich(pg, gid):
    """Kontrast aus/an im selben Bild; Summe aus Kanten- und Felsabstand"""
    gebiet(pg, gid)
    aus = pg.evaluate(BILD, False)
    an = pg.evaluate(BILD, True)
    pg.evaluate("window.__p92stop = false")
    wert = lambda k: (k["kante"] or 0) + abs(k["fels"] or 0)
    return aus, an, wert(aus), wert(an)


with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    pg.evaluate(FRZ)
    T.check("Einstellung vorhanden, Standard an", pg.evaluate("Z.settings.pracht92 === true && !!Z.pracht92 && Z.pracht92.an()"))
    T.check("Chunk-Haken angemeldet", pg.evaluate("Array.isArray(Z.gfx.tileHooks92) && Z.gfx.tileHooks92.length >= 1"))

    pg.evaluate("Z.setGfx('preset', 0)")
    lauf_starten(pg)
    n0 = pg.evaluate("Z.pracht92.stand().chunks")
    aus, an, wa, wb = vergleich(pg, "verlies")
    T.check("Stufe 0: Chunk-Haken laufen", pg.evaluate("Z.pracht92.stand().chunks") > n0, pg.evaluate("Z.pracht92.stand()"))
    T.check("Stufe 0 Verlies: Kontrast Kante + Fels steigt", an["n"] >= 3 and wb >= wa + 1.0, (aus, an))  # CI: je nach Zufallskarte nur knapp +2
    T.check("Stufe 0 Verlies: Farbe bleibt (Bild nicht grauer)", an["bildBunt"] >= aus["bildBunt"] - 1.0, (aus["bildBunt"], an["bildBunt"]))

    pg.evaluate("Z.setGfx('preset', 2)"); pg.wait_for_timeout(300)
    for gid in ("keller", "verlies"):
        aus, an, wa, wb = vergleich(pg, gid)
        T.check("Stufe 2 %s: Kontrast Kante + Fels steigt" % gid, an["n"] >= 3 and wb >= wa + 1.0, (aus, an))  # CI: je nach Zufallskarte nur knapp +2
        T.check("Stufe 2 %s: Felskörper hebt sich nicht schwächer ab" % gid, abs(an["fels"]) >= abs(aus["fels"]) - 1.5, (aus["fels"], an["fels"]))
        T.check("Stufe 2 %s: Farbe bleibt (Buntheit Bild/Rückwand nicht grauer)" % gid, an["bildBunt"] >= aus["bildBunt"] - 1.0 and an["wandBunt"] >= aus["wandBunt"] - 2.0, (aus["bildBunt"], an["bildBunt"], aus["wandBunt"], an["wandBunt"]))

    st = pg.evaluate("Z.pracht92.stand()")
    T.check("Glimmkante: Läufe gesammelt und Striche gezeichnet", st["laeufe"] > 10 and st["glimm"] > 0, st)
    m = min(pg.evaluate("Z.pracht92.messen(20)")["glimmMs"] for _ in range(3))
    T.check("Glimmkante kostet je Bild wenig (< 1 ms)", m < 1, m)
    v0 = pg.evaluate("Z.pracht92.stand()")
    pg.evaluate("() => { Z.dirtyTiles && Z.dirtyTiles(); }")
    pg.evaluate("() => { const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 0); }")
    v1 = pg.evaluate("Z.pracht92.stand()")
    T.check("Kachel-Änderung: Läufe neu gesammelt", v1["ver"] == v0["ver"] + 1 and v1["laeufeVer"] == v1["ver"] and v1["laeufe"] == v0["laeufe"], (v0, v1))

    # Aus = wie ohne Modul: Haken und Glimmkante entfernt → gleiches Bild
    gebiet(pg, "keller")
    pg.evaluate(BILD, False); pg.evaluate(SNAP, "a")
    pg.evaluate(BILD, False); pg.evaluate(SNAP, "a2")
    pg.evaluate("() => { window.__p92h = Z.gfx.tileHooks92.slice(); Z.gfx.tileHooks92.length = 0; Z.gfx.off = Z.gfx.off || {}; Z.gfx.off.p92glimm = true; }")
    pg.evaluate(BILD, True); pg.evaluate(SNAP, "o")
    pg.evaluate("() => { Z.gfx.tileHooks92.push.apply(Z.gfx.tileHooks92, window.__p92h); Z.gfx.off.p92glimm = false; }")
    pg.evaluate(BILD, True); pg.evaluate(SNAP, "n")
    pg.evaluate("window.__p92stop = false")
    grund, ohne, mit = pg.evaluate(DIFF, ["a", "a2"]), pg.evaluate(DIFF, ["a", "o"]), pg.evaluate(DIFF, ["a", "n"])
    T.check("Schalter aus: Bild wie ohne Modul", ohne <= grund + 0.3, (grund, ohne))
    T.check("Schalter an: Bild deutlich verändert", mit > max(5, ohne * 3), (ohne, mit))
    pg.evaluate("() => { for (const k of ['a', 'a2', 'o', 'n']) delete window['__p92' + k]; }")

    T.check("Haken außen an drawAfterLight", pg.evaluate("Z.haken.liste().some(h => h.name === 'drawAfterLight' && h.schichten.includes('pracht92') && h.aussen)"))
    pg.evaluate("() => { Z.ui.graphics(); }"); pg.wait_for_timeout(300)
    T.check("Schalter im Menü Grafik & Leistung", pg.evaluate("!!document.querySelector('#modal [data-pracht92]') && document.querySelector('#modal [data-pracht92]').checked"))
    pg.evaluate("() => { Z.gfx.chunks.set('w92probe', { cv: document.createElement('canvas') }); }")
    pg.click("#modal [data-pracht92]")
    T.check("Schalter aus: gespeichert, Chunks neu gebaut", pg.evaluate("Z.settings.pracht92 === false && !Z.pracht92.an() && !Z.gfx.chunks.has('w92probe') && /pracht92\\\":false/.test(localStorage.getItem('imres-zerstoerer-einst') || '')"))
    pg.click("#modal [data-pracht92]")
    T.check("Schalter wieder an", pg.evaluate("Z.settings.pracht92 === true"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', 'auto')")

    T.keine_seitenfehler()
    b.close()
T.ende()
