import { useState } from 'react';
import type { CncjsClient } from '../lib/cncjs-client';
import { formatDiameter, type ToolDef } from '../lib/tools';

export default function ToolPanel({ client, tools }: { client: CncjsClient; tools: ToolDef[] }) {
  const [tool, setTool] = useState(tools[0]?.no ?? 1);
  // Nur besetzte Plätze (mit T-Nummer) werden als Auswahl-Button gezeigt;
  // leere Wechsler-Plätze (T-Nummer wird individuell eingegeben) erscheinen
  // nicht hier, sondern in der Vollbild-Werkzeugliste.
  const assigned = tools.filter((t): t is ToolDef & { no: number } => t.no != null);

  return (
    <div className="tool">
      <div className="tool-grid">
        {assigned.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.no === tool ? 'btn btn-tool active' : 'btn btn-tool'}
            onClick={() => setTool(t.no)}
          >
            <span className="tool-no">T{t.no}</span>
            <span className="tool-name">{t.name}</span>
            <span className="tool-dia">{formatDiameter(t.diameter)}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-go" onClick={() => client.toolChange(tool)}>
        M6 T{tool} ausführen
      </button>
    </div>
  );
}
