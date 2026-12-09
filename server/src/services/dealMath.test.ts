import { describe, expect, it } from 'vitest';
import {
  MAX_RUPEES,
  impliedEquityBasisPoints,
  isFundingWithinValuation,
  isValidRupees,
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
