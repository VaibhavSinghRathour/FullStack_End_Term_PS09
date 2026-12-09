import { describe, expect, it } from 'vitest';
import {
  basisPointsToPercentInput,
  formatBasisPoints,
  formatBytes,
  formatDate,
  formatRupees,
} from './format';

describe('format', () => {
  it('formats rupees in the Indian numbering system', () => {
    expect(formatRupees(12_345_678)).toBe('₹1,23,45,678');
    expect(formatRupees(0)).toBe('₹0');
    expect(formatRupees(null)).toBe('—');
    expect(formatRupees(undefined)).toBe('—');
  });

  it('formats basis points as a percentage without floating-point maths', () => {
    expect(formatBasisPoints(1000)).toBe('10.00%');
    expect(formatBasisPoints(1)).toBe('0.01%');
    expect(formatBasisPoints(333)).toBe('3.33%');
    expect(formatBasisPoints(null)).toBe('—');
    expect(formatBasisPoints(undefined)).toBe('—');
  });

  it('converts basis points into clean decimal input strings', () => {
    expect(basisPointsToPercentInput(1000)).toBe('10');
    expect(basisPointsToPercentInput(1250)).toBe('12.5');
    expect(basisPointsToPercentInput(75)).toBe('0.75');
    expect(basisPointsToPercentInput(0)).toBe('0');
  });

  it('formats byte sizes across B, KB, and MB ranges', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  it('formats ISO timestamps into short Indian locale dates', () => {
    const formatted = formatDate('2026-01-15T10:30:00.000Z');
    expect(formatted).toContain('2026');
    expect(formatted).toContain('Jan');
  });
});
