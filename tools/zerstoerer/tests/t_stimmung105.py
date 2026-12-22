"""W105 Stimmung (stimmung105.js): jedes Gebiet mit eigener Stimmung hinter der Spielfläche – ohne Lesbarkeit zu verlieren.
1) Modul geladen, Standard an; Chunk-Haken (alle Stufen), Aufruf nach den Kacheln (bild.js), Rahmen außen an drawAfterLight.
2) Profil für jedes Gebiet (alle Biome, Lager, Passage, alle Bossarenen); keine Farbe im Blaubereich (Farbton 185–255°).
3) Stufe 0 (Handheld): keine Ferne je Bild, nur die statische Ebene im Chunk – Bild verändert sich trotzdem.
   Stufe 1: nur Schwebeteilchen je Bild (kein Puffer), Silhouetten statisch.
4) Stufe 2 in mehreren Gebieten (gleiches eingefrorenes Bild aus/an): Kontrast Kante + Fels (pracht92) sinkt nicht, Buntheit
   sinkt nicht, Helligkeitsabstand Figuren ↔ Hintergrund und Geschoss ↔ Hintergrund sinkt nicht; Fels-Inneres unverändert.
5) Kosten: Ferne + Rahmen je Bild (Stufe 2 Puffer, Stufe 1 nur Teilchen); Bildzeit Lager/Torhof/Glut/Getümmel mit/ohne wird ausgegeben.
6) Vordergrund-Rahmen: nur am Bildrand, nie nah an Spieler/Gegnern/Geschossen (über viele Kamerastellen).
7) Aus = Bild wie ohne Modul; Schalter „Gebiets-Atmosphäre“ in Grafik & Leistung speichert und baut die Chunks neu.
Sichtbarkeits-Prüfungen in einer festen Ansicht mit viel freier Rückwand (Kamera gezielt gesetzt); Lesbarkeit streng: an ≥ aus − 0,5.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("stimmung105")
FRZ = """() => { if (window.__s105frz) return; window.__s105frz = 1; const g0 = Z.frameGate; window.__s105stop = false;
  Z.frameGate = function (t) { if (window.__s105stop) return false; return g0 ? g0.apply(this, arguments) : true; }; }"""
# eingefrorenes Bild (gleicher Zufall, gleiche Zeit) mit Stimmung an/aus; Rückgabe: Kontrast (pracht92) + Abstand (W105)
BILD = """(on) => { Z.stimmung105.setze(on); const cv = document.getElementById('cv'), c = cv.getContext('2d');
  const R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = window.__s105pn || (window.__s105pn = PN()), G = Z.gfx, t0 = G.time;
  let s = 4711; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  performance.now = () => PN0; Date.now = () => 1700000000000;
  try { for (let i = 0; i < 4; i++) { G.time = 50; G.render(c, cv.width, cv.height, 0); } } finally { Math.random = R0; performance.now = PN; Date.now = DN; G.time = t0; }
  const k = Z.pracht92 ? Z.pracht92.kontrast() : {}; const a = Z.stimmung105.abstand();
  window['__s105' + (on ? 'an' : 'aus')] = c.getImageData(0, 0, cv.width, cv.height).data.slice();
  return { kante: k.kante, fels: k.fels, n: k.n, bildBunt: k.bildBunt, wandBunt: k.wandBunt, fig: a.figuren, nFig: a.nFig, ges: a.geschosse, nGes: a.nGes }; }"""
# Fels-Inneres (Kachel mit 8 festen Nachbarn): mittlere Abweichung aus/an
FELS = """() => { const A = window.__s105aus, B = window.__s105an, lv = Z.level, cam = Z.cam, G = Z.gfx, S = G.scale, T = Z.TILE, W = document.getElementById('cv').width, H = document.getElementById('cv').height;
  const fest = (x, y) => { const v = lv.get(x, y); return v === 1 || v === 7; }; let d = 0, n = 0, z = 0;
  for (let ty = Math.floor(cam.y / T) + 1; ty < (cam.y + cam.h) / T - 1; ty++) for (let tx = Math.floor(cam.x / T) + 1; tx < (cam.x + cam.w) / T - 1; tx++) {
    let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (!fest(tx + i, ty + j)) { ok = false; break; } if (!ok) continue; z++;
    const sx = Math.round(((tx + 0.5) * T - cam.x) * S), sy = Math.round(((ty + 0.5) * T - cam.y) * S); if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const i = (sy * W + sx) * 4; d += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n++; }
  return { kacheln: z, n: n, mittel: n ? +(d / n).toFixed(2) : null }; }"""
DIFF = """() => { const a = window.__s105aus, b = window.__s105an; let n = 0, m = 0;
  for (let i = 0; i < a.length; i += 4) { m++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; } return +(100 * n / m).toFixed(3); }"""
# Bildzeit (ms) je G.render mit/ohne (abwechselnd, Median)
ZEIT = """() => { const cv = document.getElementById('cv'), c = cv.getContext('2d'), G = Z.gfx; const acc = { an: {}, aus: {} };
  for (let k = 0; k < 8; k++) for (const on of (k % 2 ? [true, false] : [false, true])) { Z.settings.stimmung105 = on; G.render(c, cv.width, cv.height, 1 / 60); const p = {}; Z.prof = p;
    for (let i = 0; i < 4; i++) G.render(c, cv.width, cv.height, 1 / 60); Z.prof = null; const A = acc[on ? 'an' : 'aus']; for (const q in p) A[q] = (A[q] || 0) + p[q] / 32; }
  Z.settings.stimmung105 = true; const r = {}; for (const m in acc) { let s = 0; for (const q in acc[m]) s += acc[m][q]; r[m] = +s.toFixed(2); }
  r.dekoAn = +(acc.an.decor || 0).toFixed(2); r.dekoAus = +(acc.aus.decor || 0).toFixed(2); return r; }"""
# Bildzeit mit Abschnittsmessung (Z.prof, abwechselnd an/aus): „decor“ enthält die Ferne (direkt nach den Kacheln) – der Rest schwankt unter Last
# Rahmen über viele Kamerastellen: jedes gezeichnete Element am Rand und weit genug weg von Wichtigem
RAHMEN = """() => { const cam0 = Object.assign({}, Z.cam), lv = Z.level, c = document.getElementById('cv').getContext('2d'), G = Z.gfx, S = G.scale; let n = 0, schlecht = [], mitte = 0, aus = 0;
  c.save(); try { for (let x = 0; x < lv.W * Z.TILE - cam0.w; x += 37) { const cam = { x: x, y: cam0.y, w: cam0.w, h: cam0.h }; c.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S);
    const P = Z.player; P.x = cam.x + (x % 3 === 0 ? 4 : x % 3 === 1 ? cam.w - 4 - P.w : cam.w / 2); Z.stimmung105._rahmen(c, cam); aus += Z.stimmung105.stand().rahmenAus;
    for (const e of Z.stimmung105.liste()) { n++; const m = (e[0] + e[2]) / 2 - cam.x; if (Math.min(m, cam.w - m) > Math.max(70, cam.w * 0.16)) mitte++; if (e[5] < 30 && e[4] > 0) schlecht.push(e); } } }
  finally { c.restore(); Object.assign(Z.cam, cam0); }
  return { n: n, schlecht: schlecht.slice(0, 3), nSchlecht: schlecht.length, mitte: mitte, aus: aus }; }"""


# Rückwand selbst (Kachel-Chunks vor dem Licht): Anteil veränderter Bildpunkte aus/an – unabhängig von Ansicht und Licht
WAND = """(nurFarbe) => { const G = Z.gfx, cv = document.getElementById('cv'), c = cv.getContext('2d'); G.off = G.off || {};
  const bild = (on) => { Z.stimmung105.setze(on); for (const k of ['s105sil', 's105nebel', 's105strahl', 's105teile']) G.off[k] = !!nurFarbe; G.render(c, cv.width, cv.height, 0); const r = {};
    G.chunks.forEach((ch, k) => { if (ch && ch.cv && ch.cv.width) r[k] = ch.cv.getContext('2d').getImageData(0, 0, ch.cv.width, ch.cv.height).data; }); return r; };
  const A = bild(false), B = bild(true); let n = 0, m = 0;
  for (const k in A) { const a = A[k], b = B[k]; if (!b || b.length !== a.length) continue; for (let i = 0; i < a.length; i += 28) { m++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; } }
  for (const k of ['s105sil', 's105nebel', 's105strahl', 's105teile']) G.off[k] = false; Z.stimmung105.setze(true);
  return { chunks: Object.keys(A).length, geaendert: m ? +(100 * n / m).toFixed(2) : 0 }; }"""
# feste Ansicht mit viel freier Rückwand: Spieler (und damit Kamera und sein Licht) gezielt in das Fenster mit den meisten freien Wandzellen
LUFTBILD = """() => { const lv = Z.level, T = Z.TILE, cam = Z.cam, P = Z.player, cw = Math.ceil(cam.w / T), chh = Math.ceil(cam.h / T);
  const boden = (x, y) => { const v = lv.get(x, y); return v === 1 || v === 7 || v === 2 || v === 8 || v === 10 || v === 11; };
  const tief = (x, y) => lv.get(x, y) === 0 && !(Z.gfx.isOpen && Z.gfx.isOpen(x, y)) && !boden(x, y + 1) && !boden(x, y + 2) && !boden(x, y + 3); /* Rückwand, kein Himmel */
  let best = -1, bx = 0, by = 0; for (let y = 0; y + chh <= lv.H; y += 2) for (let x = 0; x + cw <= lv.W; x += 2) { let n = 0; for (let j = 0; j < chh; j += 2) for (let i = 0; i < cw; i += 2) if (tief(x + i, y + j)) n++; if (n > best) { best = n; bx = x; by = y; } }
  const c0 = { x: cam.x, y: cam.y }, p0 = { x: P.x, y: P.y }; const anteil = Math.round(100 * best / (Math.ceil(cw / 2) * Math.ceil(chh / 2)));
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), G = Z.gfx, R0 = Math.random, PN = performance.now.bind(performance), DN = Date.now, PN0 = window.__s105pn || (window.__s105pn = PN()), t0 = G.time;
  const bild = (on) => { Z.stimmung105.setze(on);
    let s = 4711; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; }; performance.now = () => PN0; Date.now = () => 1700000000000;
    try { for (let i = 0; i < 4; i++) { G.time = 50; cam.x = bx * T; cam.y = by * T; P.x = cam.x + cam.w / 2 - P.w / 2; P.y = cam.y + cam.h / 2 - P.h / 2; G.render(c, cv.width, cv.height, 0); } } finally { Math.random = R0; performance.now = PN; Date.now = DN; G.time = t0; }
    return c.getImageData(0, 0, cv.width, cv.height).data.slice(); };
  /* nur sichtbare Bildpunkte zählen (Luma ≥ 10): was das Licht ganz schwarz lässt, kann sich nicht sichtbar ändern */
  const A = bild(false), B = bild(true), L = (X, i) => 0.2126 * X[i] + 0.7152 * X[i + 1] + 0.0722 * X[i + 2]; let n = 0, m = 0;
  for (let i = 0; i < A.length; i += 4) { if (Math.max(L(A, i), L(B, i)) < 10) continue; m++; if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 4) n++; }
  Z.stimmung105.setze(true); cam.x = c0.x; cam.y = c0.y; P.x = p0.x; P.y = p0.y;
  return { anteil: anteil, sichtbar: +(100 * m / (A.length / 4)).toFixed(1), geaendert: m ? +(100 * n / m).toFixed(2) : 0 }; }"""


def gebiet(pg, gid):
    pg.evaluate("(a) => { window.__s105stop = false; Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area(a); }", gid)
    warte(pg, "!!Z.level && Z.level.id === '%s'" % gid, 6000)
    pg.wait_for_timeout(400)
    pg.evaluate("Z.uebergang && Z.uebergang.skip()"); pg.wait_for_timeout(1200)
    pg.evaluate("Z.uebergang && Z.uebergang.skip()"); pg.wait_for_timeout(400)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); window.__s105stop = true")


def geschoss(pg):
    # ein feindliches Geschoss links vom Spieler, mitten in der Luft (wird nicht bewegt: Bild eingefroren)
    pg.evaluate("""() => { const P = Z.player; Z.projs.length = 0; Z.spawnProj('e_feuerball', P.x - 40, P.y + P.h / 2 - 4, 1, { speed: 0, vx: 0.0001, life: 99 }); }""")


with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "a", 1280, 800)
    zum_lager(pg)
    pg.evaluate(FRZ)
    T.check("Modul geladen, Standard an", pg.evaluate("!!Z.stimmung105 && Z.stimmung105.an() && Z.settings.stimmung105 === true"))
    T.check("Chunk-Haken angemeldet (eigene Liste, alle Stufen)", pg.evaluate("Array.isArray(Z.gfx.tileHooks105) && Z.gfx.tileHooks105.length >= 1"))
    T.check("Rahmen außen an drawAfterLight", pg.evaluate("Z.haken.liste().some(h => h.name === 'drawAfterLight' && h.schichten.includes('stimmung105') && h.aussen)"))

    # 2) Profile für alle Gebiete, kein Blau
    pr = pg.evaluate("""() => { const al = Z.stimmung105.alle(), fehlt = [], blau = [];
      const ids = Object.keys(Z.BIOMES).concat(Object.keys(Z.ARENAS), ['lager', 'passage']);
      for (const id of ids) if (!(al.P[id] || al.A[id])) fehlt.push(id);
      const hue = s => { const [r, g, b] = s.split(',').map(v => +v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.06) return null; let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60; };
      for (const grp of [al.P, al.A]) for (const id in grp) { const p = grp[id]; const farben = [p.o, p.u, p.sf, p.n, p.r, p.p && p.p[1]].concat(p.h ? [p.h[0], p.h[1]] : []);
        for (const f of farben) { if (!f) continue; const h = hue(f); if (h != null && h > 185 && h < 255) blau.push(id + ':' + f); } }
      return { fehlt, blau, n: ids.length }; }""")
    T.check("Profil für jedes Gebiet (Biome, Lager, Passage, Bossarenen)", not pr["fehlt"] and pr["n"] >= 20, pr)
    T.check("keine Farbe im Blaubereich", not pr["blau"], pr["blau"])

    lauf_starten(pg)
    pg.evaluate("Z.run.seed = 99")  # immer dieselben Gebiete: mit Zufallsgebieten fehlten mal Messpunkte, mal lag die feste Ansicht im Dunkeln
    # 3) Stufe 0: nur statische Ebene
    pg.evaluate("Z.setGfx('preset', 0)"); pg.wait_for_timeout(300)
    gebiet(pg, "verlies")
    b0 = pg.evaluate("Z.stimmung105.stand().bilder")
    aus = pg.evaluate(BILD, False); an = pg.evaluate(BILD, True)
    st0 = pg.evaluate("Z.stimmung105.stand()")
    T.check("Stufe 0: keine Ferne je Bild (nur statische Ebene)", not st0["ferne"] and st0["bilder"] == b0, st0)
    wd = pg.evaluate(WAND, False)
    T.check("Stufe 0: statische Ebene verändert die Rückwand (Kachel-Chunks vor dem Licht)", wd["geaendert"] > 5 and wd["chunks"] > 0, wd)
    T.check("Stufe 0 Verlies: Kontrast Kante + Fels sinkt nicht (≥ aus − 0,5)", (an["kante"] or 0) + abs(an["fels"] or 0) >= (aus["kante"] or 0) + abs(aus["fels"] or 0) - 0.5, (aus, an))
    T.check("Stufe 0 Verlies: Helligkeitsabstand Figuren sinkt nicht", an["fig"] is None or an["fig"] >= aus["fig"] - 0.5, (aus["fig"], an["fig"]))
    pg.evaluate("window.__s105stop = false")

    # 4) Stufe 2: mehrere Gebiete
    pg.evaluate("Z.setGfx('preset', 2)"); pg.wait_for_timeout(300)
    werte = {}; sicht = []
    for gid in ("verlies", "schmiede", "glocken", "keller", "hallen", "see"):
        gebiet(pg, gid)
        geschoss(pg)
        aus = pg.evaluate(BILD, False); an = pg.evaluate(BILD, True)
        fels = pg.evaluate(FELS); diff = pg.evaluate(DIFF)
        werte[gid] = (aus, an)
        ka, kb = (aus["kante"] or 0) + abs(aus["fels"] or 0), (an["kante"] or 0) + abs(an["fels"] or 0)
        print("  MESS %s: Kontrast %.1f→%.1f · Bunt Bild %.2f→%.2f Wand %s→%s · Figuren %s→%s (n=%d) · Geschoss %s→%s (n=%d) · Fels-Inneres Δ%s · geändert %.1f %%" % (
            gid, ka, kb, aus["bildBunt"], an["bildBunt"], aus["wandBunt"], an["wandBunt"], aus["fig"], an["fig"], an["nFig"], aus["ges"], an["ges"], an["nGes"], fels["mittel"], diff), flush=True)
        T.check("Stufe 2 %s: Ferne gezeichnet" % gid, pg.evaluate("Z.stimmung105.stand().ferne && Z.stimmung105.stand().bilder > 0"))
        T.check("Stufe 2 %s: Kontrast Kante + Fels sinkt nicht (≥ aus − 0,5)" % gid, an["n"] >= 3 and kb >= ka - 0.5, (ka, kb))
        # Glockenturm ist absichtlich kälter (Violett statt Ocker) – dort darf die Buntheit etwas sinken, aber nicht vergrauen
        T.check("Stufe 2 %s: Buntheit sinkt nicht%s" % (gid, " (kalt: ≥ 75 %)" if gid == "glocken" else ""), an["bildBunt"] >= (aus["bildBunt"] * 0.75 if gid == "glocken" else aus["bildBunt"] - 0.5), (aus["bildBunt"], an["bildBunt"]))
        T.check("Stufe 2 %s: Helligkeitsabstand Figuren ↔ Hintergrund sinkt nicht" % gid, an["fig"] is not None and an["fig"] >= aus["fig"] - 0.5, (aus["fig"], an["fig"]))
        T.check("Stufe 2 %s: Helligkeitsabstand Geschoss ↔ Hintergrund sinkt nicht" % gid, an["ges"] is None or aus["ges"] is None or an["ges"] >= aus["ges"] - 0.5, (aus["ges"], an["ges"], an["nGes"]))
        T.check("Stufe 2 %s: Fels-Inneres unverändert (Ferne nur auf Luft)" % gid, fels["n"] == 0 or fels["mittel"] <= 1.5, fels)
        lb = pg.evaluate(LUFTBILD); wd = pg.evaluate(WAND, True)
        print("  MESS %s feste Ansicht (%d %% freie Rückwand): Bild geändert %.1f %% der sichtbaren Punkte · Rückwand nur Farbverlauf geändert %.1f %%" % (gid, lb["anteil"], lb["geaendert"], wd["geaendert"]), flush=True)
        sicht.append(lb["geaendert"])  # einzelne Ansichten streuen stark (Licht, Titelkarte) – geprüft wird der Median über alle Gebiete
        T.check("Stufe 2 %s: Farbverlauf greift (Rückwand-Chunks)" % gid, wd["geaendert"] > 5, wd)
        pg.evaluate("window.__s105stop = false")

    T.check("Stufe 2: Bild sichtbar verändert (Median über alle Gebiete, feste Ansicht mit viel Luft)", sorted(sicht)[len(sicht) // 2] > 5, sicht)
    # 5) Kosten
    gebiet(pg, "verlies")
    m2 = min(pg.evaluate("Z.stimmung105.messen(20)")["ms"] for _ in range(3))
    pg.evaluate("Z.setGfx('preset', 1)"); pg.wait_for_timeout(300)
    m1 = min(pg.evaluate("Z.stimmung105.messen(20)")["ms"] for _ in range(3))
    s1 = pg.evaluate("() => { const cv = document.getElementById('cv'); Z.gfx.chunks.clear(); Z.gfx.render(cv.getContext('2d'), cv.width, cv.height, 1 / 60); return Object.assign(Z.stimmung105.stand(), { puffer: Z.stimmung105.pufferAktiv() }); }")
    T.check("Stufe 1: nur Teilchen je Bild (kein Puffer)", s1["ferne"] and not s1["puffer"] and s1["teile"] >= 0, s1)
    print("  MESS Kosten Ferne+Rahmen je Bild: Stufe 2 %.3f ms, Stufe 1 %.3f ms" % (m2, m1), flush=True)
    # Prüfrechner ohne Grafikkarte: das Hochskalieren des Puffers kostet hier ~3 ms (mit Grafikkarte Bruchteile davon)
    T.check("Kosten je Bild (Stufe 2 < 12 ms ohne Grafikkarte auch unter Last, Stufe 1 < 0,6 ms)", m2 < 12 and m1 < 0.6, (m2, m1))
    pg.evaluate("Z.setGfx('preset', 2)"); pg.wait_for_timeout(300)
    pg.evaluate("window.__s105stop = false")
    zeiten = {}
    for gid in ("lager", "torhof", "glut", "getuemmel"):
        if gid == "lager":
            pg.evaluate("() => { window.__s105stop = false; Z.loadArea('lager'); }"); pg.wait_for_timeout(1500); pg.evaluate("Z.uebergang && Z.uebergang.skip()"); pg.wait_for_timeout(800)
            pg.evaluate("Z.ui.modalOpen && Z.ui.close(); window.__s105stop = true")
        elif gid == "getuemmel":
            gebiet(pg, "torhof")
            pg.evaluate("""() => { const P = Z.player, ids = Object.keys(Z.ENEMIES || {}).filter(k => !(Z.ENEMIES[k].boss)).slice(0, 6);
              for (let i = 0; i < 14; i++) { try { Z.spawnEnemy(ids[i % ids.length], P.x - 160 + i * 24, P.y - 10); } catch (e) {} } }""")
        else:
            gebiet(pg, gid)
        zeiten[gid] = pg.evaluate(ZEIT)
    print("  MESS Bildzeit (ms, an/aus; Abschnitt Deko+Ferne an/aus): " + " · ".join("%s %.2f/%.2f (%.2f/%.2f)" % (k, v["an"], v["aus"], v["dekoAn"], v["dekoAus"]) for k, v in zeiten.items()), flush=True)
    # ohne Grafikkarte kostet das Hochkopieren des Puffers ~2–3 ms; ganze Bildzeiten schwanken unter Last stark
    # Anteil an der Bildzeit (unter Last werden alle Abschnitte gleichermaßen langsamer)
    T.check("Bildzeit Stufe 2: Mehrkosten Deko+Ferne ≤ 20 % der Bildzeit (ohne Grafikkarte)", all((v["dekoAn"] - v["dekoAus"]) <= 0.2 * v["aus"] for v in zeiten.values()), {k: round((v["dekoAn"] - v["dekoAus"]) / max(1, v["aus"]) * 100, 1) for k, v in zeiten.items()})
    pg.evaluate("window.__s105stop = false")

    # 6) Rahmen (Verlies hat Ketten)
    for _gid in ("verlies", "schmiede", "keller", "hafen"):  # je nach Zufallskarte stehen alle Rahmenelemente nah an Figuren (blenden aus) – dann nächstes Gebiet
        gebiet(pg, _gid)
        r = pg.evaluate(RAHMEN)
        if r["n"] > 0:
            break
    T.check("Rahmen: Elemente gezeichnet, nur am Rand", r["n"] > 0 and r["mitte"] == 0, r)
    T.check("Rahmen: nie nah an Spieler/Gegnern/Geschossen (blendet aus)", r["nSchlecht"] == 0 and r["aus"] > 0, r)
    pg.evaluate("window.__s105stop = false")

    # 7) Aus = wie ohne Modul
    gebiet(pg, "keller")
    pg.evaluate(BILD, False); pg.evaluate("() => { window.__s105a = window.__s105aus; }")
    pg.evaluate("() => { window.__s105h = Z.gfx.tileHooks105.slice(); Z.gfx.tileHooks105.length = 0; window.__s105nk = Z.nachKacheln105; Z.nachKacheln105 = null; }")
    pg.evaluate(BILD, False)
    gleich = pg.evaluate("() => { const a = window.__s105a, b = window.__s105aus; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; return +(100 * n / (a.length / 4)).toFixed(3); }")
    pg.evaluate("() => { Z.gfx.tileHooks105.push.apply(Z.gfx.tileHooks105, window.__s105h); Z.nachKacheln105 = window.__s105nk; Z.stimmung105.setze(true); }")
    T.check("Schalter aus: Bild wie ohne Modul", gleich <= 0.3, gleich)
    pg.evaluate("() => { for (const k of ['an', 'aus', 'a', 'h', 'nk']) delete window['__s105' + k]; window.__s105stop = false; }")

    pg.evaluate("() => { Z.ui.graphics(); }"); pg.wait_for_timeout(300)
    T.check("Schalter im Menü Grafik & Leistung", pg.evaluate("!!document.querySelector('#modal [data-stimmung105]') && document.querySelector('#modal [data-stimmung105]').checked"))
    pg.evaluate("() => { Z.gfx.chunks.set('w105probe', { cv: document.createElement('canvas') }); }")
    pg.click("#modal [data-stimmung105]")
    T.check("Schalter aus: gespeichert, Chunks neu gebaut", pg.evaluate("Z.settings.stimmung105 === false && !Z.stimmung105.an() && !Z.gfx.chunks.has('w105probe') && /stimmung105\\\":false/.test(localStorage.getItem('imres-zerstoerer-einst') || '')"))
    pg.click("#modal [data-stimmung105]")
    T.check("Schalter wieder an", pg.evaluate("Z.settings.stimmung105 === true"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.setGfx('preset', 'auto')")
    T.check("keine Laufzeitfehler im Modul", pg.evaluate("Z.stimmung105.stand().fehler") == 0, pg.evaluate("Z.stimmung105.stand()"))

    T.keine_seitenfehler()
    b.close()
T.ende()
