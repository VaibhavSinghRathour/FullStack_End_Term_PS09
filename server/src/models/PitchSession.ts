import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import type { AnswerEvaluation } from '../ai/pitchSchemas.js';
import { ANSWER_MAX_CHARS, INVESTOR_IDS, type InvestorId } from '../pitch/pitchRules.js';

export const SESSION_STATUSES = ['IN_PROGRESS', 'COMPLETED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];
export const END_REASONS = ['ALL_QUESTIONS_ANSWERED', 'FOUNDER_ENDED'] as const;
export type EndReason = (typeof END_REASONS)[number];
export const EVALUATION_STATUSES = ['PENDING', 'DONE', 'FAILED'] as const;

export interface PitchTurn {
  _id: Types.ObjectId;
  round: number;
  investorId: InvestorId;
  question: string;
  topic: string;
  answer: string | null;
  askedAt: Date;
  answeredAt: Date | null;
  /** PRIVATE — never serialized to the founder. */
  evaluation: AnswerEvaluation | null;
  evaluationStatus: (typeof EVALUATION_STATUSES)[number];
}

export interface PitchSessionFields {
  founder: Types.ObjectId;
  startup: Types.ObjectId;
  startupName: string;
  /** Profile text frozen at start, used for prompts. PRIVATE (server-side only). */
  profileText: string;
  status: SessionStatus;
  endReason: EndReason | null;
  turns: Types.DocumentArray<PitchTurn>;
  /** PRIVATE running interest per investor, adjusted by the server from clamped AI proposals. */
  investorInterest: Record<InvestorId, number>;
  /** Set atomically (once) when the founder agrees a deal; guards against conflicting acceptances. */
  dealOfferId: Types.ObjectId | null;
  /** Optimistic-concurrency counter: every state change requires the version that was read. */
  version: number;
  aiUsage: { calls: number; inputTokens: number; outputTokens: number };
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const evaluationSchema = new Schema<AnswerEvaluation>(
  {
    score: { type: Number, required: true, min: 1, max: 10 },
    strengths: { type: [String], default: [] },
    concerns: { type: [String], default: [] },
    interestChange: { type: Number, required: true, min: -2, max: 2 },
    note: { type: String, default: '' },
  },
  { _id: false },
);

const turnSchema = new Schema<PitchTurn>({
  round: { type: Number, required: true, min: 1, max: 3 },
  investorId: { type: String, enum: INVESTOR_IDS, required: true },
  question: { type: String, required: true, maxlength: 500 },
  topic: { type: String, default: '', maxlength: 60 },
  answer: { type: String, default: null, maxlength: ANSWER_MAX_CHARS },
  askedAt: { type: Date, required: true },
  answeredAt: { type: Date, default: null },
  evaluation: { type: evaluationSchema, default: null },
  evaluationStatus: { type: String, enum: EVALUATION_STATUSES, default: 'PENDING' },
});

const zeroInterest = () =>
  Object.fromEntries(INVESTOR_IDS.map((id) => [id, 0])) as Record<InvestorId, number>;

const pitchSessionSchema = new Schema<PitchSessionFields>(
  {
    founder: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    startup: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, immutable: true },
    startupName: { type: String, required: true },
    profileText: { type: String, required: true },
    status: { type: String, enum: SESSION_STATUSES, required: true, default: 'IN_PROGRESS' },
    endReason: { type: String, enum: [...END_REASONS, null], default: null },
    turns: { type: [turnSchema], default: [] },
    investorInterest: { type: Schema.Types.Mixed, default: zeroInterest },
    dealOfferId: { type: Schema.Types.ObjectId, default: null },
    version: { type: Number, required: true, default: 0 },
    aiUsage: {
      calls: { type: Number, default: 0 },
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

pitchSessionSchema.index({ founder: 1, createdAt: -1 });
// At most one unfinished session per startup (also guards concurrent "start" requests).
pitchSessionSchema.index(
  { startup: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'IN_PROGRESS' },
    name: 'one_active_session_per_startup',
  },
);

export const PitchSession = model<PitchSessionFields>('PitchSession', pitchSessionSchema);
export type PitchSessionDocument = HydratedDocument<PitchSessionFields>;
