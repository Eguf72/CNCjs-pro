import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { loadConfig, type CncjsConfig } from './lib/config';
import { useGrbl } from './store/useGrbl';
import { BOTTOM_SOFTKEYS, CAM_BOTTOM_SOFTKEYS, camRightSoftkeys, RIGHT_SOFTKEYS, SETTINGS_BOTTOM_SOFTKEYS, SETTINGS_PAGE_BOTTOM_SOFTKEYS, SETTINGS_RIGHT_SOFTKEYS, TOOL_BOTTOM_SOFTKEYS, TOOL_EDIT_BOTTOM_SOFTKEYS, TOOL_RIGHT_SOFTKEYS, type SoftkeyAction } from './lib/softkeys';
import { isRecordSection, type SettingsSection } from './components/SettingsView';
import { applyTheme, loadTheme } from './lib/prefs';
import { setHelperSecret } from './lib/helper';
import { DEFAULT_TOOLS, TOOL_TYPES, EDIT_COLS, applyCell, readCell, type ToolDef } from './lib/tools';
import { isControllerBusy } from './lib/types';
import Header from './components/Header';
import DroPanel from './components/DroPanel';
import TfsPanel from './components/TfsPanel';
import GcodeView from './components/GcodeView';
import ProgramInfo from './components/ProgramInfo';
import Softkey from './components/Softkey';
import Overlay from './components/Overlay';
import JogPanel from './components/JogPanel';
import MdiPanel from './components/MdiPanel';
import ToolListView, { type Cell } from './components/ToolListView';
import ToolTypePicker from './components/ToolTypePicker';
import OverridePanel from './components/OverridePanel';
import CounterPanel from './components/CounterPanel';
import ProgramEditor, { type ProgramEditorHandle } from './components/ProgramEditor';
import SettingsView, { type SettingsViewHandle } from './components/SettingsView';
import { CncApi } from './lib/cncjs-api';
import { type CycleType } from './lib/cam';
import ProbeWindow from './components/ProbeWindow';
import { loadProbeSettings, storeProbeSettings, type ProbeSettings } from './lib/probe';
import NumPad from './components/NumPad';

type PanelId = 'jog' | 'log' | 'counter' | 'functions' | 'more' | null;

// Ansichten: 'main' = Standard-Bedienbild, 'tools' = Vollbild-Werkzeugliste.
type View = 'main' | 'tools' | 'editor' | 'settings';

// Standard-Inhalt des MDI-Fensters: ein paar Basis-Befehle, jeweils mit
// einer Kommentar-Zeile (GRBL-Syntax "(...)") darüber. Der Nutzer kann
// hier alles frei bearbeiten oder ergänzen.
const DEFAULT_MDI =
  '( Werkzeugwechsel – Werkzeug 1 einsetzen )\n' +
  'M6 T1\n' +
  '\n' +
  '( Spindel einschalten – 10000 U/min )\n' +
  'M3 S10000\n' +
  '\n' +
  '( Vorschub – lineares Vorschub 1000 mm/min )\n' +
  'G94 F1000\n';

// Laufmodus: 'continuous' = ganzes Programm auf einmal, 'single' = blockweise
// (jeder Start-Druck führt nur den nächsten Block aus – "Einzelsatz").
type RunMode = 'continuous' | 'single';

// Gibt den 0-basierten Index der nächsten Zeile zurück, die tatsächlich
// ausgeführt wird (leere Zeilen und reine Kommentare "(" / ";" werden
// übersprungen). -1, wenn ab der Startposition nichts mehr zu senden ist.
function nextExecLine(lines: string[], from: number): number {
  for (let i = from; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t && !t.startsWith('(') && !t.startsWith(';')) return i;
  }
  return -1;
}

// Anzahl der VOLLSTÄNDIG sichtbaren Datenzeilen im Scroll-Bereich der
// Werkzeugtabelle – für PageUp/PageDown (wie in Excel / Dateimanager). Die
// sticky-angeheftete Kopfzeile (thead) wird vom sichtbaren Bereich abgezogen.
// Fällt auf 1 zurück, wenn nicht messbar (z. B. Liste nicht offen).
function toolPageStep(): number {
  const body = document.querySelector<HTMLElement>('.tool-list .panel-body');
  const row = document.querySelector<HTMLElement>('.tool-list tbody tr.tool-row');
  if (!body || !row) return 1;
  const thead = document.querySelector<HTMLElement>('.tool-list thead');
  const visible = body.clientHeight - (thead?.offsetHeight ?? 0);
  return Math.max(1, Math.floor(visible / row.offsetHeight));
}

function Kiosk({ config }: { config: CncjsConfig }) {
  const grbl = useGrbl(config);
  const { client, status, progress, currentLine, gcodeName, gcodeLines, consoleLines, alarms, workpieceCount, workpieceTarget } = grbl;
  const [panel, setPanel] = useState<PanelId>('jog');
  const fileRef = useRef<HTMLInputElement>(null);
  // Imperativer Griff zum CAM-Programmeditor: aus der rechten Softkey-Spalte
  // eine neue Operation eines Zyklustyps anlegen (Softkey „camAddCycle").
  const camRef = useRef<ProgramEditorHandle>(null);
  // Ist im CAM-Editor ein Parameter-Entwurf offen (neue Operation, noch nicht
  // übernommen)? Dann zeigt die rechte Softkey-Spalte „Abbruch"/„Übernehmen"
  // statt der leeren Felder.
  const [camDraftOpen, setCamDraftOpen] = useState(false);
  const [camEditOpen, setCamEditOpen] = useState(false);
  // Welche Zyklus-Kategorie im CAM-Editor als Untermenü offen ist (id aus
  // CAM_CYCLE_MENU). null = Kategorie-Ebene (die vier Kategorie-Buttons).
  // Gesetzt -> Ebene 2 (Sub-Items + „Zurück"). Ein Klick auf ein Sub-Item
  // oeffnet den Parameter-Entwurf; „Zurück" (camBack) setzt es auf null.
  const [camCat, setCamCat] = useState<string | null>(null);
  // Einstellungs-Seite (Vollbild): Ref für Softkey-Steuerung (Zeile/Neu/...).
  const settingsRef = useRef<SettingsViewHandle>(null);
  // Aktiver Einstellungs-Abschnitt (meldet sich über onSectionChange): steuert
  // die untere Softkey-Reihe (Listen-Bearbeitung vs. einfache Untermenü-Seite)
  // und die aktive Markierung der rechten Untermenü-Taste.
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('machines');
  // CNCjs REST-API (Maschinen, Kommandos, Ereignisse, Benutzer).
  const apiRef = useRef<CncApi | null>(new CncApi({
    host: config.host,
    port: config.port,
    secret: config.secret,
    tokenLifetimeSec: config.tokenLifetimeSec,
  }));

  const openFile = () => fileRef.current?.click();

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await grbl.loadGCodeFile(file);
      setBlockPtr(0); // neues Programm -> Einzelsatz-Zähler zurück
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  // ---- MDI (manuelle G-Code-Eingabe) ---------------------------------
  // MDI ersetzt NUR das Programm-Fenster (GcodeView). Es ist unabhängig
  // vom JOG-Fenster: JOG bleibt geöffnet. Jede Zeile = ein G-Code-Befehl;
  // die Start-Taste unten führt die eingegebenen Zeilen an die Steuerung aus.
  const [mdiOpen, setMdiOpen] = useState(false);
  const [mdiText, setMdiText] = useState(DEFAULT_MDI);
  const busy = isControllerBusy(status);

  // ---- Antasten (Werkstück anfahren und Tasten) ------------------------
  // Wie das MDI-Fenster: ersetzt NUR das Programm-Fenster im Hauptbild, so
  // dass die Positionswerte (DRO) während der Bedienung sichtbar bleiben.
  // G-Code-Sequenz nach dem CNCjs-Probe-Widget (lib/probe.ts).
  const [probeOpen, setProbeOpen] = useState(false);
  const [probe, setProbeState] = useState<ProbeSettings>(() => loadProbeSettings());
  const setProbe = (s: ProbeSettings) => { setProbeState(s); storeProbeSettings(s); };
  const runProbe = (lines: string[]) => {
    for (const line of lines) client.sendMdi(line);
  };

  // ---- Einzelsatz-Modus (blockweiser Lauf) -----------------------------
  // runMode = 'single': jeder Start-Druck sendet nur den nächsten Block.
  // blockPtr = Index (0-basiert) der nächsten auszuführenden Zeile.
  const [runMode, setRunMode] = useState<RunMode>('continuous');
  const [blockPtr, setBlockPtr] = useState(0);

  // ---- Kühlung (direkter Umschalter M8/M9) -----------------------------
  const [coolantOn, setCoolantOn] = useState(false);

  // ---- Werkzeugliste (Vollbild) ----------------------------------------
  // view = 'tools': die Vollbild-Werkzeugtabelle ersetzt den gesamten
  // Hauptbereich inkl. der unteren Statuszeile (Topbar bleibt sichtbar).
  // Die linke Spalte ist im tools-View leer; die Navigation läuft per
  // unteren Softkeys „Vorige"/„Nächste", per Klick in eine Zeile oder per
  // Tastatur (Pfeiltasten ↑/↓, PageUp/Down, Home/End – wie Standardliste).
  const [view, setView] = useState<View>('main');
  const [tools, setTools] = useState<ToolDef[]>(DEFAULT_TOOLS);
  // Cursor = aktives Feld {row, col}. col läuft über EDIT_COLS (T | Typ |
  // Name | L | Ø | R | Z | G); ID ist nicht editierbar.
  const [cell, setCell] = useState<Cell>({ row: 0, col: 0 });
  // Inline-Bearbeitung: editCell = aktuell offenes Zahlen-/Textfeld; picker =
  // offenes Typen-Auswahlfenster (mutually exklusiv, max. eines davon).
  const [editCell, setEditCell] = useState<Cell | null>(null);
  const [draft, setDraft] = useState('');
  const [picker, setPicker] = useState<{ row: number; typeIndex: number } | null>(null);

  // Nächstes Block zum Ausführen im Einzelsatz-Modus (1-basiert, für Anzeige).
  const nextBlock =
    runMode === 'single'
      ? (() => {
          const idx = nextExecLine(gcodeLines, blockPtr);
          return idx === -1 ? null : idx + 1;
        })()
      : null;

  // MDI darf nur ohne laufendes Programm eingeblendet sein: bei Start eines
  // Jobs wird es automatisch wieder geschlossen.
  useEffect(() => {
    if (busy) { setMdiOpen(false); setProbeOpen(false); }
  }, [busy]);

  // Führt die eingegebenen MDI-Zeilen an die Steuerung aus (Start-Taste).
  // Leere Zeilen und reine Kommentar-Zeilen (mit "(" oder ";" beginnend)
  // werden übersprungen – nur echte G-Code-Befehle werden gesendet.
  const executeMdi = () => {
    const lines = mdiText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('(') && !l.startsWith(';'));
    for (const cmd of lines) client.sendMdi(cmd);
  };

  // ---- Theme + Helper-Secret beim Start -------------------------------
  // Gespeichertes Theme (dunkel/hell) anwenden; den CNCjs-Pro-Secret für
  // mutierende System-Helper-Aufrufe vormerken.
  useEffect(() => {
    applyTheme(loadTheme());
    setHelperSecret(config.secret);
  }, [config.secret]);

  // ---- Werkzeugliste: Navigation + Inline-Bearbeitung ------------------
  // Der Cursor {row, col} läuft über EDIT_COLS (T | Typ | Name | L | Ø | R |
  // Z | G). ID ist nicht editierbar.
  //   ↑/↓   -> eine Zeile hoch / runter   (col bleibt)
  //   ←/→   -> eine Spalte links / rechts (row bleibt)
  //   PageUp/Down -> eine Seite (sichtbare Zeilen) springen
  //   Home/End  -> erste / letzte Zeile
  //   Enter   -> aktives Feld öffnen (Zahl/Name = Textfeld, Typ = Picker)
  //   Escape  -> laufende Bearbeitung abbrechen (ohne Speichern)
  const toolPrev = () => setCell((c) => ({ ...c, row: Math.max(0, c.row - 1) }));
  const toolNext = () => setCell((c) => ({ ...c, row: Math.min(tools.length - 1, c.row + 1) }));
  // „Seite rauf"/„Seite runter": springen um eine (sichtbare) Zeilenseite.
  const toolPageUp = () => setCell((c) => ({ ...c, row: Math.max(0, c.row - toolPageStep()) }));
  const toolPageDown = () => setCell((c) => ({ ...c, row: Math.min(tools.length - 1, c.row + toolPageStep()) }));

  // Aktives Feld öffnen: Typ-Spalte -> Auswahlfenster, sonst Textfeld mit
  // dem aktuellen Wert als Draft befüllen.
  const openCell = (c: Cell) => {
    const tool = tools[c.row];
    const col = EDIT_COLS[c.col];
    if (!tool || !col) return;
    setCell(c);
    if (col.kind === 'type') {
      const idx = tool.type ? TOOL_TYPES.indexOf(tool.type) : -1;
      setPicker({ row: c.row, typeIndex: idx < 0 ? 0 : idx });
    } else {
      setDraft(readCell(tool, c.col));
      setEditCell(c);
    }
  };
  // Zahlen-/Textfeld übernehmen (Draft -> Tool), dann schließen.
  const commitEdit = () => {
    if (editCell) {
      const c = editCell;
      setTools((list) => {
        const next = list.slice();
        next[c.row] = applyCell(next[c.row], c.col, draft);
        return next;
      });
    }
    setEditCell(null);
  };
  const cancelEdit = () => setEditCell(null);
  // Gewählten Typ in das Werkzeug schreiben, dann Fenster schließen.
  const commitType = () => {
    if (picker) {
      const p = picker;
      setTools((list) => {
        const next = list.slice();
        next[p.row] = { ...next[p.row], type: TOOL_TYPES[p.typeIndex] };
        return next;
      });
    }
    setPicker(null);
  };
  const cancelType = () => setPicker(null);
  // Im Typen-Picker blättern (↑/↓ und ←/→), am Ende mit Wrap zum Anfang.
  const movePicker = (d: number) =>
    setPicker((p) => (p ? { ...p, typeIndex: (p.typeIndex + d + TOOL_TYPES.length) % TOOL_TYPES.length } : p));

  // Keydown-Handler über einen Ref delegiert, damit er die jeweils aktuellen
  // Werte (cell/editCell/picker/draft) nutzt, ohne den Zuhörer ständig neu
  // anzumelden. Nur im tools-View aktiv.
  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  onKeyRef.current = (e: KeyboardEvent) => {
    // Bearbeitung eines Zahlen-/Textfelds:
    if (editCell) {
      if (e.key === 'Enter') { e.preventDefault(); commitEdit(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
      return; // Sonstige Tasten gehen ans Textfeld (Tippen, Text-Cursor).
    }
    // Offenes Typen-Auswahlfenster:
    if (picker) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); movePicker(-1); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); movePicker(1); }
      else if (e.key === 'Enter') { e.preventDefault(); commitType(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelType(); }
      else return;
      return;
    }
    // Navigation durch die Tabelle:
    switch (e.key) {
      case 'ArrowUp': e.preventDefault(); toolPrev(); break;
      case 'ArrowDown': e.preventDefault(); toolNext(); break;
      case 'ArrowLeft': e.preventDefault(); setCell((c) => ({ ...c, col: Math.max(0, c.col - 1) })); break;
      case 'ArrowRight': e.preventDefault(); setCell((c) => ({ ...c, col: Math.min(EDIT_COLS.length - 1, c.col + 1) })); break;
      case 'PageUp': e.preventDefault(); toolPageUp(); break;
      case 'PageDown': e.preventDefault(); toolPageDown(); break;
      case 'Home': e.preventDefault(); setCell((c) => ({ ...c, row: 0 })); break;
      case 'End': e.preventDefault(); setCell((c) => ({ ...c, row: tools.length - 1 })); break;
      case 'Enter': e.preventDefault(); openCell(cell); break;
      case 'Escape': e.preventDefault(); break; // ohne offenes Feld: nichts zu abbrechen
      default: return;
    }
  };

  useEffect(() => {
    if (view !== 'tools') return;
    const wrap = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener('keydown', wrap);
    return () => window.removeEventListener('keydown', wrap);
  }, [view]);

  const onSoftkey = (action: SoftkeyAction, cycle?: CycleType, category?: string, machining?: 'rough' | 'finish', section?: string) => {
    // Aus dem CAM-Editor heraus: jede andere Taste zurück zum Hauptbild –
    // außer den CAM-eigenen Aktionen (Menü-/Zyklus-/Bestätigungs-Buttons).
    if (
      view === 'editor'
      && action !== 'editor'
      && action !== 'overview'
      && action !== 'camOpenCat'
      && action !== 'camBack'
      && action !== 'camAddCycle'
      && action !== 'camAccept'
      && action !== 'camCancel'
      && action !== 'simPlay'
      && action !== 'simPause'
      && action !== 'simReset'
      && action !== 'simStep'
      && action !== 'camLoadProgram'
      && action !== 'camDeleteOp'
      && action !== 'camSaveJson'
      && action !== 'camOpenJson'
      && action !== 'camExportNc'
      && action !== 'settings'
      && action !== 'logSettings'
    ) {
      setView('main');
      setCamDraftOpen(false);
      setCamCat(null);
    }
    switch (action) {
      case 'mdi':
        // MDI-Fenster (ersetzt nur das Programm-Fenster) darf nur eingeblendet
        // werden, wenn kein Programm läuft. JOG wird nicht berührt.
        if (busy) break;
        setMdiOpen((o) => !o);
        if (!mdiOpen) setProbeOpen(false);
        break;
      // „Antasten" öffnet das Antast-Fenster (wie MDI nur Programm-Fenster).
      case 'probe':
        if (busy) break;
        if (view === 'main') {
          setProbeOpen((o) => !o);
          if (!probeOpen) setMdiOpen(false);
        } else {
          setView('main');
          setProbeOpen(true);
          setMdiOpen(false);
        }
        break;
      case 'jog':
      case 'counter':
      case 'functions':
      case 'more':
        setPanel((p) => (p === action ? null : action));
        break;
      // „Einstellungen" öffnet die CNCjs-Einstellungsseite (Grundprogramm)
      // als Vollbild-Ansicht innerhalb des Pendants.
      case 'settings': {
        setEditCell(null);
        setPicker(null);
        setDraft('');
        setView('settings');
        break;
      }
      case 'logSettings': {
        setEditCell(null);
        setPicker(null);
        setDraft('');
        setView('settings');
        setTimeout(() => settingsRef.current?.show('log'), 0);
        break;
      }
      // Einstellungs-Untermenü über die rechte Softkey-Spalte.
      case 'setOpen': {
        setEditCell(null);
        setPicker(null);
        setDraft('');
        setView('settings');
        if (section) setTimeout(() => { settingsRef.current?.show(section as SettingsSection); }, 0);
        break;
      }
      case 'setCancel':
        setView('main');
        break;
      case 'setNavUp':
        settingsRef.current?.navUp();
        break;
      case 'setNavDown':
        settingsRef.current?.navDown();
        break;
      case 'setNew':
        settingsRef.current?.create();
        break;
      case 'setDelete':
        settingsRef.current?.remove();
        break;
      case 'setSave':
        settingsRef.current?.save();
        break;
      // „Werkzeug" oeffnet die Vollbild-Werkzeugliste (Topbar bleibt sichtbar).
      case 'tool':
        // Frisch starten: keine offene Bearbeitung, Cursor an den Anfang.
        setEditCell(null);
        setPicker(null);
        setDraft('');
        setCell({ row: 0, col: 0 });
        setView('tools');
        break;
      // „CAM" oeffnet den Programmeditor (Vollbild, Topbar bleibt sichtbar).
      case 'editor':
        setCamDraftOpen(false);
        setCamCat(null);
        setView('editor');
        break;
      // CAM-Zyklus-Buttons (rechte Softkey-Spalte): öffnen den Parameter-Entwurf
      // des jeweiligen Zyklustyps (Typ kommt über Softkey.cycle) – NOCH nicht
      // übernommen.
      case 'camAddCycle':
        camRef.current?.addCycle(cycle ?? 'circlePocket', machining);
        break;
      // „Übernehmen" fügt den offenen Parameter-Entwurf zu den Operationen hinzu.
      case 'camAccept':
        camRef.current?.acceptDraft();
        break;
      // „Abbruch" wirft den offenen Parameter-Entwurf weg.
      case 'camCancel':
        camRef.current?.cancelDraft();
        break;
      // Kategorie-Button (rechte Spalte, Ebene 1): Untermenü der Kategorie
      // oeffnen; offenen Entwurf verwerfen.
      case 'camOpenCat':
        camRef.current?.cancelDraft();
        setCamCat(category ?? null);
        break;
      // „Zurück" (Ebene 2): zur Kategorie-Ebene, offenen Entwurf verwerfen.
      case 'camBack':
        camRef.current?.cancelDraft();
        setCamCat(null);
        break;
      // Simulationssteuerung
      case 'simPlay':
        camRef.current?.simPlay();
        break;
      case 'simPause':
        camRef.current?.simPause();
        break;
      case 'simReset':
        camRef.current?.simReset();
        break;
      case 'simStep':
        camRef.current?.simStep();
        break;
      case 'camLoadProgram':
        camRef.current?.loadProgram();
        break;
      case 'camDeleteOp':
        camRef.current?.deleteSelected();
        break;
      case 'camSaveJson':
        camRef.current?.saveJson();
        break;
      case 'camOpenJson':
        camRef.current?.openJson();
        break;
      case 'camExportNc':
        camRef.current?.exportNc();
        break;
      // „Uebersicht" geht IMMER zum Hauptbild zurueck – auch aus der Werkzeugliste.
      case 'overview':
        setEditCell(null);
        setPicker(null);
        setView('main');
        setPanel(null);
        setMdiOpen(false);
        setCamDraftOpen(false);
        setCamCat(null);
        break;
      // ---- Werkzeugliste-Softkeys (kontextsensitiv, Navigation) ----
      case 'toolPrev': toolPrev(); break;        // „Rauf"       – eine Zeile hoch
      case 'toolNext': toolNext(); break;        // „Runter"     – eine Zeile runter
      case 'toolPageUp': toolPageUp(); break;    // „Seite rauf" – eine Seite hoch
      case 'toolPageDown': toolPageDown(); break; // „Seite runter" – eine Seite runter
      // ---- Werkzeugliste-Bearbeitung (Editier-Modus) ----
      case 'toolEditConfirm':
        // Bestätigen: offenes Textfeld übernehmen ODER gewählten Typ setzen.
        if (picker) commitType();
        else commitEdit();
        break;
      case 'toolEditCancel':
        // Abbrechen: laufende Bearbeitung ohne Speichern verwerfen.
        cancelType();
        cancelEdit();
        break;
      case 'toolChange':
        // Werkzeugwechsel aus der Werkzeugliste: M6 T<n> für die Zeile unter
        // dem Cursor. Nur ohne laufendes Programm und nur, wenn die Zeile
        // eine T-Nummer hat (sonst kein Wechsel möglich).
        if (busy || editing) break;
        {
          const t = tools[cell.row];
          if (t?.no != null) client.sendMdi(`M6 T${t.no}`);
        }
        break;
      case 'runmode':
        // Umschalten Programmlauf ⇄ Einzelsatz (blockweise).
        //
        // Ist gerade ein Programm im Lauf, wird beim Drücken von „Einzelsatz"
        // Folgendes gemacht:
        //   1. Feed-Hold (Halten): die laufende Bewegung wird noch zuende
        //      gefahren (GRBL bremst gleichmäßig bis zum Ende der aktuellen
        //      Bewegung), gestoppt wird erst danach.
        //   2. Nach ~1,5 s Rest-Queues verwerfen (Stop): der Rest des
        //      Programms wird NICHT mehr gefahren, die Position bleibt.
        //   3. Einzelsatz-Zähler auf die gehaltene Zeile setzen → der Cursor
        //      im Programm-Fenster steht an der aktuellen Position.
        // Danach führt jeder Druck auf „Start" genau die nächste Zeile aus.
        if (busy) {
          setRunMode('single');
          const cl = currentLine ?? 0;                 // gehaltene Zeile (1-basiert)
          if (cl > 0) {
            const idx = cl - 1;                        // 0-basiert
            setBlockPtr(Math.max(0, Math.min(idx, gcodeLines.length - 1)));
          }
          client.pauseJob();          // Bewegung noch zuende fahren
          setTimeout(() => client.stopJob(), 1500); // Rest Queues verwerfen
        } else {
          setRunMode((m) => (m === 'single' ? 'continuous' : 'single'));
        }
        break;
      case 'coolantToggle':
        // Direkter Kühlungsumschalter: M8 (ein) / M9 (aus).
        {
          const next = !coolantOn;
          setCoolantOn(next);
          client.sendMdi(next ? 'M8' : 'M9');
        }
        break;
      case 'start':
        // Reihenfolge der Start-Taste:
        //  1) MDI offen        -> eingegebene Zeilen ausführen
        //  2) Einzelsatz-Modus -> nur den nächsten Programm-Block senden
        //  3) sonst            -> ganzes geladenes Programm starten
        if (mdiOpen) {
          executeMdi();
        } else if (runMode === 'single') {
          const idx = nextExecLine(gcodeLines, blockPtr);
          if (idx !== -1) {
            client.sendMdi(gcodeLines[idx]);
            setBlockPtr(idx + 1); // nächster Druck -> nächster Block
          }
        } else if (gcodeName && blockPtr > 0 && status?.status !== 'run' && status?.status !== 'pause') {
          // Nach Einzelsatz-Schritten weiterfahren: Restprogramm ab der
          // aktuellen Position als neues Streaming laden und starten.
          const idx = nextExecLine(gcodeLines, blockPtr);
          if (idx !== -1) {
            const rest = gcodeLines.slice(idx).join('\r\n');
            grbl.loadGCodeText(gcodeName, rest);
            setBlockPtr(0);
            setTimeout(() => client.startJob(), 250);
          }
          // kein Rest mehr -> nichts zu starten
        } else {
          client.startJob();
        }
        break;
      case 'pause': client.pauseJob(); break;
      case 'stop': client.stopJob(); break;
      case 'file': openFile(); break;
      default: break;
    }
  };

  // Die Höhe der unteren Fenster (Programm / JOG) ist fixiert (siehe
  // .middle { height: var(--lower-h) } in styles.css). Der obere DRO-Bereich
  // füllt den verbleibenden Platz.

  // Ist aktuell eine Bearbeitung aktiv (Textfeld oder Typen-Picker)? Dann
  // zeigt die untere Softkey-Reihe „Bestätigen"/„Abbrechen" statt Navigation.
  const editing = editCell != null || picker != null;

  return (
    <div className="kiosk">
      <Header
        connection={grbl.connection}
        status={status}
        controllerType={config.controllerType}
        portPath={config.portPath}
        runMode={runMode}
      />

      <div className="main">
        {/* Im tools-View fügt die .tool-list die volle Höhe aus (Keine
            leeren Grid-Zeilen/Gaps, damit Fenster- und rechte-Spalte-
            Unterkante deckungsgleich sind). */}
        <div className={`content${view !== 'main' ? ' is-tools' : ''}`}>
          {view === 'main' ? (
            <>
          <div className="dro-row">
            <DroPanel client={client} status={status} />
            <TfsPanel status={status} tools={tools} />
          </div>

          <div className={`middle${panel === 'jog' ? ' with-jog' : ''}`}>
            {probeOpen ? (
              <ProbeWindow
                settings={probe}
                onChange={setProbe}
                status={status ?? {}}
                busy={busy}
                onStart={runProbe}
              />
            ) : mdiOpen ? (
              <MdiPanel
                text={mdiText}
                busy={busy}
                onChange={setMdiText}
              />
            ) : (
              <GcodeView name={gcodeName} lines={gcodeLines} currentLine={currentLine} nextBlock={nextBlock} />
            )}
            {panel === 'jog' && (
              <section className="panel jog-panel">
                <div className="overlay-head">
                  <span>JOG</span>
                </div>
                <div className="panel-body">
                  <JogPanel client={client} status={status} />
                  <div className="jog-override">
                    <OverridePanel client={client} status={status} />
                  </div>
                </div>
              </section>
            )}
          </div>

          <ProgramInfo
            name={gcodeName}
            progress={progress}
            currentLine={currentLine}
            workpieceCount={workpieceCount}
            workpieceTarget={workpieceTarget}
          />

          {panel === 'counter' && (
            <Overlay title="Werkstückzähler" onClose={() => setPanel(null)}>
              <CounterPanel
                count={workpieceCount}
                target={workpieceTarget}
                onIncrement={grbl.incrementWorkpiece}
                onReset={grbl.resetWorkpiece}
                onSetTarget={grbl.setWorkpieceTarget}
              />
            </Overlay>
          )}
          {(panel === 'functions' || panel === 'more') && (
            <Overlay title="Funktionen" onClose={() => setPanel(null)}>
              <div className="placeholder">
                Dieses Softkey ist noch nicht belegt.<br />
                Belegung in <code>src/lib/softkeys.ts</code> anpassen.
              </div>
            </Overlay>
          )}
            </>
          ) : view === 'tools' ? (
            // Vollbild-Werkzeugtabelle ersetzt den gesamten Hauptbereich.
            <>
              <ToolListView
                tools={tools}
                cursor={cell}
                onCursor={setCell}
                onActivate={openCell}
                editCell={editCell}
                draft={draft}
                onDraftChange={setDraft}
              />
              {picker && (
                <ToolTypePicker
                  toolId={tools[picker.row]?.id ?? ''}
                  index={picker.typeIndex}
                  onIndex={(i) => setPicker((p) => (p ? { ...p, typeIndex: i } : p))}
                  onConfirm={commitType}
                  onCancel={cancelType}
                />
              )}
            </>
          ) : view === 'settings' ? (
            // Vollbild-Einstellungsseite mit den CNCjs-Grundprogramm-Einstellungen.
            <>
              <SettingsView
                ref={settingsRef}
                api={apiRef.current!}
                controllerType={config.controllerType}
                client={client}
                connection={grbl.connection}
                connectionError={grbl.connectionError}
                baud={config.baudrate}
                onMessage={(m) => { /* Meldungen zeigt die Ansicht selbst */ console.debug('[settings]', m); }}
                onSectionChange={setSettingsSection}
                logs={consoleLines}
                alarms={alarms}
                onClearAlarms={() => grbl.clearAlarms?.()}
              />
            </>
          ) : (
            <ProgramEditor ref={camRef} tools={tools} onLoadGCode={grbl.loadGCodeText} onDraftOpen={setCamDraftOpen} onEditOpen={setCamEditOpen} />
          )}
        </div>

        <div className="softkeys-right">
          {(view === 'tools'
            ? TOOL_RIGHT_SOFTKEYS
            : view === 'editor'
              ? camRightSoftkeys(camCat, camDraftOpen, camEditOpen)
              : view === 'settings'
                ? SETTINGS_RIGHT_SOFTKEYS
                : RIGHT_SOFTKEYS).map((k) => (
            <Softkey
              key={k.id}
              label={k.label}
              tone={
                k.action === 'camAccept'
                  ? 'green'
                  : k.action === 'camCancel'
                    ? (camDraftOpen ? 'red' : 'green')   // Entwurf verwerfen = rot, Bearbeitung beenden = grün
                    : 'teal'
              }
              empty={k.action === null}
              active={
                k.action === 'mdi'
                  ? mdiOpen
                  : k.action === 'probe'
                    ? probeOpen
                    : k.action === 'runmode'
                      ? runMode === 'single'
                      : k.action === 'editor'
                    ? view === 'editor'
                    : k.action === 'tool'
                      ? view === 'tools'
                      : k.action === 'camAccept' || k.action === 'camCancel'
                        ? camDraftOpen || camEditOpen
                        : k.action === 'setOpen'
                          ? (k.section === settingsSection)
                          : panel === k.action
              }
              disabled={
                k.action === 'mdi' && busy
                  ? true
                  : k.action === 'toolChange'
                    ? (busy || editing || tools[cell.row]?.no == null)
                    : false
              }
              onClick={() => { if (k.action) onSoftkey(k.action, k.cycle, k.category, k.machining, k.section); }}
            />
          ))}
        </div>

        <div className="softkeys-bottom">
          {(view === 'tools'
            ? (editing ? TOOL_EDIT_BOTTOM_SOFTKEYS : TOOL_BOTTOM_SOFTKEYS)
            : view === 'editor'
              ? CAM_BOTTOM_SOFTKEYS
              : view === 'settings'
                ? (isRecordSection(settingsSection) ? SETTINGS_BOTTOM_SOFTKEYS : SETTINGS_PAGE_BOTTOM_SOFTKEYS)
                : BOTTOM_SOFTKEYS).map((k) => (
            <Softkey
              key={k.id}
              label={k.label}
              empty={k.action === null}
              tone={
                k.action === 'coolantToggle' || k.action === 'start' || k.action === 'toolEditConfirm'
                  ? 'green'
                  : k.action === 'runmode' || k.action === 'pause'
                    ? 'amber'
                    : k.action === 'stop' || k.action === 'toolEditCancel'
                      ? 'red'
                      : 'bottom'
              }
              active={
                k.action === 'runmode'
                  ? runMode === 'single'
                  : k.action === 'coolantToggle'
                    ? coolantOn
                    : k.action === 'start'
                      ? status?.status === 'run'
                      : k.action === 'pause'
                        ? status?.status === 'pause'
                        : k.action === 'stop'
                          ? gcodeName.length > 0 && status?.status !== 'run' && status?.status !== 'pause'
                          : k.action === 'toolEditConfirm' || k.action === 'toolEditCancel'
                            ? editing
                            : panel === k.action
              }
              onClick={() => { if (k.action) onSoftkey(k.action, k.cycle); }}
            />
          ))}
        </div>

        <input ref={fileRef} type="file" accept=".gcode,.nc,.tap,.txt" style={{ display: 'none' }} onChange={onFile} />
        <NumPad />
      </div>
    </div>
  );
}

export default function App() {
  const [config, setConfig] = useState<CncjsConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadConfig()
      .then((c) => { if (live) setConfig(c); })
      .catch((e: unknown) => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, []);

  if (error) return <div className="boot">Konfiguration fehlgeschlagen: {error}</div>;
  if (!config) return <div className="boot">Verbinde zu CNCjs …</div>;
  return <Kiosk config={config} />;
}
