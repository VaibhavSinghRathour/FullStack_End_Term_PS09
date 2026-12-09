import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LlmError } from '../ai/llmClient.js';
import { createApp } from '../app.js';
import { PitchDeckExtraction } from '../models/PitchDeckExtraction.js';
import { Startup } from '../models/Startup.js';
import { createUserWithSession } from '../test/authHelpers.js';
import { explicitMoney, explicitText, rawExtraction } from '../test/extractionFixtures.js';
import { fakeLlm } from '../test/fakeLlm.js';
import { makePdf } from '../test/makePdf.js';
import { testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;
let founder: { id: string; cookie: string };
let other: { id: string; cookie: string };

const deckPdf = makePdf([
  ['Acme Farms', 'Farm to table marketplace connecting farmers and restaurants'],
  ['We are raising Rs 50 lakh'],
]);
const goodAiResponse = JSON.stringify(
  rawExtraction({
    name: explicitText('Acme Farms', 'Acme Farms'),
    fundingRequirement: explicitMoney(50, 'lakh', 'raising Rs 50 lakh'),
  }),
);

beforeAll(async () => {
  db = await startTestDatabase();
});
beforeEach(async () => {
  await db.clear();
  founder = await createUserWithSession('founder@example.com');
  other = await createUserWithSession('other@example.com');
});
afterAll(async () => {
  await db.stop();
});

function upload(
  app: ReturnType<typeof createApp>,
  cookie: string,
  buffer: Buffer,
  filename = 'deck.pdf',
  contentType = 'application/pdf',
) {
  return request(app)
    .post('/api/pitch-decks')
    .set('Cookie', cookie)
    .attach('deck', buffer, { filename, contentType });
}

describe('POST /api/pitch-decks — file validation', () => {
  const app = createApp(testConfig(), { llm: fakeLlm([]).client });

  it('rejects non-PDF extensions and MIME types with 415', async () => {
    expect((await upload(app, founder.cookie, deckPdf, 'deck.docx')).status).toBe(415);
    expect((await upload(app, founder.cookie, deckPdf, 'deck.pdf', 'text/html')).status).toBe(415);
    expect((await upload(app, founder.cookie, deckPdf, 'deck.pdf.exe', 'application/pdf')).status).toBe(415);
  });

  it('rejects files that only pretend to be PDFs (signature check)', async () => {
    const res = await upload(app, founder.cookie, Buffer.from('<script>alert(1)</script>'));
    expect(res.status).toBe(415);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_PDF_SIGNATURE' } });
  });

  it('rejects files over 15 MB with 413', async () => {
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(15 * 1024 * 1024 + 1, 0x20)]);
    const res = await upload(app, founder.cookie, big);
    expect(res.status).toBe(413);
    expect(res.body).toMatchObject({ error: { code: 'FILE_TOO_LARGE' } });
  });

  it('rejects malformed PDFs with 422 and creates no records', async () => {
    const res = await upload(app, founder.cookie, Buffer.from('%PDF-1.4\nnot a real pdf body'));
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ error: { code: 'PDF_MALFORMED' } });
    expect(await PitchDeckExtraction.countDocuments()).toBe(0);
  });

  it('requires a file in the "deck" field', async () => {
    const res = await request(app).post('/api/pitch-decks').set('Cookie', founder.cookie).field('x', '1');
    expect(res.status).toBe(400);
    const wrongField = await request(app)
      .post('/api/pitch-decks')
      .set('Cookie', founder.cookie)
      .attach('file', deckPdf, { filename: 'deck.pdf', contentType: 'application/pdf' });
    expect(wrongField.status).toBe(400);
  });

  it('requires a logged-in founder', async () => {
    expect((await request(app).post('/api/pitch-decks')).status).toBe(401);
    const host = await createUserWithSession('host@example.com', 'HOST');
    expect((await upload(app, host.cookie, deckPdf)).status).toBe(403);
  });
});

describe('POST /api/pitch-decks — extraction', () => {
  it('extracts a draft with the AI, returns safe metadata and does NOT create a startup', async () => {
    const llm = fakeLlm([goodAiResponse]);
    const app = createApp(testConfig(), { llm: llm.client });
    const tmpBefore = readdirSync(tmpdir()).length;

    const res = await upload(app, founder.cookie, deckPdf, '../../secret folder/My Deck.pdf');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      data: {
        extraction: {
          status: 'EXTRACTED',
          failureCode: null,
          deck: { originalName: 'My Deck.pdf', pageCount: 2, truncated: false },
          draft: {
            name: { value: 'Acme Farms', status: 'explicit' },
            fundingRequirementRupees: { value: 5_000_000, status: 'explicit' },
            proposedValuationRupees: { value: null, status: 'missing' },
          },
          used: false,
        },
      },
    });
    // Deck text reached the AI only inside the prompt boundary.
    expect(llm.calls).toHaveLength(1);
    expect(llm.calls[0]?.prompt).toContain('[Page 2]\nWe are raising Rs 50 lakh');
    // No startup until the founder confirms; no raw text or prompt returned; no temp files written.
    expect(await Startup.countDocuments()).toBe(0);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('Farm to table marketplace connecting');
    expect(body).not.toMatch(/systemInstruction|UNTRUSTED|inputTokens/);
    expect(readdirSync(tmpdir()).length).toBeLessThanOrEqual(tmpBefore);
  });

  it('handles scanned/image-only decks without calling the AI', async () => {
    const llm = fakeLlm([]);
    const res = await upload(createApp(testConfig(), { llm: llm.client }), founder.cookie, makePdf([[], []]));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ data: { extraction: { status: 'NO_TEXT', draft: null } } });
    expect(llm.calls).toHaveLength(0);
  });

  it('reports AI_NOT_CONFIGURED when no Gemini key is set', async () => {
    const res = await upload(createApp(testConfig()), founder.cookie, deckPdf);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      data: { extraction: { status: 'AI_FAILED', failureCode: 'AI_NOT_CONFIGURED', draft: null } },
    });
  });

  it.each([
    ['AI_RATE_LIMITED', new LlmError('AI_RATE_LIMITED', 'Gemini quota or rate limit reached')],
    ['AI_TIMEOUT', new LlmError('AI_TIMEOUT', 'Gemini did not respond in time')],
  ] as const)('degrades gracefully on %s', async (code, error) => {
    const res = await upload(
      createApp(testConfig(), { llm: fakeLlm([error]).client }),
      founder.cookie,
      deckPdf,
    );
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ data: { extraction: { status: 'AI_FAILED', failureCode: code } } });
  });

  it('reports AI_INVALID_RESPONSE when the model keeps returning bad data', async () => {
    const llm = fakeLlm(['nope', '{"fields":{}}']);
    const res = await upload(createApp(testConfig(), { llm: llm.client }), founder.cookie, deckPdf);
    expect(res.body).toMatchObject({ data: { extraction: { failureCode: 'AI_INVALID_RESPONSE' } } });
  });

  it('rate-limits uploads per founder', async () => {
    const app = createApp(testConfig({ deckUploadsPerHour: 1 }), { llm: fakeLlm([goodAiResponse]).client });
    expect((await upload(app, founder.cookie, deckPdf)).status).toBe(201);
    const second = await upload(app, founder.cookie, deckPdf);
    expect(second.status).toBe(429);
    expect(second.body).toMatchObject({ error: { code: 'TOO_MANY_UPLOADS' } });
  });
});

describe('GET /api/pitch-decks/:id', () => {
  it('is visible to its owner only', async () => {
    const app = createApp(testConfig(), { llm: fakeLlm([goodAiResponse]).client });
    const created = await upload(app, founder.cookie, deckPdf);
    const id = (created.body as { data: { extraction: { id: string } } }).data.extraction.id;

    expect((await request(app).get(`/api/pitch-decks/${id}`).set('Cookie', founder.cookie)).status).toBe(200);
    expect((await request(app).get(`/api/pitch-decks/${id}`).set('Cookie', other.cookie)).status).toBe(404);
    expect((await request(app).get('/api/pitch-decks/not-an-id').set('Cookie', founder.cookie)).status).toBe(
      404,
    );
  });
});

describe('founder confirmation flow', () => {
  it('draft → founder edits → confirmed save links the deck; the draft cannot be reused', async () => {
    const app = createApp(testConfig(), { llm: fakeLlm([goodAiResponse]).client });
    const created = await upload(app, founder.cookie, deckPdf);
    const extraction = (created.body as { data: { extraction: { id: string } } }).data.extraction;

    const confirmed = {
      name: 'Acme Farms Pvt Ltd', // founder corrected the name
      fundingRequirementRupees: 5_000_000,
      deckExtractionId: extraction.id,
      confirmed: true,
    };
    const saved = await request(app).post('/api/startups').set('Cookie', founder.cookie).send(confirmed);
    expect(saved.status).toBe(201);
    expect(saved.body).toMatchObject({
      data: {
        startup: { name: 'Acme Farms Pvt Ltd', source: 'PDF_EXTRACTION', pitchDeck: { pageCount: 2 } },
      },
    });

    const again = await request(app).post('/api/startups').set('Cookie', founder.cookie).send(confirmed);
    expect(again.status).toBe(409);
  });
});
