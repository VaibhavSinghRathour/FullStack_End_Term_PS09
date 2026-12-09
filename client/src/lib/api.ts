import axios from 'axios';
import { z } from 'zod';

/**
 * Shared axios instance. In development Vite proxies `/api` to the Express server (same origin), so the
 * httpOnly session cookie is sent automatically. The browser never sees the token or any API key.
 */
export const api = axios.create({
  baseURL: '/api',
  timeout: 15_000,
  withCredentials: true,
});

const healthResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    status: z.enum(['ok', 'degraded']),
    service: z.string(),
    database: z.enum(['connected', 'connecting', 'disconnected']),
    uptimeSeconds: z.number().int().nonnegative(),
    timestamp: z.string(),
  }),
  message: z.string(),
});

export type HealthData = z.infer<typeof healthResponseSchema>['data'];

export async function fetchHealth(signal?: AbortSignal): Promise<HealthData> {
  const response = await api.get<unknown>('/health', { signal });
  return healthResponseSchema.parse(response.data).data;
}

/** Validates a `{ success: true, data }` envelope and returns `data`. */
export function parseEnvelope<T extends z.ZodType>(dataSchema: T, body: unknown): z.output<T> {
  const envelope = z.object({ success: z.literal(true), data: z.unknown() }).parse(body);
  return dataSchema.parse(envelope.data);
}
