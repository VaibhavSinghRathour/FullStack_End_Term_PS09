import type { Request, Response } from 'express';
import { sendFailure } from '../lib/apiResponse.js';

export function notFound(req: Request, res: Response): void {
  sendFailure(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);
}
