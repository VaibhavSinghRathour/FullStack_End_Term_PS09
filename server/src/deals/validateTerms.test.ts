import { describe, expect, it } from 'vitest';
import { allowedAmountRange, sameTerms, validateTerms } from './validateTerms.js';

const ctx = { askRupees: 5_000_000, budgetRupees: 15_000_000 };
const equity = { type: 'EQUITY' as const, amountRupees: 5_000_000, equityPercent: 10 };
const fieldsOf = (r: ReturnType<typeof validateTerms>) => (r.ok ? [] : r.problems.map((p) => p.field));

describe('validateTerms', () => {
  it('converts valid equity terms to integer basis points', () => {
    expect(validateTerms(equity, ctx)).toEqual({
      ok: true,
      terms: {
        type: 'EQUITY',
        amountRupees: 5_000_000,
        equityBp: 1000,
        equityAmountRupees: 5_000_000,
        debtAmountRupees: null,
        interestBp: null,
        termMonths: null,
        royaltyBp: null,
      },
    });
  });

  it('accepts valid debt, royalty and mixed terms', () => {
    const debt = validateTerms(
      { type: 'DEBT', amountRupees: 4_000_000, interestRatePercent: 12.5, termMonths: 36 },
      ctx,
    );
    expect(debt).toMatchObject({
      ok: true,
      terms: { interestBp: 1250, debtAmountRupees: 4_000_000, termMonths: 36 },
    });
    const royalty = validateTerms(
      { type: 'ROYALTY', amountRupees: 4_000_000, royaltyPercent: 5, termMonths: 60 },
      ctx,
    );
    expect(royalty).toMatchObject({ ok: true, terms: { royaltyBp: 500 } });
    const mixed = validateTerms(
      {
        type: 'MIXED',
        amountRupees: 5_000_000,
        equityAmountRupees: 3_000_000,
        equityPercent: 8,
        interestRatePercent: 10,
        termMonths: 24,
      },
      ctx,
    );
    expect(mixed).toMatchObject({
      ok: true,
      terms: { equityBp: 800, equityAmountRupees: 3_000_000, debtAmountRupees: 2_000_000 },
    });
  });

  it('rejects amounts that are zero, fractional, above the ask or below a quarter of it', () => {
    expect(fieldsOf(validateTerms({ ...equity, amountRupees: 0 }, ctx))).toContain('amountRupees');
    expect(fieldsOf(validateTerms({ ...equity, amountRupees: 1_000.5 }, ctx))).toContain('amountRupees');
    expect(fieldsOf(validateTerms({ ...equity, amountRupees: 5_000_001 }, ctx))).toContain('amountRupees');
    expect(fieldsOf(validateTerms({ ...equity, amountRupees: 1_249_999 }, ctx))).toContain('amountRupees');
    expect(validateTerms({ ...equity, amountRupees: 1_250_000 }, ctx).ok).toBe(true);
  });

  it('enforces the investor budget without revealing it', () => {
    const result = validateTerms(equity, { askRupees: 5_000_000, budgetRupees: 2_000_000 });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('2000000');
  });

  it('enforces equity, interest, royalty and term ranges', () => {
    expect(fieldsOf(validateTerms({ ...equity, equityPercent: 0.5 }, ctx))).toContain('equityPercent');
    expect(fieldsOf(validateTerms({ ...equity, equityPercent: 60 }, ctx))).toContain('equityPercent');
    expect(fieldsOf(validateTerms({ ...equity, equityPercent: null }, ctx))).toContain('equityPercent');
    const debt = { type: 'DEBT' as const, amountRupees: 5_000_000, interestRatePercent: 12, termMonths: 36 };
    expect(fieldsOf(validateTerms({ ...debt, interestRatePercent: 50 }, ctx))).toContain(
      'interestRatePercent',
    );
    expect(fieldsOf(validateTerms({ ...debt, termMonths: 3 }, ctx))).toContain('termMonths');
    expect(fieldsOf(validateTerms({ ...debt, termMonths: null }, ctx))).toContain('termMonths');
    const royalty = { type: 'ROYALTY' as const, amountRupees: 5_000_000, royaltyPercent: 5, termMonths: 60 };
    expect(fieldsOf(validateTerms({ ...royalty, royaltyPercent: 25 }, ctx))).toContain('royaltyPercent');
    expect(fieldsOf(validateTerms({ ...royalty, termMonths: 6 }, ctx))).toContain('termMonths');
  });

  it('requires both parts of a mixed deal to be meaningful and to add up', () => {
    const mixed = {
      type: 'MIXED' as const,
      amountRupees: 5_000_000,
      equityPercent: 8,
      interestRatePercent: 10,
      termMonths: 24,
    };
    expect(fieldsOf(validateTerms({ ...mixed, equityAmountRupees: null }, ctx))).toContain(
      'equityAmountRupees',
    );
    expect(fieldsOf(validateTerms({ ...mixed, equityAmountRupees: 5_000_000 }, ctx))).toContain(
      'equityAmountRupees',
    );
    expect(fieldsOf(validateTerms({ ...mixed, equityAmountRupees: 100_000 }, ctx))).toContain(
      'equityAmountRupees',
    );
    expect(validateTerms({ ...mixed, equityAmountRupees: 500_000 }, ctx)).toMatchObject({
      ok: true,
      terms: { debtAmountRupees: 4_500_000 },
    });
  });

  it('ignores fields that do not apply to the deal type', () => {
    const result = validateTerms(
      { ...equity, royaltyPercent: 5, interestRatePercent: 5, termMonths: 12 },
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      terms: { royaltyBp: null, interestBp: null, termMonths: null },
    });
  });
});

describe('allowedAmountRange', () => {
  it('is a quarter of the ask up to the smaller of ask and budget', () => {
    expect(allowedAmountRange(40_000_000, 15_000_000)).toEqual({ min: 10_000_000, max: 15_000_000 });
    expect(allowedAmountRange(5_000_000, 15_000_000)).toEqual({ min: 1_250_000, max: 5_000_000 });
  });

  it('is null when the budget cannot reach a quarter of the ask', () => {
    expect(allowedAmountRange(100_000_000, 15_000_000)).toBeNull();
  });
});

describe('sameTerms', () => {
  it('detects identical term sets', () => {
    const a = validateTerms(equity, ctx);
    const b = validateTerms({ ...equity }, ctx);
    const c = validateTerms({ ...equity, equityPercent: 11 }, ctx);
    if (!a.ok || !b.ok || !c.ok) throw new Error('setup');
    expect(sameTerms(a.terms, b.terms)).toBe(true);
    expect(sameTerms(a.terms, c.terms)).toBe(false);
  });
});
