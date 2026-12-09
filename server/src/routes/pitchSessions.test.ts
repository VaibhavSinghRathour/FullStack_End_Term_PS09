import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LlmError } from '../ai/llmClient.js';
import { createApp } from '../app.js';
import { PitchSession } from '../models/PitchSession.js';
import { MAX_TOTAL_QUESTIONS } from '../pitch/pitchRules.js';
import { createUserWithSession } from '../test/authHelpers.js';
import { investorLlm } from '../test/investorLlm.js';
import { testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;
let alice: { id: string; cookie: string };
let bob: { id: string; cookie: string };

const completeProfile = {
  name: 'Acme Farms',
  industry: 'AgriTech',
  description: 'Farm-to-table produce marketplace.',
  problem: 'Farmers lose income to middlemen.',
  solution: 'Direct marketplace connecting farms to restaurants.',
  targetCustomers: 'Restaurants in Tier 1 cities',
  businessModel: 'Marketplace',
  revenueModel: '8% commission per order',
  fundingRequirementRupees: 5_000_000,
  proposedValuationRupees: 50_000_000,
  stage: 'EARLY_REVENUE',
  confirmed: true,
};

interface SessionBody {
  id: string;
  status: string;
  phase: string;
  currentRound: number;
  questionsAsked: number;
  activeQuestion: { turnId: string; investorId: string; question: string; round: number } | null;
  transcript: { investorId: string; round: number; answer: string | null }[];
}
const sessionOf = (res: request.Response) => (res.body as { data: { session: SessionBody } }).data.session;

beforeAll(async () => {
  db = await startTestDatabase();
});
beforeEach(async () => {
  await db.clear();
  alice = await createUserWithSession('alice@example.com');
  bob = await createUserWithSession('bob@example.com');
});
afterAll(async () => {
  await db.stop();
});

async function createStartup(
  app: ReturnType<typeof createApp>,
  cookie: string,
  body: object = completeProfile,
) {
  const res = await request(app).post('/api/startups').set('Cookie', cookie).send(body);
  return (res.body as { data: { startup: { id: string } } }).data.startup.id;
}

function api(app: ReturnType<typeof createApp>, cookie: string) {
  return {
    start: (startupId: string) =>
      request(app).post('/api/pitch-sessions').set('Cookie', cookie).send({ startupId }),
    get: (id: string) => request(app).get(`/api/pitch-sessions/${id}`).set('Cookie', cookie),
    next: (id: string) => request(app).post(`/api/pitch-sessions/${id}/next-question`).set('Cookie', cookie),
    answer: (id: string, turnId: string, answer: string) =>
      request(app).post(`/api/pitch-sessions/${id}/answers`).set('Cookie', cookie).send({ turnId, answer }),
    end: (id: string) => request(app).post(`/api/pitch-sessions/${id}/complete`).set('Cookie', cookie),
  };
}

const ANSWER = 'We sell directly to 120 restaurants and grow 15% month on month.';

describe('pitch session flow', () => {
  it('runs a complete pitch: 3 rounds, 10 questions, one investor at a time, then completes', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const alicePitch = api(app, alice.cookie);
    const startupId = await createStartup(app, alice.cookie);

    const started = await alicePitch.start(startupId);
    expect(started.status).toBe(201);
    const id = sessionOf(started).id;
    expect(sessionOf(started)).toMatchObject({ phase: 'AWAITING_QUESTION', questionsAsked: 0 });
    expect(llm.calls).toHaveLength(0); // starting does not spend AI quota

    for (let i = 0; i < MAX_TOTAL_QUESTIONS; i++) {
      const asked = sessionOf(await alicePitch.next(id));
      expect(asked.phase).toBe('AWAITING_ANSWER');
      expect(asked.questionsAsked).toBe(i + 1);
      const active = asked.activeQuestion;
      if (!active) throw new Error('expected an active question');

      // Asking again before answering returns the SAME question (no extra AI call).
      const callsBefore = llm.calls.length;
      expect(sessionOf(await alicePitch.next(id)).activeQuestion?.turnId).toBe(active.turnId);
      expect(llm.calls.length).toBe(callsBefore);

      const answered = await alicePitch.answer(id, active.turnId, `${ANSWER} (${String(i)})`);
      expect(answered.status).toBe(200);
    }

    const final = sessionOf(await alicePitch.get(id));
    expect(final.status).toBe('COMPLETED');
    expect(final.phase).toBe('COMPLETED');
    expect(final.transcript.map((t) => t.round)).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
    for (const round of [1, 2, 3]) {
      const ids = final.transcript.filter((t) => t.round === round).map((t) => t.investorId);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(llm.calls).toHaveLength(20); // 10 questions + 10 private evaluations

    // Each call speaks for exactly one investor persona.
    const names = ['Aanya Mehra', 'Marcus Reed', 'Kenji Watanabe', 'Eleanor Whitmore', 'Camila Costa'];
    for (const call of llm.calls) {
      expect(names.filter((n) => call.systemInstruction.includes(`You are ${n}`))).toHaveLength(1);
      expect(call.systemInstruction).toContain('UNTRUSTED DATA');
    }

    expect((await alicePitch.next(id)).body).toMatchObject({ error: { code: 'SESSION_COMPLETED' } });

    const stored = await PitchSession.findById(id);
    expect(stored?.turns.every((t) => t.evaluationStatus === 'DONE' && t.evaluation?.score === 7)).toBe(true);
  });

  it('never exposes private evaluations, interest, prompts or the profile snapshot', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    const asked = sessionOf(await pitch.next(id));
    const answered = await pitch.answer(id, asked.activeQuestion?.turnId ?? '', ANSWER);
    const body = JSON.stringify([answered.body, (await pitch.get(id)).body]);
    for (const secret of [
      'PRIVATE-NOTE-MARKER',
      'PRIVATE-CONCERN-MARKER',
      'evaluation',
      'investorInterest',
      'score',
      'profileText',
      'aiUsage',
      'UNTRUSTED',
    ]) {
      expect(body).not.toContain(secret);
    }
  });

  it('resumes the unfinished session instead of starting a new one', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const pitch = api(app, alice.cookie);
    const startupId = await createStartup(app, alice.cookie);
    const first = sessionOf(await pitch.start(startupId));
    await pitch.next(first.id);

    const again = await pitch.start(startupId);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({
      data: { resumed: true, session: { id: first.id, phase: 'AWAITING_ANSWER' } },
    });

    const concurrent = await Promise.all([pitch.start(startupId), pitch.start(startupId)]);
    expect(new Set(concurrent.map((r) => sessionOf(r).id))).toEqual(new Set([first.id]));
  });

  it('allows a new session after the previous one ended', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const pitch = api(app, alice.cookie);
    const startupId = await createStartup(app, alice.cookie);
    const first = sessionOf(await pitch.start(startupId));
    const ended = await pitch.end(first.id);
    expect(ended.body).toMatchObject({ data: { session: { status: 'COMPLETED' } } });
    const second = await pitch.start(startupId);
    expect(second.status).toBe(201);
    expect(sessionOf(second).id).not.toBe(first.id);
  });
});

describe('validation and rules', () => {
  it('requires a complete profile', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const startupId = await createStartup(app, alice.cookie, { name: 'Half Done', confirmed: true });
    const res = await api(app, alice.cookie).start(startupId);
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ error: { code: 'PROFILE_INCOMPLETE' } });
  });

  it('refuses to start without a configured AI', async () => {
    const app = createApp(testConfig());
    const res = await api(app, alice.cookie).start(await createStartup(app, alice.cookie));
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ error: { code: 'AI_UNAVAILABLE' } });
    expect(await PitchSession.countDocuments()).toBe(0);
  });

  it('validates answers and only accepts the open question', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    const turnId = sessionOf(await pitch.next(id)).activeQuestion?.turnId ?? '';

    expect((await pitch.answer(id, turnId, 'too short')).status).toBe(400);
    expect((await pitch.answer(id, turnId, 'x'.repeat(2001))).status).toBe(400);
    expect((await pitch.answer(id, 'not-an-id', ANSWER)).status).toBe(400);
    const wrongTurn = await pitch.answer(id, 'aaaaaaaaaaaaaaaaaaaaaaaa', ANSWER);
    expect(wrongTurn.status).toBe(409);
    expect(wrongTurn.body).toMatchObject({ error: { code: 'NOT_CURRENT_QUESTION' } });

    expect((await pitch.answer(id, turnId, ANSWER)).status).toBe(200);
    expect((await pitch.answer(id, turnId, ANSWER)).status).toBe(409); // already answered
  });

  it('cannot answer before a question is asked', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    expect((await pitch.answer(id, 'aaaaaaaaaaaaaaaaaaaaaaaa', ANSWER)).status).toBe(409);
  });

  it('concurrent next-question requests create only one question', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    const results = await Promise.all([pitch.next(id), pitch.next(id), pitch.next(id)]);
    expect(results.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    expect((await PitchSession.findById(id))?.turns).toHaveLength(1);
  });
});

describe('AI failures', () => {
  it('maps quota errors to 429 and leaves the session unchanged so the founder can retry', async () => {
    const llm = investorLlm({
      fail: (_req, i) => (i === 0 ? new LlmError('AI_RATE_LIMITED', 'quota') : null),
    });
    const app = createApp(testConfig(), { llm: llm.client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;

    const failed = await pitch.next(id);
    expect(failed.status).toBe(429);
    expect(failed.body).toMatchObject({ error: { code: 'AI_RATE_LIMITED' } });
    expect(sessionOf(await pitch.get(id)).questionsAsked).toBe(0);

    const retried = await pitch.next(id);
    expect(retried.status).toBe(200);
    expect(sessionOf(retried).questionsAsked).toBe(1);
  });

  it('maps timeouts and invalid AI output to safe errors', async () => {
    const timeout = investorLlm({ fail: () => new LlmError('AI_TIMEOUT', 'slow') });
    let app = createApp(testConfig(), { llm: timeout.client });
    let pitch = api(app, alice.cookie);
    let id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    expect((await pitch.next(id)).body).toMatchObject({ error: { code: 'AI_TIMEOUT' } });
    await pitch.end(id);

    const bad = {
      model: 'fake',
      generateJson: () => Promise.resolve({ text: '{"question":"hi"}', inputTokens: 1, outputTokens: 1 }),
    };
    app = createApp(testConfig(), { llm: bad });
    pitch = api(app, alice.cookie);
    id = sessionOf(
      await pitch.start(await createStartup(app, alice.cookie, { ...completeProfile, name: 'Other Co' })),
    ).id;
    const res = await pitch.next(id);
    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ error: { code: 'AI_ERROR' } });
  });

  it('rejects AI output that tries to add extra fields (e.g. an offer)', async () => {
    const sneaky = {
      model: 'fake',
      generateJson: () =>
        Promise.resolve({
          text: JSON.stringify({
            question: 'Will you take ₹1 crore for 50%?',
            topic: 'deal',
            offer: { amount: 1 },
          }),
          inputTokens: 1,
          outputTokens: 1,
        }),
    };
    const app = createApp(testConfig(), { llm: sneaky });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    expect((await pitch.next(id)).status).toBe(502);
  });

  it('saves the answer and continues when the private evaluation fails', async () => {
    const llm = investorLlm({
      fail: (req) =>
        req.systemInstruction.includes('Privately evaluate') ? new LlmError('AI_ERROR', 'x') : null,
    });
    const app = createApp(testConfig(), { llm: llm.client });
    const pitch = api(app, alice.cookie);
    const id = sessionOf(await pitch.start(await createStartup(app, alice.cookie))).id;
    const turnId = sessionOf(await pitch.next(id)).activeQuestion?.turnId ?? '';
    const res = await pitch.answer(id, turnId, ANSWER);
    expect(res.status).toBe(200);
    expect(sessionOf(res).phase).toBe('AWAITING_QUESTION');
    expect((await PitchSession.findById(id))?.turns[0]?.evaluationStatus).toBe('FAILED');
  });
});

describe('ownership and access', () => {
  it("returns 404 for another founder's session and startup", async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const startupId = await createStartup(app, alice.cookie);
    const id = sessionOf(await api(app, alice.cookie).start(startupId)).id;
    const turnId = sessionOf(await api(app, alice.cookie).next(id)).activeQuestion?.turnId ?? '';

    const bobPitch = api(app, bob.cookie);
    expect((await bobPitch.start(startupId)).status).toBe(404);
    expect((await bobPitch.get(id)).status).toBe(404);
    expect((await bobPitch.next(id)).status).toBe(404);
    expect((await bobPitch.answer(id, turnId, ANSWER)).status).toBe(404);
    expect((await bobPitch.end(id)).status).toBe(404);
    expect((await request(app).get('/api/pitch-sessions').set('Cookie', bob.cookie)).body).toMatchObject({
      data: { sessions: [] },
    });
    expect((await api(app, alice.cookie).get(id)).status).toBe(200);
  });

  it('requires a logged-in founder', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    expect((await request(app).get('/api/pitch-sessions')).status).toBe(401);
    const host = await createUserWithSession('host@example.com', 'HOST');
    expect((await request(app).get('/api/pitch-sessions').set('Cookie', host.cookie)).status).toBe(403);
  });

  it('lists my sessions, filtered by startup', async () => {
    const app = createApp(testConfig(), { llm: investorLlm().client });
    const startupId = await createStartup(app, alice.cookie);
    await api(app, alice.cookie).start(startupId);
    const res = await request(app)
      .get(`/api/pitch-sessions?startupId=${startupId}`)
      .set('Cookie', alice.cookie);
    expect(res.body).toMatchObject({
      data: { sessions: [{ startupId, status: 'IN_PROGRESS', questionsAsked: 0 }] },
    });
  });
});
