import { describe, expect, it } from 'vitest';
import { EMPTY_FORM, formFromDraft, startupFormSchema, toPayload } from './startupFormSchema';
import type { DraftField } from './startupTypes';

const field = (value: string | number | null, status: DraftField['status'] = 'explicit'): DraftField => ({
  value,
  status,
  confidence: status === 'missing' ? null : 'high',
  pages: status === 'explicit' ? [1] : [],
  evidence: null,
});

describe('startupFormSchema', () => {
  it('requires a startup name', () => {
    const result = startupFormSchema.safeParse(EMPTY_FORM);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['name']);
  });

  it('accepts whole-rupee digits only', () => {
    const bad = startupFormSchema.safeParse({ ...EMPTY_FORM, name: 'Acme', currentRevenueRupees: '12,000' });
    expect(bad.success).toBe(false);
    const decimal = startupFormSchema.safeParse({
      ...EMPTY_FORM,
      name: 'Acme',
      currentRevenueRupees: '10.5',
    });
    expect(decimal.success).toBe(false);
    const ok = startupFormSchema.safeParse({ ...EMPTY_FORM, name: 'Acme', currentRevenueRupees: '12000' });
    expect(ok.success).toBe(true);
  });

  it('rejects funding above valuation', () => {
    const result = startupFormSchema.safeParse({
      ...EMPTY_FORM,
      name: 'Acme',
      fundingRequirementRupees: '2000000',
      proposedValuationRupees: '1000000',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['fundingRequirementRupees']);
  });

  it('rejects text over the server limit', () => {
    const result = startupFormSchema.safeParse({ ...EMPTY_FORM, name: 'Acme', tagline: 'x'.repeat(161) });
    expect(result.success).toBe(false);
  });
});

describe('toPayload', () => {
  it('turns empty strings into null and money into integers', () => {
    const payload = toPayload({
      ...EMPTY_FORM,
      name: '  Acme  ',
      industry: 'Fintech',
      fundingRequirementRupees: '5000000',
      stage: 'MVP',
    });
    expect(payload.name).toBe('Acme');
    expect(payload.industry).toBe('Fintech');
    expect(payload.fundingRequirementRupees).toBe(5_000_000);
    expect(payload.proposedValuationRupees).toBeNull();
    expect(payload.tagline).toBeNull();
    expect(payload.stage).toBe('MVP');
    expect(payload.profitabilityStatus).toBeNull();
  });
});

describe('formFromDraft', () => {
  it('pre-fills values and leaves missing ones empty', () => {
    const values = formFromDraft({
      name: field('Acme'),
      fundingRequirementRupees: field(5_000_000),
      problem: field(null, 'missing'),
    });
    expect(values.name).toBe('Acme');
    expect(values.fundingRequirementRupees).toBe('5000000');
    expect(values.problem).toBe('');
  });

  it('drops enum values the form does not recognise', () => {
    const values = formFromDraft({ stage: field('UNICORN'), profitabilityStatus: field('PROFITABLE') });
    expect(values.stage).toBe('');
    expect(values.profitabilityStatus).toBe('PROFITABLE');
  });
});
