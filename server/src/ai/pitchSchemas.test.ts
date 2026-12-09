import { describe, expect, it } from 'vitest';
import { answerEvaluationSchema, investorQuestionSchema } from './pitchSchemas.js';

describe('investorQuestionSchema', () => {
  it('accepts a valid single question and topic', () => {
    const parsed = investorQuestionSchema.parse({
      question: 'What is your customer acquisition cost in tier-2 cities?',
      topic: 'unit economics',
    });
    expect(parsed.topic).toBe('unit economics');
  });

  it('rejects extra keys such as offer or score via strictObject', () => {
    const res = investorQuestionSchema.safeParse({
      question: 'What is your gross margin today?',
      topic: 'margins',
      offer: { amountRupees: 5_000_000 },
    });
    expect(res.success).toBe(false);
  });

  it('enforces min and max length bounds', () => {
    expect(investorQuestionSchema.safeParse({ question: 'Too short', topic: 'ok' }).success).toBe(false);
    expect(
      investorQuestionSchema.safeParse({ question: 'Valid question text here?', topic: 'x' }).success,
    ).toBe(false);
  });
});

describe('answerEvaluationSchema', () => {
  it('accepts a valid private evaluation payload', () => {
    const parsed = answerEvaluationSchema.parse({
      score: 8,
      strengths: ['Clear CAC breakdown', 'Strong retention'],
      concerns: ['High payback window'],
      interestChange: 1,
      note: 'Founder knows unit economics well.',
    });
    expect(parsed.score).toBe(8);
  });

  it('rejects out-of-range scores, interest deltas, or too many bullet points', () => {
    expect(
      answerEvaluationSchema.safeParse({
        score: 11,
        strengths: [],
        concerns: [],
        interestChange: 0,
        note: 'n/a',
      }).success,
    ).toBe(false);

    expect(
      answerEvaluationSchema.safeParse({
        score: 5,
        strengths: [],
        concerns: [],
        interestChange: 3,
        note: 'n/a',
      }).success,
    ).toBe(false);

    expect(
      answerEvaluationSchema.safeParse({
        score: 5,
        strengths: ['one', 'two', 'three', 'four'],
        concerns: [],
        interestChange: 0,
        note: 'n/a',
      }).success,
    ).toBe(false);
  });
});
