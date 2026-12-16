#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Barden Beats aktualisieren über den Git-Weg der gemeinsamen Bibliothek (zyngemeinsam.update.GitWeg).

    python3 imres_update.py DATEN          (ruft imres-modus aktualisieren auf)

Die neue Fassung entsteht in seite.neu (Hardlinks, nur Geändertes wird geladen), erst vollständig wird getauscht,
die alte bleibt als seite.alt-<Datum> (die letzten 5); ein halber Tausch repariert sich beim nächsten Mal, eine
Sperrdatei verhindert zwei Updates zugleich, vorher wird der Platz geprüft. Im Auftritts-Modus (und bei
„Updates für heute gesperrt“) passiert nichts.

Ausgabe: SCHRITT-Zeilen wie bisher (das Pult zeigt sie als Balken), am Ende ein Satz.
Rückgabe: 0 = fertig (oder schon aktuell), 4 = gesperrt/läuft schon (nichts tun), 1 = ging nicht, 3 = keine Bibliothek → imres-modus nimmt
den bisherigen eigenen Weg.
"""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
ERSATZ = os.path.join(HIER, "zyngemeinsam_ersatz")
REPO = os.environ.get("IMRES_REPO", "gansklebrig/Imres-tales-Public")
ZWEIG = os.environ.get("IMRES_ZWEIG", "main")
SCHRITTE = 6          # 5 Schritte des Git-Wegs + „Richte ein“ in imres-modus


def zg_laden(mindest_api=2):
    if os.environ.get("IMRES_OHNE_ZG"):
        return None
    for p in (os.path.join(os.environ.get("ZG_ZIEL", "/usr/local/lib/zyngemeinsam"), "zyngemeinsam", "zg_laden.py"),
              os.path.join(ERSATZ, "zyngemeinsam", "zg_laden.py")):
        try:
            spec = importlib.util.spec_from_file_location("zg_laden", p)
            m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(m)
            return m.laden(mindest_api, ERSATZ)
        except Exception:
            continue
    return None


def melden(schritt, n, text):
    print("SCHRITT %d/%d %s …" % (schritt, SCHRITTE, text), flush=True)


def behalten():
    """Wie viele alte Fassungen bleiben? Die gemeinsame Einstellung „Nach Updates automatisch aufräumen“ (Standard an)
    gilt für alle Programme: an = nur die vorige Fassung, aus = wie bisher die letzten 5. imres-modus fragt das für
    „aufraeumen-schnell“ ab (`imres_update.py --behalten`); ohne Bibliothek bleibt es bei 5."""
    zg = zg_laden(2)
    if zg is None:
        return 5
    try:
        from zyngemeinsam import update
        return 1 if update.auto_aufraeumen_an() else 5
    except Exception:
        return 5


def main(argv):
    if len(argv) > 1 and argv[1] == "--behalten":
        print(behalten())
        return 0
    daten = argv[1] if len(argv) > 1 else os.environ.get("IMRES_DATEN", "/zynthian/zynthian-my-data/imres")
    zg = zg_laden(2)
    if zg is None:
        return 3
    try:
        from zyngemeinsam import update, auftritt
    except Exception:
        return 3
    if not hasattr(update, "GitWeg"):
        return 3
    try:
        if auftritt.an():
            print("Auftritts-Modus ist an – kein Update. Erst ausschalten (MENU, ganz oben).", flush=True)
            return 4
        g, grund = update.gesperrt()
        if g:
            print("Kein Update: %s." % grund, flush=True)
            return 4
    except Exception:
        pass
    try:
        weg = update.GitWeg(os.path.join(daten, "seite"), REPO, ZWEIG, name="Barden Beats")
    except TypeError:                     # ältere Bibliothek (Ersatzkopie neben der Brücke) kennt „name“ noch nicht
        weg = update.GitWeg(os.path.join(daten, "seite"), REPO, ZWEIG)
    erg = weg.aktualisieren(melden)
    text = str(erg.get("text", ""))
    if not erg.get("ok"):
        if "schon ein Update" in text:
            print("Es läuft schon ein Update.", flush=True)
            return 4
        if "Auftritt" in text or "gesperrt" in text:
            print("Kein Update: %s." % text, flush=True)
            return 4
        print("Kein Update möglich (%s). Imres bleibt, wie es ist." % text, flush=True)
        return 1
    if text.startswith("schon aktuell"):
        print("Imres ist schon auf dem neuesten Stand (%s)." % erg.get("nachher", "?"), flush=True)
        return 0
    print("Neue Version da: %s → %s" % (erg.get("vorher", "?"), erg.get("nachher", "?")), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
