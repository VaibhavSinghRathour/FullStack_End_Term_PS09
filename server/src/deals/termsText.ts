import { describeTerms } from '../lib/publicOffer.js';
import type { TermsFields } from '../models/Offer.js';

const rupees = (n: number | null) => (n === null ? 'n/a' : `₹${n.toLocaleString('en-IN')}`);
const pct = (bp: number | null) => (bp === null ? 'n/a' : `${(bp / 100).toFixed(2)}%`);

/**
 * Plain-text description of terms for AI prompts. All figures are computed by dealMath
 * (via describeTerms); the model is shown them and never asked to calculate.
 */
export function termsText(terms: TermsFields, annualRevenueRupees: number | null): string {
  const d = describeTerms(terms, annualRevenueRupees);
  const lines = [`Deal type: ${d.type}`, `Total investment: ${rupees(d.amountRupees)}`];
  if (d.equityBp !== null) {
    lines.push(
      `Equity: ${pct(d.equityBp)} for ${rupees(d.equityAmountRupees)} (implied post-money valuation ${rupees(d.derived.impliedValuationRupees)})`,
    );
  }
  if (d.interestBp !== null) {
    lines.push(
      `Debt: ${rupees(d.debtAmountRupees)} at ${pct(d.interestBp)} a year over ${String(d.termMonths)} months (total repayment ${rupees(d.derived.totalRepaymentRupees)})`,
    );
  }
  if (d.royaltyBp !== null) {
    lines.push(
      `Royalty: ${pct(d.royaltyBp)} of revenue for up to ${String(d.termMonths)} months, capped at ${rupees(d.derived.royaltyCapRupees)}`,
    );
  }
  return lines.join('\n');
}
