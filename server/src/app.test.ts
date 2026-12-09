import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { testConfig } from './test/testConfig.js';

// No database is connected in this file, so the API runs in "degraded" mode.
const app = createApp(testConfig());

describe('GET /api/health', () => {
  it('returns the standard envelope and reports the database honestly', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      message: 'API is running but the database is unavailable',
      data: { status: 'degraded', service: 'shark-tank-arena-api', database: 'disconnected' },
    });
    const body = res.body as { data: { uptimeSeconds: unknown; timestamp: string } };
    expect(Number.isInteger(body.data.uptimeSeconds)).toBe(true);
    expect(Number.isNaN(Date.parse(body.data.timestamp))).toBe(false);
  });

  it('sends CORS headers for the configured client origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not reveal the server framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('error handling', () => {
  it('returns the standard error envelope for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route GET /api/does-not-exist not found', details: null },
    });
  });

  it('rejects malformed JSON with 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken": ');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: { code: 'INVALID_JSON' } });
  });
});
