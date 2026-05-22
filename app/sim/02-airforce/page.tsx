'use client';

import { useState, useEffect } from 'react';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';
import RegressionPlot from '@/components/RegressionPlot';

type DataPoint = { x: number; y: number };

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

export default function AirforcePage() {
  const [data, setData] = useState<DataPoint[]>([]);
  const [slope, setSlope] = useState(0.5);
  const [intercept, setIntercept] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/airforce_r65.csv')
      .then((res) => res.text())
      .then((text) => {
        const result = Papa.parse<{ 키: string; 몸무게: string }>(text, {
          header: true,
          skipEmptyLines: true,
        });
        const parsed: DataPoint[] = result.data
          .map((row) => ({
            x: parseFloat(row['키']),
            y: parseFloat(row['몸무게']),
          }))
          .filter((d) => !isNaN(d.x) && !isNaN(d.y));
        setData(parsed);
        setLoading(false);
      });
  }, []);

  // Persist to localStorage so page 3 can read the current equation
  useEffect(() => {
    localStorage.setItem('af_slope', String(slope));
    localStorage.setItem('af_intercept', String(intercept));
  }, [slope, intercept]);

  return (
    <SimLayout
      title="02 공군 신체 데이터"
      description="실제 공군 신체측정 데이터로 키와 몸무게의 회귀선을 탐색하세요."
    >
      {loading ? (
        <div className="text-slate-400 py-20 text-center">데이터 로딩 중…</div>
      ) : (
        <div className="flex gap-6 items-start">
          {/* Left: controls */}
          <div className="w-64 flex-shrink-0 bg-slate-800 rounded-xl p-6 space-y-5">
            <SliderControl
              label="기울기 (slope)"
              value={slope}
              min={0}
              max={3}
              step={0.01}
              onChange={setSlope}
            />
            <SliderControl
              label="y절편 (intercept)"
              value={intercept}
              min={-300}
              max={100}
              step={0.5}
              onChange={setIntercept}
            />
          </div>

          {/* Right: chart */}
          <div className="flex-1 min-w-0">
            <RegressionPlot
              data={data}
              slope={slope}
              intercept={intercept}
              xLabel="키 (cm)"
              yLabel="몸무게 (kg)"
              xAxisMin={150}
              xAxisMax={190}
              yAxisMin={40}
              yAxisMax={120}
              showStats={false}
            />
          </div>
        </div>
      )}
    </SimLayout>
  );
}
