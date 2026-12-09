import { parseDurationSeconds } from './duration.js';
import type { Env } from './env.js';

/** Everything the Express app needs, passed in explicitly so tests can supply safe values. */
export interface AppConfig {
  clientOrigin: string;
  isProduction: boolean;
  auth: {
    jwtSecret: string;
    jwtExpiresInSeconds: number;
    bcryptRounds: number;
  };
  rateLimit: {
    authWindowMs: number;
    authMaxRequests: number;
  };
}

export const BCRYPT_ROUNDS = 12;

export function buildAppConfig(env: Env): AppConfig {
  return {
    clientOrigin: env.CLIENT_ORIGIN,
    isProduction: env.NODE_ENV === 'production',
    auth: {
      jwtSecret: env.JWT_SECRET,
      jwtExpiresInSeconds: parseDurationSeconds(env.JWT_EXPIRES_IN),
      bcryptRounds: BCRYPT_ROUNDS,
    },
    rateLimit: {
      authWindowMs: 15 * 60 * 1000,
      authMaxRequests: 20,
    },
  };
}
