#!/bin/bash
# CNCjs-Pro auf einem Raspberry Pi installieren – Quellcode aus GitHub.
# Lokal aufrufen:
#   ./pi/install-over-ssh.sh pi@<pi-adresse>
#
# Ablauf:
#   - Ist die Repo-Datei auf raw.githubusercontent.com öffentlich erreichbar,
#     klappt die Variante „GitHub-Bootstrap“: der Pi klont selbst aus GitHub.
#   - Bei privatem Repo (404/401) schaltet das Skript automatisch auf
#     rsync aus deinem LOKALEN Git-Repository um (dann kommt der Code vom
#     Rechner, git-Pull-Updates später per install-over-ssh oder ssh git pull).
#
# Optional:
#   GITHUB_URL=… GITHUB_BRANCH=… …                            anderes Repo/Branch
#   GitHub-Token aus _privat_/GitHub.txt wird automatisch gelesen.
set -eu

TARGET="${1:-}"
GITHUB_URL="${GITHUB_URL:-https://github.com/Eguf72/CNCjs-pro.git}"
GITHUB_BRANCH="${GITHUB_BRANCH:-main}"
RAW="https://raw.githubusercontent.com/Eguf72/CNCjs-pro/${GITHUB_BRANCH}/pi/raspi/bootstrap.sh"

# Token automatisch aus dem privaten Ordner (falls vorhanden, gitignored).
# Das File darf Text enthalten ("GitHub.com Token:" + Token) — extrahiert
# wird der Token aus der letzten nicht-leeren Zeile, bereinigt um Text.
GITHUB_TOKEN="${GITHUB_TOKEN:-}"
TOKEN_FILE="$(cd "$(dirname "$0")/.." 2>/dev/null && pwd)/_privat_/GitHub.txt"
if [ -z "$GITHUB_TOKEN" ] && [ -f "$TOKEN_FILE" ]; then
  GITHUB_TOKEN="$(awk 'NF {line=$0} END {print $0}' "$TOKEN_FILE" \
    | sed -e 's/[^A-Za-z0-9_-]//g' \
    | grep -E '^(ghp_|gho_|github_pat_|ghs_)' || true)"
fi

if [ -z "$TARGET" ]; then
  echo "Aufruf: $0 <user@pi-host>   (z. B. $0 pi@192.168.1.42)"
  echo "Optional: GITHUB_TOKEN=… GITHUB_URL=… GITHUB_BRANCH=…"
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ -d "$ROOT/pendant" ] || { echo "✗ bitte aus dem Projekt-Root ausführen"; exit 1; }

REACH="$(curl -sSL ${GITHUB_TOKEN:+-H "Authorization: Bearer $GITHUB_TOKEN"} \
  -o /dev/null -w '%{http_code}' "$RAW" || echo 000)"
echo "→ GitHub-Erreichbarkeit: $REACH"

if [ "$REACH" = "200" ]; then
  # Öffentlich (oder Token im Curl): Bootstrap direkt auf dem Pi ausführen.
  # Token zusätzlich als Argument (arg 3), damit sudo ihn zum Git-Klon durchreicht.
  # Download über codeload (Tarball) statt raw → immer die neueste Version.
  AUTH=""
  [ -n "$GITHUB_TOKEN" ] && AUTH="GITHUB_TOKEN=$GITHUB_TOKEN "
  TAR="https://codeload.github.com/${GITHUB_URL#https://github.com/}/tar.gz/refs/heads/${GITHUB_BRANCH}"
  echo "→ Installation auf $TARGET starten (GitHub-Quelle)…"
  ssh -t "$TARGET" "${AUTH} curl -fsSL -o /tmp/cncjs-pro.tar.gz ${GITHUB_TOKEN:+-H \"Authorization: Bearer \$GITHUB_TOKEN\"} '$TAR' && tar -xzf /tmp/cncjs-pro.tar.gz -C /tmp && sudo bash /tmp/CNCjs-pro-main/pi/raspi/bootstrap.sh '$GITHUB_URL' '$GITHUB_BRANCH' '${GITHUB_TOKEN}'"
  exit 0
fi

# --- Fallback: privates Repo / noch nicht gepusht → rsync aus dem lokalen Repo
echo "→ GitHub nicht öffentlich erreichbar – übertrage lokales Repository via rsync …"
REACH2="$(curl -sSL -o /dev/null -w '%{http_code}' "https://github.com/$GITHUB_URL" 2>/dev/null || echo 000)"
if [ -n "$GITHUB_TOKEN" ]; then
  CLONE_URL="https://${GITHUB_TOKEN}@github.com/${GITHUB_URL#https://github.com/}"
else
  CLONE_URL="${GITHUB_URL}"
fi

STAGE="$(mktemp -d)"
rsync -a --exclude node_modules --exclude .git --exclude .DS_Store \
  --exclude 'GitHub.txt' --exclude '_privat_' \
  "$ROOT/" "$STAGE/"
chmod +x "$STAGE/pi/raspi/setup-pi.sh" "$STAGE/pi/kiosk/start-kiosk.sh"

echo "→ Übertragen nach $TARGET:/opt/cncjs-pro …"
ssh "$TARGET" "sudo mkdir -p /opt && sudo rm -rf /opt/cncjs-pro.tmp"
rsync -a --rsync-path="sudo rsync" "$STAGE/" "$TARGET:/opt/cncjs-pro.tmp/"
rm -rf "$STAGE"

echo "→ Installation auf dem Pi starten …"
ssh -t "$TARGET" "sudo env APP_DIR=/opt/cncjs-pro.tmp BUILD_PENDANT=1 bash /opt/cncjs-pro.tmp/pi/raspi/setup-pi.sh"

echo
echo "✓ Fertig. Der Pi startet neu und zeigt danach im Vollbild-Kiosk das Pendant."
echo "  (Updates später: erneut ausführen oder auf dem Pi 'cd /opt/cncjs-pro && git pull' …
   wenn das Repo dort geklont wurde.)"
