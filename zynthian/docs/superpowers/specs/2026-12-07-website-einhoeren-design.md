# Einhör-Runde auch auf der Webseite, Profil als Datei – Design (kurz)

Stand 7.12.2026 · Nutzer hat am 7.12. zugestimmt („alles klar perfekt“) und Export/Import des Gelernten dazugewünscht.

## Absicht
Auf imrestales.de (am PC) soll man die Stimme genauso gründlich anlernen können wie am Zynthian,
und das Gelernte soll sich als Datei sichern und zwischen Webseite und Zynthian mitnehmen lassen.

## Ziele
- Einhör-Runde am PC: Mikro-Check · ~80 Stichwörter je 2× (3. Versuch bei Fehlern) · 30 Überleitungen · 60 s Störprobe · Ergebnis vorher → nachher, schwache Wörter nochmal.
- **Gleiche Genauigkeit durch denselben Kern:** Listen, Bewertung je Versuch und Profil-Rechnung liegen gemeinsam in `sprache/`; die Profil-Rechnung als JS-Fassung von `zynthian/sprach_profil.py`, ein Test prüft Gleichheit mit denselben Beispielen. `zyn.js` nutzt Listen und Versuchs-Bewertung aus dem gemeinsamen Kern (Verhalten am Gerät unverändert).
- Am PC: Mikro während der Runde offen, Grammatik- und freier Erkenner bekommen denselben Ton; F9 halten geht auch. Weiter/Nochmal/Pause per Maus, Enter, Rücktaste, Esc. Unterbrechbar, Fortschritt im Browser.
- Profil im Browser (ein Profil je Browser), wirkt in Klangwelten und Bühnen-Pult: Schwellen, Vorsicht, Zuordnungen (auch in der Grammatik).
- **Export/Import** als JSON-Datei `{art:"imres-stimmprofil", version:1, stand, profil:{zuordnung, schwelle, vorsicht, ergebnis, tor?}}`:
  Webseite (speichern/laden) und Handy-Fernbedienung des Zynthian (Stimmprofil der gewählten Stimme speichern, Datei in eine Stimme laden).
  Import ersetzt Schwellen/Vorsicht und vereint Zuordnungen; ein `tor` nur vom Zynthian (am PC gibt es keins).

## Nicht-Ziele
Automatischer Abgleich Webseite ↔ Gerät; Anlernen am Handy auf der Webseite; mehrere Stimmen im Browser; Raum-/Tor-Messung am PC (dort Taste halten, Tor wirkungslos).

## Ansätze
- A. Website-eigene Kopie der Runde: schnell, aber zwei Fassungen der Genauigkeits-Logik driften auseinander.
- **B. Gemeinsamer Kern + je eigene Oberfläche (gewählt):** Logik einmal, Gerät behält seine Tasten-/LED-Oberfläche, Webseite bekommt Maus/Tastatur.
- C. Ganze Runde inkl. Oberfläche gemeinsam: Gerät (Tasten, LEDs, Brücke) und PC (Maus, Browser-Mikro) sind zu verschieden.

## Dem Baumeister überlassen
Aussehen des Overlays (Stil des Sprach-Felds, kein Blau), Dateinamen, Test-Haken für Proben ohne Mikro.
