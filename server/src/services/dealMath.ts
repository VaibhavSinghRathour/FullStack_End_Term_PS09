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
