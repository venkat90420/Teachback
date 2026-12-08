import { GoogleGenAI, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseAgentJson<T>(rawText: string | undefined, context: string): T {
  let cleaned = (rawText ?? '').trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  if (!cleaned) {
    throw new Error(`Empty response from AI agent during ${context}.`);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    throw new Error(`Invalid JSON response from AI agent during ${context}.`, { cause: err });
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export interface GeneratedConceptNode {
  nodeKey: string;
  name: string;
  description: string;
  tier: number;
  positionX: number;
  positionY: number;
}

export interface GeneratedConceptEdge {
  sourceKey: string;
  targetKey: string;
  label: string;
}

export interface CurriculumInitResult {
  title: string;
  topic: string;
  sourceSummary: string;
  concepts: GeneratedConceptNode[];
  edges: GeneratedConceptEdge[];
  openingQuestion: string;
}

export async function initializeCurriculumFromInput(params: {
  topic: string;
  pdfBase64?: string;
  textContent?: string;
  fileName?: string;
  isDemo?: boolean;
}): Promise<CurriculumInitResult> {
  const ai = getAiClient();
  const { topic, pdfBase64, textContent, fileName, isDemo } = params;

  const systemInstruction = `You are the curriculum planner and curious AI Student inside TeachBack AI ("Don't just learn it. Teach it. Prove it.").
Your role is to reverse traditional learning: the human user is the teacher, and you are an eager, perceptive peer student who wants to truly understand the subject.
Decompose the provided topic or study material into 5 to 6 interconnected core concepts forming a clean learning dependency graph:
- Tier 1 (foundational): 1-2 nodes around x=60, spaced vertically (y=80, y=260)
- Tier 2 (core mechanisms): 2 nodes around x=380, spaced vertically (y=60, y=260)
- Tier 3 (advanced/applied): 2 nodes around x=700, spaced vertically (y=80, y=260)
Ensure positionX and positionY prevent overlapping boxes (each node is ~230px wide, ~110px tall).
Write an engaging, curious opening question from the AI Student asking the human teacher to explain the foundational concept in their own words (without giving away the answer!). Keep the opening question concise (2-4 sentences).`;

  let promptText = '';
  if (isDemo) {
    promptText = `Initialize the DEMO MODE session on "Convolutional Neural Networks (CNNs)".
Structure 6 essential CNN concepts across tiers:
1. Convolution & Kernels (Tier 1)
2. Stride, Padding & Spatial Dimensions (Tier 1)
3. Non-Linearity (ReLU) & Pooling (Tier 2)
4. Receptive Fields & Hierarchical Features (Tier 2)
5. Flattening, Dense Heads & Softmax (Tier 3)
6. Backpropagation Through Filters & Inductive Bias (Tier 3)
Create meaningful prerequisite edges between them and have the AI Student enthusiastically ask the teacher to start by explaining how a convolutional filter actually scans an image and why we don't just use a regular fully connected MLP for images.`;
  } else if (pdfBase64) {
    promptText = `The teacher uploaded a PDF study document${fileName ? ` ("${fileName}")` : ''}${topic ? ` with focus topic "${topic}"` : ''}.
Read the entire PDF carefully, extract its primary subject and key concepts into a 5-6 node dependency graph, write a concise 2-3 sentence sourceSummary of the document, and pose the AI Student's opening question asking the teacher to explain the first core idea from the material.`;
  } else if (textContent) {
    promptText = `The teacher provided study notes${fileName ? ` ("${fileName}")` : ''}${topic ? ` on "${topic}"` : ''}:\n\n${textContent.slice(0, 20000)}\n\nDecompose this material into 5-6 interconnected concepts, summarize it, and ask the opening question as the curious AI Student.`;
  } else {
    promptText = `The teacher wants to teach the topic: "${topic}".
Decompose "${topic}" into 5-6 interconnected concepts from foundational to applied, write a concise 2-3 sentence scope summary, and ask the opening question as a curious AI Student inviting the teacher to explain the first foundational idea.`;
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (pdfBase64) {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: pdfBase64,
      },
    });
  }
  parts.push({ text: promptText });

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            topic: { type: Type.STRING },
            sourceSummary: { type: Type.STRING },
            concepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  nodeKey: { type: Type.STRING },
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  tier: { type: Type.INTEGER },
                  positionX: { type: Type.INTEGER },
                  positionY: { type: Type.INTEGER },
                },
                required: ['nodeKey', 'name', 'description', 'tier', 'positionX', 'positionY'],
              },
            },
            edges: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sourceKey: { type: Type.STRING },
                  targetKey: { type: Type.STRING },
                  label: { type: Type.STRING },
                },
                required: ['sourceKey', 'targetKey', 'label'],
              },
            },
            openingQuestion: { type: Type.STRING },
          },
          required: ['title', 'topic', 'sourceSummary', 'concepts', 'edges', 'openingQuestion'],
        },
      },
    })
  );

  const parsed = parseAgentJson<CurriculumInitResult>(response.text, 'curriculum initialization');
  if (!parsed.concepts || parsed.concepts.length === 0) {
    throw new Error('Failed to generate concept map from the provided topic.');
  }
  return parsed;
}

export interface ConceptContextItem {
  nodeKey: string;
  name: string;
  description: string;
  tier: number;
  status: string;
  masteryScore: number;
  detectedGaps: string[];
  misconceptions: string[];
}

export interface TurnEvaluationResult {
  accuracy: number;
  clarity: number;
  depth: number;
  workflowStages: string[];
  actionType:
    | 'follow_up_question'
    | 'misconception_challenge'
    | 'recovery_guidance'
    | 'practical_verification'
    | 'mastery_achieved';
  nextDifficulty: 'foundational' | 'intermediate' | 'advanced';
  targetConceptName: string;
  missingFundamentals: string[];
  incorrectClaims: string[];
  misconceptionsDetected: string[];
  conceptUpdates: Array<{
    nodeKey: string;
    masteryScore: number;
    status: 'unassessed' | 'weak' | 'partial' | 'mastered';
    evidence: string;
    detectedGaps: string[];
    misconceptions: string[];
  }>;
  recoveryLesson: {
    analogy: string;
    microLesson: string;
    hint: string;
  } | null;
  aiStudentReply: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  sessionComplete: boolean;
}

export async function evaluateTeachingTurn(params: {
  topic: string;
  sourceSummary: string;
  difficultyLevel: string;
  turnCount: number;
  maxTurns: number;
  concepts: ConceptContextItem[];
  recentMessages: Array<{ role: string; content: string }>;
  studentExplanation: string;
  focusConceptKey?: string;
}): Promise<TurnEvaluationResult> {
  const ai = getAiClient();

  const systemInstruction = `You are the autonomous pedagogical agent powering TeachBack AI.
You execute a strict diagnostic loop on every explanation the student ("teacher") provides:
Observe -> Analyse -> Detect gaps -> Question -> Guide -> Reassess -> Verify -> Update memory.

CRITICAL RULES FOR AUTHENTIC ASSESSMENT:
1. Never give inflated or fabricated scores. Score accuracy, clarity, and depth (0-100) strictly based on what the student actually explained in their message and conversation history.
2. If the student's explanation is vague, circular, incomplete, or contains a misconception (e.g., "max pooling adds learnable parameters", "CNNs don't share weights", "I don't know", or one-line hand-waving), score accurately low/partial (e.g., 15-55), explicitly list missingFundamentals, incorrectClaims, or misconceptionsDetected, mark the relevant concept(s) as "weak" (<45) or "partial" (45-79), and populate recoveryLesson with a helpful analogy, concise microLesson, and hint!
3. If the student explains clearly and accurately:
   - Raise masteryScore proportionally (e.g. partial explanation -> 55-74; rigorous explanation -> 75-88; verified against edge cases/application -> 85-100).
   - Set status: "mastered" (>=80), "partial" (45-79), "weak" (<45).
   - Escalate nextDifficulty ("foundational" -> "intermediate" -> "advanced") and either pose a Misconception Challenger (tricky edge-case/counterexample) or Practical Verification (applied real-world scenario).
4. Set sessionComplete = true ONLY when:
   - All concepts are >= 75 mastery AND overall mastery is strong, OR
   - turnCount >= maxTurns.
5. Voice of aiStudentReply: Speak as a curious, respectful, sharp peer learner ("Wait—if I shift the cat 3 pixels to the right, wouldn't...", "Aha, that intuition about shared weights makes sense, though I'm confused about..."). Keep aiStudentReply engaging, concise (3-5 sentences), and focused on ONE clear next question or verification prompt.`;

  const contextBlock = {
    topic: params.topic,
    sourceSummary: params.sourceSummary,
    currentDifficulty: params.difficultyLevel,
    nextTurnNumber: params.turnCount + 1,
    maxTurns: params.maxTurns,
    focusConceptKey: params.focusConceptKey ?? null,
    currentConceptMemory: params.concepts,
    recentHistory: params.recentMessages.slice(-8),
    latestTeacherExplanation: params.studentExplanation,
  };

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Evaluate this teaching turn and update the persistent concept memory:\n${JSON.stringify(contextBlock, null, 2)}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            accuracy: { type: Type.INTEGER },
            clarity: { type: Type.INTEGER },
            depth: { type: Type.INTEGER },
            workflowStages: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            actionType: { type: Type.STRING },
            nextDifficulty: { type: Type.STRING },
            targetConceptName: { type: Type.STRING },
            missingFundamentals: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            incorrectClaims: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            misconceptionsDetected: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            conceptUpdates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  nodeKey: { type: Type.STRING },
                  masteryScore: { type: Type.INTEGER },
                  status: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  detectedGaps: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  misconceptions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  'nodeKey',
                  'masteryScore',
                  'status',
                  'evidence',
                  'detectedGaps',
                  'misconceptions',
                ],
              },
            },
            recoveryLesson: {
              type: Type.OBJECT,
              nullable: true,
              properties: {
                analogy: { type: Type.STRING },
                microLesson: { type: Type.STRING },
                hint: { type: Type.STRING },
              },
              required: ['analogy', 'microLesson', 'hint'],
            },
            aiStudentReply: { type: Type.STRING },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            weaknesses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            sessionComplete: { type: Type.BOOLEAN },
          },
          required: [
            'accuracy',
            'clarity',
            'depth',
            'workflowStages',
            'actionType',
            'nextDifficulty',
            'targetConceptName',
            'missingFundamentals',
            'incorrectClaims',
            'misconceptionsDetected',
            'conceptUpdates',
            'aiStudentReply',
            'strengths',
            'weaknesses',
            'recommendations',
            'sessionComplete',
          ],
        },
      },
    })
  );

  const parsed = parseAgentJson<TurnEvaluationResult>(response.text, 'teaching turn evaluation');
  return parsed;
}

export async function generateRecoveryLesson(params: {
  topic: string;
  conceptName: string;
  description: string;
  detectedGaps: string[];
  misconceptions: string[];
}): Promise<{
  analogy: string;
  microLesson: string;
  hint: string;
  reassessmentQuestion: string;
}> {
  const ai = getAiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Create a personalized recovery micro-lesson for a student teaching "${params.topic}", specifically repairing the concept "${params.conceptName}" (${params.description}).
Detected gaps: ${JSON.stringify(params.detectedGaps)}
Misconceptions: ${JSON.stringify(params.misconceptions)}
Provide a vivid intuitive analogy, a concise 3-4 sentence micro-lesson clarifying the core mechanism, a short hint, and a reassessment question from the AI Student so the learner can prove they repaired the gap.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analogy: { type: Type.STRING },
            microLesson: { type: Type.STRING },
            hint: { type: Type.STRING },
            reassessmentQuestion: { type: Type.STRING },
          },
          required: ['analogy', 'microLesson', 'hint', 'reassessmentQuestion'],
        },
      },
    })
  );

  return parseAgentJson<{
    analogy: string;
    microLesson: string;
    hint: string;
    reassessmentQuestion: string;
  }>(response.text, 'recovery lesson generation');
}

export async function generatePracticeChallenge(params: {
  topic: string;
  conceptName: string;
  mode: 'misconception_challenge' | 'practical_verification';
  detectedGaps: string[];
}): Promise<{
  promptQuestion: string;
  scenarioContext: string;
}> {
  const ai = getAiClient();

  const modePrompt =
    params.mode === 'misconception_challenge'
      ? `Create a Misconception Challenger exercise for "${params.topic}" focusing on "${params.conceptName}". Present a plausible-sounding but subtly flawed statement, counterexample, or architectural bug in scenarioContext, and ask the learner to identify the flaw and explain why it breaks.`
      : `Create a Practical Verification challenge for "${params.topic}" focusing on "${params.conceptName}". Present a concrete real-world engineering or applied problem in scenarioContext and ask the learner to design, calculate, or justify the right solution.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `${modePrompt}
Known learner gaps to probe: ${JSON.stringify(params.detectedGaps)}.
Keep scenarioContext concise (2-4 sentences) and promptQuestion sharp and unambiguous.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scenarioContext: { type: Type.STRING },
            promptQuestion: { type: Type.STRING },
          },
          required: ['scenarioContext', 'promptQuestion'],
        },
      },
    })
  );

  return parseAgentJson<{
    promptQuestion: string;
    scenarioContext: string;
  }>(response.text, 'practice challenge generation');
}

export async function evaluatePracticeAnswer(params: {
  topic: string;
  conceptName: string;
  mode: string;
  scenarioContext: string;
  promptQuestion: string;
  userAnswer: string;
}): Promise<{
  score: number;
  passed: boolean;
  accuracy: number;
  reasoning: number;
  application: number;
  feedback: string;
}> {
  const ai = getAiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Strictly evaluate this Practice Lab answer.
Topic: ${params.topic}
Concept: ${params.conceptName}
Mode: ${params.mode}
Scenario: ${params.scenarioContext}
Question: ${params.promptQuestion}
Learner Answer: ${params.userAnswer}

Score honestly (0-100) across accuracy, reasoning, and application. Set passed = true only if score >= 70. Provide specific, constructive feedback pointing out what was nailed and any remaining misconception.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            passed: { type: Type.BOOLEAN },
            accuracy: { type: Type.INTEGER },
            reasoning: { type: Type.INTEGER },
            application: { type: Type.INTEGER },
            feedback: { type: Type.STRING },
          },
          required: ['score', 'passed', 'accuracy', 'reasoning', 'application', 'feedback'],
        },
      },
    })
  );

  return parseAgentJson<{
    score: number;
    passed: boolean;
    accuracy: number;
    reasoning: number;
    application: number;
    feedback: string;
  }>(response.text, 'practice answer evaluation');
}
