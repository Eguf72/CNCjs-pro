import type { CncjsClient } from '../lib/cncjs-client';

export default function CoolantPanel({ client }: { client: CncjsClient }) {
  return (
    <div className="coolant">
      <button type="button" className="btn btn-go" onClick={() => client.sendMdi('M8')}>
        Kühlung ein (M8)
      </button>
      <button type="button" className="btn" onClick={() => client.sendMdi('M9')}>
        Kühlung aus (M9)
      </button>
    </div>
  );
}
