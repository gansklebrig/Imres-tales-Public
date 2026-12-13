#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Imres-Brücke für den Zynthian
=============================

Kleiner Webserver (nur Python-Standardbibliothek), der immer läuft – auch im normalen Zynthian-Modus:

* liefert die Seite (Klangwelten und Bühne) aus dem lokalen Ordner aus, ganz ohne Internet,
  und hängt an jede HTML-Seite das Zynthian-Steuerskript (/zyn/zyn.js) an,
* gibt Tasten-, Drehregler- und MIDI-Ereignisse per Server-Sent-Events an die Seite weiter (/zyn/ereignisse),
* nimmt die gewünschten LED-Farben der Seite entgegen (/zyn/leds) und gibt sie an imres-tasten.py weiter,
* schaltet zwischen Imres-Bühne und Zynthian um (/zyn/system),
* bietet eine Fernbedienung fürs Handy: http://zynthian.local:8790/zyn/fern
* hört alle MIDI-Eingänge mit (Clock → Tempo und Schläge, Start/Stop, Noten, Regler, Programmwechsel) –
  auch im Zynthian-Modus, damit ein MIDI-Befehl zur Imres-Bühne umschalten kann,
* ist MIDI-Master, wenn gewünscht: sendet Clock, Start und Stop im Takt der Bühne,
* nimmt auf Wunsch alles auf, was aus den Ausgängen kommt (jack_capture),
* merkt sich die Optionen (optionen.json), die Seite, Fernbedienung und Gerät teilen.

Aufruf: imres-bruecke.py [--port 8790] [--seite /pfad/zur/seite] [--zyn /pfad/zu/diesem/ordner]
"""
import argparse
import atexit
import json
import os
import queue
import re
import subprocess
import threading
import signal
import socket
import sys
import time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, unquote, parse_qs

HIER = os.path.dirname(os.path.abspath(__file__))

ap = argparse.ArgumentParser()
ap.add_argument("--port", type=int, default=int(os.environ.get("IMRES_PORT", "8790")))
ap.add_argument("--seite", default=os.environ.get("IMRES_SEITE", os.path.join(os.path.dirname(HIER), "seite")))
ap.add_argument("--zyn", default=HIER)
ap.add_argument("--test", action="store_true", help="ohne Systembefehle (zum Ausprobieren am Rechner)")
ap.add_argument("--optionen", default=os.environ.get("IMRES_OPTIONEN", ""))
ap.add_argument("--aufnahmen", default=os.environ.get("IMRES_AUFNAHMEN", "/zynthian/zynthian-my-data/capture"))
ap.add_argument("--kein-midi", action="store_true")
ARGS = ap.parse_args()

SEITE = os.path.abspath(ARGS.seite)
ZYN = os.path.abspath(ARGS.zyn)
MODUS_BEFEHL = os.path.join(ZYN, "imres-modus")
OPT_DATEI = ARGS.optionen or os.path.join(os.path.dirname(SEITE), "optionen.json")

# ---------- Optionen (gemeinsam für Gerät, Hintergrund und Fernbedienung) ----------
OPT_STANDARD = {
    "takt": "slave",          # aus | slave (folgt der MIDI-Clock) | master (sendet Clock)
    "kulisseImTakt": True,    # Einzelgeräusche der Kulisse auf den Schlag legen
    "versatzMs": 15,          # Ausgleich der Verzögerung (Slave) bzw. Vorlauf (Master)
    "tonartAn": False, "grund": 2, "skala": "kurd",   # Tonart der Handpan (2 = D)
    "mikro": False, "mikroSpannung": True, "mikroAusweichen": True, "mikroEmpf": 50,
    "kickDucken": False, "kickKanal": 10, "kickNote": 36, "duckTiefe": 40,
    "steuerKanal": 16,        # Kanal für Noten/Regler/Umschalten (0 = alle)
    "programmWechsel": True,  # Program Change wählt Stimmung bzw. Klangwelt
    "umschaltCC": True,       # CC 119 unter 64 → von der Bühne zurück zum Mischpult
    "noten": True, "regler": True,
    "midiThru": True,         # DIN-Eingang (und USB-Noten) → DIN-Ausgang, z. B. Handpan → Streichfett
    # 🎹 MIDI-Kanäle (seit 1.10 alle frei wählbar)
    "thruKanalEin": 0,        # MIDI-Thru: Kanal rein – 0 = alle, 1–16 = nur dieser wird weitergeleitet
    "thruKanalAus": 0,        # MIDI-Thru: Kanal raus – 0 = wie gekommen, 1–16 = beim Weiterleiten umschreiben
    "kanalFlaeche": 1, "kanalBass": 2, "kanalGlocken": 3, "kanalBordun": 4,   # Begleitung nach außen (MidiNoten)
}
# erlaubte Bereiche der Kanal-Einstellungen (Werte außerhalb werden nicht übernommen)
OPT_BEREICH = {"thruKanalEin": (0, 16), "thruKanalAus": (0, 16), "steuerKanal": (0, 16), "kickKanal": (1, 16),
               "kanalFlaeche": (1, 16), "kanalBass": (1, 16), "kanalGlocken": (1, 16), "kanalBordun": (1, 16)}
OPT_ERLAUBT = {
    "takt": ("aus", "slave", "master"),
    "skala": ("kurd", "celtic", "integral", "amara", "pygmy", "hijaz", "sabye", "mixo", "grundton"),
}
opt_lock = threading.Lock()


def _opt_wert(k, v):
    """→ (gültig, Wert): derselbe Maßstab beim Laden der Datei und beim Setzen (Typ, Bereich, erlaubte Wörter)"""
    if k not in OPT_STANDARD:
        return False, None
    std = OPT_STANDARD[k]
    if isinstance(std, bool):
        return True, bool(v)
    if isinstance(std, int):
        try:
            v = int(v)
        except (TypeError, ValueError, OverflowError):
            return False, None
        if k in OPT_BEREICH and not (OPT_BEREICH[k][0] <= v <= OPT_BEREICH[k][1]):
            return False, None
        return True, v
    if not isinstance(v, (str, int, float)):
        return False, None
    v = str(v)
    if k in OPT_ERLAUBT and v not in OPT_ERLAUBT[k]:
        return False, None
    return True, v


OPT_GELADEN = {"aus": "standard"}     # woher die Optionen kamen: datei | sicherung | standard


def opt_laden():
    """optionen.json lesen. Ist sie kaputt oder leer (Stromausfall beim Schreiben, volle Karte), gilt die Sicherung
    optionen.json.sicher (seit 1.26) – erst wenn auch die fehlt, der Standard. Jeder Wert wird geprüft: ein falscher
    Typ oder ein Wert außerhalb des Bereichs fällt einzeln auf den Standard zurück, statt später zu stören."""
    o = dict(OPT_STANDARD)
    for pfad, name in ((OPT_DATEI, "datei"), (OPT_DATEI + ".sicher", "sicherung")):
        try:
            with open(pfad, encoding="utf-8") as f:
                d = json.load(f)
        except Exception:
            continue
        if not isinstance(d, dict):
            continue
        for k, v in d.items():
            ok, w = _opt_wert(k, v)
            if ok:
                o[k] = w
        OPT_GELADEN["aus"] = name
        if name == "sicherung":
            print("optionen.json fehlt oder ist kaputt – Sicherung optionen.json.sicher übernommen", flush=True)
        break
    return o


def _atomar_schreiben(pfad, text):
    """erst vollständig in eine Nachbardatei (bis auf die Karte: fsync), dann tauschen – nie eine halbe Datei"""
    tmp = pfad + ".neu"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
        f.flush()
        try:
            os.fsync(f.fileno())
        except OSError:
            pass
    os.replace(tmp, pfad)


OPT = opt_laden()


# ---------- Gemeinsame Bibliothek zyngemeinsam (API 2) – mit Rückfall auf den bisherigen eigenen Weg ----------
# Die installierte Bibliothek (kommt mit ZynSimple, /usr/local/lib/zyngemeinsam) oder die Ersatzkopie neben diesem Skript
# (zyngemeinsam_ersatz/) – immer die neuere. Fehlt beides oder ist es zu alt: zg = None, alles läuft wie bis 1.10.
ERSATZ = os.path.join(HIER, "zyngemeinsam_ersatz")
if ARGS.test:
    # Testlauf am Rechner: die Bibliothek nie in echte Geräte-Dateien schreiben lassen
    _zg_test = os.path.join(os.path.dirname(os.path.abspath(OPT_DATEI)), "zg-test")
    for _k, _v in (("ZG_DATEN", _zg_test), ("ZS_JSON", os.path.join(_zg_test, "zynsimple.json")),
                   ("ZG_ALT_TEKK", os.path.join(_zg_test, "tekk.json")), ("ZG_ALT_BH", os.path.join(_zg_test, "bardhero.json")),
                   ("ZG_ALT_BB", OPT_DATEI), ("ZS_AUFTRITT", os.path.join(_zg_test, "auftritt-modus")),
                   ("ZG_MIDI_AKTIV", os.path.join(_zg_test, "aktiv.json")), ("ZG_UPDATESPERRE", os.path.join(_zg_test, "updatesperre")),
                   ("ZG_CHECK_LOG", os.path.join(_zg_test, "buehnen-check.log")), ("ZS_DT_MARKE", os.path.join(_zg_test, "dauertest")),
                   ("ZS_SPIELT", os.path.join(_zg_test, "spielt")), ("ZG_AUSSETZER_LOG", os.path.join(_zg_test, "aussetzer.log")),
                   ("ZG_PROBE", os.path.join(_zg_test, "probe")), ("ZG_PROBE_HALTER", os.path.join(_zg_test, "probe-geraet")),
                   ("ZG_MIDI_WEG", os.path.join(_zg_test, "midi-weg.json"))):
        os.environ.setdefault(_k, _v)
    os.makedirs(os.environ["ZG_DATEN"], exist_ok=True)


def _zg_laden(mindest_api):
    """→ das Paket zyngemeinsam (neuere Fassung: installiert oder Ersatzkopie) oder None (= Rückfall)."""
    if os.environ.get("IMRES_OHNE_ZG"):
        return None
    for p in (os.path.join(os.environ.get("ZG_ZIEL", "/usr/local/lib/zyngemeinsam"), "zyngemeinsam", "zg_laden.py"),
              os.path.join(ERSATZ, "zyngemeinsam", "zg_laden.py")):
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location("zg_laden", p)
            m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(m)
            return m.laden(mindest_api, ERSATZ)
        except Exception:
            continue
    return None


zg = _zg_laden(2)
zg_mw = zg_zu = zg_au = zg_bu = zg_midi = None
if zg is not None:
    try:
        from zyngemeinsam import midiweg as zg_mw, zustand as zg_zu, auftritt as zg_au, buehne as zg_bu, midi as zg_midi
    except Exception as e:  # pragma: no cover – kaputte Bibliothek: lieber der alte Weg
        print("zyngemeinsam unvollständig – bisheriger Weg:", e)
        zg = zg_mw = zg_zu = zg_au = zg_bu = zg_midi = None
# „Probe mitschreiben“ (zyngemeinsam.probe, ab API 2.12 – kommt mit ZynSimple 11.61; die Ersatzkopie ist älter): fehlt es,
# bleibt zg_pr None, und Barden Beats schreibt nichts mit (alles wie bis 1.26).
zg_pr = None
if zg is not None and getattr(zg, "HAT_PROBE", False):
    try:
        from zyngemeinsam import probe as zg_pr
        if not (getattr(zg_pr, "HAT_PROBE", False) and hasattr(zg_pr, "Mitschreiber") and isinstance(getattr(zg_pr, "_st", None), dict)):
            zg_pr = None
    except Exception as e:  # pragma: no cover
        print("zyngemeinsam.probe nicht nutzbar:", e)
        zg_pr = None
print("Gemeinsame Bibliothek:", ("zyngemeinsam %s (API %s) aus %s" % (zg.version(), zg.API_VERSION, os.path.dirname(os.path.dirname(zg.__file__))))
      if zg else "keine – bisheriger eigener Weg", flush=True)

# MIDI-Takt: Barden-Beats-Wörter ↔ MIDI-Weg
TAKT_VON_MW = {"extern": "slave", "app": "master", "aus": "aus"}
MW_ABGLEICH = {"nr": None}


def mw_abgleich(melden=True):
    """Thru und MIDI-Takt kommen mit der Bibliothek aus dem MIDI-Weg (midiweg.thru("din","din"), midiweg.takt()) –
    hier nur in den Speicher übernommen, damit der übrige Code (Seite, Fernbedienung, Begleitung) wie gewohnt OPT liest.
    → True, wenn sich etwas geändert hat."""
    if zg_mw is None:
        return False
    try:
        nr = zg_mw.stand_nr()
        if nr == MW_ABGLEICH["nr"] and nr:
            return False
        d = zg_mw.lesen()
        t, tk = zg_mw.thru("din", "din", d), zg_mw.takt(d)
        MW_ABGLEICH["nr"] = nr
    except Exception as e:
        print("MIDI-Weg nicht lesbar:", e, flush=True)
        return False
    neu = {"midiThru": bool(t["an"]), "thruKanalEin": int(t["kanal_rein"] or 0), "thruKanalAus": int(t["kanal_raus"] or 0),
           "takt": TAKT_VON_MW.get(tk["modus"], "slave")}
    with opt_lock:
        geaendert = any(OPT.get(k) != v for k, v in neu.items())
        OPT.update(neu)
    if geaendert:
        if takt is not None:
            takt.an = neu["takt"] == "master"
        if melden:
            senden({"typ": "optionen", "optionen": dict(OPT)})
    return geaendert


def opt_setzen(neu):
    if zg_mw is not None and isinstance(neu, dict):
        # Thru geht mit der Bibliothek in den MIDI-Weg (gilt dann in jedem Programm). Die Takt-Quelle wird NUR im
        # MIDI-Weg umgestellt (/zyn/midiweg) – über Optionen, Tasten oder das Handy nicht mehr.
        alt = {}
        if "midiThru" in neu:
            alt["din_thru"] = bool(neu["midiThru"])
        for k, ak in (("thruKanalEin", "thru_kanal_ein"), ("thruKanalAus", "thru_kanal_aus")):
            if k in neu:
                try:
                    v = int(neu[k])
                except (TypeError, ValueError):
                    continue
                if 0 <= v <= 16:
                    alt[ak] = v
        if alt:
            try:
                zg_mw.alt_setzen(**alt)
                mw_abgleich(melden=False)
            except Exception as e:
                print("MIDI-Weg nicht schreibbar – Optionen allein:", e, flush=True)
        neu = {k: v for k, v in neu.items() if k != "takt"}
    with opt_lock:
        vorher = dict(OPT)
        for k, v in (neu if isinstance(neu, dict) else {}).items():
            ok, w = _opt_wert(k, v)
            if ok:
                OPT[k] = w
        if OPT != vorher or not os.path.exists(OPT_DATEI):
            text = json.dumps(OPT, ensure_ascii=False, indent=1)
            for pfad in (OPT_DATEI, OPT_DATEI + ".sicher"):      # die Sicherung zuletzt: eine von beiden ist immer heil
                try:
                    _atomar_schreiben(pfad, text)
                except OSError as e:
                    print("Optionen nicht schreibbar (%s): %s" % (os.path.basename(pfad), e), flush=True)
        return dict(OPT)

# ---------- Ereignisse an alle verbundenen Seiten ----------
hoerer = set()
hoerer_lock = threading.Lock()
LEBT_S = 15         # so oft bekommt eine stille Verbindung ein Lebenszeichen


VORHANG_CSS = (
    "html.imres-vorhang,html.imres-vorhang body{background:#0b0908!important}"
    "html.imres-vorhang body>*:not(#imres-logo){visibility:hidden!important}"
    "#imres-logo{display:none}"
    "html.imres-logo-frueh .zyn-osd{opacity:0!important}"
    "html.imres-logo-frueh #imres-logo{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2vh;"
    "background:radial-gradient(circle at 50% 42%,#3a2410 0,#1a1008 28%,#0b0908 58%);color:#e8b04a;font-family:system-ui,sans-serif;transition:opacity .5s;cursor:pointer;visibility:visible!important;content-visibility:visible!important}"
    "#imres-logo img{height:58vh;max-width:80vw;object-fit:contain;filter:drop-shadow(0 0 3vh #e8b04a55);animation:imresGans .8s cubic-bezier(.2,.8,.2,1) both}"
    "#imres-logo b{font-size:7vh;letter-spacing:.06em;font-weight:700;animation:imresText .7s .35s both}"
    "#imres-logo small{font-size:2.6vh;color:#f3e9d8;opacity:.8;animation:imresText .7s .7s both}"
    "#imres-logo i{position:absolute;left:50%;top:38%;width:40vh;height:40vh;margin:-20vh 0 0 -20vh;border:2px solid #e8b04a;border-radius:50%;opacity:0;animation:imresRing 2.4s linear infinite}"
    "#imres-logo i:nth-of-type(2){animation-delay:.8s}#imres-logo i:nth-of-type(3){animation-delay:1.6s}"
    "@keyframes imresGans{from{opacity:0;transform:translateY(4vh) scale(.96)}to{opacity:1;transform:none}}"
    "@keyframes imresText{from{opacity:0;transform:translateY(1vh)}to{opacity:1;transform:none}}"
    "@keyframes imresRing{0%{transform:scale(.6);opacity:.5}100%{transform:scale(2.2);opacity:0}}")
VORHANG_JS = (
    "(function(){try{var q=new URLSearchParams(location.search);"
    "if(!q.has('zyn'))return;"
    "var h=document.documentElement;h.classList.add('imres-vorhang');"
    "if(sessionStorage.getItem('imres-logo')!=='1')h.classList.add('imres-logo-frueh');"
    "setTimeout(function(){h.classList.remove('imres-vorhang')},20000)}catch(e){}})();")


def vorhang_html(pfad):
    """Kopf-Teil (Stil + Vorhang) und Logo-Markup für die Seiten der Bühne"""
    try:
        with open(os.path.join(ZYN, "VERSION"), encoding="utf-8") as f:
            ver = f.read().strip()
    except OSError:
        ver = "?"
    name = "Barden Beats · Klangwelten" if pfad.endswith("ambient.html") else "Barden Beats"
    kopf = ("<style>" + VORHANG_CSS + "</style><script>" + VORHANG_JS + "</script>").encode("utf-8")
    logo = ('<div id="imres-logo"><i></i><i></i><i></i><img src="/zyn/gans.png" alt=""><b>' + name +
            "</b><small>Version " + ver + "  ·  TheAlmightyGoose</small></div>").encode("utf-8")
    return kopf, logo


def senden(ereignis):
    daten = json.dumps(ereignis, ensure_ascii=False)
    with hoerer_lock:
        for q in list(hoerer):
            try:
                q.put_nowait(daten)
            except queue.Full:
                # die Seite kam nicht hinterher (stand über Sekunden): hier fehlt jetzt womöglich ein Loslassen. Sobald die
                # Warteschlange leer ist, bekommt die Seite „verloren“ und lässt alles Gehaltene los (seit 1.26).
                q.verloren = True


def anfrage_fehler(pfad, e):
    """eine Anfrage ist an einem Fehler gescheitert: kurz ins Protokoll (höchstens alle 30 s je Pfad), die Brücke läuft weiter"""
    jetzt = time.monotonic()
    k = str(pfad).split("?")[0][:60]
    if jetzt - _anfrage_fehler.get(k, -1e9) < 30:
        return
    if len(_anfrage_fehler) > 200:
        _anfrage_fehler.clear()
    _anfrage_fehler[k] = jetzt
    text = "Brücke %s: %s: %s" % (k, type(e).__name__, str(e)[:80])
    print(text, flush=True)
    try:
        haenger_merken("fehler", info=text)
    except Exception:
        pass


_anfrage_fehler = {}


# ---------- MIDI ----------
sys.path.insert(0, HIER)
try:
    import imres_midi
except Exception as e:  # pragma: no cover
    print("MIDI-Modul fehlt:", e)
    imres_midi = None
takt = None
din = None        # DIN-Buchse direkt (imres_midi.DinBuchse)
umschalt_zuletzt = {"wert": None, "zeit": 0.0}


def midi_ereignis(e):
    senden(e)
    # MIDI-Befehl zum Umschalten. MIDI hört die Brücke nur mit, solange die Bühne läuft (buehne_laeuft) –
    # darum führt er nur von der Bühne weg; hin geht es über die Menüs, „⇄ Apps“ oder das Handy.
    if e.get("art") == "cc" and e.get("cc") == 119 and OPT.get("umschaltCC"):
        k = OPT.get("steuerKanal", 16)
        if k and e.get("kanal") != k:
            return
        w = e.get("wert", 0)
        ziel = "zynthian" if w < 64 else "imres"
        jetzt = time.monotonic()
        if ziel != umschalt_zuletzt["wert"] or jetzt - umschalt_zuletzt["zeit"] > 10:
            umschalt_zuletzt.update(wert=ziel, zeit=jetzt)
            if ziel != modus_jetzt():
                system_befehl(ziel)


UPDATE_LOG = os.path.normpath(os.path.join(ZYN, "..", "..", "update.log"))


def diagnose():
    """kurze Prüfung für das Pult: Touch, Dienste, Ton – ohne Testtöne"""
    if ARGS.test:
        return {"ok": True, "text": "(Testmodus)"}
    teile = []
    def lauf(titel, befehl, n=8):
        c, t = _lauf(["bash", "-c", befehl], 10)
        zeilen = [z for z in t.splitlines() if z.strip()][-n:]
        teile.append("== " + titel + "\n" + ("\n".join(zeilen) or "–"))
    lauf("Touch", "export DISPLAY=:0; xinput list --name-only 2>&1 | grep -i -E 'touch|ft5|goodix|ili|edt'; for g in $(xinput list --id-only 2>/dev/null); do xinput list-props $g 2>/dev/null | grep -q 'Coordinate Transformation' && echo \"$(xinput list --name-only $g 2>/dev/null): $(xinput list-props $g | grep 'Coordinate Transformation' | cut -d: -f2)\"; done; xrandr 2>/dev/null | grep ' connected'", 6)
    lauf("Dienste", "for d in jack2 zynthian imres-buehne imres-bruecke; do echo \"$d: $(systemctl is-active $d)\"; done")
    lauf("Ton", "jack_lsp 2>&1 | grep -E 'system:(capture|playback)' | tr '\\n' ' '; echo; amixer scontents 2>/dev/null | grep -E \"Simple mixer|Capture.*\\[|Playback.*\\[\" | head -12", 14)
    lauf("WLAN", "nmcli radio wifi 2>&1 | sed 's/^/Funk: /'; nmcli -t -f DEVICE,STATE,CONNECTION dev 2>&1 | grep -i wl; tail -5 '%s' 2>/dev/null" % WLAN_LOG, 10)
    teile[-1] += "\ngemerkt: " + (", ".join(_wlan_lesen().keys()) or "–")
    lauf("Zuhören", "tail -6 '%s' 2>/dev/null" % os.path.join(SPRACHE_ORDNER, "hoeren.log"), 6)
    lauf("Update", "tail -4 %s 2>/dev/null; ls -d %s/seite.alt-* 2>/dev/null | wc -l | sed 's/^/alte Versionen: /'" % (UPDATE_LOG, os.path.dirname(UPDATE_LOG)))
    return {"ok": True, "text": "\n\n".join(teile)}


def update_stand():
    """Fortschritt des Updates für den Balken im Pult: Schritt, Prozent (beim Herunterladen genau), letzte Meldung"""
    try:
        with open(UPDATE_LOG, encoding="utf-8", errors="replace") as f:
            text = f.read()
        st = os.stat(UPDATE_LOG)
    except OSError:
        return {"ok": False, "zeilen": []}
    zeilen = [z.strip() for z in re.split(r"[\r\n]+", text) if z.strip()]
    schritt, von, titel, nach = 0, 6, "", []
    for i, z in enumerate(zeilen):
        m = re.match(r"SCHRITT (\d+)/(\d+) (.*)", z)
        if m:
            schritt, von, titel, nach = int(m.group(1)), int(m.group(2)), m.group(3), zeilen[i + 1:]
    teil = 0.0
    geladen, tempo, objekte = "", "", ""
    for z in nach[::-1] if schritt == 1 else []:
        # git: „Receiving objects:  45% (1234/2700), 12.30 MiB | 1.20 MiB/s“
        m = re.search(r"(?:Receiving objects|Empfange Objekte):\s+\d+%\s+\((\d+/\d+)\)(?:,\s*([\d.,]+\s*[KMG]i?B))?(?:\s*\|\s*([\d.,]+\s*[KMG]i?B/s))?", z)
        if m:
            objekte = m.group(1)
            geladen = (m.group(2) or "").replace("iB", "B")
            tempo = (m.group(3) or "").replace("iB", "B")
            break
    if schritt == 1:
        for z in nach:
            m = re.search(r"(Receiving objects|Empfange Objekte|Resolving deltas|Löse Unterschiede auf):\s+(\d+)%", z)
            if m:
                p = int(m.group(2)) / 100
                teil = p * .7 if m.group(1).startswith(("Receiving", "Empfange")) else .7 + p * .3
    # Herunterladen dauert am längsten – die Schritte sind darum unterschiedlich breit
    breite = [.55, .05, .15, .05, .05, .15] if von == 6 else [1 / max(1, von)] * von
    prozent = round((sum(breite[:max(0, schritt - 1)]) + breite[min(len(breite), max(1, schritt)) - 1] * min(1, teil)) * 100) if schritt else 0
    meldungen = [z for z in zeilen if not z.startswith("SCHRITT") and not re.search(r"objects|Objekte|deltas|Unterschiede|remote:|From |->|branch", z) and not z.startswith("Start:")]
    ende = ""
    for z in meldungen[::-1]:
        if re.search(r"neuesten Stand|Kein Update|Auftritts-Modus ist an|Zu wenig|unvollständig|nicht entpackt|läuft schon|läuft gerade|nicht gefunden|Keine ältere|wiederhergestellt", z):
            ende = z
            break
    return {"ok": True, "zeilen": zeilen[-8:], "alter": round(time.time() - st.st_mtime), "schritt": schritt, "von": von, "titel": titel,
            "geladen": geladen, "tempo": tempo, "objekte": objekte,
            "prozent": 100 if ende and "neuesten" in ende else prozent, "ende": ende, "meldung": meldungen[-1] if meldungen else ""}


def system_befehl(aktion):
    if ARGS.test:
        print("(Test) Systembefehl:", aktion)
        return
    # losgelöst starten: der Befehl beendet unter Umständen gerade den Dienst, der ihn ausgelöst hat
    if aktion in ("aktualisieren", "zurueck"):
        # Ausgabe in eine Datei – das Pult zeigt sie an („schon aktuell“, „kein Internet“ …)
        try:
            with open(UPDATE_LOG, "w", encoding="utf-8") as f:
                f.write("Start: %s\n" % time.strftime("%H:%M:%S"))
            log = open(UPDATE_LOG, "a", encoding="utf-8")
        except OSError:
            log = subprocess.DEVNULL
        subprocess.Popen(["setsid", MODUS_BEFEHL, aktion], stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
        return
    subprocess.Popen(["setsid", MODUS_BEFEHL, aktion], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


# ---------- Aufnahme (alles, was aus den Ausgängen kommt) ----------
aufnahme = {"proc": None, "datei": None, "seit": 0, "spuren": False, "ordner": None}
# Einzelspuren: die Bühne schickt Band, Kulisse und Eingänge als rohes PCM (16 bit) – hier wird je Spur eine WAV-Datei daraus
spur_dateien = {}
spur_lock = threading.Lock()


def _wav_kopf(f, sr, ch, datenlaenge):
    import struct
    f.seek(0)
    f.write(b"RIFF" + struct.pack("<I", 36 + datenlaenge) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, ch, sr, sr * ch * 2, ch * 2, 16) + b"data" + struct.pack("<I", datenlaenge))


def spur_schreiben(name, sr, ch, daten):
    if not aufnahme.get("spuren") or not aufnahme.get("ordner") or not (aufnahme_laeuft() or aufnahme.get("seit")):
        return False
    name = "".join(c for c in str(name) if c.isalnum() or c in "-_")[:24] or "Spur"
    sr = max(8000, min(192000, int(sr)))
    with spur_lock:
        try:
            sd = spur_dateien.get(name)
            if not sd:
                if len(spur_dateien) >= 12:          # die Bühne hat vier Spuren – mehr ist ein Irrtum
                    return False
                pfad = os.path.join(aufnahme["ordner"], name + ".wav")
                f = open(pfad, "w+b")
                _wav_kopf(f, sr, ch, 0)
                sd = spur_dateien[name] = {"f": f, "sr": sr, "ch": ch, "n": 0, "pfad": pfad}
            sd["f"].seek(0, 2)
            sd["f"].write(daten)
            sd["n"] += len(daten)
        except (OSError, ValueError) as e:           # Stick gezogen, Karte voll: die Gesamt-Aufnahme läuft weiter
            if not aufnahme.get("spur_fehler"):
                aufnahme["spur_fehler"] = True
                print("Einzelspur nicht schreibbar:", e, flush=True)
            return False
    return True


def spuren_schliessen():
    with spur_lock:
        for sd in spur_dateien.values():
            try:
                _wav_kopf(sd["f"], sd["sr"], sd["ch"], sd["n"])
                sd["f"].close()
            except Exception:
                pass
        n = len(spur_dateien)
        spur_dateien.clear()
    return n


spieler_zuletzt = {}


# ---------- Auftritts-Check: alles, was das Pult selbst nicht sehen kann ----------
def check_stand():
    erg = {"ok": True, "last": last_messen(), "test": ARGS.test}
    # Unterspannung / Drosselung (Pi): vcgencmd get_throttled → throttled=0x0 ist gut
    erg["drossel"] = None
    if not ARGS.test:
        c, t = _lauf(["vcgencmd", "get_throttled"], 4)
        m = re.search(r"0x([0-9a-fA-F]+)", t or "")
        if m:
            w = int(m.group(1), 16)
            erg["drossel"] = {"jetzt_unterspannung": bool(w & 0x1), "jetzt_gedrosselt": bool(w & 0x6), "war_unterspannung": bool(w & 0x10000), "war_gedrosselt": bool(w & 0x60000)}
    # Aussetzer der letzten 10 Minuten (aus dem Hänger-Rekorder)
    jetzt = time.time()
    with haenger_sperre:
        liste = list(haenger)
    erg["xruns"] = sum(1 for h in liste if h.get("art") == "xrun" and jetzt - h.get("t", 0) < 600)
    erg["haenger"] = sum(1 for h in liste if h.get("art") not in ("xrun", "info") and jetzt - h.get("t", 0) < 600)
    # JACK
    if ARGS.test:
        erg["jack"] = True
    else:
        c, t = _lauf(["jack_lsp"], 4)
        erg["jack"] = c == 0 and "system:playback" in (t or "")
    # WLAN
    erg["wlan"] = None
    if not ARGS.test:
        c, t = _lauf(["nmcli", "-t", "-f", "ACTIVE,SSID,SIGNAL", "dev", "wifi"], 6)
        for z in (t or "").splitlines():
            teile = z.split(":")
            if len(teile) >= 3 and teile[0] in ("yes", "ja"):
                erg["wlan"] = {"ssid": ":".join(teile[1:-1]), "signal": int(teile[-1]) if teile[-1].isdigit() else None}
                break
        if erg["wlan"] is None:
            erg["wlan"] = {"ssid": "", "signal": None}
    else:
        erg["wlan"] = {"ssid": "Testnetz", "signal": 72}
    erg["ip"] = eigene_ip()
    # Platz für die Aufnahme
    ordner, ziel = aufnahme_ziel()
    try:
        import shutil
        frei = shutil.disk_usage(ordner if os.path.isdir(ordner) else os.path.dirname(ordner) or "/").free
    except Exception:
        frei = None
    erg["aufnahme"] = {"ziel": ziel, "frei_gb": round(frei / 1e9, 1) if frei is not None else None, "stick": bool(usb_sticks())}
    # MIDI-Eingänge
    try:
        import imres_midi
        erg["midi_ports"] = imres_midi.ports("i")
    except Exception:
        erg["midi_ports"] = []
    erg["master"] = bool(takt and takt.seq)
    erg["sperre"] = erg["auftritt"] = auftritt_an()
    return erg


# Die frühere „Bühnen-Sperre“ (MENU 3 s) ist seit 1.11 der Auftritts-Modus (auftritt_an) – ein Begriff für alle Apps.


# ---------- MIDI-Weg, Bühnen-Check und „Was spielt gerade“-Leiste (zyngemeinsam API 2, Vorlage: Zentrale) ----------
APP_NAME = "Barden Beats"
SEITEN_WERTE = {}                 # was nur die Seite weiß: pegel / eingang (0…1), für den Bühnen-Check
MELDEN_FELDER = ("spielt", "tempo", "tonart", "pegel", "ton", "meldung", "eingang")
_check = {"c": None}


def _db(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    import math
    return 20 * math.log10(v) if v > 1e-6 else -90.0


def _seiten_wert(k, alter=3.0):
    w = SEITEN_WERTE.get(k)
    return w[0] if w and time.monotonic() - w[1] < alter else None


def _check_senden(ziel, b):
    """Testnote des Bühnen-Checks: nur an den DIN-Ausgang und nur, wenn die Buchse offen ist (nie ins Leere)."""
    if ziel != "din" or din is None or not din.offen():
        return None
    return bool(din.schreiben(bytes(b)))


def check_obj():
    if zg_bu is None or not hasattr(zg_bu, "BuehnenCheck"):
        return None
    if _check["c"] is None:
        _check["c"] = zg_bu.BuehnenCheck(APP_NAME, senden=_check_senden,
                                         ton_pegel=lambda: _db(_seiten_wert("pegel")),
                                         eingang_pegel=lambda: _db(_seiten_wert("eingang")),
                                         protokoll=lambda t: print("Bühnen-Check:", t, flush=True))
    return _check["c"]


def check_buehne():
    c = check_obj()
    if c is None:
        return None
    return {"punkte": c.punkte(), "urteil": c.urteil(), "laeuft": bool(c.laeuft), "zeit": c.zeit, "wartet": c.wartet_auf_antwort()}


def check_befehl(d):
    """POST /zyn/check {was: start | antwort, klingt}"""
    c = check_obj()
    if c is None:
        return {"ok": False, "fehler": "Bühnen-Check braucht die gemeinsame Bibliothek (ZynSimple 10.88)"}
    was = str(d.get("was", ""))
    if was in ("start", "check", "nochmal"):
        return {"ok": True, "text": "Bühnen-Check läuft" if c.starten() else "Bühnen-Check läuft schon", "check": check_buehne()}
    if was == "antwort":
        ok = c.antwort(bool(d.get("klingt")))
        return {"ok": ok, "text": "danke" if ok else "keine Testnote wartet auf Antwort", "check": check_buehne()}
    return {"ok": False, "fehler": "unbekannter Befehl"}


def midiweg_stand():
    """GET /zyn/midiweg – dieselben Daten wie in der Zentrale (Bild + Menüzeilen + Takt)."""
    if zg_mw is None:
        return {"da": False, "grund": "gemeinsame Bibliothek (API 2) fehlt – ZynSimple aktualisieren",
                "takt": OPT.get("takt"), "thru": [bool(OPT.get("midiThru", True)), OPT.get("thruKanalEin", 0), OPT.get("thruKanalAus", 0)]}
    try:
        zg_mw.aktivitaet_schreiben("barden")
    except Exception:
        pass
    return {"da": True, "bild": zg_mw.bild_daten(APP_NAME), "zeilen": zg_mw.zeilen(), "takt": zg_mw.takt()}


def midiweg_befehl(d):
    """POST /zyn/midiweg {was: weiter, schluessel, zurueck} – eine Einstellung umstellen (antippen/SEL = +1, Regler ±1)."""
    if zg_mw is None:
        return {"ok": False, "fehler": "gemeinsame Bibliothek (API 2) fehlt"}
    if str(d.get("was", "weiter")) != "weiter":
        return {"ok": False, "fehler": "unbekannter Befehl"}
    schl = str(d.get("schluessel", ""))[:40]
    b = zg_mw.bild_daten(APP_NAME)
    erlaubt = {z["schluessel"] for z in zg_mw.zeilen() if z["schluessel"]} | {e["schluessel"] for e in b["links"] + b["rechts"] + b["linien"]} | {"takt"}
    if schl not in erlaubt:
        return {"ok": False, "fehler": "unbekannte Einstellung"}
    vorher = zg_mw.thru("din", "din")
    try:
        wert = zg_mw.weiter(schl, -1 if d.get("zurueck") else 1)
    except Exception as e:
        return {"ok": False, "fehler": "ging nicht: %s" % e}
    mw_abgleich()
    if din is not None and zg_mw.thru("din", "din") != vorher:
        threading.Thread(target=din.alle_noten_aus, daemon=True).start()   # nichts bleibt am Streichfett hängen
    return {"ok": True, "text": wert, "stand": midiweg_stand()}


def zustand_felder():
    """GET /zyn/zustand – die Felder der „Was spielt gerade“-Leiste (52 px). Ohne Bibliothek: dieselben Felder aus dem
    eigenen Stand (einfacher)."""
    if zg_zu is not None:
        try:
            return {"da": True, "hoehe": zg_zu.HOEHE, "felder": zg_zu.zustand(APP_NAME)}
        except Exception as e:
            print("Leiste:", e, flush=True)
    f = lambda feld, text, farbe, wichtig=1, unter="", wert=None: {"feld": feld, "text": text, "unter": unter, "farbe": farbe, "wichtig": wichtig, "wert": wert}
    sp, tp = _seiten_wert("spielt", 10), _seiten_wert("tempo", 10)
    erg = [f("start", "▶" if sp else "■", "gruen" if sp else "matt", wert=bool(sp)),
           f("tempo", "%.0f" % tp if isinstance(tp, (int, float)) and tp else "–", "gold", wert=tp)]
    tk = OPT.get("takt")
    clock_vor = din.stand().get("clock_vor") if din is not None else None
    kommt = (clock_vor is not None and clock_vor < 2) or (time.monotonic() - MIDI_CLOCK["zeit"] < 2)
    if tk == "master":
        erg.append(f("takt", "App führt", "gold", unter="schickt Takt"))
    elif tk == "aus":
        erg.append(f("takt", "Takt aus", "matt"))
    else:
        erg.append(f("takt", "Takt" if kommt else "Takt?", "gruen" if kommt else "rot", 1 if kommt else 3, "Takt kommt" if kommt else "kein Takt!"))
    st = din.stand() if din is not None else {}
    qf = "gruen" if st.get("vor") is not None and st["vor"] < 10 else "aus"
    zf = ("gruen" if st.get("thru_vor") is not None and st["thru_vor"] < 10 else "aus") if OPT.get("midiThru", True) else "aus"
    erg.append(f("midi", "Handpan → Streichfett", "text", wert={"quelle": ["Handpan", qf], "ziel": ["Streichfett", zf]}))
    ta = _seiten_wert("tonart", 30)
    if ta:
        erg.append(f("tonart", str(ta), "text", wert=ta))
    ton = _seiten_wert("ton", 10)
    erg.append(f("ton", "KEIN TON", "rot", 3, wert=0.0) if ton is False else f("ton", "Ton", "gruen", wert=_seiten_wert("pegel")))
    ls = last_messen()
    c, w = ls.get("cpu"), ls.get("temp")
    wi = 3 if (c or 0) >= 85 or (w or 0) >= 80 else 2 if (c or 0) >= 70 or (w or 0) >= 70 else 1
    erg.append(f("last", "%s %%" % c if c is not None else "– %", {1: "text", 2: "gelb", 3: "rot"}[wi], wi, "%d °C" % round(w) if w is not None else "", [c, w]))
    au = auftritt_an()
    erg.append(f("schloss", "🔒" if au else "🔓", "violett" if au else "matt", unter="Auftritts-Modus" if au else "", wert=au))
    m = _seiten_wert("meldung", 4)
    if m:
        erg.append(f("meldung", str(m), "gold", wert=m))
    return {"da": False, "hoehe": 52, "felder": erg}


def melden(d):
    """POST /zyn/melden {feld, wert, dauer} oder {werte: {feld: wert}} – was nur die Seite weiß (spielt, Tempo, Tonart …)."""
    werte = d.get("werte") if isinstance(d.get("werte"), dict) else {d.get("feld"): d.get("wert")}
    dauer = d.get("dauer")
    n = 0
    for k, v in werte.items():
        if k not in MELDEN_FELDER:
            continue
        if isinstance(v, str):
            v = v[:60]
        elif v is not None and not isinstance(v, (bool, int, float)):
            continue
        SEITEN_WERTE[k] = (v, time.monotonic())
        if zg_zu is not None and k != "eingang":
            try:
                if v is None:
                    zg_zu.vergessen(k)
                else:
                    zg_zu.melden(k, v, dauer=float(dauer) if isinstance(dauer, (int, float)) and 0 < dauer < 60 else (3 if k == "meldung" else None))
            except Exception:
                pass
        n += 1
    if zg_au is not None and _seiten_wert("spielt", 10):
        try:
            zg_au.spielt_melden()        # Analyse/Stems der anderen Programme ruhen, solange gespielt wird
        except Exception:
            pass
    return {"ok": n > 0, "n": n}


MIDI_CLOCK = {"zeit": 0.0}


# ---------- Abend-Ablauf der Spielleitung (Handy) ----------
ABLAUF_DATEI = os.path.join(os.path.dirname(SEITE), "ablauf.json")
ablauf_sperre = threading.Lock()
KATALOG = {"stimmungen": [], "orte": [], "zeit": 0}


def ablauf_lesen():
    try:
        with open(ABLAUF_DATEI, encoding="utf-8") as f:
            d = json.load(f)
        if isinstance(d, dict):
            # von Hand bearbeitet oder beschädigt: jedes Feld einzeln prüfen (seit 1.26), sonst scheitert jede Anfrage daran
            szenen = [x for x in (d.get("szenen") if isinstance(d.get("szenen"), list) else []) if isinstance(x, dict)][:80]
            jetzt = d.get("jetzt")
            jetzt = jetzt if isinstance(jetzt, int) and not isinstance(jetzt, bool) else -1
            return {"an": bool(d.get("an", False)), "szenen": szenen, "jetzt": max(-1, min(len(szenen) - 1, jetzt))}
    except (OSError, ValueError):
        pass
    return {"an": False, "szenen": [], "jetzt": -1}


def ablauf_schreiben(d):
    try:
        _atomar_schreiben(ABLAUF_DATEI, json.dumps(d, ensure_ascii=False))
    except OSError as e:        # volle Karte: der Ablauf gilt weiter im Speicher der Seite, die Brücke antwortet trotzdem
        print("Abend-Ablauf nicht schreibbar:", e, flush=True)


def ablauf_szene_saeubern(x):
    if not isinstance(x, dict):
        return None
    kurz = lambda v, n: re.sub(r"[\x00-\x1f<>]", "", str(v or ""))[:n]
    return {"name": kurz(x.get("name"), 60) or "Szene", "st": kurz(x.get("st"), 40), "kul": kurz(x.get("kul"), 40), "notiz": kurz(x.get("notiz"), 200)}


def _tasten():
    """tastenbelegung.py neben der Brücke (gemeinsame Datei mit ZynSimple)."""
    if ZYN not in sys.path:
        sys.path.insert(0, ZYN)
    import tastenbelegung
    return tastenbelegung


def eigene_ip():
    """Adresse im WLAN/LAN – fürs Handy (zynthian.local klappt auf Android oft nicht)"""
    import socket
    try:
        s0 = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s0.connect(("10.255.255.255", 1))
        ip = s0.getsockname()[0]
        s0.close()
        return ip
    except OSError:
        return ""


def usb_sticks():
    """eingesteckte USB-Sticks (beschreibbar gemountet)"""
    erg = []
    try:
        with open("/proc/mounts", encoding="utf-8") as f:
            for z in f:
                t = z.split()
                if len(t) >= 4 and t[0].startswith("/dev/sd") and (t[1].startswith("/media/") or t[1].startswith("/mnt/")) and "rw" in t[3].split(","):
                    erg.append(t[1].replace("\\040", " "))
    except OSError:
        pass
    return erg


def aufnahme_ziel():
    sticks = usb_sticks()
    if sticks:
        return os.path.join(sticks[0], "BardenBeats"), "USB-Stick"
    return ARGS.aufnahmen, "Zynthian"


def aufnahme_stand():
    return {"an": aufnahme_laeuft(), "seit": aufnahme.get("seit") or 0, "dauer": round(time.time() - aufnahme["seit"]) if aufnahme_laeuft() and aufnahme.get("seit") else 0,
            "datei": os.path.basename(aufnahme.get("datei") or ""), "ziel": aufnahme.get("ziel") or aufnahme_ziel()[1], "stick": bool(usb_sticks())}


AUFNAHME_MIN_MB = int(os.environ.get("IMRES_AUFNAHME_MIN_MB", "300"))     # so viel muss zum Starten frei sein
AUFNAHME_STOPP_MB = int(os.environ.get("IMRES_AUFNAHME_STOPP_MB", "120"))  # darunter wird sauber beendet
aufnahme_sperre = threading.RLock()


def frei_mb(ordner):
    """freier Platz in MB dort, wo der Ordner liegt (None = nicht messbar)"""
    p = ordner
    while p and not os.path.exists(p):
        p = os.path.dirname(p)
    try:
        st = os.statvfs(p or "/")
        return st.f_bavail * st.f_frsize / 1e6
    except (OSError, AttributeError):
        return None


def aufnahme_schalten(an, einzelspuren=False):
    """Zwei Anfragen zugleich (Taste am Gerät + Handy) starten nie zwei Aufnahmen: eine nach der anderen (seit 1.26)."""
    with aufnahme_sperre:
        return _aufnahme_schalten(an, einzelspuren)


def aufnahme_wache_schritt():
    """Alle paar Sekunden, solange aufgenommen wird (seit 1.26): Ist jack_capture von selbst zu Ende gegangen (JACK neu
    gestartet, Stick gezogen, Karte voll) oder wird der Platz knapp, die Aufnahme sauber abschließen und es der Seite
    sagen – vorher blinkte REC weiter, obwohl nichts mehr aufgenommen wurde, bzw. lief die Karte restlos voll."""
    with aufnahme_sperre:
        p = aufnahme["proc"]
        if p is None or not aufnahme.get("seit"):
            return None
        grund = None
        if p.poll() is not None:
            grund = "Aufnahme ist abgebrochen (Ton-Server neu gestartet oder Speicher weg) – bis dahin gespeichert"
        else:
            frei = frei_mb(os.path.dirname(aufnahme.get("datei") or "") or "/")
            if frei is not None and frei < AUFNAHME_STOPP_MB:
                grund = "Speicher fast voll (%d MB frei) – Aufnahme beendet und gespeichert" % frei
        if not grund:
            return None
        erg = _aufnahme_schalten(False)
    haenger_merken("info", info=grund)
    print(grund, flush=True)
    senden({"typ": "aufnahme", "an": False, "datei": os.path.basename(erg.get("datei") or ""), "ziel": erg.get("ziel", ""), "spuren": False, "fehler": grund})
    return grund


def _aufnahme_wache():
    while True:
        time.sleep(4)
        try:
            aufnahme_wache_schritt()
        except Exception as e:
            print("Aufnahme-Wache:", e, flush=True)


def _aufnahme_schalten(an, einzelspuren=False):
    p = aufnahme["proc"]
    if not an:
        if p and p.poll() is None:
            try:
                p.send_signal(signal.SIGINT)
                p.wait(timeout=5)
            except Exception:
                p.kill()
        dauer = round(time.time() - aufnahme["seit"]) if aufnahme.get("seit") else 0
        time.sleep(0.6)  # die letzten Spur-Pakete der Bühne abwarten
        spuren = spuren_schliessen()
        aufnahme.update(proc=None, seit=0, spuren=False, spur_fehler=False)
        try:
            os.sync()   # damit der Stick gleich herausgezogen werden kann
        except Exception:
            pass
        return {"an": False, "datei": aufnahme["datei"], "ziel": aufnahme.get("ziel", ""), "dauer": dauer, "spuren": spuren, "ordner": aufnahme.get("ordner") if spuren else None}
    if p and p.poll() is None:
        return {"an": True, "datei": aufnahme["datei"]}
    ordner, ziel = aufnahme_ziel()
    try:
        os.makedirs(ordner, exist_ok=True)
    except OSError:
        ordner, ziel = ARGS.aufnahmen, "Zynthian"
        try:
            os.makedirs(ordner, exist_ok=True)
        except OSError as e:
            return {"an": False, "fehler": "Aufnahme-Ordner nicht anlegbar: " + str(e)[:80]}
    # volle Karte / voller Stick: gar nicht erst anfangen (eine Stunde Gesamt-Aufnahme braucht etwa 1 GB)
    frei = frei_mb(ordner)
    if frei is not None and frei < AUFNAHME_MIN_MB:
        return {"an": False, "ziel": ziel, "fehler": "Zu wenig Speicher für eine Aufnahme (%s: %d MB frei, nötig %d MB)" % (ziel, frei, AUFNAHME_MIN_MB)}
    stempel = time.strftime("BardenBeats_%Y-%m-%d_%H-%M-%S")
    if einzelspuren:
        # eigener Ordner: Gesamt.wav (alles, auch Zynthian-Synths) + je Spur eine Datei
        ordner = os.path.join(ordner, stempel)
        try:
            os.makedirs(ordner, exist_ok=True)
        except OSError as e:
            return {"an": False, "fehler": "Aufnahme-Ordner nicht anlegbar: " + str(e)[:80]}
        datei = os.path.join(ordner, "Gesamt.wav")
    else:
        datei = os.path.join(ordner, stempel + ".wav")
    aufnahme.update(spuren=bool(einzelspuren), ordner=ordner if einzelspuren else None)
    aufnahme["ziel"] = ziel
    if ARGS.test:
        aufnahme.update(proc=None, datei=datei, seit=time.time())
        return {"an": True, "datei": datei, "test": True, "spuren": bool(einzelspuren)}
    befehle = [["jack_capture", "--no-stdin", "-f", "wav", "-b", "24", "-c", "2", "-p", "system:playback_1", "-p", "system:playback_2", datei],
               ["jack_capture", "-c", "2", "-p", "system:playback_1", "-p", "system:playback_2", datei]]
    for b in befehle:
        try:
            proc = subprocess.Popen(b, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            time.sleep(0.4)
            if proc.poll() is None:
                aufnahme.update(proc=proc, datei=datei, seit=time.time())
                return {"an": True, "datei": datei, "spuren": bool(einzelspuren)}
        except FileNotFoundError:
            break
    return {"an": False, "fehler": "jack_capture fehlt oder JACK läuft nicht"}


def aufnahme_laeuft():
    p = aufnahme["proc"]
    return bool((p and p.poll() is None) or (ARGS.test and aufnahme["seit"]))


# ---------- LED-Zustand (die Seite schreibt, imres-tasten.py liest) ----------
leds = {"nr": 0, "farben": {}}
leds_lock = threading.Condition()

# ---------- Zustand für die Fernbedienung ----------
zustand = {"seite": None, "modus": None, "text": "", "zeit": 0, "fern": None}

# ---------- Wiederanlauf nach einem Browser-Absturz (seit 1.26) ----------
# Stürzt Chromium mitten im Spielen ab, startet kiosk.sh ihn neu (bzw. der Seiten-Wächter nach 40 s Stille) – die neue
# Seite war bisher stumm, bis jemand eine Taste drückte. Die Brücke überlebt den Absturz und weiß aus den Meldungen der
# Seite, ob gerade Musik/Kulisse lief: Die neue Seite fragt einmal nach (/zyn/wiederanlauf) und spielt dann weiter.
# Nur innerhalb derselben Bühnen-Sitzung (Marke von kiosk.sh älter als die letzte Meldung – also nicht nach einem
# Programmwechsel oder dem Einschalten), nur kurz danach (WIEDER_S) und nicht, wenn zuletzt „aus“ gemeldet wurde.
WIEDER_S = 180
WIEDER = {"seite": None, "laeuft": False, "hg": False, "zeit": 0.0, "zusage": None}


def wieder_merken(d):
    """aus einer Meldung der Seite (/zyn/zustand): was lief zuletzt?"""
    f = d.get("fern") if isinstance(d.get("fern"), dict) else {}
    laeuft, hg = bool(f.get("laeuft")), bool(f.get("hg"))
    if laeuft or hg:
        WIEDER.update(seite=str(d.get("seite", ""))[:20], laeuft=laeuft, hg=hg, zeit=time.time(), zusage=None)
    elif d.get("gefragt") and not WIEDER.get("zusage"):   # die Seite hat schon nachgefragt und meldet „aus“: wirklich angehalten
        WIEDER.update(seite=None, laeuft=False, hg=False, zeit=0.0)


def wieder_anfrage(seite, jetzt=None, marke=None):
    """→ {"weiter": bool, "laeuft", "hg"}; gilt genau einmal – außer die Seite lädt in den nächsten 30 s noch einmal neu
    (ein frisches Browser-Profil holt erst die Einstellungen von der Karte und lädt dann neu): dann dieselbe Antwort"""
    jetzt = time.time() if jetzt is None else jetzt
    z = WIEDER.get("zusage")
    if z and z[1] == seite and 0 <= jetzt - z[0] <= 30 and not WIEDER["zeit"]:
        return dict(z[2])
    w = dict(WIEDER)
    WIEDER.update(seite=None, laeuft=False, hg=False, zeit=0.0, zusage=None)
    if not w["zeit"] or w["seite"] != seite or not (0 <= jetzt - w["zeit"] <= WIEDER_S):
        return {"weiter": False}
    if marke is None:
        try:
            marke = os.path.getmtime(BUEHNE_MARKE)
        except OSError:
            marke = None
    if marke is None and not ARGS.test:
        return {"weiter": False}            # keine Bühnen-Sitzung (Seite am PC geöffnet): nie von selbst spielen
    if marke is not None and marke > w["zeit"]:
        return {"weiter": False}            # neue Sitzung (Programmwechsel, Einschalten)
    if dauertest_laeuft():
        return {"weiter": False}
    haenger_merken("info", info="Browser neu gestartet – spielt weiter (%s)" % ", ".join(x for x in ("Musik" if w["laeuft"] else "", "Kulisse" if w["hg"] else "") if x))
    antwort = {"weiter": True, "laeuft": w["laeuft"], "hg": w["hg"]}
    WIEDER["zusage"] = (jetzt, seite, antwort)
    return dict(antwort)


# Dauertest von ZynSimple (dj/dauertest.py): solange seine Marke frisch ist (alle 10 s erneuert, zählt 90 s),
# drückt er wahllos Tasten. Dann darf nichts passieren, was über die Bühne hinausgeht.
DAUERTEST_GESPERRT = ("/zyn/system", "/zyn/audio", "/zyn/netz", "/zyn/bluetooth", "/zyn/grafik", "/zyn/aufnahme", "/zyn/tasten",
                      "/zyn/optionen", "/zyn/sicherung", "/zyn/sperre", "/zyn/probe",
                      "/zyn/midiweg", "/zyn/check", "/zyn/auftritt", "/zyn/sprache/saetze", "/zyn/sprache/profil", "/zyn/sprache/einhoeren",
                      "/zyn/sprache/einrichten")


def dauertest_laeuft():
    try:
        return time.time() - os.path.getmtime("/run/zynsimple-dauertest.laeuft") < 90
    except OSError:
        return False


# Auftritts-Modus (schaltet ZynSimple im Mischpult ein, gilt für alle Programme): solange die Datei da ist,
# gibt es keine Updates. Ausschalten kann ihn jedes Programm – hier über das System-Menü.
AUFTRITT_DATEI = os.environ.get("ZS_AUFTRITT", "/zynthian/zynthian-my-data/auftritt-modus")


# Vorerst abgeschaltet (7.12.2026: „geht andauernd aus Versehen an“) – wie in der gemeinsamen Bibliothek 2.9:
# einschalten tut nichts, eine vorhandene Datei wird entfernt. Wieder an: False.
AUFTRITT_ABGESCHALTET = True


def auftritt_an():
    """Auftritts-Modus – EIN Begriff für alle Programme (ersetzt die frühere „Bühnen-Sperre“ von Barden Beats)."""
    if AUFTRITT_ABGESCHALTET:
        if os.path.exists(AUFTRITT_DATEI):
            try:
                os.remove(AUFTRITT_DATEI)
            except OSError:
                pass
        return False
    if zg_au is not None:
        try:
            if os.path.abspath(AUFTRITT_DATEI) == os.path.abspath(getattr(zg_au, "DATEI", "")):
                return bool(zg_au.an())          # kennt auch einen eben umgeschalteten Stand
            return bool(zg_au.an()) or os.path.exists(AUFTRITT_DATEI)
        except Exception:
            pass
    return os.path.exists(AUFTRITT_DATEI)


def auftritt_setzen(an):
    """Ein-/Ausschalten (kehrt sofort zurück). Mit der Bibliothek schreibt sie im eigenen Faden."""
    if AUFTRITT_ABGESCHALTET:
        an = False
    if zg_au is not None:
        try:
            zg_au.setzen(bool(an), von="barden-beats")
            return True
        except Exception:
            pass
    try:
        if an:
            os.makedirs(os.path.dirname(AUFTRITT_DATEI), exist_ok=True)
            with open(AUFTRITT_DATEI, "w", encoding="utf-8") as f:
                f.write(json.dumps({"seit": time.strftime("%Y-%m-%d %H:%M:%S"), "von": "barden-beats"}))
        elif os.path.exists(AUFTRITT_DATEI):
            os.remove(AUFTRITT_DATEI)
        return True
    except OSError:
        return False


def auftritt_info():
    if zg_au is not None:
        try:
            i = zg_au.info()
            return {"an": bool(i.get("an")), "seit": i.get("seit", ""), "von": i.get("von", "")}
        except Exception:
            pass
    return {"an": auftritt_an(), "seit": "", "von": ""}


BUEHNE_MARKE = "/run/imres-buehne.laeuft"     # legt kiosk.sh an, solange die Bühne im Vollbild läuft


# ---------- „Probe mitschreiben“ (zyngemeinsam.probe, seit 1.27) ----------
# Im Mischpult, DJ-Pult und in der Zentrale gibt es den Schalter „Probe mitschreiben“ (eine Marke fürs ganze Gerät, höchstens
# 2 Stunden, übersteht Programmwechsel und Neustart; kein Ton wird aufgenommen). Solange eine Probe läuft UND die Bühne vorne
# ist, schreibt auch Barden Beats mit: Tasten und Fernbedienung, MIDI-Eingang (zählt die Bibliothek selbst über
# midiweg.aktivitaet / den DinLeser), Begleitung, Takt, Seite/Modus/was läuft, Ereignisse von Ton- und Seiten-Wächter,
# Fehler im Pult. Die Brücke läuft immer – darum taktet sie den Mitschreiber selbst: nur solange die Bühne vorne ist (und,
# einmal dabei, bis zum Ende der Probe). Ohne Probe: ein Dateiblick alle 5 s, und nur während die Bühne läuft. Die Anfragen
# (Tasten, MIDI) sehen nur in den Arbeitsspeicher; geschrieben wird allein in diesem Faden.
PROBE = {"vorn": False, "dabei": False, "noten": 0, "luecken": 0, "ruckler": 0, "dreh": {}, "weck": threading.Event(), "fehler": ""}


def probe_an():
    """Läuft eine Probe und schreibt Barden Beats gerade mit? Nur ein Blick in den Speicher."""
    return zg_pr is not None and PROBE["vorn"] and bool(zg_pr._st["an"])


def probe_ereignis(art, text):
    """Eine kurze Zeile für die Mitschrift (nur Speicher; „taste“ drosselt die Bibliothek auf 40 je Minute)."""
    if probe_an():
        try:
            zg_pr.ereignis(art, str(text)[:160])
        except Exception:
            pass


def probe_dreh(nr, fern=False):
    """Drehregler: höchstens eine Zeile je Regler und Sekunde (eine Drehung sind viele Rasten)."""
    if not probe_an():
        return
    jetzt = time.monotonic()
    if jetzt - PROBE["dreh"].get(nr, 0.0) >= 1.0:
        PROBE["dreh"][nr] = jetzt
        probe_ereignis("taste", ("Fernbedienung: " if fern else "") + "Regler %s gedreht" % (nr + 1))


def _probe_zustand():
    """Läuft im Probe-Faden (alle 2 s, nur während einer Probe): was die Brücke ohnehin weiß – nichts wird gemessen oder verstellt."""
    alter = seite_alter()
    fest = {"seite": str(zustand.get("seite") or "?"), "modus": str(zustand.get("modus") or "?"), "laeuft": str(zustand.get("text") or "")[:120],
            "takt": {"slave": "von außen (MIDI-Clock)", "master": "Barden Beats führt", "aus": "aus"}.get(OPT.get("takt"), str(OPT.get("takt"))),
            "thru_bb": ("an · rein %s → raus %s" % (OPT.get("thruKanalEin") or "alle", OPT.get("thruKanalAus") or "wie gekommen")) if OPT.get("midiThru", True) else "aus",
            "clock": "kommt" if time.monotonic() - MIDI_CLOCK["zeit"] < 3.0 and MIDI_CLOCK["zeit"] else "kommt nicht",
            "aufnahme": "läuft" if aufnahme_laeuft() else "aus", "din_buchse_bb": "offen" if (din is not None and din.offen()) else "zu"}
    spielt, ton_ = _seiten_wert("spielt", 10), _seiten_wert("ton", 10)
    if spielt is not None:
        fest["spielt"] = "ja" if spielt else "nein"
    tonart = _seiten_wert("tonart", 30)
    if tonart:
        fest["tonart"] = str(tonart)
    if alter is None or alter > 40:
        fest["ton"] = "weg – die Seite meldet sich nicht" + ("" if alter is None else " (seit %d s)" % alter)
    elif ton_ is False:
        fest["ton"] = "weg – die Seite meldet: kein Ton"
    else:
        fest["ton"] = "Seite spielt über JACK"
    mess = {"summe_db": _db(_seiten_wert("pegel")), "eingang_db": _db(_seiten_wert("eingang"))}
    tempo = _seiten_wert("tempo", 10)
    if isinstance(tempo, (int, float)) and not isinstance(tempo, bool) and 20 < tempo < 400:
        mess["tempo_bpm"] = round(float(tempo), 1)
    return {"fest": fest, "mess": mess,
            "zaehler": {"luecken": PROBE["luecken"], "ruckler_bild": PROBE["ruckler"], "begleitung_noten": PROBE["noten"],
                        "seite_neustarts": int(seiten_waechter.get("neustarts", 0))}}


def _probe_faden():
    m = zg_pr.Mitschreiber(APP_NAME, zustand=_probe_zustand)   # nicht als Faden gestartet: getaktet wird hier
    while True:
        vorn = buehne_laeuft()
        dabei = PROBE["dabei"]
        if vorn or dabei:
            try:
                dabei = bool(m.schritt())
            except Exception as e:                              # ein Fehler hier darf die Brücke nie stören
                dabei, PROBE["fehler"] = False, repr(e)[:200]
        PROBE["vorn"], PROBE["dabei"] = vorn, dabei
        PROBE["weck"].wait(zg_pr.TAKT_AN_S if dabei else zg_pr.TAKT_AUS_S)
        PROBE["weck"].clear()


def probe_stand():
    """GET /zyn/probe – für die Zeile im System-Menü: läuft eine Probe, seit wann, wie lange noch."""
    if zg_pr is None:
        return {"da": False, "an": False, "grund": "braucht die gemeinsame Bibliothek ab ZynSimple 11.61"}
    try:
        s = zg_pr.stand()
        return {"da": True, "an": bool(s["an"]), "seit": s["seit"], "dauer": s["dauer_text"], "rest_min": (int(s["rest_s"]) + 59) // 60,
                "seit_uhr": time.strftime("%H:%M", time.localtime(s["seit"])) if s["an"] else "", "von": s["von"],
                "max_min": zg_pr.MAX_S // 60, "schreibt": bool(PROBE["dabei"])}
    except Exception as e:
        return {"da": False, "an": False, "grund": str(e)[:80]}


def probe_befehl(d):
    """POST /zyn/probe {was: umschalten | an | aus} – derselbe gemeinsame Schalter wie im Mischpult. Kehrt sofort zurück."""
    if zg_pr is None:
        return {"ok": False, "fehler": "braucht die gemeinsame Bibliothek ab ZynSimple 11.61"}
    if dauertest_laeuft():
        return {"ok": False, "fehler": "Dauertest läuft – gesperrt", "stand": probe_stand()}
    was = str(d.get("was", "umschalten"))
    if was not in ("umschalten", "an", "aus"):
        return {"ok": False, "fehler": "unbekannter Befehl"}
    try:
        an = zg_pr.an()
        if was == "aus" or (was == "umschalten" and an):
            zg_pr.beenden(APP_NAME)
            text = "Probe beendet – der Bericht steht im Mischpult (PAD dreimal) und in der Zentrale"
        elif an:
            text = "Probe läuft schon"
        else:
            zg_pr.starten(APP_NAME)
            text = "Probe wird mitgeschrieben – höchstens %d Stunden, kein Ton wird aufgenommen" % (zg_pr.MAX_S // 3600)
    except Exception as e:
        return {"ok": False, "fehler": str(e)[:80]}
    PROBE["weck"].set()
    return {"ok": True, "text": text, "stand": probe_stand()}


def buehne_laeuft():
    """Nur dann hört die Brücke MIDI mit. Im Mischpult, DJ-Pult usw. gehört MIDI allein dem jeweiligen Programm –
    die Bühne spielt dort nicht mit, und das Mitlesen jeder MIDI-Clock kostete nebenher Rechenzeit."""
    return bool(ARGS.test) or os.path.exists(BUEHNE_MARKE)


# ---------- Sprache: Hör-Dienst, eigene Sätze, Stimmprofile (seit 1.20) ----------
# Die Bühne hört zu: imres_hoeren.py läuft als Kindprozess (gedrosselt, eigener Kern), solange die Bühne vorne ist und
# Zuhören an ist. Er schickt erkannte Sätze hierher, die Brücke reicht sie per SSE an die Seite (art "sprache").
# Alles, was Gerät, Handy und Zentrale teilen (Einstellungen, eigene Sätze, Profile), liegt in einer Datei sprache.json.
SPRACHE_DATEI = os.environ.get("IMRES_SPRACHE", os.path.join(os.path.dirname(os.path.abspath(OPT_DATEI)), "sprache.json"))
SPRACHE_ORDNER = os.environ.get("IMRES_SPRACHE_ORDNER", os.path.join(os.path.dirname(os.path.abspath(OPT_DATEI)), "sprache"))
SPRACHE_STANDARD = {"zuhoeren": "dauernd", "eingang": "", "empf": 50, "verhalten": "selbst", "abstandS": 20,
                    "zweiterHinweis": True, "gehoertZeigen": True, "stimme": "alle", "ducken": False}
SPRACHE_BEREICH = {"empf": (10, 100), "abstandS": (0, 120)}
SPRACHE_WAHL = {"zuhoeren": ("aus", "halten", "dauernd"), "verhalten": ("selbst", "vorschlagen"),
                "stimme": ("alle", "stimme1", "stimme2", "stimme3", "stimme4")}
STIMMEN = SPRACHE_WAHL["stimme"]
AKTIONS_ARTEN = ("welt", "kulisse", "wetter", "zeit", "szene", "szene_aus", "geraeusch", "einschlag", "stimmung",
                 "spannung", "gehen", "stille", "zusatz", "begleiter", "aus")
sprache_sperre = threading.Lock()
SPRACHE = {"stand": None, "nachschreiben": False}      # Stand im Speicher (auch im Auftritts-Modus aktuell)
sprache_protokoll = []                                  # nur Arbeitsspeicher: die letzten 200 Äußerungen
HOEREN_BRUECKE = os.environ.get("IMRES_HOEREN_SOCK", "/tmp/imres-hoeren-bruecke.sock")
HOEREN_STEUER = os.environ.get("IMRES_HOEREN_STEUER", "/tmp/imres-hoeren-steuer.sock")
HOEREN_BEFEHL = None                                    # Tests setzen hier einen eigenen Befehl
HOEREN = {"proc": None, "starts": [], "abstuerze": [], "tot_seit": None, "pausiert": False, "grammatik": None,
          "zustand": {"hoert": False, "fehler": None, "laeuft": False}, "gestartet": 0.0}


def sprache_laden():
    """Stand aus sprache.json (fehlende Teile mit Grundwerten), danach aus dem Speicher"""
    if SPRACHE["stand"] is not None:
        return SPRACHE["stand"]
    d = {}
    try:
        with open(SPRACHE_DATEI, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        d = {}
    if not isinstance(d, dict):
        d = {}
    e = dict(SPRACHE_STANDARD)
    e.update(_sprache_pruefen(d.get("einstellungen") or {}, e))
    stand = {"einstellungen": e, "eigene": [x for x in d.get("eigene") or [] if isinstance(x, dict)],
             "papierkorb": [x for x in d.get("papierkorb") or [] if isinstance(x, dict)][-20:],
             "profile": {k: v for k, v in (d.get("profile") or {}).items() if k in STIMMEN and isinstance(v, dict)},
             "uebernommen": bool(d.get("uebernommen"))}
    SPRACHE["stand"] = stand
    return stand


def _sprache_schreiben(stand):
    os.makedirs(os.path.dirname(os.path.abspath(SPRACHE_DATEI)), exist_ok=True)
    neu = SPRACHE_DATEI + ".neu"
    with open(neu, "w", encoding="utf-8") as f:
        json.dump(stand, f, ensure_ascii=False, indent=1)
    os.replace(neu, SPRACHE_DATEI)


def sprache_speichern(aenderung, nur_profil=False):
    """lesen, ändern, ganz schreiben (atomar, unter Sperre). Profile im Auftritts-Modus nur im Speicher –
    auf die Karte kommen sie, sobald der Modus aus ist (sprache_nachschreiben). Danach holen sich die Seiten den Stand neu."""
    try:
        return _sprache_speichern(aenderung, nur_profil)
    finally:
        senden({"typ": "sprache", "unterart": "stand"})


def _sprache_speichern(aenderung, nur_profil):
    with sprache_sperre:
        stand = sprache_laden()
        aenderung(stand)
        if nur_profil and auftritt_an():
            SPRACHE["nachschreiben"] = True
            return stand
        try:
            _sprache_schreiben(stand)
        except OSError as e:
            print("sprache.json:", e, flush=True)
        return stand


def sprache_nachschreiben():
    with sprache_sperre:
        if SPRACHE["nachschreiben"] and not auftritt_an() and SPRACHE["stand"] is not None:
            try:
                _sprache_schreiben(SPRACHE["stand"])
                SPRACHE["nachschreiben"] = False
            except OSError:
                pass


def _sprache_pruefen(neu, alt):
    """nur bekannte Schlüssel, Zahlen in ihren Grenzen, Auswahlen aus der Liste"""
    raus = {}
    for k, v in (neu if isinstance(neu, dict) else {}).items():
        if k not in SPRACHE_STANDARD:
            continue
        std = SPRACHE_STANDARD[k]
        if k in SPRACHE_WAHL:
            if v in SPRACHE_WAHL[k]:
                raus[k] = v
        elif isinstance(std, bool):
            if isinstance(v, bool):
                raus[k] = v
        elif isinstance(std, int):
            lo, hi = SPRACHE_BEREICH.get(k, (-10 ** 9, 10 ** 9))
            if isinstance(v, (int, float)) and not isinstance(v, bool) and lo <= v <= hi:
                raus[k] = int(v)
        elif k == "eingang":
            if v == "" or (isinstance(v, str) and v in eingaenge()):
                raus[k] = v
        elif isinstance(v, str) and len(v) <= 80:
            raus[k] = v
    return raus


def _satz_pruefen(s):
    """eigener Satz: Fassungen (Text) und Aktionen [art, id]"""
    if not isinstance(s, dict):
        return None
    fassungen = [" ".join(str(x).lower().split())[:80] for x in (s.get("s") or []) if isinstance(x, str) and x.strip()][:8]
    fassungen = [f for f in fassungen if re.fullmatch(r"[a-zäöüß0-9 ]{2,80}", f)]
    tun = [[a, i] for a, i in ([t[0], t[1]] for t in (s.get("tun") or []) if isinstance(t, (list, tuple)) and len(t) >= 2)
           if a in AKTIONS_ARTEN and isinstance(i, str) and re.fullmatch(r"[a-z0-9_]{1,30}", i)][:12]
    if not fassungen or not tun:
        return None
    return {"s": fassungen, "tun": tun}


def hoeren_senden(nachricht):
    """an den Hör-Dienst, nie blockierend – läuft er nicht, geht die Nachricht verloren (Grammatik wird beim Start nachgeschickt)"""
    try:
        s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
        s.setblocking(False)
        s.sendto(json.dumps(nachricht, ensure_ascii=False).encode("utf-8"), HOEREN_STEUER)
        s.close()
        return True
    except OSError:
        return False


_eingaenge_cache = {"t": 0.0, "l": []}


def eingaenge():
    """Hardware-Eingänge des Zynthian (JACK-Capture-Ports) zum Auswählen; höchstens alle 10 s neu gefragt"""
    fest = os.environ.get("IMRES_EINGAENGE")
    if fest is not None:
        return [x for x in fest.split(",") if x]
    if time.monotonic() - _eingaenge_cache["t"] < 10:
        return _eingaenge_cache["l"]
    l = []
    try:
        r = subprocess.run(["jack_lsp", "-p"], capture_output=True, text=True, timeout=3)
        port = None
        for z in r.stdout.splitlines():
            if not z.startswith(("\t", " ")):
                port = z.strip()
            elif port and "output" in z and "physical" in z:
                l.append(port)
    except (OSError, subprocess.SubprocessError):
        pass
    _eingaenge_cache.update(t=time.monotonic(), l=l)
    return l


def hoeren_eingerichtet():
    return os.path.exists(os.path.join(SPRACHE_ORDNER, "venv", "bin", "python")) and os.path.exists(os.path.join(SPRACHE_ORDNER, "modell", ".fertig"))


# „Zuhören einrichten“ (imres-modus sprache-einrichten): losgelöst starten, Fortschritt aus dem Protokoll lesen
EINRICHTEN = {"proc": None}


def einrichten_stand(text, laeuft):
    zeilen = [z.strip() for z in (text or "").splitlines() if z.strip()]
    schritt, von, titel = 0, 3, ""
    for z in zeilen:
        m = re.match(r"SCHRITT (\d+)/(\d+) (.*)", z)
        if m:
            schritt, von, titel = int(m.group(1)), int(m.group(2)), m.group(3)
    fertig = any(z.startswith("Fertig!") for z in zeilen)
    letzte = zeilen[-1] if zeilen else ""
    fehler = "" if (laeuft or fertig or not zeilen or letzte.startswith("SCHRITT")) else letzte
    anteil = 1.0 if fertig else max(0.0, (schritt - 1) / float(von)) if schritt else 0.0
    return {"schritt": schritt, "von": von, "text": titel, "anteil": round(anteil, 3), "laeuft": bool(laeuft), "fertig": fertig, "fehler": fehler}


def einrichten_anfrage(starten):
    log = os.path.join(SPRACHE_ORDNER, "einrichten.log")
    p = EINRICHTEN["proc"]
    laeuft = p is not None and p.poll() is None
    if starten and not laeuft:
        if auftritt_an():
            return {"ok": False, "fehler": "Auftritts-Modus ist an"}
        try:
            os.makedirs(SPRACHE_ORDNER, exist_ok=True)
            with open(log, "w") as f:
                EINRICHTEN["proc"] = subprocess.Popen([MODUS_BEFEHL, "sprache-einrichten"], stdout=f, stderr=subprocess.STDOUT,
                                                      stdin=subprocess.DEVNULL, start_new_session=True,
                                                      env=dict(os.environ, IMRES_SPRACHE_ORDNER=SPRACHE_ORDNER))
            laeuft = True
        except OSError as e:
            return {"ok": False, "fehler": str(e)}
    try:
        with open(log, encoding="utf-8", errors="replace") as f:
            text = f.read()[-4000:]
    except OSError:
        text = ""
    st = einrichten_stand(text, laeuft)
    if st["fertig"]:
        HOEREN.update(pausiert=False, starts=[], abstuerze=[], tot_seit=None)   # der Wächter startet den Hör-Dienst
    return dict(st, ok=True, eingerichtet=hoeren_eingerichtet())


def hoeren_soll():
    e = sprache_laden()["einstellungen"]
    return buehne_laeuft() and (not ARGS.test or bool(os.environ.get("IMRES_HOEREN_IMMER"))) and e.get("zuhoeren") != "aus" and hoeren_eingerichtet()


def _hoeren_einstellen():
    """Modus, Grammatik und Tor (aus dem gewählten Stimmprofil) an den Hör-Dienst"""
    st = sprache_laden()
    hoeren_senden({"art": "modus", "wert": st["einstellungen"].get("zuhoeren", "dauernd")})
    if HOEREN["grammatik"]:
        hoeren_senden({"art": "grammatik", "woerter": HOEREN["grammatik"]})
    tor = (st["profile"].get(st["einstellungen"].get("stimme", "alle")) or {}).get("tor")
    if isinstance(tor, dict) and "ruhe_db" in tor and "sprache_db" in tor:
        hoeren_senden({"art": "tor", "ruhe_db": tor["ruhe_db"], "sprache_db": tor["sprache_db"]})


def hoeren_starten():
    befehl = HOEREN_BEFEHL or [os.path.join(SPRACHE_ORDNER, "venv", "bin", "python"), os.path.join(ZYN, "imres_hoeren.py"),
                               "--sock", HOEREN_BRUECKE, "--ein", HOEREN_STEUER, "--modell", os.path.join(SPRACHE_ORDNER, "modell"),
                               "--modus", sprache_laden()["einstellungen"].get("zuhoeren", "dauernd")]
    eingang = sprache_laden()["einstellungen"].get("eingang")
    if eingang and not HOEREN_BEFEHL:
        befehl += ["--port", eingang]
    if os.environ.get("IMRES_HOEREN_DATEI") and not HOEREN_BEFEHL:      # Ende-zu-Ende-Test: eine Aufnahme statt JACK
        befehl += ["--datei", os.environ["IMRES_HOEREN_DATEI"], "--warte-grammatik"]
    try:
        os.makedirs(SPRACHE_ORDNER, exist_ok=True)
        log = open(os.path.join(SPRACHE_ORDNER, "hoeren.log"), "ab")
        if log.tell() > 1024 * 1024:
            log.close()
            os.replace(os.path.join(SPRACHE_ORDNER, "hoeren.log"), os.path.join(SPRACHE_ORDNER, "hoeren.log.1"))
            log = open(os.path.join(SPRACHE_ORDNER, "hoeren.log"), "ab")
        log.write(("%s Start\n" % time.strftime("%Y-%m-%d %H:%M:%S")).encode())
        log.flush()
        HOEREN["proc"] = subprocess.Popen(befehl, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
        log.close()
    except OSError as e:
        HOEREN["proc"] = None
        HOEREN["zustand"].update(fehler="Start: %s" % e, laeuft=False)
        return
    HOEREN["gestartet"] = time.monotonic()
    HOEREN["zustand"].update(laeuft=True, fehler=None)

    def nachschicken():  # Grammatik & Co., sobald der Dienst seinen Steuer-Socket hat
        for _ in range(100):
            if os.path.exists(HOEREN_STEUER):
                _hoeren_einstellen()
                return
            time.sleep(0.1)
    threading.Thread(target=nachschicken, daemon=True).start()


def hoeren_beenden():
    """geplantes Ende (Bühne weg, Zuhören aus, anderer Eingang) – zählt nie als Absturz"""
    p = HOEREN["proc"]
    if p is not None and p.poll() is None:
        hoeren_senden({"art": "ende"})
        try:
            p.wait(2)
        except subprocess.TimeoutExpired:
            p.kill()
            try:
                p.wait(1)
            except subprocess.TimeoutExpired:
                pass
    HOEREN["proc"] = None
    HOEREN["tot_seit"] = None
    HOEREN["zustand"].update(laeuft=False, hoert=False)


def hoeren_waechter_schritt(jetzt):
    """ein Blick des Wächters (alle 2 s): starten, beenden, nach Absturz neu starten – höchstens 3 Neustarts in 5 min.
    Gezählt werden nur Abstürze (der Dienst endet, obwohl er laufen soll), nie geplantes An/Aus."""
    p = HOEREN["proc"]
    if not hoeren_soll():
        if p is not None:
            hoeren_beenden()
        HOEREN["tot_seit"] = None
        return
    if p is not None and p.poll() is None:
        return
    if HOEREN["pausiert"]:
        if jetzt - HOEREN.get("pausiert_seit", jetzt) < 600:
            return
        # nach 10 min von selbst neu versuchen – die Meldung verschwindet
        HOEREN.update(pausiert=False, abstuerze=[], tot_seit=None)
        HOEREN["zustand"]["fehler"] = None
        senden({"typ": "sprache", "unterart": "zustand", "hoert": False, "fehler": None, "dauertest": dauertest_laeuft()})
    if p is not None:            # beendet, obwohl er laufen soll: Absturz
        HOEREN["proc"] = None
        HOEREN["zustand"].update(laeuft=False, hoert=False)
        HOEREN["tot_seit"] = jetzt
        HOEREN["abstuerze"] = [t for t in HOEREN["abstuerze"] if jetzt - t < 300] + [jetzt]
        if len(HOEREN["abstuerze"]) > 3:
            HOEREN["pausiert"] = True
            HOEREN["pausiert_seit"] = jetzt
            HOEREN["zustand"].update(fehler="pausiert", laeuft=False)
            senden({"typ": "sprache", "unterart": "zustand", "hoert": False, "fehler": "pausiert", "dauertest": dauertest_laeuft()})
            print("Hör-Dienst: 4 Abstürze in 5 Minuten – Zuhören pausiert (siehe %s)" % os.path.join(SPRACHE_ORDNER, "hoeren.log"), flush=True)
            return
    if HOEREN["tot_seit"] is not None and jetzt - HOEREN["tot_seit"] < 5:
        return
    HOEREN["starts"].append(jetzt)
    HOEREN["tot_seit"] = None
    hoeren_starten()


def _hoeren_waechter():
    while True:
        try:
            hoeren_waechter_schritt(time.monotonic())
            sprache_nachschreiben()
        except Exception as e:
            print("Hör-Wächter:", e, flush=True)
        time.sleep(2)


def _hoeren_empfang():
    """Meldungen des Hör-Dienstes → Seite (SSE). Nur weiterreichen, keine Arbeit hier."""
    try:
        os.unlink(HOEREN_BRUECKE)
    except OSError:
        pass
    s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
    s.bind(HOEREN_BRUECKE)
    while True:
        try:
            d = json.loads(s.recv(1 << 20).decode("utf-8"))
        except (OSError, ValueError):
            time.sleep(0.05)
            continue
        if not isinstance(d, dict):
            continue
        if d.get("art") == "zustand":
            HOEREN["zustand"].update(hoert=bool(d.get("hoert")), fehler=d.get("fehler"), last=d.get("last"))
            d["dauertest"] = dauertest_laeuft()     # die Seite führt im Dauertest nichts aus
        d["unterart"] = d.pop("art", "")
        d["typ"] = "sprache"
        senden(d)


# Einhör-Runde: Proben je Stimme, laufend in sprache/einhoeren-<stimme>.json gesichert (ein Abbruch verliert nichts)
SPRACHE_RUNDE = {}
try:
    import sprach_profil
except Exception as _e:  # pragma: no cover
    print("sprach_profil fehlt:", _e)
    sprach_profil = None


def _runde_datei(stimme):
    return os.path.join(SPRACHE_ORDNER, "einhoeren-%s.json" % stimme)


def _runde(stimme):
    if stimme not in SPRACHE_RUNDE:
        try:
            with open(_runde_datei(stimme), encoding="utf-8") as f:
                SPRACHE_RUNDE[stimme] = json.load(f)
        except (OSError, ValueError):
            SPRACHE_RUNDE[stimme] = {}
    r = SPRACHE_RUNDE[stimme]
    for k, leer in (("raum", {}), ("woerter", []), ("saetze", []), ("stoer", []), ("stoer_frei", [])):
        if not isinstance(r.get(k), type(leer)):
            r[k] = leer
    return r


def _runde_sichern(stimme):
    try:
        os.makedirs(SPRACHE_ORDNER, exist_ok=True)
        neu = _runde_datei(stimme) + ".neu"
        with open(neu, "w", encoding="utf-8") as f:
            json.dump(SPRACHE_RUNDE.get(stimme, {}), f, ensure_ascii=False)
        os.replace(neu, _runde_datei(stimme))
    except OSError:
        pass


def einhoeren_anfrage(d):
    stimme = d.get("stimme")
    if stimme not in STIMMEN:
        return {"ok": False, "fehler": "unbekannte Stimme"}
    was = d.get("was")
    if was == "start":
        if auftritt_an():
            return {"ok": False, "fehler": "Auftritts-Modus ist an"}
        if d.get("neu"):
            SPRACHE_RUNDE[stimme] = {}
            _runde_sichern(stimme)
        return {"ok": True, "runde": _runde(stimme)}
    if was == "probe":
        r, e, teil = _runde(stimme), d.get("eintrag"), d.get("teil")
        zahl = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool) and -150 <= x <= 20
        if teil == "raum" and isinstance(e, dict):
            ruhe, spr = e.get("ruhe") or [], e.get("sprache") or []
            if not isinstance(ruhe, list) or not isinstance(spr, list) or not all(zahl(x) for x in ruhe + spr):
                return {"ok": False, "fehler": "Pegel ungültig"}
            r["raum"] = {"ruhe": [float(x) for x in ruhe][:2000], "sprache": [float(x) for x in spr][:2000]}
        elif teil == "stoer_frei" and isinstance(e, list):
            r["stoer_frei"] = [" ".join(str(t).lower().split())[:200] for t in e if isinstance(t, str)][:100]
        elif teil in ("woerter", "saetze") and isinstance(e, dict) and e.get("ziel"):
            r[teil] = [x for x in r[teil] if x.get("ziel") != e["ziel"]] + [e]     # nochmal gesprochen: ersetzt
        elif teil == "stoer" and isinstance(e, list):
            r["stoer"] = [[str(x[0])[:60], float(x[1])] for x in e if isinstance(x, (list, tuple)) and len(x) == 2 and isinstance(x[0], str) and zahl(x[1])][:200]
        else:
            return {"ok": False}
        _runde_sichern(stimme)
        return {"ok": True}
    if was == "fertig":
        if sprach_profil is None:
            return {"ok": False, "fehler": "sprach_profil fehlt"}
        verboten = [str(x)[:60] for x in (d.get("verboten") or []) if isinstance(x, str)][:8000]
        p = sprach_profil.profil(_runde(stimme), verboten=verboten)
        if p["uebernehmen"]:
            neu = {k: p[k] for k in ("tor", "zuordnung", "schwelle", "vorsicht", "ergebnis")}
            neu["stand"] = time.strftime("%Y-%m-%d %H:%M")

            def setzen(st):
                alt = st["profile"].get(stimme, {})
                # Weiterlernen nebenbei bleibt erhalten, die Runde ersetzt den Rest
                neu["zuordnung"] = dict(alt.get("zuordnung", {}), **neu["zuordnung"])
                st["profile"][stimme] = dict(alt, **neu)
            sprache_speichern(setzen, nur_profil=True)
            if stimme == sprache_laden()["einstellungen"].get("stimme") or sprache_laden()["einstellungen"].get("stimme") == "alle":
                _hoeren_einstellen()
        return {"ok": True, "uebernommen": p["uebernehmen"], "profil": p}
    return {"ok": False}


def sprache_anfrage(p, d):
    """alle /zyn/sprache…-Anfragen (GET mit d = {})"""
    d = d if isinstance(d, dict) else {}
    schreibt = p in ("/zyn/sprache/saetze", "/zyn/sprache/profil", "/zyn/sprache/einhoeren") or (p == "/zyn/sprache/einrichten" and d.get("starten")) or \
        (p == "/zyn/sprache" and d.get("einstellungen"))
    if schreibt and dauertest_laeuft():
        return {"ok": False, "fehler": "Dauertest läuft – BACK lange halten beendet ihn"}
    if p == "/zyn/sprache":
        if d.get("einstellungen"):
            alt = dict(sprache_laden()["einstellungen"])
            st = sprache_speichern(lambda s: s["einstellungen"].update(_sprache_pruefen(d["einstellungen"], s["einstellungen"])))
            e = st["einstellungen"]
            if e.get("zuhoeren") != alt.get("zuhoeren"):
                hoeren_senden({"art": "modus", "wert": e["zuhoeren"]})
            if e.get("stimme") != alt.get("stimme"):
                _hoeren_einstellen()
            if e.get("eingang") != alt.get("eingang") and HOEREN["proc"] is not None:
                hoeren_beenden()      # der Wächter startet ihn mit dem neuen Eingang
        st = sprache_laden()
        return {"ok": True, "einstellungen": st["einstellungen"], "eigene": st["eigene"], "profile": st["profile"],
                "uebernommen": st["uebernommen"], "protokoll": list(sprache_protokoll),
                "zustand": dict(HOEREN["zustand"], eingerichtet=hoeren_eingerichtet(), pausiert=HOEREN["pausiert"], grammatik=len(HOEREN["grammatik"] or [])),
                "eingaenge": eingaenge()}
    if p == "/zyn/sprache/grammatik":
        w = [str(x)[:60] for x in (d.get("woerter") or []) if isinstance(x, str)][:6000]
        HOEREN["grammatik"] = w
        hoeren_senden({"art": "grammatik", "woerter": w})
        return {"ok": True, "anzahl": len(w)}
    if p == "/zyn/sprache/taste":
        was = d.get("was")
        if was == "halten":
            hoeren_senden({"art": "halten"})
        elif was == "los":
            hoeren_senden({"art": "los", "verwerfen": bool(d.get("verwerfen"))})
        elif was in ("frei_an", "frei_aus"):
            hoeren_senden({"art": "frei", "an": was == "frei_an"})
        elif was in ("pegel_an", "pegel_aus"):
            hoeren_senden({"art": "pegel", "an": was == "pegel_an"})
        elif was == "neu_versuchen":
            HOEREN.update(pausiert=False, starts=[], abstuerze=[], tot_seit=None)
            HOEREN["zustand"]["fehler"] = None
        return {"ok": True}
    if p == "/zyn/sprache/saetze":
        if "neu" in d:
            s = _satz_pruefen(d["neu"])
            if not s:
                return {"ok": False, "fehler": "Satz oder Aktion ungültig"}
            s["id"] = "e%d" % int(time.time() * 1000)

            def neu(st):
                while any(x.get("id") == s["id"] for x in st["eigene"]):
                    s["id"] += "x"
                st["eigene"].append(s)
                st["eigene"] = st["eigene"][-300:]
            sprache_speichern(neu)
            return {"ok": True, "id": s["id"]}
        if "loeschen" in d:
            def weg(st):
                for x in [x for x in st["eigene"] if x.get("id") == d["loeschen"]]:
                    st["eigene"].remove(x)
                    st["papierkorb"] = (st["papierkorb"] + [x])[-20:]
            sprache_speichern(weg)
            return {"ok": True}
        if d.get("zurueck"):
            def zurueck(st):
                if st["papierkorb"]:
                    st["eigene"].append(st["papierkorb"].pop())
            sprache_speichern(zurueck)
            return {"ok": True}
        return {"ok": False}
    if p == "/zyn/sprache/profil":
        stimme = d.get("stimme")
        if stimme not in STIMMEN:
            return {"ok": False, "fehler": "unbekannte Stimme"}
        if isinstance(d.get("lernen"), dict):
            g = " ".join(str(d["lernen"].get("gehoert", "")).lower().split())[:60]
            m = " ".join(str(d["lernen"].get("gemeint", "")).lower().split())[:60]
            if not g or not m or g == m:
                return {"ok": False}

            def lernen(st):
                pr = st["profile"].setdefault(stimme, {})
                z = pr.setdefault("zaehler", {})
                k = g + "→" + m
                z[k] = z.get(k, 0) + 1
                if z[k] >= 2:
                    pr.setdefault("zuordnung", {})[g] = m
            sprache_speichern(lernen, nur_profil=True)
            return {"ok": True}
        if isinstance(d.get("vergessen"), str):
            def vergessen(st):
                pr = st["profile"].setdefault(stimme, {})
                pr.get("zuordnung", {}).pop(d["vergessen"], None)
                for k in [k for k in pr.get("zaehler", {}) if k.startswith(d["vergessen"] + "\u2192")]:
                    pr["zaehler"].pop(k, None)
            sprache_speichern(vergessen, nur_profil=True)
            return {"ok": True}
        if isinstance(d.get("profil"), dict):
            neu = {k: v for k, v in d["profil"].items() if k in ("tor", "schwelle", "vorsicht", "zuordnung", "name", "stand", "ergebnis")}
            tor = neu.get("tor")
            if tor is not None and not (isinstance(tor, dict) and all(isinstance(tor.get(k), (int, float)) and not isinstance(tor.get(k), bool) and -150 <= tor[k] <= 20
                                                                        for k in ("ruhe_db", "sprache_db"))):
                return {"ok": False, "fehler": "Tor ungültig"}
            zahl = lambda x, hi: isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x <= hi
            text = lambda x: isinstance(x, str) and 0 < len(x.strip()) <= 60
            if "zuordnung" in neu and not (isinstance(neu["zuordnung"], dict) and len(neu["zuordnung"]) <= 2000 and all(text(k) and text(v) for k, v in neu["zuordnung"].items())):
                return {"ok": False, "fehler": "Zuordnung ungültig"}
            for k, hi in (("schwelle", 1), ("vorsicht", 0.5)):
                if k in neu and not (isinstance(neu[k], dict) and len(neu[k]) <= 2000 and all(text(w) and zahl(v, hi) for w, v in neu[k].items())):
                    return {"ok": False, "fehler": k.capitalize() + " ungültig"}

            def setzen(st):
                pr = st["profile"].setdefault(stimme, {})
                pr.update(neu)
                if stimme == "alle" and d.get("uebernommen"):
                    st["uebernommen"] = True
            sprache_speichern(setzen, nur_profil=True)
            if stimme == sprache_laden()["einstellungen"].get("stimme"):
                _hoeren_einstellen()
            return {"ok": True}
        return {"ok": False}
    if p == "/zyn/sprache/einhoeren":
        return einhoeren_anfrage(d)
    if p == "/zyn/sprache/einrichten":
        return einrichten_anfrage(bool(d.get("starten")))
    if p == "/zyn/sprache/test":
        s = _satz_pruefen({"s": ["test"], "tun": d.get("tun")})
        if not s or len(s["tun"]) != len(d.get("tun") or []):
            return {"ok": False, "fehler": "Aktion ungültig"}
        senden({"typ": "sprache", "unterart": "test", "tun": s["tun"]})    # die Seite führt aus (wie ein gesprochener Satz)
        return {"ok": True}
    if p == "/zyn/sprache/protokoll":
        e = d.get("eintrag")
        if isinstance(e, dict):
            e = {k: e[k] for k in ("text", "tun", "vorschlag", "verworfen", "quelle") if k in e}
            e["t"] = time.strftime("%H:%M:%S")
            sprache_protokoll.append(e)
            del sprache_protokoll[:-200]
        return {"ok": True}
    return {"ok": False, "fehler": "unbekannt"}


# ---- Seiten-Wächter: stürzt der Teil von Chromium ab, der die Seite zeichnet, bleibt der Browser offen und zeigt nur
# „Da ist etwas schiefgelaufen“ – die Kiosk-Schleife merkt davon nichts. Die Seite meldet sich alle 1,5 s (/zyn/zustand);
# schweigt sie länger als SEITE_STILL_S, obwohl die Bühne vorne ist, wird Chromium beendet und startet sofort neu.
SEITE_STILL_S = 40          # die Seite meldet sich spätestens alle 10 s – 40 s Stille ist kein Laden mehr
SEITE_ANLAUF_S = 60          # nach dem Start der Bühne so lange Zeit zum Laden lassen
SEITE_NEU_ABSTAND_S = 90     # höchstens so oft neu starten
PROFIL = os.environ.get("IMRES_PROFIL", "/zynthian/zynthian-my-data/imres/profil")
seiten_waechter = {"neustarts": 0, "zuletzt": 0.0}


# Seit wann diese Brücke läuft. Dauertest 9.12.2026: 3× „Seite schwieg ? s – Browser neu gestartet“; das „?“ hieß, die Brücke
# selbst war neu angelaufen und hatte von der Seite noch nie gehört. Gezählt wurde die Stille aber ab dem Start der Bühne –
# so warf der Wächter Chromium wenige Sekunden nach einem Brücken-Neustart hinaus, bevor die Seite sich neu melden konnte
# (19:36: danach 170 s nicht bedienbar). Jetzt zählt die Stille frühestens ab dem Start der Brücke.
BRUECKE_START = time.time()


def seite_still(jetzt, buehne_seit, seite_zeit, zuletzt_neu, bruecke_start=0.0):
    """Soll Chromium neu starten? buehne_seit = seit wann die Bühne vorne ist (None = nicht vorne);
    bruecke_start = seit wann diese Brücke läuft (vorher kann die Seite sich bei ihr nicht gemeldet haben)."""
    if buehne_seit is None:
        return False
    bezug = max(buehne_seit, bruecke_start or 0.0)
    if jetzt - bezug < SEITE_ANLAUF_S or jetzt - zuletzt_neu < SEITE_NEU_ABSTAND_S:
        return False
    return jetzt - max(seite_zeit or 0, bezug) > SEITE_STILL_S


def seite_alter():
    """Sekunden seit der letzten Meldung der Seite (None = noch nie)."""
    return round(time.time() - zustand["zeit"], 1) if zustand.get("zeit") else None


def _seiten_waechter():
    while True:
        time.sleep(5)
        try:
            seit = os.path.getmtime(BUEHNE_MARKE) if os.path.exists(BUEHNE_MARKE) else None
            jetzt = time.time()
            if seite_still(jetzt, seit, zustand.get("zeit"), seiten_waechter["zuletzt"], BRUECKE_START):
                alt = seite_alter()
                wie = (f"Seite schwieg {alt} s" if alt is not None else
                       f"Seite meldete sich nie, seit die Brücke läuft ({jetzt - BRUECKE_START:.0f} s) bzw. die Bühne vorne ist "
                       f"({jetzt - seit:.0f} s)")
                haenger_merken("ui", None, f"{wie} (Chromium-Absturz der Seite oder nie geladen?) – Browser neu gestartet")
                print("Seiten-Wächter: die Seite schweigt – Chromium wird neu gestartet", flush=True)
                subprocess.run(["pkill", "-f", "--", "--user-data-dir=" + PROFIL], timeout=5)
                seiten_waechter["zuletzt"] = jetzt
                seiten_waechter["neustarts"] += 1
        except Exception as e:
            print("Seiten-Wächter:", e, flush=True)


# ---- Bild-Wächter: „Das Bild ist eingefroren, aber es spielt weiter und die Tasten wirken“ (06.12.) – dann rechnet die
# Seite noch, nur der Grafik-Teil von Chromium zeichnet nicht mehr. Die Seite merkt das selbst (requestAnimationFrame kommt
# nicht mehr, ihre Uhr läuft aber) und meldet /zyn/bild-steht. Dann wird nur der Grafik-Prozess (--type=gpu-process)
# beendet: Chromium startet ihn sofort neu und zeichnet wieder – die Musik läuft im Seiten-Prozess weiter. Hilft das
# dreimal in 10 min nicht, startet der ganze Browser neu.
BILD_GPU_ABSTAND_S = 45      # höchstens so oft den Grafik-Prozess neu starten
BILD_ESKALATION = (3, 600)   # so viele Grafik-Neustarts in so vielen Sekunden → ganzer Browser neu
bild_waechter = {"gpu": [], "browser": 0.0, "meldungen": 0}


def bild_entscheiden(jetzt, gpu_zeiten, browser_zuletzt):
    """→ "gpu" (Grafik-Prozess neu), "browser" (ganz neu) oder None (gerade erst geholfen – abwarten)."""
    if gpu_zeiten and jetzt - gpu_zeiten[-1] < BILD_GPU_ABSTAND_S:
        return None
    n, fenster = BILD_ESKALATION
    if len([t for t in gpu_zeiten if jetzt - t < fenster]) >= n and jetzt - browser_zuletzt > SEITE_NEU_ABSTAND_S:
        return "browser"
    return "gpu"


def bild_steht(sekunden):
    if sekunden < 3:        # die Seite meldet erst ab 5 s – alles darunter ist ein Irrtum und startet nichts neu
        return {"ok": True, "getan": "abwarten"}
    jetzt = time.time()
    bild_waechter["meldungen"] += 1
    was = bild_entscheiden(jetzt, bild_waechter["gpu"], bild_waechter["browser"])
    if was is None:
        return {"ok": True, "getan": "abwarten"}
    if was == "browser":
        haenger_merken("bild", sekunden * 1000, "Bild stand %.0f s – Grafik-Neustart half nicht, Browser neu gestartet" % sekunden)
        bild_waechter["browser"] = jetzt
        bild_waechter["gpu"] = []
        if not ARGS.test:
            subprocess.run(["pkill", "-f", "--", "--user-data-dir=" + PROFIL], timeout=5)
    else:
        haenger_merken("bild", sekunden * 1000, "Bild stand %.0f s, Seite lief weiter (Grafik hängt) – Grafik-Teil neu gestartet" % sekunden)
        bild_waechter["gpu"] = [t for t in bild_waechter["gpu"] if jetzt - t < BILD_ESKALATION[1]] + [jetzt]
        if not ARGS.test:
            subprocess.run(["pkill", "-f", "--", "--type=gpu-process"], timeout=5)
    print("Bild-Wächter: Bild stand %.0f s → %s" % (sekunden, "Browser neu" if was == "browser" else "Grafik-Teil neu"), flush=True)
    return {"ok": True, "getan": was}


def modus_jetzt():
    """imres oder zynthian – je nachdem, welcher Dienst läuft"""
    if ARGS.test:
        return "imres"
    try:
        r = subprocess.run(["systemctl", "is-active", "imres-buehne"], capture_output=True, text=True, timeout=3)
        z = r.stdout.split()
        return "imres" if z[:1] == ["active"] else "zynthian"
    except Exception:
        return "unbekannt"


class _Server(ThreadingHTTPServer):
    """Warteschlange für neue Verbindungen: 128 statt 5 (seit 1.26). Bei einem Schwung gleichzeitiger Anfragen (Seite lädt
    Klänge, Tasten-Helfer, Handy) wies das System sonst Verbindungen ab – ein Tastendruck kam dann nicht an."""
    request_queue_size = 128
    daemon_threads = True


ThreadingHTTPServer = _Server      # auch die Tests bauen den Server unter diesem Namen


class Handler(SimpleHTTPRequestHandler):
    server_version = "ImresBruecke/1"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=SEITE, **kw)

    def log_message(self, fmt, *args):
        pass  # leise

    def end_headers(self):
        pfad = urlparse(self.path).path
        if pfad.endswith((".html", ".js", ".css", ".json")) or pfad.endswith("/") or pfad.startswith("/zyn/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    # ---- Antwort-Helfer ----
    def json_antwort(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def datei_antwort(self, pfad, typ):
        try:
            with open(pfad, "rb") as f:
                b = f.read()
        except OSError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def koerper(self, grenze=65536):
        """der JSON-Körper als dict – bei allem anderen (kaputt, zu groß, Liste, Zahl …) ein leeres dict"""
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return {}
        if n <= 0 or n > grenze:
            return {}
        try:
            d = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
        except Exception:
            return {}
        return d if isinstance(d, dict) else {}

    # Keine Anfrage bringt die Brücke aus dem Tritt (seit 1.26): ein Fehler in einem Endpunkt wird gefangen, protokolliert
    # und als {"ok": false} beantwortet – vorher riss die Verbindung ohne Antwort ab (Handy-Fernbedienung, kaputte Eingaben).
    def _sicher(self, f):
        try:
            return f()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError):
            return None
        except Exception as e:
            anfrage_fehler(self.path, e)
            try:
                self.json_antwort({"ok": False, "fehler": "Brücke: " + type(e).__name__}, 500)
            except Exception:
                pass
            return None

    def do_GET(self):
        return self._sicher(self._get)

    def do_POST(self):
        return self._sicher(self._post)

    # ---- GET ----
    def _get(self):
        u = urlparse(self.path)
        p = u.path
        if p == "/zyn/ereignisse":
            return self.ereignisse()
        if p == "/zyn/zyn.js":
            return self.datei_antwort(os.path.join(ZYN, "zyn.js"), "application/javascript; charset=utf-8")
        if p in ("/zyn/fern", "/zyn/fern.html"):
            return self.datei_antwort(os.path.join(ZYN, "fern.html"), "text/html; charset=utf-8")
        if p in ("/zyn/spieler", "/zyn/spieler.html", "/spieler"):
            return self.datei_antwort(os.path.join(ZYN, "spieler.html"), "text/html; charset=utf-8")
        if p == "/zyn/qr.js":
            return self.datei_antwort(os.path.join(ZYN, "qr.js"), "application/javascript; charset=utf-8")
        if p == "/zyn/adresse":
            return self.json_antwort({"ip": eigene_ip(), "port": ARGS.port if hasattr(ARGS, "port") else 8790})
        if p == "/zyn/aufnahme":
            return self.json_antwort(aufnahme_stand())
        if p == "/zyn/check":
            erg = check_stand()
            erg["buehne"] = check_buehne()       # Bühnen-Check der Bibliothek (None = Rückfall auf den alten Check)
            return self.json_antwort(erg)
        if p == "/zyn/midiweg":
            mw_abgleich()
            return self.json_antwort(midiweg_stand())
        if p == "/zyn/probe":
            return self.json_antwort(probe_stand())
        if p == "/zyn/zustand":
            mw_abgleich()
            return self.json_antwort(zustand_felder())
        if p == "/zyn/auftritt":
            return self.json_antwort(dict(auftritt_info(), ok=True))
        if p == "/zyn/bluetooth":
            return self.json_antwort(bluetooth_stand())
        if p == "/zyn/sperre":
            return self.json_antwort({"ok": True, "an": auftritt_an()})
        if p == "/zyn/tasten":
            tb = _tasten()
            return self.json_antwort({"liste": tb.liste("barden"), "layout": tb.LAYOUT, "anzeige": tb.ANZEIGE,
                                      "karte": tb.karte("barden")})
        if p in ("/zyn/ablauf.html", "/ablauf", "/zyn/spielleitung"):
            return self.datei_antwort(os.path.join(ZYN, "ablauf.html"), "text/html; charset=utf-8")
        if p == "/zyn/ablauf":
            with ablauf_sperre:
                d = ablauf_lesen()
            d["katalog"] = KATALOG
            return self.json_antwort(d)
        if p == "/zyn/gans.png":
            return self.datei_antwort(os.path.join(ZYN, "gans.png"), "image/png")
        if p == "/zyn/version":
            try:
                with open(os.path.join(ZYN, "VERSION"), encoding="utf-8") as f:
                    v = f.read().strip()
            except OSError:
                v = "?"
            return self.json_antwort({"version": v})
        if p in ("/zyn/start", "/zyn/start.html"):
            return self.datei_antwort(os.path.join(ZYN, "start.html"), "text/html; charset=utf-8")
        if p == "/zyn/status":
            return self.json_antwort({"kennt_dauertest": True, "auftritt": auftritt_an(), "modus": modus_jetzt(), "seite": zustand["seite"], "seite_alter": seite_alter(), "seite_neustarts": seiten_waechter["neustarts"], "seitenModus": zustand["modus"], "aufnahme": aufnahme_laeuft(),
                                      "master": bool(takt and takt.seq), "optionen": dict(OPT),
                                      "text": zustand["text"], "vor": round(time.time() - zustand["zeit"], 1) if zustand["zeit"] else None,
                                      "fern": zustand.get("fern"), "last": last_messen(), "sperre": auftritt_an(), "zg": zg.version() if zg else ""})
        if p == "/zyn/optionen":
            mw_abgleich()
            return self.json_antwort(dict(OPT))
        if p == "/zyn/wiederanlauf":
            return self.json_antwort(wieder_anfrage((parse_qs(u.query).get("seite") or [""])[0][:20]))
        if p == "/zyn/startmodus":
            # womit das Gerät nach dem Einschalten startet (ZynSimple entscheidet, falls installiert)
            wahl = "letztes"
            try:
                with open("/zynthian/zynthian-my-data/zynsimple/zynsimple.json", encoding="utf-8") as f:
                    zs = json.load(f)
                if zs.get("start_modus_v2"):
                    wahl = zs.get("start_modus", "letztes")
            except Exception:
                try:
                    with open(os.path.normpath(os.path.join(ZYN, "..", "..", "start-modus")), encoding="utf-8") as f:
                        wahl = f.read().strip() or "letztes"
                except Exception:
                    pass
            return self.json_antwort({"wahl": wahl})
        if p == "/zyn/midigeraete":
            # externe MIDI-Geräte, an die die Begleitung gezielt senden kann (z. B. Streichfett)
            return self.json_antwort({"geraete": [{"adr": a, "name": n} for a, n in (noten.geraete(True) if noten else [])]})
        if p == "/zyn/din":
            mw_abgleich()
            # Stand der DIN-Buchse und von MIDI-Thru – für die Zeilen im Handpan- und Optionen-Menü
            if din:
                return self.json_antwort(din.stand())
            return self.json_antwort({"status": "aus", "offen": False, "zuletzt": None, "vor": None, "clock_vor": None,
                                      "thru": bool(OPT.get("midiThru", True)), "thru_vor": None, "thru_n": 0,
                                      "kanal_ein": OPT.get("thruKanalEin", 0), "kanal_aus": OPT.get("thruKanalAus", 0)})
        if p == "/zyn/last":
            return self.json_antwort(last_messen())
        if p == "/zyn/haenger":
            return self.json_antwort(haenger_stand())
        if p == "/zyn/grafik":
            return self.json_antwort({"ok": True, "an": os.path.exists(GRAFIK_DATEI), "zurueckgenommen": os.path.exists(GRAFIK_DATEI + ".abgestuerzt")})
        if p == "/zyn/update":
            return self.json_antwort(update_stand())
        if p == "/zyn/diagnose":
            return self.json_antwort(diagnose())
        if p == "/zyn/sprache":
            return self.json_antwort(sprache_anfrage(p, {}))
        if p in ("/zyn/imres_midi.py", "/zyn/imres-bruecke.py"):
            return self.send_error(404)
        if p == "/zyn/leds":
            # imres-tasten.py fragt hier nach – lange Abfrage: antwortet, sobald sich etwas ändert (spätestens nach 2 s)
            seit = -1
            for teil in (u.query or "").split("&"):
                if teil.startswith("seit="):
                    try:
                        seit = int(teil[5:])
                    except ValueError:
                        pass
            with leds_lock:
                if leds["nr"] == seit:
                    leds_lock.wait(timeout=2)
                return self.json_antwort(leds)
        if p == "/" or p == "":
            self.send_response(302)
            # am Gerät selbst: die Bühne; von anderswo (Handy): die Fernbedienung
            self.send_header("Location", "/zyn/start" if self.client_address[0] in ("127.0.0.1", "::1") else "/zyn/fern")
            self.end_headers()
            return
        if p.endswith(".html"):
            return self.html_mit_skript(p)
        return super().do_GET()

    def html_mit_skript(self, p):
        pfad = os.path.normpath(os.path.join(SEITE, unquote(p).lstrip("/")))
        if not pfad.startswith(SEITE) or not os.path.isfile(pfad):
            self.send_error(404)
            return
        with open(pfad, "rb") as f:
            b = f.read()
        zusatz = b'<script src="/zyn/zyn.js"></script>'
        i = b.rfind(b"</body>")
        b = b[:i] + zusatz + b[i:] if i >= 0 else b + zusatz
        # Vorhang + Start-Logo gleich am Anfang: die Startseite blitzt nicht auf, bevor die Bühne steht
        kopf, logo = vorhang_html(p)
        i = b.find(b"<head>")
        b = b[:i + 6] + kopf + b[i + 6:] if i >= 0 else kopf + b
        m = re.search(rb"<body[^>]*>", b)
        if m:
            b = b[:m.end()] + logo + b[m.end():]
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def ereignisse(self):
        q = queue.Queue(maxsize=200)
        q.verloren = False
        with hoerer_lock:
            hoerer.add(q)
        try:
            # nimmt die Seite nichts mehr ab (Browser hängt oder ist weg, ohne die Verbindung zu schließen), endet dieser
            # Faden nach 30 s, statt für immer im Schreiben zu stehen
            try:
                self.connection.settimeout(30)
            except OSError:
                pass
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            self.wfile.write(b": hallo\n\n")
            self.wfile.flush()
            while True:
                try:
                    d = q.get(timeout=LEBT_S)
                    self.wfile.write(("data: " + d + "\n\n").encode("utf-8"))
                    if q.verloren and q.empty():
                        q.verloren = False
                        self.wfile.write(b'data: {"typ": "verloren"}\n\n')
                except queue.Empty:
                    # Lebenszeichen als echtes Ereignis (seit 1.26): bleibt es aus, verbindet sich die Seite selbst neu
                    self.wfile.write(b'data: {"typ": "lebt"}\n\n')
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            # die Verbindung wirklich schließen: wegen „Connection: keep-alive“ oben wartete der Faden sonst auf eine weitere
            # Anfrage, und die Seite merkte nie, dass ihr Ereignis-Strom zu Ende ist
            self.close_connection = True
            with hoerer_lock:
                hoerer.discard(q)

    # ---- POST ----
    def _post(self):
        u0 = urlparse(self.path)
        p = u0.path
        if p == "/zyn/spur":
            # rohes PCM (int16 little endian) einer Einzelspur
            q = parse_qs(u0.query)
            try:
                n = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                n = 0
            daten = self.rfile.read(n) if 0 < n <= 8 * 1024 * 1024 else b""
            try:
                sr = int((q.get("sr") or ["48000"])[0]); ch = int((q.get("ch") or ["2"])[0])
            except ValueError:
                sr, ch = 48000, 2
            ok = bool(daten) and spur_schreiben((q.get("spur") or ["Spur"])[0], sr, max(1, min(2, ch)), daten)
            return self.json_antwort({"ok": ok})
        d = self.koerper(8 * 1024 * 1024 if p == "/zyn/sicherung" else 65536)
        if p.startswith("/zyn/sprache"):
            return self.json_antwort(sprache_anfrage(p, d))
        if p == "/zyn/test/sse" and ARGS.test and isinstance(d, dict):
            senden(d)      # nur im Testmodus: Ereignisse einspielen, als kämen sie vom Hör-Dienst
            return self.json_antwort({"ok": True})
        if p in DAUERTEST_GESPERRT and dauertest_laeuft():
            # Dauertest (ZynSimple): es werden wahllos Tasten gedrückt – nichts schalten, was über die Bühne hinausgeht
            return self.json_antwort({"ok": False, "fehler": "Dauertest läuft – BACK lange halten beendet ihn"})
        if p == "/zyn/sicherung":
            return self.json_antwort(sicherung(d if isinstance(d, dict) else {}))
        if p == "/zyn/haenger":
            if isinstance(d, dict) and d.get("leeren"):
                with haenger_sperre:
                    del haenger[:]
                    _hg_geaendert[0] = True
            elif isinstance(d, dict):
                for e in (d.get("neu") or [])[:60]:
                    if isinstance(e, dict):
                        haenger_merken(str(e.get("art", "?"))[:12], e.get("ms"), e.get("info", ""), e.get("t"))
            return self.json_antwort({"ok": True})
        if p == "/zyn/tasten":
            tb = _tasten()
            try:
                if d.get("aktion") == "zuruecksetzen":
                    tb.zuruecksetzen("barden")
                else:
                    tb.tauschen("barden", str(d.get("funktion", "")), str(d.get("taste", "")))
                return self.json_antwort({"ok": True, "liste": tb.liste("barden")})
            except Exception as e:
                return self.json_antwort({"ok": False, "fehler": str(e)})
        if p == "/zyn/hw":
            # von imres-tasten.py: Tasten, Drehregler, MIDI
            if isinstance(d, dict):
                if d.get("typ") == "taste" and d.get("name") == "BACK" and d.get("art") == "lang" and dauertest_laeuft():
                    try:                              # BACK lange halten beendet den Dauertest
                        open("/run/zynsimple-dauertest.stopp", "w").close()
                    except OSError:
                        pass
                    return self.json_antwort({"ok": True})
                if probe_an():                                  # Probe läuft: Bedienung als kurze Zeile (nur Speicher)
                    if d.get("typ") == "taste":
                        probe_ereignis("taste", "%s %s" % (str(d.get("name", ""))[:20], str(d.get("art", ""))[:10]))
                    elif d.get("typ") == "dreh":
                        try:
                            probe_dreh(int(d.get("nr", 0)))
                        except (TypeError, ValueError, OverflowError):
                            pass
                senden(d)
            return self.json_antwort({"ok": True})
        if p == "/zyn/taste":
            # Fernbedienung: wie eine echte Taste
            name = str(d.get("name", ""))[:20]
            if name:
                probe_ereignis("taste", "Fernbedienung: %s %s" % (name, str(d.get("art", "kurz"))[:10]))
                senden({"typ": "taste", "name": name, "art": str(d.get("art", "kurz"))[:10], "fern": True})
            return self.json_antwort({"ok": True})
        if p == "/zyn/dreh":
            try:
                senden({"typ": "dreh", "nr": max(0, min(3, int(d.get("nr", 0)))), "d": max(-20, min(20, int(d.get("d", 0)))), "fern": True})
                probe_dreh(max(0, min(3, int(d.get("nr", 0)))), fern=True)
            except (TypeError, ValueError, OverflowError):
                pass
            return self.json_antwort({"ok": True})
        if p == "/zyn/leds":
            farben = d.get("farben") if isinstance(d, dict) else None
            if isinstance(farben, dict):
                with leds_lock:
                    if farben != leds["farben"]:
                        leds["farben"] = {str(k)[:12]: str(v)[:9] for k, v in farben.items()}
                        leds["nr"] += 1
                        leds_lock.notify_all()
            return self.json_antwort({"ok": True})
        if p == "/zyn/probe":
            return self.json_antwort(probe_befehl(d if isinstance(d, dict) else {}))
        if p == "/zyn/zustand":
            # die Seite meldet, was gerade läuft – für die Fernbedienung
            if probe_an() and (str(d.get("seite", ""))[:20] != zustand.get("seite") or str(d.get("modus", ""))[:20] != zustand.get("modus")):
                probe_ereignis("seite", "%s · %s%s" % (str(d.get("seite", ""))[:20], str(d.get("modus", ""))[:20],
                                                      " · " + str(d.get("text", ""))[:80] if d.get("text") else ""))
            zustand.update({"seite": str(d.get("seite", ""))[:20], "modus": str(d.get("modus", ""))[:20], "text": str(d.get("text", ""))[:200], "zeit": time.time()})
            if isinstance(d.get("fern"), dict):
                zustand["fern"] = d["fern"]
            wieder_merken(d)
            return self.json_antwort({"ok": True})
        if p == "/zyn/bild-steht":
            try:
                sek = float((d or {}).get("s", 0)) if isinstance(d, dict) else 0.0
            except (TypeError, ValueError):
                sek = 0.0
            return self.json_antwort(bild_steht(max(0.0, min(3600.0, sek))))
        if p == "/zyn/check":
            return self.json_antwort(check_befehl(d if isinstance(d, dict) else {}))
        if p == "/zyn/midiweg":
            return self.json_antwort(midiweg_befehl(d if isinstance(d, dict) else {}))
        if p == "/zyn/melden":
            return self.json_antwort(melden(d if isinstance(d, dict) else {}))
        if p == "/zyn/auftritt":
            an = bool(d.get("an")) if isinstance(d, dict) and "an" in d else not auftritt_an()
            auftritt_setzen(an)
            senden({"typ": "sperre", "an": an})
            return self.json_antwort({"ok": True, "an": an})
        if p == "/zyn/fern":
            # Fernbedienung: Regler setzen, Aktionen, Kacheln, Seiten
            typ = str(d.get("typ", ""))
            try:
                if typ == "wert":
                    v = float(d.get("v", 0))
                    if v != v or v in (float("inf"), float("-inf")):
                        raise ValueError("keine Zahl")
                    senden({"typ": "wert", "k": str(d.get("k", ""))[:30], "v": v, "fern": True})
                elif typ in ("kachel", "blatt"):
                    senden({"typ": typ, "i": max(-100, min(100, int(d.get("i", 0)))), "fern": True})
            except (TypeError, ValueError, OverflowError):
                return self.json_antwort({"ok": False, "fehler": "ungültiger Wert"}, 400)
            if typ in ("wert", "kachel", "blatt"):
                if typ != "wert":
                    probe_ereignis("taste", "Fernbedienung: %s %s" % ("Kachel" if typ == "kachel" else "Blatt", d.get("i", 0)))
            elif typ == "aktion":
                probe_ereignis("taste", "Fernbedienung: Aktion %s" % str(d.get("id", ""))[:30])
                senden({"typ": "aktion", "id": str(d.get("id", ""))[:30], "art": str(d.get("art", "kurz"))[:10], "fern": True})
            elif typ == "seite":
                probe_ereignis("seite", "Fernbedienung: Seite %s" % str(d.get("id", ""))[:30])
                senden({"typ": "seite", "id": str(d.get("id", ""))[:30], "fern": True})
            else:
                return self.json_antwort({"fehler": "unbekannt"})
            return self.json_antwort({"ok": True})
        if p == "/zyn/optionen":
            d = d if isinstance(d, dict) else {}
            vorher = (OPT.get("midiThru"), OPT.get("thruKanalEin"), OPT.get("thruKanalAus"))
            neu = opt_setzen(d)
            # Thru-Kanäle umgestellt: was am Streichfett noch klingt, auf allen Kanälen loslassen (im Hintergrund)
            if din and vorher != (neu.get("midiThru"), neu.get("thruKanalEin"), neu.get("thruKanalAus")):
                threading.Thread(target=din.alle_noten_aus, daemon=True).start()
            if takt:
                takt.an = neu.get("takt") == "master"
            senden({"typ": "optionen", "optionen": neu})
            return self.json_antwort(neu)
        if p == "/zyn/noten":
            if noten and isinstance(d, dict):
                if d.get("alleAus"):
                    noten.alle_aus()
                liste = d.get("ev")
                if isinstance(liste, list):
                    noten.planen([x for x in liste if isinstance(x, dict)])
                    if probe_an():
                        PROBE["noten"] += len(liste)
            return self.json_antwort({"ok": bool(noten and noten.seq)})
        if p == "/zyn/audio":
            return self.json_antwort(audio(d if isinstance(d, dict) else {}))
        if p == "/zyn/netz":
            return self.json_antwort(netz(d if isinstance(d, dict) else {}))
        if p == "/zyn/bluetooth":
            return self.json_antwort(bluetooth_aktion(d if isinstance(d, dict) else {}))
        if p == "/zyn/takt":
            # die Bühne meldet als MIDI-Master Tempo und Schlag
            if takt:
                try:
                    b = d.get("bisSchlag")
                    bpm = float(d.get("bpm") or 0)
                    b = float(b) if b is not None else None
                    # nur endliche Zahlen: „unendlich“ als Zeit bis zum Schlag ließ die Clock nie wieder anlaufen
                    if bpm == bpm and abs(bpm) != float("inf") and (b is None or (b == b and abs(b) < 60000)):
                        takt.abgleich(bpm, bool(d.get("laeuft")), b, float(OPT.get("versatzMs", 0)))
                except (TypeError, ValueError, OverflowError):
                    pass
            return self.json_antwort({"ok": True})
        if p == "/zyn/sperre":
            # alter Name: die Seite (bis 1.10) und die Fernbedienung schalten hier den Auftritts-Modus
            if "an" in d:
                auftritt_setzen(bool(d.get("an")))
                senden({"typ": "sperre", "an": bool(d.get("an"))})
            return self.json_antwort({"ok": True, "an": auftritt_an() if "an" not in d else bool(d.get("an"))})
        if p == "/zyn/katalog":
            for k in ("stimmungen", "orte"):
                l = d.get(k)
                if isinstance(l, list):
                    KATALOG[k] = [[str(x[0])[:40], str(x[1])[:60], str(x[2])[:8]] for x in l[:200] if isinstance(x, list) and len(x) >= 3]
            KATALOG["zeit"] = time.time()
            return self.json_antwort({"ok": True})
        if p == "/zyn/ablauf":
            with ablauf_sperre:
                a = ablauf_lesen()
                if "an" in d:
                    a["an"] = bool(d.get("an"))
                if isinstance(d.get("szenen"), list):
                    a["szenen"] = [x for x in (ablauf_szene_saeubern(y) for y in d["szenen"][:80]) if x]
                    if a["jetzt"] >= len(a["szenen"]):
                        a["jetzt"] = len(a["szenen"]) - 1
                ablauf_schreiben(a)
            senden({"typ": "ablauf", "an": a["an"], "n": len(a["szenen"]), "jetzt": a["jetzt"]})
            return self.json_antwort({"ok": True, "an": a["an"], "jetzt": a["jetzt"]})
        if p == "/zyn/ablauf/gehe":
            with ablauf_sperre:
                a = ablauf_lesen()
                if not a["an"]:
                    return self.json_antwort({"ok": False, "fehler": "Abend-Ablauf ist am Pult ausgeschaltet"})
                n = len(a["szenen"])
                if not n:
                    return self.json_antwort({"ok": False, "fehler": "noch keine Szenen"})
                try:
                    if d.get("schritt") is not None:
                        i = int(a["jetzt"]) + int(d.get("schritt") or 0)
                    else:
                        i = int(d.get("i", 0))
                except (TypeError, ValueError, OverflowError):
                    return self.json_antwort({"ok": False, "fehler": "ungültiger Schritt"}, 400)
                i = max(0, min(n - 1, i))
                a["jetzt"] = i
                ablauf_schreiben(a)
            senden({"typ": "szene", "i": i, "n": n, "szene": a["szenen"][i]})
            return self.json_antwort({"ok": True, "jetzt": i})
        if p == "/zyn/spieler":
            # ein Held am Handy löst einen Klang aus – kurz gebremst, damit niemand das Pult zuschüttet
            wer = re.sub(r"[^a-z]", "", str(d.get("wer", "")).lower())[:16]
            klang = re.sub(r"[^a-z0-9:]", "", str(d.get("klang", "")).lower())[:24]
            name = str(d.get("name", ""))[:32]
            if not wer or not klang:
                return self.json_antwort({"ok": False})
            j = time.time()
            ip = self.client_address[0]
            if j - spieler_zuletzt.get(ip, 0) < 0.8:
                return self.json_antwort({"ok": False, "zu_schnell": True})
            spieler_zuletzt[ip] = j
            senden({"typ": "spieler", "wer": wer, "klang": klang, "name": name})
            return self.json_antwort({"ok": True})
        if p == "/zyn/aufnahme":
            an = d.get("an")
            if an is None:
                an = not aufnahme_laeuft()
            erg = aufnahme_schalten(bool(an), bool(d.get("spuren")))
            erg["ziel"] = erg.get("ziel") or aufnahme.get("ziel", "")
            senden({"typ": "aufnahme", "an": erg.get("an", False), "datei": os.path.basename(erg.get("datei") or ""), "ziel": erg["ziel"], "spuren": bool(erg.get("spuren"))})
            return self.json_antwort(erg)
        if p == "/zyn/grafik":
            # Test: Chromium zeichnet mit dem Grafikchip (kiosk.sh liest grafik.sh beim Browserstart; stürzt er ab, nimmt kiosk.sh es zurück)
            an = bool(d.get("an"))
            try:
                if os.path.exists(GRAFIK_DATEI + ".abgestuerzt"):
                    os.remove(GRAFIK_DATEI + ".abgestuerzt")
                if an:
                    with open(GRAFIK_DATEI, "w", encoding="utf-8") as f:
                        f.write('IMRES_CHROMIUM_GPU="--enable-gpu-rasterization --ignore-gpu-blocklist --enable-zero-copy"\n')
                elif os.path.exists(GRAFIK_DATEI):
                    os.remove(GRAFIK_DATEI)
            except OSError as e:
                return self.json_antwort({"ok": False, "fehler": str(e)})
            haenger_merken("info", info="Grafikchip-Test " + ("an" if an else "aus") + " – Browser startet neu")
            if not ARGS.test:
                threading.Timer(1.0, lambda: subprocess.call(["pkill", "-f", "user-data-dir=/zynthian/zynthian-my-data/imres/profil"])).start()
            return self.json_antwort({"ok": True, "an": an})
        if p == "/zyn/system":
            aktion = str(d.get("aktion", ""))
            if aktion not in ("imres", "zynthian", "dj", "bardhero", "tekk", "zynsimple-update", "zynthian-update", "neustart", "aus", "seite-neu", "aktualisieren", "zurueck", "start-imres", "start-zynthian", "start-letztes", "auftritt-aus"):
                return self.json_antwort({"ok": False, "fehler": "unbekannte Aktion"}, 400)
            if aktion == "seite-neu":
                senden({"typ": "neu-laden"})
                return self.json_antwort({"ok": True})
            if aktion == "auftritt-aus":            # Auftritts-Modus (für alle Programme) wieder ausschalten
                auftritt_setzen(False)
                senden({"typ": "sperre", "an": False})
                return self.json_antwort({"ok": True})
            if auftritt_an() and aktion in ("aktualisieren", "zurueck", "zynsimple-update", "zynthian-update", "neustart", "aus"):
                return self.json_antwort({"ok": False, "fehler": "Auftritts-Modus ist an – erst ausschalten (MENU, ganz oben)"})
            system_befehl(aktion)
            return self.json_antwort({"ok": True, "test": ARGS.test})
        self.send_error(404)


# ---------- Auslastung des Raspberry Pi (für die Anzeige im Pult) ----------
_last_vorher = {}


def last_messen(vorher=None):
    if vorher is None:
        vorher = _last_vorher
    erg = {"cpu": None, "kern": None, "temp": None}
    try:
        with open("/proc/stat") as f:
            zeilen = [z.split() for z in f if z.startswith("cpu")]
        werte = []
        for z in zeilen:
            zahlen = list(map(int, z[1:9]))
            leer, gesamt = zahlen[3] + zahlen[4], sum(zahlen)
            alt = vorher.get(z[0])
            vorher[z[0]] = (leer, gesamt)
            if alt and gesamt > alt[1]:
                werte.append((z[0], 100.0 * (1 - (leer - alt[0]) / (gesamt - alt[1]))))
        for name, w in werte:
            if name == "cpu":
                erg["cpu"] = round(w)
        kerne = [w for name, w in werte if name != "cpu"]
        if kerne:
            erg["kern"] = round(max(kerne))
    except Exception:
        pass
    try:
        with open("/sys/class/thermal/thermal_zone0/temp") as f:
            erg["temp"] = round(int(f.read().strip()) / 1000)
    except Exception:
        pass
    return erg


noten = None


# ---------- WLAN und Bluetooth (für das Menü im Pult) ----------
AUSGANG_DATEI = os.path.normpath(os.path.join(ZYN, "..", "..", "ausgang"))  # …/imres/seite/zynthian → …/imres/ausgang
bt_install = {"laeuft": False, "meldung": ""}


def _lauf(befehl, zeit=15, eingabe=None, umgebung=None):
    try:
        r = subprocess.run(befehl, capture_output=True, text=True, timeout=zeit, input=eingabe, env=umgebung)
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except FileNotFoundError:
        return 127, "fehlt: " + befehl[0]
    except subprocess.TimeoutExpired:
        return 124, "Zeitüberschreitung"

# ---------- ⏱ Hänger-Rekorder ----------
# Hält mit Uhrzeit fest, wann es hakt: Audio-Aussetzer von JACK (Xruns), Aussetzer im Browser-Ton und in der Bedienung
# (meldet das Pult), volle Prozessorkerne, Hitze und Unterspannung des Pi – dazu, was die Brücke selbst gerade im Hintergrund tat.
HAENGER_DATEI = os.path.join(os.path.dirname(SEITE), "haenger.json")
GRAFIK_DATEI = os.path.join(os.path.dirname(SEITE), "grafik.sh")
haenger = []
haenger_sperre = threading.Lock()
_hg_sys = {"cpu": None, "kern": None, "temp": None, "drossel": ""}
_hg_geaendert = [False]


def _hg_laden():
    global haenger
    try:
        with open(HAENGER_DATEI, encoding="utf-8") as f:
            d = json.load(f)
        if isinstance(d, list):
            haenger = [e for e in d[-300:] if isinstance(e, dict) and _zahl(e.get("t")) is not None]
    except (OSError, ValueError):
        haenger = []


def _zahl(x):
    """→ endliche Zahl oder None (die Seite schickt, was sie will)"""
    if isinstance(x, bool) or not isinstance(x, (int, float)) or x != x or x in (float("inf"), float("-inf")):
        return None
    return x


def haenger_merken(art, ms=None, info="", t=None):
    ms, t = _zahl(ms), _zahl(t)
    if art != "info" and probe_an():                           # Probe läuft: Ton-/Seiten-Wächter und Fehler im Pult stehen auch dort
        if art in ("xrun", "ton"):                              # (Lücken im Ton: JACK-Aussetzer, der Ton im Browser stockte)
            PROBE["luecken"] += 1
        elif art == "ui":
            PROBE["ruckler"] += 1
        probe_ereignis("fehler" if art == "fehler" else "waechter",
                       "%s%s · %s" % (art, "" if not ms else " %d ms" % ms, str(info)[:120]))
    with haenger_sperre:
        haenger.append({"t": round(t or time.time(), 2), "art": str(art)[:12], "ms": None if ms is None else round(max(0, min(ms, 3.6e6))), "info": str(info)[:160],
                        "cpu": _hg_sys.get("kern"), "temp": _hg_sys.get("temp"), "drossel": _hg_sys.get("drossel", "")})
        del haenger[:-300]
        _hg_geaendert[0] = True


def _hg_drossel():
    """vcgencmd get_throttled → was gerade (nicht irgendwann seit dem Start) bremst"""
    c, t = _lauf(["vcgencmd", "get_throttled"], 4)
    m = re.search(r"0x([0-9a-fA-F]+)", t or "")
    if c != 0 or not m:
        return ""
    w = int(m.group(1), 16)
    namen = []
    if w & 0x1:
        namen.append("Unterspannung")
    if w & 0x2:
        namen.append("Takt begrenzt")
    if w & 0x4:
        namen.append("gedrosselt")
    if w & 0x8:
        namen.append("Hitzegrenze")
    return ", ".join(namen)


def _hg_system():
    vorher = {}
    letzt_voll = 0
    letzt_dr = ""
    n = 0
    while True:
        try:
            m = last_messen(vorher)
            _hg_sys.update(m)
            if n % 5 == 0:
                dr = _hg_drossel()
                _hg_sys["drossel"] = dr
                if dr and dr != letzt_dr:
                    haenger_merken("pi", info=dr)
                letzt_dr = dr
            if m.get("kern") is not None and m["kern"] >= 97 and time.time() - letzt_voll > 20:
                letzt_voll = time.time()
                haenger_merken("kern", info="ein Prozessorkern voll ausgelastet (%s %%)" % m["kern"])
            if m.get("temp") is not None and m["temp"] >= 80 and n % 15 == 0:
                haenger_merken("pi", info="heiß: %s °C" % m["temp"])
            if _hg_geaendert[0] and n % 15 == 0:
                _hg_geaendert[0] = False
                with haenger_sperre:
                    kopie = list(haenger)
                try:
                    neu = HAENGER_DATEI + ".neu"
                    with open(neu, "w", encoding="utf-8") as f:
                        json.dump(kopie, f, ensure_ascii=False)
                    os.replace(neu, HAENGER_DATEI)
                except OSError:
                    pass
        except Exception as e:
            print("Hänger-Rekorder:", e)
        n += 1
        time.sleep(2)


def _hg_xruns():
    """JACK meldet jeden Audio-Aussetzer (Xrun) – über das Python-Modul „jack“ (liegt beim Zynthian in dessen venv)"""
    import glob
    try:
        import jack  # noqa: F401
    except ImportError:
        for pfad in glob.glob("/zynthian/venv/lib/python3*/site-packages"):
            if pfad not in sys.path:
                sys.path.append(pfad)
    try:
        import jack  # noqa: F811
    except ImportError:
        print("Hänger-Rekorder: Python-Modul jack fehlt – Xruns werden nicht mitgezählt")
        return
    while True:
        cl = None
        try:
            cl = jack.Client("imres-xrun", no_start_server=True)
            letzt = [0.0]

            def xrun(verz):
                j = time.time()
                if j - letzt[0] > .5:
                    letzt[0] = j
                    haenger_merken("xrun", ms=(verz or 0) / 1000.0, info="JACK-Aussetzer")
            weg = threading.Event()
            cl.set_xrun_callback(xrun)
            cl.set_shutdown_callback(lambda *a: weg.set())
            cl.activate()
            haenger_merken("info", info="Hänger-Rekorder hört JACK mit")
            weg.wait()
            haenger_merken("info", info="JACK neu gestartet")
        except Exception as e:
            print("Hänger-Rekorder (JACK):", e)
        if cl is not None:
            _jack_client_begraben(cl)
        time.sleep(20)


# Ein JACK-Client, dessen Server weg ist, darf NIE geschlossen oder vom Garbage Collector aufgeräumt werden:
# jack_client_close() (auch aus Client.__del__) fasst dann den gemeinsamen Speicher an, den inzwischen der NEUE
# Ton-Server angelegt hat → Speicherzugriffsfehler. Dauertest 12./13.12.2026: die Brücke stürzte 9× in 8 h mit
# SIGSEGV ab, jedes Mal kurz nach dem Wechsel DJ-Pult (ohne JACK) → Barden Beats, also genau, wenn der neue Client
# den alten ablöste. Darum: Zeiger löschen (dann schließt __del__ nichts mehr) und das Objekt samt seiner
# Rückrufe aufheben – libjack könnte sie noch einmal aufrufen. Je JACK-Neustart bleiben so ein paar hundert Byte liegen.
_jack_friedhof = []


def _jack_client_begraben(cl):
    try:
        import jack
        cl._ptr = jack._ffi.NULL
    except Exception:
        pass
    _jack_friedhof.append(cl)
    del _jack_friedhof[:-200]   # nie unbegrenzt – 200 Neustarts reichen für Wochen; Ältere hat libjack längst vergessen


# Was zählt als „Ruckler“? Nur, was man sieht oder hört: die Bedienung stand (ui), der Ton im Browser stockte (ton),
# JACK hatte einen Aussetzer (xrun). Bis 1.5 lieferte „liste“ auch Hinweise wie „Prozessorkern voll“, „heiß“ oder
# „Hänger-Rekorder hört JACK mit“ – der Dauertest zählte all das als Ruckler (41–46 je Runde, ohne einen einzigen
# Aussetzer). Jetzt: „liste“ = echte Ruckler, „alle“ = alles fürs Protokoll im Menü, „arten“ = Anzahl je Art.
RUCKLER_ARTEN = ("ui", "ton", "xrun")


def haenger_stand():
    with haenger_sperre:
        alle = list(haenger[-120:])
    arten = {}
    for e in alle:
        arten[e.get("art", "?")] = arten.get(e.get("art", "?"), 0) + 1
    return {"ok": True, "liste": [e for e in alle if e.get("art") in RUCKLER_ARTEN], "alle": alle, "arten": arten,
            "sys": dict(_hg_sys), "jetzt": time.time()}



# ---------- WLAN-Wache ----------
# Grundsatz (seit 1.6, wie ZynSimple 9.6): Solange irgendeine Verbindung besteht – WLAN ODER LAN-Kabel –, sucht und
# verbindet die Bühne nichts von selbst. Kein Suchen im Hintergrund, keine Abfragen von NetworkManager: ob Netz da ist,
# steht ohne fremdes Programm in /proc/net/route. Erst wenn die Verbindung abreißt, stößt sie NetworkManager an – mit
# wachsenden Pausen (1, 2, 5, 10, dann alle 30 min) – und zwar mit dessen eigenen Profilen („nmcli device connect“:
# NetworkManager wählt selbst das passende gespeicherte Netz). Von Hand geht es jederzeit: Menü → WLAN → „Jetzt neu verbinden“.
# Bis 1.5 versuchte die Wache alle 30 min eigene Verbindungen mit jedem gemerkten Netz, auch wenn per LAN alles lief
# („Verbinden fehlgeschlagen: … Zeitüberschreitung“, „Gemerktes Passwort ist ungültig … nächster Versuch in 30 min“).
# Eigener Passwort-Speicher (wlan.json): nur noch als Rückfall, wenn ZynSimple fehlt. Mit ZynSimple sichert dessen
# WLAN-Speicher (dj/wlan_speicher.py) die NetworkManager-Profile und spielt fehlende beim Hochfahren zurück – doppelt
# arbeiten wäre unnötig. Ein ungültiges gemerktes Passwort wird einmal gemeldet und erst nach neuer Eingabe wieder benutzt.
WLAN_DATEI = os.path.join(os.path.dirname(SEITE), "wlan.json")
WLAN_LOG = os.path.join(os.path.dirname(SEITE), "wlan.log")
ZS_WLAN_SPEICHER = os.environ.get("IMRES_ZS_WLAN_SPEICHER", "/zynthian/zynthian-my-data/zynsimple/dj/wlan_speicher.py")
ROUTEN = os.environ.get("IMRES_ROUTEN", "/proc/net/route")
WLAN_PAUSEN = (60, 120, 300, 600, 1800)     # Rückoff nach dem Abreißen; danach bleibt es bei 30 min
wlan_sperre = threading.Lock()
_wlan = {"da": None, "weg_seit": 0.0, "versuch": 0, "naechster": 0.0, "laeuft": False}


def _wlan_log(text):
    try:
        alt = []
        if os.path.exists(WLAN_LOG):
            with open(WLAN_LOG, encoding="utf-8", errors="replace") as f:
                alt = f.read().splitlines()[-150:]
        alt.append(time.strftime("%Y-%m-%d %H:%M ") + text)
        with open(WLAN_LOG, "w", encoding="utf-8") as f:
            f.write("\n".join(alt) + "\n")
    except OSError:
        pass


def _wlan_lesen():
    try:
        with open(WLAN_DATEI, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def _wlan_schreiben(d):
    try:
        neu = WLAN_DATEI + ".neu"
        fd = os.open(neu, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
        os.replace(neu, WLAN_DATEI)
        os.chmod(WLAN_DATEI, 0o600)
    except OSError as e:
        print("WLAN-Speicher:", e)


def wlan_merken(ssid, pw):
    if not ssid:
        return
    with wlan_sperre:
        d = _wlan_lesen()
        alt = d.get(ssid) or {}
        if alt.get("pw") != pw:
            _wlan_log("gemerkt: " + ssid)
        d[ssid] = {"pw": pw, "zuletzt": int(time.time())}
        _wlan_schreiben(d)


def wlan_vergessen_speicher(ssid):
    with wlan_sperre:
        d = _wlan_lesen()
        if d.pop(ssid, None) is not None:
            _wlan_schreiben(d)
            _wlan_log("vergessen: " + ssid)


def _nm_wert(text):
    """Ein Wert aus „nmcli -t/-g“: dort sind „:“ und „\\“ mit „\\“ geschützt – zurückverwandeln.
    (Bis 1.4 landete ein Passwort mit „:“ oder „\\“ so verfälscht im eigenen Speicher und wurde jede Minute falsch
    zurückgeschrieben: „Invalid passphrase character“, „802.1X supplicant failed“ – das WLAN ging gar nicht mehr.)"""
    aus, i = [], 0
    while i < len(text):
        if text[i] == "\\" and i + 1 < len(text) and text[i + 1] in ":\\":
            aus.append(text[i + 1])
            i += 2
        else:
            aus.append(text[i])
            i += 1
    return "".join(aus)


def _pw_gueltig(pw):
    """WPA-Passwort: 8–63 druckbare ASCII-Zeichen oder 64 Hex-Ziffern – alles andere lehnt wpa_supplicant ab."""
    if not pw:
        return False
    if len(pw) == 64 and all(c in "0123456789abcdefABCDEF" for c in pw):
        return True
    return 8 <= len(pw) <= 63 and all(32 <= ord(c) < 127 for c in pw)


def _nm_wlan_profile():
    """{Profilname: SSID} aller WLAN-Profile in NetworkManager"""
    c, t = _lauf(["nmcli", "-t", "-f", "NAME,TYPE", "con", "show"], 10)
    profile = {}
    for z in t.splitlines():
        teile = re.split(r"(?<!\\):", z)
        if len(teile) >= 2 and "wireless" in teile[1]:
            name = _nm_wert(teile[0])
            c2, info = _lauf(["nmcli", "-g", "802-11-wireless.ssid,802-11-wireless.mode", "con", "show", "id", name], 8)
            zeilen = info.strip().split("\n")
            if len(zeilen) > 1 and zeilen[1].strip() == "ap":
                continue   # der eigene Hotspot des Zynthian – kein Netz zum Verbinden
            profile[name] = _nm_wert(zeilen[0].strip()) or name
    return profile


def _nm_psk(name):
    """(Passwort, Verschlüsselung) eines Profils – je Feld eine eigene Abfrage, damit nichts verrutscht"""
    c, t = _lauf(["nmcli", "-s", "-g", "802-11-wireless-security.psk", "con", "show", "id", name], 8)
    pw = _nm_wert(t.rstrip("\n")) if c == 0 else ""
    c, km = _lauf(["nmcli", "-g", "802-11-wireless-security.key-mgmt", "con", "show", "id", name], 8)
    return pw, (km.strip() if c == 0 else "")


def _netz_da():
    """Besteht irgendeine Verbindung (LAN oder WLAN)? → Name der Schnittstelle mit Standard-Route, sonst "".
    Liest nur /proc/net/route – kein nmcli, kein Suchen, kostet nichts."""
    try:
        with open(ROUTEN, encoding="ascii", errors="replace") as f:
            next(f, None)
            for z in f:
                t = z.split()
                if len(t) >= 4 and t[1] == "00000000" and t[0] != "lo" and int(t[3], 16) & 1:
                    return t[0]
    except (OSError, ValueError):
        pass
    return ""


def _zs_speicher_da():
    return os.path.exists(ZS_WLAN_SPEICHER)


def _wlan_geraet():
    """(Gerät, Zustand) des WLAN-Adapters laut NetworkManager, z. B. ("wlan0", "disconnected") – eine leichte Abfrage"""
    c, t = _lauf(["nmcli", "-t", "-f", "DEVICE,TYPE,STATE", "dev"], 8)
    for z in t.splitlines():
        teile = z.split(":")
        if len(teile) >= 3 and teile[1] == "wifi":
            return teile[0], teile[2]
    return "", ""


def _wlan_ungueltig_melden(ssid):
    """ein gemerktes, ungültiges Passwort: einmal melden, im Speicher markieren, bis es neu eingegeben wird nicht benutzen"""
    with wlan_sperre:
        d = _wlan_lesen()
        e = d.get(ssid)
        if not isinstance(e, dict) or e.get("ungueltig"):
            return
        e["ungueltig"] = True
        _wlan_schreiben(d)
    _wlan_log("Gemerktes Passwort ist ungültig: " + ssid + " – wird nicht mehr benutzt, bis du es im Menü (WLAN) neu eingibst")


def _profile_reparieren():
    """Nur ohne ZynSimple: fehlende NetworkManager-Profile aus dem eigenen Speicher wieder anlegen (nichts verbinden)."""
    if _zs_speicher_da():
        return
    gemerkt = _wlan_lesen()
    if not gemerkt:
        return
    bekannt = set(_nm_wlan_profile().values())
    for ssid, info in gemerkt.items():
        info = info if isinstance(info, dict) else {}
        pw = info.get("pw", "")
        if ssid in bekannt or info.get("ungueltig"):
            continue
        if pw and not _pw_gueltig(pw):
            _wlan_ungueltig_melden(ssid)
            continue
        befehl = ["nmcli", "con", "add", "type", "wifi", "con-name", ssid, "ifname", "*", "ssid", ssid, "connection.autoconnect", "yes"]
        if pw:
            befehl += ["wifi-sec.key-mgmt", "wpa-psk", "wifi-sec.psk", pw, "wifi-sec.psk-flags", "0"]
        c, t = _lauf(befehl, 15)
        _wlan_log(("Profil wiederhergestellt: " + ssid) if c == 0 else ("Profil wiederherstellen fehlgeschlagen: " + ssid + " – " + t.strip()[:120]))


def _passwort_uebernehmen():
    """Nur ohne ZynSimple, einmal nach jeder neuen Verbindung: das Passwort des gerade aktiven WLAN-Profils merken."""
    if _zs_speicher_da():
        return
    c, t = _lauf(["nmcli", "-t", "-f", "NAME,TYPE", "con", "show", "--active"], 8)
    for z in t.splitlines():
        teile = re.split(r"(?<!\\):", z)
        if len(teile) >= 2 and "wireless" in teile[1]:
            name = _nm_wert(teile[0])
            pw, _ = _nm_psk(name)
            c2, ssid = _lauf(["nmcli", "-g", "802-11-wireless.ssid", "con", "show", "id", name], 8)
            ssid = _nm_wert(ssid.strip()) or name
            if _pw_gueltig(pw) and (_wlan_lesen().get(ssid) or {}).get("pw") != pw:
                wlan_merken(ssid, pw)


def wlan_wiederverbinden(von_hand=False):
    """NetworkManager anstoßen, sich mit einem seiner gespeicherten Netze zu verbinden. Gibt eine kurze Meldung zurück."""
    if _wlan["laeuft"]:
        return "läuft schon"
    _wlan["laeuft"] = True
    try:
        c, radio = _lauf(["nmcli", "radio", "wifi"], 5)
        if "enabled" not in radio:
            if not von_hand:
                return "WLAN ist ausgeschaltet"
            _lauf(["nmcli", "radio", "wifi", "on"], 8)
            time.sleep(2)
        _profile_reparieren()
        geraet, zustand = _wlan_geraet()
        if not geraet:
            return "kein WLAN-Gerät gefunden"
        if zustand.startswith("connecting") or (zustand == "connected" and not von_hand):
            return "NetworkManager ist schon dabei" if zustand.startswith("connecting") else "verbunden"
        if zustand == "connected":
            return "WLAN ist verbunden"
        haenger_merken("info", info="WLAN: Verbindung wird gesucht (" + ("von Hand" if von_hand else "nach Abriss") + ")")
        c, t = _lauf(["nmcli", "dev", "connect", geraet], 45)
        text = (t.strip().splitlines() or [""])[-1][:140]
        _wlan_log(("verbunden" if c == 0 else "keine Verbindung") + (" (von Hand)" if von_hand else "") + (" – " + text if text else ""))
        return "verbunden" if c == 0 else ("keine Verbindung: " + text if text else "keine Verbindung")
    finally:
        _wlan["laeuft"] = False


def _wlan_pruefen(jetzt=None):
    """einmal je Minute: nur /proc/net/route lesen; bei Abriss mit Rückoff NetworkManager anstoßen"""
    jetzt = jetzt or time.time()
    schnitt = _netz_da()
    if schnitt:
        if _wlan["da"] is False:
            _wlan_log("Verbindung wieder da (" + schnitt + ")")
        if _wlan["da"] is not True:
            _passwort_uebernehmen()
        _wlan.update(da=True, weg_seit=0.0, versuch=0, naechster=0.0)
        return
    if _wlan["da"] is not False:          # gerade abgerissen (oder beim Start keine Verbindung)
        _wlan.update(da=False, weg_seit=jetzt, versuch=0, naechster=jetzt + WLAN_PAUSEN[0])
        _wlan_log("keine Verbindung – nächster Versuch in %d min" % (WLAN_PAUSEN[0] // 60))
        return
    if jetzt < _wlan["naechster"]:
        return
    erg = wlan_wiederverbinden()
    _wlan["versuch"] += 1
    pause = WLAN_PAUSEN[min(_wlan["versuch"], len(WLAN_PAUSEN) - 1)]
    _wlan["naechster"] = jetzt + pause
    if erg != "verbunden":
        _wlan_log("nächster Versuch in %d min" % (pause // 60))


def _wlan_wache():
    time.sleep(25)
    while True:
        try:
            _wlan_pruefen()
        except Exception as e:  # nie die Brücke stören
            print("WLAN-Wache:", e)
        time.sleep(60)


def _ton_neu():
    """ALSA-Weg für Chromium neu schreiben (Zynthian/JACK oder Bluetooth) und den Browser neu starten"""
    _lauf(["bash", "-c", "source '%s/ton.sh' && imres_ton_einrichten" % ZYN], 60)
    _lauf(["pkill", "-f", "imres/profil"], 5)   # kiosk.sh startet Chromium von selbst neu


def netz(d):
    if ARGS.test:
        return {"ok": False, "fehler": "Testmodus"}
    a = str(d.get("aktion", ""))
    if a == "wlan_status":
        c, t = _lauf(["nmcli", "-t", "-f", "DEVICE,TYPE,STATE,CONNECTION", "dev"], 8)
        wlan = [z.split(":") for z in t.splitlines() if ":wifi:" in z]
        _, ip = _lauf(["hostname", "-I"], 5)
        return {"ok": c == 0, "wlan": [{"dev": w[0], "status": w[2], "netz": w[3]} for w in wlan if len(w) >= 4], "ip": ip.strip(), "fehler": "" if c == 0 else t.strip()[:200]}
    if a == "wlan_liste":
        # Suchen nur auf Wunsch („Neu suchen“) – bei bestehender Verbindung reicht die Liste, die NetworkManager schon hat
        rescan = "yes" if d.get("suchen") else ("no" if _netz_da() else "auto")
        c, t = _lauf(["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "dev", "wifi", "list", "--rescan", rescan], 25)
        netze, gesehen = [], set()
        for z in t.splitlines():
            teile = re.split(r"(?<!\\):", z)
            if len(teile) < 4 or not teile[1] or teile[1] in gesehen:
                continue
            gesehen.add(teile[1])
            netze.append({"an": teile[0] == "*", "ssid": teile[1].replace("\\:", ":"), "signal": int(teile[2] or 0), "schutz": teile[3]})
        netze.sort(key=lambda x: (-x["an"], -x["signal"]))
        return {"ok": c == 0, "netze": netze[:24], "fehler": "" if c == 0 else t.strip()[:200], "gesucht": rescan != "no"}
    if a == "wlan_neu":
        # „Jetzt neu verbinden“ (Knopf): NetworkManager wählt selbst eines seiner gespeicherten Netze
        erg = wlan_wiederverbinden(von_hand=True)
        return {"ok": erg in ("verbunden", "WLAN ist verbunden"), "meldung": erg}
    if a == "wlan_gespeichert":
        c, t = _lauf(["nmcli", "-t", "-f", "NAME,TYPE,TIMESTAMP-REAL", "con", "show"], 8)
        netze = []
        for z in t.splitlines():
            teile = re.split(r"(?<!\\):", z)
            if len(teile) >= 2 and "wireless" in teile[1]:
                netze.append({"name": teile[0].replace("\\:", ":"), "zuletzt": teile[2].replace("\\:", ":") if len(teile) > 2 else ""})
        gemerkt = _wlan_lesen()
        drin = set()
        for n in netze:
            c2, ssid = _lauf(["nmcli", "-g", "802-11-wireless.ssid", "con", "show", "id", n["name"]], 8)
            n["gesichert"] = (ssid.strip() or n["name"]) in gemerkt
            n["ungueltig"] = bool((gemerkt.get(ssid.strip() or n["name"]) or {}).get("ungueltig"))
            drin.add(ssid.strip() or n["name"])
        for ssid in gemerkt:
            if ssid not in drin:
                netze.append({"name": ssid, "zuletzt": "", "gesichert": True, "nurSpeicher": True,
                              "ungueltig": bool((gemerkt.get(ssid) or {}).get("ungueltig"))})
        return {"ok": c == 0, "netze": netze, "zynsimple": _zs_speicher_da()}
    if a == "wlan_vergessen":
        name = str(d.get("name", ""))[:64]
        if not name:
            return {"ok": False, "fehler": "kein Name"}
        c0, ssid = _lauf(["nmcli", "-g", "802-11-wireless.ssid", "con", "show", "id", name], 8)
        c, t = _lauf(["nmcli", "con", "delete", "id", name], 15)
        wlan_vergessen_speicher(ssid.strip() or name)
        wlan_vergessen_speicher(name)
        return {"ok": c == 0, "meldung": t.strip()[-200:]}
    if a == "wlan_verbinden":
        ssid, pw = str(d.get("ssid", ""))[:64], str(d.get("pw", ""))[:64]
        befehl = ["nmcli", "dev", "wifi", "connect", ssid] + (["password", pw] if pw else [])
        c, t = _lauf(befehl, 45)
        if c == 0:
            # Passwort fest im Profil ablegen (nicht nur für diese Sitzung) und selbst merken
            if pw:
                _lauf(["nmcli", "con", "modify", "id", ssid, "wifi-sec.psk-flags", "0", "wifi-sec.psk", pw, "connection.autoconnect", "yes"], 15)
            wlan_merken(ssid, pw)
        return {"ok": c == 0, "meldung": t.strip()[:240]}
    if a == "bt_liste":
        _lauf(["bluetoothctl", "power", "on"], 8)
        if d.get("suchen"):
            _lauf(["bluetoothctl", "--timeout", "10", "scan", "on"], 16)
        c, t = _lauf(["bluetoothctl", "devices"], 8)
        geraete = []
        for z in t.splitlines():
            m = re.match(r"Device ([0-9A-F:]{17}) (.*)", z.strip())
            if not m:
                continue
            _, info = _lauf(["bluetoothctl", "info", m.group(1)], 6)
            icon = (re.search(r"Icon: (\S+)", info) or [None, ""])[1]
            geraete.append({"mac": m.group(1), "name": m.group(2), "verbunden": "Connected: yes" in info, "gekoppelt": "Paired: yes" in info,
                            "audio": icon.startswith("audio") or "Audio Sink" in info or "0000110b" in info.lower()})
        geraete.sort(key=lambda x: (-x["verbunden"], -x["audio"], -x["gekoppelt"], x["name"]))
        aus = ""
        try:
            with open(AUSGANG_DATEI) as f:
                aus = f.read().strip()
        except OSError:
            pass
        return {"ok": c == 0, "geraete": geraete[:20], "ausgang": aus or "zynthian", "install": dict(bt_install), "fehler": "" if c == 0 else t.strip()[:200]}
    if a == "bt_verbinden":
        mac = str(d.get("mac", ""))
        if not re.match(r"^[0-9A-F:]{17}$", mac):
            return {"ok": False, "meldung": "ungültige Adresse"}
        if not os.path.exists("/usr/bin/bluealsa") and not os.path.exists("/usr/bin/bluealsad"):
            if not bt_install["laeuft"]:
                def inst():
                    bt_install.update(laeuft=True, meldung="Bluetooth-Audio wird installiert …")
                    c2, t2 = _lauf(["apt-get", "install", "-y", "-q", "bluez-alsa-utils"], 600)
                    if c2 != 0:
                        _lauf(["apt-get", "update", "-q"], 300)
                        c2, t2 = _lauf(["apt-get", "install", "-y", "-q", "bluez-alsa-utils"], 600)
                    _lauf(["systemctl", "enable", "--now", "bluealsa"], 30)
                    bt_install.update(laeuft=False, meldung="fertig – jetzt noch einmal verbinden" if c2 == 0 else "Installation fehlgeschlagen (Internet?)")
                threading.Thread(target=inst, daemon=True).start()
            return {"ok": False, "meldung": "Bluetooth-Audio wird erst installiert (einmalig, braucht Internet) – gleich noch einmal versuchen"}
        log = []
        for schritt in (["pair", mac], ["trust", mac], ["connect", mac]):
            c, t = _lauf(["bluetoothctl"] + schritt, 25)
            log.append(t.strip().splitlines()[-1] if t.strip() else "")
        _, info = _lauf(["bluetoothctl", "info", mac], 6)
        if "Connected: yes" not in info:
            return {"ok": False, "meldung": "Verbindung klappt nicht: " + " / ".join(x for x in log if x)[:200]}
        with open(AUSGANG_DATEI, "w") as f:
            f.write("bt:" + mac)
        _ton_neu()
        return {"ok": True, "meldung": "verbunden – der Ton läuft jetzt über Bluetooth"}
    if a == "bt_trennen":
        try:
            with open(AUSGANG_DATEI) as f:
                aus = f.read().strip()
        except OSError:
            aus = ""
        if aus.startswith("bt:"):
            _lauf(["bluetoothctl", "disconnect", aus[3:]], 15)
        try:
            os.remove(AUSGANG_DATEI)
        except OSError:
            pass
        _ton_neu()
        return {"ok": True, "meldung": "Ton wieder über die Zynthian-Ausgänge"}
    return {"ok": False, "fehler": "unbekannt"}


# ---------- 🎧 Bluetooth über ZynSimple: Musik ZUSÄTZLICH an eine Box/Anlage ----------
# Die Arbeit macht ZynSimple (dj/bluetooth.py, ab 10.0): sein Dienst spiegelt alles, was an system:playback_1/2 hängt,
# auf bluetooth:playback_1/2. Barden Beats spielt über das ALSA-Gerät „imres“ in genau diese JACK-Anschlüsse (ton.sh),
# also kommt die Bühne von selbst mit. Jeder Aufruf antwortet mit EINER Zeile JSON; Aktionen laufen im Hintergrund-Faden.
# Seit 1.11 zuerst die gemeinsame Bibliothek (python3 -m zyngemeinsam.bluetooth – gleiche Befehle, gleiche Antworten);
# nur ohne sie (oder mit IMRES_BLUETOOTH, z. B. im Test) das Skript von ZynSimple wie bisher.
BT_SKRIPT = os.environ.get("IMRES_BLUETOOTH", "/zynthian/zynthian-my-data/zynsimple/dj/bluetooth.py")
BT_GEMEINSAM = zg is not None and not os.environ.get("IMRES_BLUETOOTH") and \
    os.path.isfile(os.path.join(os.path.dirname(zg.__file__), "bluetooth.py"))


def _bt_befehl():
    """→ (Befehl als Liste, Umgebung) oder (None, None), wenn es nichts gibt"""
    if BT_GEMEINSAM:
        wurzel = os.path.dirname(os.path.dirname(os.path.abspath(zg.__file__)))
        return [sys.executable or "python3", "-m", "zyngemeinsam.bluetooth"], dict(os.environ, PYTHONPATH=wurzel)
    if os.path.isfile(BT_SKRIPT):
        return [sys.executable or "python3", BT_SKRIPT], None
    return None, None


def _bt_da():
    return _bt_befehl()[0] is not None
BT_FEHLT = "Bluetooth: braucht ZynSimple 10.0"
BT_AKTIONEN = ("suchen", "verbinden", "trennen", "vergessen", "an", "aus", "einrichten")
BT_ZEIT = {"suchen": 45, "verbinden": 90, "einrichten": 1300}
bt_lage = {"laeuft": "", "seit": 0.0, "ergebnis": None, "stand": None, "zeit": 0.0}
bt_sperre = threading.Lock()


def _bt_aufruf(args, zeit=30):
    """bluetooth.py von ZynSimple aufrufen → dict (Fehler stehen in „fehler“)"""
    befehl, umgebung = _bt_befehl()
    if befehl is None:
        return {"fehler": BT_FEHLT, "fehlt": True}
    c, t = _lauf(befehl + [str(a) for a in args], zeit, umgebung=umgebung)
    for z in reversed((t or "").strip().splitlines()):
        z = z.strip()
        if z.startswith("{"):
            try:
                d = json.loads(z)
                if isinstance(d, dict):
                    return d
            except ValueError:
                pass
            break
    if c == 124:
        return {"fehler": "Bluetooth antwortet nicht (Zeitüberschreitung)"}
    return {"fehler": "Bluetooth: unerwartete Antwort " + (t or "").strip()[-160:]}


def _alter_bt_weg():
    """Läuft noch der alte Weg (Chromium direkt an die Box, an JACK vorbei)? Dann käme an system:playback nichts an."""
    try:
        with open(AUSGANG_DATEI) as f:
            return f.read().strip().startswith("bt:")
    except OSError:
        return False


def _bt_stand_holen():
    d = _bt_aufruf(["stand"], 25)
    with bt_sperre:
        bt_lage["stand"], bt_lage["zeit"] = d, time.time()
    return d


def bluetooth_stand():
    """GET /zyn/bluetooth: letzter Stand (höchstens 3 s alt) und die laufende Aufgabe"""
    with bt_sperre:
        laeuft, alt = bt_lage["laeuft"], time.time() - bt_lage["zeit"]
        st = bt_lage["stand"]
    if not laeuft and (st is None or alt > 3):
        st = _bt_stand_holen()
    erg = dict(st or {})
    with bt_sperre:
        erg["aufgabe"] = {"laeuft": bt_lage["laeuft"], "seit": round(time.time() - bt_lage["seit"]) if bt_lage["laeuft"] else 0,
                          "ergebnis": bt_lage["ergebnis"]}
    erg["fehlt"] = not _bt_da()
    erg["gemeinsam"] = BT_GEMEINSAM
    erg["alterWeg"] = _alter_bt_weg()
    erg["auftritt"] = auftritt_an()
    return erg


def _bt_arbeit(was, args):
    d = _bt_aufruf(args, BT_ZEIT.get(was, 30))
    if was in ("verbinden", "an") and not d.get("fehler") and _alter_bt_weg():
        # alter Weg (Chromium direkt an die Box) aus: sonst fehlt die Bühne auf system:playback und beide wollen die Box
        try:
            os.remove(AUSGANG_DATEI)
        except OSError:
            pass
        if not ARGS.test:
            _ton_neu()
    if was == "suchen" and not d.get("fehler"):
        st, d = d, {"ok": True, "text": "✓ Suche fertig – %d Geräte" % len(d.get("geraete") or [])}
        with bt_sperre:
            bt_lage["stand"], bt_lage["zeit"] = st, time.time()
    else:
        _bt_stand_holen()
    with bt_sperre:
        bt_lage["ergebnis"] = {"was": was, "ok": not d.get("fehler"), "text": d.get("text") or "", "fehler": d.get("fehler") or "",
                               "zeit": round(time.time())}
        bt_lage["laeuft"] = ""


def bluetooth_aktion(d):
    """POST /zyn/bluetooth {was, mac}: startet die Aktion im Hintergrund, antwortet sofort"""
    was = str(d.get("was", ""))
    if was not in BT_AKTIONEN:
        return {"ok": False, "fehler": "unbekannte Aktion"}
    if not _bt_da():
        return {"ok": False, "fehler": BT_FEHLT}
    if was == "einrichten" and auftritt_an():
        return {"ok": False, "fehler": "Im Auftritts-Modus wird nichts installiert"}
    args = [was]
    if was in ("verbinden", "vergessen"):
        mac = str(d.get("mac", "")).strip().upper()
        if not re.match(r"^[0-9A-F]{2}(:[0-9A-F]{2}){5}$", mac):
            return {"ok": False, "fehler": "ungültige Geräte-Adresse"}
        args.append(mac)
    if was == "suchen":
        args.append("8")
    with bt_sperre:
        if bt_lage["laeuft"]:
            return {"ok": False, "fehler": "Bluetooth ist noch beschäftigt (" + bt_lage["laeuft"] + ")", "laeuft": bt_lage["laeuft"]}
        bt_lage.update(laeuft=was, seit=time.time(), ergebnis=None)
    threading.Thread(target=_bt_arbeit, args=(was, args), daemon=True, name="bluetooth-" + was).start()
    return {"ok": True, "laeuft": was}


# ---------- Audio: Ausgänge (welche Buchsen) und Pegel der Soundkarte ----------
MONO_DATEI = os.path.normpath(os.path.join(ZYN, "..", "..", "mono"))
AUSGAENGE_DATEI = os.path.normpath(os.path.join(ZYN, "..", "..", "ausgaenge"))  # z. B. "1,2 3,4"


def _karte():
    """die Soundkarte des Zynthian (nicht HDMI)"""
    c, t = _lauf(["aplay", "-l"], 5)
    for z in t.splitlines():
        m = re.match(r"card (\d+): (\S+) \[(.*?)\]", z)
        if m and "hdmi" not in z.lower():
            return m.group(1), m.group(3)
    return "0", "?"


def _regler_lesen(karte):
    c, t = _lauf(["amixer", "-c", karte, "scontents"], 8)
    regler, akt = [], None
    for z in t.splitlines():
        m = re.match(r"Simple mixer control '(.*)',(\d+)", z)
        if m:
            akt = {"name": m.group(1), "idx": int(m.group(2)), "caps": "", "p": None, "c": None, "an": None, "aufnahme": None}
            regler.append(akt)
            continue
        if not akt:
            continue
        z = z.strip()
        if z.startswith("Capabilities:"):
            akt["caps"] = z[13:].strip()
        elif ":" in z and "[" in z:
            pct = re.search(r"\[(\d+)%\]", z)
            if " Playback " in " " + z and pct and akt["p"] is None:
                akt["p"] = int(pct.group(1))
            if " Capture " in " " + z and pct and akt["c"] is None:
                akt["c"] = int(pct.group(1))
            if "[on]" in z or "[off]" in z:
                if "Capture" in z:
                    akt["aufnahme"] = "[on]" in z
                else:
                    akt["an"] = "[on]" in z
    return [r for r in regler if r["p"] is not None or r["c"] is not None or r["an"] is not None or r["aufnahme"] is not None]


def ausgaenge_lesen():
    try:
        with open(AUSGAENGE_DATEI) as f:
            paare = f.read().split()
        return [x for x in paare if re.match(r"^\d+,\d+$", x)] or ["1,2"]
    except OSError:
        return ["1,2"]


def ausgaenge_verbinden():
    """verbindet den Ton von Imres (ALSA-JACK-Brücke) mit den gewählten Ausgangsbuchsen"""
    paare = ausgaenge_lesen()
    c, t = _lauf(["jack_lsp"], 5)
    if c != 0:
        return
    alle = t.splitlines()
    quellen = sorted(p for p in alle if re.match(r"alsa-jack\.jackP\.\d+\.\d+:out_00[01]$", p))
    ziele = [p for p in alle if p.startswith("system:playback_")]
    if not quellen:
        return
    _, verb = _lauf(["jack_lsp", "-c"], 5)   # jack_lsp nimmt nur einen Filter – darum alle Verbindungen lesen
    besteht, q = set(), None
    for z in verb.splitlines():
        if not z[:1].isspace():
            q = z.strip()
        elif q in quellen:
            besteht.add((q, z.strip()))
    for qu in quellen:
        kanal = int(qu[-1])  # 0 = links, 1 = rechts
        soll = set("system:playback_%s" % p.split(",")[kanal] for p in paare)
        for ziel in ziele:
            if ziel in soll and (qu, ziel) not in besteht:
                _lauf(["jack_connect", qu, ziel], 5)
            elif ziel not in soll and (qu, ziel) in besteht:
                _lauf(["jack_disconnect", qu, ziel], 5)


def _ausgang_schleife():
    while True:
        try:
            ausgaenge_verbinden()
        except Exception:
            pass
        time.sleep(3)


def audio(d):
    if ARGS.test:
        return {"ok": False, "fehler": "Testmodus"}
    karte, name = _karte()
    a = str(d.get("aktion", "info"))
    if a == "ausgaenge":
        paare = [x for x in (d.get("paare") or []) if re.match(r"^\d+,\d+$", str(x))] or ["1,2"]
        with open(AUSGAENGE_DATEI, "w") as f:
            f.write(" ".join(paare))
        ausgaenge_verbinden()
    elif a == "mono":
        with open(MONO_DATEI, "w") as f:
            f.write("1" if d.get("an") else "0")
        threading.Thread(target=_ton_neu, daemon=True).start()
    elif a == "regler":
        nm = str(d.get("name", ""))[:60]
        art = "capture" if d.get("art") == "c" else "playback"
        if "wert" in d:
            _lauf(["amixer", "-c", karte, "sset", nm, art, "%d%%" % max(0, min(100, int(d.get("wert", 0))))], 5)
        if d.get("schalten"):
            _lauf(["amixer", "-c", karte, "sset", nm, art if art == "capture" else "playback", "toggle"], 5)
        _lauf(["alsactl", "store"], 10)
    c, t = _lauf(["jack_lsp"], 5)
    ports = [p for p in t.splitlines() if p.startswith("system:playback_")]
    eing = [p for p in t.splitlines() if p.startswith("system:capture_")]
    return {"ok": True, "karte": name, "ausgaenge": len(ports), "eingaenge": len(eing), "paare": ausgaenge_lesen(), "regler": _regler_lesen(karte), "mono": _mono_an()}


def _mono_an():
    try:
        with open(MONO_DATEI) as f:
            return f.read().strip() == "1"
    except OSError:
        return False


SICHER_DIR = os.path.normpath(os.path.join(ZYN, "..", "..", "sicherung"))
if ARGS.test:          # Testlauf: Sicherungen nie neben dem Repo ablegen (die Seite spielt sie sonst beim nächsten Test zurück)
    SICHER_DIR = os.path.join(os.path.dirname(os.path.abspath(OPT_DATEI)), "sicherung")


def sicherung(d):
    """Pult-Einstellungen (Belegung, Favoriten, Sets, Mischungen …) als Datei auf der SD-Karte"""
    os.makedirs(SICHER_DIR, exist_ok=True)
    a = str(d.get("aktion", "liste"))
    if a == "speichern":
        daten = d.get("daten")
        if not isinstance(daten, dict) or not daten:
            return {"ok": False, "fehler": "leer"}
        name = "auto.json" if d.get("auto") else time.strftime("pult-%Y%m%d-%H%M%S.json")
        tmp = os.path.join(SICHER_DIR, name + ".neu")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"zeit": time.time(), "daten": daten}, f, ensure_ascii=False)
        os.replace(tmp, os.path.join(SICHER_DIR, name))
        # von Hand gesicherte: die letzten 12 behalten
        alt = sorted(x for x in os.listdir(SICHER_DIR) if x.startswith("pult-") and x.endswith(".json"))
        for x in alt[:-12]:
            try:
                os.remove(os.path.join(SICHER_DIR, x))
            except OSError:
                pass
        return {"ok": True, "name": name}
    if a == "laden":
        name = os.path.basename(str(d.get("name", "auto.json")))
        try:
            with open(os.path.join(SICHER_DIR, name), encoding="utf-8") as f:
                return {"ok": True, "name": name, **json.load(f)}
        except (OSError, ValueError):
            return {"ok": False, "fehler": "nicht gefunden"}
    liste = []
    for x in sorted(os.listdir(SICHER_DIR), reverse=True):
        if x.endswith(".json"):
            st = os.stat(os.path.join(SICHER_DIR, x))
            liste.append({"name": x, "zeit": st.st_mtime, "kb": round(st.st_size / 1024)})
    return {"ok": True, "liste": liste}


def clock_tick():
    """jede MIDI-Clock (DIN oder USB): Leiste „Takt kommt“ und Bühnen-Check (zählt 3 s)"""
    MIDI_CLOCK["zeit"] = time.monotonic()
    c = _check["c"]
    if c is not None and c.laeuft:
        c.takt_tick()


def check_note(anschluss, m):
    c = _check["c"]
    if c is not None and c.laeuft:
        c.note_gesehen(anschluss, m)


def usb_gesehen(anschluss, b):
    """MIDI von einem USB-Gerät gesehen – Lämpchen im MIDI-Weg (nur Speicher) und Bühnen-Check"""
    if not b:
        return
    zg_mw.aktivitaet(anschluss, b)
    if b[0] == 0xF8:
        zg_zu.melden("clock", time.time())
    else:
        check_note(anschluss, b)


def _mw_wache():
    """Hintergrund (alle 2 s, kostet fast nichts): MIDI-Weg geändert (auch von Zentrale oder Mischpult)? → OPT und Seite.
    Solange die Bühne läuft, die Lämpchen für die anderen Programme nach /tmp (höchstens 1×/s, nur Arbeitsspeicher)."""
    while True:
        time.sleep(2)
        try:
            mw_abgleich()
            if zg_mw is not None and buehne_laeuft():
                zg_mw.aktivitaet_schreiben("barden")
        except Exception as e:
            print("MIDI-Weg-Wache:", e, flush=True)


def thru_kanaele():
    """(Kanal rein, Kanal raus) für MIDI-Thru aus den Optionen"""
    return OPT.get("thruKanalEin", 0), OPT.get("thruKanalAus", 0)


def main():
    # Bricht die Brücke hart ab, stehen die Stapel aller Fäden im Protokoll (journalctl -u imres-bruecke – der Dauertest
    # holt es sich seit ZynSimple 11.56). Jeder Start steht mit Zeit darin, damit man Neustarts sieht.
    try:
        import faulthandler
        faulthandler.enable(all_threads=True)
    except Exception:
        pass
    try:
        with open(os.path.join(ZYN, "VERSION"), encoding="utf-8") as f:
            _v = f.read().strip()
    except OSError:
        _v = "?"
    print(f"Brücke gestartet (PID {os.getpid()}, Barden Beats {_v})", flush=True)
    if not os.path.isdir(SEITE):
        print("Seite nicht gefunden:", SEITE)
    global takt, din
    if imres_midi and not ARGS.kein_midi:
        # DIN-Buchse direkt: nur solange die Bühne läuft, danach wieder zu (die Tekk-Maschine braucht sie)
        mw_abgleich(melden=False)
        if zg_midi is not None and hasattr(zg_midi, "DinLeser"):
            # gemeinsamer DIN-Leser der Bibliothek (Thru aus dem MIDI-Weg, Lämpchen für Zentrale und andere Programme)
            din = imres_midi.DinGemeinsam(zg_midi, zg_mw, midi_ereignis, buehne_laeuft, tick=clock_tick,
                                          note=lambda m: check_note("din", m))
        else:
            din = imres_midi.DinBuchse(midi_ereignis, buehne_laeuft, thru=lambda: bool(OPT.get("midiThru", True)),
                                       kanaele=thru_kanaele)
        din.start()
        atexit.register(din.beenden)
        # beim Beenden des Dienstes (SIGTERM) sauber über atexit schließen
        try:
            signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
        except (ValueError, OSError):
            pass
        imres_midi.MidiEin(midi_ereignis, buehne_laeuft, weiter=din.usb_weiter, tick=clock_tick,
                           gesehen=usb_gesehen if zg_mw is not None else None).start()
        takt = imres_midi.MidiTakt()
        takt.din = din
        takt.an = OPT.get("takt") == "master"
        takt.start()
        global noten
        try:
            noten = imres_midi.MidiNoten()
            noten.start()
        except Exception as e:
            print("Begleitung nicht verfügbar:", e)
    if not ARGS.test:
        threading.Thread(target=_ausgang_schleife, daemon=True).start()
        threading.Thread(target=_wlan_wache, daemon=True).start()
        threading.Thread(target=_hg_xruns, daemon=True).start()
        threading.Thread(target=_seiten_waechter, daemon=True, name="seiten-waechter").start()
    _hg_laden()
    threading.Thread(target=_aufnahme_wache, daemon=True, name="aufnahme-wache").start()
    threading.Thread(target=_hg_system, daemon=True).start()
    threading.Thread(target=_mw_wache, daemon=True, name="midiweg").start()
    if zg_pr is not None:
        threading.Thread(target=_probe_faden, daemon=True, name="zg-probe").start()
    if not ARGS.test or os.environ.get("IMRES_HOEREN_IMMER"):
        if not ARGS.test:
            # ein verwaister Hör-Dienst der vorigen Brücke (Absturz) beendet sich selbst – zur Sicherheit auch hier
            try:
                subprocess.run(["pkill", "-f", "imres_hoeren.py --sock " + HOEREN_BRUECKE], timeout=5)
            except (OSError, subprocess.SubprocessError) as e:      # fehlt pkill oder hängt es, startet die Brücke trotzdem
                print("pkill (alter Hör-Dienst):", e, flush=True)
        threading.Thread(target=_hoeren_empfang, daemon=True, name="hoeren-empfang").start()
        threading.Thread(target=_hoeren_waechter, daemon=True, name="hoeren-waechter").start()
        atexit.register(hoeren_beenden)
    srv = ThreadingHTTPServer(("0.0.0.0", ARGS.port), Handler)
    srv.daemon_threads = True
    print("Imres-Brücke auf Port", ARGS.port, "– Seite:", SEITE)
    srv.serve_forever()


if __name__ == "__main__":
    main()
