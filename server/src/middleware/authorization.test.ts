import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { AUTH_COOKIE } from '../auth/cookies.js';
import { signAuthToken } from '../auth/token.js';
import { sendSuccess } from '../lib/apiResponse.js';
import { User, type UserRole } from '../models/User.js';
import { TEST_JWT_SECRET, testConfig } from '../test/testConfig.js';
import { startTestDatabase } from '../test/testDatabase.js';
import { authenticate } from './authenticate.js';
import { errorHandler } from './errorHandler.js';
import { requireRole } from './requireRole.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;
const cookies: Record<UserRole, string> = { FOUNDER: '', HOST: '', ADMIN: '' };

/** A tiny app with one route per role, to exercise the middleware in isolation. */
function buildRoleTestApp(): Express {
  const app = express();
  app.use(cookieParser());
  const auth = authenticate(TEST_JWT_SECRET);
  const ok = (_req: express.Request, res: express.Response) => {
    sendSuccess(res, null, 'allowed');
  };
  app.get('/founder', auth, requireRole('FOUNDER'), ok);
  app.get('/host', auth, requireRole('HOST'), ok);
  app.get('/admin', auth, requireRole('ADMIN'), ok);
  app.get('/host-or-admin', auth, requireRole('HOST', 'ADMIN'), ok);
  app.use(errorHandler);
  return app;
}

const roleApp = buildRoleTestApp();
const realApp = createApp(testConfig());

beforeAll(async () => {
  db = await startTestDatabase();
  for (const role of ['FOUNDER', 'HOST', 'ADMIN'] as const) {
    const user = await User.create({
      fullName: `${role} User`,
      email: `${role.toLowerCase()}@example.com`,
      passwordHash: '$2b$04$notarealhashnotarealhashnotarealhashnotarealhas',
      role,
    });
    const token = signAuthToken({ userId: user.id, tokenVersion: 0 }, TEST_JWT_SECRET, 600);
    cookies[role] = `${AUTH_COOKIE}=${token}`;
  }
});
afterAll(async () => {
  await db.stop();
});

const matrix: [route: string, role: UserRole, expected: number][] = [
  ['/founder', 'FOUNDER', 200],
  ['/founder', 'HOST', 403],
  ['/founder', 'ADMIN', 403],
  ['/host', 'HOST', 200],
  ['/host', 'FOUNDER', 403],
  ['/host', 'ADMIN', 403],
  ['/admin', 'ADMIN', 200],
  ['/admin', 'FOUNDER', 403],
  ['/admin', 'HOST', 403],
  ['/host-or-admin', 'HOST', 200],
  ['/host-or-admin', 'ADMIN', 200],
  ['/host-or-admin', 'FOUNDER', 403],
];

describe('requireRole', () => {
  it.each(matrix)('%s as %s → %i', async (route, role, expected) => {
    const res = await request(roleApp).get(route).set('Cookie', cookies[role]);
    expect(res.status).toBe(expected);
    if (expected === 403) {
      expect(res.body).toMatchObject({ success: false, error: { code: 'FORBIDDEN' } });
    }
  });

  it('returns 401 (not 403) when not logged in', async () => {
    const res = await request(roleApp).get('/admin');
    expect(res.status).toBe(401);
  });

  it('uses the role stored in the database, so a demotion takes effect immediately', async () => {
    await User.updateOne({ email: 'admin@example.com' }, { role: 'FOUNDER' });
    const res = await request(roleApp).get('/admin').set('Cookie', cookies.ADMIN);
    expect(res.status).toBe(403);
    await User.updateOne({ email: 'admin@example.com' }, { role: 'ADMIN' });
  });
});

describe('GET /api/admin/users (real admin route)', () => {
  it('is forbidden for founders and hosts', async () => {
    for (const role of ['FOUNDER', 'HOST'] as const) {
      const res = await request(realApp).get('/api/admin/users').set('Cookie', cookies[role]);
      expect(res.status).toBe(403);
    }
  });

  it('lists users for admins without any password hashes', async () => {
    const res = await request(realApp).get('/api/admin/users?limit=2').set('Cookie', cookies.ADMIN);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { page: 1, limit: 2, total: 3 } });
    expect((res.body as { data: { users: unknown[] } }).data.users).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2b\$/);
  });

  it('validates query parameters', async () => {
    const res = await request(realApp).get('/api/admin/users?limit=5000').set('Cookie', cookies.ADMIN);
    expect(res.status).toBe(400);
  });
});
