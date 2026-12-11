import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Search,
} from 'lucide-react';
import type { ColumnProfile, DatasetProfile, QualitySeverity } from '../types/analytics';
import { formatBytes, formatCompactNumber } from '../utils/datasetProfiler';

interface DataQualityViewProps {
  profile: DatasetProfile;
}

type ColumnFilterTab = 'all' | 'numeric' | 'categorical' | 'flagged';

function SeverityMarker({ severity, text }: { severity: QualitySeverity; text: string }) {
  if (severity === 'critical') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
        <span>{text}</span>
      </span>
    );
  }
  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>{text}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      <span>{text}</span>
    </span>
  );
}

function ColumnDetailInspector({ column }: { column: ColumnProfile }) {
  const maxHistCount = column.numericStats
    ? Math.max(...column.numericStats.histogram.map((h) => h.count), 1)
    : 1;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
          <span>Column {column.index + 1}</span>
          <span>{column.inferredType}</span>
        </div>
        <h3 className="text-base font-semibold text-slate-900 font-mono break-all">
          {column.name}
        </h3>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-4 text-xs">
        <div>
          <p className="text-slate-500">Non-Null</p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {column.nonNullCount.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Missing</p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {column.missingCount.toLocaleString()} ({column.missingPct.toFixed(1)}%)
          </p>
        </div>
        <div>
          <p className="text-slate-500">Distinct Values</p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {column.uniqueCount.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Uniqueness</p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {column.uniquenessPct.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Numeric Histogram & Quartiles */}
      {column.numericStats && (
        <div className="border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
            <span className="font-medium text-slate-800">Distribution Histogram</span>
            <span className="font-mono tabular-nums">
              Skew {column.numericStats.skewness.toFixed(2)}
            </span>
          </div>
          <svg
            viewBox="0 0 280 96"
            className="w-full h-24 overflow-visible"
            role="img"
            aria-label={`Histogram for ${column.name}`}
          >
            {column.numericStats.histogram.map((bin, idx, arr) => {
              const barGap = 4;
              const barWidth = (280 - barGap * (arr.length - 1)) / arr.length;
              const barHeight = Math.max(3, (bin.count / maxHistCount) * 72);
              const x = idx * (barWidth + barGap);
              const y = 74 - barHeight;
              return (
                <g key={`${bin.label}-${idx}`}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={2}
                    className="fill-blue-600/85"
                  />
                  {idx === 0 || idx === arr.length - 1 ? (
                    <text
                      x={idx === 0 ? x : x + barWidth}
                      y={92}
                      textAnchor={idx === 0 ? 'start' : 'end'}
                      className="fill-slate-500 text-[9px] font-mono"
                    >
                      {bin.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>

          <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-100 text-xs">
            <div>
              <p className="text-slate-500">Min</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {formatCompactNumber(column.numericStats.min)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Median</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {formatCompactNumber(column.numericStats.median)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Max</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {formatCompactNumber(column.numericStats.max)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Mean</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {formatCompactNumber(column.numericStats.mean)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Std Dev</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {formatCompactNumber(column.numericStats.stdDev)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">IQR Outliers</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {column.numericStats.iqrOutliers.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Categorical Top Frequencies */}
      {column.categoricalStats && column.categoricalStats.topValues.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between text-xs mb-3">
            <span className="font-medium text-slate-800">Top Frequencies</span>
            <span className="text-slate-500 font-mono tabular-nums">
              Entropy {column.categoricalStats.entropy.toFixed(2)} bits
            </span>
          </div>
          <div className="space-y-2.5">
            {column.categoricalStats.topValues.map((item) => (
              <div key={item.value} className="text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-slate-800 truncate font-medium" title={item.value}>
                    {item.value}
                  </span>
                  <span className="text-slate-500 font-mono tabular-nums shrink-0">
                    {item.count.toLocaleString()} ({item.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-800 rounded-full"
                    style={{ width: `${Math.max(3, Math.min(100, item.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Date Range */}
      {column.dateStats && (
        <div className="border-t border-slate-200 pt-4 text-xs">
          <p className="font-medium text-slate-800 mb-2">Temporal Span</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-slate-500">Earliest</p>
              <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                {column.dateStats.minDate}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Latest</p>
              <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                {column.dateStats.maxDate}
              </p>
            </div>
          </div>
          <p className="text-slate-500 mt-2 font-mono tabular-nums">
            Total span: {column.dateStats.spanDays.toLocaleString()} days
          </p>
        </div>
      )}

      {/* Sample Values */}
      {column.sampleValues.length > 0 && (
        <div className="border-t border-slate-200 pt-4 text-xs">
          <p className="font-medium text-slate-800 mb-1.5">Distinct Samples</p>
          <p className="text-slate-600 font-mono leading-relaxed break-words">
            {column.sampleValues.join(' · ')}
          </p>
        </div>
      )}

      {/* Quality Flags */}
      <div className="border-t border-slate-200 pt-4">
        <p className="text-xs font-medium text-slate-800 mb-2">Quality Checks</p>
        {column.flags.length === 0 ? (
          <SeverityMarker severity="nominal" text="No quality anomalies detected" />
        ) : (
          <div className="space-y-2.5">
            {column.flags.map((flag, i) => (
              <div key={i} className="text-xs">
                <SeverityMarker severity={flag.severity} text={flag.label} />
                <p className="text-slate-600 mt-0.5">{flag.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const DataQualityView: React.FC<DataQualityViewProps> = ({ profile }) => {
  const [filterTab, setFilterTab] = useState<ColumnFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColumnName, setSelectedColumnName] = useState<string>(
    profile.columns[0]?.name ?? ''
  );

  const filteredColumns = useMemo(() => {
    return profile.columns.filter((col) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !col.name.toLowerCase().includes(q) &&
          !col.inferredType.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (filterTab === 'numeric') {
        return col.inferredType.startsWith('Numeric');
      }
      if (filterTab === 'categorical') {
        return col.inferredType === 'Categorical' || col.inferredType === 'Boolean';
      }
      if (filterTab === 'flagged') {
        return col.flags.length > 0;
      }
      return true;
    });
  }, [profile.columns, filterTab, searchQuery]);

  const activeColumn = useMemo(() => {
    return (
      profile.columns.find((c) => c.name === selectedColumnName) ??
      filteredColumns[0] ??
      profile.columns[0]
    );
  }, [profile.columns, filteredColumns, selectedColumnName]);

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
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
          <p className="text-xs text-slate-500">Schema Width</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {profile.columnCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.qualitySummary.healthyColumns} nominal ·{' '}
            {profile.qualitySummary.warnings + profile.qualitySummary.criticalIssues} flagged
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
            {profile.duplicateRowCount === 0
              ? 'All records unique'
              : 'Deduplication advised'}
          </p>
        </div>
      </div>

      {/* Data Quality Highlights */}
      <section className="bg-white border border-slate-200 rounded-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Automated Data Quality Diagnostics
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic checks for missingness, zero-variance fields, skewness, and leakage risks.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            {profile.qualitySummary.highlights.length} findings
          </span>
        </div>
        <div className="divide-y divide-slate-200">
          {profile.qualitySummary.highlights.map((item, idx) => (
            <div key={idx} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
              <div className="sm:w-24 shrink-0 pt-0.5">
                <SeverityMarker
                  severity={item.severity}
                  text={
                    item.severity === 'critical'
                      ? 'Critical'
                      : item.severity === 'warning'
                      ? 'Attention'
                      : 'Healthy'
                  }
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Column Schema + Inspector Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'All Columns' },
                  { id: 'numeric', label: 'Numeric' },
                  { id: 'categorical', label: 'Categorical' },
                  { id: 'flagged', label: 'Flagged' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns..."
                aria-label="Filter columns"
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Column</th>
                  <th className="py-2.5 px-3">Inferred Type</th>
                  <th className="py-2.5 px-3 text-right">Missing</th>
                  <th className="py-2.5 px-3 text-right">Unique</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredColumns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No columns match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredColumns.map((col) => {
                    const isSelected = activeColumn?.name === col.name;
                    const worstSeverity: QualitySeverity = col.flags.some(
                      (f) => f.severity === 'critical'
                    )
                      ? 'critical'
                      : col.flags.some((f) => f.severity === 'warning')
                      ? 'warning'
                      : 'nominal';
                    const statusText =
                      col.flags.length === 0
                        ? 'Nominal'
                        : col.flags.map((f) => f.label).slice(0, 1)[0];

                    return (
                      <tr
                        key={col.name}
                        onClick={() => setSelectedColumnName(col.name)}
                        className={`cursor-pointer transition-colors h-10 ${
                          isSelected
                            ? 'bg-blue-50/60'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-900 max-w-[180px] truncate">
                          {col.name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {col.inferredType}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {col.missingPct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {col.uniqueCount.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4">
                          <SeverityMarker severity={worstSeverity} text={statusText} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4">
          {activeColumn ? (
            <ColumnDetailInspector column={activeColumn} />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-500">
              Select a column from the schema table to inspect distributions and quality flags.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
