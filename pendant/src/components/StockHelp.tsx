import type { CamStock } from '../lib/cam';

// Rohteil-Hilfsdarstellung im Stil der Zyklus-Hilfe:
// Draufsicht (X/Y) mit X-min/X-max/Y-min/Y-max und Schnitt (X/Z) mit
// Z-min/Z-max – Beschriftungen außerhalb, schematisch (keine Live-Abhängigkeit).

export default function StockHelp({ stock }: { stock: CamStock }) {
  const W = Math.max(10, stock.xMax - stock.xMin);
  const H = Math.max(10, stock.yMax - stock.yMin);
  const T = Math.max(1, stock.zMax - stock.zMin);

  // Draufsicht
  const s = Math.min(900 / W, 300 / H, 240 / T);   // einheitliche Skalierung
  const ox1 = (1040 - W * s) / 2;
  const oy1 = 110;
  const P1 = (x: number, y: number): [number, number] => [ox1 + x * s, oy1 + y * s];
  // Schnitt
  const ox2 = (1040 - W * s) / 2;
  const oy2 = 660;
  const P2 = (x: number, z: number): [number, number] => [ox2 + x * s, oy2 - z * s];

  const labels: { t: [number, number]; text: string; anchor: 'start' | 'middle' | 'end' }[] = [];
  const lines: JSX.Element[] = [];

  const leader = (label: string, from: [number, number], to: [number, number], anchor: 'start' | 'middle' | 'end') => {
    lines.push(
      <line key={`l${label}`} x1={from[0]} y1={from[1]} x2={to[0] + (to[0] > from[0] ? -8 : to[0] < from[0] ? 8 : 0)} y2={to[1] + (to[1] > from[1] ? -8 : to[1] < from[1] ? 8 : 0)} stroke="#6d87a8" strokeWidth={0.8} />,
    );
    labels.push({ t: to, text: label, anchor });
  };

  // Draufsicht-Kanten beschriften
  const leftMid = P1(0, H / 2);
  leader('X-min', leftMid, [leftMid[0] - 120, leftMid[1]], 'end');
  const rightMid = P1(W, H / 2);
  leader('X-max', rightMid, [rightMid[0] + 120, rightMid[1]], 'start');
  const botMid = P1(W / 2, H);
  leader('Y-min', botMid, [botMid[0], botMid[1] + 46], 'middle');
  const topMid = P1(W / 2, 0);
  leader('Y-max', topMid, [topMid[0], topMid[1] - 32], 'middle');

  // Schnitt-Kanten
  const sTop = P2(W / 2, 0);
  leader('Z-max', sTop, [sTop[0], sTop[1] - 26], 'middle');
  const sBot = P2(W / 2, -T);
  leader('Z-min', sBot, [sBot[0], sBot[1] + 40], 'middle');

  return (
    <svg viewBox="0 0 1040 800" preserveAspectRatio="xMidYMid meet" className="cycle-help-svg">
      <text x={16} y={30} fontSize={13} fill="#8fa3bd">Draufsicht (X/Y)</text>
      <rect x={leftMid[0]} y={topMid[1]} width={rightMid[0] - leftMid[0]} height={botMid[1] - topMid[1]} fill="#6f9bd8" stroke="#0d1b2e" strokeWidth={0.9} />

      <line x1={16} y1={560} x2={1024} y2={560} stroke="#1f2a36" strokeWidth={1} />
      <text x={16} y={600} fontSize={13} fill="#8fa3bd">Schnitt (X/Z)</text>
      <rect x={P2(0, 0)[0]} y={sTop[1]} width={P2(W, 0)[0] - P2(0, 0)[0]} height={sBot[1] - sTop[1]} fill="#3a5478" stroke="#12304e" strokeWidth={0.9} />

      <g>{lines}</g>
      {labels.map((l, i) => (
        <text key={i} x={l.t[0]} y={l.t[1]} fontSize={13} fill="#cfe0f5" textAnchor={l.anchor}>{l.text}</text>
      ))}
    </svg>
  );
}
