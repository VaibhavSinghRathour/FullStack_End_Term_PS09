import { describe, expect, it } from 'vitest';
import { DURATION_PATTERN, parseDurationSeconds } from './duration.js';

describe('DURATION_PATTERN', () => {
  it('matches positive integer durations with s, m, h, or d suffix', () => {
    expect(DURATION_PATTERN.test('30s')).toBe(true);
    expect(DURATION_PATTERN.test('15m')).toBe(true);
    expect(DURATION_PATTERN.test('12h')).toBe(true);
    expect(DURATION_PATTERN.test('7d')).toBe(true);
  });

  it('rejects unsupported units, decimals, whitespace, and negative numbers', () => {
    expect(DURATION_PATTERN.test('1w')).toBe(false);
    expect(DURATION_PATTERN.test('1.5h')).toBe(false);
    expect(DURATION_PATTERN.test('-5m')).toBe(false);
    expect(DURATION_PATTERN.test(' 10s')).toBe(false);
    expect(DURATION_PATTERN.test('10')).toBe(false);
    expect(DURATION_PATTERN.test('')).toBe(false);
  });
});

describe('parseDurationSeconds', () => {
  it.each([
    ['0s', 0],
    ['45s', 45],
    ['15m', 900],
    ['12h', 43_200],
    ['7d', 604_800],
    ['30d', 2_592_000],
  ])('parses %s as %d seconds', (input, expected) => {
    expect(parseDurationSeconds(input)).toBe(expected);
  });

  it('throws on invalid duration strings', () => {
    expect(() => parseDurationSeconds('')).toThrow('Invalid duration format');
    expect(() => parseDurationSeconds('2w')).toThrow('Invalid duration format');
    expect(() => parseDurationSeconds('abc')).toThrow('Invalid duration format');
    expect(() => parseDurationSeconds('10h ')).toThrow('Invalid duration format');
  });
});
