import { describe, expect, it } from 'vitest';
import { INVESTOR_ACCENT } from '../components/investorAccent';
import { INVESTORS } from './investors';
import { PITCH_STEPS } from './rounds';

describe('INVESTORS public catalogue', () => {
  it('defines the five original fictional investors with unique IDs and focus tags', () => {
    expect(INVESTORS).toHaveLength(5);
    const ids = INVESTORS.map((investor) => investor.id);
    expect(new Set(ids).size).toBe(5);
    for (const investor of INVESTORS) {
      expect(investor.name.length).toBeGreaterThan(0);
      expect(investor.focus.length).toBeGreaterThanOrEqual(3);
      expect(INVESTOR_ACCENT[investor.id]).toBeDefined();
      expect(INVESTOR_ACCENT[investor.id].bar).toMatch(/^bg-investor-/);
    }
  });
});

describe('PITCH_STEPS', () => {
  it('covers the three pitch rounds plus offers & negotiation', () => {
    expect(PITCH_STEPS).toHaveLength(4);
    expect(PITCH_STEPS.map((s) => s.label)).toEqual(['Round 1', 'Round 2', 'Round 3', 'The Deal']);
  });
});
