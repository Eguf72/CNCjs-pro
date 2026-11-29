import { useEffect, useRef } from 'react';
import { TOOL_TYPES, TOOL_TYPE_LABEL, type ToolType } from '../lib/tools';
import ToolIcon from './ToolIcon';
import Overlay from './Overlay';

// Auswahlfenster für den Werkzeug-Typ (Piktogramm). Es zeigt alle 12 Typen
// mit Symbol und Bezeichnung. Die hervorgehobene Zeile = aktuell gewählter
// Typ; Bestätigen (Enter / grüner Softkey) setzt ihn, Abbrechen (Escape /
// roter Softkey) wirft die Auswahl weg. Die Pfeiltasten ↑/↓ (und ←/→)
// blättern durch die Liste; das geht in App.tsx über den Typen-Index.
interface Props {
  // Index (0 … 11) des hervorgehobenen Typs innerhalb von TOOL_TYPES.
  index: number;
  // Werkzeug-ID der bearbeiteten Zeile – nur für die Überschrift.
  toolId: string;
  onIndex: (i: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ToolTypePicker({ toolId, index, onIndex, onConfirm, onCancel }: Props) {
  const itemsRef = useRef<(HTMLButtonElement | null)[]>([]);

  // Den gewählten Typ immer sichtbar halten (Auto-Scroll).
  useEffect(() => {
    itemsRef.current[index]?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  return (
    <Overlay title={`Werkzeugtyp · ${toolId}`} tone="amber" onClose={onCancel}>
      <div className="type-picker">
        <p className="type-picker-hint">
          Typ wählen – ↑/↓ (←/→) blättern, Enter/„Bestätigen" setzt, „Abbrechen" lässt.
        </p>
        <div className="type-picker-grid">
          {TOOL_TYPES.map((type: ToolType, i) => (
            <button
              key={type}
              type="button"
              ref={(el) => { itemsRef.current[i] = el; }}
              className={`type-picker-item${i === index ? ' active' : ''}`}
              onClick={() => onIndex(i)}
              onDoubleClick={onConfirm}
            >
              <span className="type-picker-icon">
                <ToolIcon type={type} size={34} />
              </span>
              <span className="type-picker-label">{TOOL_TYPE_LABEL[type]}</span>
            </button>
          ))}
        </div>
      </div>
    </Overlay>
  );
}
