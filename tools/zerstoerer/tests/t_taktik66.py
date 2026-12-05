"""W66 Taktik (taktik66.js): Gegner kämpfen als Gruppe. Prüft auf einer frei gelegten ebenen Prüfstrecke im ersten Gebiet (30 Kacheln): fünf wache Goblins
um den stehenden Ezekiel – nie mehr als 2 Nahkampf-Angriffe zugleich (Reigen), Wartende halten Abstand, Züge wechseln;
abschaltbar (Z.taktik66.an = false: keine Züge/Wartenden); Duergar halten höchstens 2 Züge; Goblin mit
wenig Leben flieht mit „Hilfe!“ und entfernt sich, ein schlafender Nachbar in Sichtweite wacht mit Reaktionszeit ≥ 0,45 s
auf; Fernkämpfer in der Ecke duckt sich ≥ 0,3 s und springt über Ezekiel; jeder Nahkampf-Angriff behält sein Ausholen (Vorwarnung ≥ 0,2 s wie in gegner.js); Schicht sitzt außen an
updateEnemies/hitEnemy; Online-Gast rechnet nichts. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

# ebene Prüfstrecke: um Ezekiel 30 Kacheln Boden mit 5 Kacheln Luft freilegen (Wände an den Enden), Ezekiel in die Mitte
EBENE = """() => { const W = Z.world, T = Z.TILE, lv = W.lv, P = Z.player; if (!lv || !lv.set) return null;
  const cx = Math.max(18, Math.min(lv.W - 19, Math.floor((P.x + P.w / 2) / T))), ty = Math.max(7, Math.min(lv.H - 3, Math.floor((P.y + P.h + 1) / T)));
  for (let tx = cx - 16; tx <= cx + 16; tx++) { const rand = Math.abs(tx - cx) === 16;
    lv.set(tx, ty, 1); lv.set(tx, ty + 1, 1); for (let k = 1; k <= 5; k++) lv.set(tx, ty - k, rand ? 1 : 0); }
  if (Z.props) Z.props.length = 0; if (Z.hazards) Z.hazards.length = 0;
  P.x = cx * T + T / 2 - P.w / 2; P.y = ty * T - P.h; P.vx = P.vy = 0; return { cx, ty, W: lv.W }; }"""

TRUPP = """(a) => { const [ids, an, seiten] = a; const P = Z.player; Z.enemies.length = 0; Z.taktik66.an = an;
  for (const k in Z.taktik66.stat) Z.taktik66.stat[k] = 0;
  const px = P.x + P.w / 2, gy = P.y + P.h;
  ids.forEach((id, i) => { const e = Z.spawnEnemy(id, px + seiten[i] * (60 + i * 18), gy, {}); e.aware = true; e.spawnT = 0; e.alertT = 0; e.sleep = false; e.watch = false; e.elite = false; });
  return Z.enemies.length; }"""

# n Schritte rechnen, Ezekiel steht still (Gott-Modus); zählt gleichzeitige Nahkampf-Angriffe (Ausholen/Schlag mit Trefferbox)
LAUF = """(n) => { const P = Z.player; let maxZ = 0, summe = 0, proben = 0, minPre = 9, abst = [];
  const gesehen = new Set();
  for (let i = 0; i < n; i++) { P.vx = 0; P.hp = P.hpMax; __z.step(1);
    let z = 0; for (const e of Z.enemies) { if (e.dead) continue;
      if (e.act && Z.taktik66.nah(e.act.a) && (e.act.phase === 'act' || (e.act.phase === 'pre' && e.act.t > 0.03))) { z++;
        if (!gesehen.has(e.act)) { gesehen.add(e.act); minPre = Math.min(minPre, e.act.a.pre); } } }
    maxZ = Math.max(maxZ, z); summe += z; proben++;
    if (i % 10 === 0) for (const e of Z.enemies) if (!e.dead && e._t66 && e._t66.dabei && !e._t66.zug) abst.push(Math.abs(e.x + e.w / 2 - (P.x + P.w / 2))); }
  return { maxZ, mittel: summe / proben, minPre, abst: abst.length ? abst.reduce((s, v) => s + v, 0) / abst.length : 0, nAbst: abst.length,
    stat: Object.assign({}, Z.taktik66.stat), lebend: Z.enemies.filter(e => !e.dead).length }; }"""

T = Pruefung("taktik66")
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "t")
    zum_lager(pg)
    T.check("Modul geladen (Z.taktik66, Z.t66.darf/weg)", pg.evaluate("!!Z.taktik66 && Z.t66 === Z.taktik66 && typeof Z.t66.darf === 'function' && typeof Z.t66.weg === 'function'"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schichten außen an updateEnemies (Zugvergabe) und hitEnemy (Flucht)",
            "w66taktik" in l.get("updateEnemies", {}).get("schichten", []) and "w66flucht" in l.get("hitEnemy", {}).get("schichten", [])
            and l["updateEnemies"]["aussen"] and l["hitEnemy"]["aussen"], {k: l.get(k) for k in ("updateEnemies", "hitEnemy")})
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); }")
    eb = pg.evaluate(EBENE)
    T.check("ebene Bodenstrecke gefunden", eb is not None, eb)
    gob = ["goblin", "goblin", "goblin", "goblin", "goblinSchlaeger"]
    seiten = [1, 1, -1, 1, -1]
    erg = {}
    for an in (True, False):
        pg.evaluate(EBENE)
        pg.evaluate(TRUPP, [gob, an, seiten])
        erg[an] = pg.evaluate(LAUF, 1800)
    a, o = erg[True], erg[False]
    T.check("Reigen: nie mehr als 2 Goblin-Nahkampfangriffe zugleich", a["maxZ"] <= 2, a)
    T.check("Wartende halten Abstand (Ø ≥ 40 px), Züge wechseln, gesperrte Schläge", a["nAbst"] > 20 and a["abst"] >= 40 and a["stat"]["zuege"] >= 4 and a["stat"]["gesperrt"] > 0, a)
    T.check("abschaltbar (Z.taktik66.an = false): keine Züge, keine Wartenden – Verhalten wie vorher", o["stat"]["zuege"] == 0 and o["nAbst"] == 0 and o["stat"]["gesperrt"] == 0, (o, a))
    T.check("Vorwarnung unverändert: jedes Ausholen ≥ 0,2 s", a["minPre"] >= 0.2, a["minPre"])
    # Duergar: geordnet, höchstens 2 zugleich, kein Tänzeln (Wartende stehen still auf ihrem Platz)
    pg.evaluate(EBENE)
    pg.evaluate(TRUPP, [["duergar", "duergar", "duergar", "duergar"], True, [1, 1, 1, -1]])
    d = pg.evaluate(LAUF, 1800)
    T.check("Duergar: höchstens 2 Angriffe zugleich", d["maxZ"] <= 2, d)
    # Flucht und Hilferuf
    pg.evaluate(EBENE)
    pg.evaluate(TRUPP, [["goblin", "goblin"], True, [1, 1]])
    f = pg.evaluate("""() => { const P = Z.player, e = Z.enemies[0], px = P.x + P.w / 2;
      const s = Z.spawnEnemy('goblin', px - 120, P.y + P.h, {}); s.sleep = true; s.aware = false; s.spawnT = 0;
      __z.step(5); const x0 = Math.abs(e.x + e.w / 2 - px);
      e.hp = Math.ceil(e.hpMax * 0.35); Z.hitEnemy(e, Math.ceil(e.hpMax * 0.1), {});
      const fl = !!(e._t66 && e._t66.flieh > 0), wach0 = !!s.aware, rz = s.alertT || 0;
      let xmax = 0, steh = 0, sx = e.x;
      for (let i = 0; i < 240; i++) { P.vx = 0; P.hp = P.hpMax; __z.step(1);
        if (!e.dead) xmax = Math.max(xmax, Math.abs(e.x + e.w / 2 - px));
        if (i % 30 === 29) { if (i > 30 && e._t66 && e._t66.flieh > 0 && Math.abs(e.x - sx) < 4) steh++; sx = e.x; } } /* erste halbe Sekunde: Umdrehen und Anlauf */
      return { fl, x0, xmax, steh, hops: Z.taktik66.stat.fluchtHop || 0, x1: Math.abs(e.x + e.w / 2 - px), dead: e.dead, wach0, rz, wach: !!s.aware, schlaf: !!s.sleep, stat: Object.assign({}, Z.taktik66.stat) }; }""")
    # W77: gemessen wird der größte Abstand während der Flucht (nach 2,2–3 s Flucht kehrt er planmäßig zurück) – und dass er nicht
    # auf der Stelle rennt (früher schob ihn der nachrückende Kamerad im Weg bis zu 2 s zurück; jetzt hüpft er darüber)
    T.check("Goblin mit wenig Leben flieht (einmal) und entfernt sich", f["fl"] and f["stat"]["flucht"] == 1 and (f["dead"] or f["xmax"] > f["x0"] + 60), f)
    # Festlauf-Schutz: kommt er 0,4 s nicht voran, gibt er die Flucht auf – höchstens ein Messfenster (0,5 s) ohne Fortschritt
    T.check("Flüchtender rennt nicht auf der Stelle (Kamerad im Weg → drüber, sonst Flucht aufgeben)", f["dead"] or f["steh"] <= 1, f)
    T.check("Hilferuf weckt den schlafenden Nachbarn mit Reaktionszeit ≥ 0,45 s", f["wach0"] and f["rz"] >= 0.45 and not f["schlaf"] and f["stat"]["ruf"] >= 1, f)
    # Fernkämpfer in der Ecke: duckt sich (Vorwarnung) und springt über Ezekiel auf die andere Seite
    pg.evaluate(EBENE)
    h = pg.evaluate("""() => { const P = Z.player, T = Z.TILE; Z.enemies.length = 0; for (const k in Z.taktik66.stat) Z.taktik66.stat[k] = 0;
      const lv = Z.world.lv, cx = Math.floor((P.x + P.w / 2) / T), wand = (cx + 16) * T;
      const e = Z.spawnEnemy('goblinBogen', wand - 8, P.y + P.h, {}); e.aware = true; e.spawnT = 0; e.alertT = 0; e.sleep = false; e.watch = false; e.elite = false;
      P.x = wand - 40 - P.w / 2; const seite0 = Math.sign(e.x - P.x); let duck = -1, warn = 0;
      for (let i = 0; i < 240; i++) { P.vx = 0; P.hp = P.hpMax; __z.step(1);
        if (duck < 0 && e._t66 && e._t66.hop > 0) duck = i;
        if (duck >= 0 && !warn && Z.taktik66.stat.sprung) warn = (i - duck) / 60; }
      return { seite0, seite1: Math.sign(e.x - P.x), duck, warn, stat: Object.assign({}, Z.taktik66.stat), dead: e.dead }; }""")
    T.check("Fernkämpfer in der Ecke springt nach sichtbarem Ducken (≥ 0,3 s) über Ezekiel", h["stat"]["sprung"] >= 1 and h["warn"] >= 0.3 and h["seite1"] == -h["seite0"], h)
    # Online-Gast: keine Rechnung (Zustände werden gelöscht)
    g = pg.evaluate("""() => { const S0 = Z.online && Z.online.S; if (!S0) return 'ohne'; const r0 = S0.role, p0 = S0.playing;
      S0.role = 'guest'; S0.playing = true; let leer = true;
      try { Z.updateEnemies(1 / 60); leer = Z.enemies.every(e => !e._t66) && Z.t66.weg(Z.enemies[0] || { def: {} }, 0.016, Z.player, 10, 10, 1, 1) === null; }
      finally { S0.role = r0; S0.playing = p0; } return leer; }""")
    T.check("Online-Gast: keine Taktik-Rechnung", g is True or g == "ohne", g)
    T.keine_seitenfehler()
    b.close()
T.ende()
