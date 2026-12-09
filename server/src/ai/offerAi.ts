import { allowedAmountRange, validateTerms, type Terms } from '../deals/validateTerms.js';
import { counterResponseSchema, offerDecisionSchema, type CounterResponse } from '../deals/termsSchema.js';
import { INVESTOR_PERSONAS } from '../investors/investorPersonas.js';
import type { InvestorId } from '../pitch/pitchRules.js';
import type { LlmClient } from './llmClient.js';
import { buildCounterPrompts, buildOfferPrompts } from './prompts/offerPrompts.js';
import type { TranscriptEntry } from './prompts/investorPrompts.js';
import { newBoundary } from './prompts/untrustedBlock.js';
import { generateStructured } from './structuredCall.js';

export interface AiUsage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}

export type OfferProposal =
  | { kind: 'OFFER'; terms: Terms; explanation: string; usage: AiUsage }
  | { kind: 'PASS'; explanation: string; usage: AiUsage };

const add = (a: AiUsage, b: AiUsage): AiUsage => ({
  calls: a.calls + b.calls,
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
});

const MAX_PROPOSAL_ATTEMPTS = 2;

/**
 * Asks ONE investor persona whether to offer. Gemini proposes; `validateTerms` decides. An invalid
 * proposal is sent back once with the server's reason, and then treated as a pass.
 */
export async function proposeOffer(
  llm: LlmClient,
  input: {
    investorId: InvestorId;
    profileText: string;
    transcript: TranscriptEntry[];
    privateNotes: string;
    askRupees: number;
    budgetRupees: number;
  },
): Promise<OfferProposal> {
  const range = allowedAmountRange(input.askRupees, input.budgetRupees);
  let usage: AiUsage = { calls: 0, inputTokens: 0, outputTokens: 0 };
  const passed = (explanation: string): OfferProposal => ({ kind: 'PASS', explanation, usage });
  if (!range) return passed('This round is outside the size of deal I invest in.');

  let feedback: string | undefined;
  for (let attempt = 1; attempt <= MAX_PROPOSAL_ATTEMPTS; attempt++) {
    const request = buildOfferPrompts({
      persona: INVESTOR_PERSONAS[input.investorId],
      profileText: input.profileText,
      transcript: input.transcript,
      privateNotes: input.privateNotes,
      range,
      boundary: newBoundary(),
      feedback,
    });
    const result = await generateStructured(llm, request, offerDecisionSchema);
    usage = add(usage, result.usage);
    const { decision, explanation, terms } = result.data;
    if (decision === 'PASS') return passed(explanation);
    if (!terms) {
      feedback = 'you chose OFFER but gave no terms';
      continue;
    }
    const checked = validateTerms(terms, { askRupees: input.askRupees, budgetRupees: input.budgetRupees });
    if (checked.ok) return { kind: 'OFFER', terms: checked.terms, explanation, usage };
    feedback = checked.problems.map((p) => `${p.field}: ${p.message}`).join('; ');
  }
  return passed('We could not agree workable terms this time.');
}

/** Asks ONE investor persona to accept or reject an already-validated founder counteroffer. */
export async function respondToCounter(
  llm: LlmClient,
  input: {
    investorId: InvestorId;
    profileText: string;
    privateNotes: string;
    currentTerms: string;
    counterTerms: string;
    counterNumber: number;
    maxCounters: number;
  },
): Promise<{ data: CounterResponse; usage: AiUsage }> {
  const request = buildCounterPrompts({
    persona: INVESTOR_PERSONAS[input.investorId],
    ...input,
    boundary: newBoundary(),
  });
  return generateStructured(llm, request, counterResponseSchema);
}
