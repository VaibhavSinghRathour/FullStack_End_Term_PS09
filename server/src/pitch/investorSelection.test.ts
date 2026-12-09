import { describe, expect, it } from 'vitest';
import { eligibleInvestors, planNextSpeaker, type AskedTurn } from './investorSelection.js';
import { INVESTOR_IDS, MAX_QUESTIONS_PER_INVESTOR, MAX_TOTAL_QUESTIONS, ROUNDS } from './pitchRules.js';

/** Plays a whole pitch with the given random source and returns every turn. */
function playAll(random: () => number): AskedTurn[] {
  const turns: AskedTurn[] = [];
  for (let next = planNextSpeaker(turns, random); next; next = planNextSpeaker(turns, random))
    turns.push(next);
  return turns;
}

describe('pitch rules', () => {
  it('round quotas add up to the total question limit', () => {
    expect(ROUNDS.reduce((sum, r) => sum + r.quota, 0)).toBe(MAX_TOTAL_QUESTIONS);
  });
});

describe('planNextSpeaker', () => {
  it('starts in round 1', () => {
    expect(planNextSpeaker([], () => 0)).toEqual({ round: 1, investorId: 'aanya' });
  });

  it.each([0, 0.3, 0.5, 0.99])('a full pitch obeys every limit (random=%s)', (r) => {
    const turns = playAll(() => r);
    expect(turns).toHaveLength(MAX_TOTAL_QUESTIONS);
    for (const round of ROUNDS) {
      const inRound = turns.filter((t) => t.round === round.number).map((t) => t.investorId);
      expect(inRound).toHaveLength(round.quota);
      expect(new Set(inRound).size).toBe(inRound.length); // without replacement within a round
    }
    for (const id of INVESTOR_IDS) {
      expect(turns.filter((t) => t.investorId === id).length).toBeLessThanOrEqual(MAX_QUESTIONS_PER_INVESTOR);
    }
    expect(turns.map((t) => t.round)).toEqual([...turns.map((t) => t.round)].sort()); // rounds only move forward
  });

  it('is random across runs (uses the random source)', () => {
    let seed = 7;
    const lcg = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const runs = new Set(
      Array.from({ length: 20 }, () =>
        playAll(lcg)
          .map((t) => t.investorId)
          .join(','),
      ),
    );
    expect(runs.size).toBeGreaterThan(1);
  });

  it('moves to the next round once the current round quota is used', () => {
    const round1 = ['aanya', 'marcus', 'kenji', 'eleanor'].map((investorId) => ({ round: 1, investorId }));
    expect(planNextSpeaker(round1, () => 0)?.round).toBe(2);
  });

  it('never goes back to an earlier round', () => {
    expect(planNextSpeaker([{ round: 2, investorId: 'aanya' }], () => 0)?.round).toBe(2);
  });

  it('skips investors who already asked the maximum number of questions', () => {
    const turns = [1, 2, 3].map((round) => ({ round, investorId: 'aanya' }));
    expect(eligibleInvestors(turns, 3)).not.toContain('aanya');
    expect(eligibleInvestors([{ round: 3, investorId: 'kenji' }], 3)).not.toContain('kenji');
  });

  it('ends after the total question limit', () => {
    const turns = Array.from({ length: MAX_TOTAL_QUESTIONS }, (_, i) => ({
      round: 3,
      investorId: `x${String(i)}`,
    }));
    expect(planNextSpeaker(turns)).toBeNull();
  });
});
