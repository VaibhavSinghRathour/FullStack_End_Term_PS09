import { AI_MONEY_FIELDS, AI_TEXT_FIELDS, type RawExtraction } from '../ai/extractionSchema.js';

const missing = { value: null, status: 'missing', confidence: null, pages: [], evidence: null } as const;

/** A schema-valid AI response where every field is missing, with selected fields overridden. */
export function rawExtraction(
  overrides: Partial<Record<keyof RawExtraction['fields'], unknown>> = {},
  notes: string[] = [],
): RawExtraction {
  const fields = Object.fromEntries(
    [...AI_TEXT_FIELDS, ...Object.keys(AI_MONEY_FIELDS), 'stage'].map((key) => [
      key,
      overrides[key as keyof RawExtraction['fields']] ?? missing,
    ]),
  );
  return { fields, notes } as RawExtraction;
}

export const explicitText = (value: string, evidence: string, pages = [1]) => ({
  value,
  status: 'explicit',
  confidence: 'high',
  pages,
  evidence,
});

export const explicitMoney = (
  amount: number,
  unit: string,
  evidence: string,
  extra: { currency?: string; period?: string; status?: string } = {},
) => ({
  value: { amount, unit, currency: extra.currency ?? 'INR', period: extra.period ?? 'unspecified' },
  status: extra.status ?? 'explicit',
  confidence: 'high',
  pages: [2],
  evidence,
});
