'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';

type Penguin = { species: string; x: number; y: number; z: number };

const SPECIES_COLORS: Record<string, string> = {
  Adelie: '#60a5fa',
  Chinstrap: '#fb923c',
  Gentoo: '#34d399',
};

function dist3(a: Penguin, b: Penguin) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
}

function majority(species: string[]): string {
  const c: Record<string, number> = {};
  species.forEach((s) => (c[s] = (c[s] || 0) + 1));
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
}

// All mutable render/anim state lives here so draw() is stable
type RS = {
  rotX: number; rotY: number; zoom: number;
  drag: { x: number; y: number; rx: number; ry: number } | null;
  animRadius: number;
  trainData: Penguin[]; testData: Penguin[];
  selectedTest: number; k: number;
};

export default function KnnPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rs = useRef<RS>({
    rotX: 0.35, rotY: 0.5, zoom: 1,
    drag: null, animRadius: 0,
    trainData: [], testData: [],
    selectedTest: 0, k: 3,
  });
  const drawRef = useRef<() => void>(() => {});
  const animRef = useRef(0);

  const [selectedTest, setSelectedTest] = useState(0);
  const [k, setK] = useState(3);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [trueSpecies, setTrueSpecies] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Keep rs in sync with React state
  useEffect(() => { rs.current.selectedTest = selectedTest; setPrediction(null); }, [selectedTest]);
  useEffect(() => { rs.current.k = k; setPrediction(null); }, [k]);

  // ─── draw ───────────────────────────────────────────────────────────────
  useEffect(() => {
    drawRef.current = () => {
      const canvas = canvasRef.current;
      const { rotX, rotY, zoom, animRadius, trainData, testData, selectedTest, k } = rs.current;
      if (!canvas || !trainData.length || !testData.length) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.offsetWidth, H = canvas.offsetHeight;
      canvas.width = W; canvas.height = H;

      const fov = Math.min(W, H) * 0.33 * zoom;
      const CAM = 3.2;
      const cx = Math.cos(rotX), sx = Math.sin(rotX);
      const cy = Math.cos(rotY), sy = Math.sin(rotY);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);

      function rot(x: number, y: number, z: number): [number, number, number] {
        const x1 = cy * x + sy * z, z1 = -sy * x + cy * z;
        return [x1, cx * y - sx * z1, sx * y + cx * z1];
      }
      function proj(rx: number, ry: number, rz: number): [number, number, number] {
        const zd = rz + CAM;
        return [W / 2 + (rx * fov) / zd, H / 2 - (ry * fov) / zd, zd];
      }

      // Axis lines
      const axesDef: [number, number, number, string, string][] = [
        [1.4, 0, 0, '#ef4444', 'culmen_len'],
        [0, 1.4, 0, '#22c55e', 'culmen_dep'],
        [0, 0, 1.4, '#3b82f6', 'flipper'],
      ];
      const [ox, oy] = proj(...rot(0, 0, 0));
      axesDef.forEach(([ax, ay, az, color, lbl]) => {
        const [ex, ey] = proj(...rot(ax, ay, az));
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey);
        ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.35; ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = color; ctx.font = '11px sans-serif'; ctx.fillText(lbl, ex + 4, ey + 4);
      });

      const test = testData[selectedTest];
      const [tRx, tRy, tRz] = rot(test.x, test.y, test.z);
      const [tPx, tPy, tPz] = proj(tRx, tRy, tRz);

      // Compute distances from current test
      const distArr = trainData.map((p) => dist3(p, test));

      // Draw expanding sphere (dashed circle)
      if (animRadius > 0) {
        const screenR = (animRadius * fov) / tPz;
        ctx.beginPath(); ctx.arc(tPx, tPy, screenR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fill();
        ctx.beginPath(); ctx.arc(tPx, tPy, screenR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      }

      // Depth-sort training points
      const projected = trainData.map((p, i) => {
        const [rx, ry, rz] = rot(p.x, p.y, p.z);
        const [px, py] = proj(rx, ry, rz);
        const inside = animRadius > 0 && distArr[i] <= animRadius;
        return { px, py, depth: rz, species: p.species, inside };
      }).sort((a, b) => b.depth - a.depth);

      projected.forEach(({ px, py, species, inside }) => {
        const color = SPECIES_COLORS[species] ?? '#aaa';
        ctx.beginPath(); ctx.arc(px, py, inside ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = inside ? color : color + '55'; ctx.fill();
        if (inside) {
          ctx.strokeStyle = 'white'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      });

      // Other test points
      testData.forEach((p, i) => {
        if (i === selectedTest) return;
        const [px, py] = proj(...rot(p.x, p.y, p.z));
        ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff30'; ctx.fill();
        ctx.strokeStyle = '#ffffff60'; ctx.lineWidth = 1; ctx.stroke();
      });

      // Current test point (gold star)
      ctx.beginPath(); ctx.arc(tPx, tPy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 18; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke();

      // Legend
      const legendY = H - 80;
      Object.entries(SPECIES_COLORS).forEach(([sp, color], i) => {
        ctx.beginPath(); ctx.arc(18, legendY + i * 22, 6, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.font = '13px sans-serif'; ctx.fillText(sp, 30, legendY + i * 22 + 4);
      });
      ctx.beginPath(); ctx.arc(18, legendY + 3 * 22, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf2490'; ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.font = '13px sans-serif'; ctx.fillText('테스트', 30, legendY + 3 * 22 + 4);
    };
  });

  useEffect(() => { drawRef.current(); }, [loaded, selectedTest, k]);

  // ─── load ────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/penguins_size.csv')
      .then((r) => r.text())
      .then((text) => {
        const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
        const raw = result.data
          .map((row) => ({
            species: row['species']?.trim(),
            x: parseFloat(row['culmen_length_mm']),
            y: parseFloat(row['culmen_depth_mm']),
            z: parseFloat(row['flipper_length_mm']),
          }))
          .filter((d) => d.species && !isNaN(d.x) && !isNaN(d.y) && !isNaN(d.z));

        const xs = raw.map((d) => d.x), ys = raw.map((d) => d.y), zs = raw.map((d) => d.z);
        const [mnX, mxX] = [Math.min(...xs), Math.max(...xs)];
        const [mnY, mxY] = [Math.min(...ys), Math.max(...ys)];
        const [mnZ, mxZ] = [Math.min(...zs), Math.max(...zs)];
        const norm = raw.map((d) => ({
          species: d.species,
          x: ((d.x - mnX) / (mxX - mnX)) * 2 - 1,
          y: ((d.y - mnY) / (mxY - mnY)) * 2 - 1,
          z: ((d.z - mnZ) / (mxZ - mnZ)) * 2 - 1,
        }));

        // Pick 2 from each species for balanced test set
        const bySpecies: Record<string, typeof norm> = {};
        norm.forEach((d) => { (bySpecies[d.species] ??= []).push(d); });
        const testSet: typeof norm = [];
        const trainSet: typeof norm = [];
        Object.values(bySpecies).forEach((group) => {
          const shuffled = [...group].sort(() => Math.random() - 0.5);
          testSet.push(...shuffled.slice(0, 2));
          trainSet.push(...shuffled.slice(2));
        });
        rs.current.testData = testSet.sort(() => Math.random() - 0.5);
        rs.current.trainData = trainSet;
        setLoaded(true);
      });
  }, []);

  // ─── animation ───────────────────────────────────────────────────────────
  const startAnim = useCallback(() => {
    cancelAnimationFrame(animRef.current);
    const { trainData, testData, selectedTest, k } = rs.current;
    const test = testData[selectedTest];
    if (!test) return;

    setTrueSpecies(test.species);
    setPrediction(null);
    setAnimating(true);

    const dists = trainData.map((p) => dist3(p, test)).sort((a, b) => a - b);
    const target = dists[k - 1] ?? 0;
    const start = performance.now();
    const DURATION = 2200;

    function step(now: number) {
      const t = Math.min((now - start) / DURATION, 1);
      const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      rs.current.animRadius = eased * target;
      drawRef.current();

      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        const kSpecies = trainData
          .map((p) => ({ d: dist3(p, test), species: p.species }))
          .sort((a, b) => a.d - b.d)
          .slice(0, k)
          .map((x) => x.species);
        setPrediction(majority(kSpecies));
        setAnimating(false);
      }
    }
    animRef.current = requestAnimationFrame(step);
  }, []);

  const reset = useCallback(() => {
    cancelAnimationFrame(animRef.current);
    rs.current.animRadius = 0;
    setPrediction(null);
    setAnimating(false);
    drawRef.current();
  }, []);

  useEffect(() => () => cancelAnimationFrame(animRef.current), []);

  // ─── mouse ───────────────────────────────────────────────────────────────
  const onMouseDown = (e: React.MouseEvent) => {
    rs.current.drag = { x: e.clientX, y: e.clientY, rx: rs.current.rotX, ry: rs.current.rotY };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    const d = rs.current.drag;
    if (!d) return;
    rs.current.rotY = d.ry + (e.clientX - d.x) * 0.008;
    rs.current.rotX = d.rx + (e.clientY - d.y) * 0.008;
    drawRef.current();
  };
  const onMouseUp = () => { rs.current.drag = null; };
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    rs.current.zoom = Math.max(0.3, Math.min(4, rs.current.zoom - e.deltaY * 0.001));
    drawRef.current();
  };

  const testData = rs.current.testData;

  return (
    <SimLayout title="08 KNN 시각화" description="펭귄 데이터로 K-최근접 이웃 알고리즘을 시각화합니다.">
      {!loaded ? (
        <div className="text-slate-400 py-20 text-center">데이터 로딩 중…</div>
      ) : (
        <div className="flex gap-6 items-start">

          {/* Left controls */}
          <div className="w-52 flex-shrink-0 space-y-5">

            {/* Test point selector */}
            <div className="bg-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-slate-400 text-xs uppercase tracking-wider mb-3">테스트 포인트</div>
              {testData.map((p, i) => (
                <button
                  key={i}
                  onClick={() => { setSelectedTest(i); rs.current.animRadius = 0; reset(); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    selectedTest === i ? 'bg-yellow-500/20 border border-yellow-400/50 text-yellow-300' : 'bg-slate-700/50 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: SPECIES_COLORS[p.species] }} />
                  포인트 {i + 1}
                  <span className="ml-auto text-xs opacity-60">{p.species.slice(0, 3)}</span>
                </button>
              ))}
            </div>

            {/* K selector */}
            <div className="bg-slate-800 rounded-xl p-4">
              <div className="text-slate-400 text-xs uppercase tracking-wider mb-3">판단 점 개수 K</div>
              <div className="flex gap-2">
                {[3, 5, 7].map((v) => (
                  <button
                    key={v}
                    onClick={() => { setK(v); rs.current.k = v; reset(); }}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${
                      k === v ? 'bg-blue-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Run button */}
            <button
              onClick={startAnim}
              disabled={animating}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold text-sm transition-colors"
            >
              {animating ? '탐색 중…' : '▶ 시작'}
            </button>

            {/* Result */}
            {prediction && (
              <div className="bg-slate-800 rounded-xl p-4 space-y-3">
                <div className="text-slate-400 text-xs uppercase tracking-wider">예측 결과</div>
                <div className="text-center">
                  <div className="text-2xl font-black" style={{ color: SPECIES_COLORS[prediction] }}>
                    {prediction}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">K = {k} 기준</div>
                </div>
                <hr className="border-slate-700" />
                <div className="text-slate-400 text-xs uppercase tracking-wider">실제 정답</div>
                <div className="text-center">
                  <div className={`text-lg font-bold ${prediction === trueSpecies ? 'text-green-400' : 'text-red-400'}`}>
                    {trueSpecies}
                  </div>
                  <div className="text-xs mt-1">
                    {prediction === trueSpecies
                      ? <span className="text-green-400">✓ 정답</span>
                      : <span className="text-red-400">✗ 오답</span>}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Canvas */}
          <div className="flex-1 min-w-0">
            <div className="rounded-xl border border-slate-700 overflow-hidden" style={{ height: 520 }}>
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
            </div>
            <p className="mt-2 text-slate-500 text-xs">
              드래그: 회전 · 스크롤: 확대/축소 · 금색 점: 선택된 테스트 포인트
            </p>
          </div>

        </div>
      )}
    </SimLayout>
  );
}
