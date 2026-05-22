'use client';

import { useState, useRef, useCallback } from 'react';
import SimLayout from '@/components/SimLayout';

type ChannelData = { label: string; color: string; dataUrl: string };

function extractChannels(img: HTMLImageElement): { original: string; channels: ChannelData[] } {
  const W = img.naturalWidth;
  const H = img.naturalHeight;

  // Draw original to get pixel data
  const src = document.createElement('canvas');
  src.width = W; src.height = H;
  const sctx = src.getContext('2d')!;
  sctx.drawImage(img, 0, 0);
  const { data } = sctx.getImageData(0, 0, W, H);

  const channelDefs: { label: string; color: string; idx: 0 | 1 | 2 }[] = [
    { label: 'R  빨강', color: '#ef4444', idx: 0 },
    { label: 'G  초록', color: '#22c55e', idx: 1 },
    { label: 'B  파랑', color: '#3b82f6', idx: 2 },
  ];

  const channels: ChannelData[] = channelDefs.map(({ label, color, idx }) => {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const ctx = out.getContext('2d')!;
    const imgData = ctx.createImageData(W, H);
    for (let i = 0; i < data.length; i += 4) {
      imgData.data[i]     = idx === 0 ? data[i]     : 0;
      imgData.data[i + 1] = idx === 1 ? data[i + 1] : 0;
      imgData.data[i + 2] = idx === 2 ? data[i + 2] : 0;
      imgData.data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return { label, color, dataUrl: out.toDataURL() };
  });

  return { original: src.toDataURL(), channels };
}

export default function RgbPage() {
  const [original, setOriginal] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelData[]>([]);
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setFileName(file.name);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const { original, channels } = extractChannels(img);
      setOriginal(original);
      setChannels(channels);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  return (
    <SimLayout
      title="07 RGB 채널 분해"
      description="이미지를 업로드하면 빨강(R), 초록(G), 파랑(B) 채널로 분해합니다."
    >
      {/* Upload area */}
      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`mb-8 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors py-10 ${
          dragging
            ? 'border-blue-400 bg-blue-900/20'
            : 'border-slate-600 hover:border-slate-400 bg-slate-800/40'
        }`}
      >
        <div className="text-4xl">🖼</div>
        <div className="text-slate-300 text-sm">
          {fileName ? fileName : '이미지를 클릭하거나 드래그하여 업로드'}
        </div>
        <div className="text-slate-500 text-xs">PNG, JPG, WEBP 등</div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
      </div>

      {/* Result */}
      {original && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Original */}
          <div className="flex flex-col gap-2">
            <div className="text-slate-300 text-sm font-semibold text-center">원본</div>
            <img src={original} alt="original" className="w-full rounded-lg border border-slate-700 object-contain" />
          </div>

          {/* Channels */}
          {channels.map(({ label, color, dataUrl }) => (
            <div key={label} className="flex flex-col gap-2">
              <div className="text-sm font-semibold text-center" style={{ color }}>
                {label}
              </div>
              <img src={dataUrl} alt={label} className="w-full rounded-lg border border-slate-700 object-contain" />
            </div>
          ))}
        </div>
      )}
    </SimLayout>
  );
}
