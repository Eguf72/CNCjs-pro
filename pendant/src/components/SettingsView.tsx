import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { CncApi, type EventRec, type MachineRec, type UserRec } from '../lib/cncjs-api';
import LogPanel from './LogPanel';
import GeneralPanel from './GeneralPanel';
import SystemPanel from './SystemPanel';
import StoragePanel from './StoragePanel';
import type { CncjsClient } from '../lib/cncjs-client';

// Einstellungs-Seite des Pendants – Untermenüs über die rechte Softkey-
// Spalte (siehe lib/softkeys.ts · SETTINGS_RIGHT_SOFTKEYS):
//   Maschine (Maschinen-Profile/Kommandos/Ereignisse/Benutzer), Allgemein
//   (Sprache/Design/Nummernpad), System (Pi-Status/Auflösung/USB/GPIO),
//   Speicher (Netzlaufwerke), Protokoll (Log-Fenster).

export type SettingsRecordTab = 'machines' | 'commands' | 'events' | 'users';
export type SettingsSection = SettingsRecordTab | 'log' | 'allgemein' | 'system' | 'speicher';

// Untertabs im „Maschine"-Untermenü (rechte Spalte steuert die Untermenüs).
export const SETTINGS_SECTIONS: { id: SettingsRecordTab; label: string }[] = [
  { id: 'machines', label: 'Maschinen-Profile' },
  { id: 'commands', label: 'Kommandos' },
  { id: 'events', label: 'Ereignisse' },
  { id: 'users', label: 'Benutzer' },
];

// Titel je Untermenü (Panel-Kopf).
export const SETTINGS_TITLES: Record<SettingsSection, string> = {
  machines: 'Einstellungen · Maschine',
  commands: 'Einstellungen · Maschine',
  events: 'Einstellungen · Maschine',
  users: 'Einstellungen · Maschine',
  allgemein: 'Einstellungen · Allgemein',
  system: 'Einstellungen · System',
  speicher: 'Einstellungen · Speicher',
  log: 'Einstellungen · Protokoll',
};

export function isRecordSection(s: SettingsSection): s is SettingsRecordTab {
  return s === 'machines' || s === 'commands' || s === 'events' || s === 'users';
}

export interface SettingsViewHandle {
  navUp: () => void;
  navDown: () => void;
  create: () => void;
  remove: () => void;
  save: () => void;
  show: (section: SettingsSection) => void;
}

interface Props {
  api: CncApi;
  controllerType: string;
  client: CncjsClient;
  connection: 'connecting' | 'open' | 'closed' | 'error';
  connectionError?: string;
  baud: number;
  onMessage: (msg: string) => void;
  onSectionChange?: (section: SettingsSection) => void;
  logs: string[];
  alarms: string[];
  onClearAlarms: () => void;
}

interface RecsState {
  machines: MachineRec[];
  commands: { id: string; name: string; cmd?: string }[];
  events: EventRec[];
  users: UserRec[];
}

const empty = (): RecsState => ({ machines: [], commands: [], events: [], users: [] });

const SettingsView = forwardRef<SettingsViewHandle, Props>(function SettingsView(
  { api, controllerType, client, connection, connectionError, baud, onMessage, onSectionChange, logs, alarms, onClearAlarms },
  ref,
) {
  const [section, setSection] = useState<SettingsSection>('machines');
  const [recs, setRecs] = useState<RecsState>(empty());
  const [cursor, setCursor] = useState(0);       // Zeilen-Cursor
  const [edit, setEdit] = useState<null | { id?: string; [k: string]: unknown }>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Ansichten melden ihre Umschaltung nach außen (App aktiviert/deaktiviert
  // die passenden Softkey-Reihen je Untermenü).
  useEffect(() => {
    onSectionChange?.(section);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setBusy(true);
      try {
        if (section === 'machines') {
          const v = await api.getMachines();
          if (!cancel) { setRecs((s) => ({ ...s, machines: v })); setCursor(0); deleteSelectedEdit(); }
        } else if (section === 'commands') {
          const v = await api.getCommands();
          if (!cancel) { setRecs((s) => ({ ...s, commands: v })); setCursor(0); deleteSelectedEdit(); }
        } else if (section === 'events') {
          const v = await api.getEvents();
          if (!cancel) { setRecs((s) => ({ ...s, events: v })); setCursor(0); deleteSelectedEdit(); }
        } else if (section === 'users') {
          const v = await api.getUsers();
          if (!cancel) { setRecs((s) => ({ ...s, users: v })); setCursor(0); deleteSelectedEdit(); }
        }
      } catch (e) {
        if (!cancel) { setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`); setRecs(empty()); }
      }
      if (!cancel) setBusy(false);
    })();
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const count = isRecordSection(section) ? (section === 'machines' ? recs.machines.length
    : section === 'commands' ? recs.commands.length
      : section === 'events' ? recs.events.length
        : recs.users.length) : 0;

  // Beim Cursor-Wechsel (oder nach Laden): Formular mit der gewählten Zeile füllen.
  useEffect(() => {
    const s = section;
    if (!isRecordSection(s)) { setEdit(null); return; }
    let rec: { id?: string; name?: string; [k: string]: unknown } | null = null;
    if (count > 0) {
      const i = Math.max(0, Math.min(cursor, count - 1));
      if (s === 'machines') {
        const r = recs.machines[i];
        rec = { id: r.id, name: r.name, xmin: r.limits?.xmin, xmax: r.limits?.xmax, ymin: r.limits?.ymin, ymax: r.limits?.ymax, zmin: r.limits?.zmin, zmax: r.limits?.zmax };
      } else if (s === 'commands') {
        const r = recs.commands[i];
        rec = { id: r.id, name: r.name, cmd: r.cmd ?? '' };
      } else if (s === 'events') {
        const r = recs.events[i];
        rec = { id: r.id, name: r.name, event: JSON.stringify(r.event?.payload ?? {}, null, 0), type: r.event?.type ?? '' };
      } else if (s === 'users') {
        const r = recs.users[i];
        rec = { id: r.id, name: r.name, enabled: r.enabled !== false, admin: !!r.admin, password: '' };
      }
    } else {
      rec = null;
    }
    setEdit(rec ? { ...rec } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, cursor, JSON.stringify(recs)]);

  const setField = (k: string, v: unknown) => {
    setEdit((e) => (e ? { ...e, [k]: v } : e));
  };
  function deleteSelectedEdit() { setEdit(null); }

  const refresh = async (nextCursor?: number) => {
    setBusy(true);
    try {
      if (section === 'machines') { const m = await api.getMachines(); setRecs((s0) => ({ ...s0, machines: m })); }
      else if (section === 'commands') { const c = await api.getCommands(); setRecs((s0) => ({ ...s0, commands: c })); }
      else if (section === 'events') { const ev = await api.getEvents(); setRecs((s0) => ({ ...s0, events: ev })); }
      else if (section === 'users') { const u = await api.getUsers(); setRecs((s0) => ({ ...s0, users: u })); }
      if (nextCursor != null) setCursor(nextCursor);
      setMsg(null);
    } catch (e) {
      setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  };

  useImperativeHandle(ref, () => ({
    navUp: () => setCursor((c) => Math.max(0, c - 1)),
    navDown: () => setCursor((c) => Math.min(Math.max(0, count - 1), c + 1)),
    create: () => {
      void (async () => {
        setBusy(true);
        try {
          if (section === 'machines') {
            await api.createMachine({ name: 'Maschine', limits: { xmin: 0, xmax: 0, ymin: 0, ymax: 0, zmin: 0, zmax: 0 } });
            await refresh((await api.getMachines()).length - 1);
          } else if (section === 'commands') {
            await api.createCommand({ category: '', name: 'Kommando', cmd: '' });
            await refresh((await api.getCommands()).length - 1);
          } else if (section === 'events') {
            await api.createEvent({ name: 'Ereignis', event: { payload: {} } });
            await refresh((await api.getEvents()).length - 1);
          } else if (section === 'users') {
            const body: { name: string; enabled: boolean; password: string } = { name: 'Benutzer', enabled: true, password: 'cncjs' };
            await api.createUser(body);
            await refresh((await api.getUsers()).length - 1);
            setMsg('Benutzer erstellt – Passwort cncjs, bitte ändern.');
          }
          onMessage?.('Eingetragen.');
        } catch (e) {
          setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
        }
        setBusy(false);
      })();
    },
    remove: () => {
      void (async () => {
        const id = edit?.id as string | undefined;
        if (!id) return;
        setBusy(true);
        try {
          if (section === 'machines') await api.deleteMachine(id);
          else if (section === 'commands') await api.deleteCommand(id);
          else if (section === 'events') await api.deleteEvent(id);
          else if (section === 'users') await api.deleteUser(id);
          await refresh(Math.max(0, cursor - 1));
          onMessage?.('Gelöscht.');
        } catch (e) {
          setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
        }
        setBusy(false);
      })();
    },
    save: () => {
      void (async () => {        const id = edit?.id as string | undefined;
        if (!id || !edit) return;
        setBusy(true);
        try {
          if (section === 'machines') {
            const lim = (k: string) => Number(edit[k]) || 0;
            await api.updateMachine(id, { name: String(edit.name ?? ''), limits: { xmin: lim('xmin'), xmax: lim('xmax'), ymin: lim('ymin'), ymax: lim('ymax'), zmin: lim('zmin'), zmax: lim('zmax') } });
          } else if (section === 'commands') {
            await api.updateCommand(id, { category: '', name: String(edit.name ?? ''), cmd: String(edit.cmd ?? '') });
          } else if (section === 'events') {
            let payload: unknown = {};
            try { payload = JSON.parse(String(edit.event ?? '{}')); } catch { throw new Error('Event-JSON ist ungültig'); }
            await api.updateEvent(id, { name: String(edit.name ?? ''), event: { payload, type: String(edit.type ?? '') } });
          } else if (section === 'users') {
            const body: { name?: string; enabled?: boolean; admin?: boolean; password?: string } = { name: String(edit.name ?? ''), enabled: edit.enabled !== false, admin: !!edit.admin };
            if (String(edit.password ?? '') !== '') body.password = String(edit.password);
            await api.updateUser(id, body);
          }
          await refresh(cursor);
          onMessage?.('Gespeichert.');
        } catch (e) {
          setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
        }
        setBusy(false);
      })();
    },
    show: (sec: SettingsSection) => { setSection(sec); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [section, cursor, count, edit, recs]);

  const cursorSafe = count > 0 ? Math.min(cursor, count - 1) : 0;

  return (
    <section className="panel settings-view">
      <div className="panel-head blue">
        <span>{SETTINGS_TITLES[section] ?? 'Einstellungen'}</span>
        {isRecordSection(section) && (
          <div className="set-tabs">
            {SETTINGS_SECTIONS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={tab.id === section ? 'btn set-tab selected' : 'btn set-tab'}
                onClick={() => { setSection(tab.id); }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="panel-body set-body">
        {section === 'allgemein' ? (
          <GeneralPanel />
        ) : section === 'system' ? (
          <SystemPanel client={client} connection={connection} connectionError={connectionError} baudrate={baud} controllerType={controllerType} />
        ) : section === 'speicher' ? (
          <StoragePanel />
        ) : section === 'log' ? (
          <div className="set-log">
            <LogPanel lines={logs} alarms={alarms} onClearAlarms={onClearAlarms} />
          </div>
        ) : (
          <>
            <div className="set-list">
              {busy && <div className="hint">Lade …</div>}
              {!busy && count === 0 && <div className="hint">Keine Einträge – „Neu“ rechts.</div>}
              {!busy && section === 'machines' && recs.machines.map((r, i) => (
                <button key={i} type="button" className={i === cursorSafe ? 'set-row selected' : 'set-row'}
                  onClick={() => setCursor(i)}>
                  <span className="set-name">{r.name || '—'}</span>
                  <span className="set-sub">
                    X {r.limits?.xmin ?? '—'}..{r.limits?.xmax ?? '—'} · Y {r.limits?.ymin ?? '—'}..{r.limits?.ymax ?? '—'} · Z {r.limits?.zmin ?? '—'}..{r.limits?.zmax ?? '—'}
                  </span>
                </button>
              ))}
              {!busy && section === 'commands' && recs.commands.map((r, i) => (
                <button key={i} type="button" className={i === cursorSafe ? 'set-row selected' : 'set-row'}
                  onClick={() => setCursor(i)}>
                  <span className="set-name">{r.name || '—'}</span>
                  <span className="set-sub">{r.cmd || '—'}</span>
                </button>
              ))}
              {!busy && section === 'events' && recs.events.map((r, i) => (
                <button key={i} type="button" className={i === cursorSafe ? 'set-row selected' : 'set-row'}
                  onClick={() => setCursor(i)}>
                  <span className="set-name">{r.name || '—'}</span>
                  <span className="set-sub">{r.event?.type || 'Ereignis'}</span>
                </button>
              ))}
              {!busy && section === 'users' && recs.users.map((r, i) => (
                <button key={i} type="button" className={i === cursorSafe ? 'set-row selected' : 'set-row'}
                  onClick={() => setCursor(i)}>
                  <span className="set-name">{r.name || '—'}</span>
                  <span className="set-sub">{r.enabled !== false ? 'aktiv' : 'gesperrt'}{r.admin ? ' · Admin' : ''}</span>
                </button>
              ))}
            </div>

            <div className="set-form">
              {!edit && <div className="hint">Keine Zeile ausgewählt.</div>}
              {section === 'machines' && edit && (
                <>
                  <label className="cam-field"><span>Name</span><input value={String(edit.name ?? '')} onChange={(e) => setField('name', e.target.value)} /></label>
                  <div className="set-grid">
                    <label className="cam-field"><span>X-min</span><input type="number" value={Number(edit.xmin ?? 0)} onChange={(e) => setField('xmin', Number(e.target.value))} /></label>
                    <label className="cam-field"><span>X-max</span><input type="number" value={Number(edit.xmax ?? 0)} onChange={(e) => setField('xmax', Number(e.target.value))} /></label>
                    <label className="cam-field"><span>Y-min</span><input type="number" value={Number(edit.ymin ?? 0)} onChange={(e) => setField('ymin', Number(e.target.value))} /></label>
                    <label className="cam-field"><span>Y-max</span><input type="number" value={Number(edit.ymax ?? 0)} onChange={(e) => setField('ymax', Number(e.target.value))} /></label>
                    <label className="cam-field"><span>Z-min</span><input type="number" value={Number(edit.zmin ?? 0)} onChange={(e) => setField('zmin', Number(e.target.value))} /></label>
                    <label className="cam-field"><span>Z-max</span><input type="number" value={Number(edit.zmax ?? 0)} onChange={(e) => setField('zmax', Number(e.target.value))} /></label>
                  </div>
                </>
              )}
              {section === 'commands' && edit && (
                <>
                  <label className="cam-field"><span>Name</span><input value={String(edit.name ?? '')} onChange={(e) => setField('name', e.target.value)} /></label>
                  <label className="cam-field"><span>Kommando</span><textarea className="set-cmd" value={String(edit.cmd ?? '')} onChange={(e) => setField('cmd', e.target.value)} /></label>
                </>
              )}
              {section === 'events' && edit && (
                <>
                  <label className="cam-field"><span>Name</span><input value={String(edit.name ?? '')} onChange={(e) => setField('name', e.target.value)} /></label>
                  <label className="cam-field"><span>Event-Typ</span><input value={String(edit.type ?? '')} onChange={(e) => setField('type', e.target.value)} placeholder="z. B. start" /></label>
                  <label className="cam-field"><span>Payload (JSON)</span><textarea className="set-cmd" value={String(edit.event ?? '')} onChange={(e) => setField('event', e.target.value)} /></label>
                </>
              )}
              {section === 'users' && edit && (
                <>
                  <label className="cam-field"><span>Name</span><input value={String(edit.name ?? '')} onChange={(e) => setField('name', e.target.value)} /></label>
                  <label className="cam-field"><span>Passwort (leer = unverändert)</span><input type="password" value={String(edit.password ?? '')} onChange={(e) => setField('password', e.target.value)} /></label>
                  <label className="set-check"><input type="checkbox" checked={edit.enabled !== false} onChange={(e) => setField('enabled', e.target.checked)} /><span>Aktiv</span></label>
                  <label className="set-check"><input type="checkbox" checked={!!edit.admin} onChange={(e) => setField('admin', e.target.checked)} /><span>Admin</span></label>
                </>
              )}
              {msg && <div className="cam-message">{msg}</div>}
            </div>
          </>
        )}
      </div>
    </section>
  );
});

export default SettingsView;
