# CNCjs-pro

Eigenes **Pendant-UI / Touchscreen-Konsole** für [CNCjs](https://github.com/cncjs/cncjs),
als **Update für eine bestehende CNCjs-Installation** aufgebaut.

> Es werden **keine cncjs-Kerndateien** verändert. Das Pendant wird als statisches
> Web-UI über einen **Mount-Point** (`/pendant`) in die bestehende `~/.cncrc`
> eingetragen und dockt per Socket.IO + JWT an den laufenden cncjs-Server an.
> Der Server (Maschinenebene: Grbl/Grbl-Mega/Marlin/Smoothie/TinyG) bleibt 100 % unverändert.

## Installation

### Raspberry Pi (Kiosk, empfohlen)

Der komplette Pi (CNCjs-Server + Pendant im Vollbild-Kiosk mit CNCjs-Bootsplash)
wird direkt aus GitHub installiert. Voraussetzung: Raspberry Pi OS Lite geflasht,
SSH aktiv, Netz erreichbar – **ein Befehl von deinem Rechner**:

```bash
./pi/install-over-ssh.sh pi@<pi-adresse>
```

Auf dem Pi reicht auch ein einziger Befehl (als root):

```bash
curl -fsSL https://raw.githubusercontent.com/Eguf72/CNCjs-pro/main/pi/raspi/bootstrap.sh | sudo bash -s --
```

Alle Details: **[pi/README.md](pi/README.md)**.

### Bestehende CNCjs-Installation (Desktop/Mac/PC)

```bash
git clone https://github.com/Eguf72/CNCjs-pro.git
cd CNCjs-pro
npm run install-deps        # pendant/node_modules
npm run build               # baut pendant/dist
npm run update:install      # trägt /pendant in die bestehende ~/.cncrc ein
# cncjs neu starten → Pendant unter http://<host>:8000/pendant/
```

## Design

Angelehnt an eine **Siemens-SINUMERIK-Bedienoberfläche**, in **Darkmode**:

- **Topbar** mit **Modus-Chip** (AUTO/EINZEL), Marke, Zustand/Controller/Port und Datum/Uhrzeit
- **Position [mm]** (DRO, WPos/MPos) plus **T,F,S**-Block – oben, ganze Breite
- **Blaue G-Code-Ansicht** des geladenen Programms (rechts daneben das **JOG-Feld** mit einheitlicher Kopfzeile)
- Programm-Info: Name, Zeile, Restlaufzeit, Fortschritt, Werkstückzähler (Soll/Ist)
- **Softkey-Spalte** (rechts, türkis wenn aktiv) und **Softkey-Reihe** (unten, farbcodiert) – datengetrieben
- JOG per Softkey ein-/ausblendbar (eingebettet rechts neben dem Programm) – enthält auch das **Override (Vorschub/Spindel)**
- Weitere Funktionen (MDI, Werkzeug, Kühlung, Protokoll, Zähler) als Overlays über Softkeys
- **CAM / Programmeditor** (Softkey „CAM"): Zyklen mit grafischer SVG-Vorschau und G-Code-Ausgabe

## Modus-Anzeige

Der **Modus-Chip** in der Topbar zeigt den aktuellen Programm-Laufmodus:

- **AUTO** (grün): Automatikmodus – ganzes Programm läuft durch
- **EINZEL** (gelb): Einzelsatz-Modus – jeder Start-Druck führt nur den nächsten Block aus

Der Modus wird per Softkey "Einzelsatz" in der unteren Reihe umgeschaltet.

## Softkey-Farbcodierung

Die Buttons zeigen per Rahmenfarbe ihren aktuellen Status:

| Button | Position | Farbe | Aktiv wenn |
|--------|----------|-------|------------|
| **Übersicht** | unten | grau (Standard) | – |
| **Einzelsatz** | unten | **gelb** (`#e0a800`) | `runMode === 'single'` |
| **Start** | unten | **grün** (`#2ea043`) | Programm läuft (`status === 'run'`) |
| **Pause** | unten | **gelb** (`#e0a800`) | Programm pausiert (`status === 'pause'`) |
| **Stop** | unten | **rot** (`#c0392b`) | Programm geladen, aber nicht laufend/pausiert |
| **Kühlung** | unten | **grün** (`#2ea043`) | Kühlung aktiv (`M8`) |
| **Datei** | unten | grau (Standard) | – |
| **JOG, MDI, Werkzeug, Kühlung, Protokoll, Zähler, Funktionen, CAM** | rechts | **türkis** (`#00a99d`) | zugehöriges Fenster ist geöffnet |

Inaktive Buttons haben immer einen **grauen Rahmen** (wie "Übersicht"/"Datei").

## Funktionen

- DRO (WPos/MPos), T/F/S, Modus-Anzeige
- G-Code-Ansicht mit aktiver Zeile + Auto-Scroll
- Job: Datei laden, Start/Pause/Stop, Fortschritt, Restlaufzeit
- Werkstückzähler (Soll/Ist)
- JOG (D-Pad, Schrittweiten, Feed, Homing G28, Zero) – eingebettet rechts neben dem Programm, per Softkey schaltbar
- MDI (manuelle Befehle + Schnellbefehle)
- Werkzeugwechsel (M6, bis T100) + **Vollbild-Werkzeugliste** mit Inline-Bearbeitung
  (12 Piktogramm-Typen, Typen-Picker, Tastaturnavigation)
- Feed/Spindel-Override (im JOG-Fenster)
- Protokoll + Alarme
- **Einzelsatz-Modus** (blockweiser Lauf) – jeder Start-Druck sendet nur den nächsten Block
- **Kühlungsumschalter** (M8/M9 direkt per Softkey)
- **CAM / Programmeditor** (Softkey „CAM"): **mehrere Operationen**. Rechts in der
  Softkey-Spalte stehen Zyklus-Kategorien („Kreis Zyklen", „Rechteck Zyklen",
  „Bohr Zyklen", „Kontur Zyklen"). Ein Klick öffnet ein Untermenü mit den jeweiligen
  Zyklen-Optionen. Jede Option öffnet einen Parameter-Entwurf (Draft). Echter G-Code
  wird derzeit nur für die vier Basistypen (Kreistasche, Rechtecktasche, Bohrbild,
  Konturfräsen) berechnet; die neuen Typen (Inseln, Planfräsen, Bohren, Bohrbild Kreis,
  Gewinde Fräsen, Kontur Außen/Innen) sind vorerst als Drafts ohne Toolpath hinterlegt.
  Parameter-Entwürfe werden durch „Abbruch" bzw. „Übernehmen" bestätigt oder verworfen.
  Parameterformular, **SVG-Vorschau** (Geometrie + Toolpath), Position per Klick,
  Live-G-Code, „In Programm laden", Zwischenablage, **Export (JSON/.nc)** und
  JSON-Import sowie Auto-Speichern in `localStorage`

## CAM / Programmeditor

Über den Softkey **„CAM"** öffnet sich der Programmeditor (View `editor`) – eine
rudimentäre CAM mit **beliebig vielen Operationen** pro Programm. Je Operation wird ein
Zyklus gewählt, die Parameter eingestellt; aus allen aktiven Operationen entsteht ein
gemeinsamer G-Code, der ins Programm-Fenster geladen werden kann.

| Zyklus | Berechneter Toolpath |
|--------|----------------------|
| **Kreistasche** | konzentrische Ringe (Außen → Innen) + Finish-Ring, Stelltiefe |
| **Rechtecktasche** | Zickzack-Räumung + Finish-Kontur, Stelltiefe |
| **Bohrbild** | Gitter (Reihen/Spalten/Abstand) oder Bohrkreis (Anzahl/Ø/Startwinkel), Verweilzeit, optional Pecken |
| **Konturfräsen** | Rechteck- oder Kreiskontur, Innen/Außen, Reststock, Stelltiefe |
| **Kreis Insel** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Kreistasche) |
| **Rechteck Insel** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Rechtecktasche) |
| **Plan Fräsen** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Rechtecktasche) |
| **Bohren** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Bohrbild) |
| **Bohrbild Kreis** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Bohrbild) |
| **Gewinde Fräsen** | (Platzhalter: Parameter-Entwurf ohne Toolpath; Basis = Bohrbild) |
| **Kontur Außen** | Konturfräsen, Seite „außen\" (ident zu Konturfräsen) |
| **Kontur Innen** | Konturfräsen, Seite „innen\" (ident zu Konturfräsen) |

### Operationen verwalten

In der **Werkzeugleiste** lassen sich Operationen hinzufügen („+ Operation", Zyklus vorher
in der Auswahl festlegen) und die ausgewählte Operation löschen („Löschen"). Jede Operation
hat einen **an/aus**-Umschalter; die **Operationen-Liste** zeigt Typ, T-Nummer, Position
und Tiefe, der ausgewählte Eintrag ist hervorgehoben. Nicht aktivierte Operationen fließen
**nicht** in den G-Code ein.

### Gemeinsame Parameter

Das Parameterformular orientiert sich am Layout von *kreistasche-1.jpg*  
(Siemens‑SINUMERIK‑Stil): **linke Spalte** schematische 3D‑Darstellung,  
**rechte Spalte** tabellarische Eingabemaske mit grünen Feldern, unten
Aktionsbuttons.

Eingeführt für alle Zyklen sind folgende Kernfelder:

- **Zentrum X / Y:** Arbeitsebene (X/Y) für die Zyklusgeometrie; wird durch Klick in der Vorschau gesetzt.
- **Tiefe (mm):** Gesamtschnitttiefe des Zyklus.
- **Stelltiefe (mm):** Abstand zwischen aufeinanderfolgenden Passen (Stepdown).
- **Überlappung (%):** Schichtmaß als Prozentwert des Werkzeugdurchmessers; bestimmt, wie stark sich benachbarte Pässe überlappen.
- **Sichere Z‑Position:** Höhe für sicherer Positions­bewegung ohne Kollisionsgefahr.
- **Start‑Z (mm):** Start‑Höhe für den Zyklus (Eintauchposition).

Die **Vorschau** (links) zeigt Bauteilkontur (blau) und Toolpath (grün, Rapid gestrichelt); ein Klick setzt X/Y der aktiven Operation. Der G-Code wird live unten angezeigt.

Eine **neue Operation** wird per Zyklus‑Button (rechte Softkey‑Spalte) oder „+ Operation" in der Werkzeugleiste als Parameter‑Entwurf geöffnet; die Eingaben erscheinen nur im Formular und fließen erst nach **„Übernehmen"** in den G‑Code ein. **„Abbruch"** verwirft den Entwurf sofort. Ein Klick auf eine bestehende Operation bearbeitet diese direkt.

Die folgenden zyklen‑spezifischen Felder werden je Zyklustyp zusätzlich angeboten:

| Zyklus | Zusätzliche Parameter |
|--------|----------------------|
| Kreistasche (circlePocket) | Werkzeugdurchmesser, Vorschub Schruppen/Schlichten, Drehzahl Schruppen/Schlichten, Anzahl Schichtgänge |
| Rechtecktasche (rectPocket) | Werkzeugeinrichtung als Basis; weitere Eingaben wie bei Kreistasche angepasst auf Breite × Höhe |
| Bohrbild (drillPattern) | Bohrungen pro Reihe/Spalte statt Überlappung |
| Konturfräsen (contour) | Seitenwahl „Außen" / „Innen", Reststock‑Ø, Rumpfgeometrie |
| Kreisinse (circleIsland) | Basis = Kreistasche mit umgekehrter Räumung; keine zusätzlichen Parameter |
| Rechteckinse (rectIsland) | Basis = Rechtecktasche mit Zickzack‑Räumung; keine zusätzlichen Parameter |
| Planfräsen (faceMilling) | Basis = Rechtecktasche als 2D‑Fräsengang; keine zusätzlichen Parameter |
| Bohren (drill) | Einzelbohrung an X/Y; Verweilzeit, Pecken optional |
| Bohrbild Kreis (drillCircle) | Bohrkreis‑Verteilung: Anzahl Bohrungen, Radius zur Mitte, Verweilzeit |
| Gewindefräsen (threadMilling) | Ø, Steigung/Pitch, Schritt‑Winkel, Drehzahl |
| Kontur Außen (contourOutside) | Identisch zu Konturfräsen mit `side: outside` |
| Kontur Innen (contourInside) | Identisch zu Konturfräsen mit `side: inside` |

### Speichern, Laden, Export

- **In Programm laden** – G-Code ins Programm-Fenster laden (Name `cam.nc`)
- **Kopieren** – G-Code in die Zwischenablage
- **Export .nc** – G-Code als Datei (`cam.nc`)
- **Speichern / Öffnen** – Operationsstruktur als JSON speichern bzw. laden
  (`cam-programm.json`)
- **Automatisch** – die Operationsstruktur wird zusätzlich in `localStorage`
  (`cncjs-pro.cam.ops.v1`) gemerkt, bleibt also nach Verlassen/Neuladen erhalten

### Softkeys

Wie bei der Vollbild-Werkzeugliste tauschen im CAM-View die Softkeys aus. Die
rechte Spalte zeigt die vier **Zyklen** als Buttons – **Kreistasche**,
**Rechtecktasche**, **Bohrbild**, **Konturfräsen**; ein Klick öffnet das
**Parameter-Fenster** für diesen Zyklus als **Entwurf** (noch **nicht**
übernommen) – die Werte erscheinen im Parameter-Panel, fließen aber erst nach
„Übernehmen" in die Operationen/G-Code ein. Solange ein Entwurf offen ist,
werden die **letzten beiden Felder rechts** zu **„Abbruch"** (Entwurf verwerfen,
rot) und **„Übernehmen"** (Entwurf hinzufügen, grün); die übrigen Felder bleiben
**leer**. Die untere Reihe bietet nur **„Übersicht"** (Zurück zum Hauptbild);
die übrigen Felder bleiben leer. Das Editor-Eigene (Parameter, Vorschau, Export)
läuft über die Werkzeugleiste.

Core: `pendant/src/lib/cam.ts` (`createOp`, `generateOp`, `generateProgram`),
UI: `pendant/src/components/ProgramEditor.tsx` + `CamPreview.tsx`, Softkeys in
`pendant/src/lib/softkeys.ts` (`CAM_RIGHT_SOFTKEYS`, `CAM_BOTTOM_SOFTKEYS`).

## JOG-Fenster

Das JOG-Fenster hat eine **einheitliche Kopfzeile** wie die anderen Overlays (gleiche Höhe, `overlay-head`-Stil) und **keinen Schließ-Button**. Zum Schließen per Softkey "JOG" in der rechten Spalte.

## Softkeys belegen

Die Buttons sind **datengetrieben** und lassen sich zentral anpassen: `pendant/src/lib/softkeys.ts`

```ts
export const RIGHT_SOFTKEYS: Softkey[] = [
  { id: 'r-jog', label: 'JOG', action: 'jog' },
  ...
];
```

Aktionen: `jog | mdi | tool | coolant | log | counter | functions | more | editor |
overview | start | pause | stop | file | runmode | coolantToggle`
sowie Werkzeugliste-Navigation/Bearbeitung: `toolPrev | toolNext |
toolPageUp | toolPageDown | toolEditConfirm | toolEditCancel` und
CAM-Buttons: `camAddCycle` (Parameter-Entwurf eines Zyklus öffnen, Typ über
`Softkey.cycle`), `camAccept` (Entwurf übernehmen), `camCancel` (Entwurf verwerfen).

Neue Aktionen werden in `App.tsx` (`onSoftkey`) behandelt. Die Platzhalter
„Funktionen"/„Weitere" zeigen einen Hinweis, solange sie nicht belegt sind.
Im tools-View tauschen die Softkeys aus (kontextsensitiv): links leer,
unten Navigation (`Rauf/Runter/Seite rauf/Seite runter`); im Editier-Modus
dafür `Bestätigen` (grün) / `Abbrechen` (rot).
Im CAM-View (Programmeditor) tauschen die Softkeys ebenfalls aus: rechte
Spalte zeigt die vier **Zyklen** als Buttons (Klick öffnet den Parameter-Entwurf
dieses Zyklus, NOCH nicht übernommen); ist ein Entwurf offen, werden die letzten
zwei Felder zu `Abbruch` (rot) / `Übernehmen` (grün). Unten nur `Übersicht`
(Zurück zum Hauptbild), die restlichen Felder leer – wie bei der Werkzeugliste.

## Werkzeugliste

Über den Softkey **„Werkzeug"** öffnet sich die **Vollbild-Werkzeugtabelle**
(View `tools`), die den gesamten Hauptbereich ersetzt (Topbar bleibt sichtbar).
Zentrale Quelle ist `pendant/src/lib/tools.ts`.

### Tabelle

| Spalte | Bedeutung | Editierbar |
|--------|-----------|------------|
| ID | interne, unveränderliche Werkzeug-ID (Schlüssel) | nein |
| T | T-Nummer = Wechsler-Platz (`M6 T<n>`) | Zahl |
| Piktogramm | Symbol nach Werkzeug-TYP | Typen-Picker |
| Name | Bezeichnung | Text |
| L | Länge in mm | Zahl |
| Ø | Durchmesser in mm | Zahl |
| R | Eckenradius in mm | Zahl |
| Z | Zähnezahl | Zahl |
| G | Gewindesteigung in mm | Zahl |

Standardmäßig sind 100 Plätze (`W001`–`W100`) vorgegeben; ein leerer
Wechsler-Platz zeigt „—" und ein leeres Piktogramm. Die T-Nummer wird
individuell eingegeben (nicht auto-erzeugt).

### Piktogramme (12 Typen)

Jeder Typ hat eine feste, gefüllte Querschnitt-Silhouette (Schaft oben,
Schnittkante unten) mit dunklen Detaillinien (Fräsgänge, Gewinde, Achse,
Zentrierpunkt). Die Geometrie steht im Umriss, damit sich die 12 auch bei
**28 px** in der Tabelle unterscheiden lassen. Quelle:
`components/ToolIcon.tsx`.

| # | Typ (Schlüssel) | Bezeichnung | Erkennungsmerkmal |
|---|-----------------|-------------|-------------------|
| 0 | `endmill` | Schaftfräser | Block + flacher Fuß + schräge Helikalgänge |
| 1 | `torus` | Torusfräser | Schaft + gerundeter Kapselkopf |
| 2 | `ballnose` | Kugelfräser | flache Oberseite + Kugel-Dome |
| 3 | `tslot` | T-Nuten/Scheibenfräser | schmal–breit–schmal (Scheibe) |
| 4 | `chamfer` | Fasenfräser | gestumpfter Kegel |
| 5 | `roller` | Eckmesserkopf/Walzenfräser | dicker Schaft + große Walze + Achse |
| 6 | `threadmill` | Gewindefräser | Kegel + schräge Gewindegänge |
| 7 | `drill` | Bohrer | scharfe Spitze + zwei Spiralflanken |
| 8 | `tap` | Gewindebohrer | quadratischer Antrieb + Gewinde |
| 9 | `reamer` | Reibahle | schlank + flacher Fuß + feine Gänge |
| 10 | `center` | Zentrierer | feine Nadel + Zentrierkreuz |
| 11 | `probe` | 2D/3D Taster | dünner Schaft + kleine Messkugel |

`color = currentColor`: normale Zeile = teal, aktive Zeile = weiß; die
Detaillinien nutzen ein fixes dunkles Grau, das zu beiden passt.

### Bearbeiten

Ein Klick (Cursor) bzw. Doppelklick/Enter öffnet ein Feld: Zahlen/Name als
Textfeld (deutsches Komma erlaubt), der Typ über das **Typen-Auswahlfenster**
(`components/ToolTypePicker.tsx`, alle 12 Typen mit Symbol + Bezeichnung).
Bestätigen mit Enter / Softkey „Bestätigen", Abbrechen mit Escape /
„Abbrechen". Navigation per Pfeiltasten (↑/↓ Zeile, ←/→ Spalte,
PageUp/PageDown Seite) oder per Softkey. Im Editier-Modus tauscht die untere
Reihe „Rauf/Runter/Seite …" gegen „Bestätigen" (grün) / „Abbrechen" (rot) aus.

## Voraussetzung

- Laufende **CNCjs-Installation** (v1.12 empfohlen, Node ≥ 24.22.1)
- Auf dem cncjs-Rechner: Node.js + npm (für Build/Installer)
- Ziel-Display: Tablet/1080p-Kiosk im Browser (Chrome/Edge/Firefox)

## Aufbau

```
CNCjs-pro/
├─ README.md
├─ ARCHITEKTUR.md          ← Andock-Vertrag (Socket.IO + REST), Referenz
├─ package.json             ← Root-Skripte (Build, Update installieren/verpacken)
├─ scripts/
│  ├─ install.js            ← Mount-Point in ~/.cncrc eintragen
│  ├─ uninstall.js          ← Mount-Point wieder entfernen
│  └─ package-update.js     ← portable Update-Datei (tar.gz) erzeugen
└─ pendant/                 ← das neue UI
   ├─ src/
   │  ├─ lib/               ← config, socket-client, jwt, softkeys, tools, types
   │  ├─ store/useGrbl.ts   ← State-Hook
   │  ├─ components/        ← Header, DroPanel, TfsPanel, GcodeView, ProgramInfo,
   │  │                        Softkey, Overlay, JogPanel, MdiPanel, ToolPanel,
   │  │                        ToolListView, ToolIcon, ToolTypePicker,
   │  │                        OverridePanel, LogPanel, CounterPanel, HoldButton
   │  ├─ App.tsx
   │  └─ styles.css
   ├─ public/config.json    ← Laufzeit-Konfiguration (ohne Rebuild editierbar)
   ├─ dev/                  ← Mock-cncjs + Beispiel-G-Code (zum Testen)
   └─ dist/                 ← Build-Ergebnis (wird gemountet)
```

## Build

```bash
cd pendant
npm install
npm run build:mount      # erzeugt dist/ mit Basis-Pfad /pendant/
```

Oder aus dem Projektroot: `npm run install-deps && npm run build`.

## Testen ohne Maschine (Mock)

```bash
cd pendant
npm run mock             # Mock-cncjs auf http://localhost:8000/pendant/
```

Der Mock simuliert den cncjs-Socket-Vertrag (Socket.IO 2.x): DRO, T/F/S,
`gcode:progress` (aktive Zeile), Konsole. Ideal, um UI und Kommandos **ohne Hardware**
zu prüfen. Eine Beispiel-Datei liegt unter `dev/beispiel.gcode`.

## Als Update installieren

### Variante A – direkt auf dem cncjs-Rechner

```bash
cd CNCjs-pro
npm run update:install    # trägt /pendant -> <projekt>/pendant/dist in ~/.cncrc ein
```

Danach **cncjs neu starten** (z. B. `sudo systemctl restart cncjs` oder App neu starten).
Erreichbar unter `http://<cncjs-host>:8000/pendant/`.

### Variante B – portable Update-Datei

```bash
cd CNCjs-pro
npm run update:package    # erzeugt cncjs-pro-update.tar.gz
```

Auf die cncjs-Maschine kopieren, entpacken, installieren:

```bash
tar -xzf cncjs-pro-update.tar.gz
node scripts/install.js
```

### Deinstallieren

```bash
node scripts/uninstall.js
```

## Konfiguration

Verbindung über `pendant/dist/config.json` (nach der Installation direkt editierbar,
**ohne Rebuild**):

```json
{
  "host": "",               // leer = Hostname, unter dem cncjs erreichbar ist
  "port": 8000,
  "controllerType": "Grbl",
  "portPath": "",           // Serial-Port; leer = in ~/.cncrc konfigurierter Standard
  "baudrate": 115200,
  "secret": "",             // config.secret aus ~/.cncrc (für die Socket-Auth)
  "tokenLifetime": "30d"
}
```

> **Auth:** cncjs erwartet für die Socket-Verbindung einen JWT, der mit `config.secret`
> (aus `~/.cncrc`) signiert ist. Dasselbe Secret in `config.json` eintragen. Ohne Secret
> wird versucht, ohne Token zu verbinden (nur sinnvoll, wenn cncjs keine Auth verlangt).

## Lokale Entwicklung

```bash
cd pendant
npm install
cp .env.example .env       # Verbindungswerte ggf. anpassen
npm run dev                # Vite-Dev-Server auf http://localhost:5173
```

## Anpassen

- **Softkey-Belegung**: `pendant/src/lib/softkeys.ts`, Handler in `pendant/src/App.tsx`
- **Softkey-Farben**: Inline-Styles in `pendant/src/components/Softkey.tsx` (Töne: `amber`, `green`, `red`, `teal`)
- **Modus-Chip**: `pendant/src/components/Header.tsx` (zeigt AUTO/EINZEL je nach `runMode`)
- **JOG-Kopfzeile**: Einheitliche `overlay-head`-Klasse, keine Schließ-Button
- **Werkzeugliste / Typen**: Tabelle + 12 Piktogramme in `pendant/src/lib/tools.ts`
  (Typen, `DEFAULT_TOOLS`, `EDIT_COLS`) und `pendant/src/components/ToolIcon.tsx`;
  Picker in `ToolTypePicker.tsx`, Tabelle in `ToolListView.tsx`, Inline-Editierung
  und Softkey-Umschaltung in `App.tsx`
- **CAM / Programmeditor**: Zyklus-Logik + G-Code in `pendant/src/lib/cam.ts`, UI +
  Operationen-Verwaltung + `localStorage`-Speichern/JSON-/.nc-Export in
  `pendant/src/components/ProgramEditor.tsx`, Vorschau in `CamPreview.tsx`;
  kontextsensitive Softkeys (Zyklus-Buttons rechts, unten nur „Übersicht") in
  `pendant/src/lib/softkeys.ts` (`CAM_RIGHT_SOFTKEYS`, `CAM_BOTTOM_SOFTKEYS`)
- Event-Namen/Status-Form: `pendant/src/lib/types.ts`, `pendant/src/lib/cncjs-client.ts`
- UI: `pendant/src/components/*.tsx`, Styling in `pendant/src/styles.css`
- Vertrag im Detail: `ARCHITEKTUR.md`

> **Wichtig:** cncjs nutzt Socket.IO **2.x**; der Client (`socket.io-client`) muss
> dieselbe Major-Version verwenden (in `package.json` festgelegt).

## Sicherheit / Bedienhinweise

- Jog, Homing (G28), M6 und MDI-Befehle wirken **direkt auf die Maschine**.
  Erst am Mock oder Simulator ausprobieren.
- `G92 …0` (Zero) setzt die Arbeitsposition auf Null – falsche Achse kann zu
  Kollisionen führen.
- Das UI ist ein Pendant, kein Ersatz für die vollständige cncjs-Oberfläche.
