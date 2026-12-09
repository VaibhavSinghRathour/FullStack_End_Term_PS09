export interface PitchStep {
  label: string;
  title: string;
  description: string;
}

export const PITCH_STEPS: readonly PitchStep[] = [
  {
    label: 'Round 1',
    title: 'Business Understanding',
    description: 'The problem, your customers, what makes you different and how big the market is.',
  },
  {
    label: 'Round 2',
    title: 'Financial Understanding',
    description: 'Revenue model, pricing, costs, profitability, valuation and how much you are raising.',
  },
  {
    label: 'Round 3',
    title: 'Challenge Round',
    description: 'Competitors, scalability, risks and the tough questions that test your conviction.',
  },
  {
    label: 'The Deal',
    title: 'Offers & Negotiation',
    description: 'Equity, debt, royalty or joint offers. Counter, accept or walk away.',
  },
];
