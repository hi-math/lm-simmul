'use client';

import { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';

type Word = { name: string; vec: number[] };

function euclidean(a: number[], b: number[]): number {
  return Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
}

function parseCSV(text: string): Word[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  const headers = result.meta.fields ?? [];
  const nameCol = headers[0];
  const featureCols = headers.slice(1);
  return result.data
    .map((row) => ({
      name: row[nameCol]?.trim(),
      vec: featureCols.map((col) => parseFloat(row[col])),
    }))
    .filter((w) => w.name && w.vec.every((v) => !isNaN(v)));
}

export default function DistancePage() {
  const [words, setWords] = useState<Word[]>([]);
  const [fileName, setFileName] = useState('1.csv');
  const fileRef = useRef<HTMLInputElement>(null);

  // Auto-load default file
  useEffect(() => {
    fetch('/1.csv')
      .then((r) => r.text())
      .then((text) => setWords(parseCSV(text)));
  }, []);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setWords(parseCSV(text));
    };
    reader.readAsText(file);
  };

  const n = words.length;

  // Build distance matrix
  const matrix: number[][] = words.map((wi, i) =>
    words.map((wj, j) => (i === j ? 0 : euclidean(wi.vec, wj.vec)))
  );

  // Per-row minimum (excluding diagonal)
  const rowMins: number[] = matrix.map((row, i) =>
    n > 1 ? Math.min(...row.filter((_, j) => j !== i)) : Infinity
  );

  return (
    <SimLayout
      title="04 단어 거리"
      description="단어 벡터 사이의 유클리드 거리를 계산합니다. 각 행에서 가장 가까운 단어에 음영이 표시됩니다."
    >
      {/* File upload */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => fileRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm transition-colors"
        >
          CSV 파일 선택
        </button>
        <span className="text-slate-400 text-sm">{fileName}</span>
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleFile}
        />
      </div>

      {n === 0 ? (
        <div className="text-slate-400 py-20 text-center">데이터 로딩 중…</div>
      ) : (
        <div className="overflow-auto rounded-xl border border-slate-700">
          <table className="text-xs border-collapse">
            <thead>
              <tr>
                {/* Top-left empty corner */}
                <th className="sticky left-0 z-20 bg-slate-900 px-3 py-2 border-b border-r border-slate-700" />
                {words.map((w) => (
                  <th
                    key={w.name}
                    className="bg-slate-800 px-3 py-2 text-center text-slate-300 font-semibold border-b border-slate-700 whitespace-nowrap min-w-[56px]"
                  >
                    {w.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, i) => (
                <tr key={words[i].name} className={i % 2 === 0 ? 'bg-slate-900' : 'bg-slate-800/40'}>
                  {/* Row label */}
                  <td className="sticky left-0 z-10 bg-slate-800 px-3 py-2 text-center text-slate-300 font-semibold border-r border-slate-700 whitespace-nowrap">
                    {words[i].name}
                  </td>
                  {row.map((dist, j) => {
                    const isSelf = i === j;
                    const isMin = !isSelf && dist === rowMins[i];
                    return (
                      <td
                        key={j}
                        className={`px-3 py-2 text-center font-mono border-slate-800 ${
                          isSelf
                            ? 'text-slate-600'
                            : isMin
                            ? 'bg-yellow-500/25 text-yellow-200 font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        {isSelf ? '—' : dist.toFixed(3)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SimLayout>
  );
}
