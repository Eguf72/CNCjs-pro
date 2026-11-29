// Konfiguration des Pendants.
// Prioritaet: runtime config.json (im Build-Verzeichnis, editierbar ohne Rebuild)
//             > Vite-Env-Variablen (.env) > Defaults.
// Im Betrieb (montiert im cncjs) bleibt host leer => aktueller Hostname.

export interface CncjsConfig {
  host: string;
  port: number;
  controllerType: string; // 'Grbl' | 'Marlin' | 'Smoothie' | 'TinyG'
  portPath: string;       // z. B. /dev/ttyUSB0; leer => cncjs-Standard
  baudrate: number;
  secret: string;
  tokenLifetimeSec: number;
}

function envString(key: string, fallback = ''): string {
  const v = (import.meta as any).env?.[key];
  return typeof v === 'string' && v.length > 0 ? v : fallback;
}

function parseTokenLifetime(value: string): number {
  const m = /^(\d+)([smhd])?$/.exec(value.trim());
  if (!m) return 30 * 86400;
  const n = Number(m[1]);
  switch (m[2]) {
    case 's': return n;
    case 'm': return n * 60;
    case 'h': return n * 3600;
    case 'd': return n * 86400;
    default: return n;
  }
}

function envConfig(): CncjsConfig {
  const host = envString('VITE_CNCJS_HOST', typeof window !== 'undefined' ? window.location.hostname : 'localhost');
  return {
    host,
    port: Number(envString('VITE_CNCJS_PORT', '8000')) || 8000,
    controllerType: envString('VITE_CNCJS_CONTROLLER', 'Grbl'),
    portPath: envString('VITE_CNCJS_PORT_PATH'),
    baudrate: Number(envString('VITE_CNCJS_BAUDRATE', '115200')) || 115200,
    secret: envString('VITE_CNCJS_SECRET'),
    tokenLifetimeSec: parseTokenLifetime(envString('VITE_CNCJS_TOKEN_LIFETIME', '30d')),
  };
}

function toNumber(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function mergeConfig(base: CncjsConfig, runtime: Record<string, unknown>): CncjsConfig {
  return {
    host: typeof runtime.host === 'string' ? runtime.host : base.host,
    port: runtime.port != null ? toNumber(runtime.port, base.port) : base.port,
    controllerType: typeof runtime.controllerType === 'string' ? runtime.controllerType : base.controllerType,
    portPath: typeof runtime.portPath === 'string' ? runtime.portPath : base.portPath,
    baudrate: runtime.baudrate != null ? toNumber(runtime.baudrate, base.baudrate) : base.baudrate,
    secret: typeof runtime.secret === 'string' ? runtime.secret : base.secret,
    tokenLifetimeSec: runtime.tokenLifetime != null ? parseTokenLifetime(String(runtime.tokenLifetime)) : base.tokenLifetimeSec,
  };
}

/** Laedt die Konfiguration. config.json im Build-Verzeichnis hat Vorrang. */
export async function loadConfig(): Promise<CncjsConfig> {
  const base = envConfig();
  let runtime: Record<string, unknown> = {};
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
    if (res.ok) runtime = (await res.json()) as Record<string, unknown>;
  } catch {
    // config.json fehlt oder ist nicht erreichbar -> Env/Defaults reichen.
  }
  return mergeConfig(base, runtime);
}
