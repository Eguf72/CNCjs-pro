import io from 'socket.io-client';
import type { SocketLike } from './socket';
import { signJwt } from './jwt';
import type { Axis, CncjsEvent, GcodeProgress, GrblStatus, JogParams, JogType } from './types';
import type { CncjsConfig } from './config';

type Listener = (evt: CncjsEvent) => void;

/**
 * Duerne Socket.IO-Client, der den cncjs-Andock-Vertrag bedient.
 * Siehe ARCHITEKTUR.md. Event-Namen ggf. gegen die laufende cncjs-Version pruefen.
 */
export class CncjsClient {
  private socket: SocketLike | null = null;
  private readonly config: CncjsConfig;
  private readonly listeners = new Set<Listener>();

  constructor(config: CncjsConfig) {
    this.config = config;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(evt: CncjsEvent): void {
    this.listeners.forEach((fn) => fn(evt));
  }

  get connected(): boolean {
    return !!this.socket?.connected;
  }

  async connect(): Promise<void> {
    const query: Record<string, string> = {};
    if (this.config.secret) {
      const token = await signJwt(
        { id: '', name: 'cncjs-pro-pendant' },
        this.config.secret,
        this.config.tokenLifetimeSec,
      );
      query.token = token;
    }

    const socket = io(this.buildUrl(), {
      query,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: Infinity,
    });
    this.socket = socket;
    this.bind(socket);
    this.emit({ type: 'connection', status: 'connecting' });
  }

  private buildUrl(): string {
    const proto = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = this.config.host || (typeof window !== 'undefined' ? window.location.hostname : 'localhost');
    return `${proto}://${host}:${this.config.port}`;
  }

  private bind(s: SocketLike): void {
    s.on('connect', () => {
      this.emit({ type: 'connection', status: 'open' });
      this.openPort();
    });
    s.on('disconnect', () => this.emit({ type: 'connection', status: 'closed' }));
    s.on('connect_error', (err: unknown) =>
      this.emit({ type: 'connection', status: 'error', error: errorMessage(err) }));
    s.on('error', (err: unknown) =>
      this.emit({ type: 'connection', status: 'error', error: errorMessage(err) }));

    s.on('serialport:open', (o: { port?: string; baudrate?: number } | undefined) =>
      this.emit({ type: 'serialport:open', port: o?.port, baudrate: o?.baudrate }));
    s.on('serialport:close', () => this.emit({ type: 'serialport:close' }));
    s.on('serialport:error', (o: { message?: string; error?: string } | string | undefined) =>
      this.emit({ type: 'serialport:error', error: serialError(o) }));
    s.on('serialport:read', (data: string) => this.emit({ type: 'serialport:read', data }));

    s.on('grbl:connected', () => this.emit({ type: 'grbl:connected' }));
    s.on('grbl:unlocked', () => this.emit({ type: 'grbl:unlocked' }));
    s.on('grbl:reset', () => this.emit({ type: 'grbl:reset' }));
    s.on('grbl:status', (status: GrblStatus) => this.emit({ type: 'status', status }));
    s.on('grbl:feed', (v: unknown) => this.emit({ type: 'feed', feed: normalizeNumber(v) }));
    s.on('grbl:spindle', (v: unknown) => this.emit({ type: 'spindle', spindle: normalizeNumber(v) }));
    s.on('gcode:progress', (p: unknown) => this.emit({ type: 'gcode:progress', progress: (p ?? {}) as GcodeProgress }));
    s.on('console:log', (log: unknown) => this.emit({ type: 'console', data: String(log) }));
    s.on('grbl:alert', (v: unknown) => this.emit({ type: 'grbl:alert', data: String(v) }));
    s.on('grbl:exception', (v: unknown) => this.emit({ type: 'grbl:exception', data: String(v) }));
    s.on('grbl:feedback', (v: unknown) => this.emit({ type: 'console', data: String(v) }));
    s.on('grbl:report', (v: unknown) => this.emit({ type: 'console', data: String(v) }));
    s.on('grbl:probe:complete', (v: unknown) =>
      this.emit({ type: 'grbl:probe:complete', data: String(v) }));

    // Fallbacks, falls eine andere cncjs-Version abweichende Namen nutzt.
    s.on('status', (status: GrblStatus) => this.emit({ type: 'status', status }));
    s.on('status:changed', (status: GrblStatus) => this.emit({ type: 'status', status }));
  }

  private openPort(): void {
    this.socket?.emit('open', this.config.portPath, {
      baudrate: this.config.baudrate,
      controllerType: this.config.controllerType,
    });
  }

  // Serial-Verbindung gezielt schließen/neu aufbauen (Einstellungen → System).
  closeSerial(): void {
    this.socket?.emit('close');
  }

  openSerial(port: string, baudrate: number, controllerType = this.config.controllerType): void {
    this.closeSerial();
    this.socket?.emit('open', port, { baudrate, controllerType });
  }

  // ---- Kommandos -------------------------------------------------------

  private command(name: string, ...args: unknown[]): void {
    this.socket?.emit('command', name, ...args);
  }

  jog(params: JogParams): void {
    this.command('gcode:jog', params);
  }

  jogAxis(axis: Axis, distance: number, opts?: { feed?: number; type?: JogType; mode?: string }): void {
    this.jog({ axis, distance, feed: opts?.feed, type: opts?.type, mode: opts?.mode });
  }

  setFeedOverride(percent: number): void {
    this.command('grbl:setFeedOverride', { feed: percent });
  }

  setSpindleOverride(percent: number): void {
    this.command('grbl:setSpindleOverride', { spindle: percent });
  }

  writeln(line: string): void {
    this.socket?.emit('writeln', line.endsWith('\n') ? line : line + '\n');
  }

  sendMdi(line: string): void {
    this.writeln(line);
  }

  toolChange(tool: number): void {
    this.writeln(`M6 T${tool}`);
  }

  // G-Code-Job
  loadGCode(name: string, gcode: string, context: Record<string, unknown> = {}): void {
    this.command('gcode:load', name, gcode, context);
  }
  startJob(): void { this.command('gcode:start'); }
  stopJob(): void { this.command('gcode:stop'); }
  pauseJob(): void { this.command('gcode:pause'); }
  resumeJob(): void { this.command('gcode:resume'); }
  unloadJob(): void { this.command('gcode:unload'); }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }
}

function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message);
  return String(err);
}

function serialError(o: unknown): string | undefined {
  if (typeof o === 'string') return o;
  if (o && typeof o === 'object') {
    const m = (o as { message?: unknown; error?: unknown }).message ?? (o as { error?: unknown }).error;
    if (m != null) return String(m);
  }
  return undefined;
}

function normalizeNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const key of ['feed', 'spindle', 'value', 'percent']) {
      if (typeof o[key] === 'number') return o[key] as number;
    }
  }
  return undefined;
}
