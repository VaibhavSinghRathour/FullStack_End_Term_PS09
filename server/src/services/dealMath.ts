/**
 * THE authoritative module for financial numbers (rules.md #2).
 *
 * All money is integer rupees. Neither Gemini nor the frontend computes financial values: the AI only
 * reports what a document says (amount + unit + currency), and this module converts and derives.
 */

/** Upper bound for any rupee amount we accept: ₹10 lakh crore (10^13). */
export const MAX_RUPEES = 10_000_000_000_000;

export const AMOUNT_UNITS = ['rupees', 'thousand', 'lakh', 'crore', 'million', 'billion'] as const;
export type AmountUnit = (typeof AMOUNT_UNITS)[number];

const UNIT_MULTIPLIER: Record<AmountUnit, number> = {
  rupees: 1,
  thousand: 1_000,
  lakh: 100_000,
  crore: 10_000_000,
  million: 1_000_000,
  billion: 1_000_000_000,
};

/**
 * Validates that an unknown value is a safe non-negative integer rupee amount
 * within {@link MAX_RUPEES}.
 *
 * @param value - Candidate value to check.
 * @returns Type predicate narrowing `value` to `number`.
 */
export function isValidRupees(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_RUPEES;
}

/**
 * Converts an amount written in a document (e.g. 1.2 crore) into integer rupees.
 * Returns null for negative, non-finite or out-of-range values.
 */
export function toRupees(amount: number, unit: AmountUnit): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const rupees = Math.round(amount * UNIT_MULTIPLIER[unit]);
  return isValidRupees(rupees) ? rupees : null;
}

/**
 * Equity implied by raising `fundingRupees` at a post-money `valuationRupees`, in basis points
 * (100 bps = 1%). Returns null when either value is missing/zero or funding exceeds valuation.
 */
export function impliedEquityBasisPoints(
  fundingRupees: number | null | undefined,
  valuationRupees: number | null | undefined,
): number | null {
  if (!isValidRupees(fundingRupees) || !isValidRupees(valuationRupees)) return null;
  if (fundingRupees === 0 || valuationRupees === 0 || fundingRupees > valuationRupees) return null;
  // Integer arithmetic: both values ≤ 10^13, so the product stays far below 2^63 with BigInt.
  const bps = (BigInt(fundingRupees) * 10_000n + BigInt(valuationRupees) / 2n) / BigInt(valuationRupees);
  return Number(bps);
}

/** True when the funding ask is not larger than the valuation (or either is unknown). */
export function isFundingWithinValuation(
  fundingRupees: number | null | undefined,
  valuationRupees: number | null | undefined,
): boolean {
  if (fundingRupees == null || valuationRupees == null) return true;
  return fundingRupees <= valuationRupees;
}

// ─── Offer terms (Phase 5) ────────────────────────────────────────────────────────────────────────
// Rates are integer basis points (100 bps = 1%). Every function here is pure integer maths.

/** Integer a×b÷c, rounded half-up. Null when c is 0 or the result is not a safe integer. */
export function mulDivRound(a: number, b: number, c: number): number | null {
  if (c === 0) return null;
  const result = (BigInt(a) * BigInt(b) + BigInt(c) / 2n) / BigInt(c);
  const n = Number(result);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * Converts a percentage typed or proposed as a number (e.g. `12.5`) to integer basis points
 * (`1250`). Returns `null` when out of `[0, 100]` or non-finite.
 *
 * @param percent - Percentage value between 0 and 100.
 * @returns Integer basis points, or `null` when invalid.
 */
export function percentToBasisPoints(percent: number): number | null {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return null;
  return Math.round(percent * 100);
}

/**
 * Post-money valuation implied by `amountRupees` buying `equityBp` of the company.
 *
 * @param amountRupees - Equity investment in integer rupees.
 * @param equityBp - Equity stake in positive integer basis points (`100` = `1%`).
 * @returns Implied post-money valuation in integer rupees, or `null` when invalid.
 */
export function impliedValuationRupees(amountRupees: number, equityBp: number): number | null {
  if (!isValidRupees(amountRupees) || !Number.isInteger(equityBp) || equityBp <= 0) return null;
  return mulDivRound(amountRupees, 10_000, equityBp);
}

/** Ownership left with the founder and existing holders after the investor's stake. */
export function remainingEquityBasisPoints(equityBp: number): number {
  return Math.max(0, 10_000 - equityBp);
}

/** Simple (non-compounding) interest on a loan: principal × annual rate × months ÷ 12. */
export function simpleInterestRupees(
  principalRupees: number,
  interestBp: number,
  termMonths: number,
): number | null {
  const raw = mulDivRound(principalRupees, interestBp * termMonths, 10_000 * 12);
  return raw;
}

export interface DebtRepayment {
  interestRupees: number;
  totalRepaymentRupees: number;
  /** Equal monthly payment, rounded up to the next rupee so the total is always covered. */
  monthlyInstallmentRupees: number;
}

/**
 * Computes debt interest, total repayment, and equal monthly installment (rounded up)
 * using simple non-compounding annual interest.
 *
 * @param principalRupees - Loan principal in integer rupees.
 * @param interestBp - Annual interest rate in basis points (`100` = `1%`).
 * @param termMonths - Loan duration in positive months.
 * @returns Repayment breakdown in integer rupees, or `null` when invalid.
 */
export function debtRepayment(
  principalRupees: number,
  interestBp: number,
  termMonths: number,
): DebtRepayment | null {
  if (termMonths <= 0) return null;
  const interest = simpleInterestRupees(principalRupees, interestBp, termMonths);
  if (interest === null) return null;
  const total = principalRupees + interest;
  return {
    interestRupees: interest,
    totalRepaymentRupees: total,
    monthlyInstallmentRupees: Math.ceil(total / termMonths),
  };
}

/** Royalty deals stop paying once the investor has received this multiple of the investment (150%). */
export const ROYALTY_CAP_BASIS_POINTS = 15_000;

/**
 * Maximum cumulative payout on a royalty deal (`150%` of investment principal).
 *
 * @param amountRupees - Royalty investment principal in integer rupees.
 * @returns Cap amount in integer rupees, or `null` on overflow.
 */
export function royaltyCapRupees(amountRupees: number): number | null {
  return mulDivRound(amountRupees, ROYALTY_CAP_BASIS_POINTS, 10_000);
}

/** Royalty on one month of revenue, estimated from annual revenue ÷ 12. Display-only estimate. */
export function estimatedMonthlyRoyaltyRupees(
  annualRevenueRupees: number | null,
  royaltyBp: number,
): number | null {
  if (!isValidRupees(annualRevenueRupees)) return null;
  return mulDivRound(annualRevenueRupees, royaltyBp, 10_000 * 12);
}

/** Whether `part` is at least `percent`% of `whole` (integer maths). */
export function isAtLeastPercent(part: number, whole: number, percent: number): boolean {
  return BigInt(part) * 100n >= BigInt(whole) * BigInt(percent);
}
