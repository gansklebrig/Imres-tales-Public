"""W99 Ebenen (ebenen99.js): nichts liegt über etwas Wichtigem.
1) In 412×860 und 860×412 (Touch), 1280×800 und 1920×1080: Szenen herbeiführen (Fundkarte mit Einstiegshinweis „Aufheben“
   und Erste-Male-Pop-up, Sprechblase + Meldungen + Pop-up „Gegner“, Boss-Titelkarte + Sprechblase + Pop-up „Fähigkeit“) und
   die Rechtecke aller sichtbaren Ebenen messen (getBoundingClientRect; Z.ebenen99.ebenen() meldet dieselben): kein Text über
   Text, kein Text über einem Touch-Knopf, kein Text (außer Meldungen) über dem HUD.
   Bekannte Fälle ausdrücklich: Hochformat – Fundkarte nie über dem (auch zurückgetretenen) Pop-up und dem Aufheben-Hinweis;
   Querformat – Pop-up über „Rolle“ gelegt → weicht aus oder tritt zurück. Mit Schalter aus kommt die Überlappung zurück
   (der Test sieht sie also).
2) Spieler 2 zeichnet in der reinen Weltlage, während Ezekiel sich ständig umdreht (W80-Umdrehen) – ohne W99 erbte er
   Spiegelung/Stauchung und sprang quer übers Bild.
3) Fenster über Fenster: das onClose des unteren Fensters läuft nach dem Schließen des oberen (nicht mehr verloren);
   Neuzeichnen derselben Fensterart stapelt nicht. Schalter „Hinweise weichen aus“ im Komfort-Menü. Billig, keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("ebenen99")
GROESSEN = [("hoch", 412, 860, True), ("quer", 860, 412, True), ("pc", 1280, 800, False), ("gross", 1920, 1080, False)]

# alle sichtbaren Ebenen (Deckkraft der Kette ≥ 0,3 – auch ein zurückgetretenes Pop-up mit 0,12 zählt, wenn es über etwas liegt)
MESSEN = """() => {
  const EB = { card: '#card', lagerkarte: '#w65karte', k89: '#k89', e64: '#e64', chronik: '#w56-chronik', bubble: '#bubble',
    banner: '#banner', meldung: '#meldungen > *', k68: '#k68', prompt: '#prompt', lupe: '#k89lupe' };
  const deck = el => { let o = 1, n = el; while (n && n.nodeType === 1) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || n.hidden) return 0; o *= +cs.opacity; n = n.parentElement; } return o; };
  const R = (r, k, o) => ({ k, o: +o.toFixed(2), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) });
  const eb = [], touch = [], hud = [];
  for (const k in EB) document.querySelectorAll(EB[k]).forEach(el => {
    const o = deck(el); if (o < 0.1) return; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    eb.push(R(r, k, o)); });
  document.querySelectorAll('#touch .tb').forEach(el => { if (el.offsetParent && deck(el) > 0.05) touch.push(R(el.getBoundingClientRect(), el.id, 1)); });
  document.querySelectorAll('#hpbar, #hud .res, #area, #minimap, #hud .hb .slot, #bossbar').forEach(el => { if (el.offsetParent) { const r = el.getBoundingClientRect(); if (r.width > 2) hud.push(R(r, el.id || el.className, 1)); } });
  const s = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
  const text = [], knopf = [], anz = [];
  for (let i = 0; i < eb.length; i++) {
    for (let j = i + 1; j < eb.length; j++) if (s(eb[i], eb[j]) && !(eb[i].k === 'meldung' && eb[j].k === 'meldung')) text.push([eb[i].k, eb[j].k]);
    for (const t of touch) if (s(eb[i], t)) knopf.push([eb[i].k, t.k]);
    if (eb[i].k !== 'meldung' && eb[i].k !== 'banner') for (const h of hud) if (s(eb[i], h)) anz.push([eb[i].k, h.k]);
  }
  return { eb, text, knopf, anz, gemeldet: Z.ebenen99.ebenen().length };
}"""
TOUCH = "() => { Z.ui.touchOn = true; Z.input.device = 'touch'; }"
RUHE = "() => { const P = Z.player; __z.god(true); for (const e of Z.enemies) { e.x = P.x + 4000; e.y = P.y - 2000; e.aware = false; } }"
FUND = """() => { const P = Z.player; Z.klar89.still(); delete Z.meta.k89.d.waffe; try { Z.einstieg64.reset(); } catch (_) {}
  const it = Z.makeItem('kurzschwert', 0, 1); it.cursed = 0; delete it.curseN;
  window.__p99 = Z.spawnPickup('item', P.x + P.w / 2 + 6, P.y + P.h - 2, { it, vx: 0, vy: 0 }); P.vx = 0; }"""
FUND_WEG = "() => { const i = Z.pickups.indexOf(window.__p99); if (i >= 0) Z.pickups.splice(i, 1); Z.klar89.still(); }"
VIEL = """() => { const P = Z.player;
  Z.ui.say(P.x + 30, P.y - 20, 'Barradin', 'Pass auf, da vorne lauert etwas – und es hat Hunger.', 6000);
  Z.toast('<b>Geheimnis 1/7</b><br><small>Ein Gang hinter dem Wasserfall</small>', 4000); Z.toast('Rex hat dir etwas hinterhergetragen.', 4000);
  Z.klar89.still(); delete Z.meta.k89.d.gegner; Z.klar89.zeige('gegner'); }"""
BOSS = """() => { const d = Z.BOSSDEF.glasstab || Object.values(Z.BOSSDEF)[0]; Z.ui.bossIntro({ def: d });
  Z.toast('Die Tür schließt sich hinter dir.', 4000); Z.klar89.still(); delete Z.meta.k89.d.faeh; Z.klar89.zeige('faeh'); }"""
# Pop-up über einen Touch-Knopf legen (klar89 legt es nur neu, wenn sich seine eigene Wahl ändert)
UEBER_KNOPF = """([id]) => { Z.klar89.still(); delete Z.meta.k89.d.gegner; Z.klar89.zeige('gegner'); const k = document.getElementById('k89'), b = document.getElementById(id).getBoundingClientRect();
  k.classList.remove('zurueck'); k.style.transform = 'translate(' + Math.round(b.left - 40) + 'px,' + Math.round(b.top + 4) + 'px)'; return true; }"""
K89_KNOPF = """([id]) => { const k = document.getElementById('k89'); if (!k.classList.contains('an')) return null; const a = k.getBoundingClientRect(), b = document.getElementById(id).getBoundingClientRect();
  const o = (() => { let o = 1, n = k; while (n && n.nodeType === 1) { o *= +getComputedStyle(n).opacity; n = n.parentElement; } return o; })();
  return { ueber: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, sichtbar: o > 0.1 && getComputedStyle(k).visibility !== 'hidden' }; }"""
P2 = """async ([an]) => {
  Z.settings.ebenen99 = an;
  const K = Z.koop, P2 = K.p2, E = Z.player, rec = []; let M = null;
  Z.haken.vor('drawBeforePlayer', 't99m', a => { if (a[0] && a[0].canvas && a[0].canvas.id === 'cv') M = a[0].getTransform(); });
  Z.haken.vor('drawPlayer', 't99', a => { if (a[1] === P2 && M && a[0].canvas && a[0].canvas.id === 'cv') { const t = a[0].getTransform();
    rec.push([t.a / M.a, t.d / M.d, t.b, t.c, t.e - M.e, t.f - M.f]); } });
  const iv = setInterval(() => { E.face = -E.face; }, 45);
  await new Promise(r => setTimeout(r, 1800)); /* W99d: unter Last kamen in 0,9 s nur 9 Bilder */
  clearInterval(iv);
  Z.haken.vor('drawPlayer', 't99', () => {}); Z.haken.vor('drawBeforePlayer', 't99m', () => {});
  const schief = rec.filter(x => Math.abs(x[0] - 1) > 0.01 || Math.abs(x[1] - 1) > 0.01 || Math.abs(x[2]) > 0.01 || Math.abs(x[3]) > 0.01 || Math.abs(x[4]) > 0.5 || Math.abs(x[5]) > 0.5);
  return { n: rec.length, schief: schief.length, bsp: schief.slice(0, 2).map(x => x.map(v => +v.toFixed(2))) };
}"""


def szene(pg, kurz, name, js, ms=1500):
    pg.evaluate(js); pg.wait_for_timeout(ms)
    m = pg.evaluate(MESSEN)
    T.check("%s %s: kein Text über Text" % (kurz, name), not m["text"], m["text"] or "")
    T.check("%s %s: kein Text über einem Touch-Knopf" % (kurz, name), not m["knopf"], m["knopf"] or "")
    T.check("%s %s: kein Hinweis über dem HUD" % (kurz, name), not m["anz"], m["anz"] or "")
    return m


with sync_playwright() as pw:
    b = browser_starten(pw)
    for kurz, w, h, touch in GROESSEN:
        pg = T.seite(b, kurz, w, h, has_touch=touch, is_mobile=touch)
        zum_lager(pg)
        if kurz == "hoch":
            T.check("Modul geladen, Schalter an", pg.evaluate("!!Z.ebenen99 && Z.settings.ebenen99 === true && Z.ebenen99.stand().an"))
        if touch: pg.evaluate(TOUCH)
        lauf_starten(pg)
        if touch: pg.evaluate(TOUCH)
        pg.evaluate(RUHE); warte(pg, "!!Z.player.onGround", 3000)
        # auf langsamen Rechnern (CI) steht der Gebietsname länger; solange tritt die Karte hochkant zurück
        warte(pg, "(() => { const n = document.getElementById('banner'); return !n || n.hidden || !n.classList.contains('an'); })()", 15000)
        m = szene(pg, kurz, "Fundkarte", FUND, 1700)
        ks = [e["k"] for e in m["eb"]]
        T.check("%s Fundkarte: Karte und Aufheben-Hinweis sichtbar, Ebenen gemeldet" % kurz, "card" in ks and "e64" in ks and m["gemeldet"] >= 2, ks)
        if kurz == "hoch":
            # (a) zurückgetretenes Pop-up und Aufheben-Hinweis unter der Fundkarte?
            fa = pg.evaluate("""() => { const c = document.getElementById('card').getBoundingClientRect(), out = {};
              for (const id of ['k89', 'e64']) { const e = document.getElementById(id); if (!e || !e.classList.contains('an')) continue; const r = e.getBoundingClientRect();
                const ueber = r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top; const cs = getComputedStyle(e);
                out[id] = { ueber, unsichtbar: cs.visibility === 'hidden' || +cs.opacity === 0 }; } return out; }""")
            T.check("hoch: Fundkarte liegt weder über Pop-up noch über Aufheben-Hinweis", all((not v["ueber"]) or v["unsichtbar"] for v in fa.values()), fa)
        pg.evaluate(FUND_WEG); pg.wait_for_timeout(500)
        szene(pg, kurz, "Sprechblase+Meldungen+Pop-up", VIEL, 1000)
        pg.evaluate(RUHE); pg.wait_for_timeout(300)
        szene(pg, kurz, "Boss-Titelkarte", BOSS, 1300)
        if kurz == "quer":
            # (b) Pop-up über „Rolle“
            pg.wait_for_timeout(4200)
            pg.evaluate(UEBER_KNOPF, ["t-roll"]); pg.wait_for_timeout(500)
            r = pg.evaluate(K89_KNOPF, ["t-roll"])
            T.check("quer: Pop-up über „Rolle“ weicht aus oder tritt zurück", r and (not r["ueber"] or not r["sichtbar"]), r)
            pg.evaluate("() => { Z.settings.ebenen99 = false; }")
            pg.evaluate(UEBER_KNOPF, ["t-roll"]); pg.wait_for_timeout(400)
            r0 = pg.evaluate(K89_KNOPF, ["t-roll"])
            T.check("quer: Schalter aus → Überlappung wie früher (Messung greift)", r0 and r0["ueber"] and r0["sichtbar"], r0)
            T.check("quer: Schalter aus → keine Verschiebung/Klasse übrig", pg.evaluate("() => !document.querySelector('.e99weg, .e99durch') && ![...document.querySelectorAll('#k89, #e64, #card, #bubble')].some(e => e.style.translate)"))
            pg.evaluate("() => { Z.settings.ebenen99 = true; Z.klar89.still(); }")
        if kurz == "pc":
            st = pg.evaluate("Z.ebenen99.stand()")
            T.check("billig: unter 3 ms je Prüfung (ohne Last ≈ 0,25 ms)", st["laeufe"] > 20 and st["msJe"] < 3, st)
        pg.context.close(); T.seiten = []

    # ---------- 2) Spieler 2 ohne Ezekiels Verzerrungen ----------
    pg = T.seite(b, "p2", 1280, 800)
    zum_lager(pg); lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); Z.enemies.length = 0; window.__in2 = {}; Z.koop.joinRemote('G'); Z.koop.setInputSource(() => window.__in2); }")
    pg.wait_for_timeout(500); pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.evaluate("() => { const E = Z.player, P = Z.koop.p2; P.x = E.x + 40; P.y = E.y; P.vx = 0; }"); pg.wait_for_timeout(500)
    a0 = pg.evaluate(P2, [False])
    T.check("ohne W99: Spieler 2 erbt Ezekiels Umdrehen (Ausgangslage, Messung greift)", a0["n"] >= 10 and a0["schief"] >= 3, a0)
    a1 = pg.evaluate(P2, [True])
    T.check("Spieler 2 zeichnet nur mit eigener Lage (keine fremde Stauchung/Spiegelung/Versatz)", a1["n"] >= 10 and a1["schief"] == 0, a1)
    T.check("Rex/Spieler 2 umhüllt", pg.evaluate("!!(Z.koop.w93zeichne._e99 && Z.drawRex._e99) && Z.ebenen99.stand().p2 > 0"))

    # ---------- 3) Fenster über Fenster ----------
    r = pg.evaluate("""async () => { const ui = Z.ui; ui.modalOpen && (ui.onClose = null, ui.close()); window.__fa = 0; window.__fb = 0; window.__fr = 0;
      ui.open('<p>A</p><div class="knoepfe"><button data-act="close">x</button></div>', { cls: 'schmal', onClose: () => { __fa++; } });
      ui.open('<p>B</p><div class="knoepfe"><button data-act="close">x</button></div>', { cls: 'breit', onClose: () => { __fb++; } });
      ui.close(); await new Promise(r => setTimeout(r, 300));
      const nachB = { a: __fa, b: __fb, offen: ui.modalOpen };
      /* Neuzeichnen derselben Art: nicht stapeln */
      ui.open('<p>R1</p>', { cls: 'schmal', onClose: () => { __fr++; } }); ui.open('<p>R2</p>', { cls: 'schmal', onClose: () => { __fr += 10; } });
      ui.close(); await new Promise(r => setTimeout(r, 300));
      /* Folgefenster aus onClose: unteres Versprechen wartet darauf */
      window.__fc = 0;
      ui.open('<p>C</p>', { cls: 'schmal', onClose: () => { __fc++; } });
      ui.open('<p>D</p>', { cls: 'breit', onClose: () => { ui.open('<p>E</p>', { cls: 'gross' }); } });
      ui.close(); await new Promise(r => setTimeout(r, 300));
      const vorE = __fc; ui.close(); await new Promise(r => setTimeout(r, 300));
      return { nachB, r: __fr, vorE, nachE: __fc, offen: ui.modalOpen }; }""")
    T.check("Fenster über Fenster: onClose des unteren läuft nach dem oberen", r["nachB"] == {"a": 1, "b": 1, "offen": False}, r)
    T.check("Neuzeichnen derselben Fensterart stapelt nicht", r["r"] == 10, r)
    T.check("Folgefenster: unteres onClose wartet, bis alles zu ist", r["vorE"] == 0 and r["nachE"] == 1 and not r["offen"], r)
    pg.evaluate("() => { Z.ui.komfort(); }"); pg.wait_for_timeout(300)
    T.check("Komfort: Schalter „Hinweise weichen aus“", pg.evaluate("!!document.querySelector('#modal [data-k=\"ebenen99\"] [data-act=\"e99set\"]')"))
    pg.evaluate("() => { document.querySelector('#modal [data-act=\"e99set\"][data-arg=\"false\"]').click(); }")
    T.check("Schalter aus wirkt und wird gespeichert", pg.evaluate("Z.settings.ebenen99 === false && JSON.parse(localStorage.getItem('imres-zerstoerer-einst')).ebenen99 === false"))
    pg.evaluate("() => { Z.settings.ebenen99 = true; Z.saveSettings(); }")

    # ---------- kleiner Schirm (Anzeige 72 %): Fundkarte unter der Titelkarte ----------
    # Früher pendelte die Karte in jedem Lauf zwischen zwei Plätzen (translate zählt in den Maßen des Elements, gemessen wird in
    # Bildschirmpunkten); traf das mit einer Änderung der Titelkarte zusammen, drehte sich der Beobachter endlos im Kreis: Spiel eingefroren.
    pg.context.close(); pg = T.seite(b, "klein", 640, 360); zum_lager(pg)
    pg.evaluate("Z.meta.tut = true; Z.startRun()"); pg.wait_for_timeout(1500); pg.evaluate("Z.ui.modalOpen && Z.ui.close()"); pg.wait_for_timeout(5500)
    r = pg.evaluate("""async () => { const b = document.getElementById('banner'), c = document.getElementById('card'), w = ms => new Promise(r => setTimeout(r, ms)), aus = {};
      b.innerHTML = '<b>Der Torhof</b><small>Mondlicht über der Feste der Fäden – Die Zugbrücke ist unten. Niemand hält Wache. Natürlich nicht.</small>';
      Object.defineProperty(c, 'hidden', { get: () => false, set: () => {}, configurable: true }); c.removeAttribute('hidden');
      c.innerHTML = '<h4>Kurzschwert</h4><p>Eine Probe mit etwas mehr Text, damit die Karte hoch wird.</p><ul><li>eins</li><li>zwei</li><li>drei</li></ul>';
      Object.defineProperty(c.style, 'transform', { get: () => '', set: () => {}, configurable: true });
      for (const [x, y] of [[254, 60], [120, 40], [300, 120]]) { c.style.setProperty('transform', 'translate(' + x + 'px,' + y + 'px)'); const L = [], l0 = Z.ebenen99.stand().laeufe; let ueber = 0;
        for (let i = 0; i < 20; i++) { b.classList.add('an'); document.body.classList.add('banner-an'); await w(40); if (i < 6) continue; const q = c.getBoundingClientRect(), t = b.getBoundingClientRect(); L.push(Math.round(q.left) + ',' + Math.round(q.top)); if (q.left < t.right && q.right > t.left && q.top < t.bottom && q.bottom > t.top) ueber++; }
        aus[x + '/' + y] = { zoom: +getComputedStyle(c).zoom, plaetze: new Set(L).size, ueber, laeufe: Z.ebenen99.stand().laeufe - l0 }; }
      delete c.hidden; delete c.style.transform; c.hidden = true; return aus; }""")
    T.check("klein: Fundkarte findet neben der Titelkarte einen Platz und bleibt dort (kein Pendeln)", all(v["zoom"] < 1 and v["plaetze"] <= 2 and v["ueber"] == 0 for v in r.values()), r)
    T.check("klein: eigene Änderungen wecken den Beobachter nicht (Läufe begrenzt)", all(v["laeufe"] < 120 for v in r.values()), {k: v["laeufe"] for k, v in r.items()})

    T.keine_seitenfehler()
    b.close()
T.ende()
