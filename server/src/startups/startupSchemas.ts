import { z } from 'zod';
import { MAX_RUPEES } from '../services/dealMath.js';
import {
  PROFITABILITY_STATUSES,
  STARTUP_STAGES,
  TEXT_FIELD_LIMITS,
  type TextField,
} from './startupFields.js';

/** Optional text: trimmed, length-limited; empty string becomes null so fields can be cleared. */
const optionalText = (field: TextField) =>
  z
    .string()
    .trim()
    .max(TEXT_FIELD_LIMITS[field], `Must be at most ${String(TEXT_FIELD_LIMITS[field])} characters`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

const rupees = z
  .number({ error: 'Must be a number' })
  .int('Must be whole rupees (no decimals)')
  .min(0, 'Cannot be negative')
  .max(MAX_RUPEES, 'Amount is too large')
  .nullable()
  .optional();

const nameSchema = z
  .string()
  .trim()
  .min(2, 'Startup name must be at least 2 characters')
  .max(TEXT_FIELD_LIMITS.name, 'Startup name is too long');

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const profileShape = {
  tagline: optionalText('tagline'),
  industry: optionalText('industry'),
  description: optionalText('description'),
  problem: optionalText('problem'),
  solution: optionalText('solution'),
  product: optionalText('product'),
  targetCustomers: optionalText('targetCustomers'),
  marketSize: optionalText('marketSize'),
  competitors: optionalText('competitors'),
  uniqueValueProposition: optionalText('uniqueValueProposition'),
  businessModel: optionalText('businessModel'),
  revenueModel: optionalText('revenueModel'),
  pricing: optionalText('pricing'),
  traction: optionalText('traction'),
  fundingUsage: optionalText('fundingUsage'),
  currentRevenueRupees: rupees,
  monthlyExpensesRupees: rupees,
  fundingRequirementRupees: rupees,
  proposedValuationRupees: rupees,
  profitabilityStatus: z.enum(PROFITABILITY_STATUSES).nullable().optional(),
  stage: z.enum(STARTUP_STAGES).nullable().optional(),
};

/**
 * Creating a startup = saving a profile the founder has REVIEWED. `confirmed: true` is mandatory, so an
 * AI draft can never become a startup without an explicit founder action. `strictObject` rejects
 * server-controlled fields such as `founder`, `profileStatus` or `pitchDeck`.
 */
export const createStartupSchema = z.strictObject({
  name: nameSchema,
  ...profileShape,
  deckExtractionId: objectIdSchema.optional(),
  confirmed: z.literal(true, { error: 'Review and confirm the profile before saving' }),
});

export const updateStartupSchema = z
  .strictObject({ name: nameSchema.optional(), ...profileShape })
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export type CreateStartupInput = z.infer<typeof createStartupSchema>;
export type UpdateStartupInput = z.infer<typeof updateStartupSchema>;
export type StartupProfileInput = Omit<CreateStartupInput, 'confirmed' | 'deckExtractionId'>;
