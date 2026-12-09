import { z } from 'zod';

const investorId = z.enum(['aanya', 'marcus', 'kenji', 'eleanor', 'camila']);

/** Founder-facing pitch session. Contains no private evaluations — the server never sends them. */
export const pitchSessionSchema = z.object({
  id: z.string(),
  startupId: z.string(),
  startupName: z.string(),
  status: z.enum(['IN_PROGRESS', 'COMPLETED']),
  endReason: z.enum(['ALL_QUESTIONS_ANSWERED', 'FOUNDER_ENDED']).nullable(),
  phase: z.enum(['AWAITING_QUESTION', 'AWAITING_ANSWER', 'COMPLETED']),
  currentRound: z.number().int(),
  rounds: z.array(z.object({ number: z.number().int(), title: z.string() })),
  limits: z.object({ maxTotalQuestions: z.number().int(), maxQuestionsPerInvestor: z.number().int() }),
  questionsAsked: z.number().int(),
  questionsAnswered: z.number().int(),
  questionsByInvestor: z.record(investorId, z.number().int()),
  activeQuestion: z
    .object({ turnId: z.string(), round: z.number().int(), investorId, question: z.string() })
    .nullable(),
  transcript: z.array(
    z.object({
      turnId: z.string(),
      round: z.number().int(),
      investorId,
      question: z.string(),
      answer: z.string().nullable(),
      askedAt: z.string(),
      answeredAt: z.string().nullable(),
    }),
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
});
export type PitchSession = z.infer<typeof pitchSessionSchema>;

export const pitchSummarySchema = z.object({
  id: z.string(),
  startupId: z.string(),
  startupName: z.string(),
  status: z.enum(['IN_PROGRESS', 'COMPLETED']),
  questionsAsked: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PitchSummary = z.infer<typeof pitchSummarySchema>;

/** Mirrors the server limits; the server re-validates. */
export const ANSWER_MIN = 10;
export const ANSWER_MAX = 2000;

export const answerFormSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(ANSWER_MIN, `Give the investor at least ${String(ANSWER_MIN)} characters`)
    .max(ANSWER_MAX, `Keep it under ${String(ANSWER_MAX)} characters`),
});
export type AnswerFormValues = z.infer<typeof answerFormSchema>;
