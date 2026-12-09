import { describe, expect, it } from 'vitest';
import { redactSecrets } from './redact.js';

describe('redactSecrets', () => {
  it('removes full MongoDB connection strings', () => {
    const out = redactSecrets('failed for mongodb+srv://user:Pa55word@cluster0.example.net/db?x=1 now');
    expect(out).toBe('failed for mongodb://[redacted] now');
  });

  it('removes user:password@ credentials in other URLs', () => {
    expect(redactSecrets('https://admin:hunter2@host.example/path')).toBe(
      'https://[redacted]@host.example/path',
    );
  });

  it('leaves ordinary text untouched', () => {
    expect(redactSecrets('connection refused')).toBe('connection refused');
  });
});
