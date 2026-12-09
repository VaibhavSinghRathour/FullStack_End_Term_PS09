import { describe, expect, it } from 'vitest';
import { basisPointsToPercentInput } from '../../lib/format';
import { COUNTER_FIELDS, counterDefaults, counterSchemaFor, toCounterPayload } from './counterFields';
import type { Terms } from './offerTypes';

const derived = {
  impliedValuationRupees: null,
  founderRetainsBp: null,
  interestRupees: null,
  totalRepaymentRupees: null,
  monthlyInstallmentRupees: null,
  royaltyCapRupees: null,
  estimatedMonthlyRoyaltyRupees: null,
};
const base = {
  equityBp: null,
  equityAmountRupees: null,
  debtAmountRupees: null,
  interestBp: null,
  termMonths: null,
  royaltyBp: null,
  derived,
};
const mixed: Terms = {
  ...base,
  type: 'MIXED',
  amountRupees: 5_000_000,
  equityBp: 800,
  equityAmountRupees: 3_000_000,
  debtAmountRupees: 2_000_000,
  interestBp: 1250,
  termMonths: 24,
};

describe('basisPointsToPercentInput', () => {
  it.each([
    [1000, '10'],
    [1250, '12.5'],
    [725, '7.25'],
    [5, '0.05'],
  ])('%i bps → %s', (bps, text) => {
    expect(basisPointsToPercentInput(bps)).toBe(text);
  });
});

describe('counter form fields', () => {
  it('has the inputs each deal type needs (a counter keeps the offer type)', () => {
    expect(COUNTER_FIELDS.EQUITY.map((f) => f.key)).toEqual(['amountRupees', 'equityPercent']);
    expect(COUNTER_FIELDS.DEBT.map((f) => f.key)).toEqual([
      'amountRupees',
      'interestRatePercent',
      'termMonths',
    ]);
    expect(COUNTER_FIELDS.ROYALTY.map((f) => f.key)).toEqual([
      'amountRupees',
      'royaltyPercent',
      'termMonths',
    ]);
    expect(COUNTER_FIELDS.MIXED).toHaveLength(5);
  });

  it('starts from the investor’s current terms', () => {
    expect(counterDefaults(mixed)).toEqual({
      amountRupees: '5000000',
      equityAmountRupees: '3000000',
      equityPercent: '8',
      interestRatePercent: '12.5',
      termMonths: '24',
    });
  });

  it('sends only the fields of that deal type, as numbers', () => {
    expect(toCounterPayload('MIXED', counterDefaults(mixed))).toEqual({
      amountRupees: 5_000_000,
      equityAmountRupees: 3_000_000,
      equityPercent: 8,
      interestRatePercent: 12.5,
      termMonths: 24,
    });
    expect(Object.keys(toCounterPayload('EQUITY', counterDefaults(mixed)))).toEqual([
      'amountRupees',
      'equityPercent',
    ]);
  });

  it('checks the shape of each input', () => {
    const schema = counterSchemaFor('EQUITY');
    expect(schema.safeParse({ amountRupees: '5000000', equityPercent: '8.5' }).success).toBe(true);
    expect(schema.safeParse({ amountRupees: '5,000,000', equityPercent: '8' }).success).toBe(false);
    expect(schema.safeParse({ amountRupees: '5000000', equityPercent: '8.555' }).success).toBe(false);
    expect(schema.safeParse({ amountRupees: '', equityPercent: '8' }).success).toBe(false);
    expect(
      counterSchemaFor('DEBT').safeParse({ amountRupees: '1', interestRatePercent: '5', termMonths: '1.5' })
        .success,
    ).toBe(false);
  });
});
