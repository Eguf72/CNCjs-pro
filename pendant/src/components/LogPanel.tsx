import { useEffect, useRef } from 'react';

interface Props {
  lines: string[];
  alarms: string[];
  onClearAlarms: () => void;
}

export default function LogPanel({ lines, alarms, onClearAlarms }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <div className="log">
      {alarms.length > 0 && (
        <div className="alarms">
          <div className="alarm-head">
            <span className="alarm-badge">{alarms.length} Alarm(e)</span>
            <button type="button" className="btn btn-small" onClick={onClearAlarms}>Alarme löschen</button>
          </div>
          {alarms.slice(-5).map((a, i) => (
            <div key={`${i}-${a}`} className="alarm-line">⚠ {a}</div>
          ))}
        </div>
      )}
      <div className="log-box" ref={boxRef}>
        {lines.length === 0 ? (
          <div className="log-empty">Keine Einträge.</div>
        ) : (
          lines.map((l, i) => <div key={i} className="log-line">{l}</div>)
        )}
      </div>
    </div>
  );
}
