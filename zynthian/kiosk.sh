#!/bin/bash
# Imres-Bühne: läuft als X-Sitzung (startx) anstelle der Zynthian-Oberfläche.
# Startet die Tasten/LED/MIDI-Anbindung und Chromium im Vollbild.
HIER="$(cd "$(dirname "$0")" && pwd)"
[ -f /zynthian/config/zynthian_envars.sh ] && source /zynthian/config/zynthian_envars.sh
[ -f "$HIER/../../einstellungen.sh" ] && source "$HIER/../../einstellungen.sh"

source "$HIER/ton.sh"; imres_ton_einrichten
# Bild bleibt für immer an: kein Bildschirmschoner, kein DPMS, Hintergrundlicht an (kann vom Energiesparen des
# Zynthian aus geblieben sein). Die ZynSimple-Wache prüft das jede Minute nach und protokolliert, falls es wieder aus war.
xset s off -dpms s noblank 2>/dev/null
for b in /sys/class/backlight/*/bl_power; do [ -w "$b" ] && echo 0 > "$b" 2>/dev/null; done
# Bildschirm drehen. Beim V5 ist das Display kopfüber eingebaut → automatisch "inverted".
# Überschreiben in einstellungen.sh: IMRES_DREHEN=normal|inverted|left|right
# Touch separat: IMRES_TOUCH_DREHEN=normal|inverted (Standard: wie der Bildschirm)
if [ -z "$IMRES_DREHEN" ]; then
  case "${ZYNTHIAN_KIT_VERSION:-}" in V5*) IMRES_DREHEN=inverted ;; *) IMRES_DREHEN=normal ;; esac
fi
IMRES_TOUCH_DREHEN="${IMRES_TOUCH_DREHEN:-$IMRES_DREHEN}"
for i in $(seq 1 10); do xrandr >/dev/null 2>&1 && break; sleep 0.5; done
AUSGANG=$(xrandr 2>/dev/null | awk '/ connected/{print $1; exit}')
if [ -n "$AUSGANG" ]; then xrandr --output "$AUSGANG" --rotate "$IMRES_DREHEN" 2>/dev/null
else xrandr -o "$IMRES_DREHEN" 2>/dev/null; fi
case "$IMRES_TOUCH_DREHEN" in
  inverted) MATRIX="-1 0 1 0 -1 1 0 0 1" ;; left) MATRIX="0 -1 1 1 0 0 0 0 1" ;;
  right) MATRIX="0 1 0 -1 0 1 0 0 1" ;; *) MATRIX="1 0 0 0 1 0 0 0 1" ;;
esac
xinput list --name-only 2>/dev/null | grep -i -E "touch|ft5|goodix|ili|edt" | while read -r GERAET; do
  xinput set-prop "$GERAET" "Coordinate Transformation Matrix" $MATRIX 2>/dev/null
done
echo "Imres: Bildschirm $AUSGANG → $IMRES_DREHEN, Touch → $IMRES_TOUCH_DREHEN"
# Mauszeiger verstecken
command -v unclutter >/dev/null && unclutter -idle 1 -root &

# Python mit den LED-Bibliotheken des Zynthian (board, neopixel_spi) – die liegen meist in dessen venv
PY=python3
for k in /zynthian/venv/bin/python3 /zynthian/venv/bin/python /usr/local/bin/python3 /usr/bin/python3; do
  [ -x "$k" ] && "$k" -c "import board, neopixel_spi" 2>/dev/null && { PY="$k"; break; }
done
echo "Imres: Tasten/LEDs mit $PY"
# Der Tasten-Helfer wird bewacht (seit 1.26): endet er (Absturz, vom System beendet), startet er nach 1 s neu –
# vorher lief er nur einmal, und danach waren alle Tasten und LEDs bis zum nächsten Programmwechsel tot.
( KIND=""; trap '[ -n "$KIND" ] && kill "$KIND" 2>/dev/null; exit 0' TERM INT HUP
  while true; do "$PY" "$HIER/imres-tasten.py" & KIND=$!; wait "$KIND"; sleep 1; done ) &
TASTEN=$!
# Marke für die Brücke: nur solange die Bühne läuft, hört sie MIDI mit
touch /run/imres-buehne.laeuft 2>/dev/null
trap 'kill $TASTEN 2>/dev/null; rm -f /run/imres-buehne.laeuft' EXIT

# warten, bis die Brücke antwortet
for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:8790/zyn/status && break; sleep 0.5; done

BROWSER=$(command -v chromium || command -v chromium-browser)
PROFIL=/zynthian/zynthian-my-data/imres/profil
mkdir -p "$PROFIL"
# nach einem Stromausfall keine "Wiederherstellen?"-Frage
sed -i 's/"exited_cleanly":false/"exited_cleanly":true/; s/"exit_type":"[^"]*"/"exit_type":"Normal"/' "$PROFIL/Default/Preferences" 2>/dev/null

# Sparflamme: alles abschalten, was Chromium nebenher für sich selbst tut (Update-Suche für Bausteine, Meldungen
# nach Hause, Erweiterungen, Passwort-Speicher, Abgleich). Das sind genau die Dinge, die mitten im Spielen kurz
# Rechenzeit und Kartenzugriffe ziehen. Am Pult selbst ändert sich nichts.
# Abschalten (falls je nötig): IMRES_CHROMIUM_SPAR=0 in einstellungen.sh
SPAR=""
if [ "${IMRES_CHROMIUM_SPAR:-1}" != "0" ]; then
  SPAR="--disable-background-networking --disable-component-update --disable-sync --disable-extensions --disable-default-apps
        --no-default-browser-check --disable-breakpad --disable-domain-reliability --disable-client-side-phishing-detection
        --password-store=basic --disable-background-timer-throttling --disable-renderer-backgrounding
        --disable-backgrounding-occluded-windows"
fi

GRAFIK="$HIER/../../grafik.sh"; SCHNELL=0
while true; do
  # Test „Grafikchip zum Zeichnen“ (Pult → System): Schalter aus grafik.sh – stürzt der Browser damit zweimal gleich ab, wird er zurückgenommen
  IMRES_CHROMIUM_GPU=""; [ -f "$GRAFIK" ] && source "$GRAFIK"
  START=$(date +%s)
  "$BROWSER" --no-sandbox --kiosk --user-data-dir="$PROFIL" \
    --autoplay-policy=no-user-gesture-required --alsa-output-device=imres --alsa-input-device=imresin --audio-buffer-size=${IMRES_AUDIO_PUFFER:-1024} --use-fake-ui-for-media-stream --noerrdialogs --disable-infobars --no-first-run \
    --disable-session-crashed-bubble --disable-translate --disable-features=Translate,MediaRouter,CalculateNativeWinOcclusion,OptimizationHints \
    $SPAR \
    --overscroll-history-navigation=0 --disable-pinch --check-for-update-interval=31536000 \
    --window-size=800,480 --window-position=0,0 \
    ${IMRES_CHROMIUM_EXTRA} ${IMRES_CHROMIUM_GPU} \
    "http://127.0.0.1:8790/zyn/start"
  # Absturz: kurz warten und neu starten (beendet wird die Sitzung über imres-modus)
  if [ -n "$IMRES_CHROMIUM_GPU" ] && [ $(( $(date +%s) - START )) -lt 25 ]; then
    SCHNELL=$((SCHNELL + 1)); if [ "$SCHNELL" -ge 2 ]; then mv -f "$GRAFIK" "$GRAFIK.abgestuerzt" 2>/dev/null; SCHNELL=0; fi
  else SCHNELL=0; fi
  sleep 2
done
