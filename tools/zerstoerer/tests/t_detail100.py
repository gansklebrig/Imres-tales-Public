"""W100 Detail (detail100.js): Gegner mit Details – nur Darstellung.
1) Schichten: drawEnemy außen, Augen nach dem Licht INNERHALB von gefahr88 (Warnzeichen bleiben darüber), Asche mit den
   Welt-Requisiten (unter Beute/Geschossen/Gegnern).
2) Glimmende Augen im Dunkeln: Goblin-Auge sitzt im Kopfbereich, ist auf der Leinwand hell (ohne W100 dunkel), wachsam
   heller als ahnungslos; schlafend/versteckt keine Augen.
3) Nachschwingende Teile: Treffer stößt die Feder an (Goblin-Ohren), solange sie schwingt direkt gezeichnet, danach Ruhe
   (genau 0) und wieder aus dem Sprite-Zwischenspeicher; Gestalten ohne Teile (Skelett) rechnen keine Feder.
4) Tod: Zerfall zu Glut und Asche – Teilchen entstehen und vergehen; Aufglühen verbraucht keine Spiel-Zufallszahlen;
   Stufe 0 ohne Teilchen.
5) Leerlauf: Gesten im Leerlauf; Wackeln aus → keine Gesten.
6) Schalter in Grafik & Leistung (unter „Ausdrucksstarke Gegner-Animation“); aus → keine Augen, keine Teilchen.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("detail100")
HILFE = """() => { window.__d100 = {
  tick(n, dunkel) { for (let i = 0; i < n; i++) { if (dunkel) Z.darkness = 5; __z.step(1); Z.input.endFrame(); const cv = document.getElementById('cv'); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); } },
  reset() { const P = Z.player; ['left','right','jump','roll','a1'].forEach(a => Z.input.setTouch(a, false)); P.act = null; P.vx = 0; P.vy = 0; P.face = 1; P.x = __d100.x0; P.y = __d100.y0; P.hp = P.hpMax = 999; P.iframe = 99; Z.enemies.length = 0; if (Z.projs) Z.projs.length = 0; __z.step(2); },
  gegner(id, dx) { const P = Z.player; const e = Z.spawnEnemy(id, P.x + (dx || 40), P.y + P.h - 20); e.y = P.y + P.h - e.h; e.intro = 0; e.spawnT = 0; e.aware = false; e.alertT = 0; e.sleep = false; e.cd = 99; e.face = -1; return e; },
  still(e) { e.cd = 99; e.act = null; e.vx = 0; e.alertT = 0; },
  bild(n, dunkel) { const cv = document.getElementById('cv'); for (let i = 0; i < n; i++) { if (dunkel) Z.darkness = 5; Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); } }
}; }"""
# ein Bild im Dunkeln: Augenliste, Lage des Gegners auf der Leinwand, Helligkeit am Auge
AUGE = """([id, wach, schlaf]) => { __d100.reset(); const e = __d100.gegner(id, 70); e.aware = wach; e.sleep = schlaf; window.__e = e;
  Z.detail100.pruef.an = true; for (let i = 0; i < 6; i++) { __d100.still(e); __d100.tick(1, true); e.aware = wach; e.sleep = schlaf; e.alertT = 0; __d100.bild(1, true); } /* Zustand nach dem Spieltakt setzen (die KI bemerkt Ezekiel sonst) */
  const A = Z.detail100.pruef.augen, W = Z.detail100.pruef.welt; if (!W) return { n: -1 };
  const map = (x, y) => [W[0] * x + W[2] * y + W[4], W[1] * x + W[3] * y + W[5]];
  const lo = map(e.x, e.y), hi = map(e.x + e.w, e.y + e.h), sc = W[0];
  const r = { n: A.length / 5, box: [lo[0], lo[1], hi[0], hi[1]], sc };
  if (A.length) { r.x = A[0]; r.y = A[1]; r.I = A[3];
    const px = document.getElementById('cv').getContext('2d').getImageData(Math.round(A[0]), Math.round(A[1]), 1, 1).data; r.px = px[0] + px[1] + px[2]; }
  return r; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.settings.einstieg64 = false; Z.loadArea('passage', { from: 'glut', to: 'themberchaud' }); }")
    pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', '2'); }")
    pg.evaluate(HILFE)
    pg.evaluate("""() => { Z.paused = true; Z.enemies.length = 0; if (Z.taktik66) Z.taktik66.an = false; if (Z.allies) Z.allies.length = 0; if (Z.rex) Z.rex.off = true; const P = Z.player; P.x += 300; P.y -= 40;
      for (let i = 0; i < 400; i++) { __z.step(1); if (P.onGround && i > 5) break; } __d100.x0 = P.x; __d100.y0 = P.y; }""")
    T.check("Modul geladen, Schalter standardmäßig an", pg.evaluate("!!Z.detail100 && Z.detail100.stand().an === true && Z.settings.detail100 === true"))

    # ---------- 1) Schichten ----------
    li = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    de, al, wp = li.get("drawEnemy"), li.get("drawAfterLight"), li.get("drawWorldProps")
    T.check("Schicht außen an drawEnemy", de and "w100-detail" in de["schichten"] and de["aussen"], de)
    T.check("Augen nach dem Licht, innerhalb von gefahr88 (Warnzeichen darüber)", al and "w100-augen" in al["schichten"] and "gefahr88" in al["schichten"]
            and al["schichten"].index("gefahr88") < al["schichten"].index("w100-augen"), al)
    T.check("Asche mit den Welt-Requisiten (vor Beute, Geschossen, Gegnern)", wp and "w100-asche" in wp["schichten"], wp)

    # ---------- 2) Augen ----------
    ah = pg.evaluate(AUGE, ["goblin", False, False])
    T.check("Goblin hat ein Auge", ah.get("n") == 1, ah)
    bx = ah.get("box", [0, 0, 0, 0])
    T.check("Auge sitzt im Kopfbereich (oberes Drittel, innerhalb der Breite)", ah.get("n") == 1 and bx[0] - 2 <= ah["x"] <= bx[2] + 2 and bx[1] - 2 <= ah["y"] <= bx[1] + (bx[3] - bx[1]) * 0.4, ah)
    T.check("Auge leuchtet im Dunkeln (heller Punkt auf der Leinwand)", ah.get("px", 0) > 330, ah)
    aw = pg.evaluate(AUGE, ["goblin", True, False])
    T.check("wachsam heller als ahnungslos", aw.get("n") == 1 and aw["I"] > ah["I"] + 0.15, (ah.get("I"), aw.get("I")))
    sl = pg.evaluate(AUGE, ["goblin", False, True])
    T.check("schlafend: keine Augen", sl.get("n") == 0, sl)
    pg.evaluate("() => { Z.settings.detail100 = false; }")
    au = pg.evaluate(AUGE, ["goblin", False, False])
    T.check("ohne W100: keine Augenpunkte, Stelle bleibt dunkel", au.get("n") == 0 and pg.evaluate("""([x, y]) => { const d = document.getElementById('cv').getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data; return d[0] + d[1] + d[2]; }""", [ah["x"], ah["y"]]) < ah["px"] - 150, au)
    pg.evaluate("() => { Z.settings.detail100 = true; }")
    sp = pg.evaluate(AUGE, ["riesenspinne", True, False])
    T.check("Spinne: zwei Augen", sp.get("n") == 2, sp)

    # ---------- 3) Feder ----------
    fe = pg.evaluate("""() => { __d100.reset(); const e = __d100.gegner('goblin', 70); e.hp = e.hpMax = 999; for (let i = 0; i < 30; i++) { __d100.still(e); __d100.tick(1); }
      const s0 = Z.sprite85.stand().ok, d0 = Z.detail100.stand().direkt;
      Z.hitEnemy(e, 1, { src: 'melee', dir: 1, kb: 1.2, x: e.x - 5, y: e.y + 8 }); let m = 0, sw = 0;
      for (let i = 0; i < 20; i++) { __d100.still(e); __d100.tick(1); const f = Z.detail100.feder(e); m = Math.max(m, Math.abs(f.x) + Math.abs(f.y)); sw = Math.max(sw, Math.abs(Z.detail100.schwing(e)[0]) + Math.abs(Z.detail100.schwing(e)[1])); }
      const d1 = Z.detail100.stand().direkt;
      /* danach nur noch zeichnen (die Spiel-KI ließe den Goblin sonst weiter patrouillieren – Anfahren/Bremsen stößt die Feder zu Recht an) */
      __d100.still(e); for (let i = 0; i < 150; i++) __d100.bild(1);
      const f = Z.detail100.feder(e), s1 = Z.sprite85.stand().ok, d2 = Z.detail100.stand().direkt;
      for (let i = 0; i < 20; i++) __d100.bild(1);
      return { m, sw, direkt: d1 - d0, ruhe: f, nachRuhe: Z.detail100.stand().direkt - d2, spr: Z.sprite85.stand().ok - s1, an: Z.sprite85.an() }; }""")
    T.check("Treffer stößt die Feder an (Ohren schwingen), solange direkt gezeichnet", fe["m"] > 0.15 and fe["sw"] > 0.1 and fe["direkt"] >= 3, fe)
    T.check("danach Ruhe (genau 0) und wieder aus dem Sprite-Zwischenspeicher", fe["ruhe"]["x"] == 0 and fe["ruhe"]["y"] == 0 and not fe["ruhe"]["aktiv"] and fe["nachRuhe"] == 0 and (not fe["an"] or fe["spr"] >= 15), fe)
    sk = pg.evaluate("""() => { __d100.reset(); const e = __d100.gegner('skelett', 70); e.hp = e.hpMax = 999; __d100.tick(3); Z.hitEnemy(e, 1, { src: 'melee', dir: 1, kb: 1.2, x: e.x - 5, y: e.y + 8 });
      let m = 0; for (let i = 0; i < 15; i++) { __d100.still(e); __d100.tick(1); const f = Z.detail100.feder(e); m = Math.max(m, Math.abs(f.x) + Math.abs(f.y)); } return m; }""")
    T.check("Skelett (keine schwingenden Teile): keine Feder", sk == 0, sk)

    # ---------- 4) Tod ----------
    tod = pg.evaluate("""() => { __d100.reset(); Z.detail100.reset(); const e = __d100.gegner('goblin', 70); __d100.tick(3); e.hp = 0; Z.killEnemy(e, { src: 'melee', dir: 1 });
      let mx = 0; for (let i = 0; i < 40; i++) { __d100.tick(1); mx = Math.max(mx, Z.detail100.stand().teile); }
      __d100.tick(200); return { st: Z.detail100.stand(), mx }; }""")
    T.check("Zerfall: Glut und Asche entstehen und vergehen", tod["st"]["zerfall"] == 1 and tod["mx"] >= 10 and tod["st"]["teile"] == 0, tod)
    zz = pg.evaluate("""() => { __d100.reset(); const e = __d100.gegner('salamander', 70); __d100.tick(3); e.hp = 0; Z.killEnemy(e, { src: 'melee', dir: 1 }); __d100.tick(4);
      const cv = document.getElementById('cv'), c = cv.getContext('2d'); const mr = Math.random; let n = 0; Math.random = function () { n++; return 0.5; }; /* fester Wert: gleiche Verzweigungen in beiden Bildern */
      const z = []; try { for (const an of [false, true]) { Z.settings.detail100 = an; n = 0; Z.gfx.render(c, cv.width, cv.height, 0); z.push(n); } } finally { Math.random = mr; Z.settings.detail100 = true; }
      return z; }""")
    T.check("Aufglühen verbraucht keine Spiel-Zufallszahlen (gleich viele Math.random je Bild mit/ohne W100)", zz[0] == zz[1], zz)
    pg.evaluate("() => { Z.setGfx('preset', '0'); }"); warte(pg, "Z.gq && Z.gq.level === 0", 3000)
    lo = pg.evaluate("""() => { __d100.reset(); Z.detail100.reset(); const e = __d100.gegner('goblin', 70); Z.detail100.pruef.an = true; __d100.tick(40, true); const n = Z.detail100.pruef.augen.length / 5, gob = Z.detail100.pruef.augen.indexOf('#ffd23a') >= 0; /* 40 Bilder: Augen früherer Gefallener (W80) sind erloschen */
      e.hp = 0; Z.killEnemy(e, { src: 'melee', dir: 1 }); let mx = 0; for (let i = 0; i < 30; i++) { __d100.tick(1); mx = Math.max(mx, Z.detail100.stand().teile); } return { n, gob, mx, st: Z.detail100.stand() }; }""")
    T.check("Stufe 0: Augenpunkte ja, keine Teilchen, keine Fehler", lo["n"] >= 1 and lo["gob"] and lo["mx"] == 0 and lo["st"]["zerfall"] == 1 and lo["st"]["low"] and lo["st"]["f"] == 0, lo)
    pg.evaluate("() => { Z.setGfx('preset', '2'); }"); warte(pg, "Z.gq && Z.gq.level === 2", 3000)

    # ---------- 5) Leerlauf ----------
    pg.evaluate("Z.setGfx('preset', 2)")  # feste Stufe: unter Last schaltet „automatisch“ auf 0 – dort gibt es keine Gesten
    ge = pg.evaluate("""() => { __d100.reset(); Z.detail100.reset(); const e = __d100.gegner('goblin', 90); for (let i = 0; i < 20; i++) { __d100.still(e); __d100.tick(1); } __d100.still(e); for (let i = 0; i < 1800 && !Z.detail100.stand().gesten; i++) __d100.bild(1); return Z.detail100.stand().gesten; }""")
    T.check("Leerlauf: Gesten (umsehen, Waffe zurechtrücken)", ge >= 1, ge)
    pg.evaluate("() => { Z.settings.shake = 0; }")
    gr = pg.evaluate("""() => { __d100.reset(); Z.detail100.reset(); const e = __d100.gegner('goblin', 90); for (let i = 0; i < 20; i++) { __d100.still(e); __d100.tick(1); } __d100.still(e); for (let i = 0; i < 1800 && !Z.detail100.stand().gesten; i++) __d100.bild(1); return Z.detail100.stand().gesten; }""")
    T.check("Wackeln aus (Bewegung reduzieren): keine Gesten", gr == 0, gr)
    pg.evaluate("() => { Z.settings.shake = 1; }")

    # ---------- 6) Schalter ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.graphics(); }"); pg.wait_for_timeout(200)
    sw = pg.evaluate("() => { const i = document.querySelector('#modal [data-w100]'); if (!i) return null; const w97 = document.querySelector('#modal [data-w97]'); i.click(); const a = Z.settings.detail100; i.click(); return { a, b: Z.settings.detail100, nachW97: !!(w97 && w97.closest('label').nextElementSibling === i.closest('label')) }; }")
    T.check("Schalter „Gegner-Details“ in Grafik & Leistung (unter W97), schaltet", sw and sw["a"] is False and sw["b"] is True and sw["nachW97"], sw)
    pg.evaluate("() => Z.ui.close && Z.ui.close()")
    pg.evaluate("() => { Z.settings.detail100 = false; }")
    aus = pg.evaluate("""() => { __d100.reset(); Z.detail100.reset(); const e = __d100.gegner('goblin', 70); __d100.tick(3, true); const n = Z.detail100.pruef.augen.length;
      e.hp = 0; Z.killEnemy(e, { src: 'melee', dir: 1 }); __d100.tick(20); return { n, st: Z.detail100.stand() }; }""")
    T.check("aus: keine Augen, keine Teilchen, keine Gesten", aus["n"] == 0 and aus["st"]["teile"] == 0 and aus["st"]["teilchen"] == 0 and aus["st"]["gesten"] == 0, aus)
    pg.evaluate("() => { Z.settings.detail100 = true; Z.detail100.pruef.an = false; }")
    T.check("keine W100-Fehler", pg.evaluate("Z.detail100.stand().f") == 0)

    T.keine_seitenfehler()
    b.close()
T.ende()
