import { useCallback, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Cpu,
  Download,
  FileSpreadsheet,
  LineChart,
  Menu,
  MessageSquare,
  Sliders,
  Table2,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { AdvisorChatPanel } from './components/AdvisorChatPanel';
import {
  AiRecommendationsView,
  type RecommendationSection,
} from './components/AiRecommendationsView';
import { AnalyticsChartsView } from './components/AnalyticsChartsView';
import { DataPreviewGrid } from './components/DataPreviewGrid';
import { DataQualityView } from './components/DataQualityView';
import { UploadWorkspace } from './components/UploadWorkspace';
import type { SampleDatasetSpec } from './data/sampleDatasets';
import type { DatasetProfile, GeminiAnalysisResult } from './types/analytics';
import {
  parseCsvText,
  parseDatasetFile,
  profileWorkbookSheet,
  type ParsedWorkbook,
} from './utils/datasetProfiler';
import { buildMarkdownBrief, downloadTextFile } from './utils/exportBrief';

type WorkspaceTab =
  | 'charts'
  | 'quality'
  | 'preview'
  | RecommendationSection
  | 'advisor';

const NAV_ITEMS: {
  id: WorkspaceTab;
  label: string;
  group: 'Dataset Inspection' | 'AI Advisory';
  icon: typeof BarChart3;
}[] = [
  {
    id: 'charts',
    label: 'Analytics & Charts',
    group: 'Dataset Inspection',
    icon: LineChart,
  },
  {
    id: 'quality',
    label: 'Data Quality & Schema',
    group: 'Dataset Inspection',
    icon: BarChart3,
  },
  {
    id: 'preview',
    label: 'Records Preview',
    group: 'Dataset Inspection',
    icon: Table2,
  },
  {
    id: 'objectives',
    label: 'Objectives & Variables',
    group: 'AI Advisory',
    icon: Target,
  },
  {
    id: 'algorithms',
    label: 'ML Algorithms',
    group: 'AI Advisory',
    icon: Cpu,
  },
  {
    id: 'statistics',
    label: 'Statistics & Prep',
    group: 'AI Advisory',
    icon: Sliders,
  },
  {
    id: 'business',
    label: 'Business Impact',
    group: 'AI Advisory',
    icon: Briefcase,
  },
  {
    id: 'advisor',
    label: 'Ask Advisor',
    group: 'AI Advisory',
    icon: MessageSquare,
  },
];

function buildProfileSummaryForApi(profile: DatasetProfile) {
  return {
    fileName: profile.fileName,
    fileFormat: profile.fileFormat,
    activeSheet: profile.activeSheet,
    rowCount: profile.rowCount,
    columnCount: profile.columnCount,
    duplicateRowCount: profile.duplicateRowCount,
    completenessPct: Number(profile.completenessPct.toFixed(1)),
    columns: profile.columns.map((col) => ({
      name: col.name,
      inferredType: col.inferredType,
      nonNullCount: col.nonNullCount,
      missingCount: col.missingCount,
      missingPct: Number(col.missingPct.toFixed(1)),
      uniqueCount: col.uniqueCount,
      uniquenessPct: Number(col.uniquenessPct.toFixed(1)),
      sampleValues: col.sampleValues,
      flags: col.flags.map((f) => `${f.severity}: ${f.label}`),
      numericStats: col.numericStats
        ? {
            min: col.numericStats.min,
            max: col.numericStats.max,
            mean: Number(col.numericStats.mean.toFixed(3)),
            median: Number(col.numericStats.median.toFixed(3)),
            stdDev: Number(col.numericStats.stdDev.toFixed(3)),
            iqrOutliers: col.numericStats.iqrOutliers,
            skewness: Number(col.numericStats.skewness.toFixed(2)),
          }
        : undefined,
      categoricalStats: col.categoricalStats
        ? {
            topValues: col.categoricalStats.topValues.slice(0, 5),
            entropy: Number(col.categoricalStats.entropy.toFixed(2)),
          }
        : undefined,
      dateStats: col.dateStats,
    })),
    sampleRowsForAI: profile.sampleRowsForAI,
  };
}

export default function App() {
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('charts');
  const [showUploadScreen, setShowUploadScreen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [activeFocus, setActiveFocus] = useState('');

  const runGeminiAnalysis = useCallback(
    async (targetProfile: DatasetProfile, focusGoal?: string) => {
      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysis(null);
      if (focusGoal !== undefined) {
        setActiveFocus(focusGoal);
      }

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profileSummary: buildProfileSummaryForApi(targetProfile),
            focusObjective: focusGoal || undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gemini analysis request failed.');
        }

        setAnalysis(data as GeminiAnalysisResult);
      } catch (err) {
        setAnalysisError(
          err instanceof Error ? err.message : 'Unable to reach analysis service.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  const activateWorkbook = useCallback(
    (parsed: ParsedWorkbook, focusGoal?: string) => {
      const profiled = profileWorkbookSheet(parsed);
      setWorkbook(parsed);
      setProfile(profiled);
      setShowUploadScreen(false);
      setActiveTab('charts');
      setActiveFocus(focusGoal ?? '');
      void runGeminiAnalysis(profiled, focusGoal);
    },
    [runGeminiAnalysis]
  );

  const handleFileSelected = async (file: File, focusGoal?: string) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseDatasetFile(file);
      activateWorkbook(parsed, focusGoal);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to read the selected file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSampleSelected = (sample: SampleDatasetSpec, focusGoal?: string) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = parseCsvText(
        sample.csv,
        sample.fileName,
        new Blob([sample.csv]).size,
        'Sample'
      );
      activateWorkbook(parsed, focusGoal);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to load sample dataset.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!workbook) return;
    const profiled = profileWorkbookSheet(workbook, sheetName);
    setProfile(profiled);
    void runGeminiAnalysis(profiled, activeFocus || undefined);
  };

  const handleExportBrief = () => {
    if (!profile) return;
    const md = buildMarkdownBrief(profile, analysis);
    const baseName = profile.fileName.replace(/\.[^.]+$/, '');
    downloadTextFile(md, `${baseName}_datamind_brief.md`, 'text/markdown;charset=utf-8');
  };

  const currentTabLabel =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Overview';

  if (showUploadScreen || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="h-14 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0">
            DataMind AI
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap">
            Intelligent Data Analytics Advisor
          </span>
        </header>

        <main className="flex-1">
          <UploadWorkspace
            onFileSelected={handleFileSelected}
            onSampleSelected={handleSampleSelected}
            isParsing={isParsing}
            parseError={parseError}
            hasActiveDataset={Boolean(profile)}
            onCancelUpload={() => setShowUploadScreen(false)}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
            DataMind AI
          </span>
        </div>

        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{profile.fileFormat}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {profile.rowCount.toLocaleString()} × {profile.columnCount}
            </span>
          </div>
          <p
            className="text-xs font-semibold text-slate-900 font-mono truncate"
            title={profile.fileName}
          >
            {profile.fileName}
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-6 overflow-y-auto" aria-label="Workspace navigation">
          {(['Dataset Inspection', 'AI Advisory'] as const).map((group) => (
            <div key={group}>
              <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
                {group}
              </p>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {group === 'AI Advisory' && isAnalyzing && item.id === 'objectives' && (
                        <span className="text-[10px] opacity-75">Running</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col h-full">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900 font-display">
                DataMind AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
              {(['Dataset Inspection', 'AI Advisory'] as const).map((group) => (
                <div key={group}>
                  <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden sm:inline font-mono text-slate-700 truncate max-w-[200px]">
                {profile.fileName}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 whitespace-nowrap truncate">
                {currentTabLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportBrief}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Brief</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setParseError(null);
                setShowUploadScreen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Dataset</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'charts' && (
            <AnalyticsChartsView
              key={`${profile.fileName}-${profile.activeSheet}`}
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              onRetryAnalysis={() =>
                void runGeminiAnalysis(profile, activeFocus || undefined)
              }
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'quality' && <DataQualityView profile={profile} />}

          {activeTab === 'preview' && (
            <DataPreviewGrid
              profile={profile}
              onSheetChange={handleSheetChange}
            />
          )}

          {(activeTab === 'objectives' ||
            activeTab === 'algorithms' ||
            activeTab === 'statistics' ||
            activeTab === 'business') && (
            <AiRecommendationsView
              section={activeTab}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              activeFocus={activeFocus}
              onRetryAnalysis={(focusOverride) =>
                void runGeminiAnalysis(
                  profile,
                  focusOverride !== undefined ? focusOverride : activeFocus || undefined
                )
              }
              onNavigateSection={(sec) => setActiveTab(sec)}
            />
          )}

          {activeTab === 'advisor' && (
            <AdvisorChatPanel profile={profile} analysis={analysis} />
          )}
        </main>
      </div>
    </div>
  );
}
