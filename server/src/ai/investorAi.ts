import { INVESTOR_PERSONAS } from '../investors/investorPersonas.js';
import { getRound, type InvestorId, type RoundNumber } from '../pitch/pitchRules.js';
import type { LlmClient } from './llmClient.js';
import {
  answerEvaluationSchema,
  investorQuestionSchema,
  type AnswerEvaluation,
  type InvestorQuestion,
} from './pitchSchemas.js';
import {
  buildEvaluationPrompts,
  buildQuestionPrompts,
  type TranscriptEntry,
} from './prompts/investorPrompts.js';
import { newBoundary } from './prompts/untrustedBlock.js';
import { generateStructured, type StructuredResult } from './structuredCall.js';

/** Removes any delimiter-looking text the model may echo, so it never reaches the founder. */
function sanitizeQuestion(q: InvestorQuestion): InvestorQuestion {
  const strip = (s: string) => s.replace(/<<<[^>]{0,80}>>>/g, '').trim();
  return { question: strip(q.question), topic: strip(q.topic) };
}

/** One Gemini call, one persona: the investor the SERVER selected asks one question. */
export async function generateInvestorQuestion(
  llm: LlmClient,
  input: { investorId: InvestorId; round: RoundNumber; profileText: string; transcript: TranscriptEntry[] },
): Promise<StructuredResult<InvestorQuestion>> {
  const request = buildQuestionPrompts({
    persona: INVESTOR_PERSONAS[input.investorId],
    round: getRound(input.round),
    profileText: input.profileText,
    transcript: input.transcript,
    boundary: newBoundary(),
  });
  const result = await generateStructured(llm, request, investorQuestionSchema);
  return { ...result, data: sanitizeQuestion(result.data) };
}

/** One Gemini call, one persona: a PRIVATE evaluation of the founder's answer. */
export async function evaluateFounderAnswer(
  llm: LlmClient,
  input: {
    investorId: InvestorId;
    round: RoundNumber;
    profileText: string;
    question: string;
    answer: string;
  },
): Promise<StructuredResult<AnswerEvaluation>> {
  const request = buildEvaluationPrompts({
    persona: INVESTOR_PERSONAS[input.investorId],
    round: getRound(input.round),
    profileText: input.profileText,
    question: input.question,
    answer: input.answer,
    boundary: newBoundary(),
  });
  return generateStructured(llm, request, answerEvaluationSchema);
}
