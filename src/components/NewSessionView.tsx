import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  CircleDashed,
  FileText,
  FileUp,
  HelpCircle,
  Layers,
  Lightbulb,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ConceptNode,
  NavSection,
  SessionDetailPayload,
  SessionMessage,
} from '../types/teachback';
import { KnowledgeMapCanvas } from './KnowledgeMapCanvas';
import { WorkflowPipeline } from './WorkflowPipeline';

interface NewSessionViewProps {
  activeSessionData: SessionDetailPayload | null;
  onSessionCreated: (data: SessionDetailPayload) => void;
  onSessionUpdated: (data: SessionDetailPayload) => void;
  onClearActiveSession: () => void;
  onNavigate: (section: NavSection) => void;
  onRefreshDashboard: () => Promise<void>;
}

const SAMPLE_TOPICS = [
  'Transformer Self-Attention Mechanism',
  'TCP Congestion Control & Sliding Windows',
  'Cellular Respiration & ATP Synthase',
  'Database B-Tree Indexing & MVCC',
];

function getConceptStatusDisplay(status: string) {
  switch (status) {
    case 'mastered':
      return {
        label: 'Mastered',
        Icon: CheckCircle2,
        textClass: 'text-emerald-700 dark:text-emerald-300',
      };
    case 'partial':
      return {
        label: 'Partial',
        Icon: AlertTriangle,
        textClass: 'text-amber-700 dark:text-amber-300',
      };
    case 'weak':
      return {
        label: 'Weak',
        Icon: XCircle,
        textClass: 'text-rose-700 dark:text-rose-300',
      };
    default:
      return {
        label: 'Unassessed',
        Icon: CircleDashed,
        textClass: 'text-slate-500 dark:text-slate-400',
      };
  }
}

export function NewSessionView({
  activeSessionData,
  onSessionCreated,
  onSessionUpdated,
  onClearActiveSession,
  onNavigate,
  onRefreshDashboard,
}: NewSessionViewProps) {
  const { apiFetch } = useAuth();

  // Setup state
  const [topic, setTopic] = useState('');
  const [maxTurns, setMaxTurns] = useState<number>(8);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [demoImgFailed, setDemoImgFailed] = useState(false);

  // Studio state
  const [explanation, setExplanation] = useState('');
  const [sending, setSending] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [selectedConcept, setSelectedConcept] = useState<ConceptNode | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSessionData?.messages.length]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSetupError(null);

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setSetupError('File must be 10 MB or smaller.');
      return;
    }

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isText =
      file.type.startsWith('text/') ||
      file.name.toLowerCase().endsWith('.md') ||
      file.name.toLowerCase().endsWith('.txt');

    if (!isPdf && !isText) {
      setSetupError('Please upload a PDF, Markdown (.md), or plain text (.txt) study file.');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    if (isPdf) {
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setPdfBase64(base64);
        setTextContent(null);
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        setTextContent(String(reader.result || ''));
        setPdfBase64(null);
      };
      reader.readAsText(file);
    }
  };

  const clearUploadedFile = () => {
    setFileName(null);
    setPdfBase64(null);
    setTextContent(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreateSession = async (isDemo = false) => {
    setSetupError(null);
    if (!isDemo && !topic.trim() && !pdfBase64 && !textContent) {
      setSetupError('Enter a topic or upload a PDF study file to begin.');
      return;
    }

    setCreating(true);
    try {
      const created = await apiFetch<SessionDetailPayload>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          topic: isDemo ? 'Convolutional Neural Networks (CNNs)' : topic.trim(),
          pdfBase64: isDemo ? undefined : pdfBase64,
          textContent: isDemo ? undefined : textContent,
          fileName: isDemo ? undefined : fileName,
          isDemo,
          maxTurns,
        }),
      });
      onSessionCreated(created);
      setSelectedConcept(created.concepts[0] ?? null);
      await onRefreshDashboard();
    } catch (err: unknown) {
      setSetupError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setCreating(false);
    }
  };

  const handleSendExplanation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSessionData || !explanation.trim() || sending) return;
    setStudioError(null);
    setSending(true);

    try {
      const response = await apiFetch<{
        session: SessionDetailPayload['session'];
        concepts: SessionDetailPayload['concepts'];
        studentMessage: SessionMessage;
        aiMessage: SessionMessage;
      }>(`/api/sessions/${activeSessionData.session.id}/teach`, {
        method: 'POST',
        body: JSON.stringify({
          explanation: explanation.trim(),
          focusConceptKey: selectedConcept?.nodeKey,
        }),
      });

      const updated: SessionDetailPayload = {
        ...activeSessionData,
        session: response.session,
        concepts: response.concepts,
        messages: [
          ...activeSessionData.messages,
          response.studentMessage,
          response.aiMessage,
        ],
      };
      onSessionUpdated(updated);
      setExplanation('');
      if (selectedConcept) {
        const refreshedSelected = response.concepts.find(
          (c) => c.nodeKey === selectedConcept.nodeKey
        );
        if (refreshedSelected) setSelectedConcept(refreshedSelected);
      }
      await onRefreshDashboard();
    } catch (err: unknown) {
      setStudioError(err instanceof Error ? err.message : 'Failed to evaluate explanation.');
    } finally {
      setSending(false);
    }
  };

  const handleRequestRecovery = async (nodeKey?: string) => {
    if (!activeSessionData || recovering) return;
    setStudioError(null);
    setRecovering(true);
    try {
      const res = await apiFetch<{
        message: SessionMessage;
        concept: ConceptNode;
      }>(`/api/sessions/${activeSessionData.session.id}/recover`, {
        method: 'POST',
        body: JSON.stringify({ nodeKey }),
      });

      onSessionUpdated({
        ...activeSessionData,
        messages: [...activeSessionData.messages, res.message],
      });
      setSelectedConcept(res.concept);
    } catch (err: unknown) {
      setStudioError(err instanceof Error ? err.message : 'Unable to generate recovery hint.');
    } finally {
      setRecovering(false);
    }
  };

  // Setup View when no session is active
  if (!activeSessionData) {
    return (
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Start a Teaching Session
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Choose any topic or upload your PDF lecture notes. You will teach the material to your AI student while it diagnoses gaps and tests true understanding.
          </p>
        </div>

        {setupError && (
          <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300">
            {setupError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Custom Topic & PDF Form */}
          <div className="lg:col-span-7 p-6 lg:p-7 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-6">
            <div>
              <label
                htmlFor="topic-input"
                className="block text-sm font-semibold text-slate-900 dark:text-white mb-2"
              >
                Topic or Concept to Teach
              </label>
              <input
                id="topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Backpropagation in Neural Networks, CRISPR-Cas9, Fourier Transform..."
                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SAMPLE_TOPICS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTopic(sample)}
                    className="text-xs px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#252642] text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Upload Study Material (Optional PDF, Markdown, or Text)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={handleFileChange}
                className="hidden"
                id="study-material-upload"
              />

              {!fileName ? (
                <label
                  htmlFor="study-material-upload"
                  className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300 dark:border-[#2E3054] bg-[#FAFAFC] dark:bg-[#0F101E] hover:border-indigo-500 transition-colors cursor-pointer text-center"
                >
                  <FileUp className="w-6 h-6 text-indigo-600 dark:text-indigo-400 mb-2" />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Click to select PDF or study notes
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    PDF, TXT, or MD up to 10 MB · Gemini builds your Knowledge Map directly from the file
                  </span>
                </label>
              ) : (
                <div className="flex items-center justify-between p-3.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {fileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearUploadedFile}
                    aria-label="Remove uploaded file"
                    className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-[#252642]">
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Adaptive Session Limit
                </span>
                <div className="mt-1.5 inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0F101E]">
                  {[6, 8, 10].map((turns) => (
                    <button
                      key={turns}
                      type="button"
                      onClick={() => setMaxTurns(turns)}
                      className={`px-3 py-1 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                        maxTurns === turns
                          ? 'bg-white dark:bg-[#1E2038] text-indigo-600 dark:text-indigo-300 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {turns} Turns
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={() => handleCreateSession(false)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{creating ? 'Mapping Curriculum…' : 'Begin Teaching Session'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Demo Mode Card */}
          <div className="lg:col-span-5 rounded-xl border border-violet-200 dark:border-violet-900/70 bg-white dark:bg-[#151629] overflow-hidden flex flex-col justify-between">
            <div className="relative h-44 bg-slate-100 dark:bg-[#0F101E] overflow-hidden">
              {!demoImgFailed ? (
                <img
                  src="/src/assets/images/cnn_demo_visual_1796482277499.jpg"
                  alt="Convolutional Neural Networks Demo"
                  referrerPolicy="no-referrer"
                  onError={() => setDemoImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-950 dark:to-violet-950">
                  <Layers className="w-8 h-8 text-violet-600" />
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col justify-between gap-4 flex-1">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-violet-700 dark:text-violet-400">
                  Clearly Labelled Demo Mode
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Convolutional Neural Networks (CNNs)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Starts a live AI-assessed session mapped across 6 CNN concepts: Convolution &amp; Kernels, Stride &amp; Padding, ReLU &amp; Pooling, Receptive Fields, Dense Heads, and Filter Backprop.
                </p>
              </div>
              <button
                type="button"
                disabled={creating}
                onClick={() => handleCreateSession(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>{creating ? 'Preparing CNN Demo…' : 'Launch CNN Demo Mode'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active Teaching Studio View
  const { session, concepts, edges, messages } = activeSessionData;
  const lastAiMsg = [...messages].reverse().find((m) => m.role === 'ai_student');
  const activeStages = lastAiMsg?.diagnostics?.workflowStages ?? [session.currentStage];
  const isFinished = session.status !== 'active';

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="p-4 lg:p-5 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-indigo-200 dark:border-indigo-800 shrink-0 bg-slate-100 dark:bg-[#0F101E]">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/ai_student_avatar_1796482276381.jpg"
                  alt="AI Student Avatar"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <BrainCircuit className="w-6 h-6" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {session.isDemo ? 'Demo Mode · CNNs' : session.sourceType === 'pdf' ? `PDF · ${session.sourceFilename || 'Document'}` : 'Topic Session'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">Difficulty: {session.difficultyLevel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Turn {session.turnCount} of {session.maxTurns}
                </span>
              </div>
              <h1 className="font-display text-lg lg:text-xl font-bold text-slate-900 dark:text-white truncate">
                {session.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-xs">
              <span className="text-slate-500 dark:text-slate-400">Score: </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {session.initialScore ?? 0}% → {session.currentScore}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#252642] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1D1E36] transition-colors cursor-pointer whitespace-nowrap"
            >
              View Report
            </button>
            <button
              type="button"
              onClick={onClearActiveSession}
              className="px-3.5 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              + New Topic
            </button>
          </div>
        </div>

        {/* Autonomous Agent Loop Pipeline */}
        <div className="pt-3 border-t border-slate-100 dark:border-[#252642]">
          <WorkflowPipeline
            activeStages={activeStages}
            currentStage={session.currentStage}
            isProcessing={sending || recovering}
          />
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chat & Teaching Interaction (7 cols) */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] flex flex-col h-[660px]">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#252642] flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              You are the <span className="font-semibold text-indigo-600 dark:text-indigo-400">Teacher</span> · AI Student listens &amp; probes your reasoning
            </div>
            {selectedConcept && (
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                Focus: {selectedConcept.name}
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => {
              const isAi = msg.role === 'ai_student';
              const diag = msg.diagnostics;
              const hasGaps =
                (diag?.missingFundamentals && diag.missingFundamentals.length > 0) ||
                (diag?.incorrectClaims && diag.incorrectClaims.length > 0) ||
                (diag?.misconceptionsDetected && diag.misconceptionsDetected.length > 0);

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex flex-col ${isAi ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl p-4 text-sm leading-relaxed ${
                      isAi
                        ? 'bg-[#F3F4F8] dark:bg-[#0F101E] text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-[#252642]'
                        : 'bg-indigo-600 dark:bg-indigo-500 text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] opacity-80">
                      <span className="font-semibold">
                        {isAi ? 'AI Student' : 'Your Explanation'}
                      </span>
                      {isAi && diag?.overallScore !== undefined && (
                        <span className="font-mono tabular-nums">
                          Turn {msg.turnNumber} · {diag.overallScore}% assessed
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {/* Real-time Diagnostic & Gap Detection Block */}
                    {isAi && diag && (diag.accuracy !== undefined || hasGaps) && (
                      <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-[#252642] space-y-2.5 text-xs">
                        {diag.accuracy !== undefined && (
                          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            <span>Accuracy: {diag.accuracy}%</span>
                            <span aria-hidden="true">·</span>
                            <span>Clarity: {diag.clarity}%</span>
                            <span aria-hidden="true">·</span>
                            <span>Depth: {diag.depth}%</span>
                          </div>
                        )}

                        {diag.missingFundamentals && diag.missingFundamentals.length > 0 && (
                          <div className="text-amber-700 dark:text-amber-300">
                            <span className="font-semibold">Missing fundamentals: </span>
                            {diag.missingFundamentals.join('; ')}
                          </div>
                        )}

                        {diag.misconceptionsDetected && diag.misconceptionsDetected.length > 0 && (
                          <div className="text-rose-700 dark:text-rose-300">
                            <span className="font-semibold">Misconception flagged: </span>
                            {diag.misconceptionsDetected.join('; ')}
                          </div>
                        )}

                        {diag.incorrectClaims && diag.incorrectClaims.length > 0 && (
                          <div className="text-rose-700 dark:text-rose-300">
                            <span className="font-semibold">Inaccuracy: </span>
                            {diag.incorrectClaims.join('; ')}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Personalized Recovery Micro-Lesson */}
                    {isAi && diag?.recoveryLesson && (
                      <div className="mt-3 p-3.5 rounded-lg bg-white dark:bg-[#151629] border border-violet-200 dark:border-violet-800/70 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-violet-700 dark:text-violet-300">
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          <span>Personalized Recovery Guidance</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200">
                          <span className="font-semibold">Analogy: </span>
                          {diag.recoveryLesson.analogy}
                        </p>
                        <p className="text-slate-700 dark:text-slate-200">
                          <span className="font-semibold">Micro-lesson: </span>
                          {diag.recoveryLesson.microLesson}
                        </p>
                        <p className="text-indigo-700 dark:text-indigo-300">
                          <span className="font-semibold">Hint: </span>
                          {diag.recoveryLesson.hint}
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {(sending || recovering) && (
              <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>
                  {recovering
                    ? 'Preparing targeted analogy and micro-lesson…'
                    : 'AI Student is observing, analysing gaps, and updating concept memory…'}
                </span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {studioError && (
            <div className="mx-5 mb-2 p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
              {studioError}
            </div>
          )}

          {/* Composer */}
          {isFinished ? (
            <div className="p-4 border-t border-slate-200 dark:border-[#252642] bg-slate-50 dark:bg-[#0F101E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-b-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {session.status === 'verified'
                    ? `Understanding verified at ${session.currentScore}% mastery.`
                    : `Session turn limit reached (${session.currentScore}% mastery).`}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('practice_lab')}
                  className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Open Practice Lab
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Full Report
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSendExplanation}
              className="p-4 border-t border-slate-200 dark:border-[#252642] space-y-2.5"
            >
              <textarea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleSendExplanation(e);
                  }
                }}
                rows={3}
                placeholder="Explain the concept clearly in your own words (Ctrl/Cmd + Enter to send)..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0F101E] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={recovering || sending}
                  onClick={() => handleRequestRecovery(selectedConcept?.nodeKey)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#252642] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1B1C31] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  <span>Need Hint / Recovery Lesson</span>
                </button>

                <button
                  type="submit"
                  disabled={sending || !explanation.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sending ? 'Evaluating…' : 'Teach AI Student'}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Live Knowledge Map & Concept Memory (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Real-Time Knowledge Map
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('knowledge_map')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Expand map
              </button>
            </div>
            <KnowledgeMapCanvas
              concepts={concepts}
              edges={edges}
              selectedNodeKey={selectedConcept?.nodeKey}
              onSelectConcept={setSelectedConcept}
              heightClass="h-[260px]"
              compact
            />
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Concept Memory Breakdown
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {concepts.filter((c) => c.status === 'mastered').length}/{concepts.length} mastered
              </span>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {concepts.map((c) => {
                const statusUi = getConceptStatusDisplay(c.status);
                const Icon = statusUi.Icon;
                const isSelected = selectedConcept?.nodeKey === c.nodeKey;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedConcept(c)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-[#252642] hover:bg-slate-50 dark:hover:bg-[#1B1C31]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {c.name}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${statusUi.textClass}`}>
                        <Icon className="w-3.5 h-3.5" />
                        <span>{statusUi.label}</span>
                        <span className="font-mono tabular-nums ml-1">{c.masteryScore}%</span>
                      </span>
                    </div>
                    {c.detectedGaps && c.detectedGaps.length > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 line-clamp-2">
                        Gap: {c.detectedGaps[0]}
                      </p>
                    )}
                    {(c.status === 'weak' || c.status === 'partial') && !isFinished && (
                      <div className="mt-2">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRequestRecovery(c.nodeKey);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Repair with micro-lesson</span>
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
