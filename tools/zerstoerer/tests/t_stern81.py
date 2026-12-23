"""W81 Stern: nach dem tödlichen Treffer blieb der Trefferblitz (e.flash) an toten Gegnern stehen – der gefallene Goblin
wurde bis zum Verblassen (mit W80-Leiche über 1 s) ganz in Blitz-Weiß gezeichnet („heller Stachelstern“ an der
Gegnerstelle, Grafikstufe ab Mittel, nicht Handheld). Jetzt klingt der Blitz auch bei Toten in Spielzeit ab.
Geprüft mit angehaltener Welt und festen Schritten (__z.step, 1/120 s):
1) Tödlicher Treffer: Blitz zuerst an, nach 0,15 s Spielzeit aus – der Gegner liegt dann noch in der Gegnerliste.
2) Gezeichneter toter Goblin (Z.drawEnemy auf eigener Fläche) ist nicht mehr überwiegend Blitz-Weiß; Gegenprobe mit
   gesetztem Blitz zeigt, dass die Messung das Weiß erkennt.
3) Lebender Gegner: Trefferblitz wie bisher an und klingt ab.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("stern81")
# Anteil Blitz-Weiß (#fff6ea, ±12) an den deckenden Pixeln des gezeichneten Gegners
WEISS = """(flash) => { const e = window.__e81; const g = document.createElement('canvas'); g.width = 120; g.height = 100;
  const c = g.getContext('2d'); c.translate(60 - (e.x + e.w / 2), 80 - (e.y + e.h));
  const f0 = e.flash; if (flash != null) e.flash = flash; try { Z.drawEnemy(c, e, Z.gfx.time || 0); } finally { e.flash = f0; }
  const d = c.getImageData(0, 0, 120, 100).data; let n = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; n++; if (Math.abs(d[i] - 255) < 13 && Math.abs(d[i + 1] - 246) < 13 && Math.abs(d[i + 2] - 234) < 13) w++; }
  return { n, w, k: n ? +(w / n).toFixed(3) : 0 }; }"""
NEU = """(hp) => { const P = Z.player; Z.enemies.length = 0; const e = Z.spawnEnemy('goblin', P.x + 60, P.y + P.h - 20); e.y = P.y + P.h - e.h;
  e.aware = true; e.cd = 9; e.face = -1; e.intro = 0; e.spawnT = 0; e.hp = hp; window.__e81 = e; return true; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.run.seed = 7; __z.area('torhof'); }"); pg.wait_for_timeout(900)  # feste Karte: der Goblin steht nie in einer Wand
    pg.evaluate("() => { __z.god(true); Z.settings.einstieg64 = false; Z.ui.modalOpen && Z.ui.close(); Z.settings.gfx.preset = 2; Z.applyGfx(); }")
    pg.wait_for_timeout(400)
    pg.evaluate("() => { Z.paused = true; Z.boss = null; Z.enemies.length = 0; if (Z.allies) Z.allies.length = 0; const P = Z.player; for (let i = 0; i < 240; i++) { __z.step(1); if (P.onGround && i > 5) break; } }")

    # ---------- 1) Blitz nach tödlichem Treffer ----------
    pg.evaluate(NEU, 0.01)
    pg.evaluate("() => { const e = __e81; Z.hitEnemy(e, 50, { src: 'melee', dir: 1, kb: 1, x: e.x - 5, y: e.y + 8 }); }")
    s0 = pg.evaluate("() => ({ dead: !!__e81.dead, fl: __e81.flash })")
    T.check("tödlicher Treffer: tot, Blitz zuerst an", s0["dead"] and s0["fl"] > 0, s0)
    pg.evaluate("() => __z.step(18)")
    s1 = pg.evaluate("() => ({ fl: __e81.flash, inL: Z.enemies.indexOf(__e81) >= 0, dT: __e81.deadT })")
    T.check("nach 0,15 s Spielzeit Blitz aus, Gegner noch in der Liste", s1["fl"] == 0 and s1["inL"], s1)

    # ---------- 2) gezeichneter toter Goblin ----------
    w = pg.evaluate(WEISS, None)
    gp = pg.evaluate(WEISS, 0.09)
    T.check("Gegenprobe: mit Blitz überwiegend Blitz-Weiß", gp["n"] > 80 and gp["k"] > 0.5, gp)
    T.check("toter Goblin nicht mehr Blitz-Weiß", w["n"] > 80 and w["k"] < 0.15, w)
    pg.evaluate("() => __z.step(90)")
    T.check("Leiche verlässt die Gegnerliste wie bisher (0,6 s)", pg.evaluate("Z.enemies.indexOf(__e81) < 0"))

    # ---------- 3) lebender Gegner ----------
    pg.evaluate(NEU, 999)
    pg.evaluate("() => { const e = __e81; Z.hitEnemy(e, 5, { src: 'melee', dir: 1, kb: 1, x: e.x - 5, y: e.y + 8 }); }")
    a = pg.evaluate("() => ({ dead: !!__e81.dead, fl: __e81.flash })")
    pg.evaluate("() => __z.step(30)")
    a2 = pg.evaluate("__e81.flash")
    T.check("lebender Gegner: Trefferblitz an und klingt ab", not a["dead"] and a["fl"] > 0 and a2 == 0, [a, a2])

    T.keine_seitenfehler()
    b.close()
T.ende()
