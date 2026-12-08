import { useCallback, useEffect, useState } from 'react';
import { helperGet, helperPost, type MountEntry } from '../lib/helper';

// Speicher: Netzlaufwerke mounten (CIFS/SMB oder NFS).
// Konfiguration und Ausführung macht der cncjs-pro System-Helper auf dem
// Pi (mount/fstab; die Zugangsdatei liegt 0600 geschützt in /etc/cncjs-pro).
export default function StoragePanel() {
  const [mounts, setMounts] = useState<MountEntry[] | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Formular (neues Laufwerk)
  const [type, setType] = useState<'cifs' | 'nfs'>('cifs');
  const [remote, setRemote] = useState('');
  const [path, setPath] = useState('');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [boot, setBoot] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const d = await helperGet<{ mounts: MountEntry[] }>('/api/mounts');
      setMounts(d.mounts ?? []);
      setMsg('');
    } catch (e) {
      setMounts(null);
      setMsg(`System-Helper nicht erreichbar (${e instanceof Error ? e.message : String(e)})`);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const action = async (ep: string, body: unknown, ok: string) => {
    setBusy(true);
    try {
      await helperPost(`/api/mounts/${ep}`, body);
      setMsg(ok);
      await refresh();
    } catch (e) {
      setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!remote || !path) {
      setMsg('Server und lokalen Pfad angeben.');
      return;
    }
    await action('mount', { type, remote, path, user, pass, boot: boot, create: true }, 'Laufwerk eingehängt und gespeichert.');
    setPass('');
  };

  return (
    <div className="set-page">
      <div className="set-card">
        <h3>Netzlaufwerke</h3>
        {mounts && mounts.length > 0 && (
          <div className="set-list">
            {mounts.map((m) => (
              <div key={m.id} className="mount-row">
                <div>
                  <div className="set-name">
                    {m.remote} → {m.path}
                  </div>
                  <div className="set-sub">
                    {m.type.toUpperCase()}
                    {m.boot ? ' · beim Start' : ''} ·{' '}
                    <span className={m.mounted ? 'ok-text' : 'muted-text'}>{m.mounted ? 'eingehängt' : 'nicht eingehängt'}</span>
                    {m.error ? ` · ${m.error}` : ''}
                  </div>
                </div>
                {!m.mounted && (
                  <button type="button" className="btn btn-small" disabled={busy} onClick={() => void action('mount', { id: m.id }, 'Eingehängt.')}>
                    Mounten
                  </button>
                )}
                {m.mounted && (
                  <button type="button" className="btn btn-small" disabled={busy} onClick={() => void action('unmount', { id: m.id }, 'Ausgehängt.')}>
                    Aushängen
                  </button>
                )}
                <button type="button" className="btn btn-small btn-stop" disabled={busy} onClick={() => void action('remove', { id: m.id }, 'Entfernt.')}>
                  Entfernen
                </button>
              </div>
            ))}
          </div>
        )}
        {mounts && mounts.length === 0 && <div className="hint">Noch keine Netzlaufwerke eingerichtet.</div>}
        {msg && <div className="cam-message">{msg}</div>}
      </div>

      <div className="set-card">
        <h3>Neues Laufwerk</h3>
        <div className="opt-row">
          <select className="cam-select" value={type} onChange={(e) => setType(e.target.value as 'cifs' | 'nfs')}>
            <option value="cifs">SMB/CIFS (Windows/NAS)</option>
            <option value="nfs">NFS (Linux-Server)</option>
          </select>
          <input
            className="cam-input"
            style={{ flex: 2, minWidth: 220 }}
            value={remote}
            placeholder={type === 'cifs' ? '//192.168.1.50/share' : '192.168.1.50:/export'}
            onChange={(e) => setRemote(e.target.value)}
          />
          <input
            className="cam-input"
            style={{ flex: 1, minWidth: 160 }}
            value={path}
            placeholder="/media/share"
            onChange={(e) => setPath(e.target.value)}
          />
        </div>
        {type === 'cifs' && (
          <div className="opt-row">
            <input className="cam-input" style={{ flex: 1, minWidth: 140 }} value={user} placeholder="Benutzer" onChange={(e) => setUser(e.target.value)} />
            <input
              className="cam-input"
              style={{ flex: 1, minWidth: 140 }}
              type="password"
              value={pass}
              placeholder="Passwort"
              onChange={(e) => setPass(e.target.value)}
            />
          </div>
        )}
        <div className="opt-row">
          <label className="set-check">
            <input type="checkbox" checked={boot} onChange={(e) => setBoot(e.target.checked)} />
            <span>Beim Start automatisch einhängen</span>
          </label>
        </div>
        <button type="button" className="btn btn-go" disabled={busy} onClick={() => void add()}>
          Einhängen
        </button>
        <div className="hint">Lokaler Pfad wird angelegt; die Zugangsdatei liegt geschützt im System (0600).</div>
      </div>
    </div>
  );
}
