"""Barden Beats – Rechnung der Einhör-Runde (reine Funktionen, von der Brücke genutzt, ohne Abhängigkeiten).

Aus dem, was der Hör-Dienst bei den vorgesprochenen Wörtern und Sätzen gehört hat, entsteht ein Stimmprofil:
  tor        Ruhepegel und Sprechlautstärke → Pegel-Tor des Hör-Dienstes
  zuordnung  „so versteht der freie Erkenner diese Stimme“ → gemeintes Stichwort (kommt auch in die Grammatik)
  schwelle   je Stichwort: ab welcher Sicherheit es bei dieser Stimme zählt
  vorsicht   Wörter, die beim freien Erzählen (Störprobe) fälschlich auslösten: höhere Schwelle im Dauerbetrieb
Das Vosk-Modell selbst wird nicht verändert."""

STANDARD_SCHWELLE = 0.70      # Einzelwort bei Taste halten (sprache/auswerten.js GRENZE.halten.einzel)


def _median(werte):
    w = sorted(float(x) for x in werte)
    if not w:
        return None
    m = len(w) // 2
    return w[m] if len(w) % 2 else (w[m - 1] + w[m]) / 2


def _perzentil(werte, p):
    w = sorted(float(x) for x in werte)
    if not w:
        return None
    k = (len(w) - 1) * p
    i = int(k)
    return w[i] + (w[min(i + 1, len(w) - 1)] - w[i]) * (k - i)


def raum(ruhe_db, sprache_db):
    """Ruhe = Median (ein Knall oder Husten stört nicht), Sprache = die lauten Silben (80. Perzentil).
    Tor = Ruhe + 0,35 × Abstand, mindestens 6 dB über Ruhe."""
    ruhe = _median(ruhe_db)
    sprache = _perzentil(sprache_db, 0.8)
    if ruhe is None:
        ruhe = -60.0
    if sprache is None:
        sprache = ruhe + 20
    tor = max(ruhe + 6.0, ruhe + 0.35 * (sprache - ruhe))
    return {"ruhe_db": round(ruhe, 1), "sprache_db": round(sprache, 1), "tor_db": round(tor, 2)}


def stichwort(ziel, freie, grammatik):
    """ziel: das Stichwort in Sprechform · freie: was der freie Erkenner je Versuch hörte ·
    grammatik: (was der Stichwort-Erkenner hörte, Sicherheit) je Versuch.
    → Zuordnungen (abweichende freie Formen), Schwelle (0,9 × kleinste richtige Sicherheit, 0,5–0,9), schwach"""
    zuordnungen = []
    for f in freie:
        f = " ".join(str(f).split())
        if f and f != ziel and f not in zuordnungen:
            zuordnungen.append(f)
    richtig = [float(c) for t, c in grammatik if " ".join(str(t).split()) == ziel]
    schwelle = round(min(0.9, max(0.5, 0.9 * min(richtig))), 3) if richtig else None
    return {"zuordnungen": zuordnungen, "schwelle": schwelle, "schwach": not richtig}


def stoerprobe(funde):
    """funde: (Stichwort, Sicherheit), das beim freien Erzählen fälschlich auslöste → je Wort 0,1 Vorsicht, höchstens 0,25"""
    zaehl = {}
    for k, _ in funde:
        zaehl[k] = zaehl.get(k, 0) + 1
    return {k: round(min(0.25, 0.1 * n), 2) for k, n in zaehl.items()}


def vergleichen(ohne, mit):
    """übernehmen nur, wenn das Profil mindestens so viele Versuche richtig macht wie ohne"""
    return sum(1 for x in mit if x) >= sum(1 for x in ohne if x)


def profil(runde):
    """eine ganze Runde → Profil mit Ergebnis (Quote vorher/nachher, schwache Wörter) und ob es übernommen werden soll"""
    r = runde.get("raum") or {}
    tor = raum(r.get("ruhe") or [], r.get("sprache") or [])
    zuordnung, schwelle, schwach = {}, {}, []
    ohne, mit = [], []
    for w in runde.get("woerter") or []:
        ziel = " ".join(str(w.get("ziel", "")).split())
        if not ziel:
            continue
        freie = w.get("frei") or []
        gram = [(t, c) for t, c in (w.get("grammatik") or [])]
        s = stichwort(ziel, freie, gram)
        for z in s["zuordnungen"]:
            zuordnung.setdefault(z, ziel)
        if s["schwelle"] is not None:
            schwelle[ziel] = s["schwelle"]
        if s["schwach"]:
            schwach.append(ziel)
        n = max(len(freie), len(gram))
        for i in range(n):
            t, c = gram[i] if i < len(gram) else ("", 0)
            f = " ".join(str(freie[i]).split()) if i < len(freie) else ""
            richtig = " ".join(str(t).split()) == ziel
            ohne.append(richtig and c >= STANDARD_SCHWELLE)
            mit.append((richtig and c >= (s["schwelle"] if s["schwelle"] is not None else STANDARD_SCHWELLE)) or (f != ziel and zuordnung.get(f) == ziel))
    for sz in runde.get("saetze") or []:
        ziel = " ".join(str(sz.get("ziel", "")).split())
        ok = bool(sz.get("ok"))
        f = " ".join(str(sz.get("frei", "")).split())
        if not ok and f and f != ziel:
            zuordnung.setdefault(f, ziel)
        ohne.append(ok)
        mit.append(ok or bool(f and zuordnung.get(f) == ziel))
    vorsicht = stoerprobe([(k, c) for k, c in (runde.get("stoer") or [])])
    quote = lambda l: round(sum(1 for x in l if x) / len(l), 3) if l else 0.0
    return {"tor": {"ruhe_db": tor["ruhe_db"], "sprache_db": tor["sprache_db"]}, "zuordnung": zuordnung, "schwelle": schwelle,
            "vorsicht": vorsicht, "ergebnis": {"vorher": quote(ohne), "nachher": quote(mit), "schwach": schwach, "versuche": len(ohne)},
            "uebernehmen": vergleichen(ohne, mit)}
