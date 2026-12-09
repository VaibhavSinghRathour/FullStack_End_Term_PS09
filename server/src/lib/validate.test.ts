import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from './apiError.js';
import { parseInput } from './validate.js';

const sampleSchema = z.strictObject({
  name: z.string().min(2, 'Name too short'),
  nested: z.object({ count: z.number().int().min(1, 'Must be positive') }).optional(),
});

describe('parseInput', () => {
  it('returns parsed data when input satisfies the schema', () => {
    expect(parseInput(sampleSchema, { name: 'Acme', nested: { count: 2 } })).toEqual({
      name: 'Acme',
      nested: { count: 2 },
    });
  });

  it('throws 400 VALIDATION_ERROR with field paths and never echoes raw input values', () => {
    try {
      parseInput(sampleSchema, { name: 'A', nested: { count: 0 } });
      expect.unreachable('Expected parseInput to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.code).toBe('VALIDATION_ERROR');
      expect(apiErr.details).toEqual([
        { field: 'name', message: 'Name too short' },
        { field: 'nested.count', message: 'Must be positive' },
      ]);
    }
  });
});
