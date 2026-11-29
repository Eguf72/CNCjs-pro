import { useRef } from 'react';
import type { CamOp, CamStock } from '../lib/cam';

// Zyklus-Hilfe im Stil eines SiNUMLERIK-Zyklusbilds (eigene Umsetzung):
// – zwei 2D-Darstellungen (Draufsicht + Schnitt) mit festem Schemamaßstab;
//   sie zeigen nur, WELCHE Parameter gemeint sind – keine Live-Werte.
// – Sämtliche Beschriftungen liegen AUSSEN an der Rohteildarstellung; die
//   Maßlinien werden dafür verlängert (Hilfslinien zur Geometrie).
// – Klick in die Draufsicht setzt Zentrum X/Y proportional zur Rohteilbox.

export interface CycleHelpProps {
  op: CamOp;
  stock: CamStock;
  onPick?: (x: number, y: number) => void;
}

type Pt = [number, number];
interface Dim {
  a: Pt; b: Pt;
  label: string;
  t: Pt;
  anchor?: 'start' | 'middle' | 'end';
  arrows?: 'both' | 'end' | 'start' | 'none';
}

const RED = '#ff5d5d';
const TOP = '#6f9bd8';
const CUT = '#9fe3d2';
const ISLAND = '#35d08f';
const GUIDE = '#6d87a8';
const DEEP = '#4d6fa8';

// Feste Schemawerte (unabhängig von der Eingabe)
const SW = 100, SH = 70, THI = 24;
const CX = 50, CY = 35;
const S_DEPTH = 10, S_STEP = 3, S_FSTOCK = 2, S_REST = 2, S_PITCH = 1.5, S_RT = 5;

export default function CycleHelp({ op, stock, onPick }: CycleHelpProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Draufsicht oben
  const s = Math.max(0.15, Math.min(6, 500 / SW, 300 / SH, 150 / THI));
  const ox1 = (1040 - SW * s) / 2;
  const oy1 = 70;
  const P1 = (x: number, y: number): Pt => [ox1 + x * s, oy1 + y * s];
  // Schnitt unten (gleicher Maßstab)
  const ox2 = (1040 - SW * s) / 2;
  const oy2 = 630;
  const P2 = (x: number, z: number): Pt => [ox2 + x * s, oy2 - z * s];

  const dims: Dim[] = [];
  const guides: JSX.Element[] = [];
  const topShapes: JSX.Element[] = [];
  const sectionShapes: JSX.Element[] = [];

  const rect2 = (p: (x: number, y: number) => Pt, x0: number, y0: number, x1: number, y1: number, fill: string, dashed = false) => (
    <path
      d={`M${p(x0, y0)[0]},${p(x0, y0)[1]} L${p(x1, y0)[0]},${p(x1, y0)[1]} L${p(x1, y1)[0]},${p(x1, y1)[1]} L${p(x0, y1)[0]},${p(x0, y1)[1]} Z`}
      fill={fill}
      stroke="#34506e"
      strokeWidth={dashed ? 0.7 : 0.9}
      strokeDasharray={dashed ? '3 3' : undefined}
    />
  );

  const circleTop = (ccx: number, ccy: number, r: number) => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      pts.push(P1(ccx + r * Math.cos(t), ccy + r * Math.sin(t)));
    }
    return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ' Z';
  };

  // --- Beschriftungshelfer (Maßlinien außerhalb des Rohteils) ---

  // Maßlinie unterhalb des Rohteils, Hilfslinien von der Geometrie nach unten
  const pushDimBelow = (label: string, x0: number, x1: number, featY: number) => {
    const yl = SH + 16;
    guides.push(
      <line key={`ex${label}l`} x1={P1(x0, featY)[0]} y1={P1(x0, featY)[1]} x2={P1(x0, yl)[0]} y2={P1(x0, yl)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
      <line key={`ex${label}r`} x1={P1(x1, featY)[0]} y1={P1(x1, featY)[1]} x2={P1(x1, yl)[0]} y2={P1(x1, yl)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
    );
    const a = P1(x0, yl); const b = P1(x1, yl);
    dims.push({ a, b, label, t: [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 18], anchor: 'middle' });
  };

  // Maßlinie rechts des Rohteils, Hilfslinien von der Geometrie nach rechts
  const pushDimRight = (label: string, y0: number, y1: number, featX: number) => {
    const xl = SW + 16;
    guides.push(
      <line key={`ex${label}t`} x1={P1(featX, y0)[0]} y1={P1(featX, y0)[1]} x2={P1(xl, y0)[0]} y2={P1(xl, y0)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
      <line key={`ex${label}b`} x1={P1(featX, y1)[0]} y1={P1(featX, y1)[1]} x2={P1(xl, y1)[0]} y2={P1(xl, y1)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
    );
    const a = P1(xl, y0); const b = P1(xl, y1);
    dims.push({ a, b, label, t: [Math.max(a[0], b[0]) + 18, (a[1] + b[1]) / 2 + 4], anchor: 'start' });
  };

  // Maßlinie oberhalb des Rohteils, Hilfslinien von der Geometrie nach oben
  const pushDimAbove = (label: string, x0: number, x1: number, featY: number) => {
    const yl = -14;
    guides.push(
      <line key={`ex${label}l`} x1={P1(x0, featY)[0]} y1={P1(x0, featY)[1]} x2={P1(x0, yl)[0]} y2={P1(x0, yl)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
      <line key={`ex${label}r`} x1={P1(x1, featY)[0]} y1={P1(x1, featY)[1]} x2={P1(x1, yl)[0]} y2={P1(x1, yl)[1]} stroke={GUIDE} strokeWidth={0.7} strokeDasharray="2 2" />,
    );
    const a = P1(x0, yl); const b = P1(x1, yl);
    dims.push({ a, b, label, t: [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 12], anchor: 'middle' });
  };

  // Beschriftung außerhalb mit Hinweislinie (Leader) zur Geometrie
  const pushLeaderLabel = (label: string, feat: Pt, labelPt: Pt) => {
    guides.push(
      <line key={`ld${label}`} x1={feat[0]} y1={feat[1]} x2={labelPt[0] + (labelPt[0] > feat[0] ? -6 : 6)} y2={labelPt[1] + (labelPt[1] > feat[1] ? -8 : 8)} stroke={GUIDE} strokeWidth={0.8} />,
    );
    dims.push({ a: feat, b: feat, label, t: labelPt, anchor: labelPt[0] > feat[0] ? 'start' : 'end', arrows: 'none' });
  };

  // --- Basis
  topShapes.push(rect2(P1, 0, 0, SW, SH, TOP));
  sectionShapes.push(rect2(P2, 0, 0, SW, -THI, '#3a5478'));

  const pushPassLines = () => {
    const passes = Math.ceil(S_DEPTH / S_STEP);
    for (let k = 1; k < Math.min(passes, 4); k++) {
      const z = -k * S_STEP;
      guides.push(
        <line key={`pl${k}`} x1={P2(0, z)[0]} y1={P2(0, z)[1]} x2={P2(SW, z)[0]} y2={P2(SW, z)[1]} stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.7} />,
      );
    }
    const a = P2(SW * 0.06, 0); const b = P2(SW * 0.06, -S_STEP);
    dims.push({ a, b, label: 'Schrittiefe', t: [a[0] - 24, (a[1] + b[1]) / 2], anchor: 'end' });
  };

  const pushEndDepth = () => {
    const xe = SW * 0.92;
    const a = P2(xe, 0); const b = P2(xe, -S_DEPTH);
    dims.push({ a, b, label: 'Endtiefe', t: [P2(SW, 0)[0] + 26, (a[1] + b[1]) / 2], anchor: 'start' });
  };

  const pushCenterLabels = () => {
    // An den zugehörigen Maßlinien, aber außerhalb des Rohteils
    const ax = P1(0, CY);
    dims.push({ a: ax, b: P1(CX, CY), label: 'Zentrum X', t: [ax[0] - 16, ax[1] + 4], anchor: 'end', arrows: 'end' });
    const ay = P1(CX, SH);
    dims.push({ a: ay, b: P1(CX, CY), label: 'Zentrum Y', t: [ay[0], ay[1] + 30], anchor: 'middle', arrows: 'end' });
  };

  const pushSideStock = (wallX: number, roughX: number) => {
    guides.push(
      <line key="ss" x1={P2(roughX, 0)[0]} y1={P2(roughX, 0)[1]} x2={P2(roughX, -S_DEPTH)[0]} y2={P2(roughX, -S_DEPTH)[1]} stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.8} />,
    );
    const a = P2(roughX, -S_DEPTH * 0.7); const b = P2(wallX, -S_DEPTH * 0.7);
    dims.push({ a, b, label: 'Schlichtmaß', t: [P2(SW, 0)[0] + 26, (a[1] + b[1]) / 2 + 34], anchor: 'start' });
  };

  const pushStockDims = () => {
    pushDimBelow('Rohteil Breite', 0, SW, 0);
    const tr = P1(SW, 0);
    dims.push({ a: [tr[0] + 22, tr[1]], b: [P1(SW, SH)[0] + 22, P1(SW, SH)[1]], label: 'Rohteil Höhe', t: [tr[0] + 30, tr[1] + 4], anchor: 'start' });
  };

  switch (op.type) {
    case 'circlePocket': {
      const Rd = 18;
      topShapes.push(<path key="pk" d={circleTop(CX, CY, Rd)} fill={CUT} stroke="#34506e" strokeWidth={0.8} />);
      if (S_FSTOCK > 0) topShapes.push(<path key="pkr" d={circleTop(CX, CY, Math.max(0.5, Rd - S_FSTOCK))} fill="none" stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.8} />);
      pushDimBelow('Durchmesser', CX - Rd, CX + Rd, CY);
      if (S_FSTOCK > 0) {
        const th = (-35 * Math.PI) / 180;
        const a = P1(CX + (Rd - S_FSTOCK) * Math.cos(th), CY + (Rd - S_FSTOCK) * Math.sin(th));
        const b = P1(CX + Rd * Math.cos(th), CY + Rd * Math.sin(th));
        dims.push({ a, b, label: '', t: [0, 0], anchor: 'middle', arrows: 'both' });
        pushLeaderLabel('Schlichtmaß', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [P1(SW, 0)[0] - 96, P1(0, -6)[1] + 6]);
      }
      sectionShapes.push(rect2(P2, CX - Rd, 0, CX + Rd, -S_DEPTH, CUT));
      pushSideStock(CX + Rd, CX + Rd - S_FSTOCK);
      sectionShapes.push(<line key="wl" x1={P2(CX - Rd, 0)[0]} y1={P2(CX - Rd, 0)[1]} x2={P2(CX + Rd, 0)[0]} y2={P2(CX + Rd, 0)[1]} stroke="#34506e" strokeWidth={0.9} />);
      pushPassLines();
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'rectPocket':
    case 'faceMilling': {
      const W = 44, H = 30;
      const x0 = CX - W / 2, y0 = CY - H / 2, x1 = CX + W / 2, y1 = CY + H / 2;
      topShapes.push(rect2(P1, x0, y0, x1, y1, CUT));
      if (S_FSTOCK > 0) topShapes.push(rect2(P1, x0 + S_FSTOCK, y0 + S_FSTOCK, x1 - S_FSTOCK, y1 - S_FSTOCK, 'none', true));
      pushDimBelow('Breite (X)', x0, x1, y1);
      pushDimRight('Höhe (Y)', y0, y1, x1);
      sectionShapes.push(rect2(P2, x0, 0, x1, -S_DEPTH, CUT));
      pushSideStock(x1, x1 - S_FSTOCK);
      sectionShapes.push(<line key="wl" x1={P2(x0, 0)[0]} y1={P2(x0, 0)[1]} x2={P2(x1, 0)[0]} y2={P2(x1, 0)[1]} stroke="#34506e" strokeWidth={0.9} />);
      pushPassLines();
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'circleIsland': {
      const Ri = 11, clr = 18;
      topShapes.push(<path key="clr" d={circleTop(CX, CY, clr)} fill={CUT} stroke="#34506e" strokeWidth={0.8} />);
      topShapes.push(<path key="isl" d={circleTop(CX, CY, Ri)} fill={TOP} stroke={ISLAND} strokeWidth={1.4} />);
      pushDimAbove('Insel-Ø', CX - Ri, CX + Ri, CY - Ri);
      pushStockDims();
      sectionShapes.push(rect2(P2, CX - clr, 0, CX - Ri, -S_DEPTH, CUT));
      sectionShapes.push(rect2(P2, CX + Ri, 0, CX + clr, -S_DEPTH, CUT));
      sectionShapes.push(rect2(P2, CX - Ri, 0, CX + Ri, -THI, DEEP));
      pushSideStock(CX + Ri, CX + Ri + S_FSTOCK);
      pushPassLines();
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'rectIsland': {
      const W = 28, H = 20, cl = 7;
      const x0 = CX - W / 2, y0 = CY - H / 2, x1 = CX + W / 2, y1 = CY + H / 2;
      topShapes.push(rect2(P1, x0 - cl, y0 - cl, x1 + cl, y1 + cl, CUT));
      topShapes.push(rect2(P1, x0, y0, x1, y1, TOP));
      topShapes.push(<rect key="islo" x={P1(x0, y0)[0]} y={P1(x0, y0)[1]} width={(x1 - x0) * s} height={(y1 - y0) * s} fill="none" stroke={ISLAND} strokeWidth={1.4} />);
      pushDimAbove('Insel Breite', x0, x1, y0);
      pushDimRight('Insel Höhe', y0, y1, x1);
      pushStockDims();
      sectionShapes.push(rect2(P2, x0 - cl, 0, x0, -S_DEPTH, CUT));
      sectionShapes.push(rect2(P2, x1, 0, x1 + cl, -S_DEPTH, CUT));
      sectionShapes.push(rect2(P2, x0, 0, x1, -THI, DEEP));
      pushSideStock(x1, x1 + S_FSTOCK);
      pushPassLines();
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'contour':
    case 'contourOutside':
    case 'contourInside': {
      const inside = (op.side ?? 'outside') !== 'outside';
      const kindRect = (op.contourKind ?? 'rect') !== 'circle';
      const off = S_RT + S_REST;
      if (kindRect) {
        const W = 64, H = 44;
        const x0 = CX - W / 2, y0 = CY - H / 2, x1 = CX + W / 2, y1 = CY + H / 2;
        topShapes.push(<rect key="ct" x={P1(x0, y0)[0]} y={P1(x0, y0)[1]} width={(x1 - x0) * s} height={(y1 - y0) * s} fill="none" stroke="#8fdcff" strokeWidth={1.6} />);
        const o0 = inside ? x0 + off : x0 - off;
        const o1 = inside ? x1 - off : x1 + off;
        guides.push(<rect key="cto" x={P1(o0, inside ? y0 + off : y0 - off)[0]} y={P1(o0, inside ? y0 + off : y0 - off)[1]} width={(o1 - o0) * s} height={(y1 - y0 + 2 * (inside ? off : -off)) * s} fill="none" stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.8} />);
        pushDimBelow('Breite', x0, x1, y1);
        if (S_REST > 0) {
          const m = P1((o1 + x1) / 2, CY);
          pushLeaderLabel('Reststock', m, [P1(SW, 0)[0] + 40, P1(0, CY)[1] - 60]);
        }
        const pathX = inside ? x1 - off : x1 + off;
        sectionShapes.push(rect2(P2, Math.max(0, pathX - S_RT), 0, Math.min(SW, pathX + S_RT), -S_DEPTH, CUT));
      } else {
        const Rd = 22;
        topShapes.push(<path key="ct" d={circleTop(CX, CY, Rd)} fill="none" stroke="#8fdcff" strokeWidth={1.6} />);
        guides.push(<path key="cto" d={circleTop(CX, CY, inside ? Rd - off : Rd + off)} fill="none" stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.8} />);
        pushDimBelow('Durchmesser', CX - Rd, CX + Rd, CY);
        if (S_REST > 0) {
          const m = P1(CX + Rd + (inside ? -off : off) / 2, CY);
          pushLeaderLabel('Reststock', m, [P1(SW, 0)[0] + 40, P1(0, CY)[1] - 60]);
        }
        const pathX = CX + Rd + (inside ? -off : off);
        sectionShapes.push(rect2(P2, Math.max(0, pathX - S_RT), 0, Math.min(SW, pathX + S_RT), -S_DEPTH, CUT));
      }
      pushPassLines();
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'drill':
    case 'drillPattern':
    case 'drillCircle': {
      const holes: [number, number][] = [];
      if (op.type === 'drill') {
        holes.push([CX, CY]);
        pushDimBelow('Werkzeug-Ø', CX - S_RT, CX + S_RT, CY);
      } else if (op.type === 'drillCircle' || (op.type === 'drillPattern' && (op.pattern ?? 'grid') === 'bolt')) {
        const R = 22, n = 6;
        for (let i = 0; i < n; i++) {
          const t = (i / n) * Math.PI * 2;
          holes.push([CX + R * Math.cos(t), CY + R * Math.sin(t)]);
        }
        guides.push(<path key="bc" d={circleTop(CX, CY, R)} fill="none" stroke={GUIDE} strokeDasharray="3 3" strokeWidth={0.8} />);
        pushDimBelow('Bohrkreis-Ø', CX - R, CX + R, CY);
        dims.push({ a: P1(CX + R, CY), b: P1(CX + R, CY), label: 'Anzahl', t: [P1(SW, 0)[0] + 24, P1(CX, CY)[1]], anchor: 'start', arrows: 'none' });
      } else {
        const cols = 3, rows = 2, sx = 24, sy = 18;
        for (let r0 = 0; r0 < rows; r0++) for (let c0 = 0; c0 < cols; c0++) holes.push([CX + (c0 - (cols - 1) / 2) * sx, CY + (r0 - (rows - 1) / 2) * sy]);
        pushDimBelow('Abstand X', CX, CX + sx, CY + sy / 2);
        pushDimRight('Abstand Y', CY - sy / 2, CY + sy / 2, CX + sx / 2);
      }
      topShapes.push(
        <g key="holes">
          {holes.map((h, i) => (
            <circle key={i} cx={P1(h[0], h[1])[0]} cy={P1(h[0], h[1])[1]} r={S_RT * s * 0.8} fill="#0d1b2e" stroke="#34506e" strokeWidth={0.7} />
          ))}
        </g>,
      );
      sectionShapes.push(
        <g key="cols">
          {holes.map((h, i) => (
            <line key={i} x1={P2(h[0], 0)[0]} y1={P2(h[0], 0)[1]} x2={P2(h[0], -S_DEPTH)[0]} y2={P2(h[0], -S_DEPTH)[1]} stroke="#0d1b2e" strokeWidth={Math.max(1.2, S_RT * s)} />
          ))}
        </g>,
      );
      pushEndDepth();
      pushCenterLabels();
      break;
    }
    case 'threadMilling': {
      const Rd = 15;
      topShapes.push(<path key="th" d={circleTop(CX, CY, Rd)} fill="none" stroke="#8fdcff" strokeWidth={1.6} />);
      guides.push(<path key="thr" d={circleTop(CX, CY, Rd - 1)} fill="none" stroke={GUIDE} strokeDasharray="2 2" strokeWidth={0.8} />);
      pushDimBelow('Durchmesser', CX - Rd, CX + Rd, CY);
      sectionShapes.push(rect2(P2, CX - S_RT, 0, CX + S_RT, -S_DEPTH, 'none', true));
      const a = P2(CX, 0); const b = P2(CX, -S_PITCH);
      dims.push({ a, b, label: 'Steigung', t: [P2(CX, -THI)[0], P2(CX, -THI)[1] + 30], anchor: 'middle' });
      pushEndDepth();
      pushCenterLabels();
      break;
    }
  }

  const vb = `0 0 1040 800`;

  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPick || !svgRef.current) return;
    const svg = svgRef.current;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    const ux = p.x, uy = p.y;
    // Nur Draufsicht-Bereich auswerten (proportional zum Rohteil)
    if (uy < oy1 || uy > oy1 + SH * s) return;
    onPick(
      stock.xMin + ((ux - ox1) / (SW * s)) * (stock.xMax - stock.xMin),
      stock.yMin + ((uy - oy1) / (SH * s)) * (stock.yMax - stock.yMin),
    );
  };

  return (
    <svg ref={svgRef} viewBox={vb} preserveAspectRatio="xMidYMid meet" onClick={onClick} className="cycle-help-svg">
      <defs>
        <marker id="cha" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
          <path d="M0.5,0.5 L6.5,3.5 L0.5,6.5" fill="none" stroke={RED} strokeWidth={1} />
        </marker>
      </defs>

      {/* Draufsicht */}
      <text x={16} y={30} fontSize={13} fill="#8fa3bd">Draufsicht (X/Y)</text>
      <g>{topShapes}</g>

      {/* Schnitt */}
      <line x1={16} y1={560} x2={1024} y2={560} stroke="#1f2a36" strokeWidth={1} />
      <text x={16} y={600} fontSize={13} fill="#8fa3bd">Schnitt (X/Z)</text>
      <g>{sectionShapes}</g>

      <g>{guides}</g>
      {dims.map((d, i) => (
        <g key={`d${i}`}>
          {d.arrows !== 'none' && !(d.a[0] === d.b[0] && d.a[1] === d.b[1]) && (
            <line
              x1={d.a[0]} y1={d.a[1]} x2={d.b[0]} y2={d.b[1]}
              stroke={RED} strokeWidth={1.1}
              markerStart={d.arrows !== 'end' ? 'url(#cha)' : undefined}
              markerEnd={d.arrows !== 'start' ? 'url(#cha)' : undefined}
            />
          )}
          {d.label && (
            <text x={d.t[0]} y={d.t[1]} fontSize={13} fill="#cfe0f5" textAnchor={d.anchor ?? 'middle'}>{d.label}</text>
          )}
        </g>
      ))}
    </svg>
  );
}
