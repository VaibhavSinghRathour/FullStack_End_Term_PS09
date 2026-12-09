import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { PitchDeckExtraction } from '../models/PitchDeckExtraction.js';
import { Startup } from '../models/Startup.js';
import { createUserWithSession } from '../test/authHelpers.js';
import { testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';

const app = createApp(testConfig());
let db: Awaited<ReturnType<typeof startTestDatabase>>;
let alice: { id: string; cookie: string };
let bob: { id: string; cookie: string };
let host: { id: string; cookie: string };
let admin: { id: string; cookie: string };

const complete = {
  name: 'Acme Farms',
  industry: 'AgriTech',
  description: 'Farm-to-table produce marketplace.',
  problem: 'Farmers lose 30% of income to middlemen.',
  solution: 'Direct marketplace connecting farms to restaurants.',
  targetCustomers: 'Restaurants in Tier 1 cities',
  businessModel: 'Marketplace',
  revenueModel: '8% commission per order',
  fundingRequirementRupees: 5_000_000,
  proposedValuationRupees: 50_000_000,
  stage: 'EARLY_REVENUE',
  confirmed: true,
};

beforeAll(async () => {
  db = await startTestDatabase();
});
beforeEach(async () => {
  await db.clear();
  alice = await createUserWithSession('alice@example.com');
  bob = await createUserWithSession('bob@example.com');
  host = await createUserWithSession('host@example.com', 'HOST');
  admin = await createUserWithSession('admin@example.com', 'ADMIN');
});
afterAll(async () => {
  await db.stop();
});

const create = (cookie: string, body: object = complete) =>
  request(app).post('/api/startups').set('Cookie', cookie).send(body);

async function createdId(cookie: string, body: object = complete): Promise<string> {
  const res = await create(cookie, body);
  return (res.body as { data: { startup: { id: string } } }).data.startup.id;
}

describe('POST /api/startups', () => {
  it('creates a confirmed, complete profile with dealMath-derived numbers', async () => {
    const res = await create(alice.cookie);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      data: {
        startup: {
          name: 'Acme Farms',
          profileStatus: 'COMPLETE',
          missingFields: [],
          source: 'MANUAL',
          fundingRequirementRupees: 5_000_000,
          derived: { impliedEquityBasisPoints: 1000 },
        },
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('founder');
  });

  it('marks partial profiles INCOMPLETE and lists missing fields', async () => {
    const res = await create(alice.cookie, { name: 'Tiny Idea', confirmed: true });
    expect(res.status).toBe(201);
    const startup = (res.body as { data: { startup: { profileStatus: string; missingFields: string[] } } })
      .data.startup;
    expect(startup.profileStatus).toBe('INCOMPLETE');
    expect(startup.missingFields).toEqual(expect.arrayContaining(['industry', 'fundingRequirementRupees']));
  });

  it('refuses to save without explicit founder confirmation', async () => {
    const { confirmed: _c, ...unconfirmed } = complete;
    for (const body of [
      unconfirmed,
      { ...unconfirmed, confirmed: false },
      { ...unconfirmed, confirmed: 'yes' },
    ]) {
      const res = await create(alice.cookie, body);
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    }
    expect(await Startup.countDocuments()).toBe(0);
  });

  it('rejects server-controlled fields (mass assignment)', async () => {
    for (const extra of [
      { founder: bob.id },
      { profileStatus: 'COMPLETE' },
      { pitchDeck: { originalName: 'x.pdf' } },
      { source: 'PDF_EXTRACTION' },
    ]) {
      const res = await create(alice.cookie, { ...complete, ...extra });
      expect(res.status).toBe(400);
    }
  });

  it('validates types, limits, integers and funding ≤ valuation', async () => {
    const bad = await create(alice.cookie, {
      ...complete,
      name: 'A',
      tagline: 'x'.repeat(161),
      currentRevenueRupees: 99.5,
      monthlyExpensesRupees: -10,
      stage: 'UNICORN',
    });
    expect(bad.status).toBe(400);
    const fields = (bad.body as { error: { details: { field: string }[] } }).error.details.map(
      (d) => d.field,
    );
    expect(fields).toEqual(
      expect.arrayContaining(['name', 'tagline', 'currentRevenueRupees', 'monthlyExpensesRupees', 'stage']),
    );

    const overAsk = await create(alice.cookie, { ...complete, fundingRequirementRupees: 60_000_000 });
    expect(overAsk.status).toBe(400);
  });

  it('requires a logged-in FOUNDER', async () => {
    expect((await request(app).post('/api/startups').send(complete)).status).toBe(401);
    expect((await create(host.cookie)).status).toBe(403);
    expect((await create(admin.cookie)).status).toBe(403);
  });
});

describe('ownership', () => {
  it('lists only my startups', async () => {
    await createdId(alice.cookie);
    await createdId(bob.cookie, { ...complete, name: 'Bob Co' });
    const res = await request(app).get('/api/startups/me').set('Cookie', alice.cookie);
    expect(res.status).toBe(200);
    const names = (res.body as { data: { startups: { name: string }[] } }).data.startups.map((s) => s.name);
    expect(names).toEqual(['Acme Farms']);
  });

  it("returns 404 (not 403) for another founder's startup on read, update and delete", async () => {
    const id = await createdId(alice.cookie);
    const asBob = [
      request(app).get(`/api/startups/${id}`).set('Cookie', bob.cookie),
      request(app).patch(`/api/startups/${id}`).set('Cookie', bob.cookie).send({ name: 'Stolen' }),
      request(app).delete(`/api/startups/${id}`).set('Cookie', bob.cookie),
    ];
    for (const res of await Promise.all(asBob)) {
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ error: { code: 'STARTUP_NOT_FOUND' } });
    }
    const stillThere = await Startup.findById(id);
    expect(stillThere?.name).toBe('Acme Farms');
  });

  it('treats malformed ids as not found (no ID manipulation errors leak)', async () => {
    for (const id of ['not-an-id', '../../etc/passwd', '{"$ne":null}']) {
      const res = await request(app)
        .get(`/api/startups/${encodeURIComponent(id)}`)
        .set('Cookie', alice.cookie);
      expect(res.status).toBe(404);
    }
  });

  it('hosts and admins have no access to founder startups in this phase', async () => {
    const id = await createdId(alice.cookie);
    expect((await request(app).get(`/api/startups/${id}`).set('Cookie', host.cookie)).status).toBe(403);
    expect((await request(app).get(`/api/startups/${id}`).set('Cookie', admin.cookie)).status).toBe(403);
  });
});

describe('PATCH and DELETE', () => {
  it('updates my startup, clears fields with null/empty string and recomputes completeness', async () => {
    const id = await createdId(alice.cookie);
    const res = await request(app)
      .patch(`/api/startups/${id}`)
      .set('Cookie', alice.cookie)
      .send({ tagline: 'Fresh from the farm', industry: '' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      data: { startup: { tagline: 'Fresh from the farm', industry: null, profileStatus: 'INCOMPLETE' } },
    });
  });

  it('checks funding ≤ valuation against the stored values', async () => {
    const id = await createdId(alice.cookie);
    const res = await request(app)
      .patch(`/api/startups/${id}`)
      .set('Cookie', alice.cookie)
      .send({ proposedValuationRupees: 1_000 });
    expect(res.status).toBe(400);
  });

  it('rejects empty and unknown-field updates', async () => {
    const id = await createdId(alice.cookie);
    expect(
      (await request(app).patch(`/api/startups/${id}`).set('Cookie', alice.cookie).send({})).status,
    ).toBe(400);
    expect(
      (await request(app).patch(`/api/startups/${id}`).set('Cookie', alice.cookie).send({ founder: bob.id }))
        .status,
    ).toBe(400);
  });

  it('returns 409 EDIT_CONFLICT when the startup changed between read and write', async () => {
    const id = await createdId(alice.cookie);
    const original = Startup.findOneAndUpdate.bind(Startup);
    // Simulate another request saving the same startup in the middle of this one.
    const spy = vi.spyOn(Startup, 'findOneAndUpdate').mockImplementationOnce(((
      ...args: Parameters<typeof original>
    ) => {
      return Startup.updateOne(
        { _id: id },
        { $set: { tagline: 'Saved by another tab', updatedAt: new Date(Date.now() + 60_000) } },
        { timestamps: false },
      ).then(() => original(...args));
    }) as unknown as typeof Startup.findOneAndUpdate);

    const res = await request(app)
      .patch(`/api/startups/${id}`)
      .set('Cookie', alice.cookie)
      .send({ tagline: 'My edit' });
    spy.mockRestore();

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'EDIT_CONFLICT' } });
    expect((await Startup.findById(id))?.tagline).toBe('Saved by another tab');
  });

  it('deletes my startup', async () => {
    const id = await createdId(alice.cookie);
    const res = await request(app).delete(`/api/startups/${id}`).set('Cookie', alice.cookie);
    expect(res.status).toBe(200);
    expect(await Startup.countDocuments()).toBe(0);
    expect((await request(app).get(`/api/startups/${id}`).set('Cookie', alice.cookie)).status).toBe(404);
  });
});

describe('creating from a pitch-deck extraction', () => {
  async function makeExtraction(ownerId: string) {
    return PitchDeckExtraction.create({
      owner: ownerId,
      deck: {
        deckId: 'deck-1',
        originalName: 'deck.pdf',
        sizeBytes: 1234,
        pageCount: 3,
        textChars: 500,
        truncated: false,
      },
      status: 'EXTRACTED',
      draft: {},
      expiresAt: new Date(Date.now() + 60_000),
    });
  }

  it('links deck metadata from the server-side record (not from the client)', async () => {
    const extraction = await makeExtraction(alice.id);
    const res = await create(alice.cookie, { ...complete, deckExtractionId: extraction.id });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      data: { startup: { source: 'PDF_EXTRACTION', pitchDeck: { originalName: 'deck.pdf', pageCount: 3 } } },
    });
  });

  it("cannot use another founder's extraction", async () => {
    const extraction = await makeExtraction(bob.id);
    const res = await create(alice.cookie, { ...complete, deckExtractionId: extraction.id });
    expect(res.status).toBe(404);
    expect(await Startup.countDocuments()).toBe(0);
  });

  it('an extraction can be used only once, even under concurrent requests', async () => {
    const extraction = await makeExtraction(alice.id);
    const results = await Promise.all([
      create(alice.cookie, { ...complete, deckExtractionId: extraction.id }),
      create(alice.cookie, { ...complete, deckExtractionId: extraction.id }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Startup.countDocuments()).toBe(1);
  });

  it('rejects expired extractions', async () => {
    const extraction = await makeExtraction(alice.id);
    await PitchDeckExtraction.updateOne({ _id: extraction._id }, { expiresAt: new Date(Date.now() - 1000) });
    const res = await create(alice.cookie, { ...complete, deckExtractionId: extraction.id });
    expect(res.status).toBe(409);
  });
});
