import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { TEST_JWT_SECRET } from '../test/testConfig.js';
import { signAuthToken, verifyAuthToken } from './token.js';

const USER_ID = '65a1b2c3d4e5f6a7b8c9d0e1';
const claims = { userId: USER_ID, tokenVersion: 3 };

function expectApiError(fn: () => unknown, code: string) {
  expect(fn).toThrow(expect.objectContaining({ status: 401, code }) as Error);
}

describe('JWT auth tokens', () => {
  it('round-trips user id and token version', () => {
    const token = signAuthToken(claims, TEST_JWT_SECRET, 60);
    expect(verifyAuthToken(token, TEST_JWT_SECRET)).toEqual(claims);
  });

  it('uses HS256 and sets an expiry', () => {
    const token = signAuthToken(claims, TEST_JWT_SECRET, 60);
    const decoded = jwt.decode(token, { complete: true });
    expect(decoded?.header.alg).toBe('HS256');
    const payload = decoded?.payload as jwt.JwtPayload;
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(60);
  });

  it('rejects expired tokens with TOKEN_EXPIRED', () => {
    const expired = jwt.sign({ ver: 0, exp: Math.floor(Date.now() / 1000) - 10 }, TEST_JWT_SECRET, {
      subject: USER_ID,
    });
    expectApiError(() => verifyAuthToken(expired, TEST_JWT_SECRET), 'TOKEN_EXPIRED');
  });

  it('rejects tokens signed with a different secret', () => {
    const forged = signAuthToken(claims, 'another-secret-that-is-also-32-characters-long', 60);
    expectApiError(() => verifyAuthToken(forged, TEST_JWT_SECRET), 'INVALID_TOKEN');
  });

  it('rejects tampered payloads', () => {
    const [header, , signature] = signAuthToken(claims, TEST_JWT_SECRET, 60).split('.');
    const evilPayload = Buffer.from(JSON.stringify({ sub: USER_ID, ver: 99 })).toString('base64url');
    expectApiError(
      () => verifyAuthToken(`${header ?? ''}.${evilPayload}.${signature ?? ''}`, TEST_JWT_SECRET),
      'INVALID_TOKEN',
    );
  });

  it('rejects unsigned "alg: none" tokens', () => {
    const unsigned = jwt.sign({ ver: 0 }, '', { algorithm: 'none', subject: USER_ID });
    expectApiError(() => verifyAuthToken(unsigned, TEST_JWT_SECRET), 'INVALID_TOKEN');
  });

  it('rejects garbage and tokens with malformed claims', () => {
    expectApiError(() => verifyAuthToken('not-a-jwt', TEST_JWT_SECRET), 'INVALID_TOKEN');
    const badClaims = jwt.sign({ ver: 'zero' }, TEST_JWT_SECRET, { subject: 'not-an-object-id' });
    expectApiError(() => verifyAuthToken(badClaims, TEST_JWT_SECRET), 'INVALID_TOKEN');
  });
});
