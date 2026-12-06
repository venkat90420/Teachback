import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LearningSession, NavSection } from '../types/teachback';

interface LearningHistoryViewProps {
  sessions: LearningSession[];
  onOpenSession: (sessionId: number) => Promise<void>;
  onViewReport: (sessionId: number) => void;
  onNavigate: (section: NavSection) => void;
  onRefreshDashboard: () => Promise<void>;
}

export function LearningHistoryView({
  sessions,
  onOpenSession,
  onViewReport,
  onNavigate,
  onRefreshDashboard,
}: LearningHistoryViewProps) {
  const { apiFetch } = useAuth();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'verified' | 'demo'>('all');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = sessions.filter((s) => {
    const matchesSearch =
      !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.topic.toLowerCase().includes(query.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === 'active') return s.status === 'active';
    if (filter === 'verified') return s.status === 'verified';
    if (filter === 'demo') return s.isDemo;
    return true;
  });

  const handleDelete = async (id: number) => {
    setError(null);
    setDeletingId(id);
    try {
      await apiFetch(`/api/sessions/${id}`, { method: 'DELETE' });
      await onRefreshDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete session.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Learning History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Persistent session memory, score progression, and uploaded study materials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions..."
              className="pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#151629] border border-slate-200 dark:border-[#252642]">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'In Progress' },
              { id: 'verified', label: 'Verified' },
              { id: 'demo', label: 'Demo' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#232544] text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="p-12 rounded-xl border border-dashed border-slate-300 dark:border-[#252642] bg-white dark:bg-[#151629] text-center space-y-3">
          <Clock className="w-8 h-8 text-indigo-500 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {sessions.length === 0 ? 'No Sessions Recorded Yet' : 'No Matching Sessions'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {sessions.length === 0
              ? 'Start teaching a concept or upload PDF notes to build your learning history.'
              : 'Adjust your search query or status filter to view other sessions.'}
          </p>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('new_session')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <span>New Teaching Session</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#252642] text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5">Session &amp; Source</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Initial → Current</th>
                <th className="py-3.5 px-4 text-right">Turns</th>
                <th className="py-3.5 px-4">Updated</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#252642] text-sm">
              {filtered.map((s) => {
                const delta =
                  s.initialScore !== null ? s.currentScore - s.initialScore : 0;

                return (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#1B1C31]/50 transition-colors"
                  >
                    <td className="py-3.5 px-5 max-w-xs">
                      <div className="font-display font-semibold text-slate-900 dark:text-white truncate">
                        {s.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {s.isDemo
                          ? 'Demo Mode · CNNs'
                          : s.sourceType === 'pdf'
                            ? `PDF · ${s.sourceFilename || 'Document'}`
                            : 'Topic'}
                        {' · '}
                        <span className="capitalize">{s.difficultyLevel}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {s.status === 'verified' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verified Mastered</span>
                        </span>
                      ) : s.status === 'limit_reached' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Limit Reached</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>In Progress</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="text-slate-500 dark:text-slate-400">
                        {s.initialScore ?? 0}%
                      </span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {s.currentScore}%
                      </span>
                      {s.initialScore !== null && (
                        <span
                          className={`ml-2 text-xs ${
                            delta >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          ({delta >= 0 ? `+${delta}` : delta}%)
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {s.turnCount}/{s.maxTurns}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(s.updatedAt).toLocaleDateString()}
                    </td>

                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenSession(s.id)}
                          className="px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {s.status === 'active' ? 'Resume' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewReport(s.id)}
                          title="View Performance Report"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1D1E36] transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === s.id}
                          onClick={() => handleDelete(s.id)}
                          title="Delete Session"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-500 hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
