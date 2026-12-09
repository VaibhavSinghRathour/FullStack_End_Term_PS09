import type { NextFunction, Request, Response } from 'express';
import { getDatabaseStatus } from '../db/connection.js';
import { ApiError } from '../lib/apiError.js';

/** Returns 503 immediately when MongoDB is not connected, instead of hanging or pretending to work. */
export function requireDatabase(_req: Request, _res: Response, next: NextFunction): void {
  if (getDatabaseStatus() !== 'connected') {
    throw new ApiError(
      503,
      'DATABASE_UNAVAILABLE',
      'The database is currently unavailable. Please try again shortly.',
    );
  }
  next();
}
