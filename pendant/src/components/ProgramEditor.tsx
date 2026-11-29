import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CYCLE_LABEL_UI,
  CYCLE_TYPES,
  createOp,
  defaultStock,
  generateProgram,
  PARAM_BASE,
  type CamOp,
  type CamStock,
  type CycleType,
} from '../lib/cam';
import type { ToolDef } from '../lib/tools';
import CamPreview from './CamPreview';
import CycleHelp from './CycleHelp';
import StockHelp from './StockHelp';
import Sim2D, { type Sim2DHandle } from './Sim2D';

interface Props {
  tools: ToolDef[];
  onLoadGCode: (name: string, text: string) => void;
  // Meldet, ob gerade ein Parameter-Entwurf offen ist (neue Operation, noch
  // nicht übernommen), damit die Softkey-Spalte rechts „Abbruch"/„Übernehmen"
  // schalten kann.
  onDraftOpen?: (open: boolean) => void;
  // Meldet, ob eine übernommene Operation bearbeitet wird (ohne Entwurf),
  // damit rechts „Abbruch" erscheint und das Parameterfenster die volle
  // Fläche nutzt.
  onEditOpen?: (open: boolean) => void;
}

// Imperativer Handle, den die Elternkomponente (App) über eine Ref nutzt, um
// aus der rechten Softkey-Spalte eine neue Operation eines Zyklustyps als
// Parameter-Entwurf zu öffnen und diesen zu übernehmen bzw. zu verwerfen.
export interface ProgramEditorHandle {
  // Öffnet den Parameter-Entwurf des Zyklustyps (noch nicht übernommen).
  addCycle: (type: CycleType, machining?: 'rough' | 'finish') => void;
  // Übernimmt den offenen Entwurf (fügt ihn zu den Operationen hinzu).
  acceptDraft: () => void;
  // Verwirft den offenen Entwurf (Parameter-Fenster ohne Hinzufügen schließen).
  cancelDraft: () => void;
  // Simulationssteuerung
  simPlay: () => void;
  simPause: () => void;
  simReset: () => void;
  simStep: () => void;
  simShow: () => void;
  loadProgram: () => void;
  deleteSelected: () => void;
  saveJson: () => void;
  openJson: () => void;
  exportNc: () => void;
}

function Num({
  label, value, onChange, step = 0.1, min,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
}) {
  const [raw, setRaw] = useState(String(value ?? 0));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setRaw(String(value ?? 0));
  }, [value, focused]);

  return (
    <label className="cam-field">
      <span>{label}</span>
      <input
        type="number"
        value={raw}
        step={step}
        min={min}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          const v = e.target.value;
          setRaw(v);
          if (v === '' || v === '-' || v === '.' || v === '-.') return;
          const n = Number(v);
          if (Number.isFinite(n)) onChange(n);
        }}
        onBlur={() => {
          setFocused(false);
          const n = Number(raw);
          if (raw === '' || !Number.isFinite(n)) setRaw(String(value ?? 0));
          else setRaw(String(n));
        }}
      />
    </label>
  );
}

function Sel({
  label, value, options, onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="cam-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Operationen + Rohteil werden im Browser gespeichert (localStorage).
const STORAGE_KEY = 'cncjs-pro.cam.ops.v1';

interface StoredCam {
  ops: CamOp[];
  stock: CamStock;
}

function normalizeOps(raw: unknown): CamOp[] {
  if (!Array.isArray(raw)) return [];
  return (raw as CamOp[])
    .filter((o) => o && typeof o === 'object' && CYCLE_TYPES.includes((o as CamOp).type))
    .map((o) => ({ ...createOp(o.type, (o as CamOp).toolDiam ?? 6), ...o }));
}

function normalizeStock(raw: unknown): CamStock {
  const d = defaultStock();
  if (!raw || typeof raw !== 'object') return d;
  const s = raw as any;
  // Neues Format: min/max
  if (
    typeof s.xMin === 'number' && typeof s.xMax === 'number'
    && typeof s.yMin === 'number' && typeof s.yMax === 'number'
    && typeof s.zMin === 'number' && typeof s.zMax === 'number'
  ) {
    return {
      shape: s.shape === 'circle' ? 'circle' : 'rect',
      xMin: s.xMin, xMax: s.xMax,
      yMin: s.yMin, yMax: s.yMax,
      zMin: s.zMin, zMax: s.zMax,
    };
  }
  // Altes Format: Mitte/Größe
  if (typeof s.width === 'number' || typeof s.x === 'number') {
    const x = Number(s.x ?? 0);
    const y = Number(s.y ?? 0);
    const w = Number(s.width ?? 100);
    const h = Number(s.height ?? 80);
    const zTop = Number(s.z ?? 0);
    const t = Number(s.thickness ?? 20);
    return {
      shape: s.shape === 'circle' ? 'circle' : 'rect',
      xMin: x - w / 2, xMax: x + w / 2,
      yMin: y - h / 2, yMax: y + h / 2,
      zMin: zTop - t, zMax: zTop,
    };
  }
  return d;
}

function loadStored(): StoredCam | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return { ops: normalizeOps(parsed), stock: defaultStock() };
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as { ops?: unknown; stock?: unknown };
      return { ops: normalizeOps(obj.ops), stock: normalizeStock(obj.stock) };
    }
    return null;
  } catch {
    return null;
  }
}

const ProgramEditor = forwardRef<ProgramEditorHandle, Props>(function ProgramEditor(
  { tools, onLoadGCode, onDraftOpen, onEditOpen },
  ref,
) {
  const stored = useMemo(() => loadStored(), []);
  const [ops, setOps] = useState<CamOp[]>(() => stored?.ops ?? []);
  const [stock, setStock] = useState<CamStock>(() => stored?.stock ?? defaultStock());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Parameter-Entwurf: eine neue Operation, die noch NICHT übernommen ist.
  // Solange ein Entwurf offen ist, zeigt das Parameter-Fenster dessen Werte;
  // erst „Übernehmen" fügt ihn zu den Operationen hinzu, „Abbruch" wirft ihn weg.
  const [draft, setDraft] = useState<CamOp | null>(null);
  // Parametereingabe aktiv? Steuert, ob für Kreistasche das Hilfe-Fenster
  // (statt Vorschau) angezeigt wird. Nach Übernehmen/Abbruch/Auswahl -> false.
  const [message, setMessage] = useState<string | null>(null);
  const [simView, setSimView] = useState<'preview' | 'sim2d'>('preview');
  const importRef = useRef<HTMLInputElement>(null);
  const sim2DRef = useRef<Sim2DHandle>(null);

  // Auto-Speichern bei jeder Änderung.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, stock, ops }));
    } catch {
      // Speicher voll/nicht verfügbar -> ignorieren.
    }
  }, [ops, stock]);

  // Beim Wechsel in die CAM-Ansicht (Neumount durch App) wird die Auswahl
  // zurückgesetzt: Es erscheint die Übersicht, kein offenes Parameterfenster.
  useEffect(() => {
    setDraft(null);
    setSelectedId(null);
  }, []);

  // Parameter-Entwurf (neue Operation, noch nicht übernommen) nach oben
  // melden, damit die Softkey-Spalte rechts „Abbruch"/„Übernehmen" schaltet.
  useEffect(() => {
    onDraftOpen?.(draft != null);
  }, [draft, onDraftOpen]);

  // Rendern-Logik: sobald ein Zyklus oder Rohteil „aufgerufen" ist, nutzt das
  // Parameterfenster die volle Fläche (Vorschau/Programm ausgeblendet). Ohne
  // Aufruf wird das Parameterfenster komplett ausgeblendet.
  const result = useMemo(() => generateProgram(ops, 'CAM', stock), [ops, stock]);
  const stockSelected = selectedId === 'stock';
  const selected = stockSelected ? null : (ops.find((o) => o.id === selectedId) ?? null);
  const toolNos = tools.filter((t) => t.no != null);
  const fullParams = draft != null || selected != null || stockSelected;

  // Bearbeiten einer übernommenen Operation bzw. Rohteil melden (ohne
  // Entwurf): – Parameterfenster nutzt die volle Fläche – rechts erscheint
  // „Abbruch" (beendet die Bearbeitung).
  useEffect(() => {
    onEditOpen?.(draft == null && (selected != null || stockSelected));
  }, [draft, selected, stockSelected, onEditOpen]);

  const patch = (id: string, p: Partial<CamOp>) =>
    setOps((list) => list.map((o) => (o.id === id ? { ...o, ...p } : o)));

  // Das Parameter-Fenster zeigt den Entwurf, wenn einer offen ist, sonst die
  // ausgewählte (übernommene) Operation. Änderungen laufen auf das aktive Ziel
  // (Entwurf = lokal halten, sonst in den Operationen schreiben).
  const active = draft ?? selected;
  // Parameter-Gruppe der aktiven Operation: neue Zyklustypen (Insel/Planfräsen/
  // Bohren/…) nutzen die Parameter-Felder der naechstliegenden Grundform
  // (siehe PARAM_BASE), damit auch sie sinnvoll bearbeitbar sind.
  const grp = active ? PARAM_BASE[active.type] : null;
  const patchActive = (p: Partial<CamOp>) => {
    if (draft) {
      setDraft({ ...draft, ...p });
    } else if (selected) {
      patch(selected.id, p);
    }
  };

  // Neue Operation als Parameter-Entwurf anlegen – noch NICHT übernommen.
  // Erst „Übernehmen" (rechts) fügt ihn zu den Operationen hinzu; „Abbruch"
  // wirft ihn weg. startDraft nutzt funktionales setState -> kein Stale-Closure.
  const startDraft = (type: CycleType, machining: 'rough' | 'finish' = 'rough') => {
    const tool = toolNos.find((t) => t.no === 1) ?? toolNos[0];
    const op = createOp(type, tool?.diameter ?? 6);
    if (tool?.no != null) op.toolNo = tool.no;
    if (machining === 'finish') op.machining = 'finish';
    setDraft(op);
    setMessage(null);
  };

  // Offenen Entwurf übernehmen: zu den Operationen hinzufügen und auswählen.
  const acceptDraft = () => {
    if (!draft) return;
    setOps((list) => [...list, draft]);
    setSelectedId(draft.id);
    setDraft(null);
    setMessage(`Operation übernommen (${CYCLE_LABEL_UI[draft.type]}).`);
  };

  // Offenen Entwurf verwerfen: Parameter-Fenster ohne Hinzufügen schließen.
  // Bei bearbeiteter Operation: Bearbeitung beenden (zurück zum Rohteil).
  // Bei offenem Rohteil: Rohteil-Auswahl aufheben (Klick auf Abbruch).
  const cancelDraft = () => {
    if (draft) {
      setDraft(null);
      setMessage('Operation verworfen.');
    } else if (selected) {
      setSelectedId('stock');
      setMessage('Bearbeitung beendet.');
    } else if (stockSelected) {
      setSelectedId(null);
      setMessage('Bearbeitung beendet.');
    }
  };

  const deleteOp = (id: string) => {
    setOps((list) => list.filter((o) => o.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const applyTool = (no: number) => {
    if (!active) return;
    const tool = tools.find((t) => t.no === no);
    patchActive({ toolNo: no, toolDiam: tool?.diameter ?? active.toolDiam });
  };

  const loadToProgram = () => {
    onLoadGCode('cam.nc', result.gcode);
    setMessage(`${result.lineCount} Zeilen G-Code in das Programm geladen.`);
  };

  // Operationsstruktur als JSON sichern (Datei) ...
  const exportJson = () => {
    downloadBlob(new Blob([JSON.stringify({ version: 2, stock, ops }, null, 2)], { type: 'application/json' }), 'cam-programm.json');
    setMessage('Programm gespeichert (cam-programm.json).');
  };
  // ... und aus Datei wiederherstellen.
  const importJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      let rawOps: unknown = parsed;
      let nextStock = defaultStock();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as { ops?: unknown; stock?: unknown };
        rawOps = obj.ops;
        nextStock = normalizeStock(obj.stock);
      }
      if (!Array.isArray(rawOps)) throw new Error('bad');
      const valid = (rawOps as CamOp[])
        .filter((o) => o && typeof o === 'object' && CYCLE_TYPES.includes(o.type))
        .map((o) => ({ ...createOp(o.type, o.toolDiam ?? 6), ...o }));
      setOps(valid);
      setStock(nextStock);
      setSelectedId('stock');
      setMessage(`${valid.length} Operation(en) geladen.`);
    } catch {
      setMessage('Datei konnte nicht gelesen werden.');
    }
    e.target.value = '';
  };
  // G-Code als .nc-Datei exportieren.
  const exportNc = () => {
    downloadBlob(new Blob([result.gcode], { type: 'text/plain' }), 'cam.nc');
    setMessage('G-Code exportiert (cam.nc).');
  };

  // Imperativer Handle für die rechte Softkey-Spalte (App): Entwurf öffnen
  // (Zyklus-Button) bzw. den offenen Entwurf übernehmen/verwerfen. toolNos und
  // draft als Deps, damit die zurückgegebenen Funktionen die aktuellen Werte
  // sehen.
  useImperativeHandle(ref, () => {
    const ensure = (fn: (r: Sim2DHandle | null) => void) => {
      setSimView((v) => {
        const next = v === 'preview' ? 'sim2d' : v;
        setTimeout(() => fn(sim2DRef.current), 0);
        return next;
      });
    };
    return {
      addCycle: (type: CycleType, machining?: 'rough' | 'finish') => startDraft(type, machining),
      acceptDraft,
      cancelDraft,
      simPlay: () => ensure((r) => r?.play()),
      simPause: () => sim2DRef.current?.pause(),
      simReset: () => ensure((r) => r?.reset()),
      simStep: () => ensure((r) => r?.step()),
      simShow: () => setSimView((v) => v === 'preview' ? 'sim2d' : v),
      loadProgram: () => loadToProgram(),
      deleteSelected: () => { if (selected && !draft) deleteOp(selected.id); },
      saveJson: () => exportJson(),
      openJson: () => importRef.current?.click(),
      exportNc: () => exportNc(),
    };
  }, [toolNos, draft, selected, result.gcode, onLoadGCode, ops, stock, simView]);

  return (
    <div className="cam">
      <div className="panel cam-head">
        <div className="panel-head blue"><span>CAM · Programmeditor</span></div>
        <div className="cam-toolbar">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={importJson}
          />
        </div>
        {message && <div className="cam-message">{message}</div>}
      </div>

      <div className={`cam-main${fullParams ? ' cam-main-solo' : ''}`}>
        {!fullParams && (
        <div className="cam-left">
          <div className="panel cam-preview-panel">
            <div className="panel-head blue">
              <span>
                {simView === 'sim2d' ? 'Simulation 2D' : 'Vorschau'}
              </span>
              <span className="panel-head-meta">
                {simView === 'sim2d'
                  ? 'Draufsicht / Vorderansicht / Seitenansicht'
                  : (stockSelected ? 'Klick setzt Rohteil-Mitte X/Y' : 'Klick setzt X/Y der ausgewählten Operation')}
              </span>
              <button
                type="button"
                className="btn btn-sim-toggle"
                onClick={() => setSimView((v) => (v === 'preview' ? 'sim2d' : 'preview'))}
              >
                {simView === 'preview' ? '2D Sim' : '2D'}
              </button>
            </div>
            <div className="cam-preview-box">
              {simView === 'sim2d' ? (
                <Sim2D
                  ref={sim2DRef}
                  segs={result.segs}
                  shapes={result.shapes}
                  toolDiam={active?.toolDiam ?? 6}
                  depth={active?.depth ?? Math.max(0.1, Math.abs(stock.zMax - stock.zMin))}
                  stock={stock}
                  stockShape={stock.shape}
                />
              ) : (
                <CamPreview
                  segs={result.segs}
                  shapes={result.shapes}
                  onPick={(x, y) => {
                    if (stockSelected && !draft) {
                      setStock((s) => {
                        const cx = (s.xMin + s.xMax) / 2;
                        const cy = (s.yMin + s.yMax) / 2;
                        const dx = x - cx;
                        const dy = y - cy;
                        return { ...s, xMin: s.xMin + dx, xMax: s.xMax + dx, yMin: s.yMin + dy, yMax: s.yMax + dy };
                      });
                      setMessage(`Rohteil-Position gesetzt: X ${x} / Y ${y}`);
                    } else if (active) {
                      patchActive({ x, y });
                      setMessage(`Position gesetzt: X ${x} / Y ${y}`);
                    }
                  }}
                />
              )}
            </div>
          </div>

          <div className="panel cam-ops">
            <div className="panel-head blue"><span>Programm</span></div>
            <div className="cam-ops-list">
              <button
                type="button"
                className={stockSelected ? 'cam-op selected' : 'cam-op'}
                onClick={() => { setDraft(null); setSelectedId('stock'); }}
              >
                <span className="cam-op-type">Rohteil</span>
                <span className="cam-op-sub">
                  {(() => {
                    const w = Math.abs(stock.xMax - stock.xMin);
                    const h = Math.abs(stock.yMax - stock.yMin);
                    const z = Math.abs(stock.zMax - stock.zMin);
                    return `${w}×${h}×${z} · X${stock.xMin}..${stock.xMax} Y${stock.yMin}..${stock.yMax}`;
                  })()}
                </span>
              </button>
              {ops.length === 0 && <div className="hint">Noch keine Operation – über rechte Softkeys hinzufügen.</div>}
              {ops.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={o.id === selectedId ? 'cam-op selected' : 'cam-op'}
                  onClick={() => {
                    setDraft(null);
                    setSelectedId(o.id);
                  }}
                >
                  <span className="cam-op-type">{CYCLE_LABEL_UI[o.type]}{o.machining === 'finish' ? ' (Schlichten)' : ''}</span>
                  <span className="cam-op-sub">
                    T{o.toolNo} · {o.x} / {o.y} · {o.depth} mm
                  </span>
                  <span className="cam-op-toggle" onClick={(e) => { e.stopPropagation(); patch(o.id, { enabled: !o.enabled }); }}>
                    {o.enabled ? 'an' : 'aus'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        )}

        {fullParams && (
        <div className="panel cam-params">
          <div className="panel-head blue">
            <span>Parameter</span>
            {draft && <span className="panel-head-meta">neu – nicht übernommen</span>}
            {active && <span className="panel-head-meta">{CYCLE_LABEL_UI[active.type]}{active.machining === 'finish' ? ' · Schlichten' : ''}</span>}
            {stockSelected && !draft && !active && <span className="panel-head-meta">Rohteil</span>}
          </div>
          {stockSelected && !active ? (
            <div className="cam-param-help">
              <div className="cam-cycle-help">
                <StockHelp stock={stock} />
              </div>
              <div className="cam-form">
                <Sel
                  label="Rohteil-Form"
                  value={stock.shape}
                  options={[
                    { value: 'rect', label: 'Eckig' },
                    { value: 'circle', label: 'Rund' },
                  ]}
                  onChange={(v) => setStock((s) => ({ ...s, shape: v as 'rect' | 'circle' }))}
                />
                <Num label="X-min (mm)" value={stock.xMin} step={1} onChange={(v) => setStock((s) => ({ ...s, xMin: v }))} />
                <Num label="X-max (mm)" value={stock.xMax} step={1} onChange={(v) => setStock((s) => ({ ...s, xMax: v }))} />
                <Num label="Y-min (mm)" value={stock.yMin} step={1} onChange={(v) => setStock((s) => ({ ...s, yMin: v }))} />
                <Num label="Y-max (mm)" value={stock.yMax} step={1} onChange={(v) => setStock((s) => ({ ...s, yMax: v }))} />
                <Num label="Z-min (mm)" value={stock.zMin} step={1} onChange={(v) => setStock((s) => ({ ...s, zMin: v }))} />
                <Num label="Z-max (mm)" value={stock.zMax} step={1} onChange={(v) => setStock((s) => ({ ...s, zMax: v }))} />
              </div>
            </div>
          ) : active ? (
            <div className="cam-param-help">
              <div className="cam-cycle-help">
                <CycleHelp
                  op={active}
                  stock={stock}
                  onPick={(x, y) => {
                    patchActive({ x, y });
                    setMessage(`Zentrum gesetzt: X ${x} / Y ${y}`);
                  }}
                />
              </div>
              <div className="cam-form">
              {draft && (
                <div className="cam-draft-note">
                  Neue Operation – mit „Übernehmen" rechts hinzufügen oder „Abbruch".
                </div>
              )}
              {/* Werkzeug-spezifische Werte */}
              <Sel
                label="Werkzeug"
                value={String(active.toolNo)}
                options={toolNos.map((t) => ({ value: String(t.no), label: `T${t.no} · ${t.name ?? ''}` }))}
                onChange={(v) => applyTool(Number(v))}
              />
              <Num label="Werkzeug-Ø (mm)" value={active.toolDiam} onChange={(v) => patchActive({ toolDiam: v })} />
              <Num label="Spindel (U/min)" value={active.spindle} step={100} onChange={(v) => patchActive({ spindle: v })} />
              <Num label="Vorschub (mm/min)" value={active.feed} step={50} onChange={(v) => patchActive({ feed: v })} />
              <Num label="Eintritts-Vorschub" value={active.plungeFeed} step={50} onChange={(v) => patchActive({ plungeFeed: v })} />

              <div className="cam-sep" />

              {/* Zyklus-/Geometrie-Parameter */}
              {!['drill', 'drillPattern', 'drillCircle'].includes(active.type) && (
                <>
                  <Sel
                    label="Bearbeitung"
                    value={active.machining ?? 'rough'}
                    options={[
                      { value: 'rough', label: 'Schruppen' },
                      { value: 'finish', label: 'Schlichten' },
                    ]}
                    onChange={(v) => patchActive({ machining: v as 'rough' | 'finish' })}
                  />
                  {(active.machining ?? 'rough') === 'rough' && (
                    <Num label="Seitl. Schlichtaufmaß (mm)" value={active.finishStock} step={0.1} min={0} onChange={(v) => patchActive({ finishStock: v })} />
                  )}
                </>
              )}
              <Num label="X (Mitte)" value={active.x} onChange={(v) => patchActive({ x: v })} />
              <Num label="Y (Mitte)" value={active.y} onChange={(v) => patchActive({ y: v })} />

              {(active.type === 'circleIsland' || active.type === 'rectIsland' || active.type === 'contourOutside') && (
                <>
                  <Sel
                    label="Rohteil-Form"
                    value={active.stockShape ?? 'rect'}
                    options={[
                      { value: 'rect', label: 'Eckig' },
                      { value: 'circle', label: 'Rund' },
                    ]}
                    onChange={(v) => patchActive({ stockShape: v as 'rect' | 'circle' })}
                  />
                  {(active.stockShape ?? 'rect') === 'circle' ? (
                    <Num label="Rohteil-Ø (mm)" value={active.stockDiam} step={1} min={1} onChange={(v) => patchActive({ stockDiam: v })} />
                  ) : (
                    <>
                      <Num label="Rohteil Breite (mm)" value={active.stockWidth} step={1} min={1} onChange={(v) => patchActive({ stockWidth: v })} />
                      <Num label="Rohteil Höhe (mm)" value={active.stockHeight} step={1} min={1} onChange={(v) => patchActive({ stockHeight: v })} />
                    </>
                  )}
                  <Num label="Rohteil Offset X (mm)" value={active.stockOffsetX} step={1} onChange={(v) => patchActive({ stockOffsetX: v })} />
                  <Num label="Rohteil Offset Y (mm)" value={active.stockOffsetY} step={1} onChange={(v) => patchActive({ stockOffsetY: v })} />
                </>
              )}

              {grp === 'circlePocket' && (
                <>
                  <Num label="Durchmesser" value={active.diameter} onChange={(v) => patchActive({ diameter: v })} />
                  <Sel
                    label="Eintauchen"
                    value={active.plungeMode ?? 'vertical'}
                    options={[
                      { value: 'vertical', label: 'Senkrecht (Mitte)' },
                      { value: 'helix', label: 'Helix' },
                    ]}
                    onChange={(v) => patchActive({ plungeMode: v as 'vertical' | 'helix' })}
                  />
                  {(active.plungeMode ?? 'vertical') === 'helix' && (
                    <>
                      <Num label="Rampenwinkel (°)" value={active.helixAngle} step={0.5} min={0.5} onChange={(v) => patchActive({ helixAngle: v })} />
                      <Num label="Helix-Durchmesser (mm)" value={active.helixDiam} step={0.5} min={1} onChange={(v) => patchActive({ helixDiam: v })} />
                    </>
                  )}
                </>
              )}

              {grp === 'rectPocket' && (
                <>
                  <Num label="Breite (X)" value={active.width} onChange={(v) => patchActive({ width: v })} />
                  <Num label="Höhe (Y)" value={active.height} onChange={(v) => patchActive({ height: v })} />
                  <Num label="Eckradius" value={active.cornerRadius} onChange={(v) => patchActive({ cornerRadius: v })} />
                </>
              )}

              {grp === 'drillPattern' && (
                <>
                  <Sel
                    label="Muster"
                    value={active.pattern ?? 'grid'}
                    options={[
                      { value: 'grid', label: 'Gitter' },
                      { value: 'bolt', label: 'Bohrkreis' },
                    ]}
                    onChange={(v) => patchActive({ pattern: v as 'grid' | 'bolt' })}
                  />
                  {(active.pattern ?? 'grid') === 'grid' ? (
                    <>
                      <Num label="Reihen" value={active.rows} step={1} onChange={(v) => patchActive({ rows: v })} />
                      <Num label="Spalten" value={active.cols} step={1} onChange={(v) => patchActive({ cols: v })} />
                      <Num label="Abstand X" value={active.spacingX} onChange={(v) => patchActive({ spacingX: v })} />
                      <Num label="Abstand Y" value={active.spacingY} onChange={(v) => patchActive({ spacingY: v })} />
                    </>
                  ) : (
                    <>
                      <Num label="Anzahl" value={active.count} step={1} onChange={(v) => patchActive({ count: v })} />
                      <Num label="Bohrkreis-Ø" value={active.boltDiam} onChange={(v) => patchActive({ boltDiam: v })} />
                      <Num label="Startwinkel" value={active.startAngle} onChange={(v) => patchActive({ startAngle: v })} />
                    </>
                  )}
                  <Num label="Verweilzeit (s)" value={active.dwell} step={0.1} onChange={(v) => patchActive({ dwell: v })} />
                  <Num label="Peck (mm, 0 = aus)" value={active.peck} onChange={(v) => patchActive({ peck: v })} />
                </>
              )}

              {active.type === 'threadMilling' && (
                <>
                  <Num label="Durchmesser" value={active.diameter} onChange={(v) => patchActive({ diameter: v })} />
                  <Num label="Gewindesteigung (mm)" value={active.pitch} step={0.1} onChange={(v) => patchActive({ pitch: v })} />
                </>
              )}

              {grp === 'contour' && (
                <>
                  <Sel
                    label="Kontur"
                    value={active.contourKind ?? 'rect'}
                    options={[
                      { value: 'rect', label: 'Rechteck' },
                      { value: 'circle', label: 'Kreis' },
                    ]}
                    onChange={(v) => patchActive({ contourKind: v as 'rect' | 'circle' })}
                  />
                  {active.contourKind === 'circle' ? (
                    <Num label="Durchmesser" value={active.contourDiam} onChange={(v) => patchActive({ contourDiam: v })} />
                  ) : (
                    <>
                      <Num label="Breite (X)" value={active.contourWidth} onChange={(v) => patchActive({ contourWidth: v })} />
                      <Num label="Höhe (Y)" value={active.contourHeight} onChange={(v) => patchActive({ contourHeight: v })} />
                    </>
                  )}
                  <Sel
                    label="Seite"
                    value={active.side ?? 'outside'}
                    options={[
                      { value: 'outside', label: 'Außen' },
                      { value: 'inside', label: 'Innen' },
                    ]}
                    onChange={(v) => patchActive({ side: v as 'inside' | 'outside' })}
                  />
                  <Num label="Reststock (mm)" value={active.stock} onChange={(v) => patchActive({ stock: v })} />
                </>
              )}

              <Num label="Tiefe (mm)" value={active.depth} onChange={(v) => patchActive({ depth: v })} />
              <Num label="Stelltiefe (mm)" value={active.stepdown} onChange={(v) => patchActive({ stepdown: v })} />
              {active.machining !== 'finish' && (
                <Num label="Überlappung (%)" value={active.stepoverPct} step={5} onChange={(v) => patchActive({ stepoverPct: v })} />
              )}
              <Num label="Sichere Z (mm)" value={active.safeZ} onChange={(v) => patchActive({ safeZ: v })} />
              <Num label="Start-Z (mm)" value={active.startZ} onChange={(v) => patchActive({ startZ: v })} />
              </div>
            </div>
          ) : (
            <div className="hint">Operation oder Rohteil auswählen.</div>
          )}
        </div>
        )}
      </div>

    </div>
  );
});

export default ProgramEditor;
