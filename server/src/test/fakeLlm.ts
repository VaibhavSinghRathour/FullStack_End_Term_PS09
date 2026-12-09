import type { LlmClient, LlmRequest } from '../ai/llmClient.js';

/**
 * A fake AI client: returns the queued responses in order (strings or thrown errors) and records
 * every request. Tests never call Gemini or spend real quota.
 */
export function fakeLlm(responses: (string | Error)[]) {
  const calls: LlmRequest[] = [];
  const queue = [...responses];
  const client: LlmClient = {
    model: 'fake-model',
    generateJson(request) {
      calls.push(request);
      const next = queue.shift();
      if (next === undefined) return Promise.reject(new Error('fakeLlm: no more queued responses'));
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve({ text: next, inputTokens: 100, outputTokens: 50 });
    },
  };
  return { client, calls };
}
