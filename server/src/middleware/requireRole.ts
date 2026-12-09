import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiError } from '../lib/apiError.js';
import type { UserRole } from '../models/User.js';

/**
 * Allows only the listed roles. Must run after `authenticate`.
 * Roles are explicit — there is no implicit hierarchy; list every role a route accepts.
 */
export function requireRole(...allowed: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser) throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    if (!allowed.includes(req.authUser.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this resource.');
    }
    next();
  };
}
