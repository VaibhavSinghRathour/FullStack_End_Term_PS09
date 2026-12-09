import { describe, expect, it } from 'vitest';
import { computeProfileStatus } from './profileStatus.js';
import { REQUIRED_FOR_COMPLETE } from './startupFields.js';

function completeProfile(): Record<string, unknown> {
  return {
    name: 'KisanGrid',
    industry: 'AgriTech',
    description: 'Cold-chain monitoring and mandi logistics for small farms.',
    problem: 'Post-harvest spoilage erodes farmer margins.',
    solution: 'Solar micro-cooling units paired with direct buyer routing.',
    targetCustomers: 'FPOs and vegetable aggregators across Maharashtra.',
    businessModel: 'Hardware lease plus per-kg logistics fee.',
    revenueModel: 'Monthly subscription per unit and transaction take rate.',
    fundingRequirementRupees: 5_000_000,
    proposedValuationRupees: 50_000_000,
    stage: 'EARLY_REVENUE',
  };
}

describe('computeProfileStatus', () => {
  it('marks a profile COMPLETE when every required field is present', () => {
    expect(computeProfileStatus(completeProfile())).toEqual({
      profileStatus: 'COMPLETE',
      missingFields: [],
    });
  });

  it('treats numeric zero as present rather than missing', () => {
    const profile = {
      ...completeProfile(),
      fundingRequirementRupees: 0,
      proposedValuationRupees: 0,
    };
    expect(computeProfileStatus(profile)).toEqual({
      profileStatus: 'COMPLETE',
      missingFields: [],
    });
  });

  it('lists every null, undefined, or empty-string required field when INCOMPLETE', () => {
    const result = computeProfileStatus({
      name: 'Partial Co',
      industry: '',
      description: null,
    });
    expect(result.profileStatus).toBe('INCOMPLETE');
    expect(result.missingFields).toEqual(REQUIRED_FOR_COMPLETE.filter((field) => field !== 'name'));
  });

  it('ignores optional fields when computing completeness', () => {
    const profile = {
      ...completeProfile(),
      tagline: null,
      competitors: '',
      pricing: undefined,
    };
    expect(computeProfileStatus(profile)).toEqual({
      profileStatus: 'COMPLETE',
      missingFields: [],
    });
  });
});
