import { z } from 'zod';
import { api, parseEnvelope } from '../../lib/api';
import { negotiationSchema, type Negotiation } from './offerTypes';

const wrapped = z.object({ negotiation: negotiationSchema });
/** Offers and counteroffers wait for Gemini, so allow plenty of time. */
const AI_TIMEOUT_MS = 120_000;

export async function getNegotiation(sessionId: string): Promise<Negotiation> {
  const res = await api.get<unknown>('/offers', { params: { sessionId } });
  return parseEnvelope(wrapped, res.data).negotiation;
}

const inFlight = new Map<string, Promise<Negotiation>>();

/** Asks the investors for offers. Concurrent calls share one request so re-renders never double-spend quota. */
export function generateOffers(sessionId: string): Promise<Negotiation> {
  const existing = inFlight.get(sessionId);
  if (existing) return existing;
  const promise = api
    .post<unknown>('/offers/generate', { sessionId }, { timeout: AI_TIMEOUT_MS })
    .then((res) => parseEnvelope(wrapped, res.data).negotiation)
    .finally(() => inFlight.delete(sessionId));
  inFlight.set(sessionId, promise);
  return promise;
}

export async function acceptOffer(offerId: string): Promise<Negotiation> {
  const res = await api.post<unknown>(`/offers/${encodeURIComponent(offerId)}/accept`);
  return parseEnvelope(wrapped, res.data).negotiation;
}

export async function rejectOffer(offerId: string): Promise<Negotiation> {
  const res = await api.post<unknown>(`/offers/${encodeURIComponent(offerId)}/reject`);
  return parseEnvelope(wrapped, res.data).negotiation;
}

export type CounterPayload = Record<string, number>;

export async function counterOffer(
  offerId: string,
  payload: CounterPayload,
): Promise<{ negotiation: Negotiation; outcome: 'ACCEPTED' | 'REJECTED'; response: string }> {
  const res = await api.post<unknown>(`/offers/${encodeURIComponent(offerId)}/counter`, payload, {
    timeout: AI_TIMEOUT_MS,
  });
  return parseEnvelope(
    z.object({
      negotiation: negotiationSchema,
      outcome: z.enum(['ACCEPTED', 'REJECTED']),
      response: z.string(),
    }),
    res.data,
  );
}
