import '@xyflow/react/dist/style.css';
import { useEffect, useMemo } from 'react';
import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import { AlertTriangle, CheckCircle2, CircleDashed, XCircle } from 'lucide-react';
import { ConceptEdge, ConceptNode } from '../types/teachback';

interface ConceptNodeData extends Record<string, unknown> {
  concept: ConceptNode;
  selected: boolean;
}

function getStatusMeta(status: string) {
  switch (status) {
    case 'mastered':
      return {
        label: 'Mastered',
        Icon: CheckCircle2,
        borderClass: 'border-emerald-500/70 dark:border-emerald-500/60',
        surfaceClass: 'bg-emerald-50/70 dark:bg-emerald-950/30',
        textClass: 'text-emerald-700 dark:text-emerald-300',
        minimapColor: '#10b981',
      };
    case 'partial':
      return {
        label: 'Partial',
        Icon: AlertTriangle,
        borderClass: 'border-amber-500/70 dark:border-amber-500/60',
        surfaceClass: 'bg-amber-50/70 dark:bg-amber-950/30',
        textClass: 'text-amber-700 dark:text-amber-300',
        minimapColor: '#f59e0b',
      };
    case 'weak':
      return {
        label: 'Weak',
        Icon: XCircle,
        borderClass: 'border-rose-500/70 dark:border-rose-500/60',
        surfaceClass: 'bg-rose-50/70 dark:bg-rose-950/30',
        textClass: 'text-rose-700 dark:text-rose-300',
        minimapColor: '#ef4444',
      };
    default:
      return {
        label: 'Unassessed',
        Icon: CircleDashed,
        borderClass: 'border-slate-300 dark:border-slate-700',
        surfaceClass: 'bg-white dark:bg-[#151629]',
        textClass: 'text-slate-600 dark:text-slate-400',
        minimapColor: '#64748b',
      };
  }
}

function ConceptFlowNode({ data }: NodeProps<Node<ConceptNodeData>>) {
  const { concept, selected } = data;
  const meta = getStatusMeta(concept.status);
  const StatusIcon = meta.Icon;
  const gapCount = (concept.detectedGaps?.length || 0) + (concept.misconceptions?.length || 0);

  return (
    <div
      className={`w-[230px] rounded-xl border p-3.5 transition-all duration-150 shadow-sm cursor-pointer ${
        meta.surfaceClass
      } ${meta.borderClass} ${
        selected ? 'ring-2 ring-indigo-500 dark:ring-indigo-400' : 'hover:shadow-md'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-indigo-500 !border-2 !border-white dark:!border-[#151629]"
      />

      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${meta.textClass}`}>
          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{meta.label}</span>
        </span>
        <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {concept.masteryScore}%
        </span>
      </div>

      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug mb-1">
        {concept.name}
      </h4>

      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Tier {concept.tier}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">
          {gapCount === 0 ? 'No gaps flagged' : `${gapCount} gap${gapCount === 1 ? '' : 's'} flagged`}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-violet-500 !border-2 !border-white dark:!border-[#151629]"
      />
    </div>
  );
}

const nodeTypes = {
  conceptNode: ConceptFlowNode,
};

interface KnowledgeMapCanvasProps {
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  selectedNodeKey?: string | null;
  onSelectConcept?: (concept: ConceptNode) => void;
  heightClass?: string;
  compact?: boolean;
}

export function KnowledgeMapCanvas({
  concepts,
  edges,
  selectedNodeKey,
  onSelectConcept,
  heightClass = 'h-[480px]',
  compact = false,
}: KnowledgeMapCanvasProps) {
  const initialNodes: Node<ConceptNodeData>[] = useMemo(
    () =>
      concepts.map((c, idx) => ({
        id: c.nodeKey,
        type: 'conceptNode',
        position: {
          x: Number.isFinite(c.positionX) ? c.positionX : (idx % 3) * 300 + 40,
          y: Number.isFinite(c.positionY) ? c.positionY : Math.floor(idx / 3) * 180 + 40,
        },
        data: {
          concept: c,
          selected: selectedNodeKey === c.nodeKey,
        },
      })),
    [concepts, selectedNodeKey]
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => ({
        id: `edge-${e.id}-${e.sourceKey}-${e.targetKey}`,
        source: e.sourceKey,
        target: e.targetKey,
        label: compact ? undefined : e.label || undefined,
        animated: true,
        style: { stroke: '#6366f1', strokeWidth: 1.75 },
        labelStyle: { fontSize: 11, fill: '#64748b', fontWeight: 500 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#6366f1',
          width: 16,
          height: 16,
        },
      })),
    [edges, compact]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [flowEdges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  return (
    <div
      className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-[#252642] bg-[#FAFAFC] dark:bg-[#0B0C17] overflow-hidden`}
    >
      <ReactFlow
        nodes={nodes}
        edges={flowEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        onNodeClick={(_event, node) => {
          const found = concepts.find((c) => c.nodeKey === node.id);
          if (found && onSelectConcept) {
            onSelectConcept(found);
          }
        }}
      >
        <Background gap={20} size={1} color="#94a3b8" className="opacity-20" />
        <Controls showInteractive={false} />
        {!compact && (
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => {
              const c = (n.data as ConceptNodeData)?.concept;
              return getStatusMeta(c?.status || 'unassessed').minimapColor;
            }}
          />
        )}
      </ReactFlow>
    </div>
  );
}
