"""W106 Leistung (Gesamtleistung auf schwachen Geräten): Nicht-Zeichen-Kosten je Bild/Sekunde als Zähler statt Millisekunden
(stabil im CI mit Software-Rendering und lokal unter Last). Handheld-Querformat 640×480, Stufe 0, Glut, Gott-Modus, keine Hinweise.
1) HUD in Ruhe: #glut, #keys (schmiede.js), #bossbar (ui.js), Zielzeile #lx102ziel (lexikon102.js) werden nur bei Änderung
   beschrieben – höchstens 0,05 DOM-Änderungen je Bild (vorher 1–2 je Element und Bild: hidden/textContent je Bild).
2) Namensband (frei.js) ausgeblendet: keine Layout-Abfragen mehr für Hindernisse und Meldungen (vorher ≈ 30 je Sekunde).
3) Hinweis-Ebenen (ebenen99.js) ohne bewegliche Ebene: Schnellweg – höchstens 1 Layout-Abfrage je Lauf (vorher ≈ 6);
   erscheint eine Meldung, läuft wieder der volle Weg. W106b: Start mit liegender Waffe (Fundkarte, Marke, voller Weg) – nach dem
   Wegräumen greift der Schnellweg wieder. (Ruhe abwarten: Gebietsname, Meldungen, Chronik-Zeile, „📖 Neu“/Zielzeile, Pop-up weg.)
4) Erste-Male-Pop-up (klar89.js): Größe nur bei Inhalts-/Fensterwechsel neu gemessen (≤ 4 offsetWidth/-Height je s statt ≈ 27),
   Pop-up liegt im Bild; nach Größenwechsel (860×412) sofort neu gemessen und wieder im Bild.
5) Grafik-Automatik unter 4× CPU-Drosselung: Stufe nur abwärts, höchstens 2 Meldungen „Grafik automatisch angepasst“ in 12 s.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("leistung106")
# Layout-Abfragen je Modul (Herkunft aus dem Aufrufstapel) – nur solange __l106.an
ZAEHLER = r"""(function () {
  const W = window.__l106 = { an: false, lay: {} };
  const wer = () => { const s = String((new Error()).stack || '').split('\n').slice(3).join('\n'); const m = s.match(/zerstoerer\/([a-z0-9_]+)\.js/); return m ? m[1] : '?'; };
  const z = k => { if (!W.an) return; const w = wer(); W.lay[w] = (W.lay[w] || 0) + 1; W.lay[w + ':' + k] = (W.lay[w + ':' + k] || 0) + 1; };
  const gb = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { z('gbcr'); return gb.apply(this, arguments); };
  const gcs = window.getComputedStyle; window.getComputedStyle = function () { z('gcs'); return gcs.apply(this, arguments); };
  for (const p of ['offsetWidth', 'offsetHeight', 'offsetParent', 'clientWidth', 'clientHeight']) {
    const pr = Object.getOwnPropertyDescriptor(HTMLElement.prototype, p) ? HTMLElement.prototype : Element.prototype, d = Object.getOwnPropertyDescriptor(pr, p);
    if (d && d.get) Object.defineProperty(pr, p, { configurable: true, enumerable: d.enumerable, get: function () { z(p); return d.get.call(this); } });
  }
})();"""
# zählt über ms Millisekunden: Layout-Abfragen je Modul, gezeichnete Bilder, DOM-Änderungen an den beobachteten Elementen
ZAEHLE = """(a) => new Promise(done => { const W = __l106, sel = a[1], mut = {}; W.lay = {};
  const mo = new MutationObserver(ms => { for (const m of ms) { let t = m.target; while (t && !(t.id && sel.indexOf('#' + t.id) >= 0)) t = t.parentNode; const k = t ? t.id : '?'; mut[k] = (mut[k] || 0) + 1; } });
  for (const s of sel) { const el = document.querySelector(s); if (el) mo.observe(el, { attributes: true, childList: true, characterData: true, subtree: true }); }
  const f0 = Z.gfx.frame || 0, e0 = Object.assign({}, Z.ebenen99 ? Z.ebenen99.stand() : {}), t0 = performance.now(); W.an = true;
  setTimeout(() => { W.an = false; mo.takeRecords().forEach(() => {}); mo.disconnect(); const s = (performance.now() - t0) / 1000, e1 = Z.ebenen99 ? Z.ebenen99.stand() : {};
    done({ s: +s.toFixed(2), bilder: (Z.gfx.frame || 0) - f0, lay: W.lay, mut, laeufe: (e1.laeufe || 0) - (e0.laeufe || 0), schnell: (e1.schnell106 || 0) - (e0.schnell106 || 0) }); }, a[0]); })"""
HUD = ["#glut", "#keys", "#bossbar", "#lx102ziel"]

with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "hh", 640, 480, init=ZAEHLER)
    zum_lager(pg)
    pg.evaluate("() => { Z.settings.gfx = Object.assign({}, Z.settings.gfx, { preset: 0, fpsCap: 0 }); Z.applyGfx(); Z.settings.einstieg64 = false; Z.settings.lex102ziel = 'aus'; for (const k of ['ziel','gegner','fern','falle','truhe','schrift','schrein','haendler','faeh','waffe']) Z.meta.k89.d[k] = 1; }")
    lauf_starten(pg)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); __z.area('glut'); }")
    warte(pg, "Z.level && Z.level.id === 'glut'", 10000)
    pg.wait_for_timeout(1500)
    # W106b: wie im CI – eine Waffe liegt direkt neben Ezekiel (Fundkarte + Aufheben-Marke, voller Weg, Karte verschoben) …
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); const P = Z.player, it = Z.makeItem('kurzschwert', 0, 1); Z.spawnPickup('item', P.x + 16, P.y + P.h - 2, { it, vx: 0, vy: 0 }); }")
    karte = warte(pg, "!document.getElementById('card').hidden || !!(document.getElementById('k89marke') && !document.getElementById('k89marke').hidden)", 5000)
    pg.wait_for_timeout(600)
    # … dann alles Aufsammelbare entfernen (verschieben reicht nicht: die Karte blieb) – danach muss der Schnellweg wieder greifen
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.god(true); Z.klar89.still(); Z.ui.clearNotes && Z.ui.clearNotes(); const P = Z.player; P.glut = 0; P.keys = 0; for (const e of Z.enemies) { e.x = P.x + 4000; e.aware = false; } Z.pickups.splice(0, Z.pickups.length); }")
    # Namensband weg, keine Meldung, keine Weltmeldung
    ruhig = warte(pg, """(() => { const bn = document.getElementById('banner'); const m = document.getElementById('meldungen');
      const lz = document.getElementById('lx102ziel'), k = document.getElementById('k89');
      return (bn.hidden || (!bn.classList.contains('an') && +getComputedStyle(bn).opacity <= 0.02)) && (!m || !m.children.length) && !document.querySelector('.weltmeldung')
        && (!lz || lz.hidden) && (!k || !k.classList.contains('an')) && !document.querySelector('#w56-chronik.an, #k89lupe.an, #e64.an, #k68.an')
        && document.getElementById('card').hidden && (!document.getElementById('k89marke') || document.getElementById('k89marke').hidden); })()""", 30000)
    pg.wait_for_timeout(1600)  # Namensband-Übergang sicher vorbei (frei.js liest die Deckkraft nur 1,5 s nach dem Ausblenden)
    r = pg.evaluate(ZAEHLE, [2500, HUD])
    nb = max(1, r["bilder"])
    T.check("Start mit liegender Waffe: Fundkarte/Marke erschien", karte)
    T.check("Messung: ruhiges Bild (kein Namensband, keine Meldung, Fundkarte/Marke weg), Bilder gezeichnet", ruhig and r["bilder"] >= 5, {k: r[k] for k in ("s", "bilder", "laeufe", "schnell")})

    # ---------- 1) HUD nur bei Änderung ----------
    for sel in HUD:
        n = r["mut"].get(sel[1:], 0)
        T.check("1) %s: DOM-Änderungen je Bild ≤ 0,05 (nur bei Änderung)" % sel, n / nb <= 0.05, "%d in %d Bildern" % (n, nb))
    # Änderung kommt trotzdem an: Glut und Schlüssel erscheinen
    pg.evaluate("() => { Z.player.glut = 3; Z.player.keys = 2; }"); pg.wait_for_timeout(400)
    hud = pg.evaluate("() => ({ g: document.getElementById('glut').hidden, gt: document.getElementById('glut').textContent, k: document.getElementById('keys').hidden, kt: document.getElementById('keys').textContent })")
    T.check("1) Änderung kommt an: Glut 3 und Schlüssel 2 sichtbar", hud == {"g": False, "gt": "3", "k": False, "kt": "2"}, hud)
    pg.evaluate("() => { Z.player.glut = 0; Z.player.keys = 0; }"); pg.wait_for_timeout(400)
    hud = pg.evaluate("() => [document.getElementById('glut').hidden, document.getElementById('keys').hidden]")
    T.check("1) … und verschwindet wieder", hud == [True, True], hud)

    # ---------- 2) frei.js ----------
    fr = r["lay"].get("frei", 0) / max(0.1, r["s"])
    T.check("2) Namensband aus: frei.js ≤ 1 Layout-Abfrage je s (vorher ≈ 30)", fr <= 1, {k: v for k, v in r["lay"].items() if k.startswith("frei")})

    # ---------- 3) ebenen99 Schnellweg ----------
    e99 = r["lay"].get("ebenen99", 0)
    T.check("3) ebenen99 ohne bewegliche Ebene: Schnellweg genommen", r["laeufe"] >= 3 and r["schnell"] >= r["laeufe"] * 0.6, [r["laeufe"], r["schnell"], pg.evaluate("Z.ebenen99.stand().nicht106")])
    T.check("3) ebenen99: ≤ 1 Layout-Abfrage je Lauf (vorher ≈ 6, mit Zwischenspeicher)", e99 <= max(1, r["laeufe"]), [e99, r["laeufe"], {k: v for k, v in r["lay"].items() if k.startswith("ebenen99")}])
    pg.evaluate("() => { Z.ui.notify('W106 Prüfmeldung', { prio: 3 }); }")
    r2 = pg.evaluate(ZAEHLE, [1200, []])
    T.check("3) Meldung sichtbar → voller Weg (kein Schnellweg)", r2["laeufe"] >= 2 and r2["schnell"] <= r2["laeufe"] // 3, [r2["laeufe"], r2["schnell"]])
    pg.evaluate("() => { Z.ui.clearNotes && Z.ui.clearNotes(); }")

    # ---------- 4) klar89 Pop-up ----------
    pg.wait_for_timeout(300)
    ok = pg.evaluate("() => Z.klar89.zeige('ziel')")
    pg.wait_for_timeout(300)
    r3 = pg.evaluate(ZAEHLE, [1500, []])  # Pop-up steht 4 s Spielzeit – Messung und Größenwechsel darin
    ow = r3["lay"].get("klar89:offsetWidth", 0) + r3["lay"].get("klar89:offsetHeight", 0)
    T.check("4) Pop-up steht", ok and pg.evaluate("Z.klar89.stand().cur") == "ziel", pg.evaluate("Z.klar89.stand().cur"))
    T.check("4) Pop-up-Größe ≤ 4-mal je s gemessen (vorher ≈ 27)", ow / max(0.1, r3["s"]) <= 4, [ow, r3["s"], r3["bilder"]])
    IMBILD = "() => { const r = Z.klar89.rect(); return r && r.width > 20 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 ? [Math.round(r.left), Math.round(r.top), Math.round(r.width)] : r; }"
    a = pg.evaluate(IMBILD)
    T.check("4) Pop-up liegt im Bild", isinstance(a, list), a)
    pg.set_viewport_size({"width": 860, "height": 412}); pg.wait_for_timeout(400)
    a2 = pg.evaluate(IMBILD)
    T.check("4) nach Größenwechsel 860×412 neu gemessen, wieder im Bild", isinstance(a2, list), a2)
    pg.evaluate("() => Z.klar89.still()")
    pg.set_viewport_size({"width": 640, "height": 480}); pg.wait_for_timeout(400)

    # ---------- 5) Grafik-Automatik unter Drosselung ----------
    cdp = pg.context.new_cdp_session(pg)
    pg.evaluate("""() => { window.__t106 = []; const t0 = Z.toast; Z.toast = function (m) { if (/automatisch/.test(String(m))) __t106.push(String(m)); return t0.apply(this, arguments); };
      Z.settings.gfx = Object.assign({}, Z.settings.gfx, { preset: 'auto', fpsCap: 0 }); Z.applyGfx(); }""")
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    stufen = []
    for _ in range(24):
        pg.wait_for_timeout(500)
        stufen.append(pg.evaluate("Z.gfxAutoInfo().autoLvl"))
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
    toasts = pg.evaluate("__t106")
    T.check("5) Automatik: Stufe nur abwärts (kein Hin und Her)", all(stufen[i + 1] <= stufen[i] for i in range(len(stufen) - 1)), stufen)
    T.check("5) höchstens 2 Meldungen „Grafik automatisch angepasst“ in 12 s", len(toasts) <= 2, toasts)

    T.keine_seitenfehler()
    b.close()
T.ende()
