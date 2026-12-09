import { Router } from 'express';
import type { AppConfig } from '../config/appConfig.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { toStartupResponse } from '../lib/publicStartup.js';
import { parseInput } from '../lib/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { requireRole } from '../middleware/requireRole.js';
import { createStartupSchema, updateStartupSchema } from '../startups/startupSchemas.js';
import {
  createStartup,
  deleteOwnStartup,
  getOwnStartup,
  listOwnStartups,
  updateOwnStartup,
} from '../startups/startupService.js';

/** Founder-only startup CRUD. Every operation is scoped to the logged-in founder. */
export function createStartupRouter(config: AppConfig): Router {
  const router = Router();
  router.use(requireDatabase, authenticate(config.auth.jwtSecret), requireRole('FOUNDER'));

  const founderId = (req: { authUser?: { id: string } }): string => req.authUser?.id ?? '';

  router.post('/', async (req, res) => {
    const input = parseInput(createStartupSchema, req.body);
    const startup = await createStartup(founderId(req), input);
    sendSuccess(res, { startup: toStartupResponse(startup) }, 'Startup profile saved', 201);
  });

  router.get('/me', async (req, res) => {
    const startups = await listOwnStartups(founderId(req));
    sendSuccess(res, { startups: startups.map(toStartupResponse) }, 'OK');
  });

  router.get('/:id', async (req, res) => {
    const startup = await getOwnStartup(founderId(req), req.params.id);
    sendSuccess(res, { startup: toStartupResponse(startup) }, 'OK');
  });

  router.patch('/:id', async (req, res) => {
    const changes = parseInput(updateStartupSchema, req.body);
    const startup = await updateOwnStartup(founderId(req), req.params.id, changes);
    sendSuccess(res, { startup: toStartupResponse(startup) }, 'Startup profile updated');
  });

  router.delete('/:id', async (req, res) => {
    await deleteOwnStartup(founderId(req), req.params.id);
    sendSuccess(res, null, 'Startup deleted');
  });

  return router;
}
