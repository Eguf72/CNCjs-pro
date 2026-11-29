import type { GcodeProgress } from '../lib/types';

interface Props {
  name: string;
  progress: GcodeProgress | null;
  currentLine: number | null;
  workpieceCount: number;
  workpieceTarget: number;
}

function fmtRemaining(sec: unknown): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '—';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}h`;
}

export default function ProgramInfo({ name, progress, currentLine, workpieceCount, workpieceTarget }: Props) {
  const percent = typeof progress?.percent === 'number' ? Math.max(0, Math.min(100, progress.percent)) : null;
  const total = typeof progress?.total === 'number' ? progress.total : null;

  return (
    <section className="panel program-info">
      <div className="pi-row">
        <span className="pi-item">
          <label>Programm</label>
          <b>{name || '—'}</b>
        </span>
        <span className="pi-item">
          <label>Zeile</label>
          <b>{currentLine != null ? `${currentLine}${total != null ? `/${total}` : ''}` : '—'}</b>
        </span>
        <span className="pi-item">
          <label>Programmrest ca.</label>
          <b>{fmtRemaining(progress?.remaining)}</b>
        </span>
        <span className="pi-item pi-progress">
          <label>Fortschritt</label>
          <b>{percent != null ? `${percent.toFixed(0)} %` : '—'}</b>
        </span>
        <span className="pi-spacer" />
        <span className="pi-item">
          <label>Werkstücke Soll</label>
          <b>{workpieceTarget}</b>
        </span>
        <span className="pi-item">
          <label>Werkstücke Ist</label>
          <b>{workpieceCount}</b>
        </span>
      </div>

      <div className="progress">
        <div className="progress-bar" style={{ width: percent != null ? `${percent}%` : '0%' }} />
      </div>
    </section>
  );
}
