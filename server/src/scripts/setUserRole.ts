/**
 * Promote (or demote) an EXISTING account. This is the only way to create ADMIN or HOST users.
 *
 *   npm run user:set-role -- --email someone@example.com --role ADMIN
 *
 * Only someone with access to the server's .env (database credentials) can run it. No password is
 * passed on the command line: the person registers normally first, then gets promoted.
 */
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { setUserRoleByEmail } from '../auth/userRoles.js';
import { loadEnv } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../db/connection.js';
import { USER_ROLES } from '../models/User.js';

const USAGE = `Usage: npm run user:set-role -- --email <email> --role <${USER_ROLES.join('|')}>`;

const argsSchema = z.object({
  email: z.email('a valid --email is required'),
  role: z.enum(USER_ROLES, { error: `--role must be one of ${USER_ROLES.join(', ')}` }),
});

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, role: { type: 'string' } },
    strict: true,
  });
  const args = argsSchema.safeParse({ email: values.email?.trim(), role: values.role?.toUpperCase() });
  if (!args.success) {
    console.error(`${args.error.issues.map((issue) => issue.message).join('; ')}\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);
  try {
    const user = await setUserRoleByEmail(args.data.email, args.data.role);
    console.info(`✔ ${user.fullName} is now ${user.role}. Their existing sessions were signed out.`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err: unknown) => {
  console.error(`✖ ${err instanceof Error ? err.message : 'Unexpected error'}`);
  process.exitCode = 1;
});
