import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { extractProfileFromDeck } from '../ai/deckExtraction.js';
import { LlmError, type LlmClient } from '../ai/llmClient.js';
import type { AppConfig } from '../config/appConfig.js';
import { ApiError } from '../lib/apiError.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { toExtractionResponse } from '../lib/publicExtraction.js';
import { authenticate } from '../middleware/authenticate.js';
import { deckUploadRateLimiter } from '../middleware/rateLimit.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { requireRole } from '../middleware/requireRole.js';
import {
  EXTRACTION_TTL_MS,
  PitchDeckExtraction,
  type AiFailureCode,
  type PitchDeckExtractionFields,
} from '../models/PitchDeckExtraction.js';
import { extractPdfText } from '../pdf/pdfText.js';
import { assertPdfUpload, receiveDeck, safeDisplayName } from '../pdf/pdfUpload.js';
import { objectIdSchema } from '../startups/startupSchemas.js';

type ExtractionOutcome = Pick<
  PitchDeckExtractionFields,
  'status' | 'failureCode' | 'draft' | 'warnings' | 'aiModel' | 'usage'
>;

const noUsage = { inputTokens: null, outputTokens: null };

function aiFailure(code: AiFailureCode, warnings: string[]): ExtractionOutcome {
  return { status: 'AI_FAILED', failureCode: code, draft: null, warnings, aiModel: null, usage: noUsage };
}

/**
 * Upload a pitch deck → extract text → ask the AI for a DRAFT profile. Nothing here creates a startup:
 * the founder must review the draft and confirm it via POST /api/startups.
 */
export function createPitchDeckRouter(config: AppConfig, llm: LlmClient | null): Router {
  const router = Router();
  router.use(requireDatabase, authenticate(config.auth.jwtSecret), requireRole('FOUNDER'));

  router.post(
    '/',
    deckUploadRateLimiter(config.rateLimit.deckUploadsPerHour),
    receiveDeck,
    async (req, res) => {
      const file = req.file;
      assertPdfUpload(file);
      const text = await extractPdfText(file.buffer);
      const warnings = text.truncated
        ? ['The deck is long; only the first part of its text was analysed.']
        : [];

      let outcome: ExtractionOutcome;
      if (!text.hasText) {
        outcome = {
          status: 'NO_TEXT',
          failureCode: null,
          draft: null,
          warnings: [
            'No selectable text was found — this looks like a scanned or image-only deck. Please enter details manually.',
          ],
          aiModel: null,
          usage: noUsage,
        };
      } else if (!llm) {
        outcome = aiFailure('AI_NOT_CONFIGURED', [
          ...warnings,
          'AI extraction is not configured on this server.',
        ]);
      } else {
        try {
          const result = await extractProfileFromDeck(text.pages, text.pageCount, llm);
          outcome = {
            status: 'EXTRACTED',
            failureCode: null,
            draft: result.draft,
            warnings: [...warnings, ...result.warnings],
            aiModel: llm.model,
            usage: result.usage,
          };
        } catch (err) {
          if (!(err instanceof LlmError)) throw err;
          console.warn(`[ai] Deck extraction failed: ${err.code}`); // code only — never prompts or keys
          outcome = aiFailure(err.code, [...warnings, err.message]);
        }
      }

      const extraction = await PitchDeckExtraction.create({
        owner: req.authUser?.id,
        deck: {
          deckId: randomUUID(),
          originalName: safeDisplayName(file.originalname),
          sizeBytes: file.size,
          pageCount: text.pageCount,
          textChars: text.textChars,
          truncated: text.truncated,
        },
        ...outcome,
        expiresAt: new Date(Date.now() + EXTRACTION_TTL_MS),
      });
      // The buffer is released when the request ends; the file is never written to disk.
      sendSuccess(res, { extraction: toExtractionResponse(extraction) }, 'Pitch deck processed', 201);
    },
  );

  router.get('/:id', async (req, res) => {
    const notFound = new ApiError(404, 'EXTRACTION_NOT_FOUND', 'Pitch deck extraction not found');
    if (!objectIdSchema.safeParse(req.params.id).success) throw notFound;
    const extraction = await PitchDeckExtraction.findOne({ _id: req.params.id, owner: req.authUser?.id });
    if (!extraction) throw notFound;
    sendSuccess(res, { extraction: toExtractionResponse(extraction) }, 'OK');
  });

  return router;
}
