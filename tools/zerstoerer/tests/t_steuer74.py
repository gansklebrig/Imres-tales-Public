"""W74 Steuerung (steuer74.js): präziser, reaktionsschneller, verzeihender. Spielzeit-genau (je Schritt 1/120 s, Eingaben
zu festen Spielzeiten), damit Last auf dem Rechner nichts verfälscht; auf ebener, freigelegter Prüfstrecke.
1) Eingaben vormerken: schwere Waffe (Riesenkeule) – zweiter Druck 0,12 s nach dem ersten ergibt den zweiten Schlag
   (Schalter aus: verfällt wie früher); Sprung im Ausholen → Sprung danach; Rolle im Taumel (0,3 s) → Rolle danach;
   Fähigkeit in der Abklingzeit wird nicht vorgemerkt.
2) Controller (unechter Standard-Controller): ein Tipp, der zwischen zwei Bildern gedrückt und losgelassen wird, zählt
   (Feinabfrage aus: geht verloren); Stick leicht geneigt (0,3) + Rolle rollt in Stick-Richtung (aus: alte Blickrichtung).
3) Nahkampf-Zielhilfe (keine Richtung gedrückt): Controller – Gegner 80 px hinten, vorn keiner → Schlag dreht zu ihm;
   Tastatur – keine Drehung; Touch – Gegner knapp außer Reichweite → längerer Ausfallschritt, Schlag erreicht ihn; aus → nicht.
4) Einstellungen: Abschnitt „Steuergefühl“ mit drei Schaltern (Handy hoch und PC), Umschalten wird gespeichert, passt in
   die Breite. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("steuer74")
PAD = """(() => { const B = []; for (let i = 0; i < 17; i++) B.push({ pressed: false, value: 0, touched: false });
  const g = { id: 'Test Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
  window.__pad = g; window.__padOn = false;
  navigator.getGamepads = () => (window.__padOn ? [g, null, null, null] : [null, null, null, null]); })();"""
# ebene Prüfstrecke (wie t_taktik66.py), Gegner weg, Zustand zurücksetzen
EBENE = """(w) => { const T = Z.TILE || 16, lv = Z.world.lv, P = Z.player; __z.god(true); Z.settings.einstieg64 = false;
  const cx = Math.max(18, Math.min(lv.W - 19, Math.floor((P.x + P.w / 2) / T))), ty = Math.max(7, Math.min(lv.H - 3, Math.floor((P.y + P.h + 1) / T)));
  for (let tx = cx - 16; tx <= cx + 16; tx++) { const rand = Math.abs(tx - cx) === 16; lv.set(tx, ty, 1); lv.set(tx, ty + 1, 1); for (let k = 1; k <= 5; k++) lv.set(tx, ty - k, rand ? 1 : 0); }
  if (Z.props) Z.props.length = 0; if (Z.hazards) Z.hazards.length = 0; Z.enemies.length = 0;
  Object.assign(P, { x: cx * T + T / 2 - P.w / 2, y: ty * T - P.h, vx: 0, vy: 0, act: null, rollT: 0, rollCd: 0, hurtT: 0, drinkT: 0, jumpBuf: 0, ledge: null, grabbed: null, climbing: false, face: 1, buf: {} });
  P.combo.a1 = 0; P.slots.a1 = Z.makeItem(w || 'riesenkeule', 0, 1); P.slots.s1 = null;
  const inp = Z.input; for (const a in inp.held) { inp.held[a] = false; inp.pressed[a] = false; }
  for (let i = 0; i < 30; i++) { __z.step(1); inp.endFrame(); } return P.onGround; }"""
# Eingabeplan in Spielzeit abspielen: [[t, aktion, gedrückt], …]; Zustandsspur zurück
PLAN = """([plan, n, hurt]) => { const P = Z.player, inp = Z.input, H = 1 / 120, ev = plan.slice(), sp = []; let t = 0;
  for (let k = 0; k < n; k++) {
    while (ev.length && ev[0][0] <= t + 1e-9) { const e = ev.shift(); if (e[2]) { if (!inp.held[e[1]]) inp.pressed[e[1]] = true; inp.held[e[1]] = true; } else { inp.held[e[1]] = false; inp.released[e[1]] = true; } }
    if (hurt && k === 0) P.hurtT = hurt;
    __z.step(1); inp.endFrame(); t += H;
    const s = (P.act ? P.act.type + ':' + P.act.phase : '-') + '|' + (P.rollT > 0 ? 'R' : '') + (P.vy < -200 ? 'J' : '');
    if (sp[sp.length - 1] !== s) sp.push(s); }
  return sp; }"""


def plan(pg, ev, n=150, hurt=0):
    return pg.evaluate(PLAN, [ev, n, hurt])


def schlaege(sp):
    n, prev = 0, ""
    for s in sp:
        k = s.split("|")[0]
        if k.endswith(":pre") and k != prev:
            n += 1
        prev = k
    return n


def hat(sp, z):
    return any(z in s.split("|")[1] for s in sp)


DOPPEL = [[0, "a1", True], [0.04, "a1", False], [0.12, "a1", True], [0.16, "a1", False]]

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", init=PAD)
    zum_lager(pg); lauf_starten(pg)
    T.check("Modul geladen, Schalter standardmäßig an", pg.evaluate("!!Z.steuer74 && Z.steuer74.stand().puffer && Z.steuer74.stand().pad && Z.steuer74.stand().ziel"), pg.evaluate("Z.steuer74 && Z.steuer74.stand()"))

    # ---------- 1) Eingaben vormerken ----------
    T.check("ebene Prüfstrecke", pg.evaluate(EBENE))
    sp = plan(pg, DOPPEL)
    T.check("schwere Waffe: zweiter Druck im Ausholen → zweiter Schlag", schlaege(sp) == 2, sp)
    pg.evaluate(EBENE)
    sp = plan(pg, [[0, "a1", True], [0.08, "jump", True], [0.14, "jump", False], [0.2, "a1", False]], 130)
    T.check("Sprung im Ausholen gedrückt → Sprung nach dem Schlag", hat(sp, "J"), sp)
    pg.evaluate(EBENE)
    sp = plan(pg, [[0, "roll", True], [0.04, "roll", False]], 80, 0.3)
    T.check("Rolle im Taumel (0,3 s) gedrückt → Rolle danach", hat(sp, "R"), sp)
    pg.evaluate(EBENE)
    r = pg.evaluate("""() => { const P = Z.player; P.slots.s1 = Z.makeItem(Object.keys(Z.SKILLS)[0], 0, 1); P.cd.s1 = 0.3; P.buf = {};
      Z.input.pressed.s1 = true; __z.step(1); Z.input.endFrame(); for (let i = 0; i < 30; i++) { __z.step(1); Z.input.endFrame(); } const r = { buf: P.buf.s1, cd: P.cd.s1 }; P.slots.s1 = null; return r; }""")
    T.check("Fähigkeit in der Abklingzeit wird nicht vorgemerkt", not (r["buf"] > 0), r)
    pg.evaluate("() => { Z.settings.puffer74 = false; }"); pg.evaluate(EBENE)
    sp = plan(pg, DOPPEL)
    T.check("Schalter „Eingaben vormerken“ aus → altes Verhalten (zweiter Druck verfällt)", schlaege(sp) == 1, sp)
    pg.evaluate("() => { Z.settings.puffer74 = true; }")

    # ---------- 2) Controller ----------
    TIPP = """(ein) => { Z.settings.pad74 = ein; window.__padOn = true; const inp = Z.input, P = Z.player; inp.pollPad(); inp.lastPad = __pad; inp.device = 'pad'; inp.endFrame();
      const B = __pad.buttons[inp.pad.roll]; Z.steuer74.fein(); B.pressed = true; B.value = 1; Z.steuer74.fein(); B.pressed = false; B.value = 0; Z.steuer74.fein();
      inp.pollPad(); const pr = inp.pressed.roll; __z.step(1); inp.endFrame(); const r = { gedrueckt: pr, rolle: P.rollT > 0 }; window.__padOn = false; inp.pollPad(); Z.settings.pad74 = true; return r; }"""
    pg.evaluate(EBENE); r = pg.evaluate(TIPP, True)
    T.check("Controller-Tipp zwischen zwei Bildern zählt (Feinabfrage an)", r["gedrueckt"] and r["rolle"], r)
    pg.evaluate(EBENE); r = pg.evaluate(TIPP, False)
    T.check("… und ging ohne Feinabfrage verloren (Ausgangslage)", not r["gedrueckt"], r)
    TAKT = """() => { const inp = Z.input, r = {}; window.__padOn = true; inp.lastPad = __pad; inp.pollPad(); r.spiel = Z.steuer74.taktAktiv();
      Z.paused = true; inp.pollPad(); r.pause = Z.steuer74.taktAktiv(); Z.paused = false;
      window.__padOn = false; inp.pollPad(); r.ohnePad = Z.steuer74.taktAktiv(); return r; }"""
    r = pg.evaluate(TAKT)
    T.check("Feinabfrage taktet nur mit Controller im laufenden Spiel (Pause/ohne Controller: aus)", r["spiel"] and not r["pause"] and not r["ohnePad"], r)
    STICK = """(ein) => { Z.settings.pad74 = ein; window.__padOn = true; const inp = Z.input, P = Z.player; P.face = 1; __pad.axes[0] = -0.3;
      const B = __pad.buttons[inp.pad.roll]; inp.pollPad(); inp.endFrame(); B.pressed = true; B.value = 1; inp.pollPad();
      for (let i = 0; i < 3; i++) { __z.step(1); inp.endFrame(); } B.pressed = false; B.value = 0; __pad.axes[0] = 0; inp.pollPad();
      const d = P.rollDir; window.__padOn = false; inp.pollPad(); Z.settings.pad74 = true; return d; }"""
    for ein, soll in [(True, -1), (False, 1)]:
        pg.evaluate(EBENE); d = pg.evaluate(STICK, ein)
        T.check("Stick 0,3 links + Rolle → Richtung %d (Feinabfrage %s)" % (soll, "an" if ein else "aus"), d == soll, d)

    # ---------- 3) Nahkampf-Zielhilfe ----------
    ZIEL = """([dx, dev]) => { const P = Z.player, inp = Z.input; P.slots.a1 = Z.makeItem('kurzschwert', 0, 1); P.face = 1;
      const e = Z.spawnEnemy('goblin', P.x + P.w / 2 + dx, P.y + P.h, {}); e.x = P.x + P.w / 2 + dx - e.w / 2; e.y = P.y + P.h - e.h; e.vx = 0; e.vy = 0;
      e.hp = e.hpMax = 99999; e.aware = true; e.spawnT = 0; e.sleep = false; e.cd = 99; e.atkCd = 99;
      inp.device = dev; const box = Z.WEAPONS.kurzschwert.combo[0].box;
      inp.pressed.a1 = true; __z.step(1); inp.endFrame();
      const a = P.act, f = P.face, x0 = P.x, ex0 = e.x, ey0 = e.y; let erreicht = false;
      for (let i = 0; i < 40; i++) { e.x = ex0; e.y = ey0; e.vx = 0; e.vy = 0; __z.step(1); inp.endFrame();
        if (P.act === a && a.phase === 'act') { const cx = P.x + P.w / 2; if (P.face > 0 ? cx + box[0] + box[2] >= e.x : cx - box[0] - box[2] <= e.x + e.w) erreicht = true; } }
      return { face: f, w74: (a && a.w74) || 0, erreicht, weg: Math.round(P.x - x0), grund: Z.steuer74.stand().letzt }; }"""
    pg.evaluate(EBENE, "kurzschwert"); r = pg.evaluate(ZIEL, [-80, "pad"])
    T.check("Controller: Gegner 80 px hinter einem → Schlag dreht zu ihm", r["face"] == -1, r)
    pg.evaluate(EBENE, "kurzschwert"); r = pg.evaluate(ZIEL, [-80, "keys"])
    T.check("Tastatur: keine Drehung über 60 px hinaus (wie bisher)", r["face"] == 1, r)
    reach = pg.evaluate("(() => { const b = Z.WEAPONS.kurzschwert.combo[0].box; return b[0] + b[2]; })()")
    pg.evaluate(EBENE, "kurzschwert"); r = pg.evaluate(ZIEL, [reach + 18, "touch"])
    T.check("Touch: Gegner knapp außer Reichweite → Ausfallschritt, Schlag erreicht ihn", r["w74"] > 0 and r["erreicht"], r)
    pg.evaluate("() => { Z.settings.ziel74 = false; }")
    pg.evaluate(EBENE, "kurzschwert"); r = pg.evaluate(ZIEL, [reach + 18, "touch"])
    T.check("Zielhilfe aus → kein Ausfallschritt, Schlag geht ins Leere", r["w74"] == 0 and not r["erreicht"], r)
    pg.evaluate("() => { Z.settings.ziel74 = true; Z.enemies.length = 0; }")

    # ---------- 4) Einstellungen ----------
    for kurz, br, ho in [("hoch", 412, 860), ("pc", 1280, 800)]:
        q = pg if kurz == "pc" else T.seite(b, kurz, br, ho, init=PAD)
        if kurz != "pc":
            zum_lager(q)
        q.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.settings(); }"); q.wait_for_timeout(300)
        n = q.evaluate("document.querySelectorAll('#modal [data-w74]').length")
        T.check("Einstellungen (%s): drei Schalter „Steuergefühl“" % kurz, n == 3, n)
        q.evaluate("() => { const c = document.querySelector('#modal [data-w74=\"ziel74\"]'); c.scrollIntoView(); c.click(); }")
        ok = q.evaluate("Z.settings.ziel74 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst')).ziel74 === false")
        q.evaluate("() => document.querySelector('#modal [data-w74=\"ziel74\"]').click()")
        T.check("Umschalten wirkt und wird gespeichert (%s)" % kurz, ok and q.evaluate("Z.settings.ziel74 === true"))
        ue = q.evaluate("(() => { const e = document.querySelector('#modal .w74-steuer'); const r = e.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; })()")
        T.check("Abschnitt passt in die Breite (%s)" % kurz, ue)
        q.evaluate("() => Z.ui.close()")

    T.keine_seitenfehler()
    b.close()
T.ende()
