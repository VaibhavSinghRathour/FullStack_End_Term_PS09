import { randomBytes } from 'node:crypto';
import type { PdfPageText } from '../pdf/pdfText.js';
import { rawExtractionSchema, type ExtractionDraft, type RawExtraction } from './extractionSchema.js';
import { LlmError, type LlmClient } from './llmClient.js';
import {
  buildDeckExtractionSystemPrompt,
  buildDeckExtractionUserPrompt,
} from './prompts/deckExtractionPrompt.js';
import { verifyExtraction } from './verifyExtraction.js';

const MAX_ATTEMPTS = 2; // one retry if the model returns invalid JSON / wrong shape

export interface DeckExtractionResult {
  draft: ExtractionDraft;
  warnings: string[];
  usage: { inputTokens: number | null; outputTokens: number | null };
}

function parseRaw(text: string): RawExtraction | null {
  let json: unknown;
  try {
    // Tolerate a ```json fence, but nothing else.
    json = JSON.parse(text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ''));
  } catch {
    return null;
  }
  const parsed = rawExtractionSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/**
 * Asks the LLM for a structured profile draft, validates it with Zod and verifies it against the deck.
 * The result is ONLY a draft for founder review — it is never saved as a startup by this function.
 */
export async function extractProfileFromDeck(
  pages: PdfPageText[],
  pageCount: number,
  llm: LlmClient,
): Promise<DeckExtractionResult> {
  const boundary = randomBytes(12).toString('hex');
  const request = {
    systemInstruction: buildDeckExtractionSystemPrompt(boundary),
    prompt: buildDeckExtractionUserPrompt(pages, boundary),
  };

  let inputTokens = 0;
  let outputTokens = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await llm.generateJson(request);
    inputTokens += result.inputTokens ?? 0;
    outputTokens += result.outputTokens ?? 0;

    const raw = parseRaw(result.text);
    if (raw) {
      const deckText = pages.map((p) => p.text).join('\n');
      return { ...verifyExtraction(raw, deckText, pageCount), usage: { inputTokens, outputTokens } };
    }
  }
  throw new LlmError('AI_INVALID_RESPONSE', 'The AI returned data in an unexpected format');
}
