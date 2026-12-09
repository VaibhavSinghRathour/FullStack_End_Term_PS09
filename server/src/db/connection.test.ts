import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { startTestDatabase } from '../test/testDatabase.js';
import { testConfig } from '../test/testConfig.js';
import { connectDatabase, DatabaseConnectionError, getDatabaseStatus } from './connection.js';

const app = createApp(testConfig());

describe('database connection failure handling', () => {
  it('rejects with a DatabaseConnectionError that never contains the credentials', async () => {
    // Port 1 on localhost: nothing listens there, so the connection fails quickly.
    const uri = 'mongodb://someone:VerySecretPassword@127.0.0.1:1/sta?directConnection=true';
    const error = await connectDatabase(uri, { serverSelectionTimeoutMS: 500 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DatabaseConnectionError);
    const message = (error as Error).message;
    expect(message).toMatch(/Could not connect to MongoDB/);
    expect(message).not.toContain('VerySecretPassword');
    expect(message).not.toContain('someone');
  });

  it('reports "disconnected" (never pretends to be connected) after a failure', () => {
    expect(getDatabaseStatus()).toBe('disconnected');
  });

  it('refuses non-local databases while running tests', async () => {
    const error = await connectDatabase('mongodb+srv://u:p@real-cluster.example.net/prod').catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(DatabaseConnectionError);
    expect((error as Error).message).toMatch(/Refusing to connect/);
  });

  it('health reports degraded and auth routes return 503 while the database is down', async () => {
    const health = await request(app).get('/api/health');
    expect(health.body).toMatchObject({ data: { status: 'degraded', database: 'disconnected' } });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'whatever1' });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ success: false, error: { code: 'DATABASE_UNAVAILABLE' } });
  });
});

describe('database connection success', () => {
  let db: Awaited<ReturnType<typeof startTestDatabase>> | undefined;

  afterAll(async () => {
    await db?.stop();
  });

  it('connects to a local test database and health reports ok', async () => {
    db = await startTestDatabase();
    expect(getDatabaseStatus()).toBe('connected');

    const res = await request(app).get('/api/health');
    expect(res.body).toMatchObject({
      message: 'API is healthy',
      data: { status: 'ok', database: 'connected' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/mongodb:\/\//);
  });
});
