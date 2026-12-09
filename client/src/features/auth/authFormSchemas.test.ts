import { describe, expect, it } from 'vitest';
import { loginFormSchema, registerFormSchema } from './authFormSchemas';

describe('loginFormSchema', () => {
  it('trims valid emails and accepts non-empty passwords', () => {
    const parsed = loginFormSchema.parse({ email: '  founder@example.com  ', password: 'secret' });
    expect(parsed).toEqual({ email: 'founder@example.com', password: 'secret' });
  });

  it('rejects empty email, malformed email, and empty password', () => {
    const empty = loginFormSchema.safeParse({ email: '', password: '' });
    expect(empty.success).toBe(false);

    const badEmail = loginFormSchema.safeParse({ email: 'not-an-email', password: 'secret' });
    expect(badEmail.success).toBe(false);
    if (!badEmail.success) {
      expect(badEmail.error.issues[0]?.message).toBe('Enter a valid email address');
    }
  });
});

describe('registerFormSchema', () => {
  it('accepts valid founder registration fields', () => {
    const parsed = registerFormSchema.parse({
      fullName: '  Urvashi Pathak ',
      email: 'urvashi@example.com',
      password: 'Password1',
    });
    expect(parsed.fullName).toBe('Urvashi Pathak');
  });

  it('enforces name length and password strength rules', () => {
    const shortName = registerFormSchema.safeParse({
      fullName: 'A',
      email: 'a@example.com',
      password: 'Password1',
    });
    expect(shortName.success).toBe(false);

    const noDigit = registerFormSchema.safeParse({
      fullName: 'Asha',
      email: 'a@example.com',
      password: 'OnlyLetters',
    });
    expect(noDigit.success).toBe(false);

    const noLetter = registerFormSchema.safeParse({
      fullName: 'Asha',
      email: 'a@example.com',
      password: '12345678',
    });
    expect(noLetter.success).toBe(false);

    const tooLong = registerFormSchema.safeParse({
      fullName: 'Asha',
      email: 'a@example.com',
      password: `${'a'.repeat(72)}1`,
    });
    expect(tooLong.success).toBe(false);
  });
});
