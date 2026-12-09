import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../models/User.js';
import { startTestDatabase } from '../test/testDatabase.js';
import { setUserRoleByEmail } from './userRoles.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;

beforeAll(async () => {
  db = await startTestDatabase();
  await User.create({ fullName: 'First Admin', email: 'boss@example.com', passwordHash: '$2b$04$x' });
});
afterAll(async () => {
  await db.stop();
});

describe('setUserRoleByEmail (first-admin CLI)', () => {
  it('promotes an existing account and signs out its sessions', async () => {
    const user = await setUserRoleByEmail('  BOSS@example.com ', 'ADMIN');
    expect(user.role).toBe('ADMIN');
    const stored = await User.findOne({ email: 'boss@example.com' });
    expect(stored?.tokenVersion).toBe(1);
  });

  it('fails clearly for an unknown email (it never creates accounts)', async () => {
    await expect(setUserRoleByEmail('ghost@example.com', 'ADMIN')).rejects.toThrow(/No account found/);
    expect(await User.countDocuments()).toBe(1);
  });
});
