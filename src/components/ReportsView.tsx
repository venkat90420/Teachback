import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LearningSession, NavSection, SessionDetailPayload } from '../types/teachback';

interface ReportsViewProps {
  sessions: LearningSession[];
  initialSessionId?: number | null;
  onNavigate: (section: NavSection) => void;
}

export function ReportsView({
  sessions,
  initialSessionId,
  onNavigate,
}: ReportsViewProps) {
  const { apiFetch } = useAuth();
  const [selectedId, setSelectedId] = useState<number | null>(
    initialSessionId ?? sessions[0]?.id ?? null
  );
  const [detail, setDetail] = useState<SessionDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialSessionId) setSelectedId(initialSessionId);
  }, [initialSessionId]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    apiFetch<SessionDetailPayload>(`/api/sessions/${selectedId}`)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => console.error('Report load error:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, apiFetch]);

  if (sessions.length === 0) {
    return (
      <div className="p-12 rounded-xl border border-dashed border-slate-300 dark:border-[#252642] bg-white dark:bg-[#151629] text-center space-y-3">
        <BarChart3 className="w-8 h-8 text-indigo-500 mx-auto" />
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          No Diagnostic Reports Yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Complete a teaching turn to generate initial vs. final understanding metrics and personalized study plans.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new_session')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
        >
          <span>Start Teaching Session</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const turnSeries =
    detail?.messages
      .filter((m) => m.role === 'ai_student' && m.diagnostics?.accuracy !== undefined)
      .map((m) => ({
        turn: `Turn ${m.turnNumber}`,
        Accuracy: m.diagnostics?.accuracy ?? 0,
        Clarity: m.diagnostics?.clarity ?? 0,
        Depth: m.diagnostics?.depth ?? 0,
      })) ?? [];

  const handleExportMarkdown = () => {
    if (!detail) return;
    const { session, concepts } = detail;
    const lines = [
      `# TeachBack AI Mastery Report: ${session.title}`,
      ``,
      `- **Topic**: ${session.topic}`,
      `- **Initial Understanding**: ${session.initialScore ?? 0}%`,
      `- **Final / Current Understanding**: ${session.currentScore}%`,
      `- **Difficulty Reached**: ${session.difficultyLevel}`,
      `- **Turns Completed**: ${session.turnCount}/${session.maxTurns}`,
      ``,
      `## Concept Breakdown`,
      ...concepts.map(
        (c) =>
          `- **${c.name}** (${c.status}, ${c.masteryScore}%)${
            c.detectedGaps.length ? ` — Gaps: ${c.detectedGaps.join('; ')}` : ''
          }`
      ),
      ``,
      `## Strengths`,
      ...(session.strengths.length ? session.strengths.map((s) => `- ${s}`) : ['- None recorded yet']),
      ``,
      `## Weaknesses`,
      ...(session.weaknesses.length ? session.weaknesses.map((w) => `- ${w}`) : ['- None recorded yet']),
      ``,
      `## Personalized Recommendations`,
      ...(session.recommendations.length
        ? session.recommendations.map((r) => `- ${r}`)
        : ['- Continue teaching turns to generate targeted recommendations.']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teachback-report-${session.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const session = detail?.session;
  const concepts = detail?.concepts ?? [];
  const delta =
    session && session.initialScore !== null
      ? session.currentScore - session.initialScore
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Performance &amp; Mastery Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Turn-by-turn diagnostic progression, concept verification, and study recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            aria-label="Select session report"
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] text-sm text-slate-900 dark:text-white"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.currentScore}%)
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!detail}
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] hover:bg-slate-50 dark:hover:bg-[#1D1E36] text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Export Report (.md)</span>
          </button>
        </div>
      </div>

      {loading || !session ? (
        <div className="p-12 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] text-center text-sm text-slate-500">
          Loading diagnostic report…
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <div className="text-xs text-slate-500 dark:text-slate-400">Initial Score</div>
              <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {session.initialScore ?? 0}%
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <div className="text-xs text-slate-500 dark:text-slate-400">Final / Current Score</div>
              <div className="font-display text-3xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                {session.currentScore}%
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <div className="text-xs text-slate-500 dark:text-slate-400">Understanding Gain</div>
              <div className="font-display text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {delta >= 0 ? `+${delta}` : delta}%
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <div className="text-xs text-slate-500 dark:text-slate-400">Peak Difficulty</div>
              <div className="font-display text-2xl font-bold capitalize text-slate-900 dark:text-white mt-1.5">
                {session.difficultyLevel}
              </div>
            </div>
          </div>

          {/* Turn Progression Chart */}
          <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              Turn-by-Turn Explanation Quality
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Assessed Accuracy, Clarity, and Conceptual Depth across teaching turns
            </p>
            {turnSeries.length > 0 ? (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={turnSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="turn" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="Accuracy" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Clarity" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Depth" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[180px] flex items-center justify-center border border-dashed border-slate-200 dark:border-[#252642] rounded-lg text-sm text-slate-500">
                Submit at least one teaching explanation in this session to chart turn-by-turn metrics.
              </div>
            )}
          </div>

          {/* Concept Table */}
          <div className="rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] overflow-x-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#252642]">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Concept-by-Concept Diagnostic Matrix
              </h2>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#252642] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Concept</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Mastery</th>
                  <th className="py-3 px-6">Gaps / Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#252642] text-sm">
                {concepts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-white">
                      {c.name}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold">
                      {c.status === 'mastered' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mastered</span>
                        </span>
                      ) : c.status === 'partial' ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Partial</span>
                        </span>
                      ) : c.status === 'weak' ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Weak</span>
                        </span>
                      ) : (
                        <span className="text-slate-500">Unassessed</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {c.masteryScore}%
                    </td>
                    <td className="py-3.5 px-6 text-xs text-slate-600 dark:text-slate-300">
                      {c.detectedGaps.length > 0
                        ? c.detectedGaps.join('; ')
                        : c.evidence || 'Pending assessment'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Strengths, Weaknesses, Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Strengths
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {session.strengths.length > 0 ? (
                  session.strengths.map((s, i) => <li key={i}>• {s}</li>)
                ) : (
                  <li className="text-slate-400">No strengths logged yet.</li>
                )}
              </ul>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Remaining Weaknesses
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {session.weaknesses.length > 0 ? (
                  session.weaknesses.map((w, i) => <li key={i}>• {w}</li>)
                ) : (
                  <li className="text-slate-400">No remaining weaknesses flagged.</li>
                )}
              </ul>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Study Recommendations
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {session.recommendations.length > 0 ? (
                  session.recommendations.map((r, i) => <li key={i}>• {r}</li>)
                ) : (
                  <li className="text-slate-400">Continue teaching turns to unlock recommendations.</li>
                )}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
