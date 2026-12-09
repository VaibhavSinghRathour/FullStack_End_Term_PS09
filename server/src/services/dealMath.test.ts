import { describe, expect, it } from 'vitest';
import {
  MAX_RUPEES,
  debtRepayment,
  estimatedMonthlyRoyaltyRupees,
  impliedEquityBasisPoints,
  impliedValuationRupees,
  isAtLeastPercent,
  isFundingWithinValuation,
  isValidRupees,
  mulDivRound,
  percentToBasisPoints,
  remainingEquityBasisPoints,
  royaltyCapRupees,
  toRupees,
} from './dealMath.js';

describe('toRupees', () => {
  it.each([
    [500, 'rupees', 500],
    [25, 'thousand', 25_000],
    [12, 'lakh', 1_200_000],
    [1.2, 'crore', 12_000_000],
    [3.5, 'million', 3_500_000],
    [0.25, 'billion', 250_000_000],
  ] as const)('%d %s → ₹%d', (amount, unit, expected) => {
    expect(toRupees(amount, unit)).toBe(expected);
  });

  it('always returns whole rupees (rounding floating-point noise)', () => {
    expect(toRupees(0.1 + 0.2, 'crore')).toBe(3_000_000);
    expect(Number.isInteger(toRupees(1.234567, 'lakh'))).toBe(true);
  });

  it('rejects negative, non-finite and out-of-range values', () => {
    expect(toRupees(-1, 'rupees')).toBeNull();
    expect(toRupees(Number.NaN, 'crore')).toBeNull();
    expect(toRupees(Number.POSITIVE_INFINITY, 'crore')).toBeNull();
    expect(toRupees(MAX_RUPEES + 1, 'rupees')).toBeNull();
  });
});

describe('isValidRupees', () => {
  it('accepts only safe non-negative integers within range', () => {
    expect(isValidRupees(0)).toBe(true);
    expect(isValidRupees(MAX_RUPEES)).toBe(true);
    expect(isValidRupees(10.5)).toBe(false);
    expect(isValidRupees(-5)).toBe(false);
    expect(isValidRupees('100')).toBe(false);
  });
});

describe('impliedEquityBasisPoints', () => {
  it('computes funding / valuation in basis points', () => {
    expect(impliedEquityBasisPoints(5_000_000, 50_000_000)).toBe(1000); // 10%
    expect(impliedEquityBasisPoints(1, 3)).toBe(3333); // 33.33%
    expect(impliedEquityBasisPoints(2, 3)).toBe(6667); // rounds half up
  });

  it('is exact for very large values (integer arithmetic)', () => {
    expect(impliedEquityBasisPoints(MAX_RUPEES / 4, MAX_RUPEES)).toBe(2500);
  });

  it('returns null when it cannot be computed', () => {
    expect(impliedEquityBasisPoints(null, 1000)).toBeNull();
    expect(impliedEquityBasisPoints(1000, 0)).toBeNull();
    expect(impliedEquityBasisPoints(2000, 1000)).toBeNull();
    expect(impliedEquityBasisPoints(10.5, 1000)).toBeNull();
  });
});

describe('isFundingWithinValuation', () => {
  it('allows unknown values and rejects funding above valuation', () => {
    expect(isFundingWithinValuation(null, 100)).toBe(true);
    expect(isFundingWithinValuation(100, 100)).toBe(true);
    expect(isFundingWithinValuation(101, 100)).toBe(false);
  });
});

describe('offer term maths', () => {
  it('mulDivRound rounds half up and never uses floating point', () => {
    expect(mulDivRound(5, 1, 2)).toBe(3);
    expect(mulDivRound(1, 1, 3)).toBe(0);
    expect(mulDivRound(MAX_RUPEES, 10_000, 100)).toBe(1_000_000_000_000_000);
    expect(mulDivRound(1, 1, 0)).toBeNull();
  });

  it('converts percentages to basis points', () => {
    expect(percentToBasisPoints(12.5)).toBe(1250);
    expect(percentToBasisPoints(0.07)).toBe(7);
    expect(percentToBasisPoints(-1)).toBeNull();
    expect(percentToBasisPoints(101)).toBeNull();
    expect(percentToBasisPoints(Number.NaN)).toBeNull();
  });

  it('derives the implied post-money valuation from the amount and the stake', () => {
    expect(impliedValuationRupees(5_000_000, 1000)).toBe(50_000_000);
    expect(impliedValuationRupees(3_000_000, 800)).toBe(37_500_000);
    expect(impliedValuationRupees(1, 3)).toBe(3333);
    expect(impliedValuationRupees(5_000_000, 0)).toBeNull();
    expect(remainingEquityBasisPoints(1000)).toBe(9000);
  });

  it('computes simple-interest debt repayment in whole rupees', () => {
    expect(debtRepayment(5_000_000, 1200, 36)).toEqual({
      interestRupees: 1_800_000,
      totalRepaymentRupees: 6_800_000,
      monthlyInstallmentRupees: 188_889,
    });
    // Instalments always cover the total (rounded up).
    const repayment = debtRepayment(1_000_001, 999, 7);
    expect(repayment).not.toBeNull();
    expect((repayment?.monthlyInstallmentRupees ?? 0) * 7).toBeGreaterThanOrEqual(
      repayment?.totalRepaymentRupees ?? 1,
    );
    expect(debtRepayment(1000, 500, 0)).toBeNull();
  });

  it('computes royalty cap and estimate', () => {
    expect(royaltyCapRupees(4_000_000)).toBe(6_000_000);
    expect(estimatedMonthlyRoyaltyRupees(12_000_000, 500)).toBe(50_000);
    expect(estimatedMonthlyRoyaltyRupees(null, 500)).toBeNull();
  });

  it('isAtLeastPercent uses integer maths', () => {
    expect(isAtLeastPercent(25, 100, 25)).toBe(true);
    expect(isAtLeastPercent(24, 100, 25)).toBe(false);
  });
});
