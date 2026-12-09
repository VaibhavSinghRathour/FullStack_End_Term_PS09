import { ApiError as GeminiApiError, GoogleGenAI } from '@google/genai';
import { LlmError, type LlmClient, type LlmRequest, type LlmResult } from './llmClient.js';

export interface GeminiOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
}

/** Maps SDK/network failures to stable codes. Messages never include the key or request body. */
export function toLlmError(err: unknown): LlmError {
  if (err instanceof GeminiApiError) {
    if (err.status === 429) return new LlmError('AI_RATE_LIMITED', 'Gemini quota or rate limit reached');
    if (err.status === 401 || err.status === 403) {
      return new LlmError('AI_AUTH', 'Gemini rejected the API key or model access');
    }
    if (err.status === 408 || err.status === 504) return new LlmError('AI_TIMEOUT', 'Gemini timed out');
    return new LlmError('AI_ERROR', `Gemini request failed (HTTP ${String(err.status)})`);
  }
  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
    return new LlmError('AI_TIMEOUT', 'Gemini did not respond in time');
  }
  return new LlmError('AI_ERROR', 'Gemini request failed');
}

const TRANSIENT_STATUSES = [500, 502, 503];

/** Gemini often answers 503 ("high demand") for a moment; retry a couple of times before giving up. */
export async function retryTransient<T>(
  work: () => Promise<T>,
  delaysMs: number[] = [1000, 2500],
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await work();
    } catch (err) {
      const delay = delaysMs[attempt];
      if (
        delay === undefined ||
        !(err instanceof GeminiApiError) ||
        !TRANSIENT_STATUSES.includes(err.status)
      ) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** Server-side only. The API key stays inside this closure and is never logged or returned. */
export function createGeminiClient({ apiKey, model, timeoutMs }: GeminiOptions): LlmClient {
  const ai = new GoogleGenAI({ apiKey });

  return {
    model,
    async generateJson({ systemInstruction, prompt }: LlmRequest): Promise<LlmResult> {
      try {
        const response = await retryTransient(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              temperature: 0.1,
              abortSignal: AbortSignal.timeout(timeoutMs),
              httpOptions: { timeout: timeoutMs },
            },
          }),
        );
        return {
          text: response.text ?? '',
          inputTokens: response.usageMetadata?.promptTokenCount ?? null,
          outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
        };
      } catch (err) {
        throw toLlmError(err);
      }
    },
  };
}
