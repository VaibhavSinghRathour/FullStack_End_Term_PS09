import type { AppConfig } from '../config/appConfig.js';

/** Fake, test-only secret. Never used outside tests. */
export const TEST_JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';

export function testConfig(overrides: Partial<AppConfig['rateLimit']> = {}): AppConfig {
  return {
    clientOrigin: 'http://localhost:5173',
    isProduction: false,
    auth: {
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresInSeconds: 60 * 60,
      bcryptRounds: 4, // fast hashing for tests; production uses 12
    },
    rateLimit: {
      authWindowMs: 60_000,
      authMaxRequests: 1000,
      deckUploadsPerHour: 1000,
      pitchAiActionsPerHour: 1000,
      ...overrides,
    },
    // Tests never use a real key; AI calls go through an injected fake client.
    ai: { apiKey: null, model: 'fake-model', timeoutMs: 5_000 },
  };
}
