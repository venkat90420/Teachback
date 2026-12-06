import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  FileUp,
  Layers,
  Plus,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { ConceptNode, LearningSession, NavSection, PracticeAttempt } from '../types/teachback';

interface DashboardViewProps {
  sessions: LearningSession[];
  concepts: ConceptNode[];
  practiceAttempts: PracticeAttempt[];
  onNavigate: (section: NavSection) => void;
  onOpenSession: (sessionId: number) => void;
  onStartDemo: () => void;
  isStartingDemo: boolean;
}

export function DashboardView({
  sessions,
  concepts,
  practiceAttempts,
  onNavigate,
  onOpenSession,
  onStartDemo,
  isStartingDemo,
}: DashboardViewProps) {
  const [demoImgFailed, setDemoImgFailed] = useState(false);

  const assessedSessions = sessions.filter((s) => s.initialScore !== null || s.turnCount > 0);
  const avgFinalScore =
    assessedSessions.length > 0
      ? Math.round(
          assessedSessions.reduce((acc, s) => acc + s.currentScore, 0) / assessedSessions.length
        )
      : 0;
  const avgInitialScore =
    assessedSessions.length > 0
      ? Math.round(
          assessedSessions.reduce(
            (acc, s) => acc + (s.initialScore ?? s.currentScore),
            0
          ) / assessedSessions.length
        )
      : 0;
  const growthDelta = avgFinalScore - avgInitialScore;

  const masteredCount = concepts.filter((c) => c.status === 'mastered').length;
  const partialCount = concepts.filter((c) => c.status === 'partial').length;
  const weakCount = concepts.filter((c) => c.status === 'weak').length;
  const unassessedCount = concepts.filter((c) => c.status === 'unassessed').length;

  const verifiedCount = sessions.filter((s) => s.status === 'verified').length;

  const sessionComparisonData = sessions
    .slice(0, 6)
    .reverse()
    .map((s) => ({
      name: s.topic.length > 18 ? `${s.topic.slice(0, 18)}…` : s.topic,
      Initial: s.initialScore ?? 0,
      Current: s.currentScore,
    }));

  const conceptBreakdownData = [
    { status: 'Mastered', count: masteredCount },
    { status: 'Partial', count: partialCount },
    { status: 'Weak', count: weakCount },
    { status: 'Unassessed', count: unassessedCount },
  ];

  const aggregatedStrengths = Array.from(
    new Set(sessions.flatMap((s) => s.strengths || []))
  ).slice(0, 4);
  const aggregatedWeaknesses = Array.from(
    new Set(sessions.flatMap((s) => s.weaknesses || []))
  ).slice(0, 4);
  const aggregatedRecommendations = Array.from(
    new Set(sessions.flatMap((s) => s.recommendations || []))
  ).slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Hero Launch Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-7 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              TeachBack AI · Reverse Learning Workspace
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tracking-tight [text-wrap:balance]">
              Teach a concept to prove you truly understand it.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Enter any subject or upload PDF study notes. Your AI student listens, maps your conceptual mental model, probes weak links with counterexamples, and verifies practical mastery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('new_session')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Start New Topic</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('new_session')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-[#252642] bg-slate-50 dark:bg-[#0F101E] hover:bg-slate-100 dark:hover:bg-[#1C1D33] text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileUp className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span>Upload PDF Material</span>
            </button>
          </div>
        </div>

        {/* Clearly Labelled CNN Demo Mode Card */}
        <div className="lg:col-span-5 rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-white dark:bg-[#151629] overflow-hidden flex flex-col justify-between">
          <div className="relative h-36 w-full bg-slate-100 dark:bg-[#0F101E] overflow-hidden">
            {!demoImgFailed ? (
              <img
                src="/src/assets/images/cnn_demo_visual_1796482277499.jpg"
                alt="Convolutional Neural Networks demo illustration"
                referrerPolicy="no-referrer"
                onError={() => setDemoImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-950 dark:to-violet-950">
                <Layers className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
              </div>
            )}
          </div>
          <div className="p-5 flex flex-col justify-between gap-4 flex-1">
            <div>
              <div className="text-xs font-semibold text-violet-700 dark:text-violet-400">
                Demo Mode · Pre-Configured Curriculum
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                Convolutional Neural Networks (CNNs)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Test the full adaptive AI student loop on kernels, stride/padding, ReLU &amp; pooling, receptive fields, and backprop.
              </p>
            </div>
            <button
              type="button"
              disabled={isStartingDemo}
              onClick={onStartDemo}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isStartingDemo ? 'Initializing CNN Demo…' : 'Launch CNN Demo Mode'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Understanding</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {avgFinalScore}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              from {avgInitialScore}% initial
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Mastery Gain</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {growthDelta >= 0 ? `+${growthDelta}` : growthDelta}%
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Across sessions</span>
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Concepts Mastered</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {masteredCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              of {concepts.length} mapped nodes
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Verified Sessions</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {verifiedCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {sessions.length} total · {practiceAttempts.filter((a) => a.passed).length} lab passes
            </span>
          </div>
        </div>
      </section>

      {/* Progress Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Initial vs. Current Understanding
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Real assessment scores comparing your opening explanation to current verified mastery
              </p>
            </div>
          </div>

          {sessionComparisonData.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionComparisonData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Initial" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Current" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-[#252642] rounded-lg p-6">
              <BookOpen className="w-7 h-7 text-indigo-500 mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No teaching sessions assessed yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Start a custom topic or launch CNN Demo Mode to track initial vs. verified understanding.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Concept Mastery Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Breakdown across all mapped knowledge nodes
            </p>
          </div>

          <div className="h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={conceptBreakdownData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.18} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="status" width={85} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#7c3aed" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-4 border-t border-slate-100 dark:border-[#252642] text-xs">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">Mastered: {masteredCount}</span>
            </div>
            <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">Partial: {partialCount}</span>
            </div>
            <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">Weak: {weakCount}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <CircleDashed className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">Unassessed: {unassessedCount}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Strengths, Weaknesses & Personalized Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
            Demonstrated Strengths
          </h3>
          {aggregatedStrengths.length > 0 ? (
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              {aggregatedStrengths.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Complete your first teaching turn to surface verified conceptual strengths.
            </p>
          )}
        </div>

        <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
            Detected Weaknesses &amp; Gaps
          </h3>
          {aggregatedWeaknesses.length > 0 ? (
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              {aggregatedWeaknesses.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Any missing fundamentals or misconceptions identified by the AI student will appear here.
            </p>
          )}
        </div>

        <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629]">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
            Personalized Recommendations
          </h3>
          {aggregatedRecommendations.length > 0 ? (
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              {aggregatedRecommendations.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <ArrowRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Adaptive study recommendations are generated dynamically as you teach and verify concepts.
            </p>
          )}
        </div>
      </section>

      {/* Recent Sessions List */}
      {sessions.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-[#252642] flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Teaching Sessions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              View all history
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#252642]">
            {sessions.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-[#1B1C31]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{s.isDemo ? 'Demo Mode' : s.sourceType === 'pdf' ? 'PDF Upload' : 'Topic'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{s.difficultyLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Turn {s.turnCount}/{s.maxTurns}
                    </span>
                  </div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                    {s.title}
                  </h4>
                </div>
                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-right">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Understanding</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {s.initialScore ?? 0}% → {s.currentScore}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSession(s.id)}
                    className="px-3.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {s.status === 'active' ? 'Continue Teaching' : 'Review Session'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
