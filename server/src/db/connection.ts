import mongoose from 'mongoose';
import { redactSecrets } from '../lib/redact.js';

// Fail fast instead of silently queueing queries while the database is down.
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);
// With buffering off, Mongoose's automatic index/collection creation would run before we are
// connected and fail silently. We create indexes explicitly after connecting instead (see below).
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);

export type DatabaseStatus = 'connected' | 'connecting' | 'disconnected';

/** Thrown when MongoDB cannot be reached. The message never contains the connection string. */
export class DatabaseConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConnectionError';
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  switch (mongoose.connection.readyState) {
    case mongoose.ConnectionStates.connected:
      return 'connected';
    case mongoose.ConnectionStates.connecting:
      return 'connecting';
    default:
      return 'disconnected';
  }
}

/** Under Vitest, refuse anything except a local database so tests can never touch real data. */
function assertSafeForTests(uri: string): void {
  if (process.env.VITEST && !/^mongodb:\/\/([^@/]+@)?(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri)) {
    throw new DatabaseConnectionError('Refusing to connect to a non-local database while running tests');
  }
}

export interface ConnectOptions {
  serverSelectionTimeoutMS?: number;
}

export async function connectDatabase(uri: string, options: ConnectOptions = {}): Promise<void> {
  assertSafeForTests(uri);
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: options.serverSelectionTimeoutMS ?? 10_000,
    });
  } catch (err) {
    await mongoose.disconnect().catch(() => undefined);
    const reason = err instanceof Error ? `${err.name}: ${err.message}` : 'Unknown error';
    throw new DatabaseConnectionError(`Could not connect to MongoDB (${redactSecrets(reason)})`);
  }
  await ensureIndexes();
}

/**
 * Creates the indexes declared on every registered model (e.g. the unique email index).
 * Idempotent: existing indexes are left alone.
 */
export async function ensureIndexes(): Promise<void> {
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.createIndexes()));
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

let loggingRegistered = false;

/** Logs connection drops/recoveries after the initial connection (never logs the URI). */
export function registerConnectionLogging(): void {
  if (loggingRegistered) return;
  loggingRegistered = true;
  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    console.info('[db] MongoDB reconnected');
  });
}
