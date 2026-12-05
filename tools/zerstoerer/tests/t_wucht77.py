"""W77 Wucht (wucht77.js): Spielgefühl im Kampf.
1) Schlussschlag: fällt der letzte wache Gegner einer Gruppe (≥ 2 Kills binnen 8 s) oder ein Elite → Zähler, Zeitlupe (≤ 0,25)
   erst nach der Trefferpause, Glutzerfall-Funken; nicht, solange noch ein wacher Gegner nah ist; Abklingzeit 1,2 s.
2) Krit: Glanzstern am Treffer, ein gewöhnlicher Treffer legt keinen an.
3) Boss-Treffer (schwer): Zoom-Puls als CSS-Transformation des Spielfelds, danach wieder ohne Stil.
4) Schalter „Kampfwucht“/„Zoom-Puls“ schalten ab; „Bewegung reduzieren“: kein Zoom, keine Zeitlupe, Glanz bleibt.
5) Einstellungen zeigen den Abschnitt „Kampfwucht“; Online-Gast: nichts; Schichten außen an hitEnemy/killEnemy.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("wucht77")
# Gruppe um Ezekiel: n Goblins rechts von ihm, wach, ohne eigene Angriffe
GRUPPE = """(a) => { const [n, elite, neu] = a; const P = Z.player; Z.enemies.length = 0; if (neu !== false) Z.wucht77.reset(); P.face = 1;
  const px = P.x + P.w / 2, gy = P.y + P.h;
  window.__es = []; for (let i = 0; i < n; i++) { const e = Z.spawnEnemy('goblin', px + 26 + i * 22, gy, {}); e.aware = true; e.spawnT = 0; e.sleep = false;
    e.elite = !!(elite && i === n - 1); e.cd = 99; __es.push(e); } return Z.enemies.length; }"""
# tötet Gegner i und verfolgt 40 echte Bilder lang Trefferpause und Zeitlupe
TOETEN = """(i) => new Promise(res => { for (let k = Z.enemies.length - 1; k >= 0; k--) if (__es.indexOf(Z.enemies[k]) < 0) Z.enemies.splice(k, 1); /* nur die Prüfgruppe: zwischendurch aufgetauchte Gegner (Hinterhalt, Ereignis) stören sonst */
  const s0 = Z.wucht77.stand().schluss, p0 = Z.fx.parts.length; Z.hitEnemy(__es[i], 99999, { src: 'melee', wallOk: true, dir: 1 });
  const parts = Z.fx.parts.length - p0; let n = 0, minSlow = 1, slowInStop = false;
  function r() { n++; const s = Z.fx.slow > 0 ? Z.fx.slow : 1; if (s < minSlow) minSlow = s; if (Z.fx.hitstop > 0 && Z.fx.slow > 0 && Z.fx.slow < 0.25) slowInStop = true;
    if (n < 40) requestAnimationFrame(r); else res({ schluss: Z.wucht77.stand().schluss - s0, minSlow, slowInStop, parts, st: Z.wucht77.stand() }); }
  requestAnimationFrame(r); })"""
ZOOM = """() => new Promise(res => { const e = __es[0]; e.def = Object.assign({}, e.def, { boss: true }); e.hp = e.hpMax = 5000;
  const cv = document.getElementById('cv'); let maxS = 1, n = 0;
  Z.hitEnemy(e, 10, { src: 'melee', wallOk: true, dir: 1, heavy: true });
  function r() { n++; const m = /scale\\(([\\d.]+)\\)/.exec(cv.style.transform || ''); if (m) maxS = Math.max(maxS, +m[1]);
    if (n < 50) requestAnimationFrame(r); else res({ maxS, rest: cv.style.transform, st: Z.wucht77.stand() }); }
  requestAnimationFrame(r); })"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen (Z.wucht77), Schalter standardmäßig an", pg.evaluate("!!Z.wucht77 && Z.settings.wucht77 === true && Z.settings.zoom77 === true"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schichten an hitEnemy und killEnemy, außen gehalten",
            "w77-wucht" in l.get("hitEnemy", {}).get("schichten", []) and "w77-wucht" in l.get("killEnemy", {}).get("schichten", [])
            and l["hitEnemy"]["aussen"] and l["killEnemy"]["aussen"], {k: l.get(k) for k in ("hitEnemy", "killEnemy")})
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); }")

    # 1) Schlussschlag
    pg.evaluate(GRUPPE, [3, False])
    k1 = pg.evaluate(TOETEN, 0)
    T.check("erster Kill einer Gruppe (Nachbarn wach): kein Schlussschlag", k1["schluss"] == 0, k1)
    pg.wait_for_timeout(200)
    k2 = pg.evaluate(TOETEN, 1)
    T.check("zweiter Kill, ein wacher Gegner bleibt nah: kein Schlussschlag", k2["schluss"] == 0, k2)
    pg.wait_for_timeout(1300)
    k3 = pg.evaluate(TOETEN, 2)
    T.check("letzter Gegner der Gruppe: Schlussschlag mit Glutzerfall", k3["schluss"] == 1 and k3["st"]["zerfall"] >= 1, k3)
    T.check("Schlussschlag-Zeitlupe (≤ 0,25) – erst nach der Trefferpause", k3["minSlow"] <= 0.25 and not k3["slowInStop"], k3)
    pg.wait_for_timeout(1300)
    k4 = pg.evaluate("""(G) => { const G2 = eval(G);
      G2([2, false]); const s0 = Z.wucht77.stand().schluss; Z.hitEnemy(__es[0], 99999, { src: 'melee', wallOk: true, dir: 1 }); Z.hitEnemy(__es[1], 99999, { src: 'melee', wallOk: true, dir: 1 });
      G2([2, false, false]); Z.hitEnemy(__es[0], 99999, { src: 'melee', wallOk: true, dir: 1 }); Z.hitEnemy(__es[1], 99999, { src: 'melee', wallOk: true, dir: 1 });
      return [Z.wucht77.stand().schluss - s0, Z.wucht77.stand()]; }""", GRUPPE)
    T.check("Abklingzeit: zwei Gruppen unmittelbar hintereinander → ein Schlussschlag", k4[0] == 1, k4)
    pg.evaluate(GRUPPE, [3, True])
    pg.wait_for_timeout(1300)
    k5 = pg.evaluate(TOETEN, 2)
    T.check("Elite fällt (andere noch wach): Schlussschlag zählt als Elite", k5["schluss"] == 1 and k5["st"]["elite"] >= 1, k5)

    # 2) Krit-Glanz
    pg.evaluate(GRUPPE, [2, False])
    g = pg.evaluate("""() => { const e = __es[0]; e.hp = e.hpMax = 9999; const a = Z.wucht77.stand().krit;
      Z.hitEnemy(e, 5, { src: 'melee', wallOk: true, dir: 1 }); const n1 = Z.wucht77.sterne().length;
      Z.hitEnemy(e, 5, { src: 'melee', wallOk: true, dir: 1, crit: true }); const s = Z.wucht77.sterne();
      return { n1, n2: s.length, krit: Z.wucht77.stand().krit - a, x: s.length ? Math.round(s[0].x - (e.x + e.w / 2)) : null }; }""")
    T.check("gewöhnlicher Treffer: kein Glanzstern", g["n1"] == 0, g)
    T.check("Krit: Glanzstern am Ziel", g["n2"] == 1 and g["krit"] == 1 and g["x"] == 0, g)
    T.check("Glanzstern verglimmt (≤ 0,2 s)", warte(pg, "Z.wucht77.sterne().length === 0", 1500))

    # 3) Boss-Zoom-Puls
    pg.evaluate(GRUPPE, [1, False])
    z = pg.evaluate(ZOOM)
    T.check("schwerer Boss-Treffer: Zoom-Puls (1,01–1,04), danach ohne Stil", 1.01 <= z["maxS"] <= 1.04 and z["rest"] == "" and z["st"]["zoom"] == 1, z)

    # 4) Schalter
    pg.evaluate("() => { Z.settings.wucht77 = false; }")
    pg.evaluate(GRUPPE, [2, True])
    pg.wait_for_timeout(1300)
    pg.evaluate(TOETEN, 0)
    k6 = pg.evaluate(TOETEN, 1)
    g2 = pg.evaluate("() => { const e = Z.spawnEnemy('goblin', Z.player.x + 30, Z.player.y + Z.player.h, {}); e.aware = true; e.hp = e.hpMax = 9999; Z.hitEnemy(e, 5, { src: 'melee', wallOk: true, crit: true, dir: 1 }); return Z.wucht77.sterne().length; }")
    T.check("Schalter „Kampfwucht“ aus: kein Schlussschlag, kein Glanz", k6["schluss"] == 0 and g2 == 0, (k6, g2))
    pg.evaluate("() => { Z.settings.wucht77 = true; Z.settings.zoom77 = false; }")
    pg.evaluate(GRUPPE, [1, False])
    z2 = pg.evaluate(ZOOM)
    T.check("Schalter „Zoom-Puls“ aus: kein Zoom", z2["maxS"] == 1 and z2["st"]["zoom"] == 0, z2)
    pg.evaluate("() => { Z.settings.zoom77 = true; }")

    # 5) Einstellungen
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.settings(); }")
    pg.wait_for_timeout(300)
    u = pg.evaluate("() => { const b = document.querySelector('#modal .w77-wucht'); return b ? b.querySelectorAll('input[data-w77]').length : 0; }")
    T.check("Einstellungen: Abschnitt „Kampfwucht“ mit zwei Schaltern", u == 2, u)
    pg.evaluate("() => { const c = document.querySelector('#modal input[data-w77=\"zoom77\"]'); c.checked = false; c.onchange(); }")
    T.check("Schalter speichert die Einstellung", pg.evaluate("Z.settings.zoom77 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst')).zoom77 === false"))
    pg.evaluate("() => { const c = document.querySelector('#modal input[data-w77=\"zoom77\"]'); c.checked = true; c.onchange(); Z.ui.close(); }")

    # Online-Gast: nichts
    og = pg.evaluate("""() => { const S0 = Z.online && Z.online.S; if (!S0) return 'ohne'; const r0 = S0.role, p0 = S0.playing; S0.role = 'guest'; S0.playing = true;
      try { const e = Z.spawnEnemy('goblin', Z.player.x + 30, Z.player.y + Z.player.h, {}); e.aware = true; e.hp = e.hpMax = 9999; const a = Z.wucht77.stand().krit;
        Z.hitEnemy(e, 5, { src: 'melee', wallOk: true, crit: true, dir: 1 }); return Z.wucht77.stand().krit === a; } finally { S0.role = r0; S0.playing = p0; } }""")
    T.check("Online-Gast: keine Wucht-Effekte", og is True or og == "ohne", og)

    # „Bewegung reduzieren“
    pr = T.seite(b, "r", 860, 412, reduced_motion="reduce")
    zum_lager(pr); lauf_starten(pr)
    pr.evaluate("() => { __z.god(true); }")
    T.check("Bewegung reduzieren erkannt", pr.evaluate("Z.wucht77.stand().ruhig"))
    pr.evaluate(GRUPPE, [2, False])
    pr.evaluate(TOETEN, 0)
    r2 = pr.evaluate(TOETEN, 1)
    T.check("Bewegung reduzieren: Schlussschlag ohne Zeitlupe (Funken bleiben)", r2["schluss"] == 1 and r2["minSlow"] > 0.25 and r2["st"]["zerfall"] >= 1, r2)
    pr.evaluate(GRUPPE, [1, False])
    z3 = pr.evaluate(ZOOM)
    T.check("Bewegung reduzieren: kein Zoom-Puls", z3["maxS"] == 1, z3)

    T.keine_seitenfehler()
    b.close()
T.ende()
