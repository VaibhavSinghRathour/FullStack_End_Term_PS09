import { proposeOffer } from '../ai/offerAi.js';
import { LlmError, type LlmClient } from '../ai/llmClient.js';
import type { TranscriptEntry } from '../ai/prompts/investorPrompts.js';
import { INVESTOR_PERSONAS } from '../investors/investorPersonas.js';
import { ApiError } from '../lib/apiError.js';
import { toNegotiationResponse } from '../lib/publicOffer.js';
import { Offer, type OfferDocument } from '../models/Offer.js';
import { type PitchSessionDocument } from '../models/PitchSession.js';
import { INVESTOR_IDS, type InvestorId } from '../pitch/pitchRules.js';
import { getOwnSession, toAiApiError } from '../pitch/pitchService.js';
import { getOwnStartup } from '../startups/startupService.js';
import { INVESTOR_BUDGET_RUPEES, MIN_AVERAGE_SCORE_TO_OFFER } from './dealRules.js';

import { privateNotesFor } from './privateNotes.js';
import { allowedAmountRange } from './validateTerms.js';

const order = (id: string) => INVESTOR_IDS.indexOf(id as InvestorId);

async function loadOffers(sessionId: string, founderId: string): Promise<OfferDocument[]> {
  const offers = await Offer.find({ session: sessionId, founder: founderId });
  return offers.sort((a, b) => order(a.investorId) - order(b.investorId));
}

/** Current negotiation state of one of the founder's pitches (offers, deal, status). Public-safe. */
export async function getNegotiation(founderId: string, sessionId: string) {
  const session = await getOwnSession(founderId, sessionId);
  const offers = await loadOffers(session.id, founderId);
  return toNegotiationResponse(
    offers,
    session.dealOfferId?.toString() ?? null,
    session.status === 'COMPLETED',
  );
}

interface Context {
  session: PitchSessionDocument;
  founderId: string;
  startupId: string;
  askRupees: number;
  annualRevenueRupees: number | null;
  transcript: TranscriptEntry[];
}

type Decision = Pick<OfferDocument, 'status' | 'explanation' | 'terms'> & {
  usage?: { calls: number; inputTokens: number; outputTokens: number };
};

const pass = (explanation: string, usage?: Decision['usage']): Decision => ({
  status: 'PASSED',
  explanation,
  terms: null,
  usage,
});

/** The server's own rules run first; Gemini is only asked when an investor could actually offer. */
async function decide(id: InvestorId, ctx: Context, llm: LlmClient): Promise<Decision> {
  const notes = privateNotesFor(ctx.session, id);
  const budget = INVESTOR_BUDGET_RUPEES[id];
  if (notes.answered === 0) return pass("I didn't hear enough from you to make an offer.");
  if (notes.averageScore !== null && notes.averageScore < MIN_AVERAGE_SCORE_TO_OFFER) {
    return pass("Your answers didn't give me enough confidence to invest.");
  }
  if (!allowedAmountRange(ctx.askRupees, budget))
    return pass('This round is outside the size of deal I invest in.');

  let proposal;
  try {
    proposal = await proposeOffer(llm, {
      investorId: id,
      profileText: ctx.session.profileText,
      transcript: ctx.transcript,
      privateNotes: notes.text,
      askRupees: ctx.askRupees,
      budgetRupees: budget,
    });
  } catch (err) {
    // An investor whose reply is unusable (even after a retry) passes, so it cannot block the others.
    // Provider errors (quota, timeout) still propagate so the founder can retry.
    if (err instanceof LlmError && err.code === 'AI_INVALID_RESPONSE')
      return pass("I couldn't put an offer together this time.");
    throw err;
  }
  if (proposal.kind === 'PASS') return pass(proposal.explanation, proposal.usage);
  return { status: 'OPEN', explanation: proposal.explanation, terms: proposal.terms, usage: proposal.usage };
}

const generating = new Map<string, Promise<void>>();

async function generateMissing(
  founderId: string,
  session: PitchSessionDocument,
  llm: LlmClient,
): Promise<void> {
  const existing = new Set((await loadOffers(session.id, founderId)).map((o) => o.investorId));
  const missing = INVESTOR_IDS.filter((id) => !existing.has(id));
  if (missing.length === 0) return;

  const startup = await getOwnStartup(founderId, session.startup.toString()).catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) {
      throw new ApiError(409, 'STARTUP_UNAVAILABLE', 'The startup for this pitch no longer exists');
    }
    throw err;
  });
  const ctx: Context = {
    session,
    founderId,
    startupId: startup.id,
    askRupees: startup.fundingRequirementRupees ?? 0,
    annualRevenueRupees: startup.currentRevenueRupees,
    transcript: session.turns.map((t) => ({
      investorName: INVESTOR_PERSONAS[t.investorId].name,
      round: t.round,
      question: t.question,
      answer: t.answer,
    })),
  };

  // One persona per Gemini call; the five investors decide independently, in parallel.
  const results = await Promise.allSettled(
    missing.map(async (id) => {
      const decision = await decide(id, ctx, llm);
      try {
        await Offer.create({
          session: session._id,
          startup: session.startup,
          founder: founderId,
          investorId: id,
          status: decision.status,
          explanation: decision.explanation,
          terms: decision.terms,
          askRupees: ctx.askRupees,
          annualRevenueRupees: ctx.annualRevenueRupees,
          aiUsage: decision.usage ?? { calls: 0, inputTokens: 0, outputTokens: 0 },
          decidedAt: decision.status === 'PASSED' ? new Date() : null,
        });
      } catch (err) {
        // The unique (session, investor) index already holds a decision: keep it, never duplicate.
        if ((err as { code?: number }).code !== 11000) throw err;
      }
    }),
  );
  const failure = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failure) {
    const reason: unknown = failure.reason;
    throw reason instanceof LlmError ? toAiApiError(reason) : reason;
  }
}

/**
 * After the pitch is completed, asks each investor (independently) whether to make an offer.
 * Idempotent: investors who already decided are never asked again, so retries after an AI error only
 * fill in the missing ones, and nobody can receive two offers.
 */
export async function generateOffers(founderId: string, sessionId: string, llm: LlmClient | null) {
  const session = await getOwnSession(founderId, sessionId);
  if (session.status !== 'COMPLETED') {
    throw new ApiError(409, 'SESSION_NOT_COMPLETED', 'Finish your pitch before investors make offers');
  }
  if (!session.dealOfferId) {
    if (!llm) throw toAiApiError(new LlmError('AI_NOT_CONFIGURED', 'No AI client'));
    const running =
      generating.get(session.id) ??
      generateMissing(founderId, session, llm).finally(() => generating.delete(session.id));
    generating.set(session.id, running);
    await running;
  }
  return getNegotiation(founderId, sessionId);
}
