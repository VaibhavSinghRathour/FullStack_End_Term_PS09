import { isAxiosError } from 'axios';
import { z } from 'zod';
import { api, parseEnvelope } from '../../lib/api';

export const userSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: z.enum(['FOUNDER', 'HOST', 'ADMIN']),
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

const userData = z.object({ user: userSchema });

/** Returns the logged-in user, or null when there is no valid session. */
export async function fetchCurrentUser(): Promise<User | null> {
  try {
    const res = await api.get<unknown>('/auth/me');
    return parseEnvelope(userData, res.data).user;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 401) return null;
    throw err;
  }
}

export async function loginRequest(input: { email: string; password: string }): Promise<User> {
  const res = await api.post<unknown>('/auth/login', input);
  return parseEnvelope(userData, res.data).user;
}

export async function registerRequest(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<User> {
  const res = await api.post<unknown>('/auth/register', input);
  return parseEnvelope(userData, res.data).user;
}

export async function logoutRequest(): Promise<void> {
  await api.post('/auth/logout');
}
