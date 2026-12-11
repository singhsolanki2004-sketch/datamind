import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CategoricalStats,
  ColumnProfile,
  DatasetProfile,
  DatasetQualityHighlight,
  DateStats,
  InferredDataType,
  NumericStats,
  QualityFlag,
} from '../types/analytics';

export interface ParsedWorkbook {
  fileName: string;
  fileFormat: 'CSV' | 'Excel' | 'Sample';
  fileSizeBytes: number;
  sheetNames: string[];
  sheets: Record<string, { headers: string[]; rows: Record<string, string>[] }>;
}

const MISSING_TOKENS = new Set(['', 'null', 'na', 'n/a', 'nan', 'none', 'undefined', '-', '--', '?']);

function normalizeCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  return MISSING_TOKENS.has(str.toLowerCase()) ? '' : str;
}

export function tryParseNumeric(val: string): number | null {
  if (!val) return null;
  const cleaned = val.replace(/[$,\s%]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function tryParseDate(val: string): number | null {
  if (!val || val.length < 6) return null;
  // Avoid treating plain numbers like "2024" or "123456" as timestamps
  if (/^-?\d+(\.\d+)?$/.test(val)) return null;
  // Require date-like separators or month names
  if (!/[-/T:\s]/.test(val)) return null;
  const ts = Date.parse(val);
  return Number.isNaN(ts) ? null : ts;
}

function isBooleanToken(val: string): boolean {
  const low = val.toLowerCase();
  return (
    low === 'true' ||
    low === 'false' ||
    low === 'yes' ||
    low === 'no' ||
    low === 'y' ||
    low === 'n' ||
    low === '0' ||
    low === '1'
  );
}

function computeNumericStats(numbers: number[]): NumericStats {
  const sorted = [...numbers].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;

  const quantile = (q: number): number => {
    const pos = (n - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  };

  const q1 = quantile(0.25);
  const median = quantile(0.5);
  const q3 = quantile(0.75);
  const iqr = q3 - q1;

  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  if (stdDev > 0 && n > 2) {
    const m3 = sorted.reduce((acc, v) => acc + ((v - mean) / stdDev) ** 3, 0) / n;
    skewness = m3;
  }

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const iqrOutliers =
    iqr === 0 ? 0 : sorted.filter((v) => v < lowerFence || v > upperFence).length;

  // Build 8-bin histogram
  const binCount = max === min ? 1 : 8;
  const histogram: { label: string; count: number }[] = [];
  if (binCount === 1) {
    histogram.push({ label: formatCompactNumber(min), count: n });
  } else {
    const step = (max - min) / binCount;
    const counts = new Array<number>(binCount).fill(0);
    for (const v of sorted) {
      let idx = Math.floor((v - min) / step);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      counts[idx] += 1;
    }
    for (let i = 0; i < binCount; i++) {
      const start = min + i * step;
      histogram.push({
        label: formatCompactNumber(start),
        count: counts[i],
      });
    }
  }

  return {
    min,
    max,
    mean,
    median,
    stdDev,
    q1,
    q3,
    iqrOutliers,
    skewness,
    histogram,
  };
}

function computeCategoricalStats(values: string[]): CategoricalStats {
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const total = values.length || 1;
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  let entropy = 0;
  for (const [, c] of sorted) {
    const p = c / total;
    if (p > 0) entropy -= p * Math.log2(p);
  }

  const topValues = sorted.slice(0, 6).map(([value, count]) => ({
    value,
    count,
    pct: (count / total) * 100,
  }));

  return { topValues, entropy };
}

function computeDateStats(timestamps: number[]): DateStats {
  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);
  const spanDays = Math.max(0, Math.round((maxTs - minTs) / (1000 * 60 * 60 * 24)));
  return {
    minDate: new Date(minTs).toISOString().slice(0, 10),
    maxDate: new Date(maxTs).toISOString().slice(0, 10),
    spanDays,
  };
}

export function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return val.toLocaleString();
  return val.toFixed(2);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeHeaders(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = (h || '').trim() || `column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

export async function parseDatasetFile(file: File): Promise<ParsedWorkbook> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
    const text = await file.text();
    return parseCsvText(text, file.name, file.size, 'CSV');
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    if (!workbook.SheetNames.length) {
      throw new Error('The Excel workbook contains no readable sheets.');
    }

    const sheets: Record<string, { headers: string[]; rows: Record<string, string>[] }> = {};
    const validSheetNames: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        raw: false,
      });

      const nonEmptyRows = matrix.filter(
        (row) => Array.isArray(row) && row.some((cell) => normalizeCell(cell) !== '')
      );
      if (nonEmptyRows.length < 2) continue;

      const rawHeaders = (nonEmptyRows[0] as unknown[]).map((c) => String(c ?? ''));
      const headers = sanitizeHeaders(rawHeaders);

      const rows: Record<string, string>[] = [];
      for (let r = 1; r < nonEmptyRows.length; r++) {
        const rawRow = nonEmptyRows[r] as unknown[];
        const record: Record<string, string> = {};
        headers.forEach((h, idx) => {
          record[h] = normalizeCell(rawRow[idx]);
        });
        rows.push(record);
      }

      if (rows.length > 0) {
        validSheetNames.push(sheetName);
        sheets[sheetName] = { headers, rows };
      }
    }

    if (validSheetNames.length === 0) {
      throw new Error('No tabular data with headers and rows was found in this Excel file.');
    }

    return {
      fileName: file.name,
      fileFormat: 'Excel',
      fileSizeBytes: file.size,
      sheetNames: validSheetNames,
      sheets,
    };
  }

  throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
}

export function parseCsvText(
  csvText: string,
  fileName: string,
  fileSizeBytes: number,
  fileFormat: 'CSV' | 'Sample' = 'CSV'
): ParsedWorkbook {
  const result = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (result.errors.length > 0 && (!result.data || result.data.length === 0)) {
    throw new Error(`CSV parsing error: ${result.errors[0].message}`);
  }

  const rawFields = result.meta.fields ?? [];
  if (rawFields.length === 0 || result.data.length === 0) {
    throw new Error('The CSV file appears empty or lacks a valid header row.');
  }

  const headers = sanitizeHeaders(rawFields);
  const rows: Record<string, string>[] = result.data.map((raw) => {
    const cleanRow: Record<string, string> = {};
    rawFields.forEach((origHeader, idx) => {
      cleanRow[headers[idx]] = normalizeCell(raw[origHeader]);
    });
    return cleanRow;
  });

  return {
    fileName,
    fileFormat,
    fileSizeBytes,
    sheetNames: ['Sheet1'],
    sheets: {
      Sheet1: { headers, rows },
    },
  };
}

export function profileWorkbookSheet(
  workbook: ParsedWorkbook,
  sheetName?: string
): DatasetProfile {
  const activeSheet =
    sheetName && workbook.sheets[sheetName] ? sheetName : workbook.sheetNames[0];
  const { headers, rows } = workbook.sheets[activeSheet];

  const rowCount = rows.length;
  const columnCount = headers.length;
  const totalCells = rowCount * columnCount;

  // Duplicate detection
  const seenRowSignatures = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rows) {
    const signature = headers.map((h) => row[h] ?? '').join('\u0001');
    if (seenRowSignatures.has(signature)) {
      duplicateRowCount += 1;
    } else {
      seenRowSignatures.add(signature);
    }
  }

  let totalMissingCells = 0;
  const columns: ColumnProfile[] = headers.map((colName, index) => {
    const nonNullValues: string[] = [];
    for (const row of rows) {
      const v = row[colName] ?? '';
      if (v !== '') nonNullValues.push(v);
    }

    const nonNullCount = nonNullValues.length;
    const missingCount = rowCount - nonNullCount;
    totalMissingCells += missingCount;
    const missingPct = rowCount > 0 ? (missingCount / rowCount) * 100 : 0;

    const uniqueSet = new Set(nonNullValues);
    const uniqueCount = uniqueSet.size;
    const uniquenessPct = nonNullCount > 0 ? (uniqueCount / nonNullCount) * 100 : 0;

    // Sample distinct values
    const sampleValues = Array.from(uniqueSet).slice(0, 4);

    // Infer data type
    let inferredType: InferredDataType = 'Categorical';
    let numericStats: NumericStats | undefined;
    let categoricalStats: CategoricalStats | undefined;
    let dateStats: DateStats | undefined;

    if (nonNullCount > 0) {
      const boolMatches = nonNullValues.filter(isBooleanToken).length;
      const numericPairs = nonNullValues
        .map((v) => tryParseNumeric(v))
        .filter((n): n is number => n !== null);
      const datePairs = nonNullValues
        .map((v) => tryParseDate(v))
        .filter((d): d is number => d !== null);

      const numericRatio = numericPairs.length / nonNullCount;
      const dateRatio = datePairs.length / nonNullCount;
      const boolRatio = boolMatches / nonNullCount;

      const looksLikeIdName = /(^|_|-)(id|uuid|key|code|email|phone|ssn)$/i.test(colName);

      if (boolRatio >= 0.98 && uniqueCount <= 2) {
        inferredType = 'Boolean';
        categoricalStats = computeCategoricalStats(nonNullValues);
      } else if (dateRatio >= 0.85) {
        inferredType = 'DateTime';
        dateStats = computeDateStats(datePairs);
      } else if (numericRatio >= 0.9) {
        const allIntegers = numericPairs.every((n) => Number.isInteger(n));
        if (looksLikeIdName && uniquenessPct > 90) {
          inferredType = 'Identifier / Text';
          categoricalStats = computeCategoricalStats(nonNullValues);
        } else {
          inferredType = allIntegers ? 'Numeric (Integer)' : 'Numeric (Continuous)';
          numericStats = computeNumericStats(numericPairs);
        }
      } else {
        const avgLength =
          nonNullValues.reduce((acc, v) => acc + v.length, 0) / nonNullCount;
        if (
          (looksLikeIdName && uniquenessPct > 80) ||
          (uniquenessPct > 85 && uniqueCount > 20) ||
          avgLength > 48
        ) {
          inferredType = 'Identifier / Text';
        } else {
          inferredType = 'Categorical';
        }
        categoricalStats = computeCategoricalStats(nonNullValues);
      }
    }

    // Quality flags per column
    const flags: QualityFlag[] = [];

    if (missingPct >= 30) {
      flags.push({
        severity: 'critical',
        label: `${missingPct.toFixed(1)}% missing`,
        detail: `${missingCount.toLocaleString()} of ${rowCount.toLocaleString()} rows lack values; consider dropping or domain-specific imputation.`,
      });
    } else if (missingPct > 0) {
      flags.push({
        severity: 'warning',
        label: `${missingPct.toFixed(1)}% missing`,
        detail: `${missingCount.toLocaleString()} missing values require imputation before model training.`,
      });
    }

    if (nonNullCount > 1 && uniqueCount <= 1) {
      flags.push({
        severity: 'critical',
        label: 'Zero variance',
        detail: 'Constant column carries no predictive information and should be dropped.',
      });
    } else if (
      inferredType === 'Identifier / Text' &&
      uniquenessPct >= 95 &&
      rowCount >= 10
    ) {
      flags.push({
        severity: 'warning',
        label: 'Identifier / Leakage risk',
        detail: `${uniquenessPct.toFixed(0)}% unique values; exclude from feature matrix to avoid overfitting.`,
      });
    }

    if (numericStats) {
      if (Math.abs(numericStats.skewness) >= 1.5) {
        flags.push({
          severity: 'warning',
          label: `Skewed (${numericStats.skewness.toFixed(2)})`,
          detail: 'Strong distribution skew; log or Box-Cox / Yeo-Johnson transform recommended for linear models.',
        });
      }
      if (numericStats.iqrOutliers > 0) {
        const outlierPct = (numericStats.iqrOutliers / nonNullCount) * 100;
        if (outlierPct >= 5) {
          flags.push({
            severity: 'warning',
            label: `${numericStats.iqrOutliers} outliers`,
            detail: `${outlierPct.toFixed(1)}% of values lie outside 1.5x IQR bounds; consider robust scaling or winsorization.`,
          });
        }
      }
    }

    if (inferredType === 'Categorical' && uniqueCount > 15 && uniqueCount < rowCount * 0.85) {
      flags.push({
        severity: 'warning',
        label: `${uniqueCount} categories`,
        detail: 'Moderate-to-high cardinality; target encoding or rare-category grouping advised over naive one-hot.',
      });
    }

    return {
      name: colName,
      index,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      uniquenessPct,
      sampleValues,
      numericStats,
      categoricalStats,
      dateStats,
      flags,
    };
  });

  const completenessPct =
    totalCells > 0 ? ((totalCells - totalMissingCells) / totalCells) * 100 : 100;

  let criticalIssues = 0;
  let warnings = 0;
  let healthyColumns = 0;
  const highlights: DatasetQualityHighlight[] = [];

  for (const col of columns) {
    const hasCritical = col.flags.some((f) => f.severity === 'critical');
    const hasWarning = col.flags.some((f) => f.severity === 'warning');
    if (hasCritical) criticalIssues += 1;
    else if (hasWarning) warnings += 1;
    else healthyColumns += 1;
  }

  if (duplicateRowCount > 0) {
    highlights.push({
      severity: 'warning',
      title: `${duplicateRowCount.toLocaleString()} duplicate rows detected`,
      description:
        'Exact duplicate records can bias evaluation metrics and cause train-test leakage if not deduplicated first.',
    });
  }

  const highMissingCols = columns.filter((c) => c.missingPct >= 30);
  if (highMissingCols.length > 0) {
    highlights.push({
      severity: 'critical',
      title: `High missingness in ${highMissingCols.map((c) => c.name).join(', ')}`,
      description:
        'More than 30% of observations are empty. Evaluate whether missingness is informative (add missingness indicator) or drop the column.',
    });
  }

  const idCols = columns.filter((c) =>
    c.flags.some((f) => f.label === 'Identifier / Leakage risk')
  );
  if (idCols.length > 0) {
    highlights.push({
      severity: 'warning',
      title: `Identifier columns detected (${idCols.map((c) => c.name).join(', ')})`,
      description:
        'High-uniqueness keys should be kept for record joining only and excluded from training features.',
    });
  }

  const skewedCols = columns.filter(
    (c) => c.numericStats && Math.abs(c.numericStats.skewness) >= 1.5
  );
  if (skewedCols.length > 0) {
    highlights.push({
      severity: 'warning',
      title: `Skewed numeric distributions (${skewedCols.map((c) => c.name).join(', ')})`,
      description:
        'Tree ensembles handle skewness natively, while linear, distance-based, and neural models benefit from monotonic power/log transforms.',
    });
  }

  if (highlights.length === 0) {
    highlights.push({
      severity: 'nominal',
      title: 'Clean structural profile across columns',
      description:
        'No severe missingness, zero-variance fields, or exact duplicate rows were detected during profiling.',
    });
  }

  // Compute Pearson correlation matrix across up to 10 numeric columns
  const numericCols = columns
    .filter((c) => c.inferredType.startsWith('Numeric') && c.numericStats && c.numericStats.stdDev > 0)
    .slice(0, 10);

  let correlationMatrix: { columns: string[]; matrix: number[][] } | undefined;
  if (numericCols.length >= 2) {
    const colNames = numericCols.map((c) => c.name);
    const parsedVectors = colNames.map((name) =>
      rows.map((r) => tryParseNumeric(r[name] ?? ''))
    );

    const matrix: number[][] = colNames.map((_, i) =>
      colNames.map((__, j) => {
        if (i === j) return 1;
        const vecA = parsedVectors[i];
        const vecB = parsedVectors[j];
        const pairs: [number, number][] = [];
        for (let k = 0; k < rows.length; k++) {
          const a = vecA[k];
          const b = vecB[k];
          if (a !== null && b !== null) pairs.push([a, b]);
        }
        if (pairs.length < 3) return 0;
        const n = pairs.length;
        let sumA = 0;
        let sumB = 0;
        for (const [a, b] of pairs) {
          sumA += a;
          sumB += b;
        }
        const meanA = sumA / n;
        const meanB = sumB / n;
        let num = 0;
        let denA = 0;
        let denB = 0;
        for (const [a, b] of pairs) {
          const da = a - meanA;
          const db = b - meanB;
          num += da * db;
          denA += da * da;
          denB += db * db;
        }
        const denom = Math.sqrt(denA * denB);
        if (denom === 0) return 0;
        return Math.max(-1, Math.min(1, num / denom));
      })
    );
    correlationMatrix = { columns: colNames, matrix };
  }

  // Pick up to 8 representative rows for Gemini prompt (evenly spaced)
  const sampleRowsForAI: Record<string, string>[] = [];
  if (rows.length <= 8) {
    sampleRowsForAI.push(...rows);
  } else {
    const step = (rows.length - 1) / 7;
    for (let i = 0; i < 8; i++) {
      sampleRowsForAI.push(rows[Math.round(i * step)]);
    }
  }

  // Keep up to 2500 evenly sampled rows for client-side interactive charts
  const chartRows: Record<string, string>[] = [];
  if (rows.length <= 2500) {
    chartRows.push(...rows);
  } else {
    const step = (rows.length - 1) / 2499;
    for (let i = 0; i < 2500; i++) {
      chartRows.push(rows[Math.round(i * step)]);
    }
  }

  return {
    fileName: workbook.fileName,
    fileFormat: workbook.fileFormat,
    fileSizeBytes: workbook.fileSizeBytes,
    sheetNames: workbook.sheetNames,
    activeSheet,
    rowCount,
    columnCount,
    duplicateRowCount,
    totalCells,
    missingCells: totalMissingCells,
    completenessPct,
    columns,
    qualitySummary: {
      criticalIssues,
      warnings,
      healthyColumns,
      highlights,
    },
    correlationMatrix,
    chartRows,
    previewRows: rows.slice(0, 250),
    sampleRowsForAI,
  };
}
