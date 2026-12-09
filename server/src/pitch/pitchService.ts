import { Types } from 'mongoose';
import { evaluateFounderAnswer, generateInvestorQuestion } from '../ai/investorAi.js';
import { LlmError, type LlmClient } from '../ai/llmClient.js';
import type { TranscriptEntry } from '../ai/prompts/investorPrompts.js';
import { INVESTOR_PERSONAS } from '../investors/investorPersonas.js';
import { ApiError } from '../lib/apiError.js';
import { PitchSession, type PitchSessionDocument } from '../models/PitchSession.js';
import { objectIdSchema } from '../startups/startupSchemas.js';
import { getOwnStartup } from '../startups/startupService.js';
import { planNextSpeaker } from './investorSelection.js';
import { buildProfileText } from './profileText.js';
import type { RoundNumber } from './pitchRules.js';

const notFound = () => new ApiError(404, 'SESSION_NOT_FOUND', 'Pitch session not found');
const conflict = () =>
  new ApiError(409, 'SESSION_CONFLICT', 'This pitch was updated in another request. Reload and try again.');

/** Maps provider failures to safe, user-facing API errors. The session state is left unchanged. */
export function toAiApiError(err: LlmError): ApiError {
  // LlmError messages never contain the API key or prompts, so this is safe to log.
  if (!process.env.VITEST) console.warn(`[ai] ${err.code}: ${err.message}`);
  switch (err.code) {
    case 'AI_NOT_CONFIGURED':
      return new ApiError(503, 'AI_UNAVAILABLE', 'The AI investors are not configured on this server.');
    case 'AI_RATE_LIMITED':
      return new ApiError(
        429,
        'AI_RATE_LIMITED',
        'The investors need a moment (AI quota reached). Try again shortly.',
      );
    case 'AI_TIMEOUT':
      return new ApiError(504, 'AI_TIMEOUT', 'The investor took too long to respond. Please try again.');
    default:
      return new ApiError(502, 'AI_ERROR', 'The investor could not respond right now. Please try again.');
  }
}

function requireLlm(llm: LlmClient | null): LlmClient {
  if (!llm) throw toAiApiError(new LlmError('AI_NOT_CONFIGURED', 'No AI client'));
  return llm;
}

async function withAi<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof LlmError) throw toAiApiError(err);
    throw err;
  }
}

export async function getOwnSession(founderId: string, sessionId: string): Promise<PitchSessionDocument> {
  if (!objectIdSchema.safeParse(sessionId).success) throw notFound();
  const session = await PitchSession.findOne({ _id: sessionId, founder: founderId });
  if (!session) throw notFound();
  return session;
}

export async function listOwnSessions(founderId: string, startupId?: string) {
  const filter: Record<string, unknown> = { founder: founderId };
  if (startupId) {
    if (!objectIdSchema.safeParse(startupId).success) return [];
    filter.startup = startupId;
  }
  return PitchSession.find(filter).sort({ createdAt: -1 }).limit(20);
}

/**
 * Starts a pitch for a COMPLETE, owned startup — or returns the unfinished one (resume).
 * No question is generated here; the client calls `ensureNextQuestion` next.
 */
export async function startPitch(
  founderId: string,
  startupId: string,
  llm: LlmClient | null,
): Promise<{ session: PitchSessionDocument; resumed: boolean }> {
  const startup = await getOwnStartup(founderId, startupId);
  const existing = await PitchSession.findOne({
    startup: startup._id,
    founder: founderId,
    status: 'IN_PROGRESS',
  });
  if (existing) return { session: existing, resumed: true };

  if (startup.profileStatus !== 'COMPLETE') {
    throw new ApiError(422, 'PROFILE_INCOMPLETE', 'Complete your startup profile before pitching', {
      missingFields: startup.missingFields,
    });
  }
  requireLlm(llm);

  try {
    const session = await PitchSession.create({
      founder: founderId,
      startup: startup._id,
      startupName: startup.name,
      profileText: buildProfileText(startup),
    });
    return { session, resumed: false };
  } catch (err) {
    // A concurrent start won the race (unique partial index) — resume that one.
    if ((err as { code?: number }).code === 11000) {
      const winner = await PitchSession.findOne({
        startup: startup._id,
        founder: founderId,
        status: 'IN_PROGRESS',
      });
      if (winner) return { session: winner, resumed: true };
    }
    throw err;
  }
}

function transcriptOf(session: PitchSessionDocument): TranscriptEntry[] {
  return session.turns.map((t) => ({
    investorName: INVESTOR_PERSONAS[t.investorId].name,
    round: t.round,
    question: t.question,
    answer: t.answer,
  }));
}

async function completeSession(
  session: PitchSessionDocument,
  reason: 'ALL_QUESTIONS_ANSWERED' | 'FOUNDER_ENDED',
) {
  const updated = await PitchSession.findOneAndUpdate(
    { _id: session._id, version: session.version, status: 'IN_PROGRESS' },
    { $set: { status: 'COMPLETED', endReason: reason, completedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated) throw conflict();
  return updated;
}

/**
 * Makes sure there is an open question. Idempotent: if one is already waiting, it is returned unchanged.
 * The SERVER picks the round and the investor; the AI only words the question.
 */
export async function ensureNextQuestion(
  founderId: string,
  sessionId: string,
  llm: LlmClient | null,
  random: () => number = Math.random,
): Promise<PitchSessionDocument> {
  const session = await getOwnSession(founderId, sessionId);
  if (session.status === 'COMPLETED') {
    throw new ApiError(409, 'SESSION_COMPLETED', 'This pitch session has finished');
  }
  if (session.turns.some((t) => t.answer === null)) return session;

  const next = planNextSpeaker(session.turns, random);
  if (!next) return completeSession(session, 'ALL_QUESTIONS_ANSWERED');

  const client = requireLlm(llm);
  const { data, usage } = await withAi(() =>
    generateInvestorQuestion(client, {
      investorId: next.investorId,
      round: next.round,
      profileText: session.profileText,
      transcript: transcriptOf(session),
    }),
  );

  const updated = await PitchSession.findOneAndUpdate(
    // Version check: a concurrent request that already added a question makes this one fail with 409.
    { _id: session._id, founder: founderId, version: session.version, status: 'IN_PROGRESS' },
    {
      $push: {
        turns: {
          _id: new Types.ObjectId(),
          round: next.round,
          investorId: next.investorId,
          question: data.question,
          topic: data.topic,
          askedAt: new Date(),
        },
      },
      $inc: {
        version: 1,
        'aiUsage.calls': usage.calls,
        'aiUsage.inputTokens': usage.inputTokens,
        'aiUsage.outputTokens': usage.outputTokens,
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw conflict();
  return updated;
}

/**
 * Records the founder's answer to the open question, then has the asking investor evaluate it PRIVATELY.
 * If the evaluation fails, the answer is still saved (evaluationStatus FAILED) so the pitch can continue.
 */
export async function submitAnswer(
  founderId: string,
  sessionId: string,
  input: { turnId: string; answer: string },
  llm: LlmClient | null,
): Promise<PitchSessionDocument> {
  const session = await getOwnSession(founderId, sessionId);
  if (session.status === 'COMPLETED') {
    throw new ApiError(409, 'SESSION_COMPLETED', 'This pitch session has finished');
  }
  const turn = session.turns.find((t) => t.answer === null);
  if (!turn || turn._id.toString() !== input.turnId) {
    throw new ApiError(
      409,
      'NOT_CURRENT_QUESTION',
      'That question is not waiting for an answer. Reload the pitch.',
    );
  }

  const answered = await PitchSession.findOneAndUpdate(
    {
      _id: session._id,
      founder: founderId,
      version: session.version,
      status: 'IN_PROGRESS',
      turns: { $elemMatch: { _id: turn._id, answer: null } },
    },
    {
      $set: { 'turns.$.answer': input.answer, 'turns.$.answeredAt': new Date() },
      $inc: { version: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!answered) throw conflict();

  let evaluated = answered;
  if (llm) {
    try {
      const { data, usage } = await evaluateFounderAnswer(llm, {
        investorId: turn.investorId,
        round: turn.round as RoundNumber,
        profileText: session.profileText,
        question: turn.question,
        answer: input.answer,
      });
      // Only private fields change here, so no version bump is needed.
      evaluated =
        (await PitchSession.findOneAndUpdate(
          { _id: session._id, 'turns._id': turn._id },
          {
            $set: { 'turns.$.evaluation': data, 'turns.$.evaluationStatus': 'DONE' },
            $inc: {
              [`investorInterest.${turn.investorId}`]: data.interestChange,
              'aiUsage.calls': usage.calls,
              'aiUsage.inputTokens': usage.inputTokens,
              'aiUsage.outputTokens': usage.outputTokens,
            },
          },
          { returnDocument: 'after' },
        )) ?? answered;
    } catch (err) {
      if (!(err instanceof LlmError)) throw err;
      console.warn(`[ai] Answer evaluation failed: ${err.code}`);
      evaluated =
        (await PitchSession.findOneAndUpdate(
          { _id: session._id, 'turns._id': turn._id },
          { $set: { 'turns.$.evaluationStatus': 'FAILED' } },
          { returnDocument: 'after' },
        )) ?? answered;
    }
  }

  // The server — not the AI — decides when the pitch is over.
  if (!planNextSpeaker(evaluated.turns)) return completeSession(evaluated, 'ALL_QUESTIONS_ANSWERED');
  return evaluated;
}

/** The founder leaves early. Unanswered questions stay in the transcript, unanswered. */
export async function endPitch(founderId: string, sessionId: string): Promise<PitchSessionDocument> {
  const session = await getOwnSession(founderId, sessionId);
  if (session.status === 'COMPLETED') return session;
  return completeSession(session, 'FOUNDER_ENDED');
}
