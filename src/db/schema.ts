import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const learningSessions = pgTable('learning_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  topic: text('topic').notNull(),
  sourceType: text('source_type').notNull().default('topic'), // 'topic' | 'pdf' | 'demo_cnn'
  sourceFilename: text('source_filename'),
  sourceSummary: text('source_summary'),
  isDemo: boolean('is_demo').notNull().default(false),
  status: text('status').notNull().default('active'), // 'active' | 'verified' | 'limit_reached'
  difficultyLevel: text('difficulty_level').notNull().default('foundational'), // 'foundational' | 'intermediate' | 'advanced'
  currentStage: text('current_stage').notNull().default('observe'), // observe | analyse | detect_gaps | question | guide | reassess | verify | update_memory
  turnCount: integer('turn_count').notNull().default(0),
  maxTurns: integer('max_turns').notNull().default(8),
  initialScore: integer('initial_score'),
  currentScore: integer('current_score').notNull().default(0),
  strengths: jsonb('strengths').$type<string[]>().notNull().default([]),
  weaknesses: jsonb('weaknesses').$type<string[]>().notNull().default([]),
  recommendations: jsonb('recommendations').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const concepts = pgTable('concepts', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => learningSessions.id, { onDelete: 'cascade' })
    .notNull(),
  nodeKey: text('node_key').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  tier: integer('tier').notNull().default(1), // 1 = fundamental, 2 = core, 3 = applied
  status: text('status').notNull().default('unassessed'), // 'unassessed' | 'weak' | 'partial' | 'mastered'
  masteryScore: integer('mastery_score').notNull().default(0),
  detectedGaps: jsonb('detected_gaps').$type<string[]>().notNull().default([]),
  misconceptions: jsonb('misconceptions').$type<string[]>().notNull().default([]),
  evidence: text('evidence'),
  positionX: integer('position_x').notNull().default(0),
  positionY: integer('position_y').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conceptEdges = pgTable('concept_edges', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => learningSessions.id, { onDelete: 'cascade' })
    .notNull(),
  sourceKey: text('source_key').notNull(),
  targetKey: text('target_key').notNull(),
  label: text('label'),
});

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

export const sessionMessages = pgTable('session_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => learningSessions.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'student' | 'ai_student'
  content: text('content').notNull(),
  turnNumber: integer('turn_number').notNull().default(0),
  diagnostics: jsonb('diagnostics').$type<MessageDiagnostics>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const practiceAttempts = pgTable('practice_attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sessionId: integer('session_id').references(() => learningSessions.id, {
    onDelete: 'set null',
  }),
  conceptName: text('concept_name').notNull(),
  mode: text('mode').notNull(), // 'misconception_challenge' | 'practical_verification'
  topic: text('topic').notNull(),
  promptQuestion: text('prompt_question').notNull(),
  scenarioContext: text('scenario_context'),
  userAnswer: text('user_answer'),
  score: integer('score'),
  passed: boolean('passed'),
  feedback: text('feedback'),
  rubricBreakdown: jsonb('rubric_breakdown').$type<{
    accuracy: number;
    reasoning: number;
    application: number;
  }>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(learningSessions),
  practiceAttempts: many(practiceAttempts),
}));

export const learningSessionsRelations = relations(
  learningSessions,
  ({ one, many }) => ({
    user: one(users, {
      fields: [learningSessions.userId],
      references: [users.id],
    }),
    concepts: many(concepts),
    edges: many(conceptEdges),
    messages: many(sessionMessages),
    practiceAttempts: many(practiceAttempts),
  })
);

export const conceptsRelations = relations(concepts, ({ one }) => ({
  session: one(learningSessions, {
    fields: [concepts.sessionId],
    references: [learningSessions.id],
  }),
}));

export const conceptEdgesRelations = relations(conceptEdges, ({ one }) => ({
  session: one(learningSessions, {
    fields: [conceptEdges.sessionId],
    references: [learningSessions.id],
  }),
}));

export const sessionMessagesRelations = relations(sessionMessages, ({ one }) => ({
  session: one(learningSessions, {
    fields: [sessionMessages.sessionId],
    references: [learningSessions.id],
  }),
}));

export const practiceAttemptsRelations = relations(practiceAttempts, ({ one }) => ({
  user: one(users, {
    fields: [practiceAttempts.userId],
    references: [users.id],
  }),
  session: one(learningSessions, {
    fields: [practiceAttempts.sessionId],
    references: [learningSessions.id],
  }),
}));
