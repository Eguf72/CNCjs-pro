import { useEffect, useState } from 'react';
import type { ConnectionState, GrblStatus } from '../lib/types';

interface Props {
  connection: ConnectionState;
  status: GrblStatus | null;
  controllerType: string;
  portPath: string;
  runMode: string;
}

export default function Header({ connection, status, controllerType, portPath, runMode }: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const connLabel =
    connection === 'open' ? 'Verbunden'
    : connection === 'connecting' ? 'Verbinde …'
    : connection === 'error' ? 'Fehler'
    : 'Getrennt';
  const dotClass = connection === 'open' ? 'dot-ok' : connection === 'error' ? 'dot-err' : 'dot-warn';
  const stateLabel = status?.status ? String(status.status).toUpperCase() : '—';

  const time = now.toLocaleTimeString('de-DE');

  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className={`mode-chip ${runMode === 'single' ? 'active' : ''}`}>
          {runMode === 'single' ? 'EINZEL' : 'AUTO'}
        </span>
        <span className="brand">CNC<span>js</span>-pro</span>
      </div>
      <div className="topbar-right">
        <span className={`conn ${dotClass}`}><span className="dot" />{connLabel}</span>
        <span className="topbar-item"><label>Zustand</label><b>{stateLabel}</b></span>
        <span className="topbar-item"><label>Controller</label><b>{controllerType}</b></span>
        <span className="topbar-item"><label>Port</label><b>{portPath || 'Standard'}</b></span>
        <span className="topbar-clock">{time}</span>
      </div>
    </header>
  );
}
