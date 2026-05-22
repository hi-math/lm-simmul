'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';

type Customer    = { gender: string; x: number; y: number; z: number };
type RawCustomer = { gender: string; age: number; income: number; spending: number };
type Centroid    = { x: number; y: number; z: number };
type Snapshot    = { centroids: Centroid[]; assignments: number[] };

const CLUSTER_COLORS = [
  '#facc15','#f97316','#ef4444','#ec4899','#a855f7',
  '#6366f1','#22d3ee','#10b981','#84cc16','#e879f9',
];

function dist3(a: {x:number;y:number;z:number}, b: {x:number;y:number;z:number}) {
  return Math.sqrt((a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2);
}

// K-means++ init
function initCentroids(data: Customer[], k: number): Centroid[] {
  const cs: Centroid[] = [];
  cs.push({ ...data[Math.floor(Math.random() * data.length)] });
  while (cs.length < k) {
    const w = data.map(p => Math.min(...cs.map(c => dist3(p,c))) ** 2);
    const total = w.reduce((s,v) => s+v, 0);
    let r = Math.random() * total;
    for (let i = 0; i < data.length; i++) { r -= w[i]; if (r <= 0) { cs.push({...data[i]}); break; } }
    if (cs.length < cs.length + 1) cs.push({...data[Math.floor(Math.random()*data.length)]});
  }
  return cs;
}

function assign(data: Customer[], centroids: Centroid[]): number[] {
  return data.map(p => {
    let best = 0, bestD = Infinity;
    centroids.forEach((c,i) => { const d = dist3(p,c); if (d < bestD) { bestD = d; best = i; } });
    return best;
  });
}

function moveCentroids(data: Customer[], assignments: number[], k: number): Centroid[] {
  return Array.from({length: k}, (_, ci) => {
    const g = data.filter((_, i) => assignments[i] === ci);
    if (!g.length) return { ...data[Math.floor(Math.random() * data.length)] };
    return { x: g.reduce((s,p)=>s+p.x,0)/g.length, y: g.reduce((s,p)=>s+p.y,0)/g.length, z: g.reduce((s,p)=>s+p.z,0)/g.length };
  });
}

function runKMeans(data: Customer[], k: number): Snapshot[] {
  const snaps: Snapshot[] = [];
  let centroids = initCentroids(data, k);
  for (let iter = 0; iter < 30; iter++) {
    const assignments = assign(data, centroids);
    snaps.push({ centroids: centroids.map(c=>({...c})), assignments: [...assignments] });
    const next = moveCentroids(data, assignments, k);
    const converged = next.every((c,i) => dist3(c, centroids[i]) < 1e-6);
    centroids = next;
    if (converged) { snaps.push({ centroids: centroids.map(c=>({...c})), assignments: [...assign(data,centroids)] }); break; }
  }
  return snaps;
}

type RS = { rotX:number; rotY:number; zoom:number; drag:{x:number;y:number;rx:number;ry:number}|null };

export default function KMeansPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rs = useRef<RS>({ rotX:0.35, rotY:0.5, zoom:1, drag:null });
  const drawRef = useRef<()=>void>(()=>{});

  const [data, setData]       = useState<Customer[]>([]);
  const [rawData, setRawData] = useState<RawCustomer[]>([]);
  const [k, setK]             = useState(3);
  const [kInput, setKInput]   = useState('3');
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [iter, setIter]       = useState(0);
  const [playing, setPlaying] = useState(false);
  const playRef = useRef<ReturnType<typeof setInterval>|null>(null);

  // ── load data ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/Mall_Customers.csv').then(r=>r.text()).then(text => {
      const res = Papa.parse<Record<string,string>>(text, { header:true, skipEmptyLines:true });
      const raw = res.data.map(row => ({
        gender: row['Gender']?.trim(),
        x: parseFloat(row['Age']),
        y: parseFloat(row['Annual Income (k$)']),
        z: parseFloat(row['Spending Score (1-100)']),
      })).filter(d => d.gender && !isNaN(d.x) && !isNaN(d.y) && !isNaN(d.z));

      const xs=raw.map(d=>d.x), ys=raw.map(d=>d.y), zs=raw.map(d=>d.z);
      const [mnX,mxX]=[Math.min(...xs),Math.max(...xs)];
      const [mnY,mxY]=[Math.min(...ys),Math.max(...ys)];
      const [mnZ,mxZ]=[Math.min(...zs),Math.max(...zs)];
      setRawData(raw.map(d=>({ gender:d.gender, age:d.x, income:d.y, spending:d.z })));
      setData(raw.map(d=>({ gender:d.gender,
        x:((d.x-mnX)/(mxX-mnX))*2-1, y:((d.y-mnY)/(mxY-mnY))*2-1, z:((d.z-mnZ)/(mxZ-mnZ))*2-1 })));
    });
  }, []);

  // ── draw ──────────────────────────────────────────────────────────────
  useEffect(() => {
    drawRef.current = () => {
      const canvas = canvasRef.current;
      if (!canvas || !data.length) return;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      const W = canvas.offsetWidth, H = canvas.offsetHeight;
      canvas.width = W; canvas.height = H;

      const {rotX,rotY,zoom} = rs.current;
      const fov = Math.min(W,H)*0.33*zoom, CAM=3.2;
      const cx=Math.cos(rotX), sx=Math.sin(rotX), cy=Math.cos(rotY), sy=Math.sin(rotY);

      ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,W,H);

      function rot(x:number,y:number,z:number):[number,number,number]{
        const x1=cy*x+sy*z, z1=-sy*x+cy*z;
        return [x1, cx*y-sx*z1, sx*y+cx*z1];
      }
      function proj(rx:number,ry:number,rz:number):[number,number,number]{
        const zd=rz+CAM; return [W/2+(rx*fov)/zd, H/2-(ry*fov)/zd, zd];
      }

      // Axis lines
      const axesDef:[number,number,number,string,string][]=[
        [1.4,0,0,'#ef4444','Age'],
        [0,1.4,0,'#22c55e','Income'],
        [0,0,1.4,'#3b82f6','Spending'],
      ];
      const [ox,oy]=proj(...rot(0,0,0));
      axesDef.forEach(([ax,ay,az,color,lbl])=>{
        const [ex,ey]=proj(...rot(ax,ay,az));
        ctx.beginPath(); ctx.moveTo(ox,oy); ctx.lineTo(ex,ey);
        ctx.strokeStyle=color; ctx.lineWidth=1.2; ctx.globalAlpha=0.35; ctx.stroke(); ctx.globalAlpha=1;
        ctx.fillStyle=color; ctx.font='11px sans-serif'; ctx.fillText(lbl,ex+4,ey+4);
      });

      const snap = snapshots[iter];
      const assignments = snap?.assignments ?? [];
      const centroids   = snap?.centroids  ?? [];

      // Depth-sort data points
      const pts = data.map((d,i)=>{
        const [rx,ry,rz]=rot(d.x,d.y,d.z);
        const [px,py]=proj(rx,ry,rz);
        return { px,py,depth:rz, gender:d.gender, cluster:assignments[i]??-1 };
      }).sort((a,b)=>b.depth-a.depth);

      pts.forEach(({px,py,gender,cluster})=>{
        const cColor = cluster>=0 ? CLUSTER_COLORS[cluster%CLUSTER_COLORS.length] : '#475569';
        const isFemale = gender === 'Female';
        const r = 5;

        ctx.fillStyle = cColor;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;

        if (isFemale) {
          // Cube → square
          ctx.beginPath();
          ctx.rect(px - r, py - r, r * 2, r * 2);
        } else {
          // Sphere → circle
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
      });

      // Centroids
      centroids.forEach((c,ci)=>{
        const [rx,ry,rz]=rot(c.x,c.y,c.z);
        const [px,py]=proj(rx,ry,rz);
        const color=CLUSTER_COLORS[ci%CLUSTER_COLORS.length];
        // outer glow
        ctx.beginPath(); ctx.arc(px,py,16,0,Math.PI*2);
        ctx.fillStyle=color+'25'; ctx.fill();
        // cross
        const arm=12;
        ctx.strokeStyle=color; ctx.lineWidth=3;
        ctx.shadowColor=color; ctx.shadowBlur=10;
        [[0,-arm,0,arm],[-arm,0,arm,0]].forEach(([x1,y1,x2,y2])=>{
          ctx.beginPath(); ctx.moveTo(px+x1,py+y1); ctx.lineTo(px+x2,py+y2); ctx.stroke();
        });
        ctx.shadowBlur=0;
        // label
        ctx.fillStyle=color; ctx.font='bold 12px sans-serif'; ctx.textAlign='center';
        ctx.fillText(`C${ci+1}`,px,py-18); ctx.textAlign='left';
      });

      // Legend
      const lY = H - 58;
      ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      // Male: circle
      ctx.beginPath(); ctx.arc(16, lY, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.font = '12px sans-serif'; ctx.fillText('Male (구)', 28, lY + 4);
      // Female: square
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.rect(11, lY + 16, 10, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillText('Female (큐브)', 28, lY + 26);
    };
  });

  useEffect(()=>{ drawRef.current(); }, [data, snapshots, iter]);

  // ── run K-means ───────────────────────────────────────────────────────
  const run = useCallback(() => {
    if (!data.length) return;
    stopPlay();
    const snaps = runKMeans(data, k);
    setSnapshots(snaps);
    setIter(0);
  }, [data, k]);

  // ── auto-play ─────────────────────────────────────────────────────────
  const stopPlay = useCallback(() => {
    if (playRef.current) { clearInterval(playRef.current); playRef.current=null; }
    setPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (playing) { stopPlay(); return; }
    setPlaying(true);
    playRef.current = setInterval(() => {
      setIter(prev => {
        if (prev >= snapshots.length - 1) { stopPlay(); return prev; }
        return prev + 1;
      });
    }, 900);
  }, [playing, snapshots.length, stopPlay]);

  useEffect(() => () => stopPlay(), [stopPlay]);

  // ── CSV download ──────────────────────────────────────────────────────
  const downloadCSV = useCallback(() => {
    const finalSnap = snapshots[snapshots.length - 1];
    if (!finalSnap || !rawData.length) return;
    const header = 'Gender,Age,Annual Income (k$),Spending Score (1-100),Cluster';
    const rows = rawData.map((d, i) =>
      `${d.gender},${d.age},${d.income},${d.spending},${finalSnap.assignments[i] + 1}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `kmeans_k${k}_result.csv`; a.click();
    URL.revokeObjectURL(url);
  }, [snapshots, rawData, k]);

  // ── mouse ─────────────────────────────────────────────────────────────
  const onMouseDown=(e:React.MouseEvent)=>{ rs.current.drag={x:e.clientX,y:e.clientY,rx:rs.current.rotX,ry:rs.current.rotY}; };
  const onMouseMove=(e:React.MouseEvent)=>{ const d=rs.current.drag; if(!d)return; rs.current.rotY=d.ry+(e.clientX-d.x)*0.008; rs.current.rotX=d.rx+(e.clientY-d.y)*0.008; drawRef.current(); };
  const onMouseUp=()=>{ rs.current.drag=null; };
  const onWheel=(e:React.WheelEvent)=>{ e.preventDefault(); rs.current.zoom=Math.max(0.3,Math.min(4,rs.current.zoom-e.deltaY*0.001)); drawRef.current(); };

  const snap = snapshots[iter];
  const converged = snapshots.length > 0 && iter === snapshots.length - 1;

  return (
    <SimLayout title="09 K-Means 시뮬레이션" description="Mall 고객 데이터로 K-Means 클러스터링 과정을 시각화합니다. 점 색상은 성별, 테두리 색상은 클러스터입니다.">
      {!data.length ? (
        <div className="text-slate-400 py-20 text-center">데이터 로딩 중…</div>
      ) : (
        <div className="flex gap-6 items-start">

          {/* Left panel */}
          <div className="w-52 flex-shrink-0 space-y-4">

            {/* K input */}
            <div className="bg-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-slate-400 text-xs uppercase tracking-wider">클러스터 수 K</div>
              <div className="flex items-center gap-2">
                <input
                  type="number" min={1} max={10} value={kInput}
                  onChange={e=>setKInput(e.target.value)}
                  onBlur={()=>{ const v=Math.max(1,Math.min(10,parseInt(kInput)||3)); setK(v); setKInput(String(v)); }}
                  className="w-20 bg-slate-700 text-white text-lg font-bold rounded px-3 py-1.5 text-center"
                />
                <span className="text-slate-500 text-sm">( 1 ~ 10 )</span>
              </div>
              <button onClick={run} className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors">
                시뮬레이션 실행
              </button>
            </div>

            {/* Iteration control */}
            {snapshots.length > 0 && (
              <div className="bg-slate-800 rounded-xl p-4 space-y-3">
                <div className="text-slate-400 text-xs uppercase tracking-wider">이터레이션</div>
                <div className="text-center">
                  <span className="text-white text-3xl font-black">{iter}</span>
                  <span className="text-slate-500 text-sm"> / {snapshots.length-1}</span>
                </div>
                {converged && (
                  <div className="space-y-2">
                    <div className="text-center text-green-400 text-xs font-semibold">수렴 완료</div>
                    <button
                      onClick={downloadCSV}
                      className="w-full py-2 rounded-lg bg-green-700 hover:bg-green-600 text-white text-sm font-medium transition-colors"
                    >
                      ↓ CSV 다운로드
                    </button>
                  </div>
                )}

                {/* Step buttons */}
                <div className="flex gap-2">
                  <button onClick={()=>{stopPlay();setIter(i=>Math.max(0,i-1));}} disabled={iter===0}
                    className="flex-1 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-30 text-white text-sm">◀</button>
                  <button onClick={togglePlay}
                    className={`flex-1 py-2 rounded-lg text-white text-sm font-medium transition-colors ${playing ? 'bg-orange-600 hover:bg-orange-500' : 'bg-green-600 hover:bg-green-500'}`}>
                    {playing ? '■ 정지' : '▶ 재생'}
                  </button>
                  <button onClick={()=>{stopPlay();setIter(i=>Math.min(snapshots.length-1,i+1));}} disabled={iter===snapshots.length-1}
                    className="flex-1 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-30 text-white text-sm">▶</button>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 transition-all duration-300"
                    style={{width:`${snapshots.length>1?(iter/(snapshots.length-1))*100:100}%`}} />
                </div>
              </div>
            )}

            {/* Cluster sizes */}
            {snap && (
              <div className="bg-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-slate-400 text-xs uppercase tracking-wider mb-1">클러스터 크기</div>
                {Array.from({length:k},(_,ci)=>{
                  const cnt = snap.assignments.filter(a=>a===ci).length;
                  return (
                    <div key={ci} className="flex items-center gap-2 text-sm">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{backgroundColor:CLUSTER_COLORS[ci%CLUSTER_COLORS.length]}}/>
                      <span className="text-slate-300">C{ci+1}</span>
                      <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-500"
                          style={{width:`${(cnt/data.length)*100}%`, backgroundColor:CLUSTER_COLORS[ci%CLUSTER_COLORS.length]}}/>
                      </div>
                      <span className="text-slate-400 font-mono text-xs w-6 text-right">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Canvas */}
          <div className="flex-1 min-w-0">
            <div className="rounded-xl border border-slate-700 overflow-hidden" style={{height:530}}>
              <canvas ref={canvasRef} style={{width:'100%',height:'100%',display:'block'}}
                onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp} onWheel={onWheel}
                className="cursor-grab active:cursor-grabbing" />
            </div>
            <p className="mt-2 text-slate-500 text-xs">드래그: 회전 · 스크롤: 확대/축소 · ✚: 클러스터 중심</p>
          </div>
        </div>
      )}
    </SimLayout>
  );
}
