"""W70 QA-Bugjagd: Regressionstests für die gefundenen Fehler.
1) Spielbericht: ein besiegter Boss bleibt bis zum Gebietswechsel in Z.boss – das darf keinen neuen „Bosskampf“ je Takt
   anlegen (vorher über 100 KB je Lauf, der Bericht schrumpfte auf wenige Läufe); alte aufgeblähte Einträge werden beim
   Schreiben zusammengefasst, echte Kämpfe bleiben.
2) Barradins Chronik-Karte im Lager liegt unter Fenstern (Pause/Erfolge), nicht darüber.
3) Abgeschnittener Spielstand (beginnt mit „{“, ist aber kein gültiges JSON) wird vor dem Überschreiben als „-kaputt“ gesichert,
   auch beim Wechsel auf einen solchen Spielstand.
4) Koop am selben Gerät: der Benutzen-Hinweis von Spieler 2 (z. B. „Gedenkstein“ im Lager) wandert nicht ins nächste Gebiet mit.
Keine Seitenfehler."""
import json
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, zum_lager, browser_starten, warte

T = Pruefung("qa70")
BOSS_TOT = """() => { for (let i = 0; i < 60 && Z.boss && !Z.bossDefeated; i++) { Z.boss.hp = 0; __z.step(2); Z.input.endFrame(); } return !!Z.bossDefeated; }"""
with sync_playwright() as p:
    b = browser_starten(p)

    # ---------- 1) Spielbericht ----------
    pg = T.seite(b, "b")
    zum_lager(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start(); }")
    warte(pg, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 8000)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('labor'); }")
    warte(pg, "!!Z.level && Z.level.arena === 'labor'", 8000); pg.wait_for_timeout(600)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 10 * 16; }")
    T.check("Boss erscheint", warte(pg, "!!Z.boss", 5000))
    pg.wait_for_timeout(300); pg.keyboard.press("KeyX"); pg.wait_for_timeout(300)
    T.check("Boss besiegt", pg.evaluate(BOSS_TOT))
    pg.evaluate("() => { for (let i = 0; i < 400; i++) { __z.step(1); Z.input.endFrame(); } }")
    w = pg.evaluate("() => { const w = Z.bericht.aktuell(); return { n: w.bosse.length, b: w.bosse.slice(0, 3), boss: !!Z.boss, def: !!Z.bossDefeated }; }")
    T.check("nach dem Sieg genau ein Bosskampf im Bericht (Boss bleibt in Z.boss)", w["n"] == 1 and w["b"][0]["ergebnis"] == "sieg" and w["boss"], w)
    # alter, aufgeblähter Bericht wird beim nächsten Schreiben zusammengefasst
    alt = {"nr": 1, "datum": "2026-11-01T10:00:00.000Z", "ende": "tod", "erreicht": "labor",
           "bosse": [{"id": "glasstab", "gebiet": "labor", "dauer": 41.2, "ergebnis": "sieg", "restLeben": 0}] +
                    [{"id": "glasstab", "gebiet": "labor", "dauer": 0, "ergebnis": "sieg", "restLeben": 0}] * 300 +
                    [{"id": "venomfang", "gebiet": "sturm", "dauer": 12.5, "ergebnis": "tod", "restLeben": 0.4}]}
    pg.evaluate("(a) => localStorage.setItem(Z.bericht.SCHLUESSEL(), JSON.stringify([a]))", alt)
    pg.evaluate("() => { __z.god(false); Z.player.iframe = 0; Z.hurtPlayer(99999, {force: true}); }")
    warte(pg, "Z.bericht.laeufe().length >= 2", 6000)
    l = pg.evaluate("() => Z.bericht.laeufe().map(x => ({ nr: x.nr, n: (x.bosse || []).length, b: x.bosse }))")
    T.check("alter Eintrag: Schein-Siege entfernt, echter Sieg und Niederlage bleiben",
            len(l) >= 2 and l[0]["n"] == 2 and l[0]["b"][0]["dauer"] == 41.2 and l[0]["b"][1]["id"] == "venomfang", [(x["nr"], x["n"]) for x in l])
    T.check("neuer Eintrag: ein Bosskampf", len(l) >= 2 and l[-1]["n"] == 1, [(x["nr"], x["n"]) for x in l])
    T.check("Bericht bleibt klein", pg.evaluate("localStorage.getItem(Z.bericht.SCHLUESSEL()).length") < 8000, pg.evaluate("localStorage.getItem(Z.bericht.SCHLUESSEL()).length"))

    # ---------- 2) Chronik-Karte unter Fenstern ----------
    pg2 = T.seite(b, "k", 412, 860)
    zum_lager(pg2)
    da = warte(pg2, "!!(document.getElementById('w65karte') && document.getElementById('w65karte').classList.contains('an'))", 12000)
    T.check("Chronik-Karte erscheint im neuen Lager", da)
    pg2.evaluate("() => { Z.ui.close(); Z.ui.pause(); }"); pg2.wait_for_timeout(200)
    z = pg2.evaluate("""() => { const k = document.getElementById('w65karte'), m = document.getElementById('modal'), r = k.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { karte: +getComputedStyle(k).zIndex, modal: +getComputedStyle(m).zIndex, oben: el ? (m.contains(el) ? 'modal' : el.id || el.className) : null }; }""")
    T.check("Pausenmenü liegt über der Chronik-Karte", z["karte"] < z["modal"] and z["oben"] == "modal", z)

    # ---------- 3) abgeschnittener Spielstand ----------
    pg3 = T.seite(b, "s")
    pg3.goto(URL); pg3.wait_for_function("window.Z && Z.slots", timeout=30000)
    kaputt = '{"v":1,"shards":4242,"runs":31,"found":{"kurzschwert":true},"wlvl":{"kurzsch'
    pg3.evaluate("(s) => { localStorage.clear(); localStorage.setItem('imres-zerstoerer-slotmig', '1'); localStorage.setItem('imres-zerstoerer-slot', '1'); localStorage.setItem('imres-zerstoerer-s1-v1', s); localStorage.setItem('imres-zerstoerer-s2-v1', s); }", kaputt)
    pg3.reload(); pg3.wait_for_function("window.Z && Z.ui && window.__z", timeout=30000); pg3.wait_for_timeout(400)
    pg3.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); }"); pg3.wait_for_timeout(300)  # W107: Meldung „Spielstand repariert“ zuerst schließen
    pg3.click("#t-play"); warte(pg3, "!!Z.level", 10000); pg3.wait_for_timeout(600)
    pg3.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.saveMeta(); }")
    T.check("abgeschnittener Stand als -kaputt gesichert (Start)", pg3.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt')") == kaputt)
    T.check("Spiel läuft trotzdem (frischer Stand gültig)", isinstance(pg3.evaluate("JSON.parse(localStorage.getItem('imres-zerstoerer-s1-v1'))"), dict))
    pg3.evaluate("() => { Z.slots.use(2); Z.saveMeta(); }")
    T.check("abgeschnittener Stand als -kaputt gesichert (Wechsel)", pg3.evaluate("localStorage.getItem('imres-zerstoerer-s2-v1-kaputt')") == kaputt)
    pg3.evaluate("() => Z.slots.use(1)")

    # ---------- 4) Koop: Hinweis von Spieler 2 bleibt nicht hängen ----------
    pg4 = T.seite(b, "p")
    zum_lager(pg4)
    pg4.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); Z.koop.join('G', { kind: 'keys' }); Z.koop68.reset(); Z.meta.e64 = Z.meta.e64 || {}; Z.meta.e64.p2 = { start: 1, angriff: 1, rolle: 1, faeh: 1 }; }")
    pg4.evaluate("""() => { const o = Z.interacts.find(x => x.label && /Gedenkstein|Memorial/.test(x.label())); const q = Z.koop.p2;
        q.x = o.x - q.w / 2; q.y = o.y - q.h; q.vx = q.vy = 0; }""")
    vor = warte(pg4, "/Gedenkstein/.test(Z.koop68.text())", 4000)
    T.check("Spieler 2 am Gedenkstein: Benutzen-Hinweis", vor, pg4.evaluate("Z.koop68.text()"))
    nach = pg4.evaluate("() => { Z.meta.tut = true; __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); for (let i = 0; i < 3; i++) { __z.step(1); Z.input.endFrame(); } return [Z.level.id, Z.koop68.text()]; }")
    T.check("nach dem Gebietswechsel kein Lager-Hinweis mehr", nach[0] == "torhof" and "Gedenkstein" not in nach[1], nach)

    T.keine_seitenfehler()
    b.close()
T.ende()
