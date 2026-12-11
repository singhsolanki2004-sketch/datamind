import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { DatasetProfile } from '../types/analytics';

interface DataPreviewGridProps {
  profile: DatasetProfile;
  onSheetChange: (sheetName: string) => void;
}

export const DataPreviewGrid: React.FC<DataPreviewGridProps> = ({
  profile,
  onSheetChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return profile.previewRows;
    const q = searchQuery.toLowerCase();
    return profile.previewRows.filter((row) =>
      profile.columns.some((col) =>
        String(row[col.name] ?? '')
          .toLowerCase()
          .includes(q)
      )
    );
  }, [profile.previewRows, profile.columns, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRows.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Dataset Records Preview
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            Showing {visibleRows.length} of {filteredRows.length.toLocaleString()} sampled rows
            {profile.rowCount > profile.previewRows.length
              ? ` (from ${profile.rowCount.toLocaleString()} total rows)`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile.sheetNames.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="sheet-select" className="text-xs text-slate-500 whitespace-nowrap">
                Workbook Sheet
              </label>
              <select
                id="sheet-select"
                value={profile.activeSheet}
                onChange={(e) => {
                  setPage(0);
                  onSheetChange(e.target.value);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {profile.sheetNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Search values across rows..."
              aria-label="Search dataset rows"
              className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
              <th className="py-2.5 px-3 text-right font-mono font-medium text-slate-400 w-12 border-r border-slate-200">
                #
              </th>
              {profile.columns.map((col) => {
                const isNumeric = col.inferredType.startsWith('Numeric');
                return (
                  <th
                    key={col.name}
                    className={`py-2.5 px-3.5 font-medium whitespace-nowrap ${
                      isNumeric ? 'text-right' : 'text-left'
                    }`}
                  >
                    <div className="font-mono text-slate-900">{col.name}</div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {col.inferredType}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={profile.columns.length + 1}
                  className="py-12 text-center text-slate-500"
                >
                  No records match "{searchQuery}".
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rowIdx) => {
                const absoluteIdx = safePage * pageSize + rowIdx + 1;
                return (
                  <tr key={absoluteIdx} className="hover:bg-slate-50/70 h-9">
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400 border-r border-slate-100">
                      {absoluteIdx}
                    </td>
                    {profile.columns.map((col) => {
                      const val = row[col.name] ?? '';
                      const isNumeric = col.inferredType.startsWith('Numeric');
                      return (
                        <td
                          key={col.name}
                          className={`py-2 px-3.5 max-w-[220px] truncate ${
                            isNumeric
                              ? 'text-right font-mono tabular-nums text-slate-800'
                              : 'text-left text-slate-700'
                          }`}
                          title={val}
                        >
                          {val === '' ? (
                            <span className="text-slate-300 font-mono">null</span>
                          ) : (
                            val
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span className="font-mono tabular-nums">
          Page {safePage + 1} of {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
