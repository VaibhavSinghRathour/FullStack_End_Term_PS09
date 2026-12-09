import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { AUTH_COOKIE } from '../auth/cookies.js';
import { User } from '../models/User.js';
import { TEST_JWT_SECRET, testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';

const app = createApp(testConfig());
const PASSWORD = 'Str0ngPassw0rd';
const founder = { fullName: 'Asha Founder', email: 'asha@example.com', password: PASSWORD };

let db: Awaited<ReturnType<typeof startTestDatabase>>;
const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
  vi.spyOn(console, method),
);

beforeAll(async () => {
  db = await startTestDatabase();
});
afterEach(async () => {
  await db.clear();
});
afterAll(async () => {
  await db.stop();
});

function sessionCookie(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = raw?.find((c) => c.startsWith(`${AUTH_COOKIE}=`));
  if (!cookie) throw new Error('No session cookie set');
  return cookie;
}

const cookiePair = (cookie: string) => cookie.split(';')[0] ?? '';

async function register(body: object = founder) {
  return request(app).post('/api/auth/register').send(body);
}

describe('POST /api/auth/register', () => {
  it('creates a FOUNDER, returns a public user and sets a secure session cookie', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      message: 'Account created',
      data: {
        user: { fullName: 'Asha Founder', email: 'asha@example.com', role: 'FOUNDER', status: 'ACTIVE' },
      },
    });
    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api/);
  });

  it('stores a bcrypt hash, never the plaintext password', async () => {
    await register();
    const stored = await User.findOne({ email: founder.email }).select('+passwordHash').lean();
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(JSON.stringify(stored)).not.toContain(PASSWORD);
  });

  it('never returns the password, hash or token in the response body', async () => {
    const res = await register();
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(PASSWORD);
    expect(body).not.toMatch(/passwordHash|tokenVersion|\$2[aby]\$/);
    expect(body).not.toContain(cookiePair(sessionCookie(res)).split('=')[1]);
  });

  it('normalizes the email and rejects duplicates (any letter case) with 409', async () => {
    await register();
    const dup = await register({ ...founder, email: '  ASHA@Example.com ' });
    expect(dup.status).toBe(409);
    expect(dup.body).toMatchObject({ success: false, error: { code: 'EMAIL_TAKEN' } });
    expect(await User.countDocuments()).toBe(1);
  });

  it('handles simultaneous duplicate registrations (only one succeeds)', async () => {
    const results = await Promise.all([register(), register(), register()]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
    expect(await User.countDocuments()).toBe(1);
  });

  it.each(['ADMIN', 'HOST', 'FOUNDER'])('rejects any attempt to set role (%s) with 403', async (role) => {
    const res = await register({ ...founder, role });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'ROLE_ASSIGNMENT_FORBIDDEN' } });
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects other unknown fields such as status', async () => {
    const res = await register({ ...founder, status: 'ACTIVE', tokenVersion: 5 });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('validates input and returns field-level errors without echoing values', async () => {
    const res = await register({ fullName: 'A', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    const details = (res.body as { error: { details: { field: string }[] } }).error.details;
    expect(details.map((d) => d.field)).toEqual(expect.arrayContaining(['fullName', 'email', 'password']));
    expect(JSON.stringify(res.body)).not.toContain('short');
  });

  it('requires a letter and a number in the password', async () => {
    expect((await register({ ...founder, password: 'onlyletters' })).status).toBe(400);
    expect((await register({ ...founder, password: '12345678' })).status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials (email case-insensitive)', async () => {
    await register();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ASHA@example.com', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { user: { email: 'asha@example.com' } } });
    expect(sessionCookie(res)).toMatch(/HttpOnly/i);
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    await register();
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: founder.email, password: 'Wrong1234' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password', details: null },
      });
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('blocks suspended accounts with 403', async () => {
    await register();
    await User.updateOne({ email: founder.email }, { status: 'SUSPENDED' });
    const res = await request(app).post('/api/auth/login').send({ email: founder.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'ACCOUNT_SUSPENDED' } });
  });

  it('validates the request body', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('GET /api/auth/me and POST /api/auth/logout', () => {
  it('returns the current user for a valid session', async () => {
    const cookie = cookiePair(sessionCookie(await register()));
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: { user: { email: founder.email, role: 'FOUNDER' } } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenVersion/);
  });

  it('returns 401 without a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
  });

  it('returns 401 TOKEN_EXPIRED for an expired token', async () => {
    const created = await register();
    const userId = (created.body as { data: { user: { id: string } } }).data.user.id;
    const expired = jwt.sign({ ver: 0, exp: Math.floor(Date.now() / 1000) - 5 }, TEST_JWT_SECRET, {
      subject: userId,
    });
    const res = await request(app).get('/api/auth/me').set('Cookie', `${AUTH_COOKIE}=${expired}`);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'TOKEN_EXPIRED' } });
  });

  it('returns 401 INVALID_TOKEN for a forged token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', `${AUTH_COOKIE}=forged.token.value`);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_TOKEN' } });
  });

  it('returns 401 for a valid token whose user no longer exists', async () => {
    const cookie = cookiePair(sessionCookie(await register()));
    await User.deleteMany({});
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });

  it('logout clears the cookie and revokes the token server-side', async () => {
    const cookie = cookiePair(sessionCookie(await register()));

    const out = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
    expect(out.body).toEqual({ success: true, data: null, message: 'Logged out' });
    expect(sessionCookie(out)).toMatch(/Expires=Thu, 01 Jan 1970/);

    // Re-using the old token (e.g. a stolen copy) no longer works.
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(401);
  });

  it('logout is idempotent without a session', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
  });

  it('blocks a suspended user who still holds a valid token', async () => {
    const cookie = cookiePair(sessionCookie(await register()));
    await User.updateOne({ email: founder.email }, { status: 'SUSPENDED' });
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(403);
  });
});

describe('rate limiting', () => {
  it('returns 429 after too many login attempts', async () => {
    const limited = createApp(testConfig({ authMaxRequests: 2 }));
    const attempt = () =>
      request(limited).post('/api/auth/login').send({ email: 'x@example.com', password: 'Nope1234' });
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    const third = await attempt();
    expect(third.status).toBe(429);
    expect(third.body).toMatchObject({ success: false, error: { code: 'TOO_MANY_REQUESTS' } });
  });
});

describe('secrets in logs', () => {
  it('never logs passwords, hashes, tokens or the JWT secret during the auth flows above', () => {
    const logged = consoleSpies.flatMap((spy) => spy.mock.calls.flat().map(String)).join('\n');
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain(TEST_JWT_SECRET);
    expect(logged).not.toMatch(/\$2[aby]\$|eyJ[A-Za-z0-9_-]+\./);
  });
});
