'use client';

import { useState } from 'react';
import SimLayout from '@/components/SimLayout';
import RegressionPlot from '@/components/RegressionPlot';
import { MANUAL_DATA, residuals, sumAbsResiduals, sumSquaredResiduals } from '@/lib/regression';

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const dec = () => onChange(Math.max(min, parseFloat((value - step).toFixed(10))));
  const inc = () => onChange(Math.min(max, parseFloat((value + step).toFixed(10))));

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="text-slate-300 text-sm w-32">{label}</span>
        <button
          onClick={dec}
          className="w-8 h-8 rounded bg-slate-700 hover:bg-slate-600 text-white text-lg font-bold transition-colors"
        >
          ←
        </button>
        <span className="w-20 text-center font-mono text-white text-sm bg-slate-800 rounded px-2 py-1">
          {value.toFixed(2)}
        </span>
        <button
          onClick={inc}
          className="w-8 h-8 rounded bg-slate-700 hover:bg-slate-600 text-white text-lg font-bold transition-colors"
        >
          →
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-blue-500"
      />
    </div>
  );
}

export default function ManualPage() {
  const [slope, setSlope] = useState(1.0);
  const [intercept, setIntercept] = useState(0);
  const [showResiduals, setShowResiduals] = useState(false);

  const res = residuals(MANUAL_DATA, slope, intercept);
  const sar = sumAbsResiduals(res);
  const ssr = sumSquaredResiduals(res);

  return (
    <SimLayout
      title="01 일차함수와 잔차"
      description="기울기(slope)와 y절편(intercept)을 조절하며 잔차의 변화를 관찰하세요."
    >
      <div className="flex gap-6 items-start">
        {/* Left: controls */}
        <div className="w-64 flex-shrink-0 bg-slate-800 rounded-xl p-6 space-y-5">
<SliderControl
            label="기울기 (slope)"
            value={slope}
            min={0}
            max={5}
            step={0.1}
            onChange={setSlope}
          />
          <SliderControl
            label="y절편 (intercept)"
            value={intercept}
            min={-100}
            max={100}
            step={1}
            onChange={setIntercept}
          />
        </div>

        {/* Right: chart + residuals toggle */}
        <div className="flex-1 min-w-0">
          <RegressionPlot
            data={MANUAL_DATA}
            slope={slope}
            intercept={intercept}
            xLabel="X"
            yLabel="Y"
            yAxisMax={80}
            xAxisMax={40}
            showStats={false}
          />

          {/* Toggle button */}
          <div className="mt-4">
            <button
              onClick={() => setShowResiduals((v) => !v)}
              className="px-4 py-1.5 rounded-full text-sm font-medium bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
            >
              잔차 {showResiduals ? '숨기기 ▲' : '보기 ▼'}
            </button>
          </div>

          {/* Residuals panel */}
          {showResiduals && (
            <div className="mt-3 flex gap-4">
              <div className="flex-1 bg-slate-800 rounded-xl p-4">
                <div className="text-slate-400 text-xs mb-1">잔차 절댓값 합 Σ|e|</div>
                <div className="text-3xl font-bold text-orange-400 font-mono">{sar.toFixed(2)}</div>
              </div>
              <div className="flex-1 bg-slate-800 rounded-xl p-4">
                <div className="text-slate-400 text-xs mb-1">잔차 제곱합 Σe²</div>
                <div className="text-3xl font-bold text-red-400 font-mono">{ssr.toFixed(2)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </SimLayout>
  );
}
