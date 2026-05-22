'use client';

import { useRef, useEffect, useMemo, useCallback } from 'react';

const COLORS = [
  '#60a5fa','#f472b6','#34d399','#fbbf24','#a78bfa',
  '#fb923c','#22d3ee','#e879f9','#4ade80','#f87171',
  '#38bdf8','#facc15','#c084fc','#86efac','#fda4af',
  '#67e8f9','#fde68a','#d8b4fe','#6ee7b7',
];

interface Props {
  points: number[][];
  labels: string[];
}

export default function TsneScene({ points, labels }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ rotX: 0.4, rotY: 0.5, zoom: 1.0, drag: null as { x: number; y: number; rx: number; ry: number } | null });

  const norm = useMemo(() => {
    if (!points.length) return [];
    const max = Math.max(...points.flatMap((p) => p.map(Math.abs))) || 1;
    return points.map((p) => [p[0] / max, p[1] / max, p[2] / max]);
  }, [points]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !norm.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.offsetWidth;
    const H = canvas.offsetHeight;
    canvas.width = W;
    canvas.height = H;

    const { rotX, rotY, zoom } = stateRef.current;
    const fov = Math.min(W, H) * 0.38 * zoom;
    const camDist = 3.5;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    const cy = Math.cos(rotY), sy = Math.sin(rotY);

    function rotate(x: number, y: number, z: number): [number, number, number] {
      const x1 = cy * x + sy * z;
      const z1 = -sy * x + cy * z;
      const y2 = cx * y - sx * z1;
      const z2 = sx * y + cx * z1;
      return [x1, y2, z2];
    }

    function project(rx: number, ry: number, rz: number): [number, number] {
      const zd = rz + camDist;
      return [W / 2 + (rx * fov) / zd, H / 2 - (ry * fov) / zd];
    }

    // Axes
    const axes: [number, number, number, string, string][] = [
      [1.3, 0, 0, '#ef4444', 'X'],
      [0, 1.3, 0, '#22c55e', 'Y'],
      [0, 0, 1.3, '#3b82f6', 'Z'],
    ];
    const [ox, oy] = project(...rotate(0, 0, 0));
    axes.forEach(([ax, ay, az, color, lbl]) => {
      const [ex, ey] = project(...rotate(ax, ay, az));
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.font = '13px monospace';
      ctx.fillText(lbl, ex + 5, ey + 4);
    });

    // Project and depth-sort
    const pts = norm.map((p, i) => {
      const [rx, ry, rz] = rotate(p[0], p[1], p[2]);
      const [px, py] = project(rx, ry, rz);
      return { px, py, depth: rz, label: labels[i], color: COLORS[i % COLORS.length] };
    });
    pts.sort((a, b) => b.depth - a.depth);

    // Draw points
    pts.forEach(({ px, py, label, color }) => {
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'white';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, px, py - 10);
    });
  }, [norm, labels]);

  useEffect(() => { draw(); }, [draw]);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    stateRef.current.drag = { x: e.clientX, y: e.clientY, rx: stateRef.current.rotX, ry: stateRef.current.rotY };
  }, []);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const d = stateRef.current.drag;
    if (!d) return;
    stateRef.current.rotY = d.ry + (e.clientX - d.x) * 0.008;
    stateRef.current.rotX = d.rx + (e.clientY - d.y) * 0.008;
    draw();
  }, [draw]);

  const onMouseUp = useCallback(() => { stateRef.current.drag = null; }, []);

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    stateRef.current.zoom = Math.max(0.3, Math.min(4, stateRef.current.zoom - e.deltaY * 0.001));
    draw();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onWheel={onWheel}
      className="cursor-grab active:cursor-grabbing"
    />
  );
}
