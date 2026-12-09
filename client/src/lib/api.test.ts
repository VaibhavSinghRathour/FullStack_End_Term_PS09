import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, fetchHealth } from './api';

describe('fetchHealth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns data from a valid success envelope', async () => {
    const data = {
      status: 'ok',
      service: 'shark-tank-arena-api',
      database: 'connected',
      uptimeSeconds: 3,
      timestamp: 'now',
    };
    vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data, message: 'API is healthy' } });

    await expect(fetchHealth()).resolves.toEqual(data);
  });

  it('rejects a response that does not match the expected schema', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { status: 'down' }, message: '' },
    });

    await expect(fetchHealth()).rejects.toThrow();
  });
});
