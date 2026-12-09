import { describe, expect, it } from 'vitest';
import { AI_MONEY_FIELDS, AI_TEXT_FIELDS, rawExtractionSchema } from './extractionSchema.js';

function emptyField() {
  return { value: null, status: 'missing' as const, confidence: null, pages: [], evidence: null };
}

function validRawExtraction() {
  const fields: Record<string, unknown> = {};
  for (const key of AI_TEXT_FIELDS) {
    fields[key] = emptyField();
  }
  for (const key of Object.keys(AI_MONEY_FIELDS)) {
    fields[key] = emptyField();
  }
  fields.stage = emptyField();
  return { fields, notes: [] as string[] };
}

describe('rawExtractionSchema', () => {
  it('accepts a complete skeleton with missing fields', () => {
    const parsed = rawExtractionSchema.parse(validRawExtraction());
    expect(parsed.notes).toEqual([]);
    expect(parsed.fields.name.status).toBe('missing');
  });

  it('accepts explicit money field tuples in INR', () => {
    const raw = validRawExtraction();
    raw.fields.fundingRequirement = {
      value: { amount: 50, unit: 'lakh', currency: 'INR', period: 'one_time' },
      status: 'explicit',
      confidence: 'high',
      pages: [4],
      evidence: 'Raising Rs 50 lakh',
    };

    const parsed = rawExtractionSchema.parse(raw);
    expect(parsed.fields.fundingRequirement.value?.amount).toBe(50);
    expect(parsed.fields.fundingRequirement.value?.unit).toBe('lakh');
  });

  it('rejects unknown top-level or nested keys injected into the response', () => {
    const raw = validRawExtraction() as Record<string, unknown>;
    raw.investmentDecision = 'INVEST';
    expect(rawExtractionSchema.safeParse(raw).success).toBe(false);

    const nested = validRawExtraction();
    nested.fields.extraField = emptyField();
    expect(rawExtractionSchema.safeParse(nested).success).toBe(false);
  });

  it('rejects negative money amounts or invalid page ranges', () => {
    const raw = validRawExtraction();
    raw.fields.currentRevenue = {
      value: { amount: -10, unit: 'lakh', currency: 'INR', period: 'annual' },
      status: 'explicit',
      confidence: 'high',
      pages: [1],
      evidence: 'Revenue -10L',
    };
    expect(rawExtractionSchema.safeParse(raw).success).toBe(false);

    const badPage = validRawExtraction();
    badPage.fields.name = {
      value: 'Acme',
      status: 'explicit',
      confidence: 'high',
      pages: [0],
      evidence: 'Acme',
    };
    expect(rawExtractionSchema.safeParse(badPage).success).toBe(false);
  });
});
