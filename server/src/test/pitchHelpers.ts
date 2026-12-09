import type { Express } from 'express';
import request from 'supertest';
import { MAX_TOTAL_QUESTIONS } from '../pitch/pitchRules.js';

export const completeProfile = {
  name: 'Acme Farms',
  industry: 'AgriTech',
  description: 'Farm-to-table produce marketplace.',
  problem: 'Farmers lose income to middlemen.',
  solution: 'Direct marketplace connecting farms to restaurants.',
  targetCustomers: 'Restaurants in Tier 1 cities',
  businessModel: 'Marketplace',
  revenueModel: '8% commission per order',
  currentRevenueRupees: 12_000_000,
  fundingRequirementRupees: 5_000_000,
  proposedValuationRupees: 50_000_000,
  stage: 'EARLY_REVENUE',
  confirmed: true,
};

export async function createStartup(app: Express, cookie: string, overrides: object = {}): Promise<string> {
  const res = await request(app)
    .post('/api/startups')
    .set('Cookie', cookie)
    .send({ ...completeProfile, ...overrides });
  return (res.body as { data: { startup: { id: string } } }).data.startup.id;
}

interface SessionBody {
  data: { session: { id: string; activeQuestion: { turnId: string } | null } };
}

/** Plays a whole 10-question pitch through the API and returns the (completed) session id. */
export async function playFullPitch(app: Express, cookie: string, startupId: string): Promise<string> {
  const started = await request(app).post('/api/pitch-sessions').set('Cookie', cookie).send({ startupId });
  const id = (started.body as SessionBody).data.session.id;
  for (let i = 0; i < MAX_TOTAL_QUESTIONS; i++) {
    const asked = await request(app).post(`/api/pitch-sessions/${id}/next-question`).set('Cookie', cookie);
    const turnId = (asked.body as SessionBody).data.session.activeQuestion?.turnId ?? '';
    await request(app)
      .post(`/api/pitch-sessions/${id}/answers`)
      .set('Cookie', cookie)
      .send({ turnId, answer: `Answer ${String(i)}: we serve 120 restaurants and grow 15% monthly.` });
  }
  return id;
}
