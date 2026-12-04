"""W69 Synergie (synergie69.js): Prüft die Anzeige „⟡ Passt zu …“ und die neuen Kombi-Wirkungen.
Fundkarte eines Gegenstands am Boden zeigt passende Verbindungen zur getragenen Ausrüstung (Paarung Feuersturm und
Krit-Bedingung Glutaxt ↔ Feuertopf, Reaktion Giftbrand mit Drachenzahn), aber nichts bei Unpassendem; Ausrüstung im
Pausenmenü markiert aktive Verbindungen, „Ezekiel“ listet bereite Reaktionen; Wandlungsschrein-Karte und
Schriftrollen-Wahl ohne Fehler. Reaktionen: Splitterbruch (gefroren + schwerer Treffer → Splitter an Nachbarn, verlangsamt),
Giftbrand (Gift ≥ 3 + Brand → Schaden, Nachbarn vergiftet und entzündet, Abklingzeit je Gegner), Aderlass (Blutung ≥ 2 +
Krit; ohne Krit nichts), erste Auslösung im Spielstand vermerkt. Gaben Zunder, Fallensteller, Hetzjagd wirken; abschaltbar
(Z.syn69.an = false) und Online-Gast rechnet nichts. Schichten sitzen außen. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten

AUSRUESTEN = """(ids) => { const P = Z.player, mk = id => { if (!id) return null; const it = Z.makeItem(id, 1, 1); it.aff = []; it.runes = []; it.cursed = null; return it; };
  P.slots.a1 = mk(ids[0]); P.slots.a2 = mk(ids[1]); P.slots.s1 = mk(ids[2]); P.slots.s2 = mk(ids[3]); Z.recalcPlayer();
  if (P.mut) P.mut.length = 0; __z.step(120); return Object.keys(Z.SYNERGIES || {}).length; }"""

# Gegner nebeneinander vor Ezekiel, wach, ohne Angriffe; gibt Indizes zurück
TRUPP = """(n) => { const P = Z.player; Z.enemies.length = 0; const out = [];
  for (let i = 0; i < n; i++) { const e = Z.spawnEnemy('goblin', P.x + 90 + i * 22, P.y + P.h, {}); e.aware = true; e.spawnT = 0; e.sleep = false; e.elite = false; e.hp = e.hpMax = 5000; e.cd = 99; e.atkCd = 99; out.push(e); }
  for (const k in Z.syn69.stat) Z.syn69.stat[k] = 0; return out.length; }"""

T = Pruefung("synergie69")
with sync_playwright() as pw:
    b = browser_starten(pw)
    pg = T.seite(b, "s")
    zum_lager(pg)
    T.check("Modul geladen (Z.syn69 mit Hinweisen, Reaktionen, Gaben)", pg.evaluate(
        "!!(Z.syn69 && Z.syn69.hinweise && Z.syn69.R && Z.syn69.R.splitter && Z.mut.liste.some(g => g.id === 'zunder') && Z.mut.liste.some(g => g.id === 'hetzjagd'))"))
    l = {x["name"]: x for x in pg.evaluate("Z.haken.liste()")}
    T.check("Schichten außen an hitEnemy, killEnemy, addStatus, cardExtraHTML",
            all(k in l and l[k]["aussen"] and any(s.startswith("w69") for s in l[k]["schichten"]) for k in ("hitEnemy", "killEnemy", "addStatus", "cardExtraHTML")),
            {k: l.get(k) for k in ("hitEnemy", "killEnemy", "addStatus", "cardExtraHTML")})
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); }")

    # --- Anzeige: Fundkarte am Boden ---
    pg.evaluate(AUSRUESTEN, ["glutaxt", None, None, None])
    karte = pg.evaluate("""() => { const P = Z.player; Z.enemies.length = 0; const it = Z.makeItem('brandtopf', 1, 1); it.aff = []; it.runes = [];
      Z.pickups.length = 0; Z.spawnPickup('item', P.x + P.w / 2, P.y + P.h - 12, { it, vx: 0, vy: 0 });
      for (let i = 0; i < 20; i++) __z.step(1); return true; }""")
    pg.wait_for_timeout(600)  # die Fundkarte wird im Bildtakt (nicht im Rechenschritt) gesetzt
    karte = pg.evaluate("() => { const c = document.getElementById('card'); return { sichtbar: !c.hidden, html: c.innerHTML }; }")
    h = karte["html"]
    T.check("Fundkarte (Feuertopf zur Glutaxt): „Passt zu“ mit Paarung Feuersturm und Krit gegen Brennende",
            karte["sichtbar"] and "syn69" in h and "Feuersturm" in h and "Brennende" in h, h[-700:])
    leer = pg.evaluate("() => { const it = Z.makeItem('frostgranate', 1, 1); it.aff = []; it.runes = []; return Z.syn69.hinweise(it).length; }")
    T.check("unpassender Gegenstand (Frostgranate zur Glutaxt): kein Hinweis", leer == 0, leer)
    rk = pg.evaluate("() => { const it = Z.makeItem('drachenzahn', 1, 1); it.aff = []; it.runes = []; return Z.syn69.hinweise(it).map(b => b.art + ':' + b.t); }")
    T.check("Drachenzahn zur Glutaxt: Reaktion Giftbrand angezeigt", any(x.startswith("reakt:") and "Giftbrand" in x for x in rk), rk)
    en = pg.evaluate("""() => { const alt = Z.settings.lang; Z.settings.lang = 'en'; const it = Z.makeItem('brandtopf', 1, 1); it.aff = []; it.runes = [];
      const h = Z.cardExtraHTML(it); Z.settings.lang = alt; return h; }""")
    T.check("englisch: „Fits your gear“, Pairing Firestorm", "Fits your gear" in en and "Firestorm" in en, en[-300:])

    # --- Ausrüstung im Pausenmenü: aktive Verbindungen und bereite Reaktionen ---
    pg.evaluate(AUSRUESTEN, ["glutaxt", "drachenzahn", "brandtopf", None])
    g = pg.evaluate("""() => { Z.ui.gear(); const m = document.getElementById('modal'); const karten = [...m.querySelectorAll('.ag-karte')];
      const r = { n: m.querySelectorAll('.ag-karte .syn69').length, txt: m.innerText, kurz: '' }; Z.ui.close();
      return r; }""")
    T.check("Ausrüstung: aktive Verbindungen je Teil markiert (Feuersturm, Giftbrand)", g["n"] >= 2 and "Feuersturm" in g["txt"] and "Giftbrand" in g["txt"], (g["n"], g["txt"][:200]))
    T.check("Ezekiel: „Reaktionen bereit“ mit Giftbrand", "Reaktionen bereit" in g["txt"], "")
    kz = pg.evaluate("() => Z.syn69.kurzHTML(Z.player.slots.a1, 'a1')")
    T.check("Schnellansicht: kurze Markierung ⟡", "s69-kurz" in kz, kz)
    gabe = pg.evaluate("() => [Z.mutKarteExtra('zunder'), Z.mutKarteExtra('scharfschuetze')]")
    T.check("Wandlungsschrein: Zunder passt zur Brand-Ausrüstung, Scharfschütze (ohne Fernwaffe) nicht", "Passt" in gabe[0] and gabe[1] == "", gabe)
    rolle = pg.evaluate("""() => new Promise(res => { Z.ui.scrollChoice(); setTimeout(() => { const m = document.querySelector('#modal .rollenwahl');
      const r = { offen: !!m, s69: m ? m.dataset.s69 : null, n: m ? m.querySelectorAll('.s69-rolle').length : 0 }; Z.ui.close(); res(r); }, 400); })""")
    T.check("Schriftrollen-Wahl öffnet und wird ergänzt", rolle["offen"] and rolle["s69"] == "1", rolle)

    # --- Reaktionen ---
    pg.evaluate(AUSRUESTEN, ["kurzschwert", None, None, None])
    pg.evaluate(TRUPP, 3)
    sp = pg.evaluate("""() => { const [a, b2, c] = Z.enemies; Z.addStatus(a, 'stun', 1.6); a.frozenT = a.st.stun;
      const hb = b2.hp; Z.hitEnemy(a, 40, { src: 'melee', wallOk: true, heavy: true, kb: 10 });
      return { n: Z.syn69.stat.splitter, nachbar: hb - b2.hp, slow: b2.st.slow || 0, frozen: a.frozenT }; }""")
    T.check("Splitterbruch: gefroren + schwerer Treffer → Splitter treffen Nachbarn und verlangsamen", sp["n"] == 1 and sp["nachbar"] > 0 and sp["slow"] > 1, sp)
    sp2 = pg.evaluate("""() => { const a = Z.enemies[0]; Z.addStatus(a, 'stun', 1.6); a.frozenT = a.st.stun; Z.hitEnemy(a, 40, { src: 'melee', wallOk: true, kb: 10 }); return Z.syn69.stat.splitter; }""")
    T.check("Splitterbruch nicht bei leichtem Treffer", sp2 == 1, sp2)
    pg.evaluate(TRUPP, 3)
    gb = pg.evaluate("""() => { const [a, b2] = Z.enemies; Z.addStatus(a, 'poison', 4); const ha = a.hp, hb = b2.hp;
      Z.hitEnemy(a, 10, { src: 'melee', wallOk: true, eff: { burn: 1 } });
      const r = { n: Z.syn69.stat.giftbrand, schaden: ha - a.hp, nachbar: hb - b2.hp, gift: b2.st.poisonN || 0, brand: b2.st.burn || 0 };
      Z.hitEnemy(a, 10, { src: 'melee', wallOk: true, eff: { burn: 1 } }); r.n2 = Z.syn69.stat.giftbrand; return r; }""")
    T.check("Giftbrand: Gift ≥ 3 + Brand → Schaden, Nachbar vergiftet und entzündet", gb["n"] == 1 and gb["schaden"] > 10 and gb["nachbar"] > 0 and gb["gift"] >= 2 and gb["brand"] > 0, gb)
    T.check("Giftbrand: Abklingzeit je Gegner (zweiter Treffer sofort danach löst nicht aus)", gb["n2"] == 1, gb)
    pg.evaluate(TRUPP, 2)
    ad = pg.evaluate("""() => { const a = Z.enemies[0]; Z.addStatus(a, 'bleed', 3); const h0 = a.hp;
      Z.hitEnemy(a, 10, { src: 'melee', wallOk: true }); const ohne = Z.syn69.stat.aderlass, h1 = a.hp;
      Z.hitEnemy(a, 10, { src: 'melee', wallOk: true, crit: true }); return { ohne, mit: Z.syn69.stat.aderlass, extra: h1 - a.hp, bleed: a.st.bleed }; }""")
    T.check("Aderlass: Blutung + Krit löst aus, ohne Krit nicht", ad["ohne"] == 0 and ad["mit"] == 1 and ad["extra"] > 0, ad)
    meta = pg.evaluate("() => Object.assign({}, Z.meta.reakt69 || {})")
    T.check("erste Auslösungen im Spielstand vermerkt (Z.meta.reakt69)", all(meta.get(k) for k in ("splitter", "giftbrand", "aderlass")), meta)

    # --- Gaben ---
    pg.evaluate(TRUPP, 3)
    zu = pg.evaluate("""() => { const P = Z.player; Z.mut.gib(P, 'zunder'); const [a, b2, c] = Z.enemies; Z.addStatus(a, 'burn', 1);
      Z.killEnemy(a, {}); const r = { b: b2.st.burn || 0, c: c.st.burn || 0, n: Z.syn69.stat.zunder }; Z.mut.weg(P, 'zunder'); return r; }""")
    T.check("Gabe Zunder: Brand springt beim Tod auf Nachbarn über", zu["n"] == 1 and zu["b"] > 0 and zu["c"] > 0, zu)
    fa = pg.evaluate("""() => { const P = Z.player, e = Z.enemies[1]; e.st.root = 0; Z.addStatus(e, 'root', 1); const ohne = e.st.root; e.st.root = 0;
      Z.mut.gib(P, 'fallensteller'); Z.addStatus(e, 'root', 1); const mit = e.st.root;
      const h0 = e.hp; Z.hitEnemy(e, 100, { src: 'skill' }); const d1 = h0 - e.hp; e.st.root = 0; e.st.slow = 0; e.frozenT = 0; const h1 = e.hp; Z.hitEnemy(e, 100, { src: 'skill' }); const d2 = h1 - e.hp;
      Z.mut.weg(P, 'fallensteller'); return { ohne, mit, d1, d2 }; }""")
    T.check("Gabe Fallensteller: Fessel +0,5 s, Fähigkeiten +35 % gegen Gefesselte", abs(fa["mit"] - fa["ohne"] - 0.5) < 0.01 and fa["d1"] > fa["d2"] * 1.25, fa)
    hz = pg.evaluate("""() => { const P = Z.player, e = Z.enemies[2], it = P.slots.a1; e.st.burn = 0; e.st.poison = 0; e.st.bleed = 0;
      const h0 = e.hp; Z.mut.gib(P, 'hetzjagd'); Z.hitEnemy(e, 100, { src: 'ranged', it }); const d0 = h0 - e.hp;
      e.st.burn = 2; e.st.burnLvl = 0.0001; const h1 = e.hp; Z.hitEnemy(e, 100, { src: 'ranged', it }); const d1 = h1 - e.hp; Z.mut.weg(P, 'hetzjagd'); e.st.burn = 0; return { d0, d1 }; }""")
    T.check("Gabe Hetzjagd: Fernkampftreffer gegen Brennende +20 %", hz["d1"] >= hz["d0"] * 1.15, hz)

    # --- abschaltbar, Online-Gast ---
    pg.evaluate(TRUPP, 2)
    aus = pg.evaluate("""() => { Z.syn69.an = false; const a = Z.enemies[0]; Z.addStatus(a, 'bleed', 3); Z.hitEnemy(a, 10, { src: 'melee', wallOk: true, crit: true }); Z.syn69.an = true; return Z.syn69.stat.aderlass; }""")
    T.check("abschaltbar (Z.syn69.an = false): keine Reaktion", aus == 0, aus)
    ga = pg.evaluate("""() => { const S0 = Z.online && Z.online.S; if (!S0) return 'ohne'; const r0 = S0.role, p0 = S0.playing; S0.role = 'guest'; S0.playing = true;
      try { const a = Z.enemies[1]; Z.addStatus(a, 'bleed', 3); Z.hitEnemy(a, 10, { src: 'melee', wallOk: true, crit: true }); } finally { S0.role = r0; S0.playing = p0; } return Z.syn69.stat.aderlass; }""")
    T.check("Online-Gast: keine Reaktions-Rechnung", ga == 0 or ga == "ohne", ga)
    # ein paar Sekunden echtes Spiel mit Reaktions-Ausrüstung
    pg.evaluate(AUSRUESTEN, ["sicheln", "glutaxt", "giftwolke", "frostgranate"])
    pg.evaluate("() => { for (let i = 0; i < 240; i++) __z.step(1); }")
    T.keine_seitenfehler()
    b.close()
T.ende()
