import { useCallback, useEffect, useState } from 'react';
import type { CncjsClient } from '../lib/cncjs-client';
import {
  helperGet,
  helperPost,
  type DisplayInfo,
  type GpioConfig,
  type PiStats,
  type SerialPortInfo,
} from '../lib/helper';

interface Props {
  client: CncjsClient;
  connection: 'connecting' | 'open' | 'closed' | 'error';
  connectionError?: string;
  baudrate: number;
  controllerType: string;
}

// System: Pi-Auslastung, Auflösung, USB-Maschinenverbindung, GPIO.
// Alles, was den System-Helper (Pi-Dienst, Port 8100) braucht, zeigt bei
// Abwesenheit einen Hinweis und bleibt bedienbar unkenntlich.
export default function SystemPanel({
  client,
  connection,
  connectionError,
  baudrate,
  controllerType,
}: Props) {
  return (
    <div className="set-page">
      <PiStatusCard />
      <ResolutionCard />
      <ConnectionCard client={client} connection={connection} connectionError={connectionError} baudrate={baudrate} controllerType={controllerType} />
      <GpioCard />
    </div>
  );
}

// ---- Pi-Status ---------------------------------------------------------------
function PiStatusCard() {
  const [stats, setStats] = useState<PiStats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      setStats(await helperGet<PiStats>('/api/stats'));
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(() => refresh(), 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const mb = (n?: number) => (n == null ? '—' : `${n.toFixed(0)} MB`);
  const gb = (n?: number) => (n == null ? '—' : `${n.toFixed(1)} GB`);
  return (
    <div className="set-card">
      <h3>Pi-Status</h3>
      {stats && (
        <div className="sys-grid">
          {stats.model && (
            <>
              <label>Modell</label>
              <b>{stats.model}</b>
            </>
          )}
          <label>CPU</label>
          <b>{stats.cpuPercent == null ? '—' : `${stats.cpuPercent.toFixed(0)} %`}</b>
          <label>RAM</label>
          <b>{`${mb(stats.memUsedMb)} / ${mb(stats.memTotalMb)}`}</b>
          <label>Speicher</label>
          <b>{`${gb(stats.diskUsedGb)} / ${gb(stats.diskTotalGb)}`}</b>
          <label>Temperatur</label>
          <b>{stats.tempC == null ? '—' : `${stats.tempC.toFixed(1)} °C`}</b>
          <label>Laufzeit</label>
          <b>{stats.uptimeSec == null ? '—' : fmtUptime(stats.uptimeSec)}</b>
          {stats.load && (
            <>
              <label>Last (1/5/15 min)</label>
              <b>{stats.load.map((l) => l.toFixed(2)).join(' · ')}</b>
            </>
          )}
        </div>
      )}
      {err && <div className="hint">System-Helper nicht erreichbar ({err}) – auf dem Pi wird er von setup-pi.sh eingerichtet.</div>}
      <button type="button" className="btn btn-small" onClick={() => refresh()} disabled={busy}>
        Aktualisieren
      </button>
    </div>
  );
}

function fmtUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} d ${h} h` : `${h} h ${m} min`;
}

// ---- Auflösung -----------------------------------------------------------------
function ResolutionCard() {
  const [info, setInfo] = useState<DisplayInfo | null>(null);
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const d = await helperGet<DisplayInfo>('/api/display');
      setInfo(d);
      const conn = d.outputs.find((o) => o.connected);
      if (conn) {
        setOutput(conn.output);
        setMode(conn.current ?? conn.modes[0] ?? '');
      }
      setMsg('');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const apply = async () => {
    setBusy(true);
    try {
      await helperPost('/api/display', { output, mode });
      setMsg('Auflösung gesetzt (bis zum nächsten Neustart).');
      await refresh();
    } catch (e) {
      setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const conn = info?.outputs.filter((o) => o.connected) ?? [];
  return (
    <div className="set-card">
      <h3>Auflösung</h3>
      {conn.length > 0 ? (
        <div className="opt-row">
          <select
            className="cam-select"
            value={output}
            onChange={(e) => {
              setOutput(e.target.value);
              const o = conn.find((x) => x.output === e.target.value);
              setMode(o?.current ?? '');
            }}
          >
            {conn.map((o) => (
              <option key={o.output} value={o.output}>
                {o.output}
              </option>
            ))}
          </select>
          <select className="cam-select" value={mode} onChange={(e) => setMode(e.target.value)}>
            {(conn.find((o) => o.output === output)?.modes ?? []).map((mm) => (
              <option key={mm} value={mm}>
                {mm}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-small" onClick={() => apply()} disabled={busy || !mode}>
            Übernehmen
          </button>
        </div>
      ) : (
        <div className="hint">{msg ? `System-Helper nicht erreichbar (${msg}).` : 'Kein Bildschirm-Ausgang ermittelbar.'}</div>
      )}
      {conn.length > 0 && msg && <div className="cam-message">{msg}</div>}
      <div className="hint">Gilt bis zum Neustart. Dauerhaft: gewünschte Auflösung in /boot/firmware/cmdline.txt (video=…).</div>
    </div>
  );
}

// ---- USB-Maschinenverbindung ---------------------------------------------------
function ConnectionCard({
  client,
  connection,
  connectionError,
  baudrate,
  controllerType,
}: {
  client: CncjsClient;
  connection: 'connecting' | 'open' | 'closed' | 'error';
  connectionError?: string;
  baudrate: number;
  controllerType: string;
}) {
  const [ports, setPorts] = useState<SerialPortInfo[] | null>(null);
  const [port, setPort] = useState('');
  const [baud, setBaud] = useState<number>(baudrate);
  const [msg, setMsg] = useState('');

  const connected = connection === 'open';

  const list = useCallback(async () => {
    try {
      const d = await helperGet<{ ports: SerialPortInfo[] }>('/api/serial');
      setPorts(d.ports);
    } catch {
      setPorts(null); // Helper fehlt -> Manuelle Eingabe möglich
    }
  }, []);

  useEffect(() => {
    list();
  }, [list]);

  const reconnect = async (newPort: string, newBaud: number) => {
    // CNCjs-Socket: aktuelle Serielle Verbindung schließen, dann neu öffnen.
    client.openSerial(newPort, newBaud, controllerType);
    // Gemerkte Einstellung für spätere Boots in die Pendant-Konfiguration schreiben
    try {
      await helperPost('/api/config/serial', { portPath: newPort, baudrate: newBaud });
      setMsg('Einstellung übernommen (gemerkt für Neustarts).');
    } catch (e) {
      setMsg(`Verbindung aufgebaut (${e instanceof Error ? e.message : 'nicht zum Merken gespeichert'}).`);
    }
  };

  return (
    <div className="set-card">
      <h3>Fräsmaschine (USB)</h3>
      <div className="sys-grid compact">
        <label>Status</label>
        <b>{connected ? 'Verbunden (Port siehe oben)' : connection === 'connecting' ? 'verbinde …' : connection === 'error' ? `Fehler${connectionError ? `: ${connectionError}` : ''}` : 'Nicht verbunden'}</b>
        <label>Controller</label>
        <b>{controllerType}</b>
      </div>
      <div className="opt-row">
        {ports && ports.length > 0 ? (
          <select className="cam-select" value={port} onChange={(e) => setPort(e.target.value)}>
            <option value="">— Port wählen —</option>
            {ports.map((p) => (
              <option key={p.path} value={p.path}>
                {p.path}
                {p.label ? ` · ${p.label}` : ''}
              </option>
            ))}
          </select>
        ) : (
          <input
            className="cam-input"
            style={{ flex: 1, minWidth: 180 }}
            value={port}
            placeholder="/dev/ttyUSB0"
            onChange={(e) => setPort(e.target.value)}
          />
        )}
        <select className="cam-select" value={String(baud)} onChange={(e) => setBaud(Number(e.target.value))}>
          {[9600, 19200, 38400, 57600, 115200, 250000].map((b) => (
            <option key={b} value={b}>
              {b} Baud
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-small"
          disabled={!port || !port.startsWith('/')}
          onClick={() => void reconnect(port, baud)}
        >
          Verbinden
        </button>
        {connected && (
          <button type="button" className="btn btn-small" onClick={() => client.closeSerial()}>
            Trennen
          </button>
        )}
      </div>
      {msg && <div className="cam-message">{msg}</div>}
      {ports && ports.length === 0 && <div className="hint">Keine USB-Seriell-Adapter gefunden.</div>}
      {!ports && <div className="hint">Port manuell eintragen; Ports-Anzeige braucht den System-Helper.</div>}
    </div>
  );
}

// ---- GPIO ----------------------------------------------------------------------
const GPIO_PINS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27];

function GpioCard() {
  const [cfg, setCfg] = useState<GpioConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setCfg(await helperGet<GpioConfig>('/api/gpio'));
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setPin = async (pin: number, patch: { mode?: 'off' | 'out' | 'in'; value?: 0 | 1 }) => {
    try {
      await helperPost('/api/gpio', { pin, ...patch });
      await refresh();
      setMsg('');
    } catch (e) {
      setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <div className="set-card">
      <h3>GPIO-Belegung (Ausgänge)</h3>
      {err && <div className="hint">System-Helper nicht erreichbar ({err}) – GPIO braucht den Dienst auf dem Pi.</div>}
      {cfg && (
        <div className="gpio-grid">
          {GPIO_PINS.map((pin) => {
            const p = cfg.pins.find((x) => x.pin === pin) ?? { pin, mode: 'off' as const };
            return (
              <div key={pin} className={`gpio-item${p.mode === 'out' ? ' active' : ''}`}>
                <span className="gpio-num">{pin}</span>
                <select
                  className="cam-select"
                  value={p.mode}
                  onChange={(e) => void setPin(pin, { mode: e.target.value as 'off' | 'out' | 'in' })}
                >
                  <option value="off">Aus</option>
                  <option value="out">Ausgang</option>
                  <option value="in">Eingang</option>
                </select>
                {p.mode === 'out' && (
                  <button
                    type="button"
                    className={`opt-btn${p.value ? ' selected' : ''}`}
                    onClick={() => void setPin(pin, { value: (p.value ? 0 : 1) as 0 | 1 })}
                  >
                    {p.value ? 'Ein' : 'Aus'}
                  </button>
                )}
                {p.mode === 'in' && <span className="gpio-hint">Eingang</span>}
              </div>
            );
          })}
        </div>
      )}
      {msg && <div className="cam-message">{msg}</div>}
      <div className="hint">
        Ausgänge schalten direkt (z. B. Signalleuchte). Eingänge mit Taster-Funktionen (Start/Pause/…) folgen in einer
        späteren Ausbaustufe; die Belegung wird hier schon gespeichert.
      </div>
    </div>
  );
}
