// Gemeinsame Typen für den cncjs-Socket-Vertrag.
// Event-Namen und Status-Form nach cncjs v1.12 / cncjs-controller 1.x.
// Bei Abweichungen in der laufenden cncjs-Version: hier anpassen.

export interface AxisPos {
  x?: number;
  y?: number;
  z?: number;
  a?: number;
  b?: number;
  c?: number;
}

export interface GrblStatus {
  status?: string; // 'idle' | 'run' | 'pause' | 'jog' | 'home' | 'alarm' | 'check' | 'hold'
  wpos?: AxisPos;  // Arbeitsposition
  pos?: AxisPos;   // Maschinenposition
  target?: AxisPos; // Zielposition der aktuellen Bewegung (für Restweg = Ziel − Position)
  modal?: { g?: number; t?: number; n?: number; m?: number; s?: number; e?: number };
  feed?: number;    // Feed-Override (Prozent)
  spindle?: number; // Spindel-Override (Prozent)
  feedRate?: number; // Programmierter Vorschub (mm/min)
  [k: string]: unknown;
}

export type ConnectionState = 'connecting' | 'open' | 'closed' | 'error';

export interface GcodeProgress {
  line?: number;
  total?: number;
  percent?: number;
  elapsed?: number;
  remaining?: number;
  [k: string]: unknown;
}

export type JogType = 'move' | 'home' | 'zero';
export type Axis = 'x' | 'y' | 'z' | 'a' | 'b' | 'c';

/**
 * Ist die Steuerung gerade mit einem Programm/einer Bewegung beschäftigt?
 * In diesem Zustand darf das MDI-Fenster nicht geöffnet werden, da manuelle
 * G-Code-Eingaben nur im Ruhezustand (idle/alarm) sicher sind.
 */
export function isControllerBusy(s: GrblStatus | null): boolean {
  const st = s?.status;
  return (
    st === 'run' ||
    st === 'pause' ||
    st === 'jog' ||
    st === 'home' ||
    st === 'check' ||
    st === 'hold'
  );
}

export interface JogParams {
  axis: Axis;
  distance: number;
  feed?: number;
  type?: JogType;
  mode?: string;
}

export type CncjsEvent =
  | { type: 'connection'; status: ConnectionState; error?: string }
  | { type: 'serialport:open'; port?: string; baudrate?: number }
  | { type: 'serialport:error'; error?: string }
  | { type: 'serialport:close' }
  | { type: 'serialport:read'; data: string }
  | { type: 'grbl:connected' }
  | { type: 'grbl:unlocked' }
  | { type: 'grbl:reset' }
  | { type: 'status'; status: GrblStatus }
  | { type: 'feed'; feed?: number }
  | { type: 'spindle'; spindle?: number }
  | { type: 'gcode:progress'; progress: GcodeProgress }
  | { type: 'console'; data: string }
  | { type: 'grbl:alert'; data: string }
  | { type: 'grbl:exception'; data: string }
  | { type: 'grbl:probe:complete'; data?: string };
