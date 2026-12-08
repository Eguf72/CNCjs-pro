# CNCjs-Pro auf Raspberry Pi (Kiosk-Image) — Installation aus GitHub

Boot-Splash auf dem Pi: das CNCjs-PRO-Logo auf schwarzem Grund
([Vorschau](docs/images/boot-splash.png), Quelle: `pi/splash/cncjs.png`).

Komplette Anlage auf einem Raspberry Pi: **CNCjs-Server (Grundprogramm) +
CNCjs-Pro Pendant im Vollbild-Kiosk** – installiert **direkt aus GitHub**,
ohne Desktop, ohne Adresszeile, mit CNCjs-Logo als Boot-Splash.

## Schnellstart

**Variante A – vom Rechner (empfohlen):**

```bash
./pi/install-over-ssh.sh pi@<pi-adresse>
```

Das Skript verbindet sich per SSH und lässt auf dem Pi den Installer laufen,
der den Quellcode aus **diesem GitHub-Repository** klont, das Pendant auf dem
Pi baut und alles einrichtet (~10–20 Min je nach Pi).

**Variante B – direkt auf dem Pi (root):**

```bash
curl -fsSL -o /tmp/cncjs-pro.tar.gz https://codeload.github.com/Eguf72/CNCjs-pro/tar.gz/refs/heads/main && tar -xzf /tmp/cncjs-pro.tar.gz -C /tmp && sudo bash /tmp/CNCjs-pro-main/pi/raspi/bootstrap.sh
```

(Alternativ über raw.githubusercontent mit Token-Header, sobald das CDN
aktualisiert: `curl -H "Authorization: Bearer <token>" -fsSL <raw-URL> …`.)

## Voraussetzungen

1. Raspberry Pi 4/5 (Pi 3 funktioniert, Chromium ist aber langsamer),
   SD-Karte ≥ 16 GB, Netzwerk (Ethernet oder WLAN).
2. **Raspberry Pi OS Lite (64-bit, Bookworm)** mit dem Raspberry Pi Imager
   geflasht – dabei ⚙️: SSH aktivieren, Benutzer/Passwort setzen,
   ggf. WLAN konfigurieren.
3. GitHub-Repo öffentlich **oder** Token für den Download (Variante A nutzt
   `sudo bash -s -- <url> <branch>` – private Repos: Token-Header wie oben).

## Was eingerichtet wird (setup-pi.sh via bootstrap.sh)

- CNCjs + Pendant als systemd-Dienste (`cncjs.service`, `kiosk.service`)
- **System-Helper** (`cncjs-pro-helper.service`, Port 8100): Pi-Statistik,
  Auflösung, GPIO-Ausgänge, Netzlaufwerke (SMB/NFS) – vom Pendant unter
  „Einstellungen → System/Speicher" benutzt; mutierende Aufrufe brauchen den
  Pendant-Secret als Bearer-Token
- Plymouth-Bootsplash mit CNCjs-Logo, Hostname `cncjs-pro`
- Einstellungs-Untermenüs im Pendant (rechte Softkey-Spalte): **Maschine**,
  **Allgemein** (Sprache/Design/Nummernpad), **System**, **Speicher**, **Protokoll**

| Schritt | Inhalt |
| --- | --- |
| Pakete | Node.js, npm, build-essential, Chromium, X-Server (ohne Desktop), unclutter, Plymouth |
| Repo | `git clone https://github.com/Eguf72/CNCjs-pro.git` → `/opt/cncjs-pro` (Update: `git fetch` + `reset --hard`) |
| Build | Pendant auf dem Pi bauen (`npm install && npm run build:mount`) |
| CNCjs | `npm install -g cncjs`, systemd-Dienst `cncjs.service` (Port 8000) |
| Mount | `~/.cncrc` mit **generiertem Secret** + mountPoint `/pendant` → Pendant-`config.json` erhält dasselbe Secret |
| Kiosk | systemd-Dienst `kiosk.service`: X + Chromium `--kiosk` (keine Adresszeile, Cursor versteckt, DPMS aus) auf `http://127.0.0.1:8000/pendant/` |
| Splash | Plymouth-Theme `cncjs` mit CNCjs-Logo; `cmdline.txt quiet splash logo.nologo`, `disable_splash=1`, `boot_delay=0` |
| Helper | `cncjs-pro-helper.service`: System-Helper Port 8100 (Statistik/Auflösung/GPIO/Mounts aus den Pendant-Einstellungen); Pakete `cifs-utils`, `nfs-common` |
| Sonstiges | Zeitzone Europe/Berlin, Hostname `cncjs-pro`, Neustart in den Kiosk |

## Update

Auf dem Pi:

```bash
cd /opt/cncjs-pro && git fetch origin main && git reset --hard origin/main
npm --prefix pendant install && npm --prefix pendant run build:mount
sudo systemctl restart cncjs kiosk
```

… oder einfach Variante A/B erneut ausführen (Repo wird aktualisiert).

## Wartung

- Installations-Log: `cat /var/log/cncjs-pro-setup.log`
- Dienste: `systemctl status cncjs kiosk` · `journalctl -u cncjs -e`
- Pendant-Konfiguration: `/opt/cncjs-pro/pendant/dist/config.json`

## Dateien im Kit

| Datei | Zweck |
| --- | --- |
| `pi/install-over-ssh.sh` | Lokal: Installation per SSH starten (GitHub-Quelle) |
| `pi/raspi/bootstrap.sh`  | Auf dem Pi: apt → Repo-Klon → Build → Grundkonfiguration |
| `pi/raspi/setup-pi.sh`   | Auf dem Pi: CNCjs-Dienst, Kiosk, Splash, Secret |
| `pi/kiosk/start-kiosk.sh`| Kiosk-Start (wird nach `/etc/kiosk` installiert) |
| `pi/splash/cncjs.png`    | CNCjs-Logo (Boot-Splash) |
| `pi/splash/cncjs.plymouth` / `.script` | Plymouth-Theme |

## Häufige Probleme

- **Schwarzer Bildschirm**: `systemctl status kiosk` (`journalctl -u kiosk -e`);
  der Chromium-Start beim ersten Mal dauert etwas, der Dienst startet neu.
- **404 beim Bootstrap**: Repo/branch gepusht? Private Repos brauchen den
  Token-Header beim `curl` (aktuell: codeload-Tarball, siehe Schnellstart).
- **„No space left on device"**: Der Bootstrap erweitert Root-Partition/FS
  automatisch (parted/resize2fs); Karte sollte ≥ 16 GB sein.
- **Overlay-Dateisystem (overlayroot)**: Bei aktivem Overlay („Read-only
  Root", Änderungen nur im RAM, nach Reboot verloren) entfernt der Bootstrap
  den Schalter automatisch aus der `cmdline.txt` (Sicherung `.bootstrap-bak`)
  und schaltet die Boot-Partition schreibbar (ro aus `fstab`). Manuell:
  `sudo raspi-config nonint do_overlayfs 1` + `sudo reboot`
  (Funktion heißt `do_overlayfs`, *nicht* `overlay_fs`).
- **Texteingabe**: Onscreen-Nummernpad ist aktiv (Einstellungen → Info:
  deaktivierbar); USB-Tastatur funktioniert überall.
