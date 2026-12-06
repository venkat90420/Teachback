import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  FlaskConical,
  Network,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ConceptNode,
  LearningSession,
  NavSection,
  SessionDetailPayload,
} from '../types/teachback';
import { KnowledgeMapCanvas } from './KnowledgeMapCanvas';

interface KnowledgeMapViewProps {
  sessions: LearningSession[];
  activeSessionData: SessionDetailPayload | null;
  onOpenSession: (sessionId: number) => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onLaunchPracticeForConcept: (sessionId: number, conceptName: string) => void;
}

export function KnowledgeMapView({
  sessions,
  activeSessionData,
  onOpenSession,
  onNavigate,
  onLaunchPracticeForConcept,
}: KnowledgeMapViewProps) {
  const { apiFetch } = useAuth();
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(
    activeSessionData?.session.id ?? sessions[0]?.id ?? null
  );
  const [detail, setDetail] = useState<SessionDetailPayload | null>(activeSessionData);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedConcept, setSelectedConcept] = useState<ConceptNode | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeSessionData && activeSessionData.session.id === selectedSessionId) {
      setDetail(activeSessionData);
      if (!selectedConcept && activeSessionData.concepts[0]) {
        setSelectedConcept(activeSessionData.concepts[0]);
      }
    }
  }, [activeSessionData, selectedSessionId, selectedConcept]);

  useEffect(() => {
    if (!selectedSessionId) return;
    let cancelled = false;
    setLoading(true);
    apiFetch<SessionDetailPayload>(`/api/sessions/${selectedSessionId}`)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setSelectedConcept(res.concepts[0] ?? null);
        }
      })
      .catch((err) => console.error('Map load error:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSessionId, apiFetch]);

  if (sessions.length === 0) {
    return (
      <div className="p-12 rounded-xl border border-dashed border-slate-300 dark:border-[#252642] bg-white dark:bg-[#151629] text-center space-y-3">
        <Network className="w-8 h-8 text-indigo-500 mx-auto" />
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          No Knowledge Maps Created Yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Start a teaching session or launch the CNN Demo Mode to generate an interactive concept dependency graph.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new_session')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
        >
          <span>Create First Session</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const filteredConcepts =
    detail?.concepts.filter((c) =>
      statusFilter === 'all' ? true : c.status === statusFilter
    ) ?? [];

  const filteredKeys = new Set(filteredConcepts.map((c) => c.nodeKey));
  const filteredEdges =
    detail?.edges.filter(
      (e) => filteredKeys.has(e.sourceKey) && filteredKeys.has(e.targetKey)
    ) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Interactive Knowledge Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Inspect mastered, partial, and weak concepts across prerequisite dependencies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSessionId ?? ''}
            onChange={(e) => setSelectedSessionId(Number(e.target.value))}
            aria-label="Select learning session"
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.isDemo ? '[Demo] ' : ''}
                {s.title} ({s.currentScore}%)
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#151629] border border-slate-200 dark:border-[#252642]">
            {[
              { id: 'all', label: 'All' },
              { id: 'mastered', label: 'Mastered' },
              { id: 'partial', label: 'Partial' },
              { id: 'weak', label: 'Weak' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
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

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
          <CheckCircle2 className="w-4 h-4" />
          <span>Mastered (80%+)</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
          <AlertTriangle className="w-4 h-4" />
          <span>Partial (45–79%)</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-medium">
          <XCircle className="w-4 h-4" />
          <span>Weak / Misconception (&lt;45%)</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
          <CircleDashed className="w-4 h-4" />
          <span>Unassessed</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="h-[520px] rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] flex items-center justify-center text-sm text-slate-500">
              Loading concept dependency graph…
            </div>
          ) : (
            <KnowledgeMapCanvas
              concepts={filteredConcepts}
              edges={filteredEdges}
              selectedNodeKey={selectedConcept?.nodeKey}
              onSelectConcept={setSelectedConcept}
              heightClass="h-[520px]"
            />
          )}
        </div>

        {/* Concept Inspector */}
        <div className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-5">
          {selectedConcept ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Tier {selectedConcept.tier} Concept</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {selectedConcept.masteryScore}% mastery
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {selectedConcept.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {selectedConcept.description}
                </p>
              </div>

              {selectedConcept.evidence && (
                <div className="p-3.5 rounded-lg bg-[#FAFAFC] dark:bg-[#0F101E] border border-slate-200 dark:border-[#252642] text-xs text-slate-700 dark:text-slate-300">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    Latest Assessment Evidence
                  </div>
                  <p>{selectedConcept.evidence}</p>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                  Detected Knowledge Gaps
                </h3>
                {selectedConcept.detectedGaps && selectedConcept.detectedGaps.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-amber-700 dark:text-amber-300">
                    {selectedConcept.detectedGaps.map((g, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{g}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No knowledge gaps currently flagged for this node.
                  </p>
                )}
              </div>

              {selectedConcept.misconceptions && selectedConcept.misconceptions.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-300 mb-2">
                    Misconceptions Surfaced
                  </h3>
                  <ul className="space-y-1.5 text-xs text-rose-700 dark:text-rose-300">
                    {selectedConcept.misconceptions.map((m, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-[#252642] space-y-2.5">
                {detail && (
                  <button
                    type="button"
                    onClick={() => onOpenSession(detail.session.id)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Teach / Repair in Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {detail && (
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchPracticeForConcept(detail.session.id, selectedConcept.name)
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C1D33] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                    <span>Verify in Practice Lab</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select any node on the Knowledge Map to inspect detected gaps, misconceptions, and mastery evidence.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
