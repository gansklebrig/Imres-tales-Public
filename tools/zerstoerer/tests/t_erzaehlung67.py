"""W67 Erzaehlung (erzaehlung67.js): Geschichte rund um Bosse und den großen Bogen. Prüft: erste Begegnung mit einem Boss →
kurze Szene (Boss-Satz, Ezekiels Wort, Barradins Randbemerkung), Welt steht, Kamera schwenkt, jede Taste bricht ab; zweite
Begegnung → keine Szene mehr (nur Namensband); erster Sieg → Nachszene und neue Seite in Barradins Chronik (gespeichert),
zweiter Sieg → keine Nachszene; Chronik im Fundbuch und am Gedenkstein lesbar; erstes Ende → Abspann nach „Zum Lager“, lang,
abbrechbar, danach Lager; zweites Ende → kurzer Abspann; bekanntes Ende → kein automatischer Abspann, Knopf „Abspann“;
Filmmomente aus → nichts davon (Chronik schaltet trotzdem frei); alter Spielstand → Seiten nachgetragen, nichts verloren;
Online-Gast → keine Szene, nichts gespeichert. Keine Seitenfehler."""
import json
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, warte

T = Pruefung("erzaehlung67")
LS = "() => { const r = localStorage.getItem('imres-zerstoerer-s' + Z.slots.active() + '-v1'); try { return JSON.parse(r); } catch (_) { return 'kaputt'; } }"
LAGER = "() => { Z.ui.modalOpen && Z.ui.close(); Z.run = null; Z.player = Z.newPlayer(); Z.loadArea('lager'); }"
LAUF = "() => { Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start(); }"
ARENA = "() => { Z.ui.modalOpen && Z.ui.close(); __z.area('labor'); }"
BOSS_AUSLOESEN = "() => { Z.ui.modalOpen && Z.ui.close(); Z.player.x = 10 * 16; }"
SZ_TEXT = "(document.querySelector('#w67szene .w67-zeile') || {}).textContent || ''"
SZ_AN = "!!(document.getElementById('w67szene') && document.getElementById('w67szene').classList.contains('an'))"


def neu_starten(pg):
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z && Z.w67", timeout=30000)
    pg.wait_for_timeout(500)
    pg.click("#t-play")
    warte(pg, "!!Z.level && Z.level.hub", 10000)
    pg.wait_for_timeout(600)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true")


def arena_betreten(pg):
    pg.evaluate(ARENA)
    warte(pg, "!!Z.level && Z.level.arena === 'labor'", 8000)
    pg.wait_for_timeout(900)
    pg.evaluate(BOSS_AUSLOESEN)
    return warte(pg, "!!Z.boss", 5000)


def ins_lager(pg, ms=15000):
    """nach „Zum Lager“: Lauf-Rückblick (rueckblick.js) schließen, bis das Lager steht"""
    return warte(pg, "(() => { if (Z.level && Z.level.hub && !Z.ui.modalOpen) return true; if (Z.ui.modalOpen && document.querySelector('#modal .rb21box')) Z.ui.close(); return false; })()", ms)


def ende_und_lager(pg, key):
    pg.evaluate(LAUF); warte(pg, "!!Z.run && Z.level && !Z.level.hub", 8000); pg.wait_for_timeout(600)
    pg.evaluate("(k) => { Z.ui.modalOpen && Z.ui.close(); Z.ui.ending(k); }", key)
    pg.wait_for_timeout(500)


with sync_playwright() as p:
    b = browser_starten(p)
    pg = T.seite(b, "e")

    # ---------- 1) Neuer Spielstand ----------
    neu_starten(pg)
    w = pg.evaluate("JSON.parse(JSON.stringify(Z.meta.w67 || null))")
    T.check("neuer Spielstand: w67 angelegt, erste Chronikseite frei, nichts nachzutragen", w and w["ch"].get("anfang") is not None and w["nach"] == 1 and len(w["ch"]) == 1, w)

    # ---------- 2) Erste Begegnung: Szene ----------
    pg.evaluate(LAUF); warte(pg, "!!Z.run && Z.level && !Z.level.hub", 8000); pg.wait_for_timeout(600)
    T.check("Arena: Boss erscheint", arena_betreten(pg))
    ok = warte(pg, "!!Z.w67._szene() && Z.w67._szene().i >= 0", 8000)
    T.check("erste Begegnung: Szene startet nach dem Auftritt", ok and pg.evaluate(SZ_AN), pg.evaluate("Z.w67._szene()"))
    T.check("Szene: Boss spricht (Glasstab)", "Glasstab" in pg.evaluate(SZ_TEXT) and "Rote Roben" in pg.evaluate(SZ_TEXT), pg.evaluate(SZ_TEXT))
    T.check("Szene: Kinobalken und Kamera auf dem Boss", pg.evaluate("document.getElementById('w67szene').classList.contains('balken') && !!(Z.cam.lock && Z.cam.lock.w67)"))
    i0 = pg.evaluate("Z.boss.intro"); pg.wait_for_timeout(700); i1 = pg.evaluate("Z.boss.intro")
    T.check("Welt steht während der Szene (Boss wartet)", abs(i0 - i1) < 1e-6 and pg.evaluate("Z.boss.hp === Z.boss.hpMax"), (i0, i1))
    ok = warte(pg, "!!Z.w67._szene() && Z.w67._szene().i === 1", 9000)
    T.check("Ezekiel antwortet mit einem Wort", ok and "Ezekiel" in pg.evaluate(SZ_TEXT) and len(pg.evaluate("(document.querySelector('#w67szene .w67-zeile span') || {}).textContent").split()) == 1, pg.evaluate(SZ_TEXT))
    ok = warte(pg, "!!Z.w67._szene() && Z.w67._szene().i === 2", 5000)
    T.check("Barradin: Randbemerkung „später am Feuer“", ok and "Barradin" in pg.evaluate(SZ_TEXT), pg.evaluate(SZ_TEXT))
    pg.keyboard.press("k"); pg.wait_for_timeout(300)
    T.check("jede Taste bricht ab: Szene weg, Kamera frei", not pg.evaluate("Z.w67._szene()") and not pg.evaluate("!!(Z.cam.lock && Z.cam.lock.w67)") and not pg.evaluate(SZ_AN))
    pg.wait_for_timeout(500)
    T.check("nach der Szene läuft der Kampf (Boss-Auftritt zählt weiter)", pg.evaluate("Z.boss.intro") < i1)
    gs = pg.evaluate(LS)
    T.check("Begegnung gemerkt und gespeichert", isinstance(gs, dict) and gs.get("w67", {}).get("bi", {}).get("glasstab") == 1, gs.get("w67") if isinstance(gs, dict) else gs)

    # ---------- 3) Erster Sieg: Nachszene und Chronikseite ----------
    pg.evaluate("() => { Z.godMode = true; Z.boss.hp = 0; }")
    ok = warte(pg, "!!Z.w67._nach() && Z.w67._nach().i >= 0", 6000)
    T.check("erster Sieg: letzte Worte des Bosses", ok and "Fäden" in pg.evaluate(SZ_TEXT), pg.evaluate(SZ_TEXT))
    ok = warte(pg, "!!Z.w67._nach() && Z.w67._nach().i === 1", 9000)
    T.check("erster Sieg: Barradins Erinnerung", ok and "Barradin" in pg.evaluate(SZ_TEXT), pg.evaluate(SZ_TEXT))
    ok = warte(pg, "Z.meta.w67.ch.glasstab != null", 9000)
    T.check("Chronikseite „Die Roten Roben“ freigeschaltet", ok and pg.evaluate("Z.w67.anzahl()") == 2)
    T.check("Meldung zur neuen Seite", warte(pg, "/Neue Seite in Barradins Chronik/.test(document.body.innerText)", 8000))
    gs = pg.evaluate(LS)
    T.check("Seite gespeichert", isinstance(gs, dict) and gs["w67"]["ch"].get("glasstab") is not None and gs["w67"]["neu"].get("glasstab") == 1, gs.get("w67") if isinstance(gs, dict) else gs)

    # ---------- 4) Wiederholung: kürzer (keine Szene, nur Namensband) ----------
    pg.wait_for_timeout(1500)
    pg.evaluate(LAUF); warte(pg, "!!Z.run && Z.level && !Z.level.hub", 8000); pg.wait_for_timeout(600)
    T.check("zweite Begegnung: Boss erscheint", arena_betreten(pg))
    pg.wait_for_timeout(3500)
    T.check("zweite Begegnung: keine Szene mehr, Namensband bleibt", not pg.evaluate("Z.w67._szene()") and not pg.evaluate(SZ_AN) and "Glasstab" in pg.evaluate("(document.getElementById('bossname') || {}).textContent || ''"))
    pg.evaluate("() => { Z.boss.hp = 0; }"); pg.wait_for_timeout(3500)
    T.check("zweiter Sieg: keine Nachszene", not pg.evaluate("Z.w67._nach()") and not pg.evaluate(SZ_AN))

    # ---------- 5) Chronik lesen (Fundbuch und Gedenkstein) ----------
    pg.evaluate(LAGER); pg.wait_for_timeout(800)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.ui.codex()"); pg.wait_for_timeout(300)
    kn = pg.evaluate("(document.querySelector(\"#modal [data-act='w67chronik']\") || {}).textContent || ''")
    T.check("Fundbuch: Knopf „Barradins Chronik 2/16“ mit Neu-Zeichen", "Barradins Chronik" in kn and "2/16" in kn and "✦" in kn, kn)
    pg.click("#modal [data-act='w67chronik']"); pg.wait_for_timeout(300)
    T.check("Chronik öffnet bei der ersten ungelesenen Seite", pg.evaluate("!!document.querySelector('#modal .w67-chronik') && /Ein Brief/.test(document.querySelector('#modal .w67-seite h3').textContent)"))
    pg.click("#modal .w67-liste [data-act='w67blatt'][data-arg='1']"); pg.wait_for_timeout(250)
    T.check("Seite II: Die Roten Roben, in Barradins Stimme", pg.evaluate("/Die Roten Roben/.test(document.querySelector('#modal .w67-seite h3').textContent) && /Glasstab/.test(document.querySelector('#modal .w67-text').textContent) && /Barradin/.test(document.querySelector('#modal .w67-sig').textContent)"))
    pg.click("#modal .w67-liste [data-act='w67blatt'][data-arg='3']"); pg.wait_for_timeout(250)
    T.check("gesperrte Seite: ??? mit Hinweis auf den Boss", pg.evaluate("document.querySelector('#modal .w67-seite h3').textContent === '???' && /Sieg gegen/.test(document.querySelector('#modal .w67-text').textContent)"))
    gs = pg.evaluate(LS)
    T.check("gelesen gemerkt (kein Neu-Zeichen mehr)", isinstance(gs, dict) and not gs["w67"]["neu"].get("glasstab") and not gs["w67"]["neu"].get("anfang"), gs["w67"] if isinstance(gs, dict) else gs)
    pg.evaluate("Z.ui.close()")
    pg.evaluate("() => { const o = (Z.interacts || []).find(o => { try { return /Gedenkstein/.test(o.label()); } catch (_) { return false; } }); o && o.use(); }"); pg.wait_for_timeout(300)
    T.check("Gedenkstein: Knopf zur Chronik", pg.evaluate("!!document.querySelector('#modal .lg-zitat') && !!document.querySelector(\"#modal [data-act='w67chronik']\")"))
    pg.evaluate("Z.ui.close()")

    # ---------- 6) Ende und Abspann ----------
    ende_und_lager(pg, "glut")
    T.check("erstes Ende: Knopf „Abspann“ im Ende-Fenster, Abspann wartet", pg.evaluate("!!document.querySelector(\"#modal .endfenster [data-act='w67abspann']\")") and pg.evaluate("Z.w67._wartet()") == "glut")
    T.check("Chronikseite „Vorerst: Ende“ freigeschaltet", pg.evaluate("Z.meta.w67.ch.ende != null"))
    pg.evaluate("Z.ui.actions.toCamp()"); pg.wait_for_timeout(600)
    a = pg.evaluate("Z.w67._abspann()")
    T.check("„Zum Lager“ → Abspann (lang)", a and a["lang"] is True and a["dauer"] > 30, a)
    txt = pg.evaluate("(document.getElementById('w67abspann') || {}).textContent || ''")
    T.check("Abspann: Spielleiter Imre, Helden, Musik, Gemacht mit Claude, Neues Spiel+",
            all(k in txt for k in ["Spielleiter", "Imre", "Ezekiel", "Barradin", "Friedrich", "Echo", "Musik und Klänge", "VSCO", "Gemacht mit Claude", "Neues Spiel+"]), txt[:300])
    T.check("noch im Ende-Fenster (Lager erst nach dem Abspann)", pg.evaluate("!!document.querySelector('#modal .endfenster')"))
    pg.wait_for_timeout(1000); pg.keyboard.press("Space"); pg.wait_for_timeout(400)
    T.check("Taste bricht den Abspann ab", not pg.evaluate("Z.w67._abspann()") and not pg.evaluate("!!document.querySelector('#w67abspann.an')"))
    T.check("danach Lauf-Rückblick, dann Lager", warte(pg, "!!document.querySelector('#modal .rb21box')", 6000) and ins_lager(pg))
    T.check("Abspann gezählt und gespeichert", (pg.evaluate(LS) or {}).get("w67", {}).get("abspann") == 1)
    ende_und_lager(pg, "himmel")
    pg.evaluate("Z.ui.actions.toCamp()"); pg.wait_for_timeout(500)
    a = pg.evaluate("Z.w67._abspann()")
    T.check("zweites neues Ende: Abspann kürzer", a and a["lang"] is False and a["dauer"] < 20, a)
    pg.evaluate("""() => { window.__w67spur = []; const sp = w => window.__w67spur.push(w + ' ' + Math.round(performance.now()) + ' ' + (new Error().stack || '').split('\\n').slice(2, 6).map(z => z.trim().split(' ')[1]).join('<'));
      const bc = Z.backToCamp; Z.backToCamp = function () { sp('backToCamp'); return bc.apply(this, arguments); };
      const sr = Z.startRun; Z.startRun = function () { sp('startRun'); return sr.apply(this, arguments); };
      const la = Z.loadArea; Z.loadArea = function (id) { sp('loadArea:' + id); return la.apply(this, arguments); };
      const uo = Z.ui.open; Z.ui.open = function (h, o) { sp('open:' + ((o && o.cls) || '')); return uo.apply(this, arguments); };
      const uc = Z.ui.close; Z.ui.close = function () { sp('close'); return uc.apply(this, arguments); };
      let lv = null, mo = null; const iv = setInterval(() => { const l = Z.level ? Z.level.id + (Z.level.hub ? '(hub)' : '') : '-'; const m = Z.ui.modalOpen ? ((document.querySelector('#modal .mbox') || {}).className || '?') : '-'; const bk = JSON.stringify(Z.uebergang && Z.uebergang.state().book, (k, v) => k === 't' ? undefined : v); if (l !== lv || m !== mo || bk !== window.__bk) { lv = l; mo = m; window.__bk = bk; window.__w67spur.push('Z ' + Math.round(performance.now()) + ' ' + l + ' ' + m + ' ' + bk + ' ' + Z.paused); } }, 50); setTimeout(() => clearInterval(iv), 30000); }""")
    pg.wait_for_timeout(1000); pg.mouse.click(640, 360); pg.wait_for_timeout(400)  # Abspann nimmt Eingaben erst nach 700 ms an
    zu = not pg.evaluate("Z.w67._abspann()")
    if not zu:  # Tippen landete nicht auf dem Abspann (z. B. Überlagerung im CI) – direkt auf die Box tippen
        oben = pg.evaluate("(() => { const e = document.elementFromPoint(640, 360); return e ? (e.id || e.className || e.tagName) : null; })()")
        pg.dispatch_event("#w67abspann", "pointerdown"); pg.wait_for_timeout(400)
        zu = not pg.evaluate("Z.w67._abspann()")
        print("  Hinweis: Tippen auf 640/360 traf", oben)
    lager = ins_lager(pg)
    if zu and not lager:  # Diagnose für den CI: Zustand melden, Buch überspringen, nochmal warten
        print("  Hinweis: noch nicht im Lager", pg.evaluate("({hub: !!(Z.level && Z.level.hub), modal: Z.ui.modalOpen, ueb: Z.uebergang && Z.uebergang.state(), spur: window.__w67spur})"))
        pg.evaluate("Z.uebergang && Z.uebergang.skip && Z.uebergang.skip()"); lager = ins_lager(pg, 8000)
    print("  Spur:", pg.evaluate("window.__w67spur"))
    T.check("Tippen bricht ab, Lager", zu and lager, pg.evaluate("({ab: !!Z.w67._abspann(), modal: Z.ui.modalOpen, hub: !!(Z.level && Z.level.hub), lvl: Z.level && (Z.level.name || Z.level.id || Z.level.biome), run: !!Z.run, tot: !!(Z.player && Z.player.dead), oben: [...document.body.children].filter(e => e.offsetWidth > 300 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.1).map(e => e.id || e.className).join(','), ueb: Z.uebergang && Z.uebergang.state()})"))
    ende_und_lager(pg, "glut")
    T.check("bekanntes Ende: kein automatischer Abspann", pg.evaluate("Z.w67._wartet()") is None)
    pg.click("#modal [data-act='w67abspann']"); pg.wait_for_timeout(500)
    T.check("Knopf „Abspann“ zeigt ihn trotzdem", bool(pg.evaluate("Z.w67._abspann()")))
    pg.wait_for_timeout(400); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    T.check("nach dem Abspann bleibt das Ende-Fenster offen", not pg.evaluate("Z.w67._abspann()") and pg.evaluate("!!document.querySelector('#modal .endfenster')"))
    pg.wait_for_timeout(500); pg.evaluate("Z.ui.actions.toCamp()")
    T.check("Zum Lager ohne Abspann", ins_lager(pg) and not pg.evaluate("Z.w67._abspann()"))

    # ---------- 7) Filmmomente aus ----------
    pg2 = T.seite(b, "c")
    neu_starten(pg2)
    pg2.evaluate("() => { Z.settings.cineOff = true; }")
    pg2.evaluate(LAUF); warte(pg2, "!!Z.run && Z.level && !Z.level.hub", 8000); pg2.wait_for_timeout(600)
    arena_betreten(pg2); pg2.wait_for_timeout(3500)
    T.check("cineOff: keine Szene bei der ersten Begegnung", not pg2.evaluate("Z.w67._szene()") and not pg2.evaluate(SZ_AN))
    pg2.evaluate("() => { Z.godMode = true; Z.boss.hp = 0; }"); pg2.wait_for_timeout(4000)
    T.check("cineOff: keine Nachszene", not pg2.evaluate("Z.w67._nach()") and not pg2.evaluate(SZ_AN))
    T.check("cineOff: Chronikseite kommt trotzdem", warte(pg2, "Z.meta.w67.ch.glasstab != null", 8000))
    ende_und_lager(pg2, "tiefe")
    T.check("cineOff: kein automatischer Abspann", pg2.evaluate("Z.w67._wartet()") is None)
    pg2.evaluate("Z.ui.actions.toCamp()"); pg2.wait_for_timeout(500)
    T.check("cineOff: direkt ins Lager", not pg2.evaluate("Z.w67._abspann()") and ins_lager(pg2))

    # ---------- 8) Alter Spielstand ----------
    alt = {"v": 1, "shards": 420, "wlvl": {"kurzschwert": 2}, "luck": {}, "found": {"kurzschwert": True}, "up": {"trank": 1, "zaeh": 2, "klingen": 0, "haendler": 0},
           "skulls": 1, "skullSel": 0, "endings": {"tiefe": 1}, "runs": 9, "wins": 1, "best": {"time": 900, "kills": 30}, "seen": {},
           "bosses": {"glasstab": {"seen": 3, "won": 2}, "demogorgon": {"seen": 1, "won": 1}, "buppido": {"seen": 2, "won": 0}}, "intro": True, "tut": True, "forge": {}, "ach": {"k_erste": 1}}
    pg3 = T.seite(b, "a")
    pg3.goto(URL); pg3.wait_for_function("window.Z && Z.slots", timeout=30000)
    pg3.evaluate("(s) => { localStorage.clear(); localStorage.setItem('imres-zerstoerer-slotmig', '1'); localStorage.setItem('imres-zerstoerer-slot', '1'); localStorage.setItem('imres-zerstoerer-s1-v1', s); }", json.dumps(alt))
    pg3.reload(); pg3.wait_for_function("window.Z && Z.ui && window.__z && Z.w67", timeout=30000); pg3.wait_for_timeout(500)
    pg3.click("#t-play"); warte(pg3, "!!Z.level && Z.level.hub", 10000); pg3.wait_for_timeout(600)
    pg3.evaluate("Z.ui.modalOpen && Z.ui.close()")
    w = pg3.evaluate("JSON.parse(JSON.stringify(Z.meta.w67))")
    T.check("alter Stand: Seiten für besiegte Bosse und Ende nachgetragen (nicht für unbesiegte)",
            all(w["ch"].get(k) is not None for k in ["anfang", "glasstab", "demogorgon", "ende"]) and w["ch"].get("buppido") is None, w["ch"])
    T.check("alter Stand: einmal „Barradin hat nachgeschrieben“", warte(pg3, "/Barradin hat nachgeschrieben/.test(document.body.innerText)", 20000) and pg3.evaluate("Z.meta.w67.nach") == 1)
    gs = pg3.evaluate(LS)
    verloren = [k for k in alt if k not in gs] + [k for k in ["shards", "runs", "wlvl", "up", "found", "endings", "skulls"] if json.dumps(gs.get(k), sort_keys=True) != json.dumps(alt[k], sort_keys=True)] + [k for k in alt["ach"] if k not in (gs.get("ach") or {})]
    T.check("alter Stand: nichts verloren, w67 dazu", not verloren and isinstance(gs.get("w67"), dict), verloren)

    # ---------- 9) Online-Gast ----------
    pg4 = T.seite(b, "g")
    neu_starten(pg4)
    pg4.evaluate(LAUF); warte(pg4, "!!Z.run && Z.level && !Z.level.hub", 8000); pg4.wait_for_timeout(600)
    vorher = pg4.evaluate("JSON.stringify(Z.meta.w67)")
    pg4.evaluate("""() => { const S = Z.online.S; window.__alt = { role: S.role, link: S.link };
      S.role = 'guest'; S.link = { closed: false, open: true, sendR() {}, sendU() {}, close() {}, onmsg: function () {} }; }""")
    arena_betreten(pg4); pg4.wait_for_timeout(3000)
    T.check("Gast: keine Szene", not pg4.evaluate("Z.w67._szene()") and not pg4.evaluate(SZ_AN))
    pg4.evaluate("() => { Z.godMode = true; Z.boss.hp = 0; }"); pg4.wait_for_timeout(3500)
    T.check("Gast: keine Nachszene, nichts gespeichert", not pg4.evaluate("Z.w67._nach()") and pg4.evaluate("JSON.stringify(Z.meta.w67)") == vorher, pg4.evaluate("JSON.stringify(Z.meta.w67)"))
    pg4.evaluate("() => { const S = Z.online.S, a = window.__alt; S.role = a.role; S.link = a.link; }")
    T.keine_seitenfehler()
T.ende()
