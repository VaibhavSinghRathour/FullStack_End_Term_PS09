import { describe, expect, it } from 'vitest';
import type { TermsFields } from '../models/Offer.js';
import { termsText } from './termsText.js';

function baseTerms(overrides: Partial<TermsFields>): TermsFields {
  return {
    type: 'EQUITY',
    amountRupees: 5_000_000,
    equityBp: null,
    equityAmountRupees: null,
    debtAmountRupees: null,
    interestBp: null,
    termMonths: null,
    royaltyBp: null,
    ...overrides,
  };
}

describe('termsText', () => {
  it('formats equity terms with dealMath implied valuation', () => {
    const text = termsText(
      baseTerms({
        type: 'EQUITY',
        amountRupees: 5_000_000,
        equityAmountRupees: 5_000_000,
        equityBp: 1000,
      }),
      null,
    );
    expect(text).toContain('Deal type: EQUITY');
    expect(text).toContain('Total investment: ₹50,00,000');
    expect(text).toContain('Equity: 10.00% for ₹50,00,000 (implied post-money valuation ₹5,00,00,000)');
  });

  it('formats debt terms with dealMath total repayment', () => {
    const text = termsText(
      baseTerms({
        type: 'DEBT',
        amountRupees: 5_000_000,
        debtAmountRupees: 5_000_000,
        interestBp: 1200,
        termMonths: 36,
      }),
      null,
    );
    expect(text).toContain('Deal type: DEBT');
    expect(text).toContain('Debt: ₹50,00,000 at 12.00% a year over 36 months (total repayment ₹68,00,000)');
  });

  it('formats royalty terms with 150% cap', () => {
    const text = termsText(
      baseTerms({
        type: 'ROYALTY',
        amountRupees: 4_000_000,
        royaltyBp: 500,
        termMonths: 60,
      }),
      12_000_000,
    );
    expect(text).toContain('Deal type: ROYALTY');
    expect(text).toContain('Royalty: 5.00% of revenue for up to 60 months, capped at ₹60,00,000');
  });

  it('formats mixed equity + debt terms with both sections', () => {
    const text = termsText(
      baseTerms({
        type: 'MIXED',
        amountRupees: 5_000_000,
        equityAmountRupees: 3_000_000,
        equityBp: 800,
        debtAmountRupees: 2_000_000,
        interestBp: 1000,
        termMonths: 24,
      }),
      null,
    );
    expect(text).toContain('Deal type: MIXED');
    expect(text).toContain('Equity: 8.00% for ₹30,00,000 (implied post-money valuation ₹3,75,00,000)');
    expect(text).toContain('Debt: ₹20,00,000 at 10.00% a year over 24 months (total repayment ₹24,00,000)');
  });
});
