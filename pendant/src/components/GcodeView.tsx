import { useEffect, useMemo, useRef } from 'react';
import { PROGRESS_LINE_BASE } from '../store/useGrbl';

// Ermittelt, welche Zeilen Kommentare sind (für die graue Darstellung).
// Erkennt ";"-Kommentarzeilen und "( ... )" Block-Kommentare – auch wenn
// ein Block über mehrere Zeilen reicht.
function commentFlags(lines: string[]): boolean[] {
  const flags: boolean[] = new Array(lines.length);
  let inBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let isComment = inBlock;
    if (inBlock) {
      // Block-Kommentar läuft: endet erst am ersten ")" dieser Zeile.
      if (line.indexOf(')') !== -1) inBlock = false;
      isComment = true;
    } else {
      const t = line.trimStart();
      if (t.startsWith(';')) {
        isComment = true;
      } else if (t.startsWith('(')) {
        // Anzahl der Klammerzeichen entscheidet, ob der Block offen bleibt.
        let depth = 0;
        for (const ch of t) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        inBlock = depth > 0;
        isComment = true;
      }
    }
    flags[i] = isComment;
  }
  return flags;
}

interface Props {
  name: string;
  lines: string[];
  currentLine: number | null;
  // Im Einzelsatz-Modus: 1-basierte Zeilennummer des nächsten zu sendenden
  // Blocks (für die gelb markierte "nächstes Block"-Zeile). null = aus.
  nextBlock?: number | null;
}

export default function GcodeView({ name, lines, currentLine, nextBlock = null }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const flags = useMemo(() => commentFlags(lines), [lines]);

  useEffect(() => {
    if (currentLine == null) return;
    const el = boxRef.current;
    if (!el) return;
    const row = el.querySelector<HTMLElement>(`[data-line="${currentLine}"]`);
    if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [currentLine]);

  return (
    <section className="panel gcode">
      <div className="panel-head blue">
        <span>Programm</span>
        <span className="panel-head-meta">{name || 'Kein Programm geladen'}</span>
      </div>
      <div className="gcode-body" ref={boxRef}>
        {lines.length === 0 ? (
          <div className="gcode-empty">Kein Programm geladen – über die Softkey „Datei“ laden.</div>
        ) : (
          lines.map((text, i) => {
            const lineNo = i + 1;
            const active = currentLine != null && lineNo + (PROGRESS_LINE_BASE - 1) === currentLine;
            const isNext = nextBlock != null && lineNo === nextBlock;
            const cls = [
              'gcode-line',
              active ? 'active' : '',
              isNext ? 'next' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div key={i} data-line={lineNo} className={cls}>
                <span className="gcode-no">{lineNo}</span>
                <span className={flags[i] ? 'gcode-text gcode-comment' : 'gcode-text'}>{text || ' '}</span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
