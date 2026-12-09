import type { AccountStatus, UserRole } from '../models/User.js';

/** The ONLY user shape that may be sent to clients. Explicit whitelist — no password hash, no token version. */
export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

interface PublicUserSource {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Serializes a user record into the public-safe {@link PublicUser} shape.
 *
 * @param user - Source user document or projection.
 * @returns Whitelisted user object safe for API responses.
 */
export function toPublicUser(user: PublicUserSource): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
