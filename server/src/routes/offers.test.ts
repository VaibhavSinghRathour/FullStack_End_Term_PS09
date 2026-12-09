import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LlmError, type LlmClient } from '../ai/llmClient.js';
import { createApp } from '../app.js';
import { Offer } from '../models/Offer.js';
import { PitchSession } from '../models/PitchSession.js';
import { createUserWithSession } from '../test/authHelpers.js';
import { investorLlm } from '../test/investorLlm.js';
import { createStartup, playFullPitch } from '../test/pitchHelpers.js';
import { testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;
let alice: { id: string; cookie: string };
let bob: { id: string; cookie: string };

beforeAll(async () => {
  db = await startTestDatabase();
});
// The pitch picks investors at random, and an investor who never asked anything rightly passes. A fixed
// sequence makes every pitch in this file ask all five investors, so results don't depend on luck.
beforeEach(() => {
  const sequence = [0, 0.99, 0.5, 0.25, 0.75];
  let n = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => sequence[n++ % sequence.length] ?? 0);
});
afterEach(() => {
  vi.restoreAllMocks();
});
beforeEach(async () => {
  await db.clear();
  alice = await createUserWithSession('alice@example.com');
  bob = await createUserWithSession('bob@example.com');
});
afterAll(async () => {
  await db.stop();
});

interface OfferBody {
  id: string;
  investorId: string;
  status: string;
  explanation: string;
  agreedVia: string | null;
  countersUsed: number;
  terms: {
    type: string;
    amountRupees: number;
    equityBp: number | null;
    interestBp: number | null;
    royaltyBp: number | null;
    derived: Record<string, number | null>;
  } | null;
  counters: { outcome: string; response: string; terms: { equityBp: number | null } }[];
}
interface Negotiation {
  status: string;
  offersReady: boolean;
  deal: OfferBody | null;
  offers: OfferBody[];
}
const negotiationOf = (res: request.Response) =>
  (res.body as { data: { negotiation: Negotiation } }).data.negotiation;
const byInvestor = (n: Negotiation, id: string) => {
  const offer = n.offers.find((o) => o.investorId === id);
  if (!offer) throw new Error(`no offer for ${id}`);
  return offer;
};

type App = ReturnType<typeof createApp>;
const api = (app: App, cookie: string) => ({
  generate: (sessionId: string) =>
    request(app).post('/api/offers/generate').set('Cookie', cookie).send({ sessionId }),
  list: (sessionId: string) => request(app).get(`/api/offers?sessionId=${sessionId}`).set('Cookie', cookie),
  accept: (id: string) => request(app).post(`/api/offers/${id}/accept`).set('Cookie', cookie),
  reject: (id: string) => request(app).post(`/api/offers/${id}/reject`).set('Cookie', cookie),
  counter: (id: string, body: object) =>
    request(app).post(`/api/offers/${id}/counter`).set('Cookie', cookie).send(body),
});

/** A founder with a finished pitch and generated offers. */
async function setup(options: Parameters<typeof investorLlm>[0] = {}, startup: object = {}) {
  const llm = investorLlm(options);
  const app = createApp(testConfig(), { llm: llm.client });
  const startupId = await createStartup(app, alice.cookie, startup);
  const sessionId = await playFullPitch(app, alice.cookie, startupId);
  const pitch = api(app, alice.cookie);
  const negotiation = negotiationOf(await pitch.generate(sessionId));
  return { app, llm, pitch, sessionId, negotiation, startupId };
}

const equityCounter = (equityPercent: number, amountRupees = 5_000_000) => ({ amountRupees, equityPercent });

describe('generating offers', () => {
  it('lets each investor decide independently, with all figures derived by dealMath', async () => {
    const { negotiation, llm } = await setup();
    expect(negotiation.status).toBe('NEGOTIATING');
    expect(negotiation.offersReady).toBe(true);
    expect(negotiation.offers).toHaveLength(5);

    const aanya = byInvestor(negotiation, 'aanya');
    expect(aanya).toMatchObject({
      status: 'OPEN',
      terms: { type: 'EQUITY', amountRupees: 5_000_000, equityBp: 1000 },
    });
    expect(aanya.terms?.derived).toMatchObject({
      impliedValuationRupees: 50_000_000,
      founderRetainsBp: 9000,
    });

    expect(byInvestor(negotiation, 'marcus').terms).toMatchObject({
      type: 'DEBT',
      interestBp: 1200,
      termMonths: 36,
    });
    expect(byInvestor(negotiation, 'marcus').terms?.derived).toMatchObject({
      interestRupees: 1_800_000,
      totalRepaymentRupees: 6_800_000,
      monthlyInstallmentRupees: 188_889,
    });
    expect(byInvestor(negotiation, 'kenji').terms).toMatchObject({ type: 'ROYALTY', royaltyBp: 500 });
    expect(byInvestor(negotiation, 'kenji').terms?.derived).toMatchObject({
      royaltyCapRupees: 6_000_000,
      estimatedMonthlyRoyaltyRupees: 50_000,
    });
    const eleanor = byInvestor(negotiation, 'eleanor');
    expect(eleanor.terms).toMatchObject({ type: 'MIXED', amountRupees: 5_000_000 });
    expect(eleanor.terms?.derived).toMatchObject({
      impliedValuationRupees: 37_500_000,
      interestRupees: 400_000,
    });
    expect(byInvestor(negotiation, 'camila')).toMatchObject({ status: 'PASSED', terms: null });

    // One Gemini call per investor persona for the offer decision.
    const offerCalls = llm.calls.filter((c) => c.systemInstruction.includes('Independently decide'));
    expect(offerCalls).toHaveLength(5);
    for (const call of offerCalls) {
      expect(
        ['Aanya', 'Marcus', 'Kenji', 'Eleanor', 'Camila'].filter((n) =>
          call.systemInstruction.includes(`You are ${n}`),
        ),
      ).toHaveLength(1);
    }
  });

  it('never exposes budgets, evaluations, prompts or internal fields', async () => {
    const { pitch, sessionId } = await setup();
    const body = JSON.stringify((await pitch.list(sessionId)).body);
    for (const secret of [
      'PRIVATE-',
      'evaluation',
      'budget',
      '15000000',
      '100000000',
      'aiUsage',
      'version',
      'profileText',
      'UNTRUSTED',
    ]) {
      expect(body).not.toContain(secret);
    }
  });

  it('requires a finished pitch', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const startupId = await createStartup(app, alice.cookie);
    const started = await request(app)
      .post('/api/pitch-sessions')
      .set('Cookie', alice.cookie)
      .send({ startupId });
    const sessionId = (started.body as { data: { session: { id: string } } }).data.session.id;
    const res = await api(app, alice.cookie).generate(sessionId);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'SESSION_NOT_COMPLETED' } });
  });

  it('is idempotent: no duplicate offers and no extra AI calls, even for concurrent requests', async () => {
    const { llm, sessionId, pitch } = await setup();
    const callsBefore = llm.calls.length;
    const results = await Promise.all([pitch.generate(sessionId), pitch.generate(sessionId)]);
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(llm.calls.length).toBe(callsBefore);
    expect(await Offer.countDocuments({ session: sessionId })).toBe(5);

    const fresh = investorLlm();
    const app2 = createApp(testConfig(), { llm: fresh.client });
    const startupId = await createStartup(app2, bob.cookie);
    const bobSession = await playFullPitch(app2, bob.cookie, startupId);
    const bobPitch = api(app2, bob.cookie);
    const [a, b] = await Promise.all([bobPitch.generate(bobSession), bobPitch.generate(bobSession)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await Offer.countDocuments({ session: bobSession })).toBe(5);
    expect(fresh.calls.filter((c) => c.systemInstruction.includes('Independently decide'))).toHaveLength(5);
  });

  it('keeps successful decisions when one investor fails, and retries only the missing one', async () => {
    let failMarcus = true;
    const llm = investorLlm({
      fail: (req) =>
        failMarcus &&
        req.systemInstruction.includes('Independently decide') &&
        req.systemInstruction.includes('You are Marcus Reed')
          ? new LlmError('AI_RATE_LIMITED', 'quota')
          : null,
    });
    const app = createApp(testConfig(), { llm: llm.client });
    const startupId = await createStartup(app, alice.cookie);
    const sessionId = await playFullPitch(app, alice.cookie, startupId);
    const pitch = api(app, alice.cookie);

    const failed = await pitch.generate(sessionId);
    expect(failed.status).toBe(429);
    expect(failed.body).toMatchObject({ error: { code: 'AI_RATE_LIMITED' } });
    expect(await Offer.countDocuments({ session: sessionId })).toBe(4);
    expect(negotiationOf(await pitch.list(sessionId)).status).toBe('NOT_STARTED'); // not all investors have decided

    const before = llm.calls.length;
    failMarcus = false;
    const retried = negotiationOf(await pitch.generate(sessionId));
    expect(retried.offers).toHaveLength(5);
    expect(retried.status).toBe('NEGOTIATING');
    expect(llm.calls.length - before).toBe(1);
  });

  it('turns invalid AI proposals into passes (the server validates every term)', async () => {
    const bad = {
      'Aanya Mehra': {
        decision: 'OFFER',
        explanation: 'Take my money.',
        terms: { type: 'EQUITY', amountRupees: 999_000_000, equityPercent: 90 },
      },
    };
    const { negotiation, llm } = await setup({ offers: bad });
    expect(byInvestor(negotiation, 'aanya')).toMatchObject({ status: 'PASSED', terms: null });
    // One retry with the server's reason, then a pass.
    expect(
      llm.calls.filter(
        (c) =>
          c.systemInstruction.includes('You are Aanya') &&
          c.systemInstruction.includes('Independently decide'),
      ),
    ).toHaveLength(2);
    expect(llm.calls.at(-1)?.prompt).toBeDefined();
  });

  it('rejects AI offers that mention private limits', async () => {
    const leaky = {
      'Aanya Mehra': {
        decision: 'OFFER',
        explanation: 'My budget is ₹1.5 crore.',
        terms: { type: 'EQUITY', amountRupees: 5_000_000, equityPercent: 10 },
      },
    };
    const { negotiation } = await setup({ offers: leaky });
    // The unusable reply is not shown; that investor passes and the other four are unaffected.
    expect(JSON.stringify(negotiation)).not.toContain('budget');
    expect(byInvestor(negotiation, 'aanya').status).toBe('PASSED');
    expect(byInvestor(negotiation, 'marcus').status).toBe('OPEN');
  });

  it('skips the AI for investors who heard no answers', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const startupId = await createStartup(app, alice.cookie);
    const started = await request(app)
      .post('/api/pitch-sessions')
      .set('Cookie', alice.cookie)
      .send({ startupId });
    const id = (started.body as { data: { session: { id: string } } }).data.session.id;
    await request(app).post(`/api/pitch-sessions/${id}/complete`).set('Cookie', alice.cookie);
    const negotiation = negotiationOf(await api(app, alice.cookie).generate(id));
    expect(negotiation.status).toBe('NO_DEAL');
    expect(negotiation.offers.every((o) => o.status === 'PASSED')).toBe(true);
    expect(llm.calls).toHaveLength(0);
  });

  it('refuses without a configured AI', async () => {
    const llm = investorLlm();
    const app = createApp(testConfig(), { llm: llm.client });
    const startupId = await createStartup(app, alice.cookie);
    const sessionId = await playFullPitch(app, alice.cookie, startupId);
    const noAi = createApp(testConfig());
    const res = await api(noAi, alice.cookie).generate(sessionId);
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ error: { code: 'AI_UNAVAILABLE' } });
  });
});

describe('accepting and rejecting', () => {
  it('accepting one offer closes the deal and the other open offers', async () => {
    const { pitch, negotiation, sessionId } = await setup();
    const aanya = byInvestor(negotiation, 'aanya');
    const res = await pitch.accept(aanya.id);
    expect(res.status).toBe(200);
    const after = negotiationOf(res);
    expect(after.status).toBe('DEAL');
    expect(after.deal).toMatchObject({ investorId: 'aanya', status: 'ACCEPTED', agreedVia: 'OFFER' });
    expect(byInvestor(after, 'marcus').status).toBe('CLOSED');
    expect(byInvestor(after, 'camila').status).toBe('PASSED');
    expect((await PitchSession.findById(sessionId))?.dealOfferId?.toString()).toBe(aanya.id);

    expect((await pitch.accept(aanya.id)).status).toBe(409);
    const late = await pitch.accept(byInvestor(negotiation, 'marcus').id);
    expect(late.status).toBe(409);
    expect(late.body).toMatchObject({ error: { code: 'OFFER_NOT_OPEN' } });
    expect((await pitch.reject(byInvestor(negotiation, 'marcus').id)).status).toBe(409);
  });

  it('two conflicting acceptances can never both succeed (409)', async () => {
    const { pitch, negotiation, sessionId } = await setup();
    const ids = ['aanya', 'marcus', 'kenji', 'eleanor'].map((i) => byInvestor(negotiation, i).id);
    const results = await Promise.all(ids.map((id) => pitch.accept(id)));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409, 409, 409]);
    expect(await Offer.countDocuments({ session: sessionId, status: 'ACCEPTED' })).toBe(1);
    expect(await Offer.countDocuments({ session: sessionId, status: 'OPEN' })).toBe(0);
    const winner = await Offer.findOne({ session: sessionId, status: 'ACCEPTED' });
    expect((await PitchSession.findById(sessionId))?.dealOfferId?.toString()).toBe(winner?.id);
  });

  it('rejecting offers moves the negotiation to NO_DEAL when none remain', async () => {
    const { pitch, negotiation } = await setup();
    const open = negotiation.offers.filter((o) => o.status === 'OPEN');
    let last = negotiation;
    for (const [i, offer] of open.entries()) {
      const res = await pitch.reject(offer.id);
      expect(res.status).toBe(200);
      last = negotiationOf(res);
      expect(last.status).toBe(i < open.length - 1 ? 'NEGOTIATING' : 'NO_DEAL');
    }
    expect(byInvestor(last, 'aanya').status).toBe('REJECTED');
    const again = await pitch.reject(open[0]?.id ?? '');
    expect(again.status).toBe(409);
  });

  it('cannot accept a pass', async () => {
    const { pitch, negotiation } = await setup();
    expect((await pitch.accept(byInvestor(negotiation, 'camila').id)).status).toBe(409);
  });
});

describe('counteroffers', () => {
  it('an accepted counter finalises the deal on the countered terms', async () => {
    const { pitch, negotiation, llm } = await setup();
    const aanya = byInvestor(negotiation, 'aanya');
    const res = await pitch.counter(aanya.id, equityCounter(8));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: { outcome: 'ACCEPTED' } });
    const after = negotiationOf(res);
    expect(after.status).toBe('DEAL');
    expect(after.deal).toMatchObject({ agreedVia: 'COUNTER', terms: { equityBp: 800 } });
    expect(after.deal?.terms?.derived.impliedValuationRupees).toBe(62_500_000);
    expect(after.deal?.counters).toMatchObject([{ outcome: 'ACCEPTED' }]);
    expect(byInvestor(after, 'marcus').status).toBe('CLOSED');
    const counterCalls = llm.calls.filter((c) =>
      c.systemInstruction.includes('founder has sent a counteroffer'),
    );
    expect(counterCalls).toHaveLength(1);
    expect(counterCalls[0]?.prompt).toContain('6,25,00,000'); // server-computed figures are given to the model
  });

  it('a rejected counter leaves the original offer open; counters are limited and not repeatable', async () => {
    const { pitch, negotiation } = await setup({
      counter: () => ({ decision: 'REJECT', message: 'Too rich for me.' }),
    });
    const aanya = byInvestor(negotiation, 'aanya');

    const first = await pitch.counter(aanya.id, equityCounter(5));
    expect(first.body).toMatchObject({ data: { outcome: 'REJECTED', response: 'Too rich for me.' } });
    const stillOpen = byInvestor(negotiationOf(first), 'aanya');
    expect(stillOpen).toMatchObject({ status: 'OPEN', countersUsed: 1, terms: { equityBp: 1000 } });

    const duplicate = await pitch.counter(aanya.id, equityCounter(5));
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ error: { code: 'DUPLICATE_COUNTER' } });
    const sameAsOffer = await pitch.counter(aanya.id, equityCounter(10));
    expect(sameAsOffer.status).toBe(409);

    expect((await pitch.counter(aanya.id, equityCounter(6))).status).toBe(200);
    const limit = await pitch.counter(aanya.id, equityCounter(7));
    expect(limit.status).toBe(409);
    expect(limit.body).toMatchObject({ error: { code: 'COUNTER_LIMIT_REACHED' } });
    // The original offer can still be accepted.
    expect((await pitch.accept(aanya.id)).status).toBe(200);
  });

  it('validates counteroffers on the server with field-level errors', async () => {
    const { pitch, negotiation } = await setup();
    const aanya = byInvestor(negotiation, 'aanya');
    const bad = await pitch.counter(aanya.id, { amountRupees: 9_000_000, equityPercent: 70 });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toContain('equityPercent');
    expect(JSON.stringify(bad.body)).toContain('amountRupees');
    expect((await pitch.counter(aanya.id, { amountRupees: 100, equityPercent: 10 })).status).toBe(400);
    expect((await pitch.counter(aanya.id, { amountRupees: 5_000_000.5, equityPercent: 10 })).status).toBe(
      400,
    );
    expect((await pitch.counter(aanya.id, { ...equityCounter(8), type: 'DEBT' })).status).toBe(400);
    expect((await pitch.counter(aanya.id, { ...equityCounter(8), status: 'ACCEPTED' })).status).toBe(400);
    expect((await pitch.counter(aanya.id, {})).status).toBe(400);
    expect((await Offer.findById(aanya.id))?.counters).toHaveLength(0);
  });

  it('keeps the deal type of the offer (a debt offer is countered with debt terms)', async () => {
    const { pitch, negotiation } = await setup();
    const marcus = byInvestor(negotiation, 'marcus');
    const missing = await pitch.counter(marcus.id, { amountRupees: 5_000_000, equityPercent: 5 });
    expect(missing.status).toBe(400);
    const ok = await pitch.counter(marcus.id, {
      amountRupees: 5_000_000,
      interestRatePercent: 9,
      termMonths: 36,
    });
    expect(ok.status).toBe(200);
    expect(negotiationOf(ok).deal?.terms).toMatchObject({ type: 'DEBT', interestBp: 900 });
    expect(negotiationOf(ok).deal?.terms?.derived.totalRepaymentRupees).toBe(6_350_000);
  });

  it("rejects counters above an investor's private budget without revealing it or calling the AI", async () => {
    const offers = {
      'Aanya Mehra': {
        decision: 'OFFER',
        explanation: 'Happy to invest.',
        terms: { type: 'EQUITY', amountRupees: 12_000_000, equityPercent: 3 },
      },
    };
    const { pitch, negotiation, llm } = await setup(
      { offers },
      { fundingRequirementRupees: 40_000_000, proposedValuationRupees: 400_000_000 },
    );
    const aanya = byInvestor(negotiation, 'aanya');
    expect(aanya.status).toBe('OPEN');
    const callsBefore = llm.calls.length;
    const res = await pitch.counter(aanya.id, equityCounter(3, 20_000_000));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: { outcome: 'REJECTED' } });
    expect(llm.calls.length).toBe(callsBefore);
    expect(JSON.stringify(res.body)).not.toMatch(/15000000|15,000,000|budget/);
    expect(byInvestor(negotiationOf(res), 'aanya')).toMatchObject({ status: 'OPEN', countersUsed: 1 });
  });

  it('AI errors and malformed AI answers leave the negotiation unchanged', async () => {
    let mode: 'ok' | 'quota' | 'bad' = 'quota';
    const base = investorLlm();
    const llm: LlmClient = {
      model: 'fake',
      generateJson: (request) => {
        if (request.systemInstruction.includes('founder has sent a counteroffer')) {
          if (mode === 'quota') return Promise.reject(new LlmError('AI_RATE_LIMITED', 'quota'));
          if (mode === 'bad') {
            return Promise.resolve({
              text: '{"decision":"ACCEPT","message":"ok fine yes","amount":1}',
              inputTokens: 1,
              outputTokens: 1,
            });
          }
        }
        return base.client.generateJson(request);
      },
    };
    const app = createApp(testConfig(), { llm });
    const startupId = await createStartup(app, alice.cookie);
    const sessionId = await playFullPitch(app, alice.cookie, startupId);
    const pitch = api(app, alice.cookie);
    const aanya = byInvestor(negotiationOf(await pitch.generate(sessionId)), 'aanya');

    const quota = await pitch.counter(aanya.id, equityCounter(8));
    expect(quota.status).toBe(429);
    expect(quota.body).toMatchObject({ error: { code: 'AI_RATE_LIMITED' } });
    mode = 'bad';
    expect((await pitch.counter(aanya.id, equityCounter(8))).status).toBe(502);
    expect(await Offer.findById(aanya.id)).toMatchObject({ status: 'OPEN', counters: [] });

    mode = 'ok';
    expect((await pitch.counter(aanya.id, equityCounter(8))).status).toBe(200);
  });

  it('a counter that is accepted after another deal was agreed returns 409 and changes nothing', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const base = investorLlm();
    const llm: LlmClient = {
      model: 'fake',
      generateJson: async (request) => {
        if (request.systemInstruction.includes('founder has sent a counteroffer')) await gate;
        return base.client.generateJson(request);
      },
    };
    const app = createApp(testConfig(), { llm });
    const startupId = await createStartup(app, alice.cookie);
    const sessionId = await playFullPitch(app, alice.cookie, startupId);
    const pitch = api(app, alice.cookie);
    const n = negotiationOf(await pitch.generate(sessionId));
    const aanya = byInvestor(n, 'aanya');
    const marcus = byInvestor(n, 'marcus');

    const pendingCounter = pitch.counter(aanya.id, equityCounter(8)).then((r) => r);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect((await pitch.accept(marcus.id)).status).toBe(200); // another deal wins while the AI is thinking
    release();
    const result = await pendingCounter;
    expect(result.status).toBe(409);
    expect(await Offer.countDocuments({ session: sessionId, status: 'ACCEPTED' })).toBe(1);
    expect((await Offer.findById(aanya.id))?.status).toBe('CLOSED');
  });
});

describe('ownership and access', () => {
  it("returns 404 for another founder's pitch and offers", async () => {
    const { app, negotiation, sessionId } = await setup();
    const aanya = byInvestor(negotiation, 'aanya');
    const bobApi = api(app, bob.cookie);
    expect((await bobApi.list(sessionId)).status).toBe(404);
    expect((await bobApi.generate(sessionId)).status).toBe(404);
    expect((await bobApi.accept(aanya.id)).status).toBe(404);
    expect((await bobApi.reject(aanya.id)).status).toBe(404);
    expect((await bobApi.counter(aanya.id, equityCounter(8))).status).toBe(404);
    expect((await bobApi.accept('not-an-id')).status).toBe(404);
    expect(await Offer.findById(aanya.id)).toMatchObject({ status: 'OPEN', counters: [] });
    expect((await api(app, alice.cookie).list(sessionId)).status).toBe(200);
  });

  it('requires a logged-in founder', async () => {
    const { app, sessionId } = await setup();
    expect((await request(app).get(`/api/offers?sessionId=${sessionId}`)).status).toBe(401);
    const host = await createUserWithSession('host@example.com', 'HOST');
    expect(
      (await request(app).get(`/api/offers?sessionId=${sessionId}`).set('Cookie', host.cookie)).status,
    ).toBe(403);
    expect(
      (await request(app).post('/api/offers/generate').set('Cookie', alice.cookie).send({})).status,
    ).toBe(400);
  });
});
