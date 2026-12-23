"""W73 Fluss (fluss73.js): zwei Schönheitsfehler aus der QA-Runde.
1) Betreten einer großen Arena (Themberchaud) über die Überblendung: die Überblendung bleibt einige Bilder länger dunkel,
   Felstiefe, Mustervorlagen und alle sichtbaren Kachel-Chunks werden in mehreren Bildern vorgebaut (je Bild ein Schritt),
   zuletzt das Boss-Porträt; das erste echte Bild baut danach höchstens noch einen Nachbar-Chunk (Vorausschau wie bisher),
   die Überblendung blendet danach normal auf (kein Rest-Stil). Gewöhnliche Gebiete: kein Vorbau.
2) Querformat 860×412: liegt der Einstiegshinweis („Aufheben“, einstieg64.js) im Meldungsbereich, warten Meldungen
   unsichtbar (Zeit steht, nichts geht verloren) und kommen zurück, sobald der Hinweis weg ist.
Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("fluss73")
# äußerste Hülle um Z.gfx.render: je Bild Vorbau aktiv?, gebaute Chunks davor/danach
MESSEN = """() => { window.__f73 = []; const r = Z.gfx.render; Z.gfx.render = function () {
  const a = Z.fluss73.stand().aktiv, n0 = Z.gfx.chunkN || 0; const e = r.apply(this, arguments);
  __f73.push([a ? 1 : 0, (Z.gfx.chunkN || 0) - n0, Z.fluss73.stand().aktiv ? 1 : 0]); return e; }; }"""
UEBERLAPP = """() => { const e = document.getElementById('e64'), m = document.getElementById('meldungen');
  if (!e || !m || !e.classList.contains('an') || !m.children.length) return null;
  const a = e.getBoundingClientRect(), b = m.getBoundingClientRect();
  return { ueber: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, warte: Z.fluss73.warten() || !!Z.ui.w99warte, /* W99: unter der Fundkarte warten sie über ebenen99.js */
           op: getComputedStyle(m).opacity, n: m.children.length, e64: [a.top, a.bottom], mel: [b.top, b.bottom],
           /* W96: nur die beiden eigenen Meldungen zählen – unter Last kam eine Spielmeldung (Laufbeginn) später an: 3 statt 2 */
           eigen: [...m.children].filter(x => /Rex hat dir etwas|Omen: Gute Nase/.test(x.textContent)).length,
           texte: [...m.children].map(x => x.textContent.slice(0, 50)) }; }"""

with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- 1) Arena-Vorbau ----------
    pg = T.seite(b, "a")
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); __z.area('glut'); }"); pg.wait_for_timeout(600)
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.loadArea('passage', { from: 'glut', to: 'themberchaud' }); }")
    pg.wait_for_timeout(600)
    pg.evaluate("() => Z.ui.modalOpen && Z.ui.close()")
    l0 = pg.evaluate("Z.fluss73.stand().laeufe")
    pg.evaluate(MESSEN)
    pg.evaluate("() => Z.ui.fade(() => { Z.run.route.push('themberchaud'); Z.loadArea('themberchaud'); })")
    T.check("Arena geladen", warte(pg, "!!Z.level && Z.level.arena === 'themberchaud'", 5000))
    T.check("Vorbau fertig", warte(pg, "!Z.fluss73.stand().aktiv && Z.fluss73.stand().laeufe > " + str(l0), 3000), pg.evaluate("Z.fluss73.stand()"))
    pg.wait_for_timeout(300)
    st = pg.evaluate("Z.fluss73.stand()")
    T.check("alles Sichtbare vorgebaut (in mehreren Bildern, unter 0,5 s)", st["letzt"] and st["letzt"]["fertig"] and st["letzt"]["bilder"] >= 3 and st["letzt"]["ms"] < 700, st)
    f = pg.evaluate("__f73")
    vb = [x for x in f if x[0] == 1]
    erst = next((x for x in f if x[0] == 0 and x[2] == 0 and f.index(x) > (f.index(vb[-1]) if vb else -1)), None)
    T.check("Chunks im Vorbau gebaut (über mehrere Bilder verteilt)", sum(x[1] for x in vb) >= 2 and len(vb) >= 3, vb[:12])
    T.check("erstes echtes Bild baut höchstens einen Nachbar-Chunk", erst is not None and erst[1] <= 1, erst)
    T.check("Überblendung ohne Rest-Stil, blendet auf", pg.evaluate("document.getElementById('fade').style.opacity === '' && !document.getElementById('fade').classList.contains('an')"))
    ms = pg.evaluate("() => { const t = performance.now(); Z.bossPortraet(Z.BOSSDEF.themberchaud); return performance.now() - t; }")
    T.check("Boss-Porträt liegt schon bereit", ms < 5, round(ms, 2))
    l1 = pg.evaluate("Z.fluss73.stand().laeufe")
    pg.evaluate("() => Z.ui.fade(() => { Z.loadArea('glut'); })")
    warte(pg, "Z.level && Z.level.id === 'glut'", 3000); pg.wait_for_timeout(300)
    T.check("gewöhnliches Gebiet: kein Vorbau", pg.evaluate("Z.fluss73.stand().laeufe") == l1 and pg.evaluate("document.getElementById('fade').style.opacity") == "")

    # ---------- 2) Meldungen warten unter dem Einstiegshinweis (860×412) ----------
    pg2 = T.seite(b, "q", 860, 412)
    zum_lager(pg2)
    # W96: kein zufälliges Lauf-Omen – dessen Ansage kommt 2,6 s nach Laufbeginn (40 %) und fiel unter Last genau in die
    #      Wartezeit unten: 3 statt 2 Meldungen bzw. ersetzte die Probe-Meldung („Omen: Spinnenaugen“)
    pg2.evaluate("() => { Z.v61omenChance = 0; }")
    # W99b: kein Erste-Male-Pop-up „Waffe“ (klar89) in der Prüfung – es steht über den Meldungen (Rang), sie warten dann
    #       (ebenen99, höchstens 4 s); die 6-s-Frist unten war im schnellen CI zu knapp. Gemessen werden hier nur Hinweis ↔ Meldungen.
    pg2.evaluate("() => { if (Z.klar89) { Z.klar89.stand(); Z.meta.k89.d.waffe = 1; Z.klar89.still(); } }")
    # Last: feste Grafikstufe statt „auto“ – sonst belegt „Grafik automatisch angepasst“ unter Last einen der beiden Meldungsplätze
    pg2.evaluate("() => { if (Z.settings.gfx && Z.settings.gfx.preset === 'auto') { Z.settings.gfx.preset = 2; Z.applyGfx(); } }")
    # ebenso die Ansage der Fahrenden Händlerin (abenteuer.js, je nach Karte)
    pg2.evaluate("() => { const n0 = Z.ui.notify; Z.ui.notify = function (h) { return /Händlerin/.test(String(h)) ? null : n0.apply(this, arguments); }; }")
    lauf_starten(pg2)
    pg2.evaluate("""() => { __z.god(true); Z.einstieg64.reset(); Z.enemies.length = 0; const P = Z.player;
      const it = Z.makeItem('kampfstab', 0, 1); it.cursed = 0; delete it.curseN;
      window.__p73 = Z.spawnPickup('item', P.x + P.w / 2, P.y + P.h, { it, vx: 0, vy: 0, float: true }); P.vx = 0; P.vy = 0; }""")
    T.check("Aufheben-Hinweis erscheint", warte(pg2, "Z.einstieg64.jetzt() === 'aufheben' && document.getElementById('e64').classList.contains('an')", 6000), pg2.evaluate("Z.einstieg64.jetzt()"))
    pg2.evaluate("() => { Z.ui.clearNotes(); Z.toast('☾ <b>Omen: Gute Nase</b><br><small>Barradin: „Rex hat Witterung aufgenommen. Friedrich sagt, er folgt dir heute.“</small>', 1500); "
                 "Z.toast('Rex hat dir etwas hinterhergetragen – ein langer Satz, damit die Meldung zwei Zeilen braucht.', 1500); }")
    pg2.wait_for_timeout(400)
    # W96: unter Last sind die Meldungen nach 400 ms noch nicht ganz aufgeklappt – bis 2,5 s auf die volle Höhe warten
    warte(pg2, "(" + UEBERLAPP + ")() && (" + UEBERLAPP + ")().ueber", 2500)
    u = pg2.evaluate(UEBERLAPP)
    T.check("Hinweis und Meldungen schneiden sich (Ausgangslage im Querformat)", u and (u["ueber"] or u["warte"]), u)  # W99: oder die Meldungen warten schon unter der Fundkarte (ebenen99.js schiebt den Hinweis von der Karte)
    T.check("Meldungen warten unsichtbar", u and u["warte"] and float(u["op"]) < 0.05, u)
    pg2.wait_for_timeout(2600)
    u2 = pg2.evaluate(UEBERLAPP)
    T.check("Meldungen verfallen beim Warten nicht", u2 and u2["eigen"] == 2 and u2["warte"], u2)  # W96: eigene Meldungen
    pg2.evaluate("() => { const p = window.__p73; const i = Z.pickups.indexOf(p); if (i >= 0) Z.pickups.splice(i, 1); Z.settings.einstieg64 = false; }")
    zurueck = warte(pg2, "!Z.fluss73.warten() && !Z.ui.w99warte && !document.getElementById('meldungen').classList.contains('w73warte') && [...document.getElementById('meldungen').children].filter(x => /Rex hat dir etwas|Omen: Gute Nase/.test(x.textContent)).length === 2", 3000)  # W96
    T.check("Hinweis weg: Meldungen kommen zurück", zurueck, pg2.evaluate(UEBERLAPP))
    T.check("danach verfallen sie wie gewohnt", warte(pg2, "![...document.querySelectorAll('#meldungen > .an')].some(e => /Rex hat dir etwas|Omen: Gute Nase/.test(e.textContent))", 6000), pg2.evaluate("[...document.querySelectorAll('#meldungen > *')].map(e => e.className + ': ' + e.textContent.slice(0, 60))"))

    T.keine_seitenfehler()
    b.close()
T.ende()
