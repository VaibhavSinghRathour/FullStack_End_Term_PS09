import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import { DEAL_TYPES, type DealType } from '../deals/dealRules.js';
import { INVESTOR_IDS, type InvestorId } from '../pitch/pitchRules.js';

export const OFFER_STATUSES = ['OPEN', 'ACCEPTED', 'REJECTED', 'CLOSED', 'PASSED'] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export const COUNTER_OUTCOMES = ['ACCEPTED', 'REJECTED'] as const;

export interface TermsFields {
  type: DealType;
  amountRupees: number;
  equityBp: number | null;
  equityAmountRupees: number | null;
  debtAmountRupees: number | null;
  interestBp: number | null;
  termMonths: number | null;
  royaltyBp: number | null;
}

export interface CounterFields {
  _id: Types.ObjectId;
  terms: TermsFields;
  outcome: (typeof COUNTER_OUTCOMES)[number];
  /** The investor's founder-facing reply. */
  response: string;
  createdAt: Date;
}

export interface OfferFields {
  session: Types.ObjectId;
  startup: Types.ObjectId;
  founder: Types.ObjectId;
  investorId: InvestorId;
  /** OPEN = awaiting the founder; PASSED = the investor chose not to offer. */
  status: OfferStatus;
  /** Founder-facing explanation (or pass reason). */
  explanation: string;
  /** Null for PASSED. After an accepted counter, these are the agreed (countered) terms. */
  terms: TermsFields | null;
  agreedVia: 'OFFER' | 'COUNTER' | null;
  counters: Types.DocumentArray<CounterFields>;
  /** Snapshots taken when the offers were made, so validation does not depend on later edits. */
  askRupees: number;
  annualRevenueRupees: number | null;
  version: number;
  aiUsage: { calls: number; inputTokens: number; outputTokens: number };
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const intOrNull = {
  type: Number,
  default: null,
  validate: {
    validator: (v: number | null) => v === null || Number.isSafeInteger(v),
    message: 'must be an integer',
  },
};

const termsSchema = new Schema<TermsFields>(
  {
    type: { type: String, enum: DEAL_TYPES, required: true },
    amountRupees: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    equityBp: intOrNull,
    equityAmountRupees: intOrNull,
    debtAmountRupees: intOrNull,
    interestBp: intOrNull,
    termMonths: intOrNull,
    royaltyBp: intOrNull,
  },
  { _id: false },
);

const counterSchema = new Schema<CounterFields>({
  terms: { type: termsSchema, required: true },
  outcome: { type: String, enum: COUNTER_OUTCOMES, required: true },
  response: { type: String, default: '', maxlength: 300 },
  createdAt: { type: Date, required: true },
});

const offerSchema = new Schema<OfferFields>(
  {
    session: { type: Schema.Types.ObjectId, ref: 'PitchSession', required: true, immutable: true },
    startup: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, immutable: true },
    founder: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    investorId: { type: String, enum: INVESTOR_IDS, required: true, immutable: true },
    status: { type: String, enum: OFFER_STATUSES, required: true },
    explanation: { type: String, required: true, maxlength: 300 },
    terms: { type: termsSchema, default: null },
    agreedVia: { type: String, enum: ['OFFER', 'COUNTER', null], default: null },
    counters: { type: [counterSchema], default: [] },
    askRupees: { type: Number, required: true, min: 0 },
    annualRevenueRupees: { type: Number, default: null },
    version: { type: Number, required: true, default: 0 },
    aiUsage: {
      calls: { type: Number, default: 0 },
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
    },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// One decision per investor per pitch: prevents duplicate offers, even under concurrent requests.
offerSchema.index({ session: 1, investorId: 1 }, { unique: true });
offerSchema.index({ founder: 1, session: 1 });

export const Offer = model<OfferFields>('Offer', offerSchema);
export type OfferDocument = HydratedDocument<OfferFields>;
