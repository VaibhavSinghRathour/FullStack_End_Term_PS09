import { Router, type Response } from 'express';
import { registerSchema, loginSchema } from '../auth/authSchemas.js';
import { loginWithPassword, registerFounder, revokeSessions } from '../auth/authService.js';
import { clearAuthCookie, readAuthCookie, setAuthCookie } from '../auth/cookies.js';
import { signAuthToken, verifyAuthToken } from '../auth/token.js';
import type { AppConfig } from '../config/appConfig.js';
import { ApiError } from '../lib/apiError.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { toPublicUser } from '../lib/publicUser.js';
import { parseInput } from '../lib/validate.js';
import { authenticate } from '../middleware/authenticate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import type { UserDocument } from '../models/User.js';

/** Public registration must never accept a role — admins/hosts are created via the CLI only. */
function rejectRoleAssignment(body: unknown): void {
  if (typeof body === 'object' && body !== null && 'role' in body) {
    throw new ApiError(
      403,
      'ROLE_ASSIGNMENT_FORBIDDEN',
      'Public registration can only create founder accounts.',
    );
  }
}

export function createAuthRouter(config: AppConfig): Router {
  const { jwtSecret, jwtExpiresInSeconds, bcryptRounds } = config.auth;
  const secureCookie = config.isProduction;
  const limiter = authRateLimiter(config.rateLimit.authWindowMs, config.rateLimit.authMaxRequests);

  function startSession(res: Response, user: UserDocument): void {
    const token = signAuthToken(
      { userId: user.id, tokenVersion: user.tokenVersion },
      jwtSecret,
      jwtExpiresInSeconds,
    );
    setAuthCookie(res, token, jwtExpiresInSeconds, secureCookie);
  }

  const router = Router();
  router.use(requireDatabase);

  router.post('/register', limiter, async (req, res) => {
    rejectRoleAssignment(req.body);
    const input = parseInput(registerSchema, req.body);
    const user = await registerFounder(input, bcryptRounds);
    startSession(res, user);
    sendSuccess(res, { user: toPublicUser(user) }, 'Account created', 201);
  });

  router.post('/login', limiter, async (req, res) => {
    const input = parseInput(loginSchema, req.body);
    const user = await loginWithPassword(input, bcryptRounds);
    startSession(res, user);
    sendSuccess(res, { user: toPublicUser(user) }, 'Logged in');
  });

  router.get('/me', authenticate(jwtSecret), (req, res) => {
    sendSuccess(res, { user: req.authUser }, 'OK');
  });

  // Idempotent: always clears the cookie; if the token is valid, it is also revoked server-side.
  router.post('/logout', async (req, res) => {
    const token = readAuthCookie(req);
    if (token) {
      try {
        await revokeSessions(verifyAuthToken(token, jwtSecret));
      } catch (err) {
        if (!(err instanceof ApiError)) throw err; // invalid/expired token: nothing to revoke
      }
    }
    clearAuthCookie(res, secureCookie);
    sendSuccess(res, null, 'Logged out');
  });

  return router;
}
