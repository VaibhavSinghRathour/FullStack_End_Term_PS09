import { Router } from 'express';
import { z } from 'zod';
import type { LlmClient } from '../ai/llmClient.js';
import type { AppConfig } from '../config/appConfig.js';
import { counterOffer } from '../deals/counterService.js';
import { acceptOffer, getOwnOffer, rejectOffer } from '../deals/dealService.js';
import { generateOffers, getNegotiation } from '../deals/offerService.js';
import { counterInputSchema } from '../deals/termsSchema.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { parseInput } from '../lib/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { pitchAiRateLimiter } from '../middleware/rateLimit.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { requireRole } from '../middleware/requireRole.js';
import { objectIdSchema } from '../startups/startupSchemas.js';

const sessionQuery = z.object({ sessionId: objectIdSchema });
const generateBody = z.strictObject({ sessionId: objectIdSchema });

/** Founder-only offers and negotiation. Every operation is scoped to the logged-in founder. */
export function createOfferRouter(config: AppConfig, llm: LlmClient | null): Router {
  const router = Router();
  router.use(requireDatabase, authenticate(config.auth.jwtSecret), requireRole('FOUNDER'));
  const aiLimiter = pitchAiRateLimiter(config.rateLimit.pitchAiActionsPerHour);
  const founderId = (req: { authUser?: { id: string } }): string => req.authUser?.id ?? '';

  router.get('/', async (req, res) => {
    const { sessionId } = parseInput(sessionQuery, req.query);
    sendSuccess(res, { negotiation: await getNegotiation(founderId(req), sessionId) }, 'OK');
  });

  router.post('/generate', aiLimiter, async (req, res) => {
    const { sessionId } = parseInput(generateBody, req.body);
    sendSuccess(res, { negotiation: await generateOffers(founderId(req), sessionId, llm) }, 'OK');
  });

  router.post('/:id/accept', async (req, res) => {
    const offer = await acceptOffer(founderId(req), req.params.id);
    const negotiation = await getNegotiation(founderId(req), offer.session.toString());
    sendSuccess(res, { negotiation }, 'Deal agreed');
  });

  router.post('/:id/reject', async (req, res) => {
    const offer = await rejectOffer(founderId(req), req.params.id);
    const negotiation = await getNegotiation(founderId(req), offer.session.toString());
    sendSuccess(res, { negotiation }, 'Offer rejected');
  });

  router.post('/:id/counter', aiLimiter, async (req, res) => {
    const input = parseInput(counterInputSchema, req.body);
    const offerId = String(req.params.id);
    await getOwnOffer(founderId(req), offerId); // 404 first for other founders' offers
    const result = await counterOffer(founderId(req), offerId, input, llm);
    const negotiation = await getNegotiation(founderId(req), result.offer.session.toString());
    sendSuccess(
      res,
      { negotiation, outcome: result.outcome, response: result.response },
      result.outcome === 'ACCEPTED' ? 'Counteroffer accepted' : 'Counteroffer rejected',
    );
  });

  return router;
}
