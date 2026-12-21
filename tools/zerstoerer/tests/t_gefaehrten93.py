"""W93 Gefährten (gefaehrten93.js): Spieler 2 im vollen Bewegungs-Gerüst, Gesten für Gaben.
1) Spieler 2 (Friedrich, Echo) wird über das Gerüst gezeichnet: zwei Laufphasen unterscheiden sich deutlich, danach ist
   alles zurückgesetzt (Haut, Farben, Sprite-Schalter, Umhangfarbe, die vorübergehend gesetzten Felder von Spieler 2).
2) Gesten: Pfeilhagel/Rex (Friedrich), Rankengriff/Heilblüte (Echo) aus dem Sprung der Abklingzeit erkannt;
   Echos Blitz (Held Echo) mit eigener Haltung. Bär bleibt die alte Gestalt.
3) Online-Gast: Doppelsprung und Landung werden aus onGround/vy abgeleitet; das Netzformat (K.serialize) bleibt gleich.
4) Bildnis (K.drawBody) im Gerüst, ohne Funken in der Spielwelt. Schalter „Gefährten voll animiert“ schaltet alles ab.
   Je Zeichnung billig, keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("gefaehrten93")
# Spieler 2 in eine eigene Leinwand zeichnen (n Bilder, Laufphase u), liefert Pixel
ZEICHNE = """([an, u, n, vx]) => {
  Z.settings.schwung91 = an; const K = Z.koop, P = K.p2, g = document.createElement('canvas'); g.width = 80; g.height = 80; const c = g.getContext('2d');
  const keep = { x: P.x, y: P.y, vx: P.vx, onG: P.onGround, run: P.anim.run };
  P.onGround = true; P.vx = vx; P.vy = 0; P.act = null; P.rollT = 0; P.hurtT = 0; P.iframe = 0;
  for (let i = 0; i < n; i++) { P.anim.run = u; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 80, 80); c.translate(20 - P.x, 36 - P.y);
    const t = 100 + i / 60; if (!(K.w93zeichne && K.w93zeichne(c, P, t))) { c.translate(P.x + P.w / 2, P.y + P.h); c.scale(P.face || 1, 1); K.drawBody(c, P, t, P.ch); } }
  Object.assign(P, { x: keep.x, y: keep.y, vx: keep.vx, onGround: keep.onG }); P.anim.run = keep.run;
  return Array.from(c.getImageData(0, 0, 80, 80).data); }"""
MAL = """(n) => { const K = Z.koop, P = K.p2, c = document.createElement('canvas').getContext('2d'); let ok = 0;
  for (let i = 0; i < n; i++) { window.__t93 = (window.__t93 || 300) + 1 / 60; if (K.w93zeichne(c, P, window.__t93)) ok++; } return ok; }"""

def diff(a, b):
    return sum(1 for i in range(3, len(a), 4) if abs(a[i] - b[i]) > 40 or abs(a[i - 3] - b[i - 3]) > 40)

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg)
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.enemies.length = 0; Z.ui.modalOpen && Z.ui.close(); window.__in2 = {}; Z.koop.joinRemote('G'); Z.koop.setInputSource(() => window.__in2); Z.settings.schwung91 = true; }")
    pg.wait_for_timeout(400)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    ser0 = pg.evaluate("Object.keys(Z.koop.serialize()).sort().join(',')")

    # ---------- 1) Spieler 2 im Gerüst ----------
    for h in ("G", "E"):
        if h == "E":
            pg.evaluate("() => { Z.koop.leave(); Z.koop.joinRemote('E'); Z.koop.setInputSource(() => window.__in2); }"); pg.wait_for_timeout(200)
        a0 = pg.evaluate(ZEICHNE, [True, 0.0, 20, 150]); a1 = pg.evaluate(ZEICHNE, [True, 0.72, 20, 150])
        o0 = pg.evaluate(ZEICHNE, [False, 0.0, 20, 150]); o1 = pg.evaluate(ZEICHNE, [False, 0.72, 20, 150])
        dn, do = diff(a0, a1), diff(o0, o1)
        T.check(h + ": Laufphasen unterscheiden sich deutlich (Beine/Arme bewegen sich)", dn > 120 and dn > do, {"neu": dn, "alt": do})
        T.check(h + ": Bild anders als die alte Zeichnung", diff(a0, o0) > 150, diff(a0, o0))
        pg.evaluate("Z.settings.schwung91 = true")
        st = pg.evaluate("""() => { const P = Z.koop.p2; return { haut: Z.w91haut, spr: !!Z.sprOff, legB: 'legB' in Z.w91EZ, plate: Z.w91EZ.plate,
          cape: Z.capeCol ? Z.capeCol[0] : null, slots: P.slots === undefined || !P.slots.a1 || P.slots.a1.id !== 'jagdbogen' && P.slots.a1.id !== 'blitzstab', dead: !!P.dead, anim: 'land' in P.anim && P.anim.blink === 0 }; }""")
        T.check(h + ": nach dem Zeichnen alles zurückgesetzt", st["haut"] is None and not st["spr"] and not st["legB"] and st["plate"] == "#241a1d" and st["slots"] and not st["dead"], st)

    # ---------- 2) Gesten ----------
    pg.evaluate("() => { Z.koop.leave(); Z.koop.joinRemote('G'); Z.koop.setInputSource(() => window.__in2); Z.gefaehrten93.reset(); }"); pg.wait_for_timeout(200)
    pg.evaluate(MAL, 3)
    ge = pg.evaluate("() => { const P = Z.koop.p2; P.cd.s2 = 11; P.cdMax.s2 = 11; return 0; }"); pg.evaluate(MAL, 4)
    pg.evaluate("() => { const P = Z.koop.p2; P.cd.s1 = 7; }"); pg.evaluate(MAL, 4)
    s = pg.evaluate("Z.gefaehrten93.stand()")
    T.check("Friedrich: Pfeilhagel und Rex fass mit Geste", s["geste"].get("hagel") == 1 and s["geste"].get("rex") == 1, s["geste"])
    pg.evaluate("() => { Z.koop.leave(); Z.koop.joinRemote('E'); Z.koop.setInputSource(() => window.__in2); }"); pg.wait_for_timeout(200)
    pg.evaluate(MAL, 3)
    vor = pg.evaluate(ZEICHNE, [True, 0.0, 1, 0])
    pg.evaluate("() => { const P = Z.koop.p2; P.cd.s1 = 9; }"); pg.evaluate(MAL, 8)
    mit = pg.evaluate(ZEICHNE, [True, 0.0, 1, 0])
    pg.evaluate("() => { const P = Z.koop.p2; P.cd.s2 = 16; }"); pg.evaluate(MAL, 4)
    s = pg.evaluate("Z.gefaehrten93.stand()")
    T.check("Echo: Rankengriff und Heilblüte mit Geste", s["geste"].get("ranke") == 1 and s["geste"].get("bluete") == 1, s["geste"])
    T.check("Rankengriff verändert die Haltung", diff(vor, mit) > 60, diff(vor, mit))
    br = pg.evaluate("() => { const P = Z.koop.p2, a0 = Z.gefaehrten93.stand().alt; P.bear = 3; const c = document.createElement('canvas').getContext('2d'); const r = Z.koop.w93zeichne(c, P, 500); P.bear = 0; return [r, Z.gefaehrten93.stand().alt - a0]; }")
    T.check("Bärengestalt bleibt die alte Zeichnung", br[0] is False and br[1] == 1, br)

    # Echos Blitz (Held Echo, Spieler 1)
    BL = """(an) => { Z.settings.schwung91 = true; Z.run.hero = 'E'; const P = Z.player, g = document.createElement('canvas'); g.width = 80; g.height = 80; const c = g.getContext('2d');
      P.onGround = true; P.vx = 0; P.vy = 0; P.rollT = 0; P.hurtT = 0; P.iframe = 0; P.act = null;
      for (let i = 0; i < 3; i++) Z.drawPlayer(c, P, 600 + i / 60);
      if (an) P.act = { type: 'skill', it: { id: 'echoblitz' }, def: { pre: 0.06, act: 0.02, post: 0.14 }, phase: 'post', t: 0 };
      for (let i = 0; i < 5; i++) { if (P.act) P.act.t += 1 / 60; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 80, 80); c.translate(20 - P.x, 36 - P.y); Z.drawPlayer(c, P, 600.05 + i / 60); }
      P.act = null; return Array.from(c.getImageData(0, 0, 80, 80).data); }"""
    b0 = pg.evaluate("Z.gefaehrten93.stand().blitz")
    m1 = pg.evaluate(BL, True); m0 = pg.evaluate(BL, False)
    T.check("Echos Blitz: eigene Geste (Aufbau mit erhobenen Händen)", pg.evaluate("Z.gefaehrten93.stand().blitz") == b0 + 1 and diff(m1, m0) > 80, diff(m1, m0))
    pg.evaluate("() => { Z.run.hero = 'Z'; }")

    # ---------- 3) Online-Gast: Ableitung aus vorhandenen Feldern ----------
    sp = pg.evaluate("""() => { const K = Z.koop, P = K.p2, c = document.createElement('canvas').getContext('2d'); let t = 700; const z = [];
      const bild = () => { t += 1 / 60; K.w93zeichne(c, P, t); };
      P.onGround = true; P.vy = 0; bild(); bild();
      P.onGround = false; P.vy = -420; bild(); z.push(Z.gefaehrten93.zustand(P).jumps);
      P.vy = -100; bild(); P.vy = -380; bild(); z.push(Z.gefaehrten93.zustand(P).jumps);
      P.vy = 380; bild(); P.onGround = true; P.vy = 0; bild(); z.push(Z.gefaehrten93.zustand(P).land > 0.3 ? 1 : 0, Z.gefaehrten93.zustand(P).jumps); return z; }""")
    T.check("Sprung, Doppelsprung und Landung aus onGround/vy abgeleitet", sp == [1, 2, 1, 0], sp)
    T.check("Netzformat von Spieler 2 unverändert", pg.evaluate("Object.keys(Z.koop.serialize()).sort().join(',')") == ser0, ser0)

    # ---------- 4) Bildnis, Leistung, Schalter ----------
    po = pg.evaluate("""() => { const K = Z.koop, s0 = Z.gefaehrten93.stand().portraet, P = Z.newPlayer(); Object.assign(P, { koop: true, ch: 'G', w: 12, h: 28, x: 0, y: 0, onGround: true, face: 1, anim: { t: 0, run: 0, land: 0, blink: 0, swing: 0 }, cd: {}, cdMax: {} });
      const n0 = Z.fx.parts ? Z.fx.parts.length : -1, g = document.createElement('canvas'); g.width = 96; g.height = 96; const c = g.getContext('2d');
      c.translate(48, 88); c.scale(2.5, 2.5); K.drawBody(c, P, 50, 'G');
      const d = c.getImageData(0, 0, 96, 96).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
      return { neu: Z.gefaehrten93.stand().portraet - s0, px: n, x: P.x, y: P.y }; }""")
    T.check("Bildnis im Gerüst gezeichnet, Figur bleibt an ihrem Ort", po["neu"] == 1 and po["px"] > 400 and po["x"] == 0 and po["y"] == 0, po)
    pg.evaluate(MAL, 30)
    s = pg.evaluate("Z.gefaehrten93.stand()")
    T.check("Spieler 2 gezeichnet, keine Fehler, je Bild billig", s["p2"] > 0 and s["f"] == 0 and s["msJe"] < 3, s)
    aus = pg.evaluate("() => { const n0 = Z.gefaehrten93.stand().p2; Z.settings.schwung91 = false; const c = document.createElement('canvas').getContext('2d'); const r = Z.koop.w93zeichne(c, Z.koop.p2, 900); const n1 = Z.gefaehrten93.stand().p2; Z.settings.schwung91 = true; return [r, n1 - n0]; }")
    T.check("Schalter aus: alte Zeichnung", aus == [False, 0], aus)
    n0 = pg.evaluate("Z.gefaehrten93.stand().p2")
    # im echten Bild: Spieler 2 neben Ezekiel
    pg.evaluate("() => { const P = Z.player, Q = Z.koop.p2; Q.x = P.x + 30; Q.y = P.y; }"); pg.wait_for_timeout(500)
    T.check("im laufenden Spiel über das Gerüst gezeichnet", pg.evaluate("Z.gefaehrten93.stand().p2") > n0 + 3, pg.evaluate("Z.gefaehrten93.stand()"))

    T.keine_seitenfehler()
    b.close()
T.ende()
