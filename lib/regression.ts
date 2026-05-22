export const MANUAL_DATA = [
  { x: 23, y: 39 }, { x: 28, y: 64 }, { x: 15, y: 36 },
  { x: 28, y: 64 }, { x: 29, y: 54 }, { x: 31, y: 52 },
  { x: 24, y: 49 }, { x: 25, y: 53 }, { x: 23, y: 44 },
  { x: 16, y: 24 }, { x: 32, y: 67 }, { x: 15, y: 24 },
  { x: 28, y: 55 }, { x: 16, y: 24 }, { x: 22, y: 39 },
  { x: 32, y: 66 }, { x: 15, y: 24 },
];

export function residuals(
  data: { x: number; y: number }[],
  slope: number,
  intercept: number
): number[] {
  return data.map(({ x, y }) => y - (slope * x + intercept));
}

export function sumAbsResiduals(res: number[]): number {
  return res.reduce((acc, r) => acc + Math.abs(r), 0);
}

export function sumSquaredResiduals(res: number[]): number {
  return res.reduce((acc, r) => acc + r * r, 0);
}

export function olsCoefficients(
  data: { x: number; y: number }[]
): { slope: number; intercept: number } {
  const n = data.length;
  const sumX = data.reduce((s, d) => s + d.x, 0);
  const sumY = data.reduce((s, d) => s + d.y, 0);
  const sumXY = data.reduce((s, d) => s + d.x * d.y, 0);
  const sumXX = data.reduce((s, d) => s + d.x * d.x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}
