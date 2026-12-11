export type InferredDataType =
  | 'Numeric (Continuous)'
  | 'Numeric (Integer)'
  | 'Categorical'
  | 'Boolean'
  | 'DateTime'
  | 'Identifier / Text';

export type QualitySeverity = 'nominal' | 'warning' | 'critical';

export interface QualityFlag {
  severity: QualitySeverity;
  label: string;
  detail: string;
}

export interface NumericHistogramBin {
  label: string;
  count: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqrOutliers: number;
  skewness: number;
  histogram: NumericHistogramBin[];
}

export interface CategoricalValueCount {
  value: string;
  count: number;
  pct: number;
}

export interface CategoricalStats {
  topValues: CategoricalValueCount[];
  entropy: number;
}

export interface DateStats {
  minDate: string;
  maxDate: string;
  spanDays: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: InferredDataType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquenessPct: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  categoricalStats?: CategoricalStats;
  dateStats?: DateStats;
  flags: QualityFlag[];
}

export interface DatasetQualityHighlight {
  severity: QualitySeverity;
  title: string;
  description: string;
}

export interface DatasetProfile {
  fileName: string;
  fileFormat: 'CSV' | 'Excel' | 'Sample';
  fileSizeBytes: number;
  sheetNames: string[];
  activeSheet: string;
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  totalCells: number;
  missingCells: number;
  completenessPct: number;
  columns: ColumnProfile[];
  qualitySummary: {
    criticalIssues: number;
    warnings: number;
    healthyColumns: number;
    highlights: DatasetQualityHighlight[];
  };
  correlationMatrix?: {
    columns: string[];
    matrix: number[][];
  };
  chartRows: Record<string, string>[];
  previewRows: Record<string, string>[];
  sampleRowsForAI: Record<string, string>[];
}

export interface AnalyticalObjective {
  id: string;
  title: string;
  problemType: string;
  businessQuestion: string;
  feasibility: string;
  primaryMetric: string;
  bestAlgorithm: string;
  algorithmJustification: string;
}

export interface TargetVariableRecommendation {
  columnName: string;
  problemType: string;
  rationale: string;
  evaluationMetrics: string[];
  classOrRangeNote: string;
}

export interface InputFeatureRecommendation {
  columnName: string;
  expectedSignal: 'High' | 'Medium' | 'Low';
  role: string;
  transformationNote: string;
}

export interface ExcludedColumnRecommendation {
  columnName: string;
  reason: string;
}

export interface MLAlgorithmRecommendation {
  rank: number;
  algorithmName: string;
  family: string;
  suitabilityTier: 'Primary Choice' | 'Strong Alternative' | 'Baseline';
  targetObjective: string;
  suitabilityExplanation: string;
  advantages: string[];
  limitations: string[];
  keyHyperparameters: string[];
}

export interface StatisticalTechniqueRecommendation {
  techniqueName: string;
  category: string;
  applicableColumns: string[];
  purpose: string;
  expectedInsight: string;
}

export interface PreprocessingStepRecommendation {
  stepNumber: number;
  stage: string;
  action: string;
  targetColumns: string[];
  rationale: string;
}

export interface BusinessApplicationRecommendation {
  applicationTitle: string;
  departmentOrUser: string;
  decisionImpact: string;
  expectedOutcomes: string[];
  limitations: string[];
  implementationPath: string;
}

export interface ChartRecommendation {
  title: string;
  chartType: 'scatter' | 'grouped_bar' | 'time_series' | 'category_breakdown';
  xColumn: string;
  yColumn?: string;
  groupColumn?: string;
  rationale: string;
}

export interface GeminiAnalysisResult {
  datasetOverview: {
    inferredDomain: string;
    summary: string;
    analyticalReadiness: string;
    keyObservations: string[];
  };
  recommendedCharts: ChartRecommendation[];
  analyticalObjectives: AnalyticalObjective[];
  variableRecommendations: {
    targetCandidates: TargetVariableRecommendation[];
    inputFeatures: InputFeatureRecommendation[];
    columnsToExclude: ExcludedColumnRecommendation[];
  };
  mlAlgorithms: MLAlgorithmRecommendation[];
  statisticalTechniques: StatisticalTechniqueRecommendation[];
  preprocessingSteps: PreprocessingStepRecommendation[];
  businessApplications: BusinessApplicationRecommendation[];
}

export interface AdvisorFollowUpMessage {
  id: string;
  role: 'user' | 'advisor';
  content: string;
  timestamp: string;
}
