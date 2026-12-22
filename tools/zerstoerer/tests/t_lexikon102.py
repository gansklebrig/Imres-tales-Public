"""W102 Lexikon (lexikon102.js): Die Welt erklärt sich selbst.
1) Lager (neuer Spielstand, 1280×800): Waffenständer-Schild heißt „Waffen der Gefallenen“, „[E] nimm, was du tragen kannst“;
   Zielzeile oben links „Nimm Waffen vom Ständer“; Lexikon-Eintrag „Lager“ frei. Schalter „Die Welt erklärt sich“ aus →
   wieder „Waffenständer“.
2) Torhof: Zielzeile „Finde einen Ausgang (n) · Der Torhof“, mindestens eine W102-Erklärtafel („Tiefer hinein“/„Waffen
   der Gefallenen“) über schilder.js (Z.schilder.zusatz); neue Begegnung → „📖 Neu: …“ unter der Zielzeile.
3) Pausemenü → „Was ist das?“ mit Neu-Zahl; Lexikon: frei = Knöpfe, gesperrt = „Noch nicht begegnet“; Tastatur (Pfeile)
   wechselt den Eintrag, nur die rechte Seite wird neu gesetzt (Fenster, Liste und Knöpfe bleiben dieselben Knoten);
   Neu-Marke verschwindet beim Ansehen und bleibt gemerkt; „Zurück“ → Pausemenü.
4) Controller (unechter Standard-Controller): Steuerkreuz wechselt den Eintrag, Tasten im Text als Controller-Knöpfe,
   B schließt. Touch 412×860: Antippen zeigt den Eintrag, Fenster passt in die Breite.
5) Zielzeile abschaltbar (aus/immer/auto – auto aus nach drei geschafften Gebieten), Komfort-Zeilen vorhanden.
6) Alte Spielstände: werden nur erweitert – Läufe/Tode/Splitter/Gold/Erste-Male schalten Einträge frei (gelesen, ohne
   Neu-Flut); neuer Spielstand leer. Englisch vollständig. Kein Blau im Lexikon. Keine Seitenfehler."""
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, zum_lager, lauf_starten, browser_starten, warte

T = Pruefung("lexikon102")
PAD = """(() => { const B = []; for (let i = 0; i < 17; i++) B.push({ pressed: false, value: 0, touched: false });
  const g = { id: 'Test Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
  window.__pad = g; window.__padOn = false;
  navigator.getGamepads = () => (window.__padOn ? [g, null, null, null] : [null, null, null, null]); })();"""
KNOTEN = """() => { const m = document.querySelector('#modal .lex102'); if (!m) return null;
  window.__lx = window.__lx || { m, l: m.querySelector('.lx-liste'), b: m.querySelector('[data-act=lx102zurueck]') };
  return { gleich: window.__lx.m === m && window.__lx.l === m.querySelector('.lx-liste') && window.__lx.b === m.querySelector('[data-act=lx102zurueck]') && m.isConnected,
           h3: (m.querySelector('.lx-detail h3') || {}).textContent || '', fokus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.arg || '' : '' }; }"""
BLAU = """() => { const out = []; const chk = (el) => { const cs = getComputedStyle(el); for (const k of ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor']) {
    const m = (cs[k] || '').match(/rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?/); if (!m) continue; const r = +m[1], g = +m[2], b = +m[3], a = m[4] == null ? 1 : +m[4];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (a <= 0.1 || mx - mn < 30) continue;
    let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360;
    if (h >= 185 && h <= 255) out.push(k + ' ' + cs[k] + ' ' + el.className); } };  /* Blau/Cyan-Blau; Violett (Seelensplitter) ist erlaubt */
  document.querySelectorAll('#modal .lex102, #modal .lex102 *, #lx102ziel, #lx102ziel *').forEach(chk); return out; }"""


def pad(pg, knopf):
    pg.evaluate("(i) => { window.__padOn = true; __pad.buttons[i].pressed = true; __pad.buttons[i].value = 1; __pad.timestamp++; }", knopf)
    pg.wait_for_timeout(140)
    pg.evaluate("(i) => { __pad.buttons[i].pressed = false; __pad.buttons[i].value = 0; __pad.timestamp++; }", knopf)
    pg.wait_for_timeout(200)


def schild(pg, sid):
    return pg.evaluate("(id) => { const s = Z.schilder.liste().find(q => q.id === id); if (!s) return null; const c = s.content(); return { t: c.title || '', rows: JSON.stringify(c.rows) }; }", sid)


with sync_playwright() as pw:
    b = browser_starten(pw)

    # ---------- 1) Lager ----------
    pg = T.seite(b, "pc", 1280, 800, init=PAD)
    zum_lager(pg)
    T.check("Modul geladen, Schalter an (Welt an, Zielzeile auto)", pg.evaluate("!!Z.lexikon102 && Z.settings.lex102 === true && Z.settings.lex102ziel === 'auto'"))
    T.check("neuer Spielstand: nur Lager/Waffen frei", warte(pg, "Z.lexikon102.stand().frei.includes('lager')", 4000) and set(pg.evaluate("Z.lexikon102.stand().frei")) <= {"lager", "waffen"}, pg.evaluate("Z.lexikon102.stand()"))
    T.check("Zielzeile im Lager: Waffen vom Ständer", warte(pg, "/Waffen vom Ständer/.test(Z.lexikon102.ziel())", 4000), pg.evaluate("Z.lexikon102.ziel()"))
    warte(pg, "!!Z.schilder.liste().find(s => s.id === 'staender')", 3000)
    s = schild(pg, "staender")
    T.check("Waffenständer-Schild: „Waffen der Gefallenen“ + „nimm, was du tragen kannst“", s and s["t"] == "Waffen der Gefallenen" and "tragen kannst" in s["rows"], s)
    zr = pg.evaluate("Z.lexikon102.zielRect()")
    T.check("Zielzeile oben links unter den Vorräten, nicht über dem HUD", zr and zr["top"] > 40 and zr["bottom"] < 130 and zr["left"] < 40, zr)
    pg.evaluate("() => { Z.settings.lex102 = false; Z.schilder.neu(); }"); pg.wait_for_timeout(500)
    s2 = schild(pg, "staender")
    T.check("Schalter aus: wieder „Waffenständer“ wie früher", s2 and s2["t"] == "Waffenständer" and "tragen" not in s2["rows"] and "aufheben" in s2["rows"], s2)
    pg.evaluate("() => { Z.settings.lex102 = true; Z.schilder.neu(); }")

    # ---------- 2) Torhof ----------
    lauf_starten(pg)
    pg.evaluate("() => { __z.god(true); }")
    T.check("Zielzeile im Torhof: Finde einen Ausgang · Der Torhof", warte(pg, "/Finde einen Ausgang/.test(Z.lexikon102.ziel()) && /Torhof/.test(Z.lexikon102.ziel())", 5000), pg.evaluate("Z.lexikon102.ziel()"))
    T.check("Zusatzschilder über schilder.js angemeldet", pg.evaluate("Z.schilder.zusatz.length >= 1"))
    tafeln = []
    for versuch in range(3):  # Burggänge sind eng: in manchen Würfen findet keine Tafel Platz – dann neuer Torhof
        warte(pg, "Z.schilder.liste().length > 0", 3000)
        tafeln = pg.evaluate("Z.lexikon102.schilder().map(s => s.id)")
        if any(t.startswith("w102") for t in tafeln):
            break
        pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); __z.start(); }"); pg.wait_for_timeout(1500); pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    T.check("Torhof: Erklärtafel steht in der Welt (Tiefer hinein / Waffen der Gefallenen)", any(t.startswith("w102") for t in tafeln), tafeln)
    tt = schild(pg, "w102tiefer") or schild(pg, "w102waffen")
    T.check("Tafeltext erklärt (Ausgänge bzw. warum Waffen liegen)", tt and ("Ausg" in tt["rows"] or "Gefallenen" in tt["rows"]), tt)
    pg.evaluate("() => { delete Z.meta.lex102.f.truhe; Z.lexikon102.frei('truhe'); }")
    T.check("neue Begegnung → „📖 Neu: Truhen“ unter der Zielzeile", warte(pg, "/Neu: ?Truhen/.test((document.querySelector('#lx102ziel .ln') || {}).textContent || '') && !document.querySelector('#lx102ziel .ln').hidden", 14000),  # Warteschlange: je Meldung ≈ 2,6 s
            pg.evaluate("(document.querySelector('#lx102ziel .ln') || {}).textContent"))

    # ---------- 3) Pausemenü und Lexikon ----------
    pg.evaluate("() => { for (const id of ['falle', 'splitter', 'gefahr']) Z.lexikon102.frei(id); }")
    pg.evaluate("Z.ui.pause()"); pg.wait_for_timeout(300)
    kn = pg.evaluate("(document.querySelector('#modal [data-act=lx102auf]') || {}).textContent || ''")
    T.check("Pausemenü: Knopf „Was ist das?“ mit Neu-Zahl", "Was ist das?" in kn and "neu" in kn, kn)
    pg.click("#modal [data-act=lx102auf]"); pg.wait_for_timeout(400)
    st = pg.evaluate("Z.lexikon102.stand()")
    n_frei = pg.evaluate("document.querySelectorAll('#modal .lx-e[data-arg]').length")
    n_zu = pg.evaluate("document.querySelectorAll('#modal .lx-e.zu').length")
    T.check("Lexikon offen: freie Einträge als Knöpfe, übrige gesperrt (13 gesamt)", st["offen"] and n_frei == len(st["frei"]) and n_frei + n_zu == 13, [n_frei, n_zu, st["frei"]])
    T.check("jeder freie Eintrag mit gezeichnetem Bild", pg.evaluate("[...document.querySelectorAll('#modal .lx-e[data-arg] img')].every(i => i.src.startsWith('data:image/png') && i.naturalWidth >= 64)"))
    k0 = pg.evaluate(KNOTEN)
    T.check("Detail: Barradins Text und „so geht's“-Zeile mit Taste", pg.evaluate("/Barradin/.test(document.querySelector('#modal .lx-detail').textContent) && !!document.querySelector('#modal .lx-detail .lx-wie .lx-k, #modal .lx-detail .lx-wie span')"), k0)
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(250)
    k1 = pg.evaluate(KNOTEN)
    pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(250)
    k2 = pg.evaluate(KNOTEN)
    T.check("Tastatur: Pfeile wechseln den Eintrag, Detail folgt", k1["fokus"] != k0["fokus"] and k2["fokus"] != k1["fokus"] and k1["h3"] != k0["h3"] and k2["h3"] != k1["h3"], [k0, k1, k2])
    T.check("flüssig: Fenster, Liste und Knöpfe bleiben dieselben Knoten (nur rechte Seite neu)", k1["gleich"] and k2["gleich"], [k1, k2])
    neu = pg.evaluate("Z.lexikon102.stand().neu")
    T.check("Neu-Marke weg nach Ansehen und gemerkt", k1["fokus"] not in neu and k2["fokus"] not in neu and pg.evaluate("(id) => Z.meta.lex102.g[id] === 1", k2["fokus"]), neu)
    pg.click("#modal [data-act=lx102zurueck]"); pg.wait_for_timeout(300)
    T.check("„Zurück“ → Pausemenü", pg.evaluate("!!document.querySelector('#modal .pausenmenue') && !document.querySelector('#modal .lex102')"))
    pg.evaluate("Z.ui.close()")

    # ---------- 4) Controller ----------
    pad(pg, 0)  # erst ein Knopfdruck: Gerät = Controller
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.lexikon102.oeffnen('waffen'); }"); pg.wait_for_timeout(400)
    c0 = pg.evaluate(KNOTEN)
    T.check("Controller: Tasten im Text als Controller-Knöpfe", pg.evaluate("Z.input.device === 'pad' && !!document.querySelector('#modal .lx-detail .lx-k.pad')"), pg.evaluate("Z.input.device"))
    pad(pg, 15)  # Steuerkreuz rechts
    c1 = pg.evaluate(KNOTEN)
    T.check("Controller: Steuerkreuz wechselt den Eintrag", c1 and c1["fokus"] != c0["fokus"] and c1["h3"] != c0["h3"], [c0, c1])
    pad(pg, 1)  # B
    T.check("Controller: B schließt", warte(pg, "!document.querySelector('#modal .lex102')", 2000))
    pg.evaluate("window.__padOn = false")

    # ---------- 5) Zielzeile abschaltbar, Komfort ----------
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.settings.lex102ziel = 'aus'; }")
    T.check("Zielzeile „aus“: weg", warte(pg, "Z.lexikon102.ziel() === ''", 2000))
    pg.evaluate("() => { Z.settings.lex102ziel = 'auto'; Z.meta.lex102.z = 3; }")
    T.check("„auto“ nach drei geschafften Gebieten: weg", warte(pg, "Z.lexikon102.ziel() === '' && Z.lexikon102.stand().verstanden", 2000))
    pg.evaluate("() => { Z.settings.lex102ziel = 'immer'; }")
    T.check("„immer“: wieder da", warte(pg, "/Ausgang/.test(Z.lexikon102.ziel())", 2000), pg.evaluate("Z.lexikon102.ziel()"))
    pg.evaluate("() => { Z.settings.lex102ziel = 'auto'; Z.meta.lex102.z = 0; const z0 = Z.meta.lex102.z; Z.ui.modalOpen && Z.ui.close(); Z.ui.fade(() => { Z.run.route.push('hallen'); Z.loadArea('hallen'); }); }")
    T.check("geschafftes Gebiet zählt", warte(pg, "Z.level && Z.level.id === 'hallen' && Z.meta.lex102.z >= 1", 5000), pg.evaluate("[Z.level && Z.level.id, Z.meta.lex102.z]"))
    pg.evaluate("() => { Z.ui.modalOpen && Z.ui.close(); Z.ui.komfort(); }"); pg.wait_for_timeout(300)
    T.check("Komfort: Zeilen „Die Welt erklärt sich“ und „Zielzeile“", pg.evaluate("!!document.querySelector('#modal [data-k=lex102]') && document.querySelectorAll('#modal [data-k=lex102ziel] .k-seg').length === 3"))
    pg.click("#modal [data-act=lx102ziel][data-arg=aus]"); pg.wait_for_timeout(150)
    T.check("Komfort-Schalter wirkt und wird gemerkt", pg.evaluate("Z.settings.lex102ziel === 'aus' && document.querySelector('#modal [data-act=lx102ziel][data-arg=aus]').classList.contains('an')"))
    pg.evaluate("() => { Z.settings.lex102ziel = 'auto'; Z.ui.close(); }")

    # ---------- 6) Alte Spielstände, Englisch, kein Blau ----------
    m_alt = pg.evaluate("Z.lexikon102._migrieren({ runs: 5, deaths: 4, shards: 30, totalGold: 900, fallenSeen: { pendel: 1 } })")
    T.check("alter Spielstand: Gesehenes frei (Ziel, Lager, Waffen, Tod, Splitter, Gold, Falle …), als gelesen", all(m_alt["f"].get(k) for k in ["ziel", "lager", "waffen", "tod", "splitter", "gold", "falle"]) and m_alt["g"].get("tod") == 1 and m_alt["z"] >= 3, m_alt)
    m_k89 = pg.evaluate("Z.lexikon102._migrieren({ runs: 1, deaths: 1, k89: { d: { schrein: 1, haendler: 1 } }, e64: { d: { splitter: 1 } } })")
    T.check("alter Spielstand: Erste-Male (klar89/einstieg64) übernommen", all(m_k89["f"].get(k) for k in ["schrein", "haendler", "splitter", "tod"]) and not m_k89["f"].get("koop"), m_k89)
    T.check("neuer Spielstand: nichts frei", pg.evaluate("Object.keys(Z.lexikon102._migrieren({ runs: 0 }).f).length === 0"))
    echt = pg.evaluate("() => { const alt = JSON.stringify(Z.meta.k89 || null); delete Z.meta.lex102; Z.meta.runs = 2; Z.meta.deaths = 2; const s = Z.lexikon102.stand(); return { frei: s.frei, k89: JSON.stringify(Z.meta.k89 || null) === alt, runs: Z.meta.runs }; }")
    T.check("Migration im echten Spielstand: nur erweitert (andere Felder unverändert)", "tod" in echt["frei"] and echt["k89"] and echt["runs"] == 2, echt)
    pg.evaluate("() => { Z.settings.lang = 'en'; Z.ui.modalOpen && Z.ui.close(); Z.lexikon102.oeffnen('tod'); }"); pg.wait_for_timeout(400)
    en = pg.evaluate("document.querySelector('#modal .lex102').textContent")
    T.check("Englisch: Lexikon", "What's that?" in en and "Death" in en and "You wake up at camp" in en and "Tod" not in en, en[:200])
    ent = pg.evaluate("Z.lexikon102.eintraege()")
    T.check("Englisch: alle 13 Einträge mit Name, Text und Hinweis übersetzt", len(ent) == 13 and all(e["n"][1] and e["t"][1] and e["t"][1] != e["t"][0] for e in ent) and all(w[1][1] and w[1][1] != w[1][0] for e in ent for w in e["w"]), [e["id"] for e in ent if not e["t"][1]])
    pg.evaluate("Z.ui.close()")
    T.check("Englisch: Zielzeile", warte(pg, "Z.meta.lex102.z = 0, Z.settings.lex102ziel = 'immer', /Find an exit/.test(Z.lexikon102.ziel())", 3000), pg.evaluate("Z.lexikon102.ziel()"))
    pg.evaluate("() => { Z.lexikon102.oeffnen('splitter'); }"); pg.wait_for_timeout(300)
    T.check("kein Blau im Lexikon und in der Zielzeile", not pg.evaluate(BLAU), pg.evaluate(BLAU)[:5])
    pg.evaluate("() => { Z.settings.lang = 'de'; Z.settings.lex102ziel = 'auto'; Z.ui.close(); }")

    # ---------- Touch 412×860 ----------
    pg2 = T.seite(b, "hoch", 412, 860, has_touch=True, is_mobile=True)
    zum_lager(pg2)
    pg2.evaluate("() => { for (const id of ['ziel', 'gefahr', 'truhe']) Z.lexikon102.frei(id); Z.ui.pause(); }"); pg2.wait_for_timeout(300)
    pg2.tap("#modal [data-act=lx102auf]"); pg2.wait_for_timeout(400)
    pg2.evaluate(KNOTEN)
    pg2.tap("#modal .lx-e[data-arg=truhe]"); pg2.wait_for_timeout(250)
    t1 = pg2.evaluate(KNOTEN)
    T.check("Touch: Antippen zeigt den Eintrag (ohne Neuaufbau)", t1 and t1["h3"] == "Truhen" and t1["gleich"], t1)
    br = pg2.evaluate("(() => { const r = document.querySelector('#modal .mbox').getBoundingClientRect(); const d = document.querySelector('#modal .lx-detail').getBoundingClientRect(); return [r.left, r.right, d.top, d.bottom, innerWidth]; })()")
    T.check("Touch hochkant: Fenster passt in die Breite, Text oben sichtbar", br[0] >= 0 and br[1] <= br[4] and br[2] >= 0 and br[3] < 860, br)
    T.keine_seitenfehler()
    b.close()
T.ende()
