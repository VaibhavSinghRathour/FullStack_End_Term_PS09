import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { sendFailure } from '../lib/apiResponse.js';

/** Limits brute-force attempts on login/registration (per client IP). */
export function authRateLimiter(windowMs: number, limit: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      sendFailure(
        res,
        429,
        'TOO_MANY_REQUESTS',
        'Too many attempts. Please wait a few minutes and try again.',
      );
    },
  });
}
