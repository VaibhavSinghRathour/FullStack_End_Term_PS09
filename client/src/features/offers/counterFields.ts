import { z } from 'zod';
import { basisPointsToPercentInput } from '../../lib/format';
import type { CounterPayload } from './offerApi';
import type { DealType, Terms } from './offerTypes';

export interface CounterField {
  key:
    | 'amountRupees'
    | 'equityAmountRupees'
    | 'equityPercent'
    | 'interestRatePercent'
    | 'termMonths'
    | 'royaltyPercent';
  label: string;
  hint?: string;
  kind: 'money' | 'percent' | 'months';
}

const AMOUNT: CounterField = { key: 'amountRupees', label: 'Total investment (₹)', kind: 'money' };
const EQUITY_PART: CounterField = {
  key: 'equityAmountRupees',
  label: 'Equity part of the investment (₹)',
  kind: 'money',
};
const EQUITY: CounterField = { key: 'equityPercent', label: 'Equity (%)', kind: 'percent', hint: '1–49' };
const INTEREST: CounterField = {
  key: 'interestRatePercent',
  label: 'Interest rate (% a year)',
  kind: 'percent',
  hint: '1–36',
};
const DEBT_TERM: CounterField = {
  key: 'termMonths',
  label: 'Loan term (months)',
  kind: 'months',
  hint: '6–120',
};
const ROYALTY: CounterField = {
  key: 'royaltyPercent',
  label: 'Royalty (% of revenue)',
  kind: 'percent',
  hint: '1–20',
};
const ROYALTY_TERM: CounterField = {
  key: 'termMonths',
  label: 'Maximum term (months)',
  kind: 'months',
  hint: '12–120',
};

/** Which inputs a counteroffer has for each deal type (a counter keeps the offer's type). */
export const COUNTER_FIELDS: Record<DealType, CounterField[]> = {
  EQUITY: [AMOUNT, EQUITY],
  DEBT: [AMOUNT, INTEREST, DEBT_TERM],
  ROYALTY: [AMOUNT, ROYALTY, ROYALTY_TERM],
  MIXED: [AMOUNT, EQUITY_PART, EQUITY, INTEREST, DEBT_TERM],
};

export type CounterValues = Partial<Record<CounterField['key'], string>>;

const FORMATS: Record<CounterField['kind'], { pattern: RegExp; message: string }> = {
  money: { pattern: /^\d+$/, message: 'Whole rupees only — digits, no commas' },
  percent: { pattern: /^\d{1,3}(\.\d{1,2})?$/, message: 'A percentage with up to 2 decimals' },
  months: { pattern: /^\d+$/, message: 'Whole months' },
};

/** Basic shape checks for instant feedback. The server applies the real limits and re-validates everything. */
export function counterSchemaFor(type: DealType) {
  const shape: Record<string, z.ZodType<string>> = {};
  for (const field of COUNTER_FIELDS[type]) {
    const { pattern, message } = FORMATS[field.kind];
    shape[field.key] = z.string().trim().min(1, 'Required').regex(pattern, message);
  }
  return z.object(shape);
}

/** Starting values: the investor's current terms. Pure string conversion. */
export function counterDefaults(terms: Terms): CounterValues {
  const values: CounterValues = { amountRupees: String(terms.amountRupees) };
  if (terms.equityBp !== null) values.equityPercent = basisPointsToPercentInput(terms.equityBp);
  if (terms.type === 'MIXED' && terms.equityAmountRupees !== null)
    values.equityAmountRupees = String(terms.equityAmountRupees);
  if (terms.interestBp !== null) values.interestRatePercent = basisPointsToPercentInput(terms.interestBp);
  if (terms.royaltyBp !== null) values.royaltyPercent = basisPointsToPercentInput(terms.royaltyBp);
  if (terms.termMonths !== null) values.termMonths = String(terms.termMonths);
  return values;
}

export function toCounterPayload(type: DealType, values: CounterValues): CounterPayload {
  const payload: CounterPayload = {};
  for (const field of COUNTER_FIELDS[type]) payload[field.key] = Number(values[field.key]);
  return payload;
}
