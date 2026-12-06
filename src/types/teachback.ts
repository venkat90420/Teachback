export type DifficultyLevel = 'foundational' | 'intermediate' | 'advanced';
export type SessionStatus = 'active' | 'verified' | 'limit_reached';
export type ConceptStatus = 'unassessed' | 'weak' | 'partial' | 'mastered';
export type WorkflowStage =
  | 'observe'
  | 'analyse'
  | 'detect_gaps'
  | 'question'
  | 'guide'
  | 'reassess'
  | 'verify'
  | 'update_memory';

export interface LearningSession {
  id: number;
  userId: number;
  title: string;
  topic: string;
  sourceType: 'topic' | 'pdf' | 'demo_cnn' | string;
  sourceFilename: string | null;
  sourceSummary: string | null;
  isDemo: boolean;
  status: SessionStatus | string;
  difficultyLevel: DifficultyLevel | string;
  currentStage: WorkflowStage | string;
  turnCount: number;
  maxTurns: number;
  initialScore: number | null;
  currentScore: number;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ConceptNode {
  id: number;
  sessionId: number;
  nodeKey: string;
  name: string;
  description: string;
  tier: number;
  status: ConceptStatus | string;
  masteryScore: number;
  detectedGaps: string[];
  misconceptions: string[];
  evidence: string | null;
  positionX: number;
  positionY: number;
  updatedAt: string;
}

export interface ConceptEdge {
  id: number;
  sessionId: number;
  sourceKey: string;
  targetKey: string;
  label: string | null;
}

export interface MessageDiagnostics {
  accuracy?: number;
  clarity?: number;
  depth?: number;
  overallScore?: number;
  workflowStages?: string[];
  actionType?: string;
  difficultyLevel?: string;
  missingFundamentals?: string[];
  incorrectClaims?: string[];
  misconceptionsDetected?: string[];
  recoveryLesson?: {
    analogy: string;
    microLesson: string;
    hint: string;
  } | null;
  targetConceptName?: string;
}

export interface SessionMessage {
  id: number;
  sessionId: number;
  role: 'student' | 'ai_student' | string;
  content: string;
  turnNumber: number;
  diagnostics: MessageDiagnostics | null;
  createdAt: string;
}

export interface PracticeAttempt {
  id: number;
  userId: number;
  sessionId: number | null;
  conceptName: string;
  mode: 'misconception_challenge' | 'practical_verification' | string;
  topic: string;
  promptQuestion: string;
  scenarioContext: string | null;
  userAnswer: string | null;
  score: number | null;
  passed: boolean | null;
  feedback: string | null;
  rubricBreakdown: {
    accuracy: number;
    reasoning: number;
    application: number;
  } | null;
  createdAt: string;
}

export interface DashboardPayload {
  sessions: LearningSession[];
  concepts: ConceptNode[];
  practiceAttempts: PracticeAttempt[];
}

export interface SessionDetailPayload {
  session: LearningSession;
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  messages: SessionMessage[];
}

export type NavSection =
  | 'dashboard'
  | 'new_session'
  | 'knowledge_map'
  | 'practice_lab'
  | 'history'
  | 'reports';
