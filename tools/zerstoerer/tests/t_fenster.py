"""Pausen-, Todes- und Endfenster (Z.fenster in haken.js): Module ergänzen Knöpfe und Zeilen über eine Anmeldung.
1) Pausenmenü: feste Reihenfolge der Knöpfe; Omen, Lage, Tagesprüfung und Tiefe stehen zusammen in der Infospalte und zerreißen das
   Raster nicht (früher schob die erste Zeile die Knöpfe in eine schmale Spalte und verdrängte die anderen Zeilen).
2) Nichts gerät in ein fremdes offenes Fenster. 3) Bossrausch und Riss: das Endfenster wird aufgehalten, ohne dass jemand etwas verbucht.
4) Todesfenster: Abbruch und Tod gehen an die richtigen Stellen."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

T = Pruefung("fenster")
ZU = "() => { for (let i = 0; i < 5 && Z.ui.modalOpen; i++) { Z.ui.clearQueue && Z.ui.clearQueue(); Z.ui.onClose = null; Z.ui.close(); } }"
KNOEPFE = "() => [...document.querySelectorAll('#modal .pausenmenue .knoepfe button')].map(b => b.dataset.act)"
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "f", 1280, 720)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate(ZU)
    pg.evaluate("Z.ui.pause()"); pg.wait_for_timeout(300)
    k = pg.evaluate(KNOEPFE)
    T.check("Pausenmenü: Weiter zuerst, dann Ziele; Aufgeben und Titel am Ende", k[0] == "close" and k[1] == "zlOpenBuch" and k.index("abort") > k.index("settings") and k.index("tbEingang") == k.index("abort") - 1, k)
    T.check("Erfolge, Aufträge und Lexikon sind da, jeder Knopf einmal", all(a in k for a in ("abAchP", "aufListe", "lx102auf")) and len(k) == len(set(k)), k)
    pg.evaluate(ZU)
    r = pg.evaluate("""() => { const R = Z.run; R.v61omen = 'rex'; R.w38tag = { rules: ['glas'], d: 'x', areaT: 3 }; R.w38tiefe = { n: 3, maxN: 3, hist: [], cur: 'torhof', next: 'keller' };
      Z.ui.pause(); const m = document.getElementById('modal'), sp = m.querySelector('.p-spalten'), kn = m.querySelector('.knoepfe').getBoundingClientRect(), info = m.querySelector('.p-info');
      const r = { kinder: sp.children.length, zeilen: ['.v61-pause', '.w38-lage', '.w38-tiefpause'].map(q => info.querySelectorAll(q).length), breit: Math.round(kn.width), info: Math.round(info.getBoundingClientRect().width), passt: m.querySelector('.mbox').getBoundingClientRect().bottom <= innerHeight };
      delete R.w38tag; delete R.w38tiefe; return r; }""")
    T.check("Omen, Tagesprüfung und Tiefe stehen alle drei in der Infospalte, das Raster bleibt zweispaltig", r["kinder"] == 2 and r["zeilen"] == [1, 1, 1], r)
    T.check("die Knöpfe behalten ihre Breite, das Fenster passt ins Bild", r["breit"] > r["info"] and r["passt"], r)
    pg.evaluate(ZU)
    f = pg.evaluate("""() => { Z.ui.open('<h2>X</h2><div class="knoepfe"><button data-act="close">zu</button></div>', {}); const vor = document.querySelector('#modal .mbox').innerHTML; Z.ui.pause(); return vor === document.querySelector('#modal .mbox').innerHTML; }""")
    T.check("Pause bei offenem anderem Fenster ändert dieses nicht", f)
    pg.evaluate(ZU); pg.evaluate("Z.ui.codex(0)"); pg.wait_for_timeout(300)
    c = pg.evaluate("() => { const b = document.querySelector('#modal .mbox'); return [Math.round(b.scrollTop), b.scrollHeight > b.clientHeight + 100, (document.activeElement.dataset || {}).act]; }")
    T.check("Fundbuch beginnt oben beim Reiter, nicht am Ende der Liste", c[0] == 0 and c[1] and c[2] == "codexTab", c)
    pg.evaluate(ZU)
    e = pg.evaluate("""() => { const M = Z.meta, w0 = M.wins, o = {}; M.bonus.riss = 1; Z.level.riftPending = true; Z.level.rift = null;
      Z.ui.ending('tiefe'); o.riss = !!Z.level.rift; o.zu = !Z.ui.modalOpen; o.siege = M.wins - w0; Z.level.rift = null; Z.level.riftPending = false; delete M.bonus.riss;
      Z.ui.deathScreen({ abort: true }); o.abbruch = document.querySelector('#modal h2').textContent; return o; }""")
    T.check("Riss vor dem Ende: kein Endfenster, nichts verbucht", e["riss"] and e["zu"] and e["siege"] == 0, e)
    T.check("Lauf aufgeben zeigt „Umgekehrt“", e["abbruch"].strip() == "Umgekehrt", e["abbruch"])
    pg.evaluate(ZU)
    pg.evaluate("Z.ui.deathScreen({})"); pg.wait_for_timeout(200)
    t = pg.evaluate("() => ({ n: document.querySelectorAll('#modal .e64-tod').length, k: document.querySelectorAll('#modal .e64-tod.k89').length, knopf: !!document.querySelector('#modal .knoepfe button') })")
    T.check("erster Tod: die Erklärung steht einmal da und ist gegliedert", t["n"] == t["k"] and t["n"] <= 1 and t["knopf"], t)
    pg.evaluate(ZU)
    e = pg.evaluate("""() => { const w0 = Z.meta.wins; Z.ui.ending('tiefe'); const m = document.getElementById('modal'); return { siege: Z.meta.wins - w0, ende: !!m.querySelector('.endfenster'), abspann: m.querySelectorAll('[data-act="w67abspann"]').length }; }""")
    T.check("Endfenster: einmal gezählt, Abspann-Knopf einmal da", e == {"siege": 1, "ende": True, "abspann": 1}, e)
    li = pg.evaluate("['pause', 'deathScreen', 'ending'].map(w => Z.fenster.liste(w).length)")
    T.check("alle drei Fenster laufen über die Anmeldung", li[0] >= 11 and li[1] >= 10 and li[2] >= 10, li)
    T.keine_seitenfehler()
    b.close()
T.ende()
