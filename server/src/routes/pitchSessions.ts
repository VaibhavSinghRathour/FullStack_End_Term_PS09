import { Router } from 'express';
import type { LlmClient } from '../ai/llmClient.js';
import type { AppConfig } from '../config/appConfig.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { toPitchSessionResponse, toPitchSessionSummary } from '../lib/publicPitch.js';
import { parseInput } from '../lib/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { pitchAiRateLimiter } from '../middleware/rateLimit.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { requireRole } from '../middleware/requireRole.js';
import { listSessionsQuerySchema, startPitchSchema, submitAnswerSchema } from '../pitch/pitchSchemas.js';
import {
  endPitch,
  ensureNextQuestion,
  getOwnSession,
  listOwnSessions,
  startPitch,
  submitAnswer,
} from '../pitch/pitchService.js';

/** Founder-only pitch sessions. Every operation is scoped to the logged-in founder's own sessions. */
export function createPitchSessionRouter(config: AppConfig, llm: LlmClient | null): Router {
  const router = Router();
  router.use(requireDatabase, authenticate(config.auth.jwtSecret), requireRole('FOUNDER'));
  const aiLimiter = pitchAiRateLimiter(config.rateLimit.pitchAiActionsPerHour);
  const founderId = (req: { authUser?: { id: string } }): string => req.authUser?.id ?? '';

  router.post('/', async (req, res) => {
    const { startupId } = parseInput(startPitchSchema, req.body);
    const { session, resumed } = await startPitch(founderId(req), startupId, llm);
    sendSuccess(
      res,
      { session: toPitchSessionResponse(session), resumed },
      resumed ? 'Resuming your unfinished pitch' : 'Pitch started',
      resumed ? 200 : 201,
    );
  });

  router.get('/', async (req, res) => {
    const { startupId } = parseInput(listSessionsQuerySchema, req.query);
    const sessions = await listOwnSessions(founderId(req), startupId);
    sendSuccess(res, { sessions: sessions.map(toPitchSessionSummary) }, 'OK');
  });

  router.get('/:id', async (req, res) => {
    const session = await getOwnSession(founderId(req), req.params.id);
    sendSuccess(res, { session: toPitchSessionResponse(session) }, 'OK');
  });

  router.post('/:id/next-question', aiLimiter, async (req, res) => {
    const session = await ensureNextQuestion(founderId(req), String(req.params.id), llm);
    sendSuccess(res, { session: toPitchSessionResponse(session) }, 'OK');
  });

  router.post('/:id/answers', aiLimiter, async (req, res) => {
    const input = parseInput(submitAnswerSchema, req.body);
    const session = await submitAnswer(founderId(req), String(req.params.id), input, llm);
    sendSuccess(res, { session: toPitchSessionResponse(session) }, 'Answer submitted');
  });

  router.post('/:id/complete', async (req, res) => {
    const session = await endPitch(founderId(req), req.params.id);
    sendSuccess(res, { session: toPitchSessionResponse(session) }, 'Pitch ended');
  });

  return router;
}
