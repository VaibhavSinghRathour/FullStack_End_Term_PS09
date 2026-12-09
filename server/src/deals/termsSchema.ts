import { z } from 'zod';
import { DEAL_TYPES } from './dealRules.js';

const percent = z.number().min(0).max(100);

/**
 * Raw (untrusted) deal terms as proposed by Gemini or typed by the founder. Percentages are plain
 * numbers (12.5 = 12.5%); the server converts them to basis points. Fields that do not apply to a
 * deal type must be omitted/null.
 */
export const termFields = {
  amountRupees: z.number().int(),
  equityPercent: percent.nullish(),
  equityAmountRupees: z.number().int().nullish(),
  interestRatePercent: percent.nullish(),
  termMonths: z.number().int().nullish(),
  royaltyPercent: percent.nullish(),
};

export const proposedTermsSchema = z.strictObject({ type: z.enum(DEAL_TYPES), ...termFields });
export type ProposedTerms = z.infer<typeof proposedTermsSchema>;

/** A founder counteroffer keeps the offer's deal type, so the type is not part of the input. */
export const counterInputSchema = z.strictObject(termFields);
export type CounterInput = z.infer<typeof counterInputSchema>;

/** Founder-facing text. It must not talk about the investor's budget (that is private). */
const explanation = z
  .string()
  .trim()
  .min(5)
  .max(300)
  .refine(
    (text) => !/budget|bankroll|fund size|how much (money )?i have/i.test(text),
    'mentions private limits',
  );

export const offerDecisionSchema = z.strictObject({
  decision: z.enum(['OFFER', 'PASS']),
  explanation,
  terms: proposedTermsSchema.nullish(),
});
export type OfferDecision = z.infer<typeof offerDecisionSchema>;

export const counterResponseSchema = z.strictObject({
  decision: z.enum(['ACCEPT', 'REJECT']),
  message: explanation,
});
export type CounterResponse = z.infer<typeof counterResponseSchema>;
