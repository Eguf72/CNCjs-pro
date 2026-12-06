// Werkzeugliste (Werkzeugtabelle) – zentrale Quelle für die Werkzeuge.
// Sie wird vom T,F,S-Fenster (Zeile "T") und von der Vollbild-Werkzeugliste
// (ToolListView) gelesen. Hier vergeben/ergänzen.
//
// Spalten der Tabelle:
//   ID        – interne, UNVERÄNDERLICHE Werkzeug-ID (Schlüssel)
//   T (no)    – T-Nummer, gleich mit der Wechsler-Platznummer (M6 T<n>)
//   Piktogramm – Symbol, bestimmt durch den Werkzeug-TYP (siehe components/ToolIcon.tsx)
//   Name      – Bezeichnung
//   L (length)       – Länge in mm
//   Ø  (diameter)    – Durchmesser in mm
//   W  (pointAngle)  – Spitzenwinkel in ° (Bohrer-Familie: Bohrer/Zentrierer/…)
//   R  (cornerRadius)– Eckenradius in mm
//   Z  (flutes)      – Zähnezahl
//   G  (pitch)       – Gewindesteigung in mm
//
// In einer echten Anlage kann diese Tabelle vom Controller geladen oder
// über die Oberfläche bearbeitet werden; für das Pendant ist sie hier
// fest vorgegeben und über Props an die Panels weitergereicht.

// Werkzeug-Typen, wie sie an einer Fräse zum Einsatz kommen.
// Jeder Typ hat genau ein eigenes Piktogramm (siehe components/ToolIcon.tsx).
// Reihenfolge = Anzeige im Typen-Picker (0 … 11).
export type ToolType =
  | 'endmill'    // Schaftfräser
  | 'torus'      // Torusfräser
  | 'ballnose'   // Kugelfräser
  | 'tslot'      // T-Nuten Fräser/Scheibenfräser
  | 'chamfer'    // Fasenfräser
  | 'roller'     // Eckmesserkopf/Walzenfräser
  | 'threadmill' // Gewindefräser
  | 'drill'      // Bohrer
  | 'tap'        // Gewindebohrer
  | 'reamer'     // Reibahle
  | 'center'     // Zentrierer
  | 'probe';     // 2D/3D Taster

// Menschliche Bezeichnung je Typ (z. B. für Legende / Tooltip).
export const TOOL_TYPE_LABEL: Record<ToolType, string> = {
  endmill: 'Schaftfräser',
  torus: 'Torusfräser',
  ballnose: 'Kugelfräser',
  tslot: 'T-Nuten Fräser/Scheibenfräser',
  chamfer: 'Fasenfräser',
  roller: 'Eckmesserkopf/Walzenfräser',
  threadmill: 'Gewindefräser',
  drill: 'Bohrer',
  tap: 'Gewindebohrer',
  reamer: 'Reibahle',
  center: 'Zentrierer',
  probe: '2D/3D Taster',
};

export interface ToolDef {
  id: string;           // interne, unveränderliche ID (Schlüssel)
  no?: number;          // T-Nummer = Wechsler-Platz (leer = unbesetzt)
  // Alle Datenfelder sind optional: eine leere Stelle (z. B. unbesetzter
  // Wechsler-Platz) hat nur id und zeigt sonst „—"/leeres Piktogramm.
  type?: ToolType;      // bestimmt das Piktogramm (fehlend = leeres Feld)
  name?: string;        // Bezeichnung (leer = „—")
  length?: number;        // L – Länge in mm
  diameter?: number;      // Ø – Durchmesser in mm
  pointAngle?: number;    // W – Spitzenwinkel in ° (Bohrer-Familie)
  cornerRadius?: number;  // R – Eckenradius in mm
  flutes?: number;        // Z – Zähnezahl
  pitch?: number;         // G – Gewindesteigung in mm
}

export const DEFAULT_TOOLS: ToolDef[] = [
  { id: 'W001', no: 1, type: 'drill',    name: 'VHM-Ø4 Bohrfräse',   length: 38, diameter: 4.0,  pointAngle: 118, flutes: 2 },
  { id: 'W002', no: 2, type: 'endmill',  name: 'VHM-Ø6 Schaftfräse', length: 50, diameter: 6.0,  cornerRadius: 0.5, flutes: 4 },
  { id: 'W003', no: 3, type: 'reamer',   name: 'Ø2 Reibachse',       length: 60, diameter: 2.0 },
  { id: 'W004', no: 4, type: 'tap',      name: 'M5 Gewindebohrer',   length: 45, diameter: 5.0,  pointAngle: 135, flutes: 2, pitch: 0.8 },
  { id: 'W005', no: 5, type: 'ballnose', name: 'Ø6 Kugelfräse',      length: 40, diameter: 6.0,  cornerRadius: 3.0, flutes: 3 },
  { id: 'W006', no: 6, type: 'tslot',    name: 'Ø20 Scheibenfräser',  length: 30, diameter: 20.0, cornerRadius: 1.0, flutes: 8 },
  { id: 'W007', no: 7, type: 'chamfer',  name: 'Ø3 Fasenfräser',      length: 55, diameter: 3.0 },
  { id: 'W008', no: 8, type: 'roller',   name: 'Ø12 Walzenfräser',    length: 48, diameter: 12.0 },
  { id: 'W009', no: 9, type: 'center',   name: 'Ø3 Zentrierbohrer',  length: 35, diameter: 3.0,  pointAngle: 60 },

  // W010–W100: leere Wechsler-Plätze – nur id, alle Felder leer.
  // Die T-Nummer wird später individuell eingegeben (nicht auto-erzeugt).
  ...Array.from({ length: 91 }, (_unused, k) => {
    const n = 10 + k; // 10 … 100 – nur für die ID-Nummerierung
    return { id: `W${String(n).padStart(3, '0')}` } as ToolDef;
  }),
];

// Reihenfolge der Werkzeugtypen – stabil, damit das Auswahlfenster (Typen-
// Picker) und die Legende immer dieselbe Abfolge zeigen (0 … 11).
export const TOOL_TYPES: ToolType[] = [
  'endmill',
  'torus',
  'ballnose',
  'tslot',
  'chamfer',
  'roller',
  'threadmill',
  'drill',
  'tap',
  'reamer',
  'center',
  'probe',
];

// ---------- Inline-Zellbearbeitung -----------------------------------
// Welche Spalten sind editierbar und wie werden sie gelesen/geschrieben?
// ID ist unveränderlich (Schlüssel) und steht hier NICHT. Die Reihenfolge
// entspricht der Darstellung in der Tabelle:  T | Piktogramm | Name |
// L | Ø | R | Z | G  – also EDIT_COLS[0..7].
export type CellField =
  | 'no'
  | 'type'
  | 'name'
  | 'length'
  | 'diameter'
  | 'pointAngle'
  | 'cornerRadius'
  | 'flutes'
  | 'pitch';

// number = Zahlentastatur (T, L, Ø, W, R, Z, G), text = Freitext (Name),
// type = Piktogramm per Auswahlfenster (kein Textfeld).
export type CellKind = 'number' | 'text' | 'type';

export interface EditCol {
  field: CellField;
  kind: CellKind;
}

// Reihenfolge entspricht der Tabelle: T | Pikto | Name | L | Ø | W | R | Z | G
export const EDIT_COLS: EditCol[] = [
  { field: 'no',           kind: 'number' },
  { field: 'type',         kind: 'type' },
  { field: 'name',         kind: 'text' },
  { field: 'length',       kind: 'number' },
  { field: 'diameter',     kind: 'number' },
  { field: 'pointAngle',   kind: 'number' },
  { field: 'cornerRadius', kind: 'number' },
  { field: 'flutes',       kind: 'number' },
  { field: 'pitch',        kind: 'number' },
];

// Liest den aktuellen Zellinhalt als eingegebene Zeichenkette zurück
// (leeres Feld -> ""). Bei 'type' ist es der Typ-Schlüssel (z. B. "drill"),
// den der Picker zum Vorsortieren nutzt.
export function readCell(t: ToolDef, col: number): string {
  switch (EDIT_COLS[col]?.field) {
    case 'no':           return t.no != null ? String(t.no) : '';
    case 'type':         return t.type ?? '';
    case 'name':         return t.name ?? '';
    case 'length':       return t.length != null ? String(t.length) : '';
    case 'diameter':     return t.diameter != null ? String(t.diameter) : '';
    case 'pointAngle':   return t.pointAngle != null ? String(t.pointAngle) : '';
    case 'cornerRadius': return t.cornerRadius != null ? String(t.cornerRadius) : '';
    case 'flutes':       return t.flutes != null ? String(t.flutes) : '';
    case 'pitch':        return t.pitch != null ? String(t.pitch) : '';
    default:             return '';
  }
}

// Schreibt den eingegebenen Text (draft) in das passende Feld. Ungültige
// Werte (kein parsebarer Number, oder außerhalb des erlaubten Bereichs)
// lassen das Feld unverändert; ein leerer Text löscht das Feld. Der Typ
// (Piktogramm) wird nicht per Text gesetzt – das macht der Picker.
export function applyCell(t: ToolDef, col: number, draft: string): ToolDef {
  const field = EDIT_COLS[col]?.field;
  if (!field) return t;
  const raw = draft.trim().replace(',', '.'); // deutsches Komma -> Punkt
  switch (field) {
    case 'name': {
      const next = { ...t };
      if (raw === '') delete next.name;
      else next.name = raw;
      return next;
    }
    case 'type':
      return t; // Piktogramm ausschließlich über das Auswahlfenster.
    case 'no':
    case 'flutes':
    case 'length':
    case 'diameter':
    case 'pointAngle':
    case 'cornerRadius':
    case 'pitch': {
      if (raw === '') {
        const next = { ...t };
        delete next[field];
        return next;
      }
      const n = Number(raw);
      if (Number.isNaN(n)) return t; // nicht parsebar -> unverändert
      const whole = field === 'no' || field === 'flutes';
      const val = whole ? Math.round(n) : n;
      // Bereich: T-Nummer >= 1, Zähnezahl >= 1, die übrigen Maße >= 0.
      if (field === 'no' && val < 1) return t;
      if (field === 'flutes' && val < 1) return t;
      // Spitzenwinkel sinnvoll begrenzen (z. B. 0–180°)
      if (field === 'pointAngle' && (val < 1 || val > 180)) return t;
      if (val < 0) return t;
      const next = { ...t };
      next[field] = val;
      return next;
    }
    default:
      return t;
  }
}

/** Werkzeug anhand der T-Nummer in der Liste aufsuchen. */
export function lookupTool(list: ToolDef[], no: number | null | undefined): ToolDef | undefined {
  if (no == null) return undefined;
  return list.find((t) => t.no === no);
}

/** Durchmesser als anzeigbare Zeichenkette (mit Ø- und mm-Kennung). */
export function formatDiameter(d: number | null | undefined): string {
  return typeof d === 'number' ? `Ø ${d.toFixed(2)} mm` : '—';
}
