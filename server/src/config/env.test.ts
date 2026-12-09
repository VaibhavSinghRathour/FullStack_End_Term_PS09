import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

describe('parseEnv', () => {
  it('applies safe defaults when variables are missing', () => {
    expect(parseEnv({})).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      CLIENT_ORIGIN: 'http://localhost:5173',
    });
  });

  it('coerces PORT from a string', () => {
    expect(parseEnv({ PORT: '5050' }).PORT).toBe(5050);
  });

  it('rejects an invalid PORT without echoing the value', () => {
    expect(() => parseEnv({ PORT: 'not-a-port-secret' })).toThrow(/PORT/);
    expect(() => parseEnv({ PORT: 'not-a-port-secret' })).not.toThrow(/not-a-port-secret/);
  });

  it('rejects an invalid CLIENT_ORIGIN', () => {
    expect(() => parseEnv({ CLIENT_ORIGIN: 'nope' })).toThrow(/CLIENT_ORIGIN/);
  });
});
