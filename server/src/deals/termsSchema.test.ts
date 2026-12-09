import { describe, expect, it } from 'vitest';
import {
  counterInputSchema,
  counterResponseSchema,
  offerDecisionSchema,
  proposedTermsSchema,
} from './termsSchema.js';

describe('proposedTermsSchema & counterInputSchema', () => {
  it('accepts valid equity terms and rejects unknown fields', () => {
    expect(
      proposedTermsSchema.safeParse({ type: 'EQUITY', amountRupees: 5_000_000, equityPercent: 10 }).success,
    ).toBe(true);

    expect(
      proposedTermsSchema.safeParse({
        type: 'EQUITY',
        amountRupees: 5_000_000,
        equityPercent: 10,
        secretBudget: 999,
      }).success,
    ).toBe(false);
  });

  it('rejects a type field on counterInputSchema', () => {
    expect(
      counterInputSchema.safeParse({ type: 'EQUITY', amountRupees: 5_000_000, equityPercent: 10 }).success,
    ).toBe(false);

    expect(counterInputSchema.safeParse({ amountRupees: 5_000_000, equityPercent: 8 }).success).toBe(true);
  });
});

describe('offerDecisionSchema & counterResponseSchema', () => {
  it('rejects explanations or counter replies that mention private budgets', () => {
    expect(
      offerDecisionSchema.safeParse({
        decision: 'PASS',
        explanation: 'This exceeds my budget for this deal.',
        terms: null,
      }).success,
    ).toBe(false);

    expect(
      counterResponseSchema.safeParse({
        decision: 'REJECT',
        message: 'My fund size does not permit that amount.',
      }).success,
    ).toBe(false);
  });

  it('accepts clean founder-facing explanations and counter responses', () => {
    expect(
      offerDecisionSchema.safeParse({
        decision: 'PASS',
        explanation: 'Customer acquisition costs look too high right now.',
        terms: null,
      }).success,
    ).toBe(true);

    expect(
      counterResponseSchema.safeParse({
        decision: 'ACCEPT',
        message: 'Those numbers work well for both of us.',
      }).success,
    ).toBe(true);
  });
});
