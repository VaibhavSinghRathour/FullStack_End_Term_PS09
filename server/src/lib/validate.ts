import type { z } from 'zod';
import { ApiError } from './apiError.js';

/**
 * Validates untrusted input with a Zod schema. On failure throws a 400 with field-level messages.
 * Input values are never echoed back (they may contain passwords).
 */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || null,
      message: issue.message,
    }));
    throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', details);
  }
  return result.data;
}
