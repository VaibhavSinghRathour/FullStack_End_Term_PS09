import { PROFITABILITY, STAGES } from './startupTypes';

export const TEXT_LIMITS = {
  name: 100,
  tagline: 160,
  industry: 80,
  description: 2000,
  problem: 2000,
  solution: 2000,
  product: 2000,
  targetCustomers: 1000,
  marketSize: 1000,
  competitors: 1000,
  uniqueValueProposition: 1000,
  businessModel: 1000,
  revenueModel: 1000,
  pricing: 1000,
  traction: 2000,
  fundingUsage: 1000,
} as const;
export type TextKey = keyof typeof TEXT_LIMITS;

export const MONEY_KEYS = [
  'currentRevenueRupees',
  'monthlyExpensesRupees',
  'fundingRequirementRupees',
  'proposedValuationRupees',
] as const;
export type MoneyKey = (typeof MONEY_KEYS)[number];

export type ProfileKey = TextKey | MoneyKey | 'stage' | 'profitabilityStatus';

/** Display hint only — the server computes the authoritative `profileStatus` / `missingFields`. */
export const REQUIRED_TO_PITCH: ProfileKey[] = [
  'name',
  'industry',
  'description',
  'problem',
  'solution',
  'targetCustomers',
  'businessModel',
  'revenueModel',
  'fundingRequirementRupees',
  'proposedValuationRupees',
  'stage',
];

export const STAGE_LABELS: Record<(typeof STAGES)[number], string> = {
  IDEA: 'Idea',
  PROTOTYPE: 'Prototype',
  MVP: 'MVP',
  EARLY_REVENUE: 'Early revenue',
  GROWTH: 'Growth',
  SCALE: 'Scale',
};

export const PROFITABILITY_LABELS: Record<(typeof PROFITABILITY)[number], string> = {
  PRE_REVENUE: 'Pre-revenue',
  LOSS_MAKING: 'Loss-making',
  BREAK_EVEN: 'Break-even',
  PROFITABLE: 'Profitable',
};

type FieldKind = 'text' | 'textarea' | 'money' | 'select';

export interface FieldConfig {
  key: ProfileKey;
  label: string;
  kind: FieldKind;
  hint?: string;
  options?: { value: string; label: string }[];
}

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export const FORM_SECTIONS: { title: string; fields: FieldConfig[] }[] = [
  {
    title: 'Basics',
    fields: [
      { key: 'name', label: 'Startup name', kind: 'text' },
      { key: 'tagline', label: 'Tagline', kind: 'text', hint: 'One line that explains what you do.' },
      { key: 'industry', label: 'Industry', kind: 'text' },
      { key: 'stage', label: 'Development stage', kind: 'select', options: options(STAGE_LABELS) },
      { key: 'description', label: 'Business description', kind: 'textarea' },
    ],
  },
  {
    title: 'Problem & solution',
    fields: [
      { key: 'problem', label: 'Problem statement', kind: 'textarea' },
      { key: 'solution', label: 'Proposed solution', kind: 'textarea' },
      { key: 'product', label: 'Product / service', kind: 'textarea' },
      { key: 'uniqueValueProposition', label: 'Unique value proposition', kind: 'textarea' },
    ],
  },
  {
    title: 'Market',
    fields: [
      { key: 'targetCustomers', label: 'Target customers', kind: 'textarea' },
      {
        key: 'marketSize',
        label: 'Market size (optional)',
        kind: 'textarea',
        hint: 'Only figures you can source.',
      },
      { key: 'competitors', label: 'Competitors', kind: 'textarea' },
    ],
  },
  {
    title: 'Business model & traction',
    fields: [
      { key: 'businessModel', label: 'Business model', kind: 'textarea' },
      { key: 'revenueModel', label: 'Revenue model', kind: 'textarea' },
      { key: 'pricing', label: 'Pricing', kind: 'textarea' },
      { key: 'traction', label: 'Traction & customer metrics', kind: 'textarea' },
    ],
  },
  {
    title: 'Financials',
    fields: [
      { key: 'currentRevenueRupees', label: 'Current annual revenue (₹)', kind: 'money' },
      { key: 'monthlyExpensesRupees', label: 'Monthly expenses (₹)', kind: 'money' },
      {
        key: 'profitabilityStatus',
        label: 'Profitability',
        kind: 'select',
        options: options(PROFITABILITY_LABELS),
      },
    ],
  },
  {
    title: 'The ask',
    fields: [
      { key: 'fundingRequirementRupees', label: 'Funding requirement (₹)', kind: 'money' },
      {
        key: 'proposedValuationRupees',
        label: 'Proposed valuation (₹)',
        kind: 'money',
        hint: 'Post-money valuation.',
      },
      { key: 'fundingUsage', label: 'Use of funds', kind: 'textarea' },
    ],
  },
];

export const FIELD_LABELS: Record<string, string> = Object.fromEntries(
  FORM_SECTIONS.flatMap((s) => s.fields.map((f) => [f.key, f.label])),
);
