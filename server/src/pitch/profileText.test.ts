import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import type { StartupFields } from '../models/Startup.js';
import { buildProfileText } from './profileText.js';

function makeStartupFields(overrides: Partial<StartupFields> = {}): StartupFields {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    founder: new Types.ObjectId(),
    name: 'Early Idea',
    tagline: null,
    industry: null,
    description: null,
    problem: null,
    solution: null,
    product: null,
    targetCustomers: null,
    marketSize: null,
    competitors: null,
    uniqueValueProposition: null,
    businessModel: null,
    revenueModel: null,
    pricing: null,
    traction: null,
    fundingUsage: null,
    currentRevenueRupees: null,
    monthlyExpensesRupees: null,
    fundingRequirementRupees: null,
    proposedValuationRupees: null,
    profitabilityStatus: null,
    stage: null,
    pitchDeck: null,
    source: 'MANUAL',
    profileStatus: 'INCOMPLETE',
    missingFields: [],
    confirmedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('buildProfileText', () => {
  it('formats all profile fields, rupee figures, and server-derived implied equity', () => {
    const startup = makeStartupFields({
      name: 'FinBridge',
      tagline: 'Working capital for SMEs',
      industry: 'FinTech',
      stage: 'GROWTH',
      description: 'Invoice discounting platform for tier-2 manufacturers.',
      problem: '60-day payment cycles starve suppliers of cash.',
      solution: 'Instant TReDS-backed factoring.',
      product: 'Web and WhatsApp ERP connector.',
      targetCustomers: 'Auto-component suppliers',
      marketSize: '₹80,000 crore credit gap',
      competitors: 'Traditional NBFCs',
      uniqueValueProposition: 'Underwriting in 4 hours',
      businessModel: 'B2B marketplace',
      revenueModel: '1.2% origination fee',
      pricing: '₹0 onboarding, fee per invoice',
      traction: '₹40 crore financed YTD',
      profitabilityStatus: 'PROFITABLE',
      fundingUsage: 'Expand credit ops and engineering',
      currentRevenueRupees: 12_000_000,
      monthlyExpensesRupees: 650_000,
      fundingRequirementRupees: 5_000_000,
      proposedValuationRupees: 50_000_000,
    });

    const text = buildProfileText(startup);
    expect(text).toContain('Name: FinBridge');
    expect(text).toContain('Stage: GROWTH');
    expect(text).toContain('Current annual revenue: ₹1,20,00,000 (12000000 rupees)');
    expect(text).toContain('Monthly expenses: ₹6,50,000 (650000 rupees)');
    expect(text).toContain('Funding requirement: ₹50,00,000 (5000000 rupees)');
    expect(text).toContain('Proposed post-money valuation: ₹5,00,00,000 (50000000 rupees)');
    expect(text).toContain('Implied equity offered: 10.00%');
  });

  it('renders missing fields and unknown equity cleanly', () => {
    const startup = makeStartupFields({ name: 'Early Idea' });

    const text = buildProfileText(startup);
    expect(text).toContain('Name: Early Idea');
    expect(text).toContain('Tagline: not provided');
    expect(text).toContain('Current annual revenue: not provided');
    expect(text).toContain('Implied equity offered: unknown');
  });
});
