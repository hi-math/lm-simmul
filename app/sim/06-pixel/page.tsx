'use client';

import { useState, useEffect } from 'react';
import SimLayout from '@/components/SimLayout';

const REFERENCE = [
  [0,0,0,0,0,0,0,0,0,0],
  [0,0,1,1,0,0,1,1,0,0],
  [0,1,1,1,1,1,1,1,1,0],
  [1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1],
  [0,1,1,1,1,1,1,1,1,0],
  [0,0,1,1,1,1,1,1,0,0],
  [0,0,0,1,1,1,1,0,0,0],
  [0,0,0,0,1,1,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0],
];

const EMPTY = Array.from({ length: 10 }, () => Array(10).fill(0));

export default function PixelPage() {
  const [grid, setGrid] = useState<number[][]>(EMPTY.map((r) => [...r]));
  const [painting, setPainting] = useState<0 | 1 | null>(null);
  const [success, setSuccess] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const matched = grid.every((row, r) => row.every((cell, c) => cell === REFERENCE[r][c]));
    if (matched) {
      setSuccess(true);
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1000);
      return () => clearTimeout(t);
    } else {
      setSuccess(false);
    }
  }, [grid]);

  const toggle = (r: number, c: number, paintVal?: 0 | 1) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = paintVal !== undefined ? paintVal : prev[r][c] === 0 ? 1 : 0;
      return next;
    });
  };

  const onMouseDown = (r: number, c: number) => {
    const val: 0 | 1 = grid[r][c] === 0 ? 1 : 0;
    setPainting(val);
    toggle(r, c, val);
  };

  const onMouseEnter = (r: number, c: number) => {
    if (painting === null) return;
    toggle(r, c, painting);
  };

  const onMouseUp = () => setPainting(null);

  const reset = () => { setGrid(EMPTY.map((r) => [...r])); setSuccess(false); };

  return (
    <SimLayout
      title="06 픽셀 그리기"
      description="셀을 클릭하거나 드래그하여 그림을 그리세요. 오른쪽 숫자를 참고하세요."
    >
      <div
        className="flex gap-10 items-start select-none"
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        {/* Pattern reference — left */}
        <div className="flex-shrink-0">
          <div className="text-slate-400 text-xs mb-2 uppercase tracking-wider">패턴</div>
          <div className="font-mono text-xl bg-slate-800 rounded-xl p-5 leading-9">
            {Array.from({ length: Math.ceil(REFERENCE.length / 2) }, (_, group) => {
              const r1 = group * 2;
              const r2 = group * 2 + 1;
              return (
                <div key={group}>
                  {REFERENCE[r1].join('')}
                  <span className="text-slate-400 mx-1">/</span>
                  {r2 < REFERENCE.length && (
                    <>
                      {REFERENCE[r2].join('')}
                      {r2 < REFERENCE.length - 1 && (
                        <span className="text-slate-400 mx-1">/</span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Drawing grid */}
        <div className="flex flex-col gap-1">
          <div className="relative">
            {/* Success overlay */}
            {success && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg pointer-events-none">
                <div className={`text-4xl font-black tracking-widest text-green-400 drop-shadow-lg transition-all duration-300 ${flash ? 'scale-125 opacity-100' : 'scale-100 opacity-90'}`}>
                  완성!
                </div>
              </div>
            )}
          <div
            className={`grid gap-0.5 transition-all duration-300 ${success ? 'ring-4 ring-green-400 ring-offset-2 ring-offset-slate-900 rounded-lg' : ''}`}
            style={{ gridTemplateColumns: 'repeat(10, 2.8rem)' }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  onMouseDown={() => onMouseDown(r, c)}
                  onMouseEnter={() => onMouseEnter(r, c)}
                  className={`w-11 h-11 rounded-sm border cursor-crosshair transition-colors duration-75 ${
                    cell === 1
                      ? 'bg-white border-slate-300'
                      : 'bg-slate-900 border-slate-700'
                  }`}
                />
              ))
            )}
          </div>
          </div>
          <button
            onClick={reset}
            className="mt-3 px-4 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm transition-colors self-start"
          >
            초기화
          </button>
        </div>
      </div>
    </SimLayout>
  );
}
