import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './authSchemas.js';

describe('registerSchema', () => {
  it('normalizes email to lowercase, trims fullName, and accepts valid passwords', () => {
    const parsed = registerSchema.parse({
      fullName: '  Urvashi Pathak  ',
      email: '  URVASHI@Example.COM ',
      password: 'Password1',
    });
    expect(parsed).toEqual({
      fullName: 'Urvashi Pathak',
      email: 'urvashi@example.com',
      password: 'Password1',
    });
  });

  it('rejects extra keys such as role via strictObject', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Test User',
        email: 'test@example.com',
        password: 'Password1',
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });

  it('rejects passwords over 72 UTF-8 bytes or missing letter/digit', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Test User',
        email: 'test@example.com',
        password: 'onlyletters',
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        fullName: 'Test User',
        email: 'test@example.com',
        password: '12345678',
      }).success,
    ).toBe(false);

    // 25 four-byte emoji + 'a1' = 102 UTF-8 bytes (> 72 byte bcrypt limit)
    expect(
      registerSchema.safeParse({
        fullName: 'Test User',
        email: 'test@example.com',
        password: `${'🚀'.repeat(25)}a1`,
      }).success,
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('lowercases email and rejects empty password or unknown fields', () => {
    expect(loginSchema.parse({ email: ' Founder@Example.COM ', password: 'x' })).toEqual({
      email: 'founder@example.com',
      password: 'x',
    });
    expect(loginSchema.safeParse({ email: 'founder@example.com', password: '' }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'founder@example.com', password: 'x', remember: true }).success,
    ).toBe(false);
  });
});
