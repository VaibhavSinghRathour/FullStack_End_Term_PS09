import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DURATION_PATTERN, parseDurationSeconds } from './duration.js';

/**
 * Environment variables, validated with Zod.
 *
 * The project keeps a single `.env` at the repository root. Values already present in the real
 * environment take precedence over the file. Error messages name the variable but NEVER echo its
 * value, because values may be secrets.
 */

const MAX_TOKEN_LIFETIME_SECONDS = 30 * 24 * 60 * 60; // 30 days

const required = (name: string) => ({
  error: (issue: { input: unknown }) =>
    issue.input === undefined || issue.input === '' ? `${name} is required` : `${name} must be a string`,
});

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),

  MONGODB_URI: z
    .string(required('MONGODB_URI'))
    .min(1, 'MONGODB_URI is required')
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://')
    .refine((uri) => !/<[^>]+>/.test(uri), 'MONGODB_URI still contains a placeholder such as <db_password>'),

  JWT_SECRET: z
    .string(required('JWT_SECRET'))
    .min(32, 'JWT_SECRET must be at least 32 characters (use a long random string)'),

  JWT_EXPIRES_IN: z
    .string()
    .regex(DURATION_PATTERN, 'JWT_EXPIRES_IN must look like 30m, 12h or 7d')
    .refine(
      // Only check the maximum once the format is valid (Zod runs refinements even after a regex fails).
      (value) => !DURATION_PATTERN.test(value) || parseDurationSeconds(value) <= MAX_TOKEN_LIFETIME_SECONDS,
      'JWT_EXPIRES_IN must be 30 days or less',
    )
    .default('7d'),

  // Optional: without a key, PDF text extraction still works but the AI step is skipped.
  GEMINI_API_KEY: z
    .string()
    .min(20, 'GEMINI_API_KEY looks too short')
    .refine((key) => !/\s|<|>/.test(key), 'GEMINI_API_KEY contains spaces or a <placeholder>')
    .optional(),
  GEMINI_MODEL: z
    .string()
    .regex(/^[a-z0-9.-]+$/i, 'GEMINI_MODEL must be a model id such as gemini-3.5-flash-lite')
    .default('gemini-3.5-flash-lite'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(5_000).max(180_000).default(60_000),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // Treat empty strings (e.g. `MONGODB_URI=` in .env) as "not set" so defaults and "required" apply.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join('.');
      return issue.message.startsWith(name) ? issue.message : `${name}: ${issue.message}`;
    });
    throw new Error(
      `Invalid environment configuration:\n  - ${problems.join('\n  - ')}\n` +
        'Copy .env.example to .env in the project root and fill in the missing values (see README).',
    );
  }
  return result.data;
}

/**
 * Reads the root `.env` (except under Vitest, so tests can never pick up real credentials)
 * and returns validated configuration.
 */
export function loadEnv(): Env {
  if (!process.env.VITEST) {
    const rootEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url));
    if (existsSync(rootEnvPath)) {
      process.loadEnvFile(rootEnvPath);
    }
  }
  return parseEnv(process.env);
}
