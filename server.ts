import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return {
      status: 400,
      message:
        'The Gemini API rejected the request or key. Please verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Permission denied by Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota reached. Please wait a moment and try again, or verify your quota in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to generate analysis from Gemini.',
  };
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    datasetOverview: {
      type: Type.OBJECT,
      properties: {
        inferredDomain: { type: Type.STRING },
        summary: { type: Type.STRING },
        analyticalReadiness: { type: Type.STRING },
        keyObservations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['inferredDomain', 'summary', 'analyticalReadiness', 'keyObservations'],
    },
    recommendedCharts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          chartType: { type: Type.STRING },
          xColumn: { type: Type.STRING },
          yColumn: { type: Type.STRING },
          groupColumn: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['title', 'chartType', 'xColumn', 'rationale'],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          problemType: { type: Type.STRING },
          businessQuestion: { type: Type.STRING },
          feasibility: { type: Type.STRING },
          primaryMetric: { type: Type.STRING },
          bestAlgorithm: { type: Type.STRING },
          algorithmJustification: { type: Type.STRING },
        },
        required: [
          'id',
          'title',
          'problemType',
          'businessQuestion',
          'feasibility',
          'primaryMetric',
          'bestAlgorithm',
          'algorithmJustification',
        ],
      },
    },
    variableRecommendations: {
      type: Type.OBJECT,
      properties: {
        targetCandidates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              columnName: { type: Type.STRING },
              problemType: { type: Type.STRING },
              rationale: { type: Type.STRING },
              evaluationMetrics: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              classOrRangeNote: { type: Type.STRING },
            },
            required: [
              'columnName',
              'problemType',
              'rationale',
              'evaluationMetrics',
              'classOrRangeNote',
            ],
          },
        },
        inputFeatures: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              columnName: { type: Type.STRING },
              expectedSignal: { type: Type.STRING },
              role: { type: Type.STRING },
              transformationNote: { type: Type.STRING },
            },
            required: ['columnName', 'expectedSignal', 'role', 'transformationNote'],
          },
        },
        columnsToExclude: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              columnName: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['columnName', 'reason'],
          },
        },
      },
      required: ['targetCandidates', 'inputFeatures', 'columnsToExclude'],
    },
    mlAlgorithms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          algorithmName: { type: Type.STRING },
          family: { type: Type.STRING },
          suitabilityTier: { type: Type.STRING },
          targetObjective: { type: Type.STRING },
          suitabilityExplanation: { type: Type.STRING },
          advantages: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          keyHyperparameters: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'rank',
          'algorithmName',
          'family',
          'suitabilityTier',
          'targetObjective',
          'suitabilityExplanation',
          'advantages',
          'limitations',
          'keyHyperparameters',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          category: { type: Type.STRING },
          applicableColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          purpose: { type: Type.STRING },
          expectedInsight: { type: Type.STRING },
        },
        required: [
          'techniqueName',
          'category',
          'applicableColumns',
          'purpose',
          'expectedInsight',
        ],
      },
    },
    preprocessingSteps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          stage: { type: Type.STRING },
          action: { type: Type.STRING },
          targetColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rationale: { type: Type.STRING },
        },
        required: ['stepNumber', 'stage', 'action', 'targetColumns', 'rationale'],
      },
    },
    businessApplications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          applicationTitle: { type: Type.STRING },
          departmentOrUser: { type: Type.STRING },
          decisionImpact: { type: Type.STRING },
          expectedOutcomes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          implementationPath: { type: Type.STRING },
        },
        required: [
          'applicationTitle',
          'departmentOrUser',
          'decisionImpact',
          'expectedOutcomes',
          'limitations',
          'implementationPath',
        ],
      },
    },
  },
  required: [
    'datasetOverview',
    'recommendedCharts',
    'analyticalObjectives',
    'variableRecommendations',
    'mlAlgorithms',
    'statisticalTechniques',
    'preprocessingSteps',
    'businessApplications',
  ],
};

interface ProfilePayload {
  fileName: string;
  fileFormat: string;
  activeSheet: string;
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  completenessPct: number;
  columns: unknown[];
  sampleRowsForAI: Record<string, string>[];
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/analyze', async (req, res) => {
    try {
      const { profileSummary, focusObjective } = req.body as {
        profileSummary?: ProfilePayload;
        focusObjective?: string;
      };

      if (!profileSummary || !Array.isArray(profileSummary.columns)) {
        res.status(400).json({ error: 'A valid dataset profileSummary is required.' });
        return;
      }

      const ai = getGeminiClient();

      const systemInstruction = `You are DataMind AI, a principal data scientist and machine learning systems architect.
Analyze the provided dataset schema, computed column statistics, data-quality flags, and sample records.
Every single recommendation MUST be dynamically grounded in the exact column names, data types, row counts, missingness rates, skewness, cardinality, and domain context of THIS dataset.
Never give generic textbook boilerplate—reference actual column names and observed distributions.

Follow these rules strictly:
1. Identify 3 to 4 realistic analytical objectives (covering supervised, unsupervised, or temporal opportunities supported by the columns). For EVERY objective, explicitly identify the single best-suited algorithm (bestAlgorithm) and provide a detailed justification (algorithmJustification) grounded in this dataset's columns, sample size, and structure.
2. Recommend 3 to 4 most revealing exploratory charts (recommendedCharts) using exact column names from the dataset. chartType MUST be strictly one of: "scatter" (Numeric xColumn + Numeric yColumn, optional Categorical/Boolean groupColumn), "grouped_bar" (Categorical/Boolean xColumn + Numeric yColumn), "time_series" (DateTime xColumn + Numeric yColumn), or "category_breakdown" (Categorical/Boolean xColumn, optional Categorical/Boolean groupColumn). Choose pairs that best reveal signal for the primary target or patterns in the data.
3. Recommend specific target candidates (with exact column names, problem type, evaluation metrics) and input features (expectedSignal MUST be strictly one of: "High", "Medium", "Low"), plus columns to exclude (e.g., IDs, leakage risks, zero-variance fields).
4. Recommend 4 to 5 machine learning algorithms ranked 1..N (suitabilityTier MUST be strictly one of: "Primary Choice", "Strong Alternative", "Baseline"). Do NOT restrict recommendations to any predefined list—choose whatever algorithms best fit the data characteristics (${profileSummary.rowCount} rows, feature mix, skewness, missingness). Clearly explain suitability, concrete advantages, limitations, and key hyperparameters to tune.
5. Suggest 4 to 5 relevant statistical and analytical techniques (hypothesis tests, correlation methods, multicollinearity diagnostics, distribution tests) naming the exact applicable columns.
6. Provide an ordered 5 to 6 step preprocessing pipeline mapped directly to observed data-quality issues (missing values, encoding, scaling, splitting strategy).
7. Propose 3 to 4 concrete business applications with measurable decision impact, explicit expectedOutcomes (2-3 concrete outcomes), explicit limitations (2-3 analytical/data caveats or risks), and an implementationPath.`;

      const userPrompt = [
        focusObjective
          ? `User Analytical Goal / Focus: "${focusObjective.trim()}"\nPrioritize recommendations aligned with this objective while noting any dataset constraints.`
          : 'Perform a comprehensive analytical advisory assessment for this dataset.',
        '\nDataset Profile JSON:',
        JSON.stringify(profileSummary, null, 2),
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: ANALYSIS_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        })
      );

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Gemini returned an empty analysis response.');
      }

      const parsed = JSON.parse(text);
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/follow-up', async (req, res) => {
    try {
      const { profileSummary, analysisOverview, history, question } = req.body as {
        profileSummary?: ProfilePayload;
        analysisOverview?: unknown;
        history?: { role: string; content: string }[];
        question?: string;
      };

      if (!profileSummary || !question || !question.trim()) {
        res.status(400).json({ error: 'Dataset profile and question are required.' });
        return;
      }

      const ai = getGeminiClient();

      const systemInstruction = `You are DataMind AI, a principal data scientist advising an analyst on their uploaded dataset.
Answer concisely, rigorously, and specifically using the exact column names, row count, data types, and quality profile provided.
If the user asks for code sketches (e.g., scikit-learn / pandas / statsmodels pipeline), provide clean, ready-to-adapt snippets tailored to their exact column names.
Keep responses well-structured with plain headings or concise bullet points.`;

      const contextBlock = [
        `Dataset: ${profileSummary.fileName} (${profileSummary.rowCount} rows × ${profileSummary.columnCount} columns, ${profileSummary.completenessPct.toFixed(1)}% complete)`,
        `Columns & Stats: ${JSON.stringify(profileSummary.columns)}`,
        analysisOverview ? `Current Analysis Summary: ${JSON.stringify(analysisOverview)}` : '',
        history && history.length > 0
          ? `Previous Q&A:\n${history
              .slice(-6)
              .map((m) => `${m.role === 'user' ? 'Analyst' : 'DataMind AI'}: ${m.content}`)
              .join('\n\n')}`
          : '',
        `Analyst Question: ${question.trim()}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: contextBlock,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const answer = (response.text ?? '').trim();
      if (!answer) {
        throw new Error('Gemini returned an empty response.');
      }

      res.json({ answer });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DataMind AI server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start DataMind AI server:', err);
  process.exit(1);
});
