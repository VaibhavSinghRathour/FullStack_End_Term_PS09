import { z } from 'zod';

const investorId = z.enum(['aanya', 'marcus', 'kenji', 'eleanor', 'camila']);
export const DEAL_TYPES = ['EQUITY', 'DEBT', 'ROYALTY', 'MIXED'] as const;
export type DealType = (typeof DEAL_TYPES)[number];

const nullableInt = z.number().int().nullable();

/** Terms as served by the API. Every derived figure was calculated by the server (dealMath). */
export const termsSchema = z.object({
  type: z.enum(DEAL_TYPES),
  amountRupees: z.number().int(),
  equityBp: nullableInt,
  equityAmountRupees: nullableInt,
  debtAmountRupees: nullableInt,
  interestBp: nullableInt,
  termMonths: nullableInt,
  royaltyBp: nullableInt,
  derived: z.object({
    impliedValuationRupees: nullableInt,
    founderRetainsBp: nullableInt,
    interestRupees: nullableInt,
    totalRepaymentRupees: nullableInt,
    monthlyInstallmentRupees: nullableInt,
    royaltyCapRupees: nullableInt,
    estimatedMonthlyRoyaltyRupees: nullableInt,
  }),
});
export type Terms = z.infer<typeof termsSchema>;

export const offerSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  investorId,
  status: z.enum(['OPEN', 'ACCEPTED', 'REJECTED', 'CLOSED', 'PASSED']),
  explanation: z.string(),
  terms: termsSchema.nullable(),
  agreedVia: z.enum(['OFFER', 'COUNTER']).nullable(),
  counters: z.array(
    z.object({
      id: z.string(),
      terms: termsSchema,
      outcome: z.enum(['ACCEPTED', 'REJECTED']),
      response: z.string(),
      createdAt: z.string(),
    }),
  ),
  countersUsed: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Offer = z.infer<typeof offerSchema>;

export const negotiationSchema = z.object({
  status: z.enum(['PITCH_NOT_FINISHED', 'NOT_STARTED', 'NEGOTIATING', 'DEAL', 'NO_DEAL']),
  offersReady: z.boolean(),
  limits: z.object({ maxCounters: z.number().int() }),
  deal: offerSchema.nullable(),
  offers: z.array(offerSchema),
});
export type Negotiation = z.infer<typeof negotiationSchema>;

export const DEAL_TYPE_LABELS: Record<DealType, string> = {
  EQUITY: 'Equity',
  DEBT: 'Debt (loan)',
  ROYALTY: 'Royalty',
  MIXED: 'Mixed (equity + debt)',
};
