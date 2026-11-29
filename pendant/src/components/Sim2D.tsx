import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { Seg, Shape } from '../lib/cam';

export interface Sim2DHandle {
  play: () => void;
  pause: () => void;
  reset: () => void;
  step: () => void;
}

interface Props {
  segs: Seg[];
  shapes: Shape[];
  toolDiam: number;
  depth: number;
  stock?: { xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number };
  stockShape?: 'rect' | 'circle';
}

type Sample = { x: number; y: number; z: number };

function buildSamples(segs: Seg[], toolDiam: number): Sample[] {
  const r = Math.max(0.2, toolDiam / 2);
  const stepDist = Math.max(0.4, r * 0.3);
  const samples: Sample[] = [];
  const push = (x: number, y: number, z: number) => { samples.push({ x, y, z }); };
  const line = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const dist = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const steps = Math.max(1, Math.ceil(dist / stepDist));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      push(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t);
    }
  };
  for (const seg of segs) {
    if (seg.kind === 'dwell') continue;
    const z1 = seg.z ?? 0;
    const z2 = seg.z ?? z1;
    if (seg.rapid) { push(seg.x2, seg.y2, z2); continue; }
    if (seg.kind === 'line') {
      line(seg.x1, seg.y1, z1, seg.x2, seg.y2, z2);
    } else if (seg.kind === 'arc') {
      const cx = seg.cx ?? 0, cy = seg.cy ?? 0;
      const rad = seg.r ?? Math.hypot(seg.x1 - cx, seg.y1 - cy);
      const a1 = Math.atan2(seg.y1 - cy, seg.x1 - cx);
      let a2 = Math.atan2(seg.y2 - cy, seg.x2 - cx);
      let da = a2 - a1;
      if (seg.sweep === 1) { if (da >= 0) da -= Math.PI * 2; }
      else { if (da <= 0) da += Math.PI * 2; }
      const arcLen = Math.abs(da * rad);
      const steps = Math.max(10, Math.ceil(arcLen / stepDist));
      let px = seg.x1, py = seg.y1, pz = z1;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const a = a1 + da * t;
        const nxp = cx + rad * Math.cos(a);
        const nyp = cy + rad * Math.sin(a);
        const nz = z1 + (z2 - z1) * t;
        line(px, py, pz, nxp, nyp, nz);
        px = nxp; py = nyp; pz = nz;
      }
    }
  }
  return samples;
}

function bounds(shapes: Shape[], segs: Seg[], stock?: Props['stock']) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let minZ = -10, maxZ = 5;
  const add = (x: number, y: number, z?: number) => {
    if (Number.isFinite(x)) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
    if (Number.isFinite(y)) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (z != null && Number.isFinite(z)) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  };
  if (stock) { add(stock.xMin, stock.yMin, stock.zMin); add(stock.xMax, stock.yMax, stock.zMax); }
  for (const s of shapes) {
    if (s.kind === 'circle') { add(s.cx - s.r, s.cy - s.r); add(s.cx + s.r, s.cy + s.r); }
    else if (s.kind === 'rect') { add(s.x, s.y); add(s.x + s.w, s.y + s.h); }
    else s.pts.forEach((p) => add(p.x, p.y));
  }
  for (const s of segs) { add(s.x1, s.y1, s.z); add(s.x2, s.y2, s.z); }
  if (!Number.isFinite(minX)) { minX = -20; maxX = 20; minY = -20; maxY = 20; }
  const pad = Math.max(5, Math.max(maxX - minX, maxY - minY) * 0.12);
  return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad, minZ: minZ - 2, maxZ: maxZ + 3 };
}

// Farbe der Abtragsfläche: flach = hell, tief = dunkler (Tiefe relativ zurmax. Tiefe).
function cutColor(z: number, maxDepth: number): string {
  const t = Math.min(1, Math.max(0, -z / Math.max(0.5, maxDepth)));
  const r = Math.round(120 - t * 70);
  const g = Math.round(190 - t * 80);
  const bl = Math.round(235 - t * 60);
  return `rgb(${r},${g},${bl})`;
}

const W = 340;
const H = 240;
const SHAFT = 12; // Länge des angezeigten Schafts (mm)

const Sim2D = forwardRef<Sim2DHandle, Props>(function Sim2D({ segs, shapes, toolDiam, depth, stock, stockShape }, ref) {
  const samples = useMemo(() => buildSamples(segs, toolDiam), [segs, toolDiam]);
  const [idx, setIdx] = useState(samples.length);
  const [running, setRunning] = useState(false);
  const rafRef = useRef(0);
  const lastTRef = useRef(0);
  const topCanvasRef = useRef<HTMLCanvasElement>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement>(null);
  const sideCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => { setIdx(samples.length); setRunning(false); }, [samples]);

  useImperativeHandle(ref, () => ({
    play: () => setRunning(true),
    pause: () => setRunning(false),
    reset: () => { setRunning(false); setIdx(0); },
    step: () => { setRunning(false); setIdx((i) => Math.min(samples.length, i + Math.max(1, Math.floor(samples.length / 100)))); },
  }), [samples.length]);

  useEffect(() => {
    if (!running) return;
    const tick = (t: number) => {
      const dt = lastTRef.current ? Math.min(0.05, (t - lastTRef.current) / 1000) : 0;
      lastTRef.current = t;
      const speed = Math.max(1, Math.floor(samples.length / 8));
      setIdx((i) => {
        const next = Math.min(samples.length, i + Math.ceil(speed * dt));
        if (next >= samples.length) setRunning(false);
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    lastTRef.current = 0;
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [running, samples.length]);

  const b = useMemo(() => bounds(shapes, segs, stock), [shapes, segs, stock]);
  const padX = (b.maxX - b.minX) * 0.05;
  const padY = (b.maxY - b.minY) * 0.05;
  const padZ = (b.maxZ - b.minZ) * 0.1;
  const x0 = b.minX - padX, x1 = b.maxX + padX;
  const y0 = b.minY - padY, y1 = b.maxY + padY;
  const z0 = b.minZ - padZ, z1 = b.maxZ + padZ;

  // Einheitliche Skalierung + Zentrierung je Ansicht (kein Verzerren).
  const sTop = Math.min(W / (x1 - x0), H / (y1 - y0));
  const oxTop = (W - (x1 - x0) * sTop) / 2;
  const oyTop = (H - (y1 - y0) * sTop) / 2;
  const tx = (x: number) => oxTop + (x - x0) * sTop;
  const tyTop = (y: number) => H - (oyTop + (y - y0) * sTop);

  const sFront = Math.min(W / (x1 - x0), H / (z1 - z0));
  const oxFront = (W - (x1 - x0) * sFront) / 2;
  const oyFront = (H - (z1 - z0) * sFront) / 2;
  const txFront = (x: number) => oxFront + (x - x0) * sFront;
  const tzFront = (z: number) => H - (oyFront + (z - z0) * sFront);

  const sSide = Math.min(W / (y1 - y0), H / (z1 - z0));
  const oxSide = (W - (y1 - y0) * sSide) / 2;
  const oySide = (H - (z1 - z0) * sSide) / 2;
  const tySide = (y: number) => oxSide + (y - y0) * sSide;
  const tzSide = (z: number) => H - (oySide + (z - z0) * sSide);

  const toolR = toolDiam / 2;
  const cur = idx > 0 ? samples[Math.min(idx - 1, samples.length - 1)] : null;
  const maxDepth = Math.max(0.5, depth);
  const zTopWorld = Math.max(0, stock?.zMax ?? 0);

  // Cut-Samples (nur schneidende Bewegungen), sortiert: flach -> tief,
  // damit die tiefste Bahn zuletzt und damit sichtbar gezeichnet wird.
  const cutSorted = useMemo(
    () => samples
      .map((s, i) => (s.z < -0.001 ? { s, i } : null))
      .filter((v): v is { s: Sample; i: number } => v != null)
      .sort((a, c) => a.s.z - c.s.z),
    [samples],
  );
  const cutLimit = useMemo(() => {
    // wie viele Samples bis idx geschnitten wurden (binäre Suche nach i < idx)
    let lo = 0, hi = cutSorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cutSorted[mid].i < idx) lo = mid + 1; else hi = mid;
    }
    return lo;
  }, [cutSorted, idx]);

  const visibleCut = useMemo(() => {
    const list = cutSorted.slice(0, cutLimit);
    // bei langen Programmen pro Bild dünner zeichnen (Deckung bleibt durch opake Kreise)
    const stride = list.length > 4000 ? 2 : 1;
    return list.filter((_, k) => k % stride === 0);
  }, [cutSorted, cutLimit]);

  const stockRect = stock ? { x: stock.xMin, y: stock.yMin, w: stock.xMax - stock.xMin, h: stock.yMax - stock.yMin, zMin: stock.zMin, zMax: stock.zMax } : null;
  const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;

  // --- Zeichnen: Draufsicht (X/Y) ---
  useEffect(() => {
    const c = topCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, W, H);
    if (stockRect) {
      ctx.fillStyle = '#243040';
      ctx.strokeStyle = '#556677';
      ctx.lineWidth = 1;
      if (stockShape === 'circle') {
        const cx = tx((stockRect.x + stockRect.w / 2));
        const cy = tyTop(stockRect.y + stockRect.h / 2);
        const rr = (Math.min(stockRect.w, stockRect.h) / 2) * sTop;
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const rx = tx(stockRect.x);
        const ry = tyTop(stockRect.y + stockRect.h);
        ctx.fillRect(rx, ry, stockRect.w * sTop, stockRect.h * sTop);
        ctx.strokeRect(rx, ry, stockRect.w * sTop, stockRect.h * sTop);
      }
    }
    // Abtrag: opake Kreise (keine Lücken durch Transparenz), tiefste Bahn zuletzt
    for (const c2 of visibleCut) {
      ctx.fillStyle = cutColor(c2.s.z, maxDepth);
      ctx.beginPath();
      ctx.arc(tx(c2.s.x), tyTop(c2.s.y), Math.max(0.5, toolR * sTop), 0, Math.PI * 2);
      ctx.fill();
    }
    // Konturen als Outline
    ctx.strokeStyle = '#7fb3ff';
    ctx.lineWidth = 0.8;
    for (const s of shapes) {
      if (s.kind === 'circle') {
        ctx.beginPath(); ctx.arc(tx(s.cx), tyTop(s.cy), Math.abs(s.r * sTop), 0, Math.PI * 2); ctx.stroke();
      } else if (s.kind === 'rect') {
        ctx.strokeRect(tx(s.x), tyTop(s.y + s.h), s.w * sTop, s.h * sTop);
      }
    }
    // Fräser
    if (cur) {
      ctx.fillStyle = 'rgba(255,204,68,0.30)';
      ctx.strokeStyle = '#ffcc44';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(tx(cur.x), tyTop(cur.y), Math.max(1, toolR * sTop), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffcc44';
      ctx.beginPath(); ctx.arc(tx(cur.x), tyTop(cur.y), 1.5, 0, Math.PI * 2); ctx.fill();
    }
  });

  // --- Zeichnen: Vorderansicht (X/Z) ---
  useEffect(() => {
    const c = frontCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, W, H);
    if (stockRect) {
      const rx = txFront(stockRect.x);
      const ry = tzFront(stockRect.zMax);
      ctx.fillStyle = '#243040';
      ctx.strokeStyle = '#556677';
      ctx.lineWidth = 1;
      ctx.fillRect(rx, ry, stockRect.w * sFront, (stockRect.zMax - stockRect.zMin) * sFront);
      ctx.strokeRect(rx, ry, stockRect.w * sFront, (stockRect.zMax - stockRect.zMin) * sFront);
    }
    // entfernes Material: Spalte vom Rohteil-Top bis zur Segmenttiefe (opak, tiefste zuletzt)
    for (const c2 of visibleCut) {
      const s = c2.s;
      ctx.fillStyle = cutColor(s.z, maxDepth);
      const rx = txFront(s.x - toolR);
      const ry = tzFront(zTopWorld);
      const rw = toolR * 2 * sFront;
      const rh = Math.max(0.5, (zTopWorld - Math.max(s.z, stockRect ? stockRect.zMin : z0)) * sFront);
      ctx.fillRect(rx, ry, rw, rh);
    }
    // Z=0-Linie
    ctx.strokeStyle = '#445566';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, tzFront(0)); ctx.lineTo(W, tzFront(0)); ctx.stroke();
    ctx.setLineDash([]);
    // Fräser über dem aktuellen Punkt
    if (cur) {
      const rx = txFront(cur.x - toolR);
      const rw = toolR * 2 * sFront;
      ctx.fillStyle = 'rgba(255,204,68,0.30)';
      ctx.strokeStyle = '#ffcc44';
      ctx.lineWidth = 1;
      ctx.fillRect(rx, tzFront(cur.z + SHAFT), rw, SHAFT * sFront);
      ctx.strokeRect(rx, tzFront(cur.z + SHAFT), rw, SHAFT * sFront);
      ctx.fillStyle = '#ffcc44';
      ctx.fillRect(rx, tzFront(cur.z) - 1, rw, 2);
    }
  });

  // --- Zeichnen: Seitenansicht (Y/Z) ---
  useEffect(() => {
    const c = sideCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, W, H);
    if (stockRect) {
      const ry = tySide(stockRect.y);
      const rz = tzSide(stockRect.zMax);
      ctx.fillStyle = '#243040';
      ctx.strokeStyle = '#556677';
      ctx.lineWidth = 1;
      ctx.fillRect(ry, rz, stockRect.h * sSide, (stockRect.zMax - stockRect.zMin) * sSide);
      ctx.strokeRect(ry, rz, stockRect.h * sSide, (stockRect.zMax - stockRect.zMin) * sSide);
    }
    for (const c2 of visibleCut) {
      const s = c2.s;
      ctx.fillStyle = cutColor(s.z, maxDepth);
      const ry = tySide(s.y - toolR);
      const rz = tzSide(zTopWorld);
      const rw = toolR * 2 * sSide;
      const rh = Math.max(0.5, (zTopWorld - Math.max(s.z, stockRect ? stockRect.zMin : z0)) * sSide);
      ctx.fillRect(ry, rz, rw, rh);
    }
    ctx.strokeStyle = '#445566';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, tzSide(0)); ctx.lineTo(W, tzSide(0)); ctx.stroke();
    ctx.setLineDash([]);
    if (cur) {
      const ry = tySide(cur.y - toolR);
      const rw = toolR * 2 * sSide;
      ctx.fillStyle = 'rgba(255,204,68,0.30)';
      ctx.strokeStyle = '#ffcc44';
      ctx.lineWidth = 1;
      ctx.fillRect(ry, tzSide(cur.z + SHAFT), rw, SHAFT * sSide);
      ctx.strokeRect(ry, tzSide(cur.z + SHAFT), rw, SHAFT * sSide);
      ctx.fillStyle = '#ffcc44';
      ctx.fillRect(ry, tzSide(cur.z) - 1, rw, 2);
    }
  });

  return (
    <div className="sim2d">
      <div className="sim2d-view">
        <div className="sim2d-title">Draufsicht (X/Y)</div>
        <canvas ref={topCanvasRef} width={W} height={H} className="sim2d-canvas" />
      </div>
      <div className="sim2d-view">
        <div className="sim2d-title">Vorderansicht (X/Z)</div>
        <canvas ref={frontCanvasRef} width={W} height={H} className="sim2d-canvas" />
      </div>
      <div className="sim2d-view">
        <div className="sim2d-title">Seitenansicht (Y/Z)</div>
        <canvas ref={sideCanvasRef} width={W} height={H} className="sim2d-canvas" />
      </div>
    </div>
  );
});

export default Sim2D;
