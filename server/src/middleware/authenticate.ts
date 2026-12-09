import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { findUserForSession } from '../auth/authService.js';
import { readAuthCookie } from '../auth/cookies.js';
import { verifyAuthToken } from '../auth/token.js';
import { ApiError } from '../lib/apiError.js';
import { toPublicUser } from '../lib/publicUser.js';

/**
 * Requires a valid session cookie. The user is re-loaded from the database on every request, so
 * role changes, suspensions and logouts take effect immediately.
 */
export function authenticate(jwtSecret: string): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const token = readAuthCookie(req);
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in to continue.');

    const claims = verifyAuthToken(token, jwtSecret);
    const user = await findUserForSession(claims);
    req.authUser = toPublicUser(user);
    next();
  };
}
