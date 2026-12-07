#!/usr/bin/env python3
"""Zuhören auf dem Gerät (seit 1.20): echte Klangwelten-Seite (ambient.html) mit zyn.js und der Brücke im Testmodus,
Sätze werden eingespielt, als kämen sie vom Hör-Dienst. Läuft nur mit Playwright und Chrome – sonst übersprungen.
Geprüft: Grammatik geht an die Brücke · Überleitung startet die Klangwelt und zeigt das Echo · „nur vorschlagen“ zeigt
Vorschläge, SEL übernimmt · REC halten schickt halten/los, REC leuchtet grün · REC kurz: verworfen, keine Aufnahme ·
Menü „🎙 Zuhören“ stellt um · Dauertest: nichts ausführen."""
import importlib.util
import json
import os
import sys
import tempfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Zuhören-Test übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
tmp = tempfile.mkdtemp(prefix="imres-zuhoeren-")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
os.environ["IMRES_SPRACHE"] = os.path.join(tmp, "sprache.json")
os.environ["IMRES_EINGAENGE"] = "system:capture_1,system:capture_2"
sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_zuhoeren", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.AUFTRITT_ABGESCHALTET = False     # Auftritts-Modus ist vorerst abgeschaltet – hier wie gewohnt prüfen
if B.zg_au is not None:
    B.zg_au.ABGESCHALTET = False
gesendet = []
B.hoeren_senden = lambda n: gesendet.append(n) or True
B.hoeren_eingerichtet = lambda: True
aufnahmen = []
B.aufnahme_schalten = lambda an, sp=False: aufnahmen.append(an) or {"ok": True, "an": bool(an), "datei": "", "ziel": "Test"}
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


def post(pfad, d):
    rq = urllib.request.Request(basis + pfad, data=json.dumps(d).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(rq, timeout=5).read() or b"{}")


def hw(name, art):
    post("/zyn/hw", {"typ": "taste", "name": name, "art": art})


def satz(text, conf=.95, halten=False):
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "text": text, "halten": halten, "frei": False,
                           "woerter": [{"word": w, "conf": conf} for w in text.split()]})


INIT = ("try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-zyn-modus','welten');localStorage.setItem('imres-zyn-pult','0');"
        "localStorage.setItem('imres-zp-ruhe','0');localStorage.setItem('imres-welten-tour','1')}catch(e){}")
with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    except Exception as e:
        print("  (kein Chrome startbar – Zuhören-Test übersprungen: %s)" % str(e)[:120])
        sys.exit(0)
    s = br.new_page(viewport={"width": 800, "height": 480})
    fehler_js = []
    s.on("pageerror", lambda e: fehler_js.append(str(e)))
    leds = []
    s.on("request", lambda r: leds.append((time.time(), r.post_data or "")) if r.url.endswith("/zyn/leds") and r.method == "POST" else None)
    s.add_init_script(INIT)
    s.goto(basis + "/ambient.html?zyn=1")
    try:
        s.wait_for_function("window.ImresSprache && window.ImresSprache.bruecke && window.ImresAuswerten", timeout=20000)
    except Exception:
        pass
    pruefe(s.evaluate("() => !!(window.ImresSprache && window.ImresSprache.bruecke)"), "Klangwelten auf dem Zynthian: Sprache hört über die Brücke")
    for _ in range(60):
        if B.HOEREN["grammatik"]:
            break
        time.sleep(.25)
    g = B.HOEREN["grammatik"] or []
    pruefe(len(g) > 300 and "[unk]" in g, "Grammatik an die Brücke geschickt (%d Einträge)" % len(g))
    pruefe(not fehler_js, "keine JavaScript-Fehler beim Start %s" % (fehler_js[:2] or ""))
    welt = lambda: s.evaluate("() => { try { const m = window.ImresWelten && window.ImresWelten.mix(); return m && m.welt ? m.welt.id : null; } catch (e) { return 'fehler ' + e; } }")

    # ---- Überleitung, mit REC gehalten gesprochen ----
    satz("wir schlagen das lager auf", halten=True)
    s.wait_for_timeout(1500)
    pruefe(welt() == "lagerfeuer", "„wir schlagen das lager auf“ → Klangwelt Lagerfeuer (%s)" % welt())
    echo = s.evaluate("() => { const e = document.querySelector('.zyn-echo'); return e ? e.textContent : ''; }")
    pruefe("lager" in echo.lower(), "Echo zeigt den Satz („%s“)" % echo)

    # ---- nur vorschlagen: Leiste, SEL übernimmt ----
    B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"verhalten": "vorschlagen"}})
    s.wait_for_timeout(1200)
    satz("wir betreten die taverne")
    s.wait_for_timeout(800)
    sichtbar = s.evaluate("() => document.querySelector('.zyn-vorschlag').classList.contains('an')")
    pruefe(sichtbar and welt() == "lagerfeuer", "nur vorschlagen: Vorschlag sichtbar, noch nichts gewechselt")
    s.screenshot(path=os.path.join(tmp, "vorschlag.png"))
    hw("SEL", "druck"); hw("SEL", "kurz"); hw("SEL", "los")
    s.wait_for_timeout(1500)
    pruefe(welt() == "taverne", "SEL übernimmt den Vorschlag → Taverne (%s)" % welt())
    pruefe(not s.evaluate("() => document.querySelector('.zyn-vorschlag').classList.contains('an')"), "Vorschlag danach weg")
    B.sprache_anfrage("/zyn/sprache", {"einstellungen": {"verhalten": "selbst"}})
    s.wait_for_timeout(800)

    # ---- REC halten = sprechen ----
    del gesendet[:]
    t0 = time.time()
    hw("REC", "druck")
    s.wait_for_timeout(900)
    t1 = time.time()
    hw("REC", "los")
    s.wait_for_timeout(600)
    arten = [(n.get("art"), n.get("verwerfen")) for n in gesendet]
    pruefe(("halten", None) in arten and ("los", False) in arten, "REC halten: halten, dann los an den Hör-Dienst (%s)" % arten)
    pruefe(any(t0 <= t <= t1 + .2 and "30d050" in d.lower() for t, d in leds), "REC leuchtet grün, solange gehalten")
    pruefe(not aufnahmen, "REC halten startet keine Aufnahme")
    del gesendet[:]
    hw("REC", "druck"); s.wait_for_timeout(150); hw("REC", "los"); s.wait_for_timeout(400)
    pruefe(("los", True) in [(n.get("art"), n.get("verwerfen")) for n in gesendet] and not aufnahmen, "REC kurz: verworfen, keine Aufnahme")

    # ---- Menü „🎙 Zuhören“ ----
    hw("MENU", "druck"); hw("MENU", "kurz"); hw("MENU", "los")
    s.wait_for_timeout(500)
    if s.locator('.zyn-menue [data-zm="sprache"]').count():
        s.locator('.zyn-menue [data-zm="sprache"]').click()
    s.wait_for_timeout(600)
    pruefe(s.locator('.zyn-menue [data-zm="s:empf"]').count() == 1, "Menü „🎙 Zuhören“ öffnet")
    s.screenshot(path=os.path.join(tmp, "menue.png"))
    s.locator('.zyn-menue [data-zm="s:empf"]').click()
    s.wait_for_timeout(600)
    pruefe(B.sprache_laden()["einstellungen"]["empf"] == 60, "Empfindlichkeit 50 → 60 %% über das Menü (%s)" % B.sprache_laden()["einstellungen"]["empf"])
    s.locator('.zyn-menue [data-zm="s:eingang"]').click()
    s.wait_for_timeout(600)
    pruefe(B.sprache_laden()["einstellungen"]["eingang"] == "system:capture_1", "Mikro-Eingang im Menü wählbar (%s)" % B.sprache_laden()["einstellungen"]["eingang"])
    pruefe("Eingang 1" in s.locator('.zyn-menue [data-zm="s:eingang"]').inner_text(), "Eingang mit lesbarem Namen")
    zu_klein = s.evaluate("() => [...document.querySelectorAll('.zyn-menue button')].filter(b => b.getBoundingClientRect().height < 40).map(b => b.textContent.slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().height))")
    pruefe(not zu_klein, "alle Menü-Knöpfe mindestens 40 px hoch %s" % (zu_klein or ""))
    hw("BACK", "druck"); hw("BACK", "kurz"); hw("BACK", "los")

    # ---- Einhör-Runde im Schnelllauf: Raum, 2 Wörter, 1 Satz, Störprobe → Profil ----
    s.evaluate("""() => { window.__ehSchnell = .03; window.__ehListen = { woerter: ["taverne", "wald"], saetze: [{ text: "wir schlagen das lager auf", tun: [["welt", "lagerfeuer"]] }] }; }""")
    hw("MENU", "druck"); hw("MENU", "kurz"); hw("MENU", "los")
    s.wait_for_timeout(400)
    if s.locator('.zyn-menue [data-zm="sprache"]').count():
        s.locator('.zyn-menue [data-zm="sprache"]').click()
        s.wait_for_timeout(400)
    s.locator('.zyn-menue [data-zm="s:einhoeren"]').click()
    s.wait_for_timeout(300)
    pruefe(s.evaluate("() => !document.querySelector('.zyn-einhoeren').hidden"), "Einhör-Runde öffnet")
    for db in (-61, -60, -59):
        post("/zyn/test/sse", {"typ": "sprache", "unterart": "pegel", "db": db})
    s.wait_for_timeout(500)
    for db in (-31, -30, -29, -45):
        post("/zyn/test/sse", {"typ": "sprache", "unterart": "pegel", "db": db})
    s.wait_for_timeout(900)
    s.screenshot(path=os.path.join(tmp, "einhoeren-wort.png"))
    wort = s.evaluate("() => document.querySelector('.eh-wort').textContent")
    pruefe("taverne" in wort, "nach dem Raum: erstes Stichwort („%s“)" % wort)

    def sagen(grammatik, frei, conf=.9):
        post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "frei": False, "text": grammatik, "woerter": [{"word": w, "conf": conf} for w in grammatik.split()]})
        post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "frei": True, "text": frei, "woerter": []})
        s.wait_for_timeout(500)
    sagen("", "taferne"); sagen("", "taferne"); sagen("", "taferne")      # der Stichwort-Erkenner schafft es nicht, frei kommt zweimal „taferne“
    s.wait_for_timeout(300)
    sagen("wald", "wald"); sagen("wald", "wald")
    s.wait_for_timeout(300)
    sagen("wir schlagen das lager auf", "wir schlagen das lager auf")
    s.wait_for_timeout(600)
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "frei": False, "text": "und dann war da ein wald", "woerter": [{"word": w, "conf": .8} for w in "und dann war da ein wald".split()]})
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "frei": True, "text": "und dann war da ein wald", "woerter": []})
    s.wait_for_timeout(2500)
    s.screenshot(path=os.path.join(tmp, "einhoeren-ergebnis.png"))
    erg = s.evaluate("() => document.querySelector('.eh-wort').textContent")
    pruefe("übernommen" in erg, "Ergebnisblatt („%s“)" % erg[:90])
    pr = B.sprache_laden()["profile"].get("alle", {})
    pruefe(pr.get("zuordnung", {}).get("taferne") == "taverne" and pr.get("vorsicht", {}).get("wald") == .1 and pr.get("tor", {}).get("ruhe_db") == -60,
           "Profil aus der Runde: Zuordnung, Vorsicht, Tor (%s)" % {k: pr.get(k) for k in ("zuordnung", "vorsicht", "tor")})
    pruefe(not s.evaluate("() => window.ImresSprache.zustand().quelle !== 'bruecke'"), "Sprache bleibt an der Brücke")
    hw("SEL", "druck"); hw("SEL", "kurz"); hw("SEL", "los")
    s.wait_for_timeout(400)
    pruefe(s.evaluate("() => document.querySelector('.zyn-einhoeren').hidden"), "SEL schließt das Ergebnis")

    # ---- Wetter: „es regnet“ zweimal lässt den Regen an (wetterSetzen schaltet sonst um) ----
    wetter = lambda: s.evaluate("() => { try { return window.ImresWelten.mix().wetter; } catch (e) { return 'fehler'; } }")
    satz("es regnet", halten=True); s.wait_for_timeout(900)
    satz("es regnet", halten=True); s.wait_for_timeout(900)
    pruefe(wetter() == "regen", "„es regnet“ zweimal: Regen bleibt an (%s)" % wetter())

    # ---- Handy: eigener Satz anlegen, am Gerät sprechen ----
    h = br.new_page(viewport={"width": 390, "height": 800}, accept_downloads=True)
    h.on("pageerror", lambda e: fehler_js.append("Handy: " + str(e)))
    h.goto(basis + "/zyn/fern#saetze")
    # breiteste übliche Schrift (DejaVu Sans, wie in der CI), damit der Platz-Test überall gleich streng ist
    h.add_style_tag(content="*{font-family:'DejaVu Sans',sans-serif !important}")
    h.wait_for_timeout(1500)
    pruefe(h.locator("#sp").count() == 1, "Handy: Bereich „Sätze & Gehört“ da")
    h.locator('[data-sp-tab="neu"]').click()
    h.fill("#sp-text", "Unser Lager / unser lagerplatz")
    h.select_option("#sp-art", "welt")
    h.select_option("#sp-ziel", "lagerfeuer")
    h.locator('[data-sp="dazu"]').click()
    h.select_option("#sp-art", "geraeusch")
    h.select_option("#sp-ziel", "g_eule")
    h.locator('[data-sp="dazu"]').click()
    h.locator('[data-sp="speichern"]').click()
    h.wait_for_timeout(800)
    eig = B.sprache_laden()["eigene"]
    pruefe(any(x["s"] == ["unser lager", "unser lagerplatz"] and x["tun"] == [["welt", "lagerfeuer"], ["geraeusch", "g_eule"]] for x in eig), "Handy: Satz mit zwei Fassungen und zwei Aktionen gespeichert (%s)" % eig[-1:])
    h.locator('[data-sp-tab="liste"]').click()
    h.wait_for_timeout(600)
    pruefe("unser lager" in h.locator("#sp-liste").inner_text(), "Handy: Liste zeigt den Satz")
    # Gelerntes als Datei: Stimmprofil speichern und laden (auch eine Datei von der Webseite)
    B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "profil": {"zuordnung": {"walt": "wald"}, "schwelle": {"wald": .6}}})
    h.locator('[data-sp-tab="gehoert"]').click()
    h.wait_for_timeout(500)
    with h.expect_download() as dl:
        h.locator('[data-sp="profil_speichern"]').click()
    d = json.load(open(dl.value.path(), encoding="utf-8"))
    pruefe(d.get("art") == "imres-stimmprofil" and d["profil"]["zuordnung"] == {"walt": "wald"} and d["profil"]["schwelle"] == {"wald": .6},
           "Handy: Stimmprofil als Datei gespeichert (%s)" % dl.value.suggested_filename)
    pfad = os.path.join(tmp, "web.json")
    json.dump({"art": "imres-stimmprofil", "version": 1, "name": "Webseite", "stand": "2026-12-07 21:00", "profil": {"zuordnung": {"tafern": "taverne"}, "schwelle": {"taverne": .7}, "vorsicht": {}}}, open(pfad, "w"))
    h.set_input_files("#sp-profil-datei", pfad)
    h.wait_for_timeout(800)
    zu = B.sprache_laden()["profile"]["alle"]["zuordnung"]
    pruefe(zu == {"walt": "wald", "tafern": "taverne"}, "Handy: Datei von der Webseite geladen, Zuordnungen vereint (%s)" % zu)
    pruefe("tafern" in h.locator("#sp-gelernt").inner_text(), "Handy: Gelerntes zeigt die geladene Zuordnung")
    kaputt = os.path.join(tmp, "kaputt.json"); open(kaputt, "w").write("{kaputt")
    h.set_input_files("#sp-profil-datei", kaputt)
    h.wait_for_timeout(500)
    pruefe(B.sprache_laden()["profile"]["alle"]["zuordnung"] == zu and "nichts geändert" in h.locator("#sp-profil-meldung").inner_text(), "Handy: kaputte Datei → Meldung, nichts geändert")
    # die Brücke lehnt ab (z. B. Dauertest) → keine Erfolgsmeldung
    echt = B.sprache_anfrage
    B.sprache_anfrage = lambda p, d: {"ok": False, "fehler": "im Dauertest gesperrt"} if p == "/zyn/sprache/profil" else echt(p, d)
    h.set_input_files("#sp-profil-datei", pfad)
    h.wait_for_timeout(600)
    B.sprache_anfrage = echt
    pruefe("gesperrt" in h.locator("#sp-profil-meldung").inner_text(), "Handy: Ablehnung der Brücke wird gemeldet (%s)" % h.locator("#sp-profil-meldung").inner_text())
    h.locator('[data-sp-tab="liste"]').click()
    h.wait_for_timeout(400)
    breit = h.evaluate("() => document.scrollingElement.scrollWidth")
    klein = h.evaluate("() => [...document.querySelectorAll('#sp button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 40).length")
    if breit > 392:
        print("    zu breit:", h.evaluate("() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > 391 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible')).slice(0, 8).map(e => e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + '/' + e.scrollWidth + '>' + e.clientWidth + ' „' + (e.textContent || '').trim().slice(0, 30) + '“')"))
    pruefe(breit <= 392 and klein == 0, "Handy: nichts scrollt seitlich (%d px), Tipp-Flächen ≥ 40 px (%d zu klein)" % (breit, klein))
    h.screenshot(path=os.path.join(tmp, "handy-saetze.png"), full_page=True)
    satz("ab in die taverne", halten=True)
    s.wait_for_timeout(1200)
    satz("das ist unser lagerplatz", halten=True)
    s.wait_for_timeout(1500)
    pruefe(welt() == "lagerfeuer", "Gerät: eigener Satz „unser lagerplatz“ → Lagerfeuer (%s)" % welt())
    B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "lernen": {"gehoert": "walt", "gemeint": "wald"}})
    B.sprache_anfrage("/zyn/sprache/profil", {"stimme": "alle", "lernen": {"gehoert": "walt", "gemeint": "wald"}})
    h.locator('[data-sp-tab="gehoert"]').click()
    h.wait_for_timeout(700)
    h.locator('#sp-gelernt .sp-karte', has_text='walt').locator('[data-sp-vergiss]').click()
    h.wait_for_timeout(700)
    pruefe("walt" not in (B.sprache_laden()["profile"].get("alle", {}).get("zuordnung", {})), "Handy: Gelerntes lässt sich vergessen")
    h.locator('[data-sp-tab="liste"]').click()
    h.wait_for_timeout(400)
    h.locator("[data-sp-test]").first.click()
    h.wait_for_timeout(300)
    h.close()

    # ---- am Gerät: Jetzige Mischung als Satz ----
    hw("MENU", "druck"); hw("MENU", "kurz"); hw("MENU", "los")
    s.wait_for_timeout(400)
    if s.locator('.zyn-menue [data-zm="sprache"]').count():
        s.locator('.zyn-menue [data-zm="sprache"]').click()
        s.wait_for_timeout(400)
    s.locator('.zyn-menue [data-zm="s:satz"]').click()
    s.wait_for_timeout(400)
    pruefe(not s.evaluate("() => document.querySelector('.zyn-einhoeren').hidden"), "Mischung als Satz: Anzeige offen")
    for t in ("hier ist es gemütlich", "hier ist es gemütlich"):
        post("/zyn/test/sse", {"typ": "sprache", "unterart": "satz", "frei": True, "text": t, "woerter": []})
        s.wait_for_timeout(400)
    s.wait_for_timeout(600)
    eig = B.sprache_laden()["eigene"]
    neu = [x for x in eig if x["s"] == ["hier ist es gemütlich"]]
    pruefe(neu and ["welt", "lagerfeuer"] in neu[0]["tun"] and ["wetter", "regen"] in neu[0]["tun"], "Mischung als Satz: Ort und Wetter gespeichert (%s)" % (neu[0]["tun"] if neu else eig[-1:]))

    # ---- neue Tasten-Aktionen (frei belegbar): zuhoeren, vorschlag_weg, mischung_als_satz ----
    akt = json.load(open(os.path.join(ZYN, "tasten-aktionen.json"), encoding="utf-8"))
    pruefe({"zuhoeren", "vorschlag_weg", "mischung_als_satz"} <= {a["id"] for a in akt}, "Aktionen in tasten-aktionen.json")
    vor = B.sprache_laden()["einstellungen"]["zuhoeren"]
    post("/zyn/test/sse", {"typ": "aktion", "id": "zuhoeren"})
    s.wait_for_timeout(700)
    pruefe(B.sprache_laden()["einstellungen"]["zuhoeren"] == "aus" and vor != "aus", "Aktion „zuhoeren“ schaltet aus")
    post("/zyn/test/sse", {"typ": "aktion", "id": "zuhoeren"})
    s.wait_for_timeout(700)
    pruefe(B.sprache_laden()["einstellungen"]["zuhoeren"] == "dauernd", "… und wieder an (dauernd)")
    s.evaluate("() => window.dispatchEvent(new CustomEvent('imres-sprache-vorschlag', { detail: [{ text: 'x', grund: 'test', tun: () => {} }] }))")
    s.wait_for_timeout(200)
    post("/zyn/test/sse", {"typ": "aktion", "id": "vorschlag_weg"})
    s.wait_for_timeout(400)
    pruefe(not s.evaluate("() => document.querySelector('.zyn-vorschlag').classList.contains('an')"), "Aktion „vorschlag_weg“ blendet den Vorschlag aus")
    post("/zyn/test/sse", {"typ": "aktion", "id": "mischung_als_satz"})
    s.wait_for_timeout(500)
    pruefe(not s.evaluate("() => document.querySelector('.zyn-einhoeren').hidden"), "Aktion „mischung_als_satz“ öffnet das Einsprechen")
    hw("ALT", "druck"); hw("BACK", "druck"); hw("BACK", "kurz"); hw("BACK", "los"); hw("ALT", "los")
    s.wait_for_timeout(400)
    pruefe(s.evaluate("() => document.querySelector('.zyn-einhoeren').hidden"), "ALT + BACK bricht das Einsprechen ab")

    # ---- Dauertest: nichts ausführen ----
    # Meldungen verschwinden von selbst: pausiert → rotes 🎙, Brücke meldet fehler None → wieder normal
    mic = lambda: s.evaluate("() => { const m = document.querySelector('.zyn-mic'); return m ? m.className : ''; }")
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "zustand", "hoert": False, "fehler": "pausiert"})
    s.wait_for_timeout(500)
    rot = "fehler" in mic()
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "zustand", "hoert": False, "fehler": None})
    s.wait_for_timeout(500)
    pruefe(rot and "fehler" not in mic(), "🎙 rot bei „pausiert“, danach von selbst wieder normal (%s)" % mic())
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "zustand", "hoert": False, "dauertest": True})
    s.wait_for_timeout(300)
    vorher = welt()
    satz("wir gehen in die bibliothek", halten=True)
    s.wait_for_timeout(1200)
    pruefe(welt() == vorher, "Dauertest: Satz wird nur protokolliert (%s → %s)" % (vorher, welt()))
    post("/zyn/test/sse", {"typ": "sprache", "unterart": "zustand", "hoert": False, "dauertest": False})
    pruefe(not fehler_js, "keine JavaScript-Fehler %s" % (fehler_js[:2] or ""))

    # ---- Bühnen-Pult (index.html#buehne, lautenwerk.js): Überleitungen schalten Stimmung und Kulisse ----
    s2 = br.new_page(viewport={"width": 800, "height": 480})
    s2.on("pageerror", lambda e: fehler_js.append("Pult: " + str(e)))
    s2.add_init_script(INIT.replace("'welten'", "'buehne'").replace("imres-zyn-pult','0'", "imres-zyn-pult','1'") + "try{localStorage.setItem('imres-zp-tour-buehne','1')}catch(e){}")
    s2.goto(basis + "/index.html?zyn=1#buehne")
    try:
        s2.wait_for_function("window.ImresSprache && window.ImresSprache.bruecke && window.ImresAuswerten", timeout=40000)
    except Exception:
        pass
    pruefe(s2.evaluate("() => !!(window.ImresSprache && window.ImresSprache.bruecke)"), "Bühnen-Pult: Sprache hört über die Brücke")
    s2.wait_for_timeout(1500)
    satz("würfelt initiative", halten=True)
    s2.wait_for_timeout(1500)
    pz = lambda: s2.evaluate("() => { const z = window.ImresPult && window.ImresPult.zustand; return z ? [z.stimmung, z.kulisse] : [] }")
    pruefe(pz()[:1] == ["kampf"], "„würfelt initiative“ → Stimmung Kampf (%s)" % pz())
    satz("wir betreten die höhle", halten=True)
    s2.wait_for_timeout(1500)
    pruefe(pz()[1:] == ["hoehle"], "„wir betreten die höhle“ → Kulisse Höhle (%s)" % pz())
    # Weiterlernen im Pult: Überleitungen nie umlernen; derselbe Ort (Klangwelt ↔ Kulisse) ist keine Korrektur
    zaehler = lambda: (B.sprache_laden()["profile"].get("alle", {}) or {}).get("zaehler", {})
    vorher = dict(zaehler())
    for _ in range(2):
        satz("wir betreten die höhle", halten=True); s2.wait_for_timeout(700)
        s2.evaluate("() => window.ImresSprache.handGewaehlt('kulisse', 'wald')")
        s2.wait_for_timeout(300)
    pruefe(zaehler() == vorher, "Überleitung + Ort von Hand geändert: nichts umgelernt (%s)" % zaehler())
    satz("taverne", halten=True); s2.wait_for_timeout(700)
    s2.evaluate("() => window.ImresSprache.handGewaehlt('kulisse', 'taverne')")
    s2.wait_for_timeout(300)
    pruefe(zaehler() == vorher, "Stichwort gehört, gleicher Ort von Hand bestätigt: nichts gelernt")
    satz("taverne", halten=True); s2.wait_for_timeout(700)
    s2.evaluate("() => window.ImresSprache.handGewaehlt('kulisse', 'hoehle')")
    s2.wait_for_timeout(400)
    pruefe(len(zaehler()) == len(vorher) + 1, "Stichwort gehört, anderer Ort von Hand gewählt: wird gezählt (%s)" % zaehler())
    pruefe(not fehler_js, "keine JavaScript-Fehler im Pult %s" % (fehler_js[:2] or ""))
    br.close()
if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Zuhören auf dem Gerät in Ordnung")
