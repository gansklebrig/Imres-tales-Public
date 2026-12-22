"""W113 Schliff (schliff113.js): offene Mängel der Schluss-QA von Fassung 1.1.
1) Touch-Gerät (Handy hochkant/quer, emuliert) gilt von Anfang an als Touch: Touch-Knöpfe sichtbar, Gerät „touch“, Hinweise
   ohne Tastennamen – vor jeder Berührung; Tastendruck stellt zurück (Knöpfe weg, Gerät „keys“). Hybrid-Laptop (feiner Zeiger +
   Touchschirm, per matchMedia-Attrappe) und PC bleiben bei Tastatur. Hochkant liegen Musik-/Ton-Knöpfe nicht auf der Lebensleiste.
2) „Farbsehschwäche“ und „Ganzes Bild umfärben“ (früher Farbenblind-Modus) direkt untereinander unter Lesbarkeit, gekoppelt
   (Rot-Grün ↔ Deut./Prot., Blau-Gelb ↔ Trit., aus = nur Gefahrenzeichen bleibt möglich); alter Farbenblind-Modus bekommt
   beim Laden einmalig die passende Gefahren-Palette dazu, nichts geht verloren.
3) 1920×1080: Waffennamen nach Fund ganz im Bild, nicht gekürzt, Nachbarnamen überlappen nicht.
4) 860×412: Phasen-Namensband mit Abstand unter dem Boss-Porträt; Gebietstitel tritt hinter Kampfzahlen zurück und kommt wieder.
5) Sprachwechsel im Bosskampf: Bossname, Phasenname, Herausforderungstafel und sichtbares Titelband (Phase, Gebiet) sofort englisch.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte, URL

T = Pruefung("schliff113")
MOB = {"is_mobile": True, "has_touch": True, "device_scale_factor": 1}
HYBRID = """(() => { const echt = window.matchMedia.bind(window);
  const fein = { '(pointer: coarse)': false, '(hover: hover)': true, '(any-pointer: fine)': true, '(any-hover: hover)': true, '(hover: none)': false, '(pointer:coarse)': false };
  window.matchMedia = q => (q in fein ? { matches: fein[q], media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : echt(q));
  try { Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 10 }); } catch (_) {} })();"""
TOUCH = "() => ({ dev: Z.input.device, on: !!Z.ui.touchOn, knoepfe: !document.getElementById('touch').hidden, st: Z.schliff113.stand() })"
SCHNITT = "(a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1"


def ins_lager(pg):
    """wie zum_lager, aber ohne Mausklick (ein Klick zählt als Maus-Eingabe und stellt die Touch-Vermutung zurück)"""
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z", timeout=30000)
    pg.evaluate("() => { if (Z.settings) Z.settings.takt104 = false; }")
    pg.wait_for_timeout(600)
    pg.evaluate("() => document.getElementById('t-play').click()")
    warte(pg, "!!Z.level", 10000)
    pg.wait_for_timeout(500)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true")


with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- 1) Touch von Anfang an ----------
    for (w, h, kurz) in [(412, 860, "h"), (860, 412, "q")]:
        pg = T.seite(b, "t" + kurz, w, h, **MOB)
        pg.goto(URL); pg.wait_for_function("window.Z && Z.ui && window.__z && Z.schliff113", timeout=30000)
        t0 = pg.evaluate(TOUCH)
        T.check("%dx%d: Touch-Gerät schon im Titelbild erkannt (vor jeder Berührung)" % (w, h), t0["dev"] == "touch" and t0["on"] and t0["st"]["vermutet"] and not t0["st"]["echt"], t0)
        ins_lager(pg); pg.wait_for_timeout(1500)
        t1 = pg.evaluate(TOUCH)
        T.check("%dx%d: im Lager Touch-Knöpfe sichtbar" % (w, h), t1["knoepfe"] and t1["dev"] == "touch", t1)
        lab = pg.evaluate("() => [Z.input.label('roll'), Z.input.label('jump'), Z.lerntipps ? 1 : 0]")
        T.check("%dx%d: Hinweise ohne Tastennamen (Beschriftung leer)" % (w, h), lab[0] == "" and lab[1] == "", lab)
        if kurz == "h":
            u = pg.evaluate("() => { const t = document.querySelector('#hud .ton-regler'), hp = document.getElementById('hpbar'), m = document.getElementById('t-map'), p = document.getElementById('t-pause');"
                            " if (!t) return { ok: true, fehlt: 1 }; const r = t.getBoundingClientRect(), s = " + SCHNITT + ";"
                            " return { ok: !s(r, hp.getBoundingClientRect()) && !s(r, m.getBoundingClientRect()) && !s(r, p.getBoundingClientRect()) && r.right <= innerWidth, r: [r.left, r.top, r.right, r.bottom] }; }")
            T.check("hochkant: Musik-/Ton-Knöpfe nicht auf Lebensleiste oder Karte/Pause", u["ok"], u)
            pg.keyboard.press("KeyD"); pg.wait_for_timeout(400)
            t2 = pg.evaluate(TOUCH)
            T.check("Tastendruck stellt die Vermutung zurück (Knöpfe weg, Gerät „keys“)", not t2["on"] and not t2["knoepfe"] and t2["dev"] == "keys" and t2["st"]["zurueck"] == "taste", t2)
            lauf_starten(pg)
            T.check("… und bleibt beim Gebietswechsel zurück", pg.evaluate("document.getElementById('touch').hidden && !Z.ui.touchOn"))
        pg.context.close()
    # hochkant auf der untersten Ebene: früher stieß die Kamera an den Kartenrand, Ezekiel und der Wächter kämpften hinter den Touch-Knöpfen
    pg = T.seite(b, "tu", 412, 860, **MOB)
    pg.goto(URL); pg.wait_for_function("window.Z && Z.ui && window.__z && Z.schliff113", timeout=30000)
    ins_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.run.seed = 99; Z.loadArea('verlies'); }"); pg.wait_for_timeout(700)
    pg.evaluate("""() => { Z.ui.modalOpen && Z.ui.close(); const lv = Z.level, P = Z.player, T = Z.TILE; for (const e of Z.enemies) e.x += 9000;
      for (let y = lv.H - 2; y > 0; y--) for (let x = 3; x < lv.W - 3; x++) if (lv.reach[y * lv.W + x] && Z.standable(lv, x, y, 2) && lv.get(x, y + 1) === 1) { P.x = x * T; P.y = (y + 1) * T - P.h - 1; P.vx = P.vy = 0; return; } }""")
    pg.wait_for_timeout(2500)
    u = pg.evaluate("() => { const P = Z.player, c = Z.cam, f = (P.y + P.h - c.y) / c.h * innerHeight, o = [...document.querySelectorAll('#touch .tb')].filter(e => e.offsetParent && !/pause|map/.test(e.id)).map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.top > innerHeight * 0.4).map(r => r.top); return { fuss: Math.round(f), knopf: Math.round(Math.min(...o)), an: !document.getElementById('touch').hidden }; }")
    T.check("hochkant, unterste Ebene: Ezekiel steht über den Touch-Knöpfen", u["an"] and 200 < u["fuss"] < u["knopf"], u)
    pg.context.close()
    for (kurz, ex, init) in [("pc", {}, None), ("hy", {"has_touch": True}, HYBRID)]:
        pg = T.seite(b, kurz, 1280, 800, init=init, **ex)
        pg.goto(URL); pg.wait_for_function("window.Z && Z.ui && window.__z && Z.schliff113", timeout=30000)
        t = pg.evaluate(TOUCH)
        T.check(("PC" if kurz == "pc" else "Hybrid-Laptop (feiner Zeiger + Touchschirm)") + ": bleibt bei Tastatur", t["dev"] == "keys" and not t["on"] and not t["st"]["vermutet"], t)
        pg.context.close()

    # ---------- 2) Farben zusammengelegt und gekoppelt ----------
    pg = T.seite(b, "f", 1280, 800)
    zum_lager(pg)
    pg.evaluate("() => { Z.settings.farbe103 = 0; Z.settings.farbsicht = 'aus'; Z.ui.komfort(); }"); pg.wait_for_timeout(400)
    o = pg.evaluate("() => { const z = [...document.querySelectorAll('#modal .k-zeile')].map(e => e.dataset.k); const i = z.indexOf('farbe103'); return { z: z.slice(i, i + 3), vor: !!document.querySelector('#modal [data-k=farbsicht] + .w31-vorschau'), name: document.querySelector('#modal [data-k=farbsicht] b').textContent }; }")
    T.check("„Ganzes Bild umfärben“ direkt unter „Farbsehschwäche“, Vorschau darunter", o["z"][:2] == ["farbe103", "farbsicht"] and o["vor"] and "Ganzes Bild" in o["name"], o)
    pg.click("#modal [data-k=farbe103] .k-seg[data-arg='1']"); pg.wait_for_timeout(150)
    T.check("Rot-Grün stellt das ganze Bild auf Deuteranopie", pg.evaluate("Z.settings.farbe103 === 1 && Z.settings.farbsicht === 'deut' && document.documentElement.dataset.farbsicht === 'deut' && document.querySelector('#modal [data-k=farbsicht] .k-seg.an').dataset.arg === 'farbsicht|deut'"))
    pg.click("#modal [data-k=farbsicht] .k-seg[data-arg='farbsicht|prot']"); pg.wait_for_timeout(150)
    T.check("Protanopie gewählt: Gefahrenzeichen bleiben Rot-Grün", pg.evaluate("Z.settings.farbsicht === 'prot' && Z.settings.farbe103 === 1"))
    pg.click("#modal [data-k=farbsicht] .k-seg[data-arg='farbsicht|trit']"); pg.wait_for_timeout(150)
    T.check("Tritanopie zieht die Gefahrenzeichen auf Blau-Gelb mit", pg.evaluate("Z.settings.farbe103 === 2 && Z.farbe103.farben().id === 'bg' && document.querySelector('#modal [data-k=farbe103] .k-seg.an').dataset.arg === '2'"))
    pg.click("#modal [data-k=farbsicht] .k-seg[data-arg='farbsicht|aus']"); pg.wait_for_timeout(150)
    T.check("ganzes Bild aus: nur Gefahrenzeichen bleibt möglich", pg.evaluate("Z.settings.farbsicht === 'aus' && Z.settings.farbe103 === 2"))
    pg.click("#modal [data-k=farbe103] .k-seg[data-arg='0']"); pg.wait_for_timeout(150)
    T.check("Farbsehschwäche aus: alles aus", pg.evaluate("Z.settings.farbsicht === 'aus' && Z.settings.farbe103 === 0"))
    # alter Stand: nur Farbenblind-Modus (W31), noch ohne W113-Marke
    # im Speicher UND gespeichert setzen – beim Verlassen der Seite speichert das Spiel die Einstellungen erneut
    pg.evaluate("() => { Z.ui.close(); Z.settings.farbsicht = 'prot'; Z.settings.farbe103 = 0; delete Z.settings.w113farb; Z.saveSettings(); }")
    pg.goto(URL); pg.wait_for_function("window.Z && Z.ui && Z.schliff113", timeout=30000)
    m = pg.evaluate("() => [Z.settings.farbsicht, Z.settings.farbe103, Z.settings.w113farb, Z.schliff113.stand().farbMig]")
    T.check("alter Farbenblind-Modus: bleibt und bekommt die Rot-Grün-Gefahrenpalette dazu", m[0] == "prot" and m[1] == 1 and m[2] == 1 and m[3] == "prot", m)
    pg.evaluate("() => { Z.settings.farbe103 = 0; Z.saveSettings(); }"); pg.goto(URL); pg.wait_for_function("window.Z && Z.schliff113", timeout=30000)
    T.check("nur einmal: später abgewählte Gefahrenpalette bleibt aus", pg.evaluate("Z.settings.farbe103 === 0 && Z.settings.farbsicht === 'prot'"))
    pg.evaluate("() => { Z.settings.farbsicht = 'aus'; Z.saveSettings(); }")
    pg.context.close()

    # ---------- 3) Waffennamen 1920×1080 ----------
    pg = T.seite(b, "n", 1920, 1080)
    zum_lager(pg); lauf_starten(pg); pg.evaluate("__z.god(true)")
    pg.evaluate("() => { const P = Z.player; P.slots.a1 = Z.makeItem('kurzschwert', 0, 0); P.slots.a2 = Z.makeItem('jagdbogen', 0, 0); }")
    warte(pg, "document.querySelectorAll('#hud .slot.neu').length >= 2", 3000); pg.wait_for_timeout(350)
    n = pg.evaluate("() => ['a1', 'a2'].map(k => { const e = document.querySelector('#slot-' + k + ' .n'), r = e.getBoundingClientRect(); return { t: e.textContent, l: r.left, o: r.top, r: r.right, u: r.bottom, ganz: e.scrollWidth <= e.clientWidth + 1, op: +getComputedStyle(e).opacity }; })")
    T.check("Namen ganz im Bild (nicht am unteren Rand)", all(x["u"] <= 1080 - 20 and x["o"] >= 0 and x["l"] >= 0 and x["r"] <= 1920 for x in n), n)
    T.check("Namen nicht gekürzt", all(x["ganz"] and len(x["t"]) > 10 for x in n), n)
    T.check("Nachbarnamen überlappen nicht", not (n[0]["l"] < n[1]["r"] and n[0]["r"] > n[1]["l"] and n[0]["o"] < n[1]["u"] and n[0]["u"] > n[1]["o"]), n)
    pg.context.close()

    # ---------- 4) Boss-Phasenband und Gebietstitel 860×412 ----------
    pg = T.seite(b, "b", 860, 412, **MOB)
    ins_lager(pg); lauf_starten(pg); pg.evaluate("__z.god(true)")
    pg.evaluate("() => __z.area('labor')"); warte(pg, "Z.level && Z.level.id === 'labor'", 9000); pg.wait_for_timeout(1300)
    pg.evaluate("() => { for (let i = 0; i < 4 && Z.ui.modalOpen; i++) { Z.ui.onClose = null; Z.ui.close(); } Z.player.x = 20 * 16; }")
    warte(pg, "!!Z.boss && !(Z.boss.intro > 0)", 15000); pg.wait_for_timeout(1200)
    pg.evaluate("() => { Z.boss.hp = Z.boss.hpMax * 0.45; }")
    warte(pg, "document.getElementById('banner').classList.contains('an') && /Phiole/.test(document.getElementById('banner').textContent)", 4000); pg.wait_for_timeout(900)
    g = pg.evaluate("() => { const p = document.querySelector('#bossbar .boss-portraet').getBoundingClientRect(), bn = document.querySelector('#banner b').getBoundingClientRect(), bb = document.getElementById('bossbar').getBoundingClientRect(); return { p: [p.left, p.top, p.right, p.bottom], b: [bn.left, bn.top, bn.right, bn.bottom], bar: [bb.left, bb.top, bb.right, bb.bottom], t: document.getElementById('banner').textContent.slice(0, 30) }; }")
    T.check("Phasentitel mit Abstand unter dem Porträt", g["b"][1] >= g["p"][3] + 4, g)
    T.check("Boss-Leiste schließt das Porträt ein (für Ausweich-Regeln)", g["bar"][3] >= g["p"][3] and g["bar"][0] <= g["p"][0], g)
    # 5) Sprachwechsel mitten im Bosskampf
    pg.evaluate("() => { Z.settings.lang = 'en'; }"); pg.wait_for_timeout(600)
    s5 = pg.evaluate("() => [document.getElementById('bossname').textContent, document.getElementById('hfzeile').textContent, Z.chState() ? Z.chState().list.map(x => x.h.n[1]) : []]")
    T.check("Sprachwechsel: Bossname und Phase sofort englisch", "Glasstaff" in s5[0] and "Red Vial" in s5[0] and "Phiole" not in s5[0], s5)
    bp = pg.evaluate("() => { const bn = document.getElementById('banner'); return [bn.classList.contains('an'), bn.textContent]; }")
    T.check("Sprachwechsel: sichtbares Phasen-Titelband sofort englisch", not bp[0] or ("Red Vial" in bp[1] and "Phiole" not in bp[1] and "schluckt" not in bp[1]), bp)
    T.check("Sprachwechsel: Herausforderungstafel sofort englisch", all(x in s5[1] for x in s5[2]) and "Herausforderung" not in s5[1], s5)
    pg.evaluate("() => { Z.settings.lang = 'de'; }"); pg.wait_for_timeout(600)
    T.check("zurück auf Deutsch", "Glasstab" in pg.evaluate("document.getElementById('bossname').textContent"))
    # Gebietstitel hinter Kampfzahlen
    pg.evaluate("() => __z.area('glut')"); warte(pg, "Z.level && Z.level.id === 'glut'", 9000); pg.wait_for_timeout(500)
    pg.evaluate("() => { for (let i = 0; i < 4 && Z.ui.modalOpen; i++) { Z.ui.onClose = null; Z.ui.close(); } Z.enemies.length = 0; Z.projs.length = 0; }")  # keine zufälligen Kampfzahlen im Titel
    warte(pg, "document.getElementById('banner').classList.contains('an')", 3000)
    pg.evaluate("() => { Z.settings.lang = 'en'; }"); pg.wait_for_timeout(500)
    bt = pg.evaluate("() => [document.getElementById('banner').textContent, Z.BIOMES.glut.name[1], Z.BIOMES.glut.name[0]]")
    T.check("Sprachwechsel: sichtbares Gebiets-Titelband sofort englisch", bt[1] in bt[0] and bt[2] not in bt[0], bt)
    pg.evaluate("() => { Z.settings.lang = 'de'; }"); pg.wait_for_timeout(400)
    T.check("Gebietstitel ohne Kampfzahlen voll sichtbar", pg.evaluate("!document.getElementById('banner').classList.contains('s113weich')"))
    pg.evaluate("""() => { const bn = document.getElementById('banner').getBoundingClientRect(), cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
      const k = Z.gfx.scale / (cv.width / (parseFloat(cv.style.width) || cv.clientWidth || 1)); const wx = Z.cam.x + ((bn.left + bn.right) / 2 - r.left) / k, wy = Z.cam.y + ((bn.top + bn.bottom) / 2 - r.top) / k;
      Z.fx.text(wx, wy + 8, '42', '#fff', false); Z.fx.text(wx + 20, wy + 14, 'Konter!', '#ff6a4a', true); }""")
    T.check("Kampfzahlen über dem Titel: Titel tritt zurück", warte(pg, "document.getElementById('banner').classList.contains('s113weich')", 1500))
    T.check("… und kommt danach wieder", warte(pg, "!document.getElementById('banner').classList.contains('s113weich')", 3500))
    pg.context.close()

    T.keine_seitenfehler()
    b.close()
T.ende()
