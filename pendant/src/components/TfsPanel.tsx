import type { GrblStatus } from '../lib/types';
import { lookupTool, formatDiameter, type ToolDef } from '../lib/tools';

export default function TfsPanel({ status, tools }: { status: GrblStatus | null; tools: ToolDef[] }) {
  const tool = status?.modal?.t;
  const feed = status?.feed;
  const spindle = status?.spindle;
  const feedRate = status?.feedRate;
  const spindleRpm = status?.modal?.s;
  const fmt = (v: unknown, unit = '') => (typeof v === 'number' ? `${v.toFixed(0)}${unit}` : `—${unit}`);

  // Rechnerischer Ist-Wert = programmierter Wert × Override% / 100
  const actual = (base: number | undefined, pct: number | undefined): number | undefined =>
    base != null && pct != null ? Math.round((base * pct) / 100) : undefined;
  const feedActual = actual(feedRate, feed);
  const spindleActual = actual(spindleRpm, spindle);

  // Name und Durchmesser kommen aus der Werkzeugliste, nicht direkt vom Status.
  const toolDef = lookupTool(tools, tool);
  const toolName = toolDef?.name ?? '—';
  const toolDia = formatDiameter(toolDef?.diameter);

  return (
    <section className="panel tfs">
      <div className="panel-head blue"><span>T,F,S</span></div>
      <div className="tfs-body">
        <div className="tfs-row tfs-tool">
          <b className="tfs-tool-no">
            <span className="tfs-tool-no-label">T</span>{tool != null ? tool : '—'}
          </b>
          <em className="tfs-tool-name" title={toolName}>{toolName}</em>
          <span className="tfs-tool-dia">{toolDia}</span>
        </div>
        <div className="tfs-row tfs-val tfs-val-two">
          <span className="tfs-val-label">F</span>
          <b className="tfs-val-main">{fmt(feedRate, '')}</b>
          <span className="tfs-val-sub">{fmt(feed, ' %')}{feedActual != null ? ` → ${feedActual}` : ''}</span>
        </div>
        <div className="tfs-row tfs-val tfs-val-two">
          <span className="tfs-val-label">S1</span>
          <b className="tfs-val-main">{fmt(spindleRpm, '')}</b>
          <span className="tfs-val-sub">{fmt(spindle, ' %')}{spindleActual != null ? ` → ${spindleActual}` : ''}</span>
        </div>
        <div className="tfs-row"><span>Master</span><b>{status?.status ? String(status.status).toUpperCase() : '—'}</b></div>
      </div>
    </section>
  );
}
