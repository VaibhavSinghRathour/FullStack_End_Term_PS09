import { z } from 'zod';
import { AMOUNT_UNITS } from '../services/dealMath.js';
import {
  STARTUP_STAGES,
  TEXT_FIELD_LIMITS,
  type MoneyField,
  type TextField,
} from '../startups/startupFields.js';

/**
 * The EXACT JSON shape Gemini must return. Strict objects: any extra key (e.g. an "investmentDecision"
 * or "systemPrompt" smuggled in by an injected instruction) makes the whole response invalid.
 */

export const FIELD_STATUSES = ['explicit', 'inferred', 'missing'] as const;
export type FieldStatus = (typeof FIELD_STATUSES)[number];
export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

const meta = {
  status: z.enum(FIELD_STATUSES),
  confidence: z.enum(CONFIDENCE_LEVELS).nullable(),
  pages: z.array(z.number().int().min(1).max(1000)).max(20),
  evidence: z.string().max(300).nullable(),
};

const textField = (field: TextField) =>
  z.strictObject({ value: z.string().max(TEXT_FIELD_LIMITS[field]).nullable(), ...meta });

const moneyField = z.strictObject({
  value: z
    .strictObject({
      amount: z.number().nonnegative(), // Zod 4 numbers already reject Infinity/NaN
      unit: z.enum(AMOUNT_UNITS),
      currency: z.enum(['INR', 'USD', 'OTHER']),
      period: z.enum(['annual', 'monthly', 'one_time', 'unspecified']),
    })
    .nullable(),
  ...meta,
});

/** AI field name → startup profile field name for money values. */
export const AI_MONEY_FIELDS = {
  currentRevenue: 'currentRevenueRupees',
  monthlyExpenses: 'monthlyExpensesRupees',
  fundingRequirement: 'fundingRequirementRupees',
  proposedValuation: 'proposedValuationRupees',
} as const satisfies Record<string, MoneyField>;

/** Text fields Gemini extracts (`marketSize` = market opportunity). */
export const AI_TEXT_FIELDS = [
  'name',
  'tagline',
  'industry',
  'description',
  'problem',
  'solution',
  'product',
  'targetCustomers',
  'marketSize',
  'competitors',
  'uniqueValueProposition',
  'businessModel',
  'revenueModel',
  'pricing',
  'traction',
  'fundingUsage',
] as const satisfies readonly TextField[];

export const rawExtractionSchema = z.strictObject({
  fields: z.strictObject({
    name: textField('name'),
    tagline: textField('tagline'),
    industry: textField('industry'),
    description: textField('description'),
    problem: textField('problem'),
    solution: textField('solution'),
    product: textField('product'),
    targetCustomers: textField('targetCustomers'),
    marketSize: textField('marketSize'),
    competitors: textField('competitors'),
    uniqueValueProposition: textField('uniqueValueProposition'),
    businessModel: textField('businessModel'),
    revenueModel: textField('revenueModel'),
    pricing: textField('pricing'),
    traction: textField('traction'),
    fundingUsage: textField('fundingUsage'),
    currentRevenue: moneyField,
    monthlyExpenses: moneyField,
    fundingRequirement: moneyField,
    proposedValuation: moneyField,
    stage: z.strictObject({ value: z.enum(STARTUP_STAGES).nullable(), ...meta }),
  }),
  notes: z.array(z.string().max(300)).max(10),
});

export type RawExtraction = z.infer<typeof rawExtractionSchema>;

/** What the founder's review screen receives, after server-side verification. */
export interface DraftField {
  value: string | number | null;
  status: FieldStatus;
  confidence: Confidence | null;
  pages: number[];
  evidence: string | null;
}

export type ExtractionDraft = Record<string, DraftField>;
