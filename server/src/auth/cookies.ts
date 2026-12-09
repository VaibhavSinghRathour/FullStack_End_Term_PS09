import type { CookieOptions, Request, Response } from 'express';

export const AUTH_COOKIE = 'sta_session';

/**
 * httpOnly: page JavaScript cannot read the token (limits XSS damage).
 * sameSite=strict: the browser never sends it on cross-site requests (CSRF protection).
 * secure: HTTPS-only in production.
 */
function baseOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'strict', path: '/api' };
}

export function setAuthCookie(res: Response, token: string, maxAgeSeconds: number, secure: boolean): void {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions(secure), maxAge: maxAgeSeconds * 1000 });
}

export function clearAuthCookie(res: Response, secure: boolean): void {
  res.clearCookie(AUTH_COOKIE, baseOptions(secure));
}

export function readAuthCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[AUTH_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
