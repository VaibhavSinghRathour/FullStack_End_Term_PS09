import { z } from 'zod';
import { api, parseEnvelope } from '../../lib/api';
import type { StartupPayload } from './startupFormSchema';
import { extractionSchema, startupSchema, type Extraction, type Startup } from './startupTypes';

const one = z.object({ startup: startupSchema });

export async function listMyStartups(): Promise<Startup[]> {
  const res = await api.get<unknown>('/startups/me');
  return parseEnvelope(z.object({ startups: z.array(startupSchema) }), res.data).startups;
}

export async function getStartup(id: string): Promise<Startup> {
  const res = await api.get<unknown>(`/startups/${encodeURIComponent(id)}`);
  return parseEnvelope(one, res.data).startup;
}

/** Saves a founder-REVIEWED profile. `confirmed: true` is required by the server. */
export async function createStartup(
  payload: StartupPayload,
  options: { deckExtractionId?: string } = {},
): Promise<Startup> {
  const res = await api.post<unknown>('/startups', { ...payload, ...options, confirmed: true });
  return parseEnvelope(one, res.data).startup;
}

export async function updateStartup(id: string, payload: Partial<StartupPayload>): Promise<Startup> {
  const res = await api.patch<unknown>(`/startups/${encodeURIComponent(id)}`, payload);
  return parseEnvelope(one, res.data).startup;
}

export async function deleteStartup(id: string): Promise<void> {
  await api.delete(`/startups/${encodeURIComponent(id)}`);
}

/** Uploads a PDF deck; AI drafting can take up to ~a minute, so the timeout is generous. */
export async function uploadPitchDeck(
  file: File,
  onUploadProgress: (percent: number) => void,
): Promise<Extraction> {
  const form = new FormData();
  form.append('deck', file);
  const res = await api.post<unknown>('/pitch-decks', form, {
    timeout: 120_000,
    onUploadProgress: (event) => {
      if (event.total) onUploadProgress(Math.round((event.loaded / event.total) * 100));
    },
  });
  return parseEnvelope(z.object({ extraction: extractionSchema }), res.data).extraction;
}
