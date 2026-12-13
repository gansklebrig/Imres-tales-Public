#!/usr/bin/env python3
"""Test: Startet JACK neu (Wechsel DJ-Pult ohne JACK → Barden Beats), darf der Hänger-Rekorder der Brücke seinen alten
JACK-Client NIE schließen – auch nicht über Client.__del__, wenn das Objekt aufgeräumt wird. jack_client_close() auf
einem Client, dessen Server weg ist, fasst den gemeinsamen Speicher des NEUEN Servers an → SIGSEGV.
Dauertest 12./13.12.2026: Brücke 9× in 8 h mit SIGSEGV abgestürzt, danach 118 JACK-Aussetzer und die Tekk-Maschine
fand 16 s lang keinen Ton-Server. Geprüft mit einer Attrappe des Moduls „jack“ (Aufbau wie JACK-Client 0.5)."""
import gc
import importlib.util
import os
import sys
import tempfile
import threading
import time
import types

HIER = os.path.dirname(os.path.abspath(__file__))
ZYN = os.path.dirname(HIER)

geschlossen_tot = []          # close() auf einem Client, dessen Server weg war
clients = []
genug = threading.Event()


class Client:
    def __init__(self, name, no_start_server=True):
        if len(clients) >= 3:
            genug.set()
            threading.Event().wait()            # vierter Versuch: hier bleibt der Faden stehen
        self._ptr = object()
        self.server_weg = False
        self._keepalive = []
        clients.append(self)

    def set_xrun_callback(self, cb):
        self._keepalive.append(cb)

    def set_shutdown_callback(self, cb):
        self._keepalive.append(cb)
        self._weg = cb

    def activate(self):
        def spaeter():                          # JACK geht kurz nach dem Start wieder aus (Programmwechsel)
            time.sleep(0.05)
            self.server_weg = True
            self._weg(1, "JACK server has been closed")
        threading.Thread(target=spaeter, daemon=True).start()

    def close(self, ignore_errors=True):
        if self._ptr:
            if self.server_weg:
                geschlossen_tot.append(self)
            self._ptr = None

    def __del__(self):
        self.close()


jack = types.ModuleType("jack")
jack.Client = Client
jack._ffi = types.SimpleNamespace(NULL=None)
sys.modules["jack"] = jack

tmp = tempfile.mkdtemp(prefix="imres-jk-")
os.makedirs(os.path.join(tmp, "seite"))
sys.argv = ["imres-bruecke.py", "--seite", os.path.join(tmp, "seite"), "--zyn", ZYN, "--kein-midi", "--test"]
spec = importlib.util.spec_from_file_location("bruecke", os.path.join(ZYN, "imres-bruecke.py"))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

_schlaf = time.sleep
B.time = types.SimpleNamespace(**{k: getattr(time, k) for k in dir(time) if not k.startswith("__")})
B.time.sleep = lambda s: _schlaf(min(s, 0.01))       # die 20 s Pause zwischen den Versuchen im Test abkürzen
threading.Thread(target=B._hg_xruns, daemon=True).start()
ok_lauf = genug.wait(10)
clients_kopie = len(clients)
del clients[:]                                       # die Test-Liste darf die Objekte nicht künstlich am Leben halten
gc.collect()
B._jack_friedhof[:] = []                             # auch was aus dem Friedhof fällt, wird nicht geschlossen
gc.collect()

ok = [ok_lauf and clients_kopie == 3, not geschlossen_tot, "JACK neu gestartet" in str(B.haenger_stand()["alle"])]
for b, t in zip(ok, ["nach jedem JACK-Neustart wird ein neuer Client angelegt (3 Runden)",
                     "kein toter Client wird geschlossen – weder direkt noch beim Aufräumen (sonst SIGSEGV)",
                     "„JACK neu gestartet“ steht im Hänger-Protokoll"]):
    print(("✓ " if b else "✗ ") + t)
sys.exit(0 if all(ok) else 1)
