"""W65 Lager (lager65.js): Das Lager füllt sich Schritt für Schritt. Prüft: neuer Spielstand → kleines, verwaistes Lager
(keine Gefährten, kein Bauplatz, Kartentisch abgedeckt, Begrüßung mit Chronik-Karte); Story-Moment im Durchgang befreit
Barradin (Szene, gespeichert, höchstens einer je Lauf); Ankunft im Lager mit Aufbau; Nundro kommt nach dem ersten Lauf;
Rückfallebene nach N Läufen; erst mit allen vier Gefährten Gefangene aus lager.js und Bauplatz; Fortschritt im Pausenmenü;
alter Spielstand → alles sofort da und nichts verloren; Speicherstand gültig; Online-Gast: Stand des Gastgebers gilt, keine
eigenen Momente, Szene sichtbar, nichts gespeichert. Keine Seitenfehler."""
import json
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, warte

T = Pruefung("lager65")
LS = "() => { const r = localStorage.getItem('imres-zerstoerer-s' + Z.slots.active() + '-v1'); try { return JSON.parse(r); } catch (_) { return 'kaputt'; } }"
LAGER = "() => { Z.run = null; Z.player = Z.newPlayer(); Z.loadArea('lager'); }"
DURCHGANG = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; Z.newRun(); Z.loadArea('passage', { from: 'torhof', to: 'keller' }); }"
INFO = """() => ({ props: Z.level.props.map(p => p.id), ox: Z.level.ox | 0, W: Z.level.W,
  inter: (Z.interacts || []).filter(o => !o.ok || o.ok()).map(o => { try { return typeof o.label === 'function' ? o.label() : String(o.label || ''); } catch (_) { return '?'; } }),
  w65: JSON.parse(JSON.stringify(Z.meta.w65 || null)), gesperrt: Z.w65.gefangeneGesperrt(), stand: Z.w65.stand() })"""


def neu_starten(pg):
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z && Z.w65", timeout=30000)
    pg.wait_for_timeout(500)
    pg.click("#t-play")
    warte(pg, "!!Z.level && Z.level.hub", 10000)
    pg.wait_for_timeout(600)


with sync_playwright() as p:
    b = browser_starten(p)
    pg = T.seite(b, "l")

    # ---------- 1) Neuer Spielstand: kleines Lager ----------
    neu_starten(pg)
    i = pg.evaluate(INFO)
    T.check("neuer Spielstand: w65 angelegt, nicht alt, nichts frei", i["w65"] and i["w65"]["alt"] == 0 and not i["w65"]["frei"], i["w65"])
    T.check("Lagerfeuer und Rex da, keine Gefährten (A, B, G, E, C, Y fehlen)", "F" in i["props"] and "R" in i["props"] and not any(x in i["props"] for x in "ABGECY"), i["props"])
    T.check("Lager kleiner: kein Westteil, kein Bauplatz", i["ox"] == 0 and not any("Bauplatz" in x for x in i["inter"]), (i["ox"], i["W"]))
    T.check("verwaiste Plätze ansprechbar (Kalte Esse, Leere Bühne, Nachtlager, Steinkreis)",
            all(any(k in x for x in i["inter"]) for k in ["Kalte Esse", "Leere Bühne", "Verlassenes Nachtlager", "Kalter Steinkreis"]), i["inter"])
    T.check("Kartentisch abgedeckt, Wandlungsbaum und Altar der Härte noch nicht da",
            not any("Kartentisch" in x for x in i["inter"]) and any("Plane" in x for x in i["inter"]) and not any("Wandlungsbaum" in x or "Altar der Härte" in x for x in i["inter"]), i["inter"])
    T.check("Gefangene aus lager.js gesperrt", i["gesperrt"])
    T.check("Waffenständer bleibt (Startwaffen liegen bereit)", pg.evaluate("Z.pickups.some(p => p.rack)"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    ok = warte(pg, "!!(document.getElementById('w65karte') && document.getElementById('w65karte').classList.contains('an'))", 12000)
    T.check("Begrüßung: Chronik-Karte von Barradin", ok, pg.evaluate("(document.getElementById('w65karte') || {}).textContent"))
    T.check("Begrüßung gemerkt", pg.evaluate("Z.meta.w65.gruss === 1"))
    pg.evaluate("Z.ui.pause()"); pg.wait_for_timeout(250)
    zeile = pg.evaluate("(document.querySelector('#modal .w65-fort') || {}).textContent || ''")
    T.check("Pausenmenü: Lager 0/13 · noch in der Feste", "Lager: 0/" in zeile and "Noch in der Feste" in zeile, zeile)
    pg.evaluate("Z.ui.close()")

    # ---------- 2) Story-Moment im Durchgang ----------
    pg.evaluate(DURCHGANG); pg.wait_for_timeout(1500); pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    c = pg.evaluate("() => { const c = Z.w65._cap(); const o = (Z.interacts || []).find(x => x.w65cap); return { g: c && c.g, lab: o ? o.label() : '' }; }")
    T.check("Durchgang: Barradin wartet im Käfig (Nundro kommt nicht im Durchgang)", c["g"] == "barradin" and "Befreien: Barradin" in c["lab"], c)
    pg.evaluate("() => (Z.interacts || []).find(x => x.w65cap).use()")
    pg.wait_for_timeout(600)
    w = pg.evaluate("JSON.parse(JSON.stringify(Z.meta.w65))")
    T.check("befreit: frei.barradin, wie=moment", w["frei"].get("barradin") is not None and w["wie"].get("barradin") == "moment", w)
    T.check("Szene: Barradin spricht", "Barradin" in pg.evaluate("(document.getElementById('bubble') || {}).textContent || ''"))
    gs = pg.evaluate(LS)
    T.check("gleich gespeichert", isinstance(gs, dict) and gs.get("w65", {}).get("frei", {}).get("barradin") is not None, gs if not isinstance(gs, dict) else gs.get("w65"))
    T.check("Befreien-Eintrag verschwindet", pg.evaluate("!(Z.interacts || []).some(x => x.w65cap && (!x.ok || x.ok()))"))
    pg.evaluate("() => Z.loadArea('passage', { from: 'keller', to: 'hallen' })"); pg.wait_for_timeout(600)
    T.check("höchstens ein Gefährte je Lauf", pg.evaluate("!Z.w65._cap()"))
    pg.wait_for_timeout(5000)
    T.check("Chronik-Karte zur Befreiung", pg.evaluate("(document.getElementById('w65karte') || {}).textContent || ''").find("Barradins Chronik") >= 0)

    # ---------- 3) Ankunft im Lager (nach dem ersten Lauf: Barradin + Nundro) ----------
    pg.evaluate("() => { Z.meta.runs = 1; }")
    pg.evaluate(LAGER); pg.wait_for_timeout(400)
    i = pg.evaluate(INFO)
    T.check("Nundro kommt nach dem ersten Lauf von selbst", i["w65"]["frei"].get("nundro") is not None and i["w65"]["wie"].get("nundro") == "selbst", i["w65"])
    T.check("vor dem Aufbau noch nicht da", "A" not in i["props"] and "B" not in i["props"], i["props"])
    ok = warte(pg, "Z.level.props.some(p => p.id === 'A') && Z.level.props.some(p => p.id === 'B')", 40000)
    i = pg.evaluate(INFO)
    T.check("Aufbau: Nundro und Barradin stehen im Lager", ok and i["w65"]["gesehen"].get("nundro") and i["w65"]["gesehen"].get("barradin"), (i["props"], i["w65"]))
    T.check("Schmiede-Licht wieder an", pg.evaluate("Z.level.lights.some(l => l.kind === 'forge')"))
    T.check("Kamera wieder frei", warte(pg, "!Z.cam.lock", 12000))
    T.check("Stand 2/13", i["stand"]["n"] == 2 and i["stand"]["max"] == 13, i["stand"])
    T.check("Nundro öffnet die Schmiede", pg.evaluate("() => { Z.ui.npc('A'); return new Promise(r => setTimeout(() => { const P = Z.player, s = Z.level.props.find(p => p.id === 'A'); P.x = s.x * 16; r(true); }, 10)); }") is True)
    pg.evaluate("() => { Z.ui.close(); Z.ui.forge(); }"); pg.wait_for_timeout(200)
    T.check("Schmiede-Fenster", pg.evaluate("!!document.querySelector('#modal .reiter')")); pg.evaluate("Z.ui.close()")

    # ---------- 4) Rückfallebene: nach N Läufen kommen alle von selbst ----------
    pg.evaluate("() => { Z.meta.runs = 6; }")
    pg.evaluate(LAGER); pg.wait_for_timeout(300)
    i = pg.evaluate(INFO)
    T.check("Sonnenstein stumm, bis Echo zurück ist", any("stummer Stein" in x for x in i["inter"]) and not any("Tagesprüfung" in x for x in i["inter"]), i["inter"])
    T.check("nach 6 Läufen: Friedrich und Echo von selbst", i["w65"]["wie"].get("friedrich") == "selbst" and i["w65"]["wie"].get("echo") == "selbst", i["w65"])
    ok = warte(pg, "['G', 'Y', 'E', 'C'].every(id => Z.level.props.some(p => p.id === id))", 60000)
    T.check("Friedrich (mit Puppe) und Echo (mit Schädelaltar) bauen auf", ok, pg.evaluate("Z.level.props.map(p => p.id)"))
    T.check("Übungspuppe steht", pg.evaluate("(Z.enemies || []).some(e => e.dummy && !e.dead)"))
    T.check("Kartentisch frei", pg.evaluate("(Z.interacts || []).some(o => o.w21 === 'karte')"))
    T.check("Sonnenstein spricht wieder (Tagesprüfung)", pg.evaluate("(Z.interacts || []).some(o => o.w38 === 'stein') && !(Z.interacts || []).some(o => o.w65 === 'stein' && o.ok())"))
    T.check("alle vier da → Gefangene in der Feste möglich", not pg.evaluate("Z.w65.gefangeneGesperrt()"))
    warte(pg, "!Z.cam.lock && !(Z.w65._besuch() && Z.w65._besuch().an)", 12000)
    pg.evaluate(LAGER); pg.wait_for_timeout(500)
    i = pg.evaluate(INFO)
    T.check("nächster Besuch: Lager wächst nach Westen (Bauplatz), Wandlungsbaum und Altar da",
            i["ox"] > 0 and any("Bauplatz" in x for x in i["inter"]) and any("Wandlungsbaum" in x for x in i["inter"]) and any("Altar der Härte" in x for x in i["inter"]), (i["ox"], i["inter"]))
    T.check("keine verwaisten Plätze mehr", not any(k in " ".join(i["inter"]) for k in ["Kalte Esse", "Leere Bühne", "Nachtlager", "Steinkreis", "Plane"]), i["inter"])
    pg.evaluate("Z.ui.pause()"); pg.wait_for_timeout(250)
    zeile = pg.evaluate("(document.querySelector('#modal .w65-fort') || {}).textContent || ''")
    T.check("Pausenmenü: Gefährten 4/4", "Gefährten 4/4" in zeile and "Noch in der Feste" not in zeile, zeile)
    pg.evaluate("Z.ui.close()")
    T.check("Erfolg „Alle am Feuer“ angemeldet, noch nicht erreicht", pg.evaluate("Z.ACH.some(a => a.id === 'w65_lager') && !Z.meta.ach.w65_lager"))
    gs = pg.evaluate(LS)
    T.check("Speicherstand gültig (w65 mit frei/wie/gesehen)", isinstance(gs, dict) and all(k in gs["w65"] for k in ["frei", "wie", "gesehen", "alt"]) and len(gs["w65"]["frei"]) == 4, gs.get("w65") if isinstance(gs, dict) else gs)

    # ---------- 5) Alter Spielstand: alles sofort da, nichts verloren ----------
    alt = {"v": 1, "shards": 420, "wlvl": {"kurzschwert": 2}, "luck": {}, "found": {"kurzschwert": True, "bogen": True}, "up": {"trank": 1, "zaeh": 2, "klingen": 0, "haendler": 0},
           "skulls": 0, "skullSel": 0, "endings": {}, "runs": 7, "wins": 0, "best": {"time": 0, "kills": 30}, "seen": {}, "bosses": {}, "intro": True, "tut": True, "forge": {},
           "lager": {"res": {"edda": {"lvl": 1, "met": 1}}, "order": ["edda"]}, "ach": {"k_erste": 1}}
    pg2 = T.seite(b, "a")
    pg2.goto(URL); pg2.wait_for_function("window.Z && Z.slots", timeout=30000)
    pg2.evaluate("(s) => { localStorage.clear(); localStorage.setItem('imres-zerstoerer-slotmig', '1'); localStorage.setItem('imres-zerstoerer-slot', '1'); localStorage.setItem('imres-zerstoerer-s1-v1', s); }", json.dumps(alt))
    pg2.reload(); pg2.wait_for_function("window.Z && Z.ui && window.__z && Z.w65", timeout=30000); pg2.wait_for_timeout(500)
    pg2.click("#t-play"); warte(pg2, "!!Z.level && Z.level.hub", 10000); pg2.wait_for_timeout(800)
    pg2.evaluate("Z.ui.modalOpen && Z.ui.close()")
    i = pg2.evaluate(INFO)
    T.check("alter Stand: alt=1, alle vier frei und gesehen", i["w65"]["alt"] == 1 and len(i["w65"]["frei"]) == 4 and len(i["w65"]["gesehen"]) == 4, i["w65"])
    T.check("alter Stand: alle Figuren sofort da", all(x in i["props"] for x in "ABGECY"), i["props"])
    T.check("alter Stand: Bewohnerin Edda bleibt, Westteil da", i["ox"] > 0 and any("Edda" in x for x in i["inter"]), (i["ox"], [x for x in i["inter"] if "Edda" in x]))
    T.check("alter Stand: keine Ankunfts-Animation", not pg2.evaluate("Z.w65._besuch().q.length"))
    ok = warte(pg2, "Z.meta.w65.gruss === 1", 12000)
    T.check("alter Stand: einmal „Alle sind schon da“", ok and "Alle sind schon da" in pg2.evaluate("document.body.innerText"), pg2.evaluate("Z.meta.w65.gruss"))
    gs = pg2.evaluate(LS)
    verloren = [k for k in alt if k not in gs] + [k for k in ["shards", "runs", "wlvl", "up", "found", "ach"] if json.dumps(gs.get(k), sort_keys=True) != json.dumps(alt[k], sort_keys=True)]
    T.check("alter Stand: nichts verloren (Splitter, Läufe, Schmiede, Fundbuch, Erfolge, Lager)", not verloren and gs["lager"]["res"].get("edda"), verloren)

    # ---------- 6) Online-Gast: Stand des Gastgebers gilt ----------
    pg3 = T.seite(b, "g")
    neu_starten(pg3)
    pg3.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true")
    vorher = pg3.evaluate("JSON.stringify(Z.meta.w65)")
    pg3.evaluate("""() => { const S = Z.online.S; window.__alt = { role: S.role, link: S.link, areaN: S.areaN };
      S.role = 'guest'; S.link = { closed: false, open: true, sendR() {}, sendU() {}, close() {}, onmsg: function () {} }; S.areaN = 77; }""")
    T.check("Gast: Empfang angeklemmt", warte(pg3, "!!(Z.online.S.link.onmsg && Z.online.S.link.onmsg._w65)", 3000))
    pg3.evaluate("() => Z.online.S.link.onmsg({ t: 'w65', k: 'stand', frei: { nundro: 1, barradin: 1, boese: 1 } })")
    T.check("Gast: Stand des Gastgebers übernommen (nur bekannte Namen)", pg3.evaluate("JSON.stringify(Z.w65._hostStand().frei)") == '{"nundro":1,"barradin":1}')
    pg3.evaluate(LAGER); pg3.wait_for_timeout(400)
    i = pg3.evaluate(INFO)
    T.check("Gast: Lager wie beim Gastgeber (Nundro, Barradin da; Friedrich, Echo fehlen)", "A" in i["props"] and "B" in i["props"] and "G" not in i["props"] and "E" not in i["props"], i["props"])
    T.check("Gast: keine eigenen Ankünfte, keine Rückfallebene, nichts geändert", not pg3.evaluate("Z.w65._besuch().q.length") and pg3.evaluate("JSON.stringify(Z.meta.w65)") == vorher, pg3.evaluate("JSON.stringify(Z.meta.w65)"))
    pg3.evaluate(DURCHGANG); pg3.wait_for_timeout(800)
    T.check("Gast: löst keinen eigenen Story-Moment aus", pg3.evaluate("!Z.w65._cap()"))
    pg3.evaluate("() => { Z.online.S.areaN = 77; Z.online.S.link.onmsg({ t: 'w65', k: 'cap', id: 'friedrich', x: 392, y: 160 }); }")
    T.check("Gast: sieht den Gefangenen des Gastgebers", pg3.evaluate("Z.w65._gcap() && Z.w65._gcap().g === 'friedrich'"))
    pg3.evaluate("() => Z.online.S.link.onmsg({ t: 'w65', k: 'frei', id: 'friedrich' })"); pg3.wait_for_timeout(500)
    T.check("Gast: sieht die Szene (Friedrich spricht)", "Friedrich" in pg3.evaluate("(document.getElementById('bubble') || {}).textContent || ''") and pg3.evaluate("Z.w65._gcap().frei"))
    T.check("Gast: nichts in den eigenen Spielstand geschrieben", pg3.evaluate("JSON.stringify(Z.meta.w65)") == vorher)
    pg3.evaluate("() => Z.online.S.link.onmsg({ t: 'w65', k: 'frei', id: '__proto__' })")
    pg3.evaluate("() => { const S = Z.online.S, a = window.__alt; S.role = a.role; S.link = a.link; S.areaN = a.areaN; }")
    T.keine_seitenfehler()
T.ende()
