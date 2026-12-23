"""W89 Klar (klar89.js): Erstspielende verstehen sofort, was zu tun ist.
1) Aufheben-Markierung: liegende Waffe im Lauf → Leuchtring + Tastensymbol (in Reichweite, nicht direkt am Gegenstand);
   Schalter „Klarere Hinweise“ aus → keine Markierung.
2) Erste Male: Pop-up „waffe“ erscheint in Barradins Stimme (mit Tastensymbol fürs Gerät: Tastatur/Controller/Touch),
   nur eins gleichzeitig, verschwindet nach ≈ 4 s, wird gemerkt (Z.meta.k89.d) und kommt nicht wieder.
   Bosskampf: wartet; danach kommt es. Hinweise „keine“: kein Pop-up. Verdeckt nie einen Gegner und nie Ezekiel.
3) Erfahrener Spielstand (≥ 4 Läufe, ohne k89): keine Pop-ups; „Hinweise zurücksetzen“ (Einstellungen) holt sie zurück.
4) Todesfenster beim ersten Tod: „Verloren“/„Bleibt“ als zwei Zeilen; nach der Rückkehr ins Lager „Was bleibt“-Pop-up.
5) Schild-Lupe: Handy 412×860 am Waffenständer → großes Schild über dem Schild; PC 1280×800 → keine Lupe.
6) Englisch. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("klar89")
# Waffe ≈ 120 px vor Ezekiel auf den Boden legen (Gegner weit weg schicken, damit nichts anderes dazwischenkommt)
# W96: auf DIESELBE Bodenhöhe wie Ezekiel – stand er auf einem Absatz, fiel die Waffe früher 100+ px tiefer an den unteren
#      Bildrand (Abstand > 210 → kein Tastensymbol; nicht mehr „im Bild“ → kein Pop-up): Wackler unter Last
#      ({'n': 1, 'badge': 0}, „Englisch + Controller: Pop-up mit RT“). Echte Spielbedingung, kein Fehler im Spiel.
WAFFE = """() => { const P = Z.player; __z.god(true);
  for (const e of Z.enemies) { e.x = P.x + 4000; e.y = P.y - 2000; e.aware = false; }
  Z.klar89.still();
  const fy = P.y + P.h, cx = P.x + P.w / 2; let dx = 120;
  for (const c of [120, -120, 100, -100, 140, -140, 80, -80, 60, -60]) { let g = null; try { g = Z.groundY(cx + c, fy - 2); } catch (_) {} if (g != null && Math.abs(g - fy) < 2) { dx = c; break; } }
  const it = Z.makeItem('kurzschwert', 0, 1); const p = Z.spawnPickup('item', cx + dx, fy - 2, { it, vx: 0, vy: 0 });
  window.__w = p; return true; }"""
# Selten (nur unter Last) liegt die Waffe nicht im Bild, wenn das Pop-up suchen soll (Kamera noch unterwegs, Gefährte trägt sie fort): dann einmal neu hinlegen
SICHER = "() => { if (Z.klar89.sehen().indexOf('waffe') < 0 && Z.klar89.stand().cur !== 'waffe' && !Z.klar89.erledigt('waffe')) { (" + WAFFE + ")(); return 'neu hingelegt'; } return ''; }"
ERLEDIGT = "() => { Z.klar89.stand(); for (const k of ['ziel','gegner','fern','falle','truhe','schrift','schrein','haendler','faeh']) Z.meta.k89.d[k] = 1; Z.klar89.still(); }"
LEER = "() => { Z.pickups = Z.pickups.filter(p => p.kind !== 'item' && p.kind !== 'scroll' && p.kind !== 'chest'); delete Z.meta.k89.d.waffe; Z.klar89.still(); }"
UEBERLAPP = """() => { const r = Z.klar89.rect(); if (!r) return null; const g = Z.klar89.gefahren();
  const t = 3; /* W99: ±3 px Spiel (Held steht je nach Takt 1–2 px anders); über naher Gefahr durchscheinend (ebenen99) zählt wie zurückgetreten */
  const k = (document.getElementById('k89') || {}).className || '';
  return { r, hit: g.some(q => r.left + t < q.right && r.right - t > q.left && r.top + t < q.bottom && r.bottom - t > q.top), zurueck: Z.klar89.stand().zurueck || /e99(durch|weg)/.test(k) }; }"""

# W99b: bei Fehlschlag (nur im CI gesehen) den ganzen Sperr-Zustand mitschreiben – lokal nicht nachstellbar
DIAG99 = """() => { const ui = Z.ui, P = Z.player, w = window.__w, bn = document.getElementById('banner'), k = document.getElementById('k89');
  return { st: Z.klar89.stand(), sehen: Z.klar89.sehen(), paused: !!Z.paused, modal: !!ui.modalOpen, wahl: !!ui.choiceActive, verdeckt: !!ui.verdeckt,
    body: document.body.className, banner: bn && [bn.className, bn.hidden], lock: !!(Z.cam && Z.cam.lock), arena: Z.level && Z.level.arena, boss: !!Z.boss,
    k89: k && k.className, waffe: w && [Math.round(w.x - P.x), Math.round(w.y - P.y), Z.pickups.indexOf(w) >= 0, !!w.held], cam: Z.cam && [Math.round(Z.cam.x), Math.round(Z.cam.y), Z.cam.w, Z.cam.h],
    gq: Z.gq && Z.gq.level, e99: Z.ebenen99 && Z.ebenen99.stand(), stapel: (ui._w99stapel || []).length }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- PC: Markierung, Pop-up, Boss, Hinweise aus, Tod ----------
    pg = T.seite(b, "pc", 1280, 800)
    zum_lager(pg)
    T.check("Modul geladen, Schalter an", pg.evaluate("!!Z.klar89 && Z.settings.klar89 === true && Z.klar89.stand().an"))
    T.check("Spielstand: k89 angelegt (neu: nichts erledigt)", pg.evaluate("() => { Z.klar89.stand(); return !!Z.meta.k89 && Object.keys(Z.meta.k89.d).length === 0; }"))
    pg.evaluate(ERLEDIGT)
    lauf_starten(pg)
    pg.evaluate(ERLEDIGT)
    pg.evaluate(LEER); pg.evaluate("() => { document.body.classList.add('bosskampf'); Z.settings.einstieg64 = false; }")
    warte(pg, "!!Z.player.onGround", 3000); pg.evaluate(WAFFE); warte(pg, "Z.klar89.marken().badge >= 1", 3000)  # W96: erst stehen
    m = pg.evaluate("Z.klar89.marken()")
    T.check("liegende Waffe: Leuchtring und Tastensymbol", m["n"] >= 1 and m["badge"] >= 1, m)
    T.check("Bosskampf: Pop-up wartet", pg.evaluate("Z.klar89.stand().cur") is None and not pg.evaluate("Z.klar89.erledigt('waffe')"))
    pg.evaluate("() => document.body.classList.remove('bosskampf')")
    pg.wait_for_timeout(300); pg.evaluate(SICHER)
    T.check("danach: Pop-up „waffe“ erscheint", warte(pg, "Z.klar89.stand().cur === 'waffe'", 4000), pg.evaluate(DIAG99))
    txt = pg.evaluate("Z.klar89.text()")
    T.check("Barradins Stimme, Grund und Taste (Tastatur: E)", "Barradin" in txt and "Waffen" in txt and "E" in txt, txt)
    T.check("gemerkt im Spielstand", pg.evaluate("Z.meta.k89.d.waffe === 1"))
    ue = pg.evaluate(UEBERLAPP)
    T.check("verdeckt weder Gegner noch Ezekiel", ue and (not ue["hit"] or ue["zurueck"]), ue)
    T.check("nur ein Pop-up gleichzeitig", pg.evaluate("document.querySelectorAll('#k89').length === 1"))
    T.check("verschwindet nach ≈ 4 s", warte(pg, "Z.klar89.stand().cur === null", 7000))
    pg.wait_for_timeout(1500)
    T.check("kommt nicht wieder", pg.evaluate("Z.klar89.stand().cur") is None)
    # Gegner vor Ezekiel: Pop-up meidet ihn
    # W96: sichtbaren Bodengegner nehmen (nicht versteckt/getarnt/fliegend) und auf Ezekiels Bodenhöhe stellen – früher traf es
    #      gelegentlich einen Lauerer oder die Stelle lag über einer Kante: Gegner nie „im Bild“, Pop-up kam nicht (unter Last).
    pg.evaluate("""() => { delete Z.meta.k89.d.gegner; const P = Z.player, fy = P.y + P.h, cx = P.x + P.w / 2;
      const fern = e => !!(e.def && (e.def.attacks || e.def.atk || []).some(a => ['shoot', 'lob', 'volley', 'beam'].includes(a.k)));  // Schützen weichen zurück – lieber Nahkämpfer
      const ok = e => !e.dead && !e.dummy && !e.hidden && !e.disguise && !(e.def && (e.def.boss || e.def.fly || e.def.ai === 'ceiling'));
      const e = Z.enemies.find(q => ok(q) && !fern(q)) || Z.enemies.find(ok) || Z.enemies.find(e => !e.dead && !(e.def && e.def.boss)); if (!e) return;
      let dx = 90; for (const c of [90, -90, 110, -110, 70, -70, 130, -130]) { let g = null; try { g = Z.groundY(cx + c, fy - 2); } catch (_) {} if (g != null && Math.abs(g - fy) < 2) { dx = c; break; } }
      e.hidden = 0; e.x = cx + dx - e.w / 2; e.y = fy - e.h; e.vx = 0; e.vy = 0; e.aware = true; window.__g96 = e; }""")
    T.check("Pop-up „gegner“ erscheint", warte(pg, "Z.klar89.stand().cur === 'gegner'", 8000),
            pg.evaluate("() => { const e = window.__g96, c = Z.cam; return [Z.klar89.stand(), e && [e.def && e.def.n && e.def.n[0], Math.round(e.x), Math.round(e.y), e.dead, e.hidden], c && [Math.round(c.x), Math.round(c.y), c.w, c.h], Math.round(Z.player.x), Math.round(Z.player.y)]; }"))
    hits = []
    for i in range(6):
        pg.wait_for_timeout(250); u = pg.evaluate(UEBERLAPP)
        if u: hits.append(u["hit"] and not u["zurueck"])
    T.check("Gegner im Bild: nie verdeckt (6 Messungen)", hits and not any(hits), hits)
    pg.evaluate("() => { for (const e of Z.enemies) { e.x = Z.player.x + 4000; e.aware = false; } }")
    # Schalter aus: keine Markierung
    pg.evaluate("() => { Z.settings.klar89 = false; }"); pg.evaluate(WAFFE); pg.wait_for_timeout(500)
    T.check("„Klarere Hinweise“ aus → keine Markierung", pg.evaluate("Z.klar89.marken().n") == 0)
    pg.evaluate("() => { Z.settings.klar89 = true; Z.settings.einstieg64 = true; }")
    # Hinweise „keine“: kein Pop-up
    pg.evaluate("() => { Z.settings.hinweise = 'keine'; delete Z.meta.k89.d.faeh; __z.give('pfeilhagel'); }")
    pg.wait_for_timeout(1500)
    T.check("Hinweise „keine“ → kein Pop-up", pg.evaluate("Z.klar89.stand().cur") is None and not pg.evaluate("Z.klar89.erledigt('faeh')"))
    pg.evaluate("() => { Z.settings.hinweise = 'alle'; }")
    ok = warte(pg, "Z.klar89.stand().cur === 'faeh'", 4000)
    tx, e64 = pg.evaluate("Z.klar89.text()"), pg.evaluate("Z.einstieg64.sichtbar() && Z.einstieg64.jetzt()")
    T.check("Hinweise „alle“ → Pop-up „faeh“; Taste dort oder (nicht doppelt) im Einstiegshinweis", ok and ("Q" in tx or e64 == "faeh"), [tx, e64])
    # erster Tod
    pg.evaluate("() => { __z.god(false); Z.ui.modalOpen && Z.ui.close(); const P = Z.player; P.hp = 1; Z.hurtPlayer(500, {}); if (!P.dead) Z.onPlayerDeath({}); }")
    T.check("Todesfenster offen", warte(pg, "!!Z.ui.modalOpen && !!document.querySelector('#modal .e64-tod')", 8000))
    tod = pg.evaluate("() => { const p = document.querySelector('#modal .e64-tod'); return p ? { k: p.classList.contains('k89'), t: p.innerText } : null; }")
    T.check("Todesfenster: „Verloren“ und „Bleibt“ als eigene Zeilen", tod and tod["k"] and "Verloren" in tod["t"] and "Bleibt" in tod["t"], tod)
    for i in range(6):
        if pg.evaluate("!!Z.level && !!Z.level.hub"): break
        pg.evaluate("() => { const bs = Array.from(document.querySelectorAll('#modal button')); const b = bs.find(x => /Lager|camp|Weiter|Continue/i.test(x.innerText)) || bs[bs.length - 1]; b && b.click(); }")
        pg.wait_for_timeout(1500)
    T.check("zurück im Lager", warte(pg, "!!Z.level && !!Z.level.hub && !Z.ui.modalOpen", 10000))
    T.check("Lager: „Was bleibt“-Pop-up (nach Begrüßung/Ankünften)", warte(pg, "Z.klar89.stand().cur === 'tod' && !Z.klar89.stand().zurueck", 30000),
            pg.evaluate("() => { const b = Z.w65 && Z.w65._besuch ? Z.w65._besuch() : null; return [Z.klar89.stand(), Z.ui.modalOpen, Z.paused, !!(Z.cam && Z.cam.lock), document.body.className, b && { q: b.q, an: !!b.an, t: b.t, gruss: b.gruss }, Z.meta.runs, Z.meta.e64 && Z.meta.e64.d, Z.klar89.sehen()]; }"))
    T.check("… mit Seelensplittern", "Seelensplitter" in pg.evaluate("Z.klar89.text()"))
    # Hinweise zurücksetzen
    pg.evaluate("() => Z.ui.settings()"); pg.wait_for_timeout(300)
    T.check("Einstellungen: Knopf „Hinweise zurücksetzen“", pg.evaluate("!!document.querySelector('#modal [data-act=\"k89reset\"]')"))
    pg.click("#modal [data-act='k89reset']"); pg.wait_for_timeout(200)
    T.check("zurückgesetzt: Pop-ups, Einstiegshinweise und Lernschilder", pg.evaluate("Object.keys(Z.meta.k89.d).length === 0 && Object.keys(Z.meta.e64.d).length === 0 && Object.keys(Z.meta.schilder.l).length === 0"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.evaluate("() => Z.ui.komfort()"); pg.wait_for_timeout(300)
    T.check("Komfort: Schalter „Klarere Hinweise“", pg.evaluate("!!document.querySelector('#modal [data-k=\"klar89\"]')"))
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.context.close(); T.seiten = []

    # ---------- Erfahrener Spielstand ----------
    pg2 = T.seite(b, "alt", 1280, 800)
    zum_lager(pg2)
    T.check("erfahrener Spielstand (≥ 4 Läufe): alle Erste-Male erledigt", pg2.evaluate("() => { delete Z.meta.k89; Z.meta.runs = 6; return Z.klar89.stand() && Object.keys(Z.meta.k89.d).length >= 10; }"))
    pg2.context.close(); T.seiten = []

    # ---------- Handy hoch: Touch-Symbol, Lupe ----------
    pg3 = T.seite(b, "hoch", 412, 860, has_touch=True, is_mobile=True)
    zum_lager(pg3)
    pg3.evaluate("() => { Z.ui.touchOn = true; Z.input.device = 'touch'; }")
    pg3.wait_for_timeout(9000)
    pg3.evaluate("() => { const r = Z.pickups.filter(p => p.rack).sort((a, b) => a.x - b.x)[0]; Z.player.x = r.x - 8; }")
    lu = None
    for i in range(30):
        lu = pg3.evaluate("Z.klar89.lupe()")
        if lu: break
        pg3.wait_for_timeout(250)
    T.check("Handy: Schild-Lupe am Waffenständer (nicht hinter Fundkarte/Meldungen)", lu and warte(pg3, """(() => { const l = Z.klar89.lupe(); if (!l) return true; const c = document.getElementById('card');
      if (c.hidden) return true; const r = c.getBoundingClientRect(); return !(l.left < r.right && l.right > r.left && l.top < r.bottom && l.bottom > r.top); })()""", 1500), lu)  # geht die Karte gerade erst auf, weicht die Lupe im nächsten Bild aus
    T.check("Lupe im Bild und groß genug", lu and lu["top"] >= 0 and lu["left"] >= 0 and lu["right"] <= 412 and lu["width"] >= 120, lu)
    pg3.evaluate(ERLEDIGT); pg3.evaluate("() => { Z.settings.einstieg64 = false; }")
    lauf_starten(pg3)
    pg3.evaluate("() => { Z.ui.touchOn = true; Z.input.device = 'touch'; }"); pg3.evaluate(ERLEDIGT)
    pg3.evaluate(LEER); warte(pg3, "!!Z.player.onGround", 3000); pg3.evaluate(WAFFE)  # W96: erst stehen, dann Waffe hinlegen
    pg3.wait_for_timeout(300); pg3.evaluate(SICHER)
    T.check("Touch: Pop-up mit ✋", warte(pg3, "Z.klar89.stand().cur === 'waffe'", 5000) and "✋" in pg3.evaluate("Z.klar89.text()"), pg3.evaluate("Z.klar89.text()"))
    ue = pg3.evaluate(UEBERLAPP)
    T.check("Handy: Pop-up im Bildschirm, verdeckt nichts", ue and ue["r"]["top"] >= 0 and ue["r"]["bottom"] <= 860 and (not ue["hit"] or ue["zurueck"]), ue)
    pg3.context.close(); T.seiten = []

    # ---------- PC: keine Lupe; Controller-Knopf; Englisch ----------
    pg4 = T.seite(b, "en", 1280, 800)
    zum_lager(pg4)
    pg4.evaluate("() => { Z.settings.lang = 'en'; }")
    pg4.wait_for_timeout(9000)
    pg4.evaluate("() => { const r = Z.pickups.filter(p => p.rack).sort((a, b) => a.x - b.x)[0]; Z.player.x = r.x - 8; }")
    pg4.wait_for_timeout(1200)
    T.check("PC: keine Lupe (Schrift groß genug)", pg4.evaluate("Z.klar89.lupe()") is None)
    pg4.evaluate(ERLEDIGT); pg4.evaluate("() => { Z.settings.einstieg64 = false; }")
    lauf_starten(pg4)
    pg4.evaluate("() => { Z.settings.lang = 'en'; Z.input.device = 'pad'; }"); pg4.evaluate(ERLEDIGT)
    pg4.evaluate(LEER); warte(pg4, "!!Z.player.onGround", 3000); pg4.evaluate(WAFFE)  # W96: erst stehen, dann Waffe hinlegen
    T.check("Englisch + Controller: Pop-up mit RT", warte(pg4, "Z.klar89.stand().cur === 'waffe'", 5000) and "weapons" in pg4.evaluate("Z.klar89.text()") and "RT" in pg4.evaluate("Z.klar89.text()"), pg4.evaluate("Z.klar89.text()"))

    T.keine_seitenfehler()
    b.close()
T.ende()
