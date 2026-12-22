"""W107 Spielstand (spielstand107.js, W107-Abschnitte in spiel.js und zerstoerer-sw.js): kein Fortschritt geht verloren,
jede neue Fassung kommt sauber an.
1) Migration: echte alte Spielstände (staende107/*.json – mit alten Fassungen gespielt: vor W19, vor W64, vor W89, vor W102,
   vor W104, dazu ein erfahrener Stand mit drei Plätzen) in die aktuelle Fassung laden: alle Felder und Werte bleiben
   (Splitter, Erfolge, Bestiarium, Chronik, Erste-Male …), Einstellungen und Lautstärke bleiben, lex102 schaltet Gesehenes
   frei, Wiederkehrer bekommen keine Erste-Male-Pop-ups/Takt; Lager, Lauf und Speichern laufen ohne Fehler; danach ist
   der gespeicherte Stand noch eine Obermenge des alten.
2) Beschädigte Stände: abgeschnittenes JSON wird bis zur Bruchstelle gerettet, Original als Kopie (vorhandene Kopie nie
   überschrieben), verständliche Meldung (einmal), falsche Typen/Zahl als Text/fehlendes v, Müll, kaputte Einstellungen –
   Spiel startet, Lauf läuft, keine Seitenfehler.
3) Offline-Helfer (Service Worker) mit eigenem Server, dessen Inhalt umgeschaltet wird: alte Fassung → neue Fassung (neue
   ?v=-Nummer, neues Modul) → nur neue Module, alte Einträge weg, Hinweis „Neue Fassung“; offline weiter spielbar; Upload
   ohne neue Nummer (Seite geändert) → trotzdem keine alten Module; abgebrochenes Nachladen wird fortgesetzt.
4) Vor dem Upload: alle Skript-Zeilen in zerstoerer.html tragen dieselbe ?v=-Nummer (sonst Mischbetrieb)."""
import glob
import http.server
import json
import os
import re
import socketserver
import threading
from playwright.sync_api import sync_playwright
from gemeinsam import Pruefung, URL, browser_starten, warte, HIER, FEHLER_INIT

T = Pruefung("spielstand107")
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
STAENDE = sorted(glob.glob(os.path.join(HIER, "staende107", "*.json")))

LADEN = """(d) => { if (!sessionStorage.getItem('w107')) { localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]);
  sessionStorage.setItem('w107', '1'); } }"""
# alle Werte des alten Stands noch da? (Objekte: jeder alte Schlüssel; Listen: mindestens so lang; Zahlen/Text/Wahrheitswerte gleich)
UNTERSCHIED = """([alt, neu, mehr]) => { const out = [];
  const gleich = (a, b, p) => { if (out.length > 12) return;
    if (mehr && typeof a === 'number' && typeof b === 'number' && (b >= a || a % 1 !== 0)) return; /* nach einem Lauf: Zähler wachsen, Anteile ändern sich */
    if (mehr && p === 'meta.lagerwelt.season') return; /* Jahreszeit im Lager schreitet mit den Läufen fort */
    if (a === null || typeof a !== 'object') { if (a !== b && !(a === null && b === undefined)) out.push(p + ': ' + JSON.stringify(a) + ' → ' + JSON.stringify(b)); return; }
    if (b === null || typeof b !== 'object') { out.push(p + ': Objekt → ' + JSON.stringify(b)); return; }
    if (Array.isArray(a)) { if (!Array.isArray(b) || b.length < a.length) out.push(p + ': Liste gekürzt'); else a.forEach((x, i) => gleich(x, b[i], p + '[' + i + ']')); return; }
    for (const k in a) gleich(a[k], b[k], p + '.' + k); };
  gleich(alt, neu, 'meta'); return out; }"""


def seite(b, d, kurz):
    pg = T.seite(b, kurz, 1280, 720)
    pg.context.add_init_script("(" + LADEN + ")(" + json.dumps(d) + ")")
    return pg


def bereit(pg):
    pg.goto(URL)
    pg.wait_for_function("window.Z && Z.ui && window.__z && Z.slots", timeout=30000)
    pg.wait_for_timeout(900)


def meta_von(ls):
    for k in ("imres-zerstoerer-s%s-v1" % ls.get("imres-zerstoerer-slot", "1"), "imres-zerstoerer-v1"):
        if k in ls:
            return json.loads(ls[k]), k
    return None, None


# ---------------- 4) gleiche ?v=-Nummer überall ----------------
html = open(os.path.join(WURZEL, "zerstoerer.html"), encoding="utf-8").read()
vs = sorted(set(re.findall(r'src="(?:zerstoerer/[^"?]+|tonregler\.js)\?v=(\d+)"', html)))
T.check("alle Skripte der Seite mit derselben ?v=-Nummer (kein Mischbetrieb nach dem Upload)", len(vs) == 1, vs)
T.check("spielstand107.js eingebunden", 'src="zerstoerer/spielstand107.js?v=' in html)
# CI-Teil-Checkout: ohne zerstoerer-sw.js scheitert die Anmeldung des Offline-Helfers (404) – klar benennen statt Folgefehler
T.check("zerstoerer-sw.js vorhanden (CI: sparse-checkout in zerstoerer-test.yml)", os.path.isfile(os.path.join(WURZEL, "zerstoerer-sw.js")))

with sync_playwright() as p:
    b = browser_starten(p)

    # ---------------- 1) Migration echter alter Stände ----------------
    T.check("Sammlung alter Spielstände vorhanden (≥ 6)", len(STAENDE) >= 6, len(STAENDE))
    for pfad in STAENDE:
        name = os.path.basename(pfad)[:-5]
        st = json.load(open(pfad, encoding="utf-8"))
        ls0 = st["localStorage"]
        alt, key = meta_von(ls0)
        pg = seite(b, ls0, name[:6])
        n0 = len(T.fehler)
        bereit(pg)
        aktiv = int(ls0.get("imres-zerstoerer-slot", "1"))
        diff = pg.evaluate(UNTERSCHIED, [alt, pg.evaluate("Z.meta"), False])
        T.check(name + ": alle alten Werte in Z.meta (Splitter %d, %d Läufe, %d Erfolge)" % (alt["shards"], alt["runs"], len(alt.get("ach", {}))),
                not diff and pg.evaluate("Z.slots.active()") == aktiv, diff[:6])
        e0 = json.loads(ls0.get("imres-zerstoerer-einst", "{}"))
        e1 = pg.evaluate("Z.settings")
        # „Gefahren-Formen“: alte Vorgabe war an; seit den gemalten Gefahren einmalig aus (Fassung formen103v = 2)
        weg = [k for k in e0 if not (k == "formen103" and e1.get("formen103v") == 2 and e0.get("formen103v") != 2)
               and (k not in e1 or (e1[k] != e0[k] and not isinstance(e0[k], (dict, list))))]
        T.check(name + ": Einstellungen erhalten", not weg, [(k, e0.get(k), e1.get(k)) for k in weg][:5])
        if "imres-zerstoerer-ton" in ls0:
            v0 = json.loads(ls0["imres-zerstoerer-ton"])
            T.check(name + ": Lautstärken erhalten", pg.evaluate("Z.audio.vol.music") == v0.get("music"), (v0.get("music"), pg.evaluate("Z.audio.vol.music")))
        lex = pg.evaluate("Z.lexikon102.stand().frei")
        if "lex102" in alt:
            T.check(name + ": vorhandenes Lexikon übernommen", set(alt["lex102"]["f"]) <= set(lex), lex)
        else:
            soll = ["ziel", "lager", "waffen", "gefahr", "tod"] + (["splitter"] if alt["shards"] > 0 else []) + (["truhe", "falle", "haendler", "schrein"] if alt["runs"] >= 4 else [])
            T.check(name + ": Lexikon schaltet Gesehenes frei (als gelesen, keine Neu-Flut)", all(x in lex for x in soll) and not pg.evaluate("Z.lexikon102.stand().neu"), lex)
        if alt["runs"] >= 4:
            T.check(name + ": Wiederkehrer – keine Erste-Male-Pop-ups, kein Takt, keine Einstiegshilfe",
                    pg.evaluate("['ziel','waffe','gegner','falle','truhe','tod'].every(id => Z.klar89.erledigt(id)) && !Z.takt104.stand().an && !Z.einstieg64.aktiv()"),
                    pg.evaluate("[Z.takt104.stand().an, Z.einstieg64.aktiv(), JSON.stringify(Z.meta.k89)]"))
        T.check(name + ": keine Kaputt-Kopie, keine Reparatur-Meldung",
                pg.evaluate("!Object.keys(localStorage).some(k => /kaputt/.test(k)) && !/repariert/.test((document.querySelector('#modal h2') || {}).textContent || '')"))
        # Titel → Lager → Lauf → speichern
        txt = pg.inner_text("#t-play") if pg.evaluate("!!document.querySelector('#t-play')") else ""
        T.check(name + ": Titel bietet „Weiterspielen“", "Weiterspielen" in txt or "Continue" in txt, txt.replace("\n", " | "))
        pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
        pg.click("#t-play")
        warte(pg, "!!Z.level", 10000)
        pg.wait_for_timeout(500)
        pg.evaluate("Z.ui.modalOpen && Z.ui.close(); __z.start()")
        ok = warte(pg, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 10000)
        pg.wait_for_timeout(1200)
        pg.evaluate("Z.ui.modalOpen && Z.ui.close(); Z.saveMeta()")
        neu = json.loads(pg.evaluate("localStorage.getItem(Z.slots.key(Z.slots.active()))"))
        diff = pg.evaluate(UNTERSCHIED, [{k: v for k, v in alt.items() if k not in ("zuletzt",)}, neu, True])
        T.check(name + ": Lauf gestartet, gespeicherter Stand enthält alles Alte (Läufe %d → %d)" % (alt["runs"], neu["runs"]),
                ok and not diff and neu["runs"] == alt["runs"] + 1, diff[:6])
        if aktiv == 2:
            andere = [json.loads(pg.evaluate("localStorage.getItem('imres-zerstoerer-s%d-v1')" % n)) for n in (1, 3)]
            T.check(name + ": andere Plätze unberührt", andere[0]["shards"] == json.loads(ls0["imres-zerstoerer-s1-v1"])["shards"] and andere[1]["shards"] == 55)
        T.check(name + ": keine Seitenfehler", len(T.fehler) == n0, " | ".join(T.fehler[n0:n0 + 3]))
        pg.context.close()

    # ---------------- 2) beschädigte Stände ----------------
    basis = json.load(open([x for x in STAENDE if "vorW104" in x][0], encoding="utf-8"))["localStorage"]
    raw = basis["imres-zerstoerer-s1-v1"]
    m0 = json.loads(raw)
    schnitt = raw[: int(len(raw) * 0.6)]

    d = dict(basis)
    d["imres-zerstoerer-s1-v1"] = schnitt
    d["imres-zerstoerer-v1"] = schnitt
    pg = seite(b, d, "k1")
    n0 = len(T.fehler)
    bereit(pg)
    st = pg.evaluate("Z.meta")
    T.check("abgeschnitten: Splitter, Läufe, Erfolge, Bestiarium gerettet",
            st["shards"] == m0["shards"] and st["runs"] == m0["runs"] and st.get("ach") == m0["ach"] and st.get("seen") == m0["seen"],
            (st["shards"], st["runs"], len(st.get("ach") or {})))
    T.check("abgeschnitten: Original als Kopie …-kaputt", pg.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt')") == schnitt)
    warte(pg, "!!document.querySelector('#modal h2') && /repariert/.test(document.querySelector('#modal h2').textContent)", 5000)
    h = pg.evaluate("document.querySelector('#modal') ? document.querySelector('#modal').innerText : ''")
    T.check("verständliche Meldung mit „Kopie als Datei sichern“", "beschädigt" in h and "gerettet" in h and "Kopie als Datei sichern" in h, h[:200])
    with pg.expect_download(timeout=5000) as dl:
        pg.click("[data-act=w107datei]")
    T.check("Kopie lässt sich herunterladen (unverändert)", open(dl.value.path(), encoding="utf-8").read() == schnitt, dl.value.suggested_filename)
    pg.click("#modal [data-act=close]")
    pg.wait_for_timeout(300)
    pg.evaluate("Z.saveMeta()")
    T.check("nach dem Speichern wieder gültiges JSON", pg.evaluate("(() => { try { return JSON.parse(localStorage.getItem('imres-zerstoerer-s1-v1')).shards; } catch (_) { return -1; } })()") == m0["shards"])
    pg.reload()
    pg.wait_for_function("window.Z && Z.ui && Z.slots", timeout=30000)
    pg.wait_for_timeout(1500)
    T.check("zweiter Start: keine erneute Meldung, Kopie bleibt",
            not pg.evaluate("/repariert/.test((document.querySelector('#modal h2') || {}).textContent || '')") and pg.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt')") == schnitt)
    T.check("abgeschnitten: keine Seitenfehler", len(T.fehler) == n0, " | ".join(T.fehler[n0:n0 + 3]))
    pg.context.close()

    # vorhandene (ältere) Kopie wird nicht überschrieben
    d = dict(basis)
    d["imres-zerstoerer-s1-v1"] = raw[: int(len(raw) * 0.3)]
    d["imres-zerstoerer-s1-v1-kaputt"] = "ALTE KOPIE"
    pg = seite(b, d, "k2")
    bereit(pg)
    T.check("vorhandene Kopie bleibt, neue Kopie unter …-kaputt2",
            pg.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt')") == "ALTE KOPIE" and pg.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt2')") == d["imres-zerstoerer-s1-v1"]
            and pg.evaluate("Z.meta.shards") == m0["shards"])
    pg.context.close()

    # falsche Typen, Zahl als Text, fehlendes v, kaputte Einstellungen – Lauf muss laufen
    m = dict(m0)
    m.pop("v")
    m.update(shards="411", runs="2", deaths=None, ach="x", seen=[], up="x", lex102=5, k89=[], e64="a", nemesis=3, lager=[], weltkarte="x",
             w71=None, auftr=7, best=None, capes="rot", heroes=[1], runen=None, w67="x", rueckblick=[], gebiet="x")
    d = dict(basis)
    d["imres-zerstoerer-s1-v1"] = json.dumps(m)
    d["imres-zerstoerer-einst"] = '{"lang":"de","grafik'
    d["imres-zerstoerer-ton"] = "NaN"
    pg = seite(b, d, "k3")
    n0 = len(T.fehler)
    bereit(pg)
    T.check("falsche Typen: Zahl als Text übernommen, ohne v trotzdem geladen", pg.evaluate("Z.meta.shards === 411 && Z.meta.runs === 2 && Z.meta.v === 1"), pg.evaluate("[Z.meta.shards, Z.meta.runs]"))
    T.check("kaputte Einstellungen/Lautstärke als Kopie gesichert", pg.evaluate("localStorage.getItem('imres-zerstoerer-einst-kaputt')") == d["imres-zerstoerer-einst"]
            and pg.evaluate("localStorage.getItem('imres-zerstoerer-ton-kaputt')") == "NaN")
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.click("#t-play")
    warte(pg, "!!Z.level", 10000)
    pg.wait_for_timeout(600)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); __z.start()")
    ok = warte(pg, "!!Z.run && !!Z.level && Z.level.id !== 'lager'", 10000)
    pg.wait_for_timeout(2500)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close(); __z.god(true)")
    pg.keyboard.down("KeyD")
    pg.wait_for_timeout(1500)
    pg.keyboard.up("KeyD")
    pg.evaluate("Z.saveMeta()")
    T.check("falsche Typen: Lager, Lauf und Speichern ohne Seitenfehler", ok and len(T.fehler) == n0, " | ".join(T.fehler[n0:n0 + 3]))
    pg.context.close()

    # Müll statt Spielstand: leerer Start, Kopie, Meldung „beginnt leer“
    d = dict(basis)
    d["imres-zerstoerer-s1-v1"] = "[object Object]"
    pg = seite(b, d, "k4")
    n0 = len(T.fehler)
    bereit(pg)
    warte(pg, "!!document.querySelector('#modal h2')", 4000)
    h = pg.evaluate("document.querySelector('#modal') ? document.querySelector('#modal').innerText : ''")
    T.check("Müll: Kopie gesichert, Meldung „beginnt leer“, Spiel startet",
            pg.evaluate("localStorage.getItem('imres-zerstoerer-s1-v1-kaputt')") == "[object Object]" and "leer" in h and pg.evaluate("Z.meta.shards === 0"), h[:160])
    T.check("Müll: keine Seitenfehler", len(T.fehler) == n0, " | ".join(T.fehler[n0:n0 + 3]))
    pg.context.close()

    # Rettung an Bruchstellen mitten in Zeichenkette, Zahl, Schlüssel, verschachteltem Objekt
    pg = seite(b, basis, "k5")
    bereit(pg)
    r = pg.evaluate("""(raw) => [0.15, 0.33, 0.5, 0.77, 0.95].map(f => { const o = Z.slots.retten(raw.slice(0, Math.floor(raw.length * f)));
      return o ? [Object.keys(o).length, o.shards] : null; })""", raw)
    T.check("Rettung an beliebiger Bruchstelle: immer ein Objekt mit Splittern, mehr Text → mehr Felder",
            all(x and x[1] == m0["shards"] for x in r) and [x[0] for x in r] == sorted(x[0] for x in r), r)
    T.check("Rettung lehnt Müll ab", pg.evaluate("[Z.slots.retten('[1,2'), Z.slots.retten('abc'), Z.slots.retten('')]") == [None, None, None])
    pg.context.close()

    # ---------------- 3) Offline-Helfer: Fassungswechsel ----------------
    ZUSTAND = {"modus": "alt"}
    V = {"alt": "90001", "neu": "90002", "gleich": "90002", "abbruch": "90003"}

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=WURZEL, **k)

        def log_message(self, *a):
            pass

        def end_headers(self):
            self.send_header("Cache-Control", "max-age=600")   # wie GitHub Pages
            super().end_headers()

        def antwort(self, text, typ):
            b2 = text.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", typ)
            self.send_header("Content-Length", str(len(b2)))
            self.end_headers()
            self.wfile.write(b2)

        def do_GET(self):
            mo = ZUSTAND["modus"]
            pfad = self.path.split("?")[0]
            if pfad in ("/zerstoerer.html", "/zerstoerer"):
                h2 = re.sub(r"\?v=\d+", "?v=" + V[mo], html)
                if mo != "alt":
                    h2 = h2.replace("</body>", '<script src="zerstoerer/w107neu.js?v=' + V[mo] + '"></script>\n</body>')
                if mo == "gleich":
                    h2 = h2.replace("</body>", "<!-- geändert ohne neue Nummer -->\n</body>")
                return self.antwort(h2, "text/html; charset=utf-8")
            if pfad == "/zerstoerer/w107neu.js":
                return self.antwort("window.__w107neu = %s;" % json.dumps(mo), "application/javascript")
            if pfad == "/zerstoerer-icon-512.png" and not os.path.isfile(os.path.join(WURZEL, "zerstoerer-icon-512.png")):
                if not (mo == "abbruch" and ZUSTAND.get("fehler")):
                    return self.antwort("PNG-Ersatz", "image/png")   # Teil-Checkout ohne Symbole: Ersatz, damit der Abbruch-Fall prüfbar bleibt
            if mo == "abbruch" and pfad == "/zerstoerer-icon-512.png" and ZUSTAND.get("fehler"):
                # Netzabbruch mitten im Nachladen (eine Kerndatei, die die Seite selbst nicht anfordert)
                self.send_response(503)
                self.end_headers()
                return
            if pfad in ("/zerstoerer/haken.js", "/zerstoerer/lexikon102.js"):
                t = open(WURZEL + pfad, encoding="utf-8").read()
                return self.antwort(t + "\n;window.__w107m = (window.__w107m || []).concat(%s);\n" % json.dumps(pfad[12:-3] + ":" + mo), "application/javascript")
            return super().do_GET()

    class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
        daemon_threads = True
        allow_reuse_address = True

    srv = S(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    SW_URL = "http://127.0.0.1:%d/zerstoerer.html" % srv.server_address[1]
    ctx = b.new_context(viewport={"width": 1280, "height": 720})
    ctx.add_init_script("window.__zsSwTest = true;")
    ctx.add_init_script(FEHLER_INIT)
    pg = ctx.new_page()
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)[:200]))
    BEREIT = "window.Z && Z.ui && Z.slots"
    MARKE = "async () => { const r = await (await caches.open('zs-meta')).match('v'); return r ? await r.text() : null; }"
    KERN = "async () => (await (await caches.open('zs-kern')).keys()).map(k => k.url.split('/').slice(3).join('/'))"
    INFO = "() => ({ m: window.__w107m || [], neu: window.__w107neu || null, v: Z.VERSION, ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller), err: (Z.pwa && Z.pwa.err) || '' })"

    def laden(neu=True):
        if neu:
            pg.goto(SW_URL)
        else:
            pg.reload()
        pg.wait_for_function(BEREIT, timeout=30000)
        pg.wait_for_timeout(600)
        return pg.evaluate(INFO)

    def marke_wird(v, ms=40000):
        return warte(pg, "(async () => { const r = await (await caches.open('zs-meta')).match('v'); return r && (await r.text()) === '%s'; })()" % v, ms)

    i = laden()
    pg.evaluate("() => { const m = Z.meta; m.shards = 50; m.runs = 3; Z.saveMeta(); }")
    T.check("SW: alte Fassung läuft, Offline-Helfer registriert", i["m"] == ["haken:alt", "lexikon102:alt"] and warte(pg, "!!(Z.pwa && Z.pwa.reg)", 15000), i)
    T.check("SW: Kern der alten Fassung vollständig gespeichert (Marke v=90001)", marke_wird("90001"), pg.evaluate(MARKE))
    warte(pg, "!!(navigator.serviceWorker && navigator.serviceWorker.controller)", 30000)
    i = laden(False)
    T.check("SW: zweites Laden kommt aus dem Offline-Helfer", i["ctl"] and i["m"] == ["haken:alt", "lexikon102:alt"], i)
    # neue Fassung ausliefern
    ZUSTAND["modus"] = "neu"
    i = laden(False)
    T.check("SW: neue Fassung sofort ganz (neue Module, neues Modul geladen, kein altes Modul)",
            i["m"] == ["haken:neu", "lexikon102:neu"] and i["neu"] == "neu" and "v=90002" in i["v"], i)
    T.check("SW: Kern der neuen Fassung gespeichert, alte Einträge entfernt",
            marke_wird("90002") and not any("v=90001" in k for k in pg.evaluate(KERN)) and any("w107neu.js?v=90002" in k for k in pg.evaluate(KERN)))
    T.check("Hinweis „Neue Fassung geladen“ (Fortschritt vorhanden)",
            warte(pg, "Z.spielstand107.stand().toast", 8000) and pg.evaluate("Z.spielstand107.stand().fassungAlt") == 90001, pg.evaluate("Z.spielstand107.stand()"))
    i = laden(False)
    T.check("SW: zweites Laden der neuen Fassung – kein Hinweis mehr", i["m"] == ["haken:neu", "lexikon102:neu"] and not pg.evaluate("Z.spielstand107.stand().toast"))
    # offline
    ctx.set_offline(True)
    i = laden(False)
    T.check("SW: offline spielbar (neue Fassung aus dem Speicher)", i["m"] == ["haken:neu", "lexikon102:neu"] and i["neu"] == "neu", i)
    pg.evaluate("Z.ui.modalOpen && Z.ui.close()")
    pg.click("#t-play")
    ok = warte(pg, "!!Z.level", 10000)
    T.check("SW: offline ins Lager", ok)
    ctx.set_offline(False)
    # Upload ohne neue Nummer (Seite geändert)
    ZUSTAND["modus"] = "gleich"
    # neue Seite statt Neuladen im selben Tab: beim Neuladen darf Chromium Skripte mit unveränderter Adresse aus seinem
    # Arbeitsspeicher nehmen, ohne den Offline-Helfer zu fragen – deshalb bleibt die neue ?v=-Nummer beim Upload Pflicht
    pg.close()
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: fehler.append(str(e)[:200]))
    i = laden(True)
    T.check("SW: geänderte Seite bei gleicher ?v=-Nummer – Module frisch, nicht aus dem Speicher", i["m"] == ["haken:gleich", "lexikon102:gleich"] and i["neu"] == "gleich", i)
    pg.wait_for_timeout(3000)
    ctx.set_offline(True)
    i = laden(False)
    T.check("SW: danach offline dieselbe (geänderte) Fassung", i["m"] == ["haken:gleich", "lexikon102:gleich"], i)
    ctx.set_offline(False)
    # abgebrochenes Nachladen: Server liefert eine Kerndatei nicht → Marke bleibt aus, nächstes Öffnen holt nach
    ZUSTAND["modus"] = "abbruch"
    i = laden(True)
    T.check("SW: dritte Fassung läuft", i["m"] == ["haken:abbruch", "lexikon102:abbruch"], i)
    marke_wird("90003")
    # Abbruch nachstellen: Helfer wurde mitten im Speichern beendet (Marke fehlt, eine Datei fehlt) und das Netz bricht dabei ab
    pg.evaluate("async () => { await (await caches.open('zs-meta')).delete('v'); await (await caches.open('zs-kern')).delete('zerstoerer-icon-512.png'); }")
    ZUSTAND["fehler"] = True
    pg.goto(SW_URL)
    pg.wait_for_function(BEREIT, timeout=30000)
    pg.wait_for_timeout(4000)
    T.check("SW: unvollständiges Nachladen setzt keine Fassungsmarke", pg.evaluate(MARKE) is None and not any("icon-512" in k for k in pg.evaluate(KERN)), pg.evaluate(MARKE))
    ZUSTAND["fehler"] = False
    i = laden(False)
    T.check("SW: nächstes Öffnen setzt das Nachladen fort (Marke v=90003, Modul gespeichert)",
            marke_wird("90003") and any("icon-512" in k for k in pg.evaluate(KERN)) and any("lexikon102.js?v=90003" in k for k in pg.evaluate(KERN)), pg.evaluate(MARKE))
    T.check("SW: keine Seitenfehler", not fehler, fehler[:3])
    ctx.close()
    srv.shutdown()
    T.keine_seitenfehler()
T.ende()
