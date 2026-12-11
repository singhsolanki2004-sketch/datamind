import type { DatasetProfile, GeminiAnalysisResult } from '../types/analytics';

export function buildMarkdownBrief(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult | null
): string {
  const lines: string[] = [];

  lines.push(`# DataMind AI — Analytical Advisory Brief`);
  lines.push(`**Dataset:** ${profile.fileName} (${profile.fileFormat}${profile.sheetNames.length > 1 ? ` · Sheet: ${profile.activeSheet}` : ''})`);
  lines.push(`**Dimensions:** ${profile.rowCount.toLocaleString()} rows × ${profile.columnCount} columns`);
  lines.push(`**Completeness:** ${profile.completenessPct.toFixed(1)}% (${profile.missingCells.toLocaleString()} missing cells · ${profile.duplicateRowCount.toLocaleString()} duplicate rows)`);
  lines.push('');

  lines.push(`## 1. Schema & Quality Profile`);
  lines.push(`| Column | Inferred Type | Missing | Unique | Summary |`);
  lines.push(`| --- | --- | ---: | ---: | --- |`);
  for (const col of profile.columns) {
    let summary = col.sampleValues.slice(0, 2).join(', ');
    if (col.numericStats) {
      summary = `mean ${col.numericStats.mean.toFixed(2)}, min ${col.numericStats.min}, max ${col.numericStats.max}`;
    } else if (col.dateStats) {
      summary = `${col.dateStats.minDate} to ${col.dateStats.maxDate}`;
    }
    lines.push(
      `| ${col.name} | ${col.inferredType} | ${col.missingPct.toFixed(1)}% | ${col.uniqueCount} | ${summary.replace(/\|/g, '/')} |`
    );
  }
  lines.push('');

  if (!analysis) {
    lines.push('_AI advisory analysis has not been generated for this dataset yet._');
    return lines.join('\n');
  }

  lines.push(`## 2. Executive Overview (${analysis.datasetOverview.inferredDomain})`);
  lines.push(analysis.datasetOverview.summary);
  lines.push('');
  lines.push(`**Analytical Readiness:** ${analysis.datasetOverview.analyticalReadiness}`);
  lines.push('');
  for (const obs of analysis.datasetOverview.keyObservations) {
    lines.push(`- ${obs}`);
  }
  lines.push('');

  lines.push(`## 3. Analytical Objectives`);
  for (const obj of analysis.analyticalObjectives) {
    lines.push(`### ${obj.title} (${obj.problemType})`);
    lines.push(`- **Business Question:** ${obj.businessQuestion}`);
    lines.push(`- **Primary Metric:** ${obj.primaryMetric}`);
    lines.push(`- **Feasibility:** ${obj.feasibility}`);
    lines.push(`- **Best-Suited Algorithm:** ${obj.bestAlgorithm} — ${obj.algorithmJustification}`);
    lines.push('');
  }

  lines.push(`## 4. Variable & Feature Recommendations`);
  lines.push(`### Target Variable Candidates`);
  for (const t of analysis.variableRecommendations.targetCandidates) {
    lines.push(`- **${t.columnName}** (${t.problemType}) — ${t.rationale} Metrics: ${t.evaluationMetrics.join(', ')}. ${t.classOrRangeNote}`);
  }
  lines.push('');
  lines.push(`### Recommended Input Features`);
  for (const f of analysis.variableRecommendations.inputFeatures) {
    lines.push(`- **${f.columnName}** [${f.expectedSignal} Signal · ${f.role}] — ${f.transformationNote}`);
  }
  lines.push('');
  if (analysis.variableRecommendations.columnsToExclude.length > 0) {
    lines.push(`### Columns to Exclude`);
    for (const ex of analysis.variableRecommendations.columnsToExclude) {
      lines.push(`- **${ex.columnName}** — ${ex.reason}`);
    }
    lines.push('');
  }

  lines.push(`## 5. Ranked Machine Learning Algorithms`);
  for (const alg of analysis.mlAlgorithms) {
    lines.push(`### ${alg.rank}. ${alg.algorithmName} (${alg.suitabilityTier} · ${alg.family})`);
    lines.push(`**Target Objective:** ${alg.targetObjective}`);
    lines.push('');
    lines.push(alg.suitabilityExplanation);
    lines.push('');
    lines.push(`- **Advantages:** ${alg.advantages.join('; ')}`);
    lines.push(`- **Limitations:** ${alg.limitations.join('; ')}`);
    lines.push(`- **Key Hyperparameters:** ${alg.keyHyperparameters.join(', ')}`);
    lines.push('');
  }

  lines.push(`## 6. Statistical Techniques`);
  for (const st of analysis.statisticalTechniques) {
    lines.push(`- **${st.techniqueName}** (${st.category}) on \`${st.applicableColumns.join(', ')}\`: ${st.purpose} Expected insight: ${st.expectedInsight}`);
  }
  lines.push('');

  lines.push(`## 7. Preprocessing Pipeline`);
  for (const step of analysis.preprocessingSteps) {
    lines.push(`${step.stepNumber}. **${step.stage}** (\`${step.targetColumns.join(', ')}\`): ${step.action} — ${step.rationale}`);
  }
  lines.push('');

  lines.push(`## 8. Business Applications, Expected Outcomes & Limitations`);
  for (const app of analysis.businessApplications) {
    lines.push(`### ${app.applicationTitle} (${app.departmentOrUser})`);
    lines.push(`${app.decisionImpact}`);
    if (app.expectedOutcomes?.length) {
      lines.push(`- **Expected Outcomes:** ${app.expectedOutcomes.join('; ')}`);
    }
    if (app.limitations?.length) {
      lines.push(`- **Limitations:** ${app.limitations.join('; ')}`);
    }
    lines.push(`- **Implementation Path:** ${app.implementationPath}`);
    lines.push('');
  }

  return lines.join('\n');
}

export function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
