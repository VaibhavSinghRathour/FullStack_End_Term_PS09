import { describe, expect, it } from 'vitest';
import { formatBasisPoints, formatRupees } from './format';

describe('format', () => {
  it('formats rupees in the Indian numbering system', () => {
    expect(formatRupees(12_345_678)).toBe('₹1,23,45,678');
    expect(formatRupees(null)).toBe('—');
  });

  it('formats basis points as a percentage without floating-point maths', () => {
    expect(formatBasisPoints(1000)).toBe('10.00%');
    expect(formatBasisPoints(1)).toBe('0.01%');
    expect(formatBasisPoints(333)).toBe('3.33%');
    expect(formatBasisPoints(null)).toBe('—');
  });
});
