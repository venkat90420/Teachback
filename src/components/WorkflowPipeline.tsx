import { ArrowRight, Check } from 'lucide-react';

const STAGES: Array<{ key: string; label: string }> = [
  { key: 'observe', label: 'Observe' },
  { key: 'analyse', label: 'Analyse' },
  { key: 'detect_gaps', label: 'Detect gaps' },
  { key: 'question', label: 'Question' },
  { key: 'guide', label: 'Guide' },
  { key: 'reassess', label: 'Reassess' },
  { key: 'verify', label: 'Verify' },
  { key: 'update_memory', label: 'Update memory' },
];

interface WorkflowPipelineProps {
  activeStages?: string[];
  currentStage?: string;
  isProcessing?: boolean;
}

export function WorkflowPipeline({
  activeStages = [],
  currentStage = 'question',
  isProcessing = false,
}: WorkflowPipelineProps) {
  const activeSet = new Set(activeStages);

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center gap-1.5 min-w-max">
        {STAGES.map((stage, index) => {
          const isCurrent = currentStage === stage.key;
          const isCompleted = activeSet.has(stage.key) && !isCurrent;
          const isHighlighted = isCurrent || isCompleted;

          return (
            <div key={stage.key} className="flex items-center gap-1.5">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 border whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500'
                    : isHighlighted
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70'
                      : 'bg-white text-slate-500 border-slate-200 dark:bg-[#151629] dark:text-slate-400 dark:border-[#252642]'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3 h-3 shrink-0" />
                ) : (
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">
                    {index + 1}
                  </span>
                )}
                <span>{stage.label}</span>
              </div>
              {index < STAGES.length - 1 && (
                <ArrowRight
                  className={`w-3 h-3 shrink-0 transition-opacity ${
                    isProcessing && isCurrent
                      ? 'text-indigo-500 opacity-100'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
