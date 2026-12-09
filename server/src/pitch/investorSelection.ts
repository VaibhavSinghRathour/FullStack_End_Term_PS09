import {
  INVESTOR_IDS,
  MAX_QUESTIONS_PER_INVESTOR,
  MAX_TOTAL_QUESTIONS,
  ROUNDS,
  type InvestorId,
  type RoundNumber,
} from './pitchRules.js';

export interface AskedTurn {
  round: number;
  investorId: string;
}

export interface NextSpeaker {
  round: RoundNumber;
  investorId: InvestorId;
}

/** Investors who may ask in `round`: not yet asked this round and under the per-investor limit. */
export function eligibleInvestors(turns: readonly AskedTurn[], round: number): InvestorId[] {
  const askedThisRound = new Set(turns.filter((t) => t.round === round).map((t) => t.investorId));
  return INVESTOR_IDS.filter(
    (id) =>
      !askedThisRound.has(id) && turns.filter((t) => t.investorId === id).length < MAX_QUESTIONS_PER_INVESTOR,
  );
}

/**
 * Decides who asks next and in which round — purely from the server's rules.
 * Rounds only move forward; an investor is chosen at random WITHOUT replacement within a round.
 * Returns null when the pitch is over (all rounds done or the total question limit reached).
 */
export function planNextSpeaker(
  turns: readonly AskedTurn[],
  random: () => number = Math.random,
): NextSpeaker | null {
  if (turns.length >= MAX_TOTAL_QUESTIONS) return null;
  const currentRound = turns.at(-1)?.round ?? 1;

  for (const round of ROUNDS) {
    if (round.number < currentRound) continue;
    if (turns.filter((t) => t.round === round.number).length >= round.quota) continue;
    const eligible = eligibleInvestors(turns, round.number);
    if (eligible.length === 0) continue;
    const index = Math.min(eligible.length - 1, Math.floor(random() * eligible.length));
    return { round: round.number, investorId: eligible[index] as InvestorId };
  }
  return null;
}
