'use client';

import { useState, useEffect } from 'react';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';

type Row = { index: number; x: number; yActual: number; yPred: number; error: number };

export default function EvaluatePage() {
  const [slope, setSlope] = useState<number>(1.5);
  const [intercept, setIntercept] = useState<number>(-185);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const s = localStorage.getItem('af_slope');
    const b = localStorage.getItem('af_intercept');
    if (s !== null) setSlope(parseFloat(s));
    if (b !== null) setIntercept(parseFloat(b));
  }, []);

  useEffect(() => {
    fetch('/airforce_test.csv')
      .then((r) => r.text())
      .then((text) => {
        const result = Papa.parse<{ 키: string; 몸무게: string }>(text, {
          header: true,
          skipEmptyLines: true,
        });
        const parsed = result.data
          .map((row, i) => ({
            index: i + 1,
            x: parseFloat(row['키']),
            yActual: parseFloat(row['몸무게']),
            yPred: 0,
            error: 0,
          }))
          .filter((d) => !isNaN(d.x) && !isNaN(d.yActual));
        setRows(parsed);
        setLoading(false);
      });
  }, []);

  const computed: Row[] = rows.map((r) => {
    const yPred = slope * r.x + intercept;
    return { ...r, yPred, error: r.yActual - yPred };
  });

  const sumAbsErr = computed.reduce((s, r) => s + Math.abs(r.error), 0);
  const sumSqErr = computed.reduce((s, r) => s + r.error * r.error, 0);
  const mae = computed.length > 0 ? sumAbsErr / computed.length : 0;

  const interceptAbs = Math.abs(intercept).toFixed(2);
  const interceptSign = intercept >= 0 ? '+' : '-';

  return (
    <SimLayout
      title="03 모델 검증"
      description="02페이지에서 구한 식을 테스트 데이터에 적용하여 예측 오차를 확인합니다."
    >
      {loading ? (
        <div className="text-slate-400 py-20 text-center">데이터 로딩 중…</div>
      ) : (
        <div className="flex gap-6 items-start">

          {/* Left card */}
          <div className="w-56 flex-shrink-0 bg-slate-800 rounded-xl p-5 space-y-5">
            <div>
              <div className="text-slate-400 text-xs mb-2">02페이지 식</div>
              <div className="font-mono text-yellow-300 text-sm leading-relaxed">
                몸무게<br />
                = {slope.toFixed(2)} × 키<br />
                {interceptSign} {interceptAbs}
              </div>
            </div>

            <hr className="border-slate-700" />

            <div>
              <div className="text-slate-400 text-xs mb-1">오차 절댓값의 합</div>
              <div className="text-2xl font-bold text-orange-400 font-mono">{sumAbsErr.toFixed(2)}</div>
            </div>

            <div>
              <div className="text-slate-400 text-xs mb-1">오차 제곱의 합</div>
              <div className="text-2xl font-bold text-red-400 font-mono">{sumSqErr.toFixed(2)}</div>
            </div>

            <div>
              <div className="text-slate-400 text-xs mb-1">평균 오차</div>
              <div className="text-2xl font-bold text-purple-400 font-mono">{mae.toFixed(2)}</div>
            </div>
          </div>

          {/* Right: table */}
          <div className="flex-1 min-w-0 overflow-x-auto rounded-xl border border-slate-700">
            <table className="w-full text-base">
              <thead>
                <tr className="bg-slate-800 text-slate-400 text-sm uppercase tracking-wider">
                  <th className="px-4 py-3 text-right">#</th>
                  <th className="px-4 py-3 text-right">키 (cm)</th>
                  <th className="px-4 py-3 text-right">실제 몸무게 (kg)</th>
                  <th className="px-4 py-3 text-right">예측 몸무게 (kg)</th>
                  <th className="px-4 py-3 text-right">오차 (kg)</th>
                </tr>
              </thead>
              <tbody>
                {computed.map((r, i) => (
                  <tr
                    key={r.index}
                    className={`border-t border-slate-700 ${i % 2 === 0 ? 'bg-slate-900' : 'bg-slate-800/40'}`}
                  >
                    <td className="px-4 py-2.5 text-right text-slate-500">{r.index}</td>
                    <td className="px-4 py-2.5 text-right text-slate-300 font-mono">{r.x.toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-300 font-mono">{r.yActual.toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-right text-yellow-300 font-mono">{r.yPred.toFixed(2)}</td>
                    <td className={`px-4 py-2.5 text-right font-mono ${r.error >= 0 ? 'text-blue-400' : 'text-red-400'}`}>
                      {r.error >= 0 ? '+' : ''}{r.error.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-600 bg-slate-800">
                  <td colSpan={4} className="px-4 py-3 text-slate-400 text-xs">오차 절댓값의 합</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-orange-400">
                    {sumAbsErr.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

        </div>
      )}
    </SimLayout>
  );
}
