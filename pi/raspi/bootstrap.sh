#!/bin/bash
# CNCjs-Pro – Installation auf dem Raspberry Pi direkt aus GitHub.
# Aufruf auf dem Pi (als root, z. B. via sudo):
#   curl -fsSL https://raw.githubusercontent.com/Eguf72/CNCjs-pro/main/pi/raspi/bootstrap.sh | sudo bash -s --
# Trace-Ausgabe (falls etwas hakt):   PI_DEBUG=1 … | sudo bash -s --
# Optional Repo/Branch überschreiben:
#   … | sudo bash -s -- https://github.com/Eguf72/CNCjs-pro.git main
#
# Macht automatisch:
#   1) apt-Grundpakete (git, Node.js, Chromium, X, Plymouth …)
#   2) Repo nach /opt/cncjs-pro klonen (bzw. aktualisieren bei Update)
#   3) Pendant bauen (npm install + build:mount auf dem Pi)
#   4) komplette Einrichtung über pi/raspi/setup-pi.sh
#      (CNCjs-Dienst, Kiosk-Chromium Vollbild, Plymouth-Splash mit
#       CNCjs-Logo, CNCjs-Pro-Secret in ~/.cncrc + Pendant-Config)
set -eu

echo "[cncjs-pro] Bootstrap läuft – Version $(date '+%F %H:%M') …"
echo "[cncjs-pro] Fortschritt wird unten fortlaufend gemeldet; bei Abbruch zeigt der Fehler die Ursache."

if [ "${PI_DEBUG:-0}" = "1" ]; then
  echo "[cncjs-pro] Debug-Modus (set -x) aktiv."
  set -x
fi

GITHUB_URL="${1:-https://github.com/Eguf72/CNCjs-pro.git}"
GITHUB_BRANCH="${2:-main}"
GITHUB_TOKEN="${3:-${GITHUB_TOKEN:-}}"   # arg 3 = Token (sudo streift Umgebungsvariablen)
APP_DIR=/opt/cncjs-pro

trap 'echo "[cncjs-pro] ABGEbrochen (Zeile $LINENO, Exit $?) – bitte Meldung an uns melden."; echo "[cncjs-pro] Diagnose (falls vorhanden): tail -n 40 /var/log/cncjs-pro-bootstrap-apt.log"' ERR

if [ "$(id -u)" != "0" ]; then
  echo "Bitte als root ausführen (z. B.: curl … | sudo bash -s --)."
  exit 1
fi

# --- Boot-Partition schreibbar schalten (Boot-Schreibschutz aus) ------------
# Beim Overlay-Betrieb wird /boot/firmware read-only gemountet — dann scheitern
# cmdline.txt-Bearbeitung UND plymouth/update-initramfs
# („cp: cannot create '/boot/firmware/initramfs8': Read-only file system").
BOOT_DIR=""
for _d in /boot/firmware /boot; do
  [ -f "$_d/cmdline.txt" ] && BOOT_DIR="$_d" && break
done
fix_boot_fstab() {
  [ -n "$BOOT_DIR" ] && [ -f /etc/fstab ] || return 0
  cp -a /etc/fstab /etc/fstab.bootstrap-bak 2>/dev/null || true
  awk '(/^[^#]/ && ($2=="/boot/firmware" || $2=="/boot")) {
         n = split($4, o, ","); s = ""
         for (i = 1; i <= n; i++) if (o[i] != "ro" && o[i] != "") s = (s == "" ? o[i] : s","o[i])
         if (s == "") s = "defaults"; $4 = s
       } { print }' /etc/fstab > /etc/fstab.tmp 2>/dev/null \
    && [ -s /etc/fstab.tmp ] && ! cmp -s /etc/fstab.tmp /etc/fstab \
    && mv /etc/fstab.tmp /etc/fstab \
    && echo "[cncjs-pro] fstab: 'ro' aus $BOOT_DIR-Eintrag entfernt (Sicherung: /etc/fstab.bootstrap-bak)" \
    || rm -f /etc/fstab.tmp
  return 0
}
if [ -n "$BOOT_DIR" ]; then
  if touch "$BOOT_DIR/.cncjs-pro-rwtest" 2>/dev/null; then
    rm -f "$BOOT_DIR/.cncjs-pro-rwtest"
    fix_boot_fstab
  else
    mount -o remount,rw "$BOOT_DIR" 2>/dev/null || true
    if touch "$BOOT_DIR/.cncjs-pro-rwtest" 2>/dev/null; then
      rm -f "$BOOT_DIR/.cncjs-pro-rwtest"
      fix_boot_fstab
      echo "[cncjs-pro] $BOOT_DIR war read-only → remount rw; fstab-Korrektur erfolgt."
    else
      echo "FEHLER: $BOOT_DIR bleibt read-only — bitte prüfen: mount | grep boot"
      exit 1
    fi
  fi
fi

# --- Overlay-Dateisystem (overlayroot)? Änderungen laufen dann nur im RAM und ---
# wären beim Neustart verloren. Der Installer entfernt den Schalter aus der
# cmdline.txt (jetzt, da /boot schreibbar) und bittet um Neustart + erneuten
# Aufruf. (raspi-config-Funktion heißt korrekt „do_overlayfs" – manuell:
# sudo raspi-config nonint do_overlayfs 1)
FST="$(findmnt -no FSTYPE / 2>/dev/null || true)"
case "$FST" in
  *overlay*)
    echo "[cncjs-pro] OVERLAY-Dateisystem aktiv (Root-Änderungen nur im RAM — nach Reboot weg)."
    echo "[cncjs-pro] Deaktiviere overlayroot …"
    if [ -n "$BOOT_DIR" ] && [ -f "$BOOT_DIR/cmdline.txt" ]; then
      cp -a "$BOOT_DIR/cmdline.txt" "$BOOT_DIR/cmdline.txt.bootstrap-bak" 2>/dev/null || true
      sed -i -E 's/(^|[[:space:]])overlayroot=[^ ]*//g; s/(^|[[:space:]])boot=overlay//g; s/[[:space:]]+/ /g; s/^ //; s/ $//' "$BOOT_DIR/cmdline.txt" 2>/dev/null || true
      LEFT="$(grep -Eo 'overlayroot=[^ ]*|boot=overlay' "$BOOT_DIR/cmdline.txt" 2>/dev/null | grep -v 'overlayroot=disabled' | tr '\n' ';' || true)"
      if [ -n "$LEFT" ] && grep -q '^do_overlayfs()' /usr/bin/raspi-config 2>/dev/null; then
        echo "[cncjs-pro] raspi-config-Overlay-Funktion zusätzlich aufrufen (kann Minuten dauern) …"
        raspi-config nonint do_overlayfs 1 2>&1 | tail -n 12 || true
        LEFT="$(grep -Eo 'overlayroot=[^ ]*|boot=overlay' "$BOOT_DIR/cmdline.txt" 2>/dev/null | grep -v 'overlayroot=disabled' | tr '\n' ';' || true)"
      fi
      if [ -n "$LEFT" ]; then
        echo "FEHLER: Overlay-Schalter blieb aktiv: $LEFT"
        echo "        Bitte manuell: sudo raspi-config → Performance Options → Overlay File System → deaktivieren"
        exit 1
      fi
      echo "[cncjs-pro] ⇒ overlayroot-Schalter entfernt (Sicherung: cmdline.txt.bootstrap-bak)."
    else
      echo "FEHLER: cmdline.txt nicht gefunden — Overlay bitte manuell per raspi-config deaktivieren."
      exit 1
    fi
    echo ""
    echo "[cncjs-pro] JETZT NEUSTARTEN und danach denselben Befehl erneut ausführen:"
    echo "[cncjs-pro]   sudo reboot"
    exit 1
    ;;
esac

export DEBIAN_FRONTEND=noninteractive

# --- Root-Dateisystem auf die volle Kartengröße erweitern --------------
# Ohne diesem Schritt bleiben ca. 2–3 GB frei und apt bricht mit
# „No space left on device" ab. parted (im Lite-Image enthalten) vergrößert
# die Partition, resize2fs wächst das Dateisystem online.
#
# Geräteerkennung: /proc/cmdline root= ist overlay-sicher (findmnt kann bei
# Overlayroot etwas wie /home/<user>/overlayroot liefern) mit Fall-back auf
# findmnt + readlink (/dev/root -> /dev/mmcblk0p2).
cmdline_root() {
  local kv r
  kv=$(sed 's/.*\broot[=:]//' /proc/cmdline | cut -d' ' -f1) || true
  r=""
  case "$kv" in
    PARTUUID=*|PARTLABEL=*)
      # /dev/disk/by-partuuid|by-label sind zuverlässige Auflösungen –
      # auch wenn lsblk/overlay im Weg sind.
      local id="${kv#*=}"
      [ -e "/dev/disk/by-partuuid/$id" ] && r=$(readlink -f "/dev/disk/by-partuuid/$id")
      [ -z "$r" ] && [ -e "/dev/disk/by-label/$id" ] && r=$(readlink -f "/dev/disk/by-label/$id")
      [ -z "$r" ] && r=$(awk -v u="$(echo "$id" | tr 'A-Z' 'a-z')" 'tolower($2)=="0" || index(tolower($0),tolower(u)) {print $1; exit}' <(lsblk -dno PATH,PARTUUID,PARTLABEL 2>/dev/null) | head -n1)
      ;;
    /dev/*) r=$(readlink -f "$kv" 2>/dev/null || echo "$kv") ;;
    sd*|mmcblk*|nvme*|vd*) r="/dev/$kv" ;;
    *) r="" ;;
  esac
  [ -n "$r" ] && echo "$r"
  return 0
}

ROOT_PART="$(cmdline_root)"
if [ -z "${ROOT_PART:-}" ] || [ ! -b "$ROOT_PART" ]; then
  ROOT_PART="$(findmnt / -o SOURCE -n)"
  ROOT_PART="$(readlink -f "$ROOT_PART")"          # /dev/root -> /dev/mmcblk0p2
fi
if [ -z "${ROOT_PART:-}" ] || [ ! -b "$ROOT_PART" ]; then
  echo "[cncjs-pro] Root-Gerät nicht ermittelbar."
  echo "[cncjs-pro]   findmnt / -> $(findmnt / -o SOURCE -n 2>&1)"
  echo "[cncjs-pro]   /proc/cmdline root= -> $(sed 's/.*\broot[=:]//' /proc/cmdline | cut -d' ' -f1)"
  echo "[cncjs-pro]   lsblk:\n$(lsblk 2>&1 | head -n 12)"
  exit 1
fi
DISK="$(lsblk -no pkname "$ROOT_PART" 2>/dev/null | head -n1 | sed 's#^#/dev/#')"
if [ -z "$DISK" ] || [ ! -b "$DISK" ]; then
  case "$ROOT_PART" in
    *mmcblk*) DISK="${ROOT_PART%p[0-9]*}" ;;
    *)        DISK="${ROOT_PART%[0-9]}"  ;;
  esac
fi
PART_NUM="$(echo "$ROOT_PART" | grep -o '[0-9]*$' || true)"
if ! [ -b "$DISK" ] || [ -z "$PART_NUM" ]; then
  echo "[cncjs-pro] Root-Gerät/Partition nicht ermittelbar:"
  echo "[cncjs-pro]   ROOT_PART=$ROOT_PART · DISK=$DISK · PART_NUM=${PART_NUM:-leer}"
  exit 1
fi
echo "[cncjs-pro] OK — Root: $ROOT_PART auf $DISK (Partition $PART_NUM)"

echo "→ Root-Dateisystem erweitern ($ROOT_PART auf $DISK, Partition $PART_NUM) …"
apt-get clean 2>/dev/null || true
rm -rf /var/lib/apt/lists/* 2>/dev/null || true
echo "→ dpkg-/apt-Reparatur nach abgebrochenen Läufen (kann Minuten dauern) …"
dpkg --configure -a 2>/dev/null || true            # abgebrochenes apt reparieren
apt-get -f install -y 2>/dev/null || true
echo "→ Partition/Dateisystem erweitern …"
parted -s "$DISK" resizepart "$PART_NUM" 100% 2>/dev/null || true
resize2fs "$ROOT_PART" 2>/dev/null || true
echo "→ Freier Platz: $(df -h / | awk 'NR==2 {print $4}')"
if [ "$(df -BG / | awk 'NR==2 {print $4}' | tr -d 'G')" -lt 2 ]; then
  echo "FEHLER: weniger als 2 GB frei – bitte ≥ 16-GB-Karte verwenden."
  exit 1
fi

echo "→ apt-Pakete …"
apt-get update -y

# apt-Ausgabe immer mitprotokollieren (bei Abbruch sichtbar, Log im Dateisystem)
APT_LOG=/var/log/cncjs-pro-bootstrap-apt.log
: > "$APT_LOG"
apt_get() {  # Pakete installieren, Ausgabe live + ins Log; Exit-Code von apt-get
  apt-get install -y --no-install-recommends "$@" 2>&1 | tee -a "$APT_LOG"
  return "${PIPESTATUS[0]}"
}

# /boot aufräumen: Überbleibsel von Overlay-Experimenten + alte Backups
BOOT_FW=/boot/firmware
[ -d "$BOOT_FW" ] || BOOT_FW=/boot
rm -f "$BOOT_FW"/initrd.img-*-overlay "$BOOT_FW"/initramfs*-overlay* \
      "$BOOT_FW"/*.bak "$BOOT_FW"/*.dpkg-bak 2>/dev/null || true
echo "→ /boot frei: $(df -h "$BOOT_FW" 2>/dev/null | awk 'NR==2 {print $4}') · Root frei: $(df -h / | awk 'NR==2 {print $4}') (~50 MB freie /boot-Firmware nötig)"

# dpkg-Residuen aus früheren Läufen: halb konfigurierte Optionspakete
# (plymouth) entfernen, statt alle an der Kern-Installation zu hindern
dpkg --purge --force-depends plymouth-themes plymouth-label plymouth 2>&1 | tee -a "$APT_LOG" || true
dpkg --configure -a 2>&1 | tee -a "$APT_LOG" || true

# Kernpakete — Pflicht. Bei Fehler: Reparatur + 2. Versuch, danach Abbruch mit Log.
if ! apt_get git nodejs npm build-essential curl rsync sudo \
     chromium xserver-xorg xserver-xorg-video-fbdev xinit x11-xserver-utils \
     unclutter-xfixes; then
  echo "→ apt-Fehler bei Kernpaketen — Reparatur + 2. Versuch …"
  dpkg --configure -a 2>&1 | tee -a "$APT_LOG" || true
  apt-get -f install -y 2>&1 | tee -a "$APT_LOG" || true
  if ! apt_get git nodejs npm build-essential curl rsync sudo \
       chromium xserver-xorg xserver-xorg-video-fbdev xinit x11-xserver-utils \
       unclutter-xfixes; then
    echo "→ weiterhin Fehler; letzte Log-Zeilen:"
    tail -n 25 "$APT_LOG" || true
    echo "FEHLER: Kernpakete unvollständig — Abbruch. Vollständiges Log: $APT_LOG"
    exit 100
  fi
fi

# plymouth (nur für den Boot-Splash) — darf scheitern, das System läuft auch ohne
if ! apt_get plymouth plymouth-themes plymouth-label; then
  echo "→ HINWEIS: plymouth ließ sich nicht vollständig einrichten (nur Boot-Splash betrifft das)."
  echo "→ Details — letzte Log-Zeilen:"
  tail -n 15 "$APT_LOG" || true
fi

apt-get clean 2>/dev/null || true
rm -rf /var/lib/apt/lists/* 2>/dev/null || true
echo "[cncjs-pro] apt-Pakete OK."

echo "→ Repository holen ($GITHUB_URL @$GITHUB_BRANCH) …"
CLONE_URL="$GITHUB_URL"
if [ -n "${GITHUB_TOKEN:-}" ]; then
  # Privates Repo: Token in die HTTPS-Clone-URL
  CLONE_URL="https://${GITHUB_TOKEN}@github.com/${GITHUB_URL#https://github.com/}"
fi
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch origin "$GITHUB_BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$GITHUB_BRANCH"
else
  rm -rf "$APP_DIR.tmp"
  git clone --depth 1 --branch "$GITHUB_BRANCH" "$CLONE_URL" "$APP_DIR.tmp"
  rm -rf "$APP_DIR"
  mv "$APP_DIR.tmp" "$APP_DIR"
fi

echo "→ Pendant bauen (dauert einige Minuten auf dem Pi) …"
npm --prefix "$APP_DIR/pendant" install
npm --prefix "$APP_DIR/pendant" run build:mount
[ -f "$APP_DIR/pendant/dist/index.html" ] || { echo "Build fehlgeschlagen."; exit 1; }

echo "→ Grundkonfiguration (CNCjs-Dienst, Kiosk, Splash) …"
export APP_DIR
export BUILD_PENDANT=0
exec bash "$APP_DIR/pi/raspi/setup-pi.sh"
