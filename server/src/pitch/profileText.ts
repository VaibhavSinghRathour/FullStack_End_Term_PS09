import type { StartupFields } from '../models/Startup.js';
import { impliedEquityBasisPoints } from '../services/dealMath.js';

const LABELS: [keyof StartupFields, string][] = [
  ['name', 'Name'],
  ['tagline', 'Tagline'],
  ['industry', 'Industry'],
  ['stage', 'Stage'],
  ['description', 'Description'],
  ['problem', 'Problem'],
  ['solution', 'Solution'],
  ['product', 'Product'],
  ['targetCustomers', 'Target customers'],
  ['marketSize', 'Market size'],
  ['competitors', 'Competitors'],
  ['uniqueValueProposition', 'Unique value proposition'],
  ['businessModel', 'Business model'],
  ['revenueModel', 'Revenue model'],
  ['pricing', 'Pricing'],
  ['traction', 'Traction'],
  ['profitabilityStatus', 'Profitability'],
  ['fundingUsage', 'Use of funds'],
];

const inr = (value: number | null) =>
  value === null ? 'not provided' : `₹${value.toLocaleString('en-IN')} (${String(value)} rupees)`;

/**
 * A plain-text snapshot of the confirmed profile, taken when the pitch starts, for the AI prompts.
 * Money figures are the stored integers; implied equity comes from dealMath.
 */
export function buildProfileText(startup: StartupFields): string {
  const lines = LABELS.map(([key, label]) => {
    const value = startup[key] as string | null;
    return `${label}: ${value ?? 'not provided'}`;
  });
  const bps = impliedEquityBasisPoints(startup.fundingRequirementRupees, startup.proposedValuationRupees);
  lines.push(
    `Current annual revenue: ${inr(startup.currentRevenueRupees)}`,
    `Monthly expenses: ${inr(startup.monthlyExpensesRupees)}`,
    `Funding requirement: ${inr(startup.fundingRequirementRupees)}`,
    `Proposed post-money valuation: ${inr(startup.proposedValuationRupees)}`,
    `Implied equity offered: ${bps === null ? 'unknown' : `${(bps / 100).toFixed(2)}%`}`,
  );
  return lines.join('\n');
}
