import type { PitchSessionDocument } from '../models/PitchSession.js';
import {
  INVESTOR_IDS,
  MAX_QUESTIONS_PER_INVESTOR,
  MAX_TOTAL_QUESTIONS,
  ROUNDS,
  type InvestorId,
} from '../pitch/pitchRules.js';

/**
 * The ONLY way pitch sessions reach the founder (`rules.md` #3).
 *
 * Explicit whitelist: private answer evaluations, per-investor interest scores,
 * the frozen profile text snapshot sent to AI prompts, and token usage counters
 * are intentionally omitted.
 *
 * @param session - Hydrated {@link PitchSessionDocument} owned by the founder.
 * @returns Public-safe pitch session payload for HTTP responses.
 */
export function toPitchSessionResponse(session: PitchSessionDocument) {
  const turns = session.turns;
  const open = turns.find((t) => t.answer === null) ?? null;
  const questionsByInvestor = Object.fromEntries(
    INVESTOR_IDS.map((id) => [id, turns.filter((t) => t.investorId === id).length]),
  ) as Record<InvestorId, number>;
  const lastRound = turns.at(-1)?.round ?? 1;

  return {
    id: session.id,
    startupId: session.startup.toString(),
    startupName: session.startupName,
    status: session.status,
    endReason: session.endReason,
    phase:
      session.status === 'COMPLETED'
        ? 'COMPLETED'
        : open
          ? 'AWAITING_ANSWER'
          : ('AWAITING_QUESTION' as const),
    currentRound: lastRound,
    rounds: ROUNDS.map((r) => ({ number: r.number, title: r.title })),
    limits: { maxTotalQuestions: MAX_TOTAL_QUESTIONS, maxQuestionsPerInvestor: MAX_QUESTIONS_PER_INVESTOR },
    questionsAsked: turns.length,
    questionsAnswered: turns.filter((t) => t.answer !== null).length,
    questionsByInvestor,
    activeQuestion: open
      ? {
          turnId: open._id.toString(),
          round: open.round,
          investorId: open.investorId,
          question: open.question,
        }
      : null,
    transcript: turns.map((t) => ({
      turnId: t._id.toString(),
      round: t.round,
      investorId: t.investorId,
      question: t.question,
      answer: t.answer,
      askedAt: t.askedAt.toISOString(),
      answeredAt: t.answeredAt?.toISOString() ?? null,
    })),
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
  };
}

/**
 * Compact public summary of a pitch session for listing endpoints (`GET /api/pitch-sessions`).
 *
 * @param session - Hydrated {@link PitchSessionDocument} owned by the founder.
 * @returns Summary metadata without turns or private evaluation state.
 */
export function toPitchSessionSummary(session: PitchSessionDocument) {
  return {
    id: session.id,
    startupId: session.startup.toString(),
    startupName: session.startupName,
    status: session.status,
    questionsAsked: session.turns.length,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}
