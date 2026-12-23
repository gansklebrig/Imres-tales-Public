"""W104 Takt (takt104.js): Hinweis-Dramaturgie – eins nach dem anderen.
1) Neuer Spielstand, 1280×800, erster Torhof-Besuch mit Waffe, Gegner, Omen/Rex-Meldung: nie mehr als EIN Lern-Hinweis
   (Einstiegshinweis, Erste-Male-Pop-up, Koop-Hinweis, „📖 Neu“) zugleich; höchstens 4 Texte gleichzeitig (vorher 6);
   Ankunft: Gebietsname → Zielzeile (nicht zugleich mit dem Namen) → erster Hinweis danach.
2) Reihenfolge nach Bedarf: Waffe in Reichweite → „Aufheben“ vor Barradins „Ziel“-Pop-up; das Pop-up wartet und kommt
   danach mit voller Zeit (verfällt nicht ungesehen). Gegner nah drängelt vor („Angreifen“), das verdrängte Pop-up wartet
   unsichtbar und kommt danach zurück. „📖 Neu“ wartet hinter Lern-Hinweisen und kommt danach.
3) Beiläufige Meldung (Rex) im ersten Lauf wartet, solange ein Lern-Hinweis steht, und kommt danach (nichts verfällt);
   Warnungen/Antworten (Rang 3) kommen sofort.
4) Wiederkehrer (5 Läufe) und Schalter aus: Taktgeber aus, Meldungen sofort, Zielzeile ohne Verzögerung.
5) Handy hoch 412×860 und quer 860×412: höchstens ein Lern-Hinweis, höchstens 4 Texte. Komfort-Schalter. Keine Seitenfehler."""
import json
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("takt104")
ZAEHL = """() => {
  const sicht = el => { if (!el || !el.isConnected) return 0; const q = el.getBoundingClientRect(); if (q.width < 2 || q.height < 2) return 0;
    let o = 1, n = el; while (n && n.nodeType === 1) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= +cs.opacity; n = n.parentElement; }
    return q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight ? o : 0; };
  const k = [], lern = ['e64', 'k89', 'k68', 'neu'];
  const add = (name, el, min) => { if (el && sicht(el) > (min || 0.3)) k.push(name); };
  const q = s => document.querySelector(s);
  const ban = q('#banner'); if (ban && ban.classList.contains('an')) add('banner', ban);
  const e = q('#e64'); if (e && e.classList.contains('an')) add('e64', e);
  const p = q('#k89'); if (p && p.classList.contains('an') && !p.classList.contains('zurueck')) add('k89', p);
  const k6 = q('#k68'); if (k6 && k6.classList.contains('an')) add('k68', k6);
  const lz = q('#lx102ziel .lz'); if (lz && lz.classList.contains('an')) add('ziel', lz);
  const ln = q('#lx102ziel .ln'); if (ln && ln.classList.contains('an') && !ln.hidden) add('neu', ln);
  document.querySelectorAll('#meldungen > .meldung.an').forEach((m, i) => add('meld:' + m.textContent.replace(/\\s+/g, ' ').trim().slice(0, 24), m));
  const c = q('#card'); if (c && !c.hidden) add('card', c);
  const pr = q('#prompt'); if (pr && !pr.hidden && pr.textContent.trim()) add('prompt', pr);
  const bu = q('#bubble'); if (bu && !bu.hidden) add('bubble', bu);
  const ch = q('#w56-chronik'); if (ch && ch.classList.contains('an')) add('chronik', ch);
  const lk = q('#w65karte'); if (lk && !lk.hidden) add('lagerkarte', lk);
  document.querySelectorAll('.weltmeldung').forEach(w => add('welt:' + w.textContent.trim().slice(0, 16), w));
  const mk = q('#k89marke'); if (mk && !mk.hidden) add('marke', mk);
  return { n: k.length, lern: k.filter(x => lern.indexOf(x) >= 0).length, k };
}"""

STARTE = "() => { window.__zl = []; window.__zlT0 = performance.now(); clearInterval(window.__zlI); window.__zlI = setInterval(() => { try { const z = (" + ZAEHL + ")(); z.t = Math.round(performance.now() - __zlT0); z.h = Z.takt104.stand().halter; __zl.push(z); } catch (e) { __zl.push({ err: String(e) }); } }, 100); }"
SZENE = """() => { const P = Z.player; __z.god(true); const it = Z.makeItem('sicheln', 0, 1); it.cursed = 0; delete it.curseN;
  window.__w = Z.spawnPickup('item', P.x + P.w / 2 + 40, P.y + P.h, { it, vx: 0, vy: 0, float: true });
  Z.toast('Nundro hat dir hinterhergerufen und Heiltrank zugeworfen.');
  setTimeout(() => { window.__g = Z.spawnEnemy('goblin', P.x + 120, P.y + P.h - 20); if (__g) __g.aware = true; }, 2400);
  setTimeout(() => { if (window.__g) { __g.hp = 0; __g.dead = true; } }, 7400); }"""
# alle Gegner weit weg, Hinweis-Stände gezielt setzen (nur eigene Fälle offen)
RUHIG = """([offen89, offen64]) => { const P = Z.player; __z.god(true);
  for (const e of Z.enemies) { e.x = P.x + 5000; e.y = P.y - 3000; e.aware = false; }
  Z.pickups = Z.pickups.filter(p => p.kind !== 'item' && p.kind !== 'scroll' && p.kind !== 'chest');
  Z.klar89.stand(); for (const k of ['ziel','waffe','gegner','fern','falle','truhe','schrift','schrein','haendler','faeh']) Z.meta.k89.d[k] = offen89.indexOf(k) >= 0 ? 0 : 1;
  for (const k of offen89) delete Z.meta.k89.d[k];
  const d = Z.meta.e64.d; for (const k of ['aufheben','angriff','rolle','sprung','doppel','trank','faeh','schrift','truhe','tuer','splitter','gold','staender']) { if (offen64.indexOf(k) >= 0) delete d[k]; else d[k] = 1; }
  Z.klar89.still(); }"""
WAFFE = """() => { const P = Z.player, fy = P.y + P.h, cx = P.x + P.w / 2; let dx = 90;
  for (const c of [90, -90, 70, -70, 110, -110, 50, -50]) { let g = null; try { g = Z.groundY(cx + c, fy - 2); } catch (_) {} if (g != null && Math.abs(g - fy) < 2) { dx = c; break; } }
  const it = Z.makeItem('kurzschwert', 0, 1); it.cursed = 0; delete it.curseN; window.__w = Z.spawnPickup('item', cx + dx, fy - 2, { it, vx: 0, vy: 0 }); }"""
LAGE = "[Z.takt104.stand(), { tot: Z.player.dead, pause: !!Z.paused, fenster: !!Z.ui.modalOpen, wahl: !!Z.ui.choiceActive, verdeckt: !!Z.ui.verdeckt, k89: Z.klar89.stand(), ort: Z.level.id, m: Z.ui.modalOpen ? document.querySelector('#modal,.modal,.mbox').textContent.slice(0, 160) : '' }]"
SICHT = "(s) => { const el = document.querySelector(s); if (!el) return 0; const cs = getComputedStyle(el); return el.classList.contains('an') && cs.visibility !== 'hidden' ? +cs.opacity : 0; }"


def lernmax(z):
    return max([x.get("lern", 0) for x in z] or [0])


def textmax(z):
    # Systemmeldung „Grafik automatisch angepasst“ (kommt nur unter Last) und Weltschilder am Ort zählen nicht; gezählt wird, was in
    # zwei Stichproben hintereinander steht – ein Wechsel (alter Text geht, neuer kommt) darf sich für eine Probe überschneiden
    n = [len([k for k in x.get("k", []) if not k.startswith("meld:Grafik") and not k.startswith("welt:")]) for x in z] or [0]
    return max([min(a, b) for a, b in zip(n, n[1:])] or n)


def neue_seite(b, kurz, w, h, touch):
    pg = T.seite(b, kurz, w, h, has_touch=touch, is_mobile=touch)
    zum_lager(pg, takt104=True)
    return pg


with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- 1) erster Torhof-Besuch (PC) ----------
    pg = neue_seite(b, "pc", 1280, 800, False)
    T.check("Modul geladen, Schalter an, neuer Spielstand: Taktgeber an", pg.evaluate("!!Z.takt104 && Z.settings.takt104 === true && Z.takt104.an()"), pg.evaluate("Z.takt104 && Z.takt104.stand()"))
    pg.evaluate("() => { __z.give('kampfstab'); Z.v61omenChance = 1; }")
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start()")
    warte(pg, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 10000)
    pg.evaluate(STARTE)
    pg.wait_for_timeout(600)
    pg.evaluate(SZENE)
    pg.wait_for_timeout(15000)
    z = pg.evaluate("__zl"); log = pg.evaluate("Z.takt104.log()")
    T.check("nie mehr als EIN Lern-Hinweis zugleich (vorher 3)", lernmax(z) <= 1, [x for x in z if x.get("lern", 0) > 1][:3])
    T.check("höchstens 4 Texte gleichzeitig (vorher 6; ohne Last-Systemmeldung und Weltschilder)", textmax(z) <= 4, max(z, key=lambda x: x.get("n", 0)))
    T.check("Gebietsname und Zielzeile nie zugleich (erst Name, dann Ziel)", not any("banner" in x.get("k", []) and "ziel" in x.get("k", []) for x in z), [x for x in z if "banner" in x.get("k", [])][:2])
    a = [w for _, w in log]
    i_ank = next((i for i, w in enumerate(a) if w.startswith("ankunft torhof")), -1)
    i_ziel = next((i for i, w in enumerate(a) if w == "ziel" and i > i_ank), -1)
    erst = next((w for i, w in enumerate(a) if i > i_ank and w.startswith("an ")), "")
    i_erst = a.index(erst) if erst else -1
    T.check("Ankunft: Gebietsname → Ziel → erster Hinweis (Dringendes ausgenommen)", i_ank >= 0 and i_ziel > i_ank and (i_erst > i_ziel or erst.split(":")[-1] in ("rolle", "angriff", "trank")), a[:14])
    T.check("Rex/Omen-Meldung wartete in der Lernzeit", pg.evaluate("Z.takt104.stand().stat.gehalten") >= 1, pg.evaluate("Z.takt104.stand()"))

    # ---------- 2) Reihenfolge, nichts verfällt, Vordrängeln ----------
    pg.evaluate("clearInterval(__zlI)")
    pg.evaluate("() => { Z.ui.clearNotes(); }")
    # erst Ruhe schaffen (nichts offen, Lexikon-Einträge „📖 Neu: …“ still bekannt), dann „Ziel“ öffnen und SOFORT die Waffe hinlegen –
    # sonst zeigt sich das Ziel-Pop-up je nach Zufallsgebiet schon in der Wartezeit
    pg.evaluate(RUHIG, [[], ["aufheben", "angriff", "rolle"]])
    pg.evaluate("() => { const f = Z.meta.lex102.f; for (const e of Z.lexikon102.eintraege()) f[e.id] = 1; }")
    warte(pg, "Z.takt104.stand().wuensche.indexOf('neu:neu') < 0 && !Z.takt104.stand().halter", 20000)
    pg.evaluate("() => { (" + RUHIG + ")([['ziel'], ['aufheben', 'angriff', 'rolle']]); (" + WAFFE + ")(); }")  # in einem Zug, kein Bild dazwischen
    T.check("Waffe in Reichweite: „Aufheben“ steht, Barradins Ziel-Pop-up wartet", warte(pg, "Z.takt104.stand().halter === 'e64:aufheben' && Z.einstieg64.sichtbar() && !Z.klar89.stand().cur && Z.takt104.stand().wuensche.indexOf('k89:ziel') >= 0", 6000), pg.evaluate(LAGE))
    zz = pg.evaluate("(" + ZAEHL + ")()")
    T.check("solange: kein zweiter Lern-Hinweis sichtbar", zz["lern"] <= 1, zz)
    # Meldung (Rex) während des Hinweises: wartet; Warnung/Antwort (Rang 3): sofort
    pg.evaluate("() => { Z.toast('Rex hat dir eine Fackel hinterhergetragen.'); Z.ui.notify('Verriegelt – Test', { prio: 3 }); }")
    pg.wait_for_timeout(400)
    m = pg.evaluate("[...document.querySelectorAll('#meldungen > .meldung')].map(e => e.textContent)")
    T.check("beiläufige Meldung wartet, Antwort (Rang 3) kommt sofort", not any("Fackel" in t for t in m) and any("Verriegelt" in t for t in m), m)
    pg.evaluate("() => { const P = Z.player; P.slots.a2 = null; P.slots.a1 = null; Z.einstieg64.abhaken('aufheben'); const i = Z.pickups.indexOf(window.__w); if (i >= 0) Z.pickups.splice(i, 1); __z.give('kampfstab'); Z.meta.e64.d.angriff = 1; }")
    T.check("danach (nach kurzer Ruhe) kommt Barradins Ziel-Pop-up", warte(pg, "Z.klar89.stand().cur === 'ziel'", 5000), pg.evaluate(LAGE))
    pg.wait_for_timeout(600)
    # Gegner nah → „Angreifen“ drängelt vor
    pg.evaluate("() => { delete Z.meta.e64.d.angriff; const P = Z.player; window.__g = Z.spawnEnemy('goblin', P.x + 90, P.y + P.h - 20); if (__g) { __g.aware = true; __g.def = Object.assign({}, __g.def, { atks: [], spd: 0 }); __g.spd = 0; window.__gx = __g.x; window.__gI = setInterval(() => { if (__g.x < __gx + 1000) { __g.x = __gx; __g.vx = 0; } }, 16); } }")
    T.check("Gegner nah: „Angreifen“ drängelt vor, Pop-up wartet unsichtbar", warte(pg, "Z.takt104.stand().halter === 'e64:angriff' && Z.einstieg64.sichtbar() && Z.klar89.stand().cur === 'ziel' && document.getElementById('k89').classList.contains('t104weg')", 4000), pg.evaluate("[Z.takt104.stand(), Z.einstieg64.stand().cur, document.getElementById('k89').className]"))
    pg.evaluate("() => { clearInterval(window.__gI); Z.einstieg64.abhaken('angriff'); if (window.__g) { __g.x += 5000; __g.aware = false; } }")
    T.check("Gefahr vorbei: das Pop-up kommt zurück", warte(pg, "Z.klar89.stand().cur === 'ziel' && !document.getElementById('k89').classList.contains('t104weg') && Z.takt104.stand().halter === 'k89:ziel'", 5000), pg.evaluate(LAGE))
    # sichtbare Zeit des Pop-ups messen
    sicht = 0
    for _ in range(60):
        if pg.evaluate("Z.klar89.stand().cur") != "ziel":
            break
        sicht += 1 if pg.evaluate(SICHT, "#k89") > 0.5 else 0
        pg.wait_for_timeout(100)
    T.check("Pop-up insgesamt lange genug zu sehen (nicht ungesehen verfallen)", sicht >= 15, sicht)
    T.check("und die wartende Meldung (nichts verfallen)", warte(pg, "[...document.querySelectorAll('#meldungen > .meldung')].some(e => /Fackel/.test(e.textContent))", 12000), pg.evaluate(LAGE))
    # „Neu“ wartet hinter einem Lern-Hinweis
    pg.evaluate(RUHIG, [[], ["aufheben"]]); pg.wait_for_timeout(1400)
    pg.evaluate(WAFFE)
    warte(pg, "Z.takt104.stand().halter === 'e64:aufheben'", 4000)
    pg.evaluate("() => { delete Z.meta.lex102.f.truhe; Z.lexikon102.frei('truhe'); }")
    pg.wait_for_timeout(1500)
    T.check("„📖 Neu“ wartet, solange ein Lern-Hinweis steht", pg.evaluate(SICHT, "#lx102ziel .ln") < 0.1 and pg.evaluate("Z.einstieg64.sichtbar()"), pg.evaluate(LAGE))
    pg.evaluate("() => { Z.einstieg64.abhaken('aufheben'); const i = Z.pickups.indexOf(window.__w); if (i >= 0) Z.pickups.splice(i, 1); }")
    T.check("… und kommt danach", warte(pg, "/Neu: ?Truhen/.test(document.querySelector('#lx102ziel .ln').textContent) && document.querySelector('#lx102ziel .ln').classList.contains('an') && !document.querySelector('#lx102ziel .ln').classList.contains('t104weg')", 15000), pg.evaluate(LAGE))
    # Komfort-Schalter
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.komfort(); }"); pg.wait_for_timeout(300)
    T.check("Komfort: Zeile „Hinweise nacheinander“ (an/aus)", pg.evaluate("!!document.querySelector('#modal [data-k=takt104]') && document.querySelectorAll('#modal [data-k=takt104] .k-seg').length === 2 && /nacheinander/.test(document.querySelector('#modal [data-k=takt104]').textContent)"))
    pg.click("#modal [data-act=t104set][data-arg=false]"); pg.wait_for_timeout(150)
    T.check("Schalter aus: Taktgeber aus, gemerkt", pg.evaluate("Z.settings.takt104 === false && !Z.takt104.an()"))
    pg.evaluate("() => { Z.ui.close(); }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { Z.ui.clearNotes(); Z.toast('Rex hat dir einen Apfel hinterhergetragen.'); }"); pg.wait_for_timeout(250)
    T.check("Schalter aus: Meldung sofort", pg.evaluate("[...document.querySelectorAll('#meldungen > .meldung')].some(e => /Apfel/.test(e.textContent))"))
    pg.evaluate("() => { Z.settings.takt104 = true; }")

    # ---------- 4) Wiederkehrer ----------
    pg.evaluate("() => { Z.meta.runs = 5; Z.ui.clearNotes(); }")
    pg.evaluate("() => { const P = Z.player; window.__g2 = Z.spawnEnemy('goblin', P.x + 90, P.y + P.h - 20); if (__g2) __g2.aware = true; }")
    pg.wait_for_timeout(300)
    t0 = pg.evaluate("() => { window.__mt = performance.now(); Z.toast('Rex hat dir eine Birne hinterhergetragen.'); return 1; }")
    T.check("Wiederkehrer (5 Läufe): Taktgeber aus, Meldung ohne Verzögerung", pg.evaluate("!Z.takt104.an() && [...document.querySelectorAll('#meldungen > .meldung')].some(e => /Birne/.test(e.textContent))"), pg.evaluate("Z.takt104.stand()"))
    pg.evaluate("() => { if (window.__g2) { __g2.x += 5000; __g2.aware = false; } Z.ui.fade(() => { Z.run.route.push('hallen'); Z.loadArea('hallen'); }); }")
    warte(pg, "Z.level && Z.level.id === 'hallen'", 5000)
    pg.wait_for_timeout(200)
    T.check("Wiederkehrer: keine Ankunfts-Verzögerung (Zielzeile nicht zurückgehalten)", pg.evaluate("!document.body.classList.contains('t104zielspaet') && Z.takt104.stand().ankunft !== 'name'"), pg.evaluate("Z.takt104.stand()"))

    # ---------- 5) Handy hoch und quer ----------
    for kurz, w, h in [("hoch", 412, 860), ("quer", 860, 412)]:
        p2 = neue_seite(b, kurz, w, h, True)
        p2.evaluate("() => { __z.give('kampfstab'); Z.v61omenChance = 1; }")
        p2.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.meta.tut = true; __z.start()")
        warte(p2, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 10000)
        p2.evaluate(STARTE)
        p2.wait_for_timeout(600)
        p2.evaluate(SZENE)
        p2.wait_for_timeout(11000)
        z2 = p2.evaluate("__zl")
        T.check(kurz + ": nie mehr als ein Lern-Hinweis, höchstens 4 Texte", lernmax(z2) <= 1 and textmax(z2) <= 4, [lernmax(z2), max(z2, key=lambda x: x.get("n", 0))])
        p2.context.close()
        T.seiten = [s for s in T.seiten if s[0] != kurz]

    T.check("kein Blau im Glimmen der Zielzeile", "rgba(255,170,60" in pg.evaluate("document.getElementById('t104-stil').textContent") and not any(x in pg.evaluate("document.getElementById('t104-stil').textContent") for x in ["blue", "#00f", "rgb(0,0,255"]))
    T.keine_seitenfehler()
    b.close()
T.ende()
