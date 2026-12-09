import type { Response } from 'express';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details: unknown;
  };
}

/**
 * Sends a standard JSON success envelope (`{ success: true, data, message }`).
 *
 * @param res - Express response object.
 * @param data - Serialized public-safe payload.
 * @param message - Human-readable status message (default `'OK'`).
 * @param status - HTTP status code (default `200`).
 */
export function sendSuccess(res: Response, data: unknown, message = 'OK', status = 200): void {
  const body: ApiSuccess<unknown> = { success: true, data, message };
  res.status(status).json(body);
}

/**
 * Sends a standard JSON error envelope (`{ success: false, error: { code, message, details } }`).
 *
 * @param res - Express response object.
 * @param status - HTTP error status code.
 * @param code - Machine-readable error code.
 * @param message - User-safe error description.
 * @param details - Optional structured field errors or metadata (default `null`).
 */
export function sendFailure(
  res: Response,
  status: number,
  code: string,
  message: string,
  details: unknown = null,
): void {
  const body: ApiFailure = { success: false, error: { code, message, details } };
  res.status(status).json(body);
}
