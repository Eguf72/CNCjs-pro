import { useEffect, useRef, type ReactNode } from 'react';
import {
  EDIT_COLS,
  TOOL_TYPE_LABEL,
  type ToolDef,
} from '../lib/tools';
import ToolIcon from './ToolIcon';

// Vollbild-Werkzeugtabelle (View 'tools'). Sie ersetzt den gesamten
// Hauptbereich inkl. der unteren Statuszeile (Topbar bleibt sichtbar).
//
// Spalten:  ID | T | (Piktogramm) | Name | L | Ø | R | Z | G
//   ID – unveränderliche Werkzeug-ID (Schlüssel, nicht editierbar)
//   T  – T-Nummer (= Wechsler-Platz)          [EDIT_COLS 0]
//   Piktogramm – Symbol nach Werkzeugtyp       [EDIT_COLS 1]
//   Name – Bezeichnung                         [EDIT_COLS 2]
//   L  – Länge in mm                          [EDIT_COLS 3]
//   Ø  – Durchmesser in mm                     [EDIT_COLS 4]
//   R  – Eckenradius in mm                    [EDIT_COLS 5]
//   Z  – Zähnezahl                            [EDIT_COLS 6]
//   G  – Gewindesteigung in mm                [EDIT_COLS 7]
//
// Bedienung:
//   Cursor (Klick in eine Zelle oder Softkeys/Pfeiltasten) zeigt auf ein
//   Feld {row, col}. Enter (bzw. Doppelklick) öffnet es: Zahlen/Name als
//   Textfeld, der Werkzeugtyp über ein Auswahlfenster (liegt in App.tsx).
//   Enter bestätigt, Escape bricht die Bearbeitung ab.

// Aktives Feld der Tabelle (Zelle = Zeile + editierbare Spalte).
export interface Cell { row: number; col: number; }

interface Props {
  tools: ToolDef[];
  // Aktives Feld (Cursor).
  cursor: Cell;
  // Klick in eine Zelle setzt den Cursor auf dieses Feld.
  onCursor: (c: Cell) => void;
  // Enter / Doppelklick öffnet das aktive Feld zum Bearbeiten.
  onActivate: (c: Cell) => void;
  // Aktuell offenes Textfeld (Zahl/Name). null = kein offenes Feld.
  editCell: Cell | null;
  // Eingabetext des offenen Felds.
  draft: string;
  onDraftChange: (s: string) => void;
}

// Zahlenwert mit Nachkommastellen, sonst „—".
const num = (v: number | undefined, digits: number): string =>
  typeof v === 'number' ? v.toFixed(digits) : '—';

export default function ToolListView({
  tools, cursor, onCursor, onActivate, editCell, draft, onDraftChange,
}: Props) {
  // Auto-Scroll: die hervorgehobene Zeile immer sichtbar halten.
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    rowRefs.current[cursor.row]?.scrollIntoView({ block: 'nearest' });
  }, [cursor.row]);

  // Offenes Textfeld automatisch fokussieren und den Inhalt markieren,
  // damit neu eingetippt werden kann.
  useEffect(() => {
    if (editCell) {
      const el = inputRef.current;
      el?.focus();
      el?.select();
    }
  }, [editCell]);

  // Leere Liste: nur einen Hinweis zeigen.
  if (tools.length === 0) {
    return (
      <section className="panel tool-list">
        <div className="panel-head blue"><span>Werkzeugliste</span></div>
        <div className="panel-body">
          <div className="gcode-empty">Keine Werkzeuge vorhanden.</div>
        </div>
      </section>
    );
  }

  // Inhalt einer editierbaren Zelle (Spalte `col`). Ist die Zelle das offene
  // Textfeld, wird ein <input> statt des Wertes gerendert. Der Typ (Piktogramm)
  // hat kein Textfeld – er wird über das Auswahlfenster gesetzt.
  // Klick setzt den Cursor auf die Zelle, Doppelklick öffnet zum Bearbeiten.
  const renderCell = (t: ToolDef, i: number, col: number): ReactNode => {
    const { field, kind } = EDIT_COLS[col];
    const isCursor = cursor.row === i && cursor.col === col;
    const isEditing = editCell != null && editCell.row === i && editCell.col === col;
    const cls = (base: string) =>
      `${base}${isCursor ? ' cell-cursor' : ''}${isEditing ? ' cell-editing' : ''}`;
    // Textfeld nur für Zahl/Text; der Typ-Spalte bekommt kein Feld.
    const input =
      isEditing && kind !== 'type' ? (
        <input
          ref={inputRef}
          className="cell-input"
          type="text"
          inputMode={kind === 'number' ? 'decimal' : 'text'}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        />
      ) : null;

    const handlers = {
      onClick: () => onCursor({ row: i, col }),
      onDoubleClick: () => onActivate({ row: i, col }),
    };

    switch (field) {
      case 'no':
        return <td className={cls('col-t')} {...handlers}>{input ?? (t.no != null ? `T${t.no}` : '—')}</td>;
      case 'type':
        return (
          <td className={cls('col-pic')} {...handlers}>
            <ToolIcon type={t.type} title={t.type ? TOOL_TYPE_LABEL[t.type] : undefined} />
          </td>
        );
      case 'name':
        return <td className={cls('col-name')} {...handlers}>{input ?? (t.name || '—')}</td>;
      case 'length':
        return <td className={cls('col-num col-l')} {...handlers}>{input ?? num(t.length, 3)}</td>;
      case 'diameter':
        return <td className={cls('col-num')} {...handlers}>{input ?? num(t.diameter, 2)}</td>;
      case 'pointAngle':
        return (
          <td className={cls('col-num')} {...handlers}>
            {input ?? (t.pointAngle != null ? `${num(t.pointAngle, 1)}°` : '—')}
          </td>
        );
      case 'cornerRadius':
        return <td className={cls('col-num')} {...handlers}>{input ?? num(t.cornerRadius, 2)}</td>;
      case 'flutes':
        return <td className={cls('col-num')} {...handlers}>{input ?? (t.flutes != null ? String(t.flutes) : '—')}</td>;
      case 'pitch':
        return <td className={cls('col-num')} {...handlers}>{input ?? num(t.pitch, 3)}</td>;
      default:
        return null;
    }
  };

  return (
    <section className="panel tool-list">
      <div className="panel-head blue">
        <span>Werkzeugliste</span>
        <span className="panel-head-meta">
          {(() => {
            const sel = tools[cursor.row];
            const base = `${tools.length} Werkzeuge`;
            return sel?.no != null ? `${base} · Auswahl: M6 T${sel.no}` : base;
          })()}
        </span>
      </div>

      <div className="panel-body">
        <table className="tool-table">
          <thead>
            <tr>
              <th className="col-id">ID</th>
              <th className="col-t">T</th>
              <th className="col-pic" aria-label="Piktogramm"></th>
              <th className="col-name">Name</th>
              <th className="col-num col-l">L</th>
              <th className="col-num">Ø</th>
              <th className="col-num" title="Spitzenwinkel (Bohrer-Familie)">W</th>
              <th className="col-num">R</th>
              <th className="col-num">Z</th>
              <th className="col-num">G</th>
            </tr>
          </thead>
          <tbody>
            {tools.map((t, i) => (
              <tr
                key={t.id}
                ref={(el) => { rowRefs.current[i] = el; }}
                className={`tool-row${i === cursor.row ? ' active' : ''}`}
              >
                {/* ID: klickbar, setzt den Cursor auf diese Zeile (Spalte 0). */}
                <td
                  className="col-id"
                  onClick={() => onCursor({ row: i, col: 0 })}
                >
                  {t.id}
                </td>
                {renderCell(t, i, 0)}
                {renderCell(t, i, 1)}
                {renderCell(t, i, 2)}
                {renderCell(t, i, 3)}
                {renderCell(t, i, 4)}
                {renderCell(t, i, 5)}
                {renderCell(t, i, 6)}
                {renderCell(t, i, 7)}
                {renderCell(t, i, 8)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
