#!/usr/bin/env python3
"""Barden Beats – Hör-Dienst: hört am Eingang des Zynthian mit und meldet erkannte Sätze an die Brücke.

Läuft als Kindprozess der Brücke (imres-bruecke.py), nie im Ton-Programm: gedrosselt (nice 15, ein Kern), und Vosk
bekommt nur Ton, wenn das Pegel-Tor offen ist (jemand spricht) oder die Sprechtaste (REC) gehalten wird.
Stille kostet so fast nichts; ein Dauerton (Kulisse, Synth) schließt das Tor nach ein paar Sekunden wieder.

Nachrichten sind JSON-Datagramme über Unix-Sockets, nie blockierend (eine verlorene Meldung ist besser als ein Hänger).
  rein  (--ein):  grammatik{woerter} · modus{wert: dauernd|halten|aus} · halten · los{verwerfen?} · frei{an} ·
                  tor{ruhe_db, sprache_db} · ende
  raus  (--sock): teil{text} · satz{text, woerter[{word,conf,start,end}], pegel, frei, halten} · pegel{db} ·
                  zustand{hoert, last, fehler}
Zum Testen ohne JACK und ohne Modell: --datei probe.wav (läuft 4× so schnell wie echt) und --attrappe."""
import argparse
import collections
import json
import os
import socket
import sys
import threading
import time
import wave

import numpy as np

RATE = 16000
BLOCK = 1600                  # 100 ms bei 16 kHz
VORLAUF_MS, NACHLAUF_MS = 300, 600
NACHLAUF_TASTE_MS = 300       # nach dem Loslassen der Sprechtaste noch kurz weiter hören
HALTEN_MAX_S = float(os.environ.get("IMRES_HALTEN_MAX", "30"))   # geht „los“ verloren (Seite neu geladen …): nach 30 s von selbst los
ABSTAND_DB = 10.0             # Tor öffnet so weit über dem Ruhepegel …
SCHLIESS_DB = 3.0             # … und schließt erst darunter (minus dieser Spanne)
TAU_ZU, TAU_AUF = 2.0, 4.0    # Ruhepegel folgt dem Eingang: schnell bei Stille, langsam bei offenem Tor (Dauerton)
TEIL_ABSTAND = 0.35           # Zwischenstände höchstens so oft
VERLAUF_S = 3.0               # Ruhepegel bei geschlossenem Tor = 90. Perzentil der letzten 3 s (Musik mit Kick zählt als „Ruhe“)
MAX_OFFEN_S = 8.0             # länger am Stück offen ist keine Sprache, sondern Musik: schließen und den Pegel als Ruhe nehmen
LAST_GRENZE, LAST_DAUER = 0.6, 30.0


def pegel_db(block):
    x = np.asarray(block, dtype=np.float32)
    if block.dtype == np.int16:
        x = x / 32768.0
    if not len(x):
        return -120.0
    return float(10 * np.log10(float(np.mean(x * x)) + 1e-12))


def herunterrechnen(block, rate_ein=48000):
    """Ton (float oder int16, beliebige Rate) → 16 kHz int16. Einfacher Tiefpass (gleitender Mittelwert über das
    Verhältnis) und dann jedes n-te Sample – für Sprache genau genug und billig."""
    x = np.asarray(block, dtype=np.float32)
    if block.dtype == np.int16:
        x = x / 32768.0
    n = max(1, int(round(rate_ein / RATE)))
    if n > 1:
        laenge = len(x) - len(x) % n
        x = x[:laenge].reshape(-1, n).mean(axis=1)
    return (np.clip(x, -1.0, 1.0) * 32767).astype(np.int16)


class Tor:
    """Pegel-Tor: lässt nur Ton durch, wenn jemand spricht. fuettern(block, jetzt) → (teile, ende):
    teile = was an den Erkenner geht (beim Öffnen mit Vorlauf), ende = ein Abschnitt ist gerade zu Ende."""

    def __init__(self, vorlauf_ms=VORLAUF_MS, nachlauf_ms=NACHLAUF_MS):
        self.vorlauf_s = vorlauf_ms / 1000.0
        self.nachlauf_s = nachlauf_ms / 1000.0
        self.ruhe_db = None
        self.abstand_db = ABSTAND_DB
        self.offen = False
        self.leise_seit = None
        self.zuletzt = None
        self.vorlauf = collections.deque()
        self.vorlauf_n = 0
        self.verlauf = collections.deque(maxlen=int(VERLAUF_S * 10))     # nur bei geschlossenem Tor: was „Ruhe“ ist
        self.offen_verlauf = collections.deque(maxlen=int(VERLAUF_S * 10))  # bei offenem Tor (wird Ruhe, falls es Musik war)
        self.offen_seit = None

    def setzen(self, ruhe_db, sprache_db):
        """Werte aus der Einhör-Runde: Ruhepegel und Abstand zur eigenen Sprechlautstärke"""
        self.ruhe_db = float(ruhe_db)
        self.abstand_db = max(6.0, min(25.0, 0.35 * (float(sprache_db) - float(ruhe_db))))

    def fuettern(self, block, jetzt):
        db = pegel_db(block)
        dt = 0.1 if self.zuletzt is None else max(0.0, min(1.0, jetzt - self.zuletzt))
        self.zuletzt = jetzt
        if self.ruhe_db is None:
            self.ruhe_db = db
        if not self.offen:
            if len(self.verlauf) >= 10:
                # Ruhe = was in den letzten 3 s fast immer da war – rhythmische Musik (Kick, Fläche) öffnet so nicht
                self.ruhe_db = float(np.percentile(np.fromiter(self.verlauf, dtype=float), 90))
            else:
                self.ruhe_db += (db - self.ruhe_db) * min(1.0, dt / TAU_ZU)
            self.verlauf.append(db)
            if db > self.ruhe_db + self.abstand_db:
                self.offen = True
                self.offen_seit = jetzt
                self.offen_verlauf.clear()
                self.leise_seit = None
                teile = list(self.vorlauf) + [block]
                self.vorlauf.clear()
                self.vorlauf_n = 0
                return teile, False
            self.vorlauf.append(block)
            self.vorlauf_n += len(block)
            while self.vorlauf and self.vorlauf_n - len(self.vorlauf[0]) >= self.vorlauf_s * RATE:
                self.vorlauf_n -= len(self.vorlauf.popleft())
            return [], False
        self.ruhe_db += (db - self.ruhe_db) * min(1.0, dt / TAU_AUF)
        self.offen_verlauf.append(db)
        if jetzt - (self.offen_seit if self.offen_seit is not None else jetzt) >= MAX_OFFEN_S:
            # 8 s ohne Pause: Musik, keine Sprache – zu, und dieser Pegel gilt ab jetzt als Ruhe
            self.offen = False
            self.leise_seit = None
            self.verlauf.clear()
            self.verlauf.extend(self.offen_verlauf)
            self.ruhe_db = max(self.ruhe_db, float(np.percentile(np.fromiter(self.verlauf, dtype=float), 90)))
            return [block], True
        if db < self.ruhe_db + self.abstand_db - SCHLIESS_DB:
            if self.leise_seit is None:
                self.leise_seit = jetzt
            if jetzt - self.leise_seit >= self.nachlauf_s - 1e-6:
                self.offen = False
                self.leise_seit = None
                return [block], True
        else:
            self.leise_seit = None
        return [block], False


class Lastwache:
    """Last-Not: ist das ganze Gerät fast voll ausgelastet, pausiert das Erkennen (der Ton hat Vorrang).
    Aus bei über 90 % aller Kerne (1-Minuten-Last), wieder an erst unter 70 %."""

    def __init__(self, kerne=None):
        self.kerne = kerne or os.cpu_count() or 4
        self.pausiert = False

    def pruefen(self, last):
        if not self.pausiert and last > 0.9 * self.kerne:
            self.pausiert = True
        elif self.pausiert and last < 0.7 * self.kerne:
            self.pausiert = False
        return self.pausiert


def systemlast():
    fest = os.environ.get("IMRES_LAST_FEST")       # nur Tests
    if fest:
        return float(fest)
    try:
        return os.getloadavg()[0]
    except OSError:
        return 0.0


class Erkenner:
    """Vosk mit Grammatik (Stichwörter + Füllwörter + [unk]) und bei Bedarf ein freier Erkenner (Anlernen).
    Ohne Vosk (--attrappe) meldet er je Abschnitt „attrappe“."""

    def __init__(self, modell_ordner, attrappe=False):
        self.attrappe = attrappe or not modell_ordner
        self.modell = None
        self.grammatik = None
        self.mit = None
        self.frei = None
        self.frei_an = False
        self.ton = False
        if not self.attrappe:
            import vosk  # erst hier: nur der Hör-Dienst braucht es
            vosk.SetLogLevel(-1)
            self.vosk = vosk
            self.modell = vosk.Model(modell_ordner)
            self.neu()

    def neu(self):
        if self.attrappe:
            return
        if self.grammatik:
            self.mit = self.vosk.KaldiRecognizer(self.modell, RATE, json.dumps(self.grammatik, ensure_ascii=False))
        else:
            self.mit = self.vosk.KaldiRecognizer(self.modell, RATE)
        self.mit.SetWords(True)
        if self.frei_an and self.frei is None:
            self.frei = self.vosk.KaldiRecognizer(self.modell, RATE)
            self.frei.SetWords(True)

    def setze_grammatik(self, woerter):
        self.grammatik = [str(w) for w in woerter][:6000] or None
        self.neu()

    def setze_frei(self, an):
        self.frei_an = bool(an)
        if not an:
            self.frei = None
        self.neu()

    def fuettern(self, teile):
        """→ Liste von (text, woerter, frei) für Sätze, die mitten im Abschnitt fertig wurden, und den Zwischenstand"""
        raus = []
        teil = ""
        for t in teile:
            self.ton = True
            if self.attrappe:
                continue
            daten = t.tobytes()
            if self.mit.AcceptWaveform(daten):
                raus.append(self._satz(self.mit.Result(), False))
            else:
                teil = json.loads(self.mit.PartialResult()).get("partial", "")
            if self.frei is not None and self.frei.AcceptWaveform(daten):
                raus.append(self._satz(self.frei.Result(), True))
        return [r for r in raus if r[0]], teil

    def abschliessen(self):
        if self.attrappe:
            war = self.ton
            self.ton = False
            return [("attrappe", [{"word": "attrappe", "conf": 1.0}], False)] if war else []
        self.ton = False
        raus = [self._satz(self.mit.FinalResult(), False)]
        if self.frei is not None:
            raus.append(self._satz(self.frei.FinalResult(), True))
        return [r for r in raus if r[0]]

    def verwerfen(self):
        self.ton = False
        if not self.attrappe:
            self.mit.Reset()
            if self.frei is not None:
                self.frei.Reset()

    @staticmethod
    def _satz(roh, frei):
        try:
            d = json.loads(roh)
        except ValueError:
            return ("", [], frei)
        woerter = [{"word": w.get("word", ""), "conf": round(float(w.get("conf", 1.0)), 3),
                    "start": round(float(w.get("start", 0)), 2), "end": round(float(w.get("end", 0)), 2)}
                   for w in d.get("result", []) if w.get("word") and w.get("word") != "[unk]"]
        text = " ".join(w for w in d.get("text", "").replace("[unk]", " ").split())
        return (text, woerter, frei)


class Dienst:
    def __init__(self, args):
        self.args = args
        self.raus = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
        self.raus.setblocking(False)
        self.ein = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
        try:
            os.unlink(args.ein)
        except OSError:
            pass
        self.ein.bind(args.ein)
        self.ein.setblocking(False)
        self.modus = args.modus
        self.tor = Tor()
        self.erkenner = Erkenner(args.modell, args.attrappe)
        self.puffer = collections.deque(maxlen=400)       # Ringpuffer: 16-kHz-Blöcke aus dem Eingang
        self.rest = np.zeros(0, dtype=np.int16)
        self.halten = False
        self.halten_bis = None                             # Nachlauf nach dem Loslassen
        self.halten_ab = 0.0
        self.halten_vorlauf = collections.deque(maxlen=4)  # die letzten 300 ms auch beim Halten mitnehmen
        self.laeuft = True
        self.letzter_teil = 0.0
        self.last = 0.0
        self.last_ueber = None
        self.last_unter = None
        self.drosseln = False
        self.eltern = os.getppid()                         # Brücke weg (Absturz, Neustart) → selbst beenden
        self.eltern_t = 0.0
        self.zaehler = 0
        self.fehler = None
        self.pegel_an = False
        self.zuletzt_zustand = 0.0
        self.uhr = 0.0                                     # Ton-Uhr: 0,1 s je Block (nicht die Wanduhr – Blöcke kommen schubweise)
        self.lastwache = Lastwache()
        self.last_geprueft = 0.0

    # ---------- raus ----------
    def melden(self, nachricht):
        try:
            self.raus.sendto(json.dumps(nachricht, ensure_ascii=False).encode("utf-8"), self.args.sock)
        except OSError:
            pass  # Brücke weg oder voll: lieber verlieren als warten

    def zustand(self):
        self.melden({"art": "zustand", "hoert": self.tor.offen or self.halten, "last": round(self.last, 3),
                     "fehler": self.fehler, "modus": self.modus})

    # ---------- rein ----------
    def befehle(self):
        while True:
            try:
                d = json.loads(self.ein.recv(1 << 20).decode("utf-8"))
            except BlockingIOError:
                return
            except (OSError, ValueError):
                return
            art = d.get("art")
            if art == "ende":
                self.laeuft = False
            elif art == "grammatik" and isinstance(d.get("woerter"), list):
                self.erkenner.setze_grammatik(d["woerter"])
            elif art == "modus" and d.get("wert") in ("dauernd", "halten", "aus"):
                self.modus = d["wert"]
            elif art == "halten":
                if not self.halten:
                    self.halten = True
                    self.halten_ab = time.monotonic()
                    self.halten_bis = None
                    self.erkenner.verwerfen()
                    vor = list(self.halten_vorlauf)
                    self.halten_vorlauf.clear()
                    self.weitergeben(vor, False, halten=True)
                    self.zustand()
            elif art == "los":
                if d.get("verwerfen"):
                    self.halten = False
                    self.halten_bis = None
                    self.erkenner.verwerfen()
                elif self.halten:
                    self.halten_bis = time.monotonic() + NACHLAUF_TASTE_MS / 1000.0
            elif art == "frei":
                self.erkenner.setze_frei(d.get("an"))
            elif art == "pegel":
                self.pegel_an = bool(d.get("an"))
            elif art == "tor" and "ruhe_db" in d and "sprache_db" in d:
                self.tor.setzen(d["ruhe_db"], d["sprache_db"])

    # ---------- Ton ----------
    def weitergeben(self, teile, ende, halten=False):
        if self.drosseln and ende:
            self.zaehler += 1
        saetze, teil = self.erkenner.fuettern(teile) if teile else ([], "")
        if ende:
            saetze += self.erkenner.abschliessen()
        jetzt = time.monotonic()
        if teil and jetzt - self.letzter_teil > TEIL_ABSTAND:
            self.letzter_teil = jetzt
            self.melden({"art": "teil", "text": teil})
        if self.drosseln and self.zaehler % 2:
            return  # gedrosselt: nur jeden zweiten Abschnitt auswerten
        for text, woerter, frei in saetze:
            self.melden({"art": "satz", "text": text, "woerter": woerter, "pegel": round(pegel_db(teile[-1]) if teile else -120.0, 1),
                         "frei": frei, "halten": bool(halten or self.halten)})

    def block(self, b, jetzt):
        if self.pegel_an:
            self.melden({"art": "pegel", "db": round(pegel_db(b), 1)})
        if self.halten and self.halten_bis is None and time.monotonic() - self.halten_ab > HALTEN_MAX_S:
            self.halten_bis = time.monotonic()      # „los“ kam nie an: wie Loslassen behandeln
        if self.halten:
            self.weitergeben([b], False, halten=True)
            if self.halten_bis is not None and time.monotonic() >= self.halten_bis:
                self.halten = False
                self.halten_bis = None
                self.weitergeben([], True, halten=True)
                self.zustand()
            return
        self.halten_vorlauf.append(b)
        if self.modus != "dauernd":
            self.tor.fuettern(b, jetzt)   # Ruhepegel weiter lernen, aber nichts erkennen
            return
        war = self.tor.offen
        teile, ende = self.tor.fuettern(b, jetzt)
        if teile:
            self.weitergeben(teile, ende)
        if war != self.tor.offen:
            self.zustand()

    def eingang(self, roh, rate):
        """Ton aus JACK oder der Datei: herunterrechnen und in 100-ms-Blöcke schneiden"""
        x = np.concatenate([self.rest, herunterrechnen(roh, rate)])
        n = len(x) - len(x) % BLOCK
        for i in range(0, n, BLOCK):
            self.puffer.append(x[i:i + BLOCK])
        self.rest = x[n:]

    def lastmessen(self, t_wand, t_cpu, jetzt=None):
        self.last = t_cpu / max(1e-3, t_wand)
        jetzt = time.monotonic() if jetzt is None else jetzt
        if self.last > LAST_GRENZE:
            self.last_unter = None
            self.last_ueber = self.last_ueber if self.last_ueber is not None else jetzt
            if not self.drosseln and jetzt - self.last_ueber > LAST_DAUER:
                self.drosseln = True
                self.fehler = "drosselt"
                self.zustand()
        else:
            self.last_ueber = None
            self.last_unter = self.last_unter if self.last_unter is not None else jetzt
            if self.drosseln and jetzt - self.last_unter > LAST_DAUER:
                # 30 s wieder ruhig: Drosselung und Meldung verschwinden von selbst
                self.drosseln = False
                if self.fehler == "drosselt":
                    self.fehler = None
                self.zustand()

    def schleife(self):
        wand0, cpu0 = time.monotonic(), time.process_time()
        while self.laeuft:
            self.befehle()
            arbeit = False
            jetzt0 = time.monotonic()
            if jetzt0 - self.last_geprueft > 2.0 or not self.last_geprueft:
                self.last_geprueft = jetzt0
                war = self.lastwache.pausiert
                if self.lastwache.pruefen(systemlast()) != war:
                    self.fehler = "Last" if self.lastwache.pausiert else (None if self.fehler == "Last" else self.fehler)
                    if self.lastwache.pausiert:
                        self.erkenner.verwerfen()
                    self.zustand()
            if self.lastwache.pausiert:
                self.puffer.clear()          # Last-Not: nichts erkennen, nur weiter messen
            while self.puffer:
                b = self.puffer.popleft()
                self.uhr += len(b) / RATE
                self.block(b, self.uhr)
                arbeit = True
            jetzt = time.monotonic()
            if self.halten and self.halten_bis is not None and jetzt >= self.halten_bis and not arbeit:
                self.halten = False
                self.halten_bis = None
                self.weitergeben([], True, halten=True)
                self.zustand()
            if jetzt - wand0 >= 1.0:
                self.lastmessen(jetzt - wand0, time.process_time() - cpu0)
                wand0, cpu0 = jetzt, time.process_time()
            if jetzt - self.eltern_t > 1.0:
                self.eltern_t = jetzt
                if os.getppid() != self.eltern:
                    self.laeuft = False                # verwaist (Brücke weg): die neue Brücke startet einen eigenen Hör-Dienst
            if jetzt - self.zuletzt_zustand > 5:
                self.zuletzt_zustand = jetzt
                self.zustand()
            if not arbeit:
                time.sleep(0.02)

    # ---------- Quellen ----------
    def aus_datei(self, pfad):
        """Test-Quelle: kurze Gnadenfrist für Befehle, dann viermal so schnell wie echt"""
        with wave.open(pfad, "rb") as w:
            rate, kanaele = w.getframerate(), w.getnchannels()
            roh = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        if kanaele > 1:
            roh = roh.reshape(-1, kanaele)[:, 0].copy()

        def lauf():
            time.sleep(0.3)
            ab = time.monotonic()
            while getattr(self.args, "warte_grammatik", False) and not self.erkenner.grammatik and time.monotonic() - ab < 30 and self.laeuft:
                time.sleep(0.1)
            schritt = int(rate * 0.1)
            for i in range(0, len(roh), schritt):
                if not self.laeuft:
                    return
                self.eingang(roh[i:i + schritt], rate)
                time.sleep(0.1 if self.args.echtzeit else 0.025)
        threading.Thread(target=lauf, daemon=True).start()

    def aus_jack(self, port):
        import jack  # erst hier: Tests laufen ohne JACK
        client = jack.Client("imres-hoeren", no_start_server=True)
        ein = client.inports.register("ein")
        rate = client.samplerate
        # Ring aus vorab angelegten Puffern: der JACK-Faden kopiert nur hinein (kein Anlegen von Speicher, kein Warten)
        RING = 256
        ring = np.zeros((RING, max(client.blocksize, 64)), dtype=np.float32)
        stand = {"schreib": 0, "lies": 0, "n": client.blocksize}

        @client.set_process_callback
        def verarbeiten(frames):  # im JACK-Faden: nur kopieren, sonst nichts
            i = stand["schreib"] % RING
            ring[i, :frames] = ein.get_array()
            stand["n"] = frames
            stand["schreib"] += 1

        @client.set_shutdown_callback
        def weg(status, grund):
            self.fehler = "JACK weg"
            self.laeuft = False

        client.activate()
        quellen = [port] if port else []
        if not quellen:
            quellen = [p.name for p in client.get_ports(is_audio=True, is_output=True, is_physical=True)][:1]
        for q in quellen:
            try:
                client.connect(q, ein)
            except jack.JackError:
                self.fehler = "Eingang %s fehlt" % q
        if not quellen:
            self.fehler = "kein Eingang"

        def umfuellen():
            while self.laeuft:
                if stand["schreib"] - stand["lies"] > RING:      # zu langsam gewesen: Altes verwerfen statt zu stocken
                    stand["lies"] = stand["schreib"] - RING // 2
                while stand["lies"] < stand["schreib"]:
                    self.eingang(ring[stand["lies"] % RING, :stand["n"]].copy(), rate)
                    stand["lies"] += 1
                time.sleep(0.02)
        threading.Thread(target=umfuellen, daemon=True).start()
        return client


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sock", required=True)
    ap.add_argument("--ein", required=True)
    ap.add_argument("--modell", default="")
    ap.add_argument("--port", default="")
    ap.add_argument("--datei", default="")
    ap.add_argument("--attrappe", action="store_true")
    ap.add_argument("--echtzeit", action="store_true", help="Test-Datei in echter Geschwindigkeit (Messen)")
    ap.add_argument("--warte-grammatik", action="store_true", help="Test-Datei erst abspielen, wenn eine Grammatik da ist")
    ap.add_argument("--modus", default="dauernd", choices=("dauernd", "halten", "aus"))
    args = ap.parse_args()
    # gedrosselt: der Ton hat Vorrang. Kurzer Umschalttakt, damit der JACK-Rückruf nie lange auf Python warten muss.
    sys.setswitchinterval(0.0005)
    try:
        os.nice(15)
    except OSError:
        pass
    try:
        d = Dienst(args)
    except Exception as e:  # Modell fehlt, vosk fehlt …
        s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
        try:
            s.sendto(json.dumps({"art": "zustand", "hoert": False, "last": 0, "fehler": "Start: %s" % e}).encode(), args.sock)
        except OSError:
            pass
        print("Hör-Dienst: Start fehlgeschlagen:", e, file=sys.stderr)
        return 2
    client = None
    if args.datei:
        d.aus_datei(args.datei)
    else:
        try:
            client = d.aus_jack(args.port)
        except Exception as e:
            d.fehler = "JACK: %s" % e
            d.zustand()
            print("Hör-Dienst:", d.fehler, file=sys.stderr)
            return 3
    # erst JETZT auf Kern 3: nur dieser Faden (er rechnet Vosk). Der Echtzeit-Faden von JACK ist schon gestartet und bleibt frei.
    try:
        kerne = os.sched_getaffinity(0)
        if 3 in kerne and len(kerne) > 1:
            os.sched_setaffinity(0, {3})
    except (AttributeError, OSError):
        pass
    d.zustand()
    try:
        d.schleife()
    finally:
        if client is not None:
            try:
                client.deactivate()
                client.close()
            except Exception:
                pass
        try:
            os.unlink(args.ein)
        except OSError:
            pass
    return 0 if not (d.fehler or "").startswith("JACK") else 3


if __name__ == "__main__":
    sys.exit(main())
