import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ConceptNode, LearningSession, PracticeAttempt } from '../types/teachback';

interface PracticeLabViewProps {
  sessions: LearningSession[];
  concepts: ConceptNode[];
  practiceAttempts: PracticeAttempt[];
  initialSessionId?: number | null;
  initialConceptName?: string | null;
  onRefreshDashboard: () => Promise<void>;
}

export function PracticeLabView({
  sessions,
  concepts,
  practiceAttempts,
  initialSessionId,
  initialConceptName,
  onRefreshDashboard,
}: PracticeLabViewProps) {
  const { apiFetch } = useAuth();

  const [mode, setMode] = useState<'misconception_challenge' | 'practical_verification'>(
    'misconception_challenge'
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSessionId ? String(initialSessionId) : sessions[0] ? String(sessions[0].id) : 'custom'
  );
  const [customTopic, setCustomTopic] = useState('Convolutional Neural Networks (CNNs)');
  const [conceptName, setConceptName] = useState(
    initialConceptName || 'Convolution & Weight Sharing'
  );

  const [activeAttempt, setActiveAttempt] = useState<PracticeAttempt | null>(null);
  const [answer, setAnswer] = useState('');
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionConcepts =
    selectedSessionId !== 'custom'
      ? concepts.filter((c) => c.sessionId === Number(selectedSessionId))
      : [];

  useEffect(() => {
    if (initialSessionId) {
      setSelectedSessionId(String(initialSessionId));
    }
    if (initialConceptName) {
      setConceptName(initialConceptName);
    }
  }, [initialSessionId, initialConceptName]);

  useEffect(() => {
    if (selectedSessionId !== 'custom' && sessionConcepts.length > 0) {
      const exists = sessionConcepts.some((c) => c.name === conceptName);
      if (!exists) {
        const weakOrPartial =
          sessionConcepts.find((c) => c.status === 'weak' || c.status === 'partial') ||
          sessionConcepts[0];
        setConceptName(weakOrPartial.name);
      }
    }
  }, [selectedSessionId, sessionConcepts, conceptName]);

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    setAnswer('');
    try {
      const res = await apiFetch<{ attempt: PracticeAttempt }>('/api/practice/generate', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: selectedSessionId === 'custom' ? null : Number(selectedSessionId),
          topic: selectedSessionId === 'custom' ? customTopic : undefined,
          conceptName,
          mode,
        }),
      });
      setActiveAttempt(res.attempt);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate challenge.');
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAttempt || !answer.trim()) return;
    setError(null);
    setEvaluating(true);
    try {
      const res = await apiFetch<{ attempt: PracticeAttempt }>('/api/practice/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          attemptId: activeAttempt.id,
          userAnswer: answer.trim(),
        }),
      });
      setActiveAttempt(res.attempt);
      await onRefreshDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate your answer.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Practice Lab
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Stress-test your understanding with counterexamples and real-world engineering scenarios.
          </p>
        </div>

        {/* Mode Segmented Toggle */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#151629] border border-slate-200 dark:border-[#252642]">
          <button
            type="button"
            onClick={() => setMode('misconception_challenge')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'misconception_challenge'
                ? 'bg-white dark:bg-[#232544] text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Misconception Challenger</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('practical_verification')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'practical_verification'
                ? 'bg-white dark:bg-[#232544] text-violet-600 dark:text-violet-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Practical Verification</span>
          </button>
        </div>
      </div>

      {/* Challenge Configurator */}
      <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Source Session
          </label>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white"
          >
            {sessions.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.title}
              </option>
            ))}
            <option value="custom">Custom Standalone Topic</option>
          </select>
        </div>

        {selectedSessionId === 'custom' ? (
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Topic
            </label>
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white"
            />
          </div>
        ) : null}

        <div className={selectedSessionId === 'custom' ? 'md:col-span-3' : 'md:col-span-5'}>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Target Concept
          </label>
          {selectedSessionId !== 'custom' && sessionConcepts.length > 0 ? (
            <select
              value={conceptName}
              onChange={(e) => setConceptName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white"
            >
              {sessionConcepts.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.status} · {c.masteryScore}%)
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={conceptName}
              onChange={(e) => setConceptName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white"
            />
          )}
        </div>

        <div className={selectedSessionId === 'custom' ? 'md:col-span-2' : 'md:col-span-3'}>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'Generating…' : 'Generate Challenge'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Active Challenge Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-5">
          {activeAttempt ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {activeAttempt.mode === 'misconception_challenge'
                    ? 'Misconception Challenger'
                    : 'Practical Verification'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{activeAttempt.conceptName}</span>
              </div>

              {activeAttempt.scenarioContext && (
                <div className="p-4 rounded-lg bg-[#FAFAFC] dark:bg-[#0F101E] border border-slate-200 dark:border-[#252642] text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeAttempt.scenarioContext}
                </div>
              )}

              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                {activeAttempt.promptQuestion}
              </h2>

              {activeAttempt.score === null ? (
                <form onSubmit={handleEvaluate} className="space-y-3">
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={5}
                    placeholder="Write a thorough, step-by-step diagnosis or solution..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={evaluating || !answer.trim()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{evaluating ? 'Grading Response…' : 'Submit for Verification'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-[#252642]">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                        activeAttempt.passed
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {activeAttempt.passed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      <span>
                        {activeAttempt.passed ? 'Verification Passed' : 'Needs Further Repair'}
                      </span>
                    </span>
                    <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {activeAttempt.score}%
                    </span>
                  </div>

                  {activeAttempt.rubricBreakdown && (
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-[#FAFAFC] dark:bg-[#0F101E] border border-slate-200 dark:border-[#252642]">
                        <div className="text-slate-500 dark:text-slate-400">Accuracy</div>
                        <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {activeAttempt.rubricBreakdown.accuracy}%
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#FAFAFC] dark:bg-[#0F101E] border border-slate-200 dark:border-[#252642]">
                        <div className="text-slate-500 dark:text-slate-400">Reasoning</div>
                        <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {activeAttempt.rubricBreakdown.reasoning}%
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#FAFAFC] dark:bg-[#0F101E] border border-slate-200 dark:border-[#252642]">
                        <div className="text-slate-500 dark:text-slate-400">Application</div>
                        <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {activeAttempt.rubricBreakdown.application}%
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="p-4 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {activeAttempt.feedback}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center space-y-2.5">
              <FlaskConical className="w-8 h-8 text-indigo-500 mx-auto" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Ready to Test Your Mental Model
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Select a session concept above and generate either a Misconception Challenger or a Practical Verification problem. Passing updates your Knowledge Map directly.
              </p>
            </div>
          )}
        </div>

        {/* Recent Attempts Log */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#252642]">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Verification Attempts
            </h3>
          </div>
          {practiceAttempts.filter((a) => a.score !== null).length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-[#252642] max-h-[460px] overflow-y-auto">
              {practiceAttempts
                .filter((a) => a.score !== null)
                .map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setActiveAttempt(att)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-[#1B1C31]/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {att.conceptName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums shrink-0 ${
                          att.passed
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {att.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        <span>{att.score}%</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {att.mode === 'misconception_challenge'
                        ? 'Misconception Challenge'
                        : 'Practical Verification'}{' '}
                      · {att.topic}
                    </div>
                  </button>
                ))}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Completed Practice Lab challenges will be recorded here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
