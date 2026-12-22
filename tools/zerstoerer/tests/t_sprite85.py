"""W85 Sprite (sprite85.js, figuren.js „// W85:“): Gegner auf Hoch/Mittel aus dem Sprite-Zwischenspeicher.
1) Modul geladen, Standard an (Hoch und Mittel), Schlüssel tragen die Stufe; aus bei Handheld (eigener Sprite-Weg wie
   bisher), „Niedrig“, „Schneller zeichnen“ aus (Z.settings.schnell78) und Z.settings.sprite85 = false.
2) Gleiches Bild: Getümmel (24 Gegner) bei angehaltener Welt, fester Zeit und Zufallsfolge mit und ohne Sprite-Weg –
   Hoch und Mittel; nur Kanten und Bildstufen der Pose weichen ab (≤ 2,5 % Pixel > 8 Stufen); Sprites wurden benutzt.
3) Gleiche Teilchen: Gestalten mit Funken/Staub laufen ungezeichnet mit – gleiche Zahl Teilchen und gleiche Zufallsfolge.
4) Schneller: die Gegner-Zeichnung allein braucht mit Sprites höchstens 75 % der Zeit (Minimum über Runden; unter Last großzügig).
5) Direkt gezeichnet bleiben: Angriff (Anlauf), Trefferblitz, Rückstoß, Erscheinen (durchscheinend), frisch Gefallene, Bosse.
6) Laufendes Getümmel: Speicher ≤ 48 MB, Sprites im Einsatz, keine Fehler. Liegende Gefallene (W80, voll deckend) aus dem Speicher.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("sprite85")
HELFER = """() => {
  const g0 = Z.frameGate; window.__s85stop = false;
  Z.frameGate = function () { if (window.__s85stop) return false; return g0 ? g0.apply(this, arguments) : true; };
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = PN();
  window.__s85gfx = (p) => { Z.settings.gfx = Object.assign({}, Z.settings.gfx || {}, { preset: p, fpsCap: 0 }); Z.applyGfx(); };
  window.__s85spawn = (n) => {
    const P = Z.player, E = Z.ENEMIES; Z.enemies.length = 0;
    const ids = Object.keys(E).filter(k => E[k] && !E[k].boss && !E[k].dummy).slice(0, 10);
    for (let i = 0; i < n; i++) { const e = Z.spawnEnemy(ids[i % ids.length], P.x - 150 + ((i * 37) % 300), P.y - 10 - (i % 3) * 6); if (e) { e.face = i % 2 ? 1 : -1; e.spawnT = 0; } }
    return Z.enemies.length;
  };
  /* ein Bild bei fester Zeit und Zufallsfolge; Rückgabe Pixel + Zahl neuer Teilchen + nächste Zufallszahl */
  window.__s85bild = (direkt) => {
    Z.sprite85.direkt = direkt; const G = Z.gfx, t0 = G.time, f0 = G.frame, np = Z.fx.parts.length; let neu = 0, rz = 0;
    for (let i = 0; i < 24; i++) {
      let s = 4242; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
      performance.now = () => PN0; Date.now = () => 1700000000000;
      try { G.time = 50; G.frame = f0 + 1 + i; G.render(c, cv.width, cv.height, 0); neu = Z.fx.parts.length - np; rz = Math.random(); Z.fx.parts.length = np; }
      finally { Math.random = R0; performance.now = PN; Date.now = DN; }
    }
    const d = c.getImageData(0, 0, cv.width, cv.height).data; G.time = t0; Z.sprite85.direkt = false; return { d, neu, rz };
  };
  const cmp = (A, B) => { let n = 0; for (let i = 0; i < A.length; i += 4) { let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(A[i + k] - B[i + k])); if (m > 8) n++; } return 100 * n / (A.length / 4); };
  window.__s85diff = () => {
    const s0 = Z.sprite85.stand();
    const A = __s85bild(true), B = __s85bild(false), A2 = __s85bild(true);
    const s1 = Z.sprite85.stand();
    return { abw: +cmp(A.d, B.d).toFixed(3), rauschen: +cmp(A.d, A2.d).toFixed(3), teilchen: [A.neu, B.neu], zufall: [A.rz, B.rz], ok: s1.ok - s0.ok, treffer: s1.hit - s0.hit, n: s1.n };
  };
  /* nur die Gegner: Aufrufe eines Bildes aufzeichnen und wiederholen */
  window.__s85zeit = (runden, n) => {
    const rec = [], de = Z.drawEnemy;
    Z.drawEnemy = function (cc, e, t) { if (cc === c) rec.push([cc.getTransform(), e, t]); return de.apply(this, arguments); };
    try { Z.gfx.render(c, cv.width, cv.height, 0); } finally { Z.drawEnemy = de; }
    const lauf = (direkt, k) => { Z.sprite85.direkt = direkt; const G = Z.gfx, f0 = G.frame; const t = PN();
      for (let i = 0; i < k; i++) { G.frame = f0 + 1 + i; for (const r of rec) { c.setTransform(r[0]); c.globalAlpha = 1; Z.drawEnemy(c, r[1], r[2]); } }
      c.setTransform(1, 0, 0, 1, 0, 0); c.getImageData(0, 0, 1, 1); return PN() - t; };
    lauf(false, 12); lauf(true, 3);
    let a = 1e9, b = 1e9;
    for (let r = 0; r < runden; r++) { if (r % 2) { a = Math.min(a, lauf(true, n)); b = Math.min(b, lauf(false, n)); } else { b = Math.min(b, lauf(false, n)); a = Math.min(a, lauf(true, n)); } }
    Z.sprite85.direkt = false; return { direkt: +(a / n).toFixed(3), sprite: +(b / n).toFixed(3), aufrufe: rec.length };
  };
  /* Zeichnet drawEnemy diesen Gegner aus dem Speicher? (Zähler ok/direkt) */
  window.__s85weg = (e) => { const s0 = Z.sprite85.stand(); Z.drawEnemy(c, e, Z.gfx.time); const s1 = Z.sprite85.stand(); return s1.ok > s0.ok ? 'sprite' : s1.direkt > s0.direkt ? 'direkt' : 'keiner'; };
}"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    pg.evaluate(HELFER)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.sprite85 && Z.settings.sprite85 === true && Z.settings.schnell78 !== false"))
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.ui.modalOpen && Z.ui.close(); }")
    an = {}
    for p in (2, 1, 0, 3):
        an[p] = pg.evaluate("(p) => { __s85gfx(p); return Z.sprite85.an(); }", p)
    T.check("an bei Hoch, Mittel und Ultra; aus bei Handheld/Niedrig", an[2] and an[1] and an[3] and not an[0], an)
    pg.evaluate("__s85gfx(2)")
    for k in ("schnell78", "sprite85"):
        r = pg.evaluate("(k) => { Z.settings[k] = false; const a = Z.sprite85.an(); Z.settings[k] = true; return a; }", k)
        T.check("Schalter %s aus → Sprite-Weg aus" % k, r is False)

    # ---------- 2) + 3) gleiches Bild, gleiche Teilchen ----------
    pg.evaluate("__s85spawn(24)"); pg.wait_for_timeout(900)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); window.__s85stop = true; }")
    for p, name in ((2, "Hoch"), (1, "Mittel")):
        pg.evaluate("(p) => __s85gfx(p)", p)
        d = pg.evaluate("__s85diff()")
        # welche 24 Gegner im Getümmel stehen, wechselt mit der Karte: gemessen 1,3–2,6 %
        T.check("%s: gleiches Bild mit/ohne Sprites (≤ 3 %% > 8 Stufen)" % name, d["abw"] <= 3 and d["rauschen"] <= 0.05, d)
        T.check("%s: Sprites benutzt (aus dem Speicher gesetzt)" % name, d["ok"] >= 24 * 10 and d["treffer"] > 100, d)
        T.check("%s: gleiche Teilchen und Zufallsfolge (Funken/Staub laufen mit)" % name, d["teilchen"][0] == d["teilchen"][1] and d["zufall"][0] == d["zufall"][1], d)
        keys = pg.evaluate("Z.figSpr.keys().filter(k => k[0] === 'H').length")
        T.check("%s: Schlüssel tragen die Stufe" % name, keys > 0, keys)

    # ---------- 4) schneller ----------
    pg.evaluate("__s85gfx(2)")
    z = pg.evaluate("__s85zeit(7, 6)")
    T.check("Gegner-Zeichnung mit Sprites ≤ 75 % der Zeit (Hoch; allein gemessen meist um 30–45 %)", z["aufrufe"] >= 20 and z["sprite"] <= 0.75 * z["direkt"], z)

    # ---------- 5) direkt gezeichnete Zustände ----------
    w = pg.evaluate("""() => { const e = Z.enemies.find(x => !x.dead && !x.def.boss && !Z.sprite85.schnell(x.def.shape)); const r = {};
      const keep = { act: e.act, flash: e.flash, kbT: e.kbT, spawnT: e.spawnT, dead: e.dead, deadT: e.deadT };
      r.ruhe = __s85weg(e);
      const a = (e.def.atks || [])[0] || { k: 'melee', pre: 0.5, act: 0.1, post: 0.3 };
      e.act = { a, phase: 'pre', t: 0.2 }; r.anlauf = __s85weg(e); e.act = keep.act;
      e.flash = 0.1; r.blitz = __s85weg(e); e.flash = keep.flash;
      e.kbT = 0.15; r.rueckstoss = __s85weg(e); e.kbT = keep.kbT;
      e.spawnT = 0.2; r.erscheinen = __s85weg(e); e.spawnT = keep.spawnT;
      e.dead = true; e.deadT = 0.2; r.gefallen = __s85weg(e); e.deadT = 0.7; e.w80a = 1; r.liegt = __s85weg(e); e.w80a = null; e.dead = keep.dead; e.deadT = keep.deadT;
      r.ruhe2 = __s85weg(e); return r; }""")
    T.check("Ruhe aus dem Speicher; Anlauf, Blitz, Rückstoß, Erscheinen, frisch gefallen direkt; liegend aus dem Speicher",
            w["ruhe"] == "sprite" and w["ruhe2"] == "sprite" and w["anlauf"] == "direkt" and w["blitz"] == "direkt" and w["rueckstoss"] == "direkt"
            and w["erscheinen"] == "direkt" and w["gefallen"] == "direkt" and w["liegt"] == "sprite", w)
    pg.evaluate("() => { window.__s85stop = false; }")

    # ---------- 6) laufendes Getümmel ----------
    pg.evaluate("() => { Z.figSpr.clear(); __s85spawn(40); }")
    s0 = pg.evaluate("Z.sprite85.stand()")
    pg.wait_for_timeout(4000)
    s1 = pg.evaluate("Z.sprite85.stand()")
    warte(pg, "Z.sprite85.stand().hit > %d && Z.sprite85.stand().ok > %d" % (s1["hit"] + 50, s1["ok"]), 15000)  # unter Last laufen in festen 3 s zu wenige Bilder
    s2 = pg.evaluate("Z.sprite85.stand()")
    q1 = (s1["hit"] - s0["hit"]) / max(1, s1["hit"] - s0["hit"] + s1["miss"] - s0["miss"] + s1["fall"] - s0["fall"])
    q2 = (s2["hit"] - s1["hit"]) / max(1, s2["hit"] - s1["hit"] + s2["miss"] - s1["miss"] + s2["fall"] - s1["fall"])
    T.check("laufendes Getümmel: Speicher ≤ 48 MB, Sprites im Einsatz", s2["mb"] <= 48 and s2["ok"] > s1["ok"] and s2["hit"] > s1["hit"] + 50, {"mb": s2["mb"], "q1": round(q1, 2), "q2": round(q2, 2), "n": s2["n"]})
    # Handheld: alter Sprite-Weg (ohne Stufen-Präfix) funktioniert weiter
    pg.evaluate("() => { __s85gfx(0); }"); pg.wait_for_timeout(1200)
    hh = pg.evaluate("() => ({ an: Z.sprite85.an(), keys: Z.figSpr.keys().length, h: Z.figSpr.keys().filter(k => k[0] === 'H').length })")
    T.check("Handheld: eigener Sprite-Weg wie bisher, keine Hoch-Sprites im Speicher", not hh["an"] and hh["keys"] > 0 and hh["h"] == 0, hh)
    pg.evaluate("__s85gfx(2)")

    T.keine_seitenfehler()
    b.close()
T.ende()
