// Softkey-Belegung. Die Felder sind bewusst einzeln belegtbar:
// label = Anzeigetext, action = auszuloesende Aktion (siehe App.tsx).
// Neue Aktionen einfach hier eintragen und in App.tsx behandeln.
//
// action = null  -> unbesetztes Feld: kein Text, keine Funktion.

import type { CycleType } from './cam';

export type SoftkeyAction =
  | 'jog'
  | 'mdi'
  | 'tool'
  | 'coolant'
  | 'log'
  | 'counter'
  | 'probe'
  | 'functions'
  | 'more'
  | 'logSettings'
  | 'settings'
  | 'overview'
  | 'editor'
  | 'runmode'
  | 'start'
  | 'pause'
  | 'stop'
  | 'coolantToggle'
  | 'file'
  // CAD / Werkzeugliste (Vollbild) – Werkzeugwechsel aus der Liste:
  | 'toolChange'
  // Werkzeugliste (Vollbild) – Navigation per Softkey:
  | 'toolPrev'
  | 'toolNext'
  // Seite-Buttons (springen um eine sichtbare Zeilenseite):
  | 'toolPageUp'
  | 'toolPageDown'
  // Werkzeugliste (Vollbild) – Bearbeitung per Softkey im Editier-Modus:
  | 'toolEditConfirm'
  | 'toolEditCancel'
  // CAM / Programmeditor (Vollbild):
  // - „camOpenCat" (rechte Spalte, Ebene 1): oeffnet das Untermenue einer
  //   Zyklus-Kategorie (Kategorie ueber Softkey.category).
  // - „camBack" (Ebene 2): geht zurueck zur Kategorie-Ebene.
  // - „camAddCycle" (Sub-Item): oeffnet den Parameter-Entwurf des Zyklustyps
  //   (Typ ueber Softkey.cycle) – NOCH nicht uebernommen.
  // - „camAccept"/„camCancel": Entwurf bestaetigen bzw. verwerfen.
  | 'camOpenCat'
  | 'camBack'
  | 'camAddCycle'
  | 'camAccept'
  | 'camCancel'
  // Simulationssteuerung (CAM-Ansicht, 2D)
  | 'simPlay'
  | 'simPause'
  | 'simReset'
  | 'simStep'
  // CAM: erzeugten G-Code ins Programm laden
  | 'camLoadProgram'
  // CAM: ausgewählte Operation löschen
  | 'camDeleteOp'
  // Einstellungsseite (Vollbild, CNCjs-Grundprogramm-Einstellungen):
  | 'setCancel'
  | 'setNavUp'
  | 'setNavDown'
  | 'setNew'
  | 'setDelete'
  | 'setSave'
  // Einstellungen-Untermenü (rechte Spalte in der Einstellungs-Ansicht):
  // öffnet den Abschnitt aus Softkey.section (Maschine/Allgemein/System/…).
  | 'setOpen'
  // CAM: Dateioperationen
  | 'camSaveJson'
  | 'camOpenJson'
  | 'camExportNc';

export interface Softkey {
  id: string;
  label: string;
  // null = leeres Feld (kein Text, keine Funktion).
  action: SoftkeyAction | null;
  // Nur bei 'camAddCycle': welcher Zyklus beim Klick hinzugefügt wird.
  cycle?: CycleType;
  machining?: 'rough' | 'finish';
  // Nur bei 'camOpenCat': welche Kategorie beim Klick geoeffnet wird.
  category?: string;
  // Nur bei 'setOpen': welcher Einstellungs-Abschnitt geöffnet wird
  // (SettingsSection, siehe components/SettingsView.tsx).
  section?: string;
}

// Rechtsseitige Softkey-Spalte (rot).
// CAM sitzt eine Position höher (vorher unter „Funktionen"); ganz unten
// öffnet „Einstellungen" die Einstellungsseite (inkl. Protokoll-Fenster).
// Kühlung: wird direkt über den Softkey unten (Ein/Aus) geschaltet.
// „Protokoll" öffnet die Einstellungsseite direkt mit dem Protokoll-Tab.
export const RIGHT_SOFTKEYS: Softkey[] = [
  { id: 'r-jog', label: 'JOG', action: 'jog' },
  { id: 'r-mdi', label: 'MDI', action: 'mdi' },
  { id: 'r-tool', label: 'Werkzeug', action: 'tool' },
  { id: 'r-probe', label: 'Antasten', action: 'probe' },
  { id: 'r-log', label: 'Protokoll', action: 'logSettings' },
  { id: 'r-counter', label: 'Zähler', action: 'counter' },
  { id: 'r-cam', label: 'CAM', action: 'editor' },
  { id: 'r-settings', label: 'Ein-\nstellungen', action: 'settings' },
];

// Untere Softkey-Reihe.
// Reihenfolge: Übersicht | Einzelsatz | Start | Pause | Stop | Kühlung | Datei
//   - "Einzelsatz" umschaltet den Laufmodus (Programmlauf ⇄ Einzelsatz/blockweise).
//   - "Kühlung" schaltet die Kühlung direkt ein/aus (M8/M9).
export const BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'b-overview', label: 'Übersicht', action: 'overview' },
  { id: 'b-runmode', label: 'Einzelsatz', action: 'runmode' },
  { id: 'b-start', label: 'Start', action: 'start' },
  { id: 'b-pause', label: 'Pause', action: 'pause' },
  { id: 'b-stop', label: 'Stop', action: 'stop' },
  { id: 'b-coolantToggle', label: 'Kühlung', action: 'coolantToggle' },
  { id: 'b-file', label: 'Datei', action: 'file' },
];

// Werkzeugliste (Vollbild) – kontextsensitive Softkeys.
// Sie ersetzen die Haupt-Softkeys, sobald das Werkzeugliste-Fenster offen ist.
// Leere Felder (action = null) haben keinen Text und keine Funktion.
//
// Linke Spalte: komplett leer (nur Graphit-Flächen) — außer Slot 1:
// Werkzeugwechsel (M6 T<n>) für die Zeile unter dem Cursor.
export const TOOL_RIGHT_SOFTKEYS: Softkey[] = [
  { id: 'tr-m6', label: 'M6\nWechsel', action: 'toolChange' },
  { id: 'tr-empty2', label: '', action: null },
  { id: 'tr-empty3', label: '', action: null },
  { id: 'tr-empty4', label: '', action: null },
  { id: 'tr-empty5', label: '', action: null },
  { id: 'tr-empty6', label: '', action: null },
  { id: 'tr-empty7', label: '', action: null },
  { id: 'tr-empty8', label: '', action: null },
];

// Untere Reihe (Reihenfolge, Position 1-7):
//  1  Übersicht    – zurück zum Hauptfenster
//  2  (leer)
//  3  Rauf         – eine Zeile hoch    (= Tastatur-↑)
//  4  Runter       – eine Zeile runter  (= Tastatur-↓)
//  5  Seite rauf   – eine Seite hoch    (= Tastatur-PageUp)
//  6  Seite runter – eine Seite runter  (= Tastatur-PageDown)
//  7  (leer)
export const TOOL_BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'tb-overview', label: 'Übersicht', action: 'overview' },
  { id: 'tb-empty2', label: '', action: null },
  { id: 'tb-rauf', label: 'Rauf', action: 'toolPrev' },
  { id: 'tb-runter', label: 'Runter', action: 'toolNext' },
  { id: 'tb-seite-rauf', label: 'Seite rauf', action: 'toolPageUp' },
  { id: 'tb-seite-runter', label: 'Seite runter', action: 'toolPageDown' },
  { id: 'tb-empty7', label: '', action: null },
];

// Werkzeugliste (Vollbild) – Bearbeitung (Editier-Modus).
// Sobald ein Feld editiert oder das Typen-Auswahlfenster offen ist, ersetzen
// diese Softkeys die Navigations-Reihe. Alle mittleren Felder bleiben leer:
//  1  Bestätigen – Eingabe übernehmen (Zahlentext) bzw. gewählten Typ setzen
//  2 … 6 (leer)
//  7  Abbrechen  – Bearbeitung ohne Speichern abbrechen
export const TOOL_EDIT_BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'tb-edit-confirm', label: 'Bestätigen', action: 'toolEditConfirm' },
  { id: 'tb-edit-empty2', label: '', action: null },
  { id: 'tb-edit-empty3', label: '', action: null },
  { id: 'tb-edit-empty4', label: '', action: null },
  { id: 'tb-edit-empty5', label: '', action: null },
  { id: 'tb-edit-empty6', label: '', action: null },
  { id: 'tb-edit-cancel', label: 'Abbrechen', action: 'toolEditCancel' },
];

// CAM / Programmeditor (Vollbild) – kontextsensitive Softkeys.
// Sie ersetzen die Haupt-Softkeys, sobald der Programmeditor offen ist.
//
// Rechte Spalte = zweistufiges Untermenü:
//  - Ebene 1 (Kategorie): die vier Zyklus-Kategorien „Kreis Zyklen",
//    „Rechteck Zyklen", „Bohr Zyklen", „Kontur Zyklus". Ein Klick (camOpenCat)
//    oeffnet deren Untermenü.
//  - Ebene 2 (Untermenü): die Sub-Items der gewählten Kategorie + „Zurück"
//    (camBack). Ein Sub-Item (camAddCycle) öffnet den Parameter-Entwurf dieses
//    Zyklus – NOCH nicht übernommen.
//  - Offener Entwurf: die letzten beiden Felder werden „Abbruch" (camCancel)
//    und „Übernehmen" (camAccept, letztes Feld rechts).
//
// Untere Reihe: nur „Übersicht" (Zurück zum Hauptbild), die restlichen leer.
// Leere Felder (action = null) haben keinen Text und keine Funktion.

// Menübaum: Kategorie -> Sub-Items (jedes Sub-Item = ein Zyklustyp).
// Die Beschriftungen duerfen umgebrochen werden (siehe .softkey white-space).
export interface CamSubItem {
  id: string;
  label: string;
  cycle: CycleType;
  machining?: 'rough' | 'finish';
}
export interface CamCategory {
  id: string;
  label: string;
  items: CamSubItem[];
}

export const CAM_CYCLE_MENU: CamCategory[] = [
  {
    id: 'circle',
    label: 'Kreis\nZyklen',
    items: [
      { id: 'circlePocket', label: 'Kreistasche', cycle: 'circlePocket' },
      { id: 'circlePocketFinish', label: 'Kreistasche\nSchlichten', cycle: 'circlePocket', machining: 'finish' },
      { id: 'circleIsland', label: 'Kreis Insel', cycle: 'circleIsland' },
      { id: 'circleIslandFinish', label: 'Kreis Insel\nSchlichten', cycle: 'circleIsland', machining: 'finish' },
    ],
  },
  {
    id: 'rect',
    label: 'Rechteck Zyklen',
    items: [
      { id: 'rectPocket', label: 'Rechteck Tasche', cycle: 'rectPocket' },
      { id: 'rectPocketFinish', label: 'Rechteck Tasche\nSchlichten', cycle: 'rectPocket', machining: 'finish' },
      { id: 'rectIsland', label: 'Rechteck Insel', cycle: 'rectIsland' },
      { id: 'rectIslandFinish', label: 'Rechteck Insel\nSchlichten', cycle: 'rectIsland', machining: 'finish' },
      { id: 'faceMilling', label: 'Plan Fräsen', cycle: 'faceMilling' },
      { id: 'faceMillingFinish', label: 'Plan Fräsen\nSchlichten', cycle: 'faceMilling', machining: 'finish' },
    ],
  },
  {
    id: 'drill',
    label: 'Bohr\nZyklen',
    items: [
      { id: 'drill', label: 'Bohren', cycle: 'drill' },
      { id: 'drillPattern', label: 'Bohrbild', cycle: 'drillPattern' },
      { id: 'drillCircle', label: 'Bohrbild Kreis', cycle: 'drillCircle' },
      { id: 'threadMilling', label: 'Gewinde Fräsen', cycle: 'threadMilling' },
    ],
  },
  {
    id: 'contour',
    label: 'Kontur Zyklen',
    items: [
      { id: 'contourOutside', label: 'Kontur Außen', cycle: 'contourOutside' },
      { id: 'contourOutsideFinish', label: 'Kontur Außen\nSchlichten', cycle: 'contourOutside', machining: 'finish' },
      { id: 'contourInside', label: 'Kontur Innen', cycle: 'contourInside' },
      { id: 'contourInsideFinish', label: 'Kontur Innen\nSchlichten', cycle: 'contourInside', machining: 'finish' },
    ],
  },
];

// Rechte Spalte (CAM) aufbauen:
//  - catId === null  -> Ebene 1 (Kategorie-Buttons + Simulation)
//  - catId === 'sim' -> Simulationssteuerung
//  - catId gesetzt   -> Ebene 2 (Sub-Items oben, „Zurück" ganz unten, Feld 8)
//  - draftOpen       -> die letzten beiden Felder werden „Abbruch"/„Übernehmen".
export function camRightSoftkeys(catId: string | null, draftOpen: boolean, editOpen = false): Softkey[] {
  const cat = CAM_CYCLE_MENU.find((c) => c.id === catId) ?? null;
  const simMenu = catId === 'sim';

  const tail: Softkey[] = draftOpen
    ? [
        { id: 'cr-cancel', label: 'Abbruch', action: 'camCancel' },
        { id: 'cr-accept', label: 'Übernehmen', action: 'camAccept' },
      ]
    : editOpen
      ? [{ id: 'cr-fertig', label: 'Fertig', action: 'camCancel' }]
      : [];

  let top: Softkey[];
  if (simMenu) {
    top = [
      { id: 'cr-sim-play', label: 'Start', action: 'simPlay' },
      { id: 'cr-sim-pause', label: 'Pause', action: 'simPause' },
      { id: 'cr-sim-step', label: 'Schritt', action: 'simStep' },
      { id: 'cr-sim-reset', label: 'Reset', action: 'simReset' },
    ];
  } else if (cat) {
    top = cat.items.map((it) => ({ id: `cr-${it.id}`, label: it.label, action: 'camAddCycle' as const, cycle: it.cycle, machining: it.machining }));
  } else {
    top = [
      ...CAM_CYCLE_MENU.map((c) => ({ id: `cr-cat-${c.id}`, label: c.label, action: 'camOpenCat' as const, category: c.id })),
      { id: 'cr-cat-sim', label: 'Simulation', action: 'camOpenCat' as const, category: 'sim' },
      { id: 'cr-delete', label: 'Löschen', action: 'camDeleteOp' as const },
    ];
  }

  const back: Softkey[] = (cat || simMenu) && !draftOpen
    ? [{ id: 'cr-back', label: 'Zurück', action: 'camBack' as const }]
    : [];

  const out: Softkey[] = [...top];
  const reserve = back.length + tail.length;
  for (let i = out.length; i < 8 - reserve; i++) out.push({ id: `cr-empty${i}`, label: '', action: null });
  out.push(...back, ...tail);
  return out.slice(0, 8);
}

// Untere Reihe (Position 1-7):
//  1  Übersicht – zurück zum Hauptfenster
//  2 … 7 (leer)
export const CAM_BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'cb-overview', label: 'Übersicht', action: 'overview' },
  { id: 'cb-empty2', label: '', action: null },
  { id: 'cb-save', label: 'Speichern', action: 'camSaveJson' },
  { id: 'cb-open', label: 'Öffnen', action: 'camOpenJson' },
  { id: 'cb-export', label: 'Export .nc', action: 'camExportNc' },
  { id: 'cb-empty6', label: '', action: null },
  { id: 'cb-load', label: 'Programm\nladen', action: 'camLoadProgram' },
];

// Einstellungs-Seite (Vollbild) – Softkeys:
//   Abbruch (zurück zur Übersicht) | Rauf / Runter (Zeile) | Neu | Löschen | Speichern
export const SETTINGS_BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'sb-cancel', label: 'Abbruch', action: 'setCancel' },
  { id: 'sb-empty2', label: '', action: null },
  { id: 'sb-up', label: 'Rauf', action: 'setNavUp' },
  { id: 'sb-down', label: 'Runter', action: 'setNavDown' },
  { id: 'sb-new', label: 'Neu', action: 'setNew' },
  { id: 'sb-delete', label: 'Löschen', action: 'setDelete' },
  { id: 'sb-save', label: 'Speichern', action: 'setSave' },
];

// Einstellungs-Ansicht, Untermenüs OHNE Zeilenlisten (Allgemein/System/
// Speicher): nur „Abbruch" unten, Rest leer.
export const SETTINGS_PAGE_BOTTOM_SOFTKEYS: Softkey[] = [
  { id: 'sbp-cancel', label: 'Abbruch', action: 'setCancel' },
  { id: 'sbp-empty2', label: '', action: null },
  { id: 'sbp-empty3', label: '', action: null },
  { id: 'sbp-empty4', label: '', action: null },
  { id: 'sbp-empty5', label: '', action: null },
  { id: 'sbp-empty6', label: '', action: null },
  { id: 'sbp-empty7', label: '', action: null },
];

// Einstellungs-Ansicht – rechte Softkey-Spalte = die Untermenüs.
// Protokoll ist als eigener Abschnitt drin (kommt aus der Hauptansicht mit
// dem Softkey „Protokoll“ hierher).
export const SETTINGS_RIGHT_SOFTKEYS: Softkey[] = [
  { id: 'sr-maschine', label: 'Maschine', action: 'setOpen', section: 'machines' },
  { id: 'sr-allgemein', label: 'Allgemein', action: 'setOpen', section: 'allgemein' },
  { id: 'sr-system', label: 'System', action: 'setOpen', section: 'system' },
  { id: 'sr-speicher', label: 'Speicher', action: 'setOpen', section: 'speicher' },
  { id: 'sr-protokoll', label: 'Protokoll', action: 'setOpen', section: 'log' },
  { id: 'sr-empty6', label: '', action: null },
  { id: 'sr-empty7', label: '', action: null },
  { id: 'sr-empty8', label: '', action: null },
];
