#!/usr/bin/env bash
# Kiosk-Start: wartet auf CNCjs, versteckt den Cursor, startet Chromium
# im Vollbild-Kiosk-Modus (keine Adresszeile, keine Leisten).
set -u

export DISPLAY=${DISPLAY:-:0}

# Tastatur-Layout (DE) für eventuelle Eingaben
setxkbmap -layout de 2>/dev/null || true

# Cursor verbergen
unclutter -idle 0 -root -jitter 0 2>/dev/null &

xset s off -dpms 2>/dev/null || true
xsetroot -solid "#0b0f14" 2>/dev/null || true

# --- Monitor-Auflösung: native Modus wählen --------------------------------
# Xorg (modesetting) wählt oft einen Fallback (z. B. 1024x768). Wir nehmen
# für den angeschlossenen Ausgang den Modus mit der höchsten Pixelfläche.
if command -v xrandr >/dev/null 2>&1; then
  OUT="$(xrandr -q 2>/dev/null | awk '/ connected/ {print $1; exit}')"
  if [ -n "$OUT" ]; then
    MODE="$(xrandr -q 2>/dev/null | awk '
      / connected/      {c = 1; next}
      / disconnected/   {c = 0}
      c && $1 ~ /^[0-9]+x[0-9]/ {
        split($1, p, /[x_@]/)            # "1920x1080_60" → 1920, 1080
        area = (p[1] + 0) * (p[2] + 0)   # awk-Zahlenpräfix
        if (area > max) { max = area; best = $1 }
      } END { print best }')"
    if [ -n "$MODE" ]; then
      xrandr --output "$OUT" --mode "$MODE" 2>/dev/null || true
    fi
  fi
fi

# Auf CNCjs warten (max. ~120 s)
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:8000/pendant/ >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

exec chromium \
  --kiosk \
  --no-first-run \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --disable-features=Translate \
  --overscroll-history-navigation=0 \
  --disable-pinch \
  --hide-scrollbars \
  --start-maximized \
  --autoplay-policy=no-user-gesture-required \
  http://127.0.0.1:8000/pendant/
