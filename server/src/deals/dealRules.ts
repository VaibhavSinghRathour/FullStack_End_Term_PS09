import type { InvestorId } from '../pitch/pitchRules.js';

/**
 * Server-enforced bounds for investor offers and counteroffers.
 * Gemini only proposes terms inside these limits; the server validates and computes all derived figures.
 */

/** Supported deal structures for offers and counteroffers. */
export const DEAL_TYPES = ['EQUITY', 'DEBT', 'ROYALTY', 'MIXED'] as const;
export type DealType = (typeof DEAL_TYPES)[number];

/** An offer must fund at least this share of the founder's ask, and never more than the ask. */
export const MIN_FUNDING_PERCENT_OF_ASK = 25;

/** Allowed equity stake range in basis points (`100` = `1%`, `4900` = `49%`). */
export const EQUITY_BP = { min: 100, max: 4_900 } as const;
/** Allowed annual simple-interest range in basis points (`1%` – `36%`). */
export const INTEREST_BP = { min: 100, max: 3_600 } as const;
/** Allowed revenue royalty range in basis points (`1%` – `20%`). */
export const ROYALTY_BP = { min: 100, max: 2_000 } as const;
/** Allowed debt repayment duration in months (`6` – `120`). */
export const DEBT_TERM_MONTHS = { min: 6, max: 120 } as const;
/** Allowed royalty duration in months (`12` – `120`). */
export const ROYALTY_TERM_MONTHS = { min: 12, max: 120 } as const;
/** Each part of a mixed deal must be at least this share of the total. */
export const MIXED_MIN_PART_PERCENT = 10;

/** The founder may counter an offer at most this many times. */
export const MAX_COUNTERS_PER_OFFER = 2;
/** Investors whose private average score is below this do not make offers (no AI call). */
export const MIN_AVERAGE_SCORE_TO_OFFER = 4;

/**
 * PRIVATE per-pitch investment budgets in whole rupees. Never sent to the browser and never
 * included in an error message.
 */
export const INVESTOR_BUDGET_RUPEES: Record<InvestorId, number> = {
  aanya: 15_000_000, // ₹1.5 crore
  marcus: 100_000_000, // ₹10 crore
  kenji: 30_000_000, // ₹3 crore
  eleanor: 50_000_000, // ₹5 crore
  camila: 20_000_000, // ₹2 crore
};
