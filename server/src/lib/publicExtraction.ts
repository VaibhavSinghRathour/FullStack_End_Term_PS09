import type { PitchDeckExtractionDocument } from '../models/PitchDeckExtraction.js';

/**
 * Founder-facing view of an extraction draft. Never includes the extracted deck text, prompts,
 * model internals or token usage.
 */
export function toExtractionResponse(extraction: PitchDeckExtractionDocument) {
  return {
    id: extraction.id,
    status: extraction.status,
    failureCode: extraction.failureCode,
    deck: {
      originalName: extraction.deck.originalName,
      sizeBytes: extraction.deck.sizeBytes,
      pageCount: extraction.deck.pageCount,
      textChars: extraction.deck.textChars,
      truncated: extraction.deck.truncated,
    },
    draft: extraction.draft ?? null,
    warnings: extraction.warnings,
    used: extraction.consumedAt !== null,
    expiresAt: extraction.expiresAt.toISOString(),
    createdAt: extraction.createdAt.toISOString(),
  };
}
