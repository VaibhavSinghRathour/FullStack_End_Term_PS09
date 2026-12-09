import { toRupees } from '../services/dealMath.js';
import {
  AI_MONEY_FIELDS,
  AI_TEXT_FIELDS,
  type DraftField,
  type ExtractionDraft,
  type RawExtraction,
} from './extractionSchema.js';

/**
 * Deterministic, server-side checks on Gemini's output ("the LLM proposes; the server disposes"):
 *  - "explicit" claims must quote evidence that really appears in the deck text;
 *  - financial figures and market statistics are kept ONLY when explicit and verified;
 *  - money is converted to integer rupees by dealMath (never by the AI);
 *  - page references outside the document are dropped.
 */

const MISSING: DraftField = { value: null, status: 'missing', confidence: null, pages: [], evidence: null };

const LABELS: Record<string, string> = {
  marketSize: 'market size',
  currentRevenueRupees: 'current revenue',
  monthlyExpensesRupees: 'monthly expenses',
  fundingRequirementRupees: 'funding requirement',
  proposedValuationRupees: 'proposed valuation',
};

const normalizeForMatch = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9₹]+/g, ' ')
    .trim();

interface RawMeta {
  status: DraftField['status'];
  confidence: DraftField['confidence'];
  pages: number[];
  evidence: string | null;
}

/**
 * Verifies a raw AI extraction draft against the actual PDF deck text and page count.
 *
 * - Unverified `explicit` text fields are downgraded to `inferred` with `low` confidence.
 * - `marketSize` and money fields are kept only when `explicit` and verified in the deck text.
 * - Non-INR currencies and mismatched periods (monthly revenue, annual expenses) are dropped with warnings.
 * - Rupee conversion is delegated exclusively to {@link toRupees}.
 *
 * @param raw - Schema-validated raw extraction returned by Gemini.
 * @param deckText - Concatenated plain text extracted from the PDF.
 * @param pageCount - Total pages in the PDF document.
 * @returns Verified {@link ExtractionDraft} and founder-facing warning messages.
 */
export function verifyExtraction(
  raw: RawExtraction,
  deckText: string,
  pageCount: number,
): { draft: ExtractionDraft; warnings: string[] } {
  const haystack = normalizeForMatch(deckText);
  const warnings: string[] = [];

  const evidenceFound = (evidence: string | null) => {
    if (!evidence) return false;
    const needle = normalizeForMatch(evidence);
    return needle.length >= 3 && haystack.includes(needle);
  };

  const base = (field: RawMeta): Omit<DraftField, 'value'> => ({
    status: field.status,
    confidence: field.confidence,
    pages: [...new Set(field.pages.filter((p) => p >= 1 && p <= pageCount))].sort((a, b) => a - b),
    evidence: field.evidence,
  });

  const draft: ExtractionDraft = {};

  // Text fields
  for (const key of AI_TEXT_FIELDS) {
    const field = raw.fields[key];
    const value = field.value?.trim() ?? '';
    if (field.status === 'missing' || value === '') {
      draft[key] = MISSING;
      continue;
    }
    const verified = evidenceFound(field.evidence);
    const strict = key === 'marketSize'; // market statistics must never be invented

    if (strict && (field.status !== 'explicit' || !verified)) {
      warnings.push(`Removed ${LABELS[key] ?? key}: it could not be verified in the deck.`);
      draft[key] = MISSING;
      continue;
    }
    if (field.status === 'explicit' && !verified) {
      // Keep the suggestion, but be honest that it was not found verbatim.
      draft[key] = { ...base(field), value, status: 'inferred', confidence: 'low', evidence: null };
      continue;
    }
    draft[key] = { ...base(field), value, confidence: field.confidence ?? 'medium' };
  }

  // Money fields — explicit + verified + INR only; converted by dealMath.
  for (const [aiKey, profileKey] of Object.entries(AI_MONEY_FIELDS) as [
    keyof typeof AI_MONEY_FIELDS,
    (typeof AI_MONEY_FIELDS)[keyof typeof AI_MONEY_FIELDS],
  ][]) {
    const field = raw.fields[aiKey];
    const label = LABELS[profileKey] ?? profileKey;
    if (field.status === 'missing' || !field.value) {
      draft[profileKey] = MISSING;
      continue;
    }
    if (field.status !== 'explicit' || !evidenceFound(field.evidence)) {
      warnings.push(`Removed ${label}: financial figures are only kept when stated in the deck.`);
      draft[profileKey] = MISSING;
      continue;
    }
    const { amount, unit, currency, period } = field.value;
    if (currency !== 'INR') {
      warnings.push(`The deck states ${label} in ${currency}. Enter the rupee amount yourself.`);
      draft[profileKey] = MISSING;
      continue;
    }
    if (profileKey === 'currentRevenueRupees' && period === 'monthly') {
      warnings.push('The deck states monthly revenue. Enter your annual revenue yourself.');
      draft[profileKey] = MISSING;
      continue;
    }
    if (profileKey === 'monthlyExpensesRupees' && period === 'annual') {
      warnings.push('The deck states annual expenses. Enter your monthly expenses yourself.');
      draft[profileKey] = MISSING;
      continue;
    }
    const rupees = toRupees(amount, unit);
    if (rupees === null) {
      warnings.push(`Removed ${label}: the amount is out of range.`);
      draft[profileKey] = MISSING;
      continue;
    }
    draft[profileKey] = { ...base(field), value: rupees, status: 'explicit' };
  }

  // Stage
  const stage = raw.fields.stage;
  draft.stage =
    stage.status === 'missing' || !stage.value
      ? MISSING
      : { ...base(stage), value: stage.value, confidence: stage.confidence ?? 'low' };

  return { draft, warnings: [...warnings, ...raw.notes] };
}
