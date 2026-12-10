# -*- coding: utf-8 -*-
"""
MIDI für die Imres-Brücke
* MidiEin: hört alle MIDI-Eingänge über aseqdump mit (Clock, Start/Stop, Noten, Regler, Programmwechsel)
* MidiTakt: sendet als Master Clock/Start/Stop über den ALSA-Sequencer (eigener Port „Barden Beats Takt“)
  und – wenn die DIN-Buchse direkt offen ist – auch dort hinaus
* DinBuchse: liest die DIN-MIDI-Buchse des Zynthian V5 (/dev/ttyAMA0) selbst, wenn kein ALSA-Port (ttymidi) sie hat,
  und reicht Kanal-Nachrichten an den DIN-Ausgang durch (MIDI-Thru)
"""
import ctypes
import errno
import os
import re
import select
import subprocess
import threading
import time

AUSSCHLUSS = re.compile(r"through|imres|midi through|pipewire|a2j|jack|zynmidi|zynthian|zynseq|zynsmf|ttymidi|ctrlr", re.I)
# Eingänge: wie oben, aber die DIN-Buchse über ttymidi darf mitgehört werden (bis 1.7 wurde sie übergangen)
AUSSCHLUSS_EIN = re.compile(r"through|imres|midi through|pipewire|a2j|jack|zynmidi|zynthian|zynseq|zynsmf|ctrlr", re.I)
NOTEN_NAMEN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "H"]


def notenname(n):
    """60 → „C4“, 50 → „D3“"""
    return NOTEN_NAMEN[n % 12] + str(n // 12 - 1)


def ports_namen():
    """[(Adresse "c:p", "Gerät – Port")] aller MIDI-Geräte, an die man senden kann"""
    try:
        r = subprocess.run(["aconnect", "-o"], capture_output=True, text=True, timeout=5)
    except Exception:
        return []
    erg, client, cname = [], None, ""
    for zeile in r.stdout.splitlines():
        m = re.match(r"client (\d+): '([^']*)'", zeile)
        if m:
            client, cname = int(m.group(1)), m.group(2)
            continue
        m = re.match(r"\s+(\d+) '([^']*)'", zeile)
        if m and client is not None and client not in (0, 14) and not AUSSCHLUSS.search(cname + " " + m.group(2)):
            pn = m.group(2).strip()
            erg.append(("%d:%s" % (client, m.group(1)), cname.strip() + ("" if pn.startswith(cname.strip()) or not pn else " – " + pn)))
    return erg


def ports(richtung):
    """richtung 'i' = Geräte, von denen wir lesen (aseqdump -l), 'o' = Geräte, an die wir senden (aconnect -o)"""
    try:
        if richtung == "i":
            r = subprocess.run(["aseqdump", "-l"], capture_output=True, text=True, timeout=5)
            erg = []
            for zeile in r.stdout.splitlines()[1:]:
                m = re.match(r"\s*(\d+):(\d+)\s+(.*?)\s{2,}(.*)$", zeile)
                if not m:
                    continue
                c = int(m.group(1))
                if c in (0, 14) or AUSSCHLUSS_EIN.search(m.group(3) + " " + m.group(4)):
                    continue
                erg.append("%d:%s" % (c, m.group(2)))
            return erg
        r = subprocess.run(["aconnect", "-o"], capture_output=True, text=True, timeout=5)
        erg, client, cname = [], None, ""
        for zeile in r.stdout.splitlines():
            m = re.match(r"client (\d+): '([^']*)'", zeile)
            if m:
                client, cname = int(m.group(1)), m.group(2)
                continue
            m = re.match(r"\s+(\d+) '([^']*)'", zeile)
            if m and client is not None and client not in (0, 14) and not AUSSCHLUSS.search(cname + " " + m.group(2)):
                erg.append("%d:%s" % (client, m.group(1)))
        return erg
    except Exception:
        return []


class TaktAuswerter:
    """macht aus MIDI-Nachrichten die Ereignisse für die Seite (Puls/Tempo aus der Clock, Start/Stop, Noten, Regler,
    Programmwechsel). Gemeinsam für aseqdump-Zeilen (ALSA) und rohe Bytes (DIN-Buchse direkt)."""

    def __init__(self, melden, tick=None):
        self.melden = melden
        self.tick = tick          # jede einzelne Clock (Bühnen-Check zählt sie, MIDI-Weg-Lämpchen)
        self.takte, self.letzte_bpm, self.letzte_sendung, self.uhr, self.laeuft = [], 0.0, 0.0, 0, False

    def clock(self):
        t = time.monotonic()
        if self.tick is not None:
            try:
                self.tick()
            except Exception:
                pass
        self.takte.append(t)
        if len(self.takte) > 97:
            self.takte.pop(0)
        self.uhr += 1
        # jedes Viertel (24 Clocks) ein Schlag – für das Einrasten von Band und Kulisse
        if self.uhr % 24 == 0:
            bpm = 0.0
            if len(self.takte) >= 25:
                d = (self.takte[-1] - self.takte[0]) / (len(self.takte) - 1)
                bpm = 60 / (d * 24) if d > 0 else 0.0
            self.melden({"typ": "midi", "art": "puls", "n": self.uhr // 24 if self.laeuft else None, "bpm": round(bpm, 2)})
            # Tempo: bei Änderung sofort, sonst alle 2 s zur Erinnerung
            if 30 <= bpm <= 300 and (abs(bpm - self.letzte_bpm) >= 0.5 or t - self.letzte_sendung > 2):
                self.letzte_bpm, self.letzte_sendung = bpm, t
                self.melden({"typ": "midi", "art": "tempo", "bpm": round(bpm, 1)})

    def start(self):
        self.uhr, self.laeuft = -1, True   # die erste Clock nach Start ist Schlag 0
        self.takte.clear()
        self.melden({"typ": "midi", "art": "start"})

    def weiter(self):
        self.laeuft = True
        self.melden({"typ": "midi", "art": "weiter"})

    def stop(self):
        self.laeuft = False
        self.melden({"typ": "midi", "art": "stop"})

    def songposition(self, wert):
        self.uhr = int(wert) * 6 - 1

    def zeile(self, z):
        """eine Zeile von aseqdump auswerten; gibt bei Kanal-Nachrichten die rohen Bytes zurück (für MIDI-Thru)"""
        z = z.strip()
        if z.endswith("Clock") or " Clock " in z:
            self.clock()
            return None
        if " Start" in z:
            self.start()
            return None
        if " Continue" in z:
            self.weiter()
            return None
        if " Stop" in z:
            self.stop()
            return None
        if "Song position" in z:
            m = re.search(r"value (\d+)", z)
            if m:
                self.songposition(int(m.group(1)))
            return None
        m = re.search(r"Note on\s+(\d+), note (\d+), velocity (\d+)", z)
        if m:
            k, n, v = int(m.group(1)), int(m.group(2)), int(m.group(3))
            if v > 0:
                self.melden({"typ": "midi", "art": "note", "kanal": k + 1, "note": n, "wert": v})
            return bytes([0x90 | (k & 15), n & 127, v & 127])
        m = re.search(r"Note off\s+(\d+), note (\d+)(?:, velocity (\d+))?", z)
        if m:
            return bytes([0x80 | (int(m.group(1)) & 15), int(m.group(2)) & 127, int(m.group(3) or 0) & 127])
        m = re.search(r"Control change\s+(\d+), controller (\d+), value (\d+)", z)
        if m:
            k, c, v = int(m.group(1)), int(m.group(2)), int(m.group(3))
            self.melden({"typ": "midi", "art": "cc", "kanal": k + 1, "cc": c, "wert": v})
            return bytes([0xB0 | (k & 15), c & 127, v & 127])
        m = re.search(r"Program change\s+(\d+), program (\d+)", z)
        if m:
            k, pr = int(m.group(1)), int(m.group(2))
            self.melden({"typ": "midi", "art": "programm", "kanal": k + 1, "programm": pr})
            return bytes([0xC0 | (k & 15), pr & 127])
        m = re.search(r"Polyphonic aftertouch\s+(\d+), note (\d+), value (\d+)", z)
        if m:
            return bytes([0xA0 | (int(m.group(1)) & 15), int(m.group(2)) & 127, int(m.group(3)) & 127])
        m = re.search(r"Channel aftertouch\s+(\d+), value (\d+)", z)
        if m:
            return bytes([0xD0 | (int(m.group(1)) & 15), int(m.group(2)) & 127])
        m = re.search(r"Pitch bend\s+(\d+), value (-?\d+)", z)
        if m:
            w = max(0, min(16383, int(m.group(2)) + 8192))
            return bytes([0xE0 | (int(m.group(1)) & 15), w & 127, w >> 7])
        return None

    def nachricht(self, b):
        """eine vollständige MIDI-Nachricht (rohe Bytes, wie MidiLeser sie liefert) auswerten"""
        s = b[0]
        if s == 0xF8:
            self.clock()
        elif s == 0xFA:
            self.start()
        elif s == 0xFB:
            self.weiter()
        elif s == 0xFC:
            self.stop()
        elif s == 0xF2 and len(b) == 3:
            self.songposition(b[1] | (b[2] << 7))
        elif s < 0xF0:
            art, k = s & 0xF0, (s & 15) + 1
            if art == 0x90 and len(b) == 3 and b[2] > 0:
                self.melden({"typ": "midi", "art": "note", "kanal": k, "note": b[1], "wert": b[2]})
            elif art == 0xB0 and len(b) == 3:
                self.melden({"typ": "midi", "art": "cc", "kanal": k, "cc": b[1], "wert": b[2]})
            elif art == 0xC0 and len(b) == 2:
                self.melden({"typ": "midi", "art": "programm", "kanal": k, "programm": b[1]})


def client_namen():
    """{ALSA-Client: Name} der Eingänge (aseqdump -l)"""
    try:
        r = subprocess.run(["aseqdump", "-l"], capture_output=True, text=True, timeout=5)
    except Exception:
        return {}
    erg = {}
    for zeile in r.stdout.splitlines()[1:]:
        m = re.match(r"\s*(\d+):(\d+)\s+(.*?)\s{2,}", zeile)
        if m:
            erg[int(m.group(1))] = m.group(3).strip()
    return erg


def anschluss_usb(name):
    """„TR-8S“ → „usb:tr-8s“, „Arturia BeatStep Pro“ → „usb:arturia-beatstep-pro“ (wie im MIDI-Weg)"""
    return "usb:" + (re.sub(r"[^a-z0-9]+", "-", str(name).lower()).strip("-") or "geraet")


class MidiEin(threading.Thread):
    """ruft melden(ereignis) für jedes Ereignis auf; weiter(bytes) bekommt jede Kanal-Nachricht (MIDI-Thru zur DIN-Buchse)"""

    def __init__(self, melden, aktiv=None, weiter=None, gesehen=None, tick=None):
        super().__init__(daemon=True)
        self.melden = melden
        self.aktiv = aktiv or (lambda: True)   # False = gerade nicht mithören (die Bühne läuft nicht)
        self.weiter = weiter
        # gesehen(anschluss, bytes): für die Lämpchen im MIDI-Weg („usb:tr-8s“ …) – nur Speicher, darf aus diesem Faden
        self.gesehen = gesehen
        self.tick = tick
        self.namen = {}                        # ALSA-Client → Gerätename

    def _waechter(self, proc):
        """beendet das Mithören, sobald die Bühne nicht mehr läuft"""
        while proc.poll() is None:
            time.sleep(2)
            if not self.aktiv():
                try:
                    proc.terminate()
                    proc.wait(timeout=3)
                except Exception:
                    try:
                        proc.kill()
                    except Exception:
                        pass
                return

    def run(self):
        try:
            subprocess.run(["aseqdump", "-l"], capture_output=True, timeout=5)
        except Exception:
            print("aseqdump fehlt – kein MIDI-Eingang")
            return
        while True:
            if not self.aktiv():
                time.sleep(2)
                continue
            p = ports("i")
            if not p:
                time.sleep(5)
                continue
            print("MIDI-Eingänge:", ", ".join(p))
            try:
                befehl = ["aseqdump", "-p", ",".join(p)]
                try:
                    subprocess.run(["stdbuf", "--version"], capture_output=True, timeout=2)
                    befehl = ["stdbuf", "-oL"] + befehl
                except Exception:
                    pass
                proc = subprocess.Popen(befehl, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
            except Exception:
                time.sleep(5)
                continue
            threading.Thread(target=self._waechter, args=(proc,), daemon=True).start()
            self.lesen(proc, p)
            time.sleep(1)

    def lesen(self, proc, p):
        auswerter = TaktAuswerter(self.melden, tick=self.tick)
        start = time.monotonic()
        if self.gesehen:
            self.namen = client_namen()
        for zeile in proc.stdout:
            roh = auswerter.zeile(zeile)
            if self.gesehen:
                m = re.match(r"\s*(\d+):\d+\s", zeile)
                if m:
                    try:
                        self.gesehen(anschluss_usb(self.namen.get(int(m.group(1)), "")), roh if roh is not None
                                     else (b"\xf8" if zeile.rstrip().endswith("Clock") else b""))
                    except Exception:
                        pass
            if roh is not None and self.weiter:
                try:
                    self.weiter(roh)
                except Exception:
                    pass
            # neue Geräte: die Liste ab und zu erneut prüfen
            if time.monotonic() - start > 20:
                start = time.monotonic()
                if set(ports("i")) != set(p):
                    proc.kill()
                    break


# ---------------------------------------------------------------------------------------------------------
# DIN-Buchse direkt (Zynthian V5: serielle Schnittstelle /dev/ttyAMA0)
# Ins ALSA-System kommt sie nur über ttymidi, das zur Zynthian-Oberfläche gehört und nicht läuft, solange die
# Bühne vorne ist. Dann öffnet die Brücke die Buchse selbst – nur solange die Bühne läuft, danach wird sie
# wieder geschlossen (die Tekk-Maschine braucht sie).
# ---------------------------------------------------------------------------------------------------------
DIN_ALSA = re.compile(r"ttymidi|uart|serial|\bdin\b", re.I)
_DATEN_KANAL = {0x80: 2, 0x90: 2, 0xA0: 2, 0xB0: 2, 0xC0: 1, 0xD0: 1, 0xE0: 2}
_DATEN_SYSTEM = {0xF1: 1, 0xF2: 2, 0xF3: 1}


def kanaele_pruefen(quelle):
    """(rein, raus) aus der Einstellung holen, kaputte Werte → 0 (alle / wie gekommen)"""
    try:
        ein, aus = quelle()
        ein, aus = int(ein), int(aus)
    except Exception:
        return 0, 0
    return (ein if 1 <= ein <= 16 else 0), (aus if 1 <= aus <= 16 else 0)


def thru_umschreiben(b, ein=0, aus=0):
    """Kanal-Nachricht für MIDI-Thru: ein = 1–16 lässt nur diesen Kanal durch (sonst None), aus = 1–16 setzt den Kanal
    (z. B. Handpan auf Kanal 1 → Streichfett auf Kanal 5); 0 = alle bzw. wie gekommen"""
    b = bytes(b)
    if not b or not (0x80 <= b[0] <= 0xEF):
        return None
    if ein and (b[0] & 15) + 1 != ein:
        return None
    if aus:
        b = bytes([(b[0] & 0xF0) | (aus - 1)]) + b[1:]
    return b


class MidiLeser:
    """setzt aus einem Bytestrom vollständige MIDI-Nachrichten zusammen: Running Status, Realtime-Bytes (Clock usw.)
    auch mitten in einer Nachricht, SysEx wird übersprungen, kaputte Reste verworfen"""

    def __init__(self):
        self.status = 0
        self.noetig = 0
        self.daten = []
        self.sysex = False

    def futter(self, b):
        aus = []
        for x in bytes(b):
            if x >= 0xF8:                 # Realtime: sofort, unterbricht nichts
                if x != 0xFD:
                    aus.append(bytes([x]))
                continue
            if x >= 0x80:
                self.daten = []
                if x == 0xF0:
                    self.sysex, self.status = True, 0
                elif x == 0xF7:
                    self.sysex, self.status = False, 0
                elif x >= 0xF0:           # System Common: hebt den Running Status auf
                    self.sysex = False
                    n = _DATEN_SYSTEM.get(x, 0)
                    self.status, self.noetig = (x, n) if n else (0, 0)
                    if x == 0xF6:
                        aus.append(bytes([x]))
                else:
                    self.sysex = False
                    self.status, self.noetig = x, _DATEN_KANAL[x & 0xF0]
                continue
            if self.sysex or not self.status:
                continue
            self.daten.append(x)
            if len(self.daten) >= self.noetig:
                aus.append(bytes([self.status] + self.daten))
                self.daten = []
                if self.status >= 0xF0:
                    self.status = 0
        return aus


def ttymidi_laeuft():
    """Liest der Zynthian-Dienst ttymidi gerade die DIN-Buchse?"""
    try:
        return subprocess.run(["pgrep", "-x", "ttymidi"], capture_output=True, timeout=3).returncode == 0
    except Exception:
        return False


def din_in_alsa():
    """True, wenn die DIN-Buchse schon als ALSA-Port da ist (ttymidi o. ä.) – dann hört MidiEin sie"""
    try:
        r = subprocess.run(["aseqdump", "-l"], capture_output=True, text=True, timeout=5)
    except Exception:
        return False
    for zeile in r.stdout.splitlines()[1:]:
        m = re.match(r"\s*(\d+):(\d+)\s+(.*)$", zeile)
        if m and int(m.group(1)) not in (0, 14) and DIN_ALSA.search(m.group(3)):
            return True
    return False


def _baud_31250(fd):
    """31250 Baud ohne Overlay: stty kennt die Zahl nicht, darum über termios2 (BOTHER)"""
    import fcntl
    import struct
    TCGETS2, TCSETS2, BOTHER, CBAUD = 0x802C542A, 0x402C542B, 0o010000, 0o010017
    puf = bytearray(44)
    fcntl.ioctl(fd, TCGETS2, puf)
    iflag, oflag, cflag, lflag = struct.unpack_from("4I", puf, 0)
    cflag = (cflag & ~CBAUD) | BOTHER
    struct.pack_into("4I", puf, 0, iflag, oflag, cflag, lflag)
    struct.pack_into("2I", puf, 36, 31250, 31250)
    fcntl.ioctl(fd, TCSETS2, puf)


class DinBuchse(threading.Thread):
    """liest die DIN-Buchse selbst (ein Lese-Faden, nie blockierend), meldet dieselben Ereignisse wie MidiEin und
    reicht Kanal-Nachrichten 0x80–0xEF an den DIN-Ausgang weiter (MIDI-Thru). Geschrieben wird immer unter einer
    Sperre, damit Thru-Nachrichten, Noten von USB-Geräten und die Clock nie ineinander laufen."""

    def __init__(self, melden, aktiv=None, thru=None, pfad=None, konfig=None, alsa_pruefen=None, pruef_abstand=5.0, kanaele=None):
        super().__init__(daemon=True)
        self.melden = melden
        self.aktiv = aktiv or (lambda: True)
        self.thru = thru or (lambda: True)
        # (Kanal rein, Kanal raus) für MIDI-Thru: rein 0 = alle, 1–16 = nur dieser · raus 0 = wie gekommen, 1–16 = umschreiben
        self.kanaele = kanaele or (lambda: (0, 0))
        self.pfad = pfad or os.environ.get("IMRES_DIN", "/dev/ttyAMA0")
        self.konfig = konfig or os.environ.get("IMRES_DIN_KONFIG", "/boot/firmware/config.txt")
        self.alsa_pruefen = alsa_pruefen or din_in_alsa
        self.pruef_abstand = pruef_abstand
        self.fd = None
        self.sperre = threading.Lock()
        self.status = "ruht"
        self.baud = ""
        self.auswerter = TaktAuswerter(self._melden)
        self.leser = MidiLeser()
        self.ende = False
        self.zuletzt_text, self.zuletzt_zeit, self.clock_zeit = "", 0.0, 0.0
        self.ein_n = 0
        self.thru_zeit, self.thru_n, self.usb_n = 0.0, 0, 0
        self.gefiltert_n = 0      # nicht weitergeleitet, weil auf einem anderen Kanal als „Kanal rein“

    # ---- Stand für die Anzeige ----
    def offen(self):
        return self.fd is not None

    def stand(self):
        jetzt = time.monotonic()
        vor = lambda t: round(jetzt - t, 1) if t else None
        ein, aus = kanaele_pruefen(self.kanaele)
        return {"status": self.status, "offen": self.offen(), "pfad": self.pfad, "baud": self.baud,
                "zuletzt": self.zuletzt_text or None, "vor": vor(self.zuletzt_zeit), "clock_vor": vor(self.clock_zeit),
                "ein_n": self.ein_n, "thru": bool(self.thru()), "thru_vor": vor(self.thru_zeit), "thru_n": self.thru_n,
                "usb_n": self.usb_n, "gefiltert_n": self.gefiltert_n, "kanal_ein": ein, "kanal_aus": aus}

    def _melden(self, e):
        try:
            self.melden(e)
        except Exception:
            pass

    # ---- Öffnen und Schließen ----
    def oeffnen(self):
        if not os.path.exists(self.pfad):
            self.status = "keine Buchse"
            return False
        if self.alsa_pruefen():
            self.status = "über ALSA"
            return False
        if ttymidi_laeuft():     # liest die Buchse schon (Zynthian) – ZynSimple ≥ 10.6 hält es gleich an; bis dahin warten,
            self.status = "wartet (ttymidi)"   # sonst teilen sich zwei Leser die Bytes zufällig
            return False
        overlay = False
        try:
            with open(self.konfig, encoding="utf-8", errors="replace") as f:
                overlay = "midi-uart" in f.read()
        except OSError:
            pass
        # mit dem Overlay „midi-uart“ wird aus 38400 in Wahrheit 31250; ohne Overlay 31250 direkt einstellen
        try:
            subprocess.run(["stty", "-F", self.pfad, "38400", "raw", "-echo"], capture_output=True, timeout=3)
        except Exception:
            pass
        try:
            fd = os.open(self.pfad, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
        except OSError as e:
            self.status = "belegt" if e.errno == errno.EBUSY else "geht nicht"
            return False
        try:                     # roh, ohne Echo – auch wenn stty fehlt (Geschwindigkeit bleibt)
            import tty
            tty.setraw(fd)
        except Exception:
            pass
        self.baud = "38400 (Overlay = 31250)" if overlay else "38400"
        if not overlay:
            try:
                _baud_31250(fd)
                self.baud = "31250"
            except Exception:
                pass
        self.leser = MidiLeser()
        with self.sperre:
            self.fd = fd
        self.status = "direkt"
        print("DIN-Buchse direkt geöffnet:", self.pfad, self.baud, flush=True)
        return True

    def schliessen(self, status=None):
        with self.sperre:
            fd, self.fd = self.fd, None
        if fd is not None:
            try:
                os.close(fd)
            except OSError:
                pass
            print("DIN-Buchse geschlossen", flush=True)
        if status:
            self.status = status

    def beenden(self):
        self.ende = True
        self.schliessen("aus")

    # ---- Schreiben (Thru, USB-Noten, Clock) ----
    def schreiben(self, b, umschreiben=False):
        """eine ganze Nachricht unter der Sperre schreiben – nie zwei ineinander; False, wenn die Buchse zu ist.
        umschreiben=True (MIDI-Thru): erst unter der Sperre nach „Kanal rein“ filtern und auf „Kanal raus“ setzen;
        gibt None zurück, wenn die Nachricht auf einem anderen Kanal kam (dann wird nichts geschrieben)."""
        with self.sperre:
            if self.fd is None:
                return False
            if umschreiben:
                b = thru_umschreiben(b, *kanaele_pruefen(self.kanaele))
                if b is None:
                    self.gefiltert_n += 1
                    return None
            rest, frist = memoryview(bytes(b)), time.monotonic() + 0.05
            try:
                while rest:
                    try:
                        n = os.write(self.fd, rest)
                        rest = rest[n:]
                    except BlockingIOError:
                        if time.monotonic() > frist:
                            return False
                        time.sleep(0.0005)
            except OSError:
                return False
            return True

    def usb_weiter(self, b):
        """Kanal-Nachricht von einem USB-Gerät (ALSA) → DIN-Ausgang (nie zurück ans selbe Gerät: das ist nicht die DIN-Buchse)"""
        if not b or not (0x80 <= b[0] <= 0xEF) or not self.thru():
            return False
        if self.schreiben(b, umschreiben=True):
            self.usb_n += 1
            self.thru_n += 1
            self.thru_zeit = time.monotonic()
            return True
        return False

    def alle_noten_aus(self):
        """nach dem Umstellen der Thru-Kanäle: „All Notes Off“ + Haltepedal los auf allen 16 Kanälen, damit am
        Streichfett nichts hängen bleibt (nur wenn die Buchse offen ist – nie an einen leeren Ausgang)"""
        if self.fd is None:
            return False
        for k in range(16):
            self.schreiben(bytes([0xB0 | k, 64, 0]))
            self.schreiben(bytes([0xB0 | k, 123, 0]))
        return True

    def echtzeit(self, b):
        """Clock/Start/Stop als Master (von MidiTakt)"""
        return self.schreiben(b)

    # ---- Lesen ----
    def verarbeiten(self, daten):
        for m in self.leser.futter(daten):
            s = m[0]
            jetzt = time.monotonic()
            if s == 0xF8:
                self.clock_zeit = jetzt
            elif s < 0xF0:
                self.ein_n += 1
                art, text = s & 0xF0, None
                if art == 0x90 and m[2] > 0:
                    text = "Note " + notenname(m[1])
                elif art == 0xB0:
                    text = "CC %d" % m[1]
                elif art == 0xC0:
                    text = "Programm %d" % (m[1] + 1)
                elif art == 0xE0:
                    text = "Pitch Bend"
                elif art in (0xA0, 0xD0):
                    text = "Aftertouch"
                if text:                 # Note aus zählt nicht als „zuletzt“
                    self.zuletzt_text, self.zuletzt_zeit = text, jetzt
                if self.thru() and self.schreiben(m, umschreiben=True):
                    self.thru_n += 1
                    self.thru_zeit = jetzt
            self.auswerter.nachricht(m)

    def run(self):
        naechste = 0.0
        while not self.ende:
            if not self.aktiv():
                if self.fd is not None:
                    self.schliessen()
                self.status = "ruht"
                naechste = 0.0
                time.sleep(1)
                continue
            fd = self.fd
            if fd is None:
                if time.monotonic() >= naechste:
                    naechste = time.monotonic() + self.pruef_abstand
                    self.oeffnen()
                if self.fd is None:
                    time.sleep(0.5)
                continue
            try:
                bereit, _, _ = select.select([fd], [], [], 0.5)
            except (OSError, ValueError):
                self.schliessen("geht nicht")
                continue
            if not bereit:
                continue
            try:
                daten = os.read(fd, 256)
            except BlockingIOError:
                continue
            except OSError:
                self.schliessen("geht nicht")
                continue
            if not daten:
                time.sleep(0.05)
                continue
            try:
                self.verarbeiten(daten)
            except Exception as e:   # nie den Lese-Faden verlieren
                print("DIN-Buchse:", e, flush=True)
        self.schliessen()


# ---------------------------------------------------------------------------------------------------------
# DIN-Buchse über die gemeinsame Bibliothek (zyngemeinsam.midi.DinLeser) – seit 1.11 der Normalfall.
# Ein Leser für alle Programme: Geschwindigkeit (Overlay/termios2), ttymidi-Absprache, Zerleger mit Running Status,
# Thru aus dem MIDI-Weg (Kanal rein/raus, „Note aus“ folgt „Note an“), Wiederöffnen, Lämpchen (midiweg.aktivitaet/gesendet).
# Nach außen dieselbe Schnittstelle wie DinBuchse (stand, schreiben, usb_weiter, echtzeit, alle_noten_aus, beenden),
# damit Brücke, Takt-Master und Begleitung nichts merken. Fehlt die Bibliothek, nimmt die Brücke weiter DinBuchse.
# ---------------------------------------------------------------------------------------------------------
class DinGemeinsam(threading.Thread):
    def __init__(self, zg_midi, zg_mw, melden, aktiv=None, pfad=None, alsa_pruefen=None, pruef_abstand=5.0,
                 tick=None, note=None, leser_klasse=None):
        super().__init__(daemon=True)
        self.zg_midi, self.mw = zg_midi, zg_mw
        self.melden = melden
        self.aktiv = aktiv or (lambda: True)
        self.pfad = pfad or os.environ.get("IMRES_DIN", "/dev/ttyAMA0")
        self.alsa_pruefen = alsa_pruefen or din_in_alsa
        self.pruef_abstand = pruef_abstand
        self.note = note                    # note(bytes) – für den Bühnen-Check (Handpan kommt an)
        self.tick = tick
        self.leser_klasse = leser_klasse or zg_midi.DinLeser
        self.leser = None
        self.status = "ruht"
        self.baud = ""
        self.ende = False
        self.auswerter = TaktAuswerter(self._melden, tick=tick)
        self.zuletzt_text, self.zuletzt_zeit, self.clock_zeit = "", 0.0, 0.0
        self.ein_n = self.usb_n = self.gefiltert_n = 0
        self.usb_thru_n, self.usb_thru_zeit = 0, 0.0
        self._offen = {}                    # Note aus folgt Note an (USB → DIN)
        self._sperre = threading.Lock()

    # ---- Thru-Werte kommen aus dem MIDI-Weg ----
    def thru_werte(self):
        try:
            t = self.mw.thru("din", "din")
            return bool(t["an"]), int(t["kanal_rein"] or 0), int(t["kanal_raus"] or 0)
        except Exception:
            return True, 0, 0

    def thru(self):
        return self.thru_werte()[0]

    def kanaele(self):
        return self.thru_werte()[1:]

    # ---- Stand ----
    def offen(self):
        return self.leser is not None and self.leser.fd is not None

    @property
    def thru_n(self):
        return (self.leser.thru_n if self.leser else 0) + self.usb_thru_n

    def stand(self):
        jetzt, wand = time.monotonic(), time.time()
        vor = lambda t: round(jetzt - t, 1) if t else None
        an, ein, aus = self.thru_werte()
        lt = self.leser.zuletzt_thru if self.leser else 0.0
        tv = [x for x in ((round(wand - lt, 1) if lt else None), vor(self.usb_thru_zeit)) if x is not None]
        if self.leser is not None and self.aktiv():
            self._zustand_lesen()
        return {"status": self.status, "offen": self.offen(), "pfad": self.pfad, "baud": self.baud,
                "zuletzt": self.zuletzt_text or None, "vor": vor(self.zuletzt_zeit), "clock_vor": vor(self.clock_zeit),
                "ein_n": self.ein_n, "thru": an, "thru_vor": min(tv) if tv else None, "thru_n": self.thru_n,
                "usb_n": self.usb_n, "gefiltert_n": self.gefiltert_n, "kanal_ein": ein, "kanal_aus": aus,
                "leser": "zyngemeinsam", "verloren": self.leser.verloren if self.leser else 0}

    def _melden(self, e):
        try:
            self.melden(e)
        except Exception:
            pass

    # ---- Rückrufe aus dem Lese-Faden der Bibliothek (kurz halten) ----
    def _nachricht(self, m, t=None):
        jetzt = time.monotonic()
        self.ein_n += 1
        art, text = m[0] & 0xF0, None
        if art == 0x90 and len(m) > 2 and m[2] > 0:
            text = "Note " + notenname(m[1])
            if self.note:
                try:
                    self.note(bytes(m))
                except Exception:
                    pass
        elif art == 0xB0:
            text = "CC %d" % m[1]
        elif art == 0xC0:
            text = "Programm %d" % (m[1] + 1)
        elif art == 0xE0:
            text = "Pitch Bend"
        elif art in (0xA0, 0xD0):
            text = "Aftertouch"
        if text:
            self.zuletzt_text, self.zuletzt_zeit = text, jetzt
        self.auswerter.nachricht(bytes(m))

    def _takt(self, b, t=None):
        if b == 0xF8:
            self.clock_zeit = time.monotonic()
        self.auswerter.nachricht(bytes([b]))

    # ---- Schreiben ----
    def schreiben(self, b, umschreiben=False):
        """wie DinBuchse.schreiben: ganze Nachricht, False = Buchse zu, None = anderer Kanal als „Kanal rein“"""
        leser = self.leser
        if leser is None or leser.fd is None:
            return False
        if umschreiben:
            an, ein, aus = self.thru_werte()
            with self._sperre:
                b = self.zg_midi.thru_umschreiben(bytes(b), ein, aus, self._offen)
            if b is None:
                self.gefiltert_n += 1
                return None
        return bool(leser.senden(bytes(b)))

    def usb_weiter(self, b):
        """Kanal-Nachricht von einem USB-Gerät → DIN-Ausgang (Thru aus dem MIDI-Weg)"""
        if not b or not (0x80 <= b[0] <= 0xEF) or not self.thru():
            return False
        if self.schreiben(b, umschreiben=True):
            self.usb_n += 1
            self.usb_thru_n += 1
            self.usb_thru_zeit = time.monotonic()
            return True
        return False

    def alle_noten_aus(self):
        if not self.offen():
            return False
        for k in range(16):
            self.schreiben(bytes([0xB0 | k, 64, 0]))
            self.schreiben(bytes([0xB0 | k, 123, 0]))
        return True

    def echtzeit(self, b):
        return self.schreiben(b)

    # ---- Leser starten/stoppen: nur solange die Bühne läuft ----
    def _leser_stopp(self, status=None):
        l, self.leser = self.leser, None
        if l is not None:
            try:
                l.stop()
            except Exception:
                pass
            print("DIN-Buchse geschlossen (gemeinsamer Leser)", flush=True)
        if status:
            self.status = status

    def _zustand_lesen(self):
        l = self.leser
        if l is None:
            return
        z = str(l.zustand)
        self.status = "direkt" if l.fd is not None else ("wartet (ttymidi)" if z.startswith("wartet") else "geht nicht")
        b = l.baud if isinstance(l.baud, dict) else {}
        self.baud = b.get("text", "") or self.baud

    def beenden(self):
        self.ende = True
        self._leser_stopp("aus")

    def run(self):
        naechste = 0.0
        while not self.ende:
            if not self.aktiv():
                if self.leser is not None:
                    self._leser_stopp()
                self.status = "ruht"
                naechste = 0.0
                time.sleep(1)
                continue
            if self.leser is None:
                if time.monotonic() >= naechste:
                    naechste = time.monotonic() + self.pruef_abstand
                    if not os.path.exists(self.pfad):
                        self.status = "keine Buchse"
                    elif self.alsa_pruefen():
                        self.status = "über ALSA"
                    else:
                        self.leser = self.leser_klasse(pfad=self.pfad, bei_nachricht=self._nachricht, bei_takt=self._takt,
                                                       melden=lambda t: print(t, flush=True), neu_oeffnen_s=min(2.0, self.pruef_abstand))
                        self.leser.start()
                time.sleep(0.2)
                continue
            self._zustand_lesen()
            time.sleep(0.25)
        self._leser_stopp()


# ---------------------------------------------------------------------------------------------------------
# Master: Clock senden über den ALSA-Sequencer (libasound, per ctypes)
# ---------------------------------------------------------------------------------------------------------
class _Ereignis(ctypes.Structure):
    # snd_seq_event_t (28 Byte)
    _fields_ = [("type", ctypes.c_ubyte), ("flags", ctypes.c_ubyte), ("tag", ctypes.c_ubyte), ("queue", ctypes.c_ubyte),
                ("tick", ctypes.c_uint), ("nsec", ctypes.c_uint),
                ("src_client", ctypes.c_ubyte), ("src_port", ctypes.c_ubyte), ("dst_client", ctypes.c_ubyte), ("dst_port", ctypes.c_ubyte),
                ("data", ctypes.c_ubyte * 12)]


CLOCK, START, WEITER, STOP = 36, 30, 31, 32
ROH = {CLOCK: b"\xf8", START: b"\xfa", WEITER: b"\xfb", STOP: b"\xfc"}   # dasselbe als Byte für die DIN-Buchse


class MidiTakt(threading.Thread):
    def __init__(self):
        super().__init__(daemon=True)
        self.an = False          # Master eingeschaltet
        self.laeuft = False
        self.bpm = 120.0
        self.naechster = 0.0     # Zeit des nächsten Clock-Ticks
        self.tick = 0
        self.start_bei = None    # Start ausstehend: zu dieser Zeit Start + erster Tick
        self.lock = threading.Lock()
        self.seq = None
        self.port = 0
        self.verbunden = set()
        self.zuletzt_verbunden = 0
        self.din = None          # DinBuchse: ist sie direkt offen, geht die Clock auch dort hinaus
        try:
            self.lib = ctypes.CDLL("libasound.so.2")
            seq = ctypes.c_void_p()
            if self.lib.snd_seq_open(ctypes.byref(seq), b"default", 1, 0) < 0:
                raise OSError("snd_seq_open")
            self.seq = seq
            self.lib.snd_seq_set_client_name(self.seq, "Barden Beats Takt".encode("utf-8"))
            self.port = self.lib.snd_seq_create_simple_port(self.seq, b"Takt", 1 | 32, 2 | (1 << 20))
            self.client = self.lib.snd_seq_client_id(self.seq)
        except Exception as e:
            print("MIDI-Ausgang nicht verfügbar:", e)
            self.seq = None

    def senden(self, art):
        if self.din is not None and art in ROH:
            try:
                self.din.echtzeit(ROH[art])
            except Exception:
                pass
        if not self.seq:
            return
        e = _Ereignis()
        e.type, e.flags, e.queue = art, 0, 253          # SND_SEQ_QUEUE_DIRECT
        e.src_port, e.dst_client, e.dst_port = self.port, 254, 253   # an alle Abonnenten
        try:
            self.lib.snd_seq_event_output_direct(self.seq, ctypes.byref(e))
        except Exception:
            pass

    def verbinden(self):
        """den eigenen Port mit allen MIDI-Ausgängen (Geräten) verbinden"""
        if not self.seq or time.monotonic() - self.zuletzt_verbunden < 8:
            return
        self.zuletzt_verbunden = time.monotonic()
        for ziel in ports("o"):
            if ziel in self.verbunden:
                continue
            try:
                r = subprocess.run(["aconnect", "%d:%d" % (self.client, self.port), ziel], capture_output=True, timeout=3)
                if r.returncode == 0 or b"already" in r.stderr:
                    self.verbunden.add(ziel)
            except Exception:
                pass

    def abgleich(self, bpm, laeuft, bis_schlag_ms, versatz_ms=0):
        """von der Seite: Tempo, ob die Musik läuft, und wann der nächste Schlag zu hören ist"""
        with self.lock:
            if bpm and 20 <= bpm <= 300:
                self.bpm = float(bpm)
            jetzt = time.monotonic()
            if not self.an:
                self.laeuft = False
                return
            if laeuft and not self.laeuft and bis_schlag_ms is not None:
                # Start: Start-Befehl und erster Tick genau auf dem ersten Schlag
                self.start_bei = jetzt + max(0.0, (bis_schlag_ms - versatz_ms) / 1000)
                self.naechster = self.start_bei
                self.tick = 0
                self.laeuft = True
                return
            if not laeuft and self.laeuft:
                self.laeuft = False
                self.start_bei = None
                self.senden(STOP)
                return
            if laeuft and bis_schlag_ms is not None and self.start_bei is None:
                per = 60 / self.bpm / 24
                soll = jetzt + (bis_schlag_ms - versatz_ms) / 1000
                r = (24 - self.tick % 24) % 24
                unser = self.naechster + r * per
                fehler = soll - unser
                viertel = per * 24
                fehler = (fehler + viertel / 2) % viertel - viertel / 2
                self.naechster += fehler if abs(fehler) > 0.06 else fehler * 0.3

    def run(self):
        while True:
            with self.lock:
                aktiv = self.an and self.laeuft
                ziel = self.naechster
            if not aktiv or not (self.seq or (self.din is not None and self.din.offen())):
                time.sleep(0.01)
                continue
            self.verbinden()
            warte = ziel - time.monotonic()
            if warte > 0.002:
                time.sleep(min(warte - 0.0015, 0.01))
                continue
            while time.monotonic() < ziel:
                pass
            with self.lock:
                if self.start_bei is not None:
                    self.senden(START)
                    self.start_bei = None
                self.senden(CLOCK)
                self.tick += 1
                self.naechster += 60 / self.bpm / 24
                # weit hinterher (z. B. nach einer Pause): nicht nachholen
                if time.monotonic() - self.naechster > 0.2:
                    self.naechster = time.monotonic()


# ---------------------------------------------------------------------------------------------------------
# Begleitung: Noten an Synths (Zynthian-Ketten über JACK, externe Geräte über ALSA)
# ---------------------------------------------------------------------------------------------------------
NOTE_AN, NOTE_AUS, REGLER, PROGRAMM = 6, 7, 10, 11


class MidiNoten(threading.Thread):
    """nimmt Noten mit Verzögerung entgegen und spielt sie pünktlich über einen eigenen ALSA-Port „Imres Begleitung“"""

    def __init__(self):
        super().__init__(daemon=True)
        import heapq
        self.heapq = heapq
        self.plan = []
        self.nr = 0
        self.lock = threading.Condition()
        self.seq = None
        self.verbunden = set()
        self.zuletzt = 0
        self.aktiv_bis = 0
        self.extern = []          # [(Adresse, Name)] externer Geräte – bekommen Noten gezielt (nicht über Abonnement)
        self.extern_zeit = 0
        try:
            self.lib = ctypes.CDLL("libasound.so.2")
            seq = ctypes.c_void_p()
            if self.lib.snd_seq_open(ctypes.byref(seq), b"default", 1, 0) < 0:
                raise OSError("snd_seq_open")
            self.seq = seq
            self.lib.snd_seq_set_client_name(self.seq, "Barden Beats".encode("utf-8"))
            self.port = self.lib.snd_seq_create_simple_port(self.seq, b"Begleitung", 1 | 32, 2 | (1 << 20))
            self.client = self.lib.snd_seq_client_id(self.seq)
        except Exception as e:
            print("Begleitung: MIDI-Ausgang nicht verfügbar:", e, flush=True)
            self.seq = None

    def geraete(self, frisch=False):
        if frisch or time.monotonic() - self.extern_zeit > 5:
            self.extern = ports_namen()
            self.extern_zeit = time.monotonic()
        return self.extern

    def ziele(self, ziel):
        """None/"alle" = Zynthian + alle Geräte · "zynthian" = nur Zynthian · "aus" = nichts · sonst Name (oder Adresse) eines Geräts"""
        if ziel in (None, "", "alle"):
            return [None] + [a for a, _ in self.geraete()]
        if ziel == "zynthian":
            return [None]
        if ziel == "aus":
            return []
        z = str(ziel).lower()
        return [a for a, n in self.geraete() if a == ziel or z in n.lower()]

    def senden(self, typ, kanal, a, b=0, ziel=None):
        for adr in self.ziele(ziel):
            self._senden(typ, kanal, a, b, adr)

    def _senden(self, typ, kanal, a, b, adr):
        if not self.seq:
            return
        e = _Ereignis()
        e.type, e.flags, e.queue = typ, 0, 253
        if adr is None:
            e.src_port, e.dst_client, e.dst_port = self.port, 254, 253   # Abonnenten (Zynthian über JACK)
        else:
            c, pt = adr.split(":")
            e.src_port, e.dst_client, e.dst_port = self.port, int(c), int(pt)
        k = max(0, min(15, int(kanal)))
        if typ in (NOTE_AN, NOTE_AUS):
            e.data[0], e.data[1], e.data[2] = k, max(0, min(127, int(a))), max(0, min(127, int(b)))
        else:  # snd_seq_ev_ctrl: channel, unused[3], param (uint), value (int)
            e.data[0] = k
            ctypes.memmove(ctypes.addressof(e.data) + 4, ctypes.byref(ctypes.c_uint(int(a))), 4)
            ctypes.memmove(ctypes.addressof(e.data) + 8, ctypes.byref(ctypes.c_int(int(b))), 4)
        try:
            self.lib.snd_seq_event_output_direct(self.seq, ctypes.byref(e))
        except Exception:
            pass

    def planen(self, liste):
        """liste: [{"k": Kanal 0–15, "n": Note, "v": Stärke (0 = aus), "in": ms ab jetzt, "cc"/"pc": optional}]"""
        jetzt = time.monotonic()
        with self.lock:
            for x in liste[:256]:
                try:
                    t = jetzt + max(0.0, min(5000.0, float(x.get("in", 0)))) / 1000
                    self.nr += 1
                    self.heapq.heappush(self.plan, (t, self.nr, x))
                except (TypeError, ValueError):
                    pass
            self.aktiv_bis = jetzt + 30
            self.lock.notify()

    def alle_aus(self):
        with self.lock:
            self.plan = []
        for k in range(16):
            self.senden(REGLER, k, 123, 0)
            self.senden(REGLER, k, 64, 0)

    def verbinden(self):
        """mit externen MIDI-Geräten (ALSA) und – wenn vorhanden – dem MIDI-Eingang des Zynthian (JACK) verbinden"""
        if not self.seq or time.monotonic() - self.zuletzt < 8:
            return
        self.zuletzt = time.monotonic()
        self.geraete(True)
        # ältere Versionen hatten externe Geräte abonniert – lösen, sonst kämen Noten doppelt an
        for ziel, _ in self.extern:
            if ("alt", ziel) in self.verbunden:
                continue
            try:
                subprocess.run(["aconnect", "-d", "%d:%d" % (self.client, self.port), ziel], capture_output=True, timeout=3)
            except Exception:
                pass
            self.verbunden.add(("alt", ziel))
        try:
            r = subprocess.run(["jack_lsp", "-t"], capture_output=True, text=True, timeout=3)
            zeilen = r.stdout.splitlines()
            alle = [zeilen[i].strip() for i in range(len(zeilen)) if i + 1 < len(zeilen) and "midi" in zeilen[i + 1]]
            quelle = next((p for p in alle if ("Barden Beats" in p or "Barradins B" in p or "Imres Begleitung" in p) and "Takt" not in p and "capture" in p), None)
            if quelle:
                ziele = [p for p in alle if p.startswith("ZynMidiRouter:") and p.endswith("_in") and "dev" not in p]
                bevorzugt = [p for p in ("ZynMidiRouter:main_in", "ZynMidiRouter:net_in", "ZynMidiRouter:seq_in") if p in ziele]
                for ziel in (bevorzugt[:1] or ziele[:1]):
                    if ("jack", ziel) not in self.verbunden:
                        subprocess.run(["jack_connect", quelle, ziel], capture_output=True, timeout=3)
                        self.verbunden.add(("jack", ziel))
        except Exception:
            pass

    def run(self):
        while True:
            with self.lock:
                if not self.plan:
                    self.lock.wait(timeout=1)
                    naechst = None
                else:
                    naechst = self.plan[0][0]
            if time.monotonic() < self.aktiv_bis:
                self.verbinden()
            if naechst is None:
                continue
            warte = naechst - time.monotonic()
            if warte > 0.002:
                time.sleep(min(warte - 0.001, 0.01))
                continue
            with self.lock:
                if not self.plan or self.plan[0][0] > time.monotonic() + 0.002:
                    continue
                _, _, x = self.heapq.heappop(self.plan)
            try:
                k, z = x.get("k", 0), x.get("z")
                if "pc" in x:
                    self.senden(PROGRAMM, k, 0, x["pc"], z)
                elif "cc" in x:
                    self.senden(REGLER, k, x["cc"], x.get("w", 0), z)
                elif x.get("v", 0) > 0:
                    self.senden(NOTE_AN, k, x.get("n", 60), x["v"], z)
                else:
                    self.senden(NOTE_AUS, k, x.get("n", 60), 0, z)
            except Exception as e:
                # ein kaputtes Ereignis (Text statt Zahl …) kostet nur sich selbst – vorher endete hier der Faden: keine
                # Begleitung mehr bis zum Neustart, und ein schon gesendeter Ton bekam sein „aus“ nie (hängende Note)
                if time.monotonic() - getattr(self, "fehler_zeit", 0) > 10:
                    self.fehler_zeit = time.monotonic()
                    print("Begleitung: Ereignis übergangen:", type(e).__name__, e, flush=True)
