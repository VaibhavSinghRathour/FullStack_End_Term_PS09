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

export function sendSuccess(res: Response, data: unknown, message = 'OK', status = 200): void {
  const body: ApiSuccess<unknown> = { success: true, data, message };
  res.status(status).json(body);
}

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
