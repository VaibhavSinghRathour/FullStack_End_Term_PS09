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
    /** Pitch-deck uploads per founder per hour (protects Gemini quota). */
    deckUploadsPerHour: number;
    /** AI-backed pitch actions (next question / answer) per founder per hour. */
    pitchAiActionsPerHour: number;
  };
  ai: {
    /** Null when GEMINI_API_KEY is not configured. Never sent to clients or logged. */
    apiKey: string | null;
    model: string;
    timeoutMs: number;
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
      deckUploadsPerHour: 10,
      pitchAiActionsPerHour: 120,
    },
    ai: {
      apiKey: env.GEMINI_API_KEY ?? null,
      model: env.GEMINI_MODEL,
      timeoutMs: env.GEMINI_TIMEOUT_MS,
    },
  };
}
