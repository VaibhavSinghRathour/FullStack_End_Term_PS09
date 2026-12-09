import type { Error } from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toPublicUser } from '../lib/publicUser.js';
import { startTestDatabase } from '../test/testDatabase.js';
import { User } from './User.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;

beforeAll(async () => {
  db = await startTestDatabase();
});
afterEach(async () => {
  await db.clear();
});
afterAll(async () => {
  await db.stop();
});

const valid = { fullName: 'Asha Founder', email: 'asha@example.com', passwordHash: '$2b$04$hash' };

describe('User model validation', () => {
  it('applies FOUNDER / ACTIVE / tokenVersion 0 defaults and timestamps', async () => {
    const user = await User.create(valid);
    expect(user.role).toBe('FOUNDER');
    expect(user.status).toBe('ACTIVE');
    expect(user.tokenVersion).toBe(0);
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('normalizes email to trimmed lowercase', async () => {
    const user = await User.create({ ...valid, email: '  Asha@Example.COM ' });
    expect(user.email).toBe('asha@example.com');
  });

  async function validationErrorPaths(doc: InstanceType<typeof User>): Promise<string[]> {
    const err = (await doc.validate().catch((e: unknown) => e)) as Error.ValidationError | undefined;
    return Object.keys(err?.errors ?? {});
  }

  it('requires fullName, email and passwordHash', async () => {
    expect(await validationErrorPaths(new User({}))).toEqual(
      expect.arrayContaining(['fullName', 'email', 'passwordHash']),
    );
  });

  it('rejects invalid email, unknown role, unknown status and too-short names', async () => {
    const doc = new User({
      ...valid,
      email: 'not-an-email',
      role: 'SUPERUSER',
      status: 'DELETED',
      fullName: 'A',
    });
    expect(await validationErrorPaths(doc)).toEqual(
      expect.arrayContaining(['email', 'role', 'status', 'fullName']),
    );
  });

  it('has a unique email index built in the database after connecting', async () => {
    const indexes = await User.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: { email: 1 }, unique: true })]),
    );
  });

  it('enforces unique emails case-insensitively (via lowercase normalization)', async () => {
    await User.create(valid);
    await expect(User.create({ ...valid, email: 'ASHA@example.com' })).rejects.toMatchObject({
      code: 11000,
    });
  });

  it('does not select passwordHash by default', async () => {
    await User.create(valid);
    const found = await User.findOne({ email: valid.email });
    expect(found?.passwordHash).toBeUndefined();
  });

  it('never serializes passwordHash or tokenVersion (toJSON and toPublicUser)', async () => {
    const created = await User.create(valid);
    const json = JSON.stringify(created);
    expect(json).not.toContain('passwordHash');
    expect(json).not.toContain('tokenVersion');

    const pub = toPublicUser(created);
    expect(Object.keys(pub).sort()).toEqual(
      ['createdAt', 'email', 'fullName', 'id', 'role', 'status', 'updatedAt'].sort(),
    );
  });
});
