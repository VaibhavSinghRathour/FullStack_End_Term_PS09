import { z } from 'zod';

/** What an investor persona may return when asking a question. Nothing else is accepted. */
export const investorQuestionSchema = z.strictObject({
  question: z.string().trim().min(10).max(500),
  topic: z.string().trim().min(2).max(60),
});
export type InvestorQuestion = z.infer<typeof investorQuestionSchema>;

const point = z.string().trim().min(2).max(200);

/**
 * PRIVATE evaluation of a founder answer. Stored server-side only; never sent to the browser.
 * `interestChange` is a proposal — the server clamps and applies it.
 */
export const answerEvaluationSchema = z.strictObject({
  score: z.number().int().min(1).max(10),
  strengths: z.array(point).max(3),
  concerns: z.array(point).max(3),
  interestChange: z.number().int().min(-2).max(2),
  note: z.string().trim().max(300),
});
export type AnswerEvaluation = z.infer<typeof answerEvaluationSchema>;
