/** Server-enforced pitch rules. The AI never decides any of these. */

export const INVESTOR_IDS = ['aanya', 'marcus', 'kenji', 'eleanor', 'camila'] as const;
export type InvestorId = (typeof INVESTOR_IDS)[number];

export const MAX_QUESTIONS_PER_INVESTOR = 3;
export const MAX_TOTAL_QUESTIONS = 10;

export const ANSWER_MIN_CHARS = 10;
export const ANSWER_MAX_CHARS = 2000;

export interface RoundDefinition {
  number: 1 | 2 | 3;
  title: string;
  topics: string;
  /** Questions asked in this round. Sums to MAX_TOTAL_QUESTIONS. */
  quota: number;
}

export const ROUNDS: readonly RoundDefinition[] = [
  {
    number: 1,
    title: 'Business Understanding',
    topics: 'the problem, target customers, differentiation and market opportunity',
    quota: 4,
  },
  {
    number: 2,
    title: 'Financial Understanding',
    topics: 'revenue model, pricing, costs, profitability, valuation and the funding ask',
    quota: 3,
  },
  {
    number: 3,
    title: 'Challenge Round',
    topics: 'competitors, scalability, risks, sustainability and tough challenges to the founder',
    quota: 3,
  },
];

export type RoundNumber = RoundDefinition['number'];

export function getRound(number: number): RoundDefinition {
  const round = ROUNDS.find((r) => r.number === number);
  if (!round) throw new Error(`Unknown round ${String(number)}`);
  return round;
}
