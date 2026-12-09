import { isAxiosError } from 'axios';
import { z } from 'zod';

const errorEnvelope = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown(),
  }),
});

const fieldDetails = z.array(z.object({ field: z.string().nullable(), message: z.string() }));

export interface ApiErrorInfo {
  status: number | null;
  code: string;
  message: string;
  /** Field-level messages from VALIDATION_ERROR responses, keyed by field name. */
  fieldErrors: Record<string, string>;
}

/**
 * Normalizes any thrown value (Axios API error envelope, network failure, HTTP status, or
 * unexpected exception) into a user-safe {@link ApiErrorInfo} object.
 *
 * @param err - Caught error from an API client call.
 * @returns Structured error details including optional `fieldErrors` map.
 */
export function toApiError(err: unknown): ApiErrorInfo {
  if (isAxiosError(err)) {
    const parsed = errorEnvelope.safeParse(err.response?.data);
    if (parsed.success) {
      const details = fieldDetails.safeParse(parsed.data.error.details);
      const fieldErrors: Record<string, string> = {};
      if (details.success) {
        for (const d of details.data)
          if (d.field && !(d.field in fieldErrors)) fieldErrors[d.field] = d.message;
      }
      return {
        status: err.response?.status ?? null,
        code: parsed.data.error.code,
        message: parsed.data.error.message,
        fieldErrors,
      };
    }
    if (!err.response) {
      return {
        status: null,
        code: 'NETWORK_ERROR',
        message: 'Cannot reach the server. Is the API running?',
        fieldErrors: {},
      };
    }
    return {
      status: err.response.status,
      code: 'HTTP_ERROR',
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    };
  }
  return {
    status: null,
    code: 'UNKNOWN',
    message: 'Something went wrong. Please try again.',
    fieldErrors: {},
  };
}
