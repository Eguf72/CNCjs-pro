// Rudimentaere CAM: Zyklus-Definitionen, Toolpath-Berechnung und G-Code-Ausgabe.
// Rein geometrisch; kein Seiteneffekt. Die Toolpaht (segs) wird sowohl fuer die
// SVG-Vorschau als auch fuer den G-Code verwendet, damit beide immer gleich sind.

// Zyklustypen. Die vier Grundformen (circlePocket/rectPocket/drillPattern/
// contour) haben eigene Toolpath-Generatoren. Die uebrigen Typen (Kreis/
// Rechteck Insel, Plan Fräsen, Bohren, Bohrbild Kreis, Gewinde Fräsen, Kontur
// Außen/Innen) sind im Untermenü vorhanden und oeffnen einen Parameter-Entwurf;
// ihr Toolpath ist vorerst ein Platzhalter (siehe PARAM_BASE).
export type CycleType =
  | 'circlePocket'
  | 'circleIsland'
  | 'rectPocket'
  | 'rectIsland'
  | 'faceMilling'
  | 'drill'
  | 'drillPattern'
  | 'drillCircle'
  | 'threadMilling'
  | 'contour'
  | 'contourOutside'
  | 'contourInside';

export const CYCLE_TYPES: CycleType[] = [
  'circlePocket',
  'circleIsland',
  'rectPocket',
  'rectIsland',
  'faceMilling',
  'drill',
  'drillPattern',
  'drillCircle',
  'threadMilling',
  'contour',
  'contourOutside',
  'contourInside',
];

export const CYCLE_LABEL: Record<CycleType, string> = {
  circlePocket: 'Kreistasche',
  circleIsland: 'Kreis Insel',
  rectPocket: 'Rechtecktasche',
  rectIsland: 'Rechteck Insel',
  faceMilling: 'Plan Fräsen',
  drill: 'Bohren',
  drillPattern: 'Bohrbild',
  drillCircle: 'Bohrbild Kreis',
  threadMilling: 'Gewinde Fräsen',
  contour: 'Konturfräsen',
  contourOutside: 'Kontur Außen',
  contourInside: 'Kontur Innen',
};

// Menschliche Bezeichnung (Schreibweise mit Umlauten fuer die UI).
export const CYCLE_LABEL_UI: Record<CycleType, string> = {
  circlePocket: 'Kreistasche',
  circleIsland: 'Kreis Insel',
  rectPocket: 'Rechtecktasche',
  rectIsland: 'Rechteck Insel',
  faceMilling: 'Plan Fräsen',
  drill: 'Bohren',
  drillPattern: 'Bohrbild',
  drillCircle: 'Bohrbild Kreis',
  threadMilling: 'Gewinde Fräsen',
  contour: 'Konturfräsen',
  contourOutside: 'Kontur Außen',
  contourInside: 'Kontur Innen',
};

// Neuen Zyklus-Typen wird – fuer die Parameter-Anzeige UND die Toolpath-Erzeugung
// – die naechstliegende vorhandene Grundform zugeordnet. Echte, typspezifische
// Toolpaths (Inseln, Planfräsen, Gewinde …) sind noch nicht implementiert
// (Platzhalter). Kontur Außen/Innen nutzen denselben Kontur-Generator mit
// unterschiedlicher Seite; Bohrbild Kreis = Bohrbild (Muster „Bohrkreis").
export type ParamBase = 'circlePocket' | 'rectPocket' | 'drillPattern' | 'contour';
export const PARAM_BASE: Record<CycleType, ParamBase> = {
  circlePocket: 'circlePocket',
  circleIsland: 'circlePocket',
  rectPocket: 'rectPocket',
  rectIsland: 'rectPocket',
  faceMilling: 'rectPocket',
  drill: 'drillPattern',
  drillPattern: 'drillPattern',
  drillCircle: 'drillPattern',
  threadMilling: 'drillPattern',
  contour: 'contour',
  contourOutside: 'contour',
  contourInside: 'contour',
};

export interface CamOp {
  id: string;
  type: CycleType;
  enabled: boolean;
  // --- gemeinsame Parameter ---
  x: number;            // Mitte / Start (X)
  y: number;            // Mitte / Start (Y)
  depth: number;        // Tiefe (mm, positiv)
  stepdown: number;     // Stelltiefe pro Durchgang (mm)
  feed: number;         // Vorschub (mm/min)
  plungeFeed: number;   // Eintrittsvorschub (mm/min)
  spindle: number;      // Spindeldrehzahl (U/min)
  toolNo: number;       // T-Nummer
  toolDiam: number;     // Werkzeugdurchmesser (mm)
  safeZ: number;        // Sichere Höhe (mm)
  startZ: number;       // Start-Höhe über dem Werkstück (mm)
  stepoverPct: number;  // Überlappung (% des Werkzeugdurchmessers)
  finishStock?: number; // Seitliches Schlichtaufmaß (mm)
  machining?: 'rough' | 'finish'; // Schruppen / Schlichten
  // --- Kreistasche ---
  diameter?: number;
  plungeMode?: 'vertical' | 'helix'; // Eintauchstrategie
  helixAngle?: number;               // Rampenwinkel (Grad) bei Helix
  helixDiam?: number;                // Helix-Durchmesser (mm)
  // --- Rechtecktasche ---
  width?: number;
  height?: number;
  cornerRadius?: number;
  // --- Bohrbild ---
  pattern?: 'grid' | 'bolt';
  rows?: number;
  cols?: number;
  spacingX?: number;
  spacingY?: number;
  count?: number;
  boltDiam?: number;
  startAngle?: number;
  dwell?: number;       // Verweilzeit am Bohrgrund (s)
  peck?: number;        // Peck-Delta (mm); 0 = ohne Pecken
  pitch?: number;       // Gewindesteigung (mm) – Gewinde-Müller (threadMilling)
  // --- Kontur ---
  contourKind?: 'rect' | 'circle';
  contourWidth?: number;
  contourHeight?: number;
  contourDiam?: number;
  side?: 'inside' | 'outside';
  stock?: number;       // Reststock (mm) zusätzlich zum Werkzeugradius
  // --- Rohteil (für Außenbearbeitung) ---
  stockShape?: 'rect' | 'circle';
  stockWidth?: number;
  stockHeight?: number;
  stockDiam?: number;
  stockOffsetX?: number; // Rohteil-Mitte relativ zu X (Mitte)
  stockOffsetY?: number; // Rohteil-Mitte relativ zu Y (Mitte)
}

export interface Seg {
  kind: 'line' | 'arc' | 'dwell';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx?: number;
  cy?: number;
  r?: number;
  sweep?: 1 | -1; // 1 = G2 (im Uhrzeigersinn), -1 = G3
  z?: number;
  feed?: number;
  rapid?: boolean;
  time?: number; // Verweilzeit in Sekunden
}

export type Shape =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'polyline'; pts: { x: number; y: number }[]; closed: boolean };

export interface CamStock {
  shape: 'rect' | 'circle';
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
}

export function defaultStock(): CamStock {
  return { shape: 'rect', xMin: -1, xMax: 99, yMin: -1, yMax: 79, zMin: -30, zMax: 0 };
}

export function stockToShape(stock: CamStock): Shape {
  const xMin = Math.min(stock.xMin, stock.xMax);
  const xMax = Math.max(stock.xMin, stock.xMax);
  const yMin = Math.min(stock.yMin, stock.yMax);
  const yMax = Math.max(stock.yMin, stock.yMax);
  const w = Math.max(0.1, xMax - xMin);
  const h = Math.max(0.1, yMax - yMin);
  if (stock.shape === 'circle') {
    const d = Math.max(0.1, Math.min(w, h));
    return { kind: 'circle', cx: xMin + w / 2, cy: yMin + h / 2, r: d / 2 };
  }
  return { kind: 'rect', x: xMin, y: yMin, w, h };
}

export interface OpResult {
  segs: Seg[];
  shapes: Shape[];
}

export interface ProgramResult {
  gcode: string;
  segs: Seg[];
  shapes: Shape[];
  lineCount: number;
}

let opCounter = 0;
function nextId(): string {
  opCounter += 1;
  return `op-${Date.now().toString(36)}-${opCounter}`;
}

export function createOp(type: CycleType, toolDiam = 6): CamOp {
  const milling = !['drill', 'drillPattern', 'drillCircle'].includes(type);
  const base: CamOp = {
    id: nextId(),
    type,
    enabled: true,
    x: 0,
    y: 0,
    depth: 5,
    stepdown: 1,
    feed: 800,
    plungeFeed: 300,
    spindle: 10000,
    toolNo: 1,
    toolDiam,
    safeZ: 5,
    startZ: 2,
    stepoverPct: 50,
    ...(milling ? { finishStock: 0.5, machining: 'rough' as const } : {}),
  };
  switch (type) {
    case 'circlePocket':
      return { ...base, diameter: 20, plungeMode: 'vertical', helixAngle: 2, helixDiam: 10 };
    case 'rectPocket':
      return { ...base, width: 40, height: 30, cornerRadius: 0 };
    case 'drillPattern':
      return {
        ...base,
        pattern: 'grid',
        rows: 3,
        cols: 3,
        spacingX: 15,
        spacingY: 15,
        count: 6,
        boltDiam: 40,
        startAngle: 0,
        dwell: 0.5,
        peck: 0,
        depth: 8,
      };
    case 'contour':
      return {
        ...base,
        contourKind: 'rect',
        contourWidth: 60,
        contourHeight: 40,
        contourDiam: 30,
        side: 'outside',
        stock: 0,
        stockShape: 'rect',
        stockWidth: 100,
        stockHeight: 80,
        stockDiam: 100,
        stockOffsetX: 0,
        stockOffsetY: 0,
      };
    case 'contourOutside':
      return {
        ...base,
        contourKind: 'rect',
        contourWidth: 60,
        contourHeight: 40,
        contourDiam: 30,
        side: 'outside',
        stock: 0,
        stockShape: 'rect',
        stockWidth: 100,
        stockHeight: 80,
        stockDiam: 100,
        stockOffsetX: 0,
        stockOffsetY: 0,
      };
    case 'contourInside':
      return {
        ...base,
        contourKind: 'rect',
        contourWidth: 60,
        contourHeight: 40,
        contourDiam: 30,
        side: 'inside',
        stock: 0,
      };
    // --- Untermenü-Platzhalter (sinnvolle Defaults, Toolpath = Grundform) ---
    case 'circleIsland':
      // Kreis-Insel: von außen (Rohteil) Richtung Insel fräsen.
      return { ...base, diameter: 20, stockShape: 'rect', stockWidth: 60, stockHeight: 60, stockDiam: 60, stockOffsetX: 0, stockOffsetY: 0 };
    case 'rectIsland':
      // Rechteck-Insel: von außen (Rohteil) Richtung Insel fräsen.
      return { ...base, width: 40, height: 30, cornerRadius: 0, stockShape: 'rect', stockWidth: 80, stockHeight: 70, stockDiam: 80, stockOffsetX: 0, stockOffsetY: 0 };
    case 'faceMilling':
      // Plan Fräsen: Flaeche als Rechteck abfahren.
      return { ...base, width: 40, height: 30, cornerRadius: 0 };
    case 'drill':
      // Bohren: einzelner Bohrung.
      return {
        ...base,
        pattern: 'grid',
        rows: 1,
        cols: 1,
        spacingX: 0,
        spacingY: 0,
        count: 1,
        boltDiam: 0,
        startAngle: 0,
        dwell: 0.5,
        peck: 0,
        depth: 8,
      };
    case 'drillCircle':
      // Bohrbild Kreis: Muster „Bohrkreis" (bolt).
      return {
        ...base,
        pattern: 'bolt',
        rows: 3,
        cols: 3,
        spacingX: 15,
        spacingY: 15,
        count: 6,
        boltDiam: 40,
        startAngle: 0,
        dwell: 0.5,
        peck: 0,
        depth: 8,
      };
    case 'threadMilling':
      // Gewinde Fräsen: Helikale Spirale in den Tiefen.
      return {
        ...base,
        pattern: 'grid',
        rows: 1,
        cols: 1,
        spacingX: 0,
        spacingY: 0,
        count: 1,
        boltDiam: 0,
        startAngle: 0,
        dwell: 0,
        peck: 0,
        depth: 8,
        diameter: 8,
        pitch: 1.5,
      };
    case 'contourOutside':
      // Kontur Außen: Kontur, Seite „außen".
      return {
        ...base,
        contourKind: 'rect',
        contourWidth: 60,
        contourHeight: 40,
        contourDiam: 30,
        side: 'outside',
        stock: 0,
      };
    case 'contourInside':
      // Kontur Innen: Kontur, Seite „innen".
      return {
        ...base,
        contourKind: 'rect',
        contourWidth: 60,
        contourHeight: 40,
        contourDiam: 30,
        side: 'inside',
        stock: 0,
      };
    default:
      return base;
  }
}

const f = (n: number): string => {
  const v = Math.round(n * 1000) / 1000;
  return String(Object.is(v, -0) ? 0 : v);
};

function depthPasses(op: CamOp): number[] {
  const out: number[] = [];
  const n = Math.max(1, Math.ceil(op.depth / Math.max(0.01, op.stepdown)));
  for (let i = 1; i <= n; i++) out.push(-Math.min(i * op.stepdown, op.depth));
  return out;
}

interface Ctx {
  segs: Seg[];
  cur: { x: number; y: number; z: number };
}

function rapid(ctx: Ctx, x: number, y: number, z: number): void {
  ctx.segs.push({ kind: 'line', x1: ctx.cur.x, y1: ctx.cur.y, x2: x, y2: y, z, rapid: true });
  ctx.cur = { x, y, z };
}

function plunge(ctx: Ctx, z: number, feed: number): void {
  ctx.segs.push({ kind: 'line', x1: ctx.cur.x, y1: ctx.cur.y, x2: ctx.cur.x, y2: ctx.cur.y, z, feed });
  ctx.cur.z = z;
}

function helixPlunge(ctx: Ctx, cx: number, cy: number, r: number, toZ: number, feed: number, angleDeg: number): void {
  const fromZ = ctx.cur.z;
  const drop = Math.max(0, fromZ - toZ);
  if (drop < 1e-6 || r < 0.05) {
    plunge(ctx, toZ, feed);
    return;
  }
  const a = Math.max(0.5, Math.min(45, angleDeg)) * Math.PI / 180;
  const pitch = Math.max(0.1, 2 * Math.PI * r * Math.tan(a));
  const revs = drop / pitch;
  const steps = Math.max(16, Math.ceil(revs * 24));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ang = t * revs * 2 * Math.PI;
    const z = fromZ - drop * t;
    const x = cx + r * Math.cos(ang);
    const y = cy + r * Math.sin(ang);
    ctx.segs.push({ kind: 'line', x1: ctx.cur.x, y1: ctx.cur.y, x2: x, y2: y, z, feed });
    ctx.cur = { x, y, z };
  }
}

function spiralOut(ctx: Ctx, cx: number, cy: number, r0: number, r1: number, stepover: number, feed: number): void {
  const dr = r1 - r0;
  if (dr <= 0.05) {
    cut(ctx, cx + r1, cy, feed);
    arc(ctx, cx, cy, 1, feed);
    return;
  }
  const revs = Math.max(1, dr / Math.max(0.2, stepover));
  const steps = Math.max(32, Math.ceil(revs * 32));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ang = t * revs * 2 * Math.PI;
    const rad = r0 + dr * t;
    const x = cx + rad * Math.cos(ang);
    const y = cy + rad * Math.sin(ang);
    ctx.segs.push({ kind: 'line', x1: ctx.cur.x, y1: ctx.cur.y, x2: x, y2: y, z: ctx.cur.z, feed });
    ctx.cur.x = x;
    ctx.cur.y = y;
  }
}

function cut(ctx: Ctx, x: number, y: number, feed: number): void {
  ctx.segs.push({ kind: 'line', x1: ctx.cur.x, y1: ctx.cur.y, x2: x, y2: y, z: ctx.cur.z, feed });
  ctx.cur.x = x;
  ctx.cur.y = y;
}

function arc(ctx: Ctx, cx: number, cy: number, sweep: 1 | -1, feed: number): void {
  ctx.segs.push({
    kind: 'arc',
    x1: ctx.cur.x,
    y1: ctx.cur.y,
    x2: ctx.cur.x,
    y2: ctx.cur.y,
    cx,
    cy,
    r: Math.hypot(cx - ctx.cur.x, cy - ctx.cur.y),
    sweep,
    z: ctx.cur.z,
    feed,
  });
}

function dwell(ctx: Ctx, seconds: number): void {
  if (seconds > 0) ctx.segs.push({ kind: 'dwell', x1: ctx.cur.x, y1: ctx.cur.y, x2: ctx.cur.x, y2: ctx.cur.y, time: seconds });
}

// ------------------------- Zyklen -------------------------

function circlePocket(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const cx = op.x;
  const cy = op.y;
  const R = (op.diameter ?? 0) / 2;
  const r = op.toolDiam / 2;
  shapes.push({ kind: 'circle', cx, cy, r: R });
  if (R <= r + 0.001) return { segs: ctx.segs, shapes };

  const stepover = Math.max(0.2, (op.stepoverPct / 100) * op.toolDiam);
  const outerR = R - r;
  const stock = op.machining === 'finish' ? 0 : Math.max(0, op.finishStock ?? 0);
  const roughR = Math.max(0.5, outerR - stock);
  const useHelix = op.plungeMode === 'helix';
  const helixR = Math.min(Math.max(0.5, (op.helixDiam ?? 10) / 2), Math.max(0.5, roughR - 0.2));

  const zPasses = depthPasses(op);
  let prevZ = 0;
  zPasses.forEach((z, zi) => {
    const last = zi === zPasses.length - 1;

    if (op.machining === 'finish') {
      // Schlichten: nur Fertigkontur an der Endwand.
      rapid(ctx, cx + outerR, cy, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      arc(ctx, cx, cy, 1, op.feed);
      rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
      return;
    }

    if (useHelix) {
      // Helix-Eintauchen pro Tiefenpass, dann spiralförmig nach außen ausräumen.
      rapid(ctx, cx + helixR, cy, op.safeZ);
      if (prevZ < 0) {
        rapid(ctx, cx + helixR, cy, prevZ);
      } else {
        plunge(ctx, 0, op.plungeFeed);
      }
      helixPlunge(ctx, cx, cy, helixR, z, op.plungeFeed, op.helixAngle ?? 2);
      cut(ctx, cx + helixR, cy, op.feed);
      spiralOut(ctx, cx, cy, helixR, roughR, stepover, op.feed);
      if (last && stock <= 0.001) {
        cut(ctx, cx + outerR, cy, op.feed);
        arc(ctx, cx, cy, 1, op.feed);
      }
      rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
      prevZ = z;
    } else {
      // Senkrechtes Eintauchen nahe Mitte, dann spiralförmig nach außen.
      const r0 = Math.min(stepover, roughR);
      rapid(ctx, cx + r0, cy, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      spiralOut(ctx, cx, cy, r0, roughR, stepover, op.feed);
      if (last && stock <= 0.001) {
        cut(ctx, cx + outerR, cy, op.feed);
        arc(ctx, cx, cy, 1, op.feed);
      }
      rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
    }
  });
  return { segs: ctx.segs, shapes };
}

function rectPocket(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const cx = op.x;
  const cy = op.y;
  const W = op.width ?? 0;
  const H = op.height ?? 0;
  const r = op.toolDiam / 2;
  shapes.push({ kind: 'rect', x: cx - W / 2, y: cy - H / 2, w: W, h: H });
  if (W <= 0 || H <= 0) return { segs: ctx.segs, shapes };

  const stepover = Math.max(0.2, (op.stepoverPct / 100) * op.toolDiam);
  const stock = op.machining === 'finish' ? 0 : Math.max(0, op.finishStock ?? 0);
  const fx0 = cx - W / 2 + r;
  const fx1 = cx + W / 2 - r;
  const fy0 = cy - H / 2 + r;
  const fy1 = cy + H / 2 - r;

  const zPasses = depthPasses(op);
  zPasses.forEach((z, zi) => {
    const last = zi === zPasses.length - 1;

    if (op.machining === 'finish') {
      if (fx1 >= fx0 && fy1 >= fy0) {
        rapid(ctx, fx0, fy0, op.safeZ);
        plunge(ctx, z, op.plungeFeed);
        cut(ctx, fx1, fy0, op.feed);
        cut(ctx, fx1, fy1, op.feed);
        cut(ctx, fx0, fy1, op.feed);
        cut(ctx, fx0, fy0, op.feed);
      }
      rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
      return;
    }

    const x0 = fx0 + stock;
    const x1 = fx1 - stock;
    const y0 = fy0 + stock;
    const y1 = fy1 - stock;
    const ys: number[] = [];
    if (y1 >= y0) {
      for (let y = y0; y <= y1 + 0.001; y += stepover) ys.push(Math.min(y, y1));
    }
    if (ys.length === 0 && y1 >= y0) ys.push(y0);

    let dir = 1;
    for (const y of ys) {
      const xa = dir > 0 ? x0 : x1;
      const xb = dir > 0 ? x1 : x0;
      rapid(ctx, xa, y, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      cut(ctx, xb, y, op.feed);
      dir = -dir;
    }
    if (last && stock <= 0.001 && fx1 >= fx0 && fy1 >= fy0) {
      rapid(ctx, fx0, fy0, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      cut(ctx, fx1, fy0, op.feed);
      cut(ctx, fx1, fy1, op.feed);
      cut(ctx, fx0, fy1, op.feed);
      cut(ctx, fx0, fy0, op.feed);
    }
    rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
  });
  return { segs: ctx.segs, shapes };
}

function drillPattern(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const pts: { x: number; y: number }[] = [];
  const r = op.toolDiam / 2;

  if ((op.pattern ?? 'grid') === 'grid') {
    const cols = Math.max(1, Math.round(op.cols ?? 1));
    const rows = Math.max(1, Math.round(op.rows ?? 1));
    const sx = op.spacingX ?? 0;
    const sy = op.spacingY ?? 0;
    const x0 = op.x - (sx * (cols - 1)) / 2;
    const y0 = op.y - (sy * (rows - 1)) / 2;
    for (let rr = 0; rr < rows; rr++) {
      for (let cc = 0; cc < cols; cc++) pts.push({ x: x0 + cc * sx, y: y0 + rr * sy });
    }
    if (cols > 1 || rows > 1) {
      shapes.push({
        kind: 'rect',
        x: x0 - r,
        y: y0 - r,
        w: sx * (cols - 1) + 2 * r,
        h: sy * (rows - 1) + 2 * r,
      });
    }
  } else {
    const n = Math.max(1, Math.round(op.count ?? 1));
    const D = op.boltDiam ?? 0;
    for (let k = 0; k < n; k++) {
      const a = (((op.startAngle ?? 0) + (k * 360) / n) * Math.PI) / 180;
      pts.push({ x: op.x + (D / 2) * Math.cos(a), y: op.y + (D / 2) * Math.sin(a) });
    }
    if (n > 1) shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r: D / 2 });
  }
  for (const p of pts) shapes.push({ kind: 'circle', cx: p.x, cy: p.y, r });

  const peck = Math.max(0, op.peck ?? 0);
  for (const p of pts) {
    rapid(ctx, p.x, p.y, op.safeZ);
    if (peck > 0) {
      let z = 0;
      while (z > -op.depth) {
        const next = Math.max(-op.depth, z - peck);
        plunge(ctx, next, op.plungeFeed);
        dwell(ctx, op.dwell ?? 0);
        z = next;
        if (z <= -op.depth + 1e-9) break;
        rapid(ctx, p.x, p.y, Math.min(op.safeZ, z + peck));
      }
    } else {
      plunge(ctx, -op.depth, op.plungeFeed);
      dwell(ctx, op.dwell ?? 0);
    }
    rapid(ctx, p.x, p.y, op.safeZ);
  }
  return { segs: ctx.segs, shapes };
}

function contour(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const r = op.toolDiam / 2;
  const side = op.side ?? (op.type === 'contourInside' ? 'inside' : 'outside');
  const fStock = op.machining === 'finish' ? 0 : Math.max(0, op.finishStock ?? 0);
  const baseOff = r + Math.max(0, op.stock ?? 0);
  const off = (side === 'outside' ? 1 : -1) * (baseOff + fStock);
  const stepover = Math.max(0.2, (op.stepoverPct / 100) * op.toolDiam);

  if (op.contourKind === 'circle') {
    const R = (op.contourDiam ?? 0) / 2;
    shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r: R });
    const pathR = R + off;
    const hasStock = side === 'outside' && (op.stockWidth != null || op.stockHeight != null || op.stockDiam != null);
    if (hasStock) {
      const stockShape = op.stockShape ?? 'rect';
      const offX = op.stockOffsetX ?? 0;
      const offY = op.stockOffsetY ?? 0;
      const sx = op.x + offX;
      const sy = op.y + offY;
      let outerR = 0;
      if (stockShape === 'circle') {
        const sR = Math.max(R + r + 2, (op.stockDiam ?? R * 2 + 20) / 2);
        shapes.push({ kind: 'circle', cx: sx, cy: sy, r: sR });
        outerR = Math.max(0, sR - Math.hypot(offX, offY) - r);
      } else {
        const sW = Math.max(R * 2 + r * 2 + 2, op.stockWidth ?? R * 2 + 20);
        const sH = Math.max(R * 2 + r * 2 + 2, op.stockHeight ?? R * 2 + 20);
        shapes.push({ kind: 'rect', x: sx - sW / 2, y: sy - sH / 2, w: sW, h: sH });
        outerR = Math.max(0, Math.min((sW / 2) - Math.abs(offX), (sH / 2) - Math.abs(offY)) - r);
      }
      const innerR = Math.max(0.5, pathR);
      outerR = Math.max(innerR, outerR);
      const radii: number[] = [];
      for (let rad = outerR; rad > innerR + 0.05; rad -= stepover) radii.push(rad);
      radii.push(innerR);
      for (const z of depthPasses(op)) {
        for (const rad of radii) {
          rapid(ctx, op.x + rad, op.y, op.safeZ);
          plunge(ctx, z, op.plungeFeed);
          arc(ctx, op.x, op.y, 1, op.feed);
        }
        if (op.machining === 'finish' || fStock <= 0.001) {
          const fr = R + baseOff;
          rapid(ctx, op.x + fr, op.y, op.safeZ);
          plunge(ctx, z, op.plungeFeed);
          arc(ctx, op.x, op.y, 1, op.feed);
        }
        rapid(ctx, op.x + pathR, op.y, op.safeZ);
      }
    } else {
      for (const z of depthPasses(op)) {
        rapid(ctx, op.x + pathR, op.y, op.safeZ);
        plunge(ctx, z, op.plungeFeed);
        arc(ctx, op.x, op.y, side === 'outside' ? 1 : -1, op.feed);
        rapid(ctx, op.x + pathR, op.y, op.safeZ);
      }
    }
  } else {
    const W = op.contourWidth ?? 0;
    const H = op.contourHeight ?? 0;
    shapes.push({ kind: 'rect', x: op.x - W / 2, y: op.y - H / 2, w: W, h: H });
    const hasStock = side === 'outside' && (op.stockWidth != null || op.stockHeight != null || op.stockDiam != null);
    if (hasStock) {
      const stockShape = op.stockShape ?? 'rect';
      const offX = op.stockOffsetX ?? 0;
      const offY = op.stockOffsetY ?? 0;
      const sx = op.x + offX;
      const sy = op.y + offY;
      let outerHx = 0;
      let outerHy = 0;
      if (stockShape === 'circle') {
        const sR = Math.max(Math.max(W, H) / 2 + r + 2, (op.stockDiam ?? Math.max(W, H) + 40) / 2);
        shapes.push({ kind: 'circle', cx: sx, cy: sy, r: sR });
        const lim = Math.max(0, sR - Math.hypot(offX, offY) - r);
        outerHx = lim;
        outerHy = lim;
      } else {
        const sW = Math.max(W + r * 2 + 2, op.stockWidth ?? W + 40);
        const sH = Math.max(H + r * 2 + 2, op.stockHeight ?? H + 40);
        shapes.push({ kind: 'rect', x: sx - sW / 2, y: sy - sH / 2, w: sW, h: sH });
        outerHx = Math.max(0, (sW / 2) - Math.abs(offX) - r);
        outerHy = Math.max(0, (sH / 2) - Math.abs(offY) - r);
      }
      const innerHx = W / 2 + baseOff + fStock;
      const innerHy = H / 2 + baseOff + fStock;
      const rings: { hx: number; hy: number }[] = [];
      for (let o2 = 0; ; o2 += stepover) {
        const hx = outerHx - o2;
        const hy = outerHy - o2;
        if (hx < innerHx && hy < innerHy) break;
        rings.push({ hx: Math.max(hx, innerHx), hy: Math.max(hy, innerHy) });
        if (hx <= innerHx && hy <= innerHy) break;
      }
      if (rings.length === 0) rings.push({ hx: innerHx, hy: innerHy });
      for (const z of depthPasses(op)) {
        for (const ring of rings) {
          const pts = [
            { x: op.x - ring.hx, y: op.y - ring.hy },
            { x: op.x + ring.hx, y: op.y - ring.hy },
            { x: op.x + ring.hx, y: op.y + ring.hy },
            { x: op.x - ring.hx, y: op.y + ring.hy },
          ];
          rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
          plunge(ctx, z, op.plungeFeed);
          for (let i = 1; i <= 4; i++) cut(ctx, pts[i % 4].x, pts[i % 4].y, op.feed);
        }
        if (op.machining === 'finish' || fStock <= 0.001) {
          const fhx = W / 2 + baseOff;
          const fhy = H / 2 + baseOff;
          const pts = [
            { x: op.x - fhx, y: op.y - fhy },
            { x: op.x + fhx, y: op.y - fhy },
            { x: op.x + fhx, y: op.y + fhy },
            { x: op.x - fhx, y: op.y + fhy },
          ];
          rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
          plunge(ctx, z, op.plungeFeed);
          for (let i = 1; i <= 4; i++) cut(ctx, pts[i % 4].x, pts[i % 4].y, op.feed);
        }
        rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
      }
    } else {
      const hx = W / 2 + off;
      const hy = H / 2 + off;
      const pts = [
        { x: op.x - hx, y: op.y - hy },
        { x: op.x + hx, y: op.y - hy },
        { x: op.x + hx, y: op.y + hy },
        { x: op.x - hx, y: op.y + hy },
      ];
      for (const z of depthPasses(op)) {
        rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
        plunge(ctx, z, op.plungeFeed);
        for (let i = 1; i <= 4; i++) cut(ctx, pts[i % 4].x, pts[i % 4].y, op.feed);
        rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
      }
    }
  }
  return { segs: ctx.segs, shapes };
}

export function generateOp(op: CamOp): OpResult {
  // Typ-spezifische Generatoren (Punkt 1). ISLAND / PLAN / GEWINDE nutzen
  // jetzt echte Toolpaths; die Base-Generatoren (Kreistasche/Rechtecktasche/
  // Bohrbild/Kontur) haben weiterhin ihre dynamischen Generatoren.
  switch (op.type) {
    case 'circlePocket': return circlePocket(op);
    case 'circleIsland': return circleIslandGen(op);
    case 'rectPocket': return rectPocket(op);
    case 'faceMilling': return rectPocket(op);
    case 'rectIsland': return rectIslandGen(op);
    case 'drill': return drillGen(op);
    case 'drillPattern': return drillPattern(op);
    case 'drillCircle': return drillCircleGen(op);
    case 'threadMilling': return threadMillingGen(op);
    case 'contour':
    case 'contourOutside':
    case 'contourInside': return contour(op);
    default: return { segs: [], shapes: [] };
  }
}

/** Kreis-Insel: vom Rohteil außen Richtung Insel innen fräsen. */
function circleIslandGen(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const R = (op.diameter ?? 0) / 2;
  if (R <= 0.01) return { segs: ctx.segs, shapes };
  const r = op.toolDiam / 2;
  const fStock = op.machining === 'finish' ? 0 : Math.max(0, op.finishStock ?? 0);
  const stockShape = op.stockShape ?? 'rect';
  const offX = op.stockOffsetX ?? 0;
  const offY = op.stockOffsetY ?? 0;
  const sx = op.x + offX;
  const sy = op.y + offY;

  shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r: R });

  let outerR = 0;
  if (stockShape === 'circle') {
    const sR = Math.max(R + r + 2, (op.stockDiam ?? R * 2 + 20) / 2);
    shapes.push({ kind: 'circle', cx: sx, cy: sy, r: sR });
    // Sicherer Außenradius: bleibt vollständig im runden Rohteil
    const centerDist = Math.hypot(offX, offY);
    outerR = sR - centerDist - r;
  } else {
    const sW = Math.max(R * 2 + r * 2 + 2, op.stockWidth ?? R * 2 + 20);
    const sH = Math.max(R * 2 + r * 2 + 2, op.stockHeight ?? R * 2 + 20);
    shapes.push({ kind: 'rect', x: sx - sW / 2, y: sy - sH / 2, w: sW, h: sH });
    // Sicherer Außenradius: bleibt vollständig im rechteckigen Rohteil
    const minDistToEdge = Math.min(
      (sW / 2) - Math.abs(offX),
      (sH / 2) - Math.abs(offY),
    );
    outerR = minDistToEdge - r;
  }

  const innerR = R + r + fStock;
  outerR = Math.max(outerR, innerR); // mindestens bis zur Insel
  const stepover = Math.max(0.2, (op.stepoverPct / 100) * op.toolDiam);
  const radii: number[] = [];
  for (let rad = outerR; rad > innerR + 0.05; rad -= stepover) radii.push(rad);
  if (radii.length === 0 || Math.abs(radii[radii.length - 1] - innerR) > 0.05) radii.push(innerR);

  const zPasses = depthPasses(op);
  for (const z of zPasses) {
    for (const rad of radii) {
      rapid(ctx, op.x + rad, op.y, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      arc(ctx, op.x, op.y, 1, op.feed);
    }
    if (op.machining === 'finish' || fStock <= 0.001) {
      const fr = R + r;
      rapid(ctx, op.x + fr, op.y, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      arc(ctx, op.x, op.y, 1, op.feed);
    }
    rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
  }
  return { segs: ctx.segs, shapes };
}

/** Rechteck-Insel: vom Rohteil außen Richtung Insel innen fräsen. */
function rectIslandGen(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const W = op.width ?? 0;
  const H = op.height ?? 0;
  if (W <= 0 || H <= 0) return { segs: ctx.segs, shapes };
  const r = op.toolDiam / 2;
  const fStock = op.machining === 'finish' ? 0 : Math.max(0, op.finishStock ?? 0);
  const stockShape = op.stockShape ?? 'rect';
  const offX = op.stockOffsetX ?? 0;
  const offY = op.stockOffsetY ?? 0;
  const sx = op.x + offX;
  const sy = op.y + offY;
  shapes.push({ kind: 'rect', x: op.x - W / 2, y: op.y - H / 2, w: W, h: H });

  let outerHx = 0;
  let outerHy = 0;
  if (stockShape === 'circle') {
    const sR = Math.max(Math.max(W, H) / 2 + r + 2, (op.stockDiam ?? Math.max(W, H) + 20) / 2);
    shapes.push({ kind: 'circle', cx: sx, cy: sy, r: sR });
    const lim = Math.max(0, sR - Math.hypot(offX, offY) - r);
    outerHx = lim;
    outerHy = lim;
  } else {
    const sW = Math.max(W + r * 2 + 2, op.stockWidth ?? W + 20);
    const sH = Math.max(H + r * 2 + 2, op.stockHeight ?? H + 20);
    shapes.push({ kind: 'rect', x: sx - sW / 2, y: sy - sH / 2, w: sW, h: sH });
    outerHx = Math.max(0, (sW / 2) - Math.abs(offX) - r);
    outerHy = Math.max(0, (sH / 2) - Math.abs(offY) - r);
  }

  const innerHx = W / 2 + r + fStock;
  const innerHy = H / 2 + r + fStock;
  const stepover = Math.max(0.2, (op.stepoverPct / 100) * op.toolDiam);

  const rings: { hx: number; hy: number }[] = [];
  for (let off = 0; ; off += stepover) {
    const hx = outerHx - off;
    const hy = outerHy - off;
    if (hx < innerHx && hy < innerHy) break;
    rings.push({ hx: Math.max(hx, innerHx), hy: Math.max(hy, innerHy) });
    if (hx <= innerHx && hy <= innerHy) break;
  }
  if (rings.length === 0) rings.push({ hx: innerHx, hy: innerHy });

  const zPasses = depthPasses(op);
  for (const z of zPasses) {
    for (const ring of rings) {
      const pts = [
        { x: op.x - ring.hx, y: op.y - ring.hy },
        { x: op.x + ring.hx, y: op.y - ring.hy },
        { x: op.x + ring.hx, y: op.y + ring.hy },
        { x: op.x - ring.hx, y: op.y + ring.hy },
      ];
      rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      for (let i = 1; i <= 4; i++) cut(ctx, pts[i % 4].x, pts[i % 4].y, op.feed);
    }
    if (op.machining === 'finish' || fStock <= 0.001) {
      const pts = [
        { x: op.x - (W / 2 + r), y: op.y - (H / 2 + r) },
        { x: op.x + (W / 2 + r), y: op.y - (H / 2 + r) },
        { x: op.x + (W / 2 + r), y: op.y + (H / 2 + r) },
        { x: op.x - (W / 2 + r), y: op.y + (H / 2 + r) },
      ];
      rapid(ctx, pts[0].x, pts[0].y, op.safeZ);
      plunge(ctx, z, op.plungeFeed);
      for (let i = 1; i <= 4; i++) cut(ctx, pts[i % 4].x, pts[i % 4].y, op.feed);
    }
    rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
  }
  return { segs: ctx.segs, shapes };
}

/** Bohren (Einzelbohrung). */
function drillGen(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const r = op.toolDiam / 2;
  shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r });
  for (const z of depthPasses(op)) {
    rapid(ctx, op.x, op.y, op.safeZ);
    plunge(ctx, z, op.plungeFeed);
    dwell(ctx, op.dwell ?? 0);
    rapid(ctx, op.x, op.y, op.safeZ);
  }
  return { segs: ctx.segs, shapes };
}

/** Bohrbild Kreis (Bohrkreis): count Löcher auf einem Kreis der Durchmesser boltDiam. */
function drillCircleGen(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const r = op.toolDiam / 2;
  const n = Math.max(1, Math.round(op.count ?? 6));
  const D = op.boltDiam && op.boltDiam > 0 ? op.boltDiam : (op.diameter ?? 40);
  const pts: { x: number; y: number }[] = [];
  for (let k = 0; k < n; k++) {
    const a = (((op.startAngle ?? 0) + (k * 360) / n) * Math.PI) / 180;
    pts.push({ x: op.x + (D / 2) * Math.cos(a), y: op.y + (D / 2) * Math.sin(a) });
  }
  shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r: D / 2 });
  for (const p of pts) shapes.push({ kind: 'circle', cx: p.x, cy: p.y, r });
  for (const p of pts) {
    rapid(ctx, p.x, p.y, op.safeZ);
    plunge(ctx, -op.depth, op.plungeFeed);
    dwell(ctx, op.dwell ?? 0);
    rapid(ctx, p.x, p.y, op.safeZ);
  }
  return { segs: ctx.segs, shapes };
}

/** Gewinde Fräsen (rudimentär): helikale Spirale in den Tiefen. */
function threadMillingGen(op: CamOp): OpResult {
  const ctx: Ctx = { segs: [], cur: { x: op.x, y: op.y, z: op.safeZ } };
  const shapes: Shape[] = [];
  const R = (op.diameter ?? 10) / 2;
  shapes.push({ kind: 'circle', cx: op.x, cy: op.y, r: R });
  const pitch = Math.max(0.2, op.pitch ?? 1.5);
  const stepsPerRev = 12;
  const turns = Math.max(1, Math.ceil(Math.abs(op.depth) / pitch));
  const total = turns * stepsPerRev;
  for (let s = 0; s <= total; s++) {
    const rev = s / stepsPerRev;
    const ang = rev * 2 * Math.PI;
    const z = -Math.min(rev * pitch, op.depth);
    const px = op.x + R * Math.cos(ang);
    const py = op.y + R * Math.sin(ang);
    if (s === 0) { rapid(ctx, px, py, op.safeZ); plunge(ctx, z, op.plungeFeed); }
    else { cut(ctx, px, py, op.feed); }
  }
  rapid(ctx, ctx.cur.x, ctx.cur.y, op.safeZ);
  return { segs: ctx.segs, shapes };
}

// ------------------------- G-Code -------------------------

export function generateProgram(ops: CamOp[], name = 'CAM', stock?: CamStock): ProgramResult {
  const allSegs: Seg[] = [];
  const allShapes: Shape[] = [];
  const lines: string[] = [];
  lines.push(`( CNCjs-pro CAM - ${name} )`);
  if (stock) {
    allShapes.push(stockToShape(stock));
    const s = `X${f(stock.xMin)}..${f(stock.xMax)} Y${f(stock.yMin)}..${f(stock.yMax)} Z${f(stock.zMin)}..${f(stock.zMax)}`;
    lines.push(`( ROHTEIL ${stock.shape === 'circle' ? 'RUND' : 'RECHTECK'} ${s} )`);
  }
  lines.push('G21');
  lines.push('G90');
  lines.push('G17');
  lines.push('G94');
  lines.push('');

  for (const op of ops) {
    if (!op.enabled) continue;
    const res = generateOp(op);
    allSegs.push(...res.segs);
    allShapes.push(...res.shapes);

    lines.push(`( --- ${CYCLE_LABEL_UI[op.type]}${op.machining === 'finish' ? ' Schlichten' : ''} T${op.toolNo} --- )`);
    lines.push(`T${op.toolNo} M6`);
    lines.push(`M3 S${Math.round(op.spindle)}`);
    lines.push(`G0 Z${f(op.safeZ)}`);
    let curZ: number | null = op.safeZ;
    let curX = 0;
    let curY = 0;
    let haveXY = false;

    for (const s of res.segs) {
      if (s.kind === 'dwell') {
        lines.push(`G4 P${f(s.time ?? 0)}`);
        continue;
      }
      if (s.kind === 'line') {
        if (s.rapid) {
          if (s.z != null && s.z !== curZ) {
            lines.push(`G0 Z${f(s.z)}`);
            curZ = s.z;
          }
          if (!haveXY || Math.abs(s.x2 - curX) > 1e-6 || Math.abs(s.y2 - curY) > 1e-6) {
            lines.push(`G0 X${f(s.x2)} Y${f(s.y2)}`);
          }
          curX = s.x2;
          curY = s.y2;
          haveXY = true;
        } else {
          const hasXY = Math.abs(s.x2 - s.x1) > 1e-6 || Math.abs(s.y2 - s.y1) > 1e-6;
          const needZ = s.z != null && s.z !== curZ;
          const feed = Math.round(s.feed ?? op.feed);
          if (needZ && hasXY) {
            lines.push(`G1 X${f(s.x2)} Y${f(s.y2)} Z${f(s.z ?? 0)} F${feed}`);
            curZ = s.z ?? null;
          } else if (needZ) {
            lines.push(`G1 Z${f(s.z ?? 0)} F${feed}`);
            curZ = s.z ?? null;
          } else if (hasXY) {
            lines.push(`G1 X${f(s.x2)} Y${f(s.y2)} F${feed}`);
          }
          curX = s.x2;
          curY = s.y2;
          haveXY = true;
        }
      } else {
        const cmd = s.sweep === 1 ? 'G2' : 'G3';
        const i = (s.cx ?? 0) - s.x1;
        const j = (s.cy ?? 0) - s.y1;
        lines.push(`${cmd} X${f(s.x2)} Y${f(s.y2)} I${f(i)} J${f(j)} F${Math.round(s.feed ?? op.feed)}`);
        curX = s.x2;
        curY = s.y2;
        haveXY = true;
      }
    }
    lines.push(`G0 Z${f(op.safeZ)}`);
    lines.push('M5');
    lines.push('');
  }

  const gcode = lines.join('\n');
  return { gcode, segs: allSegs, shapes: allShapes, lineCount: lines.length };
}
