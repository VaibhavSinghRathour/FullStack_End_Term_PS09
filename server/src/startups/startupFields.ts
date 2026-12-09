/** Single source of truth for startup profile field names, limits and enums (model, Zod and AI share it). */

export const TEXT_FIELD_LIMITS = {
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
export type TextField = keyof typeof TEXT_FIELD_LIMITS;
export const TEXT_FIELDS = Object.keys(TEXT_FIELD_LIMITS) as TextField[];

/** Integer rupees. `currentRevenueRupees` is annual revenue; expenses are monthly. */
export const MONEY_FIELDS = [
  'currentRevenueRupees',
  'monthlyExpensesRupees',
  'fundingRequirementRupees',
  'proposedValuationRupees',
] as const;
export type MoneyField = (typeof MONEY_FIELDS)[number];

export const STARTUP_STAGES = ['IDEA', 'PROTOTYPE', 'MVP', 'EARLY_REVENUE', 'GROWTH', 'SCALE'] as const;
export type StartupStage = (typeof STARTUP_STAGES)[number];

export const PROFITABILITY_STATUSES = ['PRE_REVENUE', 'LOSS_MAKING', 'BREAK_EVEN', 'PROFITABLE'] as const;
export type ProfitabilityStatus = (typeof PROFITABILITY_STATUSES)[number];

/** Fields a profile needs before it can be pitched (Phase 4 will require COMPLETE). */
export const REQUIRED_FOR_COMPLETE = [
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
] as const;

export const MAX_STARTUPS_PER_FOUNDER = 20;
