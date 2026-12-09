import { z } from 'zod';

export const STAGES = ['IDEA', 'PROTOTYPE', 'MVP', 'EARLY_REVENUE', 'GROWTH', 'SCALE'] as const;
export const PROFITABILITY = ['PRE_REVENUE', 'LOSS_MAKING', 'BREAK_EVEN', 'PROFITABLE'] as const;

const text = z.string().nullable();
const rupees = z.number().int().nonnegative().nullable();

/** Startup as returned by the API. All money is integer rupees computed/validated by the server. */
export const startupSchema = z.object({
  id: z.string(),
  name: z.string(),
  tagline: text,
  industry: text,
  description: text,
  problem: text,
  solution: text,
  product: text,
  targetCustomers: text,
  marketSize: text,
  competitors: text,
  uniqueValueProposition: text,
  businessModel: text,
  revenueModel: text,
  pricing: text,
  traction: text,
  fundingUsage: text,
  currentRevenueRupees: rupees,
  monthlyExpensesRupees: rupees,
  fundingRequirementRupees: rupees,
  proposedValuationRupees: rupees,
  profitabilityStatus: z.enum(PROFITABILITY).nullable(),
  stage: z.enum(STAGES).nullable(),
  source: z.enum(['MANUAL', 'PDF_EXTRACTION']),
  profileStatus: z.enum(['INCOMPLETE', 'COMPLETE']),
  missingFields: z.array(z.string()),
  pitchDeck: z
    .object({
      originalName: z.string(),
      sizeBytes: z.number(),
      pageCount: z.number(),
      extractionStatus: z.string(),
      uploadedAt: z.string(),
    })
    .nullable(),
  derived: z.object({ impliedEquityBasisPoints: z.number().int().nullable() }),
  confirmedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Startup = z.infer<typeof startupSchema>;

export const draftFieldSchema = z.object({
  value: z.union([z.string(), z.number()]).nullable(),
  status: z.enum(['explicit', 'inferred', 'missing']),
  confidence: z.enum(['high', 'medium', 'low']).nullable(),
  pages: z.array(z.number()),
  evidence: z.string().nullable(),
});
export type DraftField = z.infer<typeof draftFieldSchema>;

export const extractionSchema = z.object({
  id: z.string(),
  status: z.enum(['EXTRACTED', 'NO_TEXT', 'AI_FAILED']),
  failureCode: z.string().nullable(),
  deck: z.object({
    originalName: z.string(),
    sizeBytes: z.number(),
    pageCount: z.number(),
    textChars: z.number(),
    truncated: z.boolean(),
  }),
  draft: z.record(z.string(), draftFieldSchema).nullable(),
  warnings: z.array(z.string()),
  used: z.boolean(),
  expiresAt: z.string(),
  createdAt: z.string(),
});
export type Extraction = z.infer<typeof extractionSchema>;
