"""W91 Schwung (schwung91.js): Gefährten im vollen Bewegungs-Gerüst, Haltungen, Waffe-Aufheben-Schwung, Boss-Zerbersten.
1) Barradin/Friedrich/Echo als Spielfigur: gezeichnet über das Gerüst (Beine bewegen sich im Lauf: zwei Laufphasen
   unterscheiden sich deutlich mehr als bei der alten Lager-Figur), danach ist alles zurückgesetzt (Held, Farben,
   Sprite-Schalter, Umhangfarbe).
2) Ezekiel sieht unverändert aus (Bild mit und ohne W91 gleich), im Lager bleibt alles beim Alten.
3) Neue Waffe in der Hand → kurzer Schwung (nur Bild, Ausrüstung unverändert), Echo-Gleiten, Barradins Tanz und Spottlied.
4) Boss besiegt → Zerbersten einmal je Boss. Schalter in „Grafik & Leistung“ schaltet alles ab. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("schwung91")
# Figur in eine eigene Leinwand zeichnen: n Bilder, Laufphase u, liefert Pixel als Liste
ZEICHNE = """([held, an, u, n, vx]) => {
  Z.settings.schwung91 = an; Z.run.hero = held;
  const P = Z.player, g = document.createElement('canvas'); g.width = 80; g.height = 80; const c = g.getContext('2d');
  const keep = { x: P.x, y: P.y, vx: P.vx, onG: P.onGround, run: P.anim.run, t: P.anim.t };
  let t0 = 100; P.onGround = true; P.vx = vx; P.vy = 0; P.act = null; P.rollT = 0; P.hurtT = 0; P.iframe = 0;
  for (let i = 0; i < n; i++) { P.anim.run = u; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 80, 80); c.translate(20 - P.x, 36 - P.y); Z.drawPlayer(c, P, t0 + i / 60); }
  Object.assign(P, { x: keep.x, y: keep.y, vx: keep.vx, onGround: keep.onG }); P.anim.run = keep.run;
  return Array.from(c.getImageData(0, 0, 80, 80).data); }"""

def diff(a, b):
    return sum(1 for i in range(3, len(a), 4) if abs(a[i] - b[i]) > 40 or abs(a[i - 3] - b[i - 3]) > 40)

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg)
    pg.evaluate("() => { Z.settings.schwung91 = true; Z.run && (Z.run.hero = 'B'); }")
    pg.wait_for_timeout(300)
    T.check("im Lager: keine Gefährten-Haut", pg.evaluate("Z.schwung91.stand().gefaehrte") == 0, pg.evaluate("Z.schwung91.stand()"))
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.enemies.length = 0; Z.ui.modalOpen && Z.ui.close(); }")

    # ---------- 1) Gefährten im Gerüst ----------
    for h in ("B", "G", "E"):
        a0 = pg.evaluate(ZEICHNE, [h, True, 0.0, 20, 150]); a1 = pg.evaluate(ZEICHNE, [h, True, 0.25, 20, 150])
        o0 = pg.evaluate(ZEICHNE, [h, False, 0.0, 20, 150]); o1 = pg.evaluate(ZEICHNE, [h, False, 0.25, 20, 150])
        dn, do = diff(a0, a1), diff(o0, o1)
        T.check(h + ": Laufphasen unterscheiden sich deutlich (Beine/Arme bewegen sich)", dn > 120 and dn > do * 2, {"neu": dn, "alt": do})
        st = pg.evaluate("""() => ({ haut: Z.w91haut, held: Z.run.hero, spr: !!Z.sprOff, legB: 'legB' in Z.w91EZ, plate: Z.w91EZ.plate,
          cape: Z.capeCol ? Z.capeCol[0] : null })""")
        T.check(h + ": nach dem Zeichnen alles zurückgesetzt", st["haut"] is None and st["held"] == h and not st["spr"] and not st["legB"] and st["plate"] == "#241a1d", st)
    s = pg.evaluate("Z.schwung91.stand()")
    T.check("Gefährten gezeichnet, keine Fehler, je Bild billig", s["gefaehrte"] > 0 and s["f"] == 0 and s["msJe"] < 3, s)

    # ---------- 2) Ezekiel unverändert ----------
    EZB = """(an) => { Z.settings.schwung91 = an; Z.run.hero = 'Z'; const Q = Z.player, P = Z.newPlayer(); P.x = Q.x; P.y = Q.y; P.onGround = true; P.face = 1;
      P.slots = Q.slots; const r0 = Math.random; let z = 7; Math.random = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
      const g = document.createElement('canvas'); g.width = 80; g.height = 80; const c = g.getContext('2d');
      try { for (let i = 0; i < 12; i++) { c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 80, 80); c.translate(20 - P.x, 36 - P.y); Z.drawPlayer(c, P, 500 + i / 60); } }
      finally { Math.random = r0; } return Array.from(c.getImageData(0, 0, 80, 80).data); }"""
    e1 = pg.evaluate(EZB, True); e0 = pg.evaluate(EZB, False)
    T.check("Ezekiel: Bild mit und ohne W91 gleich", diff(e1, e0) < 8, diff(e1, e0))

    # ---------- 3) Haltungen ----------
    pg.evaluate("() => { Z.settings.schwung91 = true; Z.run.hero = 'B'; Z.schwung91.reset(); }")
    pg.evaluate(ZEICHNE, ["B", True, 0.0, 3, 0])
    alt = pg.evaluate("() => { const P = Z.player, it = Z.makeItem('kriegshammer', 0, 1); P.slots.a1 = it; window.__it91 = it; return Object.keys(P.slots).length; }")
    vorher = pg.evaluate(ZEICHNE, ["B", True, 0.0, 1, 0])
    mitte = pg.evaluate(ZEICHNE, ["B", True, 0.0, 14, 0])
    s = pg.evaluate("Z.schwung91.stand()")
    T.check("neue Waffe: Aufheben-Schwung", s["aufheben"] >= 1 and diff(vorher, mitte) > 40, s)
    T.check("Ausrüstung unverändert", pg.evaluate("Z.player.slots.a1 === window.__it91 && Object.keys(Z.player.slots).length") == alt)
    pg.evaluate("() => { Z.player.st.dance = 2; }"); pg.evaluate(ZEICHNE, ["B", True, 0.0, 6, 0])
    T.check("Barradins Inspiration: Tanz", pg.evaluate("Z.schwung91.stand().tanz") > 0, pg.evaluate("Z.schwung91.stand()"))
    pg.evaluate("() => { Z.player.st.dance = 0; }")
    li = pg.evaluate("""() => { Z.run.hero = 'B'; const P = Z.player, c = document.createElement('canvas').getContext('2d'), l0 = Z.schwung91.stand().lied;
      P.act = { type: 'skill', it: { id: 'spottlied' }, def: { pre: 0.06, act: 0.02, post: 0.14 }, phase: 'post', t: 0 };
      for (let i = 0; i < 3; i++) Z.drawPlayer(c, P, 250 + i / 60); P.act = null; return Z.schwung91.stand().lied - l0; }""")
    T.check("Barradins Spottlied: Laute nach vorn", li == 1, li)
    gl = pg.evaluate("""() => { Z.run.hero = 'E'; Z.settings.schwung91 = true; const P = Z.player, c = document.createElement('canvas').getContext('2d');
      Z.input.setTouch('jump', true); P.onGround = false; P.vy = 70; const g0 = Z.schwung91.stand().gleiten;
      for (let i = 0; i < 4; i++) Z.drawPlayer(c, P, 200 + i / 60); Z.input.setTouch('jump', false); P.onGround = true; P.vy = 0;
      return Z.schwung91.stand().gleiten - g0; }""")
    T.check("Echo gleitet mit eigener Haltung", gl > 0, gl)

    # ---------- 4) Boss-Zerbersten, Schalter ----------
    bz = pg.evaluate("""() => { const b0 = Z.boss, d0 = Z.bossDefeated, P = Z.player, c = document.createElement('canvas').getContext('2d');
      const fake = { x: P.x + 40, y: P.y - 20, w: 40, h: 40, def: {} }; Z.boss = fake; Z.bossDefeated = true; const n0 = Z.schwung91.stand().boss;
      for (let i = 0; i < 5; i++) Z.drawPlayer(c, P, 300 + i / 60);
      const n1 = Z.schwung91.stand().boss; Z.boss = b0; Z.bossDefeated = d0; return n1 - n0; }""")
    T.check("Boss besiegt: Zerbersten genau einmal", bz == 1, bz)
    pg.evaluate("() => { Z.ui.graphics(); }"); pg.wait_for_timeout(200)
    T.check("Schalter in Grafik & Leistung", pg.evaluate("!!document.querySelector('#modal [data-w91]')"))
    pg.evaluate("() => { const el = document.querySelector('#modal [data-w91]'); el.checked = false; el.onchange({ target: el }); Z.ui.close && Z.ui.close(); }")
    n0 = pg.evaluate("Z.schwung91.stand().gefaehrte")
    pg.evaluate("() => { Z.run.hero = 'G'; const c = document.createElement('canvas').getContext('2d'); for (let i = 0; i < 3; i++) Z.drawPlayer(c, Z.player, 400 + i / 60); }")
    T.check("ausgeschaltet: alte Lager-Figur", pg.evaluate("Z.schwung91.stand().gefaehrte") == n0 and pg.evaluate("Z.settings.schwung91") is False)
    pg.evaluate("() => { Z.settings.schwung91 = true; Z.run.hero = 'Z'; }")

    T.keine_seitenfehler()
    b.close()
T.ende()
