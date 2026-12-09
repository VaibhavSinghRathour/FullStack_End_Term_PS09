import { describe, expect, it } from 'vitest';
import { INVESTOR_PERSONAS } from '../../investors/investorPersonas.js';
import { buildCounterPrompts, buildOfferPrompts } from './offerPrompts.js';

describe('buildOfferPrompts', () => {
  it('fences profile, transcript, and private notes using the provided boundary', () => {
    const { systemInstruction, prompt } = buildOfferPrompts({
      persona: INVESTOR_PERSONAS.eleanor,
      profileText: 'Name: LedgerFlow',
      transcript: [
        {
          investorName: 'Eleanor Whitmore',
          round: 2,
          question: 'How was your valuation derived?',
          answer: 'Based on 5x ARR.',
        },
      ],
      privateNotes: 'score 7/10',
      range: { min: 1_250_000, max: 5_000_000 },
      boundary: 'nonce999',
    });

    expect(systemInstruction).toContain('You are Eleanor Whitmore');
    expect(systemInstruction).toContain('between 1250000 and 5000000 rupees');
    expect(systemInstruction).toContain('Never mention budgets');
    expect(prompt).toContain('<<<PROFILE_nonce999_START>>>');
    expect(prompt).toContain('<<<TRANSCRIPT_nonce999_START>>>');
    expect(prompt).toContain('<<<NOTES_nonce999_START>>>');
    expect(prompt).not.toContain('previous proposal was rejected');
  });

  it('includes server validation feedback when retrying an invalid offer proposal', () => {
    const { prompt } = buildOfferPrompts({
      persona: INVESTOR_PERSONAS.marcus,
      profileText: 'Name: ScaleAI',
      transcript: [],
      privateNotes: '(You asked no questions that were answered.)',
      range: { min: 1_000_000, max: 4_000_000 },
      boundary: 'retry123',
      feedback: 'Equity must be between 1% and 49%',
    });

    expect(prompt).toContain(
      'Your previous proposal was rejected by the server: Equity must be between 1% and 49%',
    );
  });
});

describe('buildCounterPrompts', () => {
  it('embeds current offer, counteroffer terms, and counter attempt numbers', () => {
    const { systemInstruction, prompt } = buildCounterPrompts({
      persona: INVESTOR_PERSONAS.aanya,
      profileText: 'Name: FreshCart',
      privateNotes: 'score 8/10',
      currentTerms: 'Deal type: EQUITY\nTotal investment: ₹50,00,000',
      counterTerms: 'Deal type: EQUITY\nTotal investment: ₹50,00,000\nEquity: 8.00%',
      counterNumber: 1,
      maxCounters: 2,
      boundary: 'cnt456',
    });

    expect(systemInstruction).toContain('You are Aanya Mehra');
    expect(systemInstruction).toContain('counter 1 of 2');
    expect(prompt).toContain('<<<PROFILE_cnt456_START>>>');
    expect(prompt).toContain('<<<NOTES_cnt456_START>>>');
    expect(prompt).toContain('YOUR CURRENT OFFER:');
    expect(prompt).toContain("FOUNDER'S COUNTEROFFER:");
    expect(prompt).toContain('Equity: 8.00%');
  });
});
