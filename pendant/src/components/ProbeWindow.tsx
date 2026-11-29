import { useState } from 'react';
import type { ProbeCommand, ProbeSettings } from '../lib/probe';
import { buildProbeCommands } from '../lib/probe';
import type { AxisPos, GrblStatus } from '../lib/types';

// Antasten-Fenster (ersetzt das Programm-Fenster wie das MDI-Fenster):
// Bedienung nach dem CNCjs-Probe-Widget – Achse, Probe-Befehl, Tasttiefe,
// Tastvorschub, Tastplatten-Höhe, Rückzug, Modus (TLO/WCS) und Start.

interface Props {
  settings: ProbeSettings;
  onChange: (s: ProbeSettings) => void;
  status: GrblStatus;
  busy: boolean;
  onStart: (lines: string[]) => void;
}

const fmt = (v: number | undefined): string => (typeof v === 'number' ? v.toFixed(3) : '—');

export default function ProbeWindow({ settings: s, onChange, status, busy, onStart }: Props) {
  const [msg, setMsg] = useState<string | null>(null);
  const wpos: AxisPos = status.wpos ?? {};
  const running = status.status === 'run';
  const canStart = !busy && !running;

  const patch = (p: Partial<ProbeSettings>) => {
    setMsg(null);
    onChange({ ...s, ...p });
  };

  const start = () => {
    if (!canStart) return;
    const lines = buildProbeCommands(s, wpos);
    setMsg(`${lines.filter((l) => !l.startsWith(';')).length} Befehle ausgeführt.`);
    onStart(lines);
  };

  const posRow = (axis: 'x' | 'y' | 'z', label: string) => (
    <div className="probe-pos">
      <span className="probe-axis">{label}</span>
      <span className="probe-pos-val">{fmt(wpos[axis])}</span>
    </div>
  );

  return (
    <section className="panel probe-window">
      <div className="panel-head blue">
        <span>Antasten</span>
        <span className="panel-head-meta">Tastplatte positionieren, dann Start</span>
      </div>
      <div className="panel-body probe-body">
        <div className="probe-form">
          <label className="cam-field">
            <span>Achse</span>
            <select value={s.axis} onChange={(e) => patch({ axis: e.target.value as ProbeSettings['axis'], useTLO: e.target.value === 'Z' ? s.useTLO : false })}>
              <option value="X">X</option>
              <option value="Y">Y</option>
              <option value="Z">Z</option>
            </select>
          </label>
          <label className="cam-field">
            <span>Probe-Befehl</span>
            <select value={s.probeCommand} onChange={(e) => patch({ probeCommand: e.target.value as ProbeCommand })}>
              <option value="G38.2">G38.2 – Richtung Werkstück (mit Fehler)</option>
              <option value="G38.3">G38.3 – Richtung Werkstück</option>
              <option value="G38.4">G38.4 – Weg vom Werkstück (mit Fehler)</option>
              <option value="G38.5">G38.5 – Weg vom Werkstück</option>
            </select>
          </label>
          <label className="cam-field">
            <span>Tasttiefe (mm)</span>
            <input type="number" value={s.depth} onChange={(e) => patch({ depth: Number(e.target.value) })} />
          </label>
          <label className="cam-field">
            <span>Tastvorschub (mm/min)</span>
            <input type="number" value={s.feedrate} onChange={(e) => patch({ feedrate: Number(e.target.value) })} />
          </label>
          <label className="cam-field">
            <span>Tastplatten-Höhe (mm)</span>
            <input type="number" value={s.plateHeight} onChange={(e) => patch({ plateHeight: Number(e.target.value) })} />
          </label>
          <label className="cam-field">
            <span>Rückzug (mm)</span>
            <input type="number" value={s.retraction} onChange={(e) => patch({ retraction: Number(e.target.value) })} />
          </label>
          {s.axis === 'Z' && (
            <>
              <label className="cam-field">
                <span>Modus</span>
                <select value={s.useTLO ? 'tlo' : 'wcs'} onChange={(e) => patch({ useTLO: e.target.value === 'tlo' })}>
                  <option value="tlo">Werkzeug-Länge setzen (TLO)</option>
                  <option value="wcs">Koordinatensystem setzen (WCS)</option>
                </select>
              </label>
              {!s.useTLO && (
                <label className="cam-field">
                  <span>Koordinatensystem</span>
                  <select value={s.wcs} onChange={(e) => patch({ wcs: e.target.value as ProbeSettings['wcs'] })}>
                    <option value="G54">G54</option>
                    <option value="G55">G55</option>
                    <option value="G56">G56</option>
                    <option value="G57">G57</option>
                    <option value="G58">G58</option>
                    <option value="G59">G59</option>
                  </select>
                </label>
              )}
            </>
          )}
          {msg && <div className="cam-message">{msg}</div>}
        </div>

        <div className="probe-position">
          <div className="set-row" style={{ marginBottom: 10 }}>
            <span className="set-name">Position ({s.axis === 'Z' ? 'W' : 'W'})</span>
            <span className="set-sub">{status.status ?? '—'}</span>
          </div>
          {posRow('x', 'X')}
          {posRow('y', 'Y')}
          {posRow('z', 'Z')}
          <button
            type="button"
            className="btn probe-start"
            disabled={!canStart}
            onClick={start}
          >
            Antasten: Start
          </button>
          {busy && <div className="hint">Maschine beschäftigt – kein Start möglich.</div>}
        </div>
      </div>
    </section>
  );
}