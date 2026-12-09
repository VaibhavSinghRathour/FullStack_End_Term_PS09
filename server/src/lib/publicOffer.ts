import type { OfferDocument, TermsFields } from '../models/Offer.js';
import { MAX_COUNTERS_PER_OFFER } from '../deals/dealRules.js';
import { INVESTOR_IDS } from '../pitch/pitchRules.js';
import {
  debtRepayment,
  estimatedMonthlyRoyaltyRupees,
  impliedValuationRupees,
  remainingEquityBasisPoints,
  royaltyCapRupees,
} from '../services/dealMath.js';

/**
 * Computes all founder-facing derived figures for offer or counteroffer terms using
 * {@link dealMath} exclusively (`rules.md` #2).
 *
 * @param terms - Validated offer terms stored on the server.
 * @param annualRevenueRupees - Startup's annual revenue snapshot for royalty estimates, or `null`.
 * @returns Terms paired with server-computed `derived` metrics.
 */
export function describeTerms(terms: TermsFields, annualRevenueRupees: number | null) {
  const { equityBp, equityAmountRupees, debtAmountRupees, interestBp, termMonths, royaltyBp, amountRupees } =
    terms;
  const repayment =
    debtAmountRupees !== null && interestBp !== null && termMonths !== null
      ? debtRepayment(debtAmountRupees, interestBp, termMonths)
      : null;
  return {
    type: terms.type,
    amountRupees,
    equityBp,
    equityAmountRupees,
    debtAmountRupees,
    interestBp,
    termMonths,
    royaltyBp,
    derived: {
      impliedValuationRupees:
        equityBp !== null && equityAmountRupees !== null
          ? impliedValuationRupees(equityAmountRupees, equityBp)
          : null,
      founderRetainsBp: equityBp !== null ? remainingEquityBasisPoints(equityBp) : null,
      interestRupees: repayment?.interestRupees ?? null,
      totalRepaymentRupees: repayment?.totalRepaymentRupees ?? null,
      monthlyInstallmentRupees: repayment?.monthlyInstallmentRupees ?? null,
      royaltyCapRupees: royaltyBp !== null ? royaltyCapRupees(amountRupees) : null,
      estimatedMonthlyRoyaltyRupees:
        royaltyBp !== null ? estimatedMonthlyRoyaltyRupees(annualRevenueRupees, royaltyBp) : null,
    },
  };
}

/**
 * The ONLY way offers reach the founder. Explicit whitelist: no budgets, evaluations, AI usage,
 * prompts or internal versions.
 */
export function toOfferResponse(offer: OfferDocument) {
  return {
    id: offer.id,
    sessionId: offer.session.toString(),
    investorId: offer.investorId,
    status: offer.status,
    explanation: offer.explanation,
    terms: offer.terms ? describeTerms(offer.terms, offer.annualRevenueRupees) : null,
    agreedVia: offer.agreedVia,
    counters: offer.counters.map((c) => ({
      id: c._id.toString(),
      terms: describeTerms(c.terms, offer.annualRevenueRupees),
      outcome: c.outcome,
      response: c.response,
      createdAt: c.createdAt.toISOString(),
    })),
    countersUsed: offer.counters.length,
    createdAt: offer.createdAt.toISOString(),
    updatedAt: offer.updatedAt.toISOString(),
  };
}

export type OfferResponse = ReturnType<typeof toOfferResponse>;

/**
 * Builds the aggregate negotiation response returned by offer endpoints, deriving overall
 * status (`DEAL`, `PITCH_NOT_FINISHED`, `NOT_STARTED`, `NEGOTIATING`, or `NO_DEAL`).
 *
 * @param offers - Offers belonging to a single pitch session.
 * @param dealOfferId - Accepted offer id on the pitch session, or `null`.
 * @param sessionCompleted - Whether the pitch session has status `COMPLETED`.
 * @returns Public-safe negotiation summary and offer list.
 */
export function toNegotiationResponse(
  offers: OfferDocument[],
  dealOfferId: string | null,
  sessionCompleted: boolean,
) {
  const deal = offers.find((o) => o.id === dealOfferId && o.status === 'ACCEPTED') ?? null;
  const open = offers.filter((o) => o.status === 'OPEN').length;
  const status = deal
    ? 'DEAL'
    : !sessionCompleted
      ? 'PITCH_NOT_FINISHED'
      : offers.length < INVESTOR_IDS.length
        ? 'NOT_STARTED'
        : open > 0
          ? 'NEGOTIATING'
          : 'NO_DEAL';
  return {
    status,
    offersReady: offers.length === INVESTOR_IDS.length,
    limits: { maxCounters: MAX_COUNTERS_PER_OFFER },
    deal: deal ? toOfferResponse(deal) : null,
    offers: offers.map(toOfferResponse),
  };
}
