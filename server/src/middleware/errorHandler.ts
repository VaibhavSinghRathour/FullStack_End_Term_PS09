import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../lib/apiError.js';
import { sendFailure } from '../lib/apiResponse.js';

/** Shape of errors thrown by Express' built-in body parser. */
function isBodyParserError(err: unknown): err is { type: string; status: number } {
  return typeof err === 'object' && err !== null && 'type' in err && 'status' in err;
}

/**
 * Converts any thrown error into the standard error response.
 * Unknown errors become a generic 500 so internal details never leak to clients.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ApiError) {
    sendFailure(res, err.status, err.code, err.message, err.details);
    return;
  }

  if (isBodyParserError(err)) {
    if (err.type === 'entity.parse.failed') {
      sendFailure(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
      return;
    }
    if (err.type === 'entity.too.large') {
      sendFailure(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
      return;
    }
  }

  // Log only the message/stack — never request bodies or headers (may contain secrets).
  console.error('[unhandled error]', err instanceof Error ? (err.stack ?? err.message) : err);
  sendFailure(res, 500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}
