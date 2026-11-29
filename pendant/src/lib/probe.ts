// Werkstück-Antasten (Probe) – Übernahme der Logik aus dem CNCjs-
// Grundprogramm (Probe-Widget v1.10): Probe-Befehl (G38.2–G38.5), Tasttiefe,
// Tastvorschub, Tastplatten-Höhe, Rückzug, Modus Werkzeug-Länge (TLO, nur Z)
// oder Koordinatensystem (WCS, G54–G59). Einstellungen im localStorage.

export type ProbeAxis = 'X' | 'Y' | 'Z';
export type ProbeCommand = 'G38.2' | 'G38.3' | 'G38.4' | 'G38.5';
export type ProbeWcs = 'G54' | 'G55' | 'G56' | 'G57' | 'G58' | 'G59';

export interface ProbeSettings {
  axis: ProbeAxis;
  probeCommand: ProbeCommand;
  depth: number;        // Tasttiefe (mm, Richtung Werkstück = negativ angewandt)
  feedrate: number;     // Tastvorschub (mm/min)
  plateHeight: number;  // Tastplatten-Höhe (mm)
  retraction: number;   // Rückzug-Distanz nach dem Antasten (mm)
  useTLO: boolean;      // Werkzeug-Längen-Offset anwenden (nur Achse Z)
  wcs: ProbeWcs;        // Koordinatensystem für G10 L20 (WCS-Modus)
}

export const DEFAULT_PROBE: ProbeSettings = {
  axis: 'Z',
  probeCommand: 'G38.2',
  depth: 10,
  feedrate: 30,
  plateHeight: 15,
  retraction: 5,
  useTLO: true,
  wcs: 'G54',
};

const KEY = 'cncjs-pro.probe.v1';

export function loadProbeSettings(): ProbeSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PROBE };
    return { ...DEFAULT_PROBE, ...(JSON.parse(raw) as Partial<ProbeSettings>) };
  } catch {
    return { ...DEFAULT_PROBE };
  }
}

export function storeProbeSettings(s: ProbeSettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignorieren */ }
}

const WCS_TO_P: Record<ProbeWcs, number> = { G54: 1, G55: 2, G56: 3, G57: 4, G58: 5, G59: 6 };

const fmt = (v: number): string => {
  const n = Math.abs(v) < 1e-9 ? 0 : v;
  const s = n.toFixed(3);
  return n >= 0 ? s : s; // Minus kommt von Number
};

/**
 * Erzeugt die Antast-G-Code-Sequenz (Nachbau der CNCjs-Logik):
 *  – Tasten mit relativem Abstand (G91) und G38.x
 *  – danach Modus:
 *      TLO (nur Z): G43.1 setzt die Werkzeuglänge auf Position ± Plattenhöhe
 *      WCS:         G10 L20 P<index> setzt den aktuellen Nullpunkt auf die
 *                   Plattenhöhe (aktuelle Position ≔ Plattenhöhe)
 *  – Rückzug (G91 G0) und Rückkehr in G90.
 * wpos = aktuelle Arbeitsposition (für den Modus TLO nötig, analog zu
 * [posZ…]-Ausdrücken im Grundprogramm, hier als reine Zahlen gesendet).
 */
export function buildProbeCommands(s: ProbeSettings, wpos: { x?: number; y?: number; z?: number }): string[] {
  const dir = s.axis;
  const w = (wpos[dir.toLowerCase() as keyof typeof wpos] ?? 0) || 0;
  const toward = s.probeCommand === 'G38.2' || s.probeCommand === 'G38.3';
  const probeValue = toward ? -Math.abs(s.depth) : Math.abs(s.depth);
  const probeAxisValue = `${dir}${fmt(probeValue)}`;
  const feed = ` F${Math.max(0.5, s.feedrate).toFixed(0)}`;
  const retract = toward ? Math.abs(s.retraction) : -Math.abs(s.retraction);

  const lines: string[] = [];
  if (s.useTLO && dir === 'Z') {
    lines.push('; Werkzeug-Länge setzen (TLO)');
    lines.push('G49');
    lines.push(`; ${dir}-Antasten`);
    lines.push('G91');
    lines.push(`${s.probeCommand} ${probeAxisValue}${feed}`);
    lines.push('G90');
    lines.push('G4 P1');
    const tlo = toward ? w - Math.abs(s.plateHeight) : w + Math.abs(s.plateHeight);
    lines.push('; Werkzeug-Längen-Offset anwenden');
    lines.push(`G43.1 ${dir}${fmt(tlo)}`);
    lines.push(`; Rückzug`);
    lines.push('G91');
    lines.push(`G0 ${dir}${fmt(retract)}`);
    lines.push('G90');
  } else {
    const p = WCS_TO_P[s.wcs] ?? 1;
    lines.push(`; ${dir}-Antasten (WCS ${s.wcs})`);
    lines.push('G91');
    lines.push(`${s.probeCommand} ${probeAxisValue}${feed}`);
    lines.push('G90');
    lines.push(`; Nullpunkt auf Tastplatten-Höhe setzen`);
    lines.push(`G10 L20 P${p} ${dir}${fmt(toward ? Math.abs(s.plateHeight) : -Math.abs(s.plateHeight))}`);
    lines.push(`; Rückzug`);
    lines.push('G91');
    lines.push(`G0 ${dir}${fmt(retract)}`);
    lines.push('G90');
  }
  return lines;
}