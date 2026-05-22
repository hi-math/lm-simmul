'use client';

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Line,
  ComposedChart,
  LineChart,
} from 'recharts';
import { residuals, sumAbsResiduals, sumSquaredResiduals, olsCoefficients } from '@/lib/regression';

interface RegressionPlotProps {
  data: { x: number; y: number; group?: string }[];
  slope: number;
  intercept: number;
  xLabel: string;
  yLabel: string;
  groupColors?: Record<string, string>;
  xAxisMin?: number;
  xAxisMax?: number;
  yAxisMin?: number;
  yAxisMax?: number;
  showStats?: boolean;
}

function CustomDot(props: any) {
  const { cx, cy, payload, slope, intercept, groupColors } = props;
  const predicted = slope * payload.x + intercept;
  const fill = groupColors && payload.group ? groupColors[payload.group] ?? '#60a5fa' : '#60a5fa';

  // Convert predicted y to pixel coordinate
  // We need to use the yAxis scale - this is done via recharts internals
  // Instead we'll draw residual lines as a separate layer
  return <circle cx={cx} cy={cy} r={4} fill={fill} strokeWidth={0} />;
}

interface ResidualLineProps {
  data: { x: number; y: number; group?: string }[];
  slope: number;
  intercept: number;
  xScale: (v: number) => number;
  yScale: (v: number) => number;
}

// Custom SVG layer for residual lines
function ResidualLines({
  points,
  slope,
  intercept,
  yScale,
}: {
  points: { cx: number; cy: number; payload: { x: number; y: number } }[];
  slope: number;
  intercept: number;
  yScale?: (v: number) => number;
}) {
  if (!points || !yScale) return null;
  return (
    <>
      {points.map((p, i) => {
        const predictedY = slope * p.payload.x + intercept;
        const predictedCy = yScale(predictedY);
        return (
          <line
            key={i}
            x1={p.cx}
            y1={p.cy}
            x2={p.cx}
            y2={predictedCy}
            stroke="#ef4444"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        );
      })}
    </>
  );
}

// Custom scatter shape with residual line
function ScatterWithResidual(props: any) {
  const { cx, cy, payload, slope, intercept, yAxisMap, groupColors } = props;
  const fill = groupColors && payload.group ? groupColors[payload.group] ?? '#60a5fa' : '#60a5fa';

  let predictedCy = cy;
  if (yAxisMap) {
    const yAxis = Object.values(yAxisMap)[0] as any;
    if (yAxis?.scale) {
      const raw = yAxis.scale(slope * payload.x + intercept);
      // Clamp to chart plot area to prevent SVG overflow causing page scroll
      const topPx = yAxis.scale(yAxis.domain[1]);
      const botPx = yAxis.scale(yAxis.domain[0]);
      predictedCy = Math.max(topPx, Math.min(botPx, raw));
    }
  }

  return (
    <g>
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={predictedCy}
        stroke="#ef4444"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <circle cx={cx} cy={cy} r={4.5} fill={fill} />
    </g>
  );
}

export default function RegressionPlot({
  data,
  slope,
  intercept,
  xLabel,
  yLabel,
  groupColors,
  xAxisMin = 0,
  xAxisMax,
  yAxisMin = 0,
  yAxisMax,
  showStats = true,
}: RegressionPlotProps) {
  const res = residuals(data, slope, intercept);
  const sar = sumAbsResiduals(res);
  const ssr = sumSquaredResiduals(res);
  const ols = olsCoefficients(data);

  const xs = data.map((d) => d.x);
  const xMax = Math.max(...xs);
  const xPad = xMax * 0.05;
  const xDomainMax = xAxisMax ?? xMax + xPad;
  const xDomainMin = xAxisMin;

  // Regression line drawn across full x domain
  const lineData = [
    { x: xDomainMin, y: slope * xDomainMin + intercept },
    { x: xDomainMax, y: slope * xDomainMax + intercept },
  ];

  // Group data by group for coloring
  const groups = groupColors
    ? Object.keys(groupColors)
    : ['default'];

  const groupedData: Record<string, { x: number; y: number; group?: string }[]> = {};
  if (groupColors) {
    for (const g of groups) {
      groupedData[g] = data.filter((d) => d.group === g);
    }
  } else {
    groupedData['default'] = data;
  }

  // Domain pinned by props so slope/intercept changes don't rescale axes
  const ys = data.map((d) => d.y);
  const yDataMax = Math.max(...ys);
  const yDomainMax = yAxisMax ?? yDataMax * 1.1;
  const yDomainMin = yAxisMin;

  const tickStep = 2;
  const xTicks = Array.from(
    { length: Math.floor((xDomainMax - xDomainMin) / tickStep) + 1 },
    (_, i) => xDomainMin + i * tickStep
  );
  const yTicks = Array.from(
    { length: Math.floor((yDomainMax - yDomainMin) / tickStep) + 1 },
    (_, i) => yDomainMin + i * tickStep
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Chart */}
      <div className="relative flex-1 min-w-0 overflow-hidden">
        {/* Floating equation */}
        <div className="absolute top-3 right-6 z-10 bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg px-3 py-1.5 font-mono text-sm text-yellow-300 pointer-events-none">
          ŷ = {slope.toFixed(2)}x {intercept >= 0 ? '+' : '−'} {Math.abs(intercept).toFixed(2)}
        </div>
        <ResponsiveContainer width="100%" height={420}>
          <ComposedChart margin={{ top: 10, right: 20, bottom: 30, left: 20 }}>
            <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              name={xLabel}
              domain={[xDomainMin, xDomainMax]}
              ticks={xTicks}
              allowDataOverflow
              label={{ value: xLabel, position: 'insideBottom', offset: -15, fill: '#94a3b8' }}
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name={yLabel}
              domain={[yDomainMin, yDomainMax]}
              ticks={yTicks}
              allowDataOverflow
              label={{ value: yLabel, angle: -90, position: 'insideLeft', offset: 10, fill: '#94a3b8' }}
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: 6 }}
              labelStyle={{ color: '#94a3b8' }}
              itemStyle={{ color: '#e2e8f0' }}
              cursor={{ stroke: '#475569' }}
            />

            {/* Scatter groups */}
            {groupColors
              ? groups.map((g) => (
                  <Scatter
                    key={g}
                    name={g}
                    data={groupedData[g]}
                    fill={groupColors[g]}
                    shape={(props: any) => (
                      <ScatterWithResidual {...props} slope={slope} intercept={intercept} groupColors={groupColors} />
                    )}
                  />
                ))
              : (
                <Scatter
                  name={yLabel}
                  data={data}
                  fill="#60a5fa"
                  shape={(props: any) => (
                    <ScatterWithResidual {...props} slope={slope} intercept={intercept} />
                  )}
                />
              )}

            {/* Regression line */}
            <Line
              data={lineData}
              type="linear"
              dataKey="y"
              stroke="#facc15"
              strokeWidth={2}
              dot={false}
              legendType="none"
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Stats panel */}
      {showStats && <div className="lg:w-64 bg-slate-800 rounded-xl p-5 flex flex-col gap-4 self-start">
        <h3 className="text-slate-300 text-sm font-semibold uppercase tracking-wider">통계</h3>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">기울기 (β₁)</span>
            <span className="text-white font-mono">{slope.toFixed(3)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">y절편 (β₀)</span>
            <span className="text-white font-mono">{intercept.toFixed(3)}</span>
          </div>
        </div>

        <hr className="border-slate-700" />

        <div className="space-y-3">
          <div>
            <div className="text-slate-400 text-xs mb-1">잔차 절댓값 합 Σ|e|</div>
            <div className="text-2xl font-bold text-orange-400 font-mono transition-all duration-300">
              {sar.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-slate-400 text-xs mb-1">잔차 제곱합 Σe²</div>
            <div className="text-2xl font-bold text-red-400 font-mono transition-all duration-300">
              {ssr.toFixed(2)}
            </div>
          </div>
        </div>

        <hr className="border-slate-700" />

        <div className="space-y-1 text-xs text-slate-500">
          <div className="font-semibold text-slate-400 mb-1">OLS 최적값</div>
          <div className="flex justify-between">
            <span>β₁</span>
            <span className="font-mono">{ols.slope.toFixed(3)}</span>
          </div>
          <div className="flex justify-between">
            <span>β₀</span>
            <span className="font-mono">{ols.intercept.toFixed(3)}</span>
          </div>
          <div className="flex justify-between mt-1">
            <span>Σe² (OLS)</span>
            <span className="font-mono text-green-600">
              {sumSquaredResiduals(residuals(data, ols.slope, ols.intercept)).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Group legend */}
        {groupColors && (
          <>
            <hr className="border-slate-700" />
            <div className="space-y-1">
              {groups.map((g) => (
                <div key={g} className="flex items-center gap-2 text-sm">
                  <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: groupColors[g] }} />
                  <span className="text-slate-300">{g}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>}
    </div>
  );
}
