import { isAtLeastPercent, isValidRupees, mulDivRound, percentToBasisPoints } from '../services/dealMath.js';
import {
  DEBT_TERM_MONTHS,
  EQUITY_BP,
  INTEREST_BP,
  MIN_FUNDING_PERCENT_OF_ASK,
  MIXED_MIN_PART_PERCENT,
  ROYALTY_BP,
  ROYALTY_TERM_MONTHS,
  type DealType,
} from './dealRules.js';
import type { ProposedTerms } from './termsSchema.js';

/** Validated terms in storage form: integer rupees and integer basis points only. */
export interface Terms {
  type: DealType;
  amountRupees: number;
  equityBp: number | null;
  equityAmountRupees: number | null;
  debtAmountRupees: number | null;
  interestBp: number | null;
  termMonths: number | null;
  royaltyBp: number | null;
}

export interface FieldProblem {
  field: string;
  message: string;
}

export type TermsResult = { ok: true; terms: Terms } | { ok: false; problems: FieldProblem[] };

/** The amount range allowed for one offer: at least a quarter of the ask, at most the ask and the budget. */
export function allowedAmountRange(
  askRupees: number,
  budgetRupees: number,
): { min: number; max: number } | null {
  const min = mulDivRound(askRupees, MIN_FUNDING_PERCENT_OF_ASK, 100);
  if (min === null) return null;
  const max = Math.min(askRupees, budgetRupees);
  return Math.max(min, 1) <= max ? { min: Math.max(min, 1), max } : null;
}

const inRange = (value: number, range: { min: number; max: number }) =>
  value >= range.min && value <= range.max;

function pct(value: number | null | undefined, field: string, problems: FieldProblem[]): number | null {
  if (value === null || value === undefined) {
    problems.push({ field, message: 'Required for this deal type' });
    return null;
  }
  const bp = percentToBasisPoints(value);
  if (bp === null) problems.push({ field, message: 'Must be a percentage between 0 and 100' });
  return bp;
}

function months(
  value: number | null | undefined,
  range: { min: number; max: number },
  problems: FieldProblem[],
) {
  if (value === null || value === undefined) {
    problems.push({ field: 'termMonths', message: 'Required for this deal type' });
    return null;
  }
  if (!inRange(value, range)) {
    problems.push({
      field: 'termMonths',
      message: `Must be ${String(range.min)}–${String(range.max)} months`,
    });
    return null;
  }
  return value;
}

/**
 * THE gate for deal terms. `proposal` comes from Gemini or the founder and is never trusted: every
 * number is range-checked and converted here. `budgetRupees` is private, so its message is generic.
 */
export function validateTerms(
  proposal: Omit<ProposedTerms, 'type'> & { type: DealType },
  context: { askRupees: number; budgetRupees: number },
): TermsResult {
  const problems: FieldProblem[] = [];
  const { type, amountRupees } = proposal;
  const range = allowedAmountRange(context.askRupees, context.budgetRupees);

  if (!isValidRupees(amountRupees) || amountRupees <= 0) {
    problems.push({ field: 'amountRupees', message: 'Enter a whole-rupee amount above zero' });
  } else if (amountRupees > context.askRupees) {
    problems.push({ field: 'amountRupees', message: 'Cannot be more than the funding requirement' });
  } else if (amountRupees > context.budgetRupees) {
    problems.push({ field: 'amountRupees', message: 'This investor cannot invest that much' });
  } else if (!range || !inRange(amountRupees, range)) {
    problems.push({
      field: 'amountRupees',
      message: `Must be at least ${String(MIN_FUNDING_PERCENT_OF_ASK)}% of the funding requirement`,
    });
  }

  const terms: Terms = {
    type,
    amountRupees,
    equityBp: null,
    equityAmountRupees: null,
    debtAmountRupees: null,
    interestBp: null,
    termMonths: null,
    royaltyBp: null,
  };

  const needsEquity = type === 'EQUITY' || type === 'MIXED';
  const needsDebt = type === 'DEBT' || type === 'MIXED';

  if (needsEquity) {
    const bp = pct(proposal.equityPercent, 'equityPercent', problems);
    if (bp !== null && !inRange(bp, EQUITY_BP)) {
      problems.push({ field: 'equityPercent', message: 'Equity must be 1%–49%' });
    } else {
      terms.equityBp = bp;
    }
  }
  if (needsDebt) {
    const bp = pct(proposal.interestRatePercent, 'interestRatePercent', problems);
    if (bp !== null && !inRange(bp, INTEREST_BP)) {
      problems.push({ field: 'interestRatePercent', message: 'Interest must be 1%–36% a year' });
    } else {
      terms.interestBp = bp;
    }
    terms.termMonths = months(proposal.termMonths, DEBT_TERM_MONTHS, problems);
  }
  if (type === 'ROYALTY') {
    const bp = pct(proposal.royaltyPercent, 'royaltyPercent', problems);
    if (bp !== null && !inRange(bp, ROYALTY_BP)) {
      problems.push({ field: 'royaltyPercent', message: 'Royalty must be 1%–20% of revenue' });
    } else {
      terms.royaltyBp = bp;
    }
    terms.termMonths = months(proposal.termMonths, ROYALTY_TERM_MONTHS, problems);
  }

  // Which parts of the investment buy what.
  if (type === 'EQUITY') terms.equityAmountRupees = amountRupees;
  if (type === 'DEBT') terms.debtAmountRupees = amountRupees;
  if (type === 'MIXED') {
    const equityPart = proposal.equityAmountRupees;
    if (equityPart === null || equityPart === undefined || !isValidRupees(equityPart)) {
      problems.push({ field: 'equityAmountRupees', message: 'Enter the equity part in whole rupees' });
    } else if (
      amountRupees <= 0 ||
      equityPart >= amountRupees ||
      !isAtLeastPercent(equityPart, amountRupees, MIXED_MIN_PART_PERCENT) ||
      !isAtLeastPercent(amountRupees - equityPart, amountRupees, MIXED_MIN_PART_PERCENT)
    ) {
      problems.push({
        field: 'equityAmountRupees',
        message: `Equity and debt parts must each be at least ${String(MIXED_MIN_PART_PERCENT)}% of the total`,
      });
    } else {
      terms.equityAmountRupees = equityPart;
      terms.debtAmountRupees = amountRupees - equityPart;
    }
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, terms };
}

/** True when two validated term sets are identical (used to block duplicate counteroffers). */
export function sameTerms(a: Terms, b: Terms): boolean {
  return (
    a.type === b.type &&
    a.amountRupees === b.amountRupees &&
    a.equityBp === b.equityBp &&
    a.equityAmountRupees === b.equityAmountRupees &&
    a.interestBp === b.interestBp &&
    a.termMonths === b.termMonths &&
    a.royaltyBp === b.royaltyBp
  );
}
