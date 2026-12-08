#!/bin/bash
# CNCjs-Pro Raspberry-Pi-Installation (läuft auf dem Pi als root).
# Teil des Pi-Kits: wird von pi/install-over-ssh.sh auf den Pi kopiert und
# dort einmalig ausgeführt. Voraussetzung: Raspberry Pi OS Lite (Bookworm)
# geflasht, Netz (Ethernet/WLAN), SSH erreichbar.
set -eu

APP_DIR=/opt/cncjs-pro
CNC_USER=cncjs
LOG=/var/log/cncjs-pro-setup.log
exec 3>&2                 # Terminal-Ausgabe sichern (vor der Log-Umleitung)
exec >>"$LOG" 2>&1
echo "=== cncjs-pro Pi-Setup $(date) ==="

fail() { echo "FEHLER: $*" >&3; echo "FEHLER: $*"; exit 1; }

# --- Quellen: zwei Modi
#   Git-Modus  (APP_DIR zeigt auf das geklonte GitHub-Repo, BUILD_PENDANT=1
#              wird von pi/raspi/bootstrap.sh gesetzt): Programm bauen.
#   Kit-Modus  (Komplett-Paket liegt neben diesem Skript): Programm kopieren.
APP_DIR="${APP_DIR:-/opt/cncjs-pro}"
BUILD_PENDANT="${BUILD_PENDANT:-0}"
# PKG = Repo-Root. Robust ohne Annahme über die Ablagetiefe: Wir suchen das
# Verzeichnis, das pi/kiosk/start-kiosk.sh enthält (beide Aufrufweisen:
# /x/pi/raspi/setup-pi.sh → Repo-Root liegt zwei Ebenen höher).
PKG=""
for _cand in "$(cd "$(dirname "$0")/../.." && pwd)" "$(cd "$(dirname "$0")/.." && pwd)"; do
  if [ -f "$_cand/pi/kiosk/start-kiosk.sh" ]; then
    PKG="$_cand"
    break
  fi
done
[ -n "$PKG" ] || fail "Kit-Layout nicht erkannt — pi/kiosk/start-kiosk.sh nicht neben diesem Skript gefunden ($0)."

if [ ! -f "$APP_DIR/pendant/package.json" ] && [ ! -d "$APP_DIR/.git" ]; then
  fail "Konnte die Programmquelle nicht finden (APP_DIR=$APP_DIR)."
fi

# --- Pakete
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y --no-install-recommends \
  nodejs npm build-essential \
  chromium \
  xserver-xorg xserver-xorg-video-fbdev xinit x11-xserver-utils \
  unclutter-xfixes \
  cifs-utils nfs-common \
  curl rsync git
# plymouth nur für den Boot-Splash — Scheitern darf die Einrichtung nicht anhalten
apt-get install -y --no-install-recommends plymouth plymouth-themes plymouth-label 2>/dev/null \
  || echo "Hinweis: plymouth nicht vollständig einrichtbar (Boot-Splash ohne Funktion); CNCjs läuft trotzdem."

# --- Benutzer
id -u "$CNC_USER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$CNC_USER"
usermod -aG video,input,tty,render "$CNC_USER" 2>/dev/null || true

# --- Programm nach /opt/cncjs-pro
if [ ! -d "$APP_DIR/.git" ]; then
  # Kit-Modus: Paket kopieren (Git-Modus: liegt schon im Klon)
  rsync -a "$PKG/" "$APP_DIR/"
fi

# --- Pendant bauen (Git-Modus: Quellcode von GitHub, build auf dem Pi)
if [ ! -f "$APP_DIR/pendant/dist/index.html" ]; then
  if [ "$BUILD_PENDANT" = "1" ]; then
    echo "→ Pendant bauen (dauert einige Minuten) …"
    npm --prefix "$APP_DIR/pendant" install
    npm --prefix "$APP_DIR/pendant" run build:mount
  else
    fail "pendant/dist fehlt (zuvor 'npm run build:mount' ausführen und Kit neu erstellen oder bootstrap.sh aus GitHub nutzen)."
  fi
fi
[ -f "$APP_DIR/pendant/dist/index.html" ] || fail "pendant/dist fehlt nach dem Kopieren."

# --- Secret erzeugen; gleiche Secret in ~/.cncrc UND Pendant-Konfiguration
SECRET="$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)"
CNC_HOME="/home/$CNC_USER"
mkdir -p "$CNC_HOME"
cat > "$CNC_HOME/.cncrc" <<EOF
{
  "secret": "$SECRET",
  "mountPoints": [
    { "route": "/pendant", "target": "$APP_DIR/pendant/dist" }
  ]
}
EOF
chown "$CNC_USER:$CNC_USER" "$CNC_HOME/.cncrc"

python3 - "$APP_DIR/pendant/dist/config.json" "$SECRET" <<'PY'
import json, sys
p, secret = sys.argv[1], sys.argv[2]
with open(p) as f: c = json.load(f)
c['secret'] = secret
c['host'] = ''
c['port'] = 8000
c['controllerType'] = 'Grbl'
with open(p, 'w') as f: json.dump(c, f, indent=2)
PY

# --- CNCjs (Grundprogramm-Server) installieren + Dienst
npm install -g cncjs
CNC_BIN="$(command -v cncjs || echo /usr/local/bin/cncjs)"

cat > /etc/systemd/system/cncjs.service <<EOF
[Unit]
Description=CNCjs Server (cncjs-pro Grundprogramm)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$CNC_USER
Environment=HOME=$CNC_HOME
WorkingDirectory=$CNC_HOME
ExecStart=$CNC_BIN --port 8000 --host 0.0.0.0
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable cncjs.service
systemctl start cncjs.service

# --- Kiosk-Skript + Dienst (X ohne Desktop, Chromium Vollbild)
mkdir -p /etc/kiosk
cp "$PKG/pi/kiosk/start-kiosk.sh" /etc/kiosk/start-kiosk.sh
chmod +x /etc/kiosk/start-kiosk.sh

XID="$(id -u "$CNC_USER")"
cat > /etc/systemd/system/kiosk.service <<EOF
[Unit]
Description=Kiosk-Browser (CNCjs-Pro Pendant)
After=cncjs.service plymouth-quit.service
Wants=cncjs.service

[Service]
Type=simple
User=$CNC_USER
PAMName=login
Environment=HOME=$CNC_HOME
WorkingDirectory=$CNC_HOME
Environment=XDG_RUNTIME_DIR=/run/user/$XID
# VT-Bezogenheit: X braucht ein logind-Terminal zum Übernehmen (sonst
# „activating"-Loop durch Abbruch von Xorg – Permission am Console-Gerät).
TTYPath=/dev/tty7
TTYReset=yes
TTYVHangup=yes
TTYVTDisallocate=yes
UtmpIdentifier=tty7
StandardInput=tty
ExecStartPre=/bin/mkdir -p /run/user/$XID
ExecStartPre=/bin/chown $CNC_USER:$CNC_USER /run/user/$XID
ExecStart=/usr/bin/xinit /etc/kiosk/start-kiosk.sh -- :0 vt7 -nolisten tcp
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable kiosk.service

# --- System-Helper (Pi-Statistik, Auflösung, GPIO, Netzlaufwerke) ----------
# Kleiner Python-Dienst auf Port 8100; mutierende Aufrufe brauchen den
# Pendant-Secret als Bearer-Token (steht in der Pendant-Konfiguration).
mkdir -p /etc/cncjs-pro
cat > /etc/systemd/system/cncjs-pro-helper.service <<EOF
[Unit]
Description=cncjs-pro System-Helper (Statistik/Auflösung/GPIO/Mounts)
After=multi-user.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 $APP_DIR/pi/system/cncjs-pro-helper.py
Environment=HELPER_SECRET_FILE=$APP_DIR/pendant/dist/config.json
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable cncjs-pro-helper.service
systemctl restart cncjs-pro-helper.service

# --- Plymouth-Bootsplash mit CNCjs-Logo
mkdir -p /usr/share/plymouth/themes/cncjs
cp "$PKG/pi/splash/cncjs.png" /usr/share/plymouth/themes/cncjs/cncjs.png
cat > /usr/share/plymouth/themes/cncjs/cncjs.plymouth <<'EOF'
[Plymouth Theme]
Name=CNCjs
Description=CNCjs-Pro Kiosk-Splash
ModuleName=script

[script]
ImageDir=/usr/share/plymouth/themes/cncjs
ScriptFile=/usr/share/plymouth/themes/cncjs/cncjs.script
EOF
cat > /usr/share/plymouth/themes/cncjs/cncjs.script <<'EOF'
// CNCjs-Pro Boot-Splash: CNCjs-Logo zentriert auf schwarzem Grund.
Window.SetBackgroundTopColor(0.0, 0.0, 0.0);
Window.SetBackgroundBottomColor(0.0, 0.0, 0.0);

logo.image = Image("cncjs.png");
ratio = logo.image.GetHeight() / logo.image.GetWidth();
max_w = Window.GetWidth() * 0.42;
logo.image = logo.image.Scale(max_w, max_w * ratio);
logo.sprite = Sprite(logo.image);

fun position() {
    logo.x = Window.GetWidth() / 2 - logo.image.GetWidth() / 2;
    logo.y = Window.GetHeight() / 2 - logo.image.GetHeight() / 2;
    logo.sprite.SetPosition(logo.x, logo.y, 2);
}
position();

Plymouth.SetRefreshFunction(function() { position(); });
Plymouth.SetQuitFunction(function() { });
EOF

if command -v plymouth-set-default-theme >/dev/null 2>&1; then
  echo "→ setze plymouth-Theme 'cncjs' …" >&3
  if plymouth-set-default-theme cncjs; then
    echo "→ plymouth-Theme aktiv: $(plymouth-set-default-theme 2>/dev/null)" >&3
    update-initramfs -u 2>&1 | tail -n 4
    if [ "${PIPESTATUS[0]}" != "0" ]; then
      echo "Hinweis: update-initramfs schlug fehl — Boot-Splash fällt auf Standard zurück." >&3
    fi
  else
    echo "FEHLER beim Setzen des Themes — Details im Log oben: $LOG" >&3
  fi
else
  echo "Hinweis: plymouth nicht verfügbar — Boot-Splash wird übersprungen (CNCjs läuft trotzdem)." >&3
fi

# --- Boot-Bildtext unterdrücken (console-Text beim Boot)
BOOT_DIR=""
for d in /boot/firmware /boot; do
  [ -f "$d/cmdline.txt" ] && BOOT_DIR="$d" && break
done
[ -n "$BOOT_DIR" ] || fail "cmdline.txt nicht gefunden."
if ! grep -qE '(^| )quiet( |$)' "$BOOT_DIR/cmdline.txt"; then
  printf ' quiet' >> "$BOOT_DIR/cmdline.txt"
fi
if ! grep -qE '(^| )splash( |$)' "$BOOT_DIR/cmdline.txt"; then
  printf ' splash' >> "$BOOT_DIR/cmdline.txt"
fi
grep -q 'logo.nologo' "$BOOT_DIR/cmdline.txt" || printf ' logo.nologo' >> "$BOOT_DIR/cmdline.txt"
grep -q 'vt.global_cursor_default=0' "$BOOT_DIR/cmdline.txt" || printf ' vt.global_cursor_default=0' >> "$BOOT_DIR/cmdline.txt"
grep -q 'disable_splash=1' "$BOOT_DIR/config.txt" || printf 'disable_splash=1\n' >> "$BOOT_DIR/config.txt"
grep -q 'boot_delay=0' "$BOOT_DIR/config.txt" || printf 'boot_delay=0\n' >> "$BOOT_DIR/config.txt"

# --- Zeitzone / Hostname
timedatectl set-timezone Europe/Berlin 2>/dev/null || true
hostnamectl set-hostname cncjs-pro 2>/dev/null || true

# --- Dienste (neu) starten + Diagnose direkt sichtbar machen ----------------
# Kein Reboot nötig: Der Kiosk startet sofort auf dem angeschlossenen Bildschirm.
systemctl restart cncjs.service || true
systemctl restart kiosk.service || true
sleep 8
STATUS=$( echo "cncjs: $(systemctl is-active cncjs.service 2>&1) · kiosk: $(systemctl is-active kiosk.service 2>&1) · enabled: $(systemctl is-enabled kiosk.service 2>&1)" )
echo "$STATUS" >&3
PENDANT_HTTP=$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/pendant/ 2>/dev/null || echo '?')
echo "→ Pendant-Test: HTTP $PENDANT_HTTP (200 = Mountpoint ok)" >&3
echo "→ letzte kiosk-Journal-Zeilen (falls leer, Dienst lief nie):" >&3
systemctl daemon-reload
journalctl -u kiosk -n 12 --no-pager 2>&1 | tail -n 12 >&3 || true
echo "$STATUS"
echo "Setup abgeschlossen. Pendant: http://<pi-ip>:8000/pendant/ (Kiosk öffnet es automatisch)." >&3
sync
systemctl reboot
