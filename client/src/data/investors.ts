/**
 * PUBLIC investor display information only.
 *
 * Budgets, scoring weights, prompts and negotiation strategy are server-only and must never be
 * added here — everything in this file ships to the browser.
 *
 * All five investors are original fictional characters.
 */
export type InvestorId = 'aanya' | 'marcus' | 'kenji' | 'eleanor' | 'camila';

export interface PublicInvestor {
  id: InvestorId;
  name: string;
  flag: string;
  country: string;
  archetype: string;
  personality: string;
  focus: string[];
}

export const INVESTORS: readonly PublicInvestor[] = [
  {
    id: 'aanya',
    name: 'Aanya Mehra',
    flag: '🇮🇳',
    country: 'India',
    archetype: 'Strategic Operator',
    personality: 'Practical, analytical and direct.',
    focus: ['Unit economics', 'Profitability', 'Indian markets'],
  },
  {
    id: 'marcus',
    name: 'Marcus Reed',
    flag: '🇺🇸',
    country: 'United States',
    archetype: 'Aggressive Visionary',
    personality: 'Ambitious, bold and challenging.',
    focus: ['AI & SaaS', 'Hyper-growth', 'Global scale'],
  },
  {
    id: 'kenji',
    name: 'Kenji Watanabe',
    flag: '🇯🇵',
    country: 'Japan',
    archetype: 'Product Perfectionist',
    personality: 'Precise, detail-oriented and thoughtful.',
    focus: ['Product quality', 'Engineering', 'Feasibility'],
  },
  {
    id: 'eleanor',
    name: 'Eleanor Whitmore',
    flag: '🇬🇧',
    country: 'United Kingdom',
    archetype: 'Calculated Negotiator',
    personality: 'Composed, strategic and highly analytical.',
    focus: ['Valuation', 'Financial risk', 'Deal structure'],
  },
  {
    id: 'camila',
    name: 'Camila Costa',
    flag: '🇧🇷',
    country: 'Brazil',
    archetype: 'Consumer Market Maverick',
    personality: 'Energetic, creative and customer-focused.',
    focus: ['Consumer brands', 'Customer experience', 'Retail demand'],
  },
];
