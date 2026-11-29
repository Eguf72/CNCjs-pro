// CNCjs REST-API-Bridge für das Pendant (Auth: JWT Bearer-Token, analog zum
// Socket-Client). Endpunkte wie im CNCjs-Grundprogramm:
//   /api/machines, /api/commands, /api/events, /api/users, /api/state
import { signJwt } from './jwt';

export interface MachineRec {
  id: string;
  name: string;
  limits?: { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number };
}

export interface CommandRec {
  id: string;
  name: string;
  cmd?: string;
  cat?: string;
  category?: string;
}

export interface EventRec {
  id: string;
  name: string;
  event?: { type?: string; payload?: unknown; [k: string]: unknown } | null;
}

export interface UserRec {
  id: string;
  name: string;
  enabled?: boolean;
  admin?: boolean;
  password?: string;
}

export interface CncApiOptions {
  host: string;
  port: number;
  secret: string;
  tokenLifetimeSec: number;
}

function records<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const r = (data as { records?: T[] })?.records;
  return Array.isArray(r) ? r : [];
}

export class CncApi {
  private readonly base: string;
  private token: string | null = null;

  constructor(o: CncApiOptions) {
    const proto = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'https' : 'http';
    const host = o.host || (typeof window !== 'undefined' ? window.location.hostname : 'localhost');
    this.base = `${proto}://${host}:${o.port}/api`;
    if (o.secret) {
      signJwt({ id: '', name: 'cncjs-pro-settings' }, o.secret, o.tokenLifetimeSec || 30 * 86400)
        .then((t) => { this.token = t; })
        .catch(() => { this.token = null; });
    }
  }

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${this.base}${path}${this.token ? `${sep}token=${encodeURIComponent(this.token)}` : ''}`;
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: {
        ...(body != null ? { 'Content-Type': 'application/json' } : {}),
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        'Cache-Control': 'no-cache',
      },
      body: body != null ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let msg = `${res.status}`;
      try { msg = (await res.json())?.message ?? msg; } catch { /* ignore */ }
      throw new Error(msg);
    }
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => undefined) as T;
    return data;
  }

  // ---- Maschinen-Profile ----
  async getMachines(): Promise<MachineRec[]> {
    const data = await this.req<unknown>('GET', `/machines?pageSize=500`);
    return records<MachineRec>(data);
  }
  async createMachine(rec: Partial<MachineRec>): Promise<unknown> {
    return this.req('POST', `/machines`, rec);
  }
  async updateMachine(id: string, rec: Partial<MachineRec>): Promise<unknown> {
    return this.req('PUT', `/machines/${encodeURIComponent(id)}`, rec);
  }
  async deleteMachine(id: string): Promise<unknown> {
    return this.req('DELETE', `/machines/${encodeURIComponent(id)}`);
  }
  async getMachine(id: string): Promise<MachineRec> {
    return this.req<MachineRec>('GET', `/machines/${encodeURIComponent(id)}`);
  }

  // ---- Kommandos ----
  async getCommands(): Promise<CommandRec[]> {
    const data = await this.req<unknown>('GET', `/commands?pageSize=500`);
    return records<CommandRec>(data);
  }
  async createCommand(rec: Partial<CommandRec>): Promise<unknown> {
    return this.req('POST', `/commands`, rec);
  }
  async updateCommand(id: string, rec: Partial<CommandRec>): Promise<unknown> {
    return this.req('PUT', `/commands/${encodeURIComponent(id)}`, rec);
  }
  async deleteCommand(id: string): Promise<unknown> {
    return this.req('DELETE', `/commands/${encodeURIComponent(id)}`);
  }
  async runCommand(id: string): Promise<unknown> {
    return this.req('POST', `/commands/run/${encodeURIComponent(id)}`);
  }

  // ---- Ereignisse ----
  async getEvents(): Promise<EventRec[]> {
    const data = await this.req<unknown>('GET', `/events?pageSize=500`);
    return records<EventRec>(data);
  }
  async createEvent(rec: Partial<EventRec>): Promise<unknown> {
    return this.req('POST', `/events`, rec);
  }
  async updateEvent(id: string, rec: Partial<EventRec>): Promise<unknown> {
    return this.req('PUT', `/events/${encodeURIComponent(id)}`, rec);
  }
  async deleteEvent(id: string): Promise<unknown> {
    return this.req('DELETE', `/events/${encodeURIComponent(id)}`);
  }

  // ---- Benutzer ----
  async getUsers(): Promise<UserRec[]> {
    const data = await this.req<unknown>('GET', `/users?pageSize=500`);
    return records<UserRec>(data);
  }
  async createUser(rec: Partial<UserRec>): Promise<unknown> {
    return this.req('POST', `/users`, rec);
  }
  async updateUser(id: string, rec: Partial<UserRec>): Promise<unknown> {
    return this.req('PUT', `/users/${encodeURIComponent(id)}`, rec);
  }
  async deleteUser(id: string): Promise<unknown> {
    return this.req('DELETE', `/users/${encodeURIComponent(id)}`);
  }
}