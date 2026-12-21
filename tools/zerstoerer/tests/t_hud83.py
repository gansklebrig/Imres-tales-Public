"""W83 HUD (hud83.js): Spielbildschirm-Oberfläche klarer und ruhiger, nur Optik.
1) Handy quer 740×360 und hochkant 412×860 mit Touch im Bosskampf: Musik-/Ton-Knöpfe liegen nicht auf ▦/⏸,
   Bossleiste überdeckt weder Touch-Knöpfe noch Ton-Knöpfe noch Lebensbalken; alles im Bild.
2) Lebensbalken glüht bei wenig Leben (Klasse + Animation), sonst nicht.
3) Ruhe (kein Gegner wach, volles Leben): Gold/Splitter-Zeile tritt zurück; wacher Gegner holt sie sofort zurück.
4) Zahlen gleich breit (tabular-nums), dunkle Plakette hinter Gold/Splitter.
5) Schalter „Ruhiges HUD“ in den Einstellungen; aus = alle W83-Klassen weg.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("hud83")

RECHTECKE = """() => { const r = s => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null;
    const b = e.getBoundingClientRect(); return b.width > 0 ? [b.left, b.top, b.right, b.bottom] : null; };
  return { ton: r('#hud .ton-regler'), map: r('#t-map'), pause: r('#t-pause'), boss: r('#bossbar'), hp: r('#hpbar'), roll: r('#t-roll'),
           s1: r('#t-s1'), s2: r('#t-s2'), mini: r('#minimap'), W: innerWidth, H: innerHeight }; }"""


def schnitt(a, b):
    return bool(a and b and a[0] < b[2] and a[2] > b[0] and a[1] < b[3] and a[3] > b[1])


def bosskampf(pg):
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('labor'); }")
    warte(pg, "!!Z.level && Z.level.arena === 'labor'", 8000); pg.wait_for_timeout(600)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 10 * 16; }")
    warte(pg, "!!Z.boss", 5000)
    for _ in range(20):
        pg.wait_for_timeout(300)
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }")
        if pg.evaluate("!!(Z.w67 && Z.w67._szene())"):
            pg.keyboard.press("k")
    return warte(pg, "!document.getElementById('bossbar').hidden", 5000)


with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- 1) Touch-Layout im Bosskampf ----------
    for (w, h, kurz) in [(740, 360, "q"), (412, 860, "h")]:
        pg = T.seite(b, kurz, w, h, has_touch=True)
        zum_lager(pg)
        pg.evaluate("() => window.dispatchEvent(new Event('touchstart'))")
        lauf_starten(pg)
        T.check("%d×%d: Bosskampf mit Bossleiste" % (w, h), bosskampf(pg))
        pg.wait_for_timeout(500)
        T.check("%d×%d: W83 aktiv, Touch erkannt" % (w, h), pg.evaluate("document.body.classList.contains('h83') && document.body.classList.contains('h83-touch')"))
        r = pg.evaluate(RECHTECKE)
        T.check("%d×%d: Ton-Knöpfe nicht auf ▦/⏸" % (w, h), r["ton"] and not schnitt(r["ton"], r["map"]) and not schnitt(r["ton"], r["pause"]), r)
        T.check("%d×%d: Bossleiste frei von Touch-, Ton-Knöpfen und Lebensbalken" % (w, h),
                not any(schnitt(r["boss"], r[k]) for k in ("map", "pause", "ton", "hp", "roll", "s1", "s2")), r)
        T.check("%d×%d: Ton-Knöpfe und Minikarte im Bild" % (w, h), r["ton"][0] >= 0 and r["ton"][1] >= 0 and r["mini"][2] <= w and r["mini"][3] <= h, r)
        if kurz == "q":
            # Vergleich: Schalter aus = alte Lage
            pg.evaluate("() => { Z.settings.hud83 = false; Z.hud83.takt(); }"); pg.wait_for_timeout(200)
            r0 = pg.evaluate(RECHTECKE)
            print("  vorher (Schalter aus):", r0["ton"], r0["map"], r0["pause"], "Überlappung:", schnitt(r0["ton"], r0["map"]) or schnitt(r0["ton"], r0["pause"]))
            pg.evaluate("() => { Z.settings.hud83 = true; Z.hud83.takt(); }")

    # ---------- 2)–5) Lebensbalken, Ruhe, Zahlen, Schalter ----------
    pg = T.seite(b, "d", 1280, 800)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.enemies.length = 0; Z.player.hp = Z.player.hpMax; }")
    pg.wait_for_timeout(400)
    T.check("volles Leben: kein Glühen", not pg.evaluate("document.getElementById('hpbar').classList.contains('h83-gefahr')"))
    T.check("Ruhe: Gold/Splitter-Zeile tritt zurück", warte(pg, "document.getElementById('hud').classList.contains('h83-ruhe') && +getComputedStyle(document.querySelector('#hud .res')).opacity < 0.8", 6000),
            pg.evaluate("Z.hud83.stand()"))
    T.check("Lebensbalken bleibt in Ruhe voll sichtbar", pg.evaluate("+getComputedStyle(document.querySelector('#hud .hl')).opacity === 1 && +getComputedStyle(document.getElementById('hpbar')).opacity === 1"))
    pg.evaluate("() => { const P = Z.player; const e = Z.spawnEnemy('goblin', P.x + 120, P.y + P.h - 20, {}); e.aware = true; e.spawnT = 0; }")
    # W96: 1500 statt 600 ms – der HUD-Takt läuft alle 150 ms per setInterval; unter Last (lange Bilder) kam er gelegentlich erst
    #      nach > 600 ms dran. „Sofort“ heißt weiterhin: weit vor den 2,5 s, nach denen die Ruhe überhaupt erst einsetzt.
    T.check("wacher Gegner: Ruhe sofort vorbei", warte(pg, "!document.getElementById('hud').classList.contains('h83-ruhe')", 1500),
            pg.evaluate("() => ({ st: Z.hud83.stand(), wach: Z.enemies.filter(e => !e.dead && e.aware).length })"))
    pg.evaluate("() => { Z.enemies.length = 0; Z.player.hp = Math.round(Z.player.hpMax * 0.2); }")
    T.check("wenig Leben: Lebensbalken glüht (Puls)", warte(pg, "document.getElementById('hpbar').classList.contains('h83-gefahr') && getComputedStyle(document.getElementById('hpbar')).animationName === 'h83puls'", 1500))
    T.check("wenig Leben: keine Ruhe", not pg.evaluate("document.getElementById('hud').classList.contains('h83-ruhe')"))
    st = pg.evaluate("() => { const g = getComputedStyle(document.getElementById('gold')), r = getComputedStyle(document.querySelector('#hud .res'));"
                     " return { num: g.fontVariantNumeric, bg: r.backgroundColor, area: getComputedStyle(document.getElementById('area')).fontVariantNumeric }; }")
    T.check("Zahlen gleich breit, dunkle Plakette hinter Gold/Splitter", "tabular-nums" in st["num"] and "tabular-nums" in st["area"] and st["bg"].startswith("rgba(14, 8, 10"), st)
    pg.evaluate("() => { Z.player.hp = Z.player.hpMax; }")
    T.check("Leben wieder voll: Glühen aus", warte(pg, "!document.getElementById('hpbar').classList.contains('h83-gefahr')", 1000))
    # Schalter
    pg.evaluate("() => { Z.ui.settings(); }"); pg.wait_for_timeout(300)
    T.check("Einstellungen: Schalter „Ruhiges HUD“ (an)", pg.evaluate("(() => { const c = document.querySelector('#modal [data-h83]'); return !!c && c.checked; })()"))
    pg.evaluate("() => { const c = document.querySelector('#modal [data-h83]'); c.checked = false; c.onchange(); Z.ui.close(); Z.player.hp = 5; }")
    pg.wait_for_timeout(400)
    T.check("Schalter aus: keine W83-Klassen, kein Glühen", pg.evaluate("!document.body.classList.contains('h83') && !document.getElementById('hpbar').classList.contains('h83-gefahr') && !document.getElementById('hud').classList.contains('h83-ruhe') && Z.settings.hud83 === false"))
    pg.evaluate("() => { Z.settings.hud83 = true; Z.saveSettings && Z.saveSettings(); Z.player.hp = Z.player.hpMax; }")

    T.keine_seitenfehler()
    b.close()
T.ende()
