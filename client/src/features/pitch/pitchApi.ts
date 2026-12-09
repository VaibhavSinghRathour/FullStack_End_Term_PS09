import { z } from 'zod';
import { api, parseEnvelope } from '../../lib/api';
import { pitchSessionSchema, pitchSummarySchema, type PitchSession, type PitchSummary } from './pitchTypes';

const one = z.object({ session: pitchSessionSchema });
/** AI-backed calls can take a while (question + private evaluation). */
const AI_TIMEOUT_MS = 120_000;

export async function startPitch(startupId: string): Promise<{ session: PitchSession; resumed: boolean }> {
  const res = await api.post<unknown>('/pitch-sessions', { startupId });
  return parseEnvelope(z.object({ session: pitchSessionSchema, resumed: z.boolean() }), res.data);
}

export async function listPitchSessions(startupId: string): Promise<PitchSummary[]> {
  const res = await api.get<unknown>('/pitch-sessions', { params: { startupId } });
  return parseEnvelope(z.object({ sessions: z.array(pitchSummarySchema) }), res.data).sessions;
}

export async function getPitchSession(id: string): Promise<PitchSession> {
  const res = await api.get<unknown>(`/pitch-sessions/${encodeURIComponent(id)}`);
  return parseEnvelope(one, res.data).session;
}

const inFlight = new Map<string, Promise<PitchSession>>();

/**
 * Asks the server for the next investor question. Concurrent calls for the same session share one
 * request, so React re-renders never trigger duplicate (quota-consuming) AI calls.
 */
export function requestNextQuestion(id: string): Promise<PitchSession> {
  const existing = inFlight.get(id);
  if (existing) return existing;
  const promise = api
    .post<unknown>(`/pitch-sessions/${encodeURIComponent(id)}/next-question`, null, {
      timeout: AI_TIMEOUT_MS,
    })
    .then((res) => parseEnvelope(one, res.data).session)
    .finally(() => inFlight.delete(id));
  inFlight.set(id, promise);
  return promise;
}

export async function submitPitchAnswer(id: string, turnId: string, answer: string): Promise<PitchSession> {
  const res = await api.post<unknown>(
    `/pitch-sessions/${encodeURIComponent(id)}/answers`,
    { turnId, answer },
    { timeout: AI_TIMEOUT_MS },
  );
  return parseEnvelope(one, res.data).session;
}

export async function endPitchSession(id: string): Promise<PitchSession> {
  const res = await api.post<unknown>(`/pitch-sessions/${encodeURIComponent(id)}/complete`);
  return parseEnvelope(one, res.data).session;
}
