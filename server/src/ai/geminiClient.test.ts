import { ApiError } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { createGeminiClient, toLlmError } from './geminiClient.js';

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
