import { toPublicUser, type PublicUser } from '../lib/publicUser.js';
import { User, type UserRole } from '../models/User.js';

/**
 * Changes a user's role. Used by the `user:set-role` CLI (the only way to create admins/hosts).
 * Existing sessions are invalidated so the user must log in again with the new role.
 */
export async function setUserRoleByEmail(email: string, role: UserRole): Promise<PublicUser> {
  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { role }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new Error('No account found with that email. Register the account first, then run this again.');
  }
  return toPublicUser(user);
}
