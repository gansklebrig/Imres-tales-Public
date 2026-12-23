"""W64 Einstieg (einstieg64.js): Führung im Lauf für Neulinge. Prüft: neuer Spielstand zeigt an der ersten Waffe am Boden
den Hinweis „Aufheben“ mit der Taste aus der Belegung (Tastatur), Schimmer-Ziel ist der Gegenstand, das kleine „[E] Nehmen“
weicht; nach dem Aufheben ist der Hinweis weg (und bleibt weg); Controller zeigt den Knopfnamen (runder Knopf), Touch den
Hand-Knopf und lässt #t-use glimmen; Einstellung aus = keine Hinweise; alter Stand (> 2 Läufe) = keine Hinweise und kein
Todes-Absatz; nie zwei Hinweise; im Bosskampf keine; Einstellungszeile im Komfort-Menü schaltet; erster Tod erklärt, was
bleibt (einmal); Hinweise DE + EN. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

STAND = "() => Object.assign(Z.einstieg64.stand(), { txt: Z.einstieg64.text(), n: document.querySelectorAll('#e64').length, " \
        "kap: (document.querySelector('#e64.an .e64k') || {}).className || '', kapTxt: ((document.querySelector('#e64.an .e64k') || {}).textContent || '').trim(), " \
        "prompt: getComputedStyle(document.getElementById('prompt')).visibility })"

# Held an die nächste Waffe am Boden stellen, Gegner fort (sonst gehen Angriff/Ausweichen vor)
AN_WAFFE = """() => { Z.enemies.length = 0; const P = Z.player;
  const it = Z.makeItem('kampfstab', 0, 1); it.cursed = 0; delete it.curseN;
  const p = Z.spawnPickup('item', P.x + P.w / 2, P.y + P.h, { it, vx: 0, vy: 0, float: true });
  P.vx = 0; P.vy = 0; window.__e64p = p; __z.step(2); return p.it.id; }"""
# feste, nicht verfluchte Waffe direkt unter dem Helden (die zufällige erste Waffe kann verflucht sein → eigenes Fenster)

T = Pruefung("einstieg64")
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "e")
    zum_lager(pg)
    T.check("Modul geladen, neuer Stand aktiv", pg.evaluate("!!Z.einstieg64 && Z.einstieg64.aktiv() && Z.meta.runs === 0"))
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.einstieg64.reset(); }")
    fl = pg.evaluate("() => { let n = 0, c = 0; for (let i = 0; i < 300; i++) { const it = Z.rollItem({}); if (it) { n++; if (it.cursed) c++; } } "
                     "const t = Z.rollItem({ cursedChest: true }); return [n, c, !!(t && t.cursed)]; }")
    T.check("Neuling, erster Lauf: kein verfluchter Bodenfund (verfluchte Truhe bleibt verflucht)", fl[0] > 250 and fl[1] == 0 and fl[2], fl)
    # verfluchter Fund in der Nähe: kein Hinweis dorthin
    pg.evaluate("""() => { Z.enemies.length = 0; for (const q of Z.pickups.slice()) if (q.kind === 'item' && !q.rack) Z.pickups.splice(Z.pickups.indexOf(q), 1);
      const P = Z.player, it = Z.curseItem(Z.makeItem('kampfstab', 0, 1), 1); Z.spawnPickup('item', P.x + P.w / 2 + 30, P.y + P.h, { it, vx: 0, vy: 0, float: true }); __z.step(2); }""")
    pg.wait_for_timeout(300)
    T.check("verfluchter Fund: kein „Aufheben“-Hinweis dorthin", pg.evaluate("Z.einstieg64.jetzt()") != "aufheben", pg.evaluate(STAND))
    pg.evaluate("() => { for (const q of Z.pickups.slice()) if (q.kind === 'item' && q.it && q.it.cursed) Z.pickups.splice(Z.pickups.indexOf(q), 1); }")
    wid = pg.evaluate(AN_WAFFE)
    for _ in range(6):  # unter Last braucht das Ausblenden der kleinen Zeile mehr als 0,5 s
        pg.wait_for_timeout(500)
        v = pg.evaluate(STAND)
        if v["cur"] == "aufheben" and v["prompt"] == "hidden":
            break
    T.check("Hinweis „Aufheben“ an der ersten Waffe am Boden", v["cur"] == "aufheben" and v["sichtbar"] and "Aufheben" in v["txt"], (wid, v))
    T.check("Tastatur: Taste aus der Belegung (E) als gemalte Taste", v["kapTxt"] == pg.evaluate("Z.input.label('use')") == "E" and "e64k-keys" in v["kap"], v)
    T.check("Schimmer zielt auf den Gegenstand", pg.evaluate("Z.einstieg64.jetzt() === 'aufheben'") and v["n"] == 1, v)
    T.check("kleines „[E] Nehmen“ weicht dem großen Hinweis", v["prompt"] == "hidden", v["prompt"])
    # Gamepad
    pg.evaluate("Z.input.device = 'pad'")
    pg.wait_for_timeout(300)
    g = pg.evaluate(STAND)
    T.check("Controller: runder Knopf mit Knopfname", "e64k-pad" in g["kap"] and g["kapTxt"] == pg.evaluate("Z.input.label('use')") and g["kapTxt"] not in ("", "E"), g)
    # Touch
    pg.evaluate("Z.ui.touchOn = true; Z.input.device = 'touch'")
    pg.wait_for_timeout(300)
    t = pg.evaluate(STAND)
    T.check("Touch: Hand-Knopf im Hinweis, #t-use glimmt", "e64k-touch" in t["kap"] and "✋" in t["kapTxt"] and t["leuchtet"] == "t-use"
            and pg.evaluate("document.getElementById('t-use').classList.contains('e64leucht')"), t)
    pg.evaluate("Z.ui.touchOn = false; Z.input.device = 'keys'")
    # Englisch
    pg.evaluate("Z.settings.lang = 'en'")
    pg.wait_for_timeout(300)
    en = pg.evaluate(STAND)
    T.check("Englisch: „Pick up“", "Pick up" in en["txt"], en["txt"])
    pg.evaluate("Z.settings.lang = 'de'")
    pg.wait_for_timeout(200)
    # Online-Koop: ganz aus (Gastgeber wie Gast)
    on = pg.evaluate("() => { const S = Z.online.S, r0 = S.role; S.role = 'host'; const a = Z.einstieg64.aktiv(); S.role = r0; return [a, Z.einstieg64.aktiv()]; }")
    T.check("Online-Koop: Einstiegshilfen aus, danach wieder an", on == [False, True], on)
    # Einstellung aus
    pg.evaluate("Z.settings.einstieg64 = false")
    pg.wait_for_timeout(400)
    a = pg.evaluate(STAND)
    T.check("Einstellung aus: kein Hinweis, kein Glimmen", not a["sichtbar"] and a["cur"] is None and not pg.evaluate("document.querySelector('.e64leucht')"), a)
    pg.evaluate("Z.settings.einstieg64 = true")
    pg.wait_for_timeout(400)
    T.check("Einstellung wieder an: Hinweis zurück", pg.evaluate(STAND)["sichtbar"])
    # Aufheben mit der Taste aus dem Hinweis
    pg.keyboard.press("KeyE")
    pg.wait_for_timeout(400)
    if pg.evaluate("!!Z.ui.choiceActive"):
        pg.keyboard.press("KeyJ")
        pg.wait_for_timeout(300)
    pg.evaluate("() => { for (let i = 0; i < 4; i++) __z.step(1); }")
    pg.wait_for_timeout(400)
    n = pg.evaluate(STAND)
    T.check("nach dem Aufheben: erledigt, Hinweis „Aufheben“ weg", n["d"].get("aufheben") == 1 and n["cur"] != "aufheben" and "Aufheben" not in n["txt"],
            (n, pg.evaluate("Z.pickups.indexOf(window.__e64p)")))
    T.check("danach folgt „Angreifen“ (einmal, ein Hinweis zur Zeit)", n["cur"] == "angriff" and n["n"] == 1, n)
    pg.evaluate(AN_WAFFE)
    pg.wait_for_timeout(400)
    T.check("an einer zweiten Waffe kein „Aufheben“ mehr", pg.evaluate("Z.einstieg64.jetzt()") != "aufheben", pg.evaluate(STAND))
    # Angriff ausführen → erledigt
    pg.keyboard.press("KeyJ")
    pg.wait_for_timeout(300)
    T.check("Angriff ausgeführt: erledigt", pg.evaluate("Z.einstieg64.erledigt('angriff')"))
    # Trank-Hinweis bei < 50 % Leben, nicht im Bosskampf
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.enemies.length = 0; const P = Z.player; P.hp = Math.floor(P.hpMax * 0.3); P.potions = Math.max(1, P.potions); __z.step(2); }")
    pg.wait_for_timeout(400)
    tr = pg.evaluate(STAND)
    T.check("Leben < 50 % und Trank da: Trank-Hinweis mit Taste", tr["cur"] == "trank" and tr["kapTxt"] == pg.evaluate("Z.input.label('potion')"), tr)
    pg.evaluate("() => { Z.boss = { hp: 1, hpMax: 1, def: { n: ['x', 'x'] } }; Z.bossDefeated = false; __z.step(2); }")
    pg.wait_for_timeout(300)
    T.check("im Bosskampf: kein Hinweis", not pg.evaluate(STAND)["sichtbar"])
    pg.evaluate("() => { Z.boss = null; __z.step(2); }")
    # Komfort-Menü
    pg.evaluate("Z.ui.komfort && Z.ui.komfort()")
    pg.wait_for_timeout(300)
    zeile = pg.evaluate("!!document.querySelector('#modal [data-k=einstieg64]')")
    T.check("Komfort-Menü: Zeile „Einstiegshilfen“", zeile)
    if zeile:
        pg.click("#modal [data-k=einstieg64] [data-arg=false]")
        T.check("Menü schaltet aus (und speichert)", pg.evaluate("Z.settings.einstieg64 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst')).einstieg64 === false"))
        pg.click("#modal [data-k=einstieg64] [data-arg=true]")
        T.check("Menü schaltet an", pg.evaluate("Z.settings.einstieg64 === true"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.wait_for_timeout(200)
    # erster Tod: Absatz „was bleibt“, genau einmal
    pg.evaluate("() => { __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, { force: true }); }")
    da = warte(pg, "!!document.querySelector('#modal .todfenster') || !!document.querySelector('#modal [data-act=toCamp]')", 8000)
    pg.wait_for_timeout(300)
    tod = pg.evaluate("(document.querySelector('#modal .e64-tod') || {}).textContent || ''")
    T.check("erster Tod: Erklärung was verloren geht und was bleibt", da and "Seelensplitter" in tod and "Fundbuch" in tod and "Gold" in tod, tod[:120])
    T.check("Todes-Erklärung abgehakt", pg.evaluate("Z.einstieg64.erledigt('tod')"))

    # Alter Spielstand: keine Hinweise
    pg2 = T.seite(b, "alt")
    zum_lager(pg2)
    pg2.evaluate("() => { Z.meta.runs = 7; Z.meta.e64 = { d: {} }; }")
    lauf_starten(pg2)
    pg2.evaluate("() => { __z.god(true); }")
    pg2.evaluate(AN_WAFFE)
    pg2.wait_for_timeout(500)
    al = pg2.evaluate(STAND)
    T.check("alter Stand (> 2 Läufe): nicht aktiv, kein Hinweis", not al["aktiv"] and not al["sichtbar"] and al["cur"] is None, al)
    pg2.evaluate("() => { __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, { force: true }); }")
    warte(pg2, "!!Z.ui.modalOpen", 8000)
    pg2.wait_for_timeout(300)
    T.check("alter Stand: kein Todes-Absatz", not pg2.evaluate("!!document.querySelector('#modal .e64-tod')"))
    T.keine_seitenfehler()
    b.close()
T.ende()
