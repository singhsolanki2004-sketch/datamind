import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, ArrowRight, AlertCircle, Target } from 'lucide-react';
import { SAMPLE_DATASETS, type SampleDatasetSpec } from '../data/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File, focusGoal?: string) => void;
  onSampleSelected: (sample: SampleDatasetSpec, focusGoal?: string) => void;
  isParsing: boolean;
  parseError: string | null;
  hasActiveDataset: boolean;
  onCancelUpload?: () => void;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onSampleSelected,
  isParsing,
  parseError,
  hasActiveDataset,
  onCancelUpload,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [focusGoal, setFocusGoal] = useState('');

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0], focusGoal.trim() || undefined);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="mx-auto max-w-4xl py-8 px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium text-blue-600 mb-2">
            Dataset Ingestion &amp; Profiling
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Upload a dataset to inspect quality and generate analytical recommendations
          </h1>
        </div>
        {hasActiveDataset && onCancelUpload && (
          <button
            type="button"
            onClick={onCancelUpload}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Back to Workspace
          </button>
        )}
      </div>

      {/* Optional Analytical Focus */}
      <div className="mb-6 bg-white border border-slate-200 rounded-xl p-5">
        <label
          htmlFor="analytical-focus"
          className="flex items-center gap-2 text-sm font-medium text-slate-900 mb-1.5"
        >
          <Target className="w-4 h-4 text-slate-500" />
          <span>Analytical Objective (Optional)</span>
        </label>
        <p className="text-xs text-slate-500 mb-3">
          Describe a business question or target metric if you have one in mind, or leave blank for automatic discovery.
        </p>
        <input
          id="analytical-focus"
          type="text"
          value={focusGoal}
          onChange={(e) => setFocusGoal(e.target.value)}
          placeholder="Example: Predict customer churn probability or segment high-value cohorts"
          className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
        />
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isParsing && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isParsing) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`relative rounded-xl border border-dashed p-10 text-center cursor-pointer transition-colors ${
          isDragging
            ? 'border-blue-600 bg-blue-50/50'
            : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/40'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.tsv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center mb-4">
          <Upload className="w-5 h-5 text-slate-700" />
        </div>
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          {isParsing ? 'Parsing dataset structure...' : 'Drop your CSV or Excel file here'}
        </h2>
        <p className="text-sm text-slate-600 mb-5 max-w-md mx-auto">
          Supports <span className="font-mono text-xs text-slate-800">.csv</span>,{' '}
          <span className="font-mono text-xs text-slate-800">.tsv</span>,{' '}
          <span className="font-mono text-xs text-slate-800">.xlsx</span>, and{' '}
          <span className="font-mono text-xs text-slate-800">.xls</span> workbooks. Parsing and statistical profiling run locally in your browser.
        </p>
        <span className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0">
          Select File from Computer
        </span>
      </div>

      {parseError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">Could not parse dataset</p>
            <p className="text-red-700 mt-0.5">{parseError}</p>
          </div>
        </div>
      )}

      {/* Sample Datasets */}
      <div className="mt-10 pt-8 border-t border-slate-200">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Or evaluate with a benchmark dataset
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Load a sample dataset through the full profiler and Gemini advisory pipeline.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {SAMPLE_DATASETS.map((sample) => (
            <div
              key={sample.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{sample.domain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{sample.fileName}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900">{sample.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{sample.description}</p>
              </div>
              <button
                type="button"
                disabled={isParsing}
                onClick={() => onSampleSelected(sample, focusGoal.trim() || undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center disabled:opacity-50"
              >
                <span>Analyze Sample</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
