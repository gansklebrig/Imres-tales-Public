#!/usr/bin/env python3
"""Verschärfter Zufallstest (seit 1.26): die ECHTEN Seiten (index.html + lautenwerk.js, ambient.html) mit zyn.js im echten
Chrome (800 × 480) und der Brücke im Testmodus – mit gedrosseltem Prozessor (CPU_BREMSE, Standard 4×, etwa ein Pi).
Anders als der Zufallstest in menue_test.py (nachgestellte kleine Bühne, verschluckte Ausnahmen):
  * alle Seiten und Modi: Bühnen-Pult, Beat-Builder (Komplettansicht), Klangwelten – Moduswechsel sind erlaubt;
  * Tasten wie vom Tasten-Helfer: druck → kurz/mittel/lang → los, gehaltene Ebenen (ALT, CTRL, ZS3, MENU, REC) mit anderen
    Tasten dazwischen, Regler gedrückt drehen, verlorenes Loslassen (Brücke weg) mit anschließendem „verloren“;
  * dazu Ereignisse wie von der Brücke (MIDI-Noten, CC, Programmwechsel, Takt, Optionen, Aufnahme, Fernbedienung, kaputte
    Ereignisse) und Fingertipps auf alles Sichtbare;
Invarianten:
  * keine Ausnahme in taste()/dreh()/Ereignissen (jede wird gefangen UND gemeldet – nicht verschluckt), kein pageerror,
    keine unbehandelte Zurückweisung, keine „zyn …Error“-Warnung in der Konsole;
  * eigene Handler stehen nicht länger als STILL_MS (Standard 250 ms) bei gedrosseltem Prozessor – gemessen auf einer
    nachgestellten Bühne/Klangwelt (dort läuft nur zyn.js, also zählt nur eigene Arbeit; weil die Bremse einzelne
    Messungen streut: 99,5 % aller Eingaben darunter, keine über dem Dreifachen); auf den echten Seiten gilt
    STILL_ECHT_MS (Standard 3000 ms: dort rechnet auch die Musik der Webseite, die Grenze fängt grobe Rückfälle wie die
    324 fetch()-Aufrufe in einem Tastendruck, 3,6 s);
  * Klangwelt starten: die Klänge werden gestaffelt geholt (nicht alle in einem Zug);
  * keine Sackgasse: nach „alles los“ und 6× BACK ist nichts offen, ADMIN öffnet das Menü, BACK schließt es;
  * nichts bleibt hängen: ALT, gehaltene Effekte, REC-Halten sind danach frei;
  * LEDs: alle 20 Tasten gemeldet, gültige Farben, kein Blau.
Läuft nur mit Playwright, Chrome und der Seite neben zynthian/ – sonst übersprungen.
Dazu je Lauf: JS-Heap, DOM-Knoten und Zahl der Listener im Verlauf (Speicherlecks) und „die Seite stürzt nicht ab“.
Aufruf: python3 zynthian/tests/zufall_test.py   (ZUFALL_N / ZUFALL_N_ECHT Eingaben je Seite, ZUFALL_NUR=Name, ZUFALL_SAAT,
CPU_BREMSE, STILL_MS, STILL_ECHT_MS, BILD_ORDNER)"""
import colorsys
import importlib.util
import json
import os
import random
import re
import shutil
import sys
import tempfile
import threading
import time

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)
WURZEL = os.path.dirname(ZYN)
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print("  (Playwright fehlt – verschärfter Zufallstest übersprungen)")
    sys.exit(0)
CHROME = os.environ.get("CHROME") or next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
if not all(os.path.exists(os.path.join(WURZEL, f)) for f in ("index.html", "lautenwerk.js", "ambient.html")):
    print("  (Seite fehlt neben zynthian/ – verschärfter Zufallstest übersprungen)")
    sys.exit(0)
BILDER = os.environ.get("BILD_ORDNER", os.path.join(tempfile.gettempdir(), "imres-bilder"))
os.makedirs(BILDER, exist_ok=True)
N = int(os.environ.get("ZUFALL_N", "2000"))                   # Eingaben je nachgestellter Seite (schnell)
N_ECHT = int(os.environ.get("ZUFALL_N_ECHT", "250"))          # je echter Seite (jeder Moduswechsel lädt dort ~10 s neu); von Hand gern 2500
SAAT = int(os.environ.get("ZUFALL_SAAT", "13"))
BREMSE = float(os.environ.get("CPU_BREMSE", "4"))
STILL_MS = float(os.environ.get("STILL_MS", "250"))
STILL_ECHT_MS = float(os.environ.get("STILL_ECHT_MS", "3000"))
# nachgestellte Seiten (wie in menue_test.py): eine kleine Bühne und eine kleine Klangwelt – nur zyn.js arbeitet
A_BUEHNE = """<!doctype html><html><head><meta charset='utf-8'><title>Bühne</title><script>
window.ImresPult = {
  zustand: { laeuft: false, kulLaeuft: false, stimmung: 'a', kulisse: 'keine', master: 8, kulisseVol: 5, intensitaet: 5, spannung: 0, tempo: 100, stimmungen: ['a','b','c'], kulissen: [] },
  listen: () => ({ st: ['a','b','c'], kul: [], fx: [], namen: { st: { a: '🎵 Eins', b: '🎵 Zwei', c: '🎵 Drei' }, kul: {}, fx: {} } }),
  abendSets: () => [], momente: () => [], uebergang: () => 2
};
document.addEventListener('click', e => { const t = e.target; if (t.classList && t.classList.contains('lw-play')) window.ImresPult.zustand.laeuft = !window.ImresPult.zustand.laeuft; }, true);
</script></head><body style='background:#0b0908'><div id='lautenwerk'><button class='lw-play' type='button'>▶</button></div><script src='/zyn/zyn.js'></script></body></html>"""
A_WELTEN = """<!doctype html><html><head><meta charset='utf-8'><title>Klangwelten</title></head><body style='background:#0b0908'>
<section class='weltgruppe'><h3>Wälder</h3><button class='welt' data-welt='wald' type='button'><span class='sym'>🌲</span><span class='nm'>Wald</span></button>
<button class='welt' data-welt='moor' type='button'><span class='sym'>🌫</span><span class='nm'>Moor</span></button></section>
<button id='spielen' type='button'>▶</button><button id='aus-alles' type='button'>✕</button>
<input id='gesamt' type='range' min='0' max='100' value='70'><input id='ger-laut' type='range' min='0' max='150' value='100'>
<div id='lautenwerk'></div><script src='/zyn/zyn.js'></script></body></html>"""

tmp = tempfile.mkdtemp(prefix="imres-zufall-")
os.environ["ZG_ZIEL"] = os.path.join(tmp, "keine")
os.environ["IMRES_SPRACHE"] = os.path.join(tmp, "sprache.json")
sys.argv = ["imres-bruecke.py", "--seite", WURZEL, "--zyn", ZYN, "--kein-midi", "--test", "--port", "0", "--optionen", os.path.join(tmp, "optionen.json")]
spec = importlib.util.spec_from_file_location("bruecke_zufall", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
B.aufnahme_schalten = lambda an, sp=False: {"ok": True, "an": bool(an), "datei": "", "ziel": "Test"}
B.dauertest_laeuft = lambda: True          # wie im Dauertest: nichts schalten, was über die Bühne hinausgeht
B.system_befehl = lambda aktion: None
srv = B.ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
basis = "http://127.0.0.1:%d" % srv.server_address[1]
fehler = []


def pruefe(ok, text):
    print(("  ✓ " if ok else "  ✗ ") + text)
    if not ok:
        fehler.append(text)


TASTEN = ["MENU", "MIXER", "CTRL", "ZS3", "ALT", "TEMPO", "PAD", "F1", "F2", "F3", "F4", "REC", "STOP", "PLAY", "BACK", "UP", "SEL", "LEFT", "DOWN", "RIGHT",
          "DREH1", "DREH2", "DREH3", "DREH4"]
EBENEN = ["ALT", "ALT", "ALT", "CTRL", "ZS3", "MENU", "REC", "MIXER", "DREH1", "DREH2", "DREH3", "DREH4", "F1", "PLAY"]
KOMBIS = ["stille", "passiert", "panik", "tap", "naechste", "vorige", "drop", "gibtsnicht", "", "__proto__"]


def ist_blau(h):
    """Blau im Sinn von „niemals Blau“: Farbton zwischen Türkis und Blauviolett, sichtbar gesättigt und hell (das Violett
    der ALT-Taste bei 280° zählt nicht)"""
    r, g, b = int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)
    ton, satt, hell = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 170 <= ton * 360 <= 262 and satt >= 0.2 and hell >= 0.16


def folge_bauen(rnd, n):
    """n Schritte: ['T', name, art] · ['D', nr, schritte] · ['E', ereignis wie von der Brücke] · ['K', x, y] Fingertipp"""
    f = []
    while len(f) < n:
        w = rnd.random()
        if w < 0.42:                                         # einfacher Tastendruck wie vom Helfer
            t = rnd.choice(TASTEN)
            if t == "BACK" and rnd.random() < 0.5:
                t = rnd.choice(TASTEN)
            f += [["T", t, "druck"], ["T", t, rnd.choice(["kurz", "kurz", "kurz", "mittel", "lang"])], ["T", t, "los"]]
        elif w < 0.57:                                       # gehaltene Ebene mit anderen Tasten und Reglern dazwischen
            e = rnd.choice(EBENEN)
            f.append(["T", e, "druck"])
            for _ in range(rnd.randint(1, 4)):
                if rnd.random() < 0.35:
                    f.append(["D", rnd.randrange(4), rnd.choice([-3, -1, 1, 2])])
                else:
                    t = rnd.choice([x for x in TASTEN if x != e])
                    f += [["T", t, "druck"], ["T", t, rnd.choice(["kurz", "mittel", "lang"])], ["T", t, "los"]]
            if rnd.random() < 0.12:                          # Loslassen geht verloren (Brücke weg) – später meldet sie „verloren“
                f.append(["E", {"typ": "verloren"}])
            else:
                if rnd.random() < 0.3:
                    f.append(["T", e, rnd.choice(["kurz", "lang"])])
                f.append(["T", e, "los"])
        elif w < 0.74:
            f.append(["D", rnd.randrange(4), rnd.choice([-5, -3, -1, 1, 2, 4])])
        elif w < 0.86:                                       # Fingertipp irgendwo
            f.append(["K", rnd.randrange(800), rnd.randrange(480)])
        else:                                                # wie von der Brücke
            art = rnd.choice(["note", "note", "cc", "programm", "tempo", "puls", "start", "stop", "optionen", "aufnahme", "kombi", "kombi-dreh",
                              "fern", "sperre", "ablauf", "szene", "spieler", "kaputt", "kaputt"])
            if art == "note":
                e = {"typ": "midi", "art": "note", "kanal": rnd.choice([1, 10, 16]), "note": rnd.randrange(128), "wert": rnd.choice([0, 1, 64, 127]), "an": rnd.random() < 0.7}
            elif art == "cc":
                e = {"typ": "midi", "art": "cc", "kanal": rnd.choice([1, 16]), "cc": rnd.choice([1, 7, 20, 21, 22, 23, 64, 119]), "wert": rnd.randrange(128)}
            elif art == "programm":
                e = {"typ": "midi", "art": "programm", "kanal": 16, "programm": rnd.randrange(128)}
            elif art == "tempo":
                e = {"typ": "midi", "art": "tempo", "bpm": rnd.choice([0, 20, 87.5, 120, 300, None, "x"])}
            elif art == "puls":
                e = {"typ": "midi", "art": "puls", "n": rnd.randrange(96), "bpm": rnd.choice([0, 120, None])}
            elif art in ("start", "stop"):
                e = {"typ": "midi", "art": art}
            elif art == "optionen":
                e = {"typ": "optionen", "optionen": rnd.choice([{}, {"takt": rnd.choice(["aus", "slave", "master"])}, {"noten": rnd.random() < 0.5, "regler": True, "programmWechsel": True},
                                                                {"skala": "gibtsnicht", "grundton": 99}, None, {"steuerKanal": rnd.choice([0, 16])}])}
            elif art == "aufnahme":
                e = {"typ": "aufnahme", "an": False, "datei": "", "ziel": rnd.choice(["", "USB-Stick", None])}
            elif art == "kombi":
                e = {"typ": "kombi", "id": rnd.choice(KOMBIS), "an": rnd.random() < 0.5}
            elif art == "kombi-dreh":
                e = {"typ": "kombi-dreh", "id": rnd.choice(KOMBIS), "d": rnd.choice([-2, 1, 3])}
            elif art == "fern":
                e = rnd.choice([{"typ": "wert", "k": rnd.choice(["master", "kulvol", "gibtsnicht", ""]), "v": rnd.choice([0, 5, 1e9, -1])},
                                {"typ": "aktion", "id": rnd.choice(KOMBIS), "art": rnd.choice(["kurz", "druck", "los"])},
                                {"typ": "kachel", "i": rnd.choice([0, 3, 7, 99, -1])}, {"typ": "blatt", "i": rnd.choice([-1, 1, 50])},
                                {"typ": "seite", "id": rnd.choice(["stimmung", "ort", "beats", "live", "raum", "gibtsnicht", ""])}])
            elif art == "sperre":
                e = {"typ": "sperre", "an": False}
            elif art == "ablauf":
                e = {"typ": "ablauf", "an": rnd.random() < 0.5, "n": rnd.choice([0, 3]), "jetzt": rnd.choice([0, 2, -1])}
            elif art == "szene":
                e = {"typ": "szene", "i": 0, "n": 1, "szene": rnd.choice([{}, None, {"name": "X", "stimmung": "gibtsnicht", "ort": "gibtsnicht"}, {"name": 5, "tempo": "x"}])}
            elif art == "spieler":
                e = {"typ": "spieler", "wer": rnd.choice(["echo", "x", ""]), "klang": rnd.choice(["a:b", "", "x"]), "name": "<b>T</b>"}
            else:
                e = rnd.choice([{}, {"typ": None}, {"typ": "taste"}, {"typ": "taste", "name": None, "art": None}, {"typ": "dreh"}, {"typ": "dreh", "nr": 9, "d": "x"},
                                {"typ": "dreh", "nr": -1, "d": 1}, {"typ": "midi"}, {"typ": "midi", "art": "note"}, {"typ": "taste", "name": "GIBTSNICHT", "art": "kurz"},
                                {"typ": "kombi"}, {"typ": "wert"}, {"typ": "szene"}, {"typ": "sprache"}, {"typ": "spieler"}, {"typ": "aufnahme"}])
            f.append(["E", e])
    return f


# In der Seite: eine Folge abspielen – jede Ausnahme fangen und melden, jede Dauer messen. Ereignisse laufen über den echten
# Empfang (ImresZyn._test.ereignis, derselbe Weg wie EventSource.onmessage), Fingertipps über das Element unter dem Punkt.
ABSPIELEN = r"""(f) => { const Z = window.ImresZyn, aus = { fehler: [], lang: [], n: 0 };
  for (const [a, x, y] of f) {
    if (!window.ImresZyn) break;
    let was = '';
    const t0 = performance.now();
    try {
      if (a === 'T') Z.taste(x, y); else if (a === 'D') Z.dreh(x, y);
      else if (a === 'E') Z._test.ereignis(x);
      else if (a === 'K') { const el = document.elementFromPoint(x, y); if (el && !el.closest('a[href]')) {
        const k = el.closest('button, [data-zm], [data-zp-k], [data-zp-tab]') || el; was = ' → ' + (k.dataset && Object.keys(k.dataset).length ? JSON.stringify(k.dataset) : k.tagName + '.' + String(k.className && k.className.baseVal != null ? k.className.baseVal : k.className).slice(0, 30));
        const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true };
        el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); } }
    } catch (e) { aus.fehler.push(JSON.stringify([a, x, y]) + ' → ' + (e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e))); }
    const d = performance.now() - t0;
    if (d > 60) { const m = document.querySelector('.zyn-menue h3'); aus.lang.push([Math.round(d), (JSON.stringify([a, x, y]) + was).slice(0, 110) + (m ? ' [Menü: ' + m.textContent.slice(0, 30) + ']' : '')]); }
    aus.n++;
  }
  return aus; }"""
# wie start.html auf dem Gerät: keine Einführung der Webseite (imres-lw-intro / -rundgang). Ohne das lief im Test die
# Einführung von lautenwerk.js mit – zwei schnelle Tipps auf ihr Ziel werfen dort „undefined is not iterable“ (introSchritt
# über das Ende hinaus; Fehler der Webseite, am Gerät nicht erreichbar).
SAMMLER = ("window.__unb = []; addEventListener('unhandledrejection', e => { const r = e.reason; window.__unb.push(String(r && r.stack ? r.stack : r).slice(0, 300)); });"
           "try{sessionStorage.setItem('imres-logo','1');"
           "['imres-zp-tour-buehne','imres-zp-tour-welten','imres-welten-tour','imres-lw-tour','imres-lw-intro','imres-lw-rundgang'].forEach(k=>{if(localStorage.getItem(k)==null)localStorage.setItem(k,'1')});"
           "if(localStorage.getItem('imres-zp-ruhe')==null)localStorage.setItem('imres-zp-ruhe','0');}catch(e){}")
FEHLER_MUSTER = re.compile(r"\b(Type|Reference|Range|Syntax)Error\b|is not a function|is not defined|Cannot read|Cannot set|Maximum call stack")
LAEUFE = [("Bühnen-Pult", "/index.html?zyn=1#buehne", {"imres-zyn-pult": "1", "imres-zyn-modus": "buehne"}, False),
          ("Klangwelten", "/ambient.html?zyn=1", {"imres-zyn-pult": "1", "imres-zyn-modus": "welten"}, False),
          ("Beat-Builder", "/index.html?zyn=1#buehne", {"imres-zyn-pult": "0", "imres-zyn-modus": "buehne"}, False),
          ("Nachgestellt Pult", "/index.html?zyn=1#buehne", {"imres-zyn-pult": "1", "imres-zyn-modus": "buehne"}, True),
          ("Nachgestellt Welten", "/ambient.html?zyn=1", {"imres-zyn-pult": "1", "imres-zyn-modus": "welten"}, True),
          ("Nachgestellt alte Ansicht", "/index.html?zyn=1#buehne", {"imres-zyn-pult": "0", "imres-zyn-modus": "buehne"}, True)]
if os.environ.get("ZUFALL_NUR"):
    LAEUFE = [x for x in LAEUFE if os.environ["ZUFALL_NUR"].lower() in x[0].lower()]

with sync_playwright() as pw:
    try:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage"]) if CHROME else pw.chromium.launch()
    except Exception as e:
        print("  (kein Chrome startbar – verschärfter Zufallstest übersprungen: %s)" % str(e)[:120])
        sys.exit(0)
    for lauf_nr, (name, adresse, speicher, attrappe) in enumerate(LAEUFE):
        rnd = random.Random(SAAT * 1000 + lauf_nr)
        ctx = br.new_context(viewport={"width": 800, "height": 480})
        ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())      # nichts aus dem Netz
        if attrappe:
            ctx.route(re.compile(r"/index\.html"), lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=A_BUEHNE))
            ctx.route(re.compile(r"/ambient\.html"), lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=A_WELTEN))
        grenze = STILL_MS if attrappe else STILL_ECHT_MS
        n_soll = N if attrappe else N_ECHT
        z = ctx.new_page()
        js, konsole, leds = [], [], []
        z.on("pageerror", lambda e: js.append(" | ".join(str(getattr(e, "stack", "") or e).split("\n")[:5])[:600]))
        z.on("console", lambda m: konsole.append(m.text[:300]) if m.type in ("warning", "error") and FEHLER_MUSTER.search(m.text) else None)
        z.on("request", lambda r: leds.append(r.post_data) if r.url.endswith("/zyn/leds") and r.method == "POST" else None)
        z.add_init_script(SAMMLER + "try{" + "".join("if(!sessionStorage.getItem('zufall-start'))localStorage.setItem(%s,%s);" % (json.dumps(k), json.dumps(v)) for k, v in speicher.items())
                          + "sessionStorage.setItem('zufall-start','1')}catch(e){}")
        cdp = ctx.new_cdp_session(z)

        def bereit(warten=12000):
            try:
                z.wait_for_function("() => !!(window.ImresZyn && window.ImresZyn._test && window.ImresZyn._test.ereignis && document.readyState === 'complete')", timeout=warten)
                return True
            except Exception:
                return False

        z.goto(basis + adresse)
        ok = bereit(30000)
        pruefe(ok, "%s: Seite mit Pult geladen" % name)
        if not ok:
            ctx.close()
            continue
        z.wait_for_timeout(2500)
        # Aufwärmen: der allererste Ton-Start (AudioContext, Klanggraph der Webseite) dauert einmalig länger und wird hier
        # gemessen und genannt, aber nicht gegen STILL_MS gewertet – danach gilt die Grenze für jede Eingabe
        erst = z.evaluate("""() => { const t = performance.now(), K = window.ImresZyn._test.klangHolen;
            try { window.ImresZyn.taste('PLAY', 'druck'); window.ImresZyn.taste('PLAY', 'kurz'); window.ImresZyn.taste('PLAY', 'los'); } catch (e) { return { ms: -1 }; }
            return { ms: Math.round(performance.now() - t), klaenge: K.n, wartet: K.wartet.length }; }""")
        print("    (erster Ton-Start: %s ms ungebremst, %s Klänge angefordert, davon %s gestaffelt)" % (erst["ms"], erst.get("klaenge"), erst.get("wartet")))
        if name == "Klangwelten":
            pruefe(erst.get("klaenge", 0) > 20 and erst.get("wartet", 0) >= erst.get("klaenge", 0) - 4,
                   "Klangwelt starten: Klänge gestaffelt geholt (%s angefordert, nur %s sofort)" % (erst.get("klaenge"), erst.get("klaenge", 0) - erst.get("wartet", 0)))
            t0 = time.time()
            try:
                z.wait_for_function("() => window.ImresZyn._test.klangHolen.wartet.length === 0", timeout=20000)
                leer_s = time.time() - t0
            except Exception:
                leer_s = None
            pruefe(leer_s is not None, "… und die Warteschlange läuft leer (%s)" % ("nach %.1f s" % leer_s if leer_s is not None else "nach 20 s nicht"))
        z.wait_for_timeout(2500)
        if BREMSE > 1:
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": BREMSE})
        gesendet, neu_geladen, handler_fehler, lang, unb = 0, 0, [], [], []
        cdp.send("Performance.enable")
        messung, abgestuerzt, naechste = [], [], 0

        def messen():
            try:
                m = {x["name"]: x["value"] for x in cdp.send("Performance.getMetrics")["metrics"]}
                messung.append((gesendet, round(m.get("JSHeapUsedSize", 0) / 1e6, 1), int(m.get("Nodes", 0)), int(m.get("JSEventListeners", 0))))
            except Exception:
                pass

        z.on("crash", lambda *_: abgestuerzt.append(gesendet))
        while gesendet < n_soll and not abgestuerzt:
            if gesendet >= naechste:
                naechste += max(100, n_soll // 8)
                messen()
            folge = folge_bauen(rnd, 60)
            try:
                erg = z.evaluate(ABSPIELEN, folge)
                handler_fehler += erg["fehler"]
                lang += erg["lang"]
                gesendet += max(1, erg["n"])
                unb += z.evaluate("() => (window.__unb || []).splice(0)")
            except Exception:
                gesendet += len(folge)          # Seite lädt gerade neu (Moduswechsel) – das ist erlaubt
            try:
                z.wait_for_timeout(40)
                if not bereit(300):
                    neu_geladen += 1
                    if not bereit(20000):
                        z.goto(basis + adresse)
                        bereit(30000)
                    z.wait_for_timeout(1200)
            except Exception as e:
                if not abgestuerzt:
                    abgestuerzt.append(gesendet)
                print("    Seite abgestürzt: %s" % str(e)[:120])
        messen()
        print("    Speicher (Eingaben, JS-Heap MB, DOM-Knoten, Listener): %s" % messung)
        pruefe(not abgestuerzt, "%s: die Seite stürzt nicht ab %s" % (name, ("(nach %d Eingaben)" % abgestuerzt[0]) if abgestuerzt else ""))
        if len(messung) >= 2 and not abgestuerzt:
            a, e = messung[0], messung[-1]
            pruefe(e[3] <= a[3] + 300 and e[1] <= a[1] * 4 + 60, "%s: kein Speicherleck im Verlauf (Listener %d → %d, JS-Heap %.0f → %.0f MB)" % (name, a[3], e[3], a[1], e[1]))
        if abgestuerzt:
            ctx.close()
            continue
        # ---- Ende: nichts hängt, keine Sackgasse ----
        if BREMSE > 1:
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
        if not bereit(20000):
            z.goto(basis + adresse)
            bereit(30000)
        z.wait_for_timeout(1500)
        try:
            z.evaluate("() => { const Z = window.ImresZyn; Z._test.ereignis({ typ: 'verloren' }); for (let i = 0; i < 6; i++) { Z.taste('BACK', 'druck'); Z.taste('BACK', 'kurz'); Z.taste('BACK', 'los'); } }")
            z.wait_for_timeout(400)
            st = z.evaluate("() => Object.assign({ menue: !!document.querySelector('.zyn-menue'), fenster: !!document.querySelector('.zgs.an') }, window.ImresZyn._test.gehalten())")
            leer = not st["menue"] and not st["fenster"]
            frei = not st["alt"] and not st["tasten"] and not st["rec"] and not st["regler"]
            z.evaluate("() => { const Z = window.ImresZyn; Z.taste('MENU', 'druck'); Z.taste('MENU', 'kurz'); Z.taste('MENU', 'los'); }")
            z.wait_for_timeout(400)
            wieder = z.evaluate("() => !!document.querySelector('.zyn-menue')")
            z.screenshot(path=os.path.join(BILDER, "30-zufall-%s-menue.png" % name.lower().replace("ü", "ue")))
            z.evaluate("() => { const Z = window.ImresZyn; Z.taste('BACK', 'druck'); Z.taste('BACK', 'kurz'); Z.taste('BACK', 'los'); }")
            z.wait_for_timeout(1000)
            zu = z.evaluate("() => !document.querySelector('.zyn-menue')")
            unb += z.evaluate("() => (window.__unb || []).splice(0)")
        except Exception as e:
            st, leer, frei, wieder, zu = {}, False, False, False, False
            handler_fehler.append("Ende: " + str(e)[:200])
        z.screenshot(path=os.path.join(BILDER, "31-zufall-%s.png" % name.lower().replace("ü", "ue")))
        eind = lambda l: sorted(set(l))
        pruefe(not handler_fehler, "%s: %d Eingaben (%d× neu geladen), keine Ausnahme in Handlern %s" % (name, gesendet, neu_geladen, eind(handler_fehler)[:4] or ""))
        pruefe(not js, "%s: kein JavaScript-Fehler auf der Seite %s" % (name, eind(js)[:4] or ""))
        pruefe(not konsole, "%s: keine gefangene Ausnahme in der Konsole %s" % (name, eind(konsole)[:4] or ""))
        pruefe(not unb, "%s: keine unbehandelte Zurückweisung %s" % (name, eind(unb)[:4] or ""))
        schlimm = sorted([x for x in lang if x[0] > grenze], reverse=True)
        if attrappe:
            # Die Bremse hält den Faden scheibenweise an – eine einzelne Messung streut deshalb (dieselbe Eingabe: 97 ms im
            # Profil, 350 ms im Zufallslauf). Gewertet wird darum: 99,5 % aller Eingaben unter STILL_MS, keine über dem Dreifachen.
            erlaubt = max(2, int(gesendet * 0.005))
            pruefe(len(schlimm) <= erlaubt and (not schlimm or schlimm[0][0] <= 3 * grenze),
                   "%s: eigene Handler bei %g× gebremstem Prozessor – %d von %d über %d ms (erlaubt %d), längster %s ms (Grenze %d) %s"
                   % (name, BREMSE, len(schlimm), gesendet, grenze, erlaubt, max(lang)[0] if lang else "< 60", 3 * grenze, schlimm[:4] or ""))
        else:
            pruefe(not schlimm, "%s: kein Handler steht über %d ms bei %g× gebremstem Prozessor (längster: %s) %s"
                   % (name, grenze, BREMSE, max(lang)[0] if lang else "< 60", schlimm[:5] or ""))
        pruefe(leer and wieder and zu, "%s: keine Sackgasse (6× BACK schließt alles, ADMIN öffnet das Menü, BACK schließt es) %s" % (name, st if not leer else ""))
        pruefe(frei, "%s: nichts bleibt hängen (ALT, gehaltene Effekte, REC-Halten, Regler) %s" % (name, st if not frei else ""))
        f = json.loads(leds[-1]).get("farben", {}) if leds else {}
        gueltig = len(f) >= 20 and all(re.fullmatch(r"#[0-9a-f]{6}", str(v)) for v in f.values())
        pruefe(gueltig, "%s: LEDs stimmig – 20 Tasten, gültige Farben (%d gemeldet)" % (name, len(f)))
        blau = sorted({v for p in leds for v in json.loads(p).get("farben", {}).values() if re.fullmatch(r"#[0-9a-f]{6}", str(v)) and ist_blau(v)})
        pruefe(not blau, "%s: LEDs nie blau %s" % (name, blau[:6] or ""))
        ctx.close()
    br.close()
srv.shutdown()
shutil.rmtree(tmp, ignore_errors=True)
if fehler:
    print("FEHLER:", len(fehler))
    sys.exit(1)
print("Verschärfter Zufallstest: alles grün. Bilder:", BILDER)
