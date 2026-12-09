import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { ApiError } from '../lib/apiError.js';

const ALGORITHM = 'HS256';

const claimsSchema = z.object({
  sub: z.string().regex(/^[a-f0-9]{24}$/),
  ver: z.number().int().nonnegative(),
});

export interface AuthClaims {
  userId: string;
  tokenVersion: number;
}

export function signAuthToken(claims: AuthClaims, secret: string, expiresInSeconds: number): string {
  return jwt.sign({ ver: claims.tokenVersion }, secret, {
    algorithm: ALGORITHM,
    subject: claims.userId,
    expiresIn: expiresInSeconds,
  });
}

/** Verifies signature, algorithm, expiry and claim shape. Throws 401 ApiErrors (never echoes the token). */
export function verifyAuthToken(token: string, secret: string): AuthClaims {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please log in again.');
    }
    throw new ApiError(401, 'INVALID_TOKEN', 'Your session is invalid. Please log in again.');
  }

  const parsed = claimsSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Your session is invalid. Please log in again.');
  }
  return { userId: parsed.data.sub, tokenVersion: parsed.data.ver };
}
