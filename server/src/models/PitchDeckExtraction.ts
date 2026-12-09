import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export const EXTRACTION_STATUSES = ['EXTRACTED', 'NO_TEXT', 'AI_FAILED'] as const;
export type ExtractionStatus = (typeof EXTRACTION_STATUSES)[number];

export const AI_FAILURE_CODES = [
  'AI_NOT_CONFIGURED',
  'AI_RATE_LIMITED',
  'AI_TIMEOUT',
  'AI_AUTH',
  'AI_INVALID_RESPONSE',
  'AI_ERROR',
] as const;
export type AiFailureCode = (typeof AI_FAILURE_CODES)[number];

/** Drafts expire automatically; they are only ever a starting point for the founder's review. */
export const EXTRACTION_TTL_MS = 24 * 60 * 60 * 1000;

export interface PitchDeckExtractionFields {
  owner: Types.ObjectId;
  deck: {
    deckId: string;
    originalName: string;
    sizeBytes: number;
    pageCount: number;
    textChars: number;
    truncated: boolean;
  };
  status: ExtractionStatus;
  failureCode: AiFailureCode | null;
  /** Zod-validated AI draft (see ai/extractionDraft.ts). Null unless status is EXTRACTED. */
  draft: unknown;
  warnings: string[];
  aiModel: string | null;
  usage: { inputTokens: number | null; outputTokens: number | null };
  consumedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const extractionSchema = new Schema<PitchDeckExtractionFields>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    deck: {
      deckId: { type: String, required: true },
      originalName: { type: String, required: true, maxlength: 120 },
      sizeBytes: { type: Number, required: true, min: 0 },
      pageCount: { type: Number, required: true, min: 0 },
      textChars: { type: Number, required: true, min: 0 },
      truncated: { type: Boolean, required: true },
    },
    status: { type: String, enum: EXTRACTION_STATUSES, required: true },
    failureCode: { type: String, enum: [...AI_FAILURE_CODES, null], default: null },
    draft: { type: Schema.Types.Mixed, default: null },
    warnings: { type: [String], default: [] },
    aiModel: { type: String, default: null },
    usage: {
      inputTokens: { type: Number, default: null },
      outputTokens: { type: Number, default: null },
    },
    consumedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

extractionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // MongoDB TTL cleanup
extractionSchema.index({ owner: 1, createdAt: -1 });

export const PitchDeckExtraction = model<PitchDeckExtractionFields>('PitchDeckExtraction', extractionSchema);
export type PitchDeckExtractionDocument = HydratedDocument<PitchDeckExtractionFields>;
