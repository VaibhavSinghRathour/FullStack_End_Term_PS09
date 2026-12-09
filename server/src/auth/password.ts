import bcrypt from 'bcryptjs';

/** Hashes a password with bcrypt. Plaintext passwords are never stored or logged. */
export async function hashPassword(plain: string, rounds: number): Promise<string> {
  return bcrypt.hash(plain, rounds);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

const dummyHashes = new Map<number, Promise<string>>();

/**
 * A hash of a random value, used to run a bcrypt comparison when an email does not exist so that
 * "unknown email" and "wrong password" take a similar time (prevents account enumeration by timing).
 */
export function getDummyHash(rounds: number): Promise<string> {
  let hash = dummyHashes.get(rounds);
  if (!hash) {
    hash = bcrypt.hash(crypto.randomUUID(), rounds);
    dummyHashes.set(rounds, hash);
  }
  return hash;
}
