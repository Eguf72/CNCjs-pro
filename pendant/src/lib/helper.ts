// Anbindung an den cncjs-pro System-Helper (kleiner Dienst auf dem Pi,
// Port 8100): Systemstatistik, Auflösung, GPIO, Netzlaufwerke, Serial,
// Pendant-Konfiguration. Läuft der Dienst nicht (z. B. im Dev-Mock),
// werfen alle Funktionen – die Panels zeigen dann einen freundlichen Hinweis.
//
// Mutierende Aufrufe (POST) sind gegen unberechtigte Nutzung gesichert:
// der CNCjs-Pro-Secret geht als Bearer-Token mit.

let secret = '';

export function setHelperSecret(s: string): void {
  secret = s;
}

export function helperUrl(): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  return `http://${host}:8100`;
}

async function timeoutSignal(ms: number): Promise<AbortSignal> {
  try {
    return AbortSignal.timeout(ms);
  } catch {
    // Fallback (ältere Engines): ohne Timeout
    return undefined as unknown as AbortSignal;
  }
}

export async function helperGet<T>(path: string, timeoutMs = 4000): Promise<T> {
  const res = await fetch(`${helperUrl()}${path}`, {
    method: 'GET',
    cache: 'no-store',
    signal: await timeoutSignal(timeoutMs),
  });
  if (!res.ok) throw new Error(`System-Helper: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function helperPost<T>(path: string, body: unknown, timeoutMs = 10000): Promise<T> {
  const res = await fetch(`${helperUrl()}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
    signal: await timeoutSignal(timeoutMs),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = ((await res.json()) as { message?: string })?.message ?? msg;
    } catch {
      // Body war kein JSON
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

// ---- Datentypen -------------------------------------------------------------

export interface PiStats {
  model?: string;
  cpuPercent?: number;
  memUsedMb?: number;
  memTotalMb?: number;
  diskUsedGb?: number;
  diskTotalGb?: number;
  tempC?: number;
  uptimeSec?: number;
  load?: [number, number, number];
}

export interface DisplayInfo {
  outputs: Array<{ output: string; connected: boolean; current?: string; modes: string[] }>;
  error?: string;
}

export interface SerialPortInfo {
  path: string;
  label?: string;
}

export interface GpioPinCfg {
  pin: number;
  mode: 'off' | 'out' | 'in';
  value?: 0 | 1;
  action?: string;
}
export interface GpioConfig {
  pins: GpioPinCfg[];
  error?: string;
}

export interface MountEntry {
  id: string;
  type: 'cifs' | 'nfs';
  remote: string;
  path: string;
  boot?: boolean;
  mounted?: boolean;
  error?: string;
}
