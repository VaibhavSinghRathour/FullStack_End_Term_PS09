import type { z } from 'zod';
import { LlmError, type LlmClient, type LlmRequest } from './llmClient.js';

const MAX_ATTEMPTS = 2; // one retry when the model returns invalid JSON or the wrong shape

export interface StructuredResult<T> {
  data: T;
  usage: { inputTokens: number; outputTokens: number; calls: number };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')) as unknown;
  } catch {
    return undefined;
  }
}

/** Calls the LLM and returns Zod-validated JSON, or throws LlmError('AI_INVALID_RESPONSE'). */
export async function generateStructured<T extends z.ZodType>(
  llm: LlmClient,
  request: LlmRequest,
  schema: T,
): Promise<StructuredResult<z.output<T>>> {
  const usage = { inputTokens: 0, outputTokens: 0, calls: 0 };
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await llm.generateJson(request);
    usage.calls += 1;
    usage.inputTokens += result.inputTokens ?? 0;
    usage.outputTokens += result.outputTokens ?? 0;
    const parsed = schema.safeParse(parseJson(result.text));
    if (parsed.success) return { data: parsed.data, usage };
  }
  throw new LlmError('AI_INVALID_RESPONSE', 'The AI returned data in an unexpected format');
}
