import { AUTH_COOKIE } from '../auth/cookies.js';
import { signAuthToken } from '../auth/token.js';
import { User, type UserRole } from '../models/User.js';
import { TEST_JWT_SECRET } from './testConfig.js';

/** Creates a user directly in the test database and returns a valid session cookie for it. */
export async function createUserWithSession(email: string, role: UserRole = 'FOUNDER') {
  const user = await User.create({
    fullName: `${role} ${email.split('@')[0] ?? 'user'}`,
    email,
    passwordHash: '$2b$04$notarealhashnotarealhashnotarealhashnotarealhas',
    role,
  });
  const token = signAuthToken({ userId: user.id, tokenVersion: 0 }, TEST_JWT_SECRET, 600);
  return { id: user.id, cookie: `${AUTH_COOKIE}=${token}` };
}
