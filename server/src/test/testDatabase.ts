import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../db/connection.js';
// Side-effect import: registers the User model so connectDatabase builds its unique indexes.
import '../models/User.js';

/**
 * Starts a throwaway in-memory MongoDB for one test file. It never touches a real database:
 * the URI is always a random local port, and connectDatabase refuses non-local URIs under Vitest.
 */
export async function startTestDatabase() {
  const server = await MongoMemoryServer.create();
  await connectDatabase(server.getUri('sta-test'));

  return {
    async clear() {
      const collections = await mongoose.connection.db?.collections();
      await Promise.all((collections ?? []).map((collection) => collection.deleteMany({})));
    },
    async stop() {
      await disconnectDatabase();
      await server.stop();
    },
  };
}
