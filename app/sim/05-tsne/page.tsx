'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Papa from 'papaparse';
import SimLayout from '@/components/SimLayout';
import { runTsne } from '@/lib/tsne';

const TsneScene = dynamic(() => import('@/components/TsneScene'), { ssr: false });

type Word = { name: string; vec: number[] };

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

type Status = 'idle' | 'running' | 'done';

export default function TsnePage() {
  const [words, setWords] = useState<Word[]>([]);
  const [fileName, setFileName] = useState('1.csv');
  const [perplexity, setPerplexity] = useState(5);
  const [points3d, setPoints3d] = useState<number[][]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/1.csv')
      .then((r) => r.text())
      .then((text) => setWords(parseCSV(text)));
  }, []);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setPoints3d([]);
    setStatus('idle');
    const reader = new FileReader();
    reader.onload = (ev) => setWords(parseCSV(ev.target?.result as string));
    reader.readAsText(file);
  };

  const runVisualization = () => {
    if (words.length < 4) return;
    setStatus('running');
    setProgress(0);

    // Run in a microtask so the UI can update first
    setTimeout(() => {
      const result = runTsne(
        words.map((w) => w.vec),
        3,
        perplexity,
        600,
        setProgress,
      );
      setPoints3d(result);
      setStatus('done');
    }, 50);
  };

  return (
    <SimLayout
      title="05 단어 벡터 3차원 시각화"
      description="t-SNE로 고차원 단어 벡터를 3차원으로 압축하여 시각화합니다."
    >
      {/* Controls */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <button
          onClick={() => fileRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm transition-colors"
        >
          CSV 파일 선택
        </button>
        <span className="text-slate-400 text-sm">{fileName}</span>
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />

        <div className="flex items-center gap-2 ml-4">
          <span className="text-slate-400 text-sm">Perplexity</span>
          <input
            type="number"
            min={2}
            max={15}
            value={perplexity}
            onChange={(e) => setPerplexity(Number(e.target.value))}
            className="w-16 bg-slate-700 text-white text-sm rounded px-2 py-1 text-center"
          />
        </div>

        <button
          onClick={runVisualization}
          disabled={words.length === 0 || status === 'running'}
          className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-medium transition-colors"
        >
          {status === 'running' ? `계산 중… ${progress}%` : '시각화 실행'}
        </button>
      </div>

      {/* 3D Canvas */}
      <div className="w-full rounded-xl overflow-hidden border border-slate-700 bg-slate-950" style={{ height: 520 }}>
        {status === 'idle' && (
          <div className="flex items-center justify-center h-full text-slate-500">
            위 버튼을 눌러 시각화를 실행하세요
          </div>
        )}
        {status === 'running' && (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="text-slate-400">t-SNE 계산 중… {progress}%</div>
            <div className="w-48 h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
        {status === 'done' && points3d.length > 0 && (
          <TsneScene points={points3d} labels={words.map((w) => w.name)} />
        )}
      </div>

      {status === 'done' && (
        <p className="mt-3 text-slate-500 text-xs">
          마우스 드래그: 회전 · 스크롤: 확대/축소 · 우클릭 드래그: 이동
        </p>
      )}
    </SimLayout>
  );
}
