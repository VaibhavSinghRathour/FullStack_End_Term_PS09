import axios from 'axios';
import { z } from 'zod';

/** Shared axios instance. In development Vite proxies `/api` to the Express server. */
export const api = axios.create({
  baseURL: '/api',
  timeout: 10_000,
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
