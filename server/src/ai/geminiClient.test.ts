import { ApiError } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { createGeminiClient, retryTransient, toLlmError } from './geminiClient.js';

describe('toLlmError', () => {
  it.each([
    [429, 'AI_RATE_LIMITED'],
    [401, 'AI_AUTH'],
    [403, 'AI_AUTH'],
    [408, 'AI_TIMEOUT'],
    [504, 'AI_TIMEOUT'],
    [500, 'AI_ERROR'],
    [400, 'AI_ERROR'],
  ] as const)('maps HTTP %i to %s', (status, code) => {
    expect(toLlmError(new ApiError({ message: 'x', status })).code).toBe(code);
  });

  it('maps aborts and timeouts to AI_TIMEOUT', () => {
    expect(toLlmError(new DOMException('aborted', 'AbortError')).code).toBe('AI_TIMEOUT');
    expect(toLlmError(new DOMException('timed out', 'TimeoutError')).code).toBe('AI_TIMEOUT');
  });

  it('maps anything else to AI_ERROR without leaking the original message', () => {
    const error = toLlmError(new Error('request to https://example.test?key=SECRET-VALUE failed'));
    expect(error.code).toBe('AI_ERROR');
    expect(error.message).not.toContain('SECRET-VALUE');
  });
});

describe('retryTransient', () => {
  it('retries a 503 and returns the later success', async () => {
    let calls = 0;
    const result = await retryTransient(() => {
      if (++calls < 3) return Promise.reject(new ApiError({ message: 'busy', status: 503 }));
      return Promise.resolve('ok');
    }, [0, 0]);
    expect([result, calls]).toEqual(['ok', 3]);
  });

  it('gives up after the delays run out, and never retries other errors', async () => {
    let calls = 0;
    await expect(
      retryTransient(() => {
        calls++;
        return Promise.reject(new ApiError({ message: 'busy', status: 503 }));
      }, [0]),
    ).rejects.toBeInstanceOf(ApiError);
    expect(calls).toBe(2);
    calls = 0;
    await expect(
      retryTransient(() => {
        calls++;
        return Promise.reject(new ApiError({ message: 'quota', status: 429 }));
      }, [0, 0]),
    ).rejects.toBeInstanceOf(ApiError);
    expect(calls).toBe(1);
  });
});

describe('createGeminiClient', () => {
  it('does not expose the API key on the client object', () => {
    const client = createGeminiClient({
      apiKey: 'test-key-not-real-0123456789',
      model: 'm',
      timeoutMs: 5000,
    });
    expect(JSON.stringify(client)).not.toContain('test-key-not-real');
    expect(Object.keys(client)).toEqual(['model', 'generateJson']);
  });
});
