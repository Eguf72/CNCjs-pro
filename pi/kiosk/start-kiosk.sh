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
