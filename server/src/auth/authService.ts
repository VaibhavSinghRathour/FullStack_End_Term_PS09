import { ApiError } from '../lib/apiError.js';
import { User, type UserDocument } from '../models/User.js';
import type { LoginInput, RegisterInput } from './authSchemas.js';
import type { AuthClaims } from './token.js';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

const emailTaken = () => new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
const invalidCredentials = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
const suspended = () =>
  new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact an administrator.');
const sessionInvalid = () =>
  new ApiError(401, 'INVALID_TOKEN', 'Your session is no longer valid. Please log in again.');

/** Public registration ALWAYS creates a FOUNDER. Roles can only be changed by an administrator. */
export async function registerFounder(input: RegisterInput, bcryptRounds: number): Promise<UserDocument> {
  if (await User.exists({ email: input.email })) throw emailTaken();

  const passwordHash = await hashPassword(input.password, bcryptRounds);
  try {
    return await User.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      role: 'FOUNDER',
    });
  } catch (err) {
    // Two simultaneous registrations can both pass the check above; the unique index decides.
    if (isDuplicateKeyError(err)) throw emailTaken();
    throw err;
  }
}

export async function loginWithPassword(input: LoginInput, bcryptRounds: number): Promise<UserDocument> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    await verifyPassword(input.password, await getDummyHash(bcryptRounds));
    throw invalidCredentials();
  }
  if (!(await verifyPassword(input.password, user.passwordHash))) throw invalidCredentials();
  if (user.status !== 'ACTIVE') throw suspended();
  return user;
}

/** Loads the user a token belongs to, rejecting revoked tokens and suspended accounts. */
export async function findUserForSession(claims: AuthClaims): Promise<UserDocument> {
  const user = await User.findById(claims.userId);
  if (!user || user.tokenVersion !== claims.tokenVersion) throw sessionInvalid();
  if (user.status !== 'ACTIVE') throw suspended();
  return user;
}

/** Atomically invalidates every token issued with this version (logout). */
export async function revokeSessions(claims: AuthClaims): Promise<void> {
  await User.updateOne(
    { _id: claims.userId, tokenVersion: claims.tokenVersion },
    { $inc: { tokenVersion: 1 } },
  );
}
