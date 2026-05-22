'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
  { href: '/', label: '목차' },
  { href: '/sim/01-manual', label: '01 일차함수와 잔차' },
  { href: '/sim/02-airforce', label: '02 공군 신체 데이터' },
  { href: '/sim/03-evaluate', label: '03 모델 검증' },
  { href: '/sim/04-distance', label: '04 단어 거리' },
  { href: '/sim/05-tsne', label: '05 t-SNE 시각화' },
  { href: '/sim/06-pixel', label: '06 픽셀 그리기' },
  { href: '/sim/07-rgb', label: '07 RGB 채널 분해' },
  { href: '/sim/08-knn', label: '08 KNN 시각화' },
  { href: '/sim/09-kmeans', label: '09 K-Means 시뮬레이션' },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <nav className="fixed left-0 top-0 h-screen w-52 bg-slate-900 border-r border-slate-700 flex flex-col py-6 px-3 z-10">
      <div className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-6 px-2">
        LM Sim
      </div>
      <ul className="space-y-1">
        {navItems.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                className={`block px-3 py-2 rounded-md text-sm transition-colors ${
                  active
                    ? 'bg-blue-600 text-white font-medium'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
