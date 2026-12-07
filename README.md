# CNCjs-pro Pendant-UI für [CNCjs](https://cncjs.com)

<div align="center">

![CNCjs Logo](pi/splash/cncjs.png?sanitize=true "CNCjs")

[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](README.md)
[![License](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-macOS%20|%20Linux-lightgrey.svg)](README.md)

[**CNCjs**](https://cncjs.com) - A community of passionate makers, hobbyists and professional CNC machine enthusiasts.

</div>

---

## 🎯 Projektübersicht

Dies ist ein **modernes Pendant-UI / Touchscreen-Konsole** für [CNCjs](https://cncjs.com), entwickelt als **Update für bestehende CNCjs-Installationen**. Es verändert **keine cncjs-Kerndateien**, sondern wird über einen Mount-Point (`/pendant`) in die `.cncrc` eingetragen und dockt per Socket.IO + JWT an den laufenden Server an.

Ein vollautomatischer CAM-Programmeditor mit graphischer SVG-Vorschau, Parameter-Eingabe für verschiedene Zyklen, G-Code-Ausgabe und Exportmöglichkeiten – alles in einem cleanen, modernen Interface. 🚀

---

### 💡 Dankeschön an das CNCjs Team!

Ein riesiges Dankeschön an das **[CNCjs Team](https://cncjs.com)** für ihre herausragende, offene und community-getriebene Arbeitsweise! Die Idee von cncjs (Open Source, modular, leichtgewichtig) ist der Grundstein, auf dem wir hier ein modernes Pendant-UI bauen. Vielen Dank für euren Mut an Open Source – ihr habt uns die Freiheit gegeben, das Projekt so wie wir es wollen zu gestalten!

---

## ✨ Besondere Features

### 🔧 Pendant-Bedienung (Touchscreen / Tablet)

<div align="center">
  <img src="docs/images/uebersicht.jpeg" alt="CNCjs-pro Pendant: Position (WKS/MKS), T/F/S, JOG und Softkeys" width="800">
  <em>Hauptbild: Positionsanzeige (WKS/MKS), T/F/S-Override, JOG-Panel und Softkeys</em>
</div>

- **Topbar** mit Modus-Chip (AUTO/EINZEL), Marke, Status, Port und Datum/Uhrzeit
- **Positionsanzeige**: Werkzeugkoordinaten (WKS) / Maschinenkoordinaten (MKS) plus T/F/S (Tool/Feed/Spindle Override)
- **Position überschreiben**: Klick auf den Achsenwert → Onscreen-Nummernpad → übernimmt sofort (G92) im aktiven Koordinatensystem (WKS)
- **G-Code-Vorschau**: Farblich codierte Zeilen mit Syntax-Highlighting, Auto-Scroll und Live-Update während des Laufens
- **JOG-Bedienung**: D-Pad, Schrittweiten, Feedrate, Homing (G28), Zero-Set – eingebettet rechts neben dem Programm
- **MDI-Befehle**: Manuelle G-Cod-Eingabe mit Schnellbefehlen und Validierung
- **Antasten (Werkstück-Tasten)**: Probe-Widget (G38.2–G38.5, TLO/WCS, Tastplatten-Höhe, Rückzug) in einem eigenen Fenster mit Positionsanzeiche

### 🛠️ Werkzeugverwaltung

- **Werkzeugwechsel aus der Liste**: Softkey „M6 Wechsel" führt für die Cursor-Zeile `M6 T<n>` aus
- **Vollbild-Werkzeugliste** (100 Werkzeuge) mit Inline-Bearbeitung:
  - 12 Piktogramm-Typen (Outline-Stil: Schaftfräser, Kugelfräser, Bohrer, Gewindefräser usw.)
  - Spalten: L · Ø · **W (Spitzenwinkel, Bohrer-Familie)** · R · Z · G
  - Typ-Auswahl über Piktogramm-Picker
  - Tastaturnavigation und Pfeiltasten für schnelle Bearbeitung

<div align="center">
  <img src="docs/images/werkzeugliste.jpeg" alt="Werkzeugverwaltung mit Inline-Bearbeitung" width="800">
  <em>Werkzeugverwaltung mit Inline-Bearbeitung</em>
</div>

### 🌡️ Kühlung & Overrides

- **Kühlungsumschalter** direkt über Softkeys: M8 (Schwall) / M9 (Nebel)
- **Feed Override**: S‑Code für Vorschubrate
- **Spindel Override**: T‑Code für Drehzahl

### 📊 Programmstatus & Monitoring

- **Programm-Info**: Name, Zeilenanzahl, Restlaufzeit, Fortschrittsanzeige (%)
- **Einzelsatz im Lauf**: „Einzelsatz" hält nach der laufenden Bewegung, der Cursor steht an der Position; jeder „Start" fährt die nächste Zeile
- **Werkstückzähler**: Soll/Ist‑Anzeige (z.B. für Bohrlaschen)
- **Protokollkonsole**: Alarme, Feedback und Systemmeldungen live (in den Einstellungen)
- **Eingabehilfe**: Onscreen-Nummernpad bei Zahleneingaben (in den Einstellungen deaktivierbar)

### 🔄 Modus

| Modus   | Farbe  | Beschreibung                                          |
|---------|---------|------------------------------------------------------|
| AUTO    | 🟢 Grün | Ganzes Programm läuft durch                          |
| EINZEL  | 🟡 Gelb | Einzelsatz-Modus: jeder Start-Druck führt nur einen Block aus |

---

### 🧭 CAM / Programmeditor mit Live-G-Code

Ein **vollautomatischer CAM** für CNC-Maschinen, integriert direkt ins Pendant-UI – keine externe Software nötig!

<div align="center">
  <img src="docs/images/cam-editor.jpeg" alt="CAM: Zyklen, Vorschau, Programm" width="800">
  <em>CAM/Programmeditor mit G-Code-Vorschau, Zykluswahl und Programm-Anzeige</em>
</div>

#### ✅ Voll funktionsfähige Zyklen (Toolpath berechnet)

| Zyklus          | Beschreibung                                                                                     |
|-----------------|-------------------------------------------------------------------------------------------------|
| **Kreistasche** | Zentrische Ringe von außen nach innen + Finish-Ring, Stelltiefe                               |
| **Rechtecktasche** | Zickzack-Räumung + Finish-Kontur, Stelltiefe                                                 |
| **Bohrbild**    | Gitter (Reihen/Spalten/Abstand) oder Bohrkreis (Anzahl/Ø/Startwinkel), Verweilzeit, Pecken   |
| **Konturfräsen**| Rechteck- oder Kreiskontur, Innen/Außen, Reststock, Stelltiefe                               |

#### 🚧 In Entwicklung (Drafts: Parameterformular vorhanden, aber kein Toolpath)

| Zyklus          | Beschreibung                                                                                     |
|-----------------|-------------------------------------------------------------------------------------------------|
| **Kreisinse**      | Kreispocket mit umgekehrter Räumung – inselartige Form                                        |
| **Rechteckinsel**  | Rechteckpocket mit Zickzack-Räumung, umrahmt von Reststock                                    |
| **Planfräsen**     | Oberflächenvollbearbeitung im Rechteckbereich                                                 |
| **Bohren**         | Einzelbohrungen an definierter Position                                                       |
| **Bohrbild Kreis** | Bohrkreis-Verteilung (Anzahl, Radius, Startwinkel)                                          |
| **Gewindefräsen**  | Helix-/Lead‑Ansatz für Gewindetriebsfräsen                                                   |
| **Kontur Außen**   | Konturführung auf der Außenkontur                                                            |
| **Kontur Innen**   | Konturfräsen im Inneren (Hohlraum)                                                         |

---

### 💾 Datenverwaltung

- **In Programm laden**: G-Code ins Programmfenster (Name: `cam.nc`)
- **Kopieren in Zwischenablage**
- **Export .nc**: G-Code als Datei (z.B. `cam.nc` für Archiv/Transfer)
- **Speichern / Laden von Operationen**: JSON-Struktur (`cam-programm.json`) + automatische Persistenz in `localStorage`

---

## 🏗️ Architektur

Das Pendant ist als **statische Web‑App** aufgebaut, die **ohne Kernel-Änderungen** an CNCjs andockt:

```
CNCjs-pro/
├── README.md                 ← Projektbeschreibung (dieses Dokument)
├── ARCHITEKTUR.md            ← Detailkontrakt: Socket.IO + REST
├── package.json              ← Root-Skripte (Build, Update‑Installer)
├── scripts/
│   ├── install.js           ← Mount-Point in ~/.cncrc eintragen
│   ├── uninstall.js         ← Mount-Point entfernen
│   └── package-update.js    ← Portable Update‑Datei (.tar.gz) erzeugen
└── pendant/                  ← Neue UI (React + Vite, TypeScript)
    ├── src/
    │   ├── lib/             ← Config, Socket-Client, JWT, Softkeys, Tools, Types
    │   ├── components/      ← Header, DRO, JOG, MDI, ToolList, GCodeView, CAM‑Editor, Overlays...
    │   ├── App.tsx          ← Haupt-Komponente
    │   └── styles.css       ← Modernes Styling mit CSS-Varaiabeln
    ├── public/              ← Static Assets (Logo, Bilder)
    ├── index.html           ← Einzeiliges Entry Point
    └── package.json         ← Pendant-Spezifische Abhängigkeiten
```

### 🔌 Anbindung an CNCjs

| Methode   | Beschreibung                                         |
|-----------|-----------------------------------------------------|
| **Mount** | `cncjs --mount /pendant:/pfad/zu/pendant/dist`     |
| **REST API** | `/api/config`, `/api/users`, File‑Upload/Download  |
| **Socket.IO 2.x** | WebSocket für Echtzeit-Kommunikation (Position, Alarme, GCode) |

---

## 🛠️ Funktionen im Detail

### 📍 Positionsanzeige

<div align="center">
  <img src="docs/images/antasten.jpeg" alt="Positionsanzeige (WKS/MKS) mit T/F/S-Override" width="800">
  <em>Positionsanzeige: Werkzeugkoordinaten (WKS) / Maschinenkoordinaten (MKS) plus T/F/S-Override</em>
</div>

- **Maschinenposition** (MKS): Aktuelle Koordinaten des Werkzeugspitzen-Zentrums
- **Werkzeugposition** (WKS): Nach Tool‑Wechsel (M6) automatische Update
- **T/F/S Override**: Feedrate (%), Spindle RPM (%) direkt einstellbar

### 🎮 JOG-Panel (eingebettet rechts neben GCodeView)

- D‑Pad mit Schrittweitenwahl, Feedrate und Spindelüberlagertung in der Kopfzeile
- Homing (G28), Zero‑Set (G92 …0), Programmsuche, Refresh‑Buttons
- Softkey "JOG" blendet Panel wieder aus

### 📝 MDI-Befehle

- Manuelle G-Cod-Eingabe mit **Schnellbefehlen** (z.B. `HOMING`, `ZERO X Y Z`)
- Validierung vor dem Senden an die Maschine

### 🔧 Werkzeugverwaltung

- **Werkzeugwechsel**: M6 + T‑Code bis T100
- **Vollbild-Werkzeugliste** (98 Plätze):
  - Editable: Name, Länge, Durchmesser, Zähnezahl, Gewindesteigung, Eckenradius
  - 12 Piktogramm-Typen mit eindeutigen Querschnitt-Symbolen
  - Inline-Bearbeitung über Picker mit Pfeiltasten/Enter-Belegung

---

## 📋 CAM-Zyklen im Überblick

### ✅ Voll funktionsfähig (Toolpath berechnet)

- **Kreistasche** (Circle Pocket): Konzentrische Fräsringe von außen nach innen
- **Rechtecktasche** (Rect Pocket): Zickzack-Räumung mit Finish-Kontur
- **Bohrbild** (Drill Pattern): Gitter oder Kreis-Verteilung, Bohrlochdurchmesser & Abstand
- **Konturfräsen** (Contour Milling): Rechteck/Kreis, Außen/Innen, Reststock

### 🚧 In Entwicklung (Parameterformular vorhanden, aber kein Toolpath)

| Zyklus          | Beschreibung                                                                                     |
|-----------------|-------------------------------------------------------------------------------------------------|
| **Kreisinse**: Inselartige Formen mit umgekehrter Räumung                                             |
| **Rechteckinsel**: Rechteckpocket mit Zickzack-Räumung, umrahmt von Reststock                       |
| **Planfräsen**: Oberflächenvollbearbeitung im Rechteckbereich                                         |
| **Bohren**: Einzelbohrungen an definierter Position                                                  |
| **Bohrbild Kreis**: Bohrkreis-Verteilung (Anzahl, Radius, Startwinkel)                               |
| **Gewindefräsen**: Helix-/Lead‑Ansatz für Gewindetriebsfräsen                                       |
| **Kontur Außen / Innen**: Konturführung auf der jeweiligen Seite                                     |

---

## 🖥️ Installation & Einrichtung

### 📸 Screenshots

<div align="center">
  <img src="docs/images/uebersicht.jpeg" width="48%" alt="Hauptbild: Position, T,F,S, Programm, JOG">
  <img src="docs/images/cam-editor.jpeg" width="48%" alt="CAM: Zyklen, Vorschau, Programm">
  <img src="docs/images/antasten.jpeg" width="48%" alt="Antasten-Fenster mit Positions-Anzeige">
  <img src="docs/images/werkzeugliste.jpeg" width="48%" alt="Werkzeugliste mit Outline-Piktogrammen">
  <img src="docs/images/einstellungen-protokoll.jpeg" width="48%" alt="Einstellungen: Maschinen, Kommandos, Protokoll">
</div>

*(weitere Bilder unter [`docs/images/`](docs/images) – Boot-Splash/Logo: `boot-splash.png`)*

### A. Als Mount-Update (empfohlen) – direkt auf dem CNCjs-Rechner

```bash
git clone https://github.com/Eguf72/CNCjs-pro.git
cd CNCjs-pro
npm install && npm run build   # → baut pendant/dist
npm run update:install         # → trägt /pendant in ~/.cncrc ein
```

Neustart von cncjs nötig:  
`sudo systemctl restart cncjs` (oder App neu starten)  
→ Pendant erreichbar unter `http://localhost:8000/pendant/`

### B. Vollständiger Raspberry-Pi-Kiosk aus GitHub – ein Befehl

Auf dem Pi (root, Raspberry Pi OS Lite, SSH/Netz):

```bash
curl -fsSL -o /tmp/cncjs-pro.tar.gz https://codeload.github.com/Eguf72/CNCjs-pro/tar.gz/refs/heads/main && tar -xzf /tmp/cncjs-pro.tar.gz -C /tmp && sudo bash /tmp/CNCjs-pro-main/pi/raspi/bootstrap.sh
```

(Download nach `/tmp`, damit Fehler sichtbar sind; das Skript liefert direkt
eine Startbanner-Meldung. Bei Problemen: `PI_DEBUG=1 … | sudo bash` bzw. die
letzte Meldung von `cat /var/log/cncjs-pro-setup.log | tail -30` schicken.)

Oder von deinem Rechner (installiert via SSH, private Repos möglich):

```bash
./pi/install-over-ssh.sh pi@<pi-adresse>   # Token: autom. aus _privat_/GitHub.txt
```

→ installiert CNCjs + Pendant als systemd-Dienste, Kiosk-Chromium Vollbild
(keine Adresszeile), Plymouth-Bootsplash mit CNCjs-Logo, Hostname `cncjs-pro`.
Details/Private-Repos: **[pi/README.md](pi/README.md)**.

### C. Als portable Update-Datei – per USB-Stick auf jedes System

```bash
cd CNCjs-pro
npm run update:package   # → erzeugt cncjs-pro-update.tar.gz
```

Auf Ziel‑Maschine:
```bash
tar -xzf cncjs-pro-update.tar.gz
node scripts/install.js  # → mountet automatisch
```

---

### Voraussetzungen (cncjs‑Seite)

| Voraussetzung          | Version / Hinweis                         |
|------------------------|-------------------------------------------|
| **cncjs**             | v1.12 oder höher                          |
| **Node.js**           | ≥ 24.22.1                                |
| **Serialport**        | Im cncjs-Setup bereits enthalten          |
| **Mount‑Point**       | `~/.cncrc` erweitern (via Install-Skript) |

---

## 📖 Konfiguration

Nach Installation kann `pendant/dist/config.json` manuell angepasst werden (**ohne Rebuild**):

```json
{
  "host": "",               // leer = Hostname, unter dem cncjs erreichbar ist
  "port": 8000,
  "controllerType": "Grbl", // Grbl / Grbl-Mega / Marlin / Smoothie / TinyG
  "portPath": "",          // Serial‑Port; leer = Standard aus ~/.cncrc
  "baudrate": 115200,
  "secret": "",            // config.secret aus ~/.cncrc (JWT‑Auth)
  "tokenLifetime": "30d"
}
```

---

## 🔧 Softkeys & Belegungen

Alle Softkeys sind **datengetrieben** (`src/lib/softkeys.ts`):

**Rechte Spalte (Hauptbild, oben → unten):**

| Softkey        | Beschreibung                                            |
|----------------|--------------------------------------------------------|
| JOG            | JOG‑Panel ein-/ausblenden                               |
| MDI            | Manuelle Befehle (ersetzt das Programm-Fenster)         |
| Werkzeug       | Vollbild-Werkzeugliste                                  |
| Antasten       | Werkstück-Tasten (Probe-Widget, G38.x, TLO/WCS)         |
| Protokoll      | Einstellungen mit aktivem Protokoll-Tab                 |
| Zähler         | Werkstück-Soll/Ist-Zähler                               |
| CAM            | Vollbild-Programmeditor (Zyklen, Simulation, G-Code)    |
| Ein-stellungen | Einstellungen: Maschinen-Profile, Kommandos, Ereignisse, Benutzer, Protokoll, Info (mit Onscreen-Nummernpad-Schalter) |

**CAM-Ansicht (rechte Spalte):** Zyklus-Kategorien (Kreis/Rechteck/Bohr/Kontur) →
Zyklus-Auswahl mit Schlichten-Varianten · Simulation (Start/Pause/Schritt/Reset) ·
Löschen · Bei Parametereingabe: Abbruch/Übernehmen · Bearbeiten: Fertig · Programm laden (unten)

**Untere Reihe (Hauptbild):** Übersicht · Einzelsatz · Start · Pause · Stop ·
Kühlung (M8/M9-Umschalter) · Datei

**Werkzeugliste:** unten Navigation (Rauf/Runter/Seiten), rechts **M6 Wechsel**
(Werkzeugwechsel für die Cursor-Zeile); **Einstellungen:** Abbruch · Rauf ·
Runter · Neu · Löschen · Speichern; **CAM unten:** Übersicht · Speichern ·
Öffnen · Export .nc · Programm laden

### Einstellungen (Tab-Übersicht)

| Tab        | Inhalt                                                                |
|------------|----------------------------------------------------------------------|
| Maschinen-Profile | Name + X/Y/Z-Min/Max, Neu/Löschen/Speichern (CNCjs-API)       |
| Kommandos  | Name + G-Code, CRUD, Ausführen                                       |
| Ereignisse | Name, Event-Typ + Payload (JSON), CRUD                               |
| Benutzer   | Name, Passwort, Aktiv, Admin (CNCjs-Benutzer)                        |
| Protokoll  | Live-Log (Alarme + Meldungen, „Alarme löschen")                      |
| Info       | Server/Controller, Onscreen-Nummernpad ein-/ausschalten              |

---

## 🛡️ Sicherheit & Hinweise

⚠️ **Wichtig**: Die Bedienung wirkt **direkt auf die Maschine** – erst am Mock/Simulator ausprobieren!

- `G92 …0` (Zero) setzt die Arbeitsposition – falsche Achse führt zu Kollisionen!
- JOG, Homing und MDI‑Befehle haben direkte Auswirkung.
- Das Pendant ist **kein Ersatz** für die vollständige cncjs-Oberfläche, sondern ein modernes Pendant dazu.

---

## 📄 Lizenzen

Dieses Pendant-UI wird unter **MIT** lizensiert (siehe `LICENSE`). Alle Abhängigkeiten behalten ihre eigene Lizenz.

cncjs selbst ist ebenfalls unter einer MIT‑ähnlichen Lizenz – bitte prüfen Sie die [Offizielle License auf cncjs.com](https://cncjs.com).

---

<div align="center">

**Made with ❤️ by the CNCjs Community**

</div>