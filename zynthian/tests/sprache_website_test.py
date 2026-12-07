#!/usr/bin/env python3
"""Stimme anlernen auf der Webseite (seit 1.21): echte Klangwelten-Seite (ambient.html) wie am PC, ohne Zynthian.
Mikrofon und Sprachmodell ersetzt ein Test-Haken (window.__imresKanalAttrappe): die Erkenner-Ergebnisse werden eingespielt.
Geprüft: Runde öffnet aus dem Sprach-Feld · Mikro-Check · Stichwörter (2×, bei Fehlern 3×) · Überleitung · Störprobe ·
Ergebnisblatt · Profil wirkt (Zuordnung in Grammatik und Auswertung) · bleibt nach Neuladen · Pause und Fortsetzen ·
Gelerntes speichern (Datei) und laden (auch kaputte Datei) · vergessen und zurückholen · keine JavaScript-Fehler.
Übersprungen ohne Playwright/Chrome."""
import http.server
import json
import os
import sys
import tempfile
import threading
import functools

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(os.path.dirname(HIER))
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – Webseiten-Anlern-Test übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=WURZEL, **k)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASIS = "http://127.0.0.1:%d" % srv.server_address[1]

fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


VORBEREITEN = ("try{sessionStorage.setItem('imres-logo','1');localStorage.setItem('imres-welten-tour','1')}catch(e){}"
               "window.__imresKanalAttrappe=true;window.__ehSchnell=.02;")
LISTEN = {"woerter": ["taverne", "wald"], "saetze": [{"text": "wir schlagen das lager auf", "tun": [["welt", "lagerfeuer"], ["zeit", "nacht"]]}]}

with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – übersprungen: %s)" % str(e)[:100])
        sys.exit(0)
    ctx = br.new_context(viewport={"width": 1280, "height": 800}, accept_downloads=True)
    ctx.route("**/vosk*", lambda r: r.abort())          # kein echtes Modell laden
    ctx.add_init_script(VORBEREITEN)
    s = ctx.new_page()
    js_fehler = []
    s.on("pageerror", lambda e: js_fehler.append(str(e)))

    def oeffnen():
        s.goto(BASIS + "/ambient.html")
        s.wait_for_function("window.ImresSprache && window.ImresAuswerten && window.ImresEinhoeren && window.ImresProfil", timeout=20000)
        s.evaluate("l => { window.__ehListen = l; }", LISTEN)
        s.evaluate("() => document.querySelector('[data-is=\"an\"]').click()")
        s.wait_for_function("!!document.querySelector('[data-is=\"runde\"]')", timeout=5000)

    def satz(frei, text, conf=0.95):
        s.evaluate("m => ImresSprache._rundeSatz(m)", {"frei": frei, "text": text, "woerter": [{"word": w, "conf": conf} for w in text.split()]})

    def kopf():
        return s.locator(".is-runde .kopf").inner_text()

    def warte_kopf(teil, s_=4000):
        s.wait_for_function("t => { const k = document.querySelector('.is-runde .kopf'); return k && k.textContent.includes(t); }", arg=teil, timeout=s_)

    oeffnen()
    pruefe(s.evaluate("ImresSprache.bruecke") is False, "Webseite (nicht Zynthian)")
    s.evaluate("() => document.querySelector('[data-is=\"runde\"]').click()")
    s.wait_for_selector(".is-runde", timeout=5000)
    pruefe(True, "Runde öffnet aus dem Sprach-Feld")
    warte_kopf("Mikro-Check")
    for _ in range(20):
        s.evaluate("ImresSprache._rundePegel(-28)")
    pruefe(s.evaluate("parseFloat(document.querySelector('.is-runde .pegel b').style.width) > 50"), "Mikro-Check zeigt den Pegel")
    warte_kopf("Stichwörter")
    pruefe("1/2" in kopf() and "taverne" in s.locator(".is-runde .wort").inner_text(), "Teil 2: erstes Stichwort (%s)" % kopf())

    # taverne: zweimal gut
    for _ in range(2):
        satz(False, "taverne"); satz(True, "taverne")
        s.wait_for_timeout(250)
    warte_kopf("2/2")
    # wald: zweimal daneben (freier Erkenner hört „walt“), dann ein dritter Versuch
    for i in range(3):
        satz(False, "[unk]", 0.3); satz(True, "walt")
        s.wait_for_timeout(250)
        if i == 1:
            pruefe("deutlicher" in s.locator(".is-runde .stand").inner_text(), "nach zwei Fehlern: „Nochmal, etwas deutlicher“")
    warte_kopf("Überleitungen")
    pruefe(True, "nach dem dritten Versuch weiter zu den Überleitungen")
    satz(False, "wir schlagen das lager auf", 0.9); satz(True, "wir schlagen das lager auf")
    warte_kopf("Störprobe")
    satz(False, "gestern in der taverne", 0.8); satz(True, "gestern in der taverne war es lustig")
    s.wait_for_selector(".is-runde .ergebnis", timeout=6000)
    erg = s.locator(".is-runde .ergebnis").inner_text()
    pruefe("Profil übernommen" in erg and "→" in erg and "wald" in erg, "Ergebnisblatt: übernommen, vorher → nachher, schwach: wald (%s)" % erg.replace("\n", " "))
    p = s.evaluate("ImresSprache.profil")
    pruefe(p and p["zuordnung"].get("walt") == "wald", "Zuordnung „walt“ → wald gelernt (%s)" % (p or {}).get("zuordnung"))
    pruefe(p and p["schwelle"].get("taverne") and "in … taverne" in p["vorsicht"], "Schwelle und Vorsicht aus der Runde (%s / %s)" % ((p or {}).get("schwelle"), (p or {}).get("vorsicht")))
    pruefe(p and "tor" not in p, "kein Pegel-Tor am PC")
    s.keyboard.press("Enter")
    s.wait_for_timeout(300)
    pruefe(s.locator(".is-runde").count() == 0, "Enter schließt das Ergebnis")
    pruefe("Stimmprofil" in s.locator(".is-box").first.inner_text(), "Sprach-Feld zeigt das Stimmprofil")

    # Profil wirkt
    pruefe("walt" in (s.evaluate("ImresSprache.karte().grammatik") or []), "„walt“ steht jetzt in der Grammatik")
    s.evaluate("ImresSprache._probe('walt')")
    s.wait_for_timeout(800)
    welt = s.evaluate("(() => { const m = ImresWelten.mix(); return m && m.welt ? m.welt.id : null; })()")
    pruefe(welt == "waldtag", "gesprochenes „walt“ startet jetzt den Wald (%s)" % welt)

    # Datei speichern
    with s.expect_download() as dl:
        s.evaluate("() => document.querySelector('[data-is=\"speichern\"]').click()")
    pfad = dl.value.path()
    d = json.load(open(pfad, encoding="utf-8"))
    pruefe(d.get("art") == "imres-stimmprofil" and d["profil"]["zuordnung"].get("walt") == "wald" and dl.value.suggested_filename.startswith("imres-stimmprofil-"),
           "Gelerntes speichern: Datei %s mit Zuordnungen" % dl.value.suggested_filename)

    # nach Neuladen noch da
    oeffnen()
    pruefe((s.evaluate("ImresSprache.profil") or {}).get("zuordnung", {}).get("walt") == "wald", "Profil bleibt nach Neuladen")

    # Laden: kaputt → nichts geändert, gut → vereint
    tmp = tempfile.mkdtemp()
    kaputt = os.path.join(tmp, "kaputt.json"); open(kaputt, "w").write('{"art":"etwas anderes"}')
    s.set_input_files("[data-is-datei]", kaputt)
    s.wait_for_timeout(400)
    pruefe(s.evaluate("ImresSprache.profil.zuordnung.walt") == "wald" and "nichts geändert" in s.locator(".is-hinweis").inner_text(), "kaputte Datei: Meldung, nichts geändert")
    gut = os.path.join(tmp, "gut.json")
    json.dump({"art": "imres-stimmprofil", "version": 1, "name": "Zynthian · alle", "stand": "2026-12-07 20:00",
               "profil": {"zuordnung": {"tafern": "taverne"}, "schwelle": {"taverne": 0.66}, "vorsicht": {}, "tor": {"ruhe_db": -55, "sprache_db": -22}}}, open(gut, "w"))
    s.set_input_files("[data-is-datei]", gut)
    s.wait_for_timeout(400)
    z = s.evaluate("ImresSprache.profil.zuordnung")
    pruefe(z.get("walt") == "wald" and z.get("tafern") == "taverne", "Datei vom Zynthian geladen: Zuordnungen vereint (%s)" % z)

    # vergessen und zurückholen
    s.evaluate("() => document.querySelector('[data-is=\"vergessen\"]').click()")
    pruefe(s.evaluate("ImresSprache.profil") is None, "Profil vergessen")
    s.evaluate("() => document.querySelector('[data-is=\"zurueck\"]').click()")
    pruefe((s.evaluate("ImresSprache.profil") or {}).get("zuordnung", {}).get("tafern") == "taverne", "Profil zurückgeholt")

    # Pause und Fortsetzen: neue Runde, erstes Wort sagen, Esc, wieder öffnen → zweites Wort
    s.evaluate("() => document.querySelector('[data-is=\"runde\"]').click()")
    s.wait_for_selector(".is-runde", timeout=5000)
    warte_kopf("Mikro-Check")
    s.keyboard.press("Enter")
    warte_kopf("1/2")
    for _ in range(2):
        satz(False, "taverne"); satz(True, "taverne")
        s.wait_for_timeout(250)
    warte_kopf("2/2")
    s.keyboard.press("Escape")
    s.wait_for_timeout(300)
    pruefe(s.locator(".is-runde").count() == 0, "Esc pausiert die Runde")
    oeffnen()
    s.evaluate("() => document.querySelector('[data-is=\"runde\"]').click()")
    s.wait_for_selector(".is-runde", timeout=5000)
    warte_kopf("Stichwörter")
    pruefe("2/2" in kopf(), "Fortsetzen nach Neuladen beim zweiten Wort (%s)" % kopf())
    s.keyboard.press("Escape")

    # Bühnen-Pult der Webseite hat das Feld auch
    s.goto(BASIS + "/index.html#buehne")
    import time
    def bis(ausdruck, sek):
        ende = time.time() + sek
        while time.time() < ende:
            if s.evaluate("() => !!(" + ausdruck + ")"):
                return True
            time.sleep(0.25)
        return False
    s.evaluate("() => window.ImresNachladen && window.ImresNachladen('buehne')")
    ok = bis("window.ImresPult && window.ImresPult.spracheLaden", 30)
    if ok:
        s.evaluate("() => window.ImresPult.spracheLaden()")
        ok = bis("window.ImresSprache && window.ImresProfil && window.ImresSprache.profil", 20)
    pruefe(ok and s.evaluate("() => ImresSprache.profil.zuordnung.walt") == "wald", "Bühnen-Pult der Webseite nutzt dasselbe Profil")
    pruefe(not js_fehler, "keine JavaScript-Fehler " + "; ".join(js_fehler[:3]))
    br.close()
srv.shutdown()
if fehler:
    print("%d Fehler" % len(fehler))
    sys.exit(1)
print("Stimme anlernen auf der Webseite in Ordnung")
