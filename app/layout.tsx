import type { Metadata } from 'next';
import './globals.css';
import Nav from '@/components/Nav';

export const metadata: Metadata = {
  title: 'LM Sim — 선형회귀 시뮬레이터',
  description: '선형회귀를 인터랙티브하게 탐색하는 시뮬레이션 앱',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <Nav />
        <main className="ml-52 min-h-screen p-8">
          {children}
        </main>
      </body>
    </html>
  );
}
