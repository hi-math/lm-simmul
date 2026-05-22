import Link from 'next/link';

const sims = [
  {
    href: '/sim/01-manual',
    number: '01',
    title: '일차함수와 잔차',
    description: '기울기와 y절편을 조작하며 잔차를 체험',
  },
  {
    href: '/sim/02-airforce',
    number: '02',
    title: '공군 신체 데이터',
    description: '실제 데이터로 회귀선 탐색 (성별 구분)',
  },
];

export default function Home() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-2">LM Sim</h1>
      <p className="text-slate-400 mb-10">선형회귀 시뮬레이션 — 인터랙티브 탐색 도구</p>

      <div className="grid gap-4">
        {sims.map(({ href, number, title, description }) => (
          <Link
            key={href}
            href={href}
            className="group block bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-blue-500 rounded-xl p-6 transition-all duration-200"
          >
            <div className="flex items-start gap-4">
              <span className="text-3xl font-bold text-slate-600 group-hover:text-blue-500 transition-colors font-mono">
                {number}
              </span>
              <div>
                <h2 className="text-lg font-semibold text-white group-hover:text-blue-400 transition-colors">
                  {title}
                </h2>
                <p className="text-slate-400 text-sm mt-1">{description}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
