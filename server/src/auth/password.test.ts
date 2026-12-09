import { describe, expect, it } from 'vitest';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('produces a bcrypt hash that is not the plaintext', async () => {
    const hash = await hashPassword('Secret123', 4);
    expect(hash).not.toContain('Secret123');
    expect(hash).toMatch(/^\$2[aby]\$04\$/);
  });

  it('salts every hash (same password → different hashes)', async () => {
    const [a, b] = await Promise.all([hashPassword('Secret123', 4), hashPassword('Secret123', 4)]);
    expect(a).not.toBe(b);
  });

  it('verifies the correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('Secret123', 4);
    await expect(verifyPassword('Secret123', hash)).resolves.toBe(true);
    await expect(verifyPassword('secret123', hash)).resolves.toBe(false);
  });

  it('uses the configured cost factor', async () => {
    expect(await hashPassword('Secret123', 5)).toMatch(/^\$2[aby]\$05\$/);
  });

  it('provides a cached dummy hash for timing-safe login failures', async () => {
    const first = await getDummyHash(4);
    expect(await getDummyHash(4)).toBe(first);
    await expect(verifyPassword('anything', first)).resolves.toBe(false);
  });
});
