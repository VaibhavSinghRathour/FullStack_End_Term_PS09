import { describe, expect, it } from 'vitest';
import { parseDurationSeconds } from './duration.js';
import { parseEnv } from './env.js';

const VALID = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/example',
  JWT_SECRET: 'x'.repeat(40),
};

describe('parseEnv', () => {
  it('applies safe defaults for optional variables', () => {
    expect(parseEnv(VALID)).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      CLIENT_ORIGIN: 'http://localhost:5173',
      JWT_EXPIRES_IN: '7d',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_TIMEOUT_MS: 60_000,
      ...VALID,
    });
  });

  it('treats GEMINI_API_KEY as optional but validates it when present, without echoing it', () => {
    expect(parseEnv(VALID).GEMINI_API_KEY).toBeUndefined();
    expect(parseEnv({ ...VALID, GEMINI_API_KEY: '' }).GEMINI_API_KEY).toBeUndefined();
    expect(() => parseEnv({ ...VALID, GEMINI_API_KEY: 'short-key' })).toThrow(/GEMINI_API_KEY/);
    expect(() => parseEnv({ ...VALID, GEMINI_API_KEY: '<your-gemini-key-goes-here>' })).toThrow(
      /placeholder/,
    );
    expect(() => parseEnv({ ...VALID, GEMINI_API_KEY: 'short-key' })).not.toThrow(/short-key/);
    expect(() => parseEnv({ ...VALID, GEMINI_MODEL: 'gemini; rm -rf /' })).toThrow(/GEMINI_MODEL/);
  });

  it('coerces PORT from a string', () => {
    expect(parseEnv({ ...VALID, PORT: '5050' }).PORT).toBe(5050);
  });

  it('requires MONGODB_URI and JWT_SECRET, treating empty values as missing', () => {
    expect(() => parseEnv({})).toThrow(/MONGODB_URI is required/);
    expect(() => parseEnv({})).toThrow(/JWT_SECRET is required/);
    expect(() => parseEnv({ MONGODB_URI: '', JWT_SECRET: '' })).toThrow(/MONGODB_URI is required/);
  });

  it('rejects a URI that is not a MongoDB URI', () => {
    expect(() => parseEnv({ ...VALID, MONGODB_URI: 'postgres://x' })).toThrow(/mongodb:\/\//);
  });

  it('rejects a URI that still contains a <db_password> placeholder', () => {
    expect(() =>
      parseEnv({ ...VALID, MONGODB_URI: 'mongodb+srv://user:<db_password>@cluster.example.net/x' }),
    ).toThrow(/placeholder/);
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() => parseEnv({ ...VALID, JWT_SECRET: 'short' })).toThrow(/at least 32/);
  });

  it('never echoes secret values in error messages', () => {
    const secretUri = 'mongodb+srv://user:SuperSecretPw@cluster.example.net/x?bad=<x>';
    const secret = 'tiny-secret';
    let message = '';
    try {
      parseEnv({ MONGODB_URI: secretUri, JWT_SECRET: secret, PORT: 'not-a-port' });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toMatch(/PORT/);
    expect(message).not.toContain('SuperSecretPw');
    expect(message).not.toContain(secret);
    expect(message).not.toContain('not-a-port');
  });

  it('validates JWT_EXPIRES_IN format and maximum', () => {
    expect(parseEnv({ ...VALID, JWT_EXPIRES_IN: '12h' }).JWT_EXPIRES_IN).toBe('12h');
    expect(() => parseEnv({ ...VALID, JWT_EXPIRES_IN: 'forever' })).toThrow(/JWT_EXPIRES_IN/);
    expect(() => parseEnv({ ...VALID, JWT_EXPIRES_IN: '90d' })).toThrow(/30 days/);
  });

  it('rejects an invalid CLIENT_ORIGIN', () => {
    expect(() => parseEnv({ ...VALID, CLIENT_ORIGIN: 'nope' })).toThrow(/CLIENT_ORIGIN/);
  });
});

describe('parseDurationSeconds', () => {
  it('converts units to seconds', () => {
    expect(parseDurationSeconds('30s')).toBe(30);
    expect(parseDurationSeconds('15m')).toBe(900);
    expect(parseDurationSeconds('2h')).toBe(7200);
    expect(parseDurationSeconds('7d')).toBe(604_800);
  });
});
