import React, { useState } from 'react';
import { Send, AlertCircle } from 'lucide-react';
import type {
  AdvisorFollowUpMessage,
  DatasetProfile,
  GeminiAnalysisResult,
} from '../types/analytics';

interface AdvisorChatPanelProps {
  profile: DatasetProfile;
  analysis: GeminiAnalysisResult | null;
}

const STARTER_QUESTIONS = [
  'Write a Python scikit-learn preprocessing and training pipeline for the top target variable.',
  'Which columns carry the highest risk of data leakage or overfitting?',
  'How should missing values and outliers in this dataset be handled before modeling?',
  'What exploratory charts should I plot first to validate signal in these features?',
];

export const AdvisorChatPanel: React.FC<AdvisorChatPanelProps> = ({
  profile,
  analysis,
}) => {
  const [messages, setMessages] = useState<AdvisorFollowUpMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const userMsg: AdvisorFollowUpMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setIsSending(true);

    try {
      const profileSummary = {
        fileName: profile.fileName,
        fileFormat: profile.fileFormat,
        activeSheet: profile.activeSheet,
        rowCount: profile.rowCount,
        columnCount: profile.columnCount,
        duplicateRowCount: profile.duplicateRowCount,
        completenessPct: profile.completenessPct,
        columns: profile.columns.map((c) => ({
          name: c.name,
          inferredType: c.inferredType,
          missingPct: Number(c.missingPct.toFixed(1)),
          uniqueCount: c.uniqueCount,
          flags: c.flags.map((f) => f.label),
          numericStats: c.numericStats
            ? {
                min: c.numericStats.min,
                max: c.numericStats.max,
                mean: Number(c.numericStats.mean.toFixed(2)),
                median: Number(c.numericStats.median.toFixed(2)),
                skewness: Number(c.numericStats.skewness.toFixed(2)),
                iqrOutliers: c.numericStats.iqrOutliers,
              }
            : undefined,
        })),
        sampleRowsForAI: profile.sampleRowsForAI,
      };

      const res = await fetch('/api/follow-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileSummary,
          analysisOverview: analysis?.datasetOverview ?? null,
          history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          question: trimmed,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get response from DataMind AI.');
      }

      const advisorMsg: AdvisorFollowUpMessage = {
        id: `${Date.now()}-a`,
        role: 'advisor',
        content: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, advisorMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[540px]">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Interactive Dataset Advisor
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ask targeted modeling, feature engineering, or code implementation questions grounded in{' '}
            <span className="font-mono text-slate-700">{profile.fileName}</span>.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap self-start sm:self-auto"
          >
            Clear Conversation
          </button>
        )}
      </div>

      <div className="flex-1 p-5 space-y-5 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="max-w-2xl space-y-4">
            <p className="text-xs text-slate-600">
              Suggested questions based on your dataset schema:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STARTER_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => askQuestion(q)}
                  className="text-left p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-xs text-slate-800 leading-relaxed transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-4 rounded-xl border ${
                  msg.role === 'user'
                    ? 'bg-slate-50 border-slate-200 ml-auto max-w-2xl'
                    : 'bg-white border-slate-200 max-w-3xl'
                }`}
              >
                <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1.5">
                  <span className="font-medium text-slate-800">
                    {msg.role === 'user' ? 'You' : 'DataMind Advisor'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                </div>
                <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
                  {msg.content}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="p-4 rounded-xl border border-slate-200 max-w-3xl space-y-2">
                <div className="h-3 w-28 bg-slate-200 rounded animate-pulse" />
                <div className="h-3.5 w-full bg-slate-100 rounded animate-pulse" />
                <div className="h-3.5 w-3/4 bg-slate-100 rounded animate-pulse" />
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(input);
        }}
        className="p-4 border-t border-slate-200 flex items-center gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isSending}
          placeholder="Ask about feature transformations, target imbalance, or scikit-learn code..."
          aria-label="Ask DataMind Advisor"
          className="flex-1 px-3.5 py-2.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask Advisor</span>
        </button>
      </form>
    </div>
  );
};
