import { describe, expect, it } from 'vitest';
import { AI_MONEY_FIELDS, AI_TEXT_FIELDS, type RawExtraction } from './extractionSchema.js';
import { verifyExtraction } from './verifyExtraction.js';

function emptyRaw(): RawExtraction {
  const fields: Record<string, unknown> = {};
  for (const key of AI_TEXT_FIELDS) {
    fields[key] = { value: null, status: 'missing', confidence: null, pages: [], evidence: null };
  }
  for (const key of Object.keys(AI_MONEY_FIELDS)) {
    fields[key] = { value: null, status: 'missing', confidence: null, pages: [], evidence: null };
  }
  fields.stage = { value: null, status: 'missing', confidence: null, pages: [], evidence: null };
  return { fields: fields as RawExtraction['fields'], notes: [] };
}

describe('verifyExtraction', () => {
  it('downgrades unverified explicit text claims to inferred and drops out-of-range pages', () => {
    const raw = emptyRaw();
    raw.fields.name = {
      value: 'SolarBox',
      status: 'explicit',
      confidence: 'high',
      pages: [1, 99],
      evidence: 'SolarBox builds micro-grids',
    };

    const { draft } = verifyExtraction(raw, 'Welcome to our pitch deck.', 5);
    expect(draft.name).toEqual({
      value: 'SolarBox',
      status: 'inferred',
      confidence: 'low',
      pages: [1],
      evidence: null,
    });
  });

  it('drops inferred or unverified marketSize values with a warning', () => {
    const raw = emptyRaw();
    raw.fields.marketSize = {
      value: '₹10,000 crore TAM',
      status: 'inferred',
      confidence: 'medium',
      pages: [2],
      evidence: 'large market',
    };

    const { draft, warnings } = verifyExtraction(raw, 'We serve a large market.', 3);
    expect(draft.marketSize?.status).toBe('missing');
    expect(warnings).toContain('Removed market size: it could not be verified in the deck.');
  });

  it('converts verified INR money figures using dealMath and warns on USD or mismatched period', () => {
    const raw = emptyRaw();
    raw.fields.fundingRequirement = {
      value: { amount: 1.5, unit: 'crore', currency: 'INR', period: 'one_time' },
      status: 'explicit',
      confidence: 'high',
      pages: [3],
      evidence: 'Raising ₹1.5 crore',
    };
    raw.fields.proposedValuation = {
      value: { amount: 2, unit: 'million', currency: 'USD', period: 'one_time' },
      status: 'explicit',
      confidence: 'high',
      pages: [3],
      evidence: '$2 million valuation',
    };
    raw.fields.currentRevenue = {
      value: { amount: 5, unit: 'lakh', currency: 'INR', period: 'monthly' },
      status: 'explicit',
      confidence: 'high',
      pages: [2],
      evidence: '5 lakh monthly revenue',
    };

    const deck = '5 lakh monthly revenue. Raising ₹1.5 crore at $2 million valuation.';
    const { draft, warnings } = verifyExtraction(raw, deck, 4);

    expect(draft.fundingRequirementRupees?.value).toBe(15_000_000);
    expect(draft.fundingRequirementRupees?.status).toBe('explicit');
    expect(draft.proposedValuationRupees?.status).toBe('missing');
    expect(draft.currentRevenueRupees?.status).toBe('missing');
    expect(warnings).toContain('The deck states proposed valuation in USD. Enter the rupee amount yourself.');
    expect(warnings).toContain('The deck states monthly revenue. Enter your annual revenue yourself.');
  });
});
