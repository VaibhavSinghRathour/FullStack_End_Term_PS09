import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import { MAX_RUPEES } from '../services/dealMath.js';
import {
  PROFITABILITY_STATUSES,
  STARTUP_STAGES,
  TEXT_FIELD_LIMITS,
  type ProfitabilityStatus,
  type StartupStage,
} from '../startups/startupFields.js';

export const PROFILE_STATUSES = ['INCOMPLETE', 'COMPLETE'] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];
export const STARTUP_SOURCES = ['MANUAL', 'PDF_EXTRACTION'] as const;

/** Safe metadata about the deck the profile was drafted from. The file itself is never stored. */
export interface PitchDeckMeta {
  deckId: string;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  textChars: number;
  extractionStatus: string;
  uploadedAt: Date;
}

export interface StartupFields {
  founder: Types.ObjectId;
  name: string;
  tagline: string | null;
  industry: string | null;
  description: string | null;
  problem: string | null;
  solution: string | null;
  product: string | null;
  targetCustomers: string | null;
  marketSize: string | null;
  competitors: string | null;
  uniqueValueProposition: string | null;
  businessModel: string | null;
  revenueModel: string | null;
  pricing: string | null;
  traction: string | null;
  fundingUsage: string | null;
  currentRevenueRupees: number | null;
  monthlyExpensesRupees: number | null;
  fundingRequirementRupees: number | null;
  proposedValuationRupees: number | null;
  profitabilityStatus: ProfitabilityStatus | null;
  stage: StartupStage | null;
  pitchDeck: PitchDeckMeta | null;
  source: (typeof STARTUP_SOURCES)[number];
  profileStatus: ProfileStatus;
  missingFields: string[];
  confirmedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const text = (maxlength: number) => ({ type: String, trim: true, maxlength, default: null });
const rupees = {
  type: Number,
  min: 0,
  max: MAX_RUPEES,
  default: null,
  validate: {
    validator: (v: number | null) => v === null || Number.isSafeInteger(v),
    message: 'must be whole rupees',
  },
};

const pitchDeckSchema = new Schema<PitchDeckMeta>(
  {
    deckId: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 120 },
    sizeBytes: { type: Number, required: true, min: 0 },
    pageCount: { type: Number, required: true, min: 0 },
    textChars: { type: Number, required: true, min: 0 },
    extractionStatus: { type: String, required: true },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false },
);

const startupSchema = new Schema<StartupFields>(
  {
    founder: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: TEXT_FIELD_LIMITS.name },
    tagline: text(TEXT_FIELD_LIMITS.tagline),
    industry: text(TEXT_FIELD_LIMITS.industry),
    description: text(TEXT_FIELD_LIMITS.description),
    problem: text(TEXT_FIELD_LIMITS.problem),
    solution: text(TEXT_FIELD_LIMITS.solution),
    product: text(TEXT_FIELD_LIMITS.product),
    targetCustomers: text(TEXT_FIELD_LIMITS.targetCustomers),
    marketSize: text(TEXT_FIELD_LIMITS.marketSize),
    competitors: text(TEXT_FIELD_LIMITS.competitors),
    uniqueValueProposition: text(TEXT_FIELD_LIMITS.uniqueValueProposition),
    businessModel: text(TEXT_FIELD_LIMITS.businessModel),
    revenueModel: text(TEXT_FIELD_LIMITS.revenueModel),
    pricing: text(TEXT_FIELD_LIMITS.pricing),
    traction: text(TEXT_FIELD_LIMITS.traction),
    fundingUsage: text(TEXT_FIELD_LIMITS.fundingUsage),
    currentRevenueRupees: rupees,
    monthlyExpensesRupees: rupees,
    fundingRequirementRupees: rupees,
    proposedValuationRupees: rupees,
    profitabilityStatus: { type: String, enum: [...PROFITABILITY_STATUSES, null], default: null },
    stage: { type: String, enum: [...STARTUP_STAGES, null], default: null },
    pitchDeck: { type: pitchDeckSchema, default: null },
    source: { type: String, enum: STARTUP_SOURCES, required: true, default: 'MANUAL' },
    profileStatus: { type: String, enum: PROFILE_STATUSES, required: true, default: 'INCOMPLETE' },
    missingFields: { type: [String], default: [] },
    confirmedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

startupSchema.index({ founder: 1, createdAt: -1 });

export const Startup = model<StartupFields>('Startup', startupSchema);
export type StartupDocument = HydratedDocument<StartupFields>;
