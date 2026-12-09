import type { LlmClient, LlmRequest } from '../ai/llmClient.js';

/**
 * A fake AI that plays the investors: question prompts get a question, evaluation prompts get an
 * evaluation. `fail` lets a test inject errors for specific calls. Never calls Gemini.
 */
export function investorLlm(
  options: { fail?: (request: LlmRequest, callIndex: number) => Error | null } = {},
) {
  const calls: LlmRequest[] = [];
  const client: LlmClient = {
    model: 'fake-model',
    generateJson(request) {
      const index = calls.push(request) - 1;
      const error = options.fail?.(request, index);
      if (error) return Promise.reject(error);
      const isQuestion = request.systemInstruction.includes('Ask the founder exactly ONE question');
      const text = isQuestion
        ? JSON.stringify({
            question: `Question number ${String(index)}: how will you win customers?`,
            topic: 'customers',
          })
        : JSON.stringify({
            score: 7,
            strengths: ['Clear answer'],
            concerns: ['PRIVATE-CONCERN-MARKER'],
            interestChange: 1,
            note: 'PRIVATE-NOTE-MARKER',
          });
      return Promise.resolve({ text, inputTokens: 10, outputTokens: 5 });
    },
  };
  return { client, calls };
}
