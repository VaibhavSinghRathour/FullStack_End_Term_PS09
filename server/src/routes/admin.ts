import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/appConfig.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { toPublicUser } from '../lib/publicUser.js';
import { parseInput } from '../lib/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { requireRole } from '../middleware/requireRole.js';
import { User } from '../models/User.js';

const listUsersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** Admin-only routes. */
export function createAdminRouter(config: AppConfig): Router {
  const router = Router();
  router.use(requireDatabase, authenticate(config.auth.jwtSecret), requireRole('ADMIN'));

  router.get('/users', async (req, res) => {
    const { page, limit } = parseInput(listUsersQuery, req.query);
    const [users, total] = await Promise.all([
      User.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(),
    ]);
    sendSuccess(res, { users: users.map(toPublicUser), page, limit, total }, 'OK');
  });

  return router;
}
