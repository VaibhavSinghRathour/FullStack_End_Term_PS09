import { describe, expect, it } from 'vitest';
import { createStartupSchema, objectIdSchema, updateStartupSchema } from './startupSchemas.js';

describe('objectIdSchema', () => {
  it('accepts 24-character hex ObjectIds and rejects malformed strings', () => {
    expect(objectIdSchema.safeParse('507f1f77bcf86cd799439011').success).toBe(true);
    expect(objectIdSchema.safeParse('507f1f77bcf86cd79943901G').success).toBe(false);
    expect(objectIdSchema.safeParse('short').success).toBe(false);
  });
});

describe('createStartupSchema', () => {
  it('requires confirmed: true and transforms blank optional strings to null', () => {
    const parsed = createStartupSchema.parse({
      name: '  KisanGrid  ',
      tagline: '   ',
      industry: 'AgriTech',
      fundingRequirementRupees: 2_500_000,
      proposedValuationRupees: 25_000_000,
      confirmed: true,
    });

    expect(parsed.name).toBe('KisanGrid');
    expect(parsed.tagline).toBeNull();
    expect(parsed.industry).toBe('AgriTech');
  });

  it('rejects unconfirmed saves and server-controlled fields', () => {
    expect(createStartupSchema.safeParse({ name: 'Acme', confirmed: false }).success).toBe(false);
    expect(createStartupSchema.safeParse({ name: 'Acme' }).success).toBe(false);
    expect(
      createStartupSchema.safeParse({
        name: 'Acme',
        confirmed: true,
        profileStatus: 'COMPLETE',
      }).success,
    ).toBe(false);
  });

  it('rejects non-integer or negative rupee amounts', () => {
    expect(
      createStartupSchema.safeParse({
        name: 'Acme',
        confirmed: true,
        fundingRequirementRupees: 100.5,
      }).success,
    ).toBe(false);

    expect(
      createStartupSchema.safeParse({
        name: 'Acme',
        confirmed: true,
        currentRevenueRupees: -1,
      }).success,
    ).toBe(false);
  });
});

describe('updateStartupSchema', () => {
  it('requires at least one field and allows clearing optional text with empty strings', () => {
    expect(updateStartupSchema.safeParse({}).success).toBe(false);

    const parsed = updateStartupSchema.parse({ pricing: '' });
    expect(parsed.pricing).toBeNull();
  });

  it('rejects unknown fields via strictObject', () => {
    expect(updateStartupSchema.safeParse({ founder: '507f1f77bcf86cd799439011' }).success).toBe(false);
  });
});
