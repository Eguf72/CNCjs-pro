import { useEffect, useState } from 'react';
import type { GrblStatus, AxisPos } from '../lib/types';
import type { CncjsClient } from '../lib/cncjs-client';
import { dispatchNumPadFocus } from '../lib/numpad';

const fmt = (v: unknown) => (typeof v === 'number' ? v.toFixed(3) : '—');
const num = (v: unknown) => (typeof v === 'number' ? v : undefined);

interface Props {
  status: GrblStatus | null;
  // Für das Überschreiben der Achsen-Position per Klick (G10 L20 P0).
  client?: CncjsClient | null;
}

export default function DroPanel({ status, client }: Props) {
  const [useWPos, setUseWPos] = useState(true);
  const pos = (useWPos ? status?.wpos : status?.pos) as Record<string, unknown> | undefined;
  // Zielposition der aktuellen Bewegung (gleiche Referenz wie die gewählte Position).
  const target = status?.target as AxisPos | undefined;
  // Aktuell editierte Achse (Klick auf den Wert): key + Eingabetext.
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);

  // Restweg pro Achse = Zielposition − aktuelle Position.
  const rest = (key: string, v?: number): number | undefined => {
    const t = target ? num((target as Record<string, unknown>)[key]) : undefined;
    return t != null && v != null ? t - v : undefined;
  };

  type Row = { label: string; key: string; value?: number; angle: boolean; optional: boolean };

  // X/Y/Z sind die Basis-Achsen (große Haupt-Zeilen).
  const mainRows: Row[] = [
    { label: 'X', key: 'x', value: num(pos?.x), angle: false, optional: false },
    { label: 'Y', key: 'y', value: num(pos?.y), angle: false, optional: false },
    { label: 'Z', key: 'z', value: num(pos?.z), angle: false, optional: false },
  ];
  // A/B und C sind rotatorische Achsen: eine gemeinsame Zeile, kleiner und
  // grau gehalten, solange keine Daten (also keine angeschlossene Achse)
  // vorliegen. A/B zeigt A, falls vorhanden, sonst B.
  const rotRows: Row[] = [
    { label: 'A/B', key: 'a', value: num(pos?.a) ?? num(pos?.b), angle: true, optional: true },
    { label: 'C', key: 'c', value: num(pos?.c), angle: true, optional: true },
  ];

  // Position überschreiben: setzt im WKS-Modus den Offset des aktiven
  // Koordinatensystems so, dass die Achse den eingegebenen Wert anzeigt
  // (G10 L20 P0 – wie im Grundprogramm). Im MKS-Modus nicht möglich.
  const startEdit = (r: Row) => {
    if (!useWPos || r.optional || !client) return;
    setEditing({ key: r.key, value: fmt(r.value) });
  };

  const commitEdit = () => {
    if (!editing || !client) { setEditing(null); return; }
    const v = Number(String(editing.value).replace(',', '.'));
    if (!Number.isFinite(v)) { setEditing(null); return; }
    client.sendMdi(`G92 ${editing.key.toUpperCase()}${v.toFixed(3)}`);
    setEditing(null);
  };

  // Nummernpad „Übernehmen": Feld an das DRO zurückmelden -> automatisch
  // überschreiben (Kommando senden), ohne dass der Nutzer den Wert erneut
  // bestätigen muss.
  useEffect(() => {
    const el = document.querySelector<HTMLInputElement>('.dro-edit-input');
    if (!el || !el.dataset.numpadCommit) return;
    const onNumpadOk = () => commitEdit();
    el.addEventListener('numpad-ok', onNumpadOk);
    return () => el.removeEventListener('numpad-ok', onNumpadOk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.key, editing?.value, client]);

  const cell = (r: Row) => {
    const off = r.optional && r.value === undefined;
    const restV = off ? undefined : rest(r.key, r.value);
    const editable = useWPos && !r.optional && !!client;
    const isEditing = editing?.key === r.key;
    return (
      <div className={off ? 'dro-cell off' : 'dro-cell'} key={r.label}>
        <span className="dro-axis">{r.label}</span>
        <div className="dro-val-wrap">
          {isEditing ? (
            <div className="dro-edit">
              <input
                autoFocus
                type="text"
                inputMode="decimal"
                data-numpad-commit="1"
                step="0.001"
                className="dro-edit-input"
                ref={(el) => {
                  if (el && !el.dataset.numpadD) {
                    el.dataset.numpadD = '1';
                    dispatchNumPadFocus(el);
                  }
                }}
                value={editing.value}
                onChange={(e) => setEditing({ key: r.key, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  else if (e.key === 'Escape') setEditing(null);
                }}
              />
              <button type="button" className="dro-edit-ok" title="Übernehmen" onClick={commitEdit}>✓</button>
              <button type="button" className="dro-edit-cancel" title="Abbrechen" onClick={() => setEditing(null)}>✕</button>
            </div>
          ) : (
            <span
              className={`dro-val${editable ? ' dro-val-edit' : ''}`}
              title={editable ? 'Klicken, um die Position zu überschreiben' : undefined}
              onClick={editable ? () => startEdit(r) : undefined}
            >
              {fmt(r.value)}{r.angle ? '°' : ''}
            </span>
          )}
          <span className="dro-rest">
            {restV != null && !isEditing ? `Rest ${restV.toFixed(3)}${r.angle ? '°' : ''}` : ''}
          </span>
          {!isEditing && useWPos && editable && <span className="dro-hint">Klick = überschreiben</span>}
        </div>
      </div>
    );
  };

  return (
    <section className="panel dro">
      <div className="panel-head blue">
        <span>Position [mm]</span>
        <span className="seg">
          <button type="button" className={useWPos ? 'seg-btn active' : 'seg-btn'} onClick={() => { setUseWPos(true); setEditing(null); }}>WKS</button>
          <button type="button" className={!useWPos ? 'seg-btn active' : 'seg-btn'} onClick={() => { setUseWPos(false); setEditing(null); }}>MKS</button>
        </span>
      </div>
      <div className="dro-body">
        <div className="dro-main">
          {mainRows.map(cell)}
        </div>
        <div className="dro-rot">
          {rotRows.map(cell)}
        </div>
      </div>
    </section>
  );
}