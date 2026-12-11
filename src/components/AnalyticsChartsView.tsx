import React, { useMemo, useState } from 'react';
import { ArrowUpRight, AlertCircle, RefreshCw } from 'lucide-react';
import type {
  ChartRecommendation,
  DatasetProfile,
  GeminiAnalysisResult,
} from '../types/analytics';
import {
  formatBytes,
  formatCompactNumber,
  tryParseDate,
  tryParseNumeric,
} from '../utils/datasetProfiler';

interface AnalyticsChartsViewProps {
  profile: DatasetProfile;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onRetryAnalysis: () => void;
  onNavigateTab: (tab: 'quality' | 'objectives' | 'algorithms' | 'statistics') => void;
}

const SERIES_COLORS = [
  '#2563EB', // Cobalt
  '#D97706', // Amber
  '#059669', // Emerald
  '#DC2626', // Crimson
  '#7C3AED', // Violet
  '#475569', // Slate
];

function computeAutoCharts(profile: DatasetProfile): ChartRecommendation[] {
  const charts: ChartRecommendation[] = [];
  const numericCols = profile.columns.filter(
    (c) => c.inferredType.startsWith('Numeric') && c.numericStats && c.numericStats.stdDev > 0
  );
  const catCols = profile.columns.filter(
    (c) =>
      (c.inferredType === 'Categorical' || c.inferredType === 'Boolean') &&
      c.uniqueCount >= 2 &&
      c.uniqueCount <= 12
  );
  const dateCols = profile.columns.filter((c) => c.inferredType === 'DateTime');

  // 1. Time series if DateTime + Numeric exist
  if (dateCols.length > 0 && numericCols.length > 0) {
    charts.push({
      title: `${numericCols[0].name} over ${dateCols[0].name}`,
      chartType: 'time_series',
      xColumn: dateCols[0].name,
      yColumn: numericCols[0].name,
      rationale: `Chronological progression of ${numericCols[0].name} across the observed ${dateCols[0].dateStats?.spanDays ?? 0}-day window.`,
    });
  }

  // 2. Strongest correlated numeric pair for Scatter Plot
  if (profile.correlationMatrix && profile.correlationMatrix.columns.length >= 2) {
    const { columns, matrix } = profile.correlationMatrix;
    let bestI = 0;
    let bestJ = 1;
    let bestAbs = -1;
    for (let i = 0; i < columns.length; i++) {
      for (let j = i + 1; j < columns.length; j++) {
        const val = Math.abs(matrix[i][j]);
        if (val > bestAbs) {
          bestAbs = val;
          bestI = i;
          bestJ = j;
        }
      }
    }
    const groupCol = catCols.find((c) => c.uniqueCount <= 5)?.name;
    charts.push({
      title: `${columns[bestJ]} vs ${columns[bestI]}`,
      chartType: 'scatter',
      xColumn: columns[bestI],
      yColumn: columns[bestJ],
      groupColumn: groupCol,
      rationale: `Strongest linear numeric association detected in the dataset (Pearson r = ${matrix[bestI][bestJ].toFixed(2)}).`,
    });
  }

  // 3. Categorical vs Numeric grouped mean bar chart
  if (catCols.length > 0 && numericCols.length > 0) {
    const targetCat = catCols[catCols.length - 1]; // often target column at end of schema
    const metricCol = numericCols[numericCols.length > 1 ? 1 : 0];
    charts.push({
      title: `Mean ${metricCol.name} by ${targetCat.name}`,
      chartType: 'grouped_bar',
      xColumn: targetCat.name,
      yColumn: metricCol.name,
      rationale: `Compares average ${metricCol.name} across distinct ${targetCat.name} cohorts.`,
    });
  }

  // 4. Category breakdown
  if (catCols.length > 0) {
    const primaryCat = catCols[0];
    const secondaryCat = catCols.length > 1 ? catCols[catCols.length - 1] : undefined;
    charts.push({
      title: secondaryCat
        ? `${primaryCat.name} distribution split by ${secondaryCat.name}`
        : `${primaryCat.name} class distribution`,
      chartType: 'category_breakdown',
      xColumn: primaryCat.name,
      groupColumn: secondaryCat?.name,
      rationale: `Frequency breakdown across ${primaryCat.uniqueCount} observed categories.`,
    });
  }

  return charts.slice(0, 4);
}

/* ---------------- Individual Interactive SVG Charts ---------------- */

function ScatterPlotSvg({
  rows,
  xColumn,
  yColumn,
  groupColumn,
}: {
  rows: Record<string, string>[];
  xColumn: string;
  yColumn: string;
  groupColumn?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { points, groups, minX, maxX, minY, maxY, pearsonR, slope, intercept } =
    useMemo(() => {
      const pts: { x: number; y: number; group: string }[] = [];
      const groupCounts = new Map<string, number>();

      for (const r of rows) {
        const xv = tryParseNumeric(r[xColumn] ?? '');
        const yv = tryParseNumeric(r[yColumn] ?? '');
        if (xv === null || yv === null) continue;
        const g = groupColumn ? (r[groupColumn] || 'Missing') : 'All';
        pts.push({ x: xv, y: yv, group: g });
        groupCounts.set(g, (groupCounts.get(g) ?? 0) + 1);
      }

      const sampled =
        pts.length <= 450
          ? pts
          : pts.filter((_, idx) => idx % Math.ceil(pts.length / 450) === 0);

      const topGroups = [...groupCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([g]) => g);

      if (pts.length === 0) {
        return {
          points: [],
          groups: [],
          minX: 0,
          maxX: 1,
          minY: 0,
          maxY: 1,
          pearsonR: 0,
          slope: 0,
          intercept: 0,
        };
      }

      let mnX = Infinity;
      let mxX = -Infinity;
      let mnY = Infinity;
      let mxY = -Infinity;
      let sumX = 0;
      let sumY = 0;
      for (const p of pts) {
        if (p.x < mnX) mnX = p.x;
        if (p.x > mxX) mxX = p.x;
        if (p.y < mnY) mnY = p.y;
        if (p.y > mxY) mxY = p.y;
        sumX += p.x;
        sumY += p.y;
      }

      const meanX = sumX / pts.length;
      const meanY = sumY / pts.length;
      let num = 0;
      let denX = 0;
      let denY = 0;
      for (const p of pts) {
        const dx = p.x - meanX;
        const dy = p.y - meanY;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }
      const r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;
      const m = denX > 0 ? num / denX : 0;
      const b = meanY - m * meanX;

      return {
        points: sampled,
        groups: groupColumn ? topGroups : [],
        minX: mnX === mxX ? mnX - 1 : mnX,
        maxX: mnX === mxX ? mxX + 1 : mxX,
        minY: mnY === mxY ? mnY - 1 : mnY,
        maxY: mnY === mxY ? mxY + 1 : mxY,
        pearsonR: r,
        slope: m,
        intercept: b,
      };
    }, [rows, xColumn, yColumn, groupColumn]);

  if (points.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        Insufficient numeric pairs for {xColumn} and {yColumn}.
      </div>
    );
  }

  const width = 460;
  const height = 220;
  const padL = 48;
  const padR = 16;
  const padT = 14;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const scaleX = (v: number) => padL + ((v - minX) / (maxX - minX)) * plotW;
  const scaleY = (v: number) => padT + plotH - ((v - minY) / (maxY - minY)) * plotH;

  const y1 = slope * minX + intercept;
  const y2 = slope * maxX + intercept;
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="font-mono tabular-nums">
          n = {points.length.toLocaleString()} · Pearson r = {pearsonR.toFixed(2)}
        </span>
        {groups.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {groups.map((g, idx) => (
              <span key={g} className="inline-flex items-center gap-1.5 text-slate-700">
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                />
                <span className="truncate max-w-[90px]">{g}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-56 overflow-visible"
          role="img"
          aria-label={`Scatter plot of ${yColumn} vs ${xColumn}`}
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = minY + t * (maxY - minY);
            const y = scaleY(val);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                {(t === 0 || t === 0.5 || t === 1) && (
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {formatCompactNumber(val)}
                  </text>
                )}
              </g>
            );
          })}

          {/* X-axis ticks */}
          {[0, 0.5, 1].map((t) => {
            const val = minX + t * (maxX - minX);
            const x = scaleX(val);
            return (
              <text
                key={t}
                x={x}
                y={height - 14}
                textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {formatCompactNumber(val)}
              </text>
            );
          })}

          {/* Axis labels */}
          <text
            x={padL + plotW / 2}
            y={height - 2}
            textAnchor="middle"
            className="fill-slate-600 text-[10px] font-mono"
          >
            {xColumn}
          </text>

          {/* Regression line */}
          <line
            x1={scaleX(minX)}
            y1={Math.max(padT, Math.min(padT + plotH, scaleY(y1)))}
            x2={scaleX(maxX)}
            y2={Math.max(padT, Math.min(padT + plotH, scaleY(y2)))}
            stroke="#0F172A"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            opacity={0.55}
          />

          {/* Data Points */}
          {points.map((pt, idx) => {
            const groupIdx = groups.indexOf(pt.group);
            const color =
              groupIdx >= 0
                ? SERIES_COLORS[groupIdx % SERIES_COLORS.length]
                : SERIES_COLORS[0];
            const isHovered = hoveredIdx === idx;
            return (
              <circle
                key={idx}
                cx={scaleX(pt.x)}
                cy={scaleY(pt.y)}
                r={isHovered ? 5.5 : 3.5}
                fill={color}
                fillOpacity={isHovered ? 1 : 0.78}
                stroke="#FFFFFF"
                strokeWidth={isHovered ? 1.5 : 0.75}
                className="cursor-pointer transition-transform"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {hovered && (
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 inline-block">
            {xColumn}: {formatCompactNumber(hovered.x)} · {yColumn}:{' '}
            {formatCompactNumber(hovered.y)}
            {groupColumn ? ` · ${groupColumn}: ${hovered.group}` : ''}
          </div>
        )}
      </div>
    </div>
  );
}

function GroupedBarChartSvg({
  rows,
  xColumn,
  yColumn,
}: {
  rows: Record<string, string>[];
  xColumn: string;
  yColumn: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { bars, maxVal } = useMemo(() => {
    const groups = new Map<string, { sum: number; count: number; min: number; max: number }>();
    for (const r of rows) {
      const cat = r[xColumn] || 'Missing';
      const yv = tryParseNumeric(r[yColumn] ?? '');
      if (yv === null) continue;
      const cur = groups.get(cat) ?? { sum: 0, count: 0, min: yv, max: yv };
      cur.sum += yv;
      cur.count += 1;
      if (yv < cur.min) cur.min = yv;
      if (yv > cur.max) cur.max = yv;
      groups.set(cat, cur);
    }

    const list = [...groups.entries()]
      .map(([label, stat]) => ({
        label,
        mean: stat.sum / stat.count,
        count: stat.count,
        min: stat.min,
        max: stat.max,
      }))
      .sort((a, b) => b.mean - a.mean)
      .slice(0, 8);

    const mx = list.reduce((m, b) => Math.max(m, Math.abs(b.mean)), 0) || 1;
    return { bars: list, maxVal: mx };
  }, [rows, xColumn, yColumn]);

  if (bars.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        No numeric observations available for {yColumn} grouped by {xColumn}.
      </div>
    );
  }

  const width = 460;
  const height = 220;
  const padL = 50;
  const padR = 14;
  const padT = 16;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const barSlot = plotW / bars.length;
  const barW = Math.min(44, barSlot * 0.62);

  const hovered = hoveredIdx !== null ? bars[hoveredIdx] : null;

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-mono tabular-nums text-slate-500">
        Mean {yColumn} across {bars.length} {xColumn} groups
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible"
        role="img"
        aria-label={`Grouped mean bar chart of ${yColumn} by ${xColumn}`}
      >
        {[0, 0.5, 1].map((t) => {
          const val = t * maxVal;
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {formatCompactNumber(val)}
              </text>
            </g>
          );
        })}

        {bars.map((bar, idx) => {
          const barH = Math.max(3, (Math.max(0, bar.mean) / maxVal) * plotH);
          const x = padL + idx * barSlot + (barSlot - barW) / 2;
          const y = padT + plotH - barH;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={bar.label}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={3}
                fill={isHovered ? '#1D4ED8' : '#2563EB'}
                fillOpacity={isHovered ? 1 : 0.85}
              />
              <text
                x={x + barW / 2}
                y={y - 5}
                textAnchor="middle"
                className="fill-slate-700 text-[9px] font-mono tabular-nums"
              >
                {formatCompactNumber(bar.mean)}
              </text>
              <text
                x={x + barW / 2}
                y={height - 20}
                textAnchor="middle"
                className="fill-slate-600 text-[10px]"
              >
                {bar.label.length > 10 ? `${bar.label.slice(0, 9)}…` : bar.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="text-[11px] font-mono tabular-nums text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 inline-block">
          {hovered.label}: mean {formatCompactNumber(hovered.mean)} · n={hovered.count} · range{' '}
          {formatCompactNumber(hovered.min)}–{formatCompactNumber(hovered.max)}
        </div>
      )}
    </div>
  );
}

function TimeSeriesChartSvg({
  rows,
  xColumn,
  yColumn,
}: {
  rows: Record<string, string>[];
  xColumn: string;
  yColumn: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { series, minY, maxY } = useMemo(() => {
    const byDate = new Map<string, { ts: number; sum: number; count: number }>();
    for (const r of rows) {
      const ts = tryParseDate(r[xColumn] ?? '');
      const yv = tryParseNumeric(r[yColumn] ?? '');
      if (ts === null || yv === null) continue;
      const dayKey = new Date(ts).toISOString().slice(0, 10);
      const cur = byDate.get(dayKey) ?? { ts, sum: 0, count: 0 };
      cur.sum += yv;
      cur.count += 1;
      byDate.set(dayKey, cur);
    }

    const sorted = [...byDate.entries()]
      .sort((a, b) => a[1].ts - b[1].ts)
      .map(([dateLabel, v]) => ({
        dateLabel,
        value: v.sum / v.count,
        count: v.count,
      }));

    // Downsample to max 60 points if needed
    const finalSeries =
      sorted.length <= 60
        ? sorted
        : sorted.filter((_, idx) => idx % Math.ceil(sorted.length / 60) === 0);

    if (finalSeries.length === 0) {
      return { series: [], minY: 0, maxY: 1 };
    }

    let mn = Infinity;
    let mx = -Infinity;
    for (const pt of finalSeries) {
      if (pt.value < mn) mn = pt.value;
      if (pt.value > mx) mx = pt.value;
    }

    return {
      series: finalSeries,
      minY: mn === mx ? mn - 1 : mn,
      maxY: mn === mx ? mx + 1 : mx,
    };
  }, [rows, xColumn, yColumn]);

  if (series.length < 2) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        Need at least 2 chronological points for {xColumn} and {yColumn}.
      </div>
    );
  }

  const width = 460;
  const height = 220;
  const padL = 50;
  const padR = 14;
  const padT = 14;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (idx: number) => padL + (idx / (series.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - ((val - minY) / (maxY - minY)) * plotH;

  const linePoints = series.map((pt, idx) => `${getX(idx)},${getY(pt.value)}`).join(' ');
  const areaPoints = `${padL},${padT + plotH} ${linePoints} ${getX(series.length - 1)},${padT + plotH}`;
  const hovered = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-mono tabular-nums text-slate-500">
        {series[0].dateLabel} to {series[series.length - 1].dateLabel} · {series.length} time points
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible"
        role="img"
        aria-label={`Time series chart of ${yColumn} over ${xColumn}`}
      >
        {[0, 0.5, 1].map((t) => {
          const val = minY + t * (maxY - minY);
          const y = getY(val);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {formatCompactNumber(val)}
              </text>
            </g>
          );
        })}

        <polygon points={areaPoints} fill="#2563EB" fillOpacity={0.09} />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#2563EB"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {series.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <circle
              key={pt.dateLabel}
              cx={getX(idx)}
              cy={getY(pt.value)}
              r={isHovered ? 5 : 2.8}
              fill={isHovered ? '#1D4ED8' : '#2563EB'}
              stroke="#FFFFFF"
              strokeWidth={1.2}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          );
        })}

        <text x={padL} y={height - 10} textAnchor="start" className="fill-slate-500 text-[10px] font-mono">
          {series[0].dateLabel}
        </text>
        <text
          x={width - padR}
          y={height - 10}
          textAnchor="end"
          className="fill-slate-500 text-[10px] font-mono"
        >
          {series[series.length - 1].dateLabel}
        </text>
      </svg>

      {hovered && (
        <div className="text-[11px] font-mono tabular-nums text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 inline-block">
          {hovered.dateLabel}: {formatCompactNumber(hovered.value)} (n={hovered.count})
        </div>
      )}
    </div>
  );
}

function CategoryBreakdownChart({
  rows,
  xColumn,
  groupColumn,
}: {
  rows: Record<string, string>[];
  xColumn: string;
  groupColumn?: string;
}) {
  const { categories, groups, maxTotal } = useMemo(() => {
    const catTotals = new Map<string, Map<string, number>>();
    const groupTotals = new Map<string, number>();

    for (const r of rows) {
      const xVal = r[xColumn] || 'Missing';
      const gVal = groupColumn && groupColumn !== xColumn ? r[groupColumn] || 'Missing' : 'Count';
      if (!catTotals.has(xVal)) catTotals.set(xVal, new Map());
      const inner = catTotals.get(xVal)!;
      inner.set(gVal, (inner.get(gVal) ?? 0) + 1);
      groupTotals.set(gVal, (groupTotals.get(gVal) ?? 0) + 1);
    }

    const topGroups = [...groupTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([g]) => g);

    const catList = [...catTotals.entries()]
      .map(([name, inner]) => {
        const total = [...inner.values()].reduce((s, c) => s + c, 0);
        return { name, total, inner };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);

    const mx = catList.reduce((m, c) => Math.max(m, c.total), 1);
    return { categories: catList, groups: topGroups, maxTotal: mx };
  }, [rows, xColumn, groupColumn]);

  if (categories.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        No categorical records found for {xColumn}.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
          {groups.map((g, idx) => (
            <span key={g} className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              <span>{g}</span>
            </span>
          ))}
        </div>
      )}

      <div className="space-y-2.5 pt-1">
        {categories.map((cat) => (
          <div key={cat.name} className="text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-medium text-slate-800 truncate">{cat.name}</span>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                {cat.total.toLocaleString()} (
                {((cat.total / Math.max(1, rows.length)) * 100).toFixed(1)}%)
              </span>
            </div>
            <div className="w-full h-3 bg-slate-100 rounded-sm overflow-hidden flex">
              {groups.map((g, idx) => {
                const count = cat.inner.get(g) ?? 0;
                if (count === 0) return null;
                const widthPct = (count / maxTotal) * 100;
                return (
                  <div
                    key={g}
                    title={`${cat.name} · ${g}: ${count}`}
                    style={{
                      width: `${Math.max(1.5, widthPct)}%`,
                      backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length],
                    }}
                    className="h-full border-r border-white last:border-r-0"
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Main View ---------------- */

export const AnalyticsChartsView: React.FC<AnalyticsChartsViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  analysisError,
  onRetryAnalysis,
  onNavigateTab,
}) => {
  const numericCols = useMemo(
    () => profile.columns.filter((c) => c.inferredType.startsWith('Numeric')),
    [profile.columns]
  );
  const categoricalCols = useMemo(
    () =>
      profile.columns.filter(
        (c) => c.inferredType === 'Categorical' || c.inferredType === 'Boolean'
      ),
    [profile.columns]
  );
  const dateCols = useMemo(
    () => profile.columns.filter((c) => c.inferredType === 'DateTime'),
    [profile.columns]
  );

  // Interactive Chart Explorer state
  const defaultExplorerMode: ChartRecommendation['chartType'] =
    numericCols.length >= 2
      ? 'scatter'
      : categoricalCols.length >= 1 && numericCols.length >= 1
      ? 'grouped_bar'
      : dateCols.length >= 1 && numericCols.length >= 1
      ? 'time_series'
      : 'category_breakdown';

  const [explorerMode, setExplorerMode] =
    useState<ChartRecommendation['chartType']>(defaultExplorerMode);
  const [explorerX, setExplorerX] = useState<string>(
    defaultExplorerMode === 'scatter'
      ? numericCols[0]?.name ?? ''
      : defaultExplorerMode === 'time_series'
      ? dateCols[0]?.name ?? ''
      : categoricalCols[0]?.name ?? profile.columns[0]?.name ?? ''
  );
  const [explorerY, setExplorerY] = useState<string>(
    numericCols[1]?.name ?? numericCols[0]?.name ?? ''
  );
  const [explorerGroup, setExplorerGroup] = useState<string>(
    categoricalCols[categoricalCols.length - 1]?.name ?? ''
  );

  const [hoveredCorrCell, setHoveredCorrCell] = useState<{
    row: string;
    col: string;
    val: number;
  } | null>(null);

  const validColumnSet = useMemo(
    () => new Set(profile.columns.map((c) => c.name)),
    [profile.columns]
  );

  const activeCharts = useMemo(() => {
    const aiCharts = (analysis?.recommendedCharts ?? []).filter((ch) => {
      if (!validColumnSet.has(ch.xColumn)) return false;
      if (ch.yColumn && !validColumnSet.has(ch.yColumn)) return false;
      if (ch.groupColumn && !validColumnSet.has(ch.groupColumn)) return false;
      return true;
    });
    if (aiCharts.length > 0) return aiCharts;
    return computeAutoCharts(profile);
  }, [analysis?.recommendedCharts, profile, validColumnSet]);

  const missingColumns = useMemo(
    () =>
      profile.columns
        .filter((c) => c.missingCount > 0)
        .sort((a, b) => b.missingPct - a.missingPct),
    [profile.columns]
  );

  const distributionColumns = useMemo(
    () =>
      profile.columns
        .filter((c) => c.numericStats || (c.categoricalStats && c.uniqueCount <= 25))
        .slice(0, 9),
    [profile.columns]
  );

  const renderChartBody = (chart: {
    chartType: ChartRecommendation['chartType'];
    xColumn: string;
    yColumn?: string;
    groupColumn?: string;
  }) => {
    if (chart.chartType === 'scatter' && chart.yColumn) {
      return (
        <ScatterPlotSvg
          rows={profile.chartRows}
          xColumn={chart.xColumn}
          yColumn={chart.yColumn}
          groupColumn={chart.groupColumn}
        />
      );
    }
    if (chart.chartType === 'grouped_bar' && chart.yColumn) {
      return (
        <GroupedBarChartSvg
          rows={profile.chartRows}
          xColumn={chart.xColumn}
          yColumn={chart.yColumn}
        />
      );
    }
    if (chart.chartType === 'time_series' && chart.yColumn) {
      return (
        <TimeSeriesChartSvg
          rows={profile.chartRows}
          xColumn={chart.xColumn}
          yColumn={chart.yColumn}
        />
      );
    }
    return (
      <CategoryBreakdownChart
        rows={profile.chartRows}
        xColumn={chart.xColumn}
        groupColumn={chart.groupColumn}
      />
    );
  };

  return (
    <div className="space-y-8">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Records</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {profile.rowCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.fileFormat} · {formatBytes(profile.fileSizeBytes)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Schema Mix</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {profile.columnCount} cols
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {numericCols.length} numeric · {categoricalCols.length} cat
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Cell Completeness</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {profile.completenessPct.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {profile.missingCells.toLocaleString()} missing cells
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Duplicate Rows</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {profile.duplicateRowCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.duplicateRowCount === 0 ? 'All rows unique' : 'Deduplication advised'}
          </p>
        </div>
      </div>

      {/* Executive AI Assessment Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        {isAnalyzing ? (
          <div className="space-y-2.5" aria-busy="true">
            <div className="h-3.5 w-44 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 w-2/3 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 w-full bg-slate-100 rounded animate-pulse" />
          </div>
        ) : analysisError ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">AI advisory paused</p>
                <p className="text-slate-600 mt-0.5">{analysisError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Gemini Analysis</span>
            </button>
          </div>
        ) : analysis ? (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-blue-600">
                  {analysis.datasetOverview.inferredDomain}
                </span>
                {analysis.analyticalObjectives[0] && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Top Model:{' '}
                      <strong className="text-slate-900 font-medium">
                        {analysis.analyticalObjectives[0].bestAlgorithm}
                      </strong>
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {analysis.datasetOverview.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('objectives')}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <span>Objectives &amp; Variables</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('algorithms')}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <span>Ranked ML Algorithms</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Recommended Exploratory Charts */}
      {activeCharts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dataset Visual Analytics
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {analysis?.recommendedCharts?.length
                  ? 'Charts dynamically selected by Gemini for your dataset schema and analytical objectives.'
                  : 'Exploratory graphs automatically generated from your dataset columns and correlations.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activeCharts.map((chart, idx) => (
              <div
                key={`${chart.chartType}-${chart.xColumn}-${idx}`}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-mono tabular-nums font-medium text-slate-700">
                      0{idx + 1}.
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">
                      {chart.chartType.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{chart.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{chart.rationale}</p>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  {renderChartBody(chart)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Relationship Explorer + Correlation Matrix */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div
          className={`${
            profile.correlationMatrix ? 'xl:col-span-7' : 'xl:col-span-12'
          } bg-white border border-slate-200 rounded-xl p-5 space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Interactive Relationship Explorer
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect any variable pair, cohort metric, or chronological trend.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
              {(
                [
                  { id: 'scatter', label: 'Scatter', disabled: numericCols.length < 2 },
                  {
                    id: 'grouped_bar',
                    label: 'Category vs Metric',
                    disabled: categoricalCols.length < 1 || numericCols.length < 1,
                  },
                  {
                    id: 'time_series',
                    label: 'Time Trend',
                    disabled: dateCols.length < 1 || numericCols.length < 1,
                  },
                  {
                    id: 'category_breakdown',
                    label: 'Breakdown',
                    disabled: categoricalCols.length < 1,
                  },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  disabled={mode.disabled}
                  onClick={() => {
                    setExplorerMode(mode.id);
                    if (mode.id === 'scatter') {
                      if (!numericCols.some((c) => c.name === explorerX)) {
                        setExplorerX(numericCols[0]?.name ?? '');
                      }
                      if (!numericCols.some((c) => c.name === explorerY)) {
                        setExplorerY(numericCols[1]?.name ?? numericCols[0]?.name ?? '');
                      }
                    } else if (mode.id === 'time_series') {
                      setExplorerX(dateCols[0]?.name ?? '');
                      if (!numericCols.some((c) => c.name === explorerY)) {
                        setExplorerY(numericCols[0]?.name ?? '');
                      }
                    } else {
                      if (!categoricalCols.some((c) => c.name === explorerX)) {
                        setExplorerX(categoricalCols[0]?.name ?? '');
                      }
                    }
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-35 disabled:pointer-events-none ${
                    explorerMode === mode.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Axis Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="exp-x" className="block text-slate-500 mb-1">
                X-Axis Column
              </label>
              <select
                id="exp-x"
                value={explorerX}
                onChange={(e) => setExplorerX(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono"
              >
                {(explorerMode === 'scatter'
                  ? numericCols
                  : explorerMode === 'time_series'
                  ? dateCols
                  : categoricalCols
                ).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {explorerMode !== 'category_breakdown' && (
              <div>
                <label htmlFor="exp-y" className="block text-slate-500 mb-1">
                  Y-Axis Numeric Metric
                </label>
                <select
                  id="exp-y"
                  value={explorerY}
                  onChange={(e) => setExplorerY(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono"
                >
                  {numericCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(explorerMode === 'scatter' || explorerMode === 'category_breakdown') &&
              categoricalCols.length > 0 && (
                <div>
                  <label htmlFor="exp-group" className="block text-slate-500 mb-1">
                    Group / Color By
                  </label>
                  <select
                    id="exp-group"
                    value={explorerGroup}
                    onChange={(e) => setExplorerGroup(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono"
                  >
                    <option value="">None</option>
                    {categoricalCols.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
          </div>

          <div className="pt-2">
            {renderChartBody({
              chartType: explorerMode,
              xColumn: explorerX,
              yColumn: explorerY,
              groupColumn: explorerGroup || undefined,
            })}
          </div>
        </div>

        {/* Correlation Matrix Heatmap */}
        {profile.correlationMatrix && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Numeric Correlation Matrix (Pearson r)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any cell to plot that pair in the Relationship Explorer.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="border-collapse text-[10px] font-mono tabular-nums w-full">
                <thead>
                  <tr>
                    <th className="p-1" />
                    {profile.correlationMatrix.columns.map((col) => (
                      <th
                        key={col}
                        title={col}
                        className="p-1 font-normal text-slate-500 text-center max-w-[54px] truncate"
                      >
                        {col.length > 7 ? `${col.slice(0, 6)}…` : col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {profile.correlationMatrix.columns.map((rowCol, i) => (
                    <tr key={rowCol}>
                      <td
                        title={rowCol}
                        className="pr-2 py-1 text-right text-slate-600 max-w-[78px] truncate"
                      >
                        {rowCol.length > 10 ? `${rowCol.slice(0, 9)}…` : rowCol}
                      </td>
                      {profile.correlationMatrix!.matrix[i].map((val, j) => {
                        const abs = Math.abs(val);
                        const bg =
                          i === j
                            ? 'rgba(15, 23, 42, 0.08)'
                            : val > 0
                            ? `rgba(37, 99, 235, ${0.08 + abs * 0.65})`
                            : `rgba(217, 119, 6, ${0.08 + abs * 0.65})`;
                        const darkText = abs < 0.55 || i === j;
                        return (
                          <td key={`${i}-${j}`} className="p-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (i !== j) {
                                  setExplorerMode('scatter');
                                  setExplorerX(rowCol);
                                  setExplorerY(profile.correlationMatrix!.columns[j]);
                                }
                              }}
                              onMouseEnter={() =>
                                setHoveredCorrCell({
                                  row: rowCol,
                                  col: profile.correlationMatrix!.columns[j],
                                  val,
                                })
                              }
                              onMouseLeave={() => setHoveredCorrCell(null)}
                              style={{ backgroundColor: bg }}
                              className={`w-full h-7 rounded-xs flex items-center justify-center transition-opacity ${
                                darkText ? 'text-slate-900' : 'text-white'
                              } ${i === j ? 'cursor-default' : 'cursor-pointer hover:opacity-85'}`}
                            >
                              {val.toFixed(2)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-[11px] font-mono tabular-nums text-slate-600 h-5">
              {hoveredCorrCell
                ? `${hoveredCorrCell.row} × ${hoveredCorrCell.col}: r = ${hoveredCorrCell.val.toFixed(3)}`
                : 'Blue = positive correlation · Amber = negative correlation'}
            </div>
          </div>
        )}
      </section>

      {/* Missingness Chart (shown if dataset has missing values) */}
      {missingColumns.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Missing Value Profile Across Columns
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Columns with incomplete observations requiring imputation or exclusion.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('quality')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Inspect Full Schema
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missingColumns.map((col) => (
              <div key={col.name} className="text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono font-medium text-slate-900">{col.name}</span>
                  <span className="font-mono tabular-nums text-amber-700">
                    {col.missingCount.toLocaleString()} missing ({col.missingPct.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      col.missingPct >= 30 ? 'bg-red-600' : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.max(2, Math.min(100, col.missingPct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Column Distributions Grid */}
      {distributionColumns.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Column Distributions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Histograms for numeric variables and frequency breakdowns for categorical columns.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('quality')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              <span>All {profile.columnCount} Columns</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {distributionColumns.map((col) => (
              <div
                key={col.name}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-slate-900 truncate">
                      {col.name}
                    </p>
                    <p className="text-[11px] text-slate-500">{col.inferredType}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                    {col.uniqueCount.toLocaleString()} unique
                  </span>
                </div>

                {col.numericStats && (
                  <div>
                    <svg
                      viewBox="0 0 240 72"
                      className="w-full h-18 overflow-visible"
                      role="img"
                      aria-label={`Histogram of ${col.name}`}
                    >
                      {col.numericStats.histogram.map((bin, idx, arr) => {
                        const maxC = Math.max(
                          ...col.numericStats!.histogram.map((b) => b.count),
                          1
                        );
                        const gap = 3;
                        const bw = (240 - gap * (arr.length - 1)) / arr.length;
                        const bh = Math.max(2, (bin.count / maxC) * 56);
                        return (
                          <rect
                            key={idx}
                            x={idx * (bw + gap)}
                            y={58 - bh}
                            width={bw}
                            height={bh}
                            rx={1.5}
                            className="fill-blue-600/80"
                          />
                        );
                      })}
                    </svg>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 pt-1 border-t border-slate-100">
                      <span>min {formatCompactNumber(col.numericStats.min)}</span>
                      <span>mean {formatCompactNumber(col.numericStats.mean)}</span>
                      <span>max {formatCompactNumber(col.numericStats.max)}</span>
                    </div>
                  </div>
                )}

                {!col.numericStats && col.categoricalStats && (
                  <div className="space-y-1.5">
                    {col.categoricalStats.topValues.slice(0, 4).map((item) => (
                      <div key={item.value} className="text-[11px]">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-slate-700 truncate">{item.value}</span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {item.pct.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-slate-800 rounded-full"
                            style={{ width: `${Math.max(3, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
