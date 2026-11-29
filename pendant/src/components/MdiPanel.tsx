import { useEffect, useRef } from 'react';

// Einfache Texteingabe wie in einem Texteditor: jede Zeile ist ein
// G-Code-Befehl. Ohne Buttons – die untere Start-Taste führt die
// eingegebenen Zeilen an die Steuerung aus. Kommentar-Zeilen (mit "("
// oder ";" beginnend) werden dunkler dargestellt.
interface Props {
  text: string;
  busy: boolean;
  onChange: (text: string) => void;
}

export default function MdiPanel({ text, busy, onChange }: Props) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);

  // Die farbige Ebene (pre) und das Textfeld müssen exakt synchron
  // gescrollt werden, damit die Hervorhebung unter den Buchstaben bleibt.
  useEffect(() => {
    const ta = taRef.current;
    const pre = preRef.current;
    if (!ta || !pre) return;
    const sync = () => {
      pre.scrollTop = ta.scrollTop;
      pre.scrollLeft = ta.scrollLeft;
    };
    sync();
    ta.addEventListener('scroll', sync);
    return () => ta.removeEventListener('scroll', sync);
  }, []);

  // Zeilenfarbgebung: Kommentar-Zeilen dunkelgrau, sonst Normalfarbe.
  const lines = text.split('\n');

  return (
    <section className="panel gcode">
      <div className="panel-head blue">
        <span>MDI</span>
        <span className="panel-head-meta">Manuelle Eingabe</span>
      </div>
      <div className="mdi">
        <div className="mdi-editor-wrap">
          {/* Farbige, nicht-bearbeitbare Ebene (nur Anzeige) */}
          <pre ref={preRef} className="mdi-highlight" aria-hidden="true">
            {lines.map((line, i) => {
              const t = line.trimStart();
              const isComment = t.startsWith('(') || t.startsWith(';');
              return (
                <span key={i} className={isComment ? 'mdi-comment' : undefined}>
                  {line || ' '}
                  {i < lines.length - 1 ? '\n' : ''}
                </span>
              );
            })}
          </pre>
          {/* Transparentes, bearbeitbares Textfeld darüber */}
          <textarea
            ref={taRef}
            className="mdi-input"
            value={text}
            spellCheck={false}
            placeholder={'G-Code, je Zeile ein Befehl, z. B.\n; Kommentar in Grau\nM3 S10000\nG0 X10 Y5 F1000'}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        {busy && <div className="mdi-busy">Programm läuft – Start-Taste sperrt den Befehl.</div>}
      </div>
    </section>
  );
}
