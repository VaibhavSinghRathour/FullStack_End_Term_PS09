import { respondToCounter } from '../ai/offerAi.js';
import { LlmError, type LlmClient } from '../ai/llmClient.js';
import { ApiError } from '../lib/apiError.js';
import { Offer, type CounterFields, type OfferDocument } from '../models/Offer.js';
import { PitchSession } from '../models/PitchSession.js';
import { toAiApiError } from '../pitch/pitchService.js';
import { INVESTOR_BUDGET_RUPEES, MAX_COUNTERS_PER_OFFER } from './dealRules.js';
import { finalizeDeal, getOwnOffer, usageInc } from './dealService.js';
import { privateNotesFor } from './privateNotes.js';
import { termsText } from './termsText.js';
import type { CounterInput } from './termsSchema.js';
import { sameTerms, validateTerms } from './validateTerms.js';

export interface CounterOutcome {
  offer: OfferDocument;
  outcome: 'ACCEPTED' | 'REJECTED';
  response: string;
}

/**
 * The founder counters an open offer. The server validates the terms first; Gemini (as that one
 * investor) only answers accept/reject; the server then applies the result atomically.
 *
 * Investor budgets are private: a counter above the budget is never refused with a revealing error.
 * It is simply rejected by the investor, in the same way as any other counter.
 */
export async function counterOffer(
  founderId: string,
  offerId: string,
  input: CounterInput,
  llm: LlmClient | null,
): Promise<CounterOutcome> {
  const offer = await getOwnOffer(founderId, offerId);
  if (offer.status !== 'OPEN' || !offer.terms) {
    throw new ApiError(409, 'OFFER_NOT_OPEN', 'This offer is no longer open');
  }
  if (offer.counters.length >= MAX_COUNTERS_PER_OFFER) {
    throw new ApiError(
      409,
      'COUNTER_LIMIT_REACHED',
      'You have used all your counteroffers for this investor',
    );
  }

  // Validated against the founder's own ask only (so errors cannot reveal the investor's budget).
  const checked = validateTerms(
    { ...input, type: offer.terms.type },
    { askRupees: offer.askRupees, budgetRupees: offer.askRupees },
  );
  if (!checked.ok) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', checked.problems);
  }
  const terms = checked.terms;
  if (sameTerms(terms, offer.terms) || offer.counters.some((c) => sameTerms(terms, c.terms))) {
    throw new ApiError(409, 'DUPLICATE_COUNTER', 'You already proposed these exact terms');
  }

  const counterNumber = offer.counters.length + 1;
  const record = (outcome: CounterFields['outcome'], response: string): Omit<CounterFields, '_id'> => ({
    terms,
    outcome,
    response,
    createdAt: new Date(),
  });

  const reject = async (
    response: string,
    usage?: Parameters<typeof usageInc>[0],
  ): Promise<CounterOutcome> => {
    const updated = await Offer.findOneAndUpdate(
      { _id: offer._id, founder: founderId, status: 'OPEN', version: offer.version },
      { $push: { counters: record('REJECTED', response) }, $inc: usageInc(usage) },
      { returnDocument: 'after' },
    );
    if (!updated)
      throw new ApiError(
        409,
        'OFFER_CONFLICT',
        'This offer changed while you were working on it. Reload and try again.',
      );
    return { offer: updated, outcome: 'REJECTED', response };
  };

  // Over the investor's private budget: rejected by the server, no AI call, no numbers revealed.
  if (terms.amountRupees > INVESTOR_BUDGET_RUPEES[offer.investorId]) {
    return reject("That's more than I'm prepared to put into this deal.");
  }

  if (!llm) throw toAiApiError(new LlmError('AI_NOT_CONFIGURED', 'No AI client'));
  const session = await PitchSession.findOne({ _id: offer.session, founder: founderId });
  if (!session) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Pitch session not found');

  let answer;
  try {
    answer = await respondToCounter(llm, {
      investorId: offer.investorId,
      profileText: session.profileText,
      privateNotes: privateNotesFor(session, offer.investorId).text,
      currentTerms: termsText(offer.terms, offer.annualRevenueRupees),
      counterTerms: termsText(terms, offer.annualRevenueRupees),
      counterNumber,
      maxCounters: MAX_COUNTERS_PER_OFFER,
    });
  } catch (err) {
    throw err instanceof LlmError ? toAiApiError(err) : err;
  }

  if (answer.data.decision === 'REJECT') return reject(answer.data.message, answer.usage);

  const accepted = await finalizeDeal(offer, {
    terms,
    via: 'COUNTER',
    counter: record('ACCEPTED', answer.data.message),
    usage: answer.usage,
  });
  return { offer: accepted, outcome: 'ACCEPTED', response: answer.data.message };
}
