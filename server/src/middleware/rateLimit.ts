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

/** Limits pitch-deck uploads per logged-in founder (protects Gemini quota). Run after `authenticate`. */
export function deckUploadRateLimiter(perHour: number): RequestHandler {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: perHour,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.authUser?.id ?? 'unknown'}`,
    handler: (_req, res) => {
      sendFailure(
        res,
        429,
        'TOO_MANY_UPLOADS',
        'You have uploaded several decks recently. Please wait before uploading another.',
      );
    },
  });
}

/** Limits AI-backed pitch actions (questions + answers) per logged-in founder. Run after `authenticate`. */
export function pitchAiRateLimiter(perHour: number): RequestHandler {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: perHour,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `pitch:${req.authUser?.id ?? 'unknown'}`,
    handler: (_req, res) => {
      sendFailure(
        res,
        429,
        'TOO_MANY_REQUESTS',
        'You are pitching very fast. Please wait a little and try again.',
      );
    },
  });
}
