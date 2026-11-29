import type { CncjsClient } from '../lib/cncjs-client';
import type { GrblStatus } from '../lib/types';

interface Props {
  client: CncjsClient;
  status: GrblStatus | null;
}

function OverrideSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="ov">
      <div className="ov-head">
        <label>{label}</label>
        <b>{value.toFixed(0)} %</b>
      </div>
      <div className="ov-btns">
        <button type="button" className="btn" onClick={() => onChange(Math.max(0, value - 10))}>−10</button>
        <button type="button" className="btn" onClick={() => onChange(Math.max(0, value - 1))}>−1</button>
        <input
          type="range"
          min={0}
          max={200}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
        />
        <button type="button" className="btn" onClick={() => onChange(Math.min(200, value + 1))}>+1</button>
        <button type="button" className="btn" onClick={() => onChange(Math.min(200, value + 10))}>+10</button>
      </div>
    </div>
  );
}

export default function OverridePanel({ client, status }: Props) {
  const feed = typeof status?.feed === 'number' ? status.feed : 100;
  const spindle = typeof status?.spindle === 'number' ? status.spindle : 100;

  return (
    <div className="override">
      <OverrideSlider label="Vorschub" value={feed} onChange={(v) => client.setFeedOverride(v)} />
      <OverrideSlider label="Spindel" value={spindle} onChange={(v) => client.setSpindleOverride(v)} />
    </div>
  );
}
