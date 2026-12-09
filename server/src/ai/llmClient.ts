import type { AiFailureCode } from '../models/PitchDeckExtraction.js';

export interface LlmRequest {
  systemInstruction: string;
  prompt: string;
}

export interface LlmResult {
  text: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

/** Minimal interface the app depends on, so tests can inject a fake and never call a real API. */
export interface LlmClient {
  readonly model: string;
  generateJson(request: LlmRequest): Promise<LlmResult>;
}

/** A failure from the AI provider, mapped to a safe code. Messages never contain keys or prompts. */
export class LlmError extends Error {
  constructor(
    public readonly code: AiFailureCode,
    message: string,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}
