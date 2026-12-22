"""W112 Regressions-Bugjagd nach den Modulen der Nacht (ebenen99 … spielstand107, W106/W108/W110).
1) Koop-Rückblick (koop.js addSummary): die Koop-Zeile wurde 60 ms nach dem Tod in das dann offene Fenster geschrieben –
   wurde das Todesfenster in dieser Zeit ersetzt, landete „Koop · … Schaden“ in Einstellungen/Ausrüstung bzw. es gab den
   Seitenfehler „Failed to execute 'insertBefore'“ (Pausemenü: .knoepfe liegt tiefer). Jetzt nur noch ins Todesfenster.
   Normaler Tod: Koop-Zeile steht weiter im Todesfenster.
2) Fenster mitten im Sprung (Pause, Lexikon, „Spielstand repariert“, Einstellungen, Ausrüstung) geschlossen mit Esc, Enter,
   Controller A/B/Start, Touch-Pause und Touch-Sprung: solange offen steht alles (Lage, Spielzeit, Gegner); beim Schließen
   geht kein Sprung/Angriff/Rolle durch (schließende Taste noch gehalten), gleiche Landestelle und Sprunghöhe wie ohne Fenster,
   nie im Fels, nicht pausiert ohne Fenster, Ezekiel läuft danach.
3) Sehr schnelles Pause↔Spiel (Esc, Start, Touch-Pause, Sprung dazwischen): Pause und Fenster stimmen in jedem Bild überein,
   in der Pause keine Bewegung, am Ende frei. Fenster über Fenster (eigener Stapel mit onClose, Pause → Einstellungen →
   Komfort → Esc-Kette): alle onClose laufen, nichts öffnet sich nachträglich, Bewegung danach. Gemischte Eingaben
   (Tastatur + Controller + Touch, Gerätewechsel mitten im Sprung): nichts klebt.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("regress112")
GZ = open(os.path.join(HIER, "gezielt98.js"), encoding="utf-8").read()
HJ = open(os.path.join(HIER, "regress112.js"), encoding="utf-8").read()
RAF = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__rq = []; window.__manual = false;
  window.requestAnimationFrame = function (cb) { if (window.__manual) { window.__rq.push(cb); return 1; } return raf(cb); };
  window.__pump = function (now) { const q = window.__rq; window.__rq = []; for (const f of q) f(now); }; })();"""
PAD = """(() => { const B = []; for (let i = 0; i < 17; i++) B.push({ pressed: false, value: 0, touched: false });
  const g = { id: 'Test Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
  window.__pad = g; window.__padOn = false;
  navigator.getGamepads = () => (window.__padOn ? [g, null, null, null] : [null, null, null, null]); })();"""
TOD = """(f) => new Promise(res => { Z.godMode = false; const k = Z.koop, P = Z.player; k.hurt(99999, { force: true, kb: 0 }); P.iframe = 0; P.hp = 1; Z.hurtPlayer(99999, { force: true, unblockable: true });
  const t0 = performance.now(); const iv = setInterval(() => { if (document.querySelector('#modal .todfenster') || performance.now() - t0 > 4000) { clearInterval(iv); const da = !!document.querySelector('#modal .todfenster');
    if (f) { Z.ui.close(); if (f === 'pause') Z.ui.pause(); else if (f === 'settings') Z.ui.settings(); else if (f === 'gear') Z.ui.gear(); }
    setTimeout(() => { const box = document.querySelector('#modal .mbox'); res({ da, cls: box && box.className, rb: !!(box && box.querySelector('.koop-rb')) }); }, 300); } }, 5); })"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    # ---------- 1) Koop-Rückblick nur im Todesfenster ----------
    for f in (None, "pause", "settings", "gear"):
        lauf_starten(pg)
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.area('torhof'); Z.ui.modalOpen && Z.ui.close(); if (!Z.koop.p2) Z.koop.join('G', { kind: 'net' }); }")
        pg.wait_for_timeout(900)
        r = pg.evaluate(TOD, f)
        if f is None:
            T.check("Koop-Tod: Koop-Zeile steht im Todesfenster", r["da"] and "todfenster" in (r["cls"] or "") and r["rb"], r)
        else:
            T.check("Koop-Tod, Todesfenster binnen 60 ms durch %s ersetzt: keine Koop-Zeile dort" % f, r["da"] and not r["rb"], r)
        pg.evaluate("() => { for (let i = 0; i < 4 && Z.ui.modalOpen; i++) Z.ui.close(); if (Z.koop.p2) Z.koop.leave(); Z.godMode = true; }")
        pg.wait_for_timeout(400)
    T.keine_seitenfehler("Koop-Tod mit Fensterwechsel: kein Seitenfehler (insertBefore)")
    b.close()

    # ---------- 2) + 3) Fenster, Pause, Eingaben in der von Hand getakteten Bildschleife ----------
    b = browser_starten(pw)
    pg = T.seite(b, "b", 1280, 800, init=RAF)
    pg.add_init_script(PAD)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('torhof'); }"); pg.wait_for_timeout(400)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.paused = true; window.__manual = true"); pg.wait_for_timeout(200)
    pg.evaluate(GZ); pg.evaluate(HJ)
    basis = {}
    for g in ("keys", "pad", "touch"):
        pg.evaluate("(g) => __n112.sprungFenster({ geraet: g })", g)
        basis[g] = pg.evaluate("(g) => __n112.sprungFenster({ geraet: g })", g)
    FAELLE = [("pause", "esc", "keys"), ("pause", "enter", "keys"), ("pause", "space", "keys"), ("pause", "padA", "pad"), ("pause", "padB", "pad"),
              ("pause", "padStart", "pad"), ("pause", "touchPause", "touch"), ("pause", "touchJump", "touch"), ("pause", "touchA1", "touch"),
              ("lexikon", "padB", "pad"), ("lexikon", "padA", "pad"), ("lexikon", "enter", "keys"), ("repariert", "padA", "pad"), ("repariert", "space", "keys"),
              ("einstellungen", "esc", "keys"), ("ausruestung", "padA", "pad"), ("ausruestung", "touchJump", "touch")]
    for fenster, zu, g in FAELLE:
        for boden in (False, True):
            m = pg.evaluate("(o) => __n112.sprungFenster(o)", {"fenster": fenster, "zu": zu, "geraet": g, "boden": boden, "tAuf": 0.3 if boden else 0.22})
            bb = basis[g]
            steht = m["offenAuf"] and m["offenBewegt"] < 0.01 and m["offenZeit"] == 0 and abs(m.get("offenGegner", 0)) < 0.01
            durch = bool(m["nachAct"] or m["nachRoll"] or m["nachSprung"])
            bahn = boden or (m["land"] is not None and bb["land"] is not None and abs(m["land"] - bb["land"]) <= 3 and abs(m["h"] - bb["h"]) <= 1.5)
            T.check("%s %s, geschlossen mit %s: steht still, nichts geht durch, %s" % (fenster, "am Boden" if boden else "mitten im Sprung", zu, "läuft weiter" if boden else "gleiche Landung"),
                    steht and m["zu"] and not durch and bahn and m["maxIn"] <= 0.5 and not m["nan"] and m["pausiertOhneFenster"] == 0 and m["laeuftDanach"],
                    {"m": m, "basis": {k: bb[k] for k in ("land", "h")}})
    for s in (1, 2, 3):
        m = pg.evaluate("(o) => __n112.schnell(o)", {"seed": 1120 + s, "n": 160})
        T.check("sehr schnelles Pause↔Spiel (Saat %d): Pause = Fenster in jedem Bild, in der Pause keine Bewegung, danach frei" % s,
                m["inkonsistent"] == 0 and m["offenBewegt"] < 0.01 and m["maxIn"] <= 0.5 and not m["nan"] and not m["ende"]["offen"] and not m["ende"]["paused"] and m["ende"]["laeuft"], m)
    r = pg.evaluate("() => __n112.stapel()")
    T.check("Fenster über Fenster: alle onClose laufen, nichts öffnet sich nachträglich, Bewegung danach",
            r["eigen"]["st"] == 11 and not r["eigen"]["offen"] and not r["eigen"]["paused"] and not r["danach"]["offen"] and not r["danach"]["paused"] and r["danach"]["stapel"] == 0 and r["laeuft"] and not r["spaeterOffen"], r)
    for s in (0, 1):
        m = pg.evaluate("(o) => __n112.gemischt(o)", {"seed": 112600 + s, "n": 500})
        T.check("gemischte Eingaben (Tastatur + Controller + Touch, Saat %d): nie im Fels, nichts klebt, steht danach ruhig" % s, not m["nan"] and m["maxIn"] <= 0.5 and not m["kleb"] and m["ruhig"], m)
    pg.evaluate("window.__manual = false; __pump(performance.now())")
    T.keine_seitenfehler()
    b.close()
T.ende()
