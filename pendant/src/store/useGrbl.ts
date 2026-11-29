import { useEffect, useState } from 'react';
import { CncjsClient } from '../lib/cncjs-client';
import type { CncjsConfig } from '../lib/config';
import type { ConnectionState, GcodeProgress, GrblStatus } from '../lib/types';

export interface GrblState {
  client: CncjsClient;
  connection: ConnectionState;
  connectionError?: string;
  status: GrblStatus | null;
  progress: GcodeProgress | null;
  currentLine: number | null;
  consoleLines: string[];
  alarms: string[];
  gcodeName: string;
  gcodeLines: string[];
  workpieceCount: number;
  workpieceTarget: number;
  loadGCodeFile: (file: File) => Promise<void>;
  loadGCodeText: (name: string, text: string) => void;
  clearAlarms: () => void;
  incrementWorkpiece: () => void;
  resetWorkpiece: () => void;
  setWorkpieceTarget: (n: number) => void;
}

const MAX_CONSOLE = 500;

/** Zeile im Fortschritts-Event: 1-basiert (cncjs ueblich). Bei Abweichung anpassen. */
const PROGRESS_LINE_BASE = 1;

export function useGrbl(config: CncjsConfig): GrblState {
  const [client] = useState(() => new CncjsClient(config));
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [connectionError, setConnectionError] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<GrblStatus | null>(null);
  const [progress, setProgress] = useState<GcodeProgress | null>(null);
  const [currentLine, setCurrentLine] = useState<number | null>(null);
  const [consoleLines, setConsoleLines] = useState<string[]>([]);
  const [alarms, setAlarms] = useState<string[]>([]);
  const [gcodeName, setGcodeName] = useState('');
  const [gcodeLines, setGcodeLines] = useState<string[]>([]);
  const [workpieceCount, setWorkpieceCount] = useState(0);
  const [workpieceTarget, setWorkpieceTarget] = useState(0);

  useEffect(() => {
    const unsub = client.subscribe((evt) => {
      switch (evt.type) {
        case 'connection':
          setConnection(evt.status);
          setConnectionError(evt.error);
          break;
        case 'serialport:open':
          setConsoleLines((l) => [
            ...l.slice(-MAX_CONSOLE),
            `Port geöffnet: ${evt.port ?? ''}${evt.baudrate ? ` (${evt.baudrate} baud)` : ''}`,
          ]);
          break;
        case 'serialport:error':
          setAlarms((a) => [...a, `Serialfehler: ${evt.error ?? ''}`]);
          break;
        case 'status':
          setStatus(evt.status);
          break;
        case 'feed':
          if (evt.feed != null) setStatus((s) => ({ ...(s ?? {}), feed: evt.feed }));
          break;
        case 'spindle':
          if (evt.spindle != null) setStatus((s) => ({ ...(s ?? {}), spindle: evt.spindle }));
          break;
        case 'gcode:progress': {
          setProgress(evt.progress);
          const line = (evt.progress as { line?: unknown }).line;
          setCurrentLine(typeof line === 'number' ? line : null);
          break;
        }
        case 'console':
          setConsoleLines((l) => [...l.slice(-MAX_CONSOLE), evt.data]);
          break;
        case 'grbl:alert':
        case 'grbl:exception':
          setAlarms((a) => [...a, evt.data]);
          break;
        default:
          break;
      }
    });
    void client.connect();
    return () => {
      unsub();
      client.disconnect();
    };
  }, [client]);

  const loadGCodeFile = async (file: File) => {
    const text = await file.text();
    client.loadGCode(file.name, text, {});
    setGcodeName(file.name);
    setGcodeLines(text.split(/\r?\n/));
    setCurrentLine(null);
    setProgress(null);
  };

  const loadGCodeText = (name: string, text: string) => {
    client.loadGCode(name, text, {});
    setGcodeName(name);
    setGcodeLines(text.split(/\r?\n/));
    setCurrentLine(null);
    setProgress(null);
  };

  const clearAlarms = () => setAlarms([]);
  const incrementWorkpiece = () => setWorkpieceCount((n) => n + 1);
  const resetWorkpiece = () => setWorkpieceCount(0);

  return {
    client,
    connection,
    connectionError,
    status,
    progress,
    currentLine,
    consoleLines,
    alarms,
    gcodeName,
    gcodeLines,
    workpieceCount,
    workpieceTarget,
    loadGCodeFile,
    loadGCodeText,
    clearAlarms,
    incrementWorkpiece,
    resetWorkpiece,
    setWorkpieceTarget,
  };
}

export { PROGRESS_LINE_BASE };
