import type { Seg, Shape } from '../lib/cam';

interface Props {
  segs: Seg[];
  shapes: Shape[];
  onPick?: (x: number, y: number) => void;
}

const PADDING = 6;

export default function CamPreview({ segs, shapes, onPick }: Props) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const eat = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const s of shapes) {
    if (s.kind === 'circle') {
      eat(s.cx - s.r, s.cy - s.r);
      eat(s.cx + s.r, s.cy + s.r);
    } else if (s.kind === 'rect') {
      eat(s.x, s.y);
      eat(s.x + s.w, s.y + s.h);
    } else {
      s.pts.forEach((p) => eat(p.x, p.y));
    }
  }
  for (const s of segs) {
    eat(s.x1, s.y1);
    eat(s.x2, s.y2);
    if (s.kind === 'arc' && s.cx != null && s.cy != null && s.r != null) {
      eat(s.cx - s.r, s.cy - s.r);
      eat(s.cx + s.r, s.cy + s.r);
    }
  }
  if (!Number.isFinite(minX)) {
    minX = -10;
    maxX = 10;
    minY = -10;
    maxY = 10;
  }
  if (maxX - minX < 1e-6) { minX -= 1; maxX += 1; }
  if (maxY - minY < 1e-6) { minY -= 1; maxY += 1; }

  const w = maxX - minX + PADDING * 2;
  const h = maxY - minY + PADDING * 2;
  const vbX = minX - PADDING;
  const vbY = -(maxY + PADDING);

  return (
    <svg
      className="cam-preview"
      viewBox={`${vbX} ${vbY} ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="CAM Vorschau"
      onClick={(e) => {
        if (!onPick) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const scale = Math.min(rect.width / w, rect.height / h);
        const offX = (rect.width - w * scale) / 2;
        const offY = (rect.height - h * scale) / 2;
        const sx = (e.clientX - rect.left - offX) / scale + vbX;
        const sySvg = (e.clientY - rect.top - offY) / scale + vbY;
        onPick(Math.round(sx * 10) / 10, Math.round(-sySvg * 10) / 10);
      }}
    >
      <rect x={vbX} y={vbY} width={w} height={h} className="cam-bg" />
      <g transform="scale(1,-1)">
        {/* Bauteil-Konturen */}
        {shapes.map((s, i) => {
          if (s.kind === 'circle') {
            return <circle key={`s${i}`} cx={s.cx} cy={s.cy} r={Math.max(0, s.r)} className="cam-shape" />;
          }
          if (s.kind === 'rect') {
            return <rect key={`s${i}`} x={s.x} y={s.y} width={s.w} height={s.h} className="cam-shape" />;
          }
          const pts = s.pts.map((p) => `${p.x},${p.y}`).join(' ');
          return s.closed
            ? <polygon key={`s${i}`} points={pts} className="cam-shape" />
            : <polyline key={`s${i}`} points={pts} className="cam-shape" />;
        })}

        {/* Toolpath */}
        {segs.map((s, i) => {
          if (s.kind === 'dwell') return null;
          if (s.kind === 'line') {
            return (
              <line
                key={`p${i}`}
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                className={s.rapid ? 'cam-rapid' : 'cam-cut'}
              />
            );
          }
          const full = Math.abs(s.x2 - s.x1) < 1e-6 && Math.abs(s.y2 - s.y1) < 1e-6;
          if (full && s.cx != null && s.cy != null && s.r != null) {
            return <circle key={`p${i}`} cx={s.cx} cy={s.cy} r={Math.max(0, s.r)} className="cam-cut" />;
          }
          // Teilbogen
          const r = s.r ?? 1;
          const large = 0; // kleine Boegen (Zyklen)
          const sweep = s.sweep === 1 ? 1 : 0;
          return (
            <path
              key={`p${i}`}
              d={`M ${s.x1} ${s.y1} A ${r} ${r} 0 ${large} ${sweep} ${s.x2} ${s.y2}`}
              className="cam-cut"
            />
          );
        })}
      </g>
    </svg>
  );
}
