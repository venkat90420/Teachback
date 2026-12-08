import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq } from 'drizzle-orm';
import { closePool, db } from './src/db/index.ts';
import {
  conceptEdges,
  concepts,
  learningSessions,
  practiceAttempts,
  sessionMessages,
} from './src/db/schema.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  evaluatePracticeAnswer,
  evaluateTeachingTurn,
  generatePracticeChallenge,
  generateRecoveryLesson,
  initializeCurriculumFromInput,
} from './server/ai-agent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getClientErrorMessage(error: unknown, fallback: string): string {
  if (isProduction) {
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Get current user's dashboard overview + all sessions + recent practice attempts
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sessions = await db
      .select()
      .from(learningSessions)
      .where(eq(learningSessions.userId, userId))
      .orderBy(desc(learningSessions.updatedAt));

    const allConcepts =
      sessions.length > 0
        ? await db.query.concepts.findMany({
          where: (c, { inArray }) =>
            inArray(
              c.sessionId,
              sessions.map((s) => s.id)
            ),
        })
        : [];

    const attempts = await db
      .select()
      .from(practiceAttempts)
      .where(eq(practiceAttempts.userId, userId))
      .orderBy(desc(practiceAttempts.createdAt))
      .limit(20);

    res.json({
      sessions,
      concepts: allConcepts,
      practiceAttempts: attempts,
    });
  } catch (error) {
    console.error('Dashboard fetch error:', error);
    res.status(500).json({ error: 'Unable to load dashboard data. Please try again.' });
  }
});

// Create a new TeachBack session (topic, PDF upload, text notes, or CNN Demo Mode)
app.post('/api/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const { topic, pdfBase64, textContent, fileName, isDemo, maxTurns } = req.body ?? {};

    const cleanTopic = typeof topic === 'string' ? topic.trim() : '';
    const cleanText = typeof textContent === 'string' ? textContent.trim() : '';
    const cleanPdf = typeof pdfBase64 === 'string' ? pdfBase64.trim() : '';
    const cleanFileName = typeof fileName === 'string' ? fileName.trim().slice(0, 140) : undefined;
    const demoFlag = Boolean(isDemo);
    const parsedMaxTurns = Math.min(Math.max(Number(maxTurns) || 8, 4), 15);

    if (!demoFlag && !cleanTopic && !cleanPdf && !cleanText) {
      return res.status(400).json({
        error: 'Please enter a topic or upload a PDF/notes file to start a session.',
      });
    }

    if (cleanPdf && cleanPdf.length > 14_000_000) {
      return res.status(400).json({
        error: 'PDF file exceeds the 10 MB upload limit.',
      });
    }

    const curriculum = await initializeCurriculumFromInput({
      topic: cleanTopic || (demoFlag ? 'Convolutional Neural Networks (CNNs)' : 'Study Material'),
      pdfBase64: cleanPdf || undefined,
      textContent: cleanText || undefined,
      fileName: cleanFileName,
      isDemo: demoFlag,
    });

    const sourceType = demoFlag ? 'demo_cnn' : cleanPdf ? 'pdf' : 'topic';

    const [createdSession] = await db
      .insert(learningSessions)
      .values({
        userId,
        title: curriculum.title,
        topic: curriculum.topic,
        sourceType,
        sourceFilename: cleanFileName ?? null,
        sourceSummary: curriculum.sourceSummary,
        isDemo: demoFlag,
        status: 'active',
        difficultyLevel: 'foundational',
        currentStage: 'question',
        turnCount: 0,
        maxTurns: parsedMaxTurns,
        initialScore: null,
        currentScore: 0,
        strengths: [],
        weaknesses: [],
        recommendations: [],
      })
      .returning();

    const conceptRows = curriculum.concepts.map((c, idx) => ({
      sessionId: createdSession.id,
      nodeKey: c.nodeKey || `node_${idx + 1}`,
      name: c.name,
      description: c.description,
      tier: Math.min(Math.max(Number(c.tier) || 1, 1), 3),
      status: 'unassessed',
      masteryScore: 0,
      detectedGaps: [],
      misconceptions: [],
      evidence: null,
      positionX: Number.isFinite(c.positionX) ? c.positionX : (idx % 3) * 320 + 60,
      positionY: Number.isFinite(c.positionY) ? c.positionY : Math.floor(idx / 3) * 200 + 60,
    }));

    const insertedConcepts = await db.insert(concepts).values(conceptRows).returning();

    const validKeys = new Set(insertedConcepts.map((c) => c.nodeKey));
    const edgeRows = curriculum.edges
      .filter((e) => validKeys.has(e.sourceKey) && validKeys.has(e.targetKey))
      .map((e) => ({
        sessionId: createdSession.id,
        sourceKey: e.sourceKey,
        targetKey: e.targetKey,
        label: e.label || 'leads to',
      }));

    const insertedEdges =
      edgeRows.length > 0 ? await db.insert(conceptEdges).values(edgeRows).returning() : [];

    const [openingMessage] = await db
      .insert(sessionMessages)
      .values({
        sessionId: createdSession.id,
        role: 'ai_student',
        content: curriculum.openingQuestion,
        turnNumber: 0,
        diagnostics: {
          workflowStages: ['observe', 'question'],
          actionType: 'follow_up_question',
          difficultyLevel: 'foundational',
          targetConceptName: insertedConcepts[0]?.name ?? curriculum.topic,
        },
      })
      .returning();

    res.status(201).json({
      session: createdSession,
      concepts: insertedConcepts,
      edges: insertedEdges,
      messages: [openingMessage],
    });
  } catch (error: unknown) {
    console.error('Create session error:', error);
    res.status(500).json({ error: getClientErrorMessage(error, 'Failed to initialize session.') });
  }
});

// Get full details of a single session
app.get('/api/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const [session] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, sessionId), eq(learningSessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const sessionConcepts = await db
      .select()
      .from(concepts)
      .where(eq(concepts.sessionId, sessionId))
      .orderBy(concepts.tier, concepts.id);

    const edges = await db
      .select()
      .from(conceptEdges)
      .where(eq(conceptEdges.sessionId, sessionId));

    const messages = await db
      .select()
      .from(sessionMessages)
      .where(eq(sessionMessages.sessionId, sessionId))
      .orderBy(sessionMessages.id);

    res.json({
      session,
      concepts: sessionConcepts,
      edges,
      messages,
    });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({ error: 'Failed to load session.' });
  }
});

// Delete a session
app.delete('/api/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const deleted = await db
      .delete(learningSessions)
      .where(and(eq(learningSessions.id, sessionId), eq(learningSessions.userId, userId)))
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    res.json({ deletedId: sessionId });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({ error: 'Failed to delete session.' });
  }
});

// Submit a teaching explanation in a session -> autonomous AI evaluation loop
app.post('/api/sessions/:id/teach', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const { explanation, focusConceptKey } = req.body ?? {};
    const cleanExplanation = typeof explanation === 'string' ? explanation.trim() : '';
    if (!cleanExplanation || cleanExplanation.length < 2) {
      return res.status(400).json({ error: 'Please write an explanation to teach the AI student.' });
    }

    const [session] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, sessionId), eq(learningSessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const currentConcepts = await db
      .select()
      .from(concepts)
      .where(eq(concepts.sessionId, sessionId))
      .orderBy(concepts.tier, concepts.id);

    const recentMessages = await db
      .select()
      .from(sessionMessages)
      .where(eq(sessionMessages.sessionId, sessionId))
      .orderBy(sessionMessages.id);

    const nextTurn = session.turnCount + 1;

    // Persist student's teaching message
    const [studentMsg] = await db
      .insert(sessionMessages)
      .values({
        sessionId,
        role: 'student',
        content: cleanExplanation,
        turnNumber: nextTurn,
      })
      .returning();

    // Run Gemini Autonomous Pedagogical Loop
    const evalResult = await evaluateTeachingTurn({
      topic: session.topic,
      sourceSummary: session.sourceSummary || session.topic,
      difficultyLevel: session.difficultyLevel,
      turnCount: session.turnCount,
      maxTurns: session.maxTurns,
      concepts: currentConcepts.map((c) => ({
        nodeKey: c.nodeKey,
        name: c.name,
        description: c.description,
        tier: c.tier,
        status: c.status,
        masteryScore: c.masteryScore,
        detectedGaps: c.detectedGaps ?? [],
        misconceptions: c.misconceptions ?? [],
      })),
      recentMessages: recentMessages.map((m) => ({ role: m.role, content: m.content })),
      studentExplanation: cleanExplanation,
      focusConceptKey: typeof focusConceptKey === 'string' ? focusConceptKey : undefined,
    });

    // Apply concept updates to PostgreSQL
    for (const upd of evalResult.conceptUpdates) {
      const target = currentConcepts.find((c) => c.nodeKey === upd.nodeKey);
      if (target) {
        const clampedScore = Math.min(Math.max(Math.round(upd.masteryScore), 0), 100);
        const derivedStatus =
          clampedScore >= 80 ? 'mastered' : clampedScore >= 45 ? 'partial' : 'weak';
        await db
          .update(concepts)
          .set({
            masteryScore: clampedScore,
            status: derivedStatus,
            evidence: upd.evidence,
            detectedGaps: upd.detectedGaps,
            misconceptions: upd.misconceptions,
            updatedAt: new Date(),
          })
          .where(eq(concepts.id, target.id));
      }
    }

    const updatedConcepts = await db
      .select()
      .from(concepts)
      .where(eq(concepts.sessionId, sessionId))
      .orderBy(concepts.tier, concepts.id);

    // Compute genuine understanding score from assessed concepts + turn accuracy
    const assessed = updatedConcepts.filter((c) => c.status !== 'unassessed');
    const turnScore = Math.round(
      evalResult.accuracy * 0.45 + evalResult.clarity * 0.25 + evalResult.depth * 0.3
    );
    const conceptAvg =
      assessed.length > 0
        ? Math.round(
          updatedConcepts.reduce((acc, c) => acc + c.masteryScore, 0) /
          updatedConcepts.length
        )
        : turnScore;

    const newCurrentScore =
      assessed.length > 0 ? Math.round(conceptAvg * 0.7 + turnScore * 0.3) : turnScore;
    const newInitialScore = session.initialScore === null ? turnScore : session.initialScore;

    const isComplete = evalResult.sessionComplete || nextTurn >= session.maxTurns;
    const allStrong =
      updatedConcepts.length > 0 && updatedConcepts.every((c) => c.masteryScore >= 75);
    const nextStatus = isComplete
      ? allStrong || newCurrentScore >= 80
        ? 'verified'
        : 'limit_reached'
      : 'active';

    const validStage =
      evalResult.workflowStages[evalResult.workflowStages.length - 1] || 'update_memory';

    const [updatedSession] = await db
      .update(learningSessions)
      .set({
        turnCount: nextTurn,
        initialScore: newInitialScore,
        currentScore: newCurrentScore,
        difficultyLevel: ['foundational', 'intermediate', 'advanced'].includes(
          evalResult.nextDifficulty
        )
          ? evalResult.nextDifficulty
          : session.difficultyLevel,
        currentStage: validStage,
        status: nextStatus,
        strengths: evalResult.strengths,
        weaknesses: evalResult.weaknesses,
        recommendations: evalResult.recommendations,
        updatedAt: new Date(),
      })
      .where(eq(learningSessions.id, sessionId))
      .returning();

    const [aiMsg] = await db
      .insert(sessionMessages)
      .values({
        sessionId,
        role: 'ai_student',
        content: evalResult.aiStudentReply,
        turnNumber: nextTurn,
        diagnostics: {
          accuracy: evalResult.accuracy,
          clarity: evalResult.clarity,
          depth: evalResult.depth,
          overallScore: turnScore,
          workflowStages: evalResult.workflowStages,
          actionType: evalResult.actionType,
          difficultyLevel: evalResult.nextDifficulty,
          missingFundamentals: evalResult.missingFundamentals,
          incorrectClaims: evalResult.incorrectClaims,
          misconceptionsDetected: evalResult.misconceptionsDetected,
          recoveryLesson: evalResult.recoveryLesson,
          targetConceptName: evalResult.targetConceptName,
        },
      })
      .returning();

    res.json({
      session: updatedSession,
      concepts: updatedConcepts,
      studentMessage: studentMsg,
      aiMessage: aiMsg,
    });
  } catch (error: unknown) {
    console.error('Teach turn error:', error);
    res.status(500).json({ error: getClientErrorMessage(error, 'Failed to evaluate explanation.') });
  }
});

// Generate a personalized recovery micro-lesson for a specific concept
app.post('/api/sessions/:id/recover', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const { nodeKey } = req.body ?? {};

    const [session] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, sessionId), eq(learningSessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const sessionConcepts = await db
      .select()
      .from(concepts)
      .where(eq(concepts.sessionId, sessionId));

    const target =
      sessionConcepts.find((c) => c.nodeKey === nodeKey) ||
      sessionConcepts.find((c) => c.status === 'weak' || c.status === 'partial') ||
      sessionConcepts[0];

    if (!target) {
      return res.status(404).json({ error: 'No concepts available for recovery.' });
    }

    const recovery = await generateRecoveryLesson({
      topic: session.topic,
      conceptName: target.name,
      description: target.description,
      detectedGaps: target.detectedGaps ?? [],
      misconceptions: target.misconceptions ?? [],
    });

    const [aiMsg] = await db
      .insert(sessionMessages)
      .values({
        sessionId,
        role: 'ai_student',
        content: recovery.reassessmentQuestion,
        turnNumber: session.turnCount,
        diagnostics: {
          workflowStages: ['guide', 'reassess'],
          actionType: 'recovery_guidance',
          difficultyLevel: session.difficultyLevel,
          targetConceptName: target.name,
          recoveryLesson: {
            analogy: recovery.analogy,
            microLesson: recovery.microLesson,
            hint: recovery.hint,
          },
        },
      })
      .returning();

    res.json({
      message: aiMsg,
      concept: target,
    });
  } catch (error: unknown) {
    console.error('Recovery generation error:', error);
    res.status(500).json({ error: getClientErrorMessage(error, 'Failed to generate recovery guidance.') });
  }
});

// Practice Lab: Generate a Misconception Challenger or Practical Verification scenario
app.post('/api/practice/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const { sessionId, conceptName, topic, mode } = req.body ?? {};

    const cleanMode =
      mode === 'misconception_challenge' ? 'misconception_challenge' : 'practical_verification';

    let resolvedTopic = typeof topic === 'string' && topic.trim() ? topic.trim() : 'Convolutional Neural Networks (CNNs)';
    let resolvedConcept = typeof conceptName === 'string' && conceptName.trim() ? conceptName.trim() : 'Convolution & Spatial Weight Sharing';
    let gaps: string[] = [];
    let verifiedSessionId: number | null = null;

    if (sessionId !== undefined && sessionId !== null && sessionId !== '') {
      const parsedSessionId = Number(sessionId);
      if (!Number.isInteger(parsedSessionId) || parsedSessionId <= 0) {
        return res.status(400).json({ error: 'Invalid session ID.' });
      }
      const [session] = await db
        .select()
        .from(learningSessions)
        .where(and(eq(learningSessions.id, parsedSessionId), eq(learningSessions.userId, userId)));
      if (session) {
        verifiedSessionId = session.id;
        resolvedTopic = session.topic;
        const sessionConcepts = await db
          .select()
          .from(concepts)
          .where(eq(concepts.sessionId, session.id));
        const chosen =
          sessionConcepts.find((c) => c.name === conceptName) ||
          sessionConcepts.find((c) => c.status === 'weak' || c.status === 'partial') ||
          sessionConcepts[0];
        if (chosen) {
          resolvedConcept = chosen.name;
          gaps = [...(chosen.detectedGaps ?? []), ...(chosen.misconceptions ?? [])];
        }
      }
    }

    const generated = await generatePracticeChallenge({
      topic: resolvedTopic,
      conceptName: resolvedConcept,
      mode: cleanMode,
      detectedGaps: gaps,
    });

    const [attempt] = await db
      .insert(practiceAttempts)
      .values({
        userId,
        sessionId: verifiedSessionId,
        conceptName: resolvedConcept,
        mode: cleanMode,
        topic: resolvedTopic,
        scenarioContext: generated.scenarioContext,
        promptQuestion: generated.promptQuestion,
      })
      .returning();

    res.status(201).json({ attempt });
  } catch (error: unknown) {
    console.error('Practice generate error:', error);
    res.status(500).json({ error: getClientErrorMessage(error, 'Failed to generate practice challenge.') });
  }
});

// Practice Lab: Evaluate an answer and update concept mastery if linked to a session
app.post('/api/practice/evaluate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const { attemptId, userAnswer } = req.body ?? {};
    const parsedAttemptId = Number(attemptId);
    if (!Number.isInteger(parsedAttemptId) || parsedAttemptId <= 0) {
      return res.status(400).json({ error: 'Invalid practice attempt ID.' });
    }
    const cleanAnswer = typeof userAnswer === 'string' ? userAnswer.trim() : '';

    if (!cleanAnswer || cleanAnswer.length < 3) {
      return res.status(400).json({ error: 'Please provide an answer before submitting.' });
    }

    const [attempt] = await db
      .select()
      .from(practiceAttempts)
      .where(
        and(eq(practiceAttempts.id, parsedAttemptId), eq(practiceAttempts.userId, userId))
      );

    if (!attempt) {
      return res.status(404).json({ error: 'Practice challenge not found.' });
    }

    const evaluation = await evaluatePracticeAnswer({
      topic: attempt.topic,
      conceptName: attempt.conceptName,
      mode: attempt.mode,
      scenarioContext: attempt.scenarioContext || '',
      promptQuestion: attempt.promptQuestion,
      userAnswer: cleanAnswer,
    });

    const clampedScore = Math.min(Math.max(Math.round(evaluation.score), 0), 100);

    const [updatedAttempt] = await db
      .update(practiceAttempts)
      .set({
        userAnswer: cleanAnswer,
        score: clampedScore,
        passed: evaluation.passed,
        feedback: evaluation.feedback,
        rubricBreakdown: {
          accuracy: evaluation.accuracy,
          reasoning: evaluation.reasoning,
          application: evaluation.application,
        },
      })
      .where(eq(practiceAttempts.id, attempt.id))
      .returning();

    // Update linked concept mastery in PostgreSQL when passed or assessed
    if (attempt.sessionId) {
      const sessionConcepts = await db
        .select()
        .from(concepts)
        .where(eq(concepts.sessionId, attempt.sessionId));

      const targetConcept = sessionConcepts.find((c) => c.name === attempt.conceptName);
      if (targetConcept) {
        const blendedScore = Math.round(
          targetConcept.status === 'unassessed'
            ? clampedScore
            : targetConcept.masteryScore * 0.4 + clampedScore * 0.6
        );
        const derivedStatus =
          blendedScore >= 80 ? 'mastered' : blendedScore >= 45 ? 'partial' : 'weak';

        await db
          .update(concepts)
          .set({
            masteryScore: blendedScore,
            status: derivedStatus,
            evidence: `Practice Lab (${attempt.mode === 'misconception_challenge' ? 'Misconception Challenge' : 'Practical Verification'}): ${clampedScore}%`,
            updatedAt: new Date(),
          })
          .where(eq(concepts.id, targetConcept.id));

        const refreshed = await db
          .select()
          .from(concepts)
          .where(eq(concepts.sessionId, attempt.sessionId));
        const newSessionScore = Math.round(
          refreshed.reduce((sum, c) => sum + c.masteryScore, 0) / Math.max(refreshed.length, 1)
        );
        await db
          .update(learningSessions)
          .set({
            currentScore: newSessionScore,
            updatedAt: new Date(),
          })
          .where(eq(learningSessions.id, attempt.sessionId));
      }
    }

    res.json({ attempt: updatedAttempt });
  } catch (error: unknown) {
    console.error('Practice evaluate error:', error);
    res.status(500).json({ error: getClientErrorMessage(error, 'Failed to evaluate practice answer.') });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (isProduction) {
    if (!process.env.GEMINI_API_KEY) {
      console.warn('Warning: GEMINI_API_KEY is not set; AI endpoints will fail until configured.');
    }
    if (!process.env.DATABASE_URL && (!process.env.SQL_HOST || !process.env.SQL_DB_NAME)) {
      console.warn('Warning: Database environment variables (DATABASE_URL or SQL_HOST/SQL_DB_NAME) are not set.');
    }
  }

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      throw new Error('Production build missing: dist/index.html not found. Run "npm run build" first.');
    }
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(indexPath);
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`TeachBack AI server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down TeachBack AI server...`);
    server.close(async () => {
      try {
        await closePool();
      } catch (err) {
        console.error('Error closing PostgreSQL pool:', err);
      } finally {
        process.exit(0);
      }
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
