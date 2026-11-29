import { useState } from 'react';
import type { CncjsClient } from '../lib/cncjs-client';
import type { Axis, GrblStatus } from '../lib/types';
import HoldButton from './HoldButton';

const STEPS = [0.01, 0.1, 1, 5, 10, 50];

interface Props {
  client: CncjsClient;
  status: GrblStatus | null;
}

export default function JogPanel({ client, status }: Props) {
  const [step, setStep] = useState(1);
  const [feed, setFeed] = useState(3000);

  const move = (axis: Axis, sign: 1 | -1) => () =>
    client.jogAxis(axis, step * sign, { feed, type: 'move' });
  const zero = (axis: Axis) => () => client.sendMdi(`G92 ${axis.toUpperCase()}0`);

  return (
    <div className="jog">
      <div className="jog-steps">
        {STEPS.map((s) => (
          <button key={s} type="button" className={s === step ? 'seg-btn active' : 'seg-btn'} onClick={() => setStep(s)}>
            {s}
          </button>
        ))}
      </div>

      <div className="jog-body">
        <div className="dpad">
          <span />
          <HoldButton className="jog-btn" onFire={move('y', 1)}>Y+</HoldButton>
          <span />
          <HoldButton className="jog-btn" onFire={move('x', -1)}>X−</HoldButton>
          <span />
          <HoldButton className="jog-btn" onFire={move('x', 1)}>X+</HoldButton>
          <span />
          <HoldButton className="jog-btn" onFire={move('y', -1)}>Y−</HoldButton>
          <span />
        </div>
        <div className="jog-z">
          <HoldButton className="jog-btn" onFire={move('z', 1)}>Z+</HoldButton>
          <HoldButton className="jog-btn" onFire={move('z', -1)}>Z−</HoldButton>
        </div>
      </div>

      <div className="jog-row">
        <label htmlFor="jog-feed">Feed</label>
        <input
          id="jog-feed"
          type="number"
          min={0}
          step={100}
          value={feed}
          onChange={(e) => setFeed(Number(e.target.value))}
        />
      </div>

      <div className="jog-actions">
        <button type="button" className="btn" onClick={() => client.sendMdi('G28')}>Homing (G28)</button>
        <div className="zero-group">
          <button type="button" className="btn" onClick={zero('x')}>Zero X</button>
          <button type="button" className="btn" onClick={zero('y')}>Zero Y</button>
          <button type="button" className="btn" onClick={zero('z')}>Zero Z</button>
        </div>
      </div>

      {status?.status === 'home' && <div className="hint">Homing läuft …</div>}
    </div>
  );
}
