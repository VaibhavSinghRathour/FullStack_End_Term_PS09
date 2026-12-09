import { z } from 'zod';
import { MONEY_KEYS, TEXT_LIMITS, type TextKey } from './startupFields';
import { PROFITABILITY, STAGES, type DraftField, type Startup } from './startupTypes';

/** Mirrors the server's limit (₹10 lakh crore). */
const MAX_RUPEES = 10_000_000_000_000;

const text = (key: TextKey) =>
  z
    .string()
    .trim()
    .max(TEXT_LIMITS[key], `At most ${String(TEXT_LIMITS[key])} characters`);

/** Money inputs are typed as digits (whole rupees); the server re-validates everything. */
const money = z
  .string()
  .trim()
  .regex(/^\d*$/, 'Whole rupees only — digits, no commas or decimals')
  .refine((v) => v === '' || Number(v) <= MAX_RUPEES, 'Amount is too large');

/** Form values are strings (what inputs hold). Empty string = "not provided". */
export const startupFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Startup name must be at least 2 characters').max(TEXT_LIMITS.name),
    tagline: text('tagline'),
    industry: text('industry'),
    description: text('description'),
    problem: text('problem'),
    solution: text('solution'),
    product: text('product'),
    targetCustomers: text('targetCustomers'),
    marketSize: text('marketSize'),
    competitors: text('competitors'),
    uniqueValueProposition: text('uniqueValueProposition'),
    businessModel: text('businessModel'),
    revenueModel: text('revenueModel'),
    pricing: text('pricing'),
    traction: text('traction'),
    fundingUsage: text('fundingUsage'),
    currentRevenueRupees: money,
    monthlyExpensesRupees: money,
    fundingRequirementRupees: money,
    proposedValuationRupees: money,
    stage: z.union([z.enum(STAGES), z.literal('')]),
    profitabilityStatus: z.union([z.enum(PROFITABILITY), z.literal('')]),
  })
  .refine(
    (v) =>
      v.fundingRequirementRupees === '' ||
      v.proposedValuationRupees === '' ||
      Number(v.fundingRequirementRupees) <= Number(v.proposedValuationRupees),
    { path: ['fundingRequirementRupees'], error: 'Funding requirement cannot exceed the valuation' },
  );

export type StartupFormValues = z.input<typeof startupFormSchema>;

/** JSON body for the API: empty → null, money → integer rupees. */
export type StartupPayload = { name: string } & Record<string, string | number | null>;

export function toPayload(values: StartupFormValues): StartupPayload {
  const payload: StartupPayload = { name: values.name.trim() };
  for (const [key, raw] of Object.entries(values)) {
    if (key === 'name') continue;
    const value = raw.trim();
    if ((MONEY_KEYS as readonly string[]).includes(key)) payload[key] = value === '' ? null : Number(value);
    else payload[key] = value === '' ? null : value;
  }
  return payload;
}

export const EMPTY_FORM: StartupFormValues = {
  name: '',
  tagline: '',
  industry: '',
  description: '',
  problem: '',
  solution: '',
  product: '',
  targetCustomers: '',
  marketSize: '',
  competitors: '',
  uniqueValueProposition: '',
  businessModel: '',
  revenueModel: '',
  pricing: '',
  traction: '',
  fundingUsage: '',
  currentRevenueRupees: '',
  monthlyExpensesRupees: '',
  fundingRequirementRupees: '',
  proposedValuationRupees: '',
  stage: '',
  profitabilityStatus: '',
};

const asString = (value: string | number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

export function formFromStartup(startup: Startup): StartupFormValues {
  const values = { ...EMPTY_FORM };
  for (const key of Object.keys(EMPTY_FORM) as (keyof StartupFormValues)[]) {
    (values as Record<string, string>)[key] = asString(startup[key]);
  }
  return values;
}

/** Pre-fills the form from an AI draft. Unknown fields stay empty for the founder to fill in. */
export function formFromDraft(draft: Record<string, DraftField>): StartupFormValues {
  const values = { ...EMPTY_FORM };
  for (const key of Object.keys(EMPTY_FORM) as (keyof StartupFormValues)[]) {
    const field = draft[key];
    const allowed = key === 'stage' ? STAGES : key === 'profitabilityStatus' ? PROFITABILITY : null;
    const value = asString(field?.value);
    (values as Record<string, string>)[key] =
      allowed && !(allowed as readonly string[]).includes(value) ? '' : value;
  }
  return values;
}
