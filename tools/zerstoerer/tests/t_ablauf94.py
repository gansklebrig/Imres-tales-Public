"""W94 Ablauf-Bugjagd (Interaktionen, Kampf, Abläufe): Funde des Interaktions-Fuzzers (fuzz94.js) als Regressionsprüfungen.
1) Blitzlauf der Erzpriesterin (Tempelsteg): die Bodenwelle suchte nur festen Fels – über den Planken (Kachel 8) lief sie
   unter Wasser (y 272 statt 240), und stand die Priesterin über Planken, lag auch das Warnband dort. Jetzt zählen Planken:
   alle Wellenstücke und das Warnband auf Standhöhe, Ezekiel auf der Planke wird getroffen. Gegenprobe ohne Planken-Option.
2) Flutkammer: wer rollend (12 px) ins tiefe Wasser fiel, bekam einen Rücksetzpunkt für 12 px Höhe; beim Rücksetzen richtet
   er sich auf 28 px auf → Beine 16 px im Boden (W90-Restfund „inSolid Keller nach Rolle“). Jetzt stehende Höhe.
3) Fuzzer (Saat fest, echte Bildschleife): Aufheben/Tauschen mitten in Aktionen, Truhen (Doppeldruck), Stationen, Türen,
   Gebietswechsel, Fenster mitten im Sprung, Tod (Überblendung/offenes Fenster), Todesfenster/„Gleich wieder los“, Koop,
   Bossphasen und Boss-Tod mit Spieler-Tod, Fähigkeiten-Spam, Gabe, Sprache, Grafikstufe, Größe – keine Funde
   (kein NaN, keine negativen LP, Fenster schließen, kein Hängen, keine doppelte Truhe, Spielstand gültiges JSON, Ton frei).
2b) Überblendung (Tür, Umkehren/Lager, Neustart): Benutzen wirkt erst im neuen Gebiet – vorher öffnete ein Druck an einer
   verfluchten Truhe ihr Fenster, das dann über dem schon geladenen Lager stand („Nehmen“ warf einen Fehler). Gegenprobe Schalter aus.
Keine Seitenfehler."""
import os
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, HIER

T = Pruefung("ablauf94")
FZ = open(os.path.join(HIER, "fuzz94.js"), encoding="utf-8").read()

# Bodenwelle auf dem Tempelsteg: Ezekiel auf einer Planke, Welle (Blitzlauf-Werte) Richtung Ezekiel, Spiel von Hand getaktet
WELLE = """([plank]) => { const P = Z.player, e = Z.boss, lv = Z.level, T = Z.TILE; if (!e) return null; Z.paused = true;
  let px = -1; for (let tx = 4; tx < lv.W - 4; tx++) if (lv.get(tx, 15) === 8 && lv.get(tx + 1, 15) === 8) { px = tx; break; }
  if (px < 0) return { keinePlanke: true };
  const zs = []; let hits = 0; const sh = Z.spawnHazard; Z.spawnHazard = function (o) { if (o.kind === 'zone') zs.push([o.x, o.y]); return sh.apply(this, arguments); };
  const h0 = Z.hurtPlayer; Z.hurtPlayer = function () { hits++; return h0.apply(this, arguments); };
  const X = px * T + T - P.w / 2; /* mitten auf dem Plankenpaar */
  Object.assign(P, { x: X, y: 240 - P.h, vx: 0, vy: 0, iframe: 0 }); Z.godMode = false; const t0 = Z.bossTeleList.length;
  /* Welle startet über der Planke (wie wenn die Priesterin darüber steht) */
  Z.bossPh.floorSweep(e, X + P.w / 2 + 10, -1, 200, { warn: 0.5, gap: 0.026, col: '#ffe080', m: 0.9, sfx: false, plank });
  const band = Z.bossTeleList.slice(t0).filter(t => t.k === 'band').map(t => t.y);
  for (let i = 0; i < 140; i++) { P.x = X; P.vx = 0; P.hp = Math.max(P.hp, 50); e.intro = 5; __z.step(1); }
  Z.hurtPlayer = h0; Z.spawnHazard = sh; Z.paused = false;
  return { band, ys: [...new Set(zs.map(z => z[1]))], n: zs.length, hits, fuesse: P.y + P.h,
           alt: Z.bossPh.floorAt(X + 6), neu: Z.bossPh.floorAt(X + 6, null, true) }; }"""

# Benutzen in der Überblendung (verfluchte Truhe vor den Füßen, Überblendung in ein anderes Gebiet, Benutzen nach 120 ms)
BLENDE = """(aus) => new Promise(res => { Z.blende.an.benutzen = !aus; Z.ui.close(); const P = Z.player, lv = Z.level, T = Z.TILE;
  Z.godMode = true; Z.enemies.length = 0;
  const p = Z.spawnPickup("cursed", P.x + P.w / 2, P.y + P.h, {}); /* verfluchte Truhe vor den Füßen */
  setTimeout(() => {
    let auf = false; const o0 = Z.ui.open; Z.ui.open = function () { auf = true; return o0.apply(this, arguments); };
    const ct = Z.ui.cursedChest; let cc = 0; if (ct) Z.ui.cursedChest = function () { cc++; return ct.apply(this, arguments); };
    Z.ui.fade(() => { Z.loadArea(lv.id === 'torhof' ? 'hallen' : 'torhof'); });
    setTimeout(() => { Z.input.pressed.use = true; }, 120);
    setTimeout(() => { Z.ui.open = o0; if (ct) Z.ui.cursedChest = ct; const r = { aus, cc, auf, modal: Z.ui.modalOpen, neu: Z.level !== lv, st: Z.blende.stand() }; Z.ui.close(); Z.blende.an.benutzen = true; res(r); }, 1200);
  }, 300); })"""

# echter Zug „blitzlauf“ (Bosszug erzwingen, Spiel von Hand getaktet)
ECHT = """() => { const P = Z.player, e = Z.boss; Z.paused = true; const zs = []; const sh = Z.spawnHazard;
  Z.spawnHazard = function (o) { if (o.kind === 'zone') zs.push([o.x, o.y]); return sh.apply(this, arguments); };
  Z.godMode = true; e.intro = 0; e.idle = 0; e.mv = null; e.nextMv = 'blitzlauf';
  for (let i = 0; i < 420 && zs.length < 30; i++) { if (!e.mv && !zs.length) e.nextMv = 'blitzlauf'; __z.step(1); }
  Z.spawnHazard = sh; Z.paused = false; Z.godMode = false;
  return { n: zs.length, ys: [...new Set(zs.map(z => z[1]))], mv: e.mv && (e.mv.id || e.mv.k) }; }"""

FLUT = """() => { const out = []; const T = Z.TILE, C = Z.PC;
  for (let sd = 1; sd < 40 && out.length < 2; sd++) { Z.ui.close(); Z.run.seed = sd * 7919; for (const a of ['hafen', 'verlies', 'keller']) { try { Z.loadArea(a); } catch (e) { continue; } Z.ui.close(); const lv = Z.level; if (!lv.flood || !lv.flood.size) continue;
    const P = Z.player; let hit = null;
    for (const k of lv.flood) { const tx = k % lv.W, ty = Math.floor(k / lv.W); if (lv.get(tx, ty) !== 6) continue;
      Object.assign(P, { h: 12, rollT: 0.2, x: tx * T + 2, y: ty * T - 3 }); P.lastSafe = null; const r = Z.flutSicher(P);
      if (r && P.lastSafe) { const L = P.lastSafe; const fuesse = L.y + C.H;
        hit = { a, sd, steckt: Z.bewegungsnetz.steckt({ x: L.x, y: L.y, w: P.w, h: C.H }, 0.5), alt: Z.bewegungsnetz.steckt({ x: L.x, y: fuesse - 12, w: P.w, h: C.H }, 0.5),
                boden: Z.world.solidT(lv.get(Math.floor((L.x + P.w / 2) / T), Math.floor(fuesse / T))) }; break; } }
    if (hit) out.push(hit); if (out.length >= 2) break; } }
  return out; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 960, 540)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { Z.meta.tut = true; Z.meta.runs = Math.max(Z.meta.runs | 0, 3); }")

    # ---------- 1) Blitzlauf über die Planken ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.loadArea('erzpriesterin'); Z.ui.close(); Z.player.x = 30 * Z.TILE; }")
    pg.wait_for_function("!!Z.boss", timeout=15000)
    neu = pg.evaluate(WELLE, [True])
    alt = pg.evaluate(WELLE, [False])
    T.check("Tempelsteg hat Planken über Wasser", neu and not neu.get("keinePlanke"), neu)
    T.check("Gegenprobe: ohne Planken-Option liegt der Boden unter Wasser (272)", alt and alt["alt"] == 272 and 272 in alt["ys"] and alt["band"] == [272], alt)
    T.check("Bodenwelle und Warnband auf den Planken (240), Ezekiel getroffen", neu and neu["neu"] == 240 and neu["ys"] == [240] and neu["band"] == [240] and neu["hits"] >= 1 and neu["fuesse"] == 240, neu)
    # Blitzlauf selbst benutzt die Planken-Option
    ech = pg.evaluate(ECHT)
    T.check("echter Blitzlauf der Priesterin: Wellenstücke nur auf Standhöhe 240", ech and ech["n"] >= 10 and ech["ys"] == [240], ech)

    # ---------- 2) Flutkammer-Rücksetzpunkt aus der Rolle ----------
    pg.evaluate("() => { Z.ui.close(); Z.paused = false; }")
    fl = pg.evaluate(FLUT)
    T.check("Flutkammern gefunden", len(fl) >= 1, fl)
    T.check("Rücksetzpunkt aus der Rolle: aufgerichtet frei, Füße auf Boden", fl and all(not x["steckt"] and x["boden"] for x in fl), fl)
    T.check("Gegenprobe: alte Höhe (12 px) hätte die Beine in den Boden gesetzt", fl and all(x["alt"] for x in fl), fl)

    # ---------- 2b) Kein Benutzen während der Überblendung ----------
    pg.evaluate("() => { Z.ui.close(); Z.loadArea('torhof'); Z.ui.close(); }")
    pg.wait_for_timeout(400)
    g = pg.evaluate(BLENDE, False)
    T.check("Überblendung: Benutzen an der verfluchten Truhe öffnet kein Fenster über dem neuen Gebiet", g["neu"] and not g["auf"] and not g["modal"] and g["cc"] == 0 and g["st"]["benutzen"] >= 1, g)
    pg.wait_for_timeout(300)
    g2 = pg.evaluate(BLENDE, True)
    T.check("Gegenprobe Schalter aus: Truhenfenster bleibt über dem neuen Gebiet offen", g2["neu"] and g2["cc"] == 1 and g2["modal"], g2)
    T.check("nach der Überblendung wirkt Benutzen wieder", not pg.evaluate("Z.blende.stand().offen"))

    # ---------- 3) Interaktions-Fuzzer ----------
    pg.evaluate("() => { Z.ui.close(); Z.loadArea('torhof'); Z.ui.close(); }")
    pg.evaluate(FZ)
    funde = []
    for saat, gott in ((9401, True), (9402, False), (9403, False)):
        r = pg.evaluate("(c) => __f94.lauf(c)", {"saat": saat, "n": 28, "frisch": True, "gott": gott})
        funde += [(saat, f["t"], str(f.get("e", ""))[:160], f.get("verlauf")) for f in r["funde"]]
        print("  Saat %d: %d Schritte, Aktionen %d Arten, Gebiete %s" % (saat, r["schritte"], len(r["abd"]), sorted(r["gebiete"])))
    T.check("Fuzzer (3 × 28 Aktionen): keine Funde", not funde, funde[:4])
    T.check("Spiel läuft danach weiter (Fenster zu, nicht pausiert)", pg.evaluate("() => { for (let i = 0; i < 5 && Z.ui.modalOpen && !Z.ui.noEsc; i++) Z.ui.close(); return !!Z.level && (!Z.paused || Z.ui.modalOpen); }"))
    # Spielstand lädt nach dem Fuzzer wieder
    pg.reload(); pg.wait_for_function("window.Z && Z.ui && window.__z && Z.meta", timeout=60000)
    T.check("Spielstand lädt wieder", pg.evaluate("() => !!Z.meta && typeof Z.meta.runs === 'number' && !!Z.settings"))

    T.keine_seitenfehler()
    b.close()
T.ende()
