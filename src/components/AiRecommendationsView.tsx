import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import type { GeminiAnalysisResult } from '../types/analytics';

export type RecommendationSection =
  | 'objectives'
  | 'algorithms'
  | 'statistics'
  | 'business';

interface AiRecommendationsViewProps {
  section: RecommendationSection;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  activeFocus: string;
  onRetryAnalysis: (focusOverride?: string) => void;
  onNavigateSection: (section: RecommendationSection) => void;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Generating recommendations">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="h-3.5 w-40 bg-slate-200 rounded animate-pulse" />
        <div className="h-6 w-2/3 bg-slate-200 rounded animate-pulse" />
        <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
        <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="h-3 w-28 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 w-3/4 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 w-full bg-slate-100 rounded animate-pulse" />
            <div className="h-3.5 w-4/5 bg-slate-100 rounded animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

export const AiRecommendationsView: React.FC<AiRecommendationsViewProps> = ({
  section,
  analysis,
  isAnalyzing,
  analysisError,
  activeFocus,
  onRetryAnalysis,
  onNavigateSection,
}) => {
  const [customGoalInput, setCustomGoalInput] = useState(activeFocus);
  const [tierFilter, setTierFilter] = useState<string>('all');

  const sortedAlgorithms = useMemo(() => {
    if (!analysis) return [];
    const list = [...analysis.mlAlgorithms].sort((a, b) => a.rank - b.rank);
    if (tierFilter === 'all') return list;
    return list.filter((a) => a.suitabilityTier === tierFilter);
  }, [analysis, tierFilter]);

  if (isAnalyzing) {
    return <LoadingSkeleton />;
  }

  if (analysisError) {
    return (
      <div
        role="alert"
        className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Unable to complete Gemini analysis
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              {analysisError}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onRetryAnalysis()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Analysis</span>
        </button>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <h2 className="text-base font-semibold text-slate-900">
          Ready to generate analytical recommendations
        </h2>
        <p className="text-xs text-slate-600 mt-1 mb-5">
          Run Gemini analysis on the profiled schema to discover objectives, target variables, and ranked models.
        </p>
        <button
          type="button"
          onClick={() => onRetryAnalysis()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <span>Generate Recommendations</span>
        </button>
      </div>
    );
  }

  if (section === 'objectives') {
    return (
      <div className="space-y-8">
        {/* Executive Domain Summary */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <p className="text-xs font-medium text-blue-600">
                {analysis.datasetOverview.inferredDomain}
              </p>
              <h2 className="text-lg font-semibold text-slate-900">
                Dataset Analytical Assessment
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {analysis.datasetOverview.summary}
              </p>
              <p className="text-xs text-slate-600 pt-1">
                <span className="font-medium text-slate-800">Readiness: </span>
                {analysis.datasetOverview.analyticalReadiness}
              </p>
            </div>

            {/* Focus refinement control */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRetryAnalysis(customGoalInput.trim());
              }}
              className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 space-y-2.5"
            >
              <label
                htmlFor="refine-focus"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-800"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span>Refine Analytical Focus</span>
              </label>
              <input
                id="refine-focus"
                type="text"
                value={customGoalInput}
                onChange={(e) => setCustomGoalInput(e.target.value)}
                placeholder="e.g., Focus on binary classification..."
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="submit"
                className="w-full px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Re-Evaluate with Focus
              </button>
            </form>
          </div>

          {analysis.datasetOverview.keyObservations.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-800 mb-2">Key Structural Observations</p>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {analysis.datasetOverview.keyObservations.map((obs, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {obs}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Analytical Objectives */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recommended Analytical Objectives
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Candidate modeling and discovery paths supported by your schema.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('algorithms')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>View Ranked Algorithms</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.analyticalObjectives.map((obj, idx) => (
              <div
                key={obj.id || idx}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span className="font-mono tabular-nums font-medium text-slate-700">
                      0{idx + 1}.
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{obj.problemType}</span>
                    <span aria-hidden="true">·</span>
                    <span>Metric: {obj.primaryMetric}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{obj.title}</h3>
                  <p className="text-xs text-slate-700 mt-2 leading-relaxed">
                    {obj.businessQuestion}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    <span className="font-medium text-slate-700">Feasibility: </span>
                    {obj.feasibility}
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
                    <p className="text-xs text-slate-900">
                      <span className="font-medium text-slate-500">Best-Suited Algorithm: </span>
                      <span className="font-semibold text-blue-700">{obj.bestAlgorithm}</span>
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {obj.algorithmJustification}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomGoalInput(obj.title);
                      onRetryAnalysis(obj.title);
                    }}
                    className="text-xs font-medium text-slate-700 hover:text-blue-600 transition-colors whitespace-nowrap"
                  >
                    Tailor Plan to This Objective
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Target & Input Variable Recommendations */}
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Target &amp; Input Variable Design
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Recommended dependent targets, predictor signals, and columns to exclude from training matrices.
            </p>
          </div>

          {/* Target Candidates */}
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            <div className="px-5 py-3 bg-slate-50/70 text-xs font-medium text-slate-600">
              Target Variable Candidates
            </div>
            {analysis.variableRecommendations.targetCandidates.map((target, idx) => (
              <div key={idx} className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-sm text-slate-900">
                      {target.columnName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{target.problemType}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{target.rationale}</p>
                  <p className="text-xs text-slate-500">{target.classOrRangeNote}</p>
                </div>
                <div className="md:text-right shrink-0">
                  <p className="text-[11px] text-slate-500">Evaluation Metrics</p>
                  <p className="text-xs font-mono text-slate-900 mt-0.5">
                    {target.evaluationMetrics.join(' · ')}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Input Features Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
              Recommended Input Features
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-5 font-medium">Column</th>
                    <th className="py-2.5 px-4 font-medium">Expected Signal</th>
                    <th className="py-2.5 px-4 font-medium">Feature Role</th>
                    <th className="py-2.5 px-5 font-medium">Encoding / Transformation Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {analysis.variableRecommendations.inputFeatures.map((feat, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {feat.columnName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            feat.expectedSignal === 'High'
                              ? 'text-emerald-700'
                              : feat.expectedSignal === 'Medium'
                              ? 'text-blue-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {feat.expectedSignal}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{feat.role}</td>
                      <td className="py-3 px-5 text-slate-600 leading-relaxed">
                        {feat.transformationNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Excluded Columns */}
          {analysis.variableRecommendations.columnsToExclude.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              <div className="px-5 py-3 bg-slate-50/70 text-xs font-medium text-slate-600">
                Columns to Exclude or Handle Separately
              </div>
              {analysis.variableRecommendations.columnsToExclude.map((ex, idx) => (
                <div key={idx} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs">
                  <span className="font-mono font-medium text-red-700 sm:w-48 shrink-0">
                    {ex.columnName}
                  </span>
                  <span className="text-slate-600">{ex.reason}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (section === 'algorithms') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ranked Machine Learning Algorithms
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ordered by empirical suitability for your dataset’s dimensions, feature mix, and missingness profile.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(['all', 'Primary Choice', 'Strong Alternative', 'Baseline'] as const).map(
              (tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    tierFilter === tier
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tier === 'all' ? 'All Tiers' : tier}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-4">
          {sortedAlgorithms.map((alg) => (
            <article
              key={`${alg.rank}-${alg.algorithmName}`}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      Rank {String(alg.rank).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        alg.suitabilityTier === 'Primary Choice'
                          ? 'font-medium text-blue-700'
                          : alg.suitabilityTier === 'Strong Alternative'
                          ? 'font-medium text-slate-800'
                          : 'text-slate-600'
                      }
                    >
                      {alg.suitabilityTier}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{alg.family}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {alg.algorithmName}
                  </h3>
                </div>
                <div className="text-xs text-slate-600 sm:text-right shrink-0">
                  <span className="text-slate-400">Objective: </span>
                  <span className="font-medium text-slate-800">{alg.targetObjective}</span>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {alg.suitabilityExplanation}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                <div>
                  <h4 className="text-xs font-semibold text-emerald-800 mb-2">
                    Advantages for This Dataset
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                    {alg.advantages.map((adv, i) => (
                      <li key={i} className="leading-relaxed">
                        {adv}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-amber-800 mb-2">
                    Limitations &amp; Caveats
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                    {alg.limitations.map((lim, i) => (
                      <li key={i} className="leading-relaxed">
                        {lim}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-slate-700">Hyperparameter Focus:</span>
                <span className="font-mono text-slate-600">
                  {alg.keyHyperparameters.join(' · ')}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'statistics') {
    return (
      <div className="space-y-8">
        {/* Statistical Techniques */}
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Statistical Techniques
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hypothesis tests, correlation diagnostics, and variance checks mapped to your column types.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {analysis.statisticalTechniques.map((st, idx) => (
              <div key={idx} className="p-5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-slate-500">{st.category}</span>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {st.techniqueName}
                    </h3>
                  </div>
                  <div className="text-xs font-mono text-slate-700 sm:text-right">
                    {st.applicableColumns.join(', ')}
                  </div>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{st.purpose}</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  <span className="font-medium text-slate-700">Expected Insight: </span>
                  {st.expectedInsight}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Preprocessing Pipeline */}
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Data Preprocessing Pipeline
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ordered preparation workflow derived from detected missingness, outliers, and cardinality.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {analysis.preprocessingSteps
              .slice()
              .sort((a, b) => a.stepNumber - b.stepNumber)
              .map((step) => (
                <div key={step.stepNumber} className="p-5 flex flex-col sm:flex-row gap-4">
                  <div className="sm:w-44 shrink-0">
                    <p className="text-xs font-mono tabular-nums text-blue-600 font-medium">
                      Step {String(step.stepNumber).padStart(2, '0')}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      {step.stage}
                    </p>
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{step.action}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{step.rationale}</p>
                    <p className="text-xs text-slate-500 pt-1">
                      <span className="font-medium text-slate-700">Target Columns: </span>
                      <span className="font-mono">{step.targetColumns.join(', ')}</span>
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>
    );
  }

  // Business Applications
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Business Applications, Expected Outcomes &amp; Limitations
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Operational workflows, measurable outcomes, and analytical caveats enabled by this dataset.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {analysis.businessApplications.map((item, idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-mono tabular-nums font-medium text-slate-700">
                    0{idx + 1}.
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.departmentOrUser}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{item.applicationTitle}</h3>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{item.decisionImpact}</p>

              {item.expectedOutcomes && item.expectedOutcomes.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-emerald-800 mb-1.5">
                    Expected Outcomes
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                    {item.expectedOutcomes.map((outcome, i) => (
                      <li key={i} className="leading-relaxed">
                        {outcome}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {item.limitations && item.limitations.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-amber-800 mb-1.5">
                    Limitations &amp; Analytical Risks
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                    {item.limitations.map((lim, i) => (
                      <li key={i} className="leading-relaxed">
                        {lim}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              <span className="font-medium text-slate-800">Implementation Path: </span>
              {item.implementationPath}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
